// g106 - 大饭店异样拍铃 (Grand Hotel Bell Reflex)
// Visual Style: 韦斯·安德森复古大饭店 (古典与桌游) | Palette: ['#f6d8ce', '#b91c1c', '#1e3a5f']

export default {
  id: 'g106',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      blush: '#f6d8ce',
      blushDeep: '#ebc0b2',
      crimson: '#b91c1c',
      crimsonDark: '#7f1d1d',
      navy: '#1e3a5f',
      navyDeep: '#12263f',
      brass: '#d4a24c',
      brassBright: '#f3d082',
      ivory: '#fdf6ee',
      ink: '#2a1d1a',
    };

    const SYMBOLS = ['key', 'crown', 'moon', 'bowtie', 'cup', 'bell'];
    const TOTAL_SHIFTS = 15;
    const MAX_STARS = 3;

    let state = null;

    function getRank(avgMs, stars, exactSpots) {
      if (stars <= 0) return { grade: 'C', title: '大堂失序 · 暂离岗亭', color: PAL.crimson };
      if (avgMs <= 275 && stars === MAX_STARS) {
        return { grade: 'S+', title: '传奇金钥匙 · 五星礼宾长', color: '#b45309' };
      }
      if (avgMs <= 360 && stars >= 2) {
        return { grade: 'S', title: '首席礼宾官 · 鹰眼拍铃', color: PAL.crimson };
      }
      if (avgMs <= 470 || exactSpots >= 8) {
        return { grade: 'A', title: '金牌领班 · 优雅敏锐', color: PAL.navy };
      }
      if (avgMs <= 620) {
        return { grade: 'B', title: '资深门童 · 渐入佳境', color: '#475569' };
      }
      return { grade: 'C', title: '见习侍者 · 仍须留神', color: PAL.crimsonDark };
    }

    function reactPraise(ms, exactSpot) {
      if (ms < 230) return exactSpot ? '神目精准!' : '闪电拍铃!';
      if (ms < 340) return exactSpot ? '一眼识破!' : '礼宾神速!';
      if (ms < 480) return exactSpot ? '稳准指认' : '清脆应铃';
      return '及时响应';
    }

    function gridDimsForShift(shift) {
      if (shift <= 5) return { cols: 3, rows: 3, floor: 1, floorName: '1F · 大堂钥匙柜' };
      if (shift <= 10) return { cols: 4, rows: 3, floor: 2, floorName: '2F · 玫瑰沙龙厅' };
      return { cols: 4, rows: 4, floor: 3, floorName: '3F · 皇家顶层套房' };
    }

    function resetState(startImmediately = false) {
      state = {
        phase: startImmediately ? 'playing' : 'title', // title | playing | won | gameover
        shift: 1,
        score: 0,
        stars: MAX_STARS,
        combo: 0,
        maxCombo: 0,
        exactSpots: 0,
        feintsSurvived: 0,
        reactionTimes: [],
        lastMs: null,
        // Round substate: 'watch' | 'feint' | 'anomaly' | 'resolve'
        subPhase: 'watch',
        subTimer: 0,
        feintsPlanned: 0,
        feintKind: 'shimmer', // shimmer | syncSwap
        feintFlash: 0,
        baseSymbol: 'key',
        anomalyIdx: -1,
        anomalyKind: 'symbol', // symbol | crimson | flip
        anomalySymbol: 'crown',
        anomalyPerf: 0,
        anomalyTimeout: 1.6,
        caughtIdx: -1,
        tickAccum: 0,
        // Visual juice
        bellPress: 0,
        bellWaves: [],
        particles: [],
        popups: [],
        hitStop: 0,
        shake: 0,
        stampFlash: 0,
        stampText: '',
        stampColor: PAL.crimson,
        elapsed: 0,
        floorBanner: '',
        floorBannerTimer: 0,
        lastFloor: 0,
      };
      if (startImmediately) {
        setupShift(1);
        ctx.reportState('playing');
        ctx.reportScore(0);
      } else {
        updateHud();
      }
    }

    function updateHud() {
      if (!state) return;
      const avg = state.reactionTimes.length
        ? Math.round(state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length)
        : 0;
      const st = '★'.repeat(Math.max(0, state.stars)) + '☆'.repeat(Math.max(0, MAX_STARS - state.stars));
      const msTxt = avg ? `均速 ${avg}ms` : '待拍铃';
      ctx.setHudInfo(`${st} · 班次 ${Math.min(state.shift, TOTAL_SHIFTS)}/${TOTAL_SHIFTS} · ${msTxt}`);
    }

    function setupShift(shiftNum) {
      state.shift = shiftNum;
      const cfg = gridDimsForShift(shiftNum);
      if (cfg.floor !== state.lastFloor) {
        state.lastFloor = cfg.floor;
        state.floorBanner = cfg.floorName;
        state.floorBannerTimer = 1.5;
      }

      state.baseSymbol = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
      state.anomalyIdx = -1;
      state.caughtIdx = -1;
      state.subPhase = 'watch';
      state.subTimer = 0.85 + Math.random() * 0.95;
      state.feintFlash = 0;
      state.tickAccum = 0;

      // Plan 0-2 feints on Floors 2 & 3 (and occasionally 1 on late Floor 1)
      if (cfg.floor === 1) {
        state.feintsPlanned = shiftNum >= 4 && Math.random() < 0.45 ? 1 : 0;
      } else if (cfg.floor === 2) {
        state.feintsPlanned = Math.random() < 0.72 ? (Math.random() < 0.35 ? 2 : 1) : 0;
      } else {
        state.feintsPlanned = Math.random() < 0.82 ? (Math.random() < 0.48 ? 2 : 1) : 0;
      }
      updateHud();
    }

    function triggerFeint() {
      state.feintsPlanned--;
      state.subPhase = 'feint';
      state.feintKind = Math.random() < 0.52 ? 'shimmer' : 'syncSwap';
      state.subTimer = 0.42;
      state.feintFlash = 1.0;

      if (state.feintKind === 'syncSwap') {
        const alt = SYMBOLS.filter((s) => s !== state.baseSymbol);
        state.baseSymbol = alt[Math.floor(Math.random() * alt.length)];
      }
      // Soft wooden tick (NOT a bell) to tempt jumpy hands!
      ctx.audio.sfx('click', 'wood');
    }

    function triggerAnomaly() {
      const cfg = gridDimsForShift(state.shift);
      const total = cfg.cols * cfg.rows;
      state.anomalyIdx = Math.floor(Math.random() * total);

      // Pick anomaly type: always crystal-clear against the symmetrical grid
      const r = Math.random();
      if (r < 0.46) {
        state.anomalyKind = 'symbol';
        const alt = SYMBOLS.filter((s) => s !== state.baseSymbol);
        state.anomalySymbol = alt[Math.floor(Math.random() * alt.length)];
      } else if (r < 0.76) {
        state.anomalyKind = 'crimson';
        state.anomalySymbol = state.baseSymbol;
      } else {
        state.anomalyKind = 'flip';
        const alt = SYMBOLS.filter((s) => s !== state.baseSymbol);
        state.anomalySymbol = alt[Math.floor(Math.random() * alt.length)];
      }

      state.subPhase = 'anomaly';
      state.anomalyTimeout = cfg.floor === 1 ? 1.65 : cfg.floor === 2 ? 1.42 : 1.24;
      state.subTimer = state.anomalyTimeout;
      state.anomalyPerf = performance.now();

      // Subtle crisp brass flip click when the anomaly pops in
      ctx.audio.playTone(740, 0.055, 'triangle', 0.16, 880);
    }

    function layoutMetrics() {
      const cfg = gridDimsForShift(Math.min(state ? state.shift : 1, TOTAL_SHIFTS));
      const headerH = 74;
      const bellAreaH = Math.max(96, H * 0.2);
      const availW = Math.min(W - 76, 560);
      const availH = Math.max(170, H - headerH - bellAreaH - 28);
      const gap = 10;
      const cellW = Math.min(108, Math.floor((availW - (cfg.cols - 1) * gap) / cfg.cols));
      const cellH = Math.min(82, Math.floor((availH - (cfg.rows - 1) * gap) / cfg.rows));
      const boardW = cfg.cols * cellW + (cfg.cols - 1) * gap;
      const boardH = cfg.rows * cellH + (cfg.rows - 1) * gap;
      const boardX = (W - boardW) / 2;
      const boardY = headerH + (availH - boardH) / 2 + 8;

      const bellX = W / 2;
      const bellY = H - bellAreaH * 0.42;
      const bellR = clamp(Math.min(W, H) * 0.068, 30, 44);

      return { cfg, boardX, boardY, boardW, boardH, cellW, cellH, gap, bellX, bellY, bellR };
    }

    function cellRect(idx, m) {
      const col = idx % m.cfg.cols;
      const row = Math.floor(idx / m.cfg.cols);
      return {
        x: m.boardX + col * (m.cellW + m.gap),
        y: m.boardY + row * (m.cellH + m.gap),
        w: m.cellW,
        h: m.cellH,
      };
    }

    function ringBellVisual(x, y, col = PAL.brassBright) {
      state.bellPress = 1.0;
      state.bellWaves.push({ x, y, r: 16, maxR: 135, life: 0.45, maxLife: 0.45, color: col });
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI + Math.random() * Math.PI;
        const sp = 90 + Math.random() * 170;
        state.particles.push({
          x,
          y: y - 10,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65,
          r: 2 + Math.random() * 2.5,
          color: i % 2 === 0 ? PAL.brassBright : PAL.ivory,
        });
      }
    }

    function addPopup(x, y, text, sub, color, big = false) {
      state.popups.push({
        x: clamp(x, 115, W - 115),
        y: clamp(y, 70, H - 70),
        text,
        sub,
        color,
        big,
        life: 1.1,
        maxLife: 1.1,
      });
    }

    function finishGame(won) {
      state.phase = won ? 'won' : 'gameover';
      ctx.reportScore(state.score);
      ctx.reportState(won ? 'won' : 'gameover');
      ctx.audio.sfx(won ? 'win' : 'lose');
      updateHud();
    }

    function applyPenalty(reason, sub, px, py) {
      state.stars = Math.max(0, state.stars - 1);
      state.combo = 0;
      state.shake = 14;
      state.stampFlash = 0.85;
      state.stampText = reason;
      state.stampColor = PAL.crimson;
      ctx.audio.sfx('error');
      addPopup(px, py, reason, sub, PAL.crimson, true);
      updateHud();

      if (state.stars <= 0) {
        finishGame(false);
        return;
      }
      state.subPhase = 'resolve';
      state.subTimer = 0.78;
    }

    function handleAction(clickedCellIdx = null) {
      if (state.phase !== 'playing') {
        resetState(true);
        ctx.audio.sfx('bell');
        return;
      }
      if (state.subPhase === 'resolve') return;

      const m = layoutMetrics();

      // Pressed during watch or feint -> FALSE RING penalty!
      if (state.subPhase === 'watch' || state.subPhase === 'feint') {
        const isFeint = state.subPhase === 'feint' || state.feintFlash > 0.08;
        ringBellVisual(m.bellX, m.bellY, PAL.crimson);
        applyPenalty(
          isFeint ? '中了欺骗帧!' : '尚无异样!',
          '误拍黄铜铃 · 星级 -1',
          m.bellX,
          m.bellY - 42
        );
        return;
      }

      // Pressed during anomaly!
      if (state.subPhase === 'anomaly') {
        // If clicked a specific plaque that is NOT the anomaly -> mis-spot penalty
        if (clickedCellIdx !== null && clickedCellIdx !== state.anomalyIdx) {
          const r = cellRect(clickedCellIdx, m);
          applyPenalty('指认错格!', '星级 -1', r.x + r.w / 2, r.y);
          return;
        }

        const exactSpot = clickedCellIdx === state.anomalyIdx;
        const rt = Math.max(85, Math.round(performance.now() - state.anomalyPerf));
        state.reactionTimes.push(rt);
        state.lastMs = rt;
        state.combo++;
        state.maxCombo = Math.max(state.maxCombo, state.combo);
        state.caughtIdx = state.anomalyIdx;
        if (exactSpot) state.exactSpots++;

        const speedPts = Math.round(clamp(760 - rt, 90, 640) * 0.55);
        const spotBonus = exactSpot ? 1.4 : 1.0;
        const comboMult = 1 + Math.min(state.combo - 1, 8) * 0.1;
        const gained = Math.round((180 + speedPts) * spotBonus * comboMult);
        state.score += gained;
        ctx.reportScore(state.score);

        // Juicy brass bell chime + soundwave + hit-stop on fast catches
        ctx.audio.sfx('bell');
        if (exactSpot) {
          ctx.audio.playTone(1318, 0.14, 'triangle', 0.22, 1568);
        }
        ringBellVisual(m.bellX, m.bellY, PAL.brassBright);

        const targetR = cellRect(state.anomalyIdx, m);
        const popX = exactSpot ? targetR.x + targetR.w / 2 : m.bellX;
        const popY = exactSpot ? targetR.y + 8 : m.bellY - 52;
        if (rt < 260) {
          state.hitStop = 0.035;
          state.shake = 5;
        }
        addPopup(
          popX,
          popY,
          `${rt} ms · ${reactPraise(rt, exactSpot)}`,
          `${exactSpot ? '精准指认 ' : ''}+${gained}${state.combo >= 3 ? ` · ${state.combo}连胜` : ''}`,
          exactSpot ? '#b45309' : PAL.navy,
          rt < 300 || exactSpot
        );

        state.subPhase = 'resolve';
        state.subTimer = 0.62;
        updateHud();
      }
    }

    function update(dt) {
      state.elapsed += dt;
      state.shake = Math.max(0, state.shake - dt * 38);
      state.bellPress = Math.max(0, state.bellPress - dt * 5.2);
      state.feintFlash = Math.max(0, state.feintFlash - dt * 3.0);
      state.stampFlash = Math.max(0, state.stampFlash - dt * 1.4);
      if (state.floorBannerTimer > 0) state.floorBannerTimer = Math.max(0, state.floorBannerTimer - dt);

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      for (let i = state.bellWaves.length - 1; i >= 0; i--) {
        const w = state.bellWaves[i];
        w.life -= dt;
        w.r = lerp(16, w.maxR, 1 - w.life / w.maxLife);
        if (w.life <= 0) state.bellWaves.splice(i, 1);
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pop = state.popups[i];
        pop.y -= 26 * dt;
        pop.life -= dt;
        if (pop.life <= 0) state.popups.splice(i, 1);
      }

      if (state.phase !== 'playing') return;

      state.subTimer -= dt;

      if (state.subPhase === 'watch') {
        state.tickAccum += dt;
        if (state.tickAccum >= 0.58) {
          state.tickAccum = 0;
          ctx.audio.playTone(460, 0.025, 'triangle', 0.08, 390);
        }
        if (state.subTimer <= 0) {
          if (state.feintsPlanned > 0) {
            triggerFeint();
          } else {
            triggerAnomaly();
          }
        }
      } else if (state.subPhase === 'feint') {
        if (state.subTimer <= 0) {
          // Player calmly resisted the feint!
          state.feintsSurvived++;
          state.score += 35;
          ctx.reportScore(state.score);
          state.subPhase = 'watch';
          state.subTimer = 0.55 + Math.random() * 0.72;
        }
      } else if (state.subPhase === 'anomaly') {
        if (state.subTimer <= 0) {
          const m = layoutMetrics();
          const r = cellRect(state.anomalyIdx, m);
          applyPenalty('超时未拍!', '异样消失 · 星级 -1', r.x + r.w / 2, r.y);
        }
      } else if (state.subPhase === 'resolve') {
        if (state.subTimer <= 0) {
          if (state.caughtIdx !== -1) {
            // Shift cleared!
            if (state.shift >= TOTAL_SHIFTS) {
              finishGame(true);
            } else {
              setupShift(state.shift + 1);
            }
          } else {
            // Retry same shift after penalty
            setupShift(state.shift);
          }
        }
      }
    }

    function drawSymbol(sym, cx, cy, sz, color, flipped = false) {
      c.save();
      c.translate(cx, cy);
      if (flipped) c.rotate(Math.PI);
      c.strokeStyle = color;
      c.fillStyle = color;
      c.lineWidth = 2.2;
      c.lineCap = 'round';
      c.lineJoin = 'round';

      if (sym === 'key') {
        // Ornate vintage hotel key
        c.beginPath();
        c.arc(0, -sz * 0.34, sz * 0.24, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.moveTo(0, -sz * 0.1);
        c.lineTo(0, sz * 0.48);
        c.lineTo(sz * 0.24, sz * 0.48);
        c.moveTo(0, sz * 0.26);
        c.lineTo(sz * 0.18, sz * 0.26);
        c.stroke();
      } else if (sym === 'crown') {
        c.beginPath();
        c.moveTo(-sz * 0.42, sz * 0.32);
        c.lineTo(-sz * 0.48, -sz * 0.22);
        c.lineTo(-sz * 0.16, sz * 0.04);
        c.lineTo(0, -sz * 0.36);
        c.lineTo(sz * 0.16, sz * 0.04);
        c.lineTo(sz * 0.48, -sz * 0.22);
        c.lineTo(sz * 0.42, sz * 0.32);
        c.closePath();
        c.stroke();
        c.fillRect(-sz * 0.42, sz * 0.32, sz * 0.84, sz * 0.12);
      } else if (sym === 'moon') {
        c.beginPath();
        c.arc(0, 0, sz * 0.38, 0.35 * Math.PI, 1.72 * Math.PI);
        c.arc(sz * 0.16, -sz * 0.05, sz * 0.28, 1.65 * Math.PI, 0.42 * Math.PI, true);
        c.closePath();
        c.fill();
      } else if (sym === 'bowtie') {
        c.beginPath();
        c.moveTo(-sz * 0.46, -sz * 0.28);
        c.lineTo(-sz * 0.08, 0);
        c.lineTo(-sz * 0.46, sz * 0.28);
        c.closePath();
        c.moveTo(sz * 0.46, -sz * 0.28);
        c.lineTo(sz * 0.08, 0);
        c.lineTo(sz * 0.46, sz * 0.28);
        c.closePath();
        c.fill();
        c.beginPath();
        c.arc(0, 0, sz * 0.13, 0, Math.PI * 2);
        c.fill();
      } else if (sym === 'cup') {
        c.beginPath();
        c.moveTo(-sz * 0.34, -sz * 0.14);
        c.lineTo(-sz * 0.26, sz * 0.28);
        c.lineTo(sz * 0.26, sz * 0.28);
        c.lineTo(sz * 0.34, -sz * 0.14);
        c.closePath();
        c.stroke();
        c.beginPath();
        c.arc(sz * 0.34, sz * 0.04, sz * 0.15, -Math.PI / 2, Math.PI / 2);
        c.stroke();
        c.beginPath();
        c.moveTo(-sz * 0.42, sz * 0.38);
        c.lineTo(sz * 0.42, sz * 0.38);
        c.stroke();
      } else {
        // Miniature desk bell
        c.beginPath();
        c.arc(0, sz * 0.22, sz * 0.38, Math.PI, 0);
        c.closePath();
        c.stroke();
        c.beginPath();
        c.moveTo(0, -sz * 0.16);
        c.lineTo(0, -sz * 0.32);
        c.moveTo(-sz * 0.12, -sz * 0.32);
        c.lineTo(sz * 0.12, -sz * 0.32);
        c.moveTo(-sz * 0.44, sz * 0.32);
        c.lineTo(sz * 0.44, sz * 0.32);
        c.stroke();
      }
      c.restore();
    }

    function drawHotelBackdrop() {
      // Blush pink wallpaper
      c.fillStyle = PAL.blush;
      c.fillRect(0, 0, W, H);

      // Symmetrical vintage vertical stripes
      c.fillStyle = 'rgba(185, 28, 28, 0.055)';
      const stripeW = 28;
      for (let x = (W / 2) % (stripeW * 2); x < W; x += stripeW * 2) {
        c.fillRect(x, 0, stripeW, H);
      }
      for (let x = (W / 2) % (stripeW * 2) - stripeW * 2; x > -stripeW; x -= stripeW * 2) {
        c.fillRect(x, 0, stripeW, H);
      }

      // Lower wainscoting & crimson hotel counter
      const counterY = H - Math.max(92, H * 0.19);
      c.fillStyle = PAL.navy;
      c.fillRect(0, counterY, W, H - counterY);
      c.fillStyle = PAL.brass;
      c.fillRect(0, counterY, W, 5);
      c.fillStyle = PAL.crimson;
      c.fillRect(0, counterY + 5, W, 12);
      c.fillStyle = PAL.brassBright;
      c.fillRect(0, counterY + 17, W, 2);

      // Symmetrical crimson side drapes
      const drapeW = clamp(W * 0.055, 16, 46);
      c.fillStyle = PAL.crimson;
      c.fillRect(0, 0, drapeW, counterY);
      c.fillRect(W - drapeW, 0, drapeW, counterY);
      c.fillStyle = PAL.brass;
      c.fillRect(drapeW - 3, 0, 3, counterY);
      c.fillRect(W - drapeW, 0, 3, counterY);

      // Top centered Wes Anderson Art Deco header plaque
      const pw = Math.min(440, W - drapeW * 2 - 24);
      const px = (W - pw) / 2;
      c.fillStyle = PAL.crimson;
      c.fillRect(px, 12, pw, 48);
      c.strokeStyle = PAL.brassBright;
      c.lineWidth = 2;
      c.strokeRect(px + 4, 16, pw - 8, 40);

      c.fillStyle = PAL.ivory;
      c.font = 'bold 15px Georgia, "Times New Roman", serif';
      c.textAlign = 'center';
      c.fillText('★  THE GRAND HOTEL · CONCIERGE  ★', W / 2, 34);

      const cfg = gridDimsForShift(Math.min(state.shift, TOTAL_SHIFTS));
      const starsStr = '★'.repeat(state.stars) + '☆'.repeat(MAX_STARS - state.stars);
      c.fillStyle = PAL.brassBright;
      c.font = 'bold 11px monospace';
      c.fillText(`${starsStr}  ·  ${cfg.floorName}  ·  SCORE ${state.score}`, W / 2, 51);
    }

    function drawKeyRack(m) {
      const pad = 16;
      // Ornate mahogany/navy cabinet frame
      c.save();
      c.fillStyle = PAL.navyDeep;
      c.strokeStyle = PAL.brass;
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(m.boardX - pad, m.boardY - pad, m.boardW + pad * 2, m.boardH + pad * 2, 10);
      c.fill();
      c.stroke();

      c.strokeStyle = 'rgba(243, 208, 130, 0.45)';
      c.lineWidth = 1;
      c.strokeRect(m.boardX - pad + 5, m.boardY - pad + 5, m.boardW + pad * 2 - 10, m.boardH + pad * 2 - 10);

      // Shimmer overlay for symmetrical feint
      const shimmerActive = state.feintKind === 'shimmer' && state.feintFlash > 0.05;

      const total = m.cfg.cols * m.cfg.rows;
      for (let i = 0; i < total; i++) {
        const r = cellRect(i, m);
        const isAnom = (state.subPhase === 'anomaly' || state.subPhase === 'resolve') && i === state.anomalyIdx;
        const isCaught = state.subPhase === 'resolve' && i === state.caughtIdx;

        // Plaque background
        let bg = PAL.navy;
        let border = PAL.brass;
        let symColor = PAL.brassBright;
        let sym = state.baseSymbol;
        let flipped = false;

        if (shimmerActive) {
          bg = '#284b78';
          border = PAL.ivory;
        }

        if (isAnom) {
          if (state.anomalyKind === 'crimson') {
            bg = PAL.crimson;
            border = PAL.ivory;
            symColor = PAL.ivory;
          } else if (state.anomalyKind === 'flip') {
            bg = PAL.crimsonDark;
            border = PAL.brassBright;
            symColor = PAL.ivory;
            sym = state.anomalySymbol;
            flipped = true;
          } else {
            bg = '#2a4d7a';
            border = PAL.ivory;
            symColor = PAL.ivory;
            sym = state.anomalySymbol;
          }
        }

        c.fillStyle = bg;
        c.strokeStyle = isCaught ? '#fde047' : border;
        c.lineWidth = isCaught ? 3.2 : 1.6;
        c.beginPath();
        c.roundRect(r.x, r.y, r.w, r.h, 6);
        c.fill();
        c.stroke();

        // Subtle brass corner rivets & room number
        const roomNum = `${m.cfg.floor}${String(i + 1).padStart(2, '0')}`;
        c.fillStyle = 'rgba(243, 208, 130, 0.72)';
        c.font = 'bold 10px Georgia, serif';
        c.textAlign = 'center';
        c.fillText(roomNum, r.x + r.w / 2, r.y + 14);

        // Draw emblem
        const symSize = Math.min(r.w, r.h) * 0.44;
        drawSymbol(sym, r.x + r.w / 2, r.y + r.h * 0.58, symSize, symColor, flipped);

        // Countdown gold bar inside anomaly plaque
        if (isAnom && state.subPhase === 'anomaly') {
          const rem = clamp(state.subTimer / state.anomalyTimeout, 0, 1);
          c.fillStyle = 'rgba(253, 246, 238, 0.3)';
          c.fillRect(r.x + 8, r.y + r.h - 6, r.w - 16, 3);
          c.fillStyle = PAL.brassBright;
          c.fillRect(r.x + 8, r.y + r.h - 6, (r.w - 16) * rem, 3);
        }
      }

      // Floor banner badge
      if (state.floorBannerTimer > 0 && state.phase === 'playing') {
        c.globalAlpha = clamp(state.floorBannerTimer * 1.3, 0, 1);
        c.fillStyle = PAL.ivory;
        c.strokeStyle = PAL.crimson;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(W / 2 - 125, m.boardY - 40, 250, 28, 4);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.crimson;
        c.font = 'bold 13px Georgia, serif';
        c.textAlign = 'center';
        c.fillText(state.floorBanner, W / 2, m.boardY - 21);
      }
      c.restore();
    }

    function drawBrassBell(m) {
      const { bellX: x, bellY: y, bellR: r } = m;
      const pressOffset = state.bellPress * 6;

      c.save();
      // Expanding golden sound waves
      for (const w of state.bellWaves) {
        c.strokeStyle = w.color;
        c.globalAlpha = clamp((w.life / w.maxLife) * 0.75, 0, 0.8);
        c.lineWidth = 2.6;
        c.beginPath();
        c.arc(w.x, w.y - r * 0.25, w.r, Math.PI * 1.05, Math.PI * 1.95);
        c.stroke();
      }
      c.globalAlpha = 1;

      // Dark wood base plinth
      c.fillStyle = '#3b1d14';
      c.strokeStyle = PAL.brass;
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(x - r * 1.24, y + r * 0.14, r * 2.48, r * 0.34, 6);
      c.fill();
      c.stroke();

      // Brass dome with specular gradient
      const domeGrad = c.createRadialGradient(x - r * 0.32, y - r * 0.42, 4, x, y, r * 1.2);
      domeGrad.addColorStop(0, '#fff7d6');
      domeGrad.addColorStop(0.35, PAL.brassBright);
      domeGrad.addColorStop(0.8, PAL.brass);
      domeGrad.addColorStop(1, '#7c5316');
      c.fillStyle = domeGrad;
      c.beginPath();
      c.arc(x, y + r * 0.16, r * 1.05, Math.PI, 0);
      c.closePath();
      c.fill();
      c.strokeStyle = '#6b4611';
      c.lineWidth = 1.6;
      c.stroke();

      // Top plunger button
      c.fillStyle = PAL.brassBright;
      c.fillRect(x - 4, y - r * 1.04 + pressOffset, 8, r * 0.22);
      c.beginPath();
      c.roundRect(x - 13, y - r * 1.12 + pressOffset, 26, 9, 4);
      c.fill();
      c.stroke();

      // Label badge under bell
      c.fillStyle = PAL.ivory;
      c.font = 'bold 11px monospace';
      c.textAlign = 'center';
      c.fillText('SPACE 拍响黄铜铃 · 或直接点按异样门牌', x, y + r * 0.8);
      c.restore();
    }

    function drawOverlay() {
      if (state.phase === 'playing') return;

      c.save();
      c.fillStyle = 'rgba(18, 38, 63, 0.72)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(460, W - 40);
      const ch = state.phase === 'title' ? 290 : 340;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      // Wes Anderson storybook parchment card
      c.fillStyle = PAL.ivory;
      c.strokeStyle = PAL.crimson;
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 8);
      c.fill();
      c.stroke();

      c.strokeStyle = PAL.brass;
      c.lineWidth = 1.5;
      c.strokeRect(cx + 8, cy + 8, cw - 16, ch - 16);

      c.textAlign = 'center';

      if (state.phase === 'title') {
        c.fillStyle = PAL.crimson;
        c.font = 'bold 12px Georgia, serif';
        c.fillText('★  GRAND HOTEL CONCIERGE TRIAL · G-106  ★', W / 2, cy + 38);

        c.fillStyle = PAL.navy;
        c.font = 'bold 28px Georgia, serif';
        c.fillText('大饭店异样拍铃', W / 2, cy + 80);

        c.fillStyle = PAL.ink;
        c.font = '14px sans-serif';
        c.fillText('门牌矩阵突然闪现 1 处异样符号时，极速按 空格 拍铃', W / 2, cy + 120);
        c.fillStyle = PAL.crimson;
        c.fillText('直接点击异样门牌更有 +40% 精准指认加成！', W / 2, cy + 148);

        c.fillStyle = PAL.navy;
        c.font = '12px sans-serif';
        c.fillText('警惕「全盘同步闪烁 / 同步换徽」欺骗帧，误拍扣星！', W / 2, cy + 184);

        const bw = 220;
        const bh = 44;
        c.fillStyle = PAL.crimson;
        c.beginPath();
        c.roundRect(W / 2 - bw / 2, cy + ch - 72, bw, bh, 6);
        c.fill();
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = PAL.ivory;
        c.font = 'bold 15px Georgia, serif';
        c.fillText('按空格 / 点击 开始当班', W / 2, cy + ch - 44);
      } else {
        const avg = state.reactionTimes.length
          ? Math.round(state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length)
          : 0;
        const bestMs = state.reactionTimes.length ? Math.min(...state.reactionTimes) : 0;
        const rank = getRank(avg || 999, state.stars, state.exactSpots);

        c.fillStyle = state.phase === 'won' ? PAL.navy : PAL.crimson;
        c.font = 'bold 12px Georgia, serif';
        c.fillText(state.phase === 'won' ? '★  SHIFT COMPLETED · 满分退房  ★' : '★  SERVICE INTERRUPTED · 星级耗尽  ★', W / 2, cy + 36);

        c.fillStyle = rank.color;
        c.font = 'bold 54px Georgia, serif';
        c.fillText(rank.grade, W / 2, cy + 94);

        c.fillStyle = PAL.navy;
        c.font = 'bold 16px Georgia, serif';
        c.fillText(rank.title, W / 2, cy + 124);

        const stats = [
          ['礼宾总分', `${state.score}`],
          ['平均反应', avg ? `${avg} ms` : '--'],
          ['最快拍铃', bestMs ? `${bestMs} ms` : '--'],
          ['精准指认', `${state.exactSpots} 次`],
          ['识破欺骗帧', `${state.feintsSurvived} 次`],
          ['最高连胜', `${state.maxCombo} 连`],
        ];
        c.font = '13px monospace';
        stats.forEach(([k, v], idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const sx = cx + 36 + col * (cw * 0.48);
          const sy = cy + 164 + row * 28;
          c.textAlign = 'left';
          c.fillStyle = '#6b554e';
          c.fillText(k, sx, sy);
          c.textAlign = 'right';
          c.fillStyle = PAL.navy;
          c.fillText(v, sx + cw * 0.42, sy);
        });

        const bw = 220;
        const bh = 42;
        c.fillStyle = PAL.crimson;
        c.beginPath();
        c.roundRect(W / 2 - bw / 2, cy + ch - 62, bw, bh, 6);
        c.fill();
        c.strokeStyle = PAL.brassBright;
        c.stroke();
        c.fillStyle = PAL.ivory;
        c.textAlign = 'center';
        c.font = 'bold 15px Georgia, serif';
        c.fillText('按空格 / 点击 再值一班', W / 2, cy + ch - 36);
      }

      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawHotelBackdrop();
      const m = layoutMetrics();
      drawKeyRack(m);
      drawBrassBell(m);

      // Red wax penalty stamp flash
      if (state.stampFlash > 0.05) {
        c.save();
        c.globalAlpha = clamp(state.stampFlash, 0, 0.9);
        c.translate(W / 2, H * 0.45);
        c.rotate(-0.14);
        c.strokeStyle = state.stampColor;
        c.fillStyle = 'rgba(253, 246, 238, 0.92)';
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(-105, -24, 210, 48, 6);
        c.fill();
        c.stroke();
        c.fillStyle = state.stampColor;
        c.font = 'bold 20px Georgia, serif';
        c.textAlign = 'center';
        c.fillText(state.stampText, 0, 7);
        c.restore();
      }

      // Particles
      for (const p of state.particles) {
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // Floating ms popups
      for (const pop of state.popups) {
        const a = clamp(pop.life / 0.35, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        c.fillStyle = 'rgba(253, 246, 238, 0.92)';
        const tw = pop.big ? 220 : 185;
        c.beginPath();
        c.roundRect(pop.x - tw / 2, pop.y - 20, tw, pop.sub ? 42 : 26, 6);
        c.fill();
        c.strokeStyle = PAL.brass;
        c.lineWidth = 1.4;
        c.stroke();
        c.fillStyle = pop.color;
        c.font = pop.big ? 'bold 16px monospace' : 'bold 14px monospace';
        c.fillText(pop.text, pop.x, pop.y - 2);
        if (pop.sub) {
          c.fillStyle = PAL.ink;
          c.font = 'bold 11px sans-serif';
          c.fillText(pop.sub, pop.x, pop.y + 15);
        }
        c.restore();
      }

      drawOverlay();
      c.restore();
    }

    // Keyboard input
    ctx.onKey((e) => {
      const code = e.code;
      if (code === 'Space' || code === 'Enter' || code.startsWith('Arrow')) {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (code === 'Space' || code === 'Enter') {
        handleAction(null);
      }
    });

    // Pointer input: click either an exact plaque OR the brass bell!
    const canvas = view.canvas;
    const onPointerDown = (e) => {
      e.preventDefault();
      if (state.phase !== 'playing') {
        handleAction(null);
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * W;
      const y = ((e.clientY - rect.top) / rect.height) * H;
      const m = layoutMetrics();

      // Check if user clicked a plaque cell
      const total = m.cfg.cols * m.cfg.rows;
      for (let i = 0; i < total; i++) {
        const r = cellRect(i, m);
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
          handleAction(i);
          return;
        }
      }

      // Check if user clicked the brass bell (or anywhere on lower desk)
      if (dist(x, y, m.bellX, m.bellY) <= m.bellR * 1.65 || y >= m.boardY + m.boardH + 14) {
        handleAction(null);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    resetState(false);

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetState(true);
      },
    };
  },
};
