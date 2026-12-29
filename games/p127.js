// p127 - 双人太空舱补漏大逃亡 (Hull Breach Panic)
// Visual Style: Industrial cyber-amber space station deck (工业赛博琥珀空间站)
// Palette: ['#14191f', '#f59e0b', '#ef4444', '#38bdf8', '#22c55e']
// Core mechanic: Shared starship survival! Meteors punch depressurizing hull breaches (sucking both astronauts toward vacuum!)
// and ignite plasma fires. Grab Arc Welder, Extinguisher, or O2 Canisters (WASD+F vs IJKL/Arrows+O) and survive 90s until Warp Jump!

export default {
  id: 'p127',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const LW = 1280;
    const LH = 720;
    const TAU = Math.PI * 2;
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
    const MONO = '"JetBrains Mono","SF Mono",Menlo,Consolas,monospace';
    const font = (px, w = 800, f = FONT) => `${w} ${Math.max(10, Math.round(px))}px ${f}`;

    const PAL = {
      space: '#070a0f',
      deck: '#161d26',
      deckAlt: '#1e2733',
      wall: '#334155',
      amber: '#f59e0b',
      red: '#ef4444',
      cyan: '#38bdf8',
      green: '#22c55e',
      fire: '#fb923c',
      white: '#f8fafc',
      p1: '#f59e0b',
      p2: '#38bdf8',
    };

    const TOOLS = {
      welder: { name: '焊枪', icon: '⚡', col: PAL.cyan },
      ext: { name: '灭火器', icon: '❄', col: PAL.red },
      o2: { name: '氧气瓶', icon: 'O₂', col: PAL.green },
    };

    const sm = (k, v, ms = 18, rst = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getTargetTime() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (cfg && cfg.targetScore > 0) return clamp(Math.round(cfg.targetScore), 25, 180);
      return 90;
    }

    function rr(g, x, y, w, h, r) {
      const k = Math.min(r, w * 0.5, h * 0.5);
      g.beginPath();
      g.moveTo(x + k, y);
      g.lineTo(x + w - k, y);
      g.quadraticCurveTo(x + w, y, x + w, y + k);
      g.lineTo(x + w, y + h - k);
      g.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
      g.lineTo(x + k, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - k);
      g.lineTo(x, y + k);
      g.quadraticCurveTo(x, y, x + k, y);
      g.closePath();
    }

    // Starship interior deck bounds & stations
    const DECK = { x: 96, y: 92, w: 1088, h: 556 };
    const LIFE_SUPPORT = { x: 640, y: 158, r: 46, label: '生命维持核心 (补O₂)' };
    const O2_DISPENSER = { x: 170, y: 586, r: 40, label: '氧气瓶柜' };

    // Deterministic starfield outside hull
    const stars = [];
    for (let i = 0; i < 72; i++) {
      stars.push({ x: (i * 193 + 17) % LW, y: (i * 137 + 29) % LH, s: 1 + (i % 2) * 1.4 });
    }

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function playWeld() {
      ctx.audio.playNoise(0.06, 0.14, 2400, 8200);
      ctx.audio.playTone(620, 0.05, 'sawtooth', 0.06, 860);
    }
    function playExtinguish() {
      ctx.audio.playNoise(0.07, 0.16, 1200, 4800);
    }
    function playImpact() {
      ctx.audio.playNoise(0.28, 0.38, 70, 1100);
      ctx.audio.playTone(115, 0.24, 'sawtooth', 0.24, 42);
    }
    function playFixed() {
      ctx.audio.playTone(587.33, 0.1, 'triangle', 0.18, 880);
    }
    function playO2Refill() {
      ctx.audio.playNoise(0.18, 0.16, 900, 3800);
      ctx.audio.playTone(440, 0.18, 'sine', 0.18, 660);
    }
    function playWarpWin() {
      [330, 440, 554.37, 659.25, 880].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.28, 'triangle', 0.18, f * 1.15), i * 85);
      });
    }

    function addCallout(text, x, y, color) {
      S.callouts.push({ text, x, y, color, life: 1.1, max: 1.1 });
      if (S.callouts.length > 8) S.callouts.shift();
    }
    function addSparks(x, y, col, n = 8) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = 70 + Math.random() * 170;
        S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, sz: 3 + Math.random() * 3, life: 0.35 + Math.random() * 0.25, max: 0.6 });
      }
      if (S.particles.length > 180) S.particles.splice(0, S.particles.length - 180);
    }

    function resetMatch() {
      const targetTime = getTargetTime();
      held.clear();
      S = {
        phase: 'play',
        won: false,
        time: 0,
        timeLeft: targetTime,
        targetTime,
        overT: 0,
        shake: 0,
        o2: 100,
        hull: 100,
        score: 0,
        breachesFixed: 0,
        firesFixed: 0,
        o2Refills: 0,
        p1: { id: 1, x: 470, y: 370, vx: 0, vy: 0, tool: 'welder', workSfx: 0, working: false },
        p2: { id: 2, x: 810, y: 370, vx: 0, vy: 0, tool: 'ext', workSfx: 0, working: false },
        groundTools: [
          { type: 'welder', x: 1110, y: 586 },
          { type: 'ext', x: 640, y: 586 },
        ],
        warnings: [], // incoming meteors
        crises: [],   // active 'breach' or 'fire'
        meteorCd: 1.8,
        particles: [],
        callouts: [],
        bannerT: 2.4,
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      ctx.setHudInfo(`太空补漏 · 跃迁倒计时 ${Math.ceil(S.timeLeft)}s · 氧气 ${Math.ceil(S.o2)}% · 船体 ${Math.ceil(S.hull)}%`);
    }

    function tapAction(p) {
      // 1. If carrying O2 canister and near Life Support -> refill O2!
      if (p.tool === 'o2' && Math.hypot(p.x - LIFE_SUPPORT.x, p.y - LIFE_SUPPORT.y) < 88) {
        p.tool = null;
        S.o2 = Math.min(100, S.o2 + 28);
        S.o2Refills += 1;
        S.score += 120;
        playO2Refill();
        addSparks(LIFE_SUPPORT.x, LIFE_SUPPORT.y, PAL.green, 14);
        addCallout('氧气注入 +28%!', LIFE_SUPPORT.x, LIFE_SUPPORT.y - 36, PAL.green);
        return;
      }

      // 2. If near a crisis matching held tool -> let hold-to-repair handle it (don't accidentally drop tool!)
      for (const cr of S.crises) {
        const need = cr.kind === 'breach' ? 'welder' : 'ext';
        if (p.tool === need && Math.hypot(p.x - cr.x, p.y - cr.y) < 76) return;
      }

      // 3. Pick up from O2 Dispenser
      if (Math.hypot(p.x - O2_DISPENSER.x, p.y - O2_DISPENSER.y) < 76) {
        if (p.tool && p.tool !== 'o2') {
          S.groundTools.push({ type: p.tool, x: p.x, y: p.y });
        }
        p.tool = 'o2';
        ctx.audio.playTone(540, 0.08, 'triangle', 0.16, 760);
        addCallout('拿起氧气瓶 O₂', O2_DISPENSER.x, O2_DISPENSER.y - 36, PAL.green);
        return;
      }

      // 4. Swap / Pick up nearest ground tool
      let bestIdx = -1;
      let bestD = 72;
      for (let i = 0; i < S.groundTools.length; i++) {
        const gt = S.groundTools[i];
        const dd = Math.hypot(p.x - gt.x, p.y - gt.y);
        if (dd < bestD) { bestD = dd; bestIdx = i; }
      }
      if (bestIdx >= 0) {
        const picked = S.groundTools.splice(bestIdx, 1)[0].type;
        if (p.tool && p.tool !== 'o2') {
          S.groundTools.push({ type: p.tool, x: p.x, y: p.y });
        }
        p.tool = picked;
        ctx.audio.playTone(620, 0.07, 'triangle', 0.15, 820);
        addCallout(`装备 ${TOOLS[picked].name}`, p.x, p.y - 34, TOOLS[picked].col);
        return;
      }

      // 5. Drop current tool onto deck (to hand off to partner!)
      if (p.tool) {
        if (p.tool !== 'o2') S.groundTools.push({ type: p.tool, x: p.x, y: p.y });
        p.tool = null;
        ctx.audio.playTone(360, 0.06, 'triangle', 0.12, 260);
      }
    }

    function updateAstronaut(p, dx, dy, actHeld, h) {
      const len = Math.hypot(dx, dy) || 1;
      const spd = p.tool === 'o2' ? 230 : 285;
      let tvx = dx ? (dx / len) * spd : 0;
      let tvy = dy ? (dy / len) * spd : 0;

      // Vacuum suction from all open Hull Breaches!
      for (const cr of S.crises) {
        if (cr.kind === 'breach') {
          const sx = cr.x - p.x;
          const sy = cr.y - p.y;
          const dd = Math.hypot(sx, sy);
          if (dd > 18 && dd < 310) {
            const pull = (1 - dd / 310) * 145;
            tvx += (sx / dd) * pull;
            tvy += (sy / dd) * pull;
          }
        }
      }

      p.vx = lerp(p.vx, tvx, 10 * h);
      p.vy = lerp(p.vy, tvy, 10 * h);
      p.x = clamp(p.x + p.vx * h, DECK.x + 28, DECK.x + DECK.w - 28);
      p.y = clamp(p.y + p.vy * h, DECK.y + 28, DECK.y + DECK.h - 28);

      // Hold action key to weld breach or extinguish fire!
      p.working = false;
      if (p.workSfx > 0) p.workSfx = Math.max(0, p.workSfx - h);
      if (actHeld && (p.tool === 'welder' || p.tool === 'ext')) {
        for (let i = S.crises.length - 1; i >= 0; i--) {
          const cr = S.crises[i];
          const need = cr.kind === 'breach' ? 'welder' : 'ext';
          if (p.tool === need && Math.hypot(p.x - cr.x, p.y - cr.y) < 78) {
            p.working = true;
            cr.prog += h * 68; // ~1.47s to repair solo, twice as fast if both help!
            if (p.workSfx <= 0) {
              p.workSfx = 0.14;
              if (cr.kind === 'breach') {
                playWeld();
                addSparks(cr.x, cr.y, PAL.cyan, 4);
              } else {
                playExtinguish();
                addSparks(cr.x, cr.y, PAL.white, 4);
              }
            }
            if (cr.prog >= 100) {
              const kind = cr.kind;
              const cx = cr.x;
              const cy = cr.y;
              S.crises.splice(i, 1);
              if (kind === 'breach') {
                S.breachesFixed += 1;
                S.score += 150;
                addCallout('破口焊封! +150', cx, cy - 26, PAL.cyan);
              } else {
                S.firesFixed += 1;
                S.score += 130;
                addCallout('火焰扑灭! +130', cx, cy - 26, PAL.amber);
              }
              addSparks(cx, cy, PAL.green, 14);
              playFixed();
            }
            break;
          }
        }
      }
    }

    function step(h) {
      S.time += h;
      if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - h);
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 30 * h);

      for (let i = S.particles.length - 1; i >= 0; i--) {
        const pt = S.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        if (pt.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.callouts.length - 1; i >= 0; i--) {
        const co = S.callouts[i];
        co.life -= h;
        co.y -= 26 * h;
        if (co.life <= 0) S.callouts.splice(i, 1);
      }

      if (S.phase === 'over') {
        S.overT += h;
        return;
      }

      S.timeLeft -= h;
      S.score += 6 * h;
      if (S.timeLeft <= 0) {
        S.timeLeft = 0;
        S.phase = 'over';
        S.won = true;
        S.overT = 0;
        S.score += Math.round(S.o2 * 5 + S.hull * 5);
        playWarpWin();
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('won');
        updateHud();
        return;
      }

      // Meteor spawns (escalates as warp countdown gets closer!)
      const progress = 1 - S.timeLeft / S.targetTime;
      S.meteorCd -= h;
      if (S.meteorCd <= 0 && S.crises.length + S.warnings.length < 6) {
        const kind = Math.random() < 0.52 ? 'breach' : 'fire';
        const wx = DECK.x + 110 + Math.random() * (DECK.w - 220);
        const wy = DECK.y + 110 + Math.random() * (DECK.h - 220);
        S.warnings.push({ x: wx, y: wy, kind, t: 1.5, max: 1.5 });
        ctx.audio.playTone(880, 0.08, 'square', 0.08, 660);
        S.meteorCd = Math.max(2.7, 5.4 - progress * 2.4);
      }

      // Update meteor warnings -> spawn crisis
      for (let i = S.warnings.length - 1; i >= 0; i--) {
        const w = S.warnings[i];
        w.t -= h;
        if (w.t <= 0) {
          S.crises.push({ kind: w.kind, x: w.x, y: w.y, prog: 0, age: 0 });
          S.shake = Math.max(S.shake, 10);
          playImpact();
          addSparks(w.x, w.y, w.kind === 'breach' ? PAL.cyan : PAL.fire, 14);
          addCallout(w.kind === 'breach' ? '⚠ 舱壁破洞失压!' : '🔥 舱内电弧起火!', w.x, w.y - 24, w.kind === 'breach' ? PAL.cyan : PAL.red);
          S.warnings.splice(i, 1);
        }
      }

      // Crises drain O2 and Hull
      let o2Drain = 0.65; // baseline breathing
      let hullDrain = 0;
      for (const cr of S.crises) {
        cr.age += h;
        if (cr.kind === 'breach') {
          o2Drain += 2.6;
          hullDrain += 0.45;
          if (Math.random() < 0.25) {
            const a = Math.random() * TAU;
            const d = 48 + Math.random() * 45;
            S.particles.push({
              x: cr.x + Math.cos(a) * d, y: cr.y + Math.sin(a) * d,
              vx: -Math.cos(a) * 140, vy: -Math.sin(a) * 140,
              col: 'rgba(186,230,253,0.75)', sz: 3, life: 0.3, max: 0.3,
            });
          }
        } else {
          hullDrain += 2.35;
          o2Drain += 0.7;
          if (Math.random() < 0.3) {
            S.particles.push({
              x: cr.x + (Math.random() - 0.5) * 28, y: cr.y,
              vx: (Math.random() - 0.5) * 30, vy: -70 - Math.random() * 50,
              col: PAL.fire, sz: 4, life: 0.4, max: 0.4,
            });
          }
        }
      }
      S.o2 = clamp(S.o2 - o2Drain * h, 0, 100);
      S.hull = clamp(S.hull - hullDrain * h, 0, 100);

      if (S.o2 <= 0 || S.hull <= 0) {
        S.phase = 'over';
        S.won = false;
        S.overT = 0;
        S.shake = 18;
        playImpact();
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('gameover');
        updateHud();
        return;
      }

      // Astronaut movement & repairs
      updateAstronaut(
        S.p1,
        (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0),
        (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0),
        held.has('KeyF') || held.has('Space'),
        h
      );
      updateAstronaut(
        S.p2,
        ((held.has('ArrowRight') || held.has('KeyL')) ? 1 : 0) - ((held.has('ArrowLeft') || held.has('KeyJ')) ? 1 : 0),
        ((held.has('ArrowDown') || held.has('KeyK')) ? 1 : 0) - ((held.has('ArrowUp') || held.has('KeyI')) ? 1 : 0),
        held.has('Enter') || held.has('NumpadEnter') || held.has('KeyO'),
        h
      );

      ctx.reportScore(Math.round(S.score));
      updateHud();
    }

    function drawToolIcon(type, x, y, r = 16) {
      const t = TOOLS[type];
      if (!t) return;
      c.save();
      c.fillStyle = '#0f172a';
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.strokeStyle = t.col;
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = t.col;
      c.font = font(r * 0.92, 900);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(t.icon, x, y + 1);
      c.restore();
    }

    function drawAstronaut(p, col, tag) {
      const sx = sm(p.id === 1 ? 'a1_x' : 'a2_x', p.x, 18, 220);
      const sy = sm(p.id === 1 ? 'a1_y' : 'a2_y', p.y, 18, 220);
      c.save();
      c.translate(sx, sy);

      // EVA suit body
      c.fillStyle = '#e2e8f0';
      rr(c, -17, -15, 34, 34, 11);
      c.fill();
      c.strokeStyle = col;
      c.lineWidth = 3.5;
      c.stroke();

      // Visor helmet
      c.fillStyle = '#0f172a';
      rr(c, -11, -11, 22, 13, 6);
      c.fill();
      c.fillStyle = col;
      c.fillRect(-7, -8, 10, 4);

      // Tool held
      if (p.tool) {
        drawToolIcon(p.tool, 24, 2, 15);
      }

      if (p.working) {
        c.strokeStyle = PAL.amber;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, 28 + Math.sin(S.time * 24) * 3, 0, TAU);
        c.stroke();
      }

      c.fillStyle = col;
      c.font = font(12, 900);
      c.textAlign = 'center';
      c.fillText(tag, 0, -25);
      c.restore();
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = PAL.space;
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      if (S.shake > 0.1) {
        c.translate(Math.sin(S.time * 89) * S.shake, Math.cos(S.time * 71) * S.shake);
      }

      // Deep Starfield + Warp speedlines near end!
      const warpFactor = clamp((15 - S.timeLeft) / 15, 0, 1);
      for (const st of stars) {
        const sx = ((st.x - S.time * (30 + warpFactor * 600)) % LW + LW) % LW;
        c.fillStyle = warpFactor > 0.2 ? PAL.cyan : 'rgba(248,250,252,0.7)';
        c.fillRect(sx, st.y, st.s + warpFactor * 26, st.s);
      }

      // Starship Outer Hull Plating & Cyber-Amber Trim
      c.fillStyle = PAL.deck;
      rr(c, DECK.x, DECK.y, DECK.w, DECK.h, 24);
      c.fill();
      c.strokeStyle = PAL.amber;
      c.lineWidth = 5;
      c.stroke();

      // Deck metal floor grid & 3 compartment markings
      c.strokeStyle = PAL.deckAlt;
      c.lineWidth = 2;
      for (let x = DECK.x + 64; x < DECK.x + DECK.w; x += 64) {
        c.beginPath(); c.moveTo(x, DECK.y); c.lineTo(x, DECK.y + DECK.h); c.stroke();
      }
      for (let y = DECK.y + 64; y < DECK.y + DECK.h; y += 64) {
        c.beginPath(); c.moveTo(DECK.x, y); c.lineTo(DECK.x + DECK.w, y); c.stroke();
      }

      // Compartment divider strips with wide open walkways
      c.fillStyle = PAL.wall;
      c.fillRect(445, DECK.y + 4, 16, 130);
      c.fillRect(445, DECK.y + DECK.h - 134, 16, 130);
      c.fillRect(820, DECK.y + 4, 16, 130);
      c.fillRect(820, DECK.y + DECK.h - 134, 16, 130);

      // Floor decals
      c.fillStyle = 'rgba(245,158,11,0.12)';
      c.font = font(28, 900, MONO);
      c.textAlign = 'center';
      c.fillText('BAY-A · 气闸舱', 270, 370);
      c.fillText('CORE · 反应堆中枢', 640, 370);
      c.fillText('BAY-B · 跃迁舰桥', 1005, 370);

      // Life Support Generator
      c.fillStyle = '#0f2922';
      c.beginPath(); c.arc(LIFE_SUPPORT.x, LIFE_SUPPORT.y, LIFE_SUPPORT.r, 0, TAU); c.fill();
      c.strokeStyle = PAL.green;
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = PAL.green;
      c.font = font(14, 900);
      c.textAlign = 'center';
      c.fillText('生命维持核心', LIFE_SUPPORT.x, LIFE_SUPPORT.y - 4);
      c.font = font(12, 700);
      c.fillText('投入 O₂ 补氧', LIFE_SUPPORT.x, LIFE_SUPPORT.y + 16);

      // O2 Dispenser
      c.fillStyle = '#0f2922';
      rr(c, O2_DISPENSER.x - 56, O2_DISPENSER.y - 30, 112, 60, 10);
      c.fill();
      c.strokeStyle = PAL.green;
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = PAL.green;
      c.font = font(14, 900);
      c.fillText('🫧 氧气瓶柜', O2_DISPENSER.x, O2_DISPENSER.y + 4);

      // Ground Tools
      for (const gt of S.groundTools) {
        drawToolIcon(gt.type, gt.x, gt.y, 18);
        c.fillStyle = PAL.white;
        c.font = font(12, 700);
        c.textAlign = 'center';
        c.fillText(TOOLS[gt.type].name, gt.x, gt.y + 28);
      }

      // Meteor impact warnings
      for (const w of S.warnings) {
        const prog = 1 - w.t / w.max;
        c.save();
        c.strokeStyle = PAL.red;
        c.lineWidth = 3;
        c.beginPath(); c.arc(w.x, w.y, 44 * (1 - prog * 0.4), 0, TAU); c.stroke();
        c.fillStyle = 'rgba(239,68,68,0.22)';
        c.beginPath(); c.arc(w.x, w.y, 44 * prog, 0, TAU); c.fill();
        c.fillStyle = PAL.amber;
        c.font = font(13, 900);
        c.textAlign = 'center';
        c.fillText('⚠ 陨石逼近', w.x, w.y - 48);
        c.restore();
      }

      // Active Crises (Hull Breaches & Plasma Fires)
      for (const cr of S.crises) {
        c.save();
        c.translate(cr.x, cr.y);
        if (cr.kind === 'breach') {
          // Vacuum tear exposing deep space + swirling suction ring
          c.fillStyle = '#020617';
          c.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * TAU;
            const r = k % 2 === 0 ? 30 : 16;
            if (k === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          c.closePath(); c.fill();
          c.strokeStyle = PAL.cyan;
          c.lineWidth = 3;
          c.stroke();
          c.strokeStyle = 'rgba(56,189,248,0.4)';
          c.lineWidth = 2;
          c.beginPath(); c.arc(0, 0, 44 + Math.sin(S.time * 12) * 5, 0, TAU); c.stroke();
          c.fillStyle = PAL.cyan;
          c.font = font(12, 900);
          c.textAlign = 'center';
          c.fillText('⚡需焊枪', 0, 44);
        } else {
          // Roaring Plasma Fire
          const flick = Math.sin(S.time * 22 + cr.x) * 5;
          c.fillStyle = PAL.red;
          c.beginPath(); c.arc(0, 4, 26, 0, TAU); c.fill();
          c.fillStyle = PAL.fire;
          c.beginPath();
          c.moveTo(-20, 8); c.quadraticCurveTo(-8, -28 + flick, 0, -34 - flick);
          c.quadraticCurveTo(10, -24, 20, 8);
          c.closePath(); c.fill();
          c.fillStyle = '#fef08a';
          c.beginPath(); c.arc(0, 2, 11, 0, TAU); c.fill();
          c.fillStyle = PAL.fire;
          c.font = font(12, 900);
          c.textAlign = 'center';
          c.fillText('❄需灭火器', 0, 44);
        }
        // Repair progress ring
        if (cr.prog > 0) {
          c.strokeStyle = PAL.green;
          c.lineWidth = 5;
          c.beginPath();
          c.arc(0, 0, 36, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * clamp(cr.prog / 100, 0, 1));
          c.stroke();
        }
        c.restore();
      }

      // Astronauts
      drawAstronaut(S.p1, PAL.p1, 'P1');
      drawAstronaut(S.p2, PAL.p2, 'P2');

      // Particles & Callouts
      for (const pt of S.particles) {
        c.fillStyle = pt.col;
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillRect(pt.x - pt.sz * 0.5, pt.y - pt.sz * 0.5, pt.sz, pt.sz);
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.max, 0, 1);
        c.font = font(20, 900);
        c.textAlign = 'center';
        c.strokeStyle = '#070a0f';
        c.lineWidth = 5;
        c.strokeText(co.text, co.x, co.y);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }

      drawHud();

      if (S.bannerT > 0) {
        c.save();
        c.globalAlpha = clamp(S.bannerT, 0, 1);
        c.fillStyle = 'rgba(7,10,15,0.92)';
        rr(c, LW * 0.5 - 330, 108, 660, 88, 10);
        c.fill();
        c.strokeStyle = PAL.amber;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.amber;
        c.font = font(28, 900);
        c.textAlign = 'center';
        c.fillText('太空舱补漏大逃亡 · 撑到跃迁!', LW * 0.5, 142);
        c.fillStyle = PAL.white;
        c.font = font(15, 700);
        c.fillText('焊枪⚡补破洞 · 灭火器❄扑火焰 · 氧气瓶O₂投生命核心 · 按住F/O持续作业!', LW * 0.5, 174);
        c.restore();
      }

      if (S.phase === 'over') drawOverCard();
      c.restore();
    }

    function drawHud() {
      c.fillStyle = '#0c1118';
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.amber;
      c.fillRect(0, 54, LW, 2);

      // O2 & Hull gauges (left)
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.font = font(14, 900);
      c.fillStyle = PAL.green;
      c.fillText(`O₂ ${Math.ceil(S.o2)}%`, 20, 28);
      c.fillStyle = '#1e293b';
      rr(c, 88, 18, 130, 20, 5); c.fill();
      c.fillStyle = S.o2 < 25 ? PAL.red : PAL.green;
      rr(c, 88, 18, 130 * (S.o2 / 100), 20, 5); c.fill();

      c.fillStyle = PAL.amber;
      c.fillText(`船体 ${Math.ceil(S.hull)}%`, 238, 28);
      c.fillStyle = '#1e293b';
      rr(c, 318, 18, 130, 20, 5); c.fill();
      c.fillStyle = S.hull < 25 ? PAL.red : PAL.amber;
      rr(c, 318, 18, 130 * (S.hull / 100), 20, 5); c.fill();

      // Center Warp Countdown
      c.textAlign = 'center';
      c.fillStyle = S.timeLeft < 15 ? PAL.cyan : PAL.amber;
      c.font = font(26, 900, MONO);
      c.fillText(`WARP T-${S.timeLeft.toFixed(1)}s`, LW * 0.5, 29);

      // Right Score & Crisis count
      c.textAlign = 'right';
      c.fillStyle = PAL.white;
      c.font = font(16, 900);
      c.fillText(`待修危机: ${S.crises.length}  ·  得分 ${Math.round(S.score)}`, LW - 24, 28);

      // Bottom strip
      c.fillStyle = '#0c1118';
      c.fillRect(0, LH - 38, LW, 38);
      c.font = font(14, 700);
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText(`P1: WASD移动 · 点按F拾放工具 · 长按F修复 [${S.p1.tool ? TOOLS[S.p1.tool].name : '空手'}]`, 24, LH - 19);
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.fillText(`P2: IJKL/方向键移动 · 点按O拾放 · 长按O修复 [${S.p2.tool ? TOOLS[S.p2.tool].name : '空手'}]`, LW - 24, LH - 19);
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(7,10,15,0.82)';
      c.fillRect(0, 0, LW, LH);
      const cw = 540;
      const ch = 330;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = '#141c27';
      rr(c, cx, cy, cw, ch, 12);
      c.fill();
      c.strokeStyle = S.won ? PAL.cyan : PAL.red;
      c.lineWidth = 5;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = S.won ? PAL.cyan : PAL.red;
      c.font = font(36, 900);
      c.fillText(S.won ? '跃迁启动 · 成功脱险!' : (S.o2 <= 0 ? '舱室断氧 · 逃亡失败' : '船体解体 · 逃亡失败'), LW * 0.5, cy + 68);
      c.fillStyle = PAL.white;
      c.font = font(18, 700);
      c.fillText(`焊封破口: ${S.breachesFixed}处  ·  扑灭火焰: ${S.firesFixed}处  ·  补氧: ${S.o2Refills}次`, LW * 0.5, cy + 132);
      c.fillText(`最终得分: ${Math.round(S.score)}`, LW * 0.5, cy + 172);

      const bw = 240;
      const bh = 46;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 80;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? PAL.amber : '#475569';
      rr(c, bx, by, bw, bh, 8);
      c.fill();
      c.fillStyle = '#070a0f';
      c.font = font(20, 900);
      c.fillText('再次启航 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
      c.restore();
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault?.();
      held.add(e.code);
      if (e.repeat || !S) return;
      if (S.phase === 'over' && S.overT > 0.5) {
        if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') {
          resetMatch();
        }
        return;
      }
      if (S.phase !== 'play') return;
      if (e.code === 'KeyF' || e.code === 'Space') tapAction(S.p1);
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') tapAction(S.p2);
    }, 'keydown');
    ctx.onKey((e) => { held.delete(e.code); }, 'keyup');

    const onPointerDown = (e) => {
      if (!S || S.phase !== 'over' || S.overT <= 0.5) return;
      const rect = view.canvas.getBoundingClientRect();
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;
      const px = (e.clientX - rect.left - ox) / scale;
      const py = (e.clientY - rect.top - oy) / scale;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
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
      const clamped = Math.min(0.05, Math.max(0.001, dt));
      const n = clamped > 0.018 ? Math.ceil(clamped / (1 / 60)) : 1;
      const h = clamped / n;
      for (let i = 0; i < n; i++) step(h);
      render();
    });

    const cleanup = () => {
      held.clear();
      S = null;
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
