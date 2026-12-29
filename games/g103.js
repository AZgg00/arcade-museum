// g103 - 无菌手术台避颤 (Steady Scalpel Reflex)
// Visual Style: 极简医疗蓝白无菌室 (几何与极简)
// Palette: ['#ecfeff', '#0284c7', '#e11d48']

export default {
  id: 'g103',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#ecfeff';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_UI = '"SF Pro Display", "PingFang SC", "Helvetica Neue", system-ui, sans-serif';
    const FONT_MONO = '"JetBrains Mono", "SF Mono", "Menlo", monospace';

    const STAGES = [
      {
        num: 1,
        name: '浅表神经线',
        widthRatio: 0.068,
        alertMin: 2.8,
        alertMax: 4.4,
        feintChance: 0,
        curve: (u) => Math.sin(u * Math.PI * 2) * 0.16,
      },
      {
        num: 2,
        name: '动脉并行段',
        widthRatio: 0.056,
        alertMin: 2.3,
        alertMax: 3.9,
        feintChance: 0.28,
        curve: (u) => Math.sin(u * Math.PI * 3) * 0.19 + Math.cos(u * Math.PI * 1.5) * 0.05,
      },
      {
        num: 3,
        name: '深层微创通道',
        widthRatio: 0.048,
        alertMin: 1.9,
        alertMax: 3.4,
        feintChance: 0.36,
        curve: (u) => Math.sin(u * Math.PI * 4) * 0.15 + Math.sin(u * Math.PI * 1.5) * 0.12,
      },
    ];

    const ALERT_WINDOW_MS = 820;

    // State
    let phase = 'ready'; // 'ready' | 'arming' | 'tracing' | 'stage_clear' | 'summary'
    let stageIdx = 0;
    let score = 0;
    let bestScore = ctx.getBestScore() || 0;
    let stability = 100;
    let progressU = 0;
    let precisionAccum = 0;
    let precisionSamples = 0;
    let wallCooldown = 0;
    let stageClearTimer = 0;

    // Alert / Hemostasis Reflex state
    let alertActive = false;
    let alertStart = 0;
    let alertCountdown = 2.8;
    let alertAnchor = { x: 0, y: 0 };
    let feintPingTimer = 0;
    let freezeClampTimer = 0;
    let reactionTimes = [];
    let missedAlerts = 0;
    let falseClamps = 0;

    // Pointer / Scalpel
    let pointer = { x: W * 0.12, y: H * 0.56, active: false };
    let trail = [];

    // ECG monitor buffer
    const ecgPoints = new Array(120).fill(0);
    let ecgPhase = 0;
    let ecgStepAccum = 0;
    let heartBpm = 72;

    // Juice
    let shake = 0;
    let hitStop = 0;
    let flashColor = null;
    let flashAlpha = 0;
    let callout = null; // { text, sub, color, life, maxLife }
    let rings = [];
    let sparks = [];

    // Overlay DOM
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:10; font-family:${FONT_UI};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // Mobile / Trackpad Hemostasis tactile button (visible during tracing)
    const clampBtn = document.createElement('button');
    clampBtn.textContent = '止血钳 [SPACE]';
    clampBtn.style.cssText = `
      position:absolute; right:18px; bottom:18px; z-index:8;
      background:#0284c7; color:#fff; border:2px solid #0369a1; border-radius:8px;
      padding:9px 16px; font-family:${FONT_MONO}; font-size:12px; font-weight:800;
      letter-spacing:1px; cursor:pointer; display:none;
      box-shadow: 0 6px 16px rgba(2,132,199,0.28);
    `;
    container.appendChild(clampBtn);
    ctx.addCleanup(() => clampBtn.remove());
    clampBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      triggerHemostasis();
    });

    function getPathPoint(u, sIdx = stageIdx) {
      const st = STAGES[Math.min(sIdx, STAGES.length - 1)];
      const startX = W * 0.11;
      const endX = W * 0.89;
      const baseY = H * 0.56;
      const ampY = Math.min(H * 0.58, 320);
      return {
        x: lerp(startX, endX, clamp(u, 0, 1)),
        y: baseY + st.curve(clamp(u, 0, 1)) * ampY,
      };
    }

    function getHalfWidth(sIdx = stageIdx) {
      const st = STAGES[Math.min(sIdx, STAGES.length - 1)];
      return clamp(Math.min(W, H) * st.widthRatio, 19, 34);
    }

    function setCallout(text, sub, color, dur = 1.25) {
      callout = { text, sub, color, life: 0, maxLife: dur };
    }

    function spawnRing(x, y, color, maxR = 68) {
      rings.push({ x, y, r: 8, maxR, color, life: 0, maxLife: 0.48 });
    }

    function spawnSparks(x, y, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 140;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2 + Math.random() * 2.5,
          color,
          life: 0,
          maxLife: 0.3 + Math.random() * 0.25,
        });
      }
    }

    function getRank(finalScore, avgRt, completed) {
      if (!completed) return { grade: 'C', title: '手术中断 · 需加强稳手训练', color: '#e11d48' };
      if (finalScore >= 2400 && (avgRt === null || avgRt <= 280)) return { grade: 'S', title: '显微外科主刀圣手', color: '#0284c7' };
      if (finalScore >= 1750) return { grade: 'A', title: '资深主任医师', color: '#0ea5e9' };
      if (finalScore >= 1150) return { grade: 'B', title: '标准外科住院总医', color: '#0d9488' };
      return { grade: 'C', title: '见习手术助手', color: '#64748b' };
    }

    function scheduleNextAlert() {
      const st = STAGES[stageIdx];
      alertCountdown = st.alertMin + Math.random() * (st.alertMax - st.alertMin);
    }

    function beginStage(idx) {
      stageIdx = idx;
      progressU = 0;
      alertActive = false;
      feintPingTimer = 0;
      freezeClampTimer = 0;
      wallCooldown = 0;
      trail = [];
      phase = 'arming';
      clampBtn.style.display = 'block';
      clampBtn.style.background = '#0284c7';
      clampBtn.style.borderColor = '#0369a1';
      scheduleNextAlert();
      ctx.setHudInfo(`阶段 ${idx + 1}/3 · 将光标移至蓝色落刀点开始`);
    }

    function startOperation() {
      score = 0;
      stability = 100;
      precisionAccum = 0;
      precisionSamples = 0;
      reactionTimes = [];
      missedAlerts = 0;
      falseClamps = 0;
      rings = [];
      sparks = [];
      shake = 0;
      hitStop = 0;
      flashAlpha = 0;
      callout = null;
      showOverlay('playing');
      ctx.reportState('playing');
      beginStage(0);
    }

    function finishOperation(completed) {
      phase = 'summary';
      alertActive = false;
      clampBtn.style.display = 'none';
      const avgRt = reactionTimes.length
        ? Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length)
        : null;
      const fastRt = reactionTimes.length ? Math.min(...reactionTimes) : null;
      const precisionPct = precisionSamples > 0
        ? Math.round((precisionAccum / precisionSamples) * 100)
        : 100;
      if (completed) {
        score += Math.round(stability * 5 + precisionPct * 4);
      }
      const finalScore = Math.max(0, Math.round(score));
      const rank = getRank(finalScore, avgRt, completed);

      ctx.reportScore(finalScore);
      bestScore = Math.max(bestScore, ctx.getBestScore() || finalScore);
      ctx.reportState(completed ? 'won' : 'gameover');
      ctx.setHudInfo(completed ? `手术完成 · ${finalScore} 分 (${rank.grade})` : `术台失稳 · ${finalScore} 分`);
      ctx.audio.sfx(completed ? 'win' : 'lose', 'default');
      showOverlay('summary', { completed, finalScore, avgRt, fastRt, precisionPct, rank });
    }

    function triggerHemostasis() {
      if (phase === 'ready' || phase === 'summary') {
        ctx.audio.sfx('click', 'default');
        startOperation();
        return;
      }
      if (phase !== 'tracing') return;

      if (alertActive) {
        const rt = Math.max(1, Math.round(performance.now() - alertStart));
        alertActive = false;
        reactionTimes.push(rt);
        freezeClampTimer = 0.28;
        clampBtn.style.background = '#0284c7';
        clampBtn.style.borderColor = '#0369a1';
        scheduleNextAlert();

        let bonus = 60;
        let label = '勉强止血';
        let col = '#0d9488';
        if (rt < 240) {
          bonus = 320;
          label = '闪电止血! ⚡';
          col = '#0284c7';
          stability = Math.min(100, stability + 5);
          hitStop = 0.048;
          shake = 7;
        } else if (rt < 380) {
          bonus = 220;
          label = '精准急停! 🔥';
          col = '#0284c7';
          stability = Math.min(100, stability + 2);
          hitStop = 0.032;
          shake = 4.5;
        } else if (rt < 560) {
          bonus = 130;
          label = '成功止血';
          col = '#0369a1';
          shake = 3;
        }

        score += bonus;
        flashColor = '#0284c7';
        flashAlpha = 0.16;
        spawnRing(alertAnchor.x, alertAnchor.y, '#0284c7', 74);
        spawnSparks(alertAnchor.x, alertAnchor.y, '#0284c7', 18);
        ctx.audio.playTone(1046, 0.08, 'sine', 0.22);
        ctx.audio.playTone(1568, 0.12, 'triangle', 0.18);
        setCallout(`${rt} ms · ${label}`, `+${bonus} 精密分`, col, 1.35);
        ctx.setHudInfo(`止血成功 ${rt} ms · 稳定度 ${Math.round(stability)}%`);
      } else {
        // False clamp!
        falseClamps++;
        score = Math.max(0, score - 50);
        stability = Math.max(0, stability - 6);
        shake = 6;
        flashColor = '#e11d48';
        flashAlpha = 0.15;
        ctx.audio.playTone(260, 0.12, 'sawtooth', 0.16, 170);
        setCallout('误触止血钳!', feintPingTimer > 0 ? '蓝灯为平稳校准信号 · 勿按' : '未出现红警 · -50 分', '#e11d48', 1.15);
        if (stability <= 0) finishOperation(false);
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
        background: rgba(255, 255, 255, 0.96);
        border: 2px solid #0284c7;
        box-shadow: 0 18px 46px rgba(2, 132, 199, 0.18);
        border-radius: 10px;
        padding: 24px 28px;
        color: #0f172a;
        max-width: 450px;
        width: 90%;
        text-align: center;
      `;

      if (mode === 'ready') {
        card.innerHTML = `
          <div style="display:inline-flex;align-items:center;gap:6px;background:#ecfeff;border:1px solid #0284c7;color:#0284c7;padding:3px 10px;border-radius:99px;font-family:${FONT_MONO};font-size:11px;font-weight:700;letter-spacing:1.5px;margin-bottom:10px;">
            + STERILE OR · MICRO-SURGERY #103
          </div>
          <h2 style="margin:0 0 8px;font-size:28px;font-weight:900;color:#0c4a6e;letter-spacing:1.5px;">无菌手术台避颤</h2>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.75;color:#334155;">
            <b>双重神经考验：</b><br/>
            1. 移动鼠标/手指沿<span style="color:#0284c7;font-weight:700;">蓝色神经通路</span>平稳前行，切忌碰壁。<br/>
            2. 当<span style="color:#e11d48;font-weight:700;">红色血管突跳警报</span>闪现时，立即按 <kbd style="background:#f1f5f9;border:1px solid #94a3b8;border-radius:4px;padding:1px 6px;font-family:${FONT_MONO};">SPACE</kbd> 毫秒急停止血！<br/>
            <span style="color:#0369a1;">（后两阶段含蓝色平稳心跳干扰信号，请勿误按）</span>
          </p>
          <div style="display:flex;justify-content:center;gap:14px;font-family:${FONT_MONO};font-size:11px;color:#0369a1;background:#f0f9ff;padding:8px;border-radius:6px;margin-bottom:18px;">
            <span>3 阶微创手术</span>
            <span>|</span>
            <span>&lt;240ms 闪电止血</span>
          </div>
          <button id="g103-start" style="
            background:#0284c7; color:#fff; border:none; padding:11px 32px; border-radius:7px;
            font-size:15px; font-weight:800; letter-spacing:2px; cursor:pointer;
            box-shadow:0 6px 18px rgba(2,132,199,0.35);
          ">进入无菌手术室 [SPACE]</button>
        `;
      } else {
        const { completed, finalScore, avgRt, fastRt, precisionPct, rank } = data;
        card.innerHTML = `
          <div style="font-family:${FONT_MONO};font-size:11px;letter-spacing:2px;color:${completed ? '#0284c7' : '#e11d48'};font-weight:700;">
            ${completed ? 'OPERATION COMPLETE · POST-OP REPORT' : 'OPERATION ABORTED · STABILITY LOST'}
          </div>
          <div style="display:inline-flex;align-items:baseline;gap:10px;margin:6px 0 8px;">
            <span style="font-family:${FONT_MONO};font-size:42px;font-weight:900;color:${rank.color};line-height:1;">${rank.grade}</span>
            <span style="font-size:17px;font-weight:800;color:#0f172a;">${rank.title}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:10px 0 16px;padding:12px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;">
            <div><div style="font-size:11px;color:#64748b;">手术总评分</div><div style="font-family:${FONT_MONO};font-size:22px;font-weight:900;color:#0284c7;">${finalScore}</div></div>
            <div><div style="font-size:11px;color:#64748b;">历史最高</div><div style="font-family:${FONT_MONO};font-size:22px;font-weight:900;color:#0f172a;">${bestScore}</div></div>
            <div><div style="font-size:11px;color:#64748b;">止血均速 / 最快</div><div style="font-family:${FONT_MONO};font-size:15px;font-weight:800;color:#e11d48;">${avgRt ? avgRt + 'ms' : '--'} / ${fastRt ? fastRt + 'ms' : '--'}</div></div>
            <div><div style="font-size:11px;color:#64748b;">走线精度 / 稳定度</div><div style="font-family:${FONT_MONO};font-size:15px;font-weight:800;color:#0369a1;">${precisionPct}% / ${Math.round(stability)}%</div></div>
          </div>
          <button id="g103-again" style="
            background:${completed ? '#0284c7' : '#e11d48'}; color:#fff; border:none;
            padding:10px 30px; border-radius:7px; font-size:15px; font-weight:800;
            letter-spacing:2px; cursor:pointer; box-shadow:0 6px 18px rgba(2,132,199,0.28);
          ">再次主刀 [SPACE]</button>
        `;
      }

      overlay.appendChild(card);
      const btn = card.querySelector('button');
      if (btn) {
        btn.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          ctx.audio.sfx('click', 'default');
          startOperation();
        });
      }
    }

    // Pointer tracking
    function updatePointerFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = clamp(e.clientX - rect.left, 0, W);
      pointer.y = clamp(e.clientY - rect.top, 0, H);
      pointer.active = true;
    }

    const onPointerMove = (e) => updatePointerFromEvent(e);
    const onPointerDown = (e) => {
      updatePointerFromEvent(e);
      if (e.button === 2 && phase === 'tracing') {
        e.preventDefault();
        triggerHemostasis();
      }
    };
    const onContextMenu = (e) => e.preventDefault();

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        triggerHemostasis();
      }
    }, 'keydown');

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // ECG procedural P-QRS-T wave value
    function sampleEcg(p) {
      const x = p % 1;
      if (x > 0.1 && x < 0.18) return Math.sin(((x - 0.1) / 0.08) * Math.PI) * 0.18;
      if (x >= 0.25 && x < 0.28) return -0.22;
      if (x >= 0.28 && x < 0.32) return 1.0;
      if (x >= 0.32 && x < 0.36) return -0.35;
      if (x >= 0.48 && x < 0.62) return Math.sin(((x - 0.48) / 0.14) * Math.PI) * 0.28;
      return 0;
    }

    function update(dt) {
      if (hitStop > 0) {
        hitStop = Math.max(0, hitStop - dt);
        return;
      }

      shake = Math.max(0, shake - dt * 32);
      flashAlpha = Math.max(0, flashAlpha - dt * 1.5);
      wallCooldown = Math.max(0, wallCooldown - dt);
      feintPingTimer = Math.max(0, feintPingTimer - dt);
      freezeClampTimer = Math.max(0, freezeClampTimer - dt);

      if (callout) {
        callout.life += dt;
        if (callout.life >= callout.maxLife) callout = null;
      }

      // Live ECG scroll
      const targetBpm = alertActive ? 168 : phase === 'tracing' ? 86 + stageIdx * 12 : 70;
      heartBpm = lerp(heartBpm, targetBpm, Math.min(1, dt * 6));
      ecgPhase += dt * (heartBpm / 60);
      ecgStepAccum += dt * 42;
      while (ecgStepAccum >= 1) {
        ecgStepAccum -= 1;
        ecgPoints.shift();
        ecgPoints.push(sampleEcg(ecgPhase) * (alertActive ? 1.25 : 1.0));
      }

      // Stage logic
      const halfW = getHalfWidth();
      const startPt = getPathPoint(0);

      if (phase === 'arming') {
        if (pointer.active && dist(pointer.x, pointer.y, startPt.x, startPt.y) <= Math.max(26, halfW + 4)) {
          phase = 'tracing';
          progressU = 0.01;
          ctx.audio.sfx('click', 'default');
          spawnRing(startPt.x, startPt.y, '#0284c7', 46);
          ctx.setHudInfo(`阶段 ${stageIdx + 1}/3 · 沿蓝线稳手推进 · 警惕红警!`);
        }
      } else if (phase === 'tracing') {
        const startX = W * 0.11;
        const endX = W * 0.89;
        const pointerU = clamp((pointer.x - startX) / (endX - startX), 0, 1);
        const pathPtAtPointer = getPathPoint(pointerU);
        const errDist = Math.abs(pointer.y - pathPtAtPointer.y);

        // Smoothly record scalpel trail
        trail.push({ x: pointer.x, y: pointer.y, life: 0 });
        if (trail.length > 26) trail.shift();

        // Advance incision smoothly when near current tip & inside channel
        const tipPt = getPathPoint(progressU);
        if (errDist <= halfW) {
          if (pointerU > progressU && pointerU - progressU < 0.14) {
            const deltaU = pointerU - progressU;
            progressU = pointerU;
            const centerAcc = 1 - errDist / halfW;
            precisionAccum += centerAcc;
            precisionSamples++;
            score += deltaU * (580 + centerAcc * 260);
          }
        } else if (wallCooldown <= 0 && dist(pointer.x, pointer.y, tipPt.x, tipPt.y) < 150) {
          // Touched sterile nerve boundary!
          wallCooldown = 0.42;
          stability = Math.max(0, stability - 16);
          shake = 10;
          flashColor = '#e11d48';
          flashAlpha = 0.24;
          spawnSparks(pointer.x, pointer.y, '#e11d48', 14);
          ctx.audio.playTone(240, 0.12, 'sawtooth', 0.2, 140);
          setCallout('手部颤抖碰壁!', '-16% 稳定度', '#e11d48', 0.95);
          ctx.setHudInfo(`碰壁警告! 稳定度 ${Math.round(stability)}%`);
          if (stability <= 0) {
            finishOperation(false);
            return;
          }
        }

        // Check stage completion
        if (progressU >= 0.985 && !alertActive) {
          score += 250;
          spawnRing(getPathPoint(1).x, getPathPoint(1).y, '#0284c7', 80);
          ctx.audio.sfx('score', 'default');
          if (stageIdx + 1 >= STAGES.length) {
            finishOperation(true);
            return;
          }
          phase = 'stage_clear';
          stageClearTimer = 1.1;
          setCallout(`第 ${stageIdx + 1} 切口圆满完成!`, '+250 精度奖励 · 准备下一阶段', '#0284c7', 1.05);
          ctx.setHudInfo(`阶段 ${stageIdx + 1} 完成!`);
          return;
        }

        // Sudden Hemorrhage Red Alert scheduler
        if (!alertActive && progressU > 0.12 && progressU < 0.88) {
          alertCountdown -= dt;
          if (alertCountdown <= 0) {
            const st = STAGES[stageIdx];
            if (Math.random() < st.feintChance) {
              // Harmless blue vital sign ping feint
              feintPingTimer = 0.95;
              ctx.audio.playTone(880, 0.07, 'sine', 0.13);
              spawnRing(tipPt.x, tipPt.y, '#38bdf8', 52);
              alertCountdown = 1.45 + Math.random() * 1.4;
            } else {
              // REAL ARTERIAL SPASM RED ALERT!
              alertActive = true;
              alertStart = performance.now();
              alertAnchor = { x: tipPt.x, y: tipPt.y - halfW - 14 };
              clampBtn.style.background = '#e11d48';
              clampBtn.style.borderColor = '#be123c';
              shake = 6;
              flashColor = '#e11d48';
              flashAlpha = 0.22;
              spawnRing(alertAnchor.x, alertAnchor.y, '#e11d48', 95);
              ctx.audio.playTone(1180, 0.09, 'square', 0.2);
              ctx.audio.playTone(880, 0.12, 'square', 0.16);
              ctx.setHudInfo('⚠ 血管突跳! 立即按 [SPACE] 急停止血!');
            }
          }
        } else if (alertActive) {
          const elapsed = performance.now() - alertStart;
          if (elapsed >= ALERT_WINDOW_MS) {
            // Missed alert!
            alertActive = false;
            missedAlerts++;
            stability = Math.max(0, stability - 24);
            shake = 14;
            flashColor = '#e11d48';
            flashAlpha = 0.38;
            clampBtn.style.background = '#0284c7';
            clampBtn.style.borderColor = '#0369a1';
            scheduleNextAlert();
            spawnSparks(alertAnchor.x, alertAnchor.y, '#e11d48', 22);
            ctx.audio.sfx('error', 'default');
            setCallout('动脉渗血! 反应超时', '-24% 稳定度', '#e11d48', 1.2);
            ctx.setHudInfo(`止血超时! 稳定度 ${Math.round(stability)}%`);
            if (stability <= 0) {
              finishOperation(false);
              return;
            }
          }
        }
      } else if (phase === 'stage_clear') {
        stageClearTimer -= dt;
        if (stageClearTimer <= 0) {
          beginStage(stageIdx + 1);
        }
      }

      // Effects
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life += dt;
        if (trail[i].life > 0.28) trail.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life += dt;
        r.r = lerp(8, r.maxR, r.life / r.maxLife);
        if (r.life >= r.maxLife) rings.splice(i, 1);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.life >= s.maxLife) sparks.splice(i, 1);
      }
    }

    function render(t) {
      const st = STAGES[Math.min(stageIdx, STAGES.length - 1)];
      const halfW = getHalfWidth();

      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // 1. Minimalist Sterile Medical Cyan-White Field
      g.fillStyle = '#ecfeff';
      g.fillRect(0, 0, W, H);

      // Clean OR overhead surgical lamp radial sheen
      const lamp = g.createRadialGradient(W * 0.5, H * 0.54, 24, W * 0.5, H * 0.54, Math.max(W, H) * 0.65);
      lamp.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      lamp.addColorStop(1, 'rgba(207, 250, 254, 0.35)');
      g.fillStyle = lamp;
      g.fillRect(0, 0, W, H);

      // Ultra-crisp sterile millimeter grid + Swiss crosshairs
      g.strokeStyle = 'rgba(2, 132, 199, 0.08)';
      g.lineWidth = 1;
      const step = 28;
      g.beginPath();
      for (let x = 0; x <= W; x += step) { g.moveTo(x, 64); g.lineTo(x, H); }
      for (let y = 64; y <= H; y += step) { g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();

      // 2. Top Swiss Vital-Sign Monitor Bar (ECG + BPM + Stability + Score)
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, 62);
      g.strokeStyle = alertActive ? '#e11d48' : 'rgba(2, 132, 199, 0.28)';
      g.lineWidth = alertActive ? 2.5 : 1.5;
      g.beginPath();
      g.moveTo(0, 62);
      g.lineTo(W, 62);
      g.stroke();

      // Left medical cross + Stage label
      g.fillStyle = alertActive ? '#e11d48' : '#0284c7';
      g.fillRect(16, 20, 14, 4);
      g.fillRect(21, 15, 4, 14);
      g.font = `800 12px ${FONT_MONO}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillStyle = '#0c4a6e';
      g.fillText(`STAGE ${st.num}/3 · ${st.name}`, 40, 14);
      g.font = `700 11px ${FONT_MONO}`;
      g.fillStyle = '#64748b';
      g.fillText(`SCORE ${Math.round(score)}`, 40, 34);

      // Center Live ECG Waveform box
      const ecgW = clamp(W * 0.32, 130, 260);
      const ecgX = (W - ecgW) * 0.5;
      g.fillStyle = alertActive ? 'rgba(225, 29, 72, 0.08)' : '#f0f9ff';
      g.strokeStyle = alertActive ? '#e11d48' : '#bae6fd';
      g.lineWidth = 1.2;
      g.beginPath();
      g.roundRect(ecgX, 10, ecgW, 42, 6);
      g.fill();
      g.stroke();

      g.strokeStyle = alertActive ? '#e11d48' : '#0284c7';
      g.lineWidth = 1.8;
      g.beginPath();
      for (let i = 0; i < ecgPoints.length; i++) {
        const px = ecgX + 8 + (i / (ecgPoints.length - 1)) * (ecgW - 16);
        const py = 34 - ecgPoints[i] * 17;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.stroke();

      // BPM badge inside ECG
      g.font = `800 10px ${FONT_MONO}`;
      g.textAlign = 'right';
      g.fillStyle = alertActive ? '#e11d48' : '#0284c7';
      g.fillText(`${Math.round(heartBpm)} BPM`, ecgX + ecgW - 8, 15);

      // Right Stability Bar
      const stabW = clamp(W * 0.2, 95, 160);
      const stabX = W - stabW - 18;
      g.font = `700 10px ${FONT_MONO}`;
      g.textAlign = 'right';
      g.fillStyle = stability <= 35 ? '#e11d48' : '#0369a1';
      g.fillText(`STABILITY ${Math.round(stability)}%`, W - 18, 15);
      g.fillStyle = '#e0f2fe';
      g.beginPath();
      g.roundRect(stabX, 32, stabW, 12, 6);
      g.fill();
      g.fillStyle = stability <= 35 ? '#e11d48' : '#0284c7';
      g.beginPath();
      g.roundRect(stabX, 32, stabW * clamp(stability / 100, 0, 1), 12, 6);
      g.fill();

      // 3. Flanking Arterial Capillaries (red pulsing danger vessels above & below corridor)
      const samples = 90;
      const vesselPulse = alertActive ? 4.5 + Math.sin(t * 36) * 3 : 1.5 + Math.sin(t * 4.5) * 0.8;
      for (const side of [-1, 1]) {
        g.strokeStyle = alertActive ? 'rgba(225, 29, 72, 0.72)' : 'rgba(225, 29, 72, 0.24)';
        g.lineWidth = alertActive ? 3.2 : 1.8;
        g.beginPath();
        for (let i = 0; i <= samples; i++) {
          const u = i / samples;
          const pt = getPathPoint(u);
          const offset = side * (halfW + 14 - (alertActive ? vesselPulse * 0.8 : 0)) + Math.sin(u * 24 + t * 3) * 2;
          if (i === 0) g.moveTo(pt.x, pt.y + offset);
          else g.lineTo(pt.x, pt.y + offset);
        }
        g.stroke();
      }

      // 4. Precision Nerve Corridor (Outer sterile sleeve + crisp borders + completed path)
      g.lineCap = 'round';
      g.lineJoin = 'round';

      // Corridor fill band
      g.strokeStyle = alertActive ? 'rgba(255, 241, 242, 0.92)' : 'rgba(255, 255, 255, 0.92)';
      g.lineWidth = halfW * 2;
      g.beginPath();
      for (let i = 0; i <= samples; i++) {
        const pt = getPathPoint(i / samples);
        if (i === 0) g.moveTo(pt.x, pt.y);
        else g.lineTo(pt.x, pt.y);
      }
      g.stroke();

      // Upper & Lower Corridor Boundary Walls
      g.strokeStyle = alertActive ? '#e11d48' : '#0284c7';
      g.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        g.beginPath();
        for (let i = 0; i <= samples; i++) {
          const pt = getPathPoint(i / samples);
          if (i === 0) g.moveTo(pt.x, pt.y + side * halfW);
          else g.lineTo(pt.x, pt.y + side * halfW);
        }
        g.stroke();
      }

      // Dashed ideal centerline
      g.save();
      g.setLineDash([6, 6]);
      g.strokeStyle = 'rgba(2, 132, 199, 0.35)';
      g.lineWidth = 1.4;
      g.beginPath();
      for (let i = 0; i <= samples; i++) {
        const pt = getPathPoint(i / samples);
        if (i === 0) g.moveTo(pt.x, pt.y);
        else g.lineTo(pt.x, pt.y);
      }
      g.stroke();
      g.restore();

      // Completed laser-incision cyan glow up to progressU
      if (progressU > 0.005) {
        const cutSteps = Math.max(2, Math.floor(progressU * samples));
        g.strokeStyle = '#0284c7';
        g.lineWidth = 5;
        g.beginPath();
        for (let i = 0; i <= cutSteps; i++) {
          const pt = getPathPoint((i / cutSteps) * progressU);
          if (i === 0) g.moveTo(pt.x, pt.y);
          else g.lineTo(pt.x, pt.y);
        }
        g.stroke();
      }

      // Start & End Circular Nodes
      const startPt = getPathPoint(0);
      const endPt = getPathPoint(1);
      const armPulse = phase === 'arming' ? 1 + Math.sin(t * 7) * 0.14 : 1;

      // Start node
      g.fillStyle = phase === 'arming' ? '#0284c7' : '#bae6fd';
      g.beginPath();
      g.arc(startPt.x, startPt.y, 16 * armPulse, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = phase === 'arming' ? '#ffffff' : '#0369a1';
      g.font = `800 10px ${FONT_MONO}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('START', startPt.x, startPt.y);

      // End node
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#0284c7';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(endPt.x, endPt.y, 16, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#0284c7';
      g.fillText('END', endPt.x, endPt.y);

      // Progress tip marker
      if (phase === 'tracing') {
        const tip = getPathPoint(progressU);
        g.fillStyle = 'rgba(2, 132, 199, 0.22)';
        g.beginPath();
        g.arc(tip.x, tip.y, 12, 0, Math.PI * 2);
        g.fill();
      }

      // 5. Arterial Spasm Red Alert Visual Overlay & Countdown Bar
      if (alertActive) {
        const elapsed = performance.now() - alertStart;
        const leftRatio = clamp(1 - elapsed / ALERT_WINDOW_MS, 0, 1);

        // Pulsing arterial hemorrhage beacon right next to scalpel
        const pulseR = 16 + Math.sin(t * 40) * 6;
        g.fillStyle = 'rgba(225, 29, 72, 0.28)';
        g.beginPath();
        g.arc(alertAnchor.x, alertAnchor.y, pulseR + 12, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#e11d48';
        g.beginPath();
        g.arc(alertAnchor.x, alertAnchor.y, 10, 0, Math.PI * 2);
        g.fill();

        // Prominent clinical crimson alert banner below top monitor
        const bw = Math.min(390, W * 0.86);
        const bx = (W - bw) * 0.5;
        const by = 78;
        g.fillStyle = '#e11d48';
        g.beginPath();
        g.roundRect(bx, by, bw, 46, 8);
        g.fill();

        g.fillStyle = '#ffffff';
        g.font = `900 16px ${FONT_UI}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('⚠ 血管突跳! 立即按 [SPACE] 急停止血!', W * 0.5, by + 18);

        // Urgency countdown bar inside banner
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.fillRect(bx + 14, by + 35, bw - 28, 5);
        g.fillStyle = '#ffffff';
        g.fillRect(bx + 14, by + 35, (bw - 28) * leftRatio, 5);
      } else if (feintPingTimer > 0) {
        // Harmless blue vital ping feint banner
        g.fillStyle = 'rgba(2, 132, 199, 0.12)';
        g.strokeStyle = '#0284c7';
        g.lineWidth = 1.4;
        g.beginPath();
        g.roundRect(W * 0.5 - 125, 80, 250, 32, 16);
        g.fill();
        g.stroke();
        g.fillStyle = '#0369a1';
        g.font = `700 12px ${FONT_UI}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('● 心率校准平稳 · 请勿按空格', W * 0.5, 96);
      }

      // 6. Rings & Sparks
      rings.forEach((r) => {
        g.strokeStyle = r.color;
        g.globalAlpha = 1 - r.life / r.maxLife;
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        g.stroke();
      });
      g.globalAlpha = 1;

      sparks.forEach((s) => {
        g.fillStyle = s.color;
        g.globalAlpha = 1 - s.life / s.maxLife;
        g.beginPath();
        g.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        g.fill();
      });
      g.globalAlpha = 1;

      // 7. Surgical Micro-Scalpel Reticle & Trail
      if (pointer.active && (phase === 'arming' || phase === 'tracing')) {
        if (trail.length > 1) {
          for (let i = 1; i < trail.length; i++) {
            const a = (i / trail.length) * 0.35;
            g.strokeStyle = `rgba(2, 132, 199, ${a})`;
            g.lineWidth = (i / trail.length) * 4;
            g.beginPath();
            g.moveTo(trail[i - 1].x, trail[i - 1].y);
            g.lineTo(trail[i].x, trail[i].y);
            g.stroke();
          }
        }

        const sx = pointer.x;
        const sy = pointer.y;
        const col = freezeClampTimer > 0 ? '#0d9488' : alertActive ? '#e11d48' : '#0284c7';
        g.strokeStyle = col;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(sx, sy, 11, 0, Math.PI * 2);
        g.stroke();

        // Precision crosshairs
        g.beginPath();
        g.moveTo(sx - 16, sy); g.lineTo(sx - 6, sy);
        g.moveTo(sx + 6, sy); g.lineTo(sx + 16, sy);
        g.moveTo(sx, sy - 16); g.lineTo(sx, sy - 6);
        g.moveTo(sx, sy + 6); g.lineTo(sx, sy + 16);
        g.stroke();

        g.fillStyle = col;
        g.beginPath();
        g.arc(sx, sy, 3.2, 0, Math.PI * 2);
        g.fill();
      }

      // 8. Floating Reaction / Feedback Callout
      if (callout) {
        const a = clamp(1 - Math.pow(callout.life / callout.maxLife, 2.5), 0, 1);
        g.save();
        g.globalAlpha = a;
        const cy = H - 56 - callout.life * 14;
        g.font = `900 20px ${FONT_MONO}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = callout.color;
        g.fillText(callout.text, W * 0.5, cy);
        if (callout.sub) {
          g.font = `700 12px ${FONT_UI}`;
          g.fillStyle = '#475569';
          g.fillText(callout.sub, W * 0.5, cy + 22);
        }
        g.restore();
      } else if (phase === 'arming') {
        g.font = `700 14px ${FONT_UI}`;
        g.textAlign = 'center';
        g.fillStyle = '#0369a1';
        g.fillText('将鼠标/手指移入左侧蓝色 START 落刀点开始手术', W * 0.5, H - 36);
      }

      // Flash tint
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
    ctx.setHudInfo('沿神经线平稳移动 · 红警闪现按空格止血');

    return {
      restart() {
        startOperation();
      },
      destroy() {},
    };
  },
};
