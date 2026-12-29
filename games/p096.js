// p096 - 折纸世界·翻页对决 (Pop-Up Book Fold Duel)
// Visual Style: Storybook origami fold-out craft
// Palette: ['#faf3e6', '#dc2626', '#2563eb', '#eab308']
// Mechanics: Arena is an open two-page pop-up book! A faint mirror-ghost shows where your
// position lands on the opposite page. Press F/O to trigger a dramatic PAGE FOLD CREASE,
// slamming the two pages face-to-face to capture mirrored origami stars, stamp ink traps
// onto your rival, or paper-slam your opponent across the spine!

export default {
  id: 'p096',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      desk: '#4a3728',
      cover: '#7c2d12',
      page: '#faf3e6',
      pageShade: '#ede0c8',
      spine: '#c9b393',
      ink: '#1e1b18',
      foldLine: 'rgba(120,90,60,0.28)',
      p1: '#dc2626',
      p1Lite: '#fca5a5',
      p2: '#2563eb',
      p2Lite: '#93c5fd',
      star: '#eab308',
      starBright: '#fef08a',
      trap: '#581c87',
      trapBright: '#c084fc',
      hill: '#84a98c',
      hillShade: '#52796f',
      white: '#ffffff',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';
    const SERIF = 'Georgia,"Songti SC",serif';

    const AW = 1000;
    const AH = 600;
    const SPINE_X = 500;
    const PR = 18;
    const MOVE_SPEED = 275;
    const FOLD_CD = 2.3;
    const FOLD_DUR = 0.96;
    const CREASE_HIT_R = 62;
    const DEFAULT_TARGET = 7;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 15, reset = 180) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

    // Pop-up storybook hills (decorative obstacles on both pages)
    const HILLS = [
      { x: 240, y: 185, r: 30 },
      { x: 760, y: 415, r: 30 },
      { x: 240, y: 415, r: 26 },
      { x: 760, y: 185, r: 26 },
    ];

    // Paper-cut ink-blot hazards (stay on their page; fold stamps them onto the opposite page!)
    const TRAPS = [
      { x: 350, y: 300, r: 24 },
      { x: 650, y: 145, r: 22 },
      { x: 650, y: 455, r: 22 },
    ];

    const decoRng = createSeededRng(96006);
    const fibers = Array.from({ length: 120 }, () => ({
      x: decoRng() * AW,
      y: decoRng() * AH,
      len: 6 + decoRng() * 14,
      ang: decoRng() * TAU,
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

    function sfxFoldStart() {
      noise(0.28, 0.14, 700, 3800);
      tone(280, 0.25, 'triangle', 0.1, 460);
    }
    function sfxFoldClap() {
      noise(0.12, 0.28, 120, 1400);
      tone(110, 0.2, 'sine', 0.26, 48);
    }
    function sfxStar(mirrored) {
      const notes = mirrored ? [587, 784, 1047, 1319] : [523, 659, 784];
      notes.forEach((f, i) => ctx.setTimeout(() => tone(f, 0.16, 'triangle', 0.13), i * 55));
    }
    function sfxSlam() {
      tone(190, 0.24, 'sawtooth', 0.16, 65);
      noise(0.16, 0.2, 400, 3200);
    }
    function sfxVictory() {
      [523, 659, 784, 1047].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.3, 'triangle', 0.15), i * 95));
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

    function makePlayer(id, x, y, fx) {
      return {
        id, x, y, vx: 0, vy: 0, fx, fy: 0,
        score: 0,
        foldCd: 0,
        stun: 0,
        foldCaptures: 0,
        slams: 0,
        foldsUsed: 0,
      };
    }

    function spawnStar(slot) {
      // Spawn cleanly on left or right page, avoiding hills/traps
      for (let attempt = 0; attempt < 25; attempt++) {
        const left = attempt % 2 === slot % 2;
        const x = left ? 80 + Math.random() * 360 : 560 + Math.random() * 360;
        const y = 70 + Math.random() * (AH - 140);
        let ok = true;
        for (const h of HILLS) if (Math.hypot(x - h.x, y - h.y) < h.r + 30) ok = false;
        for (const tr of TRAPS) if (Math.hypot(x - tr.x, y - tr.y) < tr.r + 34) ok = false;
        if (ok) return { slot, x, y, rot: Math.random() * TAU };
      }
      return { slot, x: slot % 2 === 0 ? 150 : 850, y: 300, rot: 0 };
    }

    function resetMatch() {
      held.clear();
      S = {
        time: 0,
        phase: 'play',
        foldActive: false,
        foldOwner: 0,
        foldT: 0,
        foldPeakFired: false,
        foldAmt: 0,
        shake: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.8,
        players: [makePlayer(1, 165, 300, 1), makePlayer(2, 835, 300, -1)],
        stars: [spawnStar(0), spawnStar(1), spawnStar(2), spawnStar(3)],
        sparks: [],
        callouts: [],
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const [p1, p2] = S.players;
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 折页跨页摘星/压印 (先得${getTargetScore()}分)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 22) {
      S.callouts.push({ text, x: clamp(x, 85, AW - 85), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 240) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.25 + Math.random() * 0.3, max: 0.55, color, r: 2.5 + Math.random() * 3 });
      }
      if (S.sparks.length > 220) S.sparks.splice(0, S.sparks.length - 220);
    }

    function addScore(p, pts, label, x, y) {
      p.score += pts;
      const col = p.id === 1 ? PAL.p1 : PAL.p2;
      addCallout(label, x, y - 28, col, 1.1, 24);
      ctx.reportScore(Math.max(S.players[0].score, S.players[1].score));
      updateHud();
      if (p.score >= getTargetScore()) {
        S.phase = 'matchover';
        S.winner = p.id;
        S.overGuard = 0.65;
        ctx.reportState('won');
        updateHud();
        sfxVictory();
      }
    }

    function triggerFold(p) {
      if (S.phase !== 'play' || p.stun > 0 || p.foldCd > 0 || S.foldActive) {
        tone(160, 0.05, 'square', 0.05);
        return;
      }
      p.foldCd = FOLD_CD;
      p.foldsUsed += 1;
      S.foldActive = true;
      S.foldOwner = p.id;
      S.foldT = 0;
      S.foldPeakFired = false;
      sfxFoldStart();
      addCallout(`P${p.id} 翻页合折!`, SPINE_X, 95, p.id === 1 ? PAL.p1 : PAL.p2, 0.85, 24);
    }

    function resolveCreaseClap() {
      sfxFoldClap();
      S.shake = 12;
      const owner = S.players[S.foldOwner - 1];
      const rival = S.players[S.foldOwner === 1 ? 1 : 0];
      const ownMirrorX = AW - owner.x;
      const ownCol = owner.id === 1 ? PAL.p1 : PAL.p2;

      // 1. Cross-page mirror star capture for BOTH players (bonus highlight for initiator!)
      for (const p of S.players) {
        const mx = AW - p.x;
        for (let i = 0; i < S.stars.length; i++) {
          const st = S.stars[i];
          if (Math.hypot(mx - st.x, p.y - st.y) < CREASE_HIT_R) {
            p.foldCaptures += 1;
            const sx = st.x;
            const sy = st.y;
            S.stars[i] = spawnStar(st.slot);
            sfxStar(true);
            spawnSparks(sx, sy, 22, PAL.starBright, 280);
            addScore(p, 1, '折页跨页摘星 +1!', sx, sy);
            if (S.phase !== 'play') return;
          }
        }
      }

      // 2. Face-to-Face Paper Slam! If initiator aligns mirror-wise with rival across the spine
      if (Math.hypot(ownMirrorX - rival.x, owner.y - rival.y) < CREASE_HIT_R + 6) {
        owner.slams += 1;
        rival.stun = 0.85;
        rival.vx = (rival.x < SPINE_X ? -1 : 1) * 340;
        sfxSlam();
        spawnSparks(rival.x, rival.y, 26, ownCol, 320);
        addScore(owner, 1, `合页拍飞! P${owner.id} +1`, rival.x, rival.y);
        if (S.phase !== 'play') return;
      }

      // 3. Mirror Ink-Trap Stamp! Any player whose mirror spot lands on a paper ink trap gets stamped!
      for (const p of S.players) {
        const mx = AW - p.x;
        for (const tr of TRAPS) {
          if (Math.hypot(mx - tr.x, p.y - tr.y) < tr.r + PR + 14) {
            p.stun = 0.9;
            sfxSlam();
            spawnSparks(p.x, p.y, 22, PAL.trapBright, 260);
            const beneficiary = S.players[p.id === 1 ? 1 : 0];
            addScore(beneficiary, 1, `墨印陷阱! P${beneficiary.id} +1`, p.x, p.y);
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
      S.shake = Math.max(0, S.shake - dt * 32);

      for (const sp of S.sparks) {
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.9, dt * 60); sp.vy *= Math.pow(0.9, dt * 60);
        sp.life -= dt;
      }
      S.sparks = S.sparks.filter((p) => p.life > 0);
      for (const co of S.callouts) co.life -= dt;
      S.callouts = S.callouts.filter((co) => co.life > 0);

      if (S.phase === 'matchover') {
        S.overGuard = Math.max(0, S.overGuard - dt);
        return;
      }

      // Page fold animation (smooth sine bell 0 -> 1 -> 0)
      if (S.foldActive) {
        S.foldT += dt;
        const prog = clamp(S.foldT / FOLD_DUR, 0, 1);
        S.foldAmt = Math.sin(prog * Math.PI);
        if (!S.foldPeakFired && prog >= 0.5) {
          S.foldPeakFired = true;
          resolveCreaseClap();
          if (S.phase !== 'play') return;
        }
        if (prog >= 1) {
          S.foldActive = false;
          S.foldAmt = 0;
        }
      } else {
        S.foldAmt = 0;
      }

      // Players
      for (const p of S.players) {
        p.foldCd = Math.max(0, p.foldCd - dt);
        p.stun = Math.max(0, p.stun - dt);
        const mv = p.stun > 0 ? { x: 0, y: 0 } : readMove(p.id);
        if (mv.x || mv.y) {
          p.fx = mv.x;
          p.fy = mv.y;
        }
        const spd = S.foldActive ? MOVE_SPEED * 0.55 : MOVE_SPEED;
        p.vx = lerp(p.vx, mv.x * spd, clamp(dt * 12, 0, 1));
        p.vy = lerp(p.vy, mv.y * spd, clamp(dt * 12, 0, 1));
        p.x = clamp(p.x + p.vx * dt, PR + 14, AW - PR - 14);
        p.y = clamp(p.y + p.vy * dt, PR + 14, AH - PR - 14);

        for (const h of HILLS) {
          const dx = p.x - h.x;
          const dy = p.y - h.y;
          const d = Math.hypot(dx, dy);
          if (d < PR + h.r && d > 1e-4) {
            p.x = h.x + (dx / d) * (PR + h.r);
            p.y = h.y + (dy / d) * (PR + h.r);
          }
        }

        // Direct star capture
        if (p.stun <= 0) {
          for (let i = 0; i < S.stars.length; i++) {
            const st = S.stars[i];
            if (Math.hypot(p.x - st.x, p.y - st.y) < PR + 16) {
              const sx = st.x;
              const sy = st.y;
              S.stars[i] = spawnStar(st.slot);
              sfxStar(false);
              spawnSparks(sx, sy, 16, PAL.starBright, 220);
              addScore(p, 1, '拾取折纸星 +1!', sx, sy);
              if (S.phase !== 'play') return;
              break;
            }
          }
        }
      }
    }

    // Perspective projection helper during page fold (pages hinge inward toward x=500!)
    function projX(x, fold) {
      const compress = 1 - fold * 0.88;
      return SPINE_X + (x - SPINE_X) * compress;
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

    function drawOrigamiStar(x, y, r, rot) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.fillStyle = PAL.star;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.45;
        const a = (i / 10) * TAU - Math.PI * 0.5;
        if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.stroke();
      c.restore();
    }

    function render() {
      c.fillStyle = PAL.desk;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 79.1) * S.shake, Math.cos(S.time * 88.3) * S.shake * 0.7);
      }

      const fold = sm('fold', S.foldAmt, 0.14, 1.2);
      const leftEdge = projX(0, fold);
      const rightEdge = projX(AW, fold);
      const pageW = SPINE_X - leftEdge;
      const liftY = fold * 28; // slight vertical perspective lift at outer edges

      // Hardcover leather book binding underneath
      c.fillStyle = PAL.cover;
      rr(leftEdge - 14, -12, (rightEdge - leftEdge) + 28, AH + 24, 10);
      c.fill();

      // Left page polygon
      c.fillStyle = PAL.page;
      c.beginPath();
      c.moveTo(leftEdge, -liftY);
      c.lineTo(SPINE_X, 0);
      c.lineTo(SPINE_X, AH);
      c.lineTo(leftEdge, AH + liftY);
      c.closePath();
      c.fill();
      c.strokeStyle = PAL.spine;
      c.lineWidth = 2;
      c.stroke();

      // Right page polygon
      c.fillStyle = PAL.page;
      c.beginPath();
      c.moveTo(SPINE_X, 0);
      c.lineTo(rightEdge, -liftY);
      c.lineTo(rightEdge, AH + liftY);
      c.lineTo(SPINE_X, AH);
      c.closePath();
      c.fill();
      c.stroke();

      // Spine valley shading (deepens dramatically as book closes!)
      const spGrad = c.createLinearGradient(SPINE_X - 90 * (1 - fold * 0.5), 0, SPINE_X + 90 * (1 - fold * 0.5), 0);
      spGrad.addColorStop(0, 'rgba(120,90,60,0)');
      spGrad.addColorStop(0.5, `rgba(92,64,38,${0.18 + fold * 0.4})`);
      spGrad.addColorStop(1, 'rgba(120,90,60,0)');
      c.fillStyle = spGrad;
      c.fillRect(leftEdge, 0, rightEdge - leftEdge, AH);

      // Subtle paper fiber lines & stitched spine
      c.strokeStyle = 'rgba(120,90,60,0.08)';
      c.lineWidth = 1;
      for (const f of fibers) {
        const fx = projX(f.x, fold);
        c.beginPath();
        c.moveTo(fx, f.y);
        c.lineTo(fx + Math.cos(f.ang) * f.len * (1 - fold * 0.8), f.y + Math.sin(f.ang) * f.len);
        c.stroke();
      }
      c.save();
      if (c.setLineDash) c.setLineDash([8, 6]);
      c.strokeStyle = PAL.spine;
      c.lineWidth = 3;
      c.beginPath(); c.moveTo(SPINE_X, 6); c.lineTo(SPINE_X, AH - 6); c.stroke();
      c.restore();

      // Page labels
      if (pageW > 140) {
        c.fillStyle = 'rgba(120,90,60,0.35)';
        c.font = `italic 700 14px ${SERIF}`;
        c.textAlign = 'center';
        c.fillText('PAGE I · 左页', (leftEdge + SPINE_X) * 0.5, AH - 18);
        c.fillText('PAGE II · 右页', (rightEdge + SPINE_X) * 0.5, AH - 18);
      }

      // Mirror-crease preview ghosts on opposite page!
      for (const p of S.players) {
        const mx = projX(AW - p.x, fold);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 15, 160);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        c.save();
        c.globalAlpha = 0.28 + fold * 0.4;
        c.strokeStyle = col;
        c.lineWidth = 2;
        if (c.setLineDash) c.setLineDash([5, 5]);
        c.beginPath();
        c.arc(mx, py, CREASE_HIT_R * 0.42, 0, TAU);
        c.stroke();
        c.beginPath();
        c.moveTo(mx - 8, py); c.lineTo(mx + 8, py);
        c.moveTo(mx, py - 8); c.lineTo(mx, py + 8);
        c.stroke();
        c.restore();
      }

      // Pop-up origami mountains (extrude upward visually as pages fold!)
      for (const h of HILLS) {
        const hx = projX(h.x, fold);
        const popH = h.r * (0.9 + fold * 0.9);
        c.fillStyle = 'rgba(30,27,24,0.14)';
        c.beginPath(); c.ellipse(hx + 4, h.y + 6, h.r * (1 - fold * 0.6), h.r * 0.65, 0, 0, TAU); c.fill();
        c.fillStyle = PAL.hill;
        c.beginPath();
        c.moveTo(hx, h.y - popH);
        c.lineTo(hx + h.r * (1 - fold * 0.5), h.y + h.r * 0.5);
        c.lineTo(hx - h.r * (1 - fold * 0.5), h.y + h.r * 0.5);
        c.closePath();
        c.fill();
        c.fillStyle = PAL.hillShade;
        c.beginPath();
        c.moveTo(hx, h.y - popH);
        c.lineTo(hx + h.r * (1 - fold * 0.5), h.y + h.r * 0.5);
        c.lineTo(hx, h.y + h.r * 0.5);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.6;
        c.stroke();
      }

      // Paper-cut ink-blot hazards
      for (const tr of TRAPS) {
        const tx = projX(tr.x, fold);
        const rx = Math.max(4, tr.r * (1 - fold * 0.78));
        c.save();
        c.fillStyle = PAL.trap;
        c.beginPath();
        c.ellipse(tx, tr.y, rx, tr.r, 0, 0, TAU);
        c.fill();
        c.strokeStyle = PAL.trapBright;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = `900 12px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        if (rx > 10) c.fillText('墨', tx, tr.y);
        c.restore();
      }

      // Origami stars
      for (const st of S.stars) {
        const sx = projX(st.x, fold);
        drawOrigamiStar(sx, st.y, 15, st.rot + S.time * 1.4);
      }

      // Players (crisp folded-paper origami crane / fox triangles)
      for (const p of S.players) {
        const rawX = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 15, 160);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 15, 160);
        const px = projX(rawX, fold);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        const ang = Math.atan2(p.fy, p.fx);

        c.save();
        c.translate(px, py);
        // Cooldown halo
        const frac = 1 - clamp(p.foldCd / FOLD_CD, 0, 1);
        c.strokeStyle = p.foldCd <= 0 ? PAL.star : 'rgba(30,27,24,0.28)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(0, 0, PR + 6, -Math.PI * 0.5, -Math.PI * 0.5 + frac * TAU);
        c.stroke();

        c.rotate(ang);
        // Origami dart/crane polygon
        c.fillStyle = p.stun > 0 ? '#94a3b8' : col;
        c.beginPath();
        c.moveTo(PR + 4, 0);
        c.lineTo(-PR + 2, -PR + 2);
        c.lineTo(-PR * 0.4, 0);
        c.lineTo(-PR + 2, PR - 2);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.2;
        c.stroke();
        // Paper crease line
        c.strokeStyle = PAL.white;
        c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(PR + 2, 0); c.lineTo(-PR * 0.4, 0); c.stroke();
        c.restore();

        c.fillStyle = PAL.ink;
        c.font = `900 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(p.stun > 0 ? '晕!' : `P${p.id}`, px, py - PR - 8);
      }

      // Sparks & callouts
      for (const sp of S.sparks) {
        c.globalAlpha = clamp(sp.life / sp.max, 0, 1);
        c.fillStyle = sp.color;
        c.beginPath(); c.arc(projX(sp.x, fold), sp.y, sp.r, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        const k = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / Math.min(0.35, co.max), 0, 1);
        c.font = `900 ${co.size}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = PAL.page;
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
      c.fillStyle = PAL.page;
      rr(bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = PAL.cover;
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
      c.fillText(`立体折纸绘本 · 目标 ${T}分`, W * 0.5, by + bh * 0.5);

      c.fillStyle = '#2d2016';
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = PAL.page;
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD移动 + F/空格合页折纸  ｜  P2: IJKL/方向键 + O/回车合页折纸  ｜  对准对页虚线准星合页收星或拍飞对手！', W * 0.5, H - L.bottom * 0.5);

      if (S.introCardT > 0 && S.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(S.introCardT, 0, 1) * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = 'rgba(45,32,22,0.94)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = PAL.star;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.starBright;
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('折纸世界·翻页对决 · Pop-Up Book Fold Duel', W * 0.5, cy + 26 * u);
        c.fillStyle = PAL.page;
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('观察对页镜像准星！按 F/O 猛然合上书页，让两页贴合——跨页摘星、拍飞对手或印上墨水陷阱！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(30,22,16,0.75)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = PAL.page;
        rr(mx, my, mw, mh, 14);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = PAL.cover;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = PAL.cover;
        c.font = `700 ${Math.round(12 * u)}px ${SERIF}`;
        c.fillText('THE END · 折纸绘本终章', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 折纸大师！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.ink;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = '#57534e';
        c.fillText(`合页摘星: P1 ${p1.foldCaptures}  ｜  P2 ${p2.foldCaptures}`, W * 0.5, my + 148 * u);
        c.fillText(`合页拍飞: P1 ${p1.slams}  ｜  P2 ${p2.slams}  ·  翻页次数: ${p1.foldsUsed}/${p2.foldsUsed}`, W * 0.5, my + 176 * u);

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
      if (S.phase === 'matchover') {
        if (S.overGuard <= 0 && (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO')) {
          resetMatch();
        }
        return;
      }
      if (e.code === 'KeyF' || e.code === 'Space') triggerFold(S.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') triggerFold(S.players[1]);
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
