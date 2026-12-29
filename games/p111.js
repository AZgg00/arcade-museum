// p111 - 活体电路抢供电 (Live Wire Grid Rush)
// Visual Style: 绿金示波器PCB电路板 (Green-Gold PCB Oscilloscope)
// Palette: ['#071b14', '#144432', '#d4a238', '#39ff9c', '#ff6b35']

export default {
  id: 'p111',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      pcbBg: '#061812',
      pcbBoard: '#0a261c',
      pcbGrid: 'rgba(57, 255, 156, 0.08)',
      silkscreen: 'rgba(218, 240, 218, 0.22)',
      copper: '#c8922e',
      copperDim: '#6d501b',
      gold: '#f5cb5c',
      p1: '#39ff9c',
      p1Deep: '#128551',
      p1Glow: 'rgba(57, 255, 156, 0.45)',
      p2: '#ff7043',
      p2Deep: '#9e3315',
      p2Glow: 'rgba(255, 112, 67, 0.45)',
      core: '#ffe066',
      coreRing: '#fff4b8',
      ink: '#e7f9ef',
      inkSoft: '#8bb8a1',
      panel: 'rgba(5, 22, 16, 0.90)',
      danger: '#ff4d6d',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","JetBrains Mono",monospace,sans-serif';

    const DEFAULT_TARGET = 15;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (!cfg) return DEFAULT_TARGET;
      if (cfg.targetScore > 0) return cfg.targetScore;
      if (cfg.target > 0) return cfg.target;
      return DEFAULT_TARGET;
    }

    // Logical canvas coordinate system (1280x720)
    const FW = 1280;
    const FH = 720;
    const COLS = 15;
    const ROWS = 9;
    const CORE_C = 7;
    const CORE_R = 4;
    const CELL = 62;
    const BOARD_W = COLS * CELL;
    const BOARD_H = ROWS * CELL;
    const BOARD_X = Math.round((FW - BOARD_W) / 2);
    const BOARD_Y = 92;
    const ROUND_TIME = 75;
    const STEP = 1 / 60;
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    const VM = { ox: 0, oy: 0, s: 1 };
    function computeVM() {
      const s = Math.max(0.1, Math.min(W / FW, H / FH));
      VM.s = s;
      VM.ox = (W - FW * s) * 0.5;
      VM.oy = (H - FH * s) * 0.5;
    }
    const sm = (k, v, step = 18, reset = 240) => (ctx.smoothNet ? ctx.smoothNet(k, v, step, reset) : v);

    // Deterministic decorative PCB silkscreen marks
    const decoRng = createSeededRng(111907);
    const vias = Array.from({ length: 46 }, () => ({
      x: BOARD_X + 12 + decoRng() * (BOARD_W - 24),
      y: BOARD_Y + 12 + decoRng() * (BOARD_H - 24),
      r: 2.2 + decoRng() * 2.2,
    }));
    const chips = [
      { x: 26, y: 120, w: 96, h: 120, label: 'HV-555' },
      { x: 26, y: 455, w: 96, h: 110, label: 'OSC-1' },
      { x: FW - 122, y: 120, w: 96, h: 120, label: 'AMP-2' },
      { x: FW - 122, y: 455, w: 96, h: 110, label: 'BUS-9' },
    ];

    const held = new Set();
    let state = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    function cellCx(col) { return BOARD_X + (col + 0.5) * CELL; }
    function cellCy(row) { return BOARD_Y + (row + 0.5) * CELL; }
    function idxOf(col, row) { return row * COLS + col; }
    function inGrid(col, row) { return col >= 0 && col < COLS && row >= 0 && row < ROWS; }

    function makePlayer(id) {
      const startC = id === 1 ? 3 : COLS - 4;
      const startR = CORE_R;
      return {
        id,
        name: id === 1 ? 'P1 绿磷工程师' : 'P2 熔橙工程师',
        color: id === 1 ? PAL.p1 : PAL.p2,
        deep: id === 1 ? PAL.p1Deep : PAL.p2Deep,
        x: cellCx(startC),
        y: cellCy(startR),
        vx: 0,
        vy: 0,
        col: startC,
        row: startR,
        score: 0,
        actionCd: 0,
        pulseFlash: 0,
        activeWatts: 0,
        stats: { wires: 0, splices: 0, relays: 0, bulbs: 0 },
      };
    }

    function playSolder(isP1) {
      ctx.audio.playNoise(0.055, 0.14, 2400, 6800);
      ctx.audio.playTone(isP1 ? 740 : 620, 0.075, 'triangle', 0.16, isP1 ? 980 : 810);
    }
    function playSplice() {
      ctx.audio.playNoise(0.11, 0.28, 1200, 5600);
      ctx.audio.playTone(920, 0.14, 'sawtooth', 0.18, 280);
      ctx.setTimeout(() => ctx.audio.playTone(1320, 0.08, 'square', 0.12, 880), 45);
    }
    function playRelay(isP1) {
      const f = isP1 ? 523.25 : 440;
      ctx.audio.playTone(f, 0.09, 'sine', 0.18, f * 1.5);
      ctx.setTimeout(() => ctx.audio.playTone(f * 1.5, 0.11, 'triangle', 0.16), 55);
    }
    function playBulbPop(val, isP1) {
      const notes = val >= 3
        ? (isP1 ? [523, 659, 784, 1046] : [440, 554, 659, 880])
        : (isP1 ? [587, 880] : [494, 740]);
      notes.forEach((n, i) => ctx.setTimeout(() => ctx.audio.playTone(n, 0.15, 'triangle', 0.18), i * 55));
    }
    function playSurge() {
      ctx.audio.playTone(180, 0.35, 'sawtooth', 0.15, 620);
      ctx.audio.playNoise(0.22, 0.12, 900, 4200);
    }
    function playWinFanfare() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.22, 'triangle', 0.18), i * 85);
      });
    }

    function addSpark(x, y, color, count = 10, speed = 150) {
      for (let i = 0; i < count; i++) {
        if (state.particles.length > 260) state.particles.shift();
        const a = Math.random() * TAU;
        const sp = speed * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.28 + Math.random() * 0.32, max: 0.6, color, r: 2 + Math.random() * 2.5,
        });
      }
    }

    function addCallout(text, x, y, color) {
      state.callouts.push({ text, x, y, color, life: 1.05, max: 1.05 });
      if (state.callouts.length > 14) state.callouts.shift();
    }

    function spawnBulbPair(preferGold = false) {
      const candidates = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c0 = 0; c0 < CORE_C; c0++) {
          const distCore = Math.abs(c0 - CORE_C) + Math.abs(r - CORE_R);
          if (distCore < 3) continue;
          const mc = COLS - 1 - c0;
          const mr = ROWS - 1 - r;
          const a = state.grid[idxOf(c0, r)];
          const b = state.grid[idxOf(mc, mr)];
          if (a.type === 'empty' && b.type === 'empty') {
            candidates.push([c0, r, mc, mr]);
          }
        }
      }
      if (!candidates.length) return;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const val = preferGold ? 3 : 1;
      const maxCharge = preferGold ? 5.2 : 3.2;
      const spots = [[pick[0], pick[1]], [pick[2], pick[3]]];
      for (const [bc, br] of spots) {
        const cell = state.grid[idxOf(bc, br)];
        cell.type = 'bulb';
        cell.owner = 0;
        cell.bulbVal = val;
        cell.charge = 0;
        cell.maxCharge = maxCharge;
        cell.chargeOwner = 0;
        cell.poweredBy = 0;
        addSpark(cellCx(bc), cellCy(br), val >= 3 ? PAL.gold : '#c8ffe0', 8, 90);
      }
    }

    function spawnCenterGoldBulb() {
      const spots = [[CORE_C, 1], [CORE_C, ROWS - 2], [2, CORE_R], [COLS - 3, CORE_R]];
      for (let i = 0; i < spots.length; i++) {
        const [bc, br] = spots[(Math.floor(Math.random() * spots.length) + i) % spots.length];
        const cell = state.grid[idxOf(bc, br)];
        if (cell.type === 'empty') {
          cell.type = 'bulb';
          cell.owner = 0;
          cell.bulbVal = 3;
          cell.charge = 0;
          cell.maxCharge = 5.0;
          cell.chargeOwner = 0;
          cell.poweredBy = 0;
          addSpark(cellCx(bc), cellCy(br), PAL.gold, 14, 130);
          return;
        }
      }
    }

    function solveCircuits() {
      const grid = state.grid;
      for (let i = 0; i < grid.length; i++) {
        grid[i].powered = false;
        grid[i].poweredBy = 0;
        grid[i].depth = 99;
        grid[i].parentIdx = -1;
      }
      const coreIdx = idxOf(CORE_C, CORE_R);
      grid[coreIdx].powered = true;
      grid[coreIdx].depth = 0;

      // Multi-source BFS from HV Core: current flows through wires/relays/splices of ANY player,
      // and the LAST conductor feeding a bulb determines who siphons/claims that bulb's watts!
      // Relays give slight priority (effective distance bias) and double flow charge speed.
      const q = [coreIdx];
      let head = 0;
      while (head < q.length) {
        const curIdx = q[head++];
        const cur = grid[curIdx];
        const cc = curIdx % COLS;
        const cr = (curIdx / COLS) | 0;
        if (cur.type === 'bulb') continue; // bulbs are terminal loads

        for (let d = 0; d < 4; d++) {
          const nc = cc + DIRS[d][0];
          const nr = cr + DIRS[d][1];
          if (!inGrid(nc, nr)) continue;
          const nIdx = idxOf(nc, nr);
          const next = grid[nIdx];
          if (next.type === 'empty' || next.type === 'core') continue;
          const flowOwner = next.type === 'bulb' ? cur.owner : next.owner;
          if (next.type === 'bulb') {
            // A bulb can receive power from an adjacent live conductor
            if (cur.owner > 0) {
              const effDepth = cur.depth + 1;
              if (!next.powered || effDepth < next.depth) {
                next.powered = true;
                next.poweredBy = cur.owner;
                next.depth = effDepth;
                next.parentIdx = curIdx;
              } else if (effDepth === next.depth && next.poweredBy !== cur.owner) {
                // Contested tie at exact same path length: core owner bias flips by relay count
                if (cur.relay && !grid[next.parentIdx]?.relay) {
                  next.poweredBy = cur.owner;
                  next.parentIdx = curIdx;
                }
              }
            }
            continue;
          }
          // Wire/relay node: conducts current from core or any already-powered wire!
          // That's the magic of "Live Wire Splice": tapping into rival's live trunk steals their trunk current!
          if (!next.powered) {
            next.powered = true;
            next.poweredBy = flowOwner;
            next.depth = cur.depth + 1;
            next.parentIdx = curIdx;
            q.push(nIdx);
          }
        }
      }

      // Count active watts for oscilloscope waveform
      let w1 = 0;
      let w2 = 0;
      for (let i = 0; i < grid.length; i++) {
        const g = grid[i];
        if (g.powered && g.type === 'wire') {
          if (g.owner === 1) w1 += g.relay ? 2 : 1;
          else if (g.owner === 2) w2 += g.relay ? 2 : 1;
        }
      }
      state.players[0].activeWatts = w1;
      state.players[1].activeWatts = w2;
    }

    function performAction(p) {
      if (!state || state.phase !== 'play' || p.actionCd > 0) return;
      const cell = state.grid[idxOf(p.col, p.row)];
      if (!cell || cell.type === 'core' || cell.type === 'bulb') {
        p.actionCd = 0.14;
        ctx.audio.playTone(180, 0.06, 'square', 0.08, 120);
        return;
      }

      const cx = cellCx(p.col);
      const cy = cellCy(p.row);

      if (cell.type === 'empty') {
        cell.type = 'wire';
        cell.owner = p.id;
        cell.relay = false;
        cell.lockT = 0;
        p.stats.wires++;
        p.actionCd = 0.16;
        p.pulseFlash = 1;
        addSpark(cx, cy, p.color, 9, 120);
        playSolder(p.id === 1);
      } else if (cell.type === 'wire' && cell.owner !== p.id) {
        if (cell.lockT > 0) {
          // Protected relay: shatter shield first
          cell.lockT = 0;
          cell.relay = false;
          p.actionCd = 0.25;
          addSpark(cx, cy, PAL.gold, 14, 160);
          addCallout('击穿护盾!', cx, cy - 22, PAL.gold);
          playSplice();
        } else {
          // Splice & hijack rival's live copper trace!
          cell.owner = p.id;
          cell.relay = false;
          cell.lockT = 1.6;
          p.stats.splices++;
          p.actionCd = 0.26;
          p.pulseFlash = 1;
          state.shake = Math.max(state.shake, 5);
          addSpark(cx, cy, p.color, 18, 210);
          addSpark(cx, cy, PAL.gold, 8, 160);
          addCallout('搭线窃电!', cx, cy - 24, p.color);
          playSplice();
        }
      } else if (cell.type === 'wire' && cell.owner === p.id) {
        if (!cell.relay) {
          cell.relay = true;
          cell.lockT = 4.5;
          p.stats.relays++;
          p.actionCd = 0.26;
          p.pulseFlash = 1;
          addSpark(cx, cy, PAL.gold, 14, 140);
          addCallout('增压继电!', cx, cy - 24, PAL.gold);
          playRelay(p.id === 1);
        } else {
          // Dismantle own wire to reroute
          cell.type = 'empty';
          cell.owner = 0;
          cell.relay = false;
          cell.lockT = 0;
          p.actionCd = 0.18;
          addSpark(cx, cy, PAL.copper, 7, 90);
          ctx.audio.playTone(300, 0.06, 'triangle', 0.12, 180);
        }
      }
      solveCircuits();
    }

    function updateHud() {
      if (!state) return;
      const p1 = state.players[0];
      const p2 = state.players[1];
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 目标${getTargetScore()}瓦 · 剩余${Math.ceil(state.timeLeft)}s`);
    }

    function finishMatch(winner, reason) {
      if (state.phase === 'matchover') return;
      state.phase = 'matchover';
      state.winner = winner;
      state.endReason = reason;
      state.overT = 0;
      ctx.reportScore(Math.max(state.players[0].score, state.players[1].score));
      ctx.reportState('won');
      updateHud();
      playWinFanfare();
    }

    function resetMatch() {
      held.clear();
      const grid = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c0 = 0; c0 < COLS; c0++) {
          grid.push({
            col: c0, row: r, type: 'empty', owner: 0,
            relay: false, lockT: 0, powered: false, poweredBy: 0,
            depth: 99, parentIdx: -1, bulbVal: 1, charge: 0, maxCharge: 3.2, chargeOwner: 0,
          });
        }
      }
      grid[idxOf(CORE_C, CORE_R)].type = 'core';

      // Starter copper stubs pointing toward both engineers so gameplay ignites immediately
      const p1Stub = grid[idxOf(CORE_C - 1, CORE_R)];
      p1Stub.type = 'wire'; p1Stub.owner = 1;
      const p2Stub = grid[idxOf(CORE_C + 1, CORE_R)];
      p2Stub.type = 'wire'; p2Stub.owner = 2;

      state = {
        phase: 'play',
        time: 0,
        timeLeft: ROUND_TIME,
        overT: 0,
        winner: 0,
        endReason: '',
        shake: 0,
        surgeTimer: 16,
        surgeActive: 0,
        cardT: 3.6,
        grid,
        players: [makePlayer(1), makePlayer(2)],
        particles: [],
        callouts: [],
        pulses: [],
      };

      // Spawn 4 pairs of bulbs (3 regular pairs + 1 golden Nixie pair)
      spawnBulbPair(false);
      spawnBulbPair(false);
      spawnBulbPair(false);
      spawnBulbPair(true);
      solveCircuits();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function stepSim(h) {
      if (!state) return;
      state.time += h;
      if (state.cardT > 0) state.cardT = Math.max(0, state.cardT - h);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 24);

      if (state.phase === 'matchover') {
        state.overT += h;
        updateVfx(h);
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) {
        updateHud();
        if (state.timeLeft <= 10 && state.timeLeft > 0) {
          ctx.audio.playTone(880, 0.045, 'sine', 0.08);
        }
      }

      // Periodic Overvoltage Surge (2x charging speed!)
      if (state.surgeActive > 0) {
        state.surgeActive = Math.max(0, state.surgeActive - h);
      } else {
        state.surgeTimer -= h;
        if (state.surgeTimer <= 0) {
          state.surgeActive = 6.0;
          state.surgeTimer = 18.0;
          state.shake = Math.max(state.shake, 6);
          addCallout('高压浪涌 ×2 充电!', FW * 0.5, BOARD_Y - 12, PAL.gold);
          playSurge();
        }
      }

      // Move engineer cursors smoothly
      const SPEED = 390;
      for (const p of state.players) {
        p.actionCd = Math.max(0, p.actionCd - h);
        p.pulseFlash = Math.max(0, p.pulseFlash - h * 3.5);
        let ix = 0;
        let iy = 0;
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
        if (len > 0) { ix /= len; iy /= len; }
        const k = 1 - Math.exp(-18 * h);
        p.vx += (ix * SPEED - p.vx) * k;
        p.vy += (iy * SPEED - p.vy) * k;
        p.x = clamp(p.x + p.vx * h, BOARD_X + 18, BOARD_X + BOARD_W - 18);
        p.y = clamp(p.y + p.vy * h, BOARD_Y + 18, BOARD_Y + BOARD_H - 18);
        p.col = clamp(Math.floor((p.x - BOARD_X) / CELL), 0, COLS - 1);
        p.row = clamp(Math.floor((p.y - BOARD_Y) / CELL), 0, ROWS - 1);
      }

      // Update grid shields, bulb charging, and electron pulses
      const surgeMult = state.surgeActive > 0 ? 2.0 : 1.0;
      let bulbCount = 0;
      let goldCount = 0;
      const target = getTargetScore();

      for (let i = 0; i < state.grid.length; i++) {
        const cell = state.grid[i];
        if (cell.lockT > 0) cell.lockT = Math.max(0, cell.lockT - h);

        if (cell.type === 'bulb') {
          bulbCount++;
          if (cell.bulbVal >= 3) goldCount++;
          if (cell.powered && cell.poweredBy > 0) {
            const parent = cell.parentIdx >= 0 ? state.grid[cell.parentIdx] : null;
            const relayBonus = parent && parent.relay ? 1.55 : 1.0;
            const rate = h * surgeMult * relayBonus;
            if (cell.chargeOwner === 0 || cell.chargeOwner === cell.poweredBy) {
              cell.chargeOwner = cell.poweredBy;
              cell.charge += rate;
            } else {
              // Siphoning away rival's stored charge!
              cell.charge -= rate * 1.45;
              if (cell.charge <= 0) {
                cell.charge = -cell.charge;
                cell.chargeOwner = cell.poweredBy;
              }
            }

            if (Math.random() < 0.08 * surgeMult && parent) {
              state.pulses.push({
                x: cellCx(parent.col), y: cellCy(parent.row),
                tx: cellCx(cell.col), ty: cellCy(cell.row),
                t: 0, color: cell.poweredBy === 1 ? PAL.p1 : PAL.p2,
              });
            }

            if (cell.charge >= cell.maxCharge) {
              const scorer = state.players[cell.chargeOwner - 1];
              const pts = cell.bulbVal;
              scorer.score += pts;
              scorer.stats.bulbs++;
              const bx = cellCx(cell.col);
              const by = cellCy(cell.row);
              addSpark(bx, by, pts >= 3 ? PAL.gold : scorer.color, pts >= 3 ? 28 : 16, 220);
              addCallout(pts >= 3 ? `金管满电 +${pts}!` : `+${pts}W`, bx, by - 22, pts >= 3 ? PAL.gold : scorer.color);
              state.shake = Math.max(state.shake, pts >= 3 ? 9 : 4);
              playBulbPop(pts, scorer.id === 1);
              // Clear popped bulb back to empty socket
              cell.type = 'empty';
              cell.owner = 0;
              cell.charge = 0;
              cell.chargeOwner = 0;
              cell.powered = false;
              cell.poweredBy = 0;
              bulbCount--;
              if (pts >= 3) goldCount--;
              solveCircuits();
              ctx.reportScore(Math.max(state.players[0].score, state.players[1].score));
              updateHud();
              if (scorer.score >= target) {
                finishMatch(scorer.id, `率先点亮 ${target} 瓦供电目标!`);
                return;
              }
            }
          } else if (cell.charge > 0) {
            cell.charge = Math.max(0, cell.charge - h * 0.25);
            if (cell.charge === 0) cell.chargeOwner = 0;
          }
        }
      }

      if (bulbCount < 6) spawnBulbPair(goldCount < 2);
      if (goldCount < 1 && Math.random() < h * 0.35) spawnCenterGoldBulb();

      if (state.timeLeft <= 0) {
        const s1 = state.players[0].score;
        const s2 = state.players[1].score;
        if (s1 > s2) finishMatch(1, '时间到 · 供电功率胜出!');
        else if (s2 > s1) finishMatch(2, '时间到 · 供电功率胜出!');
        else {
          const w1 = state.players[0].activeWatts;
          const w2 = state.players[1].activeWatts;
          finishMatch(w1 >= w2 ? 1 : 2, '同分加赛 · 活线电流胜出!');
        }
      }

      updateVfx(h);
    }

    function updateVfx(h) {
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vx *= Math.max(0, 1 - 4.5 * h);
        pt.vy *= Math.max(0, 1 - 4.5 * h);
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.pulses.length - 1; i >= 0; i--) {
        state.pulses[i].t += h * 4.2;
        if (state.pulses[i].t >= 1) state.pulses.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].life -= h;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }
    }

    // ---- Rendering (PCB Oscilloscope Aesthetic) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawOscilloscopePanel(x, y, w, h, p) {
      c.fillStyle = '#04120d';
      rr(x, y, w, h, 8);
      c.fill();
      c.strokeStyle = p.color;
      c.lineWidth = 1.6;
      c.stroke();

      // Grid
      c.strokeStyle = 'rgba(255,255,255,0.07)';
      c.lineWidth = 1;
      for (let gx = x + 16; gx < x + w; gx += 16) {
        c.beginPath(); c.moveTo(gx, y + 2); c.lineTo(gx, y + h - 2); c.stroke();
      }
      c.beginPath(); c.moveTo(x + 2, y + h * 0.5); c.lineTo(x + w - 2, y + h * 0.5); c.stroke();

      // Live sine wave reflecting active watts
      const amp = clamp(5 + p.activeWatts * 1.9, 5, h * 0.38);
      const freq = 0.08 + p.activeWatts * 0.008;
      c.strokeStyle = p.color;
      c.lineWidth = 2;
      c.beginPath();
      for (let px = 4; px < w - 4; px += 3) {
        const wy = y + h * 0.5 + Math.sin(px * freq + state.time * (8 + p.activeWatts * 0.4)) * amp;
        if (px === 4) c.moveTo(x + px, wy);
        else c.lineTo(x + px, wy);
      }
      c.stroke();

      c.fillStyle = p.color;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center';
      c.fillText(`${p.activeWatts}W LIVE`, x + w * 0.5, y + h - 8);
    }

    function render() {
      c.save();
      c.fillStyle = PAL.pcbBg;
      c.fillRect(0, 0, W, H);

      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        const sx = Math.sin(state.time * 73) * state.shake;
        const sy = Math.cos(state.time * 89) * state.shake;
        c.translate(sx, sy);
      }

      // Decorative IC chips & side oscilloscopes
      for (const ch of chips) {
        c.fillStyle = '#0d221a';
        rr(ch.x, ch.y, ch.w, ch.h, 6);
        c.fill();
        c.strokeStyle = 'rgba(212, 162, 56, 0.35)';
        c.lineWidth = 1.5;
        c.stroke();
        // IC legs
        c.fillStyle = PAL.copperDim;
        for (let py = ch.y + 14; py < ch.y + ch.h - 10; py += 16) {
          c.fillRect(ch.x - 8, py, 8, 5);
          c.fillRect(ch.x + ch.w, py, 8, 5);
        }
        c.fillStyle = PAL.silkscreen;
        c.font = `700 13px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ch.label, ch.x + ch.w * 0.5, ch.y + ch.h * 0.5);
      }

      drawOscilloscopePanel(20, 270, 114, 150, state.players[0]);
      drawOscilloscopePanel(FW - 134, 270, 114, 150, state.players[1]);

      // Main PCB substrate
      c.fillStyle = PAL.pcbBoard;
      rr(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 20, 14);
      c.fill();
      c.strokeStyle = state.surgeActive > 0 ? PAL.gold : PAL.copper;
      c.lineWidth = state.surgeActive > 0 ? 3.5 : 2.2;
      c.stroke();

      // PCB silkscreen grid & copper vias
      c.strokeStyle = PAL.pcbGrid;
      c.lineWidth = 1;
      for (let gx = 0; gx <= COLS; gx++) {
        c.beginPath();
        c.moveTo(BOARD_X + gx * CELL, BOARD_Y);
        c.lineTo(BOARD_X + gx * CELL, BOARD_Y + BOARD_H);
        c.stroke();
      }
      for (let gy = 0; gy <= ROWS; gy++) {
        c.beginPath();
        c.moveTo(BOARD_X, BOARD_Y + gy * CELL);
        c.lineTo(BOARD_X + BOARD_W, BOARD_Y + gy * CELL);
        c.stroke();
      }

      for (const v of vias) {
        c.strokeStyle = 'rgba(212, 162, 56, 0.22)';
        c.lineWidth = 1.4;
        c.beginPath(); c.arc(v.x, v.y, v.r, 0, TAU); c.stroke();
      }

      // Draw copper trace connections between adjacent conductors/core/bulbs
      const grid = state.grid;
      c.lineCap = 'round';
      for (let r = 0; r < ROWS; r++) {
        for (let c0 = 0; c0 < COLS; c0++) {
          const cur = grid[idxOf(c0, r)];
          if (cur.type === 'empty') continue;
          const x1 = cellCx(c0);
          const y1 = cellCy(r);
          // Only check right and down to avoid double-drawing
          for (const [dc, dr] of [[1, 0], [0, 1]]) {
            const nc = c0 + dc;
            const nr = r + dr;
            if (!inGrid(nc, nr)) continue;
            const nb = grid[idxOf(nc, nr)];
            if (nb.type === 'empty') continue;
            if (cur.type === 'bulb' && nb.type === 'bulb') continue;

            const x2 = cellCx(nc);
            const y2 = cellCy(nr);
            const live = cur.powered && nb.powered;
            const ownerColor = cur.owner === 1 ? PAL.p1 : cur.owner === 2 ? PAL.p2 : (nb.owner === 1 ? PAL.p1 : PAL.p2);

            // Base copper trace
            c.strokeStyle = live ? (cur.owner && nb.owner && cur.owner !== nb.owner ? PAL.gold : ownerColor) : PAL.copperDim;
            c.lineWidth = live ? 9 : 6;
            c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();

            // Inner glowing electron line when live
            if (live) {
              c.strokeStyle = state.surgeActive > 0 ? '#fff6b0' : '#ffffff';
              c.lineWidth = 2.4;
              c.setLineDash([8, 10]);
              c.lineDashOffset = -state.time * (state.surgeActive > 0 ? 120 : 65);
              c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
              c.setLineDash([]);
            }
          }
        }
      }

      // Draw individual grid nodes (Core, Wire Pads, Relays, Scoring Bulbs)
      for (let i = 0; i < grid.length; i++) {
        const cell = grid[i];
        const cx = cellCx(cell.col);
        const cy = cellCy(cell.row);

        if (cell.type === 'empty') {
          c.fillStyle = 'rgba(212, 162, 56, 0.24)';
          c.beginPath(); c.arc(cx, cy, 4, 0, TAU); c.fill();
        } else if (cell.type === 'core') {
          const pulse = 1 + Math.sin(state.time * 7) * 0.1;
          c.fillStyle = 'rgba(255, 224, 102, 0.22)';
          c.beginPath(); c.arc(cx, cy, 29 * pulse, 0, TAU); c.fill();
          c.fillStyle = PAL.core;
          c.beginPath(); c.arc(cx, cy, 20, 0, TAU); c.fill();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2.5;
          c.stroke();
          c.fillStyle = '#071b14';
          c.font = `900 14px ${FONT}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('HV', cx, cy + 1);
        } else if (cell.type === 'wire') {
          const pCol = cell.owner === 1 ? PAL.p1 : PAL.p2;
          c.fillStyle = cell.powered ? pCol : PAL.copperDim;
          c.beginPath(); c.arc(cx, cy, cell.relay ? 14 : 10, 0, TAU); c.fill();
          c.strokeStyle = cell.relay ? PAL.gold : '#071b14';
          c.lineWidth = cell.relay ? 3 : 2;
          c.stroke();
          // Solder center hole
          c.fillStyle = cell.powered ? '#ffffff' : '#0a261c';
          c.beginPath(); c.arc(cx, cy, 3.6, 0, TAU); c.fill();
          // Shield ring if splice-locked
          if (cell.lockT > 0) {
            c.strokeStyle = PAL.gold;
            c.lineWidth = 2;
            c.beginPath();
            c.arc(cx, cy, 18, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * clamp(cell.lockT / 4.5, 0, 1));
            c.stroke();
          }
        } else if (cell.type === 'bulb') {
          const isGold = cell.bulbVal >= 3;
          const pct = clamp(cell.charge / cell.maxCharge, 0, 1);
          const chCol = cell.chargeOwner === 1 ? PAL.p1 : cell.chargeOwner === 2 ? PAL.p2 : PAL.gold;
          // Socket housing
          c.fillStyle = '#0b1e17';
          c.beginPath(); c.arc(cx, cy, 22, 0, TAU); c.fill();
          c.strokeStyle = isGold ? PAL.gold : '#8bb8a1';
          c.lineWidth = isGold ? 2.8 : 1.8;
          c.stroke();
          // Charge fill ring
          if (pct > 0.01) {
            c.fillStyle = chCol;
            c.globalAlpha = 0.25 + pct * 0.55;
            c.beginPath(); c.arc(cx, cy, 19 * Math.sqrt(pct), 0, TAU); c.fill();
            c.globalAlpha = 1;
            c.strokeStyle = chCol;
            c.lineWidth = 4;
            c.beginPath();
            c.arc(cx, cy, 22, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * pct);
            c.stroke();
          }
          // Filament label
          c.fillStyle = pct > 0.4 ? '#ffffff' : (isGold ? PAL.gold : PAL.ink);
          c.font = `900 ${isGold ? 15 : 13}px ${FONT}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`${cell.bulbVal}W`, cx, cy + 1);
        }
      }

      // Electron pulses traveling into bulbs
      for (const pl of state.pulses) {
        const px = lerp(pl.x, pl.tx, pl.t);
        const py = lerp(pl.y, pl.ty, pl.t);
        c.fillStyle = pl.color;
        c.beginPath(); c.arc(px, py, 4.2, 0, TAU); c.fill();
      }

      // Draw both Engineer Soldering Cursors (with smoothNet!)
      for (const p of state.players) {
        const vx = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 18, 220);
        const vy = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 18, 220);
        // Snapped target cell bracket
        const tx = BOARD_X + p.col * CELL;
        const ty = BOARD_Y + p.row * CELL;
        c.strokeStyle = p.color;
        c.lineWidth = 2.6;
        const b = 12;
        c.beginPath();
        c.moveTo(tx + 4, ty + b); c.lineTo(tx + 4, ty + 4); c.lineTo(tx + b, ty + 4);
        c.moveTo(tx + CELL - b, ty + 4); c.lineTo(tx + CELL - 4, ty + 4); c.lineTo(tx + CELL - 4, ty + b);
        c.moveTo(tx + 4, ty + CELL - b); c.lineTo(tx + 4, ty + CELL - 4); c.lineTo(tx + b, ty + CELL - 4);
        c.moveTo(tx + CELL - b, ty + CELL - 4); c.lineTo(tx + CELL - 4, ty + CELL - 4); c.lineTo(tx + CELL - 4, ty + CELL - b);
        c.stroke();

        // Soldering probe reticle
        c.save();
        c.translate(vx, vy);
        c.fillStyle = p.id === 1 ? PAL.p1Glow : PAL.p2Glow;
        c.beginPath(); c.arc(0, 0, 15 + p.pulseFlash * 8, 0, TAU); c.fill();
        c.fillStyle = '#071b14';
        c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fill();
        c.strokeStyle = p.color;
        c.lineWidth = 2.8;
        c.stroke();
        c.fillStyle = '#ffffff';
        c.font = `900 10px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${p.id}`, 0, 0.5);
        c.restore();
      }

      // Sparks & floating callouts
      for (const pt of state.particles) {
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillStyle = pt.color;
        c.beginPath(); c.arc(pt.x, pt.y, pt.r, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;

      for (const co of state.callouts) {
        const p = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / 0.35, 0, 1);
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = '#04120d';
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 26);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y - p * 26);
      }
      c.globalAlpha = 1;

      // Top HUD bar (leaves top-right clear for arcade buttons)
      c.fillStyle = PAL.panel;
      rr(140, 12, 820, 56, 12);
      c.fill();
      c.strokeStyle = 'rgba(212, 162, 56, 0.45)';
      c.lineWidth = 1.5;
      c.stroke();

      const p1 = state.players[0];
      const p2 = state.players[1];
      c.textBaseline = 'middle';
      c.font = `900 22px ${FONT}`;
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText(`P1 ${p1.score}W`, 166, 40);

      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.fillText(`${p2.score}W P2`, 934, 40);

      c.textAlign = 'center';
      c.fillStyle = state.surgeActive > 0 ? PAL.gold : PAL.ink;
      c.font = `900 20px ${FONT}`;
      const timerTxt = state.surgeActive > 0
        ? `⚡ 浪涌×2 · ${Math.ceil(state.timeLeft)}s`
        : `活体电路抢供电 · ${Math.ceil(state.timeLeft)}s (目标 ${getTargetScore()}W)`;
      c.fillText(timerTxt, 550, 40);

      // Bottom controls strip
      c.fillStyle = 'rgba(4, 18, 13, 0.88)';
      c.fillRect(0, FH - 36, FW, 36);
      c.fillStyle = PAL.inkSoft;
      c.font = `600 14px ${FONT}`;
      c.textAlign = 'center';
      c.fillText('P1: WASD移动 · F/Space焊线/窃电/升继电  ｜  P2: IJKL或方向键移动 · O/Enter焊线/窃电/升继电  ｜  从中央HV核心接通灯泡即充能得分!', FW * 0.5, FH - 18);

      // Quick rules card on opening
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.94);
        c.fillStyle = 'rgba(5, 22, 16, 0.94)';
        rr(FW * 0.5 - 290, 124, 580, 128, 14);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.gold;
        c.font = `900 20px ${FONT}`;
        c.fillText('⚡ 活体电路抢供电 · 速览', FW * 0.5, 152);
        c.fillStyle = PAL.ink;
        c.font = `600 15px ${FONT}`;
        c.fillText('① 按 F / O 铺设铜线，将中央 HV 高压核接通至灯泡充能', FW * 0.5, 184);
        c.fillText('② 在对手活线上按 F / O 可【搭线窃电】劫走整条干线电力！', FW * 0.5, 210);
        c.fillText('③ 在己方铜线再按一次升级【增压继电】，抗窃电+加速充能', FW * 0.5, 234);
        c.globalAlpha = 1;
      }

      // Match over modal
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(4, 16, 12, ${0.72 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 560, ch = 350;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = '#082118';
        rr(cx0, cy0, cw, ch, 18);
        c.fill();
        c.strokeStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.lineWidth = 3;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = `900 32px ${FONT}`;
        c.fillText(`P${state.winner} 首席电路师胜出!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.gold;
        c.font = `700 18px ${FONT}`;
        c.fillText(`${state.endReason}  (${p1.score}W : ${p2.score}W)`, FW * 0.5, cy0 + 86);

        const rows = [
          ['点亮灯泡', p1.stats.bulbs, p2.stats.bulbs],
          ['铺设铜线', p1.stats.wires, p2.stats.wires],
          ['搭线窃电', p1.stats.splices, p2.stats.splices],
          ['增压继电', p1.stats.relays, p2.stats.relays],
        ];
        rows.forEach((row, idx) => {
          const ry = cy0 + 132 + idx * 32;
          c.font = `600 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.inkSoft; c.fillText(row[0], cx0 + 70, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1; c.fillText(String(row[1]), cx0 + 330, ry);
          c.fillStyle = PAL.p2; c.fillText(String(row[2]), cx0 + 455, ry);
        });

        const bw = 210, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 72;
        c.fillStyle = PAL.gold;
        rr(bx, by, bw, bh, 12);
        c.fill();
        c.fillStyle = '#061812';
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('再来一局', FW * 0.5, by + bh * 0.5 + 1);
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.restore();
      } else {
        rematchRect = { x: 0, y: 0, w: 0, h: 0 };
      }

      c.restore();
    }

    // ---- Input ----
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
      if (code === 'KeyF' || code === 'Space') performAction(state.players[0]);
      else if (code === 'Enter' || code === 'KeyO') performAction(state.players[1]);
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

    const cleanup = () => {
      held.clear();
      state = null;
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
