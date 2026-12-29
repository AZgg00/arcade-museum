// p009 (#117) - 双人霓虹气垫球 (2P Neon Air Hockey)
// Visual Style: 赛博激光冰球桌 (霓虹与幻彩)
// Palette: ['#090d1f', '#00f5d4', '#ff2a85']

export default {
  id: 'p009',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#090d1f';

    const surface = createHiDPICanvas(container);
    const { ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_UI = '"PingFang SC", "Inter", "Microsoft YaHei", sans-serif';
    const FONT_MONO = '"SF Mono", "Menlo", "Consolas", monospace';

    const BG = '#090d1f';
    const CYAN = '#00f5d4';
    const MAGENTA = '#ff2a85';
    const GOLD = '#fde047';
    const TARGET_GOALS = 7;

    // Normalized logical table dimensions (scaled cleanly into any viewport)
    const TW = 920;
    const TH = 520;
    const GOAL_HALF = 98;
    const MALLET_R = 30;
    const PUCK_R = 17;
    const MAX_PUCK_SPEED = 1120;
    const MALLET_SPEED = 560;

    // Overlay DOM
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:12; font-family:${FONT_UI};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // Keyboard state (simultaneous 2P safe against IME / CapsLock)
    const keys = {
      p1Up: false, p1Down: false, p1Left: false, p1Right: false,
      p2Up: false, p2Down: false, p2Left: false, p2Right: false,
    };

    function setKeyState(e, down) {
      const code = e.code || '';
      const k = (e.key || '').toLowerCase();
      if (code.startsWith('Arrow') || code === 'Space') e.preventDefault();

      if (code === 'KeyW' || k === 'w') keys.p1Up = down;
      if (code === 'KeyS' || k === 's') keys.p1Down = down;
      if (code === 'KeyA' || k === 'a') keys.p1Left = down;
      if (code === 'KeyD' || k === 'd') keys.p1Right = down;

      if (code === 'ArrowUp' || k === 'arrowup') keys.p2Up = down;
      if (code === 'ArrowDown' || k === 'arrowdown') keys.p2Down = down;
      if (code === 'ArrowLeft' || k === 'arrowleft') keys.p2Left = down;
      if (code === 'ArrowRight' || k === 'arrowright') keys.p2Right = down;
    }

    function clearKeys() {
      for (const k of Object.keys(keys)) keys[k] = false;
    }

    // Viewport transform for the logical rink
    function getTableTransform() {
      const topPad = 68;
      const botPad = 38;
      const sidePad = 26;
      const availW = Math.max(240, W - sidePad * 2);
      const availH = Math.max(180, H - topPad - botPad);
      const scale = Math.min(availW / TW, availH / TH);
      const ox = (W - TW * scale) * 0.5;
      const oy = topPad + (availH - TH * scale) * 0.5;
      return { ox, oy, scale };
    }

    // Game state
    let state = 'ready'; // 'ready' | 'playing' | 'goalPause' | 'gameover'
    let p1Score = 0;
    let p2Score = 0;
    let winner = 0;
    let goalPauseTimer = 0;
    let goalSimTick = 0;
    let lastScorer = 0;
    let maxPuckSpeed = 0;
    let p1Smashes = 0;
    let p2Smashes = 0;
    let hitStop = 0;
    let shake = 0;
    let wallFlash = { top: 0, bot: 0, left: 0, right: 0 };

    const p1 = { x: 140, y: TH * 0.5, vx: 0, vy: 0, r: MALLET_R, glow: 0 };
    const p2 = { x: TW - 140, y: TH * 0.5, vx: 0, vy: 0, r: MALLET_R, glow: 0 };
    const puck = { x: TW * 0.5, y: TH * 0.5, vx: 0, vy: 0, r: PUCK_R, smashTimer: 0, lastHitBy: 0 };

    let trail = [];
    let particles = [];
    let ripples = [];
    let floatTexts = [];

    function syncHud() {
      ctx.setHudInfo(`P1 ${p1Score} : ${p2Score} P2`);
      ctx.reportScore(Math.max(p1Score, p2Score));
    }

    function spawnSparks(x, y, color, count = 16, speed = 340) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.28 + Math.random() * 0.85);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: 2 + Math.random() * 3.5,
          color,
          life: 0.25 + Math.random() * 0.32,
          maxLife: 0.57,
        });
      }
    }

    function spawnRipple(x, y, color, maxR = 64) {
      ripples.push({ x, y, color, r: 8, maxR, life: 0.36, maxLife: 0.36 });
    }

    function spawnFloat(x, y, text, color, scale = 1) {
      floatTexts.push({ x, y, vy: -52, text, color, scale, life: 0.8, maxLife: 0.8 });
    }

    function resetPositions(serveTo = 0) {
      p1.x = 135;
      p1.y = TH * 0.5;
      p1.vx = 0;
      p1.vy = 0;
      p2.x = TW - 135;
      p2.y = TH * 0.5;
      p2.vx = 0;
      p2.vy = 0;

      puck.x = serveTo === 1 ? TW * 0.37 : serveTo === 2 ? TW * 0.63 : TW * 0.5;
      puck.y = TH * 0.5;
      puck.vx = 0;
      puck.vy = 0;
      puck.smashTimer = 0;
      puck.lastHitBy = 0;
      trail = [];
    }

    function startMatch() {
      p1Score = 0;
      p2Score = 0;
      winner = 0;
      lastScorer = 0;
      maxPuckSpeed = 0;
      p1Smashes = 0;
      p2Smashes = 0;
      particles = [];
      ripples = [];
      floatTexts = [];
      clearKeys();
      resetPositions(0);
      state = 'playing';
      overlay.innerHTML = '';
      overlay.style.pointerEvents = 'none';
      syncHud();
      ctx.reportState('playing');
      ctx.audio.playTone(520, 0.1, 'triangle', 0.28, 880);
    }

    function showReadyOverlay() {
      overlay.style.pointerEvents = 'auto';
      overlay.innerHTML = `
        <div style="
          background:rgba(9,13,31,0.93); border:2px solid ${CYAN}; border-radius:18px;
          padding:24px 30px; max-width:500px; width:90%; text-align:center;
          box-shadow:0 0 40px rgba(0,245,212,0.22), inset 0 0 24px rgba(255,42,133,0.12);
          color:#e2e8f0;
        ">
          <div style="font-size:12px; font-weight:800; letter-spacing:3px; color:${CYAN}; margin-bottom:8px;">
            CYBER AIR HOCKEY · 先入 ${TARGET_GOALS} 球获胜
          </div>
          <h2 style="margin:0 0 8px; font-size:28px; font-weight:900; color:#fff; text-shadow:0 0 14px rgba(0,245,212,0.5);">
            双人霓虹气垫球
          </h2>
          <p style="margin:0 0 18px; font-size:14px; color:#94a3b8; line-height:1.6;">
            全向高速滑行 + 真实动量碰撞！<br/>
            迎球冲刺触发<strong style="color:${GOLD};">激光猛击加速</strong>，轰穿对手霓虹球门！
          </p>
          <div style="display:flex; gap:12px; margin-bottom:20px;">
            <div style="flex:1; background:rgba(0,245,212,0.08); border:1.5px solid ${CYAN}; border-radius:12px; padding:10px;">
              <div style="font-weight:900; color:${CYAN}; font-size:14px; margin-bottom:6px;">青锋 P1 (左侧)</div>
              <div style="font-family:${FONT_MONO}; font-size:13px; color:#f8fafc; font-weight:700;">W A S D 移动</div>
            </div>
            <div style="flex:1; background:rgba(255,42,133,0.08); border:1.5px solid ${MAGENTA}; border-radius:12px; padding:10px;">
              <div style="font-weight:900; color:${MAGENTA}; font-size:14px; margin-bottom:6px;">绯影 P2 (右侧)</div>
              <div style="font-family:${FONT_MONO}; font-size:13px; color:#f8fafc; font-weight:700;">I J K L 移动</div>
            </div>
          </div>
          <button id="p009-start" style="
            background:linear-gradient(90deg, ${CYAN}, #38bdf8); color:#090d1f; border:none;
            border-radius:12px; padding:12px 34px; font-size:16px; font-weight:900;
            cursor:pointer; box-shadow:0 0 22px rgba(0,245,212,0.45); letter-spacing:1px;
          ">启动激光球桌</button>
        </div>
      `;
      const btn = overlay.querySelector('#p009-start');
      if (btn) btn.addEventListener('click', startMatch);
    }

    function showVictoryOverlay() {
      const isP1 = winner === 1;
      const winCol = isP1 ? CYAN : MAGENTA;
      const winName = isP1 ? '青锋 P1 完胜！' : '绯影 P2 完胜！';
      const topKmh = Math.round(maxPuckSpeed * 0.16);
      overlay.style.pointerEvents = 'auto';
      overlay.innerHTML = `
        <div style="
          background:rgba(9,13,31,0.95); border:3px solid ${winCol}; border-radius:20px;
          padding:24px 30px; max-width:460px; width:90%; text-align:center;
          box-shadow:0 0 50px ${isP1 ? 'rgba(0,245,212,0.35)' : 'rgba(255,42,133,0.35)'};
          color:#f8fafc;
        ">
          <div style="font-size:12px; font-weight:800; letter-spacing:3px; color:${winCol}; margin-bottom:6px;">
            NEON ARENA CHAMPION
          </div>
          <h2 style="margin:0 0 8px; font-size:32px; font-weight:900; color:${winCol};">${winName}</h2>
          <div style="font-size:32px; font-weight:900; font-family:${FONT_MONO}; margin-bottom:14px;">
            <span style="color:${CYAN};">${p1Score}</span>
            <span style="color:#475569; margin:0 12px;">:</span>
            <span style="color:${MAGENTA};">${p2Score}</span>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; margin-bottom:20px; font-size:12px; color:#cbd5e1;">
            <div style="background:rgba(255,255,255,0.06); border-radius:10px; padding:8px;">
              <div style="color:#94a3b8;">最高球速</div>
              <div style="font-size:16px; font-weight:900; color:${GOLD}; margin-top:2px;">${topKmh} km/h</div>
            </div>
            <div style="background:rgba(0,245,212,0.08); border-radius:10px; padding:8px;">
              <div style="color:#94a3b8;">P1 猛击</div>
              <div style="font-size:16px; font-weight:900; color:${CYAN}; margin-top:2px;">${p1Smashes} 次</div>
            </div>
            <div style="background:rgba(255,42,133,0.08); border-radius:10px; padding:8px;">
              <div style="color:#94a3b8;">P2 猛击</div>
              <div style="font-size:16px; font-weight:900; color:${MAGENTA}; margin-top:2px;">${p2Smashes} 次</div>
            </div>
          </div>
          <button id="p009-rematch" style="
            background:${winCol}; color:#090d1f; border:none; border-radius:12px;
            padding:12px 32px; font-size:16px; font-weight:900; cursor:pointer;
            box-shadow:0 0 24px ${isP1 ? 'rgba(0,245,212,0.45)' : 'rgba(255,42,133,0.45)'};
          ">再来一局 (Rematch)</button>
        </div>
      `;
      const btn = overlay.querySelector('#p009-rematch');
      if (btn) btn.addEventListener('click', startMatch);
    }

    function scoreGoal(scorer) {
      lastScorer = scorer;
      goalSimTick = ctx.getSimTick ? ctx.getSimTick() : 0;
      if (scorer === 1) p1Score += 1;
      else p2Score += 1;
      syncHud();

      const gx = scorer === 1 ? TW - 6 : 6;
      const col = scorer === 1 ? CYAN : MAGENTA;
      spawnSparks(gx, puck.y, col, 48, 520);
      spawnSparks(gx, puck.y, GOLD, 22, 420);
      spawnRipple(gx, puck.y, col, 180);
      shake = 16;
      if (ctx.onTickConfirmed) {
        ctx.onTickConfirmed(goalSimTick, () => {
          ctx.audio.sfx('explosion');
          ctx.audio.sfx('score');
        });
      } else {
        ctx.audio.sfx('explosion');
        ctx.audio.sfx('score');
      }

      if (p1Score >= TARGET_GOALS || p2Score >= TARGET_GOALS) {
        winner = p1Score >= TARGET_GOALS ? 1 : 2;
        state = 'gameover';
        ctx.audio.sfx('win');
        ctx.reportState('won');
        showVictoryOverlay();
      } else {
        state = 'goalPause';
        goalPauseTimer = 1.25;
      }
    }

    function collideMalletPuck(mallet, playerId) {
      const dx = puck.x - mallet.x;
      const dy = puck.y - mallet.y;
      const minD = mallet.r + puck.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD) return;

      const d = Math.sqrt(d2) || 0.001;
      const nx = dx / d;
      const ny = dy / d;

      // Resolve penetration cleanly
      const overlap = minD - d + 0.6;
      puck.x += nx * overlap;
      puck.y += ny * overlap;

      // Relative velocity along normal
      const rvx = puck.vx - mallet.vx;
      const rvy = puck.vy - mallet.vy;
      const velAlongNormal = rvx * nx + rvy * ny;

      if (velAlongNormal < 0) {
        const restitution = 0.96;
        const j = -(1 + restitution) * velAlongNormal;
        puck.vx += j * nx;
        puck.vy += j * ny;
      }

      // Direct mallet momentum transfer for punchy strikes
      const malletApproach = mallet.vx * nx + mallet.vy * ny;
      if (malletApproach > 30) {
        puck.vx += mallet.vx * 0.42 + nx * malletApproach * 0.38;
        puck.vy += mallet.vy * 0.42 + ny * malletApproach * 0.38;
      } else {
        // Ensure puck always clears the mallet with crisp bounce
        const minOut = 180;
        const curOut = puck.vx * nx + puck.vy * ny;
        if (curOut < minOut) {
          puck.vx += (minOut - curOut) * nx;
          puck.vy += (minOut - curOut) * ny;
        }
      }

      // Clamp max puck speed
      const sp = Math.hypot(puck.vx, puck.vy);
      if (sp > MAX_PUCK_SPEED) {
        const k = MAX_PUCK_SPEED / sp;
        puck.vx *= k;
        puck.vy *= k;
      }

      const finalSp = Math.hypot(puck.vx, puck.vy);
      if (finalSp > maxPuckSpeed) maxPuckSpeed = finalSp;
      puck.lastHitBy = playerId;
      mallet.glow = 1.0;

      const col = playerId === 1 ? CYAN : MAGENTA;
      const hitX = mallet.x + nx * mallet.r;
      const hitY = mallet.y + ny * mallet.r;

      if (malletApproach > 260 && finalSp > 680) {
        // LASER SMASH!
        puck.smashTimer = 0.55;
        if (playerId === 1) p1Smashes += 1;
        else p2Smashes += 1;
        hitStop = 0.024;
        shake = 9;
        spawnSparks(hitX, hitY, GOLD, 18, 420);
        spawnSparks(hitX, hitY, col, 14, 340);
        spawnRipple(hitX, hitY, GOLD, 88);
        spawnFloat(hitX, hitY - 22, '⚡ SMASH!', GOLD, 1.15);
        ctx.audio.sfx('laser');
        ctx.audio.playTone(760, 0.09, 'triangle', 0.32, 340);
      } else {
        shake = Math.max(shake, clamp(finalSp / 220, 1.5, 4.5));
        spawnSparks(hitX, hitY, col, 10, 240);
        spawnRipple(hitX, hitY, col, 48);
        ctx.audio.playTone(420 + clamp(finalSp * 0.4, 0, 420), 0.06, 'triangle', 0.28, 220);
      }
    }

    function stepPhysics(dt) {
      const subSteps = 4;
      const sdt = dt / subSteps;

      // Compute desired mallet velocities
      let dx1 = (keys.p1Right ? 1 : 0) - (keys.p1Left ? 1 : 0);
      let dy1 = (keys.p1Down ? 1 : 0) - (keys.p1Up ? 1 : 0);
      if (dx1 && dy1) { dx1 *= 0.7071; dy1 *= 0.7071; }

      let dx2 = (keys.p2Right ? 1 : 0) - (keys.p2Left ? 1 : 0);
      let dy2 = (keys.p2Down ? 1 : 0) - (keys.p2Up ? 1 : 0);
      if (dx2 && dy2) { dx2 *= 0.7071; dy2 *= 0.7071; }

      const targetVx1 = dx1 * MALLET_SPEED;
      const targetVy1 = dy1 * MALLET_SPEED;
      const targetVx2 = dx2 * MALLET_SPEED;
      const targetVy2 = dy2 * MALLET_SPEED;

      const accel = 1 - Math.exp(-22 * dt);
      p1.vx = lerp(p1.vx, targetVx1, accel);
      p1.vy = lerp(p1.vy, targetVy1, accel);
      p2.vx = lerp(p2.vx, targetVx2, accel);
      p2.vy = lerp(p2.vy, targetVy2, accel);

      const goalTop = TH * 0.5 - GOAL_HALF;
      const goalBot = TH * 0.5 + GOAL_HALF;

      for (let s = 0; s < subSteps; s++) {
        // Move mallets & clamp to their halves
        const prevX1 = p1.x;
        const prevY1 = p1.y;
        p1.x = clamp(p1.x + p1.vx * sdt, MALLET_R + 8, TW * 0.5 - MALLET_R - 4);
        p1.y = clamp(p1.y + p1.vy * sdt, MALLET_R + 8, TH - MALLET_R - 8);
        p1.vx = (p1.x - prevX1) / sdt;
        p1.vy = (p1.y - prevY1) / sdt;

        const prevX2 = p2.x;
        const prevY2 = p2.y;
        p2.x = clamp(p2.x + p2.vx * sdt, TW * 0.5 + MALLET_R + 4, TW - MALLET_R - 8);
        p2.y = clamp(p2.y + p2.vy * sdt, MALLET_R + 8, TH - MALLET_R - 8);
        p2.vx = (p2.x - prevX2) / sdt;
        p2.vy = (p2.y - prevY2) / sdt;

        // Move puck with crisp air-cushion glide
        puck.x += puck.vx * sdt;
        puck.y += puck.vy * sdt;
        const drag = Math.exp(-0.24 * sdt);
        puck.vx *= drag;
        puck.vy *= drag;

        // Top & Bottom wall bounces
        if (puck.y - PUCK_R < 4) {
          puck.y = 4 + PUCK_R;
          puck.vy = Math.abs(puck.vy) * 0.96;
          wallFlash.top = 1;
          spawnSparks(puck.x, 4, '#94a3b8', 6, 160);
          ctx.audio.sfx('rim');
        } else if (puck.y + PUCK_R > TH - 4) {
          puck.y = TH - 4 - PUCK_R;
          puck.vy = -Math.abs(puck.vy) * 0.96;
          wallFlash.bot = 1;
          spawnSparks(puck.x, TH - 4, '#94a3b8', 6, 160);
          ctx.audio.sfx('rim');
        }

        // Left & Right wall vs Goal mouth
        const inGoalY = puck.y > goalTop + PUCK_R * 0.35 && puck.y < goalBot - PUCK_R * 0.35;
        if (puck.x - PUCK_R < 4) {
          if (inGoalY) {
            if (puck.x < -PUCK_R * 0.5) {
              scoreGoal(2);
              return;
            }
          } else {
            puck.x = 4 + PUCK_R;
            puck.vx = Math.abs(puck.vx) * 0.96;
            wallFlash.left = 1;
            spawnSparks(4, puck.y, CYAN, 8, 190);
            ctx.audio.sfx('rim');
          }
        } else if (puck.x + PUCK_R > TW - 4) {
          if (inGoalY) {
            if (puck.x > TW + PUCK_R * 0.5) {
              scoreGoal(1);
              return;
            }
          } else {
            puck.x = TW - 4 - PUCK_R;
            puck.vx = -Math.abs(puck.vx) * 0.96;
            wallFlash.right = 1;
            spawnSparks(TW - 4, puck.y, MAGENTA, 8, 190);
            ctx.audio.sfx('rim');
          }
        }

        // Collide puck with both mallets
        collideMalletPuck(p1, 1);
        collideMalletPuck(p2, 2);
      }

      // Gentle corner-unstuck nudge if puck nearly stops in a corner
      const sp = Math.hypot(puck.vx, puck.vy);
      if (sp < 25) {
        const nearX = puck.x < 48 || puck.x > TW - 48;
        const nearY = puck.y < 48 || puck.y > TH - 48;
        if (nearX && nearY) {
          puck.vx += (TW * 0.5 - puck.x) * 0.7 * dt;
          puck.vy += (TH * 0.5 - puck.y) * 0.7 * dt;
        }
      }
    }

    // Input handlers
    ctx.onKey((e) => {
      const code = e.code || '';
      const k = (e.key || '').toLowerCase();
      setKeyState(e, true);
      if (e.repeat) return;
      if (state === 'ready' && (code === 'Space' || code === 'KeyF' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyO')) {
        e.preventDefault();
        startMatch();
      } else if (state === 'gameover' && (code === 'Space' || code === 'KeyF' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyO' || k === 'r')) {
        e.preventDefault();
        startMatch();
      }
    }, 'keydown');

    ctx.onKey((e) => setKeyState(e, false), 'keyup');

    const onBlur = () => clearKeys();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // --- Render Helpers ---
    function drawRoundRect(x, y, w, h, r) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }

    function drawBackground() {
      const grad = g.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
      grad.addColorStop(0, '#121a3a');
      grad.addColorStop(1, '#060814');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
    }

    function drawTopHud() {
      // Compact cyber scoreboard bar
      const bw = clamp(W * 0.54, 300, 480);
      const bh = 46;
      const bx = (W - bw) * 0.5;
      const by = 10;

      g.save();
      drawRoundRect(bx, by, bw, bh, 12);
      g.fillStyle = 'rgba(11, 17, 38, 0.92)';
      g.fill();
      g.lineWidth = 1.8;
      g.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      g.stroke();

      // P1 label & key hint
      g.font = `900 14px ${FONT_UI}`;
      g.fillStyle = CYAN;
      g.textAlign = 'left';
      g.fillText('P1 青锋', bx + 16, by + 21);
      g.font = `700 10px ${FONT_MONO}`;
      g.fillStyle = 'rgba(0, 245, 212, 0.72)';
      g.fillText('WASD', bx + 16, by + 36);

      // P2 label & key hint
      g.font = `900 14px ${FONT_UI}`;
      g.fillStyle = MAGENTA;
      g.textAlign = 'right';
      g.fillText('绯影 P2', bx + bw - 16, by + 21);
      g.font = `700 10px ${FONT_MONO}`;
      g.fillStyle = 'rgba(255, 42, 133, 0.78)';
      g.fillText('IJKL', bx + bw - 16, by + 36);

      // Glowing score digits
      g.font = `900 28px ${FONT_MONO}`;
      g.textAlign = 'right';
      g.fillStyle = CYAN;
      g.shadowColor = CYAN;
      g.shadowBlur = 10;
      g.fillText(String(p1Score), W * 0.5 - 24, by + 33);

      g.shadowBlur = 0;
      g.textAlign = 'center';
      g.font = `800 18px ${FONT_MONO}`;
      g.fillStyle = '#64748b';
      g.fillText(':', W * 0.5, by + 31);

      g.font = `900 28px ${FONT_MONO}`;
      g.textAlign = 'left';
      g.fillStyle = MAGENTA;
      g.shadowColor = MAGENTA;
      g.shadowBlur = 10;
      g.fillText(String(p2Score), W * 0.5 + 24, by + 33);
      g.shadowBlur = 0;

      // Target goal indicator on bottom bar
      g.font = `700 11px ${FONT_UI}`;
      g.fillStyle = 'rgba(148, 163, 184, 0.72)';
      g.textAlign = 'center';
      g.fillText(`先攻入 ${TARGET_GOALS} 球获胜  ·  迎球快撞触发激光猛击`, W * 0.5, H - 12);
      g.restore();
    }

    function drawTable(t) {
      const goalTop = TH * 0.5 - GOAL_HALF;
      const goalBot = TH * 0.5 + GOAL_HALF;

      // Outer chassis shadow & bevel
      drawRoundRect(-12, -12, TW + 24, TH + 24, 26);
      g.fillStyle = '#070b1a';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      g.stroke();

      // Rink ice surface
      const iceGrad = g.createLinearGradient(0, 0, TW, 0);
      iceGrad.addColorStop(0, '#0a192e');
      iceGrad.addColorStop(0.5, '#0b1026');
      iceGrad.addColorStop(1, '#1d0d27');
      drawRoundRect(0, 0, TW, TH, 18);
      g.fillStyle = iceGrad;
      g.fill();

      // Subtle air-cushion micro-perforation dot matrix
      g.fillStyle = 'rgba(148, 163, 184, 0.11)';
      for (let x = 36; x < TW - 24; x += 34) {
        for (let y = 32; y < TH - 20; y += 34) {
          g.fillRect(x, y, 2, 2);
        }
      }

      // Center dividing laser line & faceoff ring
      g.save();
      g.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      g.lineWidth = 2.5;
      g.setLineDash([10, 8]);
      g.beginPath();
      g.moveTo(TW * 0.5, 6);
      g.lineTo(TW * 0.5, TH - 6);
      g.stroke();
      g.setLineDash([]);

      // Faceoff circles
      g.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(TW * 0.5, TH * 0.5, 76, 0, Math.PI * 2);
      g.stroke();

      g.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      g.beginPath();
      g.arc(TW * 0.5, TH * 0.5, 16, 0, Math.PI * 2);
      g.stroke();

      // Goal creases (Left Cyan, Right Magenta)
      g.strokeStyle = 'rgba(0, 245, 212, 0.32)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(0, TH * 0.5, GOAL_HALF + 16, -Math.PI * 0.5, Math.PI * 0.5);
      g.stroke();

      g.strokeStyle = 'rgba(255, 42, 133, 0.32)';
      g.beginPath();
      g.arc(TW, TH * 0.5, GOAL_HALF + 16, Math.PI * 0.5, Math.PI * 1.5);
      g.stroke();

      // Glowing neon side walls (split by goal mouths)
      const drawWallSeg = (x1, y1, x2, y2, color, flash) => {
        g.save();
        g.strokeStyle = flash > 0.05 ? '#ffffff' : color;
        g.shadowColor = color;
        g.shadowBlur = 12 + flash * 16;
        g.lineWidth = 5 + flash * 2;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.stroke();
        g.restore();
      };

      // Top walls
      drawWallSeg(16, 2, TW * 0.5 - 4, 2, CYAN, wallFlash.top);
      drawWallSeg(TW * 0.5 + 4, 2, TW - 16, 2, MAGENTA, wallFlash.top);
      // Bottom walls
      drawWallSeg(16, TH - 2, TW * 0.5 - 4, TH - 2, CYAN, wallFlash.bot);
      drawWallSeg(TW * 0.5 + 4, TH - 2, TW - 16, TH - 2, MAGENTA, wallFlash.bot);
      // Left goal posts & segments
      drawWallSeg(2, 16, 2, goalTop, CYAN, wallFlash.left);
      drawWallSeg(2, goalBot, 2, TH - 16, CYAN, wallFlash.left);
      // Right goal posts & segments
      drawWallSeg(TW - 2, 16, TW - 2, goalTop, MAGENTA, wallFlash.right);
      drawWallSeg(TW - 2, goalBot, TW - 2, TH - 16, MAGENTA, wallFlash.right);

      // Pulsing laser goal mouth energy bars
      const pulse = 0.45 + 0.35 * Math.sin(t * 7);
      g.fillStyle = `rgba(0, 245, 212, ${pulse * 0.25})`;
      g.fillRect(-10, goalTop, 12, GOAL_HALF * 2);
      g.fillStyle = `rgba(255, 42, 133, ${pulse * 0.25})`;
      g.fillRect(TW - 2, goalTop, 12, GOAL_HALF * 2);

      // Goal post nodes
      for (const [px, py, c] of [
        [2, goalTop, CYAN], [2, goalBot, CYAN],
        [TW - 2, goalTop, MAGENTA], [TW - 2, goalBot, MAGENTA],
      ]) {
        g.fillStyle = '#ffffff';
        g.shadowColor = c;
        g.shadowBlur = 14;
        g.beginPath();
        g.arc(px, py, 6, 0, Math.PI * 2);
        g.fill();
      }
      g.shadowBlur = 0;
      g.restore();
    }

    function drawMallet(m, color, label) {
      const kPre = label === 'P1' ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', m.x, 7.2, 190) : m.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', m.y, 7.2, 190) : m.y;
      g.save();
      g.translate(vx, vy);

      // Outer neon ring glow
      g.shadowColor = color;
      g.shadowBlur = 18 + m.glow * 16;
      g.fillStyle = '#0c132b';
      g.beginPath();
      g.arc(0, 0, m.r, 0, Math.PI * 2);
      g.fill();

      g.lineWidth = 5;
      g.strokeStyle = color;
      g.stroke();
      g.shadowBlur = 0;

      // Inner metallic bezel
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(255,255,255,0.65)';
      g.beginPath();
      g.arc(0, 0, m.r * 0.66, 0, Math.PI * 2);
      g.stroke();

      // Center handle knob
      const knobGrad = g.createRadialGradient(-3, -3, 2, 0, 0, m.r * 0.42);
      knobGrad.addColorStop(0, '#ffffff');
      knobGrad.addColorStop(0.55, color);
      knobGrad.addColorStop(1, '#0f172a');
      g.fillStyle = knobGrad;
      g.beginPath();
      g.arc(0, 0, m.r * 0.42, 0, Math.PI * 2);
      g.fill();

      // Tiny player badge
      g.font = `900 10px ${FONT_MONO}`;
      g.fillStyle = '#090d1f';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, 0, 0.5);
      g.restore();
    }

    function drawPuck() {
      const sp = Math.hypot(puck.vx, puck.vy);
      const isSmash = puck.smashTimer > 0 || sp > 720;
      const coreCol = isSmash ? GOLD : puck.lastHitBy === 1 ? CYAN : puck.lastHitBy === 2 ? MAGENTA : '#f8fafc';

      // Motion trail
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        const frac = (i + 1) / trail.length;
        g.save();
        g.globalAlpha = frac * (isSmash ? 0.55 : 0.34);
        g.fillStyle = isSmash ? GOLD : coreCol;
        g.beginPath();
        g.arc(pt.x, pt.y, PUCK_R * (0.35 + frac * 0.62), 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Main illuminated puck
      const px = ctx.smoothNet ? ctx.smoothNet('puck_x', puck.x, 14, 220) : puck.x;
      const py = ctx.smoothNet ? ctx.smoothNet('puck_y', puck.y, 14, 220) : puck.y;
      g.save();
      g.translate(px, py);
      g.shadowColor = coreCol;
      g.shadowBlur = isSmash ? 26 : 16;
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.arc(0, 0, PUCK_R, 0, Math.PI * 2);
      g.fill();

      g.lineWidth = 4;
      g.strokeStyle = coreCol;
      g.stroke();
      g.shadowBlur = 0;

      // Center core dot
      g.fillStyle = coreCol;
      g.beginPath();
      g.arc(0, 0, PUCK_R * 0.38, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Main loop
    ctx.raf((dt, t) => {
      if (hitStop > 0) {
        hitStop -= dt;
      } else if (state === 'playing') {
        stepPhysics(dt);
        puck.smashTimer = Math.max(0, puck.smashTimer - dt);
        trail.push({ x: puck.x, y: puck.y });
        if (trail.length > 14) trail.shift();
      } else if (state === 'goalPause') {
        goalPauseTimer -= dt;
        if (goalPauseTimer <= 0) {
          resetPositions(lastScorer === 1 ? 2 : 1);
          state = 'playing';
          ctx.audio.playTone(620, 0.09, 'triangle', 0.24);
        }
      }

      // Decay visual timers
      p1.glow = Math.max(0, p1.glow - dt * 3.5);
      p2.glow = Math.max(0, p2.glow - dt * 3.5);
      wallFlash.top = Math.max(0, wallFlash.top - dt * 4);
      wallFlash.bot = Math.max(0, wallFlash.bot - dt * 4);
      wallFlash.left = Math.max(0, wallFlash.left - dt * 4);
      wallFlash.right = Math.max(0, wallFlash.right - dt * 4);
      shake = Math.max(0, shake - dt * 36);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-4.5 * dt);
        p.vy *= Math.exp(-4.5 * dt);
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.life -= dt;
        r.r = lerp(r.maxR, 8, clamp(r.life / r.maxLife, 0, 1));
        if (r.life <= 0) ripples.splice(i, 1);
      }

      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const f = floatTexts[i];
        f.y += f.vy * dt;
        f.life -= dt;
        if (f.life <= 0) floatTexts.splice(i, 1);
      }

      // --- Render ---
      drawBackground();
      drawTopHud();

      const { ox, oy, scale } = getTableTransform();
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      g.translate(ox, oy);
      g.scale(scale, scale);

      drawTable(t);

      // Floor ripples
      for (const r of ripples) {
        g.save();
        g.globalAlpha = clamp(r.life / r.maxLife, 0, 1) * 0.7;
        g.strokeStyle = r.color;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      drawMallet(p1, CYAN, 'P1');
      drawMallet(p2, MAGENTA, 'P2');
      if (state !== 'goalPause') drawPuck();

      // Particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.shadowColor = p.color;
        g.shadowBlur = 8;
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Floating callouts
      for (const f of floatTexts) {
        g.save();
        g.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        g.font = `900 ${Math.round(20 * f.scale)}px ${FONT_UI}`;
        g.textAlign = 'center';
        g.fillStyle = f.color;
        g.shadowColor = f.color;
        g.shadowBlur = 12;
        g.fillText(f.text, f.x, f.y);
        g.restore();
      }

      // Goal announcement banner inside table (anti-phantom-hit gated)
      if (state === 'goalPause' && !(ctx.isTickUnconfirmed && ctx.isTickUnconfirmed(goalSimTick, 2))) {
        const isP1 = lastScorer === 1;
        const col = isP1 ? CYAN : MAGENTA;
        drawRoundRect(TW * 0.5 - 165, TH * 0.5 - 46, 330, 92, 16);
        g.fillStyle = 'rgba(9, 13, 31, 0.92)';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = col;
        g.stroke();

        g.font = `900 32px ${FONT_UI}`;
        g.fillStyle = col;
        g.textAlign = 'center';
        g.fillText(isP1 ? 'GOAL! 青锋 P1 得分' : 'GOAL! 绯影 P2 得分', TW * 0.5, TH * 0.5 + 4);
        g.font = `700 14px ${FONT_MONO}`;
        g.fillStyle = '#cbd5e1';
        g.fillText(`SCORE  ${p1Score} : ${p2Score}`, TW * 0.5, TH * 0.5 + 31);
      }

      g.restore();
    });

    syncHud();
    showReadyOverlay();

    return {
      destroy() {},
      restart() {
        startMatch();
      },
    };
  },
};
