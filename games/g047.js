// g047: 示波器音波跑酷 (Oscilloscope Pulse Run)
// Style: 极简音频示波器 (Tektronix CRT Laboratory Oscilloscope)
// Palette: ['#0a0d12', '#10b981', '#f43f5e'] + amber pad / cyan phase gate

export default {
  id: 'g047',
  mount(container, ctx) {
    container.innerHTML = '';
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: c } = view;
    const { clamp, lerp } = ctx.utils;
    let W = view.w;
    let H = view.h;

    const CHAN_H = 300; // Logical oscilloscope channel height
    const P_SIZE = 26;
    const BEAT_W = 168; // World units per beat
    const GRAV = 2480;
    const JUMP_V = 620;
    const PAD_V = 830;
    const BASS_NOTES = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 98];

    let state = 'ready'; // ready | playing | gameover
    let score = 0;
    let orbScore = 0;
    let orbsCollected = 0;
    let phase = 1;
    let bpm = 124;

    // Player physics in logical world space
    let worldX = 0;
    let py = CHAN_H - P_SIZE;
    let vy = 0;
    let grav = 1; // +1 floor rail, -1 ceiling rail
    let onGround = true;
    let coyote = 0;
    let jumpBuffer = 0;
    let holdJump = false;
    let playerRot = 0;

    // Rhythm sequencer
    let lastHalfBeat = -1;
    let kickPulse = 0;
    let hatPulse = 0;
    let screenShake = 0;
    let gateFlash = 0;

    // Level generation
    let nextSpawnBeat = 3.5;
    let genGrav = 1;
    let patternCount = 0;
    const entities = []; // { type: 'spike'|'block'|'pad'|'gate'|'orb', x, y, w, h, grav, triggered }
    const trail = [];
    const sparks = [];
    const rings = [];

    function getSpeed() {
      return BEAT_W * (bpm / 60);
    }

    function getViewport() {
      const topHud = 46;
      const botHud = 34;
      const availH = Math.max(180, H - topHud - botHud);
      const scale = clamp(Math.min(availH / (CHAN_H + 36), W / 740), 0.55, 1.55);
      const chanPxH = CHAN_H * scale;
      const chanTop = topHud + (availH - chanPxH) * 0.5;
      const playerScreenX = clamp(W * 0.24, 90, 220);
      return { scale, chanTop, chanPxH, playerScreenX };
    }

    function playBeatStep(halfBeatIdx) {
      const step = halfBeatIdx % 8;
      if (step === 0 || step === 4) {
        ctx.audio.playTone(135, 0.13, 'sine', 0.36, 44);
        ctx.audio.playNoise(0.03, 0.08, 120, 700);
        kickPulse = 1.0;
      } else if (step === 2 || step === 6) {
        ctx.audio.sfx('rim');
        kickPulse = 0.65;
      } else {
        ctx.audio.playNoise(0.022, 0.06, 4800, 11000);
        hatPulse = 0.8;
      }
      // Subtle oscilloscope synth bass
      if (step % 2 === 0) {
        const f = BASS_NOTES[(halfBeatIdx >> 1) % BASS_NOTES.length];
        ctx.audio.playTone(f, 0.16, 'triangle', 0.12);
      }
    }

    function spawnSparks(wx, wy, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 260;
        sparks.push({
          wx,
          wy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 2 + Math.random() * 3,
          color,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
        });
      }
    }

    function spawnRing(wx, wy, color) {
      rings.push({ wx, wy, r: 8, maxR: 58, color, life: 0.38, maxLife: 0.38 });
    }

    // Add entity aligned to active rail (g = +1 bottom, -1 top)
    function addSpike(beat, g, offsetY = 0) {
      const sw = 30;
      const sh = 30;
      const y = g === 1 ? CHAN_H - sh - offsetY : offsetY;
      entities.push({ type: 'spike', x: beat * BEAT_W, y, w: sw, h: sh, grav: g });
    }

    function addBlock(beat, widthBeats, height, g) {
      const bw = widthBeats * BEAT_W;
      const y = g === 1 ? CHAN_H - height : 0;
      entities.push({ type: 'block', x: beat * BEAT_W, y, w: bw, h: height, grav: g });
    }

    function addPad(beat, g) {
      const pw = 42;
      const ph = 14;
      const y = g === 1 ? CHAN_H - ph : 0;
      entities.push({ type: 'pad', x: beat * BEAT_W, y, w: pw, h: ph, grav: g, triggered: false });
    }

    function addOrb(beat, heightFromRail, g) {
      const y = g === 1 ? CHAN_H - heightFromRail : heightFromRail;
      entities.push({ type: 'orb', x: beat * BEAT_W, y, r: 10, grav: g, collected: false });
    }

    function addGate(beat, toGrav) {
      entities.push({
        type: 'gate',
        x: beat * BEAT_W,
        y: 0,
        w: 34,
        h: CHAN_H,
        toGrav,
        triggered: false,
      });
    }

    function spawnNextPattern() {
      const b = nextSpawnBeat;
      const g = genGrav;
      patternCount++;

      // Pick difficulty-appropriate curated rhythmic phrases
      const tier = Math.min(3, Math.floor(patternCount / 5));
      const pool = [0, 1, 2, 3];
      if (tier >= 1) pool.push(4, 5, 6);
      if (tier >= 2) pool.push(7, 8);
      // Guarantee gravity-invert gates appear regularly once unlocked
      const choice =
        patternCount === 4 || (patternCount > 4 && patternCount % 5 === 0)
          ? 7
          : pool[Math.floor(Math.random() * pool.length)];

      if (choice === 0) {
        // Single beat hop + harmonic orb
        addSpike(b, g);
        addOrb(b + 0.08, 82, g);
        nextSpawnBeat = b + 2.4;
      } else if (choice === 1) {
        // Double chain hop (hold Space to chain!)
        addSpike(b, g);
        addOrb(b + 0.08, 78, g);
        addSpike(b + 2.15, g);
        addOrb(b + 2.23, 78, g);
        nextSpawnBeat = b + 4.4;
      } else if (choice === 2) {
        // Square-wave plateau step
        addBlock(b, 1.35, 42, g);
        addOrb(b + 0.65, 86, g);
        addSpike(b + 1.55, g);
        nextSpawnBeat = b + 3.6;
      } else if (choice === 3) {
        // Resonance jump pad over twin spikes
        addPad(b, g);
        addSpike(b + 0.62, g);
        addSpike(b + 0.85, g);
        addOrb(b + 0.95, 134, g);
        nextSpawnBeat = b + 3.1;
      } else if (choice === 4) {
        // Triple rhythmic cadence hops
        for (let i = 0; i < 3; i++) {
          addSpike(b + i * 2.1, g);
          addOrb(b + i * 2.1 + 0.08, 82, g);
        }
        nextSpawnBeat = b + 6.5;
      } else if (choice === 5) {
        // Elevated staircase blocks with gap spike
        addBlock(b, 1.1, 40, g);
        addSpike(b + 1.35, g);
        addBlock(b + 1.9, 1.25, 76, g);
        addOrb(b + 2.5, 118, g);
        nextSpawnBeat = b + 4.6;
      } else if (choice === 6) {
        // Pad vault onto high platform + spike hazard
        addPad(b, g);
        addSpike(b + 0.55, g);
        addSpike(b + 0.78, g);
        addBlock(b + 1.25, 1.4, 82, g);
        addOrb(b + 1.9, 126, g);
        nextSpawnBeat = b + 4.3;
      } else if (choice === 7) {
        // Phase-Invert Gravity Gate!
        const nextG = -g;
        addGate(b, nextG);
        addOrb(b + 0.65, CHAN_H * 0.5, 1);
        genGrav = nextG;
        // Safe landing gap, then a clean spike on the new rail
        addSpike(b + 2.65, nextG);
        addOrb(b + 2.73, 82, nextG);
        nextSpawnBeat = b + 4.8;
      } else {
        // Pad launch into triple peak spikes
        addPad(b, g);
        addSpike(b + 0.58, g);
        addSpike(b + 0.8, g);
        addSpike(b + 1.02, g);
        addOrb(b + 0.95, 146, g);
        nextSpawnBeat = b + 3.4;
      }
    }

    function updateHud() {
      const pol = grav === 1 ? 'GND (+G)' : 'INV (-G)';
      ctx.setHudInfo(`PHASE 0${phase} | ${Math.round(bpm)} BPM | 极性:${pol} | 谐波点:${orbsCollected}`);
    }

    function startGame() {
      state = 'playing';
      score = 0;
      orbScore = 0;
      orbsCollected = 0;
      phase = 1;
      bpm = 124;
      worldX = 0;
      grav = 1;
      genGrav = 1;
      py = CHAN_H - P_SIZE;
      vy = 0;
      onGround = true;
      coyote = 0;
      jumpBuffer = 0;
      playerRot = 0;
      lastHalfBeat = -1;
      kickPulse = 0;
      hatPulse = 0;
      screenShake = 0;
      gateFlash = 0;
      nextSpawnBeat = 3.2;
      patternCount = 0;
      entities.length = 0;
      trail.length = 0;
      sparks.length = 0;
      rings.length = 0;

      while (nextSpawnBeat < 22) spawnNextPattern();
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('jump');
      updateHud();
    }

    function triggerCrash() {
      state = 'gameover';
      screenShake = 14;
      ctx.audio.sfx('explosion');
      spawnSparks(worldX + P_SIZE * 0.5, py + P_SIZE * 0.5, '#f43f5e', 28);
      spawnRing(worldX + P_SIZE * 0.5, py + P_SIZE * 0.5, '#f43f5e');
      ctx.reportState('gameover');
      ctx.reportScore(score);
    }

    function executeJump(strength = JUMP_V, isPad = false) {
      vy = -grav * strength;
      onGround = false;
      coyote = 0;
      jumpBuffer = 0;
      if (isPad) {
        ctx.audio.playTone(340, 0.16, 'triangle', 0.28, 880);
        spawnRing(worldX + P_SIZE * 0.5, py + (grav === 1 ? P_SIZE : 0), '#f59e0b');
        spawnSparks(worldX + P_SIZE * 0.5, py + P_SIZE * 0.5, '#f59e0b', 12);
      } else {
        ctx.audio.playTone(260, 0.1, 'sine', 0.22, 540);
        spawnSparks(worldX + P_SIZE * 0.5, py + (grav === 1 ? P_SIZE : 0), '#10b981', 7);
      }
    }

    function drawGraticule(vp, t) {
      // Deep phosphor screen
      c.fillStyle = '#0a0d12';
      c.fillRect(0, 0, W, H);

      // Subtle CRT radial phosphor vignette
      const vig = c.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.2, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(16, 185, 129, 0.055)');
      vig.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
      c.fillStyle = vig;
      c.fillRect(0, 0, W, H);

      // Graticule grid scrolling slowly with beats
      const divPx = BEAT_W * 0.5 * vp.scale;
      const offsetX = ((worldX * vp.scale) % divPx + divPx) % divPx;

      c.strokeStyle = 'rgba(16, 185, 129, 0.09)';
      c.lineWidth = 1;
      for (let x = -offsetX; x < W; x += divPx) {
        c.beginPath();
        c.moveTo(x, vp.chanTop - 16);
        c.lineTo(x, vp.chanTop + vp.chanPxH + 16);
        c.stroke();
      }
      const rows = 6;
      for (let i = 0; i <= rows; i++) {
        const y = vp.chanTop + (vp.chanPxH * i) / rows;
        c.strokeStyle = i === rows / 2 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(16, 185, 129, 0.09)';
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(W, y);
        c.stroke();
      }

      // Live Reactive Audio Oscilloscope Center Waveform
      const midY = vp.chanTop + vp.chanPxH * 0.5;
      const amp = (10 + kickPulse * 34 + hatPulse * 10) * vp.scale;
      c.save();
      c.beginPath();
      const samples = 88;
      for (let i = 0; i <= samples; i++) {
        const sx = (W * i) / samples;
        const nx = i / samples;
        const env = Math.sin(nx * Math.PI);
        const w1 = Math.sin(nx * 24 + t * 13) * amp;
        const w2 = Math.sin(nx * 53 - t * 21) * (amp * 0.35);
        const sy = midY + (w1 + w2) * env;
        if (i === 0) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      c.strokeStyle = `rgba(16, 185, 129, ${0.18 + kickPulse * 0.24})`;
      c.lineWidth = 2;
      c.stroke();
      c.restore();

      // Top & Bottom Oscilloscope Voltage Rails
      for (const railY of [vp.chanTop, vp.chanTop + vp.chanPxH]) {
        c.strokeStyle = '#10b981';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(0, railY);
        c.lineTo(W, railY);
        c.stroke();

        // Glow
        c.strokeStyle = 'rgba(16, 185, 129, 0.24)';
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(0, railY);
        c.lineTo(W, railY);
        c.stroke();
      }

      // Instrument Bezel Readout Header & Footer
      c.fillStyle = '#10b981';
      c.font = '700 12px monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`CH1: PULSE-RUN   ${Math.round(bpm)} BPM   PHASE 0${phase}`, 16, 22);

      c.textAlign = 'right';
      c.fillStyle = grav === 1 ? '#34d399' : '#38bdf8';
      c.fillText(`POLARITY: ${grav === 1 ? '+1.0G [FLOOR]' : '-1.0G [CEIL]'}   SCORE: ${score}`, W - 16, 22);

      c.fillStyle = 'rgba(148, 163, 184, 0.65)';
      c.font = '600 11px monospace';
      c.textAlign = 'left';
      c.fillText('TRIG: SYNC · 空格/点击跳跃 · 长按自动连跳', 16, H - 16);
      c.textAlign = 'right';
      c.fillText(`BEST: ${Math.max(score, ctx.getBestScore() || 0)}`, W - 16, H - 16);
    }

    function toScreenX(wx, vp) {
      return vp.playerScreenX + (wx - worldX) * vp.scale;
    }

    function toScreenY(wy, vp) {
      return vp.chanTop + wy * vp.scale;
    }

    function drawEntities(vp, t) {
      for (const e of entities) {
        const sx = toScreenX(e.x, vp);
        if (sx < -260 || sx > W + 160) continue;

        if (e.type === 'spike') {
          const sy = toScreenY(e.y, vp);
          const sw = e.w * vp.scale;
          const sh = e.h * vp.scale;
          c.save();
          c.beginPath();
          if (e.grav === 1) {
            c.moveTo(sx, sy + sh);
            c.lineTo(sx + sw * 0.5, sy);
            c.lineTo(sx + sw, sy + sh);
          } else {
            c.moveTo(sx, sy);
            c.lineTo(sx + sw * 0.5, sy + sh);
            c.lineTo(sx + sw, sy);
          }
          c.closePath();
          c.fillStyle = 'rgba(244, 63, 94, 0.28)';
          c.fill();
          c.strokeStyle = '#f43f5e';
          c.lineWidth = 2.4;
          c.stroke();

          // Inner hot crimson core line
          c.beginPath();
          c.moveTo(sx + sw * 0.5, e.grav === 1 ? sy + 5 : sy + sh - 5);
          c.lineTo(sx + sw * 0.5, e.grav === 1 ? sy + sh - 3 : sy + 3);
          c.strokeStyle = '#fda4af';
          c.lineWidth = 1.5;
          c.stroke();
          c.restore();
        } else if (e.type === 'block') {
          const sy = toScreenY(e.y, vp);
          const sw = e.w * vp.scale;
          const sh = e.h * vp.scale;
          c.fillStyle = 'rgba(16, 185, 129, 0.14)';
          c.fillRect(sx, sy, sw, sh);
          c.strokeStyle = '#10b981';
          c.lineWidth = 2.4;
          c.strokeRect(sx, sy, sw, sh);

          // Bright landing edge
          const edgeY = e.grav === 1 ? sy : sy + sh;
          c.strokeStyle = '#6ee7b7';
          c.lineWidth = 3.5;
          c.beginPath();
          c.moveTo(sx, edgeY);
          c.lineTo(sx + sw, edgeY);
          c.stroke();
        } else if (e.type === 'pad') {
          const sy = toScreenY(e.y, vp);
          const sw = e.w * vp.scale;
          const sh = e.h * vp.scale;
          const pulse = 0.65 + 0.35 * Math.sin(t * 14);
          c.fillStyle = `rgba(245, 158, 11, ${0.32 + pulse * 0.3})`;
          c.fillRect(sx, sy, sw, sh);
          c.strokeStyle = '#fbbf24';
          c.lineWidth = 2.4;
          c.strokeRect(sx, sy, sw, sh);

          // Resonance wave arc above/below pad
          c.beginPath();
          const dirY = e.grav === 1 ? -1 : 1;
          c.moveTo(sx + sw * 0.2, sy + (e.grav === 1 ? -4 : sh + 4));
          c.lineTo(sx + sw * 0.5, sy + (e.grav === 1 ? -11 : sh + 11));
          c.lineTo(sx + sw * 0.8, sy + (e.grav === 1 ? -4 : sh + 4));
          c.strokeStyle = '#fde68a';
          c.lineWidth = 2;
          c.stroke();
        } else if (e.type === 'gate') {
          const sy = toScreenY(e.y, vp);
          const sw = e.w * vp.scale;
          const sh = e.h * vp.scale;
          const grad = c.createLinearGradient(sx, sy, sx + sw, sy);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
          grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.28)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
          c.fillStyle = grad;
          c.fillRect(sx, sy, sw, sh);

          c.strokeStyle = '#38bdf8';
          c.lineWidth = 2.2;
          c.setLineDash([7, 5]);
          c.beginPath();
          c.moveTo(sx + sw * 0.5, sy);
          c.lineTo(sx + sw * 0.5, sy + sh);
          c.stroke();
          c.setLineDash([]);

          // Animated polarity chevrons
          const arrowDir = e.toGrav === -1 ? -1 : 1;
          c.strokeStyle = '#bae6fd';
          c.lineWidth = 2.2;
          for (let i = 0; i < 4; i++) {
            const cy = sy + ((sh * ((i / 4 + t * 0.45 * arrowDir) % 1 + 1)) % sh);
            c.beginPath();
            c.moveTo(sx + sw * 0.22, cy - arrowDir * 6);
            c.lineTo(sx + sw * 0.5, cy + arrowDir * 6);
            c.lineTo(sx + sw * 0.78, cy - arrowDir * 6);
            c.stroke();
          }
        } else if (e.type === 'orb' && !e.collected) {
          const sy = toScreenY(e.y, vp);
          const r = e.r * vp.scale * (1 + Math.sin(t * 10) * 0.12);
          c.beginPath();
          c.arc(sx, sy, r * 1.45, 0, Math.PI * 2);
          c.strokeStyle = 'rgba(52, 211, 153, 0.4)';
          c.lineWidth = 1.6;
          c.stroke();

          c.beginPath();
          c.arc(sx, sy, r * 0.72, 0, Math.PI * 2);
          c.fillStyle = '#6ee7b7';
          c.fill();
        }
      }
    }

    function drawPlayerAndTrail(vp) {
      // Phosphor electron beam trail
      if (trail.length > 1) {
        c.save();
        for (let i = 1; i < trail.length; i++) {
          const a = i / trail.length;
          const p0 = trail[i - 1];
          const p1 = trail[i];
          c.strokeStyle = `rgba(16, 185, 129, ${a * 0.75})`;
          c.lineWidth = (2 + a * 4) * vp.scale;
          c.beginPath();
          c.moveTo(toScreenX(p0.wx, vp), toScreenY(p0.wy, vp));
          c.lineTo(toScreenX(p1.wx, vp), toScreenY(p1.wy, vp));
          c.stroke();
        }
        c.restore();
      }

      if (state === 'gameover') return;

      const cx = toScreenX(worldX + P_SIZE * 0.5, vp);
      const cy = toScreenY(py + P_SIZE * 0.5, vp);
      const half = P_SIZE * 0.5 * vp.scale;

      c.save();
      c.translate(cx, cy);
      c.rotate(playerRot);

      // Outer phosphor bloom
      c.shadowColor = grav === 1 ? '#10b981' : '#38bdf8';
      c.shadowBlur = 16;

      // Crisp geometric oscilloscope cursor cube
      c.fillStyle = grav === 1 ? 'rgba(16, 185, 129, 0.25)' : 'rgba(56, 189, 248, 0.25)';
      c.strokeStyle = grav === 1 ? '#34d399' : '#7dd3fc';
      c.lineWidth = 2.6;
      c.fillRect(-half, -half, half * 2, half * 2);
      c.strokeRect(-half, -half, half * 2, half * 2);

      // Inner diamond signal core
      c.beginPath();
      c.moveTo(0, -half * 0.58);
      c.lineTo(half * 0.58, 0);
      c.lineTo(0, half * 0.58);
      c.lineTo(-half * 0.58, 0);
      c.closePath();
      c.fillStyle = '#ecfdf5';
      c.fill();
      c.restore();
    }

    function drawOverlay() {
      if (state === 'playing') return;
      c.fillStyle = 'rgba(10, 13, 18, 0.72)';
      c.fillRect(0, 0, W, H);

      const pw = clamp(W * 0.68, 285, 450);
      const ph = state === 'ready' ? 245 : 272;
      const px = (W - pw) * 0.5;
      const pyBox = (H - ph) * 0.5;

      c.fillStyle = '#0d1219';
      c.fillRect(px, pyBox, pw, ph);
      c.strokeStyle = state === 'ready' ? '#10b981' : '#f43f5e';
      c.lineWidth = 2.5;
      c.strokeRect(px, pyBox, pw, ph);

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = state === 'ready' ? '#34d399' : '#f43f5e';
      c.font = '800 24px monospace';
      c.fillText(state === 'ready' ? '示波器音波跑酷' : 'SIGNAL CLIPPED · 中断', W * 0.5, pyBox + 42);

      if (state === 'ready') {
        c.fillStyle = '#e2e8f0';
        c.font = '600 14px system-ui, sans-serif';
        c.fillText('按「空格」或「点击」随鼓点起跳，长按自动连跳', W * 0.5, pyBox + 92);
        c.fillStyle = '#94a3b8';
        c.font = '500 13px system-ui, sans-serif';
        c.fillText('红尖刺：致命削波  ·  黄跳板：共振高跃  ·  蓝光门：重力反转', W * 0.5, pyBox + 122);
        c.fillText('收集翠绿谐波点获取额外加分', W * 0.5, pyBox + 146);
      } else {
        const best = Math.max(score, ctx.getBestScore() || 0);
        c.fillStyle = '#6ee7b7';
        c.font = '800 42px monospace';
        c.fillText(`${score}`, W * 0.5, pyBox + 98);
        c.fillStyle = '#e2e8f0';
        c.font = '600 14px system-ui, sans-serif';
        c.fillText(`最高分: ${best}   |   阶段: PHASE 0${phase} (${Math.round(bpm)} BPM)`, W * 0.5, pyBox + 144);
        c.fillStyle = '#94a3b8';
        c.fillText(`谐波收集: ${orbsCollected} 个`, W * 0.5, pyBox + 170);
      }

      // CTA button
      const bw = 204;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = pyBox + ph - 64;
      c.fillStyle = '#10b981';
      c.fillRect(bx, by, bw, bh);
      c.fillStyle = '#06110d';
      c.font = '800 16px monospace';
      c.fillText(state === 'ready' ? '▶ 启动信号 (空格)' : '↻ 重启波形 (空格)', W * 0.5, by + bh * 0.5);
    }

    function pressJump() {
      if (state !== 'playing') {
        startGame();
        return;
      }
      holdJump = true;
      jumpBuffer = 0.11;
    }

    function releaseJump() {
      holdJump = false;
    }

    const onPointerDown = (e) => {
      e.preventDefault();
      pressJump();
    };
    const onPointerUp = () => releaseJump();

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        pressJump();
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        releaseJump();
      }
    }, 'keyup');

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    ctx.setHudInfo('按空格或点击启动 · 随鼓点跨越尖刺与重力门');

    ctx.raf((dt, t) => {
      kickPulse = Math.max(0, kickPulse - dt * 4.5);
      hatPulse = Math.max(0, hatPulse - dt * 7);
      screenShake = Math.max(0, screenShake - dt * 42);
      gateFlash = Math.max(0, gateFlash - dt * 2.5);

      if (state === 'playing') {
        const prevY = py;
        const spd = getSpeed();
        worldX += spd * dt;

        // Beat progression & procedural drumbeat
        const beatPos = worldX / BEAT_W;
        const halfBeat = Math.floor(beatPos * 2);
        if (halfBeat > lastHalfBeat) {
          lastHalfBeat = halfBeat;
          playBeatStep(halfBeat);
        }

        // Smooth BPM scaling by phase
        const newPhase = 1 + Math.floor(beatPos / 28);
        if (newPhase !== phase) {
          phase = newPhase;
          bpm = clamp(124 + (phase - 1) * 7, 124, 158);
          updateHud();
        }

        // Score from beats + collected orbs
        const newScore = Math.floor(beatPos * 15) + orbScore;
        if (newScore !== score) {
          score = newScore;
          ctx.reportScore(score);
        }

        // Spawn ahead & prune behind
        while (nextSpawnBeat < beatPos + 18) spawnNextPattern();
        while (entities.length && entities[0].x < worldX - 420) entities.shift();

        // Jump buffer / coyote / hold-to-chain
        if (jumpBuffer > 0) jumpBuffer -= dt;
        if (onGround) coyote = 0.075;
        else coyote = Math.max(0, coyote - dt);

        if ((jumpBuffer > 0 && coyote > 0) || (holdJump && onGround)) {
          executeJump(JUMP_V, false);
        }

        // Integrate vertical motion
        vy += grav * GRAV * dt;
        vy = clamp(vy, -980, 980);
        py += vy * dt;

        let landed = false;

        // Main floor / ceiling rails
        if (grav === 1 && py >= CHAN_H - P_SIZE) {
          py = CHAN_H - P_SIZE;
          vy = 0;
          landed = true;
        } else if (grav === -1 && py <= 0) {
          py = 0;
          vy = 0;
          landed = true;
        } else if (py < 0) {
          py = 0;
          vy = Math.max(0, vy);
        } else if (py > CHAN_H - P_SIZE) {
          py = CHAN_H - P_SIZE;
          vy = Math.min(0, vy);
        }

        // Entity interactions
        const px0 = worldX;
        const px1 = worldX + P_SIZE;
        const py0 = py;
        const py1 = py + P_SIZE;

        for (const e of entities) {
          if (e.x > px1 + 24 || e.x + (e.w || 24) < px0 - 24) continue;

          if (e.type === 'block') {
            if (px1 > e.x + 2 && px0 < e.x + e.w - 2 && py1 > e.y && py0 < e.y + e.h) {
              if (grav === 1 && vy >= 0 && prevY + P_SIZE <= e.y + 15) {
                py = e.y - P_SIZE;
                vy = 0;
                landed = true;
              } else if (grav === -1 && vy <= 0 && prevY >= e.y + e.h - 15) {
                py = e.y + e.h;
                vy = 0;
                landed = true;
              } else {
                triggerCrash();
                break;
              }
            }
          } else if (e.type === 'spike') {
            // Forgiving inner triangle hitbox
            const sx0 = e.x + 7;
            const sx1 = e.x + e.w - 7;
            const sy0 = e.grav === 1 ? e.y + 8 : e.y;
            const sy1 = e.grav === 1 ? e.y + e.h : e.y + e.h - 8;
            if (px1 > sx0 && px0 < sx1 && py1 > sy0 && py0 < sy1) {
              triggerCrash();
              break;
            }
          } else if (e.type === 'pad' && !e.triggered) {
            if (px1 > e.x && px0 < e.x + e.w && py1 > e.y - 4 && py0 < e.y + e.h + 4) {
              e.triggered = true;
              executeJump(PAD_V, true);
              landed = false;
            }
          } else if (e.type === 'gate' && !e.triggered) {
            if (px1 > e.x && px0 < e.x + e.w) {
              e.triggered = true;
              grav = e.toGrav;
              vy = clamp(vy * 0.25, -180, 180);
              landed = false;
              gateFlash = 1.0;
              ctx.audio.playTone(grav === -1 ? 420 : 660, 0.18, 'sawtooth', 0.2, grav === -1 ? 760 : 320);
              spawnRing(worldX + P_SIZE * 0.5, py + P_SIZE * 0.5, '#38bdf8');
              updateHud();
            }
          } else if (e.type === 'orb' && !e.collected) {
            const dx = worldX + P_SIZE * 0.5 - e.x;
            const dy = py + P_SIZE * 0.5 - e.y;
            if (dx * dx + dy * dy < (e.r + P_SIZE * 0.58) ** 2) {
              e.collected = true;
              orbsCollected++;
              orbScore += 50;
              ctx.audio.sfx('coin');
              spawnRing(e.x, e.y, '#6ee7b7');
              spawnSparks(e.x, e.y, '#6ee7b7', 10);
              updateHud();
            }
          }
        }

        onGround = landed;
        if (onGround) {
          // Snap cube angle smoothly to nearest 90° on ground
          const targetRot = Math.round(playerRot / (Math.PI * 0.5)) * (Math.PI * 0.5);
          playerRot = lerp(playerRot, targetRot, Math.min(1, dt * 18));
        } else {
          playerRot += grav * dt * 6.4;
        }

        trail.push({ wx: worldX + P_SIZE * 0.5, wy: py + P_SIZE * 0.5 });
        if (trail.length > 34) trail.shift();
      }

      // Particles & rings
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.wx += sp.vx * dt;
        sp.wy += sp.vy * dt;
        sp.life -= dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.life -= dt;
        rg.r = lerp(rg.maxR, 8, clamp(rg.life / rg.maxLife, 0, 1));
        if (rg.life <= 0) rings.splice(i, 1);
      }

      const vp = getViewport();
      c.save();
      if (screenShake > 0) {
        c.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
      }

      drawGraticule(vp, t);
      drawEntities(vp, t);
      drawPlayerAndTrail(vp);

      // Rings & sparks
      for (const rg of rings) {
        c.globalAlpha = clamp(rg.life / rg.maxLife, 0, 1);
        c.strokeStyle = rg.color;
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(toScreenX(rg.wx, vp), toScreenY(rg.wy, vp), rg.r * vp.scale, 0, Math.PI * 2);
        c.stroke();
      }
      for (const sp of sparks) {
        c.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1);
        c.fillStyle = sp.color;
        c.fillRect(toScreenX(sp.wx, vp) - sp.r * 0.5, toScreenY(sp.wy, vp) - sp.r * 0.5, sp.r, sp.r);
      }
      c.globalAlpha = 1;

      // Polarity invert subtle flash
      if (gateFlash > 0) {
        c.fillStyle = `rgba(56, 189, 248, ${gateFlash * 0.14})`;
        c.fillRect(0, vp.chanTop, W, vp.chanPxH);
      }

      drawOverlay();
      c.restore();
    });

    return {
      restart() {
        startGame();
      },
      destroy() {
        container.innerHTML = '';
      },
    };
  },
};
