// Native-feel iPad / Multi-Touch Virtual Gamepad & Touch-to-Mouse Bridge
// Supports simultaneous 2-player multi-touch + 180-degree Face-to-Face Tabletop mode!

export function isTouchDevice() {
  const ua = navigator.userAgent || '';
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isIPadOS || /iPad|iPhone|iPod|Android/i.test(ua) || (navigator.maxTouchPoints > 0 && 'ontouchstart' in window);
}

// Games that are natively direct-tap/drag on canvas or DOM (no floating D-pad needed by default)
const DIRECT_TOUCH_GAMES = new Set([
  'g001','g010','g011','g012','g013','g014','g016','g017','g018','g019','g020',
  'g021','g022','g023','g024','g025','g026','g027','g028','g029','g030',
  'g031','g032','g034','g035','g037','g040','g044','g045','g049','g060',
  'g061','g062','g063','g064','g065','g066','g067','g068','g069','g070',
  'g072','g073','g074','g076','g077','g079','g081','g082','g083','g085',
  'g086','g087','g088','g090','g093','g094','g095','g104',
  'p016','p027','p029','p043','p059','p060','p061',
  'p103','p105','p107','p109','p131','p132','p140',
]);

function dispatchKey(type, code, key) {
  const ev = new KeyboardEvent(type, {
    code,
    key,
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(ev);
}

function getLayoutForGame(game) {
  const id = game.id;
  // 2P Single-Button Reaction Duels
  if (id === 'p001') return { kind: '2p-slam', p1: ['KeyA', 'a', 'P1 拔枪'], p2: ['KeyL', 'l', 'P2 拔枪'] };
  if (id === 'p002') return { kind: '2p-slam', p1: ['Space', ' ', 'P1 拍牌'], p2: ['KeyK', 'k', 'P2 拍牌'] };
  if (id === 'p003') return { kind: '2p-slam', p1: ['KeyW', 'w', 'P1 起步/换挡'], p2: ['ArrowUp', 'ArrowUp', 'P2 起步/换挡'] };
  if (id === 'p004') return { kind: '2p-slam', p1: ['KeyW', 'w', 'P1 抢苹果'], p2: ['ArrowUp', 'ArrowUp', 'P2 抢苹果'] };
  if (id === 'p006') return { kind: '2p-slam', p1: ['KeyF', 'f', 'P1 弹反'], p2: ['KeyJ', 'j', 'P2 弹反'] };
  if (id === 'p008') return { kind: '2p-slam', p1: ['Space', ' ', 'P1 发力'], p2: ['KeyL', 'l', 'P2 发力'] };
  if (id === 'p033') return { kind: '2p-slam', p1: ['KeyD', 'd', 'P1 狂奔(按住)'], p2: ['ArrowRight', 'ArrowRight', 'P2 狂奔(按住)'] };

  // 2P 3-button reaction/rhythm/math
  if (id === 'p005' || id === 'p030' || id === 'p051') {
    return {
      kind: '2p-3btn',
      p1: [['KeyA','a','A'], ['KeyS','s','S'], ['KeyD','d','D']],
      p2: [['KeyJ','j','J'], ['KeyK','k','K'], ['KeyL','l','L']],
    };
  }

  // 2P 4-button speed cards & 4-lane duet symphony
  if (id === 'p063' || id === 'p130') {
    return {
      kind: '2p-3btn',
      p1: id === 'p130'
        ? [['KeyA','a','A·C3'], ['KeyS','s','S·E3'], ['KeyD','d','D·F3'], ['KeyF','f','F·G3']]
        : [['KeyA','a','A'], ['KeyS','s','S'], ['KeyD','d','D'], ['KeyF','f','F']],
      p2: id === 'p130'
        ? [['KeyJ','j','J·C5'], ['KeyK','k','K·E5'], ['KeyL','l','L·G5'], ['KeyO','o','O·C6']]
        : [['KeyJ','j','J'], ['KeyK','k','K'], ['KeyL','l','L'], ['KeyO','o','O']],
    };
  }

  // 2P 3x3 Whack
  if (id === 'p007') {
    return {
      kind: '2p-grid',
      p1: [
        ['KeyQ','q','1'], ['KeyW','w','2'], ['KeyE','e','3'],
        ['KeyA','a','4'], ['KeyS','s','5'], ['KeyD','d','6'],
        ['KeyZ','z','7'], ['KeyX','x','8'], ['KeyC','c','9'],
      ],
      p2: [
        ['KeyU','u','1'], ['KeyI','i','2'], ['KeyO','o','3'],
        ['KeyJ','j','4'], ['KeyK','k','5'], ['KeyL','l','6'],
        ['KeyM','m','7'], ['Comma',',','8'], ['Period','.','9'],
      ],
    };
  }

  // 2P Parkour (Jump/Slide)
  if (id === 'p019') {
    return {
      kind: '2p-2btn',
      p1: [['KeyW','w','P1 跳'], ['KeyS','s','P1 滑铲']],
      p2: [['ArrowUp','ArrowUp','P2 跳'], ['ArrowDown','ArrowDown','P2 滑铲']],
    };
  }

  // 2P Connect 4 (Left/Right + Drop)
  if (id === 'p028') {
    return {
      kind: '2p-lr-act',
      p1Act: ['Space', ' ', '落子'],
      p2Act: ['Enter', 'Enter', '落子'],
    };
  }

  // Dedicated crisp 2P Footsies / One-Strike Duel layout for iPad (Left/Right footwork + Attack/Parry/Special)
  if (['p024','p065','p066','p067','p068','p069','p070','p071','p072','p073','p074'].includes(id)) {
    const labels = {
      p024: ['突刺','格挡',null],
      p065: ['居合斩','见切','佯攻'],
      p066: ['升架','降架','突刺'],
      p067: ['切枪','举盾','猛刺'],
      p068: ['跳跃','弹反','苦无'],
      p069: ['长刺','盾反','破防'],
      p070: ['上扫','下蹲','推击'],
      p071: ['劈斩','招架','原力'],
      p072: ['开枪','翻滚','装弹'],
      p073: ['掷刀','接刃','翻滚'],
      p074: ['抢把','反摔','推掌'],
    }[id];
    return { kind: '2p-duel', labels };
  }

  // General 2P Action/Sports/Physics/Fencing/Boxing/Kitchen/Tetris/Creative 2P
  if (game.players === 2 || game.category === '2p') {
    const customActLabel = {
      p075: '开火', p076: '喷火', p077: '冲刺', p078: '收放链',
      p079: '吠叫', p080: '切磁极', p081: '切幽灵', p082: '修理',
      p083: '中牌', p084: '发射', p085: '抱/放', p086: '急冲',
      p087: '必杀', p088: '冲击', p089: '断绳刀', p090: '加速',
      // Batch 1 (p091-p100): Physics & Space
      p091: '射/开门', p092: '翻引力', p093: '立影屏', p094: '声波', p095: '拉皮筋',
      p096: '合页', p097: '射/时停', p098: '筑/拆堤', p099: '砸铁锤', p100: '射/转镜',
      // Batch 2 (p101-p110): Asymmetric, Stealth & Bluff
      p101: '指认', p102: '扫/冲', p103: '出价', p104: '锁/烟', p105: '换/饮',
      p106: '扫描/雷', p107: '锁定', p108: '喷/电', p109: '装/查', p110: '信号弹',
      // Batch 3 (p111-p120): Territory, Economy & Chain-Reaction
      p111: '焊/窃电', p112: '进化', p113: '快讯', p114: '推板块', p115: '切道岔',
      p116: '蜂王浆', p117: '推倒', p118: '磁弹射', p119: '修轨', p120: '筑坝',
      // Batch 4 (p121-p129; p130 uses 4-button 2p-3btn): Co-op & Betrayal
      p121: '爆发桨', p122: '操作/闸', p123: '稳握', p124: '闪/盾', p125: '冰镐锚',
      p126: '递/治', p127: '修补', p128: '抬/推', p129: '放/接',
      // Batch 5 (p131-p140): High-Concept Strategy & Puzzles
      p131: '落子', p132: '落/旋', p133: '发波', p134: '夹字', p135: '交/泼墨',
      p136: '布/推杆', p137: '抛沙袋', p138: '建/翻滚', p139: '翻挡板', p140: '走子',
    }[id];
    const p1Act = ['p012','p015','p023','p031'].includes(id)
      ? ['Space', ' ', '冲/落']
      : (id === 'p011' ? ['ShiftLeft', 'Shift', '加速'] : ['KeyF', 'f', customActLabel || '动作']);
    const p2Act = id === 'p011' ? ['ShiftRight', 'Shift', '加速'] : ['Enter', 'Enter', customActLabel || '动作'];
    return { kind: '2p-dpad', p1Act, p2Act };
  }

  // 1P 4-Lane Rhythm / Taiko
  if (id === 'g041' || id === 'g042') {
    return {
      kind: '1p-4btn',
      btns: id === 'g042'
        ? [['KeyD','d','蓝咔'], ['KeyF','f','红咚'], ['KeyJ','j','红咚'], ['KeyK','k','蓝咔']]
        : [['KeyD','d','D'], ['KeyF','f','F'], ['KeyJ','j','J'], ['KeyK','k','K']],
    };
  }

  // 1P Single-Tap Reaction
  if (['g038','g043','g046','g047','g096','g101','g102','g103','g106','g108'].includes(id)) {
    return { kind: '1p-slam', btn: ['Space', ' ', '⚡ 拍击'] };
  }

  // 1P Left/Right Snap Reaction
  if (['g105','g107'].includes(id)) {
    return {
      kind: '1p-lr',
      left: ['KeyA', 'a', '◀ 左'],
      right: ['KeyD', 'd', '右 ▶'],
    };
  }

  // Default 1P D-pad + Action
  return { kind: '1p-dpad' };
}

function makePadButton(label, code, key, cls = '') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `touch-btn ${cls}`;
  btn.textContent = label;
  const activePointers = new Set();

  const press = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (activePointers.has(e.pointerId)) return;
    if (activePointers.size === 0) {
      btn.classList.add('pressed');
      dispatchKey('keydown', code, key);
    }
    activePointers.add(e.pointerId);
    try { btn.setPointerCapture(e.pointerId); } catch {}
  };

  const release = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!activePointers.has(e.pointerId)) return;
    activePointers.delete(e.pointerId);
    if (activePointers.size === 0) {
      btn.classList.remove('pressed');
      dispatchKey('keyup', code, key);
    }
  };

  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  return btn;
}

function buildDPad(up, down, left, right, sideClass) {
  const wrap = document.createElement('div');
  wrap.className = `touch-dpad ${sideClass}`;
  const empty = () => { const d = document.createElement('div'); return d; };
  wrap.appendChild(empty());
  wrap.appendChild(makePadButton('▲', up[0], up[1], 'dpad-key'));
  wrap.appendChild(empty());
  wrap.appendChild(makePadButton('◀', left[0], left[1], 'dpad-key'));
  wrap.appendChild(empty());
  wrap.appendChild(makePadButton('▶', right[0], right[1], 'dpad-key'));
  wrap.appendChild(empty());
  wrap.appendChild(makePadButton('▼', down[0], down[1], 'dpad-key'));
  wrap.appendChild(empty());
  return wrap;
}

// Bridges single-finger touch gestures on canvas to mouse events for pointer-driven games on iPad
export function attachTouchMouseBridge(stageRoot) {
  let activeTouchId = null;

  function fireMouse(target, type, touch) {
    if (!target) return;
    const ev = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: touch.clientX,
      clientY: touch.clientY,
      screenX: touch.screenX,
      screenY: touch.screenY,
      button: 0,
      buttons: type === 'mouseup' ? 0 : 1,
    });
    target.dispatchEvent(ev);
  }

  const onStart = (e) => {
    if (e.target.closest('.touch-overlay')) return;
    const canvas = e.target.closest('canvas');
    if (!canvas) return;
    if (activeTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    activeTouchId = t.identifier;
    e.preventDefault();
    fireMouse(canvas, 'mousemove', t);
    fireMouse(canvas, 'mousedown', t);
  };

  const onMove = (e) => {
    if (activeTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === activeTouchId) {
        e.preventDefault();
        const target = document.elementFromPoint(t.clientX, t.clientY)?.closest('canvas') || stageRoot.querySelector('canvas');
        fireMouse(target, 'mousemove', t);
        break;
      }
    }
  };

  const onEnd = (e) => {
    if (activeTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === activeTouchId) {
        activeTouchId = null;
        const target = stageRoot.querySelector('canvas');
        fireMouse(target, 'mouseup', t);
        fireMouse(target, 'click', t);
        break;
      }
    }
  };

  stageRoot.addEventListener('touchstart', onStart, { passive: false });
  stageRoot.addEventListener('touchmove', onMove, { passive: false });
  stageRoot.addEventListener('touchend', onEnd, { passive: false });
  stageRoot.addEventListener('touchcancel', onEnd, { passive: false });

  return () => {
    stageRoot.removeEventListener('touchstart', onStart);
    stageRoot.removeEventListener('touchmove', onMove);
    stageRoot.removeEventListener('touchend', onEnd);
    stageRoot.removeEventListener('touchcancel', onEnd);
  };
}

export function mountTouchControls(stageViewport, game, opts = {}) {
  const forceShow = opts.forceShow ?? false;
  const shouldAutoShow = isTouchDevice() && !DIRECT_TOUCH_GAMES.has(game.id);
  let visible = forceShow || shouldAutoShow;
  let tabletopFlip = false;

  const overlay = document.createElement('div');
  overlay.className = 'touch-overlay';
  if (!visible) overlay.classList.add('hidden');

  const layout = getLayoutForGame(game);
  const onlineSide = opts.onlineSide || null; // 'P1' | 'P2' | null
  const sideBtnCls = onlineSide === 'P2' ? 'p2-btn' : 'p1-btn';
  const sidePadCls = onlineSide === 'P2' ? 'p2-pad' : 'p1-pad';
  let p2Cluster = null;

  if (onlineSide && layout.kind.startsWith('2p-')) {
    // Own-screen online mode: comfortable 1-person two-hand layout on your own iPad!
    if (layout.kind === '2p-slam') {
      const lbl = (onlineSide === 'P2' ? layout.p2[2] : layout.p1[2]).replace(/^P[12]\s*/, `${onlineSide} `);
      const bar = document.createElement('div');
      bar.className = 'touch-cluster bottom-center';
      bar.appendChild(makePadButton(lbl, 'KeyF', 'f', `slam-btn ${sideBtnCls}`));
      overlay.appendChild(bar);
    } else if (layout.kind === '2p-3btn') {
      const bar = document.createElement('div');
      bar.className = 'touch-cluster bottom-center row-btns';
      const src = onlineSide === 'P2' ? layout.p2 : layout.p1;
      src.forEach(([c, k, l], idx) => {
        const [p1c, p1k] = layout.p1[idx] || [c, k];
        bar.appendChild(makePadButton(l, p1c, p1k, `lane-btn ${sideBtnCls}`));
      });
      overlay.appendChild(bar);
    } else if (layout.kind === '2p-2btn') {
      const left = document.createElement('div');
      left.className = 'touch-cluster bottom-left';
      left.appendChild(makePadButton('跳', 'KeyW', 'w', `act-btn ${sideBtnCls}`));
      const right = document.createElement('div');
      right.className = 'touch-cluster bottom-right';
      right.appendChild(makePadButton('滑铲', 'KeyS', 's', `act-btn ${sideBtnCls}`));
      overlay.append(left, right);
    } else if (layout.kind === '2p-grid') {
      const bar = document.createElement('div');
      bar.className = 'touch-cluster bottom-center grid-3x3';
      layout.p1.forEach(([c, k, l]) => bar.appendChild(makePadButton(l, c, k, `mini-btn ${sideBtnCls}`)));
      overlay.appendChild(bar);
    } else if (layout.kind === '2p-lr-act') {
      const left = document.createElement('div');
      left.className = 'touch-cluster bottom-left row-btns';
      left.append(
        makePadButton('◀', 'KeyA', 'a', `dpad-key ${sideBtnCls}`),
        makePadButton('▶', 'KeyD', 'd', `dpad-key ${sideBtnCls}`),
      );
      const right = document.createElement('div');
      right.className = 'touch-cluster bottom-right';
      right.appendChild(makePadButton(layout.p1Act[2], 'Space', ' ', `act-btn ${sideBtnCls}`));
      overlay.append(left, right);
    } else if (layout.kind === '2p-duel') {
      const [atkLbl, defLbl, spLbl] = layout.labels;
      const left = document.createElement('div');
      left.className = 'touch-cluster bottom-left row-btns';
      left.append(
        makePadButton('◀', 'KeyA', 'a', `lane-btn ${sideBtnCls}`),
        makePadButton('▶', 'KeyD', 'd', `lane-btn ${sideBtnCls}`),
      );
      const right = document.createElement('div');
      right.className = 'touch-cluster bottom-right row-btns';
      right.append(
        makePadButton(defLbl, 'KeyS', 's', `act-btn ${sideBtnCls}`),
        makePadButton(atkLbl, 'KeyW', 'w', `act-btn ${sideBtnCls}`),
      );
      if (spLbl) right.appendChild(makePadButton(spLbl, 'KeyF', 'f', `act-btn secondary ${sideBtnCls}`));
      overlay.append(left, right);
    } else {
      const left = document.createElement('div');
      left.className = 'touch-cluster bottom-left';
      left.appendChild(buildDPad(['KeyW','w'], ['KeyS','s'], ['KeyA','a'], ['KeyD','d'], sidePadCls));
      const right = document.createElement('div');
      right.className = 'touch-cluster bottom-right';
      right.appendChild(makePadButton(layout.p1Act[2], layout.p1Act[0], layout.p1Act[1], `act-btn ${sideBtnCls}`));
      overlay.append(left, right);
    }
  } else if (layout.kind === '2p-slam') {
    const left = document.createElement('div');
    left.className = 'touch-cluster bottom-left';
    left.appendChild(makePadButton(layout.p1[2], layout.p1[0], layout.p1[1], 'slam-btn p1-btn'));
    const right = document.createElement('div');
    right.className = 'touch-cluster bottom-right';
    right.appendChild(makePadButton(layout.p2[2], layout.p2[0], layout.p2[1], 'slam-btn p2-btn'));
    p2Cluster = right;
    overlay.append(left, right);
  } else if (layout.kind === '2p-3btn') {
    const left = document.createElement('div');
    left.className = 'touch-cluster bottom-left row-btns';
    layout.p1.forEach(([c, k, l]) => left.appendChild(makePadButton(l, c, k, 'lane-btn p1-btn')));
    const right = document.createElement('div');
    right.className = 'touch-cluster bottom-right row-btns';
    layout.p2.forEach(([c, k, l]) => right.appendChild(makePadButton(l, c, k, 'lane-btn p2-btn')));
    p2Cluster = right;
    overlay.append(left, right);
  } else if (layout.kind === '2p-2btn') {
    const left = document.createElement('div');
    left.className = 'touch-cluster bottom-left row-btns';
    layout.p1.forEach(([c, k, l]) => left.appendChild(makePadButton(l, c, k, 'act-btn p1-btn')));
    const right = document.createElement('div');
    right.className = 'touch-cluster bottom-right row-btns';
    layout.p2.forEach(([c, k, l]) => right.appendChild(makePadButton(l, c, k, 'act-btn p2-btn')));
    p2Cluster = right;
    overlay.append(left, right);
  } else if (layout.kind === '2p-grid') {
    const left = document.createElement('div');
    left.className = 'touch-cluster bottom-left grid-3x3';
    layout.p1.forEach(([c, k, l]) => left.appendChild(makePadButton(l, c, k, 'mini-btn p1-btn')));
    const right = document.createElement('div');
    right.className = 'touch-cluster bottom-right grid-3x3';
    layout.p2.forEach(([c, k, l]) => right.appendChild(makePadButton(l, c, k, 'mini-btn p2-btn')));
    p2Cluster = right;
    overlay.append(left, right);
  } else if (layout.kind === '2p-lr-act') {
    const left = document.createElement('div');
    left.className = 'touch-cluster bottom-left row-btns';
    left.append(
      makePadButton('◀', 'KeyA', 'a', 'dpad-key p1-btn'),
      makePadButton(layout.p1Act[2], layout.p1Act[0], layout.p1Act[1], 'act-btn p1-btn'),
      makePadButton('▶', 'KeyD', 'd', 'dpad-key p1-btn'),
    );
    const right = document.createElement('div');
    right.className = 'touch-cluster bottom-right row-btns';
    right.append(
      makePadButton('◀', 'ArrowLeft', 'ArrowLeft', 'dpad-key p2-btn'),
      makePadButton(layout.p2Act[2], layout.p2Act[0], layout.p2Act[1], 'act-btn p2-btn'),
      makePadButton('▶', 'ArrowRight', 'ArrowRight', 'dpad-key p2-btn'),
    );
    p2Cluster = right;
    overlay.append(left, right);
  } else if (layout.kind === '2p-duel') {
    const [atkLbl, defLbl, spLbl] = layout.labels;
    const left = document.createElement('div');
    left.className = 'touch-cluster bottom-left row-btns';
    left.append(
      makePadButton('◀', 'KeyA', 'a', 'lane-btn p1-btn'),
      makePadButton('▶', 'KeyD', 'd', 'lane-btn p1-btn'),
      makePadButton(defLbl, 'KeyS', 's', 'act-btn p1-btn'),
      makePadButton(atkLbl, 'KeyW', 'w', 'act-btn p1-btn'),
    );
    if (spLbl) left.appendChild(makePadButton(spLbl, 'KeyF', 'f', 'act-btn secondary p1-btn'));

    const right = document.createElement('div');
    right.className = 'touch-cluster bottom-right row-btns';
    if (spLbl) right.appendChild(makePadButton(spLbl, 'Enter', 'Enter', 'act-btn secondary p2-btn'));
    right.append(
      makePadButton(atkLbl, 'ArrowUp', 'ArrowUp', 'act-btn p2-btn'),
      makePadButton(defLbl, 'ArrowDown', 'ArrowDown', 'act-btn p2-btn'),
      makePadButton('◀', 'ArrowLeft', 'ArrowLeft', 'lane-btn p2-btn'),
      makePadButton('▶', 'ArrowRight', 'ArrowRight', 'lane-btn p2-btn'),
    );
    p2Cluster = right;
    overlay.append(left, right);
  } else if (layout.kind === '2p-dpad') {
    const left = document.createElement('div');
    left.className = 'touch-cluster bottom-left dpad-group';
    left.append(
      buildDPad(['KeyW','w'], ['KeyS','s'], ['KeyA','a'], ['KeyD','d'], 'p1-pad'),
      makePadButton(layout.p1Act[2], layout.p1Act[0], layout.p1Act[1], 'act-btn p1-btn'),
    );
    const right = document.createElement('div');
    right.className = 'touch-cluster bottom-right dpad-group';
    right.append(
      makePadButton(layout.p2Act[2], layout.p2Act[0], layout.p2Act[1], 'act-btn p2-btn'),
      buildDPad(['ArrowUp','ArrowUp'], ['ArrowDown','ArrowDown'], ['ArrowLeft','ArrowLeft'], ['ArrowRight','ArrowRight'], 'p2-pad'),
    );
    p2Cluster = right;
    overlay.append(left, right);
  } else if (layout.kind === '1p-4btn') {
    const bar = document.createElement('div');
    bar.className = 'touch-cluster bottom-center row-btns';
    layout.btns.forEach(([c, k, l]) => bar.appendChild(makePadButton(l, c, k, 'lane-btn')));
    overlay.appendChild(bar);
  } else if (layout.kind === '1p-slam') {
    const bar = document.createElement('div');
    bar.className = 'touch-cluster bottom-center';
    bar.appendChild(makePadButton(layout.btn[2], layout.btn[0], layout.btn[1], 'slam-btn'));
    overlay.appendChild(bar);
  } else if (layout.kind === '1p-lr') {
    const left = document.createElement('div');
    left.className = 'touch-cluster bottom-left';
    left.appendChild(makePadButton(layout.left[2], layout.left[0], layout.left[1], 'slam-btn'));
    const right = document.createElement('div');
    right.className = 'touch-cluster bottom-right';
    right.appendChild(makePadButton(layout.right[2], layout.right[0], layout.right[1], 'slam-btn'));
    overlay.append(left, right);
  } else {
    const left = document.createElement('div');
    left.className = 'touch-cluster bottom-left';
    left.appendChild(buildDPad(['ArrowUp','ArrowUp'], ['ArrowDown','ArrowDown'], ['ArrowLeft','ArrowLeft'], ['ArrowRight','ArrowRight'], 'p1-pad'));
    const right = document.createElement('div');
    right.className = 'touch-cluster bottom-right row-btns';
    right.append(
      makePadButton('A / 动作', 'Space', ' ', 'act-btn'),
      makePadButton('B / 冲刺', 'ShiftLeft', 'Shift', 'act-btn secondary'),
    );
    overlay.append(left, right);
  }

  // Face-to-face tabletop flip pill for 2P iPad play
  if (p2Cluster) {
    const flipBtn = document.createElement('button');
    flipBtn.type = 'button';
    flipBtn.className = 'touch-flip-btn';
    flipBtn.textContent = '🔄 iPad面对面翻转';
    flipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      tabletopFlip = !tabletopFlip;
      p2Cluster.classList.toggle('tabletop-flipped', tabletopFlip);
      flipBtn.classList.toggle('active', tabletopFlip);
    });
    overlay.appendChild(flipBtn);
  }

  stageViewport.appendChild(overlay);
  const detachBridge = attachTouchMouseBridge(stageViewport);

  return {
    toggle() {
      visible = !visible;
      overlay.classList.toggle('hidden', !visible);
      return visible;
    },
    isVisible() {
      return visible;
    },
    destroy() {
      detachBridge();
      overlay.remove();
    },
  };
}
