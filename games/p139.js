// p139 - 重力弹球拼图 (Pachinko Peg Sabotage)
// Visual Style: Showa Retro Neon Pachinko Cabinet (deep parlor purple, neon magenta/cyan tubes, brass pins, gold/ruby/bomb steel balls & multiplier chutes)

export default {
  id: 'p139',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#10061d',
      cabFrame: '#291244',
      cabInner: '#170a2b',
      neonPink: '#ff2a85',
      neonCyan: '#00f0ff',
      brass: '#fbbf24',
      brassBright: '#fef08a',
      goldBall: '#ffd700',
      rubyBall: '#fb7185',
      bombBody: '#1e1b2e',
      bombGlow: '#ef4444',
      cream: '#fff7ed',
      muted: 'rgba(255, 247, 237, 0.56)',
    };

    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const DEFAULT_TARGET = 30;
    const MATCH_TIME = 65;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const CAB_W = 540;
    const CAB_H = 510;
    const BALL_R = 9.5;
    const PIN_R = 5.5;
    const GATE_HALF = 32;
    const CHUTE_Y = CAB_H - 54;
    const CHUTE_MULTS = [1, 2, 3, 3, 2, 1]; // Left 3 = P1, Right 3 = P2

    const layout = { cx: 0, cy: 0, scale: 1, footerH: 28 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topH = 68;
      const availH = Math.max(220, H - topH - layout.footerH - 16);
      const availW = Math.max(280, W - 40);
      layout.scale = Math.min(availW / CAB_W, availH / CAB_H);
      layout.cx = (W - CAB_W * layout.scale) * 0.5;
      layout.cy = topH + (availH - CAB_H * layout.scale) * 0.5;
    }

    function toSX(lx) { return layout.cx + lx * layout.scale; }
    function toSY(ly) { return layout.cy + ly * layout.scale; }

    // ---- Audio (Showa Parlor Brass Clinks, Solenoid Flip & Jackpot Chime) ----
    function playPinClink(pitchMod = 0) {
      ctx.audio.playTone(1750 + pitchMod * 260, 0.032, 'sine', 0.08, 1400);
    }

    function playGateFlip(owner) {
      const f = owner === 1 ? 480 : 390;
      ctx.audio.playTone(f, 0.055, 'triangle', 0.22, f * 1.45);
      ctx.audio.playNoise(0.025, 0.14, 1400, 4800);
    }

    function playSlotScore(pts, isRuby) {
      const base = isRuby ? 784 : 523.25;
      ctx.audio.playTone(base, 0.12, 'triangle', 0.24, base * 1.25);
      ctx.setTimeout(() => ctx.audio.playTone(base * 1.5, 0.16, 'sine', 0.24), 60);
      if (pts >= 6) {
        ctx.setTimeout(() => ctx.audio.playTone(base * 2, 0.22, 'triangle', 0.26), 120);
      }
    }

    function playBombBlast() {
      ctx.audio.playNoise(0.2, 0.34, 80, 1200);
      ctx.audio.playTone(130, 0.22, 'sawtooth', 0.28, 42);
    }

    // ---- Geometry: Fixed Brass Pins & 3x3 Controllable Flipper Gates ----
    function createPins() {
      const pins = [];
      const rows = [
        { y: 92, count: 6, pad: 68 },
        { y: 172, count: 5, pad: 96 },
        { y: 256, count: 6, pad: 68 },
        { y: 340, count: 5, pad: 96 },
        { y: 416, count: 6, pad: 68 },
      ];
      for (const row of rows) {
        const span = CAB_W - row.pad * 2;
        for (let i = 0; i < row.count; i++) {
          const x = row.pad + (row.count === 1 ? span * 0.5 : (span * i) / (row.count - 1));
          pins.push({ x, y: row.y, flash: 0 });
        }
      }
      return pins;
    }

    function createGates() {
      // 3x3 controllable deflector matrix neatly nestled between pin rows!
      const gates = [];
      const ys = [132, 232, 332];
      const xs = [132, 270, 408];
      for (let r = 0; r < 3; r++) {
        for (let col = 0; col < 3; col++) {
          const dir = ((r + col) % 2 === 0) ? -1 : 1; // -1 = steer LEFT (/), +1 = steer RIGHT (\)
          gates.push({
            idx: r * 3 + col,
            r, col,
            x: xs[col],
            y: ys[r],
            dir,
            angle: dir * 0.54,
            targetAngle: dir * 0.54,
            cd: 0,
            flash: 0,
            lastOwner: 0,
          });
        }
      }
      return gates;
    }

    // ---- State ----
    let state = null;
    let particles = [];
    let popups = [];

    function spawnSparks(lx, ly, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 45 + Math.random() * 160;
        particles.push({
          x: lx, y: ly,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2 + Math.random() * 2.5,
          color,
          life: 0.28 + Math.random() * 0.28,
          maxLife: 0.56,
        });
      }
    }

    function addPopup(text, lx, ly, color) {
      popups.push({ text, x: lx, y: ly, color, life: 1.05, maxLife: 1.05 });
    }

    function updateHud() {
      if (!state) return;
      const feverTxt = state.fever ? '🔥FEVER! · ' : '';
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · ${feverTxt}弹球拼图 ${Math.ceil(state.timeLeft)}s (目标${getTargetScore()}分)`);
    }

    function resetMatch() {
      particles = [];
      popups = [];
      state = {
        time: 0,
        timeLeft: MATCH_TIME,
        phase: 'play', // 'play' | 'matchover'
        scores: { 1: 0, 2: 0 },
        winner: 0,
        fever: false,
        pins: createPins(),
        gates: createGates(),
        balls: [],
        seq: 1,
        spawnTimer: 0.4,
        dispenserPhase: 0,
        cursors: { 1: { r: 1, c: 0 }, 2: { r: 1, c: 2 } },
        slotFlash: new Array(6).fill(0),
        shake: 0,
        bombsDodged: { 1: 0, 2: 0 },
        flips: { 1: 0, 2: 0 },
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'retro');
    }

    function spawnBall() {
      const dropX = CAB_W * 0.5 + Math.sin(state.dispenserPhase) * 165;
      const roll = Math.random();
      const kind = roll < 0.25 ? 'bomb' : (roll < 0.40 ? 'ruby' : 'gold');
      state.balls.push({
        id: state.seq++,
        kind,
        x: dropX,
        y: 34,
        vx: (Math.random() - 0.5) * 48,
        vy: 35,
      });
    }

    function flipGate(playerId) {
      if (!state || state.phase !== 'play') return;
      const cur = state.cursors[playerId];
      const g = state.gates[cur.r * 3 + cur.c];
      if (!g || g.cd > 0) return;

      g.dir *= -1;
      g.targetAngle = g.dir * 0.54;
      g.cd = 0.24;
      g.flash = 1.0;
      g.lastOwner = playerId;
      state.flips[playerId] += 1;
      playGateFlip(playerId);

      // Give nearby balls an immediate snappy flipper kick toward the new tilt direction!
      for (const b of state.balls) {
        const d = Math.hypot(b.x - g.x, b.y - g.y);
        if (d < GATE_HALF + BALL_R + 14) {
          b.vx += g.dir * 165;
          b.vy -= 115;
          spawnSparks(b.x, b.y, playerId === 1 ? PAL.neonCyan : PAL.neonPink, 7);
        }
      }
      spawnSparks(g.x, g.y, playerId === 1 ? PAL.neonCyan : PAL.neonPink, 8);
    }

    function moveCursor(playerId, dr, dc) {
      if (!state || state.phase !== 'play') return;
      const cur = state.cursors[playerId];
      cur.r = (cur.r + dr + 3) % 3;
      cur.c = (cur.c + dc + 3) % 3;
      ctx.audio.playTone(playerId === 1 ? 620 : 520, 0.03, 'triangle', 0.1);
    }

    function checkWin() {
      const target = getTargetScore();
      if (state.scores[1] >= target || state.scores[2] >= target) {
        state.phase = 'matchover';
        state.winner = state.scores[1] >= state.scores[2] ? 1 : 2;
        ctx.reportState('won');
        ctx.audio.sfx('win', 'retro');
      }
    }

    function collideBallWithGate(b, g) {
      const ca = Math.cos(g.angle);
      const sa = Math.sin(g.angle);
      const x1 = g.x - ca * GATE_HALF;
      const y1 = g.y - sa * GATE_HALF;
      const x2 = g.x + ca * GATE_HALF;
      const y2 = g.y + sa * GATE_HALF;
      const abx = x2 - x1;
      const aby = y2 - y1;
      const lenSq = abx * abx + aby * aby;
      const t = clamp(((b.x - x1) * abx + (b.y - y1) * aby) / lenSq, 0, 1);
      const cx = x1 + abx * t;
      const cy = y1 + aby * t;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const d = Math.hypot(dx, dy);
      const minD = BALL_R + 4.5;
      if (d < minD && d > 1e-4) {
        const nx = dx / d;
        const ny = dy / d;
        b.x = cx + nx * (minD + 0.3);
        b.y = cy + ny * (minD + 0.3);
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.65 * vn * nx;
          b.vy -= 1.65 * vn * ny;
          // Guide along downward slope of tilted flipper!
          b.vx += g.dir * 52;
        }
      }
    }

    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);

      for (let i = 0; i < 6; i++) {
        if (state.slotFlash[i] > 0) state.slotFlash[i] = Math.max(0, state.slotFlash[i] - dt * 2.5);
      }
      for (const p of state.pins) {
        if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 4);
      }
      for (const g of state.gates) {
        if (g.cd > 0) g.cd = Math.max(0, g.cd - dt);
        if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 3.5);
        g.angle = lerp(g.angle, g.targetAngle, Math.min(1, dt * 22));
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const po = popups[i];
        po.life -= dt; po.y -= dt * 26;
        if (po.life <= 0) popups.splice(i, 1);
      }

      if (state.phase !== 'play') return;

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      const target = getTargetScore();
      state.fever = state.timeLeft <= 15 || state.scores[1] >= target * 0.7 || state.scores[2] >= target * 0.7;
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      if (state.timeLeft <= 0) {
        state.phase = 'matchover';
        state.winner = state.scores[1] === state.scores[2] ? 0 : (state.scores[1] > state.scores[2] ? 1 : 2);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'retro');
        return;
      }

      state.dispenserPhase += dt * (state.fever ? 2.1 : 1.35);
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.balls.length < 18) {
        spawnBall();
        state.spawnTimer = state.fever ? 0.56 : 0.92;
      }

      // Ball physics with 3 substeps for rock-solid peg & deflector collisions
      const substeps = 3;
      const sdt = dt / substeps;
      for (let bi = state.balls.length - 1; bi >= 0; bi--) {
        const b = state.balls[bi];
        for (let s = 0; s < substeps; s++) {
          b.vy += 430 * sdt;
          b.x += b.vx * sdt;
          b.y += b.vy * sdt;

          // Cabinet side walls
          if (b.x < BALL_R + 12) { b.x = BALL_R + 12; b.vx = Math.abs(b.vx) * 0.78 + 20; }
          if (b.x > CAB_W - BALL_R - 12) { b.x = CAB_W - BALL_R - 12; b.vx = -Math.abs(b.vx) * 0.78 - 20; }

          // Fixed brass pins
          for (const pin of state.pins) {
            const dx = b.x - pin.x;
            const dy = b.y - pin.y;
            const d = Math.hypot(dx, dy);
            const minD = BALL_R + PIN_R;
            if (d < minD && d > 1e-4) {
              const nx = dx / d, ny = dy / d;
              b.x = pin.x + nx * (minD + 0.3);
              b.y = pin.y + ny * (minD + 0.3);
              const vn = b.vx * nx + b.vy * ny;
              if (vn < 0) {
                b.vx -= 1.68 * vn * nx;
                b.vy -= 1.68 * vn * ny;
                b.vx += (Math.random() - 0.5) * 18;
              }
              if (pin.flash <= 0.1) {
                pin.flash = 1;
                playPinClink(Math.random());
              }
            }
          }

          // Controllable 3x3 Flipper-Deflector Gates
          for (const g of state.gates) {
            collideBallWithGate(b, g);
          }

          // Chute divider posts near bottom
          const slotW = (CAB_W - 24) / 6;
          if (b.y > CHUTE_Y - 12) {
            for (let k = 1; k <= 5; k++) {
              const px = 12 + k * slotW;
              const dx = b.x - px;
              const dy = b.y - CHUTE_Y;
              const d = Math.hypot(dx, dy);
              if (d < BALL_R + 4 && d > 1e-4) {
                const nx = dx / d, ny = dy / d;
                b.x = px + nx * (BALL_R + 4.3);
                b.y = CHUTE_Y + ny * (BALL_R + 4.3);
                b.vx += nx * 85;
              }
            }
          }
        }

        // Check slot capture at bottom!
        if (b.y >= CHUTE_Y + 20) {
          const slotW = (CAB_W - 24) / 6;
          const slotIdx = clamp(Math.floor((b.x - 12) / slotW), 0, 5);
          const owner = slotIdx < 3 ? 1 : 2;
          const mult = CHUTE_MULTS[slotIdx];
          const sx = 12 + (slotIdx + 0.5) * slotW;
          state.slotFlash[slotIdx] = 1.0;

          if (b.kind === 'bomb') {
            const pen = 2 * mult;
            state.scores[owner] = Math.max(0, state.scores[owner] - pen);
            state.shake = 9;
            playBombBlast();
            spawnSparks(sx, CHUTE_Y + 10, PAL.bombGlow, 20);
            addPopup(`💣 -${pen}!`, sx, CHUTE_Y - 10, PAL.bombGlow);
          } else {
            const base = b.kind === 'ruby' ? 3 : 1;
            const gain = base * mult;
            state.scores[owner] += gain;
            playSlotScore(gain, b.kind === 'ruby');
            spawnSparks(sx, CHUTE_Y + 10, b.kind === 'ruby' ? PAL.rubyBall : PAL.goldBall, 14);
            addPopup(`+${gain}${b.kind === 'ruby' ? '★' : ''}`, sx, CHUTE_Y - 10, b.kind === 'ruby' ? PAL.rubyBall : PAL.goldBall);
          }

          state.balls.splice(bi, 1);
          ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
          updateHud();
          checkWin();
          if (state.phase === 'matchover') return;
        }
      }
    }

    // ---- Rendering (Showa Retro Neon Pachinko Cabinet) ----
    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // Deep Showa parlor backdrop
      const bg = c.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      bg.addColorStop(0, '#240f3b');
      bg.addColorStop(1, PAL.bg);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Top HUD (leaving top-right clean)
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.brassBright;
      c.font = `900 19px ${FONT}`;
      c.fillText('重力弹球拼图', 18, 22);
      c.fillStyle = PAL.muted;
      c.font = `700 11px ${MONO}`;
      c.fillText(`SHOWA PACHINKO SABOTAGE · 目标 ${getTargetScore()} 分`, 18, 43);

      const midX = W * 0.5;
      c.fillStyle = 'rgba(16, 6, 29, 0.9)';
      c.strokeStyle = state.fever ? PAL.neonPink : PAL.brass;
      c.lineWidth = 2;
      c.beginPath(); c.roundRect(midX - 168, 8, 336, 44, 10); c.fill(); c.stroke();
      c.font = `900 19px ${MONO}`;
      c.fillStyle = PAL.neonCyan; c.textAlign = 'left'; c.fillText(`P1 ${state.scores[1]}`, midX - 152, 30);
      c.fillStyle = PAL.neonPink; c.textAlign = 'right'; c.fillText(`${state.scores[2]} P2`, midX + 152, 30);
      c.fillStyle = state.fever ? PAL.brassBright : PAL.cream;
      c.font = `900 13px ${MONO}`;
      c.textAlign = 'center';
      c.fillText(state.fever ? `🔥 FEVER ${Math.ceil(state.timeLeft)}s` : `⏱ ${Math.ceil(state.timeLeft)}s`, midX, 30);

      // Cabinet Chassis
      const cw = CAB_W * layout.scale;
      const ch = CAB_H * layout.scale;
      const s = layout.scale;
      c.save();
      c.fillStyle = PAL.cabFrame;
      c.strokeStyle = state.fever && Math.floor(state.time * 8) % 2 === 0 ? PAL.brassBright : PAL.neonPink;
      c.lineWidth = 4;
      c.beginPath(); c.roundRect(layout.cx - 8, layout.cy - 8, cw + 16, ch + 16, 16); c.fill(); c.stroke();

      c.fillStyle = PAL.cabInner;
      c.beginPath(); c.roundRect(layout.cx, layout.cy, cw, ch, 10); c.fill();

      // Subtle split-side neon aura (Left = P1 Cyan, Right = P2 Magenta)
      c.fillStyle = 'rgba(0, 240, 255, 0.05)';
      c.fillRect(layout.cx, layout.cy, cw * 0.5, ch);
      c.fillStyle = 'rgba(255, 42, 133, 0.05)';
      c.fillRect(layout.cx + cw * 0.5, layout.cy, cw * 0.5, ch);

      // Center vertical divider line (dashed)
      c.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      c.setLineDash([6, 6]);
      c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(layout.cx + cw * 0.5, layout.cy + 40 * s); c.lineTo(layout.cx + cw * 0.5, toSY(CHUTE_Y)); c.stroke();
      c.setLineDash([]);

      // Top Oscillating Dispenser Nozzle
      const dispX = CAB_W * 0.5 + Math.sin(state.dispenserPhase) * 165;
      c.fillStyle = PAL.brass;
      c.strokeStyle = PAL.cream;
      c.lineWidth = 2;
      c.beginPath(); c.roundRect(toSX(dispX) - 18 * s, toSY(12), 36 * s, 18 * s, 5 * s); c.fill(); c.stroke();

      // Bottom 6 Multiplier Chutes (3 P1 Cyan left, 3 P2 Magenta right)
      const slotW = (CAB_W - 24) / 6;
      for (let i = 0; i < 6; i++) {
        const isP1 = i < 3;
        const sx = toSX(12 + i * slotW);
        const sy = toSY(CHUTE_Y);
        const sw = slotW * s;
        const sh = (CAB_H - CHUTE_Y - 8) * s;
        const col = isP1 ? PAL.neonCyan : PAL.neonPink;

        c.fillStyle = state.slotFlash[i] > 0.1
          ? col
          : (isP1 ? 'rgba(0, 240, 255, 0.18)' : 'rgba(255, 42, 133, 0.18)');
        c.strokeStyle = col;
        c.lineWidth = 2;
        c.beginPath(); c.roundRect(sx + 2, sy, sw - 4, sh, 6 * s); c.fill(); c.stroke();

        c.fillStyle = state.slotFlash[i] > 0.1 ? PAL.bg : PAL.cream;
        c.font = `900 ${Math.round(14 * s)}px ${MONO}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(`×${CHUTE_MULTS[i]}`, sx + sw * 0.5, sy + sh * 0.42);
        c.font = `800 ${Math.round(10 * s)}px ${FONT}`;
        c.fillText(isP1 ? 'P1' : 'P2', sx + sw * 0.5, sy + sh * 0.76);
      }

      // Fixed Brass Pins
      for (const pin of state.pins) {
        c.fillStyle = pin.flash > 0.2 ? PAL.brassBright : PAL.brass;
        c.beginPath();
        c.arc(toSX(pin.x), toSY(pin.y), PIN_R * s, 0, Math.PI * 2);
        c.fill();
      }

      // 3x3 Controllable Flipper-Deflector Gates!
      for (const g of state.gates) {
        const gx = toSX(g.x);
        const gy = toSY(g.y);
        const p1Here = state.cursors[1].r === g.r && state.cursors[1].c === g.col;
        const p2Here = state.cursors[2].r === g.r && state.cursors[2].c === g.col;

        // Cursor rings around selected gate
        if (p1Here) {
          c.strokeStyle = PAL.neonCyan;
          c.lineWidth = 3;
          c.beginPath(); c.arc(gx, gy, (GATE_HALF + 9) * s, 0, Math.PI * 2); c.stroke();
        }
        if (p2Here) {
          c.strokeStyle = PAL.neonPink;
          c.lineWidth = 3;
          c.beginPath(); c.arc(gx, gy, (GATE_HALF + (p1Here ? 14 : 9)) * s, 0, Math.PI * 2); c.stroke();
        }

        // Rotating paddle bar
        c.save();
        c.translate(gx, gy);
        c.rotate(g.angle);
        const barCol = g.dir < 0 ? PAL.neonCyan : PAL.neonPink;
        c.fillStyle = g.flash > 0.2 ? PAL.brassBright : barCol;
        c.strokeStyle = PAL.cream;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(-GATE_HALF * s, -5 * s, GATE_HALF * 2 * s, 10 * s, 5 * s);
        c.fill();
        c.stroke();

        // Center pivot bolt
        c.fillStyle = PAL.brassBright;
        c.beginPath(); c.arc(0, 0, 5 * s, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      // Falling Gold, Ruby & Bomb Balls
      for (const b of state.balls) {
        const bx = ctx.smoothNet ? ctx.smoothNet(`pb${b.id}x`, b.x, 16, 180) : b.x;
        const by = ctx.smoothNet ? ctx.smoothNet(`pb${b.id}y`, b.y, 16, 180) : b.y;
        const sx = toSX(bx);
        const sy = toSY(by);
        const br = BALL_R * s;

        c.save();
        if (b.kind === 'bomb') {
          c.fillStyle = PAL.bombBody;
          c.strokeStyle = PAL.bombGlow;
          c.lineWidth = 2.4;
          c.beginPath(); c.arc(sx, sy, br * 1.06, 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = Math.floor(state.time * 16) % 2 === 0 ? PAL.brassBright : PAL.bombGlow;
          c.beginPath(); c.arc(sx + 4 * s, sy - br * 0.9, 3.2 * s, 0, Math.PI * 2); c.fill();
        } else {
          c.fillStyle = b.kind === 'ruby' ? PAL.rubyBall : PAL.goldBall;
          c.strokeStyle = PAL.cream;
          c.lineWidth = 1.6;
          c.beginPath(); c.arc(sx, sy, br, 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = 'rgba(255,255,255,0.65)';
          c.beginPath(); c.arc(sx - br * 0.3, sy - br * 0.3, br * 0.28, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }

      // Particles & Score Popups
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath(); c.arc(toSX(p.x), toSY(p.y), p.r * s, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      for (const po of popups) {
        c.save();
        c.globalAlpha = clamp(po.life / po.maxLife, 0, 1);
        c.fillStyle = po.color;
        c.font = `900 16px ${MONO}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(po.text, toSX(po.x), toSY(po.y));
        c.restore();
      }
      c.restore();

      // Side Legend Cards on wide screens
      if (layout.cx > 140) {
        c.fillStyle = 'rgba(23, 10, 43, 0.85)';
        c.strokeStyle = PAL.brass;
        c.lineWidth = 1.5;
        c.beginPath(); c.roundRect(16, layout.cy + 20, layout.cx - 32, 148, 10); c.fill(); c.stroke();
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.font = `800 12px ${FONT}`;
        c.fillStyle = PAL.goldBall; c.fillText('● 金球: +1 × 倍率', 28, layout.cy + 50);
        c.fillStyle = PAL.rubyBall; c.fillText('★ 红宝: +3 × 倍率', 28, layout.cy + 80);
        c.fillStyle = PAL.bombGlow; c.fillText('💣 炸弹: -2 × 倍率', 28, layout.cy + 110);
        c.fillStyle = PAL.muted; c.font = `700 11px ${FONT}`;
        c.fillText('翻动档板把炸弹拨给对手!', 28, layout.cy + 142);
      }

      // Footer
      c.fillStyle = '#090312';
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.fillStyle = PAL.muted;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('P1(青框·左槽): WASD选档板 + F/空格翻转 ｜ P2(粉框·右槽): IJKL/方向键选档板 + O/回车翻转 ｜ 导金球入高倍槽，甩炸弹给对手!', W * 0.5, H - layout.footerH * 0.5);

      // Match-over
      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(9, 3, 18, 0.8)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(420, W - 36), ch = 256;
        const cx = (W - cw) * 0.5, cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.neonCyan : (state.winner === 2 ? PAL.neonPink : PAL.brassBright);

        c.fillStyle = PAL.cabFrame;
        c.strokeStyle = winCol;
        c.lineWidth = 4;
        c.beginPath(); c.roundRect(cx, cy, cw, ch, 14); c.fill(); c.stroke();

        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = PAL.brassBright;
        c.font = `900 13px ${MONO}`;
        c.fillText('SHOWA PACHINKO JACKPOT KING', W * 0.5, cy + 34);

        c.fillStyle = winCol;
        c.font = `900 25px ${FONT}`;
        c.fillText(state.winner === 0 ? '昭和弹珠机平局!' : `P${state.winner} 斩获昭和大满贯!`, W * 0.5, cy + 76);

        c.fillStyle = PAL.cream;
        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 124);

        c.fillStyle = PAL.muted;
        c.font = `700 12px ${FONT}`;
        c.fillText(`档板操控次数: P1 ${state.flips[1]} 次 · P2 ${state.flips[2]} 次`, W * 0.5, cy + 162);

        const bw = 210, bh = 44;
        const bx = W * 0.5 - bw * 0.5, by = cy + ch - 58;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.fillStyle = winCol;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill();
        c.fillStyle = PAL.bg;
        c.font = `900 15px ${FONT}`;
        c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
        c.restore();
      }

      c.restore();
    }

    // ---- Inputs ----
    const PREVENT = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.repeat || !state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') resetMatch();
        return;
      }

      if (e.code === 'KeyW') moveCursor(1, -1, 0);
      else if (e.code === 'KeyS') moveCursor(1, 1, 0);
      else if (e.code === 'KeyA') moveCursor(1, 0, -1);
      else if (e.code === 'KeyD') moveCursor(1, 0, 1);
      else if (e.code === 'KeyF' || e.code === 'Space') flipGate(1);

      else if (e.code === 'ArrowUp' || e.code === 'KeyI') moveCursor(2, -1, 0);
      else if (e.code === 'ArrowDown' || e.code === 'KeyK') moveCursor(2, 1, 0);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') moveCursor(2, 0, -1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyL') moveCursor(2, 0, 1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') flipGate(2);
    }, 'keydown');

    const onPointerDown = (e) => {
      if (!state || state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (W / Math.max(1, rect.width));
      const py = (e.clientY - rect.top) * (H / Math.max(1, rect.height));
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    computeLayout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => {};
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
