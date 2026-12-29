// g096: 西部黄金矿工 (Gold Rush Claw) - 西部淘金羊皮海报风格
export default {
  id: 'g096',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    let view = createHiDPICanvas(container);
    let W = view.w, H = view.h;
    const c = view.ctx;

    const LEVEL_GOALS = [650, 1450, 2450, 3650, 5100];
    const SHOP_ITEMS = [
      { id: 'strength', name: '大力药水', desc: '下关拉钩速度 +65%', baseCost: 220, icon: '🧪' },
      { id: 'dynamite', name: '红管炸药', desc: '抓到重石按↑/E秒炸', baseCost: 180, icon: '🧨' },
      { id: 'polish', name: '钻石抛光', desc: '下关钻石价值 ×1.6', baseCost: 260, icon: '💎' },
      { id: 'clover', name: '幸运怀表', desc: '下关+12秒且盲袋更肥', baseCost: 240, icon: '🍀' },
    ];

    let state = 'playing'; // playing | shop | gameover | victory
    let level = 1;
    let money = 0;
    let goal = LEVEL_GOALS[0];
    let timeLeft = 60;
    let dynamite = 1;
    let buffs = { strength: false, polish: false, clover: false };
    let shopStock = [];
    let shopHover = -1;
    let items = [];
    let particles = [];
    let popups = [];
    let shake = 0;
    let totalTime = 0;
    let wonReported = false;

    const hook = {
      angle: 0,
      dir: 1,
      len: 34,
      minLen: 34,
      mode: 'swing', // swing | extend | retract
      caught: null,
      clawOpen: 0.42,
      crankPhase: 0,
    };

    const layout = () => {
      const surfaceY = clamp(H * 0.21, 96, 138);
      return {
        surfaceY,
        originX: W * 0.5,
        originY: surfaceY - 8,
        maxLen: Math.hypot(W * 0.52, H - surfaceY),
      };
    };

    const addPopup = (x, y, text, color = '#fef3c7', size = 20) => {
      popups.push({ x, y, text, color, size, life: 1.25, maxLife: 1.25 });
    };

    const spawnBurst = (x, y, color, count = 14, speed = 150) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
          r: 2 + Math.random() * 4, color, life: 0.5 + Math.random() * 0.45, maxLife: 0.95,
        });
      }
    };

    const generateLevel = (lvl) => {
      const { surfaceY } = layout();
      const padX = Math.max(46, W * 0.08);
      const minY = surfaceY + 56;
      const maxY = H - 38;
      items = [];

      const specs = [
        { type: 'goldL', count: 2 + Math.min(2, Math.floor(lvl / 2)), r: 30, val: 500, wt: 4.4 },
        { type: 'goldM', count: 3 + Math.min(2, lvl), r: 21, val: 250, wt: 2.5 },
        { type: 'goldS', count: 3, r: 13, val: 100, wt: 1.15 },
        { type: 'diamond', count: 1 + Math.min(3, lvl), r: 11, val: 650, wt: 0.9 },
        { type: 'bag', count: 2 + (lvl >= 3 ? 1 : 0), r: 17, val: 0, wt: 1.6 },
        { type: 'rockL', count: 2 + Math.min(3, Math.floor(lvl * 0.7)), r: 26, val: 35, wt: 5.2 },
        { type: 'rockS', count: 3, r: 17, val: 20, wt: 3.1 },
        { type: 'tnt', count: Math.min(3, Math.floor((lvl + 1) / 2)), r: 19, val: 0, wt: 1.0 },
      ];

      let idSeq = 1;
      for (const sp of specs) {
        for (let i = 0; i < sp.count; i++) {
          let placed = false;
          for (let tries = 0; tries < 70; tries++) {
            const x = lerp(padX, W - padX, Math.random());
            const depthBias = sp.type === 'goldL' || sp.type === 'diamond' ? 0.28 + Math.random() * 0.72 : Math.random();
            const y = lerp(minY, maxY, depthBias);
            const tooClose = items.some((it) => dist(x, y, it.x, it.y) < it.r + sp.r + 18);
            if (!tooClose) {
              const pts = [];
              const sides = sp.type.startsWith('rock') ? 7 : 6;
              for (let k = 0; k < sides; k++) {
                const ang = (k / sides) * Math.PI * 2;
                pts.push({ a: ang, m: 0.78 + Math.random() * 0.3 });
              }
              items.push({
                id: idSeq++, type: sp.type, x, y, r: sp.r, val: sp.val, wt: sp.wt,
                rot: Math.random() * Math.PI * 2, pts, gleam: Math.random() * Math.PI * 2,
              });
              placed = true;
              break;
            }
          }
          if (!placed) break;
        }
      }

      // Add moving diamond mole cart from level 2+
      if (lvl >= 2) {
        const moleCount = Math.min(2, lvl - 1);
        for (let m = 0; m < moleCount; m++) {
          const y = lerp(minY + 30, maxY - 40, 0.3 + m * 0.35);
          items.push({
            id: idSeq++, type: 'mole', x: lerp(padX + 40, W - padX - 40, Math.random()), y,
            r: 16, val: 720, wt: 1.15, vx: (m % 2 === 0 ? 1 : -1) * (58 + lvl * 10),
            rot: 0, pts: [], gleam: 0,
          });
        }
      }
    };

    const startLevel = (lvl) => {
      level = lvl;
      goal = lvl <= LEVEL_GOALS.length
        ? LEVEL_GOALS[lvl - 1]
        : LEVEL_GOALS[LEVEL_GOALS.length - 1] + (lvl - LEVEL_GOALS.length) * 1650;
      timeLeft = buffs.clover ? 72 : 60;
      hook.angle = 0;
      hook.dir = 1;
      hook.len = hook.minLen;
      hook.mode = 'swing';
      hook.caught = null;
      state = 'playing';
      generateLevel(lvl);
      updateHud();
    };

    const openShop = () => {
      state = 'shop';
      buffs = { strength: false, polish: false, clover: false };
      shopStock = SHOP_ITEMS.map((item) => ({
        ...item,
        cost: Math.round((item.baseCost + (level - 1) * 45) * (0.88 + Math.random() * 0.25) / 10) * 10,
        bought: false,
      }));
      ctx.audio.sfx('win', 'paper');
      updateHud();
    };

    const updateHud = () => {
      if (state === 'shop') {
        ctx.setHudInfo(`第${level}关达标 · 西部补给站 · 资金 $${money}`);
      } else {
        ctx.setHudInfo(`第${level}关 · 目标 $${goal} · 剩余 ${Math.ceil(timeLeft)}s · 炸药×${dynamite}`);
      }
    };

    const triggerTNT = (tntItem) => {
      const blastR = 115;
      ctx.audio.sfx('explosion', 'default');
      shake = 0.45;
      spawnBurst(tntItem.x, tntItem.y, '#f97316', 28, 230);
      spawnBurst(tntItem.x, tntItem.y, '#fef08a', 16, 170);
      spawnBurst(tntItem.x, tntItem.y, '#292524', 14, 120);
      addPopup(tntItem.x, tntItem.y - 14, '💥 炸药引爆!', '#fb923c', 22);
      items = items.filter((it) => it.id !== tntItem.id && dist(it.x, it.y, tntItem.x, tntItem.y) > blastR);
      hook.caught = null;
      hook.mode = 'retract';
    };

    const useDynamite = () => {
      if (state !== 'playing' || hook.mode !== 'retract' || !hook.caught || dynamite <= 0) return;
      dynamite--;
      const { originX, originY } = layout();
      const hx = originX + Math.sin(hook.angle) * hook.len;
      const hy = originY + Math.cos(hook.angle) * hook.len;
      ctx.audio.sfx('explosion', 'default');
      shake = 0.28;
      spawnBurst(hx, hy, '#ef4444', 20, 190);
      spawnBurst(hx, hy, '#fde68a', 12, 130);
      addPopup(hx, hy - 10, '🧨 炸毁障碍!', '#fca5a5', 18);
      hook.caught = null;
      updateHud();
    };

    const releaseHook = () => {
      if (state === 'gameover') {
        restart();
        return;
      }
      if (state === 'victory') {
        openShop();
        return;
      }
      if (state !== 'playing') return;
      if (hook.mode === 'swing') {
        hook.mode = 'extend';
        ctx.audio.sfx('click', 'wood');
      }
    };

    const buyShopItem = (idx) => {
      if (state !== 'shop') return;
      const item = shopStock[idx];
      if (!item || item.bought) return;
      if (money < item.cost) {
        ctx.audio.sfx('error', 'paper');
        addPopup(W * 0.5, H * 0.26, '资金不足!', '#b91c1c', 18);
        return;
      }
      money -= item.cost;
      item.bought = true;
      if (item.id === 'dynamite') dynamite++;
      else buffs[item.id] = true;
      ctx.audio.sfx('coin', 'paper');
      ctx.reportScore(money);
      updateHud();
    };

    const scoreCaughtItem = (it) => {
      const { originX, originY } = layout();
      let gain = it.val;
      let label = '';
      let col = '#fde68a';

      if (it.type === 'diamond' || it.type === 'mole') {
        if (buffs.polish) gain = Math.round(gain * 1.6);
        label = `+$${gain} 璀璨!`;
        col = '#bae6fd';
        ctx.audio.sfx('bell', 'default');
      } else if (it.type === 'bag') {
        const r = Math.random();
        if (r < 0.22) {
          buffs.strength = true;
          label = '💪 大力加持!';
          col = '#86efac';
          ctx.audio.sfx('win', 'paper');
        } else if (r < 0.38) {
          dynamite++;
          label = '🧨 获得炸药 +1!';
          col = '#fca5a5';
          ctx.audio.sfx('score', 'paper');
        } else {
          const lo = buffs.clover ? 320 : 120;
          const hi = buffs.clover ? 760 : 540;
          gain = Math.round(lerp(lo, hi, Math.random()) / 10) * 10;
          label = `盲袋 +$${gain}!`;
          col = '#fde047';
          ctx.audio.sfx('coin', 'paper');
        }
      } else {
        label = `+$${gain}`;
        col = it.type.startsWith('gold') ? '#fcd34d' : '#d6d3d1';
        ctx.audio.sfx(it.type.startsWith('gold') ? 'coin' : 'click', 'wood');
      }

      if (gain > 0) {
        money += gain;
        ctx.reportScore(money);
      }
      addPopup(originX, originY - 26, label, col, 21);
      spawnBurst(originX, originY + 8, col, 12, 110);
      updateHud();
    };

    const getShopRects = () => {
      const cardW = Math.min(168, (W - 70) / 4 - 12);
      const cardH = 148;
      const gap = 14;
      const totalW = cardW * 4 + gap * 3;
      const startX = (W - totalW) * 0.5;
      const y = H * 0.37;
      const cards = shopStock.map((_, i) => ({ x: startX + i * (cardW + gap), y, w: cardW, h: cardH }));
      const nextBtn = { x: W * 0.5 - 108, y: y + cardH + 28, w: 216, h: 46 };
      return { cards, nextBtn };
    };

    const getDynamiteBtn = () => ({ x: W - 126, y: 16, w: 108, h: 36 });

    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (state === 'shop') {
        const { cards, nextBtn } = getShopRects();
        for (let i = 0; i < cards.length; i++) {
          const r = cards[i];
          if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
            buyShopItem(i);
            return;
          }
        }
        if (px >= nextBtn.x && px <= nextBtn.x + nextBtn.w && py >= nextBtn.y && py <= nextBtn.y + nextBtn.h) {
          ctx.audio.sfx('click', 'wood');
          startLevel(level + 1);
        }
        return;
      }

      if (state === 'playing') {
        const db = getDynamiteBtn();
        if (px >= db.x && px <= db.x + db.w && py >= db.y && py <= db.y + db.h) {
          useDynamite();
          return;
        }
      }
      releaseHook();
    };

    const onPointerMove = (e) => {
      if (state !== 'shop') { shopHover = -1; return; }
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const { cards } = getShopRects();
      shopHover = cards.findIndex((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
    };

    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
    });

    ctx.onKey((e) => {
      if (['ArrowDown', 'ArrowUp', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (state === 'shop') {
        if (e.key >= '1' && e.key <= '4') buyShopItem(Number(e.key) - 1);
        else if (e.code === 'Space' || e.key === 'Enter') {
          ctx.audio.sfx('click', 'wood');
          startLevel(level + 1);
        }
        return;
      }
      if (e.key === 'ArrowDown' || e.code === 'Space') releaseHook();
      else if (e.key === 'ArrowUp' || e.key === 'e' || e.key === 'E') useDynamite();
      else if ((e.key === 'r' || e.key === 'R') && (state === 'gameover' || state === 'victory')) restart();
    });

    ctx.onResize(() => {
      const oldW = W, oldH = H;
      const s = view.resize();
      W = s.w; H = s.h;
      const sx = W / oldW, sy = H / oldH;
      for (const it of items) { it.x *= sx; it.y *= sy; }
    });

    // --- Drawing Helpers ---
    const drawRoundedRect = (x, y, w, h, r) => {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    };

    const drawPosterBackdrop = () => {
      const { surfaceY } = layout();
      ctx.styles.drawParchment(c, W, surfaceY);

      // Sunburst behind mesa
      c.save();
      c.translate(W * 0.5, surfaceY - 10);
      c.fillStyle = 'rgba(217, 119, 6, 0.13)';
      for (let i = 0; i < 12; i++) {
        c.beginPath();
        c.moveTo(0, 0);
        const a1 = -Math.PI + (i / 12) * Math.PI;
        const a2 = a1 + Math.PI / 24;
        c.arc(0, 0, Math.max(W, 420), a1, a2);
        c.closePath();
        c.fill();
      }
      c.restore();

      // Distant western mesas
      c.fillStyle = 'rgba(124, 45, 18, 0.22)';
      c.beginPath();
      c.moveTo(0, surfaceY);
      c.lineTo(W * 0.1, surfaceY - 34);
      c.lineTo(W * 0.22, surfaceY - 34);
      c.lineTo(W * 0.28, surfaceY - 12);
      c.lineTo(W * 0.72, surfaceY - 14);
      c.lineTo(W * 0.79, surfaceY - 40);
      c.lineTo(W * 0.91, surfaceY - 40);
      c.lineTo(W, surfaceY - 12);
      c.lineTo(W, surfaceY);
      c.closePath();
      c.fill();

      // Underground stratified earth layers
      const strata = [
        { p: 0.0, col: '#b8864b' },
        { p: 0.28, col: '#9c6631' },
        { p: 0.62, col: '#7c471f' },
        { p: 1.0, col: '#4a2511' },
      ];
      const ug = c.createLinearGradient(0, surfaceY, 0, H);
      strata.forEach((s) => ug.addColorStop(s.p, s.col));
      c.fillStyle = ug;
      c.fillRect(0, surfaceY, W, H - surfaceY);

      // Sedimentary print lines
      c.strokeStyle = 'rgba(230, 204, 160, 0.1)';
      c.lineWidth = 2;
      for (let i = 1; i <= 5; i++) {
        const y = surfaceY + (H - surfaceY) * (i / 5.5);
        c.beginPath();
        for (let x = 0; x <= W; x += 32) {
          const wy = y + Math.sin(x * 0.014 + i * 2.1) * 7;
          if (x === 0) c.moveTo(x, wy);
          else c.lineTo(x, wy);
        }
        c.stroke();
      }

      // Timber surface deck beam
      c.fillStyle = '#5c2d16';
      c.fillRect(0, surfaceY - 6, W, 12);
      c.fillStyle = '#92400e';
      c.fillRect(0, surfaceY - 4, W, 5);
      // Rivets on beam
      c.fillStyle = '#e6cca0';
      for (let x = 22; x < W; x += 48) {
        c.beginPath();
        c.arc(x, surfaceY, 2.2, 0, Math.PI * 2);
        c.fill();
      }
    };

    const drawProspectorAndWinch = () => {
      const { originX, originY, surfaceY } = layout();
      c.save();
      // Wooden A-frame hoist
      c.strokeStyle = '#5c240e';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(originX - 42, surfaceY - 4);
      c.lineTo(originX - 18, surfaceY - 48);
      c.lineTo(originX + 18, surfaceY - 48);
      c.lineTo(originX + 42, surfaceY - 4);
      c.stroke();

      // Prospector silhouette beside winch
      const px = originX - 30;
      const py = surfaceY - 26;
      c.fillStyle = '#7c2d12';
      c.fillRect(px - 8, py, 16, 20); // vest
      c.fillStyle = '#f3cfa0';
      c.beginPath();
      c.arc(px, py - 6, 8, 0, Math.PI * 2);
      c.fill();
      // White beard
      c.fillStyle = '#f5f5f4';
      c.beginPath();
      c.arc(px + 2, py - 1, 6, 0, Math.PI);
      c.fill();
      // Cowboy hat
      c.fillStyle = '#5c240e';
      c.fillRect(px - 13, py - 14, 26, 4);
      c.fillRect(px - 8, py - 21, 16, 8);

      // Brass winch wheel
      c.translate(originX, originY);
      c.fillStyle = '#b45309';
      c.beginPath();
      c.arc(0, 0, 15, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#fef3c7';
      c.lineWidth = 2;
      c.stroke();
      c.rotate(hook.crankPhase);
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(13, 0);
        c.stroke();
      }
      c.restore();
    };

    const drawItem = (it) => {
      c.save();
      c.translate(it.x, it.y);
      c.rotate(it.rot);

      if (it.type.startsWith('gold')) {
        c.beginPath();
        it.pts.forEach((p, idx) => {
          const px = Math.cos(p.a) * it.r * p.m;
          const py = Math.sin(p.a) * it.r * p.m;
          if (idx === 0) c.moveTo(px, py); else c.lineTo(px, py);
        });
        c.closePath();
        const g = c.createRadialGradient(-it.r * 0.3, -it.r * 0.3, 2, 0, 0, it.r);
        g.addColorStop(0, '#fef08a');
        g.addColorStop(0.55, '#f59e0b');
        g.addColorStop(1, '#92400e');
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = '#451a03';
        c.lineWidth = 2;
        c.stroke();
        // Specular gleam
        const pulse = 0.5 + 0.5 * Math.sin(totalTime * 3.5 + it.gleam);
        c.fillStyle = `rgba(255,255,255,${0.35 + pulse * 0.45})`;
        c.beginPath();
        c.arc(-it.r * 0.25, -it.r * 0.25, it.r * 0.22, 0, Math.PI * 2);
        c.fill();
      } else if (it.type.startsWith('rock')) {
        c.beginPath();
        it.pts.forEach((p, idx) => {
          const px = Math.cos(p.a) * it.r * p.m;
          const py = Math.sin(p.a) * it.r * p.m;
          if (idx === 0) c.moveTo(px, py); else c.lineTo(px, py);
        });
        c.closePath();
        c.fillStyle = '#78716c';
        c.fill();
        c.strokeStyle = '#292524';
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.14)';
        c.beginPath();
        c.arc(-it.r * 0.22, -it.r * 0.22, it.r * 0.32, 0, Math.PI * 2);
        c.fill();
      } else if (it.type === 'diamond') {
        const r = it.r;
        c.beginPath();
        c.moveTo(0, -r * 1.1);
        c.lineTo(r * 1.15, -r * 0.15);
        c.lineTo(0, r * 1.15);
        c.lineTo(-r * 1.15, -r * 0.15);
        c.closePath();
        const g = c.createLinearGradient(-r, -r, r, r);
        g.addColorStop(0, '#ecfeff');
        g.addColorStop(0.5, '#38bdf8');
        g.addColorStop(1, '#0284c7');
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = '#0c4a6e';
        c.lineWidth = 1.6;
        c.stroke();
        // Twinkle star
        const tw = 0.5 + 0.5 * Math.sin(totalTime * 6 + it.gleam);
        c.strokeStyle = `rgba(255,255,255,${tw})`;
        c.beginPath();
        c.moveTo(-r * 0.6, -r * 0.6); c.lineTo(r * 0.6, -r * 0.6);
        c.stroke();
      } else if (it.type === 'bag') {
        c.rotate(-it.rot);
        c.fillStyle = '#d6b685';
        c.strokeStyle = '#5c2d16';
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(0, 3, it.r * 0.92, it.r * 0.85, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = '#b45309';
        c.fillRect(-7, -it.r + 2, 14, 5);
        c.fillStyle = '#7c2d12';
        c.font = 'bold 15px Georgia, serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('?', 0, 5);
      } else if (it.type === 'tnt') {
        c.rotate(-it.rot);
        const w = it.r * 1.45, h = it.r * 1.75;
        drawRoundedRect(-w / 2, -h / 2, w, h, 4);
        c.fillStyle = '#b91c1c';
        c.fill();
        c.strokeStyle = '#450a0a';
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#fef3c7';
        c.fillRect(-w / 2 + 2, -6, w - 4, 12);
        c.fillStyle = '#7f1d1d';
        c.font = 'bold 10px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('TNT', 0, 0);
        // Lit fuse spark
        const sp = 3 + Math.sin(totalTime * 18) * 1.8;
        c.fillStyle = '#fde047';
        c.beginPath();
        c.arc(0, -h / 2 - 4, sp, 0, Math.PI * 2);
        c.fill();
      } else if (it.type === 'mole') {
        c.rotate(-it.rot);
        const dir = it.vx >= 0 ? 1 : -1;
        c.scale(dir, 1);
        c.fillStyle = '#57534e';
        c.beginPath();
        c.ellipse(0, 2, 16, 11, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#1c1917';
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = '#fca5a5';
        c.beginPath();
        c.arc(14, 1, 3.5, 0, Math.PI * 2);
        c.fill();
        // Tiny diamond on back
        c.fillStyle = '#38bdf8';
        c.beginPath();
        c.moveTo(-2, -14); c.lineTo(4, -8); c.lineTo(-2, -2); c.lineTo(-8, -8);
        c.closePath();
        c.fill();
      }
      c.restore();
    };

    const drawHook = () => {
      const { originX, originY } = layout();
      const hx = originX + Math.sin(hook.angle) * hook.len;
      const hy = originY + Math.cos(hook.angle) * hook.len;

      // Rope chain
      c.save();
      c.strokeStyle = '#292524';
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(originX, originY);
      c.lineTo(hx, hy);
      c.stroke();
      c.strokeStyle = '#d97706';
      c.lineWidth = 1.2;
      c.setLineDash([5, 4]);
      c.beginPath();
      c.moveTo(originX, originY);
      c.lineTo(hx, hy);
      c.stroke();
      c.setLineDash([]);

      // Aim guide when swinging
      if (hook.mode === 'swing' && state === 'playing') {
        c.strokeStyle = 'rgba(254, 243, 199, 0.35)';
        c.lineWidth = 1.5;
        c.setLineDash([4, 6]);
        c.beginPath();
        c.moveTo(hx, hy);
        c.lineTo(originX + Math.sin(hook.angle) * (hook.len + 78), originY + Math.cos(hook.angle) * (hook.len + 78));
        c.stroke();
        c.setLineDash([]);
      }

      // Draw caught item at claw tip
      if (hook.caught) {
        hook.caught.x = hx + Math.sin(hook.angle) * (hook.caught.r * 0.65);
        hook.caught.y = hy + Math.cos(hook.angle) * (hook.caught.r * 0.65);
        drawItem(hook.caught);
      }

      // Brass grappling claw
      c.translate(hx, hy);
      c.rotate(-hook.angle);
      c.fillStyle = '#d97706';
      c.strokeStyle = '#451a03';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 6, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      const spread = hook.caught ? 0.22 : hook.clawOpen;
      for (const s of [-1, 1]) {
        c.save();
        c.rotate(s * spread);
        c.beginPath();
        c.moveTo(0, 2);
        c.lineTo(s * 12, 10);
        c.lineTo(s * 5, 20);
        c.strokeStyle = '#fef3c7';
        c.lineWidth = 3.5;
        c.stroke();
        c.strokeStyle = '#451a03';
        c.lineWidth = 1.6;
        c.stroke();
        c.restore();
      }
      c.restore();
    };

    const drawHudBanner = () => {
      // Vintage parchment poster top bar
      c.save();
      c.fillStyle = '#7c2d12';
      c.font = 'bold 14px Georgia, "Noto Serif SC", serif';
      c.textAlign = 'left';
      c.fillText(`第 ${level} 关 · 淘金令`, 18, 26);

      c.fillStyle = money >= goal ? '#15803d' : '#9a3412';
      c.font = 'bold 21px Georgia, serif';
      c.fillText(`$${money} / $${goal}`, 18, 52);

      // Active buffs badges
      let bx = 18;
      const activeBadges = [
        buffs.strength && '💪大力',
        buffs.polish && '💎抛光',
        buffs.clover && '🍀幸运',
      ].filter(Boolean);
      c.font = 'bold 12px sans-serif';
      for (const b of activeBadges) {
        c.fillStyle = 'rgba(124, 45, 18, 0.14)';
        drawRoundedRect(bx, 60, 56, 20, 6);
        c.fill();
        c.fillStyle = '#7c2d12';
        c.fillText(b, bx + 6, 74);
        bx += 62;
      }

      // Timer badge (top right)
      const urgent = timeLeft <= 10 && state === 'playing';
      c.textAlign = 'right';
      c.fillStyle = urgent ? '#dc2626' : '#7c2d12';
      c.font = 'bold 22px Georgia, serif';
      c.fillText(`${Math.ceil(timeLeft)}s`, W - 142, 42);

      // Dynamite button
      const db = getDynamiteBtn();
      const canBlast = state === 'playing' && hook.mode === 'retract' && hook.caught && dynamite > 0;
      drawRoundedRect(db.x, db.y, db.w, db.h, 8);
      c.fillStyle = canBlast ? '#dc2626' : 'rgba(124, 45, 18, 0.22)';
      c.fill();
      c.strokeStyle = '#7c2d12';
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = canBlast ? '#fffbeb' : '#7c2d12';
      c.font = 'bold 13px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`🧨 炸药 ×${dynamite}`, db.x + db.w / 2, db.y + db.h / 2);

      // Poster double border frame
      c.strokeStyle = 'rgba(124, 45, 18, 0.45)';
      c.lineWidth = 3;
      c.strokeRect(5, 5, W - 10, H - 10);
      c.restore();
    };

    const drawShopOverlay = () => {
      c.save();
      c.fillStyle = 'rgba(46, 22, 10, 0.72)';
      c.fillRect(0, 0, W, H);

      const panelW = Math.min(760, W - 32);
      const panelH = Math.min(390, H - 48);
      const px = (W - panelW) * 0.5;
      const py = (H - panelH) * 0.5;

      drawRoundedRect(px, py, panelW, panelH, 12);
      c.fillStyle = '#e6cca0';
      c.fill();
      c.strokeStyle = '#7c2d12';
      c.lineWidth = 4;
      c.stroke();
      c.strokeStyle = '#d97706';
      c.lineWidth = 1.5;
      c.strokeRect(px + 8, py + 8, panelW - 16, panelH - 16);

      c.textAlign = 'center';
      c.fillStyle = '#7c2d12';
      c.font = 'bold 26px Georgia, "Noto Serif SC", serif';
      c.fillText(`★ 西部矿工补给站 · 第 ${level} 关过关 ★`, W * 0.5, py + 44);
      c.fillStyle = '#92400e';
      c.font = 'bold 16px Georgia, serif';
      c.fillText(`当前金库: $${money}  ·  点击或按 1-4 选购装备`, W * 0.5, py + 72);

      const { cards, nextBtn } = getShopRects();
      shopStock.forEach((item, i) => {
        const r = cards[i];
        const afford = money >= item.cost;
        drawRoundedRect(r.x, r.y, r.w, r.h, 10);
        c.fillStyle = item.bought ? '#d6c3a5' : (shopHover === i ? '#fef3c7' : '#f5e6c8');
        c.fill();
        c.strokeStyle = item.bought ? '#a8a29e' : (afford ? '#b45309' : '#9ca3af');
        c.lineWidth = shopHover === i ? 3 : 2;
        c.stroke();

        c.font = '32px sans-serif';
        c.fillText(item.icon, r.x + r.w / 2, r.y + 42);
        c.fillStyle = '#451a03';
        c.font = 'bold 14px "Noto Serif SC", sans-serif';
        c.fillText(`[${i + 1}] ${item.name}`, r.x + r.w / 2, r.y + 74);
        c.fillStyle = '#78350f';
        c.font = '11px sans-serif';
        c.fillText(item.desc, r.x + r.w / 2, r.y + 98);

        c.fillStyle = item.bought ? '#15803d' : (afford ? '#b45309' : '#991b1b');
        c.font = 'bold 15px Georgia, serif';
        c.fillText(item.bought ? '✓ 已购入' : `$${item.cost}`, r.x + r.w / 2, r.y + 128);
      });

      drawRoundedRect(nextBtn.x, nextBtn.y, nextBtn.w, nextBtn.h, 10);
      c.fillStyle = '#b45309';
      c.fill();
      c.strokeStyle = '#451a03';
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = '#fffbeb';
      c.font = 'bold 17px "Noto Serif SC", sans-serif';
      c.fillText(`进入第 ${level + 1} 关 (空格) →`, nextBtn.x + nextBtn.w / 2, nextBtn.y + 29);
      c.restore();
    };

    const drawEndBanner = () => {
      c.save();
      c.fillStyle = 'rgba(42, 18, 8, 0.72)';
      c.fillRect(0, 0, W, H);
      const bw = Math.min(440, W - 40), bh = 210;
      const bx = (W - bw) * 0.5, by = (H - bh) * 0.5;
      drawRoundedRect(bx, by, bw, bh, 12);
      c.fillStyle = '#e6cca0';
      c.fill();
      c.strokeStyle = '#7c2d12';
      c.lineWidth = 4;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = state === 'victory' ? '#b45309' : '#991b1b';
      c.font = 'bold 28px Georgia, "Noto Serif SC", serif';
      c.fillText(state === 'victory' ? '🏆 西部传奇淘金王!' : '⛏ 未达标 · 矿洞关闭', W * 0.5, by + 58);

      c.fillStyle = '#451a03';
      c.font = 'bold 18px Georgia, serif';
      c.fillText(`最终收益: $${money}  (历史最高 $${ctx.getBestScore() || money})`, W * 0.5, by + 104);
      c.font = '15px sans-serif';
      c.fillStyle = '#78350f';
      c.fillText(
        state === 'victory' ? '已通关全部5座主矿脉！点击或按空格继续无尽淘金' : `第 ${level} 关目标 $${goal}，点击或按空格重新淘金`,
        W * 0.5, by + 140
      );
      c.fillStyle = '#b45309';
      c.font = 'bold 16px sans-serif';
      c.fillText(state === 'victory' ? '[ 点击 / 空格 进入商店继续 ]' : '[ 点击 / 空格 重新开始 ]', W * 0.5, by + 178);
      c.restore();
    };

    const update = (dt) => {
      totalTime += dt;
      if (shake > 0) shake = Math.max(0, shake - dt);

      // Update particles & popups
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 34 * dt;
        p.life -= dt;
        if (p.life <= 0) popups.splice(i, 1);
      }

      if (state !== 'playing') return;

      // Countdown
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        if (money >= goal) {
          if (level === LEVEL_GOALS.length && !wonReported) {
            wonReported = true;
            state = 'victory';
            ctx.reportScore(money);
            ctx.reportState('won');
            ctx.audio.sfx('win', 'paper');
          } else {
            openShop();
          }
        } else {
          state = 'gameover';
          ctx.reportScore(money);
          ctx.reportState('gameover');
          ctx.audio.sfx('lose', 'paper');
        }
        updateHud();
        return;
      }

      // Move moles
      for (const it of items) {
        if (it.type === 'mole') {
          it.x += it.vx * dt;
          if (it.x < 46) { it.x = 46; it.vx = Math.abs(it.vx); }
          if (it.x > W - 46) { it.x = W - 46; it.vx = -Math.abs(it.vx); }
        }
      }

      const { originX, originY, maxLen } = layout();

      if (hook.mode === 'swing') {
        const swingSpeed = 1.65 + Math.min(0.45, (level - 1) * 0.08);
        hook.angle += hook.dir * swingSpeed * dt;
        if (hook.angle > 1.24) { hook.angle = 1.24; hook.dir = -1; }
        if (hook.angle < -1.24) { hook.angle = -1.24; hook.dir = 1; }
      } else if (hook.mode === 'extend') {
        const extendSpeed = 480;
        hook.len += extendSpeed * dt;
        hook.crankPhase += 12 * dt;
        const hx = originX + Math.sin(hook.angle) * hook.len;
        const hy = originY + Math.cos(hook.angle) * hook.len;

        // Hit boundary
        if (hx < 14 || hx > W - 14 || hy > H - 14 || hook.len > maxLen) {
          hook.mode = 'retract';
          ctx.audio.sfx('hit', 'wood');
        } else {
          // Check collision with items
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            if (dist(hx, hy, it.x, it.y) <= it.r + 10) {
              if (it.type === 'tnt') {
                triggerTNT(it);
              } else {
                hook.caught = items.splice(i, 1)[0];
                hook.mode = 'retract';
                ctx.audio.sfx(it.type.startsWith('rock') ? 'hit' : 'click', 'wood');
                spawnBurst(it.x, it.y, '#e6cca0', 6, 70);
              }
              break;
            }
          }
        }
      } else if (hook.mode === 'retract') {
        const baseRetract = hook.caught ? 360 / hook.caught.wt : 560;
        const speed = buffs.strength && hook.caught ? baseRetract * 1.65 : baseRetract;
        hook.len -= speed * dt;
        hook.crankPhase -= (speed / 28) * dt;
        if (hook.len <= hook.minLen) {
          hook.len = hook.minLen;
          hook.mode = 'swing';
          if (hook.caught) {
            scoreCaughtItem(hook.caught);
            hook.caught = null;
          }
          // Early clear bonus if all valuable items cleared
          const valuablesLeft = items.some((it) => !it.type.startsWith('rock') && it.type !== 'tnt');
          if (!valuablesLeft && money >= goal) {
            const timeBonus = Math.ceil(timeLeft) * 10;
            money += timeBonus;
            ctx.reportScore(money);
            addPopup(W * 0.5, H * 0.4, `全清奖励 +$${timeBonus}!`, '#fef08a', 24);
            if (level === LEVEL_GOALS.length && !wonReported) {
              wonReported = true;
              state = 'victory';
              ctx.reportState('won');
            } else {
              openShop();
            }
          }
        }
      }
      if (Math.floor(totalTime * 5) !== Math.floor((totalTime - dt) * 5)) updateHud();
    };

    const render = () => {
      c.save();
      if (shake > 0) {
        c.translate((Math.random() - 0.5) * 14 * shake, (Math.random() - 0.5) * 14 * shake);
      }
      drawPosterBackdrop();
      for (const it of items) drawItem(it);
      drawHook();
      drawProspectorAndWinch();

      // Particles
      for (const p of particles) {
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // Floating popups
      for (const p of popups) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.font = `bold ${p.size}px Georgia, "Noto Serif SC", serif`;
        c.textAlign = 'center';
        c.strokeStyle = '#3b1506';
        c.lineWidth = 4;
        c.strokeText(p.text, p.x, p.y);
        c.fillStyle = p.color;
        c.fillText(p.text, p.x, p.y);
        c.restore();
      }

      drawHudBanner();
      if (state === 'shop') drawShopOverlay();
      else if (state === 'gameover' || state === 'victory') drawEndBanner();
      c.restore();
    };

    const restart = () => {
      money = 0;
      dynamite = 1;
      wonReported = false;
      buffs = { strength: false, polish: false, clover: false };
      particles = [];
      popups = [];
      ctx.reportScore(0);
      ctx.reportState('playing');
      startLevel(1);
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
