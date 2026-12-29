// p102 - 巨神与蚁群 (Colossus vs Swarm)
// Visual Style: 浮世绘巨幅水墨版画 (Ukiyo-e Ink Woodblock: aged washi paper, sumi ink, vermilion seal, indigo wave)
// Palette: ['#f2e7d0', '#1a1917', '#c8372d', '#1d4364', '#d4a23e', '#3c6348']

export default {
  id: 'p102',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const ARENA = { x: 96, y: 102, w: 1088, h: 558 };
    const ROUND_TIME = 45;
    const DEFAULT_TARGET = 4;
    const DRONE_COUNT = 5;
    const SEAL_HP = 100;

    const PAL = {
      washi: '#f2e7d0',
      washiDeep: '#e4d4b4',
      washiDark: '#d0bc96',
      ink: '#1a1917',
      inkSoft: '#46413b',
      vermilion: '#c8372d',
      vermilionBright: '#e84a3c',
      indigo: '#1d4364',
      indigoBright: '#2c6596',
      gold: '#d4a23e',
      goldBright: '#f2c864',
      pine: '#3c6348',
      cream: '#faf4e6',
    };

    const SEAL_POS = [
      { x: 225, y: 215, kanji: '风' },
      { x: 1055, y: 215, kanji: '雷' },
      { x: 225, y: 545, kanji: '山' },
      { x: 1055, y: 545, kanji: '火' },
    ];

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let lastHud = '';

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    function sm(key, val, maxStep = 14, teleportReset = 180) {
      return ctx.smoothNet ? ctx.smoothNet(key, val, maxStep, teleportReset) : val;
    }

    function getTransform() {
      const s = Math.min(W / LW, H / LH);
      return { s, ox: (W - LW * s) * 0.5, oy: (H - LH * s) * 0.5 };
    }

    function sfxSlamTelegraph() {
      ctx.audio.playTone(130, 0.25, 'triangle', 0.2, 85);
    }
    function sfxSlamImpact() {
      ctx.audio.playNoise(0.24, 0.38, 60, 1200);
      ctx.audio.playTone(95, 0.28, 'sawtooth', 0.28, 36);
    }
    function sfxBeam() {
      ctx.audio.playTone(260, 0.45, 'sawtooth', 0.18, 190);
      ctx.audio.playNoise(0.35, 0.14, 900, 3800);
    }
    function sfxSwarmDash() {
      ctx.audio.playTone(540, 0.1, 'triangle', 0.16, 980);
      ctx.audio.playNoise(0.06, 0.1, 1800, 5200);
    }
    function sfxSealCrack() {
      ctx.audio.playNoise(0.18, 0.3, 400, 4200);
      ctx.audio.playTone(440, 0.16, 'triangle', 0.22, 880);
      ctx.setTimeout(() => ctx.audio.playTone(660, 0.2, 'sine', 0.2, 1046), 70);
    }
    function sfxDroneCrush() {
      ctx.audio.playNoise(0.12, 0.26, 220, 2400);
      ctx.audio.playTone(320, 0.15, 'square', 0.16, 90);
    }

    let state = null;

    function addCallout(text, x, y, color, dur = 1.3) {
      state.callouts.push({ text, x, y, color, life: dur, max: dur });
      if (state.callouts.length > 10) state.callouts.shift();
    }

    function spawnInk(x, y, color, count = 14, speed = 170) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.85);
        state.inkDrops.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 2.5 + Math.random() * 5.5, color, life: 0.4 + Math.random() * 0.45, max: 0.85,
        });
      }
      if (state.inkDrops.length > 260) state.inkDrops.splice(0, state.inkDrops.length - 260);
    }

    function setupRound() {
      const colossusP = state.round % 2 === 1 ? 1 : 2;
      const swarmP = 3 - colossusP;
      state.colossusP = colossusP;
      state.swarmP = swarmP;

      state.colossus = {
        x: 640, y: 380, ang: 0,
        stepT: 0,
        attackCount: 0,
        // state: 'idle' | 'slamWind' | 'slamHit' | 'beamWind' | 'beamFire' | 'rec'
        act: 'idle',
        actT: 0,
        cd: 0.4,
        aimAng: 0,
        beamSweepDir: 1,
        holdT: 0,
        wasHeld: false,
      };

      const drones = [];
      for (let i = 0; i < DRONE_COUNT; i++) {
        const a = (i / DRONE_COUNT) * Math.PI * 2;
        drones.push({
          id: i,
          x: 640 + Math.cos(a) * 240,
          y: 590 + Math.sin(a) * 32,
          vx: 0, vy: 0,
          ang: -Math.PI * 0.5,
          alive: true,
          invulnT: 0,
          dashT: 0,
        });
      }
      state.swarm = {
        cx: 640, cy: 585,
        ang: -Math.PI * 0.5,
        dashCd: 0,
        drones,
      };

      state.seals = SEAL_POS.map((sp, i) => ({
        id: i, x: sp.x, y: sp.y, kanji: sp.kanji,
        hp: SEAL_HP, broken: false, hitFlash: 0,
      }));

      state.phase = 'banner';
      state.phaseT = 2.0;
      state.roundTimer = ROUND_TIME;
      state.roundWinner = 0;
      state.roundReason = '';
      state.shockwaves = [];
      state.inkDrops = [];
      state.callouts = [];
      state.shake = 0;
      ctx.audio.playTone(392, 0.14, 'triangle', 0.18, 523);
      updateHud();
    }

    function resetMatch() {
      held.clear();
      state = {
        round: 1,
        scores: { 1: 0, 2: 0 },
        stats: {
          1: { sealsBroken: 0, dronesCrushed: 0 },
          2: { sealsBroken: 0, dronesCrushed: 0 },
        },
        phase: 'banner',
        phaseT: 2.0,
        time: 0,
        winner: 0,
        matchOverT: 0,
        colossusP: 1,
        swarmP: 2,
        colossus: null,
        swarm: null,
        seals: [],
        shockwaves: [],
        inkDrops: [],
        callouts: [],
        shake: 0,
        roundTimer: ROUND_TIME,
        roundWinner: 0,
        roundReason: '',
      };
      lastHud = '';
      ctx.reportState('playing');
      ctx.reportScore(0);
      setupRound();
    }

    function updateHud() {
      if (!state) return;
      const alive = state.swarm.drones.filter((d) => d.alive).length;
      const leftSeals = state.seals.filter((s) => !s.broken).length;
      const txt = `P1 ${state.scores[1]} : ${state.scores[2]} P2 · 第${state.round}局 P${state.colossusP}巨神 vs P${state.swarmP}蚁群 · 封印${leftSeals}/4 蚁${alive}/5 (先得${getTargetScore()}分)`;
      if (txt !== lastHud) {
        lastHud = txt;
        ctx.setHudInfo(txt);
      }
    }

    function readDir(pid) {
      let dx = 0;
      let dy = 0;
      if (pid === 1) {
        if (held.has('KeyA')) dx -= 1;
        if (held.has('KeyD')) dx += 1;
        if (held.has('KeyW')) dy -= 1;
        if (held.has('KeyS')) dy += 1;
      } else {
        if (held.has('ArrowLeft') || held.has('KeyJ')) dx -= 1;
        if (held.has('ArrowRight') || held.has('KeyL')) dx += 1;
        if (held.has('ArrowUp') || held.has('KeyI')) dy -= 1;
        if (held.has('ArrowDown') || held.has('KeyK')) dy += 1;
      }
      const len = Math.hypot(dx, dy);
      if (len > 0.01) { dx /= len; dy /= len; }
      return { dx, dy, moving: len > 0.01 };
    }

    function isActHeld(pid) {
      if (pid === 1) return held.has('KeyF') || held.has('Space');
      return held.has('Enter') || held.has('NumpadEnter') || held.has('KeyO');
    }

    function finishRound(winner, reason) {
      if (state.phase !== 'play') return;
      state.phase = 'roundEnd';
      state.phaseT = 2.4;
      state.roundWinner = winner;
      state.roundReason = reason;
      state.scores[winner] += 1;
      ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
      updateHud();
      if (state.scores[winner] >= getTargetScore()) {
        state.winner = winner;
      }
    }

    function crushDrone(d) {
      if (!d.alive || d.invulnT > 0) return;
      d.alive = false;
      state.stats[state.colossusP].dronesCrushed += 1;
      sfxDroneCrush();
      spawnInk(d.x, d.y, PAL.indigo, 16, 200);
      addCallout('碾碎!', d.x, d.y - 20, PAL.vermilion, 0.9);
      updateHud();
      const alive = state.swarm.drones.filter((x) => x.alive).length;
      if (alive === 0) {
        finishRound(state.colossusP, `巨神 P${state.colossusP} 彻底歼灭了全部 5 只蚁群!`);
      }
    }

    function triggerSwarmDash() {
      if (state.phase !== 'play') return;
      const sw = state.swarm;
      if (sw.dashCd > 0) return;
      sw.dashCd = 1.65;
      sfxSwarmDash();

      for (const d of sw.drones) {
        if (!d.alive) continue;
        d.invulnT = 0.28;
        d.dashT = 0.26;
        // Dash toward nearest unbroken seal if close, else along swarm heading
        let targetAng = sw.ang;
        let nearSeal = null;
        let bestDist = 175;
        for (const sl of state.seals) {
          if (sl.broken) continue;
          const sd = dist(d.x, d.y, sl.x, sl.y);
          if (sd < bestDist) { bestDist = sd; nearSeal = sl; }
        }
        if (nearSeal) {
          targetAng = Math.atan2(nearSeal.y - d.y, nearSeal.x - d.x);
        }
        d.vx = Math.cos(targetAng) * 470;
        d.vy = Math.sin(targetAng) * 470;
        spawnInk(d.x, d.y, PAL.goldBright, 5, 110);
      }
    }

    function startColossusAttack(isBeam) {
      const col = state.colossus;
      if (col.act !== 'idle' || col.cd > 0) return;
      col.aimAng = col.ang;
      if (isBeam) {
        col.act = 'beamWind';
        col.actT = 0.55;
        col.beamSweepDir = col.attackCount % 2 === 0 ? 1 : -1;
        sfxSlamTelegraph();
        addCallout('神眼光束!', col.x, col.y - 84, PAL.gold, 0.9);
      } else {
        col.act = 'slamWind';
        col.actT = 0.44;
        sfxSlamTelegraph();
      }
      col.attackCount += 1;
    }

    function angleDiff(a, b) {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    function updateColossus(dt) {
      const col = state.colossus;
      const inp = readDir(state.colossusP);
      const actDown = isActHeld(state.colossusP);

      if (col.cd > 0) col.cd = Math.max(0, col.cd - dt);

      // Slow heavy movement when idle
      const moveMul = col.act === 'idle' ? 1 : 0.22;
      if (inp.moving) {
        col.x = clamp(col.x + inp.dx * 118 * moveMul * dt, ARENA.x + 86, ARENA.x + ARENA.w - 86);
        col.y = clamp(col.y + inp.dy * 118 * moveMul * dt, ARENA.y + 86, ARENA.y + ARENA.h - 86);
        const tgt = Math.atan2(inp.dy, inp.dx);
        col.ang += angleDiff(tgt, col.ang) * clamp(dt * (col.act === 'idle' ? 6.5 : 1.5), 0, 1);
        const prev = Math.floor(col.stepT);
        col.stepT += dt * 2.1 * moveMul;
        if (Math.floor(col.stepT) !== prev && col.act === 'idle') {
          state.shake = Math.max(state.shake, 3.5);
          ctx.audio.playTone(76, 0.09, 'sine', 0.14, 42);
        }
      }

      // Tap = Sweep Slam, Hold >= 0.34s = Sweeping Celestial Beam!
      if (col.act === 'idle' && col.cd <= 0) {
        if (actDown) {
          col.holdT += dt;
          col.wasHeld = true;
          if (col.holdT >= 0.36) {
            col.holdT = 0;
            col.wasHeld = false;
            startColossusAttack(true);
          }
        } else if (col.wasHeld) {
          col.holdT = 0;
          col.wasHeld = false;
          startColossusAttack(false);
        }
      } else {
        col.holdT = 0;
        col.wasHeld = false;
      }

      if (col.act === 'slamWind') {
        col.actT -= dt;
        if (col.actT <= 0) {
          col.act = 'slamHit';
          col.actT = 0.22;
          state.shake = 16;
          sfxSlamImpact();
          const sx = col.x + Math.cos(col.aimAng) * 86;
          const sy = col.y + Math.sin(col.aimAng) * 86;
          state.shockwaves.push({ x: col.x, y: col.y, ang: col.aimAng, r: 225, arc: 1.25, life: 0.35, max: 0.35 });
          spawnInk(sx, sy, PAL.vermilion, 26, 260);
          spawnInk(sx, sy, PAL.ink, 18, 210);
          // Hit test drones in sweep cone (radius 230, half-angle 1.15 rad)
          for (const d of state.swarm.drones) {
            if (!d.alive || d.invulnT > 0) continue;
            const dd = dist(col.x, col.y, d.x, d.y);
            const da = Math.abs(angleDiff(Math.atan2(d.y - col.y, d.x - col.x), col.aimAng));
            if (dd <= 228 && da <= 1.18) {
              crushDrone(d);
            }
          }
        }
      } else if (col.act === 'slamHit') {
        col.actT -= dt;
        if (col.actT <= 0) {
          col.act = 'rec';
          col.actT = 0.34;
        }
      } else if (col.act === 'beamWind') {
        col.actT -= dt;
        if (col.actT <= 0) {
          col.act = 'beamFire';
          col.actT = 1.05;
          col.aimAng -= col.beamSweepDir * 0.55;
          sfxBeam();
          state.shake = 9;
        }
      } else if (col.act === 'beamFire') {
        col.actT -= dt;
        col.aimAng += col.beamSweepDir * 1.15 * dt;
        state.shake = Math.max(state.shake, 4.5);
        // Line segment hit test along beam length 520px
        const bx = Math.cos(col.aimAng);
        const by = Math.sin(col.aimAng);
        for (const d of state.swarm.drones) {
          if (!d.alive || d.invulnT > 0) continue;
          const rx = d.x - col.x;
          const ry = d.y - col.y;
          const proj = rx * bx + ry * by;
          if (proj > 40 && proj < 520) {
            const perp = Math.abs(rx * by - ry * bx);
            if (perp < 22) crushDrone(d);
          }
        }
        if (col.actT <= 0) {
          col.act = 'rec';
          col.actT = 0.48;
        }
      } else if (col.act === 'rec') {
        col.actT -= dt;
        if (col.actT <= 0) {
          col.act = 'idle';
          col.cd = 0.25;
        }
      }
    }

    function updateSwarm(dt) {
      const sw = state.swarm;
      if (sw.dashCd > 0) sw.dashCd = Math.max(0, sw.dashCd - dt);
      const inp = readDir(state.swarmP);
      if (inp.moving) {
        sw.cx = clamp(sw.cx + inp.dx * 335 * dt, ARENA.x + 28, ARENA.x + ARENA.w - 28);
        sw.cy = clamp(sw.cy + inp.dy * 335 * dt, ARENA.y + 28, ARENA.y + ARENA.h - 28);
        sw.ang = Math.atan2(inp.dy, inp.dx);
      }

      const aliveList = sw.drones.filter((d) => d.alive);
      aliveList.forEach((d, idx) => {
        if (d.invulnT > 0) d.invulnT = Math.max(0, d.invulnT - dt);
        if (d.dashT > 0) {
          d.dashT = Math.max(0, d.dashT - dt);
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vx *= 0.93;
          d.vy *= 0.93;
        } else {
          // Orbiting flock formation around swarm cursor
          const orbAng = state.time * 2.8 + (idx / Math.max(1, aliveList.length)) * Math.PI * 2;
          const orbR = 30;
          const tx = sw.cx + Math.cos(orbAng) * orbR;
          const ty = sw.cy + Math.sin(orbAng) * orbR;
          let ax = (tx - d.x) * 11;
          let ay = (ty - d.y) * 11;
          // Separation between drones
          for (const other of aliveList) {
            if (other === d) continue;
            const sd = dist(d.x, d.y, other.x, other.y);
            if (sd < 28 && sd > 0.1) {
              ax += ((d.x - other.x) / sd) * 210;
              ay += ((d.y - other.y) / sd) * 210;
            }
          }
          d.vx = clamp(d.vx + ax * dt, -340, 340) * 0.9;
          d.vy = clamp(d.vy + ay * dt, -340, 340) * 0.9;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
        }
        d.x = clamp(d.x, ARENA.x + 16, ARENA.x + ARENA.w - 16);
        d.y = clamp(d.y, ARENA.y + 16, ARENA.y + ARENA.h - 16);
        if (Math.hypot(d.vx, d.vy) > 15) d.ang = Math.atan2(d.vy, d.vx);

        // Keep drones slightly pushed out of colossus torso
        const dc = dist(d.x, d.y, state.colossus.x, state.colossus.y);
        if (dc < 64 && dc > 0.1) {
          d.x = state.colossus.x + ((d.x - state.colossus.x) / dc) * 64;
          d.y = state.colossus.y + ((d.y - state.colossus.y) / dc) * 64;
        }

        // Chip away at nearby unbroken core seals!
        for (const sl of state.seals) {
          if (sl.broken) continue;
          if (dist(d.x, d.y, sl.x, sl.y) < 58) {
            const dps = d.dashT > 0 ? 52 : 16;
            sl.hp -= dps * dt;
            sl.hitFlash = 0.15;
            if (sl.hp <= 0) {
              sl.hp = 0;
              sl.broken = true;
              state.stats[state.swarmP].sealsBroken += 1;
              sfxSealCrack();
              state.shake = 12;
              spawnInk(sl.x, sl.y, PAL.goldBright, 24, 240);
              spawnInk(sl.x, sl.y, PAL.vermilion, 14, 180);
              addCallout(`「${sl.kanji}」印碎裂!`, sl.x, sl.y - 36, PAL.vermilion, 1.4);
              updateHud();
              if (state.seals.every((s) => s.broken)) {
                finishRound(state.swarmP, `蚁群 P${state.swarmP} 击碎了全部 4 枚镇魂封印!`);
              }
            }
          }
        }
      });
    }

    function update(dt) {
      if (!state) return;
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 32);

      for (const sl of state.seals) {
        if (sl.hitFlash > 0) sl.hitFlash = Math.max(0, sl.hitFlash - dt);
      }
      for (let i = state.shockwaves.length - 1; i >= 0; i--) {
        state.shockwaves[i].life -= dt;
        if (state.shockwaves[i].life <= 0) state.shockwaves.splice(i, 1);
      }
      for (let i = state.inkDrops.length - 1; i >= 0; i--) {
        const p = state.inkDrops[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) state.inkDrops.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].y -= 22 * dt;
        state.callouts[i].life -= dt;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }

      if (state.phase === 'banner') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          state.phase = 'play';
          ctx.audio.playTone(660, 0.14, 'triangle', 0.18, 880);
        }
      } else if (state.phase === 'play') {
        state.roundTimer -= dt;
        updateColossus(dt);
        if (state.phase === 'play') updateSwarm(dt);
        if (state.phase === 'play' && state.roundTimer <= 0) {
          state.roundTimer = 0;
          finishRound(state.colossusP, `时间耗尽! 巨神 P${state.colossusP} 守住了镇魂封印!`);
        }
      } else if (state.phase === 'roundEnd') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          if (state.winner) {
            state.phase = 'matchover';
            state.matchOverT = 0;
            ctx.audio.sfx('win', 'ink');
            ctx.reportState('won');
          } else {
            state.round += 1;
            setupRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverT += dt;
      }
    }

    function rr(x, y, w, h, r) {
      const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
      c.beginPath();
      c.moveTo(x + rad, y);
      c.lineTo(x + w - rad, y);
      c.quadraticCurveTo(x + w, y, x + w, y + rad);
      c.lineTo(x + w, y + h - rad);
      c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      c.lineTo(x + rad, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - rad);
      c.lineTo(x, y + rad);
      c.quadraticCurveTo(x, y, x + rad, y);
      c.closePath();
    }

    function drawUkiyoeStage() {
      // Aged washi background
      const grad = c.createLinearGradient(0, 0, 0, LH);
      grad.addColorStop(0, PAL.washi);
      grad.addColorStop(1, PAL.washiDeep);
      c.fillStyle = grad;
      c.fillRect(0, 0, LW, LH);

      // Stylized crimson sun watermark in center
      c.fillStyle = 'rgba(200, 55, 45, 0.08)';
      c.beginPath();
      c.arc(640, 380, 210, 0, Math.PI * 2);
      c.fill();

      // Woodblock decorative wave crest borders (top & bottom of arena)
      c.save();
      c.strokeStyle = 'rgba(29, 67, 100, 0.25)';
      c.lineWidth = 2;
      for (let x = ARENA.x; x < ARENA.x + ARENA.w; x += 56) {
        c.beginPath();
        c.arc(x + 28, ARENA.y + ARENA.h, 28, Math.PI, 0);
        c.stroke();
        c.beginPath();
        c.arc(x + 28, ARENA.y + ARENA.h, 18, Math.PI, 0);
        c.stroke();
      }
      c.restore();

      // Arena sumi-ink double frame
      c.strokeStyle = PAL.ink;
      c.lineWidth = 4;
      c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      c.strokeStyle = PAL.vermilion;
      c.lineWidth = 1.5;
      c.strokeRect(ARENA.x + 6, ARENA.y + 6, ARENA.w - 12, ARENA.h - 12);

      // Vertical woodblock shrine lines connecting seals
      c.strokeStyle = 'rgba(26, 25, 23, 0.1)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(SEAL_POS[0].x, SEAL_POS[0].y);
      c.lineTo(SEAL_POS[1].x, SEAL_POS[1].y);
      c.lineTo(SEAL_POS[3].x, SEAL_POS[3].y);
      c.lineTo(SEAL_POS[2].x, SEAL_POS[2].y);
      c.closePath();
      c.stroke();
    }

    function drawSeals() {
      for (const sl of state.seals) {
        c.save();
        c.translate(sl.x, sl.y);
        if (sl.broken) {
          c.strokeStyle = 'rgba(26, 25, 23, 0.32)';
          c.lineWidth = 2;
          c.setLineDash([6, 6]);
          c.beginPath();
          c.arc(0, 0, 34, 0, Math.PI * 2);
          c.stroke();
          c.setLineDash([]);
          c.fillStyle = 'rgba(26, 25, 23, 0.35)';
          c.font = '900 22px serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('破', 0, 1);
          c.restore();
          continue;
        }

        const pulse = 0.8 + Math.sin(state.time * 5 + sl.id) * 0.2;
        c.fillStyle = sl.hitFlash > 0 ? 'rgba(242, 200, 100, 0.55)' : `rgba(212, 162, 62, ${0.22 * pulse})`;
        c.beginPath();
        c.arc(0, 0, 44, 0, Math.PI * 2);
        c.fill();

        // HP ring
        c.strokeStyle = 'rgba(26, 25, 23, 0.18)';
        c.lineWidth = 6;
        c.beginPath();
        c.arc(0, 0, 36, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = PAL.vermilion;
        c.beginPath();
        c.arc(0, 0, 36, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * (sl.hp / SEAL_HP));
        c.stroke();

        // Red hanko square stamp seal
        rr(-21, -21, 42, 42, 5);
        c.fillStyle = sl.hitFlash > 0 ? PAL.goldBright : PAL.vermilion;
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '900 22px "Songti SC", Georgia, serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(sl.kanji, 0, 1);
        c.restore();
      }
    }

    function drawColossus() {
      const col = state.colossus;
      const cx = sm('colx', col.x, 12, 160);
      const cy = sm('coly', col.y, 12, 160);
      const ang = col.ang;

      c.save();
      c.translate(cx, cy);

      // Attack telegraphs
      if (col.act === 'slamWind') {
        const prog = 1 - col.actT / 0.44;
        c.fillStyle = `rgba(200, 55, 45, ${0.14 + prog * 0.24})`;
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, 228, col.aimAng - 1.18, col.aimAng + 1.18);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.vermilion;
        c.lineWidth = 3;
        c.stroke();
      } else if (col.act === 'beamWind') {
        c.save();
        c.rotate(col.aimAng);
        c.strokeStyle = 'rgba(200, 55, 45, 0.65)';
        c.lineWidth = 4;
        c.setLineDash([12, 8]);
        c.beginPath();
        c.moveTo(45, 0);
        c.lineTo(520, 0);
        c.stroke();
        c.setLineDash([]);
        c.restore();
      } else if (col.act === 'beamFire') {
        c.save();
        c.rotate(col.aimAng);
        const bg = c.createLinearGradient(0, -24, 0, 24);
        bg.addColorStop(0, 'rgba(200,55,45,0)');
        bg.addColorStop(0.3, 'rgba(232,74,60,0.85)');
        bg.addColorStop(0.5, PAL.goldBright);
        bg.addColorStop(0.7, 'rgba(232,74,60,0.85)');
        bg.addColorStop(1, 'rgba(200,55,45,0)');
        c.fillStyle = bg;
        c.fillRect(36, -24, 490, 48);
        c.restore();
      }

      // Ground ink aura
      c.fillStyle = 'rgba(26, 25, 23, 0.16)';
      c.beginPath();
      c.ellipse(0, 12, 66, 48, 0, 0, Math.PI * 2);
      c.fill();

      // Rotate colossus upper body
      c.rotate(ang);

      // Massive armored woodblock shoulders
      c.fillStyle = PAL.ink;
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(-8, 0, 44, 62, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Giant sweeping fists
      const fistSwing = col.act === 'slamHit' ? 42 : col.act === 'slamWind' ? -24 : Math.sin(col.stepT * Math.PI) * 10;
      for (const side of [-1, 1]) {
        c.fillStyle = PAL.vermilion;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(28 + fistSwing * (side === 1 ? 1 : 0.4), side * 52, 22, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }

      // Kabuto horned helm + glowing third eye
      c.fillStyle = PAL.washi;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(4, 0, 30, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Gold crescent horns
      c.strokeStyle = PAL.gold;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(6, 0, 36, -1.15, 1.15);
      c.stroke();

      // Glowing beam eye
      c.fillStyle = col.holdT > 0.05 || col.act === 'beamFire' ? PAL.goldBright : PAL.vermilion;
      c.beginPath();
      c.ellipse(18, 0, 8, 12, 0, 0, Math.PI * 2);
      c.fill();

      // Charge ring when holding for Eye Beam
      if (col.holdT > 0.04) {
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, 74, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * clamp(col.holdT / 0.36, 0, 1));
        c.stroke();
      }
      c.restore();

      // Role tag above colossus
      c.fillStyle = PAL.vermilion;
      c.font = '900 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText(`P${state.colossusP} 巨神`, cx, cy - 72);
    }

    function drawSwarm() {
      const sw = state.swarm;
      const sx = sm('swx', sw.cx, 16, 180);
      const sy = sm('swy', sw.cy, 16, 180);

      // Subtle indigo rally ring around swarm cursor
      c.save();
      c.strokeStyle = sw.dashCd <= 0 ? 'rgba(29, 67, 100, 0.55)' : 'rgba(29, 67, 100, 0.22)';
      c.lineWidth = 2;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.arc(sx, sy, 34, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = PAL.indigo;
      c.font = '900 12px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText(`P${state.swarmP} 蚁群`, sx, sy - 42);
      c.restore();

      for (const d of sw.drones) {
        if (!d.alive) continue;
        const dx = sm(`dr${d.id}x`, d.x, 16, 180);
        const dy = sm(`dr${d.id}y`, d.y, 16, 180);
        c.save();
        c.translate(dx, dy);
        c.rotate(d.ang);

        if (d.invulnT > 0) {
          c.strokeStyle = PAL.goldBright;
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(0, 0, 17, 0, Math.PI * 2);
          c.stroke();
        }

        // Origami ant-warrior drone
        c.fillStyle = d.dashT > 0 ? PAL.goldBright : PAL.indigo;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(14, 0);
        c.lineTo(-10, -9);
        c.lineTo(-5, 0);
        c.lineTo(-10, 9);
        c.closePath();
        c.fill();
        c.stroke();

        c.fillStyle = PAL.cream;
        c.beginPath();
        c.arc(3, 0, 3, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    function drawHudAndOverlays() {
      // Top ukiyo-e bar
      rr(96, 56, 310, 36, 8);
      c.fillStyle = state.colossusP === 1 ? PAL.vermilion : PAL.indigo;
      c.fill();
      c.fillStyle = PAL.cream;
      c.font = '800 14px "PingFang SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`P1 (${state.colossusP === 1 ? '巨神' : '蚁群'}) · 胜 ${state.scores[1]}`, 112, 74);

      rr(LW - 406, 56, 310, 36, 8);
      c.fillStyle = state.colossusP === 2 ? PAL.vermilion : PAL.indigo;
      c.fill();
      c.fillStyle = PAL.cream;
      c.textAlign = 'right';
      c.fillText(`胜 ${state.scores[2]} · (${state.colossusP === 2 ? '巨神' : '蚁群'}) P2`, LW - 112, 74);

      // Center timer & title
      rr(LW * 0.5 - 120, 52, 240, 42, 10);
      c.fillStyle = PAL.ink;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.washi;
      c.font = '900 16px "PingFang SC", serif';
      c.textAlign = 'center';
      c.fillText(`巨神与蚁群 · ${Math.ceil(state.roundTimer)}s`, LW * 0.5, 73);

      // Footer
      c.fillStyle = PAL.ink;
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.washi;
      c.font = '700 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('每局攻守互换!  巨神: 移动+短按F/O横扫拍击 · 长按F/O神眼光束   |   蚁群: 移动环绕封印 · F/O 无敌突袭碎印!', LW * 0.5, LH - 22);

      // Role-swap start banner
      if (state.phase === 'banner') {
        rr(LW * 0.5 - 270, LH * 0.5 - 70, 540, 140, 16);
        c.fillStyle = 'rgba(26, 25, 23, 0.92)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = '900 28px "PingFang SC", serif';
        c.textAlign = 'center';
        c.fillText(`第 ${state.round} 局 · 角色${state.round > 1 ? '互换!' : '就位!'}`, LW * 0.5, LH * 0.5 - 22);
        c.fillStyle = PAL.cream;
        c.font = '800 18px "PingFang SC", sans-serif';
        c.fillText(`P${state.colossusP} 驾驭【巨神】  VS  P${state.swarmP} 统领【五蚁群】`, LW * 0.5, LH * 0.5 + 22);
      }

      if (state.phase === 'roundEnd') {
        rr(LW * 0.5 - 280, LH * 0.5 - 64, 560, 128, 16);
        c.fillStyle = 'rgba(26, 25, 23, 0.94)';
        c.fill();
        c.strokeStyle = PAL.vermilion;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = '900 30px "PingFang SC", serif';
        c.textAlign = 'center';
        c.fillText(`P${state.roundWinner} 拿下第 ${state.round} 局!`, LW * 0.5, LH * 0.5 - 16);
        c.fillStyle = PAL.cream;
        c.font = '700 16px "PingFang SC", sans-serif';
        c.fillText(state.roundReason, LW * 0.5, LH * 0.5 + 26);
      }

      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(26, 25, 23, 0.72)';
        c.fillRect(0, 0, LW, LH);
        const mw = 520;
        const mh = 330;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 18);
        c.fillStyle = PAL.washi;
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 4;
        c.stroke();
        c.fillStyle = PAL.vermilion;
        c.font = '900 34px "PingFang SC", serif';
        c.textAlign = 'center';
        c.fillText(`P${state.winner} 登顶浮世之巅!`, LW * 0.5, my + 74);
        c.fillStyle = PAL.ink;
        c.font = '900 32px monospace';
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, LW * 0.5, my + 124);
        c.font = '700 15px "PingFang SC", sans-serif';
        c.fillText(`击碎封印: P1 ${state.stats[1].sealsBroken}  vs  P2 ${state.stats[2].sealsBroken}`, LW * 0.5, my + 172);
        c.fillText(`碾碎蚁群: P1 ${state.stats[1].dronesCrushed}  vs  P2 ${state.stats[2].dronesCrushed}`, LW * 0.5, my + 204);

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 68;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = PAL.vermilion;
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '900 16px "PingFang SC", sans-serif';
        c.fillText('再来一局 (空格 / 回车)', LW * 0.5, by + bh * 0.5 + 1);
      }
    }

    function render() {
      if (!state) return;
      c.fillStyle = PAL.washiDeep;
      c.fillRect(0, 0, W, H);
      const tf = getTransform();
      c.save();
      c.translate(tf.ox, tf.oy);
      c.scale(tf.s, tf.s);
      if (state.shake > 0.2) {
        c.translate(Math.sin(state.time * 83) * state.shake, Math.cos(state.time * 97) * state.shake);
      }

      drawUkiyoeStage();
      drawSeals();

      // Sweep shockwaves
      for (const sw of state.shockwaves) {
        const a = clamp(sw.life / sw.max, 0, 1);
        c.save();
        c.globalAlpha = a * 0.65;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 14 * a;
        c.beginPath();
        c.arc(sw.x, sw.y, sw.r * (1.05 - a * 0.2), sw.ang - sw.arc, sw.ang + sw.arc);
        c.stroke();
        c.restore();
      }

      drawColossus();
      drawSwarm();

      // Ink drops
      for (const p of state.inkDrops) {
        c.save();
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Callouts
      for (const cl of state.callouts) {
        c.save();
        c.globalAlpha = clamp(cl.life / cl.max, 0, 1);
        c.font = '900 20px "PingFang SC", serif';
        c.textAlign = 'center';
        c.strokeStyle = PAL.washi;
        c.lineWidth = 4;
        c.strokeText(cl.text, cl.x, cl.y);
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y);
        c.restore();
      }

      drawHudAndOverlays();
      c.restore();
    }

    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      held.add(e.code);
      if (e.repeat || !state) return;
      if (state.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyF' || e.code === 'KeyO') && state.matchOverT > 0.5) {
          resetMatch();
        }
        return;
      }
      const isP1Act = e.code === 'KeyF' || e.code === 'Space';
      const isP2Act = e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO';
      if (isP1Act && state.swarmP === 1) triggerSwarmDash();
      else if (isP2Act && state.swarmP === 2) triggerSwarmDash();
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state || state.phase !== 'matchover' || state.matchOverT < 0.4) return;
      const rect = view.canvas.getBoundingClientRect();
      const tf = getTransform();
      const lx = (e.clientX - rect.left - tf.ox) / tf.s;
      const ly = (e.clientY - rect.top - tf.oy) / tf.s;
      const r = rematchRect;
      if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    resetMatch();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => {
      held.clear();
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
