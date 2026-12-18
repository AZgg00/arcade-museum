// g102 - 实验室闪电接尺 (Falling Ruler Catch)
// Visual Style: 复古物理实验方格纸 (纸艺与印刷)
// Palette: ['#faf7ee', '#b45309', '#1e3a8a']

export default {
  id: 'g102',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#faf7ee';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_SERIF = '"Songti SC", "STSong", "Georgia", serif';
    const FONT_MONO = '"JetBrains Mono", "SF Mono", "Courier New", monospace';
    const FONT_UI = '"PingFang SC", "Helvetica Neue", system-ui, sans-serif';

    const RULER_CM = 50; // 50 cm lab ruler -> ~319 ms drop window at g = 9.81
    const PENALTY_MS = 360;

    const TRIAL_PLAN = [
      { id: 1, mat: 'wood', name: '枫木尺', en: 'MAPLE', g: 9.81, maxFeints: 0 },
      { id: 2, mat: 'wood', name: '枫木尺', en: 'MAPLE', g: 9.81, maxFeints: 1 },
      { id: 3, mat: 'brass', name: '黄铜尺', en: 'BRASS', g: 9.81, maxFeints: 1 },
      { id: 4, mat: 'brass', name: '黄铜尺', en: 'BRASS', g: 9.81, maxFeints: 2 },
      { id: 5, mat: 'glass', name: '玻璃尺', en: 'GLASS', g: 10.6, maxFeints: 2 },
    ];

    // State
    let phase = 'ready'; // 'ready' | 'poised' | 'falling' | 'result' | 'summary'
    let trialIdx = 0;
    let waitRemaining = 0;
    let feintTimes = []; // countdown timestamps within waitRemaining
    let feintAnim = 0; // 0..1 visual wobble timer
    let feintDir = 1;
    let feintTriggeredCount = 0;
    let releaseTime = 0;
    let dropCm = 0;
    let catchPinch = 0; // 0 open -> 1 pinched shut
    let clampOpen = 0; // 0 holding -> 1 released
    let resultTimer = 0;
    let lastOutcome = null; // { status: 'caught'|'flinch'|'miss', cm, ms, label, color }
    let records = [];
    let bestAvg = ctx.getBestScore() || 0;

    // Juice
    let shake = 0;
    let hitStop = 0;
    let stampPop = 0;
    let particles = [];

    // Overlay DOM
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:10; font-family:${FONT_UI};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    function getRank(avgMs, misses) {
      if (avgMs <= 165 && misses === 0) return { grade: 'S+', title: '爱因斯坦之手 · 物理奇迹', color: '#1e3a8a' };
      if (avgMs <= 198 && misses <= 1) return { grade: 'S', title: '诺贝尔精密实验员', color: '#b45309' };
      if (avgMs <= 235) return { grade: 'A', title: '金牌物理课代表', color: '#0369a1' };
      if (avgMs <= 285) return { grade: 'B', title: '标准实验助教', color: '#ca8a04' };
      return { grade: 'C', title: '仍需重新校准仪器', color: '#dc2626' };
    }

    function evaluateCatch(ms) {
      if (ms < 145) return { label: '闪电神抓! ⚡', color: '#1e3a8a' };
      if (ms < 185) return { label: '极速神经! 🔥', color: '#b45309' };
      if (ms < 225) return { label: '精准接尺', color: '#047857' };
      if (ms < 275) return { label: '稳定发挥', color: '#b45309' };
      return { label: '惊险捞住!', color: '#c2410c' };
    }

    function spawnCatchParticles(x, y, mat, success) {
      const cols = mat === 'brass'
        ? ['#b45309', '#f59e0b', '#1e3a8a']
        : mat === 'glass'
          ? ['#0284c7', '#bae6fd', '#1e3a8a']
          : ['#b45309', '#d97706', '#78350f'];
      const n = success ? 26 : 14;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * (success ? 185 : 95);
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 25,
          size: 2.2 + Math.random() * 3.5,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.35,
          color: success ? cols[i % cols.length] : '#dc2626',
        });
      }
    }

    function playMaterialSound(mat, kind) {
      if (kind === 'feint') {
        if (mat === 'brass') ctx.audio.playTone(980, 0.045, 'triangle', 0.16, 760);
        else if (mat === 'glass') ctx.audio.playTone(1760, 0.04, 'sine', 0.12, 1620);
        else ctx.audio.sfx('click', 'wood');
        return;
      }
      if (kind === 'release') {
        ctx.audio.playNoise(0.05, 0.16, 1200, 4800);
        if (mat === 'brass') ctx.audio.playTone(640, 0.06, 'sine', 0.12, 420);
        if (mat === 'glass') ctx.audio.playTone(1480, 0.06, 'sine', 0.1, 1120);
        return;
      }
      if (kind === 'catch') {
        if (mat === 'brass') {
          ctx.audio.playTone(840, 0.14, 'triangle', 0.25, 620);
          ctx.audio.sfx('rim', 'default');
        } else if (mat === 'glass') {
          ctx.audio.playTone(1520, 0.15, 'sine', 0.22, 1340);
          ctx.audio.playNoise(0.04, 0.18, 2800, 7500);
        } else {
          ctx.audio.sfx('click', 'wood');
          ctx.audio.playTone(340, 0.08, 'triangle', 0.26, 210);
        }
        return;
      }
      if (kind === 'miss') {
        ctx.audio.sfx('error', 'paper');
        ctx.audio.playTone(210, 0.2, 'sawtooth', 0.16, 110);
      }
    }

    function getLayout() {
      const rulerX = W < 620 ? W * 0.36 : W * 0.38;
      const catchY = H * 0.78;
      const topPad = Math.max(74, H * 0.13);
      const rulerPxLen = clamp(catchY - topPad - 18, 220, 390);
      const pxPerCm = rulerPxLen / RULER_CM;
      const rulerW = clamp(W * 0.075, 40, 56);
      return { rulerX, catchY, rulerPxLen, pxPerCm, rulerW };
    }

    function startTrial() {
      const plan = TRIAL_PLAN[trialIdx];
      dropCm = 0;
      catchPinch = 0;
      clampOpen = 0;
      feintAnim = 0;
      feintTriggeredCount = 0;
      lastOutcome = null;
      waitRemaining = 1.15 + Math.random() * (plan.maxFeints > 0 ? 2.15 : 1.35);

      // Schedule 0..maxFeints fakeout wobbles safely away from actual release
      feintTimes = [];
      const fCount = plan.maxFeints > 0 ? (Math.random() < 0.85 ? plan.maxFeints : 1) : 0;
      if (fCount > 0 && waitRemaining > 1.35) {
        const step = (waitRemaining - 0.85) / (fCount + 0.4);
        for (let i = 0; i < fCount; i++) {
          const ft = waitRemaining - 0.45 - i * step - Math.random() * 0.18;
          if (ft > 0.48 && ft < waitRemaining - 0.35) {
            feintTimes.push(ft);
          }
        }
      }

      phase = 'poised';
      ctx.setHudInfo(`实验 ${trialIdx + 1}/5 · ${plan.name} · 盯紧 0cm 刻度`);
    }

    function startExperiment() {
      trialIdx = 0;
      records = [];
      particles = [];
      shake = 0;
      hitStop = 0;
      showOverlay('playing');
      ctx.reportState('playing');
      startTrial();
    }

    function finishExperiment() {
      phase = 'summary';
      const avgMs = Math.round(records.reduce((s, r) => s + r.effectiveMs, 0) / records.length);
      const valid = records.filter((r) => r.status === 'caught');
      const avgCm = valid.length
        ? (valid.reduce((s, r) => s + r.cm, 0) / valid.length).toFixed(1)
        : '--';
      const bestMs = valid.length ? Math.min(...valid.map((r) => r.ms)) : null;
      const fails = records.length - valid.length;
      const rank = getRank(avgMs, fails);

      ctx.reportScore(avgMs, { lowerIsBetter: true });
      bestAvg = ctx.getBestScore() || avgMs;
      ctx.reportState('won');
      ctx.setHudInfo(`实验均速 ${avgMs} ms · ${rank.grade} 级实验员`);
      ctx.audio.sfx('win', 'default');
      showOverlay('summary', { avgMs, avgCm, bestMs, fails, rank });
    }

    function advanceAfterResult() {
      trialIdx++;
      if (trialIdx >= TRIAL_PLAN.length) {
        finishExperiment();
      } else {
        startTrial();
      }
    }

    function triggerCatch() {
      if (phase === 'ready' || phase === 'summary') {
        ctx.audio.sfx('click', 'paper');
        startExperiment();
        return;
      }
      if (phase === 'result') {
        if (resultTimer < 0.95) advanceAfterResult();
        return;
      }

      const plan = TRIAL_PLAN[trialIdx];
      const { rulerX, catchY } = getLayout();

      if (phase === 'poised') {
        // Flinched before drop!
        const fellForFeint = feintAnim > 0.05 || feintTriggeredCount > 0;
        phase = 'result';
        resultTimer = 1.5;
        catchPinch = 1;
        shake = 14;
        hitStop = 0.04;
        stampPop = 1;
        playMaterialSound(plan.mat, 'miss');
        spawnCatchParticles(rulerX, catchY, plan.mat, false);

        lastOutcome = {
          status: 'flinch',
          cm: 0,
          ms: null,
          label: fellForFeint ? '假动作上当! 空抓' : '提前空抓! 犯规',
          color: '#dc2626',
        };
        records.push({
          trial: trialIdx + 1,
          matName: plan.name,
          status: 'flinch',
          cm: null,
          ms: null,
          effectiveMs: PENALTY_MS,
        });
        ctx.setHudInfo(`实验 ${trialIdx + 1} 空抓 (+${PENALTY_MS}ms)`);
        return;
      }

      if (phase === 'falling') {
        const elapsedMs = Math.max(1, Math.round(performance.now() - releaseTime));
        const tSec = elapsedMs / 1000;
        const exactCm = 0.5 * plan.g * 100 * tSec * tSec;

        if (exactCm > RULER_CM) {
          handleMiss();
          return;
        }

        dropCm = exactCm;
        catchPinch = 1;
        phase = 'result';
        resultTimer = 1.65;
        hitStop = elapsedMs < 210 ? 0.05 : 0.03;
        shake = elapsedMs < 190 ? 10 : 5;
        stampPop = 1;

        const verdict = evaluateCatch(elapsedMs);
        playMaterialSound(plan.mat, 'catch');
        if (elapsedMs < 190) ctx.audio.sfx('score', 'default');
        spawnCatchParticles(rulerX, catchY, plan.mat, true);

        lastOutcome = {
          status: 'caught',
          cm: exactCm,
          ms: elapsedMs,
          label: `${exactCm.toFixed(1)} cm · ${elapsedMs} ms · ${verdict.label}`,
          color: verdict.color,
        };
        records.push({
          trial: trialIdx + 1,
          matName: plan.name,
          status: 'caught',
          cm: exactCm,
          ms: elapsedMs,
          effectiveMs: elapsedMs,
        });
        ctx.setHudInfo(`接住! ${exactCm.toFixed(1)} cm (${elapsedMs} ms)`);
      }
    }

    function handleMiss() {
      const plan = TRIAL_PLAN[trialIdx];
      phase = 'result';
      resultTimer = 1.5;
      shake = 11;
      stampPop = 1;
      playMaterialSound(plan.mat, 'miss');
      lastOutcome = {
        status: 'miss',
        cm: RULER_CM,
        ms: null,
        label: '尺子脱手滑落! MISSED',
        color: '#dc2626',
      };
      records.push({
        trial: trialIdx + 1,
        matName: plan.name,
        status: 'miss',
        cm: null,
        ms: null,
        effectiveMs: PENALTY_MS,
      });
      ctx.setHudInfo(`实验 ${trialIdx + 1} 脱手 (+${PENALTY_MS}ms)`);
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
        background: rgba(250, 247, 238, 0.96);
        border: 2px solid #1e3a8a;
        box-shadow: 6px 6px 0 rgba(30, 58, 138, 0.22), 0 14px 34px rgba(0,0,0,0.14);
        padding: 24px 28px;
        color: #1e293b;
        max-width: 445px;
        width: 90%;
        text-align: center;
      `;

      if (mode === 'ready') {
        card.innerHTML = `
          <div style="display:inline-block;border:1.5px solid #b45309;color:#b45309;padding:2px 10px;font-family:${FONT_MONO};font-size:11px;letter-spacing:2px;margin-bottom:8px;font-weight:700;">
            PHYSICS LAB NO.102 · FREE FALL
          </div>
          <h2 style="margin:0 0 8px;font-family:${FONT_SERIF};font-size:29px;font-weight:900;color:#1e3a8a;letter-spacing:2px;">实验室闪电接尺</h2>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.75;color:#334155;">
            经典自由落体神经反应实验：盯紧 <b>0 cm</b> 夹爪基准线。<br/>
            在尺子<span style="color:#b45309;font-weight:700;">真正向下坠落的瞬间</span>按下 <kbd style="background:#e2e8f0;border:1px solid #94a3b8;border-radius:3px;padding:1px 6px;font-family:${FONT_MONO};">SPACE</kbd> 或点击抓握！<br/>
            <span style="color:#dc2626;">注意：黄铜尺与玻璃尺会触发夹具假动作晃动，切勿被骗！</span>
          </p>
          <div style="display:flex;justify-content:center;gap:12px;font-family:${FONT_MONO};font-size:11px;color:#1e3a8a;background:rgba(30,58,138,0.06);padding:8px;margin-bottom:18px;border:1px dashed rgba(30,58,138,0.3);">
            <span>d = ½gt²</span>
            <span>|</span>
            <span>枫木 → 黄铜 → 玻璃尺</span>
            <span>|</span>
            <span>5 轮测试</span>
          </div>
          <button id="g102-start" style="
            background:#1e3a8a; color:#faf7ee; border:none; padding:11px 32px;
            font-size:15px; font-weight:800; letter-spacing:2px; cursor:pointer;
            box-shadow: 4px 4px 0 #b45309;
          ">开始实验 [SPACE]</button>
        `;
      } else {
        const { avgMs, avgCm, bestMs, rank } = data;
        const rows = records.map((r) => {
          const ok = r.status === 'caught';
          const text = ok ? `${r.cm.toFixed(1)} cm · ${r.ms} ms` : (r.status === 'flinch' ? '假动作空抓' : '脱手滑落');
          const col = ok ? (r.ms < 190 ? '#1e3a8a' : '#b45309') : '#dc2626';
          return `
            <div style="display:flex;justify-content:space-between;font-family:${FONT_MONO};font-size:12px;padding:4px 6px;border-bottom:1px dashed rgba(30,58,138,0.18);">
              <span style="color:#475569;">#${r.trial} ${r.matName}</span>
              <span style="color:${col};font-weight:700;">${text}</span>
            </div>`;
        }).join('');

        card.innerHTML = `
          <div style="font-family:${FONT_MONO};font-size:11px;letter-spacing:2px;color:#b45309;font-weight:700;">LAB REPORT · 5-TRIAL ANALYSIS</div>
          <div style="display:inline-flex;align-items:baseline;gap:10px;margin:4px 0 8px;">
            <span style="font-family:${FONT_MONO};font-size:40px;font-weight:900;color:${rank.color};line-height:1;">${rank.grade}</span>
            <span style="font-family:${FONT_SERIF};font-size:17px;font-weight:900;color:#1e293b;">${rank.title}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0 12px;padding:10px;background:rgba(30,58,138,0.06);border:1px solid rgba(30,58,138,0.2);">
            <div><div style="font-size:11px;color:#64748b;">平均反应</div><div style="font-family:${FONT_MONO};font-size:19px;font-weight:900;color:#1e3a8a;">${avgMs}ms</div></div>
            <div><div style="font-size:11px;color:#64748b;">平均刻度</div><div style="font-family:${FONT_MONO};font-size:19px;font-weight:900;color:#b45309;">${avgCm}cm</div></div>
            <div><div style="font-size:11px;color:#64748b;">最快 / 最佳</div><div style="font-family:${FONT_MONO};font-size:14px;font-weight:800;color:#0f172a;margin-top:4px;">${bestMs ? bestMs + 'ms' : '--'} / ${bestAvg}ms</div></div>
          </div>
          <div style="margin:0 0 16px;text-align:left;background:#fffdf8;border:1px solid rgba(30,58,138,0.18);padding:6px 8px;">${rows}</div>
          <button id="g102-again" style="
            background:#b45309; color:#faf7ee; border:none; padding:10px 30px;
            font-size:15px; font-weight:800; letter-spacing:2px; cursor:pointer;
            box-shadow: 4px 4px 0 #1e3a8a;
          ">重做实验 [SPACE]</button>
        `;
      }

      overlay.appendChild(card);
      const btn = card.querySelector('button');
      if (btn) {
        btn.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          ctx.audio.sfx('click', 'paper');
          startExperiment();
        });
      }
    }

    // Input
    const onPointerDown = (e) => {
      if (phase === 'ready' || phase === 'summary') return;
      e.preventDefault();
      triggerCatch();
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') {
        e.preventDefault();
        if (e.repeat) return;
        triggerCatch();
      }
    }, 'keydown');

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    function update(dt) {
      if (hitStop > 0) {
        hitStop = Math.max(0, hitStop - dt);
        return;
      }

      shake = Math.max(0, shake - dt * 34);
      feintAnim = Math.max(0, feintAnim - dt * 3.6);
      stampPop = Math.max(0, stampPop - dt * 2.8);

      const plan = TRIAL_PLAN[Math.min(trialIdx, TRIAL_PLAN.length - 1)];

      if (phase === 'poised') {
        waitRemaining -= dt;
        // Trigger scheduled fakeout clamp wobble
        for (let i = feintTimes.length - 1; i >= 0; i--) {
          if (waitRemaining <= feintTimes[i]) {
            feintTimes.splice(i, 1);
            feintAnim = 1;
            feintDir = Math.random() < 0.5 ? -1 : 1;
            feintTriggeredCount++;
            playMaterialSound(plan.mat, 'feint');
          }
        }
        if (waitRemaining <= 0) {
          phase = 'falling';
          releaseTime = performance.now();
          clampOpen = 1;
          feintAnim = 0;
          playMaterialSound(plan.mat, 'release');
          ctx.setHudInfo(`下落中! 立即抓握!`);
        }
      } else if (phase === 'falling') {
        const tSec = (performance.now() - releaseTime) / 1000;
        dropCm = 0.5 * plan.g * 100 * tSec * tSec;
        if (dropCm > RULER_CM + 4) {
          handleMiss();
        }
      } else if (phase === 'result') {
        resultTimer -= dt;
        if (lastOutcome && lastOutcome.status === 'miss') {
          dropCm += dt * 140;
        }
        if (resultTimer <= 0) {
          advanceAfterResult();
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life >= p.maxLife) particles.splice(i, 1);
      }
    }

    function drawRuler(plan, rulerX, catchY, rulerPxLen, pxPerCm, rulerW) {
      const dropPx = dropCm * pxPerCm;
      const bottomY = catchY + dropPx;
      const topY = bottomY - rulerPxLen;

      g.save();
      // Pivot around top clamp during feint wobble (purely angular + horizontal shudder, NEVER drops vertically!)
      const wobbleAngle = feintAnim > 0 ? Math.sin(feintAnim * Math.PI * 3) * 0.048 * feintAnim * feintDir : 0;
      const wobbleX = feintAnim > 0 ? Math.sin(feintAnim * Math.PI * 5) * 3.5 * feintAnim : 0;
      g.translate(rulerX + wobbleX, topY);
      g.rotate(wobbleAngle);

      const x0 = -rulerW * 0.5;
      const y0 = 0;

      // Soft drop shadow on graph paper
      g.fillStyle = 'rgba(30, 41, 59, 0.14)';
      g.fillRect(x0 + 5, y0 + 5, rulerW, rulerPxLen);

      // Material fill
      if (plan.mat === 'wood') {
        const grad = g.createLinearGradient(x0, 0, x0 + rulerW, 0);
        grad.addColorStop(0, '#d99b52');
        grad.addColorStop(0.45, '#e8b974');
        grad.addColorStop(1, '#b4722c');
        g.fillStyle = grad;
        g.fillRect(x0, y0, rulerW, rulerPxLen);
        // Wood grain lines
        g.strokeStyle = 'rgba(120, 53, 15, 0.16)';
        g.lineWidth = 1;
        for (let gx = x0 + 6; gx < x0 + rulerW - 4; gx += 7) {
          g.beginPath();
          g.moveTo(gx, y0);
          g.lineTo(gx + Math.sin(gx) * 2, y0 + rulerPxLen);
          g.stroke();
        }
        g.strokeStyle = '#78350f';
        g.lineWidth = 1.6;
        g.strokeRect(x0, y0, rulerW, rulerPxLen);
      } else if (plan.mat === 'brass') {
        const grad = g.createLinearGradient(x0, 0, x0 + rulerW, 0);
        grad.addColorStop(0, '#92400e');
        grad.addColorStop(0.28, '#f59e0b');
        grad.addColorStop(0.55, '#fde68a');
        grad.addColorStop(0.8, '#b45309');
        grad.addColorStop(1, '#78350f');
        g.fillStyle = grad;
        g.fillRect(x0, y0, rulerW, rulerPxLen);
        g.strokeStyle = '#451a03';
        g.lineWidth = 1.6;
        g.strokeRect(x0, y0, rulerW, rulerPxLen);
      } else {
        // Borosilicate optical glass
        const grad = g.createLinearGradient(x0, 0, x0 + rulerW, 0);
        grad.addColorStop(0, 'rgba(186, 230, 253, 0.42)');
        grad.addColorStop(0.5, 'rgba(240, 249, 255, 0.62)');
        grad.addColorStop(1, 'rgba(125, 211, 252, 0.36)');
        g.fillStyle = grad;
        g.fillRect(x0, y0, rulerW, rulerPxLen);
        // Diagonal specular bands
        g.save();
        g.beginPath();
        g.rect(x0, y0, rulerW, rulerPxLen);
        g.clip();
        g.fillStyle = 'rgba(255,255,255,0.45)';
        for (let sy = 20; sy < rulerPxLen; sy += 78) {
          g.beginPath();
          g.moveTo(x0 - 10, sy);
          g.lineTo(x0 + rulerW + 10, sy - 22);
          g.lineTo(x0 + rulerW + 10, sy - 10);
          g.lineTo(x0 - 10, sy + 12);
          g.closePath();
          g.fill();
        }
        g.restore();
        g.strokeStyle = '#0284c7';
        g.lineWidth = 1.5;
        g.strokeRect(x0, y0, rulerW, rulerPxLen);
      }

      // Graduation ticks: 0 cm at bottom (y0 + rulerPxLen), 50 cm at top (y0)
      const tickCol = plan.mat === 'glass' ? '#0c4a6e' : '#1e293b';
      g.strokeStyle = tickCol;
      g.fillStyle = tickCol;
      g.font = `700 10px ${FONT_MONO}`;
      g.textAlign = 'right';
      g.textBaseline = 'middle';

      for (let cm = 0; cm <= RULER_CM; cm++) {
        const ty = y0 + rulerPxLen - cm * pxPerCm;
        const isMajor = cm % 5 === 0;
        const len = isMajor ? rulerW * 0.38 : rulerW * 0.2;
        g.lineWidth = isMajor ? 1.4 : 0.9;
        g.beginPath();
        g.moveTo(x0, ty);
        g.lineTo(x0 + len, ty);
        g.stroke();

        // Right edge minor ticks
        g.beginPath();
        g.moveTo(x0 + rulerW, ty);
        g.lineTo(x0 + rulerW - len * 0.55, ty);
        g.stroke();

        if (isMajor && cm < RULER_CM) {
          g.fillText(String(cm), x0 + rulerW - 10, ty);
        }
      }

      // Vertical stamped label
      g.save();
      g.translate(x0 + rulerW * 0.52, y0 + 26);
      g.font = `700 9px ${FONT_MONO}`;
      g.textAlign = 'center';
      g.fillStyle = plan.mat === 'glass' ? '#0369a1' : 'rgba(30, 58, 138, 0.72)';
      g.fillText(plan.en, 0, 0);
      g.restore();

      g.restore();
    }

    function render() {
      const plan = TRIAL_PLAN[Math.min(trialIdx, TRIAL_PLAN.length - 1)];
      const { rulerX, catchY, rulerPxLen, pxPerCm, rulerW } = getLayout();

      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // 1. Vintage Physics Lab Graph Paper
      ctx.styles.drawGraphPaper(g, W, H, '#faf7ee', 'rgba(30, 58, 138, 0.11)');

      // Faint vintage coffee-ring watermark on bottom right
      g.save();
      g.strokeStyle = 'rgba(180, 83, 9, 0.08)';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(W - 76, H - 56, 44, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(W - 74, H - 55, 48, 0.3, Math.PI * 1.7);
      g.stroke();
      g.restore();

      // Notebook header bar
      g.fillStyle = '#1e3a8a';
      g.font = `700 12px ${FONT_MONO}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(`LAB EXP #102 · TRIAL ${Math.min(trialIdx + 1, 5)}/5 · ${plan.name} (g=${plan.g} m/s²)`, 60, 16);

      g.strokeStyle = 'rgba(30, 58, 138, 0.32)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(56, 36);
      g.lineTo(W - 22, 36);
      g.stroke();

      // 2. Top Brass Release Clamp
      const clampY = catchY - rulerPxLen;
      const clampSpread = clampOpen * 16 + (feintAnim > 0 ? Math.abs(Math.sin(feintAnim * Math.PI * 3)) * 3.5 : 0);
      g.fillStyle = '#475569';
      g.fillRect(rulerX - 5, 36, 10, Math.max(12, clampY - 36));
      // Left & right clamp jaws
      g.fillStyle = '#b45309';
      g.strokeStyle = '#78350f';
      g.lineWidth = 1.5;
      g.fillRect(rulerX - rulerW * 0.5 - 16 - clampSpread, clampY - 8, 16, 20);
      g.strokeRect(rulerX - rulerW * 0.5 - 16 - clampSpread, clampY - 8, 16, 20);
      g.fillRect(rulerX + rulerW * 0.5 + clampSpread, clampY - 8, 16, 20);
      g.strokeRect(rulerX + rulerW * 0.5 + clampSpread, clampY - 8, 16, 20);

      // 3. Sightline at 0 cm Catch Baseline
      g.save();
      g.setLineDash([6, 5]);
      g.strokeStyle = 'rgba(220, 38, 38, 0.55)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(56, catchY);
      g.lineTo(rulerX + rulerW * 0.5 + 82, catchY);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#dc2626';
      g.font = `700 10px ${FONT_MONO}`;
      g.textAlign = 'left';
      g.textBaseline = 'bottom';
      g.fillText('0 cm 抓握基线', 60, catchY - 4);
      g.restore();

      // 4. Falling Ruler
      drawRuler(plan, rulerX, catchY, rulerPxLen, pxPerCm, rulerW);

      // 5. Left & Right Catcher Fingers / Grippers at catchY
      const jawGap = lerp(18, 0, catchPinch);
      const jawW = 36;
      const jawH = 20;
      const drawGripper = (side) => {
        const edgeX = side < 0
          ? rulerX - rulerW * 0.5 - jawGap
          : rulerX + rulerW * 0.5 + jawGap;
        const rx = side < 0 ? edgeX - jawW : edgeX;
        g.fillStyle = '#1e3a8a';
        g.beginPath();
        g.roundRect(rx, catchY - jawH * 0.5, jawW, jawH, 6);
        g.fill();
        // Rubber pad
        g.fillStyle = '#b45309';
        const padX = side < 0 ? edgeX - 7 : edgeX;
        g.fillRect(padX, catchY - jawH * 0.5 + 2, 7, jawH - 4);
      };
      drawGripper(-1);
      drawGripper(1);

      // Live drop callout on caught mark
      if (phase === 'result' && lastOutcome && lastOutcome.status === 'caught') {
        const arrowX = rulerX + rulerW * 0.5 + 46;
        g.strokeStyle = '#dc2626';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(arrowX + 36, catchY);
        g.lineTo(arrowX + 4, catchY);
        g.lineTo(arrowX + 12, catchY - 6);
        g.moveTo(arrowX + 4, catchY);
        g.lineTo(arrowX + 12, catchY + 6);
        g.stroke();

        g.fillStyle = '#dc2626';
        g.font = `900 16px ${FONT_MONO}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(`${lastOutcome.cm.toFixed(1)} cm`, arrowX + 42, catchY - 9);
        g.fillStyle = '#1e3a8a';
        g.font = `800 14px ${FONT_MONO}`;
        g.fillText(`${lastOutcome.ms} ms`, arrowX + 42, catchY + 11);
      }

      // 6. Right-hand Notebook Formula + Trial Log Card
      const panelX = Math.max(rulerX + rulerW * 0.5 + 95, W * 0.58);
      const panelW = Math.min(240, W - panelX - 20);
      if (panelW >= 150) {
        const panelY = 58;
        // Formula sketch box
        g.fillStyle = 'rgba(255, 253, 246, 0.88)';
        g.strokeStyle = 'rgba(30, 58, 138, 0.35)';
        g.lineWidth = 1.2;
        g.fillRect(panelX, panelY, panelW, 74);
        g.strokeRect(panelX, panelY, panelW, 74);

        g.fillStyle = '#1e3a8a';
        g.font = `700 11px ${FONT_MONO}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText('FREE-FALL CONVERSION', panelX + 10, panelY + 8);
        g.font = `italic 700 15px ${FONT_SERIF}`;
        g.fillStyle = '#b45309';
        g.fillText('d = ½ · g · t²', panelX + 10, panelY + 28);
        g.font = `700 12px ${FONT_MONO}`;
        g.fillStyle = '#334155';
        const curCmTxt = phase === 'falling' ? `${Math.min(dropCm, RULER_CM).toFixed(1)} cm` : (lastOutcome?.status === 'caught' ? `${lastOutcome.cm.toFixed(1)} cm` : '0.0 cm');
        g.fillText(`实时位移: ${curCmTxt}`, panelX + 10, panelY + 50);

        // 5-Trial Observation Log
        const logY = panelY + 90;
        const logH = 166;
        g.fillStyle = 'rgba(255, 253, 246, 0.88)';
        g.strokeStyle = 'rgba(30, 58, 138, 0.35)';
        g.fillRect(panelX, logY, panelW, logH);
        g.strokeRect(panelX, logY, panelW, logH);

        g.fillStyle = '#1e3a8a';
        g.font = `700 11px ${FONT_MONO}`;
        g.fillText('实验记录表 (LOG)', panelX + 10, logY + 9);

        for (let i = 0; i < TRIAL_PLAN.length; i++) {
          const ry = logY + 32 + i * 25;
          const rec = records[i];
          const isCur = i === trialIdx && phase !== 'summary' && phase !== 'ready';
          if (isCur) {
            g.fillStyle = 'rgba(180, 83, 9, 0.12)';
            g.fillRect(panelX + 4, ry - 4, panelW - 8, 22);
          }
          g.font = `700 11px ${FONT_MONO}`;
          g.textAlign = 'left';
          g.fillStyle = isCur ? '#b45309' : '#475569';
          g.fillText(`#${i + 1} ${TRIAL_PLAN[i].name}`, panelX + 10, ry + 2);

          g.textAlign = 'right';
          if (rec) {
            g.fillStyle = rec.status === 'caught' ? '#1e3a8a' : '#dc2626';
            const txt = rec.status === 'caught' ? `${rec.cm.toFixed(1)}cm/${rec.ms}ms` : (rec.status === 'flinch' ? '空抓' : '脱手');
            g.fillText(txt, panelX + panelW - 10, ry + 2);
          } else {
            g.fillStyle = '#94a3b8';
            g.fillText('--', panelX + panelW - 10, ry + 2);
          }
        }
      }

      // 7. Bottom Prompt / Stamp Banner
      const bannerY = H - 36;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (phase === 'poised') {
        g.font = `700 14px ${FONT_UI}`;
        g.fillStyle = '#1e3a8a';
        g.fillText(
          plan.maxFeints > 0 ? '凝神屏气 · 尺子下落刹那按空格/点击（警惕夹具假晃！）' : '凝神屏气 · 尺子下落刹那按空格/点击抓握',
          W * 0.5,
          bannerY
        );
      } else if (phase === 'falling') {
        g.font = `900 20px ${FONT_MONO}`;
        g.fillStyle = '#b45309';
        g.fillText('抓! CATCH NOW!', W * 0.5, bannerY);
      } else if (phase === 'result' && lastOutcome) {
        const scale = 1 + stampPop * 0.18;
        g.save();
        g.translate(W * 0.5, bannerY - 4);
        g.scale(scale, scale);
        g.font = `900 19px ${FONT_MONO}`;
        g.fillStyle = lastOutcome.color;
        g.fillText(lastOutcome.label, 0, 0);
        g.restore();
      }

      // Particles
      particles.forEach((p) => {
        g.globalAlpha = 1 - p.life / p.maxLife;
        g.fillStyle = p.color;
        g.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      });
      g.globalAlpha = 1;

      g.restore();
    }

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    showOverlay('ready');
    ctx.setHudInfo('尺子下落瞬间按空格 / 点击抓握');

    return {
      restart() {
        startExperiment();
      },
      destroy() {},
    };
  },
};
