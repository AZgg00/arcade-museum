// p095 - 弹性橡皮筋弹弓战 (Rubberband Tether Wars)
// Visual Style: Corkboard & colored pushpins sketch
// Palette: ['#c89b6e', '#ef4444', '#2563eb', '#fef3c7']
// Mechanics: Hold F/O to hook an elastic rubberband onto the nearest pushpin peg and stretch
// it taut across the corkboard; release to SNAP the band violently, whipping bottle-cap pucks
// and your rival straight across the pegboard into scoring goal pockets!

export default {
  id: 'p095',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      frame: '#5c3d24',
      cork: '#c79764',
      corkLite: '#d4a977',
      corkDark: '#a57543',
      ink: '#292018',
      sketch: 'rgba(41,32,24,0.22)',
      tape: '#f3e5b8',
      p1: '#dc2626',
      p1Band: '#ef4444',
      p2: '#1d4ed8',
      p2Band: '#3b82f6',
      gold: '#f59e0b',
      goldBright: '#fde047',
      puck: '#475569',
      white: '#fffdf7',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

    const AW = 1000;
    const AH = 600;
    const PR = 19;
    const PUCK_R = 16;
    const PEG_R = 11;
    const GOAL_Y0 = 195;
    const GOAL_Y1 = 405;
    const HOOK_RANGE = 230;
    const MAX_STRETCH = 310;
    const DEFAULT_TARGET = 5;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 15, reset = 180) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

    // Symmetrical corkboard pushpins
    const PEGS = [
      { x: 220, y: 150, col: '#f59e0b' },
      { x: 220, y: 300, col: '#dc2626' },
      { x: 220, y: 450, col: '#f59e0b' },
      { x: 380, y: 210, col: '#10b981' },
      { x: 380, y: 390, col: '#10b981' },
      { x: 500, y: 120, col: '#f8fafc' },
      { x: 500, y: 300, col: '#facc15' },
      { x: 500, y: 480, col: '#f8fafc' },
      { x: 620, y: 210, col: '#10b981' },
      { x: 620, y: 390, col: '#10b981' },
      { x: 780, y: 150, col: '#f59e0b' },
      { x: 780, y: 300, col: '#2563eb' },
      { x: 780, y: 450, col: '#f59e0b' },
    ];

    const decoRng = createSeededRng(95005);
    const corkSpecks = Array.from({ length: 240 }, () => ({
      x: decoRng() * AW,
      y: decoRng() * AH,
      r: 0.8 + decoRng() * 2.2,
      dark: decoRng() > 0.45,
      a: 0.08 + decoRng() * 0.14,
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

    function sfxHook() {
      tone(320, 0.06, 'triangle', 0.12, 460);
    }
    function sfxSnap(tension) {
      const f = 140 + tension * 260;
      tone(f, 0.2, 'sawtooth', 0.16, f * 0.38);
      tone(f * 2.1, 0.12, 'triangle', 0.12, f * 0.9);
      noise(0.08, 0.14, 900, 4800);
    }
    function sfxClack(spd) {
      tone(520 + Math.min(300, spd * 0.3), 0.04, 'triangle', clamp(spd / 2500, 0.04, 0.12), 280);
    }
    function sfxGoal(gold) {
      const notes = gold ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
      notes.forEach((f, i) => ctx.setTimeout(() => tone(f, 0.18, 'triangle', 0.14), i * 65));
    }
    function sfxVictory() {
      [392, 523, 659, 784, 1047].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.28, 'triangle', 0.15), i * 90));
    }

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function readMove(id) {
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
      if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    }

    function isActHeld(id) {
      return id === 1
        ? (held.has('KeyF') || held.has('Space'))
        : (held.has('Enter') || held.has('NumpadEnter') || held.has('KeyO'));
    }

    function makePlayer(id, x, y) {
      return {
        id, x, y, homeX: x, homeY: y,
        vx: 0, vy: 0,
        score: 0,
        pegIdx: -1,
        holdT: 0,
        acting: false,
        snapCd: 0,
        snaps: 0,
        puckGoals: 0,
        koGoals: 0,
      };
    }

    function makePuck(slot, x, y, gold = false) {
      return { slot, x, y, vx: 0, vy: 0, gold, spin: 0 };
    }

    function spawnPucks() {
      S.pucks = [
        makePuck(0, 500, 210, false),
        makePuck(1, 500, 300, true),
        makePuck(2, 500, 390, false),
      ];
    }

    function resetMatch() {
      held.clear();
      S = {
        time: 0,
        phase: 'play',
        shake: 0,
        hitStop: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.8,
        clackCd: 0,
        players: [makePlayer(1, 130, 300), makePlayer(2, 870, 300)],
        pucks: [],
        twangs: [], // vibrating snapped band visual { x1, y1, x2, y2, col, life, max, amp }
        sparks: [],
        callouts: [],
      };
      spawnPucks();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const [p1, p2] = S.players;
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 按住挂钉拉弦 · 松手猛弹 (先得${getTargetScore()}分)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 22) {
      S.callouts.push({ text, x: clamp(x, 85, AW - 85), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 260) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.22 + Math.random() * 0.28, max: 0.5, color, r: 2 + Math.random() * 3 });
      }
      if (S.sparks.length > 240) S.sparks.splice(0, S.sparks.length - 240);
    }

    function distPointToSeg(px, py, x1, y1, x2, y2) {
      const vx = x2 - x1;
      const vy = y2 - y1;
      const l2 = vx * vx + vy * vy;
      if (l2 < 1e-4) return Math.hypot(px - x1, py - y1);
      const t = clamp(((px - x1) * vx + (py - y1) * vy) / l2, 0, 1);
      return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
    }

    function findNearestPeg(x, y) {
      let best = -1;
      let bestD = HOOK_RANGE;
      for (let i = 0; i < PEGS.length; i++) {
        const d = Math.hypot(PEGS[i].x - x, PEGS[i].y - y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return best;
    }

    function releaseBand(p) {
      const peg = p.pegIdx >= 0 ? PEGS[p.pegIdx] : null;
      p.pegIdx = -1;
      p.acting = false;
      if (!peg) return;

      const dx = peg.x - p.x;
      const dy = peg.y - p.y;
      const dist = Math.hypot(dx, dy);
      const tension = clamp((dist - 22) / (MAX_STRETCH - 22), 0.15, 1);
      const dirX = dist > 1e-4 ? dx / dist : (p.id === 1 ? 1 : -1);
      const dirY = dist > 1e-4 ? dy / dist : 0;
      const col = p.id === 1 ? PAL.p1Band : PAL.p2Band;

      // Launch player slingshot-style toward/past the peg!
      const launchSpd = 380 + tension * 560;
      p.vx += dirX * launchSpd;
      p.vy += dirY * launchSpd;
      p.snapCd = 0.24;
      p.snaps += 1;

      // Violent rubberband whip sweeps every puck & rival crossing the taut line!
      const whipImp = 460 + tension * 680;
      for (const pk of S.pucks) {
        const dSeg = distPointToSeg(pk.x, pk.y, p.x, p.y, peg.x, peg.y);
        if (dSeg < PUCK_R + 34) {
          pk.vx += dirX * whipImp;
          pk.vy += dirY * whipImp;
          spawnSparks(pk.x, pk.y, 12, pk.gold ? PAL.goldBright : col, 260);
        }
      }
      const rival = S.players[p.id === 1 ? 1 : 0];
      const dRival = distPointToSeg(rival.x, rival.y, p.x, p.y, peg.x, peg.y);
      if (dRival < PR + 34) {
        rival.vx += dirX * whipImp * 0.92;
        rival.vy += dirY * whipImp * 0.92;
        S.shake = Math.max(S.shake, 9);
        spawnSparks(rival.x, rival.y, 16, col, 280);
        addCallout('皮筋抽飞!', rival.x, rival.y - 32, col, 0.85, 22);
      }

      S.twangs.push({ x1: p.x, y1: p.y, x2: peg.x, y2: peg.y, col, life: 0.34, max: 0.34, amp: 12 + tension * 22 });
      S.shake = Math.max(S.shake, 4 + tension * 6);
      sfxSnap(tension);
      spawnSparks(peg.x, peg.y, 10, col, 200);
      if (tension > 0.72) addCallout('满弦弹射!', (p.x + peg.x) * 0.5, (p.y + peg.y) * 0.5 - 24, col, 0.75, 20);
    }

    function scoreGoal(winnerId, pts, reason, gx, gy, gold = false) {
      const w = S.players[winnerId - 1];
      w.score += pts;
      const col = winnerId === 1 ? PAL.p1 : PAL.p2;
      sfxGoal(gold);
      S.shake = 12;
      S.hitStop = 0.08;
      spawnSparks(gx, gy, 32, gold ? PAL.goldBright : col, 360);
      addCallout(reason, gx + (gx < 500 ? 75 : -75), gy - 20, gold ? PAL.goldBright : col, 1.15, 26);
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

    function circleBounce(a, ra, b, rb, e = 0.88) {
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
          const j = (1 + e) * vn * 0.5;
          a.vx -= j * nx; a.vy -= j * ny;
          b.vx += j * nx; b.vy += j * ny;
          if (vn > 150 && S.clackCd <= 0) {
            S.clackCd = 0.05;
            sfxClack(vn);
          }
        }
      }
    }

    function collidePegs(ent, r, e = 0.82) {
      for (const peg of PEGS) {
        const dx = ent.x - peg.x;
        const dy = ent.y - peg.y;
        const d = Math.hypot(dx, dy);
        const minD = r + PEG_R;
        if (d < minD && d > 1e-4) {
          const nx = dx / d;
          const ny = dy / d;
          ent.x = peg.x + nx * minD;
          ent.y = peg.y + ny * minD;
          const vn = ent.vx * nx + ent.vy * ny;
          if (vn < 0) {
            ent.vx -= (1 + e) * vn * nx;
            ent.vy -= (1 + e) * vn * ny;
            if (-vn > 160 && S.clackCd <= 0) {
              S.clackCd = 0.05;
              sfxClack(-vn);
            }
          }
        }
      }
    }

    function stepPhysics(h) {
      const pDrag = Math.exp(-3.1 * h);
      for (const p of S.players) {
        p.snapCd = Math.max(0, p.snapCd - h);
        const mv = readMove(p.id);
        const actDown = isActHeld(p.id);

        if (actDown && !p.acting && p.snapCd <= 0) {
          const idx = findNearestPeg(p.x, p.y);
          if (idx >= 0) {
            p.pegIdx = idx;
            p.acting = true;
            p.holdT = 0;
            sfxHook();
          }
        } else if (actDown && p.acting) {
          p.holdT += h;
        } else if (!actDown && p.acting) {
          releaseBand(p);
        }

        const acc = p.pegIdx >= 0 ? 1320 : 1220;
        p.vx = (p.vx + mv.x * acc * h) * pDrag;
        p.vy = (p.vy + mv.y * acc * h) * pDrag;

        // Subtle rubberband tension pull-back while stretching!
        if (p.pegIdx >= 0) {
          const peg = PEGS[p.pegIdx];
          const dx = peg.x - p.x;
          const dy = peg.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d > MAX_STRETCH) {
            p.x = peg.x - (dx / d) * MAX_STRETCH;
            p.y = peg.y - (dy / d) * MAX_STRETCH;
          }
          if (d > 40) {
            p.vx += (dx / d) * (d * 1.15) * h;
            p.vy += (dy / d) * (d * 1.15) * h;
          }
        }

        p.x += p.vx * h;
        p.y += p.vy * h;

        // Check goal-pocket KO slam for players!
        const inGoalY = p.y > GOAL_Y0 + PR && p.y < GOAL_Y1 - PR;
        if (p.x < PR && inGoalY && Math.hypot(p.vx, p.vy) > 420 && p.id === 1) {
          S.players[1].koGoals += 1;
          const gy = p.y;
          p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.pegIdx = -1; p.acting = false;
          scoreGoal(2, 1, '扣杀进袋! P2 +1', 20, gy, false);
          if (S.phase !== 'play') return;
        } else if (p.x > AW - PR && inGoalY && Math.hypot(p.vx, p.vy) > 420 && p.id === 2) {
          S.players[0].koGoals += 1;
          const gy = p.y;
          p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.pegIdx = -1; p.acting = false;
          scoreGoal(1, 1, '扣杀进袋! P1 +1', AW - 20, gy, false);
          if (S.phase !== 'play') return;
        }

        if (p.x < PR) { p.x = PR; p.vx = Math.abs(p.vx) * 0.7; }
        else if (p.x > AW - PR) { p.x = AW - PR; p.vx = -Math.abs(p.vx) * 0.7; }
        if (p.y < PR) { p.y = PR; p.vy = Math.abs(p.vy) * 0.7; }
        else if (p.y > AH - PR) { p.y = AH - PR; p.vy = -Math.abs(p.vy) * 0.7; }
        collidePegs(p, PR, 0.7);
      }

      circleBounce(S.players[0], PR, S.players[1], PR, 0.92);

      // Pucks
      const pkDrag = Math.exp(-0.92 * h);
      for (let i = 0; i < S.pucks.length; i++) {
        const pk = S.pucks[i];
        pk.vx *= pkDrag;
        pk.vy *= pkDrag;
        const sp = Math.hypot(pk.vx, pk.vy);
        if (sp > 1150) { pk.vx *= 1150 / sp; pk.vy *= 1150 / sp; }
        pk.x += pk.vx * h;
        pk.y += pk.vy * h;
        pk.spin += sp * h * 0.015;

        // Score pockets on Left (P2 scores) & Right (P1 scores)
        const inGoalY = pk.y > GOAL_Y0 && pk.y < GOAL_Y1;
        if (pk.x < 6 && inGoalY) {
          const pts = pk.gold ? 2 : 1;
          S.players[1].puckGoals += 1;
          const gy = pk.y;
          const isGold = pk.gold;
          S.pucks[i] = makePuck(pk.slot, 500, 180 + pk.slot * 120, isGold);
          scoreGoal(2, pts, isGold ? '金盖入袋 +2!' : 'P2 进袋 +1!', 18, gy, isGold);
          if (S.phase !== 'play') return;
          continue;
        }
        if (pk.x > AW - 6 && inGoalY) {
          const pts = pk.gold ? 2 : 1;
          S.players[0].puckGoals += 1;
          const gy = pk.y;
          const isGold = pk.gold;
          S.pucks[i] = makePuck(pk.slot, 500, 180 + pk.slot * 120, isGold);
          scoreGoal(1, pts, isGold ? '金盖入袋 +2!' : 'P1 进袋 +1!', AW - 18, gy, isGold);
          if (S.phase !== 'play') return;
          continue;
        }

        if (pk.x < PUCK_R && !inGoalY) { pk.x = PUCK_R; pk.vx = Math.abs(pk.vx) * 0.85; }
        else if (pk.x > AW - PUCK_R && !inGoalY) { pk.x = AW - PUCK_R; pk.vx = -Math.abs(pk.vx) * 0.85; }
        if (pk.y < PUCK_R) { pk.y = PUCK_R; pk.vy = Math.abs(pk.vy) * 0.85; }
        else if (pk.y > AH - PUCK_R) { pk.y = AH - PUCK_R; pk.vy = -Math.abs(pk.vy) * 0.85; }
        collidePegs(pk, PUCK_R, 0.88);

        for (const p of S.players) circleBounce(p, PR, pk, PUCK_R, 0.9);
      }
      for (let i = 0; i < S.pucks.length; i++) {
        for (let j = i + 1; j < S.pucks.length; j++) {
          circleBounce(S.pucks[i], PUCK_R, S.pucks[j], PUCK_R, 0.9);
        }
      }
    }

    function update(dtRaw) {
      const dt = clamp(dtRaw || 1 / 60, 0.001, 0.05);
      S.time += dt;
      if (S.introCardT > 0) S.introCardT = Math.max(0, S.introCardT - dt);
      S.shake = Math.max(0, S.shake - dt * 32);
      S.clackCd = Math.max(0, S.clackCd - dt);

      for (const tw of S.twangs) tw.life -= dt;
      S.twangs = S.twangs.filter((tw) => tw.life > 0);
      for (const sp of S.sparks) {
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.9, dt * 60); sp.vy *= Math.pow(0.9, dt * 60);
        sp.life -= dt;
      }
      S.sparks = S.sparks.filter((p) => p.life > 0);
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

      stepPhysics(dt * 0.5);
      if (S.phase === 'play') stepPhysics(dt * 0.5);
    }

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

    function render() {
      c.fillStyle = PAL.frame;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 81.2) * S.shake, Math.cos(S.time * 93.7) * S.shake * 0.7);
      }

      // Natural corkboard surface
      c.fillStyle = PAL.cork;
      c.fillRect(0, 0, AW, AH);
      for (const sp of corkSpecks) {
        c.fillStyle = sp.dark ? `rgba(74,45,18,${sp.a})` : `rgba(255,244,224,${sp.a})`;
        c.beginPath(); c.arc(sp.x, sp.y, sp.r, 0, TAU); c.fill();
      }

      // Sketchbook arena markings
      c.strokeStyle = PAL.sketch;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(500, 12); c.lineTo(500, AH - 12);
      c.stroke();
      c.beginPath(); c.arc(500, 300, 88, 0, TAU); c.stroke();

      // Goal pockets with masking tape strips
      for (const side of [0, 1]) {
        const gx = side === 0 ? 0 : AW - 16;
        const col = side === 0 ? PAL.p1 : PAL.p2;
        c.fillStyle = col;
        c.globalAlpha = 0.2;
        c.fillRect(side === 0 ? 0 : AW - 42, GOAL_Y0, 42, GOAL_Y1 - GOAL_Y0);
        c.globalAlpha = 1;
        c.fillStyle = PAL.ink;
        c.fillRect(gx, GOAL_Y0, 16, GOAL_Y1 - GOAL_Y0);
        // Masking tape corners
        c.fillStyle = PAL.tape;
        c.fillRect(side === 0 ? -4 : AW - 24, GOAL_Y0 - 14, 28, 14);
        c.fillRect(side === 0 ? -4 : AW - 24, GOAL_Y1, 28, 14);
        c.fillStyle = col;
        c.font = `900 12px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(side === 0 ? 'P1 守门' : 'P2 守门', side === 0 ? 36 : AW - 36, GOAL_Y0 - 24);
      }

      // Outer wooden corkboard frame border
      c.strokeStyle = PAL.frame;
      c.lineWidth = 10;
      c.strokeRect(-5, -5, AW + 10, AH + 10);

      // Vibrating snapped rubberband twangs
      for (const tw of S.twangs) {
        const k = tw.life / tw.max;
        const mx = (tw.x1 + tw.x2) * 0.5;
        const my = (tw.y1 + tw.y2) * 0.5;
        const dx = tw.x2 - tw.x1;
        const dy = tw.y2 - tw.y1;
        const d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d;
        const ny = dx / d;
        const vib = Math.sin(k * 36) * tw.amp * k;
        c.save();
        c.globalAlpha = k;
        c.strokeStyle = tw.col;
        c.lineWidth = 5 * k + 1.5;
        c.beginPath();
        c.moveTo(tw.x1, tw.y1);
        c.quadraticCurveTo(mx + nx * vib, my + ny * vib, tw.x2, tw.y2);
        c.stroke();
        c.restore();
      }

      // Active stretched rubberbands
      for (const p of S.players) {
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 16, 170);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 16, 170);
        if (p.pegIdx >= 0) {
          const peg = PEGS[p.pegIdx];
          const col = p.id === 1 ? PAL.p1Band : PAL.p2Band;
          const dist = Math.hypot(peg.x - px, peg.y - py);
          const tens = clamp((dist - 22) / (MAX_STRETCH - 22), 0, 1);
          const perpX = -(peg.y - py) / (dist || 1);
          const perpY = (peg.x - px) / (dist || 1);
          // Twin parallel rubberband strands!
          c.strokeStyle = col;
          c.lineWidth = lerp(6.5, 3.2, tens);
          c.lineCap = 'round';
          for (const side of [-1, 1]) {
            c.beginPath();
            c.moveTo(px + perpX * side * 7, py + perpY * side * 7);
            c.lineTo(peg.x + perpX * side * 7, peg.y + perpY * side * 7);
            c.stroke();
          }
          // Launch direction preview arrow from peg
          c.save();
          c.strokeStyle = PAL.white;
          c.globalAlpha = 0.45 + tens * 0.45;
          c.lineWidth = 2.5;
          if (c.setLineDash) c.setLineDash([6, 6]);
          c.beginPath();
          c.moveTo(px, py);
          c.lineTo(peg.x + (peg.x - px) * 0.45, peg.y + (peg.y - py) * 0.45);
          c.stroke();
          c.restore();
        }
      }

      // Pushpin pegs
      for (const peg of PEGS) {
        c.fillStyle = 'rgba(41,32,24,0.34)';
        c.beginPath(); c.arc(peg.x + 3, peg.y + 4, PEG_R, 0, TAU); c.fill();
        c.fillStyle = peg.col;
        c.beginPath(); c.arc(peg.x, peg.y, PEG_R, 0, TAU); c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.white;
        c.beginPath(); c.arc(peg.x - 3, peg.y - 3, 3, 0, TAU); c.fill();
      }

      // Bottle-cap pucks
      for (const pk of S.pucks) {
        const px = sm(`pk${pk.slot}x`, pk.x, 20, 200);
        const py = sm(`pk${pk.slot}y`, pk.y, 20, 200);
        c.fillStyle = 'rgba(41,32,24,0.28)';
        c.beginPath(); c.arc(px + 3, py + 4, PUCK_R, 0, TAU); c.fill();
        c.save();
        c.translate(px, py);
        c.rotate(pk.spin);
        c.fillStyle = pk.gold ? PAL.gold : PAL.puck;
        c.beginPath(); c.arc(0, 0, PUCK_R, 0, TAU); c.fill();
        c.strokeStyle = pk.gold ? PAL.goldBright : '#cbd5e1';
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = pk.gold ? PAL.white : '#94a3b8';
        c.font = `900 13px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(pk.gold ? '★' : '●', 0, 0);
        c.restore();
      }

      // Players
      for (const p of S.players) {
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 16, 170);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 16, 170);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        // Highlight nearest hookable peg gently when untethered
        if (p.pegIdx < 0) {
          const nIdx = findNearestPeg(p.x, p.y);
          if (nIdx >= 0) {
            const np = PEGS[nIdx];
            c.strokeStyle = col;
            c.globalAlpha = 0.35;
            c.lineWidth = 2;
            c.beginPath(); c.arc(np.x, np.y, PEG_R + 6, 0, TAU); c.stroke();
            c.globalAlpha = 1;
          }
        }
        c.fillStyle = 'rgba(41,32,24,0.32)';
        c.beginPath(); c.arc(px + 3, py + 5, PR, 0, TAU); c.fill();
        c.fillStyle = col;
        c.beginPath(); c.arc(px, py, PR, 0, TAU); c.fill();
        c.strokeStyle = PAL.white;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = `900 12px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${p.id}`, px, py);
      }

      // Sparks & callouts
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
        c.strokeStyle = PAL.white;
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
      const bw = Math.min(480 * u, W - 24);
      const bh = 42 * u;
      const bx = (W - bw) * 0.5;
      const by = 8;
      c.fillStyle = PAL.white;
      rr(bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = PAL.frame;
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
      c.font = `800 ${Math.round(13 * u)}px ${FONT}`;
      c.fillText(`软木弹弓台 · 目标 ${T}分`, W * 0.5, by + bh * 0.5);

      c.fillStyle = '#3b2615';
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = '#fef3c7';
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD移动 · 按住F/空格挂钉拉满橡皮筋 · 松手抽射  ｜  P2: IJKL/方向键 · 按住O/回车挂钉拉弦 · 松手抽射！', W * 0.5, H - L.bottom * 0.5);

      if (S.introCardT > 0 && S.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(S.introCardT, 0, 1) * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = 'rgba(41,32,24,0.93)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('弹性橡皮筋弹弓战 · Rubberband Tether Wars', W * 0.5, cy + 26 * u);
        c.fillStyle = PAL.white;
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('按住 F/O 钩住附近图钉拉紧皮筋，松手剧烈回弹抽飞瓶盖与对手进对方球门！金瓶盖值2分！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(41,32,24,0.75)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = PAL.white;
        rr(mx, my, mw, mh, 14);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = winCol;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = PAL.frame;
        c.font = `700 ${Math.round(12 * u)}px ${MONO}`;
        c.fillText('PEGBOARD FINALE · 软木弹弓赛终局', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 弹弓之王！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.ink;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = '#57534e';
        c.fillText(`瓶盖进球: P1 ${p1.puckGoals}  ｜  P2 ${p2.puckGoals}`, W * 0.5, my + 148 * u);
        c.fillText(`皮筋弹射次数: P1 ${p1.snaps}  ｜  P2 ${p2.snaps}  ·  扣杀进袋: ${p1.koGoals}/${p2.koGoals}`, W * 0.5, my + 176 * u);

        const rbw = Math.min(240 * u, mw - 40);
        const rbh = 44 * u;
        const rbx = (W - rbw) * 0.5;
        const rby = my + mh - rbh - 22 * u;
        rematchRect = { x: rbx, y: rby, w: rbw, h: rbh };
        c.fillStyle = S.overGuard <= 0 ? winCol : '#94a3b8';
        rr(rbx, rby, rbw, rbh, 10);
        c.fill();
        c.fillStyle = PAL.white;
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
      if (S.phase === 'matchover' && S.overGuard <= 0) {
        if (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') {
          resetMatch();
        }
      }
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
