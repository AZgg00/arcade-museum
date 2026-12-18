// g020 — 新闻纸数回圈 (Broadsheet Slitherlink)
// 复古英伦报纸风格：沿格线连出唯一闭合回路，使每个数字周围的边数精确匹配

export default {
  id: 'g020',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;user-select:none;background:#ece8df;font-family:"Songti SC","Noto Serif SC","Times New Roman",Georgia,serif;';

    const hi = ctx.utils.createHiDPICanvas(container);
    let { canvas, ctx: g, w, h } = hi;

    // 10 curated issues of escalating size & winding complexity (seeded simply-connected regions)
    const ISSUES = [
      { title: '第Ⅰ版 · 4×4 入门早报', r: 4, c: 4, seed: 20011, clueRate: 0.68 },
      { title: '第Ⅱ版 · 4×4 舰队街', r: 4, c: 4, seed: 20047, clueRate: 0.60 },
      { title: '第Ⅲ版 · 5×5 泰晤士晨刊', r: 5, c: 5, seed: 20103, clueRate: 0.62 },
      { title: '第Ⅳ版 · 5×5 雾都回廊', r: 5, c: 5, seed: 20189, clueRate: 0.55 },
      { title: '第Ⅴ版 · 5×5 贝克街', r: 5, c: 5, seed: 20261, clueRate: 0.50 },
      { title: '第Ⅵ版 · 6×6 钟楼晚报', r: 6, c: 6, seed: 20353, clueRate: 0.58 },
      { title: '第Ⅶ版 · 6×6 绅士俱乐部', r: 6, c: 6, seed: 20477, clueRate: 0.52 },
      { title: '第Ⅷ版 · 6×6 皇家邮报', r: 6, c: 6, seed: 20599, clueRate: 0.48 },
      { title: '第Ⅸ版 · 7×7 周日特刊', r: 7, c: 7, seed: 20719, clueRate: 0.54 },
      { title: '第Ⅹ版 · 7×7 典藏号外', r: 7, c: 7, seed: 20887, clueRate: 0.49 },
    ];

    // Check if cell mask forms a single simple closed loop (4-connected, no holes, no pinch vertices)
    function isSimpleRegion(mask, R, C) {
      let count = 0, sr = -1, sc = -1;
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          if (mask[r][c]) { count++; if (sr < 0) { sr = r; sc = c; } }
        }
      }
      if (count < 2) return false;
      // 1. Inside 4-connected
      const vis = Array.from({ length: R }, () => Array(C).fill(false));
      const q = [[sr, sc]];
      vis[sr][sc] = true;
      let seen = 0;
      while (q.length) {
        const [r, c] = q.pop();
        seen++;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < R && nc >= 0 && nc < C && mask[nr][nc] && !vis[nr][nc]) {
            vis[nr][nc] = true;
            q.push([nr, nc]);
          }
        }
      }
      if (seen !== count) return false;

      // 2. Outside (+1 border padding) 4-connected (no holes)
      const PR = R + 2, PC = C + 2;
      const ovis = Array.from({ length: PR }, () => Array(PC).fill(false));
      const oq = [[0, 0]];
      ovis[0][0] = true;
      let oseen = 0;
      while (oq.length) {
        const [r, c] = oq.pop();
        oseen++;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nr >= PR || nc < 0 || nc >= PC || ovis[nr][nc]) continue;
          const inside = nr >= 1 && nr <= R && nc >= 1 && nc <= C && mask[nr - 1][nc - 1];
          if (!inside) { ovis[nr][nc] = true; oq.push([nr, nc]); }
        }
      }
      if (oseen !== PR * PC - count) return false;

      // 3. No checkerboard pinch vertices
      const at = (r, c) => (r >= 0 && r < R && c >= 0 && c < C) ? (mask[r][c] ? 1 : 0) : 0;
      for (let r = 0; r <= R; r++) {
        for (let c = 0; c <= C; c++) {
          const a = at(r - 1, c - 1), b = at(r - 1, c), d = at(r, c - 1), e = at(r, c);
          if ((a === e && b === d) && a !== b) return false;
        }
      }
      return true;
    }

    function buildPuzzle(R, C, seed, clueRate) {
      const rng = ctx.utils.createSeededRng(seed);
      const mask = Array.from({ length: R }, () => Array(C).fill(false));
      const sr = Math.floor(rng() * R), sc = Math.floor(rng() * C);
      mask[sr][sc] = true;
      const target = Math.floor(R * C * (0.42 + rng() * 0.16));
      let cur = 1;

      // Grow winding simply-connected polyomino (prefer cells with 1 neighbor for twists)
      for (let step = 0; step < R * C * 14 && cur < target; step++) {
        const cands = [];
        for (let r = 0; r < R; r++) {
          for (let c = 0; c < C; c++) {
            if (mask[r][c]) continue;
            let nb = 0;
            if (r > 0 && mask[r - 1][c]) nb++;
            if (r + 1 < R && mask[r + 1][c]) nb++;
            if (c > 0 && mask[r][c - 1]) nb++;
            if (c + 1 < C && mask[r][c + 1]) nb++;
            if (nb === 0) continue;
            mask[r][c] = true;
            if (isSimpleRegion(mask, R, C)) {
              // Favor single-neighbor extensions for interesting snakes & corners
              const weight = nb === 1 ? 5 : (nb === 2 ? 2 : 1);
              for (let k = 0; k < weight; k++) cands.push([r, c]);
            }
            mask[r][c] = false;
          }
        }
        if (!cands.length) break;
        const [pr, pc] = cands[Math.floor(rng() * cands.length)];
        mask[pr][pc] = true;
        cur++;
      }

      // Derive exact solution edges
      const solH = Array.from({ length: R + 1 }, (_, r) =>
        Array.from({ length: C }, (_, c) => {
          const top = r > 0 ? mask[r - 1][c] : false;
          const bot = r < R ? mask[r][c] : false;
          return top !== bot ? 1 : 0;
        })
      );
      const solV = Array.from({ length: R }, (_, r) =>
        Array.from({ length: C + 1 }, (_, c) => {
          const left = c > 0 ? mask[r][c - 1] : false;
          const right = c < C ? mask[r][c] : false;
          return left !== right ? 1 : 0;
        })
      );

      // Compute full cell clue counts, then reveal structured subset
      const fullClues = Array.from({ length: R }, (_, r) =>
        Array.from({ length: C }, (_, c) => solH[r][c] + solH[r + 1][c] + solV[r][c] + solV[r][c + 1])
      );
      const clues = Array.from({ length: R }, (_, r) =>
        Array.from({ length: C }, (_, c) => {
          const val = fullClues[r][c];
          const boost = val === 3 ? 0.24 : (val === 0 ? 0.16 : (val === 2 ? -0.05 : 0));
          return rng() < ctx.utils.clamp(clueRate + boost, 0.35, 0.88) ? val : null;
        })
      );
      // Ensure every row & column has at least one clue
      for (let r = 0; r < R; r++) {
        if (clues[r].every(v => v === null)) {
          const c = Math.floor(rng() * C);
          clues[r][c] = fullClues[r][c];
        }
      }
      return { R, C, mask, solH, solV, clues };
    }

    // Game state
    let issueIdx = 0;
    let extraSeed = 1;
    let puzzle = null;
    let hEdges = []; // 0=empty, 1=line, 2=cross
    let vEdges = [];
    let undoStack = [];
    let solved = false;
    let solvedMask = null;
    let elapsed = 0;
    let hintsUsed = 0;
    let totalScore = 0;
    let hoverEdge = null;
    let hintEdge = null;
    let dragMode = null; // null | { targetState }
    let paintedThisDrag = new Set();
    let stampScale = 0;

    // Noise pattern for vintage newsprint
    let paperPat = null;
    function getNewsprintPattern() {
      if (paperPat) return paperPat;
      const off = document.createElement('canvas');
      off.width = 96; off.height = 96;
      const og = off.getContext('2d');
      og.fillStyle = '#ece8df';
      og.fillRect(0, 0, 96, 96);
      const rng = ctx.utils.createSeededRng(1894);
      for (let i = 0; i < 650; i++) {
        og.fillStyle = rng() > 0.5 ? 'rgba(30,30,30,0.038)' : 'rgba(120,105,82,0.045)';
        og.fillRect(Math.floor(rng() * 96), Math.floor(rng() * 96), 1 + (rng() > 0.8 ? 1 : 0), 1);
      }
      paperPat = g.createPattern(off, 'repeat');
      return paperPat;
    }

    // Editorial top toolbar
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:flex;gap:6px;align-items:center;padding:5px 10px;background:rgba(236,232,223,0.95);border-top:2px solid #1e1e1e;border-bottom:2px solid #1e1e1e;border-left:1px solid #1e1e1e;border-right:1px solid #1e1e1e;z-index:10;font-size:12px;color:#1e1e1e;flex-wrap:wrap;justify-content:center;';
    container.appendChild(bar);

    const mkBtn = (txt, fn, accent = false) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = `cursor:pointer;font-family:inherit;font-size:12px;padding:3px 9px;border:1px solid ${accent ? '#8b1e1e' : '#1e1e1e'};background:${accent ? '#8b1e1e' : '#f4f0e8'};color:${accent ? '#ece8df' : '#1e1e1e'};font-weight:700;letter-spacing:0.04em;`;
      b.addEventListener('click', fn);
      bar.appendChild(b);
      return b;
    };

    const prevBtn = mkBtn('‹ 上版', () => loadIssue(Math.max(0, issueIdx - 1)));
    const nextBtn = mkBtn('下版 ›', () => loadIssue(issueIdx + 1));
    mkBtn('撤销 (Z)', undo);
    mkBtn('提示 (H)', triggerHint);
    mkBtn('清空', clearBoard);
    mkBtn('随机号外', () => { extraSeed++; loadIssue(ISSUES.length + extraSeed); });
    const solveNextBtn = mkBtn('下一版 →', () => loadIssue(issueIdx + 1), true);
    solveNextBtn.style.display = 'none';

    function loadIssue(idx) {
      issueIdx = idx;
      let spec;
      if (idx < ISSUES.length) {
        spec = ISSUES[idx];
      } else {
        const size = 5 + (idx % 3);
        spec = { title: `号外第${idx - ISSUES.length + 1}期 · ${size}×${size}`, r: size, c: size, seed: 31000 + idx * 131, clueRate: 0.54 };
      }
      puzzle = buildPuzzle(spec.r, spec.c, spec.seed, spec.clueRate);
      puzzle.title = spec.title;
      hEdges = Array.from({ length: puzzle.R + 1 }, () => Array(puzzle.C).fill(0));
      vEdges = Array.from({ length: puzzle.R }, () => Array(puzzle.C + 1).fill(0));
      undoStack = [];
      solved = false;
      solvedMask = null;
      elapsed = 0;
      hintsUsed = 0;
      hintEdge = null;
      stampScale = 0;
      solveNextBtn.style.display = 'none';
      prevBtn.disabled = idx === 0;
      prevBtn.style.opacity = idx === 0 ? '0.4' : '1';
      updateHud();
    }

    function clearBoard() {
      if (!puzzle || solved) return;
      hEdges = Array.from({ length: puzzle.R + 1 }, () => Array(puzzle.C).fill(0));
      vEdges = Array.from({ length: puzzle.R }, () => Array(puzzle.C + 1).fill(0));
      undoStack = [];
      ctx.audio.sfx('click', 'paper');
      updateHud();
    }

    function getEdge(e) {
      return e.t === 'h' ? hEdges[e.r][e.c] : vEdges[e.r][e.c];
    }

    function setEdge(e, val, recordUndo = true) {
      const prev = getEdge(e);
      if (prev === val) return;
      if (recordUndo) undoStack.push({ t: e.t, r: e.r, c: e.c, prev });
      if (e.t === 'h') hEdges[e.r][e.c] = val;
      else vEdges[e.r][e.c] = val;
      if (val === 1) ctx.audio.sfx('click', 'ink');
      else ctx.audio.sfx('click', 'paper');
      checkSolution();
      updateHud();
    }

    function undo() {
      if (solved || !undoStack.length) return;
      const last = undoStack.pop();
      if (last.t === 'h') hEdges[last.r][last.c] = last.prev;
      else vEdges[last.r][last.c] = last.prev;
      ctx.audio.sfx('click', 'paper');
      updateHud();
    }

    function triggerHint() {
      if (solved || !puzzle) return;
      const { R, C, solH, solV } = puzzle;
      const wrongs = [];
      const missing = [];
      for (let r = 0; r <= R; r++) {
        for (let c = 0; c < C; c++) {
          if (hEdges[r][c] === 1 && solH[r][c] === 0) wrongs.push({ t: 'h', r, c, want: 2 });
          else if (hEdges[r][c] !== 1 && solH[r][c] === 1) missing.push({ t: 'h', r, c, want: 1 });
        }
      }
      for (let r = 0; r < R; r++) {
        for (let c = 0; c <= C; c++) {
          if (vEdges[r][c] === 1 && solV[r][c] === 0) wrongs.push({ t: 'v', r, c, want: 2 });
          else if (vEdges[r][c] !== 1 && solV[r][c] === 1) missing.push({ t: 'v', r, c, want: 1 });
        }
      }
      const pick = wrongs[0] || missing[0];
      if (!pick) return;
      hintsUsed++;
      setEdge(pick, pick.want, true);
      hintEdge = { ...pick, timer: 1.4 };
    }

    function cellEdgeStats(r, c) {
      const edges = [hEdges[r][c], hEdges[r + 1][c], vEdges[r][c], vEdges[r][c + 1]];
      let on = 0, cross = 0;
      for (const s of edges) { if (s === 1) on++; else if (s === 2) cross++; }
      return { on, cross };
    }

    function vertexDegree(r, c) {
      const { R, C } = puzzle;
      let d = 0;
      if (c > 0 && hEdges[r][c - 1] === 1) d++;
      if (c < C && hEdges[r][c] === 1) d++;
      if (r > 0 && vEdges[r - 1][c] === 1) d++;
      if (r < R && vEdges[r][c] === 1) d++;
      return d;
    }

    // Flood-fill interior cells of a valid closed loop for vintage halftone highlight
    function computeLoopInterior() {
      const { R, C } = puzzle;
      const PR = R + 2, PC = C + 2;
      const out = Array.from({ length: PR }, () => Array(PC).fill(false));
      const q = [[0, 0]];
      out[0][0] = true;
      while (q.length) {
        const [r, c] = q.pop();
        const tryGo = (nr, nc, blocked) => {
          if (nr < 0 || nr >= PR || nc < 0 || nc >= PC || out[nr][nc] || blocked) return;
          out[nr][nc] = true;
          q.push([nr, nc]);
        };
        // Check wall between (r,c) and neighbor in padded coordinates (grid cell (gr,gc) is (gr+1,gc+1))
        const upWall = r >= 1 && r <= R + 1 && c >= 1 && c <= C && hEdges[r - 1][c - 1] === 1;
        const dnWall = r >= 0 && r <= R && c >= 1 && c <= C && hEdges[r][c - 1] === 1;
        const ltWall = c >= 1 && c <= C + 1 && r >= 1 && r <= R && vEdges[r - 1][c - 1] === 1;
        const rtWall = c >= 0 && c <= C && r >= 1 && r <= R && vEdges[r - 1][c] === 1;
        tryGo(r - 1, c, upWall);
        tryGo(r + 1, c, dnWall);
        tryGo(r, c - 1, ltWall);
        tryGo(r, c + 1, rtWall);
      }
      return Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => !out[r + 1][c + 1]));
    }

    function checkSolution() {
      if (solved || !puzzle) return;
      const { R, C, clues } = puzzle;
      // 1. All clues satisfied
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          if (clues[r][c] !== null && cellEdgeStats(r, c).on !== clues[r][c]) return;
        }
      }
      // 2. All vertices have degree 0 or 2, collect adjacency
      const adj = new Map();
      let totalEdges = 0;
      const key = (r, c) => r * (C + 1) + c;
      const addAdj = (u, v) => {
        if (!adj.has(u)) adj.set(u, []);
        adj.get(u).push(v);
      };
      for (let r = 0; r <= R; r++) {
        for (let c = 0; c < C; c++) {
          if (hEdges[r][c] === 1) {
            totalEdges++;
            const u = key(r, c), v = key(r, c + 1);
            addAdj(u, v); addAdj(v, u);
          }
        }
      }
      for (let r = 0; r < R; r++) {
        for (let c = 0; c <= C; c++) {
          if (vEdges[r][c] === 1) {
            totalEdges++;
            const u = key(r, c), v = key(r + 1, c);
            addAdj(u, v); addAdj(v, u);
          }
        }
      }
      if (totalEdges < 4) return;
      for (const nbs of adj.values()) {
        if (nbs.length !== 2) return;
      }
      // 3. Single connected component
      const start = adj.keys().next().value;
      const vis = new Set([start]);
      const stack = [start];
      while (stack.length) {
        const u = stack.pop();
        for (const v of adj.get(u)) {
          if (!vis.has(v)) { vis.add(v); stack.push(v); }
        }
      }
      if (vis.size !== adj.size) return;

      // Solved!
      solved = true;
      solvedMask = computeLoopInterior();
      stampScale = 0.01;
      const base = 600 + puzzle.R * 120;
      const timePen = Math.floor(elapsed) * 2;
      const pts = Math.max(200, base - timePen - hintsUsed * 140);
      totalScore += pts;
      ctx.reportScore(totalScore);
      if (issueIdx === ISSUES.length - 1) ctx.reportState('won');
      ctx.audio.sfx('win');
      solveNextBtn.style.display = 'inline-block';
      updateHud();
    }

    function updateHud() {
      if (!puzzle) return;
      const m = Math.floor(elapsed / 60);
      const s = Math.floor(elapsed % 60).toString().padStart(2, '0');
      ctx.setHudInfo(`${puzzle.title} | 用时 ${m}:${s} | 积分 ${totalScore} | 左键画线/标叉 · 右键标叉`);
    }

    // Board geometry
    function getBoardGeom() {
      const topPad = 94;
      const botPad = 56;
      const availW = Math.max(180, w - 52);
      const availH = Math.max(180, h - topPad - botPad);
      const cell = Math.floor(Math.min(availW / puzzle.C, availH / puzzle.R, 68));
      const bw = cell * puzzle.C;
      const bh = cell * puzzle.R;
      const x0 = Math.floor((w - bw) / 2);
      const y0 = Math.floor(topPad + (availH - bh) / 2);
      return { x0, y0, cell, bw, bh };
    }

    function hitEdge(px, py) {
      const { x0, y0, cell } = getBoardGeom();
      const tol = Math.max(10, cell * 0.24);
      let best = null, bestD = tol;
      // Horizontal edges
      for (let r = 0; r <= puzzle.R; r++) {
        const ey = y0 + r * cell;
        if (Math.abs(py - ey) > tol) continue;
        for (let c = 0; c < puzzle.C; c++) {
          const ex1 = x0 + c * cell + cell * 0.14;
          const ex2 = x0 + (c + 1) * cell - cell * 0.14;
          if (px >= ex1 && px <= ex2) {
            const d = Math.abs(py - ey);
            if (d < bestD) { bestD = d; best = { t: 'h', r, c }; }
          }
        }
      }
      // Vertical edges
      for (let r = 0; r < puzzle.R; r++) {
        const ey1 = y0 + r * cell + cell * 0.14;
        const ey2 = y0 + (r + 1) * cell - cell * 0.14;
        if (py < ey1 || py > ey2) continue;
        for (let c = 0; c <= puzzle.C; c++) {
          const ex = x0 + c * cell;
          const d = Math.abs(px - ex);
          if (d < bestD) { bestD = d; best = { t: 'v', r, c }; }
        }
      }
      return best;
    }

    function canvasPt(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onDown = (e) => {
      if (solved) return;
      const pt = canvasPt(e);
      const hit = hitEdge(pt.x, pt.y);
      if (!hit) return;
      const cur = getEdge(hit);
      let next;
      if (e.button === 2) {
        next = cur === 2 ? 0 : 2;
      } else {
        // Cycle empty -> ink line -> crimson X -> empty
        next = (cur + 1) % 3;
      }
      dragMode = { targetState: next };
      paintedThisDrag = new Set([`${hit.t}:${hit.r}:${hit.c}`]);
      setEdge(hit, next, true);
    };

    const onMove = (e) => {
      const pt = canvasPt(e);
      const hit = hitEdge(pt.x, pt.y);
      hoverEdge = hit;
      canvas.style.cursor = hit && !solved ? 'pointer' : 'default';
      if (dragMode && hit && !solved) {
        const k = `${hit.t}:${hit.r}:${hit.c}`;
        if (!paintedThisDrag.has(k)) {
          paintedThisDrag.add(k);
          setEdge(hit, dragMode.targetState, true);
        }
      }
    };

    const onUp = () => { dragMode = null; paintedThisDrag.clear(); };
    const onCtx = (e) => e.preventDefault();

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    canvas.addEventListener('contextmenu', onCtx);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('contextmenu', onCtx);
    });

    ctx.onKey((e) => {
      if (e.key === 'z' || e.key === 'Z') undo();
      else if (e.key === 'h' || e.key === 'H') triggerHint();
      else if (e.key === 'r' || e.key === 'R') clearBoard();
      else if (e.key === 'Enter' && solved) loadIssue(issueIdx + 1);
    });

    ctx.onResize(() => { ({ w, h } = hi.resize()); });

    function drawBroadsheetHeader() {
      const pat = getNewsprintPattern();
      g.fillStyle = pat || '#ece8df';
      g.fillRect(0, 0, w, h);

      // Newspaper page margins & double rules
      const pad = 14;
      g.strokeStyle = '#1e1e1e';
      g.lineWidth = 2.2;
      g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
      g.lineWidth = 0.8;
      g.strokeRect(pad + 4, pad + 4, w - (pad + 4) * 2, h - (pad + 4) * 2);

      // Masthead
      g.fillStyle = '#1e1e1e';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold ${w < 460 ? 18 : 23}px "Times New Roman", "Songti SC", Georgia, serif`;
      g.fillText('THE LONDON LOGIC CHRONICLE', w / 2, 36);

      // Thin-thick editorial separator rules
      g.strokeStyle = '#1e1e1e';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(26, 52); g.lineTo(w - 26, 52); g.stroke();
      g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(26, 55); g.lineTo(w - 26, 55); g.stroke();

      // Subhead row
      g.font = 'bold 11px "Songti SC", Georgia, serif';
      g.fillStyle = '#8b1e1e';
      g.textAlign = 'left';
      g.fillText(`No. ${1894 + issueIdx} · 伦敦逻辑日报`, 30, 68);
      g.fillStyle = '#1e1e1e';
      g.textAlign = 'center';
      g.fillText(puzzle.title, w / 2, 68);
      g.textAlign = 'right';
      const mm = Math.floor(elapsed / 60);
      const ss = Math.floor(elapsed % 60).toString().padStart(2, '0');
      g.fillText(`计时 ${mm}:${ss}`, w - 30, 68);

      g.strokeStyle = 'rgba(30,30,30,0.45)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(26, 79); g.lineTo(w - 26, 79); g.stroke();

      // Subtle newspaper filler columns on wide viewports
      const geom = getBoardGeom();
      if (geom.x0 > 130) {
        g.save();
        g.fillStyle = 'rgba(30,30,30,0.16)';
        const colW = Math.min(92, geom.x0 - 44);
        for (const sx of [28, w - 28 - colW]) {
          g.fillRect(sx, geom.y0, colW, 3);
          for (let y = geom.y0 + 12; y < geom.y0 + geom.bh - 8; y += 11) {
            const len = ((y * 37) % 5 === 0) ? colW * 0.65 : colW;
            g.fillRect(sx, y, len, 2);
          }
        }
        g.restore();
      }
    }

    function drawBoard(t) {
      const { x0, y0, cell, bw, bh } = getBoardGeom();
      const { R, C, clues } = puzzle;

      // Subtle newsprint frame behind puzzle
      g.fillStyle = 'rgba(255,253,247,0.55)';
      g.fillRect(x0 - 12, y0 - 12, bw + 24, bh + 24);
      g.strokeStyle = 'rgba(30,30,30,0.22)';
      g.lineWidth = 1;
      g.strokeRect(x0 - 12, y0 - 12, bw + 24, bh + 24);

      // Solved interior wash
      if (solved && solvedMask) {
        g.fillStyle = 'rgba(139,30,30,0.12)';
        for (let r = 0; r < R; r++) {
          for (let c = 0; c < C; c++) {
            if (solvedMask[r][c]) g.fillRect(x0 + c * cell, y0 + r * cell, cell, cell);
          }
        }
      }

      // Draw faint grid guide hairlines + edges
      const drawSingleEdge = (x1, y1, x2, y2, state, isHover, isHint) => {
        if (state === 0) {
          g.strokeStyle = isHover ? 'rgba(139,30,30,0.45)' : 'rgba(30,30,30,0.14)';
          g.lineWidth = isHover ? 3 : 1;
          g.setLineDash(isHover ? [] : [3, 4]);
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
          g.setLineDash([]);
        } else if (state === 1) {
          g.strokeStyle = isHint ? '#8b1e1e' : '#1e1e1e';
          g.lineWidth = Math.max(3.6, cell * 0.095);
          g.lineCap = 'round';
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        } else if (state === 2) {
          g.strokeStyle = 'rgba(30,30,30,0.1)';
          g.lineWidth = 1;
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, sz = Math.max(4, cell * 0.1);
          g.strokeStyle = '#8b1e1e';
          g.lineWidth = 1.8;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(mx - sz, my - sz); g.lineTo(mx + sz, my + sz);
          g.moveTo(mx + sz, my - sz); g.lineTo(mx - sz, my + sz);
          g.stroke();
        }
      };

      for (let r = 0; r <= R; r++) {
        for (let c = 0; c < C; c++) {
          const isHov = hoverEdge && hoverEdge.t === 'h' && hoverEdge.r === r && hoverEdge.c === c;
          const isHint = hintEdge && hintEdge.t === 'h' && hintEdge.r === r && hintEdge.c === c;
          drawSingleEdge(x0 + c * cell, y0 + r * cell, x0 + (c + 1) * cell, y0 + r * cell, hEdges[r][c], isHov, isHint);
        }
      }
      for (let r = 0; r < R; r++) {
        for (let c = 0; c <= C; c++) {
          const isHov = hoverEdge && hoverEdge.t === 'v' && hoverEdge.r === r && hoverEdge.c === c;
          const isHint = hintEdge && hintEdge.t === 'v' && hintEdge.r === r && hintEdge.c === c;
          drawSingleEdge(x0 + c * cell, y0 + r * cell, x0 + c * cell, y0 + (r + 1) * cell, vEdges[r][c], isHov, isHint);
        }
      }

      // Clues inside cells
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const fontSize = Math.max(17, Math.floor(cell * 0.48));
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          const val = clues[r][c];
          if (val === null) continue;
          const { on, cross } = cellEdgeStats(r, c);
          const violated = on > val || (4 - cross) < val;
          const exact = on === val;
          const cx = x0 + (c + 0.5) * cell;
          const cy = y0 + (r + 0.5) * cell;
          g.font = `bold ${fontSize}px "Times New Roman", Georgia, serif`;
          if (violated) g.fillStyle = '#8b1e1e';
          else if (exact) g.fillStyle = 'rgba(30,30,30,0.38)';
          else g.fillStyle = '#1e1e1e';
          g.fillText(String(val), cx, cy + 1);
          if (violated) {
            g.strokeStyle = 'rgba(139,30,30,0.45)';
            g.lineWidth = 1.4;
            g.beginPath(); g.arc(cx, cy, cell * 0.31, 0, Math.PI * 2); g.stroke();
          }
        }
      }

      // Lattice dots + branch error ring if vertex degree > 2
      for (let r = 0; r <= R; r++) {
        for (let c = 0; c <= C; c++) {
          const vx = x0 + c * cell, vy = y0 + r * cell;
          const deg = vertexDegree(r, c);
          if (deg > 2) {
            g.strokeStyle = '#8b1e1e';
            g.lineWidth = 2;
            g.beginPath(); g.arc(vx, vy, 7 + Math.sin(t * 9) * 1.5, 0, Math.PI * 2); g.stroke();
          }
          g.fillStyle = deg > 2 ? '#8b1e1e' : '#1e1e1e';
          g.beginPath(); g.arc(vx, vy, deg === 2 ? 3.4 : 2.8, 0, Math.PI * 2); g.fill();
        }
      }

      // Solved editorial rubber stamp
      if (solved) {
        g.save();
        g.translate(x0 + bw - 34, y0 + 34);
        g.rotate(-0.18);
        g.scale(stampScale, stampScale);
        g.strokeStyle = '#8b1e1e';
        g.fillStyle = 'rgba(236,232,223,0.9)';
        g.lineWidth = 2.6;
        g.fillRect(-56, -22, 112, 44);
        g.strokeRect(-56, -22, 112, 44);
        g.lineWidth = 1;
        g.strokeRect(-52, -18, 104, 36);
        g.fillStyle = '#8b1e1e';
        g.font = 'bold 14px "Songti SC", Georgia, serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('核验无误', 0, -5);
        g.font = 'bold 9px Georgia, serif';
        g.fillText('VERIFIED LOOP', 0, 10);
        g.restore();
      }
    }

    loadIssue(0);
    ctx.reportState('playing');

    let hudTick = 0;
    ctx.raf((dt, t) => {
      if (!solved) {
        elapsed += dt;
        hudTick += dt;
        if (hudTick > 1) { hudTick = 0; updateHud(); }
      } else {
        stampScale = ctx.utils.lerp(stampScale, 1, Math.min(1, dt * 10));
      }
      if (hintEdge) {
        hintEdge.timer -= dt;
        if (hintEdge.timer <= 0) hintEdge = null;
      }
      drawBroadsheetHeader();
      drawBoard(t);
    });

    return {
      destroy() {},
      restart() {
        totalScore = 0;
        loadIssue(0);
        ctx.reportState('playing');
      },
    };
  },
};
