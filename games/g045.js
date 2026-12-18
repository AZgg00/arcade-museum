// g045: 波普色彩悖论 (Pop Art Stroop Reflex)
// Style: 波普艺术网点印刷 (Roy Lichtenstein / Ben-Day halftone comic poster)
// Palette: ['#fff100', '#ff006e', '#111111'] + vivid CMYK print inks

export default {
  id: 'g045',
  mount(container, ctx) {
    container.innerHTML = '';
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: c } = view;
    const { clamp, lerp } = ctx.utils;
    let W = view.w;
    let H = view.h;

    const COLORS = [
      { id: 0, name: '红', en: 'RED', hex: '#ff006e', light: '#ff6ba9', key: '1' },
      { id: 1, name: '蓝', en: 'BLUE', hex: '#0096ff', light: '#70c8ff', key: '2' },
      { id: 2, name: '黄', en: 'YELLOW', hex: '#ffd60a', light: '#fff280', key: '3' },
      { id: 3, name: '绿', en: 'GREEN', hex: '#16c60c', light: '#7ef278', key: '4' },
    ];

    const RULES = [
      { id: 'ink', label: '看墨色', sub: '选文字的实际印刷颜色', badge: '#ff006e', text: '#ffffff' },
      { id: 'word', label: '看字义', sub: '选汉字表达的颜色含义', badge: '#0096ff', text: '#ffffff' },
      { id: 'frame', label: '看画框', sub: '选外围波普边框的颜色', badge: '#111111', text: '#fff100' },
    ];

    const ONOMATOPOEIA = ['POW!', 'ZAP!', 'BAM!', 'SNAP!', 'POP!', 'BOOM!'];

    // Build reusable halftone pattern canvas
    const dotCanvas = document.createElement('canvas');
    dotCanvas.width = 16;
    dotCanvas.height = 16;
    const dc = dotCanvas.getContext('2d');
    dc.fillStyle = 'rgba(17, 17, 17, 0.14)';
    dc.beginPath();
    dc.arc(4, 4, 2.2, 0, Math.PI * 2);
    dc.arc(12, 12, 2.2, 0, Math.PI * 2);
    dc.fill();
    let halftonePattern = c.createPattern(dotCanvas, 'repeat');

    const redDotCanvas = document.createElement('canvas');
    redDotCanvas.width = 14;
    redDotCanvas.height = 14;
    const rdc = redDotCanvas.getContext('2d');
    rdc.fillStyle = 'rgba(255, 0, 110, 0.16)';
    rdc.beginPath();
    rdc.arc(7, 7, 2.5, 0, Math.PI * 2);
    rdc.fill();
    let redDotPattern = c.createPattern(redDotCanvas, 'repeat');

    let state = 'ready'; // ready | playing | gameover
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let lives = 3;
    let round = 0;
    let hits = 0;
    let misses = 0;
    let totalReactionMs = 0;
    let fever = 0; // 0..100
    let feverActive = false;
    let feverTimer = 0;

    let currentRule = RULES[0];
    let card = null;
    let cardTime = 0;
    let cardLimit = 3.0;
    let cardScale = 1;
    let cardShake = 0;
    let ruleFlash = 0;
    let screenShake = 0;
    let bgAngle = 0;
    let hitStop = 0;

    let btnRects = [];
    let btnPress = [0, 0, 0, 0];
    let hoverBtn = -1;
    let startBtnRect = { x: 0, y: 0, w: 0, h: 0 };

    const particles = [];
    const popups = [];

    function playComicChord(streak) {
      const notes = [330, 392, 440, 523.25, 587.33, 659.25, 783.99, 880];
      const base = notes[Math.min(notes.length - 1, streak % notes.length)];
      ctx.audio.playTone(base, 0.085, 'triangle', 0.28, base * 1.12);
      ctx.audio.playTone(base * 1.5, 0.11, 'sine', 0.18);
      ctx.audio.sfx('click', 'paper');
    }

    function playRuleFlip() {
      ctx.audio.playTone(480, 0.07, 'square', 0.16, 720);
      ctx.setTimeout(() => ctx.audio.playTone(720, 0.11, 'triangle', 0.22, 960), 65);
    }

    function spawnBurst(x, y, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = 120 + Math.random() * 260;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 40,
          size: 5 + Math.random() * 9,
          color: i % 3 === 0 ? '#111111' : color,
          life: 0.45 + Math.random() * 0.28,
          maxLife: 0.72,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 12,
          shape: i % 2 === 0 ? 'rect' : 'dot',
        });
      }
    }

    function spawnPopup(text, x, y, fill, stroke = '#111111', size = 28) {
      popups.push({
        text,
        x,
        y,
        vy: -75,
        fill,
        stroke,
        size,
        life: 0.78,
        maxLife: 0.78,
        rot: (Math.random() - 0.5) * 0.22,
      });
    }

    function nextCard(isFirst = false) {
      round++;
      const prevRule = currentRule;

      // Progressive rule pool
      let rulePool = [RULES[0]];
      if (round >= 4) rulePool = [RULES[0], RULES[1]];
      if (round >= 12) rulePool = [RULES[0], RULES[1], RULES[2]];

      // Switch rule rhythmically every few cards once unlocked
      const shouldSwitch =
        !isFirst &&
        rulePool.length > 1 &&
        (round === 4 || round === 12 || Math.random() < (round >= 18 ? 0.42 : 0.3));

      if (shouldSwitch) {
        const others = rulePool.filter((r) => r.id !== prevRule.id);
        currentRule = others[Math.floor(Math.random() * others.length)];
      } else if (isFirst) {
        currentRule = RULES[0];
      }

      const ruleChanged = !isFirst && currentRule.id !== prevRule.id;
      if (ruleChanged) {
        ruleFlash = 1.0;
        playRuleFlip();
        spawnPopup('规则切换!', W * 0.5, H * 0.24, '#fff100', '#111111', 30);
      }

      // Generate conflicting Stroop attributes
      const wordIdx = Math.floor(Math.random() * 4);
      let inkIdx = Math.floor(Math.random() * 4);
      // 82% chance of Stroop conflict between word and ink
      if (Math.random() < 0.82 && inkIdx === wordIdx) {
        inkIdx = (inkIdx + 1 + Math.floor(Math.random() * 3)) % 4;
      }
      let frameIdx = Math.floor(Math.random() * 4);
      if (Math.random() < 0.78 && (frameIdx === inkIdx || frameIdx === wordIdx)) {
        frameIdx = (inkIdx + 1 + Math.floor(Math.random() * 3)) % 4;
      }

      const answer =
        currentRule.id === 'ink' ? inkIdx : currentRule.id === 'word' ? wordIdx : frameIdx;

      card = {
        wordIdx,
        inkIdx,
        frameIdx,
        answer,
        tilt: (Math.random() - 0.5) * 0.08,
        deco: round >= 8 ? Math.floor(Math.random() * 3) : 0,
      };

      const baseLimit = clamp(3.15 - round * 0.042, 1.15, 3.15);
      cardLimit = baseLimit + (ruleChanged ? 0.55 : 0) + (isFirst ? 0.8 : 0);
      cardTime = cardLimit;
      cardScale = 0.55;
      updateHud();
    }

    function updateHud() {
      const stage = round < 4 ? '热身·单维' : round < 12 ? '进阶·双悖论' : '极限·三维狂潮';
      const mult = getMultiplier();
      ctx.setHudInfo(
        `${stage} | 规则:${currentRule.label} | 连击:${combo} (×${mult}) | 生命:${'♥'.repeat(lives)}${'♡'.repeat(3 - lives)}`
      );
    }

    function getMultiplier() {
      const base = 1 + Math.min(4, Math.floor(combo / 4));
      return feverActive ? base * 2 : base;
    }

    function startGame() {
      state = 'playing';
      score = 0;
      combo = 0;
      maxCombo = 0;
      lives = 3;
      round = 0;
      hits = 0;
      misses = 0;
      totalReactionMs = 0;
      fever = 0;
      feverActive = false;
      feverTimer = 0;
      ruleFlash = 0;
      screenShake = 0;
      particles.length = 0;
      popups.length = 0;
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('click', 'paper');
      nextCard(true);
    }

    function handleChoice(colorIdx) {
      if (state !== 'playing' || !card || hitStop > 0) return;
      btnPress[colorIdx] = 1;
      const btn = btnRects[colorIdx];
      const bx = btn ? btn.x + btn.w * 0.5 : W * 0.5;
      const by = btn ? btn.y + btn.h * 0.5 : H * 0.78;

      if (colorIdx === card.answer) {
        const elapsed = Math.max(0.05, cardLimit - cardTime);
        totalReactionMs += elapsed * 1000;
        hits++;
        combo++;
        if (combo > maxCombo) maxCombo = combo;

        const fast = cardTime / cardLimit > 0.56;
        const mult = getMultiplier();
        const pts = (fast ? 150 : 100) * mult;
        score += pts;
        ctx.reportScore(score);

        if (!feverActive) {
          fever = clamp(fever + (fast ? 18 : 12), 0, 100);
          if (fever >= 100) {
            feverActive = true;
            feverTimer = 7.5;
            ctx.audio.sfx('win', 'retro');
            spawnPopup('POP FEVER ×2!', W * 0.5, H * 0.36, '#fff100', '#ff006e', 36);
            spawnBurst(W * 0.5, H * 0.45, '#ff006e', 28);
          }
        } else {
          feverTimer = Math.min(8.5, feverTimer + 0.35);
        }

        playComicChord(combo);
        const word = fast
          ? ONOMATOPOEIA[Math.floor(Math.random() * ONOMATOPOEIA.length)]
          : `+${pts}`;
        spawnPopup(word, bx, by - 26, '#fff100', '#111111', fast ? 30 : 24);
        if (fast) {
          spawnPopup(`极速 +${pts}`, W * 0.5, H * 0.46, '#ffffff', '#ff006e', 22);
        }
        spawnBurst(bx, by, COLORS[colorIdx].hex, fast ? 20 : 12);
        hitStop = 0.04;
        nextCard(false);
      } else {
        triggerMiss(bx, by, '错色!');
      }
    }

    function triggerMiss(x, y, label) {
      misses++;
      combo = 0;
      fever = Math.max(0, fever - 35);
      feverActive = false;
      feverTimer = 0;
      lives--;
      screenShake = 14;
      cardShake = 1;
      ctx.audio.sfx('error', 'retro');
      spawnPopup(label, x, y - 20, '#ff006e', '#111111', 34);
      spawnBurst(x, y, '#111111', 18);
      updateHud();

      if (lives <= 0) {
        state = 'gameover';
        ctx.reportState('gameover');
        ctx.reportScore(score);
      } else {
        nextCard(false);
      }
    }

    function drawComicBox(x, y, w, h, fill, shadow = 6, lineWidth = 4) {
      c.fillStyle = '#111111';
      c.fillRect(x + shadow, y + shadow, w, h);
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
      c.strokeStyle = '#111111';
      c.lineWidth = lineWidth;
      c.strokeRect(x, y, w, h);
    }

    function drawStarburst(cx, cy, rOuter, rInner, spikes, fill, stroke = '#111111', lw = 3.5, rot = 0) {
      c.save();
      c.translate(cx, cy);
      c.rotate(rot);
      c.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? rOuter : rInner;
        const a = (i * Math.PI) / spikes;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.lineWidth = lw;
      c.strokeStyle = stroke;
      c.stroke();
      c.restore();
    }

    function computeLayout() {
      const pad = clamp(W * 0.04, 14, 34);
      const btnCount = 4;
      const gap = clamp(W * 0.022, 10, 20);
      const maxBarW = Math.min(W - pad * 2, 720);
      const btnW = (maxBarW - gap * (btnCount - 1)) / btnCount;
      const btnH = clamp(H * 0.17, 68, 108);
      const startX = (W - maxBarW) * 0.5;
      const btnY = H - btnH - clamp(H * 0.055, 18, 36);

      btnRects = COLORS.map((_, i) => ({
        x: startX + i * (btnW + gap),
        y: btnY,
        w: btnW,
        h: btnH,
      }));
    }

    function drawBackground() {
      // Base Pop Yellow
      c.fillStyle = feverActive ? '#ff006e' : '#fff100';
      c.fillRect(0, 0, W, H);

      // Sunburst comic rays
      c.save();
      c.translate(W * 0.5, H * 0.44);
      c.rotate(bgAngle);
      const rayCount = 18;
      const maxR = Math.hypot(W, H);
      c.fillStyle = feverActive ? 'rgba(255, 241, 0, 0.24)' : 'rgba(255, 255, 255, 0.34)';
      for (let i = 0; i < rayCount; i++) {
        const a0 = (i * Math.PI * 2) / rayCount;
        const a1 = a0 + Math.PI / rayCount;
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, maxR, a0, a1);
        c.closePath();
        c.fill();
      }
      c.restore();

      // Halftone Ben-Day overlay
      if (halftonePattern) {
        c.fillStyle = halftonePattern;
        c.fillRect(0, 0, W, H);
      }

      // Comic outer page border
      c.strokeStyle = '#111111';
      c.lineWidth = 8;
      c.strokeRect(4, 4, W - 8, H - 8);
    }

    function drawTopBar() {
      const pad = clamp(W * 0.035, 14, 28);
      const topY = 16;
      const barH = clamp(H * 0.09, 44, 58);

      // Score comic panel
      const scoreW = clamp(W * 0.26, 128, 210);
      drawComicBox(pad, topY, scoreW, barH, '#ffffff', 5, 3.5);
      c.fillStyle = '#111111';
      c.font = '900 11px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('SCORE 得分', pad + 10, topY + 6);
      c.fillStyle = '#ff006e';
      c.font = `900 ${clamp(barH * 0.48, 20, 28)}px system-ui, sans-serif`;
      c.fillText(`${score}`, pad + 10, topY + 20);

      // Lives + Fever panel on right
      const rightW = clamp(W * 0.32, 150, 250);
      const rightX = W - pad - rightW;
      drawComicBox(rightX, topY, rightW, barH, '#ffffff', 5, 3.5);

      // Hearts
      const heartY = topY + 16;
      for (let i = 0; i < 3; i++) {
        const hx = rightX + 18 + i * 24;
        c.fillStyle = i < lives ? '#ff006e' : '#e2e8f0';
        c.strokeStyle = '#111111';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(hx - 4, heartY - 2, 5.5, 0, Math.PI * 2);
        c.arc(hx + 4, heartY - 2, 5.5, 0, Math.PI * 2);
        c.moveTo(hx - 9, heartY);
        c.lineTo(hx, heartY + 10);
        c.lineTo(hx + 9, heartY);
        c.fill();
        c.stroke();
      }

      // Fever bar
      const fx = rightX + 94;
      const fw = rightW - 106;
      c.fillStyle = '#111111';
      c.font = '900 10px system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText(feverActive ? 'FEVER ×2!' : `COMBO ×${getMultiplier()}`, fx, topY + 7);
      c.fillStyle = '#e5e7eb';
      c.fillRect(fx, topY + 23, fw, 14);
      const fillRatio = feverActive ? clamp(feverTimer / 7.5, 0, 1) : fever / 100;
      c.fillStyle = feverActive ? '#fff100' : '#ff006e';
      c.fillRect(fx, topY + 23, fw * fillRatio, 14);
      c.strokeStyle = '#111111';
      c.lineWidth = 2.5;
      c.strokeRect(fx, topY + 23, fw, 14);
    }

    function drawRuleBanner() {
      const bannerW = clamp(W * 0.42, 220, 360);
      const bannerH = clamp(H * 0.115, 56, 74);
      const bx = (W - bannerW) * 0.5;
      const by = clamp(H * 0.135, 68, 92);

      c.save();
      if (ruleFlash > 0) {
        const pulse = 1 + Math.sin(ruleFlash * Math.PI * 4) * 0.08 * ruleFlash;
        c.translate(W * 0.5, by + bannerH * 0.5);
        c.scale(pulse, pulse);
        c.translate(-W * 0.5, -(by + bannerH * 0.5));
      }

      drawComicBox(bx, by, bannerW, bannerH, currentRule.badge, 6, 4);

      // Left comic tag
      c.fillStyle = '#fff100';
      c.fillRect(bx + 8, by + 8, 54, bannerH - 16);
      c.strokeStyle = '#111111';
      c.lineWidth = 2.5;
      c.strokeRect(bx + 8, by + 8, 54, bannerH - 16);
      c.fillStyle = '#111111';
      c.font = '900 13px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('规则', bx + 35, by + bannerH * 0.5);

      // Rule title & subtitle
      c.fillStyle = currentRule.text;
      c.font = `900 ${clamp(bannerH * 0.44, 22, 30)}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillText(currentRule.label, bx + 62 + (bannerW - 70) * 0.5, by + bannerH * 0.36);

      c.fillStyle = currentRule.id === 'frame' ? '#ffffff' : '#fff100';
      c.font = '800 12px system-ui, sans-serif';
      c.fillText(currentRule.sub, bx + 62 + (bannerW - 70) * 0.5, by + bannerH * 0.74);

      c.restore();
    }

    function drawStroopCard() {
      if (!card) return;
      const cx = W * 0.5;
      const cy = H * 0.48;
      const cardW = clamp(W * 0.48, 230, 390);
      const cardH = clamp(H * 0.28, 138, 200);

      const frameColor = COLORS[card.frameIdx].hex;
      const inkColor = COLORS[card.inkIdx].hex;
      const wordText = COLORS[card.wordIdx].name;

      c.save();
      const shakeX = cardShake > 0 ? Math.sin(cardShake * 40) * 10 * cardShake : 0;
      c.translate(cx + shakeX, cy);
      c.rotate(card.tilt);
      c.scale(cardScale, cardScale);

      // Outer thick comic frame (shows frame color!)
      const framePad = currentRule.id === 'frame' ? 20 : 14;
      drawComicBox(
        -cardW * 0.5 - framePad,
        -cardH * 0.5 - framePad,
        cardW + framePad * 2,
        cardH + framePad * 2,
        frameColor,
        10,
        5
      );

      // Inner crisp white paper card
      c.fillStyle = '#ffffff';
      c.fillRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH);
      if (redDotPattern) {
        c.fillStyle = redDotPattern;
        c.fillRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH);
      }
      c.strokeStyle = '#111111';
      c.lineWidth = 4;
      c.strokeRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH);

      // Corner comic registration marks
      c.fillStyle = '#111111';
      c.font = '900 11px monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText(`#${String(round).padStart(2, '0')}`, -cardW * 0.5 + 10, -cardH * 0.5 + 8);
      c.textAlign = 'right';
      c.fillText(currentRule.id.toUpperCase(), cardW * 0.5 - 10, -cardH * 0.5 + 8);

      // Big Pop-Art Stroop Character with offset black shadow & thick ink outline
      const fontSize = clamp(cardH * 0.62, 66, 114);
      c.font = `900 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';

      // Hard comic shadow
      c.fillStyle = '#111111';
      c.fillText(wordText, 5, 8);
      // Ink fill + heavy outline
      c.fillStyle = inkColor;
      c.fillText(wordText, 0, 2);
      c.lineWidth = 4.5;
      c.strokeStyle = '#111111';
      c.strokeText(wordText, 0, 2);

      c.restore();

      // Fuse Timer Bar directly beneath card
      const barW = cardW + 28;
      const barH = 16;
      const bx = cx - barW * 0.5;
      const by = cy + cardH * 0.5 + 32;
      const ratio = clamp(cardTime / cardLimit, 0, 1);

      c.fillStyle = '#111111';
      c.fillRect(bx + 4, by + 4, barW, barH);
      c.fillStyle = '#ffffff';
      c.fillRect(bx, by, barW, barH);
      c.fillStyle = ratio < 0.28 ? '#ff006e' : ratio < 0.55 ? '#ffd60a' : '#16c60c';
      c.fillRect(bx, by, barW * ratio, barH);
      c.strokeStyle = '#111111';
      c.lineWidth = 3.5;
      c.strokeRect(bx, by, barW, barH);

      // Combo Starburst badge on right of card
      if (combo >= 2) {
        const sx = Math.min(W - 58, cx + cardW * 0.5 + 64);
        const sy = cy - cardH * 0.3;
        drawStarburst(sx, sy, 42, 30, 11, '#ff006e', '#111111', 3.5, bgAngle * 1.4);
        c.fillStyle = '#fff100';
        c.font = '900 18px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`${combo}连!`, sx, sy);
      }
    }

    function drawButtons() {
      btnRects.forEach((r, i) => {
        const col = COLORS[i];
        const press = btnPress[i];
        const offset = press * 5;
        const isHover = hoverBtn === i && state === 'playing';

        // Hard shadow
        c.fillStyle = '#111111';
        c.fillRect(r.x + 6, r.y + 6, r.w, r.h);

        // Button face
        const bx = r.x + offset;
        const by = r.y + offset - (isHover ? 2 : 0);
        c.fillStyle = col.hex;
        c.fillRect(bx, by, r.w, r.h);

        // Inner highlight strip
        c.fillStyle = 'rgba(255,255,255,0.28)';
        c.fillRect(bx + 4, by + 4, r.w - 8, 12);

        // Thick ink border
        c.strokeStyle = '#111111';
        c.lineWidth = 4;
        c.strokeRect(bx, by, r.w, r.h);

        // Keycap badge
        c.fillStyle = '#ffffff';
        c.fillRect(bx + 8, by + 8, 24, 24);
        c.strokeStyle = '#111111';
        c.lineWidth = 2.5;
        c.strokeRect(bx + 8, by + 8, 24, 24);
        c.fillStyle = '#111111';
        c.font = '900 14px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(col.key, bx + 20, by + 20);

        // Color Name
        const textColor = col.id === 2 ? '#111111' : '#ffffff';
        c.font = `900 ${clamp(r.h * 0.42, 24, 38)}px "PingFang SC", system-ui, sans-serif`;
        c.fillStyle = '#111111';
        c.fillText(col.name, bx + r.w * 0.5 + 2, by + r.h * 0.56 + 2);
        c.fillStyle = textColor;
        c.fillText(col.name, bx + r.w * 0.5, by + r.h * 0.56);
      });
    }

    function drawOverlay() {
      if (state === 'playing') return;
      c.fillStyle = 'rgba(17, 17, 17, 0.52)';
      c.fillRect(0, 0, W, H);

      const panelW = clamp(W * 0.72, 290, 480);
      const panelH = state === 'ready' ? clamp(H * 0.56, 270, 350) : clamp(H * 0.6, 295, 380);
      const px = (W - panelW) * 0.5;
      const py = (H - panelH) * 0.5;

      drawComicBox(px, py, panelW, panelH, '#ffffff', 10, 5);

      // Header ribbon
      c.fillStyle = state === 'ready' ? '#ff006e' : '#111111';
      c.fillRect(px, py, panelW, 60);
      c.strokeStyle = '#111111';
      c.lineWidth = 4;
      c.strokeRect(px, py, panelW, 60);

      c.fillStyle = '#fff100';
      c.font = '900 26px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(state === 'ready' ? '波普色彩悖论' : '印刷终止 · 结算', W * 0.5, py + 30);

      c.fillStyle = '#111111';
      if (state === 'ready') {
        c.font = '800 16px system-ui, sans-serif';
        c.fillText('规则随时切换：看墨色 · 看字义 · 看画框', W * 0.5, py + 98);
        c.font = '700 14px system-ui, sans-serif';
        c.fillStyle = '#334155';
        c.fillText('按数字键 1-4 或点击下方波普色块作答', W * 0.5, py + 128);
        c.fillText('极速连击可蓄满 POP FEVER 触发双倍得分！', W * 0.5, py + 154);

        // Mini example badges
        const tags = ['1 红', '2 蓝', '3 黄', '4 绿'];
        const tw = 66;
        const gap = 10;
        const startX = W * 0.5 - (tw * 4 + gap * 3) * 0.5;
        tags.forEach((t, i) => {
          drawComicBox(startX + i * (tw + gap), py + 178, tw, 34, COLORS[i].hex, 3, 2.5);
          c.fillStyle = i === 2 ? '#111111' : '#ffffff';
          c.font = '900 14px system-ui, sans-serif';
          c.fillText(t, startX + i * (tw + gap) + tw * 0.5, py + 195);
        });
      } else {
        const avgMs = hits > 0 ? Math.round(totalReactionMs / hits) : 0;
        const acc = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0;
        const best = Math.max(score, ctx.getBestScore() || 0);

        c.fillStyle = '#ff006e';
        c.font = '900 44px system-ui, sans-serif';
        c.fillText(`${score}`, W * 0.5, py + 106);

        c.fillStyle = '#111111';
        c.font = '800 14px system-ui, sans-serif';
        c.fillText(`最高纪录: ${best}   |   最高连击: ${maxCombo}`, W * 0.5, py + 152);
        c.fillText(`平均反应: ${avgMs} ms   |   准确率: ${acc}%`, W * 0.5, py + 180);
        c.fillStyle = '#475569';
        c.fillText(`完成轮次: ${hits} 题`, W * 0.5, py + 208);
      }

      // Start / Restart button
      const bw = 200;
      const bh = 52;
      startBtnRect = { x: W * 0.5 - bw * 0.5, y: py + panelH - 76, w: bw, h: bh };
      drawComicBox(startBtnRect.x, startBtnRect.y, bw, bh, '#fff100', 5, 4);
      c.fillStyle = '#111111';
      c.font = '900 20px system-ui, sans-serif';
      c.fillText(state === 'ready' ? '开始挑战 (空格)' : '再来一局 (空格)', W * 0.5, startBtnRect.y + bh * 0.5);
    }

    function drawParticlesAndPopups() {
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.color;
        c.strokeStyle = '#111111';
        c.lineWidth = 2;
        if (p.shape === 'rect') {
          c.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
          c.strokeRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
        } else {
          c.beginPath();
          c.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
        c.restore();
      }

      for (const pop of popups) {
        const a = clamp(pop.life / pop.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.translate(pop.x, pop.y);
        c.rotate(pop.rot);
        c.font = `900 ${pop.size}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 5;
        c.strokeStyle = pop.stroke;
        c.strokeText(pop.text, 0, 0);
        c.fillStyle = pop.fill;
        c.fillText(pop.text, 0, 0);
        c.restore();
      }
    }

    function getCanvasPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onPointerDown = (e) => {
      const { x, y } = getCanvasPos(e);
      if (state !== 'playing') {
        const b = startBtnRect;
        if (x >= b.x - 16 && x <= b.x + b.w + 16 && y >= b.y - 16 && y <= b.y + b.h + 16) {
          startGame();
        } else {
          startGame();
        }
        return;
      }
      for (let i = 0; i < btnRects.length; i++) {
        const r = btnRects[i];
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
          handleChoice(i);
          return;
        }
      }
    };

    const onPointerMove = (e) => {
      const { x, y } = getCanvasPos(e);
      hoverBtn = -1;
      for (let i = 0; i < btnRects.length; i++) {
        const r = btnRects[i];
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
          hoverBtn = i;
          break;
        }
      }
      canvas.style.cursor = hoverBtn >= 0 || state !== 'playing' ? 'pointer' : 'default';
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
    });

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (state !== 'playing') {
        if (e.code === 'Space' || e.code === 'Enter') startGame();
        return;
      }
      if (e.key === '1' || e.code === 'Numpad1') handleChoice(0);
      else if (e.key === '2' || e.code === 'Numpad2') handleChoice(1);
      else if (e.key === '3' || e.code === 'Numpad3') handleChoice(2);
      else if (e.key === '4' || e.code === 'Numpad4') handleChoice(3);
    });

    ctx.onResize(() => {
      const size = view.resize();
      W = size.w;
      H = size.h;
      halftonePattern = c.createPattern(dotCanvas, 'repeat');
      redDotPattern = c.createPattern(redDotCanvas, 'repeat');
      computeLayout();
    });

    computeLayout();
    ctx.setHudInfo('按空格或点击开始 · 1-4键选择对应颜色');

    ctx.raf((dt) => {
      bgAngle += dt * (feverActive ? 0.65 : 0.16);
      if (hitStop > 0) hitStop = Math.max(0, hitStop - dt);
      if (ruleFlash > 0) ruleFlash = Math.max(0, ruleFlash - dt * 1.4);
      if (cardShake > 0) cardShake = Math.max(0, cardShake - dt * 3.5);
      if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 42);
      cardScale = lerp(cardScale, 1, Math.min(1, dt * 16));
      for (let i = 0; i < 4; i++) btnPress[i] = Math.max(0, btnPress[i] - dt * 8);

      if (state === 'playing' && card) {
        if (feverActive) {
          feverTimer -= dt;
          if (feverTimer <= 0) {
            feverActive = false;
            fever = 0;
            updateHud();
          }
        }
        cardTime -= dt;
        if (cardTime <= 0) {
          triggerMiss(W * 0.5, H * 0.48, '超时!');
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 520 * dt;
        p.rot += p.vrot * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y += pop.vy * dt;
        pop.vy *= 0.94;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      c.save();
      if (screenShake > 0) {
        c.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
      }
      drawBackground();
      drawTopBar();
      if (state === 'playing' || card) {
        drawRuleBanner();
        drawStroopCard();
      }
      drawButtons();
      drawParticlesAndPopups();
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
