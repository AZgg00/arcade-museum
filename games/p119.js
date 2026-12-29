// p119 - 地铁修路王 (Metro Line Tycoon)
// Visual Style: 极简伦敦地铁线路图 (Minimalist London Transit Tube Map)
// Palette: ['#f7f5ee', '#cde2f0', '#1d1f23', '#dc241f', '#003688', '#e5a910']

export default {
  id: 'p119',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      paper: '#f7f5ee',
      grid: 'rgba(29, 31, 35, 0.055)',
      thames: '#c8e0f0',
      thamesRim: '#9ec5df',
      ink: '#1d1f23',
      inkSoft: '#636873',
      p1: '#dc241f', // Central Red Line
      p1Soft: 'rgba(220, 36, 31, 0.2)',
      p2: '#003688', // Piccadilly Blue Line
      p2Soft: 'rgba(0, 54, 136, 0.2)',
      gold: '#e5a910',
      green: '#00782a',
      purple: '#9b0056',
      white: '#ffffff',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Gill Sans",sans-serif';

    const DEFAULT_TARGET = 25;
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
    const MAX_TRACKS = 8;

    // 16 Iconic London Tube Map stations arranged cleanly on 45°/90° schematic coordinates
    const STATION_DEFS = [
      { id: 0, name: '帕丁顿', x: 165, y: 175, shape: 'circle' },
      { id: 1, name: '贝克街', x: 375, y: 165, shape: 'triangle' },
      { id: 2, name: '国王十字', x: 640, y: 150, shape: 'square' },
      { id: 3, name: '利物浦街', x: 905, y: 165, shape: 'triangle' },
      { id: 4, name: '斯特拉福', x: 1115, y: 175, shape: 'circle' },

      { id: 5, name: '诺丁山', x: 210, y: 315, shape: 'square' },
      { id: 6, name: '牛津广场', x: 460, y: 300, shape: 'circle' },
      { id: 7, name: '皮卡迪利', x: 640, y: 315, shape: 'diamond' },
      { id: 8, name: '银行站', x: 820, y: 300, shape: 'circle' },
      { id: 9, name: '金丝雀码头', x: 1070, y: 315, shape: 'square' },

      { id: 10, name: '南肯辛顿', x: 240, y: 495, shape: 'triangle' },
      { id: 11, name: '维多利亚', x: 465, y: 505, shape: 'square' },
      { id: 12, name: '滑铁卢', x: 640, y: 480, shape: 'circle' },
      { id: 13, name: '伦敦桥', x: 815, y: 505, shape: 'square' },
      { id: 14, name: '格林威治', x: 1040, y: 495, shape: 'triangle' },
      { id: 15, name: '温布尔登', x: 640, y: 610, shape: 'diamond' },
    ];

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

    function playTrackLay(isP1) {
      ctx.audio.playNoise(0.03, 0.14, 1200, 4200);
      ctx.audio.playTone(isP1 ? 493.88 : 440, 0.08, 'triangle', 0.16, isP1 ? 587.33 : 523.25);
    }
    function playHubChime() {
      ctx.audio.playTone(659.25, 0.14, 'sine', 0.18);
      ctx.setTimeout(() => ctx.audio.playTone(987.77, 0.2, 'triangle', 0.16), 80);
    }
    function playFareBell(vip, isP1) {
      const base = isP1 ? 587.33 : 523.25;
      ctx.audio.playTone(base, 0.1, 'sine', 0.15);
      if (vip) {
        ctx.setTimeout(() => ctx.audio.playTone(base * 1.25, 0.12, 'triangle', 0.16), 50);
        ctx.setTimeout(() => ctx.audio.playTone(base * 1.5, 0.18, 'sine', 0.16), 105);
      }
    }
    function playWin() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.22, 'triangle', 0.18), i * 85);
      });
    }

    function addSpark(x, y, col, n = 10, spd = 120) {
      for (let i = 0; i < n; i++) {
        if (state.particles.length > 220) state.particles.shift();
        const a = Math.random() * TAU;
        const v = spd * (0.3 + Math.random() * 0.85);
        state.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.32 + Math.random() * 0.35, max: 0.68, col, r: 2.5 + Math.random() * 2.5,
        });
      }
    }

    function addCallout(text, x, y, col) {
      state.callouts.push({ text, x, y, col, life: 1.05, max: 1.05 });
      if (state.callouts.length > 14) state.callouts.shift();
    }

    function makeTrain(lineId, slot, startIdx) {
      return {
        lineId,
        slot,
        segIdx: startIdx,
        t: 0,
        dir: slot === 0 ? 1 : -1,
        x: 0,
        y: 0,
        ang: 0,
      };
    }

    function makeLine(id) {
      const startSt = id === 1 ? [5, 6] : [9, 8];
      const st0 = STATION_DEFS[startSt[1]];
      return {
        id,
        name: id === 1 ? 'P1 红线中央地铁' : 'P2 蓝线皮卡迪利',
        color: id === 1 ? PAL.p1 : PAL.p2,
        x: st0.x,
        y: st0.y,
        vx: 0,
        vy: 0,
        hoverId: startSt[1],
        route: [...startSt], // ordered list of station IDs
        hubs: new Set(),
        trains: [makeTrain(id, 0, 0)],
        score: 0,
        actionCd: 0,
        stats: { tracks: 1, hubs: 0, regulars: 0, vips: 0 },
      };
    }

    function spawnPassenger(forceVip = false) {
      const st = state.stations[Math.floor(Math.random() * state.stations.length)];
      if (st.passengers.length >= 4) return;
      const vip = forceVip || Math.random() < 0.24;
      st.passengers.push({
        vip,
        val: vip ? 3 : 1,
        life: vip ? 11.5 : 17.0,
        maxLife: vip ? 11.5 : 17.0,
      });
      if (vip) {
        addSpark(st.x, st.y, PAL.gold, 12, 110);
        addCallout('★ VIP 候车!', st.x, st.y - 30, PAL.gold);
      }
    }

    function updateHud() {
      if (!state) return;
      const l1 = state.lines[0], l2 = state.lines[1];
      ctx.setHudInfo(`P1 ${l1.score} : ${l2.score} P2 · 客运目标${getTargetScore()} · ${Math.ceil(state.timeLeft)}s`);
    }

    function resetMatch() {
      held.clear();
      const stations = STATION_DEFS.map((s) => ({ ...s, passengers: [] }));
      state = {
        phase: 'play',
        time: 0,
        timeLeft: ROUND_TIME,
        spawnCd: 0.7,
        vipCd: 6.5,
        overT: 0,
        winner: 0,
        reason: '',
        shake: 0,
        cardT: 3.6,
        stations,
        lines: [makeLine(1), makeLine(2)],
        particles: [],
        callouts: [],
      };
      for (let i = 0; i < 6; i++) spawnPassenger(false);
      spawnPassenger(true);
      // Initialize train positions
      for (const ln of state.lines) {
        const sA = state.stations[ln.route[0]];
        ln.trains[0].x = sA.x;
        ln.trains[0].y = sA.y;
      }
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function triggerBuildOrHub(ln) {
      if (!state || state.phase !== 'play' || ln.actionCd > 0) return;
      const stId = ln.hoverId;
      if (stId < 0) return;
      const st = state.stations[stId];

      const inRouteIdx = ln.route.indexOf(stId);
      if (inRouteIdx >= 0) {
        // Already on our line -> Upgrade to Express Interchange Hub (or move to end of route if hubbed!)
        if (!ln.hubs.has(stId) && ln.hubs.size < 3) {
          ln.hubs.add(stId);
          ln.stats.hubs++;
          ln.actionCd = 0.35;
          // Unlock 2nd Express Train when first Hub is built!
          if (ln.trains.length < 2) {
            const tr = makeTrain(ln.id, 1, Math.max(0, ln.route.length - 2));
            tr.x = st.x; tr.y = st.y;
            ln.trains.push(tr);
            addCallout('枢纽加开快车!', st.x, st.y - 34, PAL.gold);
          } else {
            addCallout('快线换乘枢纽!', st.x, st.y - 34, PAL.gold);
          }
          addSpark(st.x, st.y, PAL.gold, 16, 140);
          playHubChime();
          return;
        }
        // Already a hub: pulse an express dispatch boost!
        ln.actionCd = 0.25;
        ctx.audio.playTone(540, 0.06, 'sine', 0.1, 720);
        return;
      }

      // Not on our line -> Lay a new track connecting from whichever end (head or tail) is closer!
      const headSt = state.stations[ln.route[0]];
      const tailSt = state.stations[ln.route[ln.route.length - 1]];
      const dHead = dist(st.x, st.y, headSt.x, headSt.y);
      const dTail = dist(st.x, st.y, tailSt.x, tailSt.y);

      if (dHead < dTail) {
        ln.route.unshift(stId);
        // Shift existing train segIdx by +1 since we prepended
        for (const tr of ln.trains) tr.segIdx = clamp(tr.segIdx + 1, 0, Math.max(0, ln.route.length - 2));
        if (ln.route.length > MAX_TRACKS + 1) {
          const removed = ln.route.pop();
          ln.hubs.delete(removed);
        }
      } else {
        ln.route.push(stId);
        if (ln.route.length > MAX_TRACKS + 1) {
          const removed = ln.route.shift();
          ln.hubs.delete(removed);
          for (const tr of ln.trains) tr.segIdx = Math.max(0, tr.segIdx - 1);
        }
      }

      ln.stats.tracks++;
      ln.actionCd = 0.22;
      addSpark(st.x, st.y, ln.color, 12, 130);
      addCallout(`铺设新站 ${st.name}`, st.x, st.y - 30, ln.color);
      playTrackLay(ln.id === 1);
    }

    function finishMatch(winner, reason) {
      if (state.phase === 'matchover') return;
      state.phase = 'matchover';
      state.winner = winner;
      state.reason = reason;
      state.overT = 0;
      ctx.reportScore(Math.max(state.lines[0].score, state.lines[1].score));
      ctx.reportState('won');
      updateHud();
      playWin();
    }

    function collectAtStation(ln, stId) {
      const st = state.stations[stId];
      if (!st || st.passengers.length === 0) return;
      // Scoop up to 2 waiting passengers (prioritizing Golden VIP!)
      st.passengers.sort((a, b) => (b.vip ? 1 : 0) - (a.vip ? 1 : 0));
      const take = Math.min(2, st.passengers.length);
      let gained = 0;
      let tookVip = false;
      for (let k = 0; k < take; k++) {
        const pax = st.passengers.shift();
        gained += pax.val;
        if (pax.vip) { tookVip = true; ln.stats.vips++; }
        else ln.stats.regulars++;
      }
      if (gained > 0) {
        ln.score += gained;
        addSpark(st.x, st.y, tookVip ? PAL.gold : ln.color, tookVip ? 20 : 10, 140);
        addCallout(tookVip ? `VIP专列 +${gained}!` : `+${gained} 客运`, st.x, st.y - 28, tookVip ? PAL.gold : ln.color);
        if (tookVip) state.shake = Math.max(state.shake, 5);
        playFareBell(tookVip, ln.id === 1);
        ctx.reportScore(Math.max(state.lines[0].score, state.lines[1].score));
        updateHud();
        if (ln.score >= getTargetScore()) {
          finishMatch(ln.id, `地铁干线率先运送 ${getTargetScore()} 客运分!`);
        }
      }
    }

    function stepSim(h) {
      if (!state) return;
      state.time += h;
      if (state.cardT > 0) state.cardT = Math.max(0, state.cardT - h);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 20);

      if (state.phase === 'matchover') {
        state.overT += h;
        updateVfx(h);
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      // Spawn commuters & Golden VIPs
      state.spawnCd -= h;
      if (state.spawnCd <= 0) {
        state.spawnCd = 1.65;
        spawnPassenger(false);
      }
      state.vipCd -= h;
      if (state.vipCd <= 0) {
        state.vipCd = 7.2;
        spawnPassenger(true);
      }

      // Tick waiting passenger impatience
      for (const st of state.stations) {
        for (let i = st.passengers.length - 1; i >= 0; i--) {
          st.passengers[i].life -= h;
          if (st.passengers[i].life <= 0) st.passengers.splice(i, 1);
        }
      }

      // 1. Move Transit Planner Cursors
      const CUR_SPD = 430;
      for (const ln of state.lines) {
        ln.actionCd = Math.max(0, ln.actionCd - h);
        let ix = 0, iy = 0;
        if (ln.id === 1) {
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
        ln.vx += (ix * CUR_SPD - ln.vx) * k;
        ln.vy += (iy * CUR_SPD - ln.vy) * k;
        ln.x = clamp(ln.x + ln.vx * h, 85, FW - 85);
        ln.y = clamp(ln.y + ln.vy * h, 96, FH - 58);

        // Snap hover highlight to nearest station
        let bestId = -1, bestD = 120;
        for (const st of state.stations) {
          const d = dist(ln.x, ln.y, st.x, st.y);
          if (d < bestD) { bestD = d; bestId = st.id; }
        }
        ln.hoverId = bestId;
      }

      // 2. Run Animated Metro Trains along each player's route!
      for (const ln of state.lines) {
        const segCount = ln.route.length - 1;
        if (segCount <= 0) continue;
        const hubBoost = 1 + ln.hubs.size * 0.16;
        const speed = 235 * hubBoost;

        for (const tr of ln.trains) {
          tr.segIdx = clamp(tr.segIdx, 0, segCount - 1);
          const aId = ln.route[tr.segIdx];
          const bId = ln.route[tr.segIdx + 1];
          const sA = state.stations[aId];
          const sB = state.stations[bId];
          const segLen = Math.max(1, dist(sA.x, sA.y, sB.x, sB.y));

          tr.t += tr.dir * (speed / segLen) * h;
          if (tr.t >= 1) {
            tr.t = 1;
            collectAtStation(ln, bId);
            if (state.phase === 'matchover') return;
            if (tr.segIdx < segCount - 1) {
              tr.segIdx++;
              tr.t = 0;
            } else {
              tr.dir = -1;
            }
          } else if (tr.t <= 0) {
            tr.t = 0;
            collectAtStation(ln, aId);
            if (state.phase === 'matchover') return;
            if (tr.segIdx > 0) {
              tr.segIdx--;
              tr.t = 1;
            } else {
              tr.dir = 1;
            }
          }

          const curA = state.stations[ln.route[clamp(tr.segIdx, 0, segCount - 1)]];
          const curB = state.stations[ln.route[clamp(tr.segIdx + 1, 0, segCount)]];
          tr.x = lerp(curA.x, curB.x, clamp(tr.t, 0, 1));
          tr.y = lerp(curA.y, curB.y, clamp(tr.t, 0, 1));
          tr.ang = Math.atan2((curB.y - curA.y) * tr.dir, (curB.x - curA.x) * tr.dir);
        }
      }

      if (state.timeLeft <= 0) {
        const l1 = state.lines[0], l2 = state.lines[1];
        finishMatch(l1.score >= l2.score ? 1 : 2, '末班车收班 · 客运总分胜出!');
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

    // ---- Rendering (Minimalist London Transit Tube Map) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function render() {
      c.save();
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, W, H);
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 71) * state.shake, Math.cos(state.time * 83) * state.shake);
      }

      // Subtle London Tube Map zone grid
      c.strokeStyle = PAL.grid;
      c.lineWidth = 1;
      for (let gx = 80; gx < FW; gx += 80) {
        c.beginPath(); c.moveTo(gx, 72); c.lineTo(gx, FH - 36); c.stroke();
      }
      for (let gy = 100; gy < FH - 36; gy += 80) {
        c.beginPath(); c.moveTo(0, gy); c.lineTo(FW, gy); c.stroke();
      }

      // Stylized Schematic River Thames Ribbon (45° geometric bends!)
      c.strokeStyle = PAL.thames;
      c.lineWidth = 44;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(0, 420);
      c.lineTo(310, 420);
      c.lineTo(395, 385);
      c.lineTo(680, 385);
      c.lineTo(765, 425);
      c.lineTo(1040, 425);
      c.lineTo(1125, 395);
      c.lineTo(FW, 395);
      c.stroke();

      c.fillStyle = '#5e8fae';
      c.font = `700 13px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('RIVER THAMES · 泰晤士河', 540, 385);

      // Draw Metro Track Lines (with clean parallel offset if both lines share a segment!)
      for (const ln of state.lines) {
        const off = ln.id === 1 ? -5 : 5;
        c.strokeStyle = ln.color;
        c.lineWidth = 9;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        for (let i = 0; i < ln.route.length; i++) {
          const st = state.stations[ln.route[i]];
          if (i === 0) c.moveTo(st.x + off, st.y + off);
          else c.lineTo(st.x + off, st.y + off);
        }
        c.stroke();
      }

      // Draw Stations (classic London Underground white-filled thick-ringed roundels!)
      for (const st of state.stations) {
        const on1 = state.lines[0].route.includes(st.id);
        const on2 = state.lines[1].route.includes(st.id);
        const isHub = state.lines[0].hubs.has(st.id) || state.lines[1].hubs.has(st.id);
        const rad = isHub ? 21 : 16;

        // Station circle
        c.fillStyle = PAL.white;
        c.beginPath(); c.arc(st.x, st.y, rad, 0, TAU); c.fill();
        c.strokeStyle = isHub ? PAL.gold : (on1 && on2 ? PAL.ink : on1 ? PAL.p1 : on2 ? PAL.p2 : PAL.ink);
        c.lineWidth = isHub ? 5 : 4;
        c.stroke();

        // Contested interchange inner ring
        if (on1 && on2) {
          c.strokeStyle = PAL.p1;
          c.lineWidth = 2.5;
          c.beginPath(); c.arc(st.x, st.y, rad - 5, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
          c.strokeStyle = PAL.p2;
          c.beginPath(); c.arc(st.x, st.y, rad - 5, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
        }
        if (isHub) {
          c.fillStyle = PAL.gold;
          c.font = `900 13px ${FONT}`;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('★', st.x, st.y + 1);
        }

        // Crisp station label underneath
        c.fillStyle = PAL.ink;
        c.font = `700 13px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'top';
        c.fillText(st.name, st.x, st.y + rad + 5);

        // Waiting Commuters & Golden VIPs perched neatly above station!
        for (let k = 0; k < st.passengers.length; k++) {
          const pax = st.passengers[k];
          const px = st.x + (k - (st.passengers.length - 1) * 0.5) * 19;
          const py = st.y - rad - 15;
          const urg = clamp(pax.life / pax.maxLife, 0, 1);

          if (pax.vip) {
            c.fillStyle = PAL.gold;
            c.beginPath(); c.arc(px, py, 9, 0, TAU); c.fill();
            c.strokeStyle = PAL.ink;
            c.lineWidth = 1.6;
            c.stroke();
            c.fillStyle = PAL.ink;
            c.font = `900 10px ${FONT}`;
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('3', px, py + 0.5);
          } else {
            c.fillStyle = PAL.ink;
            c.beginPath(); c.arc(px, py, 5.5, 0, TAU); c.fill();
          }
          // Impatience countdown arc if low
          if (urg < 0.45) {
            c.strokeStyle = PAL.p1;
            c.lineWidth = 2;
            c.beginPath(); c.arc(px, py, pax.vip ? 12 : 8.5, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * urg); c.stroke();
          }
        }
      }

      // Draw Animated Metro Trains (wrapped in smoothNet!)
      for (const ln of state.lines) {
        const off = ln.id === 1 ? -5 : 5;
        for (const tr of ln.trains) {
          const tx = sm(`tr_${ln.id}_${tr.slot}_x`, tr.x + off, 20, 220);
          const ty = sm(`tr_${ln.id}_${tr.slot}_y`, tr.y + off, 20, 220);
          c.save();
          c.translate(tx, ty);
          c.rotate(tr.ang);
          // Iconic rectangular London Tube train carriage
          c.fillStyle = ln.color;
          rr(-19, -9, 38, 18, 5);
          c.fill();
          c.strokeStyle = PAL.white;
          c.lineWidth = 2.2;
          c.stroke();
          // Illuminated carriage windows
          c.fillStyle = '#fff5cc';
          c.fillRect(-12, -4, 7, 8);
          c.fillRect(-1, -4, 7, 8);
          c.fillRect(10, -4, 5, 8);
          c.restore();
        }
      }

      // Draw Players' Transit Planner Cursors (wrapped in smoothNet!)
      for (const ln of state.lines) {
        const cx = sm(ln.id === 1 ? 'p1x' : 'p2x', ln.x, 18, 220);
        const cy = sm(ln.id === 1 ? 'p1y' : 'p2y', ln.y, 18, 220);

        if (ln.hoverId >= 0) {
          const hSt = state.stations[ln.hoverId];
          c.strokeStyle = ln.color;
          c.lineWidth = 3;
          c.setLineDash([6, 5]);
          c.beginPath(); c.arc(hSt.x, hSt.y, 28, 0, TAU); c.stroke();
          c.setLineDash([]);
        }

        // Classic London Roundel Cursor!
        c.fillStyle = PAL.white;
        c.beginPath(); c.arc(cx, cy, 13, 0, TAU); c.fill();
        c.strokeStyle = ln.color;
        c.lineWidth = 4;
        c.stroke();
        c.fillStyle = ln.color;
        c.fillRect(cx - 16, cy - 3.5, 32, 7);
        c.fillStyle = PAL.white;
        c.font = `900 9px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(`P${ln.id}`, cx, cy + 0.5);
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
        c.font = `900 17px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = PAL.paper;
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 24);
        c.fillStyle = co.col;
        c.fillText(co.text, co.x, co.y - p * 24);
      }
      c.globalAlpha = 1;

      // Top Transit HUD (leaves top-right clear)
      const l1 = state.lines[0], l2 = state.lines[1];
      c.fillStyle = PAL.white;
      rr(115, 12, 860, 52, 26);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 20px ${FONT}`;
      c.textAlign = 'left'; c.fillStyle = PAL.p1; c.fillText(`P1 红线 ${l1.score}分 (${l1.trains.length}车)`, 144, 38);
      c.textAlign = 'right'; c.fillStyle = PAL.p2; c.fillText(`(${l2.trains.length}车) ${l2.score}分 蓝线 P2`, 946, 38);
      c.textAlign = 'center'; c.fillStyle = PAL.ink; c.font = `900 19px ${FONT}`;
      c.fillText(`🚇 地铁修路王 · ${Math.ceil(state.timeLeft)}s (目标${getTargetScore()})`, 545, 38);

      // Bottom control strip
      c.fillStyle = PAL.ink;
      c.fillRect(0, FH - 34, FW, 34);
      c.fillStyle = PAL.paper;
      c.font = `600 13.5px ${FONT}`;
      c.fillText('P1: WASD移光标 · F/Space修轨/升枢纽  ｜  P2: IJKL/方向键移光标 · O/Enter修轨/升枢纽  ｜  在未通站按操作键延展地铁，在已通站升级★枢纽加开快车!', FW * 0.5, FH - 17);

      // Opening quick card
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.96);
        c.fillStyle = PAL.white;
        rr(FW * 0.5 - 295, 118, 590, 126, 14);
        c.fill();
        c.strokeStyle = PAL.p2;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = `900 20px ${FONT}`;
        c.fillText('🚇 地铁修路王 · 伦敦地下铁竞速', FW * 0.5, 146);
        c.font = `600 15px ${FONT}`;
        c.fillText('① 移动圆标至任意未通站点按 F / O，自动延伸地铁轨至该站！', FW * 0.5, 178);
        c.fillText('② 列车沿你修好的线路自动往返接客：普通乘客 +1、金色 VIP +3！', FW * 0.5, 204);
        c.fillText('③ 在已通站点再按 F / O 升级【★换乘枢纽】，全线提速并解锁第2列快车！', FW * 0.5, 228);
        c.globalAlpha = 1;
      }

      // Match over modal
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(29, 31, 35, ${0.68 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 540, ch = 342;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = PAL.paper;
        rr(cx0, cy0, cw, ch, 16);
        c.fill();
        c.strokeStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.lineWidth = 4;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = `900 30px ${FONT}`;
        c.fillText(`P${state.winner} 荣膺伦敦地铁大亨!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.ink;
        c.font = `700 17px ${FONT}`;
        c.fillText(`${state.reason}  (${l1.score} : ${l2.score})`, FW * 0.5, cy0 + 84);

        const rows = [
          ['运送金色 VIP', l1.stats.vips, l2.stats.vips],
          ['运送普通乘客', l1.stats.regulars, l2.stats.regulars],
          ['铺设铁轨段数', l1.stats.tracks, l2.stats.tracks],
          ['升级换乘枢纽', l1.stats.hubs, l2.stats.hubs],
        ];
        rows.forEach((row, idx) => {
          const ry = cy0 + 132 + idx * 31;
          c.font = `700 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.inkSoft; c.fillText(row[0], cx0 + 74, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1; c.fillText(String(row[1]), cx0 + 340, ry);
          c.fillStyle = PAL.p2; c.fillText(String(row[2]), cx0 + 455, ry);
        });

        const bw = 205, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 70;
        c.fillStyle = PAL.p2;
        rr(bx, by, bw, bh, 23);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('重绘新线', FW * 0.5, by + bh * 0.5 + 1);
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
      if (code === 'KeyF' || code === 'Space') triggerBuildOrHub(state.lines[0]);
      else if (code === 'Enter' || code === 'KeyO') triggerBuildOrHub(state.lines[1]);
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
