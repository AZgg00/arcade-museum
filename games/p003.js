// p003 (#111) - 双人直线加速抢跑 (2P Drag Race Reflex)
// Visual Style: 70年代美式直线赛道 (1970s American Quarter-Mile Drag Strip)
// Palette: ['#18181b', '#f97316', '#38bdf8']

export default {
  id: 'p003',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#18181b';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_DISPLAY = '"Impact", "Arial Black", "PingFang SC", sans-serif';
    const FONT_SANS = '"Inter", "PingFang SC", "Microsoft YaHei", sans-serif';
    const FONT_MONO = '"SF Mono", "Menlo", "Consolas", monospace';

    const P1_COL = '#f97316';
    const P1_GLOW = '#fdba74';
    const P2_COL = '#38bdf8';
    const P2_GLOW = '#bae6fd';
    const TRACK_LEN = 400; // 400m quarter mile
    const WINS_NEEDED = 3; // BO5

    // Overlay DOM
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:12; font-family:${FONT_SANS};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // Match state
    let state = 'ready'; // 'ready' | 'countdown' | 'racing' | 'roundover' | 'gameover'
    let p1Wins = 0;
    let p2Wins = 0;
    let roundNum = 1;
    let winner = 0;
    let roundWinner = 0;
    let inputGrace = 0;

    // Countdown Christmas Tree state
    let stageStep = 0; // 0=prestage, 1..3=amber lights, 4=green
    let stageTimer = 0;
    let greenAt = 0;
    let raceElapsed = 0;
    let roundOverTimer = 0;
    let cameraX = 0;
    let shake = 0;

    let particles = [];
    let floatTexts = [];

    function makeCar(id) {
      return {
        id,
        color: id === 1 ? P1_COL : P2_COL,
        glow: id === 1 ? P1_GLOW : P2_GLOW,
        pos: 0, // meters 0..400
        speed: 0, // m/s
        gear: 0, // 0=staged, 1..5
        rpm: 0.16, // 0..1
        launched: false,
        foul: false,
        foulTimer: 0,
        bogTimer: 0,
        boostTimer: 0,
        nitroUsed: false,
        shiftLampBeeped: false,
        wheelie: 0,
        reactMs: null,
        finishTime: null,
        perfectShifts: 0,
        bestReactMs: Infinity,
        statusText: '',
        statusColor: '#ffffff',
        statusTimer: 0,
      };
    }

    let cars = [makeCar(1), makeCar(2)];
    let bestReact = [Infinity, Infinity];
    let totalPerfects = [0, 0];

    function syncHud() {
      ctx.setHudInfo(`P1 ${p1Wins} : ${p2Wins} P2`);
      ctx.reportScore(Math.max(p1Wins, p2Wins));
    }

    function addFloat(x, y, text, color, size = 18) {
      floatTexts.push({ x, y, vy: -42, text, color, size, life: 1.05, maxLife: 1.05 });
    }

    function spawnExhaust(x, y, color, count = 10, smoke = false) {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 10,
          vx: -110 - Math.random() * 210,
          vy: (Math.random() - 0.5) * (smoke ? 75 : 42),
          size: smoke ? 6 + Math.random() * 10 : 3 + Math.random() * 5,
          color: smoke ? 'rgba(220,220,228,0.55)' : color,
          smoke,
          life: smoke ? 0.55 + Math.random() * 0.35 : 0.22 + Math.random() * 0.2,
          maxLife: smoke ? 0.9 : 0.42,
        });
      }
    }

    function setCarStatus(car, text, color) {
      car.statusText = text;
      car.statusColor = color;
      car.statusTimer = 1.25;
    }

    function startRound() {
      state = 'countdown';
      stageStep = 0;
      stageTimer = 0.65;
      greenAt = 0;
      raceElapsed = 0;
      roundWinner = 0;
      cameraX = 0;
      particles = [];
      floatTexts = [];
      inputGrace = 0.22;
      cars = [makeCar(1), makeCar(2)];
      ctx.audio.playTone(220, 0.14, 'sawtooth', 0.16, 180);
    }

    function startMatch() {
      p1Wins = 0;
      p2Wins = 0;
      roundNum = 1;
      winner = 0;
      bestReact = [Infinity, Infinity];
      totalPerfects = [0, 0];
      ctx.reportState('playing');
      syncHud();
      showOverlay('playing');
      startRound();
    }

    function getCarScreenPos(car) {
      const laneY = car.id === 1 ? H * 0.37 : H * 0.61;
      const pxPerMeter = clamp(W * 0.0115, 7.5, 13.5);
      const baseLineX = W * 0.22;
      const x = baseLineX + (car.pos - cameraX) * pxPerMeter;
      return { x, y: laneY, pxPerMeter, baseLineX };
    }

    function handlePlayerAction(idx) {
      if (inputGrace > 0) return;
      const car = cars[idx];
      if (!car || car.finishTime !== null) return;

      if (state === 'countdown') {
        // FALSE START!
        if (!car.foul) {
          car.foul = true;
          car.foulTimer = 0.85;
          setCarStatus(car, '红灯抢跑! 熄火罚停', '#ef4444');
          const sp = getCarScreenPos(car);
          spawnExhaust(sp.x - 42, sp.y + 8, '#71717a', 14, true);
          shake = 9;
          ctx.audio.sfx('error', 'retro');
        }
        return;
      }

      if (state !== 'racing') return;

      const sp = getCarScreenPos(car);

      // 1) LAUNCH from start line
      if (!car.launched) {
        if (car.foul && car.foulTimer > 0) {
          setCarStatus(car, '熄火罚停中...', '#ef4444');
          ctx.audio.playTone(130, 0.08, 'sawtooth', 0.15, 90);
          return;
        }
        car.launched = true;
        car.gear = 1;
        car.rpm = 0.34;
        const ms = Math.max(1, Math.round(performance.now() - greenAt));
        car.reactMs = ms;
        if (ms < bestReact[idx]) bestReact[idx] = ms;

        if (ms < 185) {
          car.speed = 25;
          car.boostTimer = 0.55;
          car.wheelie = 1.0;
          setCarStatus(car, `完美弹射! ${ms}ms`, '#22c55e');
          spawnExhaust(sp.x - 44, sp.y + 8, '#facc15', 22, false);
          spawnExhaust(sp.x - 36, sp.y + 14, '#e4e4e7', 16, true);
          shake = 10;
          ctx.audio.sfx('coin', 'default');
          ctx.audio.playTone(160, 0.25, 'sawtooth', 0.24, 380);
        } else if (ms < 320) {
          car.speed = 19;
          car.boostTimer = 0.28;
          car.wheelie = 0.65;
          setCarStatus(car, `迅捷起步 ${ms}ms`, '#38bdf8');
          spawnExhaust(sp.x - 44, sp.y + 8, car.color, 14, false);
          spawnExhaust(sp.x - 36, sp.y + 14, '#e4e4e7', 10, true);
          ctx.audio.playTone(150, 0.2, 'sawtooth', 0.2, 310);
        } else {
          car.speed = 14;
          car.wheelie = 0.35;
          setCarStatus(car, `起步 ${ms}ms`, '#fde68a');
          spawnExhaust(sp.x - 36, sp.y + 14, '#e4e4e7', 8, true);
          ctx.audio.playTone(140, 0.16, 'sawtooth', 0.16, 240);
        }
        return;
      }

      // 2) SHIFTING Gears 1 -> 4
      if (car.gear >= 1 && car.gear < 5) {
        const rpm = car.rpm;
        if (rpm >= 0.79 && rpm <= 0.955) {
          // PERFECT SHIFT!
          car.gear++;
          car.rpm = 0.36;
          car.shiftLampBeeped = false;
          car.speed += 12.5 + car.gear * 1.4;
          car.boostTimer = 0.52;
          car.wheelie = 0.85;
          car.perfectShifts++;
          totalPerfects[idx]++;
          setCarStatus(car, `完美换挡 ${car.gear}档!`, '#4ade80');
          addFloat(sp.x + 12, sp.y - 34, 'PERFECT SHIFT!', '#4ade80', 15);
          spawnExhaust(sp.x - 46, sp.y + 6, '#facc15', 20, false);
          spawnExhaust(sp.x - 46, sp.y + 6, car.color, 12, false);
          shake = 8;
          ctx.audio.sfx('coin', 'retro');
          ctx.audio.playTone(260 + car.gear * 55, 0.18, 'sawtooth', 0.2, 420 + car.gear * 65);
        } else if (rpm >= 0.62) {
          // GOOD / LATE SHIFT
          car.gear++;
          car.rpm = 0.32;
          car.shiftLampBeeped = false;
          car.speed += 5.5;
          car.boostTimer = 0.18;
          car.wheelie = 0.35;
          const late = rpm > 0.955;
          setCarStatus(car, late ? `红区晚换 ${car.gear}档` : `正常换挡 ${car.gear}档`, '#fbbf24');
          spawnExhaust(sp.x - 46, sp.y + 6, car.color, 9, false);
          ctx.audio.playTone(210 + car.gear * 40, 0.12, 'triangle', 0.18, 300 + car.gear * 40);
        } else {
          // TOO EARLY BOG
          car.gear++;
          car.rpm = 0.2;
          car.shiftLampBeeped = false;
          car.speed = Math.max(8, car.speed - 5);
          car.bogTimer = 0.55;
          setCarStatus(car, `早换失速! (${car.gear}档)`, '#f87171');
          spawnExhaust(sp.x - 42, sp.y + 8, '#71717a', 10, true);
          ctx.audio.playTone(135, 0.14, 'sawtooth', 0.18, 88);
        }
        return;
      }

      // 3) TOP GEAR (5th) NITROUS OVERDRIVE
      if (car.gear === 5 && !car.nitroUsed) {
        if (car.rpm >= 0.72) {
          car.nitroUsed = true;
          car.speed += 15;
          car.boostTimer = 0.85;
          car.wheelie = 0.9;
          setCarStatus(car, '终极氮气冲刺!!', '#facc15');
          addFloat(sp.x + 10, sp.y - 36, 'NITROUS BOOST!', '#facc15', 16);
          spawnExhaust(sp.x - 48, sp.y + 6, '#38bdf8', 24, false);
          spawnExhaust(sp.x - 48, sp.y + 6, '#f97316', 18, false);
          shake = 11;
          ctx.audio.sfx('laser', 'retro');
        } else {
          setCarStatus(car, '转速未达氮气区!', '#a1a1aa');
        }
      }
    }

    function showOverlay(mode) {
      overlay.innerHTML = '';
      if (mode === 'playing') {
        overlay.style.pointerEvents = 'none';
        return;
      }
      overlay.style.pointerEvents = 'auto';
      const card = document.createElement('div');
      card.style.cssText = `
        background: linear-gradient(165deg, rgba(24, 24, 27, 0.96), rgba(12, 12, 16, 0.98));
        border: 2px solid #f97316;
        border-radius: 12px;
        box-shadow: 0 22px 60px rgba(0,0,0,0.7), inset 0 0 0 3px rgba(56, 189, 248, 0.25);
        padding: 26px 34px;
        text-align: center;
        color: #f4f4f5;
        max-width: 480px;
        width: 90%;
      `;

      if (mode === 'ready') {
        card.innerHTML = `
          <div style="font-size:12px;letter-spacing:4px;color:#f97316;font-weight:800;margin-bottom:4px;">1974 QUARTER-MILE DRAGWAY · BO5</div>
          <h2 style="margin:0 0 10px;font-size:30px;letter-spacing:2px;font-family:${FONT_DISPLAY};color:#ffffff;">双人直线加速抢跑</h2>
          <p style="margin:0 0 16px;font-size:13.5px;line-height:1.7;color:#d4d4d8;">
            三盏黄灯熄灭转<strong style="color:#4ade80;">绿灯</strong>刹那弹射起步（红灯抢跑罚停！）。<br/>
            冲刺时紧盯仪表盘<strong style="color:#facc15;">闪灯换挡区</strong>精准连升5档，顶档再按触发氮气冲线！<br/>
            五局三胜制，先夺 <strong style="color:#f97316;">${WINS_NEEDED} 局</strong> 登顶车王！
          </p>
          <div style="display:flex;gap:12px;margin-bottom:18px;">
            <div style="flex:1;background:rgba(249,115,22,0.14);border:1px solid #f97316;border-radius:8px;padding:10px;">
              <div style="font-size:12px;color:#f97316;font-weight:800;">P1 · 烈焰橙跑车</div>
              <div style="font-size:15px;font-weight:900;margin-top:4px;">按 W 或 F</div>
            </div>
            <div style="flex:1;background:rgba(56,189,248,0.14);border:1px solid #38bdf8;border-radius:8px;padding:10px;">
              <div style="font-size:12px;color:#38bdf8;font-weight:800;">P2 · 闪电蓝跑车</div>
              <div style="font-size:15px;font-weight:900;margin-top:4px;">按 I 或 回车</div>
            </div>
          </div>
          <button id="p003-start" style="
            background:linear-gradient(180deg, #fb923c, #ea580c); color:#18181b; border:none;
            border-radius:8px; padding:12px 36px; font-size:16px; font-weight:900; letter-spacing:2px;
            cursor:pointer; box-shadow:0 4px 18px rgba(249,115,22,0.45);
          ">驶入发车位</button>
        `;
        overlay.appendChild(card);
        card.querySelector('#p003-start').addEventListener('click', startMatch);
      } else {
        const winCol = winner === 1 ? P1_COL : P2_COL;
        const r1 = Number.isFinite(bestReact[0]) ? `${bestReact[0]} ms` : '--';
        const r2 = Number.isFinite(bestReact[1]) ? `${bestReact[1]} ms` : '--';
        card.innerHTML = `
          <div style="font-size:12px;letter-spacing:4px;color:${winCol};font-weight:800;margin-bottom:4px;">DRAG STRIP CHAMPION</div>
          <h2 style="margin:0 0 8px;font-size:32px;color:${winCol};font-family:${FONT_DISPLAY};">PLAYER ${winner} 夺冠!</h2>
          <div style="font-size:30px;font-weight:900;letter-spacing:4px;margin-bottom:14px;">
            <span style="color:${P1_COL};">${p1Wins}</span>
            <span style="color:#71717a;font-size:18px;margin:0 10px;">:</span>
            <span style="color:${P2_COL};">${p2Wins}</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px;font-size:12.5px;">
            <div style="background:rgba(249,115,22,0.1);border:1px solid rgba(249,115,22,0.45);border-radius:8px;padding:10px;">
              <div style="color:${P1_COL};font-weight:800;margin-bottom:4px;">P1 遥测数据</div>
              <div>最快弹射：<strong>${r1}</strong></div>
              <div>完美换挡：<strong>${totalPerfects[0]} 次</strong></div>
            </div>
            <div style="background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.45);border-radius:8px;padding:10px;">
              <div style="color:${P2_COL};font-weight:800;margin-bottom:4px;">P2 遥测数据</div>
              <div>最快弹射：<strong>${r2}</strong></div>
              <div>完美换挡：<strong>${totalPerfects[1]} 次</strong></div>
            </div>
          </div>
          <button id="p003-rematch" style="
            background:linear-gradient(180deg, #fb923c, #ea580c); color:#18181b; border:none;
            border-radius:8px; padding:12px 36px; font-size:16px; font-weight:900; letter-spacing:2px;
            cursor:pointer; box-shadow:0 4px 18px rgba(249,115,22,0.45);
          ">再来一赛 (Rematch)</button>
        `;
        overlay.appendChild(card);
        card.querySelector('#p003-rematch').addEventListener('click', startMatch);
      }
    }

    ctx.onKey((e) => {
      const code = e.code;
      const key = (e.key || '').toLowerCase();
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code.startsWith('Arrow')) {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (state === 'ready' || state === 'gameover') {
        if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
          startMatch();
        }
        return;
      }

      if (state === 'roundover') {
        if (roundOverTimer < 1.5 && (code === 'Space' || code === 'Enter' || code === 'NumpadEnter')) {
          roundNum++;
          startRound();
        }
        return;
      }

      if (code === 'KeyW' || code === 'KeyF' || key === 'w' || key === 'f') {
        handlePlayerAction(0);
      } else if (code === 'ArrowUp' || code === 'Enter' || code === 'NumpadEnter' || key === 'enter') {
        handlePlayerAction(1);
      }
    }, 'keydown');

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    function drawMuscleCar(x, y, car, t) {
      g.save();
      g.translate(x, y);
      const pitch = -car.wheelie * 0.085;
      g.rotate(pitch);

      // Ground shadow
      g.fillStyle = 'rgba(0,0,0,0.52)';
      g.beginPath();
      g.ellipse(0, 16, 48, 10, 0, 0, Math.PI * 2);
      g.fill();

      // Nitro / Exhaust flame cone when boosting
      if (car.boostTimer > 0) {
        const fl = 22 + Math.sin(t * 70) * 10 + car.boostTimer * 35;
        const fGrad = g.createLinearGradient(-44, 0, -44 - fl, 0);
        fGrad.addColorStop(0, '#ffffff');
        fGrad.addColorStop(0.35, '#facc15');
        fGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        g.fillStyle = fGrad;
        g.beginPath();
        g.moveTo(-44, 2);
        g.lineTo(-44 - fl, 7);
        g.lineTo(-44, 13);
        g.closePath();
        g.fill();
      }

      // Rear drag spoiler
      g.fillStyle = '#27272a';
      g.fillRect(-46, -15, 7, 14);
      g.fillStyle = car.color;
      g.fillRect(-50, -18, 12, 4);

      // Main 70s Muscle Car silhouette
      g.fillStyle = car.color;
      g.beginPath();
      g.moveTo(-44, 10);
      g.lineTo(-46, -6);
      g.lineTo(-22, -9);
      g.lineTo(-10, -20);
      g.lineTo(14, -20);
      g.lineTo(25, -8);
      g.lineTo(48, -5);
      g.lineTo(50, 9);
      g.closePath();
      g.fill();

      // Classic white 70s racing stripe along side
      g.fillStyle = 'rgba(255,255,255,0.88)';
      g.fillRect(-42, -2, 86, 4);
      g.fillStyle = '#18181b';
      g.fillRect(-42, 3, 86, 2);

      // Windshield & side glass
      g.fillStyle = '#0f172a';
      g.beginPath();
      g.moveTo(-18, -9);
      g.lineTo(-8, -18);
      g.lineTo(12, -18);
      g.lineTo(22, -9);
      g.closePath();
      g.fill();

      // Glass reflection highlight
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-6, -16);
      g.lineTo(6, -16);
      g.stroke();

      // Chrome Supercharger Hood Blower!
      g.fillStyle = '#d4d4d8';
      g.fillRect(26, -15, 13, 8);
      g.fillStyle = '#ef4444';
      g.fillRect(36, -14, 3, 5);

      // Chrome bumpers & headlight
      g.fillStyle = '#e4e4e7';
      g.fillRect(47, 1, 5, 7);
      g.fillRect(-48, 2, 4, 7);
      g.fillStyle = '#fef08a';
      g.fillRect(46, -4, 4, 4);

      // Wheels (Oversized rear drag slick + front runner)
      const spin = car.pos * 1.4;
      const drawWheel = (wx, wy, r) => {
        g.save();
        g.translate(wx, wy);
        g.fillStyle = '#09090b';
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#52525b';
        g.lineWidth = 2;
        g.stroke();
        g.rotate(spin);
        g.fillStyle = '#d4d4d8';
        g.beginPath();
        g.arc(0, 0, r * 0.48, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#18181b';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-r * 0.45, 0);
        g.lineTo(r * 0.45, 0);
        g.moveTo(0, -r * 0.45);
        g.lineTo(0, r * 0.45);
        g.stroke();
        g.restore();
      };
      drawWheel(-26, 11, 13);
      drawWheel(29, 12, 10.5);

      // Player tag pill above car
      g.fillStyle = 'rgba(24,24,27,0.85)';
      g.strokeStyle = car.color;
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(-22, -38, 44, 16, 8);
      g.fill();
      g.stroke();
      g.fillStyle = car.color;
      g.font = `900 10px ${FONT_SANS}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`P${car.id}`, 0, -30);

      g.restore();

      // Status toast directly above car
      if (car.statusTimer > 0) {
        g.save();
        g.globalAlpha = clamp(car.statusTimer * 2, 0, 1);
        g.textAlign = 'center';
        g.font = `900 14px ${FONT_SANS}`;
        g.fillStyle = 'rgba(0,0,0,0.6)';
        g.fillText(car.statusText, x + 1, y - 47);
        g.fillStyle = car.statusColor;
        g.fillText(car.statusText, x, y - 48);
        g.restore();
      }
    }

    function drawChristmasTree(x, y) {
      g.save();
      g.translate(x, y);

      // Steel truss pole
      g.fillStyle = '#27272a';
      g.fillRect(-5, -86, 10, 172);
      g.fillStyle = '#18181b';
      g.strokeStyle = '#52525b';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(-34, -84, 68, 168, 8);
      g.fill();
      g.stroke();

      // Header
      g.fillStyle = '#f97316';
      g.font = `900 9px ${FONT_MONO}`;
      g.textAlign = 'center';
      g.fillText('STAGE', 0, -70);

      const drawBulb = (bx, by, r, onColor, isOn) => {
        g.save();
        if (isOn) {
          g.shadowColor = onColor;
          g.shadowBlur = 16;
          g.fillStyle = onColor;
        } else {
          g.fillStyle = '#27272a';
        }
        g.beginPath();
        g.arc(bx, by, r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#3f3f46';
        g.lineWidth = 1.2;
        g.stroke();
        g.restore();
      };

      // Pre-stage / Stage small lamps
      drawBulb(-14, -56, 4.5, '#fde047', true);
      drawBulb(14, -56, 4.5, '#fde047', true);

      // 3 Amber countdown pairs
      for (let i = 0; i < 3; i++) {
        const by = -32 + i * 26;
        const lit = stageStep >= i + 1 && stageStep < 4;
        drawBulb(-14, by, 8.5, '#f59e0b', lit);
        drawBulb(14, by, 8.5, '#f59e0b', lit);
      }

      // GREEN GO lamps
      const greenOn = stageStep === 4;
      drawBulb(-14, 46, 9.5, '#22c55e', greenOn && !cars[0].foul);
      drawBulb(14, 46, 9.5, '#22c55e', greenOn && !cars[1].foul);

      // RED FOUL lamps
      drawBulb(-14, 70, 7, '#ef4444', cars[0].foul);
      drawBulb(14, 70, 7, '#ef4444', cars[1].foul);

      g.restore();
    }

    function drawTachometer(car, x, y, w, h, t) {
      g.save();
      g.fillStyle = 'rgba(15, 15, 20, 0.92)';
      g.strokeStyle = car.color;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(x, y, w, h, 10);
      g.fill();
      g.stroke();

      const cx = x + 64;
      const cy = y + h * 0.62;
      const r = 42;
      const startA = Math.PI * 0.8;
      const endA = Math.PI * 2.2;

      // Dial track
      g.strokeStyle = '#27272a';
      g.lineWidth = 8;
      g.beginPath();
      g.arc(cx, cy, r, startA, endA);
      g.stroke();

      // Sweet spot shift zone arc (0.79 .. 0.955)
      const sweetA1 = lerp(startA, endA, 0.79);
      const sweetA2 = lerp(startA, endA, 0.955);
      g.strokeStyle = '#22c55e';
      g.lineWidth = 9;
      g.beginPath();
      g.arc(cx, cy, r, sweetA1, sweetA2);
      g.stroke();

      // Redline tip
      g.strokeStyle = '#ef4444';
      g.lineWidth = 9;
      g.beginPath();
      g.arc(cx, cy, r, sweetA2, endA);
      g.stroke();

      // Active RPM fill
      const rpmA = lerp(startA, endA, clamp(car.rpm, 0, 1));
      g.strokeStyle = car.rpm > 0.955 ? '#ef4444' : car.rpm >= 0.79 ? '#4ade80' : car.color;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, r - 9, startA, rpmA);
      g.stroke();

      // Needle
      g.save();
      g.translate(cx, cy);
      g.rotate(rpmA);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-6, 0);
      g.lineTo(r - 4, 0);
      g.stroke();
      g.fillStyle = car.color;
      g.beginPath();
      g.arc(0, 0, 5, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Gear readout inside dial
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#ffffff';
      g.font = `900 18px ${FONT_MONO}`;
      g.fillText(car.gear === 0 ? 'N' : `${car.gear}`, cx, cy + 20);
      g.fillStyle = '#a1a1aa';
      g.font = `700 9px ${FONT_SANS}`;
      g.fillText('GEAR', cx, cy + 33);

      // Right side info block
      const ix = x + 122;
      g.textAlign = 'left';
      g.fillStyle = car.color;
      g.font = `900 13px ${FONT_SANS}`;
      g.fillText(`PLAYER ${car.id}`, ix, y + 22);

      const kmh = Math.round(car.speed * 3.6);
      g.fillStyle = '#f4f4f5';
      g.font = `900 22px ${FONT_MONO}`;
      g.fillText(`${kmh}`, ix, y + 48);
      g.fillStyle = '#a1a1aa';
      g.font = `700 10px ${FONT_MONO}`;
      g.fillText('KM/H', ix + 56, y + 51);

      // Keycap hint
      g.fillStyle = '#d4d4d8';
      g.font = `700 11px ${FONT_SANS}`;
      g.fillText(car.id === 1 ? '按 [W] / [F]' : '按 [I] / [回车]', ix, y + h - 16);

      // BIG SHIFT LIGHT BULB!
      const inSweet = car.launched && car.gear >= 1 && car.gear < 5 && car.rpm >= 0.79 && car.rpm <= 0.955;
      const inNitro = car.launched && car.gear === 5 && !car.nitroUsed && car.rpm >= 0.72;
      const isRedline = car.launched && car.gear < 5 && car.rpm > 0.955;
      const lx = x + w - 34;
      const ly = y + 36;
      const pulse = 0.65 + 0.35 * Math.sin(t * 32);

      g.save();
      if (inSweet || inNitro) {
        const col = inNitro ? '#facc15' : '#4ade80';
        g.shadowColor = col;
        g.shadowBlur = 20;
        g.fillStyle = col;
        g.globalAlpha = pulse;
        g.beginPath();
        g.arc(lx, ly, 16, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#052e16';
        g.font = `900 9px ${FONT_SANS}`;
        g.textAlign = 'center';
        g.fillText(inNitro ? '氮气!' : '换挡!', lx, ly + 1);
      } else if (isRedline) {
        g.shadowColor = '#ef4444';
        g.shadowBlur = 18;
        g.fillStyle = '#ef4444';
        g.beginPath();
        g.arc(lx, ly, 15, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = `900 9px ${FONT_SANS}`;
        g.textAlign = 'center';
        g.fillText('红区!', lx, ly + 1);
      } else {
        g.fillStyle = '#27272a';
        g.strokeStyle = '#3f3f46';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(lx, ly, 14, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#71717a';
        g.font = `700 8px ${FONT_SANS}`;
        g.textAlign = 'center';
        g.fillText('SHIFT', lx, ly + 1);
      }
      g.restore();

      g.restore();
    }

    function drawTrackAndScene(t) {
      // Sunset 70s retro sky band along top
      const skyH = H * 0.23;
      const skyGrad = g.createLinearGradient(0, 0, 0, skyH);
      skyGrad.addColorStop(0, '#18181b');
      skyGrad.addColorStop(0.6, '#27272a');
      skyGrad.addColorStop(1, '#431407');
      g.fillStyle = skyGrad;
      g.fillRect(0, 0, W, skyH);

      // Retro 70s diagonal sunset stripe banner along retaining wall
      const wallY = skyH;
      g.fillStyle = '#27272a';
      g.fillRect(0, wallY, W, 24);
      const pxPerMeter = clamp(W * 0.0115, 7.5, 13.5);
      const baseLineX = W * 0.22;

      // Repeating 70s trackside billboards
      for (let m = 0; m <= TRACK_LEN + 60; m += 40) {
        const bx = baseLineX + (m - cameraX) * pxPerMeter;
        if (bx < -120 || bx > W + 120) continue;
        g.fillStyle = m % 80 === 0 ? '#f97316' : '#38bdf8';
        g.fillRect(bx - 26, wallY + 4, 52, 14);
        g.fillStyle = '#18181b';
        g.font = `900 9px ${FONT_MONO}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(m === TRACK_LEN ? 'FINISH' : `${m}M`, bx, wallY + 11);
      }

      // Asphalt surface
      const roadTop = wallY + 24;
      const roadBot = H * 0.74;
      const roadH = roadBot - roadTop;
      g.fillStyle = '#18181b';
      g.fillRect(0, roadTop, W, roadH);

      // Subtle darker rubber tire grooves in both lanes
      const lane1Y = H * 0.37;
      const lane2Y = H * 0.61;
      g.fillStyle = 'rgba(0,0,0,0.32)';
      g.fillRect(0, lane1Y - 14, W, 8);
      g.fillRect(0, lane1Y + 8, W, 8);
      g.fillRect(0, lane2Y - 14, W, 8);
      g.fillRect(0, lane2Y + 8, W, 8);

      // Center dividing dashed barrier line
      const midY = (roadTop + roadBot) * 0.5;
      g.strokeStyle = 'rgba(249, 115, 22, 0.55)';
      g.lineWidth = 3;
      g.setLineDash([22, 16]);
      g.lineDashOffset = cameraX * pxPerMeter;
      g.beginPath();
      g.moveTo(0, midY);
      g.lineTo(W, midY);
      g.stroke();
      g.setLineDash([]);

      // Distance hash lines every 50m
      for (let m = 0; m <= TRACK_LEN; m += 50) {
        const lx = baseLineX + (m - cameraX) * pxPerMeter;
        if (lx < -40 || lx > W + 40) continue;
        g.strokeStyle = m === 0 || m === TRACK_LEN ? '#ffffff' : 'rgba(255,255,255,0.16)';
        g.lineWidth = m === 0 || m === TRACK_LEN ? 4 : 2;
        g.beginPath();
        g.moveTo(lx, roadTop);
        g.lineTo(lx, roadBot);
        g.stroke();

        // Checkered Finish Line pattern at 400m
        if (m === TRACK_LEN) {
          const sq = 12;
          for (let r = 0; r < Math.ceil(roadH / sq); r++) {
            for (let c = 0; c < 2; c++) {
              g.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#09090b';
              g.fillRect(lx - sq + c * sq, roadTop + r * sq, sq, Math.min(sq, roadBot - (roadTop + r * sq)));
            }
          }
        }
      }

      // Lower concrete apron
      g.fillStyle = '#09090b';
      g.fillRect(0, roadBot, W, H - roadBot);
      g.fillStyle = '#f97316';
      g.fillRect(0, roadBot, W, 4);

      // Christmas Tree positioned right ahead of start line (scrolls off as cars launch!)
      const treeX = baseLineX + (10 - cameraX) * pxPerMeter;
      if (treeX > -80 && treeX < W + 80) {
        drawChristmasTree(treeX, midY);
      }

      // Draw Cars
      for (const car of cars) {
        const sp = getCarScreenPos(car);
        drawMuscleCar(sp.x, sp.y, car, t);
      }

      // Particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Float texts
      for (const ft of floatTexts) {
        g.save();
        g.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        g.textAlign = 'center';
        g.font = `900 ${ft.size}px ${FONT_SANS}`;
        g.fillStyle = ft.color;
        g.fillText(ft.text, ft.x, ft.y);
        g.restore();
      }
    }

    function drawTopHUD(t) {
      // Scoreboard + 400m minimap bar
      const barW = Math.min(540, W * 0.72);
      const bx = (W - barW) * 0.5;
      const by = 14;

      g.fillStyle = 'rgba(15, 15, 20, 0.88)';
      g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(bx, by, barW, 56, 10);
      g.fill();
      g.stroke();

      // Round & Score Pips
      g.textBaseline = 'middle';
      g.font = `900 13px ${FONT_SANS}`;
      g.textAlign = 'left';
      g.fillStyle = P1_COL;
      g.fillText(`P1  ${'●'.repeat(p1Wins)}${'○'.repeat(WINS_NEEDED - p1Wins)}`, bx + 16, by + 18);

      g.textAlign = 'right';
      g.fillStyle = P2_COL;
      g.fillText(`${'○'.repeat(WINS_NEEDED - p2Wins)}${'●'.repeat(p2Wins)}  P2`, bx + barW - 16, by + 18);

      g.textAlign = 'center';
      g.fillStyle = '#e4e4e7';
      g.font = `800 12px ${FONT_MONO}`;
      g.fillText(`ROUND ${roundNum} · BO5 (${WINS_NEEDED}胜夺冠)`, W * 0.5, by + 18);

      // Minimap progress track
      const mx = bx + 20;
      const mw = barW - 40;
      const my = by + 40;
      g.fillStyle = '#27272a';
      g.fillRect(mx, my - 3, mw, 6);
      g.fillStyle = '#ffffff';
      g.fillRect(mx + mw - 3, my - 7, 3, 14);

      const p1x = mx + clamp(cars[0].pos / TRACK_LEN, 0, 1) * mw;
      const p2x = mx + clamp(cars[1].pos / TRACK_LEN, 0, 1) * mw;
      g.fillStyle = P1_COL;
      g.beginPath();
      g.arc(p1x, my - 4, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = P2_COL;
      g.beginPath();
      g.arc(p2x, my + 4, 5, 0, Math.PI * 2);
      g.fill();

      // Big Center Countdown Callout
      if (state === 'countdown') {
        g.save();
        g.textAlign = 'center';
        g.font = `900 26px ${FONT_DISPLAY}`;
        g.fillStyle = stageStep === 0 ? '#a1a1aa' : '#f59e0b';
        const label = stageStep === 0 ? '各就各位 · STAGING' : `准备弹射 · ${stageStep}/3`;
        g.fillText(label, W * 0.5, H * 0.19);
        g.restore();
      } else if (state === 'racing' && raceElapsed < 0.75) {
        g.save();
        g.globalAlpha = clamp(1 - raceElapsed / 0.75, 0, 1);
        g.textAlign = 'center';
        g.font = `900 42px ${FONT_DISPLAY}`;
        g.fillStyle = '#4ade80';
        g.fillText('GO!! 绿灯弹射!', W * 0.5, H * 0.19);
        g.restore();
      } else if (state === 'roundover') {
        const wc = roundWinner === 1 ? P1_COL : P2_COL;
        g.save();
        g.fillStyle = 'rgba(9, 9, 11, 0.88)';
        g.strokeStyle = wc;
        g.lineWidth = 2.5;
        g.beginPath();
        g.roundRect(W * 0.5 - 190, H * 0.28, 380, 126, 12);
        g.fill();
        g.stroke();

        g.textAlign = 'center';
        g.fillStyle = wc;
        g.font = `900 26px ${FONT_DISPLAY}`;
        g.fillText(`PLAYER ${roundWinner} 率先冲线!`, W * 0.5, H * 0.28 + 34);

        const c1 = cars[0];
        const c2 = cars[1];
        const t1 = c1.finishTime ? `${c1.finishTime.toFixed(2)}s` : `${Math.round(c1.pos)}m`;
        const t2 = c2.finishTime ? `${c2.finishTime.toFixed(2)}s` : `${Math.round(c2.pos)}m`;
        const r1 = c1.reactMs ? `${c1.reactMs}ms` : (c1.foul ? '抢跑' : '--');
        const r2 = c2.reactMs ? `${c2.reactMs}ms` : (c2.foul ? '抢跑' : '--');

        g.font = `700 13px ${FONT_MONO}`;
        g.fillStyle = P1_COL;
        g.fillText(`P1: ${t1}  |  起步 ${r1}  |  完美换挡 ${c1.perfectShifts}`, W * 0.5, H * 0.28 + 68);
        g.fillStyle = P2_COL;
        g.fillText(`P2: ${t2}  |  起步 ${r2}  |  完美换挡 ${c2.perfectShifts}`, W * 0.5, H * 0.28 + 90);

        g.fillStyle = '#a1a1aa';
        g.font = `600 11.5px ${FONT_SANS}`;
        g.fillText('即将进入下一局...', W * 0.5, H * 0.28 + 112);
        g.restore();
      }

      // Bottom Dual Tachometer Dashboards
      const dashW = clamp(W * 0.37, 238, 310);
      const dashH = Math.min(118, H * 0.22);
      const dashY = H - dashH - 12;
      drawTachometer(cars[0], 18, dashY, dashW, dashH, t);
      drawTachometer(cars[1], W - 18 - dashW, dashY, dashW, dashH, t);
    }

    ctx.raf((dt, t) => {
      if (inputGrace > 0) inputGrace -= dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 32);

      // Update countdown Christmas tree
      if (state === 'countdown') {
        stageTimer -= dt;
        if (stageTimer <= 0) {
          stageStep++;
          if (stageStep <= 3) {
            ctx.audio.playTone(440, 0.11, 'square', 0.16);
            stageTimer = stageStep === 3 ? 0.5 + Math.random() * 0.85 : 0.62;
          } else {
            // GREEN LIGHT!
            state = 'racing';
            greenAt = performance.now();
            ctx.audio.playTone(880, 0.28, 'square', 0.22, 920);
          }
        }
      } else if (state === 'racing') {
        raceElapsed += dt;

        for (let i = 0; i < 2; i++) {
          const car = cars[i];
          if (car.statusTimer > 0) car.statusTimer -= dt;
          if (car.boostTimer > 0) car.boostTimer -= dt;
          if (car.bogTimer > 0) car.bogTimer -= dt;
          car.wheelie = Math.max(0, car.wheelie - dt * 2.2);

          // Handle foul penalty expiration -> auto crawl launch
          if (!car.launched) {
            if (car.foul) {
              car.foulTimer -= dt;
              if (car.foulTimer <= 0) {
                car.launched = true;
                car.gear = 1;
                car.rpm = 0.28;
                car.speed = 9;
                setCarStatus(car, '解除罚停 起步!', '#fbbf24');
              }
            } else if (raceElapsed > 1.65) {
              // Failsafe auto-roll if player fell asleep
              car.launched = true;
              car.gear = 1;
              car.rpm = 0.25;
              car.speed = 9;
              setCarStatus(car, '延迟起步!', '#a1a1aa');
            }
          }

          if (car.launched && car.finishTime === null) {
            // Gear curves
            const gearRates = [0, 0.66, 0.54, 0.45, 0.39, 0.28];
            const gearMaxSpeed = [0, 34, 52, 70, 88, 114];
            const gearAccel = [0, 26, 23, 21, 19, 17];

            const bogMult = car.bogTimer > 0 ? 0.45 : 1;
            const boostMult = car.boostTimer > 0 ? 1.48 : 1;

            // Advance RPM
            const rpmGain = gearRates[car.gear] * bogMult * (car.boostTimer > 0 ? 1.12 : 1);
            car.rpm += rpmGain * dt;

            // Audible subtle ping when entering sweet spot shift zone
            if (car.gear < 5 && car.rpm >= 0.79 && !car.shiftLampBeeped) {
              car.shiftLampBeeped = true;
              ctx.audio.playTone(car.id === 1 ? 740 : 980, 0.055, 'triangle', 0.14);
            }

            // Redline rev limiter bounce
            if (car.rpm >= 0.99) {
              car.rpm = 0.96 + Math.sin(t * 55) * 0.03;
              if (car.gear < 5) {
                // Speed plateaus at redline!
                car.speed = lerp(car.speed, gearMaxSpeed[car.gear] * 0.94, dt * 3);
                if (Math.random() < 0.35) {
                  const sp = getCarScreenPos(car);
                  spawnExhaust(sp.x - 44, sp.y + 6, '#ef4444', 1, false);
                }
              }
            } else {
              const targetV = gearMaxSpeed[car.gear] * (car.boostTimer > 0 ? 1.18 : 1);
              if (car.speed < targetV) {
                car.speed += gearAccel[car.gear] * bogMult * boostMult * dt;
              } else {
                car.speed = lerp(car.speed, targetV, dt * 1.8);
              }
            }

            car.pos += car.speed * dt;

            // Trail smoke/sparks when boosting
            if (car.boostTimer > 0 && Math.random() < 0.65) {
              const sp = getCarScreenPos(car);
              spawnExhaust(sp.x - 46, sp.y + 7, car.color, 1, false);
            }

            // Finish check!
            if (car.pos >= TRACK_LEN) {
              car.pos = TRACK_LEN;
              car.finishTime = raceElapsed;
              if (roundWinner === 0) {
                roundWinner = car.id;
                if (car.id === 1) p1Wins++;
                else p2Wins++;
                syncHud();
                shake = 12;
                ctx.audio.sfx('win', 'retro');

                if (p1Wins >= WINS_NEEDED || p2Wins >= WINS_NEEDED) {
                  winner = p1Wins >= WINS_NEEDED ? 1 : 2;
                  state = 'gameover';
                  ctx.reportState('won');
                  showOverlay('gameover');
                } else {
                  state = 'roundover';
                  roundOverTimer = 2.35;
                }
              }
            }
          }
        }

        // Smooth camera follows the leader while keeping track visible
        const leadPos = Math.max(cars[0].pos, cars[1].pos);
        const targetCam = clamp(leadPos - 36, 0, TRACK_LEN - 50);
        cameraX = lerp(cameraX, targetCam, clamp(dt * 7, 0, 1));
      } else if (state === 'roundover') {
        roundOverTimer -= dt;
        // Let cars coast slightly past finish
        for (const car of cars) {
          car.speed *= 0.96;
          car.pos += car.speed * dt * 0.25;
        }
        if (roundOverTimer <= 0) {
          roundNum++;
          startRound();
        }
      }

      // Particles update
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.smoke) p.size += dt * 14;
      }

      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const ft = floatTexts[i];
        ft.life -= dt;
        if (ft.life <= 0) { floatTexts.splice(i, 1); continue; }
        ft.y += ft.vy * dt;
      }

      // Render frame
      g.save();
      if (shake > 0) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      drawTrackAndScene(t);
      drawTopHUD(t);
      g.restore();
    });

    syncHud();
    showOverlay('ready');

    return {
      destroy() {},
      restart() {
        startMatch();
      },
    };
  },
};
