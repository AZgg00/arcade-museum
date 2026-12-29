// p104 - 监控室与大盗 (CCTV vs Phantom Thief)
// Visual Style: 1990s CRT 绿琥珀监控终端 (1990s CRT Green-Amber Security Console: phosphor lines, blueprint vault, radar cones)
// Palette: ['#07110b', '#29f27a', '#f5a623', '#ef4444', '#123322', '#7dd3fc']

export default {
  id: 'p104',
  mount(container, ctx) {
    const { clamp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const VAULT = { x: 108, y: 106, w: 1064, h: 548 };
    const ROUND_TIME = 46;
    const DEFAULT_TARGET = 4;
    const CAM_RANGE = 320;
    const CAM_HALF_ARC = 0.43;

    const PAL = {
      bg: '#040a06',
      crt: '#07110b',
      grid: '#112e1d',
      wall: '#1a422b',
      wallBorder: '#29f27a',
      green: '#29f27a',
      greenDim: 'rgba(41, 242, 122, 0.22)',
      amber: '#f5a623',
      amberBright: '#fcd34d',
      red: '#ef4444',
      cyan: '#38bdf8',
      thief: '#c084fc',
      white: '#e6fff0',
    };

    // Interior museum walls (axis-aligned rectangles)
    const WALLS = [
      // Left-upper & lower dividers
      { x: 380, y: 106, w: 22, h: 175 },
      { x: 380, y: 465, w: 22, h: 189 },
      // Right-upper & lower dividers
      { x: 878, y: 106, w: 22, h: 175 },
      { x: 878, y: 465, w: 22, h: 189 },
      // Center vault pillars
      { x: 540, y: 270, w: 200, h: 22 },
      { x: 540, y: 468, w: 200, h: 22 },
    ];

    // 3 Electric Door Shutters across central choke corridors
    const SHUTTER_DEFS = [
      { id: 0, x: 380, y: 281, w: 22, h: 184, label: 'GATE-A' },
      { id: 1, x: 878, y: 281, w: 22, h: 184, label: 'GATE-B' },
      { id: 2, x: 629, y: 106, w: 22, h: 164, label: 'GATE-C' },
    ];

    // 4 Mounted Rotating CCTV Cameras
    const CAM_DEFS = [
      { id: 0, x: 132, y: 130, baseAng: 0.65, minA: 0.05, maxA: 1.48, gateId: 0, name: 'CAM-01' },
      { id: 1, x: 1148, y: 130, baseAng: 2.48, minA: 1.66, maxA: 3.09, gateId: 1, name: 'CAM-02' },
      { id: 2, x: 132, y: 630, baseAng: -0.65, minA: -1.48, maxA: -0.05, gateId: 0, name: 'CAM-03' },
      { id: 3, x: 1148, y: 630, baseAng: -2.48, minA: -3.09, maxA: -1.66, gateId: 1, name: 'CAM-04' },
    ];

    const DIAMOND_POS = [
      { x: 220, y: 380, name: '蓝钻' },
      { x: 1060, y: 380, name: '红钻' },
      { x: 640, y: 200, name: '皇冠钻' },
      { x: 640, y: 565, name: '星辰钻' },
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

    function sfxCamSwitch() {
      ctx.audio.playNoise(0.05, 0.14, 1600, 5400);
      ctx.audio.playTone(920, 0.05, 'square', 0.1, 640);
    }
    function sfxShutter() {
      ctx.audio.playNoise(0.16, 0.28, 120, 1400);
      ctx.audio.playTone(180, 0.18, 'sawtooth', 0.18, 70);
    }
    function sfxAlarmBust() {
      for (let i = 0; i < 4; i++) {
        ctx.setTimeout(() => ctx.audio.playTone(i % 2 === 0 ? 880 : 620, 0.14, 'square', 0.22), i * 130);
      }
    }
    function sfxGemSteal() {
      ctx.audio.playTone(784, 0.09, 'sine', 0.2, 1175);
      ctx.setTimeout(() => ctx.audio.playTone(1568, 0.16, 'triangle', 0.2), 75);
    }
    function sfxSmokeDash() {
      ctx.audio.playNoise(0.14, 0.2, 800, 4200);
      ctx.audio.playTone(460, 0.12, 'triangle', 0.15, 220);
    }

    let state = null;

    function addCallout(text, x, y, color, dur = 1.3) {
      state.callouts.push({ text, x, y, color, life: dur, max: dur });
      if (state.callouts.length > 10) state.callouts.shift();
    }

    function spawnSparks(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * 140;
        state.sparks.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 2 + Math.random() * 3.5, color, life: 0.35 + Math.random() * 0.35, max: 0.7,
        });
      }
    }

    function setupRound() {
      const opP = state.round % 2 === 1 ? 1 : 2;
      const thiefP = 3 - opP;
      state.opP = opP;
      state.thiefP = thiefP;
      state.activeCam = 0;
      state.alarmCd = 0;
      state.alarmFlash = 0;

      state.cams = CAM_DEFS.map((cd) => ({
        ...cd,
        ang: cd.baseAng,
        sweepDir: cd.id % 2 === 0 ? 1 : -1,
        seeingThief: false,
      }));
      state.shutters = SHUTTER_DEFS.map((sd) => ({
        ...sd,
        lockedT: 0,
        cd: 0,
      }));
      state.diamonds = DIAMOND_POS.map((dp, i) => ({
        id: i, x: dp.x, y: dp.y, name: dp.name, stolen: false, grabProg: 0,
      }));
      state.thief = {
        x: 640, y: 380, vx: 0, vy: 0, ang: 0,
        cloakT: 0, dashCd: 0,
        exposure: 0, // 0..1 -> 1 = BUSTED!
        stolenCount: 0,
      };

      state.phase = 'banner';
      state.phaseT = 2.0;
      state.roundTimer = ROUND_TIME;
      state.roundWinner = 0;
      state.roundReason = '';
      state.sparks = [];
      state.callouts = [];
      state.shake = 0;
      ctx.audio.playTone(440, 0.12, 'square', 0.12, 660);
      updateHud();
    }

    function resetMatch() {
      held.clear();
      state = {
        round: 1,
        scores: { 1: 0, 2: 0 },
        stats: {
          1: { busts: 0, gems: 0 },
          2: { busts: 0, gems: 0 },
        },
        phase: 'banner',
        phaseT: 2.0,
        time: 0,
        winner: 0,
        matchOverT: 0,
        opP: 1,
        thiefP: 2,
        activeCam: 0,
        alarmCd: 0,
        alarmFlash: 0,
        cams: [],
        shutters: [],
        diamonds: [],
        thief: null,
        sparks: [],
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
      const txt = `P1 ${state.scores[1]} : ${state.scores[2]} P2 · 第${state.round}局 P${state.opP}监控 vs P${state.thiefP}大盗 · 钻石 ${state.thief.stolenCount}/4 (先得${getTargetScore()}分)`;
      if (txt !== lastHud) {
        lastHud = txt;
        ctx.setHudInfo(txt);
      }
    }

    function solidRects() {
      const list = WALLS.slice();
      for (const sh of state.shutters) {
        if (sh.lockedT > 0) list.push(sh);
      }
      return list;
    }

    function segIntersectsRect(x1, y1, x2, y2, r) {
      let t0 = 0;
      let t1 = 1;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const checks = [
        [-dx, x1 - r.x],
        [dx, r.x + r.w - x1],
        [-dy, y1 - r.y],
        [dy, r.y + r.h - y1],
      ];
      for (const [p, q] of checks) {
        if (Math.abs(p) < 1e-6) {
          if (q < 0) return false;
        } else {
          const t = q / p;
          if (p < 0) {
            if (t > t1) return false;
            if (t > t0) t0 = t;
          } else {
            if (t < t0) return false;
            if (t < t1) t1 = t;
          }
        }
      }
      return t0 <= t1;
    }

    function hasLineOfSight(x1, y1, x2, y2, rects) {
      for (const r of rects) {
        if (segIntersectsRect(x1, y1, x2, y2, r)) return false;
      }
      return true;
    }

    function raycastDist(ox, oy, ang, maxD, rects) {
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      let lo = 0;
      let hi = maxD;
      // Fast coarse + refine for clean crisp polygon cone
      const steps = 26;
      for (let i = 1; i <= steps; i++) {
        const d = (i / steps) * maxD;
        const px = ox + dx * d;
        const py = oy + dy * d;
        let hit = px <= VAULT.x || px >= VAULT.x + VAULT.w || py <= VAULT.y || py >= VAULT.y + VAULT.h;
        if (!hit) {
          for (const r of rects) {
            if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) { hit = true; break; }
          }
        }
        if (hit) { hi = d; lo = ((i - 1) / steps) * maxD; break; }
      }
      for (let k = 0; k < 5; k++) {
        const mid = (lo + hi) * 0.5;
        const px = ox + dx * mid;
        const py = oy + dy * mid;
        let hit = px <= VAULT.x || px >= VAULT.x + VAULT.w || py <= VAULT.y || py >= VAULT.y + VAULT.h;
        if (!hit) {
          for (const r of rects) {
            if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) { hit = true; break; }
          }
        }
        if (hit) hi = mid; else lo = mid;
      }
      return hi;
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

    function triggerOperatorAction() {
      if (state.phase !== 'play') return;
      // 1. If ANY camera currently sees the Thief -> Instant Security Alarm Lock-on Bust!
      const spotted = state.cams.some((cm) => cm.seeingThief);
      if (spotted) {
        sfxAlarmBust();
        state.alarmFlash = 1.0;
        state.shake = 14;
        state.stats[state.opP].busts += 1;
        spawnSparks(state.thief.x, state.thief.y, PAL.red, 26);
        addCallout('警报锁定·抓捕!', state.thief.x, state.thief.y - 32, PAL.red, 1.8);
        finishRound(state.opP, `监控官 P${state.opP} 触发警报锁定，当场擒获大盗!`);
        return;
      }

      // 2. Otherwise lock the Electric Door Shutter linked to the active camera (or nearest unlocked)
      const cam = state.cams[state.activeCam];
      let targetShutter = state.shutters[cam.gateId];
      if (targetShutter.lockedT > 0 || targetShutter.cd > 0) {
        targetShutter = state.shutters.find((s) => s.lockedT <= 0 && s.cd <= 0) || targetShutter;
      }
      if (targetShutter.lockedT <= 0 && targetShutter.cd <= 0) {
        targetShutter.lockedT = 3.6;
        targetShutter.cd = 6.0;
        sfxShutter();
        state.shake = 5;
        addCallout(`${targetShutter.label} 封锁!`, targetShutter.x + 11, targetShutter.y + 40, PAL.amberBright, 1.1);
      } else {
        ctx.audio.playTone(220, 0.08, 'square', 0.1, 160);
      }
    }

    function triggerThiefDash() {
      if (state.phase !== 'play') return;
      const th = state.thief;
      if (th.dashCd > 0) return;
      th.dashCd = 3.1;
      th.cloakT = 0.58;
      sfxSmokeDash();
      spawnSparks(th.x, th.y, PAL.thief, 14);
      addCallout('烟雾潜行!', th.x, th.y - 26, PAL.thief, 0.9);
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

    function collideThief(th, rects) {
      const r = 15;
      th.x = clamp(th.x, VAULT.x + r, VAULT.x + VAULT.w - r);
      th.y = clamp(th.y, VAULT.y + r, VAULT.y + VAULT.h - r);
      for (const b of rects) {
        const cx = clamp(th.x, b.x, b.x + b.w);
        const cy = clamp(th.y, b.y, b.y + b.h);
        const dx = th.x - cx;
        const dy = th.y - cy;
        const d = Math.hypot(dx, dy);
        if (d < r && d > 0.001) {
          th.x = cx + (dx / d) * r;
          th.y = cy + (dy / d) * r;
        } else if (d <= 0.001) {
          th.x += th.x < b.x + b.w * 0.5 ? -r : r;
        }
      }
    }

    function updatePlay(dt) {
      state.roundTimer -= dt;
      if (state.alarmFlash > 0) state.alarmFlash = Math.max(0, state.alarmFlash - dt * 1.8);

      // Update shutters
      for (const sh of state.shutters) {
        if (sh.lockedT > 0) sh.lockedT = Math.max(0, sh.lockedT - dt);
        if (sh.cd > 0) sh.cd = Math.max(0, sh.cd - dt);
      }

      // Operator pans active camera with Left/Right; other cams gently patrol
      const opDir = readDir(state.opP);
      state.cams.forEach((cm, idx) => {
        if (idx === state.activeCam) {
          if (Math.abs(opDir.dx) > 0.1) {
            cm.ang = clamp(cm.ang + opDir.dx * 1.85 * dt, cm.minA, cm.maxA);
          }
        } else {
          cm.ang += cm.sweepDir * 0.42 * dt;
          if (cm.ang > cm.maxA) { cm.ang = cm.maxA; cm.sweepDir = -1; }
          if (cm.ang < cm.minA) { cm.ang = cm.minA; cm.sweepDir = 1; }
        }
      });

      // Thief movement
      const th = state.thief;
      if (th.dashCd > 0) th.dashCd = Math.max(0, th.dashCd - dt);
      if (th.cloakT > 0) th.cloakT = Math.max(0, th.cloakT - dt);
      const tDir = readDir(state.thiefP);
      const spd = th.cloakT > 0 ? 355 : 225;
      th.vx = tDir.dx * spd;
      th.vy = tDir.dy * spd;
      th.x += th.vx * dt;
      th.y += th.vy * dt;
      if (tDir.moving) th.ang = Math.atan2(tDir.dy, tDir.dx);

      const rects = solidRects();
      collideThief(th, rects);

      // Camera detection test
      let anySeen = false;
      for (const cm of state.cams) {
        cm.seeingThief = false;
        if (th.cloakT > 0) continue;
        const d = dist(cm.x, cm.y, th.x, th.y);
        if (d <= CAM_RANGE) {
          let da = Math.atan2(th.y - cm.y, th.x - cm.x) - cm.ang;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          if (Math.abs(da) <= CAM_HALF_ARC && hasLineOfSight(cm.x, cm.y, th.x, th.y, rects)) {
            cm.seeingThief = true;
            anySeen = true;
          }
        }
      }

      if (anySeen) {
        th.exposure += dt * 0.92;
        if (Math.floor(state.time * 8) !== Math.floor((state.time - dt) * 8)) {
          ctx.audio.playTone(960, 0.04, 'square', 0.08);
        }
        if (th.exposure >= 1.0) {
          th.exposure = 1.0;
          sfxAlarmBust();
          state.alarmFlash = 1.0;
          state.shake = 14;
          state.stats[state.opP].busts += 1;
          spawnSparks(th.x, th.y, PAL.red, 26);
          finishRound(state.opP, `大盗 P${state.thiefP} 暴露在监控镜头下被当场抓获!`);
          return;
        }
      } else {
        th.exposure = Math.max(0, th.exposure - dt * 0.55);
      }

      // Steal diamonds
      for (const dm of state.diamonds) {
        if (dm.stolen) continue;
        if (dist(th.x, th.y, dm.x, dm.y) < 38) {
          dm.grabProg += dt * 2.6;
          if (dm.grabProg >= 1) {
            dm.stolen = true;
            th.stolenCount += 1;
            state.stats[state.thiefP].gems += 1;
            sfxGemSteal();
            spawnSparks(dm.x, dm.y, PAL.cyan, 20);
            addCallout(`盗取 ${dm.name}!`, dm.x, dm.y - 26, PAL.cyan, 1.2);
            updateHud();
            if (th.stolenCount >= 4) {
              finishRound(state.thiefP, `怪盗 P${state.thiefP} 成功窃走全部 4 颗金库钻石!`);
              return;
            }
          }
        } else {
          dm.grabProg = Math.max(0, dm.grabProg - dt * 1.6);
        }
      }

      if (state.roundTimer <= 0) {
        state.roundTimer = 0;
        finishRound(state.opP, `值班时间结束! 监控官 P${state.opP} 成功守住金库!`);
      }
    }

    function update(dt) {
      if (!state) return;
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);

      for (let i = state.sparks.length - 1; i >= 0; i--) {
        const p = state.sparks[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.93;
        p.vy *= 0.93;
        p.life -= dt;
        if (p.life <= 0) state.sparks.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].y -= 20 * dt;
        state.callouts[i].life -= dt;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }

      if (state.phase === 'banner') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          state.phase = 'play';
          ctx.audio.playTone(720, 0.12, 'square', 0.12, 1080);
        }
      } else if (state.phase === 'play') {
        updatePlay(dt);
      } else if (state.phase === 'roundEnd') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          if (state.winner) {
            state.phase = 'matchover';
            state.matchOverT = 0;
            ctx.audio.sfx('win', 'retro');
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

    function drawVaultAndCones() {
      // CRT chassis background
      c.fillStyle = PAL.bg;
      c.fillRect(0, 0, LW, LH);

      // Vault screen interior
      c.fillStyle = PAL.crt;
      c.fillRect(VAULT.x, VAULT.y, VAULT.w, VAULT.h);

      // Blueprint grid
      c.strokeStyle = PAL.grid;
      c.lineWidth = 1;
      for (let gx = VAULT.x; gx <= VAULT.x + VAULT.w; gx += 44) {
        c.beginPath();
        c.moveTo(gx, VAULT.y);
        c.lineTo(gx, VAULT.y + VAULT.h);
        c.stroke();
      }
      for (let gy = VAULT.y; gy <= VAULT.y + VAULT.h; gy += 44) {
        c.beginPath();
        c.moveTo(VAULT.x, gy);
        c.lineTo(VAULT.x + VAULT.w, gy);
        c.stroke();
      }

      // Raycasted CCTV Vision Cones
      const rects = solidRects();
      state.cams.forEach((cm, idx) => {
        const isActive = idx === state.activeCam;
        const visAng = sm(`cam${idx}`, cm.ang, 0.25, 2.0);
        const rays = 18;
        c.save();
        c.beginPath();
        c.moveTo(cm.x, cm.y);
        for (let i = 0; i <= rays; i++) {
          const a = visAng - CAM_HALF_ARC + (i / rays) * (CAM_HALF_ARC * 2);
          const d = raycastDist(cm.x, cm.y, a, CAM_RANGE, rects);
          c.lineTo(cm.x + Math.cos(a) * d, cm.y + Math.sin(a) * d);
        }
        c.closePath();
        if (cm.seeingThief) {
          c.fillStyle = 'rgba(239, 68, 68, 0.34)';
          c.strokeStyle = PAL.red;
        } else if (isActive) {
          c.fillStyle = 'rgba(245, 166, 35, 0.26)';
          c.strokeStyle = PAL.amber;
        } else {
          c.fillStyle = 'rgba(41, 242, 122, 0.16)';
          c.strokeStyle = 'rgba(41, 242, 122, 0.5)';
        }
        c.fill();
        c.lineWidth = isActive ? 2 : 1;
        c.stroke();
        c.restore();
      });

      // Walls
      for (const w of WALLS) {
        c.fillStyle = PAL.wall;
        c.fillRect(w.x, w.y, w.w, w.h);
        c.strokeStyle = PAL.wallBorder;
        c.lineWidth = 2;
        c.strokeRect(w.x, w.y, w.w, w.h);
      }

      // Electric Door Shutters
      for (const sh of state.shutters) {
        if (sh.lockedT > 0) {
          c.fillStyle = 'rgba(245, 166, 35, 0.82)';
          c.fillRect(sh.x, sh.y, sh.w, sh.h);
          c.strokeStyle = PAL.amberBright;
          c.lineWidth = 2.5;
          c.strokeRect(sh.x, sh.y, sh.w, sh.h);
          // Electric bars
          c.strokeStyle = PAL.bg;
          for (let y = sh.y + 16; y < sh.y + sh.h; y += 22) {
            c.beginPath();
            c.moveTo(sh.x, y);
            c.lineTo(sh.x + sh.w, y);
            c.stroke();
          }
        } else {
          c.strokeStyle = sh.cd > 0 ? 'rgba(148,163,184,0.28)' : 'rgba(245, 166, 35, 0.45)';
          c.lineWidth = 2;
          c.setLineDash([6, 6]);
          c.strokeRect(sh.x + 4, sh.y, sh.w - 8, sh.h);
          c.setLineDash([]);
        }
      }

      // Diamonds
      for (const dm of state.diamonds) {
        if (dm.stolen) continue;
        const pulse = 0.82 + Math.sin(state.time * 6 + dm.id) * 0.18;
        c.save();
        c.translate(dm.x, dm.y);
        c.fillStyle = `rgba(56, 189, 248, ${0.22 * pulse})`;
        c.beginPath();
        c.arc(0, 0, 28, 0, Math.PI * 2);
        c.fill();
        if (dm.grabProg > 0) {
          c.strokeStyle = PAL.amberBright;
          c.lineWidth = 4;
          c.beginPath();
          c.arc(0, 0, 32, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * dm.grabProg);
          c.stroke();
        }
        c.fillStyle = PAL.cyan;
        c.strokeStyle = PAL.white;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(0, -16);
        c.lineTo(14, -2);
        c.lineTo(0, 16);
        c.lineTo(-14, -2);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }

      // Cameras hardware
      state.cams.forEach((cm, idx) => {
        const isActive = idx === state.activeCam;
        const visAng = sm(`cam${idx}`, cm.ang, 0.25, 2.0);
        c.save();
        c.translate(cm.x, cm.y);
        c.fillStyle = isActive ? PAL.amber : PAL.wall;
        c.strokeStyle = isActive ? PAL.amberBright : PAL.green;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(0, 0, 14, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.rotate(visAng);
        c.fillStyle = PAL.white;
        c.fillRect(6, -5, 14, 10);
        c.restore();

        c.fillStyle = isActive ? PAL.amberBright : PAL.green;
        c.font = '800 11px monospace';
        c.textAlign = 'center';
        c.fillText(cm.name, cm.x, cm.y + (cm.y < 360 ? -20 : 28));
      });

      // Phantom Thief
      const th = state.thief;
      const tx = sm('thx', th.x, 15, 180);
      const ty = sm('thy', th.y, 15, 180);
      const spotted = state.cams.some((cm) => cm.seeingThief);
      c.save();
      c.translate(tx, ty);
      c.globalAlpha = th.cloakT > 0 ? 0.36 : spotted ? 1.0 : 0.78;
      // Exposure alert ring
      if (th.exposure > 0.02) {
        c.strokeStyle = PAL.red;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, 26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * th.exposure);
        c.stroke();
      }
      c.fillStyle = spotted ? PAL.red : PAL.thief;
      c.strokeStyle = PAL.white;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 15, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // Phantom mask visor
      c.rotate(th.ang);
      c.fillStyle = PAL.bg;
      c.fillRect(4, -7, 7, 14);
      c.fillStyle = PAL.cyan;
      c.fillRect(6, -5, 3, 4);
      c.fillRect(6, 1, 3, 4);
      c.restore();

      c.fillStyle = PAL.thief;
      c.font = '800 11px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText(`P${state.thiefP} 怪盗`, tx, ty - 24);

      // Vault outer CRT frame
      c.strokeStyle = state.alarmFlash > 0.1 ? PAL.red : PAL.green;
      c.lineWidth = 3;
      c.strokeRect(VAULT.x, VAULT.y, VAULT.w, VAULT.h);

      // Authentic 1990s CRT scanlines
      c.fillStyle = 'rgba(0, 0, 0, 0.16)';
      for (let y = VAULT.y; y < VAULT.y + VAULT.h; y += 6) {
        c.fillRect(VAULT.x, y, VAULT.w, 2);
      }

      // REC indicator driven purely by deterministic simulation clock
      const recBlink = Math.floor(state.time * 2) % 2 === 0;
      c.fillStyle = recBlink ? PAL.red : 'rgba(239,68,68,0.25)';
      c.beginPath();
      c.arc(VAULT.x + 24, VAULT.y + 22, 6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.green;
      c.font = '700 13px monospace';
      c.textAlign = 'left';
      c.fillText(`REC  ACTIVE:${state.cams[state.activeCam].name}  T-${state.roundTimer.toFixed(1)}s`, VAULT.x + 38, VAULT.y + 26);
    }

    function drawHudAndOverlays() {
      // Top CRT status panels
      rr(108, 56, 300, 38, 6);
      c.fillStyle = state.opP === 1 ? 'rgba(245,166,35,0.22)' : 'rgba(192,132,252,0.22)';
      c.fill();
      c.strokeStyle = state.opP === 1 ? PAL.amber : PAL.thief;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '800 14px monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`P1 [${state.opP === 1 ? '监控官' : '怪盗'}] 胜:${state.scores[1]}`, 124, 75);

      rr(LW - 408, 56, 300, 38, 6);
      c.fillStyle = state.opP === 2 ? 'rgba(245,166,35,0.22)' : 'rgba(192,132,252,0.22)';
      c.fill();
      c.strokeStyle = state.opP === 2 ? PAL.amber : PAL.thief;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.white;
      c.textAlign = 'right';
      c.fillText(`胜:${state.scores[2]} [${state.opP === 2 ? '监控官' : '怪盗'}] P2`, LW - 124, 75);

      rr(LW * 0.5 - 124, 54, 248, 42, 8);
      c.fillStyle = PAL.crt;
      c.fill();
      c.strokeStyle = PAL.green;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.green;
      c.font = '900 16px monospace';
      c.textAlign = 'center';
      c.fillText(`钻石 ${state.thief.stolenCount}/4 · ${Math.ceil(state.roundTimer)}s`, LW * 0.5, 75);

      // Footer
      c.fillStyle = '#06120a';
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.green;
      c.font = '700 13px "PingFang SC", monospace';
      c.textAlign = 'center';
      c.fillText('监控官: 上/下切换镜头 · 左/右转动视野 · F/O 锁电磁门或警报擒贼!   |   怪盗: 移动偷4颗钻 · F/O 烟雾冲刺躲镜头!', LW * 0.5, LH - 22);

      if (state.phase === 'banner') {
        rr(LW * 0.5 - 270, LH * 0.5 - 70, 540, 140, 12);
        c.fillStyle = 'rgba(7, 17, 11, 0.94)';
        c.fill();
        c.strokeStyle = PAL.amber;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.amberBright;
        c.font = '900 28px monospace';
        c.fillText(`第 ${state.round} 局 · 监控系统上线`, LW * 0.5, LH * 0.5 - 22);
        c.fillStyle = PAL.green;
        c.font = '800 18px "PingFang SC", sans-serif';
        c.fillText(`P${state.opP} 操控【监控室】  VS  P${state.thiefP} 扮演【金库怪盗】`, LW * 0.5, LH * 0.5 + 22);
      }

      if (state.phase === 'roundEnd') {
        rr(LW * 0.5 - 280, LH * 0.5 - 64, 560, 128, 12);
        c.fillStyle = 'rgba(7, 17, 11, 0.95)';
        c.fill();
        c.strokeStyle = PAL.green;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.amberBright;
        c.font = '900 28px "PingFang SC", sans-serif';
        c.fillText(`P${state.roundWinner} 赢得第 ${state.round} 局!`, LW * 0.5, LH * 0.5 - 16);
        c.fillStyle = PAL.white;
        c.font = '700 16px "PingFang SC", sans-serif';
        c.fillText(state.roundReason, LW * 0.5, LH * 0.5 + 26);
      }

      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(4, 10, 6, 0.8)';
        c.fillRect(0, 0, LW, LH);
        const mw = 520;
        const mh = 325;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 14);
        c.fillStyle = PAL.crt;
        c.fill();
        c.strokeStyle = PAL.green;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.amberBright;
        c.font = '900 32px "PingFang SC", monospace';
        c.fillText(`P${state.winner} 制霸金库攻防!`, LW * 0.5, my + 70);
        c.fillStyle = PAL.green;
        c.font = '900 34px monospace';
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, LW * 0.5, my + 122);
        c.fillStyle = PAL.white;
        c.font = '700 15px monospace';
        c.fillText(`擒获怪盗: P1 ${state.stats[1].busts}  vs  P2 ${state.stats[2].busts}`, LW * 0.5, my + 170);
        c.fillText(`盗取钻石: P1 ${state.stats[1].gems}  vs  P2 ${state.stats[2].gems}`, LW * 0.5, my + 202);

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 66;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = PAL.green;
        c.fill();
        c.fillStyle = PAL.bg;
        c.font = '900 16px "PingFang SC", sans-serif';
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
        c.translate(Math.sin(state.time * 89) * state.shake, Math.cos(state.time * 73) * state.shake);
      }

      drawVaultAndCones();

      for (const p of state.sparks) {
        c.save();
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const cl of state.callouts) {
        c.save();
        c.globalAlpha = clamp(cl.life / cl.max, 0, 1);
        c.font = '900 18px "PingFang SC", monospace';
        c.textAlign = 'center';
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
      if (state.phase !== 'play') return;

      // Operator camera switching on Up/Down press
      const opUp = state.opP === 1 ? e.code === 'KeyW' : (e.code === 'ArrowUp' || e.code === 'KeyI');
      const opDown = state.opP === 1 ? e.code === 'KeyS' : (e.code === 'ArrowDown' || e.code === 'KeyK');
      if (opUp) {
        state.activeCam = (state.activeCam + 3) % 4;
        sfxCamSwitch();
      } else if (opDown) {
        state.activeCam = (state.activeCam + 1) % 4;
        sfxCamSwitch();
      }

      const isP1Act = e.code === 'KeyF' || e.code === 'Space';
      const isP2Act = e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO';
      if ((isP1Act && state.opP === 1) || (isP2Act && state.opP === 2)) triggerOperatorAction();
      else if ((isP1Act && state.thiefP === 1) || (isP2Act && state.thiefP === 2)) triggerThiefDash();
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
