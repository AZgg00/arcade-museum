// g095: 田园风向射箭 (Pastoral Wind Archery)
export default {
  id: 'g095',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const g = createHiDPICanvas(container);
    const canvas = g.canvas;
    const c = g.ctx;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'crosshair';

    const W = 860, H = 520;
    const GROUND_Y = 446;
    const BOW_X = 112, BOW_Y = 336;
    const GRAVITY = 385;
    const MAX_SPEED = 780;
    const ARROWS_PER_ROUND = 3;
    let cw = g.w, ch = g.h, viewScale = 1, offX = 0, offY = 0;

    // Pre-bake subtle watercolor paper grain pattern
    const paperTex = document.createElement('canvas');
    paperTex.width = 80; paperTex.height = 80;
    const pt = paperTex.getContext('2d');
    const rng = createSeededRng(95028);
    for (let i = 0; i < 360; i++) {
      pt.fillStyle = rng() > 0.5 ? 'rgba(180, 83, 9, 0.035)' : 'rgba(255, 255, 255, 0.06)';
      pt.fillRect(Math.floor(rng() * 80), Math.floor(rng() * 80), 2, 2);
    }
    const paperPattern = c.createPattern(paperTex, 'repeat');

    const ROUNDS = [
      { name: '晨风静靶', distX: 635, baseY: 328, r: 58, move: 'static', wxMax: 42, wyMax: 10 },
      { name: '溪谷侧风', distX: 690, baseY: 318, r: 55, move: 'static', wxMax: 105, wyMax: 24 },
      { name: '林间升降靶', distX: 675, baseY: 295, r: 54, move: 'vertical', ampY: 74, spd: 1.35, wxMax: 75, wyMax: 18 },
      { name: '乱流远靶', distX: 748, baseY: 312, r: 49, move: 'static', wxMax: 130, wyMax: 42 },
      { name: '冠军游动靶', distX: 728, baseY: 292, r: 48, move: 'orbit', ampX: 34, ampY: 66, spd: 1.65, wxMax: 115, wyMax: 36 },
    ];

    let roundIdx = 0, arrowInRound = 0, score = 0, bullseyes = 0, streak = 0;
    let roundScores = []; // array of arrays
    let target = { x: 635, y: 328, r: 58, vx: 0, vy: 0 };
    let windX = 0, windY = 0, targetWindX = 0, targetWindY = 0;
    let aimAngle = -0.26, drawPower = 0, drawing = false, holdTime = 0;
    let pointerId = null, keyDrawing = false;
    let activeArrow = null;
    let stuckArrows = []; // stuck in target or ground
    let roundHits = [];   // normalized offsets for zoom-in target medallion
    let trail = [], particles = [], popups = [];
    let petals = Array.from({ length: 26 }, () => ({
      x: rng() * W, y: 40 + rng() * 380, r: 2 + rng() * 2.5, phase: rng() * 6.28,
    }));
    let clouds = Array.from({ length: 5 }, (_, i) => ({
      x: 90 + i * 175, y: 58 + (i % 2) * 34, s: 0.75 + rng() * 0.55,
    }));
    let elapsed = 0, finished = false, roundBanner = null, sessionId = 0;

    function updateLayout() {
      cw = g.w; ch = g.h;
      const pad = 10;
      viewScale = Math.min((cw - pad * 2) / W, (ch - pad * 2) / H);
      offX = (cw - W * viewScale) * 0.5;
      offY = (ch - H * viewScale) * 0.5;
    }
    updateLayout();

    function screenToWorld(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - offX) / viewScale,
        y: (clientY - rect.top - offY) / viewScale,
      };
    }

    function getRound() { return ROUNDS[roundIdx]; }

    function rollWind() {
      const rd = getRound();
      const signX = Math.random() > 0.5 ? 1 : -1;
      const magX = rd.wxMax * (0.28 + Math.random() * 0.72);
      targetWindX = Math.round(signX * magX);
      targetWindY = Math.round((Math.random() * 2 - 1) * rd.wyMax);
    }

    function syncHud() {
      const rd = getRound();
      const wDir = Math.abs(windX) < 10 ? '微风' : windX > 0 ? `顺风→${(Math.abs(windX) / 22).toFixed(1)}` : `←逆风${(Math.abs(windX) / 22).toFixed(1)}`;
      const vDir = Math.abs(windY) < 10 ? '' : windY < 0 ? ' ↑升流' : ' ↓下沉';
      ctx.setHudInfo(`第 ${roundIdx + 1}/5 轮「${rd.name}」 · 第 ${Math.min(arrowInRound + 1, ARROWS_PER_ROUND)}/${ARROWS_PER_ROUND} 箭 · ${wDir}${vDir} · 红心 ${bullseyes}`);
    }

    function startRound(idx) {
      roundIdx = idx;
      arrowInRound = 0;
      roundHits = [];
      stuckArrows = [];
      activeArrow = null;
      trail = [];
      const rd = getRound();
      target.x = rd.distX;
      target.y = rd.baseY;
      target.r = rd.r;
      rollWind();
      windX = targetWindX;
      windY = targetWindY;
      roundBanner = { title: `第 ${idx + 1} 轮 · ${rd.name}`, sub: rd.move === 'static' ? '固定靶 · 观察风旗修正弹道' : '移动靶 · 预判靶位节奏放箭', timer: 1.35 };
      syncHud();
    }

    function spawnParticles(x, y, col, n = 12, spd = 120) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.3 + Math.random() * 0.9);
        particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30,
          r: 2 + Math.random() * 3, col, life: 0.4 + Math.random() * 0.4, max: 0.8,
        });
      }
    }

    function addPopup(x, y, text, col = '#dc2626', big = false) {
      popups.push({ x, y, text, col, big, life: 1.25, max: 1.25 });
    }

    function updateAimFromPointer(p) {
      let dx = p.x - BOW_X, dy = p.y - BOW_Y;
      if (dx < -14) { dx = -dx; dy = -dy; } // Support pull-back bowstring drag too
      if (dx < 18) dx = 18;
      aimAngle = clamp(Math.atan2(dy, dx), -1.12, 0.34);
    }

    function fireArrow() {
      if (activeArrow || finished || drawPower < 0.14) {
        drawing = false; drawPower = 0; holdTime = 0;
        return;
      }
      // Subtle fatigue sway if held past 1.8s
      const sway = holdTime > 1.8 ? Math.sin(elapsed * 8) * Math.min(0.05, (holdTime - 1.8) * 0.025) : 0;
      const ang = aimAngle + sway;
      const spd = (0.32 + drawPower * 0.68) * MAX_SPEED;
      activeArrow = {
        x: BOW_X + Math.cos(ang) * 26,
        y: BOW_Y + Math.sin(ang) * 26,
        prevX: BOW_X, prevY: BOW_Y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        ang,
        life: 0,
      };
      trail = [{ x: activeArrow.x, y: activeArrow.y }];
      drawing = false;
      drawPower = 0;
      holdTime = 0;
      ctx.audio.playTone(230, 0.11, 'triangle', 0.3, 125); // bowstring twang
      ctx.audio.playNoise(0.06, 0.14, 1800, 5400);        // arrow whoosh
    }

    function recordArrowResult(ring, hitOffY = null) {
      if (!roundScores[roundIdx]) roundScores[roundIdx] = [];
      roundScores[roundIdx].push(ring);
      arrowInRound++;

      if (ring >= 9) {
        streak++;
        if (ring === 10) bullseyes++;
      } else {
        streak = 0;
      }

      const bonus = (ring >= 9 && streak >= 2) ? Math.min(5, (streak - 1) * 2) : 0;
      score += ring + bonus;
      ctx.reportScore(score);

      if (hitOffY !== null) {
        const normY = clamp(hitOffY / target.r, -1.05, 1.05);
        const jitterX = (Math.random() - 0.5) * 0.16; // aesthetic horizontal grouping jitter on scope
        roundHits.push({ nx: jitterX, ny: normY, ring });
      }

      if (ring === 10) {
        ctx.audio.sfx('win', 'guzheng');
        spawnParticles(target.x - 10, target.y + (hitOffY || 0), '#f59e0b', 22, 165);
        spawnParticles(target.x - 10, target.y + (hitOffY || 0), '#dc2626', 14, 130);
        addPopup(target.x - 20, target.y - target.r - 18, bonus ? `🎯 十环红心! +${ring + bonus}` : '🎯 十环红心! +10', '#dc2626', true);
      } else if (ring >= 7) {
        ctx.audio.sfx('score', 'wood');
        spawnParticles(target.x - 10, target.y + (hitOffY || 0), '#dc2626', 12, 110);
        addPopup(target.x - 20, target.y - target.r - 14, bonus ? `${ring} 环连中! +${ring + bonus}` : `${ring} 环! +${ring}`, '#b45309', true);
      } else if (ring > 0) {
        ctx.audio.sfx('click', 'wood');
        spawnParticles(target.x - 10, target.y + (hitOffY || 0), '#e9d8a6', 8, 85);
        addPopup(target.x - 20, target.y - target.r - 12, `${ring} 环`, '#475569', false);
      } else {
        ctx.audio.sfx('lose', 'wood');
        addPopup(W * 0.55, GROUND_Y - 36, '脱靶 0 分', '#64748b', false);
      }

      const sid = sessionId;
      if (arrowInRound >= ARROWS_PER_ROUND) {
        if (roundIdx + 1 >= ROUNDS.length) {
          ctx.setTimeout(() => {
            if (sid !== sessionId) return;
            finished = true;
            ctx.reportState(score >= 90 ? 'won' : 'gameover');
            ctx.audio.sfx(score >= 90 ? 'win' : 'bell', 'guzheng');
            ctx.setHudInfo(`5轮完赛！总分 ${score}/150+ · 十环红心 ${bullseyes} 次`);
          }, 900);
        } else {
          ctx.setTimeout(() => {
            if (sid === sessionId && !finished) startRound(roundIdx + 1);
          }, 1150);
        }
      } else {
        // Gentle wind gust shift between arrows in rounds 4-5
        if (roundIdx >= 3) rollWind();
        syncHud();
      }
    }

    // Pointer Events
    function onPointerDown(e) {
      if (finished) { restart(); return; }
      if (activeArrow || arrowInRound >= ARROWS_PER_ROUND) return;
      const p = screenToWorld(e.clientX, e.clientY);
      updateAimFromPointer(p);
      drawing = true;
      pointerId = e.pointerId;
      drawPower = 0.16;
      holdTime = 0;
      canvas.setPointerCapture?.(e.pointerId);
    }
    function onPointerMove(e) {
      const p = screenToWorld(e.clientX, e.clientY);
      if (drawing && e.pointerId === pointerId) {
        updateAimFromPointer(p);
      } else if (!drawing && !activeArrow && !finished) {
        updateAimFromPointer(p);
      }
    }
    function onPointerUp(e) {
      if (!drawing || e.pointerId !== pointerId) return;
      pointerId = null;
      fireArrow();
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) e.preventDefault();
      if (finished && (e.key === ' ' || e.key === 'Enter')) { restart(); return; }
      if (e.key === 'ArrowUp' || e.key === 'w') aimAngle = clamp(aimAngle - 0.04, -1.12, 0.34);
      if (e.key === 'ArrowDown' || e.key === 's') aimAngle = clamp(aimAngle + 0.04, -1.12, 0.34);
      if (e.key === ' ' && !keyDrawing && !activeArrow && arrowInRound < ARROWS_PER_ROUND) {
        keyDrawing = true; drawing = true; drawPower = 0.16; holdTime = 0;
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === ' ' && keyDrawing) {
        keyDrawing = false;
        fireArrow();
      }
    }, 'keyup');

    ctx.onResize(() => {
      const s = g.resize();
      g.w = s.w; g.h = s.h;
      updateLayout();
    });

    function drawPastoralBackground() {
      // Soft watercolor mint-cream sky gradient
      const sky = c.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, '#c8ecd1');
      sky.addColorStop(0.55, '#d8f3dc');
      sky.addColorStop(1, '#f4f9e9');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);

      // Warm morning sun
      const sunG = c.createRadialGradient(730, 82, 12, 730, 82, 110);
      sunG.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
      sunG.addColorStop(0.45, 'rgba(253, 230, 138, 0.35)');
      sunG.addColorStop(1, 'rgba(253, 230, 138, 0)');
      c.fillStyle = sunG;
      c.beginPath(); c.arc(730, 82, 110, 0, Math.PI * 2); c.fill();

      // Watercolor clouds
      c.fillStyle = 'rgba(255, 255, 255, 0.65)';
      for (const cl of clouds) {
        c.beginPath();
        c.ellipse(cl.x, cl.y, 44 * cl.s, 14 * cl.s, 0, 0, Math.PI * 2);
        c.ellipse(cl.x - 18 * cl.s, cl.y + 4, 26 * cl.s, 11 * cl.s, 0, 0, Math.PI * 2);
        c.ellipse(cl.x + 20 * cl.s, cl.y + 3, 28 * cl.s, 11 * cl.s, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Rolling pastoral hills (layered watercolor washes)
      c.fillStyle = '#b7e4c7';
      c.beginPath();
      c.moveTo(0, GROUND_Y);
      for (let x = 0; x <= W; x += 40) {
        c.lineTo(x, 340 + Math.sin(x * 0.0065) * 34 + Math.cos(x * 0.014) * 14);
      }
      c.lineTo(W, GROUND_Y); c.closePath(); c.fill();

      c.fillStyle = '#95d5b2';
      c.beginPath();
      c.moveTo(0, GROUND_Y);
      for (let x = 0; x <= W; x += 40) {
        c.lineTo(x, 385 + Math.sin(x * 0.009 + 1.8) * 24);
      }
      c.lineTo(W, GROUND_Y); c.closePath(); c.fill();

      // Distant timber barn silhouette on hill
      c.save();
      c.translate(310, 355);
      c.fillStyle = 'rgba(180, 83, 9, 0.32)';
      c.fillRect(-26, -18, 52, 24);
      c.fillStyle = 'rgba(220, 38, 38, 0.34)';
      c.beginPath(); c.moveTo(-32, -18); c.lineTo(0, -36); c.lineTo(32, -18); c.closePath(); c.fill();
      c.restore();

      // Rustic wooden range fence along back meadow
      c.strokeStyle = 'rgba(146, 64, 14, 0.32)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 412); c.lineTo(W, 412);
      c.moveTo(0, 426); c.lineTo(W, 426);
      c.stroke();
      for (let x = 28; x < W; x += 58) {
        c.fillStyle = 'rgba(146, 64, 14, 0.36)';
        c.fillRect(x, 404, 5, 42);
      }

      // Foreground lush meadow ground
      const gnd = c.createLinearGradient(0, GROUND_Y, 0, H);
      gnd.addColorStop(0, '#74c69d');
      gnd.addColorStop(0.35, '#52b788');
      gnd.addColorStop(1, '#40916c');
      c.fillStyle = gnd;
      c.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      c.fillStyle = '#d8f3dc';
      c.fillRect(0, GROUND_Y, W, 3);

      // Watercolor grain overlay
      if (paperPattern) {
        c.fillStyle = paperPattern;
        c.fillRect(0, 0, W, H);
      }
    }

    function drawWindFlag() {
      const fx = 425, baseY = GROUND_Y + 4, topY = 176;
      // Carved timber flagpole
      c.fillStyle = '#78350f';
      c.fillRect(fx - 4, topY, 8, baseY - topY);
      c.fillStyle = '#b45309';
      c.fillRect(fx - 2, topY, 3, baseY - topY);
      c.fillStyle = '#f59e0b';
      c.beginPath(); c.arc(fx, topY - 2, 5.5, 0, Math.PI * 2); c.fill();

      // Dynamic cloth pennant waving strictly according to (windX, windY)
      const dir = Math.abs(windX) < 6 ? 0 : Math.sign(windX);
      const strength = clamp(Math.hypot(windX, windY) / 110, 0.08, 1.15);
      const len = 30 + strength * 58;
      const segs = 6;
      const topPts = [], botPts = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const flutter = Math.sin(elapsed * (5 + strength * 12) - t * 4.5) * (3 + strength * 8) * t;
        const sag = (1 - clamp(strength, 0.1, 1)) * 26 * t * t;
        const px = fx + (dir === 0 ? 10 * t : dir * len * t);
        const py = topY + 6 + (windY * 0.24) * t + sag + flutter;
        const halfH = (1 - t * 0.72) * 14;
        topPts.push([px, py - halfH]);
        botPts.push([px, py + halfH]);
      }

      c.fillStyle = '#dc2626';
      c.beginPath();
      topPts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
      for (let i = segs; i >= 0; i--) c.lineTo(botPts[i][0], botPts[i][1]);
      c.closePath();
      c.fill();
      c.strokeStyle = '#fef3c7';
      c.lineWidth = 1.6;
      c.stroke();

      // Cream pastoral stripe across flag
      c.fillStyle = '#fef3c7';
      c.beginPath();
      c.moveTo(topPts[2][0], topPts[2][1]);
      c.lineTo(topPts[3][0], topPts[3][1]);
      c.lineTo(botPts[3][0], botPts[3][1]);
      c.lineTo(botPts[2][0], botPts[2][1]);
      c.closePath();
      c.fill();
    }

    function drawTarget() {
      const rd = getRound();
      const tx = target.x, ty = target.y, r = target.r;

      // Pulley timber rig for moving rounds
      if (rd.move !== 'static') {
        c.strokeStyle = '#92400e';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(rd.distX + 18, 128);
        c.lineTo(rd.distX + 18, GROUND_Y + 4);
        c.stroke();
        // Rope line to target
        c.strokeStyle = '#d4a373';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(rd.distX + 18, 134);
        c.lineTo(tx + 12, ty);
        c.stroke();
        // Pulley wheel
        c.fillStyle = '#b45309';
        c.beginPath(); c.arc(rd.distX + 18, 134, 8, 0, Math.PI * 2); c.fill();
      } else {
        // Oak tripod legs
        c.strokeStyle = '#78350f';
        c.lineWidth = 7;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(tx + 8, ty + 6); c.lineTo(tx - 16, GROUND_Y + 6);
        c.moveTo(tx + 10, ty + 6); c.lineTo(tx + 36, GROUND_Y + 6);
        c.moveTo(tx + 14, ty - 14); c.lineTo(tx + 18, GROUND_Y + 2);
        c.stroke();
      }

      // Braided straw cylinder body behind target face
      c.fillStyle = '#c89b54';
      c.beginPath(); c.ellipse(tx + 14, ty, r * 0.34, r, 0, 0, Math.PI * 2); c.fill();
      c.fillRect(tx - 2, ty - r, 16, r * 2);
      c.strokeStyle = '#92400e';
      c.lineWidth = 1.5;
      for (let sy = ty - r + 10; sy < ty + r; sy += 12) {
        c.beginPath(); c.moveTo(tx + 2, sy); c.lineTo(tx + 16, sy); c.stroke();
      }

      // Target face rings (3/4 foreshortened ellipse facing left)
      const rx = r * 0.34;
      const rings = [
        [1.0, '#fefce8', '#94a3b8'],
        [0.8, '#292524', '#44403c'],
        [0.6, '#3b82f6', '#1d4ed8'],
        [0.4, '#dc2626', '#991b1b'],
        [0.2, '#f59e0b', '#b45309'],
        [0.08, '#dc2626', '#fef08a'],
      ];
      for (const [frac, fill, stroke] of rings) {
        c.fillStyle = fill;
        c.beginPath(); c.ellipse(tx, ty, rx * frac, r * frac, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = stroke;
        c.lineWidth = 1;
        c.stroke();
      }
    }

    function drawArrowShape(x, y, ang, wobble = 0) {
      c.save();
      c.translate(x, y);
      c.rotate(ang + wobble);
      // Wooden shaft
      c.strokeStyle = '#92400e';
      c.lineWidth = 3;
      c.beginPath(); c.moveTo(-42, 0); c.lineTo(4, 0); c.stroke();
      // Steel arrowhead
      c.fillStyle = '#475569';
      c.beginPath(); c.moveTo(10, 0); c.lineTo(0, -4); c.lineTo(2, 0); c.lineTo(0, 4); c.closePath(); c.fill();
      // Crimson & cream fletching feathers
      c.fillStyle = '#dc2626';
      c.beginPath(); c.moveTo(-42, 0); c.lineTo(-32, -6); c.lineTo(-26, -6); c.lineTo(-34, 0); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-42, 0); c.lineTo(-32, 6); c.lineTo(-26, 6); c.lineTo(-34, 0); c.closePath(); c.fill();
      c.fillStyle = '#fef3c7';
      c.beginPath(); c.moveTo(-34, 0); c.lineTo(-26, -5); c.lineTo(-21, -5); c.lineTo(-27, 0); c.closePath(); c.fill();
      c.restore();
    }

    function drawArcherAndBow() {
      // Wooden shooting deck under archer
      c.fillStyle = '#92400e';
      c.fillRect(54, GROUND_Y - 12, 114, 16);
      c.fillStyle = '#b45309';
      c.fillRect(54, GROUND_Y - 12, 114, 6);

      // Stylized pastoral archer silhouette (warm timber & forest tunic)
      c.fillStyle = '#2d6a4f';
      c.beginPath(); c.roundRect(74, 342, 30, 56, 10); c.fill();
      c.fillStyle = '#78350f';
      c.fillRect(78, 392, 9, 44);
      c.fillRect(92, 392, 9, 44);
      // Head & ranger hat
      c.fillStyle = '#fde68a';
      c.beginPath(); c.arc(89, 324, 12, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#b45309';
      c.beginPath(); c.moveTo(73, 319); c.lineTo(94, 304); c.lineTo(106, 319); c.closePath(); c.fill();
      // Crimson feather in hat
      c.strokeStyle = '#dc2626';
      c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(82, 313); c.lineTo(72, 302); c.stroke();

      // Recurve wooden bow flexing dynamically with drawPower
      const sway = (drawing && holdTime > 1.8) ? Math.sin(elapsed * 8) * Math.min(0.05, (holdTime - 1.8) * 0.025) : 0;
      const ang = aimAngle + sway;
      const pullPx = drawPower * 30;

      c.save();
      c.translate(BOW_X, BOW_Y);
      c.rotate(ang);

      // Bow limbs flex backward as drawPower rises
      const tipX = -8 - drawPower * 12;
      const tipY = 44 - drawPower * 5;
      c.strokeStyle = '#b45309';
      c.lineWidth = 5.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(tipX, -tipY);
      c.quadraticCurveTo(18, -22, 14, 0);
      c.quadraticCurveTo(18, 22, tipX, tipY);
      c.stroke();
      // Wood highlight & leather grip
      c.strokeStyle = '#78350f';
      c.lineWidth = 7;
      c.beginPath(); c.moveTo(14, -8); c.lineTo(14, 8); c.stroke();

      // Bowstring
      const nockX = tipX - pullPx;
      c.strokeStyle = '#fefce8';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(tipX, -tipY);
      c.lineTo(nockX, 0);
      c.lineTo(tipX, tipY);
      c.stroke();

      // Nocked arrow ready to loose
      if (!activeArrow && !finished && arrowInRound < ARROWS_PER_ROUND) {
        drawArrowShape(nockX + 42, 0, 0, 0);
      }
      c.restore();

      // Short dotted sighting arc while drawing (zero-wind guide so wind still matters)
      if (drawing && drawPower > 0.14) {
        const spd = (0.32 + drawPower * 0.68) * MAX_SPEED;
        let px = BOW_X + Math.cos(ang) * 26, py = BOW_Y + Math.sin(ang) * 26;
        let pvx = Math.cos(ang) * spd, pvy = Math.sin(ang) * spd;
        c.save();
        for (let i = 1; i <= 11; i++) {
          const dt = 0.032;
          pvy += GRAVITY * dt;
          px += pvx * dt; py += pvy * dt;
          const a = (1 - i / 12) * 0.85;
          c.fillStyle = drawPower > 0.85 ? `rgba(220, 38, 38, ${a})` : `rgba(180, 83, 9, ${a})`;
          c.beginPath(); c.arc(px, py, 2.2 + a * 2, 0, Math.PI * 2); c.fill();
        }
        c.restore();

        // Draw tension arc gauge next to archer
        c.save();
        c.translate(BOW_X - 18, BOW_Y);
        c.strokeStyle = 'rgba(120, 53, 15, 0.25)';
        c.lineWidth = 6;
        c.beginPath(); c.arc(0, 0, 38, Math.PI * 0.72, Math.PI * 1.28); c.stroke();
        c.strokeStyle = drawPower > 0.85 ? '#dc2626' : '#b45309';
        c.beginPath(); c.arc(0, 0, 38, Math.PI * 0.72, Math.PI * (0.72 + 0.56 * drawPower)); c.stroke();
        c.restore();
      }
    }

    function drawWoodPanels() {
      // Left timber scoreboard plaque
      c.save();
      c.fillStyle = '#78350f';
      c.beginPath(); c.roundRect(18, 16, 236, 72, 10); c.fill();
      c.fillStyle = '#fefce8';
      c.beginPath(); c.roundRect(23, 21, 226, 62, 7); c.fill();
      c.fillStyle = '#78350f';
      c.font = '800 14px system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText(`第 ${roundIdx + 1}/5 轮 · ${getRound().name}`, 34, 42);
      c.fillStyle = '#dc2626';
      c.font = '900 22px system-ui, sans-serif';
      c.fillText(`${score} 分`, 34, 71);
      c.fillStyle = '#92400e';
      c.font = '700 13px system-ui, sans-serif';
      c.fillText(`红心 ${bullseyes} · 剩余 ${Math.max(0, ARROWS_PER_ROUND - arrowInRound)} 箭`, 114, 70);
      c.restore();

      // Center Wind Compass wooden card
      c.save();
      c.fillStyle = '#78350f';
      c.beginPath(); c.roundRect(268, 16, 178, 72, 10); c.fill();
      c.fillStyle = '#fefce8';
      c.beginPath(); c.roundRect(273, 21, 168, 62, 7); c.fill();
      c.fillStyle = '#78350f';
      c.font = '700 12px system-ui, sans-serif';
      c.fillText('风向风速 WIND', 284, 39);
      const wSpd = (Math.hypot(windX, windY) / 22).toFixed(1);
      c.fillStyle = '#b45309';
      c.font = '800 16px system-ui, sans-serif';
      const label = Math.abs(windX) < 10 ? '微风' : windX > 0 ? '顺风' : '逆风';
      c.fillText(`${label} ${wSpd} m/s`, 284, 66);
      // Mini compass arrow
      const cx = 412, cy = 54;
      c.strokeStyle = '#d4a373';
      c.lineWidth = 2;
      c.beginPath(); c.arc(cx, cy, 18, 0, Math.PI * 2); c.stroke();
      const wang = Math.atan2(windY, windX);
      const wlen = clamp(Math.hypot(windX, windY) / 9, 4, 14);
      c.strokeStyle = '#dc2626';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(cx - Math.cos(wang) * wlen * 0.6, cy - Math.sin(wang) * wlen * 0.6);
      c.lineTo(cx + Math.cos(wang) * wlen, cy + Math.sin(wang) * wlen);
      c.stroke();
      c.fillStyle = '#dc2626';
      c.beginPath(); c.arc(cx + Math.cos(wang) * wlen, cy + Math.sin(wang) * wlen, 3, 0, Math.PI * 2); c.fill();
      c.restore();

      // Top-right Zoom-In Bullseye Grouping Scope medallion
      const sx = W - 66, sy = 64, sr = 46;
      c.save();
      c.fillStyle = '#78350f';
      c.beginPath(); c.arc(sx, sy, sr + 5, 0, Math.PI * 2); c.fill();
      const rings = [[1, '#fefce8'], [0.8, '#292524'], [0.6, '#3b82f6'], [0.4, '#dc2626'], [0.2, '#f59e0b'], [0.08, '#dc2626']];
      for (const [f, col] of rings) {
        c.fillStyle = col;
        c.beginPath(); c.arc(sx, sy, sr * f, 0, Math.PI * 2); c.fill();
      }
      for (const h of roundHits) {
        c.fillStyle = '#ffffff';
        c.strokeStyle = '#1c1917';
        c.lineWidth = 2;
        c.beginPath(); c.arc(sx + h.nx * sr, sy + h.ny * sr, 4, 0, Math.PI * 2); c.fill(); c.stroke();
      }
      c.restore();
    }

    function render() {
      c.fillStyle = '#40916c';
      c.fillRect(0, 0, cw, ch);
      c.save();
      c.translate(offX, offY);
      c.scale(viewScale, viewScale);

      drawPastoralBackground();

      // Drifting pastoral dandelion seeds / pollen
      c.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (const ptItem of petals) {
        c.beginPath(); c.arc(ptItem.x, ptItem.y, ptItem.r, 0, Math.PI * 2); c.fill();
      }

      drawWindFlag();
      drawTarget();

      // Stuck arrows (ride along with moving target!)
      for (const sa of stuckArrows) {
        const wob = sa.wobble * Math.sin(elapsed * 42);
        if (sa.onTarget) {
          drawArrowShape(target.x + sa.ox, target.y + sa.oy, sa.ang, wob);
        } else {
          drawArrowShape(sa.x, sa.y, sa.ang, wob);
        }
      }

      // Active arrow air ribbon + shaft
      if (activeArrow) {
        if (trail.length > 1) {
          c.save();
          for (let i = 1; i < trail.length; i++) {
            c.strokeStyle = `rgba(255, 255, 255, ${(i / trail.length) * 0.65})`;
            c.lineWidth = 2.5;
            c.beginPath();
            c.moveTo(trail[i - 1].x, trail[i - 1].y);
            c.lineTo(trail[i].x, trail[i].y);
            c.stroke();
          }
          c.restore();
        }
        drawArrowShape(activeArrow.x, activeArrow.y, activeArrow.ang, 0);
      }

      drawArcherAndBow();

      // Particles
      for (const p of particles) {
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillStyle = p.col;
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;

      // Floating score popups
      for (const pop of popups) {
        c.save();
        c.globalAlpha = clamp(pop.life / pop.max, 0, 1);
        c.font = `${pop.big ? '900 22px' : '800 17px'} system-ui, sans-serif`;
        c.textAlign = 'center';
        c.lineWidth = 4;
        c.strokeStyle = '#fefce8';
        c.strokeText(pop.text, pop.x, pop.y);
        c.fillStyle = pop.col;
        c.fillText(pop.text, pop.x, pop.y);
        c.restore();
      }

      drawWoodPanels();

      // Bottom gentle instruction bar
      if (roundIdx === 0 && arrowInRound === 0 && !activeArrow && !drawing) {
        c.fillStyle = 'rgba(120, 53, 15, 0.82)';
        c.beginPath(); c.roundRect(W / 2 - 172, H - 44, 344, 30, 12); c.fill();
        c.fillStyle = '#fefce8';
        c.font = '700 13px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('按住鼠标/空格蓄力拉弓 · 移动瞄准 · 松手放箭', W / 2, H - 24);
      }

      // Round intro banner
      if (roundBanner) {
        c.save();
        c.fillStyle = 'rgba(254, 252, 232, 0.94)';
        c.beginPath(); c.roundRect(W / 2 - 165, 118, 330, 74, 14); c.fill();
        c.strokeStyle = '#b45309';
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = '#78350f';
        c.font = '900 21px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(roundBanner.title, W / 2, 150);
        c.fillStyle = '#b45309';
        c.font = '700 13px system-ui, sans-serif';
        c.fillText(roundBanner.sub, W / 2, 175);
        c.restore();
      }

      // Final 5-Round Wooden Tournament Summary
      if (finished) {
        c.fillStyle = 'rgba(28, 45, 32, 0.72)';
        c.fillRect(0, 0, W, H);
        c.fillStyle = '#78350f';
        c.beginPath(); c.roundRect(142, 76, 576, 368, 18); c.fill();
        c.fillStyle = '#fefce8';
        c.beginPath(); c.roundRect(150, 84, 560, 352, 14); c.fill();

        const medal = score >= 132 ? '🏆 田园金牌神射手' : score >= 105 ? '🥈 银牌巡林弓手' : score >= 75 ? '🥉 铜牌箭手' : '🏹 见习弓箭手';
        c.fillStyle = '#78350f';
        c.font = '900 28px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(medal, W / 2, 134);
        c.fillStyle = '#dc2626';
        c.font = '900 36px system-ui, sans-serif';
        c.fillText(`${score} 分`, W / 2, 180);
        c.fillStyle = '#92400e';
        c.font = '700 14px system-ui, sans-serif';
        c.fillText(`十环红心 ${bullseyes} 箭   ·   历史最佳 ${Math.max(score, ctx.getBestScore())} 分`, W / 2, 208);

        // 5-round breakdown cards
        for (let i = 0; i < 5; i++) {
          const bx = 176 + i * 104, by = 228;
          const arr = roundScores[i] || [];
          const rSum = arr.reduce((a, b) => a + b, 0);
          c.fillStyle = '#d8f3dc';
          c.beginPath(); c.roundRect(bx, by, 94, 96, 10); c.fill();
          c.strokeStyle = '#74c69d';
          c.lineWidth = 1.5;
          c.stroke();
          c.fillStyle = '#1b4332';
          c.font = '800 12px system-ui, sans-serif';
          c.fillText(`第${i + 1}轮`, bx + 47, by + 22);
          c.fillStyle = '#dc2626';
          c.font = '900 20px system-ui, sans-serif';
          c.fillText(`${rSum}`, bx + 47, by + 54);
          c.fillStyle = '#52796f';
          c.font = '600 11px system-ui, sans-serif';
          c.fillText(arr.join(' · ') || '-', bx + 47, by + 80);
        }

        c.fillStyle = '#dc2626';
        c.beginPath(); c.roundRect(W / 2 - 104, 354, 208, 48, 12); c.fill();
        c.fillStyle = '#fefce8';
        c.font = '800 16px system-ui, sans-serif';
        c.fillText('点击或按空格再射五轮', W / 2, 384);
      }

      c.restore();
    }

    ctx.raf((dt) => {
      elapsed += dt;
      if (roundBanner) {
        roundBanner.timer -= dt;
        if (roundBanner.timer <= 0) roundBanner = null;
      }

      windX = lerp(windX, targetWindX, clamp(dt * 3, 0, 1));
      windY = lerp(windY, targetWindY, clamp(dt * 3, 0, 1));

      // Animate clouds & wind-borne petals
      for (const cl of clouds) {
        cl.x += (8 + windX * 0.14) * dt;
        if (cl.x > W + 70) cl.x = -70;
        if (cl.x < -70) cl.x = W + 70;
      }
      for (const ptItem of petals) {
        ptItem.x += (12 + windX * 1.1) * dt;
        ptItem.y += (Math.sin(elapsed * 2 + ptItem.phase) * 14 + windY * 0.9) * dt;
        if (ptItem.x > W + 15) ptItem.x = -15;
        if (ptItem.x < -15) ptItem.x = W + 15;
        if (ptItem.y > GROUND_Y - 10) ptItem.y = 40;
        if (ptItem.y < 20) ptItem.y = GROUND_Y - 20;
      }

      // Target movement
      const rd = getRound();
      const oldX = target.x, oldY = target.y;
      if (rd.move === 'vertical') {
        target.x = rd.distX;
        target.y = rd.baseY + Math.sin(elapsed * rd.spd) * rd.ampY;
      } else if (rd.move === 'orbit') {
        target.x = rd.distX + Math.sin(elapsed * rd.spd * 0.85) * rd.ampX;
        target.y = rd.baseY + Math.sin(elapsed * rd.spd) * rd.ampY;
      } else {
        target.x = rd.distX;
        target.y = rd.baseY;
      }
      target.vx = (target.x - oldX) / dt;
      target.vy = (target.y - oldY) / dt;

      // Smooth bow draw charging
      if (drawing) {
        drawPower = clamp(drawPower + dt * 1.05, 0, 1);
        holdTime += dt;
      }

      // Active arrow sub-stepped ballistic simulation
      if (activeArrow) {
        const STEPS = 5;
        const sdt = dt / STEPS;
        let resolved = false;
        for (let s = 0; s < STEPS; s++) {
          activeArrow.prevX = activeArrow.x;
          activeArrow.prevY = activeArrow.y;
          activeArrow.vx += windX * sdt;
          activeArrow.vy += (GRAVITY + windY) * sdt;
          activeArrow.x += activeArrow.vx * sdt;
          activeArrow.y += activeArrow.vy * sdt;
          activeArrow.ang = Math.atan2(activeArrow.vy, activeArrow.vx);
          activeArrow.life += sdt;

          // Target face plane intersection
          const faceX = target.x - 4;
          if (activeArrow.prevX <= faceX && activeArrow.x >= faceX) {
            const frac = clamp((faceX - activeArrow.prevX) / Math.max(1e-4, activeArrow.x - activeArrow.prevX), 0, 1);
            const hitY = lerp(activeArrow.prevY, activeArrow.y, frac);
            const dy = hitY - target.y;
            if (Math.abs(dy) <= target.r + 3) {
              const ratio = Math.abs(dy) / target.r;
              const ring = clamp(11 - Math.ceil(ratio * 10), 1, 10);
              stuckArrows.push({
                onTarget: true, ox: -2, oy: dy, ang: activeArrow.ang, wobble: 0.16,
              });
              activeArrow = null;
              recordArrowResult(ring, dy);
              resolved = true;
              break;
            }
          }

          // Ground impact
          if (activeArrow.y >= GROUND_Y) {
            stuckArrows.push({
              onTarget: false, x: activeArrow.x, y: GROUND_Y, ang: activeArrow.ang, wobble: 0.12,
            });
            spawnParticles(activeArrow.x, GROUND_Y, '#52b788', 10, 75);
            activeArrow = null;
            recordArrowResult(0, null);
            resolved = true;
            break;
          }

          // Out of bounds miss
          if (activeArrow.x > W + 50 || activeArrow.x < -50 || activeArrow.life > 4) {
            activeArrow = null;
            recordArrowResult(0, null);
            resolved = true;
            break;
          }
        }
        if (!resolved && activeArrow) {
          trail.push({ x: activeArrow.x, y: activeArrow.y });
          if (trail.length > 22) trail.shift();
        }
      }

      // Dampen arrow wobble
      for (const sa of stuckArrows) {
        if (sa.wobble > 0.002) sa.wobble *= Math.exp(-5.5 * dt);
        else sa.wobble = 0;
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 240 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 32 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      render();
    });

    function restart() {
      sessionId++;
      finished = false;
      score = 0; bullseyes = 0; streak = 0;
      roundScores = [];
      drawing = false; keyDrawing = false; drawPower = 0; holdTime = 0;
      aimAngle = -0.26;
      particles = []; popups = [];
      ctx.reportScore(0);
      ctx.reportState('playing');
      startRound(0);
    }

    restart();
    return {
      restart,
      destroy() {},
    };
  },
};
