// p109 - 盲盒卡车·超载走私 (Overload Smuggler Bluff)
// Visual Style: 复古美国66号公路过磅站 (Retro Americana Weigh-Station: sunset canyon, steel truss suspension bridge, neon sign)
// Palette: ['#e89c62', '#43324b', '#262930', '#f4ebd9', '#f59e0b', '#d93829', '#2a6f7f']

export default {
  id: 'p109',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const DEFAULT_TARGET = 12;
    const BRIDGE_Y = 415;

    const PAL = {
      skyTop: '#2d1e3e',
      skyMid: '#9a4654',
      skyLow: '#e89c62',
      canyon: '#43324b',
      canyonDark: '#261b2e',
      asphalt: '#262930',
      cream: '#f4ebd9',
      creamDim: '#c7baa2',
      amber: '#f59e0b',
      amberBright: '#fde047',
      crimson: '#d93829',
      teal: '#2a6f7f',
      tealBright: '#38bdf8',
      emerald: '#16a34a',
      gold: '#eab308',
      ink: '#17151a',
    };

    const MANIFESTS = {
      light: { id: 'light', name: '合规轻货 (6吨)', tons: 6, legal: true, sagVisual: 9, color: PAL.emerald, crateText: '6T SAFE' },
      medium: { id: 'medium', name: '满载压线 (10吨)', tons: 10, legal: true, sagVisual: 19, color: PAL.amber, crateText: '10T MAX' },
      overload: { id: 'overload', name: '超载金砖 (15吨)', tons: 15, legal: false, sagVisual: 23, color: PAL.crimson, crateText: '15T GOLD!' },
      decoy: { id: 'decoy', name: '弹簧空箱诱饵 (2吨)', tons: 2, legal: true, sagVisual: 20, color: PAL.tealBright, crateText: 'DECOY!' },
    };

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let smugglerBtns = [];
    let inspectorBtns = [];
    let lastHud = '';

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    function sm(key, val, maxStep = 16, teleportReset = 220) {
      return ctx.smoothNet ? ctx.smoothNet(key, val, maxStep, teleportReset) : val;
    }

    function getTransform() {
      const s = Math.min(W / LW, H / LH);
      return { s, ox: (W - LW * s) * 0.5, oy: (H - LH * s) * 0.5 };
    }

    function sfxTruckHorn() {
      ctx.audio.playTone(185, 0.22, 'sawtooth', 0.16, 180);
      ctx.audio.playTone(233, 0.22, 'sawtooth', 0.14, 228);
    }
    function sfxTarpSlam() {
      // Identical sound regardless of cargo choice!
      ctx.audio.playNoise(0.11, 0.2, 400, 2000);
      ctx.audio.playTone(145, 0.1, 'triangle', 0.2, 85);
    }
    function sfxBarrierBust() {
      ctx.audio.playNoise(0.16, 0.3, 250, 2400);
      ctx.audio.playTone(640, 0.12, 'square', 0.18, 420);
      ctx.setTimeout(() => ctx.audio.playTone(880, 0.18, 'square', 0.18), 95);
    }
    function sfxBridgeSnap() {
      ctx.audio.playNoise(0.45, 0.44, 60, 1400);
      ctx.audio.playTone(130, 0.4, 'sawtooth', 0.28, 38);
    }
    function sfxScalePing() {
      ctx.audio.playTone(880, 0.08, 'sine', 0.18, 1240);
      ctx.setTimeout(() => ctx.audio.playTone(1240, 0.1, 'triangle', 0.14), 70);
    }

    let state = null;

    function spawnSparks(x, y, color, count = 20) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 70 + Math.random() * 190;
        state.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 65,
          r: 2.5 + Math.random() * 4.5, color, life: 0.45 + Math.random() * 0.45, max: 0.9,
        });
      }
    }

    function startRun() {
      const smuggler = state.run % 2 === 1 ? 1 : 2;
      const inspector = 3 - smuggler;
      state.smuggler = smuggler;
      state.inspector = inspector;
      if (state.run % 2 === 1) {
        state.scans[1] = Math.min(2, state.scans[1] + 1);
        state.scans[2] = Math.min(2, state.scans[2] + 1);
      }
      state.phase = 'load'; // 'load' | 'inspect' | 'resolve' | 'matchover'
      state.phaseT = 9.0;
      state.cargo = null;
      state.inspAct = null;
      state.scanUsed = false;
      state.scanMsg = '';
      state.truckX = 160;
      state.truckY = BRIDGE_Y - 26;
      state.truckVy = 0;
      state.truckRot = 0;
      state.bridgeSag = 0;
      state.bridgeSnapped = false;
      state.tarpOpen = false;
      state.barrierDown = false;
      state.outcome = null;
      updateHud();
    }

    function resetMatch() {
      state = {
        run: 1,
        scores: { 1: 0, 2: 0 },
        scans: { 1: 1, 2: 1 },
        stats: {
          1: { smuggled: 0, busted: 0, snapped: 0 },
          2: { smuggled: 0, busted: 0, snapped: 0 },
        },
        phase: 'load',
        phaseT: 9.0,
        time: 0,
        shake: 0,
        winner: 0,
        matchOverT: 0,
        smuggler: 1,
        inspector: 2,
        cargo: null,
        inspAct: null,
        scanUsed: false,
        scanMsg: '',
        truckX: 160,
        truckY: BRIDGE_Y - 26,
        truckVy: 0,
        truckRot: 0,
        bridgeSag: 0,
        bridgeSnapped: false,
        tarpOpen: false,
        barrierDown: false,
        outcome: null,
        particles: [],
      };
      lastHud = '';
      ctx.reportState('playing');
      ctx.reportScore(0);
      startRun();
    }

    function updateHud() {
      if (!state) return;
      const txt = `P1 ${state.scores[1]} : ${state.scores[2]} P2 · 第${state.run}趟 P${state.smuggler}司机 vs P${state.inspector}稽查 (先得${getTargetScore()}分)`;
      if (txt !== lastHud) {
        lastHud = txt;
        ctx.setHudInfo(txt);
      }
    }

    function pickCargo(kind) {
      if (state.phase !== 'load') return;
      state.cargo = MANIFESTS[kind];
      state.phase = 'inspect';
      state.phaseT = 9.5;
      sfxTarpSlam();
      sfxTruckHorn();
      spawnSparks(220, BRIDGE_Y - 50, PAL.amber, 10);
    }

    function useAxleScan() {
      if (state.phase !== 'inspect' || state.scanUsed) return;
      if (state.scans[state.inspector] <= 0) return;
      state.scans[state.inspector] -= 1;
      state.scanUsed = true;
      sfxScalePing();

      const trueHeavy = state.cargo.id === 'overload' || state.cargo.id === 'medium';
      const accurate = Math.random() < 0.78;
      const readHeavy = accurate ? trueHeavy : !trueHeavy;
      state.scanMsg = readHeavy
        ? '📟 地磅速测反馈：桥索张力偏高，估重 9 ~ 16 吨!'
        : '📟 地磅速测反馈：车轴载荷偏轻，估重 2 ~ 9 吨!';
    }

    function resolveInspection(act) {
      if (state.phase !== 'inspect') return;
      state.inspAct = act;
      state.phase = 'resolve';
      state.phaseT = 3.1;

      const smId = state.smuggler;
      const inId = state.inspector;
      const cg = state.cargo;
      let dSm = 0;
      let dIn = 0;
      let title = '';
      let detail = '';
      let col = PAL.amberBright;

      if (act === 'inspect') {
        state.barrierDown = true;
        state.tarpOpen = true;
        if (cg.id === 'overload') {
          dIn = 4;
          title = '🚨 落杆开箱 · 查获超载金砖!';
          detail = `15吨违禁超载人赃并获! 稽查 P${inId} 赢得 +4 分!`;
          col = PAL.emerald;
          state.stats[inId].busted += 1;
          sfxBarrierBust();
          state.shake = 13;
          spawnSparks(640, BRIDGE_Y - 40, PAL.gold, 28);
        } else if (cg.id === 'decoy') {
          dSm = 4;
          title = '🤡 中计! 开箱竟是弹簧空箱!';
          detail = `P${smId} 诱饵计大获全胜! 稽查误拦赔付，司机暴赚 +4 分!`;
          col = PAL.tealBright;
          state.stats[smId].smuggled += 1;
          sfxBarrierBust();
          state.shake = 11;
          spawnSparks(640, BRIDGE_Y - 40, PAL.tealBright, 24);
        } else {
          dSm = cg.id === 'medium' ? 3 : 2;
          title = '📋 合法合规 · 误拦赔偿!';
          detail = `卡车载重 ${cg.tons}吨未超标! 司机 P${smId} 获赔 +${dSm} 分!`;
          col = PAL.amber;
          sfxTruckHorn();
        }
      } else {
        // Accept -> truck attempts to cross suspension bridge!
        state.tarpOpen = true;
        if (cg.id === 'overload') {
          const snaps = Math.random() < 0.3;
          if (snaps) {
            state.bridgeSnapped = true;
            dIn = 2;
            title = '💥 超载压断吊桥! 货车坠谷!';
            detail = `15吨严重超载扯断钢索! 稽查 P${inId} 捡漏 +2 分!`;
            col = PAL.crimson;
            state.stats[smId].snapped += 1;
            sfxBridgeSnap();
            state.shake = 18;
            spawnSparks(640, BRIDGE_Y, PAL.crimson, 32);
          } else {
            dSm = 4;
            title = '💰 惊险过桥 · 超载走私成功!';
            detail = `吊桥吱呀作响竟扛住了! 司机 P${smId} 走私暴赚 +4 分!`;
            col = PAL.gold;
            state.stats[smId].smuggled += 1;
            sfxTruckHorn();
            spawnSparks(920, BRIDGE_Y - 30, PAL.gold, 26);
          }
        } else if (cg.id === 'decoy') {
          dSm = 1;
          dIn = 1;
          title = '💨 放行空箱 · 双方各得 +1 分';
          detail = '稽查识破诱饵未上当，司机顺利过站!';
          col = PAL.cream;
          sfxTruckHorn();
        } else {
          dSm = cg.id === 'medium' ? 3 : 2;
          title = `🚚 ${cg.name} 顺利过桥!`;
          detail = `合法货运安全抵达，司机 P${smId} 稳赚 +${dSm} 分!`;
          col = PAL.emerald;
          state.stats[smId].smuggled += 1;
          sfxTruckHorn();
        }
      }

      state.scores[smId] += dSm;
      state.scores[inId] += dIn;
      state.outcome = { title, detail, col, dSm, dIn };
      ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
      updateHud();

      const tgt = getTargetScore();
      if (state.scores[1] >= tgt || state.scores[2] >= tgt) {
        state.winner = state.scores[1] >= state.scores[2] ? 1 : 2;
      }
    }

    function update(dt) {
      if (!state) return;
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }

      if (state.phase === 'load') {
        state.truckX = lerp(state.truckX, 190, clamp(dt * 6, 0, 1));
        state.bridgeSag = lerp(state.bridgeSag, 0, clamp(dt * 5, 0, 1));
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          const keys = ['light', 'medium', 'overload', 'decoy'];
          pickCargo(keys[Math.floor(Math.random() * keys.length)]);
        }
      } else if (state.phase === 'inspect') {
        // Truck rolls halfway onto suspension bridge & cables sag with subtle rattle!
        state.truckX = lerp(state.truckX, 620, clamp(dt * 2.8, 0, 1));
        const targetSag = state.cargo ? state.cargo.sagVisual : 12;
        const rattle = state.cargo && (state.cargo.id === 'overload' || state.cargo.id === 'decoy')
          ? Math.sin(state.time * 24) * 2.4 : Math.sin(state.time * 8) * 0.7;
        state.bridgeSag = lerp(state.bridgeSag, targetSag + rattle, clamp(dt * 5, 0, 1));
        state.truckY = BRIDGE_Y - 26 + state.bridgeSag * 0.85;
        state.phaseT -= dt;
        if (state.phaseT <= 0) resolveInspection('accept');
      } else if (state.phase === 'resolve') {
        if (state.bridgeSnapped) {
          state.truckVy += 520 * dt;
          state.truckY += state.truckVy * dt;
          state.truckRot += 1.4 * dt;
          state.bridgeSag = lerp(state.bridgeSag, 95, clamp(dt * 4, 0, 1));
        } else if (state.inspAct === 'accept') {
          state.truckX += 260 * dt;
          const onBridge = clamp(1 - Math.abs(state.truckX - 640) / 360, 0, 1);
          state.bridgeSag = lerp(state.bridgeSag, (state.cargo?.sagVisual || 10) * onBridge, clamp(dt * 6, 0, 1));
          state.truckY = BRIDGE_Y - 26 + state.bridgeSag * 0.85;
        }
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          if (state.winner) {
            state.phase = 'matchover';
            state.matchOverT = 0;
            ctx.audio.sfx('win', 'default');
            ctx.reportState('won');
          } else {
            state.run += 1;
            startRun();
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

    function drawCanyonAndBridge() {
      // Sunset highway sky gradient
      const sky = c.createLinearGradient(0, 0, 0, BRIDGE_Y + 90);
      sky.addColorStop(0, PAL.skyTop);
      sky.addColorStop(0.55, PAL.skyMid);
      sky.addColorStop(1, PAL.skyLow);
      c.fillStyle = sky;
      c.fillRect(0, 0, LW, LH);

      // Setting sun
      c.fillStyle = 'rgba(253, 224, 71, 0.35)';
      c.beginPath();
      c.arc(640, 290, 95, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(640, 290, 62, 0, Math.PI * 2);
      c.fill();

      // Canyon red-rock silhouettes
      c.fillStyle = PAL.canyon;
      c.beginPath();
      c.moveTo(0, LH);
      c.lineTo(0, BRIDGE_Y);
      c.lineTo(295, BRIDGE_Y);
      c.lineTo(360, 560);
      c.lineTo(520, 620);
      c.lineTo(760, 620);
      c.lineTo(920, 560);
      c.lineTo(985, BRIDGE_Y);
      c.lineTo(LW, BRIDGE_Y);
      c.lineTo(LW, LH);
      c.closePath();
      c.fill();

      // Canyon river foam below
      c.fillStyle = PAL.canyonDark;
      c.fillRect(320, 540, 640, 180);

      // Twin steel suspension towers
      for (const tx of [310, 970]) {
        c.fillStyle = PAL.teal;
        c.fillRect(tx - 14, 215, 28, BRIDGE_Y - 215 + 90);
        c.strokeStyle = PAL.cream;
        c.lineWidth = 2;
        c.strokeRect(tx - 14, 215, 28, BRIDGE_Y - 215 + 90);
        // Warning beacon on top
        c.fillStyle = Math.floor(state.time * 3) % 2 === 0 ? PAL.crimson : PAL.amber;
        c.beginPath();
        c.arc(tx, 208, 6, 0, Math.PI * 2);
        c.fill();
      }

      // Main suspension cables + vertical hangers
      const sag = sm('sag', state.bridgeSag, 8, 90);
      c.strokeStyle = PAL.cream;
      c.lineWidth = 3.5;
      if (!state.bridgeSnapped) {
        c.beginPath();
        c.moveTo(310, 226);
        c.quadraticCurveTo(640, 355 + sag * 1.4, 970, 226);
        c.stroke();

        // Vertical steel suspenders
        c.strokeStyle = 'rgba(244, 235, 217, 0.45)';
        c.lineWidth = 1.6;
        for (let i = 1; i < 12; i++) {
          const t = i / 12;
          const hx = lerp(310, 970, t);
          const cableY = (1 - t) * (1 - t) * 226 + 2 * (1 - t) * t * (355 + sag * 1.4) + t * t * 226;
          const deckY = BRIDGE_Y + Math.sin(t * Math.PI) * sag;
          c.beginPath();
          c.moveTo(hx, cableY);
          c.lineTo(hx, deckY);
          c.stroke();
        }
      }

      // Left & right approach highway decks
      c.fillStyle = PAL.asphalt;
      c.fillRect(0, BRIDGE_Y, 310, 24);
      c.fillRect(970, BRIDGE_Y, LW - 970, 24);

      // Center suspension deck (curves smoothly with sag, or splits on SNAP!)
      if (!state.bridgeSnapped) {
        c.strokeStyle = PAL.asphalt;
        c.lineWidth = 22;
        c.beginPath();
        c.moveTo(310, BRIDGE_Y + 11);
        c.quadraticCurveTo(640, BRIDGE_Y + 11 + sag * 1.5, 970, BRIDGE_Y + 11);
        c.stroke();
        c.strokeStyle = PAL.amber;
        c.lineWidth = 2.5;
        c.setLineDash([16, 12]);
        c.beginPath();
        c.moveTo(310, BRIDGE_Y + 11);
        c.quadraticCurveTo(640, BRIDGE_Y + 11 + sag * 1.5, 970, BRIDGE_Y + 11);
        c.stroke();
        c.setLineDash([]);
      } else {
        // Snapped hanging bridge halves
        c.strokeStyle = PAL.asphalt;
        c.lineWidth = 20;
        c.beginPath();
        c.moveTo(310, BRIDGE_Y + 11); c.lineTo(540, BRIDGE_Y + 125);
        c.moveTo(970, BRIDGE_Y + 11); c.lineTo(740, BRIDGE_Y + 125);
        c.stroke();
      }

      // Retro Weigh-Station Neon Sign + Barrier Boom on right approach
      rr(995, 295, 235, 68, 10);
      c.fillStyle = '#1f232c';
      c.fill();
      c.strokeStyle = PAL.amber;
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = PAL.amberBright;
      c.font = '900 16px monospace';
      c.textAlign = 'center';
      c.fillText('WEIGH STATION', 1112, 320);
      c.fillStyle = PAL.crimson;
      c.font = '900 15px "PingFang SC", sans-serif';
      c.fillText('限重 10 吨 · 违者重罚', 1112, 346);

      // Barrier boom
      c.save();
      c.translate(972, BRIDGE_Y - 10);
      c.rotate(state.barrierDown ? -0.04 : -1.35);
      c.fillStyle = PAL.crimson;
      c.fillRect(-130, -6, 130, 12);
      c.fillStyle = PAL.cream;
      for (let bx = -120; bx < 0; bx += 28) c.fillRect(bx, -6, 12, 12);
      c.restore();
    }

    function drawTruck() {
      const tx = sm('trkX', state.truckX, 18, 260);
      const ty = sm('trkY', state.truckY, 18, 260);
      c.save();
      c.translate(tx, ty);
      c.rotate(state.truckRot);

      // Trailer flatbed
      c.fillStyle = '#334155';
      rr(-105, -14, 152, 18, 4);
      c.fill();
      c.strokeStyle = PAL.cream;
      c.lineWidth = 1.5;
      c.stroke();

      // Cargo under opaque canvas tarp (or revealed!)
      if (state.cargo) {
        if (state.tarpOpen) {
          // Revealed cargo crates!
          for (let i = 0; i < 3; i++) {
            const cx = -96 + i * 46;
            rr(cx, -54, 40, 40, 5);
            c.fillStyle = state.cargo.color;
            c.fill();
            c.strokeStyle = PAL.ink;
            c.lineWidth = 2;
            c.stroke();
          }
          c.fillStyle = PAL.cream;
          c.font = '900 13px monospace';
          c.textAlign = 'center';
          c.fillText(state.cargo.crateText, -32, -62);
        } else {
          // Opaque olive-canvas blind-box tarp (100% identical silhouette!)
          rr(-100, -58, 142, 46, 8);
          c.fillStyle = '#5c5346';
          c.fill();
          c.strokeStyle = PAL.creamDim;
          c.lineWidth = 2;
          c.stroke();
          c.fillStyle = PAL.amberBright;
          c.font = '900 18px "PingFang SC", monospace';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('??? 盲盒货厢 ???', -29, -35);
        }
      }

      // Retro American Big-Rig Chrome Cab
      rr(50, -52, 54, 56, 8);
      c.fillStyle = state.smuggler === 1 ? PAL.crimson : PAL.teal;
      c.fill();
      c.strokeStyle = PAL.cream;
      c.lineWidth = 2;
      c.stroke();
      // Windshield + exhaust pipe
      c.fillStyle = '#bae6fd';
      rr(72, -44, 26, 20, 4);
      c.fill();
      c.fillStyle = PAL.cream;
      c.fillRect(46, -68, 6, 36);

      // Wheels
      for (const wx of [-84, -56, 64, 90]) {
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.arc(wx, 12, 13, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.creamDim;
        c.beginPath();
        c.arc(wx, 12, 5.5, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawControlsAndHud() {
      smugglerBtns = [];
      inspectorBtns = [];

      // Top highway scoreboard
      rr(86, 52, 260, 40, 10);
      c.fillStyle = state.smuggler === 1 ? 'rgba(217, 56, 41, 0.9)' : 'rgba(42, 111, 127, 0.9)';
      c.fill();
      c.fillStyle = PAL.cream;
      c.font = '900 15px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`P1 (${state.smuggler === 1 ? '走私司机' : '过磅稽查'}) · ${state.scores[1]} 分`, 216, 72);

      rr(LW - 346, 52, 260, 40, 10);
      c.fillStyle = state.smuggler === 2 ? 'rgba(217, 56, 41, 0.9)' : 'rgba(42, 111, 127, 0.9)';
      c.fill();
      c.fillStyle = PAL.cream;
      c.fillText(`P2 (${state.smuggler === 2 ? '走私司机' : '过磅稽查'}) · ${state.scores[2]} 分`, LW - 216, 72);

      rr(380, 50, 520, 44, 12);
      c.fillStyle = 'rgba(23, 21, 26, 0.9)';
      c.fill();
      c.strokeStyle = PAL.amber;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.amberBright;
      c.font = '900 18px "PingFang SC", sans-serif';
      const phTitle = state.phase === 'load'
        ? `第 ${state.run} 趟 · P${state.smuggler} 司机暗装货厢 (${Math.ceil(state.phaseT)}s)`
        : state.phase === 'inspect'
          ? `货车上桥! P${state.inspector} 稽查抉择 (${Math.ceil(state.phaseT)}s)`
          : '过磅揭晓!';
      c.fillText(phTitle, 640, 72);

      // Scan hint banner
      if (state.scanMsg && state.phase === 'inspect') {
        rr(350, 106, 580, 36, 10);
        c.fillStyle = 'rgba(42, 111, 127, 0.92)';
        c.fill();
        c.strokeStyle = PAL.amberBright;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '800 14px "PingFang SC", sans-serif';
        c.fillText(state.scanMsg, 640, 124);
      }

      // Resolve outcome banner
      if (state.phase === 'resolve' && state.outcome) {
        rr(310, 110, 660, 88, 14);
        c.fillStyle = 'rgba(23, 21, 26, 0.94)';
        c.fill();
        c.strokeStyle = state.outcome.col;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = state.outcome.col;
        c.font = '900 24px "PingFang SC", sans-serif';
        c.fillText(state.outcome.title, 640, 138);
        c.fillStyle = PAL.cream;
        c.font = '800 16px "PingFang SC", sans-serif';
        c.fillText(state.outcome.detail, 640, 174);
      }

      // Bottom split action deck: Left = P1, Right = P2
      const drawDeck = (pid, bx) => {
        const isSmug = state.smuggler === pid;
        const active = (state.phase === 'load' && isSmug) || (state.phase === 'inspect' && !isSmug);
        const k = pid === 1
          ? { up: 'W', left: 'A', down: 'S', right: 'D', act: 'F' }
          : { up: 'I/↑', left: 'J/←', down: 'K/↓', right: 'L/→', act: 'O/回车' };

        rr(bx, 502, 576, 162, 14);
        c.fillStyle = active ? 'rgba(28, 25, 34, 0.96)' : 'rgba(20, 18, 24, 0.72)';
        c.fill();
        c.strokeStyle = active ? PAL.amberBright : 'rgba(244, 235, 217, 0.25)';
        c.lineWidth = active ? 3 : 1.5;
        c.stroke();

        c.fillStyle = active ? PAL.amberBright : PAL.creamDim;
        c.font = '800 14px "PingFang SC", sans-serif';
        c.textAlign = 'left';
        c.fillText(
          `P${pid} · ${isSmug ? '🚚 司机装货 (盲按单键·不暴露)' : `👮 稽查决断 (地磅速测余 ${state.scans[pid]} 次)`}`,
          bx + 18, 524
        );

        if (isSmug) {
          const opts = [
            { id: 'light', key: k.up, title: '轻货 6T', sub: '安全+2 · 误拦+2' },
            { id: 'medium', key: k.right, title: '满载 10T', sub: '压线+3 · 误拦+3' },
            { id: 'overload', key: k.left, title: '超载 15T!', sub: '过桥+4 · 断桥/被查惨!' },
            { id: 'decoy', key: k.down, title: '空箱诱饵 2T', sub: '钓开箱暴赚+4!' },
          ];
          opts.forEach((o, i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const rx = bx + 16 + col * 276;
            const ry = 542 + row * 56;
            const rw = 266;
            const rh = 48;
            if (active) smugglerBtns.push({ x: rx, y: ry, w: rw, h: rh, side: pid, kind: o.id });
            rr(rx, ry, rw, rh, 8);
            c.fillStyle = active ? 'rgba(67, 50, 75, 0.92)' : 'rgba(38, 41, 48, 0.45)';
            c.fill();
            c.strokeStyle = active ? PAL.amber : 'rgba(244,235,217,0.2)';
            c.lineWidth = 1.5;
            c.stroke();
            c.fillStyle = PAL.amberBright;
            c.font = '900 13px monospace';
            c.textAlign = 'left';
            c.fillText(`[${o.key}] ${o.title}`, rx + 10, ry + 17);
            c.fillStyle = PAL.creamDim;
            c.font = '700 11px "PingFang SC", sans-serif';
            c.fillText(o.sub, rx + 10, ry + 36);
          });
        } else {
          const opts = [
            { id: 'accept', key: k.up, title: '🟢 抬杆放行', sub: '放走轻/重货 · 赌超载断桥!' },
            { id: 'inspect', key: k.act, title: '🚨 落杆开箱稽查!', sub: '抓超载+4 · 误拦赔2~4!' },
            { id: 'scan', key: k.down, title: `📟 地磅速测 (${state.scans[pid]})`, sub: '78%精度估算桥索载荷' },
          ];
          opts.forEach((o, i) => {
            const rx = bx + 16 + i * 184;
            const ry = 546;
            const rw = 176;
            const rh = 102;
            const disabled = !active || (o.id === 'scan' && (state.scanUsed || state.scans[pid] <= 0));
            if (!disabled) inspectorBtns.push({ x: rx, y: ry, w: rw, h: rh, side: pid, act: o.id });
            rr(rx, ry, rw, rh, 10);
            c.fillStyle = !disabled
              ? (o.id === 'inspect' ? 'rgba(217, 56, 41, 0.85)' : o.id === 'accept' ? 'rgba(22, 163, 74, 0.72)' : 'rgba(42, 111, 127, 0.85)')
              : 'rgba(38, 41, 48, 0.45)';
            c.fill();
            c.strokeStyle = !disabled ? PAL.amberBright : 'rgba(244,235,217,0.2)';
            c.lineWidth = 1.6;
            c.stroke();
            c.fillStyle = PAL.amberBright;
            c.font = '900 13px monospace';
            c.textAlign = 'center';
            c.fillText(`[${o.key}]`, rx + rw * 0.5, ry + 24);
            c.fillStyle = PAL.cream;
            c.font = '900 14px "PingFang SC", sans-serif';
            c.fillText(o.title, rx + rw * 0.5, ry + 54);
            c.fillStyle = PAL.creamDim;
            c.font = '700 10.5px "PingFang SC", sans-serif';
            c.fillText(o.sub, rx + rw * 0.5, ry + 82);
          });
        }
      };

      drawDeck(1, 52);
      drawDeck(2, 652);

      // Footer
      c.fillStyle = PAL.ink;
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.creamDim;
      c.font = '700 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText(`每趟互换走私司机与稽查员 · 观察吊桥钢索下垂与震颤! 先达 ${getTargetScore()} 分获胜  |  P1: WASD+F  |  P2: IJKL+O`, LW * 0.5, LH - 22);

      // Match over modal
      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(18, 14, 22, 0.82)';
        c.fillRect(0, 0, LW, LH);
        const mw = 520;
        const mh = 330;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 18);
        c.fillStyle = PAL.canyonDark;
        c.fill();
        c.strokeStyle = PAL.amber;
        c.lineWidth = 3.5;
        c.stroke();
        c.fillStyle = PAL.amberBright;
        c.font = '900 32px "PingFang SC", sans-serif';
        c.fillText(`🛣️ P${state.winner} 66号公路霸主!`, LW * 0.5, my + 70);
        c.fillStyle = PAL.cream;
        c.font = '900 34px monospace';
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, LW * 0.5, my + 122);
        c.fillStyle = PAL.creamDim;
        c.font = '700 15px "PingFang SC", sans-serif';
        c.fillText(`成功运货/设局: P1 ${state.stats[1].smuggled}  vs  P2 ${state.stats[2].smuggled}`, LW * 0.5, my + 170);
        c.fillText(`精准查获超载: P1 ${state.stats[1].busted}  vs  P2 ${state.stats[2].busted}`, LW * 0.5, my + 202);

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 66;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = PAL.crimson;
        c.fill();
        c.strokeStyle = PAL.amberBright;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '900 16px "PingFang SC", sans-serif';
        c.fillText('再来一局 (空格 / 回车)', LW * 0.5, by + bh * 0.5 + 1);
      }
    }

    function render() {
      if (!state) return;
      c.fillStyle = PAL.ink;
      c.fillRect(0, 0, W, H);
      const tf = getTransform();
      c.save();
      c.translate(tf.ox, tf.oy);
      c.scale(tf.s, tf.s);
      if (state.shake > 0.2) {
        c.translate(Math.sin(state.time * 83) * state.shake, Math.cos(state.time * 97) * state.shake);
      }

      drawCanyonAndBridge();
      drawTruck();

      for (const p of state.particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      drawControlsAndHud();
      c.restore();
    }

    function onPlayerKey(pid, keyKind) {
      if (state.phase === 'load' && pid === state.smuggler) {
        if (keyKind === 'up') pickCargo('light');
        else if (keyKind === 'right') pickCargo('medium');
        else if (keyKind === 'left') pickCargo('overload');
        else if (keyKind === 'down') pickCargo('decoy');
      } else if (state.phase === 'inspect' && pid === state.inspector) {
        if (keyKind === 'up') resolveInspection('accept');
        else if (keyKind === 'act') resolveInspection('inspect');
        else if (keyKind === 'down') useAxleScan();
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
      if (e.code === 'KeyW') onPlayerKey(1, 'up');
      else if (e.code === 'KeyS') onPlayerKey(1, 'down');
      else if (e.code === 'KeyA') onPlayerKey(1, 'left');
      else if (e.code === 'KeyD') onPlayerKey(1, 'right');
      else if (e.code === 'KeyF' || e.code === 'Space') onPlayerKey(1, 'act');
      else if (e.code === 'ArrowUp' || e.code === 'KeyI') onPlayerKey(2, 'up');
      else if (e.code === 'ArrowDown' || e.code === 'KeyK') onPlayerKey(2, 'down');
      else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') onPlayerKey(2, 'left');
      else if (e.code === 'ArrowRight' || e.code === 'KeyL') onPlayerKey(2, 'right');
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') onPlayerKey(2, 'act');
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

      if (state.phase === 'load') {
        for (const b of smugglerBtns) {
          if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h && allows(b.side)) {
            pickCargo(b.kind);
            return;
          }
        }
      } else if (state.phase === 'inspect') {
        for (const b of inspectorBtns) {
          if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h && allows(b.side)) {
            if (b.act === 'scan') useAxleScan();
            else resolveInspection(b.act);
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
