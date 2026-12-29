// p113 - 微型股市·操盘手对决 (Ticker Tape Tycoon)
// Visual Style: 1929华尔街纸带与奶油账本 (1929 Wall Street Ticker Tape & Cream Ledger)
// Palette: ['#f4ebd8', '#e6d8bc', '#1f2421', '#b83227', '#1e4f8a', '#1d6f42', '#b68d2c']

export default {
  id: 'p113',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      paper: '#f4ebd8',
      paperDark: '#e7dac0',
      rule: 'rgba(62, 92, 76, 0.16)',
      ink: '#1f2421',
      inkSoft: '#5a5549',
      gold: '#b68d2c',
      goldBright: '#d9ad42',
      bull: '#1d6f42',
      bear: '#b83227',
      p1: '#b83227',
      p1Tint: 'rgba(184, 50, 39, 0.14)',
      p2: '#1e4f8a',
      p2Tint: 'rgba(30, 79, 138, 0.14)',
      tapeBg: '#23201b',
      tapePaper: '#f7efd6',
      brass: '#c59c45',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",Georgia,serif';
    const MONO = '"JetBrains Mono","Courier New",monospace';

    const FW = 1280;
    const FH = 720;
    const ROUND_TIME = 75;
    const STEP = 1 / 60;
    const HISTORY_LEN = 90;
    const START_CASH = 1000;
    const DEFAULT_CORNER_TARGET = 3200;

    function getRawCustomTarget() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (!cfg) return 0;
      if (cfg.targetScore > 0) return cfg.targetScore;
      if (cfg.target > 0) return cfg.target;
      return 0;
    }

    function getTargetScore() {
      const raw = getRawCustomTarget();
      if (raw > 0) {
        return raw <= START_CASH
          ? START_CASH + Math.max(100, raw * 100)
          : Math.max(START_CASH + 200, raw);
      }
      return DEFAULT_CORNER_TARGET;
    }

    function calcProfitScore(worth) {
      const raw = getRawCustomTarget();
      const profit = worth - START_CASH;
      if (raw > 0 && raw <= START_CASH) {
        return Math.round((profit / 100) * 10) / 10;
      }
      return profit;
    }

    const STOCK_SPECS = [
      { sym: 'STEEL', name: '伯利恒钢铁', base: 52, vol: 1.5, color: '#455a64', sector: '工业稳健' },
      { sym: 'RAIL', name: '太平洋铁路', base: 68, vol: 2.1, color: '#8d5524', sector: '运输蓝筹' },
      { sym: 'RADIO', name: '联合无线电', base: 40, vol: 3.4, color: '#6a1b9a', sector: '高波成长' },
      { sym: 'GOLD', name: '育空金矿社', base: 85, vol: 1.9, color: '#b68d2c', sector: '避险逆势' },
    ];

    const MARKET_EVENTS = [
      { text: '央行降息 0.5%，无线电与钢铁齐涨!', impacts: [0.22, 0.14, 0.34, -0.14] },
      { text: '横贯大陆快车通车，铁路运费飙升!', impacts: [0.12, 0.36, 0.06, -0.08] },
      { text: '华尔街保证金追缴风暴！金矿逆势大涨!', impacts: [-0.26, -0.22, -0.34, 0.36] },
      { text: '无线电广播专利获批，科技热潮席卷!', impacts: [0.05, 0.04, 0.42, -0.12] },
      { text: '钢厂大罢工警报！工业承压黄金避险!', impacts: [-0.34, -0.15, 0.05, 0.28] },
      { text: '大萧条谣言发酵，全场抛压骤增!', impacts: [-0.20, -0.22, -0.26, 0.24] },
    ];

    const VM = { ox: 0, oy: 0, s: 1 };
    function computeVM() {
      const s = Math.max(0.1, Math.min(W / FW, H / FH));
      VM.s = s;
      VM.ox = (W - FW * s) * 0.5;
      VM.oy = (H - FH * s) * 0.5;
    }
    const sm = (k, v, step = 28, reset = 320) => (ctx.smoothNet ? ctx.smoothNet(k, v, step, reset) : v);

    let state = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    // ---- 1929 Telegraph & Floor Bell Web Audio ----
    function playTickerClack(up) {
      ctx.audio.playNoise(0.025, 0.14, 1800, 6200);
      ctx.audio.playTone(up ? 780 : 480, 0.06, 'triangle', 0.16, up ? 980 : 350);
    }
    function playCashRegister() {
      ctx.audio.playTone(1318, 0.16, 'sine', 0.16);
      ctx.setTimeout(() => ctx.audio.playTone(1760, 0.22, 'triangle', 0.14), 55);
    }
    function playRumorFlash(bullish) {
      for (let i = 0; i < 4; i++) {
        ctx.setTimeout(() => ctx.audio.playNoise(0.025, 0.18, 2200, 6800), i * 38);
      }
      ctx.audio.playTone(bullish ? 523 : 330, 0.22, 'sawtooth', 0.16, bullish ? 880 : 185);
    }
    function playFloorBell(times = 2) {
      for (let i = 0; i < times; i++) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(1046, 0.34, 'sine', 0.22);
          ctx.audio.playTone(1568, 0.25, 'triangle', 0.12);
        }, i * 160);
      }
    }

    function cardRect(idx) {
      const col = idx % 2;
      const row = (idx / 2) | 0;
      return {
        x: 42 + col * 608,
        y: 122 + row * 238,
        w: 588,
        h: 222,
      };
    }

    function makeBroker(id) {
      return {
        id,
        name: id === 1 ? 'P1 红狮操盘手' : 'P2 蓝鲸操盘手',
        color: id === 1 ? PAL.p1 : PAL.p2,
        cash: START_CASH,
        shares: [0, 0, 0, 0], // positive = long, negative = short!
        sel: id === 1 ? 0 : 1,
        selVisY: id === 1 ? 0 : 1,
        rumorCd: 0,
        flashT: 0,
        lastWorth: START_CASH,
        peakWorth: START_CASH,
        stats: { buys: 0, sells: 0, shorts: 0, rumors: 0 },
      };
    }

    function calcNetWorth(b) {
      let val = b.cash;
      for (let i = 0; i < 4; i++) {
        val += b.shares[i] * state.stocks[i].price;
      }
      return Math.round(val);
    }

    function pushTicker(text, col = PAL.ink) {
      state.tickerItems.push({ text, col, x: FW + 40 });
      if (state.tickerItems.length > 12) state.tickerItems.shift();
    }

    function addCallout(text, x, y, col) {
      state.callouts.push({ text, x, y, col, life: 1.05, max: 1.05 });
      if (state.callouts.length > 16) state.callouts.shift();
    }

    function updateHud() {
      if (!state) return;
      const w1 = calcNetWorth(state.brokers[0]);
      const w2 = calcNetWorth(state.brokers[1]);
      const s1 = calcProfitScore(w1);
      const s2 = calcProfitScore(w2);
      ctx.setHudInfo(`P1 ${s1} : ${s2} P2 · 净值$${w1}:$${w2} · 剩余${Math.ceil(state.timeLeft)}s (目标$${getTargetScore()})`);
    }

    function resetMatch() {
      const stocks = STOCK_SPECS.map((sp) => {
        const hist = [];
        let p = sp.base;
        for (let i = 0; i < HISTORY_LEN; i++) {
          p = clamp(p + (Math.random() - 0.5) * sp.vol * 0.7, sp.base * 0.65, sp.base * 1.45);
          hist.push(p);
        }
        return {
          ...sp,
          price: p,
          openPrice: p,
          momentum: 0,
          rumorT: 0,
          rumorDir: 0,
          orderGlow: 0,
          orderCol: PAL.ink,
          hist,
        };
      });

      state = {
        phase: 'play',
        time: 0,
        timeLeft: ROUND_TIME,
        sampleAcc: 0,
        eventCd: 14,
        overT: 0,
        winner: 0,
        reason: '',
        shake: 0,
        cardT: 3.8,
        stocks,
        brokers: [makeBroker(1), makeBroker(2)],
        tickerItems: [{ text: '★ 1929 纽约交易所敲钟开盘! 买卖直接撬动真实股价曲线 ★', col: PAL.gold }],
        callouts: [],
        headline: '开盘钟响！大宗买单推涨行情，卖空与快讯制造闪崩',
        headlineT: 4.5,
      };
      state.tickerItems[0].x = FW * 0.35;

      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playFloorBell(1);
    }

    function executeBuy(b) {
      if (!state || state.phase !== 'play') return;
      const st = state.stocks[b.sel];
      const cost = st.price;
      const lot = 1;
      const impact = st.price * (0.022 + st.vol * 0.004);
      const fillCost = st.price + impact * 0.45;
      if (b.shares[b.sel] >= 0 && b.cash < fillCost) {
        const r = cardRect(b.sel);
        addCallout('现金不足!', r.x + r.w * 0.5, r.y + 42, PAL.bear);
        ctx.audio.playTone(170, 0.08, 'square', 0.1, 130);
        return;
      }
      b.cash -= fillCost * lot;
      b.shares[b.sel] += lot;
      b.stats.buys++;
      b.flashT = 0.25;

      // Direct Market Impact: Buy order drives real price & momentum UP!
      st.price = clamp(st.price + impact, 12, 240);
      st.momentum += impact * 1.45;
      st.orderGlow = 1;
      st.orderCol = PAL.bull;

      const r = cardRect(b.sel);
      const cx = r.x + (b.id === 1 ? 120 : r.w - 120);
      addCallout(`P${b.id} 买进 ${st.sym} ▲`, cx, r.y + 52, PAL.bull);
      pushTicker(`P${b.id} BUY ${st.sym} @ $${st.price.toFixed(1)} ▲`, PAL.bull);
      playTickerClack(true);
      updateHud();
    }

    function executeSellOrShort(b) {
      if (!state || state.phase !== 'play') return;
      const st = state.stocks[b.sel];
      // Margin limit: max -12 short shares per stock
      if (b.shares[b.sel] <= -12) {
        const r = cardRect(b.sel);
        addCallout('已达空单上限!', r.x + r.w * 0.5, r.y + 42, PAL.bear);
        ctx.audio.playTone(165, 0.08, 'square', 0.1, 120);
        return;
      }
      const wasLong = b.shares[b.sel] > 0;
      const impact = st.price * (0.022 + st.vol * 0.004);
      b.cash += Math.max(1, st.price - impact * 0.45);
      b.shares[b.sel] -= 1;
      if (wasLong) {
        b.stats.sells++;
        playCashRegister();
      } else {
        b.stats.shorts++;
        playTickerClack(false);
      }
      b.flashT = 0.25;

      // Direct Market Impact: Sell/Short order drives real price & momentum DOWN!
      st.price = clamp(st.price - impact, 12, 240);
      st.momentum -= impact * 1.5;
      st.orderGlow = 1;
      st.orderCol = PAL.bear;

      const r = cardRect(b.sel);
      const cx = r.x + (b.id === 1 ? 120 : r.w - 120);
      addCallout(wasLong ? `P${b.id} 抛售 ${st.sym} ▼` : `P${b.id} 做空 ${st.sym} ▼`, cx, r.y + 52, PAL.bear);
      pushTicker(`P${b.id} ${wasLong ? 'SELL' : 'SHORT'} ${st.sym} @ $${st.price.toFixed(1)} ▼`, PAL.bear);
      updateHud();
    }

    function executeRumorFlash(b) {
      if (!state || state.phase !== 'play' || b.rumorCd > 0) return;
      const st = state.stocks[b.sel];
      b.rumorCd = 6.5;
      b.stats.rumors++;
      // Smart rumor direction: if long -> pump BULL rumor; if flat or short -> drop BEAR panic + auto-short 1 lot if flat!
      const bullish = b.shares[b.sel] > 0;
      if (b.shares[b.sel] === 0 && b.shares[b.sel] > -12) {
        b.cash += st.price;
        b.shares[b.sel] -= 1;
        b.stats.shorts++;
      }
      st.rumorDir = bullish ? 1 : -1;
      st.rumorT = 3.2;
      st.momentum += (bullish ? 1 : -1) * (6.5 + st.vol * 2.2);
      st.orderGlow = 1;
      st.orderCol = bullish ? PAL.bull : PAL.bear;
      state.shake = Math.max(state.shake, 6);

      const msg = bullish
        ? `⚡ 快讯[P${b.id}]: 传闻巨鳄增持 ${st.name}(${st.sym})，多头狂飙!`
        : `⚡ 闪崩[P${b.id}]: ${st.name}(${st.sym}) 突曝财务黑幕，空头狙击!`;
      state.headline = msg;
      state.headlineT = 4.2;
      pushTicker(msg, bullish ? PAL.bull : PAL.bear);
      const r = cardRect(b.sel);
      addCallout(bullish ? '利好传闻拉升!' : '做空闪崩狙击!', r.x + r.w * 0.5, r.y + 85, bullish ? PAL.bull : PAL.bear);
      playRumorFlash(bullish);
    }

    function finishMatch(winner, reason) {
      if (state.phase === 'matchover') return;
      state.phase = 'matchover';
      state.winner = winner;
      state.reason = reason;
      state.overT = 0;
      const w1 = calcNetWorth(state.brokers[0]);
      const w2 = calcNetWorth(state.brokers[1]);
      ctx.reportScore(Math.max(0, calcProfitScore(w1), calcProfitScore(w2)));
      ctx.reportState('won');
      updateHud();
      playFloorBell(3);
    }

    function stepSim(h) {
      if (!state) return;
      state.time += h;
      if (state.cardT > 0) state.cardT = Math.max(0, state.cardT - h);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 22);
      if (state.headlineT > 0) state.headlineT = Math.max(0, state.headlineT - h);

      if (state.phase === 'matchover') {
        state.overT += h;
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) {
        updateHud();
        if (state.timeLeft <= 10 && state.timeLeft > 0) {
          ctx.audio.playTone(980, 0.05, 'triangle', 0.1);
        }
      }

      // Scheduled macro market news
      state.eventCd -= h;
      if (state.eventCd <= 0) {
        state.eventCd = 15 + Math.random() * 5;
        const ev = MARKET_EVENTS[Math.floor(Math.random() * MARKET_EVENTS.length)];
        state.headline = `📰 交易所急电: ${ev.text}`;
        state.headlineT = 5.0;
        pushTicker(`★ ${ev.text}`, PAL.gold);
        for (let i = 0; i < 4; i++) {
          const st = state.stocks[i];
          st.momentum += st.price * ev.impacts[i] * 0.25;
        }
        state.shake = Math.max(state.shake, 5);
        playFloorBell(2);
      }

      // Update brokers
      for (const b of state.brokers) {
        b.rumorCd = Math.max(0, b.rumorCd - h);
        b.flashT = Math.max(0, b.flashT - h);
        b.selVisY += (b.sel - b.selVisY) * Math.min(1, h * 18);
        const nw = calcNetWorth(b);
        b.lastWorth = nw;
        if (nw > b.peakWorth) b.peakWorth = nw;
      }

      // Live stochastic + momentum + order-book price evolution
      state.sampleAcc += h;
      const pushSample = state.sampleAcc >= 0.22;
      if (pushSample) state.sampleAcc -= 0.22;

      for (let i = 0; i < 4; i++) {
        const st = state.stocks[i];
        st.orderGlow = Math.max(0, st.orderGlow - h * 2.8);
        if (st.rumorT > 0) {
          st.rumorT = Math.max(0, st.rumorT - h);
          st.momentum += st.rumorDir * h * (5.5 + st.vol * 1.8);
        }
        // Gentle mean reversion + cyclical wave + random walk
        const meanPull = (st.base - st.price) * 0.045;
        const cycle = Math.sin(state.time * (0.45 + i * 0.23) + i * 1.9) * st.vol * 0.65;
        const noise = (Math.random() - 0.5) * st.vol * 5.2;
        const dp = (st.momentum + meanPull + cycle + noise) * h;
        st.price = clamp(st.price + dp, 10, 260);
        st.momentum *= Math.max(0, 1 - 1.95 * h);

        if (pushSample) {
          st.hist.push(st.price);
          if (st.hist.length > HISTORY_LEN) st.hist.shift();
        }
      }

      // Scroll brass ticker tape
      for (let i = state.tickerItems.length - 1; i >= 0; i--) {
        state.tickerItems[i].x -= 130 * h;
        if (state.tickerItems[i].x < -900) state.tickerItems.splice(i, 1);
      }
      if (state.tickerItems.length === 0) {
        const snap = state.stocks.map((s) => `${s.sym} $${s.price.toFixed(1)}`).join('   ·   ');
        pushTicker(snap, PAL.ink);
      }

      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].life -= h;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }

      // Check early corner-the-market target OR closing bell
      const target = getTargetScore();
      const nw1 = state.brokers[0].lastWorth;
      const nw2 = state.brokers[1].lastWorth;
      if (nw1 >= target || nw2 >= target) {
        finishMatch(nw1 >= nw2 ? 1 : 2, `净资产突破 $${target} 垄断华尔街!`);
      } else if (state.timeLeft <= 0) {
        finishMatch(nw1 >= nw2 ? 1 : 2, '收盘钟响 · 总净资产胜出!');
      }
    }

    // ---- Rendering (1929 Cream Ledger & Ticker Tape) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawStockCard(idx) {
      const st = state.stocks[idx];
      const r = cardRect(idx);
      const b1 = state.brokers[0];
      const b2 = state.brokers[1];
      const p1Sel = b1.sel === idx;
      const p2Sel = b2.sel === idx;

      // Ledger card paper
      c.fillStyle = '#fbf4e4';
      rr(r.x, r.y, r.w, r.h, 8);
      c.fill();
      c.strokeStyle = st.orderGlow > 0.1 ? st.orderCol : '#b5a482';
      c.lineWidth = st.orderGlow > 0.1 ? 3 : 1.5;
      c.stroke();

      // Subtle green accounting lines inside chart
      const gx = r.x + 16;
      const gy = r.y + 52;
      const gw = r.w - 32;
      const gh = 114;
      c.fillStyle = '#f2e8d1';
      c.fillRect(gx, gy, gw, gh);
      c.strokeStyle = PAL.rule;
      c.lineWidth = 1;
      for (let k = 1; k <= 3; k++) {
        const ly = gy + (gh * k) / 4;
        c.beginPath(); c.moveTo(gx, ly); c.lineTo(gx + gw, ly); c.stroke();
      }
      for (let k = 1; k <= 5; k++) {
        const lx = gx + (gw * k) / 6;
        c.beginPath(); c.moveTo(lx, gy); c.lineTo(lx, gy + gh); c.stroke();
      }

      // Compute dynamic y-range for crisp readable chart curve
      let lo = st.hist[0], hi = st.hist[0];
      for (let i = 1; i < st.hist.length; i++) {
        if (st.hist[i] < lo) lo = st.hist[i];
        if (st.hist[i] > hi) hi = st.hist[i];
      }
      const pad = Math.max(6, (hi - lo) * 0.25);
      lo = Math.max(4, lo - pad);
      hi = hi + pad;
      const span = Math.max(1, hi - lo);

      // Fill area under price curve
      const delta = st.price - st.openPrice;
      const up = delta >= 0;
      const curveCol = up ? PAL.bull : PAL.bear;

      c.beginPath();
      for (let i = 0; i < st.hist.length; i++) {
        const px = gx + (i / (HISTORY_LEN - 1)) * gw;
        const py = gy + gh - ((st.hist[i] - lo) / span) * gh;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.strokeStyle = curveCol;
      c.lineWidth = 2.8;
      c.stroke();

      c.lineTo(gx + gw, gy + gh);
      c.lineTo(gx, gy + gh);
      c.closePath();
      c.fillStyle = up ? 'rgba(29, 111, 66, 0.12)' : 'rgba(184, 50, 39, 0.12)';
      c.fill();

      // Current price dot (smoothed!)
      const lastPy = gy + gh - ((st.price - lo) / span) * gh;
      const visY = sm(`st_y_${idx}`, lastPy, 18, 120);
      c.fillStyle = curveCol;
      c.beginPath(); c.arc(gx + gw, visY, 5, 0, TAU); c.fill();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.5;
      c.stroke();

      // Rumor flash stamp
      if (st.rumorT > 0) {
        c.save();
        c.translate(gx + gw * 0.5, gy + gh * 0.5);
        c.rotate(-0.12);
        c.fillStyle = st.rumorDir > 0 ? 'rgba(29, 111, 66, 0.16)' : 'rgba(184, 50, 39, 0.16)';
        rr(-92, -20, 184, 40, 6);
        c.fill();
        c.strokeStyle = st.rumorDir > 0 ? PAL.bull : PAL.bear;
        c.lineWidth = 2.2;
        c.stroke();
        c.fillStyle = st.rumorDir > 0 ? PAL.bull : PAL.bear;
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(st.rumorDir > 0 ? '★ 利好狂飙 ★' : '▼ 恐慌抛售 ▼', 0, 1);
        c.restore();
      }

      // Header row: Ticker, Name, Sector, Live Price & % change
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = st.color;
      c.font = `900 20px ${MONO}`;
      c.fillText(st.sym, r.x + 16, r.y + 27);
      c.fillStyle = PAL.ink;
      c.font = `700 15px ${FONT}`;
      c.fillText(`${st.name} · ${st.sector}`, r.x + 92, r.y + 27);

      const pct = ((st.price - st.openPrice) / st.openPrice) * 100;
      c.textAlign = 'right';
      c.fillStyle = curveCol;
      c.font = `900 22px ${MONO}`;
      c.fillText(`$${st.price.toFixed(1)} (${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%)`, r.x + r.w - 16, r.y + 27);

      // Footer row: P1 & P2 holdings on this stock
      const s1 = b1.shares[idx];
      const s2 = b2.shares[idx];
      const footY = r.y + r.h - 24;
      c.font = `700 14px ${FONT}`;
      c.textAlign = 'left';
      c.fillStyle = p1Sel ? PAL.p1 : PAL.inkSoft;
      const p1Tag = s1 > 0 ? `多 ${s1}手` : s1 < 0 ? `空 ${-s1}手` : '空仓';
      c.fillText(`${p1Sel ? '▶ ' : ''}P1持仓: ${p1Tag}`, r.x + 16, footY);

      c.textAlign = 'right';
      c.fillStyle = p2Sel ? PAL.p2 : PAL.inkSoft;
      const p2Tag = s2 > 0 ? `多 ${s2}手` : s2 < 0 ? `空 ${-s2}手` : '空仓';
      c.fillText(`P2持仓: ${p2Tag}${p2Sel ? ' ◀' : ''}`, r.x + r.w - 16, footY);

      // Selection borders for P1 (left/top red ribbon) and P2 (right/bottom blue ribbon)
      if (p1Sel) {
        c.strokeStyle = PAL.p1;
        c.lineWidth = 4;
        rr(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 10);
        c.stroke();
        c.fillStyle = PAL.p1;
        rr(r.x + 6, r.y - 11, 56, 20, 4);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = `900 11px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('P1 选中', r.x + 34, r.y - 1);
      }
      if (p2Sel) {
        c.strokeStyle = PAL.p2;
        c.lineWidth = 4;
        rr(r.x + 3, r.y + 3, r.w - 6, r.h - 6, 8);
        c.stroke();
        c.fillStyle = PAL.p2;
        rr(r.x + r.w - 62, r.y - 11, 56, 20, 4);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = `900 11px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('P2 选中', r.x + r.w - 34, r.y - 1);
      }
    }

    function render() {
      c.save();
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, W, H);
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 67) * state.shake, Math.cos(state.time * 83) * state.shake);
      }

      // Aged cream ledger texture & art-deco double frame
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, FW, FH);
      c.strokeStyle = 'rgba(182, 141, 44, 0.35)';
      c.lineWidth = 2;
      c.strokeRect(12, 12, FW - 24, FH - 24);

      // Top HUD Ledger Banner (keeps top-right clear for arcade buttons)
      const b1 = state.brokers[0], b2 = state.brokers[1];
      const nw1 = b1.lastWorth, nw2 = b2.lastWorth;
      const visNw1 = Math.round(sm('nw1', nw1, 35, 500));
      const visNw2 = Math.round(sm('nw2', nw2, 35, 500));

      c.fillStyle = '#efe3c8';
      rr(36, 14, 960, 62, 10);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.stroke();

      c.textBaseline = 'middle';
      // P1 Net Worth & Cash & Rumor CD
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.font = `900 22px ${MONO}`;
      c.fillText(`P1 $${visNw1}`, 54, 34);
      c.fillStyle = PAL.inkSoft;
      c.font = `700 13px ${FONT}`;
      c.fillText(`现金 $${Math.round(b1.cash)} · 快讯:${b1.rumorCd > 0 ? b1.rumorCd.toFixed(1) + 's' : '就绪[F]'}`, 54, 58);

      // Center Clock
      c.textAlign = 'center';
      c.fillStyle = state.timeLeft <= 12 ? PAL.bear : PAL.ink;
      c.font = `900 24px ${MONO}`;
      c.fillText(`🔔 ${Math.ceil(state.timeLeft)}s`, 516, 33);
      c.fillStyle = PAL.gold;
      c.font = `700 12px ${FONT}`;
      c.fillText(`1929 华尔街操盘对决 · 目标 $${getTargetScore()}`, 516, 58);

      // P2 Net Worth & Cash & Rumor CD
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.font = `900 22px ${MONO}`;
      c.fillText(`$${visNw2} P2`, 978, 34);
      c.fillStyle = PAL.inkSoft;
      c.font = `700 13px ${FONT}`;
      c.fillText(`快讯:${b2.rumorCd > 0 ? b2.rumorCd.toFixed(1) + 's' : '就绪[O]'} · 现金 $${Math.round(b2.cash)}`, 978, 58);

      // Breaking news headline ribbon
      c.fillStyle = '#25211a';
      rr(42, 84, FW - 84, 28, 6);
      c.fill();
      c.fillStyle = PAL.goldBright;
      c.font = `700 14px ${FONT}`;
      c.textAlign = 'center';
      c.fillText(state.headline, FW * 0.5, 98);

      // 4 live stock charts
      for (let i = 0; i < 4; i++) drawStockCard(i);

      // Scrolling Brass Ticker Tape at bottom
      c.fillStyle = PAL.tapeBg;
      c.fillRect(0, FH - 90, FW, 52);
      c.fillStyle = PAL.brass;
      c.fillRect(0, FH - 92, FW, 3);
      c.fillRect(0, FH - 40, FW, 3);

      // Paper tape strip inside glass dome
      c.fillStyle = PAL.tapePaper;
      c.fillRect(28, FH - 80, FW - 56, 32);
      c.save();
      c.beginPath();
      c.rect(28, FH - 80, FW - 56, 32);
      c.clip();
      c.font = `900 15px ${MONO}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const item of state.tickerItems) {
        c.fillStyle = item.col;
        c.fillText(item.text, item.x, FH - 64);
      }
      c.restore();

      // Controls strip
      c.fillStyle = '#1b1814';
      c.fillRect(0, FH - 36, FW, 36);
      c.fillStyle = '#dfd3b8';
      c.font = `600 13.5px ${FONT}`;
      c.textAlign = 'center';
      c.fillText('P1: W/S选股 · A买进 / D卖出做空 · F/Space发快讯冲击  ｜  P2: I/K(↑↓)选股 · J(←)买进 / L(→)卖出做空 · O/Enter发快讯冲击', FW * 0.5, FH - 18);

      // Floating order callouts
      for (const co of state.callouts) {
        const p = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / 0.35, 0, 1);
        c.font = `900 17px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = '#fbf4e4';
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 22);
        c.fillStyle = co.col;
        c.fillText(co.text, co.x, co.y - p * 22);
      }
      c.globalAlpha = 1;

      // Opening quick card
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.95);
        c.fillStyle = '#fbf4e4';
        rr(FW * 0.5 - 300, 145, 600, 134, 12);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = `900 20px ${FONT}`;
        c.fillText('📈 1929 微型股市 · 操盘规则', FW * 0.5, 174);
        c.font = `600 15px ${FONT}`;
        c.fillText('① W/S(或I/K)切换4只股票，你的每次买卖都会真实推涨/砸盘股价！', FW * 0.5, 206);
        c.fillText('② 无持股时按 D / L 可直接【卖空借股】，股价下跌反而大赚！', FW * 0.5, 232);
        c.fillText('③ 按 F / O 发布【华尔街快讯】：持多单拉升，空仓/空单引爆闪崩！', FW * 0.5, 258);
        c.globalAlpha = 1;
      }

      // Match over modal
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(31, 28, 22, ${0.68 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 560, ch = 350;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = PAL.paper;
        rr(cx0, cy0, cw, ch, 14);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3.5;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = `900 32px ${FONT}`;
        c.fillText(`P${state.winner} 登顶华尔街大亨!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.ink;
        c.font = `700 18px ${FONT}`;
        c.fillText(`${state.reason}  ($${nw1} : $${nw2})`, FW * 0.5, cy0 + 84);

        const rows = [
          ['最终净资产', `$${nw1}`, `$${nw2}`],
          ['历史最高净值', `$${b1.peakWorth}`, `$${b2.peakWorth}`],
          ['买入 / 卖出', `${b1.stats.buys}/${b1.stats.sells}`, `${b2.stats.buys}/${b2.stats.sells}`],
          ['做空 / 快讯', `${b1.stats.shorts}/${b1.stats.rumors}`, `${b2.stats.shorts}/${b2.stats.rumors}`],
        ];
        rows.forEach((row, idx) => {
          const ry = cy0 + 130 + idx * 32;
          c.font = `700 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.inkSoft; c.fillText(row[0], cx0 + 70, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1; c.fillText(row[1], cx0 + 340, ry);
          c.fillStyle = PAL.p2; c.fillText(row[2], cx0 + 465, ry);
        });

        const bw = 210, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 70;
        c.fillStyle = PAL.bull;
        rr(bx, by, bw, bh, 10);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('再开新盘', FW * 0.5, by + bh * 0.5 + 1);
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
      if (e.repeat) return;
      if (state && state.cardT > 0) state.cardT = Math.min(state.cardT, 0.25);

      if (state.phase === 'matchover') {
        if ((code === 'Space' || code === 'Enter' || code === 'KeyF' || code === 'KeyO') && state.overT > 0.55) {
          resetMatch();
        }
        return;
      }

      const b1 = state.brokers[0];
      const b2 = state.brokers[1];
      if (code === 'KeyW') { b1.sel = (b1.sel + 3) % 4; ctx.audio.sfx('click', 'paper'); }
      else if (code === 'KeyS') { b1.sel = (b1.sel + 1) % 4; ctx.audio.sfx('click', 'paper'); }
      else if (code === 'KeyA') executeBuy(b1);
      else if (code === 'KeyD') executeSellOrShort(b1);
      else if (code === 'KeyF' || code === 'Space') executeRumorFlash(b1);
      else if (code === 'ArrowUp' || code === 'KeyI') { b2.sel = (b2.sel + 3) % 4; ctx.audio.sfx('click', 'paper'); }
      else if (code === 'ArrowDown' || code === 'KeyK') { b2.sel = (b2.sel + 1) % 4; ctx.audio.sfx('click', 'paper'); }
      else if (code === 'ArrowLeft' || code === 'KeyJ') executeBuy(b2);
      else if (code === 'ArrowRight' || code === 'KeyL') executeSellOrShort(b2);
      else if (code === 'Enter' || code === 'KeyO') executeRumorFlash(b2);
    }, 'keydown');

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

    const cleanup = () => { state = null; };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
