// g013: 包豪斯连线 (Bauhaus Flow Connect)
// Visual Style: 包豪斯几何海报 | Palette: ['#f4efe6', '#d62828', '#003049']

export default {
  id: 'g013',
  mount(container, ctx) {
    container.innerHTML = '';

    const PAL = {
      paper: '#f4efe6',
      paperDeep: '#e8e0d0',
      ink: '#171717',
      red: '#d62828',
      navy: '#003049',
      ochre: '#e9a800',
      gridLine: 'rgba(23, 23, 23, 0.22)',
    };

    // 8 iconic Bauhaus ribbon colors + geometric node symbols
    const COLORS = [
      { hex: '#d62828', tint: 'rgba(214,40,40,0.16)', sym: 'dot' },     // Crimson
      { hex: '#003049', tint: 'rgba(0,48,73,0.16)', sym: 'square' },    // Prussian Navy
      { hex: '#e9a800', tint: 'rgba(233,168,0,0.20)', sym: 'tri' },     // Bauhaus Ochre
      { hex: '#1b7f79', tint: 'rgba(27,127,121,0.16)', sym: 'diamond' },// Bauhaus Teal
      { hex: '#e05a2b', tint: 'rgba(224,90,43,0.17)', sym: 'ring' },    // Vermilion Orange
      { hex: '#6b2d5c', tint: 'rgba(107,45,92,0.16)', sym: 'cross' },   // Deep Plum
      { hex: '#2d6a4f', tint: 'rgba(45,106,79,0.17)', sym: 'bar' },     // Pine Green
      { hex: '#4f5d75', tint: 'rgba(79,93,117,0.18)', sym: 'x' },       // Steel Slate
    ];

    // 15 mathematically verified full-board non-crossing Bauhaus Flow levels (5x5 -> 8x8)
    const LEVELS = [
      { name: '构成 I', size: 5, paths: [[2,3,4,9,14,19,24,23,22],[21,20,15,10,5,0,1],[6,7,8,13,18,17],[16,11,12]] },
      { name: '构成 II', size: 5, paths: [[4,3,2,1,0,5,10,15,20,21],[22,23,24,19],[14,9,8],[7,6,11,16,17],[18,13,12]] },
      { name: '三原色', size: 5, paths: [[4,3,2,1,0,5,10,15],[20,21,16],[11,6,7,8,9,14],[13,12,17,22,23],[18,19,24]] },
      { name: '魏玛网格', size: 6, paths: [[34,35,29,23],[17,11,5,4,3,2,1,0,6,12,18,24,30,31],[25,19,13,7,8,9,10,16,22,28,27],[33,32,26,20],[14,15,21]] },
      { name: '德绍之弧', size: 6, paths: [[18,24,30,31,32,33,34,35],[29,23,17,11,5,4,3,2,1,0,6,12,13],[7,8,9,10,16,22,28,27,26],[25,19,20],[21,15,14]] },
      { name: '对角律动', size: 6, paths: [[18,12,6,0,1,2,3,4,5,11,17],[23,29,35,34],[33,32,31,30,24],[25,26,27,28,22,16,10,9,8,7],[13,19,20],[14,15,21]] },
      { name: '几何织带', size: 6, paths: [[2,3,4,5,11,17,23,29,35,34,33,32],[31,30,24,18,12,6],[0,1,7,13,19,25,26],[20,14,8,9],[10,16,15,21],[22,28,27]] },
      { name: '康定斯基', size: 7, paths: [[46,47,48,41,34,27,20,13,6,5,4,3,2],[1,0,7,14,21,28,35,42],[43,44,45,38,39,40,33,26,19,12,11,10,9],[8,15,22,29,36,37],[30,31,32,25,18,17],[24,23,16]] },
      { name: '格罗皮乌斯', size: 7, paths: [[26,27,34,41,48,47,46,45],[44,43,42,35,28,21,14,7,0,1],[2,3,4,5,6,13],[20,19,12,11,10,9,8,15,22,29,36,37,38,39,40],[33,32,31,30,23,16,17],[18,25,24]] },
      { name: '莫霍利光影', size: 7, paths: [[48,47,46,45,44,43,42,35,28,21,14,7,0,1,2],[3,4,5,6,13,20,27,34,41,40,39,38,37],[36,29,30,31,32,33,26],[25,24,23,22,15],[8,9,16],[17,10,11],[18,19,12]] },
      { name: '形式追随', size: 7, paths: [[20,13,6,5,4,3,2,1,0,7],[8,9,10,11,12,19],[18,17,16,15,14,21],[28,35,42,43,44,45,46,47,48,41,34,27],[26,25,24,23,22,29,36,37],[30,31,38,39],[40,33,32]] },
      { name: '黄金比例', size: 8, paths: [[32,24,16,8,0,1,2,3,4,5,6],[7,15,23,31,39,47,55,63,62,61,60,59,58,57,56,48,40,41],[49,50,51,52,53,54,46,38,30,22,14,13],[21,29,37,45,44,43,42,34,33,25,17,9],[10,11,12,20,28],[36,35,27],[19,18,26]] },
      { name: '功能主义', size: 8, paths: [[56,48,40,32,24,16,8,0,1,2,3,4,5],[6,7,15,23,31,39,47,55,63,62,61,60,59],[58,57,49,41,33,25,17,9,10,11,12,13],[14,22,21,20,19,18],[26,27,28,29,30,38,46,54,53,52,51,50,42],[34,35,43,44],[36,37,45]] },
      { name: '色彩交响', size: 8, paths: [[39,47,55,63,62,61,60,59,58,57,56,48],[49,50,51,52,53,54,46,38,30,31],[23,22,21,29,37,45,44,43,42,41,40,32],[33,34,35,36,28,20,12,13,14],[15,7,6,5,4,3,2,1],[0,8,9,10,11,19,27],[26,18,17],[25,24,16]] },
      { name: '终极海报', size: 8, paths: [[7,15,23,31,39,47,55,63,62,61,60,59,58,57,56,48,40],[32,24,16,8,0,1,2,3,4,5],[6,14,13,12,11,10,9],[17,25,33,41,49,50,51,52,53,54,46,38,30,22,21,20,19],[18,26,27],[28,29,37,45],[44,36,35],[43,42,34]] },
    ];

    // Build Bauhaus Poster DOM shell + HiDPI Canvas board
    const root = document.createElement('div');
    root.style.cssText = `
      display:flex; width:100%; height:100%; background:${PAL.paper};
      color:${PAL.ink}; font-family:"Helvetica Neue","PingFang SC",sans-serif;
      box-sizing:border-box; user-select:none; overflow:hidden;
    `;

    // Left Bauhaus typographic sidebar
    const sidebar = document.createElement('div');
    sidebar.style.cssText = `
      width:236px; min-width:210px; border-right:3px solid ${PAL.ink};
      display:flex; flex-direction:column; justify-content:space-between;
      padding:14px 14px 12px; box-sizing:border-box; background:${PAL.paper};
      z-index:2;
    `;

    sidebar.innerHTML = `
      <div>
        <div style="display:flex;align-items:center;gap:8px;border-bottom:3px solid ${PAL.ink};padding-bottom:10px;margin-bottom:10px;">
          <div style="display:flex;gap:4px;align-items:center;">
            <span style="width:14px;height:14px;border-radius:50%;background:${PAL.red};display:inline-block;"></span>
            <span style="width:13px;height:13px;background:${PAL.navy};display:inline-block;"></span>
            <span style="width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:14px solid ${PAL.ochre};display:inline-block;"></span>
          </div>
          <div>
            <div style="font-size:15px;font-weight:900;letter-spacing:1.5px;line-height:1.1;">BAUHAUS</div>
            <div style="font-size:10px;font-weight:700;letter-spacing:1px;opacity:0.7;">包豪斯连线 · 15关</div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;">
          <div id="bhLvlTitle" style="font-size:16px;font-weight:900;"></div>
          <div id="bhLvlGrid" style="font-size:11px;font-weight:800;padding:2px 6px;background:${PAL.navy};color:${PAL.paper};"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;">
          <div style="border:2px solid ${PAL.ink};padding:5px 7px;background:#fffaf0;">
            <div style="font-size:10px;font-weight:700;opacity:0.65;">画布覆盖</div>
            <div id="bhCov" style="font-size:15px;font-weight:900;color:${PAL.red};">0%</div>
          </div>
          <div style="border:2px solid ${PAL.ink};padding:5px 7px;background:#fffaf0;">
            <div style="font-size:10px;font-weight:700;opacity:0.65;">连线进度</div>
            <div id="bhPairs" style="font-size:15px;font-weight:900;color:${PAL.navy};">0/0</div>
          </div>
        </div>
        <div style="font-size:10px;font-weight:800;letter-spacing:1px;margin-bottom:5px;opacity:0.7;">关卡索引 (01–15)</div>
        <div id="bhLvlBtns" style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-bottom:10px;"></div>
      </div>
      <div>
        <div id="bhNotice" style="min-height:28px;font-size:11px;font-weight:700;color:${PAL.red};margin-bottom:6px;line-height:1.3;"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;margin-bottom:8px;">
          <button id="bhUndo" style="border:2px solid ${PAL.ink};background:${PAL.paper};color:${PAL.ink};font-weight:800;font-size:12px;padding:6px 0;cursor:pointer;">撤销</button>
          <button id="bhHint" style="border:2px solid ${PAL.ink};background:${PAL.ochre};color:${PAL.ink};font-weight:800;font-size:12px;padding:6px 0;cursor:pointer;">提示</button>
          <button id="bhReset" style="border:2px solid ${PAL.ink};background:${PAL.navy};color:${PAL.paper};font-weight:800;font-size:12px;padding:6px 0;cursor:pointer;">清空</button>
        </div>
        <div style="font-size:10px;opacity:0.65;line-height:1.35;">拖拽同色圆点铺满全部方格 · 右键清除单条色带</div>
      </div>
    `;

    // Right Canvas stage
    const stageWrap = document.createElement('div');
    stageWrap.style.cssText = 'flex:1;position:relative;height:100%;min-width:220px;overflow:hidden;';

    root.appendChild(sidebar);
    root.appendChild(stageWrap);
    container.appendChild(root);

    const elTitle = sidebar.querySelector('#bhLvlTitle');
    const elGrid = sidebar.querySelector('#bhLvlGrid');
    const elCov = sidebar.querySelector('#bhCov');
    const elPairs = sidebar.querySelector('#bhPairs');
    const elNotice = sidebar.querySelector('#bhNotice');
    const elLvlBtns = sidebar.querySelector('#bhLvlBtns');
    const btnUndo = sidebar.querySelector('#bhUndo');
    const btnHint = sidebar.querySelector('#bhHint');
    const btnReset = sidebar.querySelector('#bhReset');

    const view = ctx.utils.createHiDPICanvas(stageWrap);
    const { canvas, ctx: g } = view;
    let W = view.w;
    let H = view.h;

    // Puzzle runtime state
    let levelIdx = 0;
    let solvedSet = new Set();
    let totalScore = 0;
    let paths = [];      // array of colorId -> cellIndex[]
    let endpoints = [];  // array of colorId -> [startIdx, endIdx]
    let endpointMap = new Map(); // cellIdx -> colorId
    let undoStack = [];
    let moves = 0;
    let hintsUsed = 0;
    let levelWon = false;

    let dragColor = -1;
    let lastHoverCell = -1;
    let particles = [];
    let pulseTime = 0;
    let boardGeo = { x: 0, y: 0, sizePx: 300, cell: 50, n: 5 };

    function computeBoardGeo() {
      const n = LEVELS[levelIdx].size;
      const pad = Math.max(24, Math.min(W, H) * 0.08);
      const sizePx = Math.max(180, Math.min(W - pad * 2, H - pad * 2, 540));
      const cell = sizePx / n;
      boardGeo = {
        x: Math.round((W - sizePx) / 2),
        y: Math.round((H - sizePx) / 2),
        sizePx,
        cell,
        n,
      };
    }

    function clonePaths() {
      return paths.map((p) => p.slice());
    }

    function pushUndo() {
      undoStack.push(clonePaths());
      if (undoStack.length > 40) undoStack.shift();
    }

    function renderLevelButtons() {
      elLvlBtns.innerHTML = '';
      LEVELS.forEach((_, i) => {
        const b = document.createElement('button');
        const isCur = i === levelIdx;
        const isSolved = solvedSet.has(i);
        b.textContent = String(i + 1).padStart(2, '0');
        b.style.cssText = `
          border:2px solid ${PAL.ink}; padding:4px 0; font-size:11px; font-weight:900;
          cursor:pointer;
          background:${isCur ? PAL.red : isSolved ? PAL.navy : '#fffaf0'};
          color:${isCur || isSolved ? PAL.paper : PAL.ink};
        `;
        b.addEventListener('click', () => {
          loadLevel(i);
          ctx.audio.sfx('click', 'paper');
        });
        elLvlBtns.appendChild(b);
      });
    }

    function loadLevel(idx) {
      levelIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
      const lv = LEVELS[levelIdx];
      paths = lv.paths.map(() => []);
      endpoints = lv.paths.map((sol) => [sol[0], sol[sol.length - 1]]);
      endpointMap = new Map();
      endpoints.forEach(([a, b], c) => {
        endpointMap.set(a, c);
        endpointMap.set(b, c);
      });
      undoStack = [];
      moves = 0;
      hintsUsed = 0;
      levelWon = false;
      dragColor = -1;
      elNotice.textContent = '';
      computeBoardGeo();
      renderLevelButtons();
      updateStats();
    }

    function getCellOwner(cellIdx) {
      for (let c = 0; c < paths.length; c++) {
        const pos = paths[c].indexOf(cellIdx);
        if (pos !== -1) return { color: c, pos };
      }
      return null;
    }

    function isColorConnected(c) {
      const p = paths[c];
      if (p.length < 2) return false;
      const [a, b] = endpoints[c];
      const first = p[0];
      const last = p[p.length - 1];
      return (first === a && last === b) || (first === b && last === a);
    }

    function updateStats() {
      const lv = LEVELS[levelIdx];
      const totalCells = lv.size * lv.size;
      const filled = new Set();
      endpoints.forEach(([a, b]) => { filled.add(a); filled.add(b); });
      paths.forEach((p) => p.forEach((idx) => filled.add(idx)));
      const pct = Math.round((filled.size / totalCells) * 100);
      let connected = 0;
      for (let c = 0; c < paths.length; c++) {
        if (isColorConnected(c)) connected++;
      }

      elTitle.textContent = `#${String(levelIdx + 1).padStart(2, '0')} ${lv.name}`;
      elGrid.textContent = `${lv.size}×${lv.size}`;
      elCov.textContent = `${pct}%`;
      elPairs.textContent = `${connected}/${paths.length}`;
      ctx.setHudInfo(`第 ${levelIdx + 1}/15 关 (${lv.size}×${lv.size}) · 已通 ${solvedSet.size}/15 · 覆盖 ${pct}%`);

      if (!levelWon && connected === paths.length) {
        if (filled.size === totalCells) {
          onLevelCleared();
        } else {
          const remain = totalCells - filled.size;
          elNotice.textContent = `全部圆点已连通，但仍有 ${remain} 格空白需铺满！`;
        }
      } else if (!levelWon) {
        elNotice.textContent = '';
      }
    }

    function onLevelCleared() {
      levelWon = true;
      dragColor = -1;
      const wasSolved = solvedSet.has(levelIdx);
      solvedSet.add(levelIdx);
      if (!wasSolved) {
        const lv = LEVELS[levelIdx];
        const base = lv.size * lv.size * 10;
        const bonus = Math.max(50, 200 - hintsUsed * 60 - Math.max(0, moves - lv.paths.length * 2) * 5);
        totalScore += base + bonus;
        ctx.reportScore(totalScore);
      }
      renderLevelButtons();
      ctx.audio.sfx('win', 'paper');

      // Bauhaus geometric confetti burst
      const cx = boardGeo.x + boardGeo.sizePx / 2;
      const cy = boardGeo.y + boardGeo.sizePx / 2;
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 90 + Math.random() * 240;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          size: 6 + Math.random() * 9,
          shape: i % 3,
          color: COLORS[i % 4].hex,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 9,
          life: 1.0 + Math.random() * 0.5,
        });
      }

      if (solvedSet.size === LEVELS.length) {
        ctx.reportState('won');
        elNotice.textContent = '★ 全部 15 道包豪斯海报完美通关！';
      } else {
        elNotice.textContent = '✓ 画布完美铺满！点击画布或按空格进入下一关';
      }
      ctx.setHudInfo(`第 ${levelIdx + 1} 关完成 · 已通 ${solvedSet.size}/15 关 · 总分 ${totalScore}`);
    }

    function manhattan(a, b) {
      const n = boardGeo.n;
      return Math.abs(Math.floor(a / n) - Math.floor(b / n)) + Math.abs((a % n) - (b % n));
    }

    function stepIntoCell(targetCell) {
      if (dragColor < 0 || levelWon) return;
      const p = paths[dragColor];
      if (!p.length) return;
      const head = p[p.length - 1];
      if (targetCell === head) return;

      // Interpolate fast orthogonal drags along a row or column
      const n = boardGeo.n;
      const hr = Math.floor(head / n), hc = head % n;
      const tr = Math.floor(targetCell / n), tc = targetCell % n;
      if (hr === tr && Math.abs(tc - hc) > 1) {
        const step = tc > hc ? 1 : -1;
        for (let c = hc + step; c !== tc + step; c += step) {
          stepIntoCell(hr * n + c);
        }
        return;
      }
      if (hc === tc && Math.abs(tr - hr) > 1) {
        const step = tr > hr ? 1 : -1;
        for (let r = hr + step; r !== tr + step; r += step) {
          stepIntoCell(r * n + hc);
        }
        return;
      }

      if (manhattan(head, targetCell) !== 1) return;

      // Retract if stepping back onto our own path
      const selfPos = p.indexOf(targetCell);
      if (selfPos !== -1) {
        p.length = selfPos + 1;
        ctx.audio.playTone(360, 0.035, 'triangle', 0.12, 280);
        updateStats();
        return;
      }

      // Stop if current head already reached the matching other endpoint
      if (isColorConnected(dragColor)) return;

      // Cannot enter another color's fixed endpoint
      if (endpointMap.has(targetCell) && endpointMap.get(targetCell) !== dragColor) return;

      // Cut another color's ribbon if intersecting its body
      const owner = getCellOwner(targetCell);
      if (owner && owner.color !== dragColor) {
        paths[owner.color].length = owner.pos;
        if (paths[owner.color].length < 2) paths[owner.color] = [];
      }

      p.push(targetCell);
      if (isColorConnected(dragColor)) {
        ctx.audio.sfx('score', 'paper');
      } else {
        ctx.audio.playTone(420 + p.length * 14, 0.03, 'sine', 0.1);
      }
      updateStats();
    }

    function cellFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const c = Math.floor((x - boardGeo.x) / boardGeo.cell);
      const r = Math.floor((y - boardGeo.y) / boardGeo.cell);
      if (r < 0 || r >= boardGeo.n || c < 0 || c >= boardGeo.n) return -1;
      return r * boardGeo.n + c;
    }

    const onPointerDown = (e) => {
      if (levelWon) {
        loadLevel(levelIdx + 1);
        ctx.audio.sfx('click', 'paper');
        return;
      }
      const cell = cellFromEvent(e);
      if (cell < 0) return;

      // Right-click clears that color's ribbon
      if (e.button === 2) {
        const own = getCellOwner(cell);
        const epCol = endpointMap.has(cell) ? endpointMap.get(cell) : -1;
        const targetCol = own ? own.color : epCol;
        if (targetCol >= 0 && paths[targetCol].length) {
          pushUndo();
          paths[targetCol] = [];
          ctx.audio.sfx('click', 'paper');
          updateStats();
        }
        return;
      }

      if (endpointMap.has(cell)) {
        const c = endpointMap.get(cell);
        pushUndo();
        moves++;
        paths[c] = [cell];
        dragColor = c;
        lastHoverCell = cell;
        ctx.audio.sfx('click', 'paper');
        updateStats();
      } else {
        const own = getCellOwner(cell);
        if (own) {
          pushUndo();
          moves++;
          paths[own.color].length = own.pos + 1;
          dragColor = own.color;
          lastHoverCell = cell;
          ctx.audio.sfx('click', 'paper');
          updateStats();
        }
      }
    };

    const onPointerMove = (e) => {
      const cell = cellFromEvent(e);
      if (dragColor >= 0 && cell >= 0 && cell !== lastHoverCell) {
        lastHoverCell = cell;
        stepIntoCell(cell);
      }
    };

    const onPointerUp = () => {
      if (dragColor >= 0) {
        if (paths[dragColor].length < 2) paths[dragColor] = [];
        dragColor = -1;
        lastHoverCell = -1;
        updateStats();
      }
    };

    const onContextMenu = (e) => e.preventDefault();

    btnUndo.addEventListener('click', () => {
      if (!undoStack.length || levelWon) return;
      paths = undoStack.pop();
      ctx.audio.sfx('click', 'paper');
      updateStats();
    });

    btnReset.addEventListener('click', () => {
      if (levelWon) {
        loadLevel(levelIdx);
      } else {
        pushUndo();
        paths = paths.map(() => []);
        updateStats();
      }
      ctx.audio.sfx('click', 'paper');
    });

    btnHint.addEventListener('click', () => {
      if (levelWon) return;
      const lv = LEVELS[levelIdx];
      // Find first color whose current path doesn't match the solution
      let pick = -1;
      for (let c = 0; c < lv.paths.length; c++) {
        const sol = lv.paths[c];
        const cur = paths[c];
        const exact = cur.length === sol.length && (
          cur.every((v, i) => v === sol[i]) || cur.every((v, i) => v === sol[sol.length - 1 - i])
        );
        if (!exact) { pick = c; break; }
      }
      if (pick < 0) return;
      pushUndo();
      hintsUsed++;
      const solSet = new Set(lv.paths[pick]);
      // Trim conflicting other ribbons
      for (let c = 0; c < paths.length; c++) {
        if (c === pick) continue;
        const conflict = paths[c].findIndex((cell) => solSet.has(cell));
        if (conflict !== -1) {
          paths[c].length = conflict;
          if (paths[c].length < 2) paths[c] = [];
        }
      }
      paths[pick] = lv.paths[pick].slice();
      ctx.audio.sfx('bell', 'paper');
      updateStats();
    });

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
    });

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (e.key === 'z' || e.key === 'Z') btnUndo.click();
      if (e.key === 'h' || e.key === 'H') btnHint.click();
      if (e.key === 'r' || e.key === 'R') btnReset.click();
      if (e.key === 'ArrowRight') loadLevel(levelIdx + 1);
      if (e.key === 'ArrowLeft') loadLevel(levelIdx - 1);
      if ((e.code === 'Space' || e.key === 'Enter') && levelWon) {
        loadLevel(levelIdx + 1);
        ctx.audio.sfx('click', 'paper');
      }
    }, 'keydown');

    ctx.onResize(() => {
      const compact = container.getBoundingClientRect().width < 580;
      root.style.flexDirection = compact ? 'column' : 'row';
      sidebar.style.width = compact ? '100%' : '236px';
      sidebar.style.borderRight = compact ? 'none' : `3px solid ${PAL.ink}`;
      sidebar.style.borderBottom = compact ? `3px solid ${PAL.ink}` : 'none';
      const s = view.resize();
      W = s.w;
      H = s.h;
      computeBoardGeo();
    });

    // --- Bauhaus Poster Canvas Renderer ---
    function cellCenter(idx) {
      const r = Math.floor(idx / boardGeo.n);
      const c = idx % boardGeo.n;
      return {
        x: boardGeo.x + (c + 0.5) * boardGeo.cell,
        y: boardGeo.y + (r + 0.5) * boardGeo.cell,
      };
    }

    function drawSymbol(cx, cy, r, sym) {
      g.save();
      g.translate(cx, cy);
      g.fillStyle = PAL.paper;
      g.strokeStyle = PAL.paper;
      g.lineWidth = Math.max(1.8, r * 0.16);
      const s = r * 0.42;
      if (sym === 'dot') {
        g.beginPath(); g.arc(0, 0, s * 0.72, 0, Math.PI * 2); g.fill();
      } else if (sym === 'square') {
        g.strokeRect(-s * 0.72, -s * 0.72, s * 1.44, s * 1.44);
      } else if (sym === 'tri') {
        g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.9, s * 0.72); g.lineTo(-s * 0.9, s * 0.72); g.closePath(); g.fill();
      } else if (sym === 'diamond') {
        g.beginPath(); g.moveTo(0, -s); g.lineTo(s, 0); g.lineTo(0, s); g.lineTo(-s, 0); g.closePath(); g.fill();
      } else if (sym === 'ring') {
        g.beginPath(); g.arc(0, 0, s * 0.78, 0, Math.PI * 2); g.stroke();
      } else if (sym === 'cross') {
        g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(0, -s); g.lineTo(0, s); g.stroke();
      } else if (sym === 'bar') {
        g.fillRect(-s, -s * 0.34, s * 2, s * 0.68);
      } else {
        g.beginPath(); g.moveTo(-s * 0.75, -s * 0.75); g.lineTo(s * 0.75, s * 0.75);
        g.moveTo(s * 0.75, -s * 0.75); g.lineTo(-s * 0.75, s * 0.75); g.stroke();
      }
      g.restore();
    }

    function render(dt) {
      pulseTime += dt;

      // Update confetti
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // Poster stock backdrop with subtle geometric background accents
      g.fillStyle = PAL.paper;
      g.fillRect(0, 0, W, H);

      g.save();
      // Decorative Bauhaus poster corner geometry
      g.fillStyle = 'rgba(233, 168, 0, 0.14)';
      g.beginPath();
      g.arc(W - 24, 28, Math.min(W, H) * 0.18, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(0, 48, 73, 0.08)';
      g.fillRect(0, H - 46, W * 0.38, 46);
      g.fillStyle = 'rgba(214, 40, 40, 0.12)';
      g.beginPath();
      g.moveTo(W, H);
      g.lineTo(W - 110, H);
      g.lineTo(W, H - 110);
      g.closePath();
      g.fill();
      g.restore();

      const { x: bx, y: by, sizePx, cell, n } = boardGeo;

      // Crisp Bauhaus offset drop shadow block
      g.fillStyle = PAL.ink;
      g.fillRect(bx + 8, by + 8, sizePx, sizePx);

      // Board canvas cream surface
      g.fillStyle = '#fcf8f0';
      g.fillRect(bx, by, sizePx, sizePx);

      // Tinted cell fill under every drawn ribbon
      for (let c = 0; c < paths.length; c++) {
        g.fillStyle = COLORS[c % COLORS.length].tint;
        for (const idx of paths[c]) {
          const r = Math.floor(idx / n);
          const col = idx % n;
          g.fillRect(bx + col * cell, by + r * cell, cell, cell);
        }
      }

      // Crisp architectural hairline grid
      g.strokeStyle = PAL.gridLine;
      g.lineWidth = 1.25;
      g.beginPath();
      for (let i = 1; i < n; i++) {
        g.moveTo(bx + i * cell, by);
        g.lineTo(bx + i * cell, by + sizePx);
        g.moveTo(bx, by + i * cell);
        g.lineTo(bx + sizePx, by + i * cell);
      }
      g.stroke();

      // Ribbons (bold Bauhaus flat color bands)
      const bandW = cell * 0.42;
      for (let c = 0; c < paths.length; c++) {
        const p = paths[c];
        if (p.length < 2) continue;
        const col = COLORS[c % COLORS.length];
        g.save();
        g.strokeStyle = col.hex;
        g.lineWidth = bandW;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        p.forEach((idx, i) => {
          const pt = cellCenter(idx);
          if (i === 0) g.moveTo(pt.x, pt.y);
          else g.lineTo(pt.x, pt.y);
        });
        g.stroke();

        // Subtle inner constructivist centerline on completed ribbons
        if (isColorConnected(c)) {
          g.strokeStyle = 'rgba(244, 239, 230, 0.35)';
          g.lineWidth = Math.max(2, bandW * 0.14);
          g.stroke();
        }
        g.restore();
      }

      // Endpoint nodes (crisp circles with dark Bauhaus stroke + geometric icon)
      const nodeR = cell * 0.34;
      for (let c = 0; c < endpoints.length; c++) {
        const col = COLORS[c % COLORS.length];
        const active = dragColor === c;
        const done = isColorConnected(c);
        for (const idx of endpoints[c]) {
          const pt = cellCenter(idx);
          g.save();
          if (active) {
            g.strokeStyle = col.hex;
            g.lineWidth = 2.5;
            g.beginPath();
            g.arc(pt.x, pt.y, nodeR + 4 + Math.sin(pulseTime * 9) * 1.8, 0, Math.PI * 2);
            g.stroke();
          }
          g.fillStyle = col.hex;
          g.beginPath();
          g.arc(pt.x, pt.y, nodeR, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = done ? PAL.ink : 'rgba(23,23,23,0.7)';
          g.lineWidth = done ? 2.6 : 1.8;
          g.stroke();
          drawSymbol(pt.x, pt.y, nodeR, col.sym);
          g.restore();
        }
      }

      // Bold Bauhaus outer frame
      g.strokeStyle = PAL.ink;
      g.lineWidth = 3.2;
      g.strokeRect(bx, by, sizePx, sizePx);

      // Confetti particles
      for (const p of particles) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.globalAlpha = Math.max(0, Math.min(1, p.life));
        g.fillStyle = p.color;
        if (p.shape === 0) {
          g.beginPath(); g.arc(0, 0, p.size * 0.55, 0, Math.PI * 2); g.fill();
        } else if (p.shape === 1) {
          g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        } else {
          g.beginPath(); g.moveTo(0, -p.size * 0.6); g.lineTo(p.size * 0.6, p.size * 0.5); g.lineTo(-p.size * 0.6, p.size * 0.5); g.closePath(); g.fill();
        }
        g.restore();
      }

      // Level Cleared Bauhaus Poster Banner overlay
      if (levelWon) {
        g.save();
        const bw = Math.min(sizePx - 24, 300);
        const bh = 128;
        const ox = bx + (sizePx - bw) / 2;
        const oy = by + (sizePx - bh) / 2;

        g.fillStyle = PAL.ink;
        g.fillRect(ox + 6, oy + 6, bw, bh);
        g.fillStyle = PAL.paper;
        g.fillRect(ox, oy, bw, bh);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 3;
        g.strokeRect(ox, oy, bw, bh);

        // Top red accent stripe
        g.fillStyle = PAL.red;
        g.fillRect(ox, oy, bw, 12);

        g.fillStyle = PAL.ink;
        g.font = '900 20px "Helvetica Neue", "PingFang SC", sans-serif';
        g.textAlign = 'center';
        const isLast = levelIdx === LEVELS.length - 1;
        g.fillText(isLast ? '全 15 关完美达成!' : `第 ${levelIdx + 1} 关 完美铺满`, ox + bw / 2, oy + 46);

        g.fillStyle = PAL.navy;
        g.font = '700 13px "PingFang SC", sans-serif';
        g.fillText(`已通关 ${solvedSet.size}/15 · 累计得分 ${totalScore}`, ox + bw / 2, oy + 72);

        g.fillStyle = PAL.navy;
        g.fillRect(ox + bw / 2 - 74, oy + 86, 148, 30);
        g.fillStyle = PAL.paper;
        g.font = '800 13px "PingFang SC", sans-serif';
        g.fillText(isLast ? '重游第 1 关 (空格)' : '下一关 → (空格)', ox + bw / 2, oy + 106);
        g.restore();
      }
    }

    // Trigger initial responsive check & boot level 0
    const compactInit = container.getBoundingClientRect().width < 580;
    if (compactInit) {
      root.style.flexDirection = 'column';
      sidebar.style.width = '100%';
      sidebar.style.borderRight = 'none';
      sidebar.style.borderBottom = `3px solid ${PAL.ink}`;
      const s = view.resize();
      W = s.w;
      H = s.h;
    }

    ctx.reportScore(0);
    ctx.reportState('playing');
    loadLevel(0);

    ctx.raf((dt) => {
      render(dt);
    });

    return {
      restart() {
        loadLevel(levelIdx);
      },
      destroy() {},
    };
  },
};
