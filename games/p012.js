// p012 - 双人浮世绘相扑台 (2P Sumo Ring Push)
// Visual Style: 浮世绘木刻土俵 (东方美学)
// Palette: ['#f2e4c9', '#b91c1c', '#1e3a8a']

export default {
  id: 'p012',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      paper: '#f2e4c9',
      paperDark: '#e3cda6',
      sand: '#e8d2a6',
      sandInner: '#f1dfc0',
      straw: '#c49347',
      strawDark: '#8b6123',
      ink: '#1c1510',
      inkSoft: '#4c3b2d',
      p1: '#b91c1c',
      p1Light: '#ef4444',
      p2: '#1e3a8a',
      p2Light: '#3b82f6',
      skin: '#f2c79d',
      skinShade: '#dca473',
      gold: '#d97706',
      white: '#fbf7ee',
      jade: '#15803d',
    };

    const WINS_NEEDED = 4; // 七局四胜
    const held = {
      p1: { up: false, down: false, left: false, right: false, act: false },
      p2: { up: false, down: false, left: false, right: false, act: false },
    };

    let arena = { cx: 0, cy: 0, r: 160 };
    let rematchBtn = { x: 0, y: 0, w: 0, h: 0 };
    let state = null;
    let particles = [];
    let callouts = [];
    let inkRings = [];
    let footprints = [];

    function computeLayout() {
      const topH = clamp(H * 0.15, 68, 92);
      const botH = clamp(H * 0.11, 46, 62);
      const availH = Math.max(180, H - topH - botH);
      const availW = Math.max(220, W - 40);
      const r = Math.floor(Math.min(availW, availH) * 0.44);
      arena = {
        cx: W / 2,
        cy: topH + availH / 2,
        r: Math.max(95, r),
      };
    }

    function makeWrestler(id) {
      const isP1 = id === 1;
      const offset = arena.r * 0.42;
      return {
        id,
        name: isP1 ? '東 · 赤鬼丸' : '西 · 青龙山',
        short: isP1 ? '東' : '西',
        color: isP1 ? PAL.p1 : PAL.p2,
        light: isP1 ? PAL.p1Light : PAL.p2Light,
        x: arena.cx + (isP1 ? -offset : offset),
        y: arena.cy,
        vx: 0,
        vy: 0,
        facing: isP1 ? 0 : Math.PI,
        radius: clamp(arena.r * 0.155, 20, 32),
        charging: false,
        charge: 0,
        dashTimer: 0,
        dashPower: 0,
        dashCooldown: 0,
        recoveryTimer: 0,
        counterWindow: 0,
        stunTimer: 0,
        armThrust: 0,
        stepPhase: 0,
        ringOut: false,
        score: 0,
      };
    }

    function resetMatch() {
      particles = [];
      callouts = [];
      inkRings = [];
      footprints = [];
      clearHeld();
      state = {
        phase: 'intro', // 'intro' | 'fighting' | 'roundover' | 'matchover'
        round: 1,
        introTimer: 1.45,
        boutTime: 0,
        roundTimer: 0,
        hitStop: 0,
        shake: 0,
        flash: 0,
        winner: 0,
        roundWinner: 0,
        roundTitle: '',
        roundSub: '',
        p1: makeWrestler(1),
        p2: makeWrestler(2),
      };
      spawnSaltShower();
      ctx.audio.sfx('drum', 'wood');
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function setupNextRound() {
      particles = [];
      callouts = [];
      inkRings = [];
      footprints = [];
      const s1 = state.p1.score;
      const s2 = state.p2.score;
      state.p1 = makeWrestler(1);
      state.p2 = makeWrestler(2);
      state.p1.score = s1;
      state.p2.score = s2;
      state.phase = 'intro';
      state.introTimer = 1.25;
      state.boutTime = 0;
      state.roundWinner = 0;
      spawnSaltShower();
      ctx.audio.sfx('drum', 'wood');
      updateHud();
    }

    function clearHeld() {
      for (const p of [held.p1, held.p2]) {
        p.up = p.down = p.left = p.right = p.act = false;
      }
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1(東) ${state.p1.score} : ${state.p2.score} (西)P2 · 第${state.round}番 (先胜${WINS_NEEDED}番)`);
    }

    function spawnSaltShower() {
      for (let i = 0; i < 36; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        particles.push({
          x: arena.cx + side * arena.r * 0.45,
          y: arena.cy + (Math.random() - 0.5) * 40,
          vx: -side * (40 + Math.random() * 110),
          vy: -60 - Math.random() * 90,
          grav: 240,
          size: 2.2 + Math.random() * 2.5,
          color: PAL.white,
          life: 0.55 + Math.random() * 0.45,
          maxLife: 1.0,
        });
      }
    }

    function spawnDust(x, y, count, color = '#c7a774', speedScale = 1) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (35 + Math.random() * 110) * speedScale;
        particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          grav: 0,
          size: 3 + Math.random() * 6,
          color,
          life: 0.25 + Math.random() * 0.3,
          maxLife: 0.55,
        });
      }
    }

    function spawnImpact(x, y, power, accent) {
      inkRings.push({ x, y, r: 8, maxR: 48 + power * 68, color: accent, life: 0.36, maxLife: 0.36 });
      inkRings.push({ x, y, r: 4, maxR: 32 + power * 42, color: PAL.ink, life: 0.26, maxLife: 0.26 });
      for (let i = 0; i < 16 + Math.floor(power * 16); i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * (220 + power * 180);
        particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          grav: 0,
          size: 2.5 + Math.random() * 4.5,
          color: i % 3 === 0 ? PAL.ink : (i % 2 === 0 ? accent : PAL.white),
          life: 0.28 + Math.random() * 0.35,
          maxLife: 0.63,
        });
      }
    }

    function addCallout(x, y, text, color) {
      callouts.push({ x, y, text, color, life: 0.9, maxLife: 0.9, vy: -42 });
    }

    function releaseDash(w, input) {
      if (!w.charging) return;
      w.charging = false;
      const pwr = clamp(0.42 + w.charge * 0.68, 0.42, 1.1);
      w.charge = 0;

      // Determine dash direction from input or current facing
      let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      let ang = w.facing;
      if (ix !== 0 || iy !== 0) {
        ang = Math.atan2(iy, ix);
        w.facing = ang;
      }

      const speed = arena.r * (2.65 + pwr * 2.15);
      w.vx = Math.cos(ang) * speed;
      w.vy = Math.sin(ang) * speed;
      w.dashTimer = 0.22 + pwr * 0.14;
      w.dashPower = pwr;
      w.dashCooldown = 0.42;
      w.counterWindow = 0.18;
      w.armThrust = 1;
      spawnDust(w.x - Math.cos(ang) * w.radius * 0.7, w.y - Math.sin(ang) * w.radius * 0.7, 10, '#bfa06f', 1.2);
      ctx.audio.playTone(130 + pwr * 70, 0.12, 'triangle', 0.28, 70);
      ctx.audio.playNoise(0.06, 0.22, 260, 1400);
    }

    function updateWrestler(w, input, dt) {
      if (w.ringOut) {
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        w.vx *= Math.pow(0.25, dt);
        w.vy *= Math.pow(0.25, dt);
        return;
      }

      w.dashCooldown = Math.max(0, w.dashCooldown - dt);
      w.counterWindow = Math.max(0, w.counterWindow - dt);
      w.recoveryTimer = Math.max(0, w.recoveryTimer - dt);
      w.stunTimer = Math.max(0, w.stunTimer - dt);
      w.armThrust = Math.max(0, w.armThrust - dt * 3.8);

      let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      const len = Math.hypot(ix, iy);
      if (len > 0) {
        ix /= len;
        iy /= len;
        // Smooth turn toward movement direction
        const targetAng = Math.atan2(iy, ix);
        let diff = targetAng - w.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        w.facing += diff * clamp(dt * 14, 0, 1);
      }

      // Charging logic
      if (input.act && w.dashCooldown <= 0 && w.dashTimer <= 0 && w.stunTimer <= 0) {
        if (!w.charging) {
          w.charging = true;
          w.charge = 0;
          ctx.audio.playTone(170, 0.06, 'sine', 0.12, 240);
        }
        w.charge = Math.min(1, w.charge + dt * 1.45);
      } else if (w.charging) {
        releaseDash(w, input);
      }

      if (w.dashTimer > 0) {
        w.dashTimer -= dt;
        // Slight steering during dash
        w.vx += ix * arena.r * 1.4 * dt;
        w.vy += iy * arena.r * 1.4 * dt;
        if (Math.random() < 0.5) {
          spawnDust(w.x, w.y, 1, '#c9ab78', 0.5);
        }
        if (w.dashTimer <= 0) {
          w.recoveryTimer = 0.16;
        }
      } else {
        const accelMul = w.stunTimer > 0 ? 0.35 : (w.charging ? 0.45 : (w.recoveryTimer > 0 ? 0.55 : 1.0));
        const accel = arena.r * 6.4 * accelMul;
        w.vx += ix * accel * dt;
        w.vy += iy * accel * dt;

        // Ground sand friction (charging braces feet harder)
        const drag = w.charging ? 0.004 : (w.stunTimer > 0 ? 0.08 : 0.015);
        w.vx *= Math.pow(drag, dt);
        w.vy *= Math.pow(drag, dt);

        // Soft speed cap for normal walking (allow knockback to exceed walk speed)
        const maxWalk = arena.r * (w.charging ? 0.62 : 1.38);
        const spd = Math.hypot(w.vx, w.vy);
        if (w.stunTimer <= 0 && spd > maxWalk) {
          const damp = lerp(spd, maxWalk, clamp(dt * 7, 0, 1)) / spd;
          w.vx *= damp;
          w.vy *= damp;
        }
      }

      w.x += w.vx * dt;
      w.y += w.vy * dt;

      const spdNow = Math.hypot(w.vx, w.vy);
      if (spdNow > 22) {
        w.stepPhase += dt * clamp(spdNow * 0.065, 4, 18);
        if (Math.random() < dt * 7) {
          footprints.push({ x: w.x, y: w.y, life: 1.4, maxLife: 1.4, r: w.radius * 0.24 });
          if (footprints.length > 48) footprints.shift();
        }
      }
    }

    function resolveCollision() {
      const a = state.p1;
      const b = state.p2;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.radius + b.radius;
      if (d >= minD || d < 0.0001) return;

      const nx = dx / d;
      const ny = dy / d;
      const overlap = minD - d;
      a.x -= nx * overlap * 0.5;
      a.y -= ny * overlap * 0.5;
      b.x += nx * overlap * 0.5;
      b.y += ny * overlap * 0.5;

      // Relative velocity along normal
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const relN = rvx * nx + rvy * ny;
      if (relN > 0) return;

      const heatBoost = state.boutTime > 20 ? 1.35 : 1.0;
      const aDash = a.dashTimer > 0 ? (1.25 + a.dashPower * 0.85) : 0;
      const bDash = b.dashTimer > 0 ? (1.25 + b.dashPower * 0.85) : 0;

      // Check Sidestep / Parry Counter!
      let aCounter = false;
      let bCounter = false;
      if (a.counterWindow > 0 && bDash > 0 && aDash <= bDash) {
        aCounter = true;
      } else if (b.counterWindow > 0 && aDash > 0 && bDash <= aDash) {
        bCounter = true;
      }

      // Braced charge gives extra stability (resists pushback)
      const aResist = a.charging ? 0.65 : 1.0;
      const bResist = b.charging ? 0.65 : 1.0;

      const baseImpulse = Math.max(Math.abs(relN) * 0.92, arena.r * 0.62) * heatBoost;
      let pushOnB = baseImpulse * (1 + aDash * 0.72) * bResist;
      let pushOnA = baseImpulse * (1 + bDash * 0.72) * aResist;

      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;

      if (aCounter) {
        pushOnB *= 1.55;
        pushOnA *= 0.45;
        b.stunTimer = 0.28;
        b.dashTimer = 0;
        addCallout(mx, my - 26, '東 · 闪身反推!', PAL.p1);
      } else if (bCounter) {
        pushOnA *= 1.55;
        pushOnB *= 0.45;
        a.stunTimer = 0.28;
        a.dashTimer = 0;
        addCallout(mx, my - 26, '西 · 闪身反推!', PAL.p2);
      } else if (aDash > 0 && bDash > 0) {
        // Epic head-on sumo clash!
        pushOnA *= 1.15;
        pushOnB *= 1.15;
        a.dashTimer = 0;
        b.dashTimer = 0;
        addCallout(mx, my - 26, '激突!!', PAL.gold);
      } else if (aDash > 0) {
        b.stunTimer = 0.22 + a.dashPower * 0.12;
        b.charging = false;
        b.charge = 0;
        a.dashTimer = 0;
        if (a.dashPower > 0.75) addCallout(mx, my - 24, '铁炮猛推!', PAL.p1);
      } else if (bDash > 0) {
        a.stunTimer = 0.22 + b.dashPower * 0.12;
        a.charging = false;
        a.charge = 0;
        b.dashTimer = 0;
        if (b.dashPower > 0.75) addCallout(mx, my - 24, '铁炮猛推!', PAL.p2);
      }

      a.vx -= nx * pushOnA;
      a.vy -= ny * pushOnA;
      b.vx += nx * pushOnB;
      b.vy += ny * pushOnB;

      a.armThrust = 1;
      b.armThrust = 1;

      const clashStrength = clamp((pushOnA + pushOnB) / (arena.r * 5.2), 0.25, 1.3);
      spawnImpact(mx, my, clashStrength, pushOnB >= pushOnA ? PAL.p1 : PAL.p2);
      state.shake = Math.max(state.shake, 4 + clashStrength * 11);
      if (clashStrength > 0.72) {
        state.hitStop = 0.065;
        ctx.audio.sfx('drum', 'wood');
        ctx.audio.sfx('hit');
      } else {
        ctx.audio.sfx('click', 'wood');
      }
    }

    function checkRingOut() {
      const d1 = dist(state.p1.x, state.p1.y, arena.cx, arena.cy);
      const d2 = dist(state.p2.x, state.p2.y, arena.cx, arena.cy);
      const limit = arena.r + 3;
      const out1 = d1 > limit;
      const out2 = d2 > limit;
      if (!out1 && !out2) return;

      state.hitStop = 0.16;
      state.shake = 16;
      state.flash = 0.45;
      state.roundEndSimTick = ctx.getSimTick ? ctx.getSimTick() : 0;
      if (ctx.onTickConfirmed) {
        ctx.onTickConfirmed(state.roundEndSimTick, () => {
          ctx.audio.sfx('drum', 'wood');
          ctx.audio.sfx('bell');
        });
      } else {
        ctx.audio.sfx('drum', 'wood');
        ctx.audio.sfx('bell');
      }

      if (out1 && out2) {
        // Closer to center wins if simultaneous, else tie
        if (Math.abs(d1 - d2) < 8) {
          state.p1.ringOut = true;
          state.p2.ringOut = true;
          state.roundWinner = 0;
          state.roundTitle = '同体落败 · 平局!';
          state.roundSub = '双方同时跌出土俵 · 本番重赛';
        } else if (d1 > d2) {
          awardRound(2);
        } else {
          awardRound(1);
        }
      } else if (out1) {
        awardRound(2);
      } else {
        awardRound(1);
      }
    }

    function awardRound(winnerId) {
      const loser = winnerId === 1 ? state.p2 : state.p1;
      const winner = winnerId === 1 ? state.p1 : state.p2;
      loser.ringOut = true;
      // Launch loser dramatically outward
      const ang = Math.atan2(loser.y - arena.cy, loser.x - arena.cx);
      loser.vx = Math.cos(ang) * arena.r * 2.1;
      loser.vy = Math.sin(ang) * arena.r * 2.1;
      spawnImpact(loser.x, loser.y, 1.3, winner.color);

      winner.score += 1;
      state.roundWinner = winnerId;
      state.roundTitle = winnerId === 1 ? '東 · 赤鬼丸 押し出し勝!' : '西 · 青龙山 押し出し勝!';
      state.roundSub = winnerId === 1 ? '将西关力士顶出稻草土俵!' : '将东关力士顶出稻草土俵!';

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();

      if (winner.score >= WINS_NEEDED) {
        state.phase = 'matchover';
        state.winner = winnerId;
        ctx.reportState('won');
        ctx.setTimeout(() => ctx.audio.sfx('win', 'guzheng'), 220);
      } else {
        state.phase = 'roundover';
        state.roundTimer = 2.05;
      }
    }

    // Input handling (e.code + case-insensitive e.key for CapsLock/IME safety)
    function setKeyState(e, down) {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();

      if (down && (code.startsWith('Arrow') || code === 'Space' || key === ' ')) {
        e.preventDefault();
      }

      // P1: WASD + Space
      if (code === 'KeyW' || key === 'w') held.p1.up = down;
      if (code === 'KeyS' || key === 's') held.p1.down = down;
      if (code === 'KeyA' || key === 'a') held.p1.left = down;
      if (code === 'KeyD' || key === 'd') held.p1.right = down;
      if (code === 'Space' || key === ' ') held.p1.act = down;

      // P2: Arrow Keys + Enter
      if (code === 'ArrowUp' || key === 'arrowup') held.p2.up = down;
      if (code === 'ArrowDown' || key === 'arrowdown') held.p2.down = down;
      if (code === 'ArrowLeft' || key === 'arrowleft') held.p2.left = down;
      if (code === 'ArrowRight' || key === 'arrowright') held.p2.right = down;
      if (code === 'Enter' || code === 'NumpadEnter' || key === 'enter') held.p2.act = down;

      if (down && !e.repeat) {
        if (state?.phase === 'matchover' && (code === 'Space' || code === 'Enter' || code === 'KeyR' || key === 'r')) {
          ctx.audio.sfx('click', 'wood');
          resetMatch();
        } else if (state?.phase === 'roundover' && state.roundTimer < 1.5 && (code === 'Space' || code === 'Enter')) {
          state.round += 1;
          setupNextRound();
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
        ctx.audio.sfx('click', 'wood');
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      const oldCx = arena.cx, oldCy = arena.cy, oldR = arena.r;
      W = s.w;
      H = s.h;
      computeLayout();
      if (state && oldR > 0) {
        const scale = arena.r / oldR;
        for (const w of [state.p1, state.p2]) {
          w.x = arena.cx + (w.x - oldCx) * scale;
          w.y = arena.cy + (w.y - oldCy) * scale;
          w.radius = clamp(arena.r * 0.155, 20, 32);
        }
      }
    });

    // Ukiyo-e Woodblock Rendering
    function drawSeigaihaCorner(cx, cy, color) {
      c.save();
      c.strokeStyle = color;
      c.lineWidth = 1.4;
      for (let ring = 1; ring <= 4; ring++) {
        c.beginPath();
        c.arc(cx, cy, ring * 18, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }

    function drawHankoSeal(x, y, size, char, color = PAL.p1) {
      c.save();
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x - size / 2, y - size / 2, size, size, 3);
      c.fill();
      c.strokeStyle = PAL.white;
      c.lineWidth = 1.4;
      c.strokeRect(x - size / 2 + 2.5, y - size / 2 + 2.5, size - 5, size - 5);
      c.fillStyle = PAL.white;
      c.font = `bold ${Math.floor(size * 0.58)}px serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(char, x, y + 1);
      c.restore();
    }

    function drawBackground(t) {
      // Warm washi woodblock backdrop
      ctx.styles.drawParchment(c, W, H);

      // Subtle indigo woodcut wave arcs on borders
      drawSeigaihaCorner(0, H, 'rgba(30, 58, 138, 0.14)');
      drawSeigaihaCorner(W, H, 'rgba(185, 28, 28, 0.14)');
      drawSeigaihaCorner(0, 0, 'rgba(185, 28, 28, 0.1)');
      drawSeigaihaCorner(W, 0, 'rgba(30, 58, 138, 0.1)');

      // Square raised Dohyō wooden platform (土俵台)
      const platR = arena.r * 1.23;
      const px = arena.cx - platR;
      const py = arena.cy - platR;
      const ps = platR * 2;

      // Drop shadow
      c.save();
      c.fillStyle = 'rgba(28, 21, 16, 0.22)';
      c.fillRect(px + 8, py + 10, ps, ps);

      // Raised clay earth base
      c.fillStyle = '#d7ba8b';
      c.fillRect(px, py, ps, ps);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.strokeRect(px, py, ps, ps);

      // Inner woodcut trim line
      c.strokeStyle = 'rgba(28, 21, 16, 0.45)';
      c.lineWidth = 1.2;
      c.strokeRect(px + 8, py + 8, ps - 16, ps - 16);

      // Four directional roof tassels (四房) at corners
      const tassels = [
        [px + 14, py + 14, '#15803d'],
        [px + ps - 14, py + 14, '#b91c1c'],
        [px + 14, py + ps - 14, '#1c1510'],
        [px + ps - 14, py + ps - 14, '#f8fafc'],
      ];
      for (const [tx, ty, col] of tassels) {
        c.fillStyle = col;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(tx, ty, 8, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }

      // Circular clay Dohyo ring interior
      const grad = c.createRadialGradient(arena.cx, arena.cy, arena.r * 0.1, arena.cx, arena.cy, arena.r);
      grad.addColorStop(0, PAL.sandInner);
      grad.addColorStop(0.82, PAL.sand);
      grad.addColorStop(1, '#d3b27e');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(arena.cx, arena.cy, arena.r, 0, Math.PI * 2);
      c.fill();

      // Shikiri-sen (starting chalk lines)
      c.strokeStyle = PAL.white;
      c.lineWidth = 4;
      const lineOff = arena.r * 0.2;
      const lineHalf = arena.r * 0.22;
      c.beginPath();
      c.moveTo(arena.cx - lineOff, arena.cy - lineHalf);
      c.lineTo(arena.cx - lineOff, arena.cy + lineHalf);
      c.moveTo(arena.cx + lineOff, arena.cy - lineHalf);
      c.lineTo(arena.cx + lineOff, arena.cy + lineHalf);
      c.stroke();

      // Footprints in clay sand
      for (const fp of footprints) {
        c.fillStyle = `rgba(115, 82, 42, ${0.18 * (fp.life / fp.maxLife)})`;
        c.beginPath();
        c.arc(fp.x, fp.y, fp.r, 0, Math.PI * 2);
        c.fill();
      }

      // Braided straw bales (俵 / Tawara) around the perimeter
      const isOvertime = state.phase === 'fighting' && state.boutTime > 20;
      const baleCount = 24;
      for (let i = 0; i < baleCount; i++) {
        const a0 = (i / baleCount) * Math.PI * 2;
        const a1 = ((i + 0.88) / baleCount) * Math.PI * 2;
        c.strokeStyle = isOvertime ? (Math.sin(t * 10) > 0 ? '#dc2626' : PAL.straw) : PAL.straw;
        c.lineWidth = 11;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(arena.cx, arena.cy, arena.r + 3, a0, a1);
        c.stroke();

        // Ink woodcut outline on straw rope
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(arena.cx, arena.cy, arena.r + 8.5, a0, a1);
        c.stroke();
        c.beginPath();
        c.arc(arena.cx, arena.cy, arena.r - 2.5, a0, a1);
        c.stroke();
      }

      // Danger ring glow if any wrestler is close to edge
      for (const w of [state.p1, state.p2]) {
        const d = dist(w.x, w.y, arena.cx, arena.cy);
        if (!w.ringOut && d > arena.r * 0.72) {
          const danger = clamp((d - arena.r * 0.72) / (arena.r * 0.28), 0, 1);
          const ang = Math.atan2(w.y - arena.cy, w.x - arena.cx);
          c.strokeStyle = `rgba(220, 38, 38, ${danger * 0.85})`;
          c.lineWidth = 6;
          c.beginPath();
          c.arc(arena.cx, arena.cy, arena.r + 3, ang - 0.35, ang + 0.35);
          c.stroke();
        }
      }
      c.restore();
    }

    function drawWrestler(w, t) {
      const kPre = w.id === 1 ? 'p1' : 'p2';
      const wx = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', w.x, 6.8, 180) : w.x;
      const wy = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', w.y, 6.8, 180) : w.y;
      c.save();
      c.translate(wx, wy);

      const scale = w.ringOut ? 0.88 : (w.charging ? 1 - w.charge * 0.08 : 1);
      c.scale(scale, scale);

      // Charge spirit aura
      if (w.charging) {
        const auraR = w.radius * (1.28 + w.charge * 0.45);
        c.strokeStyle = w.color;
        c.lineWidth = 2.5 + w.charge * 3;
        c.globalAlpha = 0.45 + w.charge * 0.45;
        c.beginPath();
        c.arc(0, 0, auraR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * w.charge);
        c.stroke();
        c.globalAlpha = 1;
      }

      // Ground shadow
      c.fillStyle = 'rgba(28, 21, 16, 0.25)';
      c.beginPath();
      c.ellipse(3, 5, w.radius * 1.05, w.radius * 0.92, 0, 0, Math.PI * 2);
      c.fill();

      c.rotate(w.facing);

      // Animated stomping feet
      const footOff = Math.sin(w.stepPhase) * 4;
      c.fillStyle = PAL.skinShade;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(-w.radius * 0.35 + footOff, -w.radius * 0.68, w.radius * 0.28, w.radius * 0.18, 0, 0, Math.PI * 2);
      c.fill(); c.stroke();
      c.beginPath();
      c.ellipse(-w.radius * 0.35 - footOff, w.radius * 0.68, w.radius * 0.28, w.radius * 0.18, 0, 0, Math.PI * 2);
      c.fill(); c.stroke();

      // Outstretched slapping hands (Tsuppari)
      const reach = w.radius * (0.85 + w.armThrust * 0.48 + (w.dashTimer > 0 ? 0.35 : 0));
      const spread = w.radius * (w.charging ? 0.52 : 0.68);
      for (const side of [-1, 1]) {
        c.fillStyle = PAL.skin;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.2;
        c.beginPath();
        c.ellipse(reach, side * spread, w.radius * 0.28, w.radius * 0.22, side * 0.25, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }

      // Broad Sumo Torso (woodblock bold outline)
      c.fillStyle = PAL.skin;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(0, 0, w.radius * 0.96, w.radius * 1.04, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Mawashi Belt (wide band around lower waist + back bow knot)
      c.fillStyle = w.color;
      c.beginPath();
      c.arc(0, 0, w.radius * 0.96, Math.PI * 0.65, Math.PI * 1.35);
      c.lineTo(-w.radius * 0.35, -w.radius * 0.78);
      c.lineTo(-w.radius * 0.35, w.radius * 0.78);
      c.closePath();
      c.fill();
      c.stroke();

      // Back belt knot
      c.fillStyle = w.light;
      c.beginPath();
      c.roundRect(-w.radius * 1.12, -w.radius * 0.24, w.radius * 0.32, w.radius * 0.48, 4);
      c.fill();
      c.stroke();

      // Head + Chonmage Topknot (丁字髻)
      c.fillStyle = PAL.skin;
      c.beginPath();
      c.arc(w.radius * 0.2, 0, w.radius * 0.44, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(w.radius * 0.14, 0, w.radius * 0.32, 0, Math.PI * 2);
      c.fill();
      // Topknot tuft pointing forward
      c.beginPath();
      c.ellipse(w.radius * 0.34, 0, w.radius * 0.22, w.radius * 0.1, 0, 0, Math.PI * 2);
      c.fill();

      // White headband / sweat drop if stunned
      if (w.stunTimer > 0) {
        c.strokeStyle = PAL.white;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, 0, w.radius * 1.15, t * 8, t * 8 + 1.2);
        c.stroke();
      }
      c.restore();

      // Floating compact P1/P2 tag above wrestler
      c.save();
      c.font = 'bold 11px serif';
      c.textAlign = 'center';
      c.fillStyle = w.color;
      c.fillText(w.id === 1 ? 'P1 東' : 'P2 西', wx, wy - w.radius - 9);
      c.restore();
    }

    function drawKeycap(x, y, text, color) {
      c.save();
      c.font = 'bold 11px monospace';
      const tw = c.measureText(text).width;
      const bw = Math.max(22, tw + 12);
      const bh = 21;
      c.fillStyle = PAL.white;
      c.strokeStyle = color;
      c.lineWidth = 1.6;
      c.beginPath();
      c.roundRect(x, y, bw, bh, 4);
      c.fill();
      c.stroke();
      c.fillStyle = PAL.ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, x + bw / 2, y + bh / 2 + 0.5);
      c.restore();
      return bw;
    }

    function drawHUD() {
      const midX = W / 2;

      // Center Wooden Sumo Scoreboard Plaque (番付牌)
      c.save();
      const sbW = 176, sbH = 54;
      c.fillStyle = PAL.white;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.4;
      c.beginPath();
      c.roundRect(midX - sbW / 2, 10, sbW, sbH, 6);
      c.fill();
      c.stroke();

      c.font = 'bold 28px serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.p1;
      c.fillText(String(state.p1.score), midX - 44, 33);
      c.fillStyle = PAL.ink;
      c.font = 'bold 16px serif';
      c.fillText('対', midX, 32);
      c.fillStyle = PAL.p2;
      c.font = 'bold 28px serif';
      c.fillText(String(state.p2.score), midX + 44, 33);

      c.font = 'bold 11px serif';
      c.fillStyle = PAL.inkSoft;
      const subTxt = state.boutTime > 20 && state.phase === 'fighting'
        ? '白热化! 冲力↑35%'
        : `第 ${state.round} 番 · 先胜 ${WINS_NEEDED} 番`;
      c.fillText(subTxt, midX, 54);

      // Left P1 Banner + Hanko + Win Pips
      const leftX = 20;
      drawHankoSeal(leftX + 16, 30, 30, '東', PAL.p1);
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.font = 'bold 15px serif';
      c.fillStyle = PAL.p1;
      c.fillText('P1 赤鬼丸', leftX + 38, 13);
      for (let i = 0; i < WINS_NEEDED; i++) {
        c.beginPath();
        c.arc(leftX + 44 + i * 16, 40, 5.5, 0, Math.PI * 2);
        if (i < state.p1.score) {
          c.fillStyle = PAL.p1;
          c.fill();
        } else {
          c.strokeStyle = PAL.inkSoft;
          c.lineWidth = 1.4;
          c.stroke();
        }
      }

      // Right P2 Banner + Hanko + Win Pips
      const rightX = W - 20;
      drawHankoSeal(rightX - 16, 30, 30, '西', PAL.p2);
      c.textAlign = 'right';
      c.font = 'bold 15px serif';
      c.fillStyle = PAL.p2;
      c.fillText('P2 青龙山', rightX - 38, 13);
      for (let i = 0; i < WINS_NEEDED; i++) {
        c.beginPath();
        c.arc(rightX - 44 - i * 16, 40, 5.5, 0, Math.PI * 2);
        if (i < state.p2.score) {
          c.fillStyle = PAL.p2;
          c.fill();
        } else {
          c.strokeStyle = PAL.inkSoft;
          c.lineWidth = 1.4;
          c.stroke();
        }
      }

      // Bottom Controls Bar
      const by = H - 34;
      let x1 = 20;
      c.font = 'bold 12px serif';
      c.fillStyle = PAL.p1;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('P1', x1, by + 10);
      x1 += 24;
      x1 += drawKeycap(x1, by, 'WASD', PAL.p1) + 6;
      drawKeycap(x1, by, '空格 蓄力冲撞', PAL.p1);

      if (W > 650) {
        c.fillStyle = PAL.inkSoft;
        c.font = '11px serif';
        c.textAlign = 'center';
        c.fillText('按住蓄力防推，松开猛撞 · 精准迎击可触发闪身反推!', W / 2, by + 10);
      }

      const k2b = '回车 蓄力冲撞';
      const k2a = 'IKJL';
      c.font = 'bold 11px monospace';
      const w2b = Math.max(22, c.measureText(k2b).width + 12);
      const w2a = Math.max(22, c.measureText(k2a).width + 12);
      let x2 = W - 20 - w2b;
      drawKeycap(x2, by, k2b, PAL.p2);
      x2 -= (w2a + 6);
      drawKeycap(x2, by, k2a, PAL.p2);
      c.font = 'bold 12px serif';
      c.fillStyle = PAL.p2;
      c.textAlign = 'right';
      c.fillText('P2', x2 - 8, by + 10);
      c.restore();
    }

    function drawOverlays(t) {
      if (state.phase === 'intro') {
        const text = state.introTimer > 0.45 ? 'はっけよい · 蹲踞备战!' : 'のこった · 开战!';
        const col = state.introTimer > 0.45 ? PAL.ink : PAL.p1;
        c.save();
        const bw = 280, bh = 58;
        c.fillStyle = 'rgba(251, 247, 238, 0.92)';
        c.strokeStyle = col;
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(arena.cx - bw / 2, arena.cy - bh / 2, bw, bh, 8);
        c.fill();
        c.stroke();
        c.font = 'bold 24px serif';
        c.fillStyle = col;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, arena.cx, arena.cy + 1);
        c.restore();
      } else if (state.phase === 'roundover' && !(ctx.isTickUnconfirmed && ctx.isTickUnconfirmed(state.roundEndSimTick || 0, 2))) {
        const col = state.roundWinner === 1 ? PAL.p1 : (state.roundWinner === 2 ? PAL.p2 : PAL.gold);
        c.save();
        const bw = Math.min(390, W * 0.8), bh = 104;
        c.fillStyle = 'rgba(251, 247, 238, 0.94)';
        c.strokeStyle = col;
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(arena.cx - bw / 2, arena.cy - bh / 2, bw, bh, 10);
        c.fill();
        c.stroke();

        c.font = 'bold 26px serif';
        c.fillStyle = col;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.roundTitle, arena.cx, arena.cy - 14);
        c.font = '13px serif';
        c.fillStyle = PAL.inkSoft;
        c.fillText(state.roundSub, arena.cx, arena.cy + 20);
        c.restore();
      } else if (state.phase === 'matchover') {
        const winCol = state.winner === 1 ? PAL.p1 : PAL.p2;
        const winTitle = state.winner === 1 ? '東 · 赤鬼丸 荣登横纲!' : '西 · 青龙山 荣登横纲!';
        c.save();
        c.fillStyle = 'rgba(28, 21, 16, 0.62)';
        c.fillRect(0, 0, W, H);

        const bw = Math.min(430, W * 0.85), bh = 232;
        c.fillStyle = PAL.paper;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 4;
        c.beginPath();
        c.roundRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh, 12);
        c.fill();
        c.stroke();

        // Inner woodblock border
        c.strokeStyle = winCol;
        c.lineWidth = 2;
        c.strokeRect(W / 2 - bw / 2 + 8, H / 2 - bh / 2 + 8, bw - 16, bh - 16);

        drawHankoSeal(W / 2 - bw / 2 + 38, H / 2 - bh / 2 + 38, 34, '勝', winCol);

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold 12px serif';
        c.fillStyle = PAL.inkSoft;
        c.fillText('浮世绘大相扑 · 千秋乐决胜', W / 2, H / 2 - 74);

        c.font = 'bold 28px serif';
        c.fillStyle = winCol;
        c.fillText(winTitle, W / 2, H / 2 - 36);

        c.font = 'bold 34px serif';
        c.fillStyle = PAL.p1;
        c.fillText(String(state.p1.score), W / 2 - 44, H / 2 + 12);
        c.fillStyle = PAL.ink;
        c.font = 'bold 20px serif';
        c.fillText('対', W / 2, H / 2 + 11);
        c.fillStyle = PAL.p2;
        c.font = 'bold 34px serif';
        c.fillText(String(state.p2.score), W / 2 + 44, H / 2 + 12);

        const btnW = 196, btnH = 44;
        const bx = W / 2 - btnW / 2;
        const by = H / 2 + 52;
        rematchBtn = { x: bx, y: by, w: btnW, h: btnH };
        c.fillStyle = winCol;
        c.beginPath();
        c.roundRect(bx, by, btnW, btnH, 8);
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.stroke();

        c.fillStyle = PAL.white;
        c.font = 'bold 16px serif';
        c.fillText(`再来一番 (${Math.sin(t * 5) > 0 ? 'Space' : 'Enter'})`, W / 2, by + btnH / 2 + 1);
        c.restore();
      }
    }

    function updateVfx(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.grav * dt;
        p.vx *= Math.pow(0.25, dt);
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = inkRings.length - 1; i >= 0; i--) {
        const r = inkRings[i];
        r.life -= dt;
        const p = 1 - r.life / r.maxLife;
        r.r = lerp(6, r.maxR, 1 - Math.pow(1 - p, 3));
        if (r.life <= 0) inkRings.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.y += co.vy * dt;
        co.life -= dt;
        if (co.life <= 0) callouts.splice(i, 1);
      }
      for (let i = footprints.length - 1; i >= 0; i--) {
        footprints[i].life -= dt;
        if (footprints[i].life <= 0) footprints.splice(i, 1);
      }
    }

    function drawVfx() {
      for (const r of inkRings) {
        const a = clamp(r.life / r.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a * 0.85;
        c.strokeStyle = r.color;
        c.lineWidth = 4 * a + 1;
        c.beginPath();
        c.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      for (const p of particles) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const co of callouts) {
        const a = clamp(co.life / co.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.font = 'bold 20px serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.strokeStyle = PAL.white;
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }
    }

    computeLayout();
    resetMatch();

    ctx.raf((dt, t) => {
      if (state.hitStop > 0) {
        state.hitStop -= dt;
      } else {
        if (state.phase === 'intro') {
          state.introTimer -= dt;
          if (state.introTimer <= 0) {
            state.phase = 'fighting';
            ctx.audio.sfx('rim', 'wood');
          }
        } else if (state.phase === 'fighting') {
          state.boutTime += dt;
          updateWrestler(state.p1, held.p1, dt);
          updateWrestler(state.p2, held.p2, dt);
          resolveCollision();
          checkRingOut();
        } else if (state.phase === 'roundover') {
          updateWrestler(state.p1, { up: false, down: false, left: false, right: false, act: false }, dt);
          updateWrestler(state.p2, { up: false, down: false, left: false, right: false, act: false }, dt);
          state.roundTimer -= dt;
          if (state.roundTimer <= 0) {
            state.round += 1;
            setupNextRound();
          }
        }
        updateVfx(dt);
      }

      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 36);
      if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.2);

      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawBackground(t);
      drawWrestler(state.p1, t);
      drawWrestler(state.p2, t);
      drawVfx();
      c.restore();

      if (state.flash > 0.01) {
        c.fillStyle = `rgba(251, 247, 238, ${state.flash * 0.4})`;
        c.fillRect(0, 0, W, H);
      }

      drawHUD();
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
