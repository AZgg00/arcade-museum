// p048 (#156) 双人发光记忆抢答 (2P Synth Memory Race)
// Visual Style: 80年代发光合成器台 (工业与科技) | Palette: ['#181825', '#22d3ee', '#f472b6']

export default {
  id: 'p048',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    let W = screen.w;
    let H = screen.h;

    const WIN_ROUNDS = 4;
    const RACE_LIMIT = 18;
    const PADS = [
      { idx: 0, dx: 0, dy: -1, color: '#22d3ee', dark: '#0e3a4a', freq: 659.25, p1Key: 'W', p2Key: 'I', sym: '▲', label: '青' },
      { idx: 1, dx: -1, dy: 0, color: '#f472b6', dark: '#4a1533', freq: 523.25, p1Key: 'A', p2Key: 'J', sym: '◆', label: '粉' },
      { idx: 2, dx: 0, dy: 1,  color: '#fbbf24', dark: '#4a340b', freq: 392.00, p1Key: 'S', p2Key: 'K', sym: '●', label: '琥' },
      { idx: 3, dx: 1, dy: 0,  color: '#4ade80', dark: '#114226', freq: 440.00, p1Key: 'D', p2Key: 'L', sym: '■', label: '翠' },
    ];

    let state = 'title'; // 'title' | 'listen' | 'race' | 'roundEnd' | 'over'
    let round = 1;
    let sequence = [];
    let playIdx = -1;
    let phaseTimer = 0;
    let raceElapsed = 0;
    let time = 0;
    let shake = 0;
    let bannerText = '';
    let bannerColor = '#22d3ee';
    let winnerText = '';

    // Oscilloscope & VU meter state
    let scopeAmp = 0.08;
    let scopeFreq = 4;
    let scopeColor = '#22d3ee';
    let vuL = 0.1;
    let vuR = 0.1;
    let centerLit = [0, 0, 0, 0];
    let rings = [];
    let particles = [];
    let popups = [];
    let players = [];

    function makePlayers() {
      return [
        {
          id: 1, name: 'P1 霓虹青', accent: '#22d3ee',
          wins: 0, score: 0, step: 0, bestStep: 0, lock: 0, errFlash: 0,
          padGlow: [0, 0, 0, 0], mistakes: 0, fastest: 99,
        },
        {
          id: 2, name: 'P2 赛博粉', accent: '#f472b6',
          wins: 0, score: 0, step: 0, bestStep: 0, lock: 0, errFlash: 0,
          padGlow: [0, 0, 0, 0], mistakes: 0, fastest: 99,
        },
      ];
    }

    function playSynthNote(padIdx, dur = 0.24, vol = 0.24, side = 0) {
      const pad = PADS[padIdx];
      ctx.audio.playTone(pad.freq, dur, 'sawtooth', vol * 0.55);
      ctx.audio.playTone(pad.freq * 0.5, dur * 1.1, 'triangle', vol * 0.65);
      scopeAmp = 1;
      scopeFreq = 2.5 + padIdx * 1.4;
      scopeColor = pad.color;
      if (side <= 0) vuL = 1;
      if (side >= 0) vuR = 1;
    }

    function spawnBurst(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 60 + Math.random() * 190;
        particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2 + Math.random() * 3.5, color, life: 0.4 + Math.random() * 0.35, maxLife: 0.75,
        });
      }
    }

    function addRing(x, y, color, maxR = 90) {
      rings.push({ x, y, r: 16, maxR, color, life: 0.45, maxLife: 0.45 });
    }

    function addPopup(x, y, text, color, scale = 1) {
      popups.push({ x, y, vy: -42, text, color, life: 1.0, maxLife: 1.0, scale });
    }

    function getDeckLayout() {
      const deckY = H * 0.58;
      const spread = clamp(Math.min(W * 0.11, H * 0.14), 40, 68);
      const padR = clamp(spread * 0.54, 21, 34);
      const cSpread = clamp(Math.min(W * 0.085, H * 0.11), 32, 54);
      const cPadR = clamp(cSpread * 0.56, 18, 28);
      return {
        p1: { cx: W * 0.19, cy: deckY, spread, padR },
        center: { cx: W * 0.5, cy: H * 0.52, spread: cSpread, padR: cPadR },
        p2: { cx: W * 0.81, cy: deckY, spread, padR },
      };
    }

    function generateSequence(len) {
      const seq = [];
      for (let i = 0; i < len; i++) {
        let next = Math.floor(Math.random() * 4);
        if (i >= 2 && seq[i - 1] === next && seq[i - 2] === next) {
          next = (next + 1 + Math.floor(Math.random() * 3)) % 4;
        }
        seq.push(next);
      }
      return seq;
    }

    function startRound() {
      const seqLen = Math.min(8, 2 + Math.ceil(round * 0.75) + (round >= 3 ? 1 : 0));
      sequence = generateSequence(seqLen);
      playIdx = -1;
      phaseTimer = 0.75;
      raceElapsed = 0;
      state = 'listen';
      bannerText = `第 ${round} 轮 · 聆听 ${seqLen} 音序`;
      bannerColor = '#22d3ee';
      for (const p of players) {
        p.step = 0;
        p.bestStep = 0;
        p.lock = 0;
        p.errFlash = 0;
      }
      ctx.setHudInfo(`第 ${round} 轮 (${seqLen}音) ｜ 聆听中央合成器...`);
    }

    function startGame() {
      players = makePlayers();
      round = 1;
      rings = [];
      particles = [];
      popups = [];
      shake = 0;
      winnerText = '';
      ctx.reportState('playing');
      ctx.audio.sfx('click', 'retro');
      startRound();
    }

    function awardRound(winner, reasonText) {
      const lay = getDeckLayout();
      state = 'roundEnd';
      phaseTimer = 1.9;
      if (winner) {
        winner.wins++;
        const speedBonus = Math.max(0, Math.round((8 - raceElapsed) * 18));
        const pts = 100 + sequence.length * 25 + speedBonus;
        winner.score += pts;
        if (raceElapsed > 0 && raceElapsed < winner.fastest) winner.fastest = raceElapsed;
        bannerText = `${winner.name} 拿下本轮! ${reasonText}`;
        bannerColor = winner.accent;
        const deck = winner.id === 1 ? lay.p1 : lay.p2;
        addRing(deck.cx, deck.cy, winner.accent, 160);
        addRing(lay.center.cx, lay.center.cy, winner.accent, 140);
        spawnBurst(deck.cx, deck.cy, winner.accent, 28);
        spawnBurst(lay.center.cx, lay.center.cy, winner.accent, 22);
        shake = 9;
        ctx.audio.sfx('win', 'retro');
        ctx.reportScore(Math.max(players[0].score, players[1].score));
        ctx.setHudInfo(`${winner.name} 领先 (${players[0].wins} : ${players[1].wins}) · ${reasonText}`);
      } else {
        bannerText = '超时平局 · 重新演奏本轮!';
        bannerColor = '#fbbf24';
        ctx.audio.sfx('error');
      }
    }

    function handlePadInput(playerIdx, padIdx) {
      if (state !== 'race') return;
      const p = players[playerIdx];
      if (p.lock > 0) return;

      const lay = getDeckLayout();
      const deck = playerIdx === 0 ? lay.p1 : lay.p2;
      const pad = PADS[padIdx];
      const px = deck.cx + pad.dx * deck.spread;
      const py = deck.cy + pad.dy * deck.spread;
      p.padGlow[padIdx] = 1;

      if (sequence[p.step] === padIdx) {
        p.step++;
        if (p.step > p.bestStep) p.bestStep = p.step;
        playSynthNote(padIdx, 0.17, 0.25, playerIdx === 0 ? -1 : 1);
        addRing(px, py, pad.color, deck.padR * 2.1);
        spawnBurst(px, py, pad.color, 9);

        if (p.step >= sequence.length) {
          awardRound(p, `用时 ${raceElapsed.toFixed(2)}s`);
        }
      } else {
        p.mistakes++;
        p.step = 0;
        p.lock = 0.55;
        p.errFlash = 0.55;
        shake = Math.max(shake, 7);
        ctx.audio.playTone(135, 0.22, 'sawtooth', 0.28, 78);
        addPopup(deck.cx, deck.cy - deck.spread - 26, '失误归零!', '#fb7185', 1.15);
        spawnBurst(px, py, '#fb7185', 12);
      }
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (state === 'title' || state === 'over') {
        if (['Space', 'Enter', 'KeyF'].includes(e.code)) startGame();
        return;
      }
      if (state === 'race') {
        if (e.code === 'KeyW') handlePadInput(0, 0);
        else if (e.code === 'KeyA') handlePadInput(0, 1);
        else if (e.code === 'KeyS') handlePadInput(0, 2);
        else if (e.code === 'KeyD') handlePadInput(0, 3);
        else if (e.code === 'ArrowUp') handlePadInput(1, 0);
        else if (e.code === 'ArrowLeft') handlePadInput(1, 1);
        else if (e.code === 'ArrowDown') handlePadInput(1, 2);
        else if (e.code === 'ArrowRight') handlePadInput(1, 3);
      }
    }, 'keydown');

    // Direct tap/click support on canvas pads and title/rematch
    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (state === 'title' || state === 'over') {
        startGame();
        return;
      }
      if (state !== 'race') return;
      const lay = getDeckLayout();
      [lay.p1, lay.p2].forEach((deck, pi) => {
        for (const pad of PADS) {
          const px = deck.cx + pad.dx * deck.spread;
          const py = deck.cy + pad.dy * deck.spread;
          if (dist(mx, my, px, py) <= deck.padR * 1.25) {
            handlePadInput(pi, pad.idx);
          }
        }
      });
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = screen.resize();
      W = sz.w; H = sz.h;
    });

    function update(dt) {
      time += dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 30);
      scopeAmp = lerp(scopeAmp, 0.08, clamp(dt * 4.5, 0, 1));
      vuL = lerp(vuL, 0.08, clamp(dt * 5, 0, 1));
      vuR = lerp(vuR, 0.08, clamp(dt * 5, 0, 1));

      for (let i = 0; i < 4; i++) {
        centerLit[i] = Math.max(0, centerLit[i] - dt * 2.6);
      }
      for (const p of players) {
        if (p.lock > 0) p.lock = Math.max(0, p.lock - dt);
        if (p.errFlash > 0) p.errFlash = Math.max(0, p.errFlash - dt);
        for (let i = 0; i < 4; i++) p.padGlow[i] = Math.max(0, p.padGlow[i] - dt * 3.8);
      }

      if (state === 'listen') {
        phaseTimer -= dt;
        const stepInterval = clamp(0.58 - round * 0.035, 0.36, 0.56);
        if (phaseTimer <= 0) {
          playIdx++;
          if (playIdx < sequence.length) {
            const padIdx = sequence[playIdx];
            centerLit[padIdx] = 1;
            const lay = getDeckLayout();
            const pad = PADS[padIdx];
            const px = lay.center.cx + pad.dx * lay.center.spread;
            const py = lay.center.cy + pad.dy * lay.center.spread;
            playSynthNote(padIdx, stepInterval * 0.72, 0.28, 0);
            addRing(px, py, pad.color, lay.center.padR * 2.6);
            spawnBurst(px, py, pad.color, 10);
            phaseTimer = stepInterval;
          } else {
            state = 'race';
            raceElapsed = 0;
            bannerText = 'GO! 极速抢答复现!';
            bannerColor = '#4ade80';
            ctx.audio.playTone(880, 0.14, 'triangle', 0.26, 1318);
            ctx.setHudInfo(`抢答中! P1: WASD ｜ P2: IJKL 复现 ${sequence.length} 音序`);
          }
        }
      } else if (state === 'race') {
        raceElapsed += dt;
        if (raceElapsed >= RACE_LIMIT) {
          const [p1, p2] = players;
          if (p1.bestStep > p2.bestStep) awardRound(p1, '进度判定胜');
          else if (p2.bestStep > p1.bestStep) awardRound(p2, '进度判定胜');
          else awardRound(null, '');
        }
      } else if (state === 'roundEnd') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          const [p1, p2] = players;
          if (p1.wins >= WIN_ROUNDS || p2.wins >= WIN_ROUNDS) {
            state = 'over';
            winnerText = p1.wins > p2.wins ? 'P1 霓虹青 登顶合成器之王!' : 'P2 赛博粉 登顶合成器之王!';
            ctx.reportScore(Math.max(p1.score, p2.score));
            ctx.reportState('won');
            ctx.setHudInfo(`${winnerText} (${p1.wins}:${p2.wins})`);
            ctx.audio.sfx('win');
          } else {
            if (bannerColor !== '#fbbf24') round++;
            startRound();
          }
        }
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.life -= dt;
        rg.r = lerp(rg.maxR, 14, clamp(rg.life / rg.maxLife, 0, 1));
        if (rg.life <= 0) rings.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pp = popups[i];
        pp.y += pp.vy * dt;
        pp.life -= dt;
        if (pp.life <= 0) popups.splice(i, 1);
      }
    }

    function drawChassis() {
      // Dark 80s obsidian brushed-metal synth chassis
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#12121e');
      bg.addColorStop(0.5, '#181825');
      bg.addColorStop(1, '#0e0e18');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Subtle PCB / synth console grid & brushed scanlines
      g.strokeStyle = 'rgba(34, 211, 238, 0.05)';
      g.lineWidth = 1;
      for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

      // Neon side rails
      g.fillStyle = '#22d3ee';
      g.fillRect(0, 0, 5, H);
      g.fillStyle = '#f472b6';
      g.fillRect(W - 5, 0, 5, H);

      // Decorative chassis corner screws
      g.fillStyle = '#313244';
      for (const [sx, sy] of [[20, 18], [W - 20, 18], [20, H - 18], [W - 20, H - 18]]) {
        g.beginPath();
        g.arc(sx, sy, 5, 0, Math.PI * 2);
        g.fill();
      }
    }

    function drawTopOscilloscope() {
      const [p1, p2] = players.length ? players : makePlayers();
      const barY = 12;
      const barH = 66;
      const scopeW = clamp(W * 0.36, 170, 320);
      const scopeX = (W - scopeW) * 0.5;

      // P1 Header Score Bay
      g.fillStyle = '#1e1e2e';
      g.strokeStyle = '#22d3ee';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(16, barY, scopeX - 28, barH, 10);
      g.fill();
      g.stroke();

      g.fillStyle = '#22d3ee';
      g.font = '800 15px monospace';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`P1  SCORE ${p1.score}`, 28, barY + 22);
      // P1 Win LEDs
      for (let i = 0; i < WIN_ROUNDS; i++) {
        g.fillStyle = i < p1.wins ? '#22d3ee' : '#313244';
        g.beginPath();
        g.arc(36 + i * 20, barY + 48, 6, 0, Math.PI * 2);
        g.fill();
      }

      // P2 Header Score Bay
      const rX = scopeX + scopeW + 12;
      const rW = W - 16 - rX;
      g.fillStyle = '#1e1e2e';
      g.strokeStyle = '#f472b6';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(rX, barY, rW, barH, 10);
      g.fill();
      g.stroke();

      g.fillStyle = '#f472b6';
      g.font = '800 15px monospace';
      g.textAlign = 'right';
      g.fillText(`SCORE ${p2.score}  P2`, W - 28, barY + 22);
      for (let i = 0; i < WIN_ROUNDS; i++) {
        g.fillStyle = i < p2.wins ? '#f472b6' : '#313244';
        g.beginPath();
        g.arc(W - 36 - i * 20, barY + 48, 6, 0, Math.PI * 2);
        g.fill();
      }

      // Center CRT Oscilloscope Window
      g.fillStyle = '#090910';
      g.strokeStyle = '#45475a';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(scopeX, barY, scopeW, barH, 10);
      g.fill();
      g.stroke();

      // Live glowing sine waveform
      g.save();
      g.beginPath();
      g.roundRect(scopeX + 4, barY + 4, scopeW - 8, barH - 8, 6);
      g.clip();
      g.strokeStyle = scopeColor;
      g.shadowColor = scopeColor;
      g.shadowBlur = 10;
      g.lineWidth = 2.4;
      g.beginPath();
      for (let x = 0; x <= scopeW; x += 4) {
        const u = x / scopeW;
        const env = Math.sin(u * Math.PI);
        const y = barY + barH * 0.5 + Math.sin(u * Math.PI * 2 * scopeFreq + time * 18) * (barH * 0.36 * scopeAmp * env);
        if (x === 0) g.moveTo(scopeX + x, y); else g.lineTo(scopeX + x, y);
      }
      g.stroke();
      g.restore();

      // VU level bars flanking oscilloscope
      drawVUMeter(scopeX - 18, barY + 6, 8, barH - 12, vuL, '#22d3ee');
      drawVUMeter(scopeX + scopeW + 10, barY + 6, 8, barH - 12, vuR, '#f472b6');
    }

    function drawVUMeter(x, y, w, h, level, tint) {
      const segs = 7;
      const gap = 2;
      const sh = (h - gap * (segs - 1)) / segs;
      for (let i = 0; i < segs; i++) {
        const active = (i + 1) / segs <= level;
        const sy = y + h - (i + 1) * sh - i * gap;
        g.fillStyle = active ? (i >= 5 ? '#f472b6' : i >= 3 ? '#fbbf24' : tint) : '#262638';
        g.fillRect(x, sy, w, sh);
      }
    }

    function drawPad(cx, cy, r, pad, glow, keyLabel, isLocked) {
      g.save();
      const pressScale = 1 - glow * 0.08;
      g.translate(cx, cy);
      g.scale(pressScale, pressScale);

      // Backlit halo
      if (glow > 0.04) {
        g.shadowColor = pad.color;
        g.shadowBlur = 24 * glow;
      }

      // Octagonal beveled 80s rubber synth pad
      g.fillStyle = isLocked ? '#2a1824' : glow > 0.15 ? pad.color : pad.dark;
      g.strokeStyle = isLocked ? '#fb7185' : pad.color;
      g.lineWidth = glow > 0.15 ? 3.5 : 2;
      g.beginPath();
      g.roundRect(-r, -r, r * 2, r * 2, 10);
      g.fill();
      g.stroke();

      // Inner LED ring
      g.shadowBlur = 0;
      g.strokeStyle = glow > 0.15 ? '#ffffff' : 'rgba(255,255,255,0.18)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(-r + 5, -r + 5, (r - 5) * 2, (r - 5) * 2, 7);
      g.stroke();

      // Key letter + geometric symbol
      g.fillStyle = glow > 0.35 ? '#0b0b12' : '#f8fafc';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (keyLabel) {
        g.font = `900 ${Math.round(r * 0.68)}px monospace`;
        g.fillText(keyLabel, 0, -4);
        g.font = `700 ${Math.round(r * 0.38)}px sans-serif`;
        g.fillStyle = glow > 0.35 ? '#0b0b12' : pad.color;
        g.fillText(pad.sym, 0, r * 0.48);
      } else {
        g.font = `900 ${Math.round(r * 0.78)}px sans-serif`;
        g.fillText(pad.sym, 0, 1);
      }
      g.restore();
    }

    function drawPlayerDeck(p, deck, isP1) {
      const panelW = deck.spread * 2 + deck.padR * 2 + 26;
      const panelH = deck.spread * 2 + deck.padR * 2 + 86;
      const px = deck.cx - panelW * 0.5;
      const py = deck.cy - deck.spread - deck.padR - 44;

      // Recessed synth deck bay
      g.fillStyle = p.errFlash > 0 ? 'rgba(225, 29, 72, 0.22)' : '#131320';
      g.strokeStyle = p.errFlash > 0 ? '#fb7185' : p.accent;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(px, py, panelW, panelH, 14);
      g.fill();
      g.stroke();

      // Deck label
      g.fillStyle = p.accent;
      g.font = '800 14px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(isP1 ? 'P1 DECK [WASD]' : 'P2 DECK [IJKL]', deck.cx, py + 18);

      // 4 diamond synth pads
      for (const pad of PADS) {
        const bx = deck.cx + pad.dx * deck.spread;
        const by = deck.cy + pad.dy * deck.spread;
        drawPad(bx, by, deck.padR, pad, p.padGlow[pad.idx], isP1 ? pad.p1Key : pad.p2Key, p.lock > 0);
      }

      // Sequence progress LED strip at bottom of player deck
      const seqLen = Math.max(1, sequence.length);
      const pipGap = Math.min(18, (panelW - 32) / seqLen);
      const startX = deck.cx - ((seqLen - 1) * pipGap) * 0.5;
      const pipY = py + panelH - 22;
      for (let i = 0; i < seqLen; i++) {
        const done = i < p.step;
        g.fillStyle = done ? p.accent : '#2a2a3d';
        g.beginPath();
        g.arc(startX + i * pipGap, pipY, done ? 5.5 : 4, 0, Math.PI * 2);
        g.fill();
      }
    }

    function drawCenterCore(deck) {
      const boxW = deck.spread * 2 + deck.padR * 2 + 44;
      const boxH = deck.spread * 2 + deck.padR * 2 + 94;
      const bx = deck.cx - boxW * 0.5;
      const by = deck.cy - deck.spread - deck.padR - 46;

      // Master 80s Synthesizer Unit
      g.fillStyle = '#0f0f1a';
      g.strokeStyle = state === 'race' ? '#4ade80' : '#6366f1';
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect(bx, by, boxW, boxH, 16);
      g.fill();
      g.stroke();

      // Top status badge
      g.fillStyle = bannerColor;
      g.font = '900 15px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const statusStr = state === 'listen' ? `LISTEN · R${round}` : state === 'race' ? `RACE! · ${(RACE_LIMIT - raceElapsed).toFixed(1)}s` : `ROUND ${round}`;
      g.fillText(statusStr, deck.cx, by + 20);

      // 4 Master Sequence Lenses
      for (const pad of PADS) {
        const px = deck.cx + pad.dx * deck.spread;
        const py = deck.cy + pad.dy * deck.spread;
        drawPad(px, py, deck.padR, pad, centerLit[pad.idx], '', false);
      }

      // Master Beat Counter LEDs
      const seqLen = Math.max(1, sequence.length);
      const stepW = Math.min(20, (boxW - 36) / seqLen);
      const sx = deck.cx - ((seqLen - 1) * stepW) * 0.5;
      const sy = by + boxH - 24;
      for (let i = 0; i < seqLen; i++) {
        const lit = state === 'listen' ? i <= playIdx : true;
        g.fillStyle = state === 'listen' && i === playIdx ? PADS[sequence[i]].color : lit ? '#94a3b8' : '#262638';
        g.beginPath();
        g.roundRect(sx + i * stepW - 5, sy - 4, 10, 8, 3);
        g.fill();
      }

      // Banner below center core
      if (bannerText) {
        g.fillStyle = '#181825';
        g.strokeStyle = bannerColor;
        g.lineWidth = 1.8;
        const bw = clamp(W * 0.42, 230, 380);
        g.beginPath();
        g.roundRect(deck.cx - bw * 0.5, by + boxH + 12, bw, 34, 8);
        g.fill();
        g.stroke();
        g.fillStyle = bannerColor;
        g.font = '800 14px sans-serif';
        g.fillText(bannerText, deck.cx, by + boxH + 29);
      }
    }

    function drawOverlay() {
      g.fillStyle = 'rgba(10, 10, 18, 0.78)';
      g.fillRect(0, 0, W, H);

      const cw = Math.min(470, W - 36);
      const ch = 296;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      g.fillStyle = '#181825';
      g.strokeStyle = '#22d3ee';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(cx, cy, cw, ch, 16);
      g.fill();
      g.stroke();

      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (state === 'title') {
        g.fillStyle = '#22d3ee';
        g.font = '900 28px sans-serif';
        g.fillText('双人发光记忆抢答', W * 0.5, cy + 46);
        g.fillStyle = '#f472b6';
        g.font = '700 13px monospace';
        g.fillText('80s SYNTH MEMORY RACE · 抢4局胜出', W * 0.5, cy + 74);

        g.fillStyle = '#cbd5e1';
        g.font = '600 14px sans-serif';
        g.fillText('记住中央合成器演奏的四色音序，零失误抢先敲完赢下本轮！', W * 0.5, cy + 114);
        g.fillStyle = '#fb7185';
        g.font = '700 13px sans-serif';
        g.fillText('注意：按错键会短暂锁定并重置当前进度！', W * 0.5, cy + 140);

        g.fillStyle = '#22d3ee';
        g.font = '800 15px monospace';
        g.fillText('P1 霓虹青: W / A / S / D 四色键', W * 0.5, cy + 174);
        g.fillStyle = '#f472b6';
        g.fillText('P2 赛博粉: I / J / K / L 四色键', W * 0.5, cy + 200);

        g.fillStyle = '#22d3ee';
        g.beginPath();
        g.roundRect(W * 0.5 - 115, cy + 228, 230, 44, 10);
        g.fill();
        g.fillStyle = '#090910';
        g.font = '900 16px sans-serif';
        g.fillText('按 空格 / F / O 或点击开机', W * 0.5, cy + 251);
      } else {
        const [p1, p2] = players;
        g.fillStyle = '#fbbf24';
        g.font = '900 24px sans-serif';
        g.fillText(winnerText, W * 0.5, cy + 50);

        g.fillStyle = '#22d3ee';
        g.font = '800 18px monospace';
        const f1 = p1.fastest < 90 ? `${p1.fastest.toFixed(2)}s` : '--';
        g.fillText(`P1 霓虹青: ${p1.wins}胜 · ${p1.score}分 · 最快${f1}`, W * 0.5, cy + 112);

        g.fillStyle = '#f472b6';
        const f2 = p2.fastest < 90 ? `${p2.fastest.toFixed(2)}s` : '--';
        g.fillText(`P2 赛博粉: ${p2.wins}胜 · ${p2.score}分 · 最快${f2}`, W * 0.5, cy + 152);

        g.fillStyle = '#f472b6';
        g.beginPath();
        g.roundRect(W * 0.5 - 115, cy + 214, 230, 46, 10);
        g.fill();
        g.fillStyle = '#090910';
        g.font = '900 16px sans-serif';
        g.fillText('按 空格 / F / O 或点击再来一局', W * 0.5, cy + 238);
      }
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      drawChassis();
      drawTopOscilloscope();

      const lay = getDeckLayout();
      const [p1, p2] = players.length ? players : makePlayers();
      drawPlayerDeck(p1, lay.p1, true);
      drawCenterCore(lay.center);
      drawPlayerDeck(p2, lay.p2, false);

      // Neon shockwave rings
      for (const rg of rings) {
        g.save();
        g.globalAlpha = clamp(rg.life / rg.maxLife, 0, 1);
        g.strokeStyle = rg.color;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Synth spark particles
      for (const pt of particles) {
        g.save();
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.fillStyle = pt.color;
        g.beginPath();
        g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Popups
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const pp of popups) {
        g.save();
        g.globalAlpha = clamp(pp.life / pp.maxLife, 0, 1);
        g.font = `900 ${Math.round(16 * pp.scale)}px sans-serif`;
        g.fillStyle = pp.color;
        g.fillText(pp.text, pp.x, pp.y);
        g.restore();
      }
      g.restore();

      if (state === 'title' || state === 'over') drawOverlay();
    }

    players = makePlayers();
    ctx.setHudInfo('P1: WASD 四色 ｜ P2: IJKL 四色 抢先复现乐句');
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() { startGame(); },
      destroy() {},
    };
  },
};
