// p021 - 双人木馆扣杀乒乓 (2P Timber Table Tennis)
// Visual Style: 日式木质体育馆 (Japanese Timber Gymnasium / Natural Watercolor Light)
// Palette: ['#1d4e89', '#f97316', '#f8fafc']

export default {
  id: 'p021',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      tableBlue: '#1d4e89',
      tableDeep: '#143966',
      tableHighlight: '#2763ab',
      accentOrange: '#f97316',
      accentFlame: '#fb923c',
      accentGold: '#fde047',
      chalkWhite: '#f8fafc',
      woodLight: '#dfbe92',
      woodMid: '#cba270',
      woodDark: '#a57948',
      woodBeam: '#5c3a21',
      woodFrame: '#3d2514',
      ink: '#1e293b',
      p1Rubber: '#dc2626',
      p1Edge: '#f97316',
      p2Rubber: '#0f766e',
      p2Edge: '#38bdf8',
      ballCream: '#fffbeb',
      ballOrange: '#fb923c',
    };

    const WIN_SCORE = 11;
    const heldKeys = new Set();

    let floorCanvas = null;
    let floorW = 0, floorH = 0;

    let state = null;
    let particles = [];
    let shockwaves = [];
    let callouts = [];
    let dustMotes = [];
    let rematchBtnRect = { x: 0, y: 0, w: 0, h: 0 };

    // Compute table geometry relative to current canvas size
    function getLayout() {
      const topHud = clamp(H * 0.145, 76, 108);
      const bottomHud = clamp(H * 0.115, 56, 78);
      const sidePad = clamp(W * 0.085, 54, 110);
      const availW = Math.max(260, W - sidePad * 2);
      const availH = Math.max(180, H - topHud - bottomHud);
      // Official table tennis aspect ~ 2.74 : 1.525 ≈ 1.797
      const targetAspect = 1.76;
      let tw = availW;
      let th = tw / targetAspect;
      if (th > availH) {
        th = availH;
        tw = th * targetAspect;
      }
      const tx = (W - tw) * 0.5;
      const ty = topHud + (availH - th) * 0.5;
      return {
        tx, ty, tw, th,
        cx: tx + tw * 0.5,
        cy: ty + th * 0.5,
        topHud, bottomHud,
        paddleH: clamp(th * 0.215, 58, 92),
        paddleW: clamp(tw * 0.022, 13, 18),
        p1X: tx + clamp(tw * 0.032, 18, 30),
        p2X: tx + tw - clamp(tw * 0.032, 18, 30),
        ballR: clamp(th * 0.024, 7.5, 11),
      };
    }

    // Pre-render the warm Japanese timber gymnasium floorboards for crisp performance
    function buildFloorTexture() {
      if (floorCanvas && floorW === W && floorH === H) return;
      floorW = W;
      floorH = H;
      floorCanvas = document.createElement('canvas');
      floorCanvas.width = W;
      floorCanvas.height = H;
      const g = floorCanvas.getContext('2d');

      // Base warm hinoki wood gradient
      const bg = g.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#e8cfa6');
      bg.addColorStop(0.5, '#d9b584');
      bg.addColorStop(1, '#c79b65');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Horizontal tongue-and-groove gym planks
      const plankH = clamp(Math.round(H / 22), 18, 28);
      let seed = 1337;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      for (let row = 0; row * plankH < H; row++) {
        const y = row * plankH;
        const shade = (rand() - 0.5) * 14;
        g.fillStyle = shade > 0
          ? `rgba(255, 245, 224, ${shade * 0.012})`
          : `rgba(110, 62, 24, ${-shade * 0.012})`;
        g.fillRect(0, y, W, plankH);

        // Plank seam
        g.fillStyle = 'rgba(84, 48, 20, 0.16)';
        g.fillRect(0, y, W, 1);

        // Staggered vertical plank joints
        let x = (row % 3) * 95 + rand() * 55;
        while (x < W) {
          g.fillStyle = 'rgba(84, 48, 20, 0.14)';
          g.fillRect(Math.floor(x), y, 1, plankH);
          // Subtle wood grain waves inside plank
          g.strokeStyle = 'rgba(120, 72, 30, 0.065)';
          g.lineWidth = 1;
          g.beginPath();
          const gy = y + plankH * (0.3 + rand() * 0.4);
          g.moveTo(x - 160, gy);
          g.quadraticCurveTo(x - 80, gy + (rand() - 0.5) * 4, x, gy);
          g.stroke();
          x += 130 + rand() * 110;
        }
      }

      // Faint painted gym court arcs (watercolor-softened Japanese school gym floor lines)
      g.save();
      g.strokeStyle = 'rgba(248, 250, 252, 0.24)';
      g.lineWidth = 3;
      g.strokeRect(20, 20, W - 40, H - 40);
      g.beginPath();
      g.arc(W * 0.5, H * 0.52, Math.min(W, H) * 0.38, 0, Math.PI * 2);
      g.stroke();

      g.strokeStyle = 'rgba(29, 78, 137, 0.14)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(W * 0.5, 20);
      g.lineTo(W * 0.5, H - 20);
      g.stroke();
      g.restore();

      // Subtle paper/watercolor tooth vignette around edges
      const vig = g.createRadialGradient(W * 0.5, H * 0.52, Math.min(W, H) * 0.35, W * 0.5, H * 0.52, Math.max(W, H) * 0.78);
      vig.addColorStop(0, 'rgba(255, 250, 238, 0.08)');
      vig.addColorStop(1, 'rgba(66, 37, 14, 0.26)');
      g.fillStyle = vig;
      g.fillRect(0, 0, W, H);
    }

    function initDustMotes() {
      dustMotes = [];
      for (let i = 0; i < 24; i++) {
        dustMotes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 1 + Math.random() * 2.2,
          vx: 4 + Math.random() * 10,
          vy: 2 + Math.random() * 6,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    function makePlayer(side) {
      const L = getLayout();
      return {
        side,
        x: side === 1 ? L.p1X : L.p2X,
        y: L.cy,
        vy: 0,
        score: 0,
        swingTimer: 0,
        swingCooldown: 0,
        swingDuration: 0.17,
        swingHitUsed: false,
        flash: 0,
        flipAnim: 0,
        smashes: 0,
        perfects: 0,
        tilt: 0,
      };
    }

    function resetMatch() {
      particles = [];
      shockwaves = [];
      callouts = [];
      const firstServer = Math.random() < 0.5 ? 1 : 2;
      state = {
        phase: 'serve', // 'serve' | 'rally' | 'point' | 'matchover'
        p1: makePlayer(1),
        p2: makePlayer(2),
        server: firstServer,
        pointCount: 0,
        serveTimer: 0.72,
        pointTimer: 0,
        pointMsg: '',
        pointSub: '',
        pointColor: PAL.accentOrange,
        winner: 0,
        overLock: 0,
        rally: 0,
        bestRally: 0,
        peakKmh: 0,
        hitStop: 0,
        shake: 0,
        netWobble: 0,
        netWobbleVel: 0,
        ball: {
          x: 0, y: 0, z: 18,
          vx: 0, vy: 0, vz: 0,
          spin: 0, // lateral magnus curve
          fire: 0, // 0 = normal, 1 = smash, 2 = super banana smash
          lastHitter: firstServer,
          bouncesOnHalf: 0,
          trail: [],
          visible: true,
        },
      };
      positionBallForServe();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function computeServer() {
      const total = state.p1.score + state.p2.score;
      const deuce = state.p1.score >= 10 && state.p2.score >= 10;
      if (deuce) {
        return (total % 2 === 0) ? 1 : 2;
      }
      return (Math.floor(total / 2) % 2 === 0) ? 1 : 2;
    }

    function positionBallForServe() {
      const L = getLayout();
      const s = state.server === 1 ? state.p1 : state.p2;
      const dir = state.server === 1 ? 1 : -1;
      const b = state.ball;
      b.x = s.x + dir * (L.paddleW * 1.45);
      b.y = s.y;
      b.z = 22;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      b.spin = 0;
      b.fire = 0;
      b.lastHitter = state.server;
      b.bouncesOnHalf = 0;
      b.trail = [];
      b.visible = true;
    }

    function launchServe(powerBoost = false) {
      if (state.phase !== 'serve') return;
      const L = getLayout();
      const dir = state.server === 1 ? 1 : -1;
      const serverP = state.server === 1 ? state.p1 : state.p2;
      const b = state.ball;
      const baseSpd = L.tw * (powerBoost ? 0.88 : 0.72);
      const aimY = clamp(serverP.vy * 0.45 + (Math.random() - 0.5) * L.th * 0.34, -L.th * 0.42, L.th * 0.42);
      b.vx = dir * baseSpd;
      b.vy = aimY;
      b.vz = powerBoost ? 145 : 175;
      b.z = 20;
      b.spin = powerBoost ? clamp(serverP.vy * 1.35, -360, 360) : 0;
      b.fire = powerBoost ? 1 : 0;
      b.lastHitter = state.server;
      b.bouncesOnHalf = 0;
      b.trail = [];
      state.rally = 1;
      state.phase = 'rally';
      serverP.flash = 0.25;
      playPingSound(powerBoost ? 1.18 : 0.95);
      spawnParticles(b.x, b.y, powerBoost ? 14 : 7, powerBoost ? PAL.accentOrange : PAL.chalkWhite, powerBoost ? 240 : 120);
      if (powerBoost) {
        addCallout(b.x + dir * 28, b.y - 24, '旋球发球!', PAL.accentOrange, 16);
      }
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      const deuce = state.p1.score >= 10 && state.p2.score >= 10;
      const tag = deuce ? ' · 平分加赛(须净胜2分)' : ' · 11分制';
      const rallyTxt = state.rally > 2 ? ` · ${state.rally}板对拉` : '';
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2${tag}${rallyTxt}`);
    }

    function playPingSound(pitchMul = 1.0, isSmash = false) {
      // Hollow celluloid ping + wooden paddle resonance
      ctx.audio.playTone(760 * pitchMul, 0.045, 'triangle', 0.34, 480 * pitchMul);
      ctx.audio.playTone(1520 * pitchMul, 0.03, 'sine', 0.18, 1180 * pitchMul);
      if (isSmash) {
        ctx.audio.playNoise(0.11, 0.36, 900, 5200);
        ctx.audio.playTone(240 * pitchMul, 0.14, 'sawtooth', 0.24, 95);
      }
    }

    function playBounceSound(intensity = 1) {
      ctx.audio.playTone(540 + intensity * 120, 0.032, 'triangle', 0.22 * clamp(intensity, 0.5, 1.2), 360);
    }

    function spawnParticles(x, y, count, color, speed = 220) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 3.5,
          life: 0.26 + Math.random() * 0.28,
          maxLife: 0.54,
          color,
        });
      }
    }

    function addShockwave(x, y, color, maxR = 72) {
      shockwaves.push({ x, y, r: 8, maxR, color, life: 0.32, maxLife: 0.32 });
    }

    function addCallout(x, y, text, color, size = 20) {
      callouts.push({ x, y, vy: -48, text, color, size, life: 0.85, maxLife: 0.85 });
    }

    function triggerSwing(player) {
      if (!state || state.phase === 'matchover') return;
      if (state.phase === 'serve') {
        if (state.server === player.side && state.serveTimer < 0.58) {
          player.swingTimer = player.swingDuration;
          player.swingCooldown = 0.26;
          player.swingHitUsed = true;
          launchServe(true);
        }
        return;
      }
      if (state.phase !== 'rally') return;
      if (player.swingCooldown > 0) return;

      player.swingTimer = player.swingDuration;
      player.swingCooldown = 0.30;
      player.swingHitUsed = false;

      // Subtle paddle whoosh
      ctx.audio.playNoise(0.05, 0.13, 1400, 4800);

      // Immediate sweet-spot check so pressing right as ball arrives feels razor-responsive
      checkPaddleHit(player, true);
    }

    function checkPaddleHit(player, fromFreshSwing = false) {
      const L = getLayout();
      const b = state.ball;
      const isP1 = player.side === 1;
      // Only hit when ball is moving toward this player
      if (isP1 && b.vx >= 0) return false;
      if (!isP1 && b.vx <= 0) return false;

      const dx = b.x - player.x;
      const dy = b.y - player.y;
      const swinging = player.swingTimer > 0 && !player.swingHitUsed;

      // Extended forward reach during active smash swing
      const xReachFront = swinging ? L.paddleW * 3.1 : L.paddleW * 1.15;
      const xReachBack = L.paddleW * 1.1;
      const inX = isP1
        ? (dx >= -xReachBack && dx <= xReachFront)
        : (dx <= xReachBack && dx >= -xReachFront);

      const yReach = L.paddleH * (swinging ? 0.62 : 0.54) + L.ballR;
      if (!inX || Math.abs(dy) > yReach) return false;

      // Hit registered!
      const dir = isP1 ? 1 : -1;
      const relY = clamp(dy / (L.paddleH * 0.55), -1, 1);

      // Determine timing quality
      const sweetDist = Math.abs(dx - dir * L.paddleW * 0.85);
      const isJustSmash = swinging && (fromFreshSwing || player.swingTimer > player.swingDuration * 0.28) && sweetDist < L.paddleW * 2.7;

      const rallyBoost = Math.min(state.rally * 0.045, 0.48);
      let speedX = L.tw * (0.82 + rallyBoost);
      let speedY = relY * L.th * 0.82 + player.vy * 0.32;
      let spin = relY * 140 + player.vy * 0.55;
      let fire = 0;

      if (isJustSmash) {
        player.swingHitUsed = true;
        player.smashes += 1;
        const isCounterSmash = b.fire >= 1;
        fire = isCounterSmash ? 2 : 1;
        speedX = L.tw * (isCounterSmash ? 1.48 : 1.32) * (1 + Math.min(state.rally * 0.025, 0.28));
        // Banana curve (Magnus force): strong lateral bend driven by paddle motion or edge brush
        const curveSign = Math.abs(player.vy) > 45
          ? Math.sign(player.vy)
          : (Math.abs(relY) > 0.18 ? -Math.sign(relY) : (Math.random() < 0.5 ? 1 : -1));
        const bananaStrength = (isCounterSmash ? 760 : 590) + Math.min(Math.abs(player.vy) * 0.9, 260);
        spin = curveSign * bananaStrength;
        // Aim slightly opposite to curve so the ball arcs outward then hooks back in like a banana!
        speedY = relY * L.th * 0.65 - curveSign * L.th * 0.36;

        state.hitStop = isCounterSmash ? 0.068 : 0.05;
        state.shake = Math.max(state.shake, isCounterSmash ? 11 : 7.5);
        player.perfects += 1;

        playPingSound(isCounterSmash ? 1.35 : 1.18, true);
        addShockwave(b.x, b.y, isCounterSmash ? PAL.accentGold : PAL.accentOrange, isCounterSmash ? 95 : 72);
        spawnParticles(b.x, b.y, isCounterSmash ? 28 : 18, PAL.accentOrange, 360);
        spawnParticles(b.x, b.y, isCounterSmash ? 14 : 8, PAL.accentGold, 280);

        const label = isCounterSmash ? '超燃反扣!!' : (Math.abs(spin) > 640 ? '香蕉弧圈!' : '精准暴扣!');
        addCallout(b.x + dir * 34, b.y - 28, label, isCounterSmash ? PAL.accentGold : PAL.accentOrange, isCounterSmash ? 24 : 20);
      } else {
        // Regular crisp return
        fire = 0;
        speedX = Math.max(speedX, Math.abs(b.vx) * 0.92);
        state.shake = Math.max(state.shake, 2.2);
        playPingSound(0.95 + Math.min(state.rally * 0.03, 0.35), false);
        spawnParticles(b.x, b.y, 8, PAL.chalkWhite, 150);
      }

      // Clamp max speed so it stays exhilarating yet humanly reactable
      const maxVx = L.tw * 1.95;
      speedX = clamp(speedX, L.tw * 0.72, maxVx);
      speedY = clamp(speedY, -L.th * 1.05, L.th * 1.05);

      b.x = player.x + dir * (L.paddleW * 0.8 + L.ballR);
      b.vx = dir * speedX;
      b.vy = speedY;
      b.vz = isJustSmash ? 135 : 185;
      b.z = Math.max(b.z, 16);
      b.spin = clamp(spin, -950, 950);
      b.fire = fire;
      b.lastHitter = player.side;
      b.bouncesOnHalf = 0;

      player.flash = 0.28;
      player.tilt = dir * (isJustSmash ? 0.42 : 0.22);

      state.rally += 1;
      if (state.rally > state.bestRally) state.bestRally = state.rally;
      const kmh = Math.round((Math.hypot(b.vx, b.vy) / L.tw) * 92);
      if (kmh > state.peakKmh) state.peakKmh = kmh;
      updateHud();
      return true;
    }

    function awardPoint(scorerSide, reasonText) {
      if (state.phase !== 'rally') return;
      const winnerP = scorerSide === 1 ? state.p1 : state.p2;
      winnerP.score += 1;
      winnerP.flipAnim = 1.0;

      const p1s = state.p1.score;
      const p2s = state.p2.score;
      ctx.reportScore(Math.max(p1s, p2s));

      // Check 11-point win-by-2 condition
      const isMatchOver = (p1s >= WIN_SCORE || p2s >= WIN_SCORE) && Math.abs(p1s - p2s) >= 2;

      if (isMatchOver) {
        state.phase = 'matchover';
        state.overLock = 0.65;
        state.winner = p1s > p2s ? 1 : 2;
        state.pointMsg = state.winner === 1 ? 'P1 红拍夺冠!' : 'P2 青拍夺冠!';
        state.pointSub = `${p1s} : ${p2s} · 最长${state.bestRally}板对拉`;
        state.pointColor = state.winner === 1 ? PAL.p1Edge : PAL.p2Edge;
        ctx.reportState('won');
        ctx.audio.sfx('win', 'wood');
        spawnParticles(W * 0.5, H * 0.42, 42, PAL.accentOrange, 340);
        spawnParticles(W * 0.5, H * 0.42, 28, PAL.chalkWhite, 280);
      } else {
        state.phase = 'point';
        state.pointTimer = 1.05;
        state.pointMsg = scorerSide === 1 ? 'P1 得分!' : 'P2 得分!';
        state.pointSub = reasonText;
        state.pointColor = scorerSide === 1 ? PAL.accentOrange : '#38bdf8';
        state.server = computeServer();
        ctx.audio.sfx('score', 'wood');
        if (p1s === 10 && p2s === 10) {
          addCallout(W * 0.5, H * 0.36, '10:10 平分加赛!', PAL.accentGold, 26);
          ctx.audio.sfx('bell', 'wood');
        } else if ((p1s >= 10 || p2s >= 10) && Math.abs(p1s - p2s) === 1) {
          addCallout(W * 0.5, H * 0.36, '赛点 MATCH POINT!', PAL.accentOrange, 24);
        }
      }
      updateHud();
    }

    function update(dt) {
      const L = getLayout();

      // Update ambient dust motes
      for (const m of dustMotes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt + Math.sin(m.phase + performance.now() * 0.001) * 3 * dt;
        if (m.x > W + 10) m.x = -10;
        if (m.y > H + 10) m.y = -10;
      }

      // Update particles, shockwaves, callouts even during hitStop for juicy punch
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.08, dt);
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.life -= dt;
        const t = 1 - s.life / s.maxLife;
        s.r = lerp(8, s.maxR, 1 - Math.pow(1 - t, 3));
        if (s.life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const cl = callouts[i];
        cl.y += cl.vy * dt;
        cl.vy *= Math.pow(0.2, dt);
        cl.life -= dt;
        if (cl.life <= 0) callouts.splice(i, 1);
      }

      // Net spring wobble
      state.netWobbleVel += (-180 * state.netWobble - 12 * state.netWobbleVel) * dt;
      state.netWobble += state.netWobbleVel * dt;

      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
      if (state.overLock > 0) state.overLock = Math.max(0, state.overLock - dt);
      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      // Update paddles (simultaneous 2P input)
      const moveSpeed = L.th * 1.48;
      const minY = L.ty + L.paddleH * 0.42;
      const maxY = L.ty + L.th - L.paddleH * 0.42;

      const updatePaddle = (p, upCode, downCode, targetX) => {
        p.x = targetX;
        const up = heldKeys.has(upCode) ? 1 : 0;
        const down = heldKeys.has(downCode) ? 1 : 0;
        const dir = down - up;
        const targetVy = dir * moveSpeed;
        p.vy = lerp(p.vy, targetVy, clamp(dt * 24, 0, 1));
        p.y = clamp(p.y + p.vy * dt, minY, maxY);
        if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);
        if (p.swingCooldown > 0) p.swingCooldown = Math.max(0, p.swingCooldown - dt);
        if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
        if (p.flipAnim > 0) p.flipAnim = Math.max(0, p.flipAnim - dt * 3.2);
        p.tilt = lerp(p.tilt, 0, clamp(dt * 12, 0, 1));
      };

      if (state.phase !== 'matchover') {
        updatePaddle(state.p1, 'KeyW', 'KeyS', L.p1X);
        updatePaddle(state.p2, 'ArrowUp', 'ArrowDown', L.p2X);
      }

      if (state.phase === 'serve') {
        positionBallForServe();
        // Cute serve toss bounce
        const t = 1 - state.serveTimer / 0.72;
        state.ball.z = 16 + Math.abs(Math.sin(t * Math.PI * 2)) * 22;
        state.serveTimer -= dt;
        if (state.serveTimer <= 0) {
          launchServe(false);
        }
        return;
      }

      if (state.phase === 'point') {
        state.pointTimer -= dt;
        if (state.pointTimer <= 0) {
          state.phase = 'serve';
          state.serveTimer = 0.68;
          state.rally = 0;
          positionBallForServe();
          updateHud();
        }
        return;
      }

      if (state.phase !== 'rally') return;

      // Sub-stepped ball physics so fast smashes NEVER tunnel through paddles or walls
      const b = state.ball;
      const steps = 4;
      const sdt = dt / steps;
      const prevSide = b.x < L.cx ? 1 : 2;

      for (let s = 0; s < steps; s++) {
        // Magnus banana curve applies perpendicular to motion
        b.vy += b.spin * sdt;
        // Slight spin decay over time
        b.spin *= Math.pow(0.68, sdt);

        const prevX = b.x;
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;

        // 3D height arc + table bounce
        b.vz -= 780 * sdt;
        b.z += b.vz * sdt;
        if (b.z <= 0) {
          b.z = 0;
          b.vz = Math.max(125, Math.abs(b.vz) * 0.78);
          playBounceSound(b.fire > 0 ? 1.25 : 0.85);
          spawnParticles(b.x, b.y, b.fire > 0 ? 6 : 3, b.fire > 0 ? PAL.accentOrange : PAL.chalkWhite, 75);
        }

        // Net crossing wobble
        if ((prevX < L.cx && b.x >= L.cx) || (prevX > L.cx && b.x <= L.cx)) {
          state.netWobbleVel += Math.sign(b.vx) * (b.fire > 0 ? 55 : 22);
        }

        // Top & bottom table rail cushions (keeps intense rally flow alive with crisp bounce)
        const topWall = L.ty + L.ballR + 3;
        const botWall = L.ty + L.th - L.ballR - 3;
        if (b.y < topWall) {
          b.y = topWall;
          b.vy = Math.abs(b.vy) * 0.94;
          b.spin *= -0.45;
          playBounceSound(0.95);
          spawnParticles(b.x, topWall, 6, PAL.chalkWhite, 120);
        } else if (b.y > botWall) {
          b.y = botWall;
          b.vy = -Math.abs(b.vy) * 0.94;
          b.spin *= -0.45;
          playBounceSound(0.95);
          spawnParticles(b.x, botWall, 6, PAL.chalkWhite, 120);
        }

        // Check paddle hits
        if (checkPaddleHit(state.p1, false)) break;
        if (checkPaddleHit(state.p2, false)) break;

        // Score when ball passes beyond the table edge
        const margin = L.ballR + 18;
        if (b.x < L.tx - margin) {
          spawnParticles(L.tx, clamp(b.y, L.ty, L.ty + L.th), 20, PAL.p2Edge, 240);
          awardPoint(2, b.fire > 0 ? 'P2 香蕉暴扣得分!' : 'P1 漏接出界');
          return;
        }
        if (b.x > L.tx + L.tw + margin) {
          spawnParticles(L.tx + L.tw, clamp(b.y, L.ty, L.ty + L.th), 20, PAL.accentOrange, 240);
          awardPoint(1, b.fire > 0 ? 'P1 香蕉暴扣得分!' : 'P2 漏接出界');
          return;
        }
      }

      // Record ball trail
      b.trail.push({ x: b.x, y: b.y, z: b.z, fire: b.fire });
      const maxTrail = b.fire >= 2 ? 22 : (b.fire === 1 ? 16 : 10);
      while (b.trail.length > maxTrail) b.trail.shift();

      // Fiery spark trail during smash
      if (b.fire > 0 && Math.random() < (b.fire >= 2 ? 0.9 : 0.6)) {
        particles.push({
          x: b.x + (Math.random() - 0.5) * 6,
          y: b.y - b.z * 0.28 + (Math.random() - 0.5) * 6,
          vx: -b.vx * 0.14 + (Math.random() - 0.5) * 65,
          vy: -b.vy * 0.14 + (Math.random() - 0.5) * 65,
          r: b.fire >= 2 ? 3.5 : 2.5,
          life: 0.22,
          maxLife: 0.22,
          color: Math.random() < 0.45 ? PAL.accentGold : PAL.accentOrange,
        });
      }
      void prevSide;
    }

    function drawSunShafts(t) {
      c.save();
      // Warm diagonal Japanese gym clerestory sunbeams
      const drift = Math.sin(t * 0.25) * 14;
      for (let i = 0; i < 3; i++) {
        const bx = W * (0.14 + i * 0.31) + drift;
        const grad = c.createLinearGradient(bx, 0, bx + W * 0.18, H);
        grad.addColorStop(0, 'rgba(255, 250, 230, 0.17)');
        grad.addColorStop(0.6, 'rgba(255, 244, 214, 0.06)');
        grad.addColorStop(1, 'rgba(255, 244, 214, 0)');
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(bx, 0);
        c.lineTo(bx + W * 0.13, 0);
        c.lineTo(bx + W * 0.28, H);
        c.lineTo(bx + W * 0.12, H);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    function drawTable(L) {
      c.save();

      // Deep gym floor drop shadow under table
      c.fillStyle = 'rgba(42, 24, 10, 0.34)';
      roundRect(c, L.tx + 10, L.ty + 14, L.tw, L.th, 8);
      c.fill();

      // Solid timber outer frame around table
      c.fillStyle = PAL.woodFrame;
      roundRect(c, L.tx - 6, L.ty - 6, L.tw + 12, L.th + 12, 8);
      c.fill();

      // Main tournament blue tabletop
      const tGrad = c.createLinearGradient(L.tx, L.ty, L.tx, L.ty + L.th);
      tGrad.addColorStop(0, PAL.tableHighlight);
      tGrad.addColorStop(0.5, PAL.tableBlue);
      tGrad.addColorStop(1, PAL.tableDeep);
      c.fillStyle = tGrad;
      roundRect(c, L.tx, L.ty, L.tw, L.th, 4);
      c.fill();

      // Subtle sunlit sheen across tabletop
      const sheen = c.createLinearGradient(L.tx, L.ty, L.tx + L.tw * 0.7, L.ty + L.th);
      sheen.addColorStop(0, 'rgba(248, 250, 252, 0.10)');
      sheen.addColorStop(0.45, 'rgba(248, 250, 252, 0.02)');
      sheen.addColorStop(1, 'rgba(15, 23, 42, 0.12)');
      c.fillStyle = sheen;
      roundRect(c, L.tx, L.ty, L.tw, L.th, 4);
      c.fill();

      // Crisp white ITTF court markings
      c.strokeStyle = PAL.chalkWhite;
      c.lineWidth = 3;
      c.strokeRect(L.tx + 5, L.ty + 5, L.tw - 10, L.th - 10);

      // Center horizontal doubles service line
      c.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(L.tx + 5, L.cy);
      c.lineTo(L.tx + L.tw - 5, L.cy);
      c.stroke();

      // Subtle sweet-spot smash zone tint near baselines
      const zoneW = L.paddleW * 3.4;
      c.fillStyle = 'rgba(249, 115, 22, 0.08)';
      c.fillRect(L.p1X, L.ty + 7, zoneW, L.th - 14);
      c.fillStyle = 'rgba(56, 189, 248, 0.08)';
      c.fillRect(L.p2X - zoneW, L.ty + 7, zoneW, L.th - 14);

      // Center net with subtle dynamic wobble
      const nx = L.cx;
      const wob = state.netWobble;
      // Net shadow on table
      c.strokeStyle = 'rgba(10, 24, 48, 0.35)';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(nx + 4, L.ty);
      c.quadraticCurveTo(nx + 4 + wob, L.cy, nx + 4, L.ty + L.th);
      c.stroke();

      // Woven net mesh
      c.strokeStyle = 'rgba(248, 250, 252, 0.32)';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(nx, L.ty - 8);
      c.quadraticCurveTo(nx + wob, L.cy, nx, L.ty + L.th + 8);
      c.stroke();

      // White top net tape
      c.strokeStyle = PAL.chalkWhite;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(nx, L.ty - 8);
      c.quadraticCurveTo(nx + wob, L.cy, nx, L.ty + L.th + 8);
      c.stroke();

      // Net posts (brass/iron clamp posts)
      for (const py of [L.ty - 10, L.ty + L.th + 10]) {
        c.fillStyle = PAL.woodFrame;
        c.beginPath();
        c.arc(nx, py, 6.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.accentOrange;
        c.beginPath();
        c.arc(nx, py, 3, 0, Math.PI * 2);
        c.fill();
      }

      c.restore();
    }

    function drawPaddle(p, L) {
      const isP1 = p.side === 1;
      const dir = isP1 ? 1 : -1;
      const swingProg = p.swingTimer > 0 ? Math.sin((p.swingTimer / p.swingDuration) * Math.PI) : 0;
      const lungeX = dir * swingProg * 15;
      const kPre = isP1 ? 'p1' : 'p2';
      const rawPx = p.x + lungeX;
      const px = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', rawPx, 7.5, 220) : rawPx;
      const py = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', p.y, 7.5, 220) : p.y;

      c.save();

      // Smash swing arc sweep effect
      if (swingProg > 0.05) {
        c.save();
        c.translate(px, py);
        const arcColor = isP1 ? 'rgba(249, 115, 22, 0.42)' : 'rgba(56, 189, 248, 0.42)';
        c.strokeStyle = arcColor;
        c.lineWidth = 4 + swingProg * 6;
        c.beginPath();
        if (isP1) {
          c.arc(-8, 0, L.paddleH * 0.56, -0.75, 0.75);
        } else {
          c.arc(8, 0, L.paddleH * 0.56, Math.PI - 0.75, Math.PI + 0.75);
        }
        c.stroke();
        c.restore();
      }

      c.translate(px, py);
      c.rotate(p.tilt + dir * swingProg * 0.24);

      // Paddle shadow
      c.fillStyle = 'rgba(10, 22, 42, 0.35)';
      roundRect(c, -L.paddleW * 0.5 + 4, -L.paddleH * 0.5 + 6, L.paddleW, L.paddleH, L.paddleW * 0.48);
      c.fill();

      // Wooden handle extending outward from table
      c.fillStyle = '#d4a373';
      c.strokeStyle = PAL.woodBeam;
      c.lineWidth = 1.5;
      const hx = isP1 ? -L.paddleW * 1.45 : L.paddleW * 0.35;
      roundRect(c, hx, -6, L.paddleW * 1.15, 12, 4);
      c.fill();
      c.stroke();

      // Hinoki plywood core rim
      c.fillStyle = '#f3d5a5';
      roundRect(c, -L.paddleW * 0.55, -L.paddleH * 0.5, L.paddleW * 1.1, L.paddleH, L.paddleW * 0.5);
      c.fill();

      // High-grip rubber face
      const rubberGrad = c.createLinearGradient(-L.paddleW * 0.5, -L.paddleH * 0.5, L.paddleW * 0.5, L.paddleH * 0.5);
      if (isP1) {
        rubberGrad.addColorStop(0, '#ef4444');
        rubberGrad.addColorStop(1, '#b91c1c');
      } else {
        rubberGrad.addColorStop(0, '#14b8a6');
        rubberGrad.addColorStop(1, '#0f766e');
      }
      c.fillStyle = p.flash > 0 ? PAL.accentGold : rubberGrad;
      roundRect(c, -L.paddleW * 0.42, -L.paddleH * 0.46, L.paddleW * 0.84, L.paddleH * 0.92, L.paddleW * 0.4);
      c.fill();

      // Center sweet-spot glint (shows smash ready vs cooldown)
      const ready = p.swingCooldown <= 0;
      c.fillStyle = ready ? 'rgba(248, 250, 252, 0.85)' : 'rgba(248, 250, 252, 0.25)';
      c.fillRect(dir * (L.paddleW * 0.22) - 1.5, -L.paddleH * 0.18, 3, L.paddleH * 0.36);

      c.restore();
    }

    function drawBall(L) {
      const b = state.ball;
      if (!b.visible) return;

      // Comet / banana-curve ribbon trail
      if (b.trail.length > 1) {
        for (let i = 1; i < b.trail.length; i++) {
          const p0 = b.trail[i - 1];
          const p1 = b.trail[i];
          const ratio = i / b.trail.length;
          c.strokeStyle = b.fire >= 2
            ? `rgba(253, 224, 71, ${ratio * 0.85})`
            : (b.fire === 1
              ? `rgba(249, 115, 22, ${ratio * 0.78})`
              : `rgba(248, 250, 252, ${ratio * 0.42})`);
          c.lineWidth = L.ballR * (0.4 + ratio * (b.fire > 0 ? 1.55 : 0.9));
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(p0.x, p0.y - p0.z * 0.28);
          c.lineTo(p1.x, p1.y - p1.z * 0.28);
          c.stroke();
        }
      }

      const vbx = ctx.smoothNet ? ctx.smoothNet('ball_x', b.x, 13.5, 220) : b.x;
      const vby = ctx.smoothNet ? ctx.smoothNet('ball_y', b.y, 13.5, 220) : b.y;

      // Shadow directly on table
      const shadowScale = clamp(1 - b.z / 130, 0.45, 1);
      c.fillStyle = 'rgba(8, 20, 40, 0.38)';
      c.beginPath();
      c.ellipse(vbx + 3, vby + 4, L.ballR * shadowScale, L.ballR * 0.72 * shadowScale, 0, 0, Math.PI * 2);
      c.fill();

      // Ball body lifted by height z
      const bx = vbx;
      const by = vby - b.z * 0.28;
      const br = L.ballR * (1 + b.z * 0.0045);

      if (b.fire > 0) {
        // Fiery glow aura
        const glow = c.createRadialGradient(bx, by, br * 0.3, bx, by, br * 2.5);
        glow.addColorStop(0, b.fire >= 2 ? 'rgba(253, 224, 71, 0.85)' : 'rgba(249, 115, 22, 0.75)');
        glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
        c.fillStyle = glow;
        c.beginPath();
        c.arc(bx, by, br * 2.5, 0, Math.PI * 2);
        c.fill();
      }

      const bGrad = c.createRadialGradient(bx - br * 0.32, by - br * 0.32, br * 0.15, bx, by, br);
      if (b.fire > 0) {
        bGrad.addColorStop(0, '#fffbeb');
        bGrad.addColorStop(0.55, '#fb923c');
        bGrad.addColorStop(1, '#ea580c');
      } else {
        bGrad.addColorStop(0, '#ffffff');
        bGrad.addColorStop(0.7, '#fef3c7');
        bGrad.addColorStop(1, '#e2d4b7');
      }
      c.fillStyle = bGrad;
      c.beginPath();
      c.arc(bx, by, br, 0, Math.PI * 2);
      c.fill();

      // Subtle seam stroke
      c.strokeStyle = b.fire > 0 ? '#c2410c' : 'rgba(30, 41, 59, 0.22)';
      c.lineWidth = 1.2;
      c.stroke();
    }

    function drawWoodenScoreboard(L) {
      const bw = clamp(W * 0.48, 300, 470);
      const bh = clamp(L.topHud * 0.72, 54, 68);
      const bx = (W - bw) * 0.5;
      const by = clamp((L.topHud - bh) * 0.5, 10, 22);

      c.save();
      // Drop shadow
      c.fillStyle = 'rgba(42, 24, 10, 0.28)';
      roundRect(c, bx + 3, by + 5, bw, bh, 10);
      c.fill();

      // Japanese cedar wood plaque frame
      const woodG = c.createLinearGradient(bx, by, bx, by + bh);
      woodG.addColorStop(0, '#6b4226');
      woodG.addColorStop(1, '#432815');
      c.fillStyle = woodG;
      roundRect(c, bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = '#d4a373';
      c.lineWidth = 2;
      c.stroke();

      // Brass binding rings at top of flip cards
      const cardW = 54;
      const cardH = bh - 14;
      const p1CardX = W * 0.5 - cardW - 18;
      const p2CardX = W * 0.5 + 18;
      const cardY = by + 7;

      const drawFlipCard = (x, score, flipAnim, accent) => {
        c.save();
        c.translate(x + cardW * 0.5, cardY + cardH * 0.5);
        const sy = flipAnim > 0 ? Math.max(0.15, Math.abs(Math.cos(flipAnim * Math.PI))) : 1;
        c.scale(1, sy);
        c.fillStyle = PAL.chalkWhite;
        roundRect(c, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 6);
        c.fill();
        // Horizontal flip hinge line
        c.fillStyle = 'rgba(30, 41, 59, 0.14)';
        c.fillRect(-cardW * 0.5, -0.8, cardW, 1.6);
        // Score number
        c.fillStyle = accent;
        c.font = `900 ${Math.round(cardH * 0.68)}px "Hiragino Sans", "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(score).padStart(2, '0'), 0, 1);
        c.restore();

        // Brass rings
        c.fillStyle = '#eab308';
        c.fillRect(x + 12, cardY - 3, 4, 8);
        c.fillRect(x + cardW - 16, cardY - 3, 4, 8);
      };

      drawFlipCard(p1CardX, state.p1.score, state.p1.flipAnim, '#b91c1c');
      drawFlipCard(p2CardX, state.p2.score, state.p2.flipAnim, '#0f766e');

      // Center colon / rally badge
      c.fillStyle = PAL.chalkWhite;
      c.font = '800 22px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(':', W * 0.5, by + bh * 0.48);

      // P1 label & serve dot
      c.textAlign = 'right';
      c.fillStyle = '#fef3c7';
      c.font = '800 14px "PingFang SC", system-ui, sans-serif';
      c.fillText('P1 红拍', p1CardX - 12, by + bh * 0.36);
      c.fillStyle = state.server === 1 ? PAL.accentOrange : 'rgba(248,250,252,0.45)';
      c.font = '700 11px "PingFang SC", system-ui, sans-serif';
      c.fillText(state.server === 1 ? '● 发球权' : '接发球', p1CardX - 12, by + bh * 0.68);

      // P2 label & serve dot
      c.textAlign = 'left';
      c.fillStyle = '#fef3c7';
      c.font = '800 14px "PingFang SC", system-ui, sans-serif';
      c.fillText('P2 青拍', p2CardX + cardW + 12, by + bh * 0.36);
      c.fillStyle = state.server === 2 ? '#38bdf8' : 'rgba(248,250,252,0.45)';
      c.font = '700 11px "PingFang SC", system-ui, sans-serif';
      c.fillText(state.server === 2 ? '● 发球权' : '接发球', p2CardX + cardW + 12, by + bh * 0.68);

      // Live rally counter pill to the right of scoreboard if rally >= 3
      if (state.rally >= 3 && state.phase === 'rally') {
        const pillText = `${state.rally} 板对拉`;
        c.font = '800 13px "PingFang SC", system-ui, sans-serif';
        const pw = c.measureText(pillText).width + 22;
        const px = bx + bw + 12;
        if (px + pw < W - 12) {
          c.fillStyle = state.ball.fire > 0 ? PAL.accentOrange : PAL.tableBlue;
          roundRect(c, px, by + bh * 0.5 - 14, pw, 28, 14);
          c.fill();
          c.fillStyle = PAL.chalkWhite;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(pillText, px + pw * 0.5, by + bh * 0.5);
        }
      }

      c.restore();
    }

    function drawKeycapHints(L) {
      const y = H - L.bottomHud * 0.52;
      c.save();
      c.textBaseline = 'middle';

      const drawKey = (x, label, highlight = false) => {
        c.font = '800 12px ui-monospace, SFMono-Regular, monospace';
        const kw = Math.max(24, c.measureText(label).width + 12);
        c.fillStyle = highlight ? PAL.accentOrange : 'rgba(248, 250, 252, 0.92)';
        roundRect(c, x, y - 12, kw, 24, 5);
        c.fill();
        c.strokeStyle = highlight ? '#9a3412' : '#78350f';
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = highlight ? '#ffffff' : '#3d2514';
        c.textAlign = 'center';
        c.fillText(label, x + kw * 0.5, y + 0.5);
        return kw;
      };

      // Left P1 hint strip
      let lx = Math.max(18, L.tx);
      c.fillStyle = '#3d2514';
      c.font = '800 13px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText('P1', lx, y);
      lx += 24;
      lx += drawKey(lx, 'W', heldKeys.has('KeyW')) + 4;
      lx += drawKey(lx, 'S', heldKeys.has('KeyS')) + 6;
      c.fillStyle = '#4a2e19';
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText('移拍', lx, y);
      lx += 30;
      lx += drawKey(lx, 'D', heldKeys.has('KeyD') || state.p1.swingTimer > 0) + 6;
      c.fillStyle = '#9a3412';
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.fillText('触球暴扣', lx, y);

      // Right P2 hint strip
      const rxEnd = Math.min(W - 18, L.tx + L.tw);
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillStyle = '#0f766e';
      c.fillText('触球暴扣', rxEnd, y);
      let rx = rxEnd - 54;
      rx -= 28;
      drawKey(rx, '←', heldKeys.has('ArrowLeft') || state.p2.swingTimer > 0);
      rx -= 36;
      c.fillStyle = '#4a2e19';
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillText('移拍', rx + 28, y);
      rx -= 28;
      drawKey(rx, '↓', heldKeys.has('ArrowDown'));
      rx -= 28;
      drawKey(rx, '↑', heldKeys.has('ArrowUp'));
      rx -= 8;
      c.fillStyle = '#3d2514';
      c.font = '800 13px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillText('P2', rx, y);

      // Subtle center rule reminder
      c.fillStyle = 'rgba(61, 37, 20, 0.72)';
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('移动+触球瞬间按扣杀键 = 香蕉弧圈暴扣 · 11分制决胜', W * 0.5, y);

      c.restore();
    }

    function drawOverlay() {
      if (state.phase === 'point') {
        c.save();
        const bw = 270;
        const bh = 74;
        const bx = (W - bw) * 0.5;
        const by = H * 0.5 - bh * 0.5;
        c.fillStyle = 'rgba(20, 34, 58, 0.88)';
        roundRect(c, bx, by, bw, bh, 12);
        c.fill();
        c.strokeStyle = state.pointColor;
        c.lineWidth = 3;
        c.stroke();

        c.fillStyle = state.pointColor;
        c.font = '900 24px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.pointMsg, W * 0.5, by + 28);

        c.fillStyle = PAL.chalkWhite;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.pointSub, W * 0.5, by + 54);
        c.restore();
      } else if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(20, 14, 8, 0.58)';
        c.fillRect(0, 0, W, H);

        const cw = clamp(W * 0.54, 330, 460);
        const ch = 258;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;

        // Warm cedar victory plaque
        c.fillStyle = '#fbf6ec';
        roundRect(c, cx, cy, cw, ch, 14);
        c.fill();
        c.strokeStyle = PAL.woodBeam;
        c.lineWidth = 5;
        c.stroke();

        // Top accent ribbon
        c.fillStyle = state.winner === 1 ? '#dc2626' : '#0f766e';
        roundRect(c, cx + 10, cy + 10, cw - 20, 48, 8);
        c.fill();

        c.fillStyle = PAL.chalkWhite;
        c.font = '900 26px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.pointMsg, W * 0.5, cy + 35);

        // Final score
        c.fillStyle = PAL.ink;
        c.font = '900 42px system-ui, sans-serif';
        c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 98);

        // Match stats
        c.fillStyle = '#475569';
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(
          `最长对拉 ${state.bestRally} 板  ·  最高球速 ${state.peakKmh} km/h  ·  暴扣 P1:${state.p1.perfects} / P2:${state.p2.perfects}`,
          W * 0.5,
          cy + 146
        );

        // Instant Rematch button
        const btnW = 196;
        const btnH = 46;
        const btnX = W * 0.5 - btnW * 0.5;
        const btnY = cy + ch - 68;
        rematchBtnRect = { x: btnX, y: btnY, w: btnW, h: btnH };

        c.fillStyle = PAL.accentOrange;
        roundRect(c, btnX, btnY, btnW, btnH, 10);
        c.fill();
        c.strokeStyle = '#9a3412';
        c.lineWidth = 2;
        c.stroke();

        c.fillStyle = '#ffffff';
        c.font = '900 17px "PingFang SC", system-ui, sans-serif';
        c.fillText('再来一局 (空格/点击)', W * 0.5, btnY + btnH * 0.5 + 1);
        c.restore();
      }
    }

    function render(t) {
      buildFloorTexture();
      const L = getLayout();

      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // 1. Japanese timber gym floor
      c.drawImage(floorCanvas, 0, 0);

      // 2. Table tennis table + net
      drawTable(L);

      // 3. Shockwaves
      for (const s of shockwaves) {
        const a = clamp(s.life / s.maxLife, 0, 1);
        c.save();
        c.strokeStyle = s.color;
        c.globalAlpha = a * 0.85;
        c.lineWidth = 2 + a * 4;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // 4. Paddles
      drawPaddle(state.p1, L);
      drawPaddle(state.p2, L);

      // 5. Ball + trail
      drawBall(L);

      // 6. Particles
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // 7. Sunlit shafts & floating dust motes (atmosphere)
      drawSunShafts(t);
      c.save();
      c.fillStyle = 'rgba(255, 250, 232, 0.42)';
      for (const m of dustMotes) {
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      // 8. Action callouts
      for (const cl of callouts) {
        c.save();
        c.globalAlpha = clamp(cl.life / cl.maxLife, 0, 1);
        c.font = `900 ${cl.size}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        c.strokeText(cl.text, cl.x, cl.y);
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y);
        c.restore();
      }

      c.restore(); // end shake transform

      // 9. Wooden flip scoreboard & bottom keycap hints
      drawWoodenScoreboard(L);
      drawKeycapHints(L);
      drawOverlay();
    }

    function roundRect(ctx2d, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx2d.beginPath();
      ctx2d.moveTo(x + rr, y);
      ctx2d.arcTo(x + w, y, x + w, y + h, rr);
      ctx2d.arcTo(x + w, y + h, x, y + h, rr);
      ctx2d.arcTo(x, y + h, x, y, rr);
      ctx2d.arcTo(x, y, x + w, y, rr);
      ctx2d.closePath();
    }

    // Input handlers (strictly e.code so CapsLock & Chinese IME never break 2P)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      heldKeys.add(e.code);

      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (state.overLock <= 0 && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyR')) {
          ctx.audio.sfx('click', 'wood');
          resetMatch();
        }
        return;
      }

      if (e.code === 'KeyD') {
        triggerSwing(state.p1);
      } else if (e.code === 'ArrowLeft') {
        triggerSwing(state.p2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onBlur = () => heldKeys.clear();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    const onPointerDown = (e) => {
      if (state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const b = rematchBtnRect;
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        ctx.audio.sfx('click', 'wood');
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      floorCanvas = null;
      const L = getLayout();
      if (state) {
        state.p1.x = L.p1X;
        state.p2.x = L.p2X;
        state.p1.y = clamp(state.p1.y, L.ty + L.paddleH * 0.42, L.ty + L.th - L.paddleH * 0.42);
        state.p2.y = clamp(state.p2.y, L.ty + L.paddleH * 0.42, L.ty + L.th - L.paddleH * 0.42);
        if (state.phase === 'serve') positionBallForServe();
      }
    });

    initDustMotes();
    resetMatch();

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
