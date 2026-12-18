// g008 - 蒸汽飞艇空战 (Steampunk Airship Duel)
// Visual Style: 维多利亚黄铜羊皮 (Victorian Brass & Parchment)
// Palette: ['#e8d4ad', '#b45309', '#3b2614']

export default {
  id: 'g008',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#e8d4ad';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_SERIF = '"Songti SC", "Georgia", "Times New Roman", serif';
    const FONT_MONO = 'ui-monospace, "Courier New", monospace';

    const BOSS_NAMES = [
      '铁爵士号 · 侦察飞艇',
      '黄铜利维坦 · 战列飞艇',
      '帝国穹顶号 · 旗舰母艇',
    ];

    // State
    let state = 'playing'; // 'playing' | 'gameover'
    let score = 0;
    let bestScore = ctx.getBestScore() || 0;
    let stage = 1;
    let wonOnce = false;
    let elapsed = 0;
    let shake = 0;
    let hintTimer = 7.0;
    let stageBanner = 2.4;
    let transitionTimer = 0;

    const keys = Object.create(null);
    let mouseFire = false;

    const plane = {
      x: 110, y: H * 0.5, vx: 0, vy: 0, pitch: 0,
      hp: 5, maxHp: 5, invuln: 1.2,
      gunCd: 0, bombCd: 0, bombMaxCd: 1.15,
      overdrive: 0,
    };

    let ship = null;
    let bullets = [];
    let bombs = [];
    let flaks = [];
    let eShots = [];
    let escorts = [];
    let pickups = [];
    let clouds = [];
    let particles = [];
    let popups = [];
    let escortTimer = 4.5;

    function addPopup(x, y, text, color = '#b45309', size = 15) {
      popups.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9 });
    }
    function addSmoke(x, y, color, count = 8, spd = 90, size = 7) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.25 + Math.random() * 0.9);
        particles.push({
          x, y, vx: Math.cos(a) * s - 28, vy: Math.sin(a) * s - 16,
          r: size * (0.5 + Math.random() * 0.8), color,
          life: 0.35 + Math.random() * 0.45, maxLife: 0.8,
        });
      }
    }

    function syncHud() {
      const alivePts = ship ? ship.parts.filter((p) => p.hp > 0).length : 0;
      const totalPts = ship ? ship.parts.length : 0;
      const od = plane.overdrive > 0 ? ' · 高压过载!' : '';
      ctx.setHudInfo(`第${stage}舰 · 弱点 ${alivePts}/${totalPts} · 机体 ${plane.hp}/${plane.maxHp}${od}`);
    }

    function buildAirship(st) {
      const scale = 1 + (st - 1) * 0.32;
      const rx = Math.min(205, Math.max(138, W * 0.23));
      const ry = Math.min(72, Math.max(52, H * 0.145));
      const baseX = W - rx - Math.max(24, W * 0.04);
      const baseY = H * 0.48;

      const parts = [
        { id: 'dorsal', label: '顶防空炮', ox: -rx * 0.25, oy: -ry * 0.86, r: 19, hp: Math.round(90 * scale), maxHp: Math.round(90 * scale), type: 'flak', cd: 1.8, hitFlash: 0 },
        { id: 'engine', label: '蒸汽引擎', ox: rx * 0.16, oy: ry * 0.96, r: 21, hp: Math.round(115 * scale), maxHp: Math.round(115 * scale), type: 'spread', cd: 2.2, hitFlash: 0 },
        { id: 'core',   label: '核心气阀', ox: -rx * 0.05, oy: 0, r: 24, hp: Math.round(140 * scale), maxHp: Math.round(140 * scale), type: 'core', cd: 2.6, hitFlash: 0 },
      ];
      if (st >= 2) {
        parts.push({ id: 'fore', label: '舰首炮台', ox: -rx * 0.72, oy: ry * 0.22, r: 18, hp: Math.round(85 * scale), maxHp: Math.round(85 * scale), type: 'flak', cd: 2.4, hitFlash: 0 });
      }
      if (st >= 3) {
        parts.push({ id: 'aft', label: '尾翼涡轮', ox: rx * 0.62, oy: -ry * 0.56, r: 19, hp: Math.round(105 * scale), maxHp: Math.round(105 * scale), type: 'spread', cd: 2.0, hitFlash: 0 });
      }

      ship = {
        name: BOSS_NAMES[st - 1] || `无尽无畏舰 Mark-${st}`,
        x: W + rx + 40, targetX: baseX, baseY, y: baseY, rx, ry,
        parts, dying: false, dieTimer: 0, phase: 0,
      };
      stageBanner = 2.5;
      escortTimer = Math.max(2.6, 5.2 - st * 0.45);
      syncHud();
    }

    function seedClouds() {
      clouds = Array.from({ length: 7 }, (_, i) => ({
        x: (i / 7) * (W + 180),
        y: 45 + Math.random() * (H - 110),
        w: 90 + Math.random() * 90,
        spd: 18 + Math.random() * 24,
      }));
    }

    function resetGame() {
      state = 'playing';
      score = 0;
      stage = 1;
      wonOnce = false;
      elapsed = 0;
      shake = 0;
      transitionTimer = 0;
      Object.assign(plane, {
        x: Math.max(84, W * 0.15), y: H * 0.5, vx: 0, vy: 0, pitch: 0,
        hp: 5, maxHp: 5, invuln: 1.2, gunCd: 0, bombCd: 0, overdrive: 0,
      });
      bullets = []; bombs = []; flaks = []; eShots = [];
      escorts = []; pickups = []; particles = []; popups = [];
      seedClouds();
      buildAirship(1);
      ctx.reportState('playing');
      ctx.reportScore(0);
    }

    function fireGun() {
      const rapid = plane.overdrive > 0;
      plane.gunCd = rapid ? 0.085 : 0.13;
      const spread = rapid ? [-6, 6] : [0];
      for (const oy of spread) {
        bullets.push({
          x: plane.x + 22, y: plane.y + oy,
          vx: 620, vy: plane.vy * 0.08 + (Math.random() - 0.5) * 24,
          dmg: rapid ? 11 : 13, life: 1.5,
        });
      }
      ctx.audio.playTone(260 + Math.random() * 45, 0.04, 'square', 0.11, 120);
      ctx.audio.playNoise(0.025, 0.12, 900, 3800);
    }

    function dropBomb() {
      if (state !== 'playing' || plane.bombCd > 0) return;
      plane.bombCd = plane.overdrive > 0 ? 0.55 : plane.bombMaxCd;
      bombs.push({
        x: plane.x + 6, y: plane.y + 12,
        vx: Math.max(150, 210 + plane.vx * 0.45),
        vy: 55 + Math.max(0, plane.vy * 0.3),
        dmg: 52, r: 7, life: 3.2,
      });
      ctx.audio.playTone(540, 0.24, 'sine', 0.18, 170);
    }

    function hurtPlane() {
      if (plane.invuln > 0 || state !== 'playing') return;
      plane.hp -= 1;
      plane.invuln = 1.45;
      shake = 12;
      addSmoke(plane.x, plane.y, '#3b2614', 14, 150, 8);
      addSmoke(plane.x, plane.y, '#b45309', 8, 130, 6);
      addPopup(plane.x, plane.y - 20, '机体受损!', '#991b1b', 16);
      ctx.audio.sfx('explosion', 'wood');
      syncHud();
      if (plane.hp <= 0) {
        state = 'gameover';
        bestScore = Math.max(bestScore, score);
        ctx.reportScore(score);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose', 'wood');
      }
    }

    function coreShielded() {
      return ship && ship.parts.some((p) => p.type !== 'core' && p.hp > 0);
    }

    function hitShipPart(p, dmg, bx, by, isBomb = false) {
      const shielded = p.type === 'core' && coreShielded();
      const actual = shielded ? Math.max(2, Math.round(dmg * 0.22)) : dmg;
      p.hp = Math.max(0, p.hp - actual);
      p.hitFlash = 0.1;
      addSmoke(bx, by, shielded ? '#78716c' : '#d97706', isBomb ? 18 : 4, isBomb ? 170 : 75, isBomb ? 10 : 5);
      if (isBomb) {
        shake = Math.max(shake, 9);
        ctx.audio.sfx('explosion', 'wood');
        addPopup(bx, by - 14, shielded ? `护甲减伤 -${actual}` : `重磅爆破 -${actual}`, shielded ? '#57534e' : '#991b1b', 15);
      }
      if (p.hp <= 0) {
        const pts = p.type === 'core' ? 600 * stage : 250 * stage;
        score += pts;
        if (score > bestScore) bestScore = score;
        ctx.reportScore(score);
        shake = 15;
        const px = ship.x + p.ox, py = ship.y + p.oy;
        addSmoke(px, py, '#3b2614', 24, 180, 12);
        addSmoke(px, py, '#d97706', 18, 210, 9);
        addPopup(px, py - 18, `${p.label}摧毁 +${pts}`, '#991b1b', 18);
        ctx.audio.sfx('explosion', 'wood');
        if (Math.random() < 0.65) {
          pickups.push({ x: px, y: py, vx: -65, kind: Math.random() < 0.55 ? 'repair' : 'steam', life: 9 });
        }
        syncHud();
        // Check if entire Zeppelin destroyed
        if (ship.parts.every((pt) => pt.hp <= 0)) {
          ship.dying = true;
          ship.dieTimer = 2.0;
          const clearPts = 1000 * stage;
          score += clearPts;
          if (score > bestScore) bestScore = score;
          ctx.reportScore(score);
          addPopup(ship.x, ship.y - 36, `${ship.name} 击沉! +${clearPts}`, '#b45309', 22);
          ctx.audio.sfx('win', 'wood');
          if (stage >= 3 && !wonOnce) {
            wonOnce = true;
            ctx.reportState('won');
          }
        }
      }
    }

    // Inputs
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) || e.key === ' ') {
        e.preventDefault();
      }
      keys[e.code] = true;
      if (state === 'gameover' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR')) {
        resetGame();
        return;
      }
      if (e.code === 'KeyB' || e.code === 'KeyE') dropBomb();
    }, 'keydown');

    ctx.onKey((e) => { keys[e.code] = false; }, 'keyup');

    const onDown = (e) => {
      if (state === 'gameover') { resetGame(); return; }
      if (e.button === 2) { dropBomb(); return; }
      mouseFire = true;
    };
    const onUp = () => { mouseFire = false; };
    const onCtx = (e) => e.preventDefault();
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    canvas.addEventListener('contextmenu', onCtx);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('contextmenu', onCtx);
    });

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w; H = sz.h;
      plane.x = clamp(plane.x, 30, W - 40);
      plane.y = clamp(plane.y, 34, H - 34);
      if (ship) {
        ship.targetX = W - ship.rx - Math.max(24, W * 0.04);
        ship.baseY = H * 0.48;
      }
    });

    function update(dt) {
      elapsed += dt;
      shake = Math.max(0, shake - dt * 30);
      hintTimer = Math.max(0, hintTimer - dt);
      stageBanner = Math.max(0, stageBanner - dt);

      for (const c of clouds) {
        c.x -= c.spd * dt;
        if (c.x + c.w < -40) { c.x = W + 60; c.y = 40 + Math.random() * (H - 100); }
      }

      if (state !== 'playing') {
        updateParticles(dt);
        return;
      }

      // Plane controls
      plane.invuln = Math.max(0, plane.invuln - dt);
      plane.gunCd = Math.max(0, plane.gunCd - dt);
      plane.bombCd = Math.max(0, plane.bombCd - dt);
      plane.overdrive = Math.max(0, plane.overdrive - dt);

      let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      let iy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      if (ix && iy) { ix *= 0.7071; iy *= 0.7071; }

      const spd = 255;
      plane.vx = lerp(plane.vx, ix * spd, Math.min(1, dt * 11));
      plane.vy = lerp(plane.vy, iy * spd, Math.min(1, dt * 11));
      plane.x = clamp(plane.x + plane.vx * dt, 34, W * 0.86);
      plane.y = clamp(plane.y + plane.vy * dt, 34, H - 34);
      plane.pitch = clamp(plane.vy * 0.0014, -0.34, 0.34);

      if (Math.random() < 0.42) {
        particles.push({
          x: plane.x - 20, y: plane.y + 2, vx: -85, vy: (Math.random() - 0.5) * 18,
          r: plane.hp <= 2 ? 5.5 : 3.5,
          color: plane.hp <= 2 ? 'rgba(59,38,20,0.55)' : 'rgba(255,250,235,0.65)',
          life: 0.42, maxLife: 0.42,
        });
      }

      if ((keys.Space || mouseFire) && plane.gunCd <= 0) fireGun();

      // Zeppelin AI & animation
      if (ship) {
        ship.phase += dt;
        if (ship.dying) {
          ship.dieTimer -= dt;
          ship.y += 42 * dt;
          if (Math.random() < 0.55) {
            addSmoke(
              ship.x + (Math.random() - 0.5) * ship.rx * 1.5,
              ship.y + (Math.random() - 0.5) * ship.ry,
              Math.random() < 0.5 ? '#b45309' : '#3b2614', 4, 140, 12
            );
          }
          if (ship.dieTimer <= 0) {
            stage++;
            plane.hp = Math.min(plane.maxHp, plane.hp + 2);
            flaks = []; eShots = [];
            buildAirship(stage);
          }
        } else {
          ship.x = lerp(ship.x, ship.targetX, Math.min(1, dt * 1.8));
          ship.y = ship.baseY + Math.sin(ship.phase * 0.9) * Math.min(54, H * 0.11);

          // Active weakpoints fire flak & brass tracers
          for (const p of ship.parts) {
            p.hitFlash = Math.max(0, p.hitFlash - dt);
            if (p.hp <= 0) continue;
            p.cd -= dt;
            const px = ship.x + p.ox, py = ship.y + p.oy;
            if (p.cd <= 0 && ship.x < W - ship.rx * 0.4) {
              if (p.type === 'flak') {
                p.cd = Math.max(1.35, 2.35 - stage * 0.18) + Math.random() * 0.5;
                const tx = clamp(plane.x + plane.vx * 0.45 + (Math.random() - 0.5) * 75, 45, W * 0.72);
                const ty = clamp(plane.y + plane.vy * 0.45 + (Math.random() - 0.5) * 65, 45, H - 45);
                const d = dist(px, py, tx, ty) || 1;
                const travel = clamp(d / 310, 0.55, 1.35);
                flaks.push({
                  x: px, y: py, tx, ty, vx: (tx - px) / travel, vy: (ty - py) / travel,
                  fuse: travel, exploded: false, blastLife: 0.45, blastR: 44,
                });
                ctx.audio.playTone(130, 0.1, 'triangle', 0.16, 65);
              } else if (p.type === 'spread') {
                p.cd = Math.max(1.4, 2.5 - stage * 0.15);
                const baseA = Math.atan2(plane.y - py, plane.x - px);
                for (let k = -1; k <= 1; k++) {
                  const a = baseA + k * 0.22;
                  eShots.push({ x: px, y: py, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235, r: 4.5, life: 4 });
                }
              } else if (p.type === 'core' && !coreShielded()) {
                p.cd = Math.max(1.15, 1.9 - stage * 0.12);
                const n = 5 + Math.min(3, stage);
                for (let k = 0; k < n; k++) {
                  const a = Math.PI + (k - (n - 1) * 0.5) * 0.24 + Math.sin(elapsed * 2) * 0.12;
                  eShots.push({ x: px, y: py, vx: Math.cos(a) * 215, vy: Math.sin(a) * 215, r: 5, life: 4.5 });
                }
              }
            }
          }

          // Hull bump check
          const nx = (plane.x - ship.x) / (ship.rx + 12);
          const ny = (plane.y - ship.y) / (ship.ry + 12);
          if (nx * nx + ny * ny < 1) {
            plane.vx = -220;
            hurtPlane();
          }
        }
      }

      // Clockwork escort biplanes
      escortTimer -= dt;
      if (escortTimer <= 0 && ship && !ship.dying && escorts.length < 3) {
        escortTimer = Math.max(2.6, 5.0 - stage * 0.4);
        escorts.push({
          x: W + 26, y: 60 + Math.random() * (H - 120),
          vx: -(125 + stage * 14), phase: Math.random() * 6.28,
          hp: 26 + stage * 8, shootCd: 1.4,
        });
      }
      for (let i = escorts.length - 1; i >= 0; i--) {
        const es = escorts[i];
        es.phase += dt * 3.5;
        es.x += es.vx * dt;
        es.y += Math.sin(es.phase) * 75 * dt;
        es.shootCd -= dt;
        if (es.shootCd <= 0 && es.x > plane.x + 60) {
          es.shootCd = 1.85;
          const a = Math.atan2(plane.y - es.y, plane.x - es.x);
          eShots.push({ x: es.x - 14, y: es.y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 4, life: 3.5 });
        }
        if (dist(es.x, es.y, plane.x, plane.y) < 24) {
          hurtPlane();
          escorts.splice(i, 1);
          continue;
        }
        if (es.x < -40) escorts.splice(i, 1);
      }

      // Player machine gun bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x > W + 20) { bullets.splice(i, 1); continue; }
        let hit = false;
        // Hit escorts
        for (let j = escorts.length - 1; j >= 0; j--) {
          const es = escorts[j];
          if (dist(b.x, b.y, es.x, es.y) < 18) {
            es.hp -= b.dmg;
            hit = true;
            addSmoke(b.x, b.y, '#d97706', 3, 60, 4);
            if (es.hp <= 0) {
              score += 120;
              ctx.reportScore(score);
              addSmoke(es.x, es.y, '#3b2614', 12, 130, 8);
              addPopup(es.x, es.y - 12, '+120', '#b45309', 14);
              ctx.audio.sfx('hit', 'wood');
              if (Math.random() < 0.35) {
                pickups.push({ x: es.x, y: es.y, vx: -55, kind: Math.random() < 0.5 ? 'repair' : 'steam', life: 9 });
              }
              escorts.splice(j, 1);
            }
            break;
          }
        }
        // Hit Zeppelin weakpoints
        if (!hit && ship && !ship.dying) {
          for (const p of ship.parts) {
            if (p.hp <= 0) continue;
            if (dist(b.x, b.y, ship.x + p.ox, ship.y + p.oy) < p.r + 5) {
              hitShipPart(p, b.dmg, b.x, b.y, false);
              hit = true;
              break;
            }
          }
        }
        if (hit) bullets.splice(i, 1);
      }

      // Brass gravity bombs (massive splash vs weakpoints!)
      for (let i = bombs.length - 1; i >= 0; i--) {
        const bm = bombs[i];
        bm.vy += 460 * dt;
        bm.x += bm.vx * dt; bm.y += bm.vy * dt; bm.life -= dt;
        let detonate = false;
        if (ship && !ship.dying) {
          // Check direct hit on weakpoints or upper Zeppelin hull
          const nx = (bm.x - ship.x) / ship.rx;
          const ny = (bm.y - ship.y) / ship.ry;
          if (nx * nx + ny * ny < 1.08) detonate = true;
          for (const p of ship.parts) {
            if (p.hp > 0 && dist(bm.x, bm.y, ship.x + p.ox, ship.y + p.oy) < p.r + 14) detonate = true;
          }
        }
        if (detonate) {
          let hitAny = false;
          for (const p of ship.parts) {
            if (p.hp > 0 && dist(bm.x, bm.y, ship.x + p.ox, ship.y + p.oy) < p.r + 74) {
              hitShipPart(p, bm.dmg, bm.x, bm.y, true);
              hitAny = true;
            }
          }
          if (!hitAny) {
            addSmoke(bm.x, bm.y, '#3b2614', 12, 130, 9);
            ctx.audio.sfx('explosion', 'wood');
          }
          bombs.splice(i, 1);
          continue;
        }
        if (bm.life <= 0 || bm.y > H + 30 || bm.x > W + 30) bombs.splice(i, 1);
      }

      // Flak shells & blast clouds
      for (let i = flaks.length - 1; i >= 0; i--) {
        const f = flaks[i];
        if (!f.exploded) {
          f.x += f.vx * dt; f.y += f.vy * dt; f.fuse -= dt;
          if (f.fuse <= 0) {
            f.exploded = true;
            addSmoke(f.x, f.y, '#3b2614', 10, 95, 11);
            ctx.audio.playNoise(0.14, 0.22, 120, 900);
          }
        } else {
          f.blastLife -= dt;
          if (f.blastLife > 0.12 && dist(f.x, f.y, plane.x, plane.y) < f.blastR) {
            hurtPlane();
          }
          if (f.blastLife <= 0) flaks.splice(i, 1);
        }
      }

      // Enemy tracer shots
      for (let i = eShots.length - 1; i >= 0; i--) {
        const s = eShots[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
        if (dist(s.x, s.y, plane.x, plane.y) < 14 + s.r) {
          eShots.splice(i, 1);
          hurtPlane();
          continue;
        }
        if (s.life <= 0 || s.x < -20 || s.y < -20 || s.y > H + 20) eShots.splice(i, 1);
      }

      // Pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const pk = pickups[i];
        pk.x += pk.vx * dt;
        pk.y += Math.sin(elapsed * 4 + i) * 24 * dt;
        pk.life -= dt;
        if (dist(pk.x, pk.y, plane.x, plane.y) < 26) {
          if (pk.kind === 'repair') {
            plane.hp = Math.min(plane.maxHp, plane.hp + 1);
            addPopup(plane.x, plane.y - 20, '黄铜修复 +1', '#2f6f62', 15);
          } else {
            plane.overdrive = 7.0;
            addPopup(plane.x, plane.y - 20, '蒸汽过载 7s!', '#b45309', 16);
          }
          ctx.audio.sfx('coin', 'wood');
          syncHud();
          pickups.splice(i, 1);
          continue;
        }
        if (pk.life <= 0 || pk.x < -30) pickups.splice(i, 1);
      }

      updateParticles(dt);
    }

    function updateParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.r += 9 * dt;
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

    function drawZeppelin() {
      if (!ship) return;
      const { x, y, rx, ry } = ship;
      g.save();
      g.translate(x, y);

      // Tail stabilizer fins
      g.fillStyle = '#92400e';
      g.strokeStyle = '#3b2614';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(rx * 0.52, -ry * 0.55); g.lineTo(rx * 1.06, -ry * 1.02); g.lineTo(rx * 0.96, -ry * 0.25);
      g.closePath(); g.fill(); g.stroke();
      g.beginPath();
      g.moveTo(rx * 0.52, ry * 0.55); g.lineTo(rx * 1.06, ry * 1.02); g.lineTo(rx * 0.96, ry * 0.25);
      g.closePath(); g.fill(); g.stroke();

      // Main armored dirigible hull (riveted brass & aged leather gradient)
      const hullGrad = g.createLinearGradient(0, -ry, 0, ry);
      hullGrad.addColorStop(0, '#d9a45b');
      hullGrad.addColorStop(0.45, '#b45309');
      hullGrad.addColorStop(1, '#5c2d0c');
      g.fillStyle = hullGrad;
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#3b2614';
      g.lineWidth = 3;
      g.stroke();

      // Longitudinal ribs & brass rivet seams
      g.strokeStyle = 'rgba(59, 38, 20, 0.42)';
      g.lineWidth = 1.5;
      for (const f of [-0.55, 0, 0.55]) {
        g.beginPath();
        g.ellipse(0, 0, rx, ry * Math.abs(f === 0 ? 0.04 : f), 0, 0, Math.PI * 2);
        g.stroke();
      }
      for (let k = -2; k <= 2; k++) {
        const vx = k * rx * 0.34;
        const hRib = Math.sqrt(Math.max(0, 1 - (vx / rx) ** 2)) * ry;
        g.beginPath();
        g.moveTo(vx, -hRib); g.lineTo(vx, hRib);
        g.stroke();
      }

      // Underslung command gondola
      g.fillStyle = '#3b2614';
      g.fillRect(-rx * 0.38, ry * 0.72, rx * 0.72, 22);
      g.strokeStyle = '#d97706';
      g.lineWidth = 1.5;
      g.strokeRect(-rx * 0.38, ry * 0.72, rx * 0.72, 22);
      // Warm amber cabin portholes
      g.fillStyle = '#fde68a';
      for (let w = -2; w <= 2; w++) {
        g.beginPath();
        g.arc(w * 20, ry * 0.72 + 11, 3.2, 0, Math.PI * 2);
        g.fill();
      }

      // Spinning rear brass propeller
      const propH = 18 + Math.sin(elapsed * 42) * 14;
      g.strokeStyle = '#3b2614';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(rx + 6, -propH); g.lineTo(rx + 6, propH);
      g.stroke();

      // Weakpoints
      const shielded = coreShielded();
      for (const p of ship.parts) {
        g.save();
        g.translate(p.ox, p.oy);
        if (p.hp <= 0) {
          g.fillStyle = '#291a0e';
          g.beginPath(); g.arc(0, 0, p.r * 0.75, 0, Math.PI * 2); g.fill();
          g.restore();
          continue;
        }
        const isCore = p.type === 'core';
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 7);
        g.fillStyle = p.hitFlash > 0 ? '#fef3c7' : (isCore ? (shielded ? '#78716c' : '#991b1b') : '#b45309');
        g.strokeStyle = '#3b2614';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(0, 0, p.r, 0, Math.PI * 2);
        g.fill(); g.stroke();

        // Glowing brass/crimson bullseye ring
        if (!isCore || !shielded) {
          g.strokeStyle = `rgba(254, 243, 199, ${0.45 + pulse * 0.45})`;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(0, 0, p.r * 0.55, 0, Math.PI * 2);
          g.stroke();
        }
        // Mini HP bar above weakpoint
        const bw = 34;
        g.fillStyle = 'rgba(59, 38, 20, 0.75)';
        g.fillRect(-bw * 0.5, -p.r - 10, bw, 5);
        g.fillStyle = isCore ? '#dc2626' : '#f59e0b';
        g.fillRect(-bw * 0.5, -p.r - 10, bw * (p.hp / p.maxHp), 5);
        g.restore();
      }
      g.restore();
    }

    function drawBiplane() {
      if (state === 'gameover') return;
      if (plane.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0) return;
      g.save();
      g.translate(plane.x, plane.y);
      g.rotate(plane.pitch);

      // Fuselage (burnished brass)
      g.fillStyle = '#b45309';
      g.strokeStyle = '#3b2614';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(22, 0); g.lineTo(-18, -6); g.lineTo(-22, 0); g.lineTo(-18, 6);
      g.closePath(); g.fill(); g.stroke();

      // Crimson rudder tail
      g.fillStyle = '#991b1b';
      g.beginPath();
      g.moveTo(-14, -4); g.lineTo(-24, -14); g.lineTo(-20, 0);
      g.closePath(); g.fill(); g.stroke();

      // Upper & lower wings + brass struts
      g.fillStyle = '#e8d4ad';
      g.fillRect(-8, -14, 20, 5);
      g.strokeRect(-8, -14, 20, 5);
      g.fillRect(-6, 7, 17, 4.5);
      g.strokeRect(-6, 7, 17, 4.5);
      g.beginPath();
      g.moveTo(-2, -9); g.lineTo(-2, 7);
      g.moveTo(7, -9); g.lineTo(7, 7);
      g.stroke();

      // Spinning propeller blur
      const ph = 8 + Math.abs(Math.sin(elapsed * 50)) * 8;
      g.strokeStyle = '#3b2614';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(23, -ph); g.lineTo(23, ph);
      g.stroke();

      // Overdrive golden steam aura
      if (plane.overdrive > 0) {
        g.strokeStyle = 'rgba(217, 119, 6, 0.7)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, 26, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // Victorian parchment base
      ctx.styles.drawParchment(g, W, H);

      // Subtle sepia cartographic grid & compass watermark
      g.strokeStyle = 'rgba(59, 38, 20, 0.08)';
      g.lineWidth = 1;
      for (let x = 0; x < W; x += 64) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
      }
      for (let y = 0; y < H; y += 64) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      }
      // Rotating brass compass rose watermark
      g.save();
      g.translate(W * 0.26, H * 0.52);
      g.rotate(elapsed * 0.06);
      g.strokeStyle = 'rgba(180, 83, 9, 0.12)';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(0, 0, 92, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0, 0, 74, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        g.lineTo(Math.cos(a) * 92, Math.sin(a) * 92);
        g.stroke();
      }
      g.restore();

      // Vintage sepia engraving clouds
      for (const c of clouds) {
        g.fillStyle = 'rgba(255, 248, 232, 0.45)';
        g.strokeStyle = 'rgba(59, 38, 20, 0.16)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(c.x, c.y, c.w * 0.5, 18, 0, 0, Math.PI * 2);
        g.ellipse(c.x - c.w * 0.22, c.y + 6, c.w * 0.3, 13, 0, 0, Math.PI * 2);
        g.ellipse(c.x + c.w * 0.22, c.y + 5, c.w * 0.32, 14, 0, 0, Math.PI * 2);
        g.fill(); g.stroke();
      }

      drawZeppelin();

      // Escort clockwork planes
      for (const es of escorts) {
        g.save();
        g.translate(es.x, es.y);
        g.fillStyle = '#5c2d0c';
        g.strokeStyle = '#3b2614';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(-16, 0); g.lineTo(14, -6); g.lineTo(14, 6);
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#b45309';
        g.fillRect(-5, -12, 12, 4);
        g.fillRect(-5, 8, 12, 4);
        g.restore();
      }

      // Pickups
      for (const pk of pickups) {
        g.save();
        g.translate(pk.x, pk.y);
        g.fillStyle = pk.kind === 'repair' ? '#2f6f62' : '#b45309';
        g.strokeStyle = '#fef3c7';
        g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, 12, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fef3c7';
        g.textAlign = 'center';
        g.font = `700 12px ${FONT_SERIF}`;
        g.fillText(pk.kind === 'repair' ? '修' : '汽', 0, 4);
        g.restore();
      }

      // Flak shells & smoke blasts
      for (const f of flaks) {
        if (!f.exploded) {
          // Target reticle telegraph
          g.strokeStyle = 'rgba(153, 27, 27, 0.35)';
          g.lineWidth = 1.2;
          g.beginPath(); g.arc(f.tx, f.ty, 14 + f.fuse * 14, 0, Math.PI * 2); g.stroke();
          // Shell
          g.fillStyle = '#3b2614';
          g.beginPath(); g.arc(f.x, f.y, 4.5, 0, Math.PI * 2); g.fill();
        } else {
          const alpha = clamp(f.blastLife / 0.45, 0, 1);
          g.save();
          g.globalAlpha = alpha;
          g.fillStyle = '#3b2614';
          g.beginPath(); g.arc(f.x, f.y, f.blastR * (1.15 - alpha * 0.35), 0, Math.PI * 2); g.fill();
          g.fillStyle = '#d97706';
          g.beginPath(); g.arc(f.x, f.y, f.blastR * 0.55 * alpha, 0, Math.PI * 2); g.fill();
          g.restore();
        }
      }

      // Bullets & bombs
      g.strokeStyle = '#3b2614';
      g.lineWidth = 3;
      g.lineCap = 'round';
      for (const b of bullets) {
        g.beginPath();
        g.moveTo(b.x, b.y); g.lineTo(b.x - 12, b.y);
        g.stroke();
        g.strokeStyle = '#f59e0b';
        g.lineWidth = 1.6;
        g.stroke();
        g.strokeStyle = '#3b2614';
        g.lineWidth = 3;
      }

      for (const bm of bombs) {
        g.save();
        g.translate(bm.x, bm.y);
        g.rotate(Math.atan2(bm.vy, bm.vx));
        g.fillStyle = '#3b2614';
        g.strokeStyle = '#d97706';
        g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.restore();
      }

      for (const s of eShots) {
        g.fillStyle = '#991b1b';
        g.strokeStyle = '#fef3c7';
        g.lineWidth = 1.2;
        g.beginPath(); g.arc(s.x, s.y, s.r, 0, Math.PI * 2); g.fill(); g.stroke();
      }

      drawBiplane();

      // Smoke & fire particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 0.85);
        g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
        g.restore();
      }

      // Popups
      g.textAlign = 'center';
      for (const p of popups) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.font = `700 ${p.size}px ${FONT_SERIF}`;
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
      }
      g.globalAlpha = 1;

      // Riveted Victorian brass border
      g.strokeStyle = '#3b2614';
      g.lineWidth = 3;
      g.strokeRect(6, 6, W - 12, H - 12);
      g.strokeStyle = 'rgba(180, 83, 9, 0.55)';
      g.lineWidth = 1;
      g.strokeRect(11, 11, W - 22, H - 22);

      // Top-left brass instrument HUD
      g.textAlign = 'left';
      g.fillStyle = '#3b2614';
      g.font = `700 20px ${FONT_MONO}`;
      g.fillText(`${score}`, 20, 34);

      // Hull integrity & bomb pressure gauges
      g.font = `700 11px ${FONT_SERIF}`;
      g.fillText('机体', 20, 52);
      for (let i = 0; i < plane.maxHp; i++) {
        g.fillStyle = i < plane.hp ? '#b45309' : 'rgba(59, 38, 20, 0.18)';
        g.fillRect(50 + i * 16, 43, 12, 10);
        g.strokeStyle = '#3b2614';
        g.lineWidth = 1;
        g.strokeRect(50 + i * 16, 43, 12, 10);
      }
      g.fillStyle = '#3b2614';
      g.fillText('炸弹', 20, 70);
      const bombReady = clamp(1 - plane.bombCd / plane.bombMaxCd, 0, 1);
      g.fillStyle = 'rgba(59, 38, 20, 0.18)';
      g.fillRect(50, 61, 78, 9);
      g.fillStyle = bombReady >= 1 ? '#2f6f62' : '#d97706';
      g.fillRect(50, 61, 78 * bombReady, 9);
      g.strokeRect(50, 61, 78, 9);

      // Boss title & aggregate armor bar top-right
      if (ship) {
        const curHp = ship.parts.reduce((s, p) => s + p.hp, 0);
        const maxHp = ship.parts.reduce((s, p) => s + p.maxHp, 0) || 1;
        g.textAlign = 'right';
        g.fillStyle = '#3b2614';
        g.font = `700 13px ${FONT_SERIF}`;
        g.fillText(ship.name, W - 20, 30);
        const bw = Math.min(200, W * 0.34);
        g.fillStyle = 'rgba(59, 38, 20, 0.2)';
        g.fillRect(W - 20 - bw, 38, bw, 10);
        g.fillStyle = '#991b1b';
        g.fillRect(W - 20 - bw, 38, bw * (curHp / maxHp), 10);
        g.strokeStyle = '#3b2614';
        g.lineWidth = 1.5;
        g.strokeRect(W - 20 - bw, 38, bw, 10);
      }

      if (stageBanner > 0 && ship) {
        g.globalAlpha = clamp(stageBanner / 0.8, 0, 1);
        g.textAlign = 'center';
        g.font = `700 22px ${FONT_SERIF}`;
        g.fillStyle = '#3b2614';
        g.fillText(`第 ${stage} 幕 · ${ship.name}`, W * 0.5, H * 0.18);
        g.globalAlpha = 1;
      }

      if (hintTimer > 0 && state === 'playing') {
        g.globalAlpha = clamp(hintTimer / 1.5, 0, 0.9);
        g.textAlign = 'center';
        g.font = `600 13px ${FONT_SERIF}`;
        g.fillStyle = '#3b2614';
        g.fillText('WASD / 方向键飞行 · 空格 / 左键机枪 · B / 右键高空投弹 · 先摧毁外置炮塔破除核心护甲', W * 0.5, H - 18);
        g.globalAlpha = 1;
      }

      // Game Over brass plaque
      if (state === 'gameover') {
        g.fillStyle = 'rgba(59, 38, 20, 0.56)';
        g.fillRect(0, 0, W, H);
        const bw = Math.min(350, W - 40), bh = 192;
        const bx = (W - bw) * 0.5, by = (H - bh) * 0.5;
        g.fillStyle = '#e8d4ad';
        g.strokeStyle = '#3b2614';
        g.lineWidth = 3;
        g.fillRect(bx, by, bw, bh);
        g.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);

        g.textAlign = 'center';
        g.font = `700 25px ${FONT_SERIF}`;
        g.fillStyle = '#991b1b';
        g.fillText('双翼机坠落', W * 0.5, by + 48);
        g.font = `700 19px ${FONT_MONO}`;
        g.fillStyle = '#3b2614';
        g.fillText(`战功得分: ${score}`, W * 0.5, by + 84);
        g.font = `600 14px ${FONT_SERIF}`;
        g.fillStyle = '#b45309';
        g.fillText(`最高战功: ${bestScore} · 推进至第 ${stage} 艘飞艇`, W * 0.5, by + 116);
        g.fillStyle = '#3b2614';
        g.fillText('点击画面或按 空格 / R 重新升空', W * 0.5, by + 158);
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
