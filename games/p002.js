// p002 (#110) - 双人法式拍桌抢牌 (2P Slapjack Reaction)
// Visual Style: 法式复古绿呢牌桌 (Vintage French Emerald Felt Card Table)
// Palette: ['#134e35', '#f59e0b', '#fef3c7']

export default {
  id: 'p002',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#134e35';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_SERIF = '"Georgia", "Songti SC", "Noto Serif SC", serif';
    const FONT_SANS = '"Inter", "PingFang SC", "Microsoft YaHei", sans-serif';

    const P1_COLOR = '#f59e0b';
    const P1_DARK = '#92400e';
    const P2_COLOR = '#fb7185';
    const P2_DARK = '#9f1239';
    const TARGET_SCORE = 20;

    const SUITS = [
      { sym: '♠', name: 'spade', red: false },
      { sym: '♥', name: 'heart', red: true },
      { sym: '♦', name: 'diamond', red: true },
      { sym: '♣', name: 'club', red: false },
    ];
    const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

    // Overlay DOM for title & victory screens
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:12; font-family:${FONT_SERIF};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // Game state
    let state = 'ready'; // 'ready' | 'playing' | 'gameover'
    let p1Score = 0;
    let p2Score = 0;
    let p1Fastest = Infinity;
    let p2Fastest = Infinity;
    let p1Slaps = 0;
    let p2Slaps = 0;
    let p1Fouls = 0;
    let p2Fouls = 0;
    let winner = 0;

    let pile = []; // { rank, suit, rot, ox, oy, flipAnim, isValid, reason }
    let flipTimer = 0.9;
    let flipInterval = 1.12;
    let cardAppearedAt = 0;
    let roundPause = 0;
    let nonValidStreak = 0;
    let slapResolvedThisCard = false;
    let inputGrace = 0;

    let p1Lockout = 0;
    let p2Lockout = 0;
    let p1Hand = { t: 0, active: false, hit: true };
    let p2Hand = { t: 0, active: false, hit: true };

    let shake = 0;
    let hitStop = 0;
    let bannerFlash = 0;
    let bannerColor = '#f59e0b';
    let lastFeedback = { text: '', sub: '', color: '#fef3c7', timer: 0 };

    let particles = [];
    let flyingCards = [];
    let ripples = [];
    let floatTexts = [];

    function syncHud() {
      ctx.setHudInfo(`P1 ${p1Score} : ${p2Score} P2`);
      ctx.reportScore(Math.max(p1Score, p2Score));
    }

    function spawnParticles(x, y, color, count = 18, speed = 220) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          size: 2.5 + Math.random() * 4.5,
          color,
          life: 0.45 + Math.random() * 0.4,
          maxLife: 0.85,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          chip: Math.random() < 0.45,
        });
      }
    }

    function addFloatText(x, y, text, color = '#fef3c7', size = 20) {
      floatTexts.push({ x, y, vy: -52, text, color, size, life: 1.15, maxLife: 1.15 });
    }

    function evaluateCard(card, prevCard) {
      const reasons = [];
      let bonus = 0;
      if (card.rank === 'J') reasons.push('杰克 J');
      if (card.rank === '7' && card.suit.name === 'heart') {
        reasons.push('红桃7 ♥7');
        bonus += 2;
      }
      if (prevCard && prevCard.rank === card.rank) {
        reasons.push(`对子 ${card.rank}-${card.rank}`);
      }
      return {
        isValid: reasons.length > 0,
        reason: reasons.join(' + '),
        bonus,
      };
    }

    function drawNextCard() {
      const prev = pile.length > 0 ? pile[pile.length - 1] : null;
      // Missed previous valid card?
      if (prev && prev.isValid && !slapResolvedThisCard) {
        addFloatText(W * 0.5, H * 0.36, '错过拍牌!', '#fde68a', 17);
        ctx.audio.playTone(260, 0.08, 'triangle', 0.16, 190);
      }

      let rank, suit;
      // Smart cadence: guarantee valid card within 5 flips, with occasional juicy baits
      const forceValid = nonValidStreak >= 4 || (nonValidStreak >= 2 && Math.random() < 0.36);
      if (forceValid) {
        const pick = Math.random();
        if (pick < 0.36) {
          rank = 'J';
          suit = SUITS[Math.floor(Math.random() * 4)];
        } else if (pick < 0.62) {
          rank = '7';
          suit = SUITS[1]; // ♥7
        } else if (prev) {
          rank = prev.rank;
          const otherSuits = SUITS.filter((s) => s.name !== prev.suit.name);
          suit = otherSuits[Math.floor(Math.random() * otherSuits.length)];
        } else {
          rank = 'J';
          suit = SUITS[Math.floor(Math.random() * 4)];
        }
      } else {
        // Occasional cheeky decoy: ♦7, ♠7, Q, K
        if (Math.random() < 0.28) {
          const decoys = [
            { r: '7', s: SUITS[2] }, // ♦7
            { r: '7', s: SUITS[0] }, // ♠7
            { r: 'Q', s: SUITS[1] },
            { r: 'K', s: SUITS[2] },
          ];
          const d = decoys[Math.floor(Math.random() * decoys.length)];
          rank = d.r;
          suit = d.s;
        } else {
          rank = RANKS[Math.floor(Math.random() * RANKS.length)];
          suit = SUITS[Math.floor(Math.random() * 4)];
        }
      }

      const card = {
        rank,
        suit,
        rot: (Math.random() - 0.5) * 0.22,
        ox: (Math.random() - 0.5) * 14,
        oy: (Math.random() - 0.5) * 10,
        flipAnim: 0,
        isValid: false,
        reason: '',
        bonus: 0,
      };
      const evalRes = evaluateCard(card, prev);
      card.isValid = evalRes.isValid;
      card.reason = evalRes.reason;
      card.bonus = evalRes.bonus;

      if (card.isValid) nonValidStreak = 0;
      else nonValidStreak++;

      pile.push(card);
      if (pile.length > 14) {
        // Keep stack manageable visually while preserving pot tension
        pile.shift();
      }
      cardAppearedAt = performance.now();
      slapResolvedThisCard = false;

      // Speed up slightly as pot grows and scores climb
      const paceFactor = Math.max(0.68, 1.06 - (p1Score + p2Score) * 0.008 - pile.length * 0.025);
      flipInterval = 0.72 + paceFactor * 0.42;
      if (card.isValid) {
        // Slight extra window on valid cards so players get fair reaction duel
        flipInterval += 0.22;
      }
      flipTimer = flipInterval;

      ctx.audio.sfx('click', 'paper');
      ctx.audio.playTone(card.isValid ? 520 : 390, 0.05, 'triangle', 0.12, 310);
    }

    function launchPileToWinner(player) {
      const targetX = player === 1 ? W * 0.16 : W * 0.84;
      const targetY = H * 0.56;
      const cx = W * 0.5;
      const cy = H * 0.52;
      const count = Math.min(pile.length, 8);
      for (let i = 0; i < count; i++) {
        const c = pile[pile.length - 1 - i];
        flyingCards.push({
          x: cx + c.ox,
          y: cy + c.oy,
          sx: cx + c.ox,
          sy: cy + c.oy,
          tx: targetX + (Math.random() - 0.5) * 30,
          ty: targetY + (Math.random() - 0.5) * 30,
          rot: c.rot,
          t: -i * 0.035,
          dur: 0.36,
          rank: c.rank,
          suit: c.suit,
        });
      }
      pile = [];
    }

    function checkWin() {
      if (p1Score >= TARGET_SCORE || p2Score >= TARGET_SCORE) {
        winner = p1Score >= p2Score ? 1 : 2;
        state = 'gameover';
        ctx.audio.sfx('win', 'default');
        ctx.reportState('won');
        syncHud();
        showOverlay('gameover');
        return true;
      }
      return false;
    }

    function handleSlap(player) {
      if (state !== 'playing' || inputGrace > 0 || roundPause > 0) return;
      if (player === 1 && p1Lockout > 0) return;
      if (player === 2 && p2Lockout > 0) return;

      const cx = W * 0.5;
      const cy = H * 0.52;
      const pColor = player === 1 ? P1_COLOR : P2_COLOR;
      const top = pile.length > 0 ? pile[pile.length - 1] : null;

      // Trigger hand lunge visual
      if (player === 1) p1Hand = { t: 0, active: true, hit: false };
      else p2Hand = { t: 0, active: true, hit: false };

      if (top && top.isValid && !slapResolvedThisCard) {
        // VALID SLAP!
        slapResolvedThisCard = true;
        if (player === 1) p1Hand.hit = true;
        else p2Hand.hit = true;

        const ms = Math.max(1, Math.round(performance.now() - cardAppearedAt));
        const potGain = clamp(pile.length, 2, 6) + top.bonus;

        if (player === 1) {
          p1Score += potGain;
          p1Slaps++;
          if (ms < p1Fastest) p1Fastest = ms;
        } else {
          p2Score += potGain;
          p2Slaps++;
          if (ms < p2Fastest) p2Fastest = ms;
        }

        const speedTag = ms < 220 ? '闪电拍!' : ms < 340 ? '神速抢牌!' : '精准落掌!';
        lastFeedback = {
          text: `P${player} 抢收 +${potGain} 分!`,
          sub: `${top.reason} · ${ms} ms · ${speedTag}`,
          color: pColor,
          timer: 1.4,
        };
        bannerColor = pColor;
        bannerFlash = 0.55;
        shake = 12;
        hitStop = 0.065;

        ripples.push({ x: cx, y: cy, r: 24, maxR: 185, color: pColor, life: 0.45, maxLife: 0.45 });
        spawnParticles(cx, cy, pColor, 26, 290);
        spawnParticles(cx, cy, '#fef3c7', 12, 200);
        addFloatText(player === 1 ? W * 0.24 : W * 0.76, H * 0.34, `+${potGain}`, pColor, 34);

        ctx.audio.sfx('drum', 'wood');
        ctx.audio.sfx('coin', 'default');

        launchPileToWinner(player);
        syncHud();
        if (!checkWin()) {
          roundPause = 0.92;
          nonValidStreak = 0;
        }
      } else {
        // FALSE SLAP! Deduct 2 from offender, award 2 to opponent
        const penalty = 2;
        if (player === 1) {
          p1Score = Math.max(0, p1Score - penalty);
          p2Score += penalty;
          p1Fouls++;
          p1Lockout = 0.55;
        } else {
          p2Score = Math.max(0, p2Score - penalty);
          p1Score += penalty;
          p2Fouls++;
          p2Lockout = 0.55;
        }

        const opp = player === 1 ? 2 : 1;
        const oppColor = opp === 1 ? P1_COLOR : P2_COLOR;
        lastFeedback = {
          text: `P${player} 误拍犯规! 赔分给 P${opp}`,
          sub: `P${player} -${penalty} ｜ P${opp} +${penalty}`,
          color: '#ef4444',
          timer: 1.2,
        };
        bannerColor = '#ef4444';
        bannerFlash = 0.45;
        shake = 10;

        ripples.push({ x: cx, y: cy, r: 18, maxR: 130, color: '#ef4444', life: 0.35, maxLife: 0.35 });
        spawnParticles(cx, cy, '#ef4444', 14, 190);
        addFloatText(player === 1 ? W * 0.24 : W * 0.76, H * 0.38, `误拍 -${penalty}`, '#ef4444', 22);
        addFloatText(opp === 1 ? W * 0.24 : W * 0.76, H * 0.38, `+${penalty}`, oppColor, 26);

        ctx.audio.sfx('error', 'default');
        syncHud();
        checkWin();
      }
    }

    function startMatch() {
      state = 'playing';
      p1Score = 0;
      p2Score = 0;
      p1Fastest = Infinity;
      p2Fastest = Infinity;
      p1Slaps = 0;
      p2Slaps = 0;
      p1Fouls = 0;
      p2Fouls = 0;
      winner = 0;
      pile = [];
      flyingCards = [];
      particles = [];
      ripples = [];
      floatTexts = [];
      nonValidStreak = 0;
      slapResolvedThisCard = false;
      p1Lockout = 0;
      p2Lockout = 0;
      p1Hand = { t: 0, active: false, hit: true };
      p2Hand = { t: 0, active: false, hit: true };
      roundPause = 0.55;
      flipTimer = 0.6;
      inputGrace = 0.25;
      lastFeedback = { text: '牌局开始！准备拍桌', sub: '见 J · 同点对子 · 红桃7 立刻出手', color: '#fef3c7', timer: 1.3 };
      ctx.reportState('playing');
      syncHud();
      showOverlay('playing');
      ctx.audio.sfx('bell', 'default');
    }

    function showOverlay(mode) {
      overlay.innerHTML = '';
      if (mode === 'playing') {
        overlay.style.pointerEvents = 'none';
        return;
      }
      overlay.style.pointerEvents = 'auto';
      const card = document.createElement('div');
      card.style.cssText = `
        background: linear-gradient(160deg, rgba(16, 61, 42, 0.96), rgba(9, 38, 26, 0.98));
        border: 2px solid #f59e0b;
        border-radius: 14px;
        box-shadow: 0 20px 55px rgba(0, 0, 0, 0.55), inset 0 0 0 4px rgba(245, 158, 11, 0.22);
        padding: 26px 34px;
        text-align: center;
        color: #fef3c7;
        max-width: 460px;
        width: 90%;
      `;

      if (mode === 'ready') {
        card.innerHTML = `
          <div style="font-size:12px;letter-spacing:4px;color:#f59e0b;margin-bottom:6px;font-family:${FONT_SANS};font-weight:700;">SALON DE CARTES · 2P DUEL</div>
          <h2 style="margin:0 0 10px;font-size:30px;letter-spacing:3px;color:#fef3c7;">双人法式拍桌抢牌</h2>
          <p style="margin:0 0 16px;font-size:13.5px;line-height:1.7;color:#e7e5d0;font-family:${FONT_SANS};">
            发牌机飞速翻牌，见到 <strong style="color:#f59e0b;">J</strong>、<strong style="color:#f59e0b;">连续同点对子</strong> 或 <strong style="color:#fb7185;">红桃7 (+2赏金)</strong> 立刻拍桌收走牌堆！<br/>
            误拍将倒扣 <strong style="color:#f87171;">2分</strong> 赔给对手，先达 <strong style="color:#fef3c7;">${TARGET_SCORE}分</strong> 夺冠！
          </p>
          <div style="display:flex;gap:12px;justify-content:center;margin-bottom:18px;font-family:${FONT_SANS};">
            <div style="flex:1;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.5);border-radius:8px;padding:10px;">
              <div style="font-size:12px;color:#f59e0b;font-weight:800;">PLAYER 1</div>
              <div style="font-size:15px;font-weight:800;margin-top:4px;">按 S / 空格</div>
            </div>
            <div style="flex:1;background:rgba(251,113,133,0.14);border:1px solid rgba(251,113,133,0.5);border-radius:8px;padding:10px;">
              <div style="font-size:12px;color:#fb7185;font-weight:800;">PLAYER 2</div>
              <div style="font-size:15px;font-weight:800;margin-top:4px;">按 K / 回车</div>
            </div>
          </div>
          <button id="p002-start" style="
            background:linear-gradient(180deg, #fbbf24, #d97706); color:#1c1917; border:none;
            border-radius:8px; padding:12px 36px; font-size:16px; font-weight:900; letter-spacing:2px;
            cursor:pointer; box-shadow:0 4px 16px rgba(245,158,11,0.4); font-family:${FONT_SANS};
          ">开局发牌</button>
        `;
        overlay.appendChild(card);
        card.querySelector('#p002-start').addEventListener('click', startMatch);
      } else {
        const winCol = winner === 1 ? P1_COLOR : P2_COLOR;
        const p1Ms = Number.isFinite(p1Fastest) ? `${p1Fastest} ms` : '--';
        const p2Ms = Number.isFinite(p2Fastest) ? `${p2Fastest} ms` : '--';
        card.innerHTML = `
          <div style="font-size:12px;letter-spacing:4px;color:${winCol};margin-bottom:4px;font-family:${FONT_SANS};font-weight:800;">CHAMPION DU SALON</div>
          <h2 style="margin:0 0 8px;font-size:32px;color:${winCol};">PLAYER ${winner} 获胜!</h2>
          <div style="font-size:28px;font-weight:900;letter-spacing:4px;margin-bottom:14px;font-family:${FONT_SANS};">
            <span style="color:${P1_COLOR};">${p1Score}</span>
            <span style="color:rgba(254,243,199,0.5);font-size:20px;margin:0 10px;">VS</span>
            <span style="color:${P2_COLOR};">${p2Score}</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px;font-family:${FONT_SANS};font-size:12.5px;">
            <div style="background:rgba(255,255,255,0.06);border-radius:8px;padding:10px;border:1px solid rgba(245,158,11,0.35);">
              <div style="color:${P1_COLOR};font-weight:800;margin-bottom:4px;">P1 战绩</div>
              <div>抢牌 ${p1Slaps} 次 · 误拍 ${p1Fouls} 次</div>
              <div>最快反应：<strong>${p1Ms}</strong></div>
            </div>
            <div style="background:rgba(255,255,255,0.06);border-radius:8px;padding:10px;border:1px solid rgba(251,113,133,0.35);">
              <div style="color:${P2_COLOR};font-weight:800;margin-bottom:4px;">P2 战绩</div>
              <div>抢牌 ${p2Slaps} 次 · 误拍 ${p2Fouls} 次</div>
              <div>最快反应：<strong>${p2Ms}</strong></div>
            </div>
          </div>
          <button id="p002-rematch" style="
            background:linear-gradient(180deg, #fbbf24, #d97706); color:#1c1917; border:none;
            border-radius:8px; padding:12px 36px; font-size:16px; font-weight:900; letter-spacing:2px;
            cursor:pointer; box-shadow:0 4px 16px rgba(245,158,11,0.4); font-family:${FONT_SANS};
          ">再来一局 (Rematch)</button>
        `;
        overlay.appendChild(card);
        card.querySelector('#p002-rematch').addEventListener('click', startMatch);
      }
    }

    // Input: Dual-player simultaneous keyboard handling (code + key case-insensitive)
    ctx.onKey((e) => {
      const code = e.code;
      const key = (e.key || '').toLowerCase();
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code.startsWith('Arrow')) {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (state !== 'playing') {
        if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
          startMatch();
        }
        return;
      }

      if (code === 'KeyS' || code === 'Space' || key === 's' || key === ' ') {
        handleSlap(1);
      } else if (code === 'KeyK' || code === 'Enter' || code === 'NumpadEnter' || key === 'k' || key === 'enter') {
        handleSlap(2);
      }
    }, 'keydown');

    // Also allow tapping left/right halves for touch/mouse play
    const onPointerDown = (e) => {
      if (state !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      handleSlap(x < rect.width * 0.5 ? 1 : 2);
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    function drawRoundRect(x, y, w, h, r) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
    }

    function drawCard(x, y, w, h, rot, card, scaleX = 1, glow = false) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.scale(scaleX, 1);

      // Drop shadow
      g.fillStyle = 'rgba(0, 0, 0, 0.38)';
      drawRoundRect(-w * 0.5 + 4, -h * 0.5 + 7, w, h, 11);
      g.fill();

      // Special aura for ♥7 or Jack
      if (glow) {
        g.save();
        g.shadowColor = card.rank === '7' && card.suit.name === 'heart' ? '#fb7185' : '#f59e0b';
        g.shadowBlur = 18;
        g.strokeStyle = card.rank === '7' && card.suit.name === 'heart' ? '#fb7185' : '#fbbf24';
        g.lineWidth = 3;
        drawRoundRect(-w * 0.5 - 1, -h * 0.5 - 1, w + 2, h + 2, 12);
        g.stroke();
        g.restore();
      }

      // Ivory parchment card body
      const cardGrad = g.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
      cardGrad.addColorStop(0, '#fffbeb');
      cardGrad.addColorStop(1, '#fef3c7');
      g.fillStyle = cardGrad;
      drawRoundRect(-w * 0.5, -h * 0.5, w, h, 11);
      g.fill();

      // Ornate vintage inner frame
      g.strokeStyle = 'rgba(180, 130, 55, 0.42)';
      g.lineWidth = 1.4;
      drawRoundRect(-w * 0.5 + 7, -h * 0.5 + 7, w - 14, h - 14, 7);
      g.stroke();

      const ink = card.suit.red ? '#dc2626' : '#1e293b';
      g.fillStyle = ink;
      g.textAlign = 'center';
      g.textBaseline = 'middle';

      // Top-left & bottom-right indices
      g.font = `900 ${Math.round(w * 0.21)}px ${FONT_SERIF}`;
      g.fillText(card.rank, -w * 0.34, -h * 0.35);
      g.font = `${Math.round(w * 0.19)}px ${FONT_SERIF}`;
      g.fillText(card.suit.sym, -w * 0.34, -h * 0.2);

      g.save();
      g.rotate(Math.PI);
      g.font = `900 ${Math.round(w * 0.21)}px ${FONT_SERIF}`;
      g.fillText(card.rank, -w * 0.34, -h * 0.35);
      g.font = `${Math.round(w * 0.19)}px ${FONT_SERIF}`;
      g.fillText(card.suit.sym, -w * 0.34, -h * 0.2);
      g.restore();

      // Center artwork
      if (card.rank === 'J') {
        // French Valet (Jack) golden crown medallion
        g.fillStyle = 'rgba(245, 158, 11, 0.18)';
        g.beginPath();
        g.arc(0, 0, w * 0.29, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#d97706';
        g.lineWidth = 2;
        g.stroke();

        // Crown silhouette
        g.fillStyle = '#d97706';
        g.beginPath();
        g.moveTo(-20, -14);
        g.lineTo(-16, -30);
        g.lineTo(-6, -20);
        g.lineTo(0, -34);
        g.lineTo(6, -20);
        g.lineTo(16, -30);
        g.lineTo(20, -14);
        g.closePath();
        g.fill();

        g.fillStyle = ink;
        g.font = `900 ${Math.round(w * 0.36)}px ${FONT_SERIF}`;
        g.fillText('J', 0, 12);
        g.font = `${Math.round(w * 0.2)}px ${FONT_SERIF}`;
        g.fillText(card.suit.sym, 0, 36);
      } else if (card.rank === '7' && card.suit.name === 'heart') {
        // Special Golden-Crimson Sept de Cœur
        g.fillStyle = 'rgba(220, 38, 38, 0.13)';
        g.beginPath();
        g.arc(0, 0, w * 0.31, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#f59e0b';
        g.lineWidth = 2.2;
        g.stroke();
        g.fillStyle = '#dc2626';
        g.font = `900 ${Math.round(w * 0.42)}px ${FONT_SERIF}`;
        g.fillText('♥', 0, -4);
        g.fillStyle = '#fef3c7';
        g.font = `900 ${Math.round(w * 0.22)}px ${FONT_SANS}`;
        g.fillText('7', 0, -4);
        g.fillStyle = '#b45309';
        g.font = `800 11px ${FONT_SANS}`;
        g.fillText('BONUS +2', 0, 34);
      } else {
        g.fillStyle = ink;
        g.font = `${Math.round(w * 0.48)}px ${FONT_SERIF}`;
        g.fillText(card.suit.sym, 0, 4);
      }

      g.restore();
    }

    function drawSlapHand(player, hand) {
      if (!hand.active) return;
      const p = hand.t; // 0..1
      const cx = W * 0.5;
      const cy = H * 0.52;
      const startX = player === 1 ? -40 : W + 40;
      const side = player === 1 ? 1 : -1;
      // Fast strike in (0..0.28), hold briefly (0.28..0.6), retract (0.6..1)
      let ease;
      if (p < 0.25) ease = Math.sin((p / 0.25) * (Math.PI * 0.5));
      else if (p < 0.62) ease = 1;
      else ease = 1 - (p - 0.62) / 0.38;

      const x = lerp(startX, cx - side * 12, clamp(ease, 0, 1));
      const y = cy + (1 - ease) * 35;
      const col = player === 1 ? P1_COLOR : P2_COLOR;
      const dark = player === 1 ? P1_DARK : P2_DARK;

      g.save();
      g.translate(x, y);
      g.scale(side, 1);

      // Forearm cuff (French velvet sleeve + gold button)
      g.fillStyle = dark;
      drawRoundRect(-170, -24, 125, 48, 12);
      g.fill();
      g.strokeStyle = '#f59e0b';
      g.lineWidth = 2.5;
      g.stroke();

      // White cuff & gold cufflink
      g.fillStyle = '#fef3c7';
      drawRoundRect(-55, -22, 18, 44, 4);
      g.fill();
      g.fillStyle = '#f59e0b';
      g.beginPath();
      g.arc(-46, 0, 4.5, 0, Math.PI * 2);
      g.fill();

      // Gloved palm & fingers
      g.fillStyle = '#fffbeb';
      g.strokeStyle = col;
      g.lineWidth = 3;
      drawRoundRect(-38, -26, 48, 52, 16);
      g.fill();
      g.stroke();
      for (let i = -1.5; i <= 1.5; i++) {
        drawRoundRect(4, i * 12 - 5, 28 - Math.abs(i) * 3, 10, 5);
        g.fill();
        g.stroke();
      }
      // Thumb
      drawRoundRect(-12, -38, 18, 14, 6);
      g.fill();
      g.stroke();

      g.restore();
    }

    function drawTableDecor() {
      ctx.styles.drawFelt(g, W, H, '#176243', '#0b3423');

      // Warm overhead table lamp spotlight
      const lamp = g.createRadialGradient(W * 0.5, H * 0.5, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.62);
      lamp.addColorStop(0, 'rgba(254, 243, 199, 0.12)');
      lamp.addColorStop(0.55, 'rgba(19, 78, 53, 0.04)');
      lamp.addColorStop(1, 'rgba(4, 20, 13, 0.52)');
      g.fillStyle = lamp;
      g.fillRect(0, 0, W, H);

      // Ornate gold double-rule French casino border
      const pad = 16;
      g.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      g.lineWidth = 2;
      drawRoundRect(pad, pad, W - pad * 2, H - pad * 2, 16);
      g.stroke();

      g.strokeStyle = 'rgba(254, 243, 199, 0.22)';
      g.lineWidth = 1;
      drawRoundRect(pad + 6, pad + 6, W - (pad + 6) * 2, H - (pad + 6) * 2, 12);
      g.stroke();

      // Center embossed oval brass ring for the slap zone
      const cx = W * 0.5;
      const cy = H * 0.52;
      const ringR = Math.min(W, H) * 0.27;
      g.save();
      g.strokeStyle = 'rgba(245, 158, 11, 0.34)';
      g.lineWidth = 2;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.arc(cx, cy, ringR, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = 'rgba(254, 243, 199, 0.14)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(cx, cy, ringR - 10, 0, Math.PI * 2);
      g.stroke();
      g.restore();

      // Subtle card suit watermarks in corners
      g.fillStyle = 'rgba(245, 158, 11, 0.12)';
      g.font = `30px ${FONT_SERIF}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♠', pad + 26, pad + 28);
      g.fillText('♥', W - pad - 26, pad + 28);
      g.fillText('♦', pad + 26, H - pad - 26);
      g.fillText('♣', W - pad - 26, H - pad - 26);
    }

    function drawHUD() {
      // Top rule chips pill
      const ruleW = Math.min(390, W * 0.56);
      const ruleX = (W - ruleW) * 0.5;
      g.fillStyle = 'rgba(8, 32, 22, 0.78)';
      g.strokeStyle = 'rgba(245, 158, 11, 0.5)';
      g.lineWidth = 1.4;
      drawRoundRect(ruleX, 24, ruleW, 34, 17);
      g.fill();
      g.stroke();

      g.fillStyle = '#fef3c7';
      g.font = `700 12.5px ${FONT_SANS}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`拍桌触发：  J (杰克)   ·   同点对子   ·   ♥7 (+2赏金)   ｜   先达 ${TARGET_SCORE} 分胜`, W * 0.5, 41);

      // Player Score Panels (Left P1, Right P2)
      const panelW = clamp(W * 0.21, 130, 196);
      const panelH = 128;
      const py = H * 0.52 - panelH * 0.5;

      const drawPlayerPanel = (player, x, score, color, keysLabel, lockout, fastest) => {
        g.save();
        g.fillStyle = lockout > 0 ? 'rgba(127, 29, 29, 0.86)' : 'rgba(8, 34, 23, 0.84)';
        g.strokeStyle = lockout > 0 ? '#ef4444' : color;
        g.lineWidth = 2.2;
        drawRoundRect(x, py, panelW, panelH, 12);
        g.fill();
        g.stroke();

        // Progress bar along top of panel
        const prog = clamp(score / TARGET_SCORE, 0, 1);
        g.fillStyle = 'rgba(255,255,255,0.1)';
        drawRoundRect(x + 12, py + 10, panelW - 24, 6, 3);
        g.fill();
        if (prog > 0) {
          g.fillStyle = color;
          drawRoundRect(x + 12, py + 10, (panelW - 24) * prog, 6, 3);
          g.fill();
        }

        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = color;
        g.font = `800 13px ${FONT_SANS}`;
        g.fillText(`PLAYER ${player}`, x + panelW * 0.5, py + 30);

        g.fillStyle = '#fef3c7';
        g.font = `900 42px ${FONT_SERIF}`;
        g.fillText(`${score}`, x + panelW * 0.5, py + 66);

        // Keycap badge
        g.fillStyle = lockout > 0 ? '#fca5a5' : 'rgba(254, 243, 199, 0.9)';
        g.font = `700 12px ${FONT_SANS}`;
        g.fillText(lockout > 0 ? '误拍冻结中!' : keysLabel, x + panelW * 0.5, py + 103);

        if (Number.isFinite(fastest)) {
          g.fillStyle = 'rgba(254, 243, 199, 0.58)';
          g.font = `600 11px ${FONT_SANS}`;
          g.fillText(`最快 ${fastest}ms`, x + panelW * 0.5, py + panelH + 16);
        }
        g.restore();
      };

      drawPlayerPanel(1, 30, p1Score, P1_COLOR, '按 [S] 或 [空格] 拍桌', p1Lockout, p1Fastest);
      drawPlayerPanel(2, W - 30 - panelW, p2Score, P2_COLOR, '按 [K] 或 [回车] 拍桌', p2Lockout, p2Fastest);

      // Pot indicator beneath card pile
      const potVal = pile.length > 0 ? clamp(pile.length, 2, 6) + (pile[pile.length - 1].bonus || 0) : 0;
      const cx = W * 0.5;
      const potY = H * 0.84;
      g.fillStyle = 'rgba(8, 32, 22, 0.82)';
      g.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      g.lineWidth = 1.4;
      drawRoundRect(cx - 110, potY - 18, 220, 36, 18);
      g.fill();
      g.stroke();

      g.fillStyle = '#fbbf24';
      g.font = `800 14px ${FONT_SANS}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(pile.length > 0 ? `桌面彩池：${pile.length} 张牌 (抢收 +${potVal}分)` : '等待发牌中...', cx, potY);

      // Previous card mini reminder (helps players clearly verify Pairs!)
      if (pile.length >= 2) {
        const prev = pile[pile.length - 2];
        const rx = cx;
        const ry = H * 0.16;
        g.fillStyle = 'rgba(8, 32, 22, 0.72)';
        drawRoundRect(rx - 68, ry - 14, 136, 28, 14);
        g.fill();
        g.fillStyle = 'rgba(254, 243, 199, 0.75)';
        g.font = `600 12px ${FONT_SANS}`;
        g.fillText(`上一张：${prev.suit.sym}${prev.rank}`, rx, ry);
      }

      // Live feedback toast
      if (lastFeedback.timer > 0) {
        const alpha = clamp(lastFeedback.timer * 2.2, 0, 1);
        g.save();
        g.globalAlpha = alpha;
        g.textAlign = 'center';
        g.fillStyle = lastFeedback.color;
        g.font = `900 22px ${FONT_SANS}`;
        g.fillText(lastFeedback.text, cx, H * 0.25);
        g.fillStyle = '#fef3c7';
        g.font = `600 13px ${FONT_SANS}`;
        g.fillText(lastFeedback.sub, cx, H * 0.25 + 24);
        g.restore();
      }
    }

    ctx.raf((dt) => {
      if (hitStop > 0) {
        hitStop -= dt;
      } else {
        if (inputGrace > 0) inputGrace -= dt;
        if (p1Lockout > 0) p1Lockout = Math.max(0, p1Lockout - dt);
        if (p2Lockout > 0) p2Lockout = Math.max(0, p2Lockout - dt);
        if (shake > 0) shake = Math.max(0, shake - dt * 36);
        if (bannerFlash > 0) bannerFlash = Math.max(0, bannerFlash - dt * 1.6);
        if (lastFeedback.timer > 0) lastFeedback.timer = Math.max(0, lastFeedback.timer - dt);

        if (p1Hand.active) {
          p1Hand.t += dt * 2.8;
          if (p1Hand.t >= 1) p1Hand.active = false;
        }
        if (p2Hand.active) {
          p2Hand.t += dt * 2.8;
          if (p2Hand.t >= 1) p2Hand.active = false;
        }

        if (state === 'playing') {
          if (roundPause > 0) {
            roundPause -= dt;
            if (roundPause <= 0) drawNextCard();
          } else {
            flipTimer -= dt;
            if (flipTimer <= 0) {
              drawNextCard();
            }
          }
        }

        // Animate cards in pile
        for (const c of pile) {
          if (c.flipAnim < 1) c.flipAnim = Math.min(1, c.flipAnim + dt * 8.5);
        }

        // Animate flying cards
        for (let i = flyingCards.length - 1; i >= 0; i--) {
          const fc = flyingCards[i];
          fc.t += dt / fc.dur;
          if (fc.t >= 1) {
            flyingCards.splice(i, 1);
          } else if (fc.t > 0) {
            const e = 1 - Math.pow(1 - fc.t, 3);
            fc.x = lerp(fc.sx, fc.tx, e);
            fc.y = lerp(fc.sy, fc.ty, e) - Math.sin(fc.t * Math.PI) * 55;
          }
        }

        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life -= dt;
          if (p.life <= 0) { particles.splice(i, 1); continue; }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 420 * dt;
          p.rot += p.vrot * dt;
        }

        // Ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.life -= dt;
          if (r.life <= 0) { ripples.splice(i, 1); continue; }
          r.r = lerp(r.maxR, 20, r.life / r.maxLife);
        }

        // Floating texts
        for (let i = floatTexts.length - 1; i >= 0; i--) {
          const ft = floatTexts[i];
          ft.life -= dt;
          if (ft.life <= 0) { floatTexts.splice(i, 1); continue; }
          ft.y += ft.vy * dt;
          ft.vy *= 0.94;
        }
      }

      // Render
      g.save();
      if (shake > 0) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawTableDecor();

      // Flash tint on slap
      if (bannerFlash > 0) {
        g.fillStyle = bannerColor;
        g.globalAlpha = bannerFlash * 0.16;
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 1;
      }

      // Draw card pile in center
      const cx = W * 0.5;
      const cy = H * 0.52;
      const cardW = clamp(Math.min(W, H) * 0.22, 92, 134);
      const cardH = cardW * 1.4;

      // Subtle countdown progress arc around the slap ring
      if (state === 'playing' && roundPause <= 0 && pile.length > 0) {
        const ringR = Math.min(W, H) * 0.27;
        const frac = clamp(flipTimer / flipInterval, 0, 1);
        g.strokeStyle = 'rgba(254, 243, 199, 0.35)';
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(cx, cy, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
        g.stroke();
      }

      // Draw fanned stack (show previous card slightly offset left so pairs are visually obvious)
      const visibleCount = Math.min(pile.length, 5);
      const startIdx = pile.length - visibleCount;
      for (let i = startIdx; i < pile.length; i++) {
        const c = pile[i];
        const isTop = i === pile.length - 1;
        const isPrev = i === pile.length - 2;
        const offsetX = isPrev ? -cardW * 0.22 : c.ox;
        const offsetY = isPrev ? -6 : c.oy - (i - startIdx) * 1.5;
        const scX = isTop ? Math.max(0.08, Math.sin(c.flipAnim * Math.PI * 0.5)) : 1;
        const showGlow = isTop && (c.rank === 'J' || (c.rank === '7' && c.suit.name === 'heart'));
        drawCard(cx + offsetX, cy + offsetY, cardW, cardH, isPrev ? -0.14 : c.rot, c, scX, showGlow);
      }

      // Flying captured cards
      for (const fc of flyingCards) {
        if (fc.t <= 0) continue;
        drawCard(fc.x, fc.y, cardW * 0.85, cardH * 0.85, fc.rot + fc.t * 1.6, fc, 1, false);
      }

      // Shockwave ripples
      for (const r of ripples) {
        g.save();
        g.globalAlpha = r.life / r.maxLife;
        g.strokeStyle = r.color;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Slapping hands
      drawSlapHand(1, p1Hand);
      drawSlapHand(2, p2Hand);

      // Gold chips / confetti particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        if (p.chip) {
          g.beginPath();
          g.arc(0, 0, p.size, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#fef3c7';
          g.lineWidth = 1;
          g.stroke();
        } else {
          g.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        }
        g.restore();
      }

      // Floating score popups
      for (const ft of floatTexts) {
        g.save();
        g.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        g.textAlign = 'center';
        g.font = `900 ${ft.size}px ${FONT_SANS}`;
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillText(ft.text, ft.x + 2, ft.y + 2);
        g.fillStyle = ft.color;
        g.fillText(ft.text, ft.x, ft.y);
        g.restore();
      }

      drawHUD();
      g.restore();
    });

    syncHud();
    showOverlay('ready');

    return {
      destroy() {},
      restart() {
        startMatch();
      },
    };
  },
};
