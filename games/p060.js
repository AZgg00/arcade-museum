// p060 - 双人胡桃木播棋 (2P Walnut Mancala)
// Visual Style: 手工雕花胡桃木棋盘 (古典与桌游)
// Palette: ['#5c3a21', '#eab308', '#38bdf8']

export default {
  id: 'p060',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      tableBase: '#3a2212',
      walnut: '#5c3a21',
      walnutLight: '#7c5130',
      walnutDark: '#2c190c',
      pitDeep: '#241308',
      pitRim: '#8c5e38',
      gold: '#eab308',
      goldSoft: 'rgba(234, 179, 8, 0.25)',
      goldBright: '#fde047',
      sky: '#38bdf8',
      skySoft: 'rgba(56, 189, 248, 0.25)',
      skyBright: '#bae6fd',
      cream: '#fef3c7',
      ink: '#1c1008',
    };

    const GEM_TYPES = [
      { fill: '#eab308', rim: '#a16207', hi: '#fef08a' }, // Amber Gold
      { fill: '#38bdf8', rim: '#0369a1', hi: '#e0f2fe' }, // Sky Sapphire
      { fill: '#f59e0b', rim: '#9a3412', hi: '#fde68a' }, // Topaz
      { fill: '#2dd4bf', rim: '#0f766e', hi: '#ccfbf1' }, // Turquoise
      { fill: '#fb7185', rim: '#9f1239', hi: '#ffe4e6' }, // Ruby
      { fill: '#c084fc', rim: '#6b21a8', hi: '#f3e8ff' }, // Amethyst
    ];

    const series = { p1: 0, p2: 0, draws: 0 };
    let pits = []; // 14 arrays of gem objects: 0..5 P1, 6 P1 Store, 7..12 P2, 13 P2 Store
    let turn = 1;  // 1 = P1 Gold (bottom), 2 = P2 Sky (top)
    let phase = 'playing'; // 'playing' | 'animating' | 'gameover'
    let winner = 0;
    let history = [];
    let extraStreak = 0;
    let totalCaptures = { 1: 0, 2: 0 };

    // Animation queues
    let sowJob = null;    // { player, queue: [{ gem, from, to, step }], timer, lastTo, total }
    let flying = [];      // { gem, x1, y1, x2, y2, t, dur, lift, targetPit, onLand, isCapture }
    let pitRipples = [];  // { pit, t, color }
    let particles = [];
    let callouts = [];
    let shakeTime = 0;
    let shakeMag = 0;
    let elapsed = 0;

    // Input & hover
    let hoverPit = -1;
    let kbActive = false;
    let kbPit = { 1: 0, 2: 12 }; // P1: 0..5, P2: 12..7
    let hoverBtn = null;

    // Layout & clickable rects
    let board = { x: 0, y: 0, w: 0, h: 0, pitR: 30, storeW: 60, storeH: 150 };
    let pitCenters = Array.from({ length: 14 }, () => ({ x: 0, y: 0 }));
    const btns = {
      undo: { x: 0, y: 0, w: 0, h: 0 },
      reset: { x: 0, y: 0, w: 0, h: 0 },
      rematch: { x: 0, y: 0, w: 0, h: 0 },
    };

    function makeGem(rng, id) {
      const gt = GEM_TYPES[id % GEM_TYPES.length];
      const ang = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * 0.62;
      return {
        id,
        fill: gt.fill,
        rim: gt.rim,
        hi: gt.hi,
        ox: Math.cos(ang) * rad,
        oy: Math.sin(ang) * rad,
        rot: (rng() - 0.5) * 0.8,
        scale: 0.9 + rng() * 0.18,
      };
    }

    function initGame() {
      const rng = createSeededRng(Math.floor(Math.random() * 0xffff) & 0xffff);
      pits = Array.from({ length: 14 }, () => []);
      let gid = 0;
      for (let i = 0; i < 14; i++) {
        if (i === 6 || i === 13) continue;
        for (let k = 0; k < 4; k++) pits[i].push(makeGem(rng, gid++));
      }
      turn = 1;
      phase = 'playing';
      winner = 0;
      history = [];
      extraStreak = 0;
      totalCaptures = { 1: 0, 2: 0 };
      sowJob = null;
      flying = [];
      pitRipples = [];
      particles = [];
      callouts = [];
      hoverPit = -1;
      kbPit = { 1: 0, 2: 12 };
      computeLayout();
      syncHud();
      ctx.reportState('playing');
    }

    function syncHud() {
      const s1 = pits[6]?.length || 0;
      const s2 = pits[13]?.length || 0;
      if (phase === 'gameover') {
        const res = winner === 0 ? '平局!' : (winner === 1 ? 'P1黄金胜!' : 'P2蓝宝胜!');
        ctx.setHudInfo(`${res} ${s1}:${s2}`);
      } else {
        const who = turn === 1 ? 'P1黄金(下排)' : 'P2蓝宝(上排)';
        const ext = extraStreak > 0 ? ' · 连走中!' : '';
        ctx.setHudInfo(`${who}${ext} ｜ 金 ${s1} : 蓝 ${s2}`);
      }
    }

    function computeLayout() {
      const topH = 92;
      const botH = 38;
      const availW = W - 28;
      const availH = H - topH - botH - 18;
      const bw = Math.min(availW, 820, availH * 2.25);
      const bh = clamp(bw * 0.45, 170, Math.min(availH, 340));
      const bx = (W - bw) * 0.5;
      const by = topH + (availH - bh) * 0.5;

      const storeW = bw * 0.115;
      const storeH = bh * 0.78;
      const innerX = bx + storeW + bw * 0.045;
      const innerW = bw - (storeW + bw * 0.045) * 2;
      const colStep = innerW / 6;
      const pitR = Math.min(colStep * 0.4, bh * 0.195);

      board = { x: bx, y: by, w: bw, h: bh, pitR, storeW, storeH };

      // Left Store = P2 (index 13), Right Store = P1 (index 6)
      pitCenters[13] = { x: bx + storeW * 0.5 + bw * 0.02, y: by + bh * 0.5 };
      pitCenters[6] = { x: bx + bw - storeW * 0.5 - bw * 0.02, y: by + bh * 0.5 };

      const topRowY = by + bh * 0.285;
      const botRowY = by + bh * 0.715;
      for (let col = 0; col < 6; col++) {
        const cx = innerX + (col + 0.5) * colStep;
        pitCenters[col] = { x: cx, y: botRowY };      // P1: 0..5 left-to-right
        pitCenters[12 - col] = { x: cx, y: topRowY }; // P2: 12..7 left-to-right
      }

      const btnW = 56;
      const btnH = 26;
      btns.undo = { x: W * 0.5 - btnW - 5, y: 60, w: btnW, h: btnH };
      btns.reset = { x: W * 0.5 + 5, y: 60, w: btnW, h: btnH };
      const cy = H * 0.5 - 112;
      btns.rematch = { x: W * 0.5 - 92, y: cy + 168, w: 184, h: 40 };
    }

    function isOwnPit(pitIdx, player) {
      return player === 1 ? (pitIdx >= 0 && pitIdx <= 5) : (pitIdx >= 7 && pitIdx <= 12);
    }

    function isPlayable(pitIdx, player = turn) {
      return phase === 'playing' && isOwnPit(pitIdx, player) && pits[pitIdx].length > 0;
    }

    // Pure lookahead for hover/selection preview
    function simulateMove(pitIdx, player) {
      const count = pits[pitIdx].length;
      if (!isOwnPit(pitIdx, player) || count === 0) return null;
      const oppStore = player === 1 ? 13 : 6;
      const ownStore = player === 1 ? 6 : 13;
      const counts = pits.map((p) => p.length);
      counts[pitIdx] = 0;
      let cur = pitIdx;
      const path = [];
      for (let k = 0; k < count; k++) {
        cur = (cur + 1) % 14;
        if (cur === oppStore) cur = (cur + 1) % 14;
        counts[cur]++;
        path.push(cur);
      }
      const extraTurn = cur === ownStore;
      let captureCount = 0;
      if (!extraTurn && isOwnPit(cur, player) && counts[cur] === 1) {
        const opp = 12 - cur;
        if (counts[opp] > 0) captureCount = counts[opp] + 1;
      }
      return { endPit: cur, extraTurn, captureCount, path };
    }

    function spawnParticles(x, y, color, count = 12, spread = 130) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 35 + Math.random() * spread;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 2.2 + Math.random() * 3.5,
          color,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.35,
        });
      }
    }

    function addCallout(x, y, text, color) {
      callouts.push({ x, y, text, color, t: 0, dur: 1.25 });
    }

    function triggerShake(mag, dur = 0.2) {
      shakeMag = Math.max(shakeMag, mag);
      shakeTime = Math.max(shakeTime, dur);
    }

    function startSow(pitIdx) {
      if (!isPlayable(pitIdx, turn)) return false;

      // Save undo snapshot
      history.push({
        pits: pits.map((arr) => arr.map((g) => ({ ...g }))),
        turn,
        extraStreak,
        totalCaptures: { ...totalCaptures },
      });

      const player = turn;
      const oppStore = player === 1 ? 13 : 6;
      const scooped = pits[pitIdx].splice(0);
      const queue = [];
      let cur = pitIdx;
      for (let i = 0; i < scooped.length; i++) {
        const prev = cur;
        cur = (cur + 1) % 14;
        if (cur === oppStore) cur = (cur + 1) % 14;
        queue.push({ gem: scooped[i], from: prev, to: cur, step: i });
      }

      phase = 'animating';
      ctx.audio.sfx('click', 'wood');
      const pc = pitCenters[pitIdx];
      spawnParticles(pc.x, pc.y, player === 1 ? PAL.gold : PAL.sky, 8, 70);

      sowJob = {
        player,
        queue,
        idx: 0,
        timer: 0,
        lastTo: cur,
        total: scooped.length,
        settled: 0,
      };
      return true;
    }

    function finishMove(player, lastTo) {
      const ownStore = player === 1 ? 6 : 13;
      const pColor = player === 1 ? PAL.goldBright : PAL.skyBright;

      // Rule 1: Free extra turn if last bead lands in own store
      if (lastTo === ownStore) {
        extraStreak++;
        ctx.audio.sfx('bell', 'wood');
        const sc = pitCenters[ownStore];
        spawnParticles(sc.x, sc.y, pColor, 20, 150);
        addCallout(sc.x, sc.y - 26, '落入计分坑 · 再走一步!', pColor);
        checkEndgame(player);
        return;
      }

      // Rule 2: Capture if last bead lands in an empty own pit AND opposite pit has beads
      if (isOwnPit(lastTo, player) && pits[lastTo].length === 1) {
        const opp = 12 - lastTo;
        if (pits[opp].length > 0) {
          const captured = [...pits[opp].splice(0), ...pits[lastTo].splice(0)];
          const totalCap = captured.length;
          totalCaptures[player] += totalCap;
          extraStreak = 0;
          const sc = pitCenters[ownStore];
          const oc = pitCenters[opp];
          const lc = pitCenters[lastTo];
          ctx.audio.sfx('score', 'guzheng');
          ctx.setTimeout(() => ctx.audio.playTone(784, 0.2, 'triangle', 0.3, 1046), 70);
          triggerShake(7, 0.24);
          spawnParticles(oc.x, oc.y, pColor, 18, 160);
          addCallout((oc.x + lc.x) * 0.5, board.y + board.h * 0.5, `空坑截胡！+${totalCap} 颗宝石！`, pColor);

          let landedCap = 0;
          captured.forEach((gem, k) => {
            const src = k < captured.length - 1 ? oc : lc;
            flying.push({
              gem,
              x1: src.x + gem.ox * board.pitR * 0.5,
              y1: src.y + gem.oy * board.pitR * 0.5,
              x2: sc.x + gem.ox * board.storeW * 0.34,
              y2: sc.y + gem.oy * board.storeH * 0.38,
              t: -k * 0.03,
              dur: 0.36,
              lift: 46 + (k % 3) * 10,
              targetPit: ownStore,
              isCapture: true,
              onLand: () => {
                pits[ownStore].push(gem);
                pitRipples.push({ pit: ownStore, t: 0, color: pColor });
                ctx.audio.playTone(580 + landedCap * 32, 0.06, 'triangle', 0.16);
                landedCap++;
                if (landedCap === captured.length) {
                  checkEndgame(3 - player);
                }
              },
            });
          });
          return;
        }
      }

      // Normal end of turn
      extraStreak = 0;
      checkEndgame(3 - player);
    }

    function checkEndgame(nextTurn) {
      const p1Sum = pits.slice(0, 6).reduce((a, b) => a + b.length, 0);
      const p2Sum = pits.slice(7, 13).reduce((a, b) => a + b.length, 0);

      if (p1Sum > 0 && p2Sum > 0) {
        turn = nextTurn;
        phase = 'playing';
        // Keep keyboard cursor on a valid non-empty pit
        ensureValidKbPit(turn);
        syncHud();
        return;
      }

      // Sweep remaining gems on the non-empty side into its owner's store
      const sweepList = [];
      if (p1Sum > 0) {
        for (let i = 0; i <= 5; i++) {
          while (pits[i].length) sweepList.push({ gem: pits[i].pop(), from: i, to: 6 });
        }
      }
      if (p2Sum > 0) {
        for (let i = 7; i <= 12; i++) {
          while (pits[i].length) sweepList.push({ gem: pits[i].pop(), from: i, to: 13 });
        }
      }

      const finalize = () => {
        phase = 'gameover';
        const s1 = pits[6].length;
        const s2 = pits[13].length;
        if (s1 > s2) { winner = 1; series.p1++; }
        else if (s2 > s1) { winner = 2; series.p2++; }
        else { winner = 0; series.draws++; }

        ctx.audio.sfx('win', 'wood');
        const col = winner === 1 ? PAL.goldBright : (winner === 2 ? PAL.skyBright : PAL.cream);
        for (let k = 0; k < 4; k++) {
          spawnParticles(W * (0.25 + k * 0.17), H * 0.45, col, 18, 200);
        }
        ctx.reportScore(Math.max(s1, s2));
        ctx.reportState('won');
        syncHud();
      };

      if (sweepList.length === 0) {
        finalize();
        return;
      }

      addCallout(W * 0.5, board.y + board.h * 0.5, '一方清空 · 剩余宝石归库！', PAL.cream);
      let done = 0;
      sweepList.forEach((item, k) => {
        const fc = pitCenters[item.from];
        const tc = pitCenters[item.to];
        flying.push({
          gem: item.gem,
          x1: fc.x, y1: fc.y,
          x2: tc.x + item.gem.ox * board.storeW * 0.34,
          y2: tc.y + item.gem.oy * board.storeH * 0.38,
          t: -k * 0.025,
          dur: 0.34,
          lift: 38,
          targetPit: item.to,
          onLand: () => {
            pits[item.to].push(item.gem);
            ctx.audio.playTone(460 + done * 18, 0.05, 'triangle', 0.14);
            done++;
            if (done === sweepList.length) finalize();
          },
        });
      });
    }

    function ensureValidKbPit(player) {
      if (isOwnPit(kbPit[player], player) && pits[kbPit[player]].length > 0) return;
      const list = player === 1 ? [0, 1, 2, 3, 4, 5] : [12, 11, 10, 9, 8, 7];
      for (const idx of list) {
        if (pits[idx].length > 0) { kbPit[player] = idx; return; }
      }
    }

    function undoMove() {
      if (phase !== 'playing' || history.length === 0) return;
      const snap = history.pop();
      pits = snap.pits;
      turn = snap.turn;
      extraStreak = snap.extraStreak;
      totalCaptures = snap.totalCaptures;
      ctx.audio.sfx('click', 'wood');
      ensureValidKbPit(turn);
      syncHud();
    }

    // Pointer handling
    function hitRect(px, py, r) {
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    function findPitAt(px, py) {
      const hitR = board.pitR * 1.18;
      for (let i = 0; i < 14; i++) {
        if (i === 6 || i === 13) continue;
        const pc = pitCenters[i];
        if (Math.hypot(px - pc.x, py - pc.y) <= hitR) return i;
      }
      return -1;
    }

    function getCanvasPoint(ev) {
      const rect = view.canvas.getBoundingClientRect();
      return {
        x: ((ev.clientX - rect.left) / rect.width) * W,
        y: ((ev.clientY - rect.top) / rect.height) * H,
      };
    }

    function handlePointerDown(ev) {
      ev.preventDefault();
      ctx.audio.ensure();
      kbActive = false;
      const pt = getCanvasPoint(ev);

      if (hitRect(pt.x, pt.y, btns.undo)) { undoMove(); return; }
      if (hitRect(pt.x, pt.y, btns.reset)) { ctx.audio.sfx('click', 'wood'); initGame(); return; }

      if (phase === 'gameover') {
        if (hitRect(pt.x, pt.y, btns.rematch)) {
          ctx.audio.sfx('click', 'wood');
          initGame();
        }
        return;
      }
      if (phase !== 'playing') return;
      if (ev.__arcadeSide && ((ev.__arcadeSide === 'P1' && turn !== 1) || (ev.__arcadeSide === 'P2' && turn !== 2))) {
        return;
      }

      const idx = findPitAt(pt.x, pt.y);
      if (idx !== -1) {
        if (isPlayable(idx, turn)) {
          startSow(idx);
        } else {
          ctx.audio.playTone(180, 0.08, 'sawtooth', 0.14, 130);
          const pc = pitCenters[idx];
          const msg = isOwnPit(idx, turn) ? '此坑已空!' : (turn === 1 ? '请选下排金坑!' : '请选上排蓝坑!');
          addCallout(pc.x, pc.y - 16, msg, '#fca5a5');
        }
      }
    }

    function handlePointerMove(ev) {
      const pt = getCanvasPoint(ev);
      hoverBtn = null;
      for (const k of Object.keys(btns)) {
        if (k === 'rematch' && phase !== 'gameover') continue;
        if (hitRect(pt.x, pt.y, btns[k])) { hoverBtn = k; break; }
      }
      hoverPit = phase === 'playing' ? findPitAt(pt.x, pt.y) : -1;
    }

    view.canvas.style.touchAction = 'none';
    view.canvas.addEventListener('pointerdown', handlePointerDown);
    view.canvas.addEventListener('pointermove', handlePointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', handlePointerDown);
      view.canvas.removeEventListener('pointermove', handlePointerMove);
    });

    // Keyboard controls: P1 A/D + Space/F (bottom 0..5), P2 J/L (ArrowLeft/Right) + O/Enter (top 12..7)
    function stepKbPit(player, dir) {
      kbActive = true;
      const order = player === 1 ? [0, 1, 2, 3, 4, 5] : [12, 11, 10, 9, 8, 7];
      let pos = order.indexOf(kbPit[player]);
      if (pos < 0) pos = 0;
      for (let tries = 0; tries < 6; tries++) {
        pos = (pos + dir + 6) % 6;
        if (pits[order[pos]].length > 0) {
          kbPit[player] = order[pos];
          ctx.audio.playTone(360 + pos * 24, 0.035, 'triangle', 0.1);
          return;
        }
      }
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (phase === 'gameover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') {
          ctx.audio.sfx('click', 'wood');
          initGame();
        }
        return;
      }
      if (e.code === 'KeyR') { initGame(); return; }
      if (e.code === 'KeyZ' || e.code === 'Backspace') { undoMove(); return; }
      if (phase !== 'playing') return;

      if (turn === 1) {
        if (e.code === 'KeyA' || e.code === 'KeyW') stepKbPit(1, -1);
        else if (e.code === 'KeyD' || e.code === 'KeyS') stepKbPit(1, 1);
        else if (e.code === 'Space' || e.code === 'KeyF') {
          kbActive = true;
          ensureValidKbPit(1);
          startSow(kbPit[1]);
        }
      } else {
        if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') stepKbPit(2, -1);
        else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') stepKbPit(2, 1);
        else if (e.code === 'Enter') {
          kbActive = true;
          ensureValidKbPit(2);
          startSow(kbPit[2]);
        }
      }
    }, 'keydown');

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      computeLayout();
    });

    // Drawing helpers
    function drawRoundRect(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawGem(x, y, r, gem) {
      c.save();
      c.translate(x, y);
      c.rotate(gem.rot);
      const rx = r * gem.scale;
      const ry = r * gem.scale * 0.86;

      // Ground contact shadow
      c.fillStyle = 'rgba(0, 0, 0, 0.36)';
      c.beginPath();
      c.ellipse(1.2, 2.2, rx, ry, 0, 0, Math.PI * 2);
      c.fill();

      // Jewel body radial gradient
      const g = c.createRadialGradient(-rx * 0.3, -ry * 0.32, rx * 0.1, 0, 0, rx * 1.1);
      g.addColorStop(0, gem.hi);
      g.addColorStop(0.42, gem.fill);
      g.addColorStop(1, gem.rim);
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      c.fill();

      // Specular glint
      c.fillStyle = 'rgba(255, 255, 255, 0.72)';
      c.beginPath();
      c.ellipse(-rx * 0.28, -ry * 0.28, rx * 0.28, ry * 0.18, -0.45, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawBackdrop() {
      ctx.styles.drawWood(c, W, H, PAL.tableBase, 'rgba(18, 9, 3, 0.25)');
      const vig = c.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.18, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(255, 214, 150, 0.08)');
      vig.addColorStop(1, 'rgba(10, 4, 1, 0.58)');
      c.fillStyle = vig;
      c.fillRect(0, 0, W, H);
    }

    function drawHeader() {
      const cardW = clamp(W * 0.27, 114, 184);
      const cardH = 48;
      const cardY = 8;

      const drawCard = (x, p, label, col, storeIdx) => {
        const active = phase !== 'gameover' && turn === p;
        c.save();
        if (active) {
          c.shadowColor = col;
          c.shadowBlur = 14;
        }
        c.fillStyle = active ? 'rgba(52, 31, 16, 0.96)' : 'rgba(34, 20, 10, 0.8)';
        drawRoundRect(x, cardY, cardW, cardH, 10);
        c.fill();
        c.shadowBlur = 0;

        c.strokeStyle = active ? col : 'rgba(180, 130, 75, 0.35)';
        c.lineWidth = active ? 2.4 : 1.2;
        c.stroke();

        c.fillStyle = col;
        c.font = '700 13px system-ui, sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText(label, x + 12, cardY + 7);

        c.fillStyle = '#d6c3a5';
        c.font = '600 11px system-ui, sans-serif';
        const sub = active ? (extraStreak > 0 ? '★ 连走中!' : '● 轮到播撒') : `胜场 ${p === 1 ? series.p1 : series.p2}`;
        c.fillText(sub, x + 12, cardY + 26);

        c.fillStyle = col;
        c.font = '800 26px system-ui, sans-serif';
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        c.fillText(String(pits[storeIdx].length), x + cardW - 12, cardY + cardH * 0.52);
        c.restore();
      };

      // P2 is left store (top row), P1 is right store (bottom row)
      drawCard(14, 2, 'P2 蓝宝(上)', PAL.sky, 13);
      drawCard(W - cardW - 14, 1, 'P1 黄金(下)', PAL.gold, 6);

      // Center title & controls
      c.fillStyle = PAL.cream;
      c.font = `800 ${W < 420 ? 14 : 17}px Georgia, "Songti SC", serif`;
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.fillText('胡桃木播棋', W * 0.5, 11);

      c.fillStyle = 'rgba(254, 243, 199, 0.7)';
      c.font = '600 11px system-ui, sans-serif';
      c.fillText('逆时针播撒 ↺', W * 0.5, 31);

      const drawBtn = (key, label) => {
        const r = btns[key];
        const disabled = key === 'undo' && (phase !== 'playing' || history.length === 0);
        c.save();
        c.globalAlpha = disabled ? 0.42 : 1;
        c.fillStyle = hoverBtn === key ? '#7c5130' : '#4a2e19';
        drawRoundRect(r.x, r.y, r.w, r.h, 7);
        c.fill();
        c.strokeStyle = 'rgba(234, 179, 8, 0.45)';
        c.lineWidth = 1.2;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '700 12px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, r.x + r.w * 0.5, r.y + r.h * 0.5);
        c.restore();
      };
      drawBtn('undo', '悔棋');
      drawBtn('reset', '重开');
    }

    function drawWalnutBoard() {
      const { x, y, w, h, pitR, storeW, storeH } = board;
      const rad = clamp(h * 0.14, 22, 36);

      c.save();
      // Drop shadow on table
      c.shadowColor = 'rgba(0, 0, 0, 0.62)';
      c.shadowBlur = 28;
      c.shadowOffsetY = 12;
      const bodyGrad = c.createLinearGradient(x, y, x, y + h);
      bodyGrad.addColorStop(0, '#744a2a');
      bodyGrad.addColorStop(0.5, PAL.walnut);
      bodyGrad.addColorStop(1, '#442915');
      c.fillStyle = bodyGrad;
      drawRoundRect(x, y, w, h, rad);
      c.fill();
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;

      // Subtle carved wood grain clipped to slab
      c.save();
      drawRoundRect(x, y, w, h, rad);
      c.clip();
      c.strokeStyle = 'rgba(28, 14, 5, 0.22)';
      c.lineWidth = 1.6;
      for (let gy = y + 8; gy < y + h; gy += 10) {
        c.beginPath();
        c.moveTo(x, gy);
        for (let gx = x; gx <= x + w; gx += 48) {
          c.lineTo(gx, gy + Math.sin(gx * 0.018 + gy * 0.09) * 2.8);
        }
        c.stroke();
      }
      c.restore();

      // Bevel outer rim & inlaid brass filigree frame
      c.strokeStyle = '#99683f';
      c.lineWidth = 2.6;
      drawRoundRect(x + 1.5, y + 1.5, w - 3, h - 3, rad - 1);
      c.stroke();

      c.strokeStyle = 'rgba(234, 179, 8, 0.42)';
      c.lineWidth = 1.3;
      drawRoundRect(x + 9, y + 9, w - 18, h - 18, rad - 7);
      c.stroke();

      // Carved center divider & brass rivets
      c.strokeStyle = 'rgba(234, 179, 8, 0.28)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x + storeW + w * 0.055, y + h * 0.5);
      c.lineTo(x + w - storeW - w * 0.055, y + h * 0.5);
      c.stroke();

      const rivets = [
        [x + 17, y + 17], [x + w - 17, y + 17],
        [x + 17, y + h - 17], [x + w - 17, y + h - 17],
      ];
      for (const [rx, ry] of rivets) {
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.arc(rx, ry, 3.6, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(rx - 1, ry - 1, 1.3, 0, Math.PI * 2);
        c.fill();
      }

      // Preview simulation for active hovered/selected pit
      const activePit = phase === 'playing'
        ? (kbActive ? kbPit[turn] : (isPlayable(hoverPit, turn) ? hoverPit : -1))
        : -1;
      const preview = activePit !== -1 ? simulateMove(activePit, turn) : null;

      // Draw Stores (13 = P2 Left, 6 = P1 Right)
      const drawStore = (idx, col, label) => {
        const pc = pitCenters[idx];
        const sx = pc.x - storeW * 0.5;
        const sy = pc.y - storeH * 0.5;
        const isEnd = preview && preview.endPit === idx;

        // Recessed wood bowl
        const sg = c.createRadialGradient(pc.x, pc.y + storeH * 0.12, storeW * 0.1, pc.x, pc.y, storeH * 0.65);
        sg.addColorStop(0, '#3a2110');
        sg.addColorStop(0.75, PAL.pitDeep);
        sg.addColorStop(1, '#140a04');
        c.fillStyle = sg;
        drawRoundRect(sx, sy, storeW, storeH, storeW * 0.48);
        c.fill();

        c.strokeStyle = isEnd ? col : 'rgba(153, 104, 63, 0.55)';
        c.lineWidth = isEnd ? 3 : 1.8;
        c.stroke();

        // Gems in store
        const gemR = clamp(pitR * 0.27, 6.5, 11);
        for (const gem of pits[idx]) {
          drawGem(pc.x + gem.ox * storeW * 0.34, pc.y + gem.oy * storeH * 0.36, gemR, gem);
        }

        // Store count badge
        c.fillStyle = col;
        c.font = '800 18px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(pits[idx].length), pc.x, sy - 11);

        c.fillStyle = 'rgba(254, 243, 199, 0.72)';
        c.font = '700 10px system-ui, sans-serif';
        c.fillText(label, pc.x, sy + storeH + 11);

        if (isEnd && preview.extraTurn) {
          c.fillStyle = col;
          c.font = '800 12px system-ui, sans-serif';
          c.fillText('★ 再走一步!', pc.x, pc.y);
        }
      };

      drawStore(13, PAL.sky, 'P2 计分坑');
      drawStore(6, PAL.gold, 'P1 计分坑');

      // Draw 12 Small Pits
      const gemR = clamp(pitR * 0.28, 7, 11.5);
      for (let i = 0; i < 14; i++) {
        if (i === 6 || i === 13) continue;
        const pc = pitCenters[i];
        const isP1Pit = i <= 5;
        const ownerCol = isP1Pit ? PAL.gold : PAL.sky;
        const playable = isPlayable(i, turn);
        const isSelected = i === activePit;
        const isEnd = preview && preview.endPit === i;
        const inPath = preview && preview.path.includes(i);

        // Recessed bowl gradient
        const pg = c.createRadialGradient(pc.x, pc.y + pitR * 0.16, pitR * 0.15, pc.x, pc.y, pitR);
        pg.addColorStop(0, '#3c2312');
        pg.addColorStop(0.75, PAL.pitDeep);
        pg.addColorStop(1, '#120903');
        c.fillStyle = pg;
        c.beginPath();
        c.arc(pc.x, pc.y, pitR, 0, Math.PI * 2);
        c.fill();

        // Rim highlight & active selection halo
        if (isSelected) {
          const pulse = 0.65 + 0.35 * Math.sin(elapsed * 7);
          c.save();
          c.strokeStyle = ownerCol;
          c.lineWidth = 3.2;
          c.shadowColor = ownerCol;
          c.shadowBlur = 14 * pulse;
          c.beginPath();
          c.arc(pc.x, pc.y, pitR + 2.5, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        } else if (isEnd) {
          c.strokeStyle = preview.captureCount > 0 ? '#fb7185' : '#fef08a';
          c.lineWidth = 2.5;
          c.setLineDash([5, 4]);
          c.beginPath();
          c.arc(pc.x, pc.y, pitR + 2, 0, Math.PI * 2);
          c.stroke();
          c.setLineDash([]);
        } else {
          c.strokeStyle = playable ? (isP1Pit ? 'rgba(234,179,8,0.52)' : 'rgba(56,189,248,0.52)') : 'rgba(140, 94, 56, 0.38)';
          c.lineWidth = playable ? 1.8 : 1.2;
          c.beginPath();
          c.arc(pc.x, pc.y, pitR, 0, Math.PI * 2);
          c.stroke();
        }

        if (inPath && !isEnd) {
          c.fillStyle = turn === 1 ? 'rgba(234, 179, 8, 0.13)' : 'rgba(56, 189, 248, 0.13)';
          c.beginPath();
          c.arc(pc.x, pc.y, pitR - 2, 0, Math.PI * 2);
          c.fill();
        }

        // Gems inside pit
        const arr = pits[i];
        const spread = arr.length <= 4 ? 0.55 : 0.68;
        for (const gem of arr) {
          drawGem(pc.x + gem.ox * pitR * spread, pc.y + gem.oy * pitR * spread, gemR, gem);
        }

        // Pit count numeral pill outside row
        const numY = isP1Pit ? pc.y + pitR + 14 : pc.y - pitR - 14;
        c.fillStyle = arr.length > 0 ? (playable ? ownerCol : PAL.cream) : 'rgba(254, 243, 199, 0.34)';
        c.font = `800 ${isSelected ? 15 : 13}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(arr.length), pc.x, numY);

        // Capture preview callout badge
        if (isEnd && preview.captureCount > 0) {
          c.fillStyle = '#fb7185';
          c.font = '800 11px system-ui, sans-serif';
          c.fillText(`截胡+${preview.captureCount}!`, pc.x, isP1Pit ? pc.y - pitR - 10 : pc.y + pitR + 10);
        }
      }
      c.restore();
    }

    function drawFooter() {
      c.save();
      c.fillStyle = 'rgba(254, 243, 199, 0.78)';
      c.font = '600 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'bottom';
      c.fillText('点击己方木坑逆时针播撒（落入计分坑再走一步，落入己方空坑截胡对岸！）｜ P1: A/D+空格/F ｜ P2: J/L+O/回车', W * 0.5, H - 10);
      c.restore();
    }

    function drawOverlay() {
      if (phase !== 'gameover') return;
      c.save();
      c.fillStyle = 'rgba(12, 6, 2, 0.56)';
      c.fillRect(0, 0, W, H);

      const cw = clamp(W * 0.65, 280, 370);
      const ch = 224;
      const cx = W * 0.5 - cw * 0.5;
      const cy = H * 0.5 - ch * 0.5;

      c.shadowColor = 'rgba(0,0,0,0.55)';
      c.shadowBlur = 28;
      c.fillStyle = '#3e2412';
      drawRoundRect(cx, cy, cw, ch, 16);
      c.fill();
      c.shadowBlur = 0;

      const winCol = winner === 1 ? PAL.gold : (winner === 2 ? PAL.sky : PAL.cream);
      c.strokeStyle = winCol;
      c.lineWidth = 2.5;
      c.stroke();

      const title = winner === 0 ? '势均力敌 · 平局！' : (winner === 1 ? 'P1 黄金满仓夺冠！' : 'P2 蓝宝满仓夺冠！');
      c.fillStyle = winCol;
      c.font = '800 22px Georgia, "Songti SC", serif';
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.fillText(title, W * 0.5, cy + 24);

      c.fillStyle = PAL.cream;
      c.font = '800 32px system-ui, sans-serif';
      c.fillText(`${pits[6].length}  :  ${pits[13].length}`, W * 0.5, cy + 62);

      c.fillStyle = '#d6c3a5';
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(`总战绩  P1金 ${series.p1} 胜 · P2蓝 ${series.p2} 胜 · 平 ${series.draws}`, W * 0.5, cy + 108);
      c.fillText(`本局截胡宝石  P1 +${totalCaptures[1]}  ｜  P2 +${totalCaptures[2]}`, W * 0.5, cy + 130);

      const r = btns.rematch;
      r.x = W * 0.5 - 92;
      r.y = cy + ch - 56;
      r.w = 184;
      r.h = 40;
      c.fillStyle = hoverBtn === 'rematch' ? '#fef08a' : winCol;
      drawRoundRect(r.x, r.y, r.w, r.h, 10);
      c.fill();
      c.fillStyle = PAL.ink;
      c.font = '800 15px system-ui, sans-serif';
      c.textBaseline = 'middle';
      c.fillText('再来一局 (空格/回车)', r.x + r.w * 0.5, r.y + r.h * 0.5);
      c.restore();
    }

    function updateAndDrawFX(dt) {
      // Advance sowing job
      if (sowJob) {
        sowJob.timer -= dt;
        if (sowJob.idx < sowJob.queue.length && sowJob.timer <= 0) {
          const item = sowJob.queue[sowJob.idx];
          sowJob.idx++;
          sowJob.timer = 0.115;

          const fc = pitCenters[item.from];
          const tc = pitCenters[item.to];
          const isStore = item.to === 6 || item.to === 13;
          const jobRef = sowJob;
          const pCol = jobRef.player === 1 ? PAL.goldBright : PAL.skyBright;

          flying.push({
            gem: item.gem,
            x1: fc.x, y1: fc.y,
            x2: tc.x + item.gem.ox * (isStore ? board.storeW * 0.34 : board.pitR * 0.55),
            y2: tc.y + item.gem.oy * (isStore ? board.storeH * 0.36 : board.pitR * 0.55),
            t: 0,
            dur: 0.17,
            lift: 34,
            targetPit: item.to,
            onLand: () => {
              pits[item.to].push(item.gem);
              pitRipples.push({ pit: item.to, t: 0, color: pCol });
              const tone = 380 + Math.min(12, item.step) * 34;
              ctx.audio.playTone(tone, 0.055, 'triangle', 0.24, tone * 0.65);
              spawnParticles(tc.x, tc.y, pCol, 4, 55);
              jobRef.settled++;
              if (jobRef.settled === jobRef.total) {
                sowJob = null;
                finishMove(jobRef.player, jobRef.lastTo);
              }
            },
          });
        }
      }

      // Pit ripples
      for (let i = pitRipples.length - 1; i >= 0; i--) {
        const rp = pitRipples[i];
        rp.t += dt;
        if (rp.t >= 0.32) { pitRipples.splice(i, 1); continue; }
        const p = rp.t / 0.32;
        const pc = pitCenters[rp.pit];
        c.save();
        c.strokeStyle = rp.color;
        c.globalAlpha = 1 - p;
        c.lineWidth = 2.5 * (1 - p);
        c.beginPath();
        c.arc(pc.x, pc.y, board.pitR * (0.7 + p * 0.55), 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Flying gemstones
      const gemR = clamp(board.pitR * 0.29, 7.5, 12);
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        f.t += dt;
        if (f.t < 0) continue;
        if (f.t >= f.dur) {
          flying.splice(i, 1);
          f.onLand?.();
          continue;
        }
        const p = f.t / f.dur;
        const x = lerp(f.x1, f.x2, p);
        const y = lerp(f.y1, f.y2, p) - Math.sin(p * Math.PI) * f.lift;
        drawGem(x, y, gemR * (1 + Math.sin(p * Math.PI) * 0.25), f.gem);
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
        p.vy += 290 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        c.save();
        c.globalAlpha = 1 - p.life / p.maxLife;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Callouts
      for (let i = callouts.length - 1; i >= 0; i--) {
        const cl = callouts[i];
        cl.t += dt;
        if (cl.t >= cl.dur) { callouts.splice(i, 1); continue; }
        const p = cl.t / cl.dur;
        c.save();
        c.globalAlpha = 1 - Math.pow(p, 1.9);
        c.font = '800 17px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4.5;
        c.strokeStyle = 'rgba(20, 10, 4, 0.9)';
        c.strokeText(cl.text, cl.x, cl.y - p * 32);
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y - p * 32);
        c.restore();
      }
    }

    initGame();

    ctx.raf((dt) => {
      elapsed += dt;
      c.save();
      if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - dt);
        const s = shakeMag * (shakeTime / 0.24);
        c.translate((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 2);
      }
      drawBackdrop();
      drawHeader();
      drawWalnutBoard();
      drawFooter();
      updateAndDrawFX(dt);
      c.restore();
      drawOverlay();
    });

    return {
      destroy() {},
      restart() { initGame(); },
    };
  },
};
