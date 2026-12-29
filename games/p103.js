// p103 - 拍卖行赝品师 (Forgery Auction Bluff)
// Visual Style: 巴洛克金箔画廊 (Baroque Gilt-Frame Gallery: velvet burgundy, espresso oak, burnished gold leaf)
// Palette: ['#3d0e18', '#1a110e', '#d9ad42', '#f3e7ce', '#1d3c66', '#246b4b']

export default {
  id: 'p103',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const DEFAULT_TARGET = 12;
    const PHASE_TIME = 9.0;

    const PAL = {
      oak: '#1a110e',
      oakLight: '#2c1d17',
      burgundy: '#3d0e18',
      burgundyBright: '#8c2238',
      gold: '#d9ad42',
      goldBright: '#f7d97e',
      goldDeep: '#8c6b1f',
      cream: '#f3e7ce',
      creamDim: '#cbbba0',
      sapphire: '#1d3c66',
      sapphireBright: '#3b73b9',
      emerald: '#246b4b',
      emeraldBright: '#38a169',
      uvPurple: '#a855f7',
      crimson: '#dc2626',
    };

    const ARTWORKS = [
      { id: 0, title: '《威尼斯星夜运河》', artist: '卡纳莱托学派', era: '1742', kind: 'canal' },
      { id: 1, title: '《绯红石榴与金杯》', artist: '佛兰德斯静物坊', era: '1668', kind: 'still' },
      { id: 2, title: '《黄金大帆船远航》', artist: '阿姆斯特丹画院', era: '1685', kind: 'galleon' },
      { id: 3, title: '《镀金太阳神面具》', artist: '巴洛克宫廷工坊', era: '1710', kind: 'mask' },
      { id: 4, title: '《翡翠孔雀花园》', artist: '凡尔赛织锦画师', era: '1729', kind: 'peacock' },
      { id: 5, title: '《月光哥特尖顶》', artist: '莱茵浪漫派', era: '1761', kind: 'cathedral' },
    ];

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let sellerButtons = [];
    let buyerButtons = [];
    let lastHud = '';

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    function sm(key, val, maxStep = 16, teleportReset = 200) {
      return ctx.smoothNet ? ctx.smoothNet(key, val, maxStep, teleportReset) : val;
    }

    function getTransform() {
      const s = Math.min(W / LW, H / LH);
      return { s, ox: (W - LW * s) * 0.5, oy: (H - LH * s) * 0.5 };
    }

    function sfxWaxStamp() {
      // Identical sound regardless of Authentic vs Fake so zero audio leak!
      ctx.audio.playNoise(0.08, 0.2, 600, 2600);
      ctx.audio.playTone(180, 0.1, 'triangle', 0.22, 95);
    }
    function sfxGavel() {
      ctx.audio.playNoise(0.11, 0.34, 240, 1800);
      ctx.audio.playTone(140, 0.14, 'sine', 0.32, 58);
    }
    function sfxUvScan() {
      ctx.audio.playTone(720, 0.24, 'sine', 0.16, 1180);
      ctx.audio.playNoise(0.14, 0.08, 2200, 6200);
    }
    function sfxBigWin() {
      [523, 659, 784, 1046].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.18, 'triangle', 0.2), i * 65);
      });
    }
    function sfxPenalty() {
      ctx.audio.playTone(260, 0.22, 'sawtooth', 0.2, 130);
      ctx.setTimeout(() => ctx.audio.playTone(195, 0.26, 'sawtooth', 0.22, 110), 120);
    }

    let state = null;

    function spawnBurst(x, y, color, count = 20) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 70 + Math.random() * 180;
        state.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 45,
          r: 2.5 + Math.random() * 4.5, color, life: 0.45 + Math.random() * 0.45, max: 0.9,
        });
      }
    }

    function startLot() {
      const seller = state.lot % 2 === 1 ? 1 : 2;
      const buyer = 3 - seller;
      const art = ARTWORKS[(state.lot - 1 + state.artSeed) % ARTWORKS.length];
      state.seller = seller;
      state.buyer = buyer;
      state.art = art;
      // Refresh 1 loupe charge every 2 lots for each player
      if (state.lot % 2 === 1) {
        state.loupes[1] = Math.min(2, state.loupes[1] + 1);
        state.loupes[2] = Math.min(2, state.loupes[2] + 1);
      }
      state.phase = 'prepare'; // 'prepare' | 'bid' | 'reveal' | 'matchover'
      state.phaseT = PHASE_TIME;
      state.sellerChoice = null; // 'realHigh' | 'fake' | 'realBait'
      state.buyerChoice = null; // 'buy' | 'pass' | 'callFake'
      state.uvHint = '';
      state.uvUsed = false;
      state.uvScanY = 0;
      state.uvScanning = false;
      state.sealAnim = 0;
      state.gavelAnim = 0;
      state.outcome = null;
      updateHud();
    }

    function resetMatch() {
      state = {
        lot: 1,
        artSeed: Math.floor(Math.random() * ARTWORKS.length),
        scores: { 1: 0, 2: 0 },
        loupes: { 1: 1, 2: 1 },
        stats: {
          1: { fakesCaught: 0, scamsLanded: 0, falseCalls: 0 },
          2: { fakesCaught: 0, scamsLanded: 0, falseCalls: 0 },
        },
        history: [],
        phase: 'prepare',
        phaseT: PHASE_TIME,
        time: 0,
        shake: 0,
        winner: 0,
        matchOverT: 0,
        seller: 1,
        buyer: 2,
        art: ARTWORKS[0],
        sellerChoice: null,
        buyerChoice: null,
        uvHint: '',
        uvUsed: false,
        uvScanY: 0,
        uvScanning: false,
        sealAnim: 0,
        gavelAnim: 0,
        outcome: null,
        particles: [],
      };
      lastHud = '';
      ctx.reportState('playing');
      ctx.reportScore(0);
      startLot();
    }

    function updateHud() {
      if (!state) return;
      const roleStr = `P${state.seller}画商 vs P${state.buyer}藏家`;
      const s = `P1 ${state.scores[1]} : ${state.scores[2]} P2 · 第${state.lot}件拍品 · ${roleStr} (先得${getTargetScore()}分)`;
      if (s !== lastHud) {
        lastHud = s;
        ctx.setHudInfo(s);
      }
    }

    function submitSellerChoice(choice) {
      if (!state || state.phase !== 'prepare') return;
      state.sellerChoice = choice;
      state.phase = 'bid';
      state.phaseT = PHASE_TIME + 1.5;
      state.sealAnim = 0.01;
      sfxWaxStamp();
      spawnBurst(640, 315, PAL.goldBright, 12);
    }

    function triggerLoupe() {
      if (!state || state.phase !== 'bid' || state.uvUsed) return;
      if (state.loupes[state.buyer] <= 0) return;
      state.loupes[state.buyer] -= 1;
      state.uvUsed = true;
      state.uvScanning = true;
      state.uvScanY = 0;
      sfxUvScan();

      const isFake = state.sellerChoice === 'fake';
      const accurate = Math.random() < 0.78;
      const readAsFake = accurate ? isFake : !isFake;
      state.uvHint = readAsFake
        ? '🔍 紫光初鉴：颜料边缘微泛现代荧光，疑似新仿!'
        : '🔍 紫光初鉴：底漆开片自然厚重，疑似古画真迹!';
    }

    function resolveLot(buyerAction) {
      if (!state || state.phase !== 'bid') return;
      state.buyerChoice = buyerAction;
      state.phase = 'reveal';
      state.phaseT = 2.9;
      state.gavelAnim = 0.01;
      state.uvScanning = buyerAction === 'callFake';
      state.uvScanY = 0;

      const sId = state.seller;
      const bId = state.buyer;
      const sc = state.sellerChoice;
      const isFake = sc === 'fake';

      let dSeller = 0;
      let dBuyer = 0;
      let title = '';
      let detail = '';
      let bannerCol = PAL.goldBright;

      if (buyerAction === 'callFake') {
        if (isFake) {
          dBuyer = 4;
          title = '🔨 识破赝品 · 双倍重罚!';
          detail = `P${bId} 当场揭穿高仿假画，赢得 +4 分!`;
          bannerCol = PAL.emeraldBright;
          state.stats[bId].fakesCaught += 1;
          sfxBigWin();
          state.shake = 13;
          spawnBurst(640, 310, PAL.emeraldBright, 28);
        } else {
          dSeller = sc === 'realBait' ? 4 : 3;
          title = '⚖️ 误指真迹 · 反赔画廊!';
          detail = sc === 'realBait'
            ? `P${sId} 低价诱饵成功！真迹遭冤，画商反赚 +${dSeller} 分!`
            : `此乃绝世真品！P${bId} 诬告赔付，画商 P${sId} +${dSeller} 分!`;
          bannerCol = PAL.crimson;
          state.stats[bId].falseCalls += 1;
          sfxPenalty();
          state.shake = 11;
          spawnBurst(640, 310, PAL.crimson, 24);
        }
      } else if (buyerAction === 'buy') {
        if (isFake) {
          dSeller = 3;
          title = '🎭 赝品高价成交!';
          detail = `P${bId} 花大价钱买下假画，画商 P${sId} 暗笑 +3 分!`;
          bannerCol = PAL.burgundyBright;
          state.stats[sId].scamsLanded += 1;
          sfxPenalty();
          state.shake = 8;
          spawnBurst(640, 310, PAL.gold, 22);
        } else {
          dBuyer = 3;
          dSeller = sc === 'realHigh' ? 1 : 0;
          title = '🖼️ 慧眼拍得真迹!';
          detail = sc === 'realHigh'
            ? `双方皆大欢喜：藏家 P${bId} +3 分，画商 P${sId} +1 分!`
            : `P${bId} 捡漏低价真迹 +3 分!`;
          bannerCol = PAL.goldBright;
          sfxGavel();
          spawnBurst(640, 310, PAL.goldBright, 24);
        }
      } else {
        // pass
        if (isFake) {
          dBuyer = 1;
          title = '🛡️ 谨慎放过假画!';
          detail = `P${bId} 识破风险果断流拍，稳拿 +1 分!`;
          bannerCol = PAL.sapphireBright;
          sfxGavel();
        } else {
          dSeller = 2;
          title = '📉 错失真迹流拍!';
          detail = `真品遭低估流拍，画商 P${sId} 抄底回收 +2 分!`;
          bannerCol = PAL.gold;
          sfxGavel();
        }
      }

      state.scores[sId] += dSeller;
      state.scores[bId] += dBuyer;
      state.outcome = {
        isFake, dSeller, dBuyer, title, detail, bannerCol,
        stampText: isFake ? '高仿赝品' : (sc === 'realBait' ? '真迹·诱饵' : '绝世真迹'),
      };
      state.history.push({
        lot: state.lot, seller: sId, buyer: bId, isFake, buyerAction, dSeller, dBuyer,
      });
      if (state.history.length > 8) state.history.shift();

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
      if (state.sealAnim > 0 && state.sealAnim < 1) state.sealAnim = Math.min(1, state.sealAnim + dt * 4.5);
      if (state.gavelAnim > 0 && state.gavelAnim < 1) state.gavelAnim = Math.min(1, state.gavelAnim + dt * 3.8);
      if (state.uvScanning) {
        state.uvScanY += dt * 1.4;
        if (state.uvScanY >= 1.2) state.uvScanning = false;
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }

      if (state.phase === 'prepare') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          const fallback = ['realHigh', 'fake', 'realBait'][Math.floor(Math.random() * 3)];
          submitSellerChoice(fallback);
        }
      } else if (state.phase === 'bid') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          resolveLot('pass');
        }
      } else if (state.phase === 'reveal') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          if (state.winner) {
            state.phase = 'matchover';
            state.matchOverT = 0;
            ctx.audio.sfx('win', 'default');
            ctx.reportState('won');
          } else {
            state.lot += 1;
            startLot();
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

    function drawProceduralMasterpiece(art, x, y, w, h) {
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();

      if (art.kind === 'canal') {
        const g = c.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#0f1c3f');
        g.addColorStop(0.55, '#1d3c66');
        g.addColorStop(1, '#0c2338');
        c.fillStyle = g;
        c.fillRect(x, y, w, h);
        // Moon + golden star swirls
        c.fillStyle = '#fde68a';
        c.beginPath();
        c.arc(x + w * 0.72, y + h * 0.25, 22, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(247, 217, 126, 0.45)';
        c.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          c.arc(x + w * (0.2 + i * 0.18), y + h * 0.28, 12 + i * 4, 0, Math.PI * 1.4);
          c.stroke();
        }
        // Palazzo silhouettes + water reflections
        c.fillStyle = '#1f161a';
        c.fillRect(x, y + h * 0.46, w * 0.36, h * 0.2);
        c.fillRect(x + w * 0.68, y + h * 0.42, w * 0.32, h * 0.24);
        c.fillStyle = 'rgba(247, 217, 126, 0.35)';
        for (let i = 0; i < 7; i++) {
          c.fillRect(x + w * 0.35 + Math.sin(i * 2) * 35, y + h * 0.68 + i * 10, 48 - i * 4, 3);
        }
      } else if (art.kind === 'still') {
        const g = c.createRadialGradient(x + w * 0.45, y + h * 0.4, 15, x + w * 0.5, y + h * 0.5, w * 0.7);
        g.addColorStop(0, '#4a251d');
        g.addColorStop(1, '#120a09');
        c.fillStyle = g;
        c.fillRect(x, y, w, h);
        c.fillStyle = '#2d1a14';
        c.fillRect(x, y + h * 0.68, w, h * 0.32);
        // Golden chalice
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.moveTo(x + w * 0.42, y + h * 0.34);
        c.lineTo(x + w * 0.66, y + h * 0.34);
        c.lineTo(x + w * 0.58, y + h * 0.54);
        c.lineTo(x + w * 0.5, y + h * 0.54);
        c.closePath();
        c.fill();
        c.fillRect(x + w * 0.51, y + h * 0.54, 12, 34);
        c.fillRect(x + w * 0.43, y + h * 0.66, 48, 8);
        // Crimson pomegranates
        c.fillStyle = '#9b1c2c';
        c.beginPath();
        c.arc(x + w * 0.34, y + h * 0.62, 26, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#c83745';
        c.beginPath();
        c.arc(x + w * 0.68, y + h * 0.64, 22, 0, Math.PI * 2);
        c.fill();
      } else if (art.kind === 'galleon') {
        const g = c.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#3a2d28');
        g.addColorStop(0.55, '#c48d48');
        g.addColorStop(1, '#193545');
        c.fillStyle = g;
        c.fillRect(x, y, w, h);
        // Sails
        c.fillStyle = '#f3e7ce';
        c.beginPath();
        c.moveTo(x + w * 0.48, y + h * 0.16);
        c.quadraticCurveTo(x + w * 0.72, y + h * 0.34, x + w * 0.5, y + h * 0.56);
        c.lineTo(x + w * 0.38, y + h * 0.56);
        c.closePath();
        c.fill();
        // Hull
        c.fillStyle = '#3c1e12';
        c.beginPath();
        c.moveTo(x + w * 0.24, y + h * 0.58);
        c.lineTo(x + w * 0.76, y + h * 0.58);
        c.lineTo(x + w * 0.68, y + h * 0.72);
        c.lineTo(x + w * 0.32, y + h * 0.72);
        c.closePath();
        c.fill();
      } else if (art.kind === 'mask') {
        c.fillStyle = '#230b14';
        c.fillRect(x, y, w, h);
        // Sunburst rays
        c.strokeStyle = 'rgba(217,173,66,0.45)';
        c.lineWidth = 4;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          c.beginPath();
          c.moveTo(x + w * 0.5, y + h * 0.5);
          c.lineTo(x + w * 0.5 + Math.cos(a) * 110, y + h * 0.5 + Math.sin(a) * 110);
          c.stroke();
        }
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.ellipse(x + w * 0.5, y + h * 0.5, 48, 62, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#1a110e';
        c.beginPath();
        c.ellipse(x + w * 0.42, y + h * 0.45, 9, 5, 0, 0, Math.PI * 2);
        c.ellipse(x + w * 0.58, y + h * 0.45, 9, 5, 0, 0, Math.PI * 2);
        c.fill();
      } else if (art.kind === 'peacock') {
        c.fillStyle = '#0f2b22';
        c.fillRect(x, y, w, h);
        for (let i = -3; i <= 3; i++) {
          const a = -Math.PI * 0.5 + i * 0.3;
          const fx = x + w * 0.5 + Math.cos(a) * 86;
          const fy = y + h * 0.68 + Math.sin(a) * 86;
          c.strokeStyle = '#2e856e';
          c.lineWidth = 4;
          c.beginPath();
          c.moveTo(x + w * 0.5, y + h * 0.68);
          c.lineTo(fx, fy);
          c.stroke();
          c.fillStyle = PAL.goldBright;
          c.beginPath();
          c.arc(fx, fy, 11, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#1d3c66';
          c.beginPath();
          c.arc(fx, fy, 6, 0, Math.PI * 2);
          c.fill();
        }
      } else {
        const g = c.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#161b33');
        g.addColorStop(1, '#3b2434');
        c.fillStyle = g;
        c.fillRect(x, y, w, h);
        c.fillStyle = '#f3e7ce';
        c.beginPath();
        c.arc(x + w * 0.5, y + h * 0.3, 32, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#141016';
        c.beginPath();
        c.moveTo(x + w * 0.25, y + h);
        c.lineTo(x + w * 0.36, y + h * 0.36);
        c.lineTo(x + w * 0.44, y + h * 0.54);
        c.lineTo(x + w * 0.5, y + h * 0.2);
        c.lineTo(x + w * 0.56, y + h * 0.54);
        c.lineTo(x + w * 0.64, y + h * 0.36);
        c.lineTo(x + w * 0.75, y + h);
        c.closePath();
        c.fill();
      }

      // Subtle antique oil-canvas craquelure varnish sheen
      c.fillStyle = 'rgba(243, 231, 206, 0.06)';
      c.fillRect(x, y, w, h);

      // UV scanline bar when inspecting or calling forgery!
      if (state.uvScanning) {
        const sy = sm('uvy', state.uvScanY, 0.12, 1.0) * h;
        const ug = c.createLinearGradient(x, y + sy - 24, x, y + sy + 24);
        ug.addColorStop(0, 'rgba(168, 85, 247, 0)');
        ug.addColorStop(0.5, 'rgba(168, 85, 247, 0.78)');
        ug.addColorStop(1, 'rgba(168, 85, 247, 0)');
        c.fillStyle = ug;
        c.fillRect(x, y + sy - 24, w, 48);
      }
      c.restore();
    }

    function drawBaroqueFrame() {
      const fx = 468;
      const fy = 152;
      const fw = 344;
      const fh = 256;

      // Velvet spotlight behind frame
      const sp = c.createRadialGradient(640, 280, 40, 640, 280, 320);
      sp.addColorStop(0, 'rgba(247, 217, 126, 0.22)');
      sp.addColorStop(1, 'rgba(61, 14, 24, 0)');
      c.fillStyle = sp;
      c.fillRect(280, 90, 720, 410);

      // Ornate gilt frame layers
      rr(fx - 22, fy - 22, fw + 44, fh + 44, 14);
      c.fillStyle = PAL.goldDeep;
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 3;
      c.stroke();

      rr(fx - 12, fy - 12, fw + 24, fh + 24, 8);
      c.fillStyle = PAL.gold;
      c.fill();
      c.strokeStyle = PAL.oak;
      c.lineWidth = 2;
      c.stroke();

      // Corner baroque medallions
      const corners = [
        [fx - 16, fy - 16], [fx + fw + 16, fy - 16],
        [fx - 16, fy + fh + 16], [fx + fw + 16, fy + fh + 16],
      ];
      for (const [cx, cy] of corners) {
        c.fillStyle = PAL.goldBright;
        c.beginPath();
        c.arc(cx, cy, 9, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = PAL.oak;
        c.lineWidth = 1.5;
        c.stroke();
      }

      drawProceduralMasterpiece(state.art, fx, fy, fw, fh);

      // Brass museum nameplate below frame
      rr(500, fy + fh + 28, 280, 50, 8);
      c.fillStyle = PAL.oakLight;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.goldBright;
      c.font = '900 16px "Songti SC", Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(state.art.title, 640, fy + fh + 46);
      c.fillStyle = PAL.creamDim;
      c.font = '700 12px "PingFang SC", sans-serif';
      c.fillText(`${state.art.artist} · ${state.art.era}`, 640, fy + fh + 66);

      // Sealed wax mark & displayed reserve price during bidding
      if (state.phase === 'bid') {
        const drop = sm('seal', state.sealAnim, 0.2, 1.0);
        const priceTag = state.sellerChoice === 'realHigh' ? '起拍价: $400 (稳健估价)' : '起拍价: $200 (神秘低价!)';
        rr(525, fy - 46, 230, 30, 15);
        c.fillStyle = state.sellerChoice === 'realHigh' ? PAL.sapphire : PAL.burgundyBright;
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '800 13px "PingFang SC", sans-serif';
        c.fillText(priceTag, 640, fy - 31);

        // Identical crimson wax seal (zero leak!)
        c.save();
        c.translate(fx + fw - 34, fy + fh - 34 - (1 - drop) * 35);
        c.fillStyle = '#991b1b';
        c.beginPath();
        c.arc(0, 0, 24, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = '900 13px serif';
        c.fillText('密印', 0, 1);
        c.restore();
      }

      // Reveal stamp across artwork
      if (state.phase === 'reveal' && state.outcome) {
        const gScale = lerp(1.5, 1.0, sm('gavel', state.gavelAnim, 0.2, 1.0));
        c.save();
        c.translate(640, 280);
        c.rotate(-0.14);
        c.scale(gScale, gScale);
        rr(-126, -34, 252, 68, 10);
        c.fillStyle = state.outcome.isFake ? 'rgba(220, 38, 38, 0.92)' : 'rgba(36, 107, 75, 0.92)';
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '900 28px "PingFang SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.outcome.stampText, 0, 1);
        c.restore();
      }
    }

    function drawRolePanels() {
      sellerButtons = [];
      buyerButtons = [];

      const drawPlayerColumn = (pid, bx) => {
        const isSeller = state.seller === pid;
        const isMyTurn = (state.phase === 'prepare' && isSeller) || (state.phase === 'bid' && !isSeller);
        const colMain = pid === 1 ? PAL.burgundyBright : PAL.sapphireBright;
        const keys = pid === 1
          ? { up: 'W', left: 'A', down: 'S', right: 'D', act: 'F' }
          : { up: 'I/↑', left: 'J/←', down: 'K/↓', right: 'L/→', act: 'O/回车' };

        rr(bx, 118, 316, 466, 14);
        c.fillStyle = isMyTurn ? 'rgba(44, 29, 23, 0.95)' : 'rgba(26, 17, 14, 0.72)';
        c.fill();
        c.strokeStyle = isMyTurn ? PAL.goldBright : 'rgba(217, 173, 66, 0.35)';
        c.lineWidth = isMyTurn ? 3 : 1.5;
        c.stroke();

        // Role badge
        rr(bx + 18, 134, 280, 42, 10);
        c.fillStyle = colMain;
        c.fill();
        c.fillStyle = PAL.cream;
        c.font = '900 17px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${pid} · ${isSeller ? '🎨 画商 (出画方)' : '🧐 藏家 (买画方)'}`, bx + 158, 155);

        // Score & loupe count
        c.fillStyle = PAL.goldBright;
        c.font = '900 26px monospace';
        c.fillText(`${state.scores[pid]} 分`, bx + 92, 206);
        c.fillStyle = PAL.creamDim;
        c.font = '700 14px "PingFang SC", sans-serif';
        c.fillText(`🔍 鉴宝镜 ×${state.loupes[pid]}`, bx + 228, 206);

        if (isSeller) {
          c.fillStyle = isMyTurn ? PAL.goldBright : PAL.creamDim;
          c.font = '800 14px "PingFang SC", sans-serif';
          c.fillText(isMyTurn ? '秘密盖章（单键盲选·无泄露）:' : (state.sellerChoice ? '已秘密封装画作！静候出价' : '等待开拍'), bx + 158, 246);

          const opts = [
            { id: 'realHigh', key: keys.up, title: '真品起拍 ($400)', sub: '成交+1 · 被诬告+3 · 流拍+2' },
            { id: 'fake', key: keys.down, title: '精心赝品 ($200)', sub: '骗买+3 · 被揭穿赔对手+4!' },
            { id: 'realBait', key: keys.right, title: '真品诱饵 ($200)', sub: '低价钓揭假! 被诬告暴赚+4!' },
          ];
          opts.forEach((opt, i) => {
            const by = 272 + i * 94;
            const rect = { x: bx + 20, y: by, w: 276, h: 78, choice: opt.id, side: pid };
            if (isMyTurn) sellerButtons.push(rect);
            rr(rect.x, rect.y, rect.w, rect.h, 10);
            c.fillStyle = isMyTurn ? 'rgba(61, 14, 24, 0.92)' : 'rgba(40, 28, 24, 0.45)';
            c.fill();
            c.strokeStyle = isMyTurn ? PAL.gold : 'rgba(217,173,66,0.22)';
            c.lineWidth = 1.8;
            c.stroke();

            // Key cap
            rr(rect.x + 12, rect.y + 18, 52, 42, 8);
            c.fillStyle = isMyTurn ? PAL.gold : '#4a3d35';
            c.fill();
            c.fillStyle = PAL.oak;
            c.font = '900 14px monospace';
            c.fillText(opt.key, rect.x + 38, rect.y + 39);

            c.fillStyle = isMyTurn ? PAL.cream : PAL.creamDim;
            c.font = '800 15px "PingFang SC", sans-serif';
            c.textAlign = 'left';
            c.fillText(opt.title, rect.x + 74, rect.y + 30);
            c.fillStyle = PAL.creamDim;
            c.font = '700 11.5px "PingFang SC", sans-serif';
            c.fillText(opt.sub, rect.x + 74, rect.y + 54);
            c.textAlign = 'center';
          });
        } else {
          c.fillStyle = isMyTurn ? PAL.goldBright : PAL.creamDim;
          c.font = '800 14px "PingFang SC", sans-serif';
          c.fillText(isMyTurn ? '观察估价与破绽 · 做出决断!' : '画商正在暗室秘密封印...', bx + 158, 246);

          const opts = [
            { id: 'buy', key: keys.up, title: '高价拍下画作', sub: '真品+3分 · 假画中招(对手+3)' },
            { id: 'pass', key: keys.left, title: '谨慎放手流拍', sub: '避开假画+1 · 放走真迹(对手+2)' },
            { id: 'callFake', key: keys.act, title: '🔨 拍桌揭穿赝品!', sub: '揭假双倍+4! 误指真迹赔+3~4!' },
            { id: 'loupe', key: keys.right, title: `🔍 紫光鉴宝 (余${state.loupes[pid]})`, sub: '78%准确率提前探测颜料荧光' },
          ];
          opts.forEach((opt, i) => {
            const by = 266 + i * 74;
            const disabled = !isMyTurn || (opt.id === 'loupe' && (state.uvUsed || state.loupes[pid] <= 0));
            const rect = { x: bx + 20, y: by, w: 276, h: 64, choice: opt.id, side: pid };
            if (!disabled) buyerButtons.push(rect);
            rr(rect.x, rect.y, rect.w, rect.h, 10);
            c.fillStyle = !disabled
              ? (opt.id === 'callFake' ? 'rgba(140, 34, 56, 0.92)' : 'rgba(29, 60, 102, 0.88)')
              : 'rgba(40, 28, 24, 0.45)';
            c.fill();
            c.strokeStyle = !disabled ? PAL.goldBright : 'rgba(217,173,66,0.2)';
            c.lineWidth = 1.6;
            c.stroke();

            rr(rect.x + 10, rect.y + 13, 56, 38, 8);
            c.fillStyle = !disabled ? PAL.goldBright : '#4a3d35';
            c.fill();
            c.fillStyle = PAL.oak;
            c.font = '900 12px monospace';
            c.fillText(opt.key, rect.x + 38, rect.y + 32);

            c.fillStyle = !disabled ? PAL.cream : PAL.creamDim;
            c.font = '800 14px "PingFang SC", sans-serif';
            c.textAlign = 'left';
            c.fillText(opt.title, rect.x + 74, rect.y + 24);
            c.fillStyle = PAL.creamDim;
            c.font = '700 11px "PingFang SC", sans-serif';
            c.fillText(opt.sub, rect.x + 74, rect.y + 46);
            c.textAlign = 'center';
          });
        }
      };

      drawPlayerColumn(1, 36);
      drawPlayerColumn(2, LW - 352);
    }

    function drawCenterInfoAndOverlays() {
      // Top gallery banner
      rr(LW * 0.5 - 230, 52, 460, 46, 12);
      c.fillStyle = PAL.oakLight;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.goldBright;
      c.font = '900 20px "Songti SC", Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const phaseTitle = state.phase === 'prepare'
        ? `暗室封签 · P${state.seller} 画商 (${Math.ceil(state.phaseT)}s)`
        : state.phase === 'bid'
          ? `举牌博弈 · P${state.buyer} 藏家 (${Math.ceil(state.phaseT)}s)`
          : '锤音落定 · 鉴定揭晓!';
      c.fillText(phaseTitle, LW * 0.5, 75);

      // UV Loupe clue banner below plaque
      if (state.uvHint && state.phase === 'bid') {
        rr(388, 502, 504, 38, 10);
        c.fillStyle = 'rgba(88, 28, 135, 0.88)';
        c.fill();
        c.strokeStyle = PAL.uvPurple;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '800 14px "PingFang SC", sans-serif';
        c.fillText(state.uvHint, 640, 521);
      }

      // Reveal outcome box
      if (state.phase === 'reveal' && state.outcome) {
        rr(378, 498, 524, 86, 12);
        c.fillStyle = 'rgba(26, 17, 14, 0.94)';
        c.fill();
        c.strokeStyle = state.outcome.bannerCol;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = state.outcome.bannerCol;
        c.font = '900 22px "PingFang SC", serif';
        c.fillText(state.outcome.title, 640, 526);
        c.fillStyle = PAL.cream;
        c.font = '700 15px "PingFang SC", sans-serif';
        c.fillText(state.outcome.detail, 640, 560);
      }

      // Auction ledger strip at bottom
      rr(36, 598, LW - 72, 62, 10);
      c.fillStyle = 'rgba(26, 17, 14, 0.85)';
      c.fill();
      c.strokeStyle = 'rgba(217, 173, 66, 0.45)';
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = PAL.gold;
      c.font = '800 13px "PingFang SC", sans-serif';
      c.textAlign = 'left';
      c.fillText('成交录:', 52, 629);
      state.history.forEach((h, i) => {
        const hx = 120 + i * 136;
        rr(hx, 608, 126, 42, 6);
        c.fillStyle = h.isFake ? 'rgba(140, 34, 56, 0.48)' : 'rgba(36, 107, 75, 0.42)';
        c.fill();
        c.fillStyle = PAL.cream;
        c.font = '700 11.5px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(`#${h.lot} ${h.isFake ? '赝品' : '真迹'}`, hx + 63, 622);
        c.fillStyle = PAL.goldBright;
        c.fillText(`P${h.seller}+${h.dSeller} / P${h.buyer}+${h.dBuyer}`, hx + 63, 639);
      });

      // Footer
      c.fillStyle = PAL.oak;
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.creamDim;
      c.font = '700 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText(`每轮互换画商与藏家 · 先达 ${getTargetScore()} 分夺冠!  P1: WASD+F  |  P2: IJKL/方向键+O/回车  |  支持分区点击`, LW * 0.5, LH - 22);

      // Match over modal
      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(14, 9, 7, 0.78)';
        c.fillRect(0, 0, LW, LH);
        const mw = 540;
        const mh = 345;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 18);
        c.fillStyle = PAL.oakLight;
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 3.5;
        c.stroke();

        c.fillStyle = PAL.goldBright;
        c.font = '900 34px "Songti SC", Georgia, serif';
        c.textAlign = 'center';
        c.fillText(`🏆 P${state.winner} 首席鉴画大亨!`, LW * 0.5, my + 66);
        c.fillStyle = PAL.cream;
        c.font = '900 34px monospace';
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, LW * 0.5, my + 118);

        c.font = '700 15px "PingFang SC", sans-serif';
        c.fillStyle = PAL.creamDim;
        c.fillText(`识破赝品: P1 ${state.stats[1].fakesCaught}  vs  P2 ${state.stats[2].fakesCaught}`, LW * 0.5, my + 168);
        c.fillText(`赝品脱手: P1 ${state.stats[1].scamsLanded}  vs  P2 ${state.stats[2].scamsLanded}`, LW * 0.5, my + 198);
        c.fillText(`诬告真迹: P1 ${state.stats[1].falseCalls}  vs  P2 ${state.stats[2].falseCalls}`, LW * 0.5, my + 228);

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 68;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = PAL.gold;
        c.fill();
        c.strokeStyle = PAL.cream;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.oak;
        c.font = '900 16px "PingFang SC", sans-serif';
        c.fillText('再来一局 (空格 / 回车)', LW * 0.5, by + bh * 0.5 + 1);
      }
    }

    function render() {
      if (!state) return;
      c.fillStyle = PAL.oak;
      c.fillRect(0, 0, W, H);
      const tf = getTransform();
      c.save();
      c.translate(tf.ox, tf.oy);
      c.scale(tf.s, tf.s);
      if (state.shake > 0.2) {
        c.translate(Math.sin(state.time * 79) * state.shake, Math.cos(state.time * 93) * state.shake);
      }

      // Velvet baroque wallpaper
      const bg = c.createLinearGradient(0, 0, 0, LH);
      bg.addColorStop(0, '#2a0a12');
      bg.addColorStop(0.5, PAL.burgundy);
      bg.addColorStop(1, '#1a090d');
      c.fillStyle = bg;
      c.fillRect(0, 0, LW, LH);

      // Vertical damask wall stripes
      c.fillStyle = 'rgba(217, 173, 66, 0.04)';
      for (let x = 0; x < LW; x += 64) c.fillRect(x, 0, 22, LH);

      drawBaroqueFrame();
      drawRolePanels();

      // Gold/confetti particles
      for (const p of state.particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      drawCenterInfoAndOverlays();
      c.restore();
    }

    function handlePlayerKey(pid, actionKey) {
      if (state.phase === 'prepare' && pid === state.seller) {
        if (actionKey === 'up') submitSellerChoice('realHigh');
        else if (actionKey === 'down') submitSellerChoice('fake');
        else if (actionKey === 'right') submitSellerChoice('realBait');
      } else if (state.phase === 'bid' && pid === state.buyer) {
        if (actionKey === 'up') resolveLot('buy');
        else if (actionKey === 'left') resolveLot('pass');
        else if (actionKey === 'act' || actionKey === 'down') resolveLot('callFake');
        else if (actionKey === 'right') triggerLoupe();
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
      // Strict P1 / P2 key separation
      if (e.code === 'KeyW') handlePlayerKey(1, 'up');
      else if (e.code === 'KeyS') handlePlayerKey(1, 'down');
      else if (e.code === 'KeyA') handlePlayerKey(1, 'left');
      else if (e.code === 'KeyD') handlePlayerKey(1, 'right');
      else if (e.code === 'KeyF' || e.code === 'Space') handlePlayerKey(1, 'act');
      else if (e.code === 'ArrowUp' || e.code === 'KeyI') handlePlayerKey(2, 'up');
      else if (e.code === 'ArrowDown' || e.code === 'KeyK') handlePlayerKey(2, 'down');
      else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') handlePlayerKey(2, 'left');
      else if (e.code === 'ArrowRight' || e.code === 'KeyL') handlePlayerKey(2, 'right');
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') handlePlayerKey(2, 'act');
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

      // Strictly enforce e.__arcadeSide so P1 cannot click P2's buttons (and vice versa)!
      const sideLock = e.__arcadeSide; // 'P1' | 'P2' | undefined (offline)
      const allowsSide = (pid) => !sideLock || (sideLock === 'P1' && pid === 1) || (sideLock === 'P2' && pid === 2);

      if (state.phase === 'prepare') {
        for (const b of sellerButtons) {
          if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h && allowsSide(b.side)) {
            submitSellerChoice(b.choice);
            return;
          }
        }
      } else if (state.phase === 'bid') {
        for (const b of buyerButtons) {
          if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h && allowsSide(b.side)) {
            if (b.choice === 'loupe') triggerLoupe();
            else resolveLot(b.choice);
            return;
          }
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
