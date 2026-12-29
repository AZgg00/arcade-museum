// g044 - 模块化合成记忆 (Modular Synth Simon)
// Style: 80年代硬件合成器 (工业与科技) | Palette: ['#1e1e24', '#fb923c', '#22d3ee']

export default {
  id: 'g044',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.background = '#1e1e24';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    // 4 Modular Synth Channels (minor pentatonic power voicings)
    const CHANNELS = [
      { idx: 0, key: '1', alt: 'a', code: 'CH-1', label: 'VCO-A 橙', note: 'C3+G3', baseFreq: 130.81, fifth: 196.0, color: '#fb923c', dark: '#5c2b0e' },
      { idx: 1, key: '2', alt: 's', code: 'CH-2', label: 'VCO-B 青', note: 'Eb3+Bb3', baseFreq: 155.56, fifth: 233.08, color: '#22d3ee', dark: '#0c4352' },
      { idx: 2, key: '3', alt: 'd', code: 'CH-3', label: 'VCO-C 金', note: 'F3+C4', baseFreq: 174.61, fifth: 261.63, color: '#facc15', dark: '#544209' },
      { idx: 3, key: '4', alt: 'f', code: 'CH-4', label: 'VCO-D 粉', note: 'G3+D4', baseFreq: 196.0, fifth: 293.66, color: '#f472b6', dark: '#59163b' },
    ];

    const PATCHES = [
      { id: 'analog', name: '模拟锯齿', osc1: 'sawtooth', osc2: 'triangle', detune: 1.006, wave: 'saw' },
      { id: 'fmbell', name: 'FM 钟琴', osc1: 'sine', osc2: 'triangle', detune: 2.0, wave: 'fm' },
      { id: 'chip', name: '复古方波', osc1: 'square', osc2: 'square', detune: 1.5, wave: 'square' },
    ];

    const KEY_SHIFTS = [1.0, 1.122, 1.335, 1.498]; // C -> D -> F -> G

    // State
    // 'idle' | 'listen' | 'play' | 'round_ok' | 'gameover'
    let phase = 'idle';
    let reverseMode = false; // false = 标准, true = 逆序
    let patchIdx = 0;
    let sequence = [];
    let playIdx = 0; // Playback cursor during 'listen'
    let inputIdx = 0; // Player progress cursor during 'play'
    let round = 1;
    let score = 0;
    let streak = 0;
    let replaysLeft = 1;
    let wonReported = false;
    let wrongFlash = null; // { pressed, expected, timer }

    let stepTimer = 0;
    let roundStartPerf = 0;
    let statusMsg = '待机自由试音 · 点击「启动」开始';
    let activePad = -1;
    let padGlow = [0, 0, 0, 0];
    let padPress = [0, 0, 0, 0];
    let cablePulse = [0, 0, 0, 0]; // 0..1 signal traveling along patch cable
    let vuLevel = 0;
    let scopeAmp = 0;
    let scopeFreq = 2;
    let scopeColor = '#22d3ee';
    let milestoneBanner = null; // { text, timer }
    let hitboxes = [];

    function currentKeyMult() {
      return KEY_SHIFTS[Math.floor((round - 1) / 4) % KEY_SHIFTS.length];
    }

    function stepDurationSec() {
      // Gets brisker smoothly as rounds advance
      return clamp(0.56 - (round - 1) * 0.025, 0.28, 0.56);
    }

    function triggerVoice(chIdx, dur = 0.28, loud = 1) {
      const ch = CHANNELS[chIdx];
      const p = PATCHES[patchIdx];
      const mult = currentKeyMult();
      const f1 = ch.baseFreq * mult;
      const f2 = ch.fifth * mult;

      // Multi-voice modular patch: Root + Harmonic Fifth + Sub/Octave shimmer
      ctx.audio.playTone(f1, dur, p.osc1, 0.24 * loud);
      ctx.audio.playTone(f2, dur * 0.9, p.osc2, 0.17 * loud);
      ctx.audio.playTone(f1 * p.detune * 2, dur * 0.65, 'sine', 0.1 * loud);
      ctx.audio.playNoise(0.028, 0.09 * loud, 2200, 6800);

      activePad = chIdx;
      padGlow[chIdx] = 1.0;
      padPress[chIdx] = 1.0;
      cablePulse[chIdx] = 0.01;
      vuLevel = clamp(vuLevel + 0.72, 0, 1);
      scopeAmp = 1.0;
      scopeFreq = 2.2 + chIdx * 1.15;
      scopeColor = ch.color;
    }

    function updateHud() {
      const modeStr = reverseMode ? '逆序1.5×' : '标准';
      const patchStr = PATCHES[patchIdx].name;
      ctx.setHudInfo(`第${round}轮(${sequence.length}音) · ${modeStr} · ${patchStr} · 分数${score}`);
    }

    function startGame() {
      sequence = [];
      round = 1;
      score = 0;
      streak = 0;
      replaysLeft = 1;
      wonReported = false;
      wrongFlash = null;
      milestoneBanner = null;
      // Start with a 3-note melodic seed
      for (let i = 0; i < 3; i++) {
        sequence.push(Math.floor(Math.random() * 4));
      }
      ctx.reportState('playing');
      ctx.reportScore(0);
      beginListen();
    }

    function beginListen() {
      phase = 'listen';
      playIdx = 0;
      inputIdx = 0;
      stepTimer = 0.45;
      statusMsg = `监听多声部乐句 (${sequence.length}音)...`;
      updateHud();
    }

    function nextRound() {
      round++;
      // Musical bias: avoid 3 identical consecutive notes
      let next = Math.floor(Math.random() * 4);
      const n = sequence.length;
      if (n >= 2 && sequence[n - 1] === next && sequence[n - 2] === next) {
        next = (next + 1 + Math.floor(Math.random() * 3)) % 4;
      }
      sequence.push(next);
      beginListen();
    }

    function useReplay() {
      if (phase !== 'play' || replaysLeft <= 0) return;
      replaysLeft--;
      ctx.audio.sfx('click', 'retro');
      beginListen();
      statusMsg = '硬件重放中... 仔细记忆!';
    }

    function toggleMode() {
      reverseMode = !reverseMode;
      ctx.audio.sfx('click', 'retro');
      if (phase !== 'idle') {
        startGame();
      } else {
        statusMsg = reverseMode ? '已切至【逆序模式】：倒序复现乐句 (1.5×分)' : '已切至【标准模式】：顺序复现乐句';
        updateHud();
      }
    }

    function cyclePatch() {
      patchIdx = (patchIdx + 1) % PATCHES.length;
      triggerVoice(patchIdx % 4, 0.2, 0.85);
      statusMsg = `音色模块切换: ${PATCHES[patchIdx].name}`;
      updateHud();
    }

    function handlePadPress(chIdx) {
      if (phase === 'idle') {
        // Free synth jamming before pressing start!
        triggerVoice(chIdx, 0.32, 0.9);
        statusMsg = `试音 ${CHANNELS[chIdx].code} (${CHANNELS[chIdx].note}) · 按空格或点「启动」开局`;
        return;
      }
      if (phase === 'gameover') {
        startGame();
        return;
      }
      if (phase !== 'play') return;

      const expected = reverseMode
        ? sequence[sequence.length - 1 - inputIdx]
        : sequence[inputIdx];

      if (chIdx === expected) {
        triggerVoice(chIdx, 0.26, 1);
        inputIdx++;
        streak++;
        const modeMult = reverseMode ? 1.5 : 1.0;
        const stepPts = Math.round((40 + streak * 6) * modeMult);
        score += stepPts;
        ctx.reportScore(score);

        if (inputIdx >= sequence.length) {
          // Completed phrase!
          const elapsed = (performance.now() - roundStartPerf) / 1000;
          const speedBonus = Math.max(0, Math.round((sequence.length * 1.1 - elapsed) * 28 * modeMult));
          const roundBonus = Math.round(sequence.length * 35 * modeMult);
          score += roundBonus + speedBonus;
          ctx.reportScore(score);

          phase = 'round_ok';
          stepTimer = 0.9;
          statusMsg = `同步成功! +${roundBonus + speedBonus}分 · 准备第${round + 1}轮`;

          // Victory milestone at round 8 (10-note phrase cleared), continue endless!
          if (round >= 8 && !wonReported) {
            wonReported = true;
            ctx.reportState('won');
            milestoneBanner = { text: '主控同步达成！(已通关 · 继续无限连奏)', timer: 2.6 };
            ctx.audio.sfx('win', 'retro');
          } else {
            ctx.setTimeout(() => {
              if (phase === 'round_ok') ctx.audio.sfx('score', 'retro');
            }, 130);
          }
          updateHud();
        } else {
          statusMsg = reverseMode
            ? `逆序输入 ◀◀ (${inputIdx}/${sequence.length})`
            : `顺序输入 ▶▶ (${inputIdx}/${sequence.length})`;
          updateHud();
        }
      } else {
        // Wrong pad!
        padPress[chIdx] = 1;
        wrongFlash = { pressed: chIdx, expected, timer: 1.4 };
        phase = 'gameover';
        statusMsg = `信号失步！应按 ${expected + 1} 号通道`;
        vuLevel = 1;
        scopeAmp = 1;
        scopeColor = '#ef4444';
        ctx.audio.sfx('error', 'retro');
        ctx.reportScore(score);
        ctx.reportState(wonReported ? 'won' : 'gameover');
        updateHud();
      }
    }

    // Keyboard input
    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === '1' || k === 'a') { handlePadPress(0); return; }
      if (k === '2' || k === 's') { handlePadPress(1); return; }
      if (k === '3' || k === 'd') { handlePadPress(2); return; }
      if (k === '4' || k === 'f') { handlePadPress(3); return; }
      if (k === 'm') { toggleMode(); return; }
      if (k === 'w') { cyclePatch(); return; }
      if (k === 'h') { useReplay(); return; }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (phase === 'idle' || phase === 'gameover') startGame();
      }
    });

    function onPointerDown(e) {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (const b of hitboxes) {
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          b.onClick();
          return;
        }
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // Drawing Helpers
    function roundRect(x, y, w, h, r) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
    }

    function drawScrew(x, y) {
      g.fillStyle = '#3f3f46';
      g.beginPath();
      g.arc(x, y, 5.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#18181b';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x - 3.5, y - 2);
      g.lineTo(x + 3.5, y + 2);
      g.stroke();
    }

    function drawOscilloscope(x, y, w, h, t) {
      // Recessed CRT Bezel
      g.fillStyle = '#090d10';
      roundRect(x, y, w, h, 8);
      g.fill();
      g.strokeStyle = '#3f3f46';
      g.lineWidth = 2;
      g.stroke();

      // Graticule grid
      g.strokeStyle = 'rgba(34, 211, 238, 0.13)';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 1; i < 4; i++) {
        g.moveTo(x + (w * i) / 4, y + 4);
        g.lineTo(x + (w * i) / 4, y + h - 4);
      }
      g.moveTo(x + 4, y + h * 0.5);
      g.lineTo(x + w - 4, y + h * 0.5);
      g.stroke();

      // Live synthesized waveform
      const patch = PATCHES[patchIdx];
      const midY = y + h * 0.5;
      const amp = (h * 0.34) * (0.08 + scopeAmp * 0.92);

      g.save();
      g.strokeStyle = scopeColor;
      g.lineWidth = 2.2;
      g.shadowColor = scopeColor;
      g.shadowBlur = 8;
      g.beginPath();
      const samples = 72;
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const ph = u * Math.PI * 2 * scopeFreq + t * 14;
        let v = 0;
        if (patch.wave === 'saw') {
          v = ((((ph / (Math.PI * 2)) % 1) + 1) % 1) * 2 - 1;
          v = v * 0.65 + Math.sin(ph * 1.5) * 0.35;
        } else if (patch.wave === 'square') {
          v = Math.sin(ph) >= 0 ? 0.85 : -0.85;
        } else {
          v = Math.sin(ph + Math.sin(ph * 2) * 1.1);
        }
        const env = Math.sin(u * Math.PI);
        const sx = x + 6 + u * (w - 12);
        const sy = midY - v * amp * env;
        if (i === 0) g.moveTo(sx, sy);
        else g.lineTo(sx, sy);
      }
      g.stroke();
      g.restore();

      g.fillStyle = 'rgba(226, 232, 240, 0.65)';
      g.font = 'bold 10px monospace';
      g.textAlign = 'left';
      g.fillText(`CRT SCOPE · ${patch.name}`, x + 8, y + 13);
    }

    function drawSynthUnit(t) {
      hitboxes = [];

      // Studio rack background
      g.fillStyle = '#121216';
      g.fillRect(0, 0, W, H);

      const pad = clamp(Math.round(Math.min(W, H) * 0.03), 10, 22);
      const cheekW = clamp(Math.round(W * 0.028), 10, 22);
      const rx = pad, ry = pad, rw = W - pad * 2, rh = H - pad * 2;

      // 80s Walnut Wood Side Cheeks
      const woodGrad = g.createLinearGradient(rx, ry, rx + cheekW, ry);
      woodGrad.addColorStop(0, '#3b2114');
      woodGrad.addColorStop(0.5, '#6b3e26');
      woodGrad.addColorStop(1, '#2b160d');
      g.fillStyle = woodGrad;
      roundRect(rx, ry, rw, rh, 12);
      g.fill();

      // Brushed Gunmetal Anodized Aluminum Faceplate
      const fx = rx + cheekW;
      const fw = rw - cheekW * 2;
      const plateGrad = g.createLinearGradient(fx, ry, fx, ry + rh);
      plateGrad.addColorStop(0, '#27272f');
      plateGrad.addColorStop(0.5, '#1e1e24');
      plateGrad.addColorStop(1, '#17171c');
      g.fillStyle = plateGrad;
      g.fillRect(fx, ry + 2, fw, rh - 4);
      g.strokeStyle = '#3f3f46';
      g.lineWidth = 1.5;
      g.strokeRect(fx, ry + 2, fw, rh - 4);

      // Corner rack screws
      drawScrew(fx + 14, ry + 16);
      drawScrew(fx + fw - 14, ry + 16);
      drawScrew(fx + 14, ry + rh - 16);
      drawScrew(fx + fw - 14, ry + rh - 16);

      // Silkscreen Header Brand
      g.fillStyle = '#fb923c';
      g.font = '900 15px monospace';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText('POLY-MEM 84 // 模块化合成记忆', fx + 30, ry + 19);

      g.fillStyle = '#22d3ee';
      g.font = 'bold 12px monospace';
      g.textAlign = 'right';
      g.fillText(`SCORE ${String(score).padStart(5, '0')}  ·  ROUND ${round}`, fx + fw - 30, ry + 19);

      // Divider rule
      g.strokeStyle = 'rgba(255,255,255,0.1)';
      g.beginPath();
      g.moveTo(fx + 16, ry + 34);
      g.lineTo(fx + fw - 16, ry + 34);
      g.stroke();

      // === TOP MODULE ROW: Oscilloscope + LCD/Step Strip + Switches ===
      const topY = ry + 44;
      const topH = clamp(Math.round(rh * 0.27), 86, 134);
      const innerX = fx + 18;
      const innerW = fw - 36;
      const scopeW = Math.round(innerW * 0.34);
      const ctrlW = Math.round(innerW * 0.30);
      const lcdW = innerW - scopeW - ctrlW - 20;

      drawOscilloscope(innerX, topY, scopeW, topH, t);

      // Center LCD Display & Step LED Bar
      const lcdX = innerX + scopeW + 10;
      g.fillStyle = '#0d1317';
      roundRect(lcdX, topY, lcdW, topH, 8);
      g.fill();
      g.strokeStyle = reverseMode ? '#fb923c' : '#22d3ee';
      g.lineWidth = 1.5;
      g.stroke();

      // Mode badge & direction arrows
      g.fillStyle = reverseMode ? '#fb923c' : '#22d3ee';
      g.font = 'bold 12px monospace';
      g.textAlign = 'left';
      g.fillText(reverseMode ? '◀◀ 逆序模式 REV (1.5×)' : '▶▶ 标准模式 STD (1.0×)', lcdX + 10, topY + 18);

      // Status message
      g.fillStyle = '#f8fafc';
      g.font = 'bold 13px sans-serif';
      g.fillText(statusMsg, lcdX + 10, topY + Math.round(topH * 0.48));

      // Step Progress LEDs
      const maxLeds = Math.max(sequence.length, 3);
      const ledGap = Math.min(18, (lcdW - 24) / maxLeds);
      const ledY = topY + topH - 22;
      for (let i = 0; i < maxLeds; i++) {
        const lx = lcdX + 14 + i * ledGap;
        let litColor = '#27272a';
        if (phase === 'listen' && i < playIdx) litColor = '#fb923c';
        else if (phase === 'play' && i < inputIdx) litColor = '#22d3ee';
        else if (phase === 'round_ok') litColor = '#4ade80';
        else if (phase === 'gameover' && i === inputIdx) litColor = '#ef4444';
        g.fillStyle = litColor;
        g.beginPath();
        g.arc(lx, ledY, Math.min(5, ledGap * 0.32), 0, Math.PI * 2);
        g.fill();
      }

      // VU Meter inside LCD right side
      const vuBars = 8;
      const vuX = lcdX + lcdW - 18;
      for (let i = 0; i < vuBars; i++) {
        const thresh = (i + 1) / vuBars;
        const on = vuLevel >= thresh * 0.85;
        g.fillStyle = on ? (i >= 6 ? '#ef4444' : i >= 4 ? '#fb923c' : '#22d3ee') : '#1e293b';
        g.fillRect(vuX, topY + topH - 14 - i * 8, 9, 5);
      }

      // Right Hardware Toggle Switches
      const ctrlX = lcdX + lcdW + 10;
      const btnH = Math.floor((topH - 12) / 3);
      const drawSwitch = (bx, by, bw, bh, label, accent, active, onClick) => {
        g.fillStyle = active ? 'rgba(251, 146, 60, 0.22)' : '#141418';
        roundRect(bx, by, bw, bh, 6);
        g.fill();
        g.strokeStyle = active ? accent : '#3f3f46';
        g.lineWidth = 1.4;
        g.stroke();

        // Tiny indicator LED
        g.fillStyle = active ? accent : '#3f3f46';
        g.beginPath();
        g.arc(bx + 12, by + bh * 0.5, 3.5, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = '#e2e8f0';
        g.font = 'bold 11px sans-serif';
        g.textAlign = 'left';
        g.fillText(label, bx + 22, by + bh * 0.5 + 1);
        hitboxes.push({ x: bx, y: by, w: bw, h: bh, onClick });
      };

      drawSwitch(
        ctrlX, topY, ctrlW, btnH,
        `模式(M): ${reverseMode ? '逆序1.5×' : '标准'}`,
        '#fb923c', reverseMode, toggleMode
      );
      drawSwitch(
        ctrlX, topY + btnH + 6, ctrlW, btnH,
        `音色(W): ${PATCHES[patchIdx].name}`,
        '#22d3ee', true, cyclePatch
      );
      const canReplay = phase === 'play' && replaysLeft > 0;
      drawSwitch(
        ctrlX, topY + (btnH + 6) * 2, ctrlW, btnH,
        phase === 'idle' || phase === 'gameover' ? '▶ 启动序列 (空格)' : `重听(H): 剩${replaysLeft}次`,
        phase === 'idle' || phase === 'gameover' ? '#4ade80' : '#facc15',
        phase === 'idle' || phase === 'gameover' || canReplay,
        () => {
          if (phase === 'idle' || phase === 'gameover') startGame();
          else useReplay();
        }
      );

      // === MIDDLE PATCH BAY & HANGING CABLES ===
      const patchY = topY + topH + 14;
      const patchH = clamp(Math.round(rh * 0.16), 44, 68);
      const busX = fx + fw * 0.5;
      const busY = patchY + 14;

      // Silkscreen patch bay box
      g.fillStyle = '#15151a';
      roundRect(innerX, patchY, innerW, patchH, 8);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.08)';
      g.stroke();

      g.fillStyle = 'rgba(148, 163, 184, 0.7)';
      g.font = '10px monospace';
      g.textAlign = 'center';
      g.fillText('PATCH BAY · VCO → VCF → MASTER BUS', busX, patchY + patchH - 8);

      // Master bus jack
      g.fillStyle = '#3f3f46';
      g.beginPath();
      g.arc(busX, busY, 7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#09090b';
      g.beginPath();
      g.arc(busX, busY, 3.5, 0, Math.PI * 2);
      g.fill();

      // === BOTTOM 4 ILLUMINATED SYNTH PADS ===
      const padsY = patchY + patchH + 14;
      const padsH = Math.max(100, ry + rh - padsY - 18);
      const gap = 14;
      const padW = (innerW - gap * 3) / 4;

      // Draw dangling patch cables from each pad jack to master bus
      CHANNELS.forEach((ch, i) => {
        const px = innerX + i * (padW + gap);
        const jackX = px + padW * 0.5;
        const jackY = patchY + patchH - 22;

        // Channel jack socket
        g.fillStyle = '#52525b';
        g.beginPath();
        g.arc(jackX, jackY, 6.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = ch.color;
        g.beginPath();
        g.arc(jackX, jackY, 3, 0, Math.PI * 2);
        g.fill();

        // Hanging bezier cable
        const ctrlX1 = lerp(jackX, busX, 0.45);
        const ctrlY1 = Math.max(jackY, busY) + 28 + (i % 2) * 8;
        g.strokeStyle = ch.color;
        g.globalAlpha = 0.42 + padGlow[i] * 0.58;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(jackX, jackY);
        g.quadraticCurveTo(ctrlX1, ctrlY1, busX, busY);
        g.stroke();
        g.globalAlpha = 1;

        // Signal pulse traveling along cable
        if (cablePulse[i] > 0 && cablePulse[i] < 1) {
          const u = cablePulse[i];
          const omt = 1 - u;
          const sx = omt * omt * jackX + 2 * omt * u * ctrlX1 + u * u * busX;
          const sy = omt * omt * jackY + 2 * omt * u * ctrlY1 + u * u * busY;
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.arc(sx, sy, 4.5, 0, Math.PI * 2);
          g.fill();
        }
      });

      // Draw the 4 Hardware Pads
      CHANNELS.forEach((ch, i) => {
        const px = innerX + i * (padW + gap);
        const glow = padGlow[i];
        const pressOffset = padPress[i] * 5;
        const isExpectedErr = wrongFlash && wrongFlash.expected === i;
        const isPressedErr = wrongFlash && wrongFlash.pressed === i;

        // Recessed socket shadow
        g.fillStyle = '#09090b';
        roundRect(px - 2, padsY + 4, padW + 4, padsH, 12);
        g.fill();

        // Pad body
        const py = padsY + pressOffset;
        const ph = padsH - 4;
        g.save();
        if (glow > 0.05 || isExpectedErr) {
          g.shadowColor = isPressedErr ? '#ef4444' : ch.color;
          g.shadowBlur = 22 * Math.max(glow, isExpectedErr ? 0.8 : 0);
        }

        const pGrad = g.createLinearGradient(px, py, px, py + ph);
        if (isPressedErr) {
          pGrad.addColorStop(0, '#ef4444');
          pGrad.addColorStop(1, '#7f1d1d');
        } else if (glow > 0.08) {
          pGrad.addColorStop(0, ch.color);
          pGrad.addColorStop(1, ch.dark);
        } else {
          pGrad.addColorStop(0, '#2a2a33');
          pGrad.addColorStop(1, '#1b1b22');
        }
        g.fillStyle = pGrad;
        roundRect(px, py, padW, ph, 11);
        g.fill();

        g.strokeStyle = isExpectedErr ? '#4ade80' : glow > 0.08 ? '#ffffff' : ch.color;
        g.lineWidth = glow > 0.08 || isExpectedErr ? 2.6 : 1.6;
        g.stroke();
        g.restore();

        // Top glowing LED strip on each keycap
        g.fillStyle = glow > 0.08 ? '#ffffff' : ch.color;
        roundRect(px + 14, py + 12, padW - 28, 6, 3);
        g.fill();

        // Key number badge
        g.fillStyle = glow > 0.15 ? '#111115' : '#f8fafc';
        g.font = `900 ${clamp(Math.round(padW * 0.28), 24, 38)}px monospace`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(ch.key, px + padW * 0.5, py + ph * 0.48);

        // Channel & musical chord silkscreen
        g.fillStyle = glow > 0.15 ? '#111115' : ch.color;
        g.font = 'bold 12px monospace';
        g.fillText(`${ch.code} · ${ch.note}`, px + padW * 0.5, py + ph - 26);

        g.fillStyle = glow > 0.15 ? 'rgba(17,17,21,0.75)' : 'rgba(226,232,240,0.55)';
        g.font = '11px sans-serif';
        g.fillText(isExpectedErr ? '正确通道 ▲' : ch.label, px + padW * 0.5, py + ph - 11);

        hitboxes.push({
          x: px, y: padsY, w: padW, h: padsH,
          onClick: () => handlePadPress(i),
        });
      });

      // Milestone win banner (non-blocking)
      if (milestoneBanner && milestoneBanner.timer > 0) {
        g.save();
        g.globalAlpha = clamp(milestoneBanner.timer, 0, 1);
        g.fillStyle = 'rgba(13, 19, 23, 0.9)';
        roundRect(W * 0.5 - 190, patchY + 4, 380, 38, 19);
        g.fill();
        g.strokeStyle = '#4ade80';
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = '#4ade80';
        g.font = 'bold 14px sans-serif';
        g.textAlign = 'center';
        g.fillText(milestoneBanner.text, W * 0.5, patchY + 24);
        g.restore();
      }
    }

    // Main loop
    ctx.raf((dt, t) => {
      // Decay hardware indicators
      for (let i = 0; i < 4; i++) {
        padGlow[i] = Math.max(0, padGlow[i] - dt * 3.4);
        padPress[i] = Math.max(0, padPress[i] - dt * 6.5);
        if (cablePulse[i] > 0) {
          cablePulse[i] += dt * 3.2;
          if (cablePulse[i] >= 1) cablePulse[i] = 0;
        }
      }
      vuLevel = Math.max(0, vuLevel - dt * 2.1);
      scopeAmp = Math.max(0, scopeAmp - dt * 2.4);
      if (milestoneBanner) milestoneBanner.timer -= dt;
      if (wrongFlash) {
        wrongFlash.timer -= dt;
        if (wrongFlash.timer <= 0) wrongFlash = null;
      }

      // Sequencer playback state machine
      if (phase === 'listen') {
        stepTimer -= dt;
        if (stepTimer <= 0) {
          if (playIdx < sequence.length) {
            const ch = sequence[playIdx];
            const dur = stepDurationSec();
            triggerVoice(ch, dur * 0.72, 1);
            playIdx++;
            stepTimer = dur;
          } else {
            phase = 'play';
            inputIdx = 0;
            roundStartPerf = performance.now();
            statusMsg = reverseMode
              ? `轮到你：逆序复现 ◀◀ (0/${sequence.length})`
              : `轮到你：顺序复现 ▶▶ (0/${sequence.length})`;
            updateHud();
          }
        }
      } else if (phase === 'round_ok') {
        stepTimer -= dt;
        if (stepTimer <= 0) {
          nextRound();
        }
      }

      drawSynthUnit(t);
    });

    ctx.setHudInfo('1-4键或点击演奏 · M切换标准/逆序 · 空格开局');

    return {
      destroy() {},
      restart() {
        startGame();
      },
    };
  },
};
