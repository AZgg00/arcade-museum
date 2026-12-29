// p115 - 传送带工厂大战 (Conveyor Chaos Factory)
// Visual Style: 包豪斯黄黑工业工厂 (Bauhaus Yellow-Black Industrial Factory Floor)
// Palette: ['#1c1e21', '#f2c94c', '#ebe6da', '#d93829', '#1f6feb']

export default {
  id: 'p115',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      floor: '#1c1e21',
      plate: '#26292e',
      belt: '#353941',
      beltEdge: '#121417',
      yellow: '#f2c94c',
      yellowDeep: '#c79c1d',
      cream: '#ebe6da',
      p1: '#e03e2d',
      p1Soft: 'rgba(224, 62, 45, 0.25)',
      p2: '#2274e5',
      p2Soft: 'rgba(34, 116, 229, 0.25)',
      gold: '#ffd147',
      plat: '#94f2ff',
      bomb: '#ff3b30',
      incin: '#ff7a29',
      ink: '#f5f2e9',
      inkSoft: '#a2a7b0',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Arial Black",sans-serif';

    const DEFAULT_TARGET = 15;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (!cfg) return DEFAULT_TARGET;
      if (cfg.targetScore > 0) return cfg.targetScore;
      if (cfg.target > 0) return cfg.target;
      return DEFAULT_TARGET;
    }

    const FW = 1280;
    const FH = 720;
    const ROUND_TIME = 75;
    const STEP = 1 / 60;

    // Interlocking Bauhaus Conveyor DAG (zero infinite loops, 8 flip-able Diverter Junctions!)
    const NODES = {
      S0: { id: 'S0', x: 340, y: 120, kind: 'spawn', out: ['J0'] },
      S1: { id: 'S1', x: 640, y: 112, kind: 'spawn', out: ['J1'] },
      S2: { id: 'S2', x: 940, y: 120, kind: 'spawn', out: ['J2'] },
      J0: { id: 'J0', x: 340, y: 236, kind: 'gate', out: ['J3', 'J4'], def: 0 },
      J1: { id: 'J1', x: 640, y: 236, kind: 'gate', out: ['J4', 'J5'], def: 0 },
      J2: { id: 'J2', x: 940, y: 236, kind: 'gate', out: ['J5', 'J6'], def: 1 },
      J3: { id: 'J3', x: 215, y: 382, kind: 'gate', out: ['BIN1', 'INC1'], def: 0 },
      J4: { id: 'J4', x: 470, y: 382, kind: 'gate', out: ['BIN1', 'J7'], def: 0 },
      J5: { id: 'J5', x: 810, y: 382, kind: 'gate', out: ['J7', 'BIN2'], def: 1 },
      J6: { id: 'J6', x: 1065, y: 382, kind: 'gate', out: ['INC2', 'BIN2'], def: 1 },
      J7: { id: 'J7', x: 640, y: 492, kind: 'gate', out: ['BIN1', 'BIN2'], def: 0 },
      BIN1: { id: 'BIN1', x: 255, y: 586, kind: 'bin', owner: 1 },
      BIN2: { id: 'BIN2', x: 1025, y: 586, kind: 'bin', owner: 2 },
      INC1: { id: 'INC1', x: 92, y: 498, kind: 'incin' },
      INC2: { id: 'INC2', x: 1188, y: 498, kind: 'incin' },
    };
    const GATE_IDS = ['J0', 'J1', 'J2', 'J3', 'J4', 'J5', 'J6', 'J7'];
    const SPAWN_IDS = ['S0', 'S1', 'S2'];
    const BELTS = [];
    for (const key of Object.keys(NODES)) {
      const n = NODES[key];
      if (!n.out) continue;
      for (let i = 0; i < n.out.length; i++) {
        BELTS.push({ from: key, to: n.out[i], idx: i });
      }
    }

    const VM = { ox: 0, oy: 0, s: 1 };
    function computeVM() {
      const s = Math.max(0.1, Math.min(W / FW, H / FH));
      VM.s = s;
      VM.ox = (W - FW * s) * 0.5;
      VM.oy = (H - FH * s) * 0.5;
    }
    const sm = (k, v, step = 18, reset = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, step, reset) : v);

    const held = new Set();
    let state = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    function playSwitchClank() {
      ctx.audio.playNoise(0.045, 0.22, 600, 3200);
      ctx.audio.playTone(320, 0.08, 'square', 0.14, 180);
      ctx.setTimeout(() => ctx.audio.playTone(540, 0.06, 'triangle', 0.12), 30);
    }
    function playScoreGear(val, isP1) {
      const base = isP1 ? 523 : 440;
      ctx.audio.playTone(base, 0.1, 'triangle', 0.18, base * 1.25);
      if (val >= 3) {
        [1.25, 1.5, 2].forEach((m, i) => ctx.setTimeout(() => ctx.audio.playTone(base * m, 0.14, 'sine', 0.16), 55 * (i + 1)));
      }
    }
    function playBombBoom() {
      ctx.audio.playNoise(0.28, 0.38, 80, 950);
      ctx.audio.playTone(115, 0.28, 'sawtooth', 0.25, 36);
    }
    function playIncin() {
      ctx.audio.playNoise(0.12, 0.16, 1200, 4800);
      ctx.audio.playTone(260, 0.1, 'sine', 0.12, 120);
    }
    function playWin() {
      [440, 554.37, 659.25, 880, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.2, 'triangle', 0.18), i * 85);
      });
    }

    function addSpark(x, y, col, n = 10, spd = 150, r = 4) {
      for (let i = 0; i < n; i++) {
        if (state.particles.length > 260) state.particles.shift();
        const a = Math.random() * TAU;
        const v = spd * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.32 + Math.random() * 0.35, max: 0.68, col, r: r * (0.6 + Math.random() * 0.7),
        });
      }
    }

    function addCallout(text, x, y, col) {
      state.callouts.push({ text, x, y, col, life: 1.05, max: 1.05 });
      if (state.callouts.length > 14) state.callouts.shift();
    }

    function makeForeman(id) {
      return {
        id,
        name: id === 1 ? 'P1 红帽工长' : 'P2 蓝帽工长',
        color: id === 1 ? PAL.p1 : PAL.p2,
        x: id === 1 ? 410 : 870,
        y: 340,
        vx: 0,
        vy: 0,
        heading: id === 1 ? 0 : Math.PI,
        score: 0,
        flipCd: 0,
        pulse: 0,
        stats: { gears: 0, cores: 0, flips: 0, bombsHit: 0, bombsDumped: 0 },
      };
    }

    function updateHud() {
      if (!state) return;
      const p1 = state.players[0], p2 = state.players[1];
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 目标${getTargetScore()} · ${Math.ceil(state.timeLeft)}s`);
    }

    function resetMatch() {
      held.clear();
      const gates = {};
      for (const id of GATE_IDS) {
        gates[id] = { sel: NODES[id].def, flash: 0, lastBy: 0 };
      }
      state = {
        phase: 'play',
        time: 0,
        timeLeft: ROUND_TIME,
        spawnCd: 0.6,
        nextItemId: 1,
        overT: 0,
        winner: 0,
        reason: '',
        shake: 0,
        cardT: 3.6,
        gates,
        items: [],
        players: [makeForeman(1), makeForeman(2)],
        particles: [],
        callouts: [],
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function spawnItem() {
      const spId = SPAWN_IDS[Math.floor(Math.random() * SPAWN_IDS.length)];
      const roll = Math.random();
      const kind = roll < 0.27 ? 'bomb' : roll < 0.43 ? 'core' : 'gear';
      const src = NODES[spId];
      const dst = NODES[src.out[0]];
      state.items.push({
        id: state.nextItemId++,
        kind,
        from: spId,
        to: dst.id,
        t: 0,
        x: src.x,
        y: src.y,
        rot: 0,
        fuse: 9.0,
      });
    }

    function triggerFlip(p) {
      if (!state || state.phase !== 'play' || p.flipCd > 0) return;
      // Find nearest diverter gate within 86px
      let bestId = null;
      let bestD = 88;
      for (const gid of GATE_IDS) {
        const nd = NODES[gid];
        const d = dist(p.x, p.y, nd.x, nd.y);
        if (d < bestD) { bestD = d; bestId = gid; }
      }
      if (!bestId) {
        // Check pneumatic bump on rival foreman if very close
        const rival = state.players[p.id === 1 ? 1 : 0];
        if (dist(p.x, p.y, rival.x, rival.y) < 58) {
          const ang = Math.atan2(rival.y - p.y, rival.x - p.x);
          rival.vx += Math.cos(ang) * 340;
          rival.vy += Math.sin(ang) * 340;
          p.flipCd = 0.35;
          addSpark((p.x + rival.x) * 0.5, (p.y + rival.y) * 0.5, PAL.yellow, 10, 140, 3.5);
          playSwitchClank();
        }
        return;
      }

      const g = state.gates[bestId];
      g.sel = 1 - g.sel;
      g.flash = 1;
      g.lastBy = p.id;
      p.flipCd = 0.22;
      p.pulse = 1;
      p.stats.flips++;
      const nd = NODES[bestId];
      addSpark(nd.x, nd.y, PAL.yellow, 12, 130, 3.5);
      addCallout('切换道岔!', nd.x, nd.y - 30, p.color);
      playSwitchClank();
    }

    function finishMatch(winner, reason) {
      if (state.phase === 'matchover') return;
      state.phase = 'matchover';
      state.winner = winner;
      state.reason = reason;
      state.overT = 0;
      ctx.reportScore(Math.max(state.players[0].score, state.players[1].score));
      ctx.reportState('won');
      updateHud();
      playWin();
    }

    function stepSim(h) {
      if (!state) return;
      state.time += h;
      if (state.cardT > 0) state.cardT = Math.max(0, state.cardT - h);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 22);

      if (state.phase === 'matchover') {
        state.overT += h;
        updateVfx(h);
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      const overdrive = state.timeLeft <= 25;
      const beltSpeed = overdrive ? 185 : 138;
      const spawnInterval = overdrive ? 1.05 : 1.48;

      state.spawnCd -= h;
      if (state.spawnCd <= 0 && state.items.length < 18) {
        spawnItem();
        state.spawnCd = spawnInterval;
      }

      for (const gid of GATE_IDS) {
        state.gates[gid].flash = Math.max(0, state.gates[gid].flash - h * 3);
      }

      // Move Foremen smoothly
      const RUN = 370;
      for (const p of state.players) {
        p.flipCd = Math.max(0, p.flipCd - h);
        p.pulse = Math.max(0, p.pulse - h * 3.5);
        let ix = 0, iy = 0;
        if (p.id === 1) {
          if (held.has('KeyA')) ix -= 1;
          if (held.has('KeyD')) ix += 1;
          if (held.has('KeyW')) iy -= 1;
          if (held.has('KeyS')) iy += 1;
        } else {
          if (held.has('ArrowLeft') || held.has('KeyJ')) ix -= 1;
          if (held.has('ArrowRight') || held.has('KeyL')) ix += 1;
          if (held.has('ArrowUp') || held.has('KeyI')) iy -= 1;
          if (held.has('ArrowDown') || held.has('KeyK')) iy += 1;
        }
        const len = Math.hypot(ix, iy);
        if (len > 0) { ix /= len; iy /= len; p.heading = Math.atan2(iy, ix); }
        const k = 1 - Math.exp(-15 * h);
        p.vx += (ix * RUN - p.vx) * k;
        p.vy += (iy * RUN - p.vy) * k;
        p.x = clamp(p.x + p.vx * h, 70, FW - 70);
        p.y = clamp(p.y + p.vy * h, 100, FH - 62);
      }

      // Advance conveyor items
      const target = getTargetScore();
      const p1 = state.players[0], p2 = state.players[1];

      for (let i = state.items.length - 1; i >= 0; i--) {
        const it = state.items[i];
        const a = NODES[it.from];
        const b = NODES[it.to];
        const segLen = Math.max(1, dist(a.x, a.y, b.x, b.y));
        it.t += (beltSpeed / segLen) * h;
        it.rot += h * (it.kind === 'bomb' ? 2.2 : 3.8);
        if (it.kind === 'bomb') it.fuse -= h;

        if (it.t >= 1) {
          if (b.kind === 'gate') {
            const g = state.gates[b.id];
            it.from = b.id;
            it.to = b.out[g.sel];
            it.t = it.t - 1;
          } else if (b.kind === 'bin') {
            const owner = state.players[b.owner - 1];
            if (it.kind === 'bomb') {
              owner.score = Math.max(0, owner.score - 2);
              owner.stats.bombsHit++;
              state.shake = Math.max(state.shake, 11);
              addSpark(b.x, b.y, PAL.bomb, 26, 230, 5.5);
              addSpark(b.x, b.y, PAL.yellow, 14, 180, 4);
              addCallout('废料炸弹 -2!', b.x, b.y - 34, PAL.bomb);
              playBombBoom();
            } else {
              const pts = it.kind === 'core' ? 3 : 1;
              owner.score += pts;
              if (it.kind === 'core') owner.stats.cores++;
              else owner.stats.gears++;
              addSpark(b.x, b.y, it.kind === 'core' ? PAL.plat : PAL.gold, it.kind === 'core' ? 22 : 12, 160, 4.5);
              addCallout(it.kind === 'core' ? '白金核心 +3!' : '+1 金齿轮', b.x, b.y - 34, it.kind === 'core' ? PAL.plat : PAL.gold);
              playScoreGear(pts, owner.id === 1);
            }
            state.items.splice(i, 1);
            ctx.reportScore(Math.max(p1.score, p2.score));
            updateHud();
            if (owner.score >= target) {
              finishMatch(owner.id, `率先装配满 ${target} 产值!`);
              return;
            }
            continue;
          } else if (b.kind === 'incin') {
            if (it.kind === 'bomb') {
              const saver = b.id === 'INC1' ? p1 : p2;
              saver.stats.bombsDumped++;
              addCallout('安全焚毁!', b.x, b.y - 24, PAL.incin);
            }
            addSpark(b.x, b.y, PAL.incin, 12, 120, 4);
            playIncin();
            state.items.splice(i, 1);
            continue;
          }
        }
        const na = NODES[it.from];
        const nb = NODES[it.to];
        it.x = lerp(na.x, nb.x, clamp(it.t, 0, 1));
        it.y = lerp(na.y, nb.y, clamp(it.t, 0, 1));
      }

      if (state.timeLeft <= 0) {
        finishMatch(p1.score >= p2.score ? 1 : 2, '工厂铃响 · 总产值胜出!');
      }

      updateVfx(h);
    }

    function updateVfx(h) {
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vx *= Math.max(0, 1 - 4 * h);
        pt.vy *= Math.max(0, 1 - 4 * h);
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].life -= h;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }
    }

    // ---- Rendering (Bauhaus Yellow-Black Factory) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawBelt(b) {
      const a = NODES[b.from];
      const dst = NODES[b.to];
      const active = a.kind === 'spawn' || (state.gates[a.id] && state.gates[a.id].sel === b.idx);
      const ang = Math.atan2(dst.y - a.y, dst.x - a.x);
      const len = dist(a.x, a.y, dst.x, dst.y);

      c.save();
      c.translate(a.x, a.y);
      c.rotate(ang);
      // Outer belt rail
      c.fillStyle = PAL.beltEdge;
      c.fillRect(0, -21, len, 42);
      // Rubber belt surface
      c.fillStyle = active ? '#3c424c' : '#262930';
      c.fillRect(0, -16, len, 32);

      // Animated Bauhaus chevron tread
      const spd = state.timeLeft <= 25 ? 185 : 138;
      const offset = (state.time * (active ? spd : 22)) % 34;
      c.strokeStyle = active ? PAL.yellow : 'rgba(242, 201, 76, 0.18)';
      c.lineWidth = active ? 3 : 2;
      for (let x = offset; x < len - 12; x += 34) {
        c.beginPath();
        c.moveTo(x - 7, -9);
        c.lineTo(x + 4, 0);
        c.lineTo(x - 7, 9);
        c.stroke();
      }
      c.restore();
    }

    function drawGearItem(x, y, rot, col, teeth, r) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.fillStyle = col;
      c.beginPath();
      for (let k = 0; k < teeth * 2; k++) {
        const a = (k / (teeth * 2)) * TAU;
        const rad = k % 2 === 0 ? r : r * 0.72;
        if (k === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = '#1c1e21';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#1c1e21';
      c.beginPath(); c.arc(0, 0, r * 0.34, 0, TAU); c.fill();
      c.restore();
    }

    function render() {
      c.save();
      c.fillStyle = PAL.floor;
      c.fillRect(0, 0, W, H);
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 79) * state.shake, Math.cos(state.time * 91) * state.shake);
      }

      // Bauhaus geometric concrete floor plates & hazard stripes
      c.fillStyle = PAL.plate;
      c.fillRect(36, 78, FW - 72, FH - 118);
      c.strokeStyle = 'rgba(255,255,255,0.05)';
      c.lineWidth = 1.5;
      for (let gx = 120; gx < FW - 60; gx += 120) {
        c.beginPath(); c.moveTo(gx, 78); c.lineTo(gx, FH - 40); c.stroke();
      }
      // Bold Bauhaus red & blue wing stripes behind collector bins
      c.fillStyle = PAL.p1Soft;
      c.fillRect(36, 520, 420, 155);
      c.fillStyle = PAL.p2Soft;
      c.fillRect(FW - 456, 520, 420, 155);

      // Draw all Conveyor Belts
      for (const b of BELTS) drawBelt(b);

      // Draw Drop Chutes (S0..S2)
      for (const sid of SPAWN_IDS) {
        const nd = NODES[sid];
        c.fillStyle = PAL.yellow;
        rr(nd.x - 36, nd.y - 22, 72, 42, 6);
        c.fill();
        c.strokeStyle = '#111';
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = '#111';
        c.font = `900 13px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('送料口', nd.x, nd.y);
      }

      // Draw Side Incinerators
      for (const iid of ['INC1', 'INC2']) {
        const nd = NODES[iid];
        c.fillStyle = '#2d1c16';
        rr(nd.x - 42, nd.y - 28, 84, 56, 8);
        c.fill();
        c.strokeStyle = PAL.incin;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.incin;
        c.font = `900 13px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('🔥 焚毁炉', nd.x, nd.y);
      }

      // Draw Collector Bins (P1 & P2)
      for (const bid of ['BIN1', 'BIN2']) {
        const nd = NODES[bid];
        const col = nd.owner === 1 ? PAL.p1 : PAL.p2;
        const sc = state.players[nd.owner - 1].score;
        c.fillStyle = '#14161a';
        rr(nd.x - 86, nd.y - 38, 172, 76, 10);
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 4;
        c.stroke();
        c.fillStyle = col;
        c.font = `900 17px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${nd.owner} 成品仓`, nd.x, nd.y - 12);
        c.fillStyle = PAL.cream;
        c.font = `900 26px ${FONT}`;
        c.fillText(`${sc} 分`, nd.x, nd.y + 17);
      }

      // Draw 8 Diverter Gate Junctions (with rotating steel arm showing active branch!)
      for (const gid of GATE_IDS) {
        const nd = NODES[gid];
        const g = state.gates[gid];
        const dst = NODES[nd.out[g.sel]];
        const ang = Math.atan2(dst.y - nd.y, dst.x - nd.x);

        c.fillStyle = '#121417';
        c.beginPath(); c.arc(nd.x, nd.y, 28, 0, TAU); c.fill();
        c.strokeStyle = g.flash > 0.1 ? '#ffffff' : PAL.yellow;
        c.lineWidth = g.flash > 0.1 ? 4.5 : 3;
        c.stroke();

        // Directional pointer wedge
        c.save();
        c.translate(nd.x, nd.y);
        c.rotate(ang);
        c.fillStyle = PAL.yellow;
        c.beginPath();
        c.moveTo(22, 0);
        c.lineTo(-10, -11);
        c.lineTo(-4, 0);
        c.lineTo(-10, 11);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Draw Conveyor Items (Gold Gears, Platinum Cores, Ticking Bombs)
      for (let i = 0; i < state.items.length; i++) {
        const it = state.items[i];
        const ix = i < 10 ? sm(`itx${it.id % 10}`, it.x, 22, 220) : it.x;
        const iy = i < 10 ? sm(`ity${it.id % 10}`, it.y, 22, 220) : it.y;
        if (it.kind === 'gear') {
          drawGearItem(ix, iy, it.rot, PAL.gold, 8, 16);
        } else if (it.kind === 'core') {
          c.fillStyle = 'rgba(148, 242, 255, 0.28)';
          c.beginPath(); c.arc(ix, iy, 22, 0, TAU); c.fill();
          drawGearItem(ix, iy, -it.rot * 1.4, PAL.plat, 6, 17);
          c.fillStyle = '#111';
          c.font = `900 11px ${FONT}`;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('3', ix, iy + 0.5);
        } else {
          // Ticking Scrap Bomb!
          const blink = Math.sin(state.time * 18) > 0;
          c.fillStyle = '#16181c';
          c.beginPath(); c.arc(ix, iy, 16, 0, TAU); c.fill();
          c.strokeStyle = blink ? PAL.bomb : PAL.yellow;
          c.lineWidth = 3;
          c.stroke();
          c.fillStyle = blink ? '#ff6b6b' : PAL.bomb;
          c.beginPath(); c.arc(ix, iy, 6.5, 0, TAU); c.fill();
          // Fuse spark
          c.strokeStyle = PAL.yellow;
          c.lineWidth = 2.4;
          c.beginPath(); c.moveTo(ix + 8, iy - 10); c.lineTo(ix + 16, iy - 18); c.stroke();
          c.fillStyle = '#ffffff';
          c.beginPath(); c.arc(ix + 16, iy - 18, blink ? 4.5 : 2.5, 0, TAU); c.fill();
        }
      }

      // Draw Factory Foremen (wrapped in smoothNet!)
      for (const p of state.players) {
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 18, 220);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 18, 220);

        // Highlight nearest interactable gate
        let nearGate = null, nearD = 88;
        for (const gid of GATE_IDS) {
          const d = dist(p.x, p.y, NODES[gid].x, NODES[gid].y);
          if (d < nearD) { nearD = d; nearGate = NODES[gid]; }
        }
        if (nearGate) {
          c.strokeStyle = p.color;
          c.lineWidth = 2.5;
          c.setLineDash([5, 5]);
          c.beginPath(); c.arc(nearGate.x, nearGate.y, 35, 0, TAU); c.stroke();
          c.setLineDash([]);
        }

        // Foreman safety-helmet avatar
        c.fillStyle = 'rgba(0,0,0,0.4)';
        c.beginPath(); c.ellipse(px, py + 12, 16, 8, 0, 0, TAU); c.fill();
        c.fillStyle = p.color;
        c.beginPath(); c.arc(px, py, 16 + p.pulse * 4, 0, TAU); c.fill();
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = '#ffffff';
        c.font = `900 12px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(`P${p.id}`, px, py + 1);
      }

      // Particles & callouts
      for (const pt of state.particles) {
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillStyle = pt.col;
        c.beginPath(); c.arc(pt.x, pt.y, pt.r, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;

      for (const co of state.callouts) {
        const p = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / 0.35, 0, 1);
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = '#111316';
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 24);
        c.fillStyle = co.col;
        c.fillText(co.text, co.x, co.y - p * 24);
      }
      c.globalAlpha = 1;

      // Top HUD Banner (leaves top-right clear)
      const p1 = state.players[0], p2 = state.players[1];
      c.fillStyle = '#121417';
      rr(115, 12, 860, 52, 8);
      c.fill();
      c.strokeStyle = PAL.yellow;
      c.lineWidth = 2.5;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 22px ${FONT}`;
      c.textAlign = 'left'; c.fillStyle = PAL.p1; c.fillText(`P1 ${p1.score}`, 144, 38);
      c.textAlign = 'right'; c.fillStyle = PAL.p2; c.fillText(`${p2.score} P2`, 946, 38);
      c.textAlign = 'center';
      c.fillStyle = state.timeLeft <= 25 ? PAL.bomb : PAL.yellow;
      c.font = `900 19px ${FONT}`;
      c.fillText(
        state.timeLeft <= 25 ? `⚡ 超速赶工! ${Math.ceil(state.timeLeft)}s (目标${getTargetScore()})` : `⚙ 传送带工厂大战 · ${Math.ceil(state.timeLeft)}s (目标${getTargetScore()})`,
        545, 38
      );

      // Bottom controls strip
      c.fillStyle = '#121417';
      c.fillRect(0, FH - 34, FW, 34);
      c.fillStyle = PAL.yellow;
      c.fillRect(0, FH - 36, FW, 2);
      c.fillStyle = PAL.cream;
      c.font = `600 13.5px ${FONT}`;
      c.fillText('P1: WASD奔跑 · F/Space切换道岔  ｜  P2: IJKL/方向键奔跑 · O/Enter切换道岔  ｜  导流金齿轮(+1)/白金核(+3)进自家仓，把炸弹(-2)送给对手或焚毁炉!', FW * 0.5, FH - 17);

      // Opening card
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.95);
        c.fillStyle = '#17191d';
        rr(FW * 0.5 - 295, 128, 590, 126, 10);
        c.fill();
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.yellow;
        c.font = `900 20px ${FONT}`;
        c.fillText('⚙ 传送带工厂大战', FW * 0.5, 156);
        c.fillStyle = PAL.cream;
        c.font = `600 15px ${FONT}`;
        c.fillText('① 跑到8个黄色圆形道岔旁按 F / O 瞬间扳转传送方向！', FW * 0.5, 188);
        c.fillText('② 金齿轮 +1分，发光白金核心 +3分，闪烁红炸弹进仓炸掉 -2分！', FW * 0.5, 214);
        c.fillText('③ 危急时可扳动两侧道岔将炸弹排入【焚毁炉】，或借中央道岔反送对手！', FW * 0.5, 238);
        c.globalAlpha = 1;
      }

      // Match over modal
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(12, 14, 17, ${0.75 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 540, ch = 344;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = '#1e2127';
        rr(cx0, cy0, cw, ch, 12);
        c.fill();
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 3.5;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = `900 32px ${FONT}`;
        c.fillText(`P${state.winner} 荣获模范厂长!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.yellow;
        c.font = `700 17px ${FONT}`;
        c.fillText(`${state.reason}  (${p1.score} : ${p2.score})`, FW * 0.5, cy0 + 84);

        const rows = [
          ['金齿轮 / 白金核', `${p1.stats.gears} / ${p1.stats.cores}`, `${p2.stats.gears} / ${p2.stats.cores}`],
          ['扳动道岔次数', p1.stats.flips, p2.stats.flips],
          ['炸弹入仓受损', p1.stats.bombsHit, p2.stats.bombsHit],
          ['焚毁炉排雷', p1.stats.bombsDumped, p2.stats.bombsDumped],
        ];
        rows.forEach((row, idx) => {
          const ry = cy0 + 132 + idx * 31;
          c.font = `700 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.inkSoft; c.fillText(row[0], cx0 + 70, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1; c.fillText(String(row[1]), cx0 + 340, ry);
          c.fillStyle = PAL.p2; c.fillText(String(row[2]), cx0 + 455, ry);
        });

        const bw = 205, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 70;
        c.fillStyle = PAL.yellow;
        rr(bx, by, bw, bh, 10);
        c.fill();
        c.fillStyle = '#121417';
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('再来一班', FW * 0.5, by + bh * 0.5 + 1);
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.restore();
      } else {
        rematchRect = { x: 0, y: 0, w: 0, h: 0 };
      }

      c.restore();
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'NumpadEnter']);
    const P1_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space']);
    const P2_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyO', 'Enter', 'NumpadEnter']);

    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      if (e.__arcadeSide === 'P1' && !P1_KEYS.has(code)) return;
      if (e.__arcadeSide === 'P2' && !P2_KEYS.has(code)) return;
      if (PREVENT.has(e.code)) e.preventDefault?.();
      held.add(code);
      if (e.repeat) return;
      if (state && state.cardT > 0) state.cardT = Math.min(state.cardT, 0.25);

      if (state.phase === 'matchover') {
        if ((code === 'Space' || code === 'Enter' || code === 'KeyF' || code === 'KeyO') && state.overT > 0.55) {
          resetMatch();
        }
        return;
      }
      if (code === 'KeyF' || code === 'Space') triggerFlip(state.players[0]);
      else if (code === 'Enter' || code === 'KeyO') triggerFlip(state.players[1]);
    }, 'keydown');

    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      if (e.__arcadeSide === 'P1' && !P1_KEYS.has(code)) return;
      if (e.__arcadeSide === 'P2' && !P2_KEYS.has(code)) return;
      held.delete(code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (e.__arcadeSide && e.__arcadeSide !== 'P1' && e.__arcadeSide !== 'P2') return;
      if (state && state.cardT > 0) state.cardT = Math.min(state.cardT, 0.2);
      if (!state || state.phase !== 'matchover' || state.overT < 0.4) return;
      const rect = view.canvas.getBoundingClientRect();
      const lx = (e.clientX - rect.left - VM.ox) / VM.s;
      const ly = (e.clientY - rect.top - VM.oy) / VM.s;
      const r = rematchRect;
      if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeVM();
    });

    computeVM();
    resetMatch();

    ctx.raf((dt) => {
      const clamped = Math.min(0.05, Math.max(0.001, dt));
      if (Math.abs(clamped - STEP) < 1e-6) {
        stepSim(STEP);
      } else {
        acc += clamped;
        let guard = 0;
        while (acc >= STEP - 1e-9 && guard++ < 4) {
          acc = Math.max(0, acc - STEP);
          stepSim(STEP);
        }
      }
      render();
    });

    const cleanup = () => { held.clear(); state = null; };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
