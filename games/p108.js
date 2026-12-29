// p108 - 夜班巡警与涂鸦客 (Night Watch vs Graffiti)
// Visual Style: 红砖暗巷霓虹街灯 (Brick Alley Neon Streetlamp: wet asphalt, terracotta bricks, neon murals, audio ripples)
// Palette: ['#0d111a', '#522522', '#f5b041', '#ff2e97', '#00e5ff', '#a3ff12']

export default {
  id: 'p108',
  mount(container, ctx) {
    const { clamp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const ALLEY = { x: 96, y: 102, w: 1088, h: 556 };
    const ROUND_TIME = 52;
    const DEFAULT_TARGET = 4;
    const SPRAY_TIME = 1.35;
    const FLASH_RANGE = 295;
    const FLASH_HALF = 0.52;

    const PAL = {
      night: '#0a0e16',
      asphalt: '#121824',
      brick: '#522522',
      brickMortar: '#2c1312',
      lamp: '#f5b041',
      magenta: '#ff2e97',
      cyan: '#00e5ff',
      lime: '#a3ff12',
      policeBlue: '#3b82f6',
      policeRed: '#ef4444',
      white: '#f8fafc',
    };

    // Brick alley tenement blocks (walls casting shadow & creating loopable alleys)
    const BLOCKS = [
      { x: 260, y: 196, w: 165, h: 120 },
      { x: 855, y: 196, w: 165, h: 120 },
      { x: 260, y: 444, w: 165, h: 120 },
      { x: 855, y: 444, w: 165, h: 120 },
      { x: 560, y: 318, w: 160, h: 124 },
    ];

    // 6 Neon Graffiti Mural Walls painted onto the tenement bricks
    const MURAL_DEFS = [
      { id: 0, x: 342, y: 190, tag: 'WILD', col: PAL.magenta },
      { id: 1, x: 938, y: 190, tag: 'NEON', col: PAL.cyan },
      { id: 2, x: 342, y: 572, tag: 'STAR', col: PAL.lime },
      { id: 3, x: 938, y: 572, tag: 'KING', col: PAL.lamp },
      { id: 4, x: 554, y: 380, tag: 'BOOM', col: PAL.magenta },
      { id: 5, x: 726, y: 380, tag: 'VIBE', col: PAL.cyan },
    ];

    const LAMPS = [
      { x: 175, y: 170 }, { x: 1105, y: 170 },
      { x: 175, y: 590 }, { x: 1105, y: 590 },
      { x: 640, y: 165 }, { x: 640, y: 595 },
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

    function sfxSprayTick() {
      ctx.audio.playNoise(0.06, 0.08, 2800, 7600);
    }
    function sfxMuralDone() {
      ctx.audio.playNoise(0.12, 0.16, 2000, 6800);
      ctx.audio.playTone(587, 0.1, 'triangle', 0.18, 880);
      ctx.setTimeout(() => ctx.audio.playTone(1174, 0.16, 'sine', 0.18), 75);
    }
    function sfxTaserDash() {
      ctx.audio.playNoise(0.14, 0.24, 1800, 7200);
      ctx.audio.playTone(860, 0.16, 'sawtooth', 0.18, 240);
    }
    function sfxBust() {
      for (let i = 0; i < 4; i++) {
        ctx.setTimeout(() => ctx.audio.playTone(i % 2 === 0 ? 780 : 540, 0.14, 'square', 0.2), i * 115);
      }
    }

    let state = null;

    function addCallout(text, x, y, color, dur = 1.3) {
      state.callouts.push({ text, x, y, color, life: dur, max: dur });
      if (state.callouts.length > 10) state.callouts.shift();
    }

    function spawnPaint(x, y, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 50 + Math.random() * 140;
        state.sparks.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 2.5 + Math.random() * 4, color, life: 0.35 + Math.random() * 0.4, max: 0.75,
        });
      }
    }

    function setupRound() {
      const artistP = state.round % 2 === 1 ? 1 : 2;
      const watchP = 3 - artistP;
      state.artistP = artistP;
      state.watchP = watchP;

      state.artist = {
        x: 170, y: 380, vx: 0, vy: 0, ang: 0,
        spraying: false, sprayTimer: 0,
        litMeter: 0, // 0..1 -> busted!
        doneCount: 0,
      };
      state.watch = {
        x: 1110, y: 380, vx: 0, vy: 0, ang: Math.PI,
        dashT: 0, dashCd: 0, flareT: 0,
      };
      state.murals = MURAL_DEFS.map((m) => ({ ...m, prog: 0, done: false }));
      state.ripples = [];
      state.sparks = [];
      state.callouts = [];
      state.phase = 'banner';
      state.phaseT = 2.0;
      state.roundTimer = ROUND_TIME;
      state.roundWinner = 0;
      state.roundReason = '';
      state.shake = 0;
      ctx.audio.playTone(392, 0.12, 'triangle', 0.15, 587);
      updateHud();
    }

    function resetMatch() {
      held.clear();
      state = {
        round: 1,
        scores: { 1: 0, 2: 0 },
        stats: {
          1: { murals: 0, busts: 0 },
          2: { murals: 0, busts: 0 },
        },
        phase: 'banner',
        phaseT: 2.0,
        time: 0,
        winner: 0,
        matchOverT: 0,
        artistP: 1,
        watchP: 2,
        artist: null,
        watch: null,
        murals: [],
        ripples: [],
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
      const txt = `P1 ${state.scores[1]} : ${state.scores[2]} P2 · 第${state.round}局 P${state.artistP}涂鸦 vs P${state.watchP}巡警 · 涂鸦 ${state.artist.doneCount}/6 (先得${getTargetScore()}分)`;
      if (txt !== lastHud) {
        lastHud = txt;
        ctx.setHudInfo(txt);
      }
    }

    function segHitsRect(x1, y1, x2, y2, r) {
      let t0 = 0;
      let t1 = 1;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const chk = [[-dx, x1 - r.x], [dx, r.x + r.w - x1], [-dy, y1 - r.y], [dy, r.y + r.h - y1]];
      for (const [p, q] of chk) {
        if (Math.abs(p) < 1e-6) { if (q < 0) return false; }
        else {
          const t = q / p;
          if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
          else { if (t < t0) return false; if (t < t1) t1 = t; }
        }
      }
      return t0 <= t1;
    }

    function hasLOS(x1, y1, x2, y2) {
      for (const b of BLOCKS) {
        if (segHitsRect(x1, y1, x2, y2, b)) return false;
      }
      return true;
    }

    function rayDist(ox, oy, ang, maxD) {
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      let lo = 0;
      let hi = maxD;
      const steps = 24;
      for (let i = 1; i <= steps; i++) {
        const d = (i / steps) * maxD;
        const px = ox + dx * d;
        const py = oy + dy * d;
        let hit = px <= ALLEY.x || px >= ALLEY.x + ALLEY.w || py <= ALLEY.y || py >= ALLEY.y + ALLEY.h;
        if (!hit) {
          for (const b of BLOCKS) {
            if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) { hit = true; break; }
          }
        }
        if (hit) { hi = d; lo = ((i - 1) / steps) * maxD; break; }
      }
      for (let k = 0; k < 4; k++) {
        const mid = (lo + hi) * 0.5;
        const px = ox + dx * mid;
        const py = oy + dy * mid;
        let hit = px <= ALLEY.x || px >= ALLEY.x + ALLEY.w || py <= ALLEY.y || py >= ALLEY.y + ALLEY.h;
        if (!hit) {
          for (const b of BLOCKS) {
            if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) { hit = true; break; }
          }
        }
        if (hit) hi = mid; else lo = mid;
      }
      return hi;
    }

    function collideAlley(ent, r = 15) {
      ent.x = clamp(ent.x, ALLEY.x + r, ALLEY.x + ALLEY.w - r);
      ent.y = clamp(ent.y, ALLEY.y + r, ALLEY.y + ALLEY.h - r);
      for (const b of BLOCKS) {
        const cx = clamp(ent.x, b.x, b.x + b.w);
        const cy = clamp(ent.y, b.y, b.y + b.h);
        const dx = ent.x - cx;
        const dy = ent.y - cy;
        const d = Math.hypot(dx, dy);
        if (d < r && d > 0.001) {
          ent.x = cx + (dx / d) * r;
          ent.y = cy + (dy / d) * r;
        }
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
      if (state.scores[winner] >= getTargetScore()) state.winner = winner;
    }

    function triggerTaserDash() {
      if (state.phase !== 'play') return;
      const w = state.watch;
      if (w.dashCd > 0) return;
      w.dashCd = 1.85;
      w.dashT = 0.28;
      w.flareT = 0.45;
      sfxTaserDash();
      spawnPaint(w.x, w.y, PAL.cyan, 14);
    }

    function updatePlay(dt) {
      state.roundTimer -= dt;
      const art = state.artist;
      const w = state.watch;

      // Artist movement + spraying
      const aDir = readDir(state.artistP);
      const aAct = isActHeld(state.artistP);

      // Check nearby unsprayed mural
      let nearMural = null;
      for (const m of state.murals) {
        if (!m.done && dist(art.x, art.y, m.x, m.y) < 54) { nearMural = m; break; }
      }
      art.spraying = !!(nearMural && aAct);

      const aSpd = art.spraying ? 72 : 228;
      art.vx = aDir.dx * aSpd;
      art.vy = aDir.dy * aSpd;
      art.x += art.vx * dt;
      art.y += art.vy * dt;
      if (aDir.moving) art.ang = Math.atan2(aDir.dy, aDir.dx);
      collideAlley(art, 15);

      if (art.spraying && nearMural) {
        nearMural.prog += dt / SPRAY_TIME;
        art.sprayTimer += dt;
        if (art.sprayTimer >= 0.26) {
          art.sprayTimer = 0;
          sfxSprayTick();
          // Loud visible SOUND RIPPLE broadcasting across the dark alley!
          state.ripples.push({ x: nearMural.x, y: nearMural.y, r: 16, maxR: 380, color: nearMural.col, life: 1.15, max: 1.15 });
          spawnPaint(nearMural.x, nearMural.y, nearMural.col, 5);
        }
        if (nearMural.prog >= 1) {
          nearMural.prog = 1;
          nearMural.done = true;
          art.doneCount += 1;
          state.stats[state.artistP].murals += 1;
          sfxMuralDone();
          spawnPaint(nearMural.x, nearMural.y, nearMural.col, 24);
          state.ripples.push({ x: nearMural.x, y: nearMural.y, r: 22, maxR: 460, color: PAL.white, life: 1.3, max: 1.3 });
          addCallout(`${nearMural.tag} 完成!`, nearMural.x, nearMural.y - 26, nearMural.col, 1.3);
          updateHud();
          if (art.doneCount >= 6) {
            finishRound(state.artistP, `涂鸦客 P${state.artistP} 喷完了全部 6 幅霓虹街头壁画!`);
            return;
          }
        }
      }

      // Watchman movement + Taser dash
      if (w.dashCd > 0) w.dashCd = Math.max(0, w.dashCd - dt);
      if (w.flareT > 0) w.flareT = Math.max(0, w.flareT - dt);
      const wDir = readDir(state.watchP);
      if (w.dashT > 0) {
        w.dashT = Math.max(0, w.dashT - dt);
        w.vx = Math.cos(w.ang) * 440;
        w.vy = Math.sin(w.ang) * 440;
      } else {
        w.vx = wDir.dx * 212;
        w.vy = wDir.dy * 212;
        if (wDir.moving) {
          const tgt = Math.atan2(wDir.dy, wDir.dx);
          let df = tgt - w.ang;
          while (df > Math.PI) df -= Math.PI * 2;
          while (df < -Math.PI) df += Math.PI * 2;
          w.ang += df * clamp(dt * 12, 0, 1);
        }
      }
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      collideAlley(w, 16);

      // Direct Taser Dash bust!
      const dBetween = dist(w.x, w.y, art.x, art.y);
      if (dBetween < (w.dashT > 0 ? 42 : 28)) {
        sfxBust();
        state.shake = 14;
        state.stats[state.watchP].busts += 1;
        spawnPaint(art.x, art.y, PAL.policeBlue, 26);
        addCallout('电击擒获!', art.x, art.y - 30, PAL.policeBlue, 1.6);
        finishRound(state.watchP, `夜班巡警 P${state.watchP} 电击冲刺当场抓获涂鸦客!`);
        return;
      }

      // Flashlight Cone Exposure test
      const range = w.flareT > 0 ? FLASH_RANGE + 55 : FLASH_RANGE;
      const halfArc = w.flareT > 0 ? FLASH_HALF + 0.14 : FLASH_HALF;
      let inLight = false;
      if (dBetween <= range) {
        let da = Math.atan2(art.y - w.y, art.x - w.x) - w.ang;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        if (Math.abs(da) <= halfArc && hasLOS(w.x, w.y, art.x, art.y)) {
          inLight = true;
        }
      }
      art.inLight = inLight;
      if (inLight) {
        art.litMeter += dt * 1.18;
        if (art.litMeter >= 1) {
          sfxBust();
          state.shake = 12;
          state.stats[state.watchP].busts += 1;
          spawnPaint(art.x, art.y, PAL.policeRed, 24);
          finishRound(state.watchP, `强光手电锁定! 巡警 P${state.watchP} 人赃并获!`);
          return;
        }
      } else {
        art.litMeter = Math.max(0, art.litMeter - dt * 0.55);
      }

      if (state.roundTimer <= 0) {
        state.roundTimer = 0;
        finishRound(state.watchP, `黎明将至! 巡警 P${state.watchP} 成功守住街区!`);
      }
    }

    function update(dt) {
      if (!state) return;
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);

      for (let i = state.ripples.length - 1; i >= 0; i--) {
        const rp = state.ripples[i];
        rp.life -= dt;
        rp.r = lerp(rp.maxR, 18, clamp(rp.life / rp.max, 0, 1));
        if (rp.life <= 0) state.ripples.splice(i, 1);
      }
      for (let i = state.sparks.length - 1; i >= 0; i--) {
        const p = state.sparks[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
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
          ctx.audio.playTone(620, 0.12, 'triangle', 0.16, 920);
        }
      } else if (state.phase === 'play') {
        updatePlay(dt);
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

    function drawAlleyScene() {
      c.fillStyle = PAL.night;
      c.fillRect(0, 0, LW, LH);

      // Wet midnight asphalt
      c.fillStyle = PAL.asphalt;
      c.fillRect(ALLEY.x, ALLEY.y, ALLEY.w, ALLEY.h);

      // Sodium amber streetlamp puddles
      for (const lp of LAMPS) {
        const g = c.createRadialGradient(lp.x, lp.y, 4, lp.x, lp.y, 92);
        g.addColorStop(0, 'rgba(245, 176, 65, 0.24)');
        g.addColorStop(1, 'rgba(245, 176, 65, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(lp.x, lp.y, 92, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.lamp;
        c.beginPath();
        c.arc(lp.x, lp.y, 4, 0, Math.PI * 2);
        c.fill();
      }

      // Volumetric raycasted Flashlight Cone
      const w = state.watch;
      const wx = sm('wx', w.x, 15, 180);
      const wy = sm('wy', w.y, 15, 180);
      const wAng = w.ang;
      const range = w.flareT > 0 ? FLASH_RANGE + 55 : FLASH_RANGE;
      const halfArc = w.flareT > 0 ? FLASH_HALF + 0.14 : FLASH_HALF;

      c.save();
      c.beginPath();
      c.moveTo(wx, wy);
      const rays = 20;
      for (let i = 0; i <= rays; i++) {
        const a = wAng - halfArc + (i / rays) * (halfArc * 2);
        const d = rayDist(w.x, w.y, a, range);
        c.lineTo(wx + Math.cos(a) * d, wy + Math.sin(a) * d);
      }
      c.closePath();
      const fg = c.createRadialGradient(wx, wy, 10, wx, wy, range);
      if (w.flareT > 0) {
        fg.addColorStop(0, 'rgba(147, 197, 253, 0.62)');
        fg.addColorStop(1, 'rgba(59, 130, 246, 0.06)');
      } else {
        fg.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
        fg.addColorStop(1, 'rgba(245, 176, 65, 0.03)');
      }
      c.fillStyle = fg;
      c.fill();
      c.restore();

      // Brick Tenement Blocks with mortar lines
      for (const b of BLOCKS) {
        c.fillStyle = PAL.brick;
        c.fillRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = PAL.brickMortar;
        c.lineWidth = 1.5;
        for (let y = b.y + 16; y < b.y + b.h; y += 16) {
          c.beginPath();
          c.moveTo(b.x, y);
          c.lineTo(b.x + b.w, y);
          c.stroke();
        }
        c.strokeStyle = '#7c3a35';
        c.lineWidth = 2.5;
        c.strokeRect(b.x, b.y, b.w, b.h);
      }

      // 6 Mural Targets
      for (const m of state.murals) {
        c.save();
        c.translate(m.x, m.y);
        if (m.done) {
          c.shadowColor = m.col;
          c.shadowBlur = 16;
          rr(-32, -16, 64, 32, 7);
          c.fillStyle = 'rgba(10, 14, 22, 0.85)';
          c.fill();
          c.strokeStyle = m.col;
          c.lineWidth = 2.5;
          c.stroke();
          c.fillStyle = m.col;
          c.font = '900 15px Impact, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(m.tag, 0, 1);
        } else {
          c.strokeStyle = 'rgba(248, 250, 252, 0.45)';
          c.lineWidth = 1.6;
          c.setLineDash([5, 4]);
          rr(-26, -13, 52, 26, 6);
          c.stroke();
          c.setLineDash([]);
          if (m.prog > 0) {
            c.fillStyle = m.col;
            c.fillRect(-24, 15, 48 * m.prog, 5);
          }
          c.fillStyle = 'rgba(248, 250, 252, 0.55)';
          c.font = '800 10px monospace';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('涂鸦墙', 0, 0);
        }
        c.restore();
      }

      // Visible Sound Ripples from spraying!
      for (const rp of state.ripples) {
        const a = clamp(rp.life / rp.max, 0, 1);
        c.save();
        c.globalAlpha = a * 0.78;
        c.strokeStyle = rp.color;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Graffiti Artist
      const art = state.artist;
      const ax = sm('ax', art.x, 15, 180);
      const ay = sm('ay', art.y, 15, 180);
      const stealthAlpha = art.inLight || art.spraying ? 1.0 : 0.62;
      c.save();
      c.translate(ax, ay);
      c.globalAlpha = stealthAlpha;
      if (art.litMeter > 0.02) {
        c.strokeStyle = PAL.policeRed;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, 26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * art.litMeter);
        c.stroke();
      }
      // Hoodie silhouette + neon spray cap
      c.fillStyle = PAL.magenta;
      c.strokeStyle = PAL.white;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 15, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.rotate(art.ang);
      c.fillStyle = PAL.lime;
      c.fillRect(8, -4, 9, 8);
      c.restore();
      c.fillStyle = PAL.magenta;
      c.font = '800 11px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText(`P${state.artistP} 涂鸦客`, ax, ay - 24);

      // Night Watchman
      c.save();
      c.translate(wx, wy);
      if (w.dashT > 0) {
        c.strokeStyle = PAL.cyan;
        c.lineWidth = 3.5;
        c.beginPath();
        c.arc(0, 0, 25, 0, Math.PI * 2);
        c.stroke();
      }
      c.fillStyle = PAL.policeBlue;
      c.strokeStyle = PAL.white;
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(0, 0, 16, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // Peaked patrol cap + flashlight
      c.rotate(wAng);
      c.fillStyle = '#1e3a8a';
      c.fillRect(4, -10, 9, 20);
      c.fillStyle = PAL.lamp;
      c.fillRect(10, 5, 11, 5);
      c.restore();
      c.fillStyle = PAL.cyan;
      c.font = '800 11px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText(`P${state.watchP} 巡警`, wx, wy - 25);

      // Alley border
      c.strokeStyle = PAL.lamp;
      c.lineWidth = 3;
      c.strokeRect(ALLEY.x, ALLEY.y, ALLEY.w, ALLEY.h);
    }

    function drawHudAndOverlays() {
      rr(96, 52, 300, 38, 8);
      c.fillStyle = state.artistP === 1 ? 'rgba(255,46,151,0.28)' : 'rgba(59,130,246,0.28)';
      c.fill();
      c.strokeStyle = state.artistP === 1 ? PAL.magenta : PAL.policeBlue;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '800 14px "PingFang SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`P1 (${state.artistP === 1 ? '涂鸦客' : '夜班巡警'}) · 胜 ${state.scores[1]}`, 112, 71);

      rr(LW - 396, 52, 300, 38, 8);
      c.fillStyle = state.artistP === 2 ? 'rgba(255,46,151,0.28)' : 'rgba(59,130,246,0.28)';
      c.fill();
      c.strokeStyle = state.artistP === 2 ? PAL.magenta : PAL.policeBlue;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.white;
      c.textAlign = 'right';
      c.fillText(`胜 ${state.scores[2]} · (${state.artistP === 2 ? '涂鸦客' : '夜班巡警'}) P2`, LW - 112, 71);

      rr(LW * 0.5 - 125, 50, 250, 42, 10);
      c.fillStyle = '#141b29';
      c.fill();
      c.strokeStyle = PAL.lamp;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.lamp;
      c.font = '900 16px monospace';
      c.textAlign = 'center';
      c.fillText(`壁画 ${state.artist.doneCount}/6 · ${Math.ceil(state.roundTimer)}s`, LW * 0.5, 71);

      // Footer
      c.fillStyle = PAL.night;
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.white;
      c.font = '700 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('每局角色互换!  涂鸦客: 靠近涂鸦墙长按 F/O 喷涂(会发出声波涟漪!) 喷满6幅胜  |  巡警: 追声波+手电照住或 F/O 电击冲刺抓人!', LW * 0.5, LH - 22);

      if (state.phase === 'banner') {
        rr(LW * 0.5 - 270, LH * 0.5 - 70, 540, 140, 14);
        c.fillStyle = 'rgba(10, 14, 22, 0.94)';
        c.fill();
        c.strokeStyle = PAL.magenta;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.lamp;
        c.font = '900 28px "PingFang SC", sans-serif';
        c.fillText(`第 ${state.round} 局 · 午夜暗巷开场`, LW * 0.5, LH * 0.5 - 22);
        c.fillStyle = PAL.white;
        c.font = '800 18px "PingFang SC", sans-serif';
        c.fillText(`P${state.artistP} 【霓虹涂鸦客】  VS  P${state.watchP} 【夜班巡警】`, LW * 0.5, LH * 0.5 + 22);
      }

      if (state.phase === 'roundEnd') {
        rr(LW * 0.5 - 280, LH * 0.5 - 64, 560, 128, 14);
        c.fillStyle = 'rgba(10, 14, 22, 0.95)';
        c.fill();
        c.strokeStyle = PAL.cyan;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.lime;
        c.font = '900 28px "PingFang SC", sans-serif';
        c.fillText(`P${state.roundWinner} 拿下第 ${state.round} 局!`, LW * 0.5, LH * 0.5 - 16);
        c.fillStyle = PAL.white;
        c.font = '700 16px "PingFang SC", sans-serif';
        c.fillText(state.roundReason, LW * 0.5, LH * 0.5 + 26);
      }

      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(8, 10, 16, 0.8)';
        c.fillRect(0, 0, LW, LH);
        const mw = 520;
        const mh = 325;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 16);
        c.fillStyle = '#151c2a';
        c.fill();
        c.strokeStyle = PAL.magenta;
        c.lineWidth = 3.5;
        c.stroke();
        c.fillStyle = PAL.cyan;
        c.font = '900 32px "PingFang SC", sans-serif';
        c.fillText(`🌃 P${state.winner} 称霸霓虹暗巷!`, LW * 0.5, my + 70);
        c.fillStyle = PAL.white;
        c.font = '900 34px monospace';
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, LW * 0.5, my + 122);
        c.fillStyle = PAL.lamp;
        c.font = '700 15px "PingFang SC", sans-serif';
        c.fillText(`喷涂壁画: P1 ${state.stats[1].murals}  vs  P2 ${state.stats[2].murals}`, LW * 0.5, my + 170);
        c.fillText(`巡警抓捕: P1 ${state.stats[1].busts}  vs  P2 ${state.stats[2].busts}`, LW * 0.5, my + 202);

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 66;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = PAL.magenta;
        c.fill();
        c.fillStyle = PAL.white;
        c.font = '900 16px "PingFang SC", sans-serif';
        c.fillText('再来一局 (空格 / 回车)', LW * 0.5, by + bh * 0.5 + 1);
      }
    }

    function render() {
      if (!state) return;
      c.fillStyle = PAL.night;
      c.fillRect(0, 0, W, H);
      const tf = getTransform();
      c.save();
      c.translate(tf.ox, tf.oy);
      c.scale(tf.s, tf.s);
      if (state.shake > 0.2) {
        c.translate(Math.sin(state.time * 83) * state.shake, Math.cos(state.time * 97) * state.shake);
      }

      drawAlleyScene();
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
        c.font = '900 18px "PingFang SC", sans-serif';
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
      const isP1Act = e.code === 'KeyF' || e.code === 'Space';
      const isP2Act = e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO';
      if ((isP1Act && state.watchP === 1) || (isP2Act && state.watchP === 2)) triggerTaserDash();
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
