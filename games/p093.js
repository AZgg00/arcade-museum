// p093 - 影子窃贼 (Shadow Mimic Heist)
// Visual Style: Moonlit paper-cut museum theater
// Palette: ['#0b1120', '#fde047', '#f43f5e', '#10b981']
// Mechanics: Rotating searchlights sweep a museum hall casting true geometric shadows
// behind pedestals & movable paper screens. Move fast & stealthed inside shadow,
// freeze/expose in searchlight, and press F/O to drop movable shadow-screens to carve
// stealth lanes while stealing museum gems back to your escape window!

export default {
  id: 'p093',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      night: '#090e1c',
      floor: '#111827',
      tileLine: 'rgba(148,163,184,0.09)',
      shadowDeep: '#050811',
      beamGold: 'rgba(253,224,71,0.22)',
      beamEdge: 'rgba(253,224,71,0.52)',
      beamAlarm: 'rgba(248,113,113,0.3)',
      pedestal: '#293548',
      pedestalTop: '#3b4a62',
      paperCream: '#f1ebe0',
      p1: '#f43f5e',
      p1Soft: '#fda4af',
      p2: '#10b981',
      p2Soft: '#6ee7b7',
      gem: '#38bdf8',
      crown: '#facc15',
      white: '#f8fafc',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

    const AW = 1000;
    const AH = 600;
    const PR = 16;
    const SPEED_SHADOW = 290;
    const SPEED_LIGHT = 72;
    const EXPOSE_LIMIT = 0.65;
    const STUN_DUR = 0.85;
    const SCREEN_CD = 1.1;
    const SCREEN_HALF = 48;
    const MAX_SCREENS_PER_PLAYER = 2;
    const BEAM_HALF_ANGLE = 0.34;
    const BEAM_RANGE = 560;
    const DEFAULT_TARGET = 5;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 14, reset = 180) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

    // Fixed museum pillars casting real-time paper-cut shadows
    const PILLARS = [
      { x: 255, y: 155, r: 24 },
      { x: 255, y: 445, r: 24 },
      { x: 745, y: 155, r: 24 },
      { x: 745, y: 445, r: 24 },
      { x: 500, y: 300, r: 28 },
    ];

    const ESCAPE = [
      { owner: 1, x: 46, y: 300, w: 60, h: 170 },
      { owner: 2, x: AW - 46, y: 300, w: 60, h: 170 },
    ];

    const GEM_SPOTS = [
      { x: 500, y: 110, crown: true },
      { x: 500, y: 490, crown: true },
      { x: 370, y: 300, crown: false },
      { x: 630, y: 300, crown: false },
      { x: 385, y: 150, crown: false },
      { x: 615, y: 450, crown: false },
    ];

    const decoRng = createSeededRng(93003);
    const stars = Array.from({ length: 42 }, () => ({
      x: decoRng() * AW,
      y: decoRng() * AH,
      r: 0.8 + decoRng() * 1.4,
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

    function sfxScreen() {
      noise(0.08, 0.14, 900, 4200);
      tone(340, 0.09, 'triangle', 0.1, 520);
    }
    function sfxGemPickup(crown) {
      tone(crown ? 880 : 720, 0.1, 'sine', 0.13, crown ? 1320 : 1080);
    }
    function sfxDeposit(crown) {
      const notes = crown ? [523, 659, 784, 1047] : [523, 659, 784];
      notes.forEach((f, i) => ctx.setTimeout(() => tone(f, 0.16, 'triangle', 0.14), i * 65));
    }
    function sfxAlarm() {
      tone(780, 0.12, 'sawtooth', 0.11, 520);
      ctx.setTimeout(() => tone(520, 0.14, 'sawtooth', 0.11, 780), 110);
    }
    function sfxSteal() {
      tone(620, 0.08, 'square', 0.1, 980);
      noise(0.05, 0.1, 1400, 6000);
    }
    function sfxVictory() {
      [440, 554, 659, 880].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.28, 'triangle', 0.15), i * 95));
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
        carrying: null, // null | { crown, val }
        inLight: false,
        expose: 0,
        stun: 0,
        screenCd: 0,
        gemsStolen: 0,
        busts: 0,
        screensDropped: 0,
      };
    }

    function spawnGems() {
      S.gems = [];
      for (let i = 0; i < 4; i++) {
        spawnOneGem(i);
      }
    }

    function spawnOneGem(slot) {
      const used = new Set(S.gems.map((g) => g.spotIdx));
      const free = [];
      for (let i = 0; i < GEM_SPOTS.length; i++) if (!used.has(i)) free.push(i);
      const idx = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * GEM_SPOTS.length);
      const sp = GEM_SPOTS[idx];
      S.gems.push({
        slot,
        spotIdx: idx,
        x: sp.x,
        y: sp.y,
        crown: sp.crown && Math.random() < 0.55,
        bob: Math.random() * TAU,
      });
    }

    function resetMatch() {
      held.clear();
      S = {
        time: 0,
        phase: 'play',
        shake: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.8,
        lights: [
          { x: 500, y: 78, angle: Math.PI * 0.5, speed: 0.78, alert: 0 },
          { x: 500, y: AH - 78, angle: -Math.PI * 0.5, speed: -0.72, alert: 0 },
        ],
        screens: [], // { owner, x1, y1, x2, y2, cx, cy, life }
        players: [makePlayer(1, 118, 300, 1), makePlayer(2, 882, 300, -1)],
        gems: [],
        sparks: [],
        rings: [],
        callouts: [],
      };
      spawnGems();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const [p1, p2] = S.players;
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 隐影潜行 · 屏风造影 (先得${getTargetScore()}分)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 21) {
      S.callouts.push({ text, x: clamp(x, 80, AW - 80), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 220) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.22 + Math.random() * 0.25, max: 0.47, color, r: 2 + Math.random() * 2.5 });
      }
      if (S.sparks.length > 220) S.sparks.splice(0, S.sparks.length - 220);
    }

    function spawnRing(x, y, r0, r1, color, dur = 0.35, lw = 3) {
      S.rings.push({ x, y, r0, r1, color, life: dur, max: dur, lw });
      if (S.rings.length > 32) S.rings.shift();
    }

    // Geometry: segment intersection & ray occluder checks
    function raySegDist(ox, oy, dx, dy, x1, y1, x2, y2) {
      const vx = x2 - x1;
      const vy = y2 - y1;
      const denom = dx * vy - dy * vx;
      if (Math.abs(denom) < 1e-6) return Infinity;
      const qx = x1 - ox;
      const qy = y1 - oy;
      const t = (qx * vy - qy * vx) / denom;
      const u = (qx * dy - qy * dx) / denom;
      if (t >= 0 && u >= 0 && u <= 1) return t;
      return Infinity;
    }

    function rayCircleDist(ox, oy, dx, dy, cx, cy, r) {
      const fx = ox - cx;
      const fy = oy - cy;
      const b = 2 * (fx * dx + fy * dy);
      const cc = fx * fx + fy * fy - r * r;
      const disc = b * b - 4 * cc;
      if (disc < 0) return Infinity;
      const t = (-b - Math.sqrt(disc)) * 0.5;
      return t >= 0 ? t : Infinity;
    }

    function castLightRay(ox, oy, ang, maxD) {
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      let best = maxD;
      for (const pl of PILLARS) {
        const d = rayCircleDist(ox, oy, dx, dy, pl.x, pl.y, pl.r);
        if (d < best) best = d;
      }
      for (const sc of S.screens) {
        const d = raySegDist(ox, oy, dx, dy, sc.x1, sc.y1, sc.x2, sc.y2);
        if (d < best) best = d;
      }
      return best;
    }

    function isPointLit(px, py) {
      for (const lt of S.lights) {
        const dx = px - lt.x;
        const dy = py - lt.y;
        const dist = Math.hypot(dx, dy);
        if (dist > BEAM_RANGE || dist < 12) continue;
        const ang = Math.atan2(dy, dx);
        const diff = Math.abs((((ang - lt.angle + Math.PI * 3) % TAU) - Math.PI));
        if (diff > BEAM_HALF_ANGLE) continue;
        const hitD = castLightRay(lt.x, lt.y, ang, dist);
        if (hitD >= dist - 8) return true;
      }
      return false;
    }

    function useAction(p) {
      if (S.phase !== 'play' || p.stun > 0) return;
      const rival = S.players[p.id === 1 ? 1 : 0];
      // Close-range pocket-steal if rival is carrying a gem!
      if (!p.carrying && rival.carrying && Math.hypot(rival.x - p.x, rival.y - p.y) < 58) {
        p.carrying = rival.carrying;
        rival.carrying = null;
        rival.stun = 0.45;
        sfxSteal();
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        spawnSparks((p.x + rival.x) * 0.5, (p.y + rival.y) * 0.5, 18, col, 240);
        addCallout('暗影顺手牵羊!', p.x, p.y - 34, col, 1.0, 22);
        return;
      }

      if (p.screenCd > 0) {
        tone(150, 0.05, 'square', 0.05);
        return;
      }
      p.screenCd = SCREEN_CD;
      p.screensDropped += 1;

      // Drop movable paper shadow-screen 34u ahead perpendicular to facing direction
      const cx = clamp(p.x + p.fx * 34, 86, AW - 86);
      const cy = clamp(p.y + p.fy * 34, 48, AH - 48);
      const tx = -p.fy;
      const ty = p.fx;
      const myScreens = S.screens.filter((sc) => sc.owner === p.id);
      if (myScreens.length >= MAX_SCREENS_PER_PLAYER) {
        const idx = S.screens.indexOf(myScreens[0]);
        if (idx >= 0) S.screens.splice(idx, 1);
      }
      S.screens.push({
        owner: p.id,
        cx, cy,
        x1: cx - tx * SCREEN_HALF,
        y1: cy - ty * SCREEN_HALF,
        x2: cx + tx * SCREEN_HALF,
        y2: cy + ty * SCREEN_HALF,
        life: 16,
      });
      sfxScreen();
      const col = p.id === 1 ? PAL.p1 : PAL.p2;
      spawnRing(cx, cy, 8, 46, col, 0.3, 2.5);
      addCallout('立影屏!', cx, cy - 26, col, 0.65, 16);
    }

    function update(dtRaw) {
      const dt = clamp(dtRaw || 1 / 60, 0.001, 0.05);
      S.time += dt;
      if (S.introCardT > 0) S.introCardT = Math.max(0, S.introCardT - dt);
      S.shake = Math.max(0, S.shake - dt * 30);

      for (const sp of S.sparks) {
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.9, dt * 60); sp.vy *= Math.pow(0.9, dt * 60);
        sp.life -= dt;
      }
      S.sparks = S.sparks.filter((p) => p.life > 0);
      for (const r of S.rings) r.life -= dt;
      S.rings = S.rings.filter((r) => r.life > 0);
      for (const co of S.callouts) co.life -= dt;
      S.callouts = S.callouts.filter((co) => co.life > 0);

      if (S.phase === 'matchover') {
        S.overGuard = Math.max(0, S.overGuard - dt);
        return;
      }

      // Sweep searchlights smoothly back and forth across the hall
      S.lights[0].angle = Math.PI * 0.5 + Math.sin(S.time * 0.85) * 1.18;
      S.lights[1].angle = -Math.PI * 0.5 + Math.sin(S.time * 0.78 + 1.9) * 1.18;
      for (const lt of S.lights) lt.alert = Math.max(0, lt.alert - dt * 2.5);

      for (const sc of S.screens) sc.life -= dt;
      S.screens = S.screens.filter((sc) => sc.life > 0);

      // Players
      for (const p of S.players) {
        p.screenCd = Math.max(0, p.screenCd - dt);
        p.stun = Math.max(0, p.stun - dt);
        const lit = isPointLit(p.x, p.y);
        p.inLight = lit;

        if (lit) {
          p.expose = Math.min(EXPOSE_LIMIT, p.expose + dt);
          for (const lt of S.lights) lt.alert = Math.max(lt.alert, 0.7);
          if (p.expose >= EXPOSE_LIMIT && p.stun <= 0) {
            p.stun = STUN_DUR;
            p.expose = 0;
            p.busts += 1;
            S.shake = Math.max(S.shake, 7);
            sfxAlarm();
            spawnRing(p.x, p.y, 8, 66, '#f87171', 0.4, 3);
            addCallout('曝光定身!', p.x, p.y - 34, '#fca5a5', 0.9, 21);
            if (p.carrying) {
              // Drop gem back onto floor
              S.gems.push({
                slot: S.gems.length,
                spotIdx: -1,
                x: clamp(p.x + (Math.random() - 0.5) * 30, 140, AW - 140),
                y: clamp(p.y + (Math.random() - 0.5) * 30, 80, AH - 80),
                crown: p.carrying.crown,
                bob: 0,
              });
              p.carrying = null;
            }
          }
        } else {
          p.expose = Math.max(0, p.expose - dt * 1.4);
        }

        const mv = p.stun > 0 ? { x: 0, y: 0 } : readMove(p.id);
        if (mv.x || mv.y) {
          p.fx = mv.x;
          p.fy = mv.y;
        }
        const topSpd = lit ? SPEED_LIGHT : (p.carrying ? SPEED_SHADOW * 0.88 : SPEED_SHADOW);
        p.vx = lerp(p.vx, mv.x * topSpd, clamp(dt * 14, 0, 1));
        p.vy = lerp(p.vy, mv.y * topSpd, clamp(dt * 14, 0, 1));
        p.x = clamp(p.x + p.vx * dt, PR + 8, AW - PR - 8);
        p.y = clamp(p.y + p.vy * dt, PR + 8, AH - PR - 8);

        // Collide pillars
        for (const pl of PILLARS) {
          const dx = p.x - pl.x;
          const dy = p.y - pl.y;
          const d = Math.hypot(dx, dy);
          if (d < PR + pl.r && d > 1e-4) {
            p.x = pl.x + (dx / d) * (PR + pl.r);
            p.y = pl.y + (dy / d) * (PR + pl.r);
          }
        }

        // Pick up gems
        if (!p.carrying && p.stun <= 0) {
          for (let i = 0; i < S.gems.length; i++) {
            const g = S.gems[i];
            if (Math.hypot(p.x - g.x, p.y - g.y) < PR + 14) {
              p.carrying = { crown: g.crown, val: g.crown ? 2 : 1 };
              S.gems.splice(i, 1);
              sfxGemPickup(g.crown);
              spawnSparks(g.x, g.y, 12, g.crown ? PAL.crown : PAL.gem, 180);
              addCallout(g.crown ? '皇冠 (+2)!' : '窃取宝石!', p.x, p.y - 32, g.crown ? PAL.crown : PAL.gem, 0.85, 18);
              break;
            }
          }
        }

        // Deposit at own escape window
        if (p.carrying) {
          const esc = ESCAPE[p.id - 1];
          if (Math.abs(p.x - esc.x) < esc.w * 0.5 + PR && Math.abs(p.y - esc.y) < esc.h * 0.5) {
            const pts = p.carrying.val;
            const isCrown = p.carrying.crown;
            p.score += pts;
            p.gemsStolen += 1;
            p.carrying = null;
            sfxDeposit(isCrown);
            const col = p.id === 1 ? PAL.p1 : PAL.p2;
            spawnRing(esc.x, p.y, 10, 80, col, 0.45, 4);
            spawnSparks(esc.x, p.y, 24, isCrown ? PAL.crown : col, 280);
            addCallout(`得手 +${pts}!`, esc.x + (p.id === 1 ? 44 : -44), p.y - 24, isCrown ? PAL.crown : col, 1.1, 24);
            while (S.gems.length < 4) spawnOneGem(S.gems.length);
            ctx.reportScore(Math.max(S.players[0].score, S.players[1].score));
            updateHud();
            if (p.score >= getTargetScore()) {
              S.phase = 'matchover';
              S.winner = p.id;
              S.overGuard = 0.65;
              ctx.reportState('won');
              updateHud();
              sfxVictory();
              return;
            }
          }
        }
      }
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

    function drawSearchlightCone(lt, idx) {
      const visAng = sm(`lt${idx}`, lt.angle, 0.2, 2.0);
      const rays = 44;
      c.save();
      c.beginPath();
      c.moveTo(lt.x, lt.y);
      for (let i = 0; i <= rays; i++) {
        const a = visAng - BEAM_HALF_ANGLE + (i / rays) * BEAM_HALF_ANGLE * 2;
        const d = castLightRay(lt.x, lt.y, a, BEAM_RANGE);
        c.lineTo(lt.x + Math.cos(a) * d, lt.y + Math.sin(a) * d);
      }
      c.closePath();
      const grad = c.createRadialGradient(lt.x, lt.y, 12, lt.x, lt.y, BEAM_RANGE);
      if (lt.alert > 0.2) {
        grad.addColorStop(0, 'rgba(248,113,113,0.42)');
        grad.addColorStop(0.7, 'rgba(253,224,71,0.22)');
        grad.addColorStop(1, 'rgba(253,224,71,0.02)');
      } else {
        grad.addColorStop(0, 'rgba(253,224,71,0.34)');
        grad.addColorStop(0.7, 'rgba(253,224,71,0.16)');
        grad.addColorStop(1, 'rgba(253,224,71,0.02)');
      }
      c.fillStyle = grad;
      c.fill();
      c.strokeStyle = PAL.beamEdge;
      c.lineWidth = 1.2;
      c.stroke();
      c.restore();

      // Lamp turret
      c.fillStyle = '#1e293b';
      c.beginPath(); c.arc(lt.x, lt.y, 14, 0, TAU); c.fill();
      c.strokeStyle = '#fde047';
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = lt.alert > 0.2 ? '#f87171' : '#fef08a';
      c.beginPath();
      c.arc(lt.x + Math.cos(visAng) * 7, lt.y + Math.sin(visAng) * 7, 5, 0, TAU);
      c.fill();
    }

    function render() {
      c.fillStyle = PAL.night;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 82.1) * S.shake, Math.cos(S.time * 74.7) * S.shake * 0.7);
      }

      // Moonlit museum parquet floor
      c.fillStyle = PAL.floor;
      c.fillRect(0, 0, AW, AH);
      c.strokeStyle = PAL.tileLine;
      c.lineWidth = 1;
      for (let x = 0; x <= AW; x += 50) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, AH); c.stroke(); }
      for (let y = 0; y <= AH; y += 50) { c.beginPath(); c.moveTo(0, y); c.lineTo(AW, y); c.stroke(); }
      for (const st of stars) {
        c.fillStyle = 'rgba(241,235,224,0.06)';
        c.beginPath(); c.arc(st.x, st.y, st.r, 0, TAU); c.fill();
      }

      // Escape windows (Left P1, Right P2)
      for (const esc of ESCAPE) {
        const col = esc.owner === 1 ? PAL.p1 : PAL.p2;
        c.fillStyle = col;
        c.globalAlpha = 0.16;
        rr(esc.x - esc.w * 0.5, esc.y - esc.h * 0.5, esc.w, esc.h, 8);
        c.fill();
        c.globalAlpha = 1;
        c.strokeStyle = col;
        c.lineWidth = 2.5;
        rr(esc.x - esc.w * 0.5, esc.y - esc.h * 0.5, esc.w, esc.h, 8);
        c.stroke();
        c.save();
        c.translate(esc.x, esc.y);
        c.rotate(esc.owner === 1 ? -Math.PI * 0.5 : Math.PI * 0.5);
        c.fillStyle = col;
        c.font = `900 13px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${esc.owner} 逃脱窗口`, 0, 0);
        c.restore();
      }

      // Real-time ray-casted searchlight beams (stopped accurately by pillars & shadow-screens!)
      drawSearchlightCone(S.lights[0], 0);
      drawSearchlightCone(S.lights[1], 1);

      // Fixed museum pillars (paper-cut layered look)
      for (const pl of PILLARS) {
        c.fillStyle = 'rgba(0,0,0,0.45)';
        c.beginPath(); c.arc(pl.x + 5, pl.y + 7, pl.r, 0, TAU); c.fill();
        c.fillStyle = PAL.pedestal;
        c.beginPath(); c.arc(pl.x, pl.y, pl.r, 0, TAU); c.fill();
        c.fillStyle = PAL.pedestalTop;
        c.beginPath(); c.arc(pl.x, pl.y, pl.r - 5, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(241,235,224,0.3)';
        c.lineWidth = 2;
        c.stroke();
      }

      // Movable paper shadow-screens
      for (const sc of S.screens) {
        const col = sc.owner === 1 ? PAL.p1 : PAL.p2;
        c.save();
        c.strokeStyle = PAL.paperCream;
        c.lineWidth = 8;
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(sc.x1, sc.y1); c.lineTo(sc.x2, sc.y2); c.stroke();
        c.strokeStyle = col;
        c.lineWidth = 3;
        c.beginPath(); c.moveTo(sc.x1, sc.y1); c.lineTo(sc.x2, sc.y2); c.stroke();
        // Paper-cut fold pin dots
        c.fillStyle = PAL.paperCream;
        c.beginPath(); c.arc(sc.x1, sc.y1, 4.5, 0, TAU); c.arc(sc.x2, sc.y2, 4.5, 0, TAU); c.fill();
        c.restore();
      }

      // Museum gems
      for (const g of S.gems) {
        const bob = Math.sin(S.time * 4 + g.bob) * 3;
        const col = g.crown ? PAL.crown : PAL.gem;
        c.save();
        c.translate(g.x, g.y + bob);
        // Pedestal velvet ring
        c.strokeStyle = 'rgba(241,235,224,0.22)';
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(0, -bob, 16, 0, TAU); c.stroke();
        // Faceted diamond / crown polygon
        c.fillStyle = col;
        c.beginPath();
        if (g.crown) {
          c.moveTo(-12, 8); c.lineTo(-14, -6); c.lineTo(-5, 0); c.lineTo(0, -11);
          c.lineTo(5, 0); c.lineTo(14, -6); c.lineTo(12, 8);
        } else {
          c.moveTo(0, -12); c.lineTo(11, 0); c.lineTo(0, 12); c.lineTo(-11, 0);
        }
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.white;
        c.lineWidth = 1.8;
        c.stroke();
        c.restore();
      }

      // Players (sleek phantom silhouette in shadow; brightly exposed with alarm ring in light!)
      for (const p of S.players) {
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 15, 160);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 15, 160);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        const stealthAlpha = p.inLight || p.stun > 0 ? 1 : 0.42;

        c.save();
        // Exposure warning gauge when lit
        if (p.expose > 0.02) {
          const frac = clamp(p.expose / EXPOSE_LIMIT, 0, 1);
          c.strokeStyle = '#f87171';
          c.lineWidth = 4;
          c.beginPath();
          c.arc(px, py, PR + 9, -Math.PI * 0.5, -Math.PI * 0.5 + frac * TAU);
          c.stroke();
        }
        // Phantom cape silhouette
        c.globalAlpha = stealthAlpha;
        c.fillStyle = p.stun > 0 ? '#94a3b8' : col;
        c.beginPath(); c.arc(px, py, PR, 0, TAU); c.fill();
        c.strokeStyle = p.inLight ? '#fef08a' : PAL.paperCream;
        c.lineWidth = p.inLight ? 3 : 2;
        c.stroke();
        // Phantom domino mask eyes
        const ang = Math.atan2(p.fy, p.fx);
        c.save();
        c.translate(px, py);
        c.rotate(ang);
        c.fillStyle = '#090e1c';
        rr(2, -9, 9, 18, 4);
        c.fill();
        c.fillStyle = PAL.white;
        c.beginPath(); c.arc(6, -4, 2.2, 0, TAU); c.arc(6, 4, 2.2, 0, TAU); c.fill();
        c.restore();

        c.globalAlpha = 1;
        // Carried gem icon floating overhead
        if (p.carrying) {
          c.fillStyle = p.carrying.crown ? PAL.crown : PAL.gem;
          c.beginPath();
          c.moveTo(px, py - PR - 20); c.lineTo(px + 8, py - PR - 12);
          c.lineTo(px, py - PR - 4); c.lineTo(px - 8, py - PR - 12);
          c.closePath();
          c.fill();
          c.strokeStyle = PAL.white;
          c.lineWidth = 1.5;
          c.stroke();
        }
        // Subtle status tag
        c.fillStyle = p.inLight ? '#fde047' : (p.id === 1 ? PAL.p1Soft : PAL.p2Soft);
        c.font = `800 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(p.stun > 0 ? '定身!' : (p.inLight ? '曝光!' : `P${p.id}`), px, py - PR - (p.carrying ? 22 : 6));
        c.restore();
      }

      // Outer theater frame
      c.strokeStyle = '#334155';
      c.lineWidth = 5;
      c.strokeRect(-2.5, -2.5, AW + 5, AH + 5);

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
        c.strokeStyle = '#090e1c';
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
      c.fillStyle = 'rgba(15,23,42,0.92)';
      rr(bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = 'rgba(253,224,71,0.45)';
      c.lineWidth = 1.5;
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
      c.fillStyle = '#fde047';
      c.font = `800 ${Math.round(13 * u)}px ${FONT}`;
      c.fillText(`月夜博物馆 · 目标 ${T}分`, W * 0.5, by + bh * 0.5);

      c.fillStyle = '#050811';
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = '#cbd5e1';
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD潜行 + F/空格立影屏/近身抢宝  ｜  P2: IJKL/方向键 + O/回车立影屏/近身抢宝  ｜  暗影加速·灯光定身！', W * 0.5, H - L.bottom * 0.5);

      if (S.introCardT > 0 && S.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(S.introCardT, 0, 1) * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = 'rgba(9,14,28,0.94)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = '#fde047';
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#fde047';
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('影子窃贼 · Shadow Mimic Heist', W * 0.5, cy + 26 * u);
        c.fillStyle = PAL.paperCream;
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('躲避旋转探照灯！按 F/O 摆放纸雕影屏制造暗影通道，窃取宝石送回己方逃脱窗！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(5,8,17,0.78)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = '#111827';
        rr(mx, my, mw, mh, 14);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = winCol;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = '#fde047';
        c.font = `700 ${Math.round(12 * u)}px ${MONO}`;
        c.fillText('HEIST COMPLETE · 月夜怪盗决胜', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 怪盗得手！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.white;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = '#cbd5e1';
        c.fillText(`成功运宝: P1 ${p1.gemsStolen} 次  ｜  P2 ${p2.gemsStolen} 次`, W * 0.5, my + 148 * u);
        c.fillText(`立影屏: ${p1.screensDropped}/${p2.screensDropped}  ·  被照曝光: ${p1.busts}/${p2.busts}`, W * 0.5, my + 176 * u);

        const rbw = Math.min(240 * u, mw - 40);
        const rbh = 44 * u;
        const rbx = (W - rbw) * 0.5;
        const rby = my + mh - rbh - 22 * u;
        rematchRect = { x: rbx, y: rby, w: rbw, h: rbh };
        c.fillStyle = S.overGuard <= 0 ? winCol : '#64748b';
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
      if (e.code === 'KeyF' || e.code === 'Space') useAction(S.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') useAction(S.players[1]);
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
