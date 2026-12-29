// p057 (#165) 双人UFO飞碟吸牛赛 (2P UFO Cow Abduction)
// Visual Style: 50年代复古科幻海报 (纸艺与印刷) | Palette: ['#111827', '#84cc16', '#f472b6']

export default {
  id: 'p057',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    let W = screen.w;
    let H = screen.h;

    const STAGE_W = 800;
    const STAGE_H = 500;
    const GROUND_Y = 432;
    const MATCH_TIME = 65;

    const PAL = {
      ink: '#111827',
      skyTop: '#0b1120',
      skyMid: '#111827',
      skyLow: '#1b263b',
      p1: '#84cc16',
      p1Light: '#d9f99d',
      p1Dark: '#365314',
      p2: '#f472b6',
      p2Light: '#fbcfe8',
      p2Dark: '#831843',
      cream: '#f5eedc',
      gold: '#facc15',
      red: '#dc2626',
      hillFar: '#162336',
      hillMid: '#1c2f2f',
      pasture: '#223523',
      pastureDark: '#162417',
    };

    // Cached procedural 1950s halftone & vintage paper speckle overlay
    let paperPattern = null;
    function getPaperPattern() {
      if (paperPattern) return paperPattern;
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const p = c.getContext('2d');
      p.fillStyle = 'rgba(245, 238, 220, 0.04)';
      for (let y = 0; y < 96; y += 6) {
        for (let x = (y % 12 === 0 ? 0 : 3); x < 96; x += 6) {
          p.beginPath();
          p.arc(x, y, 1, 0, Math.PI * 2);
          p.fill();
        }
      }
      for (let i = 0; i < 160; i++) {
        p.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
        p.fillRect(Math.random() * 96, Math.random() * 96, 1.5, 1.5);
      }
      paperPattern = g.createPattern(c, 'repeat');
      return paperPattern;
    }

    // Background stars & poster props
    const stars = Array.from({ length: 44 }, (_, i) => ({
      x: ((i * 197 + 41) % (STAGE_W - 40)) + 20,
      y: ((i * 113 + 29) % 245) + 46,
      r: (i % 5 === 0) ? 2.6 : 1.3 + (i % 3) * 0.4,
      twinkle: i * 0.9,
      isCross: i % 7 === 0,
    }));

    const keys = new Set();
    let scale = 1, offX = 0, offY = 0;
    let state = 'title'; // 'title' | 'playing' | 'overtime' | 'gameover'
    let time = 0;
    let timeLeft = MATCH_TIME;
    let shake = 0;
    let flashAlpha = 0;
    let winner = 0; // 1 | 2 | 0
    let frenzyAnnounced = false;
    let spawnTimer = 0;
    let pigTimer = 5.5;
    let ufos = [];
    let critters = [];
    let farmers = [];
    let pellets = [];
    let particles = [];
    let popups = [];
    let rings = [];

    function updateViewport() {
      scale = Math.min(W / STAGE_W, H / STAGE_H);
      offX = (W - STAGE_W * scale) * 0.5;
      offY = (H - STAGE_H * scale) * 0.5;
    }

    function makeUFO(id) {
      const isP1 = id === 1;
      return {
        id,
        name: isP1 ? 'P1 绿光碟' : 'P2 粉红碟',
        color: isP1 ? PAL.p1 : PAL.p2,
        light: isP1 ? PAL.p1Light : PAL.p2Light,
        dark: isP1 ? PAL.p1Dark : PAL.p2Dark,
        x: isP1 ? STAGE_W * 0.28 : STAGE_W * 0.72,
        y: 138,
        vx: 0,
        vy: 0,
        tilt: 0,
        score: 0,
        abducted: 0,
        steals: 0,
        beamOn: false,
        beamGrace: 0,
        energy: 1,
        overheat: 0,
        stun: 0,
        invuln: 0,
        combo: 0,
        comboTimer: 0,
        humCd: 0,
        spin: isP1 ? 0 : Math.PI,
      };
    }

    function makeFarmer(x, facing = 1) {
      return {
        x,
        y: GROUND_Y,
        vx: facing * 46,
        facing,
        aimTarget: null,
        aimX: x,
        aimY: 160,
        aimTimer: 0,
        fireCd: 2.2 + Math.random() * 1.4,
        recoil: 0,
        stepPhase: Math.random() * 6,
      };
    }

    function spawnCritter(kind = 'cow', forceX = null) {
      const fromLeft = Math.random() < 0.5;
      const x = forceX !== null ? forceX : (fromLeft ? -26 : STAGE_W + 26);
      const dir = forceX !== null ? (Math.random() < 0.5 ? -1 : 1) : (fromLeft ? 1 : -1);
      const defs = {
        cow:  { pts: 10, r: 17, speed: 34, lift: 112, label: '奶牛', weight: 1.0 },
        calf: { pts: 15, r: 13, speed: 68, lift: 146, label: '快腿小牛', weight: 0.75 },
        mega: { pts: 25, r: 22, speed: 24, lift: 84,  label: '巨星花牛', weight: 1.35 },
        pig:  { pts: 30, r: 14, speed: 96, lift: 126, label: '黄金猪', weight: 0.9 },
      };
      const d = defs[kind] || defs.cow;
      critters.push({
        kind,
        pts: d.pts,
        r: d.r,
        baseSpeed: d.speed,
        liftSpeed: d.lift,
        weight: d.weight,
        label: d.label,
        x,
        y: GROUND_Y - d.r * 0.72,
        vx: dir * d.speed,
        vy: 0,
        facing: dir,
        grounded: true,
        beamedBy: 0,     // 0 | 1 | 2
        lastBeamedBy: 0,
        stolenFlag: false,
        clashTimer: 0,
        wiggle: Math.random() * 6,
        turnTimer: 1.5 + Math.random() * 2.5,
        spotSeed: Math.floor(Math.random() * 1000),
      });
    }

    function addBurst(x, y, color, count = 12, speed = 150) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * speed;
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 20,
          r: 2 + Math.random() * 3.2,
          color,
          shape: i % 3 === 0 ? 'star' : 'circle',
          life: 0.35 + Math.random() * 0.4,
          maxLife: 0.75,
        });
      }
    }

    function addPopup(x, y, text, color, scaleTxt = 1) {
      popups.push({ x, y, vy: -46, text, color, scale: scaleTxt, life: 1.05, maxLife: 1.05 });
    }

    function addRing(x, y, color, maxR = 46) {
      rings.push({ x, y, r: 8, maxR, color, life: 0.36, maxLife: 0.36 });
    }

    function playBeamPulse(ufo) {
      const f = ufo.id === 1 ? 310 + Math.sin(time * 18) * 55 : 390 + Math.sin(time * 20) * 65;
      ctx.audio.playTone(f, 0.09, 'sine', 0.08, f * 1.15);
    }

    function playAbductSfx(kind) {
      if (kind === 'pig') {
        ctx.audio.playTone(660, 0.09, 'triangle', 0.25, 1180);
        ctx.setTimeout(() => ctx.audio.playTone(990, 0.14, 'sine', 0.26, 1520), 65);
      } else {
        ctx.audio.playTone(280, 0.11, 'triangle', 0.22, 620);
        ctx.setTimeout(() => ctx.audio.playTone(540, 0.12, 'sine', 0.22, 880), 60);
      }
    }

    function playShotgunSfx() {
      ctx.audio.playNoise(0.18, 0.36, 180, 2600);
      ctx.audio.playTone(135, 0.16, 'sawtooth', 0.26, 44);
    }

    function updateHud() {
      if (!ufos.length) return;
      const p1 = ufos[0];
      const p2 = ufos[1];
      const tStr = state === 'overtime' ? '加时绝杀!' : `${Math.ceil(timeLeft)}s`;
      ctx.setHudInfo(`P1 ${p1.score}分 vs P2 ${p2.score}分 ｜ ${tStr}`);
    }

    function resetMatch(startImmediately = true) {
      ufos = [makeUFO(1), makeUFO(2)];
      critters = [];
      farmers = [makeFarmer(STAGE_W * 0.5, 1)];
      pellets = [];
      particles = [];
      popups = [];
      rings = [];
      timeLeft = MATCH_TIME;
      shake = 0;
      flashAlpha = 0;
      winner = 0;
      frenzyAnnounced = false;
      spawnTimer = 0.8;
      pigTimer = 6.0;

      // Initial herd on the pasture
      spawnCritter('cow', 165);
      spawnCritter('cow', 310);
      spawnCritter('calf', 415);
      spawnCritter('cow', 525);
      spawnCritter('cow', 645);

      state = startImmediately ? 'playing' : 'title';
      if (startImmediately) {
        ctx.reportState('playing');
        ctx.audio.sfx('bell');
        addPopup(STAGE_W * 0.5, 220, '深夜牧场开抢!', PAL.gold, 1.35);
      }
      updateHud();
    }

    function finishMatch(winId) {
      state = 'gameover';
      winner = winId;
      ctx.reportScore(Math.max(ufos[0].score, ufos[1].score));
      ctx.reportState('won');
      ctx.audio.sfx('win', 'retro');
      shake = 9;
      flashAlpha = 0.35;
      addBurst(STAGE_W * 0.5, 210, winId === 1 ? PAL.p1 : PAL.p2, 34, 240);
      addBurst(STAGE_W * 0.5, 210, PAL.gold, 24, 200);
      updateHud();
    }

    function beamContains(ufo, cx, cy, cr) {
      if (!ufo.beamOn || ufo.stun > 0) return false;
      const topY = ufo.y + 12;
      const botY = GROUND_Y + 6;
      if (cy + cr < topY || cy - cr > botY) return false;
      const frac = clamp((cy - topY) / Math.max(1, botY - topY), 0, 1);
      const halfW = lerp(24, 68, frac);
      return Math.abs(cx - ufo.x) <= halfW + cr * 0.65;
    }

    function updateUFOs(dt) {
      const configs = [
        { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', beam: 'KeyF' },
        { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', beam: 'Enter' },
      ];

      for (let i = 0; i < 2; i++) {
        const u = ufos[i];
        const c = configs[i];
        u.spin += dt * (u.beamOn ? 9 : 4.2);
        if (u.invuln > 0) u.invuln = Math.max(0, u.invuln - dt);
        if (u.comboTimer > 0) {
          u.comboTimer -= dt;
          if (u.comboTimer <= 0) u.combo = 0;
        }
        if (u.overheat > 0) u.overheat = Math.max(0, u.overheat - dt);

        if (u.stun > 0) {
          u.stun = Math.max(0, u.stun - dt);
          u.beamOn = false;
          u.beamGrace = 0;
          u.vx *= Math.pow(0.08, dt);
          u.vy *= Math.pow(0.08, dt);
          u.tilt = Math.sin(time * 42) * 0.45;
          if (Math.random() < dt * 18) {
            particles.push({
              x: u.x + (Math.random() - 0.5) * 32,
              y: u.y + (Math.random() - 0.5) * 14,
              vx: (Math.random() - 0.5) * 40,
              vy: -35 - Math.random() * 35,
              r: 3 + Math.random() * 3,
              color: Math.random() < 0.5 ? '#9ca3af' : PAL.gold,
              shape: 'circle',
              life: 0.35,
              maxLife: 0.35,
            });
          }
        } else {
          let ix = 0, iy = 0;
          if (keys.has(c.left)) ix -= 1;
          if (keys.has(c.right)) ix += 1;
          if (keys.has(c.up)) iy -= 1;
          if (keys.has(c.down)) iy += 1;
          const mag = Math.hypot(ix, iy);
          if (mag > 0) { ix /= mag; iy /= mag; }

          const holdingBeam = keys.has(c.beam);
          if (holdingBeam) u.beamGrace = 0.1;
          else if (u.beamGrace > 0) u.beamGrace = Math.max(0, u.beamGrace - dt);

          const wantsBeam = (holdingBeam || u.beamGrace > 0) && u.overheat <= 0;
          if (wantsBeam && u.energy > 0.02) {
            u.beamOn = true;
            u.energy = Math.max(0, u.energy - dt * 0.21);
            if (u.energy <= 0.01) {
              u.beamOn = false;
              u.overheat = 1.15;
              addPopup(u.x, u.y - 26, '光束过热!', PAL.red, 0.9);
              ctx.audio.sfx('error');
            } else {
              u.humCd -= dt;
              if (u.humCd <= 0) {
                playBeamPulse(u);
                u.humCd = 0.16;
              }
            }
          } else {
            u.beamOn = false;
            u.energy = Math.min(1, u.energy + dt * (u.overheat > 0 ? 0.45 : 0.36));
          }

          const maxSpeed = u.beamOn ? 235 : 325;
          const accel = 1350;
          u.vx = lerp(u.vx, ix * maxSpeed, clamp(accel * dt / maxSpeed, 0, 1));
          u.vy = lerp(u.vy, iy * maxSpeed, clamp(accel * dt / maxSpeed, 0, 1));
          u.tilt = lerp(u.tilt, (u.vx / 320) * 0.26, clamp(dt * 12, 0, 1));
        }

        u.x = clamp(u.x + u.vx * dt, 48, STAGE_W - 48);
        u.y = clamp(u.y + u.vy * dt, 86, GROUND_Y - 82);
      }

      // Soft UFO-to-UFO bump bounce (creates fun aerial jostling!)
      const u1 = ufos[0], u2 = ufos[1];
      const dx = u2.x - u1.x;
      const dy = u2.y - u1.y;
      const d = Math.hypot(dx, dy);
      const minD = 64;
      if (d > 0.1 && d < minD) {
        const nx = dx / d;
        const ny = dy / d;
        const push = (minD - d) * 0.5;
        u1.x = clamp(u1.x - nx * push, 48, STAGE_W - 48);
        u1.y = clamp(u1.y - ny * push, 86, GROUND_Y - 82);
        u2.x = clamp(u2.x + nx * push, 48, STAGE_W - 48);
        u2.y = clamp(u2.y + ny * push, 86, GROUND_Y - 82);
        u1.vx -= nx * 130; u1.vy -= ny * 90;
        u2.vx += nx * 130; u2.vy += ny * 90;
        addBurst((u1.x + u2.x) * 0.5, (u1.y + u2.y) * 0.5, PAL.cream, 6, 110);
        ctx.audio.playTone(210, 0.06, 'triangle', 0.16, 140);
      }
    }

    function updateCritters(dt) {
      const frenzy = timeLeft <= 20 || state === 'overtime';
      spawnTimer -= dt;
      const maxCritters = frenzy ? 9 : 7;
      if (spawnTimer <= 0 && critters.length < maxCritters) {
        const roll = Math.random();
        const kind = roll < 0.16 ? 'mega' : (roll < 0.42 ? 'calf' : 'cow');
        spawnCritter(kind);
        spawnTimer = frenzy ? 1.55 : 2.25;
      }

      pigTimer -= dt;
      if (pigTimer <= 0 && critters.filter((c) => c.kind === 'pig').length < (frenzy ? 2 : 1)) {
        spawnCritter('pig');
        addPopup(STAGE_W * 0.5, 365, '★ 金猪出没 +30 ★', PAL.gold, 1.15);
        ctx.audio.playTone(880, 0.1, 'triangle', 0.2, 1320);
        pigTimer = frenzy ? 6.5 : 10.5;
      }

      for (let i = critters.length - 1; i >= 0; i--) {
        const c = critters[i];
        c.wiggle += dt * (c.beamedBy ? 16 : 6);
        if (c.clashTimer > 0) c.clashTimer = Math.max(0, c.clashTimer - dt);

        const in1 = beamContains(ufos[0], c.x, c.y, c.r);
        const in2 = beamContains(ufos[1], c.x, c.y, c.r);

        if (in1 && in2) {
          // Mid-air Tug-of-War / Beam Hijack Clash!
          c.clashTimer = 0.25;
          const d1 = dist(c.x, c.y, ufos[0].x, ufos[0].y + 10);
          const d2 = dist(c.x, c.y, ufos[1].x, ufos[1].y + 10);
          // Favor the UFO positioned more directly above & closer
          const pull1 = 1 / (d1 + Math.abs(c.x - ufos[0].x) * 1.4 + 20);
          const pull2 = 1 / (d2 + Math.abs(c.x - ufos[1].x) * 1.4 + 20);
          const winnerId = pull1 >= pull2 ? 1 : 2;
          const winUfo = ufos[winnerId - 1];

          if (c.beamedBy !== 0 && c.beamedBy !== winnerId && !c.grounded) {
            c.stolenFlag = true;
            addPopup(c.x, c.y - 24, '半空截胡!', winUfo.color, 1.05);
            addBurst(c.x, c.y, PAL.gold, 10, 140);
            ctx.audio.playTone(720, 0.08, 'sawtooth', 0.18, 1080);
          }
          c.beamedBy = winnerId;
          c.lastBeamedBy = winnerId;
          c.grounded = false;

          // Tug-of-war lifts slightly slower & sparks fly!
          const targetX = winUfo.x;
          c.vx = lerp(c.vx, (targetX - c.x) * 4.5, clamp(dt * 8, 0, 1));
          c.vy = lerp(c.vy, -c.liftSpeed * 0.62, clamp(dt * 6, 0, 1));
          if (Math.random() < dt * 24) {
            particles.push({
              x: c.x + (Math.random() - 0.5) * 20,
              y: c.y + (Math.random() - 0.5) * 18,
              vx: (Math.random() - 0.5) * 180,
              vy: (Math.random() - 0.5) * 140,
              r: 2.5,
              color: Math.random() < 0.5 ? PAL.p1 : PAL.p2,
              shape: 'star',
              life: 0.22,
              maxLife: 0.22,
            });
          }
        } else if (in1 || in2) {
          const ownerId = in1 ? 1 : 2;
          const u = ufos[ownerId - 1];
          // Stealing a falling critter dropped/pulled by rival mid-air!
          if (!c.grounded && c.lastBeamedBy !== 0 && c.lastBeamedBy !== ownerId && !c.stolenFlag) {
            c.stolenFlag = true;
            addPopup(c.x, c.y - 24, '空中截胡!', u.color, 1.05);
            addBurst(c.x, c.y, PAL.gold, 10, 130);
            ctx.audio.playTone(760, 0.08, 'triangle', 0.2, 1140);
          }
          c.beamedBy = ownerId;
          c.lastBeamedBy = ownerId;
          c.grounded = false;
          c.vx = lerp(c.vx, (u.x - c.x) * 5.2, clamp(dt * 7, 0, 1));
          c.vy = lerp(c.vy, -c.liftSpeed, clamp(dt * 6.5, 0, 1));
        } else {
          c.beamedBy = 0;
          if (!c.grounded) {
            c.vy += 430 * dt;
            c.vx *= Math.pow(0.45, dt);
          } else {
            // Walk across pasture
            c.lastBeamedBy = 0;
            c.stolenFlag = false;
            c.turnTimer -= dt;
            if (c.turnTimer <= 0) {
              c.turnTimer = 1.6 + Math.random() * 2.6;
              if (Math.random() < 0.45) c.facing *= -1;
            }
            if (c.x < 46) c.facing = 1;
            if (c.x > STAGE_W - 46) c.facing = -1;
            const panic = ufos.some((u) => u.beamOn && Math.abs(u.x - c.x) < 110);
            const spd = c.baseSpeed * (panic ? 1.55 : 1);
            c.vx = lerp(c.vx, c.facing * spd, clamp(dt * 5, 0, 1));
          }
        }

        c.x += c.vx * dt;
        c.y += c.vy * dt;

        // Ground landing
        const floorY = GROUND_Y - c.r * 0.72;
        if (c.y >= floorY) {
          if (!c.grounded && c.vy > 140) {
            addBurst(c.x, GROUND_Y, '#a3e635', 5, 70);
          }
          c.y = floorY;
          c.vy = 0;
          c.grounded = true;
        }
        c.x = clamp(c.x, 26, STAGE_W - 26);

        // Check Abduction into UFO belly!
        if (c.beamedBy) {
          const u = ufos[c.beamedBy - 1];
          if (dist(c.x, c.y, u.x, u.y + 8) < c.r + 22) {
            u.combo = u.comboTimer > 0 ? Math.min(3, u.combo + 1) : 1;
            u.comboTimer = 3.2;
            const hijackBonus = c.stolenFlag ? 5 : 0;
            const comboBonus = u.combo >= 2 ? (u.combo - 1) * 5 : 0;
            const total = c.pts + hijackBonus + comboBonus;
            u.score += total;
            u.abducted += 1;
            if (c.stolenFlag) u.steals += 1;
            u.energy = Math.min(1, u.energy + 0.22);

            const tag = c.stolenFlag
              ? `截胡 +${total}!`
              : (u.combo >= 2 ? `${c.label} +${total} (${u.combo}连!)` : `+${total}`);
            addPopup(u.x, u.y - 24, tag, c.kind === 'pig' ? PAL.gold : u.light, c.kind === 'pig' || c.stolenFlag ? 1.2 : 1.0);
            addRing(u.x, u.y + 8, u.color, c.kind === 'pig' ? 76 : 52);
            addBurst(u.x, u.y + 6, c.kind === 'pig' ? PAL.gold : u.color, c.kind === 'pig' ? 22 : 13, 180);
            if (c.kind === 'pig' || c.stolenFlag) shake = Math.max(shake, 5.5);
            playAbductSfx(c.kind);
            critters.splice(i, 1);
            updateHud();

            if (state === 'overtime') {
              finishMatch(u.id);
              return;
            }
          }
        }
      }
    }

    function updateFarmers(dt) {
      const frenzy = timeLeft <= 20 || state === 'overtime';
      if (frenzy && !frenzyAnnounced) {
        frenzyAnnounced = true;
        farmers.push(makeFarmer(118, 1));
        addPopup(STAGE_W * 0.5, 195, '双农夫出动 · 最终狂潮!', PAL.red, 1.3);
        ctx.audio.sfx('drum');
        shake = 6;
      }

      for (const f of farmers) {
        if (f.recoil > 0) f.recoil = Math.max(0, f.recoil - dt);
        if (f.aimTimer > 0) {
          // Tracking & Telegraphing shotgun shot
          f.aimTimer -= dt;
          if (f.aimTarget) {
            // Track slowly during first half, then lock aim so skilled UFO can dodge!
            if (f.aimTimer > 0.32) {
              f.aimX = lerp(f.aimX, f.aimTarget.x, clamp(dt * 7, 0, 1));
              f.aimY = lerp(f.aimY, f.aimTarget.y, clamp(dt * 7, 0, 1));
              f.facing = f.aimX >= f.x ? 1 : -1;
            }
          }
          if (f.aimTimer <= 0) {
            // Fire 3-pellet buckshot spread!
            const gunX = f.x + f.facing * 12;
            const gunY = f.y - 26;
            const baseAng = Math.atan2(f.aimY - gunY, f.aimX - gunX);
            for (let k = -1; k <= 1; k++) {
              const ang = baseAng + k * 0.135;
              const spd = frenzy ? 395 : 350;
              pellets.push({
                x: gunX,
                y: gunY,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                r: 4.5,
                life: 2.2,
              });
            }
            f.recoil = 0.25;
            f.aimTarget = null;
            f.fireCd = frenzy ? 1.85 + Math.random() * 0.8 : 2.5 + Math.random() * 1.1;
            playShotgunSfx();
            addBurst(gunX, gunY, PAL.gold, 8, 130);
            shake = Math.max(shake, 4.2);
          }
        } else {
          // Patrol the ranch
          f.stepPhase += dt * 9;
          f.x += f.vx * dt;
          if (f.x < 72) { f.x = 72; f.vx = Math.abs(f.vx); }
          if (f.x > STAGE_W - 72) { f.x = STAGE_W - 72; f.vx = -Math.abs(f.vx); }
          f.facing = f.vx >= 0 ? 1 : -1;

          f.fireCd -= dt;
          if (f.fireCd <= 0) {
            // Pick a target UFO (prefer beaming / lower / leading UFO)
            const scoreUfo = (u) => {
              if (u.stun > 0) return -1000;
              return (u.beamOn ? 180 : 0) + u.y * 0.6 + u.score * 0.8 - Math.abs(u.x - f.x) * 0.2;
            };
            const target = scoreUfo(ufos[0]) >= scoreUfo(ufos[1]) ? ufos[0] : ufos[1];
            if (target.stun <= 0) {
              f.aimTarget = target;
              f.aimX = target.x;
              f.aimY = target.y;
              f.aimTimer = frenzy ? 0.72 : 0.88;
              addPopup(f.x, f.y - 46, '开火预警!', PAL.red, 0.88);
              ctx.audio.playTone(620, 0.08, 'square', 0.14, 480);
            } else {
              f.fireCd = 0.6;
            }
          }
        }
      }

      // Update shotgun pellets
      for (let i = pellets.length - 1; i >= 0; i--) {
        const p = pellets[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0 || p.x < -20 || p.x > STAGE_W + 20 || p.y < -20 || p.y > STAGE_H + 20) {
          pellets.splice(i, 1);
          continue;
        }
        // Check UFO collision
        let hit = false;
        for (const u of ufos) {
          if (u.invuln > 0) continue;
          const dx = (p.x - u.x) / 31;
          const dy = (p.y - u.y) / 16;
          if (dx * dx + dy * dy <= 1.05) {
            u.stun = 0.92;
            u.invuln = 1.45;
            u.beamOn = false;
            u.vx += p.vx * 0.48;
            u.vy = Math.min(-120, u.vy + p.vy * 0.45);
            u.combo = 0;
            shake = Math.max(shake, 8);
            flashAlpha = 0.22;
            addBurst(p.x, p.y, PAL.red, 16, 190);
            addBurst(p.x, p.y, PAL.gold, 10, 140);
            addRing(u.x, u.y, PAL.red, 64);
            addPopup(u.x, u.y - 26, '中弹失控!', PAL.red, 1.15);
            ctx.audio.sfx('explosion');
            hit = true;
            break;
          }
        }
        if (hit) pellets.splice(i, 1);
      }
    }

    function updateFX(dt) {
      if (shake > 0) shake = Math.max(0, shake - dt * 26);
      if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.4);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.25, dt);
        p.vy *= Math.pow(0.25, dt);
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y += p.vy * dt;
        p.vy *= Math.pow(0.3, dt);
        p.life -= dt;
        if (p.life <= 0) popups.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        r.r = lerp(8, r.maxR, 1 - r.life / r.maxLife);
        if (r.life <= 0) rings.splice(i, 1);
      }
    }

    // ==================== 1950s RETRO SCI-FI POSTER RENDERER ====================

    function drawStarburst(cx, cy, rOuter, rInner, pts, fill, stroke = null) {
      g.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const r = i % 2 === 0 ? rOuter : rInner;
        const a = (i * Math.PI) / pts - Math.PI / 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = 2;
        g.stroke();
      }
    }

    function drawBackdrop() {
      // Vintage poster paper outer margin
      g.fillStyle = PAL.ink;
      g.fillRect(0, 0, W, H);

      g.save();
      g.translate(offX, offY);
      g.scale(scale, scale);

      // Night sky poster gradient
      const sky = g.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, '#090f1d');
      sky.addColorStop(0.55, '#111827');
      sky.addColorStop(1, '#1e293b');
      g.fillStyle = sky;
      g.fillRect(0, 0, STAGE_W, STAGE_H);

      // Subtle retro poster rays radiating from the moon
      const moonX = 678, moonY = 104;
      g.save();
      g.translate(moonX, moonY);
      g.fillStyle = 'rgba(245, 238, 220, 0.032)';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + time * 0.025;
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, 560, a, a + 0.12);
        g.closePath();
        g.fill();
      }
      g.restore();

      // Twinkling 50s atomic stars
      for (const s of stars) {
        const alpha = 0.45 + 0.55 * Math.sin(time * 2.4 + s.twinkle);
        g.fillStyle = `rgba(245, 238, 220, ${alpha.toFixed(2)})`;
        if (s.isCross) {
          g.fillRect(s.x - s.r * 1.9, s.y - 0.8, s.r * 3.8, 1.6);
          g.fillRect(s.x - 0.8, s.y - s.r * 1.9, 1.6, s.r * 3.8);
        } else {
          g.beginPath();
          g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Vintage cream full moon with halftone craters
      g.fillStyle = PAL.cream;
      g.beginPath();
      g.arc(moonX, moonY, 34, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ddd2b8';
      g.beginPath(); g.arc(moonX - 10, moonY - 7, 7, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(moonX + 11, moonY + 8, 9, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(moonX + 6, moonY - 14, 4, 0, Math.PI * 2); g.fill();

      // Distant hills
      g.fillStyle = PAL.hillFar;
      g.beginPath();
      g.moveTo(0, GROUND_Y);
      g.quadraticCurveTo(170, 330, 360, 385);
      g.quadraticCurveTo(560, 330, STAGE_W, 380);
      g.lineTo(STAGE_W, GROUND_Y);
      g.closePath();
      g.fill();

      // Closer rolling pasture hill
      g.fillStyle = PAL.hillMid;
      g.beginPath();
      g.moveTo(0, GROUND_Y);
      g.quadraticCurveTo(140, 372, 310, 405);
      g.quadraticCurveTo(540, 368, STAGE_W, 402);
      g.lineTo(STAGE_W, GROUND_Y);
      g.closePath();
      g.fill();

      // Classic wooden Red Barn + Silo silhouette on left background
      const bx = 66, by = GROUND_Y - 10;
      // Silo
      g.fillStyle = '#6b2025';
      g.fillRect(bx + 62, by - 66, 22, 66);
      g.beginPath();
      g.arc(bx + 73, by - 66, 11, Math.PI, 0);
      g.fill();
      // Barn body
      g.fillStyle = '#8b1e24';
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(bx, by - 34);
      g.lineTo(bx + 12, by - 54);
      g.lineTo(bx + 34, by - 64);
      g.lineTo(bx + 56, by - 54);
      g.lineTo(bx + 68, by - 34);
      g.lineTo(bx + 68, by);
      g.closePath();
      g.fill();
      // Barn cream trim & X door
      g.strokeStyle = PAL.cream;
      g.lineWidth = 2;
      g.strokeRect(bx + 21, by - 26, 26, 26);
      g.beginPath();
      g.moveTo(bx + 21, by - 26); g.lineTo(bx + 47, by);
      g.moveTo(bx + 47, by - 26); g.lineTo(bx + 21, by);
      g.stroke();
      // Glowing loft window
      g.fillStyle = PAL.gold;
      g.fillRect(bx + 28, by - 48, 12, 10);

      // Wooden ranch fence along the horizon
      g.strokeStyle = '#334155';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(156, GROUND_Y - 12); g.lineTo(STAGE_W - 18, GROUND_Y - 12);
      g.moveTo(156, GROUND_Y - 5);  g.lineTo(STAGE_W - 18, GROUND_Y - 5);
      g.stroke();
      g.fillStyle = '#475569';
      for (let fx = 160; fx < STAGE_W - 16; fx += 38) {
        g.fillRect(fx, GROUND_Y - 18, 4, 20);
      }

      // Pasture foreground
      g.fillStyle = PAL.pasture;
      g.fillRect(0, GROUND_Y, STAGE_W, STAGE_H - GROUND_Y);
      g.fillStyle = PAL.pastureDark;
      g.fillRect(0, GROUND_Y + 14, STAGE_W, STAGE_H - GROUND_Y - 14);
      g.fillStyle = '#365314';
      g.fillRect(0, GROUND_Y - 2, STAGE_W, 4);

      g.restore();
    }

    function drawBeam(u) {
      if (!u.beamOn || u.stun > 0) return;
      const keyPfx = u.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', u.x, 7.2, 185) : u.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', u.y, 7.2, 185) : u.y;
      const topY = vy + 12;
      const botY = GROUND_Y + 4;
      const topW = 22;
      const botW = 68;

      g.save();
      const grad = g.createLinearGradient(vx, topY, vx, botY);
      grad.addColorStop(0, u.id === 1 ? 'rgba(132, 204, 22, 0.56)' : 'rgba(244, 114, 182, 0.56)');
      grad.addColorStop(0.65, u.id === 1 ? 'rgba(132, 204, 22, 0.24)' : 'rgba(244, 114, 182, 0.24)');
      grad.addColorStop(1, u.id === 1 ? 'rgba(132, 204, 22, 0.06)' : 'rgba(244, 114, 182, 0.06)');

      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(vx - topW, topY);
      g.lineTo(vx + topW, topY);
      g.lineTo(vx + botW, botY);
      g.lineTo(vx - botW, botY);
      g.closePath();
      g.fill();

      // Rising retro sci-fi tractor rings inside beam
      g.strokeStyle = u.light;
      g.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        const phase = (1 - ((time * 1.65 + k * 0.2) % 1));
        const ry = lerp(topY + 12, botY - 8, phase);
        const rw = lerp(topW - 2, botW - 6, phase);
        g.globalAlpha = 0.22 + (1 - phase) * 0.5;
        g.beginPath();
        g.ellipse(vx, ry, rw, 6 + phase * 5, 0, 0, Math.PI * 2);
        g.stroke();
      }
      // Ground light pool
      g.globalAlpha = 0.35;
      g.fillStyle = u.color;
      g.beginPath();
      g.ellipse(vx, GROUND_Y + 4, botW, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawCritter(c) {
      g.save();
      g.translate(c.x, c.y);
      const liftAngle = c.beamedBy ? Math.sin(c.wiggle) * 0.26 : (c.grounded ? Math.sin(c.wiggle) * 0.04 : 0.22);
      g.rotate(liftAngle);
      g.scale(c.facing, 1);

      const isPig = c.kind === 'pig';
      const isMega = c.kind === 'mega';
      const s = c.r / 16;
      g.scale(s, s);

      // Ground shadow if near ground
      if (c.grounded) {
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.beginPath();
        g.ellipse(0, 12, 16, 4, 0, 0, Math.PI * 2);
        g.fill();
      }

      if (isPig) {
        // Golden Pig shimmer aura
        g.fillStyle = 'rgba(250, 204, 21, 0.24)';
        g.beginPath();
        g.arc(0, 0, 22 + Math.sin(time * 10) * 2.5, 0, Math.PI * 2);
        g.fill();
      }

      // Legs
      const legSwing = c.beamedBy ? Math.sin(c.wiggle * 1.4) * 5 : Math.sin(c.wiggle) * 3;
      g.strokeStyle = isPig ? '#b45309' : PAL.ink;
      g.lineWidth = 3.2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-8, 6); g.lineTo(-9 + legSwing, 13);
      g.moveTo(-3, 6); g.lineTo(-3 - legSwing, 13);
      g.moveTo(5, 6);  g.lineTo(5 + legSwing, 13);
      g.moveTo(10, 6); g.lineTo(10 - legSwing, 13);
      g.stroke();

      // Body
      g.fillStyle = isPig ? PAL.gold : PAL.cream;
      g.strokeStyle = PAL.ink;
      g.lineWidth = 2.2;
      g.beginPath();
      g.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      if (isPig) {
        // Shiny gold highlight + curly tail + snout
        g.fillStyle = '#fef08a';
        g.beginPath();
        g.ellipse(-3, -4, 7, 3, -0.2, 0, Math.PI * 2);
        g.fill();
        // Snout
        g.fillStyle = '#f59e0b';
        g.beginPath();
        g.ellipse(15, 0, 4.5, 4, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        // Crown on golden pig!
        g.fillStyle = '#fde047';
        g.beginPath();
        g.moveTo(4, -9); g.lineTo(6, -16); g.lineTo(9, -11); g.lineTo(12, -16); g.lineTo(14, -9);
        g.closePath();
        g.fill();
        g.stroke();
      } else {
        // Dairy cow black spots
        g.fillStyle = isMega ? '#7c2d12' : '#1f2937';
        g.beginPath(); g.ellipse(-5, -2, 5, 4, 0.3, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(4, 3, 4.5, 3.2, -0.2, 0, Math.PI * 2); g.fill();
        // Head
        g.fillStyle = PAL.cream;
        g.beginPath();
        g.ellipse(14, -4, 7.5, 6, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        // Pink muzzle
        g.fillStyle = '#fda4af';
        g.beginPath();
        g.ellipse(18, -2, 4.2, 3.5, 0, 0, Math.PI * 2);
        g.fill();
        // Horns
        g.strokeStyle = isMega ? PAL.gold : '#d6d3d1';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(11, -9); g.lineTo(9, -14);
        g.moveTo(15, -9); g.lineTo(16, -14);
        g.stroke();
        if (isMega) {
          // Star badge on mega cow
          drawStarburst(0, -1, 6, 2.8, 5, PAL.gold);
        }
      }

      // Eye (wide panic eye when beamed!)
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(isPig ? 10 : 14, isPig ? -3 : -6, c.beamedBy ? 3.2 : 2.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = PAL.ink;
      g.beginPath();
      g.arc(isPig ? 10.6 : 14.6, isPig ? -3 : -6, 1.3, 0, Math.PI * 2);
      g.fill();

      g.restore();

      // Tug-of-war clash indicator
      if (c.clashTimer > 0) {
        g.save();
        g.strokeStyle = PAL.gold;
        g.lineWidth = 2.5;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.arc(c.x, c.y, c.r + 7, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }

    function drawFarmer(f) {
      g.save();
      g.translate(f.x, f.y);

      // Telegraph laser sight when aiming!
      if (f.aimTimer > 0) {
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(time * 28));
        g.save();
        g.strokeStyle = `rgba(220, 38, 38, ${(0.35 + pulse * 0.55).toFixed(2)})`;
        g.lineWidth = f.aimTimer < 0.32 ? 3 : 2;
        g.setLineDash([8, 6]);
        g.beginPath();
        g.moveTo(f.facing * 12, -26);
        g.lineTo(f.aimX - f.x, f.aimY - f.y);
        g.stroke();
        g.setLineDash([]);
        // Target reticle
        g.beginPath();
        g.arc(f.aimX - f.x, f.aimY - f.y, 12 + (1 - pulse) * 6, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      const bob = f.aimTimer > 0 ? 0 : Math.abs(Math.sin(f.stepPhase)) * 2.5;
      g.translate(0, -bob);

      // Boots & overalls
      g.fillStyle = '#1e3a8a';
      g.strokeStyle = PAL.ink;
      g.lineWidth = 2;
      g.fillRect(-7, -22, 14, 15);
      g.strokeRect(-7, -22, 14, 15);
      // Red plaid shirt shoulder
      g.fillStyle = PAL.red;
      g.fillRect(-8, -26, 16, 7);
      // Legs
      const stride = f.aimTimer > 0 ? 0 : Math.sin(f.stepPhase) * 4;
      g.fillStyle = '#451a03';
      g.fillRect(-6 + stride, -7, 5, 7);
      g.fillRect(1 - stride, -7, 5, 7);

      // Head
      g.fillStyle = '#fed7aa';
      g.beginPath();
      g.arc(0, -32, 6.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Straw ranch hat
      g.fillStyle = '#eab308';
      g.beginPath();
      g.ellipse(0, -37, 13, 3.2, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillRect(-6, -44, 12, 7);
      g.strokeRect(-6, -44, 12, 7);
      g.fillStyle = PAL.red;
      g.fillRect(-6, -39, 12, 2);

      // Shotgun aimed at target
      const gunAng = f.aimTimer > 0
        ? Math.atan2(f.aimY - (f.y - 26), f.aimX - (f.x + f.facing * 8))
        : (f.facing > 0 ? -0.3 : Math.PI + 0.3);
      g.save();
      g.translate(f.facing * 4, -24);
      g.rotate(gunAng);
      const kick = f.recoil > 0 ? -5 : 0;
      g.fillStyle = '#78350f';
      g.fillRect(-6 + kick, -2.5, 11, 5);
      g.fillStyle = '#cbd5e1';
      g.fillRect(4 + kick, -2, 18, 3.6);
      g.strokeStyle = PAL.ink;
      g.lineWidth = 1.5;
      g.strokeRect(4 + kick, -2, 18, 3.6);
      if (f.recoil > 0.14) {
        drawStarburst(25, 0, 11, 4, 6, PAL.gold, PAL.red);
      }
      g.restore();

      g.restore();
    }

    function drawUFO(u) {
      const keyPfx = u.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', u.x, 7.2, 185) : u.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', u.y, 7.2, 185) : u.y;
      g.save();
      g.translate(vx, vy + Math.sin(time * 4.5 + u.id * 2) * 3);
      g.rotate(u.tilt);

      if (u.invuln > 0 && Math.floor(time * 16) % 2 === 0) {
        g.globalAlpha = 0.55;
      }

      // Retro 50s glass dome
      g.fillStyle = u.light;
      g.strokeStyle = PAL.ink;
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(0, -6, 16, Math.PI, 0);
      g.closePath();
      g.fill();
      g.stroke();

      // Cute little alien pilot inside dome
      g.fillStyle = u.dark;
      g.beginPath();
      g.arc(0, -10, 6.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = PAL.cream;
      g.beginPath();
      g.ellipse(-2.3, -10.5, 1.8, 2.3, -0.2, 0, Math.PI * 2);
      g.ellipse(2.3, -10.5, 1.8, 2.3, 0.2, 0, Math.PI * 2);
      g.fill();

      // Main metallic saucer hull
      g.fillStyle = u.color;
      g.beginPath();
      g.ellipse(0, 2, 34, 11.5, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Cream poster accent stripe
      g.fillStyle = PAL.cream;
      g.beginPath();
      g.ellipse(0, -1, 25, 4.5, 0, 0, Math.PI * 2);
      g.fill();

      // Bottom tractor emitter pod
      g.fillStyle = u.beamOn ? PAL.gold : '#334155';
      g.beginPath();
      g.ellipse(0, 11, 13, 4.5, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Spinning saucer rim lights
      for (let k = 0; k < 5; k++) {
        const phase = u.spin + (k * Math.PI * 2) / 5;
        const lx = Math.cos(phase) * 26;
        const ly = 2.5 + Math.sin(phase) * 3.5;
        if (Math.sin(phase) > -0.35) {
          g.fillStyle = k % 2 === 0 ? PAL.gold : PAL.cream;
          g.beginPath();
          g.arc(lx, ly, 2.8, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Stun stars
      if (u.stun > 0) {
        for (let k = 0; k < 3; k++) {
          const a = time * 9 + k * 2.1;
          drawStarburst(Math.cos(a) * 26, -22 + Math.sin(a) * 6, 6, 2.5, 4, PAL.gold, PAL.ink);
        }
      }

      g.restore();

      // Energy bar & Player tag floating cleanly above UFO
      const barW = 46;
      const bx = vx - barW * 0.5;
      const by = vy - 34;
      g.fillStyle = 'rgba(17, 24, 39, 0.85)';
      g.fillRect(bx - 1, by - 1, barW + 2, 7);
      g.fillStyle = u.overheat > 0 ? PAL.red : u.color;
      g.fillRect(bx, by, barW * u.energy, 5);
      g.strokeStyle = PAL.cream;
      g.lineWidth = 1;
      g.strokeRect(bx - 1, by - 1, barW + 2, 7);

      g.fillStyle = u.light;
      g.font = 'bold 11px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.fillText(u.id === 1 ? 'P1' : 'P2', vx, by - 4);
    }

    function drawHUD() {
      // Vintage 50s Sci-Fi Poster Header Strip
      g.fillStyle = 'rgba(11, 17, 32, 0.9)';
      g.fillRect(14, 10, STAGE_W - 28, 46);
      g.strokeStyle = PAL.cream;
      g.lineWidth = 2;
      g.strokeRect(14, 10, STAGE_W - 28, 46);

      const p1 = ufos[0];
      const p2 = ufos[1];

      // P1 Badge
      g.fillStyle = PAL.p1;
      g.fillRect(22, 17, 10, 32);
      g.textAlign = 'left';
      g.fillStyle = PAL.p1Light;
      g.font = 'bold 12px system-ui, sans-serif';
      g.fillText('P1 绿光碟 · WASD+F', 40, 29);
      g.fillStyle = PAL.cream;
      g.font = '900 20px system-ui, sans-serif';
      g.fillText(`${p1.score} 分`, 40, 50);

      // P2 Badge
      g.fillStyle = PAL.p2;
      g.fillRect(STAGE_W - 32, 17, 10, 32);
      g.textAlign = 'right';
      g.fillStyle = PAL.p2Light;
      g.font = 'bold 12px system-ui, sans-serif';
      g.fillText('IJKL+O/回车 · P2 粉红碟', STAGE_W - 40, 29);
      g.fillStyle = PAL.cream;
      g.font = '900 20px system-ui, sans-serif';
      g.fillText(`${p2.score} 分`, STAGE_W - 40, 50);

      // Center Timer Badge (Retro Starburst / Pill)
      const isUrgent = timeLeft <= 12 || state === 'overtime';
      g.fillStyle = isUrgent ? PAL.red : PAL.cream;
      g.beginPath();
      g.roundRect(STAGE_W * 0.5 - 66, 15, 132, 36, 6);
      g.fill();
      g.strokeStyle = PAL.ink;
      g.lineWidth = 2;
      g.stroke();

      g.textAlign = 'center';
      g.fillStyle = isUrgent ? PAL.cream : PAL.ink;
      g.font = '900 20px system-ui, sans-serif';
      const label = state === 'overtime' ? '加时绝杀!' : `${Math.ceil(timeLeft)}s`;
      g.fillText(label, STAGE_W * 0.5, 40);

      // Vintage poster double-frame border around stage
      g.strokeStyle = PAL.cream;
      g.lineWidth = 3;
      g.strokeRect(6, 6, STAGE_W - 12, STAGE_H - 12);
      g.strokeStyle = 'rgba(245, 238, 220, 0.35)';
      g.lineWidth = 1;
      g.strokeRect(10, 10, STAGE_W - 20, STAGE_H - 20);
    }

    function drawOverlayCard() {
      if (state !== 'title' && state !== 'gameover') return;
      g.fillStyle = 'rgba(9, 15, 29, 0.72)';
      g.fillRect(0, 0, STAGE_W, STAGE_H);

      const cw = 520, ch = 310;
      const cx = (STAGE_W - cw) * 0.5;
      const cy = (STAGE_H - ch) * 0.5 + 8;

      // Retro poster card with hard offset shadow
      g.fillStyle = PAL.p2;
      g.fillRect(cx + 8, cy + 8, cw, ch);
      g.fillStyle = PAL.cream;
      g.fillRect(cx, cy, cw, ch);
      g.strokeStyle = PAL.ink;
      g.lineWidth = 4;
      g.strokeRect(cx, cy, cw, ch);
      g.strokeStyle = PAL.p1;
      g.lineWidth = 2;
      g.strokeRect(cx + 7, cy + 7, cw - 14, ch - 14);

      g.textAlign = 'center';
      if (state === 'title') {
        drawStarburst(cx + 56, cy + 50, 26, 13, 10, PAL.gold, PAL.ink);
        g.fillStyle = PAL.ink;
        g.font = '900 11px system-ui, sans-serif';
        g.fillText('1957', cx + 56, cy + 54);

        g.fillStyle = PAL.ink;
        g.font = '900 32px system-ui, sans-serif';
        g.fillText('双人UFO飞碟吸牛赛', STAGE_W * 0.5, cy + 62);

        g.fillStyle = '#475569';
        g.font = 'bold 14px system-ui, sans-serif';
        g.fillText('深夜牧场大作战 · 牵引光束抢奶牛、夺金猪、半空截胡！', STAGE_W * 0.5, cy + 92);

        // Two control columns
        g.fillStyle = PAL.ink;
        g.fillRect(cx + 30, cy + 114, 218, 86);
        g.fillStyle = PAL.p1;
        g.font = '900 15px system-ui, sans-serif';
        g.fillText('P1 绿光飞碟', cx + 139, cy + 140);
        g.fillStyle = PAL.cream;
        g.font = 'bold 13px system-ui, sans-serif';
        g.fillText('WASD 飞行', cx + 139, cy + 164);
        g.fillText('按住 F 发射牵引光束', cx + 139, cy + 184);

        g.fillStyle = PAL.ink;
        g.fillRect(cx + 272, cy + 114, 218, 86);
        g.fillStyle = PAL.p2;
        g.font = '900 15px system-ui, sans-serif';
        g.fillText('P2 粉红飞碟', cx + 381, cy + 140);
        g.fillStyle = PAL.cream;
        g.font = 'bold 13px system-ui, sans-serif';
        g.fillText('IJKL / 方向键 飞行', cx + 381, cy + 164);
        g.fillText('按住 O / 回车 牵引光束', cx + 381, cy + 184);

        g.fillStyle = '#7f1d1d';
        g.font = 'bold 13px system-ui, sans-serif';
        g.fillText('奶牛+10 · 小牛+15 · 巨星牛+25 · 金猪+30 · 小心农夫猎枪!', STAGE_W * 0.5, cy + 228);

        // Start button pill
        g.fillStyle = PAL.p1;
        g.fillRect(STAGE_W * 0.5 - 125, cy + 246, 250, 42);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 3;
        g.strokeRect(STAGE_W * 0.5 - 125, cy + 246, 250, 42);
        g.fillStyle = PAL.ink;
        g.font = '900 17px system-ui, sans-serif';
        g.fillText('按 F / O / 空格 / 点击开战', STAGE_W * 0.5, cy + 273);
      } else {
        const p1 = ufos[0], p2 = ufos[1];
        const winColor = winner === 1 ? PAL.p1 : PAL.p2;
        const winTitle = winner === 1 ? 'P1 绿光碟夺冠！' : 'P2 粉红碟夺冠！';

        drawStarburst(STAGE_W * 0.5, cy + 48, 34, 18, 12, PAL.gold, PAL.ink);
        g.fillStyle = PAL.ink;
        g.font = '900 18px system-ui, sans-serif';
        g.fillText('WIN', STAGE_W * 0.5, cy + 54);

        g.fillStyle = PAL.ink;
        g.font = '900 32px system-ui, sans-serif';
        g.fillText(winTitle, STAGE_W * 0.5, cy + 114);

        // Score summary boxes
        const drawBox = (bx, u, col) => {
          g.fillStyle = PAL.ink;
          g.fillRect(bx, cy + 132, 212, 92);
          g.strokeStyle = col;
          g.lineWidth = 3;
          g.strokeRect(bx, cy + 132, 212, 92);
          g.fillStyle = col;
          g.font = '900 16px system-ui, sans-serif';
          g.fillText(u.name, bx + 106, cy + 158);
          g.fillStyle = PAL.cream;
          g.font = '900 26px system-ui, sans-serif';
          g.fillText(`${u.score} 分`, bx + 106, cy + 190);
          g.fillStyle = '#cbd5e1';
          g.font = 'bold 12px system-ui, sans-serif';
          g.fillText(`吸走 ${u.abducted} 只 · 截胡 ${u.steals} 次`, bx + 106, cy + 212);
        };
        drawBox(cx + 34, p1, PAL.p1);
        drawBox(cx + 274, p2, PAL.p2);

        // Rematch button
        g.fillStyle = winColor;
        g.fillRect(STAGE_W * 0.5 - 125, cy + 244, 250, 44);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 3;
        g.strokeRect(STAGE_W * 0.5 - 125, cy + 244, 250, 44);
        g.fillStyle = PAL.ink;
        g.font = '900 17px system-ui, sans-serif';
        g.fillText('按 F / O / 空格 / 点击再来一局', STAGE_W * 0.5, cy + 272);
      }
    }

    function render() {
      drawBackdrop();

      g.save();
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 1.4 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 1.4 : 0;
      g.translate(offX + sx * scale, offY + sy * scale);
      g.scale(scale, scale);

      // Beams behind critters & UFOs
      for (const u of ufos) drawBeam(u);

      // Farmers
      for (const f of farmers) drawFarmer(f);

      // Critters
      for (const c of critters) drawCritter(c);

      // Pellets
      for (const p of pellets) {
        g.fillStyle = PAL.gold;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = PAL.red;
        g.lineWidth = 2;
        g.stroke();
      }

      // UFOs
      for (const u of ufos) drawUFO(u);

      // Shockwave rings
      for (const r of rings) {
        g.save();
        g.globalAlpha = clamp(r.life / r.maxLife, 0, 1);
        g.strokeStyle = r.color;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        if (p.shape === 'star') {
          drawStarburst(p.x, p.y, p.r * 1.8, p.r * 0.7, 4, p.color);
        } else {
          g.fillStyle = p.color;
          g.beginPath();
          g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }

      // Floating comic popups
      for (const p of popups) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.textAlign = 'center';
        g.font = `900 ${Math.round(16 * p.scale)}px system-ui, sans-serif`;
        g.lineWidth = 4;
        g.strokeStyle = PAL.ink;
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
        g.restore();
      }

      // Subtle vintage risograph paper grain over scene
      const pat = getPaperPattern();
      if (pat) {
        g.fillStyle = pat;
        g.fillRect(0, 0, STAGE_W, STAGE_H);
      }

      if (flashAlpha > 0) {
        g.fillStyle = `rgba(245, 238, 220, ${flashAlpha.toFixed(2)})`;
        g.fillRect(0, 0, STAGE_W, STAGE_H);
      }

      drawHUD();
      drawOverlayCard();

      g.restore();
    }

    // ==================== INPUT & LIFECYCLE ====================

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);

      if ((state === 'title' || state === 'gameover') && !e.repeat) {
        if (['KeyF', 'Enter', 'Space'].includes(e.code)) {
          e.preventDefault();
          resetMatch(true);
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onBlur = () => keys.clear();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    const onPointerDown = () => {
      if (state === 'title' || state === 'gameover') {
        resetMatch(true);
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = screen.resize();
      W = s.w;
      H = s.h;
      updateViewport();
    });

    updateViewport();
    resetMatch(false);

    ctx.raf((dt) => {
      time += dt;
      if (state === 'playing' || state === 'overtime') {
        updateUFOs(dt);
        updateCritters(dt);
        updateFarmers(dt);
        if (state === 'playing') {
          const prevSec = Math.ceil(timeLeft);
          timeLeft = Math.max(0, timeLeft - dt);
          if (Math.ceil(timeLeft) !== prevSec) {
            updateHud();
            if (timeLeft <= 5 && timeLeft > 0) {
              ctx.audio.playTone(740, 0.06, 'square', 0.12);
            }
          }
          if (timeLeft <= 0) {
            if (ufos[0].score !== ufos[1].score) {
              finishMatch(ufos[0].score > ufos[1].score ? 1 : 2);
            } else {
              state = 'overtime';
              addPopup(STAGE_W * 0.5, 200, '平分加时 · 下一只决胜!', PAL.gold, 1.35);
              ctx.audio.sfx('bell');
              updateHud();
            }
          }
        }
      } else {
        // Gentle idle animation on title screen
        for (const u of ufos) u.spin += dt * 3;
      }
      updateFX(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        keys.clear();
        resetMatch(true);
      },
    };
  },
};
