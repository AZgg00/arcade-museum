// g097: 60年代复古保龄球 (Mid-Century Bowling) - 60年代复古保龄馆风格
export default {
  id: 'g097',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    let view = createHiDPICanvas(container);
    let W = view.w, H = view.h;
    const c = view.ctx;

    // Metric lane geometry (meters) for authentic bowling physics
    const LANE_HALF_W = 0.535;
    const LANE_LEN = 19.6;
    const HEAD_PIN_Z = 17.6;
    const PIN_SPACING = 0.305;
    const ROW_SPACING = PIN_SPACING * 0.866;
    const PIN_R = 0.062;
    const BALL_R = 0.112;

    let frames = [];
    let frameIdx = 0;
    let rollInFrame = 0;
    let phase = 'aim'; // aim | spin | power | rolling | settle | sweep | finished
    let keys = { left: false, right: false };
    let time = 0;
    let settleTimer = 0;
    let sweepTimer = 0;
    let strikeStreak = 0;
    let callout = { text: '', sub: '', color: '#dc2626', timer: 0 };
    let particles = [];

    // Throw meters
    const aim = { x: 0, spin: 0, spinPhase: 0, power: 0.85, powerPhase: 0 };

    // Active ball & pins
    const ball = { x: 0, z: 0.4, vx: 0, vz: 0, spin: 0, gutter: false, rotX: 0, rotY: 0, active: false };
    let pins = [];

    const createPinRack = () => {
      const rack = [];
      let num = 1;
      for (let row = 0; row < 4; row++) {
        const z = HEAD_PIN_Z + row * ROW_SPACING;
        for (let col = 0; col <= row; col++) {
          const x = (col - row * 0.5) * PIN_SPACING;
          rack.push({
            num: num++, x, z, vx: 0, vz: 0,
            standing: true, knockedThisRoll: false, cleared: false,
            fall: 0, fallAngle: 0, fallDir: 0, wobble: 0,
          });
        }
      }
      return rack;
    };

    const showCallout = (text, sub, color = '#dc2626', dur = 1.6) => {
      callout = { text, sub, color, timer: dur, maxTimer: dur };
    };

    const spawnSparks = (mx, mz, color, count = 14) => {
      const p = project(mx, mz);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * 140;
        particles.push({
          x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 45,
          r: 2 + Math.random() * 3.2, color, life: 0.45 + Math.random() * 0.35, maxLife: 0.8,
        });
      }
    };

    // Official 10-frame bowling score computation
    const computeScores = () => {
      const flat = [];
      const starts = [];
      for (let f = 0; f < 10; f++) {
        starts.push(flat.length);
        for (const r of frames[f].rolls) flat.push(r);
      }

      let running = 0;
      let latestValid = 0;
      for (let f = 0; f < 10; f++) {
        const rolls = frames[f].rolls;
        const s = starts[f];
        frames[f].total = null;
        if (rolls.length === 0) continue;

        if (f < 9) {
          if (rolls[0] === 10) {
            if (s + 2 < flat.length) {
              running += 10 + flat[s + 1] + flat[s + 2];
              frames[f].total = running;
              latestValid = running;
            }
          } else if (rolls.length === 2) {
            if (rolls[0] + rolls[1] === 10) {
              if (s + 2 < flat.length) {
                running += 10 + flat[s + 2];
                frames[f].total = running;
                latestValid = running;
              }
            } else {
              running += rolls[0] + rolls[1];
              frames[f].total = running;
              latestValid = running;
            }
          }
        } else {
          const done = rolls.length === 3 || (rolls.length === 2 && rolls[0] + rolls[1] < 10);
          if (done) {
            running += rolls.reduce((a, b) => a + b, 0);
            frames[f].total = running;
            latestValid = running;
          }
        }
      }
      // Also estimate live score for HUD
      let live = latestValid;
      for (let f = 0; f < 10; f++) {
        if (frames[f].total === null && frames[f].rolls.length > 0) {
          live += frames[f].rolls.reduce((a, b) => a + b, 0);
        }
      }
      return { official: latestValid, live };
    };

    const updateHud = () => {
      const { live } = computeScores();
      const phaseNames = {
        aim: '① 左右定位 (空格锁定)',
        spin: '② 弧线旋转 (空格锁定)',
        power: '③ 蓄力发球 (空格掷出)',
        rolling: '滚球中...',
        settle: '计分中...',
        sweep: '清瓶排阵...',
        finished: '10局完赛!',
      };
      ctx.setHudInfo(`第 ${Math.min(10, frameIdx + 1)}/10 局 · 第${rollInFrame + 1}球 · ${phaseNames[phase]} · 当前 ${live}分`);
    };

    // Perspective projection: metric (mx, mz) -> screen (x, y, scale)
    const getLaneMetrics = () => {
      const boardH = clamp(H * 0.21, 92, 114);
      const topY = boardH + 34;
      const botY = H - 36;
      const topHalfW = Math.min(W * 0.16, 108);
      const botHalfW = Math.min(W * 0.36, 250);
      return { boardH, topY, botY, topHalfW, botHalfW, cx: W * 0.5 };
    };

    const project = (mx, mz) => {
      const { topY, botY, topHalfW, botHalfW, cx } = getLaneMetrics();
      const u = clamp(mz / LANE_LEN, -0.05, 1.05);
      // Perspective foreshortening curve
      const p = 1 - Math.pow(1 - u, 1.48);
      const y = lerp(botY, topY, p);
      const halfW = lerp(botHalfW, topHalfW, p);
      const x = cx + (mx / LANE_HALF_W) * halfW;
      const scale = halfW / LANE_HALF_W; // pixels per meter
      return { x, y, scale, halfW, p };
    };

    const launchBall = () => {
      ball.x = aim.x;
      ball.z = 0.2;
      const speed = lerp(7.8, 12.6, aim.power);
      // Slight initial aim compensation opposite to spin so curve arcs gracefully
      ball.vx = -aim.spin * 0.36;
      ball.vz = speed;
      ball.spin = aim.spin;
      ball.gutter = false;
      ball.active = true;
      phase = 'rolling';
      ctx.audio.sfx('drum', 'wood');
      updateHud();
    };

    const advanceAction = () => {
      if (phase === 'finished') {
        restart();
        return;
      }
      if (phase === 'aim') {
        phase = 'spin';
        aim.spinPhase = 0;
        ctx.audio.sfx('click', 'wood');
      } else if (phase === 'spin') {
        phase = 'power';
        aim.powerPhase = 0;
        ctx.audio.sfx('click', 'wood');
      } else if (phase === 'power') {
        launchBall();
      }
      updateHud();
    };

    const finishRoll = () => {
      let knocked = 0;
      for (const p of pins) {
        if (!p.cleared && !p.standing) {
          knocked++;
          p.knockedThisRoll = true;
        }
      }
      const f = frames[frameIdx];
      f.rolls.push(knocked);

      // Determine callouts
      const isStrike = (frameIdx < 9 && rollInFrame === 0 && knocked === 10) ||
        (frameIdx === 9 && knocked === 10 && (rollInFrame === 0 || f.rolls[rollInFrame - 1] === 10 || (rollInFrame === 2 && f.rolls[0] + f.rolls[1] === 10)));
      const isSpare = !isStrike && ((frameIdx < 9 && rollInFrame === 1 && f.rolls[0] + knocked === 10) ||
        (frameIdx === 9 && ((rollInFrame === 1 && f.rolls[0] < 10 && f.rolls[0] + knocked === 10) ||
          (rollInFrame === 2 && f.rolls[0] === 10 && f.rolls[1] < 10 && f.rolls[1] + knocked === 10))));

      if (isStrike) {
        strikeStreak++;
        const titles = ['STRIKE! 全中!', 'DOUBLE! 双全中!', 'TURKEY! 火鸡三连!', 'FOUR-BAGGER! 四连全中!'];
        showCallout(titles[Math.min(strikeStreak - 1, titles.length - 1)], '+10 瓶横扫!', '#dc2626', 1.75);
        ctx.audio.sfx('win', 'default');
      } else if (isSpare) {
        strikeStreak = 0;
        showCallout('SPARE! 补中!', '精准清台!', '#0ea5e9', 1.55);
        ctx.audio.sfx('score', 'default');
      } else if (knocked === 0) {
        strikeStreak = 0;
        showCallout(ball.gutter ? 'GUTTER 落沟!' : 'MISS 未中', '调整站位与弧线', '#64748b', 1.25);
        ctx.audio.sfx('error', 'wood');
      } else {
        strikeStreak = 0;
        // Detect classic split on first roll
        const standing = pins.filter((p) => !p.cleared && p.standing);
        const isSplit = rollInFrame === 0 && standing.length >= 2 && standing.every((p) => p.num !== 1) &&
          (Math.max(...standing.map((p) => p.x)) - Math.min(...standing.map((p) => p.x)) > PIN_SPACING * 1.6);
        if (isSplit) showCallout('SPLIT 分瓶!', `击倒 ${knocked} 瓶 · 挑战补中`, '#d97706', 1.4);
        else showCallout(`${knocked} 瓶倒地`, rollInFrame === 0 ? `剩余 ${10 - knocked} 瓶` : '换局重排', '#0f172a', 1.1);
      }

      // Advance frame/roll state
      let needResetPins = false;
      let gameDone = false;

      if (frameIdx < 9) {
        if (rollInFrame === 0 && knocked === 10) {
          frameIdx++;
          rollInFrame = 0;
          needResetPins = true;
        } else if (rollInFrame === 0) {
          rollInFrame = 1;
        } else {
          frameIdx++;
          rollInFrame = 0;
          needResetPins = true;
        }
      } else {
        // 10th frame rules
        if (rollInFrame === 0) {
          rollInFrame = 1;
          if (knocked === 10) needResetPins = true;
        } else if (rollInFrame === 1) {
          if (f.rolls[0] === 10) {
            rollInFrame = 2;
            if (knocked === 10) needResetPins = true;
          } else if (f.rolls[0] + knocked === 10) {
            rollInFrame = 2;
            needResetPins = true;
          } else {
            gameDone = true;
          }
        } else {
          gameDone = true;
        }
      }

      const scores = computeScores();
      ctx.reportScore(scores.live);

      if (gameDone) {
        phase = 'finished';
        ctx.reportScore(scores.official);
        ctx.reportState(scores.official >= 100 ? 'won' : 'gameover');
        if (scores.official >= 150) ctx.audio.sfx('win', 'default');
        updateHud();
        return;
      }

      phase = 'sweep';
      sweepTimer = 0.72;
      ball.active = false;
      ball._resetAfterSweep = needResetPins;
      updateHud();
    };

    const stepPhysics = (dt) => {
      // Sub-step for crisp high-speed collisions
      const subSteps = 4;
      const h = dt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        if (ball.active) {
          if (!ball.gutter) {
            // Oil pattern: front 58% low friction, backend 42% high hook grip
            const oilFactor = ball.z < 11.2 ? 0.32 : 1.55;
            ball.vx += ball.spin * oilFactor * 1.55 * h;
            ball.vz = Math.max(4.5, ball.vz - 0.16 * h);

            if (Math.abs(ball.x) > LANE_HALF_W + 0.015) {
              ball.gutter = true;
              ball.x = Math.sign(ball.x) * (LANE_HALF_W + 0.085);
              ball.vx = 0;
              ball.spin = 0;
              ctx.audio.sfx('hit', 'wood');
            }
          } else {
            ball.vx = 0;
          }

          ball.x += ball.vx * h;
          ball.z += ball.vz * h;
          ball.rotX += ball.vz * h * 6;
          ball.rotY += ball.spin * h * 8;

          // Ball-pin collisions
          if (!ball.gutter) {
            for (const p of pins) {
              if (p.cleared) continue;
              const dx = p.x - ball.x;
              const dz = p.z - ball.z;
              const d = Math.hypot(dx, dz);
              const minD = BALL_R + PIN_R;
              if (d < minD && d > 0.0001) {
                const nx = dx / d;
                const nz = dz / d;
                const overlap = minD - d;
                p.x += nx * overlap * 0.85;
                p.z += nz * overlap * 0.85;
                ball.x -= nx * overlap * 0.15;

                const rvx = p.vx - ball.vx;
                const rvz = p.vz - ball.vz;
                const vn = rvx * nx + rvz * nz;
                if (vn < 0) {
                  // Ball mass ~ 4.4x pin mass
                  const imp = -1.68 * vn;
                  p.vx += nx * imp * 0.96 + (Math.random() - 0.5) * 0.35;
                  p.vz += nz * imp * 0.96;
                  ball.vx -= nx * imp * 0.17;
                  ball.vz -= nz * imp * 0.14;
                  if (p.standing) {
                    p.standing = false;
                    p.fallDir = Math.atan2(p.vx, p.vz);
                    ctx.audio.sfx('rim', 'wood');
                    spawnSparks(p.x, p.z, '#fef3c7', 7);
                  }
                }
              }
            }
          }

          if (ball.z > LANE_LEN + 0.8) {
            ball.active = false;
            phase = 'settle';
            settleTimer = 1.05;
          }
        }

        // Pin-pin chain reaction collisions
        for (let i = 0; i < pins.length; i++) {
          const a = pins[i];
          if (a.cleared) continue;
          if (!a.standing || Math.hypot(a.vx, a.vz) > 0.05) {
            a.x += a.vx * h;
            a.z += a.vz * h;
            a.vx *= Math.pow(0.42, h);
            a.vz *= Math.pow(0.42, h);
            if (!a.standing) {
              a.fall = Math.min(1, a.fall + h * 3.8);
              a.fallAngle += (a.vx >= 0 ? 1 : -1) * h * 6.5;
            }
            // Side kickback wall bounce (messenger pins!)
            if (Math.abs(a.x) > LANE_HALF_W + 0.03 && a.z < LANE_LEN + 0.4) {
              a.x = Math.sign(a.x) * (LANE_HALF_W + 0.03);
              a.vx = -a.vx * 0.52;
            }
          }

          for (let j = i + 1; j < pins.length; j++) {
            const b = pins[j];
            if (b.cleared) continue;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const d = Math.hypot(dx, dz);
            const minD = PIN_R * 2.15;
            if (d < minD && d > 0.0001) {
              const nx = dx / d;
              const nz = dz / d;
              const overlap = minD - d;
              a.x -= nx * overlap * 0.5;
              a.z -= nz * overlap * 0.5;
              b.x += nx * overlap * 0.5;
              b.z += nz * overlap * 0.5;
              const rvx = b.vx - a.vx;
              const rvz = b.vz - a.vz;
              const vn = rvx * nx + rvz * nz;
              if (vn < 0) {
                const imp = -0.92 * vn;
                a.vx -= nx * imp;
                a.vz -= nz * imp;
                b.vx += nx * imp;
                b.vz += nz * imp;
                if (Math.abs(vn) > 0.75) {
                  if (a.standing) { a.standing = false; a.fallDir = Math.atan2(a.vx, a.vz); ctx.audio.sfx('click', 'wood'); }
                  if (b.standing) { b.standing = false; b.fallDir = Math.atan2(b.vx, b.vz); ctx.audio.sfx('click', 'wood'); }
                }
              }
            }
          }
        }
      }
    };

    // Input handlers
    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.code === 'Space' || e.key === 'Enter') advanceAction();
      if ((e.key === 'r' || e.key === 'R') && phase === 'finished') restart();
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    }, 'keyup');

    const onPointerMove = (e) => {
      if (phase !== 'aim') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const { cx, botHalfW } = getLaneMetrics();
      aim.x = clamp(((px - cx) / botHalfW) * LANE_HALF_W, -LANE_HALF_W * 0.84, LANE_HALF_W * 0.84);
    };

    const onPointerDown = () => advanceAction();

    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w; H = s.h;
    });

    // --- Mid-Century 1960s Rendering ---
    const drawStarburst = (x, y, r, color) => {
      c.save();
      c.translate(x, y);
      c.strokeStyle = color;
      c.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4);
        const len = i % 2 === 0 ? r : r * 0.55;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(len, 0);
        c.stroke();
      }
      c.fillStyle = color;
      c.beginPath();
      c.arc(0, 0, 2.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };

    const drawScoreboard = () => {
      const { boardH } = getLaneMetrics();
      // Mid-century turquoise header wall
      const wall = c.createLinearGradient(0, 0, 0, boardH + 34);
      wall.addColorStop(0, '#075985');
      wall.addColorStop(1, '#0ea5e9');
      c.fillStyle = wall;
      c.fillRect(0, 0, W, boardH + 34);

      drawStarburst(28, 22, 13, 'rgba(254, 243, 199, 0.55)');
      drawStarburst(W - 28, 22, 13, 'rgba(254, 243, 199, 0.55)');

      // Retro sign title
      c.fillStyle = '#fef3c7';
      c.font = 'bold 14px Georgia, "Noto Serif SC", serif';
      c.textAlign = 'center';
      c.fillText('★ STARLIGHT LANES · 1964 复古保龄球馆 ★', W * 0.5, 20);

      // 10-frame overhead cream scorecard
      const pad = Math.max(12, W * 0.03);
      const cardW = W - pad * 2;
      const cardY = 28;
      const cardH = boardH - 6;
      const colW = cardW / 10.4; // 10th frame slightly wider

      c.fillStyle = '#fdf6e7';
      c.strokeStyle = '#7c2d12';
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(pad, cardY, cardW, cardH, 8);
      c.fill();
      c.stroke();

      for (let f = 0; f < 10; f++) {
        const fx = pad + f * colW;
        const fw = f === 9 ? colW * 1.4 : colW;
        const active = f === frameIdx && phase !== 'finished';

        if (active) {
          c.fillStyle = 'rgba(220, 38, 38, 0.1)';
          c.fillRect(fx + 1, cardY + 1, fw - 2, cardH - 2);
        }
        // Header strip
        c.fillStyle = active ? '#dc2626' : '#0369a1';
        c.fillRect(fx, cardY, fw, 18);
        c.strokeStyle = '#92400e';
        c.lineWidth = 1;
        c.strokeRect(fx, cardY, fw, cardH);

        c.fillStyle = '#fffbeb';
        c.font = 'bold 11px monospace';
        c.textAlign = 'center';
        c.fillText(String(f + 1), fx + fw * 0.5, cardY + 13);

        // Roll mini-boxes
        const slots = f === 9 ? 3 : 2;
        const sw = fw / slots;
        const rolls = frames[f].rolls;
        for (let r = 0; r < slots; r++) {
          const sx = fx + r * sw;
          c.strokeStyle = 'rgba(146, 64, 14, 0.45)';
          c.strokeRect(sx, cardY + 18, sw, 22);
          let sym = '';
          if (r < rolls.length) {
            const v = rolls[r];
            if (f < 9) {
              if (r === 0 && v === 10) sym = 'X';
              else if (r === 1 && rolls[0] + v === 10) sym = '/';
              else sym = v === 0 ? '-' : String(v);
            } else {
              if (v === 10 && (r === 0 || (r === 1 && rolls[0] === 10) || (r === 2 && (rolls[1] === 10 || rolls[0] + rolls[1] === 10)))) sym = 'X';
              else if (r === 1 && rolls[0] < 10 && rolls[0] + v === 10) sym = '/';
              else if (r === 2 && rolls[0] === 10 && rolls[1] < 10 && rolls[1] + v === 10) sym = '/';
              else sym = v === 0 ? '-' : String(v);
            }
          }
          c.fillStyle = sym === 'X' ? '#dc2626' : (sym === '/' ? '#0284c7' : '#1e293b');
          c.font = 'bold 13px monospace';
          c.fillText(sym, sx + sw * 0.5, cardY + 34);
        }

        // Cumulative total
        if (frames[f].total !== null) {
          c.fillStyle = '#1e293b';
          c.font = 'bold 16px Georgia, serif';
          c.fillText(String(frames[f].total), fx + fw * 0.5, cardY + cardH - 12);
        }
      }
    };

    const drawLane = () => {
      const { topY, botY, topHalfW, botHalfW, cx } = getLaneMetrics();

      // Alley carpet floor
      const carpet = c.createLinearGradient(0, topY, 0, H);
      carpet.addColorStop(0, '#7f1d1d');
      carpet.addColorStop(1, '#450a0a');
      c.fillStyle = carpet;
      c.fillRect(0, topY - 4, W, H - topY + 4);

      // Pin deck masking hood (retro red & cream arch)
      c.fillStyle = '#dc2626';
      c.fillRect(cx - topHalfW - 44, topY - 26, (topHalfW + 44) * 2, 32);
      c.fillStyle = '#fef3c7';
      c.fillRect(cx - topHalfW - 44, topY - 6, (topHalfW + 44) * 2, 6);

      // Dark pit shadow behind pins
      c.fillStyle = '#111827';
      c.fillRect(cx - topHalfW - 18, topY, (topHalfW + 18) * 2, 24);

      // Left & right gutters
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(cx + side * topHalfW, topY);
        c.lineTo(cx + side * (topHalfW + 18), topY);
        c.lineTo(cx + side * (botHalfW + 34), botY + 36);
        c.lineTo(cx + side * botHalfW, botY + 36);
        c.closePath();
        c.fillStyle = '#1e293b';
        c.fill();
        c.strokeStyle = '#334155';
        c.lineWidth = 2;
        c.stroke();
      }

      // Polished maple wood lane surface
      const laneGrad = c.createLinearGradient(0, topY, 0, botY);
      laneGrad.addColorStop(0, '#c99b62');
      laneGrad.addColorStop(0.45, '#e8c593');
      laneGrad.addColorStop(1, '#f3d8ad');
      c.beginPath();
      c.moveTo(cx - topHalfW, topY);
      c.lineTo(cx + topHalfW, topY);
      c.lineTo(cx + botHalfW, botY + 36);
      c.lineTo(cx - botHalfW, botY + 36);
      c.closePath();
      c.fillStyle = laneGrad;
      c.fill();

      // Maple plank perspective lines
      c.strokeStyle = 'rgba(124, 45, 18, 0.14)';
      c.lineWidth = 1;
      for (let i = -8; i <= 8; i++) {
        const f = i / 9;
        c.beginPath();
        c.moveTo(cx + f * topHalfW, topY);
        c.lineTo(cx + f * botHalfW, botY + 36);
        c.stroke();
      }

      // Oil zone subtle sheen & foul line
      const foul = project(0, 0.5);
      c.strokeStyle = '#dc2626';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(cx - foul.halfW, foul.y);
      c.lineTo(cx + foul.halfW, foul.y);
      c.stroke();

      // 7 classic red lane guide arrows
      for (let i = -3; i <= 3; i++) {
        const mz = 4.6 + (3 - Math.abs(i)) * 0.35;
        const mx = i * 0.135;
        const pt = project(mx, mz);
        c.fillStyle = i === 0 ? '#dc2626' : '#991b1b';
        c.beginPath();
        c.moveTo(pt.x, pt.y - 9);
        c.lineTo(pt.x - 4.5, pt.y + 4);
        c.lineTo(pt.x + 4.5, pt.y + 4);
        c.closePath();
        c.fill();
      }

      // Aim trajectory preview during aim / spin / power
      if (phase === 'aim' || phase === 'spin' || phase === 'power') {
        const sp = phase === 'aim' ? 0 : aim.spin;
        c.save();
        c.strokeStyle = 'rgba(14, 165, 233, 0.72)';
        c.lineWidth = 2.5;
        c.setLineDash([6, 6]);
        c.beginPath();
        let sx = aim.x, svx = -sp * 0.36;
        for (let z = 0.4; z <= HEAD_PIN_Z; z += 0.6) {
          const p = project(sx, z);
          if (z === 0.4) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
          const oil = z < 11.2 ? 0.32 : 1.55;
          svx += sp * oil * 0.085;
          sx += svx * 0.06;
        }
        c.stroke();
        c.setLineDash([]);
        c.restore();
      }
    };

    const drawPin = (p) => {
      if (p.cleared || p.z > LANE_LEN + 0.5) return;
      const pr = project(p.x, p.z);
      const h = pr.scale * 0.38;
      const w = pr.scale * 0.125;

      c.save();
      c.translate(pr.x, pr.y);
      // Shadow
      c.fillStyle = 'rgba(15, 23, 42, 0.25)';
      c.beginPath();
      c.ellipse(0, 2, w * 0.75, w * 0.35, 0, 0, Math.PI * 2);
      c.fill();

      if (!p.standing) {
        c.rotate(clamp(p.fall * 1.45, 0, 1.5) * (Math.cos(p.fallDir) >= 0 ? 1 : -1) + Math.sin(p.fallAngle) * 0.25);
        c.globalAlpha = clamp(1 - Math.max(0, p.z - LANE_LEN) * 1.6, 0.2, 1);
      }

      // Pin bottle silhouette (ivory white)
      c.fillStyle = '#fffdf7';
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-w * 0.38, 0);
      c.quadraticCurveTo(-w * 0.68, -h * 0.36, -w * 0.24, -h * 0.72);
      c.quadraticCurveTo(-w * 0.36, -h * 0.96, 0, -h);
      c.quadraticCurveTo(w * 0.36, -h * 0.96, w * 0.24, -h * 0.72);
      c.quadraticCurveTo(w * 0.68, -h * 0.36, w * 0.38, 0);
      c.closePath();
      c.fill();
      c.stroke();

      // Dual classic red neck stripes
      c.fillStyle = '#dc2626';
      c.fillRect(-w * 0.24, -h * 0.74, w * 0.48, Math.max(2, h * 0.06));
      c.fillRect(-w * 0.26, -h * 0.64, w * 0.52, Math.max(2, h * 0.05));
      c.restore();
    };

    const drawBall = () => {
      const bx = ball.active ? ball.x : aim.x;
      const bz = ball.active ? ball.z : 0.25;
      if (bz > LANE_LEN + 0.5) return;
      const pr = project(bx, bz);
      const r = Math.max(9, pr.scale * BALL_R * 1.05);

      c.save();
      // Contact shadow
      c.fillStyle = 'rgba(15, 23, 42, 0.35)';
      c.beginPath();
      c.ellipse(pr.x, pr.y + r * 0.22, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
      c.fill();

      // Retro turquoise-swirl bowling ball
      const g = c.createRadialGradient(pr.x - r * 0.32, pr.y - r * 0.9, r * 0.12, pr.x, pr.y - r * 0.6, r);
      g.addColorStop(0, '#7dd3fc');
      g.addColorStop(0.45, '#0284c7');
      g.addColorStop(1, '#0c4a6e');
      c.fillStyle = g;
      c.beginPath();
      c.arc(pr.x, pr.y - r * 0.65, r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#082f49';
      c.lineWidth = 1.5;
      c.stroke();

      // Rotating 3 finger holes
      const holeY = Math.sin(ball.rotX) * r * 0.45;
      if (Math.cos(ball.rotX) > -0.25) {
        c.fillStyle = '#082f49';
        const hx = pr.x + Math.sin(ball.rotY) * r * 0.22;
        const hy = pr.y - r * 0.65 + holeY;
        const hr = Math.max(1.5, r * 0.11);
        for (const [ox, oy] of [[-hr * 1.5, -hr * 1.2], [hr * 1.5, -hr * 1.2], [0, hr * 1.5]]) {
          c.beginPath();
          c.arc(hx + ox, hy + oy, hr, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();
    };

    const drawMeters = () => {
      if (phase !== 'aim' && phase !== 'spin' && phase !== 'power') return;
      c.save();

      // Bottom-left Retro Spin Arc Gauge
      const gx = clamp(W * 0.14, 78, 128);
      const gy = H - 72;
      c.fillStyle = 'rgba(253, 246, 231, 0.94)';
      c.strokeStyle = '#7c2d12';
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(gx - 68, gy - 52, 136, 98, 10);
      c.fill();
      c.stroke();

      c.fillStyle = phase === 'spin' ? '#dc2626' : '#0369a1';
      c.font = 'bold 12px "Noto Serif SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('弧线旋转', gx, gy - 34);

      // Gauge arc
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(gx, gy + 16, 40, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();

      // Needle
      const ang = -Math.PI * 0.5 + aim.spin * 1.05;
      c.strokeStyle = '#dc2626';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(gx, gy + 16);
      c.lineTo(gx + Math.cos(ang) * 38, gy + 16 + Math.sin(ang) * 38);
      c.stroke();
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(gx, gy + 16, 5, 0, Math.PI * 2);
      c.fill();
      c.font = '11px sans-serif';
      c.fillStyle = '#475569';
      c.fillText('左旋    直    右旋', gx, gy + 36);

      // Bottom-right Retro Power Bar Gauge
      const px = W - clamp(W * 0.14, 78, 128);
      c.fillStyle = 'rgba(253, 246, 231, 0.94)';
      c.strokeStyle = '#7c2d12';
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(px - 52, gy - 90, 104, 136, 10);
      c.fill();
      c.stroke();

      c.fillStyle = phase === 'power' ? '#dc2626' : '#0369a1';
      c.font = 'bold 12px "Noto Serif SC", sans-serif';
      c.fillText('出手力度', px, gy - 72);

      const barX = px - 14, barY = gy - 58, barW = 28, barH = 88;
      c.fillStyle = '#e2e8f0';
      c.fillRect(barX, barY, barW, barH);
      // Sweet spot zone
      c.fillStyle = 'rgba(245, 158, 11, 0.35)';
      c.fillRect(barX, barY + barH * 0.08, barW, barH * 0.24);
      // Current power fill
      const fillH = barH * aim.power;
      const pGrad = c.createLinearGradient(0, barY + barH, 0, barY);
      pGrad.addColorStop(0, '#0ea5e9');
      pGrad.addColorStop(0.65, '#f59e0b');
      pGrad.addColorStop(1, '#dc2626');
      c.fillStyle = pGrad;
      c.fillRect(barX, barY + barH - fillH, barW, fillH);
      c.strokeStyle = '#334155';
      c.lineWidth = 1.5;
      c.strokeRect(barX, barY, barW, barH);

      c.fillStyle = '#0f172a';
      c.font = 'bold 12px monospace';
      c.fillText(`${Math.round(aim.power * 100)}%`, px, gy + 41);

      // Step hint pill at bottom center
      const hint = phase === 'aim'
        ? '← → / 鼠标定位 · 空格或点击确认站位'
        : phase === 'spin'
          ? '空格或点击 锁定弧线旋转'
          : '空格或点击 锁定力度掷球!';
      c.fillStyle = 'rgba(15, 23, 42, 0.78)';
      c.beginPath();
      c.roundRect(W * 0.5 - 148, H - 29, 296, 22, 11);
      c.fill();
      c.fillStyle = '#fef3c7';
      c.font = 'bold 12px sans-serif';
      c.fillText(hint, W * 0.5, H - 14);
      c.restore();
    };

    const drawSweeper = () => {
      if (phase !== 'sweep') return;
      const { topY, topHalfW, cx } = getLaneMetrics();
      const prog = Math.sin((1 - sweepTimer / 0.72) * Math.PI);
      const sy = topY + 4 + prog * 36;
      c.save();
      c.fillStyle = '#dc2626';
      c.fillRect(cx - topHalfW - 6, sy, (topHalfW + 6) * 2, 10);
      c.fillStyle = '#fef3c7';
      c.fillRect(cx - topHalfW - 6, sy + 7, (topHalfW + 6) * 2, 3);
      c.restore();
    };

    const drawCalloutAndEnd = () => {
      if (callout.timer > 0) {
        const a = clamp(callout.timer / 0.35, 0, 1);
        const pop = 1 + Math.max(0, (callout.timer - callout.maxTimer + 0.25) * 1.4);
        c.save();
        c.globalAlpha = a;
        c.translate(W * 0.5, H * 0.44);
        c.scale(pop, pop);
        c.fillStyle = 'rgba(253, 246, 231, 0.94)';
        c.strokeStyle = callout.color;
        c.lineWidth = 3.5;
        c.beginPath();
        c.roundRect(-146, -40, 292, 76, 12);
        c.fill();
        c.stroke();
        c.textAlign = 'center';
        c.fillStyle = callout.color;
        c.font = 'bold 26px Georgia, "Noto Serif SC", serif';
        c.fillText(callout.text, 0, -4);
        c.fillStyle = '#334155';
        c.font = 'bold 14px sans-serif';
        c.fillText(callout.sub, 0, 22);
        c.restore();
      }

      if (phase === 'finished') {
        const { official } = computeScores();
        const rank = official >= 220 ? '传奇球王 🏆' : official >= 165 ? '保龄大师 ★' : official >= 115 ? '馆内好手 🎳' : '复古新秀';
        c.save();
        c.fillStyle = 'rgba(15, 23, 42, 0.65)';
        c.fillRect(0, 0, W, H);
        const bw = Math.min(400, W - 36), bh = 216;
        const bx = (W - bw) * 0.5, by = (H - bh) * 0.52;
        c.fillStyle = '#fdf6e7';
        c.strokeStyle = '#dc2626';
        c.lineWidth = 4;
        c.beginPath();
        c.roundRect(bx, by, bw, bh, 14);
        c.fill();
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = '#0369a1';
        c.font = 'bold 15px Georgia, serif';
        c.fillText('STARLIGHT LANES · 10局终局战绩', W * 0.5, by + 36);
        c.fillStyle = '#dc2626';
        c.font = 'bold 48px Georgia, serif';
        c.fillText(`${official} 分`, W * 0.5, by + 96);
        c.fillStyle = '#1e293b';
        c.font = 'bold 18px "Noto Serif SC", sans-serif';
        c.fillText(`评级：${rank}   最高记录：${ctx.getBestScore() || official}`, W * 0.5, by + 136);
        c.fillStyle = '#0ea5e9';
        c.font = 'bold 16px sans-serif';
        c.fillText('[ 点击 / 空格 再来一局 ]', W * 0.5, by + 182);
        c.restore();
      }
    };

    const update = (dt) => {
      time += dt;
      if (callout.timer > 0) callout.timer = Math.max(0, callout.timer - dt);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      if (phase === 'aim') {
        const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (move !== 0) {
          aim.x = clamp(aim.x + move * 0.9 * dt, -LANE_HALF_W * 0.84, LANE_HALF_W * 0.84);
        }
      } else if (phase === 'spin') {
        aim.spinPhase += dt * 3.1;
        aim.spin = Math.sin(aim.spinPhase);
      } else if (phase === 'power') {
        aim.powerPhase += dt * 4.2;
        aim.power = 0.5 + 0.5 * Math.sin(aim.powerPhase - Math.PI * 0.5);
      } else if (phase === 'rolling') {
        stepPhysics(dt);
      } else if (phase === 'settle') {
        stepPhysics(dt);
        settleTimer -= dt;
        if (settleTimer <= 0) finishRoll();
      } else if (phase === 'sweep') {
        sweepTimer -= dt;
        if (sweepTimer <= 0) {
          if (ball._resetAfterSweep) {
            pins = createPinRack();
          } else {
            for (const p of pins) {
              if (!p.standing) p.cleared = true;
            }
          }
          phase = 'aim';
          updateHud();
        }
      }
    };

    const render = () => {
      drawLane();
      // Depth-sorted pins (back to front)
      const sortedPins = [...pins].sort((a, b) => b.z - a.z);
      for (const p of sortedPins) drawPin(p);
      drawSweeper();
      drawBall();
      drawScoreboard();

      for (const p of particles) {
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      drawMeters();
      drawCalloutAndEnd();
    };

    const restart = () => {
      frames = Array.from({ length: 10 }, () => ({ rolls: [], total: null }));
      frameIdx = 0;
      rollInFrame = 0;
      strikeStreak = 0;
      phase = 'aim';
      aim.x = 0;
      aim.spin = 0;
      aim.power = 0.85;
      ball.active = false;
      callout.timer = 0;
      particles = [];
      pins = createPinRack();
      ctx.reportScore(0);
      ctx.reportState('playing');
      updateHud();
    };

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    restart();
    return {
      destroy() {},
      restart,
    };
  },
};
