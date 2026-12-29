// g011 - 孔版数织绘 (Risograph Nonogram)
// Visual Style: 孔版画 Risograph (纸艺与印刷) | Palette: #f9f5eb, #ff4d6d, #1b4965

const PUZZLES = [
  {
    id: 1,
    name: '爱心印章',
    en: 'HEART STAMP',
    grid: [
      '.@.@.',
      '@@@@@',
      '@@@@@',
      '.@@@.',
      '..@..',
    ],
  },
  {
    id: 2,
    name: '热咖时间',
    en: 'COFFEE CUP',
    grid: [
      '.@.@.',
      '####.',
      '#####',
      '####.',
      '.###.',
    ],
  },
  {
    id: 3,
    name: '纸鹤剪影',
    en: 'PAPER CRANE',
    grid: [
      '..#...',
      '.###..',
      '#####@',
      '.####.',
      '..##..',
      '.#..#.',
    ],
  },
  {
    id: 4,
    name: '森林小菇',
    en: 'MUSHROOM',
    grid: [
      '.@@@@.',
      '@@#@@@',
      '@@@@#@',
      '..##..',
      '..##..',
      '.####.',
    ],
  },
  {
    id: 5,
    name: '复古铜匙',
    en: 'ANTIQUE KEY',
    grid: [
      '..###..',
      '.#...#.',
      '..###..',
      '...#...',
      '...#@#.',
      '...#...',
      '...###.',
    ],
  },
  {
    id: 6,
    name: '海风帆影',
    en: 'SAILBOAT',
    grid: [
      '...@...',
      '...@@..',
      '..@@@..',
      '.@@@@..',
      '...#...',
      '#######',
      '.#####.',
    ],
  },
  {
    id: 7,
    name: '招财小猫',
    en: 'LUCKY CAT',
    grid: [
      '#......#',
      '##....##',
      '########',
      '#@#..#@#',
      '########',
      '.##@@##.',
      '.######.',
      '..####..',
    ],
  },
  {
    id: 8,
    name: '胶片相机',
    en: 'FILM CAMERA',
    grid: [
      '..####..',
      '########',
      '#@####.#',
      '###@@###',
      '##@..@##',
      '###@@###',
      '########',
      '.######.',
    ],
  },
  {
    id: 9,
    name: '樱花茶壶',
    en: 'TEAPOT',
    grid: [
      '...###...',
      '..#####..',
      '..#####..',
      '#.##@##.#',
      '##.#@#.##',
      '.######..',
      '..#####..',
      '..#####..',
      '.#######.',
    ],
  },
  {
    id: 10,
    name: '富士朝阳',
    en: 'MT. FUJI',
    grid: [
      '......@@.',
      '.....@@@@',
      '...###@@.',
      '..#...#..',
      '.#######.',
      '.#######.',
      '#########',
      '#########',
      '#.##.##.#',
    ],
  },
  {
    id: 11,
    name: '孔版蓝鲸',
    en: 'RISO WHALE',
    grid: [
      '..@...@...',
      '...@.@....',
      '....@.....',
      '..#####...',
      '.#######.#',
      '##########',
      '##.######.',
      '########..',
      '.######...',
      '..####....',
    ],
  },
  {
    id: 12,
    name: '纸艺灯笼',
    en: 'LANTERN',
    grid: [
      '....##....',
      '...####...',
      '.@@@@@@@@.',
      '@@#@@@@#@@',
      '@@#@@@@#@@',
      '@@#@@@@#@@',
      '@@#@@@@#@@',
      '.@@@@@@@@.',
      '...####...',
      '....@@....',
    ],
  },
];

function computeClues(line) {
  const clues = [];
  let run = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i]) {
      run++;
    } else if (run > 0) {
      clues.push(run);
      run = 0;
    }
  }
  if (run > 0) clues.push(run);
  return clues.length ? clues : [0];
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export default {
  id: 'g011',
  mount(container, ctx) {
    // Colors (Risograph print studio)
    const PAPER = '#f9f5eb';
    const PAPER_DARK = '#eee6d4';
    const PINK = '#ff4d6d';
    const INDIGO = '#1b4965';
    const INDIGO_SOFT = 'rgba(27, 73, 101, 0.14)';
    const PINK_SOFT = 'rgba(255, 77, 109, 0.18)';

    // Scoped root DOM with Risograph printmaker styling
    const root = document.createElement('div');
    root.style.cssText = `
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${PAPER};
      color: ${INDIGO};
      font-family: "Songti SC", "Noto Serif SC", Georgia, "Times New Roman", serif;
      user-select: none;
      -webkit-user-select: none;
      display: flex;
      flex-direction: column;
    `;
    container.appendChild(root);

    // Top Risograph Header Bar
    const header = document.createElement('div');
    header.style.cssText = `
      position: relative;
      z-index: 4;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 18px;
      border-bottom: 2px solid ${INDIGO};
      background: rgba(249, 245, 235, 0.94);
      gap: 10px;
      flex-wrap: wrap;
    `;
    root.appendChild(header);

    const titleBox = document.createElement('div');
    titleBox.style.cssText = `display:flex;align-items:center;gap:12px;`;
    titleBox.innerHTML = `
      <div style="position:relative;font-weight:900;font-size:19px;letter-spacing:1px;line-height:1;">
        <span style="position:absolute;left:2px;top:1.5px;color:${PINK};opacity:0.55;pointer-events:none;">孔版数织绘</span>
        <span style="position:relative;color:${INDIGO};">孔版数织绘</span>
      </div>
      <span id="g011-level-badge" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-weight:700;padding:3px 8px;border:1.5px solid ${INDIGO};background:${PINK};color:#fff;box-shadow:2px 2px 0 ${INDIGO};">NO.01 / 12</span>
      <span id="g011-meta" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:${INDIGO};opacity:0.85;"></span>
    `;
    header.appendChild(titleBox);

    const toolbar = document.createElement('div');
    toolbar.style.cssText = `display:flex;align-items:center;gap:7px;flex-wrap:wrap;`;
    header.appendChild(toolbar);

    function makeRisoBtn(label, opts = {}) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText = `
        cursor: pointer;
        border: 1.5px solid ${INDIGO};
        background: ${opts.primary ? PINK : PAPER};
        color: ${opts.primary ? '#fff' : INDIGO};
        font-family: ui-monospace, SFMono-Regular, Menlo, "PingFang SC", sans-serif;
        font-size: 12px;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 2px;
        box-shadow: 2px 2px 0 ${INDIGO};
        transition: transform 0.08s, box-shadow 0.08s, background 0.12s;
      `;
      btn.addEventListener('mousedown', () => {
        btn.style.transform = 'translate(1px, 1px)';
        btn.style.boxShadow = `1px 1px 0 ${INDIGO}`;
      });
      const resetStyle = () => {
        btn.style.transform = '';
        btn.style.boxShadow = `2px 2px 0 ${INDIGO}`;
      };
      btn.addEventListener('mouseup', resetStyle);
      btn.addEventListener('mouseleave', resetStyle);
      return btn;
    }

    const modeBtn = makeRisoBtn('模式: 涂色 [■]');
    const undoBtn = makeRisoBtn('撤销');
    const hintBtn = makeRisoBtn('提示');
    const clearBtn = makeRisoBtn('清空');
    const galleryBtn = makeRisoBtn('图册 (12)', { primary: false });
    toolbar.append(modeBtn, undoBtn, hintBtn, clearBtn, galleryBtn);

    // Main stage area
    const stageWrap = document.createElement('div');
    stageWrap.style.cssText = `
      position: relative;
      flex: 1;
      min-height: 0;
      width: 100%;
      overflow: hidden;
    `;
    root.appendChild(stageWrap);

    // HiDPI Canvas inside stageWrap
    const canvasObj = ctx.utils.createHiDPICanvas(stageWrap);
    const { canvas, ctx: g } = canvasObj;
    let cw = canvasObj.w;
    let ch = canvasObj.h;

    // Level Gallery Drawer Overlay
    const drawer = document.createElement('div');
    drawer.style.cssText = `
      position: absolute;
      inset: 0;
      z-index: 15;
      background: rgba(249, 245, 235, 0.96);
      display: none;
      flex-direction: column;
      padding: 18px 24px;
      overflow-y: auto;
    `;
    stageWrap.appendChild(drawer);

    // Victory Print Reveal Overlay
    const winOverlay = document.createElement('div');
    winOverlay.style.cssText = `
      position: absolute;
      inset: 0;
      z-index: 20;
      background: rgba(27, 73, 101, 0.42);
      backdrop-filter: blur(2px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    `;
    stageWrap.appendChild(winOverlay);

    // Paper grain offscreen pattern
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = 96;
    grainCanvas.height = 96;
    const gg = grainCanvas.getContext('2d');
    const rng = ctx.utils.createSeededRng(11011);
    for (let i = 0; i < 650; i++) {
      gg.fillStyle = rng() > 0.5 ? 'rgba(27,73,101,0.035)' : 'rgba(255,77,109,0.028)';
      gg.fillRect(Math.floor(rng() * 96), Math.floor(rng() * 96), 1.5, 1.5);
    }
    const paperGrainPattern = g.createPattern(grainCanvas, 'repeat');

    // Halftone pattern for filled ink blocks
    const halfCanvas = document.createElement('canvas');
    halfCanvas.width = 8;
    halfCanvas.height = 8;
    const hg = halfCanvas.getContext('2d');
    hg.fillStyle = 'rgba(249, 245, 235, 0.22)';
    hg.beginPath();
    hg.arc(2, 2, 1.1, 0, Math.PI * 2);
    hg.arc(6, 6, 1.1, 0, Math.PI * 2);
    hg.fill();
    const halftonePattern = g.createPattern(halfCanvas, 'repeat');

    // Game State
    const solvedSet = new Set();
    let currentIdx = 0;
    let size = 5;
    let solution = [];      // boolean[][]
    let colorMap = [];      // ('#' | '@' | '.')[][]
    let rowClues = [];
    let colClues = [];
    let board = [];         // 0 = empty, 1 = filled, 2 = cross
    let cellAnim = [];      // 0..1 stamp pop animation
    let undoStack = [];
    let activeTool = 1;     // 1 = fill, 2 = cross
    let isPointerDown = false;
    let dragPaintValue = 1; // value being painted during current drag
    let hoverR = -1;
    let hoverC = -1;
    let startTime = performance.now();
    let elapsedSec = 0;
    let mistakesHinted = 0;
    let levelWon = false;
    let winRevealProgress = 0;
    let particles = [];
    let satisfiedRows = [];
    let satisfiedCols = [];

    // Board geometry (recomputed on layout)
    let layout = {
      cellSize: 40,
      gridX: 0,
      gridY: 0,
      gridW: 0,
      gridH: 0,
      clueLeftW: 0,
      clueTopH: 0,
    };

    const levelBadgeEl = titleBox.querySelector('#g011-level-badge');
    const metaEl = titleBox.querySelector('#g011-meta');

    function updateMetaUI() {
      const p = PUZZLES[currentIdx];
      levelBadgeEl.textContent = `NO.${String(p.id).padStart(2, '0')} / ${PUZZLES.length}`;
      const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const ss = String(Math.floor(elapsedSec % 60)).padStart(2, '0');
      metaEl.textContent = `${size}×${size} · 已完成 ${solvedSet.size}/${PUZZLES.length} · ${mm}:${ss}`;
      ctx.setHudInfo(`关卡 ${p.id}/${PUZZLES.length} · ${size}×${size} · 已印制 ${solvedSet.size} 幅`);
    }

    function computeLayout() {
      const maxRowClueLen = Math.max(...rowClues.map((c) => c.length));
      const maxColClueLen = Math.max(...colClues.map((c) => c.length));
      const padX = Math.max(24, cw * 0.06);
      const padY = Math.max(20, ch * 0.05);
      const availW = cw - padX * 2;
      const availH = ch - padY * 2 - 26; // leave footer caption space

      // Clue proportions relative to cellSize
      const clueColsRatio = Math.max(2.1, maxRowClueLen * 0.62 + 0.55);
      const clueRowsRatio = Math.max(2.1, maxColClueLen * 0.62 + 0.55);

      const cellByW = availW / (size + clueColsRatio);
      const cellByH = availH / (size + clueRowsRatio);
      const cellSize = Math.floor(ctx.utils.clamp(Math.min(cellByW, cellByH), 22, 62));

      const clueLeftW = Math.round(cellSize * clueColsRatio);
      const clueTopH = Math.round(cellSize * clueRowsRatio);
      const gridW = cellSize * size;
      const gridH = cellSize * size;

      const totalW = clueLeftW + gridW;
      const totalH = clueTopH + gridH;
      const originX = Math.floor((cw - totalW) / 2);
      const originY = Math.floor((ch - totalH - 18) / 2);

      layout = {
        cellSize,
        gridX: originX + clueLeftW,
        gridY: originY + clueTopH,
        gridW,
        gridH,
        clueLeftW,
        clueTopH,
        originX,
        originY,
      };
    }

    function loadLevel(index) {
      currentIdx = (index + PUZZLES.length) % PUZZLES.length;
      const p = PUZZLES[currentIdx];
      size = p.grid.length;
      colorMap = p.grid.map((row) => row.split(''));
      solution = colorMap.map((row) => row.map((ch) => ch !== '.'));

      rowClues = solution.map((row) => computeClues(row));
      colClues = [];
      for (let c = 0; c < size; c++) {
        const col = [];
        for (let r = 0; r < size; r++) col.push(solution[r][c]);
        colClues.push(computeClues(col));
      }

      board = Array.from({ length: size }, () => Array(size).fill(0));
      cellAnim = Array.from({ length: size }, () => Array(size).fill(0));
      satisfiedRows = Array(size).fill(false);
      satisfiedCols = Array(size).fill(false);
      undoStack = [];
      levelWon = false;
      winRevealProgress = 0;
      particles = [];
      startTime = performance.now();
      elapsedSec = 0;
      winOverlay.style.display = 'none';
      drawer.style.display = 'none';
      computeLayout();
      updateLineSatisfaction(false);
      updateMetaUI();
      ctx.reportState('playing');
    }

    function spawnInkBurst(x, y, color, count = 8) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const spd = 40 + Math.random() * 110;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 3.5,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          color,
        });
      }
    }

    function updateLineSatisfaction(playSound = true) {
      let newlySatisfied = false;
      for (let r = 0; r < size; r++) {
        const cur = computeClues(board[r].map((v) => v === 1));
        const ok = arraysEqual(cur, rowClues[r]);
        if (ok && !satisfiedRows[r]) newlySatisfied = true;
        satisfiedRows[r] = ok;
      }
      for (let c = 0; c < size; c++) {
        const col = [];
        for (let r = 0; r < size; r++) col.push(board[r][c] === 1);
        const cur = computeClues(col);
        const ok = arraysEqual(cur, colClues[c]);
        if (ok && !satisfiedCols[c]) newlySatisfied = true;
        satisfiedCols[c] = ok;
      }
      if (newlySatisfied && playSound && !levelWon) {
        ctx.audio.sfx('bell', 'paper');
      }
    }

    function checkWin() {
      if (levelWon) return;
      // Valid if every row & col clue matches (allows valid alternate solutions too)
      const allRowsOk = satisfiedRows.every(Boolean);
      const allColsOk = satisfiedCols.every(Boolean);
      if (allRowsOk && allColsOk) {
        levelWon = true;
        solvedSet.add(currentIdx);
        ctx.audio.sfx('win', 'paper');
        ctx.reportScore(solvedSet.size * 100 + Math.max(10, 120 - Math.floor(elapsedSec)));
        if (solvedSet.size === PUZZLES.length) {
          ctx.reportState('won');
        }
        // Burst celebratory risograph ink particles
        const cx = layout.gridX + layout.gridW / 2;
        const cy = layout.gridY + layout.gridH / 2;
        spawnInkBurst(cx, cy, PINK, 24);
        spawnInkBurst(cx, cy, INDIGO, 24);
        ctx.setTimeout(() => showWinPoster(), 750);
      }
    }

    function renderMiniArtCanvas(puzzle, pixelSize = 14) {
      const n = puzzle.grid.length;
      const mc = document.createElement('canvas');
      mc.width = n * pixelSize + 12;
      mc.height = n * pixelSize + 12;
      const mg = mc.getContext('2d');
      mg.fillStyle = PAPER;
      mg.fillRect(0, 0, mc.width, mc.height);
      const ox = 6;
      const oy = 6;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const ch = puzzle.grid[r][c];
          if (ch === '.') continue;
          const x = ox + c * pixelSize;
          const y = oy + r * pixelSize;
          // Subtle Risograph misregistration offset
          mg.fillStyle = ch === '@' ? 'rgba(27,73,101,0.22)' : 'rgba(255,77,109,0.24)';
          mg.fillRect(x + 2, y + 1.5, pixelSize - 1, pixelSize - 1);
          mg.fillStyle = ch === '@' ? PINK : INDIGO;
          mg.fillRect(x, y, pixelSize - 1, pixelSize - 1);
        }
      }
      return mc;
    }

    function showWinPoster() {
      const p = PUZZLES[currentIdx];
      const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const ss = String(Math.floor(elapsedSec % 60)).padStart(2, '0');
      winOverlay.innerHTML = '';

      const card = document.createElement('div');
      card.style.cssText = `
        background: ${PAPER};
        border: 2.5px solid ${INDIGO};
        box-shadow: 7px 7px 0 ${PINK}, 11px 11px 0 ${INDIGO};
        padding: 22px 28px;
        max-width: 380px;
        width: 100%;
        text-align: center;
        position: relative;
      `;

      const stamp = document.createElement('div');
      stamp.textContent = '孔版印制完成';
      stamp.style.cssText = `
        display: inline-block;
        font-family: ui-monospace, monospace;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 2px;
        color: ${PINK};
        border: 2px solid ${PINK};
        padding: 2px 10px;
        transform: rotate(-3deg);
        margin-bottom: 10px;
      `;
      card.appendChild(stamp);

      const artCanvas = renderMiniArtCanvas(p, Math.min(20, Math.floor(150 / p.grid.length)));
      artCanvas.style.cssText = `
        display: block;
        margin: 8px auto 12px;
        border: 2px solid ${INDIGO};
        box-shadow: 3px 3px 0 ${INDIGO_SOFT};
      `;
      card.appendChild(artCanvas);

      const title = document.createElement('div');
      title.innerHTML = `
        <div style="font-size:22px;font-weight:900;color:${INDIGO};letter-spacing:2px;">${p.name}</div>
        <div style="font-family:ui-monospace,monospace;font-size:11px;letter-spacing:2px;color:${PINK};margin-top:2px;">EDITION NO.${String(p.id).padStart(2, '0')} · ${p.en}</div>
        <div style="font-family:ui-monospace,monospace;font-size:12px;color:${INDIGO};opacity:0.8;margin-top:8px;">用时 ${mm}:${ss} · 已收集 ${solvedSet.size}/${PUZZLES.length} 幅版画</div>
      `;
      card.appendChild(title);

      const btnRow = document.createElement('div');
      btnRow.style.cssText = `display:flex;justify-content:center;gap:10px;margin-top:16px;`;
      const replayBtn = makeRisoBtn('再印一次');
      replayBtn.onclick = () => {
        ctx.audio.sfx('click', 'paper');
        loadLevel(currentIdx);
      };
      const nextBtn = makeRisoBtn(currentIdx < PUZZLES.length - 1 ? '下一幅版画 →' : '回到第一幅', { primary: true });
      nextBtn.onclick = () => {
        ctx.audio.sfx('click', 'paper');
        loadLevel((currentIdx + 1) % PUZZLES.length);
      };
      btnRow.append(replayBtn, nextBtn);
      card.appendChild(btnRow);

      winOverlay.appendChild(card);
      winOverlay.style.display = 'flex';
    }

    function openGallery() {
      drawer.innerHTML = '';
      const top = document.createElement('div');
      top.style.cssText = `display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;border-bottom:2px solid ${INDIGO};padding-bottom:8px;`;
      top.innerHTML = `<div style="font-size:18px;font-weight:900;color:${INDIGO};">孔版画图册 · 12幅隐藏像素版画</div>`;
      const closeBtn = makeRisoBtn('返回画板');
      closeBtn.onclick = () => {
        ctx.audio.sfx('click', 'paper');
        drawer.style.display = 'none';
      };
      top.appendChild(closeBtn);
      drawer.appendChild(top);

      const grid = document.createElement('div');
      grid.style.cssText = `
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: 12px;
      `;
      PUZZLES.forEach((p, idx) => {
        const solved = solvedSet.has(idx);
        const item = document.createElement('div');
        item.style.cssText = `
          cursor: pointer;
          border: 2px solid ${idx === currentIdx ? PINK : INDIGO};
          background: ${idx === currentIdx ? '#fff8f2' : PAPER};
          box-shadow: 3px 3px 0 ${idx === currentIdx ? PINK : INDIGO};
          padding: 10px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 6px;
        `;
        if (solved) {
          const thumb = renderMiniArtCanvas(p, Math.max(7, Math.floor(64 / p.grid.length)));
          thumb.style.border = `1px solid ${INDIGO_SOFT}`;
          item.appendChild(thumb);
        } else {
          const mystery = document.createElement('div');
          mystery.textContent = '?';
          mystery.style.cssText = `
            width: 68px; height: 68px;
            display: flex; align-items: center; justify-content: center;
            background: ${PAPER_DARK};
            border: 1.5px dashed ${INDIGO};
            font-size: 28px; font-weight: 900; color: ${INDIGO}; opacity: 0.55;
          `;
          item.appendChild(mystery);
        }
        const label = document.createElement('div');
        label.style.cssText = `font-size:13px;font-weight:800;color:${INDIGO};text-align:center;`;
        label.textContent = solved ? `#${String(p.id).padStart(2, '0')} ${p.name}` : `#${String(p.id).padStart(2, '0')} 未知版画`;
        const dim = document.createElement('div');
        dim.style.cssText = `font-family:ui-monospace,monospace;font-size:11px;color:${solved ? PINK : INDIGO};opacity:0.8;`;
        dim.textContent = `${p.grid.length}×${p.grid.length} ${solved ? '★ 已印制' : '待推理'}`;
        item.append(label, dim);
        item.onclick = () => {
          ctx.audio.sfx('click', 'paper');
          loadLevel(idx);
        };
        grid.appendChild(item);
      });
      drawer.appendChild(grid);
      drawer.style.display = 'flex';
    }

    function setCell(r, c, newVal, recordUndo = true) {
      if (levelWon || r < 0 || c < 0 || r >= size || c >= size) return;
      const oldVal = board[r][c];
      if (oldVal === newVal) return;
      if (recordUndo) {
        undoStack.push({ r, c, prev: oldVal });
        if (undoStack.length > 200) undoStack.shift();
      }
      board[r][c] = newVal;
      cellAnim[r][c] = 1;
      const cx = layout.gridX + c * layout.cellSize + layout.cellSize / 2;
      const cy = layout.gridY + r * layout.cellSize + layout.cellSize / 2;
      if (newVal === 1) {
        ctx.audio.sfx('click', 'paper');
        spawnInkBurst(cx, cy, INDIGO, 4);
      } else if (newVal === 2) {
        ctx.audio.playTone(540, 0.04, 'triangle', 0.08, 420);
      } else {
        ctx.audio.playTone(300, 0.04, 'sine', 0.06, 220);
      }
      updateLineSatisfaction(true);
      checkWin();
    }

    function getCellFromPoint(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const c = Math.floor((x - layout.gridX) / layout.cellSize);
      const r = Math.floor((y - layout.gridY) / layout.cellSize);
      if (r >= 0 && r < size && c >= 0 && c < size) {
        return { r, c };
      }
      return null;
    }

    // Toolbar actions
    function updateModeLabel() {
      if (activeTool === 1) {
        modeBtn.textContent = '模式: 涂色 [■]';
        modeBtn.style.background = INDIGO;
        modeBtn.style.color = '#fff';
      } else {
        modeBtn.textContent = '模式: 标叉 [×]';
        modeBtn.style.background = PINK;
        modeBtn.style.color = '#fff';
      }
    }
    updateModeLabel();

    modeBtn.onclick = () => {
      activeTool = activeTool === 1 ? 2 : 1;
      updateModeLabel();
      ctx.audio.sfx('click', 'paper');
    };

    undoBtn.onclick = () => {
      if (levelWon || !undoStack.length) return;
      const last = undoStack.pop();
      board[last.r][last.c] = last.prev;
      cellAnim[last.r][last.c] = 0.8;
      updateLineSatisfaction(false);
      ctx.audio.sfx('click', 'paper');
    };

    hintBtn.onclick = () => {
      if (levelWon) return;
      // Find a cell that does not match solution
      const wrong = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const shouldBe = solution[r][c] ? 1 : 2;
          if (solution[r][c] && board[r][c] !== 1) wrong.push({ r, c, val: 1 });
          else if (!solution[r][c] && board[r][c] === 1) wrong.push({ r, c, val: 2 });
        }
      }
      if (!wrong.length) return;
      const pick = wrong[Math.floor(Math.random() * wrong.length)];
      mistakesHinted++;
      setCell(pick.r, pick.c, pick.val, true);
      const cx = layout.gridX + pick.c * layout.cellSize + layout.cellSize / 2;
      const cy = layout.gridY + pick.r * layout.cellSize + layout.cellSize / 2;
      spawnInkBurst(cx, cy, PINK, 10);
    };

    clearBtn.onclick = () => {
      if (levelWon) return;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          board[r][c] = 0;
          cellAnim[r][c] = 0;
        }
      }
      undoStack = [];
      updateLineSatisfaction(false);
      ctx.audio.sfx('click', 'paper');
    };

    galleryBtn.onclick = () => {
      ctx.audio.sfx('click', 'paper');
      if (drawer.style.display === 'flex') drawer.style.display = 'none';
      else openGallery();
    };

    // Pointer Events on Canvas
    const onPointerDown = (e) => {
      if (levelWon || drawer.style.display === 'flex') return;
      e.preventDefault();
      const cell = getCellFromPoint(e.clientX, e.clientY);
      if (!cell) return;
      const desiredTool = e.button === 2 ? 2 : (e.button === 0 ? activeTool : 1);
      const cur = board[cell.r][cell.c];
      dragPaintValue = cur === desiredTool ? 0 : desiredTool;
      isPointerDown = true;
      setCell(cell.r, cell.c, dragPaintValue, true);
    };

    const onPointerMove = (e) => {
      const cell = getCellFromPoint(e.clientX, e.clientY);
      hoverR = cell ? cell.r : -1;
      hoverC = cell ? cell.c : -1;
      if (isPointerDown && cell && !levelWon) {
        setCell(cell.r, cell.c, dragPaintValue, true);
      }
    };

    const onPointerUp = () => {
      isPointerDown = false;
    };

    const onContextMenu = (e) => e.preventDefault();

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
    });

    // Keyboard shortcuts
    ctx.onKey((e) => {
      if (e.key === ' ' || e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        activeTool = activeTool === 1 ? 2 : 1;
        updateModeLabel();
      } else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
        undoBtn.click();
      }
    });

    // Resize handling
    ctx.onResize(() => {
      const s = canvasObj.resize();
      cw = s.w;
      ch = s.h;
      computeLayout();
    });

    // Draw Risograph crop marks & ink swatches
    function drawPrintDecorations() {
      g.save();
      g.strokeStyle = INDIGO;
      g.lineWidth = 1.2;
      const m = 14;
      const len = 10;
      const corners = [
        [m, m, 1, 1],
        [cw - m, m, -1, 1],
        [m, ch - m, 1, -1],
        [cw - m, ch - m, -1, -1],
      ];
      for (const [x, y, dx, dy] of corners) {
        g.beginPath();
        g.moveTo(x, y + dy * len);
        g.lineTo(x, y);
        g.lineTo(x + dx * len, y);
        g.stroke();
      }
      // Registration target bottom-left
      const rx = 24;
      const ry = ch - 22;
      g.strokeStyle = 'rgba(27,73,101,0.35)';
      g.beginPath();
      g.arc(rx, ry, 6, 0, Math.PI * 2);
      g.moveTo(rx - 9, ry);
      g.lineTo(rx + 9, ry);
      g.moveTo(rx, ry - 9);
      g.lineTo(rx, ry + 9);
      g.stroke();

      // Ink swatch bar bottom-right
      const sx = cw - 82;
      const sy = ch - 26;
      g.fillStyle = INDIGO;
      g.fillRect(sx, sy, 14, 10);
      g.fillStyle = PINK;
      g.fillRect(sx + 18, sy, 14, 10);
      g.fillStyle = '#e2d8c3';
      g.fillRect(sx + 36, sy, 14, 10);
      g.strokeStyle = INDIGO;
      g.lineWidth = 1;
      g.strokeRect(sx, sy, 14, 10);
      g.strokeRect(sx + 18, sy, 14, 10);
      g.strokeRect(sx + 36, sy, 14, 10);
      g.restore();
    }

    // Main Render Loop
    ctx.raf((dt) => {
      if (!levelWon) {
        elapsedSec = (performance.now() - startTime) / 1000;
      } else {
        winRevealProgress = Math.min(1, winRevealProgress + dt * 2.2);
      }
      updateMetaUI();

      // Animate cell stamps
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (cellAnim[r][c] > 0) {
            cellAnim[r][c] = Math.max(0, cellAnim[r][c] - dt * 5.5);
          }
        }
      }

      // Background cream print paper + grain
      g.fillStyle = PAPER;
      g.fillRect(0, 0, cw, ch);
      if (paperGrainPattern) {
        g.fillStyle = paperGrainPattern;
        g.fillRect(0, 0, cw, ch);
      }
      drawPrintDecorations();

      const { cellSize, gridX, gridY, gridW, gridH, clueLeftW, clueTopH } = layout;

      // Subtle hover crosshair highlight
      if (!levelWon && hoverR >= 0 && hoverC >= 0) {
        g.fillStyle = PINK_SOFT;
        g.fillRect(gridX - clueLeftW, gridY + hoverR * cellSize, clueLeftW + gridW, cellSize);
        g.fillRect(gridX + hoverC * cellSize, gridY - clueTopH, cellSize, clueTopH + gridH);
      }

      // Draw Row Clues
      const clueFont = Math.max(11, Math.min(19, Math.floor(cellSize * 0.42)));
      g.font = `800 ${clueFont}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      g.textBaseline = 'middle';
      g.textAlign = 'center';

      for (let r = 0; r < size; r++) {
        const clues = rowClues[r];
        const done = satisfiedRows[r];
        const y = gridY + r * cellSize + cellSize / 2;
        const step = Math.max(15, cellSize * 0.56);
        for (let i = 0; i < clues.length; i++) {
          const val = clues[clues.length - 1 - i];
          const x = gridX - 10 - i * step - step * 0.35;
          g.fillStyle = done ? 'rgba(27, 73, 101, 0.32)' : (hoverR === r ? PINK : INDIGO);
          g.fillText(String(val), x, y);
        }
        // Subtle clue divider
        g.strokeStyle = 'rgba(27,73,101,0.12)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(gridX - clueLeftW + 4, gridY + r * cellSize);
        g.lineTo(gridX, gridY + r * cellSize);
        g.stroke();
      }

      // Draw Column Clues
      for (let c = 0; c < size; c++) {
        const clues = colClues[c];
        const done = satisfiedCols[c];
        const x = gridX + c * cellSize + cellSize / 2;
        const step = Math.max(15, cellSize * 0.54);
        for (let i = 0; i < clues.length; i++) {
          const val = clues[clues.length - 1 - i];
          const y = gridY - 10 - i * step - step * 0.35;
          g.fillStyle = done ? 'rgba(27, 73, 101, 0.32)' : (hoverC === c ? PINK : INDIGO);
          g.fillText(String(val), x, y);
        }
        g.strokeStyle = 'rgba(27,73,101,0.12)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(gridX + c * cellSize, gridY - clueTopH + 4);
        g.lineTo(gridX + c * cellSize, gridY);
        g.stroke();
      }

      // Draw Board Shadow (Risograph offset frame)
      g.fillStyle = 'rgba(255, 77, 109, 0.22)';
      g.fillRect(gridX + 5, gridY + 5, gridW, gridH);
      g.fillStyle = '#fdfaf2';
      g.fillRect(gridX, gridY, gridW, gridH);

      // Draw Cells
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const x = gridX + c * cellSize;
          const y = gridY + r * cellSize;
          const v = board[r][c];
          const pop = cellAnim[r][c];

          if (v === 1) {
            const pad = Math.max(2, cellSize * 0.09);
            const scale = 1 + Math.sin(pop * Math.PI) * 0.12;
            const bw = (cellSize - pad * 2) * scale;
            const bh = (cellSize - pad * 2) * scale;
            const bx = x + (cellSize - bw) / 2;
            const by = y + (cellSize - bh) / 2;

            const isAccent = levelWon && colorMap[r][c] === '@';
            // Authentic Risograph slight misregistration ghost ink
            g.fillStyle = isAccent ? 'rgba(27, 73, 101, 0.28)' : 'rgba(255, 77, 109, 0.28)';
            g.fillRect(bx + 2, by + 1.5, bw, bh);

            g.fillStyle = isAccent ? PINK : INDIGO;
            g.fillRect(bx, by, bw, bh);

            if (halftonePattern) {
              g.fillStyle = halftonePattern;
              g.fillRect(bx, by, bw, bh);
            }
          } else if (v === 2 && !levelWon) {
            // Crisp Coral Ink X Mark
            const pad = cellSize * 0.28;
            g.save();
            g.strokeStyle = PINK;
            g.lineWidth = Math.max(1.8, cellSize * 0.08);
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(x + pad, y + pad);
            g.lineTo(x + cellSize - pad, y + cellSize - pad);
            g.moveTo(x + cellSize - pad, y + pad);
            g.lineTo(x + pad, y + cellSize - pad);
            g.stroke();
            g.restore();
          }
        }
      }

      // Draw Grid Lines (with thick 5x5 guide lines)
      for (let i = 0; i <= size; i++) {
        const isMajor = i === 0 || i === size || (size >= 8 && i % 5 === 0);
        g.strokeStyle = isMajor ? INDIGO : 'rgba(27, 73, 101, 0.28)';
        g.lineWidth = isMajor ? 2.2 : 1;

        g.beginPath();
        g.moveTo(gridX + i * cellSize, gridY);
        g.lineTo(gridX + i * cellSize, gridY + gridH);
        g.stroke();

        g.beginPath();
        g.moveTo(gridX, gridY + i * cellSize);
        g.lineTo(gridX + gridW, gridY + i * cellSize);
        g.stroke();
      }

      // Footer instruction caption
      g.fillStyle = 'rgba(27, 73, 101, 0.72)';
      g.font = '600 12px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('左键拖拽涂色 · 右键标叉排除 · 空格切换涂色/标叉 · 行列数字代表连续色块长度', cw / 2, ch - 8);

      // Update & draw ink particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        g.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        g.fillStyle = pt.color;
        g.beginPath();
        g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
      }
    });

    loadLevel(0);

    return {
      restart() {
        loadLevel(currentIdx);
      },
      destroy() {
        root.remove();
      },
    };
  },
};
