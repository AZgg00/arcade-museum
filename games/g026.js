// g026 — 烛光酒馆21点 (Tavern Blackjack)
// 温暖木质酒馆21点：筹码银行、要牌/停牌/加倍/分牌、自然21点3:2赔付、庄家17点停牌

export default {
  id: 'g026',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:#3b2314;user-select:none;font-family:"Songti SC","Noto Serif SC",Georgia,serif;';

    const hi = ctx.utils.createHiDPICanvas(container);
    let { canvas, ctx: g, w, h } = hi;

    const SUITS = ['♠', '♥', '♦', '♣'];
    const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const CHIPS = [
      { v: 10, bg: '#52796f', rim: '#e9c46a' },
      { v: 25, bg: '#e76f51', rim: '#faf0ca' },
      { v: 50, bg: '#8c3b2b', rim: '#e9c46a' },
      { v: 100, bg: '#261a12', rim: '#e9c46a' },
      { v: 250, bg: '#b8761c', rim: '#fff3cc' },
    ];

    // Top tavern status ribbon
    const topBar = document.createElement('div');
    topBar.style.cssText = 'position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;padding:6px 16px;border-radius:999px;background:rgba(36,20,11,0.88);border:1.5px solid rgba(233,196,106,0.55);box-shadow:0 8px 22px rgba(0,0,0,0.45);z-index:10;color:#f6e6c2;font-size:13px;';
    container.appendChild(topBar);

    const bankEl = document.createElement('span');
    bankEl.style.cssText = 'font-weight:700;color:#e9c46a;';
    const betEl = document.createElement('span');
    betEl.style.cssText = 'color:#f4a261;font-weight:600;';
    const shoeEl = document.createElement('span');
    shoeEl.style.cssText = 'color:rgba(246,230,194,0.72);font-size:12px;';
    topBar.append(bankEl, betEl, shoeEl);

    // Bottom interactive control dock (chips + actions)
    const dock = document.createElement('div');
    dock.style.cssText = 'position:absolute;bottom:12px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;z-index:10;width:min(94%, 640px);';
    container.appendChild(dock);

    const chipRow = document.createElement('div');
    chipRow.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;';
    const actionRow = document.createElement('div');
    actionRow.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;';
    dock.append(chipRow, actionRow);

    const mkActBtn = (txt, accent, fn) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = `cursor:pointer;border:1.5px solid ${accent};border-radius:10px;background:rgba(42,24,13,0.92);color:#faf0ca;padding:7px 16px;font-size:13px;font-family:inherit;font-weight:700;letter-spacing:0.05em;box-shadow:0 4px 12px rgba(0,0,0,0.35);transition:transform .1s,opacity .15s;`;
      b.onmousedown = () => (b.style.transform = 'scale(0.96)');
      b.onmouseup = b.onmouseleave = () => (b.style.transform = 'scale(1)');
      b.onclick = fn;
      return b;
    };

    const chipBtns = CHIPS.map((c) => {
      const b = document.createElement('button');
      b.textContent = String(c.v);
      b.style.cssText = `cursor:pointer;width:44px;height:44px;border-radius:50%;border:3px dashed ${c.rim};background:${c.bg};color:#fff7e0;font-weight:800;font-size:12px;font-family:Georgia,serif;box-shadow:0 4px 10px rgba(0,0,0,0.45),inset 0 2px 4px rgba(255,255,255,0.22);transition:transform .12s,opacity .15s;`;
      b.onclick = () => addBet(c.v);
      chipRow.appendChild(b);
      return { el: b, v: c.v };
    });

    const btnClear = mkActBtn('清除', '#a87c52', () => clearBet());
    const btnRebet = mkActBtn('重复下注', '#e9c46a', () => rebet());
    const btnAllIn = mkActBtn('全押', '#e76f51', () => addBet(bankroll));
    const btnDeal = mkActBtn('发牌', '#e9c46a', () => dealRound());
    btnDeal.style.background = 'linear-gradient(180deg,#d9a441,#a66e1d)';
    btnDeal.style.color = '#24130a';

    const btnHit = mkActBtn('要牌 (H)', '#e9c46a', () => playerHit());
    const btnStand = mkActBtn('停牌 (S)', '#e76f51', () => playerStand());
    const btnDouble = mkActBtn('加倍 (D)', '#f4a261', () => playerDouble());
    const btnSplit = mkActBtn('分牌 (P)', '#8ab17d', () => playerSplit());
    const btnNext = mkActBtn('下一局', '#e9c46a', () => nextRound());
    btnNext.style.background = 'linear-gradient(180deg,#d9a441,#a66e1d)';
    btnNext.style.color = '#24130a';
    const btnLoan = mkActBtn('酒馆借筹 (+500)', '#e76f51', () => {
      bankroll = 500;
      pendingBet = 0;
      phase = 'betting';
      banner = '掌柜赊账 500 筹码，祝好运！';
      ctx.reportState('playing');
      ctx.audio.sfx('coin', 'wood');
      syncUI();
    });

    actionRow.append(btnClear, btnRebet, btnAllIn, btnDeal, btnHit, btnStand, btnDouble, btnSplit, btnNext, btnLoan);

    // Game state
    let shoe = [], bankroll = 1000, peakBankroll = 1000, pendingBet = 50, lastBet = 50;
    let phase = 'betting'; // betting | player | dealer | settled
    let dealerHand = [], holeHidden = true;
    let hands = [], activeIdx = 0, inputLocked = false;
    let banner = '挑选筹码下注，点击「发牌」开始', timers = [], embers = [], floaters = [];

    function clearTimers() {
      while (timers.length) timers.pop()();
    }

    function buildShoe() {
      shoe = [];
      for (let d = 0; d < 6; d++) {
        for (const suit of SUITS) for (const rank of RANKS) shoe.push({ suit, rank });
      }
      for (let i = shoe.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
      }
    }

    function drawCard(faceDown = false) {
      if (shoe.length < 15) buildShoe();
      const card = shoe.pop();
      return { ...card, anim: 0, faceDown };
    }

    function cardPoint(rank) {
      if (rank === 'A') return 11;
      if (rank === 'K' || rank === 'Q' || rank === 'J') return 10;
      return Number(rank);
    }

    function evalHand(cards, skipHidden = false) {
      let total = 0, aces = 0, count = 0;
      for (const c of cards) {
        if (skipHidden && c.faceDown) continue;
        count++;
        total += cardPoint(c.rank);
        if (c.rank === 'A') aces++;
      }
      while (total > 21 && aces > 0) { total -= 10; aces--; }
      return { total, soft: aces > 0 && total <= 21, isBJ: count === 2 && total === 21 };
    }

    function formatEval(ev, hideSoft = false) {
      if (ev.total === 0) return '';
      if (ev.isBJ) return '21 · BJ';
      if (ev.soft && !hideSoft && ev.total < 21) return `${ev.total - 10}/${ev.total}`;
      return String(ev.total);
    }

    function addBet(v) {
      if (phase !== 'betting' || v <= 0 || bankroll <= 0) return;
      const amt = Math.min(v, bankroll);
      bankroll -= amt;
      pendingBet += amt;
      ctx.audio.sfx('coin', 'wood');
      syncUI();
    }

    function clearBet() {
      if (phase !== 'betting' || pendingBet <= 0) return;
      bankroll += pendingBet;
      pendingBet = 0;
      ctx.audio.sfx('click', 'wood');
      syncUI();
    }

    function rebet() {
      if (phase !== 'betting' || lastBet <= 0) return;
      clearBet();
      addBet(Math.min(lastBet, bankroll));
    }

    function dealRound() {
      if (phase !== 'betting') return;
      if (pendingBet <= 0) {
        if (bankroll > 0) addBet(Math.min(lastBet || 50, bankroll));
        else return;
      }
      if (shoe.length < 52) {
        buildShoe();
        banner = '六副牌盒已重新洗牌';
      } else {
        banner = '';
      }
      lastBet = pendingBet;
      const bet = pendingBet;
      pendingBet = 0;
      hands = [{ cards: [drawCard(), drawCard()], bet, fromSplit: false, doubled: false, outcome: '' }];
      dealerHand = [drawCard(), drawCard(true)];
      holeHidden = true;
      activeIdx = 0;
      phase = 'player';
      ctx.audio.sfx('click', 'paper');
      timers.push(ctx.setTimeout(() => ctx.audio.sfx('click', 'paper'), 120));

      const pEv = evalHand(hands[0].cards);
      const dEv = evalHand(dealerHand, false);
      if (pEv.isBJ || dEv.isBJ) {
        revealAndSettle();
      } else {
        syncUI();
      }
    }

    function canDouble(hand) {
      return phase === 'player' && hand && hand.cards.length === 2 && bankroll >= hand.bet;
    }

    function canSplit(hand) {
      return phase === 'player' && hands.length === 1 && hand && hand.cards.length === 2 &&
        cardPoint(hand.cards[0].rank) === cardPoint(hand.cards[1].rank) && bankroll >= hand.bet;
    }

    function advanceHandOrDealer() {
      inputLocked = false;
      if (activeIdx + 1 < hands.length) {
        activeIdx++;
        if (evalHand(hands[activeIdx].cards).total === 21) {
          advanceHandOrDealer();
          return;
        }
        syncUI();
      } else {
        runDealerTurn();
      }
    }

    function playerHit() {
      if (phase !== 'player' || inputLocked) return;
      const hand = hands[activeIdx];
      hand.cards.push(drawCard());
      ctx.audio.sfx('click', 'paper');
      const ev = evalHand(hand.cards);
      if (ev.total >= 21) {
        inputLocked = true;
        if (ev.total > 21) ctx.audio.sfx('hit', 'wood');
        timers.push(ctx.setTimeout(() => advanceHandOrDealer(), 260));
      }
      syncUI();
    }

    function playerStand() {
      if (phase !== 'player' || inputLocked) return;
      ctx.audio.sfx('click', 'wood');
      advanceHandOrDealer();
    }

    function playerDouble() {
      const hand = hands[activeIdx];
      if (inputLocked || !canDouble(hand)) return;
      inputLocked = true;
      bankroll -= hand.bet;
      hand.bet *= 2;
      hand.doubled = true;
      hand.cards.push(drawCard());
      ctx.audio.sfx('coin', 'wood');
      timers.push(ctx.setTimeout(() => advanceHandOrDealer(), 320));
      syncUI();
    }

    function playerSplit() {
      const hand = hands[0];
      if (inputLocked || !canSplit(hand)) return;
      bankroll -= hand.bet;
      const [c0, c1] = hand.cards;
      hands = [
        { cards: [c0, drawCard()], bet: hand.bet, fromSplit: true, doubled: false, outcome: '' },
        { cards: [c1, drawCard()], bet: hand.bet, fromSplit: true, doubled: false, outcome: '' },
      ];
      activeIdx = 0;
      ctx.audio.sfx('coin', 'wood');
      if (evalHand(hands[0].cards).total === 21) advanceHandOrDealer();
      else syncUI();
    }

    function runDealerTurn() {
      phase = 'dealer';
      holeHidden = false;
      dealerHand.forEach((c) => (c.faceDown = false));
      ctx.audio.sfx('click', 'paper');
      syncUI();

      const allBust = hands.every((hd) => evalHand(hd.cards).total > 21);
      if (allBust) {
        timers.push(ctx.setTimeout(() => settleRound(), 320));
        return;
      }

      const step = () => {
        const dEv = evalHand(dealerHand);
        if (dEv.total < 17) {
          dealerHand.push(drawCard());
          ctx.audio.sfx('click', 'paper');
          timers.push(ctx.setTimeout(step, 420));
        } else {
          timers.push(ctx.setTimeout(() => settleRound(), 300));
        }
      };
      timers.push(ctx.setTimeout(step, 420));
    }

    function revealAndSettle() {
      phase = 'dealer';
      holeHidden = false;
      dealerHand.forEach((c) => (c.faceDown = false));
      timers.push(ctx.setTimeout(() => settleRound(), 360));
      syncUI();
    }

    function settleRound() {
      phase = 'settled';
      const dEv = evalHand(dealerHand);
      let netProfit = 0;
      let anyWin = false;

      for (const hd of hands) {
        const pEv = evalHand(hd.cards);
        const natBJ = pEv.isBJ && !hd.fromSplit;
        const dealerNatBJ = dEv.isBJ;
        let payout = 0;

        if (pEv.total > 21) {
          hd.outcome = '爆牌';
        } else if (natBJ && !dealerNatBJ) {
          payout = hd.bet + Math.floor(hd.bet * 1.5);
          hd.outcome = `黑杰克 +${payout - hd.bet}`;
          anyWin = true;
        } else if (dealerNatBJ && !natBJ) {
          hd.outcome = '庄家黑杰克';
        } else if (natBJ && dealerNatBJ) {
          payout = hd.bet;
          hd.outcome = '平局退注';
        } else if (dEv.total > 21 || pEv.total > dEv.total) {
          payout = hd.bet * 2;
          hd.outcome = `胜 +${hd.bet}`;
          anyWin = true;
        } else if (pEv.total === dEv.total) {
          payout = hd.bet;
          hd.outcome = '平局退注';
        } else {
          hd.outcome = '庄家胜';
        }

        bankroll += payout;
        netProfit += payout - hd.bet;
      }

      if (bankroll > peakBankroll) peakBankroll = bankroll;
      ctx.reportScore(peakBankroll);

      if (netProfit > 0) {
        banner = `本局净赢 +${netProfit} 筹码！`;
        floaters.push({ text: `+${netProfit}`, x: w / 2, y: h * 0.52, life: 1.3, color: '#e9c46a' });
        ctx.audio.sfx('win', 'guzheng');
        if (bankroll >= 2000) ctx.reportState('won');
      } else if (netProfit === 0) {
        banner = '势均力敌，筹码退还';
        ctx.audio.sfx('bell', 'wood');
      } else {
        banner = bankroll <= 0 ? '筹码耗尽，可向掌柜借筹再战' : `本局失利 ${netProfit} 筹码`;
        ctx.audio.sfx('lose', 'wood');
        if (bankroll <= 0) ctx.reportState('gameover');
      }
      syncUI();
    }

    function nextRound() {
      if (phase !== 'settled') return;
      clearTimers();
      hands = [];
      dealerHand = [];
      phase = 'betting';
      if (bankroll > 0) {
        const auto = Math.min(lastBet, bankroll);
        bankroll -= auto;
        pendingBet = auto;
        banner = '调整筹码后点击「发牌」';
      } else {
        pendingBet = 0;
        banner = '筹码不足，请向掌柜借筹';
      }
      ctx.audio.sfx('click', 'wood');
      syncUI();
    }

    function syncUI() {
      const totalTableBet = phase === 'betting' ? pendingBet : hands.reduce((s, hd) => s + hd.bet, 0);
      bankEl.textContent = `💰 筹码: ${bankroll}`;
      betEl.textContent = `底注: ${totalTableBet}`;
      shoeEl.textContent = `牌盒: ${shoe.length}`;

      const isBet = phase === 'betting';
      const isPlay = phase === 'player' && !inputLocked;
      const isDone = phase === 'settled';
      const broke = (isBet || isDone) && bankroll === 0 && pendingBet === 0;

      chipRow.style.display = isBet && !broke ? 'flex' : 'none';
      chipBtns.forEach(({ el, v }) => {
        el.disabled = bankroll < v;
        el.style.opacity = bankroll < v ? '0.35' : '1';
      });

      const show = (el, cond) => (el.style.display = cond ? 'inline-block' : 'none');
      show(btnClear, isBet && pendingBet > 0);
      show(btnRebet, isBet && bankroll > 0 && lastBet > 0);
      show(btnAllIn, isBet && bankroll > 0);
      show(btnDeal, isBet && (pendingBet > 0 || bankroll > 0));

      const cur = hands[activeIdx];
      show(btnHit, isPlay);
      show(btnStand, isPlay);
      show(btnDouble, isPlay && canDouble(cur));
      show(btnSplit, isPlay && canSplit(cur));
      show(btnNext, isDone && !broke);
      show(btnLoan, broke);

      ctx.setHudInfo(`烛光酒馆21点 · 筹码 ${bankroll} · 峰值 ${peakBankroll}`);
    }

    function drawCandle(cx, cy, t, phaseOffset) {
      const flick = Math.sin(t * 11 + phaseOffset) * 2.2 + Math.cos(t * 19 + phaseOffset) * 1.1;
      // Warm ambient pool
      const halo = g.createRadialGradient(cx, cy - 12, 4, cx, cy - 10, 145 + flick * 4);
      halo.addColorStop(0, 'rgba(233,196,106,0.34)');
      halo.addColorStop(0.45, 'rgba(231,111,81,0.12)');
      halo.addColorStop(1, 'rgba(59,35,20,0)');
      g.fillStyle = halo;
      g.beginPath(); g.arc(cx, cy - 10, 160, 0, Math.PI * 2); g.fill();

      // Brass holder & wax body
      g.fillStyle = '#8b5e22';
      g.beginPath(); g.ellipse(cx, cy + 20, 18, 7, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#efe3c6';
      g.fillRect(cx - 8, cy - 6, 16, 26);
      g.fillStyle = '#d9c6a0';
      g.fillRect(cx + 1, cy - 6, 7, 26);

      // Flame
      g.beginPath();
      g.moveTo(cx, cy - 26 + flick * 0.5);
      g.quadraticCurveTo(cx + 8, cy - 12, cx, cy - 7);
      g.quadraticCurveTo(cx - 8, cy - 12, cx, cy - 26 + flick * 0.5);
      g.fillStyle = '#e76f51';
      g.fill();
      g.beginPath();
      g.ellipse(cx, cy - 13, 3.2, 6, 0, 0, Math.PI * 2);
      g.fillStyle = '#fff5cc';
      g.fill();
    }

    function drawCardObj(card, x, y, cw, ch) {
      const u = Math.min(1, card.anim);
      const ease = 1 - Math.pow(1 - u, 3);
      const dx = ctx.utils.lerp(w * 0.86, x, ease);
      const dy = ctx.utils.lerp(56, y, ease);

      g.save();
      g.translate(dx, dy);
      g.shadowColor = 'rgba(15,7,2,0.5)';
      g.shadowBlur = 12;
      g.shadowOffsetY = 5;

      // Rounded card rect
      const r = 8;
      g.beginPath();
      g.roundRect(0, 0, cw, ch, r);
      if (card.faceDown) {
        const bg = g.createLinearGradient(0, 0, cw, ch);
        bg.addColorStop(0, '#7c2d1e');
        bg.addColorStop(1, '#43170f');
        g.fillStyle = bg;
        g.fill();
        g.shadowColor = 'transparent';
        g.strokeStyle = '#e9c46a';
        g.lineWidth = 2;
        g.stroke();
        g.strokeStyle = 'rgba(233,196,106,0.45)';
        g.lineWidth = 1;
        g.strokeRect(6, 6, cw - 12, ch - 12);
        // Ornate tavern compass diamond
        g.beginPath();
        g.moveTo(cw / 2, 16); g.lineTo(cw - 14, ch / 2); g.lineTo(cw / 2, ch - 16); g.lineTo(14, ch / 2); g.closePath();
        g.strokeStyle = '#e9c46a';
        g.stroke();
        g.fillStyle = '#e9c46a';
        g.font = `700 ${Math.round(cw * 0.28)}px Georgia,serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('✦', cw / 2, ch / 2);
      } else {
        const pg = g.createLinearGradient(0, 0, 0, ch);
        pg.addColorStop(0, '#fcf6e8');
        pg.addColorStop(1, '#efe2c6');
        g.fillStyle = pg;
        g.fill();
        g.shadowColor = 'transparent';
        g.strokeStyle = '#c5a572';
        g.lineWidth = 1.5;
        g.stroke();

        const isRed = card.suit === '♥' || card.suit === '♦';
        g.fillStyle = isRed ? '#c83e2b' : '#2a1b12';
        const fCorner = Math.max(12, Math.round(cw * 0.22));
        g.font = `700 ${fCorner}px Georgia,serif`;
        g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText(card.rank, 6, 5);
        g.fillText(card.suit, 6, 5 + fCorner * 0.95);

        g.font = `${Math.round(cw * 0.5)}px Georgia,serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(card.suit, cw / 2, ch / 2 + 2);

        g.save();
        g.translate(cw - 6, ch - 5);
        g.rotate(Math.PI);
        g.font = `700 ${fCorner}px Georgia,serif`;
        g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText(card.rank, 0, 0);
        g.restore();
      }
      g.restore();
    }

    function render(dt, t) {
      // Warm tavern wood tabletop
      ctx.styles.drawWood(g, w, h, '#3b2314', 'rgba(18,8,3,0.22)');

      // Curved inlaid leather/amber playing surface
      const arcR = Math.min(w * 0.56, h * 0.78);
      g.save();
      g.beginPath();
      g.arc(w / 2, 24, arcR, 0.1 * Math.PI, 0.9 * Math.PI);
      g.lineTo(w / 2, 24);
      g.closePath();
      const mat = g.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h * 0.42, arcR);
      mat.addColorStop(0, '#5a351e');
      mat.addColorStop(0.75, '#432514');
      mat.addColorStop(1, '#2b160b');
      g.fillStyle = mat;
      g.fill();
      g.strokeStyle = 'rgba(233,196,106,0.48)';
      g.lineWidth = 2.5;
      g.stroke();
      g.setLineDash([6, 6]);
      g.beginPath();
      g.arc(w / 2, 24, arcR - 10, 0.12 * Math.PI, 0.88 * Math.PI);
      g.strokeStyle = 'rgba(233,196,106,0.26)';
      g.lineWidth = 1.2;
      g.stroke();
      g.setLineDash([]);
      g.restore();

      // Table motto arc text
      g.fillStyle = 'rgba(233,196,106,0.42)';
      g.font = '700 12px "Songti SC",serif';
      g.textAlign = 'center';
      g.fillText('BLACKJACK 赔付 3:2  ·  庄家 17 点停牌  ·  烛光酒馆', w / 2, h * 0.435);

      // Flickering corner candles
      drawCandle(38, 72, t, 0);
      drawCandle(w - 38, 72, t, 2.7);

      // Gentle rising warm embers
      if (embers.length < 18 && Math.random() < dt * 6) {
        const left = Math.random() < 0.5;
        embers.push({ x: (left ? 38 : w - 38) + (Math.random() - 0.5) * 24, y: 52, vx: (Math.random() - 0.5) * 14, vy: -18 - Math.random() * 22, life: 1.5 + Math.random() * 1.4, max: 2.9 });
      }
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.x += e.vx * dt; e.y += e.vy * dt; e.life -= dt;
        if (e.life <= 0) { embers.splice(i, 1); continue; }
        g.globalAlpha = Math.max(0, (e.life / e.max) * 0.65);
        g.fillStyle = '#f4a261';
        g.beginPath(); g.arc(e.x, e.y, 1.8, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;

      const cw = Math.round(ctx.utils.clamp(Math.min(w * 0.13, h * 0.18), 58, 86));
      const ch = Math.round(cw * 1.42);
      const stepX = Math.round(cw * 0.34);

      // Dealer cards
      const dy = Math.max(66, h * 0.14);
      if (dealerHand.length) {
        const totalW = cw + (dealerHand.length - 1) * stepX;
        const sx = (w - totalW) / 2;
        dealerHand.forEach((c, i) => {
          c.anim = Math.min(1, c.anim + dt * 4.5);
          drawCardObj(c, sx + i * stepX, dy, cw, ch);
        });
        const dEv = evalHand(dealerHand, holeHidden);
        g.fillStyle = 'rgba(32,16,8,0.82)';
        g.beginPath(); g.roundRect(w / 2 - 48, dy + ch + 8, 96, 22, 11); g.fill();
        g.strokeStyle = 'rgba(233,196,106,0.5)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#f6e6c2';
        g.font = '700 12px "Songti SC",serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(`庄家 ${formatEval(dEv, true)}`, w / 2, dy + ch + 19);
      }

      // Betting circle chip stack when betting
      if (phase === 'betting') {
        const cy = h * 0.62;
        g.beginPath();
        g.arc(w / 2, cy, 38, 0, Math.PI * 2);
        g.strokeStyle = 'rgba(233,196,106,0.65)';
        g.lineWidth = 2;
        g.stroke();
        if (pendingBet > 0) {
          const stack = Math.min(7, Math.max(1, Math.ceil(pendingBet / 60)));
          for (let i = 0; i < stack; i++) {
            g.beginPath();
            g.ellipse(w / 2, cy + 8 - i * 5, 24, 15, 0, 0, Math.PI * 2);
            g.fillStyle = i % 2 === 0 ? '#e76f51' : '#e9c46a';
            g.fill();
            g.strokeStyle = '#3b2314'; g.lineWidth = 1.5; g.stroke();
          }
          g.fillStyle = '#fff5d6';
          g.font = '800 13px Georgia,serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(String(pendingBet), w / 2, cy + 8 - (stack - 1) * 5);
        } else {
          g.fillStyle = 'rgba(233,196,106,0.65)';
          g.font = '12px "Songti SC",serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('请下注', w / 2, cy);
        }
      }

      // Player hands (1 or 2 when split)
      const py = Math.min(h - ch - 122, h * 0.54);
      hands.forEach((hd, idx) => {
        const centerX = hands.length === 1 ? w / 2 : (idx === 0 ? w * 0.3 : w * 0.7);
        const totalW = cw + (hd.cards.length - 1) * stepX;
        const sx = centerX - totalW / 2;

        if (phase === 'player' && idx === activeIdx) {
          g.save();
          g.strokeStyle = '#e9c46a';
          g.shadowColor = '#e9c46a';
          g.shadowBlur = 14;
          g.lineWidth = 2;
          g.beginPath();
          g.roundRect(sx - 8, py - 8, totalW + 16, ch + 16, 12);
          g.stroke();
          g.restore();
        }

        hd.cards.forEach((c, i) => {
          c.anim = Math.min(1, c.anim + dt * 4.5);
          drawCardObj(c, sx + i * stepX, py, cw, ch);
        });

        const ev = evalHand(hd.cards);
        const badgeTxt = `${formatEval(ev, phase !== 'player')} · 注${hd.bet}${hd.outcome ? ' · ' + hd.outcome : ''}`;
        g.font = '700 12px "Songti SC",serif';
        const bw = Math.max(106, g.measureText(badgeTxt).width + 22);
        g.fillStyle = hd.outcome.includes('胜') || hd.outcome.includes('黑杰克 +') ? 'rgba(65,112,62,0.92)'
          : hd.outcome.includes('爆') || hd.outcome.includes('庄家') ? 'rgba(138,40,30,0.92)'
          : 'rgba(32,16,8,0.88)';
        g.beginPath(); g.roundRect(centerX - bw / 2, py + ch + 8, bw, 23, 11); g.fill();
        g.strokeStyle = '#e9c46a'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#fff5d6';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(badgeTxt, centerX, py + ch + 19.5);
      });

      // Center banner
      if (banner) {
        g.fillStyle = 'rgba(26,13,6,0.78)';
        g.font = '700 14px "Songti SC",serif';
        const tw = Math.min(w - 40, g.measureText(banner).width + 32);
        g.beginPath(); g.roundRect(w / 2 - tw / 2, h * 0.465 - 15, tw, 30, 15); g.fill();
        g.strokeStyle = 'rgba(233,196,106,0.6)'; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = '#e9c46a';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(banner, w / 2, h * 0.465);
      }

      // Floating payout text
      for (let i = floaters.length - 1; i >= 0; i--) {
        const fl = floaters[i];
        fl.y -= 38 * dt; fl.life -= dt;
        if (fl.life <= 0) { floaters.splice(i, 1); continue; }
        g.globalAlpha = Math.min(1, fl.life);
        g.fillStyle = fl.color;
        g.font = '800 24px Georgia,serif';
        g.textAlign = 'center';
        g.fillText(fl.text, fl.x, fl.y);
      }
      g.globalAlpha = 1;
    }

    ctx.onKey((e) => {
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
      const k = e.key.toLowerCase();
      if (phase === 'betting') {
        if (k === ' ' || k === 'enter') dealRound();
        else if (k >= '1' && k <= '5') addBet(CHIPS[Number(k) - 1].v);
        else if (k === 'c') clearBet();
      } else if (phase === 'player') {
        if (k === 'h' || k === ' ') playerHit();
        else if (k === 's') playerStand();
        else if (k === 'd') playerDouble();
        else if (k === 'p') playerSplit();
      } else if (phase === 'settled' && (k === ' ' || k === 'enter')) {
        if (bankroll > 0) nextRound();
      }
    });

    ctx.onResize(() => {
      const sz = hi.resize();
      w = sz.w; h = sz.h;
    });

    function resetGame() {
      clearTimers();
      buildShoe();
      bankroll = 950;
      peakBankroll = 1000;
      pendingBet = 50;
      lastBet = 50;
      phase = 'betting';
      inputLocked = false;
      dealerHand = [];
      hands = [];
      embers = [];
      floaters = [];
      banner = '挑选筹码下注，点击「发牌」开始';
      ctx.reportState('playing');
      syncUI();
    }

    resetGame();
    ctx.raf(render);

    return {
      restart: resetGame,
      destroy() { clearTimers(); },
    };
  },
};
