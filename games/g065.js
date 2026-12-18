// g065: 博物生态玻璃瓶 (Terrarium Ecosystem)
// 自然科学博物图鉴 | 活体食物链生态平衡模拟（青草 · 野兔 · 赤狐 100天繁荣）

const SEASONS = [
  { name: '春霖', desc: '湿润温和，草木萌发', sunMod: 0.95, evap: 0.75, grassMod: 1.15, tint: 'rgba(130, 185, 145, 0.14)' },
  { name: '盛夏', desc: '烈日高蒸，注意补雨降温', sunMod: 1.35, evap: 1.55, grassMod: 1.05, tint: 'rgba(230, 188, 92, 0.16)' },
  { name: '金秋', desc: '风干物燥，草场丰茂', sunMod: 1.05, evap: 1.10, grassMod: 0.95, tint: 'rgba(196, 134, 68, 0.15)' },
  { name: '寒冬', desc: '日照偏弱，建议增光保温', sunMod: 0.65, evap: 0.55, grassMod: 0.68, tint: 'rgba(120, 155, 180, 0.16)' },
];

export default {
  id: 'g065',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.background = '#f4f1ea';
    container.style.color = '#2c241b';
    container.style.fontFamily = '"Noto Serif SC", "Songti SC", Georgia, serif';
    container.style.userSelect = 'none';

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:row;background:#f4f1ea;';
    root.innerHTML = `
      <div style="position:relative;flex:1.25;min-width:0;min-height:0;padding:10px;display:flex;flex-direction:column;">
        <div id="g65-jarwrap" style="position:relative;flex:1;min-height:200px;border:1.5px solid #b5a68c;border-radius:6px;overflow:hidden;background:#f4f1ea;box-shadow:inset 0 0 0 3px #f4f1ea, inset 0 0 0 4px #d6cbb7;"></div>
      </div>
      <div id="g65-ledger" style="width:274px;flex-shrink:0;background:#efeae0;border-left:1.5px solid #c9bc9f;padding:11px 12px;display:flex;flex-direction:column;gap:8px;overflow-y:auto;">
        <div style="border-bottom:1px double #b5a68c;padding-bottom:6px;display:flex;justify-content:space-between;align-items:baseline;">
          <div>
            <div style="font-size:10px;letter-spacing:0.12em;color:#7a6a53;">FIG. LXV · 博物观测录</div>
            <div style="font-size:16px;font-weight:800;color:#2c241b;">第 <span id="g65-day">1</span> / 100 天</div>
          </div>
          <div style="text-align:right;">
            <span id="g65-season" style="display:inline-block;background:#3a7d44;color:#f4f1ea;font-size:11px;font-weight:700;padding:2px 8px;border-radius:99px;">春霖</span>
            <div id="g65-score" style="font-size:11px;color:#6e5c45;margin-top:2px;">平衡分 0</div>
          </div>
        </div>
        <div id="g65-note" style="font-size:11px;line-height:1.35;color:#5c4d3b;background:#f8f5ee;border:1px solid #d9ceb8;border-radius:6px;padding:6px 8px;"></div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;text-align:center;">
          <div style="background:#f8f5ee;border:1px solid #d5ccb8;border-radius:6px;padding:5px 3px;">
            <div style="font-size:10px;color:#3a7d44;font-weight:700;">青草</div>
            <div id="g65-cgrass" style="font-size:16px;font-weight:800;color:#2c241b;">55</div>
          </div>
          <div style="background:#f8f5ee;border:1px solid #d5ccb8;border-radius:6px;padding:5px 3px;">
            <div style="font-size:10px;color:#8c6d46;font-weight:700;">野兔</div>
            <div id="g65-crabbit" style="font-size:16px;font-weight:800;color:#2c241b;">10</div>
          </div>
          <div style="background:#f8f5ee;border:1px solid #d5ccb8;border-radius:6px;padding:5px 3px;">
            <div style="font-size:10px;color:#bc6c25;font-weight:700;">赤狐</div>
            <div id="g65-cfox" style="font-size:16px;font-weight:800;color:#2c241b;">4</div>
          </div>
        </div>
        <div style="background:#f8f5ee;border:1px solid #d5ccb8;border-radius:6px;padding:6px;">
          <div style="display:flex;justify-content:space-between;font-size:10px;color:#6e5c45;margin-bottom:3px;">
            <span>演替曲线</span>
            <span>土壤湿度 <b id="g65-moist" style="color:#3a7d44;">58%</b></span>
          </div>
          <canvas id="g65-chart" width="236" height="58" style="width:100%;height:58px;display:block;"></canvas>
        </div>
        <div style="background:#f8f5ee;border:1px solid #d5ccb8;border-radius:6px;padding:7px 9px;display:flex;flex-direction:column;gap:6px;">
          <label style="font-size:11px;display:flex;flex-direction:column;gap:2px;">
            <span style="display:flex;justify-content:space-between;"><span>☀ 光照强度</span><b id="g65-sunv" style="color:#bc6c25;">60%</b></span>
            <input id="g65-sun" type="range" min="10" max="100" value="60" style="accent-color:#bc6c25;cursor:pointer;" />
          </label>
          <label style="font-size:11px;display:flex;flex-direction:column;gap:2px;">
            <span style="display:flex;justify-content:space-between;"><span>☂ 降雨补水</span><b id="g65-rainv" style="color:#3a7d44;">48%</b></span>
            <input id="g65-rain" type="range" min="0" max="100" value="48" style="accent-color:#3a7d44;cursor:pointer;" />
          </label>
        </div>
        <div style="background:#f8f5ee;border:1px solid #d5ccb8;border-radius:6px;padding:7px 8px;">
          <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:5px;">
            <span style="font-weight:700;">生态投放</span>
            <span style="color:#7a6a53;">配额 <b id="g65-pts" style="color:#bc6c25;">4</b>/6</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;">
            <button id="g65-addg" style="padding:5px 2px;font-size:11px;font-weight:700;border:1px solid #3a7d44;background:#eef6ef;color:#2c5e34;border-radius:5px;cursor:pointer;">+草籽<br><span style="font-size:9px;opacity:.8;">1点</span></button>
            <button id="g65-addr" style="padding:5px 2px;font-size:11px;font-weight:700;border:1px solid #8c6d46;background:#f7f1e6;color:#5c4529;border-radius:5px;cursor:pointer;">+野兔<br><span style="font-size:9px;opacity:.8;">1点</span></button>
            <button id="g65-addf" style="padding:5px 2px;font-size:11px;font-weight:700;border:1px solid #bc6c25;background:#fbf0e6;color:#8c4a15;border-radius:5px;cursor:pointer;">+赤狐<br><span style="font-size:9px;opacity:.8;">2点</span></button>
          </div>
        </div>
        <div style="display:flex;gap:6px;">
          <button id="g65-spd" style="flex:1;padding:6px;font-size:11px;font-weight:700;border:1px solid #8c7a5b;background:#f8f5ee;color:#2c241b;border-radius:6px;cursor:pointer;">倍速: 1×</button>
          <button id="g65-rst" style="padding:6px 12px;font-size:11px;font-weight:700;border:none;background:#3a7d44;color:#f4f1ea;border-radius:6px;cursor:pointer;">重育</button>
        </div>
      </div>
    `;
    container.appendChild(root);

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;display:none;place-items:center;background:rgba(244,241,234,0.78);backdrop-filter:blur(3px);z-index:8;';
    container.appendChild(overlay);

    const jarWrap = root.querySelector('#g65-jarwrap');
    const ledger = root.querySelector('#g65-ledger');
    const view = ctx.utils.createHiDPICanvas(jarWrap);
    const { ctx: g } = view;
    let W = view.w, H = view.h;

    const chartCanvas = root.querySelector('#g65-chart');
    const cg = chartCanvas.getContext('2d');

    const els = {
      day: root.querySelector('#g65-day'),
      season: root.querySelector('#g65-season'),
      score: root.querySelector('#g65-score'),
      note: root.querySelector('#g65-note'),
      cgrass: root.querySelector('#g65-cgrass'),
      crabbit: root.querySelector('#g65-crabbit'),
      cfox: root.querySelector('#g65-cfox'),
      moist: root.querySelector('#g65-moist'),
      sun: root.querySelector('#g65-sun'),
      sunv: root.querySelector('#g65-sunv'),
      rain: root.querySelector('#g65-rain'),
      rainv: root.querySelector('#g65-rainv'),
      pts: root.querySelector('#g65-pts'),
      addG: root.querySelector('#g65-addg'),
      addR: root.querySelector('#g65-addr'),
      addF: root.querySelector('#g65-addf'),
      spd: root.querySelector('#g65-spd'),
      rst: root.querySelector('#g65-rst'),
    };

    // Simulation state
    let sun = 60, rain = 48;
    let moisture = 58;
    let grass = 58; // 0..100
    let rabbits = [];
    let foxes = [];
    let tufts = [];
    let raindrops = [];
    let effects = [];
    let history = [];

    let dayFloat = 1;
    let lastDayInt = 1;
    let score = 0;
    let points = 4;
    let speed = 1; // 1, 2, 0
    let ended = false;
    let wonSent = false;
    let endless = false;
    let extinctGrace = { grass: 0, rabbit: 0, fox: 0 };
    let warnBeepCd = 0;

    function getSeason() {
      return SEASONS[Math.floor((Math.floor(dayFloat) - 1) / 15) % SEASONS.length];
    }

    function spawnRabbit(xNorm) {
      rabbits.push({
        x: xNorm !== undefined ? xNorm : (0.18 + Math.random() * 0.64),
        vx: (Math.random() < 0.5 ? -1 : 1) * (0.04 + Math.random() * 0.04),
        hop: Math.random() * Math.PI * 2,
        energy: 65 + Math.random() * 20,
        dir: 1,
        eatAnim: 0,
      });
    }

    function spawnFox(xNorm) {
      foxes.push({
        x: xNorm !== undefined ? xNorm : (0.2 + Math.random() * 0.6),
        vx: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.03),
        step: Math.random() * Math.PI * 2,
        energy: 72 + Math.random() * 16,
        huntCd: 2.5,
        dir: 1,
      });
    }

    function initTufts() {
      tufts = Array.from({ length: 44 }, (_, i) => ({
        x: 0.1 + (i / 43) * 0.8 + (Math.random() - 0.5) * 0.015,
        h: 0.7 + Math.random() * 0.55,
        flower: Math.random() < 0.28,
        phase: Math.random() * Math.PI * 2,
      }));
    }

    function addEffect(xNorm, text, color) {
      effects.push({ xNorm, yOff: 0, text, color, life: 1.3 });
    }

    function intervene(kind) {
      if (ended) return;
      const cost = kind === 'fox' ? 2 : 1;
      if (points < cost) { ctx.audio.sfx('error'); return; }
      points -= cost;
      if (kind === 'grass') {
        grass = Math.min(100, grass + 18);
        extinctGrace.grass = 0;
        addEffect(0.5, '+18 青草', '#3a7d44');
        ctx.audio.sfx('click', 'paper');
      } else if (kind === 'rabbit') {
        spawnRabbit(); spawnRabbit();
        extinctGrace.rabbit = 0;
        addEffect(0.45, '+2 野兔', '#8c6d46');
        ctx.audio.sfx('jump');
      } else if (kind === 'fox') {
        spawnFox();
        extinctGrace.fox = 0;
        addEffect(0.55, '+1 赤狐', '#bc6c25');
        ctx.audio.sfx('bell');
      }
      refreshUI();
    }

    function showEnd(won, reason) {
      ended = true;
      if (won) {
        if (!wonSent) { wonSent = true; ctx.reportState('won'); }
        ctx.audio.sfx('win');
      } else {
        ctx.reportState('gameover');
        ctx.audio.sfx('lose');
      }
      overlay.style.display = 'grid';
      overlay.innerHTML = `
        <div style="background:#f8f5ee;border:2px solid ${won ? '#3a7d44' : '#bc6c25'};border-radius:10px;padding:20px 26px;text-align:center;max-width:310px;box-shadow:0 12px 32px rgba(44,36,27,0.16);">
          <div style="font-size:11px;letter-spacing:0.12em;color:#7a6a53;">${won ? '博物图鉴 · 珍藏印章' : '观测记录中断'}</div>
          <div style="font-size:22px;font-weight:900;color:${won ? '#3a7d44' : '#bc6c25'};margin:6px 0;">${won ? '百年生态繁荣达成' : '生态链崩溃'}</div>
          <div style="font-size:12px;color:#5c4d3b;margin-bottom:10px;">${reason}</div>
          <div style="font-size:14px;font-weight:800;color:#2c241b;margin-bottom:14px;">第 ${Math.floor(dayFloat)} 天 · 生态平衡分 ${Math.floor(score)}</div>
          <div style="display:flex;gap:8px;justify-content:center;">
            ${won ? '<button id="g65-cont" style="padding:7px 14px;border:1px solid #3a7d44;background:#eef6ef;color:#2c5e34;border-radius:6px;font-weight:700;cursor:pointer;">继续观测</button>' : ''}
            <button id="g65-re" style="padding:7px 16px;border:none;background:#3a7d44;color:#f4f1ea;border-radius:6px;font-weight:700;cursor:pointer;">培育新瓶</button>
          </div>
        </div>
      `;
      const cont = overlay.querySelector('#g65-cont');
      if (cont) cont.onclick = () => { ended = false; endless = true; overlay.style.display = 'none'; };
      overlay.querySelector('#g65-re').onclick = () => restart();
    }

    function stepEcology(dt) {
      if (ended || speed === 0) return;
      const simDt = dt * speed;
      const dayStep = simDt * 0.72; // ~1.39s per day at 1x -> 100 days ~2.3 min (or ~70s at 2x)
      dayFloat += dayStep;
      const season = getSeason();

      // Moisture dynamics (rain replenishes, sun + season evaporates)
      const targetMoist = ctx.utils.clamp(rain * 1.15 - sun * 0.42 * season.evap + 18, 5, 100);
      moisture += (targetMoist - moisture) * simDt * 0.35;

      // Grass growth: optimal moisture around 58, effective sun around 68
      const effSun = sun * season.sunMod;
      const sunFactor = Math.max(0.06, 1 - Math.abs(effSun - 68) / 82);
      const moistFactor = Math.max(0.05, 1 - Math.abs(moisture - 58) / 54);
      const growth = (24.0 * sunFactor * moistFactor * season.grassMod) * (grass / 100 + 0.16) * (1 - grass / 105);
      const droughtDecay = (moisture < 22 ? (22 - moisture) * 0.24 : 0) + (moisture > 90 ? (moisture - 90) * 0.14 : 0);
      grass = ctx.utils.clamp(grass + (growth - droughtDecay) * dayStep, 0, 100);

      // Rabbits agent simulation
      const newRabbits = [];
      for (let i = rabbits.length - 1; i >= 0; i--) {
        const r = rabbits[i];
        r.hop += simDt * 5.2;
        if (r.eatAnim > 0) r.eatAnim = Math.max(0, r.eatAnim - simDt);

        // Flee nearest fox if close
        let nearFox = null, nearD = 0.16;
        for (const f of foxes) {
          const d = Math.abs(f.x - r.x);
          if (d < nearD) { nearD = d; nearFox = f; }
        }
        if (nearFox) {
          r.vx = (r.x >= nearFox.x ? 1 : -1) * 0.15;
        } else if (Math.random() < simDt * 0.9) {
          r.vx = (Math.random() < 0.5 ? -1 : 1) * (0.04 + Math.random() * 0.05);
        }
        r.x += r.vx * simDt;
        if (r.x < 0.12) { r.x = 0.12; r.vx = Math.abs(r.vx); }
        if (r.x > 0.88) { r.x = 0.88; r.vx = -Math.abs(r.vx); }
        r.dir = r.vx >= 0 ? 1 : -1;

        // Grazing & metabolism
        const drain = (6.0 + (season.name === '寒冬' ? 1.5 : 0)) * dayStep;
        r.energy -= drain;
        if (grass > 1.5 && r.energy < 115) {
          const bite = Math.min(grass, 0.76 * dayStep * (grass > 20 ? 1.0 : 0.5));
          grass -= bite;
          r.energy += bite * 16.5;
          r.eatAnim = 0.35;
        }
        if (r.energy >= 102 && rabbits.length + newRabbits.length < 28) {
          r.energy -= 44;
          newRabbits.push(r.x + (Math.random() - 0.5) * 0.04);
        }
        if (r.energy <= 0) rabbits.splice(i, 1);
      }
      for (const x of newRabbits) {
        spawnRabbit(ctx.utils.clamp(x, 0.14, 0.86));
        addEffect(x, '♥', '#8c6d46');
      }

      // Foxes agent simulation (density-dependent hunting & grass refuge)
      const newFoxes = [];
      for (let i = foxes.length - 1; i >= 0; i--) {
        const f = foxes[i];
        f.step += simDt * 4.4;
        f.huntCd = Math.max(0, (f.huntCd || 0) - simDt);
        const foxDrain = foxes.length === 1 ? 3.2 : (4.4 + Math.max(0, foxes.length - 3) * 1.1);
        f.energy -= foxDrain * dayStep;

        // Lush grass shields the last few rabbits from over-predation
        const rabbitsHidden = rabbits.length <= 3 && grass > 30;
        if (f.energy < 70 && f.huntCd <= 0 && rabbits.length > 0 && !rabbitsHidden) {
          let targetIdx = -1, bestD = 1;
          for (let j = 0; j < rabbits.length; j++) {
            const d = Math.abs(rabbits[j].x - f.x);
            if (d < bestD) { bestD = d; targetIdx = j; }
          }
          if (targetIdx >= 0) {
            const trg = rabbits[targetIdx];
            f.vx = (trg.x >= f.x ? 1 : -1) * 0.125;
            if (bestD < 0.036) {
              rabbits.splice(targetIdx, 1);
              f.energy = Math.min(118, f.energy + 38);
              f.huntCd = 5.2;
              addEffect(f.x, '捕食', '#bc6c25');
            }
          }
        } else if (Math.random() < simDt * 0.7) {
          f.vx = (Math.random() < 0.5 ? -1 : 1) * (0.045 + Math.random() * 0.035);
        }

        f.x += f.vx * simDt;
        if (f.x < 0.13) { f.x = 0.13; f.vx = Math.abs(f.vx); }
        if (f.x > 0.87) { f.x = 0.87; f.vx = -Math.abs(f.vx); }
        f.dir = f.vx >= 0 ? 1 : -1;

        if (f.energy >= 98 && rabbits.length >= foxes.length * 2.8 && foxes.length + newFoxes.length < 8) {
          f.energy -= 48;
          newFoxes.push(f.x);
        }
        if (f.energy <= 0) foxes.splice(i, 1);
      }
      for (const x of newFoxes) {
        spawnFox(ctx.utils.clamp(x, 0.15, 0.85));
        addEffect(x, '♥', '#bc6c25');
      }

      // Extinction grace check
      const checkSpecies = (key, alive, label) => {
        if (!alive) {
          extinctGrace[key] += dayStep;
          if (warnBeepCd <= 0) { ctx.audio.sfx('bell'); warnBeepCd = 2.0; }
          if (extinctGrace[key] >= 3.5) {
            showEnd(false, `${label}已绝迹超过抢救窗口，玻璃瓶食物链失衡。`);
          }
        } else {
          extinctGrace[key] = 0;
        }
      };
      if (warnBeepCd > 0) warnBeepCd -= dt;
      checkSpecies('grass', grass >= 1, '青草');
      checkSpecies('rabbit', rabbits.length > 0, '野兔');
      checkSpecies('fox', foxes.length > 0, '赤狐');

      // Daily tick: score, history, point regen, victory check
      const curDay = Math.floor(dayFloat);
      if (curDay > lastDayInt && !ended) {
        const diff = curDay - lastDayInt;
        lastDayInt = curDay;
        const healthy = grass >= 22 && grass <= 88 && rabbits.length >= 4 && rabbits.length <= 22 && foxes.length >= 2 && foxes.length <= 9;
        score += diff * (healthy ? 22 : 10);
        if (curDay % 4 === 0 && points < 6) points++;
        history.push({ g: grass, r: rabbits.length * 4, f: foxes.length * 10 });
        if (history.length > 60) history.shift();
        ctx.reportScore(Math.floor(score));

        if (curDay >= 100 && !endless) {
          score += 200;
          ctx.reportScore(Math.floor(score));
          showEnd(true, '青草、野兔与赤狐在百日四季轮转中生生不息，达成自然平衡！');
        }
        drawChart();
        refreshUI();
      }
    }

    function drawChart() {
      const cw = chartCanvas.width, ch = chartCanvas.height;
      cg.clearRect(0, 0, cw, ch);
      cg.fillStyle = '#fcfaf4';
      cg.fillRect(0, 0, cw, ch);
      // Subtle botanical graph lines
      cg.strokeStyle = 'rgba(140, 122, 91, 0.18)';
      cg.lineWidth = 1;
      for (let y = 14; y < ch; y += 14) {
        cg.beginPath(); cg.moveTo(0, y); cg.lineTo(cw, y); cg.stroke();
      }
      if (history.length < 2) return;
      const plot = (key, color) => {
        cg.strokeStyle = color;
        cg.lineWidth = 1.8;
        cg.beginPath();
        history.forEach((pt, i) => {
          const x = (i / (history.length - 1)) * cw;
          const y = ch - 4 - ctx.utils.clamp(pt[key] / 100, 0, 1) * (ch - 8);
          if (i === 0) cg.moveTo(x, y); else cg.lineTo(x, y);
        });
        cg.stroke();
      };
      plot('g', '#3a7d44');
      plot('r', '#9c7a4c');
      plot('f', '#bc6c25');
    }

    function refreshUI() {
      const s = getSeason();
      els.day.textContent = String(Math.floor(dayFloat));
      els.season.textContent = s.name;
      els.score.textContent = `平衡分 ${Math.floor(score)}`;
      els.cgrass.textContent = String(Math.round(grass));
      els.crabbit.textContent = String(rabbits.length);
      els.cfox.textContent = String(foxes.length);
      els.moist.textContent = `${Math.round(moisture)}%`;
      els.moist.style.color = (moisture < 28 || moisture > 85) ? '#bc6c25' : '#3a7d44';
      els.sunv.textContent = `${sun}%`;
      els.rainv.textContent = `${rain}%`;
      els.pts.textContent = String(points);
      els.spd.textContent = speed === 0 ? '已暂停' : `倍速: ${speed}×`;

      // Dynamic naturalist field note / alert
      let note = `${s.name}：${s.desc}。`;
      if (grass < 1) note = `⚠ 青草枯竭！剩余 ${(3.5 - extinctGrace.grass).toFixed(1)} 天抢救`;
      else if (rabbits.length === 0) note = `⚠ 野兔绝迹！剩余 ${(3.5 - extinctGrace.rabbit).toFixed(1)} 天放归`;
      else if (foxes.length === 0) note = `⚠ 赤狐绝迹！剩余 ${(3.5 - extinctGrace.fox).toFixed(1)} 天引入`;
      else if (grass < 18) note = '⚠ 草场稀疏：请调至适宜光雨或播撒草籽';
      else if (rabbits.length <= 2) note = '⚠ 野兔稀少：赤狐可能饿死，建议放归野兔';
      else if (foxes.length === 1) note = '⚠ 赤狐仅存 1 只：留意野兔数量以保繁衍';
      else if (moisture < 28) note = '☀ 土壤偏干：请调高降雨或适当降低光照';
      else if (moisture > 84) note = '☂ 瓶内积水过湿：请减小降雨增加日照';
      els.note.textContent = note;
      els.note.style.borderColor = note.startsWith('⚠') ? '#bc6c25' : '#d9ceb8';
      els.note.style.color = note.startsWith('⚠') ? '#9a3412' : '#5c4d3b';

      els.addG.style.opacity = points >= 1 ? '1' : '0.45';
      els.addR.style.opacity = points >= 1 ? '1' : '0.45';
      els.addF.style.opacity = points >= 2 ? '1' : '0.45';

      ctx.setHudInfo(`第 ${Math.floor(dayFloat)}/100 天 · ${s.name} · 草${Math.round(grass)} 兔${rabbits.length} 狐${foxes.length}`);
    }

    // Draw watercolor botanical terrarium
    function render(dt, t) {
      stepEcology(dt);

      // Archival botanical plate background
      ctx.styles.drawParchment(g, W, H);
      g.fillStyle = 'rgba(244, 241, 234, 0.72)';
      g.fillRect(0, 0, W, H);

      // Plate header & botanical corner rules
      g.fillStyle = '#6e5c45';
      g.font = 'italic 11px Georgia, serif';
      g.textAlign = 'left';
      g.fillText('TABULA NATURAE · ECOLOGIA VITREA', 14, 22);
      g.textAlign = 'right';
      g.fillText(`第 ${Math.floor(dayFloat)} 日 · ${getSeason().name}`, W - 14, 22);

      // Jar geometry
      const jarW = Math.min(W * 0.80, 420);
      const jarH = Math.min(H * 0.74, 330);
      const jx = (W - jarW) * 0.5;
      const jy = H * 0.54 - jarH * 0.48;
      const neckW = jarW * 0.44;
      const groundY = jy + jarH * 0.72;

      // Wooden shelf shadow underneath jar
      g.fillStyle = 'rgba(92, 68, 42, 0.14)';
      g.beginPath();
      g.ellipse(W * 0.5, jy + jarH + 8, jarW * 0.48, 10, 0, 0, Math.PI * 2);
      g.fill();

      // Cork stopper
      g.fillStyle = '#c59b6d';
      g.strokeStyle = '#6f4e37';
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(W * 0.5 - neckW * 0.44, jy - 26, neckW * 0.88, 24, 4);
      g.fill();
      g.stroke();
      // Glass lip
      g.fillStyle = '#e7eef0';
      g.beginPath();
      g.roundRect(W * 0.5 - neckW * 0.54, jy - 8, neckW * 1.08, 12, 6);
      g.fill();
      g.strokeStyle = '#7e9094';
      g.stroke();

      // Clip interior of apothecary glass jar
      g.save();
      g.beginPath();
      g.roundRect(jx, jy, jarW, jarH, 42);
      g.clip();

      // Watercolor sky wash inside jar
      const skyGrad = g.createLinearGradient(0, jy, 0, groundY);
      skyGrad.addColorStop(0, '#eef5ef');
      skyGrad.addColorStop(1, '#f8f5ea');
      g.fillStyle = skyGrad;
      g.fillRect(jx, jy, jarW, jarH);
      g.fillStyle = getSeason().tint;
      g.fillRect(jx, jy, jarW, groundY - jy);

      // Diagonal watercolor sunbeams
      const sunAlpha = (sun / 100) * 0.24 * getSeason().sunMod;
      g.fillStyle = `rgba(244, 198, 92, ${sunAlpha})`;
      for (let i = 0; i < 3; i++) {
        const bx = jx + jarW * (0.18 + i * 0.26);
        g.beginPath();
        g.moveTo(bx, jy);
        g.lineTo(bx + 42, jy);
        g.lineTo(bx - 18, groundY);
        g.lineTo(bx - 56, groundY);
        g.closePath();
        g.fill();
      }

      // Watercolor rain droplets
      if (rain > 8) {
        const desired = Math.floor(rain * 0.42);
        while (raindrops.length < desired) {
          raindrops.push({ x: Math.random(), y: Math.random(), spd: 0.45 + Math.random() * 0.4 });
        }
        if (raindrops.length > desired) raindrops.length = desired;
        g.strokeStyle = 'rgba(74, 134, 168, 0.45)';
        g.lineWidth = 1.2;
        for (const d of raindrops) {
          d.y += d.spd * dt * (speed || 0.2);
          if (d.y > 1) { d.y = 0; d.x = Math.random(); }
          const rx = jx + d.x * jarW;
          const ry = jy + d.y * (groundY - jy);
          g.beginPath();
          g.moveTo(rx, ry);
          g.lineTo(rx - 2, ry + 7);
          g.stroke();
        }
      }

      // Layered soil cross-section
      // 1. Rich topsoil (darkens with moisture)
      const moistDark = ctx.utils.clamp(moisture / 100, 0, 1);
      g.fillStyle = moistDark > 0.5 ? '#6d4c33' : '#966c49';
      g.fillRect(jx, groundY, jarW, jarH * 0.14);
      // 2. Activated charcoal filter band
      g.fillStyle = '#3b3734';
      g.fillRect(jx, groundY + jarH * 0.13, jarW, jarH * 0.05);
      // 3. River pebbles drainage layer
      g.fillStyle = '#c9bfa9';
      g.fillRect(jx, groundY + jarH * 0.18, jarW, jarH * 0.12);
      g.fillStyle = '#a99e86';
      for (let i = 0; i < 16; i++) {
        g.beginPath();
        g.ellipse(jx + 18 + (i / 15) * (jarW - 36), groundY + jarH * 0.23 + (i % 2) * 5, 11, 6, 0, 0, Math.PI * 2);
        g.fill();
      }

      // Mossy meadow surface strip
      g.fillStyle = grass > 10 ? '#3a7d44' : '#9c8b5e';
      g.beginPath();
      g.moveTo(jx, groundY + 6);
      for (let x = jx; x <= jx + jarW; x += 24) {
        g.lineTo(x, groundY + Math.sin(x * 0.04) * 3);
      }
      g.lineTo(jx + jarW, groundY + 12);
      g.lineTo(jx, groundY + 12);
      g.closePath();
      g.fill();

      // Botanical grass tufts
      const grassRatio = grass / 100;
      for (const tf of tufts) {
        const tx = jx + tf.x * jarW;
        const gh = (5 + grassRatio * 26) * tf.h;
        if (grass < 2) continue;
        const sway = Math.sin(t * 2 + tf.phase) * 2.5;
        g.strokeStyle = grassRatio > 0.3 ? '#3a7d44' : '#8b8a42';
        g.lineWidth = 1.6;
        for (const spread of [-5, 0, 5]) {
          g.beginPath();
          g.moveTo(tx, groundY + 2);
          g.quadraticCurveTo(tx + spread + sway, groundY - gh * 0.5, tx + spread * 1.5 + sway * 1.4, groundY - gh);
          g.stroke();
        }
        if (tf.flower && grassRatio > 0.45) {
          g.fillStyle = '#f4e285';
          g.beginPath();
          g.arc(tx + sway * 1.3, groundY - gh - 2, 2.3, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Rabbits (hand-inked watercolor sketches)
      for (const r of rabbits) {
        const rx = jx + r.x * jarW;
        const hopY = Math.abs(Math.sin(r.hop)) * (r.eatAnim > 0 ? 1.5 : 6.5);
        const ry = groundY - 4 - hopY;
        g.save();
        g.translate(rx, ry);
        g.scale(r.dir, 1);
        // Body
        g.fillStyle = '#e8dfd1';
        g.strokeStyle = '#4a3d31';
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(0, 0, 8, 5.5, 0, 0, Math.PI * 2);
        g.fill(); g.stroke();
        // Cotton tail
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(-8, 0, 2.8, 0, Math.PI * 2);
        g.fill(); g.stroke();
        // Head & long ears
        const headY = r.eatAnim > 0 ? 1.5 : -3.5;
        g.fillStyle = '#efe7da';
        g.beginPath();
        g.arc(7, headY, 4.2, 0, Math.PI * 2);
        g.fill(); g.stroke();
        g.beginPath();
        g.ellipse(5.5, headY - 6, 1.8, 5, -0.25, 0, Math.PI * 2);
        g.fill(); g.stroke();
        g.fillStyle = '#2c241b';
        g.fillRect(8.5, headY - 1, 1.5, 1.5);
        g.restore();
      }

      // Red Foxes (warm ochre #bc6c25 watercolor silhouettes)
      for (const f of foxes) {
        const fx = jx + f.x * jarW;
        const bob = Math.abs(Math.sin(f.step)) * 2.5;
        const fy = groundY - 8 - bob;
        g.save();
        g.translate(fx, fy);
        g.scale(f.dir, 1);
        // Bushy white-tipped tail
        g.fillStyle = '#bc6c25';
        g.strokeStyle = '#3c2414';
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(-12, -1, 8, 3.6, -0.35, 0, Math.PI * 2);
        g.fill(); g.stroke();
        g.fillStyle = '#f8f5ee';
        g.beginPath();
        g.arc(-18, -3, 2.8, 0, Math.PI * 2);
        g.fill();
        // Legs
        const legSwing = Math.sin(f.step) * 3;
        g.strokeStyle = '#3c2414';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(-5, 3); g.lineTo(-5 - legSwing, 9);
        g.moveTo(5, 3); g.lineTo(5 + legSwing, 9);
        g.stroke();
        // Torso
        g.fillStyle = '#bc6c25';
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(0, 0, 11, 5.2, 0, 0, Math.PI * 2);
        g.fill(); g.stroke();
        // Pointed fox head & ear
        g.beginPath();
        g.moveTo(7, -4); g.lineTo(17, -1); g.lineTo(9, 2); g.closePath();
        g.fill(); g.stroke();
        g.beginPath();
        g.moveTo(8, -4); g.lineTo(10, -10); g.lineTo(12, -4); g.closePath();
        g.fill(); g.stroke();
        g.fillStyle = '#2c241b';
        g.fillRect(12, -2.5, 1.6, 1.6);
        g.restore();
      }

      // Floating naturalist annotations (births / drops)
      for (let i = effects.length - 1; i >= 0; i--) {
        const ef = effects[i];
        ef.yOff += dt * 24;
        ef.life -= dt;
        if (ef.life <= 0) { effects.splice(i, 1); continue; }
        g.save();
        g.globalAlpha = Math.min(1, ef.life * 1.3);
        g.font = '700 12px Georgia, serif';
        g.textAlign = 'center';
        g.fillStyle = ef.color;
        g.fillText(ef.text, jx + ef.xNorm * jarW, groundY - 26 - ef.yOff);
        g.restore();
      }

      // Condensation mist near top when moisture is high
      if (moisture > 72) {
        g.fillStyle = `rgba(255, 255, 255, ${(moisture - 72) / 110})`;
        g.fillRect(jx, jy, jarW, 38);
      }
      g.restore(); // end jar clip

      // Glass jar outline & curved specular highlights
      g.strokeStyle = '#6c7d82';
      g.lineWidth = 2.4;
      g.beginPath();
      g.roundRect(jx, jy, jarW, jarH, 42);
      g.stroke();

      g.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(jx + 16, jy + 46);
      g.lineTo(jx + 16, jy + jarH - 54);
      g.stroke();

      // Footnote caption beneath jar
      g.fillStyle = '#7a6a53';
      g.font = '11px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('青草 ⟶ 野兔 ⟶ 赤狐 · 调节右侧光雨维持生态百年平衡', W * 0.5, jy + jarH + 26);
    }

    function updateLayout() {
      const rect = container.getBoundingClientRect();
      const narrow = rect.width < 640;
      root.style.flexDirection = narrow ? 'column' : 'row';
      ledger.style.width = narrow ? '100%' : '274px';
      ledger.style.height = narrow ? '50%' : '100%';
      ledger.style.borderLeft = narrow ? 'none' : '1.5px solid #c9bc9f';
      ledger.style.borderTop = narrow ? '1.5px solid #c9bc9f' : 'none';
      const s = view.resize();
      W = s.w; H = s.h;
    }

    // Wire UI controls
    els.sun.oninput = () => { sun = Number(els.sun.value); refreshUI(); };
    els.rain.oninput = () => { rain = Number(els.rain.value); refreshUI(); };
    els.addG.onclick = () => intervene('grass');
    els.addR.onclick = () => intervene('rabbit');
    els.addF.onclick = () => intervene('fox');
    els.spd.onclick = () => {
      speed = speed === 1 ? 2 : speed === 2 ? 0 : 1;
      ctx.audio.sfx('click', 'paper');
      refreshUI();
    };
    els.rst.onclick = () => restart();

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === ' ') {
        speed = speed === 0 ? 1 : 0;
        refreshUI();
      } else if (e.key === '1') intervene('grass');
      else if (e.key === '2') intervene('rabbit');
      else if (e.key === '3') intervene('fox');
      else if (e.key === 'ArrowRight') { sun = Math.min(100, sun + 5); els.sun.value = String(sun); refreshUI(); }
      else if (e.key === 'ArrowLeft') { sun = Math.max(10, sun - 5); els.sun.value = String(sun); refreshUI(); }
      else if (e.key === 'ArrowUp') { rain = Math.min(100, rain + 5); els.rain.value = String(rain); refreshUI(); }
      else if (e.key === 'ArrowDown') { rain = Math.max(0, rain - 5); els.rain.value = String(rain); refreshUI(); }
    });

    function restart() {
      sun = 60; rain = 48;
      els.sun.value = '60';
      els.rain.value = '48';
      moisture = 58;
      grass = 62;
      rabbits = [];
      foxes = [];
      for (let i = 0; i < 12; i++) spawnRabbit();
      for (let i = 0; i < 3; i++) spawnFox();
      initTufts();
      raindrops = [];
      effects = [];
      history = [{ g: grass, r: rabbits.length * 4, f: foxes.length * 10 }];
      dayFloat = 1;
      lastDayInt = 1;
      score = 0;
      points = 4;
      speed = 1;
      ended = false;
      wonSent = false;
      endless = false;
      extinctGrace = { grass: 0, rabbit: 0, fox: 0 };
      overlay.style.display = 'none';
      ctx.reportScore(0);
      ctx.reportState('playing');
      drawChart();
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
