// g067: 塔罗地牢构筑 (Tarot Mini Deckbuilder)
// Style: 暗黑奇幻塔罗牌 (Dark Fantasy Tarot) | Palette: ['#16121d', '#d4af37', '#9f1239']

const CARD_DEFS = {
  wand_strike:  { id: 'wand_strike',  num: 'I',    name: '权杖一击', cost: 1, type: 'atk',  dmg: 6,  desc: '造成 {D} 点伤害', art: 'wand' },
  coin_ward:    { id: 'coin_ward',    num: 'II',   name: '星币壁垒', cost: 1, type: 'def',  blk: 5,  desc: '获得 5 点护盾', art: 'pentacle' },
  hanged_venom: { id: 'hanged_venom', num: 'XII',  name: '倒吊毒刃', cost: 1, type: 'ven',  dmg: 4,  poison: 3, desc: '造成 {D} 伤害，施加 3 剧毒', art: 'venom' },
  hermit_eye:   { id: 'hermit_eye',   num: 'IX',   name: '隐士洞察', cost: 0, type: 'skl',  blk: 2,  draw: 2, desc: '获得 2 护盾，抽 2 张牌', art: 'lantern' },
  // Draftable Major & Minor Arcana pool
  chariot:      { id: 'chariot',      num: 'VII',  name: '战车冲锋', cost: 2, type: 'atk',  dmg: 14, vuln: 2, desc: '造成 {D} 伤害，施加 2 易伤', art: 'sword' },
  chalice:      { id: 'chalice',      num: 'XIV',  name: '圣杯愈合', cost: 1, type: 'skl',  blk: 5,  heal: 6, desc: '回复 6 生命，获得 5 护盾', art: 'cup' },
  death_scythe: { id: 'death_scythe', num: 'XIII', name: '死神镰刀', cost: 2, type: 'ven',  poison: 6, triggerPoison: true, desc: '施加 6 剧毒，立即触发一次剧毒伤害', art: 'scythe' },
  wheel:        { id: 'wheel',        num: 'X',    name: '命运之轮', cost: 1, type: 'skl',  draw: 3, energy: 1, desc: '抽 3 张牌，回复 1 点星能', art: 'wheel' },
  tower_bolt:   { id: 'tower_bolt',   num: 'XVI',  name: '高塔雷击', cost: 1, type: 'atk',  dmg: 4,  hits: 2, desc: '造成 {D}×2 次雷击伤害', art: 'tower' },
  strength_oath:{ id: 'strength_oath',num: 'VIII', name: '力量誓约', cost: 1, type: 'pwr',  str: 2,  draw: 1, exhaust: true, desc: '本战 +2 力量，抽 1 牌（消耗）', art: 'crown' },
  priestess:    { id: 'priestess',    num: 'II',   name: '女祭司帷幕', cost: 2, type: 'def', blk: 13, weak: 2, desc: '获得 13 护盾，施加 2 虚弱', art: 'moon' },
  devil_pact:   { id: 'devil_pact',   num: 'XV',   name: '恶魔契约', cost: 0, type: 'skl',  selfDmg: 3, energy: 2, draw: 2, desc: '失去 3 生命，+2 星能并抽 2 牌', art: 'devil' },
  sun_verdict:  { id: 'sun_verdict',  num: 'XIX',  name: '太阳审判', cost: 2, type: 'atk',  dmg: 7,  shieldBash: true, desc: '造成 {D} + 当前护盾值的伤害', art: 'sun' },
  justice:      { id: 'justice',      num: 'XI',   name: '正义天平', cost: 1, type: 'atk',  dmg: 7,  blk: 6, desc: '造成 {D} 伤害，获得 6 护盾', art: 'scale' },
  magician:     { id: 'magician',     num: 'I',    name: '魔术师连击', cost: 0, type: 'atk', dmg: 3,  comboBonus: 2, desc: '造成 {D} 伤害（本回合每出1牌+2）', art: 'wand' },
  venom_mist:   { id: 'venom_mist',   num: 'XVIII',name: '月蚀毒雾', cost: 1, type: 'ven',  doublePoison: true, blk: 4, exhaust: true, desc: '敌人剧毒翻倍，+4 护盾（消耗）', art: 'venom' },
  star_grace:   { id: 'star_grace',   num: 'XVII', name: '星辰加护', cost: 1, type: 'def',  blk: 7,  nextEnergy: 1, desc: '获得 7 护盾，下回合 +1 星能', art: 'star' },
  fool_gambit:  { id: 'fool_gambit',  num: '0',    name: '愚者狂想', cost: 1, type: 'atk',  dmg: 11, draw: 1, desc: '造成 {D} 伤害并抽 1 张牌', art: 'star' },
};

const DRAFT_POOL = [
  'chariot', 'chalice', 'death_scythe', 'wheel', 'tower_bolt', 'strength_oath',
  'priestess', 'devil_pact', 'sun_verdict', 'justice', 'magician', 'venom_mist',
  'star_grace', 'fool_gambit',
];

const ENEMIES = [
  {
    floor: 1, title: '第 I 层 · 影鸦斥候', sub: 'Shadow Crow', hp: 28, art: 'crow',
    intents: [
      { kind: 'atk', val: 7, label: '利爪突袭' },
      { kind: 'def_atk', val: 5, blk: 5, label: '羽翼格挡' },
      { kind: 'atk', val: 9, label: '俯冲啄击' },
    ],
  },
  {
    floor: 2, title: '第 II 层 · 铜甲圣骑士', sub: 'Bronze Templar', hp: 40, art: 'knight',
    intents: [
      { kind: 'def', blk: 10, label: '圣盾壁垒' },
      { kind: 'atk', val: 12, label: '重锤制裁' },
      { kind: 'atk_weak', val: 7, weak: 2, label: '威压斩击' },
    ],
  },
  {
    floor: 3, title: '第 III 层 · 瘟疫炼金师', sub: 'Plague Alchemist', hp: 50, art: 'alchemist',
    intents: [
      { kind: 'atk_vuln', val: 7, vuln: 2, label: '腐蚀药瓶' },
      { kind: 'def_buff', blk: 8, str: 2, label: '炼金沸腾' },
      { kind: 'multi', val: 5, hits: 2, label: '双瓶连掷' },
    ],
  },
  {
    floor: 4, title: '第 IV 层 · 猩红双子星', sub: 'Crimson Twins', hp: 62, art: 'twins',
    intents: [
      { kind: 'multi', val: 6, hits: 2, label: '双刃共舞' },
      { kind: 'def_buff', blk: 9, str: 2, label: '血月共鸣' },
      { kind: 'atk_vuln', val: 11, vuln: 1, label: '猩红贯穿' },
    ],
  },
  {
    floor: 5, title: '第 V 层 · 逆位高塔之主', sub: 'The Reversed Tower · 首领', hp: 86, art: 'boss',
    intents: [
      { kind: 'atk_weak', val: 11, weak: 2, label: '天穹崩裂' },
      { kind: 'multi', val: 6, hits: 3, label: '雷罚三连' },
      { kind: 'def_buff', blk: 14, str: 2, label: '逆位护界' },
      { kind: 'atk_vuln', val: 15, vuln: 2, label: '高塔坠落' },
    ],
  },
];

function cardArtSvg(kind, accent) {
  const s = `stroke="${accent}" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"`;
  switch (kind) {
    case 'wand': return `<path ${s} d="M18 46L42 14M37 13l7 5M22 22l4 4M36 34l5 2"/><circle cx="42" cy="14" r="3" fill="${accent}"/>`;
    case 'pentacle': return `<circle ${s} cx="30" cy="30" r="18"/><polygon ${s} points="30,13 35,26 47,26 37,34 41,46 30,38 19,46 23,34 13,26 25,26"/>`;
    case 'venom': return `<path ${s} d="M30 12C22 24 18 32 18 38a12 12 0 0024 0c0-6-4-14-12-26z"/><circle cx="26" cy="37" r="2.2" fill="${accent}"/><circle cx="34" cy="40" r="1.6" fill="${accent}"/>`;
    case 'lantern': return `<path ${s} d="M24 18h12l4 10-4 14H24l-4-14zM30 10v8M25 46h10"/><circle cx="30" cy="29" r="4" fill="${accent}" opacity="0.85"/>`;
    case 'sword': return `<path ${s} d="M30 10v34M22 36h16M27 44h6M26 14l4-4 4 4"/>`;
    case 'cup': return `<path ${s} d="M19 16h22c0 12-5 17-11 17s-11-5-11-17zM30 33v12M22 45h16"/>`;
    case 'scythe': return `<path ${s} d="M22 48L36 14M36 14C24 12 16 18 14 27c8-4 15-4 20-2"/>`;
    case 'wheel': return `<circle ${s} cx="30" cy="30" r="17"/><circle ${s} cx="30" cy="30" r="5"/><path ${s} d="M30 13v12M30 35v12M13 30h12M35 30h12M18 18l8 8M34 34l8 8M42 18l-8 8M26 34l-8 8"/>`;
    case 'tower': return `<path ${s} d="M21 46V22l-3-4h24l-3 4v24zM18 46h24M27 30h6v8h-6zM34 10l-6 9h6l-4 7"/>`;
    case 'crown': return `<path ${s} d="M14 40L18 20l12 9 12-9 4 20zM14 44h32"/>`;
    case 'moon': return `<path ${s} d="M36 14a16 16 0 100 32 12 12 0 110-32z"/><circle cx="39" cy="24" r="2" fill="${accent}"/>`;
    case 'devil': return `<path ${s} d="M16 16c4 6 6 10 14 10s10-4 14-10M20 44l10-18 10 18z"/><circle cx="30" cy="35" r="2.5" fill="${accent}"/>`;
    case 'sun': return `<circle ${s} cx="30" cy="30" r="9"/><path ${s} d="M30 11v6M30 43v6M11 30h6M43 30h6M17 17l4 4M39 39l4 4M43 17l-4 4M21 39l-4 4"/>`;
    case 'scale': return `<path ${s} d="M30 12v34M20 46h20M16 20h28M16 20l-4 11h8zM44 20l-4 11h8z"/>`;
    default: return `<polygon ${s} points="30,11 34,25 49,30 34,35 30,49 26,35 11,30 26,25"/>`;
  }
}

function enemyArtSvg(art) {
  switch (art) {
    case 'crow':
      return `<svg viewBox="0 0 100 100" class="g067-esvg"><path d="M14 58Q30 26 54 32Q72 22 86 38Q68 46 64 62Q52 74 34 76L22 84L28 66Z" fill="#2a1d35" stroke="#d4af37" stroke-width="2"/><circle cx="62" cy="40" r="3.2" fill="#e11d48"/><path d="M72 40L88 45L71 48Z" fill="#d4af37"/></svg>`;
    case 'knight':
      return `<svg viewBox="0 0 100 100" class="g067-esvg"><path d="M32 28h36l6 24-24 30-24-30z" fill="#3a2824" stroke="#d4af37" stroke-width="2.2"/><path d="M38 42h24M50 32v28" stroke="#d4af37" stroke-width="2.4"/><path d="M40 28l10-14 10 14" fill="#9f1239" stroke="#d4af37" stroke-width="1.8"/></svg>`;
    case 'alchemist':
      return `<svg viewBox="0 0 100 100" class="g067-esvg"><path d="M24 82L38 46V24h24v22l14 36z" fill="#183028" stroke="#10b981" stroke-width="2.2"/><path d="M31 66h38l7 16H24z" fill="#10b981" opacity="0.55"/><circle cx="46" cy="58" r="3" fill="#d4af37"/><circle cx="56" cy="50" r="2.2" fill="#d4af37"/><path d="M34 24h32" stroke="#d4af37" stroke-width="3"/></svg>`;
    case 'twins':
      return `<svg viewBox="0 0 100 100" class="g067-esvg"><circle cx="36" cy="48" r="20" fill="#3b1224" stroke="#d4af37" stroke-width="2"/><circle cx="64" cy="48" r="20" fill="#1e1736" stroke="#d4af37" stroke-width="2"/><circle cx="36" cy="46" r="4" fill="#fb7185"/><circle cx="64" cy="46" r="4" fill="#d4af37"/><path d="M28 66l22 16 22-16" fill="none" stroke="#9f1239" stroke-width="2.5"/></svg>`;
    default:
      return `<svg viewBox="0 0 100 100" class="g067-esvg"><path d="M26 84V28l-6-8h60l-6 8v56z" fill="#2b1220" stroke="#d4af37" stroke-width="2.4"/><path d="M50 8l-10 18h12l-8 18 18-22H50l10-14z" fill="#d4af37"/><circle cx="50" cy="56" r="10" fill="#9f1239" stroke="#d4af37" stroke-width="2"/><circle cx="50" cy="56" r="3.5" fill="#fde68a"/></svg>`;
  }
}

export default {
  id: 'g067',
  mount(container, ctx) {
    container.innerHTML = '';

    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .g067-root{position:relative;width:100%;height:100%;background:radial-gradient(ellipse at 50% 28%,#271d35 0%,#16121d 68%,#0d0a12 100%);color:#f4ead5;font-family:'Georgia','Songti SC','Noto Serif SC',serif;display:flex;flex-direction:column;overflow:hidden;user-select:none;box-sizing:border-box}
      .g067-root *{box-sizing:border-box}
      .g067-topbar{display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-bottom:1px solid rgba(212,175,55,.32);background:rgba(12,9,18,.7);font-size:12px;gap:10px;flex-shrink:0}
      .g067-floors{display:flex;gap:6px;align-items:center}
      .g067-pip{width:22px;height:22px;border-radius:50%;border:1px solid rgba(212,175,55,.45);display:flex;align-items:center;justify-content:center;font-size:10px;color:#a89b80}
      .g067-pip.done{background:#d4af37;color:#16121d;font-weight:700}
      .g067-pip.cur{background:#9f1239;color:#fff;border-color:#d4af37;box-shadow:0 0 8px rgba(212,175,55,.5);font-weight:700}
      .g067-arena{flex:1;display:flex;align-items:center;justify-content:space-around;padding:10px 18px;gap:16px;min-height:0;position:relative}
      .g067-unit{width:min(240px,44%);background:linear-gradient(180deg,rgba(35,27,48,.92),rgba(20,15,29,.96));border:1.5px solid rgba(212,175,55,.55);border-radius:12px;padding:12px 14px;position:relative;box-shadow:0 8px 24px rgba(0,0,0,.45);transition:transform .16s}
      .g067-unit.hit{animation:g067shake .28s}
      .g067-unit::before{content:'';position:absolute;inset:4px;border:1px solid rgba(212,175,55,.18);border-radius:8px;pointer-events:none}
      @keyframes g067shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}
      .g067-intent{position:absolute;top:-14px;left:50%;transform:translateX(-50%);background:#9f1239;color:#fff8e7;border:1px solid #d4af37;border-radius:999px;padding:2px 11px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,.45)}
      .g067-intent.def{background:#1e3a5f}
      .g067-esvg{width:76px;height:76px;display:block;margin:2px auto 4px}
      .g067-uname{text-align:center;font-size:14px;font-weight:700;color:#f7e4b2;letter-spacing:.5px}
      .g067-usub{text-align:center;font-size:10px;color:#a89b80;margin-bottom:6px}
      .g067-bar{height:14px;background:#0e0b14;border:1px solid rgba(212,175,55,.35);border-radius:7px;overflow:hidden;position:relative}
      .g067-barfill{height:100%;background:linear-gradient(90deg,#9f1239,#e11d48);transition:width .25s}
      .g067-barfill.player{background:linear-gradient(90deg,#881337,#be123c)}
      .g067-bartxt{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#fff;text-shadow:0 1px 2px #000}
      .g067-badges{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin-top:7px;min-height:20px}
      .g067-badge{font-size:10px;padding:2px 7px;border-radius:999px;font-weight:700;border:1px solid rgba(255,255,255,.2)}
      .g067-badge.blk{background:#1d4ed8;color:#eff6ff}
      .g067-badge.poi{background:#065f46;color:#a7f3d0}
      .g067-badge.str{background:#92400e;color:#fef3c7}
      .g067-badge.vul{background:#7f1d1d;color:#fecaca}
      .g067-badge.wk{background:#4c1d95;color:#ddd6fe}
      .g067-log{text-align:center;font-size:11px;color:#d6c7a9;min-height:18px;padding:2px 10px;flex-shrink:0}
      .g067-dock{border-top:1px solid rgba(212,175,55,.3);background:linear-gradient(180deg,rgba(20,15,29,.86),rgba(11,8,17,.98));padding:8px 12px 10px;display:flex;flex-direction:column;gap:8px;flex-shrink:0}
      .g067-controls{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .g067-energy{display:flex;align-items:center;gap:6px;background:rgba(212,175,55,.14);border:1.5px solid #d4af37;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:700;color:#fde68a}
      .g067-piles{display:flex;gap:10px;font-size:11px;color:#c9ba9b}
      .g067-btn{background:linear-gradient(180deg,#b91c47,#881337);color:#fff8e7;border:1.5px solid #d4af37;border-radius:8px;padding:6px 16px;font-family:inherit;font-size:13px;font-weight:700;cursor:pointer;transition:transform .12s,filter .12s}
      .g067-btn:hover{filter:brightness(1.14);transform:translateY(-1px)}
      .g067-btn:disabled{opacity:.45;cursor:default;transform:none}
      .g067-hand{display:flex;justify-content:center;align-items:flex-end;gap:8px;min-height:142px;padding:4px 4px 2px;overflow-x:auto}
      .g067-card{width:106px;min-width:96px;height:138px;background:linear-gradient(180deg,#251d33 0%,#171122 100%);border:1.5px solid #d4af37;border-radius:9px;padding:6px 6px 7px;display:flex;flex-direction:column;align-items:center;position:relative;cursor:pointer;transition:transform .16s,box-shadow .16s,opacity .15s;box-shadow:0 4px 12px rgba(0,0,0,.5)}
      .g067-card::before{content:'';position:absolute;inset:3px;border:1px solid rgba(212,175,55,.26);border-radius:6px;pointer-events:none}
      .g067-card:hover:not(.cant){transform:translateY(-11px) scale(1.04);box-shadow:0 12px 22px rgba(212,175,55,.28);z-index:5}
      .g067-card.cant{opacity:.45;cursor:not-allowed;filter:grayscale(.45)}
      .g067-card.atk{border-color:#e11d48}
      .g067-card.def{border-color:#60a5fa}
      .g067-card.ven{border-color:#10b981}
      .g067-cost{position:absolute;top:-6px;left:-6px;width:22px;height:22px;border-radius:50%;background:#d4af37;color:#16121d;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:1.5px solid #16121d;box-shadow:0 2px 6px rgba(0,0,0,.5)}
      .g067-cnum{font-size:9px;color:#d4af37;letter-spacing:1.2px;opacity:.85}
      .g067-cname{font-size:11px;font-weight:700;color:#fff7e2;margin:1px 0 2px;text-align:center}
      .g067-cart{width:46px;height:46px;flex-shrink:0}
      .g067-cdesc{font-size:9.5px;line-height:1.25;color:#dfd2b5;text-align:center;margin-top:auto}
      .g067-float{position:absolute;font-size:16px;font-weight:800;pointer-events:none;animation:g067pop .85s ease-out forwards;text-shadow:0 2px 6px #000;z-index:20}
      @keyframes g067pop{0%{opacity:1;transform:translate(-50%,0) scale(.9)}100%{opacity:0;transform:translate(-50%,-36px) scale(1.15)}}
      .g067-modal{position:absolute;inset:0;background:rgba(10,7,15,.84);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;z-index:30;text-align:center}
      .g067-mtitle{font-size:21px;font-weight:800;color:#d4af37;margin-bottom:4px;letter-spacing:1px}
      .g067-msub{font-size:12px;color:#d6c7a9;margin-bottom:14px}
      .g067-choices{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-bottom:14px}
      .g067-card.pick{width:124px;height:156px}
      .g067-card.pick:hover{transform:translateY(-8px) scale(1.05)}
    `;
    container.appendChild(styleEl);

    const root = document.createElement('div');
    root.className = 'g067-root';
    container.appendChild(root);

    let state = null;
    let busy = false;

    function shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    function initGame() {
      busy = false;
      const starterDeck = [
        'wand_strike', 'wand_strike', 'wand_strike', 'wand_strike',
        'coin_ward', 'coin_ward', 'coin_ward', 'coin_ward',
        'hanged_venom', 'hermit_eye',
      ];
      state = {
        phase: 'battle', // 'battle' | 'draft' | 'won' | 'gameover'
        floor: 0,
        score: 0,
        turn: 1,
        cardsPlayedTurn: 0,
        deck: starterDeck,
        drawPile: [],
        hand: [],
        discard: [],
        player: { hp: 45, maxHp: 45, blk: 0, str: 0, weak: 0, vuln: 0, energy: 3, maxEnergy: 3, nextEnergy: 0 },
        enemy: null,
        draftOptions: [],
        log: '洞察敌人意图，点击塔罗牌出招！',
      };
      startFloor(0);
      ctx.reportState('playing');
    }

    function startFloor(idx) {
      state.floor = idx;
      const def = ENEMIES[idx];
      state.enemy = {
        ...def,
        hp: def.hp,
        maxHp: def.hp,
        blk: 0,
        str: 0,
        poison: 0,
        vuln: 0,
        weak: 0,
        intentIdx: 0,
      };
      state.player.blk = 0;
      state.player.str = 0;
      state.player.weak = 0;
      state.player.vuln = 0;
      state.player.nextEnergy = 0;
      state.drawPile = shuffle(state.deck);
      state.hand = [];
      state.discard = [];
      state.turn = 1;
      state.phase = 'battle';
      beginPlayerTurn();
    }

    function drawCards(n) {
      for (let i = 0; i < n; i++) {
        if (state.hand.length >= 7) break;
        if (state.drawPile.length === 0) {
          if (state.discard.length === 0) break;
          state.drawPile = shuffle(state.discard);
          state.discard = [];
        }
        state.hand.push(state.drawPile.pop());
      }
    }

    function beginPlayerTurn() {
      const p = state.player;
      p.blk = 0;
      p.energy = p.maxEnergy + p.nextEnergy;
      p.nextEnergy = 0;
      state.cardsPlayedTurn = 0;
      drawCards(5);
      updateHud();
      render();
    }

    function calcPlayerDmg(card) {
      let d = (card.dmg || 0) + state.player.str;
      if (card.comboBonus) d += state.cardsPlayedTurn * card.comboBonus;
      if (card.shieldBash) d += state.player.blk;
      if (state.player.weak > 0) d = Math.floor(d * 0.75);
      if (state.enemy && state.enemy.vuln > 0) d = Math.floor(d * 1.5);
      return Math.max(0, d);
    }

    function calcEnemyDmg(base) {
      let d = base + state.enemy.str;
      if (state.enemy.weak > 0) d = Math.floor(d * 0.75);
      if (state.player.vuln > 0) d = Math.floor(d * 1.5);
      return Math.max(0, d);
    }

    function floatText(targetSel, text, color) {
      const el = root.querySelector(targetSel);
      if (!el) return;
      const f = document.createElement('div');
      f.className = 'g067-float';
      f.style.color = color;
      f.style.left = '50%';
      f.style.top = '28%';
      f.textContent = text;
      el.appendChild(f);
      el.classList.remove('hit');
      void el.offsetWidth;
      if (color === '#fb7185' || color === '#34d399') el.classList.add('hit');
      ctx.setTimeout(() => f.remove(), 860);
    }

    function dealDamageToEnemy(amount, ignoreBlock = false) {
      const e = state.enemy;
      let rem = amount;
      if (!ignoreBlock && e.blk > 0) {
        const absorbed = Math.min(e.blk, rem);
        e.blk -= absorbed;
        rem -= absorbed;
      }
      e.hp = Math.max(0, e.hp - rem);
      return rem;
    }

    function dealDamageToPlayer(amount) {
      const p = state.player;
      let rem = amount;
      if (p.blk > 0) {
        const absorbed = Math.min(p.blk, rem);
        p.blk -= absorbed;
        rem -= absorbed;
      }
      p.hp = Math.max(0, p.hp - rem);
      return rem;
    }

    function checkEnemyDefeat() {
      if (state.enemy.hp > 0) return false;
      const floorPts = (state.floor + 1) * 180 + state.player.hp * 3;
      state.score += floorPts;
      ctx.reportScore(state.score);

      if (state.floor >= ENEMIES.length - 1) {
        state.phase = 'won';
        state.score += 500;
        ctx.reportScore(state.score);
        ctx.reportState('won');
        ctx.audio.sfx('win');
        state.log = '逆位高塔崩塌！你征服了五层塔罗地牢！';
      } else {
        state.phase = 'draft';
        state.draftOptions = shuffle(DRAFT_POOL).slice(0, 3);
        ctx.audio.sfx('bell');
        state.log = '战利品降临：选择一张新的塔罗牌加入牌组';
      }
      updateHud();
      render();
      return true;
    }

    function playCard(handIdx) {
      if (busy || state.phase !== 'battle') return;
      const cid = state.hand[handIdx];
      const card = CARD_DEFS[cid];
      if (!card || card.cost > state.player.energy) {
        ctx.audio.sfx('error');
        return;
      }

      state.player.energy -= card.cost;
      state.hand.splice(handIdx, 1);
      if (!card.exhaust) state.discard.push(cid);

      const p = state.player;
      const e = state.enemy;
      let msgs = [];

      if (card.selfDmg) {
        p.hp = Math.max(1, p.hp - card.selfDmg);
        msgs.push(`自损 ${card.selfDmg}`);
      }
      if (card.blk) {
        p.blk += card.blk;
        msgs.push(`护盾 +${card.blk}`);
      }
      if (card.heal) {
        const gained = Math.min(p.maxHp - p.hp, card.heal);
        p.hp += gained;
        if (gained > 0) msgs.push(`生命 +${gained}`);
      }
      let shownDmg = 0;
      if (card.dmg != null || card.shieldBash) {
        const hits = card.hits || 1;
        const perHit = calcPlayerDmg(card);
        shownDmg = perHit * hits;
        for (let i = 0; i < hits; i++) dealDamageToEnemy(perHit);
        ctx.audio.sfx('slash');
        msgs.push(`造成 ${perHit}${hits > 1 ? `×${hits}` : ''} 伤害`);
      } else {
        ctx.audio.sfx('click', 'paper');
      }
      if (card.poison) {
        e.poison += card.poison;
        msgs.push(`剧毒 +${card.poison}`);
      }
      if (card.doublePoison && e.poison > 0) {
        e.poison *= 2;
        msgs.push(`剧毒翻倍至 ${e.poison}`);
      }
      if (card.triggerPoison && e.poison > 0) {
        const pd = dealDamageToEnemy(e.poison, true);
        msgs.push(`引爆剧毒 ${pd}`);
      }
      if (card.vuln) { e.vuln += card.vuln; msgs.push(`易伤 +${card.vuln}`); }
      if (card.weak) { e.weak += card.weak; msgs.push(`虚弱 +${card.weak}`); }
      if (card.str) { p.str += card.str; msgs.push(`力量 +${card.str}`); }
      if (card.energy) { p.energy += card.energy; msgs.push(`星能 +${card.energy}`); }
      if (card.nextEnergy) { p.nextEnergy += card.nextEnergy; msgs.push(`下回合 +${card.nextEnergy} 星能`); }
      if (card.draw) drawCards(card.draw);

      state.cardsPlayedTurn += 1;
      state.log = `打出【${card.name}】：${msgs.join(' · ') || '生效'}`;

      if (!checkEnemyDefeat()) {
        updateHud();
        render();
        if (shownDmg > 0) floatText('.g067-enemy', `-${shownDmg}`, '#fb7185');
        else if (card.poison || card.doublePoison) floatText('.g067-enemy', `☠ 剧毒 ${e.poison}`, '#34d399');
        if (card.blk) floatText('.g067-player', `🛡 +${card.blk}`, '#93c5fd');
      }
    }

    function endTurn() {
      if (busy || state.phase !== 'battle') return;
      busy = true;
      ctx.audio.sfx('click', 'wood');

      // Discard remaining hand
      state.discard.push(...state.hand);
      state.hand = [];

      const e = state.enemy;
      const p = state.player;
      e.blk = 0;

      // Poison ticks at start of enemy turn (ignores block)
      if (e.poison > 0) {
        const pd = e.poison;
        dealDamageToEnemy(pd, true);
        e.poison = Math.max(0, e.poison - 1);
        state.log = `剧毒发作！${e.title} 受到 ${pd} 点穿透伤害`;
        render();
        floatText('.g067-enemy', `☠ -${pd}`, '#34d399');
        if (checkEnemyDefeat()) { busy = false; return; }
      }

      ctx.setTimeout(() => {
        if (state.phase !== 'battle') { busy = false; return; }
        const intent = e.intents[e.intentIdx % e.intents.length];
        let eMsg = `${e.title} 施放【${intent.label}】`;

        if (intent.blk) e.blk += intent.blk;
        if (intent.str) e.str += intent.str;
        if (intent.vuln) p.vuln += intent.vuln;
        if (intent.weak) p.weak += intent.weak;

        let shownEnemyDmg = 0;
        if (intent.val) {
          const hits = intent.hits || 1;
          const hitDmg = calcEnemyDmg(intent.val);
          shownEnemyDmg = hitDmg * hits;
          let lost = 0;
          for (let i = 0; i < hits; i++) lost += dealDamageToPlayer(hitDmg);
          ctx.audio.sfx(lost > 0 ? 'hit' : 'rim');
          eMsg += lost > 0 ? `，造成 ${lost} 生命伤害` : '，被护盾完全格挡！';
        } else {
          ctx.audio.sfx('drum');
        }

        // Decay debuffs at end of round
        p.weak = Math.max(0, p.weak - 1);
        p.vuln = Math.max(0, p.vuln - 1);
        e.weak = Math.max(0, e.weak - 1);
        e.vuln = Math.max(0, e.vuln - 1);
        e.intentIdx = (e.intentIdx + 1) % e.intents.length;

        if (p.hp <= 0) {
          state.phase = 'gameover';
          state.log = '命运终结于地牢深处……';
          ctx.reportScore(state.score);
          ctx.reportState('gameover');
          ctx.audio.sfx('lose');
          busy = false;
          render();
          return;
        }

        state.turn += 1;
        state.log = eMsg;
        busy = false;
        beginPlayerTurn();
        if (shownEnemyDmg > 0) floatText('.g067-player', `⚔ ${shownEnemyDmg}`, '#fb7185');
      }, 340);
    }

    function pickReward(cardId) {
      if (cardId) {
        state.deck.push(cardId);
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 8);
      } else {
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 15);
      }
      ctx.audio.sfx('score', 'guzheng');
      startFloor(state.floor + 1);
    }

    function updateHud() {
      ctx.setHudInfo(`第 ${state.floor + 1}/5 层 · 生命 ${state.player.hp}/${state.player.maxHp} · 牌组 ${state.deck.length} 张 · 得分 ${state.score}`);
    }

    function renderIntentText(e) {
      const it = e.intents[e.intentIdx % e.intents.length];
      const parts = [];
      if (it.val) {
        const d = calcEnemyDmg(it.val);
        parts.push(`⚔ ${d}${it.hits ? `×${it.hits}` : ''}`);
      }
      if (it.blk) parts.push(`🛡 +${it.blk}`);
      if (it.str) parts.push(`🔥 力量+${it.str}`);
      if (it.vuln) parts.push(`💔 易伤`);
      if (it.weak) parts.push(`💫 虚弱`);
      return { text: `${it.label} · ${parts.join(' ')}`, isDef: !it.val };
    }

    function renderCardHtml(cid, idx, isPick = false) {
      const c = CARD_DEFS[cid];
      const cant = !isPick && (c.cost > state.player.energy || busy);
      const dmgPreview = isPick ? (c.dmg || 0) : calcPlayerDmg(c);
      const desc = c.desc.replace('{D}', `<b>${dmgPreview}</b>`);
      const accent = c.type === 'atk' ? '#fb7185' : c.type === 'def' ? '#93c5fd' : c.type === 'ven' ? '#34d399' : '#d4af37';
      return `
        <div class="g067-card ${c.type} ${cant ? 'cant' : ''} ${isPick ? 'pick' : ''}" data-idx="${idx}" data-cid="${cid}">
          <div class="g067-cost">${c.cost}</div>
          <div class="g067-cnum">${c.num}</div>
          <div class="g067-cname">${c.name}</div>
          <svg viewBox="0 0 60 60" class="g067-cart">${cardArtSvg(c.art, accent)}</svg>
          <div class="g067-cdesc">${desc}</div>
        </div>
      `;
    }

    function render() {
      const p = state.player;
      const e = state.enemy;
      const intent = renderIntentText(e);
      const pPct = Math.round((p.hp / p.maxHp) * 100);
      const ePct = Math.round((e.hp / e.maxHp) * 100);

      const pBadges = [
        p.blk > 0 ? `<span class="g067-badge blk">🛡 护盾 ${p.blk}</span>` : '',
        p.str > 0 ? `<span class="g067-badge str">⚔ 力量 +${p.str}</span>` : '',
        p.vuln > 0 ? `<span class="g067-badge vul">💔 易伤 ${p.vuln}</span>` : '',
        p.weak > 0 ? `<span class="g067-badge wk">💫 虚弱 ${p.weak}</span>` : '',
      ].join('');

      const eBadges = [
        e.blk > 0 ? `<span class="g067-badge blk">🛡 护盾 ${e.blk}</span>` : '',
        e.poison > 0 ? `<span class="g067-badge poi">☠ 剧毒 ${e.poison}</span>` : '',
        e.str > 0 ? `<span class="g067-badge str">🔥 力量 +${e.str}</span>` : '',
        e.vuln > 0 ? `<span class="g067-badge vul">💔 易伤 ${e.vuln}</span>` : '',
        e.weak > 0 ? `<span class="g067-badge wk">💫 虚弱 ${e.weak}</span>` : '',
      ].join('');

      let modalHtml = '';
      if (state.phase === 'draft') {
        modalHtml = `
          <div class="g067-modal">
            <div class="g067-mtitle">✦ 命运馈赠 · 选择塔罗牌 ✦</div>
            <div class="g067-msub">击败【${e.title}】！择一加入牌组（同时回复 8 生命），或跳过回复 15 生命</div>
            <div class="g067-choices">
              ${state.draftOptions.map((cid, i) => renderCardHtml(cid, i, true)).join('')}
            </div>
            <button class="g067-btn" data-action="skip-heal">跳过选牌（生命 +15）</button>
          </div>
        `;
      } else if (state.phase === 'won' || state.phase === 'gameover') {
        const won = state.phase === 'won';
        modalHtml = `
          <div class="g067-modal">
            <div class="g067-mtitle">${won ? '✦ 塔罗秘境通关 ✦' : '✦ 宿命陨落 ✦'}</div>
            <div class="g067-msub">${won ? '你击碎了逆位高塔，改写了地牢星象！' : `止步于 ${e.title}`}</div>
            <div class="g067-msub" style="color:#fde68a;font-weight:700">本局得分 ${state.score} · 最高分 ${Math.max(state.score, ctx.getBestScore() || 0)}</div>
            <button class="g067-btn" data-action="restart">重抽命运牌组</button>
          </div>
        `;
      }

      root.innerHTML = `
        <div class="g067-topbar">
          <div style="font-weight:700;color:#d4af37;letter-spacing:1px">✦ 塔罗地牢 · 回合 ${state.turn}</div>
          <div class="g067-floors">
            ${ENEMIES.map((_, i) => `<div class="g067-pip ${i < state.floor ? 'done' : i === state.floor ? 'cur' : ''}">${['I','II','III','IV','V'][i]}</div>`).join('')}
          </div>
          <div style="color:#fde68a;font-weight:700">得分 ${state.score}</div>
        </div>
        <div class="g067-arena">
          <div class="g067-unit g067-player">
            <svg viewBox="0 0 100 100" class="g067-esvg">
              <circle cx="50" cy="46" r="28" fill="#211730" stroke="#d4af37" stroke-width="2"/>
              <polygon points="50,20 56,40 76,46 56,52 50,72 44,52 24,46 44,40" fill="#d4af37" opacity="0.88"/>
              <circle cx="50" cy="46" r="5" fill="#9f1239"/>
            </svg>
            <div class="g067-uname">占星旅者</div>
            <div class="g067-usub">Arcana Seeker</div>
            <div class="g067-bar"><div class="g067-barfill player" style="width:${pPct}%"></div><div class="g067-bartxt">♥ ${p.hp} / ${p.maxHp}</div></div>
            <div class="g067-badges">${pBadges}</div>
          </div>
          <div class="g067-unit g067-enemy">
            <div class="g067-intent ${intent.isDef ? 'def' : ''}">${intent.text}</div>
            ${enemyArtSvg(e.art)}
            <div class="g067-uname">${e.title}</div>
            <div class="g067-usub">${e.sub}</div>
            <div class="g067-bar"><div class="g067-barfill" style="width:${ePct}%"></div><div class="g067-bartxt">♥ ${e.hp} / ${e.maxHp}</div></div>
            <div class="g067-badges">${eBadges}</div>
          </div>
        </div>
        <div class="g067-log">${state.log}</div>
        <div class="g067-dock">
          <div class="g067-controls">
            <div class="g067-energy">★ 星能 ${p.energy} / ${p.maxEnergy}</div>
            <div class="g067-piles"><span>牌库 ${state.drawPile.length}</span><span>弃牌 ${state.discard.length}</span><span>按键 1-7 出牌 · 空格结束</span></div>
            <button class="g067-btn" data-action="endturn" ${busy || state.phase !== 'battle' ? 'disabled' : ''}>结束回合</button>
          </div>
          <div class="g067-hand">
            ${state.hand.map((cid, i) => renderCardHtml(cid, i, false)).join('')}
          </div>
        </div>
        ${modalHtml}
      `;
    }

    const onClick = (e) => {
      const btn = e.target.closest('[data-action]');
      if (btn) {
        const act = btn.dataset.action;
        if (act === 'endturn') endTurn();
        else if (act === 'skip-heal') pickReward(null);
        else if (act === 'restart') initGame();
        return;
      }
      const cardEl = e.target.closest('.g067-card');
      if (!cardEl) return;
      if (cardEl.classList.contains('pick')) {
        pickReward(cardEl.dataset.cid);
      } else {
        playCard(Number(cardEl.dataset.idx));
      }
    };

    root.addEventListener('click', onClick);
    ctx.addCleanup(() => root.removeEventListener('click', onClick));

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        if (state.phase === 'battle') endTurn();
        else if (state.phase === 'won' || state.phase === 'gameover') initGame();
      } else if (e.key >= '1' && e.key <= '7' && state.phase === 'battle') {
        const idx = Number(e.key) - 1;
        if (idx < state.hand.length) playCard(idx);
      }
    });

    initGame();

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
