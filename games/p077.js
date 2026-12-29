// p077 - 灵魂互换·捉迷藏 (Soul Swap Tag)
// Visual Style: 孟菲斯80年代波普 (Memphis Group 1980s Pop)
// Palette: ['#fff7e6', '#ff4f9a', '#2b59ff']
// Core twist: the "IT" role belongs to a BODY, not a player. Every 5-9s the two
// players' souls swap bodies — the hunter can become the hunted in an instant.

export default {
  id: 'p077',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      cream: '#fff7e6',
      creamDeep: '#f3e3c3',
      floor: '#fffbf3',
      pink: '#ff4f9a',
      pinkDark: '#d42e74',
      pinkPale: '#ffc4dd',
      blue: '#2b59ff',
      blueDark: '#1838c0',
      bluePale: '#bccaff',
      yellow: '#ffd23f',
      yellowPale: '#ffe995',
      mint: '#5fe3c0',
      mintPale: '#c3f6e6',
      lilac: '#b991ff',
      ink: '#15111a',
      white: '#ffffff',
    };
    // Player (soul) identity colors — distinct from body colors
    const PCOL = ['#ff8a1a', '#8f55ff'];
    const PNAME = ['P1', 'P2'];
    const BODY_COL = [PAL.pink, PAL.blue];
    const BODY_NAME = ['粉色', '蓝色'];
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",system-ui,-apple-system,sans-serif';
    const font = (size, weight = 900) => `${weight} ${Math.round(size)}px ${FONT}`;

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // ---- Logical layout: 1000 x 730 (HUD 0-70, arena 70-690, strip 692-728) ----
    const LW = 1000;
    const LH = 730;
    const AY = 70;
    const AW = 1000;
    const AH = 620;
    const STRIP_Y = 698;

    // ---- Tuning ----
    const STEP = 1 / 120;
    const BODY_R = 22;
    const RUN_SPEED = 262;
    const IT_SPEED = 286;
    const ACCEL = 11;
    const FRICTION = 7.5;
    const DASH_SPEED = 640;
    const DASH_T = 0.25;
    const DASH_CD = 2.5;
    const ROUND_TIME = 60;
    const WARN_TIME = 1.2;
    const SWAP_MIN = 5;
    const SWAP_MAX = 9;
    const TAG_POINTS = 5;
    const IMMUNE_T = 1.0;
    const AMBUSH_WINDOW = 2.0;

    const KEYMAP = [
      { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', dash: 'KeyF' },
      { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', dash: 'Enter' },
    ];
    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    const held = new Set();

    // ---- Arena geometry (point-symmetric for fairness) ----
    const CIRCLES = [];
    const ZIGS = [];
    const SEGS = [];
    function addCircle(x, y, r, color, pattern, mirror = true) {
      CIRCLES.push({ x, y, r, color, pattern });
      if (mirror) CIRCLES.push({ x: AW - x, y: AH - y, r, color, pattern });
    }
    function addZig(pts, color, t) {
      const sets = [pts, pts.map(([x, y]) => [AW - x, AH - y])];
      for (const p of sets) {
        ZIGS.push({ pts: p, color, t });
        for (let i = 0; i < p.length - 1; i++) {
          SEGS.push({ ax: p[i][0], ay: p[i][1], bx: p[i + 1][0], by: p[i + 1][1], r: t / 2 });
        }
      }
    }
    addCircle(500, 310, 50, PAL.yellow, 'dots', false);
    addCircle(225, 165, 40, PAL.mint, 'stripes');
    addCircle(360, 560, 24, PAL.yellow, 'ring');
    addZig([[140, 450], [185, 492], [230, 450], [275, 492], [320, 450]], PAL.yellow, 16);
    addZig([[410, 58], [442, 98], [410, 138], [442, 178]], PAL.mint, 16);
    const HOOPS = [{ x: 110, y: 100 }, { x: 890, y: 520 }];
    const SPAWN = [{ x: 290, y: 310 }, { x: 710, y: 310 }];

    // ---- Procedural decor (seeded so it is identical every load) ----
    const rng = createSeededRng(77185);
    const DECOR_COLS = [PAL.pink, PAL.blue, PAL.yellow, PAL.mint, PAL.ink, PAL.lilac];
    const terrazzo = [];
    for (let i = 0; i < 170; i++) {
      terrazzo.push({
        x: rng(), y: rng(), r: 1.5 + rng() * 4.5, rot: rng() * Math.PI * 2,
        color: DECOR_COLS[Math.floor(rng() * DECOR_COLS.length)],
        shape: rng() < 0.6 ? 'dot' : (rng() < 0.5 ? 'tri' : 'bar'),
      });
    }
    const floorBits = [];
    for (let i = 0; i < 26; i++) {
      floorBits.push({
        x: 30 + rng() * (AW - 60), y: 30 + rng() * (AH - 60), s: 7 + rng() * 9, rot: rng() * Math.PI * 2,
        color: DECOR_COLS[Math.floor(rng() * 5)], kind: rng() < 0.55 ? 'tri' : 'dot',
      });
    }
    const floorSquiggles = [];
    for (let i = 0; i < 7; i++) {
      floorSquiggles.push({
        x: 60 + rng() * (AW - 160), y: 40 + rng() * (AH - 80), len: 60 + rng() * 60,
        amp: 5 + rng() * 5, waves: 3 + Math.floor(rng() * 3), rot: (rng() - 0.5) * 1.6,
        color: [PAL.pink, PAL.blue, PAL.lilac, PAL.mint][i % 4],
      });
    }
    const wipeBits = [];
    for (let i = 0; i < 54; i++) {
      wipeBits.push({
        u: rng() - 0.5, v: rng() - 0.5, s: 0.012 + rng() * 0.022, rot: rng() * Math.PI * 2,
        color: [PAL.yellow, PAL.mint, PAL.white, PAL.ink, PAL.lilac][Math.floor(rng() * 5)],
        shape: ['tri', 'dot', 'squig', 'bar'][Math.floor(rng() * 4)],
      });
    }
    const ARP = [];
    for (let i = 0; i < 12; i++) ARP.push(330 * Math.pow(2, i / 6));

    // ---- View mapping ----
    const vm = { s: 1, ox: 0, oy: 0 };
    function computeView() {
      vm.s = Math.max(0.1, Math.min((W - 14) / (LW + 10), (H - 10) / LH));
      vm.ox = (W - LW * vm.s) / 2;
      vm.oy = (H - LH * vm.s) / 2;
    }
    function toLogical(px, py) {
      return { x: (px - vm.ox) / vm.s, y: (py - vm.oy) / vm.s };
    }

    // ---- Effects state ----
    let particles = [];
    let callouts = [];
    let trails = [];
    let orbs = [];
    let wipe = null;
    let cardT = 3.8; // quick-rules card, only on first load
    let animT = 0;
    let physAcc = 0;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let state = null;

    const rand = (a, b) => a + Math.random() * (b - a);

    function makeBody(i) {
      return {
        i, x: SPAWN[i].x, y: SPAWN[i].y, vx: 0, vy: 0,
        faceX: i === 0 ? 1 : -1, faceY: 0,
        dashT: 0, dashDx: 0, dashDy: 0, trailT: 0,
        stun: 0, hoopCd: 0, squash: 0, squashPhase: 0, bumpCd: 0,
      };
    }
    function makeStats() {
      return { tags: 0, ambush: 0, escape: 0, dashes: 0, teleports: 0, points: 0, roundsWon: 0 };
    }
    function makePlayer(i) {
      return { i, body: i, dashCd: 0, dashWasCd: false, readyPop: 0, score: 0, acc: 0, stats: makeStats() };
    }

    function resetMatch() {
      particles = [];
      callouts = [];
      trails = [];
      orbs = [];
      wipe = null;
      physAcc = 0;
      held.clear();
      state = {
        phase: 'intro', phaseT: 1.5, round: 1, wins: [0, 0],
        bodies: [makeBody(0), makeBody(1)],
        players: [makePlayer(0), makePlayer(1)],
        it: 0, immune: 0, timeLeft: ROUND_TIME, time: 0,
        swapIn: rand(SWAP_MIN, SWAP_MAX), warning: false, lastDigit: 0, arpIdx: 0, digitPop: 0,
        swapLabelT: 0, totalSwaps: 0, roundSwaps: 0, lastSwapAt: -99,
        hitStop: 0, shake: 0, flash: 0, warned10: false, lastBeepSec: 99,
        roundWinner: 0, roundScores: [0, 0], matchPending: false, winner: -1, overT: 0,
        hudDirty: true, goFlash: 0,
      };
      computeView();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      sIntro();
    }

    function resetRound() {
      const S = state;
      trails = [];
      orbs = [];
      S.round += 1;
      S.bodies = [makeBody(0), makeBody(1)];
      for (const p of S.players) {
        p.body = p.i; p.dashCd = 0; p.dashWasCd = false; p.score = 0; p.acc = 0;
      }
      S.it = (S.round - 1) % 2;
      S.immune = 0;
      S.timeLeft = ROUND_TIME;
      S.swapIn = rand(SWAP_MIN, SWAP_MAX);
      S.warning = false;
      S.lastDigit = 0;
      S.roundSwaps = 0;
      S.lastSwapAt = -99;
      S.swapLabelT = 0;
      S.warned10 = false;
      S.lastBeepSec = 99;
      S.phase = 'intro';
      S.phaseT = 1.3;
      S.matchPending = false;
      S.hudDirty = true;
      sIntro();
    }

    function updateHud() {
      if (!state) return;
      const S = state;
      ctx.setHudInfo(`P1 ${S.wins[0]} : ${S.wins[1]} P2 · 第${S.round}局 本局${S.players[0].score}-${S.players[1].score} (先得${getTargetScore()}分)`);
    }

    function ctrlOf(bodyIdx) {
      return state.players[0].body === bodyIdx ? 0 : 1;
    }

    // ---- FX helpers ----
    function addCallout(text, x, y, color, size = 34, dur = 1.1, vy = -36) {
      callouts.push({ text, x, y, color, size, life: dur, max: dur, vy });
    }
    function burst(x, y, n, colors, speed = 260, life = 0.8) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.9);
        particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14,
          s: 4 + Math.random() * 6, color: colors[Math.floor(Math.random() * colors.length)],
          shape: ['tri', 'dot', 'squig', 'bar'][Math.floor(Math.random() * 4)],
          life: life * (0.6 + Math.random() * 0.6), max: life * 1.2, drag: 3.2,
        });
      }
    }
    function puff(x, y, dx, dy, n = 6) {
      for (let k = 0; k < n; k++) {
        particles.push({
          x: x - dx * 14 + (Math.random() - 0.5) * 14, y: y - dy * 14 + (Math.random() - 0.5) * 14,
          vx: -dx * rand(60, 150) + (Math.random() - 0.5) * 60, vy: -dy * rand(60, 150) + (Math.random() - 0.5) * 60,
          rot: 0, vr: 0, s: 5 + Math.random() * 5, color: 'rgba(21,17,26,0.22)', shape: 'puff',
          life: 0.35 + Math.random() * 0.2, max: 0.55, drag: 4,
        });
      }
    }

    // ---- Bespoke synth audio ----
    const AU = ctx.audio;
    function sTick() { AU.playTone(1560, 0.03, 'square', 0.03); }
    function sCount(d) {
      const f = 520 + (3 - d) * 190;
      AU.playTone(f, 0.13, 'square', 0.11);
      AU.playTone(f * 1.5, 0.13, 'triangle', 0.07);
    }
    function sArp(i) { AU.playTone(ARP[i], 0.09, 'triangle', 0.07, ARP[i] * 1.03); }
    function sWhoosh() {
      AU.playNoise(0.45, 0.3, 300, 7000);
      AU.playTone(170, 0.42, 'sawtooth', 0.08, 1300);
      AU.playTone(1300, 0.38, 'sine', 0.08, 260);
      AU.playTone(784, 0.25, 'triangle', 0.1, 1568);
    }
    function sBoing() {
      AU.playTone(150, 0.34, 'sine', 0.38, 640);
      AU.playTone(300, 0.2, 'triangle', 0.16, 980);
      AU.playNoise(0.05, 0.2, 800, 4200);
    }
    function sDash() {
      AU.playNoise(0.14, 0.15, 1200, 6500);
      AU.playTone(420, 0.12, 'triangle', 0.08, 960);
    }
    function sDeny() { AU.playTone(180, 0.07, 'square', 0.05, 140); }
    function sReady(pi) { AU.playTone(pi === 0 ? 1320 : 1180, 0.05, 'sine', 0.06, 1760); }
    function sTeleport() {
      AU.playTone(300, 0.2, 'sine', 0.14, 1700);
      AU.playTone(1700, 0.22, 'triangle', 0.06, 420);
    }
    function sBump(v) { AU.playTone(115, 0.06, 'square', Math.min(0.09, v / 3500), 60); }
    function sIntro() {
      AU.playTone(523, 0.1, 'square', 0.08);
      ctx.setTimeout(() => AU.playTone(659, 0.1, 'square', 0.08), 110);
    }
    function sGo() {
      AU.playTone(784, 0.16, 'square', 0.12);
      AU.playTone(1175, 0.22, 'triangle', 0.09);
      AU.playNoise(0.08, 0.1, 2000, 7000);
    }
    function sRoundEnd() {
      [523, 659, 784, 1047].forEach((f, k) => ctx.setTimeout(() => AU.playTone(f, 0.2, 'square', 0.1), k * 95));
      AU.playNoise(0.3, 0.14, 1500, 8000);
    }
    function sMatch() {
      [392, 523, 659, 784, 1047, 1319].forEach((f, k) => ctx.setTimeout(() => {
        AU.playTone(f, 0.26, 'triangle', 0.13);
        AU.playTone(f / 2, 0.26, 'square', 0.05);
      }, k * 120));
    }
    function sBeep() { AU.playTone(980, 0.08, 'square', 0.09); }

    // ---- Input ----
    function inputDir(pi) {
      const k = KEYMAP[pi];
      let x = (held.has(k.r) ? 1 : 0) - (held.has(k.l) ? 1 : 0);
      let y = (held.has(k.d) ? 1 : 0) - (held.has(k.u) ? 1 : 0);
      const m = Math.hypot(x, y);
      if (m > 0) { x /= m; y /= m; }
      return { x, y };
    }

    function tryDash(pi) {
      const S = state;
      if (S.phase !== 'play') return;
      const p = S.players[pi];
      const b = S.bodies[p.body];
      if (p.dashCd > 0 || b.stun > 0) { sDeny(); return; }
      const inp = inputDir(pi);
      let dx = inp.x;
      let dy = inp.y;
      if (!dx && !dy) {
        dx = b.faceX; dy = b.faceY;
        const m = Math.hypot(dx, dy);
        if (m < 1e-6) { dx = 1; dy = 0; } else { dx /= m; dy /= m; }
      }
      b.dashT = DASH_T;
      b.dashDx = dx;
      b.dashDy = dy;
      b.trailT = 0;
      p.dashCd = DASH_CD;
      p.dashWasCd = true;
      p.stats.dashes += 1;
      puff(b.x, b.y, dx, dy, 8);
      sDash();
    }

    // ---- Physics ----
    function pushOut(b, cx, cy, minD) {
      const dx = b.x - cx;
      const dy = b.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD) return;
      const d = Math.sqrt(d2);
      let nx = 1;
      let ny = 0;
      if (d > 1e-6) { nx = dx / d; ny = dy / d; }
      b.x = cx + nx * minD;
      b.y = cy + ny * minD;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= vn * 1.35 * nx;
        b.vy -= vn * 1.35 * ny;
        bumped(b, -vn);
      }
    }
    function bumped(b, v) {
      if (v > 230 && b.bumpCd <= 0) {
        b.bumpCd = 0.15;
        b.squash = Math.max(b.squash, 0.35);
        b.squashPhase = 0;
        sBump(v);
      }
    }
    function collideWorld(b) {
      const R = BODY_R;
      if (b.x < R) { b.x = R; if (b.vx < 0) { bumped(b, -b.vx); b.vx = -b.vx * 0.35; } }
      if (b.x > AW - R) { b.x = AW - R; if (b.vx > 0) { bumped(b, b.vx); b.vx = -b.vx * 0.35; } }
      if (b.y < R) { b.y = R; if (b.vy < 0) { bumped(b, -b.vy); b.vy = -b.vy * 0.35; } }
      if (b.y > AH - R) { b.y = AH - R; if (b.vy > 0) { bumped(b, b.vy); b.vy = -b.vy * 0.35; } }
      for (const o of CIRCLES) pushOut(b, o.x, o.y, o.r + R);
      for (const s of SEGS) {
        const ex = s.bx - s.ax;
        const ey = s.by - s.ay;
        const len2 = ex * ex + ey * ey;
        let t = len2 > 0 ? ((b.x - s.ax) * ex + (b.y - s.ay) * ey) / len2 : 0;
        t = clamp(t, 0, 1);
        pushOut(b, s.ax + ex * t, s.ay + ey * t, s.r + R);
      }
    }

    function checkHoops(b) {
      if (b.hoopCd > 0) return;
      for (let h = 0; h < 2; h++) {
        const hp = HOOPS[h];
        if (Math.hypot(b.x - hp.x, b.y - hp.y) < 20) {
          const out = HOOPS[1 - h];
          let dx = b.vx;
          let dy = b.vy;
          let m = Math.hypot(dx, dy);
          if (m < 20) { dx = AW / 2 - out.x; dy = AH / 2 - out.y; m = Math.hypot(dx, dy) || 1; }
          dx /= m; dy /= m;
          burst(b.x, b.y, 14, [BODY_COL[b.i], PAL.yellow, PAL.white], 200, 0.5);
          b.x = out.x + dx * 36;
          b.y = out.y + dy * 36;
          b.hoopCd = 0.9;
          b.squash = 0.6;
          b.squashPhase = 0;
          burst(b.x, b.y, 18, [BODY_COL[b.i], PAL.yellow, PAL.mint], 240, 0.6);
          if (state.phase === 'play') state.players[ctrlOf(b.i)].stats.teleports += 1;
          addCallout('传送!', b.x, b.y - 50, BODY_COL[b.i], 24, 0.7);
          sTeleport();
          return;
        }
      }
    }

    function collideBodies() {
      const S = state;
      const A = S.bodies[0];
      const B = S.bodies[1];
      const dx = B.x - A.x;
      const dy = B.y - A.y;
      const d = Math.hypot(dx, dy);
      const minD = BODY_R * 2;
      if (d >= minD) return;
      if (S.phase === 'play' && S.immune <= 0) { doTag(); return; }
      let nx = 1;
      let ny = 0;
      if (d > 1e-6) { nx = dx / d; ny = dy / d; }
      const o = (minD - d) / 2;
      A.x -= nx * o; A.y -= ny * o;
      B.x += nx * o; B.y += ny * o;
      const rv = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
      if (rv < 0) {
        const j = rv * 0.8;
        A.vx += nx * j; A.vy += ny * j;
        B.vx -= nx * j; B.vy -= ny * j;
      }
    }

    function doTag() {
      const S = state;
      const itB = S.bodies[S.it];
      const prey = S.bodies[1 - S.it];
      const tagger = S.players[ctrlOf(itB.i)];
      tagger.score += TAG_POINTS;
      tagger.stats.tags += 1;
      const ambush = S.time - S.lastSwapAt < AMBUSH_WINDOW;
      if (ambush) tagger.stats.ambush += 1;
      let nx = prey.x - itB.x;
      let ny = prey.y - itB.y;
      const m = Math.hypot(nx, ny);
      if (m > 1e-6) { nx /= m; ny /= m; } else { nx = 1; ny = 0; }
      prey.vx = nx * 430; prey.vy = ny * 430;
      itB.vx = -nx * 180; itB.vy = -ny * 180;
      prey.dashT = 0; itB.dashT = 0;
      prey.stun = 0.4;
      prey.squash = 1; itB.squash = 0.7;
      prey.squashPhase = 0; itB.squashPhase = 0;
      S.it = prey.i;
      S.immune = IMMUNE_T;
      S.hitStop = 0.1;
      S.shake = 13;
      S.hudDirty = true;
      const mx = (prey.x + itB.x) / 2;
      const my = (prey.y + itB.y) / 2;
      burst(mx, my, 30, [PCOL[tagger.i], PAL.yellow, PAL.mint, PAL.ink], 330, 0.85);
      addCallout(`抓到了! +${TAG_POINTS}`, mx, my - 46, PCOL[tagger.i], 36, 1.1);
      if (ambush) addCallout('换身突袭!', mx, my - 86, PAL.yellow, 30, 1.25);
      addCallout(`${PNAME[1 - tagger.i]} 变成鬼`, prey.x, prey.y + 50, BODY_COL[prey.i], 20, 1.0, -10);
      sBoing();
    }

    function doSwap() {
      const S = state;
      const oldBodies = [S.players[0].body, S.players[1].body];
      for (const p of S.players) p.body = 1 - p.body;
      S.warning = false;
      S.lastDigit = 0;
      S.swapLabelT = 1.5;
      S.totalSwaps += 1;
      S.roundSwaps += 1;
      S.lastSwapAt = S.time;
      S.hitStop = 0.3;
      S.shake = 7;
      S.flash = 0.5;
      S.swapIn = rand(SWAP_MIN, SWAP_MAX);
      wipe = { t: 0, dur: 0.55 };
      for (let pi = 0; pi < 2; pi++) {
        orbs.push({ pi, from: oldBodies[pi], to: 1 - oldBodies[pi], t: 0, dur: 0.34, sign: pi === 0 ? 1 : -1 });
      }
      for (const b of S.bodies) {
        b.squash = 0.8; b.squashPhase = 0;
        burst(b.x, b.y, 16, [PAL.pink, PAL.blue, PAL.yellow, PAL.mint], 260, 0.7);
      }
      const itCtrl = ctrlOf(S.it);
      addCallout('互换!', AW / 2, AH / 2 - 20, PAL.yellow, 96, 1.0, -20);
      addCallout(`${PNAME[itCtrl]} 现在是鬼!`, AW / 2, AH / 2 + 52, PCOL[itCtrl], 30, 1.4, -12);
      S.hudDirty = true;
      sWhoosh();
    }

    function endRound() {
      const S = state;
      S.phase = 'roundEnd';
      S.phaseT = 3.0;
      S.warning = false;
      const a = S.players[0].score;
      const b = S.players[1].score;
      S.roundScores = [a, b];
      S.players[0].stats.points += a;
      S.players[1].stats.points += b;
      if (a === b) {
        S.roundWinner = 0;
      } else {
        const w = a > b ? 0 : 1;
        S.wins[w] += 1;
        S.players[w].stats.roundsWon += 1;
        S.roundWinner = w + 1;
        const wb = S.bodies[S.players[w].body];
        burst(wb.x, wb.y, 40, [PCOL[w], PAL.yellow, PAL.pink, PAL.blue, PAL.mint], 380, 1.0);
        if (S.wins[w] >= getTargetScore()) {
          S.matchPending = true;
          S.winner = w;
          S.phaseT = 2.4;
        }
      }
      for (let k = 0; k < 40; k++) {
        particles.push({
          x: Math.random() * AW, y: -10 - Math.random() * 60, vx: (Math.random() - 0.5) * 60, vy: 160 + Math.random() * 160,
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 10, s: 6 + Math.random() * 7,
          color: [PAL.pink, PAL.blue, PAL.yellow, PAL.mint, PAL.lilac][k % 5],
          shape: ['tri', 'dot', 'squig', 'bar'][k % 4], life: 2.2, max: 2.2, drag: 0.4,
        });
      }
      ctx.reportScore(Math.max(S.wins[0], S.wins[1]));
      S.hudDirty = true;
      sRoundEnd();
    }

    // ---- Fixed-step simulation ----
    function step(dt) {
      const S = state;
      S.time += dt;
      const playing = S.phase === 'play';

      for (let pi = 0; pi < 2; pi++) {
        const p = S.players[pi];
        p.dashCd = Math.max(0, p.dashCd - dt);
        if (p.dashCd === 0 && p.dashWasCd) {
          p.dashWasCd = false;
          p.readyPop = 0.4;
          if (playing) sReady(pi);
        }
        const b = S.bodies[p.body];
        const inp = playing && b.stun <= 0 ? inputDir(pi) : { x: 0, y: 0 };
        if (inp.x || inp.y) { b.faceX = inp.x; b.faceY = inp.y; }
        const maxSp = S.it === b.i ? IT_SPEED : RUN_SPEED;
        if (b.dashT > 0) {
          b.dashT -= dt;
          b.vx = b.dashDx * DASH_SPEED;
          b.vy = b.dashDy * DASH_SPEED;
          b.trailT -= dt;
          if (b.trailT <= 0) {
            b.trailT = 0.03;
            trails.push({ x: b.x, y: b.y, i: b.i, life: 0.3 });
          }
        } else {
          const moving = inp.x || inp.y;
          const k = Math.min(1, (moving ? ACCEL : FRICTION) * dt);
          b.vx += (inp.x * maxSp - b.vx) * k;
          b.vy += (inp.y * maxSp - b.vy) * k;
        }
      }

      for (const b of S.bodies) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.stun = Math.max(0, b.stun - dt);
        b.hoopCd = Math.max(0, b.hoopCd - dt);
        b.bumpCd = Math.max(0, b.bumpCd - dt);
        collideWorld(b);
        collideWorld(b);
        if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) {
          b.x = SPAWN[b.i].x; b.y = SPAWN[b.i].y; b.vx = 0; b.vy = 0;
        }
        checkHoops(b);
      }
      collideBodies();

      if (!playing) return;

      S.timeLeft -= dt;
      S.immune = Math.max(0, S.immune - dt);

      // +1 per second for whoever controls the non-IT body
      for (const p of S.players) {
        if (p.body !== S.it) {
          p.acc += dt;
          p.stats.escape += dt;
          while (p.acc >= 1) {
            p.acc -= 1;
            p.score += 1;
            const b = S.bodies[p.body];
            addCallout('+1', b.x + 26, b.y - 30, PCOL[p.i], 20, 0.7, -50);
            sTick();
            S.hudDirty = true;
          }
        }
      }

      // Swap scheduling with a 1.2s telegraph
      S.swapIn -= dt;
      if (!S.warning && S.swapIn <= WARN_TIME && S.swapIn > 0 && S.swapIn < S.timeLeft - 0.1) {
        S.warning = true;
        S.arpIdx = 0;
        S.lastDigit = 0;
      }
      if (S.warning) {
        const digit = Math.max(1, Math.ceil(S.swapIn / 0.4));
        if (digit !== S.lastDigit) {
          S.lastDigit = digit;
          S.digitPop = 1;
          sCount(digit);
        }
        const idx = Math.floor((WARN_TIME - S.swapIn) / 0.1);
        while (S.arpIdx <= idx && S.arpIdx < ARP.length) {
          sArp(S.arpIdx);
          S.arpIdx += 1;
        }
        if (S.swapIn <= 0) doSwap();
      } else if (S.swapIn <= 0) {
        S.swapIn = rand(SWAP_MIN, SWAP_MAX);
      }

      if (!S.warned10 && S.timeLeft <= 10) {
        S.warned10 = true;
        addCallout('最后10秒!', AW / 2, 70, PAL.pink, 40, 1.4, -10);
        sBeep();
      }
      const sec = Math.ceil(S.timeLeft);
      if (sec <= 3 && sec >= 1 && sec !== S.lastBeepSec) {
        S.lastBeepSec = sec;
        sBeep();
      }
      if (S.timeLeft <= 0) {
        S.timeLeft = 0;
        endRound();
      }
    }

    function update(dt) {
      const S = state;
      animT += dt;
      if (cardT > 0) cardT = Math.max(0, cardT - dt);

      // Real-time FX (keep animating through hit-stop)
      S.shake = Math.max(0, S.shake - dt * 40);
      S.flash = Math.max(0, S.flash - dt * 2.4);
      S.digitPop = Math.max(0, S.digitPop - dt * 4);
      S.swapLabelT = Math.max(0, S.swapLabelT - dt);
      S.goFlash = Math.max(0, S.goFlash - dt);
      for (const p of S.players) p.readyPop = Math.max(0, p.readyPop - dt);
      for (const b of S.bodies) {
        b.squash = Math.max(0, b.squash - dt * 2.6);
        b.squashPhase += dt * 26;
      }
      if (wipe) {
        wipe.t += dt;
        if (wipe.t >= wipe.dur) wipe = null;
      }
      for (const o of orbs) o.t += dt;
      orbs = orbs.filter((o) => o.t < o.dur + 0.1);
      for (const pt of particles) {
        pt.life -= dt;
        const k = Math.exp(-pt.drag * dt);
        pt.vx *= k; pt.vy *= k;
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.rot += pt.vr * dt;
      }
      particles = particles.filter((pt) => pt.life > 0);
      if (particles.length > 500) particles.splice(0, particles.length - 500);
      for (const t of trails) t.life -= dt;
      trails = trails.filter((t) => t.life > 0);
      for (const co of callouts) {
        co.life -= dt;
        co.y += co.vy * dt;
      }
      callouts = callouts.filter((co) => co.life > 0);

      // Phase machine
      if (S.phase === 'intro') {
        S.phaseT -= dt;
        if (S.phaseT <= 0) {
          S.phase = 'play';
          S.goFlash = 0.6;
          sGo();
        }
      } else if (S.phase === 'roundEnd') {
        S.phaseT -= dt;
        if (S.phaseT <= 0) {
          if (S.matchPending) {
            S.phase = 'matchover';
            S.overT = 0;
            ctx.reportState('won');
            sMatch();
          } else {
            resetRound();
          }
        }
      } else if (S.phase === 'matchover') {
        S.overT += dt;
        if (Math.random() < dt * 6) {
          burst(rand(150, 850), rand(60, 200), 10, [PAL.pink, PAL.blue, PAL.yellow, PAL.mint], 220, 1.1);
        }
      }

      // Physics with hit-stop gating
      if (S.hitStop > 0) {
        S.hitStop = Math.max(0, S.hitStop - dt);
      } else {
        physAcc = Math.min(physAcc + dt, 0.1);
        while (physAcc >= STEP) {
          step(STEP);
          physAcc -= STEP;
          if (S.hitStop > 0) { physAcc = 0; break; }
        }
      }

      if (S.hudDirty) {
        S.hudDirty = false;
        updateHud();
      }
    }

    // ================= RENDERING =================
    function rr(x, y, w, h, r) {
      r = Math.max(0, Math.min(r, w / 2, h / 2));
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }
    function circlePath(x, y, r) {
      c.beginPath();
      c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
    }
    function panel(x, y, w, h, fill, off = 6, r = 10, lw = 3) {
      c.fillStyle = PAL.ink;
      rr(x + off, y + off, w, h, r);
      c.fill();
      c.fillStyle = fill;
      rr(x, y, w, h, r);
      c.fill();
      c.lineWidth = lw;
      c.strokeStyle = PAL.ink;
      c.stroke();
    }
    function popText(text, x, y, size, fill, align = 'center', shadow = true) {
      c.font = font(size);
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = Math.max(2, size * 0.16);
      c.strokeStyle = PAL.ink;
      if (shadow) {
        const o = Math.max(2, size * 0.07);
        c.fillStyle = PAL.ink;
        c.strokeText(text, x + o, y + o);
        c.fillText(text, x + o, y + o);
      }
      c.strokeText(text, x, y);
      c.fillStyle = fill;
      c.fillText(text, x, y);
    }
    function plainText(text, x, y, size, fill, align = 'left', weight = 800) {
      c.font = font(size, weight);
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillStyle = fill;
      c.fillText(text, x, y);
    }
    function squiggle(x, y, len, amp, waves, rot, color, lw) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.beginPath();
      const n = 28;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const px = (t - 0.5) * len;
        const py = Math.sin(t * Math.PI * 2 * waves) * amp;
        if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = lw;
      c.strokeStyle = color;
      c.stroke();
      c.restore();
    }
    function triPath(x, y, s, rot) {
      c.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = rot + (k * Math.PI * 2) / 3;
        const px = x + Math.cos(a) * s;
        const py = y + Math.sin(a) * s;
        if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
    }
    function shapeBit(shape, x, y, s, rot, color) {
      if (shape === 'dot') {
        circlePath(x, y, s * 0.6);
        c.fillStyle = color;
        c.fill();
      } else if (shape === 'tri') {
        triPath(x, y, s, rot);
        c.fillStyle = color;
        c.fill();
        c.lineWidth = Math.max(1, s * 0.22);
        c.strokeStyle = PAL.ink;
        c.stroke();
      } else if (shape === 'bar') {
        c.save();
        c.translate(x, y);
        c.rotate(rot);
        c.fillStyle = color;
        c.fillRect(-s, -s * 0.28, s * 2, s * 0.56);
        c.restore();
      } else if (shape === 'squig') {
        squiggle(x, y, s * 3, s * 0.45, 2, rot, color, Math.max(1.5, s * 0.35));
      }
    }

    function drawBackdrop() {
      c.fillStyle = PAL.cream;
      c.fillRect(0, 0, W, H);
      for (const t of terrazzo) {
        const x = t.x * W;
        const y = t.y * H;
        if (x > W - 200 && y < 60) continue; // keep the hub pill corner clear
        c.globalAlpha = 0.5;
        if (t.shape === 'dot') {
          circlePath(x, y, t.r);
          c.fillStyle = t.color;
          c.fill();
        } else if (t.shape === 'tri') {
          triPath(x, y, t.r * 1.6, t.rot);
          c.fillStyle = t.color;
          c.fill();
        } else {
          c.save();
          c.translate(x, y);
          c.rotate(t.rot);
          c.fillStyle = t.color;
          c.fillRect(-t.r * 1.8, -t.r * 0.4, t.r * 3.6, t.r * 0.8);
          c.restore();
        }
      }
      c.globalAlpha = 1;
    }

    function drawArenaFloor() {
      const S = state;
      c.fillStyle = PAL.ink;
      rr(9, AY + 9, AW, AH, 18);
      c.fill();
      c.fillStyle = PAL.floor;
      rr(0, AY, AW, AH, 18);
      c.fill();
      c.save();
      rr(0, AY, AW, AH, 18);
      c.clip();
      c.translate(0, AY);
      // Memphis dot grids
      c.fillStyle = 'rgba(21,17,26,0.16)';
      for (let gx = 0; gx < 9; gx++) {
        for (let gy = 0; gy < 6; gy++) {
          circlePath(40 + gx * 15, 250 + gy * 15, 2.2);
          c.fill();
          circlePath(AW - 40 - gx * 15, AH - 250 - gy * 15, 2.2);
          c.fill();
        }
      }
      // diagonal stripe corners
      c.strokeStyle = 'rgba(43,89,255,0.12)';
      c.lineWidth = 6;
      for (let k = 0; k < 7; k++) {
        c.beginPath();
        c.moveTo(AW - 260 + k * 24, 0);
        c.lineTo(AW - 260 + k * 24 + 70, 70);
        c.stroke();
        c.beginPath();
        c.moveTo(190 - k * 24, AH);
        c.lineTo(190 - k * 24 - 70, AH - 70);
        c.stroke();
      }
      c.globalAlpha = 0.32;
      for (const s of floorSquiggles) squiggle(s.x, s.y, s.len, s.amp, s.waves, s.rot, s.color, 5);
      for (const f of floorBits) {
        if (f.kind === 'tri') {
          triPath(f.x, f.y, f.s, f.rot);
          c.fillStyle = f.color;
          c.fill();
        } else {
          circlePath(f.x, f.y, f.s * 0.45);
          c.fillStyle = f.color;
          c.fill();
        }
      }
      c.globalAlpha = 1;
      // Telegraph tint during swap warning
      if (S.warning) {
        const pulse = 0.5 + 0.5 * Math.sin(animT * 30);
        c.fillStyle = `rgba(255,79,154,${0.05 + pulse * 0.06})`;
        c.fillRect(0, 0, AW, AH);
      }
      c.restore();
      c.lineWidth = 5;
      c.strokeStyle = PAL.ink;
      rr(0, AY, AW, AH, 18);
      c.stroke();
      if (S.warning) {
        c.lineWidth = 4;
        c.setLineDash([18, 12]);
        c.lineDashOffset = -animT * 120;
        c.strokeStyle = Math.floor(animT * 10) % 2 ? PAL.pink : PAL.blue;
        rr(8, AY + 8, AW - 16, AH - 16, 12);
        c.stroke();
        c.setLineDash([]);
      }
    }

    function polyPath(pts, ox = 0, oy = 0) {
      c.beginPath();
      pts.forEach(([x, y], k) => (k === 0 ? c.moveTo(x + ox, y + oy) : c.lineTo(x + ox, y + oy)));
    }

    function drawObstacles() {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.fillStyle = PAL.ink;
      c.strokeStyle = PAL.ink;
      for (const o of CIRCLES) {
        circlePath(o.x + 6, o.y + 6, o.r);
        c.fill();
      }
      for (const z of ZIGS) {
        c.lineWidth = z.t + 6;
        polyPath(z.pts, 6, 6);
        c.stroke();
      }
      for (const z of ZIGS) {
        c.lineWidth = z.t + 7;
        c.strokeStyle = PAL.ink;
        polyPath(z.pts);
        c.stroke();
        c.lineWidth = z.t - 1;
        c.strokeStyle = z.color;
        polyPath(z.pts);
        c.stroke();
        c.lineWidth = 2.5;
        c.strokeStyle = 'rgba(255,255,255,0.7)';
        polyPath(z.pts, -2, -3);
        c.stroke();
      }
      for (const o of CIRCLES) {
        circlePath(o.x, o.y, o.r);
        c.fillStyle = o.color;
        c.fill();
        c.save();
        circlePath(o.x, o.y, o.r);
        c.clip();
        if (o.pattern === 'dots') {
          c.fillStyle = PAL.ink;
          for (let gx = -4; gx <= 4; gx++) {
            for (let gy = -4; gy <= 4; gy++) {
              circlePath(o.x + gx * 12 + (gy % 2 ? 6 : 0), o.y + gy * 12, 2.4);
              c.fill();
            }
          }
          circlePath(o.x - 14, o.y - 14, 14);
          c.fillStyle = PAL.pink;
          c.fill();
        } else if (o.pattern === 'stripes') {
          c.strokeStyle = PAL.ink;
          c.lineWidth = 3;
          for (let k = -6; k <= 6; k++) {
            c.beginPath();
            c.moveTo(o.x - o.r + k * 11, o.y - o.r);
            c.lineTo(o.x + o.r + k * 11, o.y + o.r);
            c.stroke();
          }
        } else {
          circlePath(o.x, o.y, o.r * 0.55);
          c.fillStyle = PAL.blue;
          c.fill();
          circlePath(o.x, o.y, o.r * 0.22);
          c.fillStyle = PAL.cream;
          c.fill();
        }
        c.restore();
        circlePath(o.x, o.y, o.r);
        c.lineWidth = 4;
        c.strokeStyle = PAL.ink;
        c.stroke();
      }
    }

    function drawHoops() {
      for (let h = 0; h < 2; h++) {
        const hp = HOOPS[h];
        c.save();
        c.translate(hp.x, hp.y);
        circlePath(5, 6, 31);
        c.fillStyle = PAL.ink;
        c.fill();
        circlePath(0, 0, 31);
        c.fillStyle = PAL.ink;
        c.fill();
        const segs = 8;
        const rot = animT * (h === 0 ? 2.2 : -2.2);
        c.lineWidth = 8;
        for (let k = 0; k < segs; k++) {
          c.beginPath();
          c.arc(0, 0, 26, rot + (k / segs) * Math.PI * 2, rot + ((k + 0.82) / segs) * Math.PI * 2);
          c.strokeStyle = [PAL.pink, PAL.yellow, PAL.blue, PAL.mint][k % 4];
          c.stroke();
        }
        circlePath(0, 0, 19);
        c.fillStyle = PAL.lilac;
        c.fill();
        // swirl
        c.beginPath();
        for (let k = 0; k < 40; k++) {
          const a = -rot * 1.6 + k * 0.32;
          const r = k * 0.45;
          if (k === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.lineWidth = 2.5;
        c.strokeStyle = PAL.white;
        c.stroke();
        c.restore();
        plainText('传送环', hp.x, hp.y + 44, 14, 'rgba(21,17,26,0.6)', 'center', 800);
      }
    }

    function drawTrails() {
      for (const t of trails) {
        const a = clamp(t.life / 0.3, 0, 1);
        circlePath(t.x, t.y, BODY_R * (0.75 + a * 0.25));
        c.fillStyle = BODY_COL[t.i];
        c.globalAlpha = a * 0.35;
        c.fill();
        c.globalAlpha = a * 0.7;
        c.lineWidth = 2;
        c.strokeStyle = PAL.ink;
        c.stroke();
      }
      c.globalAlpha = 1;
    }

    function drawCrown(b) {
      const spikes = 14;
      const r0 = BODY_R + 3;
      const r1 = BODY_R + 15;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(animT * 2.8);
      const path = (ox, oy) => {
        c.beginPath();
        for (let k = 0; k < spikes * 2; k++) {
          const a = (k * Math.PI) / spikes;
          const r = k % 2 ? r0 : r1;
          const px = ox + Math.cos(a) * r;
          const py = oy + Math.sin(a) * r;
          if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath();
      };
      path(3, 4);
      c.fillStyle = PAL.ink;
      c.fill();
      path(0, 0);
      c.fillStyle = PAL.yellow;
      c.fill();
      c.lineJoin = 'miter';
      c.lineWidth = 2.5;
      c.strokeStyle = PAL.ink;
      c.stroke();
      c.restore();
    }

    function drawBody(b) {
      const S = state;
      const R = BODY_R;
      const col = BODY_COL[b.i];
      const isIT = S.it === b.i;
      if (isIT) drawCrown(b);
      const sp = Math.hypot(b.vx, b.vy);
      const ang = Math.atan2(b.vy, b.vx);
      const stretch = Math.min(0.24, sp / 2400);
      const sq = b.squash * Math.cos(b.squashPhase);
      c.save();
      c.translate(b.x, b.y);
      c.rotate(ang);
      c.scale(1 + stretch + sq * 0.32, Math.max(0.5, 1 - stretch * 0.6 - sq * 0.28));
      c.rotate(-ang);
      circlePath(3, 4, R);
      c.fillStyle = PAL.ink;
      c.fill();
      circlePath(0, 0, R);
      c.fillStyle = col;
      c.fill();
      c.save();
      circlePath(0, 0, R);
      c.clip();
      if (b.i === 0) {
        c.fillStyle = PAL.pinkPale;
        for (let gx = -2; gx <= 2; gx++) {
          for (let gy = -2; gy <= 2; gy++) {
            circlePath(gx * 11 + (gy % 2 ? 5.5 : 0), gy * 10 + 3, 2.6);
            c.fill();
          }
        }
      } else {
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 3;
        for (let k = -4; k <= 4; k++) {
          c.beginPath();
          c.moveTo(k * 10 - R, R);
          c.lineTo(k * 10 + R, -R);
          c.stroke();
        }
      }
      c.beginPath();
      c.arc(0, 0, R - 5, Math.PI * 1.1, Math.PI * 1.45);
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.stroke();
      c.restore();
      circlePath(0, 0, R);
      c.lineWidth = 4;
      c.strokeStyle = PAL.ink;
      c.stroke();

      // Face: eyes track the other body
      const o = S.bodies[1 - b.i];
      let lx = o.x - b.x;
      let ly = o.y - b.y;
      const lm = Math.hypot(lx, ly);
      if (lm > 1e-6) { lx /= lm; ly /= lm; } else { lx = 0; ly = 0; }
      const ex = lx * 3;
      const ey = ly * 2.5 - 3;
      if (b.stun > 0) {
        c.lineWidth = 2.5;
        c.strokeStyle = PAL.ink;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(s * 7 - 3.5, -6); c.lineTo(s * 7 + 3.5, 1);
          c.moveTo(s * 7 + 3.5, -6); c.lineTo(s * 7 - 3.5, 1);
          c.stroke();
        }
      } else {
        for (const s of [-1, 1]) {
          circlePath(s * 7 + ex * 0.4, ey, 5.6);
          c.fillStyle = PAL.white;
          c.fill();
          c.lineWidth = 2;
          c.strokeStyle = PAL.ink;
          c.stroke();
          circlePath(s * 7 + ex, ey + ly * 1.2, 2.7);
          c.fillStyle = PAL.ink;
          c.fill();
        }
        if (isIT) {
          c.beginPath();
          c.moveTo(-7, 6);
          c.lineTo(7, 6);
          c.lineTo(0, 9);
          c.stroke();
          // angry brows
          c.beginPath();
          c.moveTo(-11 + ex * 0.4, ey - 8); c.lineTo(-4 + ex * 0.4, ey - 5);
          c.moveTo(11 + ex * 0.4, ey - 8); c.lineTo(4 + ex * 0.4, ey - 5);
          c.stroke();
        } else {
          circlePath(lx * 1.5, 8, 3.2);
          c.fillStyle = PAL.ink;
          c.fill();
        }
      }
      if (S.warning && Math.floor(animT * 14) % 2 === 0) {
        circlePath(0, 0, R + 1);
        c.fillStyle = 'rgba(255,255,255,0.7)';
        c.fill();
      }
      c.restore();

      // immunity shimmer on the runner right after a tag
      if (S.immune > 0 && !isIT && S.phase === 'play') {
        c.globalAlpha = 0.4 + 0.4 * Math.sin(animT * 30);
        circlePath(b.x, b.y, R + 7);
        c.lineWidth = 3;
        c.strokeStyle = PAL.mint;
        c.stroke();
        c.globalAlpha = 1;
      }
      if (b.stun > 0) {
        for (let k = 0; k < 3; k++) {
          const a = animT * 6 + (k * Math.PI * 2) / 3;
          triPath(b.x + Math.cos(a) * 16, b.y - R - 6 + Math.sin(a) * 5, 4, a);
          c.fillStyle = PAL.yellow;
          c.fill();
          c.lineWidth = 1.5;
          c.strokeStyle = PAL.ink;
          c.stroke();
        }
      }
    }

    function drawSoulLink() {
      const S = state;
      if (!S.warning) return;
      const A = S.bodies[0];
      const B = S.bodies[1];
      const dx = B.x - A.x;
      const dy = B.y - A.y;
      const d = Math.hypot(dx, dy);
      if (d < 1) return;
      const nx = -dy / d;
      const ny = dx / d;
      const n = Math.max(8, Math.floor(d / 14));
      c.lineWidth = 4;
      c.lineCap = 'round';
      for (let k = 0; k < n; k++) {
        const t0 = k / n;
        const t1 = (k + 0.55) / n;
        const w0 = Math.sin(t0 * 18 - animT * 22) * 9;
        const w1 = Math.sin(t1 * 18 - animT * 22) * 9;
        c.beginPath();
        c.moveTo(A.x + dx * t0 + nx * w0, A.y + dy * t0 + ny * w0);
        c.lineTo(A.x + dx * t1 + nx * w1, A.y + dy * t1 + ny * w1);
        c.strokeStyle = k % 2 ? PAL.pink : PAL.blue;
        c.stroke();
      }
    }

    function drawPlayerTags() {
      const S = state;
      const big = S.swapLabelT > 0;
      for (let pi = 0; pi < 2; pi++) {
        const p = S.players[pi];
        const b = S.bodies[p.body];
        const isIT = S.it === b.i;
        const col = PCOL[pi];
        if (big) {
          const k = S.swapLabelT / 1.5;
          const pulse = Math.sin(animT * 12) * 3;
          const r = BODY_R + 24 + pulse + (1 - Math.min(1, (1.5 - S.swapLabelT) * 4)) * 30;
          c.globalAlpha = Math.min(1, k * 2.5);
          circlePath(b.x, b.y, r);
          c.lineWidth = 9;
          c.strokeStyle = PAL.ink;
          c.stroke();
          c.setLineDash([14, 8]);
          c.lineDashOffset = -animT * 60;
          c.lineWidth = 5;
          c.strokeStyle = col;
          c.stroke();
          c.setLineDash([]);
          c.globalAlpha = 1;
        }
        const scale = big ? 1 + 0.55 * Math.min(1, S.swapLabelT / 0.3) + Math.max(0, S.swapLabelT - 1.2) * 1.6 : 1;
        const tw = 38 * scale;
        const th = 22 * scale;
        const ty = b.y - BODY_R - (isIT ? 20 : 10) - th - 6 * scale;
        c.fillStyle = PAL.ink;
        rr(b.x - tw / 2 + 3, ty + 3, tw, th, 6 * scale);
        c.fill();
        c.fillStyle = col;
        rr(b.x - tw / 2, ty, tw, th, 6 * scale);
        c.fill();
        c.lineWidth = 2.5;
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.beginPath();
        c.moveTo(b.x - 6 * scale, ty + th);
        c.lineTo(b.x + 6 * scale, ty + th);
        c.lineTo(b.x, ty + th + 7 * scale);
        c.closePath();
        c.fillStyle = col;
        c.fill();
        c.stroke();
        plainText(PNAME[pi], b.x, ty + th / 2 + 1, 15 * scale, PAL.white, 'center', 900);

        // first two swaps of the match: coach the counter-intuitive move
        if (S.warning && S.totalSwaps < 2) {
          const hint = isIT ? '快远离!' : '快靠近!';
          popText(hint, b.x, ty - 18, 20, isIT ? PAL.yellow : PAL.mint, 'center', false);
        }

        // personal dash cooldown bar follows whichever body the player controls
        const bw = 40;
        const by = b.y + BODY_R + (isIT ? 20 : 10);
        const frac = 1 - p.dashCd / DASH_CD;
        c.fillStyle = PAL.ink;
        rr(b.x - bw / 2 - 2, by - 2, bw + 4, 10, 4);
        c.fill();
        c.fillStyle = p.dashCd > 0 ? 'rgba(255,255,255,0.85)' : col;
        rr(b.x - bw / 2, by, bw * clamp(frac, 0, 1), 6, 3);
        c.fill();
        if (p.readyPop > 0) {
          c.globalAlpha = p.readyPop / 0.4;
          circlePath(b.x, by + 3, 26 - p.readyPop * 30);
          c.lineWidth = 2.5;
          c.strokeStyle = col;
          c.stroke();
          c.globalAlpha = 1;
        }
      }
    }

    function drawOrbs() {
      const S = state;
      for (const o of orbs) {
        const t = clamp(o.t / o.dur, 0, 1);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const a = S.bodies[o.from];
        const b = S.bodies[o.to];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const cx = (a.x + b.x) / 2 + (-dy / d) * 90 * o.sign;
        const cy = (a.y + b.y) / 2 + (dx / d) * 90 * o.sign;
        const x = (1 - e) * (1 - e) * a.x + 2 * (1 - e) * e * cx + e * e * b.x;
        const y = (1 - e) * (1 - e) * a.y + 2 * (1 - e) * e * cy + e * e * b.y;
        circlePath(x, y, 15);
        c.fillStyle = PCOL[o.pi];
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = PAL.ink;
        c.stroke();
        plainText(PNAME[o.pi], x, y + 1, 12, PAL.white, 'center', 900);
        if (Math.random() < 0.7) {
          particles.push({
            x, y, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, rot: 0, vr: 0,
            s: 4 + Math.random() * 3, color: PCOL[o.pi], shape: 'dot', life: 0.35, max: 0.35, drag: 2,
          });
        }
      }
    }

    function drawParticles() {
      for (const pt of particles) {
        const a = clamp(pt.life / pt.max, 0, 1);
        c.globalAlpha = Math.min(1, a * 1.6);
        if (pt.shape === 'puff') {
          circlePath(pt.x, pt.y, pt.s * (1.4 - a * 0.4));
          c.fillStyle = pt.color;
          c.fill();
        } else {
          shapeBit(pt.shape, pt.x, pt.y, pt.s, pt.rot, pt.color);
        }
      }
      c.globalAlpha = 1;
    }

    function drawCallouts() {
      for (const co of callouts) {
        const age = co.max - co.life;
        const pop = age < 0.12 ? 0.6 + (age / 0.12) * 0.55 : age < 0.22 ? 1.15 - ((age - 0.12) / 0.1) * 0.15 : 1;
        c.globalAlpha = clamp(co.life / 0.3, 0, 1);
        popText(co.text, co.x, co.y, co.size * pop, co.color);
      }
      c.globalAlpha = 1;
    }

    function drawArenaBanners() {
      const S = state;
      const cx = AW / 2;
      const cy = AH / 2;
      if (S.phase === 'intro') {
        const go = S.phaseT < 0.4;
        popText(`第 ${S.round} 局`, cx, cy - 40, 62, PAL.pink);
        popText(go ? '开始!' : '准备…', cx, cy + 30, 40, go ? PAL.yellow : PAL.blue);
      } else if (S.phase === 'play' && S.goFlash > 0) {
        c.globalAlpha = Math.min(1, S.goFlash * 3);
        popText('开始!', cx, cy, 64 + (0.6 - S.goFlash) * 40, PAL.yellow);
        c.globalAlpha = 1;
      }
      if (S.phase === 'play' && S.warning) {
        const d = S.lastDigit || 3;
        const sc = 1 + S.digitPop * 0.5;
        c.globalAlpha = 0.92;
        popText('灵魂互换倒数', cx, cy - 92, 24, PAL.white);
        popText(String(d), cx, cy - 4, 120 * sc, d === 3 ? PAL.mint : d === 2 ? PAL.yellow : PAL.pink);
        c.globalAlpha = 1;
      }
      if (S.phase === 'roundEnd') {
        const pw = 520;
        const ph = 190;
        panel(cx - pw / 2, cy - ph / 2, pw, ph, PAL.cream, 8, 16, 4);
        squiggle(cx, cy - ph / 2 + 18, 200, 5, 5, 0, PAL.pink, 4);
        if (S.roundWinner === 0) {
          popText('平局!', cx, cy - 30, 54, PAL.yellow);
          plainText(`本局积分 ${S.roundScores[0]} : ${S.roundScores[1]} · 不计分`, cx, cy + 30, 22, PAL.ink, 'center');
        } else {
          const w = S.roundWinner - 1;
          popText(S.matchPending ? `${PNAME[w]} 赢下比赛!` : `${PNAME[w]} 拿下第${S.round}局!`, cx, cy - 34, 48, PCOL[w]);
          plainText(`本局积分 ${S.roundScores[0]} : ${S.roundScores[1]}`, cx, cy + 22, 22, PAL.ink, 'center');
        }
        plainText(`总比分 P1 ${S.wins[0]} : ${S.wins[1]} P2  ·  先得${getTargetScore()}分`, cx, cy + 58, 18, 'rgba(21,17,26,0.7)', 'center', 700);
      }
    }

    function drawHud() {
      const S = state;
      const tgt = getTargetScore();
      for (let pi = 0; pi < 2; pi++) {
        const x0 = pi === 0 ? 8 : 498;
        const p = S.players[pi];
        const isIT = p.body === S.it;
        panel(x0, 8, 252, 54, PAL.cream, 5, 10, 3);
        // badge
        c.fillStyle = PCOL[pi];
        rr(x0 + 8, 15, 40, 40, 8);
        c.fill();
        c.lineWidth = 2.5;
        c.strokeStyle = PAL.ink;
        c.stroke();
        plainText(PNAME[pi], x0 + 28, 36, 18, PAL.white, 'center', 900);
        // score
        popText(String(p.score), x0 + 84, 36, 32, PAL.white, 'center', false);
        // control chip
        const chipCol = BODY_COL[p.body];
        const flashOn = S.swapLabelT > 0 && Math.floor(animT * 8) % 2 === 0;
        c.fillStyle = flashOn ? PAL.yellow : chipCol;
        rr(x0 + 118, 13, 128, 22, 11);
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = PAL.ink;
        c.stroke();
        plainText(`控制: ${BODY_NAME[p.body]}`, x0 + 182, 25, 15, flashOn ? PAL.ink : PAL.white, 'center', 900);
        const roleTxt = isIT ? '鬼 · 去抓人 +5' : '逃跑中 +1/秒';
        const roleCol = isIT ? PAL.pinkDark : '#0f8f6f';
        if (S.warning && Math.floor(animT * 10) % 2 === 0) {
          plainText('即将互换!', x0 + 182, 48, 15, PAL.blue, 'center', 900);
        } else {
          plainText(roleTxt, x0 + 182, 48, 15, roleCol, 'center', 900);
        }
      }
      // center: timer + round pips
      panel(272, 8, 214, 54, PAL.ink, 5, 10, 3);
      const tl = Math.ceil(S.timeLeft);
      const mm = Math.floor(tl / 60);
      const ss = String(tl % 60).padStart(2, '0');
      const urgent = S.phase === 'play' && S.timeLeft <= 10;
      plainText(`${mm}:${ss}`, 379, 28, 26, urgent && Math.floor(animT * 4) % 2 ? PAL.pink : PAL.yellow, 'center', 900);
      plainText(`第${S.round}局`, 379, 50, 13, PAL.cream, 'center', 800);
      for (let pi = 0; pi < 2; pi++) {
        const w = S.wins[pi];
        if (tgt <= 5) {
          for (let k = 0; k < tgt; k++) {
            const px = pi === 0 ? 284 + k * 14 : 474 - k * 14;
            circlePath(px, 50, 5);
            c.fillStyle = k < w ? PCOL[pi] : 'rgba(255,247,230,0.18)';
            c.fill();
            c.lineWidth = 1.5;
            c.strokeStyle = PAL.cream;
            c.stroke();
          }
        } else {
          plainText(`${w}/${tgt}`, pi === 0 ? 282 : 476, 50, 13, PCOL[pi], pi === 0 ? 'left' : 'right', 900);
        }
      }
    }

    function drawStrip() {
      c.fillStyle = PAL.ink;
      rr(0, STRIP_Y, LW, 30, 8);
      c.fill();
      const left = 'P1: WASD移动 · F冲刺 ｜ P2: IJKL移动 · O冲刺';
      const right = '戴荆棘冠=鬼 · 控制非鬼身体每秒+1 · 抓到+5 · 每5-9秒灵魂互换!';
      let size = 15;
      c.font = font(size, 800);
      const total = c.measureText(left).width + c.measureText(right).width + 50;
      if (total > LW - 24) size = Math.max(10, size * (LW - 24) / total);
      plainText(left, 14, STRIP_Y + 15, size, PAL.cream, 'left', 800);
      plainText(right, LW - 14, STRIP_Y + 15, size, PAL.yellow, 'right', 800);
    }

    function drawCard() {
      if (cardT <= 0) return;
      const a = Math.min(1, cardT / 0.35);
      const x = 190;
      const y = AY + 16;
      const w = 620;
      const h = 198;
      c.globalAlpha = 0.9 * a;
      panel(x, y, w, h, 'rgba(255,247,230,0.94)', 6, 14, 3);
      c.globalAlpha = a;
      // title ribbon
      c.fillStyle = PAL.pink;
      rr(x + 14, y + 12, 224, 32, 8);
      c.fill();
      c.lineWidth = 2.5;
      c.strokeStyle = PAL.ink;
      c.stroke();
      plainText('玩法速览 · 灵魂互换', x + 126, y + 29, 18, PAL.white, 'center', 900);
      plainText('按任意键关闭', x + w - 16, y + 28, 13, 'rgba(21,17,26,0.55)', 'right', 700);
      // mini diagram
      const dx = x + 92;
      const dy = y + 124;
      const mini = (bx, by, col, label, lcol, crown) => {
        if (crown) {
          c.beginPath();
          for (let k = 0; k < 20; k++) {
            const an = (k * Math.PI) / 10 + animT * 2;
            const r = k % 2 ? 16 : 24;
            if (k === 0) c.moveTo(bx + Math.cos(an) * r, by + Math.sin(an) * r);
            else c.lineTo(bx + Math.cos(an) * r, by + Math.sin(an) * r);
          }
          c.closePath();
          c.fillStyle = PAL.yellow;
          c.fill();
          c.lineWidth = 2;
          c.strokeStyle = PAL.ink;
          c.stroke();
        }
        circlePath(bx, by, 15);
        c.fillStyle = col;
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = PAL.ink;
        c.stroke();
        c.fillStyle = lcol;
        rr(bx - 15, by - 50, 30, 18, 5);
        c.fill();
        c.lineWidth = 2;
        c.stroke();
        plainText(label, bx, by - 41, 12, PAL.white, 'center', 900);
      };
      const flip = Math.floor(animT / 1.2) % 2 === 1;
      mini(dx - 44, dy, PAL.pink, flip ? 'P2' : 'P1', flip ? PCOL[1] : PCOL[0], true);
      mini(dx + 44, dy, PAL.blue, flip ? 'P1' : 'P2', flip ? PCOL[0] : PCOL[1], false);
      c.lineWidth = 3;
      c.strokeStyle = PAL.ink;
      c.beginPath();
      c.arc(dx, dy + 10, 34, Math.PI * 0.2, Math.PI * 0.8);
      c.stroke();
      c.beginPath();
      c.arc(dx, dy - 10, 34, Math.PI * 1.2, Math.PI * 1.8);
      c.stroke();
      plainText('互换', dx, dy + 52, 14, PAL.ink, 'center', 900);
      const lines = [
        ['①', '戴荆棘冠的身体是「鬼」：碰到对方 +5'],
        ['②', '操控没戴冠的身体：每秒 +1'],
        ['③', '每5-9秒灵魂互换：你会操控对方的身体!'],
        ['④', '倒数3-2-1时：鬼要远离，逃跑方要靠近!'],
      ];
      lines.forEach(([n, t], k) => {
        const ly = y + 68 + k * 32;
        plainText(n, x + 196, ly, 18, [PAL.pink, PAL.blue, PAL.pinkDark, PAL.blueDark][k], 'left', 900);
        plainText(t, x + 222, ly, 17, PAL.ink, 'left', 800);
      });
      c.globalAlpha = 1;
    }

    function drawMatchOver() {
      const S = state;
      if (S.phase !== 'matchover') return;
      const a = Math.min(1, S.overT * 3);
      c.globalAlpha = a * 0.5;
      c.fillStyle = PAL.ink;
      c.fillRect(-vm.ox / vm.s, -vm.oy / vm.s, W / vm.s, H / vm.s);
      c.globalAlpha = a;
      const pw = 660;
      const ph = 470;
      const px = (LW - pw) / 2;
      const py = AY + (AH - ph) / 2 - 4;
      const w = Math.max(0, S.winner);
      panel(px, py, pw, ph, PAL.cream, 10, 20, 4);
      // memphis corner deco
      triPath(px + 40, py + 36, 18, animT);
      c.fillStyle = PAL.mint;
      c.fill();
      c.lineWidth = 2.5;
      c.strokeStyle = PAL.ink;
      c.stroke();
      circlePath(px + pw - 44, py + 40, 14);
      c.fillStyle = PAL.blue;
      c.fill();
      c.stroke();
      squiggle(px + pw / 2, py + 96, 260, 6, 6, 0, PAL.pink, 5);
      popText(`${PNAME[w]} 获胜!`, LW / 2, py + 52, 50, PCOL[w]);
      plainText(`总比分  P1 ${S.wins[0]} : ${S.wins[1]} P2`, LW / 2, py + 124, 22, PAL.ink, 'center', 900);
      const rows = [
        ['抓捕次数', (st) => st.tags],
        ['换身突袭 (互换后2秒内抓到)', (st) => st.ambush],
        ['做逃跑方时长', (st) => `${Math.round(st.escape)}秒`],
        ['冲刺次数', (st) => st.dashes],
        ['传送次数', (st) => st.teleports],
        ['累计积分', (st) => st.points],
      ];
      const tx = px + 40;
      const c1 = px + pw - 190;
      const c2 = px + pw - 70;
      plainText('P1', c1, py + 160, 18, PCOL[0], 'center', 900);
      plainText('P2', c2, py + 160, 18, PCOL[1], 'center', 900);
      rows.forEach(([label, fn], k) => {
        const ry = py + 192 + k * 32;
        if (k % 2 === 0) {
          c.fillStyle = 'rgba(255,79,154,0.08)';
          c.fillRect(px + 24, ry - 15, pw - 48, 30);
        }
        plainText(label, tx, ry, 17, PAL.ink, 'left', 800);
        const v1 = fn(S.players[0].stats);
        const v2 = fn(S.players[1].stats);
        plainText(String(v1), c1, ry, 18, PAL.ink, 'center', 900);
        plainText(String(v2), c2, ry, 18, PAL.ink, 'center', 900);
      });
      const bw = 260;
      const bh = 54;
      const bx = LW / 2 - bw / 2;
      const by = py + ph - bh - 22;
      const hover = Math.sin(animT * 4) * 2;
      panel(bx, by + hover, bw, bh, PAL.pink, 6, 14, 3);
      plainText('再来一局', LW / 2, by + hover + 22, 22, PAL.white, 'center', 900);
      plainText('空格 / 回车(O)', LW / 2, by + hover + 42, 12, PAL.white, 'center', 700);
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.globalAlpha = 1;
    }

    function drawWipe() {
      if (!wipe) return;
      const t = clamp(wipe.t / wipe.dur, 0, 1);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const D = Math.hypot(W, H);
      const bw = D * 0.42;
      const xc = lerp(-D / 2 - bw / 2, D / 2 + bw / 2, e);
      c.save();
      c.translate(W / 2, H / 2);
      c.rotate(-0.38);
      const stripes = [[0, 0.3, PAL.pink], [0.3, 0.38, PAL.cream], [0.38, 0.75, PAL.blue], [0.75, 1, PAL.yellow]];
      for (const [s0, s1, col] of stripes) {
        c.fillStyle = col;
        c.fillRect(xc - bw / 2 + s0 * bw, -D / 2, (s1 - s0) * bw + 1, D);
      }
      // zigzag edges
      c.lineWidth = Math.max(3, D * 0.004);
      c.strokeStyle = PAL.ink;
      for (const edge of [-0.5, 0.5]) {
        c.beginPath();
        const ex = xc + edge * bw;
        const zz = D * 0.02;
        for (let k = 0; k <= 40; k++) {
          const yy = -D / 2 + (k / 40) * D;
          const xx = ex + (k % 2 ? zz : -zz) * (edge < 0 ? -1 : 1) * 0.5;
          if (k === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
        }
        c.stroke();
      }
      squiggle(xc - bw * 0.16, 0, D, D * 0.01, 14, Math.PI / 2, PAL.ink, Math.max(3, D * 0.004));
      for (const wb of wipeBits) {
        shapeBit(wb.shape, xc + wb.u * bw * 0.95, wb.v * D, wb.s * D, wb.rot + animT * 3, wb.color);
      }
      c.restore();
    }

    function render() {
      const S = state;
      c.save();
      if (S.shake > 0.2) {
        c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
      }
      drawBackdrop();
      c.save();
      c.translate(vm.ox, vm.oy);
      c.scale(vm.s, vm.s);
      drawHud();
      drawArenaFloor();
      c.save();
      c.translate(0, AY);
      drawHoops();
      drawObstacles();
      drawTrails();
      drawSoulLink();
      const order = S.bodies[0].y <= S.bodies[1].y ? [0, 1] : [1, 0];
      for (const i of order) drawBody(S.bodies[i]);
      drawPlayerTags();
      drawOrbs();
      drawParticles();
      drawCallouts();
      drawArenaBanners();
      c.restore();
      drawCard();
      drawStrip();
      drawMatchOver();
      c.restore();
      if (S.flash > 0) {
        c.fillStyle = `rgba(255,255,255,${S.flash * 0.5})`;
        c.fillRect(0, 0, W, H);
      }
      drawWipe();
      c.restore();
    }

    // ---- Input wiring (ctx.onKey only) ----
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      held.add(e.code);
      if (e.repeat) return;
      if (cardT > 0.35) cardT = 0.35;
      const S = state;
      if (!S) return;
      if (S.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter') && S.overT > 0.7) resetMatch();
        return;
      }
      if (e.code === KEYMAP[0].dash) tryDash(0);
      else if (e.code === KEYMAP[1].dash) tryDash(1);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (cardT > 0.35) cardT = 0.35;
      if (!state || state.phase !== 'matchover' || state.overT < 0.4) return;
      const rect = view.canvas.getBoundingClientRect();
      const lp = toLogical(e.clientX - rect.left, e.clientY - rect.top);
      const r = rematchRect;
      if (lp.x >= r.x && lp.x <= r.x + r.w && lp.y >= r.y - 4 && lp.y <= r.y + r.h + 4) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz && sz.w ? sz.w : W;
      H = sz && sz.h ? sz.h : H;
      computeView();
    });

    computeView();
    resetMatch();

    ctx.raf((dt) => {
      const d = Math.min(0.05, Math.max(0, dt || 0));
      update(d);
      render();
    });

    return {
      destroy() {
        held.clear();
        particles = [];
        callouts = [];
        trails = [];
        orbs = [];
      },
      restart() {
        resetMatch();
      },
    };
  },
};
