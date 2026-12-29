// p078 - 锁链角斗·流星锤 (Chained Flail Arena)
// Visual Style: 工业铁锈与警戒黄 (Industrial rust & hazard stripes, electric fence arena)
// Palette: ['#2a2622', '#facc15', '#ef4444']
// Core mechanic: the two brawlers are physically chained together by a verlet chain.
// The chain is the weapon - reel in to yank, wrap it around pillars, and whip the
// opponent into the electrified fence at lethal speed.

export default {
  id: 'p078',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    let DPR = view.dpr || 1;

    const PAL = {
      steel: '#2a2622',
      steelDeep: '#1a1714',
      steelLight: '#3a342e',
      plateEdge: '#4a423a',
      rust: '#8a4b25',
      rustDeep: '#5c2f17',
      hazard: '#facc15',
      hazardDeep: '#ca8a04',
      red: '#ef4444',
      redDeep: '#991b1b',
      redGlow: '#fca5a5',
      yellow: '#facc15',
      yellowDeep: '#a16207',
      yellowGlow: '#fef08a',
      arc: '#7dd3fc',
      arcCore: '#e0f2fe',
      chainCold: [138, 133, 126],
      chainHot: [251, 146, 60],
      ink: '#0f0d0b',
      white: '#ffffff',
    };
    const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif';

    // ---------- Tunables (logical arena units) ----------
    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const AW = 1000;
    const AH = 600;
    const FX0 = 36;
    const FY0 = 36;
    const FX1 = AW - 36;
    const FY1 = AH - 36;
    const PR = 25;
    const PILLAR_R = 30;
    const PILLARS = [
      { x: 290, y: 180 }, { x: 710, y: 180 },
      { x: 290, y: 420 }, { x: 710, y: 420 },
    ];
    const SAW_X = 500;
    const SAW_Y = 300;
    const SAW_HALF = 150;
    const SAW_THICK = 9;
    const SAW_KICK = 400;
    const N_SEG = 22;
    const LINK_R = 5;
    const L_MIN = 180;
    const L_MAX = 420;
    const L_START = 350;
    const REEL_RATE = 350;
    const SLACK_TAP = 85;
    const TAP_TIME = 0.2;
    const RUN_MAX = 235;
    const RUN_ACC = 1500;
    const KILL_SPEED = 290;
    const STEP = 1 / 120;
    const CHAIN_ITERS = 12;
    const CHAIN_DAMP = 0.985;
    const START_POS = [{ x: 320, y: 300 }, { x: 680, y: 300 }];

    const KEYS = [
      { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', act: 'KeyF', actLabel: 'F' },
      { up: 'ArrowUp', left: 'ArrowLeft', down: 'ArrowDown', right: 'ArrowRight', act: 'Enter', actLabel: 'O' },
    ];

    const heldKeys = new Set();
    let particles = [];
    let callouts = [];
    let arcs = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let introCard = { t: 3.6, max: 3.6 };
    let realTime = 0;
    let accumulator = 0;
    const sfxClock = {};

    // ---------- Viewport projection ----------
    const VM = { ox: 0, oy: 0, scale: 1, top: 68, bot: 28 };
    function computeViewMap() {
      VM.top = 68;
      VM.bot = 28;
      const availW = W - 16;
      const availH = H - VM.top - VM.bot - 8;
      VM.scale = Math.max(0.2, Math.min(availW / AW, availH / AH));
      VM.ox = (W - AW * VM.scale) / 2;
      VM.oy = VM.top + 4 + (availH - AH * VM.scale) / 2;
      buildFloor();
    }
    const sx = (x) => VM.ox + x * VM.scale;
    const sy = (y) => VM.oy + y * VM.scale;

    // ---------- Pre-rendered steel floor ----------
    let floorCv = null;
    function buildFloor() {
      const k = VM.scale * DPR;
      const cw = Math.max(1, Math.ceil(AW * k));
      const ch = Math.max(1, Math.ceil(AH * k));
      const _tc = (globalThis.__ARCADE_TEX_CACHE ||= {});
      const _key = `p078_${cw}_${ch}`;
      if (_tc[_key]) {
        floorCv = _tc[_key];
        return;
      }
      floorCv = document.createElement('canvas');
      floorCv.width = cw;
      floorCv.height = ch;
      const g = floorCv.getContext('2d');
      g.setTransform(k, 0, 0, k, 0, 0);
      const rng = createSeededRng(7801);

      // outer hazard frame
      g.fillStyle = PAL.ink;
      g.fillRect(0, 0, AW, AH);
      g.save();
      g.beginPath();
      g.rect(0, 0, AW, AH);
      g.rect(FX0 - 8, FY0 - 8, FX1 - FX0 + 16, FY1 - FY0 + 16);
      g.clip('evenodd');
      g.fillStyle = PAL.hazard;
      g.fillRect(0, 0, AW, AH);
      g.fillStyle = '#16130f';
      for (let s = -AH; s < AW + AH; s += 36) {
        g.beginPath();
        g.moveTo(s, 0);
        g.lineTo(s + 18, 0);
        g.lineTo(s + 18 + AH, AH);
        g.lineTo(s + AH, AH);
        g.closePath();
        g.fill();
      }
      // grime on stripes
      for (let i = 0; i < 70; i++) {
        g.fillStyle = `rgba(60, 30, 10, ${0.12 + rng() * 0.2})`;
        const x = rng() * AW;
        const y = rng() < 0.5 ? rng() * FY0 : FY1 + rng() * FY0;
        g.beginPath();
        g.arc(x, y, 2 + rng() * 9, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      // steel plates inside fence
      const ix0 = FX0 - 8;
      const iy0 = FY0 - 8;
      const iw = FX1 - FX0 + 16;
      const ih = FY1 - FY0 + 16;
      g.save();
      g.beginPath();
      g.rect(ix0, iy0, iw, ih);
      g.clip();
      g.fillStyle = PAL.steel;
      g.fillRect(ix0, iy0, iw, ih);
      const cols = 8;
      const rows = 5;
      const pw = iw / cols;
      const ph = ih / rows;
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < cols; q++) {
          const x = ix0 + q * pw;
          const y = iy0 + r * ph;
          const shade = Math.floor(rng() * 14);
          g.fillStyle = `rgb(${38 + shade}, ${34 + shade}, ${30 + shade})`;
          g.fillRect(x + 1.5, y + 1.5, pw - 3, ph - 3);
          // diamond tread on some plates
          if (rng() < 0.38) {
            g.strokeStyle = 'rgba(255, 240, 220, 0.045)';
            g.lineWidth = 2;
            for (let ty = y + 10; ty < y + ph - 6; ty += 14) {
              for (let tx = x + 10 + ((ty / 14) % 2) * 7; tx < x + pw - 8; tx += 14) {
                g.beginPath();
                g.moveTo(tx - 4, ty + 2);
                g.lineTo(tx + 4, ty - 2);
                g.stroke();
              }
            }
          }
          // bevels
          g.strokeStyle = 'rgba(255, 235, 200, 0.08)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x + 2, y + ph - 2);
          g.lineTo(x + 2, y + 2);
          g.lineTo(x + pw - 2, y + 2);
          g.stroke();
          g.strokeStyle = 'rgba(0, 0, 0, 0.55)';
          g.beginPath();
          g.moveTo(x + pw - 2, y + 2);
          g.lineTo(x + pw - 2, y + ph - 2);
          g.lineTo(x + 2, y + ph - 2);
          g.stroke();
          // rivets
          const rv = [[8, 8], [pw - 8, 8], [8, ph - 8], [pw - 8, ph - 8]];
          for (const [rx, ry] of rv) {
            g.fillStyle = '#15120f';
            g.beginPath();
            g.arc(x + rx + 0.8, y + ry + 0.8, 3.2, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = '#5a5047';
            g.beginPath();
            g.arc(x + rx, y + ry, 2.8, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(255, 240, 220, 0.35)';
            g.beginPath();
            g.arc(x + rx - 0.9, y + ry - 0.9, 1, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
      // rust blooms
      for (let i = 0; i < 16; i++) {
        const x = ix0 + rng() * iw;
        const y = iy0 + rng() * ih;
        const rr = 20 + rng() * 60;
        const gr = g.createRadialGradient(x, y, 0, x, y, rr);
        gr.addColorStop(0, `rgba(138, 75, 37, ${0.18 + rng() * 0.16})`);
        gr.addColorStop(1, 'rgba(92, 47, 23, 0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, rr, 0, Math.PI * 2);
        g.fill();
      }
      // scratches
      g.strokeStyle = 'rgba(255, 235, 210, 0.06)';
      g.lineWidth = 1;
      for (let i = 0; i < 90; i++) {
        const x = ix0 + rng() * iw;
        const y = iy0 + rng() * ih;
        const a = rng() * Math.PI;
        const l = 8 + rng() * 34;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
      // painted keep-out ring around the saw pit
      g.strokeStyle = 'rgba(250, 204, 21, 0.18)';
      g.lineWidth = 3;
      g.setLineDash([16, 12]);
      g.beginPath();
      g.arc(SAW_X, SAW_Y, SAW_HALF + 14, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      // pillar footing plates
      for (const p of PILLARS) {
        g.fillStyle = 'rgba(0, 0, 0, 0.35)';
        g.beginPath();
        g.arc(p.x + 5, p.y + 6, PILLAR_R + 12, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(250, 204, 21, 0.25)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p.x, p.y, PILLAR_R + 10, 0, Math.PI * 2);
        g.stroke();
      }
      // inner fence-shadow vignette
      const vg = g.createLinearGradient(0, FY0, 0, FY0 + 50);
      vg.addColorStop(0, 'rgba(0,0,0,0.45)');
      vg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = vg;
      g.fillRect(ix0, iy0, iw, 58);
      g.restore();
      _tc[_key] = floorCv;
    }

    // ---------- Entities ----------
    function makePlayer(id) {
      return {
        id,
        name: id === 1 ? 'P1 赤钢斗士' : 'P2 黄蜂斗士',
        color: id === 1 ? PAL.red : PAL.yellow,
        deep: id === 1 ? PAL.redDeep : PAL.yellowDeep,
        glow: id === 1 ? PAL.redGlow : PAL.yellowGlow,
        keys: KEYS[id - 1],
        x: 0, y: 0, vx: 0, vy: 0,
        face: id === 1 ? 0 : Math.PI,
        score: 0,
        kills: 0,
        yanks: 0,
        wraps: 0,
        topSpeed: 0,
        taps: 0,
        reelHeld: false,
        reelT: 0,
        reeled: 0,
        trail: [],
        flash: 0,
        stun: 0,
        lastForce: '',
        lastForceT: -9,
        sawCd: 0,
        dead: false,
        zapT: 0,
        speed: 0,
        inX: 0,
        inY: 0,
        gear: 0,
      };
    }

    let state = null;
    let chain = [];

    function resetChain() {
      const a = state.p1;
      const b = state.p2;
      chain = [];
      for (let i = 0; i <= N_SEG; i++) {
        const t = i / N_SEG;
        const x = lerp(a.x, b.x, t);
        const y = lerp(a.y, b.y, t) + Math.sin(t * Math.PI) * 18;
        chain.push({ x, y, px: x, py: y });
      }
    }

    function placePlayers() {
      const ps = [state.p1, state.p2];
      ps.forEach((p, i) => {
        p.x = START_POS[i].x;
        p.y = START_POS[i].y;
        p.vx = 0;
        p.vy = 0;
        p.face = i === 0 ? 0 : Math.PI;
        p.reelHeld = false;
        p.reelT = 0;
        p.reeled = 0;
        p.trail = [];
        p.flash = 0;
        p.stun = 0;
        p.lastForce = '';
        p.lastForceT = -9;
        p.sawCd = 0;
        p.dead = false;
        p.zapT = 0;
        p.speed = 0;
      });
    }

    function freshSaw() {
      return { mode: 'idle', t: 6.5, ang: Math.PI / 2, omega: 0, dir: 1, ext: 0, beep: 0, buzz: 0 };
    }

    function resetMatch() {
      particles = [];
      callouts = [];
      arcs = [];
      heldKeys.clear();
      accumulator = 0;
      state = {
        phase: 'ready', // ready | fight | zap | matchover
        round: 1,
        readyT: 1.25,
        zapT: 0,
        hitStop: 0,
        shake: 0,
        L: L_START,
        tension: 0,
        impulse: 0,
        pathLen: L_START,
        saw: freshSaw(),
        winner: 0,
        roundWinner: 0,
        banner: null,
        danger: [0, 0, 0, 0], // left, right, top, bottom
        wrapState: [false, false, false, false],
        wrapCd: [0, 0, 0, 0],
        pillarContacts: [0, 0, 0, 0],
        yankCd: 0,
        time: 0,
        longestRound: 0,
        roundTime: 0,
        p1: makePlayer(1),
        p2: makePlayer(2),
      };
      placePlayers();
      resetChain();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      showBanner('第 1 回合', '锁链已上锁', PAL.hazard, 1.25);
      playRoundGong();
    }

    function resetRound() {
      particles = particles.filter((p) => p.kind === 'smoke');
      arcs = [];
      state.round += 1;
      state.phase = 'ready';
      state.readyT = 1.0;
      state.L = L_START;
      state.tension = 0;
      state.impulse = 0;
      state.saw = freshSaw();
      state.roundWinner = 0;
      state.wrapState = [false, false, false, false];
      state.roundTime = 0;
      accumulator = 0;
      placePlayers();
      resetChain();
      updateHud();
      showBanner(`第 ${state.round} 回合`, `${state.p1.score} : ${state.p2.score}`, PAL.hazard, 1.0);
      playRoundGong();
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}回合 · 把对手甩进电网(先得${getTargetScore()}分)`);
    }

    function other(p) {
      return p === state.p1 ? state.p2 : state.p1;
    }

    // ---------- FX helpers ----------
    function showBanner(text, sub, color, dur) {
      state.banner = { text, sub, color, t: dur, max: dur };
    }

    function addCallout(text, x, y, color, size = 1, dur = 1.0) {
      callouts.push({ text, x, y, color, size, t: dur, max: dur });
      if (callouts.length > 8) callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 260, life = 0.45) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.3 + Math.random() * 0.9);
        particles.push({
          kind: 'spark', x, y,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          t: life * (0.5 + Math.random() * 0.7), max: life, color,
          len: 0.02 + Math.random() * 0.03,
        });
      }
      if (particles.length > 420) particles.splice(0, particles.length - 420);
    }

    function spawnSmoke(x, y, n) {
      for (let i = 0; i < n; i++) {
        particles.push({
          kind: 'smoke', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 25,
          t: 1.2 + Math.random() * 0.8, max: 2, r: 8 + Math.random() * 10, color: '',
        });
      }
    }

    function makeArc(x0, y0, x1, y1, life = 0.12, width = 1) {
      const pts = [];
      const segs = 7;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const off = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * Math.min(26, len * 0.35);
        pts.push({ x: x0 + dx * t + nx * off, y: y0 + dy * t + ny * off });
      }
      arcs.push({ pts, t: life, max: life, width });
      if (arcs.length > 60) arcs.shift();
    }

    // ---------- Synthesized industrial audio ----------
    function canPlay(key, gap) {
      const last = sfxClock[key] || -99;
      if (realTime - last < gap) return false;
      sfxClock[key] = realTime;
      return true;
    }
    function playClink(vol = 0.05) {
      if (!canPlay('clink', 0.065)) return;
      ctx.audio.playTone(2100 + Math.random() * 900, 0.05, 'triangle', vol, 1700);
      ctx.audio.playNoise(0.025, vol * 0.8, 3500, 9500);
    }
    function playChainSnap(power) {
      if (!canPlay('snap', 0.18)) return;
      const v = clamp(power / 400, 0.08, 0.3);
      ctx.audio.playNoise(0.07, v, 1800, 8000);
      ctx.audio.playTone(1500 + Math.random() * 400, 0.09, 'square', v * 0.3, 900);
    }
    function playYankThud() {
      if (!canPlay('yank', 0.25)) return;
      ctx.audio.playTone(95, 0.22, 'sine', 0.42, 42);
      ctx.audio.playNoise(0.12, 0.28, 60, 700);
      ctx.audio.playTone(1300, 0.08, 'square', 0.06, 700);
    }
    function playRatchet() {
      if (!canPlay('ratchet', 0.055)) return;
      ctx.audio.playTone(820 + Math.random() * 120, 0.025, 'square', 0.045, 520);
    }
    function playSlack() {
      ctx.audio.playNoise(0.12, 0.14, 1200, 6000);
      ctx.audio.playTone(600, 0.12, 'triangle', 0.1, 1100);
    }
    function playBump(v) {
      if (!canPlay('bump', 0.12)) return;
      ctx.audio.playTone(130, 0.12, 'sine', clamp(v / 600, 0.1, 0.3), 70);
      ctx.audio.playNoise(0.05, 0.1, 200, 1600);
    }
    function playClank(v) {
      if (!canPlay('clank', 0.1)) return;
      const vol = clamp(v / 700, 0.08, 0.3);
      ctx.audio.playTone(420 + Math.random() * 80, 0.18, 'triangle', vol, 300);
      ctx.audio.playTone(1240, 0.12, 'sine', vol * 0.5, 1100);
    }
    function playFenceCrackle(v = 0.12) {
      if (!canPlay('crackle', 0.09)) return;
      ctx.audio.playNoise(0.06, v, 2500, 9000);
    }
    function playZap() {
      ctx.audio.playNoise(0.65, 0.36, 1400, 9000);
      ctx.audio.playTone(58, 0.7, 'sawtooth', 0.26, 42);
      ctx.audio.playTone(1800, 0.32, 'square', 0.1, 300);
      ctx.setTimeout(() => ctx.audio.playNoise(0.3, 0.22, 2000, 8000), 140);
      ctx.setTimeout(() => ctx.audio.playTone(117, 0.4, 'sawtooth', 0.14, 60), 260);
    }
    function playRoundGong() {
      ctx.audio.playTone(196, 0.5, 'triangle', 0.22, 180);
      ctx.audio.playTone(392, 0.35, 'sine', 0.12, 370);
      ctx.audio.playNoise(0.06, 0.1, 400, 3000);
    }
    function playFightHorn() {
      ctx.audio.playTone(330, 0.2, 'square', 0.12, 440);
      ctx.audio.playTone(660, 0.28, 'triangle', 0.14, 880);
    }
    function playSawWarn(hi) {
      ctx.audio.playTone(hi ? 940 : 700, 0.12, 'square', 0.1);
    }
    function playSawBuzz() {
      if (!canPlay('buzz', 0.11)) return;
      ctx.audio.playTone(110 + Math.random() * 20, 0.13, 'sawtooth', 0.07, 95);
    }
    function playSawHit() {
      ctx.audio.playNoise(0.18, 0.3, 1500, 9000);
      ctx.audio.playTone(260, 0.2, 'sawtooth', 0.2, 120);
    }
    function playWin() {
      [392, 494, 587, 784].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.28, 'triangle', 0.2), i * 110);
      });
    }

    // ---------- Physics ----------
    function markForce(p, kind) {
      p.lastForce = kind;
      p.lastForceT = state.time;
    }

    function collidePlayerPillars(p) {
      for (const pl of PILLARS) {
        const dx = p.x - pl.x;
        const dy = p.y - pl.y;
        const d = Math.hypot(dx, dy);
        const min = PR + PILLAR_R;
        if (d < min) {
          const nx = d > 1e-6 ? dx / d : 1;
          const ny = d > 1e-6 ? dy / d : 0;
          p.x = pl.x + nx * min;
          p.y = pl.y + ny * min;
          const vn = p.vx * nx + p.vy * ny;
          if (vn < 0) {
            p.vx -= 1.45 * vn * nx;
            p.vy -= 1.45 * vn * ny;
            if (-vn > 150) {
              playClank(-vn);
              spawnSparks(pl.x + nx * PILLAR_R, pl.y + ny * PILLAR_R, 8, PAL.hazard, 200, 0.3);
            }
          }
        }
      }
    }

    function collidePlayers(a, b) {
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      const min = PR * 2;
      if (d >= min) return;
      if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) {
        const j = -(1.6 * vn) / 2;
        a.vx -= j * nx; a.vy -= j * ny;
        b.vx += j * nx; b.vy += j * ny;
        if (-vn > 180) {
          markForce(a, 'bump');
          markForce(b, 'bump');
          playBump(-vn);
          spawnSparks((a.x + b.x) / 2, (a.y + b.y) / 2, 10, PAL.white, 220, 0.3);
          state.shake = Math.max(state.shake, 6);
          if (-vn > 320 && canPlay('bumpCall', 0.7)) {
            addCallout('铁甲对撞!', (a.x + b.x) / 2, (a.y + b.y) / 2 - 40, PAL.white, 1, 0.9);
          }
        }
      }
    }

    function sawEnds() {
      const s = state.saw;
      const half = SAW_HALF * s.ext;
      const cx = Math.cos(s.ang) * half;
      const cy = Math.sin(s.ang) * half;
      return { ax: SAW_X - cx, ay: SAW_Y - cy, bx: SAW_X + cx, by: SAW_Y + cy };
    }

    function closestOnSeg(px, py, ax, ay, bx, by) {
      const abx = bx - ax;
      const aby = by - ay;
      const ll = abx * abx + aby * aby;
      const t = ll > 1e-6 ? clamp(((px - ax) * abx + (py - ay) * aby) / ll, 0, 1) : 0;
      return { x: ax + abx * t, y: ay + aby * t };
    }

    function collidePlayerSaw(p) {
      const s = state.saw;
      if (s.ext < 0.5) return;
      const e = sawEnds();
      const q = closestOnSeg(p.x, p.y, e.ax, e.ay, e.bx, e.by);
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      const d = Math.hypot(dx, dy);
      const min = PR + SAW_THICK;
      if (d >= min) return;
      let nx = d > 1e-6 ? dx / d : -Math.sin(s.ang);
      let ny = d > 1e-6 ? dy / d : Math.cos(s.ang);
      p.x = q.x + nx * min;
      p.y = q.y + ny * min;
      // velocity of bar at contact
      const rx = q.x - SAW_X;
      const ry = q.y - SAW_Y;
      const bvx = -s.omega * ry;
      const bvy = s.omega * rx;
      const rel = (p.vx - bvx) * nx + (p.vy - bvy) * ny;
      if (rel < SAW_KICK) {
        p.vx += nx * (SAW_KICK - rel) + bvx * 0.35;
        p.vy += ny * (SAW_KICK - rel) + bvy * 0.35;
      }
      if (p.sawCd <= 0) {
        p.sawCd = 0.6;
        p.stun = 0.28;
        p.flash = 0.4;
        markForce(p, 'saw');
        playSawHit();
        spawnSparks(q.x, q.y, 26, PAL.hazard, 380, 0.5);
        spawnSparks(q.x, q.y, 10, PAL.white, 300, 0.35);
        state.shake = Math.max(state.shake, 9);
        state.hitStop = Math.max(state.hitStop, 0.05);
        addCallout('锯飞!', p.x, p.y - 44, PAL.hazard, 1.1, 0.9);
      }
    }

    function stepSaw(h) {
      const s = state.saw;
      if (state.phase !== 'fight') return;
      s.t -= h;
      if (s.mode === 'idle') {
        if (s.t <= 0) {
          s.mode = 'warn';
          s.t = 1.8;
          s.beep = 0;
          s.dir = Math.random() < 0.5 ? -1 : 1;
          addCallout('⚠ 旋锯即将出动!', SAW_X, SAW_Y - 70, PAL.hazard, 1.0, 1.4);
        }
      } else if (s.mode === 'warn') {
        s.beep -= h;
        if (s.beep <= 0) {
          s.beep = 0.3;
          playSawWarn(Math.floor(s.t / 0.3) % 2 === 0);
        }
        if (s.t <= 0) {
          s.mode = 'active';
          s.t = 4.6;
          s.ext = 0;
        }
      } else if (s.mode === 'active') {
        const prog = 1 - clamp(s.t / 4.6, 0, 1);
        s.ext = Math.min(1, s.ext + h * 5);
        s.omega = s.dir * (1.5 + 1.7 * prog);
        s.ang += s.omega * h;
        playSawBuzz();
        if (s.t <= 0) {
          s.mode = 'retract';
        }
      } else if (s.mode === 'retract') {
        s.ext = Math.max(0, s.ext - h * 3);
        s.omega *= Math.exp(-3 * h);
        s.ang += s.omega * h;
        if (s.ext <= 0) {
          s.mode = 'idle';
          s.omega = 0;
          s.t = 6 + Math.random() * 4;
        }
      }
    }

    function stepPlayers(h, canMove) {
      for (const p of [state.p1, state.p2]) {
        p.sawCd = Math.max(0, p.sawCd - h);
        p.stun = Math.max(0, p.stun - h);
        if (p.dead) {
          p.vx *= Math.exp(-12 * h);
          p.vy *= Math.exp(-12 * h);
          continue;
        }
        let ix = 0;
        let iy = 0;
        if (canMove && p.stun <= 0) {
          ix = (heldKeys.has(p.keys.right) ? 1 : 0) - (heldKeys.has(p.keys.left) ? 1 : 0);
          iy = (heldKeys.has(p.keys.down) ? 1 : 0) - (heldKeys.has(p.keys.up) ? 1 : 0);
        }
        const il = Math.hypot(ix, iy);
        if (il > 0) { ix /= il; iy /= il; }
        p.inX = ix;
        p.inY = iy;
        const sp = Math.hypot(p.vx, p.vy);
        if (il > 0) {
          const acc = RUN_ACC * (sp > RUN_MAX ? 0.35 : 1) * (p.reelHeld && canMove ? 0.82 : 1);
          const nvx = p.vx + ix * acc * h;
          const nvy = p.vy + iy * acc * h;
          const nsp = Math.hypot(nvx, nvy);
          if (nsp <= RUN_MAX || nsp <= sp) {
            p.vx = nvx;
            p.vy = nvy;
          } else if (nsp > 1e-6) {
            const cap = Math.max(RUN_MAX, sp);
            p.vx = (nvx / nsp) * cap;
            p.vy = (nvy / nsp) * cap;
          }
        }
        const k = sp > RUN_MAX ? 0.75 : (il > 0 ? 1.2 : 5.0);
        const damp = Math.exp(-k * h);
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * h;
        p.y += p.vy * h;
      }
    }

    function collideChainPoint(q, contacts) {
      for (let k = 0; k < PILLARS.length; k++) {
        const pl = PILLARS[k];
        const dx = q.x - pl.x;
        const dy = q.y - pl.y;
        const d = Math.hypot(dx, dy);
        const min = PILLAR_R + LINK_R;
        if (d < min) {
          const nx = d > 1e-6 ? dx / d : 1;
          const ny = d > 1e-6 ? dy / d : 0;
          const vx = q.x - q.px;
          const vy = q.y - q.py;
          q.x = pl.x + nx * min;
          q.y = pl.y + ny * min;
          if (contacts) {
            contacts[k] += 1;
            const into = -(vx * nx + vy * ny);
            if (into > 2.2) playClink(clamp(into * 0.012, 0.03, 0.08));
          }
        }
      }
      const s = state.saw;
      if (s.ext >= 0.5 && (s.mode === 'active' || s.mode === 'retract')) {
        const e = sawEnds();
        const cq = closestOnSeg(q.x, q.y, e.ax, e.ay, e.bx, e.by);
        const dx = q.x - cq.x;
        const dy = q.y - cq.y;
        const d = Math.hypot(dx, dy);
        const min = SAW_THICK + LINK_R;
        if (d < min) {
          const nx = d > 1e-6 ? dx / d : -Math.sin(s.ang);
          const ny = d > 1e-6 ? dy / d : Math.cos(s.ang);
          q.x = cq.x + nx * min;
          q.y = cq.y + ny * min;
          if (contacts && Math.random() < 0.08) {
            spawnSparks(q.x, q.y, 2, PAL.hazard, 240, 0.25);
            if (canPlay('grind', 0.09)) ctx.audio.playNoise(0.05, 0.08, 3000, 9000);
          }
        }
      }
      q.x = clamp(q.x, FX0 + LINK_R, FX1 - LINK_R);
      q.y = clamp(q.y, FY0 + LINK_R, FY1 - LINK_R);
    }

    function endDir(from, step) {
      const n = chain.length - 1;
      const p0 = chain[from];
      for (let k = from + step; k >= 0 && k <= n; k += step) {
        const q = chain[k];
        const dx = q.x - p0.x;
        const dy = q.y - p0.y;
        const d = Math.hypot(dx, dy);
        if (d > 6) return { x: dx / d, y: dy / d };
      }
      const o = chain[from === 0 ? n : 0];
      const dx = o.x - p0.x;
      const dy = o.y - p0.y;
      const d = Math.hypot(dx, dy);
      return d > 1e-6 ? { x: dx / d, y: dy / d } : { x: 1, y: 0 };
    }

    function stepChain(h, dLdt, canMove) {
      const a = state.p1;
      const b = state.p2;
      const n = chain.length - 1;
      const rest = state.L / N_SEG;
      chain[0].x = a.x; chain[0].y = a.y;
      chain[n].x = b.x; chain[n].y = b.y;
      for (let i = 1; i < n; i++) {
        const q = chain[i];
        const vx = (q.x - q.px) * CHAIN_DAMP;
        const vy = (q.y - q.py) * CHAIN_DAMP;
        q.px = q.x;
        q.py = q.y;
        q.x += vx;
        q.y += vy;
      }
      const contacts = [0, 0, 0, 0];
      for (let it = 0; it < CHAIN_ITERS; it++) {
        const fwd = it % 2 === 0;
        for (let s = 0; s < n; s++) {
          const i = fwd ? s : n - 1 - s;
          const p = chain[i];
          const q = chain[i + 1];
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 1e-6) continue;
          let diff = 0;
          if (d > rest) diff = (d - rest) / d;
          else if (d < rest * 0.55) diff = ((d - rest * 0.55) / d) * 0.5;
          else continue;
          const wa = i === 0 ? 0 : 1;
          const wb = i + 1 === n ? 0 : 1;
          const ws = wa + wb;
          if (!ws) continue;
          const ox = dx * diff;
          const oy = dy * diff;
          p.x += (ox * wa) / ws;
          p.y += (oy * wa) / ws;
          q.x -= (ox * wb) / ws;
          q.y -= (oy * wb) / ws;
        }
        const last = it === CHAIN_ITERS - 1;
        for (let i = 1; i < n; i++) collideChainPoint(chain[i], last ? contacts : null);
      }
      state.pillarContacts = contacts;

      // rope path length (wraps around pillars) -> constraint on the two brawlers
      let S = 0;
      for (let i = 0; i < n; i++) {
        S += Math.hypot(chain[i + 1].x - chain[i].x, chain[i + 1].y - chain[i].y);
      }
      state.pathLen = S;
      const excess = S - state.L;
      let impulse = 0;
      if (excess > 0) {
        const d1 = endDir(0, 1);
        const d2 = endDir(n, -1);
        const brace = (p, d) => {
          let w = 1;
          if (canMove && p.reelHeld) w += 1.4;
          if (p.inX * d.x + p.inY * d.y < -0.3) w += 0.5;
          if (p.dead) w = 1;
          return w;
        };
        const i1 = 1 / brace(a, d1);
        const i2 = 1 / brace(b, d2);
        const s1 = i1 / (i1 + i2);
        const s2 = 1 - s1;
        const corr = Math.min(excess, 36);
        a.x += d1.x * corr * s1; a.y += d1.y * corr * s1;
        b.x += d2.x * corr * s2; b.y += d2.y * corr * s2;
        const rate = -(a.vx * d1.x + a.vy * d1.y) - (b.vx * d2.x + b.vy * d2.y);
        if (rate > dLdt) {
          let j = rate - dLdt;
          if (j > 140) j *= 1.18; // a little elastic snap = whip feel
          j = Math.min(j, 900);
          a.vx += d1.x * j * s1; a.vy += d1.y * j * s1;
          b.vx += d2.x * j * s2; b.vy += d2.y * j * s2;
          impulse = j;
          if (j > 90) {
            if (j * s1 > 60) markForce(a, 'chain');
            if (j * s2 > 60) markForce(b, 'chain');
          }
          if (j > 120) playChainSnap(j);
          if (j > 200 && state.yankCd <= 0 && canMove && (a.reelHeld || b.reelHeld)) {
            state.yankCd = 0.5;
            const target = a.reelHeld && !b.reelHeld ? b : (b.reelHeld && !a.reelHeld ? a : null);
            if (a.reelHeld) a.yanks += 1;
            if (b.reelHeld) b.yanks += 1;
            playYankThud();
            state.shake = Math.max(state.shake, 6);
            const tx = target ? target.x : (a.x + b.x) / 2;
            const ty = target ? target.y : (a.y + b.y) / 2;
            addCallout(target ? '猛拽!' : '角力!', tx, ty - 46, target ? other(target).color : PAL.hazard, 1.05, 0.8);
            spawnSparks(tx, ty, 8, PAL.hazard, 160, 0.3);
          }
        }
        chain[0].x = a.x; chain[0].y = a.y;
        chain[n].x = b.x; chain[n].y = b.y;
      }
      state.impulse = Math.max(state.impulse * Math.exp(-6 * h), impulse);
    }

    function checkFence(canKill) {
      const victims = [];
      for (const p of [state.p1, state.p2]) {
        if (p.dead) continue;
        let nx = 0;
        let ny = 0;
        if (p.x - PR < FX0) { nx = 1; p.x = FX0 + PR; } else if (p.x + PR > FX1) { nx = -1; p.x = FX1 - PR; }
        if (p.y - PR < FY0) { ny = 1; p.y = FY0 + PR; } else if (p.y + PR > FY1) { ny = -1; p.y = FY1 - PR; }
        if (!nx && !ny) continue;
        const sp = Math.hypot(p.vx, p.vy);
        if (canKill && sp >= KILL_SPEED) {
          victims.push({ p, sp, nx, ny });
          continue;
        }
        const nl = Math.hypot(nx, ny) || 1;
        const ux = nx / nl;
        const uy = ny / nl;
        const vn = p.vx * ux + p.vy * uy;
        if (vn < 0) {
          p.vx -= 1.4 * vn * ux;
          p.vy -= 1.4 * vn * uy;
          if (-vn > 70) {
            p.flash = Math.max(p.flash, 0.25);
            playFenceCrackle(clamp(-vn / 900, 0.05, 0.2));
            const fx = p.x - ux * PR;
            const fy = p.y - uy * PR;
            spawnSparks(fx, fy, 6, PAL.arc, 160, 0.25);
            makeArc(fx - uy * 30, fy + ux * 30, p.x, p.y, 0.1);
            if (-vn > 180 && canPlay('safeCall', 1.2)) {
              addCallout('好险!', p.x, p.y - 44, PAL.arc, 0.85, 0.7);
            }
          }
        }
      }
      return victims;
    }

    function electrocute(victims) {
      state.phase = 'zap';
      state.zapT = 2.1;
      state.zapSimTick = ctx.getSimTick ? ctx.getSimTick() : 0;
      state.hitStop = 0.12;
      state.shake = 18;
      state.longestRound = Math.max(state.longestRound, state.roundTime);
      for (const v of victims) {
        const p = v.p;
        p.dead = true;
        p.zapT = 0;
        p.vx = 0;
        p.vy = 0;
        p.reelHeld = false;
        const fx = p.x - v.nx * PR;
        const fy = p.y - v.ny * PR;
        spawnSparks(fx, fy, 46, PAL.arc, 420, 0.6);
        spawnSparks(fx, fy, 22, PAL.arcCore, 300, 0.5);
        spawnSparks(p.x, p.y, 16, PAL.hazard, 260, 0.5);
        for (let i = 0; i < 6; i++) {
          const along = (Math.random() - 0.5) * 160;
          makeArc(fx + v.ny * along, fy - v.nx * along, p.x, p.y, 0.35, 1.6);
        }
        spawnSmoke(p.x, p.y, 6);
      }
      if (ctx.onTickConfirmed) {
        ctx.onTickConfirmed(state.zapSimTick, () => playZap());
      } else {
        playZap();
      }
      if (victims.length >= 2) {
        state.roundWinner = 0;
        showBanner('同归于尽!', '双双触电 · 本回合不计分', PAL.arc, 2.0);
        addCallout('双杀电网!', AW / 2, AH / 2 - 60, PAL.arc, 1.3, 1.5);
        return;
      }
      const victim = victims[0].p;
      const killer = other(victim);
      killer.score += 1;
      killer.kills += 1;
      state.roundWinner = killer.id;
      const recent = state.time - victim.lastForceT < 1.3 ? victim.lastForce : '';
      const how = recent === 'chain' ? '甩飞电击!' : recent === 'saw' ? '旋锯送电!' : recent === 'bump' ? '撞进电网!' : '触电出局!';
      const spd = Math.round(victims[0].sp);
      addCallout(how, victim.x, victim.y - 56, PAL.arcCore, 1.4, 1.6);
      addCallout(`${spd} 速`, victim.x, victim.y + 52, PAL.hazard, 0.9, 1.4);
      showBanner(`${killer.id === 1 ? 'P1 赤钢' : 'P2 黄蜂'} 得分!`, `${how.replace('!', '')} · 撞网时速 ${spd}`, killer.color, 2.1);
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    function physicsStep(h) {
      const canMove = state.phase === 'fight';
      state.time += h;
      state.yankCd = Math.max(0, state.yankCd - h);
      // reel in (shared chain length)
      let reelers = 0;
      for (const p of [state.p1, state.p2]) {
        if (canMove && p.reelHeld && !p.dead) {
          reelers += 1;
          p.reelT += h;
        }
      }
      let dLdt = 0;
      if (reelers > 0 && state.L > L_MIN) {
        const before = state.L;
        state.L = Math.max(L_MIN, state.L - REEL_RATE * reelers * h);
        dLdt = (state.L - before) / h;
        const each = (before - state.L) / reelers;
        for (const p of [state.p1, state.p2]) {
          if (canMove && p.reelHeld && !p.dead) {
            p.reeled += each;
            p.gear += each * 0.08;
          }
        }
        playRatchet();
      }
      stepSaw(h);
      stepPlayers(h, canMove);
      collidePlayers(state.p1, state.p2);
      for (const p of [state.p1, state.p2]) {
        collidePlayerPillars(p);
        if (!p.dead && canMove) collidePlayerSaw(p);
      }
      stepChain(h, dLdt, canMove);
      for (const p of [state.p1, state.p2]) collidePlayerPillars(p);
      const victims = checkFence(canMove);
      if (victims.length) electrocute(victims);
    }

    // ---------- Per-frame (non-fixed) updates ----------
    function updateWraps(dt) {
      if (state.phase !== 'fight') return;
      const taut = state.pathLen > state.L * 0.95;
      for (let k = 0; k < PILLARS.length; k++) {
        state.wrapCd[k] = Math.max(0, state.wrapCd[k] - dt);
        const wrapped = taut && state.pillarContacts[k] >= 3;
        if (wrapped && !state.wrapState[k] && state.wrapCd[k] <= 0) {
          state.wrapCd[k] = 1.4;
          const pl = PILLARS[k];
          const credit = state.p1.speed >= state.p2.speed ? state.p1 : state.p2;
          credit.wraps += 1;
          addCallout('缠柱!', pl.x, pl.y - 52, PAL.hazard, 1.0, 0.85);
          playClank(380);
          spawnSparks(pl.x, pl.y, 10, PAL.hazard, 180, 0.3);
        }
        state.wrapState[k] = wrapped;
      }
    }

    function updateDanger(dt) {
      const target = [0, 0, 0, 0];
      for (const p of [state.p1, state.p2]) {
        if (p.dead) continue;
        const sf = clamp(p.speed / KILL_SPEED, 0, 1.3);
        const prox = (d) => clamp(1 - d / 170, 0, 1);
        target[0] = Math.max(target[0], sf * prox(p.x - FX0 - PR));
        target[1] = Math.max(target[1], sf * prox(FX1 - p.x - PR));
        target[2] = Math.max(target[2], sf * prox(p.y - FY0 - PR));
        target[3] = Math.max(target[3], sf * prox(FY1 - p.y - PR));
      }
      for (let i = 0; i < 4; i++) {
        state.danger[i] = lerp(state.danger[i], target[i], 1 - Math.exp(-10 * dt));
        if (state.danger[i] > 0.75 && Math.random() < dt * 6) playFenceCrackle(0.05);
      }
    }

    function update(rawDt) {
      const dt = Math.min(0.05, Math.max(0, rawDt || 0));
      realTime += dt;
      if (introCard.t > 0) introCard.t -= dt;
      state.shake = Math.max(0, state.shake - dt * 42);

      // particles & callouts always animate (even during hit-stop, slowed)
      const pdt = state.hitStop > 0 ? dt * 0.15 : dt;
      for (const p of particles) {
        p.t -= pdt;
        p.x += p.vx * pdt;
        p.y += p.vy * pdt;
        if (p.kind === 'spark') {
          p.vx *= Math.exp(-3 * pdt);
          p.vy *= Math.exp(-3 * pdt);
        } else {
          p.r += pdt * 12;
        }
      }
      particles = particles.filter((p) => p.t > 0);
      for (const a of arcs) a.t -= dt;
      arcs = arcs.filter((a) => a.t > 0);
      for (const co of callouts) co.t -= dt;
      callouts = callouts.filter((co) => co.t > 0);
      if (state.banner) {
        state.banner.t -= dt;
        if (state.banner.t <= 0) state.banner = null;
      }

      if (state.phase === 'matchover') {
        // idle chain still settles for visual life
        stepChain(dt, 0, false);
        return;
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      if (state.phase === 'ready') {
        state.readyT -= dt;
        if (state.readyT <= 0) {
          state.phase = 'fight';
          addCallout('开甩!', AW / 2, AH / 2 - 90, PAL.hazard, 1.5, 0.9);
          playFightHorn();
        }
      }
      if (state.phase === 'fight') state.roundTime += dt;

      accumulator += dt;
      let steps = 0;
      while (accumulator >= STEP && steps < 8) {
        physicsStep(STEP);
        accumulator -= STEP;
        steps += 1;
        if (state.phase === 'zap' && state.hitStop > 0) { accumulator = 0; break; }
      }
      if (steps >= 8) accumulator = 0;

      for (const p of [state.p1, state.p2]) {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.vx) || !Number.isFinite(p.vy)) {
          // safety net - never let NaN poison the arena
          const i = p.id - 1;
          p.x = START_POS[i].x; p.y = START_POS[i].y; p.vx = 0; p.vy = 0;
          resetChain();
        }
        p.speed = Math.hypot(p.vx, p.vy);
        if (!p.dead && state.phase === 'fight') p.topSpeed = Math.max(p.topSpeed, p.speed);
        p.flash = Math.max(0, p.flash - dt * 2.5);
        if (p.speed > 25 && !p.dead) {
          const target = Math.atan2(p.vy, p.vx);
          const want = p.inX || p.inY ? Math.atan2(p.inY, p.inX) : target;
          let da = want - p.face;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          p.face += da * Math.min(1, dt * 12);
        }
        if (p.speed > 140 && !p.dead) {
          p.trail.push({ x: p.x, y: p.y, s: p.speed });
          if (p.trail.length > 12) p.trail.shift();
        } else if (p.trail.length) {
          p.trail.shift();
        }
        if (p.dead) {
          p.zapT += dt;
          if (Math.random() < dt * 5) spawnSmoke(p.x, p.y, 1);
          if (p.zapT < 0.9 && Math.random() < dt * 30) {
            const a = Math.random() * Math.PI * 2;
            makeArc(p.x, p.y, p.x + Math.cos(a) * 48, p.y + Math.sin(a) * 48, 0.07);
          }
        }
      }

      let tgt = clamp((state.pathLen / Math.max(1, state.L) - 0.9) / 0.1, 0, 1) * 0.65 + clamp(state.impulse / 260, 0, 1) * 0.6;
      tgt = clamp(tgt, 0, 1);
      state.tension = lerp(state.tension, tgt, 1 - Math.exp(-12 * dt));
      updateWraps(dt);
      updateDanger(dt);

      if (state.phase === 'zap') {
        state.zapT -= dt;
        if (state.zapT <= 0) {
          const T = getTargetScore();
          if (state.p1.score >= T || state.p2.score >= T) {
            state.phase = 'matchover';
            state.winner = state.p1.score >= T ? 1 : 2;
            ctx.reportState('won');
            playWin();
          } else {
            resetRound();
          }
        }
      }
    }

    // ---------- Rendering ----------
    function roundRect(g, x, y, w, h, r) {
      const rr = Math.max(0, Math.min(r, w / 2, h / 2));
      g.beginPath();
      g.moveTo(x + rr, y);
      g.lineTo(x + w - rr, y);
      g.quadraticCurveTo(x + w, y, x + w, y + rr);
      g.lineTo(x + w, y + h - rr);
      g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      g.lineTo(x + rr, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - rr);
      g.lineTo(x, y + rr);
      g.quadraticCurveTo(x, y, x + rr, y);
      g.closePath();
    }

    function drawSawPit() {
      const s = state.saw;
      const t = realTime;
      // hatch
      c.fillStyle = '#15120f';
      c.beginPath();
      c.arc(SAW_X, SAW_Y, 40, 0, Math.PI * 2);
      c.fill();
      c.save();
      c.beginPath();
      c.arc(SAW_X, SAW_Y, 40, 0, Math.PI * 2);
      c.arc(SAW_X, SAW_Y, 30, 0, Math.PI * 2, true);
      c.clip();
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? PAL.hazard : '#16130f';
        c.beginPath();
        c.moveTo(SAW_X, SAW_Y);
        c.arc(SAW_X, SAW_Y, 42, (i / 16) * Math.PI * 2 + t * 0.2, ((i + 1) / 16) * Math.PI * 2 + t * 0.2);
        c.closePath();
        c.fill();
      }
      c.restore();
      c.fillStyle = '#3a342e';
      c.beginPath();
      c.arc(SAW_X, SAW_Y, 29, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#0d0b09';
      c.lineWidth = 3;
      c.beginPath();
      const slotA = s.mode === 'idle' ? Math.PI / 2 : s.ang;
      c.moveTo(SAW_X - Math.cos(slotA) * 24, SAW_Y - Math.sin(slotA) * 24);
      c.lineTo(SAW_X + Math.cos(slotA) * 24, SAW_Y + Math.sin(slotA) * 24);
      c.stroke();

      // warning beacons
      const warn = s.mode === 'warn';
      const live = s.mode === 'active' || s.mode === 'retract';
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        const bx = SAW_X + Math.cos(a) * 56;
        const by = SAW_Y + Math.sin(a) * 56;
        let on = 0.15;
        if (warn) on = Math.floor(t * 7 + i) % 2 ? 1 : 0.2;
        if (live) on = 0.5 + 0.5 * Math.sin(t * 14 + i * 1.6);
        c.fillStyle = '#16130f';
        c.beginPath();
        c.arc(bx, by, 8, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = `rgba(239, 68, 68, ${on})`;
        c.beginPath();
        c.arc(bx, by, 6, 0, Math.PI * 2);
        c.fill();
        if (on > 0.6) {
          c.fillStyle = `rgba(239, 68, 68, ${on * 0.22})`;
          c.beginPath();
          c.arc(bx, by, 18, 0, Math.PI * 2);
          c.fill();
        }
      }
      if (warn) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 18);
        c.fillStyle = `rgba(239, 68, 68, ${0.06 + pulse * 0.08})`;
        c.beginPath();
        c.arc(SAW_X, SAW_Y, SAW_HALF + SAW_THICK, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = `rgba(239, 68, 68, ${0.5 + pulse * 0.4})`;
        c.lineWidth = 3;
        c.setLineDash([14, 10]);
        c.lineDashOffset = -t * 60 * s.dir;
        c.beginPath();
        c.arc(SAW_X, SAW_Y, SAW_HALF + SAW_THICK, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
        // rotation arrows
        c.fillStyle = `rgba(250, 204, 21, ${0.6 + pulse * 0.4})`;
        for (let i = 0; i < 2; i++) {
          const a = t * 2 * s.dir + i * Math.PI;
          const ax = SAW_X + Math.cos(a) * (SAW_HALF - 20);
          const ay = SAW_Y + Math.sin(a) * (SAW_HALF - 20);
          c.save();
          c.translate(ax, ay);
          c.rotate(a + (s.dir > 0 ? Math.PI / 2 : -Math.PI / 2));
          c.beginPath();
          c.moveTo(12, 0);
          c.lineTo(-8, -9);
          c.lineTo(-8, 9);
          c.closePath();
          c.fill();
          c.restore();
        }
      }
    }

    function drawSawBar() {
      const s = state.saw;
      if (s.ext <= 0.02) return;
      const half = SAW_HALF * s.ext;
      c.save();
      c.translate(SAW_X, SAW_Y);
      // motion blur sweep
      if (Math.abs(s.omega) > 0.5) {
        c.fillStyle = 'rgba(250, 204, 21, 0.07)';
        for (const sign of [1, -1]) {
          c.beginPath();
          c.moveTo(0, 0);
          const base = s.ang + (sign < 0 ? Math.PI : 0);
          c.arc(0, 0, half + 18, base - s.omega * 0.12, base, s.omega < 0);
          c.closePath();
          c.fill();
        }
      }
      c.rotate(s.ang);
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(-half + 6, -SAW_THICK + 7, half * 2, SAW_THICK * 2);
      // teeth
      c.fillStyle = '#cbd5e1';
      for (let x = -half; x < half; x += 10) {
        for (const sgn of [-1, 1]) {
          c.beginPath();
          c.moveTo(x, sgn * SAW_THICK);
          c.lineTo(x + 5, sgn * (SAW_THICK + 6));
          c.lineTo(x + 10, sgn * SAW_THICK);
          c.closePath();
          c.fill();
        }
      }
      const gr = c.createLinearGradient(0, -SAW_THICK, 0, SAW_THICK);
      gr.addColorStop(0, '#9ca3af');
      gr.addColorStop(0.5, '#e5e7eb');
      gr.addColorStop(1, '#4b5563');
      c.fillStyle = gr;
      c.fillRect(-half, -SAW_THICK, half * 2, SAW_THICK * 2);
      // hazard paint on bar
      c.save();
      c.beginPath();
      c.rect(-half * 0.55, -SAW_THICK + 2, half * 1.1, SAW_THICK * 2 - 4);
      c.clip();
      for (let x = -half; x < half; x += 14) {
        c.fillStyle = PAL.hazard;
        c.beginPath();
        c.moveTo(x, -SAW_THICK);
        c.lineTo(x + 7, -SAW_THICK);
        c.lineTo(x + 7 + SAW_THICK * 2, SAW_THICK);
        c.lineTo(x + SAW_THICK * 2, SAW_THICK);
        c.closePath();
        c.fill();
      }
      c.restore();
      // spinning end discs
      for (const ex of [-half, half]) {
        c.save();
        c.translate(ex, 0);
        c.rotate(realTime * 30);
        c.fillStyle = '#d1d5db';
        c.beginPath();
        for (let i = 0; i < 12; i++) {
          const a0 = (i / 12) * Math.PI * 2;
          const a1 = ((i + 0.5) / 12) * Math.PI * 2;
          c.lineTo(Math.cos(a0) * 20, Math.sin(a0) * 20);
          c.lineTo(Math.cos(a1) * 14, Math.sin(a1) * 14);
        }
        c.closePath();
        c.fill();
        c.fillStyle = '#374151';
        c.beginPath();
        c.arc(0, 0, 6, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      c.fillStyle = '#1f2937';
      c.beginPath();
      c.arc(0, 0, 14, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.red;
      c.beginPath();
      c.arc(0, 0, 6, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawPillar(pl, k) {
      const wrapped = state.wrapState[k];
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.arc(pl.x + 7, pl.y + 8, PILLAR_R, 0, Math.PI * 2);
      c.fill();
      const gr = c.createRadialGradient(pl.x - 10, pl.y - 10, 4, pl.x, pl.y, PILLAR_R);
      gr.addColorStop(0, '#a8a29e');
      gr.addColorStop(0.55, '#57534e');
      gr.addColorStop(1, '#292524');
      c.fillStyle = gr;
      c.beginPath();
      c.arc(pl.x, pl.y, PILLAR_R, 0, Math.PI * 2);
      c.fill();
      // hazard ring cap
      c.save();
      c.beginPath();
      c.arc(pl.x, pl.y, PILLAR_R - 4, 0, Math.PI * 2);
      c.arc(pl.x, pl.y, PILLAR_R - 11, 0, Math.PI * 2, true);
      c.clip();
      for (let i = 0; i < 12; i++) {
        c.fillStyle = i % 2 ? PAL.hazard : '#16130f';
        c.beginPath();
        c.moveTo(pl.x, pl.y);
        c.arc(pl.x, pl.y, PILLAR_R, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2);
        c.closePath();
        c.fill();
      }
      c.restore();
      c.fillStyle = '#44403c';
      c.beginPath();
      c.arc(pl.x, pl.y, PILLAR_R - 12, 0, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        c.fillStyle = '#a8a29e';
        c.beginPath();
        c.arc(pl.x + Math.cos(a) * (PILLAR_R - 15), pl.y + Math.sin(a) * (PILLAR_R - 15), 1.8, 0, Math.PI * 2);
        c.fill();
      }
      if (wrapped) {
        c.strokeStyle = `rgba(251, 146, 60, ${0.5 + 0.4 * Math.sin(realTime * 16)})`;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(pl.x, pl.y, PILLAR_R + 9, 0, Math.PI * 2);
        c.stroke();
      }
    }

    function drawChain() {
      const n = chain.length - 1;
      const rest = state.L / N_SEG;
      const T = state.tension;
      // hot underglow
      if (T > 0.35) {
        c.strokeStyle = `rgba(251, 146, 60, ${(T - 0.35) * 0.45})`;
        c.lineWidth = 16;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(chain[0].x, chain[0].y);
        for (let i = 1; i <= n; i++) c.lineTo(chain[i].x, chain[i].y);
        c.stroke();
      }
      // shadow
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      c.lineWidth = 8;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(chain[0].x + 4, chain[0].y + 5);
      for (let i = 1; i <= n; i++) c.lineTo(chain[i].x + 4, chain[i].y + 5);
      c.stroke();
      // links
      for (let i = 0; i < n; i++) {
        const a = chain[i];
        const b = chain[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.5) continue;
        const stretch = clamp((d / Math.max(1, rest) - 0.8) / 0.2, 0, 1);
        const heat = clamp(T * 0.75 + stretch * T * 0.5, 0, 1);
        const col = PAL.chainCold.map((v, j) => Math.round(lerp(v, PAL.chainHot[j], heat)));
        const ang = Math.atan2(dy, dx);
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const len = Math.max(d + 5, 8);
        c.save();
        c.translate(mx, my);
        c.rotate(ang);
        if (i % 2 === 0) {
          // flat link (ring seen from above)
          roundRect(c, -len / 2, -5, len, 10, 5);
          c.fillStyle = `rgb(${col[0] * 0.55 | 0}, ${col[1] * 0.55 | 0}, ${col[2] * 0.55 | 0})`;
          c.fill();
          c.lineWidth = 2.6;
          c.strokeStyle = `rgb(${col[0]}, ${col[1]}, ${col[2]})`;
          c.stroke();
          c.fillStyle = 'rgba(15, 13, 11, 0.85)';
          roundRect(c, -len / 2 + 4, -1.6, Math.max(1, len - 8), 3.2, 1.6);
          c.fill();
        } else {
          // edge-on link
          roundRect(c, -len / 2, -2.4, len, 4.8, 2.4);
          c.fillStyle = `rgb(${col[0]}, ${col[1]}, ${col[2]})`;
          c.fill();
          c.fillStyle = 'rgba(255,255,255,0.35)';
          c.fillRect(-len / 2 + 2, -1.6, Math.max(1, len - 4), 1.1);
        }
        c.restore();
      }
    }

    function drawPlayer(p) {
      const t = realTime;
      const kPre = p.id === 1 ? 'p1' : 'p2';
      const px = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', p.x, 6.4, 210) : p.x;
      const py = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', p.y, 6.4, 210) : p.y;
      // speed streaks
      if (p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          const a = p.trail[i - 1];
          const b = p.trail[i];
          const al = (i / p.trail.length) * clamp((b.s - 140) / 200, 0, 1);
          c.strokeStyle = b.s >= KILL_SPEED ? `rgba(224, 242, 254, ${al * 0.8})` : `rgba(${p.id === 1 ? '239, 68, 68' : '250, 204, 21'}, ${al * 0.55})`;
          c.lineWidth = PR * 1.4 * (i / p.trail.length);
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.lineTo(b.x, b.y);
          c.stroke();
        }
      }
      // shadow
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.ellipse(px + 6, py + 8, PR * 1.15, PR * 0.95, 0, 0, Math.PI * 2);
      c.fill();

      // lethal-speed aura
      if (!p.dead && p.speed > KILL_SPEED * 0.8) {
        const lethal = p.speed >= KILL_SPEED;
        c.strokeStyle = lethal ? `rgba(125, 211, 252, ${0.65 + 0.35 * Math.sin(t * 30)})` : 'rgba(125, 211, 252, 0.3)';
        c.lineWidth = lethal ? 4 : 2;
        c.setLineDash(lethal ? [] : [6, 6]);
        c.beginPath();
        c.arc(px, py, PR + 10, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      }

      if (p.dead && p.zapT < 1.0) {
        const flick = Math.floor(p.zapT * 16) % 2 === 0;
        const vr = ((Math.sin(p.zapT * 437.3 + p.id * 17) * 43758.5453) % 1 + 1) % 1;
        c.fillStyle = `rgba(125, 211, 252, ${0.35 + vr * 0.3})`;
        c.beginPath();
        c.arc(px, py, PR + 18 + vr * 6, 0, Math.PI * 2);
        c.fill();
        if (flick) {
          drawSkeleton(p);
          return;
        }
      }

      c.save();
      c.translate(px, py);
      c.rotate(p.face);
      const charred = p.dead && p.zapT >= 1.0;
      const body = charred ? '#1c1917' : p.color;
      const deep = charred ? '#0c0a09' : p.deep;
      // reel winch gear
      if (p.reelHeld && !p.dead) {
        c.save();
        c.rotate(-p.face + p.gear);
        c.fillStyle = 'rgba(250, 204, 21, 0.85)';
        for (let i = 0; i < 10; i++) {
          c.rotate(Math.PI / 5);
          c.fillRect(PR + 3, -3, 7, 6);
        }
        c.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(0, 0, PR + 4, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      // shoulders / pauldrons
      roundRect(c, -PR * 0.62, -PR * 1.02, PR * 1.24, PR * 2.04, PR * 0.55);
      c.fillStyle = '#3f3a35';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = '#0f0d0b';
      c.stroke();
      for (const sgn of [-1, 1]) {
        c.fillStyle = body;
        c.beginPath();
        c.ellipse(-2, sgn * PR * 0.68, PR * 0.5, PR * 0.4, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = deep;
        c.lineWidth = 2;
        c.stroke();
        // rivet
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.beginPath();
        c.arc(-4, sgn * PR * 0.68, 2, 0, Math.PI * 2);
        c.fill();
        // fists forward
        c.fillStyle = '#57534e';
        c.beginPath();
        c.arc(PR * 0.62, sgn * PR * 0.62, PR * 0.28, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#0f0d0b';
        c.lineWidth = 1.5;
        c.stroke();
      }
      // chain anchor ring at the back
      c.strokeStyle = '#a8a29e';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(-PR * 0.55, 0, 5, 0, Math.PI * 2);
      c.stroke();
      // helmet
      const hg = c.createRadialGradient(-4, -5, 2, 0, 0, PR * 0.62);
      hg.addColorStop(0, charred ? '#292524' : '#ffffff');
      hg.addColorStop(0.25, body);
      hg.addColorStop(1, deep);
      c.fillStyle = hg;
      c.beginPath();
      c.arc(0, 0, PR * 0.6, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#0f0d0b';
      c.lineWidth = 2;
      c.stroke();
      // visor slit with hazard glow
      c.fillStyle = '#0f0d0b';
      roundRect(c, PR * 0.18, -PR * 0.34, PR * 0.32, PR * 0.68, 3);
      c.fill();
      c.fillStyle = charred ? '#44403c' : (p.id === 1 ? PAL.hazard : PAL.red);
      c.fillRect(PR * 0.27, -PR * 0.26, PR * 0.12, PR * 0.52);
      // helmet crest stripe
      c.fillStyle = 'rgba(15,13,11,0.6)';
      c.fillRect(-PR * 0.55, -2, PR * 0.6, 4);
      c.restore();

      if (p.flash > 0 && !p.dead) {
        c.fillStyle = `rgba(224, 242, 254, ${p.flash * 0.8})`;
        c.beginPath();
        c.arc(px, py, PR + 2, 0, Math.PI * 2);
        c.fill();
      }
      // player tag
      if (!p.dead) {
        c.font = `900 15px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = 'rgba(0,0,0,0.75)';
        c.strokeText(p.id === 1 ? 'P1' : 'P2', px, py - PR - 14);
        c.fillStyle = p.color;
        c.fillText(p.id === 1 ? 'P1' : 'P2', px, py - PR - 14);
      }
    }

    function drawSkeleton(p) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.face);
      c.fillStyle = 'rgba(14, 116, 144, 0.85)';
      c.beginPath();
      c.arc(0, 0, PR + 2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#f0f9ff';
      c.fillStyle = '#f0f9ff';
      c.lineWidth = 3;
      c.lineCap = 'round';
      // spine
      c.beginPath();
      c.moveTo(-PR * 0.9, 0);
      c.lineTo(PR * 0.1, 0);
      c.stroke();
      // ribs
      c.lineWidth = 2.2;
      for (let i = 0; i < 4; i++) {
        const x = -PR * 0.65 + i * 7;
        c.beginPath();
        c.moveTo(x, 0);
        c.quadraticCurveTo(x + 3, -PR * 0.7, x - 2, -PR * 0.85);
        c.moveTo(x, 0);
        c.quadraticCurveTo(x + 3, PR * 0.7, x - 2, PR * 0.85);
        c.stroke();
      }
      // arm bones
      c.lineWidth = 2.6;
      for (const sgn of [-1, 1]) {
        c.beginPath();
        c.moveTo(-2, sgn * PR * 0.8);
        c.lineTo(PR * 0.65, sgn * PR * 0.65);
        c.stroke();
        c.beginPath();
        c.arc(PR * 0.68, sgn * PR * 0.65, 3.2, 0, Math.PI * 2);
        c.fill();
      }
      // skull
      c.beginPath();
      c.arc(PR * 0.25, 0, PR * 0.42, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#0c4a6e';
      c.beginPath();
      c.arc(PR * 0.38, -5, 3.2, 0, Math.PI * 2);
      c.arc(PR * 0.38, 5, 3.2, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawFence() {
      const t = realTime;
      const D = state.danger;
      const sides = [
        { x0: FX0, y0: FY0, x1: FX0, y1: FY1, d: D[0] },
        { x0: FX1, y0: FY0, x1: FX1, y1: FY1, d: D[1] },
        { x0: FX0, y0: FY0, x1: FX1, y1: FY0, d: D[2] },
        { x0: FX0, y0: FY1, x1: FX1, y1: FY1, d: D[3] },
      ];
      for (const s of sides) {
        const base = 0.35 + 0.1 * Math.sin(t * 9 + s.x0 * 0.01 + s.y0 * 0.02);
        const glow = clamp(base + s.d * 0.9, 0, 1.3);
        // glow band
        c.strokeStyle = `rgba(125, 211, 252, ${0.08 + glow * 0.22})`;
        c.lineWidth = 10 + s.d * 18;
        c.beginPath();
        c.moveTo(s.x0, s.y0);
        c.lineTo(s.x1, s.y1);
        c.stroke();
        // wires
        c.strokeStyle = `rgba(186, 230, 253, ${0.45 + glow * 0.4})`;
        c.lineWidth = 1.6;
        const horiz = s.y0 === s.y1;
        for (const off of [-3, 3]) {
          c.beginPath();
          c.moveTo(s.x0 + (horiz ? 0 : off), s.y0 + (horiz ? off : 0));
          c.lineTo(s.x1 + (horiz ? 0 : off), s.y1 + (horiz ? off : 0));
          c.stroke();
        }
        // ambient arcs (pure deterministic visual hash — zero gameplay RNG touched!)
        const len = horiz ? s.x1 - s.x0 : s.y1 - s.y0;
        const vr = (k) => (((Math.sin((t * 60 + k * 31.7 + s.x0 * 0.13 + s.y0 * 0.19) * 12.9898) * 43758.5453) % 1) + 1) % 1;
        const count = vr(1) < 0.25 + s.d ? 1 + Math.floor(s.d * 3) : 0;
        for (let i = 0; i < count; i++) {
          const u = vr(10 + i * 3) * len;
          const w = 30 + vr(11 + i * 3) * 60;
          const ax = horiz ? s.x0 + u : s.x0;
          const ay = horiz ? s.y0 : s.y0 + u;
          const bx = horiz ? Math.min(s.x1, ax + w) : s.x0;
          const by = horiz ? s.y0 : Math.min(s.y1, ay + w);
          drawArcPath(jag(ax, ay, bx, by, 6 + s.d * 10), 0.6 + s.d * 0.4, 1);
        }
      }
      // posts
      const postEvery = 94;
      const drawPost = (x, y) => {
        c.fillStyle = '#16130f';
        c.fillRect(x - 6, y - 6, 12, 12);
        c.fillStyle = PAL.hazard;
        c.fillRect(x - 4, y - 4, 8, 8);
        c.fillStyle = '#7dd3fc';
        c.beginPath();
        c.arc(x, y, 2, 0, Math.PI * 2);
        c.fill();
      };
      for (let x = FX0; x <= FX1 + 1; x += (FX1 - FX0) / Math.round((FX1 - FX0) / postEvery)) {
        drawPost(x, FY0);
        drawPost(x, FY1);
      }
      for (let y = FY0; y <= FY1 + 1; y += (FY1 - FY0) / Math.round((FY1 - FY0) / postEvery)) {
        drawPost(FX0, y);
        drawPost(FX1, y);
      }
    }

    function jag(x0, y0, x1, y1, amp) {
      const pts = [];
      const segs = 6;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      for (let i = 0; i <= segs; i++) {
        const tt = i / segs;
        const r = (((Math.sin((realTime * 73 + i * 19.3 + x0 * 0.07 + y0 * 0.11) * 12.9898) * 43758.5453) % 1) + 1) % 1;
        const off = i === 0 || i === segs ? 0 : (r - 0.5) * amp * 2;
        pts.push({ x: x0 + dx * tt + nx * off, y: y0 + dy * tt + ny * off });
      }
      return pts;
    }

    function drawArcPath(pts, alpha, width) {
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.45})`;
      c.lineWidth = 5 * width;
      c.beginPath();
      pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
      c.stroke();
      c.strokeStyle = `rgba(240, 249, 255, ${alpha})`;
      c.lineWidth = 1.5 * width;
      c.stroke();
    }

    function drawParticles() {
      for (const p of particles) {
        const al = clamp(p.t / p.max, 0, 1);
        if (p.kind === 'smoke') {
          c.fillStyle = `rgba(68, 64, 60, ${al * 0.35})`;
          c.beginPath();
          c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.lineCap = 'round';
      for (const p of particles) {
        if (p.kind !== 'spark') continue;
        const al = clamp(p.t / p.max, 0, 1);
        c.globalAlpha = al;
        c.strokeStyle = p.color;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * p.len, p.y - p.vy * p.len);
        c.stroke();
      }
      c.globalAlpha = 1;
      for (const a of arcs) drawArcPath(a.pts, clamp(a.t / a.max, 0, 1), a.width);
    }

    function drawCallouts() {
      for (const co of callouts) {
        const age = co.max - co.t;
        const pop = age < 0.12 ? 0.6 + (age / 0.12) * 0.55 : age < 0.22 ? 1.15 - ((age - 0.12) / 0.1) * 0.15 : 1;
        const al = clamp(co.t / 0.3, 0, 1);
        const size = clamp(30 * VM.scale + 8, 16, 40) * co.size * pop;
        const x = clamp(sx(co.x), 70, W - 70);
        const y = clamp(sy(co.y) - age * 26, VM.top + 20, H - VM.bot - 16);
        c.save();
        c.globalAlpha = al;
        c.font = `900 ${size.toFixed(1)}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.lineWidth = Math.max(4, size * 0.2);
        c.strokeStyle = 'rgba(10, 8, 6, 0.9)';
        c.strokeText(co.text, x, y);
        c.fillStyle = co.color;
        c.fillText(co.text, x, y);
        c.restore();
      }
    }

    function drawBanner() {
      const b = state.banner;
      if (!b) return;
      const age = b.max - b.t;
      const al = clamp(Math.min(age / 0.15, b.t / 0.3), 0, 1);
      const cy = sy(AH * 0.5);
      const size = clamp(46 * VM.scale + 10, 24, 56);
      c.save();
      c.globalAlpha = al;
      const bh = size * 1.9;
      c.fillStyle = 'rgba(10, 8, 6, 0.62)';
      c.fillRect(0, cy - bh / 2, W, bh);
      c.fillStyle = PAL.hazard;
      c.fillRect(0, cy - bh / 2, W, 3);
      c.fillRect(0, cy + bh / 2 - 3, W, 3);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `900 ${size.toFixed(0)}px ${FONT}`;
      c.lineWidth = 6;
      c.strokeStyle = 'rgba(0,0,0,0.85)';
      const slide = (1 - clamp(age / 0.2, 0, 1)) * 60;
      c.strokeText(b.text, W / 2 + slide, cy - size * 0.18);
      c.fillStyle = b.color;
      c.fillText(b.text, W / 2 + slide, cy - size * 0.18);
      if (b.sub) {
        c.font = `700 ${Math.max(12, size * 0.32).toFixed(0)}px ${FONT}`;
        c.fillStyle = '#e7e5e4';
        c.fillText(b.sub, W / 2 - slide, cy + size * 0.55);
      }
      c.restore();
    }

    function drawSpeedMeter(x, y, w, p, alignRight) {
      const h = 7;
      roundRect(c, x, y, w, h, 3.5);
      c.fillStyle = 'rgba(0,0,0,0.6)';
      c.fill();
      const maxS = KILL_SPEED * 1.6;
      const f = clamp(p.speed / maxS, 0, 1);
      const lethal = p.speed >= KILL_SPEED;
      c.fillStyle = lethal ? PAL.arcCore : p.color;
      const fw = w * f;
      if (fw > 1) {
        roundRect(c, alignRight ? x + w - fw : x, y, fw, h, 3.5);
        c.fill();
      }
      const kx = alignRight ? x + w - w * (KILL_SPEED / maxS) : x + w * (KILL_SPEED / maxS);
      c.fillStyle = PAL.arc;
      c.fillRect(kx - 1.5, y - 3, 3, h + 6);
    }

    function drawTopHud() {
      const cx = W / 2;
      const T = getTargetScore();
      // score plate
      const pw = 132;
      roundRect(c, cx - pw / 2, 6, pw, 44, 8);
      c.fillStyle = 'rgba(20, 17, 14, 0.92)';
      c.fill();
      c.strokeStyle = PAL.hazard;
      c.lineWidth = 2;
      c.stroke();
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.font = `900 26px ${FONT}`;
      c.fillStyle = PAL.red;
      c.fillText(String(state.p1.score), cx - 34, 25);
      c.fillStyle = PAL.yellow;
      c.fillText(String(state.p2.score), cx + 34, 25);
      c.fillStyle = '#a8a29e';
      c.font = `900 20px ${FONT}`;
      c.fillText(':', cx, 24);
      c.font = `700 10px ${FONT}`;
      c.fillStyle = '#d6d3d1';
      c.fillText(`先得${T}分 · 第${state.round}回合 · 链长${Math.round(state.L)}`, cx, 59);

      const panelW = clamp(W / 2 - pw / 2 - 12 - 196, 70, 184);
      const leftX = cx - pw / 2 - 10 - panelW;
      const rightX = cx + pw / 2 + 10;
      const panels = [[state.p1, leftX, true], [state.p2, rightX, false]];
      for (const [p, x, isLeft] of panels) {
        roundRect(c, x, 8, panelW, 38, 7);
        c.fillStyle = 'rgba(20, 17, 14, 0.82)';
        c.fill();
        c.fillStyle = p.color;
        c.fillRect(isLeft ? x + panelW - 4 : x, 8, 4, 38);
        c.font = `900 ${panelW < 110 ? 11 : 13}px ${FONT}`;
        c.textAlign = isLeft ? 'right' : 'left';
        c.fillStyle = p.color;
        const nx = isLeft ? x + panelW - 10 : x + 10;
        c.fillText(panelW < 110 ? (p.id === 1 ? 'P1' : 'P2') : p.name, nx, 19);
        if (p.reelHeld && state.phase === 'fight') {
          c.fillStyle = PAL.hazard;
          c.font = `900 10px ${FONT}`;
          c.textAlign = isLeft ? 'left' : 'right';
          c.fillText('收链中', isLeft ? x + 8 : x + panelW - 8, 19);
        }
        drawSpeedMeter(x + 8, 33, panelW - 16, p, isLeft);
      }
      // chain length gauge under score plate
      const gw = 108;
      const gx = cx - gw / 2;
      const gy = 41;
      {
        roundRect(c, gx, gy, gw, 4, 2);
        c.fillStyle = 'rgba(0,0,0,0.6)';
        c.fill();
        const f = (state.L - L_MIN) / (L_MAX - L_MIN);
        c.fillStyle = `rgb(${PAL.chainCold.map((v, j) => Math.round(lerp(v, PAL.chainHot[j], state.tension))).join(',')})`;
        roundRect(c, gx, gy, Math.max(4, gw * f), 4, 2);
        c.fill();
      }
    }

    function drawBottomStrip() {
      const y = H - VM.bot;
      c.fillStyle = 'rgba(14, 12, 10, 0.92)';
      c.fillRect(0, y, W, VM.bot);
      // hazard edge
      c.save();
      c.beginPath();
      c.rect(0, y, W, 3);
      c.clip();
      for (let x = -10; x < W + 10; x += 16) {
        c.fillStyle = PAL.hazard;
        c.fillRect(x, y, 8, 3);
      }
      c.restore();
      const text = 'P1: WASD移动 · F收放锁链 ｜ P2: IJKL移动 · O收放锁链 ｜ 按住收链猛拽 · 轻点放长 · 高速撞电网=触电';
      let fs = 12;
      c.font = `700 ${fs}px ${FONT}`;
      const tw = c.measureText(text).width;
      if (tw > W - 20) {
        fs = Math.max(8, Math.floor((fs * (W - 20)) / tw));
        c.font = `700 ${fs}px ${FONT}`;
      }
      c.fillStyle = '#e7e5e4';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, W / 2, y + VM.bot / 2 + 1);
    }

    function drawIntroCard() {
      if (introCard.t <= 0) return;
      const al = clamp(Math.min(introCard.t / 0.35, (introCard.max - introCard.t) / 0.25), 0, 1);
      const cw = Math.min(470, W - 32);
      const chh = 168;
      const x = (W - cw) / 2;
      const y = clamp(sy(AH * 0.5) - chh / 2 - 70 * VM.scale, VM.top + 6, H - VM.bot - chh - 6);
      c.save();
      c.globalAlpha = al * 0.95;
      roundRect(c, x, y, cw, chh, 12);
      c.fillStyle = 'rgba(16, 14, 12, 0.8)';
      c.fill();
      c.strokeStyle = PAL.hazard;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.hazard;
      c.font = `900 16px ${FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('⛓ 玩法速览', x + 16, y + 20);
      c.font = `600 10px ${FONT}`;
      c.fillStyle = '#a8a29e';
      c.textAlign = 'right';
      c.fillText('任意键关闭', x + cw - 14, y + 20);

      // mini diagram
      const dx = x + 16;
      const dy = y + 40;
      const dw = Math.min(130, cw * 0.3);
      const dh = 112;
      roundRect(c, dx, dy, dw, dh, 8);
      c.fillStyle = 'rgba(42, 38, 34, 0.95)';
      c.fill();
      c.strokeStyle = 'rgba(125, 211, 252, 0.9)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(dx + dw - 8, dy + 8);
      c.lineTo(dx + dw - 8, dy + dh - 8);
      c.stroke();
      const ph = (realTime * 1.6) % 1;
      const p1x = dx + 26;
      const p1y = dy + dh * 0.6;
      const ang = -1.9 + ph * 2.3;
      const rr = Math.min(70, dw - 40);
      const p2x = p1x + Math.cos(ang) * rr;
      const p2y = p1y + Math.sin(ang) * rr * 0.75;
      c.strokeStyle = 'rgba(251, 146, 60, 0.9)';
      c.lineWidth = 2.5;
      c.setLineDash([4, 3]);
      c.beginPath();
      c.moveTo(p1x, p1y);
      c.lineTo(p2x, p2y);
      c.stroke();
      c.setLineDash([]);
      c.strokeStyle = 'rgba(250, 204, 21, 0.5)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(p1x, p1y, rr, -1.9, -1.9 + ph * 2.3);
      c.stroke();
      c.fillStyle = PAL.red;
      c.beginPath();
      c.arc(p1x, p1y, 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.yellow;
      c.beginPath();
      c.arc(p2x, p2y, 8, 0, Math.PI * 2);
      c.fill();
      if (ph > 0.85) {
        c.fillStyle = PAL.arcCore;
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('⚡', dx + dw - 10, p2y);
      }

      const lines = [
        ['两人被一条铁链锁在一起!', '#f5f5f4'],
        ['按住 F / O 收链猛拽 · 轻点放长锁链', PAL.hazard],
        ['甩出高速(⚡光圈)撞上电网 = 触电得分', PAL.arc],
        ['绕柱缠链当支点 · 小心中央旋锯', '#d6d3d1'],
      ];
      const tx = dx + dw + 12;
      const maxW = x + cw - tx - 10;
      c.textAlign = 'left';
      lines.forEach(([txt, col], i) => {
        let fs = 13;
        c.font = `800 ${fs}px ${FONT}`;
        const w = c.measureText(txt).width;
        if (w > maxW && maxW > 20) {
          fs = Math.max(8, Math.floor((fs * maxW) / w));
          c.font = `800 ${fs}px ${FONT}`;
        }
        c.fillStyle = col;
        c.fillText(txt, tx, dy + 14 + i * 27);
      });
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(8, 6, 4, 0.66)';
      c.fillRect(0, 0, W, H);
      const cw = Math.min(460, W - 30);
      const chh = Math.min(330, H - 40);
      const x = (W - cw) / 2;
      const y = (H - chh) / 2;
      const win = state.winner === 1 ? state.p1 : state.p2;
      roundRect(c, x, y, cw, chh, 14);
      c.fillStyle = '#1c1916';
      c.fill();
      c.save();
      c.beginPath();
      roundRect(c, x, y, cw, 12, 6);
      c.clip();
      for (let i = -20; i < cw + 20; i += 20) {
        c.fillStyle = PAL.hazard;
        c.beginPath();
        c.moveTo(x + i, y);
        c.lineTo(x + i + 10, y);
        c.lineTo(x + i + 22, y + 12);
        c.lineTo(x + i + 12, y + 12);
        c.closePath();
        c.fill();
      }
      c.restore();
      roundRect(c, x, y, cw, chh, 14);
      c.strokeStyle = win.color;
      c.lineWidth = 3;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#a8a29e';
      c.font = `800 12px ${FONT}`;
      c.fillText('⚡ 锁链角斗场 · 终极冠军 ⚡', W / 2, y + 34);
      c.fillStyle = win.color;
      c.font = `900 ${cw < 380 ? 22 : 27}px ${FONT}`;
      c.fillText(`${win.name} 称霸铁笼!`, W / 2, y + 68);
      c.font = `900 38px ${FONT}`;
      c.fillStyle = PAL.red;
      c.fillText(String(state.p1.score), W / 2 - 48, y + 114);
      c.fillStyle = '#a8a29e';
      c.fillText(':', W / 2, y + 112);
      c.fillStyle = PAL.yellow;
      c.fillText(String(state.p2.score), W / 2 + 48, y + 114);

      const rows = [
        ['电网击杀', state.p1.kills, state.p2.kills],
        ['猛拽次数', state.p1.yanks, state.p2.yanks],
        ['缠柱次数', state.p1.wraps, state.p2.wraps],
        ['最高时速', Math.round(state.p1.topSpeed), Math.round(state.p2.topSpeed)],
      ];
      const ty = y + 146;
      const rowH = Math.min(24, (chh - 146 - 74) / rows.length);
      roundRect(c, x + 22, ty - 6, cw - 44, rowH * rows.length + 12, 8);
      c.fillStyle = 'rgba(255,255,255,0.05)';
      c.fill();
      c.font = `700 13px ${FONT}`;
      rows.forEach((r, i) => {
        const ry = ty + rowH * (i + 0.5);
        c.fillStyle = '#d6d3d1';
        c.textAlign = 'center';
        c.fillText(r[0], W / 2, ry);
        c.font = `900 14px ${FONT}`;
        c.fillStyle = PAL.red;
        c.fillText(String(r[1]), x + cw * 0.2, ry);
        c.fillStyle = PAL.yellow;
        c.fillText(String(r[2]), x + cw * 0.8, ry);
        c.font = `700 13px ${FONT}`;
      });

      const bw = Math.min(230, cw - 40);
      const bh = 44;
      const bx = W / 2 - bw / 2;
      const by = y + chh - bh - 16;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      roundRect(c, bx, by, bw, bh, 10);
      c.fillStyle = PAL.hazard;
      c.fill();
      c.strokeStyle = '#16130f';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#16130f';
      c.font = `900 16px ${FONT}`;
      c.textAlign = 'center';
      c.fillText('再来一局 (空格 / 回车)', W / 2, by + bh / 2);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.setTransform(DPR, 0, 0, DPR, 0, 0);
      c.fillStyle = '#0d0b09';
      c.fillRect(0, 0, W, H);
      c.save();
      if (state.shake > 0.1) {
        c.translate(Math.sin(realTime * 97) * 0.5 * state.shake, Math.cos(realTime * 131) * 0.5 * state.shake);
      }
      c.save();
      c.translate(VM.ox, VM.oy);
      c.scale(VM.scale, VM.scale);
      if (floorCv) c.drawImage(floorCv, 0, 0, AW, AH);
      drawSawPit();
      drawChain();
      drawSawBar();
      for (let k = 0; k < PILLARS.length; k++) drawPillar(PILLARS[k], k);
      // draw faster player on top for readability
      const order = state.p1.speed > state.p2.speed ? [state.p2, state.p1] : [state.p1, state.p2];
      for (const p of order) drawPlayer(p);
      drawFence();
      drawParticles();
      c.restore();
      drawCallouts();
      c.restore();

      drawBanner();
      drawTopHud();
      drawBottomStrip();
      drawIntroCard();
      drawMatchOver();
    }

    // ---------- Input ----------
    const PREVENT = new Set(['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const ALL_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Enter']);

    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault?.();
      if (introCard.t > 0.3 && introCard.max - introCard.t > 0.25) introCard.t = 0.3;
      if (!ALL_KEYS.has(e.code) && e.code !== 'Space') return;
      heldKeys.add(e.code);
      if (e.repeat) return;
      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') resetMatch();
        return;
      }
      for (const p of [state.p1, state.p2]) {
        if (e.code === p.keys.act && !p.dead && (state.phase === 'fight' || state.phase === 'ready')) {
          p.reelHeld = true;
          p.reelT = 0;
          p.reeled = 0;
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
      if (!state) return;
      for (const p of [state.p1, state.p2]) {
        if (e.code !== p.keys.act || !p.reelHeld) continue;
        p.reelHeld = false;
        if (state.phase === 'fight' && p.reelT < TAP_TIME && !p.dead) {
          const before = state.L;
          state.L = Math.min(L_MAX, state.L + p.reeled + SLACK_TAP);
          p.taps += 1;
          if (state.L > before + 1) {
            playSlack();
            addCallout(state.L >= L_MAX ? '链已放满' : '放链!', p.x, p.y - 46, '#d6d3d1', 0.75, 0.6);
          } else {
            addCallout('链已放满', p.x, p.y - 46, '#a8a29e', 0.7, 0.5);
          }
        }
        p.reeled = 0;
        p.reelT = 0;
      }
    }, 'keyup');

    const onPointerDown = (e) => {
      if (introCard.t > 0.3) introCard.t = 0.3;
      if (!state || state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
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
    });

    computeViewMap();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        particles = [];
        callouts = [];
        arcs = [];
        heldKeys.clear();
        floorCv = null;
      },
      restart() {
        resetMatch();
      },
    };
  },
};
