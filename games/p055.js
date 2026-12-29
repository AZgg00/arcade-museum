// p055 (#163) 双人西部酒馆掩体战 (2P Saloon Cover Shootout)
// Visual Style: 复古像素西部酒馆 (复古像素与CRT) | Palette: ['#3b2416', '#f59e0b', '#ef4444']

export default {
  id: 'p055',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container, { pixelated: true });
    const g = view.ctx;
    let W = view.w;
    let H = view.h;

    const SW = 640;
    const SH = 380;
    const FLOOR_Y = 308;
    const WIN_ROUNDS = 3;
    const MAX_HP = 4;
    const MAX_AMMO = 6;

    const PAL = {
      darkWood: '#3b2416',
      midWood: '#5c3620',
      lightWood: '#8c5330',
      plankLine: '#27150b',
      amber: '#f59e0b',
      gold: '#fbbf24',
      cream: '#fef3c7',
      crimson: '#ef4444',
      darkRed: '#991b1b',
      sunsetTop: '#451a03',
      sunsetMid: '#b45309',
      sunsetLow: '#ef4444',
      steel: '#cbd5e1',
      darkSteel: '#475569',
      p1Main: '#f59e0b',
      p1Dark: '#92400e',
      p2Main: '#ef4444',
      p2Dark: '#7f1d1d',
      ink: '#1a0e08',
    };

    // Pixel sprite templates (2px per cell)
    const SPR_STAND = [
      '....HHHHHH....',
      '..HHHHHHHHHH..',
      '....HSSSSS....',
      '....HSEESS....',
      '....SBBBB.....',
      '...VVVVVVVV...',
      '...VCCCCCCVGGG',
      '...VVVVVVVV...',
      '....DDDDDD....',
      '....DD..DD....',
      '....DD..DD....',
      '...BBB..BBB...',
    ];
    const SPR_CROUCH = [
      '..............',
      '..............',
      '..............',
      '....HHHHHH....',
      '..HHHHHHHHHH..',
      '....HSSSSS....',
      '....HSEESS....',
      '...VVVVVVVV...',
      '...VCCCCCCV...',
      '...DDDDDDDD...',
      '..BBB....BBB..',
      '..............',
    ];
    const SPR_RELOAD = [
      '....HHHHHH....',
      '..HHHHHHHHHH..',
      '....HSSSSS....',
      '....HSEESS....',
      '....SBBBB.....',
      '...VVVVVV.G...',
      '...VCCCCCVG...',
      '...VVVVVVVV...',
      '....DDDDDD....',
      '....DD..DD....',
      '....DD..DD....',
      '...BBB..BBB...',
    ];

    const keys = new Set();
    let scale = 1;
    let offX = 0;
    let offY = 0;
    let rematchBtn = { x: 0, y: 0, w: 200, h: 44 };

    // Match & round state
    let phase = 'intro'; // 'intro' | 'fighting' | 'roundEnd' | 'matchOver'
    let phaseTimer = 0;
    let roundNum = 1;
    let scores = [0, 0];
    let roundWinner = -1;
    let matchWinner = -1;
    let hitstop = 0;
    let shake = 0;
    let flashAlpha = 0;
    let flashColor = '#fef3c7';
    let stats = { crits: [0, 0], coversBroken: [0, 0], shotsHit: [0, 0], shotsFired: [0, 0] };

    let players = [];
    let covers = [];
    let bullets = [];
    let shells = [];
    let particles = [];
    let floaters = [];
    let bgBottles = [];
    let bonusTarget = null;
    let bonusSpawnTimer = 5.5;
    let chandelierPhase = 0;

    function updateViewport() {
      scale = Math.min(W / SW, H / SH);
      offX = Math.floor((W - SW * scale) * 0.5);
      offY = Math.floor((H - SH * scale) * 0.5);
    }

    function initBgBottles() {
      bgBottles = [];
      const colors = ['#f59e0b', '#10b981', '#ef4444', '#fbbf24', '#a855f7'];
      for (let i = 0; i < 12; i++) {
        const bx = 136 + i * 32 + (i >= 6 ? 20 : 0);
        bgBottles.push({
          x: bx,
          y: 126,
          color: colors[i % colors.length],
          intact: true,
        });
      }
    }

    function makeCover(owner, slot, type) {
      // P1 covers: back table (x=104), front barrel (x=176)
      // P2 covers: front barrel (x=464), back table (x=536)
      const isP1 = owner === 0;
      const x = isP1
        ? (slot === 0 ? 108 : 176)
        : (slot === 0 ? 532 : 464);
      const isTable = type === 'table';
      return {
        owner,
        slot,
        type,
        x,
        y: FLOOR_Y,
        w: isTable ? 34 : 30,
        h: isTable ? 56 : 50,
        hp: isTable ? 5 : 4,
        maxHp: isTable ? 5 : 4,
        hitFlash: 0,
        shakeT: 0,
        bottleIntact: true,
      };
    }

    function makePlayer(id) {
      const isP1 = id === 0;
      return {
        id,
        name: isP1 ? 'P1 警长' : 'P2 大盗',
        dir: isP1 ? 1 : -1,
        coverSlot: 1, // starts behind front barrel (slot 1), can swap to back table (slot 0)
        x: isP1 ? 148 : 492,
        targetX: isP1 ? 148 : 492,
        y: FLOOR_Y,
        hp: MAX_HP,
        ammo: MAX_AMMO,
        silverRounds: 0,
        crouching: false,
        reloading: false,
        reloadStepTimer: 0,
        fireCooldown: 0,
        peekTimer: 0, // forced exposed window after shooting
        dryFireTimer: 0, // exposed & vulnerable after clicking empty cylinder
        recoil: 0,
        hurtTimer: 0,
        swapCooldown: 0,
        hatOff: false,
        hatX: 0,
        hatY: 0,
        hatVx: 0,
        hatVy: 0,
        hatRot: 0,
        cylinderAngle: 0,
        dead: false,
        deadFall: 0,
      };
    }

    function getCoverFor(p) {
      return covers.find((c) => c.owner === p.id && c.slot === p.coverSlot && c.hp > 0) || null;
    }

    function updatePlayerAnchor(p) {
      const offset = p.dir === 1 ? -28 : 28;
      const c = covers.find((cv) => cv.owner === p.id && cv.slot === p.coverSlot);
      if (c) p.targetX = c.x + offset;
    }

    function setupRound() {
      players = [makePlayer(0), makePlayer(1)];
      covers = [
        makeCover(0, 0, 'table'),
        makeCover(0, 1, 'barrel'),
        makeCover(1, 0, 'table'),
        makeCover(1, 1, 'barrel'),
      ];
      players.forEach((p) => {
        updatePlayerAnchor(p);
        p.x = p.targetX;
      });
      bullets = [];
      shells = [];
      particles = [];
      floaters = [];
      bonusTarget = null;
      bonusSpawnTimer = 5.0;
      initBgBottles();
      phase = 'intro';
      phaseTimer = 1.45;
      roundWinner = -1;
      hitstop = 0;
      shake = 0;
      updateHud();
    }

    function resetMatch() {
      roundNum = 1;
      scores = [0, 0];
      matchWinner = -1;
      stats = { crits: [0, 0], coversBroken: [0, 0], shotsHit: [0, 0], shotsFired: [0, 0] };
      ctx.reportState('playing');
      setupRound();
    }

    function updateHud() {
      const p1 = players[0];
      const p2 = players[1];
      const s = `第${roundNum}局(五局三胜) ｜ P1警长 ${scores[0]}:${scores[1]} P2大盗 ｜ 弹药 ${p1 ? p1.ammo : 6}:${p2 ? p2.ammo : 6}`;
      ctx.setHudInfo(s);
    }

    // Audio helpers with Western saloon character
    function sfxGunshot(silver = false) {
      ctx.audio.playNoise(0.14, 0.42, 320, 4200);
      ctx.audio.playTone(silver ? 460 : 190, 0.12, 'sawtooth', 0.34, 48);
      if (silver) ctx.audio.playTone(1180, 0.14, 'triangle', 0.25, 620);
    }
    function sfxDryClick() {
      ctx.audio.playTone(980, 0.035, 'square', 0.22, 620);
    }
    function sfxReloadTick(full = false) {
      ctx.audio.playTone(full ? 840 : 620, 0.05, 'triangle', 0.24, full ? 1120 : 760);
    }
    function sfxWoodHit(broken = false) {
      ctx.audio.playNoise(broken ? 0.22 : 0.09, broken ? 0.4 : 0.26, 180, 2200);
      ctx.audio.playTone(broken ? 140 : 230, broken ? 0.18 : 0.08, 'square', 0.24, 65);
    }
    function sfxRicochet() {
      ctx.audio.playTone(1350, 0.18, 'sine', 0.26, 2400);
      ctx.audio.playTone(1700, 0.12, 'triangle', 0.18, 900);
    }
    function sfxCrit() {
      ctx.audio.playNoise(0.18, 0.45, 500, 5000);
      ctx.audio.playTone(520, 0.15, 'sawtooth', 0.32, 160);
      ctx.audio.playTone(1040, 0.22, 'square', 0.22, 1560);
    }
    function sfxGlass() {
      ctx.audio.playNoise(0.11, 0.26, 2400, 7500);
      ctx.audio.playTone(1950, 0.09, 'triangle', 0.2, 2600);
    }

    function addFloater(x, y, text, color = PAL.gold, size = 15) {
      floaters.push({ x, y, vy: -38, text, color, size, life: 1.05, maxLife: 1.05 });
    }

    function addBurst(x, y, color, count = 12, speed = 150, grav = 380, size = 4) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 45,
          size: size * (0.6 + Math.random() * 0.8),
          color,
          life: 0.3 + Math.random() * 0.45,
          maxLife: 0.75,
          grav,
        });
      }
    }

    function ejectShell(p) {
      shells.push({
        x: p.x + p.dir * 6,
        y: p.y - (p.crouching ? 28 : 42),
        vx: -p.dir * (45 + Math.random() * 45),
        vy: -95 - Math.random() * 55,
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 18,
        life: 1.4,
      });
    }

    function swapCover(p, targetSlot) {
      if (phase !== 'fighting' || p.dead || p.swapCooldown > 0) return;
      if (p.coverSlot === targetSlot) return;
      p.coverSlot = targetSlot;
      p.swapCooldown = 0.26;
      updatePlayerAnchor(p);
      ctx.audio.playTone(260, 0.07, 'triangle', 0.18, 170);
      addBurst(p.x, FLOOR_Y - 4, '#d97706', 6, 80, 220, 3);
    }

    function triggerReload(p) {
      if (phase !== 'fighting' || p.dead) return;
      if (p.ammo >= MAX_AMMO || p.reloading) return;
      p.reloading = true;
      p.reloadStepTimer = p.crouching ? 0.30 : 0.20;
      sfxReloadTick(false);
      addFloater(p.x, p.y - 68, '装弹中...', PAL.cream, 11);
    }

    function triggerFire(p) {
      if (phase !== 'fighting' || p.dead) return;
      if (p.fireCooldown > 0) return;

      // Cancel reload if we have bullets; otherwise dry-fire!
      if (p.ammo <= 0) {
        p.reloading = false;
        p.crouching = false;
        p.dryFireTimer = 0.44;
        p.fireCooldown = 0.32;
        sfxDryClick();
        addFloater(p.x, p.y - 66, '咔嗒! 空仓!', PAL.crimson, 13);
        return;
      }

      p.reloading = false;
      p.crouching = false;
      p.peekTimer = 0.36;
      p.fireCooldown = 0.30;
      p.recoil = 1;
      p.ammo--;
      p.cylinderAngle += Math.PI / 3;
      stats.shotsFired[p.id]++;

      const isSilver = p.silverRounds > 0;
      if (isSilver) p.silverRounds--;

      const muzzleX = p.x + p.dir * 22;
      const muzzleY = FLOOR_Y - 44;
      bullets.push({
        owner: p.id,
        x: muzzleX,
        y: muzzleY,
        vx: p.dir * (isSilver ? 680 : 540),
        vy: (Math.random() - 0.5) * 14,
        silver: isSilver,
        piercedCover: false,
        trail: [],
      });

      sfxGunshot(isSilver);
      ejectShell(p);
      shake = Math.max(shake, isSilver ? 6 : 3.5);
      addBurst(muzzleX, muzzleY, isSilver ? '#fef08a' : '#fbbf24', 9, 130, 60, 3);
      addBurst(muzzleX, muzzleY, '#e2e8f0', 5, 65, -30, 4);
      updateHud();
    }

    function damagePlayer(target, attackerId, bullet) {
      if (target.dead || phase !== 'fighting') return;

      // Check CRIT condition: opponent caught standing & reloading, dry-firing, or mid-peek startup!
      const isCrit = !target.crouching && (target.reloading || target.dryFireTimer > 0 || target.peekTimer > 0.22);
      const dmg = isCrit ? 2 : 1;

      target.hp = Math.max(0, target.hp - dmg);
      target.hurtTimer = 0.35;
      target.reloading = false;
      stats.shotsHit[attackerId]++;

      if (isCrit) {
        stats.crits[attackerId]++;
        sfxCrit();
        hitstop = 0.085;
        shake = 14;
        flashAlpha = 0.35;
        flashColor = '#fde047';
        addFloater(target.x, target.y - 78, '破绽暴击! -2', '#fde047', 17);
        addBurst(target.x, target.y - 44, '#fde047', 22, 230, 320, 4);
        if (!target.hatOff) {
          target.hatOff = true;
          target.hatX = target.x;
          target.hatY = target.y - 54;
          target.hatVx = -target.dir * 130;
          target.hatVy = -210;
          target.hatRot = 0;
        }
      } else {
        ctx.audio.sfx('hit', 'retro');
        hitstop = 0.04;
        shake = 8;
        addFloater(target.x, target.y - 70, bullet.silver ? '穿甲命中! -1' : '命中! -1', PAL.crimson, 14);
        addBurst(target.x, target.y - 40, PAL.crimson, 14, 170, 340, 4);
      }

      if (target.hp <= 0) {
        target.dead = true;
        target.deadFall = 0;
        roundWinner = attackerId;
        scores[attackerId]++;
        hitstop = 0.14;
        shake = 16;
        ctx.audio.sfx('explosion', 'retro');
        addBurst(target.x, target.y - 34, PAL.amber, 26, 240, 360, 5);
        updateHud();

        if (scores[attackerId] >= WIN_ROUNDS) {
          matchWinner = attackerId;
          phase = 'matchOver';
          phaseTimer = 0;
          ctx.reportScore(scores[0] * 100 + stats.crits[0] * 30 + scores[1] * 100 + stats.crits[1] * 30);
          ctx.reportState('won');
          ctx.setTimeout(() => ctx.audio.sfx('win', 'retro'), 260);
        } else {
          phase = 'roundEnd';
          phaseTimer = 2.0;
        }
      }
    }

    function damageCover(cv, bullet) {
      const dmg = bullet.silver ? 2 : 1;
      cv.hp = Math.max(0, cv.hp - dmg);
      cv.hitFlash = 0.16;
      cv.shakeT = 0.16;

      if (cv.bottleIntact) {
        cv.bottleIntact = false;
        sfxGlass();
        addBurst(cv.x, cv.y - cv.h - 8, '#fbbf24', 10, 120, 340, 3);
      }

      if (cv.hp <= 0) {
        stats.coversBroken[bullet.owner]++;
        sfxWoodHit(true);
        shake = Math.max(shake, 9);
        addBurst(cv.x, cv.y - cv.h * 0.5, PAL.lightWood, 22, 200, 420, 5);
        addBurst(cv.x, cv.y - cv.h * 0.5, PAL.darkWood, 12, 160, 460, 4);
        addFloater(cv.x, cv.y - cv.h - 14, cv.type === 'barrel' ? '木桶粉碎!' : '酒桌崩裂!', PAL.amber, 13);

        // Auto-shift owner to surviving cover if available
        const ownerP = players[cv.owner];
        if (ownerP && ownerP.coverSlot === cv.slot) {
          const backup = covers.find((c) => c.owner === cv.owner && c.hp > 0);
          if (backup) {
            ownerP.coverSlot = backup.slot;
            updatePlayerAnchor(ownerP);
          }
        }
      } else {
        sfxWoodHit(false);
        addBurst(bullet.x, bullet.y, PAL.lightWood, 8, 120, 380, 3);
      }
    }

    function spawnBonus() {
      const kind = Math.random() < 0.65 ? 'bottle' : 'keg';
      bonusTarget = {
        kind,
        x: SW * 0.5,
        y: FLOOR_Y - 44,
        baseY: FLOOR_Y - 44,
        r: kind === 'bottle' ? 15 : 17,
        phase: Math.random() * Math.PI * 2,
        life: 9.0,
      };
      ctx.audio.playTone(720, 0.1, 'triangle', 0.2, 980);
    }

    function step(dt, t) {
      chandelierPhase = t;
      if (shake > 0) shake = Math.max(0, shake - dt * 36);
      if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 2.2);

      if (hitstop > 0) {
        hitstop = Math.max(0, hitstop - dt);
        return;
      }

      if (phase === 'intro') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          phase = 'fighting';
          ctx.audio.sfx('bell', 'retro');
          addFloater(SW * 0.5, 146, '拔枪开火!', PAL.gold, 22);
        }
      } else if (phase === 'roundEnd') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          roundNum++;
          setupRound();
        }
      }

      // Bonus target in center lane
      if (phase === 'fighting') {
        if (!bonusTarget) {
          bonusSpawnTimer -= dt;
          if (bonusSpawnTimer <= 0) {
            spawnBonus();
            bonusSpawnTimer = 7.5;
          }
        } else {
          bonusTarget.phase += dt * 3.1;
          bonusTarget.y = bonusTarget.baseY + Math.sin(bonusTarget.phase) * 24;
          bonusTarget.life -= dt;
          if (bonusTarget.life <= 0) bonusTarget = null;
        }
      }

      // Update players
      const p1Duck = keys.has('KeyS');
      const p2Duck = keys.has('ArrowDown');

      for (let i = 0; i < 2; i++) {
        const p = players[i];
        const wantDuck = i === 0 ? p1Duck : p2Duck;

        if (p.dead) {
          p.deadFall = Math.min(1, p.deadFall + dt * 3.4);
        } else {
          p.x = lerp(p.x, p.targetX, Math.min(1, dt * 16));
          if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
          if (p.peekTimer > 0) p.peekTimer = Math.max(0, p.peekTimer - dt);
          if (p.dryFireTimer > 0) p.dryFireTimer = Math.max(0, p.dryFireTimer - dt);
          if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);
          if (p.swapCooldown > 0) p.swapCooldown = Math.max(0, p.swapCooldown - dt);
          if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 7);

          // Crouch state: allowed whenever not forced into peek/dryfire window
          if (phase === 'fighting' && p.peekTimer <= 0 && p.dryFireTimer <= 0) {
            p.crouching = wantDuck;
          } else if (phase !== 'fighting') {
            p.crouching = false;
          }

          // Reload loop
          if (p.reloading && phase === 'fighting') {
            p.reloadStepTimer -= dt;
            p.cylinderAngle -= dt * 7.5;
            if (p.reloadStepTimer <= 0) {
              p.ammo = Math.min(MAX_AMMO, p.ammo + 1);
              if (p.ammo >= MAX_AMMO) {
                p.reloading = false;
                sfxReloadTick(true);
                addFloater(p.x, p.y - 68, '装满!', PAL.gold, 12);
              } else {
                sfxReloadTick(false);
                p.reloadStepTimer = p.crouching ? 0.32 : 0.20;
              }
              updateHud();
            }
          }
        }

        if (p.hatOff) {
          p.hatVy += 520 * dt;
          p.hatX += p.hatVx * dt;
          p.hatY += p.hatVy * dt;
          p.hatRot += dt * 9 * p.dir;
          if (p.hatY > FLOOR_Y - 4) {
            p.hatY = FLOOR_Y - 4;
            p.hatVy *= -0.35;
            p.hatVx *= 0.7;
          }
        }
      }

      // Cover timers
      for (const cv of covers) {
        if (cv.hitFlash > 0) cv.hitFlash = Math.max(0, cv.hitFlash - dt);
        if (cv.shakeT > 0) cv.shakeT = Math.max(0, cv.shakeT - dt);
      }

      // Bullets movement & collision
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 6) b.trail.shift();
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Off-screen check
        if (b.x < 16 || b.x > SW - 16) {
          // Chance to shatter a background bottle on miss!
          const intact = bgBottles.filter((bt) => bt.intact);
          if (intact.length && Math.random() < 0.35) {
            const pick = intact[Math.floor(Math.random() * intact.length)];
            pick.intact = false;
            sfxGlass();
            addBurst(pick.x, pick.y, pick.color, 10, 110, 320, 3);
          }
          addBurst(clamp(b.x, 18, SW - 18), b.y, PAL.amber, 5, 80, 200, 2);
          bullets.splice(i, 1);
          continue;
        }

        // Mid-air bullet clash!
        let clashed = false;
        for (let j = i - 1; j >= 0; j--) {
          const other = bullets[j];
          if (other.owner !== b.owner && Math.hypot(other.x - b.x, other.y - b.y) < 14) {
            sfxRicochet();
            shake = Math.max(shake, 5);
            addBurst((b.x + other.x) * 0.5, (b.y + other.y) * 0.5, '#fef08a', 16, 200, 240, 3);
            addFloater((b.x + other.x) * 0.5, b.y - 16, '双弹对撞!', '#fef08a', 13);
            bullets.splice(i, 1);
            bullets.splice(j, 1);
            i--;
            clashed = true;
            break;
          }
        }
        if (clashed) continue;

        // Bonus target hit
        if (bonusTarget && Math.hypot(b.x - bonusTarget.x, b.y - bonusTarget.y) < bonusTarget.r + 7) {
          const shooter = players[b.owner];
          if (bonusTarget.kind === 'bottle') {
            shooter.silverRounds += 2;
            sfxGlass();
            ctx.audio.sfx('coin', 'retro');
            addBurst(bonusTarget.x, bonusTarget.y, '#fde047', 18, 170, 260, 4);
            addFloater(bonusTarget.x, bonusTarget.y - 16, `${shooter.name} 获得银弹×2!`, '#fde047', 14);
          } else {
            // Powder keg explodes and cracks enemy cover!
            ctx.audio.sfx('explosion', 'retro');
            shake = 12;
            addBurst(bonusTarget.x, bonusTarget.y, PAL.crimson, 26, 240, 300, 5);
            const enemyId = 1 - b.owner;
            const enemyCovers = covers.filter((c) => c.owner === enemyId && c.hp > 0);
            enemyCovers.forEach((ec) => damageCover(ec, { owner: b.owner, x: ec.x, y: ec.y - 24, silver: true }));
            addFloater(bonusTarget.x, bonusTarget.y - 18, '炸药桶爆破掩体!', PAL.crimson, 14);
          }
          bonusTarget = null;
          bullets.splice(i, 1);
          continue;
        }

        // Enemy cover collision
        const enemyId = 1 - b.owner;
        const enemy = players[enemyId];
        const enemyCovers = covers.filter((c) => c.owner === enemyId && c.hp > 0);
        // Sort covers so bullet hits front-most cover first
        enemyCovers.sort((a, c) => (b.vx > 0 ? a.x - c.x : c.x - a.x));

        let stopped = false;
        for (const cv of enemyCovers) {
          const insideX = Math.abs(b.x - cv.x) < cv.w * 0.5 + 4;
          const insideY = b.y >= cv.y - cv.h && b.y <= cv.y;
          // Cover shields the cowboy whenever they are crouched behind it (standing peeks over cover!)
          const shieldsEnemy = enemy.crouching && enemy.coverSlot === cv.slot;
          if (insideX && insideY && shieldsEnemy) {
            damageCover(cv, b);
            if (b.silver && !b.piercedCover) {
              b.piercedCover = true;
              addFloater(cv.x, cv.y - cv.h - 6, '穿透!', '#fde047', 11);
            } else {
              bullets.splice(i, 1);
              stopped = true;
            }
            break;
          }
        }
        if (stopped) continue;

        // Enemy body collision
        if (!enemy.dead) {
          const topY = enemy.crouching ? FLOOR_Y - 34 : FLOOR_Y - 58;
          const botY = FLOOR_Y - 4;
          // If crouching WITHOUT any intact cover in front, bullet at y=FLOOR_Y-44 whizzes just over their hat UNLESS it's a silver round or they have no cover!
          // Wait: if cover is completely broken, crouching shouldn't make you 100% invincible forever!
          const hasActiveCover = !!getCoverFor(enemy);
          const effectiveTop = enemy.crouching && (b.silver || !hasActiveCover) ? FLOOR_Y - 52 : topY;
          if (Math.abs(b.x - enemy.x) < 16 && b.y >= effectiveTop && b.y <= botY) {
            damagePlayer(enemy, b.owner, b);
            bullets.splice(i, 1);
            continue;
          }
        }
      }

      // Shells
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i];
        s.vy += 420 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;
        if (s.y >= FLOOR_Y - 2) {
          s.y = FLOOR_Y - 2;
          s.vy *= -0.42;
          s.vx *= 0.65;
        }
        s.life -= dt;
        if (s.life <= 0) shells.splice(i, 1);
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.vy += pt.grav * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.y > FLOOR_Y) {
          pt.y = FLOOR_Y;
          pt.vy *= -0.3;
          pt.vx *= 0.6;
        }
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }

      // Floaters
      for (let i = floaters.length - 1; i >= 0; i--) {
        const fl = floaters[i];
        fl.y += fl.vy * dt;
        fl.life -= dt;
        if (fl.life <= 0) floaters.splice(i, 1);
      }
    }

    function drawPixelSprite(mat, cx, bottomY, px, flip, map) {
      const rows = mat.length;
      const cols = mat[0].length;
      const startX = Math.round(cx - (cols * px) / 2);
      const startY = Math.round(bottomY - rows * px);
      for (let r = 0; r < rows; r++) {
        const row = mat[r];
        for (let c = 0; c < cols; c++) {
          const ch = row[c];
          if (ch === '.') continue;
          const col = map[ch];
          if (!col) continue;
          const dc = flip ? cols - 1 - c : c;
          g.fillStyle = col;
          g.fillRect(startX + dc * px, startY + r * px, px, px);
        }
      }
    }

    function drawSaloonBg() {
      // Back wall wood gradient
      const wallGrad = g.createLinearGradient(0, 0, 0, FLOOR_Y);
      wallGrad.addColorStop(0, '#2a170d');
      wallGrad.addColorStop(0.55, PAL.darkWood);
      wallGrad.addColorStop(1, '#4c2c19');
      g.fillStyle = wallGrad;
      g.fillRect(0, 0, SW, FLOOR_Y);

      // Vertical wooden planks
      g.fillStyle = PAL.plankLine;
      for (let x = 0; x < SW; x += 28) {
        g.fillRect(x, 0, 2, FLOOR_Y);
      }
      // Horizontal wainscot beam
      g.fillStyle = '#24130a';
      g.fillRect(0, 178, SW, 6);
      g.fillStyle = '#6c3e22';
      g.fillRect(0, 184, SW, 4);

      // Center desert sunset saloon doorway
      const doorX = SW * 0.5 - 52;
      const doorY = 142;
      const doorW = 104;
      const doorH = FLOOR_Y - doorY;
      const skyGrad = g.createLinearGradient(0, doorY, 0, FLOOR_Y);
      skyGrad.addColorStop(0, '#7c2d12');
      skyGrad.addColorStop(0.45, PAL.crimson);
      skyGrad.addColorStop(0.8, PAL.amber);
      skyGrad.addColorStop(1, '#fde68a');
      g.fillStyle = skyGrad;
      g.fillRect(doorX, doorY, doorW, doorH);

      // Pixel desert sun & mesas through doorway
      g.fillStyle = '#fef3c7';
      g.fillRect(SW * 0.5 - 12, doorY + 42, 24, 24);
      g.fillStyle = '#451a03';
      g.fillRect(doorX, doorY + 96, 36, 26);
      g.fillRect(doorX + 68, doorY + 88, 36, 34);

      // Swinging saloon batwing doors
      g.fillStyle = PAL.midWood;
      g.fillRect(doorX + 4, doorY + 42, 42, 94);
      g.fillRect(doorX + 58, doorY + 42, 42, 94);
      g.fillStyle = PAL.darkWood;
      for (let sy = doorY + 52; sy < doorY + 130; sy += 10) {
        g.fillRect(doorX + 8, sy, 34, 4);
        g.fillRect(doorX + 62, sy, 34, 4);
      }
      // Door frame
      g.strokeStyle = PAL.ink;
      g.lineWidth = 4;
      g.strokeRect(doorX, doorY, doorW, doorH);

      // "SALOON" wooden sign above door
      g.fillStyle = '#27150b';
      g.fillRect(SW * 0.5 - 66, 114, 132, 24);
      g.strokeStyle = PAL.amber;
      g.lineWidth = 2;
      g.strokeRect(SW * 0.5 - 66, 114, 132, 24);
      g.fillStyle = PAL.gold;
      g.font = 'bold 12px monospace';
      g.textAlign = 'center';
      g.fillText('★ RED ROCK SALOON ★', SW * 0.5, 130);

      // Whiskey shelf & bottles
      g.fillStyle = '#27150b';
      g.fillRect(120, 128, 136, 6);
      g.fillRect(384, 128, 136, 6);
      for (const bt of bgBottles) {
        if (!bt.intact) continue;
        g.fillStyle = bt.color;
        g.fillRect(bt.x - 4, bt.y - 12, 8, 12);
        g.fillRect(bt.x - 2, bt.y - 18, 4, 6);
        g.fillStyle = 'rgba(255,255,255,0.4)';
        g.fillRect(bt.x - 2, bt.y - 10, 2, 6);
      }

      // Wanted posters on left & right walls
      const drawPoster = (px, py, accent) => {
        g.fillStyle = '#e7d3a8';
        g.fillRect(px, py, 44, 54);
        g.strokeStyle = '#3b2416';
        g.lineWidth = 2;
        g.strokeRect(px, py, 44, 54);
        g.fillStyle = '#3b2416';
        g.fillRect(px + 6, py + 6, 32, 5);
        g.fillStyle = accent;
        g.fillRect(px + 12, py + 16, 20, 18);
        g.fillStyle = '#3b2416';
        g.fillRect(px + 10, py + 40, 24, 4);
        g.fillRect(px + 14, py + 46, 16, 3);
      };
      drawPoster(42, 130, PAL.p1Main);
      drawPoster(SW - 86, 130, PAL.p2Main);

      // Swaying wagon-wheel chandelier
      const sway = Math.sin(chandelierPhase * 1.4) * 5;
      const cx = SW * 0.5 + sway;
      const cy = 78;
      g.strokeStyle = '#1c0f08';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(SW * 0.5, 0);
      g.lineTo(cx, cy);
      g.stroke();
      g.fillStyle = '#5c3620';
      g.fillRect(cx - 46, cy, 92, 8);
      // Warm glowing candles
      const candleOffsets = [-38, -14, 14, 38];
      for (const ox of candleOffsets) {
        g.fillStyle = '#fef3c7';
        g.fillRect(cx + ox - 2, cy - 8, 4, 8);
        const flicker = 3 + Math.sin(chandelierPhase * 14 + ox) * 1.5;
        g.fillStyle = 'rgba(245, 158, 11, 0.22)';
        g.beginPath();
        g.arc(cx + ox, cy - 11, 12 + flicker, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fbbf24';
        g.fillRect(cx + ox - 2, cy - 13, 4, 5);
      }

      // Saloon wooden floor
      g.fillStyle = '#4e2c18';
      g.fillRect(0, FLOOR_Y, SW, SH - FLOOR_Y);
      g.fillStyle = '#2b160b';
      g.fillRect(0, FLOOR_Y, SW, 4);
      for (let fy = FLOOR_Y + 14; fy < SH; fy += 16) {
        g.fillStyle = 'rgba(26, 14, 8, 0.45)';
        g.fillRect(0, fy, SW, 2);
      }
    }

    function drawCover(cv) {
      if (cv.hp <= 0) {
        // Wooden splinter pile on the floor
        g.fillStyle = '#5c3620';
        g.fillRect(cv.x - 16, FLOOR_Y - 4, 32, 4);
        g.fillStyle = '#8c5330';
        g.fillRect(cv.x - 10, FLOOR_Y - 7, 14, 3);
        return;
      }

      const jx = cv.shakeT > 0 ? (Math.random() - 0.5) * 5 : 0;
      const x = Math.round(cv.x - cv.w * 0.5 + jx);
      const y = Math.round(cv.y - cv.h);
      const dmgRatio = 1 - cv.hp / cv.maxHp;

      if (cv.type === 'barrel') {
        // Pixel whiskey barrel
        g.fillStyle = cv.hitFlash > 0 ? '#fef3c7' : '#783f1d';
        g.fillRect(x, y + 4, cv.w, cv.h - 4);
        g.fillStyle = '#9a5428';
        g.fillRect(x + 4, y + 4, 6, cv.h - 4);
        // Iron hoops
        g.fillStyle = '#334155';
        g.fillRect(x - 1, y + 11, cv.w + 2, 5);
        g.fillRect(x - 1, y + cv.h - 14, cv.w + 2, 5);
        // Rim top
        g.fillStyle = '#5c2d13';
        g.fillRect(x + 2, y, cv.w - 4, 5);
      } else {
        // Flipped heavy oak saloon table
        g.fillStyle = cv.hitFlash > 0 ? '#fef3c7' : '#6c381a';
        g.fillRect(x, y, cv.w, cv.h);
        g.fillStyle = '#8f4d26';
        g.fillRect(x + 4, y + 4, cv.w - 8, cv.h - 8);
        g.strokeStyle = '#2a1409';
        g.lineWidth = 2;
        g.strokeRect(x, y, cv.w, cv.h);
        // Wood plank stripes
        g.fillStyle = '#3b2416';
        g.fillRect(x + 10, y + 2, 2, cv.h - 4);
        g.fillRect(x + 22, y + 2, 2, cv.h - 4);
      }

      // Cracks as HP drops
      if (dmgRatio > 0.2) {
        g.fillStyle = PAL.ink;
        g.fillRect(x + 6, y + 14, 10, 3);
        g.fillRect(x + 14, y + 17, 4, 10);
      }
      if (dmgRatio > 0.55) {
        g.fillStyle = PAL.ink;
        g.fillRect(x + cv.w - 14, y + 26, 12, 4);
        g.fillRect(x + 4, y + 34, 14, 4);
      }

      // Decorative bottle sitting on top of undamaged cover
      if (cv.bottleIntact) {
        g.fillStyle = cv.owner === 0 ? '#f59e0b' : '#ef4444';
        g.fillRect(cv.x - 3 + jx, y - 10, 6, 10);
        g.fillRect(cv.x - 1 + jx, y - 14, 2, 4);
      }

      // Tiny cover durability bar
      const bw = 26;
      const bx = cv.x - bw * 0.5;
      const by = FLOOR_Y + 6;
      g.fillStyle = '#1a0e08';
      g.fillRect(bx, by, bw, 4);
      g.fillStyle = cv.hp <= 1 ? PAL.crimson : PAL.amber;
      g.fillRect(bx, by, Math.round(bw * (cv.hp / cv.maxHp)), 4);
    }

    function drawPlayer(p) {
      const isP1 = p.id === 0;
      const hurtBlink = p.hurtTimer > 0 && Math.floor(p.hurtTimer * 24) % 2 === 0;
      const map = {
        H: p.hatOff ? null : (isP1 ? '#b45309' : '#292524'),
        S: hurtBlink ? '#ffffff' : '#fed7aa',
        E: '#1a0e08',
        B: isP1 ? PAL.crimson : PAL.amber,
        V: hurtBlink ? '#ffffff' : (isP1 ? PAL.p1Main : PAL.p2Main),
        C: isP1 ? '#fef3c7' : '#334155',
        D: '#451a03',
        G: p.silverRounds > 0 ? '#fde047' : '#cbd5e1',
      };

      const rx = p.x - p.dir * p.recoil * 6;
      g.save();
      if (p.dead) {
        g.translate(rx, FLOOR_Y - 4);
        g.rotate(-p.dir * p.deadFall * (Math.PI * 0.48));
        drawPixelSprite(SPR_STAND, 0, 4, 4, !isP1, map);
      } else {
        const spr = p.crouching ? SPR_CROUCH : (p.reloading ? SPR_RELOAD : SPR_STAND);
        drawPixelSprite(spr, rx, FLOOR_Y, 4, !isP1, map);
      }
      g.restore();

      // Flying hat if knocked off by CRIT
      if (p.hatOff) {
        g.save();
        g.translate(p.hatX, p.hatY);
        g.rotate(p.hatRot);
        g.fillStyle = isP1 ? '#b45309' : '#292524';
        g.fillRect(-14, 0, 28, 4);
        g.fillRect(-8, -8, 16, 8);
        g.restore();
      }

      // Status badge above cowboy
      if (!p.dead) {
        if (p.reloading) {
          // Spinning reload ring
          const ry = p.crouching ? FLOOR_Y - 46 : FLOOR_Y - 64;
          g.strokeStyle = PAL.gold;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(p.x, ry, 8, p.cylinderAngle, p.cylinderAngle + Math.PI * 1.4);
          g.stroke();
        } else if (p.dryFireTimer > 0) {
          g.fillStyle = PAL.crimson;
          g.font = 'bold 11px monospace';
          g.textAlign = 'center';
          g.fillText('! 空仓 !', p.x, FLOOR_Y - 62);
        } else if (p.silverRounds > 0) {
          g.fillStyle = '#fde047';
          g.font = 'bold 10px monospace';
          g.textAlign = 'center';
          g.fillText(`★穿甲×${p.silverRounds}`, p.x, FLOOR_Y - 62);
        }
      }
    }

    function drawBonusTarget() {
      if (!bonusTarget) return;
      const b = bonusTarget;
      const pulse = 0.7 + 0.3 * Math.sin(chandelierPhase * 10);
      g.save();
      g.translate(b.x, b.y);
      // Rope from chandelier
      g.strokeStyle = '#92400e';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -b.y + 84);
      g.lineTo(0, -14);
      g.stroke();

      // Glow aura
      g.fillStyle = b.kind === 'bottle'
        ? `rgba(251, 191, 36, ${0.22 * pulse})`
        : `rgba(239, 68, 68, ${0.25 * pulse})`;
      g.beginPath();
      g.arc(0, 0, 22, 0, Math.PI * 2);
      g.fill();

      if (b.kind === 'bottle') {
        g.fillStyle = '#fbbf24';
        g.fillRect(-6, -8, 12, 18);
        g.fillRect(-3, -15, 6, 7);
        g.fillStyle = '#fef3c7';
        g.fillRect(-4, -2, 8, 6);
        g.fillStyle = '#1a0e08';
        g.font = 'bold 9px monospace';
        g.textAlign = 'center';
        g.fillText('银弹', 0, 24);
      } else {
        g.fillStyle = '#dc2626';
        g.fillRect(-10, -11, 20, 22);
        g.fillStyle = '#1a0e08';
        g.fillRect(-10, -6, 20, 3);
        g.fillRect(-10, 4, 20, 3);
        g.fillStyle = '#fde047';
        g.font = 'bold 9px monospace';
        g.textAlign = 'center';
        g.fillText('TNT', 0, 3);
        g.fillText('炸掩体', 0, 24);
      }
      g.restore();
    }

    function drawRevolverCylinder(cx, cy, ammo, angle, accent) {
      g.save();
      g.translate(cx, cy);
      g.rotate(angle);
      g.fillStyle = '#334155';
      g.beginPath();
      g.arc(0, 0, 17, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = accent;
      g.lineWidth = 2;
      g.stroke();

      for (let i = 0; i < MAX_AMMO; i++) {
        const a = (i / MAX_AMMO) * Math.PI * 2 - Math.PI / 2;
        const hx = Math.cos(a) * 9.5;
        const hy = Math.sin(a) * 9.5;
        g.fillStyle = i < ammo ? '#fbbf24' : '#0f172a';
        g.beginPath();
        g.arc(hx, hy, 3.6, 0, Math.PI * 2);
        g.fill();
        if (i < ammo) {
          g.fillStyle = '#fef3c7';
          g.fillRect(hx - 1, hy - 1, 2, 2);
        }
      }
      g.fillStyle = '#94a3b8';
      g.beginPath();
      g.arc(0, 0, 3, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawTopHud() {
      // Wooden western scoreboard banner
      g.fillStyle = 'rgba(26, 14, 8, 0.88)';
      g.fillRect(0, 0, SW, 54);
      g.fillStyle = PAL.amber;
      g.fillRect(0, 52, SW, 2);

      // P1 HUD (left)
      const p1 = players[0];
      drawRevolverCylinder(32, 27, p1.ammo, p1.cylinderAngle, PAL.p1Main);
      g.textAlign = 'left';
      g.fillStyle = PAL.p1Main;
      g.font = 'bold 13px monospace';
      g.fillText('P1 警长', 58, 19);
      // HP hearts/stars
      for (let i = 0; i < MAX_HP; i++) {
        g.fillStyle = i < p1.hp ? PAL.crimson : '#3f2a1d';
        g.fillRect(58 + i * 16, 26, 12, 10);
        if (i < p1.hp) {
          g.fillStyle = '#fca5a5';
          g.fillRect(60 + i * 16, 28, 4, 3);
        }
      }
      // Round win stars
      for (let i = 0; i < WIN_ROUNDS; i++) {
        g.fillStyle = i < scores[0] ? PAL.gold : '#3f2a1d';
        g.font = '14px monospace';
        g.fillText('★', 132 + i * 16, 20);
      }

      // Center Round Title
      g.textAlign = 'center';
      g.fillStyle = PAL.cream;
      g.font = 'bold 14px monospace';
      g.fillText(`第 ${roundNum} 局 · 五局三胜`, SW * 0.5, 22);
      g.fillStyle = PAL.gold;
      g.font = 'bold 18px monospace';
      g.fillText(`${scores[0]}  :  ${scores[1]}`, SW * 0.5, 44);

      // P2 HUD (right)
      const p2 = players[1];
      drawRevolverCylinder(SW - 32, 27, p2.ammo, p2.cylinderAngle, PAL.p2Main);
      g.textAlign = 'right';
      g.fillStyle = PAL.p2Main;
      g.font = 'bold 13px monospace';
      g.fillText('P2 大盗', SW - 58, 19);
      for (let i = 0; i < MAX_HP; i++) {
        g.fillStyle = i < p2.hp ? PAL.crimson : '#3f2a1d';
        g.fillRect(SW - 70 - i * 16, 26, 12, 10);
        if (i < p2.hp) {
          g.fillStyle = '#fca5a5';
          g.fillRect(SW - 68 - i * 16, 28, 4, 3);
        }
      }
      for (let i = 0; i < WIN_ROUNDS; i++) {
        g.fillStyle = i < scores[1] ? PAL.gold : '#3f2a1d';
        g.font = '14px monospace';
        g.fillText('★', SW - 132 - i * 16, 20);
      }

      // Bottom control hints bar
      g.fillStyle = 'rgba(26, 14, 8, 0.85)';
      g.fillRect(0, SH - 28, SW, 28);
      g.fillStyle = PAL.cream;
      g.font = '11px monospace';
      g.textAlign = 'left';
      g.fillText('P1: S蹲掩体 · F开枪 · W装弹 (A/D换掩体)', 14, SH - 10);
      g.textAlign = 'right';
      g.fillText('P2: K蹲掩体 · O/回车开枪 · I装弹 (J/L换掩体)', SW - 14, SH - 10);
    }

    function drawCRTFinish() {
      // Crisp retro CRT scanlines & subtle warm vignette
      g.fillStyle = 'rgba(18, 8, 3, 0.14)';
      for (let y = 0; y < SH; y += 3) {
        g.fillRect(0, y, SW, 1);
      }
      const vig = g.createRadialGradient(SW * 0.5, SH * 0.5, SW * 0.34, SW * 0.5, SH * 0.5, SW * 0.65);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(15, 6, 2, 0.42)');
      g.fillStyle = vig;
      g.fillRect(0, 0, SW, SH);
    }

    function drawOverlays() {
      if (phase === 'intro') {
        g.fillStyle = 'rgba(26, 14, 8, 0.62)';
        g.fillRect(SW * 0.5 - 150, 128, 300, 74);
        g.strokeStyle = PAL.amber;
        g.lineWidth = 3;
        g.strokeRect(SW * 0.5 - 150, 128, 300, 74);
        g.textAlign = 'center';
        g.fillStyle = PAL.gold;
        g.font = 'bold 24px monospace';
        g.fillText(`第 ${roundNum} 局 · 准备决斗`, SW * 0.5, 162);
        g.fillStyle = PAL.cream;
        g.font = '12px monospace';
        g.fillText('抓准对手换弹或探头瞬间暴击双倍伤害!', SW * 0.5, 186);
      } else if (phase === 'roundEnd') {
        const wName = roundWinner === 0 ? 'P1 警长 拿下本局!' : 'P2 大盗 拿下本局!';
        const col = roundWinner === 0 ? PAL.p1Main : PAL.p2Main;
        g.fillStyle = 'rgba(26, 14, 8, 0.78)';
        g.fillRect(SW * 0.5 - 160, 126, 320, 78);
        g.strokeStyle = col;
        g.lineWidth = 3;
        g.strokeRect(SW * 0.5 - 160, 126, 320, 78);
        g.textAlign = 'center';
        g.fillStyle = col;
        g.font = 'bold 22px monospace';
        g.fillText(wName, SW * 0.5, 160);
        g.fillStyle = PAL.cream;
        g.font = '13px monospace';
        g.fillText(`当前大比分 ${scores[0]} : ${scores[1]} · 马上换新木桶!`, SW * 0.5, 186);
      } else if (phase === 'matchOver') {
        g.fillStyle = 'rgba(18, 9, 4, 0.84)';
        g.fillRect(0, 0, SW, SH);
        const col = matchWinner === 0 ? PAL.p1Main : PAL.p2Main;
        const winTitle = matchWinner === 0 ? '🏆 P1 荒野警长 称霸酒馆!' : '🏆 P2 红巾大盗 称霸酒馆!';

        g.fillStyle = '#2c180d';
        g.fillRect(SW * 0.5 - 200, 78, 400, 224);
        g.strokeStyle = col;
        g.lineWidth = 4;
        g.strokeRect(SW * 0.5 - 200, 78, 400, 224);

        g.textAlign = 'center';
        g.fillStyle = col;
        g.font = 'bold 22px monospace';
        g.fillText(winTitle, SW * 0.5, 120);

        g.fillStyle = PAL.gold;
        g.font = 'bold 28px monospace';
        g.fillText(`${scores[0]}  :  ${scores[1]}`, SW * 0.5, 158);

        g.fillStyle = PAL.cream;
        g.font = '13px monospace';
        g.fillText(`暴击次数  P1: ${stats.crits[0]}  ｜  P2: ${stats.crits[1]}`, SW * 0.5, 192);
        g.fillText(`摧毁掩体  P1: ${stats.coversBroken[0]}  ｜  P2: ${stats.coversBroken[1]}`, SW * 0.5, 214);

        // Rematch button
        const bx = SW * 0.5 - 100;
        const by = 236;
        const bw = 200;
        const bh = 42;
        rematchBtn = { x: offX + bx * scale, y: offY + by * scale, w: bw * scale, h: bh * scale };
        g.fillStyle = PAL.amber;
        g.fillRect(bx, by, bw, bh);
        g.strokeStyle = PAL.cream;
        g.lineWidth = 2;
        g.strokeRect(bx, by, bw, bh);
        g.fillStyle = PAL.ink;
        g.font = 'bold 16px monospace';
        g.fillText('再来一局 (F / O / 点击)', SW * 0.5, by + 26);
      }
    }

    function render() {
      g.fillStyle = '#180c06';
      g.fillRect(0, 0, W, H);

      g.save();
      const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      g.translate(offX + sx * scale, offY + sy * scale);
      g.scale(scale, scale);

      drawSaloonBg();
      drawBonusTarget();

      // Draw players behind their covers
      players.forEach(drawPlayer);
      covers.forEach(drawCover);

      // Draw bullets
      for (const b of bullets) {
        for (let t = 0; t < b.trail.length; t++) {
          const tp = b.trail[t];
          g.fillStyle = b.silver
            ? `rgba(253, 224, 71, ${(t + 1) / b.trail.length * 0.7})`
            : `rgba(245, 158, 11, ${(t + 1) / b.trail.length * 0.55})`;
          g.fillRect(tp.x - 4, tp.y - 2, 8, 4);
        }
        g.fillStyle = b.silver ? '#ffffff' : '#fde047';
        g.fillRect(b.x - 5, b.y - 2.5, 10, 5);
      }

      // Draw ejected brass shells
      for (const s of shells) {
        g.save();
        g.translate(s.x, s.y);
        g.rotate(s.rot);
        g.fillStyle = '#fbbf24';
        g.fillRect(-3, -1.5, 6, 3);
        g.restore();
      }

      // Draw particles
      for (const pt of particles) {
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.fillStyle = pt.color;
        g.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }
      g.globalAlpha = 1;

      // Draw floating callouts
      for (const fl of floaters) {
        g.globalAlpha = clamp(fl.life / fl.maxLife, 0, 1);
        g.font = `bold ${fl.size}px monospace`;
        g.textAlign = 'center';
        g.fillStyle = PAL.ink;
        g.fillText(fl.text, fl.x + 1.5, fl.y + 1.5);
        g.fillStyle = fl.color;
        g.fillText(fl.text, fl.x, fl.y);
      }
      g.globalAlpha = 1;

      if (flashAlpha > 0) {
        g.fillStyle = flashColor;
        g.globalAlpha = flashAlpha;
        g.fillRect(0, 0, SW, SH);
        g.globalAlpha = 1;
      }

      drawTopHud();
      drawCRTFinish();
      drawOverlays();
      g.restore();
    }

    // Input handlers (ctx.onKey transparently maps I/J/K/L/O -> Arrows/Enter!)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      keys.add(e.code);

      if (phase === 'matchOver') {
        if (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space') {
          resetMatch();
        }
        return;
      }

      // P1: S crouch (held), F shoot, W reload, A/D swap cover
      if (e.code === 'KeyF' || e.code === 'Space') triggerFire(players[0]);
      if (e.code === 'KeyW') triggerReload(players[0]);
      if (e.code === 'KeyA') swapCover(players[0], 0);
      if (e.code === 'KeyD') swapCover(players[0], 1);

      // P2: K/ArrowDown crouch (held), O/Enter shoot, I/ArrowUp reload, J/L (ArrowLeft/ArrowRight) swap cover
      if (e.code === 'Enter') triggerFire(players[1]);
      if (e.code === 'ArrowUp') triggerReload(players[1]);
      if (e.code === 'ArrowRight') swapCover(players[1], 0);
      if (e.code === 'ArrowLeft') swapCover(players[1], 1);
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (phase !== 'matchOver') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (
        px >= rematchBtn.x && px <= rematchBtn.x + rematchBtn.w &&
        py >= rematchBtn.y && py <= rematchBtn.y + rematchBtn.h
      ) {
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      updateViewport();
    });

    updateViewport();
    resetMatch();
    ctx.raf((dt, t) => {
      step(dt, t);
      render();
    });

    return {
      destroy() {
        view.canvas.remove();
      },
      restart() {
        resetMatch();
      },
    };
  },
};
