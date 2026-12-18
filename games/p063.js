// p063 - 双人皇家闪电出牌 (2P Speed Card Frenzy)
// Visual Style: 复古红黑皇家扑克桌 (古典与桌游) | Palette: ['#14532d', '#dc2626', '#facc15']

export default {
  id: 'p063',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      feltCenter: '#186437',
      feltEdge: '#0b2f1a',
      feltDeep: '#071f11',
      railDark: '#2c1509',
      railMid: '#5c2d14',
      railHi: '#8a4a24',
      gold: '#facc15',
      goldDeep: '#ca8a04',
      goldSoft: 'rgba(250, 204, 21, 0.25)',
      crimson: '#dc2626',
      crimsonDark: '#991b1b',
      obsidian: '#18181b',
      ivory: '#fffdf7',
      ivoryShade: '#ede5d5',
      p1: '#ef4444',
      p1Dark: '#7f1d1d',
      p2: '#facc15',
      p2Ink: '#1e293b',
    };

    const SUITS = [
      { id: 'spade', sym: '♠', color: '#18181b' },
      { id: 'heart', sym: '♥', color: '#dc2626' },
      { id: 'diamond', sym: '♦', color: '#dc2626' },
      { id: 'club', sym: '♣', color: '#18181b' },
    ];
    const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const P1_KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF'];
    const P2_KEYS = ['KeyJ', 'KeyK', 'KeyL', 'KeyO'];
    const P1_LABELS = ['A', 'S', 'D', 'F'];
    const P2_LABELS = ['J', 'K', 'L', 'O'];

    let sessionWins = [0, 0];
    let state = null;
    let layout = null;
    let hoveredSlot = null;
    let hoverRematch = false;
    let hoverFlip = false;

    function buildDeck() {
      const deck = [];
      let uid = 1;
      for (const suit of SUITS) {
        for (let rank = 1; rank <= 13; rank++) {
          deck.push({ id: uid++, rank, suit });
        }
      }
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      return deck;
    }

    function canPlayOn(card, topCard) {
      if (!card || !topCard) return false;
      const diff = Math.abs(card.rank - topCard.rank);
      return diff === 1 || diff === 12;
    }

    function computeLayout() {
      const topBarH = clamp(H * 0.115, 50, 66);
      const rail = clamp(Math.min(W, H) * 0.022, 10, 18);
      const innerW = W - rail * 2;
      const innerH = H - rail * 2 - topBarH;
      const innerTop = rail + topBarH;

      // Hand card sizing: 4 cards on left (P1) + 4 cards on right (P2)
      const sideGap = clamp(innerW * 0.045, 22, 52);
      const halfW = (innerW - sideGap) * 0.5;
      const cardGap = clamp(halfW * 0.026, 6, 14);
      const maxCardWByWidth = (halfW - cardGap * 5) / 4;
      const maxCardWByHeight = innerH * 0.255;
      const cardW = clamp(Math.min(maxCardWByWidth, maxCardWByHeight), 52, 104);
      const cardH = Math.round(cardW * 1.42);

      // Center pile cards slightly larger for dramatic focus
      const centerW = Math.round(cardW * 1.12);
      const centerH = Math.round(cardH * 1.12);
      const reserveW = Math.round(cardW * 0.84);
      const reserveH = Math.round(cardH * 0.84);

      const centerY = innerTop + innerH * 0.30;
      const centerGap = clamp(centerW * 0.28, 18, 42);
      const cx = W * 0.5;

      const piles = [
        { x: cx - centerGap * 0.5 - centerW, y: centerY - centerH * 0.5, w: centerW, h: centerH },
        { x: cx + centerGap * 0.5, y: centerY - centerH * 0.5, w: centerW, h: centerH },
      ];

      const resOffset = clamp(centerW * 0.42, 22, 46);
      const reserves = [
        { x: piles[0].x - resOffset - reserveW, y: centerY - reserveH * 0.5, w: reserveW, h: reserveH },
        { x: piles[1].x + centerW + resOffset, y: centerY - reserveH * 0.5, w: reserveW, h: reserveH },
      ];

      const deckW = Math.round(cardW * 0.78);
      const deckH = Math.round(cardH * 0.78);
      const decks = [
        { x: rail + clamp(innerW * 0.035, 14, 34), y: centerY - deckH * 0.5, w: deckW, h: deckH },
        { x: W - rail - clamp(innerW * 0.035, 14, 34) - deckW, y: centerY - deckH * 0.5, w: deckW, h: deckH },
      ];

      // Hand row near lower arena, leaving clean margin for keycap pills & touch pads
      const handY = innerTop + innerH * 0.73 - cardH * 0.5;
      const rowW = cardW * 4 + cardGap * 3;
      const p1StartX = rail + (halfW - rowW) * 0.5;
      const p2StartX = W * 0.5 + sideGap * 0.5 + (halfW - rowW) * 0.5;

      const hands = [[], []];
      for (let i = 0; i < 4; i++) {
        hands[0].push({ x: p1StartX + i * (cardW + cardGap), y: handY, w: cardW, h: cardH });
        hands[1].push({ x: p2StartX + i * (cardW + cardGap), y: handY, w: cardW, h: cardH });
      }

      const flipBtn = {
        x: cx - 86,
        y: centerY + centerH * 0.5 + 14,
        w: 172,
        h: 34,
      };
      const rematchBtn = {
        x: cx - 108,
        y: H * 0.67,
        w: 216,
        h: 50,
      };

      layout = {
        topBarH, rail, innerTop, innerW, innerH,
        cardW, cardH, centerW, centerH, centerY,
        piles, reserves, decks, hands, flipBtn, rematchBtn,
      };
    }

    function initGame() {
      const deck = buildDeck();
      const p1Cards = deck.slice(0, 20);
      const p2Cards = deck.slice(20, 40);
      const centerSeed = deck.slice(40, 42);
      const resLeft = deck.slice(42, 47);
      const resRight = deck.slice(47, 52);

      state = {
        phase: 'intro', // intro | playing | gameover
        introTimer: 1.35,
        elapsed: 0,
        winner: -1,
        players: [
          {
            name: 'P1 红心王牌',
            hand: p1Cards.slice(0, 4),
            draw: p1Cards.slice(4),
            played: 0,
            combo: 0,
            maxCombo: 0,
            lastPlayTime: -10,
            lockTimer: 0,
            shakeTimers: [0, 0, 0, 0],
            flashTimer: 0,
          },
          {
            name: 'P2 黄金黑桃',
            hand: p2Cards.slice(0, 4),
            draw: p2Cards.slice(4),
            played: 0,
            combo: 0,
            maxCombo: 0,
            lastPlayTime: -10,
            lockTimer: 0,
            shakeTimers: [0, 0, 0, 0],
            flashTimer: 0,
          },
        ],
        piles: [[centerSeed[0]], [centerSeed[1]]],
        pileLastOwner: [-1, -1],
        pileLastTime: [-10, -10],
        pilePop: [0, 0],
        reserves: [resLeft, resRight],
        stalemateTimer: 0,
        idleHintTimer: 0,
        stalemateFlipping: false,
        flyingCards: [],
        particles: [],
        popups: [],
        shake: 0,
        bannerText: '皇家闪电发牌！',
        bannerTimer: 1.3,
      };

      ctx.reportState('playing');
      updateHud();
      ctx.audio.sfx('click', 'paper');
    }

    function remainingCount(pIdx) {
      const p = state.players[pIdx];
      let handCount = 0;
      for (const card of p.hand) if (card) handCount++;
      return handCount + p.draw.length;
    }

    function updateHud() {
      const r1 = remainingCount(0);
      const r2 = remainingCount(1);
      ctx.setHudInfo(`P1剩${r1}张 · P2剩${r2}张 ｜ 比分 ${sessionWins[0]}:${sessionWins[1]}`);
    }

    function spawnParticles(x, y, color, count = 16, speed = 220) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0.4 + Math.random() * 0.45,
          maxLife: 0.85,
          size: 3 + Math.random() * 5,
          color,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 12,
          shape: Math.random() < 0.4 ? 'diamond' : 'rect',
        });
      }
    }

    function spawnPopup(x, y, text, color = PAL.gold, scale = 1) {
      state.popups.push({
        x, y, vy: -58, text, color, scale,
        life: 0.95, maxLife: 0.95,
      });
    }

    function hasAnyMoveForPlayer(pIdx) {
      const p = state.players[pIdx];
      const top0 = state.piles[0][state.piles[0].length - 1];
      const top1 = state.piles[1][state.piles[1].length - 1];
      for (const card of p.hand) {
        if (card && (canPlayOn(card, top0) || canPlayOn(card, top1))) return true;
      }
      return false;
    }

    function hasAnyLegalMove() {
      return hasAnyMoveForPlayer(0) || hasAnyMoveForPlayer(1);
    }

    function triggerStalemateFlip(manual = false) {
      if (state.phase !== 'playing') return;
      if (manual && hasAnyLegalMove()) return;

      // Replenish reserves from center pile bottoms if empty
      for (let i = 0; i < 2; i++) {
        if (state.reserves[i].length === 0) {
          const allUnder = [];
          for (let j = 0; j < 2; j++) {
            while (state.piles[j].length > 1) {
              allUnder.push(state.piles[j].shift());
            }
          }
          for (let k = allUnder.length - 1; k > 0; k--) {
            const m = Math.floor(Math.random() * (k + 1));
            [allUnder[k], allUnder[m]] = [allUnder[m], allUnder[k]];
          }
          const half = Math.ceil(allUnder.length / 2);
          state.reserves[0].push(...allUnder.slice(0, half));
          state.reserves[1].push(...allUnder.slice(half));
          break;
        }
      }

      let flipped = false;
      for (let i = 0; i < 2; i++) {
        const nextCard = state.reserves[i].pop();
        if (nextCard) {
          flipped = true;
          const from = layout.reserves[i];
          const to = layout.piles[i];
          state.piles[i].push(nextCard);
          state.pilePop[i] = 1;
          state.pileLastOwner[i] = -1;
          state.flyingCards.push({
            card: nextCard,
            fromX: from.x, fromY: from.y, fromW: from.w, fromH: from.h,
            toX: to.x, toY: to.y, toW: to.w, toH: to.h,
            t: 0, dur: 0.24, spin: i === 0 ? -0.25 : 0.25, glow: PAL.gold,
          });
          spawnParticles(to.x + to.w * 0.5, to.y + to.h * 0.5, PAL.gold, 14, 180);
        }
      }

      if (flipped) {
        state.stalemateTimer = 0;
        state.idleHintTimer = 0;
        state.shake = Math.max(state.shake, 5);
        state.bannerText = '⚡ 僵局翻牌！继续冲锋！';
        state.bannerTimer = 1.0;
        ctx.audio.sfx('click', 'paper');
        ctx.audio.playTone(523.25, 0.12, 'triangle', 0.28, 783.99);
      }
    }

    function chooseTargetPile(pIdx, slotIdx, card) {
      const top0 = state.piles[0][state.piles[0].length - 1];
      const top1 = state.piles[1][state.piles[1].length - 1];
      const ok0 = canPlayOn(card, top0);
      const ok1 = canPlayOn(card, top1);
      if (ok0 && !ok1) return 0;
      if (ok1 && !ok0) return 1;
      if (!ok0 && !ok1) return -1;

      // Both piles match! Smart heuristic: keep a pile that matches another hand card open
      const hand = state.players[pIdx].hand;
      let keep0 = 0;
      let keep1 = 0;
      for (let i = 0; i < 4; i++) {
        if (i === slotIdx || !hand[i]) continue;
        if (canPlayOn(hand[i], top0)) keep0++;
        if (canPlayOn(hand[i], top1)) keep1++;
      }
      if (keep0 !== keep1) return keep0 < keep1 ? 0 : 1;
      return pIdx; // Prefer own side pile on tie
    }

    function tryPlayCard(pIdx, slotIdx) {
      if (!state) return;
      if (state.phase === 'gameover') return;
      if (state.phase === 'intro') {
        // Allow quick-start skip after 0.35s
        if (state.introTimer < 1.0) {
          state.introTimer = 0;
          state.phase = 'playing';
          state.bannerText = '⚡ 开战！抢先出空手牌！';
          state.bannerTimer = 0.85;
          ctx.audio.sfx('bell');
        }
        return;
      }

      const p = state.players[pIdx];
      if (p.lockTimer > 0) return;

      const card = p.hand[slotIdx];
      if (!card) return;

      const targetPile = chooseTargetPile(pIdx, slotIdx, card);
      const slotRect = layout.hands[pIdx][slotIdx];

      if (targetPile === -1) {
        // Invalid slam feedback
        p.shakeTimers[slotIdx] = 0.32;
        p.lockTimer = 0.28;
        p.combo = 0;
        ctx.audio.playTone(170, 0.11, 'sawtooth', 0.22, 115);
        spawnPopup(
          slotRect.x + slotRect.w * 0.5,
          slotRect.y - 6,
          '点数不符!',
          '#fca5a5',
          0.9
        );
        return;
      }

      // Valid slam!
      const pileRect = layout.piles[targetPile];
      const prevOwner = state.pileLastOwner[targetPile];
      const wasSteal = prevOwner !== -1 && prevOwner !== pIdx && (state.elapsed - state.pileLastTime[targetPile]) < 0.75;

      state.piles[targetPile].push(card);
      state.pileLastOwner[targetPile] = pIdx;
      state.pileLastTime[targetPile] = state.elapsed;
      state.pilePop[targetPile] = 1;
      p.hand[slotIdx] = null;
      p.played++;
      state.stalemateTimer = 0;
      state.idleHintTimer = 0;

      if (state.elapsed - p.lastPlayTime <= 1.55) {
        p.combo++;
      } else {
        p.combo = 1;
      }
      p.maxCombo = Math.max(p.maxCombo, p.combo);
      p.lastPlayTime = state.elapsed;
      p.flashTimer = 0.28;

      const trailColor = pIdx === 0 ? '#f87171' : PAL.gold;
      state.flyingCards.push({
        card,
        fromX: slotRect.x, fromY: slotRect.y, fromW: slotRect.w, fromH: slotRect.h,
        toX: pileRect.x, toY: pileRect.y, toW: pileRect.w, toH: pileRect.h,
        t: 0, dur: 0.17, spin: pIdx === 0 ? 0.18 : -0.18, glow: trailColor,
      });

      // Auto-refill from draw pile with crisp deal animation
      if (p.draw.length > 0) {
        const drawn = p.draw.pop();
        p.hand[slotIdx] = drawn;
        const deckRect = layout.decks[pIdx];
        state.flyingCards.push({
          card: drawn,
          fromX: deckRect.x, fromY: deckRect.y, fromW: deckRect.w, fromH: deckRect.h,
          toX: slotRect.x, toY: slotRect.y, toW: slotRect.w, toH: slotRect.h,
          t: 0, dur: 0.16, spin: pIdx === 0 ? -0.14 : 0.14, glow: null, isRefill: true,
        });
      }

      // Juicy SFX & Particles
      const scaleNotes = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const note = scaleNotes[Math.min(scaleNotes.length - 1, p.combo - 1)];
      ctx.audio.playNoise(0.045, 0.22, 1400, 5500);
      ctx.audio.playTone(note, 0.11, 'triangle', 0.28, note * 1.12);

      const impactX = pileRect.x + pileRect.w * 0.5;
      const impactY = pileRect.y + pileRect.h * 0.5;
      spawnParticles(impactX, impactY, trailColor, p.combo >= 3 ? 24 : 14, p.combo >= 3 ? 280 : 190);
      state.shake = Math.min(12, 3.5 + p.combo * 1.2);

      if (wasSteal) {
        spawnPopup(impactX, pileRect.y - 12, '⚡ 截胡抢牌!', '#fde047', 1.15);
      } else if (p.combo >= 3) {
        spawnPopup(impactX, pileRect.y - 12, `🔥 ${p.combo}连闪电!`, trailColor, 1.05 + Math.min(0.3, p.combo * 0.04));
      } else {
        spawnPopup(
          slotRect.x + slotRect.w * 0.5,
          slotRect.y - 8,
          `${card.suit.sym}${RANKS[card.rank]}!`,
          trailColor,
          0.95
        );
      }

      // Check victory
      if (remainingCount(pIdx) === 0) {
        state.phase = 'gameover';
        state.winner = pIdx;
        sessionWins[pIdx]++;
        state.shake = 14;
        ctx.audio.sfx('win');
        ctx.reportScore(Math.max(100, Math.round(2000 - state.elapsed * 20 + p.maxCombo * 60)));
        ctx.reportState('won');
        for (let k = 0; k < 4; k++) {
          spawnParticles(
            W * (0.2 + k * 0.2),
            H * 0.35,
            k % 2 === 0 ? PAL.gold : '#ef4444',
            26,
            340
          );
        }
      }

      updateHud();
    }

    // Input: Keyboard via ctx.onKey (p063 uses raw KeyA/S/D/F and KeyJ/K/L/O)
    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (state.phase === 'gameover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') {
          initGame();
        }
        return;
      }

      const p1Idx = P1_KEYS.indexOf(e.code);
      if (p1Idx !== -1) {
        tryPlayCard(0, p1Idx);
        return;
      }
      const p2Idx = P2_KEYS.indexOf(e.code);
      if (p2Idx !== -1) {
        tryPlayCard(1, p2Idx);
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (state.phase === 'intro') {
          state.introTimer = 0;
          state.phase = 'playing';
          ctx.audio.sfx('bell');
        } else if (!hasAnyLegalMove()) {
          triggerStalemateFlip(true);
        }
      }
    }, 'keydown');

    // Direct Pointer / Multi-Touch on Canvas (iPad simultaneous 2-player tapping + Desktop click!)
    function getCanvasPoint(e) {
      const rect = view.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    }

    function hitRect(pt, r, pad = 6) {
      return pt.x >= r.x - pad && pt.x <= r.x + r.w + pad && pt.y >= r.y - pad && pt.y <= r.y + r.h + pad;
    }

    const onPointerDown = (e) => {
      e.preventDefault();
      const pt = getCanvasPoint(e);

      if (state.phase === 'gameover') {
        if (hitRect(pt, layout.rematchBtn, 10)) {
          initGame();
        }
        return;
      }

      if (state.phase === 'intro') {
        state.introTimer = 0;
        state.phase = 'playing';
        ctx.audio.sfx('bell');
        return;
      }

      // Check all 8 hand cards
      for (let pIdx = 0; pIdx < 2; pIdx++) {
        if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && pIdx !== 0) || (e.__arcadeSide === 'P2' && pIdx !== 1))) {
          continue;
        }
        for (let s = 0; s < 4; s++) {
          if (hitRect(pt, layout.hands[pIdx][s], 8)) {
            tryPlayCard(pIdx, s);
            return;
          }
        }
      }

      // Tap reserve piles or stalemate flip button when deadlocked
      if (
        hitRect(pt, layout.reserves[0], 8) ||
        hitRect(pt, layout.reserves[1], 8) ||
        hitRect(pt, layout.flipBtn, 8)
      ) {
        if (!hasAnyLegalMove()) {
          triggerStalemateFlip(true);
        }
      }
    };

    const onPointerMove = (e) => {
      const pt = getCanvasPoint(e);
      hoveredSlot = null;
      hoverRematch = state.phase === 'gameover' && hitRect(pt, layout.rematchBtn, 6);
      hoverFlip = state.phase === 'playing' && !hasAnyLegalMove() && (
        hitRect(pt, layout.flipBtn, 6) ||
        hitRect(pt, layout.reserves[0], 6) ||
        hitRect(pt, layout.reserves[1], 6)
      );
      if (state.phase === 'playing') {
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          for (let s = 0; s < 4; s++) {
            if (hitRect(pt, layout.hands[pIdx][s], 4)) {
              hoveredSlot = { pIdx, s };
              break;
            }
          }
        }
      }
      view.canvas.style.cursor = (hoveredSlot || hoverRematch || hoverFlip) ? 'pointer' : 'default';
    };

    view.canvas.style.touchAction = 'none';
    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      computeLayout();
    });

    // Drawing Helpers
    function roundRectPath(x, y, w, h, r) {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rad, y);
      c.arcTo(x + w, y, x + w, y + h, rad);
      c.arcTo(x + w, y + h, x, y + h, rad);
      c.arcTo(x, y + h, x, y, rad);
      c.arcTo(x, y, x + w, y, rad);
      c.closePath();
    }

    function drawCrown(cx, cy, size, fill = PAL.gold, stroke = null) {
      c.save();
      c.translate(cx, cy);
      c.beginPath();
      c.moveTo(-size * 0.52, size * 0.28);
      c.lineTo(-size * 0.62, -size * 0.24);
      c.lineTo(-size * 0.24, size * 0.02);
      c.lineTo(0, -size * 0.42);
      c.lineTo(size * 0.24, size * 0.02);
      c.lineTo(size * 0.62, -size * 0.24);
      c.lineTo(size * 0.52, size * 0.28);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = 1.4;
        c.stroke();
      }
      c.fillRect(-size * 0.5, size * 0.31, size, size * 0.13);
      c.restore();
    }

    function drawCardBack(x, y, w, h, accent = PAL.crimson, countLabel = null) {
      c.save();
      // Drop shadow
      c.fillStyle = 'rgba(0,0,0,0.38)';
      roundRectPath(x + 3, y + 5, w, h, 8);
      c.fill();

      // Ivory outer rim
      roundRectPath(x, y, w, h, 8);
      c.fillStyle = PAL.ivory;
      c.fill();
      c.strokeStyle = '#d6cab4';
      c.lineWidth = 1.2;
      c.stroke();

      // Inner crimson/obsidian pattern panel
      const pad = Math.max(4, w * 0.08);
      roundRectPath(x + pad, y + pad, w - pad * 2, h - pad * 2, 5);
      c.fillStyle = accent;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.4;
      c.stroke();

      // Royal diamond lattice
      c.save();
      c.clip();
      c.strokeStyle = 'rgba(250, 204, 21, 0.28)';
      c.lineWidth = 1;
      const step = 10;
      for (let d = -h; d < w + h; d += step) {
        c.beginPath();
        c.moveTo(x + d, y);
        c.lineTo(x + d + h, y + h);
        c.moveTo(x + d + h, y);
        c.lineTo(x + d, y + h);
        c.stroke();
      }
      c.restore();

      // Center royal crest
      c.fillStyle = 'rgba(10, 10, 12, 0.55)';
      c.beginPath();
      c.arc(x + w * 0.5, y + h * 0.5, Math.min(w, h) * 0.24, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.3;
      c.stroke();
      drawCrown(x + w * 0.5, y + h * 0.5, Math.min(w, h) * 0.26, PAL.gold);

      if (countLabel !== null) {
        c.fillStyle = 'rgba(15, 23, 42, 0.88)';
        roundRectPath(x + w * 0.5 - 20, y + h - 22, 40, 18, 9);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1;
        c.stroke();
        c.fillStyle = '#fff';
        c.font = '700 11px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(countLabel), x + w * 0.5, y + h - 13);
      }
      c.restore();
    }

    function drawCardFace(card, x, y, w, h, opts = {}) {
      const { glow = null, hintPulse = 0, shakeX = 0, lift = 0, scale = 1, rot = 0 } = opts;
      c.save();
      c.translate(x + w * 0.5 + shakeX, y + h * 0.5 - lift);
      if (rot) c.rotate(rot);
      if (scale !== 1) c.scale(scale, scale);

      const hw = w * 0.5;
      const hh = h * 0.5;

      // Soft shadow
      c.fillStyle = 'rgba(0,0,0,0.42)';
      roundRectPath(-hw + 3, -hh + 6 + lift * 0.4, w, h, 9);
      c.fill();

      // Optional aura glow
      if (glow || hintPulse > 0) {
        c.save();
        c.shadowColor = glow || PAL.gold;
        c.shadowBlur = glow ? 18 : 14 * hintPulse;
        roundRectPath(-hw, -hh, w, h, 9);
        c.fillStyle = PAL.ivory;
        c.fill();
        c.restore();
      }

      // Ivory parchment card body
      const grad = c.createLinearGradient(-hw, -hh, hw, hh);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, PAL.ivoryShade);
      roundRectPath(-hw, -hh, w, h, 9);
      c.fillStyle = grad;
      c.fill();

      c.strokeStyle = hintPulse > 0
        ? `rgba(250, 204, 21, ${0.55 + 0.45 * hintPulse})`
        : (glow || '#cfc2ab');
      c.lineWidth = (glow || hintPulse > 0) ? 2.6 : 1.4;
      c.stroke();

      // Vintage gold inner frame
      roundRectPath(-hw + 4, -hh + 4, w - 8, h - 8, 6);
      c.strokeStyle = 'rgba(180, 140, 60, 0.25)';
      c.lineWidth = 1;
      c.stroke();

      const rankStr = RANKS[card.rank];
      const suitColor = card.suit.color;
      const cornerFont = Math.round(clamp(w * 0.25, 13, 24));
      const smallSuitFont = Math.round(clamp(w * 0.21, 11, 20));

      // Top-left corner index
      c.fillStyle = suitColor;
      c.font = `800 ${cornerFont}px Georgia, "Times New Roman", serif`;
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText(rankStr, -hw + 7, -hh + 6);
      c.font = `${smallSuitFont}px serif`;
      c.fillText(card.suit.sym, -hw + 8, -hh + 6 + cornerFont * 0.96);

      // Bottom-right mirrored corner index
      c.save();
      c.rotate(Math.PI);
      c.font = `800 ${cornerFont}px Georgia, "Times New Roman", serif`;
      c.fillText(rankStr, -hw + 7, -hh + 6);
      c.font = `${smallSuitFont}px serif`;
      c.fillText(card.suit.sym, -hw + 8, -hh + 6 + cornerFont * 0.96);
      c.restore();

      // Center royal emblem / big suit art
      const isCourt = card.rank === 1 || card.rank >= 11;
      if (isCourt) {
        c.fillStyle = suitColor === PAL.crimson ? 'rgba(220, 38, 38, 0.08)' : 'rgba(24, 24, 27, 0.07)';
        c.beginPath();
        c.arc(0, 0, w * 0.28, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(202, 138, 4, 0.45)';
        c.lineWidth = 1.2;
        c.stroke();
        if (card.rank >= 11) {
          drawCrown(0, -h * 0.14, w * 0.26, PAL.gold, PAL.goldDeep);
        }
      }

      c.fillStyle = suitColor;
      const bigSuitSize = Math.round(clamp(w * 0.52, 24, 52));
      c.font = `${bigSuitSize}px serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(card.suit.sym, 0, card.rank >= 11 ? h * 0.06 : 2);

      c.restore();
    }

    function drawTableBackground(t) {
      // Rich royal emerald casino felt
      ctx.styles.drawFelt(c, W, H, PAL.feltCenter, PAL.feltEdge);

      // Mahogany wood outer rail
      const r = layout.rail;
      c.save();
      c.lineWidth = r * 2;
      c.strokeStyle = PAL.railDark;
      c.strokeRect(0, 0, W, H);
      c.lineWidth = r * 1.1;
      c.strokeStyle = PAL.railMid;
      c.strokeRect(r * 0.35, r * 0.35, W - r * 0.7, H - r * 0.7);

      // Inner gilded brass filigree border
      roundRectPath(r + 4, r + layout.topBarH - 2, W - (r + 4) * 2, H - r * 2 - layout.topBarH - 2, 18);
      c.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      c.lineWidth = 1.6;
      c.stroke();

      roundRectPath(r + 10, r + layout.topBarH + 4, W - (r + 10) * 2, H - r * 2 - layout.topBarH - 14, 14);
      c.strokeStyle = 'rgba(250, 204, 21, 0.18)';
      c.lineWidth = 1;
      c.stroke();

      // Embossed center casino emblem & arena oval
      const cx = W * 0.5;
      const cy = layout.centerY;
      c.strokeStyle = 'rgba(250, 204, 21, 0.22)';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(cx, cy, Math.min(W * 0.33, 270), layout.centerH * 0.74, 0, 0, Math.PI * 2);
      c.stroke();

      // Subtle watermark crown in center
      c.globalAlpha = 0.09;
      drawCrown(cx, cy, 74, PAL.gold);
      c.globalAlpha = 1;

      // Center vertical divider separating P1 & P2 hand zones
      const divTop = layout.centerY + layout.centerH * 0.5 + 54;
      const divBot = H - r - 18;
      if (divBot > divTop + 20) {
        const divGrad = c.createLinearGradient(cx, divTop, cx, divBot);
        divGrad.addColorStop(0, 'rgba(250, 204, 21, 0.05)');
        divGrad.addColorStop(0.5, 'rgba(250, 204, 21, 0.38)');
        divGrad.addColorStop(1, 'rgba(250, 204, 21, 0.08)');
        c.strokeStyle = divGrad;
        c.lineWidth = 2;
        c.setLineDash([6, 6]);
        c.beginPath();
        c.moveTo(cx, divTop);
        c.lineTo(cx, divBot);
        c.stroke();
        c.setLineDash([]);
      }

      // Decorative stacked poker chips near table corners
      drawPokerChip(r + 30, H - r - 24, 12, PAL.crimson, PAL.ivory);
      drawPokerChip(r + 50, H - r - 20, 11, PAL.obsidian, PAL.gold);
      drawPokerChip(W - r - 30, H - r - 24, 12, PAL.goldDeep, PAL.ivory);
      drawPokerChip(W - r - 50, H - r - 20, 11, PAL.obsidian, PAL.gold);

      // Subtle animated spotlight shimmer
      const pulse = 0.04 + Math.sin(t * 1.4) * 0.015;
      const spot = c.createRadialGradient(cx, cy, 10, cx, cy, Math.max(W, H) * 0.48);
      spot.addColorStop(0, `rgba(250, 204, 21, ${pulse})`);
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = spot;
      c.fillRect(r, r, W - r * 2, H - r * 2);
      c.restore();
    }

    function drawPokerChip(x, y, rad, color, stripe) {
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.beginPath();
      c.arc(x + 2, y + 3, rad, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, rad, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = stripe;
      c.lineWidth = 2.2;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.arc(x, y, rad - 2, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }

    function drawTopScoreboard() {
      const barH = layout.topBarH;
      const r = layout.rail;
      const bx = r + 6;
      const bw = W - (r + 6) * 2;
      const by = r + 2;

      c.save();
      roundRectPath(bx, by, bw, barH - 8, 12);
      const grad = c.createLinearGradient(bx, by, bx, by + barH);
      grad.addColorStop(0, '#1e130c');
      grad.addColorStop(1, '#0d0907');
      c.fillStyle = grad;
      c.fill();
      c.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      c.lineWidth = 1.5;
      c.stroke();

      const midY = by + (barH - 8) * 0.5;
      const r1 = remainingCount(0);
      const r2 = remainingCount(1);

      // P1 Left Status
      const p1X = bx + 16;
      c.fillStyle = PAL.p1;
      c.font = '800 15px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`♥ P1 剩 ${r1} 张`, p1X, midY - 7);

      // P1 progress bar (emptying = filling bar to victory)
      const progW = clamp(bw * 0.22, 80, 170);
      const p1Prog = (20 - r1) / 20;
      roundRectPath(p1X, midY + 5, progW, 8, 4);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.fill();
      if (p1Prog > 0) {
        roundRectPath(p1X, midY + 5, Math.max(8, progW * p1Prog), 8, 4);
        c.fillStyle = PAL.crimson;
        c.fill();
      }
      if (state.players[0].combo >= 2) {
        c.fillStyle = '#fca5a5';
        c.font = '700 12px system-ui, sans-serif';
        c.fillText(`🔥x${state.players[0].combo}`, p1X + progW + 8, midY + 9);
      }

      // P2 Right Status
      const p2X = bx + bw - 16;
      c.fillStyle = PAL.p2;
      c.font = '800 15px system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillText(`♠ P2 剩 ${r2} 张`, p2X, midY - 7);

      const p2Prog = (20 - r2) / 20;
      roundRectPath(p2X - progW, midY + 5, progW, 8, 4);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.fill();
      if (p2Prog > 0) {
        roundRectPath(p2X - Math.max(8, progW * p2Prog), midY + 5, Math.max(8, progW * p2Prog), 8, 4);
        c.fillStyle = PAL.gold;
        c.fill();
      }
      if (state.players[1].combo >= 2) {
        c.fillStyle = PAL.gold;
        c.font = '700 12px system-ui, sans-serif';
        c.fillText(`🔥x${state.players[1].combo}`, p2X - progW - 8, midY + 9);
      }

      // Center Crown & Match Score
      c.textAlign = 'center';
      c.fillStyle = PAL.gold;
      c.font = '800 15px Georgia, serif';
      c.fillText(`👑 ${sessionWins[0]}  :  ${sessionWins[1]}`, W * 0.5, midY - 7);
      c.fillStyle = 'rgba(255, 253, 247, 0.72)';
      c.font = '600 11px system-ui, sans-serif';
      c.fillText('规则: 抢先打出与中央牌 ±1 点数（A↔K相连）', W * 0.5, midY + 9);

      c.restore();
    }

    function drawArena(t) {
      const noMoves = state.phase === 'playing' && !hasAnyLegalMove();
      const showHint = state.phase === 'playing' && state.idleHintTimer > 3.2 && !noMoves;
      const hintPulse = showHint ? (0.5 + 0.5 * Math.sin(t * 7)) : 0;

      // Personal Draw Decks (stacked look)
      for (let pIdx = 0; pIdx < 2; pIdx++) {
        const dRect = layout.decks[pIdx];
        const count = state.players[pIdx].draw.length;
        c.save();
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.font = '700 11px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(pIdx === 0 ? 'P1 牌库' : 'P2 牌库', dRect.x + dRect.w * 0.5, dRect.y - 10);

        if (count > 0) {
          const layers = Math.min(4, Math.ceil(count / 4));
          for (let l = layers - 1; l >= 0; l--) {
            drawCardBack(
              dRect.x - l * 2,
              dRect.y - l * 2,
              dRect.w,
              dRect.h,
              pIdx === 0 ? PAL.crimsonDark : '#1e293b',
              l === 0 ? count : null
            );
          }
        } else {
          roundRectPath(dRect.x, dRect.y, dRect.w, dRect.h, 8);
          c.strokeStyle = 'rgba(250, 204, 21, 0.35)';
          c.setLineDash([5, 5]);
          c.lineWidth = 1.6;
          c.stroke();
          c.setLineDash([]);
          c.fillStyle = 'rgba(250, 204, 21, 0.75)';
          c.font = '700 12px system-ui, sans-serif';
          c.textBaseline = 'middle';
          c.fillText('已抽空!', dRect.x + dRect.w * 0.5, dRect.y + dRect.h * 0.5);
        }
        c.restore();
      }

      // Side Reserve Piles (for stalemate flips)
      for (let i = 0; i < 2; i++) {
        const rRect = layout.reserves[i];
        const count = state.reserves[i].length;
        const pulseLift = noMoves ? Math.sin(t * 10) * 3 : 0;
        if (count > 0) {
          drawCardBack(rRect.x, rRect.y + pulseLift, rRect.w, rRect.h, '#451a03', count);
        } else {
          roundRectPath(rRect.x, rRect.y, rRect.w, rRect.h, 8);
          c.strokeStyle = 'rgba(255,255,255,0.2)';
          c.lineWidth = 1.2;
          c.stroke();
        }
        c.fillStyle = noMoves ? PAL.gold : 'rgba(255,255,255,0.45)';
        c.font = '600 10px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('翻牌堆', rRect.x + rRect.w * 0.5, rRect.y + rRect.h + 13);
      }

      // Center 2 Play Piles
      for (let i = 0; i < 2; i++) {
        const pRect = layout.piles[i];
        const pile = state.piles[i];

        // Underneath pile edge thickness
        if (pile.length > 1) {
          c.fillStyle = '#d6cbb8';
          roundRectPath(pRect.x + 2, pRect.y + 4, pRect.w, pRect.h, 9);
          c.fill();
        }

        const topCard = pile[pile.length - 1];
        if (state.phase === 'intro') {
          drawCardBack(pRect.x, pRect.y, pRect.w, pRect.h, PAL.crimsonDark);
        } else if (topCard) {
          const popScale = 1 + state.pilePop[i] * 0.12;
          const ownerGlow = state.pilePop[i] > 0.1
            ? (state.pileLastOwner[i] === 0 ? '#f87171' : state.pileLastOwner[i] === 1 ? PAL.gold : '#fde047')
            : null;
          drawCardFace(topCard, pRect.x, pRect.y, pRect.w, pRect.h, {
            scale: popScale,
            glow: ownerGlow,
          });
        }

        // Valid +/-1 numeric hint badge above each center pile
        if (state.phase === 'playing' && topCard) {
          const prevR = topCard.rank === 1 ? 13 : topCard.rank - 1;
          const nextR = topCard.rank === 13 ? 1 : topCard.rank + 1;
          c.fillStyle = 'rgba(10, 20, 14, 0.72)';
          roundRectPath(pRect.x + pRect.w * 0.5 - 38, pRect.y - 24, 76, 19, 9);
          c.fill();
          c.strokeStyle = 'rgba(250, 204, 21, 0.45)';
          c.lineWidth = 1;
          c.stroke();
          c.fillStyle = PAL.gold;
          c.font = '700 11px system-ui, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`${RANKS[prevR]} 或 ${RANKS[nextR]}`, pRect.x + pRect.w * 0.5, pRect.y - 14);
        }
      }

      // Stalemate Flip Button (appears when neither player has a legal move)
      if (noMoves) {
        const fb = layout.flipBtn;
        const pulse = 0.5 + 0.5 * Math.sin(t * 10);
        c.save();
        roundRectPath(fb.x, fb.y, fb.w, fb.h, 17);
        c.fillStyle = hoverFlip ? '#facc15' : '#eab308';
        c.fill();
        c.strokeStyle = '#fff';
        c.lineWidth = 1.5 + pulse;
        c.stroke();
        c.fillStyle = '#18181b';
        c.font = '800 13px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const secs = Math.max(0, 0.85 - state.stalemateTimer).toFixed(1);
        c.fillText(`⚡ 僵局翻牌 (${secs}s)`, fb.x + fb.w * 0.5, fb.y + fb.h * 0.5);
        c.restore();
      }

      // Hands for P1 (left) and P2 (right)
      const top0 = state.piles[0][state.piles[0].length - 1];
      const top1 = state.piles[1][state.piles[1].length - 1];

      for (let pIdx = 0; pIdx < 2; pIdx++) {
        const p = state.players[pIdx];
        const slots = layout.hands[pIdx];
        const labels = pIdx === 0 ? P1_LABELS : P2_LABELS;
        const zoneX = slots[0].x - 10;
        const zoneW = (slots[3].x + slots[3].w) - slots[0].x + 20;
        const zoneY = slots[0].y - 30;
        const zoneH = slots[0].h + 62;

        // Subtle player felt zone plate
        c.save();
        roundRectPath(zoneX, zoneY, zoneW, zoneH, 14);
        c.fillStyle = pIdx === 0 ? 'rgba(220, 38, 38, 0.11)' : 'rgba(250, 204, 21, 0.09)';
        c.fill();
        c.strokeStyle = p.flashTimer > 0
          ? (pIdx === 0 ? '#f87171' : PAL.gold)
          : (pIdx === 0 ? 'rgba(239, 68, 68, 0.42)' : 'rgba(250, 204, 21, 0.38)');
        c.lineWidth = p.flashTimer > 0 ? 2.5 : 1.3;
        c.stroke();

        // Zone Header
        c.fillStyle = pIdx === 0 ? '#fecaca' : '#fef08a';
        c.font = '800 13px system-ui, sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(
          pIdx === 0 ? 'P1 手牌 (按 A/S/D/F 或点牌)' : 'P2 手牌 (按 J/K/L/O 或点牌)',
          zoneX + 12,
          zoneY + 15
        );
        c.restore();

        // 4 Hand Slots
        for (let s = 0; s < 4; s++) {
          const rect = slots[s];
          const card = p.hand[s];

          // Empty slot frame
          roundRectPath(rect.x, rect.y, rect.w, rect.h, 9);
          c.fillStyle = 'rgba(0,0,0,0.22)';
          c.fill();
          c.strokeStyle = 'rgba(255,255,255,0.16)';
          c.lineWidth = 1.2;
          c.stroke();

          if (card) {
            const isHover = hoveredSlot && hoveredSlot.pIdx === pIdx && hoveredSlot.s === s;
            const shakeT = p.shakeTimers[s];
            const shakeX = shakeT > 0 ? Math.sin(shakeT * 55) * 7 : 0;
            const playable = state.phase === 'playing' && (canPlayOn(card, top0) || canPlayOn(card, top1));

            if (state.phase === 'intro') {
              drawCardBack(rect.x, rect.y, rect.w, rect.h, pIdx === 0 ? PAL.crimsonDark : '#1e293b');
            } else {
              drawCardFace(card, rect.x, rect.y, rect.w, rect.h, {
                shakeX,
                lift: isHover ? 7 : 0,
                glow: shakeT > 0 ? '#ef4444' : (isHover ? (pIdx === 0 ? '#f87171' : PAL.gold) : null),
                hintPulse: playable ? hintPulse : 0,
              });
            }
          }

          // Keycap poker-chip badge under slot
          const badgeY = rect.y + rect.h + 15;
          const badgeX = rect.x + rect.w * 0.5;
          c.save();
          roundRectPath(badgeX - 18, badgeY - 11, 36, 22, 7);
          c.fillStyle = pIdx === 0 ? PAL.crimsonDark : '#1f2937';
          c.fill();
          c.strokeStyle = pIdx === 0 ? '#fca5a5' : PAL.gold;
          c.lineWidth = 1.3;
          c.stroke();
          c.fillStyle = '#fff';
          c.font = '800 13px ui-monospace, monospace';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(labels[s], badgeX, badgeY);
          c.restore();
        }
      }
    }

    function drawFlyingCards() {
      for (const fc of state.flyingCards) {
        const p = clamp(fc.t / fc.dur, 0, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        const x = lerp(fc.fromX, fc.toX, ease);
        const y = lerp(fc.fromY, fc.toY, ease) - Math.sin(p * Math.PI) * 26;
        const w = lerp(fc.fromW, fc.toW, ease);
        const h = lerp(fc.fromH, fc.toH, ease);
        const rot = fc.spin * (1 - ease);
        if (fc.isRefill && p < 0.45) {
          drawCardBack(x, y, w, h, PAL.crimsonDark);
        } else {
          drawCardFace(fc.card, x, y, w, h, { rot, glow: fc.glow });
        }
      }
    }

    function drawEffects() {
      // Particles
      for (const pt of state.particles) {
        const alpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.translate(pt.x, pt.y);
        c.rotate(pt.rot);
        c.fillStyle = pt.color;
        if (pt.shape === 'diamond') {
          c.beginPath();
          c.moveTo(0, -pt.size);
          c.lineTo(pt.size * 0.7, 0);
          c.lineTo(0, pt.size);
          c.lineTo(-pt.size * 0.7, 0);
          c.closePath();
          c.fill();
        } else {
          c.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size * 0.7);
        }
        c.restore();
      }

      // Popups
      for (const pop of state.popups) {
        const alpha = clamp(pop.life / pop.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.font = `900 ${Math.round(17 * pop.scale)}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = 'rgba(0,0,0,0.75)';
        c.strokeText(pop.text, pop.x, pop.y);
        c.fillStyle = pop.color;
        c.fillText(pop.text, pop.x, pop.y);
        c.restore();
      }

      // Floating center banner
      if (state.bannerTimer > 0 && state.phase !== 'gameover') {
        const alpha = clamp(state.bannerTimer * 1.5, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        const bw = 270;
        const bh = 38;
        roundRectPath(W * 0.5 - bw * 0.5, layout.innerTop + 6, bw, bh, 19);
        c.fillStyle = 'rgba(15, 23, 42, 0.88)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = PAL.gold;
        c.font = '800 15px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.bannerText, W * 0.5, layout.innerTop + 25);
        c.restore();
      }
    }

    function drawIntroOverlay() {
      const count = Math.ceil(state.introTimer * 2.2);
      c.save();
      c.fillStyle = 'rgba(6, 20, 12, 0.52)';
      c.fillRect(0, 0, W, H);
      drawCrown(W * 0.5, H * 0.36, 56, PAL.gold, PAL.goldDeep);
      c.fillStyle = PAL.gold;
      c.font = '900 34px Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(count > 1 ? `准备发牌... ${count}` : '⚡ 亮牌！', W * 0.5, H * 0.5);
      c.fillStyle = 'rgba(255,253,247,0.85)';
      c.font = '600 14px system-ui, sans-serif';
      c.fillText('P1按 A/S/D/F ｜ P2按 J/K/L/O ｜ iPad直接点牌！', W * 0.5, H * 0.59);
      c.restore();
    }

    function drawGameOverOverlay() {
      const wIdx = state.winner;
      const wp = state.players[wIdx];
      const lp = state.players[1 - wIdx];

      c.save();
      c.fillStyle = 'rgba(5, 16, 10, 0.78)';
      c.fillRect(0, 0, W, H);

      const panelW = clamp(W * 0.62, 310, 480);
      const panelH = clamp(H * 0.58, 250, 340);
      const px = W * 0.5 - panelW * 0.5;
      const py = H * 0.5 - panelH * 0.5;

      roundRectPath(px, py, panelW, panelH, 20);
      const g = c.createLinearGradient(px, py, px, py + panelH);
      g.addColorStop(0, '#1f120b');
      g.addColorStop(1, '#100a07');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.4;
      c.stroke();

      drawCrown(W * 0.5, py + 44, 46, PAL.gold, PAL.goldDeep);

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = wIdx === 0 ? '#f87171' : PAL.gold;
      c.font = '900 28px system-ui, sans-serif';
      c.fillText(`${wIdx === 0 ? 'P1 红心王牌' : 'P2 黄金黑桃'} 闪电胜出!`, W * 0.5, py + 94);

      c.fillStyle = '#f8fafc';
      c.font = '700 15px system-ui, sans-serif';
      const speed = (wp.played / Math.max(1, state.elapsed)).toFixed(2);
      c.fillText(
        `用时 ${state.elapsed.toFixed(1)} 秒  ·  最高 ${wp.maxCombo} 连击  ·  ${speed} 张/秒`,
        W * 0.5,
        py + 136
      );

      c.fillStyle = 'rgba(255, 253, 247, 0.72)';
      c.font = '600 14px system-ui, sans-serif';
      c.fillText(
        `对手仍剩 ${remainingCount(1 - wIdx)} 张  ｜  总战绩 P1 ${sessionWins[0]} : ${sessionWins[1]} P2`,
        W * 0.5,
        py + 168
      );

      // Rematch button
      layout.rematchBtn.x = W * 0.5 - 108;
      layout.rematchBtn.y = py + panelH - 72;
      const rb = layout.rematchBtn;
      roundRectPath(rb.x, rb.y, rb.w, rb.h, 25);
      c.fillStyle = hoverRematch ? '#fde047' : PAL.gold;
      c.fill();
      c.fillStyle = '#18181b';
      c.font = '900 17px system-ui, sans-serif';
      c.fillText('🔄 再来一局 (空格/点此)', rb.x + rb.w * 0.5, rb.y + rb.h * 0.5);

      c.restore();
    }

    // Boot
    computeLayout();
    initGame();

    ctx.raf((dt, t) => {
      // Update timers
      if (state.phase === 'intro') {
        state.introTimer -= dt;
        if (state.introTimer <= 0) {
          state.phase = 'playing';
          state.bannerText = '⚡ 闪电开牌！抢先清空牌库！';
          state.bannerTimer = 1.05;
          ctx.audio.sfx('bell');
        }
      } else if (state.phase === 'playing') {
        state.elapsed += dt;
        state.idleHintTimer += dt;
        if (!hasAnyLegalMove()) {
          state.stalemateTimer += dt;
          if (state.stalemateTimer >= 0.85) {
            triggerStalemateFlip(false);
          }
        } else {
          state.stalemateTimer = 0;
        }
      }

      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
      state.shake = Math.max(0, state.shake - dt * 32);

      for (let i = 0; i < 2; i++) {
        state.pilePop[i] = Math.max(0, state.pilePop[i] - dt * 4.5);
        const p = state.players[i];
        p.lockTimer = Math.max(0, p.lockTimer - dt);
        p.flashTimer = Math.max(0, p.flashTimer - dt);
        for (let s = 0; s < 4; s++) {
          p.shakeTimers[s] = Math.max(0, p.shakeTimers[s] - dt);
        }
      }

      for (let i = state.flyingCards.length - 1; i >= 0; i--) {
        state.flyingCards[i].t += dt;
        if (state.flyingCards[i].t >= state.flyingCards[i].dur) {
          state.flyingCards.splice(i, 1);
        }
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 380 * dt;
        pt.rot += pt.vrot * dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }

      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pop = state.popups[i];
        pop.life -= dt;
        pop.y += pop.vy * dt;
        pop.vy *= 0.94;
        if (pop.life <= 0) state.popups.splice(i, 1);
      }

      // Render
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawTableBackground(t);
      drawTopScoreboard();
      drawArena(t);
      drawFlyingCards();
      drawEffects();
      if (state.phase === 'intro') drawIntroOverlay();
      if (state.phase === 'gameover') drawGameOverOverlay();
      c.restore();
    });

    return {
      restart() {
        initGame();
      },
      destroy() {
        // All timers, listeners, and RAF auto-cleaned by ctx
      },
    };
  },
};
