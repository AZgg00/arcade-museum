// g084 — 黄铜摩斯电报机 (Brass Morse Telegraph)
// Visual Style: 黄铜电报机与纸带 | Palette: #261c15, #d4a373, #fde68a

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
};
const REV_MORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));

const MISSIONS = [
  { w: 'SOS', cn: '海上紧急求救' }, { w: 'OK', cn: '确认收到电文' },
  { w: 'CQ', cn: '呼叫全体电台' }, { w: 'HI', cn: '电报员问候' },
  { w: 'TEA', cn: '蒸汽船补给茶' }, { w: 'FOG', cn: '海峡浓雾预警' },
  { w: 'PORT', cn: '准许靠岸入港' }, { w: 'GOLD', cn: '金库专列抵港' },
  { w: 'SHIP', cn: '远洋货轮启航' }, { w: 'SAFE', cn: '航线一切安全' },
  { w: 'WIND', cn: '东南强风来袭' }, { w: 'BELL', cn: '灯塔雾钟已响' },
  { w: 'STORM', cn: '风暴逼近警戒' }, { w: 'NORTH', cn: '航向正北校准' },
  { w: 'LIGHT', cn: '灯塔主灯点亮' }, { w: 'BRASS', cn: '黄铜电键就绪' },
  { w: 'SIGNAL', cn: '加密电报抵达' }, { w: 'BEACON', cn: '海岸信标启动' },
];

const QWERTY = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const SPEEDS = [
  { label: '慢速', dot: 135, mult: 1.0 },
  { label: '标准', dot: 95, mult: 1.3 },
  { label: '疾速', dot: 68, mult: 1.7 },
];

export default {
  id: 'g084',
  mount(container, ctx) {
    container.innerHTML = '';
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const c2d = view.ctx;
    let W = view.w, H = view.h;

    let mode = 'tx'; // 'tx' | 'rx'
    let score = 0;
    let streak = 0;
    let stage = 0;
    let speedIdx = 1;
    let blindMode = false;
    let showRef = false;
    let showGuide = true;

    // Transmit state
    let target = MISSIONS[0];
    let txCharIdx = 0;
    let curCode = '';
    let keyDown = false;
    let keyDownAt = 0;
    let lastReleaseAt = 0;
    let keyDepress = 0;

    // Receive state
    let rxInput = '';
    let rxPlaying = false;
    let rxQueue = []; // [{ on: bool, end: ms, sym?: string, ch?: string }]
    let rxStartMs = 0;
    let rxSignalOn = false;
    let rxRevealedTape = []; // marks shown as broadcast plays
    let rxCursor = 0;

    // Visual state
    let lampGlow = 0;
    let needle = 0;
    let reelAngle = 0;
    let tapeMarks = []; // { type: '.'|'-'|'sep'|'char', ch?: string, ok?: bool }
    let sparks = [];
    let feedback = { text: '按住空格或黄铜电键拍发点(短)与划(长)', color: '#fde68a', timer: 4 };
    let hitZones = [];
    let cancelNextStage = null;
    let cancelAutoCommit = null;

    // Continuous CW Oscillator for tactile keying
    let cwOsc = null;
    let cwGain = null;

    function startTone(freq = 680) {
      if (ctx.audio.isMuted()) return;
      const ac = ctx.audio.ensure();
      if (!ac) return;
      stopTone();
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ac.currentTime);
        gain.gain.setValueAtTime(0.0001, ac.currentTime);
        gain.gain.linearRampToValueAtTime(0.32, ac.currentTime + 0.008);
        osc.connect(gain);
        gain.connect(ctx.audio.masterGain);
        osc.start(ac.currentTime);
        cwOsc = osc;
        cwGain = gain;
      } catch {}
    }

    function stopTone() {
      if (!cwOsc || !cwGain) return;
      try {
        const ac = ctx.audio.ctx;
        const now = ac ? ac.currentTime : 0;
        cwGain.gain.cancelScheduledValues(now);
        cwGain.gain.setTargetAtTime(0.0001, now, 0.006);
        cwOsc.stop(now + 0.03);
      } catch {}
      cwOsc = null;
      cwGain = null;
    }

    function spawnSparks(x, y, count = 7) {
      for (let i = 0; i < count; i++) {
        const a = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
        const sp = 50 + Math.random() * 130;
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.25 + Math.random() * 0.2 });
      }
    }

    function setFeedback(text, color = '#fde68a', dur = 2.4) {
      feedback = { text, color, timer: dur };
    }

    function syncHud() {
      const mLabel = mode === 'tx' ? '拍发' : '译报';
      ctx.setHudInfo(`${mLabel} · 第${stage + 1}份电报 · 连击 ${streak} · 得分 ${score}`);
    }

    function pickMission(idx) {
      if (idx < MISSIONS.length) return MISSIONS[idx];
      const pool = MISSIONS;
      const a = pool[(idx * 7 + 3) % pool.length];
      return { w: a.w, cn: `${a.cn} #${idx + 1}` };
    }

    function loadStage(idx) {
      if (cancelNextStage) { cancelNextStage(); cancelNextStage = null; }
      if (cancelAutoCommit) { cancelAutoCommit(); cancelAutoCommit = null; }
      stopTone();
      stage = idx;
      target = pickMission(idx);
      txCharIdx = 0;
      curCode = '';
      lastReleaseAt = 0;
      rxInput = '';
      tapeMarks = [];
      rxRevealedTape = [];
      rxPlaying = false;
      rxSignalOn = false;
      syncHud();
      if (mode === 'rx') {
        startBroadcast();
      } else {
        setFeedback(`请拍发电文：${target.w}（${target.cn}）`, '#fde68a', 3);
      }
    }

    function buildRxSchedule(word) {
      const unit = SPEEDS[speedIdx].dot;
      const q = [];
      let t = 260;
      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const code = MORSE[ch] || '';
        for (let j = 0; j < code.length; j++) {
          const sym = code[j];
          const dur = sym === '.' ? unit : unit * 3;
          q.push({ on: true, start: t, end: t + dur, sym, chIdx: i });
          t += dur;
          if (j < code.length - 1) {
            q.push({ on: false, start: t, end: t + unit });
            t += unit;
          }
        }
        if (i < word.length - 1) {
          q.push({ on: false, start: t, end: t + unit * 3.4, sep: true });
          t += unit * 3.4;
        }
      }
      q.push({ on: false, start: t, end: t + 200, done: true });
      return q;
    }

    function startBroadcast() {
      stopTone();
      rxQueue = buildRxSchedule(target.w);
      rxStartMs = performance.now();
      rxCursor = 0;
      rxPlaying = true;
      rxSignalOn = false;
      rxRevealedTape = [];
      setFeedback(blindMode ? '盲听模式：倾听电报声并译出英文电文' : '收报中：听声并对照纸带译出电文', '#fde68a', 3);
    }

    function pushTape(mark) {
      tapeMarks.push(mark);
      if (tapeMarks.length > 34) tapeMarks.shift();
      reelAngle += 0.28;
    }

    function commitTxLetter() {
      if (!curCode) return;
      const decoded = REV_MORSE[curCode] || '?';
      const expected = target.w[txCharIdx];
      if (decoded === expected) {
        ctx.audio.sfx('coin', 'default');
        pushTape({ type: 'char', ch: decoded, ok: true });
        pushTape({ type: 'sep' });
        txCharIdx++;
        streak++;
        const pts = 25 + Math.min(streak * 5, 50) + (showGuide ? 0 : 15);
        score += pts;
        ctx.reportScore(score);
        setFeedback(`✓ 拍发正确「${decoded}」 +${pts}`, '#86efac', 1.6);
        curCode = '';
        lastReleaseAt = 0;
        if (txCharIdx >= target.w.length) {
          const bonus = 60 + target.w.length * 15;
          score += bonus;
          ctx.reportScore(score);
          ctx.audio.sfx('win', 'default');
          if (stage >= 4) ctx.reportState('won');
          setFeedback(`电文 ${target.w} 发送完毕！奖金 +${bonus}`, '#fde68a', 2.4);
          cancelNextStage = ctx.setTimeout(() => { cancelNextStage = null; loadStage(stage + 1); }, 1150);
        }
      } else {
        ctx.audio.sfx('error', 'default');
        pushTape({ type: 'char', ch: decoded, ok: false });
        pushTape({ type: 'sep' });
        streak = 0;
        setFeedback(`电码 ${curCode} 为「${decoded}」，需要「${expected}」(${MORSE[expected]})`, '#fca5a5', 2.5);
        curCode = '';
        lastReleaseAt = 0;
      }
      syncHud();
    }

    function addSymbol(sym) {
      if (mode !== 'tx' || txCharIdx >= target.w.length) return;
      curCode += sym;
      pushTape({ type: sym });
      lastReleaseAt = performance.now();
      const expected = MORSE[target.w[txCharIdx]];
      // Auto-commit immediately if exact length & exact match to expected, or if exceeded 5 marks
      if (curCode === expected) {
        if (cancelAutoCommit) cancelAutoCommit();
        const snapCode = curCode;
        cancelAutoCommit = ctx.setTimeout(() => {
          cancelAutoCommit = null;
          if (curCode === snapCode && !keyDown) commitTxLetter();
        }, 210);
      } else if (curCode.length >= 5) {
        commitTxLetter();
      }
    }

    function pressKey() {
      if (mode !== 'tx' || keyDown || txCharIdx >= target.w.length) return;
      keyDown = true;
      keyDownAt = performance.now();
      lastReleaseAt = 0;
      ctx.audio.playNoise(0.025, 0.14, 1800, 6000);
      startTone(680);
      spawnSparks(W * 0.5 + 32, H * 0.72, 6);
    }

    function releaseKey() {
      if (!keyDown) return;
      keyDown = false;
      stopTone();
      const dur = performance.now() - keyDownAt;
      const sym = dur < 190 ? '.' : '-';
      addSymbol(sym);
    }

    function quickPulse(sym) {
      if (mode !== 'tx' || txCharIdx >= target.w.length) return;
      const dur = sym === '.' ? 0.075 : 0.21;
      ctx.audio.playNoise(0.02, 0.12, 1800, 6000);
      ctx.audio.playTone(680, dur, 'sine', 0.3);
      lampGlow = 1;
      needle = 1;
      keyDepress = 1;
      spawnSparks(W * 0.5 + 32, H * 0.72, 5);
      addSymbol(sym);
    }

    function submitRx() {
      if (mode !== 'rx' || !rxInput.length) return;
      if (rxInput === target.w) {
        stopTone();
        rxPlaying = false;
        streak++;
        const mult = SPEEDS[speedIdx].mult * (blindMode ? 1.5 : 1);
        const pts = Math.round((70 + target.w.length * 25 + Math.min(streak * 12, 80)) * mult);
        score += pts;
        ctx.reportScore(score);
        ctx.audio.sfx('win', 'default');
        if (stage >= 4) ctx.reportState('won');
        setFeedback(`破译成功「${target.w} · ${target.cn}」 +${pts}分！`, '#86efac', 2.4);
        syncHud();
        cancelNextStage = ctx.setTimeout(() => { cancelNextStage = null; loadStage(stage + 1); }, 1200);
      } else {
        streak = 0;
        ctx.audio.sfx('error', 'default');
        setFeedback(`译文「${rxInput}」有误，可点击重播再听一遍`, '#fca5a5', 2.4);
        syncHud();
      }
    }

    function typeRxChar(ch) {
      if (mode !== 'rx') return;
      if (rxInput.length < target.w.length + 2) {
        rxInput += ch;
        ctx.audio.sfx('click', 'wood');
        if (rxInput.length === target.w.length && rxInput === target.w) {
          submitRx();
        }
      }
    }

    // Keyboard bindings
    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (mode === 'tx') {
        if (e.code === 'Space') {
          if (!e.repeat) pressKey();
        } else if (e.key === '.' || e.key === 'j' || e.key === 'J') {
          if (!e.repeat) quickPulse('.');
        } else if (e.key === '-' || e.key === 'k' || e.key === 'K') {
          if (!e.repeat) quickPulse('-');
        } else if (e.key === 'Enter') {
          commitTxLetter();
        } else if (e.key === 'Backspace') {
          curCode = '';
          ctx.audio.sfx('click', 'paper');
        }
      } else {
        if (e.code === 'Space') {
          startBroadcast();
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          rxInput = rxInput.slice(0, -1);
          ctx.audio.sfx('click', 'paper');
        } else if (e.key === 'Enter') {
          submitRx();
        } else if (/^[a-zA-Z]$/.test(e.key)) {
          typeRxChar(e.key.toUpperCase());
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        releaseKey();
      }
    }, 'keyup');

    const onBlur = () => { releaseKey(); stopTone(); };
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => {
      window.removeEventListener('blur', onBlur);
      stopTone();
    });

    // Pointer interaction on Canvas
    let pointerOnKey = false;
    function getPos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    const onPointerDown = (e) => {
      const p = getPos(e);
      for (let i = hitZones.length - 1; i >= 0; i--) {
        const z = hitZones[i];
        if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) {
          if (z.id === 'brassKey') {
            pointerOnKey = true;
            pressKey();
          } else {
            z.onClick();
          }
          return;
        }
      }
    };
    const onPointerUp = () => {
      if (pointerOnKey) {
        pointerOnKey = false;
        releaseKey();
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    // Helper drawing routines
    function roundRect(x, y, w, h, r) {
      c2d.beginPath();
      c2d.roundRect(x, y, w, h, r);
    }

    function drawBrassButton(id, x, y, w, h, label, active, onClick, fontSize = 13) {
      hitZones.push({ id, x, y, w, h, onClick });
      const grad = c2d.createLinearGradient(x, y, x, y + h);
      if (active) {
        grad.addColorStop(0, '#fde68a');
        grad.addColorStop(1, '#c8924f');
      } else {
        grad.addColorStop(0, '#5a412e');
        grad.addColorStop(1, '#36261b');
      }
      roundRect(x, y, w, h, 7);
      c2d.fillStyle = grad;
      c2d.fill();
      c2d.strokeStyle = active ? '#fff3c4' : '#a87c4f';
      c2d.lineWidth = 1.5;
      c2d.stroke();
      c2d.fillStyle = active ? '#261c15' : '#fde68a';
      c2d.font = `700 ${fontSize}px "PingFang SC","Noto Sans SC",monospace`;
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      c2d.fillText(label, x + w / 2, y + h / 2 + 0.5);
    }

    function drawRivet(x, y, r = 5) {
      const g = c2d.createRadialGradient(x - 1.5, y - 1.5, 0.5, x, y, r);
      g.addColorStop(0, '#fde68a');
      g.addColorStop(0.6, '#b07d48');
      g.addColorStop(1, '#3b2819');
      c2d.fillStyle = g;
      c2d.beginPath();
      c2d.arc(x, y, r, 0, Math.PI * 2);
      c2d.fill();
    }

    function drawReel(cx, cy, r, angle) {
      c2d.save();
      c2d.translate(cx, cy);
      c2d.rotate(angle);
      const rg = c2d.createRadialGradient(0, 0, 4, 0, 0, r);
      rg.addColorStop(0, '#fde68a');
      rg.addColorStop(0.55, '#b8834a');
      rg.addColorStop(1, '#5e3f22');
      c2d.fillStyle = rg;
      c2d.beginPath();
      c2d.arc(0, 0, r, 0, Math.PI * 2);
      c2d.fill();
      c2d.strokeStyle = '#261c15';
      c2d.lineWidth = 2;
      c2d.stroke();
      // Cutout spokes
      c2d.fillStyle = '#261c15';
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        c2d.beginPath();
        c2d.arc(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54, r * 0.18, 0, Math.PI * 2);
        c2d.fill();
      }
      c2d.fillStyle = '#fde68a';
      c2d.beginPath();
      c2d.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      c2d.fill();
      c2d.restore();
    }

    function drawMeterAndLamp(mx, my, r) {
      // Analog Brass Micro-ammeter
      c2d.save();
      c2d.beginPath();
      c2d.arc(mx, my, r, 0, Math.PI * 2);
      c2d.fillStyle = '#f8ebc7';
      c2d.fill();
      c2d.lineWidth = 5;
      c2d.strokeStyle = '#b9864e';
      c2d.stroke();
      c2d.lineWidth = 1.5;
      c2d.strokeStyle = '#3b2616';
      c2d.stroke();

      // Scale ticks
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * 1.15 + (i / 10) * Math.PI * 0.7;
        const x1 = mx + Math.cos(a) * (r * 0.65);
        const y1 = my + Math.sin(a) * (r * 0.65);
        const x2 = mx + Math.cos(a) * (r * 0.85);
        const y2 = my + Math.sin(a) * (r * 0.85);
        c2d.beginPath();
        c2d.moveTo(x1, y1);
        c2d.lineTo(x2, y2);
        c2d.strokeStyle = i >= 8 ? '#b91c1c' : '#3a291a';
        c2d.lineWidth = i % 5 === 0 ? 2 : 1;
        c2d.stroke();
      }
      c2d.fillStyle = '#4a3522';
      c2d.font = `700 ${Math.max(10, r * 0.25)}px monospace`;
      c2d.textAlign = 'center';
      c2d.fillText('mA', mx, my + r * 0.35);

      // Needle
      const na = Math.PI * 1.15 + needle * Math.PI * 0.66;
      c2d.beginPath();
      c2d.moveTo(mx, my + r * 0.15);
      c2d.lineTo(mx + Math.cos(na) * (r * 0.76), my + Math.sin(na) * (r * 0.76));
      c2d.strokeStyle = '#b91c1c';
      c2d.lineWidth = 2.2;
      c2d.stroke();
      drawRivet(mx, my + r * 0.15, 4);

      // Edison Signal Lamp right next to meter
      const lx = mx + r * 2.15;
      const ly = my;
      const lr = r * 0.62;
      if (lampGlow > 0.03) {
        const bloom = c2d.createRadialGradient(lx, ly, 2, lx, ly, lr * 3.1);
        bloom.addColorStop(0, `rgba(253, 230, 138, ${0.75 * lampGlow})`);
        bloom.addColorStop(0.5, `rgba(217, 119, 6, ${0.32 * lampGlow})`);
        bloom.addColorStop(1, 'rgba(217, 119, 6, 0)');
        c2d.fillStyle = bloom;
        c2d.beginPath();
        c2d.arc(lx, ly, lr * 3.1, 0, Math.PI * 2);
        c2d.fill();
      }
      c2d.beginPath();
      c2d.arc(lx, ly, lr + 4, 0, Math.PI * 2);
      c2d.fillStyle = '#8b6236';
      c2d.fill();
      const bg = c2d.createRadialGradient(lx - lr * 0.25, ly - lr * 0.25, 2, lx, ly, lr);
      bg.addColorStop(0, lampGlow > 0.2 ? '#fffbeb' : '#856542');
      bg.addColorStop(0.6, lampGlow > 0.2 ? '#fbbf24' : '#4a3420');
      bg.addColorStop(1, '#2a1d13');
      c2d.fillStyle = bg;
      c2d.beginPath();
      c2d.arc(lx, ly, lr, 0, Math.PI * 2);
      c2d.fill();
      c2d.fillStyle = '#d4a373';
      c2d.font = '600 11px "PingFang SC",sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText('信号灯', lx, ly + lr + 15);
      c2d.restore();
    }

    function drawStraightKey(cx, cy, kw, kh) {
      hitZones.push({ id: 'brassKey', x: cx - kw / 2, y: cy - kh / 2, w: kw, h: kh, onClick: () => {} });
      c2d.save();
      // Mahogany & brass base plate
      roundRect(cx - kw * 0.48, cy + kh * 0.08, kw * 0.96, kh * 0.42, 10);
      const baseG = c2d.createLinearGradient(0, cy, 0, cy + kh * 0.5);
      baseG.addColorStop(0, '#4f3624');
      baseG.addColorStop(1, '#1d140e');
      c2d.fillStyle = baseG;
      c2d.fill();
      c2d.strokeStyle = '#c59259';
      c2d.lineWidth = 2;
      c2d.stroke();

      // Contact anvil on left
      c2d.fillStyle = '#d4a373';
      c2d.fillRect(cx - kw * 0.3, cy + kh * 0.02, 18, 12);
      // Fulcrum post
      c2d.fillStyle = '#b9864e';
      c2d.fillRect(cx + kw * 0.08, cy - kh * 0.14, 16, kh * 0.28);

      // Pivoting brass lever arm
      const tilt = keyDepress * 0.11;
      c2d.translate(cx + kw * 0.16, cy - kh * 0.08);
      c2d.rotate(-tilt);
      const armG = c2d.createLinearGradient(0, -10, 0, 10);
      armG.addColorStop(0, '#fde68a');
      armG.addColorStop(0.5, '#d4a373');
      armG.addColorStop(1, '#7c5328');
      roundRect(-kw * 0.58, -7, kw * 0.78, 14, 5);
      c2d.fillStyle = armG;
      c2d.fill();
      c2d.strokeStyle = '#3b2412';
      c2d.lineWidth = 1.2;
      c2d.stroke();

      // Contact stud under lever
      c2d.fillStyle = '#fde68a';
      c2d.fillRect(-kw * 0.46, 7, 10, 8);

      // Ebonite round knob
      const kx = -kw * 0.44, ky = -18;
      c2d.fillStyle = '#b9864e';
      c2d.fillRect(kx - 5, ky + 6, 10, 14);
      const knobG = c2d.createRadialGradient(kx - 6, ky - 4, 2, kx, ky, 26);
      knobG.addColorStop(0, '#5c4b42');
      knobG.addColorStop(0.6, '#231a15');
      knobG.addColorStop(1, '#0c0806');
      c2d.fillStyle = knobG;
      c2d.beginPath();
      c2d.ellipse(kx, ky, 28, 13, 0, 0, Math.PI * 2);
      c2d.fill();
      c2d.strokeStyle = '#d4a373';
      c2d.lineWidth = 1.4;
      c2d.stroke();
      drawRivet(0, 0, 6);
      c2d.restore();

      c2d.fillStyle = '#d4a373';
      c2d.font = '600 12px "PingFang SC",sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText('按住【空格】或点击黄铜电键发报', cx, cy + kh * 0.42);
    }

    function drawRefModal() {
      const mw = Math.min(W - 40, 560);
      const mh = Math.min(H - 90, 320);
      const mx = (W - mw) / 2;
      const my = (H - mh) / 2 + 12;
      hitZones.push({ id: 'modalBackdrop', x: 0, y: 0, w: W, h: H, onClick: () => { showRef = false; } });
      hitZones.push({ id: 'modalBody', x: mx, y: my, w: mw, h: mh, onClick: () => {} });
      c2d.save();
      c2d.fillStyle = 'rgba(18, 12, 8, 0.78)';
      c2d.fillRect(0, 0, W, H);
      roundRect(mx, my, mw, mh, 12);
      c2d.fillStyle = '#f6e7c1';
      c2d.fill();
      c2d.strokeStyle = '#b9864e';
      c2d.lineWidth = 4;
      c2d.stroke();
      c2d.fillStyle = '#261c15';
      c2d.font = '700 16px "PingFang SC",serif';
      c2d.textAlign = 'left';
      c2d.fillText('国际摩斯电码黄铜速查铭牌', mx + 20, my + 28);
      drawBrassButton('closeRef', mx + mw - 78, my + 12, 62, 28, '关闭', true, () => { showRef = false; }, 12);

      const letters = Object.keys(MORSE);
      const cols = 4;
      const rows = Math.ceil(letters.length / cols);
      const cellW = (mw - 36) / cols;
      const cellH = (mh - 62) / rows;
      for (let i = 0; i < letters.length; i++) {
        const ch = letters[i];
        const col = Math.floor(i / rows);
        const row = i % rows;
        const x = mx + 22 + col * cellW;
        const y = my + 56 + row * cellH;
        c2d.fillStyle = '#261c15';
        c2d.font = '700 14px monospace';
        c2d.textAlign = 'left';
        c2d.fillText(ch, x, y);
        c2d.fillStyle = '#92400e';
        c2d.font = '700 15px monospace';
        c2d.fillText(MORSE[ch].replace(/\./g, '•').replace(/-/g, '━'), x + 22, y);
      }
      c2d.restore();
    }

    function update(dt) {
      const now = performance.now();
      // Auto-commit letter after inter-letter pause in transmit mode
      if (mode === 'tx' && !keyDown && curCode.length > 0 && lastReleaseAt > 0 && now - lastReleaseAt > 620) {
        commitTxLetter();
      }
      // Receive playback timeline
      if (mode === 'rx' && rxPlaying) {
        const elapsed = now - rxStartMs;
        while (rxCursor < rxQueue.length && elapsed >= rxQueue[rxCursor].start) {
          const ev = rxQueue[rxCursor];
          if (ev.on) {
            rxSignalOn = true;
            startTone(680);
            rxRevealedTape.push({ type: ev.sym });
            if (rxRevealedTape.length > 34) rxRevealedTape.shift();
            reelAngle += 0.25;
          } else {
            rxSignalOn = false;
            stopTone();
            if (ev.sep) rxRevealedTape.push({ type: 'sep' });
            if (ev.done) rxPlaying = false;
          }
          rxCursor++;
        }
        if (rxSignalOn) reelAngle += dt * 1.4;
      }

      const activeSig = (mode === 'tx' && keyDown) || (mode === 'rx' && rxSignalOn);
      lampGlow = ctx.utils.lerp(lampGlow, activeSig ? 1 : 0, Math.min(1, dt * 18));
      needle = ctx.utils.lerp(needle, activeSig ? 0.85 + Math.sin(now * 0.05) * 0.06 : 0, Math.min(1, dt * 14));
      keyDepress = ctx.utils.lerp(keyDepress, keyDown ? 1 : 0, Math.min(1, dt * 22));
      if (keyDown) reelAngle += dt * 1.8;

      if (feedback.timer > 0) feedback.timer = Math.max(0, feedback.timer - dt);

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 320 * dt;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
    }

    function render() {
      hitZones = [];
      // 1. Mahogany desk & cast-iron telegraph baseplate
      const bg = c2d.createRadialGradient(W * 0.5, H * 0.25, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
      bg.addColorStop(0, '#3a2a1e');
      bg.addColorStop(0.65, '#261c15');
      bg.addColorStop(1, '#16100b');
      c2d.fillStyle = bg;
      c2d.fillRect(0, 0, W, H);

      // Subtle wood grain & brass frame border
      c2d.strokeStyle = 'rgba(212, 163, 115, 0.28)';
      c2d.lineWidth = 2;
      roundRect(10, 10, W - 20, H - 20, 12);
      c2d.stroke();
      drawRivet(22, 22); drawRivet(W - 22, 22);
      drawRivet(22, H - 22); drawRivet(W - 22, H - 22);

      // 2. Top brass control bar
      const topY = 20;
      const bw = Math.min(104, (W - 70) / 5);
      drawBrassButton('modeTx', 34, topY, bw, 32, '拍发电报', mode === 'tx', () => {
        if (mode !== 'tx') { mode = 'tx'; loadStage(stage); ctx.audio.sfx('click', 'wood'); }
      }, 13);
      drawBrassButton('modeRx', 40 + bw, topY, bw, 32, '听码译文', mode === 'rx', () => {
        if (mode !== 'rx') { mode = 'rx'; loadStage(stage); ctx.audio.sfx('click', 'wood'); }
      }, 13);

      if (mode === 'tx') {
        drawBrassButton('toggleGuide', W - 34 - bw * 2 - 8, topY, bw, 32, showGuide ? '提示:开' : '提示:关', showGuide, () => {
          showGuide = !showGuide; ctx.audio.sfx('click', 'wood');
        }, 12);
      } else {
        drawBrassButton('toggleSpeed', W - 34 - bw * 3 - 14, topY, bw * 0.92, 32, `语速:${SPEEDS[speedIdx].label}`, false, () => {
          speedIdx = (speedIdx + 1) % SPEEDS.length; startBroadcast(); ctx.audio.sfx('click', 'wood');
        }, 12);
        drawBrassButton('toggleBlind', W - 34 - bw * 2 - 8, topY, bw, 32, blindMode ? '盲听×1.5' : '显带模式', blindMode, () => {
          blindMode = !blindMode; ctx.audio.sfx('click', 'wood');
        }, 12);
      }
      drawBrassButton('toggleRef', W - 34 - bw, topY, bw, 32, '电码表', showRef, () => {
        showRef = !showRef; ctx.audio.sfx('click', 'paper');
      }, 13);

      // 3. Dispatch slip (Target / Input card)
      const cardW = Math.min(W - 72, 580);
      const cardH = Math.min(110, H * 0.22);
      const cardX = (W - cardW) / 2;
      const cardY = 64;
      roundRect(cardX, cardY, cardW, cardH, 8);
      c2d.fillStyle = '#f5e6c4';
      c2d.fill();
      c2d.strokeStyle = '#b9864e';
      c2d.lineWidth = 2;
      c2d.stroke();

      c2d.fillStyle = '#78350f';
      c2d.font = '700 12px "PingFang SC",serif';
      c2d.textAlign = 'left';
      c2d.fillText(
        mode === 'tx' ? `发报单 #${String(stage + 1).padStart(2, '0')} · ${target.cn}` : `截获加密电报 #${String(stage + 1).padStart(2, '0')} · 长度 ${target.w.length} 字母`,
        cardX + 14, cardY + 18
      );
      c2d.textAlign = 'right';
      c2d.fillText(`得分 ${score} · 连击 ${streak}`, cardX + cardW - 14, cardY + 18);

      // Letter boxes on slip
      const letters = target.w.split('');
      const boxS = Math.min(46, (cardW - 40) / Math.max(letters.length, 4) - 8);
      const rowW = letters.length * (boxS + 8) - 8;
      const startX = W / 2 - rowW / 2;
      const boxY = cardY + 30;
      for (let i = 0; i < letters.length; i++) {
        const bx = startX + i * (boxS + 8);
        const isDone = mode === 'tx' ? i < txCharIdx : i < rxInput.length;
        const isCur = mode === 'tx' ? i === txCharIdx : i === rxInput.length;
        roundRect(bx, boxY, boxS, boxS, 6);
        c2d.fillStyle = isDone ? '#d4a373' : isCur ? '#fffbeb' : '#ead5a7';
        c2d.fill();
        c2d.strokeStyle = isCur ? '#b45309' : '#8c6239';
        c2d.lineWidth = isCur ? 2.5 : 1.2;
        c2d.stroke();

        const ch = mode === 'tx' ? letters[i] : (rxInput[i] || '');
        c2d.fillStyle = '#261c15';
        c2d.font = `800 ${Math.round(boxS * 0.52)}px monospace`;
        c2d.textAlign = 'center';
        c2d.textBaseline = 'middle';
        c2d.fillText(ch, bx + boxS / 2, boxY + boxS / 2 + 1);

        if (mode === 'tx' && showGuide && i === txCharIdx) {
          c2d.fillStyle = '#9a3412';
          c2d.font = '700 13px monospace';
          c2d.fillText(MORSE[letters[i]].replace(/\./g, '•').replace(/-/g, '━'), bx + boxS / 2, boxY + boxS + 13);
        }
      }

      // Live candidate preview in transmit mode
      if (mode === 'tx' && curCode) {
        const cand = REV_MORSE[curCode] || '?';
        c2d.fillStyle = '#92400e';
        c2d.font = '700 13px monospace';
        c2d.textAlign = 'right';
        c2d.fillText(`输入: ${curCode.replace(/\./g, '•').replace(/-/g, '━')} → ${cand}`, cardX + cardW - 14, cardY + cardH - 12);
      }

      // 4. Moving Paper Ticker Tape + Brass Reels
      const tapeY = cardY + cardH + 18;
      const tapeH = 48;
      const reelR = 26;
      const tapeLeft = 64;
      const tapeRight = W - 64;

      // Paper strip
      c2d.fillStyle = '#fde68a';
      c2d.fillRect(tapeLeft, tapeY, tapeRight - tapeLeft, tapeH);
      c2d.strokeStyle = '#b9864e';
      c2d.lineWidth = 2;
      c2d.strokeRect(tapeLeft, tapeY, tapeRight - tapeLeft, tapeH);
      // Perforation guide holes
      c2d.fillStyle = 'rgba(38, 28, 21, 0.22)';
      for (let x = tapeLeft + 12; x < tapeRight - 8; x += 18) {
        c2d.fillRect(x, tapeY + 4, 3, 3);
        c2d.fillRect(x, tapeY + tapeH - 7, 3, 3);
      }

      // Marks on tape
      const marks = mode === 'tx' ? tapeMarks : (blindMode ? [] : rxRevealedTape);
      if (mode === 'rx' && blindMode) {
        c2d.fillStyle = '#5c4028';
        c2d.fillRect(tapeLeft + 2, tapeY + 2, tapeRight - tapeLeft - 4, tapeH - 4);
        c2d.fillStyle = '#fde68a';
        c2d.font = '700 13px "PingFang SC",sans-serif';
        c2d.textAlign = 'center';
        c2d.textBaseline = 'middle';
        c2d.fillText('黄铜盲听护罩已闭合（仅凭听觉与信号灯译报，得分 ×1.5）', W / 2, tapeY + tapeH / 2);
      } else {
        c2d.save();
        c2d.beginPath();
        c2d.rect(tapeLeft + 6, tapeY, tapeRight - tapeLeft - 12, tapeH);
        c2d.clip();
        let drawX = tapeRight - 26;
        for (let i = marks.length - 1; i >= 0 && drawX > tapeLeft - 20; i--) {
          const m = marks[i];
          if (m.type === '.') {
            drawX -= 14;
            c2d.fillStyle = '#261c15';
            c2d.beginPath();
            c2d.arc(drawX + 5, tapeY + tapeH * 0.44, 4.2, 0, Math.PI * 2);
            c2d.fill();
          } else if (m.type === '-') {
            drawX -= 26;
            c2d.fillStyle = '#261c15';
            roundRect(drawX + 2, tapeY + tapeH * 0.44 - 3.5, 20, 7, 3);
            c2d.fill();
          } else if (m.type === 'sep') {
            drawX -= 12;
            c2d.strokeStyle = 'rgba(146,64,14,0.35)';
            c2d.beginPath();
            c2d.moveTo(drawX + 6, tapeY + 9);
            c2d.lineTo(drawX + 6, tapeY + tapeH - 9);
            c2d.stroke();
          } else if (m.type === 'char') {
            drawX -= 16;
            c2d.fillStyle = m.ok ? '#15803d' : '#b91c1c';
            c2d.font = '800 13px monospace';
            c2d.textAlign = 'center';
            c2d.textBaseline = 'middle';
            c2d.fillText(m.ch, drawX + 8, tapeY + tapeH * 0.78);
          }
        }
        c2d.restore();
      }
      drawReel(tapeLeft - 8, tapeY + tapeH / 2, reelR, reelAngle);
      drawReel(tapeRight + 8, tapeY + tapeH / 2, reelR, reelAngle);

      // 5. Status feedback ribbon
      const fbY = tapeY + tapeH + 20;
      c2d.fillStyle = feedback.color;
      c2d.font = '600 13px "PingFang SC",sans-serif';
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      c2d.fillText(feedback.text, W / 2, fbY);

      // 6. Lower Console: Meter + Lamp + Mode Controls
      const consoleTop = fbY + 18;
      const consoleH = Math.max(120, H - consoleTop - 22);

      if (mode === 'tx') {
        const meterR = Math.min(34, consoleH * 0.26, W * 0.065);
        drawMeterAndLamp(Math.max(76, W * 0.16), consoleTop + consoleH * 0.48, meterR);
        drawStraightKey(W * 0.56, consoleTop + consoleH * 0.42, Math.min(240, W * 0.36), Math.min(115, consoleH * 0.65));

        // Quick tactile dot/dash/commit buttons
        const btnY = H - 56;
        const qbw = Math.min(92, (W - 100) / 4);
        const gx = W * 0.56 - (qbw * 3 + 16) / 2;
        drawBrassButton('qDot', gx, btnY, qbw, 34, '• 点 (J)', false, () => quickPulse('.'), 13);
        drawBrassButton('qDash', gx + qbw + 8, btnY, qbw, 34, '━ 划 (K)', false, () => quickPulse('-'), 13);
        drawBrassButton('qCommit', gx + (qbw + 8) * 2, btnY, qbw, 34, '确认 (↵)', true, () => commitTxLetter(), 13);
      } else {
        // Receive mode: compact meter+lamp on left, engraved typewriter keybank on right/center
        const compact = W < 620;
        if (!compact) {
          drawMeterAndLamp(78, consoleTop + consoleH * 0.46, Math.min(30, consoleH * 0.24));
        }
        const kbX = compact ? 24 : 210;
        const kbW = W - kbX - 24;
        const keyGap = 5;
        const kw = Math.min(40, (kbW - keyGap * 9) / 10);
        const kh = Math.min(34, (consoleH - 46) / 3 - 5);
        for (let r = 0; r < QWERTY.length; r++) {
          const row = QWERTY[r];
          const rw = row.length * (kw + keyGap) - keyGap;
          const rx0 = kbX + (kbW - rw) / 2;
          const ry = consoleTop + 4 + r * (kh + 6);
          for (let c = 0; c < row.length; c++) {
            const ch = row[c];
            drawBrassButton(`k_${ch}`, rx0 + c * (kw + keyGap), ry, kw, kh, ch, false, () => typeRxChar(ch), 13);
          }
        }
        const actY = consoleTop + 4 + 3 * (kh + 6) + 4;
        const abw = Math.min(108, (kbW - 18) / 3);
        const ax0 = kbX + (kbW - (abw * 3 + 16)) / 2;
        drawBrassButton('rxReplay', ax0, actY, abw, 34, rxPlaying ? '播报中…' : '重播 (空格)', rxPlaying, () => startBroadcast(), 12);
        drawBrassButton('rxBack', ax0 + abw + 8, actY, abw, 34, '退格 (⌫)', false, () => {
          rxInput = rxInput.slice(0, -1); ctx.audio.sfx('click', 'paper');
        }, 12);
        drawBrassButton('rxSub', ax0 + (abw + 8) * 2, actY, abw, 34, '提交译文', true, () => submitRx(), 12);
      }

      // Sparks
      for (const s of sparks) {
        c2d.fillStyle = `rgba(254, 240, 138, ${Math.min(1, s.life * 3)})`;
        c2d.beginPath();
        c2d.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
        c2d.fill();
      }

      if (showRef) drawRefModal();
    }

    loadStage(0);
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        stopTone();
        score = 0;
        streak = 0;
        showRef = false;
        ctx.reportScore(0);
        ctx.reportState('playing');
        loadStage(0);
      },
      destroy() {
        stopTone();
      },
    };
  },
};
