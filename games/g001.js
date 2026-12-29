// g001 - 墨刃斩竹 (Ink Blade Bamboo)
// Visual Style: 中国水墨宣纸 (Chinese Ink Wash on Rice Paper)
// Palette: ['#f3ebd8', '#c83e2b', '#1f2326']

export default {
  id: 'g001',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;

    // Container styling
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#f3ebd8';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    // Typography helpers
    const FONT_SERIF = '"Songti SC", "STSong", "Noto Serif SC", "Kaiti SC", Georgia, serif';

    // Overlay DOM (Start / GameOver)
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:10; font-family:${FONT_SERIF};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // Game State
    let state = 'ready'; // 'ready' | 'playing' | 'gameover'
    let score = 0;
    let bestScore = ctx.getBestScore() || 0;
    let lives = 3;
    let maxLives = 3;
    let wave = 1;
    let elapsed = 0;
    let spawnTimer = 0.6;
    let frenzyTimer = 0;
    let nextFrenzyAt = 24;
    let maxCombo = 0;
    let totalSliced = 0;
    let shake = 0;
    let flashRed = 0;
    let slowMoTimer = 0;

    // Entities
    let targets = [];
    let halves = [];
    let particles = [];
    let inkStains = [];
    let floatTexts = [];
    let petals = [];

    // Brush / Slash state
    let pointerDown = false;
    let pointerPos = { x: W * 0.5, y: H * 0.5, active: false };
    let trail = []; // { x, y, life, maxLife, width }
    let swipeComboCount = 0;
    let swipeComboTimer = 0;
    let swipeComboPos = { x: W * 0.5, y: H * 0.5 };

    // Background static mist clouds
    const mistLayers = Array.from({ length: 6 }, (_, i) => ({
      x: (i / 6) * 1.2,
      y: 0.14 + (i % 3) * 0.14,
      r: 110 + (i % 4) * 55,
      speed: 0.006 + (i % 3) * 0.004,
      alpha: 0.035 + (i % 2) * 0.02,
    }));

    // Seed falling ambient bamboo leaves
    function initPetals() {
      petals = Array.from({ length: 14 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: -18 - Math.random() * 24,
        vy: 14 + Math.random() * 20,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 1.8,
        size: 5 + Math.random() * 5,
        alpha: 0.14 + Math.random() * 0.18,
      }));
    }
    initPetals();

    function showOverlay(mode) {
      overlay.innerHTML = '';
      if (mode === 'playing') {
        overlay.style.pointerEvents = 'none';
        return;
      }
      overlay.style.pointerEvents = 'auto';
      const card = document.createElement('div');
      card.style.cssText = `
        background: rgba(243, 235, 216, 0.94);
        border: 2px solid #1f2326;
        box-shadow: 0 12px 36px rgba(31, 35, 38, 0.22), inset 0 0 0 4px #f3ebd8, inset 0 0 0 5px rgba(200, 62, 43, 0.45);
        padding: 28px 38px;
        text-align: center;
        color: #1f2326;
        max-width: 420px;
        width: 88%;
        position: relative;
      `;

      if (mode === 'ready') {
        card.innerHTML = `
          <div style="display:inline-block;border:2px solid #c83e2b;color:#c83e2b;padding:2px 8px;font-size:12px;letter-spacing:3px;margin-bottom:10px;font-weight:700;">墨 韵 剑 道</div>
          <h2 style="margin:0 0 10px;font-size:34px;letter-spacing:6px;font-weight:900;color:#1f2326;">墨刃斩竹</h2>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.75;color:#3d4145;">
            按住鼠标或触屏凌空划切，一剑断竹斩墨妖。<br/>
            一笔连斩三物触发<span style="color:#c83e2b;font-weight:700;">剑意连击</span>，切忌触碰<span style="color:#c83e2b;font-weight:700;">朱砂雷</span>！
          </p>
          <div style="display:flex;justify-content:center;gap:16px;font-size:12px;color:#575248;margin-bottom:20px;border-top:1px dashed rgba(31,35,38,0.2);border-bottom:1px dashed rgba(31,35,38,0.2);padding:8px 0;">
            <span>翠竹 +10</span>
            <span>金竹 +30</span>
            <span>墨妖 +40</span>
            <span style="color:#c83e2b;">朱砂雷 避开</span>
          </div>
          <button id="g001-start" style="
            background:#1f2326; color:#f3ebd8; border:none; padding:11px 34px;
            font-family:${FONT_SERIF}; font-size:17px; letter-spacing:4px; cursor:pointer;
            box-shadow: 3px 3px 0 #c83e2b; transition: transform 0.1s;
          ">挥毫开剑</button>
        `;
      } else {
        const titleText = lives <= 0 ? '剑气耗尽' : '误触朱砂';
        card.innerHTML = `
          <div style="display:inline-block;border:2px solid #c83e2b;color:#c83e2b;padding:2px 10px;font-size:12px;letter-spacing:3px;margin-bottom:8px;font-weight:700;">收 剑 归 鞘</div>
          <h2 style="margin:0 0 12px;font-size:30px;letter-spacing:5px;color:#1f2326;">${titleText}</h2>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0 22px;padding:12px;background:rgba(31,35,38,0.05);border:1px solid rgba(31,35,38,0.15);">
            <div><div style="font-size:12px;color:#6a655c;">本局得分</div><div style="font-size:26px;font-weight:900;color:#c83e2b;">${score}</div></div>
            <div><div style="font-size:12px;color:#6a655c;">最高纪录</div><div style="font-size:26px;font-weight:900;color:#1f2326;">${Math.max(score, bestScore)}</div></div>
            <div><div style="font-size:12px;color:#6a655c;">斩落总数</div><div style="font-size:17px;font-weight:700;">${totalSliced}</div></div>
            <div><div style="font-size:12px;color:#6a655c;">最高连斩</div><div style="font-size:17px;font-weight:700;">${maxCombo} 连</div></div>
          </div>
          <button id="g001-restart" style="
            background:#c83e2b; color:#f3ebd8; border:none; padding:11px 34px;
            font-family:${FONT_SERIF}; font-size:17px; letter-spacing:4px; cursor:pointer;
            box-shadow: 3px 3px 0 #1f2326;
          ">再战一局</button>
        `;
      }

      overlay.appendChild(card);
      const btn = card.querySelector('button');
      if (btn) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          ctx.audio.sfx('click', 'ink');
          startGame();
        });
      }
    }

    function updateHud() {
      const hearts = '●'.repeat(lives) + '○'.repeat(Math.max(0, maxLives - lives));
      const modeTag = frenzyTimer > 0 ? ' | 狂风竹潮!' : '';
      ctx.setHudInfo(`得分 ${score} | 第${wave}重 | 心印 ${hearts}${modeTag}`);
    }

    function startGame() {
      state = 'playing';
      score = 0;
      lives = maxLives;
      wave = 1;
      elapsed = 0;
      spawnTimer = 0.45;
      frenzyTimer = 0;
      nextFrenzyAt = 24;
      maxCombo = 0;
      totalSliced = 0;
      shake = 0;
      flashRed = 0;
      slowMoTimer = 0;
      targets = [];
      halves = [];
      particles = [];
      inkStains = [];
      floatTexts = [];
      trail = [];
      swipeComboCount = 0;
      swipeComboTimer = 0;
      showOverlay('playing');
      ctx.reportScore(0);
      ctx.reportState('playing');
      updateHud();
    }

    function triggerGameOver(fromBomb = false) {
      if (state === 'gameover') return;
      state = 'gameover';
      if (score > bestScore) bestScore = score;
      ctx.reportScore(score);
      ctx.reportState('gameover');
      ctx.audio.sfx(fromBomb ? 'explosion' : 'lose', 'ink');
      if (fromBomb) {
        flashRed = 0.85;
        shake = 18;
      }
      updateHud();
      showOverlay('gameover');
    }

    // Add persistent drying ink stain on paper
    function addInkStain(x, y, color, radius) {
      const blobs = [];
      const count = 4 + Math.floor(Math.random() * 5);
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const d = Math.random() * radius * 0.9;
        blobs.push({
          ox: Math.cos(ang) * d,
          oy: Math.sin(ang) * d,
          r: radius * (0.28 + Math.random() * 0.55),
        });
      }
      inkStains.push({ x, y, color, blobs, alpha: 0.24, life: 7.5, maxLife: 7.5 });
      if (inkStains.length > 26) inkStains.shift();
    }

    function addFloatText(x, y, text, color = '#1f2326', size = 24, seal = false) {
      floatTexts.push({
        x: clamp(x, 60, W - 60),
        y: clamp(y, 70, H - 60),
        vy: -48,
        text,
        color,
        size,
        seal,
        life: 1.15,
        maxLife: 1.15,
      });
    }

    function spawnInkBurst(x, y, color, count = 16, speedScale = 1) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (70 + Math.random() * 240) * speedScale;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          r: 2 + Math.random() * 5.5,
          color,
          life: 0.45 + Math.random() * 0.5,
          maxLife: 0.95,
          gravity: 420,
        });
      }
    }

    function spawnTarget(forceType = null) {
      const margin = Math.min(110, W * 0.14);
      const x = margin + Math.random() * (W - margin * 2);
      const y = H + 46;

      // Determine target type
      let type = forceType;
      if (!type) {
        const r = Math.random();
        const bombChance = frenzyTimer > 0 ? 0 : Math.min(0.24, 0.11 + wave * 0.02);
        const demonChance = frenzyTimer > 0 ? 0.14 : Math.min(0.22, 0.08 + wave * 0.022);
        const peachChance = lives < maxLives && frenzyTimer <= 0 ? 0.055 : 0;
        if (r < bombChance) type = 'bomb';
        else if (r < bombChance + demonChance) type = 'demon';
        else if (r < bombChance + demonChance + peachChance) type = 'peach';
        else if (r < bombChance + demonChance + peachChance + 0.15) type = 'golden';
        else type = 'bamboo';
      }

      // Aim toward upper middle third
      const peakHeight = H * (0.16 + Math.random() * 0.25);
      const grav = type === 'demon' ? 540 : 680;
      const riseDist = y - peakHeight;
      const vy = -Math.sqrt(2 * grav * riseDist);
      const centerBias = (W * 0.5 - x) * (0.45 + Math.random() * 0.5);
      const vx = centerBias + (Math.random() - 0.5) * 140;

      const radiusMap = {
        bamboo: 34,
        golden: 28,
        demon: 33,
        bomb: 30,
        peach: 26,
      };

      targets.push({
        id: Math.random(),
        type,
        x,
        y,
        vx,
        vy,
        grav,
        r: radiusMap[type] || 32,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4.2,
        hp: type === 'demon' ? 2 : 1,
        maxHp: type === 'demon' ? 2 : 1,
        hitCooldown: 0,
        wobblePhase: Math.random() * Math.PI * 2,
        enteredScreen: false,
      });
    }

    function spawnWaveVolley() {
      if (frenzyTimer > 0) {
        const count = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < count; i++) {
          spawnTarget(Math.random() < 0.25 ? 'golden' : 'bamboo');
        }
        return;
      }
      const baseCount = Math.min(5, 1 + Math.floor(wave * 0.55) + (Math.random() < 0.45 ? 1 : 0));
      let bombsInVolley = 0;
      for (let i = 0; i < baseCount; i++) {
        let forced = null;
        if (bombsInVolley >= 1) {
          forced = Math.random() < 0.18 ? 'golden' : Math.random() < 0.2 ? 'demon' : 'bamboo';
        }
        spawnTarget(forced);
        if (targets[targets.length - 1].type === 'bomb') bombsInVolley++;
      }
    }

    // Line-segment to circle intersection
    function segmentHitsCircle(x1, y1, x2, y2, cx, cy, r) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1) return dist(x1, y1, cx, cy) <= r;
      let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
      t = clamp(t, 0, 1);
      const px = x1 + t * dx;
      const py = y1 + t * dy;
      return dist(px, py, cx, cy) <= r;
    }

    function handleSlice(x1, y1, x2, y2) {
      if (state !== 'playing') return;
      const segLen = dist(x1, y1, x2, y2);
      if (segLen < 6) return;
      const sliceAngle = Math.atan2(y2 - y1, x2 - x1);

      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i];
        if (t.hitCooldown > 0) continue;
        if (!segmentHitsCircle(x1, y1, x2, y2, t.x, t.y, t.r * 1.12)) continue;

        if (t.type === 'bomb') {
          // Explode Cinnabar Bomb!
          spawnInkBurst(t.x, t.y, '#c83e2b', 38, 1.5);
          spawnInkBurst(t.x, t.y, '#1f2326', 24, 1.2);
          addInkStain(t.x, t.y, '#c83e2b', 62);
          addFloatText(t.x, t.y, '朱砂爆裂!', '#c83e2b', 30, true);
          targets.splice(i, 1);
          triggerGameOver(true);
          return;
        }

        // Ink demon takes 2 hits unless fast strong slash (> 48px jump)
        if (t.type === 'demon' && t.hp > 1 && segLen < 52) {
          t.hp -= 1;
          t.hitCooldown = 0.16;
          t.vy = Math.min(t.vy, -240);
          t.vx += Math.cos(sliceAngle) * 110;
          spawnInkBurst(t.x, t.y, '#1f2326', 12, 0.9);
          addFloatText(t.x, t.y - 20, '破甲!', '#1f2326', 20);
          ctx.audio.sfx('slash', 'ink');
          shake = Math.max(shake, 4);
          continue;
        }

        // Slice succeeded!
        targets.splice(i, 1);
        totalSliced++;
        swipeComboCount++;
        swipeComboTimer = 0.24;
        swipeComboPos = { x: t.x, y: t.y };

        let pts = 10;
        let stainColor = '#2e5941';
        if (t.type === 'golden') {
          pts = 30;
          stainColor = '#b88930';
          slowMoTimer = 1.2;
          addFloatText(t.x, t.y - 16, '金竹 +30', '#a6761d', 24);
          ctx.audio.sfx('coin', 'guzheng');
        } else if (t.type === 'demon') {
          pts = 40;
          stainColor = '#1f2326';
          addFloatText(t.x, t.y - 16, '斩妖 +40', '#1f2326', 25, true);
          ctx.audio.sfx('slash', 'ink');
          ctx.audio.sfx('drum', 'ink');
        } else if (t.type === 'peach') {
          pts = 20;
          stainColor = '#d46a6a';
          if (lives < maxLives) {
            lives++;
            addFloatText(t.x, t.y - 16, '心印恢复!', '#c83e2b', 24, true);
          } else {
            pts = 35;
            addFloatText(t.x, t.y - 16, '仙桃 +35', '#c83e2b', 22);
          }
          ctx.audio.sfx('bell', 'ink');
        } else {
          addFloatText(t.x, t.y - 12, '+10', '#2e5941', 20);
          ctx.audio.sfx('slash', 'ink');
          ctx.audio.playTone(460 + Math.random() * 160, 0.08, 'triangle', 0.16, 260);
        }

        score += pts;
        ctx.reportScore(score);
        shake = Math.max(shake, t.type === 'demon' ? 7 : 3.5);

        // Split into 2 flying halves
        const nx = -Math.sin(sliceAngle);
        const ny = Math.cos(sliceAngle);
        for (const side of [-1, 1]) {
          halves.push({
            type: t.type,
            x: t.x + nx * side * 7,
            y: t.y + ny * side * 7,
            vx: t.vx + nx * side * (95 + Math.random() * 60) + Math.cos(sliceAngle) * 45,
            vy: t.vy + ny * side * 80 - 40,
            rot: t.rot,
            sliceAngle: sliceAngle - t.rot,
            vrot: t.vrot + side * (3.5 + Math.random() * 2.5),
            r: t.r,
            side,
            life: 1.5,
            maxLife: 1.5,
          });
        }

        addInkStain(t.x, t.y, stainColor, t.r * 1.05);
        spawnInkBurst(t.x, t.y, stainColor, 14, 1);
        spawnInkBurst(t.x, t.y, '#1f2326', 6, 0.8);
        updateHud();
      }
    }

    function commitComboIfReady() {
      if (swipeComboCount >= 3) {
        const bonus = swipeComboCount * 15;
        score += bonus;
        if (swipeComboCount > maxCombo) maxCombo = swipeComboCount;
        const titles = ['', '', '', '三连斩', '四方破', '五绝剑', '剑气凌云', '墨刃无双'];
        const label = titles[Math.min(titles.length - 1, swipeComboCount)] || `${swipeComboCount}连斩`;
        addFloatText(swipeComboPos.x, swipeComboPos.y - 38, `${label} +${bonus}`, '#c83e2b', 29, true);
        ctx.audio.sfx('score', 'guzheng');
        ctx.reportScore(score);
        updateHud();
      } else if (swipeComboCount > maxCombo) {
        maxCombo = swipeComboCount;
      }
      swipeComboCount = 0;
      swipeComboTimer = 0;
    }

    // Pointer Input
    function getLocalPos(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }

    function onPointerDown(e) {
      const p = getLocalPos(e);
      pointerDown = true;
      pointerPos = { x: p.x, y: p.y, active: true };
      trail.push({ x: p.x, y: p.y, life: 0.22, maxLife: 0.22, width: 10 });
      ctx.audio.ensure();
    }

    function onPointerMove(e) {
      const p = getLocalPos(e);
      const prev = { x: pointerPos.x, y: pointerPos.y };
      const wasActive = pointerPos.active;
      pointerPos = { x: p.x, y: p.y, active: true };

      if (!pointerDown) return;
      const d = wasActive ? dist(prev.x, prev.y, p.x, p.y) : 0;
      if (d > 2) {
        trail.push({
          x: p.x,
          y: p.y,
          life: 0.24,
          maxLife: 0.24,
          width: clamp(d * 0.45, 5, 16),
        });
        if (trail.length > 36) trail.shift();
        if (d > 24 && Math.random() < 0.35 && state === 'playing') {
          ctx.audio.playNoise(0.045, 0.1, 1400, 4800);
        }
        handleSlice(prev.x, prev.y, p.x, p.y);
      }
    }

    function onPointerUp() {
      pointerDown = false;
      if (swipeComboCount > 0) commitComboIfReady();
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (state !== 'playing') {
          ctx.audio.sfx('click', 'ink');
          startGame();
        }
      }
    });

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // Drawing Helpers
    function drawBambooSegment(c, r, golden) {
      const len = r * 2.15;
      const thick = r * 0.72;
      const mainColor = golden ? '#c99b3b' : '#35684d';
      const darkColor = golden ? '#7d5a16' : '#1d3c2b';
      const lightColor = golden ? '#f2dc9b' : '#73a888';

      // Bamboo body
      const grad = c.createLinearGradient(0, -thick / 2, 0, thick / 2);
      grad.addColorStop(0, lightColor);
      grad.addColorStop(0.45, mainColor);
      grad.addColorStop(1, darkColor);

      c.fillStyle = grad;
      c.strokeStyle = '#1f2326';
      c.lineWidth = 2.2;
      c.beginPath();
      c.roundRect(-len / 2, -thick / 2, len, thick, 6);
      c.fill();
      c.stroke();

      // Bamboo joint ridge in middle
      c.strokeStyle = darkColor;
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(0, -thick / 2 - 2);
      c.lineTo(0, thick / 2 + 2);
      c.stroke();
      c.strokeStyle = lightColor;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-3, -thick / 2 + 2);
      c.lineTo(-3, thick / 2 - 2);
      c.stroke();

      // Ink bamboo leaf sprouting from joint
      c.fillStyle = golden ? '#b88930' : '#264f39';
      c.beginPath();
      c.moveTo(2, -thick / 2);
      c.quadraticCurveTo(16, -thick - 10, 28, -thick / 2 - 14);
      c.quadraticCurveTo(14, -thick / 2 - 2, 2, -thick / 2);
      c.fill();
    }

    function drawInkDemon(c, r, hp, phase) {
      // Swirling ink aura
      c.save();
      c.fillStyle = 'rgba(31, 35, 38, 0.22)';
      for (let i = 0; i < 6; i++) {
        const a = phase * 2.2 + (i * Math.PI * 2) / 6;
        c.beginPath();
        c.arc(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, r * 0.58, 0, Math.PI * 2);
        c.fill();
      }
      // Core dark ink body
      c.fillStyle = '#1f2326';
      c.beginPath();
      c.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      c.fill();

      // Horn silhouettes
      c.beginPath();
      c.moveTo(-r * 0.5, -r * 0.6);
      c.lineTo(-r * 0.85, -r * 1.25);
      c.lineTo(-r * 0.15, -r * 0.75);
      c.moveTo(r * 0.5, -r * 0.6);
      c.lineTo(r * 0.85, -r * 1.25);
      c.lineTo(r * 0.15, -r * 0.75);
      c.fill();

      // Glowing cinnabar eyes
      c.fillStyle = hp > 1 ? '#c83e2b' : '#ff9966';
      c.beginPath();
      c.ellipse(-r * 0.28, -r * 0.08, 6.5, 3.8, 0.25, 0, Math.PI * 2);
      c.ellipse(r * 0.28, -r * 0.08, 6.5, 3.8, -0.25, 0, Math.PI * 2);
      c.fill();

      // Armor ring if hp === 2
      if (hp > 1) {
        c.strokeStyle = 'rgba(200, 62, 43, 0.85)';
        c.lineWidth = 2.5;
        c.setLineDash([7, 5]);
        c.beginPath();
        c.arc(0, 0, r * 1.05, phase, phase + Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      }
      c.restore();
    }

    function drawCinnabarBomb(c, r, time) {
      // Warning aura pulse
      const pulse = 0.5 + 0.5 * Math.sin(time * 16);
      c.fillStyle = `rgba(200, 62, 43, ${0.14 + pulse * 0.14})`;
      c.beginPath();
      c.arc(0, 0, r * (1.28 + pulse * 0.16), 0, Math.PI * 2);
      c.fill();

      // Dark iron shell with cinnabar talisman
      c.fillStyle = '#241b1b';
      c.strokeStyle = '#c83e2b';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Vermilion seal character "雷"
      c.fillStyle = '#c83e2b';
      c.fillRect(-13, -13, 26, 26);
      c.fillStyle = '#f3ebd8';
      c.font = `900 18px ${FONT_SERIF}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('雷', 0, 1);

      // Fuse & sparks
      c.strokeStyle = '#5c4033';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, -r * 0.88);
      c.quadraticCurveTo(10, -r * 1.25, 18, -r * 1.15);
      c.stroke();

      c.fillStyle = pulse > 0.5 ? '#ffe066' : '#ff5733';
      c.beginPath();
      c.arc(18, -r * 1.15, 4 + pulse * 3, 0, Math.PI * 2);
      c.fill();
    }

    function drawSpiritPeach(c, r) {
      const grad = c.createRadialGradient(-5, -5, 2, 0, 0, r);
      grad.addColorStop(0, '#fff5ec');
      grad.addColorStop(0.55, '#f29e96');
      grad.addColorStop(1, '#c83e2b');
      c.fillStyle = grad;
      c.strokeStyle = '#1f2326';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -r * 0.95);
      c.bezierCurveTo(r * 1.15, -r * 0.4, r * 0.95, r * 0.95, 0, r * 0.85);
      c.bezierCurveTo(-r * 0.95, r * 0.95, -r * 1.15, -r * 0.4, 0, -r * 0.95);
      c.fill();
      c.stroke();

      // Leaf
      c.fillStyle = '#3b6e52';
      c.beginPath();
      c.ellipse(10, r * 0.72, 11, 5, -0.4, 0, Math.PI * 2);
      c.fill();
    }

    function drawTargetShape(c, type, r, hp, phase, time) {
      if (type === 'bamboo') drawBambooSegment(c, r, false);
      else if (type === 'golden') drawBambooSegment(c, r, true);
      else if (type === 'demon') drawInkDemon(c, r, hp, phase);
      else if (type === 'bomb') drawCinnabarBomb(c, r, time);
      else if (type === 'peach') drawSpiritPeach(c, r);
    }

    function drawBackground(time) {
      ctx.styles.drawInkPaper(g, W, H);

      // Distant soft calligraphy mountains (second deeper wash)
      g.save();
      g.fillStyle = 'rgba(31, 35, 38, 0.08)';
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W + 30; x += 30) {
        const y = H * 0.8 + Math.sin(x * 0.006 + 1.4) * 42 + Math.cos(x * 0.017) * 20;
        g.lineTo(x, y);
      }
      g.lineTo(W, H);
      g.closePath();
      g.fill();

      // Silhouette bamboo stalks on far left & right margins
      g.strokeStyle = 'rgba(31, 35, 38, 0.09)';
      g.lineWidth = 6;
      const sway = Math.sin(time * 0.9) * 8;
      for (const sx of [26, 48, W - 34, W - 56]) {
        g.beginPath();
        g.moveTo(sx, H);
        g.quadraticCurveTo(sx + sway, H * 0.5, sx + sway * 1.8, H * 0.08);
        g.stroke();
      }

      // Drifting ink mist
      for (const m of mistLayers) {
        const mx = ((m.x + time * m.speed) % 1.3 - 0.15) * W;
        const my = m.y * H;
        const grad = g.createRadialGradient(mx, my, 10, mx, my, m.r);
        grad.addColorStop(0, `rgba(255,252,244,${m.alpha * 2.5})`);
        grad.addColorStop(1, 'rgba(255,252,244,0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(mx, my, m.r, 0, Math.PI * 2);
        g.fill();
      }

      // Frenzy golden wind overlay
      if (frenzyTimer > 0) {
        g.fillStyle = `rgba(201, 155, 59, ${0.07 + 0.04 * Math.sin(time * 10)})`;
        g.fillRect(0, 0, W, H);
      }
      g.restore();

      // Dried ink stains on paper
      for (const s of inkStains) {
        g.save();
        g.globalAlpha = s.alpha * (s.life / s.maxLife);
        g.fillStyle = s.color;
        for (const b of s.blobs) {
          g.beginPath();
          g.arc(s.x + b.ox, s.y + b.oy, b.r, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }

      // Ambient drifting bamboo leaves
      g.save();
      for (const p of petals) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.globalAlpha = p.alpha;
        g.fillStyle = frenzyTimer > 0 ? '#b88930' : '#2e5941';
        g.beginPath();
        g.ellipse(0, 0, p.size * 1.6, p.size * 0.42, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.restore();
    }

    function drawBrushTrail() {
      if (trail.length < 2) return;
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (let i = 1; i < trail.length; i++) {
        const p0 = trail[i - 1];
        const p1 = trail[i];
        const ratio = clamp(p1.life / p1.maxLife, 0, 1);
        const w = p1.width * ratio;

        // Outer vermilion aura when combo active or frenzy
        if (swipeComboCount >= 2 || frenzyTimer > 0) {
          g.strokeStyle = `rgba(200, 62, 43, ${ratio * 0.45})`;
          g.lineWidth = w + 6;
          g.beginPath();
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
          g.stroke();
        }

        // Core ink brushstroke
        g.strokeStyle = `rgba(31, 35, 38, ${ratio * 0.92})`;
        g.lineWidth = Math.max(1.5, w);
        g.beginPath();
        g.moveTo(p0.x, p0.y);
        g.lineTo(p1.x, p1.y);
        g.stroke();

        // Fine white sword glint center
        g.strokeStyle = `rgba(243, 235, 216, ${ratio * 0.7})`;
        g.lineWidth = Math.max(1, w * 0.22);
        g.beginPath();
        g.moveTo(p0.x, p0.y);
        g.lineTo(p1.x, p1.y);
        g.stroke();
      }
      g.restore();
    }

    function drawInCanvasHUD() {
      g.save();
      // Left-top Chinese seal + score
      g.fillStyle = '#c83e2b';
      g.fillRect(18, 16, 30, 54);
      g.strokeStyle = '#f3ebd8';
      g.lineWidth = 1.5;
      g.strokeRect(21, 19, 24, 48);
      g.fillStyle = '#f3ebd8';
      g.font = `900 17px ${FONT_SERIF}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('墨', 33, 33);
      g.fillText('刃', 33, 55);

      g.textAlign = 'left';
      g.fillStyle = '#1f2326';
      g.font = `900 32px ${FONT_SERIF}`;
      g.fillText(`${score}`, 60, 38);
      g.fillStyle = '#686258';
      g.font = `600 13px ${FONT_SERIF}`;
      g.fillText(`第 ${wave} 重  ·  最高 ${Math.max(score, bestScore)}`, 60, 62);

      // Right-top Hearts (心印)
      for (let i = 0; i < maxLives; i++) {
        const hx = W - 32 - i * 34;
        const hy = 34;
        g.beginPath();
        g.arc(hx, hy, 12, 0, Math.PI * 2);
        if (i < lives) {
          g.fillStyle = '#c83e2b';
          g.fill();
          g.fillStyle = '#f3ebd8';
          g.font = `700 12px ${FONT_SERIF}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('心', hx, hy + 1);
        } else {
          g.strokeStyle = 'rgba(31, 35, 38, 0.35)';
          g.lineWidth = 2;
          g.stroke();
          g.beginPath();
          g.moveTo(hx - 6, hy - 6);
          g.lineTo(hx + 6, hy + 6);
          g.stroke();
        }
      }

      if (frenzyTimer > 0) {
        g.textAlign = 'center';
        g.fillStyle = '#b88930';
        g.font = `900 20px ${FONT_SERIF}`;
        g.fillText(`✦ 狂风竹潮 ${frenzyTimer.toFixed(1)}s ✦`, W * 0.5, 36);
      }
      g.restore();
    }

    // Main Loop
    ctx.raf((dt, time) => {
      const simDt = slowMoTimer > 0 ? dt * 0.52 : dt;
      if (slowMoTimer > 0) slowMoTimer = Math.max(0, slowMoTimer - dt);
      if (shake > 0) shake = Math.max(0, shake - dt * 28);
      if (flashRed > 0) flashRed = Math.max(0, flashRed - dt * 1.8);

      // Update ambient petals
      const windMult = frenzyTimer > 0 ? 3.2 : 1;
      for (const p of petals) {
        p.x += p.vx * windMult * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.x < -20) p.x = W + 20;
        if (p.y > H + 20) {
          p.y = -20;
          p.x = Math.random() * W;
        }
      }

      // Decay ink stains
      for (let i = inkStains.length - 1; i >= 0; i--) {
        inkStains[i].life -= dt;
        if (inkStains[i].life <= 0) inkStains.splice(i, 1);
      }

      // Decay trail
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= dt;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }

      if (state === 'playing') {
        elapsed += dt;
        wave = 1 + Math.floor(elapsed / 16);

        // Frenzy cycle
        if (elapsed >= nextFrenzyAt) {
          frenzyTimer = 6.5;
          nextFrenzyAt = elapsed + 28;
          addFloatText(W * 0.5, H * 0.35, '狂风竹潮 · 连斩时刻!', '#b88930', 30, true);
          ctx.audio.sfx('bell', 'ink');
          updateHud();
        }
        if (frenzyTimer > 0) {
          frenzyTimer = Math.max(0, frenzyTimer - dt);
          if (frenzyTimer === 0) updateHud();
        }

        // Combo window timeout
        if (swipeComboTimer > 0) {
          swipeComboTimer -= dt;
          if (swipeComboTimer <= 0) commitComboIfReady();
        }

        // Spawn timer
        spawnTimer -= simDt;
        if (spawnTimer <= 0) {
          spawnWaveVolley();
          if (frenzyTimer > 0) {
            spawnTimer = 0.42;
          } else {
            spawnTimer = clamp(1.75 - wave * 0.11, 0.72, 1.75) + Math.random() * 0.35;
          }
        }

        // Update targets
        for (let i = targets.length - 1; i >= 0; i--) {
          const t = targets[i];
          if (t.hitCooldown > 0) t.hitCooldown -= dt;
          t.wobblePhase += simDt * 4;
          if (t.type === 'demon') {
            t.vx += Math.sin(t.wobblePhase * 1.4) * 90 * simDt;
          }
          t.x += t.vx * simDt;
          t.y += t.vy * simDt;
          t.vy += t.grav * simDt;
          t.rot += t.vrot * simDt;

          // Keep softly inside horizontal bounds
          if (t.x < t.r + 12 && t.vx < 0) t.vx = -t.vx * 0.7;
          if (t.x > W - t.r - 12 && t.vx > 0) t.vx = -t.vx * 0.7;
          if (t.y < H - 30) t.enteredScreen = true;

          // Missed falling off bottom
          if (t.y > H + 75 && t.vy > 0) {
            const missedHarmful = t.enteredScreen && (t.type === 'bamboo' || t.type === 'demon') && frenzyTimer <= 0;
            targets.splice(i, 1);
            if (missedHarmful) {
              lives--;
              flashRed = 0.45;
              shake = 9;
              addFloatText(clamp(t.x, 70, W - 70), H - 55, '遗漏 -1心印', '#c83e2b', 21);
              ctx.audio.sfx('error', 'ink');
              updateHud();
              if (lives <= 0) {
                triggerGameOver(false);
                break;
              }
            }
          }
        }
      }

      // Update halves
      for (let i = halves.length - 1; i >= 0; i--) {
        const h = halves[i];
        h.x += h.vx * simDt;
        h.y += h.vy * simDt;
        h.vy += 760 * simDt;
        h.rot += h.vrot * simDt;
        h.life -= dt;
        if (h.life <= 0 || h.y > H + 120) halves.splice(i, 1);
      }

      // Update particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * simDt;
        p.y += p.vy * simDt;
        p.vy += p.gravity * simDt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // Update float texts
      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const f = floatTexts[i];
        f.y += f.vy * dt;
        f.vy *= 0.94;
        f.life -= dt;
        if (f.life <= 0) floatTexts.splice(i, 1);
      }

      // Render
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawBackground(time);

      // Draw split halves
      for (const h of halves) {
        g.save();
        g.globalAlpha = clamp(h.life / h.maxLife, 0, 1);
        g.translate(h.x, h.y);
        g.rotate(h.rot);
        g.beginPath();
        g.rotate(h.sliceAngle);
        if (h.side < 0) g.rect(-h.r * 2.5, -h.r * 2.5, h.r * 5, h.r * 2.5);
        else g.rect(-h.r * 2.5, 0, h.r * 5, h.r * 2.5);
        g.clip();
        g.rotate(-h.sliceAngle);
        drawTargetShape(g, h.type, h.r, 1, 0, time);
        g.restore();
      }

      // Draw active targets
      for (const t of targets) {
        g.save();
        g.translate(t.x, t.y);
        g.rotate(t.rot);
        drawTargetShape(g, t.type, t.r, t.hp, t.wobblePhase, time);
        g.restore();
      }

      // Draw ink splatter particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Brush blade trail
      drawBrushTrail();

      // Floating calligraphy feedback
      for (const f of floatTexts) {
        const a = clamp(f.life / f.maxLife, 0, 1);
        g.save();
        g.globalAlpha = a;
        g.font = `900 ${f.size}px ${FONT_SERIF}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (f.seal) {
          const tw = g.measureText(f.text).width + 20;
          g.fillStyle = 'rgba(243, 235, 216, 0.9)';
          g.strokeStyle = f.color;
          g.lineWidth = 2;
          g.fillRect(f.x - tw / 2, f.y - f.size * 0.72, tw, f.size * 1.44);
          g.strokeRect(f.x - tw / 2, f.y - f.size * 0.72, tw, f.size * 1.44);
        }
        g.fillStyle = f.color;
        g.fillText(f.text, f.x, f.y);
        g.restore();
      }

      drawInCanvasHUD();

      // Red damage flash
      if (flashRed > 0) {
        g.fillStyle = `rgba(200, 62, 43, ${flashRed * 0.35})`;
        g.fillRect(0, 0, W, H);
      }

      g.restore();
    });

    updateHud();
    showOverlay('ready');

    return {
      destroy() {},
      restart() {
        startGame();
      },
    };
  },
};
