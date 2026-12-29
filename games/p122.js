// p122 - 双人拆弹手与说明书 (Bomb Defusal Relay)
// Visual Style: Cold War steel bomb-box & cream declassified manual (冷战钢盒与机密手册)
// Palette: ['#23292e', '#f4ebd4', '#ff9e2c', '#d93829', '#3b82f6']
// Core mechanic: Asymmetric co-op! P1 (LEFT steel panel, WASD+F) operates wires, symbol keypads & voltage dials;
// P2 (RIGHT cream dossier, IJKL/Arrows+O) flips manual rulebooks & toggles Master Override Switches to authorize disarmament!

export default {
  id: 'p122',
  mount(container, ctx) {
    const { clamp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const LW = 1280;
    const LH = 720;
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
    const MONO = '"JetBrains Mono","SF Mono",Menlo,Consolas,monospace';
    const font = (px, w = 800, f = FONT) => `${w} ${Math.max(10, Math.round(px))}px ${f}`;

    const PAL = {
      bunker: '#181d22',
      steel: '#262d34',
      steelLight: '#37414b',
      brass: '#c4a14d',
      amber: '#ff9e2c',
      red: '#d93829',
      green: '#22c55e',
      blue: '#38bdf8',
      paper: '#f4ebd4',
      paperDark: '#e4d6b5',
      ink: '#1f2428',
      inkSoft: '#524b3f',
      stamp: '#b91c1c',
    };

    const WIRE_COLORS = [
      { id: 'R', name: '红', hex: '#dc2626' },
      { id: 'B', name: '蓝', hex: '#2563eb' },
      { id: 'Y', name: '黄', hex: '#eab308' },
      { id: 'W', name: '白', hex: '#f1f5f9' },
      { id: 'G', name: '绿', hex: '#16a34a' },
    ];
    const SYMBOLS = ['☢', '⚡', '❖', '▲', '★', '✦'];
    const TAGS = ['FRK', 'SIG', 'NSA', 'CAR'];

    const sm = (k, v, ms = 18, rst = 260) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getTargetBombs() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (cfg && cfg.targetScore > 0) return clamp(Math.round(cfg.targetScore), 1, 10);
      return 5;
    }

    function rr(g, x, y, w, h, r) {
      const k = Math.min(r, w * 0.5, h * 0.5);
      g.beginPath();
      g.moveTo(x + k, y);
      g.lineTo(x + w - k, y);
      g.quadraticCurveTo(x + w, y, x + w, y + k);
      g.lineTo(x + w, y + h - k);
      g.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
      g.lineTo(x + k, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - k);
      g.lineTo(x, y + k);
      g.quadraticCurveTo(x, y, x + k, y);
      g.closePath();
    }

    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function playClick(high = false) {
      ctx.audio.playTone(high ? 740 : 460, 0.045, 'square', 0.14, high ? 580 : 320);
    }
    function playSnip() {
      ctx.audio.playNoise(0.06, 0.22, 1600, 6800);
      ctx.audio.playTone(620, 0.07, 'triangle', 0.18, 280);
    }
    function playDisarm() {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.14, 'triangle', 0.18), i * 65);
      });
    }
    function playStrike() {
      ctx.audio.playTone(150, 0.28, 'sawtooth', 0.28, 95);
      ctx.audio.playNoise(0.18, 0.25, 180, 1400);
    }
    function playTick(urgent) {
      ctx.audio.playTone(urgent ? 1280 : 880, 0.035, 'square', urgent ? 0.12 : 0.06);
    }
    function playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.25, 'triangle', 0.2), i * 90);
      });
    }

    function addCallout(text, x, y, color) {
      S.callouts.push({ text, x, y, color, life: 1.15, max: 1.15 });
      if (S.callouts.length > 6) S.callouts.shift();
    }
    function addSparks(x, y, col, n = 12) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 90 + Math.random() * 190;
        S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, life: 0.4 + Math.random() * 0.25, max: 0.65 });
      }
      if (S.particles.length > 100) S.particles.splice(0, S.particles.length - 100);
    }

    // Generate bomb with guaranteed solvable modules linked to P2's manual & override switches
    function buildBomb(level) {
      const serialDigit = 1 + Math.floor(Math.random() * 9);
      const serialLetter = 'ABCDEFGHKMNPRSTW'[Math.floor(Math.random() * 16)];
      const serial = `SN-${serialLetter}${Math.floor(Math.random() * 9)}${serialDigit}`;
      const isOdd = serialDigit % 2 === 1;
      const tag = TAGS[Math.floor(Math.random() * TAGS.length)];

      // Module 1: 4 Colored Wires (rule depends on red count & serial parity)
      const wires = [];
      for (let i = 0; i < 4; i++) {
        wires.push({ ...WIRE_COLORS[Math.floor(Math.random() * WIRE_COLORS.length)], cut: false });
      }
      const redCount = wires.filter((w) => w.id === 'R').length;
      const blueCount = wires.filter((w) => w.id === 'B').length;
      let wireAns = 0;
      let wireRuleId = 0;
      if (redCount >= 2 && isOdd) {
        wireAns = wires.map((w) => w.id).lastIndexOf('R');
        wireRuleId = 0;
      } else if (blueCount === 1) {
        wireAns = wires.findIndex((w) => w.id === 'B');
        wireRuleId = 1;
      } else if (wires[3].id === 'Y') {
        wireAns = 0;
        wireRuleId = 2;
      } else {
        wireAns = isOdd ? 2 : 1;
        wireRuleId = 3;
      }
      const wireReqSw = 0; // P2 must set SW-1 ON before cutting safe wire!

      // Module 2: 3-Symbol Cipher Keypad (order shown in P2's decryption book)
      const pool = SYMBOLS.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const padSyms = pool.slice(0, 4);
      const orderIdx = [0, 1, 2, 3];
      for (let i = orderIdx.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [orderIdx[i], orderIdx[j]] = [orderIdx[j], orderIdx[i]];
      }
      const seqOrder = orderIdx.slice(0, 3); // P1 must press these 3 indices in order
      const padReqSw = 1; // P2 must set SW-2 ON

      // Module 3: Frequency Dial (P1 tunes channel 1..4 matching P2's tag code while SW-3 is ON)
      const freqMap = { FRK: 2, SIG: 4, NSA: 1, CAR: 3 };
      const targetCh = freqMap[tag];
      const startCh = ((targetCh) % 4) + 1;
      const dialReqSw = 2;

      // Module 4 (level >= 2): Dual-Key Fuse Arming (P1 selects safe voltage + P2 flips SW-4 ON and hits CONFIRM)
      const safeVolt = 1 + Math.floor(Math.random() * 4); // 1..4 -> 20V/40V/60V/80V
      const startVolt = ((safeVolt + 1) % 4) + 1;

      const modules = [
        { type: 'wires', title: 'M1 · 多色导线', solved: false, wires, ans: wireAns, ruleId: wireRuleId, reqSw: wireReqSw, sub: 0 },
        { type: 'keypad', title: 'M2 · 密码按键', solved: false, syms: padSyms, seq: seqOrder, prog: 0, reqSw: padReqSw, sub: 0 },
        { type: 'dial', title: 'M3 · 频道调谐', solved: false, ch: startCh, target: targetCh, reqSw: dialReqSw, sub: 0 },
      ];
      if (level >= 2) {
        modules.push({
          type: 'volt', title: 'M4 · 稳压保险', solved: false,
          volt: startVolt, target: safeVolt, reqSw: 3, p1Ready: false, sub: 0,
        });
      }

      return {
        level,
        serial,
        isOdd,
        tag,
        modules,
        timeLeft: Math.max(38, 66 - (level - 1) * 6),
        maxTime: Math.max(38, 66 - (level - 1) * 6),
        lastSec: 99,
      };
    }

    function resetMatch() {
      const targetBombs = getTargetBombs();
      S = {
        phase: 'play', // 'play' | 'clear' | 'over'
        won: false,
        time: 0,
        overT: 0,
        clearT: 0,
        shake: 0,
        targetBombs,
        defused: 0,
        strikes: 0,
        maxStrikes: 3,
        score: 0,
        bomb: buildBomb(1),
        // P1 cursor: active module index & sub-item index
        p1Mod: 0,
        p1Sub: 0,
        p1VisX: 186,
        p1VisY: 276,
        // P2 cursor: manual tab (0:导线, 1:密码, 2:频道/稳压) + switch cursor (0..4, where 4 = MASTER CONFIRM)
        p2Tab: 0,
        p2SwCur: 0,
        p2Switches: [false, false, false, false],
        p2ConfirmFlash: 0,
        p2VisY: 464,
        particles: [],
        callouts: [],
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      ctx.setHudInfo(`合作拆弹 · 第${S.defused + (S.phase === 'play' ? 1 : 0)}/${S.targetBombs}枚 · 失误 ${S.strikes}/${S.maxStrikes} · 余时 ${Math.ceil(S.bomb.timeLeft)}s`);
    }

    function addStrike(msg, x, y) {
      S.strikes += 1;
      S.shake = 14;
      S.bomb.timeLeft = Math.max(1, S.bomb.timeLeft - 6);
      addCallout(msg, x, y, PAL.red);
      addSparks(x, y, PAL.amber, 16);
      playStrike();
      if (S.strikes >= S.maxStrikes) {
        S.phase = 'over';
        S.won = false;
        S.overT = 0;
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('gameover');
      }
      updateHud();
    }

    function checkBombComplete() {
      if (S.bomb.modules.every((m) => m.solved)) {
        S.defused += 1;
        S.score += 300 + Math.round(S.bomb.timeLeft * 12);
        playVictory();
        addCallout(`炸弹 #${S.defused} 拆除成功!`, LW * 0.5, 220, PAL.green);
        if (S.defused >= S.targetBombs) {
          S.phase = 'over';
          S.won = true;
          S.overT = 0;
          ctx.reportScore(Math.round(S.score));
          ctx.reportState('won');
        } else {
          S.phase = 'clear';
          S.clearT = 1.85;
          ctx.reportScore(Math.round(S.score));
        }
        updateHud();
      }
    }

    function p1Action() {
      const m = S.bomb.modules[S.p1Mod];
      if (!m || m.solved) { playClick(false); return; }
      const mx = 160 + (S.p1Mod % 2) * 285;
      const my = 250 + Math.floor(S.p1Mod / 2) * 205;

      // Verify P2 has enabled the required override switch!
      if (!S.p2Switches[m.reqSw]) {
        addStrike(`需P2先打开 SW-${m.reqSw + 1} 授权!`, mx + 120, my);
        return;
      }

      if (m.type === 'wires') {
        const wi = clamp(S.p1Sub, 0, 3);
        if (m.wires[wi].cut) return;
        m.wires[wi].cut = true;
        playSnip();
        if (wi === m.ans) {
          m.solved = true;
          S.score += 120;
          addCallout('导线解除!', mx + 120, my, PAL.green);
          addSparks(mx + 120, my + 40, PAL.green, 12);
          playDisarm();
          checkBombComplete();
        } else {
          addStrike('剪错导线! -6s', mx + 120, my);
        }
      } else if (m.type === 'keypad') {
        const ki = clamp(S.p1Sub, 0, 3);
        const expected = m.seq[m.prog];
        if (ki === expected) {
          m.prog += 1;
          playClick(true);
          if (m.prog >= m.seq.length) {
            m.solved = true;
            S.score += 140;
            addCallout('密码解除!', mx + 120, my, PAL.green);
            playDisarm();
            checkBombComplete();
          }
        } else {
          m.prog = 0;
          addStrike('按键顺序错误!', mx + 120, my);
        }
      } else if (m.type === 'dial') {
        // Cycle channel 1..4 on left/right or confirm on F; here F confirms if matched else cycles!
        if (m.ch === m.target) {
          m.solved = true;
          S.score += 130;
          addCallout('频率锁定!', mx + 120, my, PAL.green);
          playDisarm();
          checkBombComplete();
        } else {
          m.ch = (m.ch % 4) + 1;
          playClick(true);
        }
      } else if (m.type === 'volt') {
        if (m.volt === m.target) {
          m.p1Ready = true;
          playClick(true);
          addCallout('P1稳压就绪 · 等P2确认!', mx + 120, my, PAL.amber);
        } else {
          m.volt = (m.volt % 4) + 1;
          m.p1Ready = false;
          playClick(false);
        }
      }
      ctx.reportScore(Math.round(S.score));
    }

    function p2Action() {
      if (S.p2SwCur < 4) {
        S.p2Switches[S.p2SwCur] = !S.p2Switches[S.p2SwCur];
        playClick(S.p2Switches[S.p2SwCur]);
        addCallout(
          `SW-${S.p2SwCur + 1} ${S.p2Switches[S.p2SwCur] ? '已通电' : '已断开'}`,
          945,
          445 + S.p2SwCur * 44,
          S.p2Switches[S.p2SwCur] ? PAL.green : PAL.amber
        );
      } else {
        // Master Confirm Lever (completes M4 once P1 set voltage & SW-4 ON, or quick-resets switches)
        S.p2ConfirmFlash = 0.5;
        const m4 = S.bomb.modules.find((m) => m.type === 'volt' && !m.solved);
        if (m4) {
          if (m4.p1Ready && S.p2Switches[3]) {
            m4.solved = true;
            S.score += 180;
            addCallout('双人同步解除 M4!', 960, 610, PAL.green);
            playDisarm();
            checkBombComplete();
          } else {
            addStrike('需P1稳压就绪 + SW-4开启!', 960, 580);
          }
        } else {
          playClick(true);
          addCallout('总控自检正常', 960, 610, PAL.blue);
        }
      }
    }

    function step(h) {
      S.time += h;
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 35 * h);
      if (S.p2ConfirmFlash > 0) S.p2ConfirmFlash = Math.max(0, S.p2ConfirmFlash - h);

      // Smooth cursor visual tracking (exact module center & switch center)
      const targetP1X = 186 + (S.p1Mod % 2) * 290;
      const targetP1Y = 276 + Math.floor(S.p1Mod / 2) * 204;
      S.p1VisX += (targetP1X - S.p1VisX) * Math.min(1, 14 * h);
      S.p1VisY += (targetP1Y - S.p1VisY) * Math.min(1, 14 * h);
      const targetP2Y = S.p2SwCur < 4 ? (464 + S.p2SwCur * 38) : 622;
      S.p2VisY += (targetP2Y - S.p2VisY) * Math.min(1, 14 * h);

      for (let i = S.particles.length - 1; i >= 0; i--) {
        const p = S.particles[i];
        p.life -= h;
        p.x += p.vx * h;
        p.y += p.vy * h;
        p.vy += 320 * h;
        if (p.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.callouts.length - 1; i >= 0; i--) {
        const co = S.callouts[i];
        co.life -= h;
        co.y -= 26 * h;
        if (co.life <= 0) S.callouts.splice(i, 1);
      }

      if (S.phase === 'over') {
        S.overT += h;
        return;
      }
      if (S.phase === 'clear') {
        S.clearT -= h;
        if (S.clearT <= 0) {
          S.bomb = buildBomb(S.defused + 1);
          S.p1Mod = 0;
          S.p1Sub = 0;
          S.p2Switches = [false, false, false, false];
          S.phase = 'play';
          updateHud();
        }
        return;
      }

      S.bomb.timeLeft -= h;
      const sec = Math.ceil(S.bomb.timeLeft);
      if (sec !== S.bomb.lastSec && sec > 0) {
        S.bomb.lastSec = sec;
        if (sec <= 15 || sec % 5 === 0) playTick(sec <= 15);
        updateHud();
      }
      if (S.bomb.timeLeft <= 0) {
        S.bomb.timeLeft = 0;
        S.phase = 'over';
        S.won = false;
        S.overT = 0;
        S.shake = 22;
        ctx.audio.sfx('explosion');
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('gameover');
        updateHud();
      }
    }

    // ---- Rendering ----
    function drawRivet(x, y) {
      c.fillStyle = '#475569';
      c.beginPath();
      c.arc(x, y, 5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(x + 1, y + 1, 2, 0, Math.PI * 2);
      c.fill();
    }

    function drawBombModule(m, idx, x, y, w, h, selected) {
      c.save();
      c.fillStyle = m.solved ? '#1c2f26' : '#1b2128';
      rr(c, x, y, w, h, 8);
      c.fill();
      c.lineWidth = selected ? 3.5 : 2;
      c.strokeStyle = selected ? PAL.amber : (m.solved ? PAL.green : '#475569');
      c.stroke();

      // Header strip + status LED + required switch tag
      c.fillStyle = '#11161b';
      c.fillRect(x + 6, y + 6, w - 12, 26);
      c.fillStyle = PAL.paper;
      c.font = font(14, 800);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(m.title, x + 12, y + 19);

      const swOn = S.p2Switches[m.reqSw];
      c.fillStyle = swOn ? PAL.green : PAL.amber;
      c.font = font(12, 800, MONO);
      c.textAlign = 'right';
      c.fillText(`SW-${m.reqSw + 1}:${swOn ? 'ON' : 'LOCK'}`, x + w - 34, y + 19);

      // LED
      c.fillStyle = m.solved ? PAL.green : (swOn ? PAL.amber : PAL.red);
      c.beginPath();
      c.arc(x + w - 18, y + 19, 6, 0, Math.PI * 2);
      c.fill();

      // Module interior
      if (m.type === 'wires') {
        for (let i = 0; i < 4; i++) {
          const wy = y + 54 + i * 32;
          const wire = m.wires[i];
          const isSub = selected && S.p1Sub === i;
          if (isSub && !m.solved) {
            c.fillStyle = 'rgba(255,158,44,0.18)';
            rr(c, x + 12, wy - 13, w - 24, 26, 5);
            c.fill();
          }
          // Terminals
          c.fillStyle = '#94a3b8';
          c.fillRect(x + 22, wy - 6, 12, 12);
          c.fillRect(x + w - 34, wy - 6, 12, 12);
          c.strokeStyle = wire.hex;
          c.lineWidth = 7;
          c.lineCap = 'round';
          c.beginPath();
          if (!wire.cut) {
            c.moveTo(x + 34, wy);
            c.quadraticCurveTo(x + w * 0.5, wy + (i % 2 ? 7 : -7), x + w - 34, wy);
          } else {
            c.moveTo(x + 34, wy);
            c.lineTo(x + w * 0.42, wy + 5);
            c.moveTo(x + w * 0.58, wy - 4);
            c.lineTo(x + w - 34, wy);
          }
          c.stroke();
          c.fillStyle = PAL.paper;
          c.font = font(12, 900);
          c.textAlign = 'left';
          c.fillText(`${i + 1}.${wire.name}`, x + 42, wy - 10);
        }
      } else if (m.type === 'keypad') {
        for (let i = 0; i < 4; i++) {
          const bx = x + 22 + (i % 2) * 116;
          const by = y + 48 + Math.floor(i / 2) * 64;
          const pressed = m.seq.slice(0, m.prog).includes(i);
          const isSub = selected && S.p1Sub === i;
          c.fillStyle = pressed ? '#14532d' : (isSub ? '#475569' : '#2d3748');
          rr(c, bx, by, 102, 52, 7);
          c.fill();
          c.strokeStyle = isSub ? PAL.amber : (pressed ? PAL.green : '#64748b');
          c.lineWidth = isSub ? 3 : 1.5;
          c.stroke();
          c.fillStyle = pressed ? PAL.green : PAL.paper;
          c.font = font(26, 900);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(m.syms[i], bx + 51, by + 27);
        }
      } else if (m.type === 'dial') {
        // Analog voltage / channel meter
        const cx = x + w * 0.5;
        const cy = y + 114;
        c.fillStyle = '#0f172a';
        c.beginPath();
        c.arc(cx, cy, 52, Math.PI, Math.PI * 2);
        c.fill();
        c.strokeStyle = PAL.brass;
        c.lineWidth = 3;
        c.stroke();
        for (let ch = 1; ch <= 4; ch++) {
          const ang = Math.PI + ((ch - 0.5) / 4) * Math.PI;
          const tx = cx + Math.cos(ang) * 38;
          const ty = cy + Math.sin(ang) * 38;
          c.fillStyle = ch === m.ch ? PAL.amber : '#94a3b8';
          c.font = font(14, 900, MONO);
          c.textAlign = 'center';
          c.fillText(`C${ch}`, tx, ty);
        }
        const needleAng = Math.PI + ((m.ch - 0.5) / 4) * Math.PI;
        c.strokeStyle = PAL.red;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(cx, cy);
        c.lineTo(cx + Math.cos(needleAng) * 44, cy + Math.sin(needleAng) * 44);
        c.stroke();
        c.fillStyle = PAL.amber;
        c.font = font(14, 800);
        c.textAlign = 'center';
        c.fillText(`当前频道: CH-${m.ch}  (F切换/匹配即锁)`, cx, y + 150);
      } else if (m.type === 'volt') {
        const cx = x + w * 0.5;
        c.fillStyle = '#0f172a';
        rr(c, x + 28, y + 52, w - 56, 56, 8);
        c.fill();
        c.strokeStyle = m.p1Ready ? PAL.green : PAL.amber;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = m.p1Ready ? PAL.green : PAL.amber;
        c.font = font(30, 900, MONO);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`${m.volt * 20} V`, cx, y + 80);
        c.fillStyle = PAL.paper;
        c.font = font(13, 700);
        c.fillText(m.p1Ready ? '已就绪! 请P2按[同步确认]' : '按F调至手册电压后通知P2确认', cx, y + 138);
      }
      c.restore();
    }

    function drawManualPanel() {
      const mx = 668;
      const my = 72;
      const mw = 588;
      const mh = 594;

      // Desk folder shadow & cream paper
      c.fillStyle = '#0f1419';
      rr(c, mx + 6, my + 8, mw, mh, 10);
      c.fill();
      c.fillStyle = PAL.paper;
      rr(c, mx, my, mw, mh, 10);
      c.fill();
      c.strokeStyle = PAL.brass;
      c.lineWidth = 3;
      c.stroke();

      // Top Secret red header stamp
      c.fillStyle = PAL.ink;
      c.font = font(22, 900);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('P2 参谋机密手册 · DECLASSIFIED', mx + 22, my + 30);

      c.save();
      c.translate(mx + mw - 88, my + 30);
      c.rotate(-0.08);
      c.strokeStyle = PAL.stamp;
      c.lineWidth = 2.5;
      c.strokeRect(-58, -14, 116, 28);
      c.fillStyle = PAL.stamp;
      c.font = font(14, 900);
      c.textAlign = 'center';
      c.fillText('绝密 · 协同拆弹', 0, 1);
      c.restore();

      // 3 Manual Tabs (J/L flips tabs)
      const tabs = ['[1] 导线手册', '[2] 密码顺序', '[3] 频道与稳压'];
      for (let t = 0; t < 3; t++) {
        const tx = mx + 20 + t * 184;
        const ty = my + 58;
        const active = S.p2Tab === t;
        c.fillStyle = active ? PAL.ink : PAL.paperDark;
        rr(c, tx, ty, 174, 34, 6);
        c.fill();
        c.fillStyle = active ? PAL.paper : PAL.inkSoft;
        c.font = font(15, 800);
        c.textAlign = 'center';
        c.fillText(tabs[t], tx + 87, ty + 18);
      }

      // Manual Content Box
      c.fillStyle = '#faf3e1';
      rr(c, mx + 20, my + 100, mw - 40, 232, 8);
      c.fill();
      c.strokeStyle = '#c5b48e';
      c.lineWidth = 1.5;
      c.stroke();

      c.textAlign = 'left';
      c.fillStyle = PAL.ink;
      const b = S.bomb;
      if (S.p2Tab === 0) {
        c.font = font(17, 900);
        c.fillText('【M1 多色导线剪线规程】 需先开启 SW-1', mx + 36, my + 128);
        c.font = font(15, 700);
        const rules = [
          '① 若红线 ≥ 2 根 且 序列号尾数为奇数 → 剪最后一根红线',
          '② 否则若蓝线恰好 = 1 根 → 剪该蓝线',
          '③ 否则若第 4 根为黄线 → 剪第 1 根线',
          '④ 其余情况：尾数奇数剪第 3 根，偶数剪第 2 根',
        ];
        rules.forEach((line, idx) => {
          const active = b.modules[0].ruleId === idx;
          if (active) {
            c.fillStyle = 'rgba(217,56,41,0.12)';
            c.fillRect(mx + 30, my + 148 + idx * 36, mw - 60, 28);
          }
          c.fillStyle = active ? PAL.stamp : PAL.ink;
          c.fillText(line, mx + 38, my + 162 + idx * 36);
        });
        c.fillStyle = PAL.inkSoft;
        c.font = font(14, 700);
        c.fillText('提示：询问P1盒顶序列号尾数与红/蓝线数量，再打开 SW-1！', mx + 38, my + 308);
      } else if (S.p2Tab === 1) {
        const m2 = b.modules[1];
        c.font = font(17, 900);
        c.fillText('【M2 密码键盘解密序列】 需先开启 SW-2', mx + 36, my + 128);
        c.fillStyle = PAL.inkSoft;
        c.font = font(15, 700);
        c.fillText('通知 P1 按以下严格顺序依次按下 3 枚符号键：', mx + 36, my + 162);
        for (let k = 0; k < 3; k++) {
          const sx = mx + 120 + k * 165;
          const sy = my + 232;
          const done = k < m2.prog;
          c.fillStyle = done ? '#dcfce7' : '#fff';
          rr(c, sx - 52, sy - 38, 104, 76, 10);
          c.fill();
          c.strokeStyle = done ? PAL.green : PAL.ink;
          c.lineWidth = 2.5;
          c.stroke();
          c.fillStyle = done ? PAL.green : PAL.ink;
          c.font = font(34, 900);
          c.textAlign = 'center';
          c.fillText(m2.syms[m2.seq[k]], sx, sy + 2);
          c.font = font(13, 800);
          c.fillStyle = PAL.stamp;
          c.fillText(`第 ${k + 1} 键`, sx, sy - 48);
          if (k < 2) {
            c.fillStyle = PAL.inkSoft;
            c.font = font(22, 900);
            c.fillText('→', sx + 82, sy);
          }
        }
        c.textAlign = 'left';
      } else {
        c.font = font(17, 900);
        c.fillText('【M3 频道对照表 (SW-3) & M4 稳压指令 (SW-4)】', mx + 36, my + 128);
        c.font = font(15, 800, MONO);
        const rows = [
          '标签 FRK → 调至 CH-2    |    标签 SIG → 调至 CH-4',
          '标签 NSA → 调至 CH-1    |    标签 CAR → 调至 CH-3',
        ];
        c.fillStyle = PAL.ink;
        c.fillText(rows[0], mx + 38, my + 168);
        c.fillText(rows[1], mx + 38, my + 198);

        const m4 = b.modules.find((m) => m.type === 'volt');
        c.fillStyle = m4 ? PAL.stamp : PAL.inkSoft;
        c.font = font(17, 900);
        if (m4) {
          c.fillText(`★ 本弹 M4 目标稳压值: ${m4.target * 20} V`, mx + 38, my + 248);
          c.fillStyle = PAL.ink;
          c.font = font(14, 700);
          c.fillText('步骤：打开 SW-4 → 让P1调至目标电压并按F就绪 → P2选[同步确认]按O！', mx + 38, my + 286);
        } else {
          c.fillText('（第1枚炸弹仅含3个模块，第2枚起激活 M4 稳压保险）', mx + 38, my + 252);
        }
      }

      // P2 Physical Override Switchboard (bottom half of right panel)
      const swTop = my + 344;
      c.fillStyle = '#242a30';
      rr(c, mx + 20, swTop, mw - 40, 234, 8);
      c.fill();
      c.strokeStyle = PAL.brass;
      c.lineWidth = 2;
      c.stroke();

      c.fillStyle = PAL.amber;
      c.font = font(15, 900);
      c.textAlign = 'left';
      c.fillText('P2 授权总闸面板 (I/K选闸 · J/L翻手册 · O/回车扳动)', mx + 36, swTop + 22);

      // Highlight smoothed P2 cursor bar
      const p2Cy = sm('p2_y', S.p2VisY, 22, 240);
      c.fillStyle = 'rgba(255,158,44,0.22)';
      rr(c, mx + 32, p2Cy - 16, mw - 64, 32, 6);
      c.fill();

      const labels = ['SW-1  M1导线授权闸', 'SW-2  M2密码授权闸', 'SW-3  M3频道授权闸', 'SW-4  M4稳压授权闸'];
      for (let i = 0; i < 4; i++) {
        const sy = my + 392 + i * 38;
        const on = S.p2Switches[i];
        c.fillStyle = S.p2SwCur === i ? PAL.amber : PAL.paper;
        c.font = font(15, 800, MONO);
        c.textAlign = 'left';
        c.fillText(labels[i], mx + 44, sy + 1);
        // Switch body
        c.fillStyle = on ? PAL.green : '#475569';
        rr(c, mx + mw - 148, sy - 11, 86, 22, 11);
        c.fill();
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(on ? mx + mw - 76 : mx + mw - 134, sy, 8.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = on ? '#052e16' : '#e2e8f0';
        c.font = font(12, 900, MONO);
        c.textAlign = 'center';
        c.fillText(on ? 'ON' : 'OFF', on ? mx + mw - 108 : mx + mw - 100, sy + 1);
      }

      // Master Confirm Button
      const cy = my + 550;
      c.fillStyle = S.p2ConfirmFlash > 0 ? PAL.green : (S.p2SwCur === 4 ? PAL.red : '#7f1d1d');
      rr(c, mx + 42, cy - 18, mw - 84, 36, 7);
      c.fill();
      c.strokeStyle = S.p2SwCur === 4 ? PAL.amber : '#fca5a5';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#fff';
      c.font = font(16, 900);
      c.textAlign = 'center';
      c.fillText('⚡ 同步确认授权 (M4 双人解扣)', mx + mw * 0.5, cy + 1);
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = PAL.bunker;
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      if (S.shake > 0.1) {
        c.translate(Math.sin(S.time * 88) * S.shake, Math.cos(S.time * 73) * S.shake);
      }

      // Top Command Bar
      c.fillStyle = '#111519';
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.brass;
      c.fillRect(0, 54, LW, 2);
      c.font = font(20, 900);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.amber;
      c.fillText(`拆弹进度: ${S.defused} / ${S.targetBombs}`, 24, 28);

      // Strikes display
      c.textAlign = 'center';
      for (let i = 0; i < S.maxStrikes; i++) {
        const hit = i < S.strikes;
        c.fillStyle = hit ? PAL.red : '#2d3748';
        rr(c, LW * 0.5 - 70 + i * 50, 14, 36, 28, 5);
        c.fill();
        c.fillStyle = hit ? '#fff' : '#64748b';
        c.font = font(18, 900);
        c.fillText('✕', LW * 0.5 - 52 + i * 50, 29);
      }

      c.textAlign = 'right';
      c.fillStyle = PAL.paper;
      c.font = font(18, 900);
      c.fillText(`协同得分: ${Math.round(S.score)}`, LW - 26, 28);

      // LEFT: Cold War Steel Bomb Chassis (P1)
      const bx = 24;
      const by = 72;
      const bw = 622;
      const bh = 594;
      c.fillStyle = PAL.steel;
      rr(c, bx, by, bw, bh, 12);
      c.fill();
      c.strokeStyle = '#4b5563';
      c.lineWidth = 4;
      c.stroke();
      drawRivet(bx + 16, by + 16);
      drawRivet(bx + bw - 16, by + 16);
      drawRivet(bx + 16, by + bh - 16);
      drawRivet(bx + bw - 16, by + bh - 16);

      // Bomb Top Telemetry (Nixie Countdown + Serial Plate + Tag LED)
      c.fillStyle = '#0f1317';
      rr(c, bx + 22, by + 18, bw - 44, 72, 8);
      c.fill();
      c.strokeStyle = PAL.brass;
      c.lineWidth = 2;
      c.stroke();

      // Nixie countdown
      const mm = Math.floor(S.bomb.timeLeft / 60);
      const ss = Math.floor(S.bomb.timeLeft % 60);
      const cs = Math.floor((S.bomb.timeLeft % 1) * 10);
      const urgent = S.bomb.timeLeft < 15;
      c.fillStyle = urgent ? PAL.red : PAL.amber;
      c.font = font(42, 900, MONO);
      c.textAlign = 'left';
      c.fillText(`${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${cs}`, bx + 42, by + 56);

      // Serial Plate & Indicator Tag
      c.fillStyle = '#334155';
      rr(c, bx + 292, by + 30, 146, 48, 5);
      c.fill();
      c.fillStyle = PAL.paper;
      c.font = font(12, 700);
      c.textAlign = 'center';
      c.fillText('炸弹序列号', bx + 365, by + 44);
      c.fillStyle = PAL.amber;
      c.font = font(20, 900, MONO);
      c.fillText(S.bomb.serial, bx + 365, by + 65);

      c.fillStyle = '#1e293b';
      rr(c, bx + 452, by + 30, 134, 48, 5);
      c.fill();
      c.fillStyle = PAL.green;
      c.beginPath();
      c.arc(bx + 474, by + 54, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.paper;
      c.font = font(20, 900, MONO);
      c.textAlign = 'left';
      c.fillText(`TAG:${S.bomb.tag}`, bx + 490, by + 55);

      // Smoothed P1 selector glow aura
      const p1x = sm('p1_x', S.p1VisX, 26, 300);
      const p1y = sm('p1_y', S.p1VisY, 26, 300);
      c.strokeStyle = 'rgba(255,158,44,0.42)';
      c.lineWidth = 6;
      rr(c, p1x - 142, p1y - 96, 284, 192, 12);
      c.stroke();

      // Draw Modules 2x2 Grid
      for (let i = 0; i < S.bomb.modules.length; i++) {
        const mx = bx + 24 + (i % 2) * 290;
        const my = by + 112 + Math.floor(i / 2) * 204;
        drawBombModule(S.bomb.modules[i], i, mx, my, 276, 184, S.p1Mod === i);
      }

      // P1 Legend inside chassis
      c.fillStyle = '#94a3b8';
      c.font = font(14, 700);
      c.textAlign = 'center';
      c.fillText('P1 拆弹手: A/D切换模块 · W/S选导线或键位 · F(空格)剪切/操作', bx + bw * 0.5, by + bh - 28);

      // RIGHT: Cream Manual & Override Switches (P2)
      drawManualPanel();

      // Bottom Strip
      c.fillStyle = '#111519';
      c.fillRect(0, LH - 38, LW, 38);
      c.fillStyle = PAL.paper;
      c.font = font(14, 700);
      c.textAlign = 'center';
      c.fillText('口头沟通序列号与标签！P2先开对应 SW 授权闸，P1再按手册操作拆除！', LW * 0.5, LH - 19);

      // Sparks & Callouts
      for (const p of S.particles) {
        c.fillStyle = p.col;
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillRect(p.x - 3, p.y - 3, 6, 6);
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.max, 0, 1);
        c.font = font(22, 900);
        c.textAlign = 'center';
        c.strokeStyle = '#0f172a';
        c.lineWidth = 5;
        c.strokeText(co.text, co.x, co.y);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }

      // Between-bomb clear banner
      if (S.phase === 'clear') {
        c.fillStyle = 'rgba(15,23,42,0.78)';
        rr(c, LW * 0.5 - 240, LH * 0.5 - 60, 480, 120, 12);
        c.fill();
        c.strokeStyle = PAL.green;
        c.lineWidth = 4;
        c.stroke();
        c.fillStyle = PAL.green;
        c.font = font(34, 900);
        c.textAlign = 'center';
        c.fillText(`第 ${S.defused} 枚炸弹已安全拆除!`, LW * 0.5, LH * 0.5 - 12);
        c.fillStyle = PAL.paper;
        c.font = font(17, 700);
        c.fillText('正在运入下一枚更高危装置...', LW * 0.5, LH * 0.5 + 28);
      }

      if (S.phase === 'over') drawOverCard();
      c.restore();
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(10,14,18,0.78)';
      c.fillRect(0, 0, LW, LH);
      const cw = 540;
      const ch = 330;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = PAL.paper;
      rr(c, cx, cy, cw, ch, 12);
      c.fill();
      c.strokeStyle = S.won ? PAL.green : PAL.red;
      c.lineWidth = 6;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = S.won ? '#15803d' : PAL.red;
      c.font = font(38, 900);
      c.fillText(S.won ? '全数拆弹成功!' : '装置引爆 · 任务失败', LW * 0.5, cy + 68);
      c.fillStyle = PAL.ink;
      c.font = font(19, 800);
      c.fillText(`成功拆除: ${S.defused} / ${S.targetBombs} 枚   ·   失误次数: ${S.strikes}`, LW * 0.5, cy + 132);
      c.fillText(`协同总分: ${Math.round(S.score)}`, LW * 0.5, cy + 174);

      const bw = 240;
      const bh = 48;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 82;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? PAL.ink : '#94a3b8';
      rr(c, bx, by, bw, bh, 8);
      c.fill();
      c.fillStyle = PAL.paper;
      c.font = font(20, 900);
      c.fillText('再来一局 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
      c.restore();
    }

    // ---- Input ----
    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault?.();
      if (e.repeat || !S) return;
      if (S.phase === 'over') {
        if (S.overT > 0.5 && (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO')) {
          resetMatch();
        }
        return;
      }
      if (S.phase !== 'play') return;

      const modCount = S.bomb.modules.length;
      // P1: A/D switch module, W/S move sub-selection inside module, F/Space act
      if (e.code === 'KeyA') {
        S.p1Mod = (S.p1Mod + modCount - 1) % modCount;
        S.p1Sub = 0;
        playClick(false);
      } else if (e.code === 'KeyD') {
        S.p1Mod = (S.p1Mod + 1) % modCount;
        S.p1Sub = 0;
        playClick(false);
      } else if (e.code === 'KeyW') {
        S.p1Sub = (S.p1Sub + 3) % 4;
        playClick(false);
      } else if (e.code === 'KeyS') {
        S.p1Sub = (S.p1Sub + 1) % 4;
        playClick(false);
      } else if (e.code === 'KeyF' || e.code === 'Space') {
        p1Action();
      }

      // P2: J/L (Left/Right) flip manual tabs, I/K (Up/Down) pick switch/confirm, O/Enter toggle
      if (e.code === 'ArrowLeft' || e.code === 'KeyJ') {
        S.p2Tab = (S.p2Tab + 2) % 3;
        playClick(false);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyL') {
        S.p2Tab = (S.p2Tab + 1) % 3;
        playClick(false);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyI') {
        S.p2SwCur = (S.p2SwCur + 4) % 5;
        playClick(false);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyK') {
        S.p2SwCur = (S.p2SwCur + 1) % 5;
        playClick(false);
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') {
        p2Action();
      }
    }, 'keydown');

    const onPointerDown = (e) => {
      if (!S || S.phase !== 'over' || S.overT <= 0.5) return;
      const rect = view.canvas.getBoundingClientRect();
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;
      const px = (e.clientX - rect.left - ox) / scale;
      const py = (e.clientY - rect.top - oy) / scale;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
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
      const clamped = Math.min(0.05, Math.max(0.001, dt));
      const n = clamped > 0.018 ? Math.ceil(clamped / (1 / 60)) : 1;
      const h = clamped / n;
      for (let i = 0; i < n; i++) step(h);
      render();
    });

    const cleanup = () => {
      S = null;
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
