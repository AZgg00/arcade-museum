// g092 - 全息旋球乒乓 (Holographic Spin Pong)
// Visual Style: 激光全息桌面 (霓虹与幻彩) | Palette: ['#090d1f', '#00f5d4', '#ff2a85']

export default {
  id: 'g092',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#090d1f';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const TABLE_W = 960;
    const TABLE_H = 560;
    const WIN_SCORE = 7;

    const DIFFS = [
      { name: '全息新秀', aiSpeed: 370, aiErr: 24, aiSpin: 0.45 },
      { name: '霓虹大师', aiSpeed: 495, aiErr: 11, aiSpin: 0.85 },
      { name: '量子终结者', aiSpeed: 620, aiErr: 4, aiSpin: 1.25 },
    ];
    const POWER_TYPES = [
      { id: 'turbo', label: '极速', icon: '⚡', color: '#facc15' },
      { id: 'curve', label: '飓风旋', icon: '🌀', color: '#a855f7' },
      { id: 'wide', label: '扩拍', icon: '🛡', color: '#00f5d4' },
      { id: 'double', label: '双倍分', icon: '✦', color: '#ff2a85' },
    ];

    let diffIdx = 1;
    let state = 'ready'; // 'ready' | 'playing' | 'won' | 'gameover'
    let pScore = 0;
    let aiScore = 0;
    let rally = 0;
    let maxRally = 0;
    let serveTimer = 0;
    let serveDir = 1;
    let powerTimer = 3.2;
    let doublePoint = false;
    let shake = 0;
    let borderFlash = { color: '#00f5d4', alpha: 0 };

    const keys = new Set();
    let pointerY = null;

    const leftPad = { x: 46, y: TABLE_H / 2, h: 98, baseH: 98, vy: 0, wideTimer: 0, flash: 0 };
    const rightPad = { x: TABLE_W - 46, y: TABLE_H / 2, h: 98, baseH: 98, vy: 0, wideTimer: 0, flash: 0, targetErr: 0 };
    const puck = {
      x: TABLE_W / 2, y: TABLE_H / 2, r: 11,
      vx: 0, vy: 0, spin: 0, angle: 0, lastHit: 1,
    };

    let trail = [];
    let particles = [];
    let powerups = [];
    let rings = [];
    let floaters = [];

    // Screen <-> Table coordinate mapping
    function getViewport() {
      const scale = Math.min((W - 24) / TABLE_W, (H - 24) / TABLE_H);
      const ox = (W - TABLE_W * scale) * 0.5;
      const oy = (H - TABLE_H * scale) * 0.5;
      return { scale, ox, oy };
    }

    // Overlay DOM
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      z-index:10; pointer-events:none; font-family:"SF Pro Display", "PingFang SC", system-ui, sans-serif;
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    function calcMatchScore(won) {
      return pScore * 120 + maxRally * 25 + (won ? 300 : 0);
    }

    function showOverlay(mode) {
      overlay.innerHTML = '';
      if (mode === 'playing') {
        overlay.style.pointerEvents = 'none';
        return;
      }
      overlay.style.pointerEvents = 'auto';
      const best = ctx.getBestScore() || 0;
      const diffBtns = DIFFS.map((d, i) => `
        <button data-diff="${i}" style="
          padding:6px 12px; border-radius:999px; cursor:pointer; font-size:12px; font-weight:700;
          border:1.5px solid ${i === diffIdx ? '#00f5d4' : 'rgba(255,255,255,0.22)'};
          background:${i === diffIdx ? 'rgba(0,245,212,0.18)' : 'rgba(255,255,255,0.05)'};
          color:${i === diffIdx ? '#00f5d4' : '#cbd5e1'};
        ">${d.name}</button>
      `).join('');

      const card = document.createElement('div');
      card.style.cssText = `
        background:rgba(9, 13, 31, 0.92); border:1.5px solid #00f5d4; border-radius:16px;
        padding:26px 30px; text-align:center; color:#e2e8f0; max-width:450px; width:90%;
        box-shadow:0 0 36px rgba(0,245,212,0.22), inset 0 0 24px rgba(255,42,133,0.08);
      `;

      if (mode === 'ready') {
        card.innerHTML = `
          <div style="font-size:11px;letter-spacing:3px;color:#ff2a85;font-weight:800;margin-bottom:6px;">HOLOGRAPHIC MAGNUS ARENA</div>
          <h2 style="margin:0 0 8px;font-size:30px;letter-spacing:4px;color:#00f5d4;text-shadow:0 0 14px rgba(0,245,212,0.5);">全息旋球乒乓</h2>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.75;color:#cbd5e1;">
            <b>鼠标滑动</b> 或 <b>W/S · 上下键</b> 移拍，触球瞬间<b>高速挥拍</b>即可拉出弧线香蕉球！<br/>
            击中场中全息能量球可抢夺<span style="color:#facc15;">极速</span>、<span style="color:#c084fc;">飓风旋</span>、<span style="color:#00f5d4;">扩拍</span>与<span style="color:#ff2a85;">双倍分</span>，先得 <b>${WIN_SCORE}</b> 分获胜。
          </p>
          <div style="display:flex;gap:8px;justify-content:center;margin-bottom:16px;">${diffBtns}</div>
          ${best > 0 ? `<div style="font-size:12px;color:#00f5d4;margin-bottom:14px;">最高战绩积分：${best}</div>` : ''}
          <button id="g092-start" style="background:linear-gradient(90deg,#00f5d4,#0ea5e9);color:#06101f;border:none;border-radius:999px;padding:10px 32px;font-size:16px;font-weight:900;letter-spacing:3px;cursor:pointer;box-shadow:0 0 18px rgba(0,245,212,0.45);">开启对决</button>
        `;
      } else {
        const won = mode === 'won';
        const mScore = calcMatchScore(won);
        card.innerHTML = `
          <div style="font-size:11px;letter-spacing:3px;color:${won ? '#00f5d4' : '#ff2a85'};font-weight:800;margin-bottom:6px;">${won ? 'VICTORY · 全息制霸' : 'DEFEAT · 赛点惜败'}</div>
          <h2 style="margin:0 0 6px;font-size:36px;font-family:monospace;color:#f8fafc;">${pScore} : ${aiScore}</h2>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.8;color:#cbd5e1;">
            最长回合：<b>${maxRally}</b> 拍 &nbsp;|&nbsp; 本场积分：<b>${mScore}</b><br/>
            历史最高：<b>${Math.max(best, mScore)}</b>
          </p>
          <div style="display:flex;gap:8px;justify-content:center;margin-bottom:16px;">${diffBtns}</div>
          <button id="g092-start" style="background:linear-gradient(90deg,#ff2a85,#a855f7);color:#fff;border:none;border-radius:999px;padding:10px 30px;font-size:15px;font-weight:800;letter-spacing:3px;cursor:pointer;box-shadow:0 0 18px rgba(255,42,133,0.4);">再来一局</button>
        `;
      }
      overlay.appendChild(card);
      card.querySelectorAll('[data-diff]').forEach((b) => {
        b.onclick = () => {
          diffIdx = Number(b.dataset.diff);
          ctx.audio.sfx('click', 'retro');
          showOverlay(mode);
        };
      });
      card.querySelector('#g092-start').onclick = () => startMatch();
    }

    function spawnSparks(x, y, color, count = 14, speed = 260) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 40 + Math.random() * speed;
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.28, maxLife: 0.6, color, r: 1.8 + Math.random() * 2.5 });
      }
    }

    function addRing(x, y, color, maxR = 64) {
      rings.push({ x, y, r: 8, maxR, color, alpha: 0.9 });
    }

    function addFloater(x, y, text, color) {
      floaters.push({ x, y, text, color, life: 1.0 });
    }

    function resetServe(dir) {
      serveDir = dir;
      serveTimer = 0.72;
      rally = 0;
      doublePoint = false;
      puck.x = TABLE_W / 2;
      puck.y = TABLE_H / 2;
      puck.vx = 0;
      puck.vy = 0;
      puck.spin = 0;
      puck.lastHit = dir;
      trail = [];
      rightPad.targetErr = (Math.random() - 0.5) * DIFFS[diffIdx].aiErr * 2;
    }

    function launchPuck() {
      const ang = (Math.random() - 0.5) * 0.55;
      const spd = 470;
      puck.vx = Math.cos(ang) * spd * serveDir;
      puck.vy = Math.sin(ang) * spd;
      puck.spin = (Math.random() - 0.5) * 1.4;
      ctx.audio.sfx('rim', 'default');
      addRing(puck.x, puck.y, '#00f5d4', 52);
    }

    function startMatch() {
      state = 'playing';
      pScore = 0;
      aiScore = 0;
      rally = 0;
      maxRally = 0;
      powerups = [];
      particles = [];
      rings = [];
      floaters = [];
      powerTimer = 3.0;
      leftPad.y = TABLE_H / 2;
      rightPad.y = TABLE_H / 2;
      leftPad.wideTimer = 0;
      rightPad.wideTimer = 0;
      resetServe(Math.random() < 0.5 ? 1 : -1);
      ctx.reportState('playing');
      showOverlay('playing');
      ctx.audio.sfx('bell', 'default');
    }

    function spawnPowerup() {
      if (powerups.length >= 2) return;
      const t = POWER_TYPES[Math.floor(Math.random() * POWER_TYPES.length)];
      powerups.push({
        ...t,
        x: TABLE_W * (0.34 + Math.random() * 0.32),
        y: TABLE_H * (0.18 + Math.random() * 0.64),
        r: 20,
        pulse: Math.random() * Math.PI * 2,
        ttl: 11,
      });
    }

    function applyPowerup(pw) {
      const ownerIsPlayer = puck.lastHit === 1;
      const ownerPad = ownerIsPlayer ? leftPad : rightPad;
      ctx.audio.sfx('coin', 'default');
      spawnSparks(pw.x, pw.y, pw.color, 20, 320);
      addRing(pw.x, pw.y, pw.color, 85);
      addFloater(pw.x, pw.y - 10, `${pw.icon} ${pw.label}!`, pw.color);

      if (pw.id === 'turbo') {
        const curSpd = Math.hypot(puck.vx, puck.vy) || 500;
        const boostSpd = Math.min(940, curSpd * 1.32);
        puck.vx = (puck.vx / curSpd) * boostSpd;
        puck.vy = (puck.vy / curSpd) * boostSpd;
        shake = Math.max(shake, 6);
      } else if (pw.id === 'curve') {
        const sgn = puck.spin >= 0 ? 1 : -1;
        puck.spin = clamp(puck.spin + sgn * 4.4, -8.5, 8.5);
      } else if (pw.id === 'wide') {
        ownerPad.wideTimer = 7.5;
      } else if (pw.id === 'double') {
        doublePoint = true;
      }
    }

    // Input handling (Mouse / Touch + Keyboard)
    function updatePointer(clientY) {
      const rect = canvas.getBoundingClientRect();
      const { scale, oy } = getViewport();
      pointerY = (clientY - rect.top - oy) / scale;
    }
    const onPointerMove = (e) => updatePointer(e.clientY);
    const onTouchMove = (e) => {
      if (e.touches[0]) {
        e.preventDefault();
        updatePointer(e.touches[0].clientY);
      }
    };
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerMove);
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerMove);
      canvas.removeEventListener('touchmove', onTouchMove);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key) || e.code === 'Space') e.preventDefault();
      keys.add(e.code);
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'KeyW' || e.code === 'KeyS') {
        pointerY = null;
      }
      if (state !== 'playing' && (e.code === 'Enter' || e.code === 'Space')) startMatch();
    }, 'keydown');
    ctx.onKey((e) => keys.delete(e.code), 'keyup');

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w;
      H = sz.h;
    });

    function updateGame(dt) {
      // Pad heights & flash decay
      for (const pad of [leftPad, rightPad]) {
        if (pad.wideTimer > 0) pad.wideTimer = Math.max(0, pad.wideTimer - dt);
        pad.h = lerp(pad.h, pad.wideTimer > 0 ? pad.baseH * 1.48 : pad.baseH, clamp(dt * 10, 0, 1));
        pad.flash = Math.max(0, pad.flash - dt * 3.5);
      }

      // Player paddle movement & velocity tracking (for spin!)
      const prevLY = leftPad.y;
      const keyDir = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
      if (keyDir !== 0) {
        leftPad.y += keyDir * 640 * dt;
      } else if (pointerY !== null) {
        const diff = pointerY - leftPad.y;
        leftPad.y += clamp(diff * 20 * dt, -920 * dt, 920 * dt);
      }
      leftPad.y = clamp(leftPad.y, leftPad.h * 0.5 + 10, TABLE_H - leftPad.h * 0.5 - 10);
      leftPad.vy = lerp(leftPad.vy, (leftPad.y - prevLY) / Math.max(dt, 0.001), 0.55);

      // AI paddle tracking with subtle curve prediction & counter-spin flick
      const diffCfg = DIFFS[diffIdx];
      const prevRY = rightPad.y;
      let aimY = TABLE_H * 0.5;
      if (puck.vx > 0 && serveTimer <= 0) {
        const timeToReach = clamp((rightPad.x - puck.x) / Math.max(120, puck.vx), 0, 0.75);
        const curveEst = 0.5 * (puck.spin * puck.vx * 0.32) * timeToReach * timeToReach;
        aimY = clamp(puck.y + puck.vy * timeToReach * 0.72 + curveEst * 0.45 + rightPad.targetErr, 40, TABLE_H - 40);
      }
      const rDelta = aimY - rightPad.y;
      rightPad.y += clamp(rDelta * 10, -diffCfg.aiSpeed, diffCfg.aiSpeed) * dt;
      rightPad.y = clamp(rightPad.y, rightPad.h * 0.5 + 10, TABLE_H - rightPad.h * 0.5 - 10);
      rightPad.vy = lerp(rightPad.vy, (rightPad.y - prevRY) / Math.max(dt, 0.001), 0.5);

      // Serve delay
      if (serveTimer > 0) {
        serveTimer -= dt;
        if (serveTimer <= 0) launchPuck();
        return;
      }

      // Spawn midfield power-ups
      powerTimer -= dt;
      if (powerTimer <= 0) {
        spawnPowerup();
        powerTimer = 4.4 + Math.random() * 2.2;
      }

      // Sub-stepped puck physics with Magnus banana-curve force
      const subSteps = 2;
      const sdt = dt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        const spdBefore = Math.hypot(puck.vx, puck.vy) || 1;
        // Magnus acceleration perpendicular to velocity
        const magnus = puck.spin * 0.42;
        puck.vx += -puck.vy * magnus * sdt;
        puck.vy += puck.vx * magnus * sdt;
        // Preserve speed smoothly while curving and prevent vertical stall
        if (Math.abs(puck.vx) < 220) puck.vx = (puck.vx >= 0 ? 1 : -1) * 220;
        const spdNow = Math.hypot(puck.vx, puck.vy) || 1;
        const targetSpd = clamp(spdBefore, 390, 950);
        puck.vx = (puck.vx / spdNow) * targetSpd;
        puck.vy = (puck.vy / spdNow) * targetSpd;

        puck.x += puck.vx * sdt;
        puck.y += puck.vy * sdt;
        puck.spin *= Math.pow(0.84, sdt);
        puck.angle += (puck.spin * 4.5 + 4) * sdt;

        // Top / bottom holographic rail bounce with spin kick
        if (puck.y - puck.r < 10) {
          puck.y = 10 + puck.r;
          puck.vy = Math.abs(puck.vy);
          puck.vx += puck.spin * 18;
          puck.spin *= 0.78;
          ctx.audio.sfx('click', 'retro');
          spawnSparks(puck.x, 12, '#00f5d4', 8, 170);
        } else if (puck.y + puck.r > TABLE_H - 10) {
          puck.y = TABLE_H - 10 - puck.r;
          puck.vy = -Math.abs(puck.vy);
          puck.vx -= puck.spin * 18;
          puck.spin *= 0.78;
          ctx.audio.sfx('click', 'retro');
          spawnSparks(puck.x, TABLE_H - 12, '#ff2a85', 8, 170);
        }

        // Paddle collisions
        const checkPad = (pad, isLeft) => {
          const padW = 14;
          const hitX = isLeft
            ? (puck.vx < 0 && puck.x - puck.r <= pad.x + padW * 0.5 && puck.x >= pad.x - padW)
            : (puck.vx > 0 && puck.x + puck.r >= pad.x - padW * 0.5 && puck.x <= pad.x + padW);
          if (!hitX) return;
          if (Math.abs(puck.y - pad.y) <= pad.h * 0.5 + puck.r) {
            const rel = clamp((puck.y - pad.y) / (pad.h * 0.5), -1, 1);
            const curSpd = Math.hypot(puck.vx, puck.vy);
            const nextSpd = clamp(curSpd * 1.055 + Math.abs(pad.vy) * 0.08, 460, 920);
            const outAng = rel * 0.72;
            puck.vx = Math.cos(outAng) * nextSpd * (isLeft ? 1 : -1);
            puck.vy = Math.sin(outAng) * nextSpd + pad.vy * 0.16;
            puck.x = isLeft ? pad.x + padW * 0.5 + puck.r + 1 : pad.x - padW * 0.5 - puck.r - 1;

            // Impart Magnus spin from paddle swing speed + edge slice
            const swingSpin = (isLeft ? 1 : -1) * (pad.vy * 0.0052) * (isLeft ? 1 : diffCfg.aiSpin);
            puck.spin = clamp(puck.spin * 0.25 + swingSpin + rel * (isLeft ? 1.3 : -1.3), -8, 8);
            puck.lastHit = isLeft ? 1 : -1;
            pad.flash = 1;
            rally++;
            maxRally = Math.max(maxRally, rally);
            rightPad.targetErr = (Math.random() - 0.5) * diffCfg.aiErr * 2;

            const isCurveShot = Math.abs(puck.spin) > 3.2;
            ctx.audio.playTone(isCurveShot ? 680 : 460, 0.09, isCurveShot ? 'triangle' : 'sine', 0.32, isCurveShot ? 980 : 320);
            spawnSparks(puck.x, puck.y, isLeft ? '#00f5d4' : '#ff2a85', isCurveShot ? 18 : 10, isCurveShot ? 320 : 200);
            if (isCurveShot) {
              addRing(puck.x, puck.y, '#facc15', 56);
              if (isLeft) addFloater(puck.x + 26, puck.y - 16, '香蕉旋球!', '#facc15');
              shake = Math.max(shake, 4);
            }
          }
        };
        checkPad(leftPad, true);
        checkPad(rightPad, false);

        // Power-up collision
        for (let i = powerups.length - 1; i >= 0; i--) {
          const pw = powerups[i];
          if (dist(puck.x, puck.y, pw.x, pw.y) < puck.r + pw.r) {
            applyPowerup(pw);
            powerups.splice(i, 1);
          }
        }
      }

      // Scoring check
      if (puck.x < -20 || puck.x > TABLE_W + 20) {
        const playerScored = puck.x > TABLE_W + 20;
        const pts = doublePoint ? 2 : 1;
        if (playerScored) pScore += pts;
        else aiScore += pts;
        borderFlash = { color: playerScored ? '#00f5d4' : '#ff2a85', alpha: 0.75 };
        shake = 10;
        ctx.audio.sfx(playerScored ? 'score' : 'explosion', 'default');
        addFloater(TABLE_W * 0.5, TABLE_H * 0.44, playerScored ? `+${pts} 得分!` : `AI +${pts}`, playerScored ? '#00f5d4' : '#ff2a85');

        if (pScore >= WIN_SCORE || aiScore >= WIN_SCORE) {
          const won = pScore >= WIN_SCORE;
          state = won ? 'won' : 'gameover';
          ctx.reportScore(calcMatchScore(won));
          ctx.reportState(state);
          ctx.audio.sfx(won ? 'win' : 'lose', 'default');
          showOverlay(state);
        } else {
          resetServe(playerScored ? -1 : 1);
        }
      }

      // Update trail
      const spinAbs = Math.abs(puck.spin);
      const trailColor = spinAbs > 3.2 ? '#facc15' : (puck.lastHit === 1 ? '#00f5d4' : '#ff2a85');
      trail.push({ x: puck.x, y: puck.y, color: trailColor, life: 0.28 });
      if (trail.length > 26) trail.shift();
    }

    function render(t) {
      g.fillStyle = '#090d1f';
      g.fillRect(0, 0, W, H);

      const { scale, ox, oy } = getViewport();
      const sx = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;

      g.save();
      g.translate(ox + sx, oy + sy);
      g.scale(scale, scale);

      // Holographic table base with radial glow
      const bgGrad = g.createRadialGradient(TABLE_W / 2, TABLE_H / 2, 30, TABLE_W / 2, TABLE_H / 2, TABLE_W * 0.6);
      bgGrad.addColorStop(0, '#121b3d');
      bgGrad.addColorStop(1, '#080c1c');
      g.fillStyle = bgGrad;
      g.beginPath();
      g.roundRect(0, 0, TABLE_W, TABLE_H, 16);
      g.fill();

      // Perspective holographic grid
      g.strokeStyle = 'rgba(0, 245, 212, 0.08)';
      g.lineWidth = 1;
      for (let x = 40; x < TABLE_W; x += 40) {
        g.beginPath(); g.moveTo(x, 10); g.lineTo(x, TABLE_H - 10); g.stroke();
      }
      for (let y = 40; y < TABLE_H; y += 40) {
        g.beginPath(); g.moveTo(10, y); g.lineTo(TABLE_W - 10, y); g.stroke();
      }

      // Center holographic circle & laser divider
      g.strokeStyle = 'rgba(0, 245, 212, 0.26)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(TABLE_W / 2, TABLE_H / 2, 74, 0, Math.PI * 2);
      g.stroke();

      g.setLineDash([12, 12]);
      g.beginPath();
      g.moveTo(TABLE_W / 2, 12);
      g.lineTo(TABLE_W / 2, TABLE_H - 12);
      g.stroke();
      g.setLineDash([]);

      // Big translucent holographic scoreboard in center floor
      g.fillStyle = 'rgba(0, 245, 212, 0.16)';
      g.font = '900 84px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(pScore), TABLE_W * 0.32, TABLE_H * 0.5);
      g.fillStyle = 'rgba(255, 42, 133, 0.18)';
      g.fillText(String(aiScore), TABLE_W * 0.68, TABLE_H * 0.5);

      // Perimeter laser rails
      g.lineWidth = 3;
      g.strokeStyle = '#00f5d4';
      g.beginPath(); g.moveTo(16, 10); g.lineTo(TABLE_W - 16, 10); g.stroke();
      g.strokeStyle = '#ff2a85';
      g.beginPath(); g.moveTo(16, TABLE_H - 10); g.lineTo(TABLE_W - 16, TABLE_H - 10); g.stroke();

      if (borderFlash.alpha > 0.01) {
        g.strokeStyle = borderFlash.color;
        g.globalAlpha = borderFlash.alpha;
        g.lineWidth = 8;
        g.strokeRect(4, 4, TABLE_W - 8, TABLE_H - 8);
        g.globalAlpha = 1;
      }

      // Midfield Power-up Hex Orbs
      for (const pw of powerups) {
        const pr = pw.r + Math.sin(t * 5 + pw.pulse) * 2.5;
        g.save();
        g.translate(pw.x, pw.y);
        g.fillStyle = 'rgba(9, 13, 31, 0.85)';
        g.strokeStyle = pw.color;
        g.lineWidth = 2.5;
        g.shadowColor = pw.color;
        g.shadowBlur = 14;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + t * 0.8;
          const px = Math.cos(a) * pr;
          const py = Math.sin(a) * pr;
          k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.closePath();
        g.fill();
        g.stroke();
        g.shadowBlur = 0;
        g.fillStyle = '#f8fafc';
        g.font = '700 15px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(pw.icon, 0, 1);
        g.restore();
      }

      // Shockwave rings
      for (const r of rings) {
        g.save();
        g.strokeStyle = r.color;
        g.globalAlpha = r.alpha;
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Curved holographic puck trail
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1];
          const b = trail[i];
          const frac = i / trail.length;
          g.strokeStyle = b.color;
          g.globalAlpha = frac * 0.72;
          g.lineWidth = frac * puck.r * 1.65;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
        g.globalAlpha = 1;
      }

      // Draw holographic paddles
      const drawPad = (pad, color) => {
        g.save();
        g.shadowColor = color;
        g.shadowBlur = 16 + pad.flash * 16;
        g.fillStyle = pad.flash > 0.2 ? '#ffffff' : color;
        g.beginPath();
        g.roundRect(pad.x - 7, pad.y - pad.h * 0.5, 14, pad.h, 7);
        g.fill();
        g.fillStyle = '#090d1f';
        g.fillRect(pad.x - 2, pad.y - pad.h * 0.32, 4, pad.h * 0.64);
        g.restore();
      };
      drawPad(leftPad, '#00f5d4');
      drawPad(rightPad, '#ff2a85');

      // Draw spinning holographic puck
      g.save();
      g.translate(puck.x, puck.y);
      const spinAbs = Math.abs(puck.spin);
      const pColor = spinAbs > 3.2 ? '#facc15' : '#ffffff';
      g.shadowColor = spinAbs > 3.2 ? '#facc15' : '#00f5d4';
      g.shadowBlur = 18;
      g.fillStyle = pColor;
      g.beginPath();
      g.arc(0, 0, puck.r, 0, Math.PI * 2);
      g.fill();
      // Rotating plasma spin arcs
      if (spinAbs > 0.8) {
        g.rotate(puck.angle);
        g.strokeStyle = puck.spin > 0 ? '#00f5d4' : '#ff2a85';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(0, 0, puck.r + 5, 0, Math.PI * 0.65);
        g.stroke();
        g.beginPath();
        g.arc(0, 0, puck.r + 5, Math.PI, Math.PI * 1.65);
        g.stroke();
      }
      g.restore();

      // Sparks
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // Floating callouts
      for (const f of floaters) {
        g.globalAlpha = clamp(f.life, 0, 1);
        g.fillStyle = f.color;
        g.font = '800 16px "PingFang SC", sans-serif';
        g.textAlign = 'center';
        g.fillText(f.text, f.x, f.y);
      }
      g.globalAlpha = 1;

      // Spin telemetry bar at bottom-center
      const spinNorm = clamp(puck.spin / 8, -1, 1);
      g.fillStyle = 'rgba(9, 13, 31, 0.78)';
      g.fillRect(TABLE_W * 0.5 - 90, TABLE_H - 34, 180, 18);
      g.fillStyle = Math.abs(spinNorm) > 0.4 ? '#facc15' : '#00f5d4';
      const bw = Math.abs(spinNorm) * 86;
      g.fillRect(spinNorm >= 0 ? TABLE_W * 0.5 : TABLE_W * 0.5 - bw, TABLE_H - 31, bw, 12);
      g.fillStyle = '#94a3b8';
      g.font = '700 10px monospace';
      g.textAlign = 'center';
      g.fillText(doublePoint ? '✦ 双倍赛点激活中 ✦' : `SPIN ${puck.spin >= 0 ? '+' : ''}${puck.spin.toFixed(1)} | RALLY ${rally}`, TABLE_W * 0.5, TABLE_H - 42);

      g.restore();
    }

    showOverlay('ready');
    ctx.setHudInfo('全息旋球乒乓 · 挥拍拉出香蕉旋球');

    ctx.raf((dt, t) => {
      if (state === 'playing') {
        updateGame(dt);
        ctx.setHudInfo(`比分 ${pScore} : ${aiScore} · 回合 ${rally}${doublePoint ? ' · 双倍分' : ''}`);
      }
      // Update effects
      shake = Math.max(0, shake - dt * 28);
      borderFlash.alpha = Math.max(0, borderFlash.alpha - dt * 2.2);
      for (let i = powerups.length - 1; i >= 0; i--) {
        powerups[i].ttl -= dt;
        if (powerups[i].ttl <= 0) powerups.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.r += 240 * dt; r.alpha -= dt * 2.1;
        if (r.alpha <= 0 || r.r >= r.maxR) rings.splice(i, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.y -= 32 * dt; f.life -= dt;
        if (f.life <= 0) floaters.splice(i, 1);
      }
      render(t);
    });

    return {
      restart() { startMatch(); },
      destroy() {},
    };
  },
};
