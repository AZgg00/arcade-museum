// g086 — 蜂蜡字母拼词 (Beeswax Spelling Bee)
// Visual Style: 暖黄蜂蜡插画 | Palette: #fef9c3, #d97706, #292524

const PUZZLES = [
  {
    name: '花园晨露', center: 'G', outer: ['A', 'D', 'E', 'N', 'R', 'S'],
    words: [
      'aged','ages','anger','angered','angers','danger','dangers','drag','dragged','drags',
      'dreg','dregs','eager','edge','edged','edges','egad','engage','engaged','engages',
      'gage','gaged','gages','gander','ganders','gang','ganged','gangs','garage','garaged',
      'garages','garden','gardened','gardens','gear','geared','gears','gene','genes','grad',
      'grade','graded','grades','grads','grand','grande','grander','grange','grass','greed',
      'green','greens','nags','rage','raged','rages','rang','range','ranged','ranges',
      'saga','sagas','sage','sager','sages','sang','snag','snagged','snags',
    ],
  },
  {
    name: '暖阳星辰', center: 'L', outer: ['A', 'E', 'N', 'P', 'S', 'T'],
    words: [
      'alas','ales','alps','appel','apple','apples','atlas','eels','elan','else','lane',
      'lanes','laps','lapse','lapses','last','lasts','late','lean',
      'leans','leant','leap','leaps','leapt','least','lens','lenses','lent','less',
      'lessen','lest','lets','neal','nestle','pale','pales','palest','pall','palls',
      'panel','panels','pastel','pastels','peal','peals','peel','peels','pelt','pelts',
      'penal','petal','petals','plan','plane','planes','planet','planets','plans','plant',
      'plants','plate','platen','platens','plates','plea','pleas','pleasant','please','pleases',
      'pleat','pleats','sale','sales','salt','salts','seal','seals','sell','sells','sepal',
      'sepals','slap','slaps','slat','slate','slates','slats','sleep','sleeps','sleet',
      'slept','spelt','stale','stall','stalls','staple','staples','steal','steals','steel',
      'steels','tale','talent','talents','tales','tall','tell','tells',
    ],
  },
  {
    name: '蜂巢茶室', center: 'H', outer: ['A', 'E', 'N', 'O', 'R', 'T'],
    words: [
      'aether','another','anther','earth','earthen','ether','hare','hart','hate','hater',
      'hath','hear','heart','hearth','heat','heater','heath','heather','henna','here','hero',
      'heron','hoar','hone','honor','hoot','horn','hornet','hoth','nether','north','oath',
      'other','rather','rhea','tether','than','that','thee','then','there','thereon',
      'theta','thorn','three','throat','throe','throne','tooth','torah',
    ],
  },
  {
    name: '厨间蜜罐', center: 'C', outer: ['E', 'H', 'I', 'K', 'N', 'T'],
    words: [
      'check','cheek','chic','chick','chicken','chin','chine','chink','cinch','cite',
      'etch','ethnic','heck','hick','inch','itch','kick','kinetic','kitchen','neck',
      'nice','niche','nick','tech','thick','thicken','tick','ticket',
    ],
  },
  {
    name: '林间采蜜', center: 'B', outer: ['A', 'E', 'G', 'I', 'N', 'R'],
    words: [
      'abbe','babe','baggie','bagging','bane','bang','banger','banging','banner','barb',
      'bare','baring','barge','barging','barn','barrage','barrier','bean','bear','bearing',
      'been','beer','began','beggar','begging','begin','being','berg','bier','binge',
      'brag','bragging','brain','bran','bribe','bribing','brie','brig','brine','bring',
      'bringer','bringing','ebbing','gabbing','garb','gibber','grab','grabbing','nabbing',
      'rebar',
    ],
  },
  {
    name: '琥珀时计', center: 'M', outer: ['A', 'E', 'I', 'N', 'R', 'T'],
    words: [
      'aimer','amen','ammeter','animate','anime','armer','enema','inmate','intimate','item',
      'maim','main','mane','mania','manna','manner','mare','marina','marinate','marine',
      'mariner','mart','martinet','martini','mate','materia','matte','matter','mean',
      'meaner','meant','meat','meet','mentee','mere','merit','meter','mime','minaret',
      'mine','miner','mint','minter','mintier','mire','mite','miter','mitt','mitten',
      'name','namer','raiment','ramen','ream','remain','reman','remit','rename','reteam',
      'retime','tamarin','tame','tamer','team','teammate','teatime','teem','term',
      'terminate','time','timer','tram','trim','trimmer',
    ],
  },
];

// Filter each puzzle cleanly at load time so only strictly valid words remain
const CLEAN_PUZZLES = PUZZLES.map((p) => {
  const allowed = new Set([p.center, ...p.outer]);
  const valid = [...new Set(p.words.map((w) => w.toUpperCase()))].filter((w) => {
    if (w.length < 4 || !w.includes(p.center)) return false;
    for (const ch of w) if (!allowed.has(ch)) return false;
    return true;
  }).sort();
  const isPangram = (w) => {
    for (const ch of allowed) if (!w.includes(ch)) return false;
    return true;
  };
  const wordPts = (w) => (w.length === 4 ? 1 : w.length) + (isPangram(w) ? 7 : 0);
  const maxPts = valid.reduce((acc, w) => acc + wordPts(w), 0);
  const pangrams = valid.filter(isPangram);
  return { ...p, valid, validSet: new Set(valid), maxPts, pangrams, isPangram, wordPts };
});

const RANKS = [
  { name: '幼蜂', pct: 0 },
  { name: '采蜜', pct: 0.08 },
  { name: '酿蜜', pct: 0.18 },
  { name: '蜂匠', pct: 0.32 },
  { name: '琥珀', pct: 0.50 },
  { name: '金蜂', pct: 0.68 },
  { name: '蜂王', pct: 0.85 },
];

const CSS = `
.g086{width:100%;height:100%;box-sizing:border-box;overflow:auto;padding:12px 16px;font-family:"PingFang SC","Noto Serif SC",Georgia,serif;color:#292524;
  background:radial-gradient(circle at 14% 16%,rgba(251,191,36,.32),transparent 40%),
  radial-gradient(circle at 88% 82%,rgba(217,119,6,.22),transparent 42%),
  radial-gradient(circle at 78% 12%,rgba(253,224,71,.35),transparent 34%),#fef9c3;
  display:flex;flex-direction:column;gap:10px;user-select:none;position:relative}
.g086-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.g086-hives{display:flex;flex-wrap:wrap;gap:5px}
.g086-hivebtn{background:rgba(255,251,235,.85);border:1.5px solid #d97706;color:#78350f;padding:4px 9px;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer;transition:all .15s}
.g086-hivebtn.active{background:#d97706;color:#fef9c3;box-shadow:0 2px 6px rgba(180,83,9,.32)}
.g086-rankwrap{background:rgba(255,251,235,.82);border:1.5px solid rgba(217,119,6,.38);border-radius:12px;padding:8px 12px;display:flex;flex-direction:column;gap:5px}
.g086-rankrow{display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:700;color:#78350f}
.g086-track{position:relative;height:10px;background:#fde68a;border-radius:999px;overflow:hidden;border:1px solid rgba(217,119,6,.3)}
.g086-fill{height:100%;background:linear-gradient(90deg,#f59e0b,#d97706);border-radius:999px;transition:width .35s cubic-bezier(.22,1,.36,1)}
.g086-body{display:grid;grid-template-columns:minmax(270px,1.05fr) minmax(220px,0.95fr);gap:14px;align-items:start;flex:1}
@media (max-width:700px){.g086-body{grid-template-columns:1fr}}
.g086-left{display:flex;flex-direction:column;align-items:center;gap:10px}
.g086-inputbox{min-height:42px;display:flex;align-items:center;justify-content:center;gap:2px;font-size:28px;font-weight:900;letter-spacing:2px;padding:2px 14px;border-bottom:2.5px dashed rgba(180,83,9,.45);min-width:210px;position:relative}
.g086-inputbox.shake{animation:g086shk .3s}
.g086-ch-c{color:#d97706}.g086-ch-o{color:#292524}.g086-ch-bad{color:#b91c1c;opacity:.55}
.g086-caret{width:2.5px;height:26px;background:#d97706;animation:g086bl 1s infinite}
.g086-toast{min-height:22px;font-size:13px;font-weight:700;color:#92400e;text-align:center;transition:opacity .2s}
.g086-toast.good{color:#15803d}.g086-toast.pan{color:#b45309;font-size:14px}.g086-toast.err{color:#b91c1c}
.g086-comb{position:relative;width:256px;height:244px;margin:2px 0}
.g086-hex{position:absolute;width:80px;height:70px;left:88px;top:87px;border:none;background:none;padding:0;cursor:pointer;display:grid;place-items:center;transition:transform .14s ease}
.g086-hex svg{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 3px 4px rgba(120,53,15,.22))}
.g086-hex span{position:relative;z-index:1;font-size:25px;font-weight:900;color:#292524;pointer-events:none}
.g086-hex.center span{color:#fffbeb;text-shadow:0 1px 2px rgba(120,53,15,.45)}
.g086-hex:hover{filter:brightness(1.04)}
.g086-hex:active{transform:scale(.91)}
.g086-ctrls{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.g086-btn{background:#fffbeb;border:1.5px solid #b45309;color:#292524;padding:6px 14px;border-radius:999px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 4px rgba(120,53,15,.15);transition:all .12s}
.g086-btn:hover{background:#fde68a}
.g086-btn.primary{background:#d97706;color:#fef9c3;border-color:#92400e}
.g086-btn.primary:hover{background:#b45309}
.g086-right{background:rgba(255,251,235,.86);border:1.5px solid rgba(217,119,6,.42);border-radius:14px;padding:12px 13px;display:flex;flex-direction:column;gap:8px;box-shadow:0 4px 12px rgba(146,64,14,.1)}
.g086-rhdr{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:800;color:#78350f;border-bottom:1.5px solid rgba(217,119,6,.25);padding-bottom:6px}
.g086-pills{display:flex;flex-wrap:wrap;gap:6px;max-height:200px;overflow-y:auto;align-content:flex-start}
.g086-pill{background:#fef3c7;border:1px solid #d97706;color:#292524;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:.6px}
.g086-pill.pan{background:linear-gradient(135deg,#fbbf24,#d97706);color:#fffbeb;border-color:#92400e;box-shadow:0 2px 6px rgba(217,119,6,.35)}
.g086-hintbox{background:#fef9c3;border:1px dashed #d97706;border-radius:8px;padding:8px 10px;font-size:12px;color:#78350f;line-height:1.5}
.g086-pop{position:fixed;pointer-events:none;font-weight:900;font-size:16px;color:#b45309;animation:g086up .9s ease-out forwards;z-index:20}
@keyframes g086bl{0%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes g086shk{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
@keyframes g086up{0%{opacity:1;transform:translateY(0) scale(.9)}100%{opacity:0;transform:translateY(-36px) scale(1.15)}}
`;

export default {
  id: 'g086',
  mount(container, ctx) {
    container.innerHTML = '';
    const styleEl = document.createElement('style');
    styleEl.textContent = CSS;
    document.head.appendChild(styleEl);
    ctx.addCleanup(() => styleEl.remove());

    const root = document.createElement('div');
    root.className = 'g086';
    container.appendChild(root);

    let hiveIdx = 0;
    let outerOrder = [...CLEAN_PUZZLES[0].outer];
    let foundByHive = CLEAN_PUZZLES.map(() => new Set());
    let input = '';
    let toast = { text: '点击蜂巢字母或键盘拼出含中心金字的英文词（至少4字母）', kind: '' };
    let showHints = false;
    let revealedHint = '';
    let shakeFlag = false;

    function getHive() {
      return CLEAN_PUZZLES[hiveIdx];
    }

    function getHivePoints(idx = hiveIdx) {
      const p = CLEAN_PUZZLES[idx];
      let pts = 0;
      for (const w of foundByHive[idx]) pts += p.wordPts(w);
      return pts;
    }

    function getTotalScore() {
      let total = 0;
      for (let i = 0; i < CLEAN_PUZZLES.length; i++) total += getHivePoints(i);
      return total;
    }

    function getRank(pts, maxPts) {
      const ratio = maxPts > 0 ? pts / maxPts : 0;
      let cur = RANKS[0];
      let next = RANKS[1];
      for (let i = 0; i < RANKS.length; i++) {
        if (ratio >= RANKS[i].pct) {
          cur = RANKS[i];
          next = RANKS[i + 1] || null;
        }
      }
      return { cur, next, ratio };
    }

    function syncHud() {
      const p = getHive();
      const pts = getHivePoints();
      const { cur } = getRank(pts, p.maxPts);
      ctx.setHudInfo(`${p.name} · ${cur.name} · ${foundByHive[hiveIdx].size}/${p.valid.length}词 · 总分 ${getTotalScore()}`);
    }

    function switchHive(idx) {
      hiveIdx = idx;
      outerOrder = [...CLEAN_PUZZLES[idx].outer];
      input = '';
      revealedHint = '';
      toast = { text: `已进入「${CLEAN_PUZZLES[idx].name}」蜂巢，寻找全字母词冲刺蜂王！`, kind: '' };
      syncHud();
      render();
    }

    function shuffleOuter() {
      for (let i = outerOrder.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [outerOrder[i], outerOrder[j]] = [outerOrder[j], outerOrder[i]];
      }
      ctx.audio.sfx('click', 'paper');
      render();
    }

    function triggerShake(msg) {
      toast = { text: msg, kind: 'err' };
      shakeFlag = true;
      ctx.audio.sfx('error', 'wood');
      render();
      ctx.setTimeout(() => {
        shakeFlag = false;
        const box = root.querySelector('.g086-inputbox');
        if (box) box.classList.remove('shake');
      }, 320);
    }

    function addLetter(ch) {
      if (input.length >= 16) return;
      input += ch;
      const scale = [392, 440, 494, 523, 587, 659, 784];
      ctx.audio.playTone(scale[input.length % scale.length], 0.06, 'triangle', 0.22);
      render();
    }

    function submitWord() {
      const p = getHive();
      const w = input.toUpperCase();
      input = '';
      if (w.length < 4) return triggerShake('单词至少需要 4 个字母');
      if (!w.includes(p.center)) return triggerShake(`必须包含中心金字「${p.center}」`);
      const allowed = new Set([p.center, ...p.outer]);
      for (const ch of w) {
        if (!allowed.has(ch)) return triggerShake(`字母「${ch}」不在当前蜂巢中`);
      }
      if (foundByHive[hiveIdx].has(w)) return triggerShake(`「${w}」已经收录进蜜罐啦`);
      if (!p.validSet.has(w)) return triggerShake(`词典中未收录「${w}」`);

      foundByHive[hiveIdx].add(w);
      const pts = p.wordPts(w);
      const isPan = p.isPangram(w);
      const hivePts = getHivePoints();
      const total = getTotalScore();
      ctx.reportScore(total);

      if (isPan) {
        toast = { text: `👑 全字母词「${w}」！获得黄金暴击 +${pts} 分！`, kind: 'pan' };
        ctx.audio.sfx('win', 'default');
      } else {
        toast = { text: `🍯 收录「${w}」 +${pts} 分！`, kind: 'good' };
        ctx.audio.sfx('coin', 'guzheng');
      }

      const { ratio } = getRank(hivePts, p.maxPts);
      if (ratio >= 0.85) {
        ctx.reportState('won');
        toast = { text: `👑 晋升蜂王殿下！本蜂巢已达 ${hivePts}/${p.maxPts} 分！`, kind: 'pan' };
      }
      revealedHint = '';
      syncHud();
      render();
    }

    function revealOneHint() {
      const p = getHive();
      const remaining = p.valid.filter((w) => !foundByHive[hiveIdx].has(w));
      if (!remaining.length) {
        revealedHint = '本蜂巢所有单词已被你全部采尽！';
        render();
        return;
      }
      // Prefer hinting an unfound pangram first if player already found >= 4 words
      const unfoundPan = remaining.filter((w) => p.isPangram(w));
      const pick = (unfoundPan.length && foundByHive[hiveIdx].size >= 4)
        ? unfoundPan[0]
        : remaining[Math.floor(Math.random() * remaining.length)];
      const tag = p.isPangram(pick) ? '👑 全字母词' : '常规词';
      revealedHint = `${tag}提示：以「${pick.slice(0, 2)}」开头，共 ${pick.length} 个字母（${pick[0]}${'_'.repeat(pick.length - 1)}）`;
      ctx.audio.sfx('bell', 'default');
      render();
    }

    function buildPrefixSummary(p) {
      const counts = new Map();
      let panLeft = 0;
      for (const w of p.valid) {
        if (foundByHive[hiveIdx].has(w)) continue;
        if (p.isPangram(w)) panLeft++;
        const pre = w.slice(0, 2);
        counts.set(pre, (counts.get(pre) || 0) + 1);
      }
      const entries = [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
      if (!entries.length) return '已集齐本蜂巢全部词汇！';
      return `剩余全字母词：<b>${panLeft}</b> 个 · 词首分布：` +
        entries.map(([k, v]) => `<span>${k}-${v}</span>`).join(' · ');
    }

    function hexSvg(isCenter, idx) {
      const gid = isCenter ? 'g086gC' : `g086gO${idx}`;
      const c1 = isCenter ? '#fbbf24' : '#fffbeb';
      const c2 = isCenter ? '#d97706' : '#fde68a';
      const stroke = isCenter ? '#92400e' : '#d97706';
      return `<svg viewBox="0 0 100 88" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
        <polygon points="25,3 75,3 98,44 75,85 25,85 2,44" fill="url(#${gid})" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        <polyline points="28,11 72,11 89,41" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`;
    }

    function render() {
      const p = getHive();
      const allowed = new Set([p.center, ...p.outer]);
      const pts = getHivePoints();
      const { cur, next, ratio } = getRank(pts, p.maxPts);
      const foundList = [...foundByHive[hiveIdx]].sort();
      const nextPts = next ? Math.ceil(next.pct * p.maxPts) : p.maxPts;

      const hivesHtml = CLEAN_PUZZLES.map((h, i) =>
        `<button class="g086-hivebtn ${i === hiveIdx ? 'active' : ''}" data-hive="${i}">${h.name} (${foundByHive[i].size}/${h.valid.length})</button>`
      ).join('');

      const inputHtml = input.split('').map((ch) => {
        const cls = ch === p.center ? 'g086-ch-c' : allowed.has(ch) ? 'g086-ch-o' : 'g086-ch-bad';
        return `<span class="${cls}">${ch}</span>`;
      }).join('') + '<span class="g086-caret"></span>';

      // Exact hexagonal ring offsets (flat-top hexes around center)
      const rad = 76;
      const hexBtns = [
        `<button class="g086-hex center" data-ch="${p.center}" style="left:88px;top:87px">${hexSvg(true, 0)}<span>${p.center}</span></button>`,
        ...outerOrder.map((ch, i) => {
          const ang = -Math.PI / 2 + (i * Math.PI) / 3;
          const dx = Math.round(Math.cos(ang) * rad);
          const dy = Math.round(Math.sin(ang) * rad);
          return `<button class="g086-hex" data-ch="${ch}" style="left:${88 + dx}px;top:${87 + dy}px">${hexSvg(false, i)}<span>${ch}</span></button>`;
        }),
      ].join('');

      const pillsHtml = foundList.length
        ? foundList.map((w) => `<span class="g086-pill ${p.isPangram(w) ? 'pan' : ''}">${p.isPangram(w) ? '👑 ' : ''}${w}</span>`).join('')
        : '<div style="font-size:12px;color:#92400e;opacity:.75">蜜罐空空如也，拼出第一个 4+ 字母英文词吧！</div>';

      root.innerHTML = `
        <div class="g086-top">
          <div class="g086-hives">${hivesHtml}</div>
          <div style="font-size:12px;font-weight:800;color:#92400e">总蜜分：${getTotalScore()}</div>
        </div>
        <div class="g086-rankwrap">
          <div class="g086-rankrow">
            <span>段位：🐝 ${cur.name}（${pts} / ${p.maxPts} 分）</span>
            <span>${next ? `距「${next.name}」还差 ${Math.max(0, nextPts - pts)} 分` : '👑 已登顶蜂王殿下！'}</span>
          </div>
          <div class="g086-track"><div class="g086-fill" style="width:${Math.min(100, Math.round(ratio * 100))}%"></div></div>
        </div>
        <div class="g086-body">
          <div class="g086-left">
            <div class="g086-inputbox ${shakeFlag ? 'shake' : ''}">${inputHtml}</div>
            <div class="g086-toast ${toast.kind}">${toast.text}</div>
            <div class="g086-comb">${hexBtns}</div>
            <div class="g086-ctrls">
              <button class="g086-btn" data-act="del">删除</button>
              <button class="g086-btn" data-act="shuf">旋转洗牌</button>
              <button class="g086-btn primary" data-act="sub">提交采蜜</button>
            </div>
          </div>
          <div class="g086-right">
            <div class="g086-rhdr">
              <span>已采蜜词 (${foundList.length} / ${p.valid.length})</span>
              <div style="display:flex;gap:5px">
                <button class="g086-btn" style="padding:3px 9px;font-size:11px" data-act="grid">${showHints ? '隐藏分布' : '词首分布'}</button>
                <button class="g086-btn" style="padding:3px 9px;font-size:11px" data-act="hint">采蜜提示</button>
              </div>
            </div>
            ${revealedHint ? `<div class="g086-hintbox">💡 ${revealedHint}</div>` : ''}
            ${showHints ? `<div class="g086-hintbox">${buildPrefixSummary(p)}</div>` : ''}
            <div class="g086-pills">${pillsHtml}</div>
          </div>
        </div>
      `;
    }

    const onClick = (e) => {
      const hex = e.target.closest('.g086-hex');
      if (hex) {
        addLetter(hex.dataset.ch);
        return;
      }
      const hb = e.target.closest('.g086-hivebtn');
      if (hb) {
        ctx.audio.sfx('click', 'paper');
        switchHive(+hb.dataset.hive);
        return;
      }
      const btn = e.target.closest('[data-act]');
      if (btn) {
        const act = btn.dataset.act;
        if (act === 'del') {
          input = input.slice(0, -1);
          ctx.audio.sfx('click', 'paper');
          render();
        } else if (act === 'shuf') shuffleOuter();
        else if (act === 'sub') submitWord();
        else if (act === 'grid') {
          showHints = !showHints;
          ctx.audio.sfx('click', 'paper');
          render();
        } else if (act === 'hint') revealOneHint();
      }
    };

    root.addEventListener('click', onClick);
    ctx.addCleanup(() => root.removeEventListener('click', onClick));

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'Space') {
        shuffleOuter();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        if (input.length) {
          input = input.slice(0, -1);
          ctx.audio.sfx('click', 'paper');
          render();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitWord();
      } else if (/^[a-zA-Z]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        addLetter(e.key.toUpperCase());
      }
    }, 'keydown');

    syncHud();
    render();

    return {
      restart() {
        foundByHive = CLEAN_PUZZLES.map(() => new Set());
        input = '';
        revealedHint = '';
        showHints = false;
        ctx.reportScore(0);
        ctx.reportState('playing');
        switchHive(0);
      },
      destroy() {},
    };
  },
};
