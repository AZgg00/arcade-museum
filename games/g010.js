// g010: 粘土打地鼠 (Claymation Whack-a-Golem)
// Visual Style: 柔和粘土定格 | Palette: ['#fae7d3', '#e76f51', '#2a9d8f']

export default {
  id: 'g010',
  mount(container, ctx) {
    container.innerHTML = '';
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    let W = view.w;
    let H = view.h;

    const PAL = {
      cream: '#fae7d3',
      creamWarm: '#f3d4b4',
      coral: '#e76f51',
      coralDark: '#b84b31',
      teal: '#2a9d8f',
      tealDark: '#1c6f65',
      ochre: '#f4a261',
      gold: '#f4c542',
      goldDark: '#c98e1a',
      soil: '#b88b68',
      soilDark: '#7a5438',
      hole: '#422c1f',
      charcoal: '#3c3330',
      ink: '#463125',
      white: '#fff9f1',
    };

    // Matte polymer clay grain texture
    const clayTex = document.createElement('canvas');
    clayTex.width = 80;
    clayTex.height = 80;
    const tg = clayTex.getContext('2d');
    for (let i = 0; i < 220; i++) {
      tg.fillStyle = i % 2 === 0 ? 'rgba(122,84,56,0.045)' : 'rgba(255,255,255,0.06)';
      tg.beginPath();
      tg.arc((i * 29) % 80, (i * 47) % 80, (i % 2) + 0.8, 0, Math.PI * 2);
      tg.fill();
    }
    const clayPat = g.createPattern(clayTex, 'repeat');

    const ROUND_TIME = 60;
    let state = 'playing'; // 'playing' | 'gameover'
    let timeLeft = ROUND_TIME;
    let elapsed = 0;
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let hits = 0;
    let misses = 0;
    let fever = 0; // 0..100
    let feverTime = 0;
    let autoFeverTriggered = false;
    let spawnTimer = 0.45;
    let shake = 0;
    let flashRed = 0;

    // 9 clay burrows (1-9 layout: row 0 = 1,2,3; row 1 = 4,5,6; row 2 = 7,8,9)
    let holes = [];
    let particles = [];
    let flyingHelmets = [];
    let popups = [];
    let mallet = { x: W * 0.5, y: H * 0.5, swing: 0, visible: false };

    function layoutHoles() {
      const topPad = 86;
      const botPad = 36;
      const availW = Math.min(640, W - 44);
      const availH = Math.min(460, H - topPad - botPad);
      const cellW = availW / 3;
      const cellH = availH / 3;
      const startX = (W - availW) / 2;
      const startY = topPad + (H - topPad - botPad - availH) / 2;
      const rx = Math.min(cellW * 0.39, cellH * 0.52, 74);
      const ry = rx * 0.48;

      for (let i = 0; i < 9; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const cx = startX + (col + 0.5) * cellW;
        const cy = startY + (row + 0.62) * cellH;
        if (!holes[i]) {
          holes[i] = {
            index: i,
            cx,
            cy,
            rx,
            ry,
            mole: null,
            bump: 0,
          };
        } else {
          holes[i].cx = cx;
          holes[i].cy = cy;
          holes[i].rx = rx;
          holes[i].ry = ry;
        }
      }
    }

    function getWaveInfo() {
      if (feverTime > 0) return { wave: 5, name: '黄金狂热波次 ×2!' };
      if (elapsed < 15) return { wave: 1, name: '第1波 · 粘土热身' };
      if (elapsed < 32) return { wave: 2, name: '第2波 · 铁盔重装' };
      if (elapsed < 48) return { wave: 3, name: '第3波 · 炸弹混战' };
      return { wave: 4, name: '终极波 · 全速狂潮' };
    }

    function syncHud() {
      const wv = getWaveInfo();
      const mult = feverTime > 0 ? ' · 双倍狂热!' : '';
      ctx.setHudInfo(`${wv.name} · 剩余 ${Math.ceil(timeLeft)}s · 连击 ${combo}${mult}`);
    }

    function initGame() {
      state = 'playing';
      timeLeft = ROUND_TIME;
      elapsed = 0;
      score = 0;
      combo = 0;
      maxCombo = 0;
      hits = 0;
      misses = 0;
      fever = 0;
      feverTime = 0;
      autoFeverTriggered = false;
      spawnTimer = 0.4;
      shake = 0;
      flashRed = 0;
      particles = [];
      flyingHelmets = [];
      popups = [];
      holes = [];
      layoutHoles();
      ctx.reportScore(0);
      ctx.reportState('playing');
      syncHud();
    }

    function emitClayChunks(x, y, color, count = 12, speed = 170) {
      for (let i = 0; i < count; i++) {
        const a = -Math.PI + Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * speed;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 70,
          r: 3.5 + Math.random() * 5,
          color,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
        });
      }
    }

    function addPopup(x, y, text, color = PAL.coralDark, scale = 1) {
      popups.push({ x, y, text, color, scale, life: 0.95, vy: -52 });
    }

    function triggerFever() {
      feverTime = 8.5;
      fever = 0;
      shake = 7;
      // Clear active bombs immediately for pure joy
      for (const h of holes) {
        if (h.mole && h.mole.type === 'bomb' && h.mole.state !== 'whacked') {
          h.mole.state = 'down';
        }
      }
      addPopup(W / 2, H * 0.32, '★ 黄金狂热 ×2 ★', PAL.goldDark, 1.45);
      ctx.audio.sfx('win', 'wood');
      syncHud();
    }

    function spawnMole() {
      const free = holes.filter((h) => !h.mole);
      if (!free.length) return;
      const hole = free[Math.floor(Math.random() * free.length)];
      const wave = getWaveInfo().wave;

      let type = 'normal';
      const r = Math.random();
      if (feverTime > 0) {
        type = r < 0.44 ? 'golden' : r < 0.62 ? 'helmet' : 'normal';
      } else if (wave === 1) {
        type = r < 0.14 ? 'golden' : r < 0.32 ? 'helmet' : 'normal';
      } else if (wave === 2) {
        type = r < 0.12 ? 'golden' : r < 0.44 ? 'helmet' : r < 0.56 ? 'bomb' : 'normal';
      } else {
        type = r < 0.13 ? 'golden' : r < 0.42 ? 'helmet' : r < 0.65 ? 'bomb' : 'normal';
      }

      const speedFactor = clamp(1 - elapsed / 115, 0.56, 1);
      let holdDur = (type === 'golden' ? 0.92 : type === 'helmet' ? 1.75 : type === 'bomb' ? 1.35 : 1.32) * speedFactor;
      if (feverTime > 0) holdDur = Math.max(0.75, holdDur * 0.85);

      hole.mole = {
        type,
        hp: type === 'helmet' ? 2 : 1,
        hasHelmet: type === 'helmet',
        rise: 0, // 0..1
        state: 'up', // 'up' | 'hold' | 'stun' | 'down' | 'whacked'
        timer: holdDur,
        squash: 0,
        seed: Math.random() * 10,
      };
      ctx.audio.playTone(type === 'golden' ? 660 : 280, 0.06, 'sine', 0.12, type === 'golden' ? 920 : 390);
    }

    function whackHole(idx) {
      if (state !== 'playing') return;
      const hole = holes[idx];
      if (!hole) return;
      mallet.x = hole.cx + 14;
      mallet.y = hole.cy - 22;
      mallet.swing = 1.0;
      mallet.visible = true;
      hole.bump = 1.0;

      const m = hole.mole;
      if (!m || m.rise < 0.22 || m.state === 'whacked') {
        misses++;
        combo = 0;
        emitClayChunks(hole.cx, hole.cy - 4, PAL.soil, 5, 80);
        ctx.audio.sfx('click', 'wood');
        syncHud();
        return;
      }

      if (m.type === 'bomb') {
        m.state = 'whacked';
        m.timer = 0.35;
        m.squash = 1;
        combo = 0;
        score = Math.max(0, score - 200);
        timeLeft = Math.max(0.2, timeLeft - 4);
        shake = 14;
        flashRed = 0.65;
        emitClayChunks(hole.cx, hole.cy - 24, PAL.charcoal, 18, 220);
        emitClayChunks(hole.cx, hole.cy - 24, PAL.coral, 14, 240);
        addPopup(hole.cx, hole.cy - 46, '炸弹! -200 · -4s', '#b91c1c', 1.15);
        ctx.audio.sfx('explosion', 'default');
        ctx.reportScore(score);
        syncHud();
        return;
      }

      if (m.hasHelmet) {
        // First hit cracks & knocks off the iron helmet!
        m.hasHelmet = false;
        m.hp = 1;
        m.state = 'stun';
        m.timer = 0.85;
        m.squash = 0.75;
        const pts = 60 * (feverTime > 0 ? 2 : 1);
        score += pts;
        shake = 4;
        flyingHelmets.push({
          x: hole.cx,
          y: hole.cy - hole.rx * 0.78,
          vx: (Math.random() < 0.5 ? -1 : 1) * (110 + Math.random() * 80),
          vy: -240 - Math.random() * 60,
          rot: 0,
          vrot: (Math.random() < 0.5 ? -1 : 1) * 11,
          life: 0.9,
        });
        emitClayChunks(hole.cx, hole.cy - 36, '#b8c4cc', 9, 160);
        addPopup(hole.cx, hole.cy - 52, `破盔! +${pts}`, PAL.tealDark, 1.05);
        ctx.audio.sfx('rim', 'wood');
        ctx.reportScore(score);
        syncHud();
        return;
      }

      // Defeat mole!
      m.state = 'whacked';
      m.timer = 0.28;
      m.squash = 1;
      hits++;
      combo++;
      if (combo > maxCombo) maxCombo = combo;

      const comboMult = 1 + Math.min(2.0, Math.floor(combo / 4) * 0.25);
      const feverMult = feverTime > 0 ? 2 : 1;
      const basePts = m.type === 'golden' ? 350 : m.type === 'helmet' ? 220 : 100;
      const pts = Math.round(basePts * comboMult * feverMult);
      score += pts;
      shake = m.type === 'golden' ? 6 : 3;

      const chunkColor = m.type === 'golden' ? PAL.gold : m.type === 'helmet' ? PAL.teal : PAL.coral;
      emitClayChunks(hole.cx, hole.cy - 24, chunkColor, m.type === 'golden' ? 18 : 11, 175);
      addPopup(
        hole.cx,
        hole.cy - 46,
        `+${pts}${combo >= 4 ? ` (${combo}连)` : ''}`,
        m.type === 'golden' ? PAL.goldDark : PAL.coralDark,
        m.type === 'golden' ? 1.2 : 1
      );

      if (m.type === 'golden') {
        ctx.audio.sfx('bell', 'wood');
      } else {
        ctx.audio.sfx('drum', 'wood');
        ctx.audio.playTone(340 + Math.min(420, combo * 28), 0.08, 'triangle', 0.22, 520 + Math.min(420, combo * 28));
      }

      if (feverTime <= 0) {
        fever = Math.min(100, fever + (m.type === 'golden' ? 34 : m.type === 'helmet' ? 16 : 9));
        if (fever >= 100) triggerFever();
      }
      ctx.reportScore(score);
      syncHud();
    }

    function update(dt) {
      if (shake > 0) shake = Math.max(0, shake - dt * 32);
      if (flashRed > 0) flashRed = Math.max(0, flashRed - dt * 2.2);
      if (mallet.swing > 0) mallet.swing = Math.max(0, mallet.swing - dt * 5.8);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = flyingHelmets.length - 1; i >= 0; i--) {
        const fh = flyingHelmets[i];
        fh.vy += 680 * dt;
        fh.x += fh.vx * dt;
        fh.y += fh.vy * dt;
        fh.rot += fh.vrot * dt;
        fh.life -= dt;
        if (fh.life <= 0) flyingHelmets.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y += p.vy * dt;
        p.life -= dt * 1.1;
        if (p.life <= 0) popups.splice(i, 1);
      }

      if (state !== 'playing') return;

      elapsed += dt;
      timeLeft = Math.max(0, timeLeft - dt);
      if (feverTime > 0) {
        feverTime = Math.max(0, feverTime - dt);
      }
      // Guarantee an exciting Golden Fever wave at 22s left if not already triggered
      if (!autoFeverTriggered && timeLeft <= 22 && feverTime <= 0) {
        autoFeverTriggered = true;
        triggerFever();
      }

      if (timeLeft <= 0) {
        state = 'gameover';
        ctx.reportScore(score);
        ctx.reportState('gameover');
        ctx.audio.sfx('win', 'wood');
        ctx.setHudInfo(`时间到! 命中 ${hits} 只 · 最高连击 ${maxCombo}`);
        return;
      }

      // Spawn pacing
      spawnTimer -= dt;
      const activeCount = holes.filter((h) => h.mole).length;
      const maxActive = feverTime > 0 ? 5 : elapsed < 15 ? 2 : elapsed < 35 ? 3 : 4;
      if (spawnTimer <= 0 && activeCount < maxActive) {
        spawnMole();
        if (feverTime > 0 && Math.random() < 0.45 && activeCount + 1 < maxActive) {
          spawnMole();
        }
        const baseInterval = feverTime > 0 ? 0.34 : clamp(0.86 - elapsed * 0.0085, 0.38, 0.86);
        spawnTimer = baseInterval * (0.75 + Math.random() * 0.5);
      }

      // Update moles
      for (const h of holes) {
        if (h.bump > 0) h.bump = Math.max(0, h.bump - dt * 5);
        const m = h.mole;
        if (!m) continue;
        if (m.squash > 0) m.squash = Math.max(0, m.squash - dt * 4.5);
        if (m.state === 'up') {
          m.rise = Math.min(1, m.rise + dt * 6.8);
          if (m.rise >= 1) m.state = 'hold';
        } else if (m.state === 'hold' || m.state === 'stun') {
          m.timer -= dt;
          if (m.timer <= 0) m.state = 'down';
        } else if (m.state === 'down') {
          m.rise = Math.max(0, m.rise - dt * 5.6);
          if (m.rise <= 0) {
            // Missing a non-bomb mole softly resets combo
            if (m.type !== 'bomb' && m.type !== 'golden') combo = Math.max(0, combo - 1);
            h.mole = null;
          }
        } else if (m.state === 'whacked') {
          m.timer -= dt;
          m.rise = Math.max(0, m.rise - dt * 4.2);
          if (m.timer <= 0) h.mole = null;
        }
      }

      if (Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) {
        syncHud();
      }
    }

    // --- Soft Stop-Motion Claymation Renderer ---
    function drawClayBackdrop() {
      const bgGrad = g.createRadialGradient(W * 0.48, H * 0.34, 40, W * 0.5, H * 0.55, Math.max(W, H) * 0.78);
      if (feverTime > 0) {
        bgGrad.addColorStop(0, '#fff4cf');
        bgGrad.addColorStop(0.6, '#fae0a8');
        bgGrad.addColorStop(1, '#e8b66c');
      } else {
        bgGrad.addColorStop(0, '#fff4e6');
        bgGrad.addColorStop(0.58, PAL.cream);
        bgGrad.addColorStop(1, '#e7cba8');
      }
      g.fillStyle = bgGrad;
      g.fillRect(0, 0, W, H);

      // Rolling sculpted pastel clay hills in back
      g.save();
      g.fillStyle = feverTime > 0 ? 'rgba(244, 197, 66, 0.28)' : 'rgba(42, 157, 143, 0.16)';
      g.beginPath();
      g.moveTo(0, H * 0.34);
      g.quadraticCurveTo(W * 0.28, H * 0.22, W * 0.56, H * 0.32);
      g.quadraticCurveTo(W * 0.82, H * 0.4, W, H * 0.27);
      g.lineTo(W, H);
      g.lineTo(0, H);
      g.closePath();
      g.fill();

      // Sculpted decorative teal clay shrubs on bottom corners
      for (const side of [0, 1]) {
        const bx = side === 0 ? 34 : W - 34;
        const by = H - 22;
        g.fillStyle = PAL.teal;
        for (let k = -1; k <= 1; k++) {
          g.beginPath();
          g.arc(bx + k * 20, by - (k === 0 ? 12 : 4), k === 0 ? 24 : 18, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.beginPath();
        g.arc(bx - 6, by - 18, 8, 0, Math.PI * 2);
        g.fill();
      }

      if (clayPat) {
        g.fillStyle = clayPat;
        g.fillRect(0, 0, W, H);
      }
      g.restore();
    }

    function drawClayMole(h, m, stopT) {
      const r = h.rx * 0.64;
      const bodyH = r * 1.48;
      const popY = h.cy - m.rise * bodyH * 0.78 + h.ry * 0.18;
      const wobble = Math.sin(stopT * 7 + m.seed) * 0.045;
      const sx = 1 + m.squash * 0.24 - wobble * 0.4;
      const sy = 1 - m.squash * 0.28 + wobble * 0.4;

      g.save();
      // Clip smoothly inside burrow lip so mole emerges authentically from underground
      g.beginPath();
      g.rect(h.cx - h.rx * 1.35, h.cy - bodyH * 1.9, h.rx * 2.7, bodyH * 1.9 + h.ry * 0.52);
      g.clip();

      g.translate(h.cx, popY);
      g.scale(sx, sy);

      // Palette per mole type
      let mainCol = PAL.coral;
      let darkCol = PAL.coralDark;
      if (m.type === 'helmet') {
        mainCol = PAL.teal;
        darkCol = PAL.tealDark;
      } else if (m.type === 'bomb') {
        mainCol = '#473f3d';
        darkCol = '#241e1d';
      } else if (m.type === 'golden') {
        mainCol = PAL.gold;
        darkCol = PAL.goldDark;
      }

      // Soft clay dome body with 3D radial shading
      const bodyGrad = g.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.14, 0, 0, r * 1.25);
      bodyGrad.addColorStop(0, m.type === 'bomb' ? '#6d635f' : '#fff2dc');
      bodyGrad.addColorStop(0.28, mainCol);
      bodyGrad.addColorStop(1, darkCol);
      g.fillStyle = bodyGrad;
      g.beginPath();
      g.arc(0, 0, r, Math.PI, 0);
      g.lineTo(r, bodyH * 0.85);
      g.lineTo(-r, bodyH * 0.85);
      g.closePath();
      g.fill();

      // Matte clay specular thumb-highlight
      g.fillStyle = 'rgba(255, 250, 240, 0.28)';
      g.beginPath();
      g.ellipse(-r * 0.36, -r * 0.42, r * 0.22, r * 0.12, -0.5, 0, Math.PI * 2);
      g.fill();

      // Facial expressions
      if (m.state === 'whacked') {
        // Dizzy X eyes
        g.strokeStyle = PAL.white;
        g.lineWidth = 3;
        g.lineCap = 'round';
        for (const side of [-1, 1]) {
          const ex = side * r * 0.34;
          const ey = -r * 0.12;
          g.beginPath();
          g.moveTo(ex - 5, ey - 5);
          g.lineTo(ex + 5, ey + 5);
          g.moveTo(ex + 5, ey - 5);
          g.lineTo(ex - 5, ey + 5);
          g.stroke();
        }
      } else {
        // Glossy bead eyes
        for (const side of [-1, 1]) {
          const ex = side * r * 0.34;
          const ey = -r * 0.14;
          g.fillStyle = '#251a14';
          g.beginPath();
          g.arc(ex, ey, r * 0.14, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.arc(ex - r * 0.04, ey - r * 0.05, r * 0.05, 0, Math.PI * 2);
          g.fill();
        }
        // Angry brow for bomb or stunned stars for cracked helmet
        if (m.type === 'bomb') {
          g.strokeStyle = PAL.coral;
          g.lineWidth = 3.2;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(-r * 0.55, -r * 0.34);
          g.lineTo(-r * 0.16, -r * 0.22);
          g.moveTo(r * 0.55, -r * 0.34);
          g.lineTo(r * 0.16, -r * 0.22);
          g.stroke();
        } else {
          // Rosy clay cheeks + sculpted snout
          g.fillStyle = 'rgba(255, 165, 140, 0.55)';
          g.beginPath();
          g.ellipse(-r * 0.52, r * 0.08, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
          g.ellipse(r * 0.52, r * 0.08, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
          g.fill();

          g.fillStyle = PAL.cream;
          g.beginPath();
          g.ellipse(0, r * 0.08, r * 0.26, r * 0.18, 0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = PAL.coralDark;
          g.beginPath();
          g.ellipse(0, r * 0.02, r * 0.11, r * 0.08, 0, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Iron Helmet accessory
      if (m.hasHelmet) {
        const hGrad = g.createLinearGradient(-r, -r, r, -r * 0.2);
        hGrad.addColorStop(0, '#cfd8df');
        hGrad.addColorStop(0.5, '#7e8f9c');
        hGrad.addColorStop(1, '#4c5963');
        g.fillStyle = hGrad;
        g.beginPath();
        g.arc(0, -r * 0.22, r * 1.07, Math.PI * 1.04, -0.04);
        g.closePath();
        g.fill();
        g.strokeStyle = '#333d45';
        g.lineWidth = 2.2;
        g.stroke();
        // Helmet rivets
        g.fillStyle = '#eef4f8';
        for (const rxPos of [-r * 0.62, 0, r * 0.62]) {
          g.beginPath();
          g.arc(rxPos, -r * 0.34, 3, 0, Math.PI * 2);
          g.fill();
        }
      } else if (m.type === 'helmet' && m.state === 'stun') {
        // Spinning dizzy clay stars above bare head
        for (let k = 0; k < 3; k++) {
          const a = stopT * 9 + (k * Math.PI * 2) / 3;
          g.fillStyle = PAL.gold;
          g.beginPath();
          g.arc(Math.cos(a) * r * 0.55, -r * 1.08 + Math.sin(a) * 5, 4.5, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Bomb fuse + sparkling flame
      if (m.type === 'bomb') {
        g.strokeStyle = '#d9b99b';
        g.lineWidth = 4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(0, -r * 0.92);
        g.quadraticCurveTo(r * 0.3, -r * 1.32, r * 0.5, -r * 1.18);
        g.stroke();

        const sparkR = 6 + Math.sin(elapsed * 26) * 2.5;
        g.fillStyle = PAL.coral;
        g.beginPath();
        g.arc(r * 0.52, -r * 1.18, sparkR, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff176';
        g.beginPath();
        g.arc(r * 0.52, -r * 1.18, sparkR * 0.5, 0, Math.PI * 2);
        g.fill();
      }

      // Golden Crown
      if (m.type === 'golden') {
        g.fillStyle = '#ffe066';
        g.strokeStyle = PAL.goldDark;
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(-r * 0.45, -r * 0.82);
        g.lineTo(-r * 0.52, -r * 1.26);
        g.lineTo(-r * 0.16, -r * 1.02);
        g.lineTo(0, -r * 1.34);
        g.lineTo(r * 0.16, -r * 1.02);
        g.lineTo(r * 0.52, -r * 1.26);
        g.lineTo(r * 0.45, -r * 0.82);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.restore();
    }

    function drawHolesAndMoles() {
      // Quantized stop-motion clock (12fps stepped organic clay charm)
      const stopT = Math.floor(elapsed * 12) / 12;

      for (const h of holes) {
        const bumpScale = 1 + h.bump * 0.05;
        g.save();
        g.translate(h.cx, h.cy);
        g.scale(bumpScale, 1 - h.bump * 0.04);

        // Soft studio shadow under clay mound
        g.fillStyle = 'rgba(70, 49, 37, 0.16)';
        g.beginPath();
        g.ellipse(4, 10, h.rx * 1.12, h.ry * 1.05, 0, 0, Math.PI * 2);
        g.fill();

        // Outer sculpted clay mound ring (back)
        const rimGrad = g.createLinearGradient(0, -h.ry, 0, h.ry * 1.1);
        rimGrad.addColorStop(0, '#d8aa82');
        rimGrad.addColorStop(1, PAL.soilDark);
        g.fillStyle = rimGrad;
        g.beginPath();
        g.ellipse(0, 2, h.rx * 1.06, h.ry * 0.96, 0, 0, Math.PI * 2);
        g.fill();

        // Dark burrow cavity
        g.fillStyle = PAL.hole;
        g.beginPath();
        g.ellipse(0, 0, h.rx * 0.84, h.ry * 0.68, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();

        // Mole rising out of the burrow
        if (h.mole) {
          drawClayMole(h, h.mole, stopT);
        }

        // Front lip of the clay mound overlapping bottom of mole
        g.save();
        g.translate(h.cx, h.cy);
        g.scale(bumpScale, 1 - h.bump * 0.04);
        const lipGrad = g.createLinearGradient(0, 0, 0, h.ry * 1.05);
        lipGrad.addColorStop(0, '#cf9e75');
        lipGrad.addColorStop(1, '#8c6142');
        g.fillStyle = lipGrad;
        g.beginPath();
        g.ellipse(0, 3, h.rx * 1.06, h.ry * 0.92, 0, 0.12 * Math.PI, 0.88 * Math.PI);
        g.quadraticCurveTo(0, h.ry * 0.45, -h.rx * 0.98, h.ry * 0.34);
        g.closePath();
        g.fill();

        // Keycap clay pebble badge (1-9)
        const py = h.ry * 0.78;
        g.fillStyle = PAL.white;
        g.beginPath();
        g.arc(0, py, 11.5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = PAL.soilDark;
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = PAL.ink;
        g.font = 'bold 12px "PingFang SC", sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(h.index + 1), 0, py + 0.5);
        g.restore();
      }
    }

    function drawTopClayHud() {
      const pad = 20;
      const barY = 18;
      // Score & Timer clay pill
      g.save();
      const pill = (x, y, w, h, bg) => {
        g.fillStyle = 'rgba(70,49,37,0.14)';
        g.beginPath();
        g.roundRect(x + 2, y + 4, w, h, 14);
        g.fill();
        g.fillStyle = bg;
        g.beginPath();
        g.roundRect(x, y, w, h, 14);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.45)';
        g.lineWidth = 2;
        g.stroke();
      };

      // Left: Time pill
      pill(pad, barY, 120, 40, timeLeft <= 10 ? PAL.coral : PAL.teal);
      g.fillStyle = PAL.white;
      g.font = 'bold 16px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`⏱ ${Math.ceil(timeLeft)}s`, pad + 60, barY + 21);

      // Center: Fever gauge + Wave badge
      const fw = Math.min(240, W - 290);
      if (fw > 110) {
        const fx = (W - fw) / 2;
        pill(fx, barY, fw, 40, PAL.white);
        const fillRatio = feverTime > 0 ? feverTime / 8.5 : fever / 100;
        g.fillStyle = feverTime > 0 ? PAL.gold : PAL.ochre;
        g.beginPath();
        g.roundRect(fx + 5, barY + 22, Math.max(8, (fw - 10) * fillRatio), 12, 6);
        g.fill();
        g.fillStyle = PAL.ink;
        g.font = 'bold 12px "PingFang SC", sans-serif';
        g.fillText(feverTime > 0 ? `★ 黄金狂热 ${feverTime.toFixed(1)}s ★` : getWaveInfo().name, W / 2, barY + 13);
      }

      // Right: Score pill
      pill(W - pad - 126, barY, 126, 40, PAL.coral);
      g.fillStyle = PAL.white;
      g.font = 'bold 16px "PingFang SC", sans-serif';
      g.fillText(`★ ${score}`, W - pad - 63, barY + 21);
      g.restore();
    }

    function drawMalletAndFX() {
      // Flying iron helmets
      for (const fh of flyingHelmets) {
        g.save();
        g.translate(fh.x, fh.y);
        g.rotate(fh.rot);
        g.globalAlpha = clamp(fh.life * 1.4, 0, 1);
        g.fillStyle = '#8b9ba8';
        g.strokeStyle = '#333d45';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, 22, Math.PI, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }

      // Clay chunk particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Floating clay score badges
      for (const p of popups) {
        g.save();
        g.globalAlpha = clamp(p.life, 0, 1);
        g.font = `bold ${Math.round(17 * p.scale)}px "PingFang SC", sans-serif`;
        g.textAlign = 'center';
        g.lineWidth = 4;
        g.strokeStyle = PAL.white;
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
        g.restore();
      }

      // Tactile wooden-clay mallet
      if (mallet.visible && state === 'playing') {
        const angle = -0.35 - Math.sin(mallet.swing * Math.PI) * 1.15;
        g.save();
        g.translate(mallet.x + 26, mallet.y + 18);
        g.rotate(angle);
        // Handle
        g.fillStyle = '#c8925d';
        g.strokeStyle = PAL.ink;
        g.lineWidth = 2.2;
        g.beginPath();
        g.roundRect(-6, -4, 12, 46, 6);
        g.fill();
        g.stroke();
        // Sculpted coral mallet head
        const headGrad = g.createLinearGradient(-28, -24, 28, 6);
        headGrad.addColorStop(0, '#f4957a');
        headGrad.addColorStop(0.5, PAL.coral);
        headGrad.addColorStop(1, PAL.coralDark);
        g.fillStyle = headGrad;
        g.beginPath();
        g.roundRect(-28, -24, 56, 26, 12);
        g.fill();
        g.stroke();
        // Cream stripe
        g.fillStyle = PAL.cream;
        g.fillRect(-16, -23, 8, 24);
        g.restore();
      }

      if (flashRed > 0) {
        g.fillStyle = `rgba(231, 111, 81, ${flashRed * 0.4})`;
        g.fillRect(0, 0, W, H);
      }

      // Game Over sculpted clay card
      if (state === 'gameover') {
        g.save();
        g.fillStyle = 'rgba(66, 44, 31, 0.5)';
        g.fillRect(0, 0, W, H);

        const cw = Math.min(350, W - 40);
        const ch = 230;
        const cx = (W - cw) / 2;
        const cy = (H - ch) / 2;

        g.fillStyle = 'rgba(66,44,31,0.22)';
        g.beginPath();
        g.roundRect(cx + 6, cy + 8, cw, ch, 26);
        g.fill();

        g.fillStyle = PAL.cream;
        g.beginPath();
        g.roundRect(cx, cy, cw, ch, 26);
        g.fill();
        g.strokeStyle = PAL.coral;
        g.lineWidth = 4;
        g.stroke();

        const acc = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0;
        g.fillStyle = PAL.coralDark;
        g.font = 'bold 26px "PingFang SC", sans-serif';
        g.textAlign = 'center';
        g.fillText('粘土狂欢结算', W / 2, cy + 48);

        g.fillStyle = PAL.ink;
        g.font = 'bold 24px "PingFang SC", sans-serif';
        g.fillText(`得分 ${score}`, W / 2, cy + 88);

        g.fillStyle = PAL.tealDark;
        g.font = '14px "PingFang SC", sans-serif';
        g.fillText(`最高 ${Math.max(score, ctx.getBestScore())} · 命中 ${hits} · 最高连击 ${maxCombo} · 准度 ${acc}%`, W / 2, cy + 124);

        const bw = 168;
        const bh = 44;
        g.fillStyle = PAL.teal;
        g.beginPath();
        g.roundRect(W / 2 - bw / 2, cy + 154, bw, bh, 22);
        g.fill();
        g.fillStyle = PAL.white;
        g.font = 'bold 16px "PingFang SC", sans-serif';
        g.fillText('再来一局 (空格)', W / 2, cy + 181);
        g.restore();
      }
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      drawClayBackdrop();
      drawHolesAndMoles();
      drawTopClayHud();
      drawMalletAndFX();
      g.restore();
    }

    function getLocal(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onPointerMove = (e) => {
      const p = getLocal(e);
      mallet.x = p.x;
      mallet.y = p.y;
      mallet.visible = true;
    };

    const onPointerDown = (e) => {
      const p = getLocal(e);
      mallet.x = p.x;
      mallet.y = p.y;
      mallet.visible = true;
      if (state === 'gameover') {
        initGame();
        ctx.audio.sfx('click', 'wood');
        return;
      }
      // Find closest hole hit (generous hitbox covering popped-up mole head too)
      let bestIdx = -1;
      let bestDist = Infinity;
      for (const h of holes) {
        const dx = p.x - h.cx;
        const dy = p.y - (h.cy - h.ry * 0.45);
        const d = Math.hypot(dx / (h.rx * 1.15), dy / (h.rx * 1.15));
        if (d < 1.0 && d < bestDist) {
          bestDist = d;
          bestIdx = h.index;
        }
      }
      if (bestIdx >= 0) {
        whackHole(bestIdx);
      } else {
        mallet.swing = 1.0;
        ctx.audio.sfx('click', 'wood');
      }
    };

    canvas.style.cursor = 'pointer';
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['Space', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (state === 'gameover') {
        if (e.code === 'Space' || e.key === 'r' || e.key === 'R') {
          initGame();
          ctx.audio.sfx('click', 'wood');
        }
        return;
      }
      // Number keys 1-9 (top row & numpad)
      let num = 0;
      if (e.key >= '1' && e.key <= '9') {
        num = parseInt(e.key, 10);
      } else if (e.code.startsWith('Digit') || e.code.startsWith('Numpad')) {
        const d = parseInt(e.code.slice(-1), 10);
        if (d >= 1 && d <= 9) num = d;
      }
      if (num >= 1 && num <= 9) {
        whackHole(num - 1);
      }
    }, 'keydown');

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      layoutHoles();
    });

    initGame();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        initGame();
      },
      destroy() {},
    };
  },
};
