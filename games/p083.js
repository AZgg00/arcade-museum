// p083 - 暗标竞拍·五张心理战 (Sealed Bid Bluff)
// Visual Style: 装饰艺术黑金赌场 (古典与桌游 / 1920s Art Deco Black & Gold Casino)
// Palette: ['#0b0b0c', '#d4af37', '#7f1d1d']

export default {
  id: 'p083',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      obsidian: '#0b0b0c',
      obsidianMid: '#121216',
      obsidianSoft: '#19191f',
      obsidianLift: '#23232c',
      gold: '#d4af37',
      goldBright: '#f7df8b',
      goldPale: '#fef7d6',
      goldDeep: '#8f6e1a',
      goldBronze: '#634b12',
      burgundy: '#7f1d1d',
      burgundyDeep: '#3c0b0e',
      burgundyRich: '#5c1316',
      burgundyBright: '#dc2626',
      burgundyGlow: '#fca5a5',
      jadeDeep: '#0d3b38',
      jadeMid: '#115e59',
      jadeBright: '#2dd4bf',
      jadeGlow: '#99f6e4',
      curseDeep: '#2e1045',
      curseMid: '#6b21a8',
      curseBright: '#c084fc',
      curseSmoke: '#a855f7',
      ivory: '#f6f0e2',
      ivoryDim: '#bfb5a2',
      slateDim: '#6e6a63',
      white: '#ffffff',
    };

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const TOTAL_REGULAR_BIDS = 10;

    // Cross slots: 0=Up, 1=Left, 2=Center, 3=Right, 4=Down
    const SLOT_OFFSETS = [
      { dx: 0, dy: -1, dirName: '上' },
      { dx: -1, dy: 0, dirName: '左' },
      { dx: 0, dy: 0, dirName: '中' },
      { dx: 1, dy: 0, dirName: '右' },
      { dx: 0, dy: 1, dirName: '下' },
    ];

    const P1_KEYS = ['KeyW', 'KeyA', 'KeyF', 'KeyD', 'KeyS'];
    const P1_LABELS = ['W', 'A', 'F', 'D', 'S'];

    // Engine maps physical I/J/K/L/O to ArrowUp/ArrowLeft/ArrowDown/ArrowRight/Enter
    const P2_KEYS = ['ArrowUp', 'ArrowLeft', 'Enter', 'ArrowRight', 'ArrowDown'];
    const P2_LABELS = ['I', 'J', 'O', 'L', 'K'];

    const heldKeys = new Set();
    let motes = [];
    let particles = [];
    let smokePuffs = [];
    let flyingTokens = [];
    let shockRings = [];
    let callouts = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let firstLoadGuide = true;

    // Responsive geometric layout state
    const layout = {
      rightW: 190,
      rightX: 0,
      rightY: 62,
      rightH: 500,
      tableX: 12,
      tableY: 60,
      tableW: 800,
      arenaY: 64,
      arenaH: 440,
      histX: 14,
      histY: 516,
      histW: 800,
      histH: 120,
      footerH: 28,
      cardW: 64,
      cardH: 88,
      cardGap: 8,
      revealW: 82,
      revealH: 114,
      prizeW: 94,
      prizeH: 124,
      p1CenterX: 180,
      p2CenterX: 640,
      crossCenterY: 290,
      stageCenterX: 410,
      prizeCenterY: 176,
      duelCenterY: 360,
    };

    function computeLayout() {
      layout.footerH = clamp(Math.round(H * 0.04), 25, 32);
      layout.rightW = clamp(Math.round(W * 0.172), 148, 224);
      layout.rightX = W - layout.rightW - 10;
      layout.rightY = 62; // Keep x > W-190, y < 56 completely empty!
      layout.rightH = H - layout.rightY - layout.footerH - 8;

      layout.tableX = 10;
      layout.tableW = layout.rightX - 18;
      layout.tableY = 58;

      const usableH = H - layout.tableY - layout.footerH - 8;
      layout.histH = clamp(Math.round(usableH * 0.215), 96, 134);
      layout.histY = H - layout.footerH - layout.histH - 8;
      layout.histX = layout.tableX + 2;
      layout.histW = layout.tableW - 4;

      layout.arenaY = layout.tableY;
      layout.arenaH = layout.histY - layout.arenaY - 8;

      // Cross card dimensions fitted cleanly into both width and height
      const maxCardWByWidth = Math.floor((layout.tableW * 0.285 - 16) / 3);
      const maxCardHByHeight = Math.floor((layout.arenaH - 116) / 3);
      const maxCardWByHeight = Math.floor(maxCardHByHeight / 1.35);
      layout.cardW = clamp(Math.min(maxCardWByWidth, maxCardWByHeight), 42, 76);
      layout.cardH = Math.round(layout.cardW * 1.35);
      layout.cardGap = clamp(Math.round(layout.cardW * 0.11), 5, 9);

      const crossSpanW = layout.cardW * 3 + layout.cardGap * 2;
      const sideMargin = clamp(Math.round(layout.tableW * 0.024), 10, 26);

      layout.p1CenterX = layout.tableX + sideMargin + crossSpanW * 0.5;
      layout.p2CenterX = layout.tableX + layout.tableW - sideMargin - crossSpanW * 0.5;
      layout.stageCenterX = (layout.p1CenterX + layout.p2CenterX) * 0.5;

      const headerReserve = clamp(Math.round(layout.arenaH * 0.145), 52, 68);
      const footerBadgeReserve = clamp(Math.round(layout.arenaH * 0.105), 38, 48);
      const crossAvailH = layout.arenaH - headerReserve - footerBadgeReserve;
      layout.crossCenterY = layout.arenaY + headerReserve + crossAvailH * 0.5;

      const centerGapW = (layout.p2CenterX - crossSpanW * 0.5) - (layout.p1CenterX + crossSpanW * 0.5);
      layout.prizeW = clamp(Math.round(Math.min(centerGapW * 0.34, layout.arenaH * 0.22)), 64, 98);
      layout.prizeH = Math.round(layout.prizeW * 1.28);

      layout.revealW = clamp(Math.round(Math.min(centerGapW * 0.29, layout.arenaH * 0.21)), 56, 86);
      layout.revealH = Math.round(layout.revealW * 1.34);

      layout.prizeCenterY = layout.arenaY + clamp(Math.round(layout.arenaH * 0.28), 96, 138);
      layout.duelCenterY = layout.arenaY + clamp(Math.round(layout.arenaH * 0.72), 245, 342);
    }

    function initMotes() {
      motes = [];
      for (let i = 0; i < 36; i++) {
        motes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 0.9 + Math.random() * 1.9,
          vy: -5 - Math.random() * 10,
          vx: (Math.random() - 0.5) * 8,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.12 + Math.random() * 0.26,
        });
      }
    }

    // ---- Card Factory ----
    function makeCard(kind, value = 0) {
      if (kind === 'assassin') {
        return {
          kind: 'assassin',
          value: -1,
          label: '刺',
          short: '刺',
          title: '刺客',
          rule: '唯独胜7·余皆败',
          accent: PAL.burgundyBright,
        };
      }
      if (kind === 'shield') {
        return {
          kind: 'shield',
          value: 4,
          label: '盾',
          short: '盾4',
          title: '圣盾·4',
          rule: '战力4·败获+1',
          accent: PAL.goldBright,
        };
      }
      if (kind === 'mirror') {
        return {
          kind: 'mirror',
          value: 0,
          label: '镜',
          short: '镜',
          title: '魔镜',
          rule: '复制对手·胜平',
          accent: PAL.jadeBright,
        };
      }
      if (kind === 'zero' || value === 0) {
        return {
          kind: 'zero',
          value: 0,
          label: '0',
          short: '0',
          title: '虚无零',
          rule: '战力0·仍胜刺客',
          accent: PAL.ivoryDim,
        };
      }
      const titles = {
        1: '暗影一',
        2: '微光二',
        3: '精巧三',
        4: '四方四',
        5: '华彩五',
        6: '鎏金六',
        7: '皇冠七',
      };
      const rules = {
        1: '诱敌轻筹',
        2: '试探筹码',
        3: '稳健中坚',
        4: '均衡点数',
        5: '强势主力',
        6: '次顶重筹',
        7: '至尊·惧刺客',
      };
      return {
        kind: 'num',
        value,
        label: String(value),
        short: String(value),
        title: titles[value] || `点数${value}`,
        rule: rules[value] || `战力 ${value}`,
        accent: value === 7 ? PAL.goldBright : PAL.gold,
      };
    }

    function cloneCard(card) {
      return card ? { ...card } : null;
    }

    // Starting hand each match-game: [1, 3, 5, 7, 刺客(Assassin)]
    // Arranged cleanly in the cross: Up=7, Left=3, Center=刺客, Right=5, Down=1
    function buildClassicHand() {
      return [
        makeCard('num', 7),
        makeCard('num', 3),
        makeCard('assassin'),
        makeCard('num', 5),
        makeCard('num', 1),
      ];
    }

    function shuffleArray(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = a[i];
        a[i] = a[j];
        a[j] = tmp;
      }
      return a;
    }

    // Second hand (Bids 6..10): drawn randomly from pool with special cards (盾牌, 镜子, 0, 刺客 + numbers)
    function buildSpecialHand() {
      // Guarantee at least 2 of the signature specials {shield, mirror, zero}, plus optional assassin/3rd special
      const coreSpecials = shuffleArray(['shield', 'mirror', 'zero']);
      const pickedSpecials = [coreSpecials[0], coreSpecials[1]];
      if (Math.random() < 0.55) {
        const extraPool = [coreSpecials[2], 'assassin'];
        pickedSpecials.push(extraPool[Math.floor(Math.random() * extraPool.length)]);
      } else if (Math.random() < 0.45) {
        pickedSpecials.push('assassin');
      }

      const cards = [];
      let hasAssassin = false;
      for (const sp of pickedSpecials) {
        if (sp === 'assassin') hasAssassin = true;
        cards.push(makeCard(sp));
      }

      const numCandidates = [];
      if (hasAssassin) {
        // Ensure 7 is in the hand whenever Assassin is present so Assassin always has live prey/threat
        cards.push(makeCard('num', 7));
        numCandidates.push(2, 3, 5, 6);
      } else {
        // Pick one high card (6 or 7) + mid/low cards
        cards.push(makeCard('num', Math.random() < 0.65 ? 7 : 6));
        numCandidates.push(1, 2, 3, 5);
      }

      const shuffledNums = shuffleArray(numCandidates);
      let idx = 0;
      while (cards.length < 5 && idx < shuffledNums.length) {
        cards.push(makeCard('num', shuffledNums[idx++]));
      }

      // Arrange cleanly into cross slots: highest power on Up, specials in Center/Left/Right, lowest on Down
      cards.sort((a, b) => {
        const rank = (cd) => {
          if (cd.kind === 'num' && cd.value >= 6) return 90 + cd.value;
          if (cd.kind === 'mirror') return 75;
          if (cd.kind === 'assassin') return 70;
          if (cd.kind === 'num' && cd.value >= 5) return 60 + cd.value;
          if (cd.kind === 'shield') return 55;
          if (cd.kind === 'num') return 20 + cd.value;
          return 5; // zero
        };
        return rank(b) - rank(a);
      });

      // Slot mapping: 0=Up (top card), 2=Center (key tactical special), 1=Left, 3=Right, 4=Down (lowest/fodder)
      const centerSpecialIdx = cards.findIndex((cd) => cd.kind === 'mirror' || cd.kind === 'assassin' || cd.kind === 'shield');
      const ordered = new Array(5);
      if (centerSpecialIdx > 0) {
        const sp = cards.splice(centerSpecialIdx, 1)[0];
        ordered[2] = sp;
        ordered[0] = cards[0];
        ordered[3] = cards[1];
        ordered[1] = cards[2];
        ordered[4] = cards[3];
      } else {
        ordered[0] = cards[0];
        ordered[2] = cards[1];
        ordered[3] = cards[2];
        ordered[1] = cards[3];
        ordered[4] = cards[4];
      }
      return ordered;
    }

    // Build a thrilling 10-prize deck for one game (values 1..6 plus negative curses -2 / -3)
    function buildPrizeDeck() {
      // Half 1 (Bids 1..5): 4 positive prizes + 1 curse
      const h1Pos = shuffleArray([2, 3, 4, 5, 6]).slice(0, 4);
      if (!h1Pos.some((v) => v >= 5)) h1Pos[0] = 6;
      const h1Curse = Math.random() < 0.5 ? -2 : -3;
      const half1 = shuffleArray([...h1Pos, h1Curse]);

      // Half 2 (Bids 6..10): 3 or 4 positive prizes (with high-stakes crown jewels) + 1 or 2 curses
      const twoCurses = Math.random() < 0.65;
      let half2;
      if (twoCurses) {
        const pos = shuffleArray([1, 3, 4, 5]).slice(0, 2);
        pos.push(6); // Big crown jewel in half 2
        half2 = shuffleArray([...pos, -2, -3]);
      } else {
        const pos = shuffleArray([1, 2, 3, 4, 5]).slice(0, 3);
        pos.push(6);
        half2 = shuffleArray([...pos, -3]);
      }

      return [...half1, ...half2];
    }

    function makePlayer(id, name, themeColor, brightColor, deepColor, labels) {
      return {
        id,
        name,
        themeColor,
        brightColor,
        deepColor,
        labels,
        matchWins: 0,
        gameScore: 0,
        displayScore: 0,
        hand: buildClassicHand(),
        committedSlot: -1,
        sealSlide: 0, // 0..1 center face-down card slide animation
        scorePop: 0,
        // Match-wide psychological stats
        totalGold: 0,
        assassinKills: 0,
        cursesDodged: 0,
        bluffSteals: 0,
        shieldBlocks: 0,
      };
    }

    // ---- Synthesized 1920s Art Deco Casino Audio ----
    function playVelvetSlide() {
      // Identical classy sound for any chosen card so audio never leaks card strength
      ctx.audio.playNoise(0.075, 0.16, 1100, 3600);
      ctx.audio.playTone(175, 0.065, 'sine', 0.18, 102);
      ctx.audio.playTone(520, 0.04, 'triangle', 0.08, 410);
    }

    function playPrizeReveal(val) {
      ctx.audio.playNoise(0.05, 0.18, 1800, 6200);
      if (val < 0) {
        ctx.audio.playTone(233, 0.24, 'sawtooth', 0.15, 138);
        ctx.audio.playTone(311, 0.2, 'triangle', 0.12, 185);
      } else if (val >= 5) {
        ctx.audio.playTone(587.33, 0.12, 'triangle', 0.2, 880);
        ctx.setTimeout(() => ctx.audio.playTone(1174.66, 0.18, 'sine', 0.18), 55);
      } else {
        ctx.audio.playTone(440, 0.09, 'triangle', 0.16, 587.33);
      }
    }

    function playCountdownBeat(num) {
      // Tension drumroll beat (3 -> 2 -> 1 escalating pitch)
      const step = 3 - num; // 0, 1, 2
      ctx.audio.playTone(118 + step * 26, 0.12, 'sine', 0.36, 56);
      ctx.audio.playNoise(0.055, 0.22, 900 + step * 350, 4600);
      ctx.audio.playTone(330 + step * 110, 0.085, 'triangle', 0.17);
    }

    function playCardFlipSnap() {
      ctx.audio.playNoise(0.065, 0.28, 1900, 7400);
      ctx.audio.playTone(784, 0.075, 'triangle', 0.2, 1244);
    }

    function playGoldCoinClink(count = 3) {
      const notes = [1567.98, 2093.0, 2637.02, 3135.96];
      const n = clamp(count, 2, 4);
      for (let i = 0; i < n; i++) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(notes[i % notes.length], 0.16, 'sine', 0.22);
          ctx.audio.playTone(notes[i % notes.length] * 0.5, 0.11, 'triangle', 0.14);
        }, i * 58);
      }
    }

    function playAssassinSlash() {
      ctx.audio.playNoise(0.11, 0.34, 2400, 8200);
      ctx.audio.playTone(1860, 0.14, 'sawtooth', 0.24, 380);
      ctx.audio.playTone(116, 0.2, 'triangle', 0.34, 48);
    }

    function playMirrorShimmer() {
      [987.77, 1318.51, 1760.0].forEach((f, i) => {
        ctx.setTimeout(() => {
          ctx.audio.playTone(f, 0.15, 'sine', 0.2);
        }, i * 48);
      });
    }

    function playShieldBell() {
      ctx.audio.playTone(659.25, 0.14, 'triangle', 0.22, 880);
      ctx.setTimeout(() => ctx.audio.playTone(987.77, 0.18, 'sine', 0.18), 65);
    }

    function playCursePuff() {
      ctx.audio.playNoise(0.26, 0.3, 180, 1150);
      ctx.audio.playTone(246.94, 0.24, 'sawtooth', 0.22, 116.54);
      ctx.audio.playTone(174.61, 0.26, 'triangle', 0.2, 87.31);
    }

    function playTieChime() {
      ctx.audio.playTone(440, 0.13, 'triangle', 0.22);
      ctx.setTimeout(() => ctx.audio.playTone(440, 0.18, 'sine', 0.18), 95);
    }

    function playRefillFanfare() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => {
          ctx.audio.playNoise(0.035, 0.12, 2000, 6000);
          ctx.audio.playTone(f, 0.14, 'triangle', 0.18);
        }, i * 60);
      });
    }

    let state = null;

    function updateHud() {
      if (!state) return;
      const bidText = state.isSuddenDeath
        ? '加时决胜'
        : `拍品${Math.min(TOTAL_REGULAR_BIDS, state.bidIndex)}/${TOTAL_REGULAR_BIDS}`;
      ctx.setHudInfo(
        `P1 ${state.p1.matchWins} : ${state.p2.matchWins} P2 · 第${state.gameNum}局·${bidText} (先得${getTargetScore()}分)`
      );
    }

    function addCallout(text, x, y, color = PAL.goldBright, dur = 1.25, scale = 1) {
      callouts.push({
        text,
        x,
        y,
        vy: -26,
        color,
        life: dur,
        maxLife: dur,
        scale,
      });
    }

    function spawnGoldBurst(x, y, count = 20, color = PAL.goldBright, speed = 220) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.3 + Math.random() * 0.85);
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          size: 2.2 + Math.random() * 3.8,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 10,
          life: 0.35 + Math.random() * 0.45,
          maxLife: 0.8,
          color,
          diamond: Math.random() < 0.65,
        });
      }
    }

    function spawnCurseSmoke(x, y, count = 22) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 95;
        smokePuffs.push({
          x: x + (Math.random() - 0.5) * 26,
          y: y + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 36,
          r: 8 + Math.random() * 16,
          vr: 18 + Math.random() * 22,
          life: 0.55 + Math.random() * 0.55,
          maxLife: 1.1,
          color: Math.random() < 0.5 ? PAL.curseSmoke : PAL.curseBright,
        });
      }
    }

    function spawnShockRing(x, y, color = PAL.goldBright, maxR = 110) {
      shockRings.push({
        x,
        y,
        r: 12,
        maxR,
        color,
        life: 0.38,
        maxLife: 0.38,
      });
    }

    function spawnFlyingTokens(fromX, fromY, toX, toY, count, kind) {
      const n = clamp(count, 1, 9);
      for (let i = 0; i < n; i++) {
        flyingTokens.push({
          fromX,
          fromY,
          toX,
          toY,
          ctrlX: (fromX + toX) * 0.5 + (Math.random() - 0.5) * 90,
          ctrlY: Math.min(fromY, toY) - 45 - Math.random() * 55,
          t: -i * 0.06,
          speed: 1.85,
          kind, // 'gold' | 'curse' | 'shield'
        });
      }
    }

    function remainingHandCount(p) {
      let n = 0;
      for (let i = 0; i < 5; i++) {
        if (p.hand[i]) n++;
      }
      return n;
    }

    // ---- Core Game Setup & Round Transitions ----
    function resetMatch(showTutorial = false) {
      particles = [];
      smokePuffs = [];
      flyingTokens = [];
      shockRings = [];
      callouts = [];

      state = {
        // Phases: 'bidding' | 'countdown' | 'flip' | 'resolve' | 'refill' | 'gameend' | 'matchover'
        phase: 'bidding',
        phaseTimer: 0,
        gameNum: 1,
        bidIndex: 0,
        handStage: 1, // 1 = classic [1,3,5,7,刺客], 2 = random special pool
        isSuddenDeath: false,
        prizeDeck: buildPrizeDeck(),
        currentPrize: 0,
        carryoverPot: 0,
        currentPot: 0,
        prizeFlip: 0,
        countdownBeat: 3,
        flipProgress: 0,
        revealCard1: null,
        revealCard2: null,
        lastOutcome: null,
        history: [], // 10 regular slots for current game
        gameWinner: 0,
        matchWinner: 0,
        hitStop: 0,
        shake: 0,
        time: 0,
        guideTimer: showTutorial ? 3.6 : 0,
        p1: makePlayer(1, 'P1 绯红伯爵', PAL.burgundy, PAL.burgundyBright, PAL.burgundyDeep, P1_LABELS),
        p2: makePlayer(2, 'P2 翡翠公爵', PAL.jadeMid, PAL.jadeBright, PAL.jadeDeep, P2_LABELS),
      };

      computeLayout();
      ctx.reportState('playing');
      ctx.reportScore(0);
      startNextBid(true);
      updateHud();
    }

    function startNewGame() {
      state.gameNum += 1;
      state.bidIndex = 0;
      state.handStage = 1;
      state.isSuddenDeath = false;
      state.prizeDeck = buildPrizeDeck();
      state.carryoverPot = 0;
      state.history = [];
      state.revealCard1 = null;
      state.revealCard2 = null;
      state.lastOutcome = null;
      state.gameWinner = 0;

      state.p1.gameScore = 0;
      state.p1.displayScore = 0;
      state.p1.hand = buildClassicHand();
      state.p1.committedSlot = -1;
      state.p1.sealSlide = 0;

      state.p2.gameScore = 0;
      state.p2.displayScore = 0;
      state.p2.hand = buildClassicHand();
      state.p2.committedSlot = -1;
      state.p2.sealSlide = 0;

      addCallout(`第 ${state.gameNum} 局开场!`, layout.stageCenterX, layout.prizeCenterY - 26, PAL.goldBright, 1.15, 1.1);
      startNextBid(false);
      updateHud();
    }

    function startNextBid(silentFirst = false) {
      state.p1.committedSlot = -1;
      state.p1.sealSlide = 0;
      state.p2.committedSlot = -1;
      state.p2.sealSlide = 0;
      state.revealCard1 = null;
      state.revealCard2 = null;
      state.lastOutcome = null;
      state.flipProgress = 0;

      if (state.isSuddenDeath) {
        state.currentPrize = 5;
        state.carryoverPot = 0;
        state.currentPot = 5;
      } else {
        state.bidIndex += 1;
        let rawPrize = state.prizeDeck[state.bidIndex - 1] ?? 4;
        // Guard against carryover + prize === 0 so every pot has clear positive or negative stakes
        if (state.carryoverPot + rawPrize === 0) {
          rawPrize = rawPrize < 0 ? rawPrize - 1 : rawPrize + 1;
        }
        state.currentPrize = rawPrize;
        state.currentPot = rawPrize + state.carryoverPot;
      }

      state.prizeFlip = 0;
      state.phase = 'bidding';
      state.phaseTimer = 0;
      updateHud();

      if (!silentFirst) {
        playPrizeReveal(state.currentPot);
      } else {
        ctx.audio.sfx('bell', 'default');
      }

      if (state.currentPot < 0) {
        spawnCurseSmoke(layout.stageCenterX, layout.prizeCenterY, 10);
      }
    }

    function commitSlot(player, slotIdx) {
      if (!state || state.phase !== 'bidding') return;
      if (player.committedSlot !== -1) return; // Already locked in
      if (!player.hand[slotIdx]) return; // Empty slot

      player.committedSlot = slotIdx;
      player.sealSlide = 0.01;
      playVelvetSlide();

      // Subtle particles ONLY at the center bidding mat, NEVER on the hand cross slot!
      const matX = player.id === 1
        ? layout.stageCenterX - layout.revealW * 0.68
        : layout.stageCenterX + layout.revealW * 0.68;
      spawnGoldBurst(matX, layout.duelCenterY, 7, PAL.gold, 110);

      if (state.p1.committedSlot !== -1 && state.p2.committedSlot !== -1) {
        state.phase = 'countdown';
        state.phaseTimer = 0.78;
        state.countdownBeat = 4; // Triggers beat 3 immediately in update
      }
    }

    // Complete duel evaluation matrix
    function evaluateDuel(c1, c2) {
      // 1. Mirror vs Mirror -> pure reflection tie
      if (c1.kind === 'mirror' && c2.kind === 'mirror') {
        return {
          winner: 0,
          headline: '双镜空照 · 平局!',
          detail: '双方魔镜互映抵消',
          callout: '双镜空照!',
          specialType: 'mirrorTie',
          mirrorCopy1: '镜',
          mirrorCopy2: '镜',
        };
      }
      // 2. P1 Mirror copies P2 & wins ties
      if (c1.kind === 'mirror') {
        return {
          winner: 1,
          headline: 'P1 魔镜复刻制胜!',
          detail: `魔镜复制 [${c2.title}] 并胜平局`,
          callout: '魔镜复刻!',
          specialType: 'mirror',
          mirrorCopy1: c2.label,
          mirrorCopy2: null,
        };
      }
      // 3. P2 Mirror copies P1 & wins ties
      if (c2.kind === 'mirror') {
        return {
          winner: 2,
          headline: 'P2 魔镜复刻制胜!',
          detail: `魔镜复制 [${c1.title}] 并胜平局`,
          callout: '魔镜复刻!',
          specialType: 'mirror',
          mirrorCopy1: null,
          mirrorCopy2: c1.label,
        };
      }
      // 4. Assassin vs Assassin -> tie
      if (c1.kind === 'assassin' && c2.kind === 'assassin') {
        return {
          winner: 0,
          headline: '暗影交锋 · 平局!',
          detail: '双刺客对撞不分胜负',
          callout: '双刺平手!',
          specialType: 'tie',
          mirrorCopy1: null,
          mirrorCopy2: null,
        };
      }
      // 5. P1 Assassin
      if (c1.kind === 'assassin') {
        if (c2.kind === 'num' && c2.value === 7) {
          return {
            winner: 1,
            headline: '刺客弑王 · 一击必杀!',
            detail: 'P1 刺客精准猎杀 P2 的 7!',
            callout: '刺客弑王!',
            specialType: 'assassinKill',
            mirrorCopy1: null,
            mirrorCopy2: null,
          };
        }
        const byZero = c2.value === 0;
        return {
          winner: 2,
          headline: byZero ? '零牌反杀刺客!' : '刺客失手落败!',
          detail: byZero ? '0 点识破刺客潜行!' : `${c2.title} 正面击溃刺客`,
          callout: byZero ? '零牌破刺!' : '刺客失手!',
          specialType: byZero ? 'zeroCounter' : 'normal',
          mirrorCopy1: null,
          mirrorCopy2: null,
        };
      }
      // 6. P2 Assassin
      if (c2.kind === 'assassin') {
        if (c1.kind === 'num' && c1.value === 7) {
          return {
            winner: 2,
            headline: '刺客弑王 · 一击必杀!',
            detail: 'P2 刺客精准猎杀 P1 的 7!',
            callout: '刺客弑王!',
            specialType: 'assassinKill',
            mirrorCopy1: null,
            mirrorCopy2: null,
          };
        }
        const byZero = c1.value === 0;
        return {
          winner: 1,
          headline: byZero ? '零牌反杀刺客!' : '刺客失手落败!',
          detail: byZero ? '0 点识破刺客潜行!' : `${c1.title} 正面击溃刺客`,
          callout: byZero ? '零牌破刺!' : '刺客失手!',
          specialType: byZero ? 'zeroCounter' : 'normal',
          mirrorCopy1: null,
          mirrorCopy2: null,
        };
      }

      // 7. Standard numeric comparison (Shield = 4, Zero = 0)
      if (c1.value > c2.value) {
        return {
          winner: 1,
          headline: `P1 点数压制 (${c1.value} > ${c2.value})`,
          detail: `${c1.title} 力压 ${c2.title}`,
          callout: null,
          specialType: 'normal',
          mirrorCopy1: null,
          mirrorCopy2: null,
        };
      }
      if (c2.value > c1.value) {
        return {
          winner: 2,
          headline: `P2 点数压制 (${c2.value} > ${c1.value})`,
          detail: `${c2.title} 力压 ${c1.title}`,
          callout: null,
          specialType: 'normal',
          mirrorCopy1: null,
          mirrorCopy2: null,
        };
      }
      return {
        winner: 0,
        headline: `同点平局 (${c1.value} = ${c2.value})`,
        detail: '点数相同，奖池滚存累计!',
        callout: '平局滚存!',
        specialType: 'tie',
        mirrorCopy1: null,
        mirrorCopy2: null,
      };
    }

    function resolveBid() {
      const c1 = state.revealCard1;
      const c2 = state.revealCard2;
      const duel = evaluateDuel(c1, c2);
      const pot = state.currentPot;

      let shieldBonusPlayer = 0;
      let summarySub = duel.detail;

      const p1ScorePos = { x: layout.p1CenterX, y: layout.arenaY + 28 };
      const p2ScorePos = { x: layout.p2CenterX, y: layout.arenaY + 28 };

      if (duel.winner === 0) {
        // Tie
        playTieChime();
        spawnShockRing(layout.stageCenterX, layout.duelCenterY, PAL.gold, 95);
        state.shake = 5;

        if (!state.isSuddenDeath && state.bidIndex < TOTAL_REGULAR_BIDS) {
          state.carryoverPot = pot;
          summarySub = `奖池 ${pot > 0 ? `+${pot}` : pot} 滚存至下一轮!`;
          addCallout(`平局! 奖池滚存 (${pot > 0 ? `+${pot}` : pot})`, layout.stageCenterX, layout.duelCenterY - 62, PAL.goldBright, 1.3);
        } else if (!state.isSuddenDeath) {
          state.carryoverPot = 0;
          summarySub = '第10轮平手，末轮奖池流拍!';
          addCallout('终局平手 · 流拍!', layout.stageCenterX, layout.duelCenterY - 62, PAL.ivory, 1.3);
        } else {
          state.carryoverPot = 0;
          summarySub = '加时赛平手，继续对决!';
          addCallout('加时平手!', layout.stageCenterX, layout.duelCenterY - 62, PAL.goldBright, 1.2);
        }
      } else {
        const winP = duel.winner === 1 ? state.p1 : state.p2;
        const loseP = duel.winner === 1 ? state.p2 : state.p1;
        const winCard = duel.winner === 1 ? c1 : c2;
        const loseCard = duel.winner === 1 ? c2 : c1;
        const winPos = duel.winner === 1 ? p1ScorePos : p2ScorePos;
        const losePos = duel.winner === 1 ? p2ScorePos : p1ScorePos;

        state.carryoverPot = 0;
        state.hitStop = 0.075;
        state.shake = duel.specialType === 'assassinKill' ? 12 : Math.abs(pot) >= 5 ? 9 : 6;

        if (duel.specialType === 'assassinKill') {
          winP.assassinKills += 1;
          playAssassinSlash();
          spawnGoldBurst(layout.stageCenterX, layout.duelCenterY, 26, PAL.burgundyBright, 270);
          spawnShockRing(layout.stageCenterX, layout.duelCenterY, PAL.burgundyBright, 130);
        } else if (duel.specialType === 'mirror') {
          playMirrorShimmer();
          spawnGoldBurst(layout.stageCenterX, layout.duelCenterY, 20, PAL.jadeBright, 220);
          spawnShockRing(layout.stageCenterX, layout.duelCenterY, PAL.jadeBright, 115);
        }

        if (pot > 0) {
          // Winner claims positive prize
          winP.gameScore += pot;
          winP.totalGold += pot;
          winP.scorePop = 1;

          const isCleverSteal = pot >= 4 && (
            winCard.kind === 'assassin' ||
            winCard.kind === 'mirror' ||
            winCard.value <= 3
          );
          if (isCleverSteal) {
            winP.bluffSteals += 1;
          }

          playGoldCoinClink(Math.min(4, Math.ceil(pot / 2) + 1));
          spawnGoldBurst(layout.stageCenterX, layout.prizeCenterY, 16 + pot * 3, PAL.goldBright, 230);
          spawnFlyingTokens(layout.stageCenterX, layout.prizeCenterY, winPos.x, winPos.y, Math.min(8, pot + 1), 'gold');

          const mainCall = duel.callout
            || (isCleverSteal ? `以小博大! +${pot}` : `${winP.id === 1 ? 'P1' : 'P2'} 夺标 +${pot}!`);
          addCallout(mainCall, layout.stageCenterX, layout.duelCenterY - 64, winP.brightColor, 1.3, 1.08);
          summarySub = `${winP.id === 1 ? 'P1' : 'P2'} 赢得 +${pot} 筹码`;
        } else {
          // Negative Curse: LOWER/losing bid takes the curse!
          loseP.gameScore += pot;
          loseP.totalGold += pot;
          loseP.scorePop = 1;
          winP.cursesDodged += 1;

          playCursePuff();
          spawnCurseSmoke(layout.stageCenterX, layout.prizeCenterY, 26);
          spawnFlyingTokens(layout.stageCenterX, layout.prizeCenterY, losePos.x, losePos.y, Math.abs(pot) + 2, 'curse');

          const mainCall = duel.callout || `厄运嫁祸! ${loseP.id === 1 ? 'P1' : 'P2'} ${pot}`;
          addCallout(mainCall, layout.stageCenterX, layout.duelCenterY - 64, PAL.curseBright, 1.35, 1.08);
          summarySub = `${winP.id === 1 ? 'P1' : 'P2'} 成功避祸 · ${loseP.id === 1 ? 'P1' : 'P2'} 吞下 ${pot}!`;
        }

        // Shield consolation: if loser played Shield, loser gets +1 consolation
        if (loseCard.kind === 'shield') {
          loseP.gameScore += 1;
          loseP.totalGold += 1;
          loseP.shieldBlocks += 1;
          loseP.scorePop = 1;
          shieldBonusPlayer = loseP.id;
          ctx.setTimeout(() => playShieldBell(), 140);
          spawnFlyingTokens(
            loseP.id === 1 ? layout.stageCenterX - layout.revealW * 0.68 : layout.stageCenterX + layout.revealW * 0.68,
            layout.duelCenterY,
            losePos.x,
            losePos.y,
            2,
            'shield'
          );
          addCallout('圣盾补偿 +1!', losePos.x, losePos.y + 42, PAL.goldBright, 1.25, 0.92);
          summarySub += ` (${loseP.id === 1 ? 'P1' : 'P2'} 圣盾+1)`;
        }
      }

      const record = {
        bidNum: state.bidIndex,
        pot,
        c1: cloneCard(c1),
        c2: cloneCard(c2),
        winner: duel.winner,
        headline: duel.headline,
        sub: summarySub,
        shieldBonusPlayer,
        mirrorCopy1: duel.mirrorCopy1,
        mirrorCopy2: duel.mirrorCopy2,
      };
      state.lastOutcome = record;

      if (!state.isSuddenDeath && state.bidIndex <= TOTAL_REGULAR_BIDS) {
        state.history.push(record);
      }

      state.phase = 'resolve';
      state.phaseTimer = 1.38;
    }

    function advanceAfterResolve() {
      // Check if we are in Sudden Death or completed all 10 regular bids
      if (state.isSuddenDeath || state.bidIndex >= TOTAL_REGULAR_BIDS) {
        if (state.p1.gameScore !== state.p2.gameScore) {
          // Decisive winner for this 10-prize game!
          const gWin = state.p1.gameScore > state.p2.gameScore ? state.p1 : state.p2;
          gWin.matchWins += 1;
          state.gameWinner = gWin.id;

          ctx.reportScore(Math.max(state.p1.matchWins, state.p2.matchWins));
          updateHud();

          spawnGoldBurst(layout.stageCenterX, layout.arenaY + layout.arenaH * 0.45, 36, PAL.goldBright, 300);

          if (gWin.matchWins >= getTargetScore()) {
            state.matchWinner = gWin.id;
            state.phase = 'matchover';
            state.phaseTimer = 0;
            ctx.reportState('won');
            ctx.audio.sfx('win', 'default');
          } else {
            state.phase = 'gameend';
            state.phaseTimer = 2.05;
            ctx.audio.sfx('win', 'default');
            addCallout(
              `${gWin.id === 1 ? 'P1' : 'P2'} 拿下第 ${state.gameNum} 局!`,
              layout.stageCenterX,
              layout.prizeCenterY,
              gWin.brightColor,
              1.6,
              1.18
            );
          }
          return;
        }

        // Tied total game score after 10 bids -> Sudden Death!
        state.isSuddenDeath = true;
        if (remainingHandCount(state.p1) === 0 || remainingHandCount(state.p2) === 0) {
          state.p1.hand = buildClassicHand();
          state.p2.hand = buildClassicHand();
        }
        playRefillFanfare();
        addCallout('总分战平 · 加时一牌定胜负!', layout.stageCenterX, layout.prizeCenterY - 24, PAL.goldBright, 1.5, 1.12);
        startNextBid(false);
        return;
      }

      // After Bid 5, hands are empty -> Refill with new random special hand!
      if (state.bidIndex === 5 && remainingHandCount(state.p1) === 0) {
        const specialHand = buildSpecialHand();
        state.p1.hand = specialHand.map(cloneCard);
        state.p2.hand = specialHand.map(cloneCard);
        state.handStage = 2;
        state.phase = 'refill';
        state.phaseTimer = 1.12;
        playRefillFanfare();
        spawnGoldBurst(layout.p1CenterX, layout.crossCenterY, 22, PAL.goldBright, 210);
        spawnGoldBurst(layout.p2CenterX, layout.crossCenterY, 22, PAL.goldBright, 210);
        addCallout('✦ 秘术新牌入场 ✦', layout.stageCenterX, layout.prizeCenterY, PAL.goldBright, 1.2, 1.15);
        return;
      }

      startNextBid(false);
    }

    // ---- Main Update Loop ----
    function update(dt) {
      if (!state) return;
      state.time += dt;

      if (state.guideTimer > 0) {
        state.guideTimer = Math.max(0, state.guideTimer - dt);
      }

      // Ambient motes
      for (const m of motes) {
        m.y += m.vy * dt;
        m.x += (m.vx + Math.sin(state.time * 1.3 + m.phase) * 5) * dt;
        if (m.y < -8) {
          m.y = H + 8;
          m.x = Math.random() * W;
        }
        if (m.x < -10) m.x = W + 10;
        if (m.x > W + 10) m.x = -10;
      }

      // Ambient purple wisps when a curse is on the pedestal
      if (
        state.currentPot < 0 &&
        (state.phase === 'bidding' || state.phase === 'countdown') &&
        Math.random() < dt * 9
      ) {
        smokePuffs.push({
          x: layout.stageCenterX + (Math.random() - 0.5) * layout.prizeW * 0.7,
          y: layout.prizeCenterY + (Math.random() - 0.5) * layout.prizeH * 0.4,
          vx: (Math.random() - 0.5) * 18,
          vy: -22 - Math.random() * 26,
          r: 6 + Math.random() * 9,
          vr: 10 + Math.random() * 14,
          life: 0.65,
          maxLife: 0.65,
          color: PAL.curseSmoke,
        });
      }

      // Particles & tokens always animate smoothly
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.rot += p.vrot * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += s.vr * dt;
        s.life -= dt;
        if (s.life <= 0) smokePuffs.splice(i, 1);
      }

      for (let i = shockRings.length - 1; i >= 0; i--) {
        const r = shockRings[i];
        r.life -= dt;
        const p = 1 - Math.max(0, r.life) / r.maxLife;
        r.r = lerp(12, r.maxR, 1 - Math.pow(1 - p, 2));
        if (r.life <= 0) shockRings.splice(i, 1);
      }

      for (let i = flyingTokens.length - 1; i >= 0; i--) {
        const tk = flyingTokens[i];
        tk.t += dt * tk.speed;
        if (tk.t >= 1) {
          spawnGoldBurst(
            tk.toX,
            tk.toY,
            4,
            tk.kind === 'curse' ? PAL.curseBright : PAL.goldBright,
            90
          );
          flyingTokens.splice(i, 1);
        }
      }

      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.y += co.vy * dt;
        co.vy *= Math.pow(0.25, dt);
        co.life -= dt;
        if (co.life <= 0) callouts.splice(i, 1);
      }

      // Smooth score roll & badge animations
      for (const pl of [state.p1, state.p2]) {
        pl.displayScore = lerp(pl.displayScore, pl.gameScore, clamp(dt * 12, 0, 1));
        if (Math.abs(pl.displayScore - pl.gameScore) < 0.03) pl.displayScore = pl.gameScore;
        if (pl.committedSlot !== -1 && pl.sealSlide < 1) {
          pl.sealSlide = Math.min(1, pl.sealSlide + dt * 5.2);
        }
        if (pl.scorePop > 0) {
          pl.scorePop = Math.max(0, pl.scorePop - dt * 2.8);
        }
      }

      if (state.prizeFlip < 1) {
        state.prizeFlip = Math.min(1, state.prizeFlip + dt * 3.4);
      }

      state.shake = Math.max(0, state.shake - dt * 34);

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      // State Machine
      if (state.phase === 'countdown') {
        state.phaseTimer -= dt;
        const beat = Math.max(1, Math.ceil(state.phaseTimer / 0.26));
        if (beat < state.countdownBeat && beat >= 1 && beat <= 3) {
          state.countdownBeat = beat;
          playCountdownBeat(beat);
          state.shake = 2.5 + (3 - beat) * 1.2;
          spawnShockRing(layout.stageCenterX, layout.duelCenterY, PAL.gold, 70 + (3 - beat) * 18);
        }
        if (state.phaseTimer <= 0) {
          // Lock & remove cards from hands ONLY NOW when both reveal simultaneously!
          const s1 = state.p1.committedSlot;
          const s2 = state.p2.committedSlot;
          state.revealCard1 = state.p1.hand[s1];
          state.revealCard2 = state.p2.hand[s2];
          state.p1.hand[s1] = null;
          state.p2.hand[s2] = null;

          state.phase = 'flip';
          state.phaseTimer = 0.28;
          state.flipProgress = 0;
          playCardFlipSnap();
        }
      } else if (state.phase === 'flip') {
        state.phaseTimer -= dt;
        state.flipProgress = clamp(1 - state.phaseTimer / 0.28, 0, 1);
        if (state.phaseTimer <= 0) {
          state.flipProgress = 1;
          resolveBid();
        }
      } else if (state.phase === 'resolve') {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          advanceAfterResolve();
        }
      } else if (state.phase === 'refill') {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          startNextBid(false);
        }
      } else if (state.phase === 'gameend') {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          startNewGame();
        }
      }
    }

    // ---- Procedural Art Deco Drawing Helpers ----
    function drawRoundRect(x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr);
      c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr);
      c.arcTo(x, y, x + w, y, rr);
      c.closePath();
    }

    function drawChamferRect(x, y, w, h, cut) {
      const k = Math.min(cut, w * 0.35, h * 0.35);
      c.beginPath();
      c.moveTo(x + k, y);
      c.lineTo(x + w - k, y);
      c.lineTo(x + w, y + k);
      c.lineTo(x + w, y + h - k);
      c.lineTo(x + w - k, y + h);
      c.lineTo(x + k, y + h);
      c.lineTo(x, y + h - k);
      c.lineTo(x, y + k);
      c.closePath();
    }

    function drawDiamond(cx, cy, rx, ry) {
      c.beginPath();
      c.moveTo(cx, cy - ry);
      c.lineTo(cx + rx, cy);
      c.lineTo(cx, cy + ry);
      c.lineTo(cx - rx, cy);
      c.closePath();
    }

    // Art Deco stepped ziggurat corner flourishes
    function drawDecoCorners(x, y, w, h, size = 12, color = PAL.gold) {
      c.save();
      c.strokeStyle = color;
      c.lineWidth = 1.3;
      const corners = [
        [x, y, 1, 1],
        [x + w, y, -1, 1],
        [x, y + h, 1, -1],
        [x + w, y + h, -1, -1],
      ];
      for (const [cx, cy, sx, sy] of corners) {
        c.beginPath();
        c.moveTo(cx + sx * size, cy);
        c.lineTo(cx + sx * 4, cy);
        c.lineTo(cx + sx * 4, cy + sy * 4);
        c.lineTo(cx, cy + sy * 4);
        c.lineTo(cx, cy + sy * size);
        c.stroke();
      }
      c.restore();
    }

    // ---- Background: Art Deco Black-Lacquer & Gold Sunburst Casino ----
    function drawArtDecoCasino() {
      // Deep black lacquer gradient
      const bg = c.createRadialGradient(
        layout.stageCenterX,
        layout.prizeCenterY + 50,
        30,
        layout.stageCenterX,
        H * 0.5,
        Math.max(W, H) * 0.85
      );
      bg.addColorStop(0, '#1c1518');
      bg.addColorStop(0.45, '#100f12');
      bg.addColorStop(1, PAL.obsidian);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Gold sunburst rays radiating from central prize pedestal
      c.save();
      c.translate(layout.stageCenterX, layout.prizeCenterY + 36);
      const rayCount = 28;
      const maxRayR = Math.max(W, H) * 0.9;
      for (let i = 0; i < rayCount; i++) {
        const a = (i / rayCount) * Math.PI * 2 + state.time * 0.012;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(Math.cos(a - 0.016) * maxRayR, Math.sin(a - 0.016) * maxRayR);
        c.lineTo(Math.cos(a + 0.016) * maxRayR, Math.sin(a + 0.016) * maxRayR);
        c.closePath();
        c.fillStyle = i % 2 === 0 ? 'rgba(212, 175, 55, 0.032)' : 'rgba(127, 29, 29, 0.025)';
        c.fill();
      }
      c.restore();

      // Subtle Art Deco fan / chevron wallpaper lattice
      c.save();
      c.strokeStyle = 'rgba(212, 175, 55, 0.045)';
      c.lineWidth = 1;
      const step = 72;
      for (let gx = 0; gx < W + step; gx += step) {
        for (let gy = 0; gy < H + step; gy += step) {
          const ox = (Math.floor(gy / step) % 2) * (step * 0.5);
          c.beginPath();
          c.moveTo(gx + ox - 20, gy);
          c.lineTo(gx + ox, gy - 16);
          c.lineTo(gx + ox + 20, gy);
          c.stroke();
        }
      }
      c.restore();

      // Main Casino Table Frame (left of right codex)
      const tx = layout.tableX;
      const ty = layout.arenaY;
      const tw = layout.tableW;
      const th = layout.arenaH;

      drawChamferRect(tx, ty, tw, th, 14);
      const feltGrad = c.createLinearGradient(tx, ty, tx + tw, ty + th);
      feltGrad.addColorStop(0, 'rgba(30, 12, 15, 0.72)');
      feltGrad.addColorStop(0.5, 'rgba(14, 14, 17, 0.88)');
      feltGrad.addColorStop(1, 'rgba(13, 35, 33, 0.62)');
      c.fillStyle = feltGrad;
      c.fill();
      c.strokeStyle = 'rgba(212, 175, 55, 0.42)';
      c.lineWidth = 1.6;
      c.stroke();

      drawChamferRect(tx + 5, ty + 5, tw - 10, th - 10, 11);
      c.strokeStyle = 'rgba(212, 175, 55, 0.16)';
      c.lineWidth = 1;
      c.stroke();
      drawDecoCorners(tx + 8, ty + 8, tw - 16, th - 16, 16, 'rgba(212, 175, 55, 0.55)');

      // Burgundy velvet center auction pit arch
      const pitW = clamp((layout.p2CenterX - layout.p1CenterX) - layout.cardW * 3 - layout.cardGap * 2 - 16, 170, 390);
      const pitX = layout.stageCenterX - pitW * 0.5;
      drawChamferRect(pitX, ty + 12, pitW, th - 24, 14);
      const pitGrad = c.createLinearGradient(pitX, ty + 12, pitX, ty + th - 12);
      pitGrad.addColorStop(0, 'rgba(92, 19, 22, 0.45)');
      pitGrad.addColorStop(0.5, 'rgba(28, 10, 14, 0.58)');
      pitGrad.addColorStop(1, 'rgba(65, 14, 18, 0.42)');
      c.fillStyle = pitGrad;
      c.fill();
      c.strokeStyle = 'rgba(212, 175, 55, 0.28)';
      c.lineWidth = 1.1;
      c.stroke();

      // Floating golden dust motes
      for (const m of motes) {
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fillStyle = `rgba(247, 223, 139, ${m.alpha})`;
        c.fill();
      }
    }

    // ---- Top Header (Strictly keeping x > W - 190, y < 56 EMPTY!) ----
    function drawTopHeader() {
      const maxRight = Math.min(layout.rightX + layout.rightW, W - 198);
      const barX = layout.tableX;
      const barY = 9;
      const barW = Math.max(300, maxRight - barX);
      const barH = 42;

      drawChamferRect(barX, barY, barW, barH, 9);
      const g = c.createLinearGradient(barX, barY, barX + barW, barY);
      g.addColorStop(0, 'rgba(68, 16, 20, 0.9)');
      g.addColorStop(0.5, 'rgba(18, 18, 22, 0.95)');
      g.addColorStop(1, 'rgba(14, 58, 54, 0.9)');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.4;
      c.stroke();

      const midX = barX + barW * 0.5;
      const cy = barY + barH * 0.5;
      const target = getTargetScore();

      // Center Match Score plaque
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldBright;
      c.font = '900 18px Georgia, "PingFang SC", serif';
      c.fillText(`P1  ${state.p1.matchWins}  :  ${state.p2.matchWins}  P2`, midX, cy - 1);

      // Left info: Match target & crowns
      const sideCap = Math.max(85, barW * 0.31);
      c.textAlign = 'left';
      c.fillStyle = PAL.ivory;
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.fillText(`⚜ 暗标竞拍 · 先胜 ${target} 局夺冠`, barX + 14, cy, sideCap);

      // Right info inside safe header: Current Game & Bid Counter
      c.textAlign = 'right';
      c.fillStyle = PAL.goldPale;
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      const roundInfo = state.isSuddenDeath
        ? `⚡ 第 ${state.gameNum} 局 · 加时一牌定胜负`
        : `第 ${state.gameNum} 局 · 拍品 ${state.bidIndex}/${TOTAL_REGULAR_BIDS}`;
      c.fillText(roundInfo, barX + barW - 14, cy, sideCap);
    }

    // ---- Bespoke Procedural Card Art ----
    function drawCardEmblem(card, cx, cy, r) {
      c.save();
      if (card.kind === 'assassin') {
        // Ornate Art Deco Stiletto Dagger piercing a crimson diamond
        drawDiamond(cx, cy, r * 0.78, r * 0.78);
        c.fillStyle = 'rgba(220, 38, 38, 0.22)';
        c.fill();
        c.strokeStyle = PAL.burgundyBright;
        c.lineWidth = 1.3;
        c.stroke();

        // Dagger blade
        c.beginPath();
        c.moveTo(cx, cy + r * 0.88);
        c.lineTo(cx - r * 0.19, cy - r * 0.22);
        c.lineTo(cx, cy - r * 0.42);
        c.lineTo(cx + r * 0.19, cy - r * 0.22);
        c.closePath();
        const bladeG = c.createLinearGradient(cx - r * 0.2, cy, cx + r * 0.2, cy);
        bladeG.addColorStop(0, PAL.goldPale);
        bladeG.addColorStop(0.5, PAL.gold);
        bladeG.addColorStop(1, PAL.burgundyBright);
        c.fillStyle = bladeG;
        c.fill();

        // Crossguard & pommel
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(cx - r * 0.46, cy - r * 0.26);
        c.lineTo(cx + r * 0.46, cy - r * 0.26);
        c.moveTo(cx, cy - r * 0.26);
        c.lineTo(cx, cy - r * 0.78);
        c.stroke();
        drawDiamond(cx, cy - r * 0.82, r * 0.14, r * 0.14);
        c.fillStyle = PAL.burgundyBright;
        c.fill();
      } else if (card.kind === 'shield') {
        // Stepped Art Deco Golden Aegis Shield
        c.beginPath();
        c.moveTo(cx, cy - r * 0.82);
        c.lineTo(cx + r * 0.68, cy - r * 0.54);
        c.lineTo(cx + r * 0.58, cy + r * 0.18);
        c.quadraticCurveTo(cx + r * 0.3, cy + r * 0.68, cx, cy + r * 0.88);
        c.quadraticCurveTo(cx - r * 0.3, cy + r * 0.68, cx - r * 0.58, cy + r * 0.18);
        c.lineTo(cx - r * 0.68, cy - r * 0.54);
        c.closePath();
        const sg = c.createLinearGradient(cx, cy - r * 0.8, cx, cy + r * 0.85);
        sg.addColorStop(0, PAL.goldPale);
        sg.addColorStop(0.5, PAL.gold);
        sg.addColorStop(1, PAL.goldDeep);
        c.fillStyle = sg;
        c.fill();
        c.strokeStyle = PAL.ivory;
        c.lineWidth = 1.4;
        c.stroke();

        // Inner chevron & "4"
        c.fillStyle = PAL.obsidian;
        c.font = `900 ${Math.max(11, Math.round(r * 0.92))}px Georgia, serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('4', cx, cy + 1);
      } else if (card.kind === 'mirror') {
        // Octagonal Art Deco Vanity Mirror with reflection rays
        drawChamferRect(cx - r * 0.62, cy - r * 0.8, r * 1.24, r * 1.6, r * 0.28);
        const mg = c.createLinearGradient(cx - r * 0.6, cy - r * 0.8, cx + r * 0.6, cy + r * 0.8);
        mg.addColorStop(0, '#ecfeff');
        mg.addColorStop(0.45, PAL.jadeBright);
        mg.addColorStop(1, '#0f766e');
        c.fillStyle = mg;
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 1.8;
        c.stroke();

        // Diagonal reflection sheen lines
        c.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(cx - r * 0.34, cy + r * 0.42);
        c.lineTo(cx + r * 0.34, cy - r * 0.42);
        c.moveTo(cx - r * 0.08, cy + r * 0.48);
        c.lineTo(cx + r * 0.4, cy - r * 0.12);
        c.stroke();
      } else if (card.kind === 'zero') {
        // Hollow Obsidian & Antique Silver Eclipse Ring
        c.beginPath();
        c.arc(cx, cy, r * 0.64, 0, Math.PI * 2);
        c.strokeStyle = PAL.ivoryDim;
        c.lineWidth = 2.6;
        c.stroke();
        c.beginPath();
        c.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(212, 175, 55, 0.45)';
        c.lineWidth = 1.2;
        c.stroke();
      } else {
        // Numeric Cards (1..7): Sunburst halo for 7 + Art Deco numeral
        if (card.value === 7) {
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            c.beginPath();
            c.moveTo(cx + Math.cos(a) * r * 0.45, cy + Math.sin(a) * r * 0.45);
            c.lineTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88);
            c.strokeStyle = 'rgba(247, 223, 139, 0.45)';
            c.lineWidth = 1.4;
            c.stroke();
          }
        }
        drawDiamond(cx, cy, r * 0.72, r * 0.78);
        c.fillStyle = card.value >= 6 ? 'rgba(212, 175, 55, 0.2)' : 'rgba(212, 175, 55, 0.09)';
        c.fill();
        c.strokeStyle = card.value === 7 ? PAL.goldBright : 'rgba(212, 175, 55, 0.55)';
        c.lineWidth = 1.2;
        c.stroke();

        c.fillStyle = card.value === 7 ? PAL.goldPale : PAL.ivory;
        c.font = `900 ${Math.max(15, Math.round(r * 1.25))}px Georgia, serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(card.label, cx, cy + 1);
      }
      c.restore();
    }

    function drawCardFace(card, x, y, w, h, playerTheme, opts = {}) {
      c.save();
      drawRoundRect(x, y, w, h, 7);
      const bg = c.createLinearGradient(x, y, x, y + h);
      if (card.kind === 'assassin') {
        bg.addColorStop(0, '#2a0d11');
        bg.addColorStop(1, '#12080a');
      } else if (card.kind === 'mirror') {
        bg.addColorStop(0, '#0f2928');
        bg.addColorStop(1, '#0a1617');
      } else if (card.kind === 'shield') {
        bg.addColorStop(0, '#29200c');
        bg.addColorStop(1, '#141008');
      } else {
        bg.addColorStop(0, '#1c1b22');
        bg.addColorStop(1, '#0e0e12');
      }
      c.fillStyle = bg;
      c.fill();

      // Gold foil outer & inner bevels
      c.strokeStyle = card.value === 7 || card.kind === 'shield' ? PAL.goldBright : PAL.gold;
      c.lineWidth = opts.isReveal ? 2.1 : 1.5;
      c.stroke();

      drawRoundRect(x + 3.5, y + 3.5, w - 7, h - 7, 4.5);
      c.strokeStyle = 'rgba(212, 175, 55, 0.34)';
      c.lineWidth = 0.9;
      c.stroke();

      // Top-left corner pip
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillStyle = card.accent || PAL.goldBright;
      const pipFont = clamp(Math.round(w * 0.21), 10, 15);
      c.font = `900 ${pipFont}px Georgia, "PingFang SC", serif`;
      c.fillText(card.label, x + 6, y + 5);

      // Keycap badge in top-right if shown on hand cross
      if (opts.keyLabel) {
        const kw = clamp(Math.round(w * 0.31), 15, 22);
        const kh = kw;
        const kx = x + w - kw - 5;
        const ky = y + 4.5;
        drawRoundRect(kx, ky, kw, kh, 4);
        c.fillStyle = playerTheme;
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 1.1;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.white;
        c.font = `900 ${clamp(Math.round(kw * 0.62), 10, 13)}px system-ui, sans-serif`;
        c.fillText(opts.keyLabel, kx + kw * 0.5, ky + kh * 0.5 + 0.5);
      }

      // Center procedural emblem
      const emblemR = Math.min(w * 0.33, h * 0.25);
      drawCardEmblem(card, x + w * 0.5, y + h * 0.49, emblemR);

      // Bottom card title
      c.textAlign = 'center';
      c.textBaseline = 'bottom';
      c.fillStyle = PAL.ivory;
      const titleSize = clamp(Math.round(w * 0.175), 9, 13);
      c.font = `800 ${titleSize}px "PingFang SC", system-ui, sans-serif`;
      const bottomText = opts.mirrorCopied
        ? `镜→${opts.mirrorCopied}`
        : card.title;
      c.fillText(bottomText, x + w * 0.5, y + h - 5, Math.max(24, w - 8));

      c.restore();
    }

    function drawCardBack(x, y, w, h, playerColor, sealed = true) {
      c.save();
      drawRoundRect(x, y, w, h, 7);
      const g = c.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#1b1719');
      g.addColorStop(0.5, '#0e0d10');
      g.addColorStop(1, '#1d1612');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.stroke();

      drawRoundRect(x + 4, y + 4, w - 8, h - 8, 4);
      c.strokeStyle = 'rgba(212, 175, 55, 0.45)';
      c.lineWidth = 1;
      c.stroke();

      // Art Deco geometric fan lattice on card back
      c.save();
      c.beginPath();
      drawRoundRect(x + 5, y + 5, w - 10, h - 10, 3);
      c.clip();
      c.strokeStyle = 'rgba(212, 175, 55, 0.22)';
      c.lineWidth = 1;
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      for (let r = 10; r < h; r += 11) {
        drawDiamond(cx, cy, r * 0.65, r * 0.9);
        c.stroke();
      }
      c.restore();

      // Wax seal medallion in center
      if (sealed) {
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;
        const sr = Math.min(w, h) * 0.23;
        c.beginPath();
        c.arc(cx, cy, sr + 2.5, 0, Math.PI * 2);
        c.fillStyle = PAL.gold;
        c.fill();
        c.beginPath();
        c.arc(cx, cy, sr, 0, Math.PI * 2);
        c.fillStyle = playerColor;
        c.fill();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.goldPale;
        c.font = `900 ${Math.max(10, Math.round(sr * 1.05))}px "PingFang SC", serif`;
        c.fillText('封', cx, cy + 0.5);
      }
      c.restore();
    }

    // ---- Player Cross Hand Zone (Open Info, ZERO Selection Highlight!) ----
    function drawPlayerSanctum(player, centerX) {
      const cw = layout.cardW;
      const ch = layout.cardH;
      const gap = layout.cardGap;
      const crossY = layout.crossCenterY;

      // Player Score Plaque at top of sanctum
      const plaqueW = cw * 3 + gap * 2 + 12;
      const plaqueH = clamp(Math.round(layout.arenaH * 0.115), 42, 54);
      const plaqueX = centerX - plaqueW * 0.5;
      const plaqueY = layout.arenaY + 10;

      drawChamferRect(plaqueX, plaqueY, plaqueW, plaqueH, 8);
      const pg = c.createLinearGradient(plaqueX, plaqueY, plaqueX + plaqueW, plaqueY);
      pg.addColorStop(0, player.deepColor);
      pg.addColorStop(1, 'rgba(18, 18, 23, 0.95)');
      c.fillStyle = pg;
      c.fill();
      c.strokeStyle = player.scorePop > 0.05 ? PAL.goldBright : 'rgba(212, 175, 55, 0.5)';
      c.lineWidth = player.scorePop > 0.05 ? 2.2 : 1.3;
      c.stroke();

      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.ivory;
      c.font = '800 13px "PingFang SC", system-ui, sans-serif';
      c.fillText(player.name, plaqueX + 12, plaqueY + plaqueH * 0.36, Math.max(60, plaqueW - 72));

      // Match win crown pips
      const target = getTargetScore();
      const maxDots = Math.min(target, 7);
      for (let i = 0; i < maxDots; i++) {
        const dx = plaqueX + 16 + i * 13;
        const dy = plaqueY + plaqueH * 0.74;
        drawDiamond(dx, dy, 4.2, 4.2);
        c.fillStyle = i < player.matchWins ? PAL.goldBright : 'rgba(212, 175, 55, 0.18)';
        c.fill();
        c.strokeStyle = 'rgba(212, 175, 55, 0.55)';
        c.lineWidth = 0.9;
        c.stroke();
      }
      if (target > 7) {
        c.fillStyle = PAL.goldPale;
        c.font = '700 10px system-ui, sans-serif';
        c.fillText(`${player.matchWins}/${target}`, plaqueX + 16 + maxDots * 13 + 4, plaqueY + plaqueH * 0.74);
      }

      // Current Game Points (big Art Deco gold number)
      const scoreVal = Math.round(player.displayScore);
      c.save();
      const popScale = 1 + player.scorePop * 0.22;
      c.translate(plaqueX + plaqueW - 14, plaqueY + plaqueH * 0.5);
      c.scale(popScale, popScale);
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      c.fillStyle = scoreVal < 0 ? PAL.curseBright : PAL.goldBright;
      c.font = '900 22px Georgia, serif';
      c.fillText(`${scoreVal > 0 ? `+${scoreVal}` : scoreVal}`, 0, 1);
      c.restore();

      // Subtle golden cross lines connecting the 5 slots
      c.save();
      c.strokeStyle = 'rgba(212, 175, 55, 0.2)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(centerX - (cw + gap), crossY);
      c.lineTo(centerX + (cw + gap), crossY);
      c.moveTo(centerX, crossY - (ch + gap));
      c.lineTo(centerX, crossY + (ch + gap));
      c.stroke();
      c.restore();

      // Draw all 5 cross slots!
      // CRITICAL: Never visually distinguish player.committedSlot during bidding/countdown!
      const refillScale = state.phase === 'refill'
        ? clamp(1 - state.phaseTimer / 1.12, 0, 1)
        : 1;

      for (let i = 0; i < 5; i++) {
        const off = SLOT_OFFSETS[i];
        const sx = centerX + off.dx * (cw + gap) - cw * 0.5;
        const sy = crossY + off.dy * (ch + gap) - ch * 0.5;
        const card = player.hand[i];
        const keyLabel = player.labels[i];

        if (!card) {
          // Discarded / Empty recessed velvet socket
          drawRoundRect(sx, sy, cw, ch, 7);
          c.fillStyle = 'rgba(10, 10, 13, 0.72)';
          c.fill();
          c.setLineDash([4, 3]);
          c.strokeStyle = 'rgba(212, 175, 55, 0.2)';
          c.lineWidth = 1.1;
          c.stroke();
          c.setLineDash([]);

          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = 'rgba(191, 181, 162, 0.32)';
          c.font = '800 12px system-ui, sans-serif';
          c.fillText(keyLabel, sx + cw * 0.5, sy + ch * 0.42);
          c.font = '700 10px "PingFang SC", system-ui, sans-serif';
          c.fillText('已出', sx + cw * 0.5, sy + ch * 0.64);
        } else {
          c.save();
          if (refillScale < 1) {
            const delay = i * 0.1;
            const localT = clamp((refillScale - delay) / 0.6, 0, 1);
            const ease = 1 - Math.pow(1 - localT, 3);
            c.translate(sx + cw * 0.5, sy + ch * 0.5);
            c.scale(Math.max(0.01, ease), Math.max(0.01, ease));
            c.translate(-(sx + cw * 0.5), -(sy + ch * 0.5));
          }
          drawCardFace(card, sx, sy, cw, ch, player.themeColor, {
            keyLabel,
            isReveal: false,
          });
          c.restore();
        }
      }

      // Bottom Secret Commit Status Badge ("等待暗选..." vs "✓ 已出牌")
      const statusW = cw * 3 + gap * 2;
      const statusH = 28;
      const statusX = centerX - statusW * 0.5;
      const statusY = layout.arenaY + layout.arenaH - statusH - 10;
      const committed = player.committedSlot !== -1 && (state.phase === 'bidding' || state.phase === 'countdown');

      drawRoundRect(statusX, statusY, statusW, statusH, 6);
      if (committed) {
        c.fillStyle = player.themeColor;
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 1.6;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.goldPale;
        c.font = '900 13px "PingFang SC", system-ui, sans-serif';
        c.fillText('✓ 已出牌 (暗标锁定)', centerX, statusY + statusH * 0.5 + 0.5);
      } else if (state.phase === 'bidding') {
        c.fillStyle = 'rgba(20, 20, 26, 0.86)';
        c.fill();
        c.strokeStyle = 'rgba(212, 175, 55, 0.32)';
        c.lineWidth = 1.1;
        c.stroke();

        const pulse = 0.65 + 0.35 * Math.sin(state.time * 4.2);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = `rgba(246, 240, 226, ${pulse})`;
        c.font = '700 12px "PingFang SC", system-ui, sans-serif';
        const keysHint = player.id === 1 ? 'W/A/S/D/F' : 'I/J/K/L/O';
        c.fillText(`请按 ${keysHint} 秘密选牌…`, centerX, statusY + statusH * 0.5 + 0.5);
      } else {
        c.fillStyle = 'rgba(18, 18, 24, 0.72)';
        c.fill();
        c.strokeStyle = 'rgba(212, 175, 55, 0.2)';
        c.lineWidth = 1;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.ivoryDim;
        c.font = '700 11px "PingFang SC", system-ui, sans-serif';
        c.fillText(`本轮剩余手牌: ${remainingHandCount(player)} / 5`, centerX, statusY + statusH * 0.5 + 0.5);
      }
    }

    // ---- Center Stage: Prize Pedestal & Simultaneous 3D Reveal Arena ----
    function drawPrizeCard() {
      const cx = layout.stageCenterX;
      const cy = layout.prizeCenterY;
      const pw = layout.prizeW;
      const ph = layout.prizeH;
      const pot = state.currentPot;
      const isCurse = pot < 0;

      // Ornate Sunburst Halo behind Prize
      c.save();
      c.translate(cx, cy);
      const haloR = pw * 0.76 + Math.sin(state.time * 3) * 2.5;
      const haloG = c.createRadialGradient(0, 0, pw * 0.2, 0, 0, haloR * 1.25);
      if (isCurse) {
        haloG.addColorStop(0, 'rgba(168, 85, 247, 0.38)');
        haloG.addColorStop(1, 'rgba(46, 16, 69, 0)');
      } else {
        haloG.addColorStop(0, 'rgba(247, 223, 139, 0.35)');
        haloG.addColorStop(1, 'rgba(212, 175, 55, 0)');
      }
      c.fillStyle = haloG;
      c.beginPath();
      c.arc(0, 0, haloR * 1.25, 0, Math.PI * 2);
      c.fill();

      // 3D Flip-in scaleX
      const flipAngle = (1 - state.prizeFlip) * Math.PI * 0.5;
      const sx = Math.max(0.06, Math.cos(flipAngle));
      c.scale(sx, 1);

      const x = -pw * 0.5;
      const y = -ph * 0.5;
      drawChamferRect(x, y, pw, ph, 10);
      const cg = c.createLinearGradient(x, y, x, y + ph);
      if (isCurse) {
        cg.addColorStop(0, '#3b1259');
        cg.addColorStop(0.55, '#1d092e');
        cg.addColorStop(1, '#12051c');
      } else if (pot >= 5) {
        cg.addColorStop(0, '#4f1217');
        cg.addColorStop(0.5, '#2b1808');
        cg.addColorStop(1, '#171109');
      } else {
        cg.addColorStop(0, '#2a2212');
        cg.addColorStop(1, '#12100c');
      }
      c.fillStyle = cg;
      c.fill();
      c.strokeStyle = isCurse ? PAL.curseBright : PAL.goldBright;
      c.lineWidth = 2.4;
      c.stroke();

      drawChamferRect(x + 4.5, y + 4.5, pw - 9, ph - 9, 7);
      c.strokeStyle = isCurse ? 'rgba(192, 132, 252, 0.4)' : 'rgba(247, 223, 139, 0.45)';
      c.lineWidth = 1;
      c.stroke();

      // Top label
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.fillStyle = isCurse ? PAL.curseBright : PAL.goldPale;
      c.font = `800 ${clamp(Math.round(pw * 0.14), 10, 12)}px "PingFang SC", sans-serif`;
      c.fillText(
        state.isSuddenDeath ? '决胜金杯' : isCurse ? '☠ 厄运诅咒' : pot >= 5 ? '♛ 皇家大奖' : '✦ 黄金拍品',
        0,
        y + 8
      );

      // Center Jewel / Chalice Icon + Big Pot Number
      if (isCurse) {
        // Poison Art Deco Chalice / Diamond
        drawDiamond(0, -4, pw * 0.28, ph * 0.21);
        c.fillStyle = 'rgba(168, 85, 247, 0.28)';
        c.fill();
        c.strokeStyle = PAL.curseBright;
        c.lineWidth = 1.4;
        c.stroke();
      } else {
        drawDiamond(0, -4, pw * 0.3, ph * 0.22);
        c.fillStyle = 'rgba(212, 175, 55, 0.22)';
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 1.4;
        c.stroke();
      }

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = isCurse ? '#f3e8ff' : PAL.goldPale;
      c.font = `900 ${clamp(Math.round(pw * 0.39), 24, 36)}px Georgia, serif`;
      c.fillText(pot > 0 ? `+${pot}` : `${pot}`, 0, -2);

      // Carryover stack indicator inside card bottom
      c.textBaseline = 'bottom';
      if (state.carryoverPot !== 0) {
        c.fillStyle = PAL.goldBright;
        c.font = '800 10px "PingFang SC", sans-serif';
        const baseStr = state.currentPrize > 0 ? `+${state.currentPrize}` : `${state.currentPrize}`;
        const carryStr = state.carryoverPot > 0 ? `+${state.carryoverPot}` : `${state.carryoverPot}`;
        c.fillText(`(${baseStr} 滚存${carryStr})`, 0, y + ph - 7);
      } else {
        c.fillStyle = isCurse ? PAL.curseBright : PAL.ivoryDim;
        c.font = '700 10px "PingFang SC", sans-serif';
        c.fillText(isCurse ? '小点吞下!' : '大点夺取', 0, y + ph - 7);
      }

      c.restore();

      // Clear rule ribbon directly under prize pedestal
      const ruleY = cy + ph * 0.5 + 15;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = isCurse ? PAL.curseBright : PAL.goldBright;
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.fillText(
        isCurse
          ? `⚠ 厄运局：出牌较小(落败)者吞下 ${pot} 分！`
          : `⚜ 竞拍局：出牌较大(获胜)者夺得 +${pot} 分！`,
        cx,
        ruleY
      );
    }

    function drawDuelArena() {
      const cx = layout.stageCenterX;
      const cy = layout.duelCenterY;
      const rw = layout.revealW;
      const rh = layout.revealH;
      const offset = rw * 0.72 + 12;
      const p1MatX = cx - offset - rw * 0.5;
      const p2MatX = cx + offset - rw * 0.5;
      const matY = cy - rh * 0.5;

      // Ornate mats for P1 & P2 sealed cards
      for (const [mx, label, col] of [
        [p1MatX, 'P1 暗标席', 'rgba(220, 38, 38, 0.35)'],
        [p2MatX, 'P2 暗标席', 'rgba(45, 212, 191, 0.35)'],
      ]) {
        drawRoundRect(mx - 3, matY - 3, rw + 6, rh + 6, 9);
        c.fillStyle = 'rgba(10, 10, 14, 0.55)';
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 1.2;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = 'rgba(191, 181, 162, 0.28)';
        c.font = '700 11px "PingFang SC", sans-serif';
        c.fillText(label, mx + rw * 0.5, cy);
      }

      // Draw P1 & P2 Sealed or Revealed Cards
      const drawPlayerDuelCard = (player, matX, revealCard, mirrorCopied) => {
        if (state.phase === 'bidding' || state.phase === 'countdown') {
          if (player.committedSlot === -1) return;
          const slide = 1 - Math.pow(1 - player.sealSlide, 3);
          const dir = player.id === 1 ? -1 : 1;
          const curX = matX + dir * (1 - slide) * 42;
          const curY = matY - (1 - slide) * 14;
          const jitter = state.phase === 'countdown'
            ? Math.sin((state.time || 0) * 97.3 + player.id * 2.1) * 0.5 * (4 - state.countdownBeat) * 1.8
            : 0;
          drawCardBack(curX + jitter, curY, rw, rh, player.themeColor, true);
        } else if (state.phase === 'flip') {
          // Elegant 3D card flip: scaleX passes through 0 at progress = 0.5
          const p = state.flipProgress;
          const angle = p * Math.PI;
          const scaleX = Math.max(0.04, Math.abs(Math.cos(angle)));
          const liftY = -Math.sin(angle) * 12;

          c.save();
          c.translate(matX + rw * 0.5, matY + rh * 0.5 + liftY);
          c.scale(scaleX, 1);
          if (p < 0.5) {
            drawCardBack(-rw * 0.5, -rh * 0.5, rw, rh, player.themeColor, true);
          } else if (revealCard) {
            drawCardFace(revealCard, -rw * 0.5, -rh * 0.5, rw, rh, player.themeColor, {
              isReveal: true,
            });
          }
          // Gold foil specular flash near 90 degrees
          const sheen = Math.max(0, 1 - Math.abs(p - 0.5) * 4.5);
          if (sheen > 0.02) {
            drawRoundRect(-rw * 0.5, -rh * 0.5, rw, rh, 7);
            c.fillStyle = `rgba(254, 247, 214, ${sheen * 0.65})`;
            c.fill();
          }
          c.restore();
        } else if (
          (state.phase === 'resolve' || state.phase === 'gameend' || state.phase === 'matchover') &&
          revealCard
        ) {
          const out = state.lastOutcome;
          const isWinner = out && out.winner === player.id;
          const lift = isWinner ? -5 : 2;
          c.save();
          if (isWinner) {
            c.shadowColor = 'rgba(247, 223, 139, 0.55)';
            c.shadowBlur = 16;
          }
          drawCardFace(revealCard, matX, matY + lift, rw, rh, player.themeColor, {
            isReveal: true,
            mirrorCopied,
          });
          c.restore();
        }
      };

      const out = state.lastOutcome;
      drawPlayerDuelCard(state.p1, p1MatX, state.revealCard1, out?.mirrorCopy1);
      drawPlayerDuelCard(state.p2, p2MatX, state.revealCard2, out?.mirrorCopy2);

      // Center VS / 3-2-1 Countdown / Outcome Banner
      c.textAlign = 'center';
      c.textBaseline = 'middle';

      if (state.phase === 'countdown') {
        const beatNum = clamp(Math.ceil(state.phaseTimer / 0.26), 1, 3);
        const beatFrac = (state.phaseTimer % 0.26) / 0.26;
        const sc = 1 + beatFrac * 0.42;

        c.save();
        c.translate(cx, cy);
        c.scale(sc, sc);
        drawDiamond(0, 0, 24, 28);
        c.fillStyle = PAL.burgundy;
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2;
        c.stroke();

        c.fillStyle = PAL.goldPale;
        c.font = '900 26px Georgia, serif';
        c.fillText(String(beatNum), 0, 1);
        c.restore();
      } else if (state.phase === 'bidding') {
        c.fillStyle = 'rgba(212, 175, 55, 0.48)';
        c.font = '900 14px Georgia, serif';
        c.fillText('VS', cx, cy);
      } else if (state.phase === 'resolve' && out) {
        // Outcome ribbon below revealed cards
        const banW = clamp(offset * 2 + rw + 28, 220, 360);
        const banH = 42;
        const banX = cx - banW * 0.5;
        const banY = cy + rh * 0.5 + 8;
        if (banY + banH < layout.arenaY + layout.arenaH - 2) {
          drawChamferRect(banX, banY, banW, banH, 7);
          c.fillStyle = 'rgba(14, 14, 18, 0.92)';
          c.fill();
          c.strokeStyle = out.winner === 1
            ? PAL.burgundyBright
            : out.winner === 2
              ? PAL.jadeBright
              : PAL.gold;
          c.lineWidth = 1.5;
          c.stroke();

          c.fillStyle = PAL.goldPale;
          c.font = '900 12px "PingFang SC", system-ui, sans-serif';
          c.fillText(out.headline, cx, banY + 14);

          c.fillStyle = PAL.ivoryDim;
          c.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
          c.fillText(out.sub, cx, banY + 30);
        }
      }
    }

    // ---- 10-Round Reveal History Bead-Road Strip ("本局开牌记录") ----
    function drawHistoryStrip() {
      const hx = layout.histX;
      const hy = layout.histY;
      const hw = layout.histW;
      const hh = layout.histH;

      drawChamferRect(hx, hy, hw, hh, 10);
      c.fillStyle = 'rgba(15, 15, 19, 0.92)';
      c.fill();
      c.strokeStyle = 'rgba(212, 175, 55, 0.4)';
      c.lineWidth = 1.3;
      c.stroke();

      // Strip title bar
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldBright;
      c.font = '800 11.5px "PingFang SC", system-ui, sans-serif';
      c.fillText('📜 本局开牌历史记录 (记牌推算对手剩余底牌)', hx + 12, hy + 14);

      c.textAlign = 'right';
      c.fillStyle = PAL.ivoryDim;
      c.font = '700 11px "PingFang SC", system-ui, sans-serif';
      const handPhaseName = state.handStage === 1 ? '第1-5轮: 经典手牌 [1,3,5,7,刺]' : '第6-10轮: 秘术特殊手牌';
      c.fillText(handPhaseName, hx + hw - 12, hy + 14);

      // 10 columns for rounds 1..10 (with small divider gap between 5 and 6 for hand refill!)
      const padX = 10;
      const midDivider = 10;
      const gap = 5;
      const availW = hw - padX * 2 - midDivider - gap * 9;
      const cellW = Math.max(24, availW / 10);
      const cellY = hy + 27;
      const cellH = hh - 34;

      for (let i = 0; i < TOTAL_REGULAR_BIDS; i++) {
        const extra = i >= 5 ? midDivider : 0;
        const cx = hx + padX + i * (cellW + gap) + extra;
        const rec = state.history[i];
        const isCurrent = !state.isSuddenDeath && state.bidIndex === i + 1 && !rec;

        if (i === 5) {
          // Gold vertical divider showing Hand 2 Refill point
          const divX = cx - (midDivider + gap) * 0.5;
          c.strokeStyle = 'rgba(212, 175, 55, 0.45)';
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(divX, cellY + 2);
          c.lineTo(divX, cellY + cellH - 2);
          c.stroke();
        }

        drawRoundRect(cx, cellY, cellW, cellH, 5);
        if (rec) {
          c.fillStyle = rec.winner === 1
            ? 'rgba(127, 29, 29, 0.34)'
            : rec.winner === 2
              ? 'rgba(17, 94, 89, 0.34)'
              : 'rgba(212, 175, 55, 0.12)';
          c.fill();
          c.strokeStyle = rec.winner === 1
            ? 'rgba(220, 38, 38, 0.65)'
            : rec.winner === 2
              ? 'rgba(45, 212, 191, 0.65)'
              : 'rgba(212, 175, 55, 0.45)';
          c.lineWidth = 1.1;
          c.stroke();

          const mid = cx + cellW * 0.5;
          c.textAlign = 'center';
          c.textBaseline = 'middle';

          // Prize value
          const cellCap = Math.max(20, cellW - 4);
          c.fillStyle = rec.pot < 0 ? PAL.curseBright : PAL.goldBright;
          c.font = '900 11px Georgia, serif';
          c.fillText(rec.pot > 0 ? `奖+${rec.pot}` : `咒${rec.pot}`, mid, cellY + cellH * 0.2, cellCap);

          // P1 card vs P2 card
          c.fillStyle = PAL.burgundyGlow;
          c.font = '800 11px "PingFang SC", sans-serif';
          c.fillText(`P1:${rec.c1.short}`, mid, cellY + cellH * 0.48, cellCap);

          c.fillStyle = PAL.jadeGlow;
          c.fillText(`P2:${rec.c2.short}`, mid, cellY + cellH * 0.72, cellCap);

          // Winner tag
          c.font = '800 9.5px "PingFang SC", sans-serif';
          c.fillStyle = rec.winner === 1
            ? PAL.burgundyBright
            : rec.winner === 2
              ? PAL.jadeBright
              : PAL.gold;
          const wTag = rec.winner === 1 ? 'P1胜' : rec.winner === 2 ? 'P2胜' : '滚存';
          c.fillText(wTag, mid, cellY + cellH * 0.91, cellCap);
        } else {
          c.fillStyle = isCurrent ? 'rgba(212, 175, 55, 0.12)' : 'rgba(24, 24, 30, 0.55)';
          c.fill();
          c.strokeStyle = isCurrent ? PAL.goldBright : 'rgba(212, 175, 55, 0.16)';
          c.lineWidth = isCurrent ? 1.6 : 0.9;
          c.stroke();

          const mid = cx + cellW * 0.5;
          const cellCap = Math.max(20, cellW - 4);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = isCurrent ? PAL.goldBright : 'rgba(191, 181, 162, 0.35)';
          c.font = '800 11px Georgia, serif';
          c.fillText(`#${i + 1}`, mid, cellY + cellH * 0.38, cellCap);
          c.font = '700 10px "PingFang SC", sans-serif';
          c.fillText(isCurrent ? '竞拍中' : i === 5 ? '换新牌' : '待拍', mid, cellY + cellH * 0.68, cellCap);
        }
      }
    }

    // ---- Permanent Right Tooltip Rules Panel ("特殊牌法则 & 余牌计数") ----
    function drawRightRulesCodex() {
      const rx = layout.rightX;
      const ry = layout.rightY;
      const rw = layout.rightW;
      const rh = layout.rightH;

      drawChamferRect(rx, ry, rw, rh, 11);
      const rg = c.createLinearGradient(rx, ry, rx, ry + rh);
      rg.addColorStop(0, 'rgba(24, 20, 22, 0.95)');
      rg.addColorStop(1, 'rgba(12, 12, 16, 0.96)');
      c.fillStyle = rg;
      c.fill();
      c.strokeStyle = 'rgba(212, 175, 55, 0.52)';
      c.lineWidth = 1.4;
      c.stroke();
      drawDecoCorners(rx + 5, ry + 5, rw - 10, rh - 10, 10, 'rgba(212, 175, 55, 0.45)');

      const midX = rx + rw * 0.5;
      let curY = ry + 18;

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldBright;
      c.font = '900 13px "PingFang SC", Georgia, serif';
      c.fillText('⚜ 赌场牌典 · 规则', midX, curY);

      curY += 20;
      // Remaining Card Counter Box
      const boxX = rx + 9;
      const boxW = rw - 18;
      const boxH = 48;
      drawRoundRect(boxX, curY, boxW, boxH, 6);
      c.fillStyle = 'rgba(212, 175, 55, 0.1)';
      c.fill();
      c.strokeStyle = 'rgba(212, 175, 55, 0.32)';
      c.lineWidth = 1;
      c.stroke();

      const rem = remainingHandCount(state.p1);
      c.fillStyle = PAL.ivory;
      c.font = '800 11.5px "PingFang SC", sans-serif';
      c.fillText(`本手余牌：${rem} / 5 张`, midX, curY + 16);

      // 5 golden card pips
      for (let i = 0; i < 5; i++) {
        const px = midX + (i - 2) * 16;
        const py = curY + 35;
        drawRoundRect(px - 5, py - 6, 10, 12, 2);
        c.fillStyle = i < rem ? PAL.goldBright : 'rgba(212, 175, 55, 0.15)';
        c.fill();
      }

      curY += boxH + 10;

      // Special Cards Reference List
      const entries = [
        {
          badge: '刺',
          color: PAL.burgundyBright,
          title: '刺客 (Assassin)',
          desc: '唯独击败 7！遇其他牌皆败',
        },
        {
          badge: '盾',
          color: PAL.goldBright,
          title: '圣盾 (战力 4)',
          desc: '点数算 4；若落败获 +1 补偿',
        },
        {
          badge: '镜',
          color: PAL.jadeBright,
          title: '魔镜 (Mirror)',
          desc: '复制对手点数并胜平局(双镜平)',
        },
        {
          badge: '0',
          color: PAL.ivoryDim,
          title: '虚无零 (Zero)',
          desc: '点数 0；可击败刺客或诱敌',
        },
        {
          badge: '咒',
          color: PAL.curseBright,
          title: '厄运负分 (-2/-3)',
          desc: '出牌较小(败方)被迫吞下扣分',
        },
        {
          badge: '平',
          color: PAL.gold,
          title: '平局滚存 & 换牌',
          desc: '同点奖池累加；5张出完发新牌',
        },
      ];

      const availEntriesH = rh - (curY - ry) - 10;
      const itemH = Math.max(44, Math.floor(availEntriesH / entries.length));
      const compact = rw < 170;

      for (const ent of entries) {
        drawRoundRect(boxX, curY, boxW, itemH - 5, 6);
        c.fillStyle = 'rgba(22, 22, 28, 0.78)';
        c.fill();
        c.strokeStyle = 'rgba(212, 175, 55, 0.18)';
        c.lineWidth = 0.9;
        c.stroke();

        // Mini emblem pill
        const badgeR = compact ? 10 : 11;
        const bx = boxX + 8 + badgeR;
        const by = curY + (itemH - 5) * 0.5;
        c.beginPath();
        c.arc(bx, by, badgeR, 0, Math.PI * 2);
        c.fillStyle = 'rgba(11, 11, 12, 0.9)';
        c.fill();
        c.strokeStyle = ent.color;
        c.lineWidth = 1.5;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = ent.color;
        c.font = `900 ${compact ? 10 : 11}px "PingFang SC", serif`;
        c.fillText(ent.badge, bx, by + 0.5);

        const tx = boxX + badgeR * 2 + 14;
        c.textAlign = 'left';
        c.fillStyle = PAL.goldPale;
        c.font = `800 ${compact ? 10.5 : 11.5}px "PingFang SC", system-ui, sans-serif`;
        c.fillText(ent.title, tx, curY + (itemH - 5) * 0.34);

        c.fillStyle = PAL.ivoryDim;
        c.font = `600 ${compact ? 9.5 : 10.5}px "PingFang SC", system-ui, sans-serif`;
        c.fillText(ent.desc, tx, curY + (itemH - 5) * 0.72, boxW - (badgeR * 2 + 18));

        curY += itemH;
      }
    }

    // ---- Particles, Flying Coins/Curses, Shockwaves & Bold Chinese Callouts ----
    function drawEffects() {
      // Shock rings
      for (const r of shockRings) {
        const a = clamp(r.life / r.maxLife, 0, 1);
        c.save();
        c.beginPath();
        c.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        c.strokeStyle = r.color;
        c.globalAlpha = a * 0.65;
        c.lineWidth = 2.4 * a;
        c.stroke();
        c.restore();
      }

      // Smoky purple puffs
      for (const s of smokePuffs) {
        const a = clamp(s.life / s.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a * 0.38;
        const g = c.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.r);
        g.addColorStop(0, s.color);
        g.addColorStop(1, 'rgba(46, 16, 69, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Gold & crimson foil sparks
      for (const p of particles) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.color;
        if (p.diamond) {
          drawDiamond(0, 0, p.size, p.size * 1.4);
          c.fill();
        } else {
          c.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
        }
        c.restore();
      }

      // Flying prize coins / curse orbs along quadratic Bezier curves
      for (const tk of flyingTokens) {
        if (tk.t < 0) continue;
        const t = clamp(tk.t, 0, 1);
        const mt = 1 - t;
        const x = mt * mt * tk.fromX + 2 * mt * t * tk.ctrlX + t * t * tk.toX;
        const y = mt * mt * tk.fromY + 2 * mt * t * tk.ctrlY + t * t * tk.toY;

        c.save();
        if (tk.kind === 'curse') {
          c.beginPath();
          c.arc(x, y, 7, 0, Math.PI * 2);
          c.fillStyle = PAL.curseBright;
          c.fill();
          c.strokeStyle = '#faf5ff';
          c.lineWidth = 1.2;
          c.stroke();
        } else if (tk.kind === 'shield') {
          drawDiamond(x, y, 7, 8);
          c.fillStyle = PAL.goldPale;
          c.fill();
          c.strokeStyle = PAL.gold;
          c.lineWidth = 1.4;
          c.stroke();
        } else {
          c.beginPath();
          c.arc(x, y, 7.5, 0, Math.PI * 2);
          c.fillStyle = PAL.goldBright;
          c.fill();
          c.strokeStyle = PAL.goldDeep;
          c.lineWidth = 1.5;
          c.stroke();
          drawDiamond(x, y, 3.2, 3.2);
          c.fillStyle = PAL.goldPale;
          c.fill();
        }
        c.restore();
      }

      // Bold Chinese callouts
      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.32, co.maxLife), 0, 1);
        const pop = co.life > co.maxLife - 0.12
          ? lerp(1.28, 1, (co.maxLife - co.life) / 0.12)
          : 1;
        c.save();
        c.globalAlpha = a;
        c.translate(co.x, co.y);
        c.scale(co.scale * pop, co.scale * pop);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 22px "PingFang SC", Georgia, sans-serif';
        c.lineWidth = 4.5;
        c.strokeStyle = 'rgba(11, 11, 12, 0.92)';
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    // ---- Non-Blocking First-Load Quick Guide ("玩法速览") ----
    function drawQuickGuide() {
      if (!state || state.guideTimer <= 0) return;
      const alpha = clamp(state.guideTimer / 0.45, 0, 1) * 0.95;
      const gw = Math.min(430, layout.tableW - 28);
      const gh = 148;
      const gx = layout.stageCenterX - gw * 0.5;
      const gy = layout.arenaY + layout.arenaH * 0.5 - gh * 0.5;

      c.save();
      c.globalAlpha = alpha;
      drawChamferRect(gx, gy, gw, gh, 12);
      c.fillStyle = 'rgba(11, 11, 14, 0.94)';
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2;
      c.stroke();
      drawDecoCorners(gx + 6, gy + 6, gw - 12, gh - 12, 12, PAL.gold);

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldBright;
      c.font = '900 15px "PingFang SC", Georgia, serif';
      c.fillText('⚜ 玩法速览 · 同屏秘密读心战 ⚜', gx + gw * 0.5, gy + 24);

      const lines = [
        '① 双方手牌完全公开，按十字五键秘密出牌（屏幕绝不亮框防偷看！）',
        '② 3-2-1 同时翻牌：正分拍品【大点夺得】，紫色厄运【小点吞下】',
        '③ 刺客唯独克制 7；同点平局奖池滚存；5 张出完补充魔镜/圣盾新牌',
        '④ 10 轮拍品总分高者赢一局 · 现在直接按键即可出牌开战！',
      ];
      c.textAlign = 'left';
      c.font = '700 11.5px "PingFang SC", system-ui, sans-serif';
      for (let i = 0; i < lines.length; i++) {
        c.fillStyle = i === 3 ? PAL.goldPale : PAL.ivory;
        c.fillText(lines[i], gx + 18, gy + 52 + i * 23, gw - 36);
      }
      c.restore();
    }

    // ---- Persistent Slim Footer Strip ----
    function drawFooterStrip() {
      const fy = H - layout.footerH;
      c.fillStyle = 'rgba(11, 11, 13, 0.95)';
      c.fillRect(0, fy, W, layout.footerH);
      c.strokeStyle = 'rgba(212, 175, 55, 0.35)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, fy + 0.5);
      c.lineTo(W, fy + 0.5);
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.ivoryDim;
      c.font = '700 11.5px "PingFang SC", system-ui, sans-serif';
      c.fillText(
        'P1: W/A/S/D/F 五键秘密出牌 (上W·左A·中F·右D·下S)  ｜  P2: I/J/K/L/O 五键秘密出牌 (上I·左J·中O·右L·下K)  ·  按键仅显示「✓ 已出牌」',
        W * 0.5,
        fy + layout.footerH * 0.5 + 0.5,
        W - 20
      );
    }

    // ---- Between-Games Celebration Banner & Match-Over Overlay ----
    function drawGameEndBanner() {
      if (state.phase !== 'gameend') return;
      const bw = Math.min(390, layout.tableW - 30);
      const bh = 112;
      const bx = layout.stageCenterX - bw * 0.5;
      const by = layout.arenaY + layout.arenaH * 0.5 - bh * 0.5;

      c.save();
      drawChamferRect(bx, by, bw, bh, 12);
      c.fillStyle = 'rgba(12, 12, 16, 0.95)';
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2.2;
      c.stroke();

      const winName = state.gameWinner === 1 ? state.p1.name : state.p2.name;
      const winCol = state.gameWinner === 1 ? PAL.burgundyBright : PAL.jadeBright;

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = winCol;
      c.font = '900 20px "PingFang SC", Georgia, serif';
      c.fillText(`${winName} 赢下第 ${state.gameNum} 局!`, bx + bw * 0.5, by + 34);

      c.fillStyle = PAL.goldPale;
      c.font = '800 14px "PingFang SC", serif';
      c.fillText(
        `本局筹码结算：P1 ${state.p1.gameScore} 分  vs  P2 ${state.p2.gameScore} 分`,
        bx + bw * 0.5,
        by + 64
      );

      c.fillStyle = PAL.ivoryDim;
      c.font = '700 11.5px "PingFang SC", sans-serif';
      c.fillText('即将洗牌进入下一局…', bx + bw * 0.5, by + 90);
      c.restore();
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(8, 8, 10, 0.74)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(460, W - 32);
      const ch = 336;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const isP1 = state.matchWinner === 1;
      const winCol = isP1 ? PAL.burgundyBright : PAL.jadeBright;
      const winTitle = isP1 ? 'P1 绯红伯爵 赌场称王!' : 'P2 翡翠公爵 赌场称王!';

      c.shadowColor = 'rgba(0, 0, 0, 0.55)';
      c.shadowBlur = 30;
      drawChamferRect(cx, cy, cw, ch, 16);
      c.fillStyle = '#121115';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2.6;
      c.stroke();

      drawChamferRect(cx + 7, cy + 7, cw - 14, ch - 14, 12);
      c.strokeStyle = 'rgba(212, 175, 55, 0.35)';
      c.lineWidth = 1.1;
      c.stroke();
      drawDecoCorners(cx + 12, cy + 12, cw - 24, ch - 24, 16, PAL.gold);

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.gold;
      c.font = '900 12.5px Georgia, serif';
      c.fillText('⚜ GRAND SALON DE MONTE-CARLO · 暗标竞拍总冠军 ⚜', W * 0.5, cy + 32);

      c.fillStyle = winCol;
      c.font = '900 24px "PingFang SC", Georgia, serif';
      c.fillText(winTitle, W * 0.5, cy + 68);

      c.fillStyle = PAL.goldPale;
      c.font = '900 34px Georgia, serif';
      c.fillText(`${state.p1.matchWins}  :  ${state.p2.matchWins}`, W * 0.5, cy + 112);

      // Psychological Match Stats Box
      const sx = cx + 22;
      const sy = cy + 140;
      const sw = cw - 44;
      const sh = 114;
      drawRoundRect(sx, sy, sw, sh, 8);
      c.fillStyle = 'rgba(22, 21, 27, 0.92)';
      c.fill();
      c.strokeStyle = 'rgba(212, 175, 55, 0.28)';
      c.lineWidth = 1;
      c.stroke();

      const rows = [
        ['累计赢取总筹码', `${state.p1.totalGold}`, `${state.p2.totalGold}`],
        ['刺客精准弑王 (杀7)', `${state.p1.assassinKills} 次`, `${state.p2.assassinKills} 次`],
        ['以小博大 / 秘术巧胜', `${state.p1.bluffSteals} 次`, `${state.p2.bluffSteals} 次`],
        ['成功嫁祸厄运诅咒', `${state.p1.cursesDodged} 次`, `${state.p2.cursesDodged} 次`],
      ];

      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      for (let i = 0; i < rows.length; i++) {
        const ry = sy + 18 + i * 25;
        c.textAlign = 'left';
        c.fillStyle = PAL.burgundyGlow;
        c.fillText(`P1  ${rows[i][1]}`, sx + 16, ry);

        c.textAlign = 'center';
        c.fillStyle = PAL.ivoryDim;
        c.fillText(rows[i][0], W * 0.5, ry);

        c.textAlign = 'right';
        c.fillStyle = PAL.jadeGlow;
        c.fillText(`${rows[i][2]}  P2`, sx + sw - 16, ry);
      }

      // Clickable Rematch Button ("再来一局")
      const bw = 220;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawChamferRect(bx, by, bw, bh, 8);
      const bg = c.createLinearGradient(bx, by, bx + bw, by);
      bg.addColorStop(0, PAL.goldDeep);
      bg.addColorStop(0.5, PAL.gold);
      bg.addColorStop(1, PAL.goldDeep);
      c.fillStyle = bg;
      c.fill();
      c.strokeStyle = PAL.goldPale;
      c.lineWidth = 1.6;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.obsidian;
      c.font = '900 15px "PingFang SC", Georgia, serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5 + 0.5);
      c.restore();
    }

    function render() {
      if (!state || ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1) {
        const t = state.time || 0;
        c.translate(
          Math.sin(t * 97.3) * 0.5 * state.shake,
          Math.cos(t * 113.7) * 0.5 * state.shake
        );
      }

      drawArtDecoCasino();
      drawTopHeader();
      drawPlayerSanctum(state.p1, layout.p1CenterX);
      drawPlayerSanctum(state.p2, layout.p2CenterX);
      drawPrizeCard();
      drawDuelArena();
      drawHistoryStrip();
      drawRightRulesCodex();
      drawEffects();
      drawQuickGuide();
      drawGameEndBanner();
      drawFooterStrip();
      drawMatchOverOverlay();

      c.restore();
    }

    // ---- Input Handling (ONLY the 5 authorized keys per player + Space/Enter rematch) ----
    const PREVENT_CODES = new Set([
      'Space',
      'Enter',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;
      if (!state) return;

      // Any key dismisses the non-blocking quick guide immediately WITHOUT eating the card choice!
      if (state.guideTimer > 0) {
        state.guideTimer = 0;
      }

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') {
          resetMatch(false);
        }
        return;
      }

      if (state.phase === 'bidding') {
        const p1Idx = P1_KEYS.indexOf(e.code);
        if (p1Idx !== -1) {
          commitSlot(state.p1, p1Idx);
          return;
        }
        const p2Idx = P2_KEYS.indexOf(e.code);
        if (p2Idx !== -1) {
          commitSlot(state.p2, p2Idx);
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state) return;
      if (state.guideTimer > 0 && state.phase === 'bidding') {
        state.guideTimer = 0;
      }
      if (state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        resetMatch(false);
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    initMotes();
    resetMatch(firstLoadGuide);
    firstLoadGuide = false;

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        heldKeys.clear();
      },
      restart() {
        heldKeys.clear();
        resetMatch(false);
      },
    };
  },
};
