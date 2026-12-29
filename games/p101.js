// p101 - 人群伪装·找出真人 (Crowd Impostor Hunt)
// Visual Style: 复古法式电影广场 (Muted Retro Cinema Plaza - sepia cobbles, marquee cream, slate shadows)
// Palette: ['#d8d0c0', '#3b424c', '#f5ecd7', '#9e2a3b', '#2e6f73', '#c99846']

export default {
  id: 'p101',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const PLAZA = { x: 110, y: 116, w: 1060, h: 536 };
    const FOUNTAIN = { x: 640, y: 384, r: 66 };
    const NPC_COUNT = 24;
    const WALK_SPEED = 112;
    const TAG_RANGE = 76;
    const TASK_TIME = 1.05;
    const TASKS_TO_WIN = 3;
    const ROUND_TIME = 52;
    const FREEZE_DUR = 2.4;
    const DEFAULT_TARGET = 3;

    const PAL = {
      bg: '#23272e',
      cobble: '#d8d0c0',
      cobbleAlt: '#cdc3b0',
      cobbleLine: 'rgba(59, 66, 76, 0.14)',
      slate: '#3b424c',
      slateDark: '#262b33',
      cream: '#f5ecd7',
      creamDim: '#dfd3ba',
      burgundy: '#9e2a3b',
      burgundyBright: '#d64558',
      teal: '#2e6f73',
      tealBright: '#47a3a8',
      ochre: '#c99846',
      ochreBright: '#ecc167',
      ink: '#1a1c20',
      water: '#6f8e94',
      waterLight: '#9cb8bd',
    };

    const COAT_SHADES = ['#5a534a', '#645c52', '#52575e', '#695f55', '#585e59'];
    const HAT_SHADES = ['#33302c', '#3c3732', '#2e3338', '#3e3831', '#343835'];

    const PILLARS = [
      { id: 0, x: 245, y: 215, label: '海报柱·甲', movie: 'LA NUIT' },
      { id: 1, x: 1035, y: 215, label: '海报柱·乙', movie: 'LE MATIN' },
      { id: 2, x: 245, y: 555, label: '海报柱·丙', movie: 'CINÉMA' },
      { id: 3, x: 1035, y: 555, label: '海报柱·丁', movie: 'OMBRES' },
    ];

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    function sm(key, val, maxStep = 14, teleportReset = 170) {
      return ctx.smoothNet ? ctx.smoothNet(key, val, maxStep, teleportReset) : val;
    }

    function getTransform() {
      const s = Math.min(W / LW, H / LH);
      return { s, ox: (W - LW * s) * 0.5, oy: (H - LH * s) * 0.5 };
    }

    function sfxFootstep() {
      ctx.audio.playNoise(0.025, 0.04, 700, 2200);
    }
    function sfxChalkDone() {
      ctx.audio.playNoise(0.09, 0.14, 2200, 6200);
      ctx.audio.playTone(587, 0.12, 'triangle', 0.18, 880);
    }
    function sfxWhistleMiss() {
      ctx.audio.playTone(1480, 0.14, 'sine', 0.22, 1220);
      ctx.setTimeout(() => ctx.audio.playTone(1340, 0.18, 'sine', 0.2, 920), 110);
      ctx.audio.playNoise(0.08, 0.15, 1600, 5000);
    }
    function sfxBustHit() {
      ctx.audio.playNoise(0.14, 0.28, 300, 2800);
      ctx.audio.playTone(220, 0.18, 'sawtooth', 0.22, 440);
      ctx.setTimeout(() => ctx.audio.playTone(660, 0.26, 'triangle', 0.24, 880), 80);
    }
    function sfxRoundStart() {
      ctx.audio.playTone(392, 0.12, 'triangle', 0.16);
      ctx.setTimeout(() => ctx.audio.playTone(523.25, 0.18, 'triangle', 0.18), 90);
    }

    let state = null;
    let lastHud = '';

    function randomPlazaPos(minDistFountain = 105) {
      for (let tries = 0; tries < 40; tries++) {
        const x = PLAZA.x + 54 + Math.random() * (PLAZA.w - 108);
        const y = PLAZA.y + 54 + Math.random() * (PLAZA.h - 108);
        if (dist(x, y, FOUNTAIN.x, FOUNTAIN.y) < minDistFountain) continue;
        let nearPillar = false;
        for (const pil of PILLARS) {
          if (dist(x, y, pil.x, pil.y) < 48) { nearPillar = true; break; }
        }
        if (!nearPillar) return { x, y };
      }
      return { x: PLAZA.x + 120, y: PLAZA.y + 120 };
    }

    function pickNpcTarget() {
      if (Math.random() < 0.24) {
        const pil = PILLARS[Math.floor(Math.random() * PILLARS.length)];
        const ang = Math.random() * Math.PI * 2;
        return {
          x: clamp(pil.x + Math.cos(ang) * 44, PLAZA.x + 36, PLAZA.x + PLAZA.w - 36),
          y: clamp(pil.y + Math.sin(ang) * 44, PLAZA.y + 36, PLAZA.y + PLAZA.h - 36),
        };
      }
      if (Math.random() < 0.18) {
        const ang = Math.random() * Math.PI * 2;
        return {
          x: FOUNTAIN.x + Math.cos(ang) * (FOUNTAIN.r + 34),
          y: FOUNTAIN.y + Math.sin(ang) * (FOUNTAIN.r + 34),
        };
      }
      return randomPlazaPos(98);
    }

    function makeWalker(x, y, shadeIdx) {
      return {
        x, y, vx: 0, vy: 0,
        ang: Math.random() * Math.PI * 2,
        step: Math.random() * Math.PI * 2,
        shade: shadeIdx % COAT_SHADES.length,
        moving: false,
      };
    }

    function spawnRound() {
      const p1Pos = randomPlazaPos(130);
      let p2Pos = randomPlazaPos(130);
      for (let i = 0; i < 30 && dist(p1Pos.x, p1Pos.y, p2Pos.x, p2Pos.y) < 280; i++) {
        p2Pos = randomPlazaPos(130);
      }
      const sharedShade = Math.floor(Math.random() * COAT_SHADES.length);
      const npcs = [];
      for (let i = 0; i < NPC_COUNT; i++) {
        const pos = randomPlazaPos(100);
        const tgt = pickNpcTarget();
        const w = makeWalker(pos.x, pos.y, i < 12 ? sharedShade : i);
        w.id = i;
        w.tx = tgt.x;
        w.ty = tgt.y;
        w.pauseT = Math.random() < 0.35 ? 0.4 + Math.random() * 1.4 : 0;
        w.speedMul = 0.88 + Math.random() * 0.22;
        w.shockT = 0;
        npcs.push(w);
      }

      const makePlayer = (id, pos, color, name) => ({
        ...makeWalker(pos.x, pos.y, sharedShade),
        id, name, color,
        freezeT: 0,
        tagCd: 0,
        tagAnimT: 0,
        tagDirX: id === 1 ? 1 : -1,
        tagDirY: 0,
        tasksDone: [false, false, false, false],
        taskCount: 0,
        activePillar: -1,
        taskProg: 0,
        revealedT: 1.9, // Subtle initial spawn locator fades out quickly
        missStampT: 0,
      });

      state.p1 = makePlayer(1, p1Pos, PAL.burgundyBright, 'P1');
      state.p2 = makePlayer(2, p2Pos, PAL.tealBright, 'P2');
      state.npcs = npcs;
      state.phase = 'play';
      state.phaseT = 0;
      state.roundTimer = ROUND_TIME;
      state.roundWinner = 0;
      state.roundReason = '';
      state.spotlights = [];
      state.chalkPuffs = [];
      state.callouts = [];
      state.shake = 0;
      sfxRoundStart();
      updateHud();
    }

    function resetMatch() {
      held.clear();
      state = {
        round: 1,
        scores: { 1: 0, 2: 0 },
        stats: {
          1: { busts: 0, tasks: 0, misses: 0 },
          2: { busts: 0, tasks: 0, misses: 0 },
        },
        phase: 'play',
        phaseT: 0,
        time: 0,
        guideT: 4.5,
        winner: 0,
        matchOverT: 0,
        p1: null, p2: null, npcs: [],
        spotlights: [], chalkPuffs: [], callouts: [],
        shake: 0,
        roundTimer: ROUND_TIME,
        roundWinner: 0,
        roundReason: '',
      };
      lastHud = '';
      ctx.reportState('playing');
      ctx.reportScore(0);
      spawnRound();
    }

    function updateHud() {
      if (!state) return;
      const target = getTargetScore();
      const s = `P1 ${state.scores[1]} : ${state.scores[2]} P2 · 第${state.round}局 · 粉笔 ${state.p1.taskCount}/${TASKS_TO_WIN} vs ${state.p2.taskCount}/${TASKS_TO_WIN} (先得${target}分)`;
      if (s !== lastHud) {
        lastHud = s;
        ctx.setHudInfo(s);
      }
    }

    function addCallout(text, x, y, color, dur = 1.4) {
      state.callouts.push({ text, x, y, color, life: dur, max: dur });
      if (state.callouts.length > 10) state.callouts.shift();
    }

    function spawnPuff(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 25 + Math.random() * 75;
        state.chalkPuffs.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 2.5 + Math.random() * 4, color, life: 0.45 + Math.random() * 0.35, max: 0.8,
        });
      }
    }

    function collideArena(ent) {
      ent.x = clamp(ent.x, PLAZA.x + 22, PLAZA.x + PLAZA.w - 22);
      ent.y = clamp(ent.y, PLAZA.y + 22, PLAZA.y + PLAZA.h - 22);
      // Fountain circle pushout
      const dx = ent.x - FOUNTAIN.x;
      const dy = ent.y - FOUNTAIN.y;
      const d = Math.hypot(dx, dy);
      const minD = FOUNTAIN.r + 18;
      if (d < minD && d > 0.001) {
        ent.x = FOUNTAIN.x + (dx / d) * minD;
        ent.y = FOUNTAIN.y + (dy / d) * minD;
      }
      // Pillars pushout
      for (const pil of PILLARS) {
        const pdx = ent.x - pil.x;
        const pdy = ent.y - pil.y;
        const pd = Math.hypot(pdx, pdy);
        const pMin = 28;
        if (pd < pMin && pd > 0.001) {
          ent.x = pil.x + (pdx / pd) * pMin;
          ent.y = pil.y + (pdy / pd) * pMin;
        }
      }
    }

    function finishRound(winner, reason) {
      if (state.phase !== 'play') return;
      state.phase = 'roundEnd';
      state.phaseT = 2.4;
      state.roundWinner = winner;
      state.roundReason = reason;
      if (winner === 1 || winner === 2) {
        state.scores[winner] += 1;
        ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
      }
      updateHud();
      const target = getTargetScore();
      if (state.scores[1] >= target || state.scores[2] >= target) {
        state.winner = state.scores[1] >= state.scores[2] ? 1 : 2;
      }
    }

    function triggerAccuse(p) {
      if (!state || state.phase !== 'play') return;
      if (p.freezeT > 0 || p.tagCd > 0) return;

      const rival = p.id === 1 ? state.p2 : state.p1;
      p.tagCd = 0.75;
      p.tagAnimT = 0.38;
      p.tagDirX = Math.cos(p.ang);
      p.tagDirY = Math.sin(p.ang);

      const probeX = p.x + p.tagDirX * 36;
      const probeY = p.y + p.tagDirY * 36;

      state.spotlights.push({ x: probeX, y: probeY, r: TAG_RANGE, color: p.color, life: 0.45, max: 0.45 });

      // Check if rival is inside accusation arc/circle
      const dRival = dist(p.x, p.y, rival.x, rival.y);
      const toRivalX = dRival > 0.01 ? (rival.x - p.x) / dRival : 1;
      const toRivalY = dRival > 0.01 ? (rival.y - p.y) / dRival : 0;
      const dot = toRivalX * p.tagDirX + toRivalY * p.tagDirY;

      if (dRival <= TAG_RANGE && (dot > 0.15 || dRival < 34)) {
        // Caught the real rival!
        sfxBustHit();
        state.shake = 14;
        state.stats[p.id].busts += 1;
        spawnPuff(rival.x, rival.y, PAL.ochreBright, 24);
        addCallout(`P${p.id} 揪出真人!`, rival.x, rival.y - 36, PAL.ochreBright, 2.0);
        finishRound(p.id, `P${p.id} 当场识破并指认了 P${rival.id}!`);
        return;
      }

      // Check if an NPC was startled nearby
      for (const n of state.npcs) {
        if (dist(probeX, probeY, n.x, n.y) < 52) {
          n.shockT = 1.1;
        }
      }

      // Wrong accusation -> freeze & expose!
      sfxWhistleMiss();
      state.shake = 7;
      p.freezeT = FREEZE_DUR;
      p.missStampT = FREEZE_DUR;
      p.revealedT = FREEZE_DUR;
      state.stats[p.id].misses += 1;
      spawnPuff(p.x, p.y, PAL.burgundyBright, 14);
      addCallout('误抓市民! 冻结!', p.x, p.y - 34, PAL.burgundyBright, 1.5);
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

    function updatePlayer(p, dt) {
      if (p.tagCd > 0) p.tagCd = Math.max(0, p.tagCd - dt);
      if (p.tagAnimT > 0) p.tagAnimT = Math.max(0, p.tagAnimT - dt);
      if (p.revealedT > 0) p.revealedT = Math.max(0, p.revealedT - dt);
      if (p.missStampT > 0) p.missStampT = Math.max(0, p.missStampT - dt);

      if (p.freezeT > 0) {
        p.freezeT = Math.max(0, p.freezeT - dt);
        p.vx = 0; p.vy = 0; p.moving = false;
        p.taskProg = Math.max(0, p.taskProg - dt * 1.5);
        return;
      }

      const inp = readDir(p.id);
      p.moving = inp.moving;
      p.vx = inp.dx * WALK_SPEED;
      p.vy = inp.dy * WALK_SPEED;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (inp.moving) {
        const targetAng = Math.atan2(inp.dy, inp.dx);
        let diff = targetAng - p.ang;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.ang += diff * clamp(dt * 14, 0, 1);
        const prevStep = Math.floor(p.step / Math.PI);
        p.step += dt * 7.8;
        if (Math.floor(p.step / Math.PI) !== prevStep && Math.random() < 0.25) sfxFootstep();
      }
      collideArena(p);

      // Secret chalk-mark task near any uncompleted pillar
      let nearIdx = -1;
      for (const pil of PILLARS) {
        if (!p.tasksDone[pil.id] && dist(p.x, p.y, pil.x, pil.y) < 58) {
          nearIdx = pil.id;
          break;
        }
      }
      if (nearIdx !== -1) {
        if (p.activePillar !== nearIdx) {
          p.activePillar = nearIdx;
          p.taskProg = 0;
        }
        p.taskProg += dt;
        if (p.taskProg >= TASK_TIME) {
          p.tasksDone[nearIdx] = true;
          p.taskCount += 1;
          p.activePillar = -1;
          p.taskProg = 0;
          state.stats[p.id].tasks += 1;
          sfxChalkDone();
          const pil = PILLARS[nearIdx];
          // Subtle neutral chalk dust puff on the pillar (clue for observant rival!)
          spawnPuff(pil.x, pil.y - 12, PAL.cream, 7);
          updateHud();
          if (p.taskCount >= TASKS_TO_WIN) {
            addCallout(`P${p.id} 完成全部暗号!`, p.x, p.y - 36, p.color, 2.0);
            finishRound(p.id, `P${p.id} 悄无声息地完成了 ${TASKS_TO_WIN} 处粉笔任务!`);
          }
        }
      } else {
        p.activePillar = -1;
        p.taskProg = Math.max(0, p.taskProg - dt * 1.4);
      }
    }

    function updateNpc(n, dt) {
      if (n.shockT > 0) {
        n.shockT = Math.max(0, n.shockT - dt);
        n.moving = false;
        return;
      }
      if (n.pauseT > 0) {
        n.pauseT -= dt;
        n.moving = false;
        if (n.pauseT <= 0) {
          const tgt = pickNpcTarget();
          n.tx = tgt.x;
          n.ty = tgt.y;
        }
        return;
      }
      const dx = n.tx - n.x;
      const dy = n.ty - n.y;
      const d = Math.hypot(dx, dy);
      if (d < 16) {
        n.pauseT = 0.65 + Math.random() * 1.9;
        n.moving = false;
        return;
      }
      const spd = WALK_SPEED * n.speedMul;
      const nx = dx / d;
      const ny = dy / d;
      n.x += nx * spd * dt;
      n.y += ny * spd * dt;
      n.moving = true;
      const tgtAng = Math.atan2(ny, nx);
      let diff = tgtAng - n.ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      n.ang += diff * clamp(dt * 10, 0, 1);
      n.step += dt * 7.6 * n.speedMul;
      collideArena(n);
    }

    function update(dt) {
      if (!state) return;
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.guideT > 0) state.guideT = Math.max(0, state.guideT - dt);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);

      for (let i = state.spotlights.length - 1; i >= 0; i--) {
        state.spotlights[i].life -= dt;
        if (state.spotlights[i].life <= 0) state.spotlights.splice(i, 1);
      }
      for (let i = state.chalkPuffs.length - 1; i >= 0; i--) {
        const pf = state.chalkPuffs[i];
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
        pf.vx *= 0.94;
        pf.vy *= 0.94;
        pf.life -= dt;
        if (pf.life <= 0) state.chalkPuffs.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        const cl = state.callouts[i];
        cl.y -= 18 * dt;
        cl.life -= dt;
        if (cl.life <= 0) state.callouts.splice(i, 1);
      }

      if (state.phase === 'play') {
        state.roundTimer -= dt;
        for (const n of state.npcs) updateNpc(n, dt);
        updatePlayer(state.p1, dt);
        if (state.phase === 'play') updatePlayer(state.p2, dt);

        if (state.phase === 'play' && state.roundTimer <= 0) {
          state.roundTimer = 0;
          if (state.p1.taskCount > state.p2.taskCount) {
            finishRound(1, `时间到! P1 粉笔任务领先 (${state.p1.taskCount}:${state.p2.taskCount})`);
          } else if (state.p2.taskCount > state.p1.taskCount) {
            finishRound(2, `时间到! P2 粉笔任务领先 (${state.p2.taskCount}:${state.p1.taskCount})`);
          } else {
            finishRound(0, '时间到! 双方势均力敌 · 平局加赛');
          }
        }
      } else if (state.phase === 'roundEnd') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          if (state.winner) {
            state.phase = 'matchover';
            state.matchOverT = 0;
            ctx.audio.sfx('win', 'default');
            ctx.reportState('won');
          } else {
            state.round += 1;
            spawnRound();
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

    function drawCinemaPlaza() {
      // Dark vintage cinema surround
      c.fillStyle = PAL.bg;
      c.fillRect(0, 0, LW, LH);

      // Top cinema marquee facade
      c.fillStyle = '#332928';
      c.fillRect(PLAZA.x, 58, PLAZA.w, 58);
      c.strokeStyle = PAL.ochre;
      c.lineWidth = 2;
      c.strokeRect(PLAZA.x + 2, 60, PLAZA.w - 4, 54);

      // Chasing marquee bulbs
      const bulbCount = 34;
      for (let i = 0; i < bulbCount; i++) {
        const bx = PLAZA.x + 18 + (i / (bulbCount - 1)) * (PLAZA.w - 36);
        const lit = Math.floor(state.time * 4 + i) % 3 !== 0;
        c.fillStyle = lit ? PAL.ochreBright : 'rgba(201,152,70,0.25)';
        c.beginPath();
        c.arc(bx, 66, 3, 0, Math.PI * 2);
        c.arc(bx, 110, 3, 0, Math.PI * 2);
        c.fill();
      }

      // Plaza cobblestones
      c.fillStyle = PAL.cobble;
      c.fillRect(PLAZA.x, PLAZA.y, PLAZA.w, PLAZA.h);

      // Subtle stone tile grid
      const tile = 44;
      c.strokeStyle = PAL.cobbleLine;
      c.lineWidth = 1;
      for (let gx = PLAZA.x; gx <= PLAZA.x + PLAZA.w; gx += tile) {
        c.beginPath();
        c.moveTo(gx, PLAZA.y);
        c.lineTo(gx, PLAZA.y + PLAZA.h);
        c.stroke();
      }
      for (let gy = PLAZA.y; gy <= PLAZA.y + PLAZA.h; gy += tile) {
        c.beginPath();
        c.moveTo(PLAZA.x, gy);
        c.lineTo(PLAZA.x + PLAZA.w, gy);
        c.stroke();
      }

      // Decorative plaza diamond stone rug
      c.save();
      c.strokeStyle = 'rgba(59, 66, 76, 0.22)';
      c.lineWidth = 3;
      c.strokeRect(PLAZA.x + 22, PLAZA.y + 22, PLAZA.w - 44, PLAZA.h - 44);
      c.beginPath();
      c.arc(FOUNTAIN.x, FOUNTAIN.y, 178, 0, Math.PI * 2);
      c.stroke();
      c.restore();

      // Cinema stone curb shadow
      c.fillStyle = 'rgba(26, 28, 32, 0.2)';
      c.fillRect(PLAZA.x, PLAZA.y, PLAZA.w, 12);

      // Center vintage stone fountain
      c.save();
      c.translate(FOUNTAIN.x, FOUNTAIN.y);
      c.fillStyle = 'rgba(26,28,32,0.22)';
      c.beginPath();
      c.arc(5, 7, FOUNTAIN.r + 4, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = '#bfb4a2';
      c.strokeStyle = PAL.slate;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, FOUNTAIN.r, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      c.fillStyle = PAL.water;
      c.beginPath();
      c.arc(0, 0, FOUNTAIN.r - 11, 0, Math.PI * 2);
      c.fill();

      // Rippling water rings
      const rip = (state.time * 18) % 36;
      c.strokeStyle = 'rgba(245, 236, 215, 0.45)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(0, 0, 12 + rip, 0, Math.PI * 2);
      c.stroke();

      c.fillStyle = '#d3c8b6';
      c.beginPath();
      c.arc(0, 0, 16, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.slate;
      c.lineWidth = 2;
      c.stroke();
      c.restore();

      // 4 Retro Morris Poster Pillars (Chalk Task Stations)
      for (const pil of PILLARS) {
        c.save();
        c.translate(pil.x, pil.y);
        // Subtle interaction ring
        c.strokeStyle = 'rgba(201, 152, 70, 0.35)';
        c.lineWidth = 1.5;
        c.setLineDash([5, 5]);
        c.beginPath();
        c.arc(0, 0, 50, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);

        // Shadow
        c.fillStyle = 'rgba(26,28,32,0.28)';
        c.beginPath();
        c.ellipse(5, 7, 23, 18, 0, 0, Math.PI * 2);
        c.fill();

        // Kiosk body
        c.fillStyle = PAL.slate;
        c.beginPath();
        c.arc(0, 0, 22, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = PAL.cream;
        c.beginPath();
        c.arc(0, 0, 16, 0, Math.PI * 2);
        c.fill();

        // Poster emblem
        c.fillStyle = PAL.burgundy;
        c.fillRect(-9, -7, 18, 14);
        c.fillStyle = PAL.cream;
        c.font = '700 8px Georgia, serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(pil.movie, 0, 0);

        // Dome cap
        c.strokeStyle = PAL.ochre;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(0, 0, 22, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
    }

    function drawPedestrian(ent, drawX, drawY, isPlayer, playerObj) {
      c.save();
      c.translate(drawX, drawY);

      const swing = ent.moving ? Math.sin(ent.step) * 5.5 : 0;
      const bob = ent.moving ? Math.abs(Math.sin(ent.step)) * 2.2 : 0;

      // Ground shadow
      c.fillStyle = 'rgba(26, 28, 32, 0.28)';
      c.beginPath();
      c.ellipse(2, 11, 13, 6.5, 0, 0, Math.PI * 2);
      c.fill();

      // Subtle spawn-only locator ring (fades completely by t=1.9s) OR round-end reveal
      if (isPlayer && (playerObj.revealedT > 0 || state.phase !== 'play')) {
        const alpha = state.phase !== 'play' ? 0.92 : clamp(playerObj.revealedT / 1.9, 0, 0.78);
        c.save();
        c.globalAlpha = alpha;
        c.strokeStyle = playerObj.color;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 2, 23 + Math.sin(state.time * 10) * 2, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = playerObj.color;
        c.font = '900 12px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(`P${playerObj.id}`, 0, -28);
        c.restore();
      }

      // Accuse cane lunge cone
      if (isPlayer && playerObj.tagAnimT > 0) {
        c.save();
        const a = Math.atan2(playerObj.tagDirY, playerObj.tagDirX);
        c.rotate(a);
        c.strokeStyle = PAL.ochreBright;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(10, 0);
        c.lineTo(54, 0);
        c.stroke();
        c.fillStyle = 'rgba(236, 193, 103, 0.25)';
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, TAG_RANGE, -0.52, 0.52);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Rotate slightly toward walking angle for top-3/4 cinematic view
      const faceX = Math.cos(ent.ang);
      const faceY = Math.sin(ent.ang);

      // Shoes
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.ellipse(-4 + faceX * swing * 0.5, 8 + faceY * swing * 0.4, 3.6, 2.3, 0, 0, Math.PI * 2);
      c.ellipse(4 - faceX * swing * 0.5, 8 - faceY * swing * 0.4, 3.6, 2.3, 0, 0, Math.PI * 2);
      c.fill();

      // Trench coat body (100% identical silhouette for NPCs & players!)
      c.fillStyle = COAT_SHADES[ent.shade];
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(0, -1 - bob, 11.5, 9.5, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Coat lapel detail pointing in facing direction
      c.strokeStyle = PAL.creamDim;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, -2 - bob);
      c.lineTo(faceX * 8, -2 - bob + faceY * 6);
      c.stroke();

      // Briefcase on right side
      const sideX = -faceY * 10;
      const sideY = faceX * 6;
      c.fillStyle = '#4a3525';
      c.fillRect(sideX - 3, sideY - 2 - bob, 6, 7);

      // Fedora hat (brimmed vintage cinema hat)
      c.fillStyle = HAT_SHADES[ent.shade];
      c.beginPath();
      c.ellipse(faceX * 1.5, -10 - bob + faceY * 1.5, 11.5, 8.2, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.4;
      c.stroke();

      // Hat ribbon & crown
      c.fillStyle = '#252320';
      c.beginPath();
      c.ellipse(faceX * 1.5, -11.5 - bob + faceY * 1.2, 7.2, 5.2, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ochre;
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(faceX * 1.5, -11 - bob + faceY * 1.2, 7.4, 5.3, 0, 0, Math.PI * 2);
      c.stroke();

      // Wrong-tag freeze badge
      if (isPlayer && playerObj.freezeT > 0) {
        c.fillStyle = 'rgba(158, 42, 59, 0.92)';
        rr(-34, -44, 68, 20, 6);
        c.fill();
        c.fillStyle = PAL.cream;
        c.font = '800 11px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`冻结 ${playerObj.freezeT.toFixed(1)}s`, 0, -34);
      }

      // Startled NPC exclamation
      if (!isPlayer && ent.shockT > 0) {
        c.fillStyle = PAL.cream;
        c.font = '900 16px Georgia, serif';
        c.textAlign = 'center';
        c.fillText('?!', 0, -25);
      }

      c.restore();
    }

    function drawHudAndOverlays() {
      // Top marquee scoreboard (centered, leaves top-right x > W-190 clear)
      c.fillStyle = PAL.cream;
      c.font = '900 22px "PingFang SC", Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('人群伪装 · 找出真人', LW * 0.5, 86);

      // Left P1 card
      rr(132, 68, 270, 38, 8);
      c.fillStyle = 'rgba(158, 42, 59, 0.88)';
      c.fill();
      c.strokeStyle = PAL.ochre;
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = PAL.cream;
      c.font = '800 14px "PingFang SC", sans-serif';
      c.textAlign = 'left';
      c.fillText(`P1 · 胜 ${state.scores[1]}  |  任务 ${state.p1.taskCount}/${TASKS_TO_WIN}`, 146, 87);

      // Right P2 card
      rr(LW - 402, 68, 270, 38, 8);
      c.fillStyle = 'rgba(46, 111, 115, 0.88)';
      c.fill();
      c.strokeStyle = PAL.ochre;
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = PAL.cream;
      c.textAlign = 'right';
      c.fillText(`任务 ${state.p2.taskCount}/${TASKS_TO_WIN}  |  胜 ${state.scores[2]} · P2`, LW - 146, 87);

      // Round timer pill under title
      const urgent = state.roundTimer < 10;
      rr(LW * 0.5 - 52, 114, 104, 28, 14);
      c.fillStyle = urgent ? PAL.burgundy : PAL.slateDark;
      c.fill();
      c.strokeStyle = PAL.ochre;
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = PAL.cream;
      c.font = '900 15px monospace';
      c.textAlign = 'center';
      c.fillText(`${Math.ceil(state.roundTimer)}s`, LW * 0.5, 128);

      // Side task indicators (4 pillar checkboxes for P1 left, P2 right)
      const drawSideTracker = (p, bx) => {
        rr(bx, 180, 76, 210, 10);
        c.fillStyle = 'rgba(38, 43, 51, 0.88)';
        c.fill();
        c.strokeStyle = p.color;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '800 12px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(`P${p.id} 粉笔`, bx + 38, 200);
        const names = ['甲', '乙', '丙', '丁'];
        for (let i = 0; i < 4; i++) {
          const cy = 232 + i * 38;
          const done = p.tasksDone[i];
          const active = p.activePillar === i;
          c.fillStyle = done ? p.color : active ? PAL.ochre : 'rgba(245,236,215,0.14)';
          c.beginPath();
          c.arc(bx + 38, cy, 13, 0, Math.PI * 2);
          c.fill();
          if (active) {
            c.strokeStyle = PAL.cream;
            c.lineWidth = 2.5;
            c.beginPath();
            c.arc(bx + 38, cy, 15, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * (p.taskProg / TASK_TIME));
            c.stroke();
          }
          c.fillStyle = PAL.cream;
          c.font = '800 12px "PingFang SC", sans-serif';
          c.fillText(done ? '✓' : names[i], bx + 38, cy + 1);
        }
      };
      drawSideTracker(state.p1, 18);
      drawSideTracker(state.p2, LW - 94);

      // Footer control strip
      c.fillStyle = 'rgba(26, 28, 32, 0.92)';
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.creamDim;
      c.font = '700 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('P1: WASD 混入人群移动 · F/空格 指认抓人   |   P2: IJKL/方向键 移动 · O/回车 指认抓人   |   站海报柱旁留粉笔印(3处胜) · 抓错NPC冻结暴露!', LW * 0.5, LH - 22);

      // Brief boot guide
      if (state.guideT > 0 && state.phase === 'play') {
        c.save();
        c.globalAlpha = clamp(state.guideT, 0, 1);
        rr(LW * 0.5 - 260, 154, 520, 44, 10);
        c.fillStyle = 'rgba(26, 28, 32, 0.88)';
        c.fill();
        c.strokeStyle = PAL.ochre;
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '800 14px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText('开局红/青圆圈标出你的位置！模仿NPC步速，完成3处海报粉笔或按 F/O 指认对手', LW * 0.5, 176);
        c.restore();
      }

      // Round end banner
      if (state.phase === 'roundEnd') {
        rr(LW * 0.5 - 280, LH * 0.5 - 64, 560, 128, 16);
        c.fillStyle = 'rgba(26, 28, 32, 0.92)';
        c.fill();
        c.strokeStyle = PAL.ochre;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = state.roundWinner === 1 ? PAL.burgundyBright : state.roundWinner === 2 ? PAL.tealBright : PAL.ochreBright;
        c.font = '900 30px "PingFang SC", Georgia, serif';
        c.textAlign = 'center';
        c.fillText(state.roundWinner ? `第 ${state.round} 局 · P${state.roundWinner} 获胜!` : '本局平手!', LW * 0.5, LH * 0.5 - 16);
        c.fillStyle = PAL.cream;
        c.font = '700 16px "PingFang SC", sans-serif';
        c.fillText(state.roundReason, LW * 0.5, LH * 0.5 + 26);
      }

      // Match over modal
      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(18, 20, 24, 0.72)';
        c.fillRect(0, 0, LW, LH);
        const mw = 520;
        const mh = 340;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 18);
        c.fillStyle = PAL.slateDark;
        c.fill();
        c.strokeStyle = PAL.ochre;
        c.lineWidth = 3;
        c.stroke();

        const winCol = state.winner === 1 ? PAL.burgundyBright : PAL.tealBright;
        c.fillStyle = PAL.ochreBright;
        c.font = '800 14px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText('🎬 人群伪装 · 找出真人', LW * 0.5, my + 34);
        c.fillStyle = winCol;
        c.font = '900 34px "PingFang SC", Georgia, serif';
        c.fillText(`P${state.winner} 伪装大师夺冠!`, LW * 0.5, my + 82);
        c.fillStyle = PAL.cream;
        c.font = '900 32px monospace';
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, LW * 0.5, my + 132);

        const rows = [
          ['成功揪出真人', state.stats[1].busts, state.stats[2].busts],
          ['秘密粉笔完成', state.stats[1].tasks, state.stats[2].tasks],
          ['误抓市民冻结', state.stats[1].misses, state.stats[2].misses],
        ];
        c.font = '700 14px "PingFang SC", sans-serif';
        rows.forEach((r, i) => {
          const ry = my + 176 + i * 28;
          c.fillStyle = PAL.creamDim;
          c.textAlign = 'left';
          c.fillText(r[0], mx + 60, ry);
          c.fillStyle = PAL.burgundyBright;
          c.textAlign = 'center';
          c.fillText(String(r[1]), mx + 320, ry);
          c.fillStyle = PAL.tealBright;
          c.fillText(String(r[2]), mx + 430, ry);
        });

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 66;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = winCol;
        c.fill();
        c.strokeStyle = PAL.cream;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '900 16px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText('再来一局 (空格 / 回车)', LW * 0.5, by + bh * 0.5 + 1);
      }
    }

    function render() {
      if (!state) return;
      c.fillStyle = PAL.bg;
      c.fillRect(0, 0, W, H);

      const tf = getTransform();
      c.save();
      c.translate(tf.ox, tf.oy);
      c.scale(tf.s, tf.s);
      if (state.shake > 0.2) {
        c.translate(Math.sin(state.time * 73) * state.shake, Math.cos(state.time * 89) * state.shake);
      }

      drawCinemaPlaza();

      // Spotlights from accuse actions
      for (const sp of state.spotlights) {
        const a = clamp(sp.life / sp.max, 0, 1);
        c.fillStyle = `rgba(236, 193, 103, ${a * 0.34})`;
        c.beginPath();
        c.arc(sp.x, sp.y, sp.r * (1.1 - a * 0.2), 0, Math.PI * 2);
        c.fill();
      }

      // Y-sorted crowd (all 24 NPCs + P1 + P2 seamlessly interleaved!)
      const actors = [];
      for (const n of state.npcs) {
        const dx = sm(`n${n.id}x`, n.x, 12, 160);
        const dy = sm(`n${n.id}y`, n.y, 12, 160);
        actors.push({ ent: n, x: dx, y: dy, isPlayer: false });
      }
      actors.push({
        ent: state.p1,
        x: sm('p1x', state.p1.x, 14, 170),
        y: sm('p1y', state.p1.y, 14, 170),
        isPlayer: true,
      });
      actors.push({
        ent: state.p2,
        x: sm('p2x', state.p2.x, 14, 170),
        y: sm('p2y', state.p2.y, 14, 170),
        isPlayer: true,
      });
      actors.sort((a, b) => a.y - b.y);
      for (const act of actors) {
        drawPedestrian(act.ent, act.x, act.y, act.isPlayer, act.isPlayer ? act.ent : null);
      }

      // Chalk puffs
      for (const pf of state.chalkPuffs) {
        c.save();
        c.globalAlpha = clamp(pf.life / pf.max, 0, 1);
        c.fillStyle = pf.color;
        c.beginPath();
        c.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Floating callouts
      for (const cl of state.callouts) {
        c.save();
        c.globalAlpha = clamp(cl.life / cl.max, 0, 1);
        c.font = '900 18px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 4;
        c.strokeText(cl.text, cl.x, cl.y);
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y);
        c.restore();
      }

      // Subtle retro cinema vignette
      const vg = c.createRadialGradient(LW * 0.5, LH * 0.5, 340, LW * 0.5, LH * 0.5, 760);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(12, 14, 18, 0.34)');
      c.fillStyle = vg;
      c.fillRect(0, 0, LW, LH);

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
      if (e.code === 'KeyF' || e.code === 'Space') triggerAccuse(state.p1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') triggerAccuse(state.p2);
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
