// g070 - 孤岛明信片求生 (Tropical Island Survival)
// Visual Style: 热带明信片水粉 (Tropical Gouache Postcard)
// Palette: ['#fef3c7', '#0891b2', '#ea580c']

export default {
  id: 'g070',
  mount(container, ctx) {
    const { clamp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.background = '#fef3c7';
    container.style.fontFamily = '"PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif';

    const WEATHERS = [
      { id: 'sunny', name: '晴朗微风', icon: '☀️', desc: '适宜采集与建造', thirstCost: 18, stormDmg: 0 },
      { id: 'hot', name: '酷热烈日', icon: '🔥', desc: '水分消耗加快，捕鱼丰收', thirstCost: 26, stormDmg: 0 },
      { id: 'rain', name: '热带阵雨', icon: '🌦️', desc: '取水翻倍，自动蓄水', thirstCost: 12, stormDmg: 0 },
      { id: 'storm', name: '台风过境', icon: '⛈️', desc: '需遮雨棚抵御，无法出海', thirstCost: 16, stormDmg: 28 },
    ];

    const RAFT_STAGES = ['未动工', '龙骨框架 (25%)', '浮木甲板 (50%)', '编织风帆 (75%)', '远洋木筏就绪 (100%)'];

    const EVENTS = [
      {
        title: '漂流补给箱',
        text: '涨潮冲来一只破旧的船员补给箱，卡在暗礁之间。',
        choices: [
          { label: '涉水打捞 (得木材+食物，微损体力)', fn: (s) => { s.wood += 3; s.food += 2; s.hp = clamp(s.hp - 6, 1, 100); return '冒着浪花打捞上岸：木材+3，干粮鲜鱼+2，擦伤-6生命。'; } },
          { label: '用藤蔓套索拉回 (耗1藤蔓，无伤)', cond: (s) => s.fiber >= 1, fn: (s) => { s.fiber -= 1; s.wood += 3; s.food += 2; s.water += 1; return '稳妥拉回补给箱：木材+3，食物+2，淡水+1！'; } },
        ],
      },
      {
        title: '椰林熟果雨',
        text: '海风摇落满地青椰，但一群寄居蟹正围在树下。',
        choices: [
          { label: '赶走蟹群抢收 (淡水+2，食物+1)', fn: (s) => { s.water += 2; s.food += 1; return '抱回满满一怀青椰：淡水+2，食物+1。'; } },
          { label: '顺手抓几只海蟹 (食物+3)', fn: (s) => { s.food += 3; return '今晚有烤海蟹大餐：食物+3！'; } },
        ],
      },
      {
        title: '废弃渔网',
        text: '退潮后的红树林挂着半张结实的尼龙渔网。',
        choices: [
          { label: '拆成绳索材料 (藤蔓+3)', fn: (s) => { s.fiber += 3; return '拆解出大批结实绳索：藤蔓+3。'; } },
          { label: '顺势捕捞浅滩鱼群 (食物+2，藤蔓+1)', fn: (s) => { s.food += 2; s.fiber += 1; return '一网捞起银鳞鱼群：食物+2，藤蔓+1。'; } },
        ],
      },
      {
        title: '夜空流星与海雾',
        text: '海面升起清凉雾气，你决定今夜如何度过？',
        choices: [
          { label: '铺开棕榈叶收集晨露 (淡水+2)', fn: (s) => { s.water += 2; return '清晨拧出清甜露水：淡水+2。'; } },
          { label: '早早围火深眠 (生命+14)', fn: (s) => { s.hp = clamp(s.hp + 14, 0, 100); return '一夜安眠，精神焕发：生命+14！'; } },
        ],
      },
    ];

    // Game State
    let state = null;
    let pendingEvent = null;
    let animPulse = 0;
    let sailAnim = 0;
    let raindrops = Array.from({ length: 48 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.7 }));

    function pickWeather(day) {
      if (day === 1) return WEATHERS[0];
      if (day % 5 === 0) return WEATHERS[3]; // Scheduled typhoon every 5th day
      const r = Math.random();
      if (r < 0.42) return WEATHERS[0];
      if (r < 0.72) return WEATHERS[2];
      return WEATHERS[1];
    }

    function initState() {
      state = {
        day: 1,
        ap: 3,
        maxAp: 3,
        hp: 100,
        hunger: 82,
        thirst: 80,
        wood: 2,
        fiber: 2,
        food: 2,
        water: 2,
        shelter: 0, // 0..3
        catcher: 0, // 0..2
        raft: 0, // 0..4 (each = +25%)
        weather: WEATHERS[0],
        nextWeather: pickWeather(2),
        status: 'playing', // 'playing' | 'won' | 'gameover'
        score: 0,
        logs: ['第1天：你在阳光炽热的无人珊瑚岛醒来。收集物资、抵御台风，造好木筏逃离吧！'],
      };
      pendingEvent = null;
      sailAnim = 0;
      ctx.reportState('playing');
    }

    // Build Postcard DOM Shell
    const root = document.createElement('div');
    root.style.cssText = `
      position:absolute; inset:0; display:flex; flex-direction:column;
      padding:8px; box-sizing:border-box;
      background: repeating-linear-gradient(135deg, #ea580c 0 12px, #fef3c7 12px 20px, #0891b2 20px 32px, #fef3c7 32px 40px);
    `;
    const card = document.createElement('div');
    card.style.cssText = `
      flex:1; display:flex; flex-direction:column; overflow:hidden;
      background:#fef3c7; border:2px solid #92400e; border-radius:6px;
      box-shadow: 0 8px 24px rgba(28, 45, 53, 0.25);
      color:#1c2d35; position:relative;
    `;
    root.appendChild(card);

    // Top gouache illustration canvas area
    const sceneWrap = document.createElement('div');
    sceneWrap.style.cssText = 'position:relative; flex: 0 0 38%; min-height:155px; max-height:260px; border-bottom:2px dashed rgba(146,64,14,0.35); overflow:hidden;';
    card.appendChild(sceneWrap);

    // Bottom dashboard panel
    const panel = document.createElement('div');
    panel.style.cssText = `
      flex:1; display:flex; flex-direction:column; gap:7px; padding:9px 12px;
      overflow-y:auto; box-sizing:border-box;
      background: radial-gradient(circle at 88% 12%, rgba(8,145,178,0.08), transparent 45%), #fef3c7;
    `;
    card.appendChild(panel);

    // Modal overlay for events / end screen
    const modal = document.createElement('div');
    modal.style.cssText = `
      position:absolute; inset:0; background:rgba(28,45,53,0.58);
      display:none; align-items:center; justify-content:center; padding:16px; z-index:10;
    `;
    card.appendChild(modal);

    container.appendChild(root);
    ctx.addCleanup(() => root.remove());

    const surface = createHiDPICanvas(sceneWrap);
    const { ctx: g } = surface;
    let SW = surface.w;
    let SH = surface.h;
    ctx.setTimeout(() => {
      const sz = surface.resize();
      SW = sz.w;
      SH = sz.h;
    }, 30);

    function addLog(msg) {
      state.logs.unshift(`第${state.day}天 · ${msg}`);
      if (state.logs.length > 5) state.logs.pop();
    }

    function calcScore() {
      const base = state.day * 45 + state.raft * 240 + state.shelter * 90 + state.catcher * 80;
      if (state.status === 'won') {
        return Math.max(400, 2200 - state.day * 55 + state.hp * 6 + state.shelter * 80 + state.catcher * 70);
      }
      return base;
    }

    function updateHud() {
      const pct = state.raft * 25;
      ctx.setHudInfo(`第 ${state.day} 天 · ${state.weather.icon}${state.weather.name} · 行动 ${state.ap}/${state.maxAp} · 木筏 ${pct}%`);
    }

    // Core Gameplay Actions
    function spendAp() {
      if (state.ap <= 0 || state.status !== 'playing') return false;
      state.ap--;
      animPulse = 1;
      return true;
    }

    function doGather() {
      if (!spendAp()) return;
      const bonus = state.weather.id === 'sunny' ? 1 : 0;
      const wGain = 2 + bonus + (Math.random() < 0.45 ? 1 : 0);
      const fGain = 1 + (Math.random() < 0.7 ? 1 : 0);
      state.wood += wGain;
      state.fiber += fGain;
      let extra = '';
      if (Math.random() < 0.28) {
        state.food += 1;
        extra = '，顺手摘到野果食物+1';
      }
      ctx.audio.sfx('click', 'wood');
      addLog(`深入棕榈林砍伐采集：木材+${wGain}，藤蔓+${fGain}${extra}。`);
      renderPanel();
    }

    function doFish() {
      if (!spendAp()) return;
      const hotBonus = state.weather.id === 'hot' ? 1 : 0;
      const stormPen = state.weather.id === 'storm' ? -1 : 0;
      const gain = Math.max(1, 2 + hotBonus + stormPen + (Math.random() < 0.5 ? 1 : 0));
      state.food += gain;
      let extra = '';
      if (Math.random() < 0.25) {
        state.wood += 1;
        extra = '，捞起浮木+1';
      }
      ctx.audio.sfx('coin', 'default');
      addLog(`礁石浅滩垂钓捕鱼：鲜鱼+${gain}${extra}。`);
      renderPanel();
    }

    function doWater() {
      if (!spendAp()) return;
      const gain = state.weather.id === 'rain' || state.weather.id === 'storm' ? 4 : 2;
      state.water += gain;
      ctx.audio.sfx('bell');
      addLog(gain >= 4 ? `趁着降雨接满椰壳：淡水+${gain}！` : `从山泉与晨露过滤：淡水+${gain}。`);
      renderPanel();
    }

    function doRest() {
      if (!spendAp()) return;
      const heal = 18 + state.shelter * 6;
      state.hp = clamp(state.hp + heal, 0, 100);
      ctx.audio.sfx('score', 'ink');
      addLog(`在篝火旁小憩疗伤：生命+${heal}。`);
      renderPanel();
    }

    function doEat() {
      if (state.food <= 0 || state.hunger >= 100 || state.status !== 'playing') return;
      state.food--;
      state.hunger = clamp(state.hunger + 34, 0, 100);
      state.hp = clamp(state.hp + 4, 0, 100);
      ctx.audio.sfx('click', 'paper');
      addLog('烤食鲜鱼与椰果：饱食+34，生命+4。');
      renderPanel();
    }

    function doDrink() {
      if (state.water <= 0 || state.thirst >= 100 || state.status !== 'playing') return;
      state.water--;
      state.thirst = clamp(state.thirst + 38, 0, 100);
      ctx.audio.sfx('click', 'default');
      addLog('畅饮清甜淡水：水分+38。');
      renderPanel();
    }

    function doBuildShelter() {
      const costW = 2 + state.shelter * 2;
      const costF = 1 + state.shelter;
      if (state.shelter >= 3 || state.wood < costW || state.fiber < costF || !spendAp()) return;
      state.wood -= costW;
      state.fiber -= costF;
      state.shelter++;
      ctx.audio.sfx('score', 'default');
      addLog(`加固营地遮雨棚至 Lv.${state.shelter}！风暴防御与休整效率大幅提升。`);
      renderPanel();
    }

    function doBuildCatcher() {
      const costW = 2 + state.catcher;
      const costF = 2;
      if (state.catcher >= 2 || state.wood < costW || state.fiber < costF || !spendAp()) return;
      state.wood -= costW;
      state.fiber -= costF;
      state.catcher++;
      ctx.audio.sfx('score', 'default');
      addLog(`建成竹筒蓄水滤器 Lv.${state.catcher}！每日清晨自动产水。`);
      renderPanel();
    }

    function doBuildRaft() {
      const costW = 3 + state.raft;
      const costF = 2 + state.raft;
      if (state.raft >= 4 || state.wood < costW || state.fiber < costF || !spendAp()) return;
      state.wood -= costW;
      state.fiber -= costF;
      state.raft++;
      ctx.audio.sfx('win', 'default');
      addLog(`推进木筏工程 → ${RAFT_STAGES[state.raft]}！`);
      state.score = calcScore();
      ctx.reportScore(state.score);
      renderPanel();
    }

    function doSail() {
      if (state.raft < 4 || state.status !== 'playing') return;
      if (state.weather.id === 'storm') {
        ctx.audio.sfx('error');
        addLog('今日台风肆虐，无法出海！请等明日放晴再启航。');
        renderPanel();
        return;
      }
      state.status = 'won';
      sailAnim = 0.01;
      state.score = calcScore();
      ctx.reportScore(state.score);
      ctx.reportState('won');
      ctx.audio.sfx('win', 'default');
      addLog(`第${state.day}天扬帆破浪，成功驶离孤岛！`);
      renderPanel();
      showEndModal(true);
    }

    function endDay() {
      if (state.status !== 'playing' || pendingEvent) return;

      // Nightly survival consumption
      state.hunger = clamp(state.hunger - 16, 0, 100);
      state.thirst = clamp(state.thirst - state.weather.thirstCost, 0, 100);

      let notes = [];
      if (state.hunger === 0) {
        state.hp = clamp(state.hp - 16, 0, 100);
        notes.push('极度饥饿-16生命');
      }
      if (state.thirst === 0) {
        state.hp = clamp(state.hp - 20, 0, 100);
        notes.push('严重脱水-20生命');
      }

      // Storm check
      if (state.weather.stormDmg > 0) {
        const dmg = Math.max(4, state.weather.stormDmg - state.shelter * 9);
        state.hp = clamp(state.hp - dmg, 0, 100);
        notes.push(`台风袭岛(遮雨棚Lv.${state.shelter}抵挡部分伤害)-${dmg}生命`);
        ctx.audio.sfx('hit');
      }

      // Passive rain catcher bonus
      if (state.catcher > 0) {
        const rainMult = (state.weather.id === 'rain' || state.weather.id === 'storm') ? 2 : 1;
        const autoW = state.catcher * rainMult;
        state.water += autoW;
        notes.push(`蓄水器收集淡水+${autoW}`);
      } else if (state.weather.id === 'rain') {
        state.water += 1;
        notes.push('阵雨积水+1');
      }

      // Well-fed natural recovery
      if (state.hunger >= 60 && state.thirst >= 60 && state.hp > 0) {
        state.hp = clamp(state.hp + 6, 0, 100);
      }

      if (state.hp <= 0) {
        state.status = 'gameover';
        state.score = calcScore();
        ctx.reportScore(state.score);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose');
        addLog(`体力耗尽倒在海滩…… (${notes.join('，')})`);
        renderPanel();
        showEndModal(false);
        return;
      }

      // Advance day
      state.day++;
      state.weather = state.nextWeather;
      state.nextWeather = pickWeather(state.day + 1);
      state.maxAp = (state.hunger < 25 || state.thirst < 25) ? 2 : 3;
      state.ap = state.maxAp;
      state.score = calcScore();
      ctx.reportScore(state.score);

      ctx.audio.sfx('click', 'paper');
      addLog(`黎明到来，天气转${state.weather.name}${notes.length ? '（' + notes.join('；') + '）' : ''}。`);

      // Trigger island encounter every 3 days (if not typhoon day)
      if (state.day >= 3 && state.day % 3 === 0 && state.weather.id !== 'storm') {
        pendingEvent = EVENTS[Math.floor(Math.random() * EVENTS.length)];
        showEventModal(pendingEvent);
      }

      renderPanel();
    }

    function showEventModal(ev) {
      modal.style.display = 'flex';
      modal.innerHTML = '';
      const box = document.createElement('div');
      box.style.cssText = `
        background:#fef3c7; border:2px solid #ea580c; border-radius:8px;
        padding:16px 18px; max-width:340px; width:100%;
        box-shadow:0 12px 28px rgba(0,0,0,0.32); text-align:left;
      `;
      box.innerHTML = `
        <div style="font-size:11px;font-weight:800;color:#0891b2;letter-spacing:2px;margin-bottom:4px;">POSTCARD DISPATCH · 孤岛奇遇</div>
        <div style="font-size:18px;font-weight:800;color:#9a3412;margin-bottom:6px;">${ev.title}</div>
        <div style="font-size:13px;line-height:1.6;color:#334155;margin-bottom:14px;">${ev.text}</div>
      `;
      const btnWrap = document.createElement('div');
      btnWrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
      ev.choices.forEach((ch) => {
        const disabled = ch.cond && !ch.cond(state);
        const btn = document.createElement('button');
        btn.textContent = ch.label;
        btn.disabled = !!disabled;
        btn.style.cssText = `
          padding:9px 12px; border-radius:6px; border:1.5px solid #0891b2;
          background:${disabled ? '#e7e0c9' : '#ffffff'}; color:${disabled ? '#94a3b8' : '#0f172a'};
          font-size:12px; font-weight:700; cursor:${disabled ? 'not-allowed' : 'pointer'}; text-align:left;
        `;
        btn.onclick = () => {
          const resultText = ch.fn(state);
          ctx.audio.sfx('coin');
          addLog(resultText);
          pendingEvent = null;
          modal.style.display = 'none';
          renderPanel();
        };
        btnWrap.appendChild(btn);
      });
      box.appendChild(btnWrap);
      modal.appendChild(box);
    }

    function showEndModal(won) {
      modal.style.display = 'flex';
      modal.innerHTML = '';
      const box = document.createElement('div');
      box.style.cssText = `
        background:#fef3c7; border:3px solid ${won ? '#0891b2' : '#ea580c'}; border-radius:10px;
        padding:20px 22px; max-width:340px; width:100%; text-align:center;
        box-shadow:0 14px 32px rgba(0,0,0,0.35);
      `;
      box.innerHTML = `
        <div style="display:inline-block;border:2px dashed ${won ? '#0891b2' : '#ea580c'};padding:2px 10px;font-size:11px;font-weight:800;color:${won ? '#0891b2' : '#ea580c'};letter-spacing:2px;margin-bottom:8px;">
          ${won ? 'AIR MAIL · 逃生纪念邮戳' : 'SOS · 漂流瓶遗信'}
        </div>
        <div style="font-size:22px;font-weight:900;color:#1c2d35;margin-bottom:6px;">
          ${won ? '⛵ 扬帆逃离孤岛！' : '🌊 荒岛求生终结'}
        </div>
        <div style="font-size:13px;line-height:1.7;color:#475569;margin-bottom:14px;">
          ${won
            ? `你在第 <b>${state.day}</b> 天成功造完远洋木筏，趁着好风重返文明世界！`
            : `你在孤岛坚持了 <b>${state.day}</b> 天，木筏进度 ${state.raft * 25}%。调整取水与防风策略再试一次吧！`}
          <br/>最终求生评分：<b style="color:#ea580c;font-size:16px;">${state.score}</b>
        </div>
      `;
      const btn = document.createElement('button');
      btn.textContent = '↻ 开启新的孤岛航程';
      btn.style.cssText = `
        padding:10px 20px; border:none; border-radius:6px;
        background:#ea580c; color:#fff; font-size:14px; font-weight:800; cursor:pointer;
      `;
      btn.onclick = () => {
        modal.style.display = 'none';
        initState();
        renderPanel();
      };
      box.appendChild(btn);
      modal.appendChild(box);
    }

    function barHtml(label, val, color) {
      return `
        <div style="flex:1;min-width:85px;">
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:2px;">
            <span>${label}</span><span>${val}</span>
          </div>
          <div style="height:7px;background:rgba(28,45,53,0.13);border-radius:4px;overflow:hidden;">
            <div style="width:${val}%;height:100%;background:${color};transition:width 0.25s;"></div>
          </div>
        </div>
      `;
    }

    function makeActionBtn(label, sub, enabled, accent, onClick) {
      const b = document.createElement('button');
      b.disabled = !enabled;
      b.style.cssText = `
        padding:6px 8px; border-radius:6px; text-align:left; cursor:${enabled ? 'pointer' : 'not-allowed'};
        border:1.5px solid ${enabled ? accent : 'rgba(146,64,14,0.22)'};
        background:${enabled ? '#fffbeb' : 'rgba(254,243,199,0.55)'};
        opacity:${enabled ? '1' : '0.52'};
        display:flex; flex-direction:column; gap:1px; transition:transform 0.08s;
      `;
      b.innerHTML = `
        <span style="font-size:12px;font-weight:800;color:#1c2d35;">${label}</span>
        <span style="font-size:10px;color:#64748b;">${sub}</span>
      `;
      b.onclick = onClick;
      return b;
    }

    function renderPanel() {
      updateHud();
      panel.innerHTML = '';

      // 1. Vitals & Weather Forecast Row
      const topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;';
      topRow.innerHTML = `
        ${barHtml('❤️ 生命', state.hp, state.hp < 30 ? '#dc2626' : '#ea580c')}
        ${barHtml('🍖 饱食', state.hunger, state.hunger < 25 ? '#dc2626' : '#d97706')}
        ${barHtml('💧 水分', state.thirst, state.thirst < 25 ? '#dc2626' : '#0891b2')}
        <div style="padding:4px 8px;border-radius:6px;background:${state.nextWeather.id === 'storm' ? '#fee2e2' : '#e0f2fe'};border:1px solid ${state.nextWeather.id === 'storm' ? '#dc2626' : '#0891b2'};font-size:11px;font-weight:800;color:#1c2d35;">
          明日：${state.nextWeather.icon}${state.nextWeather.name}
        </div>
      `;
      panel.appendChild(topRow);

      // 2. Inventory & AP Strip
      const invRow = document.createElement('div');
      invRow.style.cssText = `
        display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:6px;
        padding:5px 9px; border-radius:6px; background:rgba(8,145,178,0.09);
        border:1px dashed rgba(8,145,178,0.35); font-size:12px; font-weight:700;
      `;
      invRow.innerHTML = `
        <span>🪵木材 <b>${state.wood}</b> · 🌿藤蔓 <b>${state.fiber}</b> · 🐟鲜鱼 <b>${state.food}</b> · 🥥淡水 <b>${state.water}</b></span>
        <span style="color:#ea580c;">⚡ 今日行动点: ${'●'.repeat(state.ap)}${'○'.repeat(state.maxAp - state.ap)} (${state.ap}/${state.maxAp})</span>
      `;
      panel.appendChild(invRow);

      // 3. Action Grid (Gather + Quick Eat/Drink + Build)
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit, minmax(128px, 1fr));gap:6px;';
      const canAct = state.ap > 0 && state.status === 'playing';

      grid.appendChild(makeActionBtn('🌴 丛林采集', '1AP · 得木材+藤蔓', canAct, '#15803d', doGather));
      grid.appendChild(makeActionBtn('🐟 礁石捕鱼', '1AP · 得鲜鱼食物', canAct, '#0891b2', doFish));
      grid.appendChild(makeActionBtn('💧 收集淡水', state.weather.id === 'rain' ? '1AP · 雨天+4水!' : '1AP · 得淡水+2', canAct, '#0284c7', doWater));
      grid.appendChild(makeActionBtn('🔥 篝火休整', `1AP · 生命+${18 + state.shelter * 6}`, canAct && state.hp < 100, '#ea580c', doRest));

      grid.appendChild(makeActionBtn('🍽️ 吃鲜鱼 (免AP)', `余${state.food} · 饱食+34`, state.food > 0 && state.hunger < 100 && state.status === 'playing', '#d97706', doEat));
      grid.appendChild(makeActionBtn('🥤 喝淡水 (免AP)', `余${state.water} · 水分+38`, state.water > 0 && state.thirst < 100 && state.status === 'playing', '#0891b2', doDrink));

      const shW = 2 + state.shelter * 2;
      const shF = 1 + state.shelter;
      grid.appendChild(makeActionBtn(
        `⛺ 遮雨棚 Lv.${state.shelter}/3`,
        state.shelter >= 3 ? '已满级·无惧台风' : `1AP · ${shW}木 ${shF}藤`,
        canAct && state.shelter < 3 && state.wood >= shW && state.fiber >= shF,
        '#92400e',
        doBuildShelter
      ));

      const caW = 2 + state.catcher;
      grid.appendChild(makeActionBtn(
        `🪣 蓄水器 Lv.${state.catcher}/2`,
        state.catcher >= 2 ? '每日自动蓄水' : `1AP · ${caW}木 2藤`,
        canAct && state.catcher < 2 && state.wood >= caW && state.fiber >= 2,
        '#0e7490',
        doBuildCatcher
      ));

      panel.appendChild(grid);

      // 4. Primary Bottom Controls: Build Raft / Sail + End Day
      const ctaRow = document.createElement('div');
      ctaRow.style.cssText = 'display:flex;gap:8px;align-items:stretch;';

      const raftBtn = document.createElement('button');
      if (state.raft < 4) {
        const rw = 3 + state.raft;
        const rf = 2 + state.raft;
        const ok = canAct && state.wood >= rw && state.fiber >= rf;
        raftBtn.disabled = !ok;
        raftBtn.textContent = `🪵 建造木筏 (${state.raft * 25}%→${(state.raft + 1) * 25}%) · 需${rw}木${rf}藤`;
        raftBtn.style.cssText = `
          flex:1.4; padding:8px 10px; border-radius:6px; border:2px solid #92400e;
          background:${ok ? '#f59e0b' : '#e7dfc6'}; color:${ok ? '#1c2d35' : '#78716c'};
          font-size:12px; font-weight:800; cursor:${ok ? 'pointer' : 'not-allowed'};
        `;
        raftBtn.onclick = doBuildRaft;
      } else {
        const blocked = state.weather.id === 'storm';
        raftBtn.textContent = blocked ? '⛈️ 台风停航（请先入夜等放晴）' : '⛵ 木筏已就绪 · 扬帆逃离孤岛！';
        raftBtn.style.cssText = `
          flex:1.4; padding:8px 10px; border-radius:6px; border:2px solid #9a3412;
          background:${blocked ? '#94a3b8' : '#ea580c'}; color:#fff;
          font-size:13px; font-weight:900; cursor:pointer;
        `;
        raftBtn.onclick = doSail;
      }

      const nextDayBtn = document.createElement('button');
      nextDayBtn.textContent = state.ap === 0 ? '🌙 行动耗尽 · 入夜结算 ▶' : '🌙 结束今日';
      nextDayBtn.style.cssText = `
        flex:1; padding:8px 10px; border-radius:6px; border:2px solid #0e7490;
        background:${state.ap === 0 ? '#0891b2' : '#ecfeff'}; color:${state.ap === 0 ? '#fff' : '#0e7490'};
        font-size:12px; font-weight:800; cursor:pointer;
      `;
      nextDayBtn.onclick = endDay;

      ctaRow.appendChild(raftBtn);
      ctaRow.appendChild(nextDayBtn);
      panel.appendChild(ctaRow);

      // 5. Postcard Journal Log
      const logBox = document.createElement('div');
      logBox.style.cssText = `
        background:rgba(255,255,255,0.58); border-top:1.5px dashed rgba(146,64,14,0.3);
        padding:6px 8px; border-radius:4px; font-size:11px; line-height:1.5; color:#334155;
      `;
      logBox.innerHTML = state.logs.slice(0, 3).map((l, i) => `<div style="opacity:${i === 0 ? 1 : 0.68};">${l}</div>`).join('');
      panel.appendChild(logBox);
    }

    // Gouache Tropical Postcard Illustration Renderer
    function drawScene(t) {
      const w = SW;
      const h = SH;
      const horizon = h * 0.56;
      const isStorm = state.weather.id === 'storm';
      const isRain = state.weather.id === 'rain';
      const isHot = state.weather.id === 'hot';

      // Sky gouache gradient
      const sky = g.createLinearGradient(0, 0, 0, horizon);
      if (isStorm) {
        sky.addColorStop(0, '#1e3a4c');
        sky.addColorStop(1, '#476b7a');
      } else if (isRain) {
        sky.addColorStop(0, '#38778a');
        sky.addColorStop(1, '#a5d8dd');
      } else if (isHot) {
        sky.addColorStop(0, '#ea580c');
        sky.addColorStop(0.55, '#fb923c');
        sky.addColorStop(1, '#fef3c7');
      } else {
        sky.addColorStop(0, '#0891b2');
        sky.addColorStop(0.65, '#67e8f9');
        sky.addColorStop(1, '#fef3c7');
      }
      g.fillStyle = sky;
      g.fillRect(0, 0, w, horizon);

      // Sun disk (unless storm)
      if (!isStorm) {
        const sx = w * 0.74;
        const sy = horizon * (isHot ? 0.34 : 0.48);
        g.fillStyle = isHot ? '#fff7ed' : '#fde68a';
        g.beginPath();
        g.arc(sx, sy, isHot ? 26 : 20, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(234, 88, 12, 0.2)';
        g.beginPath();
        g.arc(sx, sy, isHot ? 38 : 28, 0, Math.PI * 2);
        g.fill();
      }

      // Drifting watercolor clouds
      for (let i = 0; i < 4; i++) {
        const cx = ((i * w * 0.3 + t * (isStorm ? 26 : 9)) % (w + 120)) - 60;
        const cy = 22 + (i % 2) * 18;
        g.fillStyle = isStorm ? 'rgba(30,41,59,0.65)' : 'rgba(255,251,235,0.72)';
        g.beginPath();
        g.arc(cx, cy, 18, 0, Math.PI * 2);
        g.arc(cx + 18, cy - 4, 22, 0, Math.PI * 2);
        g.arc(cx + 38, cy + 1, 16, 0, Math.PI * 2);
        g.fill();
      }

      // Distant volcanic islet silhouette
      g.fillStyle = isStorm ? 'rgba(28,45,53,0.45)' : 'rgba(14,116,144,0.32)';
      g.beginPath();
      g.moveTo(w * 0.56, horizon);
      g.quadraticCurveTo(w * 0.66, horizon - 32, w * 0.76, horizon);
      g.fill();

      // Turquoise ocean + layered gouache waves
      const sea = g.createLinearGradient(0, horizon, 0, h);
      sea.addColorStop(0, isStorm ? '#0f3d4c' : '#0891b2');
      sea.addColorStop(1, isStorm ? '#082530' : '#06b6d4');
      g.fillStyle = sea;
      g.fillRect(0, horizon, w, h - horizon);

      g.strokeStyle = 'rgba(254, 243, 199, 0.36)';
      g.lineWidth = 2;
      for (let row = 0; row < 4; row++) {
        const wy = horizon + 10 + row * 14;
        g.beginPath();
        for (let x = 0; x <= w; x += 24) {
          const dy = Math.sin(x * 0.04 + t * (isStorm ? 5 : 2) + row) * (isStorm ? 4 : 2);
          if (x === 0) g.moveTo(x, wy + dy);
          else g.lineTo(x, wy + dy);
        }
        g.stroke();
      }

      // Warm gouache sandy island shore (left-center cove)
      g.fillStyle = '#fde68a';
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, horizon + 8);
      g.quadraticCurveTo(w * 0.34, horizon - 4, w * 0.64, h);
      g.closePath();
      g.fill();

      // Wet sand rim
      g.strokeStyle = 'rgba(234, 88, 12, 0.25)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, horizon + 10);
      g.quadraticCurveTo(w * 0.34, horizon - 2, w * 0.64, h);
      g.stroke();

      // Swaying palm trees
      const sway = Math.sin(t * (isStorm ? 7 : 1.8)) * (isStorm ? 12 : 4);
      const drawPalm = (bx, by, scale) => {
        const tx = bx + 12 * scale + sway * scale;
        const ty = by - 56 * scale;
        g.strokeStyle = '#92400e';
        g.lineWidth = 6 * scale;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx + 14 * scale, by - 28 * scale, tx, ty);
        g.stroke();

        // Fronds
        g.fillStyle = '#15803d';
        for (let i = 0; i < 5; i++) {
          const ang = -Math.PI * 0.95 + i * 0.52 + sway * 0.015;
          g.save();
          g.translate(tx, ty);
          g.rotate(ang);
          g.beginPath();
          g.ellipse(16 * scale, 0, 18 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      };
      drawPalm(w * 0.11, horizon + 34, 1.05);
      drawPalm(w * 0.23, horizon + 24, 0.78);

      // Shelter upgrade on beach
      const shX = w * 0.29;
      const shY = horizon + 36;
      if (state.shelter > 0) {
        g.fillStyle = state.shelter >= 3 ? '#9a3412' : '#b45309';
        g.fillRect(shX - 16, shY - 18, 32, 18);
        g.fillStyle = state.shelter >= 2 ? '#ea580c' : '#166534';
        g.beginPath();
        g.moveTo(shX - 24, shY - 16);
        g.lineTo(shX, shY - 32 - state.shelter * 3);
        g.lineTo(shX + 24, shY - 16);
        g.closePath();
        g.fill();
      }

      // Campfire
      const fx = w * 0.19;
      const fy = horizon + 46;
      g.fillStyle = '#78350f';
      g.fillRect(fx - 7, fy, 14, 4);
      const fl = 8 + Math.sin(t * 14) * 2.5;
      g.fillStyle = '#ea580c';
      g.beginPath();
      g.moveTo(fx - 6, fy);
      g.quadraticCurveTo(fx, fy - fl * 1.5, fx + 6, fy);
      g.fill();
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(fx, fy - 3, 3.2, 0, Math.PI * 2);
      g.fill();

      // Raft on shoreline (sails out to sea on win!)
      if (state.raft > 0) {
        const sailOffset = sailAnim > 0 ? sailAnim * w * 0.35 : 0;
        const rx = w * 0.56 + sailOffset;
        const ry = horizon + 36 + Math.sin(t * 3) * 2.5 - sailAnim * 8;
        // Logs
        g.fillStyle = '#92400e';
        g.strokeStyle = '#451a03';
        g.lineWidth = 1.4;
        g.beginPath();
        g.roundRect(rx - 22, ry, 44, 10, 4);
        g.fill();
        g.stroke();
        if (state.raft >= 2) {
          g.fillStyle = '#d97706';
          g.fillRect(rx - 18, ry - 4, 36, 5);
        }
        if (state.raft >= 3) {
          g.strokeStyle = '#78350f';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(rx, ry - 4);
          g.lineTo(rx, ry - 38);
          g.stroke();
          // Gouache cream & coral sail
          g.fillStyle = '#fffbeb';
          g.beginPath();
          g.moveTo(rx + 2, ry - 36);
          g.quadraticCurveTo(rx + 26, ry - 22, rx + 2, ry - 9);
          g.closePath();
          g.fill();
        }
        if (state.raft >= 4) {
          g.fillStyle = '#ea580c';
          g.beginPath();
          g.moveTo(rx, ry - 38);
          g.lineTo(rx + 14, ry - 34);
          g.lineTo(rx, ry - 30);
          g.closePath();
          g.fill();
        }
      }

      // Rain / Typhoon streaks
      if (isRain || isStorm) {
        g.strokeStyle = isStorm ? 'rgba(226,232,240,0.58)' : 'rgba(224,242,254,0.45)';
        g.lineWidth = isStorm ? 1.8 : 1.2;
        g.beginPath();
        for (const d of raindrops) {
          const rx = ((d.x * w - t * (isStorm ? 220 : 60)) % w + w) % w;
          const ry = ((d.y * h + t * (isStorm ? 360 : 210) * d.s) % h);
          g.moveTo(rx, ry);
          g.lineTo(rx - (isStorm ? 9 : 3), ry + 13);
        }
        g.stroke();
      }

      // Vintage Postcard Stamp & Postmark in top corners
      g.save();
      g.fillStyle = 'rgba(254, 243, 199, 0.9)';
      g.strokeStyle = '#ea580c';
      g.lineWidth = 1.5;
      g.fillRect(10, 10, 128, 34);
      g.strokeRect(10, 10, 128, 34);
      g.fillStyle = '#9a3412';
      g.font = '800 12px "PingFang SC", sans-serif';
      g.fillText(`第 ${state.day} 天 · ${state.weather.icon}${state.weather.name}`, 17, 25);
      g.fillStyle = '#0e7490';
      g.font = '700 10px "PingFang SC", sans-serif';
      g.fillText(`木筏 ${state.raft * 25}% · 遮雨棚 Lv.${state.shelter}`, 17, 38);

      // Circular postal stamp top-right
      g.translate(w - 36, 32);
      g.rotate(-0.18);
      g.strokeStyle = 'rgba(234, 88, 12, 0.72)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(0, 0, 21, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(234, 88, 12, 0.85)';
      g.font = '800 8px monospace';
      g.textAlign = 'center';
      g.fillText('PACIFIC', 0, -4);
      g.fillText(`DAY ${String(state.day).padStart(2, '0')}`, 0, 7);
      g.restore();

      if (animPulse > 0) {
        g.fillStyle = `rgba(254, 243, 199, ${animPulse * 0.16})`;
        g.fillRect(0, 0, w, h);
      }
    }

    ctx.onResize(() => {
      const sz = surface.resize();
      SW = sz.w;
      SH = sz.h;
    });

    initState();
    renderPanel();

    ctx.raf((dt, t) => {
      if (animPulse > 0) animPulse = Math.max(0, animPulse - dt * 4);
      if (sailAnim > 0 && sailAnim < 1.2) sailAnim += dt * 0.45;
      drawScene(t);
    });

    return {
      destroy() {},
      restart() {
        modal.style.display = 'none';
        initState();
        renderPanel();
      },
    };
  },
};
