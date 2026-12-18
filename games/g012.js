// g012 - 黑板数独大师 (Chalkboard Sudoku)
// Visual Style: 教室粉笔黑板 (纸艺与印刷) | Palette: #20352b, #f8fafc, #fde047

const DIFFICULTIES = {
  easy: { id: 'easy', label: '入门', targetGivens: 40, baseScore: 300 },
  medium: { id: 'medium', label: '进阶', targetGivens: 32, baseScore: 600 },
  hard: { id: 'hard', label: '大师', targetGivens: 26, baseScore: 1000 },
};

function shuffleArr(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function boxIndex(r, c) {
  return Math.floor(r / 3) * 3 + Math.floor(c / 3);
}

// Fast bitmask MRV solver that counts up to `limit` solutions
function countSolutions(board, limit = 2) {
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  const empties = [];

  for (let i = 0; i < 81; i++) {
    const v = board[i];
    if (v !== 0) {
      const r = (i / 9) | 0;
      const c = i % 9;
      const b = boxIndex(r, c);
      const bit = 1 << v;
      if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
        return 0;
      }
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
    } else {
      empties.push(i);
    }
  }

  let solutions = 0;
  function dfs(remaining) {
    if (remaining === 0) {
      solutions++;
      return;
    }
    // MRV: pick empty cell with fewest candidates
    let bestIdx = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let k = 0; k < empties.length; k++) {
      const idx = empties[k];
      if (board[idx] !== 0) continue;
      const r = (idx / 9) | 0;
      const c = idx % 9;
      const b = boxIndex(r, c);
      const avail = 0x3fe & ~(rowMask[r] | colMask[c] | boxMask[b]);
      if (avail === 0) return;
      // popcount
      let cnt = 0;
      let tmp = avail;
      while (tmp) {
        tmp &= tmp - 1;
        cnt++;
      }
      if (cnt < bestCount) {
        bestCount = cnt;
        bestIdx = idx;
        bestMask = avail;
        if (cnt === 1) break;
      }
    }
    if (bestIdx === -1) return;

    const r = (bestIdx / 9) | 0;
    const c = bestIdx % 9;
    const b = boxIndex(r, c);
    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;
      if (!(bestMask & bit)) continue;
      board[bestIdx] = d;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      dfs(remaining - 1);
      board[bestIdx] = 0;
      rowMask[r] &= ~bit;
      colMask[c] &= ~bit;
      boxMask[b] &= ~bit;
      if (solutions >= limit) return;
    }
  }

  dfs(empties.length);
  return solutions;
}

function generateFullSolution() {
  const board = new Int32Array(81);
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  function fill(idx) {
    if (idx === 81) return true;
    const r = (idx / 9) | 0;
    const c = idx % 9;
    const b = boxIndex(r, c);
    const used = rowMask[r] | colMask[c] | boxMask[b];
    const order = shuffleArr(digits.slice());
    for (let i = 0; i < 9; i++) {
      const d = order[i];
      const bit = 1 << d;
      if (used & bit) continue;
      board[idx] = d;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      if (fill(idx + 1)) return true;
      board[idx] = 0;
      rowMask[r] &= ~bit;
      colMask[c] &= ~bit;
      boxMask[b] &= ~bit;
    }
    return false;
  }

  fill(0);
  return Array.from(board);
}

function generateUniqueSudoku(targetGivens) {
  const solution = generateFullSolution();
  const puzzle = solution.slice();
  const indices = shuffleArr(Array.from({ length: 81 }, (_, i) => i));
  let givens = 81;

  for (let i = 0; i < indices.length && givens > targetGivens; i++) {
    const idx = indices[i];
    const backup = puzzle[idx];
    puzzle[idx] = 0;
    const copy = puzzle.slice();
    if (countSolutions(copy, 2) === 1) {
      givens--;
    } else {
      puzzle[idx] = backup;
    }
  }
  return { puzzle, solution };
}

export default {
  id: 'g012',
  mount(container, ctx) {
    const SLATE = '#20352b';
    const CHALK = '#f8fafc';
    const YELLOW = '#fde047';
    const CORAL = '#fb7185';
    const SKY = '#7dd3fc';
    const WOOD = '#7c4d2b';
    const WOOD_DARK = '#543118';

    const root = document.createElement('div');
    root.style.cssText = `
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${SLATE};
      color: ${CHALK};
      font-family: "Chalkboard SE", "Comic Sans MS", "PingFang SC", "KaiTi", sans-serif;
      user-select: none;
      -webkit-user-select: none;
      display: flex;
      flex-direction: column;
    `;
    container.appendChild(root);

    // Top chalkboard header
    const header = document.createElement('div');
    header.style.cssText = `
      position: relative;
      z-index: 4;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 18px;
      border-bottom: 1.5px dashed rgba(248, 250, 252, 0.25);
      background: rgba(24, 42, 34, 0.72);
      gap: 10px;
      flex-wrap: wrap;
    `;
    root.appendChild(header);

    const leftTitle = document.createElement('div');
    leftTitle.style.cssText = `display:flex;align-items:center;gap:12px;`;
    leftTitle.innerHTML = `
      <span style="font-size:19px;font-weight:800;letter-spacing:1.5px;color:${CHALK};text-shadow:0 0 6px rgba(248,250,252,0.28);">黑板数独大师</span>
      <span id="g012-stats" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:${YELLOW};opacity:0.95;"></span>
    `;
    header.appendChild(leftTitle);

    const diffBar = document.createElement('div');
    diffBar.style.cssText = `display:flex;align-items:center;gap:6px;flex-wrap:wrap;`;
    header.appendChild(diffBar);

    function makeChalkBtn(text, active = false) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = text;
      btn.style.cssText = `
        cursor: pointer;
        background: ${active ? 'rgba(253, 224, 71, 0.22)' : 'rgba(248, 250, 252, 0.06)'};
        color: ${active ? YELLOW : CHALK};
        border: 1.5px solid ${active ? YELLOW : 'rgba(248, 250, 252, 0.35)'};
        border-radius: 5px;
        padding: 4px 10px;
        font-size: 12px;
        font-weight: 700;
        font-family: inherit;
        transition: background 0.12s, border-color 0.12s, transform 0.08s;
      `;
      btn.addEventListener('mousedown', () => (btn.style.transform = 'scale(0.96)'));
      btn.addEventListener('mouseup', () => (btn.style.transform = ''));
      btn.addEventListener('mouseleave', () => (btn.style.transform = ''));
      return btn;
    }

    const diffBtns = {};
    for (const key of ['easy', 'medium', 'hard']) {
      const d = DIFFICULTIES[key];
      const b = makeChalkBtn(d.label, key === 'easy');
      b.onclick = () => {
        ctx.audio.sfx('click', 'wood');
        startNewGame(key);
      };
      diffBtns[key] = b;
      diffBar.appendChild(b);
    }

    const sep = document.createElement('span');
    sep.style.cssText = `width:1px;height:16px;background:rgba(248,250,252,0.22);margin:0 2px;`;
    diffBar.appendChild(sep);

    const noteBtn = makeChalkBtn('笔记: 关 [N]');
    const undoBtn = makeChalkBtn('撤销 [Z]');
    const eraseBtn = makeChalkBtn('黑板擦');
    const hintBtn = makeChalkBtn('提示');
    diffBar.append(noteBtn, undoBtn, eraseBtn, hintBtn);

    // Center canvas stage
    const stageWrap = document.createElement('div');
    stageWrap.style.cssText = `
      position: relative;
      flex: 1;
      min-height: 0;
      width: 100%;
      overflow: hidden;
    `;
    root.appendChild(stageWrap);

    const canvasObj = ctx.utils.createHiDPICanvas(stageWrap);
    const { canvas, ctx: g } = canvasObj;
    let cw = canvasObj.w;
    let ch = canvasObj.h;

    // Bottom Wooden Chalk Rail (Number Pad 1-9 + decorative chalk sticks)
    const ledge = document.createElement('div');
    ledge.style.cssText = `
      position: relative;
      z-index: 4;
      background: linear-gradient(180deg, ${WOOD} 0%, ${WOOD_DARK} 100%);
      border-top: 3px solid #9d6840;
      box-shadow: 0 -4px 12px rgba(0,0,0,0.35);
      padding: 7px 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      flex-wrap: wrap;
    `;
    root.appendChild(ledge);

    const numBtns = [];
    for (let d = 1; d <= 9; d++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = `
        cursor: pointer;
        width: 44px;
        height: 40px;
        border-radius: 5px;
        border: 1.5px solid rgba(248,250,252,0.45);
        background: rgba(32, 53, 43, 0.85);
        color: ${CHALK};
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        line-height: 1;
        font-family: inherit;
        transition: transform 0.08s, border-color 0.12s, opacity 0.15s;
      `;
      btn.innerHTML = `<span style="font-size:18px;font-weight:800;">${d}</span><span class="rem" style="font-size:10px;opacity:0.68;font-family:ui-monospace,monospace;">9</span>`;
      btn.onclick = () => inputDigit(d);
      ledge.appendChild(btn);
      numBtns.push(btn);
    }

    // Victory Chalk Overlay
    const winOverlay = document.createElement('div');
    winOverlay.style.cssText = `
      position: absolute;
      inset: 0;
      z-index: 20;
      background: rgba(18, 32, 26, 0.78);
      backdrop-filter: blur(2px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    `;
    stageWrap.appendChild(winOverlay);

    const statsEl = leftTitle.querySelector('#g012-stats');

    // Game State
    let difficulty = 'easy';
    let givens = Array(81).fill(0);
    let solution = Array(81).fill(0);
    let board = Array(81).fill(0);
    let notes = Array(81).fill(0); // 10-bit bitmask per cell
    let undoStack = [];
    let selected = 40;
    let noteMode = false;
    let mistakes = 0;
    let hintsUsed = 0;
    let won = false;
    let startTime = performance.now();
    let elapsedSec = 0;
    let dustParticles = [];
    let shakeTimer = 0;
    let pulseCell = -1;
    let pulseTimer = 0;

    // Geometry
    let geo = { x: 0, y: 0, size: 360, cell: 40 };

    function computeGeo() {
      const pad = 18;
      const maxSide = Math.min(cw - pad * 2, ch - pad * 2);
      const cell = Math.floor(ctx.utils.clamp(maxSide / 9, 26, 60));
      const size = cell * 9;
      geo = {
        x: Math.floor((cw - size) / 2),
        y: Math.floor((ch - size) / 2),
        size,
        cell,
      };
    }

    function spawnChalkDust(idx, color = CHALK, count = 10) {
      const r = (idx / 9) | 0;
      const c = idx % 9;
      const cx = geo.x + c * geo.cell + geo.cell / 2;
      const cy = geo.y + r * geo.cell + geo.cell / 2;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 18 + Math.random() * 65;
        dustParticles.push({
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + 12,
          r: 1.4 + Math.random() * 2.5,
          life: 0.45 + Math.random() * 0.4,
          maxLife: 0.85,
          color,
        });
      }
    }

    function getConflicts() {
      const conflict = new Uint8Array(81);
      // Rows
      for (let r = 0; r < 9; r++) {
        const seen = {};
        for (let c = 0; c < 9; c++) {
          const i = r * 9 + c;
          const v = board[i];
          if (!v) continue;
          if (seen[v] !== undefined) {
            conflict[i] = 1;
            conflict[seen[v]] = 1;
          } else seen[v] = i;
        }
      }
      // Cols
      for (let c = 0; c < 9; c++) {
        const seen = {};
        for (let r = 0; r < 9; r++) {
          const i = r * 9 + c;
          const v = board[i];
          if (!v) continue;
          if (seen[v] !== undefined) {
            conflict[i] = 1;
            conflict[seen[v]] = 1;
          } else seen[v] = i;
        }
      }
      // Boxes
      for (let b = 0; b < 9; b++) {
        const br = ((b / 3) | 0) * 3;
        const bc = (b % 3) * 3;
        const seen = {};
        for (let dr = 0; dr < 3; dr++) {
          for (let dc = 0; dc < 3; dc++) {
            const i = (br + dr) * 9 + (bc + dc);
            const v = board[i];
            if (!v) continue;
            if (seen[v] !== undefined) {
              conflict[i] = 1;
              conflict[seen[v]] = 1;
            } else seen[v] = i;
          }
        }
      }
      return conflict;
    }

    function updateNumberTray() {
      const counts = Array(10).fill(0);
      for (let i = 0; i < 81; i++) {
        if (board[i] >= 1 && board[i] <= 9) counts[board[i]]++;
      }
      for (let d = 1; d <= 9; d++) {
        const btn = numBtns[d - 1];
        const rem = Math.max(0, 9 - counts[d]);
        const remSpan = btn.querySelector('.rem');
        remSpan.textContent = rem === 0 ? '✓' : String(rem);
        btn.style.opacity = rem === 0 ? '0.45' : '1';
        btn.style.borderColor =
          selected >= 0 && board[selected] === d
            ? YELLOW
            : noteMode
              ? SKY
              : 'rgba(248,250,252,0.45)';
      }
    }

    function updateDiffButtons() {
      for (const k of Object.keys(diffBtns)) {
        const active = k === difficulty;
        diffBtns[k].style.background = active ? 'rgba(253, 224, 71, 0.22)' : 'rgba(248, 250, 252, 0.06)';
        diffBtns[k].style.color = active ? YELLOW : CHALK;
        diffBtns[k].style.borderColor = active ? YELLOW : 'rgba(248, 250, 252, 0.35)';
      }
    }

    function updateNoteBtn() {
      noteBtn.textContent = noteMode ? '笔记: 开 [N]' : '笔记: 关 [N]';
      noteBtn.style.background = noteMode ? 'rgba(125, 211, 252, 0.22)' : 'rgba(248, 250, 252, 0.06)';
      noteBtn.style.color = noteMode ? SKY : CHALK;
      noteBtn.style.borderColor = noteMode ? SKY : 'rgba(248, 250, 252, 0.35)';
      updateNumberTray();
    }

    function updateStatsUI() {
      const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const ss = String(Math.floor(elapsedSec % 60)).padStart(2, '0');
      const emptyCount = board.filter((v) => v === 0).length;
      statsEl.textContent = `${DIFFICULTIES[difficulty].label} · 剩余 ${emptyCount} 格 · 失误 ${mistakes} · ${mm}:${ss}`;
      ctx.setHudInfo(`${DIFFICULTIES[difficulty].label}数独 · 剩余 ${emptyCount} 格 · ${mm}:${ss}`);
    }

    function pushUndo() {
      undoStack.push({
        board: board.slice(),
        notes: notes.slice(),
        selected,
      });
      if (undoStack.length > 100) undoStack.shift();
    }

    function clearPeerNotes(idx, digit) {
      const r = (idx / 9) | 0;
      const c = idx % 9;
      const br = ((r / 3) | 0) * 3;
      const bc = ((c / 3) | 0) * 3;
      const bit = ~(1 << digit);
      for (let i = 0; i < 9; i++) {
        notes[r * 9 + i] &= bit;
        notes[i * 9 + c] &= bit;
      }
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          notes[(br + dr) * 9 + (bc + dc)] &= bit;
        }
      }
    }

    function checkWin() {
      if (won) return;
      for (let i = 0; i < 81; i++) {
        if (board[i] === 0) return;
      }
      const conflicts = getConflicts();
      for (let i = 0; i < 81; i++) {
        if (conflicts[i]) return;
      }
      won = true;
      ctx.audio.sfx('win', 'wood');
      const diffCfg = DIFFICULTIES[difficulty];
      const finalScore = Math.max(
        100,
        diffCfg.baseScore + Math.max(0, 400 - Math.floor(elapsedSec)) - mistakes * 35 - hintsUsed * 50
      );
      ctx.reportScore(finalScore);
      ctx.reportState('won');
      for (let i = 0; i < 12; i++) {
        spawnChalkDust(Math.floor(Math.random() * 81), YELLOW, 5);
      }
      showWinOverlay(finalScore);
    }

    function showWinOverlay(finalScore) {
      const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const ss = String(Math.floor(elapsedSec % 60)).padStart(2, '0');
      winOverlay.innerHTML = '';
      const box = document.createElement('div');
      box.style.cssText = `
        background: #22382e;
        border: 2.5px dashed ${YELLOW};
        border-radius: 10px;
        padding: 24px 30px;
        text-align: center;
        max-width: 360px;
        width: 100%;
        box-shadow: 0 12px 32px rgba(0,0,0,0.45);
      `;
      box.innerHTML = `
        <div style="font-size:32px;margin-bottom:4px;">★</div>
        <div style="font-size:24px;font-weight:900;color:${YELLOW};letter-spacing:2px;">满分黑板解答！</div>
        <div style="margin-top:10px;font-size:14px;color:${CHALK};line-height:1.7;">
          难度：<b>${DIFFICULTIES[difficulty].label}</b><br/>
          用时：<b>${mm}:${ss}</b> · 失误：<b>${mistakes}</b> · 提示：<b>${hintsUsed}</b><br/>
          本局得分：<b style="color:${YELLOW};font-size:18px;">${finalScore}</b>
        </div>
      `;
      const row = document.createElement('div');
      row.style.cssText = `display:flex;justify-content:center;gap:10px;margin-top:18px;`;
      const nextBtn = makeChalkBtn('再来一题', true);
      nextBtn.style.padding = '8px 18px';
      nextBtn.style.fontSize = '14px';
      nextBtn.onclick = () => {
        ctx.audio.sfx('click', 'wood');
        startNewGame(difficulty);
      };
      const harderKey = difficulty === 'easy' ? 'medium' : difficulty === 'medium' ? 'hard' : 'hard';
      const upBtn = makeChalkBtn(difficulty === 'hard' ? '挑战新大师题' : `挑战${DIFFICULTIES[harderKey].label}`);
      upBtn.style.padding = '8px 14px';
      upBtn.style.fontSize = '14px';
      upBtn.onclick = () => {
        ctx.audio.sfx('click', 'wood');
        startNewGame(harderKey);
      };
      row.append(nextBtn, upBtn);
      box.appendChild(row);
      winOverlay.appendChild(box);
      winOverlay.style.display = 'flex';
    }

    function inputDigit(d) {
      if (won || selected < 0 || givens[selected] !== 0) return;
      if (noteMode) {
        pushUndo();
        if (board[selected] !== 0) board[selected] = 0;
        notes[selected] ^= 1 << d;
        ctx.audio.playTone(620 + d * 25, 0.045, 'triangle', 0.06, 560);
        updateNumberTray();
        return;
      }

      if (board[selected] === d) return;
      pushUndo();
      board[selected] = d;
      notes[selected] = 0;
      pulseCell = selected;
      pulseTimer = 0.25;

      const conflicts = getConflicts();
      if (conflicts[selected] || d !== solution[selected]) {
        if (conflicts[selected]) {
          mistakes++;
          shakeTimer = 0.25;
          ctx.audio.sfx('error', 'wood');
          spawnChalkDust(selected, CORAL, 10);
        } else {
          // Non-conflicting but wrong guess: allow player to reason without spoiling, soft chalk tap
          ctx.audio.sfx('click', 'wood');
          spawnChalkDust(selected, CHALK, 6);
        }
      } else {
        clearPeerNotes(selected, d);
        ctx.audio.playTone(420 + d * 32, 0.06, 'sine', 0.09, 480 + d * 32);
        spawnChalkDust(selected, YELLOW, 7);
      }

      updateNumberTray();
      updateStatsUI();
      checkWin();
    }

    function eraseSelected() {
      if (won || selected < 0 || givens[selected] !== 0) return;
      if (board[selected] === 0 && notes[selected] === 0) return;
      pushUndo();
      board[selected] = 0;
      notes[selected] = 0;
      ctx.audio.playNoise(0.08, 0.07, 800, 2600);
      spawnChalkDust(selected, CHALK, 14);
      updateNumberTray();
      updateStatsUI();
    }

    function useHint() {
      if (won) return;
      let target = -1;
      if (selected >= 0 && givens[selected] === 0 && board[selected] !== solution[selected]) {
        target = selected;
      } else {
        const candidates = [];
        for (let i = 0; i < 81; i++) {
          if (givens[i] === 0 && board[i] !== solution[i]) candidates.push(i);
        }
        if (candidates.length) {
          target = candidates[Math.floor(Math.random() * candidates.length)];
        }
      }
      if (target === -1) return;
      pushUndo();
      selected = target;
      board[target] = solution[target];
      notes[target] = 0;
      clearPeerNotes(target, solution[target]);
      hintsUsed++;
      pulseCell = target;
      pulseTimer = 0.35;
      ctx.audio.sfx('bell', 'wood');
      spawnChalkDust(target, YELLOW, 16);
      updateNumberTray();
      updateStatsUI();
      checkWin();
    }

    function startNewGame(diffKey) {
      difficulty = diffKey;
      const { puzzle, solution: sol } = generateUniqueSudoku(DIFFICULTIES[difficulty].targetGivens);
      givens = puzzle.slice();
      board = puzzle.slice();
      solution = sol;
      notes = Array(81).fill(0);
      undoStack = [];
      mistakes = 0;
      hintsUsed = 0;
      won = false;
      startTime = performance.now();
      elapsedSec = 0;
      winOverlay.style.display = 'none';
      // Select first empty cell
      selected = board.findIndex((v) => v === 0);
      if (selected < 0) selected = 40;
      updateDiffButtons();
      updateNoteBtn();
      updateNumberTray();
      updateStatsUI();
      ctx.reportState('playing');
    }

    // Toolbar events
    noteBtn.onclick = () => {
      noteMode = !noteMode;
      updateNoteBtn();
      ctx.audio.sfx('click', 'wood');
    };
    undoBtn.onclick = () => {
      if (won || !undoStack.length) return;
      const snap = undoStack.pop();
      board = snap.board;
      notes = snap.notes;
      selected = snap.selected;
      ctx.audio.sfx('click', 'wood');
      updateNumberTray();
      updateStatsUI();
    };
    eraseBtn.onclick = eraseSelected;
    hintBtn.onclick = useHint;

    // Pointer interaction on canvas
    const onPointerDown = (e) => {
      if (won) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const c = Math.floor((mx - geo.x) / geo.cell);
      const r = Math.floor((my - geo.y) / geo.cell);
      if (r >= 0 && r < 9 && c >= 0 && c < 9) {
        selected = r * 9 + c;
        ctx.audio.playTone(360, 0.03, 'sine', 0.05, 400);
        updateNumberTray();
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    // Keyboard controls
    ctx.onKey((e) => {
      if (won) return;
      const k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) {
        e.preventDefault();
      }
      const r = (selected / 9) | 0;
      const c = selected % 9;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        selected = ((r + 8) % 9) * 9 + c;
        updateNumberTray();
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        selected = ((r + 1) % 9) * 9 + c;
        updateNumberTray();
      } else if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        selected = r * 9 + ((c + 8) % 9);
        updateNumberTray();
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        selected = r * 9 + ((c + 1) % 9);
        updateNumberTray();
      } else if (k >= '1' && k <= '9') {
        inputDigit(Number(k));
      } else if (k === 'Backspace' || k === 'Delete' || k === '0') {
        e.preventDefault();
        eraseSelected();
      } else if (k === 'n' || k === 'N' || k === ' ') {
        noteMode = !noteMode;
        updateNoteBtn();
        ctx.audio.sfx('click', 'wood');
      } else if (k === 'z' || k === 'Z') {
        undoBtn.click();
      }
    });

    ctx.onResize(() => {
      const s = canvasObj.resize();
      cw = s.w;
      ch = s.h;
      computeGeo();
    });

    // Draw slightly organic chalk line
    function drawChalkLine(x1, y1, x2, y2, width, alpha = 0.85, color = CHALK) {
      g.save();
      g.strokeStyle = color;
      g.globalAlpha = alpha;
      g.lineWidth = width;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
      g.globalAlpha = alpha * 0.32;
      g.lineWidth = width + 1.4;
      g.beginPath();
      g.moveTo(x1 + 0.6, y1 + 0.5);
      g.lineTo(x2 - 0.5, y2 - 0.4);
      g.stroke();
      g.restore();
    }

    computeGeo();
    startNewGame('easy');

    // Main Render Loop
    ctx.raf((dt) => {
      if (!won) elapsedSec = (performance.now() - startTime) / 1000;
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (pulseTimer > 0) pulseTimer = Math.max(0, pulseTimer - dt);
      updateStatsUI();

      // Chalkboard textured background
      ctx.styles.drawChalkboard(g, cw, ch);

      // Subtle eraser smudge clouds on chalkboard corners
      g.save();
      const smudge = g.createRadialGradient(cw * 0.14, ch * 0.25, 10, cw * 0.14, ch * 0.25, 140);
      smudge.addColorStop(0, 'rgba(248,250,252,0.045)');
      smudge.addColorStop(1, 'rgba(248,250,252,0)');
      g.fillStyle = smudge;
      g.fillRect(0, 0, cw, ch);
      g.restore();

      // Sideboard chalk doodle hints (only on wider viewports)
      if (cw > geo.size + 210) {
        g.save();
        g.fillStyle = 'rgba(248, 250, 252, 0.35)';
        g.font = '600 13px "Chalkboard SE", "PingFang SC", sans-serif';
        g.textAlign = 'left';
        const lx = 22;
        g.fillText('课堂小贴士:', lx, geo.y + 22);
        g.font = '500 12px "Chalkboard SE", "PingFang SC", sans-serif';
        g.fillText('• 点击或方向键选格', lx, geo.y + 46);
        g.fillText('• 数字键 1-9 填写', lx, geo.y + 68);
        g.fillText('• N / 空格 切换笔记', lx, geo.y + 90);
        g.fillText('• Z 撤销 · Del 擦除', lx, geo.y + 112);
        g.fillStyle = 'rgba(253, 224, 71, 0.45)';
        g.fillText('★ 每题保证唯一解', lx, geo.y + 144);
        g.restore();
      }

      const shakeX = shakeTimer > 0 ? Math.sin(shakeTimer * 70) * 4 : 0;
      const bx = geo.x + shakeX;
      const by = geo.y;
      const cell = geo.cell;
      const selR = (selected / 9) | 0;
      const selC = selected % 9;
      const selBox = boxIndex(selR, selC);
      const selVal = selected >= 0 ? board[selected] : 0;
      const conflicts = getConflicts();

      // Highlight peer row/col/box & same number
      for (let i = 0; i < 81; i++) {
        const r = (i / 9) | 0;
        const c = i % 9;
        const x = bx + c * cell;
        const y = by + r * cell;
        const isSel = i === selected;
        const isPeer = r === selR || c === selC || boxIndex(r, c) === selBox;
        const isSameNum = selVal !== 0 && board[i] === selVal && !isSel;

        if (isSel) {
          g.fillStyle = 'rgba(253, 224, 71, 0.22)';
          g.fillRect(x, y, cell, cell);
        } else if (isSameNum) {
          g.fillStyle = 'rgba(253, 224, 71, 0.13)';
          g.fillRect(x, y, cell, cell);
        } else if (isPeer) {
          g.fillStyle = 'rgba(248, 250, 252, 0.055)';
          g.fillRect(x, y, cell, cell);
        }

        if (conflicts[i]) {
          g.fillStyle = 'rgba(251, 113, 133, 0.22)';
          g.fillRect(x, y, cell, cell);
        }
      }

      // Draw Grid Lines
      for (let i = 0; i <= 9; i++) {
        const major = i % 3 === 0;
        const lx = bx + i * cell;
        const ly = by + i * cell;
        drawChalkLine(lx, by, lx, by + geo.size, major ? 2.6 : 1, major ? 0.9 : 0.28, CHALK);
        drawChalkLine(bx, ly, bx + geo.size, ly, major ? 2.6 : 1, major ? 0.9 : 0.28, CHALK);
      }

      // Selected Cell Chalk Border
      if (selected >= 0) {
        g.save();
        g.strokeStyle = noteMode ? SKY : YELLOW;
        g.lineWidth = 2.6;
        g.strokeRect(bx + selC * cell + 1.5, by + selR * cell + 1.5, cell - 3, cell - 3);
        g.restore();
      }

      // Draw Numbers & Pencil Notes
      const mainFont = Math.floor(cell * 0.56);
      const noteFont = Math.max(9, Math.floor(cell * 0.24));
      g.textAlign = 'center';
      g.textBaseline = 'middle';

      for (let i = 0; i < 81; i++) {
        const r = (i / 9) | 0;
        const c = i % 9;
        const cx = bx + c * cell + cell / 2;
        const cy = by + r * cell + cell / 2;
        const val = board[i];

        if (val !== 0) {
          const isGiven = givens[i] !== 0;
          const isConflict = conflicts[i] === 1;
          const scale = i === pulseCell && pulseTimer > 0 ? 1 + Math.sin((pulseTimer / 0.25) * Math.PI) * 0.22 : 1;

          g.save();
          g.translate(cx, cy + 1);
          g.scale(scale, scale);
          g.font = `${isGiven ? '800' : '700'} ${mainFont}px "Chalkboard SE", "Comic Sans MS", "PingFang SC", sans-serif`;
          g.fillStyle = isConflict ? CORAL : isGiven ? CHALK : YELLOW;
          g.shadowColor = isConflict ? 'rgba(251,113,133,0.4)' : 'rgba(248,250,252,0.22)';
          g.shadowBlur = 4;
          g.fillText(String(val), 0, 0);

          // Red chalk circle on conflict
          if (isConflict) {
            g.strokeStyle = CORAL;
            g.lineWidth = 1.8;
            g.beginPath();
            g.arc(0, -1, cell * 0.36, 0, Math.PI * 2);
            g.stroke();
          }
          g.restore();
        } else if (notes[i] !== 0) {
          // 3x3 Chalk Pencil Notes
          g.font = `600 ${noteFont}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          g.fillStyle = 'rgba(186, 230, 253, 0.85)';
          const sub = cell / 3;
          for (let d = 1; d <= 9; d++) {
            if (!(notes[i] & (1 << d))) continue;
            const nr = ((d - 1) / 3) | 0;
            const nc = (d - 1) % 3;
            const nx = bx + c * cell + nc * sub + sub / 2;
            const ny = by + r * cell + nr * sub + sub / 2 + 0.5;
            g.fillText(String(d), nx, ny);
          }
        }
      }

      // Chalk dust particles
      for (let i = dustParticles.length - 1; i >= 0; i--) {
        const p = dustParticles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) {
          dustParticles.splice(i, 1);
          continue;
        }
        g.globalAlpha = Math.max(0, (p.life / p.maxLife) * 0.75);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
      }
    });

    return {
      restart() {
        startNewGame(difficulty);
      },
      destroy() {
        root.remove();
      },
    };
  },
};
