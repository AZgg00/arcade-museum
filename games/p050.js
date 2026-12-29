// p050 (#158) 双人天降金币抢夺 (2P Pixel Coin Frenzy)
// Visual Style: 16-bit黄金宝箱像素 (复古像素与CRT) | Palette: ['#1e1b4b', '#facc15', '#34d399']

export default {
  id: 'p050',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container, { pixelated: true });
    const g = view.ctx;
    let W = view.w, H = view.h;

    const STAGE_W = 640;
    const STAGE_H = 400;
    const FLOOR_Y = 352;
    const MATCH_DURATION = 60;
    const GRAVITY = 1320;

    const PLATFORMS = [
      { x: 54, y: 262, w: 164, h: 14 },
      { x: 422, y: 262, w: 164, h: 14 },
      { x: 222, y: 184, w: 196, h: 14 },
    ];

    // 16-bit crisp pixel sprite matrices (each cell = 3 logical px)
    const SPR_RUN1 = [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HSSSSSSH.',
      '.HSEESESH.',
      '..SSSSSS..',
      '.CCCCCCCC.',
      'CC.GGGG.CC',
      '...CCCC...',
      '..BB..BB..',
      '.BB....BB.',
    ];
    const SPR_RUN2 = [
      '..HHHHHH..',
      '.HHHHHHHH.',
      '.HSSSSSSH.',
      '.HSEESESH.',
      '..SSSSSS..',
      '..CCCCCC..',
      '.C.GGGG.C.',
      '...CCCC...',
      '...BB.BB..',
      '...BB..BB.',
    ];
    const SPR_DASH = [
      '...HHHHHH.',
      '..HHHHHHHH',
      '..HSSSSSSH',
      '..HSEESESH',
      '...SSSSSS.',
      'CCCCCCCCCC',
      '.CCGGGGCC.',
      '..CCCCCC..',
      '.BB...BB..',
      'BB.....BB.',
    ];
    const SPR_ANVIL = [
      '.MMMMMMMM.',
      'MMMMMMMMMM',
      '.DDDDDDDD.',
      '...DDDD...',
      '..DDDDDD..',
      '.MMMMMMMM.',
      'MMMMMMMMMM',
    ];
    const SPR_CHEST = [
      '.GGGGGGGG.',
      'GBBBBBBBBG',
      'GBBYYYYBBG',
      'GGGGYYGGGG',
      'GBBBBBBBBG',
      'GBBBBBBBBG',
      '.GGGGGGGG.',
    ];
    const SPR_MAGNET = [
      'RR....RR',
      'RR....RR',
      'SS....SS',
      'SS....SS',
      'SS....SS',
      '.SS..SS.',
      '..SSSS..',
    ];

    const keys = new Set();
    let scale = 1, offX = 0, offY = 0;
    let phase = 'ready'; // 'ready' | 'playing' | 'overtime' | 'gameover'
    let stateTimer = 0;
    let timeLeft = MATCH_DURATION;
    let spawnTimer = 0;
    let anvilTimer = 2.6;
    let specialTimer = 6.5;
    let hitstop = 0;
    let shake = 0;
    let winnerIdx = -1;
    let players = [];
    let items = [];
    let anvils = [];
    let particles = [];
    let floaters = [];
    let ghosts = [];

    function updateViewport() {
      scale = Math.min(W / STAGE_W, H / STAGE_H);
      offX = Math.floor((W - STAGE_W * scale) * 0.5);
      offY = Math.floor((H - STAGE_H * scale) * 0.5);
    }

    function makePlayer(id) {
      const isP1 = id === 0;
      return {
        id,
        name: isP1 ? 'P1' : 'P2',
        mainColor: isP1 ? '#34d399' : '#f43f5e',
        hatColor: isP1 ? '#10b981' : '#e11d48',
        trimColor: '#facc15',
        x: isP1 ? 140 : STAGE_W - 140,
        y: FLOOR_Y - 30,
        w: 30,
        h: 30,
        vx: 0,
        vy: 0,
        dir: isP1 ? 1 : -1,
        onGround: true,
        coyote: 0.1,
        jumpBuf: 0,
        dropT: 0,
        shoveT: 0,
        shoveCd: 0,
        shoveHit: false,
        stunT: 0,
        flatT: 0,
        invulnT: 0,
        magnetT: 0,
        score: 0,
        coinsGrabbed: 0,
        shovesLanded: 0,
        animT: 0,
      };
    }

    function resetGame() {
      players = [makePlayer(0), makePlayer(1)];
      items = [];
      anvils = [];
      particles = [];
      floaters = [];
      ghosts = [];
      timeLeft = MATCH_DURATION;
      spawnTimer = 0.25;
      anvilTimer = 2.5;
      specialTimer = 5.5;
      hitstop = 0;
      shake = 0;
      winnerIdx = -1;
      phase = 'ready';
      stateTimer = 1.25;
      ctx.reportState('playing');
      ctx.audio.sfx('click', 'retro');
      // Seed a few starter coins so action starts immediately
      for (let i = 0; i < 6; i++) {
        spawnLoot('coin', 90 + i * 92, 48 + (i % 2) * 28);
      }
      updateHud();
    }

    function updateHud() {
      const tStr = Math.ceil(Math.max(0, timeLeft));
      const tag = phase === 'overtime' ? '加时' : (timeLeft <= 15 && phase === 'playing' ? '🔥狂热' : '倒计时');
      ctx.setHudInfo(`P1 💰${players[0].score}  ｜  ${tag} ${tStr}s  ｜  💰${players[1].score} P2`);
    }

    function spawnParticles(x, y, color, count = 8, speed = 170, life = 0.45) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.8);
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 45,
          sz: 3 + Math.floor(Math.random() * 4),
          color,
          life,
          maxLife: life,
        });
      }
    }

    function addFloater(x, y, text, color = '#facc15') {
      floaters.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
    }

    function spawnLoot(kind, x, y, vx = 0, vy = 0, noPickupId = -1, noPickupT = 0) {
      const value = kind === 'chest' ? 80 : (kind === 'diamond' ? 35 : (kind === 'coin' ? 10 : 0));
      const r = kind === 'chest' ? 13 : (kind === 'magnet' ? 12 : (kind === 'diamond' ? 10 : 9));
      items.push({
        kind,
        x, y, vx, vy, r, value,
        bounces: 0,
        grounded: false,
        life: kind === 'chest' ? 9.5 : 8.0,
        spin: Math.random() * Math.PI * 2,
        noPickupId,
        noPickupT,
      });
    }

    function spawnAnvil(targetX = null) {
      const x = targetX !== null
        ? clamp(targetX + (Math.random() - 0.5) * 70, 56, STAGE_W - 56)
        : 56 + Math.random() * (STAGE_W - 112);
      anvils.push({
        x,
        y: 34,
        vy: 0,
        warnT: timeLeft <= 15 ? 0.78 : 0.94,
        falling: false,
        landedT: 0,
        hitSet: new Set(),
      });
      ctx.audio.playTone(760, 0.06, 'square', 0.14, 540);
    }

    function spillCoins(victim, count, attackerId = -1) {
      const actual = Math.min(count, Math.floor(victim.score / 10));
      if (actual <= 0) return 0;
      victim.score -= actual * 10;
      for (let i = 0; i < actual; i++) {
        const ang = -Math.PI * 0.78 + (i / Math.max(1, actual - 1)) * Math.PI * 0.56 + (Math.random() - 0.5) * 0.25;
        const sp = 180 + Math.random() * 140;
        spawnLoot(
          'coin',
          victim.x + victim.w * 0.5,
          victim.y + 6,
          Math.cos(ang) * sp,
          Math.sin(ang) * sp - 90,
          victim.id,
          attackerId >= 0 ? 0.62 : 0.55
        );
      }
      return actual * 10;
    }

    function startShove(p) {
      if (p.shoveCd > 0 || p.stunT > 0) return;
      p.shoveT = 0.20;
      p.shoveCd = 0.88;
      p.shoveHit = false;
      p.vx = p.dir * 540;
      p.vy = Math.min(p.vy, -35);
      spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.6, p.mainColor, 7, 130, 0.28);
      ctx.audio.playTone(240, 0.11, 'square', 0.2, 420);
    }

    function onKeyDown(e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const fresh = !keys.has(e.code);
      keys.add(e.code);

      if (phase === 'gameover' && fresh && (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space')) {
        resetGame();
        return;
      }

      if ((phase === 'playing' || phase === 'overtime') && fresh) {
        if (e.code === 'KeyW') players[0].jumpBuf = 0.12;
        if (e.code === 'KeyS') players[0].dropT = 0.22;
        if (e.code === 'KeyF') startShove(players[0]);

        if (e.code === 'ArrowUp') players[1].jumpBuf = 0.12;
        if (e.code === 'ArrowDown') players[1].dropT = 0.22;
        if (e.code === 'Enter') startShove(players[1]);
      }
    }

    function onKeyUp(e) {
      keys.delete(e.code);
    }

    ctx.onKey(onKeyDown, 'keydown');
    ctx.onKey(onKeyUp, 'keyup');

    const onPointerDown = () => {
      if (phase === 'gameover') resetGame();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      updateViewport();
    });

    function updatePlayer(p, dt) {
      p.coyote = Math.max(0, p.coyote - dt);
      p.jumpBuf = Math.max(0, p.jumpBuf - dt);
      p.dropT = Math.max(0, p.dropT - dt);
      p.shoveCd = Math.max(0, p.shoveCd - dt);
      p.stunT = Math.max(0, p.stunT - dt);
      p.flatT = Math.max(0, p.flatT - dt);
      p.invulnT = Math.max(0, p.invulnT - dt);
      p.magnetT = Math.max(0, p.magnetT - dt);

      const left = p.id === 0 ? keys.has('KeyA') : keys.has('ArrowLeft');
      const right = p.id === 0 ? keys.has('KeyD') : keys.has('ArrowRight');
      const move = (right ? 1 : 0) - (left ? 1 : 0);

      if (p.shoveT > 0) {
        p.shoveT -= dt;
        p.vx = p.dir * 520;
        ghosts.push({ x: p.x, y: p.y, dir: p.dir, color: p.mainColor, life: 0.16, maxLife: 0.16 });
      } else if (p.stunT > 0) {
        p.vx *= Math.max(0, 1 - 4.5 * dt);
      } else {
        if (move !== 0) {
          p.dir = move;
          const accel = p.onGround ? 1950 : 1350;
          p.vx += move * accel * dt;
          p.vx = clamp(p.vx, -275, 275);
          p.animT += dt * 11;
        } else {
          const drag = p.onGround ? 15 : 4.5;
          p.vx *= Math.max(0, 1 - drag * dt);
          if (Math.abs(p.vx) < 8) p.vx = 0;
        }

        if (p.jumpBuf > 0 && p.coyote > 0) {
          p.vy = -518;
          p.onGround = false;
          p.coyote = 0;
          p.jumpBuf = 0;
          spawnParticles(p.x + p.w * 0.5, p.y + p.h, '#e2e8f0', 5, 85, 0.25);
          ctx.audio.sfx('jump', 'retro');
        }
      }

      const prevBottom = p.y + p.h;
      p.vy = Math.min(780, p.vy + GRAVITY * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Arena side walls
      if (p.x < 24) {
        p.x = 24;
        if (p.stunT > 0) p.vx = Math.abs(p.vx) * 0.55;
        else p.vx = 0;
      } else if (p.x + p.w > STAGE_W - 24) {
        p.x = STAGE_W - 24 - p.w;
        if (p.stunT > 0) p.vx = -Math.abs(p.vx) * 0.55;
        else p.vx = 0;
      }

      // Semi-solid platform landing
      p.onGround = false;
      if (p.vy >= 0 && p.dropT <= 0) {
        for (let i = 0; i < PLATFORMS.length; i++) {
          const pl = PLATFORMS[i];
          if (
            p.x + p.w - 4 > pl.x &&
            p.x + 4 < pl.x + pl.w &&
            prevBottom <= pl.y + 6 &&
            p.y + p.h >= pl.y
          ) {
            p.y = pl.y - p.h;
            p.vy = 0;
            p.onGround = true;
            p.coyote = 0.1;
            break;
          }
        }
      }

      // Solid stone floor
      if (p.y + p.h >= FLOOR_Y) {
        p.y = FLOOR_Y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.coyote = 0.1;
      }
    }

    function resolvePlayerCollisions() {
      const a = players[0], b = players[1];
      const dx = (b.x + b.w * 0.5) - (a.x + a.w * 0.5);
      const dy = (b.y + b.h * 0.5) - (a.y + a.h * 0.5);
      if (Math.abs(dx) >= 28 || Math.abs(dy) >= 28) return;

      const aShove = a.shoveT > 0 && !a.shoveHit;
      const bShove = b.shoveT > 0 && !b.shoveHit;

      if (aShove && bShove) {
        // Mutual Clash!
        a.shoveHit = b.shoveHit = true;
        a.shoveT = b.shoveT = 0;
        const dir = dx >= 0 ? 1 : -1;
        a.vx = -dir * 320;
        b.vx = dir * 320;
        a.vy = b.vy = -180;
        hitstop = 0.06;
        shake = 10;
        const mx = (a.x + b.x + a.w) * 0.5;
        const my = (a.y + b.y + a.h) * 0.5;
        spawnParticles(mx, my, '#facc15', 16, 220, 0.45);
        addFloater(mx, my - 22, '猛烈拼撞!', '#facc15');
        ctx.audio.sfx('hit', 'retro');
        return;
      }

      if (aShove || bShove) {
        const atk = aShove ? a : b;
        const vic = aShove ? b : a;
        if (vic.invulnT > 0) return;
        atk.shoveHit = true;
        atk.shovesLanded++;
        const pushDir = atk.dir;
        vic.vx = pushDir * 440;
        vic.vy = -275;
        vic.stunT = 0.58;
        vic.invulnT = 0.65;
        vic.shoveT = 0;
        atk.vx = -pushDir * 120;
        hitstop = 0.065;
        shake = 11;

        const lost = spillCoins(vic, 4, atk.id);
        const mx = vic.x + vic.w * 0.5;
        const my = vic.y;
        spawnParticles(mx, my + 12, '#facc15', 16, 220, 0.48);
        addFloater(mx, my - 12, lost > 0 ? `撞飞! -${lost}` : '撞飞!', atk.mainColor);
        ctx.audio.sfx('hit', 'retro');
        updateHud();
        return;
      }

      // Gentle body separation
      const sign = dx >= 0 ? 1 : -1;
      const push = (28 - Math.abs(dx)) * 0.4;
      a.x -= sign * push;
      b.x += sign * push;
    }

    function updateItems(dt) {
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.life -= dt;
        it.spin += dt * 7;
        if (it.noPickupT > 0) it.noPickupT -= dt;
        if (it.life <= 0) {
          items.splice(i, 1);
          continue;
        }

        // Magnet attraction for coins & diamonds
        if (it.kind === 'coin' || it.kind === 'diamond') {
          let pulled = false;
          for (const p of players) {
            if (p.magnetT <= 0 || p.stunT > 0) continue;
            if (it.noPickupId === p.id && it.noPickupT > 0) continue;
            const px = p.x + p.w * 0.5;
            const py = p.y + p.h * 0.5;
            const d = Math.hypot(px - it.x, py - it.y);
            if (d < 195 && d > 1) {
              const pullSp = 430;
              it.vx = lerp(it.vx, ((px - it.x) / d) * pullSp, clamp(dt * 9, 0, 1));
              it.vy = lerp(it.vy, ((py - it.y) / d) * pullSp, clamp(dt * 9, 0, 1));
              it.grounded = false;
              pulled = true;
            }
          }
          if (!pulled && !it.grounded) {
            it.vy += (it.kind === 'diamond' ? 560 : 420) * dt;
          }
        } else if (!it.grounded) {
          it.vy += (it.kind === 'chest' ? 480 : 340) * dt;
        }

        const prevY = it.y;
        it.x += it.vx * dt;
        it.y += it.vy * dt;

        if (it.x < 30) { it.x = 30; it.vx = Math.abs(it.vx) * 0.7; }
        if (it.x > STAGE_W - 30) { it.x = STAGE_W - 30; it.vx = -Math.abs(it.vx) * 0.7; }

        // Land on semi-solid platforms
        if (it.vy > 0) {
          for (let k = 0; k < PLATFORMS.length; k++) {
            const pl = PLATFORMS[k];
            if (it.x > pl.x + 2 && it.x < pl.x + pl.w - 2 && prevY + it.r <= pl.y + 6 && it.y + it.r >= pl.y) {
              it.y = pl.y - it.r;
              if (it.bounces < 1) {
                it.vy = -it.vy * 0.42;
                it.vx *= 0.72;
                it.bounces++;
              } else {
                it.vy = 0;
                it.vx *= 0.8;
                it.grounded = true;
              }
              break;
            }
          }
        }

        // Land on floor
        if (it.y + it.r >= FLOOR_Y) {
          it.y = FLOOR_Y - it.r;
          if (it.bounces < 1 && Math.abs(it.vy) > 90) {
            it.vy = -it.vy * 0.44;
            it.vx *= 0.74;
            it.bounces++;
          } else {
            it.vy = 0;
            it.vx *= 0.82;
            it.grounded = true;
          }
        }

        // Pickup check
        let picked = false;
        for (const p of players) {
          if (p.stunT > 0.2) continue;
          if (it.noPickupId === p.id && it.noPickupT > 0) continue;
          const px = p.x + p.w * 0.5;
          const py = p.y + p.h * 0.5;
          if (Math.hypot(px - it.x, py - it.y) < it.r + 17) {
            picked = true;
            if (it.kind === 'magnet') {
              p.magnetT = 6.5;
              spawnParticles(it.x, it.y, '#38bdf8', 14, 180, 0.45);
              addFloater(px, p.y - 10, '吸金磁铁!', '#38bdf8');
              ctx.audio.playTone(520, 0.14, 'square', 0.22, 1040);
            } else {
              p.score += it.value;
              p.coinsGrabbed++;
              const col = it.kind === 'diamond' ? '#34d399' : '#facc15';
              spawnParticles(it.x, it.y, col, it.kind === 'chest' ? 22 : 9, it.kind === 'chest' ? 230 : 140, 0.45);
              addFloater(px, p.y - 10, it.kind === 'chest' ? `宝箱 +${it.value}!` : `+${it.value}`, col);
              if (it.kind === 'chest') {
                shake = Math.max(shake, 6);
                ctx.audio.sfx('win', 'retro');
                // Fountain of 4 bonus coins
                for (let b = 0; b < 4; b++) {
                  const a = -Math.PI * 0.82 + b * 0.54;
                  spawnLoot('coin', it.x, it.y - 6, Math.cos(a) * 190, Math.sin(a) * 230 - 60);
                }
              } else if (it.kind === 'diamond') {
                ctx.audio.playTone(880, 0.08, 'square', 0.2, 1560);
              } else {
                ctx.audio.sfx('coin', 'retro');
              }
              updateHud();
            }
            break;
          }
        }
        if (picked) items.splice(i, 1);
      }
    }

    function updateAnvils(dt) {
      for (let i = anvils.length - 1; i >= 0; i--) {
        const av = anvils[i];
        if (!av.falling) {
          av.warnT -= dt;
          if (av.warnT <= 0) {
            av.falling = true;
            av.vy = 180;
          }
          continue;
        }
        if (av.landedT > 0) {
          av.landedT -= dt;
          if (av.landedT <= 0) anvils.splice(i, 1);
          continue;
        }

        av.vy = Math.min(820, av.vy + 1150 * dt);
        av.y += av.vy * dt;

        // Check player bonk
        for (const p of players) {
          if (av.hitSet.has(p.id) || p.invulnT > 0) continue;
          const px = p.x + p.w * 0.5;
          const py = p.y + p.h * 0.5;
          if (Math.abs(px - av.x) < 22 && Math.abs(py - av.y) < 22) {
            av.hitSet.add(p.id);
            p.stunT = 1.05;
            p.flatT = 0.72;
            p.invulnT = 1.15;
            p.shoveT = 0;
            p.vx = (px >= av.x ? 1 : -1) * 160;
            p.vy = -120;
            hitstop = 0.07;
            shake = 12;
            const lost = spillCoins(p, 5);
            spawnParticles(px, py, '#f43f5e', 18, 220, 0.55);
            addFloater(px, p.y - 16, lost > 0 ? `铁砧砸晕! -${lost}` : '铁砧砸晕!', '#fb7185');
            ctx.audio.sfx('explosion');
            updateHud();
          }
        }

        if (av.y + 11 >= FLOOR_Y) {
          av.y = FLOOR_Y - 11;
          av.landedT = 0.34;
          shake = Math.max(shake, 5.5);
          spawnParticles(av.x, FLOOR_Y - 2, '#94a3b8', 10, 150, 0.36);
          ctx.audio.playTone(130, 0.14, 'sawtooth', 0.25, 55);
        }
      }
    }

    function updateSpawners(dt) {
      const fever = timeLeft <= 15 || phase === 'overtime';

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = fever ? 0.28 : (timeLeft <= 38 ? 0.44 : 0.58);
        const x = 44 + Math.random() * (STAGE_W - 88);
        const roll = Math.random();
        const kind = roll < (fever ? 0.24 : 0.15) ? 'diamond' : 'coin';
        spawnLoot(kind, x, 14, (Math.random() - 0.5) * 42, 40);
      }

      specialTimer -= dt;
      if (specialTimer <= 0) {
        specialTimer = fever ? 4.4 : 6.8;
        const x = 110 + Math.random() * (STAGE_W - 220);
        const kind = Math.random() < 0.52 ? 'chest' : 'magnet';
        spawnLoot(kind, x, 12, 0, 20);
        addFloater(x, 42, kind === 'chest' ? '★ 黄金宝箱降临!' : '🧲 吸金磁铁!', '#facc15');
        ctx.audio.sfx('bell');
      }

      anvilTimer -= dt;
      if (anvilTimer <= 0) {
        anvilTimer = fever ? 2.1 : (timeLeft <= 38 ? 2.9 : 3.7);
        const target = players[Math.random() < 0.5 ? 0 : 1];
        spawnAnvil(Math.random() < 0.65 ? target.x + target.w * 0.5 : null);
      }
    }

    function finishMatch() {
      phase = 'gameover';
      winnerIdx = players[0].score >= players[1].score ? 0 : 1;
      const winScore = players[winnerIdx].score;
      ctx.reportScore(winScore);
      ctx.reportState('won');
      ctx.audio.sfx('win', 'retro');
      updateHud();
    }

    function update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.life -= dt;
        f.y -= 34 * dt;
        if (f.life <= 0) floaters.splice(i, 1);
      }
      for (let i = ghosts.length - 1; i >= 0; i--) {
        ghosts[i].life -= dt;
        if (ghosts[i].life <= 0) ghosts.splice(i, 1);
      }

      shake = Math.max(0, shake - dt * 30);
      if (hitstop > 0) {
        hitstop -= dt;
        return;
      }

      if (phase === 'ready') {
        stateTimer -= dt;
        if (stateTimer <= 0) {
          phase = 'playing';
          ctx.audio.sfx('bell');
        }
        return;
      }

      if (phase === 'gameover') return;

      const prevSec = Math.ceil(timeLeft);
      timeLeft -= dt;
      const curSec = Math.ceil(Math.max(0, timeLeft));
      if (curSec !== prevSec) {
        updateHud();
        if (curSec <= 5 && curSec > 0) ctx.audio.playTone(880, 0.06, 'square', 0.16);
      }

      if (timeLeft <= 0) {
        if (players[0].score === players[1].score) {
          phase = 'overtime';
          timeLeft = 10;
          addFloater(STAGE_W * 0.5, 110, '平分! +10秒加时决胜!', '#facc15');
          ctx.audio.sfx('bell');
          updateHud();
        } else {
          timeLeft = 0;
          finishMatch();
          return;
        }
      }

      updateSpawners(dt);
      updatePlayer(players[0], dt);
      updatePlayer(players[1], dt);
      resolvePlayerCollisions();
      updateItems(dt);
      updateAnvils(dt);
    }

    function drawPixelMatrix(matrix, x, y, px, palette, flipX = false, squashY = 1) {
      const rows = matrix.length;
      const cols = matrix[0].length;
      const ph = px * squashY;
      const yBase = y + rows * px * (1 - squashY);
      for (let r = 0; r < rows; r++) {
        const line = matrix[r];
        for (let c = 0; c < cols; c++) {
          const ch = line[c];
          const col = palette[ch];
          if (!col) continue;
          const dc = flipX ? cols - 1 - c : c;
          g.fillStyle = col;
          g.fillRect(Math.floor(x + dc * px), Math.floor(yBase + r * ph), Math.ceil(px), Math.ceil(ph));
        }
      }
    }

    function drawBackground(t) {
      const fever = (phase === 'playing' && timeLeft <= 15) || phase === 'overtime';
      // Deep 16-bit indigo treasury backdrop across full canvas
      g.fillStyle = fever ? '#2b134d' : '#1e1b4b';
      g.fillRect(0, 0, W, H);

      // Subtle brick stonework pattern
      g.fillStyle = fever ? 'rgba(250, 204, 21, 0.05)' : 'rgba(99, 102, 241, 0.09)';
      const bw = 36, bh = 18;
      for (let y = 0; y < H; y += bh) {
        const rowOff = (Math.floor(y / bh) % 2) * (bw * 0.5);
        for (let x = -bw; x < W + bw; x += bw) {
          g.fillRect(x + rowOff, y, bw - 2, bh - 2);
        }
      }

      // Stage interior
      g.save();
      g.translate(offX, offY);
      g.scale(scale, scale);

      // Treasury archways & flickering torches
      for (const tx of [92, 320, 548]) {
        g.fillStyle = '#151238';
        g.fillRect(tx - 34, 72, 68, FLOOR_Y - 72);
        g.fillStyle = '#312e81';
        g.fillRect(tx - 34, 72, 68, 6);
        // Torch sconce + animated pixel flame
        g.fillStyle = '#78350f';
        g.fillRect(tx - 3, 128, 6, 16);
        const flick = Math.floor(Math.sin(t * 14 + tx) * 2);
        g.fillStyle = '#f97316';
        g.fillRect(tx - 6, 114 + flick, 12, 14);
        g.fillStyle = '#facc15';
        g.fillRect(tx - 3, 118 + flick, 6, 9);
        // Warm glow halo
        g.fillStyle = 'rgba(250, 204, 21, 0.08)';
        g.beginPath();
        g.arc(tx, 122, 42 + flick * 2, 0, Math.PI * 2);
        g.fill();
      }

      // Decorative background treasure mound silhouettes
      g.fillStyle = 'rgba(250, 204, 21, 0.12)';
      g.fillRect(46, FLOOR_Y - 14, 52, 14);
      g.fillRect(54, FLOOR_Y - 22, 36, 8);
      g.fillRect(STAGE_W - 98, FLOOR_Y - 14, 52, 14);
      g.fillRect(STAGE_W - 90, FLOOR_Y - 22, 36, 8);

      // Left & Right golden castle columns
      g.fillStyle = '#312e81';
      g.fillRect(0, 0, 24, STAGE_H);
      g.fillRect(STAGE_W - 24, 0, 24, STAGE_H);
      g.fillStyle = '#facc15';
      g.fillRect(20, 0, 4, STAGE_H);
      g.fillRect(STAGE_W - 24, 0, 4, STAGE_H);

      // Platforms (16-bit golden-trimmed wood/stone)
      for (const pl of PLATFORMS) {
        g.fillStyle = '#0f0d2b';
        g.fillRect(pl.x, pl.y + 4, pl.w, pl.h);
        g.fillStyle = '#92400e';
        g.fillRect(pl.x, pl.y, pl.w, pl.h);
        g.fillStyle = '#facc15';
        g.fillRect(pl.x, pl.y, pl.w, 4);
        g.fillStyle = '#fde047';
        for (let rx = pl.x + 8; rx < pl.x + pl.w - 8; rx += 22) {
          g.fillRect(rx, pl.y + 7, 5, 4);
        }
      }

      // Castle stone floor
      g.fillStyle = '#312e81';
      g.fillRect(0, FLOOR_Y, STAGE_W, STAGE_H - FLOOR_Y);
      g.fillStyle = '#34d399';
      g.fillRect(24, FLOOR_Y, STAGE_W - 48, 4);
      g.fillStyle = '#1e1b4b';
      for (let fx = 28; fx < STAGE_W - 28; fx += 32) {
        g.fillRect(fx, FLOOR_Y + 8, 28, 12);
        g.fillRect(fx + 14, FLOOR_Y + 24, 28, 12);
      }

      g.restore();
    }

    function drawItems(t) {
      for (const it of items) {
        // Blink when about to expire
        if (it.life < 1.6 && Math.floor(t * 14) % 2 === 0) continue;

        if (it.kind === 'coin') {
          const wScale = Math.max(0.28, Math.abs(Math.cos(it.spin)));
          const rw = Math.max(4, Math.round(14 * wScale));
          const x = Math.round(it.x - rw * 0.5);
          const y = Math.round(it.y - 8);
          g.fillStyle = '#b45309';
          g.fillRect(x - 1, y - 1, rw + 2, 18);
          g.fillStyle = '#facc15';
          g.fillRect(x, y, rw, 16);
          if (rw > 6) {
            g.fillStyle = '#fef08a';
            g.fillRect(x + 2, y + 2, Math.max(2, rw - 6), 12);
          }
        } else if (it.kind === 'diamond') {
          const x = Math.round(it.x), y = Math.round(it.y);
          g.fillStyle = '#065f46';
          g.fillRect(x - 9, y - 4, 18, 8);
          g.fillStyle = '#34d399';
          g.fillRect(x - 7, y - 6, 14, 12);
          g.fillRect(x - 4, y - 9, 8, 18);
          g.fillStyle = '#d1fae5';
          g.fillRect(x - 3, y - 5, 4, 5);
        } else if (it.kind === 'chest') {
          // Golden beam behind chest
          g.fillStyle = 'rgba(250, 204, 21, 0.18)';
          g.fillRect(it.x - 14, 0, 28, it.y + 10);
          drawPixelMatrix(SPR_CHEST, it.x - 15, it.y - 11, 3, {
            G: '#facc15', B: '#92400e', Y: '#fef08a',
          });
        } else if (it.kind === 'magnet') {
          const bob = Math.sin(t * 8 + it.spin) * 2;
          drawPixelMatrix(SPR_MAGNET, it.x - 12, it.y - 11 + bob, 3, {
            R: '#f43f5e', S: '#e2e8f0',
          });
        }
      }
    }

    function drawAnvils(t) {
      for (const av of anvils) {
        if (!av.falling) {
          const blink = Math.floor(t * 18) % 2 === 0;
          g.save();
          g.strokeStyle = blink ? 'rgba(244, 63, 94, 0.65)' : 'rgba(250, 204, 21, 0.35)';
          g.lineWidth = 2;
          g.setLineDash([6, 6]);
          g.beginPath();
          g.moveTo(av.x, 42);
          g.lineTo(av.x, FLOOR_Y);
          g.stroke();
          g.setLineDash([]);

          // Pixel warning box
          g.fillStyle = blink ? '#f43f5e' : '#991b1b';
          g.fillRect(av.x - 14, 12, 28, 24);
          g.strokeStyle = '#facc15';
          g.lineWidth = 2;
          g.strokeRect(av.x - 14, 12, 28, 24);
          g.fillStyle = '#ffffff';
          g.font = 'bold 16px monospace';
          g.textAlign = 'center';
          g.fillText('!', av.x, 30);
          g.restore();
        } else {
          drawPixelMatrix(SPR_ANVIL, av.x - 15, av.y - 11, 3, {
            M: '#94a3b8', D: '#334155',
          });
        }
      }
    }

    function drawPlayer(p, t) {
      const keyPfx = p.id === 0 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.2, 180) : p.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.2, 180) : p.y;

      // Magnet aura
      if (p.magnetT > 0) {
        g.save();
        g.strokeStyle = Math.floor(t * 12) % 2 === 0 ? 'rgba(56,189,248,0.65)' : 'rgba(250,204,21,0.65)';
        g.lineWidth = 2;
        g.setLineDash([5, 5]);
        g.beginPath();
        g.arc(vx + p.w * 0.5, vy + p.h * 0.5, 24 + Math.sin(t * 10) * 3, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      const spr = p.shoveT > 0
        ? SPR_DASH
        : (Math.abs(p.vx) > 20 && Math.floor(p.animT) % 2 === 0 ? SPR_RUN1 : SPR_RUN2);
      const squashY = p.flatT > 0 ? 0.45 : 1;

      const blinkSkip = p.invulnT > 0 && p.stunT <= 0 && Math.floor(t * 20) % 2 === 0;
      if (!blinkSkip) {
        drawPixelMatrix(
          spr,
          vx,
          vy,
          3,
          {
            H: p.hatColor,
            S: '#fde68a',
            E: '#0f172a',
            C: p.mainColor,
            G: p.trimColor,
            B: '#1e293b',
          },
          p.dir < 0,
          squashY
        );
      }

      // Dizzy pixel stars when stunned
      if (p.stunT > 0) {
        for (let k = 0; k < 3; k++) {
          const ang = t * 9 + k * (Math.PI * 2 / 3);
          const sx = vx + p.w * 0.5 + Math.cos(ang) * 14;
          const sy = vy - 8 + Math.sin(ang) * 4;
          g.fillStyle = '#facc15';
          g.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
        }
      }

      // Leader golden crown
      const isLeader = p.score > players[1 - p.id].score && p.score > 0;
      if (isLeader) {
        const cx = Math.round(vx + p.w * 0.5);
        const cy = Math.round(vy - 11);
        g.fillStyle = '#facc15';
        g.fillRect(cx - 7, cy + 3, 14, 4);
        g.fillRect(cx - 7, cy, 3, 3);
        g.fillRect(cx - 1, cy - 1, 3, 4);
        g.fillRect(cx + 4, cy, 3, 3);
      }

      // Shove cooldown tiny pixel bar beneath feet
      if (p.shoveCd > 0) {
        const frac = 1 - clamp(p.shoveCd / 0.88, 0, 1);
        g.fillStyle = '#0f172a';
        g.fillRect(vx + 3, vy + p.h + 2, 24, 3);
        g.fillStyle = p.mainColor;
        g.fillRect(vx + 3, vy + p.h + 2, Math.round(24 * frac), 3);
      }

      // Crisp P1 / P2 tag
      g.fillStyle = p.mainColor;
      g.font = 'bold 10px monospace';
      g.textAlign = 'center';
      g.fillText(p.name, vx + p.w * 0.5, vy - (isLeader ? 15 : 4));
    }

    function drawStageHUD(t) {
      const fever = (phase === 'playing' && timeLeft <= 15) || phase === 'overtime';

      // Top pixel HUD bar inside stage
      g.fillStyle = 'rgba(15, 13, 43, 0.88)';
      g.fillRect(30, 8, STAGE_W - 60, 38);
      g.strokeStyle = fever ? '#facc15' : '#4f46e5';
      g.lineWidth = 2;
      g.strokeRect(30, 8, STAGE_W - 60, 38);

      // P1 score
      g.textAlign = 'left';
      g.font = 'bold 16px monospace';
      g.fillStyle = '#34d399';
      g.fillText(`P1 💰 ${players[0].score}`, 44, 32);

      // Timer center
      g.textAlign = 'center';
      const tText = phase === 'overtime' ? `加时 ${timeLeft.toFixed(1)}s` : `${Math.ceil(Math.max(0, timeLeft))}s`;
      g.fillStyle = fever && Math.floor(t * 8) % 2 === 0 ? '#f43f5e' : '#facc15';
      g.font = 'bold 18px monospace';
      g.fillText(tText, STAGE_W * 0.5, 29);
      if (fever) {
        g.font = 'bold 9px monospace';
        g.fillStyle = '#fde047';
        g.fillText(phase === 'overtime' ? 'OVERTIME!' : 'FEVER x2!', STAGE_W * 0.5, 41);
      }

      // P2 score
      g.textAlign = 'right';
      g.font = 'bold 16px monospace';
      g.fillStyle = '#fb7185';
      g.fillText(`${players[1].score} 💰 P2`, STAGE_W - 44, 32);

      // Bottom control legend
      g.textAlign = 'center';
      g.font = 'bold 11px monospace';
      g.fillStyle = '#cbd5e1';
      g.fillText('P1: A/D移 W跳 S下穿 F推撞  ｜  P2: J/L移 I跳 K下穿 O/回车推撞', STAGE_W * 0.5, STAGE_H - 12);
    }

    function drawOverlay() {
      if (phase === 'playing' || phase === 'overtime') return;
      g.save();
      const bw = 420, bh = phase === 'gameover' ? 168 : 106;
      const bx = (STAGE_W - bw) * 0.5;
      const by = (STAGE_H - bh) * 0.5 - 8;

      g.fillStyle = 'rgba(15, 13, 43, 0.94)';
      g.fillRect(bx, by, bw, bh);
      g.strokeStyle = '#facc15';
      g.lineWidth = 3;
      g.strokeRect(bx, by, bw, bh);
      g.strokeStyle = '#34d399';
      g.lineWidth = 1;
      g.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);

      g.textAlign = 'center';
      if (phase === 'ready') {
        g.fillStyle = '#facc15';
        g.font = 'bold 26px monospace';
        g.fillText('天降金币抢夺战!', STAGE_W * 0.5, by + 46);
        g.fillStyle = '#34d399';
        g.font = 'bold 13px monospace';
        g.fillText('抢宝箱 · 躲铁砧 · 用推撞抢走对手金币!', STAGE_W * 0.5, by + 78);
      } else {
        const win = players[winnerIdx];
        g.fillStyle = win.mainColor;
        g.font = 'bold 26px monospace';
        g.fillText(`🏆 ${win.name} 荣登大富翁!`, STAGE_W * 0.5, by + 44);
        g.fillStyle = '#facc15';
        g.font = 'bold 18px monospace';
        g.fillText(`P1 💰${players[0].score}  VS  💰${players[1].score} P2`, STAGE_W * 0.5, by + 80);
        g.fillStyle = '#cbd5e1';
        g.font = '12px monospace';
        g.fillText(
          `抢宝数 P1:${players[0].coinsGrabbed} / P2:${players[1].coinsGrabbed}  ·  推撞命中 P1:${players[0].shovesLanded} / P2:${players[1].shovesLanded}`,
          STAGE_W * 0.5,
          by + 110
        );
        g.fillStyle = '#fde047';
        g.font = 'bold 13px monospace';
        g.fillText('按 F / O / 回车 / 空格 或 点击屏幕 再战一局!', STAGE_W * 0.5, by + 144);
      }
      g.restore();
    }

    function drawCRTScanlines() {
      g.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (let y = 0; y < H; y += 3) {
        g.fillRect(0, y, W, 1);
      }
      const vig = g.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(5,3,18,0.48)');
      g.fillStyle = vig;
      g.fillRect(0, 0, W, H);
    }

    function render(t) {
      g.imageSmoothingEnabled = false;
      drawBackground(t);

      g.save();
      const sx = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      g.translate(offX + sx, offY + sy);
      g.scale(scale, scale);

      // Dash pixel afterimages
      for (const gh of ghosts) {
        g.globalAlpha = (gh.life / gh.maxLife) * 0.45;
        g.fillStyle = gh.color;
        g.fillRect(Math.round(gh.x + 3), Math.round(gh.y + 4), 24, 24);
      }
      g.globalAlpha = 1;

      drawItems(t);
      drawAnvils(t);
      drawPlayer(players[0], t);
      drawPlayer(players[1], t);

      // Pixel particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
      }
      g.globalAlpha = 1;

      // Floating popups
      for (const f of floaters) {
        g.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        g.font = 'bold 13px monospace';
        g.textAlign = 'center';
        g.fillStyle = '#0f0d2b';
        g.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
        g.fillStyle = f.color;
        g.fillText(f.text, Math.round(f.x), Math.round(f.y));
      }
      g.globalAlpha = 1;

      drawStageHUD(t);
      drawOverlay();
      g.restore();

      drawCRTScanlines();
    }

    updateViewport();
    resetGame();

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      restart() {
        resetGame();
      },
      destroy() {
        keys.clear();
      },
    };
  },
};
