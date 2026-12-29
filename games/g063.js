// g063: 微缩沙盘城市 (Pocket Toy City)
// 彩色建筑模型沙盘 | 2.5D 等距邻接协同城市规划

const GRID = 6;

const BUILDINGS = [
  { id: 'house', name: '住宅', key: '1', base: 4, color: '#ef476f', side: '#c93358', roof: '#ff7597', desc: '邻公园+6 邻集市+5 邻工厂-5' },
  { id: 'park',  name: '公园', key: '2', base: 3, color: '#06d6a0', side: '#05a67c', roof: '#5ce8c0', desc: '邻住宅+5 邻水域+4 邻工厂-3' },
  { id: 'market',name: '集市', key: '3', base: 5, color: '#f4a261', side: '#d47e3c', roof: '#ffd166', desc: '邻住宅+6 邻港口+7 邻集市-4' },
  { id: 'factory',name:'工厂', key: '4', base: 8, color: '#455a64', side: '#2b3a42', roof: '#78909c', desc: '邻港口+8 邻工厂+4 邻住宅-6' },
  { id: 'port',  name: '港口', key: '5', base: 7, color: '#118ab2', side: '#0b6685', roof: '#4cc9f0', desc: '仅限临水 邻集市+6 邻工厂+7' },
];

const BMAP = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

// Directed adjacency matrix: SYNERGY[placed][neighbor]
const SYNERGY = {
  house:   { park: 6, market: 5, house: 2, factory: -5, port: 2, water: 2, tree: 3 },
  park:    { house: 5, water: 4, park: 3, factory: -3, tree: 4, market: 2 },
  market:  { house: 6, port: 7, market: -4, park: 2, factory: 1 },
  factory: { port: 8, factory: 4, house: -6, park: -3, market: 1 },
  port:    { water: 4, market: 6, factory: 7, port: -3, house: 2 },
};

const MILESTONES = [
  { score: 45,  title: '海滨小镇', bonus: { house: 2, park: 1, market: 1, factory: 1, port: 1 } },
  { score: 110, title: '活力新城', bonus: { house: 2, park: 2, market: 2, factory: 1, port: 1 } },
  { score: 190, title: '繁荣都市', bonus: { house: 2, park: 2, market: 1, factory: 2, port: 1 } },
  { score: 280, title: '花园大都会', bonus: { house: 2, park: 2, market: 2, factory: 1, port: 2 } },
  { score: 390, title: '传奇模范城', bonus: { house: 2, park: 2, market: 2, factory: 2, port: 1 } },
];

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export default {
  id: 'g063',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.background = '#eef6f0';
    container.style.fontFamily = '"PingFang SC", "Noto Sans SC", system-ui, sans-serif';
    container.style.userSelect = 'none';

    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    let W = view.w, H = view.h;

    // Minimalist architectural model HUD overlay
    const ui = document.createElement('div');
    ui.style.cssText = 'position:absolute;inset:0;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;padding:12px 14px;';
    ui.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
        <div style="background:rgba(255,255,255,0.92);border:1.5px solid #d5e5da;border-radius:12px;padding:8px 13px;box-shadow:0 4px 14px rgba(17,138,178,0.08);min-width:175px;">
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;">
            <span style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#118ab2;">微缩沙盘城市</span>
            <span id="g63-tier" style="font-size:11px;font-weight:700;color:#ef476f;">雏形村落</span>
          </div>
          <div style="display:flex;align-items:baseline;gap:8px;margin-top:2px;">
            <span id="g63-score" style="font-size:24px;font-weight:800;color:#073b4c;line-height:1.1;">0</span>
            <span id="g63-goal" style="font-size:11px;color:#5c7a72;">下阶 45</span>
          </div>
          <div style="height:5px;background:#e2eee6;border-radius:99px;margin-top:5px;overflow:hidden;">
            <div id="g63-bar" style="height:100%;width:0%;background:linear-gradient(90deg,#118ab2,#06d6a0);transition:width .25s;"></div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">
          <div id="g63-tip" style="background:rgba(255,255,255,0.92);border:1.5px solid #d5e5da;border-radius:10px;padding:6px 11px;font-size:12px;color:#073b4c;box-shadow:0 4px 12px rgba(0,0,0,0.05);max-width:260px;text-align:right;">
            选择下方模型点击空地建造
          </div>
          <div style="display:flex;gap:6px;pointer-events:auto;">
            <button id="g63-demo" style="background:#fff;border:1.5px solid #cbd5e1;color:#475569;border-radius:8px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;">拆除 (<span id="g63-democ">2</span>)</button>
            <button id="g63-new" style="background:#073b4c;border:none;color:#eef6f0;border-radius:8px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;">新沙盘</button>
          </div>
        </div>
      </div>
      <div id="g63-dock" style="pointer-events:auto;align-self:center;display:flex;gap:7px;flex-wrap:wrap;justify-content:center;background:rgba(255,255,255,0.94);border:1.5px solid #d5e5da;border-radius:14px;padding:7px 10px;box-shadow:0 8px 24px rgba(7,59,76,0.10);"></div>
    `;
    container.appendChild(ui);

    // End/Milestone banner
    const toast = document.createElement('div');
    toast.style.cssText = 'position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(0.9);pointer-events:none;opacity:0;transition:all .28s;background:#073b4c;color:#eef6f0;padding:8px 18px;border-radius:99px;font-size:13px;font-weight:700;box-shadow:0 8px 24px rgba(7,59,76,0.22);z-index:5;white-space:nowrap;';
    container.appendChild(toast);

    const endCard = document.createElement('div');
    endCard.style.cssText = 'position:absolute;inset:0;display:none;place-items:center;background:rgba(238,246,240,0.72);backdrop-filter:blur(4px);z-index:8;';
    container.appendChild(endCard);

    const els = {
      score: ui.querySelector('#g63-score'),
      tier: ui.querySelector('#g63-tier'),
      goal: ui.querySelector('#g63-goal'),
      bar: ui.querySelector('#g63-bar'),
      tip: ui.querySelector('#g63-tip'),
      dock: ui.querySelector('#g63-dock'),
      demoBtn: ui.querySelector('#g63-demo'),
      demoC: ui.querySelector('#g63-democ'),
      newBtn: ui.querySelector('#g63-new'),
    };

    // Game state
    let grid = [];
    let stock = {};
    let selected = 'house';
    let demolishMode = false;
    let demolishLeft = 2;
    let score = 0;
    let milestoneIdx = 0;
    let wonSent = false;
    let ended = false;
    let hovered = null;
    let popups = [];
    let smokes = [];
    let boats = [];
    let toastTimer = 0;
    let mapSeed = 1;

    // Isometric projection helpers
    let iso = { tw: 64, th: 34, ox: 0, oy: 0 };
    function updateLayout() {
      const s = view.resize();
      W = s.w; H = s.h;
      const availW = W - 40;
      const availH = H - 185;
      const tw = ctx.utils.clamp(Math.min(availW / GRID, availH / (GRID * 0.56)), 42, 86);
      iso = {
        tw,
        th: tw * 0.52,
        ox: W * 0.5,
        oy: Math.max(96, H * 0.5 - (GRID * tw * 0.52) * 0.52),
      };
    }

    function gridToScreen(r, c) {
      return {
        x: iso.ox + (c - r) * (iso.tw * 0.5),
        y: iso.oy + (c + r) * (iso.th * 0.5),
      };
    }

    function screenToGrid(mx, my) {
      const dx = mx - iso.ox;
      const dy = my - iso.oy;
      const c = Math.floor((dx / (iso.tw * 0.5) + dy / (iso.th * 0.5)) * 0.5);
      const r = Math.floor((dy / (iso.th * 0.5) - dx / (iso.tw * 0.5)) * 0.5);
      if (r >= 0 && r < GRID && c >= 0 && c < GRID) return { r, c };
      return null;
    }

    function isAdjacentTo(r, c, kind) {
      return DIRS.some(([dr, dc]) => {
        const nr = r + dr, nc = c + dc;
        return nr >= 0 && nr < GRID && nc >= 0 && nc < GRID && grid[nr][nc].type === kind;
      });
    }

    function evaluatePlacement(r, c, type) {
      const tile = grid[r][c];
      if (tile.type !== 'empty') return { ok: false, reason: '该地块已有地貌或建筑', delta: 0, links: [] };
      if (type === 'port' && !isAdjacentTo(r, c, 'water')) {
        return { ok: false, reason: '港口必须建在临水地块', delta: 0, links: [] };
      }
      const b = BMAP[type];
      let delta = b.base;
      const links = [];
      const rules = SYNERGY[type] || {};
      for (const [dr, dc] of DIRS) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= GRID || nc < 0 || nc >= GRID) continue;
        const nType = grid[nr][nc].type;
        if (nType === 'empty') continue;
        let pts = rules[nType] || 0;
        // Symmetrical reaction if neighbor is a placed building
        if (SYNERGY[nType] && SYNERGY[nType][type]) {
          pts += Math.round(SYNERGY[nType][type] * 0.5);
        }
        if (pts !== 0) {
          delta += pts;
          links.push({ r: nr, c: nc, pts, nType });
        }
      }
      return { ok: true, delta, links };
    }

    function showToast(msg) {
      toast.textContent = msg;
      toast.style.opacity = '1';
      toast.style.transform = 'translate(-50%,-50%) scale(1)';
      toastTimer = 2.2;
    }

    function buildDock() {
      els.dock.innerHTML = '';
      for (const b of BUILDINGS) {
        const count = stock[b.id] || 0;
        const active = !demolishMode && selected === b.id;
        const btn = document.createElement('button');
        btn.style.cssText = `
          display:flex;align-items:center;gap:7px;padding:6px 11px;border-radius:10px;cursor:pointer;
          border:2px solid ${active ? b.color : '#e2ece5'};
          background:${active ? '#f8fcf9' : '#ffffff'};
          opacity:${count > 0 ? 1 : 0.45};
          transform:${active ? 'translateY(-2px)' : 'none'};
          box-shadow:${active ? `0 4px 12px ${b.color}33` : 'none'};
          transition:all .15s;
        `;
        btn.innerHTML = `
          <span style="width:14px;height:14px;border-radius:4px;background:${b.color};border-bottom:3px solid ${b.side};display:inline-block;flex-shrink:0;"></span>
          <span style="text-align:left;line-height:1.15;">
            <div style="font-size:12px;font-weight:800;color:#073b4c;">${b.name} <span style="font-size:10px;color:#64748b;">[${b.key}]</span></div>
            <div style="font-size:10px;color:#64748b;">余 ${count}</div>
          </span>
        `;
        btn.onclick = () => {
          demolishMode = false;
          selected = b.id;
          ctx.audio.sfx('click', 'wood');
          refreshUI();
        };
        els.dock.appendChild(btn);
      }
    }

    function refreshUI() {
      els.score.textContent = String(score);
      els.demoC.textContent = String(demolishLeft);
      els.demoBtn.style.borderColor = demolishMode ? '#ef476f' : '#cbd5e1';
      els.demoBtn.style.color = demolishMode ? '#ef476f' : '#475569';
      els.demoBtn.style.background = demolishMode ? '#fff1f4' : '#fff';

      const prevGoal = milestoneIdx > 0 ? MILESTONES[milestoneIdx - 1].score : 0;
      const next = MILESTONES[milestoneIdx];
      els.tier.textContent = milestoneIdx === 0 ? '雏形村落' : MILESTONES[milestoneIdx - 1].title;
      if (next) {
        els.goal.textContent = `下阶 ${next.score} (${next.title})`;
        const pct = ctx.utils.clamp((score - prevGoal) / (next.score - prevGoal), 0, 1) * 100;
        els.bar.style.width = `${pct}%`;
      } else {
        els.goal.textContent = '最高阶 · 自由拓展';
        els.bar.style.width = '100%';
      }

      if (demolishMode) {
        els.tip.textContent = '拆除模式：点击已建建筑移除（不扣分）';
      } else {
        const b = BMAP[selected];
        els.tip.textContent = `${b.name}(+${b.base})：${b.desc}`;
      }

      const totalStock = Object.values(stock).reduce((a, v) => a + v, 0);
      ctx.setHudInfo(`建筑余量 ${totalStock} · ${els.tier.textContent}`);
      buildDock();
    }

    function generateMap() {
      const rng = ctx.utils.createSeededRng(Date.now() ^ (mapSeed++ * 9973));
      grid = Array.from({ length: GRID }, (_, r) =>
        Array.from({ length: GRID }, (_, c) => ({
          r, c, type: 'empty', buildAnim: 0, scoreEarned: 0,
        }))
      );
      // Create a coastal river edge along row 5 or col 5 with natural bend
      const coastalEdge = rng() < 0.5;
      const waterCount = 6 + Math.floor(rng() * 2);
      if (coastalEdge) {
        for (let c = 0; c < GRID; c++) grid[GRID - 1][c].type = 'water';
        grid[GRID - 2][GRID - 1].type = 'water';
        if (waterCount > 7) grid[GRID - 2][GRID - 2].type = 'water';
      } else {
        for (let r = 0; r < GRID; r++) grid[r][GRID - 1].type = 'water';
        grid[GRID - 1][GRID - 2].type = 'water';
        if (waterCount > 7) grid[0][GRID - 2].type = 'water';
      }
      // Place 3 scenic evergreen groves
      let trees = 0, tries = 0;
      while (trees < 3 && tries++ < 40) {
        const r = Math.floor(rng() * (GRID - 1));
        const c = Math.floor(rng() * (GRID - 1));
        if (grid[r][c].type === 'empty') {
          grid[r][c].type = 'tree';
          trees++;
        }
      }
      // Boats on water tiles
      boats = [];
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          if (grid[r][c].type === 'water' && boats.length < 2 && rng() < 0.35) {
            boats.push({ r, c, phase: rng() * Math.PI * 2 });
          }
        }
      }
    }

    function checkEndCondition() {
      const hasEmpty = grid.some(row => row.some(t => t.type === 'empty'));
      const totalStock = Object.values(stock).reduce((a, v) => a + v, 0);
      // Also check if only ports remain and no coastal empty tiles
      const hasCoastal = grid.some((row, r) => row.some((t, c) => t.type === 'empty' && isAdjacentTo(r, c, 'water')));
      const playableStock = BUILDINGS.reduce((sum, b) => {
        if (b.id === 'port' && !hasCoastal) return sum;
        return sum + (stock[b.id] || 0);
      }, 0);

      if (!hasEmpty || totalStock <= 0 || playableStock <= 0) {
        ended = true;
        const rank = score >= 320 ? 'S · 奇迹大都会' : score >= 210 ? 'A · 模范花园城' : score >= 130 ? 'B · 宜居新城' : 'C · 温馨小镇';
        if (score >= 190 && !wonSent) {
          wonSent = true;
          ctx.reportState('won');
        } else if (!wonSent) {
          ctx.reportState('gameover');
        }
        ctx.audio.sfx(score >= 190 ? 'win' : 'bell');
        endCard.style.display = 'grid';
        endCard.innerHTML = `
          <div style="background:#fff;border:2px solid #118ab2;border-radius:18px;padding:22px 28px;text-align:center;box-shadow:0 16px 40px rgba(7,59,76,0.16);max-width:320px;">
            <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;color:#118ab2;">沙盘竣工评估</div>
            <div style="font-size:28px;font-weight:900;color:#073b4c;margin:6px 0 2px;">${score} 分</div>
            <div style="font-size:15px;font-weight:800;color:#ef476f;margin-bottom:10px;">${rank}</div>
            <div style="font-size:12px;color:#64748b;margin-bottom:16px;">历史最佳：${ctx.getBestScore()} 分</div>
            <button id="g63-again" style="background:#ef476f;color:#fff;border:none;border-radius:10px;padding:9px 22px;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 12px rgba(239,71,111,0.3);">规划新沙盘</button>
          </div>
        `;
        endCard.querySelector('#g63-again').onclick = () => restart();
      }
    }

    function placeAt(r, c) {
      if (ended) return;
      const tile = grid[r][c];
      if (demolishMode) {
        if (BMAP[tile.type] && demolishLeft > 0) {
          tile.type = 'empty';
          tile.buildAnim = 0;
          demolishLeft--;
          demolishMode = false;
          ctx.audio.sfx('hit', 'wood');
          const p = gridToScreen(r, c);
          popups.push({ x: p.x, y: p.y - 10, text: '已拆除', color: '#64748b', life: 1 });
          refreshUI();
        } else {
          ctx.audio.sfx('error');
        }
        return;
      }

      if ((stock[selected] || 0) <= 0) {
        ctx.audio.sfx('error');
        showToast(`${BMAP[selected].name} 库存不足`);
        return;
      }

      const ev = evaluatePlacement(r, c, selected);
      if (!ev.ok) {
        ctx.audio.sfx('error');
        showToast(ev.reason);
        return;
      }

      tile.type = selected;
      tile.buildAnim = 1;
      tile.scoreEarned = ev.delta;
      stock[selected]--;
      score = Math.max(0, score + ev.delta);
      ctx.reportScore(score);

      const p = gridToScreen(r, c);
      popups.push({
        x: p.x,
        y: p.y - 16,
        text: `${ev.delta >= 0 ? '+' : ''}${ev.delta}`,
        color: ev.delta >= 12 ? '#059669' : ev.delta >= 0 ? '#118ab2' : '#ef476f',
        life: 1.2,
      });
      ctx.audio.sfx(ev.delta >= 12 ? 'score' : 'click', 'wood');

      // Check milestones
      while (milestoneIdx < MILESTONES.length && score >= MILESTONES[milestoneIdx].score) {
        const m = MILESTONES[milestoneIdx++];
        for (const [k, v] of Object.entries(m.bonus)) stock[k] = (stock[k] || 0) + v;
        showToast(`晋升「${m.title}」！获建筑补给包`);
        ctx.audio.sfx('win');
        if (milestoneIdx >= 3 && !wonSent) {
          wonSent = true;
          ctx.reportState('won');
        }
      }

      // Auto-switch if current stock ran out
      if (stock[selected] <= 0) {
        const nextAvail = BUILDINGS.find(b => (stock[b.id] || 0) > 0);
        if (nextAvail) selected = nextAvail.id;
      }

      refreshUI();
      checkEndCondition();
    }

    // Drawing helpers for crisp 3D architectural scale models
    function drawDiamond(cx, cy, tw, th, fill, stroke) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + tw * 0.5, cy + th * 0.5);
      g.lineTo(cx, cy + th);
      g.lineTo(cx - tw * 0.5, cy + th * 0.5);
      g.closePath();
      if (fill) { g.fillStyle = fill; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); }
    }

    function drawBox(cx, cy, bw, bh, h, topCol, leftCol, rightCol) {
      const hw = bw * 0.5, hh = bh * 0.5;
      // Left face
      g.fillStyle = leftCol;
      g.beginPath();
      g.moveTo(cx - hw, cy + hh - h);
      g.lineTo(cx, cy + bh - h);
      g.lineTo(cx, cy + bh);
      g.lineTo(cx - hw, cy + hh);
      g.closePath();
      g.fill();
      // Right face
      g.fillStyle = rightCol;
      g.beginPath();
      g.moveTo(cx + hw, cy + hh - h);
      g.lineTo(cx, cy + bh - h);
      g.lineTo(cx, cy + bh);
      g.lineTo(cx + hw, cy + hh);
      g.closePath();
      g.fill();
      // Top face
      drawDiamond(cx, cy - h, bw, bh, topCol);
    }

    function drawModel(cx, cy, type, t, anim, alpha = 1) {
      const bounce = anim > 0 ? Math.sin(anim * Math.PI) * 14 : 0;
      const y = cy - bounce;
      const bw = iso.tw * 0.66;
      const bh = iso.th * 0.66;
      const baseY = y + iso.th * 0.17;
      g.save();
      g.globalAlpha = alpha;

      if (type === 'tree') {
        // Miniature architectural sponge-trees
        for (const [ox, oy, r] of [[-7, 4, 8], [7, 6, 7], [0, -1, 10]]) {
          g.fillStyle = '#8d6e63';
          g.fillRect(cx + ox - 1.5, baseY + oy + 2, 3, 7);
          g.fillStyle = '#2d936c';
          g.beginPath();
          g.arc(cx + ox, baseY + oy - 2, r, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#52b788';
          g.beginPath();
          g.arc(cx + ox - 2, baseY + oy - 4, r * 0.58, 0, Math.PI * 2);
          g.fill();
        }
      } else if (type === 'house') {
        const h = iso.tw * 0.34;
        drawBox(cx, baseY, bw, bh, h, '#ffe5ec', '#f8fafc', '#e2e8f0');
        // Coral pitched roof block
        drawBox(cx, baseY - h, bw * 1.05, bh * 1.05, h * 0.42, '#ff7597', '#ef476f', '#c93358');
        // Tiny warm lit windows
        g.fillStyle = '#ffd166';
        g.fillRect(cx - bw * 0.24, baseY + bh * 0.52 - h * 0.5, 4, 5);
        g.fillRect(cx + bw * 0.14, baseY + bh * 0.52 - h * 0.5, 4, 5);
      } else if (type === 'park') {
        // Raised mint garden terrace + pond + 2 trees
        drawBox(cx, baseY, bw * 1.15, bh * 1.15, 4, '#5ce8c0', '#06d6a0', '#05a67c');
        drawDiamond(cx + 4, baseY + 3, bw * 0.45, bh * 0.45, '#4cc9f0');
        const sway = Math.sin(t * 2.5 + cx * 0.05) * 1.2;
        for (const [ox, oy] of [[-9, 3], [0, -3]]) {
          g.fillStyle = '#073b4c';
          g.fillRect(cx + ox - 1, baseY + oy + 2, 2, 6);
          g.fillStyle = '#06d6a0';
          g.beginPath();
          g.arc(cx + ox + sway, baseY + oy - 2, 7, 0, Math.PI * 2);
          g.fill();
        }
      } else if (type === 'market') {
        const h = iso.tw * 0.28;
        drawBox(cx, baseY, bw * 1.08, bh * 1.08, h, '#fff3d6', '#f4a261', '#d47e3c');
        // Striped golden awning top
        drawBox(cx, baseY - h, bw * 0.9, bh * 0.9, 6, '#ffd166', '#ef476f', '#e76f51');
        // Plaza clock beacon
        g.fillStyle = '#073b4c';
        g.fillRect(cx - 1.5, baseY - h - 14, 3, 12);
        g.fillStyle = '#ffd166';
        g.beginPath();
        g.arc(cx, baseY - h - 15, 3.5, 0, Math.PI * 2);
        g.fill();
      } else if (type === 'factory') {
        const h = iso.tw * 0.36;
        drawBox(cx, baseY, bw * 1.06, bh * 1.06, h, '#78909c', '#455a64', '#2b3a42');
        // Smokestack
        drawBox(cx + bw * 0.18, baseY - h + 2, bw * 0.24, bh * 0.24, h * 0.85, '#ef476f', '#cbd5e1', '#94a3b8');
        if (alpha === 1 && Math.random() < 0.06) {
          smokes.push({ x: cx + bw * 0.18, y: baseY - h * 1.75, r: 3, life: 1 });
        }
      } else if (type === 'port') {
        // Pier deck + blue cargo crane + containers
        drawBox(cx, baseY, bw * 1.12, bh * 1.12, 6, '#90e0ef', '#118ab2', '#0b6685');
        drawBox(cx - 6, baseY - 5, bw * 0.42, bh * 0.42, 10, '#ff7597', '#ef476f', '#c93358');
        drawBox(cx + 8, baseY - 4, bw * 0.36, bh * 0.36, 8, '#ffd166', '#f4a261', '#d47e3c');
        // Crane arm
        g.strokeStyle = '#073b4c';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx, baseY - 6);
        g.lineTo(cx, baseY - 26);
        g.lineTo(cx + 14, baseY - 21);
        g.stroke();
      }
      g.restore();
    }

    function render(dt, t) {
      if (toastTimer > 0) {
        toastTimer -= dt;
        if (toastTimer <= 0) {
          toast.style.opacity = '0';
          toast.style.transform = 'translate(-50%,-50%) scale(0.9)';
        }
      }

      // Studio tabletop backdrop
      g.fillStyle = '#eef6f0';
      g.fillRect(0, 0, W, H);
      // Architectural cutting-mat subtle dot grid
      g.fillStyle = 'rgba(17, 138, 178, 0.11)';
      for (let x = 20; x < W; x += 28) {
        for (let y = 20; y < H; y += 28) {
          g.fillRect(x, y, 1.5, 1.5);
        }
      }

      // Soft plinth shadow under the whole 6x6 board
      const topPt = gridToScreen(0, 0);
      const rightPt = gridToScreen(0, GRID);
      const botPt = gridToScreen(GRID, GRID);
      const leftPt = gridToScreen(GRID, 0);
      const slabH = 18;

      g.save();
      g.fillStyle = 'rgba(7, 59, 76, 0.10)';
      g.beginPath();
      g.moveTo(topPt.x, topPt.y + slabH + 14);
      g.lineTo(rightPt.x + 8, rightPt.y + slabH + 14);
      g.lineTo(botPt.x, botPt.y + slabH + 18);
      g.lineTo(leftPt.x - 8, leftPt.y + slabH + 14);
      g.closePath();
      g.fill();

      // White foam-board plinth sides
      g.fillStyle = '#d9e8de';
      g.beginPath();
      g.moveTo(leftPt.x, leftPt.y);
      g.lineTo(botPt.x, botPt.y);
      g.lineTo(botPt.x, botPt.y + slabH);
      g.lineTo(leftPt.x, leftPt.y + slabH);
      g.closePath();
      g.fill();

      g.fillStyle = '#bfd8c9';
      g.beginPath();
      g.moveTo(rightPt.x, rightPt.y);
      g.lineTo(botPt.x, botPt.y);
      g.lineTo(botPt.x, botPt.y + slabH);
      g.lineTo(rightPt.x, rightPt.y + slabH);
      g.closePath();
      g.fill();
      g.restore();

      // Hover preview evaluation
      const preview = (!ended && !demolishMode && hovered && (stock[selected] || 0) > 0)
        ? evaluatePlacement(hovered.r, hovered.c, selected)
        : null;

      // Draw tiles back-to-front
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          const tile = grid[r][c];
          if (tile.buildAnim > 0) tile.buildAnim = Math.max(0, tile.buildAnim - dt * 3.5);
          const p = gridToScreen(r, c);
          const isHover = hovered && hovered.r === r && hovered.c === c;

          if (tile.type === 'water') {
            const wave = Math.sin(t * 2.2 + r + c) * 1.5;
            drawDiamond(p.x, p.y + 3, iso.tw, iso.th, '#219ebc', '#118ab2');
            g.strokeStyle = 'rgba(255,255,255,0.35)';
            g.lineWidth = 1.2;
            g.beginPath();
            g.moveTo(p.x - 10, p.y + iso.th * 0.5 + wave);
            g.lineTo(p.x + 10, p.y + iso.th * 0.5 + wave);
            g.stroke();
          } else {
            const checker = (r + c) % 2 === 0 ? '#f8fcf9' : '#edf6ef';
            let fill = checker;
            if (isHover && !ended) {
              fill = demolishMode
                ? (BMAP[tile.type] ? '#ffe0e8' : '#f1f5f9')
                : (preview && preview.ok ? '#d7f9ec' : '#ffe3ea');
            }
            drawDiamond(p.x, p.y, iso.tw, iso.th, fill, '#cfe3d5');
          }

          if (tile.type !== 'empty' && tile.type !== 'water') {
            drawModel(p.x, p.y, tile.type, t, tile.buildAnim, 1);
          }

          // Ghost preview building
          if (isHover && preview && preview.ok) {
            drawModel(p.x, p.y, selected, t, 0, 0.52);
          }
        }
      }

      // Bobbing miniature boats on water
      for (const b of boats) {
        const p = gridToScreen(b.r, b.c);
        const bob = Math.sin(t * 2.4 + b.phase) * 2.5;
        const bx = p.x + Math.cos(t * 0.7 + b.phase) * 5;
        const by = p.y + iso.th * 0.5 + bob;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(bx - 8, by);
        g.lineTo(bx + 8, by);
        g.lineTo(bx + 5, by + 4);
        g.lineTo(bx - 5, by + 4);
        g.closePath();
        g.fill();
        g.fillStyle = '#ef476f';
        g.beginPath();
        g.moveTo(bx, by - 9);
        g.lineTo(bx + 6, by - 1);
        g.lineTo(bx, by - 1);
        g.closePath();
        g.fill();
      }

      // Synergy connector arcs & score badge on hover
      if (preview && preview.ok && hovered) {
        const hp = gridToScreen(hovered.r, hovered.c);
        const hx = hp.x, hy = hp.y + iso.th * 0.35;
        for (const lk of preview.links) {
          const np = gridToScreen(lk.r, lk.c);
          const nx = np.x, ny = np.y + iso.th * 0.35;
          g.save();
          g.strokeStyle = lk.pts > 0 ? '#059669' : '#ef476f';
          g.lineWidth = 2.5;
          g.setLineDash([4, 3]);
          g.beginPath();
          g.moveTo(hx, hy - 8);
          g.quadraticCurveTo((hx + nx) * 0.5, Math.min(hy, ny) - 28, nx, ny - 8);
          g.stroke();
          g.setLineDash([]);
          g.fillStyle = lk.pts > 0 ? '#059669' : '#ef476f';
          g.font = 'bold 11px system-ui';
          g.textAlign = 'center';
          g.fillText(`${lk.pts > 0 ? '+' : ''}${lk.pts}`, (hx + nx) * 0.5, Math.min(hy, ny) - 22);
          g.restore();
        }
        // Preview total pill
        const label = `${preview.delta >= 0 ? '+' : ''}${preview.delta} 分`;
        g.save();
        g.fillStyle = preview.delta >= 10 ? '#059669' : preview.delta >= 0 ? '#073b4c' : '#ef476f';
        g.beginPath();
        g.roundRect(hx - 28, hy - 54, 56, 22, 11);
        g.fill();
        g.fillStyle = '#fff';
        g.font = 'bold 12px system-ui';
        g.textAlign = 'center';
        g.fillText(label, hx, hy - 39);
        g.restore();
      }

      // Factory smoke puffs
      for (let i = smokes.length - 1; i >= 0; i--) {
        const s = smokes[i];
        s.y -= dt * 16;
        s.x += dt * 5;
        s.r += dt * 4;
        s.life -= dt * 0.7;
        if (s.life <= 0) { smokes.splice(i, 1); continue; }
        g.fillStyle = `rgba(148, 163, 184, ${s.life * 0.45})`;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      }

      // Floating score popups
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= dt * 28;
        p.life -= dt;
        if (p.life <= 0) { popups.splice(i, 1); continue; }
        g.save();
        g.globalAlpha = Math.min(1, p.life * 1.4);
        g.font = '900 16px system-ui';
        g.textAlign = 'center';
        g.strokeStyle = '#fff';
        g.lineWidth = 4;
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
        g.restore();
      }
    }

    // Input handling
    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      hovered = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
    };
    const onClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const cell = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
      if (cell) placeAt(cell.r, cell.c);
    };
    const onLeave = () => { hovered = null; };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onClick);
    canvas.addEventListener('pointerleave', onLeave);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onClick);
      canvas.removeEventListener('pointerleave', onLeave);
    });

    els.demoBtn.onclick = () => {
      if (demolishLeft <= 0) { ctx.audio.sfx('error'); return; }
      demolishMode = !demolishMode;
      ctx.audio.sfx('click', 'wood');
      refreshUI();
    };
    els.newBtn.onclick = () => restart();

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const idx = ['1', '2', '3', '4', '5'].indexOf(e.key);
      if (idx >= 0) {
        demolishMode = false;
        selected = BUILDINGS[idx].id;
        ctx.audio.sfx('click', 'wood');
        refreshUI();
      } else if ((e.key === ' ' || e.key === 'Enter') && hovered) {
        placeAt(hovered.r, hovered.c);
      } else if (e.key === 'd' || e.key === 'D') {
        if (demolishLeft > 0) { demolishMode = !demolishMode; refreshUI(); }
      } else if ((e.key === 'r' || e.key === 'R') && ended) {
        restart();
      }
    });

    function restart() {
      score = 0;
      milestoneIdx = 0;
      wonSent = false;
      ended = false;
      demolishMode = false;
      demolishLeft = 2;
      selected = 'house';
      stock = { house: 4, park: 3, market: 2, factory: 2, port: 2 };
      popups = [];
      smokes = [];
      endCard.style.display = 'none';
      generateMap();
      ctx.reportScore(0);
      ctx.reportState('playing');
      refreshUI();
    }

    updateLayout();
    ctx.onResize(updateLayout);
    restart();
    ctx.raf(render);

    return {
      restart,
      destroy() { container.innerHTML = ''; },
    };
  },
};
