// g101 - F1五灯弹射起步 (F1 Lights Out Start)
// Visual Style: F1碳纤维发车灯架 (工业与科技)
// Palette: ['#111317', '#ef4444', '#22c55e']

export default {
  id: 'g101',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#111317';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_UI = '"SF Pro Display", "PingFang SC", "Helvetica Neue", system-ui, sans-serif';
    const FONT_MONO = '"JetBrains Mono", "SF Mono", "Menlo", monospace';

    // Procedural carbon-fiber weave pattern
    const carbonPattern = (() => {
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      const cg = c.getContext('2d');
      cg.fillStyle = '#111317';
      cg.fillRect(0, 0, 16, 16);
      cg.fillStyle = '#1a1e26';
      cg.fillRect(0, 0, 8, 4);
      cg.fillRect(8, 4, 8, 4);
      cg.fillRect(0, 8, 8, 4);
      cg.fillRect(8, 12, 8, 4);
      cg.fillStyle = 'rgba(255,255,255,0.035)';
      cg.fillRect(0, 0, 8, 1);
      cg.fillRect(8, 4, 8, 1);
      cg.fillRect(0, 8, 8, 1);
      cg.fillRect(8, 12, 8, 1);
      return g.createPattern(c, 'repeat');
    })();

    const TOTAL_ROUNDS = 5;
    const JUMP_PENALTY_MS = 380;

    // State
    let phase = 'ready'; // 'ready' | 'countdown' | 'holding' | 'lights_out' | 'result' | 'summary'
    let round = 0; // 0..4
    let lightsOn = 0; // 0..5
    let lightStepTimer = 0;
    let lightStepInterval = 0.72;
    let holdRemaining = 0;
    let goTimestamp = 0;
    let resultTimer = 0;
    let lastOutcome = null; // { rt, isJump, earlyMs, label, color }
    let records = []; // { round, rt, isJump, effectiveMs }
    let bestAvg = ctx.getBestScore() || 0;

    // Juice & visual telemetry
    let shake = 0;
    let hitStop = 0;
    let flashColor = null;
    let flashAlpha = 0;
    let feintTimer = 0;
    let feintFlash = 0;
    let rpm = 0.12;
    let targetRpm = 0.12;
    let carLaunchProgress = 0;
    let carSpeed = 0;
    let roadOffset = 0;
    let particles = [];
    let speedLines = [];

    // Overlay for Start / Summary
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:10; font-family:${FONT_UI};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    function getRank(avgMs, jumpCount) {
      if (avgMs <= 175 && jumpCount === 0) return { grade: 'S+', title: '杆位之王 · F1世界纪录', color: '#a855f7' };
      if (avgMs <= 205 && jumpCount <= 1) return { grade: 'S', title: '总冠军级弹射起步', color: '#22c55e' };
      if (avgMs <= 245) return { grade: 'A', title: '领奖台职业车手', color: '#38bdf8' };
      if (avgMs <= 300) return { grade: 'B', title: '积分区主力车手', color: '#f59e0b' };
      return { grade: 'C', title: '赛道新秀试车手', color: '#ef4444' };
    }

    function evaluateRt(rt) {
      if (rt < 150) return { label: '神级弹射! ⚡', color: '#c084fc' };
      if (rt < 190) return { label: '闪电手! 🔥', color: '#22c55e' };
      if (rt < 235) return { label: '职业级起步', color: '#4ade80' };
      if (rt < 300) return { label: '稳健发车', color: '#facc15' };
      return { label: '离合滞后', color: '#fb923c' };
    }

    function spawnLaunchBurst(good) {
      const cx = W * 0.5;
      const cy = H * 0.84;
      const count = good ? 42 : 18;
      for (let i = 0; i < count; i++) {
        const ang = Math.PI * (0.12 + Math.random() * 0.76);
        const spd = (good ? 140 : 60) + Math.random() * (good ? 260 : 120);
        const isSpark = good && Math.random() < 0.55;
        particles.push({
          x: cx + (Math.random() - 0.5) * 90,
          y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd * (Math.random() < 0.5 ? -1 : 1),
          vy: Math.sin(ang) * spd * 0.45 + 30,
          size: isSpark ? 2 + Math.random() * 2.5 : 8 + Math.random() * 14,
          life: 0,
          maxLife: isSpark ? 0.35 + Math.random() * 0.25 : 0.55 + Math.random() * 0.4,
          color: isSpark ? (Math.random() < 0.5 ? '#22c55e' : '#facc15') : 'rgba(226,232,240,0.45)',
          isSpark,
        });
      }
      if (good) {
        for (let i = 0; i < 24; i++) {
          speedLines.push({
            x: Math.random() * W,
            y: Math.random() * H * 0.5,
            len: 35 + Math.random() * 75,
            vy: 680 + Math.random() * 520,
            alpha: 0.2 + Math.random() * 0.45,
          });
        }
      }
    }

    function playFiaBeep(index) {
      // Classic F1 ascending tension pulse
      ctx.audio.playTone(440 + index * 14, 0.11, 'square', 0.16);
      ctx.audio.playTone(880 + index * 28, 0.06, 'sine', 0.08);
    }

    function playLaunchRoar(fast) {
      ctx.audio.playNoise(0.24, 0.32, 160, 2600);
      ctx.audio.playTone(135, 0.28, 'sawtooth', 0.22, fast ? 420 : 280);
      ctx.audio.playTone(270, 0.24, 'triangle', 0.16, fast ? 660 : 410);
    }

    function startRound() {
      lightsOn = 0;
      lightStepTimer = 0.38;
      lightStepInterval = 0.66 + Math.random() * 0.14;
      holdRemaining = 0.72 + Math.random() * (round >= 2 ? 2.15 : 1.55);
      // Optional peripheral telemetry feint in rounds 3-5
      feintTimer = round >= 2 && holdRemaining > 1.35 ? 0.45 + Math.random() * (holdRemaining - 0.95) : -1;
      feintFlash = 0;
      carLaunchProgress = 0;
      carSpeed = 0;
      lastOutcome = null;
      targetRpm = 0.18;
      phase = 'countdown';
      ctx.setHudInfo(`第 ${round + 1}/${TOTAL_ROUNDS} 轮 · 盯紧五联红灯`);
    }

    function startMatch() {
      round = 0;
      records = [];
      particles = [];
      speedLines = [];
      shake = 0;
      hitStop = 0;
      flashAlpha = 0;
      showOverlay('playing');
      ctx.reportState('playing');
      startRound();
    }

    function finishMatch() {
      phase = 'summary';
      const totalEff = records.reduce((s, r) => s + r.effectiveMs, 0);
      const avgMs = Math.round(totalEff / records.length);
      const validRts = records.filter((r) => !r.isJump).map((r) => r.rt);
      const fastest = validRts.length ? Math.min(...validRts) : null;
      const jumps = records.filter((r) => r.isJump).length;
      const rank = getRank(avgMs, jumps);

      ctx.reportScore(avgMs, { lowerIsBetter: true });
      bestAvg = ctx.getBestScore() || avgMs;
      ctx.reportState('won');
      ctx.setHudInfo(`5轮均速 ${avgMs} ms · ${rank.grade} 段位`);
      ctx.audio.sfx('win', 'default');
      showOverlay('summary', { avgMs, fastest, jumps, rank });
    }

    function triggerReaction() {
      if (phase === 'ready') {
        ctx.audio.sfx('click', 'default');
        startMatch();
        return;
      }
      if (phase === 'summary') {
        ctx.audio.sfx('click', 'default');
        startMatch();
        return;
      }
      if (phase === 'result') {
        if (resultTimer < 0.85) {
          advanceAfterResult();
        }
        return;
      }

      if (phase === 'countdown' || phase === 'holding') {
        // Jump start!
        const estEarly = phase === 'holding'
          ? Math.max(15, Math.round(holdRemaining * 1000))
          : Math.round(((5 - lightsOn) * lightStepInterval + holdRemaining) * 1000);
        phase = 'result';
        resultTimer = 1.45;
        shake = 16;
        hitStop = 0.05;
        flashColor = '#ef4444';
        flashAlpha = 0.42;
        targetRpm = 0.08;
        ctx.audio.sfx('error', 'default');
        ctx.audio.playTone(110, 0.25, 'sawtooth', 0.24, 72);

        lastOutcome = {
          rt: null,
          isJump: true,
          earlyMs: estEarly,
          label: '抢跑犯规! JUMP START',
          color: '#ef4444',
        };
        records.push({ round: round + 1, rt: null, isJump: true, effectiveMs: JUMP_PENALTY_MS });
        ctx.setHudInfo(`R${round + 1} 抢跑 (+${JUMP_PENALTY_MS}ms罚时)`);
        return;
      }

      if (phase === 'lights_out') {
        const rt = Math.max(1, Math.round(performance.now() - goTimestamp));
        const verdict = evaluateRt(rt);
        phase = 'result';
        resultTimer = 1.5;
        shake = rt < 200 ? 12 : 6;
        hitStop = rt < 210 ? 0.048 : 0.025;
        flashColor = verdict.color;
        flashAlpha = rt < 200 ? 0.28 : 0.16;
        targetRpm = 1.0;
        carSpeed = rt < 190 ? 1400 : rt < 260 ? 1050 : 750;
        spawnLaunchBurst(rt < 280);
        playLaunchRoar(rt < 200);
        if (rt < 190) ctx.audio.sfx('score', 'default');

        lastOutcome = {
          rt,
          isJump: false,
          earlyMs: 0,
          label: `${rt} ms · ${verdict.label}`,
          color: verdict.color,
        };
        records.push({ round: round + 1, rt, isJump: false, effectiveMs: rt });
        ctx.setHudInfo(`R${round + 1}: ${rt} ms · ${verdict.label}`);
      }
    }

    function advanceAfterResult() {
      round++;
      if (round >= TOTAL_ROUNDS) {
        finishMatch();
      } else {
        startRound();
      }
    }

    function showOverlay(mode, data) {
      overlay.innerHTML = '';
      if (mode === 'playing') {
        overlay.style.pointerEvents = 'none';
        return;
      }
      overlay.style.pointerEvents = 'auto';
      const card = document.createElement('div');
      card.style.cssText = `
        background: rgba(17, 19, 23, 0.94);
        border: 1px solid rgba(239, 68, 68, 0.55);
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255,255,255,0.08);
        border-radius: 10px;
        padding: 24px 30px;
        color: #f8fafc;
        max-width: 440px;
        width: 90%;
        text-align: center;
      `;

      if (mode === 'ready') {
        card.innerHTML = `
          <div style="display:inline-flex;align-items:center;gap:6px;background:rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.5);color:#f87171;padding:3px 10px;border-radius:4px;font-family:${FONT_MONO};font-size:11px;letter-spacing:2px;margin-bottom:10px;">
            FIA START PROCEDURE · 5 ROUNDS
          </div>
          <h2 style="margin:0 0 8px;font-size:28px;font-weight:900;letter-spacing:2px;color:#fff;">F1五灯弹射起步</h2>
          <p style="margin:0 0 16px;font-size:13px;line-height:1.7;color:#94a3b8;">
            五联发车红灯将逐一亮起并随机维持。<br/>
            在<span style="color:#22c55e;font-weight:700;">五灯同时熄灭的刹那</span>按下 <kbd style="background:#1e293b;border:1px solid #475569;border-radius:4px;padding:1px 6px;color:#fff;font-family:${FONT_MONO};">SPACE</kbd> 或点击屏幕弹射起步！<br/>
            <span style="color:#f87171;">提前按键将判抢跑（+${JUMP_PENALTY_MS}ms罚时），后三轮警惕场边干扰闪光！</span>
          </p>
          <div style="display:flex;justify-content:center;gap:14px;font-family:${FONT_MONO};font-size:11px;color:#cbd5e1;margin-bottom:18px;padding:8px;background:rgba(255,255,255,0.04);border-radius:6px;">
            <span>&lt;150ms 神级</span>
            <span style="color:#22c55e;">&lt;190ms 闪电手</span>
            <span>&lt;235ms 职业</span>
          </div>
          <button id="g101-start" style="
            background:linear-gradient(135deg,#ef4444,#b91c1c); color:#fff; border:none;
            padding:11px 32px; border-radius:6px; font-size:15px; font-weight:800;
            letter-spacing:2px; cursor:pointer; box-shadow:0 6px 20px rgba(239,68,68,0.4);
          ">驶入发车格 [SPACE]</button>
        `;
      } else {
        const { avgMs, fastest, jumps, rank } = data;
        const rowsHtml = records.map((r) => {
          const val = r.isJump ? `JUMP (+${JUMP_PENALTY_MS})` : `${r.rt} ms`;
          const col = r.isJump ? '#ef4444' : r.rt < 190 ? '#22c55e' : r.rt < 250 ? '#38bdf8' : '#facc15';
          const barW = clamp(((420 - r.effectiveMs) / 300) * 100, 10, 100);
          return `
            <div style="display:flex;align-items:center;gap:8px;font-family:${FONT_MONO};font-size:12px;margin:4px 0;">
              <span style="width:26px;color:#64748b;text-align:left;">R${r.round}</span>
              <div style="flex:1;height:7px;background:#1e293b;border-radius:3px;overflow:hidden;">
                <div style="width:${barW}%;height:100%;background:${col};"></div>
              </div>
              <span style="width:94px;text-align:right;color:${col};font-weight:700;">${val}</span>
            </div>`;
        }).join('');

        card.innerHTML = `
          <div style="font-family:${FONT_MONO};font-size:11px;letter-spacing:2px;color:#94a3b8;margin-bottom:4px;">TELEMETRY SUMMARY · 5-START AVG</div>
          <div style="display:inline-flex;align-items:baseline;gap:10px;margin:2px 0 8px;">
            <span style="font-size:44px;font-weight:900;font-family:${FONT_MONO};color:${rank.color};line-height:1;">${rank.grade}</span>
            <span style="font-size:16px;font-weight:700;color:#fff;">${rank.title}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0 12px;background:rgba(255,255,255,0.04);padding:10px;border-radius:6px;border:1px solid rgba(255,255,255,0.08);">
            <div><div style="font-size:11px;color:#94a3b8;">5轮均速</div><div style="font-family:${FONT_MONO};font-size:20px;font-weight:800;color:#22c55e;">${avgMs}ms</div></div>
            <div><div style="font-size:11px;color:#94a3b8;">最快单圈</div><div style="font-family:${FONT_MONO};font-size:20px;font-weight:800;color:#fff;">${fastest ? fastest + 'ms' : '--'}</div></div>
            <div><div style="font-size:11px;color:#94a3b8;">历史最佳</div><div style="font-family:${FONT_MONO};font-size:20px;font-weight:800;color:#facc15;">${bestAvg}ms</div></div>
          </div>
          <div style="margin:0 0 16px;padding:8px 10px;background:rgba(0,0,0,0.32);border-radius:6px;">${rowsHtml}</div>
          <button id="g101-again" style="
            background:linear-gradient(135deg,#22c55e,#15803d); color:#052e16; border:none;
            padding:10px 30px; border-radius:6px; font-size:15px; font-weight:900;
            letter-spacing:2px; cursor:pointer; box-shadow:0 6px 20px rgba(34,197,94,0.35);
          ">再来5轮 [SPACE]</button>
        `;
      }

      overlay.appendChild(card);
      const btn = card.querySelector('button');
      if (btn) {
        btn.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          ctx.audio.sfx('click', 'default');
          startMatch();
        });
      }
    }

    // Input handlers (zero-latency pointerdown + keydown)
    const onPointerDown = (e) => {
      if (phase === 'ready' || phase === 'summary') return;
      e.preventDefault();
      triggerReaction();
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (e.repeat) return;
        triggerReaction();
      }
    }, 'keydown');

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // Update loop
    function update(dt) {
      if (hitStop > 0) {
        hitStop = Math.max(0, hitStop - dt);
        return;
      }

      shake = Math.max(0, shake - dt * 36);
      flashAlpha = Math.max(0, flashAlpha - dt * 1.45);
      feintFlash = Math.max(0, feintFlash - dt * 4.5);
      rpm = lerp(rpm, targetRpm, Math.min(1, dt * 8));

      if (phase === 'countdown') {
        lightStepTimer -= dt;
        targetRpm = 0.22 + lightsOn * 0.13;
        if (lightStepTimer <= 0) {
          lightsOn++;
          playFiaBeep(lightsOn);
          shake = Math.max(shake, 2.2);
          if (lightsOn >= 5) {
            phase = 'holding';
            targetRpm = 0.88;
            ctx.setHudInfo(`第 ${round + 1}/${TOTAL_ROUNDS} 轮 · 全亮待发...`);
          } else {
            lightStepTimer = lightStepInterval;
          }
        }
      } else if (phase === 'holding') {
        targetRpm = 0.84 + Math.sin(performance.now() * 0.03) * 0.06;
        if (feintTimer > 0) {
          feintTimer -= dt;
          if (feintTimer <= 0) {
            // Peripheral camera / pit-wall flash feint (lights stay RED!)
            feintFlash = 1.0;
            ctx.audio.playNoise(0.035, 0.14, 2400, 7000);
          }
        }
        holdRemaining -= dt;
        if (holdRemaining <= 0) {
          lightsOn = 0;
          phase = 'lights_out';
          goTimestamp = performance.now();
          ctx.audio.playTone(1320, 0.04, 'sine', 0.1);
          ctx.setHudInfo(`第 ${round + 1}/${TOTAL_ROUNDS} 轮 · LIGHTS OUT! 快按!`);
        }
      } else if (phase === 'lights_out') {
        targetRpm = 0.96;
        // Safety timeout if player completely freezes (>2.5s)
        if (performance.now() - goTimestamp > 2500) {
          triggerReaction();
        }
      } else if (phase === 'result') {
        resultTimer -= dt;
        if (carSpeed > 0) {
          carLaunchProgress = Math.min(1, carLaunchProgress + dt * 2.2);
          roadOffset += carSpeed * dt;
          carSpeed *= Math.pow(0.28, dt);
        }
        if (resultTimer <= 0) {
          advanceAfterResult();
        }
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (!p.isSpark) p.size += dt * 22;
        if (p.life >= p.maxLife) particles.splice(i, 1);
      }
      for (let i = speedLines.length - 1; i >= 0; i--) {
        const s = speedLines[i];
        s.y += s.vy * dt;
        s.alpha -= dt * 1.1;
        if (s.alpha <= 0 || s.y > H) speedLines.splice(i, 1);
      }
    }

    // Draw helpers
    function drawRoundRect(x, y, w, h, r) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
    }

    function render(t) {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // 1. Carbon fiber background
      g.fillStyle = carbonPattern || '#111317';
      g.fillRect(0, 0, W, H);

      // Subtle overhead arena spotlight
      const spot = g.createRadialGradient(W * 0.5, H * 0.28, 30, W * 0.5, H * 0.45, Math.max(W, H) * 0.72);
      spot.addColorStop(0, 'rgba(51, 65, 85, 0.28)');
      spot.addColorStop(0.6, 'rgba(17, 19, 23, 0.25)');
      spot.addColorStop(1, 'rgba(5, 6, 9, 0.78)');
      g.fillStyle = spot;
      g.fillRect(0, 0, W, H);

      // Peripheral camera flash feint (strictly outside gantry pods)
      if (feintFlash > 0.01) {
        const fGrad = g.createRadialGradient(W * 0.14, H * 0.68, 5, W * 0.14, H * 0.68, W * 0.32);
        fGrad.addColorStop(0, `rgba(250, 204, 21, ${feintFlash * 0.42})`);
        fGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        g.fillStyle = fGrad;
        g.fillRect(0, 0, W, H);
      }

      // 2. Track asphalt perspective floor (bottom 38%)
      const horizonY = H * 0.64;
      const roadGrad = g.createLinearGradient(0, horizonY, 0, H);
      roadGrad.addColorStop(0, '#161920');
      roadGrad.addColorStop(1, '#0b0d11');
      g.fillStyle = roadGrad;
      g.fillRect(0, horizonY, W, H - horizonY);

      // Perspective kerbs (red & white F1 curbs)
      const kerbTopL = W * 0.28;
      const kerbTopR = W * 0.72;
      const kerbBotL = W * 0.04;
      const kerbBotR = W * 0.96;
      const segments = 10;
      for (let i = 0; i < segments; i++) {
        const p0 = ((i / segments) + (roadOffset * 0.002) % (1 / segments));
        const p1 = Math.min(1, p0 + 1 / segments);
        const y0 = lerp(horizonY, H, p0 * p0);
        const y1 = lerp(horizonY, H, p1 * p1);
        const xl0 = lerp(kerbTopL, kerbBotL, p0 * p0);
        const xl1 = lerp(kerbTopL, kerbBotL, p1 * p1);
        const xr0 = lerp(kerbTopR, kerbBotR, p0 * p0);
        const xr1 = lerp(kerbTopR, kerbBotR, p1 * p1);
        g.fillStyle = i % 2 === 0 ? '#ef4444' : '#e2e8f0';
        // Left kerb
        g.beginPath();
        g.moveTo(xl0 - 8, y0); g.lineTo(xl0, y0); g.lineTo(xl1, y1); g.lineTo(xl1 - 18, y1);
        g.closePath(); g.fill();
        // Right kerb
        g.beginPath();
        g.moveTo(xr0, y0); g.lineTo(xr0 + 8, y0); g.lineTo(xr1 + 18, y1); g.lineTo(xr1, y1);
        g.closePath(); g.fill();
      }

      // Starting grid box + checkered start line
      const gridY = lerp(horizonY, H, 0.36 + (carLaunchProgress * 0.45));
      if (gridY < H + 30) {
        const halfW = lerp(W * 0.2, W * 0.36, (gridY - horizonY) / (H - horizonY));
        g.strokeStyle = 'rgba(255,255,255,0.45)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(W * 0.5 - halfW * 0.48, gridY + 32);
        g.lineTo(W * 0.5 - halfW * 0.48, gridY);
        g.lineTo(W * 0.5 + halfW * 0.48, gridY);
        g.lineTo(W * 0.5 + halfW * 0.48, gridY + 32);
        g.stroke();

        // Checkered strip
        const sqCount = 16;
        const sqW = (halfW * 2) / sqCount;
        for (let i = 0; i < sqCount; i++) {
          g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(17,19,23,0.4)';
          g.fillRect(W * 0.5 - halfW + i * sqW, horizonY + 8, sqW, 6);
        }
      }

      // Speed lines during launch
      speedLines.forEach((s) => {
        g.strokeStyle = `rgba(34, 197, 94, ${s.alpha})`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.lineTo(s.x, s.y + s.len);
        g.stroke();
      });

      // 3. Top telemetry bar (Round pills + Best)
      const pillW = 68;
      const pillGap = 8;
      const totalPillsW = TOTAL_ROUNDS * pillW + (TOTAL_ROUNDS - 1) * pillGap;
      const startPX = (W - totalPillsW) * 0.5;
      for (let i = 0; i < TOTAL_ROUNDS; i++) {
        const px = startPX + i * (pillW + pillGap);
        const rec = records[i];
        const isCurr = i === round && phase !== 'summary' && phase !== 'ready';
        g.fillStyle = isCurr ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255,255,255,0.05)';
        g.strokeStyle = rec
          ? (rec.isJump ? '#ef4444' : '#22c55e')
          : isCurr ? '#ef4444' : 'rgba(255,255,255,0.12)';
        g.lineWidth = isCurr ? 1.8 : 1;
        drawRoundRect(px, 16, pillW, 30, 5);
        g.fill();
        g.stroke();

        g.font = `700 11px ${FONT_MONO}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (rec) {
          g.fillStyle = rec.isJump ? '#f87171' : '#4ade80';
          g.fillText(rec.isJump ? 'JUMP' : `${rec.rt}ms`, px + pillW * 0.5, 31);
        } else {
          g.fillStyle = isCurr ? '#ffffff' : '#64748b';
          g.fillText(`R${i + 1}`, px + pillW * 0.5, 31);
        }
      }

      // 4. Overhead FIA Carbon Fiber Gantry & 5 Dual-Red Light Pods
      const gantryW = Math.min(W * 0.86, 560);
      const gantryX = (W - gantryW) * 0.5;
      const gantryY = H * 0.16;
      const podGap = Math.max(10, gantryW * 0.036);
      const podW = (gantryW - podGap * 6) / 5;
      const podH = clamp(podW * 1.85, 118, 178);
      const barH = 18;

      // Steel truss beam across entire width
      g.fillStyle = '#1e222b';
      g.fillRect(0, gantryY - 6, W, barH);
      g.fillStyle = '#2d3340';
      g.fillRect(0, gantryY - 6, W, 3);
      // Pit-wall green status LEDs on beam flanks (lit only on lights_out / valid launch)
      const greenOn = phase === 'lights_out' || (phase === 'result' && lastOutcome && !lastOutcome.isJump);
      for (const sideX of [gantryX - 24, gantryX + gantryW + 10]) {
        g.fillStyle = greenOn ? '#22c55e' : '#1f2937';
        if (greenOn) {
          g.shadowColor = '#22c55e';
          g.shadowBlur = 16;
        }
        g.fillRect(sideX, gantryY - 2, 14, 10);
        g.shadowBlur = 0;
      }

      // Main gantry carbon bridge housing
      g.fillStyle = '#181b22';
      g.strokeStyle = '#333b4a';
      g.lineWidth = 2;
      drawRoundRect(gantryX - 8, gantryY + 6, gantryW + 16, 18, 4);
      g.fill();
      g.stroke();

      // 5 Vertical Light Pods
      const lensR = Math.min(podW * 0.34, podH * 0.19);
      for (let i = 0; i < 5; i++) {
        const px = gantryX + podGap + i * (podW + podGap);
        const py = gantryY + 20;
        const isLit = i < lightsOn;
        const isJumpErr = phase === 'result' && lastOutcome && lastOutcome.isJump;

        // Pod carbon shell
        const shellGrad = g.createLinearGradient(px, py, px + podW, py + podH);
        shellGrad.addColorStop(0, '#222731');
        shellGrad.addColorStop(1, '#0d0f13');
        g.fillStyle = shellGrad;
        g.strokeStyle = isLit ? 'rgba(239,68,68,0.65)' : '#2b313e';
        g.lineWidth = 2;
        drawRoundRect(px, py, podW, podH, 10);
        g.fill();
        g.stroke();

        // Corner bolts
        g.fillStyle = '#475569';
        for (const [bx, by] of [[px + 7, py + 7], [px + podW - 7, py + 7], [px + 7, py + podH - 7], [px + podW - 7, py + podH - 7]]) {
          g.beginPath();
          g.arc(bx, by, 1.8, 0, Math.PI * 2);
          g.fill();
        }

        // Top dummy/amber lens + two main red FIA lenses
        const lensYs = [py + podH * 0.24, py + podH * 0.53, py + podH * 0.80];
        for (let k = 0; k < 3; k++) {
          const ly = lensYs[k];
          const lx = px + podW * 0.5;
          const activeRed = k >= 1 && isLit;
          const activeAmber = k === 0 && isJumpErr && Math.sin(t * 28) > 0;

          // Bezel recess
          g.fillStyle = '#07080a';
          g.beginPath();
          g.arc(lx, ly, lensR + 4, 0, Math.PI * 2);
          g.fill();

          if (activeRed) {
            g.save();
            g.shadowColor = '#ef4444';
            g.shadowBlur = 28;
            const rad = g.createRadialGradient(lx - lensR * 0.2, ly - lensR * 0.2, 2, lx, ly, lensR);
            rad.addColorStop(0, '#fecaca');
            rad.addColorStop(0.35, '#ef4444');
            rad.addColorStop(1, '#991b1b');
            g.fillStyle = rad;
            g.beginPath();
            g.arc(lx, ly, lensR, 0, Math.PI * 2);
            g.fill();
            g.restore();
          } else if (activeAmber) {
            g.save();
            g.shadowColor = '#f59e0b';
            g.shadowBlur = 20;
            g.fillStyle = '#f59e0b';
            g.beginPath();
            g.arc(lx, ly, lensR * 0.82, 0, Math.PI * 2);
            g.fill();
            g.restore();
          } else {
            g.fillStyle = k === 0 ? '#181414' : '#261417';
            g.beginPath();
            g.arc(lx, ly, k === 0 ? lensR * 0.82 : lensR, 0, Math.PI * 2);
            g.fill();
          }

          // Subtle glass crescent reflection
          g.fillStyle = 'rgba(255,255,255,0.16)';
          g.beginPath();
          g.arc(lx - lensR * 0.26, ly - lensR * 0.28, lensR * 0.22, 0, Math.PI * 2);
          g.fill();
        }
      }

      // 5. Center status / reaction readout
      const msgY = gantryY + 20 + podH + 34;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (phase === 'countdown' || phase === 'holding') {
        g.font = `700 15px ${FONT_UI}`;
        g.fillStyle = phase === 'holding' ? '#f87171' : '#94a3b8';
        g.fillText(phase === 'holding' ? '五灯全亮 · 屏息等待熄灭...' : '发车程序启动 · 切勿抢跑', W * 0.5, msgY);
      } else if (phase === 'lights_out') {
        g.font = `900 28px ${FONT_MONO}`;
        g.fillStyle = '#22c55e';
        g.shadowColor = 'rgba(34,197,94,0.7)';
        g.shadowBlur = 18;
        g.fillText('GO! GO! GO! 立即弹射!', W * 0.5, msgY);
        g.shadowBlur = 0;
      } else if (phase === 'result' && lastOutcome) {
        g.font = `900 28px ${FONT_MONO}`;
        g.fillStyle = lastOutcome.color;
        g.shadowColor = lastOutcome.color;
        g.shadowBlur = 14;
        g.fillText(lastOutcome.label, W * 0.5, msgY);
        g.shadowBlur = 0;

        g.font = `600 13px ${FONT_UI}`;
        g.fillStyle = '#cbd5e1';
        const sub = lastOutcome.isJump
          ? `提前约 ${lastOutcome.earlyMs} ms · 记入 +${JUMP_PENALTY_MS} ms 罚时`
          : (round + 1 < TOTAL_ROUNDS ? '准备下一轮发车...' : '正在汇总 5 轮遥测数据...');
        g.fillText(sub, W * 0.5, msgY + 28);
      }

      // 6. Bottom F1 Steering-Wheel Telemetry & Nosecone Silhouette
      const carY = H * 0.85 - carLaunchProgress * 36;
      const carX = W * 0.5;
      // Tire smoke & sparks behind car
      particles.forEach((p) => {
        const a = 1 - p.life / p.maxLife;
        g.globalAlpha = a;
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
      });
      g.globalAlpha = 1;

      // Stylized F1 cockpit / front wing telemetry graphic
      g.save();
      g.translate(carX, carY);
      // Front wing
      g.fillStyle = '#1f242d';
      g.strokeStyle = '#ef4444';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-78, 12); g.lineTo(-42, 0); g.lineTo(42, 0); g.lineTo(78, 12);
      g.lineTo(74, 22); g.lineTo(-74, 22); g.closePath();
      g.fill(); g.stroke();
      // Tires
      g.fillStyle = '#090a0d';
      drawRoundRect(-68, -16, 20, 32, 4); g.fill();
      drawRoundRect(48, -16, 20, 32, 4); g.fill();
      // Nosecone
      g.fillStyle = '#ef4444';
      g.beginPath();
      g.moveTo(-14, 18); g.lineTo(-7, -26); g.lineTo(7, -26); g.lineTo(14, 18);
      g.closePath(); g.fill();
      // Halo & cockpit
      g.fillStyle = '#111317';
      g.beginPath();
      g.ellipse(0, 6, 9, 14, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // RPM LED Shift-light bar at very bottom
      const ledCount = 15;
      const ledBarW = Math.min(300, W * 0.64);
      const ledStartX = (W - ledBarW) * 0.5;
      const ledY = H - 24;
      const litLeds = Math.round(rpm * ledCount);
      for (let i = 0; i < ledCount; i++) {
        const lx = ledStartX + (i / (ledCount - 1)) * ledBarW;
        const on = i < litLeds;
        const col = i < 5 ? '#22c55e' : i < 10 ? '#ef4444' : '#3b82f6';
        g.fillStyle = on ? col : 'rgba(255,255,255,0.1)';
        g.beginPath();
        g.arc(lx, ledY, 4.2, 0, Math.PI * 2);
        g.fill();
      }

      // Flash overlay
      if (flashAlpha > 0.01 && flashColor) {
        g.fillStyle = flashColor;
        g.globalAlpha = flashAlpha;
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 1;
      }

      g.restore();
    }

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    showOverlay('ready');
    ctx.setHudInfo('五灯熄灭刹那按空格 / 点击');

    return {
      restart() {
        startMatch();
      },
      destroy() {
        // All listeners, timers, RAF and overlay auto-cleaned by ctx
      },
    };
  },
};
