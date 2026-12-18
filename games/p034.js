// p034 - 双人海盗船对轰 (2P Pirate Broadside)
// Visual Style: 羊皮航海海图手绘 (古典与桌游 / Hand-drawn Parchment Nautical Chart)
// Palette: ['#e9d5a7', '#9a3412', '#1e3a5f']

export default {
  id: 'p034',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      parchment: '#e9d5a7',
      parchmentLight: '#f5e9ca',
      ink: '#362314',
      inkSoft: 'rgba(54, 35, 20, 0.32)',
      sea: '#2a4d69',
      seaDeep: '#1e3a5f',
      foam: '#f7eed6',
      p1: '#9a3412',
      p1Bright: '#d9480f',
      p2: '#1e3a5f',
      p2Bright: '#2563eb',
      gold: '#ca8a04',
      goldBright: '#facc15',
      fire: '#f97316',
      kraken: '#4c1d95',
      krakenDark: '#2e1065',
    };

    const AMMO_TYPES = [
      { id: 'iron', label: '铁弹', color: '#2b2118', dmg: 16, speedMul: 1.0, radius: 7 },
      { id: 'chain', label: '链弹', color: '#475569', dmg: 12, speedMul: 0.96, radius: 11 },
      { id: 'fire', label: '火弹', color: '#ea580c', dmg: 10, speedMul: 0.94, radius: 8 },
    ];

    const TARGET_WINS = 2; // BO3 三局两胜
    const GRAVITY = 560;
    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRematch = false;

    const S = {
      phase: 'ready', // ready | playing | roundEnd | matchEnd
      round: 1,
      wins: [0, 0],
      winner: -1,
      phaseTimer: 0,
      matchEndLock: 0,
      banner: '',
      subBanner: '',
      wind: 0, // horizontal acceleration
      windTarget: 0,
      windTimer: 5,
      ships: [],
      balls: [],
      tentacles: [],
      barrels: [],
      particles: [],
      popups: [],
      tentacleTimer: 5.5,
      barrelTimer: 4.0,
      shake: 0,
      t: 0,
    };

    function seaGeom() {
      const seaY = Math.max(H * 0.68, H - 155);
      const p1X = Math.max(92, W * 0.16);
      const p2X = Math.min(W - 92, W * 0.84);
      const span = Math.max(260, p2X - p1X);
      return { seaY, p1X, p2X, span };
    }

    function makeShip(idx) {
      return {
        idx,
        name: idx === 0 ? 'P1 红胡子号' : 'P2 深蓝海妖号',
        color: idx === 0 ? PAL.p1 : PAL.p2,
        bright: idx === 0 ? PAL.p1Bright : PAL.p2Bright,
        hp: 100,
        maxHp: 100,
        angle: 32, // degrees elevation (10..68)
        ammoIdx: 0,
        reload: 0,
        reloadMax: 1.05,
        repairCd: 0,
        repairAnim: 0,
        fireTimer: 0, // burning duration
        sailDebuff: 0, // torn sail duration (slower reload)
        salvoBuff: 0, // shots of double/golden salvo remaining
        recoil: 0,
        hitFlash: 0,
        sinkOffset: 0,
        bobPhase: idx * 2.1,
      };
    }

    function resetRound(keepWins = true) {
      if (!keepWins) {
        S.wins = [0, 0];
        S.round = 1;
        S.winner = -1;
      }
      S.ships = [makeShip(0), makeShip(1)];
      S.balls = [];
      S.tentacles = [];
      S.barrels = [];
      S.particles = [];
      S.popups = [];
      S.wind = (Math.random() - 0.5) * 60;
      S.windTarget = S.wind;
      S.windTimer = 5.5;
      S.tentacleTimer = 4.8;
      S.barrelTimer = 3.5;
      S.shake = 0;
      S.phase = 'ready';
      S.phaseTimer = 1.25;
      S.matchEndLock = 0;
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const h1 = Math.ceil(S.ships[0]?.hp ?? 100);
      const h2 = Math.ceil(S.ships[1]?.hp ?? 100);
      ctx.setHudInfo(`第${S.round}局(三局两胜) | 战绩 ${S.wins[0]}:${S.wins[1]} | 船体 P1:${h1}% vs P2:${h2}%`);
    }

    function spawnParticles(x, y, color, count = 12, speed = 150, size = 4, grav = 280) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * speed;
        S.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 45,
          life: 0.35 + Math.random() * 0.5,
          maxLife: 0.85,
          size: size * (0.6 + Math.random() * 0.8),
          color,
          grav,
        });
      }
    }

    function addPopup(x, y, text, color = PAL.ink, scale = 1) {
      S.popups.push({ x, y, text, color, scale, life: 1.15, maxLife: 1.15 });
    }

    function shipAnchor(sh, g) {
      const x = sh.idx === 0 ? g.p1X : g.p2X;
      const bob = Math.sin(S.t * 2.6 + sh.bobPhase) * 5;
      const y = g.seaY - 12 + bob + sh.sinkOffset;
      return { x, y };
    }

    function launchVelocity(span, angleDeg, speedMul = 1) {
      const rad = (angleDeg * Math.PI) / 180;
      const v0 = Math.sqrt(span * GRAVITY * 1.16) * speedMul;
      return { vx: Math.cos(rad) * v0, vy: -Math.sin(rad) * v0 };
    }

    function fireCannon(idx) {
      if (S.phase !== 'playing') return;
      const sh = S.ships[idx];
      if (sh.hp <= 0 || sh.reload > 0) return;

      const g = seaGeom();
      const pos = shipAnchor(sh, g);
      const dir = idx === 0 ? 1 : -1;
      const ammo = AMMO_TYPES[sh.ammoIdx];
      const isSalvo = sh.salvoBuff > 0;
      if (isSalvo) sh.salvoBuff--;

      const muzzleX = pos.x + dir * 32;
      const muzzleY = pos.y - 16;
      const shots = isSalvo ? [-4, 4] : [0];

      for (const deltaAng of shots) {
        const vel = launchVelocity(g.span, clamp(sh.angle + deltaAng, 8, 72), ammo.speedMul);
        S.balls.push({
          owner: idx,
          ammoId: ammo.id,
          color: isSalvo ? PAL.gold : ammo.color,
          dmg: ammo.dmg + (isSalvo ? 4 : 0),
          radius: ammo.radius,
          x: muzzleX,
          y: muzzleY,
          vx: vel.vx * dir,
          vy: vel.vy,
          spin: 0,
          trail: [],
        });
      }

      // Auto-cycle ammo so 4-key players also naturally unleash Iron -> Chain -> Fire!
      sh.ammoIdx = (sh.ammoIdx + 1) % AMMO_TYPES.length;
      sh.reloadMax = sh.sailDebuff > 0 ? 1.42 : 0.98;
      sh.reload = sh.reloadMax;
      sh.recoil = 1;
      S.shake = Math.max(S.shake, isSalvo ? 8 : 4.5);

      spawnParticles(muzzleX, muzzleY, '#44372d', 9, 95, 5, -30);
      spawnParticles(muzzleX, muzzleY, PAL.fire, 6, 120, 3.5, 60);
      if (isSalvo) addPopup(pos.x, pos.y - 78, '黄金双发齐射!', PAL.gold, 1.05);
      ctx.audio.sfx('explosion');
    }

    function repairShip(idx) {
      if (S.phase !== 'playing') return;
      const sh = S.ships[idx];
      if (sh.hp <= 0 || sh.repairCd > 0) return;

      const g = seaGeom();
      const pos = shipAnchor(sh, g);
      const hadFire = sh.fireTimer > 0;
      const hadSail = sh.sailDebuff > 0;

      sh.fireTimer = 0;
      sh.sailDebuff = Math.max(0, sh.sailDebuff - 2.5);
      const heal = hadFire ? 8 : 11;
      sh.hp = Math.min(sh.maxHp, sh.hp + heal);
      sh.repairCd = 2.4;
      sh.repairAnim = 0.65;
      // Repair briefly occupies crew (+0.35s reload)
      sh.reload = Math.max(sh.reload, 0.38);

      if (hadFire) {
        spawnParticles(pos.x, pos.y - 26, '#38bdf8', 16, 130, 4.5, 220);
        addPopup(pos.x, pos.y - 84, `泼水灭火! +${heal}`, '#0369a1', 1.05);
      } else if (hadSail) {
        spawnParticles(pos.x, pos.y - 46, PAL.parchmentLight, 12, 110, 4, 150);
        addPopup(pos.x, pos.y - 84, `补帆修船 +${heal}`, PAL.ink, 1.0);
      } else {
        spawnParticles(pos.x, pos.y - 16, '#a16207', 12, 110, 4, 240);
        addPopup(pos.x, pos.y - 84, `敲板抢修 +${heal}`, '#92400e', 1.0);
      }
      ctx.audio.sfx('click', 'wood');
      ctx.setTimeout(() => ctx.audio.sfx('click', 'wood'), 90);
      updateHud();
    }

    function switchAmmo(idx) {
      if (S.phase !== 'playing') return;
      const sh = S.ships[idx];
      sh.ammoIdx = (sh.ammoIdx + 1) % AMMO_TYPES.length;
      const g = seaGeom();
      const pos = shipAnchor(sh, g);
      addPopup(pos.x, pos.y - 68, `装填: ${AMMO_TYPES[sh.ammoIdx].label}`, sh.color, 0.9);
      ctx.audio.sfx('click', 'paper');
    }

    function spawnTentacle() {
      const g = seaGeom();
      // Spawn either near center channel (blocker) or threatening left/right ship!
      const roll = Math.random();
      let targetIdx = -1;
      let tx = g.p1X + g.span * (0.36 + Math.random() * 0.28);
      if (roll < 0.34) {
        targetIdx = 0;
        tx = g.p1X + g.span * 0.22;
      } else if (roll < 0.68) {
        targetIdx = 1;
        tx = g.p2X - g.span * 0.22;
      }
      S.tentacles.push({
        x: tx,
        targetIdx,
        hp: 2,
        rise: 0, // 0..1
        life: 7.5,
        slapTimer: targetIdx >= 0 ? 4.4 : 99,
        slapping: 0,
        hitFlash: 0,
        phase: Math.random() * 6,
      });
      addPopup(tx, g.seaY - 82, targetIdx >= 0 ? '⚠ 海怪袭船!' : '⚠ 海怪挡道!', PAL.kraken, 1.05);
      ctx.audio.playTone(130, 0.28, 'sawtooth', 0.22, 72);
    }

    function spawnBarrel() {
      const g = seaGeom();
      const bx = g.p1X + g.span * (0.32 + Math.random() * 0.36);
      S.barrels.push({
        x: bx,
        y: g.seaY - 6,
        vx: (Math.random() - 0.5) * 18,
        life: 11,
        bob: Math.random() * 6,
      });
    }

    function damageShip(sh, dmg, label, color, hitX, hitY) {
      sh.hp = Math.max(0, sh.hp - dmg);
      sh.hitFlash = 0.28;
      S.shake = Math.max(S.shake, dmg >= 15 ? 11 : 7);
      spawnParticles(hitX, hitY, '#78350f', 14, 170, 4.5, 320);
      spawnParticles(hitX, hitY, PAL.fire, 8, 130, 3.5, 160);
      addPopup(hitX, hitY - 26, `${label} -${dmg}`, color, dmg >= 16 ? 1.15 : 1.0);
      ctx.audio.sfx('hit');
      updateHud();

      if (sh.hp <= 0 && S.phase === 'playing') {
        const winnerIdx = 1 - sh.idx;
        S.wins[winnerIdx]++;
        S.winner = winnerIdx;
        spawnParticles(hitX, hitY - 12, PAL.fire, 30, 240, 6, 220);
        spawnParticles(hitX, hitY - 12, PAL.goldBright, 20, 200, 5, 180);
        ctx.audio.sfx('explosion');
        ctx.setTimeout(() => ctx.audio.sfx('win'), 200);
        ctx.reportScore(S.wins[0] * 100 + S.wins[1] * 100 + Math.round(S.ships[winnerIdx].hp));

        if (S.wins[winnerIdx] >= TARGET_WINS) {
          S.phase = 'matchEnd';
          S.matchEndLock = 0.55;
          S.banner = `${S.ships[winnerIdx].name} 称霸七海！`;
          S.subBanner = `总比分 ${S.wins[0]} : ${S.wins[1]} ｜ 敌舰已沉入羊皮海沟`;
          ctx.reportState('won');
        } else {
          S.phase = 'roundEnd';
          S.phaseTimer = 2.4;
          S.banner = `${S.ships[winnerIdx].name} 击沉敌舰！`;
          S.subBanner = `当前比分 ${S.wins[0]} : ${S.wins[1]} — 准备下一轮炮战`;
        }
        updateHud();
      }
    }

    function update(dt) {
      S.t += dt;
      S.shake = Math.max(0, S.shake - dt * 26);
      if (S.matchEndLock > 0) S.matchEndLock -= dt;

      // Particles & popups
      for (let i = S.particles.length - 1; i >= 0; i--) {
        const pt = S.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += pt.grav * dt;
        pt.life -= dt;
        if (pt.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.popups.length - 1; i >= 0; i--) {
        const pp = S.popups[i];
        pp.y -= 32 * dt;
        pp.life -= dt;
        if (pp.life <= 0) S.popups.splice(i, 1);
      }

      // Sink dead ship dramatically even during roundEnd/matchEnd
      for (const sh of S.ships) {
        if (sh.hp <= 0) sh.sinkOffset = Math.min(82, sh.sinkOffset + dt * 34);
        sh.recoil = Math.max(0, sh.recoil - dt * 4.5);
        sh.hitFlash = Math.max(0, sh.hitFlash - dt);
        sh.repairAnim = Math.max(0, sh.repairAnim - dt);
      }

      if (S.phase === 'ready') {
        S.phaseTimer -= dt;
        if (S.phaseTimer <= 0) {
          S.phase = 'playing';
          ctx.audio.sfx('bell');
        }
        return;
      }

      if (S.phase === 'roundEnd') {
        S.phaseTimer -= dt;
        if (S.phaseTimer <= 0) {
          S.round++;
          resetRound(true);
        }
        return;
      }

      if (S.phase !== 'playing') return;

      const g = seaGeom();

      // Shifting sea wind
      S.windTimer -= dt;
      if (S.windTimer <= 0) {
        S.windTimer = 5.5 + Math.random() * 4;
        S.windTarget = (Math.random() - 0.5) * 110;
      }
      S.wind = lerp(S.wind, S.windTarget, Math.min(1, dt * 1.4));

      // Ship controls & status ticks
      const aimRate = 52;
      if (held.has('KeyW')) S.ships[0].angle = clamp(S.ships[0].angle + aimRate * dt, 10, 68);
      if (held.has('KeyS')) S.ships[0].angle = clamp(S.ships[0].angle - aimRate * dt, 10, 68);
      if (held.has('ArrowUp')) S.ships[1].angle = clamp(S.ships[1].angle + aimRate * dt, 10, 68);
      if (held.has('ArrowDown')) S.ships[1].angle = clamp(S.ships[1].angle - aimRate * dt, 10, 68);

      for (const sh of S.ships) {
        sh.reload = Math.max(0, sh.reload - dt);
        sh.repairCd = Math.max(0, sh.repairCd - dt);
        sh.sailDebuff = Math.max(0, sh.sailDebuff - dt);
        if (sh.fireTimer > 0) {
          sh.fireTimer = Math.max(0, sh.fireTimer - dt);
          const pos = shipAnchor(sh, g);
          if (Math.random() < dt * 14) {
            spawnParticles(pos.x + (Math.random() - 0.5) * 44, pos.y - 26, PAL.fire, 1, 55, 4, -80);
          }
          const prevHp = Math.ceil(sh.hp);
          sh.hp = Math.max(0, sh.hp - 3.8 * dt);
          if (Math.ceil(sh.hp) !== prevHp) updateHud();
          if (sh.hp <= 0) {
            damageShip(sh, 1, '烈火焚船!', PAL.fire, pos.x, pos.y - 20);
            return;
          }
        }
      }

      // Kraken tentacle spawning & slapping
      S.tentacleTimer -= dt;
      if (S.tentacleTimer <= 0 && S.tentacles.length < 2) {
        spawnTentacle();
        S.tentacleTimer = 7.2 + Math.random() * 3.5;
      }
      for (let i = S.tentacles.length - 1; i >= 0; i--) {
        const tn = S.tentacles[i];
        tn.life -= dt;
        tn.hitFlash = Math.max(0, tn.hitFlash - dt);
        tn.rise = tn.life < 0.7 ? Math.max(0, tn.life / 0.7) : Math.min(1, tn.rise + dt * 2.2);

        if (tn.targetIdx >= 0 && tn.rise > 0.85) {
          tn.slapTimer -= dt;
          if (tn.slapTimer <= 0) {
            const victim = S.ships[tn.targetIdx];
            const pos = shipAnchor(victim, g);
            tn.slapping = 0.45;
            tn.life = Math.min(tn.life, 0.7);
            tn.targetIdx = -1;
            const blocked = victim.repairAnim > 0;
            damageShip(
              victim,
              blocked ? 6 : 14,
              blocked ? '抢修格挡触手!' : '啪! 海怪拍船!',
              PAL.kraken,
              pos.x,
              pos.y - 24
            );
            if (S.phase !== 'playing') return;
          }
        }
        if (tn.slapping > 0) tn.slapping -= dt;
        if (tn.life <= 0) S.tentacles.splice(i, 1);
      }

      // Floating treasure / powder barrels
      S.barrelTimer -= dt;
      if (S.barrelTimer <= 0 && S.barrels.length < 1) {
        spawnBarrel();
        S.barrelTimer = 8.5 + Math.random() * 4;
      }
      for (let i = S.barrels.length - 1; i >= 0; i--) {
        const b = S.barrels[i];
        b.life -= dt;
        b.x = clamp(b.x + b.vx * dt, g.p1X + 95, g.p2X - 95);
        b.y = g.seaY - 5 + Math.sin(S.t * 3 + b.bob) * 4;
        if (b.life <= 0) S.barrels.splice(i, 1);
      }

      // Cannonballs physics & collisions
      for (let i = S.balls.length - 1; i >= 0; i--) {
        const b = S.balls[i];
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 10) b.trail.shift();

        b.vx += S.wind * dt;
        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.spin += dt * 16;

        // 1. Check Kraken tentacle hit
        let removed = false;
        for (let j = S.tentacles.length - 1; j >= 0; j--) {
          const tn = S.tentacles[j];
          const topY = g.seaY - tn.rise * 112;
          if (Math.abs(b.x - tn.x) < 22 + b.radius && b.y > topY && b.y < g.seaY + 10) {
            const sliceDmg = b.ammoId === 'chain' ? 2 : 1;
            tn.hp -= sliceDmg;
            tn.hitFlash = 0.25;
            spawnParticles(b.x, b.y, PAL.kraken, 14, 150, 4.5, 220);
            ctx.audio.sfx('hit');
            if (tn.hp <= 0) {
              S.tentacles.splice(j, 1);
              S.ships[b.owner].salvoBuff = Math.min(3, S.ships[b.owner].salvoBuff + 2);
              addPopup(tn.x, topY, '斩断触手! 获双发齐射★', PAL.gold, 1.1);
              ctx.audio.sfx('score', 'wood');
            } else {
              addPopup(tn.x, topY, '击退海怪!', PAL.kraken, 0.92);
            }
            S.balls.splice(i, 1);
            removed = true;
            break;
          }
        }
        if (removed) continue;

        // 2. Check floating supply barrel hit
        for (let j = S.barrels.length - 1; j >= 0; j--) {
          const br = S.barrels[j];
          if (dist(b.x, b.y, br.x, br.y) < 20 + b.radius) {
            S.barrels.splice(j, 1);
            const shooter = S.ships[b.owner];
            shooter.salvoBuff = Math.min(3, shooter.salvoBuff + 2);
            shooter.hp = Math.min(shooter.maxHp, shooter.hp + 8);
            spawnParticles(br.x, br.y, PAL.goldBright, 18, 170, 4.5, 240);
            addPopup(br.x, br.y - 28, '爆桶补给! 齐射+回血★', PAL.gold, 1.05);
            ctx.audio.sfx('coin');
            S.balls.splice(i, 1);
            removed = true;
            updateHud();
            break;
          }
        }
        if (removed) continue;

        // 3. Check enemy ship hit (hull + sails!)
        const enemy = S.ships[1 - b.owner];
        const epos = shipAnchor(enemy, g);
        const hitSail =
          Math.abs(b.x - epos.x) < 34 + b.radius && b.y > epos.y - 102 && b.y < epos.y - 28;
        const hitHull =
          Math.abs(b.x - epos.x) < 48 + b.radius && b.y >= epos.y - 28 && b.y < epos.y + 24;

        if (hitSail || hitHull) {
          let dmg = b.dmg;
          let label = '轰中船体!';
          let col = b.owner === 0 ? PAL.p1 : PAL.p2;

          if (b.ammoId === 'chain') {
            enemy.sailDebuff = 4.6;
            dmg = hitSail ? b.dmg + 4 : b.dmg;
            label = hitSail ? '链弹撕帆!' : '链弹缠船!';
          } else if (b.ammoId === 'fire') {
            enemy.fireTimer = Math.max(enemy.fireTimer, 5.5);
            label = '燃烧弹起火!!';
            col = PAL.fire;
          } else if (hitHull) {
            dmg += 3;
            label = '实心弹暴击!';
          }

          S.balls.splice(i, 1);
          damageShip(enemy, dmg, label, col, b.x, b.y);
          if (S.phase !== 'playing') return;
          continue;
        }

        // 4. Water splash or out-of-bounds
        if (b.y >= g.seaY + 4) {
          spawnParticles(b.x, g.seaY, PAL.foam, 12, 115, 4, 300);
          spawnParticles(b.x, g.seaY, PAL.sea, 7, 90, 3.5, 280);
          ctx.audio.playNoise(0.09, 0.14, 500, 2200);
          S.balls.splice(i, 1);
        } else if (b.x < -80 || b.x > W + 80 || b.y > H + 80) {
          S.balls.splice(i, 1);
        }
      }
    }

    // ==================== PARCHMENT NAUTICAL CHART RENDERING ====================

    function drawChartBackdrop(g) {
      ctx.styles.drawParchment(c, W, H);
      // Warm #e9d5a7 parchment glaze
      c.fillStyle = 'rgba(233, 213, 167, 0.35)';
      c.fillRect(0, 0, W, H);

      // Decorative cartographic border frame
      c.save();
      c.strokeStyle = PAL.inkSoft;
      c.lineWidth = 2;
      c.strokeRect(10, 10, W - 20, H - 20);
      c.strokeStyle = 'rgba(54, 35, 20, 0.18)';
      c.lineWidth = 1;
      c.strokeRect(16, 16, W - 32, H - 32);

      // Center Compass Rose & Rhumb lines
      const cx = W * 0.5;
      const cy = Math.max(125, g.seaY * 0.44);
      c.strokeStyle = 'rgba(54, 35, 20, 0.11)';
      c.lineWidth = 1;
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        c.beginPath();
        c.moveTo(cx, cy);
        c.lineTo(cx + Math.cos(a) * Math.max(W, H), cy + Math.sin(a) * Math.max(W, H));
        c.stroke();
      }

      // Compass rose medallion + wind arrow!
      c.save();
      c.translate(cx, cy);
      c.strokeStyle = 'rgba(54, 35, 20, 0.34)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(0, 0, 34, 0, Math.PI * 2);
      c.arc(0, 0, 27, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 32 : 20;
        c.fillStyle = i % 2 === 0 ? 'rgba(154, 52, 18, 0.25)' : 'rgba(30, 58, 95, 0.22)';
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(Math.cos(a - 0.16) * 8, Math.sin(a - 0.16) * 8);
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        c.lineTo(Math.cos(a + 0.16) * 8, Math.sin(a + 0.16) * 8);
        c.closePath();
        c.fill();
      }

      // Wind indicator bar beneath compass
      const windMag = Math.abs(S.wind);
      const windDir = S.wind >= 0 ? 1 : -1;
      const windLabel = windMag < 10 ? '风平浪静' : `${windDir > 0 ? '东风 ▶' : '◀ 西风'} ${Math.round(windMag / 12)}级`;
      c.font = 'bold 12px serif';
      c.fillStyle = PAL.ink;
      c.textAlign = 'center';
      c.fillText(windLabel, 0, 52);
      if (windMag >= 10) {
        const len = clamp(windMag * 0.42, 12, 34) * windDir;
        c.strokeStyle = PAL.p1;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-len * 0.5, 62);
        c.lineTo(len * 0.5, 62);
        c.lineTo(len * 0.5 - windDir * 7, 57);
        c.moveTo(len * 0.5, 62);
        c.lineTo(len * 0.5 - windDir * 7, 67);
        c.stroke();
      }
      c.restore();

      // Drifting ink clouds & wind streaks
      c.strokeStyle = 'rgba(54, 35, 20, 0.13)';
      c.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        const wy = 92 + i * 32;
        const wx = ((i * 197 + S.t * (18 + S.wind * 0.6)) % (W + 120) + W + 120) % (W + 120) - 60;
        c.beginPath();
        c.moveTo(wx, wy);
        c.quadraticCurveTo(wx + 24, wy - 4, wx + 48, wy);
        c.stroke();
      }
      c.restore();
    }

    function drawSeaWaves(g, front = false) {
      c.save();
      const baseY = front ? g.seaY + 12 : g.seaY - 4;
      const grad = c.createLinearGradient(0, baseY, 0, H);
      if (front) {
        grad.addColorStop(0, 'rgba(30, 58, 95, 0.88)');
        grad.addColorStop(1, 'rgba(20, 38, 66, 0.96)');
      } else {
        grad.addColorStop(0, 'rgba(42, 77, 105, 0.65)');
        grad.addColorStop(1, 'rgba(30, 58, 95, 0.82)');
      }
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 18) {
        const y =
          baseY +
          Math.sin(x * 0.022 + S.t * (front ? 3.2 : 2.1) + (front ? 1.4 : 0)) * (front ? 7 : 5) +
          Math.cos(x * 0.055 - S.t * 1.6) * 2.5;
        c.lineTo(x, y);
      }
      c.lineTo(W, H);
      c.closePath();
      c.fill();

      // Hand-inked wave crest line
      c.strokeStyle = front ? PAL.foam : 'rgba(247, 238, 214, 0.55)';
      c.lineWidth = front ? 2.4 : 1.6;
      c.beginPath();
      for (let x = 0; x <= W; x += 18) {
        const y =
          baseY +
          Math.sin(x * 0.022 + S.t * (front ? 3.2 : 2.1) + (front ? 1.4 : 0)) * (front ? 7 : 5) +
          Math.cos(x * 0.055 - S.t * 1.6) * 2.5;
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Engraved nautical wave hatches in foreground
      if (front) {
        c.strokeStyle = 'rgba(233, 213, 167, 0.16)';
        c.lineWidth = 1.2;
        for (let row = 0; row < 3; row++) {
          const ry = baseY + 26 + row * 28;
          for (let x = 20; x < W - 20; x += 68) {
            const ox = ((x + S.t * (14 + row * 6)) % (W - 40)) + 20;
            c.beginPath();
            c.moveTo(ox, ry);
            c.quadraticCurveTo(ox + 14, ry - 4, ox + 28, ry);
            c.stroke();
          }
        }
      }
      c.restore();
    }

    function drawShip(sh, g) {
      const pos = shipAnchor(sh, g);
      const dir = sh.idx === 0 ? 1 : -1;
      const tilt =
        Math.sin(S.t * 2.2 + sh.bobPhase) * 0.05 -
        dir * sh.recoil * 0.12 +
        (sh.hp <= 0 ? dir * 0.38 : 0);

      c.save();
      c.translate(pos.x - dir * sh.recoil * 6, pos.y);
      c.rotate(tilt);

      // Mast
      c.strokeStyle = PAL.ink;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, -14);
      c.lineTo(0, -106);
      c.stroke();

      // Pennant flag fluttering with wind
      const flagDir = S.wind >= 0 ? 1 : -1;
      c.fillStyle = sh.color;
      c.beginPath();
      c.moveTo(0, -106);
      c.lineTo(flagDir * 24, -100 + Math.sin(S.t * 10) * 3);
      c.lineTo(0, -93);
      c.closePath();
      c.fill();

      // Billowing hand-drawn parchment sail (tattered if chain-shot hit!)
      c.fillStyle = sh.sailDebuff > 0 ? '#d6c3a1' : PAL.parchmentLight;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(-26, -92);
      c.quadraticCurveTo(dir * 16, -64, -22, -32);
      if (sh.sailDebuff > 0) {
        // Jagged torn bottom edge!
        c.lineTo(-8, -42);
        c.lineTo(4, -30);
        c.lineTo(14, -44);
      }
      c.lineTo(24, -32);
      c.quadraticCurveTo(dir * 38, -64, 24, -92);
      c.closePath();
      c.fill();
      c.stroke();

      // Pirate emblem on sail (crossed skull/stripe in ship color)
      c.fillStyle = sh.color;
      c.fillRect(-16, -68, 32, 10);
      c.fillStyle = PAL.parchmentLight;
      c.beginPath();
      c.arc(0, -63, 4, 0, Math.PI * 2);
      c.fill();

      // Wooden galleon hull
      c.fillStyle = sh.hitFlash > 0 ? '#fef08a' : '#6b4226';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(-48, -14);
      c.lineTo(48, -14);
      c.lineTo(36, 18);
      c.lineTo(-36, 18);
      c.closePath();
      c.fill();
      c.stroke();

      // Colored trim stripe & stern castle
      c.fillStyle = sh.color;
      c.fillRect(-44, -12, 88, 9);
      c.fillStyle = '#52301a';
      c.fillRect(dir === 1 ? -48 : 22, -26, 26, 13);
      c.strokeRect(dir === 1 ? -48 : 22, -26, 26, 13);

      // Portholes
      c.fillStyle = PAL.goldBright;
      for (const px of [-20, 0, 20]) {
        c.beginPath();
        c.arc(px, 4, 3.5, 0, Math.PI * 2);
        c.fill();
      }

      // Aimable brass broadside cannon!
      c.save();
      c.translate(dir * 16, -15);
      const rad = (-sh.angle * Math.PI) / 180;
      c.rotate(dir === 1 ? rad : Math.PI - rad);
      c.fillStyle = sh.salvoBuff > 0 ? PAL.gold : '#27272a';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(-6, -6, 30, 12, 4);
      c.fill();
      c.stroke();
      c.fillStyle = PAL.goldBright;
      c.fillRect(16, -6.5, 4, 13);
      c.restore();

      // Crackling deck fire flames when burning!
      if (sh.fireTimer > 0) {
        for (let k = -1; k <= 1; k++) {
          const fh = 16 + Math.sin(S.t * 20 + k * 2) * 6;
          c.fillStyle = PAL.fire;
          c.beginPath();
          c.moveTo(k * 16 - 8, -14);
          c.quadraticCurveTo(k * 16, -14 - fh, k * 16 + 8, -14);
          c.fill();
          c.fillStyle = PAL.goldBright;
          c.beginPath();
          c.moveTo(k * 16 - 4, -14);
          c.quadraticCurveTo(k * 16, -14 - fh * 0.65, k * 16 + 4, -14);
          c.fill();
        }
      }

      // Repair hammer/splash halo
      if (sh.repairAnim > 0) {
        c.strokeStyle = '#38bdf8';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, -18, 42 * (1 - sh.repairAnim * 0.4), 0, Math.PI * 2);
        c.stroke();
      }

      c.restore();

      // Dotted cartographic aim preview arc (first 0.44s of flight)
      if (S.phase === 'playing' && sh.hp > 0) {
        const ammo = AMMO_TYPES[sh.ammoIdx];
        const vel = launchVelocity(g.span, sh.angle, ammo.speedMul);
        const mx = pos.x + dir * 32;
        const my = pos.y - 16;
        c.save();
        c.fillStyle = sh.color;
        for (let step = 1; step <= 7; step++) {
          const dtSim = step * 0.068;
          const sx = mx + vel.vx * dir * dtSim + 0.5 * S.wind * dtSim * dtSim;
          const sy = my + vel.vy * dtSim + 0.5 * GRAVITY * dtSim * dtSim;
          c.globalAlpha = 0.72 - step * 0.08;
          c.beginPath();
          c.arc(sx, sy, 3.2 - step * 0.25, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }

      // Ship tactical status badge above mast (HP + Ammo + Reload + Fire/Sail icons)
      const bx = pos.x;
      const by = pos.y - 126;
      const ammo = AMMO_TYPES[sh.ammoIdx];
      c.save();
      c.fillStyle = 'rgba(245, 233, 202, 0.92)';
      c.strokeStyle = sh.color;
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(bx - 56, by - 24, 112, 36, 8);
      c.fill();
      c.stroke();

      // HP bar
      c.fillStyle = 'rgba(54, 35, 20, 0.16)';
      c.fillRect(bx - 48, by - 17, 96, 8);
      c.fillStyle = sh.hp > 35 ? sh.color : '#dc2626';
      c.fillRect(bx - 48, by - 17, 96 * (sh.hp / sh.maxHp), 8);

      // Next ammo + elevation angle + status
      c.font = 'bold 11px sans-serif';
      c.fillStyle = PAL.ink;
      c.textAlign = 'center';
      const extra =
        sh.fireTimer > 0 ? ' 🔥起火!' : sh.salvoBuff > 0 ? ' ★双发' : sh.sailDebuff > 0 ? ' ⛵破帆' : '';
      c.fillText(`${ammo.label} ${Math.round(sh.angle)}°${extra}`, bx, by + 5);

      // Reload progress thin line
      if (sh.reload > 0) {
        const pct = 1 - sh.reload / sh.reloadMax;
        c.fillStyle = PAL.gold;
        c.fillRect(bx - 48, by + 10, 96 * pct, 3);
      }
      c.restore();
    }

    function drawTentacles(g) {
      for (const tn of S.tentacles) {
        const h = tn.rise * 112;
        if (h < 4) continue;
        const sway = Math.sin(S.t * 4.5 + tn.phase) * 14;
        const slapDir = tn.targetIdx === 0 ? -1 : tn.targetIdx === 1 ? 1 : 0;
        const lean = tn.slapping > 0 ? slapDir * 52 : slapDir * 14;

        c.save();
        c.strokeStyle = tn.hitFlash > 0 ? PAL.goldBright : PAL.kraken;
        c.lineWidth = 18;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(tn.x, g.seaY + 14);
        c.quadraticCurveTo(tn.x + sway + lean * 0.5, g.seaY - h * 0.55, tn.x + lean - sway * 0.5, g.seaY - h);
        c.stroke();

        // Dark ink outline & suction cups
        c.strokeStyle = PAL.krakenDark;
        c.lineWidth = 4;
        c.stroke();
        c.fillStyle = '#e9d5ff';
        for (let k = 1; k <= 4; k++) {
          const u = k / 5;
          const cx = lerp(tn.x, tn.x + lean - sway * 0.5, u) + sway * (1 - u) * 0.5;
          const cy = g.seaY - h * u;
          c.beginPath();
          c.arc(cx + 5, cy, 3.2, 0, Math.PI * 2);
          c.fill();
        }

        // Slap telegraph warning icon!
        if (tn.targetIdx >= 0 && tn.slapTimer < 2.2) {
          c.fillStyle = '#dc2626';
          c.font = 'bold 16px sans-serif';
          c.textAlign = 'center';
          c.fillText('⚠ 快开炮!', tn.x + lean * 0.5, g.seaY - h - 12);
        }
        c.restore();
      }
    }

    function drawBarrels() {
      for (const br of S.barrels) {
        c.save();
        c.translate(br.x, br.y);
        c.rotate(Math.sin(S.t * 3 + br.bob) * 0.14);
        c.fillStyle = '#92400e';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(-13, -15, 26, 26, 6);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.fillRect(-13, -7, 26, 4);
        c.fillRect(-13, 3, 26, 4);
        c.font = 'bold 11px sans-serif';
        c.fillStyle = PAL.parchmentLight;
        c.textAlign = 'center';
        c.fillText('★', 0, -19);
        c.restore();
      }
    }

    function drawBalls() {
      for (const b of S.balls) {
        // Ink smoke trail
        for (let k = 0; k < b.trail.length; k++) {
          const tp = b.trail[k];
          c.fillStyle = b.ammoId === 'fire' ? 'rgba(249,115,22,0.4)' : 'rgba(54,35,20,0.22)';
          c.beginPath();
          c.arc(tp.x, tp.y, (k / b.trail.length) * 4.5, 0, Math.PI * 2);
          c.fill();
        }

        c.save();
        c.translate(b.x, b.y);
        if (b.ammoId === 'chain') {
          c.rotate(b.spin);
          c.strokeStyle = PAL.ink;
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(-10, 0);
          c.lineTo(10, 0);
          c.stroke();
          c.fillStyle = b.color;
          c.beginPath();
          c.arc(-10, 0, 5.5, 0, Math.PI * 2);
          c.arc(10, 0, 5.5, 0, Math.PI * 2);
          c.fill();
        } else if (b.ammoId === 'fire') {
          c.fillStyle = PAL.fire;
          c.shadowColor = PAL.fire;
          c.shadowBlur = 12;
          c.beginPath();
          c.arc(0, 0, b.radius, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = PAL.goldBright;
          c.beginPath();
          c.arc(0, 0, b.radius * 0.5, 0, Math.PI * 2);
          c.fill();
          c.shadowBlur = 0;
        } else {
          c.fillStyle = b.color;
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(0, 0, b.radius, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
        c.restore();
      }
    }

    function drawHUD() {
      const bw = Math.min(W - 32, 620);
      const bx = (W - bw) / 2;
      c.save();
      c.fillStyle = 'rgba(245, 233, 202, 0.92)';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2;
      c.beginPath();
      c.roundRect(bx, 12, bw, 46, 10);
      c.fill();
      c.stroke();

      c.textBaseline = 'middle';
      c.font = 'bold 15px serif';
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText('P1 红胡子号', bx + 14, 35);
      for (let i = 0; i < TARGET_WINS; i++) {
        c.fillStyle = i < S.wins[0] ? PAL.gold : 'rgba(54,35,20,0.18)';
        c.beginPath();
        c.arc(bx + 124 + i * 19, 35, 6, 0, Math.PI * 2);
        c.fill();
      }

      c.textAlign = 'center';
      c.fillStyle = PAL.ink;
      c.font = 'bold 16px serif';
      c.fillText(`☠ 第 ${S.round} 局 · 三局两胜 ☠`, W / 2, 35);

      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.font = 'bold 15px serif';
      c.fillText('P2 深蓝海妖号', bx + bw - 14, 35);
      for (let i = 0; i < TARGET_WINS; i++) {
        c.fillStyle = i < S.wins[1] ? PAL.gold : 'rgba(54,35,20,0.18)';
        c.beginPath();
        c.arc(bx + bw - 128 - i * 19, 35, 6, 0, Math.PI * 2);
        c.fill();
      }

      // Bottom parchment control ribbon
      c.fillStyle = 'rgba(245, 233, 202, 0.92)';
      c.font = 'bold 12.5px sans-serif';
      c.textAlign = 'center';
      c.fillText(
        'P1: W/S调炮 · F开炮 · A修船灭火 · D切弹   ｜   P2: I/K调炮 · O(回车)开炮 · L修船灭火 · J切弹',
        W / 2,
        H - 18
      );
      c.restore();
    }

    function drawOverlay() {
      if (S.phase === 'ready') {
        c.save();
        c.fillStyle = 'rgba(30, 20, 12, 0.32)';
        c.fillRect(0, 0, W, H);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.parchmentLight;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 5;
        c.font = 'bold 38px serif';
        c.strokeText(`第 ${S.round} 局 · 升帆备炮！`, W / 2, H * 0.44);
        c.fillText(`第 ${S.round} 局 · 升帆备炮！`, W / 2, H * 0.44);
        c.restore();
        return;
      }

      if (S.phase === 'roundEnd' || S.phase === 'matchEnd') {
        c.save();
        c.fillStyle = 'rgba(24, 16, 10, 0.56)';
        c.fillRect(0, 0, W, H);

        const cw = Math.min(W - 40, 440);
        const ch = S.phase === 'matchEnd' ? 204 : 136;
        const cx = (W - cw) / 2;
        const cy = (H - ch) / 2;
        c.fillStyle = PAL.parchmentLight;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 3.5;
        c.beginPath();
        c.roundRect(cx, cy, cw, ch, 14);
        c.fill();
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = S.winner === 0 ? PAL.p1 : PAL.p2;
        c.font = 'bold 26px serif';
        c.fillText(S.banner, W / 2, cy + 46);

        c.fillStyle = PAL.ink;
        c.font = '15px sans-serif';
        c.fillText(S.subBanner, W / 2, cy + 86);

        if (S.phase === 'matchEnd') {
          const bw = 196;
          const bh = 44;
          const bx = W / 2 - bw / 2;
          const by = cy + ch - 60;
          rematchRect = { x: bx, y: by, w: bw, h: bh };
          c.fillStyle = hoverRematch ? PAL.p1Bright : PAL.p1;
          c.beginPath();
          c.roundRect(bx, by, bw, bh, 10);
          c.fill();
          c.fillStyle = PAL.parchmentLight;
          c.font = 'bold 16px sans-serif';
          c.fillText('再来一战 (F / O)', W / 2, by + bh / 2);
        }
        c.restore();
      }
    }

    function render() {
      const g = seaGeom();
      c.save();
      if (S.shake > 0.2) {
        c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
      }

      drawChartBackdrop(g);
      drawSeaWaves(g, false);
      drawBarrels();
      drawTentacles(g);
      for (const sh of S.ships) drawShip(sh, g);
      drawSeaWaves(g, true);
      drawBalls();

      // Particles
      for (const pt of S.particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Comic nautical popups
      for (const pp of S.popups) {
        c.save();
        c.globalAlpha = clamp(pp.life / pp.maxLife, 0, 1);
        c.font = `bold ${Math.round(15 * pp.scale)}px sans-serif`;
        c.textAlign = 'center';
        c.strokeStyle = PAL.parchmentLight;
        c.lineWidth = 4;
        c.strokeText(pp.text, pp.x, pp.y);
        c.fillStyle = pp.color;
        c.fillText(pp.text, pp.x, pp.y);
        c.restore();
      }

      c.restore();
      drawHUD();
      drawOverlay();
    }

    // ==================== INPUT & LIFECYCLE ====================

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (
        S.phase === 'matchEnd' &&
        S.matchEndLock <= 0 &&
        !e.repeat &&
        (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF')
      ) {
        resetRound(false);
        return;
      }
      held.add(e.code);
      if (e.repeat || S.phase !== 'playing') return;

      // P1: W/S aim, F/Space fire, A repair/extinguish, D switch ammo
      if (e.code === 'KeyF' || e.code === 'Space') fireCannon(0);
      else if (e.code === 'KeyA') repairShip(0);
      else if (e.code === 'KeyD') switchAmmo(0);
      // P2 (mapped via ctx.onKey): I/K->Up/Down aim, O->Enter fire, L->Right repair, J->Left switch ammo
      else if (e.code === 'Enter') fireCannon(1);
      else if (e.code === 'ArrowRight') repairShip(1);
      else if (e.code === 'ArrowLeft') switchAmmo(1);
    }, 'keydown');

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      held.delete(e.code);
    }, 'keyup');

    const getCanvasPos = (e) => {
      const r = view.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e) => {
      if (S.phase !== 'matchEnd') { hoverRematch = false; return; }
      const p = getCanvasPos(e);
      hoverRematch =
        p.x >= rematchRect.x && p.x <= rematchRect.x + rematchRect.w &&
        p.y >= rematchRect.y && p.y <= rematchRect.y + rematchRect.h;
    };
    const onClick = (e) => {
      if (S.phase !== 'matchEnd') return;
      const p = getCanvasPos(e);
      if (
        p.x >= rematchRect.x && p.x <= rematchRect.x + rematchRect.w &&
        p.y >= rematchRect.y && p.y <= rematchRect.y + rematchRect.h
      ) {
        resetRound(false);
      }
    };
    view.canvas.addEventListener('mousemove', onMove);
    view.canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('mousemove', onMove);
      view.canvas.removeEventListener('click', onClick);
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    resetRound(false);
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        held.clear();
        resetRound(false);
      },
    };
  },
};
