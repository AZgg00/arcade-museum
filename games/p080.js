// p080 - 磁极足球 (Polarity Football)
// Visual Style: 复古物理实验室蓝图 (Vintage physics-lab blueprint)
// Palette: ['#0f2a4a', '#f97316', '#e0f2fe']
// Core idea: nobody can kick. Players are electromagnets, the ball is an iron sphere that is
// magnetised opposite to whoever touched it last (so it clings to them). Flip your own pole
// while carrying -> like poles -> instant repulsion shot. Poles also act between players.

export default {
  id: 'p080',
  mount(container, ctx) {
    const { clamp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    let DPR = view.dpr || window.devicePixelRatio || 1;

    const PAL = {
      paper: '#0f2a4a',
      paperDeep: '#081a30',
      paperLite: '#16395f',
      ink: '#e0f2fe',
      north: '#f97316',
      northLite: '#fdba74',
      northDeep: '#7c2d12',
      south: '#22d3ee',
      southLite: '#a5f3fc',
      southDeep: '#155e75',
      copper: '#c2703d',
      copperLite: '#f2a65a',
      copperDeep: '#6b2f0e',
      warn: '#facc15',
      danger: '#ef4444',
      white: '#ffffff',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    const MONO = '"Courier New",Menlo,Consolas,monospace';
    const SERIF = 'Georgia,"Times New Roman","Songti SC",serif';
    const ink = (a) => `rgba(224,242,254,${a})`;

    // ---- Tuning ----
    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }
    const FW = 1000, FH = 600;
    const GOAL_Y0 = 205, GOAL_Y1 = 395, GOAL_DEPTH = 42;
    const PR = 26, BR = 13;
    const P_ACC = 1500, P_DRAG = 4.2, P_MAXV = 640, TURN_RATE = 14;
    const K_PP = 5.4e6, PP_RANGE = 260, PP_MAX = 1500;
    const K_B = 6e6, B_RANGE = 340, B_MAX = 3000;
    const B_DRAG = 0.8, B_MAXV = 1150;
    const GRIP_K = 200, GRIP_MAX = 1300, GRIP_BREAK = 28, GRIP_VEL = 12, ORBIT_RATE = 10;
    const SHOT_SPEED = 820;
    const FLIP_CD = 0.25, OVER_WINDOW = 1.2, OVER_COUNT = 3, STUN_TIME = 0.8, JOLT_TIME = 0.6;
    const TACKLE_SPEED = 240;
    const MATCH_TIME = 120;
    const STEP = 1 / 120;

    const A = ctx.audio || {};
    const tone = (f, d, t, v, s) => { try { A.playTone && A.playTone(f, d, t, v, s); } catch (e) { /* ignore */ } };
    const noise = (d, v, hp, lp) => { try { A.playNoise && A.playNoise(d, v, hp, lp); } catch (e) { /* ignore */ } };

    // ---- Helpers ----
    function makeRng(seed) {
      let s = seed >>> 0;
      return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function wrapAng(a) {
      const TAU = Math.PI * 2;
      return ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    }
    function rot(x, y, a) {
      const ca = Math.cos(a), sa = Math.sin(a);
      return [x * ca - y * sa, x * sa + y * ca];
    }
    function rr(g, x, y, w, h, r) {
      r = Math.max(0, Math.min(r, w / 2, h / 2));
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }
    const polColor = (pol) => (pol > 0 ? PAL.north : pol < 0 ? PAL.south : PAL.ink);
    const polLite = (pol) => (pol > 0 ? PAL.northLite : pol < 0 ? PAL.southLite : PAL.ink);
    const polLetter = (pol) => (pol > 0 ? 'N' : pol < 0 ? 'S' : 'Fe');

    // ---- View mapping (logical pitch -> any viewport) ----
    const VM = { S: 1, ox: 0, oy: 0, top: 60, bottom: 28 };
    const WX0 = -72, WX1 = 1072, WY0 = -44, WY1 = 644;
    let bgCanvas = null;
    function uiScale() { return clamp(Math.min(W / 1000, H / 720), 0.72, 1.15); }
    function computeView() {
      VM.top = clamp(H * 0.085, 58, 68);
      VM.bottom = clamp(H * 0.04, 24, 30);
      const availW = W - 12;
      const availH = Math.max(50, H - VM.top - VM.bottom - 6);
      VM.S = Math.max(0.1, Math.min(availW / (WX1 - WX0), availH / (WY1 - WY0)));
      const ww = (WX1 - WX0) * VM.S, wh = (WY1 - WY0) * VM.S;
      VM.ox = (W - ww) / 2 - WX0 * VM.S;
      VM.oy = VM.top + 3 + (availH - wh) / 2 - WY0 * VM.S;
      buildBackground();
    }
    const sx = (x) => VM.ox + x * VM.S;
    const sy = (y) => VM.oy + y * VM.S;
    const fpx = (px) => px / VM.S; // screen-constant size inside world transform

    // ---- Blueprint background (cached) ----
    function buildBackground() {
      if (!bgCanvas) bgCanvas = document.createElement('canvas');
      bgCanvas.width = Math.max(1, Math.round(W * DPR));
      bgCanvas.height = Math.max(1, Math.round(H * DPR));
      const g = bgCanvas.getContext('2d');
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      const rng = makeRng(80188);

      const grad = g.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
      grad.addColorStop(0, PAL.paperLite);
      grad.addColorStop(0.55, PAL.paper);
      grad.addColorStop(1, PAL.paperDeep);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 8; i++) {
        const bx = rng() * W, by = rng() * H, r = 80 + rng() * 240;
        const bg = g.createRadialGradient(bx, by, 0, bx, by, r);
        bg.addColorStop(0, rng() < 0.5 ? 'rgba(130,180,230,0.06)' : 'rgba(0,8,20,0.14)');
        bg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = bg;
        g.fillRect(bx - r, by - r, r * 2, r * 2);
      }
      const specks = Math.min(4000, Math.round((W * H) / 550));
      for (let i = 0; i < specks; i++) {
        g.fillStyle = ink(0.015 + rng() * 0.05);
        g.fillRect(rng() * W, rng() * H, 0.6 + rng() * 1.2, 0.6 + rng() * 1.2);
      }
      // paper folds
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(224,242,254,0.04)';
      g.beginPath(); g.moveTo(W * 0.5 + 1, 0); g.lineTo(W * 0.5 + 1, H); g.moveTo(0, H * 0.52 + 1); g.lineTo(W, H * 0.52 + 1); g.stroke();
      g.strokeStyle = 'rgba(0,8,20,0.18)';
      g.beginPath(); g.moveTo(W * 0.5 - 1, 0); g.lineTo(W * 0.5 - 1, H); g.moveTo(0, H * 0.52 - 1); g.lineTo(W, H * 0.52 - 1); g.stroke();

      g.save();
      g.translate(VM.ox, VM.oy);
      g.scale(VM.S, VM.S);
      const px = 1 / VM.S;
      const wx0 = -VM.ox / VM.S, wx1 = (W - VM.ox) / VM.S, wy0 = -VM.oy / VM.S, wy1 = (H - VM.oy) / VM.S;
      g.lineWidth = px;
      for (let x = Math.floor(wx0 / 20) * 20; x <= wx1; x += 20) {
        g.strokeStyle = x % 100 === 0 ? ink(0.12) : ink(0.045);
        g.beginPath(); g.moveTo(x, wy0); g.lineTo(x, wy1); g.stroke();
      }
      for (let y = Math.floor(wy0 / 20) * 20; y <= wy1; y += 20) {
        g.strokeStyle = y % 100 === 0 ? ink(0.12) : ink(0.045);
        g.beginPath(); g.moveTo(wx0, y); g.lineTo(wx1, y); g.stroke();
      }

      // pitch bands
      for (let i = 0; i < 10; i++) {
        if (i % 2) { g.fillStyle = ink(0.022); g.fillRect(i * 100, 0, 100, FH); }
      }
      const dstroke = (path, lw, alpha) => {
        g.lineWidth = lw; g.strokeStyle = ink(alpha); g.beginPath(); path(0, 0); g.stroke();
        g.lineWidth = lw * 0.45; g.strokeStyle = ink(alpha * 0.35); g.beginPath();
        path((rng() - 0.5) * 2.4, (rng() - 0.5) * 2.4); g.stroke();
      };
      dstroke((o, p) => { g.rect(o, p, FW, FH); }, 3, 0.85);
      dstroke((o, p) => { g.moveTo(500 + o, p); g.lineTo(500 + o, FH + p); }, 2.2, 0.75);
      dstroke((o, p) => { g.arc(500 + o, 300 + p, 80, 0, Math.PI * 2); }, 2.2, 0.75);
      g.fillStyle = ink(0.8); g.beginPath(); g.arc(500, 300, 4, 0, Math.PI * 2); g.fill();
      for (const side of [0, 1]) {
        const m = side ? -1 : 1, bx = side ? FW : 0;
        dstroke((o, p) => { g.moveTo(bx + o, 130 + p); g.lineTo(bx + m * 150 + o, 130 + p); g.lineTo(bx + m * 150 + o, 470 + p); g.lineTo(bx + o, 470 + p); }, 2.2, 0.75);
        dstroke((o, p) => { g.moveTo(bx + o, 175 + p); g.lineTo(bx + m * 60 + o, 175 + p); g.lineTo(bx + m * 60 + o, 425 + p); g.lineTo(bx + o, 425 + p); }, 1.8, 0.6);
        const pcx = bx + m * 110;
        dstroke((o, p) => { if (side) g.arc(pcx + o, 300 + p, 70, Math.PI - 0.96, Math.PI + 0.96); else g.arc(pcx + o, 300 + p, 70, -0.96, 0.96); }, 2, 0.7);
        g.fillStyle = ink(0.7); g.beginPath(); g.arc(pcx, 300, 3, 0, Math.PI * 2); g.fill();
        // goal frame + net hatch
        const gx0 = side ? FW : -GOAL_DEPTH;
        g.save();
        g.beginPath(); g.rect(gx0, GOAL_Y0, GOAL_DEPTH, GOAL_Y1 - GOAL_Y0); g.clip();
        g.strokeStyle = ink(0.28); g.lineWidth = 1;
        for (let k = -200; k < 260; k += 11) {
          g.beginPath(); g.moveTo(gx0 + k, GOAL_Y0); g.lineTo(gx0 + k + 200, GOAL_Y0 + 200); g.stroke();
          g.beginPath(); g.moveTo(gx0 + k + 200, GOAL_Y0); g.lineTo(gx0 + k, GOAL_Y0 + 200); g.stroke();
        }
        g.restore();
        dstroke((o, p) => { g.rect(gx0 + o, GOAL_Y0 + p, GOAL_DEPTH, GOAL_Y1 - GOAL_Y0); }, 3, 0.9);
        g.fillStyle = PAL.ink;
        for (const py of [GOAL_Y0, GOAL_Y1]) { g.beginPath(); g.arc(bx, py, 5, 0, Math.PI * 2); g.fill(); }
        // corner arcs
        dstroke((o, p) => { g.moveTo(bx + o, 14 + p); g.arc(bx + o, p, 14, Math.PI / 2, side ? Math.PI : 0, side ? false : true); }, 1.6, 0.6);
        dstroke((o, p) => { g.moveTo(bx + m * 14 + o, FH + p); g.arc(bx + o, FH + p, 14, side ? Math.PI : 0, -Math.PI / 2, side ? false : true); }, 1.6, 0.6);
        // goal labels
        g.fillStyle = ink(0.75);
        g.font = `700 ${fpx(11)}px ${FONT}`;
        g.textAlign = 'center'; g.textBaseline = 'bottom';
        g.fillText(side ? 'B门 · P2守' : 'A门 · P1守', side ? FW + GOAL_DEPTH / 2 + 4 : -GOAL_DEPTH / 2 - 4, GOAL_Y0 - 8);
      }

      // dimension lines
      const arrowHead = (x, y, ang) => {
        g.beginPath(); g.moveTo(x, y);
        g.lineTo(x - Math.cos(ang - 0.4) * 9, y - Math.sin(ang - 0.4) * 9);
        g.moveTo(x, y);
        g.lineTo(x - Math.cos(ang + 0.4) * 9, y - Math.sin(ang + 0.4) * 9);
        g.stroke();
      };
      g.strokeStyle = ink(0.5); g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, -6); g.lineTo(0, -32); g.moveTo(FW, -6); g.lineTo(FW, -32);
      g.moveTo(0, -22); g.lineTo(FW, -22); g.stroke();
      arrowHead(0, -22, Math.PI); arrowHead(FW, -22, 0);
      g.font = `700 ${fpx(11)}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const lbl = 'L = 1000 u';
      const lw = g.measureText(lbl).width + 14;
      g.fillStyle = PAL.paper; g.fillRect(500 - lw / 2, -30, lw, 16);
      g.fillStyle = ink(0.75); g.fillText(lbl, 500, -22);
      g.beginPath(); g.moveTo(-50, 0); g.lineTo(-64, 0); g.moveTo(-50, FH); g.lineTo(-64, FH); g.moveTo(-58, 30); g.lineTo(-58, GOAL_Y0 - 40); g.moveTo(-58, GOAL_Y1 + 40); g.lineTo(-58, FH - 30); g.stroke();
      g.save(); g.translate(-58, 140); g.rotate(-Math.PI / 2); g.fillStyle = ink(0.6); g.fillText('W = 600 u', 0, 0); g.restore();

      // hand-drafted annotations
      g.fillStyle = ink(0.32);
      g.font = `italic 700 18px ${SERIF}`;
      g.fillText('F = k · q₁q₂ / r²', 500, 418);
      g.font = `600 14px ${FONT}`;
      g.fillText('同极相斥 · 异极相吸', 500, 186);
      g.strokeStyle = ink(0.3); g.lineWidth = 1;
      g.beginPath(); g.moveTo(504, 296); g.lineTo(560, 252); g.lineTo(640, 252); g.stroke();
      g.font = `600 ${fpx(9.5)}px ${MONO}`; g.textAlign = 'left'; g.fillStyle = ink(0.4);
      g.fillText('KICK-OFF · Fe 球 (未磁化)', 564, 244);
      g.beginPath(); g.moveTo(150, 470); g.lineTo(196, 520); g.lineTo(270, 520); g.stroke();
      g.fillText('禁区 R=70', 200, 512);
      g.fillStyle = ink(0.55);
      g.font = `italic 700 ${fpx(11)}px ${SERIF}`; g.textBaseline = 'top';
      g.fillText('FIG. 080 — 磁极足球场 平面图  POLARITY PITCH (TOP VIEW)', 0, 612);
      // title block
      g.strokeStyle = ink(0.5); g.lineWidth = 1;
      const tbx = 760, tby = 610, tbw = 240, tbh = 26;
      g.strokeRect(tbx, tby, tbw, tbh);
      g.beginPath(); g.moveTo(tbx + 80, tby); g.lineTo(tbx + 80, tby + tbh); g.moveTo(tbx + 160, tby); g.lineTo(tbx + 160, tby + tbh); g.stroke();
      g.font = `600 ${Math.min(10, fpx(9))}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink(0.6);
      g.fillText('图号 P-080', tbx + 40, tby + tbh / 2);
      g.fillText('比例 1:100', tbx + 120, tby + tbh / 2);
      g.fillText('审定 Q.E.D.', tbx + 200, tby + tbh / 2);
      g.restore();
    }

    // ---- State ----
    const held = new Set();
    let sparks = [], rings = [], callouts = [];
    let animT = 0, acc = 0;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    const intro = { t: 3.5, alpha: 1, dismissed: false };
    let state = null;

    function makePlayer(id, x, pol, facing) {
      return {
        id, x, y: FH / 2, vx: 0, vy: 0, ax: 0, ay: 0, pol, facing, homeX: x, homePol: pol, homeFacing: facing,
        score: 0, flipCd: 0, flipTimes: [], stun: 0, jolt: 0, flash: 0, humT: 0,
        goals: 0, shots: 0, steals: 0, saves: 0, tackles: 0, flips: 0, overloads: 0, possession: 0,
      };
    }
    function makeBall() {
      return { x: 500, y: 300, vx: 0, vy: 0, pol: 0, holder: 0, lastTouch: 0, shotT: 0, shotBy: 0, shotAge: 9, lockT: 0, magFlash: 0, trail: [] };
    }

    function resetMatch() {
      sparks = []; rings = []; callouts = [];
      held.clear();
      acc = 0;
      state = {
        phase: 'kickoff', phaseT: 1.25, time: MATCH_TIME, suddenDeath: false,
        players: [makePlayer(1, 250, 1, 0), makePlayer(2, 750, -1, Math.PI)],
        ball: makeBall(),
        hitStop: 0, shake: 0, winner: 0, tackleCd: 0, wallSnd: 0,
        netFlash: 0, netSide: 0, stamp: null, overGuard: 0, lastHudSec: -1, banner: null,
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      whistle();
    }

    function resetPositions() {
      for (const p of state.players) {
        p.x = p.homeX; p.y = FH / 2; p.vx = 0; p.vy = 0; p.pol = p.homePol; p.facing = p.homeFacing;
        p.stun = 0; p.jolt = 0; p.flipCd = 0; p.flipTimes = []; p.flash = 0;
      }
      state.ball = makeBall();
      state.phase = 'kickoff';
      state.phaseT = 1.1;
      state.stamp = null;
      acc = 0;
      whistle();
    }

    function updateHud() {
      if (!state) return;
      const [a, b] = state.players;
      const sec = Math.ceil(Math.max(0, state.time));
      const ts = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      const extra = state.suddenDeath ? '突然死亡' : `剩余${ts}`;
      ctx.setHudInfo(`P1 ${a.score} : ${b.score} P2 · ${extra} (先得${getTargetScore()}分)`);
    }

    // ---- FX ----
    function addCallout(text, x, y, color = PAL.ink, size = 26, dur = 1.0) {
      for (const co of callouts) if (co.text === text && co.max - co.life < 0.3) return;
      callouts.push({ text, x, y, color, size, life: dur, max: dur });
      if (callouts.length > 8) callouts.shift();
    }
    function spawnSparks(x, y, n, color, speed = 260, ang = null, spread = Math.PI) {
      for (let i = 0; i < n; i++) {
        const a = ang === null ? Math.random() * Math.PI * 2 : ang + (Math.random() - 0.5) * spread * 2;
        const s = speed * (0.3 + Math.random() * 0.9);
        sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25 + Math.random() * 0.3, max: 0.55, color, len: 5 + Math.random() * 9 });
      }
      if (sparks.length > 260) sparks.splice(0, sparks.length - 260);
    }
    function spawnRing(x, y, r0, r1, color, dur = 0.35, lw = 3) {
      rings.push({ x, y, r0, r1, color, life: dur, max: dur, lw });
      if (rings.length > 40) rings.shift();
    }

    // ---- Audio (bespoke synthesis) ----
    function whistle() {
      tone(1900, 0.1, 'sine', 0.12, 2200);
      ctx.setTimeout(() => tone(1900, 0.18, 'sine', 0.12, 1700), 130);
    }
    function sfxFlip(pol) {
      noise(0.05, 0.12, 2600, 9000);
      tone(pol > 0 ? 880 : 1320, 0.09, 'square', 0.06, pol > 0 ? 280 : 520);
    }
    function sfxTouch(pol) { tone(pol > 0 ? 620 : 760, 0.06, 'triangle', 0.08, pol > 0 ? 900 : 1100); }
    function sfxShot() {
      tone(170, 0.24, 'sine', 0.34, 48);
      noise(0.14, 0.24, 400, 6000);
      tone(2200, 0.14, 'sawtooth', 0.07, 180);
    }
    function sfxPulse(sgn) { tone(sgn > 0 ? 300 : 520, 0.14, 'triangle', 0.1, sgn > 0 ? 620 : 200); }
    function sfxOverload() {
      tone(700, 0.5, 'sawtooth', 0.11, 70);
      noise(0.3, 0.2, 1500, 9000);
      for (let i = 1; i < 4; i++) ctx.setTimeout(() => noise(0.04, 0.14, 3000, 10000), i * 90);
    }
    function sfxTackle() { noise(0.12, 0.3, 60, 1300); tone(120, 0.14, 'square', 0.1, 55); }
    function sfxGoal() {
      [523, 659, 784, 1047].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.22, 'triangle', 0.16), i * 85));
      noise(0.3, 0.16, 300, 3000);
    }
    function sfxStamp() { noise(0.12, 0.34, 50, 900); tone(92, 0.22, 'sine', 0.34, 42); }

    // ---- Input ----
    function readInput(id) {
      let x, y;
      if (id === 1) {
        x = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
        y = (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0);
      } else {
        x = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0);
        y = (held.has('ArrowDown') ? 1 : 0) - (held.has('ArrowUp') ? 1 : 0);
      }
      if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    }
    const magnetActive = (p) => p.stun <= 0 && p.jolt <= 0;
    const otherOf = (p) => state.players[p.id === 1 ? 1 : 0];

    // ---- Core mechanic: polarity flip ----
    function flip(p) {
      const ph = state.phase;
      if (ph !== 'play' && ph !== 'kickoff') return;
      if (p.stun > 0) { tone(150, 0.06, 'square', 0.05); return; }
      if (p.flipCd > 0) return;
      const ball = state.ball;
      const oldPol = p.pol;
      const wasActive = magnetActive(p);
      const dBall = Math.hypot(ball.x - p.x, ball.y - p.y);
      const carrying = wasActive && (ball.holder === p.id ||
        (ball.lastTouch === p.id && ball.pol === -oldPol && dBall < PR + BR + 12));
      p.pol = -p.pol;
      p.flipCd = FLIP_CD;
      p.flips++;
      p.flash = 1;
      p.flipTimes = p.flipTimes.filter((t) => animT - t < OVER_WINDOW);
      p.flipTimes.push(animT);
      sfxFlip(p.pol);
      spawnRing(p.x, p.y, PR, PR + 26, polColor(p.pol), 0.25, 2.5);
      if (p.flipTimes.length >= OVER_COUNT) { overload(p); return; }
      if (ph !== 'play') {
        addCallout(p.pol > 0 ? 'N 极' : 'S 极', p.x, p.y - 50, polColor(p.pol), 20, 0.6);
        return;
      }
      if (carrying) { repulsionShot(p); return; }
      if (!wasActive) return;
      // remote magnetic pulse on the ball
      if (ball.pol !== 0 && dBall < 170 && dBall > 1e-4) {
        const sgn = p.pol * ball.pol; // +1 like -> push
        const imp = 480 * (1 - dBall / 170);
        ball.vx += ((ball.x - p.x) / dBall) * imp * sgn;
        ball.vy += ((ball.y - p.y) / dBall) * imp * sgn;
        if (imp > 110) {
          addCallout(sgn > 0 ? '隔空推!' : '隔空吸!', ball.x, ball.y - 34, polColor(p.pol), 22, 0.8);
          sfxPulse(sgn);
          spawnRing(p.x, p.y, PR, 170, polColor(p.pol), 0.32, 1.5);
        }
      }
      // pulse on the other player
      const q = otherOf(p);
      const dq = Math.hypot(q.x - p.x, q.y - p.y);
      if (magnetActive(q) && dq < 210 && dq > 1e-4) {
        const sgn = p.pol * q.pol;
        const imp = 320 * (1 - dq / 210);
        q.vx += ((q.x - p.x) / dq) * imp * sgn;
        q.vy += ((q.y - p.y) / dq) * imp * sgn;
        if (imp > 120) {
          addCallout(sgn > 0 ? '磁冲击!' : '磁牵引!', (p.x + q.x) / 2, (p.y + q.y) / 2 - 40, polColor(p.pol), 22, 0.8);
          sfxPulse(sgn);
        }
      }
    }

    function repulsionShot(p) {
      const ball = state.ball;
      const fx = Math.cos(p.facing), fy = Math.sin(p.facing);
      ball.holder = 0;
      ball.vx = fx * SHOT_SPEED + p.vx * 0.35;
      ball.vy = fy * SHOT_SPEED + p.vy * 0.35;
      ball.shotT = 0.3; ball.shotBy = p.id; ball.shotAge = 0; ball.lockT = 0;
      p.vx -= fx * 150; p.vy -= fy * 150;
      p.shots++;
      const col = polColor(p.pol);
      spawnRing(ball.x, ball.y, 8, 120, col, 0.38, 4);
      spawnRing(ball.x, ball.y, 4, 70, PAL.white, 0.22, 2);
      spawnSparks(ball.x, ball.y, 20, col, 380, p.facing, 0.6);
      spawnSparks(ball.x, ball.y, 8, PAL.white, 260, p.facing + Math.PI, 0.8);
      state.hitStop = Math.max(state.hitStop, 0.045);
      state.shake = Math.max(state.shake, 7);
      addCallout('斥力射门!', p.x, p.y - 52, col, 30, 1.0);
      sfxShot();
    }

    function overload(p) {
      const ball = state.ball;
      p.stun = STUN_TIME;
      p.overloads++;
      p.flipTimes = [];
      p.vx *= 0.3; p.vy *= 0.3;
      if (ball.holder === p.id) ball.holder = 0;
      spawnSparks(p.x, p.y, 26, PAL.warn, 300);
      spawnSparks(p.x, p.y, 12, PAL.danger, 200);
      spawnRing(p.x, p.y, PR, PR + 50, PAL.danger, 0.4, 3);
      state.shake = Math.max(state.shake, 6);
      addCallout('线圈过载!', p.x, p.y - 54, PAL.danger, 28, 1.1);
      sfxOverload();
    }

    function touchBall(p) {
      const ball = state.ball;
      if (state.phase !== 'play' || !magnetActive(p)) return;
      if (ball.shotT > 0 && ball.shotBy === p.id) return;
      if (ball.holder && ball.holder !== p.id && ball.lockT > 0) return;
      const prev = ball.lastTouch;
      const newPol = -p.pol;
      const spd = Math.hypot(ball.vx, ball.vy);
      if (prev && prev !== p.id) {
        if (ball.shotBy === prev && ball.shotAge < 1.0 && spd > 380) {
          p.saves++;
          addCallout('磁力扑救!', p.x, p.y - 52, polColor(p.pol), 28, 1.0);
          state.hitStop = Math.max(state.hitStop, 0.05);
        } else {
          p.steals++;
          addCallout('抢断!', p.x, p.y - 52, polColor(p.pol), 26, 0.9);
        }
        ball.lockT = 0.45;
        state.shake = Math.max(state.shake, 4);
      } else if (!prev) {
        addCallout('磁化!', ball.x, ball.y - 30, polColor(newPol), 24, 0.9);
      }
      if (ball.pol !== newPol || prev !== p.id) {
        ball.magFlash = 1;
        sfxTouch(newPol);
        spawnSparks(ball.x, ball.y, 6, polColor(newPol), 160);
      }
      ball.pol = newPol;
      ball.lastTouch = p.id;
      ball.holder = p.id;
      ball.shotBy = 0;
      ball.shotT = 0;
    }

    function breakGrip(hp) {
      const ball = state.ball;
      ball.holder = 0;
      const q = otherOf(hp);
      const dq = Math.hypot(ball.x - q.x, ball.y - q.y);
      if (magnetActive(q) && q.pol === -ball.pol && dq < 170) {
        addCallout('断磁!', ball.x, ball.y - 30, polColor(q.pol), 26, 0.9);
        spawnSparks(ball.x, ball.y, 10, polColor(q.pol), 220);
        tone(1500, 0.08, 'sawtooth', 0.07, 400);
      }
    }

    function tackle(a, b, vn, nx, ny) {
      const ball = state.ball;
      state.tackleCd = 0.4;
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const victim = ball.holder === a.id ? a : ball.holder === b.id ? b : null;
      if (victim) {
        const tackler = otherOf(victim);
        tackler.tackles++;
        victim.jolt = JOLT_TIME;
        ball.holder = 0;
        let dx = ball.x - victim.x, dy = ball.y - victim.y;
        const d = Math.hypot(dx, dy) || 1;
        dx /= d; dy /= d;
        const side = Math.random() < 0.5 ? -1 : 1;
        ball.vx += dx * 300 - dy * side * 120;
        ball.vy += dy * 300 + dx * side * 120;
        addCallout('冲撞!', cx, cy - 50, PAL.warn, 30, 1.0);
        state.hitStop = Math.max(state.hitStop, 0.06);
        state.shake = Math.max(state.shake, 9);
        spawnSparks(cx, cy, 18, PAL.warn, 300);
        sfxTackle();
      } else if (vn > TACKLE_SPEED * 1.3) {
        addCallout('硬碰硬!', cx, cy - 46, PAL.ink, 22, 0.7);
        state.shake = Math.max(state.shake, 5);
        spawnSparks(cx, cy, 10, PAL.ink, 220);
        sfxTackle();
      } else {
        noise(0.06, 0.12, 80, 900);
      }
      void nx; void ny;
    }

    function scoreGoal(scorerIdx) {
      const ps = state.players, ball = state.ball;
      const sc = ps[scorerIdx], def = ps[1 - scorerIdx];
      sc.score++;
      const own = ball.lastTouch === def.id;
      if (!own) sc.goals++;
      state.phase = 'goal';
      state.phaseT = 2.1;
      state.hitStop = 0.12;
      state.shake = 14;
      state.netFlash = 1;
      state.netSide = scorerIdx === 1 ? 0 : 1; // 0 = left goal
      ball.holder = 0;
      const gx = state.netSide === 0 ? -GOAL_DEPTH / 2 : FW + GOAL_DEPTH / 2;
      spawnSparks(gx, ball.y, 40, scorerIdx === 0 ? PAL.north : PAL.south, 420);
      spawnSparks(gx, ball.y, 20, PAL.white, 300);
      spawnRing(gx, ball.y, 10, 180, PAL.white, 0.5, 4);
      const won = sc.score >= getTargetScore() || state.suddenDeath;
      if (won) state.winner = sc.id;
      state.stamp = {
        t: 0, landed: false, scorer: sc.id, seed: Math.floor(Math.random() * 1e9),
        sub: `${own ? '乌龙球' : '证毕'} · P${sc.id} 得分  ${ps[0].score} : ${ps[1].score}`,
        tag: won ? '∴ 本局终结' : (own ? '∴ 磁极失误' : '∴ 斥力破门'),
      };
      addCallout(own ? '乌龙!' : '球进了!', gx, ball.y - 40, PAL.white, 32, 1.2);
      ctx.reportScore(Math.max(ps[0].score, ps[1].score));
      updateHud();
      sfxGoal();
    }

    function endMatch() {
      state.phase = 'matchover';
      state.overGuard = 0.7;
      held.clear();
      const [a, b] = state.players;
      ctx.reportScore(Math.max(a.score, b.score));
      ctx.reportState('won');
      updateHud();
      [392, 523, 659, 784].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.3, 'triangle', 0.14), i * 110));
    }

    // ---- Physics (fixed step) ----
    function physicsStep(h) {
      const ps = state.players, ball = state.ball;
      const canMove = state.phase === 'play' || state.phase === 'goal';
      const canAim = canMove || state.phase === 'kickoff';
      state.tackleCd = Math.max(0, state.tackleCd - h);
      state.wallSnd = Math.max(0, state.wallSnd - h);

      for (const p of ps) {
        p.flipCd = Math.max(0, p.flipCd - h);
        p.stun = Math.max(0, p.stun - h);
        p.jolt = Math.max(0, p.jolt - h);
        p.ax = 0; p.ay = 0;
        if (p.stun > 0) continue;
        const inp = readInput(p.id);
        if (canAim && (inp.x || inp.y)) {
          const df = wrapAng(Math.atan2(inp.y, inp.x) - p.facing);
          p.facing = wrapAng(p.facing + clamp(df, -TURN_RATE * h, TURN_RATE * h));
        }
        if (canMove) { p.ax = inp.x * P_ACC; p.ay = inp.y * P_ACC; }
      }
      const a = ps[0], b = ps[1];
      if (state.phase !== 'kickoff' && magnetActive(a) && magnetActive(b)) {
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 1e-4 && d < PP_RANGE) {
          const dd = Math.max(d, 40);
          const f = Math.min(PP_MAX, K_PP / (dd * dd)) * clamp((PP_RANGE - d) / 50, 0, 1);
          const sgn = a.pol * b.pol;
          const ux = dx / d, uy = dy / d;
          a.ax -= ux * f * sgn; a.ay -= uy * f * sgn;
          b.ax += ux * f * sgn; b.ay += uy * f * sgn;
        }
      }
      const drag = Math.exp(-P_DRAG * h);
      for (const p of ps) {
        p.vx = (p.vx + p.ax * h) * drag;
        p.vy = (p.vy + p.ay * h) * drag;
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > P_MAXV) { p.vx *= P_MAXV / sp; p.vy *= P_MAXV / sp; }
        p.x += p.vx * h; p.y += p.vy * h;
        if (p.x < PR) { p.x = PR; p.vx = Math.abs(p.vx) * 0.3; }
        if (p.x > FW - PR) { p.x = FW - PR; p.vx = -Math.abs(p.vx) * 0.3; }
        if (p.y < PR) { p.y = PR; p.vy = Math.abs(p.vy) * 0.3; }
        if (p.y > FH - PR) { p.y = FH - PR; p.vy = -Math.abs(p.vy) * 0.3; }
      }
      // player-player collision
      {
        let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d < PR * 2) {
          if (d < 1e-4) { dx = 1; dy = 0; d = 1e-4; }
          const nx = dx / d, ny = dy / d, ov = PR * 2 - d;
          a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
          const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (vn > 0) {
            const j = (1 + 0.55) * vn / 2;
            a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
            if (state.phase === 'play' && vn > TACKLE_SPEED && state.tackleCd <= 0) tackle(a, b, vn, nx, ny);
          }
        }
      }

      // ---- ball ----
      ball.shotT = Math.max(0, ball.shotT - h);
      ball.lockT = Math.max(0, ball.lockT - h);
      ball.shotAge += h;
      let hp = ball.holder ? ps[ball.holder - 1] : null;
      if (hp && (!magnetActive(hp) || ball.pol !== -hp.pol || state.phase !== 'play')) { ball.holder = 0; hp = null; }
      const bspd = Math.hypot(ball.vx, ball.vy);
      let bax = 0, bay = 0;
      if (ball.pol !== 0) {
        for (const p of ps) {
          if (!magnetActive(p) || p === hp) continue;
          const dx = ball.x - p.x, dy = ball.y - p.y, d = Math.hypot(dx, dy);
          if (d > B_RANGE || d < 1e-4) continue;
          const dd = Math.max(d, 36);
          let f = Math.min(B_MAX, K_B / (dd * dd)) * clamp((B_RANGE - d) / 60, 0, 1);
          if (bspd > 520) f *= 0.35;
          const sgn = p.pol * ball.pol; // like -> repel (push away from p)
          bax += (dx / d) * f * sgn;
          bay += (dy / d) * f * sgn;
        }
      }
      ball.vx += bax * h;
      ball.vy += bay * h;
      if (hp) {
        const dx = ball.x - hp.x, dy = ball.y - hp.y;
        let ang = Math.atan2(dy, dx);
        ang += clamp(wrapAng(hp.facing - ang), -ORBIT_RATE * h, ORBIT_RATE * h);
        const rad = PR + BR + 1;
        const ox = hp.x + Math.cos(ang) * rad - ball.x, oy = hp.y + Math.sin(ang) * rad - ball.y;
        const off = Math.hypot(ox, oy);
        if (off > GRIP_BREAK) {
          breakGrip(hp);
        } else {
          if (off > 1e-6) {
            const sa = Math.min(GRIP_MAX, GRIP_K * off);
            ball.vx += (ox / off) * sa * h;
            ball.vy += (oy / off) * sa * h;
          }
          const k = 1 - Math.exp(-GRIP_VEL * h);
          ball.vx += (hp.vx - ball.vx) * k;
          ball.vy += (hp.vy - ball.vy) * k;
          if (state.phase === 'play') hp.possession += h;
        }
      }
      const bd = Math.exp(-B_DRAG * h);
      ball.vx *= bd; ball.vy *= bd;
      const sp2 = Math.hypot(ball.vx, ball.vy);
      if (sp2 > B_MAXV) { ball.vx *= B_MAXV / sp2; ball.vy *= B_MAXV / sp2; }
      if (!Number.isFinite(ball.vx) || !Number.isFinite(ball.vy)) { ball.vx = 0; ball.vy = 0; }
      ball.x += ball.vx * h; ball.y += ball.vy * h;
      ballWalls(ball);

      // ball vs players
      for (const p of ps) {
        let dx = ball.x - p.x, dy = ball.y - p.y, d = Math.hypot(dx, dy);
        const min = PR + BR;
        if (d < min) {
          if (d < 1e-4) { dx = Math.cos(p.facing); dy = Math.sin(p.facing); d = 1; }
          const nx = dx / d, ny = dy / d;
          ball.x = p.x + nx * min; ball.y = p.y + ny * min;
          const vrel = (ball.vx - p.vx) * nx + (ball.vy - p.vy) * ny;
          if (vrel < 0) {
            ball.vx -= (1 + 0.4) * vrel * nx;
            ball.vy -= (1 + 0.4) * vrel * ny;
            p.vx += vrel * nx * 0.06; p.vy += vrel * ny * 0.06;
          }
          touchBall(p);
          ballWalls(ball);
        }
      }

      if (state.phase === 'play') {
        if (ball.x < -BR - 1 && ball.y > GOAL_Y0 && ball.y < GOAL_Y1) scoreGoal(1);
        else if (ball.x > FW + BR + 1 && ball.y > GOAL_Y0 && ball.y < GOAL_Y1) scoreGoal(0);
      }
    }

    function wallTick(speed) {
      if (speed > 180 && state.wallSnd <= 0) { tone(260 + Math.random() * 60, 0.04, 'triangle', Math.min(0.12, speed / 6000)); state.wallSnd = 0.06; }
    }

    function ballWalls(ball) {
      const e = 0.82;
      if (ball.y < BR) { wallTick(Math.abs(ball.vy)); ball.y = BR; ball.vy = Math.abs(ball.vy) * e; }
      if (ball.y > FH - BR) { wallTick(Math.abs(ball.vy)); ball.y = FH - BR; ball.vy = -Math.abs(ball.vy) * e; }
      const inMouth = ball.y > GOAL_Y0 && ball.y < GOAL_Y1;
      // left goal
      if (ball.x < 0) {
        if (ball.y < GOAL_Y0 + BR) { ball.y = GOAL_Y0 + BR; ball.vy = Math.abs(ball.vy) * 0.5; }
        if (ball.y > GOAL_Y1 - BR) { ball.y = GOAL_Y1 - BR; ball.vy = -Math.abs(ball.vy) * 0.5; }
        if (ball.x < -GOAL_DEPTH + BR) { ball.x = -GOAL_DEPTH + BR; ball.vx = Math.abs(ball.vx) * 0.25; }
      } else if (ball.x < BR && !inMouth) { wallTick(Math.abs(ball.vx)); ball.x = BR; ball.vx = Math.abs(ball.vx) * e; }
      // right goal
      if (ball.x > FW) {
        if (ball.y < GOAL_Y0 + BR) { ball.y = GOAL_Y0 + BR; ball.vy = Math.abs(ball.vy) * 0.5; }
        if (ball.y > GOAL_Y1 - BR) { ball.y = GOAL_Y1 - BR; ball.vy = -Math.abs(ball.vy) * 0.5; }
        if (ball.x > FW + GOAL_DEPTH - BR) { ball.x = FW + GOAL_DEPTH - BR; ball.vx = -Math.abs(ball.vx) * 0.25; }
      } else if (ball.x > FW - BR && !inMouth) { wallTick(Math.abs(ball.vx)); ball.x = FW - BR; ball.vx = -Math.abs(ball.vx) * e; }
      // posts
      for (const px of [0, FW]) {
        for (const py of [GOAL_Y0, GOAL_Y1]) {
          const dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy), min = BR + 5;
          if (d < min && d > 1e-4) {
            const nx = dx / d, ny = dy / d;
            ball.x = px + nx * min; ball.y = py + ny * min;
            const vn = ball.vx * nx + ball.vy * ny;
            if (vn < 0) {
              ball.vx -= 1.7 * vn * nx; ball.vy -= 1.7 * vn * ny;
              if (-vn > 200) { tone(1180, 0.12, 'triangle', 0.12, 980); addCallout('中柱!', px, py - 30, PAL.ink, 22, 0.7); }
            }
          }
        }
      }
    }

    // ---- Update ----
    function update(dt) {
      dt = Math.min(Math.max(dt || 0, 0), 0.05);
      animT += dt;
      if (!intro.dismissed) {
        intro.t -= dt;
        if (intro.t <= 0) intro.dismissed = true;
      }
      intro.alpha = intro.dismissed ? Math.max(0, intro.alpha - dt * 4) : Math.min(1, intro.alpha + dt * 6);
      for (const co of callouts) co.life -= dt;
      callouts = callouts.filter((co) => co.life > 0);

      if (state.hitStop > 0) { state.hitStop -= dt; return; }
      state.shake *= Math.exp(-9 * dt);
      state.netFlash = Math.max(0, state.netFlash - dt * 0.8);

      const ph = state.phase;
      if (ph === 'matchover') {
        state.overGuard = Math.max(0, state.overGuard - dt);
      } else if (ph !== 'timeup') {
        acc += dt;
        let n = 0;
        while (acc >= STEP && n < 8) { physicsStep(STEP); acc -= STEP; n++; }
        if (n >= 8) acc = 0;
      }

      if (state.phase === 'kickoff') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          state.phase = 'play';
          addCallout('开球!', 500, 230, PAL.white, 40, 0.9);
          tone(2100, 0.22, 'sine', 0.14, 1800);
        }
      } else if (state.phase === 'play') {
        state.time -= dt;
        const sec = Math.ceil(Math.max(0, state.time));
        if (sec !== state.lastHudSec) {
          state.lastHudSec = sec;
          updateHud();
          if (sec <= 10 && sec > 0 && !state.suddenDeath) tone(1000, 0.05, 'square', 0.05);
        }
        if (state.time <= 0) {
          state.time = 0;
          const [a, b] = state.players;
          if (a.score !== b.score) {
            state.winner = a.score > b.score ? 1 : 2;
            state.phase = 'timeup';
            state.phaseT = 1.6;
            state.banner = { text: '时间到!', sub: `P${state.winner} 领先获胜`, t: 0 };
            whistle();
          } else if (!state.suddenDeath) {
            state.suddenDeath = true;
            state.banner = { text: '突然死亡!', sub: '下一个进球定胜负', t: 0 };
            state.shake = 8;
            tone(220, 0.5, 'sawtooth', 0.12, 440);
            updateHud();
          }
        }
      } else if (state.phase === 'goal') {
        state.phaseT -= dt;
        if (state.stamp) {
          state.stamp.t += dt;
          if (!state.stamp.landed && state.stamp.t >= 0.16) {
            state.stamp.landed = true;
            state.shake = Math.max(state.shake, 12);
            sfxStamp();
          }
        }
        if (state.phaseT <= 0) {
          if (state.winner) endMatch();
          else resetPositions();
        }
      } else if (state.phase === 'timeup') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) endMatch();
      }
      if (state.banner) {
        state.banner.t += dt;
        if (state.banner.t > 2.0) state.banner = null;
      }

      // hum while carrying
      const ball = state.ball;
      for (const p of state.players) {
        p.flash = Math.max(0, p.flash - dt * 3);
        if (ball.holder === p.id && state.phase === 'play') {
          p.humT -= dt;
          if (p.humT <= 0) { p.humT = 0.17; tone(p.pol > 0 ? 98 : 116, 0.2, 'sawtooth', 0.018, p.pol > 0 ? 96 : 114); }
        } else p.humT = 0;
      }
      ball.magFlash = Math.max(0, ball.magFlash - dt * 3);
      const bs = Math.hypot(ball.vx, ball.vy);
      if (bs > 300) ball.trail.push({ x: ball.x, y: ball.y, life: 0.25 });
      for (const tr of ball.trail) tr.life -= dt;
      ball.trail = ball.trail.filter((tr) => tr.life > 0);
      if (ball.trail.length > 28) ball.trail.splice(0, ball.trail.length - 28);

      for (const s of sparks) {
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vx *= Math.exp(-4 * dt); s.vy *= Math.exp(-4 * dt);
        s.life -= dt;
      }
      sparks = sparks.filter((s) => s.life > 0);
      for (const r of rings) r.life -= dt;
      rings = rings.filter((r) => r.life > 0);
    }

    // ---- Rendering ----
    function drawAttract(ax, ay, aCol, bx, by, bCol, alpha, rA, rB, flow, count) {
      const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
      if (d < rA + rB + 2) return;
      const ux = dx / d, uy = dy / d, vx = -uy, vy = ux;
      const grad = c.createLinearGradient(ax, ay, bx, by);
      grad.addColorStop(0, aCol); grad.addColorStop(1, bCol);
      c.strokeStyle = grad;
      c.globalAlpha = alpha;
      c.lineWidth = 1.8;
      c.setLineDash([7, 6]);
      c.lineDashOffset = -animT * 46 * flow;
      const half = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const k = i - half;
        const [s1x, s1y] = rot(ux, uy, k * 0.4);
        const [e1x, e1y] = rot(-ux, -uy, -k * 0.4);
        const bow = k * (12 + d * 0.13);
        c.beginPath();
        c.moveTo(ax + s1x * rA, ay + s1y * rA);
        c.quadraticCurveTo((ax + bx) / 2 + vx * bow, (ay + by) / 2 + vy * bow, bx + e1x * rB, by + e1y * rB);
        c.stroke();
      }
      c.setLineDash([]);
      c.globalAlpha = 1;
    }

    function drawRepel(ax, ay, bx, by, col, alpha, rA, rB, flow) {
      const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
      if (d < 1) return;
      const ux = dx / d, uy = dy / d, vx = -uy, vy = ux;
      c.strokeStyle = col;
      c.globalAlpha = alpha;
      c.lineWidth = 1.7;
      c.setLineDash([6, 6]);
      c.lineDashOffset = -animT * 40 * flow;
      const emit = [[ax, ay, ux, uy, rA], [bx, by, -ux, -uy, rB]];
      for (const [ex, ey, eux, euy, r] of emit) {
        for (const k of [-2, -1, 1, 2]) {
          const [sx1, sy1] = rot(eux, euy, k * 0.32);
          const endX = ex + eux * (d * 0.5 - 4) + vx * k * (16 + d * 0.2);
          const endY = ey + euy * (d * 0.5 - 4) + vy * k * (16 + d * 0.2);
          c.beginPath();
          c.moveTo(ex + sx1 * r, ey + sy1 * r);
          c.quadraticCurveTo(ex + eux * d * 0.42 + vx * k * 5, ey + euy * d * 0.42 + vy * k * 5, endX, endY);
          c.stroke();
        }
        if (d * 0.5 - 12 > r) {
          c.beginPath();
          c.moveTo(ex + eux * r, ey + euy * r);
          c.lineTo(ex + eux * (d * 0.5 - 12), ey + euy * (d * 0.5 - 12));
          c.stroke();
        }
      }
      // neutral plane tick
      c.setLineDash([2, 4]);
      c.globalAlpha = alpha * 0.6;
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      c.beginPath(); c.moveTo(mx - vx * 22, my - vy * 22); c.lineTo(mx + vx * 22, my + vy * 22); c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 1;
    }

    function drawFields() {
      const [a, b] = state.players;
      const ball = state.ball;
      // ambient radial field around each coil
      for (const p of state.players) {
        if (!magnetActive(p)) continue;
        const col = polColor(p.pol);
        c.strokeStyle = col;
        c.globalAlpha = 0.24;
        c.lineWidth = 1.3;
        c.setLineDash([3, 5]);
        c.lineDashOffset = -animT * 24 * p.pol;
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + animT * 0.25 * p.pol;
          const r0 = PR + 9, r1 = PR + 40;
          c.beginPath();
          c.moveTo(p.x + Math.cos(ang) * r0, p.y + Math.sin(ang) * r0);
          c.quadraticCurveTo(p.x + Math.cos(ang + 0.22) * (r0 + r1) / 2, p.y + Math.sin(ang + 0.22) * (r0 + r1) / 2,
            p.x + Math.cos(ang + 0.32) * r1, p.y + Math.sin(ang + 0.32) * r1);
          c.stroke();
        }
        c.setLineDash([]);
        c.globalAlpha = 1;
      }
      // player <-> player
      if (magnetActive(a) && magnetActive(b) && state.phase !== 'kickoff') {
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d < PP_RANGE) {
          const al = 0.12 + 0.45 * Math.pow(1 - d / PP_RANGE, 0.8);
          if (a.pol !== b.pol) drawAttract(a.x, a.y, polColor(a.pol), b.x, b.y, polColor(b.pol), al, PR + 4, PR + 4, a.pol > 0 ? 1 : -1, 5);
          else drawRepel(a.x, a.y, b.x, b.y, polColor(a.pol), al, PR + 4, PR + 4, a.pol);
        }
      }
      // player <-> ball
      if (ball.pol !== 0) {
        for (const p of state.players) {
          if (!magnetActive(p)) continue;
          const d = Math.hypot(ball.x - p.x, ball.y - p.y);
          if (d > B_RANGE) continue;
          const al = 0.15 + 0.7 * Math.pow(1 - d / B_RANGE, 0.8);
          if (p.pol !== ball.pol) {
            drawAttract(p.x, p.y, polColor(p.pol), ball.x, ball.y, polColor(ball.pol), al, PR + 2, BR + 5, p.pol > 0 ? 1 : -1, ball.holder === p.id ? 3 : 5);
          } else {
            drawRepel(p.x, p.y, ball.x, ball.y, polColor(p.pol), al, PR + 2, BR + 5, p.pol);
          }
        }
      }
    }

    function drawBolt(x1, y1, x2, y2, col, segs = 5, jitter = 7) {
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(x1, y1);
      const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1;
      const vx = -dy / d, vy = dx / d;
      const tSeed = (animT || 0) * 89.3 + x1 * 0.17 + y1 * 0.13;
      for (let i = 1; i < segs; i++) {
        const t = i / segs, j = Math.sin(tSeed + i * 3.7) * jitter;
        c.lineTo(x1 + dx * t + vx * j, y1 + dy * t + vy * j);
      }
      c.lineTo(x2, y2);
      c.stroke();
    }

    function drawBall() {
      const ball = state.ball;
      const bx = ctx.smoothNet('ball_x', ball.x, 9.5, 220);
      const by = ctx.smoothNet('ball_y', ball.y, 9.5, 220);
      for (const tr of ball.trail) {
        c.fillStyle = polColor(ball.pol);
        c.globalAlpha = (tr.life / 0.25) * 0.35;
        c.beginPath(); c.arc(tr.x, tr.y, BR * (0.4 + tr.life * 2), 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
      // holder arcs
      if (ball.holder) {
        const hp = state.players[ball.holder - 1];
        const hpx = ctx.smoothNet('p' + hp.id + 'x', hp.x, 7.0, 180);
        const hpy = ctx.smoothNet('p' + hp.id + 'y', hp.y, 7.0, 180);
        const dx = bx - hpx, dy = by - hpy, d = Math.hypot(dx, dy) || 1;
        c.lineWidth = 1.3;
        c.globalAlpha = 0.75;
        for (let i = 0; i < 2; i++) {
          const o = Math.sin((animT || 0) * 67 + i * 2.4) * 0.4;
          const [ux, uy] = rot(dx / d, dy / d, o);
          drawBolt(hpx + ux * PR, hpy + uy * PR, bx - (dx / d) * BR, by - (dy / d) * BR, i ? PAL.white : polLite(ball.pol), 3, 4);
        }
        c.globalAlpha = 1;
      }
      c.fillStyle = 'rgba(0,8,20,0.35)';
      c.beginPath(); c.ellipse(bx + 4, by + 5, BR, BR * 0.8, 0, 0, Math.PI * 2); c.fill();
      // polarity ring
      const col = polColor(ball.pol);
      c.lineWidth = 3;
      c.strokeStyle = col;
      if (ball.pol === 0) c.setLineDash([4, 4]);
      c.beginPath(); c.arc(bx, by, BR + 5, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      if (ball.magFlash > 0) {
        c.globalAlpha = ball.magFlash;
        c.lineWidth = 2;
        c.beginPath(); c.arc(bx, by, BR + 5 + (1 - ball.magFlash) * 22, 0, Math.PI * 2); c.stroke();
        c.globalAlpha = 1;
      }
      const g = c.createRadialGradient(bx - 4, by - 5, 1, bx, by, BR);
      g.addColorStop(0, '#f1f5f9'); g.addColorStop(0.45, '#94a3b8'); g.addColorStop(1, '#1e293b');
      c.fillStyle = g;
      c.beginPath(); c.arc(bx, by, BR, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(15,23,42,0.6)'; c.lineWidth = 0.8;
      c.beginPath(); c.arc(bx, by, BR * 0.62, 0.3, 2.2); c.stroke();
      c.beginPath(); c.arc(bx, by, BR * 0.62, 3.4, 5.3); c.stroke();
      c.fillStyle = ball.pol === 0 ? '#0f172a' : col;
      c.font = `900 ${ball.pol === 0 ? 9 : 12}px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(polLetter(ball.pol), bx, by + 0.5);
    }

    function drawPlayer(p) {
      const active = magnetActive(p);
      const col = polColor(p.pol);
      const px0 = ctx.smoothNet('p' + p.id + 'x', p.x, 7.0, 180);
      const py0 = ctx.smoothNet('p' + p.id + 'y', p.y, 7.0, 180);
      let x = px0, y = py0;
      if (p.stun > 0) { x += Math.sin((animT || 0) * 113 + p.id) * 2; y += Math.cos((animT || 0) * 127 + p.id) * 2; }
      c.save();
      c.translate(x, y);
      if (active) {
        const g = c.createRadialGradient(0, 0, PR * 0.5, 0, 0, PR * 2.4);
        g.addColorStop(0, p.pol > 0 ? 'rgba(249,115,22,0.32)' : 'rgba(34,211,238,0.3)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g;
        c.beginPath(); c.arc(0, 0, PR * 2.4, 0, Math.PI * 2); c.fill();
      }
      // charge (overload) meter: 3 segments
      const n = p.flipTimes.filter((t) => animT - t < OVER_WINDOW).length;
      c.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        const a0 = -Math.PI / 2 + i * (Math.PI * 2 / 3) + 0.12, a1 = a0 + Math.PI * 2 / 3 - 0.24;
        c.strokeStyle = p.stun > 0 ? (Math.floor(animT * 12) % 2 ? PAL.danger : 'rgba(239,68,68,0.3)')
          : i < n ? (n >= 2 ? PAL.danger : PAL.warn) : 'rgba(224,242,254,0.14)';
        c.beginPath(); c.arc(0, 0, PR + 8, a0, a1); c.stroke();
      }
      if (p.stun > 0) {
        c.strokeStyle = PAL.white; c.lineWidth = 2;
        c.beginPath(); c.arc(0, 0, PR + 13, -Math.PI / 2, -Math.PI / 2 + (p.stun / STUN_TIME) * Math.PI * 2); c.stroke();
      } else if (p.flipCd > 0) {
        c.strokeStyle = ink(0.6); c.lineWidth = 1.5;
        c.beginPath(); c.arc(0, 0, PR + 13, -Math.PI / 2, -Math.PI / 2 + (p.flipCd / FLIP_CD) * Math.PI * 2); c.stroke();
      }
      // terminals (identity) + facing
      c.save();
      c.rotate(p.facing);
      c.fillStyle = PAL.copperLite; c.strokeStyle = PAL.ink; c.lineWidth = 1.2;
      for (const s of [-1, 1]) {
        if (p.id === 1) { c.fillRect(-PR - 7, s * 9 - 4, 9, 8); c.strokeRect(-PR - 7, s * 9 - 4, 9, 8); }
        else { c.beginPath(); c.arc(-PR - 2, s * 9, 4.5, 0, Math.PI * 2); c.fill(); c.stroke(); }
      }
      c.fillStyle = active ? PAL.white : ink(0.4);
      c.beginPath(); c.moveTo(PR + 21, 0); c.lineTo(PR + 12, -7); c.lineTo(PR + 12, 7); c.closePath(); c.fill();
      c.restore();
      // body plate
      c.fillStyle = '#0b2140';
      c.strokeStyle = PAL.ink; c.lineWidth = 2;
      c.beginPath(); c.arc(0, 0, PR, 0, Math.PI * 2); c.fill(); c.stroke();
      // copper winding
      const cg = c.createRadialGradient(0, 0, 14, 0, 0, 24);
      cg.addColorStop(0, PAL.copperDeep); cg.addColorStop(0.5, PAL.copperLite); cg.addColorStop(1, PAL.copper);
      c.fillStyle = cg;
      c.beginPath(); c.arc(0, 0, 23.5, 0, Math.PI * 2); c.arc(0, 0, 15, 0, Math.PI * 2, true); c.fill();
      c.strokeStyle = 'rgba(60,20,5,0.7)'; c.lineWidth = 1;
      const spin = active ? animT * 2.2 * p.pol : 0;
      c.beginPath();
      for (let i = 0; i < 28; i++) {
        const an = spin + (i / 28) * Math.PI * 2;
        c.moveTo(Math.cos(an) * 15.5, Math.sin(an) * 15.5);
        c.lineTo(Math.cos(an + 0.12) * 23, Math.sin(an + 0.12) * 23);
      }
      c.stroke();
      // core
      const flick = p.jolt > 0 && Math.floor(animT * 20) % 2 === 0;
      c.fillStyle = !active || flick ? '#475569' : (p.pol > 0 ? '#c2410c' : '#0e7490');
      c.strokeStyle = PAL.white; c.lineWidth = 1.5;
      c.beginPath(); c.arc(0, 0, 15, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = PAL.white;
      c.font = `900 22px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(p.pol > 0 ? 'N' : 'S', 0, 1);
      // pole ring
      c.strokeStyle = active ? col : '#64748b'; c.lineWidth = 3;
      c.beginPath(); c.arc(0, 0, PR + 1.5, 0, Math.PI * 2); c.stroke();
      if (p.flash > 0) {
        c.globalAlpha = p.flash; c.strokeStyle = PAL.white; c.lineWidth = 2.5;
        c.beginPath(); c.arc(0, 0, PR + (1 - p.flash) * 30, 0, Math.PI * 2); c.stroke();
        c.globalAlpha = 1;
      }
      if (p.stun > 0) {
        c.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const an = ((animT || 0) * 19.7 + i * 2.1 + p.id) % (Math.PI * 2);
          drawBolt(Math.cos(an) * 12, Math.sin(an) * 12, Math.cos(an) * (PR + 18), Math.sin(an) * (PR + 18), i % 2 ? PAL.warn : PAL.white, 4, 5);
        }
      }
      c.restore();
      // technical leader tag
      const tagF = fpx(12);
      c.strokeStyle = ink(0.6); c.lineWidth = fpx(1);
      const lx = px0 + 20, ly = py0 - 22, tx = px0 + 34, ty = py0 - 40;
      c.beginPath(); c.moveTo(lx, ly); c.lineTo(tx, ty); c.lineTo(tx + fpx(26), ty); c.stroke();
      c.fillStyle = p.id === 1 ? PAL.northLite : PAL.southLite;
      c.font = `900 ${tagF}px ${FONT}`;
      c.textAlign = 'left'; c.textBaseline = 'bottom';
      const label = p.stun > 0 ? `P${p.id} 过载` : p.jolt > 0 ? `P${p.id} 失磁` : `P${p.id}`;
      c.fillText(label, tx + fpx(2), ty - fpx(1));
    }

    function drawGoalFlash() {
      if (state.netFlash <= 0) return;
      const gx0 = state.netSide === 0 ? -GOAL_DEPTH : FW;
      c.fillStyle = PAL.white;
      c.globalAlpha = state.netFlash * 0.35 * (0.6 + 0.4 * Math.sin(animT * 30));
      c.fillRect(gx0, GOAL_Y0, GOAL_DEPTH, GOAL_Y1 - GOAL_Y0);
      c.globalAlpha = 1;
    }

    function drawParticles() {
      for (const r of rings) {
        const t = 1 - r.life / r.max;
        c.globalAlpha = Math.max(0, 1 - t);
        c.strokeStyle = r.color;
        c.lineWidth = r.lw * (1 - t * 0.6);
        c.beginPath(); c.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - t, 2.2)), 0, Math.PI * 2); c.stroke();
      }
      c.lineCap = 'round';
      for (const s of sparks) {
        const sp = Math.hypot(s.vx, s.vy) || 1;
        c.globalAlpha = Math.max(0, Math.min(1, s.life / 0.3));
        c.strokeStyle = s.color;
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - (s.vx / sp) * s.len, s.y - (s.vy / sp) * s.len); c.stroke();
      }
      c.lineCap = 'butt';
      c.globalAlpha = 1;
    }

    function outlinedText(text, x, y, size, color, weight = 900, family = FONT, outline = 'rgba(5,15,30,0.9)') {
      c.font = `${weight} ${size}px ${family}`;
      c.lineJoin = 'round';
      c.lineWidth = Math.max(3, size * 0.18);
      c.strokeStyle = outline;
      c.strokeText(text, x, y);
      c.fillStyle = color;
      c.fillText(text, x, y);
    }

    function drawCallouts() {
      const fs = clamp(VM.S * 1.2, 0.85, 1.25);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const co of callouts) {
        const age = co.max - co.life;
        const pop = 1 + 0.45 * Math.max(0, 1 - age / 0.12);
        const alpha = Math.min(1, co.life / 0.25);
        const size = Math.round(co.size * fs * pop);
        const px = clamp(sx(co.x), size * 2, W - size * 2);
        let py = sy(co.y) - age * 30;
        py = Math.max(py, VM.top + size * 0.6);
        c.globalAlpha = alpha;
        outlinedText(co.text, px, py, size, co.color);
      }
      c.globalAlpha = 1;
    }

    function badge(x, y, pol, r) {
      c.fillStyle = polColor(pol);
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.fillStyle = PAL.white;
      c.font = `900 ${Math.round(r * 1.3)}px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(pol > 0 ? 'N' : 'S', x, y + 0.5);
    }

    function drawScoreboard() {
      const [p1, p2] = state.players;
      const sbW = clamp(W * 0.38, 250, 400), sbH = VM.top - 10;
      const x = W / 2 - sbW / 2, y = 5;
      c.fillStyle = 'rgba(8,24,44,0.9)';
      rr(c, x, y, sbW, sbH, 6); c.fill();
      c.strokeStyle = PAL.ink; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = ink(0.3); c.lineWidth = 1;
      rr(c, x + 3, y + 3, sbW - 6, sbH - 6, 4); c.stroke();
      const midY = y + sbH * 0.4;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = PAL.white;
      c.font = `900 ${Math.round(sbH * 0.46)}px ${MONO}`;
      c.fillText(`${p1.score} : ${p2.score}`, W / 2, midY);
      c.font = `900 ${Math.round(sbH * 0.28)}px ${FONT}`;
      c.fillStyle = PAL.northLite; c.fillText('P1', x + sbW * 0.09, midY);
      c.fillStyle = PAL.southLite; c.fillText('P2', x + sbW * 0.91, midY);
      badge(x + sbW * 0.21, midY, p1.pol, sbH * 0.16);
      badge(x + sbW * 0.79, midY, p2.pol, sbH * 0.16);
      const tY = y + sbH * 0.8;
      c.font = `700 ${Math.round(sbH * 0.21)}px ${FONT}`;
      c.textAlign = 'center';
      if (state.suddenDeath) {
        c.fillStyle = Math.floor(animT * 4) % 2 ? PAL.north : PAL.warn;
        c.fillText('⚡ 突然死亡 · 下一球定胜负', W / 2, tY);
      } else {
        const sec = Math.ceil(Math.max(0, state.time));
        c.fillStyle = sec <= 10 ? PAL.warn : ink(0.8);
        c.fillText(`⏱ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}  ·  先得${getTargetScore()}分`, W / 2, tY);
      }
      // title (top-left) only if room
      const room = x - 16;
      if (room > 120) {
        c.textAlign = 'left';
        c.fillStyle = PAL.white;
        c.font = `900 ${Math.min(17, Math.round(room / 8))}px ${FONT}`;
        c.fillText('磁极足球', 12, y + sbH * 0.36);
        c.fillStyle = ink(0.55);
        c.font = `600 ${Math.min(10, Math.round(room / 16))}px ${MONO}`;
        c.fillText('POLARITY FOOTBALL · FIG.080', 12, y + sbH * 0.76);
      }
    }

    function drawBottomStrip() {
      const bh = VM.bottom, y = H - bh;
      c.fillStyle = 'rgba(5,16,32,0.92)';
      c.fillRect(0, y, W, bh);
      c.strokeStyle = ink(0.35); c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(W, y + 0.5); c.stroke();
      const full = 'P1: WASD移动 · F切换N/S极 ｜ P2: IJKL移动 · O切换N/S极 ｜ 同极斥·异极吸 · 带球切极=斥力射门 · 1.2秒连切3次=过载';
      const mid = 'P1: WASD移动 · F切换N/S极 ｜ P2: IJKL移动 · O切换N/S极 ｜ 带球切极=射门';
      const short = 'P1: WASD移动 · F切换N/S极 ｜ P2: IJKL移动 · O切换N/S极';
      let size = 12;
      c.font = `700 ${size}px ${FONT}`;
      let text = full;
      if (c.measureText(text).width > W - 20) text = mid;
      if (c.measureText(text).width > W - 20) text = short;
      while (c.measureText(text).width > W - 16 && size > 9) { size--; c.font = `700 ${size}px ${FONT}`; }
      c.fillStyle = ink(0.85);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, W / 2, y + bh / 2 + 0.5);
    }

    function drawMiniCoil(x, y, r, pol) {
      c.fillStyle = polColor(pol);
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = PAL.white; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = PAL.white;
      c.font = `900 ${Math.round(r * 1.2)}px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(pol > 0 ? 'N' : 'S', x, y + 0.5);
    }

    function drawIntroCard() {
      if (intro.alpha <= 0.01) return;
      const u = uiScale();
      const w = Math.min(560 * u, W - 24), h = 200 * u;
      const cx = sx(500), cy = clamp(sy(330), VM.top + h / 2 + 8, H - VM.bottom - h / 2 - 6);
      const x = cx - w / 2, y = cy - h / 2;
      c.save();
      c.globalAlpha = intro.alpha;
      c.fillStyle = 'rgba(6,20,40,0.84)';
      rr(c, x, y, w, h, 10 * u); c.fill();
      c.strokeStyle = PAL.ink; c.lineWidth = 1.5; c.stroke();
      c.setLineDash([4, 4]); c.strokeStyle = ink(0.35);
      rr(c, x + 5, y + 5, w - 10, h - 10, 7 * u); c.stroke();
      c.setLineDash([]);
      // mini diagram
      const dw = 140 * u, dx = x + 16 * u;
      const r = 11 * u;
      const row1 = y + h * 0.33, row2 = y + h * 0.7;
      const savedT = animT;
      // attract
      c.save();
      c.translate(0, 0);
      drawAttract(dx + r, row1, PAL.north, dx + dw - r, row1, PAL.south, 0.95, r + 2, r + 2, 1, 3);
      drawMiniCoil(dx + r, row1, r, 1); drawMiniCoil(dx + dw - r, row1, r, -1);
      drawRepel(dx + r, row2, dx + dw - r, row2, PAL.north, 0.95, r + 2, r + 2, 1);
      drawMiniCoil(dx + r, row2, r, 1); drawMiniCoil(dx + dw - r, row2, r, 1);
      c.restore();
      void savedT;
      c.fillStyle = ink(0.85);
      c.font = `800 ${Math.round(11 * u)}px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('异极 → 相吸', dx + dw / 2, row1 + 24 * u);
      c.fillText('同极 → 相斥', dx + dw / 2, row2 + 24 * u);
      // text
      const tx = dx + dw + 18 * u;
      c.textAlign = 'left';
      c.fillStyle = PAL.white;
      c.font = `900 ${Math.round(18 * u)}px ${FONT}`;
      c.fillText('玩法速览', tx, y + 24 * u);
      c.fillStyle = ink(0.5);
      c.font = `600 ${Math.round(10 * u)}px ${MONO}`;
      c.fillText('HOW IT WORKS', tx + 86 * u, y + 25 * u);
      const lines = [
        ['① 不能踢球!你是电磁铁,球是铁球', PAL.ink],
        ['② 碰球 → 球磁化成你的异极,被你吸着带走', PAL.ink],
        ['③ 带球时切换N/S → 同极相斥 = 斥力射门!', PAL.northLite],
        ['④ 同极推开对手·异极拉近冲撞 · 连切3次=过载', PAL.southLite],
      ];
      let fsz = Math.round(13.5 * u);
      c.font = `700 ${fsz}px ${FONT}`;
      const maxW = x + w - 14 * u - tx;
      for (const [t] of lines) while (c.measureText(t).width > maxW && fsz > 9) { fsz--; c.font = `700 ${fsz}px ${FONT}`; }
      lines.forEach(([t, col], i) => {
        c.fillStyle = col;
        c.fillText(t, tx, y + (54 + i * 31) * u);
      });
      c.fillStyle = ink(0.45);
      c.font = `600 ${Math.round(10 * u)}px ${FONT}`;
      c.textAlign = 'right';
      c.fillText('按任意键收起 · 不影响操作', x + w - 14 * u, y + h - 12 * u);
      // remaining time bar
      if (!intro.dismissed) {
        c.fillStyle = PAL.north;
        c.fillRect(x + 10 * u, y + h - 4, (w - 20 * u) * clamp(intro.t / 3.5, 0, 1), 2);
      }
      c.restore();
    }

    function drawBanners() {
      const u = uiScale();
      const cx = sx(500);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (state.phase === 'kickoff') {
        const y = sy(110);
        const pulse = 1 + 0.05 * Math.sin(animT * 10);
        outlinedText('准备开球', cx, y, Math.round(34 * u * pulse), PAL.white);
        outlinedText('开球前可先按 F / O 预选极性', cx, y + 32 * u, Math.round(13 * u), ink(0.85), 700);
      }
      if (state.banner) {
        const t = state.banner.t;
        const a = t < 0.15 ? t / 0.15 : t > 1.6 ? Math.max(0, (2 - t) / 0.4) : 1;
        const sc = t < 0.15 ? 1.6 - (t / 0.15) * 0.6 : 1;
        c.globalAlpha = a;
        outlinedText(state.banner.text, cx, sy(250), Math.round(46 * u * sc), PAL.north);
        outlinedText(state.banner.sub, cx, sy(250) + 40 * u, Math.round(16 * u), PAL.white, 800);
        c.globalAlpha = 1;
      }
    }

    function drawStamp() {
      const st = state.stamp;
      if (!st || state.phase !== 'goal') return;
      const u = uiScale();
      const t = st.t;
      const sc = t < 0.16 ? 2.6 - (t / 0.16) * 1.6 : 1;
      const a = t < 0.16 ? t / 0.16 : state.phaseT < 0.35 ? Math.max(0, state.phaseT / 0.35) : 1;
      const w = 360 * u, h = 160 * u;
      c.save();
      c.globalAlpha = a * 0.92;
      c.translate(sx(500), sy(300));
      c.rotate(-0.12);
      c.scale(sc, sc);
      c.fillStyle = 'rgba(8,24,44,0.55)';
      c.fillRect(-w / 2, -h / 2, w, h);
      c.strokeStyle = PAL.north;
      c.lineWidth = 6 * u;
      c.strokeRect(-w / 2, -h / 2, w, h);
      c.lineWidth = 2 * u;
      c.strokeRect(-w / 2 + 10 * u, -h / 2 + 10 * u, w - 20 * u, h - 20 * u);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = PAL.north;
      c.font = `900 ${Math.round(66 * u)}px ${SERIF}`;
      c.fillText('Q.E.D.', 0, -14 * u);
      c.fillStyle = PAL.ink;
      c.font = `800 ${Math.round(17 * u)}px ${FONT}`;
      c.fillText(st.sub, 0, 36 * u);
      c.fillStyle = PAL.northLite;
      c.font = `700 ${Math.round(11 * u)}px ${FONT}`;
      c.fillText(st.tag, 0, 58 * u);
      // worn ink speckles
      const rng = makeRng(st.seed);
      c.fillStyle = 'rgba(8,24,44,0.7)';
      for (let i = 0; i < 70; i++) {
        c.beginPath();
        c.arc((rng() - 0.5) * w, (rng() - 0.5) * h, rng() * 2.4 * u, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      const u = uiScale();
      const [a, b] = state.players;
      c.fillStyle = 'rgba(4,12,26,0.72)';
      c.fillRect(0, 0, W, H);
      const w = Math.min(560 * u, W - 24);
      const h = Math.min(430 * u, H - VM.top - VM.bottom - 12);
      const x = W / 2 - w / 2, y = Math.max(VM.top + 4, (H - h) / 2);
      c.fillStyle = 'rgba(12,36,64,0.97)';
      rr(c, x, y, w, h, 10); c.fill();
      c.strokeStyle = PAL.ink; c.lineWidth = 2; c.stroke();
      c.strokeStyle = ink(0.3); c.lineWidth = 1;
      rr(c, x + 6, y + 6, w - 12, h - 12, 6); c.stroke();
      // grid inside
      c.save();
      rr(c, x + 6, y + 6, w - 12, h - 12, 6); c.clip();
      c.strokeStyle = ink(0.05);
      for (let gx = x; gx < x + w; gx += 16) { c.beginPath(); c.moveTo(gx, y); c.lineTo(gx, y + h); c.stroke(); }
      for (let gy = y; gy < y + h; gy += 16) { c.beginPath(); c.moveTo(x, gy); c.lineTo(x + w, gy); c.stroke(); }
      c.restore();
      const k = h / (430 * u); // vertical compression factor
      const yy = (v) => y + v * u * k;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = ink(0.6);
      c.font = `700 ${Math.round(11 * u)}px ${MONO}`;
      c.fillText('LAB REPORT No.080 · 实验报告', W / 2, yy(26));
      const wc = state.winner === 1 ? PAL.north : PAL.south;
      outlinedText(`结论: P${state.winner} 获胜!`, W / 2, yy(64), Math.round(32 * u), wc);
      c.fillStyle = PAL.white;
      c.font = `900 ${Math.round(26 * u)}px ${MONO}`;
      c.fillText(`${a.score} : ${b.score}`, W / 2, yy(104));
      const tot = a.possession + b.possession;
      const pa = tot > 0.01 ? Math.round((a.possession / tot) * 100) : 50;
      const rows = [
        ['斥力射门', a.shots, b.shots],
        ['抢断 / 扑救', `${a.steals} / ${a.saves}`, `${b.steals} / ${b.saves}`],
        ['冲撞成功', a.tackles, b.tackles],
        ['切换极性', a.flips, b.flips],
        ['线圈过载', a.overloads, b.overloads],
        ['控球率', `${pa}%`, `${100 - pa}%`],
      ];
      const c1 = x + w * 0.2, c2 = x + w * 0.55, c3 = x + w * 0.82;
      c.font = `900 ${Math.round(14 * u)}px ${FONT}`;
      c.fillStyle = PAL.northLite; c.fillText('P1', c2, yy(138));
      c.fillStyle = PAL.southLite; c.fillText('P2', c3, yy(138));
      c.strokeStyle = ink(0.35);
      c.beginPath(); c.moveTo(x + 24, yy(152)); c.lineTo(x + w - 24, yy(152)); c.stroke();
      rows.forEach(([label, v1, v2], i) => {
        const ry = yy(172 + i * 28);
        c.font = `700 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = ink(0.75); c.fillText(label, c1, ry);
        c.font = `800 ${Math.round(14 * u)}px ${MONO}`;
        c.fillStyle = PAL.white; c.fillText(String(v1), c2, ry); c.fillText(String(v2), c3, ry);
      });
      const bw = Math.min(250 * u, w - 40), bh = 44 * u * Math.max(0.8, k);
      const bx = W / 2 - bw / 2, by = y + h - bh - 18 * u * k;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      const ready = state.overGuard <= 0;
      c.fillStyle = ready ? PAL.north : 'rgba(249,115,22,0.4)';
      rr(c, bx, by, bw, bh, 8); c.fill();
      c.strokeStyle = PAL.white; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = PAL.white;
      c.font = `900 ${Math.round(15 * u)}px ${FONT}`;
      c.fillText('再来一局 (空格 / 回车)', W / 2, by + bh / 2);
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.fillStyle = PAL.paperDeep;
      c.fillRect(0, 0, W, H);
      c.save();
      if (state.shake > 0.3) c.translate(Math.sin((animT || 0) * 97.3) * 0.5 * state.shake, Math.cos((animT || 0) * 113.7) * 0.5 * state.shake);
      if (bgCanvas) c.drawImage(bgCanvas, 0, 0, W, H);
      c.save();
      c.translate(VM.ox, VM.oy);
      c.scale(VM.S, VM.S);
      drawGoalFlash();
      drawFields();
      drawBall();
      for (const p of state.players) drawPlayer(p);
      drawParticles();
      c.restore();
      drawCallouts();
      drawBanners();
      drawStamp();
      c.restore();
      drawScoreboard();
      drawBottomStrip();
      drawIntroCard();
      drawMatchOver();
    }

    // ---- Input wiring ----
    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    const TRACK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter']);
    ctx.onKey((e) => {
      const code = e.code;
      if (PREVENT.has(code) && e.preventDefault) e.preventDefault();
      if (TRACK.has(code)) held.add(code);
      if (e.repeat) return;
      if (!intro.dismissed) intro.dismissed = true;
      if (state.phase === 'matchover') {
        if ((code === 'Space' || code === 'Enter') && state.overGuard <= 0) resetMatch();
        return;
      }
      if (code === 'KeyF') flip(state.players[0]);
      else if (code === 'Enter') flip(state.players[1]);
    }, 'keydown');
    ctx.onKey((e) => { held.delete(e.code); }, 'keyup');

    const onPointerDown = (e) => {
      if (!intro.dismissed) intro.dismissed = true;
      if (state.phase !== 'matchover' || state.overGuard > 0) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize() || {};
      W = sz.w || view.w || W;
      H = sz.h || view.h || H;
      DPR = sz.dpr || view.dpr || DPR;
      computeView();
    });

    computeView();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        held.clear();
        bgCanvas = null;
      },
      restart() {
        resetMatch();
      },
    };
  },
};
