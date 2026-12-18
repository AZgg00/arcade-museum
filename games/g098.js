// g098: 晨雾湖畔垂钓 (Misty Lakeside Fishing) - 晨雾水墨湖畔风格
export default {
  id: 'g098',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    let view = createHiDPICanvas(container);
    let W = view.w, H = view.h;
    const c = view.ctx;

    const RARITY = {
      common: { label: '普通', color: '#475569', bg: '#e2e8f0', mult: 1.0 },
      uncommon: { label: '稀有', color: '#0f766e', bg: '#ccfbf1', mult: 1.8 },
      rare: { label: '珍稀', color: '#d97706', bg: '#fef3c7', mult: 3.0 },
      legend: { label: '传说', color: '#b91c1c', bg: '#fee2e2', mult: 5.5 },
    };

    const FISH_DEX = [
      { id: 'f01', name: '溪流白条', rarity: 'common', zone: 0, minW: 0.2, maxW: 0.7, pts: 110, diff: 0.22, ai: 'steady', col: '#94a3b8', fin: '#cbd5e1', acc: '#e2e8f0', poem: '轻鳞掠水过，银影入晨烟' },
      { id: 'f02', name: '湖畔青鲫', rarity: 'common', zone: 0, minW: 0.5, maxW: 1.8, pts: 130, diff: 0.26, ai: 'steady', col: '#64748b', fin: '#94a3b8', acc: '#cbd5e1', poem: '细雨浮萍处，青鲫逐香饵' },
      { id: 'f03', name: '晨露小鲤', rarity: 'common', zone: 0, minW: 0.9, maxW: 3.2, pts: 150, diff: 0.30, ai: 'sinker', col: '#b45309', fin: '#f59e0b', acc: '#fde68a', poem: '露重芦花白，金尾戏浅湾' },
      { id: 'f04', name: '芦苇草鱼', rarity: 'common', zone: 1, minW: 2.2, maxW: 7.5, pts: 180, diff: 0.34, ai: 'sinker', col: '#3f6212', fin: '#84cc16', acc: '#d9f99d', poem: '风动青蒲岸，潜影食嫩葭' },
      { id: 'f05', name: '碧波武昌鳊', rarity: 'common', zone: 1, minW: 1.2, maxW: 4.0, pts: 170, diff: 0.32, ai: 'steady', col: '#475569', fin: '#38bdf8', acc: '#e0f2fe', poem: '身如翠柳叶，悠然渡碧波' },
      { id: 'f06', name: '寒江桃花鳜', rarity: 'uncommon', zone: 1, minW: 1.5, maxW: 5.5, pts: 290, diff: 0.44, ai: 'dart', col: '#115e59', fin: '#f59e0b', acc: '#fef08a', poem: '桃花流水暖，肥鳜出寒潭' },
      { id: 'f07', name: '墨纹乌鳢', rarity: 'uncommon', zone: 0, minW: 2.0, maxW: 6.8, pts: 310, diff: 0.48, ai: 'sinker', col: '#1e293b', fin: '#475569', acc: '#94a3b8', poem: '墨斑隐深苇，骤袭如雷霆' },
      { id: 'f08', name: '银鳞翘嘴鲌', rarity: 'uncommon', zone: 1, minW: 1.8, maxW: 6.2, pts: 330, diff: 0.50, ai: 'jumper', col: '#0d9488', fin: '#e2e8f0', acc: '#f8fafc', poem: '破雾跃晴空，银光碎一湖' },
      { id: 'f09', name: '碧潭螺蛳青', rarity: 'uncommon', zone: 2, minW: 4.5, maxW: 14.0, pts: 360, diff: 0.54, ai: 'sinker', col: '#134e4a', fin: '#0f766e', acc: '#5eead4', poem: '沉潜十丈底，力拔竹竿弯' },
      { id: 'f10', name: '雾谷彩虹鳟', rarity: 'uncommon', zone: 1, minW: 1.4, maxW: 4.8, pts: 350, diff: 0.52, ai: 'dart', col: '#0f766e', fin: '#fb7185', acc: '#fda4af', poem: '山雾沾彩练，溯溪逐清寒' },
      { id: 'f11', name: '金丝红锦鲤', rarity: 'rare', zone: 1, minW: 2.5, maxW: 8.8, pts: 560, diff: 0.62, ai: 'jumper', col: '#dc2626', fin: '#f59e0b', acc: '#fffbeb', poem: '绛云浮水墨，吉兆伴晨光' },
      { id: 'f12', name: '烟波胭脂鱼', rarity: 'rare', zone: 2, minW: 3.0, maxW: 10.5, pts: 620, diff: 0.66, ai: 'dart', col: '#be123c', fin: '#fb923c', acc: '#ffe4e6', poem: '高帆染晚霞，隐迹烟波里' },
      { id: 'f13', name: '霜花大口鲈', rarity: 'rare', zone: 2, minW: 2.4, maxW: 7.8, pts: 600, diff: 0.65, ai: 'erratic', col: '#15803d', fin: '#eab308', acc: '#dcfce7', poem: '霜林秋水阔，迅疾难捉摸' },
      { id: 'f14', name: '沧溟中华鲟', rarity: 'legend', zone: 2, minW: 15.0, maxW: 45.0, pts: 1100, diff: 0.78, ai: 'boss', col: '#334155', fin: '#d97706', acc: '#fef3c7', poem: '太古沧溟客，披甲巡深渊' },
      { id: 'f15', name: '晨曦金龙鲤', rarity: 'legend', zone: 2, minW: 8.0, maxW: 22.0, pts: 1350, diff: 0.84, ai: 'boss', col: '#f59e0b', fin: '#ef4444', acc: '#fef9c3', poem: '晓日熔金水，跃门化云龙' },
    ];

    const ZONE_NAMES = ['浅水芦苇', '中水碧潭', '深水晨雾'];

    let state = 'idle'; // idle | charging | casting | waiting | bite | reeling | caught
    let showDex = false;
    let holding = false;
    let holdStart = 0;
    let time = 0;
    let score = 0;
    let totalCaught = 0;
    let wonReported = false;
    let caughtMap = {}; // id -> { count, bestWeight }

    // Cast & Bobber state
    let chargeVal = 0.5;
    let chargeDir = 1;
    let castZone = 1;
    const bobber = { x: 0, y: 0, startX: 0, startY: 0, targetX: 0, targetY: 0, t: 0, dip: 0 };
    let waitTimer = 0;
    let nibblesLeft = 0;
    let biteTimer = 0;
    let currentFish = null;
    let lastCatch = null;
    let toast = { text: '', color: '#0f766e', timer: 0 };

    // Tension reel state (normalized 0 = bottom, 1 = top)
    const reel = {
      barY: 0.35, barV: 0, barH: 0.25,
      fishY: 0.4, fishTarget: 0.5, fishV: 0, aiTimer: 0,
      progress: 0.3, perfectTime: 0, totalTime: 0,
    };

    // Ambient lake elements
    let ripples = [];
    let splashes = [];
    let shadows = [];
    let fogBands = Array.from({ length: 5 }, (_, i) => ({
      x: Math.random() * 900, y: 0.22 + i * 0.08, speed: 7 + i * 3.5, w: 220 + i * 70, alpha: 0.14 + (i % 2) * 0.06,
    }));

    const waterLineY = () => H * 0.44;
    const rodTip = () => ({ x: clamp(W * 0.19, 100, 180), y: waterLineY() - 54 });
    const dexBtnRect = () => ({ x: W - 134, y: 14, w: 118, h: 36 });

    const showToast = (text, color = '#0f766e', dur = 1.6) => {
      toast = { text, color, timer: dur };
    };

    const spawnRipple = (x, y, maxR = 46, color = 'rgba(241,245,249,0.55)') => {
      ripples.push({ x, y, r: 4, maxR, life: 1, color });
    };

    const spawnSplash = (x, y, count = 12, color = '#e2e8f0') => {
      for (let i = 0; i < count; i++) {
        const a = -Math.PI * (0.15 + Math.random() * 0.7);
        const sp = 60 + Math.random() * 140;
        splashes.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 2 + Math.random() * 3, color, life: 0.45 + Math.random() * 0.35, maxLife: 0.8,
        });
      }
    };

    const pickFishForZone = (zone) => {
      const weights = FISH_DEX.map((f) => {
        const zDist = Math.abs(f.zone - zone);
        let w = zDist === 0 ? 1.0 : (zDist === 1 ? 0.28 : 0.04);
        if (f.rarity === 'uncommon') w *= 0.62;
        if (f.rarity === 'rare') w *= 0.32;
        if (f.rarity === 'legend') w *= (zone === 2 ? 0.18 : 0.02);
        // Gentle discovery boost for undiscovered species so completing all 15 feels great
        if (!caughtMap[f.id]) w *= 1.45;
        return w;
      });
      const sum = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * sum;
      for (let i = 0; i < FISH_DEX.length; i++) {
        r -= weights[i];
        if (r <= 0) return FISH_DEX[i];
      }
      return FISH_DEX[0];
    };

    const updateHud = () => {
      const dexCount = Object.keys(caughtMap).length;
      const statusText = {
        idle: '按住/点击抛竿',
        charging: `蓄力中 · ${ZONE_NAMES[chargeVal < 0.34 ? 0 : chargeVal < 0.7 ? 1 : 2]}`,
        casting: '抛竿入水...',
        waiting: `${ZONE_NAMES[castZone]} · 静候鱼讯...`,
        bite: '⚡ 鱼咬钩了！快点起竿!',
        reeling: '按住空格/鼠标稳住控槽!',
        caught: '起竿收获!',
      }[state];
      ctx.setHudInfo(`图鉴 ${dexCount}/15 · ${statusText} · 渔获 ${totalCaught}尾`);
    };

    const beginCast = (power) => {
      castZone = power < 0.34 ? 0 : (power < 0.7 ? 1 : 2);
      const tip = rodTip();
      bobber.startX = tip.x;
      bobber.startY = tip.y;
      bobber.targetX = lerp(W * 0.32, W * 0.80, clamp(power, 0.08, 0.96));
      bobber.targetY = lerp(H * 0.76, waterLineY() + 34, clamp(power, 0.08, 0.96));
      bobber.t = 0;
      bobber.dip = 0;
      state = 'casting';
      ctx.audio.sfx('slash', 'ink');
      updateHud();
    };

    const startReeling = () => {
      currentFish = pickFishForZone(castZone);
      state = 'reeling';
      reel.barH = clamp(0.28 - currentFish.diff * 0.09, 0.18, 0.27);
      reel.barY = 0.32;
      reel.barV = 0;
      reel.fishY = 0.42;
      reel.fishTarget = 0.5;
      reel.fishV = 0;
      reel.aiTimer = 0.35;
      reel.progress = 0.30;
      reel.perfectTime = 0;
      reel.totalTime = 0;
      spawnSplash(bobber.x, bobber.y, 16, '#fef3c7');
      spawnRipple(bobber.x, bobber.y, 64, 'rgba(245,158,11,0.75)');
      ctx.audio.sfx('jump', 'ink');
      updateHud();
    };

    const completeCatch = () => {
      const f = currentFish;
      const weight = Number(lerp(f.minW, f.maxW, Math.pow(Math.random(), 0.75)).toFixed(2));
      const perfect = reel.totalTime > 0 && (reel.perfectTime / reel.totalTime) >= 0.84;
      const isNew = !caughtMap[f.id];

      if (!caughtMap[f.id]) caughtMap[f.id] = { count: 0, bestWeight: 0 };
      caughtMap[f.id].count++;
      caughtMap[f.id].bestWeight = Math.max(caughtMap[f.id].bestWeight, weight);

      const basePts = Math.round(f.pts * (0.85 + (weight / f.maxW) * 0.45));
      const perfectBonus = perfect ? Math.round(basePts * 0.35) : 0;
      const newBonus = isNew ? Math.round(250 * RARITY[f.rarity].mult) : 0;
      const gained = basePts + perfectBonus + newBonus;

      score += gained;
      totalCaught++;
      lastCatch = { fish: f, weight, perfect, isNew, gained };
      state = 'caught';
      holding = false;

      ctx.reportScore(score);
      ctx.audio.sfx(f.rarity === 'legend' || isNew ? 'win' : 'score', 'guzheng');
      spawnSplash(bobber.x, bobber.y, 22, '#f59e0b');

      if (Object.keys(caughtMap).length === FISH_DEX.length && !wonReported) {
        wonReported = true;
        ctx.reportState('won');
      }
      updateHud();
    };

    const pressDown = () => {
      if (showDex) return;
      holding = true;
      holdStart = time;
      if (state === 'idle') {
        state = 'charging';
        chargeVal = 0.2;
        chargeDir = 1;
        updateHud();
      } else if (state === 'waiting') {
        state = 'idle';
        holding = false;
        showToast('起竿太早，鱼儿受惊了', '#64748b', 1.3);
        ctx.audio.sfx('click', 'ink');
        updateHud();
      } else if (state === 'bite') {
        startReeling();
      } else if (state === 'caught') {
        state = 'idle';
        holding = false;
        updateHud();
      }
    };

    const pressUp = () => {
      const heldFor = time - holdStart;
      holding = false;
      if (state === 'charging') {
        // Quick click casts smoothly into a pleasant mid/deep band
        const power = heldFor < 0.16 ? 0.38 + Math.random() * 0.48 : chargeVal;
        beginCast(power);
      }
    };

    // Input listeners
    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const db = dexBtnRect();
      if (px >= db.x && px <= db.x + db.w && py >= db.y && py <= db.y + db.h) {
        showDex = !showDex;
        ctx.audio.sfx('click', 'paper');
        return;
      }
      if (showDex) {
        showDex = false;
        ctx.audio.sfx('click', 'paper');
        return;
      }
      pressDown();
    };
    const onPointerUp = () => pressUp();

    view.canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.key === 'Tab') e.preventDefault();
      if (e.key === 'c' || e.key === 'C' || e.key === 'Tab') {
        showDex = !showDex;
        ctx.audio.sfx('click', 'paper');
        return;
      }
      if (e.key === 'Escape' && showDex) { showDex = false; return; }
      if (e.code === 'Space' && !e.repeat) pressDown();
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.code === 'Space') pressUp();
    }, 'keyup');

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w; H = s.h;
    });

    // --- Procedural Watercolor Fish Renderer ---
    const drawFishArt = (fish, cx, cy, scale = 1, silhouette = false) => {
      c.save();
      c.translate(cx, cy);
      c.scale(scale, scale);
      const bodyCol = silhouette ? 'rgba(51, 65, 85, 0.22)' : fish.col;
      const finCol = silhouette ? 'rgba(51, 65, 85, 0.18)' : fish.fin;
      const accCol = silhouette ? 'rgba(51, 65, 85, 0.14)' : fish.acc;

      // Tail fin
      c.fillStyle = finCol;
      c.beginPath();
      c.moveTo(-26, 0);
      c.quadraticCurveTo(-40, -14, -44, -17);
      c.quadraticCurveTo(-36, 0, -44, 17);
      c.quadraticCurveTo(-40, 14, -26, 0);
      c.fill();

      // Dorsal & ventral fins
      c.beginPath();
      c.moveTo(-12, -11);
      c.quadraticCurveTo(0, -24, 12, -10);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(-10, 11);
      c.quadraticCurveTo(-2, 20, 8, 10);
      c.closePath();
      c.fill();

      // Main fish body
      c.fillStyle = bodyCol;
      c.beginPath();
      c.ellipse(0, 0, 29, 13, 0, 0, Math.PI * 2);
      c.fill();

      if (!silhouette) {
        // Belly watercolor wash
        c.fillStyle = accCol;
        c.globalAlpha = 0.65;
        c.beginPath();
        c.ellipse(2, 5, 21, 6, 0, 0, Math.PI);
        c.fill();
        c.globalAlpha = 1;

        // Ink stripes / scales
        c.strokeStyle = 'rgba(15, 23, 42, 0.28)';
        c.lineWidth = 1.4;
        for (let sx = -12; sx <= 8; sx += 7) {
          c.beginPath();
          c.arc(sx, -1, 6, -0.7, 0.7);
          c.stroke();
        }
        // Eye
        c.fillStyle = '#fffbeb';
        c.beginPath();
        c.arc(18, -3, 3.3, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#0f172a';
        c.beginPath();
        c.arc(19, -3, 1.8, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    };

    // --- Misty Ink-Wash Scene Renderer ---
    const drawLandscape = () => {
      const wl = waterLineY();
      // Dawn mist sky
      const sky = c.createLinearGradient(0, 0, 0, wl);
      sky.addColorStop(0, '#cbd5e1');
      sky.addColorStop(0.55, '#e2e8f0');
      sky.addColorStop(1, '#f8fafc');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, wl);

      // Soft amber sunrise glow
      const sunX = W * 0.68, sunY = wl - 48;
      const sunHalo = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 155);
      sunHalo.addColorStop(0, 'rgba(245, 158, 11, 0.55)');
      sunHalo.addColorStop(0.45, 'rgba(251, 191, 36, 0.18)');
      sunHalo.addColorStop(1, 'rgba(245, 158, 11, 0)');
      c.fillStyle = sunHalo;
      c.fillRect(0, 0, W, wl);
      c.fillStyle = 'rgba(254, 243, 199, 0.85)';
      c.beginPath();
      c.arc(sunX, sunY, 24, 0, Math.PI * 2);
      c.fill();

      // Layered ink-wash mountains
      const drawRidge = (baseY, amp, freq, phase, color) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, wl);
        for (let x = 0; x <= W; x += 28) {
          const y = baseY - Math.abs(Math.sin(x * freq + phase)) * amp - Math.cos(x * freq * 2.1) * (amp * 0.28);
          c.lineTo(x, y);
        }
        c.lineTo(W, wl);
        c.closePath();
        c.fill();
      };
      drawRidge(wl - 18, 68, 0.0055, 0.8, 'rgba(71, 85, 105, 0.22)');
      drawRidge(wl - 6, 48, 0.0085, 2.4, 'rgba(15, 118, 110, 0.24)');
      drawRidge(wl + 2, 24, 0.012, 4.1, 'rgba(19, 78, 74, 0.34)');

      // Drifting mist ribbons
      for (const f of fogBands) {
        const fy = H * f.y;
        const g = c.createRadialGradient(f.x, fy, 10, f.x, fy, f.w * 0.5);
        g.addColorStop(0, `rgba(248, 250, 252, ${f.alpha})`);
        g.addColorStop(1, 'rgba(248, 250, 252, 0)');
        c.fillStyle = g;
        c.fillRect(f.x - f.w * 0.5, fy - 35, f.w, 70);
      }

      // Jade-teal mountain lake
      const lake = c.createLinearGradient(0, wl, 0, H);
      lake.addColorStop(0, '#0f766e');
      lake.addColorStop(0.45, '#115e59');
      lake.addColorStop(1, '#0b3a38');
      c.fillStyle = lake;
      c.fillRect(0, wl, W, H - wl);

      // Subtle depth zone bands & sunrise shimmer
      c.fillStyle = 'rgba(245, 158, 11, 0.14)';
      for (let i = 0; i < 14; i++) {
        const y = wl + 14 + i * ((H - wl - 24) / 14);
        const sw = (42 + (14 - i) * 6) + Math.sin(time * 2 + i) * 14;
        c.fillRect(sunX - sw * 0.5, y, sw, 2.5);
      }

      // Subtle underwater fish shadows
      for (const sh of shadows) {
        c.save();
        c.translate(sh.x, sh.y);
        c.scale(sh.vx >= 0 ? 1 : -1, 1);
        c.fillStyle = 'rgba(4, 24, 24, 0.28)';
        c.beginPath();
        c.ellipse(0, 0, sh.len, sh.len * 0.34, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Lotus pads near shallow left bank
      for (const [lx, ly, lr] of [[W * 0.29, H * 0.78, 18], [W * 0.35, H * 0.84, 14], [W * 0.25, H * 0.88, 20]]) {
        c.fillStyle = 'rgba(20, 83, 45, 0.55)';
        c.beginPath();
        c.arc(lx, ly, lr, 0.25, Math.PI * 1.92);
        c.lineTo(lx, ly);
        c.closePath();
        c.fill();
      }

      // Water ripples
      for (const r of ripples) {
        c.strokeStyle = r.color;
        c.globalAlpha = clamp(r.life, 0, 1);
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(r.x, r.y, r.r, r.r * 0.38, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.globalAlpha = 1;

      // Wooden lakeside pier & swaying ink reeds (foreground left)
      c.fillStyle = '#3b281c';
      c.fillRect(0, wl + 36, W * 0.16, 16);
      c.fillStyle = '#5c3f2c';
      c.fillRect(0, wl + 36, W * 0.16, 6);
      for (let px = 18; px < W * 0.15; px += 34) {
        c.fillStyle = '#291c14';
        c.fillRect(px, wl + 50, 8, H - wl);
      }

      // Ink reeds swaying
      c.strokeStyle = 'rgba(15, 36, 32, 0.68)';
      c.lineWidth = 2.4;
      for (let i = 0; i < 7; i++) {
        const rx = 14 + i * 16;
        const sway = Math.sin(time * 1.4 + i) * 8;
        c.beginPath();
        c.moveTo(rx, H);
        c.quadraticCurveTo(rx + sway * 0.6, H - 65, rx + sway, H - 105 - (i % 3) * 20);
        c.stroke();
      }
    };

    const drawRodAndLine = () => {
      const wl = waterLineY();
      const baseX = W * 0.08, baseY = wl + 34;
      const tip = rodTip();
      const bend = state === 'reeling' ? 18 + Math.sin(time * 16) * 5 : (state === 'bite' ? 12 : 0);
      const tx = tip.x + bend * 0.4;
      const ty = tip.y + bend;

      // Bamboo fishing rod
      c.save();
      c.strokeStyle = '#78350f';
      c.lineWidth = 4.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(baseX, baseY);
      c.quadraticCurveTo(lerp(baseX, tx, 0.55), lerp(baseY, ty, 0.55) - 14, tx, ty);
      c.stroke();

      // Line & Bobber
      if (state === 'casting' || state === 'waiting' || state === 'bite' || state === 'reeling') {
        const bx = bobber.x;
        const by = bobber.y + bobber.dip;
        c.strokeStyle = 'rgba(241, 245, 249, 0.72)';
        c.lineWidth = 1.25;
        c.beginPath();
        c.moveTo(tx, ty);
        const sag = state === 'reeling' ? 4 : 26;
        c.quadraticCurveTo((tx + bx) * 0.5, (ty + by) * 0.5 + sag, bx, by);
        c.stroke();

        // Traditional red & amber bobber
        c.fillStyle = '#dc2626';
        c.beginPath();
        c.arc(bx, by - 4, 5.5, Math.PI, 0);
        c.fill();
        c.fillStyle = '#fef3c7';
        c.beginPath();
        c.arc(bx, by - 4, 5.5, 0, Math.PI);
        c.fill();
        c.fillStyle = '#f59e0b';
        c.fillRect(bx - 1, by - 13, 2, 7);

        // Bite exclamation alert
        if (state === 'bite') {
          const pulse = 1 + Math.sin(time * 22) * 0.14;
          c.save();
          c.translate(bx, by - 36);
          c.scale(pulse, pulse);
          c.fillStyle = '#f59e0b';
          c.strokeStyle = '#78350f';
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(0, 0, 18, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.fillStyle = '#fffbeb';
          c.font = 'bold 22px Georgia, serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('!', 0, 1);
          c.restore();
        }
      }
      c.restore();
    };

    const drawChargeMeter = () => {
      if (state !== 'charging') return;
      const tip = rodTip();
      const mx = tip.x + 24, my = tip.y - 10, mw = 148, mh = 18;
      c.save();
      c.fillStyle = 'rgba(248, 250, 252, 0.9)';
      c.strokeStyle = '#0f766e';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(mx, my, mw, mh, 9);
      c.fill();
      c.stroke();
      const grad = c.createLinearGradient(mx, 0, mx + mw, 0);
      grad.addColorStop(0, '#5eead4');
      grad.addColorStop(0.55, '#0f766e');
      grad.addColorStop(1, '#f59e0b');
      c.fillStyle = grad;
      c.beginPath();
      c.roundRect(mx + 2, my + 2, (mw - 4) * chargeVal, mh - 4, 7);
      c.fill();
      c.fillStyle = '#0f172a';
      c.font = 'bold 12px "Noto Serif SC", sans-serif';
      c.fillText(ZONE_NAMES[chargeVal < 0.34 ? 0 : chargeVal < 0.7 ? 1 : 2], mx, my - 6);
      c.restore();
    };

    const drawReelGauge = () => {
      if (state !== 'reeling') return;
      const gx = W - 84, gy = H * 0.22, gw = 34, gh = clamp(H * 0.54, 180, 300);
      c.save();

      // Rice-paper frame
      c.fillStyle = 'rgba(248, 250, 252, 0.92)';
      c.strokeStyle = '#0f766e';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(gx - 12, gy - 12, gw + 42, gh + 24, 14);
      c.fill();
      c.stroke();

      // Water channel
      const ch = c.createLinearGradient(0, gy, 0, gy + gh);
      ch.addColorStop(0, '#bae6fd');
      ch.addColorStop(1, '#0f766e');
      c.fillStyle = ch;
      c.beginPath();
      c.roundRect(gx, gy, gw, gh, 8);
      c.fill();

      // Capture control bar (控槽)
      const barTop = gy + (1 - reel.barY - reel.barH) * gh;
      const barPxH = reel.barH * gh;
      const inBar = reel.fishY >= reel.barY - 0.025 && reel.fishY <= reel.barY + reel.barH + 0.025;
      c.fillStyle = inBar ? 'rgba(245, 158, 11, 0.86)' : 'rgba(203, 213, 225, 0.72)';
      c.strokeStyle = inBar ? '#fffbeb' : '#475569';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(gx + 2, barTop, gw - 4, barPxH, 6);
      c.fill();
      c.stroke();

      // Fish icon marker
      const fishPy = gy + (1 - reel.fishY) * gh;
      drawFishArt(currentFish, gx + gw * 0.5, fishPy, 0.34, false);

      // Progress bar (right side)
      const px = gx + gw + 10;
      c.fillStyle = '#e2e8f0';
      c.beginPath();
      c.roundRect(px, gy, 12, gh, 6);
      c.fill();
      const pH = gh * clamp(reel.progress, 0, 1);
      c.fillStyle = reel.progress > 0.65 ? '#f59e0b' : '#0f766e';
      c.beginPath();
      c.roundRect(px, gy + gh - pH, 12, pH, 6);
      c.fill();

      // Instruction hint
      c.fillStyle = 'rgba(15, 23, 42, 0.78)';
      c.beginPath();
      c.roundRect(W * 0.5 - 122, H - 36, 244, 24, 12);
      c.fill();
      c.fillStyle = '#fef3c7';
      c.font = 'bold 12px sans-serif';
      c.textAlign = 'center';
      c.fillText('按住 空格 / 鼠标 抬升控槽追鱼!', W * 0.5, H - 20);
      c.restore();
    };

    const drawHudAndCards = () => {
      c.save();
      // Top-left poetic title & score
      c.fillStyle = '#0f172a';
      c.font = 'bold 18px Georgia, "Noto Serif SC", serif';
      c.textAlign = 'left';
      c.fillText('晨雾湖畔垂钓', 18, 30);
      c.fillStyle = '#0f766e';
      c.font = 'bold 14px sans-serif';
      c.fillText(`积分 ${score}  ·  渔获 ${totalCaught} 尾`, 18, 52);

      // Top-right Compendium red seal button
      const db = dexBtnRect();
      const dexCount = Object.keys(caughtMap).length;
      c.fillStyle = '#991b1b';
      c.strokeStyle = '#fef3c7';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(db.x, db.y, db.w, db.h, 8);
      c.fill();
      c.stroke();
      c.fillStyle = '#fffbeb';
      c.font = 'bold 13px "Noto Serif SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`📖 图鉴 ${dexCount}/15`, db.x + db.w * 0.5, db.y + db.h * 0.5);

      // Idle hint
      if (state === 'idle' && !showDex) {
        c.fillStyle = 'rgba(15, 23, 42, 0.65)';
        c.beginPath();
        c.roundRect(W * 0.5 - 148, H - 36, 296, 24, 12);
        c.fill();
        c.fillStyle = '#f8fafc';
        c.font = 'bold 12px sans-serif';
        c.fillText('点击或按住空格抛竿 · 远近水域藏有15种鱼', W * 0.5, H - 24);
      }

      // Toast notice
      if (toast.timer > 0) {
        c.globalAlpha = clamp(toast.timer / 0.4, 0, 1);
        c.fillStyle = 'rgba(248, 250, 252, 0.92)';
        c.strokeStyle = toast.color;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(W * 0.5 - 120, 62, 240, 32, 16);
        c.fill();
        c.stroke();
        c.fillStyle = toast.color;
        c.font = 'bold 14px "Noto Serif SC", sans-serif';
        c.fillText(toast.text, W * 0.5, 78);
        c.globalAlpha = 1;
      }

      // Catch showcase card
      if (state === 'caught' && lastCatch && !showDex) {
        const { fish, weight, perfect, isNew, gained } = lastCatch;
        const rar = RARITY[fish.rarity];
        c.fillStyle = 'rgba(15, 23, 42, 0.45)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(360, W - 36), ch = 266;
        const cx = (W - cw) * 0.5, cy = (H - ch) * 0.5;
        c.fillStyle = '#f8f5ec';
        c.strokeStyle = rar.color;
        c.lineWidth = 3.5;
        c.beginPath();
        c.roundRect(cx, cy, cw, ch, 14);
        c.fill();
        c.stroke();

        // Rarity pill & New stamp
        c.fillStyle = rar.bg;
        c.beginPath();
        c.roundRect(cx + 18, cy + 16, 56, 22, 6);
        c.fill();
        c.fillStyle = rar.color;
        c.font = 'bold 12px sans-serif';
        c.fillText(rar.label, cx + 46, cy + 27);

        if (isNew) {
          c.fillStyle = '#b91c1c';
          c.beginPath();
          c.roundRect(cx + cw - 92, cy + 14, 74, 24, 5);
          c.fill();
          c.fillStyle = '#fffbeb';
          c.font = 'bold 12px "Noto Serif SC", sans-serif';
          c.fillText('新图鉴!', cx + cw - 55, cy + 26);
        }

        drawFishArt(fish, W * 0.5, cy + 86, 1.55, false);

        c.fillStyle = '#0f172a';
        c.font = 'bold 22px Georgia, "Noto Serif SC", serif';
        c.fillText(fish.name, W * 0.5, cy + 142);
        c.fillStyle = '#475569';
        c.font = 'italic 13px Georgia, "Noto Serif SC", serif';
        c.fillText(`「${fish.poem}」`, W * 0.5, cy + 166);
        c.fillStyle = '#0f766e';
        c.font = 'bold 15px sans-serif';
        c.fillText(`重量 ${weight} 斤  ·  +${gained} 分${perfect ? '  ★完美起竿' : ''}`, W * 0.5, cy + 198);
        c.fillStyle = '#d97706';
        c.font = 'bold 14px sans-serif';
        c.fillText('[ 点击 / 空格 继续垂钓 ]', W * 0.5, cy + 236);
      }

      // 15-Species Illustrated Compendium Drawer
      if (showDex) {
        c.fillStyle = 'rgba(15, 23, 42, 0.72)';
        c.fillRect(0, 0, W, H);
        const pw = Math.min(760, W - 28), ph = Math.min(430, H - 36);
        const px = (W - pw) * 0.5, py = (H - ph) * 0.5;
        c.fillStyle = '#f5f1e6';
        c.strokeStyle = '#0f766e';
        c.lineWidth = 3.5;
        c.beginPath();
        c.roundRect(px, py, pw, ph, 14);
        c.fill();
        c.stroke();

        c.fillStyle = '#0f172a';
        c.font = 'bold 20px Georgia, "Noto Serif SC", serif';
        c.fillText(`晨雾湖畔鱼类图鉴 (${Object.keys(caughtMap).length} / 15)`, W * 0.5, py + 28);
        c.fillStyle = '#64748b';
        c.font = '12px sans-serif';
        c.fillText('点击任意处或按 C / Esc 关闭图鉴', W * 0.5, py + ph - 14);

        const cols = 5, rows = 3;
        const padX = 16, topY = py + 48, availW = pw - padX * 2, availH = ph - 76;
        const cw = (availW - (cols - 1) * 8) / cols;
        const ch = (availH - (rows - 1) * 8) / rows;

        FISH_DEX.forEach((f, idx) => {
          const col = idx % cols, row = Math.floor(idx / cols);
          const x = px + padX + col * (cw + 8);
          const y = topY + row * (ch + 8);
          const rec = caughtMap[f.id];
          const rar = RARITY[f.rarity];

          c.fillStyle = rec ? '#ffffff' : 'rgba(203, 213, 225, 0.45)';
          c.strokeStyle = rec ? rar.color : '#cbd5e1';
          c.lineWidth = rec ? 2 : 1;
          c.beginPath();
          c.roundRect(x, y, cw, ch, 8);
          c.fill();
          c.stroke();

          drawFishArt(f, x + cw * 0.5, y + ch * 0.38, Math.min(0.85, cw / 115), !rec);
          c.fillStyle = rec ? '#0f172a' : '#64748b';
          c.font = 'bold 12px "Noto Serif SC", sans-serif';
          c.fillText(rec ? f.name : `??? (${ZONE_NAMES[f.zone].slice(0, 2)})`, x + cw * 0.5, y + ch * 0.72);
          c.fillStyle = rec ? rar.color : '#94a3b8';
          c.font = '10px sans-serif';
          c.fillText(rec ? `${rar.label} · 最重 ${rec.bestWeight}斤` : rar.label, x + cw * 0.5, y + ch * 0.89);
        });
      }
      c.restore();
    };

    const update = (dt) => {
      time += dt;
      if (toast.timer > 0) toast.timer = Math.max(0, toast.timer - dt);

      // Drift fog
      for (const f of fogBands) {
        f.x += f.speed * dt;
        if (f.x - f.w * 0.5 > W) f.x = -f.w * 0.5;
      }

      // Ambient underwater fish shadows
      if (shadows.length < 5 && Math.random() < dt * 0.9) {
        const fromLeft = Math.random() < 0.5;
        shadows.push({
          x: fromLeft ? -30 : W + 30,
          y: lerp(waterLineY() + 26, H - 30, Math.random()),
          vx: (fromLeft ? 1 : -1) * (18 + Math.random() * 28),
          len: 12 + Math.random() * 14,
        });
      }
      for (let i = shadows.length - 1; i >= 0; i--) {
        shadows[i].x += shadows[i].vx * dt;
        if (shadows[i].x < -60 || shadows[i].x > W + 60) shadows.splice(i, 1);
      }

      // Ripples & splashes
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.r += 34 * dt;
        r.life = 1 - r.r / r.maxR;
        if (r.life <= 0) ripples.splice(i, 1);
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 320 * dt; s.life -= dt;
        if (s.life <= 0) splashes.splice(i, 1);
      }

      if (showDex) return;

      if (state === 'charging') {
        chargeVal += chargeDir * dt * 1.15;
        if (chargeVal >= 1) { chargeVal = 1; chargeDir = -1; }
        if (chargeVal <= 0.08) { chargeVal = 0.08; chargeDir = 1; }
      } else if (state === 'casting') {
        bobber.t += dt * 2.2;
        const u = clamp(bobber.t, 0, 1);
        bobber.x = lerp(bobber.startX, bobber.targetX, u);
        bobber.y = lerp(bobber.startY, bobber.targetY, u) - Math.sin(u * Math.PI) * 95;
        if (u >= 1) {
          state = 'waiting';
          waitTimer = 1.0 + Math.random() * 1.6;
          nibblesLeft = 1 + Math.floor(Math.random() * 2);
          spawnRipple(bobber.x, bobber.y, 48);
          spawnSplash(bobber.x, bobber.y, 8);
          ctx.audio.sfx('click', 'ink');
          updateHud();
        }
      } else if (state === 'waiting') {
        bobber.dip = Math.sin(time * 3.2) * 2.5;
        waitTimer -= dt;
        if (waitTimer <= 0) {
          if (nibblesLeft > 0) {
            nibblesLeft--;
            bobber.dip = 8;
            spawnRipple(bobber.x, bobber.y, 32, 'rgba(245,158,11,0.5)');
            ctx.audio.sfx('click', 'ink');
            waitTimer = 0.7 + Math.random() * 1.1;
          } else {
            state = 'bite';
            biteTimer = 1.35;
            bobber.dip = 15;
            spawnRipple(bobber.x, bobber.y, 60, 'rgba(245,158,11,0.85)');
            spawnSplash(bobber.x, bobber.y, 14, '#fef3c7');
            ctx.audio.sfx('bell', 'ink');
            updateHud();
          }
        }
      } else if (state === 'bite') {
        bobber.dip = 12 + Math.sin(time * 28) * 4;
        biteTimer -= dt;
        if (biteTimer <= 0) {
          state = 'idle';
          showToast('鱼儿松口游走了...', '#64748b', 1.4);
          ctx.audio.sfx('error', 'ink');
          updateHud();
        }
      } else if (state === 'reeling') {
        // Player control bar physics
        const accel = holding ? 2.45 : -2.05;
        reel.barV = clamp(reel.barV + accel * dt, -1.35, 1.35);
        reel.barY += reel.barV * dt;
        if (reel.barY < 0) { reel.barY = 0; reel.barV = -reel.barV * 0.28; }
        if (reel.barY > 1 - reel.barH) { reel.barY = 1 - reel.barH; reel.barV = 0; }

        // Species-specific Fish AI
        reel.aiTimer -= dt;
        const d = currentFish.diff;
        if (reel.aiTimer <= 0) {
          const ai = currentFish.ai;
          if (ai === 'steady') {
            reel.fishTarget = clamp(reel.fishY + (Math.random() - 0.5) * 0.36, 0.08, 0.92);
            reel.aiTimer = 0.75 + Math.random() * 0.65;
          } else if (ai === 'sinker') {
            reel.fishTarget = Math.random() < 0.62 ? 0.06 + Math.random() * 0.25 : 0.45 + Math.random() * 0.35;
            reel.aiTimer = 0.65 + Math.random() * 0.6;
          } else if (ai === 'jumper') {
            reel.fishTarget = Math.random() < 0.55 ? 0.65 + Math.random() * 0.3 : 0.12 + Math.random() * 0.35;
            reel.aiTimer = 0.5 + Math.random() * 0.5;
          } else if (ai === 'dart') {
            reel.fishTarget = 0.08 + Math.random() * 0.84;
            reel.aiTimer = 0.42 + Math.random() * 0.52;
          } else if (ai === 'erratic' || ai === 'boss') {
            reel.fishTarget = 0.06 + Math.random() * 0.88;
            reel.aiTimer = 0.32 + Math.random() * 0.42;
          }
        }
        const maxSpeed = 0.42 + d * 0.88;
        const desiredV = clamp((reel.fishTarget - reel.fishY) * (2.6 + d * 2.5), -maxSpeed, maxSpeed);
        reel.fishV = lerp(reel.fishV, desiredV, clamp(dt * (4.2 + d * 3), 0, 1));
        reel.fishY = clamp(reel.fishY + reel.fishV * dt, 0.04, 0.96);

        // Progress calculation
        const inBar = reel.fishY >= reel.barY - 0.025 && reel.fishY <= reel.barY + reel.barH + 0.025;
        reel.totalTime += dt;
        if (inBar) {
          reel.perfectTime += dt;
          reel.progress += 0.25 * dt;
          if (Math.random() < dt * 4) spawnRipple(bobber.x, bobber.y, 38, 'rgba(245,158,11,0.55)');
        } else {
          reel.progress -= (0.14 + d * 0.07) * dt;
        }
        bobber.x = clamp(bobber.x + Math.sin(time * 14) * 18 * dt, W * 0.24, W * 0.86);
        bobber.dip = 8 + Math.sin(time * 22) * 4;

        if (reel.progress >= 1) {
          completeCatch();
        } else if (reel.progress <= 0) {
          state = 'idle';
          holding = false;
          showToast(`${currentFish.name} 挣脱跑掉了...`, '#b91c1c', 1.6);
          ctx.audio.sfx('lose', 'ink');
          updateHud();
        }
      }
    };

    const render = () => {
      drawLandscape();
      drawRodAndLine();

      for (const s of splashes) {
        c.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        c.fillStyle = s.color;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      drawChargeMeter();
      drawReelGauge();
      drawHudAndCards();
    };

    const restart = () => {
      state = 'idle';
      showDex = false;
      holding = false;
      score = 0;
      totalCaught = 0;
      wonReported = false;
      caughtMap = {};
      ripples = [];
      splashes = [];
      lastCatch = null;
      toast.timer = 0;
      ctx.reportScore(0);
      ctx.reportState('playing');
      updateHud();
    };

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    restart();
    return {
      destroy() {},
      restart,
    };
  },
};
