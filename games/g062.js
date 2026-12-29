// g062 - 手绘街角咖啡馆 (Cozy Cafe Barista)
// 暖调手绘菜单 | Palette: ['#fbf4e9', '#8c4a27', '#4f772d']

export default {
  id: 'g062',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const { canvas, ctx: g, resize } = ctx.utils.createHiDPICanvas(container);
    let W = canvas.clientWidth || 800;
    let H = canvas.clientHeight || 600;

    const INGREDIENTS = [
      { id: 'espresso', key: '1', name: '浓缩', en: 'ESP', color: '#4a2511', text: '#fbf4e9' },
      { id: 'milk',     key: '2', name: '奶泡', en: 'MLK', color: '#f3e5cf', text: '#5c3317' },
      { id: 'matcha',   key: '3', name: '抹茶', en: 'MTC', color: '#4f772d', text: '#fbf4e9' },
      { id: 'caramel',  key: '4', name: '焦糖', en: 'CRM', color: '#d4822a', text: '#fbf4e9' },
      { id: 'ice',      key: '5', name: '冰块', en: 'ICE', color: '#8ac6d1', text: '#1d4e56' },
      { id: 'cocoa',    key: '6', name: '可可', en: 'COC', color: '#8c4a27', text: '#fbf4e9' },
    ];
    const ING_MAP = Object.fromEntries(INGREDIENTS.map((x) => [x.id, x]));

    const RECIPES = [
      { name: '经典拿铁',     price: 22, needs: ['espresso', 'milk'] },
      { name: '冰萃美式',     price: 20, needs: ['espresso', 'ice'] },
      { name: '宇治抹茶奶',   price: 24, needs: ['matcha', 'milk'] },
      { name: '焦糖玛奇朵',   price: 28, needs: ['espresso', 'milk', 'caramel'] },
      { name: '冰抹茶拿铁',   price: 28, needs: ['matcha', 'milk', 'ice'] },
      { name: '丝绒摩卡',     price: 28, needs: ['espresso', 'milk', 'cocoa'] },
      { name: '冰海盐焦糖',   price: 32, needs: ['espresso', 'milk', 'caramel', 'ice'] },
      { name: '招牌抹茶焦糖', price: 34, needs: ['matcha', 'milk', 'caramel', 'ice'] },
      { name: '双重浓情摩卡', price: 34, needs: ['espresso', 'espresso', 'milk', 'cocoa'] },
    ];

    const GUEST_PROFILES = [
      { name: '林小姐', hat: '#8c4a27', coat: '#4f772d', hair: '#3e2315', glasses: true },
      { name: '周先生', hat: '#4a4e69', coat: '#8c4a27', hair: '#2b1d14', glasses: false },
      { name: '苏同学', hat: '#c85a47', coat: '#6b705c', hair: '#4a2c1d', glasses: false },
      { name: '陈画师', hat: '#d4822a', coat: '#3d5a45', hair: '#2c1e16', glasses: true },
    ];

    const UPGRADE_DEFS = [
      { id: 'machine', name: '双头意式机', desc: '售价+¥7', baseCost: 40, max: 3 },
      { id: 'jazz',    name: '留声爵士角', desc: '耐心+24%', baseCost: 48, max: 3 },
      { id: 'latte',   name: '拉花大师',   desc: '小费+50%', baseCost: 55, max: 3 },
    ];

    const SHIFT_DURATION = 110;
    const GOAL_REVENUE = 220;

    // State
    let money = 0;
    let totalEarned = 0;
    let servedCount = 0;
    let hearts = 5;
    let combo = 0;
    let timeLeft = SHIFT_DURATION;
    let gameState = 'playing'; // playing | won | gameover
    let goalBanner = 0;

    let cup = []; // array of ingredient ids (max 5)
    let cupShake = 0;
    let cupFillAnim = 0;
    let customers = [null, null, null];
    let spawnTimer = 0.6;
    let upgrades = { machine: 0, jazz: 0, latte: 0 };

    let floats = [];
    let steams = [];
    let hitRects = {};

    function updateLayout() {
      const sz = resize();
      W = sz.w; H = sz.h;
    }

    function signature(list) {
      return list.slice().sort().join('|');
    }

    function updateHud() {
      ctx.setHudInfo(`营业额 ¥${totalEarned} (目标¥${GOAL_REVENUE}) | 现金 ¥${money} | 口碑 ${hearts}/5 | 剩余 ${Math.ceil(timeLeft)}s`);
    }

    function addFloat(x, y, text, color = '#4f772d') {
      floats.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
    }

    function spawnCustomerInSlot(slot) {
      // Unlock fuller recipes progressively as servedCount rises
      const maxTier = Math.min(RECIPES.length, 4 + Math.floor(servedCount / 2));
      const rec = RECIPES[Math.floor(Math.random() * maxTier)];
      const prof = GUEST_PROFILES[Math.floor(Math.random() * GUEST_PROFILES.length)];
      const patienceBase = (23 + rec.needs.length * 3.8) * (1 + upgrades.jazz * 0.24);
      const speedScale = clamp(1 - servedCount * 0.015, 0.72, 1);
      const maxP = patienceBase * speedScale;
      customers[slot] = {
        slot,
        recipe: rec,
        sig: signature(rec.needs),
        profile: prof,
        patience: maxP,
        maxPatience: maxP,
        enterAnim: 0,
      };
      ctx.audio.sfx('bell', 'paper');
    }

    function addIngredient(id) {
      if (gameState !== 'playing') return;
      if (cup.length >= 5) {
        cupShake = 1;
        ctx.audio.sfx('error', 'wood');
        return;
      }
      cup.push(id);
      cupFillAnim = 1;
      if (id === 'ice') ctx.audio.playTone(1180, 0.06, 'sine', 0.16, 1520);
      else if (id === 'espresso') {
        ctx.audio.playNoise(0.08, 0.12, 1200, 4200);
        ctx.audio.playTone(260, 0.08, 'triangle', 0.15, 190);
      } else if (id === 'milk') ctx.audio.playNoise(0.11, 0.1, 1800, 5200);
      else ctx.audio.sfx('click', 'wood');
    }

    function trashCup() {
      if (cup.length === 0 || gameState !== 'playing') return;
      cup = [];
      ctx.audio.sfx('click', 'paper');
    }

    function serveToCustomer(slotIdx = -1) {
      if (gameState !== 'playing' || cup.length === 0) return;
      const curSig = signature(cup);

      let target = null;
      if (slotIdx >= 0) {
        const c = customers[slotIdx];
        if (c && c.sig === curSig) target = c;
      } else {
        // Pick matching customer with lowest remaining patience
        for (const c of customers) {
          if (c && c.sig === curSig) {
            if (!target || c.patience < target.patience) target = c;
          }
        }
      }

      if (!target) {
        cupShake = 1;
        combo = 0;
        ctx.audio.sfx('error', 'paper');
        addFloat(W * 0.42, H * 0.56, '配方不符!', '#c85a47');
        return;
      }

      // Compute reward + speed tip + combo
      combo++;
      const ratio = target.patience / target.maxPatience;
      const basePrice = target.recipe.price + upgrades.machine * 7;
      const tipBase = ratio > 0.6 ? 10 : (ratio > 0.35 ? 5 : 2);
      const tip = Math.round(tipBase * (1 + upgrades.latte * 0.5) + Math.min(combo - 1, 5) * 3);
      const earned = basePrice + tip;

      money += earned;
      totalEarned += earned;
      servedCount++;
      cup = [];
      customers[target.slot] = null;

      const card = hitRects['cust_' + target.slot];
      const fx = card ? card.x + card.w * 0.5 : W * 0.5;
      const fy = card ? card.y + card.h * 0.45 : H * 0.25;
      addFloat(fx, fy, `+¥${earned}${combo > 1 ? ` 连击×${combo}` : ''}`, '#4f772d');

      if (totalEarned >= GOAL_REVENUE && totalEarned - earned < GOAL_REVENUE) {
        goalBanner = 2.6;
        ctx.audio.sfx('win', 'guzheng');
      } else {
        ctx.audio.sfx('coin', 'wood');
      }

      ctx.reportScore(totalEarned);
      updateHud();
    }

    function buyUpgrade(id) {
      if (gameState !== 'playing') return;
      const def = UPGRADE_DEFS.find((u) => u.id === id);
      if (!def) return;
      const lv = upgrades[id];
      if (lv >= def.max) return;
      const cost = Math.round(def.baseCost * Math.pow(1.45, lv));
      if (money < cost) {
        ctx.audio.sfx('error', 'paper');
        return;
      }
      money -= cost;
      upgrades[id]++;
      ctx.audio.sfx('score', 'guzheng');
      const r = hitRects['upg_' + id];
      if (r) addFloat(r.x + r.w * 0.5, r.y, `${def.name} Lv.${upgrades[id]}!`, '#8c4a27');
      updateHud();
    }

    function updateSim(dt) {
      if (cupShake > 0) cupShake = Math.max(0, cupShake - dt * 4.5);
      if (cupFillAnim > 0) cupFillAnim = Math.max(0, cupFillAnim - dt * 4);
      if (goalBanner > 0) goalBanner = Math.max(0, goalBanner - dt);

      for (let i = floats.length - 1; i >= 0; i--) {
        floats[i].life -= dt;
        floats[i].y -= dt * 28;
        if (floats[i].life <= 0) floats.splice(i, 1);
      }

      // Ambient cup steam when hot ingredients present
      const hasHot = cup.some((x) => x === 'espresso' || x === 'milk' || x === 'matcha') && !cup.includes('ice');
      if (hasHot && Math.random() < dt * 4.5) {
        steams.push({ dx: (Math.random() - 0.5) * 24, y: 0, life: 1.3, maxLife: 1.3 });
      }
      for (let i = steams.length - 1; i >= 0; i--) {
        steams[i].life -= dt;
        steams[i].y -= dt * 26;
        if (steams[i].life <= 0) steams.splice(i, 1);
      }

      if (gameState !== 'playing') return;

      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        gameState = totalEarned >= GOAL_REVENUE ? 'won' : 'gameover';
        ctx.reportScore(totalEarned);
        ctx.reportState(gameState);
        ctx.audio.sfx(gameState === 'won' ? 'win' : 'lose', 'paper');
        updateHud();
        return;
      }

      // Spawn customers into empty slots
      const emptySlots = [];
      for (let i = 0; i < 3; i++) if (!customers[i]) emptySlots.push(i);
      if (emptySlots.length > 0) {
        spawnTimer -= dt;
        const needNow = emptySlots.length === 3 ? 0.35 : 0;
        if (spawnTimer <= needNow) {
          const slot = emptySlots[Math.floor(Math.random() * emptySlots.length)];
          spawnCustomerInSlot(slot);
          spawnTimer = clamp(3.6 - servedCount * 0.08, 1.6, 3.6);
        }
      }

      // Update patience
      for (let i = 0; i < 3; i++) {
        const c = customers[i];
        if (!c) continue;
        c.enterAnim = Math.min(1, c.enterAnim + dt * 5);
        c.patience -= dt;
        if (c.patience <= 0) {
          customers[i] = null;
          hearts--;
          combo = 0;
          ctx.audio.sfx('lose', 'paper');
          const r = hitRects['cust_' + i];
          addFloat(r ? r.x + r.w * 0.5 : W * 0.5, r ? r.y + 40 : 120, '顾客等不及离开 -1♥', '#c85a47');
          if (hearts <= 0) {
            gameState = 'gameover';
            ctx.reportState('gameover');
          }
          updateHud();
        }
      }
    }

    function drawHandRect(x, y, w, h, r, fill, stroke, lw = 1.6) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      if (fill) { g.fillStyle = fill; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
    }

    function drawPortrait(cx, cy, prof, mood) {
      // Shoulders
      g.fillStyle = prof.coat;
      g.beginPath();
      g.arc(cx, cy + 20, 16, Math.PI, 0);
      g.fill();
      // Face
      g.fillStyle = '#fae1c3';
      g.strokeStyle = '#5c3317';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(cx, cy, 13, 0, Math.PI * 2);
      g.fill(); g.stroke();
      // Beret / cap
      g.fillStyle = prof.hat;
      g.beginPath();
      g.ellipse(cx - 1, cy - 10, 14, 6, -0.15, 0, Math.PI * 2);
      g.fill(); g.stroke();
      // Eyes
      g.fillStyle = '#3e2315';
      g.beginPath();
      g.arc(cx - 4.5, cy - 1, 1.5, 0, Math.PI * 2);
      g.arc(cx + 4.5, cy - 1, 1.5, 0, Math.PI * 2);
      g.fill();
      if (prof.glasses) {
        g.strokeStyle = '#5c3317';
        g.lineWidth = 1;
        g.strokeRect(cx - 8, cy - 4, 6.5, 5.5);
        g.strokeRect(cx + 1.5, cy - 4, 6.5, 5.5);
      }
      // Mouth by patience ratio
      g.strokeStyle = '#5c3317';
      g.lineWidth = 1.3;
      g.beginPath();
      if (mood > 0.45) g.arc(cx, cy + 3, 4, 0.15 * Math.PI, 0.85 * Math.PI);
      else if (mood > 0.22) { g.moveTo(cx - 4, cy + 5.5); g.lineTo(cx + 4, cy + 5.5); }
      else g.arc(cx, cy + 8, 4, 1.15 * Math.PI, 1.85 * Math.PI);
      g.stroke();
    }

    function drawCraftingCup(cx, cy, t) {
      const shakeX = cupShake > 0 ? Math.sin(t * 55) * cupShake * 7 : 0;
      const x = cx + shakeX;
      const topW = 84, botW = 62, cupH = 104;
      const topY = cy - cupH * 0.5, botY = cy + cupH * 0.5;

      // Saucer
      g.fillStyle = '#efe3cf';
      g.strokeStyle = '#8c4a27';
      g.lineWidth = 1.8;
      g.beginPath();
      g.ellipse(x, botY + 6, 54, 11, 0, 0, Math.PI * 2);
      g.fill(); g.stroke();

      // Cup handle
      g.strokeStyle = '#8c4a27';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(x + topW * 0.46, cy - 4, 18, -Math.PI * 0.45, Math.PI * 0.45);
      g.stroke();

      // Clip interior of cup for liquid layers
      g.save();
      g.beginPath();
      g.moveTo(x - topW * 0.5, topY);
      g.lineTo(x + topW * 0.5, topY);
      g.lineTo(x + botW * 0.5, botY);
      g.lineTo(x - botW * 0.5, botY);
      g.closePath();
      g.fillStyle = '#fffdf9';
      g.fill();
      g.clip();

      const liquidItems = cup.filter((id) => id !== 'ice' && id !== 'cocoa');
      const hasIce = cup.includes('ice');
      const hasCocoa = cup.includes('cocoa');
      const layerH = Math.min(26, (cupH - 12) / Math.max(3, liquidItems.length));

      liquidItems.forEach((id, idx) => {
        const yBot = botY - idx * layerH;
        const yTop = yBot - layerH - (idx === liquidItems.length - 1 ? cupFillAnim * 4 : 0);
        g.fillStyle = ING_MAP[id].color;
        g.beginPath();
        g.moveTo(x - 60, yBot + 2);
        for (let sx = -55; sx <= 55; sx += 11) {
          g.lineTo(x + sx, yTop + Math.sin(t * 4 + sx * 0.1 + idx) * 2);
        }
        g.lineTo(x + 60, yBot + 2);
        g.closePath();
        g.fill();
      });

      // Floating translucent ice cubes
      if (hasIce) {
        const iceY = botY - Math.max(1, liquidItems.length) * layerH + 6;
        g.fillStyle = 'rgba(186, 232, 240, 0.78)';
        g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        g.lineWidth = 1.4;
        for (let k = -1; k <= 1; k++) {
          g.save();
          g.translate(x + k * 19, iceY + Math.sin(t * 3 + k) * 2);
          g.rotate(k * 0.28);
          g.fillRect(-8, -8, 16, 16);
          g.strokeRect(-8, -8, 16, 16);
          g.restore();
        }
      }

      // Cocoa dusting on top
      if (hasCocoa) {
        const topSurface = botY - Math.max(1, liquidItems.length) * layerH;
        g.fillStyle = '#6f3718';
        for (let k = 0; k < 14; k++) {
          const sx = ((k * 17) % 52) - 26;
          const sy = ((k * 11) % 7) - 3;
          g.beginPath(); g.arc(x + sx, topSurface + sy + 4, 1.8, 0, Math.PI * 2); g.fill();
        }
      }
      g.restore();

      // Crisp hand-drawn cup outline
      g.beginPath();
      g.moveTo(x - topW * 0.5, topY);
      g.lineTo(x + topW * 0.5, topY);
      g.lineTo(x + botW * 0.5, botY);
      g.lineTo(x - botW * 0.5, botY);
      g.closePath();
      g.strokeStyle = '#8c4a27';
      g.lineWidth = 2.4;
      g.stroke();

      // Steam wisps
      for (const st of steams) {
        const a = clamp(st.life / st.maxLife, 0, 1);
        g.save();
        g.strokeStyle = `rgba(140, 74, 39, ${a * 0.35})`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + st.dx, topY - 4 + st.y);
        g.quadraticCurveTo(x + st.dx + Math.sin(t * 4 + st.dx) * 8, topY - 16 + st.y, x + st.dx, topY - 26 + st.y);
        g.stroke();
        g.restore();
      }

      // Current ingredients label below saucer
      g.textAlign = 'center';
      g.font = '600 11px "PingFang SC", sans-serif';
      g.fillStyle = '#6b4226';
      const label = cup.length ? cup.map((id) => ING_MAP[id].name).join(' · ') : '点击下方原料调制饮品';
      g.fillText(label, x, botY + 30);
    }

    function render(dt, t) {
      updateSim(dt);
      hitRects = {};

      // Warm illustrated menu paper background
      g.fillStyle = '#fbf4e9';
      g.fillRect(0, 0, W, H);
      // Subtle paper fiber lines
      g.strokeStyle = 'rgba(140, 74, 39, 0.045)';
      g.lineWidth = 1;
      for (let y = 16; y < H; y += 18) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      }

      // Striped Cafe Awning header
      const awningH = 44;
      const stripeW = 36;
      for (let x = 0; x < W + stripeW; x += stripeW) {
        g.fillStyle = Math.floor(x / stripeW) % 2 === 0 ? '#8c4a27' : '#f4e6d2';
        g.fillRect(x, 0, stripeW, awningH);
        g.beginPath();
        g.arc(x + stripeW * 0.5, awningH, stripeW * 0.5, 0, Math.PI);
        g.fill();
      }
      // Header Title Pill
      const pillW = Math.min(W - 24, 560);
      drawHandRect((W - pillW) * 0.5, 8, pillW, 30, 15, '#fbf4e9', '#8c4a27', 1.8);
      g.textAlign = 'center';
      g.fillStyle = '#5c3317';
      g.font = '700 13px "PingFang SC", "Songti SC", serif';
      const heartsStr = '♥'.repeat(hearts) + '♡'.repeat(Math.max(0, 5 - hearts));
      g.fillText(`街角手绘咖啡馆  ·  营业额 ¥${totalEarned}/${GOAL_REVENUE}  ·  现金 ¥${money}  ·  ${heartsStr}  ·  ${Math.ceil(timeLeft)}s`, W * 0.5, 28);

      // Order twine string across top
      const ticketTop = awningH + 22;
      g.strokeStyle = '#a47551';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(16, ticketTop + 6);
      g.quadraticCurveTo(W * 0.5, ticketTop + 18, W - 16, ticketTop + 6);
      g.stroke();

      // 3 Customer Order Tickets
      const curSig = signature(cup);
      const cardGap = 14;
      const cardW = Math.min(220, Math.floor((W - 40 - cardGap * 2) / 3));
      const cardH = Math.min(164, Math.floor(H * 0.28));
      const rowStartX = (W - (cardW * 3 + cardGap * 2)) * 0.5;

      for (let i = 0; i < 3; i++) {
        const cx = rowStartX + i * (cardW + cardGap);
        const cy = ticketTop + 10;
        hitRects['cust_' + i] = { x: cx, y: cy, w: cardW, h: cardH };
        const c = customers[i];

        if (!c) {
          drawHandRect(cx, cy, cardW, cardH, 10, 'rgba(240, 226, 202, 0.42)', 'rgba(140, 74, 39, 0.22)', 1.2);
          g.textAlign = 'center';
          g.fillStyle = 'rgba(140, 74, 39, 0.45)';
          g.font = '12px "PingFang SC", sans-serif';
          g.fillText('空位 · 等候客人...', cx + cardW * 0.5, cy + cardH * 0.52);
          continue;
        }

        const matched = cup.length > 0 && c.sig === curSig;
        const slideY = (1 - c.enterAnim) * -18;
        const ty = cy + slideY;

        // Wooden clothespin
        g.fillStyle = '#b07d56';
        g.fillRect(cx + cardW * 0.5 - 6, ty - 7, 12, 13);

        // Kraft ticket card
        drawHandRect(cx, ty, cardW, cardH, 10, matched ? '#eef6e7' : '#fffaf1', matched ? '#4f772d' : '#8c4a27', matched ? 2.6 : 1.6);

        // Portrait + Name + Price
        const ratio = clamp(c.patience / c.maxPatience, 0, 1);
        drawPortrait(cx + 28, ty + 32, c.profile, ratio);
        g.textAlign = 'left';
        g.fillStyle = '#4a2511';
        g.font = '700 13px "PingFang SC", serif';
        g.fillText(c.recipe.name, cx + 52, ty + 27);
        g.fillStyle = '#4f772d';
        g.font = '700 11px ui-monospace, monospace';
        g.fillText(`¥${c.recipe.price + upgrades.machine * 7}`, cx + 52, ty + 44);

        // Ingredient badges on ticket
        const needs = c.recipe.needs;
        const badgeW = Math.min(50, Math.floor((cardW - 18) / Math.min(needs.length, 4)) - 4);
        const startBx = cx + 10;
        const by = ty + 66;
        needs.forEach((id, k) => {
          const ing = ING_MAP[id];
          const bx = startBx + k * (badgeW + 4);
          drawHandRect(bx, by, badgeW, 38, 6, ing.color, 'rgba(92,51,23,0.35)', 1);
          g.textAlign = 'center';
          g.fillStyle = ing.text;
          g.font = '700 11px "PingFang SC", sans-serif';
          g.fillText(ing.name, bx + badgeW * 0.5, by + 23);
        });

        // Patience bar
        const pbX = cx + 10, pbY = ty + cardH - 36, pbW = cardW - 20;
        drawHandRect(pbX, pbY, pbW, 9, 4, '#eadbc6', null);
        const pCol = ratio > 0.45 ? '#4f772d' : (ratio > 0.22 ? '#d4822a' : '#c85a47');
        drawHandRect(pbX, pbY, pbW * ratio, 9, 4, pCol, null);

        // Action prompt
        g.textAlign = 'center';
        g.font = matched ? '700 12px "PingFang SC", sans-serif' : '11px "PingFang SC", sans-serif';
        g.fillStyle = matched ? '#4f772d' : '#8c6d53';
        g.fillText(matched ? '★ 点击递餐 (空格)' : `${c.profile.name} 等候中`, cx + cardW * 0.5, ty + cardH - 10);
      }

      // Middle Section: Wooden Espresso Bar Counter + Crafting Cup + Upgrade Menu
      const midTop = ticketTop + cardH + 22;
      const botBarH = 104;
      const midH = Math.max(136, H - midTop - botBarH - 8);

      // Warm wooden counter tabletop
      drawHandRect(14, midTop, W - 28, midH, 12, '#f4e6d2', '#8c4a27', 1.6);
      g.fillStyle = 'rgba(140, 74, 39, 0.08)';
      g.fillRect(16, midTop + midH - 32, W - 32, 30);

      // Crafting Cup on left-center
      const cupCenterX = W > 640 ? W * 0.34 : W * 0.32;
      const cupCenterY = midTop + midH * 0.48;
      drawCraftingCup(cupCenterX, cupCenterY, t);

      // Serve & Trash buttons next to cup
      const actX = cupCenterX + 74;
      const actW = Math.min(110, Math.max(82, W * 0.14));
      const anyMatch = cup.length > 0 && customers.some((c) => c && c.sig === curSig);
      hitRects.serve = { x: actX, y: cupCenterY - 40, w: actW, h: 36 };
      drawHandRect(actX, cupCenterY - 40, actW, 36, 10, anyMatch ? '#4f772d' : '#d8ccb8', '#5c3317', 1.6);
      g.textAlign = 'center';
      g.fillStyle = anyMatch ? '#fbf4e9' : '#7b6654';
      g.font = '700 13px "PingFang SC", sans-serif';
      g.fillText('递餐 [空格]', actX + actW * 0.5, cupCenterY - 17);

      hitRects.trash = { x: actX, y: cupCenterY + 6, w: actW, h: 32 };
      drawHandRect(actX, cupCenterY + 6, actW, 32, 10, '#fbf4e9', '#c85a47', 1.5);
      g.fillStyle = '#c85a47';
      g.font = '700 12px "PingFang SC", sans-serif';
      g.fillText('倒掉重做 [X]', actX + actW * 0.5, cupCenterY + 26);

      // Right Side: Hand-drawn Bar Upgrades Board
      const upgX = Math.max(actX + actW + 14, W * 0.62);
      const upgW = W - upgX - 24;
      if (upgW >= 135) {
        drawHandRect(upgX, midTop + 10, upgW, midH - 20, 10, '#fbf4e9', '#8c4a27', 1.4);
        g.textAlign = 'center';
        g.fillStyle = '#8c4a27';
        g.font = '700 12px "PingFang SC", serif';
        g.fillText('— 吧台升级菜单 —', upgX + upgW * 0.5, midTop + 28);

        const rowH = Math.floor((midH - 54) / 3);
        UPGRADE_DEFS.forEach((u, idx) => {
          const lv = upgrades[u.id];
          const cost = Math.round(u.baseCost * Math.pow(1.45, lv));
          const maxed = lv >= u.max;
          const canBuy = !maxed && money >= cost;
          const ry = midTop + 36 + idx * rowH;
          hitRects['upg_' + u.id] = { x: upgX + 8, y: ry, w: upgW - 16, h: rowH - 5 };

          drawHandRect(upgX + 8, ry, upgW - 16, rowH - 5, 7, canBuy ? '#eef6e7' : '#f7efe3', canBuy ? '#4f772d' : 'rgba(140,74,39,0.28)', 1.2);
          g.textAlign = 'left';
          g.fillStyle = '#4a2511';
          g.font = '700 11px "PingFang SC", sans-serif';
          g.fillText(`${u.name} Lv.${lv}`, upgX + 15, ry + 15);
          g.fillStyle = '#7b5d44';
          g.font = '10px "PingFang SC", sans-serif';
          g.fillText(u.desc, upgX + 15, ry + 29);

          g.textAlign = 'right';
          g.fillStyle = maxed ? '#4f772d' : (canBuy ? '#4f772d' : '#9c836c');
          g.font = '700 11px ui-monospace, monospace';
          g.fillText(maxed ? 'MAX' : `¥${cost}`, upgX + upgW - 14, ry + 22);
        });
      }

      // Bottom Station: 6 Illustrated Ingredient Jars/Taps
      const barY = H - botBarH + 4;
      const gap = 10;
      const btnW = Math.min(116, Math.floor((W - 36 - gap * 5) / 6));
      const totalW = btnW * 6 + gap * 5;
      const startX = (W - totalW) * 0.5;

      INGREDIENTS.forEach((ing, idx) => {
        const bx = startX + idx * (btnW + gap);
        const by = barY + 6;
        const bh = botBarH - 22;
        hitRects['ing_' + ing.id] = { x: bx, y: by, w: btnW, h: bh };

        drawHandRect(bx, by, btnW, bh, 12, '#fffaf1', '#8c4a27', 1.8);
        // Swatch lid
        drawHandRect(bx + 8, by + 8, btnW - 16, 30, 8, ing.color, 'rgba(92,51,23,0.25)', 1);
        g.textAlign = 'center';
        g.fillStyle = ing.text;
        g.font = '700 12px ui-monospace, sans-serif';
        g.fillText(ing.en, bx + btnW * 0.5, by + 27);

        g.fillStyle = '#4a2511';
        g.font = '700 13px "PingFang SC", sans-serif';
        g.fillText(ing.name, bx + btnW * 0.5, by + 56);
        g.fillStyle = '#8c6d53';
        g.font = '10px ui-monospace, monospace';
        g.fillText(`[${ing.key}]`, bx + btnW * 0.5, by + 72);
      });

      // Goal reached toast
      if (goalBanner > 0) {
        const bw = 280, bh = 36;
        drawHandRect((W - bw) * 0.5, awningH + 8, bw, bh, 18, '#4f772d', '#fbf4e9', 2);
        g.textAlign = 'center';
        g.fillStyle = '#fbf4e9';
        g.font = '700 13px "PingFang SC", sans-serif';
        g.fillText('★ 已达成金牌营业额！继续冲刺高分 ★', W * 0.5, awningH + 31);
      }

      // Floating feedback texts
      for (const fl of floats) {
        g.save();
        g.globalAlpha = clamp(fl.life / fl.maxLife, 0, 1);
        g.textAlign = 'center';
        g.font = '700 14px "PingFang SC", sans-serif';
        g.fillStyle = fl.color;
        g.fillText(fl.text, fl.x, fl.y);
        g.restore();
      }

      // Shift Summary Modal
      if (gameState !== 'playing') {
        const mw = 320, mh = 186;
        const mx = (W - mw) * 0.5, my = (H - mh) * 0.5;
        drawHandRect(mx, my, mw, mh, 14, '#fbf4e9', '#8c4a27', 2.4);
        drawHandRect(mx + 6, my + 6, mw - 12, mh - 12, 10, null, 'rgba(140,74,39,0.35)', 1);

        g.textAlign = 'center';
        g.fillStyle = gameState === 'won' ? '#4f772d' : '#c85a47';
        g.font = '700 22px "PingFang SC", serif';
        g.fillText(gameState === 'won' ? '今日打烊 · 金牌咖啡师!' : (hearts <= 0 ? '口碑耗尽 · 提前打烊' : '今日打烊 · 未达目标'), W * 0.5, my + 44);

        g.fillStyle = '#5c3317';
        g.font = '14px "PingFang SC", sans-serif';
        g.fillText(`总营业额 ¥${totalEarned} (目标 ¥${GOAL_REVENUE})`, W * 0.5, my + 78);
        g.fillText(`共出品 ${servedCount} 杯精品咖啡`, W * 0.5, my + 104);

        const rb = { x: W * 0.5 - 68, y: my + 128, w: 136, h: 36 };
        hitRects.replay = rb;
        drawHandRect(rb.x, rb.y, rb.w, rb.h, 18, '#8c4a27', '#5c3317', 1.6);
        g.fillStyle = '#fbf4e9';
        g.font = '700 14px "PingFang SC", sans-serif';
        g.fillText('开启新一营业日', W * 0.5, rb.y + 23);
      }
    }

    function ptIn(p, r) {
      return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    }

    function onPointerDown(ev) {
      const rect = canvas.getBoundingClientRect();
      const pt = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };

      if (gameState !== 'playing') {
        if (ptIn(pt, hitRects.replay)) restart();
        return;
      }

      if (ptIn(pt, hitRects.serve)) { serveToCustomer(-1); return; }
      if (ptIn(pt, hitRects.trash)) { trashCup(); return; }

      for (const ing of INGREDIENTS) {
        if (ptIn(pt, hitRects['ing_' + ing.id])) { addIngredient(ing.id); return; }
      }
      for (let i = 0; i < 3; i++) {
        if (ptIn(pt, hitRects['cust_' + i])) { serveToCustomer(i); return; }
      }
      for (const u of UPGRADE_DEFS) {
        if (ptIn(pt, hitRects['upg_' + u.id])) { buyUpgrade(u.id); return; }
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (gameState !== 'playing') {
        if (e.key === ' ' || e.key === 'Enter') restart();
        return;
      }
      const matchIng = INGREDIENTS.find((x) => x.key === e.key);
      if (matchIng) addIngredient(matchIng.id);
      if (e.key === ' ' || e.key === 'Enter') serveToCustomer(-1);
      if (e.key === 'Backspace' || e.key === 'x' || e.key === 'X') trashCup();
    });

    ctx.onResize(updateLayout);

    function restart() {
      money = 0;
      totalEarned = 0;
      servedCount = 0;
      hearts = 5;
      combo = 0;
      timeLeft = SHIFT_DURATION;
      gameState = 'playing';
      goalBanner = 0;
      cup = [];
      cupShake = 0;
      customers = [null, null, null];
      upgrades = { machine: 0, jazz: 0, latte: 0 };
      floats = [];
      steams = [];
      spawnTimer = 0.25;
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateLayout();
      spawnCustomerInSlot(0);
      spawnCustomerInSlot(1);
      updateHud();
    }

    restart();
    ctx.raf(render);

    return {
      restart,
      destroy() {},
    };
  },
};
