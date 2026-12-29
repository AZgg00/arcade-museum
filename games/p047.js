// p047 (#155) 双人名刀切水果 (2P Katana Fruit Clash)
// Visual Style: 日式桧木砧板和纸 (东方美学) | Palette: ['#efe4cc', '#dc2626', '#15803d']

export default {
  id: 'p047',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    let W = screen.w;
    let H = screen.h;

    const MATCH_TIME = 60;
    const keys = new Set();
    let state = 'title'; // 'title' | 'playing' | 'over'
    let timer = MATCH_TIME;
    let time = 0;
    let shake = 0;
    let hitstop = 0;
    let waveTimer = 0.7;
    let frenzyBanner = 0;
    let winnerText = '';

    let players = [];
    let fruits = [];
    let halves = [];
    let stains = [];
    let particles = [];
    let slashes = [];
    let popups = [];
    let boardScars = [];

    const FRUIT_TYPES = [
      { id: 'melon', name: '西瓜', r: 28, pts: 10, rind: '#15803d', inner: '#ef4444', juice: '#dc2626', seeds: '#1c1917', weight: 30 },
      { id: 'mikan', name: '蜜柑', r: 22, pts: 12, rind: '#ea580c', inner: '#fb923c', juice: '#f97316', seeds: '#fff7ed', weight: 28 },
      { id: 'peach', name: '白桃', r: 23, pts: 15, rind: '#f472b6', inner: '#fce7f3', juice: '#f9a8d4', seeds: '#9d174d', weight: 22 },
      { id: 'kiwi',  name: '奇异果', r: 21, pts: 15, rind: '#78350f', inner: '#84cc16', juice: '#65a30d', seeds: '#14532d', weight: 20 },
      { id: 'gold',  name: '黄金哈密瓜', r: 27, pts: 45, rind: '#d97706', inner: '#fde047', juice: '#facc15', seeds: '#fef9c3', weight: 10 },
      { id: 'ice',   name: '冰冻果', r: 23, pts: 20, rind: '#0284c7', inner: '#bae6fd', juice: '#38bdf8', seeds: '#f0f9ff', weight: 10 },
      { id: 'bomb',  name: '黑火药弹', r: 24, pts: -35, rind: '#1c1917', inner: '#ef4444', juice: '#292524', seeds: '#f97316', weight: 16 },
    ];

    function makePlayers() {
      return [
        {
          id: 1, name: 'P1 赤刃', color: '#dc2626', light: '#fca5a5', edge: '#991b1b',
          x: W * 0.28, y: H * 0.56, vx: 0, vy: 0, angle: -0.4,
          score: 0, combo: 0, comboTimer: 0, maxCombo: 0, goldCount: 0, slices: 0,
          dashCd: 0, dashTime: 0, stun: 0, freeze: 0, trail: [],
        },
        {
          id: 2, name: 'P2 翠刃', color: '#15803d', light: '#86efac', edge: '#14532d',
          x: W * 0.72, y: H * 0.56, vx: 0, vy: 0, angle: -2.7,
          score: 0, combo: 0, comboTimer: 0, maxCombo: 0, goldCount: 0, slices: 0,
          dashCd: 0, dashTime: 0, stun: 0, freeze: 0, trail: [],
        },
      ];
    }

    function addPopup(x, y, text, color, scale = 1) {
      popups.push({ x, y, vy: -52, text, color, life: 0.95, maxLife: 0.95, scale });
    }

    function emitParticles(x, y, color, count, speed = 220, size = 4) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
          r: size * (0.5 + Math.random() * 0.9), color, life: 0.35 + Math.random() * 0.45, maxLife: 0.8,
        });
      }
    }

    function pickFruitType() {
      const frenzy = timer <= 12;
      const weights = FRUIT_TYPES.map((t) => {
        if (frenzy && t.id === 'gold') return t.weight * 2.2;
        if (frenzy && t.id === 'bomb') return t.weight * 0.8;
        return t.weight;
      });
      const total = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      for (let i = 0; i < FRUIT_TYPES.length; i++) {
        r -= weights[i];
        if (r <= 0) return FRUIT_TYPES[i];
      }
      return FRUIT_TYPES[0];
    }

    function spawnWave() {
      const frenzy = timer <= 12;
      const count = frenzy ? 4 + Math.floor(Math.random() * 3) : 2 + Math.floor(Math.random() * 3);
      let bombCount = 0;
      const boardL = W * 0.14;
      const boardR = W * 0.86;
      const grav = clamp(H * 0.95, 440, 680);

      for (let i = 0; i < count; i++) {
        let type = pickFruitType();
        if (type.id === 'bomb') {
          if (bombCount >= 1 || timer > MATCH_TIME - 3) type = FRUIT_TYPES[Math.floor(Math.random() * 4)];
          else bombCount++;
        }
        const sx = lerp(boardL, boardR, (i + 0.3 + Math.random() * 0.4) / count);
        const sy = H + 34 + i * 16;
        const targetX = clamp(W * 0.5 + (Math.random() - 0.5) * W * 0.55, boardL, boardR);
        const peakY = lerp(H * 0.16, H * 0.36, Math.random());
        const vy = -Math.sqrt(2 * grav * Math.max(120, sy - peakY));
        const flightTime = (-2 * vy) / grav;
        const vx = clamp((targetX - sx) / Math.max(0.8, flightTime * 0.72), -240, 240);

        fruits.push({
          type, x: sx, y: sy, vx, vy, grav,
          r: type.r * clamp(Math.min(W, H) / 600, 0.84, 1.15),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 5.2,
          sliced: false, age: 0,
        });
      }
    }

    function triggerIaido(p) {
      if (state !== 'playing' || p.dashCd > 0 || p.stun > 0 || p.freeze > 0) return;
      let dx = 0;
      let dy = 0;
      if (p.id === 1) {
        if (keys.has('KeyA')) dx -= 1;
        if (keys.has('KeyD')) dx += 1;
        if (keys.has('KeyW')) dy -= 1;
        if (keys.has('KeyS')) dy += 1;
      } else {
        if (keys.has('ArrowLeft')) dx -= 1;
        if (keys.has('ArrowRight')) dx += 1;
        if (keys.has('ArrowUp')) dy -= 1;
        if (keys.has('ArrowDown')) dy += 1;
      }

      if (dx === 0 && dy === 0) {
        // Auto-aim toward nearest valuable fruit if stationary
        let best = null;
        let bestScore = -1e9;
        for (const f of fruits) {
          if (f.sliced || f.type.id === 'bomb') continue;
          const d = dist(p.x, p.y, f.x, f.y);
          const sc = f.type.pts * 8 - d;
          if (sc > bestScore) { bestScore = sc; best = f; }
        }
        if (best) {
          const ang = Math.atan2(best.y - p.y, best.x - p.x);
          dx = Math.cos(ang);
          dy = Math.sin(ang);
        } else {
          dx = Math.cos(p.angle);
          dy = Math.sin(p.angle);
        }
      } else {
        const m = Math.hypot(dx, dy);
        dx /= m; dy /= m;
      }

      const startX = p.x;
      const startY = p.y;
      const dashDist = clamp(Math.min(W, H) * 0.42, 190, 290);
      const endX = clamp(p.x + dx * dashDist, 36, W - 36);
      const endY = clamp(p.y + dy * dashDist, 68, H - 36);
      p.angle = Math.atan2(endY - startY, endX - startX);
      p.x = endX;
      p.y = endY;
      p.vx = dx * 320;
      p.vy = dy * 320;
      p.dashCd = 1.55;
      p.dashTime = 0.22;

      slashes.push({ x1: startX, y1: startY, x2: endX, y2: endY, color: p.color, light: p.light, life: 0.34, maxLife: 0.34, width: 18 });
      if (boardScars.length < 28) {
        boardScars.push({ x1: startX, y1: startY, x2: endX, y2: endY, alpha: 0.16 });
      }
      p.trail.push({ x: startX, y: startY, t: 0.32 }, { x: (startX + endX) * 0.5, y: (startY + endY) * 0.5, t: 0.32 }, { x: endX, y: endY, t: 0.32 });

      ctx.audio.playNoise(0.11, 0.3, 900, 5200);
      ctx.audio.playTone(p.id === 1 ? 680 : 760, 0.12, 'triangle', 0.25, 220);

      // Slice every fruit intersected by the Iaido line segment
      let hitCount = 0;
      for (const f of fruits) {
        if (f.sliced) continue;
        if (segCircleHit(startX, startY, endX, endY, f.x, f.y, f.r + 22)) {
          sliceFruit(p, f, p.angle, true);
          hitCount++;
        }
      }

      // Check blade clash with opponent
      const opp = players[p.id === 1 ? 1 : 0];
      if (segCircleHit(startX, startY, endX, endY, opp.x, opp.y, 34)) {
        const mx = (endX + opp.x) * 0.5;
        const my = (endY + opp.y) * 0.5;
        emitParticles(mx, my, '#fde047', 16, 260, 4);
        addPopup(mx, my - 18, '交锋!', '#d97706', 1.2);
        ctx.audio.sfx('bell');
        shake = Math.max(shake, 8);
      } else if (hitCount >= 2) {
        addPopup(endX, endY - 30, `居合 ${hitCount}连斩!`, p.color, 1.3);
        hitstop = 0.045;
      }
    }

    function segCircleHit(x1, y1, x2, y2, cx, cy, r) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1) return dist(x1, y1, cx, cy) <= r;
      const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / lenSq, 0, 1);
      return dist(x1 + t * dx, y1 + t * dy, cx, cy) <= r;
    }

    function sliceFruit(p, f, cutAngle, isIaido) {
      f.sliced = true;
      const t = f.type;
      if (t.id === 'bomb') {
        p.score = Math.max(0, p.score + t.pts);
        p.combo = 0;
        p.comboTimer = 0;
        p.stun = 0.85;
        shake = 16;
        hitstop = 0.07;
        emitParticles(f.x, f.y, '#1c1917', 22, 300, 6);
        emitParticles(f.x, f.y, '#f97316', 18, 250, 5);
        stains.push({ x: f.x, y: f.y, r: f.r * 2.1, color: '#1c1917', alpha: 0.25 });
        addPopup(f.x, f.y, '中雷! -35', '#dc2626', 1.35);
        ctx.audio.sfx('explosion');
        return;
      }

      p.slices++;
      p.combo = p.comboTimer > 0 ? p.combo + 1 : 1;
      p.comboTimer = 0.72;
      if (p.combo > p.maxCombo) p.maxCombo = p.combo;

      const iaidoMult = isIaido ? 1.5 : 1;
      const comboBonus = p.combo >= 2 ? (p.combo - 1) * 8 : 0;
      const gained = Math.round(t.pts * iaidoMult) + comboBonus;
      p.score += gained;

      // Split into 2 spinning halves
      const nx = -Math.sin(cutAngle);
      const ny = Math.cos(cutAngle);
      for (const side of [-1, 1]) {
        halves.push({
          type: t, x: f.x + nx * side * 6, y: f.y + ny * side * 6,
          vx: f.vx * 0.65 + nx * side * (95 + Math.random() * 55),
          vy: Math.min(f.vy * 0.5, -40) + ny * side * 70 - 30,
          grav: f.grav, r: f.r, rot: cutAngle, vrot: side * (4 + Math.random() * 3),
          side, life: 1.6,
        });
      }

      // Juice stain on hinoki board
      stains.push({ x: f.x, y: f.y, r: f.r * (1.1 + Math.random() * 0.6), color: t.juice, alpha: 0.24 });
      if (stains.length > 36) stains.shift();

      emitParticles(f.x, f.y, t.juice, t.id === 'gold' ? 24 : 13, t.id === 'gold' ? 280 : 210, t.id === 'gold' ? 5 : 4);
      slashes.push({
        x1: f.x - Math.cos(cutAngle) * (f.r + 20), y1: f.y - Math.sin(cutAngle) * (f.r + 20),
        x2: f.x + Math.cos(cutAngle) * (f.r + 20), y2: f.y + Math.sin(cutAngle) * (f.r + 20),
        color: p.color, light: p.light, life: 0.2, maxLife: 0.2, width: isIaido ? 10 : 6,
      });

      if (t.id === 'gold') {
        p.goldCount++;
        shake = Math.max(shake, 10);
        hitstop = 0.04;
        addPopup(f.x, f.y - 10, `黄金哈密瓜 +${gained}!`, '#d97706', 1.38);
        ctx.audio.sfx('win');
      } else if (t.id === 'ice') {
        const opp = players[p.id === 1 ? 1 : 0];
        opp.freeze = 2.6;
        emitParticles(opp.x, opp.y, '#bae6fd', 18, 190, 5);
        addPopup(f.x, f.y, `冰封对手! +${gained}`, '#0284c7', 1.25);
        addPopup(opp.x, opp.y - 26, '冰冻减速!', '#0284c7', 1.15);
        ctx.audio.playTone(1180, 0.28, 'sine', 0.28, 1760);
      } else {
        const label = p.combo >= 3 ? `${p.combo}连斩 +${gained}` : `+${gained}`;
        addPopup(f.x, f.y, label, p.color, p.combo >= 3 ? 1.18 : 0.96);
        ctx.audio.sfx('score', 'guzheng');
      }
      ctx.reportScore(Math.max(players[0].score, players[1].score));
    }

    function startGame() {
      state = 'playing';
      timer = MATCH_TIME;
      shake = 0;
      hitstop = 0;
      waveTimer = 0.45;
      frenzyBanner = 0;
      winnerText = '';
      players = makePlayers();
      fruits = [];
      halves = [];
      stains = [];
      particles = [];
      slashes = [];
      popups = [];
      boardScars = [];
      ctx.reportState('playing');
      ctx.setHudInfo('P1: WASD+F居合斩 ｜ P2: IJKL+O居合斩');
      ctx.audio.sfx('drum');
    }

    function finishMatch() {
      state = 'over';
      const [p1, p2] = players;
      if (p1.score > p2.score) winnerText = 'P1 赤刃 夺魁!';
      else if (p2.score > p1.score) winnerText = 'P2 翠刃 夺魁!';
      else winnerText = '双刀平分秋色!';
      ctx.reportScore(Math.max(p1.score, p2.score));
      ctx.reportState('won');
      ctx.setHudInfo(`${winnerText}  ${p1.score} : ${p2.score}`);
      ctx.audio.sfx('win');
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (state !== 'playing' && ['Space', 'Enter', 'KeyF'].includes(e.code)) {
          startGame();
          return;
        }
        if (state === 'playing') {
          if (e.code === 'KeyF') triggerIaido(players[0]);
          if (e.code === 'Enter') triggerIaido(players[1]);
        }
      }
      keys.add(e.code);
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onCanvasClick = () => {
      if (state !== 'playing') startGame();
    };
    canvas.addEventListener('click', onCanvasClick);
    ctx.addCleanup(() => canvas.removeEventListener('click', onCanvasClick));

    ctx.onResize(() => {
      const sz = screen.resize();
      W = sz.w; H = sz.h;
    });

    function update(dt) {
      time += dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 36);
      if (hitstop > 0) { hitstop = Math.max(0, hitstop - dt); return; }

      if (state === 'playing') {
        const prevTimer = timer;
        timer = Math.max(0, timer - dt);
        if (prevTimer > 12 && timer <= 12) {
          frenzyBanner = 2.4;
          ctx.audio.sfx('bell');
        }
        if (frenzyBanner > 0) frenzyBanner = Math.max(0, frenzyBanner - dt);
        if (timer <= 0) { finishMatch(); return; }

        waveTimer -= dt;
        if (waveTimer <= 0) {
          spawnWave();
          waveTimer = timer <= 12 ? 0.95 + Math.random() * 0.45 : 1.35 + Math.random() * 0.55;
        }

        const baseSpeed = clamp(Math.min(W, H) * 0.72, 340, 480);
        for (const p of players) {
          if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
          if (p.dashTime > 0) p.dashTime = Math.max(0, p.dashTime - dt);
          if (p.stun > 0) p.stun = Math.max(0, p.stun - dt);
          if (p.freeze > 0) p.freeze = Math.max(0, p.freeze - dt);
          if (p.comboTimer > 0) {
            p.comboTimer -= dt;
            if (p.comboTimer <= 0) p.combo = 0;
          }

          let ix = 0, iy = 0;
          if (p.id === 1) {
            if (keys.has('KeyA')) ix -= 1;
            if (keys.has('KeyD')) ix += 1;
            if (keys.has('KeyW')) iy -= 1;
            if (keys.has('KeyS')) iy += 1;
          } else {
            if (keys.has('ArrowLeft')) ix -= 1;
            if (keys.has('ArrowRight')) ix += 1;
            if (keys.has('ArrowUp')) iy -= 1;
            if (keys.has('ArrowDown')) iy += 1;
          }

          const mult = p.stun > 0 ? 0.15 : p.freeze > 0 ? 0.34 : 1;
          if (ix !== 0 || iy !== 0) {
            const m = Math.hypot(ix, iy);
            ix /= m; iy /= m;
            p.vx = lerp(p.vx, ix * baseSpeed * mult, clamp(dt * 18, 0, 1));
            p.vy = lerp(p.vy, iy * baseSpeed * mult, clamp(dt * 18, 0, 1));
          } else {
            p.vx *= Math.pow(0.002, dt);
            p.vy *= Math.pow(0.002, dt);
          }

          const ox = p.x;
          const oy = p.y;
          p.x = clamp(p.x + p.vx * dt, 26, W - 26);
          p.y = clamp(p.y + p.vy * dt, 62, H - 26);
          const spd = Math.hypot(p.x - ox, p.y - oy) / Math.max(0.001, dt);
          if (spd > 35) p.angle = Math.atan2(p.y - oy, p.x - ox);

          p.trail.push({ x: p.x, y: p.y, t: 0.22 });
          for (let i = p.trail.length - 1; i >= 0; i--) {
            p.trail[i].t -= dt;
            if (p.trail[i].t <= 0) p.trail.splice(i, 1);
          }

          // Contact slicing when moving
          if (p.stun <= 0 && spd > 55) {
            for (const f of fruits) {
              if (f.sliced) continue;
              if (segCircleHit(ox, oy, p.x, p.y, f.x, f.y, f.r + 12)) {
                sliceFruit(p, f, p.angle, false);
              }
            }
          }
        }
      }

      // Update fruits
      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        f.age += dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += f.grav * dt;
        f.rot += f.vrot * dt;
        if (f.x < 34 || f.x > W - 34) {
          f.vx *= -0.75;
          f.x = clamp(f.x, 34, W - 34);
        }
        if (f.sliced || (f.y > H + 85 && f.vy > 0)) fruits.splice(i, 1);
      }

      // Update sliced halves
      for (let i = halves.length - 1; i >= 0; i--) {
        const h = halves[i];
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.vy += h.grav * dt;
        h.rot += h.vrot * dt;
        h.life -= dt;
        if (h.life <= 0 || h.y > H + 90) halves.splice(i, 1);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 320 * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = slashes.length - 1; i >= 0; i--) {
        slashes[i].life -= dt;
        if (slashes[i].life <= 0) slashes.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pp = popups[i];
        pp.y += pp.vy * dt;
        pp.vy *= 0.94;
        pp.life -= dt;
        if (pp.life <= 0) popups.splice(i, 1);
      }
      for (let i = stains.length - 1; i >= 0; i--) {
        stains[i].alpha -= dt * 0.012;
        if (stains[i].alpha <= 0.01) stains.splice(i, 1);
      }
    }

    function drawBoard() {
      // Washi outer mat
      ctx.styles.drawInkPaper(g, W, H);
      const pad = 16;
      const top = 56;
      const bw = W - pad * 2;
      const bh = H - top - pad;

      // Hinoki cypress cutting board with bevel shadow
      g.save();
      g.shadowColor = 'rgba(68, 42, 18, 0.25)';
      g.shadowBlur = 16;
      g.shadowOffsetY = 6;
      g.fillStyle = '#e8d5b0';
      g.beginPath();
      g.roundRect(pad, top, bw, bh, 14);
      g.fill();
      g.restore();

      // Clip to board for hinoki wood grain, knife scars & juice stains
      g.save();
      g.beginPath();
      g.roundRect(pad, top, bw, bh, 14);
      g.clip();

      const woodGrad = g.createLinearGradient(0, top, 0, top + bh);
      woodGrad.addColorStop(0, '#f3e5c7');
      woodGrad.addColorStop(0.5, '#e8d5b0');
      woodGrad.addColorStop(1, '#dec69b');
      g.fillStyle = woodGrad;
      g.fillRect(pad, top, bw, bh);

      g.strokeStyle = 'rgba(133, 94, 48, 0.1)';
      g.lineWidth = 1.6;
      for (let y = top + 8; y < top + bh; y += 11) {
        g.beginPath();
        g.moveTo(pad, y);
        for (let x = pad; x <= pad + bw; x += 65) {
          g.lineTo(x, y + Math.sin(x * 0.014 + y * 0.09) * 2.6);
        }
        g.stroke();
      }

      // Traditional Japanese crest watermark in center
      g.save();
      g.translate(W * 0.5, top + bh * 0.5);
      g.strokeStyle = 'rgba(120, 82, 38, 0.09)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, Math.min(bw, bh) * 0.24, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(120, 82, 38, 0.07)';
      g.font = `700 ${Math.round(Math.min(bw, bh) * 0.16)}px serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('斬', 0, 2);
      g.restore();

      // Accumulated knife scars
      g.strokeStyle = 'rgba(110, 74, 34, 0.16)';
      g.lineWidth = 1.5;
      for (const s of boardScars) {
        g.beginPath();
        g.moveTo(s.x1, s.y1);
        g.lineTo(s.x2, s.y2);
        g.stroke();
      }

      // Watercolor juice stains
      for (const st of stains) {
        g.save();
        g.globalAlpha = st.alpha;
        g.fillStyle = st.color;
        g.beginPath();
        g.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.restore();

      // Board lacquer rim
      g.strokeStyle = '#b48a54';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(pad, top, bw, bh, 14);
      g.stroke();
    }

    function drawFruit(f) {
      const t = f.type;
      g.save();
      g.translate(f.x, f.y);
      g.rotate(f.rot);

      // Drop shadow on board
      g.fillStyle = 'rgba(45, 28, 12, 0.16)';
      g.beginPath();
      g.ellipse(5, 9, f.r * 0.95, f.r * 0.88, 0, 0, Math.PI * 2);
      g.fill();

      if (t.id === 'bomb') {
        // Edo cast-iron bomb + burning fuse
        g.fillStyle = '#1c1917';
        g.beginPath();
        g.arc(0, 0, f.r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#57534e';
        g.lineWidth = 2.5;
        g.stroke();
        g.fillStyle = '#44403c';
        g.beginPath();
        g.arc(-f.r * 0.3, -f.r * 0.3, f.r * 0.25, 0, Math.PI * 2);
        g.fill();
        // Danger kanji
        g.fillStyle = '#ef4444';
        g.font = `800 ${Math.round(f.r * 0.95)}px serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('危', 0, 1);
        // Sizzling fuse
        g.strokeStyle = '#d6d3d1';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(0, -f.r);
        g.quadraticCurveTo(10, -f.r - 12, 16, -f.r - 6);
        g.stroke();
        const sparkR = 5 + Math.sin(time * 36) * 2.5;
        g.fillStyle = '#facc15';
        g.beginPath();
        g.arc(16, -f.r - 6, sparkR, 0, Math.PI * 2);
        g.fill();
        g.restore();
        return;
      }

      if (t.id === 'gold') {
        g.save();
        g.globalAlpha = 0.32 + Math.sin(time * 10) * 0.14;
        g.fillStyle = '#fde047';
        g.beginPath();
        g.arc(0, 0, f.r * 1.38, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else if (t.id === 'ice') {
        g.save();
        g.globalAlpha = 0.28 + Math.sin(time * 8) * 0.12;
        g.fillStyle = '#7dd3fc';
        g.beginPath();
        g.arc(0, 0, f.r * 1.3, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Main fruit body
      g.fillStyle = t.rind;
      g.beginPath();
      g.arc(0, 0, f.r, 0, Math.PI * 2);
      g.fill();

      // Surface details by fruit kind
      if (t.id === 'melon') {
        g.strokeStyle = '#14532d';
        g.lineWidth = 3.5;
        for (let a = -0.7; a <= 0.7; a += 0.46) {
          g.beginPath();
          g.arc(a * f.r * 0.85, 0, f.r * 0.92, -1.1, 1.1);
          g.stroke();
        }
      } else if (t.id === 'gold') {
        // Golden Yubari melon net pattern + T-stem
        g.strokeStyle = '#fef08a';
        g.lineWidth = 1.6;
        for (let k = -1; k <= 1; k++) {
          g.beginPath();
          g.moveTo(-f.r * 0.8, k * f.r * 0.45);
          g.lineTo(f.r * 0.8, k * f.r * 0.45);
          g.moveTo(k * f.r * 0.45, -f.r * 0.8);
          g.lineTo(k * f.r * 0.45, f.r * 0.8);
          g.stroke();
        }
        g.strokeStyle = '#15803d';
        g.lineWidth = 3.5;
        g.beginPath();
        g.moveTo(0, -f.r); g.lineTo(0, -f.r - 8);
        g.moveTo(-8, -f.r - 8); g.lineTo(8, -f.r - 8);
        g.stroke();
      } else if (t.id === 'ice') {
        g.strokeStyle = '#f0f9ff';
        g.lineWidth = 2.2;
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI) / 3;
          g.beginPath();
          g.moveTo(Math.cos(ang) * -f.r * 0.62, Math.sin(ang) * -f.r * 0.62);
          g.lineTo(Math.cos(ang) * f.r * 0.62, Math.sin(ang) * f.r * 0.62);
          g.stroke();
        }
      } else {
        // Leaf on top
        g.fillStyle = '#15803d';
        g.beginPath();
        g.ellipse(5, -f.r - 2, 8, 4, -0.4, 0, Math.PI * 2);
        g.fill();
      }

      // Gloss highlight
      g.fillStyle = 'rgba(255,255,255,0.34)';
      g.beginPath();
      g.ellipse(-f.r * 0.32, -f.r * 0.34, f.r * 0.28, f.r * 0.16, -0.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawHalf(h) {
      g.save();
      g.globalAlpha = clamp(h.life * 1.4, 0, 1);
      g.translate(h.x, h.y);
      g.rotate(h.rot);
      const start = h.side > 0 ? 0 : Math.PI;
      const end = start + Math.PI;
      g.fillStyle = h.type.rind;
      g.beginPath();
      g.arc(0, 0, h.r, start, end);
      g.closePath();
      g.fill();
      g.fillStyle = h.type.inner;
      g.beginPath();
      g.arc(0, 0, h.r * 0.82, start, end);
      g.closePath();
      g.fill();
      // Seeds
      g.fillStyle = h.type.seeds;
      for (let i = 0; i < 3; i++) {
        const a = start + Math.PI * (0.25 + i * 0.25);
        g.beginPath();
        g.arc(Math.cos(a) * h.r * 0.44, Math.sin(a) * h.r * 0.44, 2.2, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    function drawKatana(p) {
      // Ink-steel ribbon trail
      if (p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          const a = p.trail[i - 1];
          const b = p.trail[i];
          const ratio = clamp(b.t / 0.22, 0, 1);
          g.strokeStyle = p.color;
          g.globalAlpha = ratio * 0.55;
          g.lineWidth = ratio * 14;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();

          g.strokeStyle = '#ffffff';
          g.globalAlpha = ratio * 0.85;
          g.lineWidth = ratio * 5;
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
        g.globalAlpha = 1;
      }

      g.save();
      g.translate(p.x, p.y);

      // Iaido cooldown ring
      const ready = p.dashCd <= 0;
      g.strokeStyle = ready ? p.color : 'rgba(120, 100, 80, 0.3)';
      g.lineWidth = ready ? 2.5 : 2;
      g.beginPath();
      const prog = ready ? 1 : 1 - p.dashCd / 1.55;
      g.arc(0, 0, 22, -Math.PI * 0.5, -Math.PI * 0.5 + prog * Math.PI * 2);
      g.stroke();

      // Rotate blade
      g.rotate(p.angle);
      // Curved steel katana blade
      g.fillStyle = '#f8fafc';
      g.strokeStyle = p.edge;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(-8, -3);
      g.quadraticCurveTo(10, -5, 26, 0);
      g.quadraticCurveTo(10, 3, -8, 3);
      g.closePath();
      g.fill();
      g.stroke();

      // Tsuba guard & wrapped tsuka hilt
      g.fillStyle = '#f59e0b';
      g.fillRect(-11, -7, 4, 14);
      g.fillStyle = p.color;
      g.fillRect(-23, -3.5, 12, 7);
      g.restore();

      // Freeze crystal overlay or stun stars
      if (p.freeze > 0) {
        g.save();
        g.translate(p.x, p.y);
        g.fillStyle = 'rgba(56, 189, 248, 0.35)';
        g.strokeStyle = '#0284c7';
        g.lineWidth = 2;
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + time * 1.5;
          const px = Math.cos(a) * 26;
          const py = Math.sin(a) * 26;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      } else if (p.stun > 0) {
        g.fillStyle = '#dc2626';
        g.font = '700 13px sans-serif';
        g.textAlign = 'center';
        g.fillText('眩晕!', p.x, p.y - 28);
      }

      // Crisp player tag
      g.fillStyle = p.color;
      g.font = '800 12px sans-serif';
      g.textAlign = 'center';
      g.fillText(p.id === 1 ? 'P1' : 'P2', p.x, p.y + 34);
    }

    function drawHUD() {
      const [p1, p2] = players.length ? players : makePlayers();
      // Top Japanese wooden header bar
      g.fillStyle = '#291c12';
      g.fillRect(0, 0, W, 50);
      g.fillStyle = '#b48a54';
      g.fillRect(0, 48, W, 2);

      // P1 score plaque
      g.fillStyle = '#dc2626';
      g.beginPath();
      g.roundRect(14, 8, 175, 34, 8);
      g.fill();
      g.fillStyle = '#fff7ed';
      g.font = '800 16px sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`P1 赤刃  ${p1.score}`, 26, 25);
      if (p1.combo >= 2) {
        g.fillStyle = '#fde047';
        g.font = '800 13px sans-serif';
        g.fillText(`${p1.combo}连!`, 148, 25);
      }

      // P2 score plaque
      g.fillStyle = '#15803d';
      g.beginPath();
      g.roundRect(W - 189, 8, 175, 34, 8);
      g.fill();
      g.fillStyle = '#f0fdf4';
      g.font = '800 16px sans-serif';
      g.textAlign = 'right';
      g.fillText(`${p2.score}  翠刃 P2`, W - 26, 25);
      if (p2.combo >= 2) {
        g.fillStyle = '#fde047';
        g.font = '800 13px sans-serif';
        g.textAlign = 'left';
        g.fillText(`${p2.combo}连!`, W - 180, 25);
      }

      // Center countdown medallion
      const urgent = timer <= 12;
      g.fillStyle = urgent ? '#dc2626' : '#efe4cc';
      g.beginPath();
      g.roundRect(W * 0.5 - 52, 6, 104, 38, 10);
      g.fill();
      g.fillStyle = urgent ? '#fef08a' : '#291c12';
      g.font = '900 20px monospace';
      g.textAlign = 'center';
      g.fillText(`${Math.ceil(timer)}s`, W * 0.5, 26);

      // Frenzy banner
      if (frenzyBanner > 0) {
        g.save();
        g.globalAlpha = clamp(frenzyBanner, 0, 1);
        g.fillStyle = 'rgba(220, 38, 38, 0.9)';
        g.beginPath();
        g.roundRect(W * 0.5 - 155, 68, 310, 42, 10);
        g.fill();
        g.fillStyle = '#fef08a';
        g.font = '900 20px serif';
        g.textAlign = 'center';
        g.fillText('疾风时刻 · 黄金哈密瓜暴增!', W * 0.5, 90);
        g.restore();
      }
    }

    function drawOverlay() {
      g.fillStyle = 'rgba(28, 20, 12, 0.62)';
      g.fillRect(0, 0, W, H);

      const cw = Math.min(460, W - 36);
      const ch = state === 'title' ? 290 : 300;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      g.fillStyle = '#efe4cc';
      g.beginPath();
      g.roundRect(cx, cy, cw, ch, 16);
      g.fill();
      g.strokeStyle = '#dc2626';
      g.lineWidth = 4;
      g.stroke();

      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (state === 'title') {
        g.fillStyle = '#291c12';
        g.font = '900 30px serif';
        g.fillText('双人名刀切水果', W * 0.5, cy + 48);
        g.fillStyle = '#dc2626';
        g.font = '700 14px sans-serif';
        g.fillText('2P KATANA FRUIT CLASH', W * 0.5, cy + 78);

        g.fillStyle = '#44403c';
        g.font = '600 14px sans-serif';
        g.fillText('黄金哈密瓜 +45 ｜ 冰冻果 冻住对手 ｜ 炸弹 -35', W * 0.5, cy + 116);

        g.fillStyle = '#dc2626';
        g.font = '700 15px sans-serif';
        g.fillText('P1 赤刃: W A S D 移刀 + F 居合斩', W * 0.5, cy + 156);
        g.fillStyle = '#15803d';
        g.fillText('P2 翠刃: I J K L 移刀 + O / 回车 居合斩', W * 0.5, cy + 186);

        g.fillStyle = '#dc2626';
        g.beginPath();
        g.roundRect(W * 0.5 - 115, cy + 220, 230, 44, 10);
        g.fill();
        g.fillStyle = '#fff7ed';
        g.font = '800 17px sans-serif';
        g.fillText('按 F / O / 空格 或点击开战', W * 0.5, cy + 243);
      } else {
        const [p1, p2] = players;
        g.fillStyle = '#291c12';
        g.font = '900 30px serif';
        g.fillText(winnerText, W * 0.5, cy + 48);

        g.fillStyle = '#dc2626';
        g.font = '800 20px sans-serif';
        g.fillText(`P1 赤刃: ${p1.score} 分  (最高${p1.maxCombo}连 · 金瓜${p1.goldCount})`, W * 0.5, cy + 112);
        g.fillStyle = '#15803d';
        g.fillText(`P2 翠刃: ${p2.score} 分  (最高${p2.maxCombo}连 · 金瓜${p2.goldCount})`, W * 0.5, cy + 154);

        g.fillStyle = '#15803d';
        g.beginPath();
        g.roundRect(W * 0.5 - 115, cy + 216, 230, 46, 10);
        g.fill();
        g.fillStyle = '#f0fdf4';
        g.font = '800 17px sans-serif';
        g.fillText('按 F / O / 空格 或点击再来一局', W * 0.5, cy + 240);
      }
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      drawBoard();
      for (const h of halves) drawHalf(h);
      for (const f of fruits) drawFruit(f);

      // Calligraphic slash arcs
      for (const s of slashes) {
        const a = clamp(s.life / s.maxLife, 0, 1);
        g.save();
        g.globalAlpha = a;
        g.lineCap = 'round';
        g.strokeStyle = s.color;
        g.lineWidth = s.width * a;
        g.beginPath();
        g.moveTo(s.x1, s.y1);
        g.lineTo(s.x2, s.y2);
        g.stroke();
        g.strokeStyle = '#ffffff';
        g.lineWidth = s.width * a * 0.42;
        g.stroke();
        g.restore();
      }

      // Juice & spark particles
      for (const pt of particles) {
        g.save();
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.fillStyle = pt.color;
        g.beginPath();
        g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      for (const p of players) drawKatana(p);

      // Floating score popups
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const pp of popups) {
        const a = clamp(pp.life / pp.maxLife, 0, 1);
        g.save();
        g.globalAlpha = a;
        g.font = `900 ${Math.round(17 * pp.scale)}px sans-serif`;
        g.strokeStyle = '#fffbeb';
        g.lineWidth = 4;
        g.strokeText(pp.text, pp.x, pp.y);
        g.fillStyle = pp.color;
        g.fillText(pp.text, pp.x, pp.y);
        g.restore();
      }

      g.restore();
      drawHUD();
      if (state !== 'playing') drawOverlay();
    }

    players = makePlayers();
    ctx.setHudInfo('P1: WASD+F居合斩 ｜ P2: IJKL+O居合斩');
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
