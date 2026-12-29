// Hub UI controller, bespoke per-style card art renderer, 1P/2P/Reaction modes, and dynamic game loader
import { CATEGORIES, STYLE_FAMILIES, GAMES } from './registry.js?v=500';
import { createGameContext, mountRollbackSession } from './engine.js?v=500';
import { GameStorage } from './storage.js?v=500';
import { gameAudio } from './audio.js?v=500';
import { mountTouchControls, isTouchDevice } from './touch.js?v=500';
import { renderQrSvg } from './qrcode.js?v=500';
import { createOnlineController } from './online.js?v=500';

const els = {
  modeStrip: document.getElementById('modeStrip'),
  categoryTabs: document.getElementById('categoryTabs'),
  styleSelect: document.getElementById('styleSelect'),
  searchInput: document.getElementById('searchInput'),
  btnFavOnly: document.getElementById('btnFavOnly'),
  btnRecentOnly: document.getElementById('btnRecentOnly'),
  btnRandom: document.getElementById('btnRandom'),
  btnRandom2P: document.getElementById('btnRandom2P'),
  btnIpadShare: document.getElementById('btnIpadShare'),
  ipadModal: document.getElementById('ipadModal'),
  ipadQrBox: document.getElementById('ipadQrBox'),
  ipadUrlText: document.getElementById('ipadUrlText'),
  btnCloseIpadModal: document.getElementById('btnCloseIpadModal'),
  btnMuteGlobal: document.getElementById('btnMuteGlobal'),
  gameGrid: document.getElementById('gameGrid'),
  galleryCount: document.getElementById('galleryCount'),
  statPlayed: document.getElementById('statPlayed'),
  statCleared: document.getElementById('statCleared'),
  statFav: document.getElementById('statFav'),
  cntAll: document.getElementById('cntAll'),
  cntDuel: document.getElementById('cntDuel'),
  cntCreative: document.getElementById('cntCreative'),
  cnt2p: document.getElementById('cnt2p'),
  cntReact: document.getElementById('cntReact'),
  cnt1p: document.getElementById('cnt1p'),

  stageOverlay: document.getElementById('stageOverlay'),
  stageViewport: document.getElementById('stageViewport'),
  stageNum: document.getElementById('stageNum'),
  stageTitle: document.getElementById('stageTitle'),
  stageStyleBadge: document.getElementById('stageStyleBadge'),
  stageHudInfo: document.getElementById('stageHudInfo'),
  stageScore: document.getElementById('stageScore'),
  stageBest: document.getElementById('stageBest'),
  stageHelpBanner: document.getElementById('stageHelpBanner'),
  btnBackHub: document.getElementById('btnBackHub'),
  btnStageFav: document.getElementById('btnStageFav'),
  btnStageTouch: document.getElementById('btnStageTouch'),
  btnStageHelp: document.getElementById('btnStageHelp'),
  btnStageMute: document.getElementById('btnStageMute'),
  btnStageRestart: document.getElementById('btnStageRestart'),
  btnStageNext: document.getElementById('btnStageNext'),

  btnCustomScore: document.getElementById('btnCustomScore'),
  customScorePanel: document.getElementById('customScorePanel'),
  btnCloseCsp: document.getElementById('btnCloseCsp'),
  cspTargetChips: document.getElementById('cspTargetChips'),
  cspTargetInput: document.getElementById('cspTargetInput'),
  cspMultChips: document.getElementById('cspMultChips'),
  cspMultInput: document.getElementById('cspMultInput'),
  csp1pOffsetRow: document.getElementById('csp1pOffsetRow'),
  csp2pOffsetRow: document.getElementById('csp2pOffsetRow'),
  cspStartOffset: document.getElementById('cspStartOffset'),
  cspP1Offset: document.getElementById('cspP1Offset'),
  cspP2Offset: document.getElementById('cspP2Offset'),
  cspDirectScore: document.getElementById('cspDirectScore'),
  btnApplyDirectScore: document.getElementById('btnApplyDirectScore'),
  btnClearBest: document.getElementById('btnClearBest'),
  btnResetCsp: document.getElementById('btnResetCsp'),
  btnSaveCsp: document.getElementById('btnSaveCsp'),
  customWinBanner: document.getElementById('customWinBanner'),
  cwcHeading: document.getElementById('cwcHeading'),
  cwcSub: document.getElementById('cwcSub'),
  btnCwcRestart: document.getElementById('btnCwcRestart'),
  btnCwcContinue: document.getElementById('btnCwcContinue'),
};

const filterState = {
  mode: 'all', // 'all' | '2p' | 'reaction' | '1p'
  category: 'all',
  styleFamily: '全部风格',
  search: '',
  favOnly: false,
  recentOnly: false,
};

let activeSession = null;
let onlineCtrl = null;

function isTwoPlayer(g) {
  return g.players === 2 || g.category === '2p';
}

function isReactionGame(g) {
  return !!g.isReaction || g.category === 'rhythm';
}

function isDuelGame(g) {
  return !!g.isDuel || !!g.isFeaturedDuel;
}

function isCreativeGame(g) {
  return !!g.isCreative;
}

function isDarkHex(hex) {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 135;
}

function buildCardSvg(game) {
  const [bg, acc, ink] = game.palette;
  const seed = game.num * 2654435761;
  const r = (n) => ((Math.sin(seed + n * 12.9898) * 43758.5453) % 1 + 1) % 1;

  let shapes = '';
  switch (game.pattern) {
    case 'ink':
      shapes = `
        <path d="M-10,95 Q60,${35 + r(1)*25} 140,72 T300,58 L300,130 L-10,130 Z" fill="${ink}" opacity="0.16"/>
        <circle cx="${195 + r(2)*40}" cy="${30 + r(3)*18}" r="18" fill="${acc}" opacity="0.88"/>
        <path d="M25,102 Q90,25 220,38" stroke="${ink}" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.72"/>
      `;
      break;
    case 'crt':
      shapes = `
        <g stroke="${acc}" stroke-width="1.4" fill="none" opacity="0.8">
          <polygon points="45,82 70,28 98,78 65,64"/>
          <circle cx="195" cy="54" r="24"/>
          <line x1="171" y1="54" x2="219" y2="54"/>
          <line x1="195" y1="30" x2="195" y2="78"/>
        </g>
        <g fill="${acc}" opacity="0.12">${Array.from({length:14},(_,i)=>`<rect x="0" y="${i*8}" width="300" height="2"/>`).join('')}</g>
      `;
      break;
    case 'pixel':
      shapes = `
        <g>${Array.from({length:18},(_,i)=>`<rect x="${(i%6)*44 + 16}" y="${Math.floor(i/6)*30 + 12}" width="18" height="18" fill="${i%3===0?acc:ink}" opacity="${0.22 + (i%4)*0.18}"/>`).join('')}</g>
      `;
      break;
    case 'neon':
      shapes = `
        <g stroke="${ink}" stroke-width="1" opacity="0.35">
          ${Array.from({length:8},(_,i)=>`<line x1="${i*40}" y1="0" x2="${i*40}" y2="120"/>`).join('')}
          ${Array.from({length:5},(_,i)=>`<line x1="0" y1="${i*28}" x2="300" y2="${i*28}"/>`).join('')}
        </g>
        <circle cx="150" cy="56" r="34" fill="${acc}" opacity="0.75"/>
        <rect x="0" y="62" width="300" height="4" fill="${bg}" opacity="0.6"/>
        <rect x="0" y="72" width="300" height="5" fill="${bg}" opacity="0.7"/>
      `;
      break;
    case 'blueprint':
      shapes = `
        <g stroke="${acc}" stroke-width="0.8" opacity="0.25">
          ${Array.from({length:14},(_,i)=>`<line x1="${i*24}" y1="0" x2="${i*24}" y2="120"/>`).join('')}
          ${Array.from({length:6},(_,i)=>`<line x1="0" y1="${i*24}" x2="300" y2="${i*24}"/>`).join('')}
        </g>
        <rect x="44" y="24" width="110" height="62" fill="none" stroke="${ink}" stroke-width="1.6" stroke-dasharray="6 3"/>
        <circle cx="205" cy="54" r="24" fill="none" stroke="${acc}" stroke-width="1.8"/>
        <line x1="154" y1="54" x2="181" y2="54" stroke="${ink}" stroke-width="1.5"/>
      `;
      break;
    case 'bauhaus':
      shapes = `
        <circle cx="72" cy="58" r="38" fill="${acc}"/>
        <rect x="135" y="16" width="66" height="66" fill="${ink}"/>
        <polygon points="215,94 252,20 278,94" fill="${acc}" opacity="0.75"/>
      `;
      break;
    case 'watercolor':
    case 'botanical':
      shapes = `
        <circle cx="72" cy="48" r="46" fill="${acc}" opacity="0.28"/>
        <circle cx="185" cy="64" r="52" fill="${ink}" opacity="0.22"/>
        <circle cx="135" cy="26" r="32" fill="${acc}" opacity="0.24"/>
        <path d="M55,95 Q115,35 215,38" stroke="${ink}" stroke-width="2" fill="none" opacity="0.65"/>
      `;
      break;
    case 'iso':
      shapes = `
        <g transform="translate(135,18)">
          <polygon points="0,16 36,0 72,16 36,32" fill="${acc}"/>
          <polygon points="0,16 36,32 36,72 0,56" fill="${ink}" opacity="0.82"/>
          <polygon points="72,16 36,32 36,72 72,56" fill="${ink}" opacity="0.5"/>
        </g>
      `;
      break;
    case 'porcelain':
      shapes = `
        <circle cx="145" cy="56" r="42" fill="none" stroke="${acc}" stroke-width="3" opacity="0.8"/>
        <circle cx="145" cy="56" r="30" fill="none" stroke="${acc}" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.7"/>
        <circle cx="145" cy="56" r="10" fill="${ink}" opacity="0.85"/>
      `;
      break;
    case 'wood':
    case 'brass':
      shapes = `
        ${Array.from({length:7},(_,i)=>`<path d="M0,${14+i*15} Q120,${8+i*15+r(i)*10} 300,${16+i*15}" stroke="${ink}" stroke-width="1.5" fill="none" opacity="0.18"/>`).join('')}
        <circle cx="204" cy="52" r="24" fill="none" stroke="${acc}" stroke-width="5" opacity="0.85"/>
        <circle cx="204" cy="52" r="8" fill="${acc}" opacity="0.9"/>
      `;
      break;
    default:
      shapes = `
        <rect x="${24 + r(1)*30}" y="18" width="64" height="64" rx="12" fill="${acc}" opacity="0.8" transform="rotate(${Math.round(r(2)*28 - 14)} 70 50)"/>
        <circle cx="${185 + r(3)*30}" cy="56" r="30" fill="${ink}" opacity="0.22"/>
        <path d="M18,92 L280,22" stroke="${ink}" stroke-width="2" opacity="0.28"/>
      `;
  }

  return `<svg viewBox="0 0 280 112" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <rect width="280" height="112" fill="${bg}"/>
    ${shapes}
  </svg>`;
}

function getCategoryName(catId) {
  return CATEGORIES.find((c) => c.id === catId)?.name || catId;
}

function updateGlobalStats() {
  const st = GameStorage.getStats();
  els.statPlayed.textContent = String(st.playedCount);
  els.statCleared.textContent = String(st.completedCount);
  els.statFav.textContent = String(st.favCount);

  if (els.cntAll) els.cntAll.textContent = String(GAMES.length);
  if (els.cntDuel) els.cntDuel.textContent = String(GAMES.filter(isDuelGame).length);
  if (els.cntCreative) els.cntCreative.textContent = String(GAMES.filter(isCreativeGame).length);
  if (els.cnt2p) els.cnt2p.textContent = String(GAMES.filter(isTwoPlayer).length);
  if (els.cntReact) els.cntReact.textContent = String(GAMES.filter(isReactionGame).length);
  if (els.cnt1p) els.cnt1p.textContent = String(GAMES.filter((g) => !isTwoPlayer(g)).length);
}

function syncMuteButtons() {
  const muted = gameAudio.isMuted();
  els.btnMuteGlobal.textContent = muted ? '🔇' : '🔊';
  els.btnStageMute.textContent = muted ? '🔇' : '🔊';
}

function getFilteredGames() {
  const q = filterState.search.trim().toLowerCase();
  const recentOrder = GameStorage.getRecent();

  let list = GAMES.filter((g) => {
    if (filterState.mode === 'duel' && !isDuelGame(g)) return false;
    if (filterState.mode === 'creative' && !isCreativeGame(g)) return false;
    if (filterState.mode === '2p' && !isTwoPlayer(g)) return false;
    if (filterState.mode === '1p' && isTwoPlayer(g)) return false;
    if (filterState.mode === 'reaction' && !isReactionGame(g)) return false;

    if (filterState.category === 'duel') {
      if (!isDuelGame(g)) return false;
    } else if (filterState.category === '2p') {
      if (!isTwoPlayer(g)) return false;
    } else if (filterState.category === 'reaction') {
      if (!isReactionGame(g)) return false;
    } else if (filterState.category !== 'all' && g.category !== filterState.category) {
      return false;
    }

    if (filterState.styleFamily !== '全部风格' && g.styleFamily !== filterState.styleFamily) return false;
    if (filterState.favOnly && !GameStorage.isFavorite(g.id)) return false;
    if (filterState.recentOnly && !recentOrder.includes(g.id)) return false;
    if (q) {
      const modeTag = isTwoPlayer(g) ? '双人 2p 对战 联机 同屏' : '单人 1p';
      const reactTag = isReactionGame(g) ? '反应 手速 节奏 reflex reaction' : '';
      const creativeTag = isCreativeGame(g) ? '创意 新玩法 creative' : '';
      const hay = `${g.num} ${g.id} ${g.title} ${g.enTitle} ${g.styleName} ${g.styleFamily} ${g.desc} ${g.controls} ${getCategoryName(g.category)} ${modeTag} ${reactTag} ${creativeTag}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filterState.recentOnly) {
    list.sort((a, b) => recentOrder.indexOf(a.id) - recentOrder.indexOf(b.id));
  } else if (filterState.mode === 'duel' || filterState.category === 'duel') {
    list.sort((a, b) => (b.isFeaturedDuel ? 1 : 0) - (a.isFeaturedDuel ? 1 : 0) || a.num - b.num);
  }
  return list;
}

function renderGallery() {
  const list = getFilteredGames();
  els.galleryCount.textContent = `显示 ${list.length} / ${GAMES.length} 款原创小游戏`;
  els.gameGrid.innerHTML = '';

  if (list.length === 0) {
    els.gameGrid.innerHTML = `<div class="empty-state">没有找到匹配的游戏，试试清空搜索词或切换模式/风格筛选。</div>`;
    return;
  }

  const frag = document.createDocumentFragment();
  for (const game of list) {
    const darkBg = isDarkHex(game.palette[0]);
    const pillBg = darkBg ? 'rgba(0,0,0,0.52)' : 'rgba(255,255,255,0.78)';
    const pillFg = darkBg ? '#f8fafc' : '#18181b';
    const best = GameStorage.getBestScore(game.id);
    const plays = GameStorage.getPlays(game.id);
    const fav = GameStorage.isFavorite(game.id);
    const cleared = GameStorage.isCompleted(game.id);
    const twoP = isTwoPlayer(game);
    const react = isReactionGame(game);

    const card = document.createElement('article');
    card.className = 'game-card';
    card.dataset.id = game.id;
    card.innerHTML = `
      <div class="card-art">
        ${buildCardSvg(game)}
        <div class="card-badges-top">
          ${game.isFeaturedDuel ? `<span class="badge-duel">⚔️ 精选决斗</span>` : ''}
          ${game.isCreative ? `<span class="badge-creative">🧪 创意玩法</span>` : ''}
          ${twoP ? `<span class="badge-2p">👥 双人</span>` : ''}
          ${react ? `<span class="badge-react">⚡ 反应</span>` : ''}
          ${cleared ? `<span class="card-cleared-inline">✓ 通关</span>` : ''}
        </div>
        <button class="card-fav-btn ${fav ? 'is-fav' : ''}" data-fav="${game.id}" title="收藏">${fav ? '★' : '☆'}</button>
        <span class="card-num" style="background:${pillBg};color:${pillFg}">#${String(game.num).padStart(3, '0')}</span>
        <span class="card-style-pill" style="background:${pillBg};color:${pillFg}">${game.styleName}</span>
      </div>
      <div class="card-body">
        <div class="card-title-row">
          <h3 class="card-title">${game.title}</h3>
          <span class="card-cat">${twoP ? '双人对战' : getCategoryName(game.category)}</span>
        </div>
        <p class="card-desc">${game.desc}</p>
        <div class="card-footer">
          <span>${plays > 0 ? `玩过 ${plays} 次` : game.enTitle}</span>
          <span class="card-best">${best > 0 ? `最高 ${best}` : '点击开玩 →'}</span>
        </div>
      </div>
    `;

    card.addEventListener('click', (e) => {
      const favBtn = e.target.closest('[data-fav]');
      if (favBtn) {
        e.stopPropagation();
        const isNowFav = GameStorage.toggleFavorite(game.id);
        favBtn.classList.toggle('is-fav', isNowFav);
        favBtn.textContent = isNowFav ? '★' : '☆';
        updateGlobalStats();
        if (filterState.favOnly) renderGallery();
        return;
      }
      launchGame(game);
    });
    frag.appendChild(card);
  }
  els.gameGrid.appendChild(frag);
}

function unmountActiveGame() {
  if (!activeSession) return;
  try { activeSession.touchCtrl?.destroy?.(); } catch (err) { console.error(err); }
  try { activeSession.instance?.destroy?.(); } catch (err) { console.error(err); }
  try { activeSession.ctx?._destroyAll?.(); } catch (err) { console.error(err); }
  activeSession = null;
  els.btnStageTouch?.classList.remove('active-toggle');
  els.customScorePanel?.classList.add('hidden');
  els.customWinBanner?.classList.add('hidden');
  els.stageViewport.innerHTML = '';
}

function syncCustomScoreUI(game) {
  if (!game || !els.btnCustomScore) return;
  const cfg = GameStorage.getCustomScoreConfig(game.id);
  const twoP = isTwoPlayer(game);
  const parts = [];
  if (cfg.targetScore > 0) parts.push(`目标 ${cfg.targetScore}`);
  if (cfg.multiplier !== 1) parts.push(`×${cfg.multiplier}`);
  if (!twoP && cfg.startOffset !== 0) parts.push(`${cfg.startOffset > 0 ? '+' : ''}${cfg.startOffset}`);
  if (twoP && (cfg.p1Offset !== 0 || cfg.p2Offset !== 0)) parts.push(`让分 ${cfg.p1Offset}:${cfg.p2Offset}`);

  const hasCustom = parts.length > 0;
  els.btnCustomScore.textContent = hasCustom ? `🎯 ${parts.join(' · ')}` : '🎯 自定义分数';
  els.btnCustomScore.classList.toggle('has-custom', hasCustom);

  if (els.cspTargetInput) els.cspTargetInput.value = cfg.targetScore > 0 ? String(cfg.targetScore) : '0';
  if (els.cspMultInput) els.cspMultInput.value = String(cfg.multiplier);
  if (els.cspStartOffset) els.cspStartOffset.value = String(cfg.startOffset);
  if (els.cspP1Offset) els.cspP1Offset.value = String(cfg.p1Offset);
  if (els.cspP2Offset) els.cspP2Offset.value = String(cfg.p2Offset);
  if (els.cspDirectScore) els.cspDirectScore.value = '';
  els.csp1pOffsetRow?.classList.toggle('hidden', twoP);
  els.csp2pOffsetRow?.classList.toggle('hidden', !twoP);

  els.cspTargetChips?.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.val) === cfg.targetScore);
  });
  els.cspMultChips?.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.val) === cfg.multiplier);
  });
}

function closeStage(opts = {}) {
  unmountActiveGame();
  els.stageOverlay.classList.add('hidden');
  els.stageOverlay.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('in-game');
  onlineCtrl?.onHostStageClosed?.(opts);
  updateGlobalStats();
  renderGallery();
}

async function launchGame(game, launchOpts = {}) {
  unmountActiveGame();
  GameStorage.recordPlay(game.id);
  updateGlobalStats();

  const twoP = isTwoPlayer(game);
  els.stageOverlay.classList.remove('hidden');
  els.stageOverlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('in-game');

  els.stageNum.textContent = `#${String(game.num).padStart(3, '0')}`;
  els.stageTitle.textContent = game.title;
  els.stageStyleBadge.textContent = twoP ? `👥 双人 · ${game.styleName}` : game.styleName;
  els.stageHudInfo.textContent = '';
  els.stageScore.textContent = '0';
  els.stageBest.textContent = String(GameStorage.getBestScore(game.id));
  els.btnStageFav.textContent = GameStorage.isFavorite(game.id) ? '★' : '☆';
  els.stageHelpBanner.textContent = `操作方式：${game.controls} ｜ 玩法说明：${game.desc}`;
  // Auto-show key controls strip for 2-player games so both players immediately see their keys
  els.stageHelpBanner.classList.toggle('hidden', !twoP);
  syncCustomScoreUI(game);

  els.stageViewport.innerHTML = `<div style="display:grid;place-items:center;height:100%;color:#cbd5e1;font-size:15px;">正在加载《${game.title}》...</div>`;

  try {
    const mod = await import(`../games/${game.id}.js?v=500`);
    const def = mod.default;
    if (!def || typeof def.mount !== 'function') {
      throw new Error(`Invalid game module: ${game.id}`);
    }

    const netCfg = onlineCtrl?.prepareNetplayLaunch?.(game, launchOpts) || null;
    if (netCfg) {
      els.stageStyleBadge.textContent = `🌐 各自独立屏幕 · 你是 ${netCfg.mySide} · ${game.styleName}`;
      els.stageHelpBanner.textContent = `本机专属操控（你已选 ${netCfg.mySide}）：直接用 WASD+F/空格 或 方向键+回车 只操控你自己的角色 ｜ 玩法：${game.desc}`;
      els.stageHelpBanner.classList.remove('hidden');
    }

    els.stageViewport.innerHTML = '';
    const mountRoot = document.createElement('div');
    mountRoot.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;';
    if (netCfg) {
      mountRoot.dataset.lockstepCanvas = '1';
      mountRoot.classList.add('lockstep-mount-root');
    }
    els.stageViewport.appendChild(mountRoot);

    const gameCallbacks = {
      onScore(score, best) {
        const sTxt = String(Math.round(score * 10) / 10);
        els.stageScore.textContent = sTxt;
        els.stageBest.textContent = String(best);
      },
      on2PScore(p1, p2) {
        onlineCtrl?.onHost2PScore?.(p1, p2);
      },
      onState(st, scoreSnap) {
        if (st === 'won') updateGlobalStats();
        onlineCtrl?.onHostGameState?.(st, scoreSnap);
      },
      onHudInfo(text) {
        els.stageHudInfo.textContent = text || '';
      },
      onTargetReached(info) {
        if (!els.customWinBanner) return;
        gameAudio.sfx('win');
        if (info.is2P) {
          els.cwcHeading.textContent = `🏆 ${info.winner} 达成目标分数获胜！`;
          els.cwcSub.textContent = `自定义目标 ${info.target} 分 · 当前比分 P1 ${info.p1} : ${info.p2} P2`;
        } else {
          els.cwcHeading.textContent = `🏆 达成自定义目标 ${info.target} 分！`;
          els.cwcSub.textContent = `当前得分 ${info.score} 分，挑战成功！`;
        }
        els.customWinBanner.classList.remove('hidden');
        onlineCtrl?.onHostTargetReached?.(info);
        updateGlobalStats();
      },
    };

    let ctx;
    let instance;
    if (netCfg) {
      ({ ctx, instance } = mountRollbackSession(def, mountRoot, game, gameCallbacks, netCfg));
    } else {
      ctx = createGameContext(game, gameCallbacks);
      instance = def.mount(mountRoot, ctx) || {};
    }
    const touchCtrl = mountTouchControls(els.stageViewport, game, { onlineSide: netCfg?.mySide || null });
    els.btnStageTouch?.classList.toggle('active-toggle', touchCtrl.isVisible());
    activeSession = { game, ctx, instance, mountRoot, touchCtrl };
    onlineCtrl?.onHostGameLaunched?.(game);
  } catch (err) {
    console.error(`Failed to launch ${game.id}:`, err);
    els.stageViewport.innerHTML = `<div style="display:grid;place-items:center;height:100%;color:#fca5a5;padding:24px;text-align:center;">
      <div>
        <h3 style="margin-bottom:8px;">加载《${game.title}》出错</h3>
        <pre style="font-size:12px;opacity:0.85;">${err.message}</pre>
      </div>
    </div>`;
  }
}

function initUI() {
  // Mode switcher
  if (els.modeStrip) {
    els.modeStrip.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterState.mode = btn.dataset.mode;
        filterState.category = 'all';
        els.modeStrip.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.cat-tab').forEach((b, i) => b.classList.toggle('active', i === 0));
        renderGallery();
      });
    });
  }

  // Category tabs
  for (const cat of CATEGORIES) {
    const btn = document.createElement('button');
    btn.className = `cat-tab ${cat.id === 'all' ? 'active' : ''}`;
    btn.innerHTML = `<span>${cat.icon}</span><span>${cat.name}</span>`;
    btn.addEventListener('click', () => {
      filterState.category = cat.id;
      document.querySelectorAll('.cat-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderGallery();
    });
    els.categoryTabs.appendChild(btn);
  }

  // Style family select
  for (const fam of STYLE_FAMILIES) {
    const opt = document.createElement('option');
    opt.value = fam;
    opt.textContent = fam === '全部风格' ? '🎨 全部美术风格' : `🎨 ${fam}`;
    els.styleSelect.appendChild(opt);
  }

  els.styleSelect.addEventListener('change', () => {
    filterState.styleFamily = els.styleSelect.value;
    renderGallery();
  });

  els.searchInput.addEventListener('input', () => {
    filterState.search = els.searchInput.value;
    renderGallery();
  });

  els.btnFavOnly.addEventListener('click', () => {
    filterState.favOnly = !filterState.favOnly;
    els.btnFavOnly.classList.toggle('active', filterState.favOnly);
    renderGallery();
  });

  els.btnRecentOnly.addEventListener('click', () => {
    filterState.recentOnly = !filterState.recentOnly;
    els.btnRecentOnly.classList.toggle('active', filterState.recentOnly);
    renderGallery();
  });

  els.btnRandom.addEventListener('click', () => {
    const pool = getFilteredGames();
    const pick = (pool.length ? pool : GAMES)[Math.floor(Math.random() * (pool.length || GAMES.length))];
    launchGame(pick);
  });

  if (els.btnRandom2P) {
    els.btnRandom2P.addEventListener('click', () => {
      const pool = GAMES.filter(isTwoPlayer);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) launchGame(pick);
    });
  }

  const toggleMute = () => {
    gameAudio.setMuted(!gameAudio.isMuted());
    syncMuteButtons();
  };
  els.btnMuteGlobal.addEventListener('click', toggleMute);
  els.btnStageMute.addEventListener('click', toggleMute);

  els.btnBackHub.addEventListener('click', closeStage);

  els.btnStageFav.addEventListener('click', () => {
    if (!activeSession) return;
    const isFav = GameStorage.toggleFavorite(activeSession.game.id);
    els.btnStageFav.textContent = isFav ? '★' : '☆';
    updateGlobalStats();
  });

  els.btnStageHelp.addEventListener('click', () => {
    els.stageHelpBanner.classList.toggle('hidden');
  });

  els.btnStageTouch?.addEventListener('click', () => {
    const tc = activeSession?.touchCtrl || onlineCtrl?.getRoom?.()?.guestEls?.touchCtrl;
    if (!tc) return;
    const on = tc.toggle();
    els.btnStageTouch.classList.toggle('active-toggle', on);
  });

  // iPad QR Install Modal
  async function openIpadModal() {
    if (!els.ipadModal) return;
    els.ipadModal.classList.remove('hidden');
    els.ipadModal.setAttribute('aria-hidden', 'false');
    const basePath = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
    let shareUrl = location.origin + basePath;
    const isLocalHost = location.protocol === 'http:' && /^(127\.0\.0\.1|localhost|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
    if (isLocalHost) {
      try {
        const resp = await fetch('/api/lan-info');
        if (resp.ok) {
          const info = await resp.json();
          if (info?.url) shareUrl = info.url;
        }
      } catch {}
    }
    if (els.ipadUrlText) els.ipadUrlText.textContent = shareUrl;
    if (els.ipadQrBox) els.ipadQrBox.innerHTML = renderQrSvg(shareUrl, 196);
  }
  function closeIpadModal() {
    els.ipadModal?.classList.add('hidden');
    els.ipadModal?.setAttribute('aria-hidden', 'true');
  }
  els.btnIpadShare?.addEventListener('click', openIpadModal);
  els.btnCloseIpadModal?.addEventListener('click', closeIpadModal);
  els.ipadModal?.addEventListener('click', (e) => {
    if (e.target === els.ipadModal) closeIpadModal();
  });

  // Hide "Send to iPad" button when already running standalone on iPad
  if (isTouchDevice() && els.btnIpadShare) {
    els.btnIpadShare.style.display = 'none';
  }

  // Register offline Service Worker (enables permanent offline iPad Home Screen App over HTTPS/localhost)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }

  els.btnStageRestart.addEventListener('click', () => {
    if (!activeSession) return;
    els.customWinBanner?.classList.add('hidden');
    activeSession.ctx?._resetCustomTrigger?.();
    if (onlineCtrl?.onHostGameRestarted?.()) return;
    if (typeof activeSession.instance?.restart === 'function') {
      activeSession.instance.restart();
    } else {
      launchGame(activeSession.game);
    }
  });

  // Per-Game Top-Right Custom Score Panel Controls
  els.btnCustomScore?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!activeSession) return;
    syncCustomScoreUI(activeSession.game);
    els.customScorePanel?.classList.toggle('hidden');
  });

  els.btnCloseCsp?.addEventListener('click', () => {
    els.customScorePanel?.classList.add('hidden');
  });

  // Prevent typing inside custom score inputs from triggering game keys
  els.customScorePanel?.addEventListener('keydown', (e) => e.stopPropagation());
  els.customScorePanel?.addEventListener('keyup', (e) => e.stopPropagation());

  els.cspTargetChips?.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (els.cspTargetInput) els.cspTargetInput.value = btn.dataset.val;
      els.cspTargetChips.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  els.cspMultChips?.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (els.cspMultInput) els.cspMultInput.value = btn.dataset.val;
      els.cspMultChips.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  els.btnSaveCsp?.addEventListener('click', () => {
    if (!activeSession) return;
    const saved = GameStorage.setCustomScoreConfig(activeSession.game.id, {
      targetScore: Number(els.cspTargetInput?.value) || 0,
      multiplier: Number(els.cspMultInput?.value) || 1,
      startOffset: Number(els.cspStartOffset?.value) || 0,
      p1Offset: Number(els.cspP1Offset?.value) || 0,
      p2Offset: Number(els.cspP2Offset?.value) || 0,
    });
    activeSession.ctx?._applyCustomScoreConfig?.(saved, { resetTrigger: true });
    syncCustomScoreUI(activeSession.game);
    els.customScorePanel?.classList.add('hidden');
    gameAudio.sfx('click');
    if (onlineCtrl?.getRoom?.()?.peer && isTwoPlayer(activeSession.game)) {
      launchGame(activeSession.game);
    }
  });

  els.btnResetCsp?.addEventListener('click', () => {
    if (!activeSession) return;
    const saved = GameStorage.setCustomScoreConfig(activeSession.game.id, {
      targetScore: 0, multiplier: 1, startOffset: 0, p1Offset: 0, p2Offset: 0,
    });
    activeSession.ctx?._applyCustomScoreConfig?.(saved, { resetTrigger: true });
    syncCustomScoreUI(activeSession.game);
    gameAudio.sfx('click');
  });

  els.btnApplyDirectScore?.addEventListener('click', () => {
    if (!activeSession) return;
    const val = Number(els.cspDirectScore?.value);
    if (Number.isNaN(val)) return;
    GameStorage.recordScore(activeSession.game.id, val, false);
    els.stageScore.textContent = String(val);
    els.stageBest.textContent = String(GameStorage.getBestScore(activeSession.game.id));
    gameAudio.sfx('score');
  });

  els.btnClearBest?.addEventListener('click', () => {
    if (!activeSession) return;
    GameStorage.setBestScore(activeSession.game.id, 0);
    els.stageBest.textContent = '0';
    gameAudio.sfx('click');
  });

  els.btnCwcRestart?.addEventListener('click', () => {
    els.customWinBanner?.classList.add('hidden');
    els.btnStageRestart.click();
  });

  els.btnCwcContinue?.addEventListener('click', () => {
    els.customWinBanner?.classList.add('hidden');
  });

  els.btnStageNext.addEventListener('click', () => {
    if (onlineCtrl?.isGuestSession?.()) return;
    const pool = activeSession && isTwoPlayer(activeSession.game)
      ? GAMES.filter((g) => isTwoPlayer(g) && g.id !== activeSession.game.id)
      : GAMES.filter((g) => !activeSession || g.id !== activeSession.game.id);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) launchGame(pick);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (activeSession || onlineCtrl?.isGuestSession?.())) {
      closeStage();
    }
  });

  onlineCtrl = createOnlineController({
    games: GAMES,
    isTwoPlayer,
    getActiveSession: () => activeSession,
    launchGame,
    closeStage,
    getCustomScoreConfig: (gid) => GameStorage.getCustomScoreConfig(gid),
  });

  // Expose app-level shortcuts for native macOS menu bar commands
  window.__ARCADE_APP = {
    closeStage,
    restartActive: () => els.btnStageRestart.click(),
    randomGame: () => els.btnRandom.click(),
    random2P: () => els.btnRandom2P?.click(),
    openOnline: () => onlineCtrl?.openModal?.(),
    getNetStats: () => onlineCtrl?.getNetStats?.() || null,
    toggleMute,
    switchMode: (m) => {
      closeStage();
      const b = els.modeStrip?.querySelector(`[data-mode="${m}"]`);
      b?.click();
    },
  };

  updateGlobalStats();
  syncMuteButtons();
  renderGallery();

  const params = new URLSearchParams(window.location.search);
  const direct = params.get('game');
  if (direct) {
    const found = GAMES.find((g) => g.id === direct);
    if (found) launchGame(found);
  }
}

initUI();
