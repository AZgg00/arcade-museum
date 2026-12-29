// p092 - 引力翻转迷宫球 (Gravity Flip Labyrinth)
// Visual Style: Escher woodcut monochrome + burnished gold
// Palette: ['#f2ede2', '#1a1816', '#d99b26']
// Mechanics: Both players & 3 golden orbs share ONE global gravity vector!
// Press F/O (+ optional WASD/IJKL direction) to flip world gravity 90°/180°,
// rolling golden orbs into your team vortex while flinging your rival into woodcut spikes!

export default {
  id: 'p092',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      paper: '#f2ede2',
      paperDark: '#e4dccb',
      ink: '#1a1816',
      inkSoft: '#44403c',
      hatch: 'rgba(26,24,22,0.12)',
      gold: '#d99b26',
      goldBright: '#fde047',
      goldDark: '#854d0e',
      p1: '#b91c1c',
      p1Lite: '#fca5a5',
      p2: '#1d4ed8',
      p2Lite: '#93c5fd',
      spike: '#27272a',
      white: '#fffdf8',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';
    const SERIF = 'Georgia,"Songti SC",serif';

    const AW = 1000;
    const AH = 600;
    const PR = 18;
    const ORB_R = 13;
    const VORTEX_R = 36;
    const GRAV_ACC = 860;
    const STEER_ACC = 520;
    const MAX_V = 640;
    const FLIP_CD = 1.25;
    const GLOBAL_FLIP_LOCK = 0.42;
    const DEFAULT_TARGET = 7;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 14, reset = 180) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

    // 4 cardinal gravity directions: 0=down, 1=left, 2=up, 3=right
    const G_DIRS = [
      { gx: 0, gy: 1, name: '↓ 下' },
      { gx: -1, gy: 0, name: '← 左' },
      { gx: 0, gy: -1, name: '↑ 上' },
      { gx: 1, gy: 0, name: '→ 右' },
    ];

    // Escher labyrinth stone blocks (symmetrical)
    const BLOCKS = [
      { x: 200, y: 120, w: 120, h: 32 },
      { x: 680, y: 120, w: 120, h: 32 },
      { x: 200, y: 448, w: 120, h: 32 },
      { x: 680, y: 448, w: 120, h: 32 },
      { x: 380, y: 200, w: 32, h: 200 },
      { x: 588, y: 200, w: 32, h: 200 },
      { x: 445, y: 80, w: 110, h: 28 },
      { x: 445, y: 492, w: 110, h: 28 },
    ];

    // Spike strips (lethal to player spheres, harmless bumpers to golden orbs)
    const SPIKES = [
      { x: 445, y: 108, w: 110, h: 16, dir: 'down' },
      { x: 445, y: 476, w: 110, h: 16, dir: 'up' },
      { x: 0, y: 240, w: 16, h: 120, dir: 'right' },
      { x: AW - 16, y: 240, w: 16, h: 120, dir: 'left' },
    ];

    // Team scoring vortexes
    const VORTEX = [
      { owner: 1, x: 95, y: 100 },
      { owner: 2, x: 905, y: 500 },
    ];

    const ORB_SPAWNS = [
      { x: 500, y: 220 },
      { x: 500, y: 300 },
      { x: 500, y: 380 },
      { x: 310, y: 300 },
      { x: 690, y: 300 },
    ];

    const decoRng = createSeededRng(92002);
    const paperGrain = Array.from({ length: 160 }, () => ({
      x: decoRng() * AW,
      y: decoRng() * AH,
      len: 4 + decoRng() * 14,
      a: 0.04 + decoRng() * 0.06,
    }));

    const L = { s: 1, ox: 0, oy: 0, top: 56, bottom: 26, ui: 1 };
    function layout() {
      L.ui = clamp(Math.min(W / 1000, H / 680), 0.72, 1.2);
      L.top = Math.round(clamp(H * 0.085, 52, 64));
      L.bottom = Math.round(clamp(H * 0.04, 24, 30));
      const availW = Math.max(120, W - 24);
      const availH = Math.max(100, H - L.top - L.bottom - 12);
      L.s = Math.max(0.1, Math.min(availW / AW, availH / AH));
      L.ox = (W - AW * L.s) * 0.5;
      L.oy = L.top + 6 + (availH - AH * L.s) * 0.5;
    }

    const A = ctx.audio || {};
    const tone = (f, d, t, v, sl) => { try { A.playTone && A.playTone(f, d, t, v, sl); } catch {} };
    const noise = (d, v, hp, lp) => { try { A.playNoise && A.playNoise(d, v, hp, lp); } catch {} };

    function sfxFlip(dirIdx) {
      const base = 180 + dirIdx * 45;
      tone(base, 0.24, 'triangle', 0.2, base * 1.6);
      noise(0.16, 0.14, 140, 1200);
    }
    function sfxOrbScore() {
      [523, 659, 784, 1047].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.16, 'triangle', 0.13), i * 55));
    }
    function sfxSpike() {
      tone(130, 0.28, 'sawtooth', 0.18, 44);
      noise(0.18, 0.22, 300, 3200);
    }
    function sfxClack(spd) {
      tone(340 + Math.min(300, spd * 0.4), 0.04, 'triangle', clamp(spd / 2600, 0.03, 0.11), 220);
    }
    function sfxVictory() {
      [392, 523, 659, 784].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.3, 'triangle', 0.15), i * 100));
    }

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function readDir(id) {
      let x = 0;
      let y = 0;
      if (id === 1) {
        if (held.has('KeyD')) x += 1;
        if (held.has('KeyA')) x -= 1;
        if (held.has('KeyS')) y += 1;
        if (held.has('KeyW')) y -= 1;
      } else {
        if (held.has('ArrowRight') || held.has('KeyL')) x += 1;
        if (held.has('ArrowLeft') || held.has('KeyJ')) x -= 1;
        if (held.has('ArrowDown') || held.has('KeyK')) y += 1;
        if (held.has('ArrowUp') || held.has('KeyI')) y -= 1;
      }
      return { x, y };
    }

    function makePlayer(id, x, y) {
      return {
        id, x, y, homeX: x, homeY: y,
        vx: 0, vy: 0, rot: 0,
        score: 0,
        flipCd: 0,
        invuln: 0,
        orbsScored: 0,
        spikeKills: 0,
        flips: 0,
      };
    }

    function spawnOrb(slot) {
      const sp = ORB_SPAWNS[slot % ORB_SPAWNS.length];
      return {
        slot,
        x: sp.x + (Math.random() - 0.5) * 32,
        y: sp.y + (Math.random() - 0.5) * 32,
        vx: (Math.random() - 0.5) * 60,
        vy: (Math.random() - 0.5) * 60,
        shimmer: Math.random() * TAU,
      };
    }

    function resetMatch() {
      held.clear();
      S = {
        time: 0,
        phase: 'play',
        gravDir: 0,
        gravVisAngle: Math.PI * 0.5,
        globalLock: 0,
        flipFlash: 0,
        flipOwner: 0,
        shake: 0,
        hitStop: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.8,
        clackCd: 0,
        players: [makePlayer(1, 145, 480), makePlayer(2, 855, 120)],
        orbs: [spawnOrb(0), spawnOrb(1), spawnOrb(2)],
        sparks: [],
        rings: [],
        callouts: [],
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const [p1, p2] = S.players;
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 引力:${G_DIRS[S.gravDir].name} (先得${getTargetScore()}分)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 22) {
      S.callouts.push({ text, x: clamp(x, 80, AW - 80), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 250) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.25 + Math.random() * 0.3, max: 0.55, color, r: 2 + Math.random() * 3 });
      }
      if (S.sparks.length > 240) S.sparks.splice(0, S.sparks.length - 240);
    }

    function spawnRing(x, y, r0, r1, color, dur = 0.38, lw = 3) {
      S.rings.push({ x, y, r0, r1, color, life: dur, max: dur, lw });
      if (S.rings.length > 32) S.rings.shift();
    }

    function triggerFlip(p) {
      if (S.phase !== 'play') return;
      if (p.flipCd > 0 || S.globalLock > 0) {
        tone(140, 0.05, 'square', 0.05);
        return;
      }
      const d = readDir(p.id);
      let nextDir = (S.gravDir + 1) % 4;
      if (d.y > 0) nextDir = 0;
      else if (d.x < 0) nextDir = 1;
      else if (d.y < 0) nextDir = 2;
      else if (d.x > 0) nextDir = 3;
      if (nextDir === S.gravDir) nextDir = (S.gravDir + 2) % 4; // 180° reverse if pressing current gravity!

      S.gravDir = nextDir;
      p.flipCd = FLIP_CD;
      p.flips += 1;
      S.globalLock = GLOBAL_FLIP_LOCK;
      S.flipFlash = 1;
      S.flipOwner = p.id;
      S.shake = Math.max(S.shake, 7);

      // Give all orbs & players a slight kick in the new gravity direction for snappy responsiveness
      const g = G_DIRS[S.gravDir];
      for (const pl of S.players) {
        pl.vx += g.gx * 90;
        pl.vy += g.gy * 90;
      }
      for (const o of S.orbs) {
        o.vx += g.gx * 110;
        o.vy += g.gy * 110;
      }

      const col = p.id === 1 ? PAL.p1 : PAL.p2;
      spawnRing(500, 300, 24, 240, col, 0.45, 3.5);
      addCallout(`引力翻转 ${G_DIRS[S.gravDir].name}`, 500, 250, col, 0.85, 24);
      sfxFlip(S.gravDir);
      updateHud();
    }

    function addScore(winnerIdx, reason, x, y) {
      const w = S.players[winnerIdx];
      w.score += 1;
      const col = w.id === 1 ? PAL.p1 : PAL.p2;
      addCallout(reason, x, y - 28, col, 1.05, 24);
      spawnRing(x, y, 10, 90, PAL.gold, 0.4, 4);
      spawnSparks(x, y, 24, PAL.goldBright, 300);
      ctx.reportScore(Math.max(S.players[0].score, S.players[1].score));
      updateHud();

      if (w.score >= getTargetScore()) {
        S.phase = 'matchover';
        S.winner = w.id;
        S.overGuard = 0.65;
        ctx.reportState('won');
        updateHud();
        sfxVictory();
      }
    }

    function collideBlocksAndBounds(b, r, restitution) {
      let impact = 0;
      if (b.x < r) { impact = Math.max(impact, Math.abs(b.vx)); b.x = r; b.vx = Math.abs(b.vx) * restitution; }
      else if (b.x > AW - r) { impact = Math.max(impact, Math.abs(b.vx)); b.x = AW - r; b.vx = -Math.abs(b.vx) * restitution; }
      if (b.y < r) { impact = Math.max(impact, Math.abs(b.vy)); b.y = r; b.vy = Math.abs(b.vy) * restitution; }
      else if (b.y > AH - r) { impact = Math.max(impact, Math.abs(b.vy)); b.y = AH - r; b.vy = -Math.abs(b.vy) * restitution; }

      for (const blk of BLOCKS) {
        const cx = clamp(b.x, blk.x, blk.x + blk.w);
        const cy = clamp(b.y, blk.y, blk.y + blk.h);
        const dx = b.x - cx;
        const dy = b.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          let nx = 0;
          let ny = 0;
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2);
            nx = dx / d; ny = dy / d;
            b.x = cx + nx * r;
            b.y = cy + ny * r;
          } else {
            const dl = Math.abs(b.x - blk.x);
            const dr = Math.abs(blk.x + blk.w - b.x);
            const dt = Math.abs(b.y - blk.y);
            const db = Math.abs(blk.y + blk.h - b.y);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) { nx = -1; b.x = blk.x - r; }
            else if (m === dr) { nx = 1; b.x = blk.x + blk.w + r; }
            else if (m === dt) { ny = -1; b.y = blk.y - r; }
            else { ny = 1; b.y = blk.y + blk.h + r; }
          }
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            impact = Math.max(impact, -vn);
            b.vx -= (1 + restitution) * vn * nx;
            b.vy -= (1 + restitution) * vn * ny;
          }
        }
      }
      if (impact > 180 && S.clackCd <= 0) {
        S.clackCd = 0.055;
        sfxClack(impact);
      }
    }

    function circleBounce(a, ra, b, rb, e = 0.85) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = ra + rb;
      if (d < minD && d > 1e-4) {
        const nx = dx / d;
        const ny = dy / d;
        const ov = (minD - d) * 0.5;
        a.x -= nx * ov; a.y -= ny * ov;
        b.x += nx * ov; b.y += ny * ov;
        const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (vn > 0) {
          const imp = (1 + e) * vn * 0.5;
          a.vx -= imp * nx; a.vy -= imp * ny;
          b.vx += imp * nx; b.vy += imp * ny;
          if (vn > 160 && S.clackCd <= 0) {
            S.clackCd = 0.05;
            sfxClack(vn);
          }
        }
      }
    }

    function stepPhysics(h) {
      const g = G_DIRS[S.gravDir];
      const drag = Math.exp(-1.25 * h);

      for (const p of S.players) {
        p.flipCd = Math.max(0, p.flipCd - h);
        p.invuln = Math.max(0, p.invuln - h);
        const inp = readDir(p.id);
        let ix = inp.x;
        let iy = inp.y;
        if (ix && iy) { ix *= Math.SQRT1_2; iy *= Math.SQRT1_2; }
        p.vx = (p.vx + (g.gx * GRAV_ACC + ix * STEER_ACC) * h) * drag;
        p.vy = (p.vy + (g.gy * GRAV_ACC + iy * STEER_ACC) * h) * drag;
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > MAX_V) { p.vx *= MAX_V / sp; p.vy *= MAX_V / sp; }
        p.x += p.vx * h;
        p.y += p.vy * h;
        p.rot += (p.vx - p.vy) * h * 0.03;
        collideBlocksAndBounds(p, PR, 0.62);
      }

      // Player-player bounce
      circleBounce(S.players[0], PR, S.players[1], PR, 0.92);

      // Golden orbs
      const orbDrag = Math.exp(-0.55 * h);
      for (const o of S.orbs) {
        o.vx = (o.vx + g.gx * GRAV_ACC * 0.95 * h) * orbDrag;
        o.vy = (o.vy + g.gy * GRAV_ACC * 0.95 * h) * orbDrag;
        const sp = Math.hypot(o.vx, o.vy);
        if (sp > MAX_V * 1.1) { o.vx *= (MAX_V * 1.1) / sp; o.vy *= (MAX_V * 1.1) / sp; }
        o.x += o.vx * h;
        o.y += o.vy * h;
        collideBlocksAndBounds(o, ORB_R, 0.78);

        for (const p of S.players) circleBounce(p, PR, o, ORB_R, 0.88);
      }
      for (let i = 0; i < S.orbs.length; i++) {
        for (let j = i + 1; j < S.orbs.length; j++) {
          circleBounce(S.orbs[i], ORB_R, S.orbs[j], ORB_R, 0.85);
        }
      }

      // Vortex suction & scoring
      for (const v of VORTEX) {
        for (let i = 0; i < S.orbs.length; i++) {
          const o = S.orbs[i];
          const dx = v.x - o.x;
          const dy = v.y - o.y;
          const d = Math.hypot(dx, dy);
          if (d < VORTEX_R * 2.5 && d > 1e-4) {
            const pull = 540 * (1 - d / (VORTEX_R * 2.5));
            o.vx += (dx / d) * pull * h;
            o.vy += (dy / d) * pull * h;
          }
          if (d < VORTEX_R * 0.78) {
            const scIdx = v.owner - 1;
            S.players[scIdx].orbsScored += 1;
            sfxOrbScore();
            S.orbs[i] = spawnOrb(o.slot);
            addScore(scIdx, `P${v.owner} 漩涡收球 +1!`, v.x, v.y);
            if (S.phase !== 'play') return;
          }
        }
      }

      // Spike hazards against players
      for (const p of S.players) {
        if (p.invuln > 0) continue;
        for (const spk of SPIKES) {
          const cx = clamp(p.x, spk.x, spk.x + spk.w);
          const cy = clamp(p.y, spk.y, spk.y + spk.h);
          if (Math.hypot(p.x - cx, p.y - cy) < PR - 2) {
            const rivalIdx = p.id === 1 ? 1 : 0;
            S.players[rivalIdx].spikeKills += 1;
            sfxSpike();
            S.shake = 12;
            S.hitStop = 0.08;
            spawnSparks(p.x, p.y, 26, PAL.ink, 340);
            const hitX = p.x;
            const hitY = p.y;
            p.x = p.homeX;
            p.y = p.homeY;
            p.vx = 0;
            p.vy = 0;
            p.invuln = 1.6;
            addScore(rivalIdx, `钉刺击杀! P${rivalIdx + 1} +1`, hitX, hitY);
            if (S.phase !== 'play') return;
            break;
          }
        }
      }
    }

    function update(dtRaw) {
      const dt = clamp(dtRaw || 1 / 60, 0.001, 0.05);
      S.time += dt;
      if (S.introCardT > 0) S.introCardT = Math.max(0, S.introCardT - dt);
      S.globalLock = Math.max(0, S.globalLock - dt);
      S.flipFlash = Math.max(0, S.flipFlash - dt * 2.6);
      S.shake = Math.max(0, S.shake - dt * 32);
      S.clackCd = Math.max(0, S.clackCd - dt);

      // Smoothly interpolate visual compass angle toward gravity direction
      const targetAng = Math.atan2(G_DIRS[S.gravDir].gy, G_DIRS[S.gravDir].gx);
      let diff = ((targetAng - S.gravVisAngle + Math.PI * 3) % TAU) - Math.PI;
      S.gravVisAngle += diff * clamp(dt * 12, 0, 1);

      for (const sp of S.sparks) {
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.91, dt * 60); sp.vy *= Math.pow(0.91, dt * 60);
        sp.life -= dt;
      }
      S.sparks = S.sparks.filter((p) => p.life > 0);
      for (const r of S.rings) r.life -= dt;
      S.rings = S.rings.filter((r) => r.life > 0);
      for (const co of S.callouts) co.life -= dt;
      S.callouts = S.callouts.filter((co) => co.life > 0);

      if (S.hitStop > 0) {
        S.hitStop -= dt;
        return;
      }
      if (S.phase === 'matchover') {
        S.overGuard = Math.max(0, S.overGuard - dt);
        return;
      }

      // 2 deterministic physics substeps
      stepPhysics(dt * 0.5);
      if (S.phase === 'play') stepPhysics(dt * 0.5);
    }

    // ---- Drawing ----
    function rr(x, y, w, h, r) {
      const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
      c.beginPath();
      c.moveTo(x + rad, y);
      c.arcTo(x + w, y, x + w, y + h, rad);
      c.arcTo(x + w, y + h, x, y + h, rad);
      c.arcTo(x, y + h, x, y, rad);
      c.arcTo(x, y, x + w, y, rad);
      c.closePath();
    }

    function drawHatchedBlock(x, y, w, h) {
      // Woodcut extrusion shadow
      c.fillStyle = 'rgba(26,24,22,0.18)';
      c.fillRect(x + 5, y + 6, w, h);
      c.fillStyle = PAL.paperDark;
      c.fillRect(x, y, w, h);
      // Crosshatch lines
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      c.strokeStyle = 'rgba(26,24,22,0.38)';
      c.lineWidth = 1.2;
      for (let d = -h; d < w + h; d += 8) {
        c.beginPath();
        c.moveTo(x + d, y);
        c.lineTo(x + d - h, y + h);
        c.stroke();
      }
      c.restore();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.strokeRect(x, y, w, h);
      // Escher stair notch detail
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.2;
      c.strokeRect(x + 4, y + 4, w - 8, h - 8);
    }

    function drawSpikes() {
      for (const s of SPIKES) {
        c.fillStyle = PAL.spike;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.5;
        const teeth = Math.max(4, Math.floor((s.dir === 'up' || s.dir === 'down' ? s.w : s.h) / 14));
        c.beginPath();
        if (s.dir === 'down') {
          const tw = s.w / teeth;
          for (let i = 0; i < teeth; i++) {
            c.moveTo(s.x + i * tw, s.y);
            c.lineTo(s.x + (i + 0.5) * tw, s.y + s.h);
            c.lineTo(s.x + (i + 1) * tw, s.y);
          }
        } else if (s.dir === 'up') {
          const tw = s.w / teeth;
          for (let i = 0; i < teeth; i++) {
            c.moveTo(s.x + i * tw, s.y + s.h);
            c.lineTo(s.x + (i + 0.5) * tw, s.y);
            c.lineTo(s.x + (i + 1) * tw, s.y + s.h);
          }
        } else if (s.dir === 'right') {
          const th = s.h / teeth;
          for (let i = 0; i < teeth; i++) {
            c.moveTo(s.x, s.y + i * th);
            c.lineTo(s.x + s.w, s.y + (i + 0.5) * th);
            c.lineTo(s.x, s.y + (i + 1) * th);
          }
        } else {
          const th = s.h / teeth;
          for (let i = 0; i < teeth; i++) {
            c.moveTo(s.x + s.w, s.y + i * th);
            c.lineTo(s.x, s.y + (i + 0.5) * th);
            c.lineTo(s.x + s.w, s.y + (i + 1) * th);
          }
        }
        c.closePath();
        c.fill();
        c.stroke();
      }
    }

    function render() {
      c.fillStyle = '#ddd4c1';
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 73.1) * S.shake, Math.cos(S.time * 89.3) * S.shake * 0.7);
      }

      // Parchment arena background
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, AW, AH);

      // Subtle Escher geometric perspective tile grid
      c.strokeStyle = PAL.hatch;
      c.lineWidth = 1;
      for (let x = 0; x <= AW; x += 50) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, AH); c.stroke();
      }
      for (let y = 0; y <= AH; y += 50) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(AW, y); c.stroke();
      }
      // Woodcut paper grain ticks
      for (const g of paperGrain) {
        c.strokeStyle = `rgba(26,24,22,${g.a})`;
        c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(g.x + g.len, g.y); c.stroke();
      }

      // Animated gravity field chevron lines across floor
      const gVec = G_DIRS[S.gravDir];
      const flow = (S.time * 90) % 70;
      c.save();
      c.strokeStyle = S.flipFlash > 0.05
        ? (S.flipOwner === 1 ? 'rgba(185,28,28,0.22)' : 'rgba(29,78,216,0.22)')
        : 'rgba(217,155,38,0.16)';
      c.lineWidth = 2;
      for (let gx = 80; gx < AW; gx += 140) {
        for (let gy = 80; gy < AH; gy += 120) {
          const ox = gx + gVec.gx * (flow - 35);
          const oy = gy + gVec.gy * (flow - 35);
          c.save();
          c.translate(ox, oy);
          c.rotate(S.gravVisAngle);
          c.beginPath();
          c.moveTo(-8, -7); c.lineTo(4, 0); c.lineTo(-8, 7);
          c.stroke();
          c.restore();
        }
      }
      c.restore();

      // Center Escher Gravity Compass Rose
      const visAng = sm('gravAng', S.gravVisAngle, 0.35, 3.2);
      c.save();
      c.translate(500, 300);
      c.strokeStyle = 'rgba(26,24,22,0.22)';
      c.lineWidth = 2;
      c.beginPath(); c.arc(0, 0, 56, 0, TAU); c.stroke();
      c.beginPath(); c.arc(0, 0, 44, 0, TAU); c.stroke();
      c.rotate(visAng);
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.moveTo(42, 0); c.lineTo(-16, -15); c.lineTo(-6, 0); c.lineTo(-16, 15);
      c.closePath();
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.stroke();
      c.restore();

      // Team scoring vortexes
      for (const v of VORTEX) {
        const col = v.owner === 1 ? PAL.p1 : PAL.p2;
        c.save();
        c.translate(v.x, v.y);
        c.fillStyle = col;
        c.globalAlpha = 0.14;
        c.beginPath(); c.arc(0, 0, VORTEX_R * 1.35, 0, TAU); c.fill();
        c.globalAlpha = 1;
        // Swirling woodcut spiral
        c.rotate(S.time * (v.owner === 1 ? 2.4 : -2.4));
        for (let arm = 0; arm < 3; arm++) {
          c.rotate(TAU / 3);
          c.strokeStyle = col;
          c.lineWidth = 3;
          c.beginPath();
          c.arc(6, 0, VORTEX_R * 0.65, 0, Math.PI * 1.25);
          c.stroke();
        }
        c.restore();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.2;
        c.beginPath(); c.arc(v.x, v.y, VORTEX_R, 0, TAU); c.stroke();
        c.fillStyle = col;
        c.font = `900 12px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${v.owner} 漩涡`, v.x, v.y + VORTEX_R + 13);
      }

      // Labyrinth blocks & spikes
      for (const blk of BLOCKS) drawHatchedBlock(blk.x, blk.y, blk.w, blk.h);
      drawSpikes();

      // Golden orbs
      for (const o of S.orbs) {
        const ox = sm(`orb${o.slot}x`, o.x, 18, 180);
        const oy = sm(`orb${o.slot}y`, o.y, 18, 180);
        c.fillStyle = 'rgba(26,24,22,0.22)';
        c.beginPath(); c.ellipse(ox + 2, oy + 5, ORB_R, ORB_R * 0.78, 0, 0, TAU); c.fill();
        const grad = c.createRadialGradient(ox - 4, oy - 4, 2, ox, oy, ORB_R);
        grad.addColorStop(0, PAL.goldBright);
        grad.addColorStop(0.6, PAL.gold);
        grad.addColorStop(1, PAL.goldDark);
        c.fillStyle = grad;
        c.beginPath(); c.arc(ox, oy, ORB_R, 0, TAU); c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.stroke();
        // Specular glint
        c.fillStyle = PAL.white;
        c.beginPath(); c.arc(ox - 4, oy - 4, 3, 0, TAU); c.fill();
      }

      // Players
      for (const p of S.players) {
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 16, 170);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 16, 170);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        const blink = p.invuln > 0 && Math.floor(S.time * 16) % 2 === 0;
        c.save();
        if (blink) c.globalAlpha = 0.45;
        // Shadow
        c.fillStyle = 'rgba(26,24,22,0.24)';
        c.beginPath(); c.ellipse(px + 2, py + 6, PR, PR * 0.75, 0, 0, TAU); c.fill();
        // Sphere body
        c.fillStyle = col;
        c.beginPath(); c.arc(px, py, PR, 0, TAU); c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.8;
        c.stroke();
        // Engraved rolling meridian lines
        c.save();
        c.translate(px, py);
        c.rotate(p.rot);
        c.strokeStyle = PAL.white;
        c.lineWidth = 1.6;
        c.beginPath(); c.arc(0, 0, PR * 0.55, 0, Math.PI * 1.4); c.stroke();
        c.beginPath(); c.moveTo(-PR * 0.65, 0); c.lineTo(PR * 0.65, 0); c.stroke();
        c.restore();

        // Cooldown readiness ring
        const ready = p.flipCd <= 0 && S.globalLock <= 0;
        const frac = 1 - clamp(p.flipCd / FLIP_CD, 0, 1);
        c.strokeStyle = ready ? PAL.gold : 'rgba(26,24,22,0.35)';
        c.lineWidth = ready ? 3 : 2;
        c.beginPath();
        c.arc(px, py, PR + 6, -Math.PI * 0.5, -Math.PI * 0.5 + frac * TAU);
        c.stroke();

        c.fillStyle = PAL.ink;
        c.font = `900 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(`P${p.id}`, px, py - PR - 8);
        c.restore();
      }

      // Outer woodcut border
      c.strokeStyle = PAL.ink;
      c.lineWidth = 6;
      c.strokeRect(-3, -3, AW + 6, AH + 6);
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.5;
      c.strokeRect(-7, -7, AW + 14, AH + 14);

      // FX
      for (const r of S.rings) {
        const k = 1 - r.life / r.max;
        c.strokeStyle = r.color;
        c.globalAlpha = clamp(1 - k, 0, 1);
        c.lineWidth = r.lw;
        c.beginPath(); c.arc(r.x, r.y, lerp(r.r0, r.r1, k), 0, TAU); c.stroke();
      }
      for (const sp of S.sparks) {
        c.globalAlpha = clamp(sp.life / sp.max, 0, 1);
        c.fillStyle = sp.color;
        c.beginPath(); c.arc(sp.x, sp.y, sp.r, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        const k = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / Math.min(0.35, co.max), 0, 1);
        c.font = `900 ${co.size}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = PAL.paper;
        c.strokeText(co.text, co.x, co.y - k * 24);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y - k * 24);
      }
      c.globalAlpha = 1;
      c.restore();

      // HUD
      const u = L.ui;
      const [p1, p2] = S.players;
      const T = getTargetScore();
      const bw = Math.min(500 * u, W - 24);
      const bh = 42 * u;
      const bx = (W - bw) * 0.5;
      const by = 8;
      c.fillStyle = PAL.white;
      rr(bx, by, bw, bh, 8);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 ${Math.round(16 * u)}px ${FONT}`;
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText(`P1  ${p1.score}`, bx + 18 * u, by + bh * 0.5);
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.fillText(`${p2.score}  P2`, bx + bw - 18 * u, by + bh * 0.5);
      c.textAlign = 'center';
      c.fillStyle = PAL.ink;
      c.font = `800 ${Math.round(13 * u)}px ${SERIF}`;
      c.fillText(`引力方向 ${G_DIRS[S.gravDir].name} · 目标 ${T}分`, W * 0.5, by + bh * 0.5);

      c.fillStyle = PAL.ink;
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = PAL.paper;
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD滚球 + F/空格翻转全局引力  ｜  P2: IJKL/方向键 + O/回车翻转全局引力  ｜  方向+动作定向翻转！', W * 0.5, H - L.bottom * 0.5);

      if (S.introCardT > 0 && S.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(S.introCardT, 0, 1) * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = PAL.ink;
        rr(cx, cy, cw, ch, 10);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('引力翻转迷宫球 · Gravity Flip Labyrinth', W * 0.5, cy + 26 * u);
        c.fillStyle = PAL.paper;
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('双方共享同一重力！按 F/O 翻转重力方向，把金球滚进己方漩涡或把对手甩向钉刺！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(26,24,22,0.74)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = PAL.paper;
        rr(mx, my, mw, mh, 12);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 3;
        c.stroke();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.5;
        rr(mx + 6, my + 6, mw - 12, mh - 12, 8);
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = PAL.inkSoft;
        c.font = `700 ${Math.round(12 * u)}px ${SERIF}`;
        c.fillText('ESCHER LABYRINTH · 终局铭刻', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 称霸迷宫！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.ink;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = PAL.inkSoft;
        c.fillText(`漩涡收球: P1 ${p1.orbsScored}  ｜  P2 ${p2.orbsScored}`, W * 0.5, my + 148 * u);
        c.fillText(`钉刺击杀: P1 ${p1.spikeKills}  ｜  P2 ${p2.spikeKills}  ·  引力翻转: ${p1.flips}/${p2.flips}`, W * 0.5, my + 176 * u);

        const rbw = Math.min(240 * u, mw - 40);
        const rbh = 44 * u;
        const rbx = (W - rbw) * 0.5;
        const rby = my + mh - rbh - 22 * u;
        rematchRect = { x: rbx, y: rby, w: rbw, h: rbh };
        c.fillStyle = S.overGuard <= 0 ? PAL.gold : '#a8a29e';
        rr(rbx, rby, rbw, rbh, 8);
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = `900 ${Math.round(15 * u)}px ${FONT}`;
        c.fillText('再来一局 (F / 空格 / 回车)', W * 0.5, rby + rbh * 0.5);
      }
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    const TRACK = new Set([
      'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'NumpadEnter',
      'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyO',
    ]);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code) && e.preventDefault) e.preventDefault();
      if (TRACK.has(e.code)) held.add(e.code);
      if (e.repeat) return;
      if (S.introCardT > 0.3) S.introCardT = 0.3;
      if (S.phase === 'matchover') {
        if (S.overGuard <= 0 && (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO')) {
          resetMatch();
        }
        return;
      }
      if (e.code === 'KeyF' || e.code === 'Space') triggerFlip(S.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') triggerFlip(S.players[1]);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (S.introCardT > 0.3) S.introCardT = 0.3;
      if (S.phase !== 'matchover' || S.overGuard > 0) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (px >= rematchRect.x && px <= rematchRect.x + rematchRect.w && py >= rematchRect.y && py <= rematchRect.y + rematchRect.h) {
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize() || {};
      W = sz.w || W;
      H = sz.h || H;
      layout();
    });

    layout();
    resetMatch();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => {
      held.clear();
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
