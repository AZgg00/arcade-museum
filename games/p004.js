// p004 (#112) - 双人神殿抢金苹果 (2P Golden Apple Grab)
// Visual Style: 古希腊大理石神殿 (Ancient Greek Marble Temple Sanctuary)
// Palette: ['#f3f0e8', '#ca8a04', '#1e293b']

export default {
  id: 'p004',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#f3f0e8';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_SERIF = '"Georgia", "Songti SC", "Noto Serif SC", serif';
    const FONT_SANS = '"Inter", "PingFang SC", "Microsoft YaHei", sans-serif';

    const P1_COL = '#0369a1'; // Athena Aegean Blue
    const P1_LIGHT = '#38bdf8';
    const P2_COL = '#b91c1c'; // Spartan Crimson
    const P2_LIGHT = '#f87171';
    const GOLD = '#ca8a04';
    const GOLD_BRIGHT = '#facc15';
    const SLATE = '#1e293b';
    const TARGET_SCORE = 7;

    // Overlay DOM
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:12; font-family:${FONT_SERIF};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // Ambient marble veins & floating golden dust motes
    const veins = Array.from({ length: 10 }, (_, i) => ({
      x0: (i / 10) * 1.15 - 0.1,
      y0: (i % 3) * 0.2,
      bend: (i % 2 === 0 ? 1 : -1) * (0.06 + (i % 4) * 0.02),
    }));
    const dustMotes = Array.from({ length: 24 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vy: 0.012 + Math.random() * 0.02,
      vx: (Math.random() - 0.5) * 0.008,
      r: 1.5 + Math.random() * 2.5,
      a: 0.2 + Math.random() * 0.35,
    }));

    // Game state
    let state = 'ready'; // 'ready' | 'playing' | 'gameover'
    let p1Score = 0;
    let p2Score = 0;
    let p1Fastest = Infinity;
    let p2Fastest = Infinity;
    let p1Grabs = 0;
    let p2Grabs = 0;
    let p1Skulls = 0;
    let p2Skulls = 0;
    let winner = 0;

    // Altar state: 'none' | 'stone' | 'glint' | 'skull' | 'apple' | 'divine_apple'
    let altarItem = 'none';
    let altarAnim = 0;
    let altarTimer = 0.7;
    let altarAppearedAt = 0;
    let decoyStreak = 0;
    let appleGrabbed = false;
    let appleGrabbedAt = 0;
    let appleGrabber = 0;
    let roundPause = 0;
    let inputGrace = 0;

    let p1Stun = 0;
    let p2Stun = 0;
    let p1Arm = { active: false, t: 0, carrying: null, recoil: false };
    let p2Arm = { active: false, t: 0, carrying: null, recoil: false };

    let shake = 0;
    let hitStop = 0;
    let flashColor = GOLD;
    let flashAlpha = 0;
    let toast = { title: '', sub: '', color: SLATE, timer: 0 };

    let particles = [];
    let ripples = [];
    let floatTexts = [];
    let lightningBolts = [];

    function syncHud() {
      ctx.setHudInfo(`P1 ${p1Score} : ${p2Score} P2`);
      ctx.reportScore(Math.max(p1Score, p2Score));
    }

    function spawnParticles(x, y, color, count = 18, speed = 220, leaf = false) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 60,
          size: 3 + Math.random() * 4.5,
          color,
          leaf,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          life: 0.48 + Math.random() * 0.42,
          maxLife: 0.9,
        });
      }
    }

    function addFloat(x, y, text, color, size = 20) {
      floatTexts.push({ x, y, vy: -50, text, color, size, life: 1.15, maxLife: 1.15 });
    }

    function spawnLightning(x, y) {
      const pts = [{ x: x + (Math.random() - 0.5) * 50, y: 0 }];
      const steps = 6;
      for (let i = 1; i < steps; i++) {
        pts.push({
          x: x + (Math.random() - 0.5) * 44,
          y: (y * i) / steps,
        });
      }
      pts.push({ x, y });
      lightningBolts.push({ pts, life: 0.32, maxLife: 0.32 });
    }

    function nextAltarOffering() {
      const cx = W * 0.5;
      const cy = H * 0.53;

      if ((altarItem === 'apple' || altarItem === 'divine_apple') && !appleGrabbed) {
        addFloat(cx, cy - 60, '金苹果消散!', GOLD, 16);
        spawnParticles(cx, cy - 12, GOLD_BRIGHT, 8, 90);
      }

      const forceApple = decoyStreak >= 4 || (decoyStreak >= 2 && Math.random() < 0.42);
      if (forceApple) {
        altarItem = Math.random() < 0.2 ? 'divine_apple' : 'apple';
        decoyStreak = 0;
      } else {
        const r = Math.random();
        if (r < 0.36) altarItem = 'stone';
        else if (r < 0.68) altarItem = 'glint';
        else altarItem = 'skull';
        decoyStreak++;
      }

      altarAnim = 0;
      altarAppearedAt = performance.now();
      appleGrabbed = false;
      appleGrabber = 0;

      // Speed scales smoothly with match intensity
      const pace = clamp(1 - (p1Score + p2Score) * 0.025, 0.72, 1.0);
      if (altarItem === 'apple' || altarItem === 'divine_apple') {
        altarTimer = (0.98 + Math.random() * 0.25) * pace;
        ctx.audio.playTone(altarItem === 'divine_apple' ? 1175 : 880, 0.16, 'sine', 0.22);
        ctx.audio.playTone(1318, 0.14, 'triangle', 0.14);
      } else if (altarItem === 'skull') {
        altarTimer = (0.58 + Math.random() * 0.3) * pace;
        ctx.audio.playTone(165, 0.14, 'sawtooth', 0.14, 115);
      } else if (altarItem === 'glint') {
        altarTimer = (0.46 + Math.random() * 0.26) * pace;
        ctx.audio.playTone(1046, 0.07, 'sine', 0.12, 1320);
      } else {
        altarTimer = (0.52 + Math.random() * 0.3) * pace;
        ctx.audio.sfx('click', 'wood');
      }
    }

    function checkWin() {
      if (p1Score >= TARGET_SCORE || p2Score >= TARGET_SCORE) {
        winner = p1Score >= p2Score ? 1 : 2;
        state = 'gameover';
        ctx.audio.sfx('win', 'default');
        ctx.reportState('won');
        syncHud();
        showOverlay('gameover');
        return true;
      }
      return false;
    }

    function handleGrab(player) {
      if (state !== 'playing' || inputGrace > 0) return;
      if (player === 1 && p1Stun > 0) return;
      if (player === 2 && p2Stun > 0) return;

      const cx = W * 0.5;
      const cy = H * 0.52;
      const pCol = player === 1 ? P1_COL : P2_COL;
      const arm = player === 1 ? p1Arm : p2Arm;

      // Late close-call feedback if opponent just snatched the apple < 160ms ago
      if (appleGrabbed && appleGrabber !== player) {
        const diff = Math.max(1, Math.round(performance.now() - appleGrabbedAt));
        if (diff <= 220) {
          arm.active = true;
          arm.t = 0;
          arm.carrying = null;
          arm.recoil = true;
          addFloat(player === 1 ? W * 0.28 : W * 0.72, cy - 30, `慢了 ${diff} ms!`, pCol, 16);
        }
        return;
      }

      if (roundPause > 0 || altarItem === 'none') return;

      arm.active = true;
      arm.t = 0;
      arm.carrying = null;
      arm.recoil = false;

      if (altarItem === 'apple' || altarItem === 'divine_apple') {
        // GOLDEN APPLE GRABBED!
        const isDivine = altarItem === 'divine_apple';
        const pts = isDivine ? 2 : 1;
        const ms = Math.max(1, Math.round(performance.now() - altarAppearedAt));

        appleGrabbed = true;
        appleGrabbedAt = performance.now();
        appleGrabber = player;
        arm.carrying = altarItem;
        altarItem = 'none';

        if (player === 1) {
          p1Score += pts;
          p1Grabs++;
          if (ms < p1Fastest) p1Fastest = ms;
        } else {
          p2Score += pts;
          p2Grabs++;
          if (ms < p2Fastest) p2Fastest = ms;
        }

        const speedTag = ms < 200 ? '赫尔墨斯之速!' : ms < 310 ? '神速夺果!' : '精准抢夺!';
        toast = {
          title: `P${player} 夺得${isDivine ? '神王金苹果' : '金苹果'} +${pts}分!`,
          sub: `${ms} ms · ${speedTag}`,
          color: pCol,
          timer: 1.35,
        };
        flashColor = GOLD_BRIGHT;
        flashAlpha = 0.45;
        shake = 10;
        hitStop = 0.06;

        ripples.push({ x: cx, y: cy - 14, r: 18, maxR: 170, color: GOLD_BRIGHT, life: 0.48, maxLife: 0.48 });
        spawnParticles(cx, cy - 14, GOLD_BRIGHT, 24, 270, true);
        spawnParticles(cx, cy - 14, pCol, 12, 200, false);
        addFloat(player === 1 ? W * 0.22 : W * 0.78, H * 0.34, `+${pts}`, GOLD, 34);

        ctx.audio.sfx('bell', 'default');
        ctx.audio.sfx('coin', 'default');
        syncHud();

        if (!checkWin()) {
          roundPause = 0.92;
        }
      } else if (altarItem === 'skull') {
        // CURSED SKULL! Immediate score loss!
        arm.recoil = true;
        const opp = player === 1 ? 2 : 1;
        let msg;
        if (player === 1) {
          p1Skulls++;
          p1Stun = 0.95;
          if (p1Score > 0) {
            p1Score--;
            msg = 'P1 触碰诅咒骷髅! -1 分';
            addFloat(W * 0.22, H * 0.36, '-1 分', '#dc2626', 28);
          } else {
            p2Score++;
            msg = 'P1 触碰诅咒骷髅! 对手 +1 分';
            addFloat(W * 0.78, H * 0.36, '+1 分', P2_COL, 26);
          }
        } else {
          p2Skulls++;
          p2Stun = 0.95;
          if (p2Score > 0) {
            p2Score--;
            msg = 'P2 触碰诅咒骷髅! -1 分';
            addFloat(W * 0.78, H * 0.36, '-1 分', '#dc2626', 28);
          } else {
            p1Score++;
            msg = 'P2 触碰诅咒骷髅! 对手 +1 分';
            addFloat(W * 0.22, H * 0.36, '+1 分', P1_COL, 26);
          }
        }

        toast = {
          title: msg,
          sub: '暗影天谴降临 · 手臂诅咒僵直',
          color: '#b91c1c',
          timer: 1.3,
        };
        flashColor = '#7f1d1d';
        flashAlpha = 0.5;
        shake = 14;
        hitStop = 0.055;

        spawnLightning(cx, cy - 16);
        spawnParticles(cx, cy - 16, '#1e293b', 18, 230, false);
        spawnParticles(cx, cy - 16, '#dc2626', 14, 210, false);
        ripples.push({ x: cx, y: cy - 16, r: 20, maxR: 155, color: '#dc2626', life: 0.42, maxLife: 0.42 });

        ctx.audio.sfx('explosion', 'default');
        ctx.audio.sfx('error', 'default');
        altarItem = 'none';
        syncHud();
        if (!checkWin()) {
          roundPause = 0.75;
        }
      } else {
        // STONE OR FAKE GLINT DECOY!
        arm.recoil = true;
        if (player === 1) p1Stun = 0.65;
        else p2Stun = 0.65;

        const isStone = altarItem === 'stone';
        toast = {
          title: `P${player} ${isStone ? '误抓假石块!' : '抓空虚光幻象!'}`,
          sub: '手臂硬直 0.65秒 · 警惕下一刻金苹果',
          color: '#475569',
          timer: 1.0,
        };
        shake = 6;
        spawnParticles(cx, cy - 14, isStone ? '#64748b' : '#fde047', 12, 160, false);
        addFloat(player === 1 ? W * 0.26 : W * 0.74, cy - 26, isStone ? '石块硬直!' : '虚光落空!', '#475569', 18);
        ctx.audio.sfx(isStone ? 'drum' : 'click', 'wood');
      }
    }

    function startMatch() {
      state = 'playing';
      p1Score = 0;
      p2Score = 0;
      p1Fastest = Infinity;
      p2Fastest = Infinity;
      p1Grabs = 0;
      p2Grabs = 0;
      p1Skulls = 0;
      p2Skulls = 0;
      winner = 0;
      altarItem = 'none';
      decoyStreak = 0;
      appleGrabbed = false;
      p1Stun = 0;
      p2Stun = 0;
      p1Arm = { active: false, t: 0, carrying: null, recoil: false };
      p2Arm = { active: false, t: 0, carrying: null, recoil: false };
      particles = [];
      ripples = [];
      floatTexts = [];
      lightningBolts = [];
      roundPause = 0.6;
      inputGrace = 0.25;
      toast = { title: '神殿试炼开启！', sub: '紧盯中央祭坛，唯见金苹果即刻伸手夺取', color: GOLD, timer: 1.4 };
      ctx.reportState('playing');
      syncHud();
      showOverlay('playing');
      ctx.audio.sfx('bell', 'default');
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
        background: linear-gradient(180deg, rgba(247, 244, 236, 0.97), rgba(235, 229, 214, 0.98));
        border: 3px solid #ca8a04;
        border-radius: 10px;
        box-shadow: 0 22px 55px rgba(30, 41, 59, 0.35), inset 0 0 0 4px rgba(30, 41, 59, 0.14);
        padding: 26px 34px;
        text-align: center;
        color: #1e293b;
        max-width: 470px;
        width: 90%;
      `;

      if (mode === 'ready') {
        card.innerHTML = `
          <div style="font-size:11.5px;letter-spacing:4px;color:#ca8a04;font-weight:800;margin-bottom:6px;font-family:${FONT_SANS};">SANCTUARY OF HESPERIDES · 2P DUEL</div>
          <h2 style="margin:0 0 10px;font-size:30px;letter-spacing:3px;color:#1e293b;">双人神殿抢金苹果</h2>
          <p style="margin:0 0 16px;font-size:13.5px;line-height:1.75;color:#334155;font-family:${FONT_SANS};">
            大理石祭坛高速切换<strong style="color:#64748b;">假石块</strong>、<strong style="color:#ca8a04;">虚光幻象</strong>与<strong style="color:#b91c1c;">诅咒骷髅</strong>。<br/>
            唯有<strong style="color:#b45309;">金苹果</strong>现身刹那快手夺取！误抓骷髅将<strong style="color:#b91c1c;">立刻失分</strong>，先得 <strong style="color:#1e293b;">${TARGET_SCORE}分</strong> 摘得桂冠！
          </p>
          <div style="display:flex;gap:12px;margin-bottom:18px;font-family:${FONT_SANS};">
            <div style="flex:1;background:rgba(3,105,161,0.08);border:1.5px solid #0369a1;border-radius:8px;padding:10px;">
              <div style="font-size:12px;color:#0369a1;font-weight:800;">PLAYER 1 · 雅典娜苍蓝</div>
              <div style="font-size:16px;font-weight:900;margin-top:4px;color:#1e293b;">按 W 键伸手</div>
            </div>
            <div style="flex:1;background:rgba(185,28,28,0.08);border:1.5px solid #b91c1c;border-radius:8px;padding:10px;">
              <div style="font-size:12px;color:#b91c1c;font-weight:800;">PLAYER 2 · 斯巴达赤红</div>
              <div style="font-size:16px;font-weight:900;margin-top:4px;color:#1e293b;">按 I 键伸手</div>
            </div>
          </div>
          <button id="p004-start" style="
            background:linear-gradient(180deg, #eab308, #a16207); color:#ffffff; border:none;
            border-radius:8px; padding:12px 38px; font-size:16px; font-weight:900; letter-spacing:2px;
            cursor:pointer; box-shadow:0 6px 18px rgba(202,138,4,0.38); font-family:${FONT_SANS};
          ">步入神殿</button>
        `;
        overlay.appendChild(card);
        card.querySelector('#p004-start').addEventListener('click', startMatch);
      } else {
        const winCol = winner === 1 ? P1_COL : P2_COL;
        const m1 = Number.isFinite(p1Fastest) ? `${p1Fastest} ms` : '--';
        const m2 = Number.isFinite(p2Fastest) ? `${p2Fastest} ms` : '--';
        card.innerHTML = `
          <div style="font-size:12px;letter-spacing:4px;color:#ca8a04;font-weight:800;margin-bottom:4px;font-family:${FONT_SANS};">VICTOR OF OLYMPUS</div>
          <h2 style="margin:0 0 8px;font-size:32px;color:${winCol};">PLAYER ${winner} 摘得桂冠!</h2>
          <div style="font-size:30px;font-weight:900;letter-spacing:4px;margin-bottom:14px;font-family:${FONT_SANS};">
            <span style="color:${P1_COL};">${p1Score}</span>
            <span style="color:#94a3b8;font-size:18px;margin:0 10px;">:</span>
            <span style="color:${P2_COL};">${p2Score}</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px;font-family:${FONT_SANS};font-size:12.5px;">
            <div style="background:rgba(3,105,161,0.08);border:1px solid rgba(3,105,161,0.35);border-radius:8px;padding:10px;">
              <div style="color:${P1_COL};font-weight:800;margin-bottom:4px;">P1 战绩</div>
              <div>夺果 ${p1Grabs} 次 · 骷髅 ${p1Skulls} 次</div>
              <div>最快出手：<strong>${m1}</strong></div>
            </div>
            <div style="background:rgba(185,28,28,0.08);border:1px solid rgba(185,28,28,0.35);border-radius:8px;padding:10px;">
              <div style="color:${P2_COL};font-weight:800;margin-bottom:4px;">P2 战绩</div>
              <div>夺果 ${p2Grabs} 次 · 骷髅 ${p2Skulls} 次</div>
              <div>最快出手：<strong>${m2}</strong></div>
            </div>
          </div>
          <button id="p004-rematch" style="
            background:linear-gradient(180deg, #eab308, #a16207); color:#ffffff; border:none;
            border-radius:8px; padding:12px 38px; font-size:16px; font-weight:900; letter-spacing:2px;
            cursor:pointer; box-shadow:0 6px 18px rgba(202,138,4,0.38); font-family:${FONT_SANS};
          ">再次试炼 (Rematch)</button>
        `;
        overlay.appendChild(card);
        card.querySelector('#p004-rematch').addEventListener('click', startMatch);
      }
    }

    ctx.onKey((e) => {
      const code = e.code;
      const key = (e.key || '').toLowerCase();
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code.startsWith('Arrow')) {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (state !== 'playing') {
        if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
          startMatch();
        }
        return;
      }

      if (code === 'KeyW' || key === 'w') {
        handleGrab(1);
      } else if (code === 'ArrowUp') {
        handleGrab(2);
      }
    }, 'keydown');

    // Optional touch/click support on left/right sides
    const onPointerDown = (e) => {
      if (state !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      handleGrab(e.clientX - rect.left < rect.width * 0.5 ? 1 : 2);
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    function drawMeanderBorder(y, h) {
      g.fillStyle = SLATE;
      g.fillRect(0, y, W, h);
      g.strokeStyle = GOLD;
      g.lineWidth = 1.6;
      const unit = 22;
      g.beginPath();
      for (let x = 0; x < W + unit; x += unit) {
        const py = y + 3;
        const ph = h - 6;
        g.moveTo(x, py + ph);
        g.lineTo(x, py);
        g.lineTo(x + unit * 0.72, py);
        g.lineTo(x + unit * 0.72, py + ph * 0.65);
        g.lineTo(x + unit * 0.32, py + ph * 0.65);
        g.lineTo(x + unit * 0.32, py + ph * 0.35);
        g.lineTo(x + unit * 0.5, py + ph * 0.35);
      }
      g.stroke();
    }

    function drawDoricColumn(x, colW) {
      const topY = 22;
      const botY = H - 22;
      const grad = g.createLinearGradient(x, 0, x + colW, 0);
      grad.addColorStop(0, '#ded8c8');
      grad.addColorStop(0.32, '#f9f7f2');
      grad.addColorStop(0.75, '#e7e2d5');
      grad.addColorStop(1, '#c6bfb0');
      g.fillStyle = grad;
      g.fillRect(x, topY + 20, colW, botY - topY - 40);

      // Vertical flutes
      g.strokeStyle = 'rgba(30, 41, 59, 0.14)';
      g.lineWidth = 1.5;
      for (let i = 1; i <= 4; i++) {
        const fx = x + (colW * i) / 5;
        g.beginPath();
        g.moveTo(fx, topY + 24);
        g.lineTo(fx, botY - 24);
        g.stroke();
      }

      // Doric Capital & Plinth
      g.fillStyle = '#e5dfd1';
      g.strokeStyle = 'rgba(30, 41, 59, 0.25)';
      g.lineWidth = 1.5;
      g.fillRect(x - 8, topY, colW + 16, 14);
      g.strokeRect(x - 8, topY, colW + 16, 14);
      g.fillRect(x - 4, topY + 14, colW + 8, 8);

      g.fillRect(x - 8, botY - 14, colW + 16, 14);
      g.strokeRect(x - 8, botY - 14, colW + 16, 14);
      g.fillRect(x - 4, botY - 22, colW + 8, 8);
    }

    function drawTempleBackdrop(t) {
      // Warm cream marble gradient
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#f7f5ef');
      bg.addColorStop(0.55, '#f3f0e8');
      bg.addColorStop(1, '#e5dfd1');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Subtle marble veins
      g.save();
      g.strokeStyle = 'rgba(30, 41, 59, 0.05)';
      g.lineWidth = 1.6;
      for (const v of veins) {
        g.beginPath();
        g.moveTo(v.x0 * W, v.y0 * H);
        g.bezierCurveTo(
          (v.x0 + 0.14) * W, (v.y0 + 0.3 + v.bend) * H,
          (v.x0 + 0.26) * W, (v.y0 + 0.65 - v.bend) * H,
          (v.x0 + 0.38) * W, H
        );
        g.stroke();
      }
      g.restore();

      // Volumetric golden temple sunbeam descending onto the central altar
      const cx = W * 0.5;
      const beam = g.createLinearGradient(cx, 0, cx, H * 0.85);
      beam.addColorStop(0, 'rgba(250, 204, 21, 0.24)');
      beam.addColorStop(0.6, 'rgba(202, 138, 4, 0.09)');
      beam.addColorStop(1, 'rgba(202, 138, 4, 0)');
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(cx - 88, 22);
      g.lineTo(cx + 88, 22);
      g.lineTo(cx + 210, H - 22);
      g.lineTo(cx - 210, H - 22);
      g.closePath();
      g.fill();

      // Framing Doric marble columns
      const colW = clamp(W * 0.068, 34, 62);
      drawDoricColumn(12, colW);
      drawDoricColumn(W - 12 - colW, colW);

      // Temple floor terrace
      const floorY = H * 0.72;
      g.fillStyle = '#ddd6c5';
      g.fillRect(0, floorY, W, H - floorY);
      g.strokeStyle = 'rgba(30, 41, 59, 0.18)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, floorY);
      g.lineTo(W, floorY);
      g.stroke();

      // Central Carved Marble Altar Pedestal
      const altW = 148;
      const altH = 112;
      const altX = cx - altW * 0.5;
      const altY = H * 0.59;

      // Pedestal shadow
      g.fillStyle = 'rgba(30, 41, 59, 0.16)';
      g.beginPath();
      g.ellipse(cx, altY + altH + 6, altW * 0.65, 14, 0, 0, Math.PI * 2);
      g.fill();

      // Pedestal body
      const pedGrad = g.createLinearGradient(altX, altY, altX + altW, altY);
      pedGrad.addColorStop(0, '#d8d2c4');
      pedGrad.addColorStop(0.35, '#faf8f3');
      pedGrad.addColorStop(0.8, '#e7e1d4');
      pedGrad.addColorStop(1, '#c4bdae');
      g.fillStyle = pedGrad;
      g.fillRect(altX + 14, altY + 18, altW - 28, altH - 32);
      g.strokeStyle = 'rgba(30, 41, 59, 0.28)';
      g.lineWidth = 1.6;
      g.strokeRect(altX + 14, altY + 18, altW - 28, altH - 32);

      // Top & bottom altar slabs with gold trim
      g.fillStyle = '#f8f6f0';
      g.fillRect(altX - 4, altY, altW + 8, 18);
      g.strokeRect(altX - 4, altY, altW + 8, 18);
      g.fillStyle = GOLD;
      g.fillRect(altX + 2, altY + 15, altW - 4, 3);

      g.fillStyle = '#e7e1d3';
      g.fillRect(altX - 10, altY + altH - 16, altW + 20, 18);
      g.strokeRect(altX - 10, altY + altH - 16, altW + 20, 18);

      // Gold laurel emblem carved on pedestal face
      g.fillStyle = 'rgba(202, 138, 4, 0.35)';
      g.font = `700 22px ${FONT_SERIF}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('Ω', cx, altY + altH * 0.52);

      // Floating golden dust motes
      for (const m of dustMotes) {
        g.fillStyle = `rgba(202, 138, 4, ${m.a * (0.6 + 0.4 * Math.sin(t * 2 + m.x * 12))})`;
        g.beginPath();
        g.arc(m.x * W, m.y * H, m.r, 0, Math.PI * 2);
        g.fill();
      }

      // Greek Meander Friezes along top & bottom
      drawMeanderBorder(0, 22);
      drawMeanderBorder(H - 22, 22);
    }

    function drawAppleGraphic(x, y, r, divine, t) {
      g.save();
      g.translate(x, y);

      // Rotating sacred sun halo
      g.save();
      g.rotate(t * (divine ? 2.4 : 1.2));
      g.strokeStyle = divine ? 'rgba(250, 204, 21, 0.85)' : 'rgba(202, 138, 4, 0.55)';
      g.lineWidth = divine ? 3 : 2;
      const rays = divine ? 12 : 8;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8));
        g.lineTo(Math.cos(a) * (r + (divine ? 24 : 17)), Math.sin(a) * (r + (divine ? 24 : 17)));
        g.stroke();
      }
      g.restore();

      // Golden glow
      g.shadowColor = divine ? '#fde047' : '#ca8a04';
      g.shadowBlur = divine ? 28 : 18;

      // Apple body (two plump curved lobes)
      const grad = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.15);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.35, '#facc15');
      grad.addColorStop(0.75, '#ca8a04');
      grad.addColorStop(1, '#854d0e');
      g.fillStyle = grad;

      g.beginPath();
      g.moveTo(0, -r * 0.65);
      g.bezierCurveTo(r * 0.85, -r * 1.1, r * 1.25, -r * 0.1, r * 0.8, r * 0.78);
      g.bezierCurveTo(r * 0.45, r * 1.12, r * 0.12, r * 0.96, 0, r * 0.82);
      g.bezierCurveTo(-r * 0.12, r * 0.96, -r * 0.45, r * 1.12, -r * 0.8, r * 0.78);
      g.bezierCurveTo(-r * 1.25, -r * 0.1, -r * 0.85, -r * 1.1, 0, -r * 0.65);
      g.closePath();
      g.fill();
      g.shadowBlur = 0;

      // Specular highlight
      g.fillStyle = 'rgba(255, 255, 255, 0.72)';
      g.beginPath();
      g.ellipse(-r * 0.36, -r * 0.25, r * 0.16, r * 0.32, -0.35, 0, Math.PI * 2);
      g.fill();

      // Stem & Golden Laurel Leaf
      g.strokeStyle = '#713f12';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(0, -r * 0.6);
      g.quadraticCurveTo(3, -r * 1.05, 8, -r * 1.18);
      g.stroke();

      g.fillStyle = divine ? '#fef08a' : '#15803d';
      g.strokeStyle = '#ca8a04';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(2, -r * 0.85);
      g.quadraticCurveTo(r * 0.72, -r * 1.28, r * 0.86, -r * 0.78);
      g.quadraticCurveTo(r * 0.4, -r * 0.62, 2, -r * 0.85);
      g.fill();
      g.stroke();

      if (divine) {
        g.fillStyle = '#854d0e';
        g.font = `900 12px ${FONT_SANS}`;
        g.textAlign = 'center';
        g.fillText('×2', 0, 5);
      }
      g.restore();
    }

    function drawAltarOffering(t) {
      if (altarItem === 'none') return;
      const cx = W * 0.5;
      const baseY = H * 0.59 - 42;
      const pop = Math.min(1, altarAnim * 6.5);
      const scale = 0.3 + 0.7 * Math.sin(pop * Math.PI * 0.5);
      const bob = Math.sin(t * 6) * 4;
      const y = baseY + bob;

      g.save();
      g.translate(cx, y);
      g.scale(scale, scale);

      if (altarItem === 'apple' || altarItem === 'divine_apple') {
        drawAppleGraphic(0, 0, 34, altarItem === 'divine_apple', t);
      } else if (altarItem === 'stone') {
        // Fake Cracked Marble Stone Block
        g.fillStyle = '#94a3b8';
        g.strokeStyle = '#334155';
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(-30, 26);
        g.lineTo(-36, -6);
        g.lineTo(-14, -30);
        g.lineTo(18, -26);
        g.lineTo(35, 0);
        g.lineTo(26, 26);
        g.closePath();
        g.fill();
        g.stroke();
        // Facets & crack
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.beginPath();
        g.moveTo(-14, -30);
        g.lineTo(18, -26);
        g.lineTo(4, -2);
        g.lineTo(-36, -6);
        g.closePath();
        g.fill();
        g.strokeStyle = '#1e293b';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(-8, -12);
        g.lineTo(4, 2);
        g.lineTo(-4, 16);
        g.stroke();
      } else if (altarItem === 'glint') {
        // Deceptive Sunburst Mirage Glint (NO apple!)
        const pulse = 0.8 + 0.25 * Math.sin(t * 28);
        g.strokeStyle = 'rgba(234, 179, 8, 0.75)';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(0, 0, 28 * pulse, 0, Math.PI * 2);
        g.stroke();

        // 4-point mirage star
        g.fillStyle = '#fef9c3';
        g.shadowColor = '#facc15';
        g.shadowBlur = 18;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + t * 2;
          const rad = i % 2 === 0 ? 36 * pulse : 9;
          if (i === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        g.closePath();
        g.fill();
        g.shadowBlur = 0;
      } else if (altarItem === 'skull') {
        // Cursed Obsidian Greek Skull
        g.shadowColor = '#dc2626';
        g.shadowBlur = 20;
        g.fillStyle = '#1e293b';
        g.strokeStyle = '#ef4444';
        g.lineWidth = 2;

        // Cranium
        g.beginPath();
        g.arc(0, -8, 28, Math.PI * 0.82, Math.PI * 0.18, false);
        g.lineTo(18, 24);
        g.lineTo(-18, 24);
        g.closePath();
        g.fill();
        g.stroke();
        g.shadowBlur = 0;

        // Glowing crimson eye sockets
        g.fillStyle = '#ef4444';
        g.beginPath();
        g.ellipse(-10, -4, 6.5, 7.5, -0.15, 0, Math.PI * 2);
        g.ellipse(10, -4, 6.5, 7.5, 0.15, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fef08a';
        g.beginPath();
        g.arc(-10, -4, 2.3, 0, Math.PI * 2);
        g.arc(10, -4, 2.3, 0, Math.PI * 2);
        g.fill();

        // Nasal cavity & teeth
        g.fillStyle = '#0f172a';
        g.beginPath();
        g.moveTo(0, 4);
        g.lineTo(-4, 12);
        g.lineTo(4, 12);
        g.closePath();
        g.fill();

        g.strokeStyle = '#94a3b8';
        g.lineWidth = 2;
        for (let tx = -10; tx <= 10; tx += 6.5) {
          g.beginPath();
          g.moveTo(tx, 17);
          g.lineTo(tx, 24);
          g.stroke();
        }
      }

      g.restore();
    }

    function drawHeroArm(player, arm, stun, t) {
      const side = player === 1 ? 1 : -1;
      const col = player === 1 ? P1_COL : P2_COL;
      const baseX = player === 1 ? 82 : W - 82;
      const targetX = W * 0.5 - side * 26;
      const y = H * 0.53;

      let reach = 0;
      if (arm.active) {
        if (arm.t < 0.24) reach = Math.sin((arm.t / 0.24) * Math.PI * 0.5);
        else if (arm.t < 0.52) reach = 1;
        else reach = Math.max(0, 1 - (arm.t - 0.52) / 0.48);
      }

      const handX = lerp(baseX, targetX, reach);
      const jitter = stun > 0 ? Math.sin(t * 48) * 5 : 0;

      g.save();
      g.translate(handX + jitter, y);
      g.scale(side, 1);

      // Extended muscular forearm
      const armLen = Math.abs(handX - baseX) + 85;
      g.fillStyle = '#e7c6a5';
      g.strokeStyle = SLATE;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(-armLen, -16, armLen - 8, 32, 10);
      g.fill();
      g.stroke();

      // Greek Bronze/Gold Bracer Cuff
      g.fillStyle = col;
      g.beginPath();
      g.roundRect(-58, -19, 36, 38, 6);
      g.fill();
      g.strokeStyle = GOLD_BRIGHT;
      g.lineWidth = 2.2;
      g.stroke();

      // Palm & Fingers
      g.fillStyle = '#ecccb0';
      g.strokeStyle = SLATE;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(-24, -18, 34, 36, 12);
      g.fill();
      g.stroke();

      if (arm.carrying) {
        // Clenched hand holding captured Golden Apple!
        drawAppleGraphic(16, -2, 22, arm.carrying === 'divine_apple', t);
      } else {
        // Reaching open fingers
        for (let i = -1; i <= 1; i++) {
          g.beginPath();
          g.roundRect(6, i * 11 - 4.5, 22 - Math.abs(i) * 3, 9, 4.5);
          g.fill();
          g.stroke();
        }
      }
      g.restore();

      // Stun indicator near hero side
      if (stun > 0) {
        g.save();
        g.textAlign = 'center';
        g.fillStyle = '#dc2626';
        g.font = `900 13px ${FONT_SANS}`;
        g.fillText('硬直中!', player === 1 ? W * 0.16 : W * 0.84, y + 48);
        g.restore();
      }
    }

    function drawHUD() {
      const cx = W * 0.5;

      // Top Scoreboard Pediment
      const boardW = Math.min(460, W * 0.68);
      const bx = cx - boardW * 0.5;
      const by = 34;

      g.fillStyle = 'rgba(247, 244, 236, 0.92)';
      g.strokeStyle = GOLD;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(bx, by, boardW, 66, 10);
      g.fill();
      g.stroke();

      // P1 Left side
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillStyle = P1_COL;
      g.font = `900 13px ${FONT_SANS}`;
      g.fillText('P1 · 雅典娜  [W]', bx + 18, by + 22);
      g.font = `900 28px ${FONT_SERIF}`;
      g.fillText(`${p1Score}`, bx + 18, by + 48);

      // P2 Right side
      g.textAlign = 'right';
      g.fillStyle = P2_COL;
      g.font = `900 13px ${FONT_SANS}`;
      g.fillText('[I]  斯巴达 · P2', bx + boardW - 18, by + 22);
      g.font = `900 28px ${FONT_SERIF}`;
      g.fillText(`${p2Score}`, bx + boardW - 18, by + 48);

      // Center Target Emblem
      g.textAlign = 'center';
      g.fillStyle = SLATE;
      g.font = `800 12px ${FONT_SANS}`;
      g.fillText(`先得 ${TARGET_SCORE} 分夺冠`, cx, by + 24);
      g.fillStyle = GOLD;
      g.font = `700 11.5px ${FONT_SANS}`;
      g.fillText('金苹果 +1  ｜  骷髅 -1', cx, by + 46);

      // Score progress pips under pediment
      const pipSpan = 16;
      for (let i = 0; i < TARGET_SCORE; i++) {
        g.fillStyle = i < p1Score ? P1_COL : 'rgba(30, 41, 59, 0.16)';
        g.beginPath();
        g.arc(bx + 24 + i * pipSpan, by + 78, 4.5, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = i < p2Score ? P2_COL : 'rgba(30, 41, 59, 0.16)';
        g.beginPath();
        g.arc(bx + boardW - 24 - i * pipSpan, by + 78, 4.5, 0, Math.PI * 2);
        g.fill();
      }

      // Live Toast Banner
      if (toast.timer > 0) {
        g.save();
        g.globalAlpha = clamp(toast.timer * 2.2, 0, 1);
        g.textAlign = 'center';
        g.fillStyle = toast.color;
        g.font = `900 21px ${FONT_SANS}`;
        g.fillText(toast.title, cx, H * 0.28);
        g.fillStyle = '#475569';
        g.font = `700 13px ${FONT_SANS}`;
        g.fillText(toast.sub, cx, H * 0.28 + 24);
        g.restore();
      }

      // Bottom legend badges
      const legY = H - 46;
      g.fillStyle = 'rgba(30, 41, 59, 0.85)';
      g.beginPath();
      g.roundRect(cx - 210, legY - 14, 420, 28, 14);
      g.fill();
      g.fillStyle = '#f3f0e8';
      g.font = `700 12px ${FONT_SANS}`;
      g.textAlign = 'center';
      g.fillText('P1 按 [W] 伸手   ·   见金苹果抢夺，避开骷髅/石块/虚光   ·   P2 按 [I] 伸手', cx, legY);
    }

    ctx.raf((dt, t) => {
      // Update dust motes
      for (const m of dustMotes) {
        m.y -= m.vy * dt;
        m.x += m.vx * dt;
        if (m.y < 0) { m.y = 1; m.x = Math.random(); }
      }

      if (hitStop > 0) {
        hitStop -= dt;
      } else {
        if (inputGrace > 0) inputGrace -= dt;
        if (p1Stun > 0) p1Stun = Math.max(0, p1Stun - dt);
        if (p2Stun > 0) p2Stun = Math.max(0, p2Stun - dt);
        if (shake > 0) shake = Math.max(0, shake - dt * 36);
        if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.8);
        if (toast.timer > 0) toast.timer = Math.max(0, toast.timer - dt);

        if (p1Arm.active) {
          p1Arm.t += dt * 2.5;
          if (p1Arm.t >= 1) { p1Arm.active = false; p1Arm.carrying = null; }
        }
        if (p2Arm.active) {
          p2Arm.t += dt * 2.5;
          if (p2Arm.t >= 1) { p2Arm.active = false; p2Arm.carrying = null; }
        }

        if (state === 'playing') {
          if (roundPause > 0) {
            roundPause -= dt;
            if (roundPause <= 0) nextAltarOffering();
          } else {
            altarAnim += dt;
            altarTimer -= dt;
            if (altarTimer <= 0) {
              nextAltarOffering();
            }
          }
        }

        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life -= dt;
          if (p.life <= 0) { particles.splice(i, 1); continue; }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 380 * dt;
          p.rot += p.vrot * dt;
        }

        // Ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.life -= dt;
          if (r.life <= 0) { ripples.splice(i, 1); continue; }
          r.r = lerp(r.maxR, 18, r.life / r.maxLife);
        }

        // Lightning bolts
        for (let i = lightningBolts.length - 1; i >= 0; i--) {
          lightningBolts[i].life -= dt;
          if (lightningBolts[i].life <= 0) lightningBolts.splice(i, 1);
        }

        // Float texts
        for (let i = floatTexts.length - 1; i >= 0; i--) {
          const ft = floatTexts[i];
          ft.life -= dt;
          if (ft.life <= 0) { floatTexts.splice(i, 1); continue; }
          ft.y += ft.vy * dt;
          ft.vy *= 0.94;
        }
      }

      // Render
      g.save();
      if (shake > 0) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawTempleBackdrop(t);

      if (flashAlpha > 0) {
        g.fillStyle = flashColor;
        g.globalAlpha = flashAlpha * 0.25;
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 1;
      }

      drawAltarOffering(t);

      // Ripples
      for (const r of ripples) {
        g.save();
        g.globalAlpha = r.life / r.maxLife;
        g.strokeStyle = r.color;
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Hero Arms
      drawHeroArm(1, p1Arm, p1Stun, t);
      drawHeroArm(2, p2Arm, p2Stun, t);

      // Curse Lightning Bolts
      for (const lb of lightningBolts) {
        g.save();
        g.globalAlpha = lb.life / lb.maxLife;
        g.strokeStyle = '#ef4444';
        g.lineWidth = 4;
        g.shadowColor = '#dc2626';
        g.shadowBlur = 14;
        g.beginPath();
        lb.pts.forEach((pt, idx) => {
          if (idx === 0) g.moveTo(pt.x, pt.y);
          else g.lineTo(pt.x, pt.y);
        });
        g.stroke();
        g.restore();
      }

      // Particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        if (p.leaf) {
          g.beginPath();
          g.ellipse(0, 0, p.size * 1.4, p.size * 0.65, 0, 0, Math.PI * 2);
          g.fill();
        } else {
          g.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
        }
        g.restore();
      }

      // Floating texts
      for (const ft of floatTexts) {
        g.save();
        g.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        g.textAlign = 'center';
        g.font = `900 ${ft.size}px ${FONT_SANS}`;
        g.fillStyle = 'rgba(243, 240, 232, 0.85)';
        g.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
        g.fillStyle = ft.color;
        g.fillText(ft.text, ft.x, ft.y);
        g.restore();
      }

      drawHUD();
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
