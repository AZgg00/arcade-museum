// g023 — 纸艺克朗代克接龙 (Illustrated Solitaire)
// 复古插画扑克风格：完整单翻/三翻纸牌接龙，支持拖拽、点击、智能双击收牌、撤销与连胜计分

export default {
  id: 'g023',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;user-select:none;background:#2c3e50;font-family:"Songti SC","Noto Serif SC",Georgia,serif;';

    const hi = ctx.utils.createHiDPICanvas(container);
    let { canvas, ctx: g, w, h } = hi;

    const SUITS = ['♠', '♥', '♣', '♦'];
    const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const isRed = (suit) => suit === 1 || suit === 3;
    const STREAK_KEY = 'minigame_g023_streak';

    // State
    let drawCount = 1; // 1 or 3
    let dealSeed = (Date.now() & 0xffffff) || 23001;
    let stock = [];
    let waste = [];
    let foundations = [[], [], [], []];
    let tableau = [[], [], [], [], [], [], []];
    let undoStack = [];
    let score = 0;
    let moves = 0;
    let elapsed = 0;
    let won = false;
    let autoCollecting = false;
    let autoTimer = 0;
    let streak = Number(localStorage.getItem(STREAK_KEY) || '0') || 0;

    let selected = null; // { zone: 'waste'|'tab'|'found', col, idx }
    let drag = null; // { zone, col, idx, cards, ox, oy, x, y, sx, sy, moved }
    let lastClick = { time: 0, key: '' };
    let hintAnim = null; // { from, to, t }
    let cascadeCards = []; // Victory waterfall
    let cascadeSpawnTimer = 0;

    // Toolbar
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;top:8px;left:50%;transform:translateX(-50%);display:flex;gap:6px;align-items:center;padding:5px 12px;border-radius:6px;background:rgba(30,43,56,0.92);border:1px solid rgba(247,241,227,0.28);box-shadow:0 4px 14px rgba(0,0,0,0.28);z-index:10;color:#f7f1e3;font-size:12px;flex-wrap:wrap;justify-content:center;';
    container.appendChild(bar);

    const mkBtn = (txt, fn, accent = false) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = `cursor:pointer;font-family:inherit;font-size:12px;padding:3px 9px;border-radius:4px;border:1px solid ${accent ? '#e74c3c' : 'rgba(247,241,227,0.35)'};background:${accent ? '#e74c3c' : 'rgba(247,241,227,0.1)'};color:#f7f1e3;font-weight:600;`;
      b.addEventListener('click', fn);
      bar.appendChild(b);
      return b;
    };

    const modeBtn = mkBtn('模式: 单翻', () => {
      drawCount = drawCount === 1 ? 3 : 1;
      modeBtn.textContent = drawCount === 1 ? '模式: 单翻' : '模式: 三翻';
      dealGame(false);
    });
    mkBtn('撤销 (Z)', undo);
    mkBtn('提示 (H)', showHint);
    mkBtn('重玩本局', () => dealGame(true));
    mkBtn('发新牌', () => dealGame(false));
    const autoBtn = mkBtn('一键收牌', startAutoCollect, true);
    autoBtn.style.display = 'none';

    function cloneState() {
      const cp = (arr) => arr.map(c => ({ ...c }));
      return {
        stock: cp(stock),
        waste: cp(waste),
        foundations: foundations.map(cp),
        tableau: tableau.map(cp),
        score,
        moves,
      };
    }

    function pushUndo() {
      undoStack.push(cloneState());
      if (undoStack.length > 80) undoStack.shift();
    }

    function dealGame(sameSeed = false) {
      if (!sameSeed) {
        if (!won && moves > 4) {
          streak = 0;
          localStorage.setItem(STREAK_KEY, '0');
        }
        dealSeed = (dealSeed * 1664525 + 1013904223) >>> 0;
      }
      const rng = ctx.utils.createSeededRng(dealSeed);
      const deck = [];
      for (let s = 0; s < 4; s++) {
        for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
      }
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      tableau = [[], [], [], [], [], [], []];
      let k = 0;
      for (let c = 0; c < 7; c++) {
        for (let row = 0; row <= c; row++) {
          const card = deck[k++];
          card.up = row === c;
          tableau[c].push(card);
        }
      }
      stock = deck.slice(k).map(c => ({ ...c, up: false }));
      waste = [];
      foundations = [[], [], [], []];
      undoStack = [];
      score = 0;
      moves = 0;
      elapsed = 0;
      won = false;
      autoCollecting = false;
      selected = null;
      drag = null;
      hintAnim = null;
      cascadeCards = [];
      autoBtn.style.display = 'none';
      ctx.audio.sfx('click', 'paper');
      ctx.reportState('playing');
      updateHud();
    }

    function canPlaceOnFoundation(card, fIdx) {
      const pile = foundations[fIdx];
      if (!pile.length) return card.r === 1;
      const top = pile[pile.length - 1];
      return top.s === card.s && card.r === top.r + 1;
    }

    function canPlaceOnTableau(card, col) {
      const pile = tableau[col];
      if (!pile.length) return card.r === 13;
      const top = pile[pile.length - 1];
      return top.up && isRed(top.s) !== isRed(card.s) && card.r === top.r - 1;
    }

    function canAutoComplete() {
      if (won || autoCollecting) return false;
      if (stock.length > 0 || waste.length > 0) return false;
      return tableau.every(col => col.every(c => c.up));
    }

    function checkAfterMove() {
      // Flip exposed face-down tableau cards
      for (let c = 0; c < 7; c++) {
        const col = tableau[c];
        if (col.length && !col[col.length - 1].up) {
          col[col.length - 1].up = true;
          score += 5;
        }
      }
      autoBtn.style.display = canAutoComplete() ? 'inline-block' : 'none';
      const totalFound = foundations.reduce((a, p) => a + p.length, 0);
      if (totalFound === 52 && !won) {
        won = true;
        autoCollecting = false;
        autoBtn.style.display = 'none';
        streak += 1;
        localStorage.setItem(STREAK_KEY, String(streak));
        const timeBonus = Math.max(0, 600 - Math.floor(elapsed) * 2);
        const streakBonus = streak * 150;
        score += 500 + timeBonus + streakBonus;
        ctx.reportScore(score);
        ctx.reportState('won');
        ctx.audio.sfx('win');
      }
      updateHud();
    }

    function drawFromStock() {
      if (won || autoCollecting) return;
      selected = null;
      if (stock.length > 0) {
        pushUndo();
        const n = Math.min(drawCount, stock.length);
        for (let i = 0; i < n; i++) {
          const c = stock.pop();
          c.up = true;
          waste.push(c);
        }
        moves++;
        ctx.audio.sfx('click', 'paper');
      } else if (waste.length > 0) {
        pushUndo();
        while (waste.length) {
          const c = waste.pop();
          c.up = false;
          stock.push(c);
        }
        if (drawCount === 1) score = Math.max(0, score - 20);
        moves++;
        ctx.audio.sfx('click', 'paper');
      }
      checkAfterMove();
    }

    function executeMove(from, to) {
      let moving = [];
      if (from.zone === 'waste') {
        if (!waste.length) return false;
        moving = [waste[waste.length - 1]];
      } else if (from.zone === 'found') {
        const p = foundations[from.col];
        if (!p.length) return false;
        moving = [p[p.length - 1]];
      } else if (from.zone === 'tab') {
        const p = tableau[from.col];
        if (from.idx < 0 || from.idx >= p.length || !p[from.idx].up) return false;
        moving = p.slice(from.idx);
      }
      if (!moving.length) return false;

      if (to.zone === 'found') {
        if (moving.length !== 1 || !canPlaceOnFoundation(moving[0], to.col)) return false;
        pushUndo();
        if (from.zone === 'waste') { waste.pop(); score += 10; }
        else if (from.zone === 'tab') { tableau[from.col].pop(); score += 15; }
        else if (from.zone === 'found') foundations[from.col].pop();
        foundations[to.col].push(moving[0]);
        moves++;
        ctx.audio.sfx('score');
        checkAfterMove();
        return true;
      }

      if (to.zone === 'tab') {
        if (from.zone === 'tab' && from.col === to.col) return false;
        if (!canPlaceOnTableau(moving[0], to.col)) return false;
        pushUndo();
        if (from.zone === 'waste') { waste.pop(); score += 5; }
        else if (from.zone === 'found') { foundations[from.col].pop(); score = Math.max(0, score - 15); }
        else if (from.zone === 'tab') { tableau[from.col].splice(from.idx); }
        tableau[to.col].push(...moving);
        moves++;
        ctx.audio.sfx('click', 'paper');
        checkAfterMove();
        return true;
      }
      return false;
    }

    function trySmartMove(from) {
      // First try foundation (if single card)
      let isSingle = false;
      let card = null;
      if (from.zone === 'waste' && waste.length) { isSingle = true; card = waste[waste.length - 1]; }
      else if (from.zone === 'tab') {
        const col = tableau[from.col];
        if (from.idx === col.length - 1) { isSingle = true; card = col[from.idx]; }
        else card = col[from.idx];
      }
      if (!card) return false;
      if (isSingle) {
        for (let f = 0; f < 4; f++) {
          if (canPlaceOnFoundation(card, f)) return executeMove(from, { zone: 'found', col: f });
        }
      }
      // Next try tableau
      for (let c = 0; c < 7; c++) {
        if (from.zone === 'tab' && from.col === c) continue;
        if (canPlaceOnTableau(card, c)) return executeMove(from, { zone: 'tab', col: c });
      }
      return false;
    }

    function startAutoCollect() {
      if (!canAutoComplete()) return;
      autoCollecting = true;
      autoTimer = 0;
      autoBtn.style.display = 'none';
    }

    function undo() {
      if (won || autoCollecting || !undoStack.length) return;
      const snap = undoStack.pop();
      stock = snap.stock;
      waste = snap.waste;
      foundations = snap.foundations;
      tableau = snap.tableau;
      score = snap.score;
      moves = snap.moves;
      selected = null;
      ctx.audio.sfx('click', 'paper');
      autoBtn.style.display = canAutoComplete() ? 'inline-block' : 'none';
      updateHud();
    }

    function showHint() {
      if (won || autoCollecting) return;
      // 1. Any card -> foundation
      if (waste.length) {
        const wc = waste[waste.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceOnFoundation(wc, f)) { hintAnim = { from: { zone: 'waste' }, to: { zone: 'found', col: f }, t: 1.8 }; ctx.audio.sfx('bell'); return; }
        }
      }
      for (let c = 0; c < 7; c++) {
        const col = tableau[c];
        if (!col.length) continue;
        const top = col[col.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceOnFoundation(top, f)) { hintAnim = { from: { zone: 'tab', col: c, idx: col.length - 1 }, to: { zone: 'found', col: f }, t: 1.8 }; ctx.audio.sfx('bell'); return; }
        }
      }
      // 2. Constructive tableau stack move (reveals a face-down card or clears non-king column)
      for (let c = 0; c < 7; c++) {
        const col = tableau[c];
        const firstUp = col.findIndex(x => x.up);
        if (firstUp < 0) continue;
        const card = col[firstUp];
        for (let tc = 0; tc < 7; tc++) {
          if (tc === c) continue;
          if (card.r === 13 && firstUp === 0 && !tableau[tc].length) continue;
          if (canPlaceOnTableau(card, tc)) {
            hintAnim = { from: { zone: 'tab', col: c, idx: firstUp }, to: { zone: 'tab', col: tc }, t: 1.8 };
            ctx.audio.sfx('bell');
            return;
          }
        }
      }
      // 3. Waste -> tableau
      if (waste.length) {
        const wc = waste[waste.length - 1];
        for (let tc = 0; tc < 7; tc++) {
          if (canPlaceOnTableau(wc, tc)) { hintAnim = { from: { zone: 'waste' }, to: { zone: 'tab', col: tc }, t: 1.8 }; ctx.audio.sfx('bell'); return; }
        }
      }
      // 4. Draw from stock
      if (stock.length || waste.length) {
        hintAnim = { from: { zone: 'stock' }, to: { zone: 'stock' }, t: 1.5 };
        ctx.audio.sfx('bell');
      } else {
        ctx.audio.sfx('error');
      }
    }

    function updateHud() {
      const m = Math.floor(elapsed / 60);
      const s = Math.floor(elapsed % 60).toString().padStart(2, '0');
      const modeTxt = drawCount === 1 ? '单翻' : '三翻';
      ctx.setHudInfo(`${modeTxt} | 得分 ${score} | 步数 ${moves} | 时间 ${m}:${s} | 连胜 ${streak}`);
    }

    // Layout geometry
    function getLayout() {
      const topY = 54;
      const sidePad = Math.max(12, Math.floor(w * 0.035));
      const gap = Math.max(8, Math.min(18, Math.floor((w - sidePad * 2) * 0.02)));
      const cw = Math.min(92, Math.floor((w - sidePad * 2 - gap * 6) / 7));
      const ch = Math.floor(cw * 1.42);
      const totalW = cw * 7 + gap * 6;
      const x0 = Math.floor((w - totalW) / 2);
      const colX = (c) => x0 + c * (cw + gap);
      const tabY = topY + ch + Math.max(14, Math.min(26, Math.floor(h * 0.035)));
      return { x0, topY, tabY, cw, ch, gap, colX };
    }

    function tabCardY(colIdx, cardIdx, lay) {
      const col = tableau[colIdx];
      const avail = Math.max(100, h - lay.tabY - lay.ch - 14);
      const downCount = col.filter(c => !c.up).length;
      const upCount = Math.max(0, col.length - downCount - 1);
      const downStep = Math.min(14, Math.max(7, Math.floor(lay.ch * 0.14)));
      const upStep = upCount > 0 ? Math.min(Math.floor(lay.ch * 0.28), Math.max(14, Math.floor((avail - downCount * downStep) / upCount))) : 24;
      let y = lay.tabY;
      for (let i = 0; i < cardIdx; i++) y += col[i].up ? upStep : downStep;
      return y;
    }

    function wasteCardPos(visIdx, totalVis, lay) {
      const spread = drawCount === 3 ? Math.min(22, Math.floor(lay.cw * 0.28)) : 0;
      return { x: lay.colX(1) + visIdx * spread, y: lay.topY };
    }

    // Hit testing
    function ptInRect(px, py, x, y, rw, rh) {
      return px >= x && px <= x + rw && py >= y && py <= y + rh;
    }

    function hitTest(px, py) {
      const lay = getLayout();
      // Stock
      if (ptInRect(px, py, lay.colX(0), lay.topY, lay.cw, lay.ch)) return { zone: 'stock' };
      // Waste top card
      if (waste.length) {
        const show = drawCount === 3 ? Math.min(3, waste.length) : 1;
        const wp = wasteCardPos(show - 1, show, lay);
        if (ptInRect(px, py, wp.x, wp.y, lay.cw, lay.ch)) return { zone: 'waste', x: wp.x, y: wp.y };
      }
      // Foundations
      for (let f = 0; f < 4; f++) {
        const fx = lay.colX(3 + f);
        if (ptInRect(px, py, fx, lay.topY, lay.cw, lay.ch)) return { zone: 'found', col: f, x: fx, y: lay.topY };
      }
      // Tableau (check top-most card downward)
      for (let c = 0; c < 7; c++) {
        const col = tableau[c];
        const cx = lay.colX(c);
        for (let i = col.length - 1; i >= 0; i--) {
          const cy = tabCardY(c, i, lay);
          const hitH = i === col.length - 1 ? lay.ch : (tabCardY(c, i + 1, lay) - cy);
          if (ptInRect(px, py, cx, cy, lay.cw, Math.max(16, hitH))) {
            return { zone: 'tab', col: c, idx: i, x: cx, y: cy };
          }
        }
        if (ptInRect(px, py, cx, lay.tabY, lay.cw, lay.ch)) return { zone: 'tab', col: c, idx: -1, x: cx, y: lay.tabY };
      }
      return null;
    }

    function getCanvasPt(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    const onDown = (e) => {
      if (e.button !== 0 || won || autoCollecting) return;
      const pt = getCanvasPt(e);
      const hit = hitTest(pt.x, pt.y);
      if (!hit) { selected = null; return; }
      if (hit.zone === 'stock') { drawFromStock(); return; }

      // Prepare potential drag
      if (hit.zone === 'waste' && waste.length) {
        drag = { zone: 'waste', col: 0, idx: waste.length - 1, cards: [waste[waste.length - 1]], ox: pt.x - hit.x, oy: pt.y - hit.y, x: hit.x, y: hit.y, sx: pt.x, sy: pt.y, moved: false };
      } else if (hit.zone === 'found' && foundations[hit.col].length) {
        const fPile = foundations[hit.col];
        drag = { zone: 'found', col: hit.col, idx: fPile.length - 1, cards: [fPile[fPile.length - 1]], ox: pt.x - hit.x, oy: pt.y - hit.y, x: hit.x, y: hit.y, sx: pt.x, sy: pt.y, moved: false };
      } else if (hit.zone === 'tab' && hit.idx >= 0 && tableau[hit.col][hit.idx].up) {
        drag = { zone: 'tab', col: hit.col, idx: hit.idx, cards: tableau[hit.col].slice(hit.idx), ox: pt.x - hit.x, oy: pt.y - hit.y, x: hit.x, y: hit.y, sx: pt.x, sy: pt.y, moved: false };
      } else if (selected) {
        // Clicking an empty foundation or empty tableau column to place selected
        if (!executeMove(selected, hit)) ctx.audio.sfx('error');
        selected = null;
      }
    };

    const onMove = (e) => {
      const pt = getCanvasPt(e);
      if (drag) {
        if (Math.hypot(pt.x - drag.sx, pt.y - drag.sy) > 6) drag.moved = true;
        drag.x = pt.x - drag.ox;
        drag.y = pt.y - drag.oy;
        canvas.style.cursor = 'grabbing';
      } else {
        const hit = hitTest(pt.x, pt.y);
        canvas.style.cursor = hit ? 'pointer' : 'default';
      }
    };

    const onUp = (e) => {
      if (!drag) return;
      const d = drag;
      drag = null;
      canvas.style.cursor = 'default';
      const pt = getCanvasPt(e);
      const lay = getLayout();

      if (d.moved) {
        // Drop onto overlapping foundation or tableau
        const cx = d.x + lay.cw * 0.5;
        const cy = d.y + lay.ch * 0.4;
        let dropped = false;
        for (let f = 0; f < 4 && !dropped; f++) {
          if (ptInRect(cx, cy, lay.colX(3 + f) - 10, lay.topY - 10, lay.cw + 20, lay.ch + 20)) {
            dropped = executeMove(d, { zone: 'found', col: f });
          }
        }
        if (!dropped) {
          for (let c = 0; c < 7 && !dropped; c++) {
            const colX = lay.colX(c);
            const colLen = tableau[c].length;
            const botY = colLen ? tabCardY(c, colLen - 1, lay) + lay.ch : lay.tabY + lay.ch;
            if (cx >= colX - 10 && cx <= colX + lay.cw + 10 && cy >= lay.tabY - 14 && cy <= botY + 30) {
              dropped = executeMove(d, { zone: 'tab', col: c });
            }
          }
        }
        selected = null;
        return;
      }

      // Click / Double-click handling
      const key = `${d.zone}:${d.col}:${d.idx}`;
      const now = performance.now();
      const isDbl = now - lastClick.time < 340 && lastClick.key === key;
      lastClick = { time: now, key };

      if (isDbl) {
        selected = null;
        if (!trySmartMove(d)) ctx.audio.sfx('click', 'paper');
        return;
      }

      if (selected) {
        const same = selected.zone === d.zone && selected.col === d.col && selected.idx === d.idx;
        if (same) { selected = null; return; }
        if (executeMove(selected, { zone: d.zone, col: d.col })) {
          selected = null;
          return;
        }
      }
      selected = { zone: d.zone, col: d.col, idx: d.idx };
      ctx.audio.sfx('click', 'paper');
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    });

    ctx.onKey((e) => {
      if (e.key === ' ') { e.preventDefault(); drawFromStock(); }
      else if (e.key === 'z' || e.key === 'Z') undo();
      else if (e.key === 'h' || e.key === 'H') showHint();
      else if (e.key === 'a' || e.key === 'A') startAutoCollect();
    });

    ctx.onResize(() => { ({ w, h } = hi.resize()); });

    // Card rendering (vintage illustrated woodblock/engraving style)
    function roundRect(x, y, rw, rh, rad) {
      g.beginPath();
      g.moveTo(x + rad, y);
      g.arcTo(x + rw, y, x + rw, y + rh, rad);
      g.arcTo(x + rw, y + rh, x, y + rh, rad);
      g.arcTo(x, y + rh, x, y, rad);
      g.arcTo(x, y, x + rw, y, rad);
      g.closePath();
    }

    function drawCardBack(x, y, cw, ch) {
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.34)';
      g.shadowBlur = 5;
      g.shadowOffsetY = 2;
      roundRect(x, y, cw, ch, 7);
      g.fillStyle = '#f7f1e3';
      g.fill();
      g.restore();

      roundRect(x, y, cw, ch, 7);
      g.strokeStyle = 'rgba(44,62,80,0.55)';
      g.lineWidth = 1;
      g.stroke();

      // Slate-navy illustrated inset with crimson/gold diamond motif
      const p = 5;
      roundRect(x + p, y + p, cw - p * 2, ch - p * 2, 4);
      g.fillStyle = '#2c3e50';
      g.fill();
      g.strokeStyle = '#d4af37';
      g.lineWidth = 1;
      g.stroke();

      // Geometric diamond lattice & central compass star
      const cx = x + cw / 2, cy = y + ch / 2;
      g.strokeStyle = 'rgba(247,241,227,0.22)';
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(cx, y + p + 4); g.lineTo(x + cw - p - 4, cy);
      g.lineTo(cx, y + ch - p - 4); g.lineTo(x + p + 4, cy);
      g.closePath();
      g.stroke();

      g.fillStyle = '#e74c3c';
      g.beginPath();
      g.arc(cx, cy, Math.max(4, cw * 0.1), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f7f1e3';
      g.beginPath();
      g.arc(cx, cy, Math.max(2, cw * 0.045), 0, Math.PI * 2);
      g.fill();
    }

    function drawCardFace(x, y, cw, ch, card, isSel = false, isHint = false) {
      g.save();
      g.shadowColor = isSel ? 'rgba(212,175,55,0.65)' : 'rgba(0,0,0,0.34)';
      g.shadowBlur = isSel ? 12 : 6;
      g.shadowOffsetY = isSel ? 4 : 2;
      roundRect(x, y, cw, ch, 7);
      g.fillStyle = '#f7f1e3';
      g.fill();
      g.restore();

      roundRect(x, y, cw, ch, 7);
      g.strokeStyle = isSel ? '#d4af37' : (isHint ? '#e74c3c' : '#cfc5b0');
      g.lineWidth = isSel || isHint ? 2.4 : 1.1;
      g.stroke();

      // Inner vintage print hairline
      roundRect(x + 4, y + 4, cw - 8, ch - 8, 4);
      g.strokeStyle = 'rgba(44,62,80,0.12)';
      g.lineWidth = 0.8;
      g.stroke();

      const col = isRed(card.s) ? '#e74c3c' : '#2c3e50';
      const rankStr = RANKS[card.r];
      const suitStr = SUITS[card.s];
      const topFont = Math.max(12, Math.floor(cw * 0.21));

      // Top-left index
      g.fillStyle = col;
      g.font = `bold ${topFont}px Georgia, serif`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(rankStr, x + 7, y + 6);
      g.font = `${Math.max(11, Math.floor(cw * 0.19))}px Georgia, serif`;
      g.fillText(suitStr, x + 7, y + 6 + topFont);

      // Top-right mini suit (handy when stacked!)
      g.textAlign = 'right';
      g.fillText(suitStr, x + cw - 7, y + 6);

      // Centerpiece illustration
      const cx = x + cw / 2, cy = y + ch * 0.54;
      if (card.r >= 11) {
        // Illustrated Court Card frame (J, Q, K)
        const fw = cw * 0.58, fh = ch * 0.48;
        g.fillStyle = isRed(card.s) ? 'rgba(231,76,60,0.09)' : 'rgba(44,62,80,0.09)';
        g.fillRect(cx - fw / 2, cy - fh / 2, fw, fh);
        g.strokeStyle = '#c89b3c';
        g.lineWidth = 1.2;
        g.strokeRect(cx - fw / 2, cy - fh / 2, fw, fh);
        // Heraldic crown / emblem
        g.fillStyle = col;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const emblem = card.r === 13 ? '♛' : (card.r === 12 ? '❀' : '♞');
        g.font = `${Math.floor(cw * 0.34)}px Georgia, serif`;
        g.fillText(emblem, cx, cy - fh * 0.1);
        g.font = `bold ${Math.floor(cw * 0.24)}px Georgia, serif`;
        g.fillText(suitStr, cx, cy + fh * 0.22);
      } else if (card.r === 1) {
        // Ornate Ace medallion
        g.strokeStyle = 'rgba(200,155,60,0.55)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(cx, cy, cw * 0.26, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = col;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `${Math.floor(cw * 0.46)}px Georgia, serif`;
        g.fillText(suitStr, cx, cy + 2);
      } else {
        // Clean vintage center emblem + antique numeral watermark
        g.fillStyle = col;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `${Math.floor(cw * 0.4)}px Georgia, serif`;
        g.fillText(suitStr, cx, cy);
      }
    }

    function drawSlot(x, y, cw, ch, label, highlight = false) {
      roundRect(x, y, cw, ch, 7);
      g.fillStyle = highlight ? 'rgba(212,175,55,0.16)' : 'rgba(247,241,227,0.06)';
      g.fill();
      g.strokeStyle = highlight ? '#d4af37' : 'rgba(247,241,227,0.24)';
      g.lineWidth = highlight ? 2 : 1.3;
      g.stroke();
      if (label) {
        g.fillStyle = 'rgba(247,241,227,0.28)';
        g.font = `${Math.floor(cw * 0.34)}px Georgia, serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(label, x + cw / 2, y + ch / 2);
      }
    }

    function drawTabletop() {
      const grad = g.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      grad.addColorStop(0, '#34495e');
      grad.addColorStop(0.65, '#2c3e50');
      grad.addColorStop(1, '#1c2833');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      // Subtle gilded parlor frame
      g.strokeStyle = 'rgba(247,241,227,0.14)';
      g.lineWidth = 1.2;
      g.strokeRect(10, 10, w - 20, h - 20);
    }

    function isDraggedCard(zone, col, idx) {
      if (!drag || !drag.moved) return false;
      if (drag.zone !== zone) return false;
      if (zone === 'waste') return idx === waste.length - 1;
      if (zone === 'found') return drag.col === col && idx === foundations[col].length - 1;
      return drag.col === col && idx >= drag.idx;
    }

    function isHinted(zone, col, idx) {
      if (!hintAnim) return false;
      const f = hintAnim.from, t = hintAnim.to;
      const match = (o) => o && o.zone === zone && (o.col === undefined || o.col === col) && (o.idx === undefined || o.idx === idx);
      return match(f) || match(t);
    }

    dealGame(true);

    let hudTick = 0;
    ctx.raf((dt, t) => {
      if (!won) {
        elapsed += dt;
        hudTick += dt;
        if (hudTick > 1) { hudTick = 0; updateHud(); }
      }
      if (hintAnim) {
        hintAnim.t -= dt;
        if (hintAnim.t <= 0) hintAnim = null;
      }

      // Smooth auto-collect
      if (autoCollecting && !won) {
        autoTimer -= dt;
        if (autoTimer <= 0) {
          autoTimer = 0.085;
          let movedAny = false;
          for (let c = 0; c < 7 && !movedAny; c++) {
            const col = tableau[c];
            if (!col.length) continue;
            const top = col[col.length - 1];
            for (let f = 0; f < 4; f++) {
              if (canPlaceOnFoundation(top, f)) {
                movedAny = executeMove({ zone: 'tab', col: c, idx: col.length - 1 }, { zone: 'found', col: f });
                break;
              }
            }
          }
          if (!movedAny) autoCollecting = false;
        }
      }

      // Render
      drawTabletop();
      const lay = getLayout();

      // Stock
      drawSlot(lay.colX(0), lay.topY, lay.cw, lay.ch, '↻', isHinted('stock'));
      if (stock.length) {
        const layers = Math.min(3, Math.ceil(stock.length / 8));
        for (let i = 0; i < layers; i++) drawCardBack(lay.colX(0) - i * 1.5, lay.topY - i * 1.5, lay.cw, lay.ch);
        g.fillStyle = 'rgba(247,241,227,0.85)';
        g.font = 'bold 11px Georgia, serif';
        g.textAlign = 'center';
        g.fillText(String(stock.length), lay.colX(0) + lay.cw / 2, lay.topY + lay.ch + 12);
      }

      // Waste
      drawSlot(lay.colX(1), lay.topY, lay.cw, lay.ch, '');
      if (waste.length) {
        const show = drawCount === 3 ? Math.min(3, waste.length) : 1;
        const start = waste.length - show;
        for (let i = 0; i < show; i++) {
          const idx = start + i;
          if (isDraggedCard('waste', 0, idx)) continue;
          const pos = wasteCardPos(i, show, lay);
          const sel = selected?.zone === 'waste' && idx === waste.length - 1;
          drawCardFace(pos.x, pos.y, lay.cw, lay.ch, waste[idx], sel, isHinted('waste') && idx === waste.length - 1);
        }
      }

      // Foundations
      for (let f = 0; f < 4; f++) {
        const fx = lay.colX(3 + f);
        const pile = foundations[f];
        drawSlot(fx, lay.topY, lay.cw, lay.ch, SUITS[f], isHinted('found', f));
        if (pile.length) {
          const topIdx = pile.length - 1;
          const showIdx = isDraggedCard('found', f, topIdx) ? topIdx - 1 : topIdx;
          if (showIdx >= 0) {
            const sel = selected?.zone === 'found' && selected.col === f;
            drawCardFace(fx, lay.topY, lay.cw, lay.ch, pile[showIdx], sel, isHinted('found', f));
          }
        }
      }

      // Tableau
      for (let c = 0; c < 7; c++) {
        const col = tableau[c];
        const cx = lay.colX(c);
        drawSlot(cx, lay.tabY, lay.cw, lay.ch, 'K', !col.length && isHinted('tab', c));
        for (let i = 0; i < col.length; i++) {
          if (isDraggedCard('tab', c, i)) continue;
          const cy = tabCardY(c, i, lay);
          const card = col[i];
          if (!card.up) {
            drawCardBack(cx, cy, lay.cw, lay.ch);
          } else {
            const sel = selected?.zone === 'tab' && selected.col === c && i >= selected.idx;
            const hnt = isHinted('tab', c, i) || (i === col.length - 1 && hintAnim?.to?.zone === 'tab' && hintAnim.to.col === c);
            drawCardFace(cx, cy, lay.cw, lay.ch, card, sel, hnt);
          }
        }
      }

      // Dragged stack on top
      if (drag && drag.moved) {
        const step = Math.min(26, Math.floor(lay.ch * 0.24));
        for (let i = 0; i < drag.cards.length; i++) {
          drawCardFace(drag.x, drag.y + i * step, lay.cw, lay.ch, drag.cards[i], true, false);
        }
      }

      // Victory cascade waterfall
      if (won) {
        cascadeSpawnTimer -= dt;
        if (cascadeSpawnTimer <= 0 && cascadeCards.length < 36) {
          cascadeSpawnTimer = 0.14;
          const fIdx = Math.floor(Math.random() * 4);
          const r = 13 - (cascadeCards.length % 13);
          cascadeCards.push({
            card: { s: fIdx, r, up: true },
            x: lay.colX(3 + fIdx),
            y: lay.topY,
            vx: (Math.random() > 0.5 ? 1 : -1) * (110 + Math.random() * 140),
            vy: -140 - Math.random() * 110,
          });
        }
        for (const cc of cascadeCards) {
          cc.vy += 680 * dt;
          cc.x += cc.vx * dt;
          cc.y += cc.vy * dt;
          if (cc.y + lay.ch > h) { cc.y = h - lay.ch; cc.vy *= -0.78; }
          if (cc.x < 0 || cc.x + lay.cw > w) cc.vx *= -1;
          drawCardFace(cc.x, cc.y, lay.cw, lay.ch, cc.card);
        }
        // Victory banner
        g.save();
        g.fillStyle = 'rgba(28,40,51,0.88)';
        g.strokeStyle = '#d4af37';
        g.lineWidth = 2;
        const bw = 270, bh = 86;
        roundRect(w / 2 - bw / 2, h / 2 - bh / 2, bw, bh, 10);
        g.fill(); g.stroke();
        g.fillStyle = '#f7f1e3';
        g.font = 'bold 20px "Songti SC", Georgia, serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('✦ 接龙圆满收官 ✦', w / 2, h / 2 - 14);
        g.fillStyle = '#e7c66b';
        g.font = '13px "Songti SC", Georgia, serif';
        g.fillText(`得分 ${score}  ·  当前连胜 ${streak} 局`, w / 2, h / 2 + 16);
        g.restore();
      }
    });

    return {
      destroy() {},
      restart() {
        dealGame(false);
      },
    };
  },
};
