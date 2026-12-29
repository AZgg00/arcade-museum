// p098 - 流体颜料·堤坝攻防 (Fluid Flood Dam)
// Visual Style: Watercolor paint laboratory on cold-press cotton paper
// Palette: ['#f8f4eb', '#0284c7', '#e11d48', '#d97706']
// Mechanics: Real 2D grid fluid simulation! Twin central paint springs surge across the lab floor.
// Moving digs drainage trenches downhill; pressing F/O drops sandbag levees (or breaches existing
// levees) to divert the surging watercolor floods into your rival's studio!

export default {
  id: 'p098',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      desk: '#e5dccb',
      paper: '#f8f4eb',
      trench: '#dfd2bc',
      trenchDeep: '#cbb899',
      sandbag: '#b48a54',
      sandbagEdge: '#6b4d27',
      ink: '#1f2937',
      p1: '#e11d48',
      p1Soft: '#fecdd3',
      p2: '#0284c7',
      p2Soft: '#bae6fd',
      fluidLow: '#38bdf8',
      fluidMid: '#0369a1',
      fluidHigh: '#312e81',
      spring: '#7c3aed',
      white: '#ffffff',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

    const AW = 1000;
    const AH = 600;
    const COLS = 28;
    const ROWS = 16;
    const CW = AW / COLS;
    const CH = AH / ROWS;
    const PR = 15;
    const MOVE_SPEED = 245;
    const BAG_CD = 0.42;
    const MAX_BAGS_PER_PLAYER = 14;
    const DEFAULT_TARGET = 5;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 14, reset = 180) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

    const SPRINGS = [
      { col: 13, row: 4 },
      { col: 14, row: 4 },
      { col: 13, row: 11 },
      { col: 14, row: 11 },
    ];

    const decoRng = createSeededRng(98008);
    const paperBlots = Array.from({ length: 34 }, () => ({
      x: decoRng() * AW,
      y: decoRng() * AH,
      r: 18 + decoRng() * 48,
      a: 0.025 + decoRng() * 0.03,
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

    function sfxBag() {
      noise(0.07, 0.14, 180, 1200);
      tone(190, 0.08, 'triangle', 0.12, 110);
    }
    function sfxBreach() {
      noise(0.12, 0.16, 400, 3200);
      tone(380, 0.1, 'sine', 0.1, 210);
    }
    function sfxSurge() {
      tone(220, 0.4, 'sine', 0.15, 440);
      noise(0.35, 0.12, 300, 2400);
    }
    function sfxStudioFlood() {
      noise(0.2, 0.2, 350, 3600);
      [440, 554, 659].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.18, 'triangle', 0.13), i * 65));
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

    function idx(col, row) {
      return row * COLS + col;
    }

    function makePlayer(id, x, y, fx) {
      return {
        id, x, y, vx: 0, vy: 0, fx, fy: 0,
        score: 0,
        bagCd: 0,
        bags: [], // FIFO list of grid cell indices owned by this player
        bagsBuilt: 0,
        channelsDug: 0,
        lastCell: -1,
      };
    }

    function resetMatch() {
      held.clear();
      const N = COLS * ROWS;
      const bed = new Float32Array(N);
      const water = new Float32Array(N);
      const nextWater = new Float32Array(N);
      const bagOwner = new Uint8Array(N);

      // Gentle center ridge so springs naturally flow outward toward both studios
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const distCenter = Math.abs(col - (COLS - 1) * 0.5) / (COLS * 0.5);
          bed[idx(col, r)] = (1 - distCenter) * 0.35;
        }
      }
      // Initial splash pool around springs
      for (const sp of SPRINGS) {
        water[idx(sp.col, sp.row)] = 1.8;
      }

      S = {
        time: 0,
        phase: 'play',
        bed,
        water,
        nextWater,
        bagOwner,
        floodMeter: [0, 0, 0], // index 1 = flood damage inside P1 studio (gives P2 pts), index 2 = P2 studio (gives P1 pts)
        surgeTimer: 10.5,
        surgeLeft: 0,
        shake: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.8,
        players: [makePlayer(1, 230, 300, 1), makePlayer(2, 770, 300, -1)],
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
      const surgeTxt = S.surgeLeft > 0 ? '颜料大潮!' : `距大潮${Math.ceil(S.surgeTimer)}s`;
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · ${surgeTxt} (先浸满${getTargetScore()}次)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 22) {
      S.callouts.push({ text, x: clamp(x, 85, AW - 85), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 220) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.25 + Math.random() * 0.28, max: 0.53, color, r: 2.5 + Math.random() * 3.5 });
      }
      if (S.sparks.length > 220) S.sparks.splice(0, S.sparks.length - 220);
    }

    function isSpringCell(col, row) {
      for (const sp of SPRINGS) if (sp.col === col && sp.row === row) return true;
      return false;
    }

    function toggleSandbag(p) {
      if (S.phase !== 'play' || p.bagCd > 0) return;
      const tx = clamp(p.x + p.fx * 28, CW * 1.5, AW - CW * 1.5);
      const ty = clamp(p.y + p.fy * 28, CH * 0.5, AH - CH * 0.5);
      const col = clamp(Math.floor(tx / CW), 1, COLS - 2);
      const row = clamp(Math.floor(ty / CH), 0, ROWS - 1);
      if (isSpringCell(col, row)) {
        tone(150, 0.05, 'square', 0.05);
        return;
      }
      const idCell = idx(col, row);
      p.bagCd = BAG_CD;

      // If sandbag already sits here -> BREACH IT!
      if (S.bagOwner[idCell] > 0) {
        const oldOwner = S.bagOwner[idCell];
        S.bagOwner[idCell] = 0;
        S.bed[idCell] = -0.35;
        const op = S.players[oldOwner - 1];
        const bIdx = op.bags.indexOf(idCell);
        if (bIdx >= 0) op.bags.splice(bIdx, 1);
        sfxBreach();
        spawnSparks((col + 0.5) * CW, (row + 0.5) * CH, 14, PAL.sandbag, 200);
        addCallout('决堤!', (col + 0.5) * CW, (row + 0.5) * CH - 18, PAL.p1, 0.65, 18);
        return;
      }

      // Build new sandbag levee (cap oldest per player so board never deadlocks)
      if (p.bags.length >= MAX_BAGS_PER_PLAYER) {
        const oldest = p.bags.shift();
        if (S.bagOwner[oldest] === p.id) {
          S.bagOwner[oldest] = 0;
          S.bed[oldest] = 0;
        }
      }
      S.bagOwner[idCell] = p.id;
      S.bed[idCell] = 2.4;
      // Displace standing water gently to neighbors
      const disp = S.water[idCell] * 0.25;
      S.water[idCell] = 0;
      if (col > 0) S.water[idx(col - 1, row)] += disp;
      if (col < COLS - 1) S.water[idx(col + 1, row)] += disp;
      if (row > 0) S.water[idx(col, row - 1)] += disp;
      if (row < ROWS - 1) S.water[idx(col, row + 1)] += disp;
      p.bags.push(idCell);
      p.bagsBuilt += 1;
      sfxBag();
      spawnSparks((col + 0.5) * CW, (row + 0.5) * CH, 10, PAL.sandbag, 150);
    }

    function stepFluid(dt) {
      const { bed, water, nextWater, bagOwner } = S;
      // Pump central springs (surge doubles output!)
      const rate = (S.surgeLeft > 0 ? 5.6 : 2.95) * dt;
      for (const sp of SPRINGS) {
        const i = idx(sp.col, sp.row);
        water[i] = Math.min(4.2, water[i] + rate);
      }

      nextWater.set(water);
      const flowK = clamp(dt * 8.2, 0.05, 0.22);

      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const i = idx(col, r);
          const w = water[i];
          if (w <= 0.008) continue;
          const hCur = bed[i] + w;
          let sumDiff = 0;
          const diffs = [0, 0, 0, 0];
          const nIdx = [
            col > 0 ? i - 1 : -1,
            col < COLS - 1 ? i + 1 : -1,
            r > 0 ? i - COLS : -1,
            r < ROWS - 1 ? i + COLS : -1,
          ];
          for (let k = 0; k < 4; k++) {
            const ni = nIdx[k];
            if (ni < 0) continue;
            const hN = bed[ni] + water[ni];
            const d = hCur - hN;
            if (d > 0) {
              diffs[k] = d;
              sumDiff += d;
            }
          }
          if (sumDiff > 1e-4) {
            const outMax = Math.min(w * 0.72, sumDiff * flowK);
            for (let k = 0; k < 4; k++) {
              if (diffs[k] > 0) {
                const amt = outMax * (diffs[k] / sumDiff);
                nextWater[i] -= amt;
                nextWater[nIdx[k]] += amt;
              }
            }
          }
        }
      }

      // Gentle evaporation & studio edge absorption -> score!
      let soakLeft = 0;
      let soakRight = 0;
      for (let r = 0; r < ROWS; r++) {
        const li = idx(0, r);
        if (nextWater[li] > 0.06) {
          const take = nextWater[li] * dt * 2.2;
          soakLeft += take;
          nextWater[li] = Math.max(0, nextWater[li] - take);
        }
        const ri = idx(COLS - 1, r);
        if (nextWater[ri] > 0.06) {
          const take = nextWater[ri] * dt * 2.2;
          soakRight += take;
          nextWater[ri] = Math.max(0, nextWater[ri] - take);
        }
      }
      for (let i = 0; i < nextWater.length; i++) {
        if (bagOwner[i] === 0) nextWater[i] = Math.max(0, nextWater[i] - dt * 0.032);
        else nextWater[i] = Math.min(nextWater[i], 0.05);
      }
      water.set(nextWater);

      // Left studio soaked => P2 gains flood meter; Right studio soaked => P1 gains flood meter!
      S.floodMeter[1] += soakLeft * 15;
      S.floodMeter[2] += soakRight * 15;

      if (S.floodMeter[1] >= 100) {
        S.floodMeter[1] -= 100;
        scoreFlood(2, 42, 300);
      }
      if (S.phase === 'play' && S.floodMeter[2] >= 100) {
        S.floodMeter[2] -= 100;
        scoreFlood(1, AW - 42, 300);
      }
    }

    function scoreFlood(winnerId, fx, fy) {
      const w = S.players[winnerId - 1];
      w.score += 1;
      const col = winnerId === 1 ? PAL.p1 : PAL.p2;
      sfxStudioFlood();
      S.shake = 10;
      spawnSparks(fx, fy, 30, PAL.fluidMid, 300);
      spawnSparks(fx, fy, 16, col, 240);
      addCallout(`画室被淹! P${winnerId} +1`, fx + (fx < 500 ? 85 : -85), fy - 24, col, 1.2, 24);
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

      // Surge wave cycle
      if (S.surgeLeft > 0) {
        S.surgeLeft -= dt;
        if (S.surgeLeft <= 0) {
          S.surgeTimer = 11.0;
          updateHud();
        }
      } else {
        const prevSec = Math.ceil(S.surgeTimer);
        S.surgeTimer -= dt;
        if (Math.ceil(S.surgeTimer) !== prevSec) updateHud();
        if (S.surgeTimer <= 0) {
          S.surgeLeft = 3.5;
          sfxSurge();
          addCallout('颜料大潮来袭!!', 500, 120, PAL.spring, 1.3, 28);
          updateHud();
        }
      }

      // Players move & dig channels
      for (const p of S.players) {
        p.bagCd = Math.max(0, p.bagCd - dt);
        const mv = readMove(p.id);
        if (mv.x || mv.y) {
          p.fx = mv.x;
          p.fy = mv.y;
        }
        p.vx = lerp(p.vx, mv.x * MOVE_SPEED, clamp(dt * 14, 0, 1));
        p.vy = lerp(p.vy, mv.y * MOVE_SPEED, clamp(dt * 14, 0, 1));
        const nx = clamp(p.x + p.vx * dt, CW + PR, AW - CW - PR);
        const ny = clamp(p.y + p.vy * dt, PR + 4, AH - PR - 4);
        const nc = clamp(Math.floor(nx / CW), 1, COLS - 2);
        const nr = clamp(Math.floor(ny / CH), 0, ROWS - 1);
        const nIdx = idx(nc, nr);

        // Players smoothly slide around solid sandbags
        if (S.bagOwner[nIdx] === 0) {
          p.x = nx;
          p.y = ny;
          // Dig channel trench underneath feet as you move!
          if ((mv.x || mv.y) && !isSpringCell(nc, nr)) {
            if (S.bed[nIdx] > -0.75) {
              S.bed[nIdx] = Math.max(-0.75, S.bed[nIdx] - dt * 1.65);
              if (p.lastCell !== nIdx) {
                p.lastCell = nIdx;
                p.channelsDug += 1;
              }
            }
          }
        } else {
          p.vx *= 0.2;
          p.vy *= 0.2;
        }
      }

      stepFluid(dt);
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
      c.fillStyle = PAL.desk;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 74.1) * S.shake, Math.cos(S.time * 88.3) * S.shake * 0.7);
      }

      // Cold-press watercolor paper base
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, AW, AH);
      for (const bl of paperBlots) {
        c.fillStyle = `rgba(180,150,110,${bl.a})`;
        c.beginPath(); c.arc(bl.x, bl.y, bl.r, 0, TAU); c.fill();
      }

      // Render terrain trenches, watercolor fluid depth, and sandbag levees
      const { bed, water, bagOwner } = S;
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const i = idx(col, r);
          const x = col * CW;
          const y = r * CH;

          // Dug clay trench shading
          if (bed[i] < -0.05 && bagOwner[i] === 0) {
            const depth = clamp(-bed[i] / 0.75, 0, 1);
            c.fillStyle = PAL.trenchDeep;
            c.globalAlpha = 0.2 + depth * 0.55;
            c.fillRect(x, y, CW + 0.6, CH + 0.6);
            c.globalAlpha = 1;
          }

          // Watercolor fluid pool
          const w = water[i];
          if (w > 0.03) {
            const alpha = clamp(w * 0.65, 0.14, 0.92);
            c.fillStyle = w > 1.05 ? PAL.fluidHigh : (w > 0.42 ? PAL.fluidMid : PAL.fluidLow);
            c.globalAlpha = alpha;
            c.fillRect(x, y, CW + 0.8, CH + 0.8);
            // Soft wet-edge watercolor highlight
            if (w > 0.25) {
              c.fillStyle = 'rgba(255,255,255,0.22)';
              const wave = Math.sin(S.time * 4 + col * 0.6 + r * 0.5) * 3;
              c.fillRect(x + 4, y + CH * 0.35 + wave, CW - 8, 3);
            }
            c.globalAlpha = 1;
          }

          // Sandbag levee block
          if (bagOwner[i] > 0) {
            const ownerCol = bagOwner[i] === 1 ? PAL.p1 : PAL.p2;
            c.fillStyle = 'rgba(31,41,55,0.22)';
            rr(x + 3, y + 4, CW - 4, CH - 4, 6);
            c.fill();
            c.fillStyle = PAL.sandbag;
            rr(x + 2, y + 2, CW - 4, CH - 4, 6);
            c.fill();
            c.strokeStyle = ownerCol;
            c.lineWidth = 2.4;
            c.stroke();
            // Sack stitch line
            c.strokeStyle = PAL.sandbagEdge;
            c.lineWidth = 1.2;
            c.beginPath(); c.moveTo(x + 7, y + CH * 0.5); c.lineTo(x + CW - 7, y + CH * 0.5); c.stroke();
          }
        }
      }

      // Studio danger edge strips + live flood fill meters (Left=P1's studio, Right=P2's studio)
      for (const side of [0, 1]) {
        const sx = side === 0 ? 0 : AW - CW;
        const col = side === 0 ? PAL.p1 : PAL.p2;
        const fillPct = clamp(S.floodMeter[side + 1] / 100, 0, 1);
        c.fillStyle = col;
        c.globalAlpha = 0.14;
        c.fillRect(sx, 0, CW, AH);
        c.globalAlpha = 0.72;
        c.fillStyle = PAL.fluidMid;
        c.fillRect(sx + 3, AH * (1 - fillPct), CW - 6, AH * fillPct);
        c.globalAlpha = 1;
        c.strokeStyle = col;
        c.lineWidth = 2.5;
        c.strokeRect(sx + 1, 1, CW - 2, AH - 2);

        c.save();
        c.translate(sx + CW * 0.5, AH * 0.5);
        c.rotate(side === 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
        c.fillStyle = PAL.ink;
        c.font = `900 13px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${side + 1} 画室 · 浸水 ${Math.round(fillPct * 100)}%`, 0, 0);
        c.restore();
      }

      // Twin Paint Springs
      for (const sp of SPRINGS) {
        const sx = (sp.col + 0.5) * CW;
        const sy = (sp.row + 0.5) * CH;
        const pulse = 1 + Math.sin(S.time * (S.surgeLeft > 0 ? 12 : 5)) * 0.18;
        c.fillStyle = S.surgeLeft > 0 ? '#a855f7' : PAL.spring;
        c.globalAlpha = 0.3;
        c.beginPath(); c.arc(sx, sy, 22 * pulse, 0, TAU); c.fill();
        c.globalAlpha = 1;
        c.fillStyle = PAL.spring;
        c.beginPath(); c.arc(sx, sy, 12, 0, TAU); c.fill();
        c.strokeStyle = PAL.white;
        c.lineWidth = 2;
        c.stroke();
      }

      // Players
      for (const p of S.players) {
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 14, 160);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 14, 160);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;

        // Target placement cell reticle
        const tx = clamp(p.x + p.fx * 28, CW * 1.5, AW - CW * 1.5);
        const ty = clamp(p.y + p.fy * 28, CH * 0.5, AH - CH * 0.5);
        const tc = clamp(Math.floor(tx / CW), 1, COLS - 2);
        const tr = clamp(Math.floor(ty / CH), 0, ROWS - 1);
        c.strokeStyle = col;
        c.globalAlpha = 0.5;
        c.lineWidth = 2;
        c.strokeRect(tc * CW + 2, tr * CH + 2, CW - 4, CH - 4);
        c.globalAlpha = 1;

        c.fillStyle = 'rgba(31,41,55,0.22)';
        c.beginPath(); c.arc(px + 2, py + 4, PR, 0, TAU); c.fill();
        c.fillStyle = col;
        c.beginPath(); c.arc(px, py, PR, 0, TAU); c.fill();
        c.strokeStyle = PAL.white;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = `900 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${p.id}`, px, py);
      }

      // Border
      c.strokeStyle = '#927b5c';
      c.lineWidth = 5;
      c.strokeRect(-2.5, -2.5, AW + 5, AH + 5);

      // Sparks & Callouts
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
      c.fillStyle = PAL.paper;
      rr(bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = '#927b5c';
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
      c.fillStyle = S.surgeLeft > 0 ? PAL.spring : PAL.ink;
      c.font = `800 ${Math.round(13 * u)}px ${FONT}`;
      c.fillText(S.surgeLeft > 0 ? `颜料大潮喷涌中！目标 ${T}分` : `水彩堤坝实验室 · 目标 ${T}分`, W * 0.5, by + bh * 0.5);

      c.fillStyle = '#3f3528';
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = PAL.paper;
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD走位挖沟导流 + F/空格筑沙袋堤/决堤  ｜  P2: IJKL/方向键挖沟 + O/回车筑堤/决堤  ｜  把颜料洪水引向对方画室！', W * 0.5, H - L.bottom * 0.5);

      if (S.introCardT > 0 && S.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(S.introCardT, 0, 1) * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = 'rgba(31,41,55,0.93)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = PAL.fluidLow;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.fluidLow;
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('流体颜料·堤坝攻防 · Fluid Flood Dam', W * 0.5, cy + 26 * u);
        c.fillStyle = PAL.paper;
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('中央泉眼不断涌出颜料洪水！移动可挖渠导流，按 F/O 筑沙袋拦洪或拆堤决口，淹没对手画室！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(31,41,55,0.74)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = PAL.paper;
        rr(mx, my, mw, mh, 14);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = winCol;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = PAL.fluidMid;
        c.font = `700 ${Math.round(12 * u)}px ${MONO}`;
        c.fillText('STUDIO FLOODED · 堤坝攻防终局', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 治水大师！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.ink;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = '#4b5563';
        c.fillText(`修筑沙袋: P1 ${p1.bagsBuilt}  ｜  P2 ${p2.bagsBuilt}`, W * 0.5, my + 148 * u);
        c.fillText(`开凿河道: P1 ${p1.channelsDug} 格  ｜  P2 ${p2.channelsDug} 格`, W * 0.5, my + 176 * u);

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
      if (e.code === 'KeyF' || e.code === 'Space') toggleSandbag(S.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') toggleSandbag(S.players[1]);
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
