// g089 — 精钢金库密码盘 (Bank Vault Dial Cracker)
// Visual Style: 银行金库精钢表盘 | Palette: #1f2937, #94a3b8, #ef4444

const TICKS = 60;
const VAULTS = [
  { name: '支行银库', time: 65, tol: 1.55, decoys: 0, bonus: 300 },
  { name: '商业金库', time: 58, tol: 1.35, decoys: 0, bonus: 420 },
  { name: '钻石秘库', time: 54, tol: 1.15, decoys: 1, bonus: 560 },
  { name: '黄金国库', time: 50, tol: 1.00, decoys: 1, bonus: 720 },
  { name: '联邦穹顶', time: 46, tol: 0.90, decoys: 2, bonus: 950 },
];
const DIRS = [1, -1, 1]; // CW, CCW, CW

function wrapTick(v) {
  return ((v % TICKS) + TICKS) % TICKS;
}

function tickDist(a, b) {
  const d = Math.abs(wrapTick(a) - wrapTick(b));
  return Math.min(d, TICKS - d);
}

export default {
  id: 'g089',
  mount(container, ctx) {
    container.innerHTML = '';
    const canvasObj = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: c, resize } = canvasObj;
    let W = canvasObj.w;
    let H = canvasObj.h;

    let vaultIdx = 0;
    let score = 0;
    let state = 'playing'; // 'playing' | 'vault_open' | 'won' | 'gameover'
    let timeLeft = VAULTS[0].time;
    let dialPos = 0;       // continuous 0..60
    let dialVel = 0;       // ticks/sec
    let lastIntTick = 0;
    let targets = [15, 40, 25];
    let decoys = [];
    let step = 0;          // 0, 1, 2
    let unlocked = [false, false, false];
    let boltAnim = [0, 0, 0];
    let dirProgress = 0;   // ticks rotated in required direction
    let engaged = false;
    let alarmFlash = 0;
    let lockPulse = 0;
    let openAnim = 0;
    let shake = 0;
    let waveBuf = new Array(56).fill(0);
    let sparks = [];
    let feedbackMsg = '顺时针旋转表盘，细听棘轮落销声与热力仪！';
    let feedbackColor = '#94a3b8';

    const keys = { left: false, right: false, shift: false };
    let dragging = false;
    let dragLastAngle = 0;
    let dialGeom = { cx: 0, cy: 0, r: 120, hubR: 38 };

    function spawnSparks(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 170;
        sparks.push({
          x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.35, maxLife: 0.7, color,
        });
      }
    }

    function generateVault(vIdx) {
      const v = VAULTS[vIdx];
      const rng = ctx.utils.createSeededRng(8901 + vIdx * 137 + Math.floor(Math.random() * 997));
      const picks = [];
      let prev = 0;
      for (let i = 0; i < 3; i++) {
        let cand = Math.floor(rng() * TICKS);
        let guard = 0;
        while ((tickDist(cand, prev) < 11 || picks.some((p) => tickDist(cand, p) < 9)) && guard++ < 80) {
          cand = Math.floor(rng() * TICKS);
        }
        picks.push(cand);
        prev = cand;
      }
      targets = picks;
      decoys = [];
      for (let k = 0; k < 3; k++) {
        const list = [];
        for (let d = 0; d < v.decoys; d++) {
          let dc = Math.floor(rng() * TICKS);
          let g = 0;
          while ((tickDist(dc, targets[k]) < 12 || list.some((x) => tickDist(dc, x) < 10)) && g++ < 60) {
            dc = Math.floor(rng() * TICKS);
          }
          list.push(dc);
        }
        decoys.push(list);
      }
      step = 0;
      unlocked = [false, false, false];
      boltAnim = [0, 0, 0];
      dialPos = 0;
      dialVel = 0;
      lastIntTick = 0;
      dirProgress = 0;
      engaged = false;
      timeLeft = v.time;
      alarmFlash = 0;
      openAnim = 0;
      state = 'playing';
      feedbackMsg = `金库 ${vIdx + 1}/5 [${v.name}]：先顺时针旋转 ↻ 寻找第 1 重密码`;
      feedbackColor = '#cbd5e1';
      updateHud();
    }

    function updateHud() {
      const v = VAULTS[vaultIdx];
      ctx.setHudInfo(`${v.name} (${vaultIdx + 1}/5) · 密码锁 ${step}/3 · 警报 ${Math.ceil(timeLeft)}s · 积分 ${score}`);
    }

    function computeHeat() {
      if (state !== 'playing') return { heat: 0, isTrueSweet: false };
      if (!engaged) return { heat: 0.06, isTrueSweet: false };
      const v = VAULTS[vaultIdx];
      const d = tickDist(dialPos, targets[step]);
      let heat = 0;
      if (d < 13) {
        heat = Math.pow(1 - d / 13, 2.2);
      }
      // Subtle weaker decoy blips on harder vaults (capped at 0.56)
      for (const dc of decoys[step] || []) {
        const dd = tickDist(dialPos, dc);
        if (dd < 7) {
          heat = Math.max(heat, Math.pow(1 - dd / 7, 2.1) * 0.56);
        }
      }
      return { heat: ctx.utils.clamp(heat, 0, 1), isTrueSweet: d <= v.tol };
    }

    function playRatchetSound(intTick) {
      const v = VAULTS[vaultIdx];
      const d = engaged ? tickDist(intTick, targets[step]) : 30;
      if (engaged && d <= Math.max(1, Math.round(v.tol))) {
        // Distinct deep resonant tumbler-drop click!
        ctx.audio.playTone(230, 0.065, 'triangle', 0.34, 155);
        ctx.audio.playNoise(0.032, 0.24, 900, 3200);
      } else if (engaged && d <= 4) {
        // Warm tensioned click near sweet spot
        ctx.audio.playTone(540 - d * 25, 0.038, 'triangle', 0.2, 340);
        ctx.audio.playNoise(0.022, 0.16, 1400, 4800);
      } else {
        // Crisp machined steel ratchet tick
        ctx.audio.playNoise(0.018, 0.14, 2400, 6200);
        ctx.audio.playTone(1120, 0.022, 'sine', 0.09, 780);
      }
    }

    function rotateBy(deltaTicks) {
      if (state !== 'playing' || deltaTicks === 0) return;
      const reqDir = DIRS[step];
      // Clockwise increases dial reading or decreases? On a real safe dial, turning dial CW moves numbers down under top index,
      // but intuitively right-arrow/CW increasing the dial needle/number feels super natural visually when the dial rotates CW with index at top.
      // Let's make deltaTicks > 0 mean clockwise visual rotation & increment dialPos smoothly!
      dialPos = wrapTick(dialPos + deltaTicks);
      if (Math.sign(deltaTicks) === reqDir) {
        dirProgress += Math.abs(deltaTicks);
        if (dirProgress >= 3.2) engaged = true;
      }
      const curInt = Math.floor(dialPos);
      if (curInt !== lastIntTick) {
        lastIntTick = curInt;
        playRatchetSound(curInt);
      }
    }

    function attemptLock() {
      if (state === 'vault_open') {
        if (vaultIdx < VAULTS.length - 1) {
          vaultIdx++;
          generateVault(vaultIdx);
          ctx.audio.sfx('score', 'default');
        }
        return;
      }
      if (state === 'gameover' || state === 'won') {
        restart();
        return;
      }
      if (!engaged) {
        ctx.audio.sfx('error', 'default');
        shake = 6;
        feedbackMsg = `方向未就位！请先${DIRS[step] > 0 ? '顺时针 ↻' : '逆时针 ↺'}旋转表盘`;
        feedbackColor = '#f59e0b';
        return;
      }

      const v = VAULTS[vaultIdx];
      const d = tickDist(dialPos, targets[step]);
      if (d <= v.tol) {
        // Tumbler unlocked!
        unlocked[step] = true;
        lockPulse = 1;
        const accPts = Math.round((1 - d / v.tol) * 80) + 120;
        score += accPts;
        ctx.reportScore(score);
        ctx.audio.sfx('drum', 'default');
        ctx.audio.sfx('bell', 'default');
        spawnSparks(dialGeom.cx, dialGeom.cy - dialGeom.r, '#facc15', 18);

        step++;
        dirProgress = 0;
        engaged = false;

        if (step >= 3) {
          // Vault cracked!
          const timeBonus = Math.round(timeLeft * 12);
          score += v.bonus + timeBonus;
          ctx.reportScore(score);
          state = vaultIdx === VAULTS.length - 1 ? 'won' : 'vault_open';
          if (state === 'won') ctx.reportState('won');
          ctx.audio.sfx('win', 'default');
          spawnSparks(dialGeom.cx, dialGeom.cy, '#facc15', 34);
          feedbackMsg = state === 'won'
            ? `传奇通关！五座精钢金库全数开启！最终积分 ${score}`
            : `[${v.name}] 三重插销已解锁！时间奖励 +${timeBonus}，按空格进入下一金库`;
          feedbackColor = '#4ade80';
        } else {
          feedbackMsg = `第 ${step} 重插销开启 (+${accPts})！现在${DIRS[step] > 0 ? '顺时针 ↻' : '逆时针 ↺'}寻找第 ${step + 1} 重密码`;
          feedbackColor = '#86efac';
        }
        updateHud();
      } else {
        // Missed lock -> alarm surge!
        timeLeft = Math.max(0, timeLeft - 6);
        alarmFlash = 1;
        shake = 12;
        ctx.audio.sfx('error', 'default');
        spawnSparks(dialGeom.cx, dialGeom.cy - dialGeom.r, '#ef4444', 12);
        feedbackMsg = `锁定偏差！触发警报惩罚 -6秒，留意热力峰值与沉闷落销声！`;
        feedbackColor = '#ef4444';
        if (timeLeft <= 0) triggerGameOver();
        updateHud();
      }
    }

    function triggerGameOver() {
      state = 'gameover';
      alarmFlash = 1;
      ctx.audio.sfx('lose', 'default');
      ctx.reportState('gameover');
      feedbackMsg = `警报大作！金库全面封锁，按空格或点击表盘重新挑战`;
      feedbackColor = '#ef4444';
      updateHud();
    }

    // Input events
    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = true;
      if (e.key === 'Shift') keys.shift = true;
      if (e.key === ' ' || e.key === 'Enter') attemptLock();
      if (e.key.toLowerCase() === 'r' && (state === 'gameover' || state === 'won')) restart();
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = false;
      if (e.key === 'Shift') keys.shift = false;
    }, 'keyup');

    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (state !== 'playing') {
        attemptLock();
        return;
      }
      const d = ctx.utils.dist(mx, my, dialGeom.cx, dialGeom.cy);
      if (d <= dialGeom.hubR + 6) {
        attemptLock();
        return;
      }
      if (d <= dialGeom.r + 36) {
        dragging = true;
        dragLastAngle = Math.atan2(my - dialGeom.cy, mx - dialGeom.cx);
        canvas.setPointerCapture?.(e.pointerId);
      }
    };

    const onPointerMove = (e) => {
      if (!dragging || state !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const ang = Math.atan2(my - dialGeom.cy, mx - dialGeom.cx);
      let da = ang - dragLastAngle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      dragLastAngle = ang;
      const deltaTicks = (da / (Math.PI * 2)) * TICKS;
      rotateBy(deltaTicks);
    };

    const onPointerUp = () => { dragging = false; };

    const onWheel = (e) => {
      e.preventDefault();
      if (state !== 'playing') return;
      const stepAmt = e.shiftKey ? 0.25 : 0.65;
      rotateBy(e.deltaY > 0 ? stepAmt : -stepAmt);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    });

    ctx.onResize(() => {
      const s = resize();
      W = s.w;
      H = s.h;
    });

    function drawSteelBackdrop() {
      const bg = c.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#273242');
      bg.addColorStop(0.5, '#1f2937');
      bg.addColorStop(1, '#111827');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Subtle brushed horizontal steel micro-lines
      c.strokeStyle = 'rgba(148,163,184,0.045)';
      c.lineWidth = 1;
      c.beginPath();
      for (let y = 0; y < H; y += 4) {
        c.moveTo(0, y); c.lineTo(W, y);
      }
      c.stroke();

      // Vault door armored frame
      c.strokeStyle = '#334155';
      c.lineWidth = 4;
      c.strokeRect(10, 10, W - 20, H - 20);

      // Corner hex rivets
      const rivets = [[24, 24], [W - 24, 24], [24, H - 24], [W - 24, H - 24]];
      for (const [rx, ry] of rivets) {
        c.fillStyle = '#64748b';
        c.beginPath(); c.arc(rx, ry, 7, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#334155';
        c.beginPath(); c.arc(rx, ry, 3.2, 0, Math.PI * 2); c.fill();
      }
    }

    function drawTopPanel() {
      const v = VAULTS[vaultIdx];
      // Top steel nameplate bar
      c.fillStyle = 'rgba(15,23,42,0.78)';
      c.beginPath(); c.roundRect(42, 16, W - 84, 46, 6); c.fill();
      c.strokeStyle = '#475569';
      c.lineWidth = 1.5;
      c.stroke();

      // Vault title & progress
      c.fillStyle = '#e2e8f0';
      c.font = 'bold 14px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`第 ${vaultIdx + 1}/5 座 · ${v.name}`, 56, 39);

      // 3 tumbler code slots in center
      const slotW = 54, gap = 10;
      const startX = W / 2 - (slotW * 3 + gap * 2) / 2;
      for (let i = 0; i < 3; i++) {
        const sx = startX + i * (slotW + gap);
        const isCur = state === 'playing' && i === step;
        c.fillStyle = unlocked[i] ? '#14532d' : (isCur ? '#334155' : '#0f172a');
        c.beginPath(); c.roundRect(sx, 23, slotW, 32, 4); c.fill();
        c.strokeStyle = unlocked[i] ? '#22c55e' : (isCur ? '#ef4444' : '#475569');
        c.lineWidth = isCur ? 2 : 1.2;
        c.stroke();

        c.fillStyle = unlocked[i] ? '#86efac' : '#e2e8f0';
        c.font = 'bold 13px monospace';
        c.textAlign = 'center';
        const dirSym = DIRS[i] > 0 ? '↻' : '↺';
        const txt = unlocked[i] ? String(targets[i]).padStart(2, '0') : `??${dirSym}`;
        c.fillText(txt, sx + slotW / 2, 39);
      }

      // Alarm countdown on right
      const low = timeLeft <= 12;
      c.fillStyle = low ? '#ef4444' : '#cbd5e1';
      c.font = 'bold 15px monospace';
      c.textAlign = 'right';
      c.fillText(`警报 ${timeLeft.toFixed(1)}s`, W - 56, 39);
    }

    function drawBoltsAndGauge(heat, isSweet, t) {
      const compact = W < 620;
      const panelW = compact ? Math.min(130, W * 0.28) : Math.min(200, W * 0.28);
      const px = W - panelW - 22;
      const py = 78;
      const ph = H - 134;

      // Steel locking bolts housing (top half of right panel)
      const boltAreaH = Math.min(140, ph * 0.48);
      c.fillStyle = 'rgba(15,23,42,0.65)';
      c.beginPath(); c.roundRect(px, py, panelW, boltAreaH, 6); c.fill();
      c.strokeStyle = '#475569';
      c.lineWidth = 1.2;
      c.stroke();

      c.fillStyle = '#94a3b8';
      c.font = 'bold 11px monospace';
      c.textAlign = 'left';
      c.fillText('精钢锁定插销', px + 10, py + 18);

      for (let i = 0; i < 3; i++) {
        const by = py + 36 + i * ((boltAreaH - 46) / 3);
        const bh = 18;
        const maxLen = panelW - 36;
        const curLen = maxLen * (1 - boltAnim[i] * 0.65);
        // Bolt track
        c.fillStyle = '#0f172a';
        c.fillRect(px + 12, by, maxLen + 10, bh);
        // Brushed steel bolt rod
        const bg = c.createLinearGradient(0, by, 0, by + bh);
        bg.addColorStop(0, '#cbd5e1');
        bg.addColorStop(0.5, '#64748b');
        bg.addColorStop(1, '#334155');
        c.fillStyle = bg;
        c.beginPath(); c.roundRect(px + 14, by + 2, curLen, bh - 4, 3); c.fill();
        // LED status
        c.fillStyle = unlocked[i] ? '#22c55e' : (i === step && state === 'playing' ? '#ef4444' : '#475569');
        c.beginPath(); c.arc(px + panelW - 14, by + bh / 2, 4.5, 0, Math.PI * 2); c.fill();
      }

      // Thermal Vibration & Stethoscope Gauge (bottom half of right panel)
      const gy = py + boltAreaH + 10;
      const gh = Math.max(100, ph - boltAreaH - 10);
      c.fillStyle = 'rgba(15,23,42,0.82)';
      c.beginPath(); c.roundRect(px, gy, panelW, gh, 6); c.fill();
      c.strokeStyle = isSweet ? '#ef4444' : '#475569';
      c.lineWidth = isSweet ? 2 : 1.2;
      c.stroke();

      c.fillStyle = isSweet ? '#fca5a5' : '#94a3b8';
      c.font = 'bold 11px monospace';
      c.textAlign = 'left';
      c.fillText(isSweet ? '● 震动峰值 · 锁定!' : '声纹震动热力仪', px + 10, gy + 18);

      // Oscilloscope wave
      const wx = px + 10, wy = gy + 30, ww = panelW - 20, wh = Math.max(36, gh * 0.42);
      c.fillStyle = '#090f18';
      c.fillRect(wx, wy, ww, wh);
      c.strokeStyle = 'rgba(148,163,184,0.16)';
      c.beginPath(); c.moveTo(wx, wy + wh / 2); c.lineTo(wx + ww, wy + wh / 2); c.stroke();

      c.beginPath();
      for (let i = 0; i < waveBuf.length; i++) {
        const x = wx + (i / (waveBuf.length - 1)) * ww;
        const y = wy + wh / 2 + waveBuf[i] * (wh * 0.42);
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.strokeStyle = heat > 0.78 ? '#ef4444' : heat > 0.35 ? '#f59e0b' : '#94a3b8';
      c.lineWidth = 2;
      c.stroke();

      // Thermal bar
      const barY = wy + wh + 14;
      const barH = 14;
      c.fillStyle = '#1e293b';
      c.beginPath(); c.roundRect(wx, barY, ww, barH, 4); c.fill();
      const fillW = Math.max(4, ww * heat);
      const tg = c.createLinearGradient(wx, 0, wx + ww, 0);
      tg.addColorStop(0, '#64748b');
      tg.addColorStop(0.55, '#f59e0b');
      tg.addColorStop(1, '#ef4444');
      c.fillStyle = tg;
      c.beginPath(); c.roundRect(wx, barY, fillW, barH, 4); c.fill();

      c.fillStyle = '#cbd5e1';
      c.font = '10px monospace';
      c.fillText(`热力 ${Math.round(heat * 100)}%`, wx, barY + barH + 14);
      if (state === 'playing') {
        const dirTxt = engaged ? '已啮合' : (DIRS[step] > 0 ? '需顺时针 ↻' : '需逆时针 ↺');
        c.textAlign = 'right';
        c.fillStyle = engaged ? '#86efac' : '#fbbf24';
        c.fillText(dirTxt, wx + ww, barY + barH + 14);
      }
    }

    function drawSteelDial(heat, isSweet, t) {
      const compact = W < 620;
      const rightPanelW = compact ? Math.min(130, W * 0.28) : Math.min(200, W * 0.28);
      const availW = W - rightPanelW - 44;
      const availH = H - 134;
      const r = Math.max(76, Math.min(availW, availH) * 0.43);
      const cx = 22 + availW / 2;
      const cy = 78 + availH / 2;
      const hubR = r * 0.31;
      dialGeom = { cx, cy, r, hubR };

      c.save();
      c.translate(cx, cy);

      // Vault open golden backlight glow
      if (openAnim > 0) {
        const glow = c.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.45);
        glow.addColorStop(0, `rgba(250,204,21,${0.5 * openAnim})`);
        glow.addColorStop(1, 'rgba(250,204,21,0)');
        c.fillStyle = glow;
        c.beginPath(); c.arc(0, 0, r * 1.45, 0, Math.PI * 2); c.fill();
      }

      // Thermal aura ring around dial
      if (heat > 0.12 && state === 'playing') {
        c.strokeStyle = isSweet
          ? `rgba(239,68,68,${0.55 + Math.sin(t * 16) * 0.3})`
          : `rgba(245,158,11,${heat * 0.5})`;
        c.lineWidth = 6 + heat * 6;
        c.beginPath(); c.arc(0, 0, r + 13, 0, Math.PI * 2); c.stroke();
      }

      // Heavy outer steel housing bezel
      const bezel = c.createLinearGradient(-r, -r, r, r);
      bezel.addColorStop(0, '#cbd5e1');
      bezel.addColorStop(0.45, '#64748b');
      bezel.addColorStop(0.75, '#94a3b8');
      bezel.addColorStop(1, '#334155');
      c.fillStyle = bezel;
      c.beginPath(); c.arc(0, 0, r + 10, 0, Math.PI * 2); c.fill();

      // Knurled grip notches on outer rim
      c.strokeStyle = 'rgba(15,23,42,0.45)';
      c.lineWidth = 2;
      const rotRad = (dialPos / TICKS) * Math.PI * 2;
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2 + rotRad;
        c.beginPath();
        c.moveTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
        c.lineTo(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10));
        c.stroke();
      }

      // Rotating dark gunmetal dial plate (so current dialPos aligns with 12 o'clock marker!)
      c.save();
      c.rotate(-rotRad);

      const face = c.createRadialGradient(-r * 0.25, -r * 0.25, 8, 0, 0, r);
      face.addColorStop(0, '#334155');
      face.addColorStop(0.7, '#1f2937');
      face.addColorStop(1, '#0f172a');
      c.fillStyle = face;
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();

      // 60 Precision engraved ticks & numbers
      for (let i = 0; i < TICKS; i++) {
        const a = (i / TICKS) * Math.PI * 2 - Math.PI / 2;
        const major = i % 5 === 0;
        const len = major ? 15 : 8;
        c.strokeStyle = major ? '#e2e8f0' : '#64748b';
        c.lineWidth = major ? 2.2 : 1.1;
        c.beginPath();
        c.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
        c.lineTo(Math.cos(a) * (r - 4 - len), Math.sin(a) * (r - 4 - len));
        c.stroke();

        if (major) {
          c.save();
          c.translate(Math.cos(a) * (r - 29), Math.sin(a) * (r - 29));
          c.rotate(a + Math.PI / 2);
          c.fillStyle = '#cbd5e1';
          c.font = `bold ${Math.max(10, Math.round(r * 0.105))}px monospace`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(String(i), 0, 0);
          c.restore();
        }
      }
      c.restore();

      // Direction guide arc when not yet engaged
      if (state === 'playing' && !engaged) {
        const d = DIRS[step];
        c.strokeStyle = 'rgba(251,191,36,0.72)';
        c.lineWidth = 3;
        c.beginPath();
        if (d > 0) c.arc(0, 0, hubR + 14, -Math.PI * 0.7, -Math.PI * 0.1);
        else c.arc(0, 0, hubR + 14, -Math.PI * 0.9, -Math.PI * 0.3);
        c.stroke();
      }

      // Machined center LOCK hub
      const hubGrad = c.createRadialGradient(-8, -8, 4, 0, 0, hubR);
      hubGrad.addColorStop(0, isSweet ? '#fca5a5' : '#e2e8f0');
      hubGrad.addColorStop(0.55, isSweet ? '#ef4444' : '#94a3b8');
      hubGrad.addColorStop(1, isSweet ? '#991b1b' : '#475569');
      c.fillStyle = hubGrad;
      c.beginPath(); c.arc(0, 0, hubR, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2.5;
      c.stroke();

      // Current readout + Lock label inside hub
      c.fillStyle = isSweet ? '#ffffff' : '#0f172a';
      c.font = `bold ${Math.max(15, Math.round(hubR * 0.56))}px monospace`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(Math.round(dialPos) % TICKS).padStart(2, '0'), 0, -5);
      c.font = `bold ${Math.max(9, Math.round(hubR * 0.26))}px system-ui, sans-serif`;
      c.fillText(state === 'playing' ? '锁定 / 空格' : (state === 'vault_open' ? '下一金库' : '重新开始'), 0, hubR * 0.44);

      // Fixed 12 o'clock crimson index needle
      c.fillStyle = '#ef4444';
      c.beginPath();
      c.moveTo(0, -r + 4);
      c.lineTo(-9, -r - 14);
      c.lineTo(9, -r - 14);
      c.closePath();
      c.fill();
      c.strokeStyle = '#fecaca';
      c.lineWidth = 1.2;
      c.stroke();

      c.restore();
    }

    function render(dt, t) {
      // Update physics & timers
      if (state === 'playing') {
        const accel = keys.shift ? 32 : 95;
        const maxSpd = keys.shift ? 8 : 26;
        if (keys.left && !keys.right) dialVel = Math.max(-maxSpd, dialVel - accel * dt);
        else if (keys.right && !keys.left) dialVel = Math.min(maxSpd, dialVel + accel * dt);
        else dialVel *= Math.exp(-12 * dt);
        if (Math.abs(dialVel) > 0.05) rotateBy(dialVel * dt);

        timeLeft = Math.max(0, timeLeft - dt);
        if (timeLeft <= 0) triggerGameOver();
        updateHud();
      } else if (state === 'vault_open' || state === 'won') {
        openAnim = Math.min(1, openAnim + dt * 1.8);
      }

      for (let i = 0; i < 3; i++) {
        const tgt = unlocked[i] ? 1 : 0;
        boltAnim[i] += (tgt - boltAnim[i]) * Math.min(1, dt * 10);
      }

      if (alarmFlash > 0) alarmFlash = Math.max(0, alarmFlash - dt * 2.2);
      if (lockPulse > 0) lockPulse = Math.max(0, lockPulse - dt * 2.4);
      if (shake > 0) shake = Math.max(0, shake - dt * 36);

      const { heat, isTrueSweet } = computeHeat();

      // Update stethoscope waveform buffer
      waveBuf.shift();
      const amp = 0.08 + heat * 0.85;
      const sample = Math.sin(t * (18 + heat * 36)) * amp * (0.65 + Math.random() * 0.5);
      waveBuf.push(ctx.utils.clamp(sample, -1, 1));

      // Update sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        if (p.life <= 0) sparks.splice(i, 1);
      }

      // Draw frame
      c.save();
      if (shake > 0.2) {
        c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawSteelBackdrop();
      drawTopPanel();
      drawSteelDial(heat, isTrueSweet, t);
      drawBoltsAndGauge(heat, isTrueSweet, t);

      // Sparks
      for (const p of sparks) {
        c.globalAlpha = Math.max(0, p.life / p.maxLife);
        c.fillStyle = p.color;
        c.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      c.globalAlpha = 1;

      // Bottom feedback status strip
      c.fillStyle = 'rgba(15,23,42,0.82)';
      c.beginPath(); c.roundRect(42, H - 46, W - 84, 30, 5); c.fill();
      c.strokeStyle = '#334155';
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = feedbackColor;
      c.font = 'bold 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(feedbackMsg, W / 2, H - 31);

      // Alarm red strobe vignette (low timer or error flash)
      const strobe = Math.max(
        alarmFlash * 0.45,
        state === 'playing' && timeLeft < 10 ? (0.12 + 0.14 * Math.abs(Math.sin(t * 7))) : 0,
        state === 'gameover' ? 0.32 : 0
      );
      if (strobe > 0.01) {
        const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.72);
        vg.addColorStop(0, 'rgba(239,68,68,0)');
        vg.addColorStop(1, `rgba(239,68,68,${strobe})`);
        c.fillStyle = vg;
        c.fillRect(0, 0, W, H);
      }

      c.restore();
    }

    ctx.raf(render);

    function restart() {
      vaultIdx = 0;
      score = 0;
      sparks = [];
      ctx.reportState('playing');
      generateVault(0);
    }

    restart();
    return {
      restart,
      destroy() {
        container.innerHTML = '';
      },
    };
  },
};
