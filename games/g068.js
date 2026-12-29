// g068: 像素四季农场 (Pastoral Harvest Farm)
// Style: 暖调田园像素 (Warm Pastoral Pixel Art) | Palette: ['#dff2d8', '#d97706', '#4d7c0f']

const COLS = 6;
const ROWS = 4;
const MAX_DAYS = 21; // 7 Spring + 7 Summer + 7 Autumn -> Winter settlement
const GOAL_GOLD = 1600;

const SEASONS = [
  { name: '春', grass: '#dff2d8', grass2: '#cde8c3', sky: '#e6f5ea', accent: '#f472b6', desc: '春耕播种季' },
  { name: '夏', grass: '#d4edc0', grass2: '#c0e1a8', sky: '#eef7d4', accent: '#eab308', desc: '盛夏高产季' },
  { name: '秋', grass: '#efe0bc', grass2: '#e2cea0', sky: '#faecd2', accent: '#d97706', desc: '秋收冲刺季' },
];

const CROPS = [
  { id: 0, key: 'radish',   name: '红萝卜', seedCost: 15, days: 2, regrow: 0, basePrice: 38,  color: '#e11d48', leaf: '#4d7c0f' },
  { id: 1, key: 'berry',    name: '甜草莓', seedCost: 35, days: 3, regrow: 2, basePrice: 68,  color: '#dc2626', leaf: '#15803d' },
  { id: 2, key: 'corn',     name: '金玉米', seedCost: 50, days: 4, regrow: 0, basePrice: 145, color: '#eab308', leaf: '#65a30d' },
  { id: 3, key: 'pumpkin',  name: '大南瓜', seedCost: 90, days: 5, regrow: 0, basePrice: 295, color: '#d97706', leaf: '#4d7c0f' },
];

const TOOLS = [
  { id: 'hoe',       key: '1', label: '锄头',   sub: '开垦',   color: '#92400e' },
  { id: 'water',     key: '2', label: '水壶',   sub: '浇水',   color: '#0284c7' },
  { id: 'crop0',     key: '3', label: '萝卜籽', sub: '15G·2天', color: '#e11d48', cropId: 0 },
  { id: 'crop1',     key: '4', label: '草莓籽', sub: '35G·再熟', color: '#dc2626', cropId: 1 },
  { id: 'crop2',     key: '5', label: '玉米籽', sub: '50G·4天', color: '#ca8a04', cropId: 2 },
  { id: 'crop3',     key: '6', label: '南瓜籽', sub: '90G·5天', color: '#d97706', cropId: 3 },
  { id: 'sprinkler', key: '7', label: '洒水器', sub: '110G·3×3', color: '#0f766e' },
];

export default {
  id: 'g068',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.background = '#dff2d8';

    const view = ctx.utils.createHiDPICanvas(container, { pixelated: true });
    const { canvas, ctx: g } = view;
    let W = view.w, H = view.h;

    let day = 1;
    let gold = 120;
    let stamina = 18;
    let maxStamina = 18;
    let upgradedCan = false;
    let mealBoughtToday = false;
    let weather = 'sunny'; // 'sunny' | 'rain'
    let nextWeather = 'sunny';
    let selectedTool = 'hoe';
    let state = 'playing'; // 'playing' | 'ended'
    let dawnFade = 0;
    let elapsed = 0;
    let dragging = false;
    let lastDragCell = -1;
    let hoverCell = -1;

    let plots = [];
    let barn = [0, 0, 0, 0];
    let prices = [38, 68, 145, 295];
    let priceMults = [1, 1, 1, 1];
    let particles = [];
    let toasts = [];
    let ambient = [];
    let hitZones = [];

    function getSeasonIdx(d = day) {
      return Math.min(2, Math.floor((d - 1) / 7));
    }

    function rollMarketPrices() {
      // Ensure at least one crop has a high-price spike each day for rewarding timing!
      const spikeIdx = Math.floor(Math.random() * CROPS.length);
      for (let i = 0; i < CROPS.length; i++) {
        let mult;
        if (i === spikeIdx) mult = 1.32 + Math.random() * 0.24;
        else mult = 0.78 + Math.random() * 0.44;
        priceMults[i] = mult;
        prices[i] = Math.round(CROPS[i].basePrice * mult);
      }
    }

    function initGame() {
      day = 1;
      gold = 120;
      maxStamina = 18;
      stamina = maxStamina;
      upgradedCan = false;
      mealBoughtToday = false;
      weather = 'sunny';
      nextWeather = Math.random() < 0.28 ? 'rain' : 'sunny';
      selectedTool = 'crop0';
      state = 'playing';
      dawnFade = 0;
      barn = [0, 0, 0, 0];
      particles = [];
      toasts = [];
      plots = [];

      for (let i = 0; i < COLS * ROWS; i++) {
        const r = Math.floor(i / COLS), c = i % COLS;
        const preTilled = (r === 1 || r === 2) && (c === 2 || c === 3);
        plots.push({
          tilled: preTilled,
          watered: false,
          sprinkler: false,
          cropId: -1,
          age: 0,
          deco: Math.random(),
        });
      }

      ambient = Array.from({ length: 16 }, () => ({
        x: Math.random(), y: Math.random(), sp: 0.02 + Math.random() * 0.03, sz: 2 + Math.floor(Math.random() * 3), ph: Math.random() * 6,
      }));

      rollMarketPrices();
      ctx.reportScore(gold);
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const s = SEASONS[getSeasonIdx()];
      const dayInSeason = ((day - 1) % 7) + 1;
      const wLabel = weather === 'rain' ? '🌧小雨(全田自动浇水)' : '☀晴朗';
      ctx.setHudInfo(`${s.name}季 第${dayInSeason}/7日 (总第${day}/${MAX_DAYS}日) · ${wLabel} · 金币 ${gold}G / 目标${GOAL_GOLD}G · 体力 ${stamina}/${maxStamina}`);
    }

    function addToast(text, x, y, color = '#4d7c0f') {
      toasts.push({ text, x, y, color, life: 1.25, maxLife: 1.25 });
    }

    function spawnParticles(x, y, color, count = 8) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 24 + Math.random() * 52;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 28, color, life: 0.45 + Math.random() * 0.25, maxLife: 0.7, sz: 3 + Math.floor(Math.random() * 3) });
      }
    }

    function getLayout() {
      const topH = 44;
      const botH = 64;
      const sideW = Math.max(188, Math.min(242, Math.floor(W * 0.31)));
      const fieldArea = { x: 10, y: topH + 8, w: Math.max(200, W - sideW - 22), h: Math.max(150, H - topH - botH - 16) };

      const tile = Math.max(28, Math.floor(Math.min((fieldArea.w - 36) / COLS, (fieldArea.h - 36) / ROWS)));
      const gridW = tile * COLS;
      const gridH = tile * ROWS;
      const gx = Math.floor(fieldArea.x + (fieldArea.w - gridW) / 2);
      const gy = Math.floor(fieldArea.y + (fieldArea.h - gridH) / 2);

      return {
        topH, botH, sideW,
        fieldArea,
        grid: { x: gx, y: gy, w: gridW, h: gridH, tile },
        side: { x: W - sideW - 8, y: topH + 8, w: sideW, h: H - topH - botH - 16 },
      };
    }

    function cellCenter(idx, lay) {
      const r = Math.floor(idx / COLS), c = idx % COLS;
      return { x: lay.grid.x + (c + 0.5) * lay.grid.tile, y: lay.grid.y + (r + 0.5) * lay.grid.tile };
    }

    function isMature(p) {
      return p.cropId >= 0 && p.age >= CROPS[p.cropId].days;
    }

    function harvestPlot(idx, lay) {
      const p = plots[idx];
      if (!isMature(p)) return false;
      const crop = CROPS[p.cropId];
      barn[crop.id] += 1;
      if (crop.regrow > 0) {
        p.age = crop.days - crop.regrow;
      } else {
        p.cropId = -1;
        p.age = 0;
      }
      const pos = cellCenter(idx, lay);
      spawnParticles(pos.x, pos.y, crop.color, 10);
      addToast(`+1 ${crop.name}`, pos.x, pos.y - 10, crop.color);
      ctx.audio.sfx('coin');
      return true;
    }

    function interactPlot(idx) {
      if (state !== 'playing' || idx < 0 || idx >= plots.length) return;
      const lay = getLayout();
      const p = plots[idx];
      const pos = cellCenter(idx, lay);

      // Instant harvest on mature crops regardless of selected tool (except sprinkler)
      if (isMature(p) && selectedTool !== 'sprinkler') {
        harvestPlot(idx, lay);
        return;
      }

      if (selectedTool === 'hoe') {
        if (p.sprinkler) { addToast('此处已有洒水器', pos.x, pos.y - 8, '#92400e'); return; }
        if (p.tilled) return;
        if (stamina < 1) { addToast('体力不足，请进入次日！', pos.x, pos.y - 8, '#dc2626'); ctx.audio.sfx('error'); return; }
        stamina -= 1;
        p.tilled = true;
        if (weather === 'rain') p.watered = true;
        spawnParticles(pos.x, pos.y, '#8d5524', 7);
        ctx.audio.sfx('click', 'wood');
        updateHud();
        return;
      }

      if (selectedTool === 'water') {
        const targets = [idx];
        if (upgradedCan) {
          const c = idx % COLS;
          if (c > 0) targets.push(idx - 1);
          if (c < COLS - 1) targets.push(idx + 1);
        }
        const needWater = targets.filter(i => plots[i].tilled && !plots[i].watered && !plots[i].sprinkler);
        if (!needWater.length) return;
        if (stamina < 1) { addToast('体力不足！', pos.x, pos.y - 8, '#dc2626'); ctx.audio.sfx('error'); return; }
        stamina -= 1;
        for (const ti of needWater) {
          plots[ti].watered = true;
          const tp = cellCenter(ti, lay);
          spawnParticles(tp.x, tp.y, '#38bdf8', 7);
        }
        ctx.audio.playTone(540, 0.08, 'sine', 0.2, 760);
        updateHud();
        return;
      }

      if (selectedTool === 'sprinkler') {
        if (p.sprinkler) return;
        if (p.cropId >= 0) { addToast('请放在空地上', pos.x, pos.y - 8, '#92400e'); return; }
        if (gold < 110) { addToast('金币不足 110G', pos.x, pos.y - 8, '#dc2626'); ctx.audio.sfx('error'); return; }
        gold -= 110;
        p.sprinkler = true;
        p.tilled = false;
        p.watered = false;
        // Immediately irrigate 3x3 tilled neighbors on placement!
        const r = Math.floor(idx / COLS), c = idx % COLS;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
              const np = plots[nr * COLS + nc];
              if (np.tilled) np.watered = true;
            }
          }
        }
        spawnParticles(pos.x, pos.y, '#0ea5e9', 14);
        addToast('自动洒水器就位!', pos.x, pos.y - 12, '#0f766e');
        ctx.audio.sfx('bell');
        ctx.reportScore(gold);
        updateHud();
        return;
      }

      // Seed planting
      const toolDef = TOOLS.find(t => t.id === selectedTool);
      if (toolDef && toolDef.cropId != null) {
        const crop = CROPS[toolDef.cropId];
        if (p.sprinkler || p.cropId >= 0) return;
        if (!p.tilled) { addToast('先用锄头开垦', pos.x, pos.y - 8, '#92400e'); ctx.audio.sfx('error'); return; }
        if (gold < crop.seedCost) { addToast(`需 ${crop.seedCost}G 买种子`, pos.x, pos.y - 8, '#dc2626'); ctx.audio.sfx('error'); return; }
        if (stamina < 1) { addToast('体力不足！', pos.x, pos.y - 8, '#dc2626'); ctx.audio.sfx('error'); return; }
        gold -= crop.seedCost;
        stamina -= 1;
        p.cropId = crop.id;
        p.age = 0;
        spawnParticles(pos.x, pos.y, '#65a30d', 6);
        ctx.audio.sfx('click', 'paper');
        updateHud();
      }
    }

    function sellCrop(cropId) {
      if (state !== 'playing') return;
      const qty = barn[cropId];
      if (qty <= 0) return;
      const earned = qty * prices[cropId];
      barn[cropId] = 0;
      gold += earned;
      ctx.reportScore(gold);
      ctx.audio.sfx('score', 'retro');
      const lay = getLayout();
      addToast(`+${earned}G`, lay.side.x + lay.side.w / 2, lay.side.y + 60 + cropId * 34, '#d97706');
      updateHud();
    }

    function sellAllBarn() {
      if (state !== 'playing') return;
      let total = 0;
      for (let i = 0; i < CROPS.length; i++) {
        if (barn[i] > 0) {
          total += barn[i] * prices[i];
          barn[i] = 0;
        }
      }
      if (total <= 0) return;
      gold += total;
      ctx.reportScore(gold);
      ctx.audio.sfx('win');
      const lay = getLayout();
      addToast(`大丰收 +${total}G!`, lay.side.x + lay.side.w / 2, lay.side.y + 42, '#d97706');
      updateHud();
    }

    function advanceDay() {
      if (state !== 'playing') return;
      ctx.audio.sfx('bell');
      dawnFade = 1.0;

      // Grow all watered crops
      for (const p of plots) {
        if (p.cropId >= 0 && p.watered) {
          p.age = Math.min(CROPS[p.cropId].days, p.age + 1);
        }
        p.watered = false;
      }

      day += 1;
      if (day > MAX_DAYS) {
        // Auto-liquidate remaining barn at closing autumn prices
        let liquid = 0;
        for (let i = 0; i < CROPS.length; i++) {
          liquid += barn[i] * prices[i];
          barn[i] = 0;
        }
        gold += liquid;
        state = 'ended';
        ctx.reportScore(gold);
        ctx.reportState(gold >= GOAL_GOLD ? 'won' : 'gameover');
        ctx.audio.sfx(gold >= GOAL_GOLD ? 'win' : 'lose');
        updateHud();
        return;
      }

      weather = nextWeather;
      nextWeather = Math.random() < 0.28 ? 'rain' : 'sunny';
      stamina = maxStamina;
      mealBoughtToday = false;
      rollMarketPrices();

      // Apply rain or automatic sprinklers for the new morning!
      const lay = getLayout();
      if (weather === 'rain') {
        for (const p of plots) if (p.tilled) p.watered = true;
        addToast('🌧 喜降甘霖，全田已自动浇灌!', lay.grid.x + lay.grid.w / 2, lay.grid.y - 6, '#0284c7');
      } else {
        for (let idx = 0; idx < plots.length; idx++) {
          if (!plots[idx].sprinkler) continue;
          const r = Math.floor(idx / COLS), c = idx % COLS;
          const spPos = cellCenter(idx, lay);
          spawnParticles(spPos.x, spPos.y, '#38bdf8', 10);
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
                const np = plots[nr * COLS + nc];
                if (np.tilled) np.watered = true;
              }
            }
          }
        }
      }
      updateHud();
    }

    function px(x, y, w, h, color) {
      g.fillStyle = color;
      g.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
    }

    function drawCropSprite(x, y, tile, cropId, age) {
      const crop = CROPS[cropId];
      const u = Math.max(2, Math.floor(tile / 12));
      const cx = Math.floor(x + tile / 2);
      const cy = Math.floor(y + tile / 2);
      const ratio = age / crop.days;

      if (ratio < 0.34) {
        // Tiny pixel sprout
        px(cx - u, cy + u, u * 2, u * 2, '#65a30d');
        px(cx - u * 2, cy, u * 2, u, '#84cc16');
        px(cx + u, cy, u, u, '#84cc16');
        return;
      }
      if (ratio < 0.99) {
        // Growing leafy stage
        px(cx - u * 2, cy - u, u * 4, u * 3, crop.leaf);
        px(cx - u * 3, cy - u * 2, u * 2, u * 2, '#84cc16');
        px(cx + u, cy - u * 2, u * 2, u * 2, '#84cc16');
        if (ratio >= 0.65) px(cx - u, cy + u, u * 2, u, crop.color);
        return;
      }

      // Mature sparkling pixel harvest!
      const bob = Math.round(Math.sin(elapsed * 5 + x) * 1.5);
      if (cropId === 0) {
        // Radish
        px(cx - u * 2, cy - u + bob, u * 4, u * 3, '#e11d48');
        px(cx - u, cy + u * 2 + bob, u * 2, u, '#fda4af');
        px(cx - u * 2, cy - u * 3 + bob, u * 4, u * 2, '#4d7c0f');
      } else if (cropId === 1) {
        // Strawberry bush with ruby berries
        px(cx - u * 3, cy - u * 2 + bob, u * 6, u * 4, '#15803d');
        px(cx - u * 2, cy - u + bob, u * 2, u * 2, '#ef4444');
        px(cx + u, cy + bob, u * 2, u * 2, '#dc2626');
        px(cx, cy - u * 2 + bob, u, u, '#fde047');
      } else if (cropId === 2) {
        // Tall golden corn
        px(cx - u, cy - u * 4 + bob, u * 2, u * 6, '#eab308');
        px(cx - u * 3, cy - u + bob, u * 2, u * 3, '#65a30d');
        px(cx + u, cy - u + bob, u * 2, u * 3, '#65a30d');
        px(cx, cy - u * 3 + bob, u, u * 2, '#fef08a');
      } else {
        // Chunky Golden Pumpkin
        px(cx - u * 3, cy - u * 2 + bob, u * 6, u * 5, '#d97706');
        px(cx - u * 2, cy - u * 2 + bob, u * 4, u * 5, '#f59e0b');
        px(cx - u, cy - u * 4 + bob, u * 2, u * 2, '#4d7c0f');
        px(cx - u, cy - u + bob, u, u * 2, '#fde68a');
      }

      // Ready sparkle pixel
      if (Math.floor(elapsed * 4 + x) % 2 === 0) {
        px(cx + u * 3, cy - u * 4, u, u, '#fef08a');
      }
    }

    function drawSprinkler(x, y, tile) {
      const u = Math.max(2, Math.floor(tile / 12));
      const cx = Math.floor(x + tile / 2);
      const cy = Math.floor(y + tile / 2);
      px(cx - u * 2, cy - u * 2, u * 4, u * 4, '#475569');
      px(cx - u, cy - u, u * 2, u * 2, '#d97706');
      // Spinning nozzle cross
      const phase = Math.floor(elapsed * 6) % 2;
      if (phase === 0) {
        px(cx - u * 3, cy - u * 0.5, u * 6, u, '#38bdf8');
        px(cx - u * 0.5, cy - u * 3, u, u * 6, '#38bdf8');
      } else {
        px(cx - u * 2, cy - u * 2, u, u, '#7dd3fc');
        px(cx + u, cy - u * 2, u, u, '#7dd3fc');
        px(cx - u * 2, cy + u, u, u, '#7dd3fc');
        px(cx + u, cy + u, u, u, '#7dd3fc');
      }
    }

    function draw() {
      hitZones = [];
      const lay = getLayout();
      const season = SEASONS[getSeasonIdx()];

      // Meadow pixel background
      g.fillStyle = season.grass;
      g.fillRect(0, 0, W, H);

      // Subtle checkerboard pixel meadow tufts
      const bgTile = 24;
      g.fillStyle = season.grass2;
      for (let y = lay.topH; y < H - lay.botH; y += bgTile) {
        for (let x = 0; x < W - lay.sideW; x += bgTile) {
          if (((x / bgTile + y / bgTile) | 0) % 2 === 0) g.fillRect(x, y, bgTile, bgTile);
        }
      }

      // Rustic wooden fence border around the 6x4 farm plots
      const { x: gx, y: gy, w: gw, h: gh, tile } = lay.grid;
      px(gx - 12, gy - 12, gw + 24, gh + 24, '#78350f');
      px(gx - 8, gy - 8, gw + 16, gh + 16, '#b45309');
      px(gx - 4, gy - 4, gw + 8, gh + 8, '#5c3a1e');

      // Draw 24 farm plots
      for (let i = 0; i < plots.length; i++) {
        const p = plots[i];
        const r = Math.floor(i / COLS), c = i % COLS;
        const tx = gx + c * tile;
        const ty = gy + r * tile;
        const pad = 2;

        if (p.tilled) {
          px(tx + pad, ty + pad, tile - pad * 2, tile - pad * 2, p.watered ? '#4a2c14' : '#8d5524');
          // Pixel soil furrows
          const furColor = p.watered ? '#38200d' : '#734219';
          for (let fy = 6; fy < tile - 6; fy += 8) {
            px(tx + 5, ty + fy, tile - 10, 2, furColor);
          }
        } else {
          px(tx + pad, ty + pad, tile - pad * 2, tile - pad * 2, (r + c) % 2 === 0 ? season.grass : season.grass2);
          // Tiny wildflower dot
          if (p.deco > 0.65 && !p.sprinkler) {
            px(tx + Math.floor(tile * 0.25), ty + Math.floor(tile * 0.3), 4, 4, season.accent);
            px(tx + Math.floor(tile * 0.25) + 1, ty + Math.floor(tile * 0.3) + 1, 2, 2, '#fef08a');
          }
        }

        if (p.sprinkler) drawSprinkler(tx, ty, tile);
        else if (p.cropId >= 0) {
          drawCropSprite(tx, ty, tile, p.cropId, p.age);
          // Small pixel growth progress pips at bottom of plot
          const need = CROPS[p.cropId].days;
          const bw = Math.floor((tile - 10) / need);
          for (let k = 0; k < need; k++) {
            px(tx + 5 + k * bw, ty + tile - 6, Math.max(2, bw - 2), 3, k < p.age ? '#84cc16' : 'rgba(0,0,0,0.35)');
          }
        }
      }

      // Hover preview (3x3 irrigation zone when Sprinkler selected, or 3-wide for upgraded water can)
      if (hoverCell >= 0 && state === 'playing') {
        const hr = Math.floor(hoverCell / COLS), hc = hoverCell % COLS;
        const previewCells = [hoverCell];
        if (selectedTool === 'sprinkler') {
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const nr = hr + dr, nc = hc + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) previewCells.push(nr * COLS + nc);
          }
        } else if (selectedTool === 'water' && upgradedCan) {
          if (hc > 0) previewCells.push(hoverCell - 1);
          if (hc < COLS - 1) previewCells.push(hoverCell + 1);
        }
        g.save();
        g.strokeStyle = selectedTool === 'sprinkler' ? '#0ea5e9' : '#fef08a';
        g.lineWidth = 2.5;
        for (const ci of new Set(previewCells)) {
          const r = Math.floor(ci / COLS), c = ci % COLS;
          g.strokeRect(gx + c * tile + 2, gy + r * tile + 2, tile - 4, tile - 4);
        }
        g.restore();
      }

      // Ambient weather particles (raindrops / drifting autumn leaves / spring petals)
      for (const a of ambient) {
        const ax = a.x * (W - lay.sideW);
        const ay = lay.topH + a.y * (H - lay.topH - lay.botH);
        if (weather === 'rain') {
          px(ax, ay, 2, 9, 'rgba(56, 189, 248, 0.55)');
        } else {
          px(ax, ay, a.sz, a.sz, getSeasonIdx() === 2 ? 'rgba(217,119,6,0.55)' : 'rgba(255,255,255,0.55)');
        }
      }

      // Top wooden sign HUD
      px(0, 0, W, lay.topH, '#4a2c14');
      px(0, lay.topH - 3, W, 3, '#d97706');
      g.fillStyle = '#fef3c7';
      g.font = '800 14px system-ui, sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const dayInS = ((day - 1) % 7) + 1;
      g.fillText(`${season.name}季 第${dayInS}/7天 (${day}/${MAX_DAYS}) · ${weather === 'rain' ? '🌧雨天' : '☀晴'} · 明:${nextWeather === 'rain' ? '🌧雨' : '☀晴'}`, 12, lay.topH / 2);

      g.textAlign = 'right';
      g.fillStyle = '#fde047';
      g.fillText(`💰 ${gold}G / ${GOAL_GOLD}G   ⚡体力 ${stamina}/${maxStamina}`, W - 14, lay.topH / 2);

      // Right wooden Market & Barn Noticeboard
      const s = lay.side;
      px(s.x, s.y, s.w, s.h, '#fef9e7');
      g.strokeStyle = '#78350f';
      g.lineWidth = 3;
      g.strokeRect(s.x + 1.5, s.y + 1.5, s.w - 3, s.h - 3);
      px(s.x + 3, s.y + 3, s.w - 6, 26, '#92400e');
      g.fillStyle = '#fef3c7';
      g.font = '800 12px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('农贸集市行情 · 粮仓', s.x + s.w / 2, s.y + 16);

      // 4 Crop rows with live price trend & Sell button
      let ry = s.y + 36;
      const rowH = Math.min(36, Math.floor((s.h - 148) / 4));
      for (let i = 0; i < CROPS.length; i++) {
        const crop = CROPS[i];
        const m = priceMults[i];
        const tag = m >= 1.2 ? '▲高价' : m <= 0.9 ? '▼低' : '●平';
        const tagCol = m >= 1.2 ? '#dc2626' : m <= 0.9 ? '#64748b' : '#4d7c0f';

        px(s.x + 8, ry + 5, 10, 10, crop.color);
        g.fillStyle = '#292524';
        g.font = '700 11px system-ui, sans-serif';
        g.textAlign = 'left';
        g.fillText(`${crop.name} ×${barn[i]}`, s.x + 22, ry + 9);
        g.fillStyle = tagCol;
        g.font = '700 10px system-ui, sans-serif';
        g.fillText(`${prices[i]}G ${tag}`, s.x + 22, ry + 23);

        const bx = s.x + s.w - 54, by = ry + 4, bw = 46, bh = 22;
        const canSell = barn[i] > 0;
        px(bx, by, bw, bh, canSell ? '#d97706' : '#d6d3d1');
        g.fillStyle = canSell ? '#ffffff' : '#78716c';
        g.font = '700 11px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('卖出', bx + bw / 2, by + bh / 2 + 0.5);
        if (canSell) hitZones.push({ type: 'sell', cropId: i, x: bx, y: by, w: bw, h: bh });

        ry += Math.max(30, rowH);
      }

      // Action buttons inside side panel: Sell All, Upgrades, Next Day
      const btnW = s.w - 16;
      const hasStock = barn.some(v => v > 0);
      const bSellAll = { type: 'sellAll', x: s.x + 8, y: s.y + s.h - 110, w: btnW, h: 26 };
      px(bSellAll.x, bSellAll.y, bSellAll.w, bSellAll.h, hasStock ? '#4d7c0f' : '#cbd5e1');
      g.fillStyle = hasStock ? '#ffffff' : '#64748b';
      g.font = '700 11px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('全部抛售入账', bSellAll.x + btnW / 2, bSellAll.y + 13.5);
      if (hasStock) hitZones.push(bSellAll);

      // Upgrade can or buy stamina meal
      const halfW = Math.floor((btnW - 6) / 2);
      const bUpCan = { type: 'upgradeCan', x: s.x + 8, y: s.y + s.h - 78, w: halfW, h: 28 };
      px(bUpCan.x, bUpCan.y, bUpCan.w, bUpCan.h, upgradedCan ? '#a3e635' : gold >= 100 ? '#0284c7' : '#d6d3d1');
      g.fillStyle = upgradedCan ? '#1a2e05' : gold >= 100 ? '#ffffff' : '#78716c';
      g.font = '700 10px system-ui, sans-serif';
      g.fillText(upgradedCan ? '✓宽口水壶' : '铜壶100G', bUpCan.x + halfW / 2, bUpCan.y + 14.5);
      if (!upgradedCan) hitZones.push(bUpCan);

      const bMeal = { type: 'meal', x: s.x + 14 + halfW, y: s.y + s.h - 78, w: halfW, h: 28 };
      px(bMeal.x, bMeal.y, bMeal.w, bMeal.h, !mealBoughtToday && gold >= 30 ? '#ea580c' : '#d6d3d1');
      g.fillStyle = !mealBoughtToday && gold >= 30 ? '#ffffff' : '#78716c';
      g.fillText(mealBoughtToday ? '已进餐' : '便当30G+8⚡', bMeal.x + halfW / 2, bMeal.y + 14.5);
      if (!mealBoughtToday) hitZones.push(bMeal);

      const bNext = { type: 'nextDay', x: s.x + 8, y: s.y + s.h - 42, w: btnW, h: 34 };
      px(bNext.x, bNext.y, bNext.w, bNext.h, '#92400e');
      px(bNext.x + 2, bNext.y + 2, bNext.w - 4, bNext.h - 6, '#d97706');
      g.fillStyle = '#ffffff';
      g.font = '800 13px system-ui, sans-serif';
      g.fillText(day >= MAX_DAYS ? '入冬结算 →' : '结束本日 → (空格)', bNext.x + btnW / 2, bNext.y + 17);
      hitZones.push(bNext);

      // Bottom Pixel Toolbar
      const barY = H - lay.botH;
      px(0, barY, W, lay.botH, '#4a2c14');
      px(0, barY, W, 3, '#b45309');
      const slotW = Math.min(108, Math.floor((W - 24) / TOOLS.length) - 6);
      const totalBarW = TOOLS.length * (slotW + 6) - 6;
      let tx = Math.floor((W - totalBarW) / 2);

      for (const t of TOOLS) {
        const active = selectedTool === t.id;
        const ty = barY + (active ? 6 : 10);
        const th = lay.botH - (active ? 12 : 16);
        px(tx, ty, slotW, th, active ? '#fef08a' : '#78350f');
        px(tx + 2, ty + 2, slotW - 4, th - 4, active ? '#fef9e7' : '#5c3a1e');
        px(tx + 5, ty + 6, 8, 8, t.color);

        g.fillStyle = active ? '#292524' : '#fef3c7';
        g.font = '800 11px system-ui, sans-serif';
        g.textAlign = 'left';
        g.fillText(`${t.key}.${t.label}`, tx + 16, ty + 11);
        g.fillStyle = active ? '#92400e' : '#d6c7a9';
        g.font = '600 10px system-ui, sans-serif';
        g.fillText(t.sub, tx + 6, ty + th - 11);

        hitZones.push({ type: 'tool', id: t.id, x: tx, y: barY + 4, w: slotW, h: lay.botH - 8 });
        tx += slotW + 6;
      }

      // Particles & Toasts
      for (const p of particles) {
        g.save();
        g.globalAlpha = Math.max(0, p.life / p.maxLife);
        px(p.x, p.y, p.sz, p.sz, p.color);
        g.restore();
      }
      for (const t of toasts) {
        g.save();
        g.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.4);
        g.font = '800 12px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillStyle = '#ffffff';
        g.fillText(t.text, t.x + 1, t.y + 1);
        g.fillStyle = t.color;
        g.fillText(t.text, t.x, t.y);
        g.restore();
      }

      // Dawn transition veil
      if (dawnFade > 0) {
        g.fillStyle = `rgba(28, 25, 23, ${dawnFade * 0.55})`;
        g.fillRect(0, 0, W, H);
      }

      // Winter Settlement Modal
      if (state === 'ended') {
        g.fillStyle = 'rgba(28, 25, 23, 0.68)';
        g.fillRect(0, 0, W, H);
        const mw = Math.min(350, W - 36), mh = 196;
        const mx = (W - mw) / 2, my = (H - mh) / 2;
        px(mx, my, mw, mh, '#fef9e7');
        g.strokeStyle = '#d97706';
        g.lineWidth = 4;
        g.strokeRect(mx, my, mw, mh);

        const won = gold >= GOAL_GOLD;
        g.textAlign = 'center';
        g.fillStyle = won ? '#4d7c0f' : '#92400e';
        g.font = '800 22px system-ui, sans-serif';
        g.fillText(won ? '🌾 丰收致富 · 暖冬通关！' : '❄ 初雪降临 · 农场结算', W / 2, my + 42);

        g.fillStyle = '#292524';
        g.font = '700 15px system-ui, sans-serif';
        g.fillText(`入冬总资产：${gold}G  (目标 ${GOAL_GOLD}G)`, W / 2, my + 82);
        g.fillStyle = '#78716c';
        g.font = '600 12px system-ui, sans-serif';
        g.fillText(`历史最高：${Math.max(gold, ctx.getBestScore() || 0)}G · 善用洒水器与高价抛售！`, W / 2, my + 110);

        const rb = { type: 'restart', x: W / 2 - 74, y: my + 136, w: 148, h: 38 };
        px(rb.x, rb.y, rb.w, rb.h, '#4d7c0f');
        g.fillStyle = '#ffffff';
        g.font = '800 14px system-ui, sans-serif';
        g.fillText('开启新一年春耕', W / 2, rb.y + 20);
        hitZones.push(rb);
      }
    }

    function update(dt) {
      elapsed += dt;
      dawnFade = Math.max(0, dawnFade - dt * 2.2);

      for (const a of ambient) {
        a.y += (weather === 'rain' ? a.sp * 14 : a.sp * 1.4) * dt;
        a.x += (weather === 'rain' ? -0.04 : Math.sin(elapsed + a.ph) * 0.015) * dt;
        if (a.y > 1) { a.y = 0; a.x = Math.random(); }
        if (a.x < 0) a.x = 1;
        if (a.x > 1) a.x = 0;
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = toasts.length - 1; i >= 0; i--) {
        toasts[i].life -= dt;
        toasts[i].y -= dt * 24;
        if (toasts[i].life <= 0) toasts.splice(i, 1);
      }
    }

    function gridCellAt(mx, my) {
      const { grid } = getLayout();
      if (mx < grid.x || my < grid.y || mx >= grid.x + grid.w || my >= grid.y + grid.h) return -1;
      const c = Math.floor((mx - grid.x) / grid.tile);
      const r = Math.floor((my - grid.y) / grid.tile);
      return r * COLS + c;
    }

    function pointerPos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    const onPointerDown = (e) => {
      const p = pointerPos(e);
      for (const z of hitZones) {
        if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) {
          if (z.type === 'tool') { selectedTool = z.id; ctx.audio.sfx('click', 'wood'); }
          else if (z.type === 'sell') sellCrop(z.cropId);
          else if (z.type === 'sellAll') sellAllBarn();
          else if (z.type === 'nextDay') advanceDay();
          else if (z.type === 'restart') initGame();
          else if (z.type === 'upgradeCan' && gold >= 100 && !upgradedCan) {
            gold -= 100; upgradedCan = true; ctx.audio.sfx('win');
            addToast('铜水壶升级：单次浇3格!', p.x, p.y - 10, '#0284c7'); updateHud();
          } else if (z.type === 'meal' && gold >= 30 && !mealBoughtToday) {
            gold -= 30; stamina = Math.min(maxStamina + 8, stamina + 8); mealBoughtToday = true;
            ctx.audio.sfx('coin'); addToast('体力 +8!', p.x, p.y - 10, '#ea580c'); updateHud();
          }
          return;
        }
      }
      const cell = gridCellAt(p.x, p.y);
      if (cell >= 0) {
        dragging = true;
        lastDragCell = cell;
        interactPlot(cell);
      }
    };

    const onPointerMove = (e) => {
      const p = pointerPos(e);
      const cell = gridCellAt(p.x, p.y);
      hoverCell = cell;
      const overBtn = hitZones.some(z => p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h);
      canvas.style.cursor = cell >= 0 || overBtn ? 'pointer' : 'default';
      if (dragging && cell >= 0 && cell !== lastDragCell && selectedTool !== 'sprinkler') {
        lastDragCell = cell;
        interactPlot(cell);
      }
    };

    const onPointerUp = () => { dragging = false; lastDragCell = -1; };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (state === 'playing') advanceDay();
        else initGame();
      } else if (e.key >= '1' && e.key <= '7') {
        selectedTool = TOOLS[Number(e.key) - 1].id;
        ctx.audio.sfx('click', 'wood');
      }
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    initGame();
    ctx.raf((dt) => {
      update(dt);
      draw();
    });

    return {
      restart() {
        initGame();
      },
      destroy() {
        container.innerHTML = '';
      },
    };
  },
};
