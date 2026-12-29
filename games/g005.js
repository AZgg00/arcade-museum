// g005 - 折纸飞燕 (Origami Swallow)
// Visual Style: 日式和纸折纸 (Japanese Washi Origami Paper Craft)
// Palette: ['#f7f3eb', '#e05a47', '#355c7d']

export default {
  id: 'g005',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#f7f3eb';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_SERIF = '"Songti SC", "Hiragino Mincho ProN", "Noto Serif SC", Georgia, serif';
    const FONT_UI = '"PingFang SC", "Hiragino Sans", sans-serif';

    // Procedural fibrous Washi paper texture (cached once)
    const washiTile = document.createElement('canvas');
    washiTile.width = 128;
    washiTile.height = 128;
    const wg = washiTile.getContext('2d');
    wg.fillStyle = '#f7f3eb';
    wg.fillRect(0, 0, 128, 128);
    wg.fillStyle = 'rgba(138, 120, 96, 0.045)';
    for (let i = 0; i < 650; i++) {
      wg.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5);
    }
    wg.strokeStyle = 'rgba(180, 162, 138, 0.14)';
    wg.lineWidth = 0.7;
    for (let i = 0; i < 36; i++) {
      const x = Math.random() * 128, y = Math.random() * 128;
      const a = Math.random() * Math.PI * 2;
      const len = 6 + Math.random() * 14;
      wg.beginPath();
      wg.moveTo(x, y);
      wg.quadraticCurveTo(x + Math.cos(a + 0.4) * len * 0.5, y + Math.sin(a + 0.4) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
      wg.stroke();
    }
    const washiPattern = g.createPattern(washiTile, 'repeat');

    // State
    let state = 'playing'; // 'playing' | 'gameover'
    let score = 0;
    let bestScore = ctx.getBestScore() || 0;
    let distance = 0;
    let toriiPassed = 0;
    let combo = 0;
    let elapsed = 0;
    let worldX = 0;
    let speed = 220;
    let shake = 0;
    let hintTimer = 6.5;
    let skimTimer = 0;

    let diving = false;
    let keyDive = false;
    let ptrDive = false;

    const bird = {
      x: W * 0.24, y: H * 0.44, vy: 0,
      pitch: 0, fold: 0, // fold: 0=spread gliding, 1=tucked diving
      energy: 0.4,       // stored dive momentum (0..1)
      wings: 3, maxWings: 3,
      invuln: 1.0,
      boost: 0,
      trail: [],
    };

    let toriis = [];
    let cranes = [];
    let thermals = [];
    let blossoms = [];
    let clouds = [];
    let particles = [];
    let popups = [];
    let nextToriiX = 0;
    let nextCraneX = 0;
    let nextThermalX = 0;

    function seaY() { return H - 44; }

    function addPopup(x, y, text, color = '#e05a47', size = 15) {
      popups.push({ x, y, text, color, size, life: 0.85, maxLife: 0.85 });
    }
    function addPaperScraps(x, y, color, count = 10, spd = 150) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.3 + Math.random() * 0.9);
        particles.push({
          x, y, vx: Math.cos(a) * s - speed * 0.2, vy: Math.sin(a) * s - 30,
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9,
          size: 4 + Math.random() * 5, color,
          life: 0.45 + Math.random() * 0.45, maxLife: 0.9,
        });
      }
    }

    function syncHud() {
      const m = Math.floor(distance);
      ctx.setHudInfo(`航程 ${m}m · 鸟居 ${toriiPassed} · 连击 x${Math.max(1, combo)} · 纸翼 ${bird.wings}/${bird.maxWings}`);
    }

    function seedClouds() {
      clouds = [];
      for (let i = 0; i < 8; i++) {
        clouds.push({
          x: Math.random() * (W + 240),
          y: 36 + Math.random() * (H * 0.42),
          s: 0.65 + Math.random() * 0.75,
          spd: 18 + Math.random() * 24,
        });
      }
    }

    function spawnTorii(x) {
      const gap = clamp(152 - Math.min(36, toriiPassed * 1.4), 114, 156);
      const minCy = 96 + gap * 0.5;
      const maxCy = seaY() - 56 - gap * 0.5;
      const cy = minCy + Math.random() * Math.max(20, maxCy - minCy);
      toriis.push({ x, cy, gap, w: 34, passed: false, hit: false });

      // Guide arc of sakura origami seals leading into/out of the Torii
      const arcDir = Math.random() < 0.5 ? -1 : 1;
      for (let k = -1; k <= 1; k++) {
        blossoms.push({
          x: x + k * 54,
          y: clamp(cy + (k === 0 ? 0 : arcDir * 28), 55, seaY() - 40),
          phase: Math.random() * 6.28,
          collected: false,
        });
      }
    }

    function spawnCraneFlock(x) {
      const golden = Math.random() < 0.17;
      if (golden) {
        cranes.push({
          x, y: 80 + Math.random() * (seaY() - 160),
          vx: -65, vy: 0, baseY: 0, phase: Math.random() * 6.28,
          golden: true, r: 16, hit: false,
        });
        cranes[cranes.length - 1].baseY = cranes[cranes.length - 1].y;
        return;
      }
      const count = 2 + Math.floor(Math.random() * Math.min(3, 1 + toriiPassed / 4));
      const baseY = 85 + Math.random() * (seaY() - 175);
      for (let i = 0; i < count; i++) {
        const yOff = (i - (count - 1) * 0.5) * 34;
        cranes.push({
          x: x + Math.abs(i - (count - 1) * 0.5) * 32,
          y: clamp(baseY + yOff, 54, seaY() - 54),
          baseY: clamp(baseY + yOff, 54, seaY() - 54),
          vx: -(62 + Math.random() * 38 + Math.min(60, toriiPassed * 2)),
          phase: Math.random() * 6.28 + i * 0.6,
          golden: false, r: 14, hit: false,
        });
      }
    }

    function spawnThermal(x) {
      thermals.push({
        x, y: 120 + Math.random() * (seaY() - 210),
        len: 170 + Math.random() * 80,
        h: 58,
        used: false,
        phase: Math.random() * 6.28,
      });
    }

    function resetGame() {
      state = 'playing';
      score = 0;
      distance = 0;
      toriiPassed = 0;
      combo = 0;
      elapsed = 0;
      worldX = 0;
      speed = 215;
      shake = 0;
      skimTimer = 0;
      keyDive = false;
      ptrDive = false;
      diving = false;
      Object.assign(bird, {
        x: W * 0.24, y: H * 0.42, vy: 0, pitch: 0, fold: 0,
        energy: 0.45, wings: 3, maxWings: 3, invuln: 1.0, boost: 0, trail: [],
      });
      toriis = []; cranes = []; thermals = []; blossoms = [];
      particles = []; popups = [];
      seedClouds();
      nextToriiX = W + 160;
      nextCraneX = W + 420;
      nextThermalX = W + 270;
      ctx.reportState('playing');
      ctx.reportScore(0);
      syncHud();
    }

    function hurtBird(reasonText) {
      if (bird.invuln > 0 || state !== 'playing') return;
      bird.wings -= 1;
      bird.invuln = 1.45;
      combo = 0;
      bird.energy *= 0.45;
      shake = 11;
      addPaperScraps(bird.x, bird.y, '#f7f3eb', 14, 170);
      addPaperScraps(bird.x, bird.y, '#e05a47', 6, 150);
      addPopup(bird.x + 18, bird.y - 18, reasonText, '#e05a47', 16);
      ctx.audio.sfx('hit', 'paper');
      syncHud();
      if (bird.wings <= 0) {
        state = 'gameover';
        bestScore = Math.max(bestScore, Math.floor(score));
        ctx.reportScore(Math.floor(score));
        ctx.reportState('gameover');
        ctx.audio.sfx('lose', 'paper');
      }
    }

    // Controls: hold Mouse / Touch / Space / ArrowDown to dive, release to climb
    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) || e.key === ' ') {
        e.preventDefault();
      }
      if (state === 'gameover' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR')) {
        resetGame();
        return;
      }
      if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (!keyDive && state === 'playing') ctx.audio.sfx('click', 'paper');
        keyDive = true;
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'KeyS') keyDive = false;
    }, 'keyup');

    const onDown = (e) => {
      e.preventDefault();
      if (state === 'gameover') { resetGame(); return; }
      ptrDive = true;
      ctx.audio.sfx('click', 'paper');
    };
    const onUp = () => { ptrDive = false; };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    });

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w; H = sz.h;
      bird.x = W * 0.24;
      bird.y = clamp(bird.y, 40, seaY() - 24);
    });

    function update(dt) {
      elapsed += dt;
      shake = Math.max(0, shake - dt * 28);
      hintTimer = Math.max(0, hintTimer - dt);

      // Drift origami clouds
      for (const c of clouds) {
        c.x -= (c.spd + speed * 0.14) * dt;
        if (c.x < -140) { c.x = W + 120; c.y = 32 + Math.random() * (H * 0.42); }
      }

      if (state !== 'playing') {
        updateParticles(dt);
        return;
      }

      diving = keyDive || ptrDive;
      bird.invuln = Math.max(0, bird.invuln - dt);
      bird.boost = Math.max(0, bird.boost - dt);
      bird.fold = lerp(bird.fold, diving ? 1 : 0, Math.min(1, dt * 11));

      // Aerodynamic dive-and-soar physics
      const baseCruise = 225 + Math.min(155, distance * 0.11);
      if (diving) {
        // Tuck wings: dive sharply, convert drop into kinetic energy
        bird.vy += 860 * dt;
        bird.vy = Math.min(bird.vy, 430);
        bird.energy = clamp(bird.energy + dt * 0.62, 0, 1);
      } else {
        // Spread wings: lift proportional to stored dive momentum + steady gentle climb
        const lift = 310 + bird.energy * 490 + (bird.boost > 0 ? 180 : 0);
        bird.vy -= lift * dt;
        bird.vy = Math.max(bird.vy, -340);
        bird.energy = clamp(bird.energy - dt * 0.34, 0.12, 1);
      }
      // Subtle aerodynamic damping when leveling
      bird.vy *= Math.exp(-1.15 * dt);
      bird.y += bird.vy * dt;

      // Horizontal speed driven by dive momentum & boost
      const targetSpd = baseCruise + bird.energy * 135 + (bird.boost > 0 ? 110 : 0);
      speed = lerp(speed, targetSpd, Math.min(1, dt * 4.5));
      bird.pitch = clamp(Math.atan2(bird.vy, speed * 1.15), -0.68, 0.78);

      // Ceiling gentle cushion
      if (bird.y < 28) {
        bird.y = 28;
        if (bird.vy < 0) bird.vy *= -0.25;
      }

      // Sea wave skimming / splash
      const sy = seaY();
      if (bird.y > sy - 26 && bird.y < sy - 4 && !diving) {
        skimTimer += dt;
        bird.energy = clamp(bird.energy + dt * 0.45, 0, 1);
        if (Math.random() < 0.45) {
          particles.push({
            x: bird.x - 10, y: sy - 4, vx: -speed * 0.45, vy: -45 - Math.random() * 55,
            rot: Math.random() * 6, vr: 5, size: 4, color: '#f7f3eb', life: 0.35, maxLife: 0.35,
          });
        }
        if (skimTimer > 0.75) {
          skimTimer = 0;
          score += 25;
          addPopup(bird.x, bird.y - 22, '掠水疾行 +25', '#355c7d', 13);
          ctx.audio.playTone(523, 0.08, 'triangle', 0.16);
        }
      } else {
        skimTimer = 0;
      }
      if (bird.y >= sy - 4) {
        bird.y = sy - 8;
        bird.vy = -270;
        addPaperScraps(bird.x, sy, '#355c7d', 10, 140);
        hurtBird('触水折翼');
      }

      // Advance world
      const dx = speed * dt;
      worldX += dx;
      distance += dx * 0.04;
      score += dx * 0.055;

      // Trail ribbon
      bird.trail.push({ x: bird.x - 14, y: bird.y, life: 0.45 });
      for (let i = bird.trail.length - 1; i >= 0; i--) {
        bird.trail[i].x -= dx;
        bird.trail[i].life -= dt;
        if (bird.trail[i].life <= 0) bird.trail.splice(i, 1);
      }

      // Spawn world features
      nextToriiX -= dx;
      if (nextToriiX <= W + 60) {
        spawnTorii(W + 90);
        nextToriiX = W + clamp(370 - toriiPassed * 4, 250, 380) + Math.random() * 90;
      }
      nextCraneX -= dx;
      if (nextCraneX <= W + 40) {
        spawnCraneFlock(W + 60);
        nextCraneX = W + clamp(320 - toriiPassed * 5, 190, 340) + Math.random() * 140;
      }
      nextThermalX -= dx;
      if (nextThermalX <= W + 40) {
        spawnThermal(W + 100);
        nextThermalX = W + 440 + Math.random() * 220;
      }

      // Thermals (wind currents)
      for (let i = thermals.length - 1; i >= 0; i--) {
        const t = thermals[i];
        t.x -= dx;
        t.phase += dt * 5;
        if (!t.used && bird.x > t.x && bird.x < t.x + t.len && Math.abs(bird.y - t.y) < t.h * 0.65) {
          t.used = true;
          bird.energy = 1;
          bird.boost = 1.5;
          bird.vy = Math.min(bird.vy, -120);
          score += 60;
          addPopup(bird.x + 12, bird.y - 20, '乘风御气 +60', '#355c7d', 15);
          ctx.audio.sfx('score', 'guzheng');
        }
        if (t.x + t.len < -40) thermals.splice(i, 1);
      }

      // Sakura seals
      for (let i = blossoms.length - 1; i >= 0; i--) {
        const b = blossoms[i];
        b.x -= dx;
        b.phase += dt * 3;
        if (!b.collected && dist(bird.x, bird.y, b.x, b.y) < 24) {
          b.collected = true;
          const pts = 20 + combo * 5;
          score += pts;
          addPaperScraps(b.x, b.y, '#e05a47', 6, 100);
          addPopup(b.x, b.y - 12, `+${pts}`, '#e05a47', 13);
          ctx.audio.playTone(659 + Math.min(400, combo * 35), 0.12, 'triangle', 0.16);
        }
        if (b.collected || b.x < -30) blossoms.splice(i, 1);
      }

      // Torii gates
      for (let i = toriis.length - 1; i >= 0; i--) {
        const t = toriis[i];
        t.x -= dx;
        const topEdge = t.cy - t.gap * 0.5;
        const botEdge = t.cy + t.gap * 0.5;
        if (!t.hit && Math.abs(bird.x - t.x) < t.w * 0.55) {
          if (bird.y - 10 < topEdge || bird.y + 10 > botEdge) {
            t.hit = true;
            hurtBird('撞上鸟居');
          }
        }
        if (!t.passed && bird.x > t.x + t.w * 0.5) {
          t.passed = true;
          if (!t.hit) {
            toriiPassed++;
            combo++;
            const bonus = 80 * Math.min(6, combo);
            score += bonus;
            bird.energy = clamp(bird.energy + 0.25, 0, 1);
            addPaperScraps(t.x, bird.y, '#e05a47', 8, 120);
            addPopup(bird.x + 12, bird.y - 24, `穿门 x${combo} +${bonus}`, '#e05a47', 16);
            ctx.audio.sfx('bell', 'ink');
          }
          syncHud();
        }
        if (t.x < -80) toriis.splice(i, 1);
      }

      // Origami cranes
      for (let i = cranes.length - 1; i >= 0; i--) {
        const c = cranes[i];
        c.x += (c.vx - speed * 0.68) * dt;
        c.phase += dt * 5.2;
        c.y = c.baseY + Math.sin(c.phase) * 16;
        if (!c.hit && dist(bird.x, bird.y, c.x, c.y) < c.r + 13) {
          c.hit = true;
          if (c.golden) {
            score += 200;
            bird.boost = 2.0;
            bird.energy = 1;
            if (bird.wings < bird.maxWings) {
              bird.wings++;
              addPopup(c.x, c.y - 20, '金鹤赐翼 +1', '#d4a03c', 17);
            } else {
              addPopup(c.x, c.y - 20, '金鹤祥瑞 +200', '#d4a03c', 17);
            }
            addPaperScraps(c.x, c.y, '#d4a03c', 16, 180);
            ctx.audio.sfx('score', 'guzheng');
            syncHud();
            cranes.splice(i, 1);
            continue;
          } else {
            hurtBird('纸鹤相撞');
            addPaperScraps(c.x, c.y, '#355c7d', 10, 140);
            cranes.splice(i, 1);
            continue;
          }
        }
        if (c.x < -60) cranes.splice(i, 1);
      }

      if (Math.floor(score) > bestScore) bestScore = Math.floor(score);
      ctx.reportScore(Math.floor(score));
      if (Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) syncHud();
      updateParticles(dt);
    }

    function updateParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.rot += p.vr * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 26 * dt;
        p.life -= dt;
        if (p.life <= 0) popups.splice(i, 1);
      }
    }

    function drawOrigamiCloud(x, y, s) {
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      // Drop shadow on washi sky
      g.fillStyle = 'rgba(53, 92, 125, 0.08)';
      g.beginPath();
      g.moveTo(-42, 14); g.lineTo(-16, -14); g.lineTo(14, -18); g.lineTo(48, 8); g.lineTo(24, 18); g.lineTo(-28, 18);
      g.closePath(); g.fill();
      // Left facet
      g.fillStyle = '#fdfbf7';
      g.beginPath();
      g.moveTo(-44, 10); g.lineTo(-18, -18); g.lineTo(8, 10);
      g.closePath(); g.fill();
      // Right shadow facet
      g.fillStyle = '#ece5d6';
      g.beginPath();
      g.moveTo(-18, -18); g.lineTo(14, -22); g.lineTo(44, 6); g.lineTo(8, 10);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(53, 92, 125, 0.16)';
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }

    function drawMountainLayer(parallax, baseH, amp, color, shadowColor, seed) {
      g.save();
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, H);
      const step = 76;
      const offset = (worldX * parallax) % step;
      for (let x = -step; x <= W + step; x += step) {
        const idx = Math.floor((x + worldX * parallax) / step);
        const h1 = Math.sin(idx * 1.7 + seed) * amp + Math.cos(idx * 0.63 + seed) * (amp * 0.55);
        g.lineTo(x - offset, baseH - Math.abs(h1));
      }
      g.lineTo(W, H);
      g.closePath();
      g.fill();
      // Folded crease rim highlight
      g.strokeStyle = shadowColor;
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();
    }

    function drawTorii(t) {
      const topY = t.cy - t.gap * 0.5;
      const botY = t.cy + t.gap * 0.5;
      const sy = seaY();
      g.save();
      // Subtle paper drop shadow
      g.fillStyle = 'rgba(53, 92, 125, 0.12)';
      g.fillRect(t.x - 10, 0, 26, topY);
      g.fillRect(t.x - 10, botY, 26, sy - botY);

      // Upper Torii lintel structure (hanging down to topY)
      g.fillStyle = '#e05a47';
      g.fillRect(t.x - 13, 0, 26, topY - 12);
      // Curved kasagi cap at opening edge
      g.fillStyle = '#c84635';
      g.beginPath();
      g.moveTo(t.x - 32, topY - 16);
      g.quadraticCurveTo(t.x, topY - 6, t.x + 32, topY - 16);
      g.lineTo(t.x + 28, topY - 2);
      g.quadraticCurveTo(t.x, topY + 6, t.x - 28, topY - 2);
      g.closePath();
      g.fill();
      // Black/indigo top accent bar (daiwa)
      g.fillStyle = '#355c7d';
      g.fillRect(t.x - 24, topY - 14, 48, 4);

      // White paper shide streamers fluttering under arch
      g.fillStyle = '#f7f3eb';
      for (const ox of [-14, 0, 14]) {
        const sway = Math.sin(elapsed * 5 + ox) * 3;
        g.beginPath();
        g.moveTo(t.x + ox, topY + 2);
        g.lineTo(t.x + ox + 4 + sway, topY + 9);
        g.lineTo(t.x + ox - 2 + sway, topY + 15);
        g.lineTo(t.x + ox + 3 + sway, topY + 21);
        g.lineTo(t.x + ox - 3 + sway, topY + 14);
        g.closePath();
        g.fill();
      }

      // Lower Torii pillars rising from sea to botY
      g.fillStyle = '#e05a47';
      g.fillRect(t.x - 14, botY + 10, 28, sy - botY);
      // Nuki crossbeam at bottom edge of gap
      g.fillStyle = '#c84635';
      g.fillRect(t.x - 26, botY, 52, 11);
      g.fillStyle = '#355c7d';
      g.fillRect(t.x - 16, botY + 11, 32, 4);
      // Folded crease line
      g.strokeStyle = 'rgba(247, 243, 235, 0.35)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(t.x, 0); g.lineTo(t.x, topY - 4);
      g.moveTo(t.x, botY + 12); g.lineTo(t.x, sy);
      g.stroke();
      g.restore();
    }

    function drawCrane(c) {
      const flap = Math.sin(c.phase * 1.4) * 10;
      g.save();
      g.translate(c.x, c.y);
      // Back wing
      g.fillStyle = c.golden ? '#b58225' : '#26435c';
      g.beginPath();
      g.moveTo(2, 0); g.lineTo(-10, -14 - flap * 0.7); g.lineTo(-16, 2);
      g.closePath(); g.fill();
      // Body + neck + tail
      g.fillStyle = c.golden ? '#f6d167' : '#355c7d';
      g.beginPath();
      g.moveTo(-20, -4); g.lineTo(-9, 3); g.lineTo(14, 1); g.lineTo(22, -10); g.lineTo(8, 6); g.lineTo(-12, 7);
      g.closePath(); g.fill();
      // Front folded wing
      g.fillStyle = c.golden ? '#fae596' : '#f7f3eb';
      g.beginPath();
      g.moveTo(-8, 2); g.lineTo(4, -15 + flap); g.lineTo(11, 3);
      g.closePath(); g.fill();
      g.strokeStyle = c.golden ? '#b58225' : '#355c7d';
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }

    function drawSwallow() {
      if (bird.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0) return;
      g.save();
      g.translate(bird.x, bird.y);
      g.rotate(bird.pitch);
      const wingSpan = lerp(21, 9, bird.fold);
      const wingSweep = lerp(-6, -15, bird.fold);
      const flutter = bird.fold < 0.4 ? Math.sin(elapsed * 14) * 3 : 0;

      // Soft paper drop shadow
      g.save();
      g.translate(3, 7);
      g.fillStyle = 'rgba(53, 92, 125, 0.14)';
      g.beginPath();
      g.moveTo(22, 0); g.lineTo(wingSweep, -wingSpan); g.lineTo(-18, -5); g.lineTo(-10, 0); g.lineTo(-18, 6); g.lineTo(wingSweep, wingSpan * 0.7);
      g.closePath(); g.fill();
      g.restore();

      // Far wing (shaded washi)
      g.fillStyle = '#e5dccb';
      g.beginPath();
      g.moveTo(20, 0);
      g.lineTo(wingSweep, -wingSpan + flutter);
      g.lineTo(-8, -2);
      g.closePath();
      g.fill();

      // Forked swallow tail (vermilion tip)
      g.fillStyle = '#e05a47';
      g.beginPath();
      g.moveTo(-6, 0); g.lineTo(-22, -7); g.lineTo(-12, 0); g.lineTo(-22, 8);
      g.closePath();
      g.fill();

      // Main folded body (crisp white washi)
      g.fillStyle = '#fffdf8';
      g.beginPath();
      g.moveTo(24, 0); g.lineTo(-12, -5); g.lineTo(-7, 0); g.lineTo(-12, 6);
      g.closePath();
      g.fill();

      // Near wing (bright cream with vermilion leading fold)
      g.fillStyle = '#f7f3eb';
      g.beginPath();
      g.moveTo(22, 0);
      g.lineTo(wingSweep + 2, wingSpan * 0.85 - flutter);
      g.lineTo(-8, 2);
      g.closePath();
      g.fill();

      // Crisp origami crease lines
      g.strokeStyle = '#355c7d';
      g.lineWidth = 1.25;
      g.beginPath();
      g.moveTo(24, 0); g.lineTo(-12, 0);
      g.moveTo(22, 0); g.lineTo(wingSweep + 2, wingSpan * 0.85 - flutter); g.lineTo(-8, 2);
      g.stroke();

      // Vermilion wing trim when diving fast
      g.strokeStyle = '#e05a47';
      g.lineWidth = bird.fold > 0.5 ? 2.4 : 1.5;
      g.beginPath();
      g.moveTo(24, 0);
      g.lineTo(wingSweep, -wingSpan + flutter);
      g.stroke();
      g.restore();
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // Washi paper background
      g.fillStyle = washiPattern || '#f7f3eb';
      g.fillRect(0, 0, W, H);

      // Subtle warm sky wash gradient
      const wash = g.createLinearGradient(0, 0, 0, H);
      wash.addColorStop(0, 'rgba(224, 90, 71, 0.06)');
      wash.addColorStop(0.55, 'rgba(247, 243, 235, 0)');
      wash.addColorStop(1, 'rgba(53, 92, 125, 0.1)');
      g.fillStyle = wash;
      g.fillRect(0, 0, W, H);

      // Vermilion folded sun disc
      const sunX = W * 0.74, sunY = H * 0.25, sunR = Math.min(W, H) * 0.12;
      g.fillStyle = 'rgba(224, 90, 71, 0.82)';
      g.beginPath();
      g.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(247, 243, 235, 0.35)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(sunX - sunR, sunY); g.lineTo(sunX + sunR, sunY);
      g.stroke();

      // Parallax torn-paper mountains
      drawMountainLayer(0.08, H * 0.76, 68, 'rgba(53, 92, 125, 0.16)', 'rgba(53, 92, 125, 0.22)', 1.2);
      drawMountainLayer(0.18, H * 0.83, 52, 'rgba(53, 92, 125, 0.26)', 'rgba(247, 243, 235, 0.45)', 3.7);

      // Origami clouds
      for (const c of clouds) drawOrigamiCloud(c.x, c.y, c.s);

      // Thermal wind ribbons
      for (const t of thermals) {
        g.save();
        g.strokeStyle = t.used ? 'rgba(53, 92, 125, 0.14)' : 'rgba(53, 92, 125, 0.42)';
        g.lineWidth = 2.2;
        g.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          g.beginPath();
          for (let sx = 0; sx <= t.len; sx += 16) {
            const wy = t.y + k * 14 + Math.sin(sx * 0.045 - t.phase + k) * 7;
            if (sx === 0) g.moveTo(t.x + sx, wy); else g.lineTo(t.x + sx, wy);
          }
          g.stroke();
        }
        g.restore();
      }

      // Torii gates
      for (const t of toriis) drawTorii(t);

      // Sakura origami seals
      for (const b of blossoms) {
        g.save();
        g.translate(b.x, b.y + Math.sin(b.phase) * 5);
        g.rotate(b.phase * 0.6);
        g.fillStyle = '#e05a47';
        for (let p = 0; p < 5; p++) {
          g.rotate((Math.PI * 2) / 5);
          g.beginPath();
          g.moveTo(0, 0); g.lineTo(-4, -9); g.lineTo(0, -12); g.lineTo(4, -9);
          g.closePath(); g.fill();
        }
        g.fillStyle = '#f7f3eb';
        g.beginPath(); g.arc(0, 0, 2.5, 0, Math.PI * 2); g.fill();
        g.restore();
      }

      // Origami cranes
      for (const c of cranes) drawCrane(c);

      // Swallow wind ribbon trail
      if (bird.trail.length > 1) {
        g.save();
        g.beginPath();
        for (let i = 0; i < bird.trail.length; i++) {
          const pt = bird.trail[i];
          if (i === 0) g.moveTo(pt.x, pt.y); else g.lineTo(pt.x, pt.y);
        }
        g.strokeStyle = bird.boost > 0 ? 'rgba(224, 90, 71, 0.55)' : 'rgba(53, 92, 125, 0.35)';
        g.lineWidth = bird.boost > 0 ? 3.5 : 2;
        g.stroke();
        g.restore();
      }

      drawSwallow();

      // Folded indigo paper sea waves at bottom
      const sy = seaY();
      for (let layer = 0; layer < 2; layer++) {
        g.fillStyle = layer === 0 ? '#497396' : '#355c7d';
        g.beginPath();
        g.moveTo(0, H);
        const wStep = 42;
        const off = (worldX * (0.45 + layer * 0.35)) % wStep;
        for (let x = -wStep; x <= W + wStep; x += wStep) {
          const wy = sy + layer * 14 + Math.sin(elapsed * 3 + x * 0.04) * 3;
          g.lineTo(x - off, wy);
          g.lineTo(x - off + wStep * 0.5, wy - 8);
        }
        g.lineTo(W, H);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(247, 243, 235, 0.35)';
        g.lineWidth = 1.2;
        g.stroke();
      }

      // Paper scraps
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        g.beginPath();
        g.moveTo(0, -p.size); g.lineTo(p.size * 0.8, p.size * 0.7); g.lineTo(-p.size * 0.7, p.size * 0.5);
        g.closePath(); g.fill();
        g.restore();
      }

      // Floating popups
      g.textAlign = 'center';
      for (const p of popups) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.font = `700 ${p.size}px ${FONT_SERIF}`;
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
      }
      g.globalAlpha = 1;

      // Hanko-seal style HUD top-left
      g.save();
      g.fillStyle = '#e05a47';
      g.fillRect(18, 16, 26, 26);
      g.strokeStyle = '#f7f3eb';
      g.lineWidth = 1.2;
      g.strokeRect(20, 18, 22, 22);
      g.fillStyle = '#f7f3eb';
      g.textAlign = 'center';
      g.font = `700 14px ${FONT_SERIF}`;
      g.fillText('燕', 31, 34);

      g.textAlign = 'left';
      g.fillStyle = '#355c7d';
      g.font = `700 22px ${FONT_SERIF}`;
      g.fillText(`${Math.floor(score)}`, 54, 36);

      // Momentum gauge bar
      g.fillStyle = 'rgba(53, 92, 125, 0.16)';
      g.fillRect(18, 50, 108, 7);
      g.fillStyle = diving ? '#e05a47' : '#355c7d';
      g.fillRect(18, 50, 108 * bird.energy, 7);
      g.font = `600 11px ${FONT_UI}`;
      g.fillStyle = '#355c7d';
      g.fillText(diving ? '俯冲蓄势' : '展翼滑翔', 132, 57);
      g.restore();

      // Wing durability icons top-right
      for (let i = 0; i < bird.maxWings; i++) {
        const wx = W - 26 - i * 26;
        g.save();
        g.translate(wx, 28);
        g.fillStyle = i < bird.wings ? '#e05a47' : 'rgba(53, 92, 125, 0.2)';
        g.beginPath();
        g.moveTo(10, 0); g.lineTo(-8, -8); g.lineTo(-4, 0); g.lineTo(-8, 8);
        g.closePath(); g.fill();
        g.restore();
      }

      if (hintTimer > 0 && state === 'playing') {
        g.globalAlpha = clamp(hintTimer / 1.5, 0, 0.88);
        g.textAlign = 'center';
        g.font = `600 13px ${FONT_SERIF}`;
        g.fillStyle = '#f7f3eb';
        g.fillText('按住 鼠标 / 空格 折翼俯冲蓄势 · 松开展翼爬升 · 穿越朱红鸟居与气流带', W * 0.5, H - 14);
        g.globalAlpha = 1;
      }

      // Game Over Washi Scroll card
      if (state === 'gameover') {
        g.fillStyle = 'rgba(53, 92, 125, 0.38)';
        g.fillRect(0, 0, W, H);
        const bw = Math.min(340, W - 40), bh = 192;
        const bx = (W - bw) * 0.5, by = (H - bh) * 0.5;
        g.fillStyle = '#f7f3eb';
        g.strokeStyle = '#355c7d';
        g.lineWidth = 2.5;
        g.fillRect(bx, by, bw, bh);
        g.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);

        g.textAlign = 'center';
        g.font = `700 25px ${FONT_SERIF}`;
        g.fillStyle = '#e05a47';
        g.fillText('纸翼归风', W * 0.5, by + 48);
        g.font = `700 19px ${FONT_SERIF}`;
        g.fillStyle = '#355c7d';
        g.fillText(`本次得分：${Math.floor(score)}`, W * 0.5, by + 84);
        g.font = `500 14px ${FONT_UI}`;
        g.fillStyle = '#5a6b7c';
        g.fillText(`最高纪录 ${bestScore} · 飞越 ${Math.floor(distance)}m · 穿越 ${toriiPassed} 座鸟居`, W * 0.5, by + 116);
        g.fillStyle = '#e05a47';
        g.font = `600 14px ${FONT_SERIF}`;
        g.fillText('点击画面或按 空格 / R 再度启程', W * 0.5, by + 158);
      }

      g.restore();
    }

    resetGame();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart: resetGame,
      destroy() {},
    };
  },
};
