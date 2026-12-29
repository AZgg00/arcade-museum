// p087 - 节拍拳馆·同拍出招 (Beat Boxing Showdown)
// Visual Style: 美式漫画网点 (American Comic Book Halftone: cream paper, Ben-Day dots, thick ink outlines, speech-bubble SFX)
// Palette: ['#fff8dc', '#ef4444', '#1e3a8a']

export default {
  id: 'p087',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      cream: '#fff8dc',
      creamLight: '#fffdf2',
      creamDark: '#efe2b8',
      paperTan: '#dfc996',
      red: '#ef4444',
      redDark: '#b91c1c',
      redSoft: '#fca5a5',
      blue: '#1e3a8a',
      blueBright: '#2563eb',
      blueSoft: '#93c5fd',
      yellow: '#facc15',
      gold: '#f59e0b',
      orange: '#f97316',
      green: '#16a34a',
      ink: '#14110f',
      inkSoft: '#4a433d',
      white: '#ffffff',
      gray: '#94a3b8',
    };

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const MAX_HP = 10;
    const MAX_METER = 100;
    const START_BPM = 90;
    const BPM_STEP = 6;
    const MAX_BPM = 170;
    const PERFECT_WINDOW = 0.060; // ±60ms around exact drum beat

    const MOVE_META = {
      high: { name: '上拳', en: 'HIGH JAB', icon: '↑', p1Key: 'W', p2Key: 'I', color: '#ef4444' },
      low: { name: '下拳', en: 'BODY LOW', icon: '↓', p1Key: 'S', p2Key: 'K', color: '#f97316' },
      block: { name: '格挡', en: 'BLOCK', icon: '🛡', p1Key: 'A', p2Key: 'J', color: '#2563eb' },
      slip: { name: '闪避', en: 'SLIP', icon: '↝', p1Key: 'D', p2Key: 'L', color: '#16a34a' },
      super: { name: '必杀', en: 'SUPER!', icon: '★', p1Key: 'F', p2Key: 'O', color: '#f59e0b' },
      idle: { name: '空拍', en: 'IDLE', icon: '·', p1Key: '-', p2Key: '-', color: '#64748b' },
      stumble: { name: '踉跄', en: 'STUMBLE', icon: '✗', p1Key: '!', p2Key: '!', color: '#dc2626' },
      stun: { name: '眩晕', en: 'STUNNED', icon: '💫', p1Key: '~', p2Key: '~', color: '#a855f7' },
    };

    const heldKeys = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let showTutorialOnBoot = true;

    // ---- Pre-rendered Procedural Ben-Day Halftone Patterns ----
    const patterns = {
      paper: null,
      redDots: null,
      blueDots: null,
      inkDots: null,
      goldDots: null,
    };

    function makeHalftonePattern(dotColor, spacing, radius, bg = null) {
      if (typeof document === 'undefined') return null;
      const tile = document.createElement('canvas');
      tile.width = spacing * 2;
      tile.height = spacing * 2;
      const tc = tile.getContext('2d');
      if (!tc) return null;
      if (bg) {
        tc.fillStyle = bg;
        tc.fillRect(0, 0, tile.width, tile.height);
      }
      tc.fillStyle = dotColor;
      const pts = [
        [spacing * 0.5, spacing * 0.5],
        [spacing * 1.5, spacing * 1.5],
        [spacing * 1.5, spacing * 0.5],
        [spacing * 0.5, spacing * 1.5],
      ];
      // Offset 45-degree Ben-Day grid using first two diagonal points
      tc.beginPath();
      tc.arc(pts[0][0], pts[0][1], radius, 0, Math.PI * 2);
      tc.arc(pts[1][0], pts[1][1], radius, 0, Math.PI * 2);
      tc.fill();
      return c.createPattern(tile, 'repeat');
    }

    function initPatterns() {
      patterns.paper = makeHalftonePattern('rgba(184, 146, 88, 0.14)', 7, 1.25, PAL.cream);
      patterns.redDots = makeHalftonePattern('rgba(239, 68, 68, 0.25)', 8, 2.2);
      patterns.blueDots = makeHalftonePattern('rgba(30, 58, 138, 0.24)', 8, 2.2);
      patterns.inkDots = makeHalftonePattern('rgba(20, 17, 15, 0.15)', 7, 1.7);
      patterns.goldDots = makeHalftonePattern('rgba(245, 158, 11, 0.28)', 8, 2.3);
    }

    // ---- Layout Metrics ----
    const layout = {
      padX: 16,
      hudY: 56,
      hudH: 60,
      ringX: 16,
      ringY: 122,
      ringW: 800,
      ringH: 420,
      trackX: 16,
      trackY: 552,
      trackW: 800,
      trackH: 92,
      footerY: 684,
      scale: 1,
      floorY: 440,
      centerX: 400,
    };

    function computeLayout() {
      const compact = H < 650;
      layout.padX = Math.round(clamp(W * 0.02, 12, 26));
      // Keep top-right (x > W-190, y < 56) completely EMPTY for the hub's custom score pill
      layout.hudY = 56;
      layout.hudH = compact ? 54 : 62;

      const footerH = compact ? 24 : 28;
      layout.footerY = H - footerH;

      layout.trackH = Math.round(clamp(H * 0.135, 76, 98));
      layout.trackY = layout.footerY - layout.trackH - (compact ? 5 : 8);
      layout.trackX = layout.padX;
      layout.trackW = W - layout.padX * 2;

      layout.ringX = layout.padX;
      layout.ringY = layout.hudY + layout.hudH + (compact ? 6 : 9);
      layout.ringW = W - layout.padX * 2;
      layout.ringH = Math.max(180, layout.trackY - layout.ringY - (compact ? 6 : 10));

      layout.centerX = W * 0.5;
      layout.floorY = layout.ringY + layout.ringH * 0.80;
      layout.scale = clamp(Math.min(layout.ringW / 920, layout.ringH / 410), 0.56, 1.32);
    }

    // ---- Crowd Silhouettes ----
    let crowd = [];
    function initCrowd() {
      crowd = [];
      const count = 22;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        crowd.push({
          t,
          hScale: 0.82 + ((i * 37) % 11) * 0.032,
          wScale: 0.88 + ((i * 53) % 9) * 0.03,
          phase: (i * 1.3) % (Math.PI * 2),
          hat: i % 4 === 0,
          team: i < count * 0.5 ? 1 : 2,
        });
      }
    }

    // ---- Fighter & Match State ----
    function makeBoxer(id, dir, name, color, darkColor, softColor) {
      return {
        id,
        dir, // +1 faces right, -1 faces left
        name,
        color,
        darkColor,
        softColor,
        hp: MAX_HP,
        displayHp: MAX_HP,
        meter: 0,
        displayMeter: 0,
        kos: 0,

        // Per-beat input & secret queue
        queuedMove: null,
        queuedPerfect: false,
        stumbled: false,
        offWindowPresses: 0,
        totalBeatPresses: 0,
        actedPrevBeat: false,
        lockPulse: 0,
        earlyWarnFlash: 0,
        meterDenyFlash: 0,

        // Status across beats
        stunBeats: 0,
        lastMove: 'idle',
        lastPerfect: false,
        revealTimer: 0,

        // Pose animation state
        pose: 'stance', // 'stance'|'high'|'low'|'block'|'slip'|'super'|'hitHigh'|'hitLow'|'guardBreak'|'stumble'|'stun'|'ko'|'victory'
        poseTimer: 0,
        poseDur: 0.4,
        offsetX: 0,
        offsetY: 0,
        hitFlash: 0,
        shieldFlash: 0,
        afterimage: 0,

        // Match stats
        perfectCount: 0,
        counters: 0,
        guardBreaks: 0,
        supersLanded: 0,
        stumbleCount: 0,
      };
    }

    let state = null;
    let particles = [];
    let hpChips = [];
    let sfxBubbles = [];
    let callouts = [];
    let crowdTags = [];

    function resetFighterForRound(b) {
      b.hp = MAX_HP;
      b.displayHp = MAX_HP;
      // Carry 0 meter per clean round so rounds feel fresh and balanced
      b.meter = 0;
      b.displayMeter = 0;
      b.queuedMove = null;
      b.queuedPerfect = false;
      b.stumbled = false;
      b.offWindowPresses = 0;
      b.totalBeatPresses = 0;
      b.actedPrevBeat = false;
      b.lockPulse = 0;
      b.earlyWarnFlash = 0;
      b.meterDenyFlash = 0;
      b.stunBeats = 0;
      b.lastMove = 'idle';
      b.lastPerfect = false;
      b.revealTimer = 0;
      b.pose = 'stance';
      b.poseTimer = 0;
      b.poseDur = 0.4;
      b.offsetX = 0;
      b.offsetY = 0;
      b.hitFlash = 0;
      b.shieldFlash = 0;
      b.afterimage = 0;
    }

    function resetMatch() {
      particles = [];
      hpChips = [];
      sfxBubbles = [];
      callouts = [];
      crowdTags = [];

      const startInterval = 60 / START_BPM;
      state = {
        phase: 'countin', // 'countin' | 'fight' | 'ko' | 'matchover'
        round: 1,
        bpm: START_BPM,
        peakBpm: START_BPM,
        beatInterval: startInterval,
        clock: 0,
        countBeatsLeft: 3,
        countLabel: 'ROUND 1 · 听拍准备!',
        nextBeatTime: 0.48,
        pendingResolve: false,
        activeBeatTime: 0,
        resolveTime: 0,
        beatCount: 0,

        // Visual juice
        beatPulse: 0,
        gutterFlash: 0,
        gutterColor: PAL.yellow,
        speedLines: 0,
        speedLinesColor: PAL.ink,
        ropeVib: 0,
        ropePhase: 0,
        hitStop: 0,
        shake: 0,
        koTimer: 0,
        koWinner: 0,
        winner: 0,
        centerBanner: 'ROUND 1',
        centerSub: '踩准鼓点 · 半拍蓄招',
        bannerTimer: 1.1,
        tempoBannerTimer: 0,
        tutorialTimer: showTutorialOnBoot ? 3.6 : 0,

        p1: makeBoxer(1, 1, 'P1 红狼拳王', PAL.red, PAL.redDark, PAL.redSoft),
        p2: makeBoxer(2, -1, 'P2 蓝鲨拳王', PAL.blue, PAL.blueBright, PAL.blueSoft),
      };
      showTutorialOnBoot = false;

      computeLayout();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playBoxingBell(1);
    }

    function startNextRound() {
      particles = [];
      hpChips = [];
      sfxBubbles = [];
      callouts = [];
      crowdTags = [];

      resetFighterForRound(state.p1);
      resetFighterForRound(state.p2);

      state.round += 1;
      state.bpm = START_BPM;
      state.beatInterval = 60 / START_BPM;
      state.clock = 0;
      state.phase = 'countin';
      state.countBeatsLeft = 2;
      state.countLabel = `ROUND ${state.round} · 预备!`;
      state.nextBeatTime = 0.45;
      state.pendingResolve = false;
      state.activeBeatTime = 0;
      state.resolveTime = 0;
      state.beatCount = 0;
      state.beatPulse = 0.8;
      state.gutterFlash = 0.6;
      state.gutterColor = PAL.yellow;
      state.speedLines = 0;
      state.ropeVib = 0;
      state.hitStop = 0;
      state.shake = 0;
      state.koWinner = 0;
      state.centerBanner = `ROUND ${state.round}`;
      state.centerSub = '90 BPM 重新起拍!';
      state.bannerTimer = 0.95;
      state.tempoBannerTimer = 0;

      updateHud();
      playCountTick(true);
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(
        `P1 ${state.p1.kos} : ${state.p2.kos} P2 · 第${state.round}回合 · ${state.bpm}BPM (先得${getTargetScore()}分)`
      );
    }

    // ---- Bespoke Synthesized Drum Beat & Comic Boxing Audio ----
    function playKick(accent = false) {
      const v = accent ? 0.36 : 0.30;
      ctx.audio.playTone(accent ? 150 : 132, 0.13, 'sine', v, 36);
      ctx.audio.playTone(84, 0.09, 'triangle', v * 0.65, 30);
      ctx.audio.playNoise(0.024, 0.13, 90, 950);
    }

    function playSnare(accent = false) {
      const v = accent ? 0.27 : 0.22;
      ctx.audio.playNoise(0.11, v, 950, 6800);
      ctx.audio.playTone(215, 0.07, 'triangle', 0.18, 118);
    }

    function playHiHat() {
      ctx.audio.playNoise(0.032, 0.10, 5000, 11500);
    }

    function playCountTick(high = false) {
      ctx.audio.playTone(high ? 880 : 660, 0.065, 'triangle', 0.20, high ? 920 : 620);
      playHiHat();
    }

    function playBoxingBell(strikes = 1) {
      const ringOnce = () => {
        ctx.audio.playTone(1080, 0.38, 'sine', 0.25);
        ctx.audio.playTone(1715, 0.26, 'triangle', 0.16);
        ctx.audio.playTone(2540, 0.18, 'sine', 0.11);
        ctx.audio.playNoise(0.03, 0.14, 2400, 8000);
      };
      ringOnce();
      for (let i = 1; i < strikes; i++) {
        ctx.setTimeout(ringOnce, i * 135);
      }
    }

    function playSecretLockSound(playerId) {
      // Identical pitch per player regardless of move so choice remains 100% secret in local 2P
      const base = playerId === 1 ? 520 : 620;
      ctx.audio.playTone(base, 0.032, 'sine', 0.085, base * 1.22);
    }

    function playPerfectSting() {
      ctx.audio.playTone(880, 0.09, 'triangle', 0.20, 1320);
      ctx.audio.playTone(1320, 0.13, 'sine', 0.16, 1760);
    }

    function playPunchImpact(heavy = false, isSuper = false) {
      if (isSuper) {
        ctx.audio.playTone(190, 0.24, 'sawtooth', 0.34, 38);
        ctx.audio.playTone(95, 0.26, 'sine', 0.36, 28);
        ctx.audio.playNoise(0.18, 0.34, 180, 4200);
      } else if (heavy) {
        ctx.audio.playTone(165, 0.16, 'sawtooth', 0.29, 44);
        ctx.audio.playNoise(0.11, 0.28, 250, 3600);
      } else {
        ctx.audio.playTone(145, 0.11, 'triangle', 0.24, 52);
        ctx.audio.playNoise(0.075, 0.22, 350, 3200);
      }
    }

    function playBlockCounterSfx(isSuperBlock = false) {
      ctx.audio.playTone(isSuperBlock ? 340 : 440, 0.08, 'square', 0.20, 220);
      ctx.audio.playTone(isSuperBlock ? 920 : 760, 0.12, 'triangle', 0.22, 1140);
      ctx.audio.playNoise(0.06, 0.20, 1400, 5600);
    }

    function playSlipWhoosh() {
      ctx.audio.playNoise(0.09, 0.18, 1200, 4800);
      ctx.audio.playTone(540, 0.08, 'sine', 0.13, 820);
    }

    function playStumbleSfx() {
      ctx.audio.playTone(320, 0.12, 'sawtooth', 0.16, 145);
    }

    function playCrowdOoh(big = false) {
      const dur = big ? 0.38 : 0.26;
      const vol = big ? 0.17 : 0.12;
      ctx.audio.playTone(330, dur, 'sine', vol, 235);
      ctx.audio.playTone(495, dur, 'triangle', vol * 0.75, 345);
      ctx.audio.playNoise(dur * 0.9, vol * 0.85, 380, 1450);
    }

    function playTempoUpSfx() {
      ctx.audio.playTone(392, 0.08, 'triangle', 0.20, 523);
      ctx.setTimeout(() => {
        ctx.audio.playTone(523, 0.12, 'sawtooth', 0.18, 784);
      }, 70);
    }

    // ---- Visual Effects Spawners ----
    function addCallout(text, nx, ny, color = PAL.ink, dur = 0.95, size = 22) {
      callouts.push({
        text,
        nx, // normalized offset from ring center X (-1..1)
        ny, // normalized height inside ring (0 top .. 1 floor)
        color,
        life: dur,
        maxLife: dur,
        size,
      });
    }

    function addComicBubble(text, nx, ny, fill = PAL.yellow, textColor = PAL.ink, jagged = true, dur = 0.72) {
      sfxBubbles.push({
        text,
        nx,
        ny,
        fill,
        textColor,
        jagged,
        rot: (Math.random() - 0.5) * 0.24,
        life: dur,
        maxLife: dur,
      });
    }

    function spawnCrowdOohTag(big = false) {
      const count = big ? 3 : 2;
      const words = big ? ['OOH!!', 'WHOA!', 'BOOM!'] : ['OOH!', 'OH!', 'YEAH!'];
      for (let i = 0; i < count; i++) {
        crowdTags.push({
          t: 0.12 + Math.random() * 0.76,
          text: words[(Math.floor(Math.random() * words.length))],
          life: 0.75 + Math.random() * 0.25,
          maxLife: 1.0,
        });
      }
    }

    function spawnComicParticles(wx, wy, count, color, speed = 260, kind = 'star') {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.9);
        particles.push({
          x: wx,
          y: wy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 70,
          r: 3.5 + Math.random() * 5.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          color,
          kind, // 'star' | 'sweat' | 'dot'
          life: 0.28 + Math.random() * 0.30,
          maxLife: 0.58,
        });
      }
    }

    function spawnHpChips(playerId, oldHp, newHp) {
      const lost = Math.max(0, oldHp - newHp);
      if (lost <= 0) return;
      const cardW = Math.min(340, (W - layout.padX * 2 - 126) * 0.5);
      const isP1 = playerId === 1;
      const cardX = isP1 ? layout.padX : W - layout.padX - cardW;
      const barX = cardX + 12;
      const barY = layout.hudY + 24;
      const barW = cardW - 24;
      const segW = barW / MAX_HP;

      for (let s = newHp; s < oldHp; s++) {
        const idx = isP1 ? s : (MAX_HP - 1 - s);
        const sx = barX + idx * segW + segW * 0.5;
        hpChips.push({
          x: sx,
          y: barY + 7,
          vx: (Math.random() - 0.5) * 90,
          vy: -60 - Math.random() * 70,
          w: Math.max(6, segW - 3),
          h: 13,
          rot: 0,
          vrot: (Math.random() - 0.5) * 9,
          color: isP1 ? PAL.red : PAL.blueBright,
          life: 0.55,
          maxLife: 0.55,
        });
      }
    }

    // ---- Input Queue & Off-Window Spam / Stumble Handling ----
    function triggerStumble(p, label = '乱按踉跄!') {
      if (p.stumbled || p.stunBeats > 0) return;
      p.stumbled = true;
      p.queuedMove = 'stumble';
      p.queuedPerfect = false;
      p.stumbleCount += 1;
      p.pose = 'stumble';
      p.poseDur = 0.36;
      p.poseTimer = 0.36;
      playStumbleSfx();
      addCallout(label, p.id === 1 ? -0.34 : 0.34, 0.24, PAL.redDark, 0.85, 20);
    }

    function handleMoveInput(p, moveKey) {
      if (state.tutorialTimer > 0) {
        state.tutorialTimer = 0;
      }
      if (state.phase !== 'fight') return;

      if (p.stunBeats > 0) {
        if (p.earlyWarnFlash <= 0.1) {
          p.earlyWarnFlash = 0.6;
          playStumbleSfx();
          addCallout(`眩晕中! 剩${p.stunBeats}拍`, p.id === 1 ? -0.34 : 0.34, 0.22, '#7e22ce', 0.65, 19);
        }
        return;
      }

      if (p.stumbled) return;

      if (moveKey === 'super' && p.meter < MAX_METER) {
        p.meterDenyFlash = 1.0;
        ctx.audio.playTone(190, 0.06, 'square', 0.12, 150);
        addCallout('必杀能量未满!', p.id === 1 ? -0.34 : 0.34, 0.20, PAL.gold, 0.65, 18);
        return;
      }

      const now = state.clock;

      // Case 1: Within the +60ms post-beat grace window of the beat that JUST struck
      if (state.pendingResolve) {
        p.totalBeatPresses += 1;
        if (p.totalBeatPresses >= 4) {
          triggerStumble(p, '乱按踉跄!');
          return;
        }
        p.queuedMove = moveKey;
        p.queuedPerfect = true; // Guaranteed within [0, +60ms] of activeBeatTime
        p.lockPulse = 1.0;
        playSecretLockSound(p.id);
        return;
      }

      // Case 2: Approaching nextBeatTime
      const timeToBeat = state.nextBeatTime - now;
      const halfBeat = state.beatInterval * 0.5;

      if (timeToBeat <= halfBeat) {
        // Inside the Half-Beat Input Window!
        p.totalBeatPresses += 1;
        if ((p.offWindowPresses >= 1 && p.totalBeatPresses >= 3) || p.totalBeatPresses >= 4) {
          triggerStumble(p, '乱按踉跄!');
          return;
        }
        p.queuedMove = moveKey;
        p.queuedPerfect = timeToBeat <= PERFECT_WINDOW;
        p.lockPulse = 1.0;
        playSecretLockSound(p.id);
      } else {
        // Outside the Half-Beat Input Window (Off-Window!)
        const prevBeatTime = state.nextBeatTime - state.beatInterval;
        const sincePrev = now - prevBeatTime;
        p.totalBeatPresses += 1;
        p.offWindowPresses += 1;

        if (!p.actedPrevBeat && sincePrev <= 0.13 && p.offWindowPresses === 1) {
          // Single slightly-late straggler tap from missing previous beat: warn without double-punishing
          p.earlyWarnFlash = 0.85;
          ctx.audio.playTone(240, 0.045, 'triangle', 0.10, 190);
          addCallout('慢了半拍!', p.id === 1 ? -0.34 : 0.34, 0.28, PAL.inkSoft, 0.58, 17);
        } else if (p.offWindowPresses >= 2 || p.totalBeatPresses >= 3) {
          triggerStumble(p, '反拍乱按·踉跄!');
        } else {
          p.earlyWarnFlash = 0.9;
          ctx.audio.playTone(260, 0.04, 'sine', 0.09, 210);
          addCallout('太早! 等进半拍区', p.id === 1 ? -0.34 : 0.34, 0.28, PAL.inkSoft, 0.58, 17);
        }
      }
    }

    // ---- Pairwise Combat Resolution Matrix ----
    function isOpenMove(m) {
      return m === 'idle' || m === 'stumble' || m === 'stun';
    }

    function computeMatrixOutcome(m1, perf1, m2, perf2) {
      const res = {
        dmg1: 0, // damage dealt TO p1
        dmg2: 0, // damage dealt TO p2
        meter1: 0,
        meter2: 0,
        stun1: false,
        stun2: false,
        win1: false,
        win2: false,
        pose1: m1 === 'idle' ? 'stance' : m1,
        pose2: m2 === 'idle' ? 'stance' : m2,
        bubbleText: '',
        bubbleFill: PAL.yellow,
        bubbleJagged: true,
        calloutText: '',
        calloutColor: PAL.ink,
        heavy: false,
        isSuperHit: false,
        counterBy: 0,
        guardBreakBy: 0,
      };

      const open1 = isOpenMove(m1);
      const open2 = isOpenMove(m2);

      // 1. Both Open (idle / stumble / stun)
      if (open1 && open2) {
        if (m1 === 'stumble' || m2 === 'stumble') {
          res.bubbleText = 'WHOOPS!';
          res.bubbleFill = PAL.creamLight;
          res.bubbleJagged = false;
          res.calloutText = '双双失拍踉跄!';
        } else if (m1 === 'stun' || m2 === 'stun') {
          res.bubbleText = 'DIZZY...';
          res.bubbleFill = PAL.creamLight;
          res.bubbleJagged = false;
          res.calloutText = '眩晕喘息...';
        } else {
          res.calloutText = '';
        }
        return res;
      }

      // 2. Helper when Side A is Active and Side B is Open
      const resolveVsOpen = (mA, perfA, mB) => {
        if (mA === 'super') {
          const dmg = 3 + (perfA ? 1 : 0);
          return {
            winA: true,
            dmgToB: dmg,
            meterA: 0,
            meterB: 20,
            poseA: 'super',
            poseB: 'hitHigh',
            bubble: 'KRAKOOM!!',
            fill: PAL.gold,
            jagged: true,
            callout: `${perfA ? '完美' : ''}必杀重轰! -${dmg}`,
            heavy: true,
            superHit: true,
          };
        }
        if (mA === 'high') {
          const dmg = 1 + (perfA ? 1 : 0);
          const tag = mB === 'stun' ? '趁晕直拳' : mB === 'stumble' ? '抓破绽上拳' : '上拳直击';
          return {
            winA: true,
            dmgToB: dmg,
            meterA: 22,
            meterB: 12,
            poseA: 'high',
            poseB: 'hitHigh',
            bubble: perfA ? 'PERFECT POW!' : 'POW!',
            fill: PAL.yellow,
            jagged: true,
            callout: `${perfA ? '完美' : ''}${tag}! -${dmg}`,
            heavy: dmg >= 2,
            superHit: false,
          };
        }
        if (mA === 'low') {
          const dmg = 1 + (perfA ? 1 : 0);
          const tag = mB === 'stun' ? '趁晕爆肝' : mB === 'stumble' ? '抓破绽下拳' : '下拳重击';
          return {
            winA: true,
            dmgToB: dmg,
            meterA: 22,
            meterB: 12,
            poseA: 'low',
            poseB: 'hitLow',
            bubble: perfA ? 'PERFECT BAM!' : 'BAM!',
            fill: PAL.orange,
            jagged: true,
            callout: `${perfA ? '完美' : ''}${tag}! -${dmg}`,
            heavy: dmg >= 2,
            superHit: false,
          };
        }
        // block or slip against open opponent
        return {
          winA: false,
          dmgToB: 0,
          meterA: 10,
          meterB: 0,
          poseA: mA,
          poseB: mB === 'idle' ? 'stance' : mB,
          bubble: mA === 'block' ? 'GUARD' : 'WEAVE',
          fill: PAL.creamLight,
          jagged: false,
          callout: mB === 'stumble' ? '对手乱拍自误!' : '虚招试探 +能量',
          heavy: false,
          superHit: false,
        };
      };

      if (!open1 && open2) {
        const r = resolveVsOpen(m1, perf1, m2);
        res.win1 = r.winA;
        res.dmg2 = r.dmgToB;
        res.meter1 = r.meterA;
        res.meter2 = r.meterB;
        res.pose1 = r.poseA;
        res.pose2 = r.poseB;
        res.bubbleText = r.bubble;
        res.bubbleFill = r.fill;
        res.bubbleJagged = r.jagged;
        res.calloutText = r.callout;
        res.calloutColor = r.winA ? PAL.redDark : PAL.inkSoft;
        res.heavy = r.heavy;
        res.isSuperHit = r.superHit;
        return res;
      }

      if (open1 && !open2) {
        const r = resolveVsOpen(m2, perf2, m1);
        res.win2 = r.winA;
        res.dmg1 = r.dmgToB;
        res.meter2 = r.meterA;
        res.meter1 = r.meterB;
        res.pose2 = r.poseA;
        res.pose1 = r.poseB;
        res.bubbleText = r.bubble;
        res.bubbleFill = r.fill;
        res.bubbleJagged = r.jagged;
        res.calloutText = r.callout;
        res.calloutColor = r.winA ? PAL.blue : PAL.inkSoft;
        res.heavy = r.heavy;
        res.isSuperHit = r.superHit;
        return res;
      }

      // 3. Mirror Active Matchups
      if (m1 === m2) {
        if (m1 === 'high') {
          res.dmg1 = 1;
          res.dmg2 = 1;
          res.meter1 = 18;
          res.meter2 = 18;
          res.pose1 = 'high';
          res.pose2 = 'high';
          res.bubbleText = 'CLASH!';
          res.bubbleFill = PAL.yellow;
          res.calloutText = '同拍上拳互换! -1 / -1';
        } else if (m1 === 'low') {
          res.dmg1 = 1;
          res.dmg2 = 1;
          res.meter1 = 18;
          res.meter2 = 18;
          res.pose1 = 'low';
          res.pose2 = 'low';
          res.bubbleText = 'THUD!';
          res.bubbleFill = PAL.orange;
          res.calloutText = '同拍下拳互换! -1 / -1';
        } else if (m1 === 'block') {
          res.meter1 = 12;
          res.meter2 = 12;
          res.pose1 = 'block';
          res.pose2 = 'block';
          res.bubbleText = 'GUARD';
          res.bubbleFill = PAL.creamLight;
          res.bubbleJagged = false;
          res.calloutText = '双双铁壁 +微能量';
          res.calloutColor = PAL.inkSoft;
        } else if (m1 === 'slip') {
          res.meter1 = 12;
          res.meter2 = 12;
          res.pose1 = 'slip';
          res.pose2 = 'slip';
          res.bubbleText = 'SWISH!';
          res.bubbleFill = PAL.creamLight;
          res.bubbleJagged = false;
          res.calloutText = '双双残影 +微能量';
          res.calloutColor = PAL.inkSoft;
        } else if (m1 === 'super') {
          res.dmg1 = 2;
          res.dmg2 = 2;
          res.pose1 = 'super';
          res.pose2 = 'super';
          res.bubbleText = 'DOUBLE SUPER!!';
          res.bubbleFill = PAL.gold;
          res.calloutText = '双必杀极限对轰! -2 / -2';
          res.heavy = true;
          res.isSuperHit = true;
        }
        return res;
      }

      // 4. Cross-hit & Neutral non-attack pair
      if ((m1 === 'high' && m2 === 'low') || (m1 === 'low' && m2 === 'high')) {
        res.dmg1 = 1;
        res.dmg2 = 1;
        res.meter1 = 18;
        res.meter2 = 18;
        res.pose1 = m1;
        res.pose2 = m2;
        res.bubbleText = 'CROSS HIT!';
        res.bubbleFill = PAL.yellow;
        res.calloutText = '上下交叉同中! -1 / -1';
        return res;
      }

      if ((m1 === 'block' && m2 === 'slip') || (m1 === 'slip' && m2 === 'block')) {
        res.meter1 = 12;
        res.meter2 = 12;
        res.pose1 = m1;
        res.pose2 = m2;
        res.bubbleText = 'FEINT';
        res.bubbleFill = PAL.creamLight;
        res.bubbleJagged = false;
        res.calloutText = '架防对闪避 +微能量';
        res.calloutColor = PAL.inkSoft;
        return res;
      }

      // 5. Asymmetric Winner/Loser Active Pairs
      const checkDirectionalWin = (mWin, perfWin, mLose) => {
        // Super vs Block -> Block wins! Blocked super = whiff & 2-beat stun (+1 shock dmg if blocker hit PERFECT)
        if (mWin === 'block' && mLose === 'super') {
          const dmg = perfWin ? 1 : 0;
          return {
            matched: true,
            dmgToLoser: dmg,
            meterWin: 45,
            meterLose: 0,
            stunLoser: true,
            poseWin: 'block',
            poseLose: 'stun',
            bubble: 'WHIFF!! STUN!',
            fill: '#60a5fa',
            callout: perfWin ? '完美卸力震伤! 必杀落空眩晕2拍!' : '必杀被格挡! 落空眩晕2拍!',
            heavy: true,
            superHit: false,
            isCounter: true,
            isGuardBreak: false,
          };
        }
        // Super beats High, Low, Slip
        if (mWin === 'super' && (mLose === 'high' || mLose === 'low' || mLose === 'slip')) {
          const dmg = 3 + (perfWin ? 1 : 0);
          return {
            matched: true,
            dmgToLoser: dmg,
            meterWin: 0,
            meterLose: 22,
            stunLoser: false,
            poseWin: 'super',
            poseLose: 'hitHigh',
            bubble: 'SUPER POW!!',
            fill: PAL.gold,
            callout: `${perfWin ? '完美' : ''}必杀碾压破招! -${dmg}`,
            heavy: true,
            superHit: true,
            isCounter: false,
            isGuardBreak: false,
          };
        }
        // Block beats High (counter, attacker takes 1 dmg & meter for blocker)
        if (mWin === 'block' && mLose === 'high') {
          const dmg = 1 + (perfWin ? 1 : 0);
          return {
            matched: true,
            dmgToLoser: dmg,
            meterWin: 36,
            meterLose: 10,
            stunLoser: false,
            poseWin: 'block',
            poseLose: 'hitHigh',
            bubble: 'COUNTER!',
            fill: '#93c5fd',
            callout: `${perfWin ? '完美' : ''}格挡反击! -${dmg} +高能量`,
            heavy: dmg >= 2,
            superHit: false,
            isCounter: true,
            isGuardBreak: false,
          };
        }
        // Low beats Block (guard break 2 dmg)
        if (mWin === 'low' && mLose === 'block') {
          const dmg = 2 + (perfWin ? 1 : 0);
          return {
            matched: true,
            dmgToLoser: dmg,
            meterWin: 28,
            meterLose: 14,
            stunLoser: false,
            poseWin: 'low',
            poseLose: 'guardBreak',
            bubble: 'CRACK!!',
            fill: PAL.orange,
            callout: `${perfWin ? '完美' : ''}下拳破防重击! -${dmg}`,
            heavy: true,
            superHit: false,
            isCounter: false,
            isGuardBreak: true,
          };
        }
        // Slip beats Low (dodge and counter 1 dmg)
        if (mWin === 'slip' && mLose === 'low') {
          const dmg = 1 + (perfWin ? 1 : 0);
          return {
            matched: true,
            dmgToLoser: dmg,
            meterWin: 32,
            meterLose: 10,
            stunLoser: false,
            poseWin: 'slip',
            poseLose: 'hitHigh',
            bubble: 'WHIFF → SNAP!',
            fill: '#86efac',
            callout: `${perfWin ? '完美' : ''}残影闪避反打! -${dmg}`,
            heavy: dmg >= 2,
            superHit: false,
            isCounter: true,
            isGuardBreak: false,
          };
        }
        // High beats Slip (high punch tracks: 2 dmg)
        if (mWin === 'high' && mLose === 'slip') {
          const dmg = 2 + (perfWin ? 1 : 0);
          return {
            matched: true,
            dmgToLoser: dmg,
            meterWin: 28,
            meterLose: 14,
            stunLoser: false,
            poseWin: 'high',
            poseLose: 'hitHigh',
            bubble: 'TRACKED! POW!',
            fill: PAL.yellow,
            callout: `${perfWin ? '完美' : ''}上拳预判抓闪! -${dmg}`,
            heavy: true,
            superHit: false,
            isCounter: false,
            isGuardBreak: false,
          };
        }
        return { matched: false };
      };

      const try1 = checkDirectionalWin(m1, perf1, m2);
      if (try1.matched) {
        res.win1 = true;
        res.dmg2 = try1.dmgToLoser;
        res.meter1 = try1.meterWin;
        res.meter2 = try1.meterLose;
        res.stun2 = try1.stunLoser;
        res.pose1 = try1.poseWin;
        res.pose2 = try1.poseLose;
        res.bubbleText = try1.bubble;
        res.bubbleFill = try1.fill;
        res.calloutText = try1.callout;
        res.calloutColor = PAL.redDark;
        res.heavy = try1.heavy;
        res.isSuperHit = try1.superHit;
        if (try1.isCounter) res.counterBy = 1;
        if (try1.isGuardBreak) res.guardBreakBy = 1;
        return res;
      }

      const try2 = checkDirectionalWin(m2, perf2, m1);
      if (try2.matched) {
        res.win2 = true;
        res.dmg1 = try2.dmgToLoser;
        res.meter2 = try2.meterWin;
        res.meter1 = try2.meterLose;
        res.stun1 = try2.stunLoser;
        res.pose2 = try2.poseWin;
        res.pose1 = try2.poseLose;
        res.bubbleText = try2.bubble;
        res.bubbleFill = try2.fill;
        res.calloutText = try2.callout;
        res.calloutColor = PAL.blue;
        res.heavy = try2.heavy;
        res.isSuperHit = try2.superHit;
        if (try2.isCounter) res.counterBy = 2;
        if (try2.isGuardBreak) res.guardBreakBy = 2;
      }

      return res;
    }

    function triggerKO(winner, loser) {
      state.phase = 'ko';
      state.koWinner = winner.id;
      state.koTimer = 2.05;
      state.hitStop = 0.14;
      state.shake = 18;
      state.speedLines = 1.0;
      state.speedLinesColor = winner.color;
      state.ropeVib = 16;
      state.gutterFlash = 1.0;
      state.gutterColor = PAL.yellow;

      winner.kos += 1;
      winner.pose = 'victory';
      winner.poseDur = 2.2;
      winner.poseTimer = 2.2;

      loser.pose = 'ko';
      loser.poseDur = 2.2;
      loser.poseTimer = 2.2;
      loser.hitFlash = 1.0;

      addComicBubble('K.O.!!', 0, 0.36, PAL.yellow, PAL.redDark, true, 1.9);
      addCallout(`${winner.name} 击倒获胜!`, 0, 0.14, winner.color, 1.85, 28);
      spawnCrowdOohTag(true);

      const cx = layout.centerX;
      const cy = layout.floorY - 95 * layout.scale;
      spawnComicParticles(cx, cy, 26, PAL.yellow, 340, 'star');
      spawnComicParticles(cx, cy, 18, winner.color, 290, 'dot');
      spawnComicParticles(cx + loser.dir * -35, cy - 20, 14, '#bae6fd', 240, 'sweat');

      playPunchImpact(true, true);
      playCrowdOoh(true);
      playBoxingBell(3);

      ctx.reportScore(Math.max(state.p1.kos, state.p2.kos));
      updateHud();
    }

    function resolveBeat() {
      const p1 = state.p1;
      const p2 = state.p2;

      const wasStun1 = p1.stunBeats > 0;
      const wasStun2 = p2.stunBeats > 0;

      let m1 = 'idle';
      if (wasStun1) m1 = 'stun';
      else if (p1.stumbled) m1 = 'stumble';
      else if (p1.queuedMove) m1 = p1.queuedMove;

      let m2 = 'idle';
      if (wasStun2) m2 = 'stun';
      else if (p2.stumbled) m2 = 'stumble';
      else if (p2.queuedMove) m2 = p2.queuedMove;

      if (m1 === 'super') {
        if (p1.meter >= MAX_METER) p1.meter = 0;
        else m1 = 'idle';
      }
      if (m2 === 'super') {
        if (p2.meter >= MAX_METER) p2.meter = 0;
        else m2 = 'idle';
      }

      const perf1 = !isOpenMove(m1) && p1.queuedPerfect;
      const perf2 = !isOpenMove(m2) && p2.queuedPerfect;

      if (perf1) p1.perfectCount += 1;
      if (perf2) p2.perfectCount += 1;

      const out = computeMatrixOutcome(m1, perf1, m2, perf2);

      // Stats
      if (out.counterBy === 1) p1.counters += 1;
      if (out.counterBy === 2) p2.counters += 1;
      if (out.guardBreakBy === 1) p1.guardBreaks += 1;
      if (out.guardBreakBy === 2) p2.guardBreaks += 1;
      if (m1 === 'super' && out.win1) p1.supersLanded += 1;
      if (m2 === 'super' && out.win2) p2.supersLanded += 1;

      // Apply HP & Meter
      const oldHp1 = p1.hp;
      const oldHp2 = p2.hp;
      p1.hp = Math.max(0, p1.hp - out.dmg1);
      p2.hp = Math.max(0, p2.hp - out.dmg2);
      spawnHpChips(1, oldHp1, p1.hp);
      spawnHpChips(2, oldHp2, p2.hp);

      p1.meter = clamp(p1.meter + out.meter1, 0, MAX_METER);
      p2.meter = clamp(p2.meter + out.meter2, 0, MAX_METER);

      // Update Stun durations (decrement existing stun first, then apply newly inflicted 2-beat stun)
      if (wasStun1) p1.stunBeats = Math.max(0, p1.stunBeats - 1);
      if (wasStun2) p2.stunBeats = Math.max(0, p2.stunBeats - 1);
      if (out.stun1) p1.stunBeats = 2;
      if (out.stun2) p2.stunBeats = 2;

      // Record revealed move for bottom beat track cards
      p1.lastMove = m1;
      p1.lastPerfect = perf1;
      p1.revealTimer = Math.min(0.56, state.beatInterval * 0.88);
      p1.actedPrevBeat = m1 !== 'idle';

      p2.lastMove = m2;
      p2.lastPerfect = perf2;
      p2.revealTimer = Math.min(0.56, state.beatInterval * 0.88);
      p2.actedPrevBeat = m2 !== 'idle';

      // Clear per-beat queue
      p1.queuedMove = null;
      p1.queuedPerfect = false;
      p1.stumbled = false;
      p1.offWindowPresses = 0;
      p1.totalBeatPresses = 0;

      p2.queuedMove = null;
      p2.queuedPerfect = false;
      p2.stumbled = false;
      p2.offWindowPresses = 0;
      p2.totalBeatPresses = 0;

      // Apply Boxer Poses & Motion Offsets
      const poseDur = clamp(state.beatInterval * 0.72, 0.24, 0.46);
      p1.pose = out.pose1;
      p1.poseDur = poseDur;
      p1.poseTimer = poseDur;
      p2.pose = out.pose2;
      p2.poseDur = poseDur;
      p2.poseTimer = poseDur;

      if (m1 === 'slip') p1.afterimage = 1.0;
      if (m2 === 'slip') p2.afterimage = 1.0;
      if (m1 === 'block') p1.shieldFlash = 1.0;
      if (m2 === 'block') p2.shieldFlash = 1.0;
      if (out.dmg1 > 0) p1.hitFlash = 1.0;
      if (out.dmg2 > 0) p2.hitFlash = 1.0;

      // Audio & Visual Juice for Exchange
      const totalDmg = out.dmg1 + out.dmg2;
      const cx = layout.centerX;
      const impactY = layout.floorY - 96 * layout.scale;

      if ((perf1 && out.win1) || (perf2 && out.win2)) {
        playPerfectSting();
        const sideNx = perf1 && out.win1 ? -0.26 : 0.26;
        addCallout('PERFECT 卡拍 +1伤!', sideNx, 0.09, PAL.gold, 0.9, 20);
      }

      if (out.stun1 || out.stun2) {
        playBlockCounterSfx(true);
        playCrowdOoh(true);
        spawnCrowdOohTag(true);
        state.shake = 12;
        state.hitStop = 0.085;
        state.speedLines = 0.9;
        state.speedLinesColor = PAL.blueBright;
        state.ropeVib = 10;
        spawnComicParticles(cx, impactY, 18, PAL.blueSoft, 260, 'star');
      } else if (out.isSuperHit) {
        playPunchImpact(true, true);
        playCrowdOoh(true);
        spawnCrowdOohTag(true);
        state.shake = 15;
        state.hitStop = 0.095;
        state.speedLines = 1.0;
        state.speedLinesColor = PAL.gold;
        state.ropeVib = 13;
        spawnComicParticles(cx, impactY, 22, PAL.yellow, 320, 'star');
        spawnComicParticles(cx, impactY, 12, PAL.red, 260, 'dot');
      } else if (out.counterBy > 0) {
        if ((out.counterBy === 1 && m1 === 'slip') || (out.counterBy === 2 && m2 === 'slip')) {
          playSlipWhoosh();
        } else {
          playBlockCounterSfx(false);
        }
        playPunchImpact(out.heavy, false);
        if (out.heavy) {
          playCrowdOoh(false);
          spawnCrowdOohTag(false);
        }
        state.shake = out.heavy ? 9 : 6;
        state.hitStop = 0.06;
        state.speedLines = 0.65;
        state.speedLinesColor = out.counterBy === 1 ? PAL.red : PAL.blueBright;
        spawnComicParticles(cx, impactY, 14, PAL.yellow, 240, 'star');
      } else if (totalDmg > 0) {
        playPunchImpact(out.heavy, false);
        if (out.heavy || totalDmg >= 2) {
          playCrowdOoh(out.heavy);
          spawnCrowdOohTag(out.heavy);
        }
        state.shake = out.heavy ? 11 : 6.5;
        state.hitStop = out.heavy ? 0.075 : 0.05;
        if (out.heavy) {
          state.speedLines = 0.8;
          state.speedLinesColor = out.win1 ? PAL.red : PAL.blueBright;
          state.ropeVib = 8;
        }
        spawnComicParticles(cx, impactY, out.heavy ? 16 : 10, PAL.yellow, 250, 'star');
        spawnComicParticles(cx, impactY - 12, 8, '#bae6fd', 200, 'sweat');
      } else if (m1 === 'slip' || m2 === 'slip') {
        playSlipWhoosh();
      }

      if (out.bubbleText) {
        const bx = out.win1 ? 0.14 : out.win2 ? -0.14 : 0;
        addComicBubble(out.bubbleText, bx, 0.34, out.bubbleFill, PAL.ink, out.bubbleJagged, 0.68);
      }
      if (out.calloutText) {
        addCallout(out.calloutText, 0, 0.19, out.calloutColor, 0.92, 23);
      }

      // Check Double Knockdown -> Sudden-Death 1 HP Rope Rebound!
      if (p1.hp <= 0 && p2.hp <= 0) {
        p1.hp = 1;
        p2.hp = 1;
        state.ropeVib = 15;
        state.shake = 14;
        state.gutterFlash = 1.0;
        state.gutterColor = PAL.gold;
        playCrowdOoh(true);
        spawnCrowdOohTag(true);
        addComicBubble('DOUBLE GRIT!!', 0, 0.44, PAL.gold, PAL.ink, true, 1.1);
        addCallout('双双撑绳不倒! 1血绝命加赛!', 0, 0.08, PAL.redDark, 1.35, 25);
      } else if (p1.hp <= 0) {
        triggerKO(p2, p1);
        return;
      } else if (p2.hp <= 0) {
        triggerKO(p1, p2);
        return;
      }

      // Tempo acceleration every 8 beats (+6 BPM, capped at 170 BPM)
      if (state.beatCount > 0 && state.beatCount % 8 === 0 && state.bpm < MAX_BPM) {
        state.bpm = Math.min(MAX_BPM, state.bpm + BPM_STEP);
        if (state.bpm > state.peakBpm) state.peakBpm = state.bpm;
        state.beatInterval = 60 / state.bpm;
        state.nextBeatTime = state.activeBeatTime + state.beatInterval;
        state.tempoBannerTimer = 1.15;
        state.gutterFlash = 1.0;
        state.gutterColor = PAL.yellow;
        playTempoUpSfx();
        addCallout(`⚡ 节奏加速! ${state.bpm} BPM!`, 0, 0.04, PAL.gold, 1.1, 22);
        updateHud();
      }
    }

    // ---- Main Update Loop ----
    function updateFighterVisuals(b, visualDt) {
      b.displayHp = lerp(b.displayHp, b.hp, clamp(visualDt * 12, 0, 1));
      b.displayMeter = lerp(b.displayMeter, b.meter, clamp(visualDt * 14, 0, 1));
      b.lockPulse = Math.max(0, b.lockPulse - visualDt * 3.5);
      b.earlyWarnFlash = Math.max(0, b.earlyWarnFlash - visualDt * 2.5);
      b.meterDenyFlash = Math.max(0, b.meterDenyFlash - visualDt * 3.0);
      b.hitFlash = Math.max(0, b.hitFlash - visualDt * 5.5);
      b.shieldFlash = Math.max(0, b.shieldFlash - visualDt * 3.6);
      b.afterimage = Math.max(0, b.afterimage - visualDt * 3.0);
      b.revealTimer = Math.max(0, b.revealTimer - visualDt);

      if (b.poseTimer > 0 && state.phase !== 'ko' && state.phase !== 'matchover') {
        b.poseTimer -= visualDt;
        if (b.poseTimer <= 0) {
          b.pose = b.stunBeats > 0 ? 'stun' : 'stance';
        }
      } else if (state.phase === 'fight' && b.pose === 'stance' && b.stunBeats > 0) {
        b.pose = 'stun';
      }

      // Compute horizontal lunge/recoil target from current pose
      let targetX = 0;
      let targetY = 0;
      const p = b.poseDur > 0 ? clamp(b.poseTimer / b.poseDur, 0, 1) : 0;
      const punchCurve = Math.sin(p * Math.PI);
      if (b.pose === 'high') {
        targetX = b.dir * 52 * punchCurve;
      } else if (b.pose === 'low') {
        targetX = b.dir * 56 * punchCurve;
        targetY = 16 * punchCurve;
      } else if (b.pose === 'super') {
        targetX = b.dir * 78 * punchCurve;
        targetY = -6 * punchCurve;
      } else if (b.pose === 'slip') {
        targetX = -b.dir * 34 * punchCurve;
        targetY = 14 * punchCurve;
      } else if (b.pose === 'block') {
        targetX = -b.dir * 8 * punchCurve;
      } else if (b.pose === 'hitHigh' || b.pose === 'guardBreak') {
        targetX = -b.dir * 38 * punchCurve;
      } else if (b.pose === 'hitLow') {
        targetX = -b.dir * 26 * punchCurve;
        targetY = 12 * punchCurve;
      } else if (b.pose === 'stumble') {
        targetX = -b.dir * 18 * punchCurve;
        targetY = 10 * punchCurve;
      } else if (b.pose === 'ko') {
        const fall = clamp(1 - b.poseTimer / 1.5, 0, 1);
        targetX = -b.dir * 95 * fall;
        targetY = 54 * fall;
      }
      b.offsetX = lerp(b.offsetX, targetX, clamp(visualDt * 22, 0, 1));
      b.offsetY = lerp(b.offsetY, targetY, clamp(visualDt * 22, 0, 1));
    }

    function update(rawDt) {
      if (!state) return;
      const dt = Math.min(rawDt, 0.05);

      if (state.tutorialTimer > 0) {
        state.tutorialTimer = Math.max(0, state.tutorialTimer - dt);
      }
      if (state.bannerTimer > 0) {
        state.bannerTimer = Math.max(0, state.bannerTimer - dt);
      }
      if (state.tempoBannerTimer > 0) {
        state.tempoBannerTimer = Math.max(0, state.tempoBannerTimer - dt);
      }

      // Rhythm clock NEVER freezes during combat micro-hitstop so the musical beat never drifts!
      if (state.phase === 'countin') {
        state.clock += dt;
        while (state.phase === 'countin' && state.clock >= state.nextBeatTime) {
          const beatTime = state.nextBeatTime;
          state.countBeatsLeft -= 1;
          state.beatPulse = 1.0;
          state.gutterFlash = 0.75;
          if (state.countBeatsLeft > 0) {
            state.countLabel = state.countBeatsLeft === 2 ? '预备 READY!' : '听拍 SET!';
            state.gutterColor = PAL.creamDark;
            playCountTick(false);
            state.nextBeatTime = beatTime + state.beatInterval;
          } else {
            // GO! Switch to live 'fight' with a full clean beat interval ahead of Beat #1
            state.phase = 'fight';
            state.gutterColor = PAL.yellow;
            state.centerBanner = 'FIGHT! 同拍出招!';
            state.centerSub = '鼓点前【半拍】暗选 · 鼓点同决!';
            state.bannerTimer = 0.72;
            playKick(true);
            playBoxingBell(1);
            state.nextBeatTime = beatTime + state.beatInterval;
          }
        }
      } else if (state.phase === 'fight') {
        state.clock += dt;

        // 1. Check if post-beat ±60ms grace window reached resolution time
        if (state.pendingResolve && state.clock >= state.resolveTime) {
          state.pendingResolve = false;
          resolveBeat();
        }

        // 2. Check if nominal audio drum beat struck
        if (state.phase === 'fight' && !state.pendingResolve && state.clock >= state.nextBeatTime) {
          const beatTime = state.nextBeatTime;
          state.beatCount += 1;
          const isEighth = state.beatCount % 8 === 0;
          const isEven = state.beatCount % 2 === 0;

          if (isEven) {
            playSnare(isEighth);
            if (state.bpm >= 126) playKick(false);
          } else {
            playKick(isEighth || state.beatCount % 4 === 1);
          }
          playHiHat();

          state.beatPulse = 1.0;
          state.gutterFlash = isEighth ? 0.95 : 0.62;
          state.gutterColor = isEighth ? PAL.yellow : isEven ? PAL.blueBright : PAL.red;

          state.pendingResolve = true;
          state.activeBeatTime = beatTime;
          state.resolveTime = beatTime + PERFECT_WINDOW;
          state.nextBeatTime = beatTime + state.beatInterval;
        }
      }

      // Visual time scale: micro hit-stop freezes boxer poses/particles; KO uses dramatic slow-mo!
      let visualDt = dt;
      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        visualDt = 0;
      } else if (state.phase === 'ko') {
        state.koTimer -= dt;
        visualDt = dt * 0.34; // Slow-mo KO cinema!
        if (state.koTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.kos >= target || state.p2.kos >= target) {
            state.phase = 'matchover';
            state.winner = state.p1.kos >= target ? 1 : 2;
            ctx.reportState('won');
            playBoxingBell(2);
          } else {
            startNextRound();
            return;
          }
        }
      }

      state.beatPulse = Math.max(0, state.beatPulse - dt * 4.2);
      state.gutterFlash = Math.max(0, state.gutterFlash - dt * 3.8);
      state.speedLines = Math.max(0, state.speedLines - dt * 2.6);
      state.shake = Math.max(0, state.shake - dt * 38);
      state.ropeVib = Math.max(0, state.ropeVib - dt * 18);
      state.ropePhase += dt * 42;

      if (visualDt > 0) {
        updateFighterVisuals(state.p1, visualDt);
        updateFighterVisuals(state.p2, visualDt);

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx * visualDt;
          pt.y += pt.vy * visualDt;
          pt.vy += 520 * visualDt;
          pt.rot += pt.vrot * visualDt;
          pt.life -= visualDt;
          if (pt.life <= 0) particles.splice(i, 1);
        }
      }

      // UI chips, bubbles & callouts animate even during hit-stop so impacts pop immediately
      for (let i = hpChips.length - 1; i >= 0; i--) {
        const ch = hpChips[i];
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;
        ch.vy += 420 * dt;
        ch.rot += ch.vrot * dt;
        ch.life -= dt;
        if (ch.life <= 0) hpChips.splice(i, 1);
      }

      for (let i = sfxBubbles.length - 1; i >= 0; i--) {
        sfxBubbles[i].life -= dt;
        if (sfxBubbles[i].life <= 0) sfxBubbles.splice(i, 1);
      }

      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }

      for (let i = crowdTags.length - 1; i >= 0; i--) {
        crowdTags[i].life -= dt;
        if (crowdTags[i].life <= 0) crowdTags.splice(i, 1);
      }
    }

    // ---- Drawing Helpers (Comic Book Halftone & Thick Ink Style) ----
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

    function drawComicPanelBox(x, y, w, h, fill = PAL.creamLight, shadow = 5, borderW = 3.5) {
      if (shadow > 0) {
        c.fillStyle = PAL.ink;
        c.fillRect(x + shadow, y + shadow, w, h);
      }
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
      c.lineWidth = borderW;
      c.strokeStyle = PAL.ink;
      c.strokeRect(x, y, w, h);
    }

    function drawStarPolygon(cx, cy, spikes, outerR, innerR, rot = 0) {
      c.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = rot + (i * Math.PI) / spikes;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }

    function drawPageBackgroundAndMasthead() {
      // Cream paper base + Ben-Day halftone pattern
      c.fillStyle = patterns.paper || PAL.cream;
      c.fillRect(0, 0, W, H);

      // Panel gutter beat flash around the comic borders!
      if (state.gutterFlash > 0.02) {
        c.save();
        c.globalAlpha = state.gutterFlash * 0.34;
        c.fillStyle = state.gutterColor;
        c.fillRect(0, 0, W, H);
        c.restore();
      }

      // Top-left & center Comic Masthead + Matrix Legend
      // STRICTLY keep (x > W - 190, y < 56) completely empty!
      const availW = Math.max(260, W - 204 - layout.padX);
      const mx = layout.padX;
      const my = 10;
      const mh = 38;

      // Issue badge
      const badgeW = Math.min(168, availW * 0.32);
      drawComicPanelBox(mx, my, badgeW, mh, PAL.yellow, 3, 2.5);
      c.fillStyle = PAL.ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '900 13px "Impact", "PingFang SC", system-ui, sans-serif';
      c.fillText('节拍拳馆 · 同拍出招', mx + badgeW * 0.5, my + mh * 0.5);

      // Resolution Matrix Legend Panel (always visible!)
      const legX = mx + badgeW + 10;
      const legW = availW - badgeW - 10;
      if (legW >= 180) {
        drawComicPanelBox(legX, my, legW, mh, PAL.creamLight, 3, 2.2);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const showFull = legW >= 470;
        c.fillStyle = PAL.ink;
        c.font = `800 ${legW >= 540 ? 12 : 11}px "PingFang SC", system-ui, sans-serif`;
        const legendStr = showFull
          ? '克制环: 格挡反上拳(1) · 下拳破格挡(2) · 闪避反下拳(1) · 上拳抓闪避(2) ｜ ★必杀胜万物(唯被格挡晕2拍)'
          : '挡克上(1) → 上克闪(2) → 闪克下(1) → 下克挡(2) ｜ ★必杀唯怕挡(晕2拍)';
        c.fillText(legendStr, legX + legW * 0.5, my + mh * 0.5, legW - 14);
      }
    }

    function drawFighterHud() {
      const centerW = clamp(W * 0.14, 108, 138);
      const gap = 10;
      const cardW = (W - layout.padX * 2 - centerW - gap * 2) * 0.5;
      const y = layout.hudY;
      const h = layout.hudH;

      const drawOneCard = (b, x, isP1) => {
        drawComicPanelBox(x, y, cardW, h, PAL.creamLight, 4, 3);

        // Team corner halftone tint
        c.save();
        c.beginPath();
        c.rect(x + 2, y + 2, cardW * 0.42, h - 4);
        c.clip();
        c.fillStyle = (isP1 ? patterns.redDots : patterns.blueDots) || b.softColor;
        c.fillRect(x, y, cardW, h);
        c.restore();

        // Name & KO stars
        const target = getTargetScore();
        c.textBaseline = 'middle';
        c.font = '900 13px "PingFang SC", system-ui, sans-serif';
        c.fillStyle = b.color;
        if (isP1) {
          c.textAlign = 'left';
          c.fillText(`${b.name}  HP ${b.hp}/${MAX_HP}`, x + 11, y + 13);
          // KO Trophy Stars on right side of P1 card
          c.textAlign = 'right';
          let stars = '';
          for (let i = 0; i < target; i++) stars += i < b.kos ? '★' : '☆';
          c.fillStyle = PAL.gold;
          c.font = '900 14px system-ui, sans-serif';
          c.fillText(stars, x + cardW - 10, y + 13);
        } else {
          c.textAlign = 'right';
          c.fillText(`HP ${b.hp}/${MAX_HP}  ${b.name}`, x + cardW - 11, y + 13);
          c.textAlign = 'left';
          let stars = '';
          for (let i = 0; i < target; i++) stars += i < b.kos ? '★' : '☆';
          c.fillStyle = PAL.gold;
          c.font = '900 14px system-ui, sans-serif';
          c.fillText(stars, x + 10, y + 13);
        }

        // 10-Segment Comic HP Bar
        const barX = x + 10;
        const barY = y + 24;
        const barW = cardW - 20;
        const barH = 14;
        c.fillStyle = '#292524';
        c.fillRect(barX, barY, barW, barH);

        const segW = barW / MAX_HP;
        for (let i = 0; i < MAX_HP; i++) {
          const segIdx = isP1 ? i : MAX_HP - 1 - i;
          const sx = barX + segIdx * segW + 1;
          const sw = Math.max(2, segW - 2);
          if (i < b.hp) {
            c.fillStyle = b.hp <= 3 ? PAL.yellow : b.color;
            c.fillRect(sx, barY + 1.5, sw, barH - 3);
            // Comic highlight stripe
            c.fillStyle = 'rgba(255,255,255,0.38)';
            c.fillRect(sx, barY + 1.5, sw, 3);
          } else if (i < b.displayHp) {
            c.fillStyle = PAL.white;
            c.fillRect(sx, barY + 1.5, sw, barH - 3);
          }
        }
        c.lineWidth = 2;
        c.strokeStyle = PAL.ink;
        c.strokeRect(barX, barY, barW, barH);

        // Super Meter Bar
        const mY = barY + barH + 5;
        const mH = Math.max(9, h - (mY - y) - 5);
        const full = b.meter >= MAX_METER;
        const denyShift = b.meterDenyFlash > 0 ? Math.sin(b.meterDenyFlash * 28) * 4 : 0;

        c.fillStyle = '#1e293b';
        c.fillRect(barX + denyShift, mY, barW, mH);

        const fillRatio = clamp(b.displayMeter / MAX_METER, 0, 1);
        const fillW = barW * fillRatio;
        if (fillW > 0.5) {
          c.fillStyle = full
            ? (Math.floor(state.clock * 10) % 2 === 0 ? PAL.yellow : PAL.orange)
            : PAL.gold;
          c.fillRect(
            isP1 ? barX + denyShift : barX + barW - fillW + denyShift,
            mY + 1,
            fillW,
            mH - 2
          );
        }
        c.lineWidth = 1.8;
        c.strokeStyle = full ? PAL.red : PAL.ink;
        c.strokeRect(barX + denyShift, mY, barW, mH);

        c.font = '900 9.5px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillStyle = full ? PAL.ink : PAL.white;
        const superKey = isP1 ? 'F' : 'O';
        const superLabel = full ? `🔥 ${superKey}键 必杀满格!` : `必杀能量 ${Math.floor(b.meter)}%`;
        c.fillText(superLabel, barX + barW * 0.5 + denyShift, mY + mH * 0.5 + 0.5);
      };

      drawOneCard(state.p1, layout.padX, true);
      drawOneCard(state.p2, W - layout.padX - cardW, false);

      // Center BPM & 8-Beat Tempo Dial Panel
      const cx = W * 0.5;
      const bx = cx - centerW * 0.5;
      const pulseScale = 1 + state.beatPulse * 0.045;
      c.save();
      c.translate(cx, y + h * 0.5);
      c.scale(pulseScale, pulseScale);
      c.translate(-cx, -(y + h * 0.5));

      drawComicPanelBox(bx, y, centerW, h, state.tempoBannerTimer > 0 ? PAL.yellow : PAL.ink, 4, 3);
      const darkBg = state.tempoBannerTimer <= 0;

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = darkBg ? PAL.yellow : PAL.ink;
      c.font = '900 20px "Impact", system-ui, sans-serif';
      c.fillText(`${state.bpm} BPM`, cx, y + 19);

      c.fillStyle = darkBg ? PAL.cream : PAL.redDark;
      c.font = '800 10px "PingFang SC", system-ui, sans-serif';
      const mod8 = state.beatCount % 8;
      c.fillText(state.bpm >= MAX_BPM ? '⚡ 极速上限!' : `第${state.round}局 · ${8 - mod8}拍后加速`, cx, y + 36);

      // 8 mini beat LEDs
      const dotSpan = Math.min(centerW - 20, 84);
      const startDotX = cx - dotSpan * 0.5;
      for (let i = 0; i < 8; i++) {
        const dx = startDotX + (i / 7) * dotSpan;
        const lit = state.beatCount > 0 && (mod8 === 0 ? true : i < mod8);
        c.beginPath();
        c.arc(dx, y + h - 9, i === 7 ? 3.5 : 2.6, 0, Math.PI * 2);
        c.fillStyle = lit ? (i === 7 ? PAL.red : PAL.yellow) : 'rgba(255,255,255,0.22)';
        c.fill();
      }
      c.restore();

      // Flying shattered HP chips
      for (const ch of hpChips) {
        c.save();
        c.globalAlpha = clamp(ch.life / ch.maxLife, 0, 1);
        c.translate(ch.x, ch.y);
        c.rotate(ch.rot);
        c.fillStyle = ch.color;
        c.fillRect(-ch.w * 0.5, -ch.h * 0.5, ch.w, ch.h);
        c.lineWidth = 1.5;
        c.strokeStyle = PAL.ink;
        c.strokeRect(-ch.w * 0.5, -ch.h * 0.5, ch.w, ch.h);
        c.restore();
      }
    }

    // ---- Main Comic Ring Panel & Procedural Boxers ----
    function drawBoxingRingPanel() {
      const { ringX: rx, ringY: ry, ringW: rw, ringH: rh, floorY, scale: s } = layout;
      drawComicPanelBox(rx, ry, rw, rh, '#2b2420', 6, 4);

      c.save();
      c.beginPath();
      c.rect(rx + 2, ry + 2, rw - 4, rh - 4);
      c.clip();

      // Upper Arena Backdrop with warm vintage spotlight cones
      const grad = c.createLinearGradient(0, ry, 0, floorY);
      grad.addColorStop(0, '#1e1b18');
      grad.addColorStop(0.6, '#362d26');
      grad.addColorStop(1, '#4b3e33');
      c.fillStyle = grad;
      c.fillRect(rx, ry, rw, floorY - ry);

      // Dual dramatic comic spotlight cones
      const drawBeam = (topX, botX, spread, tint) => {
        c.save();
        c.beginPath();
        c.moveTo(topX - 24, ry);
        c.lineTo(topX + 24, ry);
        c.lineTo(botX + spread, floorY);
        c.lineTo(botX - spread, floorY);
        c.closePath();
        c.fillStyle = tint;
        c.fill();
        c.restore();
      };
      drawBeam(rx + rw * 0.34, rx + rw * 0.38, 165 * s, 'rgba(255, 248, 220, 0.14)');
      drawBeam(rx + rw * 0.66, rx + rw * 0.62, 165 * s, 'rgba(255, 248, 220, 0.14)');

      // Corner Halftone Decorative Triangles (Red left, Blue right)
      if (patterns.redDots) {
        c.fillStyle = patterns.redDots;
        c.beginPath();
        c.moveTo(rx, ry);
        c.lineTo(rx + rw * 0.28, ry);
        c.lineTo(rx, ry + rh * 0.62);
        c.closePath();
        c.fill();
      }
      if (patterns.blueDots) {
        c.fillStyle = patterns.blueDots;
        c.beginPath();
        c.moveTo(rx + rw, ry);
        c.lineTo(rx + rw - rw * 0.28, ry);
        c.lineTo(rx + rw, ry + rh * 0.62);
        c.closePath();
        c.fill();
      }

      // Bouncing Comic Crowd Silhouettes behind the ring
      const crowdBaseY = floorY - 36 * s;
      const bounce = state.beatPulse * 7 * s;
      for (const person of crowd) {
        const px = rx + 24 + person.t * (rw - 48);
        const bob = Math.abs(Math.sin(state.clock * 3.2 + person.phase)) * 3 + bounce;
        const ph = 42 * s * person.hScale;
        const pw = 28 * s * person.wScale;
        const py = crowdBaseY - bob;

        c.fillStyle = '#181411';
        c.beginPath();
        c.arc(px, py - ph + 10 * s, 9.5 * s * person.wScale, 0, Math.PI * 2);
        c.fill();
        if (person.hat) {
          c.fillRect(px - 12 * s, py - ph + 3 * s, 24 * s, 3.5 * s);
        }
        drawRoundRect(px - pw * 0.5, py - ph + 18 * s, pw, ph, 9 * s);
        c.fill();
      }

      // Crowd 'OOH!' mini comic speech tags
      for (const tag of crowdTags) {
        const tx = rx + 50 + tag.t * (rw - 100);
        const ty = crowdBaseY - 58 * s - (1 - tag.life / tag.maxLife) * 16;
        c.save();
        c.globalAlpha = clamp(tag.life * 2, 0, 1);
        drawRoundRect(tx - 26, ty - 12, 52, 22, 8);
        c.fillStyle = PAL.creamLight;
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = '900 10px "Impact", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(tag.text, tx, ty - 1);
        c.restore();
      }

      // Perspective Boxing Ring Canvas Mat
      const matTopY = floorY - 38 * s;
      const matBotY = ry + rh;
      const topInset = Math.min(95 * s, rw * 0.11);

      c.beginPath();
      c.moveTo(rx + topInset, matTopY);
      c.lineTo(rx + rw - topInset, matTopY);
      c.lineTo(rx + rw + 14, matBotY);
      c.lineTo(rx - 14, matBotY);
      c.closePath();
      c.fillStyle = PAL.cream;
      c.fill();
      if (patterns.paper) {
        c.fillStyle = patterns.paper;
        c.fill();
      }
      c.lineWidth = 3.5;
      c.strokeStyle = PAL.ink;
      c.stroke();

      // Red & Blue painted ring apron edges
      c.fillStyle = PAL.red;
      c.beginPath();
      c.moveTo(rx + topInset, matTopY);
      c.lineTo(rx + rw * 0.5, matTopY);
      c.lineTo(rx + rw * 0.5, matTopY + 7 * s);
      c.lineTo(rx + topInset - 5, matTopY + 7 * s);
      c.closePath();
      c.fill();

      c.fillStyle = PAL.blue;
      c.beginPath();
      c.moveTo(rx + rw * 0.5, matTopY);
      c.lineTo(rx + rw - topInset, matTopY);
      c.lineTo(rx + rw - topInset + 5, matTopY + 7 * s);
      c.lineTo(rx + rw * 0.5, matTopY + 7 * s);
      c.closePath();
      c.fill();

      // Center Ring Vinyl-Beat Emblem on Floor
      c.save();
      c.translate(layout.centerX, floorY + 8 * s);
      c.scale(1 + state.beatPulse * 0.05, 0.32 + state.beatPulse * 0.02);
      c.beginPath();
      c.arc(0, 0, 88 * s, 0, Math.PI * 2);
      c.fillStyle = 'rgba(20, 17, 15, 0.10)';
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(20, 17, 15, 0.25)';
      c.stroke();
      c.beginPath();
      c.arc(0, 0, 52 * s, 0, Math.PI * 2);
      c.fillStyle = 'rgba(239, 68, 68, 0.16)';
      c.fill();
      c.restore();

      // Ring Corner Posts (Red Left, Blue Right) & Vibrating Ropes
      const postL = rx + topInset + 6 * s;
      const postR = rx + rw - topInset - 6 * s;
      const postTopY = matTopY - 122 * s;

      // 3 Taut Ring Ropes with damped spring oscillation
      const ropeColors = [PAL.red, PAL.creamLight, PAL.blueBright];
      for (let i = 0; i < 3; i++) {
        const ropeY = postTopY + (22 + i * 33) * s;
        const vib = Math.sin(state.ropePhase + i * 1.4) * state.ropeVib * s * (i === 1 ? 1.2 : 0.85);
        c.beginPath();
        c.moveTo(postL, ropeY);
        c.quadraticCurveTo(layout.centerX, ropeY + vib, postR, ropeY);
        c.lineWidth = 7 * s;
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 3.6 * s;
        c.strokeStyle = ropeColors[i];
        c.stroke();
      }

      // Corner Turnbuckle Pads
      const drawCornerPost = (px, col) => {
        drawRoundRect(px - 11 * s, postTopY - 8 * s, 22 * s, 134 * s, 6 * s);
        c.fillStyle = col;
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = PAL.ink;
        c.stroke();
        // Turnbuckle white pads
        for (let i = 0; i < 3; i++) {
          const py = postTopY + (16 + i * 33) * s;
          c.fillStyle = PAL.creamLight;
          c.fillRect(px - 8 * s, py, 16 * s, 11 * s);
          c.strokeRect(px - 8 * s, py, 16 * s, 11 * s);
        }
      };
      drawCornerPost(postL, PAL.red);
      drawCornerPost(postR, PAL.blue);

      // Radial Comic Action Speed-Lines on heavy impacts!
      if (state.speedLines > 0.03) {
        c.save();
        c.globalAlpha = state.speedLines * 0.45;
        c.strokeStyle = state.speedLinesColor;
        const cx = layout.centerX;
        const cy = floorY - 86 * s;
        const rays = 28;
        for (let i = 0; i < rays; i++) {
          const ang = (i / rays) * Math.PI * 2 + 0.11;
          const inner = (155 + (i % 3) * 28) * s;
          const outer = Math.max(rw, rh);
          c.lineWidth = (i % 2 === 0 ? 4.5 : 2.5) * s;
          c.beginPath();
          c.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
          c.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
          c.stroke();
        }
        c.restore();
      }

      // Draw Boxers (loser behind winner during KO, otherwise attacking boxer on top)
      const p1OnTop = state.p1.pose === 'super' || state.p1.pose === 'high' || state.p1.pose === 'low' || state.p2.pose === 'ko';
      if (p1OnTop) {
        drawComicBoxer(state.p2);
        drawComicBoxer(state.p1);
      } else {
        drawComicBoxer(state.p1);
        drawComicBoxer(state.p2);
      }

      // Particles (comic stars, halftone dots, flying sweat)
      for (const pt of particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.translate(pt.x, pt.y);
        c.rotate(pt.rot);
        if (pt.kind === 'star') {
          drawStarPolygon(0, 0, 5, pt.r * 1.45, pt.r * 0.6);
          c.fillStyle = pt.color;
          c.fill();
          c.lineWidth = 1.6;
          c.strokeStyle = PAL.ink;
          c.stroke();
        } else if (pt.kind === 'sweat') {
          c.beginPath();
          c.ellipse(0, 0, pt.r * 0.95, pt.r * 0.55, 0, 0, Math.PI * 2);
          c.fillStyle = pt.color;
          c.fill();
          c.lineWidth = 1.3;
          c.strokeStyle = PAL.ink;
          c.stroke();
        } else {
          c.beginPath();
          c.arc(0, 0, pt.r, 0, Math.PI * 2);
          c.fillStyle = pt.color;
          c.fill();
          c.lineWidth = 1.5;
          c.strokeStyle = PAL.ink;
          c.stroke();
        }
        c.restore();
      }

      // Comic Speech & Jagged Starburst SFX Bubbles inside Ring
      drawComicSfxBubbles();
      drawComicCallouts();
      drawRingBanners();

      c.restore();
    }

    function drawGlove(gx, gy, radius, color, hitFlash) {
      c.beginPath();
      c.arc(gx, gy, radius, 0, Math.PI * 2);
      c.fillStyle = hitFlash > 0.3 ? PAL.white : color;
      c.fill();
      c.lineWidth = 3.2;
      c.strokeStyle = PAL.ink;
      c.stroke();

      // Thumb ridge & comic glossy white specular arc
      c.beginPath();
      c.arc(gx - radius * 0.22, gy - radius * 0.25, radius * 0.42, Math.PI * 0.9, Math.PI * 1.75);
      c.lineWidth = 2.6;
      c.strokeStyle = 'rgba(255,255,255,0.78)';
      c.stroke();
    }

    function drawComicBoxer(b) {
      const s = layout.scale;
      const baseSpacing = Math.min(104 * s, layout.ringW * 0.14);
      const homeX = layout.centerX - b.dir * baseSpacing;
      const bx = homeX + b.offsetX * s;

      // Rhythmic boxing knee bounce synced to the drum beat!
      const rhythmBob =
        b.pose === 'stance'
          ? Math.sin((state.clock / state.beatInterval) * Math.PI * 2) * 4 * s - state.beatPulse * 5 * s
          : 0;
      const hunkered = b.queuedMove && !b.stumbled && state.phase === 'fight' ? 5 * s : 0;
      const by = layout.floorY + b.offsetY * s + rhythmBob + hunkered;

      // Draw Slip Afterimage Ghost ('残影') if dodging!
      if (b.afterimage > 0.08) {
        c.save();
        c.globalAlpha = b.afterimage * 0.34;
        drawBoxerBodyAt(b, bx + b.dir * 28 * s, by - 6 * s, s, true);
        c.restore();
      }

      drawBoxerBodyAt(b, bx, by, s, false);

      // Secret Queue '✓ 已蓄招' Thought Badge OR Stun Status Badge above head!
      const badgeX = bx - b.dir * 12 * s;
      const badgeY = by - 166 * s;

      if (b.stunBeats > 0 && state.phase === 'fight') {
        c.save();
        drawComicPanelBox(badgeX - 48, badgeY - 14, 96, 26, '#f3e8ff', 3, 2.2);
        c.fillStyle = '#6b21a8';
        c.font = '900 12px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`💫 眩晕 (${b.stunBeats}拍)`, badgeX, badgeY - 1);
        c.restore();
      } else if (state.phase === 'fight' && b.stumbled) {
        c.save();
        drawComicPanelBox(badgeX - 44, badgeY - 14, 88, 26, '#fee2e2', 3, 2.2);
        c.fillStyle = PAL.redDark;
        c.font = '900 12px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('✗ 乱拍踉跄!', badgeX, badgeY - 1);
        c.restore();
      } else if (state.phase === 'fight' && b.queuedMove) {
        const pop = 1 + b.lockPulse * 0.22;
        c.save();
        c.translate(badgeX, badgeY);
        c.scale(pop, pop);
        drawRoundRect(-36, -14, 72, 26, 12);
        c.fillStyle = PAL.yellow;
        c.fill();
        c.lineWidth = 2.6;
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = '900 13px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('✓ 已蓄招', 0, -0.5);
        c.restore();
      }
    }

    function drawBoxerBodyAt(b, bx, by, s, isGhost) {
      c.save();
      c.translate(bx, by);

      // Floor ink shadow
      if (!isGhost) {
        c.beginPath();
        c.ellipse(0, 4 * s, 40 * s, 10 * s, 0, 0, Math.PI * 2);
        c.fillStyle = 'rgba(20, 17, 15, 0.34)';
        c.fill();
      }

      // Mirror horizontally by b.dir so local +X is ALWAYS "forward toward opponent"!
      c.scale(b.dir, 1);

      let lean = 0.06;
      if (b.pose === 'high') lean = 0.24;
      else if (b.pose === 'low') lean = 0.34;
      else if (b.pose === 'super') lean = 0.38;
      else if (b.pose === 'slip') lean = -0.32;
      else if (b.pose === 'block') lean = -0.05;
      else if (b.pose === 'hitHigh' || b.pose === 'guardBreak') lean = -0.34;
      else if (b.pose === 'hitLow') lean = 0.22;
      else if (b.pose === 'stumble') lean = Math.sin(state.clock * 28) * 0.28 - 0.16;
      else if (b.pose === 'stun') lean = Math.sin(state.clock * 9) * 0.18;
      else if (b.pose === 'ko') lean = -1.38;

      const skin = b.hitFlash > 0.35 ? PAL.white : b.id === 1 ? '#f6c39b' : '#eab68c';
      const skinShade = b.hitFlash > 0.35 ? PAL.cream : '#d5996e';
      const mainCol = isGhost ? b.softColor : b.color;
      const gloveCol = b.id === 1 ? PAL.red : PAL.blueBright;

      // Super fiery comic aura!
      if (b.pose === 'super' || (b.meter >= MAX_METER && !isGhost && state.phase === 'fight')) {
        const bigSuper = b.pose === 'super';
        c.save();
        c.globalAlpha = bigSuper ? 0.78 : 0.32 + Math.sin(state.clock * 12) * 0.12;
        drawStarPolygon(-6 * s, -74 * s, 11, (bigSuper ? 78 : 54) * s, (bigSuper ? 48 : 34) * s, state.clock * 4);
        c.fillStyle = bigSuper ? PAL.gold : PAL.yellow;
        c.fill();
        c.lineWidth = 2.5;
        c.strokeStyle = PAL.red;
        c.stroke();
        c.restore();
      }

      // Legs & Boxing Boots (anchored near floor unless KO'd)
      const drawBootAndLeg = (hipX, hipY, footX, footY, kneeBend) => {
        const midX = (hipX + footX) * 0.5 + kneeBend;
        const midY = (hipY + footY) * 0.5 - 4 * s;
        c.beginPath();
        c.moveTo(hipX, hipY);
        c.quadraticCurveTo(midX, midY, footX, footY - 12 * s);
        c.lineWidth = 15 * s;
        c.lineCap = 'round';
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 9.5 * s;
        c.strokeStyle = skin;
        c.stroke();

        // Comic high-top boxing boot
        drawRoundRect(footX - 10 * s, footY - 18 * s, 24 * s, 18 * s, 5 * s);
        c.fillStyle = mainCol;
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = PAL.ink;
        c.stroke();
        // White boot stripe
        c.fillStyle = PAL.white;
        c.fillRect(footX - 6 * s, footY - 14 * s, 4 * s, 10 * s);
      };

      if (b.pose !== 'ko') {
        drawBootAndLeg(-14 * s, -48 * s, -26 * s, 0, -6 * s);
        drawBootAndLeg(12 * s, -48 * s, 22 * s, 0, 10 * s);
      }

      // Rotate upper body around waist pivot
      c.translate(0, -48 * s);
      c.rotate(lean);

      if (b.pose === 'ko') {
        drawBootAndLeg(-12 * s, 0, -28 * s, 42 * s, -4 * s);
        drawBootAndLeg(10 * s, 0, 18 * s, 44 * s, 6 * s);
      }

      // Rear Arm (drawn behind torso)
      if (b.pose === 'high' || b.pose === 'super') {
        const reach = (b.pose === 'super' ? 98 : 82) * s;
        const punchY = (b.pose === 'super' ? -52 : -56) * s;
        // Motion smear arc!
        if (!isGhost) {
          c.beginPath();
          c.moveTo(-10 * s, -46 * s);
          c.quadraticCurveTo(reach * 0.5, punchY - 22 * s, reach, punchY);
          c.lineWidth = (b.pose === 'super' ? 24 : 15) * s;
          c.strokeStyle = b.pose === 'super' ? 'rgba(250, 204, 21, 0.65)' : 'rgba(255, 248, 220, 0.55)';
          c.stroke();
        }
        c.beginPath();
        c.moveTo(-8 * s, -46 * s);
        c.lineTo(reach, punchY);
        c.lineWidth = 15 * s;
        c.lineCap = 'round';
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 9.5 * s;
        c.strokeStyle = skinShade;
        c.stroke();
        drawGlove(reach, punchY, (b.pose === 'super' ? 22 : 17.5) * s, gloveCol, b.hitFlash);
      } else {
        // Guarded rear hand near chin
        c.beginPath();
        c.moveTo(-10 * s, -44 * s);
        c.lineTo(10 * s, -24 * s);
        c.lineTo(22 * s, -48 * s);
        c.lineWidth = 14 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 9 * s;
        c.strokeStyle = skinShade;
        c.stroke();
        drawGlove(23 * s, -50 * s, 14.5 * s, gloveCol, b.hitFlash);
      }

      // Boxing Trunks with Championship Belt
      drawRoundRect(-22 * s, -14 * s, 44 * s, 26 * s, 7 * s);
      c.fillStyle = mainCol;
      c.fill();
      c.lineWidth = 3.2;
      c.strokeStyle = PAL.ink;
      c.stroke();
      // White side trim & gold belt band
      c.fillStyle = PAL.white;
      c.fillRect(10 * s, -12 * s, 5 * s, 22 * s);
      c.fillStyle = PAL.yellow;
      c.fillRect(-21 * s, -14 * s, 42 * s, 6 * s);
      c.strokeRect(-21 * s, -14 * s, 42 * s, 6 * s);

      // Muscular Comic Torso
      c.beginPath();
      c.moveTo(-20 * s, -14 * s);
      c.lineTo(-26 * s, -56 * s);
      c.quadraticCurveTo(0, -65 * s, 24 * s, -54 * s);
      c.lineTo(18 * s, -14 * s);
      c.closePath();
      c.fillStyle = skin;
      c.fill();
      c.lineWidth = 3.4;
      c.strokeStyle = PAL.ink;
      c.stroke();

      // Comic ink chest & rib contour lines
      c.beginPath();
      c.moveTo(-4 * s, -42 * s);
      c.quadraticCurveTo(10 * s, -40 * s, 16 * s, -44 * s);
      c.moveTo(4 * s, -31 * s);
      c.lineTo(13 * s, -31 * s);
      c.lineWidth = 2.2;
      c.strokeStyle = PAL.ink;
      c.stroke();

      // Head & Expressive Comic Face
      const headX = b.pose === 'hitHigh' ? -8 * s : 4 * s;
      const headY = -76 * s;
      c.beginPath();
      c.arc(headX, headY, 19 * s, 0, Math.PI * 2);
      c.fillStyle = skin;
      c.fill();
      c.lineWidth = 3.4;
      c.strokeStyle = PAL.ink;
      c.stroke();

      // Distinct Hair / Headband Silhouette (P1 Red Headband + Spiky Hair, P2 Blue Slick Wave Hair)
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(headX - 3 * s, headY - 4 * s, 19.5 * s, Math.PI * 0.82, Math.PI * 1.98);
      if (b.id === 1) {
        c.lineTo(headX + 21 * s, headY - 19 * s);
        c.lineTo(headX + 8 * s, headY - 25 * s);
        c.lineTo(headX - 4 * s, headY - 27 * s);
      } else {
        c.quadraticCurveTo(headX + 25 * s, headY - 24 * s, headX + 10 * s, headY - 14 * s);
      }
      c.closePath();
      c.fill();

      if (b.id === 1) {
        // P1 Red Fighter Headband + Flowing Tails
        c.fillStyle = PAL.red;
        c.fillRect(headX - 18 * s, headY - 12 * s, 36 * s, 6 * s);
        c.lineWidth = 2;
        c.strokeStyle = PAL.ink;
        c.strokeRect(headX - 18 * s, headY - 12 * s, 36 * s, 6 * s);
        c.beginPath();
        c.moveTo(headX - 18 * s, headY - 9 * s);
        c.lineTo(headX - 33 * s, headY - 15 * s);
        c.moveTo(headX - 18 * s, headY - 7 * s);
        c.lineTo(headX - 30 * s, headY - 3 * s);
        c.lineWidth = 3.5;
        c.strokeStyle = PAL.red;
        c.stroke();
      }

      // Eyes & Mouth Expression
      c.strokeStyle = PAL.ink;
      c.fillStyle = PAL.ink;
      if (b.pose === 'ko' || b.pose === 'hitHigh' || b.pose === 'hitLow' || b.pose === 'guardBreak') {
        // Comic 'X' / '>' wince eye!
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(headX + 5 * s, headY - 5 * s);
        c.lineTo(headX + 13 * s, headY + 1 * s);
        c.moveTo(headX + 13 * s, headY - 5 * s);
        c.lineTo(headX + 5 * s, headY + 1 * s);
        c.stroke();
        // Open shocked mouthguard
        c.fillStyle = PAL.white;
        c.fillRect(headX + 5 * s, headY + 6 * s, 10 * s, 6 * s);
        c.strokeRect(headX + 5 * s, headY + 6 * s, 10 * s, 6 * s);
      } else if (b.pose === 'stun' || b.pose === 'stumble') {
        // Dizzy spiral / O eye
        c.beginPath();
        c.arc(headX + 10 * s, headY - 2 * s, 4 * s, 0, Math.PI * 2);
        c.fillStyle = PAL.white;
        c.fill();
        c.lineWidth = 2;
        c.stroke();
        c.beginPath();
        c.arc(headX + 10 * s, headY - 2 * s, 1.5 * s, 0, Math.PI * 2);
        c.fillStyle = PAL.ink;
        c.fill();
      } else {
        // Fierce determined comic brow & eye!
        c.fillStyle = PAL.white;
        c.beginPath();
        c.arc(headX + 10 * s, headY - 2 * s, 3.8 * s, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.arc(headX + 11.2 * s, headY - 2 * s, 1.9 * s, 0, Math.PI * 2);
        c.fill();
        // Fierce eyebrow
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(headX + 4 * s, headY - 8 * s);
        c.lineTo(headX + 15 * s, headY - 5 * s);
        c.stroke();
        // Gritted white mouthguard grin
        c.fillStyle = PAL.white;
        c.fillRect(headX + 6 * s, headY + 6 * s, 10 * s, 4.5 * s);
        c.lineWidth = 1.8;
        c.strokeRect(headX + 6 * s, headY + 6 * s, 10 * s, 4.5 * s);
      }

      // Orbiting Golden Stars when Stunned!
      if (b.stunBeats > 0 || b.pose === 'stun') {
        for (let i = 0; i < 3; i++) {
          const ang = state.clock * 6 + (i * Math.PI * 2) / 3;
          const sx = headX + Math.cos(ang) * 24 * s;
          const sy = headY - 20 * s + Math.sin(ang) * 6 * s;
          drawStarPolygon(sx, sy, 5, 6.5 * s, 3 * s, ang);
          c.fillStyle = PAL.yellow;
          c.fill();
          c.lineWidth = 1.5;
          c.strokeStyle = PAL.ink;
          c.stroke();
        }
      }

      // Front Lead Arm (drawn in front of torso)
      if (b.pose === 'low') {
        // Sweeping Body Low Hook!
        const reach = 78 * s;
        const lowY = -20 * s;
        if (!isGhost) {
          c.beginPath();
          c.moveTo(-12 * s, -36 * s);
          c.quadraticCurveTo(reach * 0.45, 4 * s, reach, lowY);
          c.lineWidth = 15 * s;
          c.strokeStyle = 'rgba(249, 115, 22, 0.55)';
          c.stroke();
        }
        c.beginPath();
        c.moveTo(-12 * s, -42 * s);
        c.quadraticCurveTo(22 * s, -12 * s, reach, lowY);
        c.lineWidth = 15 * s;
        c.lineCap = 'round';
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 9.5 * s;
        c.strokeStyle = skin;
        c.stroke();
        drawGlove(reach, lowY, 18 * s, gloveCol, b.hitFlash);
      } else if (b.pose === 'block') {
        // High Peek-a-Boo Double Forearm Shell Guard + Comic Shield Arc!
        c.beginPath();
        c.moveTo(-6 * s, -42 * s);
        c.lineTo(16 * s, -28 * s);
        c.lineTo(18 * s, -66 * s);
        c.lineWidth = 16 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 10 * s;
        c.strokeStyle = skin;
        c.stroke();
        drawGlove(18 * s, -68 * s, 16.5 * s, gloveCol, b.hitFlash);

        // Glowing Comic Iron-Wall Shield Arc!
        c.beginPath();
        c.arc(10 * s, -48 * s, 38 * s, -Math.PI * 0.42, Math.PI * 0.42);
        c.lineWidth = (5 + b.shieldFlash * 4) * s;
        c.strokeStyle = PAL.blueSoft;
        c.stroke();
        c.lineWidth = 2.2 * s;
        c.strokeStyle = PAL.white;
        c.stroke();
      } else if (b.pose === 'guardBreak') {
        // Arms blown wide open!
        c.beginPath();
        c.moveTo(-12 * s, -44 * s);
        c.lineTo(-34 * s, -78 * s);
        c.lineWidth = 14 * s;
        c.lineCap = 'round';
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 9 * s;
        c.strokeStyle = skin;
        c.stroke();
        drawGlove(-36 * s, -80 * s, 15.5 * s, gloveCol, b.hitFlash);
      } else if (b.pose === 'victory') {
        // Raised Championship Gloves!
        c.beginPath();
        c.moveTo(-10 * s, -48 * s);
        c.lineTo(-16 * s, -98 * s);
        c.lineWidth = 15 * s;
        c.lineCap = 'round';
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 9.5 * s;
        c.strokeStyle = skin;
        c.stroke();
        drawGlove(-16 * s, -102 * s, 17 * s, gloveCol, 0);
      } else if (b.pose === 'slip') {
        // Slick Counter-Snap Jab ready while weaving low!
        c.beginPath();
        c.moveTo(-10 * s, -42 * s);
        c.lineTo(42 * s, -48 * s);
        c.lineWidth = 14 * s;
        c.lineCap = 'round';
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 9 * s;
        c.strokeStyle = skin;
        c.stroke();
        drawGlove(44 * s, -48 * s, 16 * s, gloveCol, b.hitFlash);
      } else {
        // Classic Rhythmic Boxing Lead Guard
        const bobGlove = Math.sin(state.clock * 9 + b.id) * 3 * s;
        c.beginPath();
        c.moveTo(-12 * s, -44 * s);
        c.lineTo(8 * s, -22 * s);
        c.lineTo(30 * s, -52 * s + bobGlove);
        c.lineWidth = 15 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.lineWidth = 9.5 * s;
        c.strokeStyle = skin;
        c.stroke();
        drawGlove(32 * s, -54 * s + bobGlove, 16 * s, gloveCol, b.hitFlash);
      }

      c.restore();
    }

    function drawComicSfxBubbles() {
      for (const b of sfxBubbles) {
        const t = 1 - b.life / b.maxLife;
        const pop = t < 0.14 ? lerp(0.4, 1.18, t / 0.14) : lerp(1.18, 0.96, (t - 0.14) / 0.86);
        const alpha = b.life < 0.18 ? b.life / 0.18 : 1;
        const px = layout.centerX + b.nx * layout.ringW * 0.44;
        const py = layout.ringY + b.ny * layout.ringH;

        c.save();
        c.globalAlpha = clamp(alpha, 0, 1);
        c.translate(px, py);
        c.rotate(b.rot);
        c.scale(pop, pop);

        c.font = '900 22px "Impact", "Arial Black", "PingFang SC", sans-serif';
        const tw = Math.max(76, c.measureText(b.text).width + 34);
        const rx = tw * 0.56;
        const ry = 30;

        if (b.jagged) {
          // 14-spike Jagged Comic Explosion Starburst!
          c.beginPath();
          const spikes = 14;
          for (let i = 0; i < spikes * 2; i++) {
            const mult = i % 2 === 0 ? 1.24 : 0.82;
            const ang = (i * Math.PI) / spikes;
            const vx = Math.cos(ang) * rx * mult;
            const vy = Math.sin(ang) * ry * mult;
            if (i === 0) c.moveTo(vx, vy);
            else c.lineTo(vx, vy);
          }
          c.closePath();
          c.fillStyle = PAL.ink;
          c.save();
          c.translate(4, 4);
          c.fill();
          c.restore();

          c.fillStyle = b.fill;
          c.fill();
          if (patterns.goldDots && b.fill === PAL.yellow) {
            c.fillStyle = patterns.goldDots;
            c.fill();
          }
          c.lineWidth = 3.2;
          c.strokeStyle = PAL.ink;
          c.stroke();
        } else {
          // Rounded Comic Speech Bubble
          drawRoundRect(-rx, -ry * 0.72, rx * 2, ry * 1.44, 16);
          c.fillStyle = b.fill;
          c.fill();
          c.lineWidth = 3;
          c.strokeStyle = PAL.ink;
          c.stroke();
        }

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = PAL.white;
        c.strokeText(b.text, 0, 1);
        c.fillStyle = b.textColor;
        c.fillText(b.text, 0, 1);
        c.restore();
      }
    }

    function drawComicCallouts() {
      for (const co of callouts) {
        const age = 1 - co.life / co.maxLife;
        const alpha = co.life < 0.22 ? co.life / 0.22 : 1;
        const px = layout.centerX + co.nx * layout.ringW * 0.45;
        const py = layout.ringY + co.ny * layout.ringH - age * 22;

        c.save();
        c.globalAlpha = clamp(alpha, 0, 1);
        c.font = `900 ${Math.round(co.size * clamp(layout.scale, 0.82, 1.12))}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.lineWidth = 6;
        c.strokeStyle = PAL.ink;
        c.strokeText(co.text, px + 2, py + 2);
        c.lineWidth = 4.5;
        c.strokeStyle = PAL.creamLight;
        c.strokeText(co.text, px, py);
        c.fillStyle = co.color;
        c.fillText(co.text, px, py);
        c.restore();
      }
    }

    function drawRingBanners() {
      if (state.phase === 'countin') {
        const cx = layout.centerX;
        const cy = layout.ringY + layout.ringH * 0.25;
        const bw = Math.min(340, layout.ringW - 40);
        drawComicPanelBox(cx - bw * 0.5, cy - 26, bw, 52, PAL.yellow, 5, 3.2);
        c.fillStyle = PAL.ink;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 22px "PingFang SC", "Impact", sans-serif';
        c.fillText(state.countLabel, cx, cy);
      } else if (state.bannerTimer > 0 && state.phase === 'fight') {
        const cx = layout.centerX;
        const cy = layout.ringY + layout.ringH * 0.22;
        c.save();
        c.globalAlpha = clamp(state.bannerTimer * 1.8, 0, 1);
        const bw = Math.min(350, layout.ringW - 40);
        drawComicPanelBox(cx - bw * 0.5, cy - 27, bw, 54, PAL.yellow, 5, 3.2);
        c.fillStyle = PAL.redDark;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 21px "Impact", "PingFang SC", sans-serif';
        c.fillText(state.centerBanner, cx, cy - 7);
        c.fillStyle = PAL.ink;
        c.font = '800 11.5px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.centerSub, cx, cy + 14);
        c.restore();
      }
    }

    // ---- Big Bottom Beat Track Panel (Converging Notches + Move Reveal Cards) ----
    function drawBeatTrackPanel() {
      const { trackX: tx, trackY: ty, trackW: tw, trackH: th } = layout;
      drawComicPanelBox(tx, ty, tw, th, PAL.creamLight, 5, 3.5);

      const cardW = clamp(tw * 0.165, 112, 168);
      const laneX = tx + cardW + 8;
      const laneW = tw - (cardW + 8) * 2;
      const laneCenterX = tx + tw * 0.5;
      const laneHalfW = laneW * 0.5;
      const laneY = ty + 8;
      const laneH = th - 16;
      const midY = laneY + laneH * 0.5;

      // Draw P1 (Left) and P2 (Right) Move Reveal / Secret Queue Cards
      const drawMoveCard = (b, cxCard, isP1) => {
        const warnShift = b.earlyWarnFlash > 0 ? Math.sin(b.earlyWarnFlash * 30) * 3 : 0;
        const showingReveal = b.revealTimer > 0;
        const meta = MOVE_META[b.lastMove] || MOVE_META.idle;

        let cardBg = PAL.cream;
        if (b.stunBeats > 0 && !showingReveal) cardBg = '#f3e8ff';
        else if (b.stumbled) cardBg = '#fee2e2';
        else if (b.queuedMove) cardBg = '#fef08a';
        else if (showingReveal) cardBg = PAL.white;

        drawComicPanelBox(cxCard + warnShift, laneY, cardW, laneH, cardBg, 3, 2.5);

        // Team accent bar
        c.fillStyle = b.color;
        c.fillRect(isP1 ? cxCard + warnShift + 2 : cxCard + warnShift + cardW - 8, laneY + 2, 6, laneH - 4);

        const midCardX = cxCard + warnShift + cardW * 0.5;
        c.textAlign = 'center';
        c.textBaseline = 'middle';

        if (state.phase === 'fight' && b.stunBeats > 0 && !showingReveal) {
          c.fillStyle = '#6b21a8';
          c.font = '900 15px "PingFang SC", system-ui, sans-serif';
          c.fillText(`💫 眩晕 ${b.stunBeats}拍`, midCardX, midY - 6);
          c.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
          c.fillText('无法出招', midCardX, midY + 14);
        } else if (state.phase === 'fight' && b.stumbled) {
          c.fillStyle = PAL.redDark;
          c.font = '900 15px "PingFang SC", system-ui, sans-serif';
          c.fillText('✗ 乱按踉跄!', midCardX, midY - 6);
          c.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
          c.fillText('本拍空门大开', midCardX, midY + 14);
        } else if (state.phase === 'fight' && b.queuedMove) {
          c.fillStyle = PAL.ink;
          c.font = '900 17px "PingFang SC", system-ui, sans-serif';
          c.fillText('✓ 暗招已锁', midCardX, midY - 7);
          c.fillStyle = PAL.inkSoft;
          c.font = '800 10.5px "PingFang SC", system-ui, sans-serif';
          c.fillText('鼓点前可改招', midCardX, midY + 14);
        } else if (showingReveal) {
          c.fillStyle = meta.color;
          c.font = '900 17px "PingFang SC", system-ui, sans-serif';
          c.fillText(`${meta.icon} ${meta.name}`, midCardX, midY - 7);
          c.fillStyle = b.lastPerfect ? PAL.gold : PAL.inkSoft;
          c.font = '900 10.5px "Impact", "PingFang SC", sans-serif';
          c.fillText(b.lastPerfect ? '★ PERFECT +1伤!' : meta.en, midCardX, midY + 14);
        } else {
          c.fillStyle = PAL.inkSoft;
          c.font = '800 13px "PingFang SC", system-ui, sans-serif';
          c.fillText(isP1 ? 'P1 待出招' : 'P2 待出招', midCardX, midY - 6);
          c.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
          c.fillText(isP1 ? 'W S A D / F' : 'I K J L / O', midCardX, midY + 13);
        }
      };

      drawMoveCard(state.p1, tx + 6, true);
      drawMoveCard(state.p2, tx + tw - cardW - 6, false);

      // Center Rhythm Convergence Track!
      c.save();
      drawComicPanelBox(laneX, laneY, laneW, laneH, '#1e1b18', 0, 2.8);
      c.beginPath();
      c.rect(laneX + 2, laneY + 2, laneW - 4, laneH - 4);
      c.clip();

      // How many beats wide is half of the track? Show 2.2 beats approaching from each side!
      const VISIBLE_BEATS = 2.15;
      const halfWindowFrac = 0.5 / VISIBLE_BEATS; // Half-beat input zone width
      const winHalfPx = laneHalfW * halfWindowFrac;
      const perfFrac = clamp(PERFECT_WINDOW / state.beatInterval, 0.06, 0.22) / VISIBLE_BEATS;
      const perfHalfPx = Math.max(10, laneHalfW * perfFrac);

      // Left Red tint & Right Blue tint rails
      c.fillStyle = 'rgba(239, 68, 68, 0.14)';
      c.fillRect(laneX, midY - 14, laneHalfW, 28);
      c.fillStyle = 'rgba(37, 99, 235, 0.16)';
      c.fillRect(laneCenterX, midY - 14, laneHalfW, 28);

      // Half-Beat Input Window Highlight ('[ 半拍出招区 ]')
      c.fillStyle = 'rgba(250, 204, 21, 0.18)';
      c.fillRect(laneCenterX - winHalfPx, laneY + 3, winHalfPx * 2, laneH - 6);
      c.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      c.lineWidth = 2;
      c.setLineDash([5, 4]);
      c.strokeRect(laneCenterX - winHalfPx, laneY + 4, winHalfPx * 2, laneH - 8);
      c.setLineDash([]);

      // ±60ms PERFECT Gold Bullseye Zone at Center
      c.fillStyle = 'rgba(245, 158, 11, 0.34)';
      c.fillRect(laneCenterX - perfHalfPx, laneY + 3, perfHalfPx * 2, laneH - 6);

      // Horizontal staff lines
      c.strokeStyle = 'rgba(255, 248, 220, 0.22)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(laneX, midY);
      c.lineTo(laneX + laneW, midY);
      c.stroke();

      // Zone labels at top & bottom of track
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.font = '800 10px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = PAL.yellow;
      c.fillText('▼ 半拍出招区 (PERFECT ±60ms) ▼', laneCenterX, laneY + 4);

      // Compute upcoming beat times to render symmetrical converging notches!
      if (state.phase === 'countin' || state.phase === 'fight') {
        const baseBeatTime = state.pendingResolve ? state.activeBeatTime : state.nextBeatTime;
        const baseBeatNum = state.pendingResolve ? state.beatCount : state.beatCount + 1;

        for (let k = 0; k < 4; k++) {
          const bTime = baseBeatTime + k * state.beatInterval;
          const beatsAway = (bTime - state.clock) / state.beatInterval;
          if (beatsAway < -0.12 || beatsAway > VISIBLE_BEATS) continue;

          const norm = Math.max(0, beatsAway / VISIBLE_BEATS);
          const dx = norm * laneHalfW;
          const bNum = state.phase === 'fight' ? baseBeatNum + k : 0;
          const isTempoBeat = state.phase === 'fight' && bNum > 0 && bNum % 8 === 0 && state.bpm < MAX_BPM;
          const inWindow = beatsAway <= 0.5;

          const drawNotch = (nx, col) => {
            const nh = inWindow ? laneH - 18 : laneH - 28;
            const nw = isTempoBeat ? 11 : inWindow ? 9 : 6.5;
            drawRoundRect(nx - nw * 0.5, midY - nh * 0.5, nw, nh, 3);
            c.fillStyle = isTempoBeat ? PAL.yellow : inWindow ? PAL.creamLight : col;
            c.fill();
            c.lineWidth = 2;
            c.strokeStyle = PAL.ink;
            c.stroke();

            if (isTempoBeat) {
              c.fillStyle = PAL.yellow;
              c.font = '900 9px "Impact", sans-serif';
              c.textAlign = 'center';
              c.textBaseline = 'bottom';
              c.fillText('⚡+6', nx, laneY + laneH - 3);
            }
          };

          drawNotch(laneCenterX - dx, PAL.red);
          drawNotch(laneCenterX + dx, PAL.blueBright);
        }
      }

      // Center Impact Line & Beat Pulse Diamond!
      const impactScale = 1 + state.beatPulse * 0.38;
      c.strokeStyle = state.beatPulse > 0.3 ? PAL.yellow : PAL.creamLight;
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(laneCenterX, laneY + 2);
      c.lineTo(laneCenterX, laneY + laneH - 2);
      c.stroke();

      c.save();
      c.translate(laneCenterX, midY);
      c.scale(impactScale, impactScale);
      c.rotate(Math.PI * 0.25);
      c.fillStyle = state.beatPulse > 0.25 ? PAL.yellow : PAL.cream;
      c.fillRect(-9, -9, 18, 18);
      c.lineWidth = 2.6;
      c.strokeStyle = PAL.ink;
      c.strokeRect(-9, -9, 18, 18);
      c.restore();

      c.restore();
    }

    // ---- Slim Persistent Controls Footer ----
    function drawControlsFooter() {
      const fy = layout.footerY;
      const fh = H - fy;
      c.fillStyle = PAL.ink;
      c.fillRect(0, fy, W, fh);

      c.fillStyle = PAL.cream;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 ${W < 760 ? 10.5 : 12}px "PingFang SC", system-ui, sans-serif`;
      c.fillText(
        'P1: W上拳 · S下拳 · A格挡 · D闪避 · F必杀 ｜ P2: I · K · J · L · O   (鼓点前半拍暗选 · 同拍结算)',
        W * 0.5,
        fy + fh * 0.5,
        W - 20
      );
    }

    // ---- Non-Blocking 3.5s Quick-Teach Card ("玩法速览") ----
    function drawQuickTutorialCard() {
      if (state.tutorialTimer <= 0) return;
      const alpha = clamp(state.tutorialTimer / 0.45, 0, 1) * 0.95;
      const cw = Math.min(540, W - 32);
      const ch = 176;
      const cx = (W - cw) * 0.5;
      const cy = layout.ringY + Math.max(10, (layout.ringH - ch) * 0.5);
      const showWheel = cw >= 460;
      const textMaxW = showWheel ? cw - 158 : cw - 28;

      c.save();
      c.globalAlpha = alpha;
      drawComicPanelBox(cx, cy, cw, ch, 'rgba(255, 253, 242, 0.96)', 6, 3.2);

      // Header ribbon
      c.fillStyle = PAL.yellow;
      c.fillRect(cx + 2, cy + 2, cw - 4, 30);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx, cy + 32);
      c.lineTo(cx + cw, cy + 32);
      c.stroke();

      c.fillStyle = PAL.ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '900 13.5px "PingFang SC", system-ui, sans-serif';
      c.fillText('🥊 玩法速览 · 踩拍心理博弈 (按任意键即刻开打)', cx + cw * 0.5, cy + 17, cw - 20);

      // 4 concise Chinese lines on left
      c.textAlign = 'left';
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      const lx = cx + 14;
      c.fillStyle = PAL.ink;
      c.fillText('① 半拍暗选：节拍进底部【半拍区】按键蓄招(仅显✓)', lx, cy + 54, textMaxW);
      c.fillText('② 同拍亮招：鼓点落下同时结算! ±60ms得 PERFECT+1伤', lx, cy + 80, textMaxW);
      c.fillStyle = PAL.redDark;
      c.fillText('③ 四招克制：上拳抓闪 · 闪避反下 · 下拳破挡 · 格挡反上', lx, cy + 106, textMaxW);
      c.fillStyle = PAL.blue;
      c.fillText('④ 必杀(F/O)：满气破万物(3伤)，唯被【格挡】震晕2拍!', lx, cy + 132, textMaxW);

      c.fillStyle = PAL.inkSoft;
      c.font = '700 11px "PingFang SC", system-ui, sans-serif';
      c.fillText('提示：切勿在半拍区外乱按，反拍连按会【踉跄】露破绽!', lx, cy + 157, textMaxW);

      // Mini Clockwise 4-Move Counter Diagram on Right
      if (showWheel) {
        const wx = cx + cw - 74;
        const wy = cy + 103;
        const rad = 42;

        // Clockwise ring & arrowheads
        c.beginPath();
        c.arc(wx, wy, rad, 0, Math.PI * 2);
        c.lineWidth = 2.2;
        c.strokeStyle = PAL.inkSoft;
        c.setLineDash([4, 3]);
        c.stroke();
        c.setLineDash([]);

        const nodes = [
          { dx: 0, dy: -rad, label: '↑上', col: '#fee2e2', border: PAL.red },
          { dx: rad, dy: 0, label: '↝闪', col: '#dcfce7', border: PAL.green },
          { dx: 0, dy: rad, label: '↓下', col: '#ffedd5', border: PAL.orange },
          { dx: -rad, dy: 0, label: '🛡挡', col: '#dbeafe', border: PAL.blueBright },
        ];

        // Clockwise diagonal arrows between nodes
        const arrows = [
          [16, -34, 34, -16],
          [34, 16, 16, 34],
          [-16, 34, -34, 16],
          [-34, -16, -16, -34],
        ];
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        for (const [x1, y1, x2, y2] of arrows) {
          c.beginPath();
          c.moveTo(wx + x1, wy + y1);
          c.lineTo(wx + x2, wy + y2);
          c.stroke();
        }

        for (const nd of nodes) {
          drawRoundRect(wx + nd.dx - 18, wy + nd.dy - 11, 36, 22, 6);
          c.fillStyle = nd.col;
          c.fill();
          c.lineWidth = 2;
          c.strokeStyle = nd.border;
          c.stroke();
          c.fillStyle = PAL.ink;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.font = '900 10.5px "PingFang SC", system-ui, sans-serif';
          c.fillText(nd.label, wx + nd.dx, wy + nd.dy);
        }

        // Center Super Star icon
        drawRoundRect(wx - 15, wy - 10, 30, 20, 5);
        c.fillStyle = PAL.yellow;
        c.fill();
        c.lineWidth = 1.8;
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = '900 9.5px "PingFang SC", sans-serif';
        c.fillText('★必杀', wx, wy);
      }

      c.restore();
    }

    // ---- Championship Comic Issue Match-Over Overlay ----
    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(20, 17, 15, 0.66)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(468, W - 32);
      const ch = 336;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const p1Won = state.winner === 1;
      const winCol = p1Won ? PAL.red : PAL.blue;
      const winName = p1Won ? state.p1.name : state.p2.name;

      drawComicPanelBox(cx, cy, cw, ch, PAL.creamLight, 8, 4);

      // Halftone banner strip
      c.fillStyle = PAL.yellow;
      c.fillRect(cx + 3, cy + 3, cw - 6, 42);
      if (patterns.goldDots) {
        c.fillStyle = patterns.goldDots;
        c.fillRect(cx + 3, cy + 3, cw - 6, 42);
      }
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(cx, cy + 45);
      c.lineTo(cx + cw, cy + 45);
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.ink;
      c.font = '900 15px "Impact", "PingFang SC", sans-serif';
      c.fillText('★ BEAT BOXING CHAMPIONSHIP · 节拍拳王争霸赛 ★', W * 0.5, cy + 24);

      c.fillStyle = winCol;
      c.font = '900 26px "PingFang SC", system-ui, sans-serif';
      c.fillText(`${winName} 夺得金腰带!`, W * 0.5, cy + 76);

      c.fillStyle = PAL.ink;
      c.font = '900 36px "Impact", system-ui, sans-serif';
      c.fillText(`${state.p1.kos}   :   ${state.p2.kos}`, W * 0.5, cy + 118);

      // Per-player rhythm & combat stats panel
      const sx = cx + 20;
      const sy = cy + 144;
      const sw = cw - 40;
      const sh = 114;
      drawComicPanelBox(sx, sy, sw, sh, PAL.cream, 3, 2.2);

      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = PAL.ink;
      const rows = [
        `PERFECT 精准卡拍:  P1 ${state.p1.perfectCount} 次   ｜   P2 ${state.p2.perfectCount} 次`,
        `格挡 / 闪避反击:  P1 ${state.p1.counters} 次   ｜   P2 ${state.p2.counters} 次`,
        `下拳破防 / 必杀命中:  P1 ${state.p1.guardBreaks}/${state.p1.supersLanded}   ｜   P2 ${state.p2.guardBreaks}/${state.p2.supersLanded}`,
        `反拍踉跄失误:  P1 ${state.p1.stumbleCount} 次   ｜   P2 ${state.p2.stumbleCount} 次  (最高 ${state.peakBpm} BPM)`,
      ];
      for (let i = 0; i < rows.length; i++) {
        c.fillText(rows[i], W * 0.5, sy + 18 + i * 25);
      }

      // Clickable Rematch Button
      const bw = 228;
      const bh = 46;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawComicPanelBox(bx, by, bw, bh, winCol, 4, 3);
      c.fillStyle = PAL.white;
      c.font = '900 16px "PingFang SC", system-ui, sans-serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);

      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.2) {
        const t = state.time || 0;
        c.translate(Math.sin(t * 97.3) * 0.5 * state.shake, Math.cos(t * 113.7) * 0.5 * state.shake);
      }
      drawPageBackgroundAndMasthead();
      drawFighterHud();
      drawBoxingRingPanel();
      drawBeatTrackPanel();
      drawControlsFooter();
      drawQuickTutorialCard();
      drawMatchOverOverlay();
      c.restore();
    }

    // ---- Input Handling (ONLY 5 keys per player + Space/Enter rematch on matchover) ----
    const PREVENT_CODES = new Set([
      'Space',
      'Enter',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);

    const P1_MAP = {
      KeyW: 'high',
      KeyS: 'low',
      KeyA: 'block',
      KeyD: 'slip',
      KeyF: 'super',
    };

    const P2_MAP = {
      ArrowUp: 'high',
      ArrowDown: 'low',
      ArrowLeft: 'block',
      ArrowRight: 'slip',
      Enter: 'super',
    };

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') {
          resetMatch();
        }
        return;
      }

      if (P1_MAP[e.code]) {
        handleMoveInput(state.p1, P1_MAP[e.code]);
        return;
      }
      if (P2_MAP[e.code]) {
        handleMoveInput(state.p2, P2_MAP[e.code]);
        return;
      }

      if (state.tutorialTimer > 0) {
        state.tutorialTimer = 0;
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state) return;
      if (state.tutorialTimer > 0 && state.phase !== 'matchover') {
        state.tutorialTimer = 0;
        return;
      }
      if (state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        resetMatch();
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

    initPatterns();
    initCrowd();
    resetMatch();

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
        resetMatch();
      },
    };
  },
};
