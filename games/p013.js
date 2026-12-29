// p013 - 双人绿茵像素足球 (2P Pixel Micro Soccer)
// Visual Style: 16-bit复古绿茵场 (复古像素与CRT)
// Palette: ['#166534', '#facc15', '#ffffff']

export default {
  id: 'p013',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container, { pixelated: true });
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      stadiumBg: '#0b2416',
      turfA: '#166534',
      turfB: '#1b7a3f',
      turfEdge: '#114d28',
      line: '#ffffff',
      gold: '#facc15',
      goldDark: '#ca8a04',
      p1: '#facc15',      // P1 金靴队 (16-bit Brazil Gold)
      p1Trim: '#14532d',
      p2: '#ef4444',      // P2 红魔队 (16-bit Arcade Red)
      p2Trim: '#ffffff',
      skin: '#fed7aa',
      dark: '#0f172a',
      net: 'rgba(255, 255, 255, 0.72)',
      fire: '#fb923c',
    };

    const MATCH_SECONDS = 90;
    const held = {
      p1: { up: false, down: false, left: false, right: false, act: false },
      p2: { up: false, down: false, left: false, right: false, act: false },
    };

    let pitch = { x: 0, y: 0, w: 0, h: 0, goalW: 24, goalH: 120, goalTop: 0, goalBot: 0 };
    let rematchBtn = { x: 0, y: 0, w: 0, h: 0 };
    let state = null;
    let particles = [];
    let trail = [];
    let callouts = [];

    function computeLayout() {
      const topBar = clamp(H * 0.15, 66, 86);
      const botBar = clamp(H * 0.105, 44, 58);
      const padX = clamp(W * 0.065, 34, 62);
      const availW = Math.max(260, W - padX * 2);
      const availH = Math.max(170, H - topBar - botBar);

      // Keep crisp soccer field proportion (~1.62:1)
      let pw = availW;
      let ph = pw / 1.62;
      if (ph > availH) {
        ph = availH;
        pw = ph * 1.62;
      }
      pw = Math.floor(pw);
      ph = Math.floor(ph);

      const x = Math.floor((W - pw) / 2);
      const y = Math.floor(topBar + (availH - ph) / 2);
      const goalH = Math.floor(ph * 0.36);
      const goalW = clamp(Math.floor(pw * 0.048), 18, 30);
      pitch = {
        x, y, w: pw, h: ph,
        goalW, goalH,
        goalTop: Math.floor(y + (ph - goalH) / 2),
        goalBot: Math.floor(y + (ph + goalH) / 2),
      };
    }

    function makePlayer(id) {
      const isP1 = id === 1;
      return {
        id,
        name: isP1 ? 'P1 金靴队' : 'P2 红魔队',
        num: isP1 ? '10' : '7',
        color: isP1 ? PAL.p1 : PAL.p2,
        trim: isP1 ? PAL.p1Trim : PAL.p2Trim,
        x: pitch.x + pitch.w * (isP1 ? 0.24 : 0.76),
        y: pitch.y + pitch.h * 0.5,
        vx: 0,
        vy: 0,
        facing: isP1 ? 0 : Math.PI,
        r: clamp(pitch.h * 0.056, 12, 18),
        charging: false,
        charge: 0,
        dashTimer: 0,
        dashCooldown: 0,
        kickCooldown: 0,
        stunTimer: 0,
        anim: 0,
        score: 0,
        shots: 0,
      };
    }

    function makeBall() {
      return {
        x: pitch.x + pitch.w * 0.5,
        y: pitch.y + pitch.h * 0.5,
        vx: 0,
        vy: 0,
        r: clamp(pitch.h * 0.035, 7, 11),
        spin: 0,
        superTimer: 0,
        lastTouch: 0,
      };
    }

    function resetPositions(kickoffTo = 0) {
      const s1 = state.p1.score, sh1 = state.p1.shots;
      const s2 = state.p2.score, sh2 = state.p2.shots;
      state.p1 = makePlayer(1);
      state.p2 = makePlayer(2);
      state.p1.score = s1; state.p1.shots = sh1;
      state.p2.score = s2; state.p2.shots = sh2;
      state.ball = makeBall();
      if (kickoffTo === 1) state.ball.x -= pitch.w * 0.04;
      if (kickoffTo === 2) state.ball.x += pitch.w * 0.04;
      trail = [];
    }

    function resetMatch() {
      particles = [];
      trail = [];
      callouts = [];
      clearHeld();
      state = {
        phase: 'kickoff', // 'kickoff' | 'playing' | 'goal' | 'golden_intro' | 'matchover'
        timeLeft: MATCH_SECONDS,
        isGoldenGoal: false,
        phaseTimer: 1.2,
        hitStop: 0,
        shake: 0,
        flash: 0,
        netRippleL: 0,
        netRippleR: 0,
        goalScorer: 0,
        winner: 0,
        p1: makePlayer(1),
        p2: makePlayer(2),
        ball: makeBall(),
      };
      ctx.audio.playTone(1760, 0.14, 'square', 0.18, 1980);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function clearHeld() {
      for (const p of [held.p1, held.p2]) {
        p.up = p.down = p.left = p.right = p.act = false;
      }
    }

    function formatClock(sec) {
      const s = Math.max(0, Math.ceil(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    function updateHud() {
      if (!state) return;
      const clk = state.isGoldenGoal ? '金球加时' : formatClock(state.timeLeft);
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · ${clk}`);
    }

    function spawnBurst(x, y, count, colors, speed = 180) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * speed;
        particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 3 + Math.floor(Math.random() * 4),
          color: colors[i % colors.length],
          life: 0.3 + Math.random() * 0.45,
          maxLife: 0.75,
        });
      }
    }

    function addCallout(x, y, text, color) {
      callouts.push({ x, y, text, color, life: 0.95, maxLife: 0.95, vy: -36 });
    }

    function playWhistle(long = false) {
      ctx.audio.playTone(2180, long ? 0.36 : 0.16, 'square', 0.15, long ? 2040 : 2320);
      ctx.setTimeout(() => ctx.audio.playTone(2320, 0.12, 'square', 0.12, 2150), 90);
    }

    function executeActionRelease(p, input) {
      const b = state.ball;
      const d = dist(p.x, p.y, b.x, b.y);
      const kickRange = p.r + b.r + 22;
      const chargeAmt = p.charge;
      p.charging = false;
      p.charge = 0;

      // Determine aim direction
      let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      let aim = p.facing;
      if (ix !== 0 || iy !== 0) {
        aim = Math.atan2(iy, ix);
        p.facing = aim;
      }

      if (d <= kickRange && p.stunTimer <= 0) {
        // Shoot the ball!
        const pwr = clamp(0.45 + chargeAmt * 0.75, 0.45, 1.2);
        const isSuper = chargeAmt >= 0.65;
        const shotSpeed = pitch.w * (0.78 + pwr * 0.68);
        b.vx = Math.cos(aim) * shotSpeed + p.vx * 0.25;
        b.vy = Math.sin(aim) * shotSpeed + p.vy * 0.25;
        b.lastTouch = p.id;
        b.superTimer = isSuper ? 0.68 : 0;
        p.kickCooldown = 0.2;
        p.shots += 1;

        if (isSuper) {
          state.hitStop = 0.055;
          state.shake = 10;
          spawnBurst(b.x, b.y, 18, [PAL.gold, PAL.fire, PAL.line], 240);
          addCallout(p.x, p.y - 24, '爆射!!', PAL.gold);
          ctx.audio.sfx('explosion');
          ctx.audio.sfx('laser', 'retro');
        } else {
          state.shake = Math.max(state.shake, 3.5);
          spawnBurst(b.x, b.y, 7, [PAL.line, p.color], 120);
          ctx.audio.playTone(210, 0.09, 'square', 0.22, 95);
        }
      } else if (p.dashCooldown <= 0 && p.stunTimer <= 0) {
        // Sprint / Slide Tackle lunge!
        const lungeSpd = pitch.w * 0.68;
        p.vx = Math.cos(aim) * lungeSpd;
        p.vy = Math.sin(aim) * lungeSpd;
        p.dashTimer = 0.18;
        p.dashCooldown = 0.55;
        spawnBurst(p.x, p.y, 8, ['#4ade80', PAL.line], 110);
        ctx.audio.playTone(340, 0.08, 'square', 0.14, 180);
      }
    }

    function updatePlayer(p, input, dt) {
      p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);

      let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      const len = Math.hypot(ix, iy);
      if (len > 0) {
        ix /= len;
        iy /= len;
        p.facing = Math.atan2(iy, ix);
      }

      // Charging or releasing kick/tackle
      if (input.act && p.stunTimer <= 0) {
        if (!p.charging) {
          p.charging = true;
          p.charge = 0;
        }
        p.charge = Math.min(1, p.charge + dt * 1.35);
      } else if (p.charging) {
        executeActionRelease(p, input);
      }

      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
      } else {
        const speed = pitch.w * (p.stunTimer > 0 ? 0.14 : (p.charging ? 0.24 : 0.36));
        const accel = speed * 11;
        p.vx += ix * accel * dt;
        p.vy += iy * accel * dt;
        p.vx *= Math.pow(0.0008, dt);
        p.vy *= Math.pow(0.0008, dt);
        const cur = Math.hypot(p.vx, p.vy);
        if (cur > speed) {
          p.vx = (p.vx / cur) * speed;
          p.vy = (p.vy / cur) * speed;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Clamp player to pitch bounds (slightly into goal line allowed)
      const pad = p.r;
      p.x = clamp(p.x, pitch.x + pad * 0.7, pitch.x + pitch.w - pad * 0.7);
      p.y = clamp(p.y, pitch.y + pad, pitch.y + pitch.h - pad);

      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 20) p.anim += dt * clamp(spd * 0.08, 6, 16);
    }

    function resolvePlayerCollision() {
      const a = state.p1, b = state.p2;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.r + b.r;
      if (d >= minD || d < 0.001) return;

      const nx = dx / d, ny = dy / d;
      const over = (minD - d) * 0.5;
      a.x -= nx * over; a.y -= ny * over;
      b.x += nx * over; b.y += ny * over;

      // Slide tackle knockback!
      if (a.dashTimer > 0 && b.dashTimer <= 0) {
        b.vx += nx * pitch.w * 0.42;
        b.vy += ny * pitch.w * 0.42;
        b.stunTimer = 0.28;
        b.charging = false; b.charge = 0;
        spawnBurst((a.x + b.x) / 2, (a.y + b.y) / 2, 10, [PAL.gold, PAL.line], 150);
        addCallout(b.x, b.y - 20, '抢断!', PAL.p1);
        ctx.audio.sfx('hit', 'retro');
      } else if (b.dashTimer > 0 && a.dashTimer <= 0) {
        a.vx -= nx * pitch.w * 0.42;
        a.vy -= ny * pitch.w * 0.42;
        a.stunTimer = 0.28;
        a.charging = false; a.charge = 0;
        spawnBurst((a.x + b.x) / 2, (a.y + b.y) / 2, 10, [PAL.p2, PAL.line], 150);
        addCallout(a.x, a.y - 20, '抢断!', PAL.p2);
        ctx.audio.sfx('hit', 'retro');
      } else {
        const push = 95;
        a.vx -= nx * push; a.vy -= ny * push;
        b.vx += nx * push; b.vy += ny * push;
      }
    }

    function updateBall(dt) {
      const b = state.ball;
      b.superTimer = Math.max(0, b.superTimer - dt);

      // Substeps to prevent high-speed tunneling past goalposts
      const steps = 3;
      const sdt = dt / steps;

      for (let s = 0; s < steps; s++) {
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;

        // Grass rolling friction
        const friction = Math.pow(0.28, sdt);
        b.vx *= friction;
        b.vy *= friction;

        // Player-ball dribbling & collision
        for (const p of [state.p1, state.p2]) {
          if (p.kickCooldown > 0) continue;
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const d = Math.hypot(dx, dy);
          const minD = p.r + b.r;
          if (d < minD && d > 0.0001) {
            const nx = dx / d, ny = dy / d;
            b.x = p.x + nx * (minD + 0.5);
            b.y = p.y + ny * (minD + 0.5);

            // Soft dribble touch forward along player velocity
            const pSpd = Math.hypot(p.vx, p.vy);
            const carryBoost = p.dashTimer > 0 ? 1.55 : 1.18;
            const rvx = b.vx - p.vx;
            const rvy = b.vy - p.vy;
            const rel = rvx * nx + rvy * ny;
            if (rel < 0) {
              b.vx -= 1.25 * rel * nx;
              b.vy -= 1.25 * rel * ny;
            }
            if (pSpd > 25) {
              b.vx = lerp(b.vx, p.vx * carryBoost + nx * 65, 0.55);
              b.vy = lerp(b.vy, p.vy * carryBoost + ny * 65, 0.55);
            } else {
              b.vx += nx * 70;
              b.vy += ny * 70;
            }
            b.lastTouch = p.id;
            if (Math.abs(rel) > 160) {
              ctx.audio.playTone(280, 0.04, 'square', 0.12, 160);
            }
          }
        }

        // Goalpost circular colliders (4 posts!)
        const postR = 6;
        const posts = [
          { x: pitch.x, y: pitch.goalTop },
          { x: pitch.x, y: pitch.goalBot },
          { x: pitch.x + pitch.w, y: pitch.goalTop },
          { x: pitch.x + pitch.w, y: pitch.goalBot },
        ];
        for (const post of posts) {
          const dx = b.x - post.x;
          const dy = b.y - post.y;
          const d = Math.hypot(dx, dy);
          const minD = b.r + postR;
          if (d < minD && d > 0.001) {
            const nx = dx / d, ny = dy / d;
            b.x = post.x + nx * minD;
            b.y = post.y + ny * minD;
            const dot = b.vx * nx + b.vy * ny;
            if (dot < 0) {
              b.vx = (b.vx - 2 * dot * nx) * 0.92;
              b.vy = (b.vy - 2 * dot * ny) * 0.92;
              state.shake = Math.max(state.shake, 7);
              spawnBurst(post.x, post.y, 12, [PAL.line, PAL.gold], 200);
              addCallout(post.x, post.y - 16, '门柱!!', PAL.line);
              ctx.audio.sfx('rim', 'retro');
            }
          }
        }

        // Top & Bottom sidelines
        if (b.y - b.r < pitch.y) {
          b.y = pitch.y + b.r;
          b.vy = Math.abs(b.vy) * 0.82;
          ctx.audio.playTone(190, 0.04, 'triangle', 0.1);
        } else if (b.y + b.r > pitch.y + pitch.h) {
          b.y = pitch.y + pitch.h - b.r;
          b.vy = -Math.abs(b.vy) * 0.82;
          ctx.audio.playTone(190, 0.04, 'triangle', 0.1);
        }

        const inGoalMouthY = b.y > pitch.goalTop + b.r * 0.45 && b.y < pitch.goalBot - b.r * 0.45;

        // Left & Right goal lines
        if (!inGoalMouthY) {
          if (b.x - b.r < pitch.x) {
            b.x = pitch.x + b.r;
            b.vx = Math.abs(b.vx) * 0.82;
            ctx.audio.playTone(190, 0.04, 'triangle', 0.1);
          } else if (b.x + b.r > pitch.x + pitch.w) {
            b.x = pitch.x + pitch.w - b.r;
            b.vx = -Math.abs(b.vx) * 0.82;
            ctx.audio.playTone(190, 0.04, 'triangle', 0.1);
          }
        } else {
          // Check Goal Scored!
          if (b.x + b.r * 0.4 < pitch.x) {
            onGoalScored(2);
            return;
          }
          if (b.x - b.r * 0.4 > pitch.x + pitch.w) {
            onGoalScored(1);
            return;
          }
        }
      }

      const spd = Math.hypot(b.vx, b.vy);
      b.spin += spd * dt * 0.045;
      if (b.superTimer > 0 || spd > pitch.w * 0.65) {
        trail.push({ x: b.x, y: b.y, life: 0.22, maxLife: 0.22, fire: b.superTimer > 0 });
        if (trail.length > 26) trail.shift();
      }
    }

    function onGoalScored(scorerId) {
      const scorer = scorerId === 1 ? state.p1 : state.p2;
      scorer.score += 1;
      state.goalScorer = scorerId;
      state.goalSimTick = ctx.getSimTick ? ctx.getSimTick() : 0;
      state.hitStop = 0.14;
      state.shake = 16;
      state.flash = 0.5;
      if (scorerId === 1) state.netRippleR = 1.0;
      else state.netRippleL = 1.0;

      // Confetti burst inside goal
      const gx = scorerId === 1 ? pitch.x + pitch.w + 8 : pitch.x - 8;
      spawnBurst(gx, state.ball.y, 44, [scorer.color, PAL.line, PAL.gold, '#4ade80'], 320);
      if (ctx.onTickConfirmed) {
        ctx.onTickConfirmed(state.goalSimTick, () => ctx.audio.sfx('win', 'retro'));
      } else {
        ctx.audio.sfx('win', 'retro');
      }
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();

      if (state.isGoldenGoal) {
        state.phase = 'matchover';
        state.winner = scorerId;
        ctx.reportState('won');
      } else {
        state.phase = 'goal';
        state.phaseTimer = 2.0;
      }
    }

    // Simultaneous 2P Keyboard Handling (e.code + case-insensitive e.key)
    function setKeyState(e, down) {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();

      if (down && (code.startsWith('Arrow') || code === 'Space' || key === ' ')) {
        e.preventDefault();
      }

      // P1: WASD + F
      if (code === 'KeyW' || key === 'w') held.p1.up = down;
      if (code === 'KeyS' || key === 's') held.p1.down = down;
      if (code === 'KeyA' || key === 'a') held.p1.left = down;
      if (code === 'KeyD' || key === 'd') held.p1.right = down;
      if (code === 'KeyF' || key === 'f') held.p1.act = down;

      // P2: Arrows + Enter
      if (code === 'ArrowUp' || key === 'arrowup') held.p2.up = down;
      if (code === 'ArrowDown' || key === 'arrowdown') held.p2.down = down;
      if (code === 'ArrowLeft' || key === 'arrowleft') held.p2.left = down;
      if (code === 'ArrowRight' || key === 'arrowright') held.p2.right = down;
      if (code === 'Enter' || code === 'NumpadEnter' || key === 'enter') held.p2.act = down;

      if (down && !e.repeat) {
        if (state?.phase === 'matchover' && (code === 'Space' || code === 'Enter' || code === 'KeyR' || key === 'r')) {
          ctx.audio.sfx('click', 'retro');
          resetMatch();
        }
      }
    }

    ctx.onKey((e) => setKeyState(e, true), 'keydown');
    ctx.onKey((e) => setKeyState(e, false), 'keyup');

    const onBlur = () => clearHeld();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    const onPointerDown = (e) => {
      if (!state || state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= rematchBtn.x && mx <= rematchBtn.x + rematchBtn.w && my >= rematchBtn.y && my <= rematchBtn.y + rematchBtn.h) {
        ctx.audio.sfx('click', 'retro');
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      const oldP = { ...pitch };
      W = s.w;
      H = s.h;
      computeLayout();
      if (state && oldP.w > 0) {
        for (const obj of [state.p1, state.p2, state.ball]) {
          obj.x = pitch.x + ((obj.x - oldP.x) / oldP.w) * pitch.w;
          obj.y = pitch.y + ((obj.y - oldP.y) / oldP.h) * pitch.h;
        }
        state.p1.r = state.p2.r = clamp(pitch.h * 0.056, 12, 18);
        state.ball.r = clamp(pitch.h * 0.035, 7, 11);
      }
    });

    // 16-Bit Pixel Art Rendering
    function drawPitch(t) {
      c.fillStyle = PAL.stadiumBg;
      c.fillRect(0, 0, W, H);

      // Outer turf apron
      const apron = 14;
      c.fillStyle = PAL.turfEdge;
      c.fillRect(pitch.x - apron, pitch.y - apron, pitch.w + apron * 2, pitch.h + apron * 2);

      // Pixel advertising boards along top & bottom edges
      const boardColors = ['#1e3a8a', '#facc15', '#b91c1c', '#ffffff'];
      const segW = 48;
      for (let bx = pitch.x; bx < pitch.x + pitch.w; bx += segW) {
        const idx = Math.floor((bx - pitch.x) / segW) % boardColors.length;
        const w = Math.min(segW - 2, pitch.x + pitch.w - bx);
        c.fillStyle = boardColors[idx];
        c.fillRect(bx, pitch.y - 10, w, 6);
        c.fillRect(bx, pitch.y + pitch.h + 4, w, 6);
      }

      // Alternating mowed grass stripes
      const stripes = 10;
      const sw = pitch.w / stripes;
      for (let i = 0; i < stripes; i++) {
        c.fillStyle = i % 2 === 0 ? PAL.turfA : PAL.turfB;
        c.fillRect(Math.floor(pitch.x + i * sw), pitch.y, Math.ceil(sw), pitch.h);
      }

      // Crisp 16-bit white pitch lines
      c.strokeStyle = PAL.line;
      c.lineWidth = 3;
      c.strokeRect(pitch.x, pitch.y, pitch.w, pitch.h);

      const midX = Math.floor(pitch.x + pitch.w / 2);
      const midY = Math.floor(pitch.y + pitch.h / 2);
      c.beginPath();
      c.moveTo(midX, pitch.y);
      c.lineTo(midX, pitch.y + pitch.h);
      c.stroke();

      // Center circle & spot
      c.beginPath();
      c.arc(midX, midY, pitch.h * 0.17, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = PAL.line;
      c.fillRect(midX - 3, midY - 3, 6, 6);

      // Penalty boxes
      const boxW = Math.floor(pitch.w * 0.145);
      const boxH = Math.floor(pitch.h * 0.56);
      const boxY = Math.floor(midY - boxH / 2);
      c.strokeRect(pitch.x, boxY, boxW, boxH);
      c.strokeRect(pitch.x + pitch.w - boxW, boxY, boxW, boxH);

      // Goal boxes
      const gBoxW = Math.floor(pitch.w * 0.06);
      const gBoxH = Math.floor(pitch.h * 0.34);
      const gBoxY = Math.floor(midY - gBoxH / 2);
      c.strokeRect(pitch.x, gBoxY, gBoxW, gBoxH);
      c.strokeRect(pitch.x + pitch.w - gBoxW, gBoxY, gBoxW, gBoxH);

      // Draw Left & Right Pixel Goals with net mesh ripple
      drawGoal(pitch.x - pitch.goalW, pitch.goalTop, pitch.goalW, pitch.goalH, -1, state.netRippleL, t);
      drawGoal(pitch.x + pitch.w, pitch.goalTop, pitch.goalW, pitch.goalH, 1, state.netRippleR, t);
    }

    function drawGoal(gx, gy, gw, gh, side, ripple, t) {
      c.save();
      const wobble = ripple > 0.01 ? Math.sin(t * 48) * ripple * 6 : 0;
      c.fillStyle = 'rgba(15, 23, 42, 0.45)';
      c.fillRect(gx + (side > 0 ? 0 : -wobble), gy, gw + Math.abs(wobble), gh);

      // Pixel net grid
      c.strokeStyle = PAL.net;
      c.lineWidth = 1.2;
      c.beginPath();
      for (let x = 0; x <= gw; x += 6) {
        c.moveTo(gx + x + wobble * (side > 0 ? x / gw : (gw - x) / gw), gy);
        c.lineTo(gx + x + wobble * (side > 0 ? x / gw : (gw - x) / gw), gy + gh);
      }
      for (let y = 0; y <= gh; y += 8) {
        c.moveTo(gx, gy + y);
        c.lineTo(gx + gw + wobble * side, gy + y);
      }
      c.stroke();

      // Solid goal frame
      c.strokeStyle = PAL.line;
      c.lineWidth = 4;
      c.strokeRect(gx, gy, gw, gh);

      // Metallic circular goalposts at the mouth
      const postX = side < 0 ? gx + gw : gx;
      for (const py of [gy, gy + gh]) {
        c.fillStyle = PAL.gold;
        c.strokeStyle = PAL.dark;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(postX, py, 6, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
    }

    function drawPixelPlayer(p) {
      const kPre = p.id === 1 ? 'p1' : 'p2';
      const sx = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', p.x, 6.8, 180) : p.x;
      const sy = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', p.y, 6.8, 180) : p.y;
      const px = Math.round(sx);
      const py = Math.round(sy);
      const r = p.r;

      c.save();
      // Selection / charge indicator ring under feet
      if (p.charging) {
        c.strokeStyle = p.charge >= 0.65 ? PAL.fire : PAL.gold;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(px, py, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.charge);
        c.stroke();
      }

      // Pixel ground shadow
      c.fillStyle = 'rgba(0, 0, 0, 0.34)';
      c.fillRect(px - r * 0.9, py + r * 0.3, r * 1.8, r * 0.7);

      // Running pixel boots
      const stride = Math.round(Math.sin(p.anim) * 4);
      c.fillStyle = PAL.dark;
      c.fillRect(px - r * 0.65, py + r * 0.25 + stride, 6, 6);
      c.fillRect(px + r * 0.2, py + r * 0.25 - stride, 6, 6);

      // Chunky 16-bit jersey body
      c.fillStyle = p.color;
      c.strokeStyle = PAL.dark;
      c.lineWidth = 2;
      c.fillRect(px - r * 0.8, py - r * 0.65, r * 1.6, r * 1.2);
      c.strokeRect(px - r * 0.8, py - r * 0.65, r * 1.6, r * 1.2);

      // Shoulder trim stripe
      c.fillStyle = p.trim;
      c.fillRect(px - r * 0.8 + 1, py - r * 0.65 + 1, r * 1.6 - 2, 4);

      // Pixel head + hair
      c.fillStyle = PAL.skin;
      c.fillRect(px - r * 0.45, py - r * 1.15, r * 0.9, r * 0.65);
      c.strokeRect(px - r * 0.45, py - r * 1.15, r * 0.9, r * 0.65);
      c.fillStyle = PAL.dark;
      c.fillRect(px - r * 0.45, py - r * 1.18, r * 0.9, 4);

      // Aiming chevron arrow
      const ax = px + Math.cos(p.facing) * (r + 8);
      const ay = py + Math.sin(p.facing) * (r + 8);
      c.fillStyle = p.color;
      c.fillRect(Math.round(ax - 3), Math.round(ay - 3), 6, 6);

      // Jersey number
      c.fillStyle = p.id === 1 ? PAL.dark : PAL.line;
      c.font = 'bold 10px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(p.num, px, py + 1);

      // Stun stars if tackled
      if (p.stunTimer > 0) {
        c.fillStyle = PAL.gold;
        c.fillRect(px - 8, py - r - 12, 4, 4);
        c.fillRect(px + 4, py - r - 14, 4, 4);
      }

      // Floating P1 / P2 badge
      c.fillStyle = p.color;
      c.font = 'bold 10px monospace';
      c.fillText(p.id === 1 ? 'P1' : 'P2', px, py - r * 1.55);
      c.restore();
    }

    function drawBall() {
      const b = state.ball;
      // Trail
      for (const tr of trail) {
        const a = clamp(tr.life / tr.maxLife, 0, 1);
        c.fillStyle = tr.fire ? `rgba(250, 204, 21, ${a * 0.8})` : `rgba(255, 255, 255, ${a * 0.45})`;
        const sz = Math.max(3, b.r * 1.4 * a);
        c.fillRect(Math.round(tr.x - sz / 2), Math.round(tr.y - sz / 2), Math.round(sz), Math.round(sz));
      }

      const bx = Math.round(ctx.smoothNet ? ctx.smoothNet('ball_x', b.x, 13.5, 220) : b.x);
      const by = Math.round(ctx.smoothNet ? ctx.smoothNet('ball_y', b.y, 13.5, 220) : b.y);
      const r = b.r;

      c.save();
      // Drop shadow
      c.fillStyle = 'rgba(0, 0, 0, 0.35)';
      c.fillRect(bx - r + 2, by + r * 0.4, r * 2 - 2, r * 0.7);

      // White ball body with dark pixel outline
      c.fillStyle = b.superTimer > 0 ? PAL.gold : PAL.line;
      c.strokeStyle = PAL.dark;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(bx, by, r, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Rotating black pentagon spots
      c.fillStyle = PAL.dark;
      const ox = Math.round(Math.cos(b.spin) * r * 0.38);
      const oy = Math.round(Math.sin(b.spin) * r * 0.38);
      c.fillRect(bx + ox - 2, by + oy - 2, 4, 4);
      c.fillRect(bx - ox - 2, by - oy - 2, 3, 3);
      c.restore();
    }

    function drawKeycap(x, y, text, color) {
      c.save();
      c.font = 'bold 11px monospace';
      const tw = c.measureText(text).width;
      const bw = Math.max(22, tw + 12);
      const bh = 20;
      c.fillStyle = PAL.dark;
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.fillRect(x, y, bw, bh);
      c.strokeRect(x, y, bw, bh);
      c.fillStyle = PAL.line;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, x + bw / 2, y + bh / 2 + 0.5);
      c.restore();
      return bw;
    }

    function drawScoreboard(t) {
      const midX = W / 2;
      c.save();

      // 16-bit Stadium LED Jumbotron
      const jbW = Math.min(440, W - 28);
      const jbH = 52;
      const jbX = Math.floor(midX - jbW / 2);
      const jbY = 10;

      c.fillStyle = PAL.dark;
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      c.fillRect(jbX, jbY, jbW, jbH);
      c.strokeRect(jbX, jbY, jbW, jbH);

      // P1 side
      c.fillStyle = PAL.p1;
      c.fillRect(jbX + 8, jbY + 8, 10, jbH - 16);
      c.font = 'bold 14px monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('P1 金靴', jbX + 26, jbY + jbH / 2);

      // P2 side
      c.fillStyle = PAL.p2;
      c.fillRect(jbX + jbW - 18, jbY + 8, 10, jbH - 16);
      c.textAlign = 'right';
      c.fillText('红魔 P2', jbX + jbW - 26, jbY + jbH / 2);

      // Score digits
      c.font = 'bold 28px monospace';
      c.textAlign = 'center';
      c.fillStyle = PAL.p1;
      c.fillText(String(state.p1.score), midX - 58, jbY + jbH / 2 + 1);
      c.fillStyle = PAL.p2;
      c.fillText(String(state.p2.score), midX + 58, jbY + jbH / 2 + 1);

      // Digital match clock in center
      const clkColor = state.isGoldenGoal
        ? (Math.sin(t * 10) > 0 ? PAL.gold : '#ef4444')
        : (state.timeLeft <= 10 ? '#ef4444' : PAL.gold);
      c.fillStyle = '#020617';
      c.fillRect(midX - 38, jbY + 8, 76, 36);
      c.strokeStyle = '#334155';
      c.lineWidth = 1.5;
      c.strokeRect(midX - 38, jbY + 8, 76, 36);

      c.fillStyle = clkColor;
      c.font = state.isGoldenGoal ? 'bold 12px monospace' : 'bold 18px monospace';
      c.fillText(state.isGoldenGoal ? 'GOLDEN' : formatClock(state.timeLeft), midX, jbY + jbH / 2 + 1);

      // Bottom Control Bar
      const by = H - 32;
      let x1 = Math.max(16, pitch.x);
      c.font = 'bold 12px monospace';
      c.fillStyle = PAL.p1;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('P1', x1, by + 10);
      x1 += 24;
      x1 += drawKeycap(x1, by, 'WASD', PAL.p1) + 6;
      drawKeycap(x1, by, 'F 射门/抢断', PAL.p1);

      if (W > 660) {
        c.fillStyle = 'rgba(255, 255, 255, 0.72)';
        c.font = '11px monospace';
        c.textAlign = 'center';
        c.fillText('按住蓄力爆射 · 无球时轻按滑铲抢断 · 90秒+金球加时', W / 2, by + 10);
      }

      const k2b = '回车 射门/抢断';
      const k2a = 'IKJL';
      c.font = 'bold 11px monospace';
      const w2b = Math.max(22, c.measureText(k2b).width + 12);
      const w2a = Math.max(22, c.measureText(k2a).width + 12);
      let x2 = Math.min(W - 16, pitch.x + pitch.w) - w2b;
      drawKeycap(x2, by, k2b, PAL.p2);
      x2 -= (w2a + 6);
      drawKeycap(x2, by, k2a, PAL.p2);
      c.font = 'bold 12px monospace';
      c.fillStyle = PAL.p2;
      c.textAlign = 'right';
      c.fillText('P2', x2 - 8, by + 10);

      c.restore();
    }

    function drawOverlays(t) {
      const cx = pitch.x + pitch.w / 2;
      const cy = pitch.y + pitch.h / 2;

      if (state.phase === 'kickoff') {
        c.save();
        const bw = 240, bh = 58;
        c.fillStyle = 'rgba(15, 23, 42, 0.9)';
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
        c.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
        c.font = 'bold 26px monospace';
        c.fillStyle = PAL.gold;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.phaseTimer > 0.35 ? 'READY...' : 'KICK OFF!', cx, cy + 1);
        c.restore();
      } else if (state.phase === 'goal' && !(ctx.isTickUnconfirmed && ctx.isTickUnconfirmed(state.goalSimTick || 0, 2))) {
        const col = state.goalScorer === 1 ? PAL.p1 : PAL.p2;
        const name = state.goalScorer === 1 ? 'P1 金靴队 破门!' : 'P2 红魔队 破门!';
        c.save();
        const bw = Math.min(360, pitch.w * 0.75), bh = 96;
        c.fillStyle = 'rgba(15, 23, 42, 0.92)';
        c.strokeStyle = col;
        c.lineWidth = 4;
        c.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
        c.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);

        c.font = 'bold 34px monospace';
        c.fillStyle = Math.sin(t * 16) > 0 ? PAL.gold : PAL.line;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('GOAL!!', cx, cy - 16);
        c.font = 'bold 16px monospace';
        c.fillStyle = col;
        c.fillText(name, cx, cy + 22);
        c.restore();
      } else if (state.phase === 'golden_intro') {
        c.save();
        const bw = 340, bh = 96;
        c.fillStyle = 'rgba(15, 23, 42, 0.94)';
        c.strokeStyle = PAL.gold;
        c.lineWidth = 4;
        c.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
        c.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
        c.font = 'bold 26px monospace';
        c.fillStyle = PAL.gold;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('⚡ 金球加时赛! ⚡', cx, cy - 14);
        c.font = 'bold 14px monospace';
        c.fillStyle = PAL.line;
        c.fillText('下一粒进球直接绝杀获胜!', cx, cy + 20);
        c.restore();
      } else if (state.phase === 'matchover') {
        const winCol = state.winner === 1 ? PAL.p1 : PAL.p2;
        const winTitle = state.winner === 1 ? 'P1 金靴队 捧杯夺冠!' : 'P2 红魔队 捧杯夺冠!';
        c.save();
        c.fillStyle = 'rgba(2, 6, 23, 0.76)';
        c.fillRect(0, 0, W, H);

        const bw = Math.min(430, W * 0.85), bh = 236;
        c.fillStyle = PAL.dark;
        c.strokeStyle = winCol;
        c.lineWidth = 4;
        c.fillRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh);
        c.strokeRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh);

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold 12px monospace';
        c.fillStyle = PAL.gold;
        c.fillText(state.isGoldenGoal ? 'FULL TIME · GOLDEN GOAL VICTORY' : 'FULL TIME · 16-BIT CUP FINAL', W / 2, H / 2 - 78);

        c.font = 'bold 26px monospace';
        c.fillStyle = winCol;
        c.fillText(winTitle, W / 2, H / 2 - 40);

        c.font = 'bold 38px monospace';
        c.fillStyle = PAL.p1;
        c.fillText(String(state.p1.score), W / 2 - 48, H / 2 + 8);
        c.fillStyle = PAL.line;
        c.font = 'bold 24px monospace';
        c.fillText('-', W / 2, H / 2 + 7);
        c.fillStyle = PAL.p2;
        c.font = 'bold 38px monospace';
        c.fillText(String(state.p2.score), W / 2 + 48, H / 2 + 8);

        c.font = '12px monospace';
        c.fillStyle = 'rgba(255, 255, 255, 0.72)';
        c.fillText(`射门统计: P1 ${state.p1.shots} 次  ｜  P2 ${state.p2.shots} 次`, W / 2, H / 2 + 38);

        const btnW = 196, btnH = 44;
        const bx = W / 2 - btnW / 2;
        const by = H / 2 + 58;
        rematchBtn = { x: bx, y: by, w: btnW, h: btnH };
        c.fillStyle = winCol;
        c.fillRect(bx, by, btnW, btnH);
        c.strokeStyle = PAL.line;
        c.lineWidth = 2;
        c.strokeRect(bx, by, btnW, btnH);

        c.fillStyle = state.winner === 1 ? PAL.dark : PAL.line;
        c.font = 'bold 16px monospace';
        c.fillText('再来一场 (Space)', W / 2, by + btnH / 2 + 1);
        c.restore();
      }

      // Subtle retro CRT scanlines
      c.fillStyle = 'rgba(0, 0, 0, 0.13)';
      for (let sy = 0; sy < H; sy += 4) {
        c.fillRect(0, sy, W, 1);
      }
    }

    function updateVfx(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.2, dt);
        p.vy *= Math.pow(0.2, dt);
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= dt;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.y += co.vy * dt;
        co.life -= dt;
        if (co.life <= 0) callouts.splice(i, 1);
      }
      state.netRippleL = Math.max(0, state.netRippleL - dt * 1.4);
      state.netRippleR = Math.max(0, state.netRippleR - dt * 1.4);
    }

    function drawVfx() {
      for (const p of particles) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.fillStyle = p.color;
        c.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
        c.restore();
      }
      for (const co of callouts) {
        const a = clamp(co.life / co.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.font = 'bold 18px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.dark;
        c.fillText(co.text, Math.round(co.x) + 2, Math.round(co.y) + 2);
        c.fillStyle = co.color;
        c.fillText(co.text, Math.round(co.x), Math.round(co.y));
        c.restore();
      }
    }

    computeLayout();
    resetMatch();

    let lastSecHud = MATCH_SECONDS;
    ctx.raf((dt, t) => {
      if (state.hitStop > 0) {
        state.hitStop -= dt;
      } else {
        if (state.phase === 'kickoff') {
          state.phaseTimer -= dt;
          if (state.phaseTimer <= 0) {
            state.phase = 'playing';
            playWhistle(false);
          }
        } else if (state.phase === 'playing') {
          if (!state.isGoldenGoal) {
            state.timeLeft -= dt;
            const curSec = Math.max(0, Math.ceil(state.timeLeft));
            if (curSec !== lastSecHud) {
              lastSecHud = curSec;
              updateHud();
              if (curSec <= 5 && curSec > 0) ctx.audio.playTone(880, 0.05, 'square', 0.1);
            }
            if (state.timeLeft <= 0) {
              state.timeLeft = 0;
              if (state.p1.score === state.p2.score) {
                state.isGoldenGoal = true;
                state.phase = 'golden_intro';
                state.phaseTimer = 1.9;
                resetPositions(0);
                playWhistle(true);
                updateHud();
              } else {
                state.phase = 'matchover';
                state.winner = state.p1.score > state.p2.score ? 1 : 2;
                playWhistle(true);
                ctx.reportScore(Math.max(state.p1.score, state.p2.score));
                ctx.reportState('won');
                ctx.setTimeout(() => ctx.audio.sfx('win', 'retro'), 250);
              }
            }
          }

          if (state.phase === 'playing') {
            updatePlayer(state.p1, held.p1, dt);
            updatePlayer(state.p2, held.p2, dt);
            resolvePlayerCollision();
            updateBall(dt);
          }
        } else if (state.phase === 'goal') {
          state.phaseTimer -= dt;
          if (state.phaseTimer <= 0) {
            resetPositions(state.goalScorer === 1 ? 2 : 1);
            state.phase = 'kickoff';
            state.phaseTimer = 0.95;
          }
        } else if (state.phase === 'golden_intro') {
          state.phaseTimer -= dt;
          if (state.phaseTimer <= 0) {
            state.phase = 'playing';
            playWhistle(false);
          }
        }
        updateVfx(dt);
      }

      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 38);
      if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.4);

      c.save();
      if (state.shake > 0.2) {
        c.translate(Math.round((Math.random() - 0.5) * state.shake), Math.round((Math.random() - 0.5) * state.shake));
      }
      drawPitch(t);
      drawPixelPlayer(state.p1);
      drawPixelPlayer(state.p2);
      drawBall();
      drawVfx();
      c.restore();

      if (state.flash > 0.01) {
        c.fillStyle = `rgba(255, 255, 255, ${state.flash * 0.32})`;
        c.fillRect(0, 0, W, H);
      }

      drawScoreboard(t);
      drawOverlays(t);
    });

    return {
      restart() {
        resetMatch();
      },
      destroy() {},
    };
  },
};
