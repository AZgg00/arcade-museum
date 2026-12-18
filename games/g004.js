// g004 - 霓虹双摇杆蜂群 (Neon Swarm Arena)
// Visual Style: 赛博霓虹网格 (Cyber Neon Grid)
// Palette: ['#0c0620', '#ff2a85', '#00f5ff']

export default {
  id: 'g004',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#0c0620';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_UI = '"PingFang SC", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif';
    const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, monospace';

    // Reactive cyber grid (warps on explosions & dashes)
    const GRID_STEP = 44;
    let cols = 0, rows = 0, gridPts = [];
    function initGrid() {
      cols = Math.ceil(W / GRID_STEP) + 2;
      rows = Math.ceil(H / GRID_STEP) + 2;
      gridPts = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ox = (c - 0.5) * GRID_STEP;
          const oy = (r - 0.5) * GRID_STEP;
          gridPts.push({ ox, oy, x: ox, y: oy, vx: 0, vy: 0 });
        }
      }
    }
    function impulseGrid(ix, iy, radius, strength) {
      const r2 = radius * radius;
      for (let i = 0; i < gridPts.length; i++) {
        const p = gridPts[i];
        const dx = p.x - ix, dy = p.y - iy;
        const d2 = dx * dx + dy * dy;
        if (d2 < r2 && d2 > 1) {
          const d = Math.sqrt(d2);
          const f = (1 - d / radius) * strength;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      }
    }
    initGrid();

    // State
    let state = 'playing'; // 'playing' | 'gameover'
    let score = 0;
    let bestScore = ctx.getBestScore() || 0;
    let mult = 1;
    let multXp = 0;
    let multDecay = 0;
    let wave = 1;
    let waveKills = 0;
    let waveQuota = 10;
    let waveBanner = 2.0;
    let spawnTimer = 0.6;
    let elapsed = 0;
    let shake = 0;
    let empFlash = 0;
    let hintTimer = 6.5;
    let bossActive = false;

    const player = {
      x: W * 0.5, y: H * 0.5, vx: 0, vy: 0, angle: 0,
      hp: 3, maxHp: 3, invuln: 1.0,
      dashCd: 0, dashTime: 0, dashDx: 1, dashDy: 0,
      fireCd: 0, ghosts: [],
    };

    const keys = Object.create(null);
    const pointer = { x: W * 0.65, y: H * 0.5, down: false, active: false };

    let bullets = [];
    let eBullets = [];
    let enemies = [];
    let geoms = [];
    let particles = [];
    let rings = [];
    let popups = [];

    function addRing(x, y, maxR, color, lw = 2.5) {
      rings.push({ x, y, r: 6, maxR, color, lw, life: 0.35, maxLife: 0.35 });
    }
    function addBurst(x, y, color, count = 14, spd = 220) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.35 + Math.random() * 0.9);
        particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          size: 2 + Math.random() * 3.5, color,
          life: 0.25 + Math.random() * 0.35, maxLife: 0.6,
        });
      }
    }
    function addPopup(x, y, text, color = '#00f5ff', size = 14) {
      popups.push({ x, y, text, color, size, life: 0.75, maxLife: 0.75 });
    }

    function syncHud() {
      const wep = mult >= 9 ? '过载束' : mult >= 6 ? '三向刃' : mult >= 3 ? '双联炮' : '脉冲枪';
      ctx.setHudInfo(`波次 ${wave} · 倍率 x${mult} · 护盾 ${player.hp}/${player.maxHp} · ${wep}`);
    }

    function resetGame() {
      state = 'playing';
      score = 0;
      mult = 1;
      multXp = 0;
      multDecay = 0;
      wave = 1;
      waveKills = 0;
      waveQuota = 10;
      waveBanner = 1.8;
      spawnTimer = 0.55;
      elapsed = 0;
      shake = 0;
      empFlash = 0;
      bossActive = false;
      Object.assign(player, {
        x: W * 0.5, y: H * 0.5, vx: 0, vy: 0, angle: 0,
        hp: 3, maxHp: 3, invuln: 1.2, dashCd: 0, dashTime: 0, fireCd: 0, ghosts: [],
      });
      bullets = []; eBullets = []; enemies = []; geoms = [];
      particles = []; rings = []; popups = [];
      initGrid();
      ctx.reportState('playing');
      ctx.reportScore(0);
      syncHud();
    }

    function spawnEnemy(forceType = null, sx = null, sy = null) {
      let x = sx, y = sy;
      if (x === null || y === null) {
        const pad = 28;
        const side = Math.floor(Math.random() * 4);
        if (side === 0) { x = Math.random() * W; y = -pad; }
        else if (side === 1) { x = W + pad; y = Math.random() * H; }
        else if (side === 2) { x = Math.random() * W; y = H + pad; }
        else { x = -pad; y = Math.random() * H; }
      }
      const r = Math.random();
      let type = forceType;
      if (!type) {
        if (wave >= 3 && r < 0.16) type = 'weaver';
        else if (wave >= 2 && r < 0.36) type = 'sniper';
        else if (wave >= 2 && r < 0.56) type = 'hex';
        else type = 'chaser';
      }
      const scaleHp = 1 + (wave - 1) * 0.12;
      const cfg = {
        chaser: { hp: 18 * scaleHp, r: 12, spd: 130 + wave * 8, color: '#ff2a85', pts: 50, geoms: 1 },
        mini:   { hp: 10 * scaleHp, r: 8,  spd: 195 + wave * 8, color: '#e879f9', pts: 35, geoms: 1 },
        hex:    { hp: 52 * scaleHp, r: 19, spd: 82 + wave * 5,  color: '#c026d3', pts: 120, geoms: 3 },
        sniper: { hp: 30 * scaleHp, r: 14, spd: 98 + wave * 5,  color: '#ffe66d', pts: 100, geoms: 2 },
        weaver: { hp: 65 * scaleHp, r: 17, spd: 72 + wave * 4,  color: '#38bdf8', pts: 150, geoms: 3 },
        boss:   { hp: (260 + wave * 65), r: 34, spd: 62, color: '#ff2a85', pts: 800, geoms: 12 },
      }[type];
      enemies.push({
        type, x, y, vx: 0, vy: 0, angle: Math.random() * Math.PI * 2,
        hp: cfg.hp, maxHp: cfg.hp, r: cfg.r, spd: cfg.spd,
        color: cfg.color, pts: cfg.pts, geoms: cfg.geoms,
        shootCd: 1.4 + Math.random() * 1.2, hitFlash: 0, phase: Math.random() * 6.28,
      });
    }

    function triggerDash() {
      if (state !== 'playing' || player.dashCd > 0) return;
      let dx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      let dy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      if (dx === 0 && dy === 0) {
        dx = Math.cos(player.angle);
        dy = Math.sin(player.angle);
      } else {
        const m = Math.hypot(dx, dy);
        dx /= m; dy /= m;
      }
      player.dashDx = dx; player.dashDy = dy;
      player.dashTime = 0.16;
      player.dashCd = 1.15;
      player.invuln = Math.max(player.invuln, 0.28);
      impulseGrid(player.x, player.y, 130, 320);
      addRing(player.x, player.y, 68, '#00f5ff', 3);
      addBurst(player.x, player.y, '#00f5ff', 14, 240);
      ctx.audio.sfx('jump', 'retro');
    }

    function fireWeapon() {
      const a = player.angle;
      const spd = 640;
      const mx = player.x + Math.cos(a) * 16;
      const my = player.y + Math.sin(a) * 16;
      const mk = (ang, dmg, color, r = 3.5, homing = false) => {
        bullets.push({
          x: mx, y: my, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          dmg, color, r, life: 1.1, homing,
        });
      };
      if (mult >= 9) {
        mk(a, 18, '#00f5ff', 4.5);
        mk(a - 0.14, 14, '#ffe66d', 3.5);
        mk(a + 0.14, 14, '#ffe66d', 3.5);
        if (Math.random() < 0.45) mk(a + (Math.random() - 0.5) * 0.7, 13, '#ff2a85', 3.2, true);
        player.fireCd = 0.095;
      } else if (mult >= 6) {
        mk(a, 16, '#00f5ff', 4);
        mk(a - 0.13, 13, '#00f5ff', 3.2);
        mk(a + 0.13, 13, '#00f5ff', 3.2);
        player.fireCd = 0.11;
      } else if (mult >= 3) {
        const px = -Math.sin(a) * 5, py = Math.cos(a) * 5;
        bullets.push({ x: mx + px, y: my + py, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg: 14, color: '#00f5ff', r: 3.4, life: 1.0, homing: false });
        bullets.push({ x: mx - px, y: my - py, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg: 14, color: '#00f5ff', r: 3.4, life: 1.0, homing: false });
        player.fireCd = 0.115;
      } else {
        mk(a, 15, '#00f5ff', 3.6);
        player.fireCd = 0.125;
      }
      ctx.audio.playTone(760 + mult * 30, 0.055, 'sawtooth', 0.09, 260);
    }

    function damagePlayer() {
      if (player.invuln > 0 || state !== 'playing') return;
      player.hp -= 1;
      player.invuln = 1.6;
      mult = Math.max(1, Math.floor(mult * 0.5));
      multXp = 0;
      shake = 14;
      empFlash = 0.45;
      impulseGrid(player.x, player.y, 260, 560);
      addRing(player.x, player.y, 230, '#ff2a85', 4);
      addBurst(player.x, player.y, '#ff2a85', 28, 320);
      ctx.audio.sfx('explosion', 'retro');

      // Defensive EMP clears close bullets & pushes enemies back
      eBullets = eBullets.filter((b) => dist(b.x, b.y, player.x, player.y) > 220);
      for (const e of enemies) {
        const d = dist(e.x, e.y, player.x, player.y);
        if (d < 220 && d > 1) {
          e.vx += ((e.x - player.x) / d) * 340;
          e.vy += ((e.y - player.y) / d) * 340;
        }
      }
      syncHud();
      if (player.hp <= 0) {
        state = 'gameover';
        bestScore = Math.max(bestScore, score);
        ctx.reportScore(score);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose', 'retro');
      }
    }

    function killEnemy(e) {
      const gained = Math.round(e.pts * mult);
      score += gained;
      if (score > bestScore) bestScore = score;
      ctx.reportScore(score);
      waveKills++;
      shake = Math.max(shake, e.type === 'boss' ? 16 : 5);
      impulseGrid(e.x, e.y, e.type === 'boss' ? 240 : 110, e.type === 'boss' ? 520 : 210);
      addRing(e.x, e.y, e.r * 3.1, e.color, e.type === 'boss' ? 4 : 2);
      addBurst(e.x, e.y, e.color, e.type === 'boss' ? 42 : 16, e.type === 'boss' ? 340 : 210);
      addPopup(e.x, e.y - 8, `+${gained}`, e.type === 'boss' ? '#ffe66d' : '#00f5ff', e.type === 'boss' ? 20 : 13);
      ctx.audio.sfx(e.type === 'boss' ? 'explosion' : 'hit', 'retro');

      for (let i = 0; i < e.geoms; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 50 + Math.random() * 90;
        geoms.push({
          x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: 8.5, shield: e.type === 'boss' && i === 0,
        });
      }
      if (e.type === 'hex') {
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + Math.random();
          spawnEnemy('mini', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14);
        }
      }
      if (e.type === 'boss') {
        bossActive = false;
        addPopup(e.x, e.y - 32, '首领击破!', '#ffe66d', 22);
      }
    }

    // Input handlers
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) || e.key === ' ') {
        e.preventDefault();
      }
      keys[e.code] = true;
      if (state === 'gameover' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR')) {
        resetGame();
        return;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerDash();
    }, 'keydown');

    ctx.onKey((e) => { keys[e.code] = false; }, 'keyup');

    function updatePointer(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    }
    const onDown = (e) => {
      updatePointer(e);
      if (state === 'gameover') { resetGame(); return; }
      if (e.button === 2) { triggerDash(); return; }
      pointer.down = true;
    };
    const onMove = (e) => updatePointer(e);
    const onUp = () => { pointer.down = false; };
    const onCtxMenu = (e) => e.preventDefault();

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    canvas.addEventListener('contextmenu', onCtxMenu);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('contextmenu', onCtxMenu);
    });

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w; H = sz.h;
      player.x = clamp(player.x, 20, W - 20);
      player.y = clamp(player.y, 20, H - 20);
      initGrid();
    });

    function update(dt) {
      elapsed += dt;
      shake = Math.max(0, shake - dt * 32);
      empFlash = Math.max(0, empFlash - dt);
      hintTimer = Math.max(0, hintTimer - dt);
      waveBanner = Math.max(0, waveBanner - dt);

      // Update reactive grid springs
      for (let i = 0; i < gridPts.length; i++) {
        const p = gridPts[i];
        p.vx += (p.ox - p.x) * 28 * dt;
        p.vy += (p.oy - p.y) * 28 * dt;
        const damp = Math.exp(-6.5 * dt);
        p.vx *= damp; p.vy *= damp;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }

      if (state !== 'playing') {
        updateParticles(dt);
        return;
      }

      // Multiplier decay
      if (mult > 1) {
        multDecay -= dt;
        if (multDecay <= 0) {
          mult = Math.max(1, mult - 1);
          multDecay = mult > 1 ? 3.5 : 0;
          syncHud();
        }
      }

      // Wave progression
      if (waveKills >= waveQuota && !bossActive) {
        wave++;
        waveKills = 0;
        waveQuota = 10 + wave * 4;
        waveBanner = 2.0;
        ctx.audio.sfx('score', 'retro');
        addPopup(W * 0.5, H * 0.36, `第 ${wave} 波来袭`, '#ffe66d', 24);
        if (wave % 4 === 0) {
          bossActive = true;
          spawnEnemy('boss', W * 0.5, -36);
        }
        syncHud();
      }

      // Enemy spawner
      spawnTimer -= dt;
      const cap = Math.min(28, 8 + wave * 2);
      if (spawnTimer <= 0 && enemies.length < cap) {
        const pack = Math.min(3, 1 + Math.floor(wave / 3));
        for (let k = 0; k < pack; k++) spawnEnemy();
        spawnTimer = Math.max(0.42, 1.35 - wave * 0.08);
      }

      // Player movement & dash
      player.invuln = Math.max(0, player.invuln - dt);
      player.dashCd = Math.max(0, player.dashCd - dt);
      player.fireCd = Math.max(0, player.fireCd - dt);

      let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      let iy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      if (ix && iy) { ix *= 0.7071; iy *= 0.7071; }

      if (player.dashTime > 0) {
        player.dashTime -= dt;
        player.vx = player.dashDx * 690;
        player.vy = player.dashDy * 690;
        player.ghosts.push({ x: player.x, y: player.y, angle: player.angle, life: 0.22 });
      } else {
        const maxSpd = 265;
        player.vx = lerp(player.vx, ix * maxSpd, Math.min(1, dt * 13));
        player.vy = lerp(player.vy, iy * maxSpd, Math.min(1, dt * 13));
      }
      player.x = clamp(player.x + player.vx * dt, 18, W - 18);
      player.y = clamp(player.y + player.vy * dt, 18, H - 18);

      if (pointer.active) {
        player.angle = Math.atan2(pointer.y - player.y, pointer.x - player.x);
      } else if (Math.hypot(player.vx, player.vy) > 20) {
        player.angle = Math.atan2(player.vy, player.vx);
      }

      for (let i = player.ghosts.length - 1; i >= 0; i--) {
        player.ghosts[i].life -= dt;
        if (player.ghosts[i].life <= 0) player.ghosts.splice(i, 1);
      }

      if ((pointer.down || keys.Space || keys.KeyJ) && player.fireCd <= 0) {
        fireWeapon();
      }

      // Bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        if (b.homing && enemies.length) {
          let best = null, bd = 240;
          for (const e of enemies) {
            const d = dist(b.x, b.y, e.x, e.y);
            if (d < bd) { bd = d; best = e; }
          }
          if (best) {
            const ta = Math.atan2(best.y - b.y, best.x - b.x);
            const cur = Math.atan2(b.vy, b.vx);
            let diff = ta - cur;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const na = cur + clamp(diff, -dt * 7, dt * 7);
            const sp = Math.hypot(b.vx, b.vy);
            b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
          }
        }
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) {
          bullets.splice(i, 1);
          continue;
        }
        let hit = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (dist(b.x, b.y, e.x, e.y) < e.r + b.r) {
            e.hp -= b.dmg;
            e.hitFlash = 0.09;
            e.vx += b.vx * 0.04; e.vy += b.vy * 0.04;
            addBurst(b.x, b.y, b.color, 4, 120);
            hit = true;
            if (e.hp <= 0) {
              enemies.splice(j, 1);
              killEnemy(e);
            }
            break;
          }
        }
        if (hit) bullets.splice(i, 1);
      }

      // Enemy bullets
      for (let i = eBullets.length - 1; i >= 0; i--) {
        const b = eBullets[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) {
          eBullets.splice(i, 1);
          continue;
        }
        if (dist(b.x, b.y, player.x, player.y) < 12 + b.r) {
          eBullets.splice(i, 1);
          damagePlayer();
        }
      }

      // Enemies AI
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.phase += dt * 3;
        const dx = player.x - e.x, dy = player.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        const nx = dx / d, ny = dy / d;

        if (e.type === 'sniper') {
          const want = d < 180 ? -0.6 : d > 270 ? 1 : 0.15;
          const strafe = Math.sin(e.phase * 0.7) * 0.75;
          e.vx = lerp(e.vx, (nx * want - ny * strafe) * e.spd, dt * 4);
          e.vy = lerp(e.vy, (ny * want + nx * strafe) * e.spd, dt * 4);
          e.angle = Math.atan2(dy, dx);
          e.shootCd -= dt;
          if (e.shootCd <= 0) {
            e.shootCd = Math.max(1.25, 2.3 - wave * 0.06);
            eBullets.push({ x: e.x, y: e.y, vx: nx * 270, vy: ny * 270, r: 4.5, color: '#ffe66d', life: 3.2 });
          }
        } else if (e.type === 'weaver') {
          e.vx = lerp(e.vx, (nx * 0.7 - ny * 0.7) * e.spd, dt * 3);
          e.vy = lerp(e.vy, (ny * 0.7 + nx * 0.7) * e.spd, dt * 3);
          e.angle += dt * 2.2;
          if (d < 170) {
            player.x -= nx * 32 * dt;
            player.y -= ny * 32 * dt;
          }
        } else if (e.type === 'boss') {
          e.vx = lerp(e.vx, nx * e.spd, dt * 2);
          e.vy = lerp(e.vy, ny * e.spd, dt * 2);
          e.angle += dt * 1.4;
          e.shootCd -= dt;
          if (e.shootCd <= 0) {
            e.shootCd = 1.5;
            const spokes = 8;
            for (let s = 0; s < spokes; s++) {
              const a = e.angle + (s / spokes) * Math.PI * 2;
              eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, r: 5, color: '#ff2a85', life: 4 });
            }
          }
        } else {
          e.vx = lerp(e.vx, nx * e.spd, dt * 5);
          e.vy = lerp(e.vy, ny * e.spd, dt * 5);
          e.angle = e.type === 'hex' ? e.angle + dt * 1.6 : Math.atan2(e.vy, e.vx);
        }

        e.x += e.vx * dt; e.y += e.vy * dt;

        // Soft separation from other enemies
        for (let j = i - 1; j >= 0; j--) {
          const o = enemies[j];
          const sx = e.x - o.x, sy = e.y - o.y;
          const sd = Math.hypot(sx, sy);
          const minD = e.r + o.r;
          if (sd > 0.1 && sd < minD) {
            const push = (minD - sd) * 0.5;
            e.x += (sx / sd) * push; e.y += (sy / sd) * push;
            o.x -= (sx / sd) * push; o.y -= (sy / sd) * push;
          }
        }

        if (dist(e.x, e.y, player.x, player.y) < e.r + 11) {
          damagePlayer();
        }
      }

      // Geoms (multiplier crystals & shield orbs)
      const magR = player.dashTime > 0 ? 220 : 125;
      for (let i = geoms.length - 1; i >= 0; i--) {
        const gm = geoms[i];
        gm.life -= dt;
        const d = dist(gm.x, gm.y, player.x, player.y);
        if (d < magR) {
          const pull = (1 - d / magR) * 620 + 180;
          gm.vx = lerp(gm.vx, ((player.x - gm.x) / (d || 1)) * pull, dt * 10);
          gm.vy = lerp(gm.vy, ((player.y - gm.y) / (d || 1)) * pull, dt * 10);
        } else {
          gm.vx *= Math.exp(-3.5 * dt);
          gm.vy *= Math.exp(-3.5 * dt);
        }
        gm.x = clamp(gm.x + gm.vx * dt, 10, W - 10);
        gm.y = clamp(gm.y + gm.vy * dt, 10, H - 10);
        if (d < 20) {
          geoms.splice(i, 1);
          if (gm.shield && player.hp < player.maxHp) {
            player.hp++;
            addPopup(player.x, player.y - 20, '护盾 +1', '#4ade80', 16);
            ctx.audio.sfx('bell', 'retro');
          } else {
            multXp++;
            multDecay = 5.0;
            score += 15 * mult;
            if (mult < 12 && multXp >= 3 + mult) {
              mult++;
              multXp = 0;
              addPopup(player.x, player.y - 22, `倍率 x${mult}!`, '#ffe66d', 17);
              ctx.audio.sfx('coin', 'retro');
            } else {
              ctx.audio.playTone(920 + mult * 55, 0.045, 'triangle', 0.14);
            }
          }
          ctx.reportScore(score);
          syncHud();
        } else if (gm.life <= 0) {
          geoms.splice(i, 1);
        }
      }

      updateParticles(dt);
    }

    function updateParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= Math.exp(-4 * dt); p.vy *= Math.exp(-4 * dt);
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        r.r = lerp(r.maxR, 6, r.life / r.maxLife);
        if (r.life <= 0) rings.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 28 * dt;
        p.life -= dt;
        if (p.life <= 0) popups.splice(i, 1);
      }
    }

    function drawPoly(x, y, r, sides, angle, stroke, fill = null, lw = 2.2) {
      g.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = angle + (i / sides) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      if (fill) { g.fillStyle = fill; g.fill(); }
      g.strokeStyle = stroke; g.lineWidth = lw; g.stroke();
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // Deep cyber-violet void backdrop
      const bg = g.createRadialGradient(W * 0.5, H * 0.5, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      bg.addColorStop(0, '#160936');
      bg.addColorStop(1, '#080316');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Reactive neon grid
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(0, 245, 255, 0.14)';
      g.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p = gridPts[r * cols + c];
          if (c < cols - 1) {
            const p2 = gridPts[r * cols + c + 1];
            g.moveTo(p.x, p.y); g.lineTo(p2.x, p2.y);
          }
          if (r < rows - 1) {
            const p3 = gridPts[(r + 1) * cols + c];
            g.moveTo(p.x, p.y); g.lineTo(p3.x, p3.y);
          }
        }
      }
      g.stroke();

      // Arena neon border
      g.strokeStyle = 'rgba(255, 42, 133, 0.45)';
      g.lineWidth = 2;
      g.strokeRect(8, 8, W - 16, H - 16);

      // Shockwave rings
      for (const r of rings) {
        g.save();
        g.globalAlpha = clamp(r.life / r.maxLife, 0, 1);
        g.strokeStyle = r.color;
        g.lineWidth = r.lw;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Geoms
      for (const gm of geoms) {
        g.save();
        g.translate(gm.x, gm.y);
        g.rotate(elapsed * 4 + gm.x * 0.05);
        g.fillStyle = gm.shield ? '#4ade80' : '#ffe66d';
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(0, -6); g.lineTo(5, 0); g.lineTo(0, 6); g.lineTo(-5, 0);
        g.closePath(); g.fill(); g.stroke();
        g.restore();
      }

      // Enemies
      for (const e of enemies) {
        const col = e.hitFlash > 0 ? '#ffffff' : e.color;
        g.save();
        g.shadowColor = col;
        g.shadowBlur = 12;
        if (e.type === 'chaser' || e.type === 'mini') {
          drawPoly(e.x, e.y, e.r, 4, e.angle, col, 'rgba(255, 42, 133, 0.22)', 2.2);
        } else if (e.type === 'hex') {
          drawPoly(e.x, e.y, e.r, 6, e.angle, col, 'rgba(192, 38, 211, 0.22)', 2.6);
          drawPoly(e.x, e.y, e.r * 0.52, 3, -e.angle, '#00f5ff', null, 1.5);
        } else if (e.type === 'sniper') {
          if (e.shootCd < 0.45) {
            g.strokeStyle = 'rgba(255, 230, 109, 0.35)';
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(e.x, e.y);
            g.lineTo(e.x + Math.cos(e.angle) * 260, e.y + Math.sin(e.angle) * 260);
            g.stroke();
          }
          drawPoly(e.x, e.y, e.r, 3, e.angle, col, 'rgba(255, 230, 109, 0.2)', 2.2);
        } else if (e.type === 'weaver') {
          drawPoly(e.x, e.y, e.r, 4, e.angle, col, 'rgba(56, 189, 248, 0.16)', 2.4);
          g.strokeStyle = 'rgba(0, 245, 255, 0.35)';
          g.beginPath();
          g.arc(e.x, e.y, e.r + 8 + Math.sin(e.phase * 2) * 3, 0, Math.PI * 2);
          g.stroke();
        } else if (e.type === 'boss') {
          drawPoly(e.x, e.y, e.r, 8, e.angle, col, 'rgba(255, 42, 133, 0.28)', 3.2);
          drawPoly(e.x, e.y, e.r * 0.62, 4, -e.angle * 1.5, '#00f5ff', 'rgba(0, 245, 255, 0.18)', 2.2);
          // Boss HP arc
          g.shadowBlur = 0;
          g.strokeStyle = '#ffe66d';
          g.lineWidth = 3.5;
          g.beginPath();
          g.arc(e.x, e.y, e.r + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (e.hp / e.maxHp));
          g.stroke();
        }
        g.restore();
      }

      // Bullets
      g.save();
      g.shadowColor = '#00f5ff';
      g.shadowBlur = 10;
      for (const b of bullets) {
        g.strokeStyle = b.color;
        g.lineWidth = b.r;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(b.x, b.y);
        g.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
        g.stroke();
      }
      g.shadowColor = '#ff2a85';
      for (const b of eBullets) {
        g.fillStyle = b.color;
        g.beginPath();
        g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      // Player dash ghosts
      for (const gh of player.ghosts) {
        g.save();
        g.translate(gh.x, gh.y);
        g.rotate(gh.angle);
        g.globalAlpha = gh.life * 2.5;
        g.strokeStyle = '#00f5ff';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(16, 0); g.lineTo(-12, -10); g.lineTo(-6, 0); g.lineTo(-12, 10);
        g.closePath(); g.stroke();
        g.restore();
      }

      // Player ship
      if (state === 'playing' && (player.invuln <= 0 || Math.floor(elapsed * 18) % 2 === 0)) {
        g.save();
        g.translate(player.x, player.y);
        // Dash cooldown ring
        if (player.dashCd > 0) {
          g.strokeStyle = 'rgba(0, 245, 255, 0.35)';
          g.lineWidth = 2;
          g.beginPath();
          g.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - player.dashCd / 1.15));
          g.stroke();
        }
        g.rotate(player.angle);
        g.shadowColor = '#00f5ff';
        g.shadowBlur = 14;
        g.fillStyle = '#0c0620';
        g.strokeStyle = '#00f5ff';
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(17, 0); g.lineTo(-12, -11); g.lineTo(-6, 0); g.lineTo(-12, 11);
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ff2a85';
        g.beginPath(); g.arc(-4, 0, 3.2, 0, Math.PI * 2); g.fill();
        g.restore();
      }

      // Particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      g.globalAlpha = 1;

      // Floating popups
      g.textAlign = 'center';
      for (const p of popups) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.font = `700 ${p.size}px ${FONT_UI}`;
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
      }
      g.globalAlpha = 1;

      // Aim reticle
      if (state === 'playing' && pointer.active) {
        g.save();
        g.strokeStyle = 'rgba(0, 245, 255, 0.75)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2);
        g.moveTo(pointer.x - 15, pointer.y); g.lineTo(pointer.x - 6, pointer.y);
        g.moveTo(pointer.x + 6, pointer.y); g.lineTo(pointer.x + 15, pointer.y);
        g.moveTo(pointer.x, pointer.y - 15); g.lineTo(pointer.x, pointer.y - 6);
        g.moveTo(pointer.x, pointer.y + 6); g.lineTo(pointer.x, pointer.y + 15);
        g.stroke();
        g.restore();
      }

      // EMP flash
      if (empFlash > 0) {
        g.fillStyle = `rgba(255, 42, 133, ${empFlash * 0.38})`;
        g.fillRect(0, 0, W, H);
      }

      // In-canvas HUD
      g.textAlign = 'left';
      g.font = `700 22px ${FONT_MONO}`;
      g.fillStyle = '#00f5ff';
      g.fillText(`${score}`, 20, 34);
      g.font = `700 14px ${FONT_UI}`;
      g.fillStyle = '#ffe66d';
      g.fillText(`x${mult}`, 20, 54);
      if (mult > 1) {
        g.fillStyle = 'rgba(255,230,109,0.22)';
        g.fillRect(54, 45, 76, 7);
        g.fillStyle = '#ffe66d';
        g.fillRect(54, 45, 76 * clamp(multDecay / 5, 0, 1), 7);
      }

      // Shield pips top-right
      g.textAlign = 'right';
      g.font = `600 13px ${FONT_UI}`;
      g.fillStyle = '#ff2a85';
      g.fillText(`第 ${wave} 波`, W - 20, 30);
      for (let i = 0; i < player.maxHp; i++) {
        const px = W - 24 - i * 20;
        g.fillStyle = i < player.hp ? '#00f5ff' : 'rgba(255,255,255,0.16)';
        g.beginPath();
        g.moveTo(px, 40); g.lineTo(px + 7, 47); g.lineTo(px, 54); g.lineTo(px - 7, 47);
        g.closePath(); g.fill();
      }

      if (hintTimer > 0 && state === 'playing') {
        g.globalAlpha = clamp(hintTimer / 1.5, 0, 0.85);
        g.textAlign = 'center';
        g.font = `500 13px ${FONT_UI}`;
        g.fillStyle = '#e2e8f0';
        g.fillText('WASD / 方向键移动 · 鼠标按住瞄射 · Shift / 右键相位冲刺 · 拾取晶体叠倍率升级武器', W * 0.5, H - 18);
        g.globalAlpha = 1;
      }

      // Game Over panel
      if (state === 'gameover') {
        g.fillStyle = 'rgba(12, 6, 32, 0.78)';
        g.fillRect(0, 0, W, H);
        const bw = Math.min(340, W - 40), bh = 186;
        const bx = (W - bw) * 0.5, by = (H - bh) * 0.5;
        g.fillStyle = 'rgba(20, 8, 48, 0.94)';
        g.strokeStyle = '#ff2a85';
        g.lineWidth = 2;
        g.fillRect(bx, by, bw, bh);
        g.strokeRect(bx, by, bw, bh);

        g.textAlign = 'center';
        g.font = `800 26px ${FONT_UI}`;
        g.fillStyle = '#ff2a85';
        g.fillText('防线失守', W * 0.5, by + 46);
        g.font = `700 18px ${FONT_MONO}`;
        g.fillStyle = '#00f5ff';
        g.fillText(`最终得分: ${score}`, W * 0.5, by + 84);
        g.font = `500 14px ${FONT_UI}`;
        g.fillStyle = '#ffe66d';
        g.fillText(`最高纪录: ${bestScore}  ·  坚持至第 ${wave} 波`, W * 0.5, by + 114);
        g.fillStyle = '#e2e8f0';
        g.fillText('点击画面或按 空格 / R 重新挑战', W * 0.5, by + 154);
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
