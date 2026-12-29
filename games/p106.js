// p106 - 电磁风暴·盲盒工兵 (EMP Minefield Sapper)
// Visual Style: 军用等高线沙盘 (Military Contour-Map Sandtable: olive topo contours, amber stencil, cyan EMP arcs)
// Palette: ['#1e271d', '#485f42', '#e5a93c', '#38bdf8', '#ef4444', '#facc15']

export default {
  id: 'p106',
  mount(container, ctx) {
    const { clamp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const MAP = { x: 96, y: 98, w: 1088, h: 562 };
    const DEFAULT_TARGET = 8;
    const ROVER_SPD = 215;
    const EMP_RANGE = 315;
    const EMP_HALF_ARC = 0.64;
    const DISARM_RANGE = 155;

    const PAL = {
      bg: '#131912',
      sand: '#1e271d',
      sandLight: '#283526',
      contour: 'rgba(130, 165, 118, 0.22)',
      grid: 'rgba(130, 165, 118, 0.11)',
      amber: '#e5a93c',
      amberBright: '#fcd34d',
      cyan: '#38bdf8',
      red: '#ef4444',
      gold: '#facc15',
      p1: '#f97316',
      p2: '#38bdf8',
      cream: '#ecfdf5',
      bunker: '#374151',
    };

    const HILLS = [
      { x: 380, y: 270, rx: 115, ry: 72 },
      { x: 900, y: 495, rx: 120, ry: 76 },
      { x: 860, y: 235, rx: 95, ry: 60 },
      { x: 405, y: 515, rx: 100, ry: 64 },
    ];

    const BUNKERS = [
      { x: 616, y: 235, w: 48, h: 90 },
      { x: 616, y: 435, w: 48, h: 90 },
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

    function sfxEmp() {
      ctx.audio.playTone(980, 0.22, 'sine', 0.2, 260);
      ctx.audio.playNoise(0.16, 0.16, 1800, 6800);
    }
    function sfxPlant() {
      ctx.audio.playTone(320, 0.09, 'triangle', 0.18, 190);
      ctx.audio.playNoise(0.06, 0.12, 400, 1800);
    }
    function sfxBlast() {
      ctx.audio.playNoise(0.32, 0.42, 60, 1100);
      ctx.audio.playTone(110, 0.28, 'sawtooth', 0.28, 38);
    }
    function sfxGold() {
      ctx.audio.playTone(659, 0.09, 'triangle', 0.2, 987);
      ctx.setTimeout(() => ctx.audio.playTone(1318, 0.15, 'sine', 0.2), 70);
    }
    function sfxDisarm() {
      ctx.audio.playTone(523, 0.08, 'square', 0.14, 880);
      ctx.setTimeout(() => ctx.audio.playTone(1046, 0.12, 'triangle', 0.16), 60);
    }

    let state = null;

    function addCallout(text, x, y, color, dur = 1.2) {
      state.callouts.push({ text, x, y, color, life: dur, max: dur });
      if (state.callouts.length > 10) state.callouts.shift();
    }

    function spawnSparks(x, y, color, count = 16, spd = 180) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.3 + Math.random() * 0.85);
        state.sparks.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2 + Math.random() * 4, color, life: 0.35 + Math.random() * 0.4, max: 0.75,
        });
      }
    }

    function randomOpenPos(pad = 72) {
      for (let t = 0; t < 40; t++) {
        const x = MAP.x + pad + Math.random() * (MAP.w - pad * 2);
        const y = MAP.y + pad + Math.random() * (MAP.h - pad * 2);
        let blocked = false;
        for (const b of BUNKERS) {
          if (x > b.x - 36 && x < b.x + b.w + 36 && y > b.y - 36 && y < b.y + b.h + 36) {
            blocked = true; break;
          }
        }
        if (!blocked) return { x, y };
      }
      return { x: 640, y: 380 };
    }

    function spawnCrate() {
      const pos = randomOpenPos(90);
      state.crates.push({
        id: ++state.seq,
        x: pos.x,
        y: pos.y,
        dropZ: 1.0, // parachute drop animation 1 -> 0
        capBy: 0,
        capProg: 0,
      });
    }

    function makeRover(id, x, y, ang, color) {
      return {
        id, x, y, vx: 0, vy: 0, ang, color,
        score: 0,
        empCd: 0,
        plantCd: 0,
        stunT: 0,
        slowT: 0,
        holdT: 0,
        wasHeld: false,
        tracks: 0,
        minesHit: 0,
        disarms: 0,
        cratesGot: 0,
      };
    }

    function resetMatch() {
      held.clear();
      state = {
        seq: 0,
        phase: 'play',
        time: 0,
        winner: 0,
        matchOverT: 0,
        shake: 0,
        p1: makeRover(1, 220, 380, 0, PAL.p1),
        p2: makeRover(2, 1060, 380, Math.PI, PAL.p2),
        mines: [], // { id, owner, x, y, isDecoy, armT, revealT, revealClose }
        crates: [],
        empWaves: [],
        sparks: [],
        callouts: [],
        crateTimer: 1.5,
      };
      for (let i = 0; i < 3; i++) spawnCrate();
      lastHud = '';
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      const txt = `P1 ${state.p1.score} : ${state.p2.score} P2 · 黄金箱+1 / 伏击+1 / 排雷+1 (先得${getTargetScore()}分)`;
      if (txt !== lastHud) {
        lastHud = txt;
        ctx.setHudInfo(txt);
      }
    }

    function addScore(p, pts) {
      if (state.phase !== 'play') return;
      p.score += pts;
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
      if (p.score >= getTargetScore()) {
        state.phase = 'matchover';
        state.winner = p.id;
        state.matchOverT = 0;
        ctx.audio.sfx('win', 'default');
        ctx.reportState('won');
      }
    }

    function angleDiff(a, b) {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    function fireEmpCone(p) {
      if (p.empCd > 0 || p.stunT > 0) return;
      p.empCd = 1.25;
      sfxEmp();
      state.empWaves.push({
        x: p.x, y: p.y, ang: p.ang, r: EMP_RANGE, arc: EMP_HALF_ARC,
        color: p.color, life: 0.42, max: 0.42,
      });

      const rival = p.id === 1 ? state.p2 : state.p1;
      // Reveal & disarm enemy mines in cone!
      for (let i = state.mines.length - 1; i >= 0; i--) {
        const m = state.mines[i];
        if (m.owner === p.id) continue;
        const d = dist(p.x, p.y, m.x, m.y);
        const da = Math.abs(angleDiff(Math.atan2(m.y - p.y, m.x - p.x), p.ang));
        if (d <= EMP_RANGE && da <= EMP_HALF_ARC) {
          if (!m.isDecoy && d <= DISARM_RANGE) {
            // Short-circuit & disarm!
            state.mines.splice(i, 1);
            p.disarms += 1;
            sfxDisarm();
            spawnSparks(m.x, m.y, PAL.cyan, 16, 150);
            addCallout('EMP排雷 +1!', m.x, m.y - 22, PAL.cyan, 1.1);
            addScore(p, 1);
          } else {
            m.revealT = 2.6;
            m.revealClose = d <= DISARM_RANGE + 15;
            spawnSparks(m.x, m.y, PAL.amberBright, 6, 80);
          }
        }
      }

      // Close-range EMP shock slows rival slightly
      const dr = dist(p.x, p.y, rival.x, rival.y);
      const dra = Math.abs(angleDiff(Math.atan2(rival.y - p.y, rival.x - p.x), p.ang));
      if (dr <= 145 && dra <= EMP_HALF_ARC) {
        rival.slowT = 0.85;
        spawnSparks(rival.x, rival.y, PAL.cyan, 12, 130);
        addCallout('电磁减速!', rival.x, rival.y - 26, PAL.cyan, 0.85);
      }
    }

    function plantMineAndDecoy(p) {
      if (p.plantCd > 0 || p.stunT > 0) return;
      p.plantCd = 1.75;
      sfxPlant();

      // Cap 4 real mines & 4 decoys per player
      const ownReal = state.mines.filter((m) => m.owner === p.id && !m.isDecoy);
      if (ownReal.length >= 4) {
        const idx = state.mines.indexOf(ownReal[0]);
        if (idx >= 0) state.mines.splice(idx, 1);
      }
      const ownDecoy = state.mines.filter((m) => m.owner === p.id && m.isDecoy);
      if (ownDecoy.length >= 4) {
        const idx = state.mines.indexOf(ownDecoy[0]);
        if (idx >= 0) state.mines.splice(idx, 1);
      }

      const bx = clamp(p.x - Math.cos(p.ang) * 28, MAP.x + 28, MAP.x + MAP.w - 28);
      const by = clamp(p.y - Math.sin(p.ang) * 28, MAP.y + 28, MAP.y + MAP.h - 28);
      state.mines.push({
        id: ++state.seq, owner: p.id, x: bx, y: by,
        isDecoy: false, armT: 0.7, revealT: 0, revealClose: false,
      });

      // Automatically deploy a companion Fake Decoy Beacon nearby for psychological deception!
      const decAng = p.ang + (Math.random() < 0.5 ? 1.55 : -1.55);
      const dx = clamp(p.x + Math.cos(decAng) * 66, MAP.x + 28, MAP.x + MAP.w - 28);
      const dy = clamp(p.y + Math.sin(decAng) * 66, MAP.y + 28, MAP.y + MAP.h - 28);
      state.mines.push({
        id: ++state.seq, owner: p.id, x: dx, y: dy,
        isDecoy: true, armT: 0.5, revealT: 0, revealClose: false,
      });

      spawnSparks(bx, by, p.color, 8, 90);
      addCallout('埋雷 + 诱饵!', p.x, p.y - 28, p.color, 0.9);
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

    function collideRover(p) {
      const r = 19;
      p.x = clamp(p.x, MAP.x + r, MAP.x + MAP.w - r);
      p.y = clamp(p.y, MAP.y + r, MAP.y + MAP.h - r);
      for (const b of BUNKERS) {
        const cx = clamp(p.x, b.x, b.x + b.w);
        const cy = clamp(p.y, b.y, b.y + b.h);
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.hypot(dx, dy);
        if (d < r && d > 0.001) {
          p.x = cx + (dx / d) * r;
          p.y = cy + (dy / d) * r;
        }
      }
    }

    function updateRover(p, dt) {
      if (p.empCd > 0) p.empCd = Math.max(0, p.empCd - dt);
      if (p.plantCd > 0) p.plantCd = Math.max(0, p.plantCd - dt);
      if (p.slowT > 0) p.slowT = Math.max(0, p.slowT - dt);

      if (p.stunT > 0) {
        p.stunT = Math.max(0, p.stunT - dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.88;
        p.vy *= 0.88;
        collideRover(p);
        p.holdT = 0;
        p.wasHeld = false;
        return;
      }

      const inp = readDir(p.id);
      const spd = p.slowT > 0 ? ROVER_SPD * 0.52 : ROVER_SPD;
      p.vx = inp.dx * spd;
      p.vy = inp.dy * spd;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (inp.moving) {
        const tgt = Math.atan2(inp.dy, inp.dx);
        p.ang += angleDiff(tgt, p.ang) * clamp(dt * 14, 0, 1);
        p.tracks += dt * 16;
      }
      collideRover(p);

      // Tap F/O = EMP Scan Cone; Hold >= 0.25s = Plant Cloaked Mine + Fake Decoy
      const actDown = isActHeld(p.id);
      if (actDown) {
        p.holdT += dt;
        p.wasHeld = true;
        if (p.holdT >= 0.26) {
          p.holdT = 0;
          p.wasHeld = false;
          plantMineAndDecoy(p);
        }
      } else if (p.wasHeld) {
        p.holdT = 0;
        p.wasHeld = false;
        fireEmpCone(p);
      }
    }

    function update(dt) {
      if (!state) return;
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 32);

      for (let i = state.empWaves.length - 1; i >= 0; i--) {
        state.empWaves[i].life -= dt;
        if (state.empWaves[i].life <= 0) state.empWaves.splice(i, 1);
      }
      for (let i = state.sparks.length - 1; i >= 0; i--) {
        const s = state.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.92;
        s.vy *= 0.92;
        s.life -= dt;
        if (s.life <= 0) state.sparks.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].y -= 20 * dt;
        state.callouts[i].life -= dt;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }

      if (state.phase !== 'play') {
        state.matchOverT += dt;
        return;
      }

      updateRover(state.p1, dt);
      updateRover(state.p2, dt);

      // Update mines & check enemy triggers
      for (let i = state.mines.length - 1; i >= 0; i--) {
        const m = state.mines[i];
        if (m.armT > 0) m.armT = Math.max(0, m.armT - dt);
        if (m.revealT > 0) m.revealT = Math.max(0, m.revealT - dt);
        if (m.armT > 0) continue;

        const target = m.owner === 1 ? state.p2 : state.p1;
        const planter = m.owner === 1 ? state.p1 : state.p2;
        if (dist(m.x, m.y, target.x, target.y) < 30 && target.stunT <= 0) {
          state.mines.splice(i, 1);
          if (m.isDecoy) {
            ctx.audio.playTone(620, 0.1, 'triangle', 0.12, 320);
            spawnSparks(m.x, m.y, PAL.amberBright, 10, 110);
            addCallout('虚惊一场·假诱饵!', m.x, m.y - 22, PAL.amberBright, 1.0);
          } else {
            // REAL MINE BLAST!
            sfxBlast();
            state.shake = 15;
            const ang = Math.atan2(target.y - m.y, target.x - m.x);
            target.vx = Math.cos(ang) * 340;
            target.vy = Math.sin(ang) * 340;
            target.stunT = 1.15;
            planter.minesHit += 1;
            spawnSparks(m.x, m.y, PAL.red, 26, 260);
            spawnSparks(m.x, m.y, PAL.gold, 14, 180);
            addCallout(`踩雷引爆! P${planter.id}+1!`, m.x, m.y - 26, PAL.red, 1.3);
            addScore(planter, 1);
          }
        }
      }

      // Update gold supply crates
      state.crateTimer -= dt;
      if (state.crateTimer <= 0 && state.crates.length < 3) {
        spawnCrate();
        state.crateTimer = 3.2;
      }

      for (let i = state.crates.length - 1; i >= 0; i--) {
        const cr = state.crates[i];
        if (cr.dropZ > 0) {
          cr.dropZ = Math.max(0, cr.dropZ - dt * 1.4);
          continue;
        }
        const d1 = dist(cr.x, cr.y, state.p1.x, state.p1.y) < 38 && state.p1.stunT <= 0;
        const d2 = dist(cr.x, cr.y, state.p2.x, state.p2.y) < 38 && state.p2.stunT <= 0;
        if (d1 && !d2) {
          cr.capBy = 1;
          cr.capProg += dt * 2.2;
        } else if (d2 && !d1) {
          cr.capBy = 2;
          cr.capProg += dt * 2.2;
        } else {
          cr.capProg = Math.max(0, cr.capProg - dt * 1.4);
        }
        if (cr.capProg >= 1) {
          const winnerP = cr.capBy === 1 ? state.p1 : state.p2;
          winnerP.cratesGot += 1;
          sfxGold();
          spawnSparks(cr.x, cr.y, PAL.gold, 22, 190);
          addCallout(`P${winnerP.id} 夺金箱 +1!`, cr.x, cr.y - 24, PAL.gold, 1.1);
          state.crates.splice(i, 1);
          addScore(winnerP, 1);
          if (state.crates.length < 2) state.crateTimer = Math.min(state.crateTimer, 1.2);
        }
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

    function drawSandtable() {
      c.fillStyle = PAL.bg;
      c.fillRect(0, 0, LW, LH);

      // Military olive sandtable interior
      c.fillStyle = PAL.sand;
      c.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);

      // Coordinate grid & labels
      c.strokeStyle = PAL.grid;
      c.lineWidth = 1;
      const step = 68;
      for (let gx = MAP.x; gx <= MAP.x + MAP.w; gx += step) {
        c.beginPath();
        c.moveTo(gx, MAP.y);
        c.lineTo(gx, MAP.y + MAP.h);
        c.stroke();
      }
      for (let gy = MAP.y; gy <= MAP.y + MAP.h; gy += step) {
        c.beginPath();
        c.moveTo(MAP.x, gy);
        c.lineTo(MAP.x + MAP.w, gy);
        c.stroke();
      }

      // Topographic elevation contour rings
      c.strokeStyle = PAL.contour;
      c.lineWidth = 1.6;
      for (const h of HILLS) {
        for (let k = 1; k <= 3; k++) {
          c.beginPath();
          c.ellipse(h.x, h.y, h.rx * (k / 3), h.ry * (k / 3), 0.25, 0, Math.PI * 2);
          c.stroke();
        }
      }

      // Center compass rose watermark
      c.save();
      c.translate(640, 380);
      c.strokeStyle = 'rgba(229, 169, 60, 0.12)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 88, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(-105, 0); c.lineTo(105, 0);
      c.moveTo(0, -105); c.lineTo(0, 105);
      c.stroke();
      c.restore();

      // Concrete Tactical Bunkers
      for (const b of BUNKERS) {
        c.fillStyle = PAL.bunker;
        c.fillRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = PAL.amber;
        c.lineWidth = 2;
        c.strokeRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = 'rgba(229, 169, 60, 0.35)';
        c.beginPath();
        c.moveTo(b.x, b.y); c.lineTo(b.x + b.w, b.y + b.h);
        c.moveTo(b.x + b.w, b.y); c.lineTo(b.x, b.y + b.h);
        c.stroke();
      }

      // Sandtable brass frame
      c.strokeStyle = PAL.amber;
      c.lineWidth = 3;
      c.strokeRect(MAP.x, MAP.y, MAP.w, MAP.h);
    }

    function drawMinesAndCrates() {
      // Mines: armed mines are stealth-cloaked (tiny barely-visible contour blip) UNTIL revealed by EMP scan!
      for (const m of state.mines) {
        const isVis = m.armT > 0 || m.revealT > 0;
        if (!isVis) {
          // Ultra-faint tactical shimmer only (keeps stealth real while rewarding keen observation & EMP cones!)
          c.fillStyle = 'rgba(229, 169, 60, 0.09)';
          c.beginPath();
          c.arc(m.x, m.y, 4, 0, Math.PI * 2);
          c.fill();
          continue;
        }
        c.save();
        c.translate(m.x, m.y);
        const ownerCol = m.owner === 1 ? PAL.p1 : PAL.p2;
        const pulse = 0.65 + Math.sin(state.time * 16 + m.id) * 0.35;
        c.fillStyle = m.revealT > 0 ? `rgba(239, 68, 68, ${0.28 * pulse})` : 'rgba(229, 169, 60, 0.2)';
        c.beginPath();
        c.arc(0, 0, 22, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = '#1f2937';
        c.strokeStyle = m.revealT > 0 ? PAL.red : ownerCol;
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(0, 0, 11, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        c.fillStyle = m.revealClose && m.isDecoy ? PAL.amberBright : PAL.red;
        c.beginPath();
        c.arc(0, 0, 4.5, 0, Math.PI * 2);
        c.fill();

        if (m.revealT > 0) {
          c.fillStyle = m.revealClose && m.isDecoy ? PAL.amberBright : PAL.red;
          c.font = '900 10px monospace';
          c.textAlign = 'center';
          c.fillText(m.revealClose && m.isDecoy ? '假诱饵' : `P${m.owner}雷`, 0, -16);
        }
        c.restore();
      }

      // Gold supply crates
      for (const cr of state.crates) {
        const dropOff = sm(`cr${cr.id}`, cr.dropZ, 0.15, 1.0) * 90;
        c.save();
        c.translate(cr.x, cr.y - dropOff);

        // Shadow on ground
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.beginPath();
        c.ellipse(0, dropOff + 14, 18, 8, 0, 0, Math.PI * 2);
        c.fill();

        if (cr.dropZ > 0.05) {
          // Parachute canopy
          c.strokeStyle = PAL.cream;
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(-12, -12); c.lineTo(-18, -38);
          c.moveTo(12, -12); c.lineTo(18, -38);
          c.stroke();
          c.fillStyle = PAL.cream;
          c.beginPath();
          c.arc(0, -38, 22, Math.PI, 0);
          c.fill();
        } else if (cr.capProg > 0) {
          c.strokeStyle = cr.capBy === 1 ? PAL.p1 : PAL.p2;
          c.lineWidth = 4;
          c.beginPath();
          c.arc(0, 0, 28, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * cr.capProg);
          c.stroke();
        }

        rr(-16, -16, 32, 32, 5);
        c.fillStyle = PAL.gold;
        c.fill();
        c.strokeStyle = '#713f12';
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = '#422006';
        c.font = '900 15px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('★', 0, 1);
        c.restore();
      }
    }

    function drawRover(p) {
      const rx = sm(`p${p.id}x`, p.x, 14, 180);
      const ry = sm(`p${p.id}y`, p.y, 14, 180);
      c.save();
      c.translate(rx, ry);

      // Hold-to-plant charge arc
      if (p.holdT > 0.03) {
        c.strokeStyle = PAL.red;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, 30, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * clamp(p.holdT / 0.26, 0, 1));
        c.stroke();
      }

      c.rotate(p.ang);
      // Tank treads
      c.fillStyle = '#111827';
      rr(-20, -18, 40, 8, 3); c.fill();
      rr(-20, 10, 40, 8, 3); c.fill();

      // Chassis
      rr(-17, -13, 34, 26, 6);
      c.fillStyle = p.stunT > 0 ? PAL.red : p.color;
      c.fill();
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2;
      c.stroke();

      // EMP dish turret
      c.fillStyle = PAL.cream;
      c.beginPath();
      c.arc(2, 0, 8, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.cyan;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(10, 0, 10, -0.75, 0.75);
      c.stroke();
      c.restore();

      c.fillStyle = p.color;
      c.font = '900 12px monospace';
      c.textAlign = 'center';
      c.fillText(p.stunT > 0 ? `眩晕 ${p.stunT.toFixed(1)}s` : `P${p.id}`, rx, ry - 27);
    }

    function drawHudAndOverlays() {
      rr(96, 52, 290, 38, 8);
      c.fillStyle = 'rgba(249, 115, 22, 0.22)';
      c.fill();
      c.strokeStyle = PAL.p1;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.cream;
      c.font = '900 16px monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`P1 工兵 · ${state.p1.score} / ${getTargetScore()}`, 114, 71);

      rr(LW - 386, 52, 290, 38, 8);
      c.fillStyle = 'rgba(56, 189, 248, 0.22)';
      c.fill();
      c.strokeStyle = PAL.p2;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.cream;
      c.textAlign = 'right';
      c.fillText(`${state.p2.score} / ${getTargetScore()} · 工兵 P2`, LW - 114, 71);

      rr(LW * 0.5 - 135, 50, 270, 40, 8);
      c.fillStyle = PAL.sandLight;
      c.fill();
      c.strokeStyle = PAL.amber;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.amberBright;
      c.font = '900 16px "PingFang SC", monospace';
      c.textAlign = 'center';
      c.fillText('电磁风暴 · 盲盒工兵', LW * 0.5, 70);

      // Footer
      c.fillStyle = PAL.bg;
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.amber;
      c.font = '700 13px "PingFang SC", monospace';
      c.textAlign = 'center';
      c.fillText('WASD / IJKL 驾驶工兵抢金箱(+1)  |  短按 F/O: 扇形EMP扫描显雷&近距排雷(+1)  |  长按 F/O: 埋设隐形地雷+假诱饵(炸对手+1)!', LW * 0.5, LH - 22);

      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(12, 17, 11, 0.8)';
        c.fillRect(0, 0, LW, LH);
        const mw = 520;
        const mh = 330;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 16);
        c.fillStyle = PAL.sand;
        c.fill();
        c.strokeStyle = PAL.amber;
        c.lineWidth = 3.5;
        c.stroke();
        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = '900 32px "PingFang SC", monospace';
        c.fillText(`🎖️ P${state.winner} 王牌电磁工兵!`, LW * 0.5, my + 70);
        c.fillStyle = PAL.cream;
        c.font = '900 34px monospace';
        c.fillText(`${state.p1.score}  :  ${state.p2.score}`, LW * 0.5, my + 120);
        c.font = '700 14.5px monospace';
        c.fillStyle = PAL.amberBright;
        c.fillText(`金箱夺取: P1 ${state.p1.cratesGot} vs P2 ${state.p2.cratesGot}`, LW * 0.5, my + 166);
        c.fillText(`地雷伏击: P1 ${state.p1.minesHit} vs P2 ${state.p2.minesHit}   |   EMP排雷: P1 ${state.p1.disarms} vs P2 ${state.p2.disarms}`, LW * 0.5, my + 198);

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 66;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = PAL.amber;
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
        c.translate(Math.sin(state.time * 83) * state.shake, Math.cos(state.time * 97) * state.shake);
      }

      drawSandtable();

      // EMP scan cones
      for (const ew of state.empWaves) {
        const a = clamp(ew.life / ew.max, 0, 1);
        const rad = ew.r * (1.05 - a * 0.45);
        c.save();
        c.fillStyle = `rgba(56, 189, 248, ${a * 0.26})`;
        c.strokeStyle = `rgba(56, 189, 248, ${a * 0.9})`;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(ew.x, ew.y);
        c.arc(ew.x, ew.y, rad, ew.ang - ew.arc, ew.ang + ew.arc);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }

      drawMinesAndCrates();
      drawRover(state.p1);
      drawRover(state.p2);

      for (const s of state.sparks) {
        c.save();
        c.globalAlpha = clamp(s.life / s.max, 0, 1);
        c.fillStyle = s.color;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const cl of state.callouts) {
        c.save();
        c.globalAlpha = clamp(cl.life / cl.max, 0, 1);
        c.font = '900 18px "PingFang SC", monospace';
        c.textAlign = 'center';
        c.strokeStyle = PAL.bg;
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
      }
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
