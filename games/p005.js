// p005 - 双人波普色盲对决 (2P Pop Stroop Duel)
// Visual Style: 波普撞色网点赛场 (纸艺与印刷 / Pop-Art Halftone Comic Arena)
// Palette: ['#fff3b0', '#e11d48', '#1d4ed8']

export default {
  id: 'p005',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      cream: '#fff3b0',
      creamLight: '#fffbeb',
      creamShade: '#fde047',
      crimson: '#e11d48',
      cobalt: '#1d4ed8',
      emerald: '#16a34a',
      ink: '#111111',
      white: '#ffffff',
      p1: '#e11d48',
      p2: '#1d4ed8',
    };

    const COLORS = [
      { id: 0, label: '红', en: 'RED', hex: '#e11d48', light: '#fda4af', p1Key: 'A', p2Key: 'J' },
      { id: 1, label: '蓝', en: 'BLUE', hex: '#1d4ed8', light: '#93c5fd', p1Key: 'S', p2Key: 'K' },
      { id: 2, label: '绿', en: 'GREEN', hex: '#16a34a', light: '#86efac', p1Key: 'D', p2Key: 'L' },
    ];

    const TARGET_SCORE = 7;
    const LOCKOUT_SEC = 0.72;
    const heldKeys = new Set();

    // Procedural Pop-Art Ben-Day halftone pattern
    let dotPattern = null;
    function getDotPattern() {
      if (dotPattern) return dotPattern;
      const p = document.createElement('canvas');
      p.width = 18;
      p.height = 18;
      const g = p.getContext('2d');
      g.fillStyle = 'rgba(225, 29, 72, 0.13)';
      g.beginPath();
      g.arc(4, 4, 2.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(29, 78, 216, 0.11)';
      g.beginPath();
      g.arc(13, 13, 2.0, 0, Math.PI * 2);
      g.fill();
      dotPattern = c.createPattern(p, 'repeat');
      return dotPattern;
    }

    let state = null;
    let particles = [];
    let bursts = [];
    let p1BtnRects = [];
    let p2BtnRects = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function makePlayer(id, name, color) {
      return {
        id,
        name,
        color,
        score: 0,
        combo: 0,
        maxCombo: 0,
        correct: 0,
        wrong: 0,
        rts: [],
        bestRt: null,
        lockTimer: 0,
        flashColor: null,
        flashTimer: 0,
        lastKeyIdx: -1,
        bounce: 0,
      };
    }

    function resetMatch() {
      particles = [];
      bursts = [];
      state = {
        phase: 'ready', // 'ready' | 'active' | 'between' | 'matchover'
        round: 0,
        timer: 0.75,
        question: null,
        questionAt: 0,
        cardPop: 0,
        rulePop: 0,
        winner: 0,
        roundResultText: '',
        roundResultSub: '',
        roundResultColor: PAL.ink,
        shake: 0,
        bgSpin: 0,
        p1: makePlayer(1, 'P1 红队', PAL.p1),
        p2: makePlayer(2, 'P2 蓝队', PAL.p2),
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'retro');
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 先达 ${TARGET_SCORE} 分获胜`);
    }

    function nextQuestion() {
      state.round += 1;
      const mode = Math.random() < 0.5 ? 'meaning' : 'color';
      const wordIdx = Math.floor(Math.random() * 3);
      // 80% incongruent Stroop conflict for maximum brain twist
      let colorIdx = Math.floor(Math.random() * 3);
      if (Math.random() < 0.82 && colorIdx === wordIdx) {
        colorIdx = (wordIdx + 1 + Math.floor(Math.random() * 2)) % 3;
      }
      // Avoid repeating exact same triple back-to-back
      if (
        state.question &&
        state.question.mode === mode &&
        state.question.wordIdx === wordIdx &&
        state.question.colorIdx === colorIdx
      ) {
        colorIdx = (colorIdx + 1) % 3;
      }

      const answerIdx = mode === 'meaning' ? wordIdx : colorIdx;
      const fever = state.p1.score >= 4 || state.p2.score >= 4;
      // Optional comic distractor panel border hue in fever rounds
      const cardTint = fever ? COLORS[(answerIdx + 1) % 3].light : PAL.white;

      state.question = { mode, wordIdx, colorIdx, answerIdx, cardTint, tilt: (Math.random() - 0.5) * 0.08 };
      state.phase = 'active';
      state.questionAt = performance.now();
      state.cardPop = 1.0;
      state.rulePop = 1.0;
      state.p1.lockTimer = 0;
      state.p2.lockTimer = 0;
      state.p1.lastKeyIdx = -1;
      state.p2.lastKeyIdx = -1;
      ctx.audio.sfx('click', 'paper');
    }

    function spawnParticles(x, y, color, count = 20) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = 120 + Math.random() * 300;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 90,
          r: 4 + Math.random() * 6,
          color: i % 3 === 0 ? PAL.ink : i % 3 === 1 ? color : PAL.creamShade,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          shape: i % 2 === 0 ? 'dot' : 'diamond',
        });
      }
    }

    function spawnBurst(x, y, text, sub, color) {
      bursts.push({
        x,
        y,
        text,
        sub,
        color,
        life: 0.95,
        maxLife: 0.95,
        scale: 0.2,
      });
    }

    function handleAnswer(playerNum, colorIdx) {
      if (!state || state.phase !== 'active' || !state.question) return;
      const p = playerNum === 1 ? state.p1 : state.p2;
      const other = playerNum === 1 ? state.p2 : state.p1;
      if (p.lockTimer > 0) return;

      p.lastKeyIdx = colorIdx;
      const rt = Math.max(1, Math.round(performance.now() - state.questionAt));
      const px = playerNum === 1 ? W * 0.25 : W * 0.75;
      const py = H * 0.54;

      if (colorIdx === state.question.answerIdx) {
        p.score += 1;
        p.combo += 1;
        p.maxCombo = Math.max(p.maxCombo, p.combo);
        p.correct += 1;
        p.rts.push(rt);
        if (p.bestRt === null || rt < p.bestRt) p.bestRt = rt;
        p.flashColor = '#22c55e';
        p.flashTimer = 0.45;
        p.bounce = 1.0;
        other.combo = 0;

        state.shake = 10;
        spawnParticles(W * 0.5, H * 0.48, p.color, 28);
        const speedTag = rt < 380 ? '神速!' : rt < 580 ? '快准!' : '得分!';
        const comicWord = p.combo >= 3 ? `${p.combo}连击 POW!` : speedTag;
        spawnBurst(px, py - 20, `P${playerNum} +1`, `${rt} ms · ${comicWord}`, p.color);

        state.roundResultText = `P${playerNum} 抢答成功!`;
        state.roundResultSub = `${rt} ms · 答案「${COLORS[state.question.answerIdx].label}」`;
        state.roundResultColor = p.color;

        ctx.audio.sfx('score', 'retro');
        ctx.reportScore(Math.max(state.p1.score, state.p2.score));
        updateHud();

        if (p.score >= TARGET_SCORE) {
          state.phase = 'matchover';
          state.winner = playerNum;
          ctx.reportState('won');
          ctx.audio.sfx('win', 'retro');
          spawnParticles(W * 0.3, H * 0.35, p.color, 26);
          spawnParticles(W * 0.7, H * 0.35, PAL.creamShade, 26);
        } else {
          state.phase = 'between';
          state.timer = Math.max(0.58, 0.88 - Math.max(state.p1.score, state.p2.score) * 0.04);
        }
      } else {
        // Wrong answer: deduct 1 point (floor 0) & stun briefly so opponent can steal!
        p.score = Math.max(0, p.score - 1);
        p.combo = 0;
        p.wrong += 1;
        p.lockTimer = LOCKOUT_SEC;
        p.flashColor = PAL.crimson;
        p.flashTimer = 0.45;
        p.bounce = -0.7;
        state.shake = 7;

        spawnParticles(px, py, PAL.ink, 12);
        spawnBurst(px, py, 'OOPS! -1', '按错锁定!', PAL.ink);
        ctx.audio.sfx('error', 'retro');
        ctx.reportScore(Math.max(state.p1.score, state.p2.score));
        updateHud();

        // If BOTH players guessed wrong, skip smoothly to next card
        if (other.lockTimer > 0) {
          state.phase = 'between';
          state.timer = 0.72;
          state.roundResultText = '双双看花眼!';
          state.roundResultSub = `正解是「${COLORS[state.question.answerIdx].label}」`;
          state.roundResultColor = PAL.ink;
        }
      }
    }

    function update(dt) {
      if (!state) return;
      state.bgSpin += dt * 0.22;
      state.shake = Math.max(0, state.shake - dt * 28);
      state.cardPop = Math.max(0, state.cardPop - dt * 5.2);
      state.rulePop = Math.max(0, state.rulePop - dt * 4.5);

      for (const p of [state.p1, state.p2]) {
        p.lockTimer = Math.max(0, p.lockTimer - dt);
        p.flashTimer = Math.max(0, p.flashTimer - dt);
        p.bounce = lerp(p.bounce, 0, clamp(dt * 12, 0, 1));
      }

      if (state.phase === 'ready' || state.phase === 'between') {
        state.timer -= dt;
        if (state.timer <= 0) {
          nextQuestion();
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 520 * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life -= dt;
        b.scale = lerp(b.scale, 1.05, clamp(dt * 14, 0, 1));
        b.y -= 26 * dt;
        if (b.life <= 0) bursts.splice(i, 1);
      }
    }

    function drawComicBox(x, y, w, h, fill, borderW = 4, shadow = 6, radius = 12) {
      c.save();
      // Hard pop-art print offset shadow
      c.fillStyle = PAL.ink;
      roundRect(x + shadow, y + shadow, w, h, radius);
      c.fill();

      c.fillStyle = fill;
      roundRect(x, y, w, h, radius);
      c.fill();

      c.lineWidth = borderW;
      c.strokeStyle = PAL.ink;
      roundRect(x, y, w, h, radius);
      c.stroke();
      c.restore();
    }

    function roundRect(x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr);
      c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr);
      c.arcTo(x, y, x + w, y, rr);
      c.closePath();
    }

    function drawStarburst(cx, cy, spikes, outerR, innerR, fill, strokeW = 3) {
      c.save();
      c.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const ang = (i * Math.PI) / spikes - Math.PI / 2;
        const x = cx + Math.cos(ang) * r;
        const y = cy + Math.sin(ang) * r;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.lineWidth = strokeW;
      c.strokeStyle = PAL.ink;
      c.stroke();
      c.restore();
    }

    function drawBackground() {
      c.fillStyle = PAL.cream;
      c.fillRect(0, 0, W, H);

      // Rotating pop-art sunburst rays from center
      c.save();
      c.translate(W * 0.5, H * 0.48);
      c.rotate(state.bgSpin);
      const rays = 18;
      const maxR = Math.hypot(W, H);
      for (let i = 0; i < rays; i++) {
        const a0 = (i * Math.PI * 2) / rays;
        const a1 = a0 + Math.PI / rays;
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, maxR, a0, a1);
        c.closePath();
        c.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.42)' : 'rgba(255, 251, 235, 0.45)';
        c.fill();
      }
      c.restore();

      // Halftone Ben-Day overlay
      const pat = getDotPattern();
      if (pat) {
        c.fillStyle = pat;
        c.fillRect(0, 0, W, H);
      }

      // Split side diagonal color accents (P1 crimson left, P2 cobalt right)
      c.save();
      c.globalAlpha = 0.12;
      c.fillStyle = PAL.p1;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(W * 0.28, 0);
      c.lineTo(W * 0.16, H);
      c.lineTo(0, H);
      c.closePath();
      c.fill();

      c.fillStyle = PAL.p2;
      c.beginPath();
      c.moveTo(W, 0);
      c.lineTo(W * 0.72, 0);
      c.lineTo(W * 0.84, H);
      c.lineTo(W, H);
      c.closePath();
      c.fill();
      c.restore();

      // Thick comic page outer border
      c.strokeStyle = PAL.ink;
      c.lineWidth = 8;
      c.strokeRect(4, 4, W - 8, H - 8);
    }

    function drawScoreboard() {
      const topY = 18;
      const boxW = clamp(W * 0.3, 165, 250);
      const boxH = 68;

      // P1 Panel
      const p1Scale = 1 + state.p1.bounce * 0.08;
      c.save();
      c.translate(22 + boxW * 0.5, topY + boxH * 0.5);
      c.scale(p1Scale, p1Scale);
      drawComicBox(-boxW * 0.5, -boxH * 0.5, boxW, boxH, state.p1.lockTimer > 0 ? '#fecdd3' : PAL.white, 4, 5, 10);
      // Left color stripe
      c.fillStyle = PAL.p1;
      roundRect(-boxW * 0.5 + 3, -boxH * 0.5 + 3, 14, boxH - 6, 6);
      c.fill();

      c.fillStyle = PAL.p1;
      c.font = '900 17px "PingFang SC", "Microsoft YaHei", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('P1 红队', -boxW * 0.5 + 24, -boxH * 0.5 + 10);

      // Score pips
      for (let i = 0; i < TARGET_SCORE; i++) {
        const px = -boxW * 0.5 + 30 + i * 16;
        const py = 12;
        c.beginPath();
        c.arc(px, py, 5.5, 0, Math.PI * 2);
        c.fillStyle = i < state.p1.score ? PAL.p1 : '#e5e7eb';
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = PAL.ink;
        c.stroke();
      }

      // Big score number
      c.fillStyle = PAL.ink;
      c.font = '900 36px Impact, "Arial Black", sans-serif';
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      c.fillText(String(state.p1.score), boxW * 0.5 - 14, 2);
      c.restore();

      // P2 Panel
      const p2Scale = 1 + state.p2.bounce * 0.08;
      c.save();
      c.translate(W - 22 - boxW * 0.5, topY + boxH * 0.5);
      c.scale(p2Scale, p2Scale);
      drawComicBox(-boxW * 0.5, -boxH * 0.5, boxW, boxH, state.p2.lockTimer > 0 ? '#dbeafe' : PAL.white, 4, 5, 10);
      c.fillStyle = PAL.p2;
      roundRect(boxW * 0.5 - 17, -boxH * 0.5 + 3, 14, boxH - 6, 6);
      c.fill();

      c.fillStyle = PAL.p2;
      c.font = '900 17px "PingFang SC", "Microsoft YaHei", sans-serif';
      c.textAlign = 'right';
      c.textBaseline = 'top';
      c.fillText('P2 蓝队', boxW * 0.5 - 24, -boxH * 0.5 + 10);

      for (let i = 0; i < TARGET_SCORE; i++) {
        const px = boxW * 0.5 - 30 - i * 16;
        const py = 12;
        c.beginPath();
        c.arc(px, py, 5.5, 0, Math.PI * 2);
        c.fillStyle = i < state.p2.score ? PAL.p2 : '#e5e7eb';
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = PAL.ink;
        c.stroke();
      }

      c.fillStyle = PAL.ink;
      c.font = '900 36px Impact, "Arial Black", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(String(state.p2.score), -boxW * 0.5 + 14, 2);
      c.restore();

      // Center VS / Goal badge
      const midW = 112;
      drawComicBox(W * 0.5 - midW * 0.5, topY + 10, midW, 48, PAL.creamShade, 3.5, 4, 24);
      c.fillStyle = PAL.ink;
      c.font = '900 16px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`先得 ${TARGET_SCORE} 分`, W * 0.5, topY + 26);
      c.font = '700 11px "PingFang SC", sans-serif';
      c.fillText(`第 ${Math.max(1, state.round)} 题`, W * 0.5, topY + 45);
    }

    function drawCenterStage() {
      const cx = W * 0.5;
      const cy = H * 0.49;
      const cardW = clamp(W * 0.44, 250, 380);
      const cardH = clamp(H * 0.36, 170, 230);

      if (state.phase === 'ready') {
        drawComicBox(cx - cardW * 0.5, cy - cardH * 0.5, cardW, cardH, PAL.white, 5, 8, 18);
        c.fillStyle = PAL.ink;
        c.font = '900 34px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('波普色盲对决!', cx, cy - 18);
        c.font = '800 16px "PingFang SC", sans-serif';
        c.fillStyle = PAL.crimson;
        c.fillText('看清上方指令: 按「字义」或「字色」抢答!', cx, cy + 28);
        return;
      }

      if (!state.question) return;
      const q = state.question;
      const isMeaning = q.mode === 'meaning';

      // Rule Banner above the card
      const ruleW = clamp(W * 0.46, 260, 390);
      const ruleH = 54;
      const ruleY = cy - cardH * 0.5 - ruleH - 16;
      const ruleScale = 1 + Math.sin(state.rulePop * Math.PI) * 0.16;

      c.save();
      c.translate(cx, ruleY + ruleH * 0.5);
      c.scale(ruleScale, ruleScale);
      const bannerColor = isMeaning ? PAL.cobalt : PAL.crimson;
      drawComicBox(-ruleW * 0.5, -ruleH * 0.5, ruleW, ruleH, bannerColor, 4, 6, 12);

      // Decorative mini starbursts on rule banner corners
      drawStarburst(-ruleW * 0.5 + 16, 0, 7, 14, 7, PAL.creamShade, 2);
      drawStarburst(ruleW * 0.5 - 16, 0, 7, 14, 7, PAL.creamShade, 2);

      c.fillStyle = PAL.white;
      c.font = '900 24px "PingFang SC", "Microsoft YaHei", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const ruleLabel = isMeaning ? '▶ 按【字 义】选! (读字)' : '▶ 按【字 色】选! (看色)';
      c.fillText(ruleLabel, 0, 1);
      c.restore();

      // Main Stroop Card
      const popScale = 1 + Math.sin(state.cardPop * Math.PI) * 0.12;
      c.save();
      c.translate(cx, cy);
      c.rotate(q.tilt);
      c.scale(popScale, popScale);

      drawComicBox(-cardW * 0.5, -cardH * 0.5, cardW, cardH, q.cardTint, 5, 9, 18);

      // Inner decorative dashed comic frame
      c.strokeStyle = 'rgba(17,17,17,0.18)';
      c.lineWidth = 2;
      c.setLineDash([6, 6]);
      roundRect(-cardW * 0.5 + 12, -cardH * 0.5 + 12, cardW - 24, cardH - 24, 10);
      c.stroke();
      c.setLineDash([]);

      // Big Stroop Chinese Word rendered in the ink color
      const wordObj = COLORS[q.wordIdx];
      const inkObj = COLORS[q.colorIdx];
      const fontSize = clamp(cardH * 0.62, 86, 134);

      c.font = `900 ${fontSize}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';

      // Pop-art shadow behind character
      c.fillStyle = PAL.ink;
      c.fillText(wordObj.label, 6, 8);

      // Thick comic black stroke + vivid fill
      c.lineWidth = 10;
      c.lineJoin = 'round';
      c.strokeStyle = PAL.ink;
      c.strokeText(wordObj.label, 0, 2);
      c.fillStyle = inkObj.hex;
      c.fillText(wordObj.label, 0, 2);

      // Subtle English subtitle in same ink color
      c.font = '900 16px Impact, "Arial Black", sans-serif';
      c.fillStyle = inkObj.hex;
      c.fillText(wordObj.en, 0, cardH * 0.36);

      // Between-round Stamp overlay
      if (state.phase === 'between') {
        c.fillStyle = 'rgba(255, 243, 176, 0.88)';
        roundRect(-cardW * 0.5 + 6, -cardH * 0.5 + 6, cardW - 12, cardH - 12, 14);
        c.fill();
        c.fillStyle = state.roundResultColor;
        c.font = '900 28px "PingFang SC", sans-serif';
        c.fillText(state.roundResultText, 0, -14);
        c.fillStyle = PAL.ink;
        c.font = '800 16px "PingFang SC", sans-serif';
        c.fillText(state.roundResultSub, 0, 24);
      }

      c.restore();
    }

    function drawKeyPanels() {
      p1BtnRects = [];
      p2BtnRects = [];
      const btnW = clamp(W * 0.115, 68, 108);
      const btnH = clamp(H * 0.135, 64, 86);
      const gap = 12;
      const groupW = btnW * 3 + gap * 2;
      const y = H - btnH - 28;

      const drawGroup = (playerNum, startX, pObj, rects) => {
        // Player label strip above keys
        c.save();
        c.fillStyle = PAL.ink;
        c.font = '900 14px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        const statusText =
          pObj.lockTimer > 0
            ? `⚡ 锁定中 ${(pObj.lockTimer).toFixed(1)}s`
            : pObj.combo >= 2
            ? `P${playerNum} 抢答键 · 🔥 ${pObj.combo}连击`
            : `P${playerNum} 抢答键 (${playerNum === 1 ? 'A / S / D' : 'J / K / L'})`;
        c.fillText(statusText, startX + groupW * 0.5, y - 14);
        c.restore();

        for (let i = 0; i < 3; i++) {
          const col = COLORS[i];
          const keyLabel = playerNum === 1 ? col.p1Key : col.p2Key;
          const bx = startX + i * (btnW + gap);
          const pressed = heldKeys.has(keyLabel);
          const locked = pObj.lockTimer > 0;
          const dy = pressed ? 4 : 0;

          rects.push({ x: bx, y, w: btnW, h: btnH, colorIdx: i });

          c.save();
          if (locked) c.globalAlpha = 0.45;
          drawComicBox(bx, y + dy, btnW, btnH, col.hex, 4, pressed ? 2 : 6, 12);

          // White keycap pill at top
          const capW = 32;
          const capH = 24;
          c.fillStyle = PAL.white;
          roundRect(bx + btnW * 0.5 - capW * 0.5, y + dy + 8, capW, capH, 6);
          c.fill();
          c.lineWidth = 2.5;
          c.strokeStyle = PAL.ink;
          c.stroke();

          c.fillStyle = PAL.ink;
          c.font = '900 15px monospace';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(keyLabel, bx + btnW * 0.5, y + dy + 20);

          // Color name
          c.fillStyle = PAL.white;
          c.font = '900 22px "PingFang SC", sans-serif';
          c.strokeStyle = PAL.ink;
          c.lineWidth = 4;
          c.strokeText(col.label, bx + btnW * 0.5, y + dy + btnH - 22);
          c.fillText(col.label, bx + btnW * 0.5, y + dy + btnH - 22);
          c.restore();
        }
      };

      const p1StartX = clamp(W * 0.25 - groupW * 0.5, 22, W * 0.48 - groupW);
      const p2StartX = clamp(W * 0.75 - groupW * 0.5, W * 0.52, W - 22 - groupW);
      drawGroup(1, p1StartX, state.p1, p1BtnRects);
      drawGroup(2, p2StartX, state.p2, p2BtnRects);
    }

    function drawBurstsAndParticles() {
      for (const pt of particles) {
        const a = clamp(pt.life / pt.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.fillStyle = pt.color;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.5;
        if (pt.shape === 'dot') {
          c.beginPath();
          c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        } else {
          c.translate(pt.x, pt.y);
          c.rotate(pt.life * 8);
          c.fillRect(-pt.r, -pt.r, pt.r * 2, pt.r * 2);
          c.strokeRect(-pt.r, -pt.r, pt.r * 2, pt.r * 2);
        }
        c.restore();
      }

      for (const b of bursts) {
        const a = clamp(b.life / (b.maxLife * 0.4), 0, 1);
        c.save();
        c.globalAlpha = a;
        c.translate(b.x, b.y);
        c.scale(b.scale, b.scale);
        drawStarburst(0, 0, 11, 66, 44, PAL.creamShade, 3.5);
        c.fillStyle = b.color;
        c.font = '900 22px "PingFang SC", Impact, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.strokeStyle = PAL.white;
        c.lineWidth = 4;
        c.strokeText(b.text, 0, -6);
        c.fillText(b.text, 0, -6);
        c.fillStyle = PAL.ink;
        c.font = '900 12px "PingFang SC", sans-serif';
        c.fillText(b.sub, 0, 16);
        c.restore();
      }
    }

    function drawMatchOver() {
      c.save();
      c.fillStyle = 'rgba(17, 17, 17, 0.58)';
      c.fillRect(0, 0, W, H);

      const mw = clamp(W * 0.62, 330, 500);
      const mh = 290;
      const mx = W * 0.5 - mw * 0.5;
      const my = H * 0.5 - mh * 0.5;

      const winColor = state.winner === 1 ? PAL.p1 : PAL.p2;
      drawComicBox(mx, my, mw, mh, PAL.creamLight, 5, 10, 18);

      // Top ribbon
      drawComicBox(mx + 22, my - 26, mw - 44, 54, winColor, 4, 6, 12);
      c.fillStyle = PAL.white;
      c.font = '900 28px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`🏆 P${state.winner} ${state.winner === 1 ? '红队' : '蓝队'} 夺冠!`, W * 0.5, my + 2);

      // Score headline
      c.fillStyle = PAL.ink;
      c.font = '900 42px Impact, "Arial Black", sans-serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, my + 78);

      // Player stats comparison
      const fmtStats = (p) => {
        const avg = p.rts.length ? Math.round(p.rts.reduce((a, b) => a + b, 0) / p.rts.length) : '-';
        const best = p.bestRt ? `${p.bestRt}ms` : '-';
        return `最快 ${best} · 均速 ${avg}ms · 失误 ${p.wrong}`;
      };
      c.font = '800 14px "PingFang SC", sans-serif';
      c.fillStyle = PAL.p1;
      c.fillText(`P1: ${fmtStats(state.p1)}`, W * 0.5, my + 132);
      c.fillStyle = PAL.p2;
      c.fillText(`P2: ${fmtStats(state.p2)}`, W * 0.5, my + 162);

      // Rematch button
      const bw = 220;
      const bh = 52;
      const bx = W * 0.5 - bw * 0.5;
      const by = my + mh - 76;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      drawComicBox(bx, by, bw, bh, PAL.creamShade, 4, 5, 12);
      c.fillStyle = PAL.ink;
      c.font = '900 20px "PingFang SC", sans-serif';
      c.fillText('再来一局 (空格 / 点击)', W * 0.5, by + bh * 0.5 + 1);
      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawBackground();
      drawScoreboard();
      drawCenterStage();
      drawKeyPanels();
      drawBurstsAndParticles();
      c.restore();

      if (state.phase === 'matchover') drawMatchOver();
    }

    // IME / CapsLock proof key mapping
    function mapKey(e) {
      const code = e.code || '';
      const k = (e.key || '').toLowerCase();
      if (code === 'KeyA' || k === 'a') return { player: 1, colorIdx: 0, tag: 'A' };
      if (code === 'KeyS' || k === 's') return { player: 1, colorIdx: 1, tag: 'S' };
      if (code === 'KeyD' || k === 'd') return { player: 1, colorIdx: 2, tag: 'D' };
      if (code === 'KeyJ' || k === 'j') return { player: 2, colorIdx: 0, tag: 'J' };
      if (code === 'KeyK' || k === 'k') return { player: 2, colorIdx: 1, tag: 'K' };
      if (code === 'KeyL' || k === 'l') return { player: 2, colorIdx: 2, tag: 'L' };
      return null;
    }

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') resetMatch();
        return;
      }

      const m = mapKey(e);
      if (m) {
        heldKeys.add(m.tag);
        handleAnswer(m.player, m.colorIdx);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const m = mapKey(e);
      if (m) heldKeys.delete(m.tag);
    }, 'keyup');

    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (state.phase === 'matchover') {
        if (
          px >= rematchRect.x &&
          px <= rematchRect.x + rematchRect.w &&
          py >= rematchRect.y &&
          py <= rematchRect.y + rematchRect.h
        ) {
          resetMatch();
        }
        return;
      }

      for (const b of p1BtnRects) {
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          handleAnswer(1, b.colorIdx);
          return;
        }
      }
      for (const b of p2BtnRects) {
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          handleAnswer(2, b.colorIdx);
          return;
        }
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    resetMatch();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
