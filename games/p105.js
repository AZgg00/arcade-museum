// p105 - 毒杯鸿门宴 (Poison Chalice Gambit)
// Visual Style: 宋代朱漆青瓷宴 (Song Dynasty Vermilion Lacquer Banquet: celadon cups, lacquer red, bronze gold)
// Palette: ['#8c1d18', '#240d0b', '#8ebdb0', '#cce8df', '#d4a84f', '#efe4cc']

export default {
  id: 'p105',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const DEFAULT_TARGET = 8;
    const CUP_SLOTS_X = [280, 460, 640, 820, 1000];
    const CUP_Y = 365;

    const PAL = {
      mahogany: '#240d0b',
      mahoganyDeep: '#160706',
      vermilion: '#8c1d18',
      vermilionBright: '#c53028',
      celadon: '#8ebdb0',
      celadonLight: '#cce8df',
      celadonDark: '#4f7d72',
      gold: '#d4a84f',
      goldBright: '#f5d27a',
      silk: '#efe4cc',
      silkDim: '#c2b398',
      wine: '#e11d48',
      antidote: '#22c55e',
      poison: '#9333ea',
      tea: '#eab308',
      p1: '#f43f5e',
      p2: '#38bdf8',
    };

    const LIQUIDS = {
      wine: { name: '御赐佳酿', short: '佳酿', color: PAL.wine, desc: '+2分' },
      poison: { name: '鹤顶红毒', short: '剧毒', color: PAL.poison, desc: '对手+3分!' },
      antidote: { name: '灵芝解药', short: '解药', color: PAL.antidote, desc: '+1分+护毒' },
      tea: { name: '龙井清茶', short: '清茶', color: PAL.tea, desc: '+1分' },
    };

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let actionButtons = [];
    let lastHud = '';

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    function sm(key, val, maxStep = 18, teleportReset = 220) {
      return ctx.smoothNet ? ctx.smoothNet(key, val, maxStep, teleportReset) : val;
    }

    function getTransform() {
      const s = Math.min(W / LW, H / LH);
      return { s, ox: (W - LW * s) * 0.5, oy: (H - LH * s) * 0.5 };
    }

    function sfxPorcelainClink() {
      ctx.audio.playTone(1380, 0.08, 'sine', 0.16, 1240);
      ctx.audio.playTone(2120, 0.06, 'triangle', 0.09);
    }
    function sfxPeekWhisper() {
      ctx.audio.playNoise(0.08, 0.1, 1800, 5200);
      ctx.audio.playTone(620, 0.1, 'sine', 0.12, 780);
    }
    function sfxToastClash() {
      ctx.audio.playTone(1046, 0.12, 'sine', 0.22);
      ctx.audio.playTone(1568, 0.16, 'triangle', 0.16);
      ctx.audio.playNoise(0.08, 0.14, 1400, 4800);
    }
    function sfxPoisonHit() {
      ctx.audio.playTone(220, 0.3, 'sawtooth', 0.22, 95);
      ctx.audio.playNoise(0.22, 0.26, 200, 1400);
    }
    function sfxWineCheers() {
      [523, 659, 784].forEach((f, i) => ctx.setTimeout(() => ctx.audio.playTone(f, 0.14, 'triangle', 0.18), i * 65));
    }

    let state = null;

    function shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    }

    function spawnSparks(x, y, color, count = 18) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 50 + Math.random() * 150;
        state.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
          r: 2.5 + Math.random() * 4, color, life: 0.45 + Math.random() * 0.45, max: 0.9,
        });
      }
    }

    function startRound() {
      const contents = shuffle(['wine', 'wine', 'poison', 'antidote', 'tea']);
      state.cups = contents.map((kind, slot) => ({
        id: slot,
        slot,
        kind,
        x: CUP_SLOTS_X[slot],
        y: CUP_Y,
        fromX: CUP_SLOTS_X[slot],
        toX: CUP_SLOTS_X[slot],
        arcSign: 0,
        animT: 1,
        feint: false,
        revealed: false,
      }));
      // 4 alternating prep turns: P1, P2, P1, P2 (starting player alternates each round)
      const first = state.round % 2 === 1 ? 1 : 2;
      state.prepOrder = [first, 3 - first, first, 3 - first];
      state.prepStep = 0;
      state.phase = 'prep'; // 'prep' | 'gambit' | 'reveal' | 'matchover'
      state.phaseT = 7.5;
      state.cursor = { 1: 1, 2: 3 };
      state.peekMsg = { 1: '', 2: '' };
      state.peekTimer = { 1: 0, 2: 0 };
      state.gambitLock = { 1: null, 2: null }; // { slot, mode: 'drink'|'toast' }
      state.outcome = null;
      state.bannerMsg = `第 ${state.round} 轮 · P${first} 先行暗探移杯`;
      sfxPorcelainClink();
      updateHud();
    }

    function resetMatch() {
      state = {
        round: 1,
        scores: { 1: 0, 2: 0 },
        shields: { 1: false, 2: false },
        stats: {
          1: { poisonedRival: 0, wineDrunk: 0, dodged: 0 },
          2: { poisonedRival: 0, wineDrunk: 0, dodged: 0 },
        },
        phase: 'prep',
        phaseT: 7.5,
        time: 0,
        shake: 0,
        winner: 0,
        matchOverT: 0,
        cups: [],
        prepOrder: [1, 2, 1, 2],
        prepStep: 0,
        cursor: { 1: 1, 2: 3 },
        peekMsg: { 1: '', 2: '' },
        peekTimer: { 1: 0, 2: 0 },
        gambitLock: { 1: null, 2: null },
        outcome: null,
        bannerMsg: '',
        particles: [],
      };
      lastHud = '';
      ctx.reportState('playing');
      ctx.reportScore(0);
      startRound();
    }

    function updateHud() {
      if (!state) return;
      const ph = state.phase === 'prep' ? '暗探移杯' : state.phase === 'gambit' ? '敬酒博弈' : '开盏揭晓';
      const s = `P1 ${state.scores[1]} : ${state.scores[2]} P2 · 第${state.round}轮·${ph} (先得${getTargetScore()}分)`;
      if (s !== lastHud) {
        lastHud = s;
        ctx.setHudInfo(s);
      }
    }

    function cupAtSlot(slot) {
      return state.cups.find((cp) => cp.slot === slot);
    }

    function advancePrepTurn() {
      state.prepStep += 1;
      if (state.prepStep >= state.prepOrder.length) {
        state.phase = 'gambit';
        state.phaseT = 9.5;
        state.bannerMsg = '双方同时举杯！选定青瓷杯，决定【自饮】或【敬对手】!';
        updateHud();
      } else {
        state.phaseT = 7.5;
        const nextP = state.prepOrder[state.prepStep];
        state.bannerMsg = `轮到 P${nextP} 行动 (${state.prepStep + 1}/4)：暗窥 / 移杯 / 虚晃`;
      }
    }

    function doPrepAction(pid, act) {
      if (state.phase !== 'prep') return;
      const curP = state.prepOrder[state.prepStep];
      if (pid !== curP) return;
      const slot = state.cursor[pid];
      const cupA = cupAtSlot(slot);
      const nextSlot = (slot + 1) % 5;
      const cupB = cupAtSlot(nextSlot);

      if (act === 'peek') {
        const info = LIQUIDS[cupA.kind];
        state.peekMsg[pid] = `第${slot + 1}杯: ${info.name} (${info.desc})`;
        state.peekTimer[pid] = 2.6;
        sfxPeekWhisper();
        spawnSparks(CUP_SLOTS_X[slot], CUP_Y - 35, PAL.goldBright, 8);
        advancePrepTurn();
      } else if (act === 'swap') {
        cupA.slot = nextSlot;
        cupB.slot = slot;
        cupA.fromX = cupA.x; cupA.toX = CUP_SLOTS_X[nextSlot]; cupA.arcSign = -1; cupA.animT = 0; cupA.feint = false;
        cupB.fromX = cupB.x; cupB.toX = CUP_SLOTS_X[slot]; cupB.arcSign = 1; cupB.animT = 0; cupB.feint = false;
        sfxPorcelainClink();
        state.bannerMsg = `P${pid} 交换了第 ${slot + 1} 杯与第 ${nextSlot + 1} 杯!`;
        advancePrepTurn();
      } else if (act === 'feint') {
        // Identical clink & lifting arc that returns cups to same slots!
        cupA.fromX = cupA.x; cupA.toX = CUP_SLOTS_X[nextSlot]; cupA.arcSign = -1; cupA.animT = 0; cupA.feint = true;
        cupB.fromX = cupB.x; cupB.toX = CUP_SLOTS_X[slot]; cupB.arcSign = 1; cupB.animT = 0; cupB.feint = true;
        sfxPorcelainClink();
        state.bannerMsg = `P${pid} 挥袖动杯 (${slot + 1}↔${nextSlot + 1})! 真移还是虚晃?`;
        advancePrepTurn();
      }
    }

    function lockGambit(pid, mode) {
      if (state.phase !== 'gambit') return;
      if (state.gambitLock[pid]) return;
      state.gambitLock[pid] = { slot: state.cursor[pid], mode };
      sfxPorcelainClink();
      if (state.gambitLock[1] && state.gambitLock[2]) {
        resolveGambit();
      }
    }

    function resolveGambit() {
      state.phase = 'reveal';
      state.phaseT = 3.2;
      const g1 = state.gambitLock[1];
      const g2 = state.gambitLock[2];

      let p1Cup = cupAtSlot(g1.slot);
      let p2Cup = cupAtSlot(g2.slot);
      let headline = '';

      if (g1.mode === 'toast' && g2.mode === 'toast') {
        const tmp = p1Cup; p1Cup = p2Cup; p2Cup = tmp;
        headline = '🥂 双双敬酒 · 交杯易盏!';
      } else if (g1.mode === 'toast' && g2.mode === 'drink') {
        const tmp = p1Cup; p1Cup = p2Cup; p2Cup = tmp;
        headline = `🍶 P1 盛情敬酒! 强制与 P2 换饮第 ${g1.slot + 1} 杯!`;
      } else if (g2.mode === 'toast' && g1.mode === 'drink') {
        const tmp = p1Cup; p1Cup = p2Cup; p2Cup = tmp;
        headline = `🍶 P2 盛情敬酒! 强制与 P1 换饮第 ${g2.slot + 1} 杯!`;
      } else {
        headline = '🍵 各自举杯自饮!';
      }

      for (const cp of state.cups) cp.revealed = true;
      sfxToastClash();

      const applyDrink = (drinker, cup) => {
        const rival = 3 - drinker;
        if (cup.kind === 'wine') {
          state.scores[drinker] += 2;
          state.stats[drinker].wineDrunk += 1;
          spawnSparks(cup.x, cup.y - 20, PAL.wine, 16);
          return `P${drinker}饮【佳酿】+2`;
        }
        if (cup.kind === 'tea') {
          state.scores[drinker] += 1;
          return `P${drinker}饮【清茶】+1`;
        }
        if (cup.kind === 'antidote') {
          state.scores[drinker] += 1;
          state.shields[drinker] = true;
          spawnSparks(cup.x, cup.y - 20, PAL.antidote, 16);
          return `P${drinker}饮【解药】+1&护毒`;
        }
        // Poison!
        if (state.shields[drinker]) {
          state.shields[drinker] = false;
          state.stats[drinker].dodged += 1;
          spawnSparks(cup.x, cup.y - 20, PAL.antidote, 20);
          return `P${drinker}饮【剧毒】灵芝解毒免伤!`;
        }
        state.scores[rival] += 3;
        state.stats[rival].poisonedRival += 1;
        state.shake = 14;
        sfxPoisonHit();
        spawnSparks(cup.x, cup.y - 20, PAL.poison, 28);
        return `P${drinker}中【鹤顶红】! P${rival}+3!`;
      };

      const r1 = applyDrink(1, p1Cup);
      const r2 = applyDrink(2, p2Cup);
      if (p1Cup.kind === 'wine' || p2Cup.kind === 'wine') sfxWineCheers();

      state.outcome = { headline, detail: `${r1}   |   ${r2}`, p1CupId: p1Cup.id, p2CupId: p2Cup.id };
      ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
      updateHud();

      const target = getTargetScore();
      if (state.scores[1] >= target || state.scores[2] >= target) {
        state.winner = state.scores[1] >= state.scores[2] ? 1 : 2;
      }
    }

    function update(dt) {
      if (!state) return;
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
      if (state.peekTimer[1] > 0) state.peekTimer[1] = Math.max(0, state.peekTimer[1] - dt);
      if (state.peekTimer[2] > 0) state.peekTimer[2] = Math.max(0, state.peekTimer[2] - dt);

      // Animate gliding celadon cups
      for (const cp of state.cups) {
        if (cp.animT < 1) {
          cp.animT = Math.min(1, cp.animT + dt * 2.4);
          const t = cp.animT;
          if (cp.feint) {
            // Moves halfway out then glides smoothly back!
            const backT = t < 0.5 ? t : (1 - t);
            cp.x = lerp(cp.fromX, cp.toX, backT * 0.85);
            cp.y = CUP_Y + Math.sin(t * Math.PI) * cp.arcSign * 56;
          } else {
            const ease = t * t * (3 - 2 * t);
            cp.x = lerp(cp.fromX, cp.toX, ease);
            cp.y = CUP_Y + Math.sin(t * Math.PI) * cp.arcSign * 60;
          }
        } else {
          cp.x = CUP_SLOTS_X[cp.slot];
          cp.y = CUP_Y;
        }
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 200 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }

      if (state.phase === 'prep') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          const curP = state.prepOrder[state.prepStep];
          doPrepAction(curP, 'swap');
        }
      } else if (state.phase === 'gambit') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          if (!state.gambitLock[1]) state.gambitLock[1] = { slot: state.cursor[1], mode: 'drink' };
          if (!state.gambitLock[2]) state.gambitLock[2] = { slot: state.cursor[2], mode: 'drink' };
          resolveGambit();
        }
      } else if (state.phase === 'reveal') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          if (state.winner) {
            state.phase = 'matchover';
            state.matchOverT = 0;
            ctx.audio.sfx('win', 'guzheng');
            ctx.reportState('won');
          } else {
            state.round += 1;
            startRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverT += dt;
      }
    }

    function rr(x, y, w, h, r) {
      const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
      c.beginPath();
      c.moveTo(x + rad, y);
      c.lineTo(x + w - rad, y);
      c.quadraticCurveTo(x + w, y, x + w, y + rad);
      c.lineTo(x + w, y + h - rad);
      c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      c.lineTo(x + rad, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - rad);
      c.lineTo(x, y + rad);
      c.quadraticCurveTo(x, y, x + rad, y);
      c.closePath();
    }

    function drawBanquetTable() {
      // Deep Song lacquer hall
      c.fillStyle = PAL.mahoganyDeep;
      c.fillRect(0, 0, LW, LH);

      // Warm silk lantern glow pools
      for (const lx of [220, 640, 1060]) {
        const lg = c.createRadialGradient(lx, 120, 20, lx, 220, 340);
        lg.addColorStop(0, 'rgba(245, 210, 122, 0.16)');
        lg.addColorStop(1, 'rgba(36, 13, 11, 0)');
        c.fillStyle = lg;
        c.fillRect(lx - 340, 0, 680, 560);
      }

      // Vermilion lacquer banquet table surface
      rr(92, 160, 1096, 360, 24);
      const tg = c.createLinearGradient(0, 160, 0, 520);
      tg.addColorStop(0, '#9c221c');
      tg.addColorStop(0.5, PAL.vermilion);
      tg.addColorStop(1, '#5d110e');
      c.fillStyle = tg;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 4;
      c.stroke();

      // Inner inlaid gold fretwork border
      rr(108, 176, 1064, 328, 16);
      c.strokeStyle = 'rgba(212, 168, 79, 0.5)';
      c.lineWidth = 1.5;
      c.stroke();

      // 5 Lacquer coasters
      const labels = ['一', '二', '三', '四', '五'];
      CUP_SLOTS_X.forEach((sx, idx) => {
        c.fillStyle = 'rgba(22, 7, 6, 0.42)';
        c.beginPath();
        c.ellipse(sx, CUP_Y + 42, 54, 18, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(212, 168, 79, 0.45)';
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = PAL.gold;
        c.font = '800 13px "Songti SC", serif';
        c.textAlign = 'center';
        c.fillText(`第${labels[idx]}盏`, sx, CUP_Y + 76);
      });
    }

    function drawCeladonCup(cp) {
      const cx = sm(`cup${cp.id}x`, cp.x, 18, 220);
      const cy = sm(`cup${cp.id}y`, cp.y, 18, 220);
      const liq = LIQUIDS[cp.kind];

      c.save();
      c.translate(cx, cy);

      // Soft shadow
      c.fillStyle = 'rgba(18, 5, 4, 0.4)';
      c.beginPath();
      c.ellipse(0, 40, 36, 12, 0, 0, Math.PI * 2);
      c.fill();

      // Delicate curling incense/tea steam
      c.strokeStyle = 'rgba(239, 228, 204, 0.25)';
      c.lineWidth = 2;
      c.beginPath();
      const sw = Math.sin(state.time * 2.4 + cp.id * 1.3) * 8;
      c.moveTo(0, -34);
      c.quadraticCurveTo(sw, -54, -sw * 0.6, -74);
      c.stroke();

      // Song Dynasty Ru-ware Celadon Goblet stem + lotus bowl
      c.fillStyle = PAL.celadonDark;
      c.beginPath();
      c.ellipse(0, 35, 22, 8, 0, 0, Math.PI * 2);
      c.fill();
      c.fillRect(-7, 14, 14, 22);

      const cg = c.createLinearGradient(-34, -24, 34, 22);
      cg.addColorStop(0, PAL.celadonLight);
      cg.addColorStop(0.5, PAL.celadon);
      cg.addColorStop(1, PAL.celadonDark);
      c.fillStyle = cg;
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-36, -24);
      c.quadraticCurveTo(-36, 20, 0, 22);
      c.quadraticCurveTo(36, 20, 36, -24);
      c.closePath();
      c.fill();
      c.stroke();

      // Rim opening (shows liquid ONLY on reveal!)
      c.fillStyle = cp.revealed ? liq.color : '#29453e';
      c.beginPath();
      c.ellipse(0, -24, 35, 11, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 1.6;
      c.stroke();

      // Porcelain glaze shine
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-22, -10);
      c.quadraticCurveTo(-20, 6, -10, 12);
      c.stroke();

      if (cp.revealed) {
        rr(-42, -74, 84, 28, 8);
        c.fillStyle = liq.color;
        c.fill();
        c.strokeStyle = PAL.silk;
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = PAL.silk;
        c.font = '900 13px "PingFang SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(liq.short, 0, -60);

        if (state.outcome && (state.outcome.p1CupId === cp.id || state.outcome.p2CupId === cp.id)) {
          const who = state.outcome.p1CupId === cp.id && state.outcome.p2CupId === cp.id
            ? 'P1&P2共饮' : state.outcome.p1CupId === cp.id ? 'P1 饮此盏' : 'P2 饮此盏';
          c.fillStyle = PAL.goldBright;
          c.font = '900 13px "PingFang SC", sans-serif';
          c.fillText(who, 0, -88);
        }
      }
      c.restore();
    }

    function drawCursorsAndControls() {
      actionButtons = [];

      // Player cup selection indicators
      const showP1Cur = (state.phase === 'prep' && state.prepOrder[state.prepStep] === 1) || (state.phase === 'gambit' && !state.gambitLock[1]);
      const showP2Cur = (state.phase === 'prep' && state.prepOrder[state.prepStep] === 2) || (state.phase === 'gambit' && !state.gambitLock[2]);

      if (showP1Cur) {
        const sx = CUP_SLOTS_X[state.cursor[1]];
        c.fillStyle = PAL.p1;
        c.beginPath();
        c.moveTo(sx, 232);
        c.lineTo(sx - 14, 210);
        c.lineTo(sx + 14, 210);
        c.closePath();
        c.fill();
        c.font = '900 14px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText('P1 选盏', sx, 200);
      }
      if (showP2Cur) {
        const sx = CUP_SLOTS_X[state.cursor[2]];
        c.fillStyle = PAL.p2;
        c.beginPath();
        c.moveTo(sx, 480);
        c.lineTo(sx - 14, 502);
        c.lineTo(sx + 14, 502);
        c.closePath();
        c.fill();
        c.font = '900 14px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText('P2 选盏', sx, 514);
      }

      // Bottom left (P1) & right (P2) banquet control cards
      const drawSidePanel = (pid, bx) => {
        const col = pid === 1 ? PAL.p1 : PAL.p2;
        const isPrepTurn = state.phase === 'prep' && state.prepOrder[state.prepStep] === pid;
        const isGambit = state.phase === 'gambit' && !state.gambitLock[pid];
        const active = isPrepTurn || isGambit;
        const keys = pid === 1
          ? { lr: 'A/D', up: 'W', act: 'F', down: 'S' }
          : { lr: 'J/L', up: 'I', act: 'O', down: 'K' };

        rr(bx, 536, 540, 128, 12);
        c.fillStyle = active ? 'rgba(42, 16, 13, 0.95)' : 'rgba(22, 7, 6, 0.72)';
        c.fill();
        c.strokeStyle = active ? col : 'rgba(212, 168, 79, 0.3)';
        c.lineWidth = active ? 2.8 : 1.5;
        c.stroke();

        c.fillStyle = col;
        c.font = '900 16px "PingFang SC", serif';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        const shieldTxt = state.shields[pid] ? '  🛡️解毒护体中' : '';
        c.fillText(`P${pid} · ${state.scores[pid]} 分${shieldTxt}`, bx + 18, 560);

        // Private peek memory note (fades out after 2.6s)
        if (state.peekTimer[pid] > 0 && state.peekMsg[pid]) {
          rr(bx + 215, 545, 310, 28, 6);
          c.fillStyle = 'rgba(212, 168, 79, 0.22)';
          c.fill();
          c.fillStyle = PAL.goldBright;
          c.font = '800 13px "PingFang SC", sans-serif';
          c.textAlign = 'center';
          c.fillText(`👁️ ${state.peekMsg[pid]}`, bx + 370, 559);
        } else if (state.phase === 'gambit' && state.gambitLock[pid]) {
          c.fillStyle = PAL.goldBright;
          c.font = '800 14px "PingFang SC", sans-serif';
          c.textAlign = 'right';
          c.fillText('✓ 已暗定举杯 · 静候对手', bx + 522, 560);
        }

        if (state.phase === 'prep') {
          const btns = [
            { act: 'peek', k: keys.up, label: '暗窥杯底' },
            { act: 'swap', k: keys.act, label: '移杯换位' },
            { act: 'feint', k: keys.down, label: '虚晃假换' },
          ];
          btns.forEach((b, i) => {
            const rx = bx + 16 + i * 172;
            const ry = 588;
            const rw = 160;
            const rh = 58;
            if (isPrepTurn) actionButtons.push({ x: rx, y: ry, w: rw, h: rh, side: pid, phase: 'prep', act: b.act });
            rr(rx, ry, rw, rh, 8);
            c.fillStyle = isPrepTurn ? 'rgba(140, 29, 24, 0.85)' : 'rgba(42, 20, 18, 0.4)';
            c.fill();
            c.strokeStyle = isPrepTurn ? PAL.gold : 'rgba(212,168,79,0.2)';
            c.lineWidth = 1.5;
            c.stroke();
            c.fillStyle = PAL.goldBright;
            c.font = '900 13px monospace';
            c.textAlign = 'center';
            c.fillText(`[${b.k}] ${b.label}`, rx + rw * 0.5, ry + rh * 0.5);
          });
        } else if (state.phase === 'gambit') {
          const btns = [
            { act: 'drink', k: `${keys.up}/${keys.act}`, label: '自饮此杯' },
            { act: 'toast', k: keys.down, label: '敬给对手 (强换!)' },
          ];
          btns.forEach((b, i) => {
            const rx = bx + 16 + i * 260;
            const ry = 588;
            const rw = 248;
            const rh = 58;
            if (isGambit) actionButtons.push({ x: rx, y: ry, w: rw, h: rh, side: pid, phase: 'gambit', act: b.act });
            rr(rx, ry, rw, rh, 8);
            c.fillStyle = isGambit ? (i === 1 ? 'rgba(147, 51, 234, 0.6)' : 'rgba(34, 197, 94, 0.35)') : 'rgba(42, 20, 18, 0.4)';
            c.fill();
            c.strokeStyle = isGambit ? PAL.goldBright : 'rgba(212,168,79,0.2)';
            c.lineWidth = 1.6;
            c.stroke();
            c.fillStyle = PAL.silk;
            c.font = '900 15px "PingFang SC", sans-serif';
            c.textAlign = 'center';
            c.fillText(`[${b.k}] ${b.label}`, rx + rw * 0.5, ry + rh * 0.5);
          });
        }
      };

      drawSidePanel(1, 92);
      drawSidePanel(2, 648);
    }

    function drawHudAndOverlays() {
      // Top banquet plaque
      rr(LW * 0.5 - 260, 50, 520, 48, 12);
      c.fillStyle = PAL.mahogany;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = PAL.goldBright;
      c.font = '900 20px "Songti SC", Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`毒杯鸿门宴 · P1 ${state.scores[1]} : ${state.scores[2]} P2`, LW * 0.5, 74);

      // Sub-banner instruction & timer
      rr(210, 108, 860, 38, 10);
      c.fillStyle = 'rgba(36, 13, 11, 0.9)';
      c.fill();
      c.strokeStyle = 'rgba(212, 168, 79, 0.55)';
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = PAL.silk;
      c.font = '800 15px "PingFang SC", sans-serif';
      const timerTxt = state.phase === 'reveal' ? '' : `  (${Math.ceil(state.phaseT)}s)`;
      c.fillText(`${state.bannerMsg}${timerTxt}`, LW * 0.5, 127);

      // Reveal outcome scroll
      if (state.phase === 'reveal' && state.outcome) {
        rr(250, 180, 780, 86, 12);
        c.fillStyle = 'rgba(22, 7, 6, 0.94)';
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = '900 22px "Songti SC", serif';
        c.fillText(state.outcome.headline, LW * 0.5, 208);
        c.fillStyle = PAL.silk;
        c.font = '800 16px "PingFang SC", sans-serif';
        c.fillText(state.outcome.detail, LW * 0.5, 244);
      }

      // Footer
      c.fillStyle = PAL.mahoganyDeep;
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.silkDim;
      c.font = '700 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('5盏青瓷含: 2佳酿(+2) · 1解药(+1&护毒) · 1清茶(+1) · 1鹤顶红(毒倒对手+3)   |   P1: A/D选杯+W/S/F   |   P2: J/L选杯+I/K/O', LW * 0.5, LH - 22);

      // Match over modal
      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(14, 4, 4, 0.8)';
        c.fillRect(0, 0, LW, LH);
        const mw = 520;
        const mh = 330;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 18);
        c.fillStyle = PAL.mahogany;
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 3.5;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = '900 32px "Songti SC", serif';
        c.fillText(`🏆 P${state.winner} 鸿门宴大胜!`, LW * 0.5, my + 70);
        c.fillStyle = PAL.silk;
        c.font = '900 34px monospace';
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, LW * 0.5, my + 122);
        c.fillStyle = PAL.silkDim;
        c.font = '700 15px "PingFang SC", sans-serif';
        c.fillText(`毒杀对手: P1 ${state.stats[1].poisonedRival}  vs  P2 ${state.stats[2].poisonedRival}`, LW * 0.5, my + 170);
        c.fillText(`痛饮佳酿: P1 ${state.stats[1].wineDrunk}  vs  P2 ${state.stats[2].wineDrunk}`, LW * 0.5, my + 202);

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 66;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = PAL.vermilionBright;
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.silk;
        c.font = '900 16px "PingFang SC", sans-serif';
        c.fillText('再来一局 (空格 / 回车)', LW * 0.5, by + bh * 0.5 + 1);
      }
    }

    function render() {
      if (!state) return;
      c.fillStyle = PAL.mahoganyDeep;
      c.fillRect(0, 0, W, H);
      const tf = getTransform();
      c.save();
      c.translate(tf.ox, tf.oy);
      c.scale(tf.s, tf.s);
      if (state.shake > 0.2) {
        c.translate(Math.sin(state.time * 79) * state.shake, Math.cos(state.time * 91) * state.shake);
      }

      drawBanquetTable();
      for (const cp of state.cups) drawCeladonCup(cp);
      drawCursorsAndControls();

      for (const p of state.particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      drawHudAndOverlays();
      c.restore();
    }

    function onPlayerCmd(pid, cmd) {
      if (state.phase === 'prep') {
        if (state.prepOrder[state.prepStep] !== pid) return;
        if (cmd === 'left') { state.cursor[pid] = (state.cursor[pid] + 4) % 5; ctx.audio.sfx('click', 'wood'); }
        else if (cmd === 'right') { state.cursor[pid] = (state.cursor[pid] + 1) % 5; ctx.audio.sfx('click', 'wood'); }
        else if (cmd === 'up') doPrepAction(pid, 'peek');
        else if (cmd === 'act') doPrepAction(pid, 'swap');
        else if (cmd === 'down') doPrepAction(pid, 'feint');
      } else if (state.phase === 'gambit') {
        if (state.gambitLock[pid]) return;
        if (cmd === 'left') { state.cursor[pid] = (state.cursor[pid] + 4) % 5; ctx.audio.sfx('click', 'wood'); }
        else if (cmd === 'right') { state.cursor[pid] = (state.cursor[pid] + 1) % 5; ctx.audio.sfx('click', 'wood'); }
        else if (cmd === 'up' || cmd === 'act') lockGambit(pid, 'drink');
        else if (cmd === 'down') lockGambit(pid, 'toast');
      }
    }

    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.repeat || !state) return;
      if (state.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyF' || e.code === 'KeyO') && state.matchOverT > 0.5) {
          resetMatch();
        }
        return;
      }
      if (e.code === 'KeyA') onPlayerCmd(1, 'left');
      else if (e.code === 'KeyD') onPlayerCmd(1, 'right');
      else if (e.code === 'KeyW') onPlayerCmd(1, 'up');
      else if (e.code === 'KeyS') onPlayerCmd(1, 'down');
      else if (e.code === 'KeyF' || e.code === 'Space') onPlayerCmd(1, 'act');
      else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') onPlayerCmd(2, 'left');
      else if (e.code === 'ArrowRight' || e.code === 'KeyL') onPlayerCmd(2, 'right');
      else if (e.code === 'ArrowUp' || e.code === 'KeyI') onPlayerCmd(2, 'up');
      else if (e.code === 'ArrowDown' || e.code === 'KeyK') onPlayerCmd(2, 'down');
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') onPlayerCmd(2, 'act');
    }, 'keydown');

    const onPointerDown = (e) => {
      if (!state) return;
      const rect = view.canvas.getBoundingClientRect();
      const tf = getTransform();
      const lx = (e.clientX - rect.left - tf.ox) / tf.s;
      const ly = (e.clientY - rect.top - tf.oy) / tf.s;

      if (state.phase === 'matchover' && state.matchOverT > 0.4) {
        const r = rematchRect;
        if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) resetMatch();
        return;
      }

      // Strict e.__arcadeSide enforcement!
      const sideLock = e.__arcadeSide;
      const allows = (pid) => !sideLock || (sideLock === 'P1' && pid === 1) || (sideLock === 'P2' && pid === 2);

      // Clicking a cup selects it for allowed player
      for (let i = 0; i < 5; i++) {
        if (Math.abs(lx - CUP_SLOTS_X[i]) < 52 && Math.abs(ly - CUP_Y) < 62) {
          if (state.phase === 'prep') {
            const curP = state.prepOrder[state.prepStep];
            if (allows(curP)) { state.cursor[curP] = i; ctx.audio.sfx('click', 'wood'); }
          } else if (state.phase === 'gambit') {
            if (sideLock === 'P1' && !state.gambitLock[1]) state.cursor[1] = i;
            else if (sideLock === 'P2' && !state.gambitLock[2]) state.cursor[2] = i;
            else if (!sideLock) {
              const targetPid = ly < CUP_Y ? 1 : 2;
              if (!state.gambitLock[targetPid]) state.cursor[targetPid] = i;
            }
          }
          return;
        }
      }

      for (const b of actionButtons) {
        if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h && allows(b.side)) {
          if (b.phase === 'prep') doPrepAction(b.side, b.act);
          else if (b.phase === 'gambit') lockGambit(b.side, b.act);
          return;
        }
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    resetMatch();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => {};
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
