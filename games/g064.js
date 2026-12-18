// g064: 星际小行星采矿 (Asteroid Miner Tycoon)
// 洁净科幻白橙UI | 主动击碎彗星 + 自动化无人机激光站 + 跃迁转生

const SECTORS = [
  { name: 'I · 铁镍碎带', rock: '#334155', edge: '#64748b', vein: '#f97316', mult: 1 },
  { name: 'II · 钛晶星环', rock: '#1e293b', edge: '#38bdf8', vein: '#38bdf8', mult: 2.2 },
  { name: 'III · 琥珀氦矿', rock: '#292524', edge: '#f59e0b', vein: '#fb923c', mult: 4.8 },
  { name: 'IV · 量子裂隙', rock: '#172554', edge: '#818cf8', vein: '#22d3ee', mult: 10 },
  { name: 'V · 奇点核心带', rock: '#18181b', edge: '#fb7185', vein: '#f97316', mult: 22 },
];

const UPGRADES = [
  { id: 'drill',   key: '1', name: '脉冲矿钻',   tag: '点击', baseCost: 15,  growth: 1.48, desc: '提升手动点击采矿威力' },
  { id: 'drone',   key: '2', name: '采矿无人机', tag: '自动', baseCost: 35,  growth: 1.45, desc: '编队自动绕飞采集矿石' },
  { id: 'laser',   key: '3', name: '轨道激光站', tag: '炮台', baseCost: 140, growth: 1.52, desc: '环轨激光炮持续高能烧蚀' },
  { id: 'refine',  key: '4', name: '磁力精炼厂', tag: '倍率', baseCost: 260, growth: 1.75, desc: '所有矿石与彗星收益 +40%' },
  { id: 'radar',   key: '5', name: '引力雷达',   tag: '彗星', baseCost: 180, growth: 1.65, desc: '高能彗星更频繁且更易拦截' },
];

function fmt(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
  return Math.floor(n).toLocaleString();
}

export default {
  id: 'g064',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.background = '#f3f4f6';
    container.style.color = '#0f172a';
    container.style.fontFamily = '"Inter", "PingFang SC", system-ui, sans-serif';
    container.style.userSelect = 'none';

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:row;background:#f3f4f6;';
    root.innerHTML = `
      <div id="g64-stage" style="position:relative;flex:1.25;min-width:0;min-height:0;padding:12px;display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:7px 12px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="width:9px;height:9px;border-radius:50%;background:#f97316;box-shadow:0 0 0 3px #ffedd5;"></span>
            <span id="g64-sector" style="font-size:12px;font-weight:800;letter-spacing:0.04em;color:#0f172a;">I · 铁镍碎带</span>
          </div>
          <div style="display:flex;gap:12px;font-size:11px;font-weight:700;font-variant-numeric:tabular-nums;">
            <span style="color:#475569;">过载 <b id="g64-od" style="color:#f97316;">×1.0</b></span>
            <span style="color:#475569;">跃迁核 <b id="g64-cores" style="color:#0f172a;">0</b></span>
          </div>
        </div>
        <div id="g64-vp" style="position:relative;flex:1;min-height:190px;border-radius:12px;overflow:hidden;border:1.5px solid #0f172a;background:#0f172a;cursor:crosshair;"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#475569;padding:0 2px;">
          <span>点击小行星或按 <b style="color:#0f172a;">Space</b> 采矿 · 拦截橙色彗星获爆发超频</span>
          <span id="g64-buff" style="font-weight:800;color:#f97316;"></span>
        </div>
      </div>
      <div id="g64-panel" style="width:270px;flex-shrink:0;background:#ffffff;border-left:1px solid #cbd5e1;padding:12px;display:flex;flex-direction:column;gap:9px;overflow-y:auto;">
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.1em;color:#64748b;">可用矿石信用点</div>
          <div id="g64-credits" style="font-size:26px;font-weight:900;color:#0f172a;font-variant-numeric:tabular-nums;line-height:1.15;margin-top:2px;">0</div>
          <div style="display:flex;justify-content:space-between;margin-top:5px;font-size:11px;color:#475569;font-variant-numeric:tabular-nums;">
            <span>自动产出 <b id="g64-dps" style="color:#f97316;">0/s</b></span>
            <span>点击 <b id="g64-clk" style="color:#0f172a;">1</b></span>
          </div>
        </div>
        <div id="g64-upgs" style="display:flex;flex-direction:column;gap:6px;flex:1;"></div>
        <div style="background:#0f172a;color:#f3f4f6;border-radius:10px;padding:10px 11px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;margin-bottom:5px;">
            <span style="font-weight:800;color:#f97316;">跃迁引擎 [W]</span>
            <span id="g64-wprog" style="font-variant-numeric:tabular-nums;color:#cbd5e1;">0 / 1,500</span>
          </div>
          <div style="height:5px;background:#1e293b;border-radius:99px;overflow:hidden;margin-bottom:8px;">
            <div id="g64-wbar" style="height:100%;width:0%;background:#f97316;transition:width .2s;"></div>
          </div>
          <button id="g64-warp" style="width:100%;padding:7px 10px;border:none;border-radius:7px;font-size:12px;font-weight:800;cursor:pointer;background:#334155;color:#94a3b8;transition:all .15s;">积累矿产解锁跃迁</button>
        </div>
      </div>
    `;
    container.appendChild(root);

    const vp = root.querySelector('#g64-vp');
    const panel = root.querySelector('#g64-panel');
    const view = ctx.utils.createHiDPICanvas(vp);
    const { canvas, ctx: g } = view;
    let W = view.w, H = view.h;

    const els = {
      sector: root.querySelector('#g64-sector'),
      od: root.querySelector('#g64-od'),
      cores: root.querySelector('#g64-cores'),
      buff: root.querySelector('#g64-buff'),
      credits: root.querySelector('#g64-credits'),
      dps: root.querySelector('#g64-dps'),
      clk: root.querySelector('#g64-clk'),
      upgs: root.querySelector('#g64-upgs'),
      wprog: root.querySelector('#g64-wprog'),
      wbar: root.querySelector('#g64-wbar'),
      warpBtn: root.querySelector('#g64-warp'),
    };

    // State
    let credits = 0;
    let runMined = 0;
    let lifetimeMined = 0;
    let warpCores = 0;
    let sectorIdx = 0;
    let wonSent = false;
    let lv = { drill: 1, drone: 0, laser: 0, refine: 0, radar: 0 };

    let overdrive = 0; // 0..1 -> 1.0x..3.0x
    let supercharge = 0; // seconds of 2x comet buff
    let warpFlash = 0;
    let cometTimer = 7;

    let rock = { hp: 30, maxHp: 30, tier: 1, angle: 0, hit: 0, verts: [] };
    let drones = [];
    let comets = [];
    let beams = [];
    let particles = [];
    let popups = [];
    let stars = [];
    let uiTick = 0;

    function makeRock(tier) {
      const n = 11;
      const verts = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = 0.78 + Math.sin(i * 2.7 + tier) * 0.14 + Math.cos(i * 4.1 + tier * 2) * 0.08;
        verts.push({ a, r });
      }
      const maxHp = Math.round(28 * Math.pow(1.26, tier - 1));
      rock = { hp: maxHp, maxHp, tier, angle: 0, hit: 0, verts };
    }

    function initStars() {
      stars = Array.from({ length: 48 }, () => ({
        x: Math.random(), y: Math.random(),
        s: 0.7 + Math.random() * 1.6,
        a: 0.2 + Math.random() * 0.6,
      }));
    }

    function upgradeCost(u) {
      return Math.floor(u.baseCost * Math.pow(u.growth, lv[u.id] - (u.id === 'drill' ? 1 : 0)));
    }

    function warpThreshold() {
      return Math.floor(1500 * Math.pow(3.5, sectorIdx));
    }

    function globalMult() {
      const sec = SECTORS[Math.min(sectorIdx, SECTORS.length - 1)];
      const coreMult = 1 + warpCores * 1.2;
      const refMult = Math.pow(1.4, lv.refine);
      const odMult = 1 + overdrive * 2.0;
      const buffMult = supercharge > 0 ? 2.0 : 1.0;
      return sec.mult * coreMult * refMult * odMult * buffMult;
    }

    function clickYield() {
      const base = 1 + (lv.drill - 1) * 2.4 + Math.pow(lv.drill - 1, 1.35) * 0.6;
      return base * globalMult();
    }

    function passiveYieldPerSec() {
      const droneBase = lv.drone * (1.8 + lv.drone * 0.12);
      const laserBase = lv.laser * (9.5 + lv.laser * 1.1);
      return (droneBase + laserBase) * globalMult();
    }

    function addOre(amount, x, y, color = '#f97316', big = false) {
      credits += amount;
      runMined += amount;
      lifetimeMined += amount;
      ctx.reportScore(Math.floor(lifetimeMined));
      if (x !== undefined) {
        popups.push({ x, y, text: `+${fmt(amount)}`, color, life: big ? 1.15 : 0.75, big });
      }
    }

    function spawnSparks(x, y, color, count = 8) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 110;
        particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          r: 1.5 + Math.random() * 2.5, color, life: 0.4 + Math.random() * 0.35,
        });
      }
    }

    function damageRock(dmg, x, y, showPop = false) {
      rock.hp -= dmg;
      rock.hit = 1;
      addOre(dmg, showPop ? x : undefined, showPop ? y : undefined);
      if (rock.hp <= 0) {
        const bonus = rock.maxHp * 0.4 * globalMult();
        addOre(bonus, W * 0.5, H * 0.5 - 24, '#38bdf8', true);
        spawnSparks(W * 0.5, H * 0.5, '#f97316', 22);
        ctx.audio.sfx('explosion');
        popups.push({ x: W * 0.5, y: H * 0.5 - 46, text: `矿核爆裂 +${fmt(bonus)}`, color: '#fbbf24', life: 1.3, big: true });
        makeRock(rock.tier + 1);
      }
    }

    function syncDrones() {
      const target = Math.min(18, lv.drone);
      while (drones.length < target) {
        const idx = drones.length;
        drones.push({
          angle: (idx / Math.max(1, target)) * Math.PI * 2,
          radius: 76 + (idx % 3) * 18,
          speed: 0.9 + (idx % 4) * 0.22,
          fireCd: Math.random() * 0.8,
        });
      }
      if (drones.length > target) drones.length = target;
    }

    function spawnComet() {
      const fromLeft = Math.random() < 0.5;
      const spd = (95 + Math.random() * 55) * Math.pow(0.9, lv.radar);
      const y = H * (0.14 + Math.random() * 0.72);
      const hp = Math.max(2, Math.round(2 + sectorIdx * 0.8));
      comets.push({
        x: fromLeft ? -24 : W + 24,
        y,
        vx: fromLeft ? spd : -spd,
        vy: (Math.random() - 0.5) * 32,
        r: 15,
        hp,
        maxHp: hp,
        color: Math.random() < 0.35 ? '#38bdf8' : '#f97316',
      });
    }

    function hitComet(c) {
      c.hp--;
      beams.push({ x1: W * 0.5, y1: H - 10, x2: c.x, y2: c.y, color: c.color, life: 0.16, w: 3 });
      spawnSparks(c.x, c.y, c.color, 10);
      ctx.audio.sfx('laser');
      overdrive = Math.min(1, overdrive + 0.18);
      if (c.hp <= 0) {
        const reward = Math.max(28, (passiveYieldPerSec() * 6 + clickYield() * 14));
        addOre(reward, c.x, c.y - 10, '#fbbf24', true);
        supercharge = Math.max(supercharge, 10 + lv.radar * 2);
        spawnSparks(c.x, c.y, '#fbbf24', 24);
        ctx.audio.sfx('score');
        popups.push({ x: c.x, y: c.y - 30, text: `彗星击碎 · 2×超频!`, color: '#38bdf8', life: 1.4, big: true });
        return true;
      }
      return false;
    }

    function manualFire(tx, ty) {
      // Check comet hit first
      for (let i = comets.length - 1; i >= 0; i--) {
        const c = comets[i];
        if (ctx.utils.dist(tx, ty, c.x, c.y) <= c.r + 22) {
          if (hitComet(c)) comets.splice(i, 1);
          return;
        }
      }
      // Otherwise mine core asteroid
      const cx = W * 0.5, cy = H * 0.5;
      const hx = ctx.utils.lerp(cx, tx, 0.35);
      const hy = ctx.utils.lerp(cy, ty, 0.35);
      overdrive = Math.min(1, overdrive + 0.085);
      const val = clickYield();
      beams.push({ x1: tx, y1: ty, x2: hx, y2: hy, color: '#f97316', life: 0.12, w: 2.5 });
      spawnSparks(hx, hy, '#f97316', 6);
      ctx.audio.sfx('click', 'retro');
      damageRock(val, hx, hy - 8, true);
    }

    function buyUpgrade(id) {
      const u = UPGRADES.find(x => x.id === id);
      if (!u) return;
      const cost = upgradeCost(u);
      if (credits < cost) { ctx.audio.sfx('error'); return; }
      credits -= cost;
      lv[id]++;
      if (id === 'drone') syncDrones();
      ctx.audio.sfx('coin');
      refreshUI(true);
    }

    function triggerWarp() {
      const req = warpThreshold();
      if (runMined < req) { ctx.audio.sfx('error'); return; }
      const gainedCores = Math.max(1, Math.floor(Math.sqrt(runMined / req)));
      warpCores += gainedCores;
      sectorIdx++;
      warpFlash = 1.4;
      credits = 0;
      runMined = 0;
      lv = { drill: 1, drone: Math.min(3, warpCores), laser: 0, refine: 0, radar: 0 };
      overdrive = 0.5;
      supercharge = 8;
      comets = [];
      syncDrones();
      makeRock(1);
      ctx.audio.sfx('win');
      if (!wonSent) {
        wonSent = true;
        ctx.reportState('won');
      }
      popups.push({ x: W * 0.5, y: H * 0.38, text: `跃迁成功！核心 +${gainedCores}`, color: '#f97316', life: 2.0, big: true });
      refreshUI(true);
    }

    // Build upgrade buttons once and update cleanly
    const upgEls = {};
    for (const u of UPGRADES) {
      const btn = document.createElement('button');
      btn.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;padding:8px 10px;border-radius:9px;border:1px solid #e2e8f0;background:#ffffff;cursor:pointer;text-align:left;transition:all .12s;';
      btn.innerHTML = `
        <div style="min-width:0;">
          <div style="display:flex;align-items:center;gap:5px;">
            <span style="font-size:10px;font-weight:800;background:#f1f5f9;color:#475569;padding:1px 5px;border-radius:4px;">${u.key}</span>
            <span style="font-size:12px;font-weight:800;color:#0f172a;">${u.name}</span>
            <span data-lv style="font-size:11px;font-weight:800;color:#f97316;">Lv.0</span>
          </div>
          <div style="font-size:10px;color:#64748b;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.desc}</div>
        </div>
        <div data-cost style="font-size:11px;font-weight:800;font-variant-numeric:tabular-nums;padding:4px 8px;border-radius:6px;flex-shrink:0;">15</div>
      `;
      btn.onclick = () => buyUpgrade(u.id);
      els.upgs.appendChild(btn);
      upgEls[u.id] = { btn, lv: btn.querySelector('[data-lv]'), cost: btn.querySelector('[data-cost]') };
    }

    function refreshUI(force = false) {
      const sec = SECTORS[Math.min(sectorIdx, SECTORS.length - 1)];
      els.sector.textContent = sec.name;
      els.od.textContent = `×${(1 + overdrive * 2).toFixed(1)}`;
      els.cores.textContent = `${warpCores} (×${(1 + warpCores * 1.2).toFixed(1)})`;
      els.buff.textContent = supercharge > 0 ? `超频 2× (${Math.ceil(supercharge)}s)` : '';
      els.credits.textContent = fmt(credits);
      els.dps.textContent = `${fmt(passiveYieldPerSec())}/s`;
      els.clk.textContent = fmt(clickYield());

      for (const u of UPGRADES) {
        const c = upgradeCost(u);
        const can = credits >= c;
        const ref = upgEls[u.id];
        ref.lv.textContent = `Lv.${lv[u.id]}`;
        ref.cost.textContent = fmt(c);
        ref.btn.style.borderColor = can ? '#f97316' : '#e2e8f0';
        ref.btn.style.background = can ? '#fff7ed' : '#f8fafc';
        ref.cost.style.background = can ? '#f97316' : '#e2e8f0';
        ref.cost.style.color = can ? '#ffffff' : '#64748b';
      }

      const req = warpThreshold();
      const pct = ctx.utils.clamp(runMined / req, 0, 1) * 100;
      els.wprog.textContent = `${fmt(runMined)} / ${fmt(req)}`;
      els.wbar.style.width = `${pct}%`;
      const ready = runMined >= req;
      els.warpBtn.style.background = ready ? '#f97316' : '#334155';
      els.warpBtn.style.color = ready ? '#ffffff' : '#94a3b8';
      els.warpBtn.textContent = ready
        ? `启动跃迁转生 (+${Math.max(1, Math.floor(Math.sqrt(runMined / req)))} 核)`
        : `距跃迁还差 ${fmt(Math.max(0, req - runMined))}`;

      if (force) {
        ctx.setHudInfo(`${sec.name} · 跃迁核 ${warpCores} · ${fmt(passiveYieldPerSec())}/s`);
      }
    }

    function updateLayout() {
      const rect = container.getBoundingClientRect();
      const narrow = rect.width < 640;
      root.style.flexDirection = narrow ? 'column' : 'row';
      panel.style.width = narrow ? '100%' : '270px';
      panel.style.height = narrow ? '48%' : '100%';
      panel.style.borderLeft = narrow ? 'none' : '1px solid #cbd5e1';
      panel.style.borderTop = narrow ? '1px solid #cbd5e1' : 'none';
      const s = view.resize();
      W = s.w; H = s.h;
    }

    function render(dt, t) {
      // Decay timers
      overdrive = Math.max(0, overdrive - dt * (0.095 * Math.pow(0.92, lv.radar)));
      if (supercharge > 0) supercharge = Math.max(0, supercharge - dt);
      if (warpFlash > 0) warpFlash = Math.max(0, warpFlash - dt);
      rock.angle += dt * 0.28;
      rock.hit = Math.max(0, rock.hit - dt * 6);

      // Passive income tick
      const dps = passiveYieldPerSec();
      if (dps > 0) damageRock(dps * dt, W * 0.5, H * 0.5, false);

      // Comet spawner
      cometTimer -= dt;
      if (cometTimer <= 0) {
        spawnComet();
        cometTimer = Math.max(4.5, 11 - lv.radar * 1.2) + Math.random() * 4;
      }

      // Draw dark-slate orbital scanner chamber
      g.fillStyle = '#0f172a';
      g.fillRect(0, 0, W, H);

      // Swiss telemetry concentric reticle & hairline crosshairs
      const cx = W * 0.5, cy = H * 0.5;
      const baseR = Math.min(W, H) * 0.21;
      g.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      g.lineWidth = 1;
      for (const mult of [1.45, 2.05, 2.65]) {
        g.beginPath();
        g.arc(cx, cy, baseR * mult, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(cx, 12); g.lineTo(cx, H - 12);
      g.moveTo(12, cy); g.lineTo(W - 12, cy);
      g.stroke();

      // Stars (streak during warp)
      for (const st of stars) {
        const sx = st.x * W, sy = st.y * H;
        if (warpFlash > 0.1) {
          g.strokeStyle = `rgba(249, 115, 22, ${warpFlash * 0.6})`;
          g.lineWidth = st.s;
          g.beginPath();
          g.moveTo(sx, sy);
          g.lineTo(sx + (sx - cx) * warpFlash * 0.4, sy + (sy - cy) * warpFlash * 0.4);
          g.stroke();
        } else {
          g.fillStyle = `rgba(241, 245, 249, ${st.a})`;
          g.fillRect(sx, sy, st.s, st.s);
        }
      }

      // Orbital laser stations around perimeter
      const stationCount = Math.min(8, lv.laser);
      const orbitR = Math.min(W, H) * 0.41;
      for (let i = 0; i < stationCount; i++) {
        const a = (i / stationCount) * Math.PI * 2 + t * 0.18;
        const sx = cx + Math.cos(a) * orbitR;
        const sy = cy + Math.sin(a) * orbitR;
        // Continuous pulsing beam
        const pulse = 0.55 + 0.45 * Math.sin(t * 7 + i * 1.7);
        g.strokeStyle = supercharge > 0
          ? `rgba(56, 189, 248, ${0.35 + pulse * 0.45})`
          : `rgba(249, 115, 22, ${0.3 + pulse * 0.45})`;
        g.lineWidth = 1.6 + pulse * 1.4;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(cx + Math.cos(a) * baseR * 0.78, cy + Math.sin(a) * baseR * 0.78);
        g.stroke();
        // Turret chassis (clean white-orange module)
        g.save();
        g.translate(sx, sy);
        g.rotate(a + Math.PI);
        g.fillStyle = '#f3f4f6';
        g.fillRect(-7, -5, 14, 10);
        g.fillStyle = '#f97316';
        g.fillRect(3, -2.5, 6, 5);
        g.restore();
      }

      // Core Asteroid
      const sec = SECTORS[Math.min(sectorIdx, SECTORS.length - 1)];
      const scale = 1 - rock.hit * 0.06;
      g.save();
      g.translate(cx, cy);
      g.rotate(rock.angle);
      g.scale(scale, scale);

      g.beginPath();
      rock.verts.forEach((v, i) => {
        const px = Math.cos(v.a) * baseR * v.r;
        const py = Math.sin(v.a) * baseR * v.r;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      });
      g.closePath();
      g.fillStyle = sec.rock;
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = rock.hit > 0.3 ? '#f97316' : sec.edge;
      g.stroke();

      // Glowing mineral veins
      g.strokeStyle = sec.vein;
      g.lineWidth = 2.2;
      for (let i = 0; i < 4; i++) {
        const v1 = rock.verts[(i * 3) % rock.verts.length];
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(v1.a) * baseR * 0.42, Math.sin(v1.a) * baseR * 0.42);
        g.lineTo(Math.cos(v1.a + 0.35) * baseR * 0.65, Math.sin(v1.a + 0.35) * baseR * 0.65);
        g.stroke();
      }
      g.restore();

      // Asteroid integrity ring
      const hpPct = ctx.utils.clamp(rock.hp / rock.maxHp, 0, 1);
      g.strokeStyle = 'rgba(241, 245, 249, 0.16)';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, baseR + 12, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = supercharge > 0 ? '#38bdf8' : '#f97316';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, baseR + 12, -Math.PI / 2, -Math.PI / 2 + hpPct * Math.PI * 2);
      g.stroke();

      // Autonomous Mining Drones
      for (const d of drones) {
        d.angle += d.speed * dt;
        d.fireCd -= dt;
        const r = Math.min(d.radius, Math.min(W, H) * 0.38);
        const dx = cx + Math.cos(d.angle) * r;
        const dy = cy + Math.sin(d.angle) * r;
        if (d.fireCd <= 0) {
          d.fireCd = 0.7 + Math.random() * 0.5;
          beams.push({ x1: dx, y1: dy, x2: cx + Math.cos(d.angle) * baseR * 0.7, y2: cy + Math.sin(d.angle) * baseR * 0.7, color: '#fb923c', life: 0.14, w: 1.5 });
        }
        g.save();
        g.translate(dx, dy);
        g.rotate(d.angle + Math.PI * 0.5);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(0, -6); g.lineTo(5, 5); g.lineTo(-5, 5); g.closePath();
        g.fill();
        g.fillStyle = '#f97316';
        g.fillRect(-2, 1, 4, 3);
        g.restore();
      }

      // Active Comets
      for (let i = comets.length - 1; i >= 0; i--) {
        const c = comets[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.x < -60 || c.x > W + 60 || c.y < -60 || c.y > H + 60) {
          comets.splice(i, 1);
          continue;
        }
        // Comet tail
        const grad = g.createLinearGradient(c.x, c.y, c.x - c.vx * 0.65, c.y - c.vy * 0.65);
        grad.addColorStop(0, c.color);
        grad.addColorStop(1, 'rgba(249,115,22,0)');
        g.strokeStyle = grad;
        g.lineWidth = c.r * 1.1;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(c.x, c.y);
        g.lineTo(c.x - c.vx * 0.65, c.y - c.vy * 0.65);
        g.stroke();

        // Comet head + target bracket
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(c.x, c.y, c.r * 0.7, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = c.color;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(c.x, c.y, c.r + 5 + Math.sin(t * 10) * 2, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#ffffff';
        g.font = '800 10px monospace';
        g.textAlign = 'center';
        g.fillText(`点击拦截 ${c.hp}/${c.maxHp}`, c.x, c.y - c.r - 9);
      }

      // Laser beams
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.life -= dt;
        if (b.life <= 0) { beams.splice(i, 1); continue; }
        g.save();
        g.globalAlpha = Math.min(1, b.life * 7);
        g.strokeStyle = b.color;
        g.lineWidth = b.w;
        g.beginPath();
        g.moveTo(b.x1, b.y1);
        g.lineTo(b.x2, b.y2);
        g.stroke();
        g.restore();
      }

      // Mineral sparks
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.95; p.vy *= 0.95;
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        g.fillStyle = p.color;
        g.globalAlpha = Math.max(0, p.life * 1.5);
        g.fillRect(p.x - p.r * 0.5, p.y - p.r * 0.5, p.r, p.r);
        g.globalAlpha = 1;
      }

      // Floating ore popups
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= dt * 32;
        p.life -= dt;
        if (p.life <= 0) { popups.splice(i, 1); continue; }
        g.save();
        g.globalAlpha = Math.min(1, p.life * 1.4);
        g.font = `${p.big ? '900 15px' : '700 12px'} monospace`;
        g.textAlign = 'center';
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
        g.restore();
      }

      // Corner technical telemetry stamp
      g.fillStyle = 'rgba(241, 245, 249, 0.55)';
      g.font = '700 10px monospace';
      g.textAlign = 'left';
      g.fillText(`TARGET #AST-${String(rock.tier).padStart(3, '0')}`, 10, 18);
      g.textAlign = 'right';
      g.fillText(`DRONES:${lv.drone}  LASERS:${lv.laser}`, W - 10, 18);

      // Warp flash overlay
      if (warpFlash > 0) {
        g.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, warpFlash * 0.6)})`;
        g.fillRect(0, 0, W, H);
      }

      uiTick += dt;
      if (uiTick >= 0.12) {
        uiTick = 0;
        refreshUI();
      }
    }

    const onDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      manualFire(e.clientX - rect.left, e.clientY - rect.top);
    };
    canvas.addEventListener('pointerdown', onDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onDown));
    els.warpBtn.onclick = triggerWarp;

    ctx.onKey((e) => {
      if (['Space', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === ' ') {
        if (comets.length > 0) {
          manualFire(comets[0].x, comets[0].y);
        } else {
          manualFire(W * 0.5 + (Math.random() - 0.5) * 30, H * 0.5 + (Math.random() - 0.5) * 30);
        }
      } else {
        const u = UPGRADES.find(x => x.key === e.key);
        if (u) buyUpgrade(u.id);
        else if (e.key === 'w' || e.key === 'W') triggerWarp();
      }
    });

    function restart() {
      credits = 0;
      runMined = 0;
      lifetimeMined = 0;
      warpCores = 0;
      sectorIdx = 0;
      wonSent = false;
      lv = { drill: 1, drone: 0, laser: 0, refine: 0, radar: 0 };
      overdrive = 0;
      supercharge = 0;
      warpFlash = 0;
      cometTimer = 6;
      comets = [];
      beams = [];
      particles = [];
      popups = [];
      syncDrones();
      makeRock(1);
      initStars();
      ctx.reportScore(0);
      ctx.reportState('playing');
      refreshUI(true);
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
