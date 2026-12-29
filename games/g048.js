// g048 — 打字机流星防卫 (Typewriter Meteor Guard)
// Visual Style: 机械打字机稿纸 (纸艺与印刷) | Palette: ['#f4ecd8', '#2b2b2b', '#b91c1c']

const WORD_TIERS = [
  // Tier 0: 3-4 letters (fast warmup)
  [
    'ink', 'pen', 'sky', 'sun', 'key', 'arc', 'orb', 'ash', 'map', 'dew',
    'oak', 'fox', 'owl', 'jam', 'cup', 'hat', 'tap', 'bell', 'star', 'moon',
    'wind', 'rain', 'dust', 'book', 'lamp', 'note', 'page', 'type', 'mark', 'seal',
    'town', 'roof', 'gate', 'mill', 'well', 'road', 'pine', 'leaf', 'bird', 'song',
  ],
  // Tier 1: 5-6 letters
  [
    'paper', 'stamp', 'draft', 'quill', 'comet', 'spark', 'blaze', 'ember',
    'clock', 'tower', 'stone', 'river', 'cloud', 'storm', 'light', 'flame',
    'brass', 'lever', 'press', 'print', 'folio', 'glyph', 'verse', 'prose',
    'guard', 'watch', 'flare', 'orbit', 'pulse', 'crisp', 'swift', 'steel',
    'letter', 'ribbon', 'margin', 'carbon', 'scroll', 'meteor', 'beacon', 'harbor',
    'bridge', 'meadow', 'forest', 'breeze', 'lantern', 'shadow', 'silver', 'copper',
  ],
  // Tier 2: 7-9 letters (heavy meteors & late waves)
  [
    'carriage', 'manuscript', 'typeface', 'editorial', 'chronicle', 'telegraph',
    'observatory', 'starlight', 'celestial', 'trajectory', 'parchment', 'signature',
    'blueprint', 'pendulum', 'barometer', 'almanac', 'dispatch', 'headline',
    'typewriter', 'bookshop', 'clockwork', 'windmill', 'lighthouse', 'fortress',
    'monolith', 'asteroid', 'atmosphere', 'afterglow', 'firestorm', 'shockwave',
    'keystroke', 'mechanical', 'craftsman', 'postscript', 'inkbottle', 'newsprint',
  ],
];

export default {
  id: 'g048',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';

    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    let W = view.w;
    let H = view.h;

    // Pre-build subtle cotton-paper noise tile
    const paperTile = document.createElement('canvas');
    paperTile.width = 96;
    paperTile.height = 96;
    const pt = paperTile.getContext('2d');
    pt.fillStyle = '#f4ecd8';
    pt.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 650; i++) {
      const x = (i * 37) % 96;
      const y = (i * 61 + Math.floor(i / 11) * 13) % 96;
      pt.fillStyle = i % 3 === 0 ? 'rgba(43,43,43,0.035)' : 'rgba(139,105,65,0.045)';
      pt.fillRect(x, y, 1, 1);
    }
    const paperPat = g.createPattern(paperTile, 'repeat');

    const { clamp, lerp } = ctx.utils;

    // Town buildings rendered as pen-and-ink sketches along bottom margin
    const BUILDING_DEFS = [
      { kind: 'mill', label: '风车坊' },
      { kind: 'bakery', label: '面包铺' },
      { kind: 'clock', label: '钟楼' },
      { kind: 'press', label: '印刷所' },
      { kind: 'school', label: '书院' },
    ];

    let state = 'playing'; // 'playing' | 'gameover'
    let score = 0;
    let wave = 1;
    let wordsCleared = 0;
    let combo = 0;
    let maxCombo = 0;
    let empCharge = 40; // 0..100
    let empFlash = 0;
    let empWaveR = 0;
    let empWaveAlpha = 0;

    let totalChars = 0;
    let correctChars = 0;
    let startTime = 0; // set on first keystroke for fair WPM
    let elapsedPlay = 0;
    let wpm = 0;

    let meteors = [];
    let activeId = null;
    let nextMeteorId = 1;
    let spawnTimer = 0.6;
    let buildings = [];
    let shots = [];
    let particles = [];
    let floaters = [];
    let smokePuffs = [];

    let shake = 0;
    let typebarKick = 0;
    let lastTypedChar = '';
    let mistypeFlash = 0;
    let carriageX = 0;

    // Button hit rect for mouse-clickable EMP lever & Restart button
    let empBtnRect = { x: 0, y: 0, w: 0, h: 0 };
    let restartBtnRect = { x: 0, y: 0, w: 0, h: 0 };

    function townY() {
      return H - 68;
    }

    function initBuildings() {
      buildings = BUILDING_DEFS.map((b, i) => ({
        ...b,
        idx: i,
        alive: true,
        damageFlash: 0,
      }));
    }

    function getBuildingX(idx) {
      const marginL = Math.max(76, W * 0.12);
      const marginR = Math.max(44, W * 0.08);
      const span = W - marginL - marginR;
      return marginL + (span * (idx + 0.5)) / buildings.length;
    }

    function pickWord(isHeavy, isEmp) {
      const usedStarts = new Set(meteors.map((m) => m.word[0]));
      let tierIdx = 0;
      if (isHeavy) tierIdx = 2;
      else if (wave >= 3 && Math.random() < 0.6) tierIdx = 1;
      else if (wave >= 5 && Math.random() < 0.35) tierIdx = 2;
      else if (wave === 2 && Math.random() < 0.4) tierIdx = 1;
      if (isEmp) tierIdx = Math.min(2, tierIdx + 1);

      const pool = WORD_TIERS[tierIdx];
      // Try to pick a word whose initial letter doesn't collide with existing meteors
      for (let tries = 0; tries < 24; tries++) {
        const w = pool[Math.floor(Math.random() * pool.length)];
        if (!usedStarts.has(w[0]) && !meteors.some((m) => m.word === w)) {
          return w;
        }
      }
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function spawnMeteor() {
      const aliveBldgs = buildings.filter((b) => b.alive);
      if (!aliveBldgs.length) return;
      const target = aliveBldgs[Math.floor(Math.random() * aliveBldgs.length)];
      const isEmp = empCharge < 100 && Math.random() < 0.14;
      const isHeavy = !isEmp && wave >= 2 && Math.random() < Math.min(0.32, 0.08 + wave * 0.04);
      const word = pickWord(isHeavy, isEmp);

      const padL = Math.max(92, W * 0.14);
      const padR = Math.max(64, W * 0.1);
      const sx = padL + Math.random() * Math.max(40, W - padL - padR);
      const sy = -24;
      const tx = getBuildingX(target.idx);
      const ty = townY() - 18;
      const distTotal = Math.hypot(tx - sx, ty - sy);

      const baseSpeed = 30 + wave * 6.5 + Math.min(28, wordsCleared * 0.45);
      const speed = baseSpeed * (isHeavy ? 0.78 : isEmp ? 1.08 : 0.92 + Math.random() * 0.24);

      meteors.push({
        id: nextMeteorId++,
        word,
        typed: 0,
        x: sx,
        y: sy,
        vx: ((tx - sx) / distTotal) * speed,
        vy: ((ty - sy) / distTotal) * speed,
        targetIdx: target.idx,
        isEmp,
        isHeavy,
        r: isHeavy ? 20 : isEmp ? 17 : 14,
        rot: Math.random() * Math.PI * 2,
        rotV: (Math.random() - 0.5) * 1.4,
        hitFlash: 0,
        trail: [],
      });
    }

    function addParticles(x, y, count, color, speed = 130) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.3 + Math.random() * 0.9) * speed;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          life: 0.4 + Math.random() * 0.45,
          maxLife: 0.85,
          size: 2 + Math.random() * 3.5,
          color,
          char: Math.random() < 0.3 ? '×*·•'[Math.floor(Math.random() * 4)] : null,
        });
      }
    }

    function addFloater(x, y, text, color = '#b91c1c', size = 15) {
      floaters.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95 });
    }

    function playTypeKeySfx(ok) {
      if (ok) {
        ctx.audio.playNoise(0.032, 0.22, 1600, 6200);
        ctx.audio.playTone(760 + Math.random() * 140, 0.032, 'triangle', 0.16, 360);
      } else {
        ctx.audio.playNoise(0.06, 0.26, 300, 1400);
        ctx.audio.playTone(170, 0.09, 'sawtooth', 0.16, 110);
      }
    }

    function triggerEMP() {
      if (state !== 'playing' || empCharge < 100) return;
      empCharge = 0;
      empFlash = 1;
      empWaveR = 20;
      empWaveAlpha = 1;
      shake = 12;
      ctx.audio.sfx('bell', 'paper');
      ctx.audio.playNoise(0.32, 0.35, 180, 2600);
      ctx.audio.playTone(520, 0.35, 'triangle', 0.24, 140);

      let cleared = 0;
      for (const m of meteors) {
        const pts = m.word.length * 15;
        score += pts;
        wordsCleared++;
        cleared++;
        addParticles(m.x, m.y, 16, '#b91c1c', 180);
        addParticles(m.x, m.y, 10, '#2b2b2b', 140);
        addFloater(m.x, m.y - 10, `+${pts}`, '#b91c1c', 16);
      }
      meteors = [];
      activeId = null;
      addFloater(W * 0.5, H * 0.42, `— EMP 稿页肃清 ×${cleared} —`, '#b91c1c', 22);
      ctx.reportScore(score);
      updateHud();
    }

    function destroyMeteor(m) {
      const mult = 1 + Math.floor(combo / 6) * 0.5;
      const basePts = m.word.length * (m.isHeavy ? 25 : 15) + (m.isEmp ? 40 : 0);
      const pts = Math.round(basePts * mult);
      score += pts;
      wordsCleared++;
      empCharge = clamp(empCharge + (m.isEmp ? 38 : m.isHeavy ? 16 : 9), 0, 100);

      // Wave progression every 8 words
      const nextWave = 1 + Math.floor(wordsCleared / 8);
      if (nextWave > wave) {
        wave = nextWave;
        addFloater(W * 0.5, H * 0.28, `第 ${wave} 波流星稿潮`, '#2b2b2b', 20);
      }

      ctx.audio.sfx('bell', 'paper');
      addParticles(m.x, m.y, 16, m.isEmp ? '#b91c1c' : '#2b2b2b', 150);
      addParticles(m.x, m.y, 8, '#b91c1c', 110);
      addFloater(m.x, m.y - 14, `+${pts}${m.isEmp ? ' EMP↑' : ''}`, '#b91c1c', 15);

      meteors = meteors.filter((x) => x.id !== m.id);
      if (activeId === m.id) activeId = null;
      ctx.reportScore(score);
      updateHud();
    }

    function updateHud() {
      const acc = totalChars > 0 ? Math.round((correctChars / totalChars) * 100) : 100;
      const alive = buildings.filter((b) => b.alive).length;
      const empTxt = empCharge >= 100 ? 'EMP就绪[空格/回车]' : `EMP:${Math.floor(empCharge)}%`;
      ctx.setHudInfo(`波次 ${wave} · ${wpm} WPM · 准度 ${acc}% · 连击 ${combo} · 建筑 ${alive}/5 · ${empTxt}`);
    }

    function handleLetter(ch) {
      if (state !== 'playing') return;
      if (!startTime) startTime = performance.now();
      totalChars++;
      lastTypedChar = ch.toUpperCase();
      typebarKick = 1;

      let target = meteors.find((m) => m.id === activeId);
      if (!target) {
        // Lock onto lowest (most urgent) meteor starting with ch
        const candidates = meteors
          .filter((m) => m.word[0] === ch)
          .sort((a, b) => b.y - a.y);
        if (candidates.length) {
          target = candidates[0];
          activeId = target.id;
        }
      }

      if (target && target.word[target.typed] === ch) {
        correctChars++;
        target.typed++;
        target.hitFlash = 1;
        combo++;
        if (combo > maxCombo) maxCombo = combo;
        playTypeKeySfx(true);

        // Fire inked character slug from typewriter center
        const originX = W * 0.5 + carriageX;
        const originY = townY() + 18;
        shots.push({
          x: originX,
          y: originY,
          tx: target.x,
          ty: target.y,
          ch: ch.toUpperCase(),
          t: 0,
        });
        carriageX = clamp((target.x - W * 0.5) * 0.25, -110, 110);

        if (target.typed >= target.word.length) {
          destroyMeteor(target);
        } else {
          // Slight knockback on hit so rapid typing feels punchy
          target.y -= 5;
          updateHud();
        }
      } else {
        combo = 0;
        mistypeFlash = 1;
        shake = Math.max(shake, 4);
        playTypeKeySfx(false);
        updateHud();
      }
    }

    function resetGame() {
      state = 'playing';
      score = 0;
      wave = 1;
      wordsCleared = 0;
      combo = 0;
      maxCombo = 0;
      empCharge = 40;
      empFlash = 0;
      empWaveR = 0;
      empWaveAlpha = 0;
      totalChars = 0;
      correctChars = 0;
      startTime = 0;
      elapsedPlay = 0;
      wpm = 0;
      meteors = [];
      activeId = null;
      spawnTimer = 0.45;
      shots = [];
      particles = [];
      floaters = [];
      smokePuffs = [];
      shake = 0;
      typebarKick = 0;
      mistypeFlash = 0;
      carriageX = 0;
      initBuildings();
      spawnMeteor();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    ctx.onKey((e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Backspace' || e.key === 'Tab' || e.key.startsWith('Arrow')) {
        e.preventDefault();
      }
      if (state === 'gameover') {
        if (e.key === 'Enter' || e.key === ' ') resetGame();
        return;
      }
      if (e.key === 'Escape' || e.key === 'Tab') {
        activeId = null;
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (empCharge >= 100) triggerEMP();
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        handleLetter(e.key.toLowerCase());
      }
    });

    function onPointerDown(e) {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (state === 'gameover') {
        if (
          px >= restartBtnRect.x && px <= restartBtnRect.x + restartBtnRect.w &&
          py >= restartBtnRect.y && py <= restartBtnRect.y + restartBtnRect.h
        ) {
          resetGame();
        }
        return;
      }
      if (
        empCharge >= 100 &&
        px >= empBtnRect.x && px <= empBtnRect.x + empBtnRect.w &&
        py >= empBtnRect.y && py <= empBtnRect.y + empBtnRect.h
      ) {
        triggerEMP();
        return;
      }
      // Allow clicking a meteor to switch lock target
      for (const m of meteors) {
        if (Math.hypot(px - m.x, py - m.y) < m.r + 28) {
          activeId = m.id;
          ctx.audio.sfx('click', 'paper');
          break;
        }
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    function drawPaperBackdrop() {
      g.fillStyle = paperPat || '#f4ecd8';
      g.fillRect(0, 0, W, H);

      // Subtle paper vignette
      const vig = g.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(255,252,244,0.18)');
      vig.addColorStop(1, 'rgba(130,98,62,0.16)');
      g.fillStyle = vig;
      g.fillRect(0, 0, W, H);

      // Horizontal manuscript ruled lines
      g.strokeStyle = 'rgba(43, 43, 43, 0.08)';
      g.lineWidth = 1;
      g.beginPath();
      for (let y = 54; y < townY(); y += 28) {
        g.moveTo(0, y);
        g.lineTo(W, y);
      }
      g.stroke();

      // Double crimson left margin line
      const marginX = Math.max(54, W * 0.075);
      g.strokeStyle = 'rgba(185, 28, 28, 0.34)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(marginX, 0);
      g.lineTo(marginX, H);
      g.moveTo(marginX + 4, 0);
      g.lineTo(marginX + 4, H);
      g.stroke();

      // Binder punch holes
      for (let i = 0; i < 3; i++) {
        const hy = H * (0.2 + i * 0.3);
        g.fillStyle = '#d6ccb4';
        g.beginPath();
        g.arc(marginX * 0.45, hy, 8, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(43,43,43,0.22)';
        g.lineWidth = 1;
        g.stroke();
      }

      // Manuscript header stamp
      g.save();
      g.fillStyle = 'rgba(43, 43, 43, 0.52)';
      g.font = 'bold 12px "Courier New", monospace';
      g.textAlign = 'left';
      g.fillText(`稿件编号 NO.048  //  波次 ${String(wave).padStart(2, '0')}  //  WPM ${wpm}`, marginX + 14, 24);
      g.textAlign = 'right';
      const acc = totalChars > 0 ? Math.round((correctChars / totalChars) * 100) : 100;
      g.fillText(`得分 ${score}  ·  准度 ${acc}%  ·  连击 ×${combo}`, W - 18, 24);
      g.restore();

      // Mistype subtle red margin flash
      if (mistypeFlash > 0) {
        g.fillStyle = `rgba(185, 28, 28, ${mistypeFlash * 0.12})`;
        g.fillRect(0, 0, W, H);
      }
    }

    function drawBuilding(b, x, baseY) {
      g.save();
      g.translate(x, baseY);
      const ink = b.damageFlash > 0 ? '#b91c1c' : '#2b2b2b';
      g.strokeStyle = ink;
      g.fillStyle = '#efe5cc';
      g.lineWidth = 1.6;

      if (!b.alive) {
        // Inked rubble pile
        g.fillStyle = '#d8ccb2';
        g.beginPath();
        g.moveTo(-24, 0);
        g.lineTo(-14, -9);
        g.lineTo(-3, -5);
        g.lineTo(8, -12);
        g.lineTo(22, 0);
        g.closePath();
        g.fill();
        g.stroke();
        // Cross-hatch strokes
        g.beginPath();
        g.moveTo(-12, -2); g.lineTo(-6, -8);
        g.moveTo(4, -2); g.lineTo(12, -8);
        g.stroke();
        g.restore();
        return;
      }

      if (b.kind === 'clock') {
        g.fillRect(-13, -44, 26, 44);
        g.strokeRect(-13, -44, 26, 44);
        g.beginPath();
        g.moveTo(-16, -44); g.lineTo(0, -60); g.lineTo(16, -44); g.closePath();
        g.fill(); g.stroke();
        g.beginPath();
        g.arc(0, -30, 7, 0, Math.PI * 2);
        g.stroke();
        g.beginPath();
        g.moveTo(0, -30); g.lineTo(0, -35);
        g.moveTo(0, -30); g.lineTo(4, -30);
        g.stroke();
      } else if (b.kind === 'mill') {
        g.beginPath();
        g.moveTo(-14, 0); g.lineTo(-9, -36); g.lineTo(9, -36); g.lineTo(14, 0); g.closePath();
        g.fill(); g.stroke();
        g.save();
        g.translate(0, -32);
        g.rotate(elapsedPlay * 0.9);
        for (let k = 0; k < 4; k++) {
          g.rotate(Math.PI / 2);
          g.beginPath();
          g.moveTo(0, 0); g.lineTo(0, -18);
          g.stroke();
          g.strokeRect(1, -16, 5, 11);
        }
        g.restore();
      } else {
        const bw = b.kind === 'press' ? 38 : 32;
        const bh = b.kind === 'school' ? 32 : 28;
        g.fillRect(-bw / 2, -bh, bw, bh);
        g.strokeRect(-bw / 2, -bh, bw, bh);
        g.beginPath();
        g.moveTo(-bw / 2 - 4, -bh);
        g.lineTo(0, -bh - 14);
        g.lineTo(bw / 2 + 4, -bh);
        g.closePath();
        g.fill(); g.stroke();
        // Windows
        g.fillStyle = '#2b2b2b';
        g.fillRect(-9, -bh + 7, 6, 7);
        g.fillRect(3, -bh + 7, 6, 7);
        if (b.kind === 'press') {
          // Chimney
          g.fillStyle = '#efe5cc';
          g.fillRect(8, -bh - 18, 6, 12);
          g.strokeRect(8, -bh - 18, 6, 12);
        }
      }
      g.restore();
    }

    function drawTownAndCarriage() {
      const ty = townY();
      // Ground pen line
      g.strokeStyle = '#2b2b2b';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, ty);
      g.lineTo(W, ty);
      g.stroke();

      for (const b of buildings) {
        drawBuilding(b, getBuildingX(b.idx), ty);
      }

      // Mechanical Typewriter platen / carriage bar at bottom
      const barY = ty + 6;
      g.fillStyle = '#2b2b2b';
      g.fillRect(0, barY, W, H - barY);

      // Brushed metal ruler along top of carriage
      g.fillStyle = '#d9ccb2';
      g.fillRect(0, barY, W, 5);
      g.fillStyle = '#2b2b2b';
      for (let x = 20; x < W; x += 16) {
        g.fillRect(x, barY, 1, x % 64 === 0 ? 5 : 3);
      }

      // Typebar striker in center
      const cx = W * 0.5 + carriageX;
      const kick = typebarKick * 18;
      g.save();
      g.strokeStyle = '#f4ecd8';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx - 10, H);
      g.lineTo(cx, ty + 14 - kick);
      g.lineTo(cx + 10, H);
      g.stroke();

      // Key slug badge
      g.fillStyle = typebarKick > 0.15 ? '#b91c1c' : '#f4ecd8';
      g.beginPath();
      g.arc(cx, ty + 24 - kick * 0.6, 13, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#2b2b2b';
      g.lineWidth = 1.5;
      g.stroke();
      g.fillStyle = typebarKick > 0.15 ? '#f4ecd8' : '#2b2b2b';
      g.font = 'bold 13px "Courier New", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lastTypedChar || '⌨', cx, ty + 25 - kick * 0.6);
      g.restore();

      // Left side: Active locked word preview
      const locked = meteors.find((m) => m.id === activeId);
      g.save();
      g.font = 'bold 13px "Courier New", monospace';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = '#d9ccb2';
      if (locked) {
        g.fillText(`锁定: ${locked.word.slice(0, locked.typed)}[${locked.word[locked.typed] || ''}]${locked.word.slice(locked.typed + 1)}`, 18, ty + 36);
      } else {
        g.fillText('直接键入字母锁定流星 · TAB切换', 18, ty + 36);
      }
      g.restore();

      // Right side: Brass & Crimson EMP Charge Gauge / Lever
      const bw = 166;
      const bh = 32;
      const bx = W - bw - 18;
      const by = ty + 20;
      empBtnRect = { x: bx, y: by, w: bw, h: bh };

      g.save();
      g.fillStyle = '#1a1a1a';
      g.fillRect(bx, by, bw, bh);
      const fillW = (bw - 4) * (empCharge / 100);
      const ready = empCharge >= 100;
      const pulse = ready ? 0.78 + 0.22 * Math.sin(elapsedPlay * 9) : 1;
      g.fillStyle = ready ? `rgba(185, 28, 28, ${pulse})` : '#7f1d1d';
      g.fillRect(bx + 2, by + 2, fillW, bh - 4);
      g.strokeStyle = ready ? '#f4ecd8' : '#a89f8d';
      g.lineWidth = ready ? 2 : 1.2;
      g.strokeRect(bx, by, bw, bh);

      g.fillStyle = '#f4ecd8';
      g.font = 'bold 12px "Courier New", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(ready ? '★ EMP 清屏 [空格]' : `EMP 蓄能 ${Math.floor(empCharge)}%`, bx + bw / 2, by + bh / 2 + 1);
      g.restore();
    }

    function drawMeteor(m) {
      const isLocked = m.id === activeId;

      // Ink-hatch soot trail
      if (m.trail.length > 1) {
        g.save();
        for (let i = 1; i < m.trail.length; i++) {
          const p0 = m.trail[i - 1];
          const p1 = m.trail[i];
          const a = (i / m.trail.length) * (m.isEmp ? 0.45 : 0.26);
          g.strokeStyle = m.isEmp ? `rgba(185,28,28,${a})` : `rgba(43,43,43,${a})`;
          g.lineWidth = (i / m.trail.length) * m.r * 0.9;
          g.beginPath();
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
          g.stroke();
        }
        g.restore();
      }

      // Meteor inked asteroid polygon
      g.save();
      g.translate(m.x, m.y);
      if (isLocked) {
        // Red typewriter target brackets
        const br = m.r + 9;
        g.strokeStyle = '#b91c1c';
        g.lineWidth = 2;
        g.setLineDash([4, 3]);
        g.beginPath();
        g.arc(0, 0, br, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }

      g.rotate(m.rot);
      g.beginPath();
      const verts = 7;
      for (let i = 0; i < verts; i++) {
        const ang = (i / verts) * Math.PI * 2;
        const rad = m.r * (0.8 + ((m.id * 17 + i * 29) % 5) * 0.08);
        const vx = Math.cos(ang) * rad;
        const vy = Math.sin(ang) * rad;
        if (i === 0) g.moveTo(vx, vy);
        else g.lineTo(vx, vy);
      }
      g.closePath();
      g.fillStyle = m.hitFlash > 0 ? '#b91c1c' : m.isEmp ? '#991b1b' : '#2b2b2b';
      g.fill();
      g.strokeStyle = '#f4ecd8';
      g.lineWidth = 1.5;
      g.stroke();

      // Inner hatch mark
      g.strokeStyle = m.isEmp ? '#fde68a' : 'rgba(244,236,216,0.45)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-m.r * 0.4, -m.r * 0.2);
      g.lineTo(m.r * 0.3, m.r * 0.35);
      g.moveTo(-m.r * 0.2, m.r * 0.35);
      g.lineTo(m.r * 0.35, -m.r * 0.25);
      g.stroke();
      g.restore();

      // Stamped typewriter paper ribbon label below meteor
      g.save();
      g.font = 'bold 16px "Courier New", monospace';
      const padX = 10;
      const textW = g.measureText(m.word).width;
      const rw = textW + padX * 2;
      const rh = 24;
      const rx = clamp(m.x - rw / 2, 10, W - rw - 10);
      const ry = m.y + m.r + 7;

      // Drop shadow
      g.fillStyle = 'rgba(43,43,43,0.22)';
      g.fillRect(rx + 2, ry + 2, rw, rh);

      // Paper strip
      g.fillStyle = isLocked ? '#fffaf0' : '#f4ecd8';
      g.fillRect(rx, ry, rw, rh);
      g.strokeStyle = isLocked || m.isEmp ? '#b91c1c' : '#2b2b2b';
      g.lineWidth = isLocked ? 2.2 : 1.3;
      g.strokeRect(rx, ry, rw, rh);

      if (m.isEmp) {
        g.fillStyle = '#b91c1c';
        g.fillRect(rx, ry, 4, rh);
      }

      // Draw each character: typed in crimson/faded, next highlighted, remaining in charcoal ink
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      let cx = rx + padX;
      for (let i = 0; i < m.word.length; i++) {
        const ch = m.word[i];
        const cw = g.measureText(ch).width;
        if (i < m.typed) {
          g.fillStyle = 'rgba(185, 28, 28, 0.42)';
          g.fillText(ch, cx, ry + rh / 2 + 1);
          // Ink strike-through
          g.strokeStyle = '#b91c1c';
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(cx, ry + rh / 2);
          g.lineTo(cx + cw, ry + rh / 2);
          g.stroke();
        } else if (i === m.typed && isLocked) {
          g.fillStyle = '#b91c1c';
          g.fillRect(cx - 1, ry + 3, cw + 2, rh - 6);
          g.fillStyle = '#f4ecd8';
          g.fillText(ch, cx, ry + rh / 2 + 1);
        } else {
          g.fillStyle = '#2b2b2b';
          g.fillText(ch, cx, ry + rh / 2 + 1);
        }
        cx += cw;
      }
      g.restore();
    }

    function drawGameOverOverlay() {
      g.save();
      g.fillStyle = 'rgba(43, 43, 43, 0.56)';
      g.fillRect(0, 0, W, H);

      const cw = Math.min(390, W - 40);
      const ch = 260;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      g.fillStyle = '#f4ecd8';
      g.fillRect(cx, cy, cw, ch);
      g.strokeStyle = '#2b2b2b';
      g.lineWidth = 3;
      g.strokeRect(cx, cy, cw, ch);
      g.strokeStyle = '#b91c1c';
      g.lineWidth = 1.5;
      g.strokeRect(cx + 7, cy + 7, cw - 14, ch - 14);

      g.fillStyle = '#b91c1c';
      g.font = 'bold 24px "Courier New", monospace';
      g.textAlign = 'center';
      g.fillText('【 城镇失守 · 稿件终结 】', W / 2, cy + 48);

      const acc = totalChars > 0 ? Math.round((correctChars / totalChars) * 100) : 0;
      const best = Math.max(score, ctx.getBestScore() || 0);
      g.fillStyle = '#2b2b2b';
      g.font = 'bold 15px "Courier New", monospace';
      g.fillText(`最终得分: ${score}   历史最高: ${best}`, W / 2, cy + 92);
      g.fillText(`实时手速: ${wpm} WPM   键入准度: ${acc}%`, W / 2, cy + 122);
      g.fillText(`击落流星: ${wordsCleared}   最高连击: ${maxCombo}`, W / 2, cy + 152);

      const bw = 180;
      const bh = 40;
      const bx = W / 2 - bw / 2;
      const by = cy + ch - 62;
      restartBtnRect = { x: bx, y: by, w: bw, h: bh };
      g.fillStyle = '#b91c1c';
      g.fillRect(bx, by, bw, bh);
      g.strokeStyle = '#2b2b2b';
      g.lineWidth = 2;
      g.strokeRect(bx, by, bw, bh);
      g.fillStyle = '#f4ecd8';
      g.font = 'bold 15px "Courier New", monospace';
      g.fillText('重新防卫 [回车]', W / 2, by + 25);
      g.restore();
    }

    // Main RAF loop
    ctx.raf((dt) => {
      if (state === 'playing') {
        elapsedPlay += dt;
        if (startTime > 0) {
          const mins = Math.max(0.08, (performance.now() - startTime) / 60000);
          wpm = Math.round(correctChars / 5 / mins);
        }

        // Spawn logic
        spawnTimer -= dt;
        const maxOnScreen = Math.min(8, 3 + wave);
        const interval = Math.max(0.85, 2.5 - wave * 0.22);
        if (spawnTimer <= 0 && meteors.length < maxOnScreen) {
          spawnMeteor();
          spawnTimer = interval * (0.75 + Math.random() * 0.45);
        }

        // Update meteors
        const impactY = townY() - 14;
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.rot += m.rotV * dt;
          m.hitFlash = Math.max(0, m.hitFlash - dt * 5);

          m.trail.push({ x: m.x, y: m.y });
          if (m.trail.length > 14) m.trail.shift();

          if (m.y >= impactY) {
            // Meteor impacts town!
            const b = buildings[m.targetIdx];
            if (b && b.alive) {
              b.alive = false;
              b.damageFlash = 1;
            } else {
              const other = buildings.find((x) => x.alive);
              if (other) {
                other.alive = false;
                other.damageFlash = 1;
              }
            }
            shake = 14;
            combo = 0;
            ctx.audio.sfx('explosion', 'paper');
            addParticles(m.x, impactY, 22, '#2b2b2b', 180);
            addParticles(m.x, impactY, 12, '#b91c1c', 150);
            addFloater(m.x, impactY - 18, '建筑损毁!', '#b91c1c', 16);
            if (activeId === m.id) activeId = null;
            meteors.splice(i, 1);

            if (!buildings.some((x) => x.alive)) {
              state = 'gameover';
              ctx.audio.sfx('lose', 'paper');
              ctx.reportScore(score);
              ctx.reportState('gameover');
            }
            updateHud();
          }
        }

        // Rising ink-smoke from ruined buildings
        for (const b of buildings) {
          b.damageFlash = Math.max(0, b.damageFlash - dt * 2.5);
          if (!b.alive && Math.random() < dt * 4.5) {
            smokePuffs.push({
              x: getBuildingX(b.idx) + (Math.random() - 0.5) * 18,
              y: townY() - 8,
              vy: -22 - Math.random() * 18,
              r: 4 + Math.random() * 5,
              life: 1.4,
            });
          }
        }
      }

      // Decay effects & update projectiles/particles
      shake = Math.max(0, shake - dt * 28);
      typebarKick = Math.max(0, typebarKick - dt * 9);
      mistypeFlash = Math.max(0, mistypeFlash - dt * 4);
      empFlash = Math.max(0, empFlash - dt * 2.6);
      if (empWaveAlpha > 0) {
        empWaveR += dt * Math.max(W, H) * 1.6;
        empWaveAlpha = Math.max(0, empWaveAlpha - dt * 1.8);
      }

      for (let i = shots.length - 1; i >= 0; i--) {
        shots[i].t += dt * 9.5;
        if (shots[i].t >= 1) shots.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 220 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        floaters[i].y -= 32 * dt;
        floaters[i].life -= dt;
        if (floaters[i].life <= 0) floaters.splice(i, 1);
      }
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i];
        s.y += s.vy * dt;
        s.x += Math.sin(elapsedPlay * 2 + i) * 8 * dt;
        s.r += dt * 4;
        s.life -= dt;
        if (s.life <= 0) smokePuffs.splice(i, 1);
      }

      // Render frame
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      drawPaperBackdrop();

      // Smoke puffs behind town
      for (const s of smokePuffs) {
        g.fillStyle = `rgba(43,43,43,${clamp(s.life * 0.22, 0, 0.25)})`;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      }

      // Inked letter slugs flying from typewriter
      for (const sh of shots) {
        const px = lerp(sh.x, sh.tx, sh.t);
        const py = lerp(sh.y, sh.ty, sh.t);
        g.save();
        g.strokeStyle = 'rgba(185,28,28,0.35)';
        g.setLineDash([3, 4]);
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(sh.x, sh.y);
        g.lineTo(px, py);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = '#b91c1c';
        g.font = 'bold 14px "Courier New", monospace';
        g.textAlign = 'center';
        g.fillText(sh.ch, px, py);
        g.restore();
      }

      // Draw meteors (locked meteor on top)
      const sorted = [...meteors].sort((a, b) => (a.id === activeId ? 1 : b.id === activeId ? -1 : a.y - b.y));
      for (const m of sorted) drawMeteor(m);

      // Particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        if (p.char) {
          g.font = 'bold 13px "Courier New", monospace';
          g.fillText(p.char, p.x, p.y);
        } else {
          g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        g.restore();
      }

      // EMP shockwave ring
      if (empWaveAlpha > 0) {
        g.save();
        g.strokeStyle = `rgba(185, 28, 28, ${empWaveAlpha})`;
        g.lineWidth = 6;
        g.beginPath();
        g.arc(W * 0.5, townY(), empWaveR, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      if (empFlash > 0) {
        g.fillStyle = `rgba(185, 28, 28, ${empFlash * 0.16})`;
        g.fillRect(0, 0, W, H);
      }

      drawTownAndCarriage();

      // Floating score stamps
      for (const f of floaters) {
        g.save();
        g.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        g.fillStyle = f.color;
        g.font = `bold ${f.size}px "Courier New", monospace`;
        g.textAlign = 'center';
        g.fillText(f.text, f.x, f.y);
        g.restore();
      }

      if (state === 'gameover') drawGameOverOverlay();
      g.restore();
    });

    resetGame();

    return {
      destroy() {},
      restart: resetGame,
    };
  },
};
