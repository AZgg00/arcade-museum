// p079 - 牧羊犬大赛 (Sheepdog Trials)
// Visual Style: 苏格兰高地水彩 (Scottish highland watercolor)
// Palette: ['#eef3e2', '#5b8c3a', '#3b3024']
// Core mechanic: you never touch a sheep. A true boids flock (separation / alignment /
// cohesion) flees from your dog's presence; herding them through a narrow gate is
// emergent, indirect control - and your rival is herding the very same flock.

export default {
  id: 'p079',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    let DPR = view.dpr || Math.min(window.devicePixelRatio || 1, 2);
    const TAU = Math.PI * 2;

    const PAL = {
      paper: '#eef3e2',
      grass: '#5b8c3a',
      ink: '#3b3024',
      inkSoft: '#6b5d4c',
      meadow: ['#a9c98a', '#8fb86a', '#c3dba4', '#76a052', '#9cc27c'],
      heather: ['#9b6fa8', '#b98bc4', '#7d4f8a', '#c7a2d1'],
      stone: ['#b9b4a6', '#a6a193', '#cbc6b7', '#948f82'],
      stoneEdge: '#5d574c',
      wood: '#8a6440',
      woodDark: '#5a3f27',
      woodLight: '#b08a5e',
      straw: '#dcc995',
      p1: '#c8463a',
      p1Glow: '#f2a093',
      p2: '#2f6fb0',
      p2Glow: '#9cc3ea',
      gold: '#e0a92e',
      goldPale: '#f6dc8c',
      wool: '#fbfaf4',
      woolEdge: '#c9c3af',
      face: '#2a2420',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    const CONTROLS = 'P1: WASD奔跑 · F吠叫 ｜ P2: IJKL奔跑 · O吠叫';

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // ---- Field geometry (logical units) ----
    const FW = 1440;
    const FH = 860;
    const ROUND_TIME = 75;
    const STEP = 1 / 120;
    const DOG_SPEED = 300;
    const DOG_R = 14;
    const SHEEP_R = 12;
    const FLEE_R = 140;
    const FLEE_K = 165;
    const BARK_R = 190;
    const BARK_CD = 1.8;
    const STUN_R = 80;
    const STUN_T = 0.5;
    const ZONE_R = 170;
    const NR = 95;
    const SEP_R = 30;
    const EDGE = 20;

    const SEGS = [
      // interior stone walls (point-symmetric about field centre)
      { x0: 400, y0: 330, x1: 560, y1: 330, t: 16, sheep: true, dog: true, avoid: 42, kind: 'stone' },
      { x0: 880, y0: 530, x1: 1040, y1: 530, t: 16, sheep: true, dog: true, avoid: 42, kind: 'stone' },
      { x0: 700, y0: 0, x1: 700, y1: 130, t: 16, sheep: true, dog: true, avoid: 42, kind: 'stone' },
      { x0: 740, y0: 860, x1: 740, y1: 730, t: 16, sheep: true, dog: true, avoid: 42, kind: 'stone' },
      // P1 pen (bottom-left), gate on its right wall
      { x0: 0, y0: 610, x1: 250, y1: 610, t: 8, sheep: true, dog: true, avoid: 30, kind: 'fence' },
      { x0: 250, y0: 610, x1: 250, y1: 690, t: 8, sheep: true, dog: true, avoid: 30, kind: 'fence' },
      { x0: 250, y0: 780, x1: 250, y1: 860, t: 8, sheep: true, dog: true, avoid: 30, kind: 'fence' },
      { x0: 250, y0: 690, x1: 250, y1: 780, t: 4, sheep: false, dog: true, avoid: 0, kind: 'gate' },
      // P2 pen (top-right), gate on its left wall
      { x0: 1190, y0: 250, x1: 1440, y1: 250, t: 8, sheep: true, dog: true, avoid: 30, kind: 'fence' },
      { x0: 1190, y0: 0, x1: 1190, y1: 80, t: 8, sheep: true, dog: true, avoid: 30, kind: 'fence' },
      { x0: 1190, y0: 170, x1: 1190, y1: 250, t: 8, sheep: true, dog: true, avoid: 30, kind: 'fence' },
      { x0: 1190, y0: 80, x1: 1190, y1: 170, t: 4, sheep: false, dog: true, avoid: 0, kind: 'gate' },
    ];
    const PENS = [
      { owner: 1, x0: 0, y0: 610, x1: 250, y1: 860, mx: 250, my: 735, ix: 196, iy: 735, out: 1, signX: 125, signY: 566 },
      { owner: 2, x0: 1190, y0: 0, x1: 1440, y1: 250, mx: 1190, my: 125, ix: 1244, iy: 125, out: -1, signX: 1315, signY: 294 },
    ];

    function pcol(id) { return id === 1 ? PAL.p1 : id === 2 ? PAL.p2 : PAL.ink; }
    function pglow(id) { return id === 1 ? PAL.p1Glow : PAL.p2Glow; }

    function mulberry(seed) {
      let a = seed >>> 0;
      return function () {
        a = (a + 0x6d2b79f5) >>> 0;
        let q = a;
        q = Math.imul(q ^ (q >>> 15), q | 1);
        q ^= q + Math.imul(q ^ (q >>> 7), q | 61);
        return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
      };
    }
    function angLerp(a, b, k) {
      const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      return a + d * k;
    }

    // ---- View mapping: logical field -> screen, letterboxed to any viewport ----
    const VM = { ox: 0, oy: 0, s: 1, top: 60, bottom: 28 };
    function computeViewMap() {
      VM.top = clamp(Math.round(H * 0.085), 58, 68);
      VM.bottom = clamp(Math.round(H * 0.04), 24, 30);
      const availW = W - 20;
      const availH = H - VM.top - VM.bottom - 10;
      VM.s = Math.max(0.1, Math.min(availW / FW, availH / FH));
      VM.ox = (W - FW * VM.s) / 2;
      VM.oy = VM.top + 5 + (availH - FH * VM.s) / 2;
    }
    function sx(x) { return VM.ox + x * VM.s; }
    function sy(y) { return VM.oy + y * VM.s; }
    function UI() { return clamp(Math.min(W / 1000, H / 680), 0.72, 1.3); }

    // ---- Runtime state ----
    const held = new Set();
    let state = null;
    let dogs = [];
    let sheep = [];
    let particles = [];
    let rings = [];
    let callouts = [];
    let banner = null;
    let t = 0;
    let acc = 0;
    let cardT = 3.6;
    let cardDismissed = false;
    let lastBaa = -1;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let bg = null;
    let grassTufts = [];
    let windLines = [];
    const clouds = [
      { x: 200, y: 260, r: 260, v: 16 },
      { x: 1000, y: 640, r: 320, v: 12 },
    ];

    function makeDog(id) {
      return {
        id,
        name: id === 1 ? 'P1 黑褐牧羊犬' : 'P2 灰斑牧羊犬',
        x: 0, y: 0, vx: 0, vy: 0,
        heading: 0,
        cd: 0,
        startled: 0,
        run: 0,
        barkFlash: 0,
        zoneCd: 0,
        score: 0,
        keys: id === 1
          ? { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' }
          : { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' },
        stats: { penned: 0, points: 0, rams: 0, blacks: 0, barks: 0, stuns: 0, best: 0, gifts: 0 },
      };
    }

    function placeDogs() {
      const d1 = dogs[0], d2 = dogs[1];
      d1.x = 170; d1.y = 170; d1.heading = 0.6;
      d2.x = FW - 170; d2.y = FH - 170; d2.heading = Math.PI + 0.6;
      for (const d of dogs) {
        d.vx = 0; d.vy = 0; d.cd = 0; d.startled = 0; d.barkFlash = 0; d.zoneCd = 0;
      }
    }

    function makeSheep(x, y, kind) {
      return {
        x, y, vx: 0, vy: 0, kind,
        value: kind === 'ram' ? 3 : 1,
        heading: Math.random() * TAU,
        flee: 0, panic: 0, penned: 0, hop: 0,
        gait: Math.random() * TAU,
        bob: Math.random() * TAU,
        wanderA: Math.random() * TAU,
        chaosA: 0, chaosT: 2 + Math.random() * 3,
        dash: 0, dashX: 0, dashY: 0,
        scarer: 0, scarerT: 0, wasScared: false,
      };
    }

    function spawnSheep() {
      sheep = [];
      const half = [];
      let guard = 0;
      while (half.length < 11 && guard++ < 2000) {
        const x = FW / 2 + (Math.random() - 0.5) * 440;
        const y = FH / 2 + (Math.random() - 0.5) * 320;
        const dc = Math.hypot(x - FW / 2, y - FH / 2);
        if (dc < 62) continue;
        let ok = true;
        for (const p of half) {
          if (Math.hypot(p.x - x, p.y - y) < 36 || Math.hypot(FW - p.x - x, FH - p.y - y) < 36) { ok = false; break; }
        }
        if (ok) half.push({ x, y });
      }
      for (const p of half) {
        sheep.push(makeSheep(p.x, p.y, 'white'));
        sheep.push(makeSheep(FW - p.x, FH - p.y, 'white'));
      }
      sheep.push(makeSheep(FW / 2, FH / 2, 'ram'));
      sheep.push(makeSheep(FW / 2 + (Math.random() < 0.5 ? -36 : 36), FH / 2 + (Math.random() < 0.5 ? -40 : 40), 'black'));
    }

    function newPenState() {
      return { pts: 0, count: 0, combo: 0, lastT: -9, flash: 0, zoneFlash: 0 };
    }

    function resetMatch() {
      held.clear();
      particles = [];
      rings = [];
      callouts = [];
      banner = null;
      acc = 0;
      dogs = [makeDog(1), makeDog(2)];
      state = {
        phase: 'intro',
        round: 0,
        timeLeft: ROUND_TIME,
        introT: 0,
        endT: 0,
        overT: 0,
        hitStop: 0,
        shake: 0,
        time: 0,
        matchWinner: 0,
        roundWinner: 0,
        lastTick: 11,
        pens: [newPenState(), newPenState()],
      };
      startRound();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function startRound() {
      state.round += 1;
      state.phase = 'intro';
      state.introT = cardT > 0 && !cardDismissed ? 3.0 : 1.5;
      state.timeLeft = ROUND_TIME;
      state.lastTick = 11;
      state.roundWinner = 0;
      state.pens = [newPenState(), newPenState()];
      placeDogs();
      spawnSheep();
      rings = [];
      banner = { text: `第 ${state.round} 轮`, sub: '把羊群赶进自家羊圈!', color: PAL.ink, life: state.introT, max: state.introT };
      ctx.audio.sfx('click', 'wood');
      updateHud();
    }

    function beginPlay() {
      state.phase = 'play';
      banner = { text: '开跑!', sub: '', color: PAL.grass, life: 0.8, max: 0.8 };
      playWhistle();
    }

    function updateHud() {
      if (!state) return;
      const a = dogs[0].score, b = dogs[1].score;
      ctx.setHudInfo(`P1 ${a} : ${b} P2 · 第${state.round}轮 · 羊圈 ${state.pens[0].pts}:${state.pens[1].pts} (先得${getTargetScore()}分)`);
    }

    // ---- Effects ----
    function addCallout(text, x, y, color = PAL.ink, size = 22, dur = 1.1) {
      callouts.push({ text, x, y, color, size, life: dur, max: dur });
      if (callouts.length > 14) callouts.shift();
    }
    function puff(x, y, n, color, kind = 'dust', speed = 60, size = 5) {
      for (let i = 0; i < n; i++) {
        if (particles.length > 520) particles.shift();
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        const life = 0.35 + Math.random() * 0.45;
        particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life, max: life, size: size * (0.6 + Math.random() * 0.8), color, kind,
          rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10,
        });
      }
    }

    // ---- Bespoke Web Audio synthesis ----
    function baa(kind, force = false) {
      if (!force && t - lastBaa < 0.22) return;
      if (t - lastBaa < 0.08) return;
      lastBaa = t;
      const base = kind === 'ram' ? 210 : kind === 'black' ? 320 : 400 + Math.random() * 150;
      ctx.audio.playTone(base, 0.34, 'sawtooth', 0.045, base * 0.84);
      ctx.audio.playTone(base * 2.02, 0.26, 'triangle', 0.028, base * 1.66);
      ctx.audio.playTone(base * 1.01, 0.14, 'square', 0.018, base * 1.12);
    }
    function woof(id) {
      const b = id === 1 ? 230 : 300;
      ctx.audio.playNoise(0.07, 0.2, 180, 1500);
      ctx.audio.playTone(b, 0.12, 'sawtooth', 0.2, b * 0.55);
      ctx.audio.playTone(b * 1.5, 0.08, 'square', 0.07, b * 0.7);
    }
    function playWhistle() {
      ctx.audio.playTone(1650, 0.14, 'sine', 0.12, 2300);
      ctx.setTimeout(() => ctx.audio.playTone(2300, 0.22, 'sine', 0.12, 1500), 150);
    }
    function playPen(value) {
      ctx.audio.playNoise(0.03, 0.12, 900, 3000);
      ctx.audio.playTone(523, 0.09, 'triangle', 0.12, 660);
      if (value >= 3) {
        [659, 784, 1046, 1318].forEach((f, i) => ctx.setTimeout(() => ctx.audio.playTone(f, 0.16, 'triangle', 0.14), 70 * (i + 1)));
      }
    }
    function playStun() {
      ctx.audio.playTone(1100, 0.28, 'sine', 0.12, 320);
      ctx.audio.playNoise(0.08, 0.16, 600, 4000);
    }
    function playFanfare(big) {
      const notes = big ? [523, 659, 784, 1046, 784, 1046] : [523, 659, 784, 1046];
      notes.forEach((f, i) => ctx.setTimeout(() => {
        ctx.audio.playTone(f, 0.2, 'triangle', 0.14);
        ctx.audio.playTone(f / 2, 0.2, 'sine', 0.06);
      }, i * 120));
    }

    // ---- Geometry helpers ----
    let cpx = 0, cpy = 0;
    function closest(seg, px, py) {
      const dx = seg.x1 - seg.x0, dy = seg.y1 - seg.y0;
      const L2 = dx * dx + dy * dy || 1;
      let u = ((px - seg.x0) * dx + (py - seg.y0) * dy) / L2;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      cpx = seg.x0 + dx * u;
      cpy = seg.y0 + dy * u;
    }
    function collideSegs(o, r, flag) {
      for (const seg of SEGS) {
        if (!seg[flag]) continue;
        closest(seg, o.x, o.y);
        let dx = o.x - cpx, dy = o.y - cpy;
        let d = Math.hypot(dx, dy);
        const R = r + seg.t / 2;
        if (d >= R) continue;
        let nx, ny;
        if (d < 1e-4) {
          const L = Math.hypot(seg.x1 - seg.x0, seg.y1 - seg.y0) || 1;
          nx = -(seg.y1 - seg.y0) / L; ny = (seg.x1 - seg.x0) / L;
        } else { nx = dx / d; ny = dy / d; }
        o.x = cpx + nx * R;
        o.y = cpy + ny * R;
        const vn = o.vx * nx + o.vy * ny;
        if (vn < 0) { o.vx -= nx * vn; o.vy -= ny * vn; }
      }
    }
    function inPen(pen, x, y, m) {
      return x > pen.x0 + m && x < pen.x1 - m && y > pen.y0 + m && y < pen.y1 - m;
    }

    // ---- Actions ----
    function bark(d) {
      if (!state || state.phase !== 'play' || d.cd > 0 || d.startled > 0) return;
      d.cd = BARK_CD;
      d.barkFlash = 1;
      d.stats.barks += 1;
      rings.push({ x: d.x, y: d.y, r: 18, max: BARK_R, life: 0.42, maxLife: 0.42, color: pcol(d.id) });
      woof(d.id);
      let n = 0;
      let firstKind = null;
      for (const s of sheep) {
        if (s.penned) continue;
        const dx = s.x - d.x, dy = s.y - d.y;
        const dd = Math.hypot(dx, dy);
        if (dd >= BARK_R) continue;
        const k = s.kind === 'ram' ? 0.5 : 1;
        const nx = dd > 0.001 ? dx / dd : Math.cos(d.heading);
        const ny = dd > 0.001 ? dy / dd : Math.sin(d.heading);
        const f = (1 - (dd / BARK_R) * 0.55) * 300 * k;
        s.vx += nx * f;
        s.vy += ny * f;
        s.panic = Math.max(s.panic, s.kind === 'ram' ? 0.55 : 1.1);
        s.scarer = d.id;
        s.scarerT = 1.6;
        if (!firstKind) firstKind = s.kind;
        n++;
      }
      if (n > 0) baa(firstKind, true);
      addCallout('汪!', d.x, d.y - 30, pcol(d.id), 20, 0.6);
      if (n >= 6) addCallout(`惊群 ×${n}`, d.x, d.y - 62, pcol(d.id), 24, 0.9);
      puff(d.x, d.y, 8, PAL.heather[(Math.random() * 4) | 0], 'petal', 150, 3);
      state.shake = Math.max(state.shake, 3);
      const o = dogs[d.id === 1 ? 1 : 0];
      const od = Math.hypot(o.x - d.x, o.y - d.y);
      if (od < STUN_R && o.startled <= 0) {
        o.startled = STUN_T;
        const nx = od > 0.001 ? (o.x - d.x) / od : 1, ny = od > 0.001 ? (o.y - d.y) / od : 0;
        o.vx = nx * 220; o.vy = ny * 220;
        d.stats.stuns += 1;
        state.hitStop = 0.07;
        state.shake = 9;
        addCallout('吓懵了!', o.x, o.y - 44, pcol(d.id), 30, 1.1);
        puff(o.x, o.y - 10, 10, PAL.goldPale, 'spark', 140, 3);
        playStun();
      }
    }

    function penSheep(s, pen) {
      const ps = state.pens[pen.owner - 1];
      s.penned = pen.owner;
      s.hop = 1;
      s.panic = 0;
      s.flee = 0;
      s.dash = 0;
      ps.pts += s.value;
      ps.count += 1;
      ps.flash = 1;
      const d = dogs[pen.owner - 1];
      d.stats.penned += 1;
      d.stats.points += s.value;
      if (s.kind === 'ram') d.stats.rams += 1;
      if (s.kind === 'black') d.stats.blacks += 1;
      ps.combo = state.time - ps.lastT < 1.8 ? ps.combo + 1 : 1;
      ps.lastT = state.time;
      const col = pcol(pen.owner);
      if (s.kind === 'ram') {
        addCallout('金角公羊 +3!', s.x + pen.out * 40, s.y - 50, PAL.gold, 34, 1.5);
        state.hitStop = 0.12;
        state.shake = 12;
        puff(s.x, s.y, 26, PAL.gold, 'spark', 220, 4);
      } else if (s.kind === 'black') {
        addCallout('黑羊入圈 +1', s.x + pen.out * 30, s.y - 40, col, 26, 1.2);
      } else {
        addCallout('+1', s.x + pen.out * 20, s.y - 30, col, 22, 0.9);
      }
      if (ps.combo >= 3) addCallout(`连进 ×${ps.combo}!`, pen.mx + pen.out * 80, pen.my - 70 * pen.out, col, 30, 1.2);
      if (s.scarer && s.scarer !== pen.owner && s.scarerT > 0) {
        dogs[s.scarer - 1].stats.gifts += 1;
        addCallout('乌龙送羊!', s.x + pen.out * 60, s.y + 30, pcol(s.scarer), 26, 1.3);
      }
      puff(s.x, s.y, 12, PAL.wool, 'wool', 90, 5);
      puff(s.x, s.y, 6, col, 'confetti', 120, 4);
      baa(s.kind, true);
      playPen(s.value);
      updateHud();
      checkEarlyEnd();
    }

    function checkEarlyEnd() {
      if (state.phase !== 'play') return;
      let remaining = 0;
      for (const s of sheep) if (!s.penned) remaining += s.value;
      const a = state.pens[0].pts, b = state.pens[1].pts;
      if (remaining === 0) endRound('全部入圈!');
      else if (Math.abs(a - b) > remaining) endRound('锁定胜局!');
    }

    function endRound(reason) {
      if (state.phase !== 'play') return;
      state.phase = 'roundEnd';
      state.endT = 3.4;
      const a = state.pens[0].pts, b = state.pens[1].pts;
      const w = a > b ? 1 : b > a ? 2 : 0;
      state.roundWinner = w;
      dogs[0].stats.best = Math.max(dogs[0].stats.best, a);
      dogs[1].stats.best = Math.max(dogs[1].stats.best, b);
      if (w) {
        const d = dogs[w - 1];
        d.score += 1;
        const pen = PENS[w - 1];
        for (let i = 0; i < 4; i++) puff(pen.mx + pen.out * 40, pen.my, 10, [PAL.p1, PAL.p2, PAL.gold, PAL.wool][i], 'confetti', 260, 5);
        if (d.score >= getTargetScore()) {
          state.matchWinner = w;
          state.endT = 2.8;
        }
        playFanfare(false);
      } else {
        ctx.audio.playTone(392, 0.3, 'triangle', 0.12, 330);
      }
      banner = {
        text: w ? `P${w} 赢下本轮!` : '平局!',
        sub: `${reason}  羊圈 ${a} : ${b}${w ? '' : ' · 本轮不计分'}`,
        color: w ? pcol(w) : PAL.ink,
        life: state.endT, max: state.endT,
      };
      state.shake = Math.max(state.shake, 6);
      ctx.reportScore(Math.max(dogs[0].score, dogs[1].score));
      updateHud();
    }

    function enterMatchOver() {
      state.phase = 'matchover';
      state.overT = 0;
      banner = null;
      ctx.reportState('won');
      playFanfare(true);
      ctx.audio.sfx('bell', 'default');
    }

    // ---- Simulation (fixed timestep) ----
    function stepDog(d, h) {
      d.cd = Math.max(0, d.cd - h);
      d.startled = Math.max(0, d.startled - h);
      d.barkFlash = Math.max(0, d.barkFlash - h * 3);
      d.zoneCd = Math.max(0, d.zoneCd - h);
      let ix = 0, iy = 0;
      if (state.phase === 'play' && d.startled <= 0) {
        if (held.has(d.keys.left)) ix -= 1;
        if (held.has(d.keys.right)) ix += 1;
        if (held.has(d.keys.up)) iy -= 1;
        if (held.has(d.keys.down)) iy += 1;
      }
      const il = Math.hypot(ix, iy);
      if (il > 0) { ix /= il; iy /= il; }
      const resp = 1 - Math.exp(-(il > 0 ? 11 : 6) * h);
      d.vx += (ix * DOG_SPEED - d.vx) * resp;
      d.vy += (iy * DOG_SPEED - d.vy) * resp;
      d.x += d.vx * h;
      d.y += d.vy * h;
      // opponent's gate zone: the rival dog may not camp in front of your gate
      const opp = PENS[d.id === 1 ? 1 : 0];
      const zx = d.x - opp.mx, zy = d.y - opp.my;
      const zd = Math.hypot(zx, zy);
      if (zd < ZONE_R) {
        const nx = zd > 0.001 ? zx / zd : opp.out, ny = zd > 0.001 ? zy / zd : 0;
        d.x = opp.mx + nx * ZONE_R;
        d.y = opp.my + ny * ZONE_R;
        const vn = d.vx * nx + d.vy * ny;
        if (vn < 0) { d.vx -= nx * vn; d.vy -= ny * vn; }
        state.pens[opp.owner - 1].zoneFlash = 1;
        if (d.zoneCd <= 0 && state.phase === 'play') {
          d.zoneCd = 1.6;
          addCallout('禁区!', d.x, d.y - 34, pcol(opp.owner), 22, 0.8);
          ctx.audio.playTone(220, 0.08, 'square', 0.05, 180);
        }
      }
      collideSegs(d, DOG_R, 'dog');
      d.x = clamp(d.x, 18, FW - 18);
      d.y = clamp(d.y, 18, FH - 18);
      const sp = Math.hypot(d.vx, d.vy);
      if (sp > 20) d.heading = angLerp(d.heading, Math.atan2(d.vy, d.vx), 1 - Math.exp(-14 * h));
      d.run += sp * h * 0.09;
      if (sp > 200 && Math.random() < 0.07) {
        puff(d.x - Math.cos(d.heading) * 14, d.y - Math.sin(d.heading) * 14, 1, '#b7a27a', 'dust', 30, 5);
      }
    }

    function stepSheep(s, h) {
      s.panic = Math.max(0, s.panic - h);
      s.scarerT = Math.max(0, s.scarerT - h);
      if (s.hop > 0) s.hop = Math.max(0, s.hop - h * 1.6);
      if (s.penned) { stepPenned(s, h); return; }
      const stub = s.kind === 'ram' ? 0.5 : 1;
      let sepX = 0, sepY = 0, aliX = 0, aliY = 0, cohX = 0, cohY = 0, n = 0;
      for (const o of sheep) {
        if (o === s || o.penned) continue;
        const dx = s.x - o.x, dy = s.y - o.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > NR * NR) continue;
        n++;
        aliX += o.vx; aliY += o.vy;
        cohX += o.x; cohY += o.y;
        if (d2 < SEP_R * SEP_R && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const w = (SEP_R - d) / SEP_R;
          sepX += (dx / d) * w;
          sepY += (dy / d) * w;
          if (d < SHEEP_R * 1.7) {
            const push = (SHEEP_R * 1.7 - d) * 0.5;
            s.x += (dx / d) * push * 0.5;
            s.y += (dy / d) * push * 0.5;
          }
        }
      }
      // flee from dogs: strength ~ 1/distance inside FLEE_R
      let fx = 0, fy = 0, best = 0, scarer = 0;
      for (const d of dogs) {
        const dx = s.x - d.x, dy = s.y - d.y;
        const dd = Math.hypot(dx, dy);
        if (dd >= FLEE_R || dd < 0.001) continue;
        const mag = FLEE_R / Math.max(dd, 24) - 1;
        fx += (dx / dd) * mag;
        fy += (dy / dd) * mag;
        if (mag > best) { best = mag; scarer = d.id; }
      }
      if (best > 0.35) { s.scarer = scarer; s.scarerT = Math.max(s.scarerT, 1.4); }
      if (s.kind === 'black') {
        s.chaosT -= h;
        if (s.chaosT <= 0) {
          s.chaosT = 0.6 + Math.random() * 0.8;
          s.chaosA = (Math.random() - 0.5) * 2.1;
        }
        const ca = Math.cos(s.chaosA), sa = Math.sin(s.chaosA);
        const rx = fx * ca - fy * sa, ry = fx * sa + fy * ca;
        fx = rx; fy = ry;
      }
      const fleeAmt = Math.min(1, (Math.hypot(fx, fy) * stub) / 1.5);
      s.flee += (fleeAmt - s.flee) * Math.min(1, 6 * h);
      const scared = Math.max(s.flee, s.panic > 0 ? 1 : 0);
      if (scared > 0.5 && !s.wasScared) {
        s.wasScared = true;
        if (Math.random() < 0.3) baa(s.kind);
      } else if (scared < 0.2) s.wasScared = false;

      let ax = sepX * 700, ay = sepY * 700;
      if (n > 0) {
        const aliK = (0.4 + 2.0 * scared) * (s.kind === 'ram' ? 0.5 : 1);
        const cohK = (0.25 + 1.6 * scared) * (s.kind === 'ram' ? 0.4 : 1);
        ax += (aliX / n - s.vx) * aliK;
        ay += (aliY / n - s.vy) * aliK;
        ax += (cohX / n - s.x) * cohK;
        ay += (cohY / n - s.y) * cohK;
      }
      ax += fx * FLEE_K * stub;
      ay += fy * FLEE_K * stub;
      s.wanderA += (Math.random() - 0.5) * 4 * h;
      const wander = scared > 0.3 ? 8 : 22;
      ax += Math.cos(s.wanderA) * wander;
      ay += Math.sin(s.wanderA) * wander;
      // field-edge avoidance
      const M = 52;
      if (s.x < M) ax += (M - s.x) * 10;
      if (s.x > FW - M) ax -= (s.x - (FW - M)) * 10;
      if (s.y < M) ay += (M - s.y) * 10;
      if (s.y > FH - M) ay -= (s.y - (FH - M)) * 10;
      // obstacle avoidance: stone walls & fences
      for (const seg of SEGS) {
        if (!seg.sheep) continue;
        closest(seg, s.x, s.y);
        const dx = s.x - cpx, dy = s.y - cpy;
        const d = Math.hypot(dx, dy);
        if (d < seg.avoid && d > 0.001) {
          const k = (seg.avoid - d) * 14;
          ax += (dx / d) * k;
          ay += (dy / d) * k;
        }
      }
      // gates gently funnel nearby (pressured) sheep inward
      for (const pen of PENS) {
        const outside = pen.out > 0 ? s.x >= pen.mx : s.x <= pen.mx;
        if (!outside) continue;
        const gx = pen.ix - s.x, gy = pen.iy - s.y;
        const gd = Math.hypot(gx, gy);
        if (gd < 120 && gd > 0.001) {
          const k = 140 * Math.max(scared, 0.15);
          ax += (gx / gd) * k;
          ay += (gy / gd) * k;
        }
      }
      // black sheep chaos dashes toward a (usually the nearest) pen
      if (s.kind === 'black' && state.phase === 'play') {
        if (s.dash > 0) {
          s.dash -= h;
          const gx = s.dashX - s.x, gy = s.dashY - s.y;
          const gd = Math.hypot(gx, gy);
          if (gd > 0.001) { ax += (gx / gd) * 460; ay += (gy / gd) * 460; }
          if (Math.random() < 0.25) puff(s.x, s.y + 6, 1, '#b7a27a', 'dust', 20, 4);
        } else {
          s.chaosT2 = (s.chaosT2 == null ? 4 + Math.random() * 3 : s.chaosT2) - h;
          if (s.chaosT2 <= 0) {
            s.chaosT2 = 4 + Math.random() * 3.5;
            const d0 = Math.hypot(PENS[0].ix - s.x, PENS[0].iy - s.y);
            const d1 = Math.hypot(PENS[1].ix - s.x, PENS[1].iy - s.y);
            let pick = d0 < d1 ? 0 : 1;
            if (Math.random() < 0.35) pick = 1 - pick;
            s.dash = 1.3;
            s.dashX = PENS[pick].ix;
            s.dashY = PENS[pick].iy;
            addCallout('黑羊乱窜!', s.x, s.y - 34, PAL.ink, 22, 0.9);
            baa('black', true);
          }
        }
      }
      s.vx += ax * h;
      s.vy += ay * h;
      const damp = scared > 0.2 ? 0.6 : 2.2;
      s.vx *= Math.max(0, 1 - damp * h);
      s.vy *= Math.max(0, 1 - damp * h);
      let maxSp = s.panic > 0 ? 235 : 50 + 120 * s.flee;
      if (s.kind === 'ram') maxSp *= 0.85;
      if (s.dash > 0) maxSp = Math.max(maxSp, 220);
      const sp = Math.hypot(s.vx, s.vy);
      if (sp > maxSp && sp > 0) { s.vx *= maxSp / sp; s.vy *= maxSp / sp; }
      s.x += s.vx * h;
      s.y += s.vy * h;
      // hard constraints
      collideSegs(s, SHEEP_R, 'sheep');
      for (const d of dogs) {
        const dx = s.x - d.x, dy = s.y - d.y;
        const dd = Math.hypot(dx, dy);
        const R = SHEEP_R + DOG_R;
        if (dd < R && dd > 0.001) { s.x = d.x + (dx / dd) * R; s.y = d.y + (dy / dd) * R; }
      }
      s.x = clamp(s.x, EDGE, FW - EDGE);
      s.y = clamp(s.y, EDGE, FH - EDGE);
      const sp2 = Math.hypot(s.vx, s.vy);
      if (sp2 > 8) s.heading = angLerp(s.heading, Math.atan2(s.vy, s.vx), 1 - Math.exp(-8 * h));
      s.gait += sp2 * h * 0.16;
      if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) { s.x = FW / 2; s.y = FH / 2; s.vx = 0; s.vy = 0; }
      if (state.phase === 'play' || state.phase === 'roundEnd') {
        for (const pen of PENS) {
          if (inPen(pen, s.x, s.y, 3)) {
            if (state.phase === 'play') penSheep(s, pen);
            else { s.penned = pen.owner; s.hop = 1; }
            break;
          }
        }
      }
    }

    function stepPenned(s, h) {
      const pen = PENS[s.penned - 1];
      for (const o of sheep) {
        if (o === s || o.penned !== s.penned) continue;
        const dx = s.x - o.x, dy = s.y - o.y;
        const d = Math.hypot(dx, dy);
        if (d < SHEEP_R * 1.8 && d > 0.001) {
          const k = (SHEEP_R * 1.8 - d) * 6;
          s.vx += (dx / d) * k * h * 10;
          s.vy += (dy / d) * k * h * 10;
        }
      }
      s.wanderA += (Math.random() - 0.5) * 3 * h;
      s.vx += Math.cos(s.wanderA) * 18 * h;
      s.vy += Math.sin(s.wanderA) * 18 * h;
      // drift inward from the gate after entering
      s.vx += -pen.out * 30 * h * (s.hop > 0 ? 3 : 0.4);
      s.vx *= Math.max(0, 1 - 2.5 * h);
      s.vy *= Math.max(0, 1 - 2.5 * h);
      const sp = Math.hypot(s.vx, s.vy);
      if (sp > 60) { s.vx *= 60 / sp; s.vy *= 60 / sp; }
      s.x += s.vx * h;
      s.y += s.vy * h;
      const m = 17;
      const tx = clamp(s.x, Math.max(pen.x0 + m, EDGE), Math.min(pen.x1 - m, FW - EDGE));
      const ty = clamp(s.y, Math.max(pen.y0 + m, EDGE), Math.min(pen.y1 - m, FH - EDGE));
      const k = Math.min(1, 10 * h);
      s.x += (tx - s.x) * k;
      s.y += (ty - s.y) * k;
      if (sp > 6) s.heading = angLerp(s.heading, Math.atan2(s.vy, s.vx), 1 - Math.exp(-5 * h));
      s.gait += sp * h * 0.16;
    }

    function step(h) {
      state.time += h;
      for (const d of dogs) stepDog(d, h);
      // dog-dog bump
      const a = dogs[0], b = dogs[1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dd = Math.hypot(dx, dy);
      if (dd < DOG_R * 2.2 && dd > 0.001) {
        const p = (DOG_R * 2.2 - dd) / 2;
        a.x -= (dx / dd) * p; a.y -= (dy / dd) * p;
        b.x += (dx / dd) * p; b.y += (dy / dd) * p;
      }
      for (const s of sheep) stepSheep(s, h);
    }

    // ---- Per-frame update ----
    function dismissCard() {
      if (cardDismissed) return;
      cardDismissed = true;
      cardT = Math.min(cardT, 0.35);
      if (state && state.phase === 'intro' && state.round === 1) {
        state.introT = Math.min(state.introT, 0.9);
        if (banner) { banner.life = Math.min(banner.life, 0.9); banner.max = Math.max(banner.life, 0.9); }
      }
    }

    function updateEffects(dt) {
      for (const p of particles) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const drag = p.kind === 'confetti' ? 1.6 : 3;
        p.vx *= Math.max(0, 1 - drag * dt);
        p.vy *= Math.max(0, 1 - drag * dt);
        if (p.kind === 'confetti') p.vy += 60 * dt;
        p.rot += p.vr * dt;
      }
      particles = particles.filter((p) => p.life > 0);
      for (const r of rings) {
        r.life -= dt;
        r.r = lerp(18, r.max, 1 - Math.pow(Math.max(0, r.life) / r.maxLife, 2));
      }
      rings = rings.filter((r) => r.life > 0);
      for (const co of callouts) co.life -= dt;
      callouts = callouts.filter((co) => co.life > 0);
      if (banner) { banner.life -= dt; if (banner.life <= 0) banner = null; }
      for (const ps of state.pens) {
        ps.flash = Math.max(0, ps.flash - dt * 2.5);
        ps.zoneFlash = Math.max(0, ps.zoneFlash - dt * 2);
      }
      for (const cl of clouds) {
        cl.x += cl.v * dt;
        if (cl.x - cl.r > FW) cl.x = -cl.r;
      }
      for (const wl of windLines) {
        wl.x += wl.v * dt;
        if (wl.x > FW + 200) { wl.x = -200 - Math.random() * 400; wl.y = 40 + Math.random() * (FH - 80); }
      }
    }

    function update(rawDt) {
      const dt = Math.min(0.05, Math.max(0, rawDt || 0));
      t += dt;
      if (cardT > 0) cardT -= dt;
      updateEffects(dt);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 32);
      if (state.hitStop > 0) { state.hitStop -= dt; return; }
      if (state.phase === 'intro') {
        state.introT -= dt;
        if (state.introT <= 0) beginPlay();
      } else if (state.phase === 'play') {
        state.timeLeft -= dt;
        const sec = Math.ceil(state.timeLeft);
        if (sec <= 10 && sec < state.lastTick && sec > 0) {
          state.lastTick = sec;
          ctx.audio.playTone(sec <= 3 ? 1320 : 1000, 0.05, 'square', 0.05);
          if (sec === 10) banner = { text: '最后10秒!', sub: '', color: PAL.p1, life: 1.0, max: 1.0 };
        }
        if (state.timeLeft <= 0) { state.timeLeft = 0; endRound('时间到!'); }
      } else if (state.phase === 'roundEnd') {
        state.endT -= dt;
        if (state.endT <= 0) {
          if (state.matchWinner) enterMatchOver();
          else startRound();
        }
      } else if (state.phase === 'matchover') {
        state.overT += dt;
      }
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 8) { step(STEP); acc -= STEP; n++; }
      if (n >= 8) acc = 0;
    }

    // ---- Static watercolor background (re-rendered on resize) ----
    function blob(g, rng, x, y, r, color, alpha, jitter = 0.3) {
      const pts = 18;
      const off = rng() * TAU;
      g.beginPath();
      for (let i = 0; i < pts; i++) {
        const a = (i / pts) * TAU;
        const rr = r * (1 + Math.sin(a * 3 + off) * 0.12 + (rng() - 0.5) * jitter);
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      g.fillStyle = color;
      g.strokeStyle = color;
      g.globalAlpha = alpha;
      g.fill();
      g.globalAlpha = Math.min(1, alpha * 2.2);
      g.lineWidth = 1.6;
      g.stroke();
      g.globalAlpha = 1;
    }

    function stoneWall(g, rng, x0, y0, x1, y1, thick) {
      const dx = x1 - x0, dy = y1 - y0;
      const L = Math.hypot(dx, dy) || 1;
      const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      const ang = Math.atan2(uy, ux);
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(59,48,36,0.16)';
      g.lineWidth = thick + 8;
      g.beginPath(); g.moveTo(x0 + 3, y0 + 4); g.lineTo(x1 + 3, y1 + 4); g.stroke();
      for (const row of [-0.24, 0.24, 0]) {
        let p = rng() * 6;
        while (p < L) {
          const sz = thick * (0.32 + rng() * 0.2);
          const cx = x0 + ux * p + nx * row * thick + (rng() - 0.5) * 2;
          const cy = y0 + uy * p + ny * row * thick + (rng() - 0.5) * 2;
          g.beginPath();
          g.ellipse(cx, cy, sz * (1.1 + rng() * 0.5), sz * (0.75 + rng() * 0.3), ang + (rng() - 0.5) * 0.6, 0, TAU);
          g.fillStyle = PAL.stone[(rng() * 4) | 0];
          g.fill();
          g.strokeStyle = 'rgba(93,87,76,0.7)';
          g.lineWidth = 1.1;
          g.stroke();
          g.fillStyle = 'rgba(255,255,255,0.22)';
          g.beginPath();
          g.ellipse(cx - sz * 0.25, cy - sz * 0.25, sz * 0.45, sz * 0.25, ang, 0, TAU);
          g.fill();
          p += sz * 1.7;
        }
      }
      // moss dabs
      for (let i = 0; i < L / 30; i++) {
        const p = rng() * L;
        g.fillStyle = `rgba(91,140,58,${0.25 + rng() * 0.25})`;
        g.beginPath();
        g.arc(x0 + ux * p + nx * (rng() - 0.5) * thick, y0 + uy * p + ny * (rng() - 0.5) * thick, 2 + rng() * 2.5, 0, TAU);
        g.fill();
      }
      g.restore();
    }

    function fence(g, seg, rng) {
      const dx = seg.x1 - seg.x0, dy = seg.y1 - seg.y0;
      const L = Math.hypot(dx, dy) || 1;
      const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(59,48,36,0.18)';
      g.lineWidth = 8;
      g.beginPath(); g.moveTo(seg.x0 + 3, seg.y0 + 4); g.lineTo(seg.x1 + 3, seg.y1 + 4); g.stroke();
      for (const off of [-3, 3]) {
        g.strokeStyle = PAL.woodDark;
        g.lineWidth = 4.6;
        g.beginPath(); g.moveTo(seg.x0 + nx * off, seg.y0 + ny * off); g.lineTo(seg.x1 + nx * off, seg.y1 + ny * off); g.stroke();
        g.strokeStyle = PAL.woodLight;
        g.lineWidth = 2.4;
        g.stroke();
      }
      const posts = Math.max(1, Math.round(L / 40));
      for (let i = 0; i <= posts; i++) {
        const px = seg.x0 + ux * (L * i / posts), py = seg.y0 + uy * (L * i / posts);
        const sz = 5 + rng() * 1.2;
        g.fillStyle = PAL.wood;
        g.strokeStyle = PAL.woodDark;
        g.lineWidth = 1.4;
        g.beginPath(); g.rect(px - sz, py - sz, sz * 2, sz * 2); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(px - sz + 1.5, py - sz + 1.5, sz * 0.8, sz * 0.8);
      }
      g.restore();
    }

    function buildBackground() {
      const _tc = (globalThis.__ARCADE_TEX_CACHE ||= {});
      const _key = `p079_${W}_${H}_${DPR}_${Math.round(VM.ox)}_${Math.round(VM.oy)}_${Math.round(VM.s * 1000)}`;
      if (_tc[_key]) {
        bg = _tc[_key];
        return;
      }
      bg = document.createElement('canvas');
      bg.width = Math.max(1, Math.floor(W * DPR));
      bg.height = Math.max(1, Math.floor(H * DPR));
      const g = bg.getContext('2d');
      if (!g) return;
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      const rng = mulberry(79187);
      // paper & far highland washes
      g.fillStyle = PAL.paper;
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) {
        const baseY = H * (0.02 + i * 0.07);
        g.beginPath();
        g.moveTo(0, H);
        g.lineTo(0, baseY + 30);
        for (let x = 0; x <= W + 40; x += 40) {
          g.lineTo(x, baseY + 22 + Math.sin(x * 0.004 + i * 1.7) * 18 + Math.sin(x * 0.013 + i) * 7);
        }
        g.lineTo(W, H);
        g.closePath();
        g.fillStyle = ['#c9d6c4', '#b4c9a6', '#a6c38d', '#9cbf7f'][i];
        g.globalAlpha = 0.35;
        g.fill();
        g.globalAlpha = 0.5;
        g.strokeStyle = ['#a9b9a6', '#93ad86', '#86a670', '#7ea562'][i];
        g.lineWidth = 1.4;
        g.stroke();
        g.globalAlpha = 1;
      }
      for (let i = 0; i < 26; i++) {
        blob(g, rng, rng() * W, rng() * H, 60 + rng() * 140, PAL.meadow[(rng() * 5) | 0], 0.08);
      }

      g.save();
      g.translate(VM.ox, VM.oy);
      g.scale(VM.s, VM.s);
      g.save();
      g.beginPath();
      g.rect(0, 0, FW, FH);
      g.clip();
      g.fillStyle = '#c7ddaa';
      g.fillRect(0, 0, FW, FH);
      // rolling meadow bands
      for (let i = 0; i < 7; i++) {
        const y0 = -100 + i * 160;
        g.beginPath();
        g.moveTo(-20, y0);
        for (let x = -20; x <= FW + 40; x += 40) g.lineTo(x, y0 + Math.sin(x * 0.003 + i * 1.3) * 60 + x * 0.12);
        g.lineTo(FW + 40, y0 + 120 + FW * 0.12);
        for (let x = FW + 40; x >= -20; x -= 40) g.lineTo(x, y0 + 110 + Math.sin(x * 0.004 + i * 0.7) * 50 + x * 0.12);
        g.closePath();
        g.fillStyle = i % 2 ? '#8fb86a' : '#b3d08f';
        g.globalAlpha = 0.22;
        g.fill();
        g.globalAlpha = 0.3;
        g.strokeStyle = '#6f9a4c';
        g.lineWidth = 1.5;
        g.stroke();
        g.globalAlpha = 1;
      }
      for (let i = 0; i < 70; i++) {
        blob(g, rng, rng() * FW, rng() * FH, 50 + rng() * 170, PAL.meadow[(rng() * 5) | 0], 0.1 + rng() * 0.08);
      }
      // heather patches
      let placed = 0, tries = 0;
      while (placed < 11 && tries++ < 400) {
        const hx = 60 + rng() * (FW - 120), hy = 60 + rng() * (FH - 120);
        let bad = false;
        for (const pen of PENS) {
          if (hx > pen.x0 - 60 && hx < pen.x1 + 60 && hy > pen.y0 - 60 && hy < pen.y1 + 60) bad = true;
        }
        if (Math.hypot(hx - FW / 2, hy - FH / 2) < 160) bad = true;
        if (bad) continue;
        placed++;
        blob(g, rng, hx, hy, 40 + rng() * 26, '#9b6fa8', 0.12, 0.5);
        for (let k = 0; k < 46; k++) {
          const a = rng() * TAU, r = Math.sqrt(rng()) * 48;
          g.fillStyle = PAL.heather[(rng() * 4) | 0];
          g.globalAlpha = 0.35 + rng() * 0.4;
          g.beginPath();
          g.ellipse(hx + Math.cos(a) * r, hy + Math.sin(a) * r * 0.75, 2.5 + rng() * 3, 2 + rng() * 2, rng() * 3, 0, TAU);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      // pen floors: trampled straw
      for (const pen of PENS) {
        g.save();
        g.beginPath();
        g.rect(pen.x0, pen.y0, pen.x1 - pen.x0, pen.y1 - pen.y0);
        g.clip();
        g.fillStyle = 'rgba(220,201,149,0.55)';
        g.fillRect(pen.x0, pen.y0, pen.x1 - pen.x0, pen.y1 - pen.y0);
        for (let i = 0; i < 9; i++) blob(g, rng, pen.x0 + rng() * 250, pen.y0 + rng() * 250, 40 + rng() * 60, i % 2 ? '#c9b07a' : '#e6d6a8', 0.25);
        g.strokeStyle = 'rgba(160,128,70,0.45)';
        g.lineWidth = 1.2;
        for (let i = 0; i < 90; i++) {
          const x = pen.x0 + rng() * 250, y = pen.y0 + rng() * 250, a = rng() * TAU, l = 5 + rng() * 9;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
        }
        g.fillStyle = pcol(pen.owner);
        g.globalAlpha = 0.08;
        g.fillRect(pen.x0, pen.y0, pen.x1 - pen.x0, pen.y1 - pen.y0);
        g.globalAlpha = 1;
        g.restore();
      }
      // paper grain
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = rng() < 0.5 ? 'rgba(59,48,36,0.05)' : 'rgba(255,255,255,0.12)';
        g.fillRect(rng() * FW, rng() * FH, 1.6, 1.6);
      }
      g.restore();

      // boundary stone dyke & interior walls
      stoneWall(g, rng, 0, 0, FW, 0, 18);
      stoneWall(g, rng, FW, 0, FW, FH, 18);
      stoneWall(g, rng, FW, FH, 0, FH, 18);
      stoneWall(g, rng, 0, FH, 0, 0, 18);
      for (const seg of SEGS) {
        if (seg.kind === 'stone') stoneWall(g, rng, seg.x0, seg.y0, seg.x1, seg.y1, seg.t + 4);
      }
      for (const seg of SEGS) if (seg.kind === 'fence') fence(g, seg, rng);
      // gate posts
      for (const seg of SEGS) {
        if (seg.kind !== 'gate') continue;
        for (const [px, py] of [[seg.x0, seg.y0], [seg.x1, seg.y1]]) {
          g.fillStyle = PAL.woodDark;
          g.beginPath(); g.arc(px + 2, py + 3, 9, 0, TAU); g.fillStyle = 'rgba(59,48,36,0.22)'; g.fill();
          g.fillStyle = PAL.wood;
          g.strokeStyle = PAL.woodDark;
          g.lineWidth = 2;
          g.beginPath(); g.arc(px, py, 8, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = PAL.woodLight;
          g.beginPath(); g.arc(px - 2, py - 2, 3, 0, TAU); g.fill();
        }
      }
      g.restore();
      _tc[_key] = bg;
    }

    function initDecor() {
      const rng = mulberry(1879);
      grassTufts = [];
      let tries = 0;
      while (grassTufts.length < 170 && tries++ < 2000) {
        const x = 30 + rng() * (FW - 60), y = 30 + rng() * (FH - 60);
        if (PENS.some((p) => x > p.x0 - 10 && x < p.x1 + 10 && y > p.y0 - 10 && y < p.y1 + 10)) continue;
        grassTufts.push({ x, y, h: 7 + rng() * 9, ph: rng() * TAU });
      }
      windLines = [];
      for (let i = 0; i < 4; i++) windLines.push({ x: rng() * FW, y: 40 + rng() * (FH - 80), v: 140 + rng() * 80, len: 80 + rng() * 80 });
    }

    // ---- Drawing helpers ----
    function rr(x, y, w, h, r) {
      const q = Math.min(r, w / 2, h / 2);
      c.beginPath();
      c.moveTo(x + q, y);
      c.lineTo(x + w - q, y);
      c.quadraticCurveTo(x + w, y, x + w, y + q);
      c.lineTo(x + w, y + h - q);
      c.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
      c.lineTo(x + q, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - q);
      c.lineTo(x, y + q);
      c.quadraticCurveTo(x, y, x + q, y);
      c.closePath();
    }
    function txt(str, x, y, size, color, align = 'center', stroke = null, sw = 0, weight = 'bold') {
      c.font = `${weight} ${Math.round(size)}px ${FONT}`;
      c.textAlign = align;
      c.textBaseline = 'middle';
      if (stroke) {
        c.lineJoin = 'round';
        c.lineWidth = sw;
        c.strokeStyle = stroke;
        c.strokeText(str, x, y);
      }
      c.fillStyle = color;
      c.fillText(str, x, y);
    }
    function paperCard(x, y, w, h, alpha = 0.92) {
      c.save();
      c.shadowColor = 'rgba(59,48,36,0.25)';
      c.shadowBlur = 14;
      c.shadowOffsetY = 4;
      rr(x, y, w, h, 14);
      c.fillStyle = `rgba(250,248,238,${alpha})`;
      c.fill();
      c.restore();
      c.save();
      rr(x, y, w, h, 14);
      c.clip();
      c.fillStyle = 'rgba(169,201,138,0.16)';
      c.beginPath();
      c.ellipse(x + w * 0.2, y + h * 0.9, w * 0.4, h * 0.35, 0.2, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(155,111,168,0.08)';
      c.beginPath();
      c.ellipse(x + w * 0.85, y + h * 0.15, w * 0.3, h * 0.3, -0.3, 0, TAU);
      c.fill();
      c.restore();
      rr(x, y, w, h, 14);
      c.strokeStyle = 'rgba(59,48,36,0.45)';
      c.lineWidth = 1.5;
      c.stroke();
    }

    // ---- World drawing (logical coordinates) ----
    function drawZones() {
      for (let i = 0; i < 2; i++) {
        const pen = PENS[i];
        const ps = state.pens[i];
        const col = pcol(pen.owner);
        c.save();
        c.beginPath();
        c.rect(0, 0, FW, FH);
        c.rect(pen.x0, pen.y0, pen.x1 - pen.x0, pen.y1 - pen.y0);
        c.clip('evenodd');
        c.beginPath();
        c.arc(pen.mx, pen.my, ZONE_R, 0, TAU);
        c.globalAlpha = 0.06 + ps.zoneFlash * 0.16;
        c.fillStyle = col;
        c.fill();
        c.globalAlpha = 0.32 + ps.zoneFlash * 0.4;
        c.setLineDash([10, 9]);
        c.lineDashOffset = -t * 12;
        c.lineWidth = 2.5;
        c.strokeStyle = col;
        c.stroke();
        c.setLineDash([]);
        c.restore();
        // inward chevrons painted at the gate
        c.save();
        c.strokeStyle = col;
        c.lineWidth = 5;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (let k = 0; k < 3; k++) {
          const ph = (t * 0.9 + k / 3) % 1;
          const x = pen.mx + pen.out * (70 - ph * 100);
          c.globalAlpha = Math.sin(ph * Math.PI) * 0.45;
          c.beginPath();
          c.moveTo(x + pen.out * 12, pen.my - 16);
          c.lineTo(x, pen.my);
          c.lineTo(x + pen.out * 12, pen.my + 16);
          c.stroke();
        }
        c.restore();
      }
    }

    function drawGrass() {
      const gust = 0.55 + 0.45 * Math.sin(t * 0.35);
      c.save();
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(70,115,42,0.55)';
      c.lineWidth = 1.6;
      c.beginPath();
      for (const g of grassTufts) {
        const sway = (Math.sin(t * 1.8 + g.x * 0.012 + g.y * 0.006 + g.ph * 0.3) * 0.5 + gust) * g.h * 0.55;
        for (let b = -1; b <= 1; b++) {
          const bx = g.x + b * 3;
          const hh = g.h * (b === 0 ? 1 : 0.75);
          c.moveTo(bx, g.y);
          c.quadraticCurveTo(bx + sway * 0.3 + b * 2, g.y - hh * 0.6, bx + sway + b * 3, g.y - hh);
        }
      }
      c.stroke();
      c.restore();
      // wind streaks
      c.save();
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 2;
      c.lineCap = 'round';
      for (const wl of windLines) {
        c.beginPath();
        c.moveTo(wl.x, wl.y);
        c.quadraticCurveTo(wl.x + wl.len * 0.5, wl.y - 10, wl.x + wl.len, wl.y + Math.sin(t * 2 + wl.y) * 4);
        c.stroke();
      }
      c.restore();
    }

    function drawClouds() {
      c.save();
      c.beginPath();
      c.rect(0, 0, FW, FH);
      c.clip();
      for (const cl of clouds) {
        const g = c.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, cl.r);
        g.addColorStop(0, 'rgba(40,70,40,0.10)');
        g.addColorStop(1, 'rgba(40,70,40,0)');
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(cl.x, cl.y, cl.r, cl.r * 0.6, 0, 0, TAU);
        c.fill();
      }
      c.restore();
    }

    const WOOL = [[-9, -5, 6], [-9, 5, 6], [-2, -7, 6.5], [-2, 7, 6.5], [6, -5.5, 6], [6, 5.5, 6], [-13, 0, 5.5], [0, 0, 8], [3, 0, 7]];
    function drawSheep(s) {
      const z = s.hop > 0 ? Math.abs(Math.sin((1 - s.hop) * Math.PI * 2)) * 16 * s.hop : 0;
      const sc = s.kind === 'ram' ? 1.22 : 1;
      const sp = Math.hypot(s.vx, s.vy);
      c.save();
      c.translate(s.x, s.y);
      if (s.kind === 'ram') {
        const g = c.createRadialGradient(0, 0, 4, 0, 0, 34);
        g.addColorStop(0, 'rgba(246,220,140,0.55)');
        g.addColorStop(1, 'rgba(246,220,140,0)');
        c.fillStyle = g;
        c.beginPath(); c.arc(0, 0, 34 + Math.sin(t * 4) * 3, 0, TAU); c.fill();
      }
      c.fillStyle = 'rgba(59,48,36,0.2)';
      c.beginPath();
      c.ellipse(2, 4, 15 * sc * (1 - z / 50), 10 * sc * (1 - z / 50), s.heading, 0, TAU);
      c.fill();
      c.translate(0, -z);
      c.rotate(s.heading);
      c.scale(sc, sc);
      // legs
      const amp = Math.min(1, sp / 60);
      c.fillStyle = PAL.face;
      for (const [lx, ly, ph] of [[7, -7, 0], [7, 7, Math.PI], [-8, -7, Math.PI], [-8, 7, 0]]) {
        const o = Math.sin(s.gait + ph) * 4 * amp;
        c.beginPath(); c.ellipse(lx + o, ly * 1.2, 2.6, 2, 0, 0, TAU); c.fill();
      }
      const woolC = s.kind === 'ram' ? '#f2cf62' : s.kind === 'black' ? '#4a4440' : PAL.wool;
      const edgeC = s.kind === 'ram' ? '#b8892a' : s.kind === 'black' ? '#221e1b' : PAL.woolEdge;
      const br = 1 + Math.sin(t * 3 + s.bob) * 0.04;
      c.fillStyle = edgeC;
      c.beginPath();
      for (const [wx, wy, r] of WOOL) { c.moveTo(wx + r * br + 1.3, wy); c.arc(wx, wy, r * br + 1.3, 0, TAU); }
      c.fill();
      c.fillStyle = woolC;
      c.beginPath();
      for (const [wx, wy, r] of WOOL) { c.moveTo(wx + r * br, wy); c.arc(wx, wy, r * br, 0, TAU); }
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.beginPath(); c.arc(-3, -3, 4, 0, TAU); c.fill();
      // head (grazing dip when calm)
      const calm = s.flee < 0.2 && s.panic <= 0 && !s.penned;
      const hx = 13 + (calm ? Math.sin(t * 1.3 + s.bob) * 1.6 : 1);
      c.fillStyle = PAL.face;
      c.beginPath(); c.ellipse(hx - 2, -5.5, 3.4, 1.8, -0.6, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(hx - 2, 5.5, 3.4, 1.8, 0.6, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(hx, 0, 6.5, 4.8, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.beginPath(); c.arc(hx + 2, -2.2, 0.9, 0, TAU); c.arc(hx + 2, 2.2, 0.9, 0, TAU); c.fill();
      if (s.kind === 'ram') {
        c.strokeStyle = '#8a6a3a';
        c.lineWidth = 2.6;
        c.lineCap = 'round';
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(hx - 2, side * 3);
          c.quadraticCurveTo(hx - 6, side * 11, hx + 1, side * 10);
          c.quadraticCurveTo(hx + 4, side * 7, hx, side * 6.5);
          c.stroke();
        }
      }
      c.restore();
      // flock flow arrow (coloured by the dog driving it)
      const fear = Math.max(s.flee, Math.min(1, s.panic * 1.5));
      if (!s.penned && fear > 0.28 && sp > 25) {
        const a = Math.atan2(s.vy, s.vx);
        const len = 22 + Math.min(1, sp / 200) * 14;
        const ax = s.x + Math.cos(a) * len, ay = s.y + Math.sin(a) * len;
        c.save();
        c.globalAlpha = Math.min(0.85, fear);
        c.strokeStyle = s.scarerT > 0 ? pcol(s.scarer) : PAL.ink;
        c.lineWidth = 3;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(ax - Math.cos(a - 0.55) * 8, ay - Math.sin(a - 0.55) * 8);
        c.lineTo(ax, ay);
        c.lineTo(ax - Math.cos(a + 0.55) * 8, ay - Math.sin(a + 0.55) * 8);
        c.stroke();
        c.restore();
      }
      if (s.kind === 'black' && s.dash > 0) {
        c.save();
        c.font = `bold 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillStyle = PAL.ink;
        c.fillText('!', s.x, s.y - 22 - Math.abs(Math.sin(t * 12)) * 4);
        c.restore();
      }
    }

    const MERLE = [[-8, -3, 3.5], [-2, 4, 3], [4, -4, 2.6], [-12, 3, 2.4], [1, 1, 2]];
    function drawDogRing(d) {
      const col = pcol(d.id);
      const rx = ctx.smoothNet('p' + d.id + 'x', d.x, 6.8, 160);
      const ry = ctx.smoothNet('p' + d.id + 'y', d.y, 6.8, 160);
      c.save();
      c.translate(rx, ry);
      const g = c.createRadialGradient(0, 0, 10, 0, 0, FLEE_R);
      g.addColorStop(0, d.id === 1 ? 'rgba(200,70,58,0.10)' : 'rgba(47,111,176,0.10)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(0, 0, FLEE_R, 0, TAU); c.fill();
      c.globalAlpha = 0.28;
      c.strokeStyle = col;
      c.lineWidth = 2;
      c.setLineDash([6, 8]);
      c.lineDashOffset = t * (d.id === 1 ? 10 : -10);
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }

    function drawDog(d) {
      const col = pcol(d.id);
      const sp = Math.hypot(d.vx, d.vy);
      const rx = ctx.smoothNet('p' + d.id + 'x', d.x, 6.8, 160);
      const ry = ctx.smoothNet('p' + d.id + 'y', d.y, 6.8, 160);
      c.save();
      c.translate(rx, ry);
      // bark cooldown arc
      if (d.cd > 0) {
        c.strokeStyle = col;
        c.globalAlpha = 0.6;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, 28, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - d.cd / BARK_CD));
        c.stroke();
        c.globalAlpha = 1;
      } else if (state.phase === 'play') {
        c.strokeStyle = col;
        c.globalAlpha = 0.35 + Math.sin(t * 6) * 0.15;
        c.lineWidth = 2;
        c.beginPath(); c.arc(0, 0, 28, 0, TAU); c.stroke();
        c.globalAlpha = 1;
      }
      c.fillStyle = 'rgba(59,48,36,0.22)';
      c.beginPath(); c.ellipse(3, 5, 22, 11, d.heading, 0, TAU); c.fill();
      const wob = d.startled > 0 ? Math.sin(t * 60) * 0.18 : 0;
      c.rotate(d.heading + wob);
      const sc = 1 + d.barkFlash * 0.12;
      c.scale(sc, sc);
      const amp = Math.min(1, sp / 200);
      const body = d.id === 1 ? '#1f1a17' : '#9aa2ab';
      const tan = '#c58a4a';
      // legs
      for (const [lx, ly, ph] of [[10, -6, 0], [10, 6, Math.PI], [-10, -6, Math.PI], [-10, 6, 0]]) {
        const o = Math.sin(d.run * 2 + ph) * 6 * amp;
        c.fillStyle = d.id === 1 ? tan : '#d9dde2';
        c.beginPath(); c.ellipse(lx + o, ly * 1.25, 3.6, 2.3, 0, 0, TAU); c.fill();
      }
      // tail
      const wag = Math.sin(t * (sp > 20 ? 16 : 9)) * (sp > 20 ? 5 : 8);
      c.strokeStyle = body;
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(-24, wag * 0.4, -31, wag); c.stroke();
      c.fillStyle = '#fbfaf4';
      c.beginPath(); c.arc(-31, wag, 3, 0, TAU); c.fill();
      // body
      c.fillStyle = body;
      c.beginPath(); c.ellipse(0, 0, 18, 9.5, 0, 0, TAU); c.fill();
      if (d.id === 2) {
        c.fillStyle = '#4c535c';
        for (const [mx, my, r] of MERLE) { c.beginPath(); c.ellipse(mx, my, r * 1.3, r, 0.4, 0, TAU); c.fill(); }
      } else {
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.beginPath(); c.ellipse(-2, -3, 10, 3, 0, 0, TAU); c.fill();
      }
      // white collar ruff
      c.fillStyle = '#fbfaf4';
      c.beginPath(); c.ellipse(10, 0, 4.5, 9.5, 0, 0, TAU); c.fill();
      // bandana
      c.fillStyle = col;
      c.beginPath(); c.moveTo(12.5, -8.5); c.lineTo(12.5, 8.5); c.lineTo(3, 0); c.closePath(); c.fill();
      c.fillStyle = pglow(d.id);
      c.beginPath(); c.arc(12.5, -7, 1.8, 0, TAU); c.fill();
      // head
      c.fillStyle = body;
      c.beginPath(); c.arc(17, 0, 7.6, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(13, -4); c.lineTo(10, -11); c.lineTo(17, -6); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(13, 4); c.lineTo(10, 11); c.lineTo(17, 6); c.closePath(); c.fill();
      if (d.id === 1) {
        c.fillStyle = tan;
        c.beginPath(); c.arc(19, -4.2, 2.2, 0, TAU); c.arc(19, 4.2, 2.2, 0, TAU); c.fill();
      }
      c.fillStyle = '#fbfaf4';
      c.beginPath(); c.ellipse(19, 0, 5, 1.7, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(23.5, 0, 4.2, 3.4, 0, 0, TAU); c.fill();
      c.fillStyle = '#111';
      c.beginPath(); c.arc(27.2, 0, 1.8, 0, TAU); c.fill();
      if (d.barkFlash > 0.4) {
        c.strokeStyle = col;
        c.lineWidth = 2.2;
        for (let k = -1; k <= 1; k++) {
          c.beginPath();
          c.moveTo(31, k * 4);
          c.lineTo(38 + (1 - d.barkFlash) * 8, k * 9);
          c.stroke();
        }
      }
      c.restore();
      if (d.startled > 0) {
        c.save();
        for (let k = 0; k < 3; k++) {
          const a = t * 9 + (k * TAU) / 3;
          const px = d.x + Math.cos(a) * 16, py = d.y - 24 + Math.sin(a) * 6;
          c.fillStyle = PAL.gold;
          c.beginPath();
          for (let j = 0; j < 10; j++) {
            const r = j % 2 ? 2 : 5;
            const aa = (j / 10) * TAU;
            if (j === 0) c.moveTo(px + Math.cos(aa) * r, py + Math.sin(aa) * r);
            else c.lineTo(px + Math.cos(aa) * r, py + Math.sin(aa) * r);
          }
          c.closePath();
          c.fill();
        }
        c.restore();
      }
    }

    function drawWorldEffects() {
      for (const r of rings) {
        const k = Math.max(0, r.life / r.maxLife);
        c.save();
        c.globalAlpha = k * 0.8;
        c.strokeStyle = r.color;
        c.lineWidth = 6 * k + 1;
        c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.stroke();
        c.globalAlpha = k * 0.12;
        c.fillStyle = r.color;
        c.fill();
        c.globalAlpha = k * 0.5;
        c.lineWidth = 2;
        c.beginPath(); c.arc(r.x, r.y, r.r * 0.72, 0, TAU); c.stroke();
        c.restore();
      }
      for (const p of particles) {
        const k = Math.max(0, p.life / p.max);
        c.globalAlpha = Math.min(1, k * 1.4);
        c.fillStyle = p.color;
        if (p.kind === 'confetti') {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
          c.restore();
        } else if (p.kind === 'spark') {
          c.beginPath(); c.arc(p.x, p.y, p.size * k + 0.5, 0, TAU); c.fill();
        } else if (p.kind === 'petal') {
          c.beginPath(); c.ellipse(p.x, p.y, p.size, p.size * 0.6, p.rot, 0, TAU); c.fill();
        } else {
          const grow = p.kind === 'dust' ? 1 + (1 - k) * 1.5 : 1;
          c.globalAlpha = k * (p.kind === 'dust' ? 0.4 : 0.9);
          c.beginPath(); c.arc(p.x, p.y, p.size * grow, 0, TAU); c.fill();
        }
      }
      c.globalAlpha = 1;
    }

    // ---- Screen-space UI ----
    function drawSigns() {
      for (let i = 0; i < 2; i++) {
        const pen = PENS[i];
        const ps = state.pens[i];
        const col = pcol(pen.owner);
        const w = Math.max(88, 156 * VM.s), h = Math.max(40, 64 * VM.s);
        const x = sx(pen.signX), y = sy(pen.signY);
        c.save();
        c.translate(x, y);
        const bounce = 1 + ps.flash * 0.2;
        c.scale(bounce, bounce);
        c.rotate(pen.owner === 1 ? -0.035 : 0.035);
        c.fillStyle = PAL.woodDark;
        c.fillRect(-w * 0.3 - 3, h * 0.3, 6, h * 0.42);
        c.fillRect(w * 0.3 - 3, h * 0.3, 6, h * 0.42);
        c.shadowColor = 'rgba(59,48,36,0.3)';
        c.shadowBlur = 6;
        c.shadowOffsetY = 3;
        rr(-w / 2, -h / 2, w, h, 7);
        c.fillStyle = PAL.wood;
        c.fill();
        c.shadowColor = 'transparent';
        c.save();
        rr(-w / 2, -h / 2, w, h, 7);
        c.clip();
        c.strokeStyle = 'rgba(90,63,39,0.45)';
        c.lineWidth = 1;
        for (let k = 1; k < 4; k++) {
          c.beginPath();
          c.moveTo(-w / 2, -h / 2 + (h * k) / 4 + Math.sin(k) * 2);
          c.bezierCurveTo(-w / 6, -h / 2 + (h * k) / 4 + 3, w / 6, -h / 2 + (h * k) / 4 - 3, w / 2, -h / 2 + (h * k) / 4);
          c.stroke();
        }
        c.fillStyle = col;
        c.globalAlpha = 0.85;
        c.fillRect(-w / 2, -h / 2, w, h * 0.36);
        c.restore();
        rr(-w / 2, -h / 2, w, h, 7);
        c.strokeStyle = PAL.woodDark;
        c.lineWidth = 2;
        c.stroke();
        txt(`P${pen.owner} 羊圈`, 0, -h / 2 + h * 0.18, Math.max(11, h * 0.24), '#fff8e8');
        txt(`${ps.pts}`, -w * 0.12, h * 0.17, Math.max(18, h * 0.5), '#fff3d6', 'center', PAL.woodDark, 3);
        txt(`分·${ps.count}只`, w * 0.2, h * 0.2, Math.max(10, h * 0.22), '#f6e7c8', 'center');
        c.restore();
      }
    }

    function drawCallouts() {
      const u = UI();
      for (const co of callouts) {
        const k = co.life / co.max;
        const age = co.max - co.life;
        const pop = age < 0.12 ? 0.6 + (age / 0.12) * 0.55 : age < 0.22 ? 1.15 - ((age - 0.12) / 0.1) * 0.15 : 1;
        const x = clamp(sx(co.x), 60, W - 60);
        const y = clamp(sy(co.y) - (1 - k) * 26, VM.top + 16, H - VM.bottom - 16);
        c.save();
        c.globalAlpha = Math.min(1, k * 3);
        c.translate(x, y);
        c.scale(pop, pop);
        txt(co.text, 0, 0, co.size * u, co.color, 'center', 'rgba(255,252,240,0.95)', 5 * u);
        c.restore();
      }
    }

    function drawScoreboard() {
      const u = UI();
      const pw = clamp(W - 400, 250, 480);
      const ph = VM.top - 10;
      const px = W / 2 - pw / 2, py = 5;
      paperCard(px, py, pw, ph, 0.9);
      const fs = clamp(ph * 0.36, 13, 22);
      const T = getTargetScore();
      const row = py + ph * 0.38;
      txt('P1', px + 14, row, fs, PAL.p1, 'left');
      txt('P2', px + pw - 14, row, fs, PAL.p2, 'right');
      const pipX1 = px + 14 + fs * 1.6, pipX2 = px + pw - 14 - fs * 1.6;
      if (T <= 6) {
        const r = fs * 0.26, gap = fs * 0.72;
        for (let i = 0; i < T; i++) {
          for (const [id, x0, dir] of [[1, pipX1, 1], [2, pipX2, -1]]) {
            const filled = dogs[id - 1].score > i;
            c.beginPath();
            c.arc(x0 + dir * (r + i * gap), row, r, 0, TAU);
            c.fillStyle = filled ? pcol(id) : 'rgba(59,48,36,0.08)';
            c.fill();
            c.strokeStyle = pcol(id);
            c.lineWidth = 1.5;
            c.stroke();
          }
        }
      } else {
        txt(`${dogs[0].score}/${T}`, pipX1, row, fs * 0.9, PAL.p1, 'left');
        txt(`${dogs[1].score}/${T}`, pipX2, row, fs * 0.9, PAL.p2, 'right');
      }
      const secs = Math.ceil(state.timeLeft);
      const low = state.phase === 'play' && secs <= 10;
      const tm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
      const pulse = low ? 1 + Math.max(0, Math.sin(t * 10)) * 0.08 : 1;
      txt(tm, W / 2, row, fs * 1.2 * pulse, low ? PAL.p1 : PAL.ink);
      txt(`第${state.round}轮 · 羊圈 ${state.pens[0].pts} : ${state.pens[1].pts} · 先得${T}分`, W / 2, py + ph * 0.8, Math.max(10, fs * 0.56), PAL.inkSoft, 'center', null, 0, '600');
      void u;
    }

    function drawStrip() {
      const h = VM.bottom;
      c.fillStyle = 'rgba(59,48,36,0.72)';
      c.fillRect(0, H - h, W, h);
      let s = `${CONTROLS}  ·  狗靠近=驱羊 · 赶进自家羊圈 · 金角公羊3分 · 对手门前禁入`;
      let fs = clamp(h * 0.48, 10, 14);
      c.font = `600 ${fs}px ${FONT}`;
      if (c.measureText(s).width > W - 16) s = `${CONTROLS} · 赶羊进自家圈`;
      c.font = `600 ${fs}px ${FONT}`;
      if (c.measureText(s).width > W - 16) s = CONTROLS;
      c.font = `600 ${fs}px ${FONT}`;
      const mw = c.measureText(s).width;
      if (mw > W - 16) fs = Math.max(8, (fs * (W - 16)) / mw);
      txt(s, W / 2, H - h / 2, fs, '#f3ecd9', 'center', null, 0, '600');
    }

    function drawBanner() {
      if (!banner) return;
      const u = UI();
      const age = banner.max - banner.life;
      const sc = age < 0.16 ? 0.6 + (age / 0.16) * 0.5 : age < 0.28 ? 1.1 - ((age - 0.16) / 0.12) * 0.1 : 1;
      const a = Math.min(1, banner.life / 0.3);
      const cx = W / 2, cy = VM.oy + FH * VM.s * 0.42;
      c.save();
      c.globalAlpha = a;
      c.translate(cx, cy);
      c.scale(sc, sc);
      const fs = 50 * u;
      c.font = `bold ${fs}px ${FONT}`;
      const tw = c.measureText(banner.text).width;
      c.fillStyle = 'rgba(250,248,238,0.78)';
      rr(-tw / 2 - 30 * u, -fs * 0.75, tw + 60 * u, banner.sub ? fs * 2.15 : fs * 1.5, 16 * u);
      c.fill();
      txt(banner.text, 0, 0, fs, banner.color, 'center', '#fffaf0', 7 * u);
      if (banner.sub) txt(banner.sub, 0, fs * 0.92, 18 * u, PAL.ink, 'center', null, 0, '600');
      c.restore();
    }

    function drawCard() {
      if (cardT <= 0) return;
      const u = UI();
      const a = Math.min(1, cardT / 0.35) * 0.94;
      const cw = Math.min(W * 0.9, 560 * u), ch = 176 * u;
      const x = W / 2 - cw / 2;
      const y = Math.max(VM.top + 8, VM.oy + FH * VM.s * 0.5 - ch - 20 * u);
      c.save();
      c.globalAlpha = a;
      paperCard(x, y, cw, ch, 0.86);
      txt('玩法速览', x + 18 * u, y + 22 * u, 20 * u, PAL.grass, 'left');
      txt('任意键关闭', x + cw - 16 * u, y + 22 * u, 12 * u, PAL.inkSoft, 'right', null, 0, '500');
      const showDiagram = cw > 420 * u * 0.9;
      const tx = x + (showDiagram ? 150 * u : 18 * u);
      const lines = [
        '你碰不到羊——羊会躲开你的狗',
        '羊群会抱团跟随：绕到后方推着走',
        '赶进自家羊圈得分 · 金角公羊=3分',
        '吠叫惊群，近身还能吓懵对手的狗',
      ];
      lines.forEach((ln, i) => txt(ln, tx, y + (54 + i * 28) * u, 15 * u, PAL.ink, 'left', null, 0, '600'));
      if (showDiagram) {
        const ox = x + 22 * u, oy = y + 44 * u, s = u;
        // mini diagram: dog -> flock -> gate
        c.strokeStyle = PAL.p1;
        c.setLineDash([4 * s, 4 * s]);
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(ox + 18 * s, oy + 60 * s, 26 * s, 0, TAU); c.stroke();
        c.setLineDash([]);
        c.fillStyle = '#1f1a17';
        c.beginPath(); c.ellipse(ox + 18 * s, oy + 60 * s, 10 * s, 6 * s, 0, 0, TAU); c.fill();
        c.fillStyle = PAL.p1;
        c.beginPath(); c.arc(ox + 25 * s, oy + 60 * s, 3 * s, 0, TAU); c.fill();
        for (const [dx, dy] of [[56, 48], [62, 66], [72, 56]]) {
          c.fillStyle = PAL.woolEdge;
          c.beginPath(); c.arc(ox + dx * s, oy + dy * s, 7 * s, 0, TAU); c.fill();
          c.fillStyle = PAL.wool;
          c.beginPath(); c.arc(ox + dx * s, oy + dy * s, 6 * s, 0, TAU); c.fill();
          c.fillStyle = PAL.face;
          c.beginPath(); c.arc(ox + (dx + 6) * s, oy + dy * s, 2.6 * s, 0, TAU); c.fill();
        }
        c.strokeStyle = PAL.p1;
        c.lineWidth = 2.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(ox + 82 * s, oy + 58 * s); c.lineTo(ox + 100 * s, oy + 58 * s);
        c.moveTo(ox + 95 * s, oy + 53 * s); c.lineTo(ox + 101 * s, oy + 58 * s); c.lineTo(ox + 95 * s, oy + 63 * s);
        c.stroke();
        c.strokeStyle = PAL.wood;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(ox + 106 * s, oy + 30 * s); c.lineTo(ox + 106 * s, oy + 48 * s);
        c.moveTo(ox + 106 * s, oy + 70 * s); c.lineTo(ox + 106 * s, oy + 88 * s);
        c.lineTo(ox + 124 * s, oy + 88 * s); c.lineTo(ox + 124 * s, oy + 30 * s); c.lineTo(ox + 106 * s, oy + 30 * s);
        c.stroke();
        txt('门', ox + 115 * s, oy + 104 * s, 11 * s, PAL.inkSoft, 'center', null, 0, '600');
      }
      // countdown bar
      c.fillStyle = PAL.grass;
      c.globalAlpha = a * 0.6;
      c.fillRect(x + 14 * u, y + ch - 8 * u, (cw - 28 * u) * clamp(cardT / 3.6, 0, 1), 3 * u);
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') { rematchRect = { x: 0, y: 0, w: 0, h: 0 }; return; }
      const a = Math.min(1, state.overT / 0.4);
      let u = UI();
      u = Math.min(u, (H * 0.94) / 400);
      c.fillStyle = `rgba(238,243,226,${0.6 * a})`;
      c.fillRect(0, 0, W, H);
      const cw = Math.min(W * 0.92, 580 * u), ch = 400 * u;
      const x = W / 2 - cw / 2, y = H / 2 - ch / 2 + (1 - a) * 30;
      c.save();
      c.globalAlpha = a;
      paperCard(x, y, cw, ch, 0.96);
      const w = state.matchWinner;
      txt(`P${w} ${w === 1 ? '黑褐牧羊犬' : '灰斑牧羊犬'} 夺冠!`, W / 2, y + 40 * u, 30 * u, pcol(w), 'center', '#fffaf0', 5 * u);
      txt(`${dogs[0].score} : ${dogs[1].score}`, W / 2, y + 78 * u, 24 * u, PAL.ink);
      const colL = x + cw * 0.1, colA = x + cw * 0.58, colB = x + cw * 0.82;
      txt('P1', colA, y + 112 * u, 16 * u, PAL.p1);
      txt('P2', colB, y + 112 * u, 16 * u, PAL.p2);
      c.strokeStyle = 'rgba(59,48,36,0.25)';
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(x + cw * 0.08, y + 124 * u); c.lineTo(x + cw * 0.92, y + 124 * u); c.stroke();
      const s1 = dogs[0].stats, s2 = dogs[1].stats;
      const rows = [
        ['入圈羊只', s1.penned, s2.penned],
        ['羊圈总分', s1.points, s2.points],
        ['金角公羊', s1.rams, s2.rams],
        ['单轮最高', s1.best, s2.best],
        ['吠叫次数', s1.barks, s2.barks, true],
        ['吓懵对手', s1.stuns, s2.stuns],
        ['乌龙送羊', s1.gifts, s2.gifts, true],
      ];
      rows.forEach((r, i) => {
        const ry = y + (142 + i * 25) * u;
        txt(r[0], colL, ry, 15 * u, PAL.inkSoft, 'left', null, 0, '600');
        const neutral = r[3];
        const b1 = !neutral && r[1] > r[2], b2 = !neutral && r[2] > r[1];
        txt(String(r[1]), colA, ry, (b1 ? 18 : 15) * u, b1 ? PAL.p1 : PAL.ink, 'center', null, 0, b1 ? 'bold' : '500');
        txt(String(r[2]), colB, ry, (b2 ? 18 : 15) * u, b2 ? PAL.p2 : PAL.ink, 'center', null, 0, b2 ? 'bold' : '500');
      });
      const bw = 190 * u, bh = 44 * u;
      const bx = W / 2 - bw / 2, by = y + ch - 76 * u;
      const hover = 1 + Math.sin(t * 4) * 0.02;
      c.save();
      c.translate(W / 2, by + bh / 2);
      c.scale(hover, hover);
      rr(-bw / 2, -bh / 2, bw, bh, 12 * u);
      c.fillStyle = PAL.grass;
      c.fill();
      c.strokeStyle = '#3e6627';
      c.lineWidth = 2;
      c.stroke();
      txt('再来一局', 0, 0, 20 * u, '#fffaf0');
      c.restore();
      txt('空格 / Enter / 点击按钮', W / 2, by + bh + 16 * u, 12 * u, PAL.inkSoft, 'center', null, 0, '500');
      c.restore();
      rematchRect = { x: bx, y: by, w: bw, h: bh };
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1) c.translate(Math.sin(t * 97.3) * 0.5 * state.shake, Math.cos(t * 113.7) * 0.5 * state.shake);
      if (bg) c.drawImage(bg, 0, 0, W, H);
      else { c.fillStyle = PAL.paper; c.fillRect(0, 0, W, H); }
      c.save();
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);
      drawZones();
      drawGrass();
      for (const d of dogs) drawDogRing(d);
      const ents = [];
      for (const s of sheep) ents.push({ y: s.y, s });
      for (const d of dogs) ents.push({ y: d.y, d });
      ents.sort((p, q) => p.y - q.y);
      for (const e of ents) { if (e.s) drawSheep(e.s); else drawDog(e.d); }
      drawWorldEffects();
      drawClouds();
      c.restore();
      drawSigns();
      drawCallouts();
      drawBanner();
      drawScoreboard();
      drawCard();
      drawStrip();
      drawMatchOver();
      c.restore();
    }

    // ---- Input ----
    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'NumpadEnter']);
    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      if (PREVENT.has(e.code)) e.preventDefault?.();
      held.add(code);
      if (e.repeat) return;
      if (cardT > 0) dismissCard();
      if (state.phase === 'matchover') {
        if ((code === 'Space' || code === 'Enter') && state.overT > 0.7) resetMatch();
        return;
      }
      if (code === 'KeyF') bark(dogs[0]);
      else if (code === 'Enter') bark(dogs[1]);
    }, 'keydown');
    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      held.delete(code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (cardT > 0) dismissCard();
      if (state.phase !== 'matchover' || state.overT < 0.4) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      DPR = sz.dpr || DPR;
      computeViewMap();
      buildBackground();
    });

    computeViewMap();
    initDecor();
    buildBackground();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        held.clear();
        particles = [];
        callouts = [];
        bg = null;
      },
      restart() {
        resetMatch();
      },
    };
  },
};
