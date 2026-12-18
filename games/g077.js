// g077: 坐标纸几何均分 (Graph Paper Slicer)
// 数学教科书坐标纸 — 一刀切开不规则多边形，真实几何裁剪算法精确计算面积比

const STAGES = [
  {
    title: '斜平行四边形',
    ratioLabel: '1 : 1',
    target: 0.5,
    poly: [[-0.78, 0.58], [0.42, 0.62], [0.78, -0.58], [-0.42, -0.62]],
  },
  {
    title: '直角梯形',
    ratioLabel: '1 : 1',
    target: 0.5,
    poly: [[-0.82, 0.64], [0.85, 0.64], [0.34, -0.66], [-0.82, -0.66]],
  },
  {
    title: '不等边三角形',
    ratioLabel: '1 : 1',
    target: 0.5,
    poly: [[-0.88, 0.68], [0.92, 0.52], [-0.18, -0.82]],
  },
  {
    title: 'L 形直角折板',
    ratioLabel: '1 : 1',
    target: 0.5,
    poly: [[-0.78, 0.78], [0.82, 0.78], [0.82, 0.14], [-0.12, 0.14], [-0.12, -0.78], [-0.78, -0.78]],
  },
  {
    title: '不规则五边形',
    ratioLabel: '2 : 3',
    target: 0.4,
    poly: [[-0.76, 0.68], [0.64, 0.74], [0.86, -0.06], [0.16, -0.78], [-0.84, -0.28]],
  },
  {
    title: '偏心六边形',
    ratioLabel: '1 : 2',
    target: 1 / 3,
    poly: [[-0.62, 0.74], [0.48, 0.78], [0.92, 0.14], [0.58, -0.68], [-0.34, -0.78], [-0.88, -0.14]],
  },
  {
    title: '箭矢凹多边形',
    ratioLabel: '1 : 1',
    target: 0.5,
    poly: [[0.0, -0.84], [0.82, 0.08], [0.34, 0.08], [0.34, 0.82], [-0.34, 0.82], [-0.34, 0.08], [-0.82, 0.08]],
  },
  {
    title: '三级阶梯形',
    ratioLabel: '1 : 3',
    target: 0.25,
    poly: [[-0.84, 0.76], [0.86, 0.76], [0.86, 0.24], [0.28, 0.24], [0.28, -0.26], [-0.28, -0.26], [-0.28, -0.78], [-0.84, -0.78]],
  },
  {
    title: '双翼飞镖形',
    ratioLabel: '3 : 7',
    target: 0.3,
    poly: [[0.0, -0.86], [0.88, 0.68], [0.06, 0.22], [-0.84, 0.74], [-0.42, -0.14]],
  },
  {
    title: '黄金分割七边形',
    ratioLabel: '黄金比',
    target: 0.382,
    poly: [[-0.74, 0.72], [0.32, 0.82], [0.88, 0.34], [0.76, -0.44], [0.08, -0.82], [-0.54, -0.48], [-0.88, 0.08]],
  },
];

// --- Exact 2D Polygon Geometry Helpers ---
function signedDist(p, a, b) {
  return (p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x);
}

function clipHalfPlane(poly, a, b, side) {
  const out = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const P = poly[i];
    const Q = poly[(i + 1) % n];
    const fP = side * signedDist(P, a, b);
    const fQ = side * signedDist(Q, a, b);
    if (fP >= 0) {
      out.push(P);
      if (fQ < 0) {
        const t = fP / (fP - fQ);
        out.push({ x: P.x + (Q.x - P.x) * t, y: P.y + (Q.y - P.y) * t });
      }
    } else if (fQ >= 0) {
      const t = fP / (fP - fQ);
      out.push({ x: P.x + (Q.x - P.x) * t, y: P.y + (Q.y - P.y) * t });
    }
  }
  return out;
}

function clipBoundaryEdges(poly, a, b, side) {
  const segs = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const P = poly[i];
    const Q = poly[(i + 1) % n];
    const fP = side * signedDist(P, a, b);
    const fQ = side * signedDist(Q, a, b);
    if (fP >= 0 && fQ >= 0) {
      segs.push([P, Q]);
    } else if (fP >= 0 && fQ < 0) {
      const t = fP / (fP - fQ);
      segs.push([P, { x: P.x + (Q.x - P.x) * t, y: P.y + (Q.y - P.y) * t }]);
    } else if (fP < 0 && fQ >= 0) {
      const t = fP / (fP - fQ);
      segs.push([{ x: P.x + (Q.x - P.x) * t, y: P.y + (Q.y - P.y) * t }, Q]);
    }
  }
  return segs;
}

function linePolygonChords(poly, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return [];
  const ux = dx / len;
  const uy = dy / len;
  const hits = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const P = poly[i];
    const Q = poly[(i + 1) % n];
    const fP = signedDist(P, a, b);
    const fQ = signedDist(Q, a, b);
    if ((fP > 0 && fQ <= 0) || (fP <= 0 && fQ > 0)) {
      const t = fP / (fP - fQ);
      const ix = P.x + (Q.x - P.x) * t;
      const iy = P.y + (Q.y - P.y) * t;
      const u = (ix - a.x) * ux + (iy - a.y) * uy;
      hits.push({ x: ix, y: iy, u });
    }
  }
  hits.sort((p, q) => p.u - q.u);
  const chords = [];
  for (let i = 0; i + 1 < hits.length; i += 2) {
    chords.push([hits[i], hits[i + 1]]);
  }
  return chords;
}

function polySignedArea(pts) {
  let s = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    s += p.x * q.y - q.x * p.y;
  }
  return s * 0.5;
}

function polyCentroid(pts) {
  const a = polySignedArea(pts);
  if (Math.abs(a) < 1e-5) {
    let sx = 0, sy = 0;
    for (const p of pts) { sx += p.x; sy += p.y; }
    return { x: sx / Math.max(1, pts.length), y: sy / Math.max(1, pts.length) };
  }
  let cx = 0, cy = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const cross = p.x * q.y - q.x * p.y;
    cx += (p.x + q.x) * cross;
    cy += (p.y + q.y) * cross;
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

export default {
  id: 'g077',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';

    const hi = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = hi;
    let cw = hi.w;
    let ch = hi.h;

    let stageIdx = 0;
    let state = 'aiming'; // aiming | sliced | finished
    let dragging = false;
    let dragStart = null;
    let dragEnd = null;
    let cutResult = null;
    let sepAnim = 0;
    let warnText = '';
    let warnTimer = 0;
    let retriedThisStage = false;
    let stageRecords = [];
    let totalScore = 0;
    let actionButtons = [];

    let board = { cx: 0, cy: 0, rad: 150 };
    function computeLayout() {
      const topH = 74;
      const botH = 72;
      const availW = cw - 60;
      const availH = ch - topH - botH;
      board = {
        cx: cw * 0.5,
        cy: topH + availH * 0.5,
        rad: Math.max(80, Math.min(availW, availH) * 0.44),
      };
      updateButtons();
    }

    function updateButtons() {
      actionButtons = [];
      if (state === 'sliced') {
        const y = ch - 52;
        const nextW = 136;
        const retryW = 116;
        const canRetry = !retriedThisStage && cutResult && cutResult.errPct > 0.6;
        if (canRetry) {
          const totalW = retryW + 14 + nextW;
          const x0 = (cw - totalW) * 0.5;
          actionButtons.push({ id: 'retry', label: '订正重切', x: x0, y, w: retryW, h: 36, primary: false });
          actionButtons.push({
            id: 'next',
            label: stageIdx + 1 >= STAGES.length ? '查看成绩单 →' : '下一题 →',
            x: x0 + retryW + 14,
            y,
            w: nextW,
            h: 36,
            primary: true,
          });
        } else {
          actionButtons.push({
            id: 'next',
            label: stageIdx + 1 >= STAGES.length ? '查看成绩单 →' : '下一题 →',
            x: (cw - nextW) * 0.5,
            y,
            w: nextW,
            h: 36,
            primary: true,
          });
        }
      } else if (state === 'finished') {
        actionButtons.push({ id: 'restart', label: '重新作答本卷', x: (cw - 150) * 0.5, y: ch - 62, w: 150, h: 38, primary: true });
      }
    }

    function getStagePolygon() {
      const st = STAGES[stageIdx];
      return st.poly.map(([nx, ny]) => ({
        x: board.cx + nx * board.rad,
        y: board.cy + ny * board.rad,
      }));
    }

    function loadStage(idx, resetAll = false) {
      if (resetAll) {
        stageRecords = [];
        totalScore = 0;
      }
      stageIdx = idx;
      state = 'aiming';
      dragging = false;
      dragStart = null;
      dragEnd = null;
      cutResult = null;
      sepAnim = 0;
      retriedThisStage = false;
      warnText = '';
      warnTimer = 0;
      computeLayout();
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const st = STAGES[stageIdx];
      const t1 = (st.target * 100).toFixed(1);
      const t2 = ((1 - st.target) * 100).toFixed(1);
      ctx.setHudInfo(
        `第 ${stageIdx + 1}/${STAGES.length} 题「${st.title}」 · 目标 ${t1}% : ${t2}% (${st.ratioLabel}) · 当前总分 ${totalScore}`
      );
    }

    function performSlice(p1, p2) {
      const poly = getStagePolygon();
      const totalArea = Math.abs(polySignedArea(poly));
      const chords = linePolygonChords(poly, p1, p2);
      if (chords.length === 0) {
        warnText = '直线未穿过图形内部，请重新拖拽切割';
        warnTimer = 1.6;
        ctx.audio.sfx('error', 'paper');
        return;
      }

      const polyA = clipHalfPlane(poly, p1, p2, 1);
      const polyB = clipHalfPlane(poly, p1, p2, -1);
      const areaA = Math.abs(polySignedArea(polyA));
      const areaB = Math.abs(polySignedArea(polyB));
      const ratioA = areaA / totalArea;
      const ratioB = areaB / totalArea;

      if (ratioA < 0.008 || ratioB < 0.008) {
        warnText = '切口过浅，请切入多边形主体区域';
        warnTimer = 1.6;
        ctx.audio.sfx('error', 'paper');
        return;
      }

      const st = STAGES[stageIdx];
      const errA = Math.abs(ratioA - st.target) * 100;
      const errB = Math.abs(ratioB - st.target) * 100;
      const errPct = Math.min(errA, errB);

      let pts = 0;
      if (errPct <= 0.5) pts = 100;
      else if (errPct <= 2.0) pts = Math.round(98 - (errPct - 0.5) * 6);
      else if (errPct <= 6.0) pts = Math.round(89 - (errPct - 2.0) * 7.5);
      else if (errPct <= 14.0) pts = Math.round(59 - (errPct - 6.0) * 5.5);
      else pts = Math.max(5, Math.round(15 - (errPct - 14.0)));

      let stamp = '偏差大';
      if (errPct <= 0.5) stamp = '满分!';
      else if (errPct <= 1.8) stamp = '极佳';
      else if (errPct <= 4.5) stamp = '良好';
      else if (errPct <= 8.5) stamp = '合格';

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      // Normal pointing toward +signedDist side
      const nx = dy / len;
      const ny = -dx / len;

      cutResult = {
        p1: { ...p1 },
        p2: { ...p2 },
        nx,
        ny,
        polyA,
        polyB,
        edgesA: clipBoundaryEdges(poly, p1, p2, 1),
        edgesB: clipBoundaryEdges(poly, p1, p2, -1),
        chords,
        centA: polyCentroid(polyA),
        centB: polyCentroid(polyB),
        pctA: ratioA * 100,
        pctB: ratioB * 100,
        errPct,
        pts,
        stamp,
      };
      state = 'sliced';
      sepAnim = 0;
      ctx.audio.sfx(errPct <= 2.0 ? 'bell' : 'slash', 'paper');
      updateButtons();
    }

    function commitAndAdvance() {
      if (!cutResult) return;
      stageRecords.push({
        title: STAGES[stageIdx].title,
        errPct: cutResult.errPct,
        pts: cutResult.pts,
      });
      totalScore += cutResult.pts;
      ctx.reportScore(totalScore);
      if (stageIdx + 1 >= STAGES.length) {
        state = 'finished';
        ctx.reportState('won');
        ctx.audio.sfx('win', 'paper');
        updateButtons();
        ctx.setHudInfo(`几何均分测验完成 · 总成绩 ${totalScore} / ${STAGES.length * 100}`);
      } else {
        loadStage(stageIdx + 1, false);
      }
    }

    function getPos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    const onPointerDown = (e) => {
      const p = getPos(e);
      for (const b of actionButtons) {
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
          ctx.audio.sfx('click', 'paper');
          if (b.id === 'next') commitAndAdvance();
          else if (b.id === 'retry') {
            retriedThisStage = true;
            state = 'aiming';
            cutResult = null;
            sepAnim = 0;
            updateButtons();
          } else if (b.id === 'restart') {
            loadStage(0, true);
          }
          return;
        }
      }
      if (state !== 'aiming') return;
      dragging = true;
      dragStart = p;
      dragEnd = p;
      canvas.setPointerCapture?.(e.pointerId);
      ctx.audio.sfx('click', 'paper');
    };

    const onPointerMove = (e) => {
      const p = getPos(e);
      if (dragging) {
        dragEnd = p;
        return;
      }
      const overBtn = actionButtons.some((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      canvas.style.cursor = overBtn ? 'pointer' : state === 'aiming' ? 'crosshair' : 'default';
    };

    const onPointerUp = (e) => {
      if (!dragging) return;
      dragging = false;
      const p = getPos(e);
      dragEnd = p;
      if (Math.hypot(dragEnd.x - dragStart.x, dragEnd.y - dragStart.y) < 16) {
        dragStart = null;
        dragEnd = null;
        return;
      }
      performSlice(dragStart, dragEnd);
      dragStart = null;
      dragEnd = null;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (state === 'sliced') { ctx.audio.sfx('click', 'paper'); commitAndAdvance(); }
        else if (state === 'finished') { ctx.audio.sfx('click', 'paper'); loadStage(0, true); }
      } else if ((e.key === 'r' || e.key === 'R') && state === 'sliced' && !retriedThisStage && cutResult?.errPct > 0.6) {
        retriedThisStage = true;
        state = 'aiming';
        cutResult = null;
        sepAnim = 0;
        updateButtons();
        ctx.audio.sfx('click', 'paper');
      }
    });

    ctx.onResize(() => {
      const s = hi.resize();
      cw = s.w;
      ch = s.h;
      computeLayout();
      if (state === 'sliced' && cutResult) {
        // Re-center cleanly if resized mid-slice
        state = 'aiming';
        cutResult = null;
        updateButtons();
      }
    });

    function drawTextbookGrid() {
      ctx.styles.drawGraphPaper(g, cw, ch, '#fafaf9', 'rgba(37, 99, 235, 0.11)');
      // Major coordinate lines aligned to board center
      const step = 44;
      g.strokeStyle = 'rgba(37, 99, 235, 0.22)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = board.cx % step; x < cw; x += step) { g.moveTo(x, 0); g.lineTo(x, ch); }
      for (let y = board.cy % step; y < ch; y += step) { g.moveTo(0, y); g.lineTo(cw, y); }
      g.stroke();

      // Classic red vertical textbook margin line
      const marginX = Math.max(26, Math.min(54, cw * 0.06));
      g.strokeStyle = 'rgba(220, 38, 38, 0.32)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(marginX, 0);
      g.lineTo(marginX, ch);
      g.stroke();

      // Subtle axes through board center
      g.strokeStyle = 'rgba(37, 99, 235, 0.26)';
      g.lineWidth = 1;
      g.setLineDash([4, 4]);
      g.beginPath();
      g.moveTo(marginX + 10, board.cy); g.lineTo(cw - 16, board.cy);
      g.moveTo(board.cx, 66); g.lineTo(board.cx, ch - 62);
      g.stroke();
      g.setLineDash([]);
    }

    function drawPiece(pts, edges, chords, ox, oy, fillCol, strokeCol) {
      if (pts.length < 3) return;
      g.save();
      g.translate(ox, oy);
      g.fillStyle = fillCol;
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
      g.closePath();
      g.fill('nonzero');

      g.strokeStyle = strokeCol;
      g.lineWidth = 2.4;
      g.lineCap = 'round';
      g.beginPath();
      for (const [p, q] of edges) { g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); }
      g.stroke();

      g.setLineDash([6, 4]);
      g.lineWidth = 2;
      g.beginPath();
      for (const [p, q] of chords) { g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); }
      g.stroke();
      g.setLineDash([]);
      g.restore();
    }

    function drawButtons() {
      for (const b of actionButtons) {
        g.save();
        g.fillStyle = b.primary ? '#2563eb' : '#fafaf9';
        g.beginPath();
        g.roundRect(b.x, b.y, b.w, b.h, 6);
        g.fill();
        g.strokeStyle = b.primary ? '#1d4ed8' : '#dc2626';
        g.lineWidth = 1.6;
        g.stroke();
        g.fillStyle = b.primary ? '#ffffff' : '#dc2626';
        g.font = '600 13px "Noto Serif SC", system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 0.5);
        g.restore();
      }
    }

    function render(dt) {
      drawTextbookGrid();

      if (state === 'finished') {
        renderReportCard();
        drawButtons();
        return;
      }

      const st = STAGES[stageIdx];
      const poly = getStagePolygon();

      // Textbook problem header bar
      g.save();
      g.fillStyle = 'rgba(250, 250, 249, 0.92)';
      g.fillRect(0, 0, cw, 62);
      g.strokeStyle = 'rgba(37, 99, 235, 0.25)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, 62); g.lineTo(cw, 62); g.stroke();

      const t1 = (st.target * 100).toFixed(1);
      const t2 = ((1 - st.target) * 100).toFixed(1);
      g.textAlign = 'left';
      g.fillStyle = '#1e293b';
      g.font = '700 16px "Noto Serif SC", Georgia, serif';
      g.fillText(`例题 ${String(stageIdx + 1).padStart(2, '0')} · ${st.title}`, Math.max(36, cw * 0.06 + 14), 26);

      g.fillStyle = '#2563eb';
      g.font = '600 13px system-ui, sans-serif';
      g.fillText(`目标面积比  ${t1}% : ${t2}%  （${st.ratioLabel}）`, Math.max(36, cw * 0.06 + 14), 48);

      g.textAlign = 'right';
      g.fillStyle = '#dc2626';
      g.font = '700 15px Georgia, serif';
      g.fillText(`得分 ${totalScore}`, cw - 20, 36);
      g.restore();

      if (state === 'aiming') {
        // Draw intact polygon in blueprint cobalt ink
        g.save();
        g.fillStyle = 'rgba(37, 99, 235, 0.14)';
        g.strokeStyle = '#2563eb';
        g.lineWidth = 2.6;
        g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
        g.closePath();
        g.fill();
        g.stroke();

        // Vertex dots & math labels A, B, C...
        g.font = 'italic 600 13px Georgia, serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        poly.forEach((pt, idx) => {
          g.fillStyle = '#fafaf9';
          g.beginPath(); g.arc(pt.x, pt.y, 4, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#2563eb'; g.lineWidth = 1.8; g.stroke();
          const vx = pt.x - board.cx;
          const vy = pt.y - board.cy;
          const vl = Math.hypot(vx, vy) || 1;
          g.fillStyle = '#1e3a8a';
          g.fillText(String.fromCharCode(65 + idx), pt.x + (vx / vl) * 15, pt.y + (vy / vl) * 15);
        });
        g.restore();

        // Active ruler drag line
        if (dragging && dragStart && dragEnd && Math.hypot(dragEnd.x - dragStart.x, dragEnd.y - dragStart.y) > 4) {
          const dx = dragEnd.x - dragStart.x;
          const dy = dragEnd.y - dragStart.y;
          const len = Math.hypot(dx, dy);
          const ux = dx / len;
          const uy = dy / len;
          const ext = Math.max(cw, ch);

          g.save();
          // Extended dashed drafting guide
          g.strokeStyle = 'rgba(220, 38, 38, 0.35)';
          g.lineWidth = 1.4;
          g.setLineDash([6, 5]);
          g.beginPath();
          g.moveTo(dragStart.x - ux * ext, dragStart.y - uy * ext);
          g.lineTo(dragEnd.x + ux * ext, dragEnd.y + uy * ext);
          g.stroke();
          g.setLineDash([]);

          // Drawn red pencil segment
          g.strokeStyle = '#dc2626';
          g.lineWidth = 2.4;
          g.beginPath();
          g.moveTo(dragStart.x, dragStart.y);
          g.lineTo(dragEnd.x, dragEnd.y);
          g.stroke();

          // Live intersection circles (no percentages shown before release!)
          const chords = linePolygonChords(poly, dragStart, dragEnd);
          for (const [h1, h2] of chords) {
            for (const h of [h1, h2]) {
              g.fillStyle = '#fafaf9';
              g.beginPath(); g.arc(h.x, h.y, 4.5, 0, Math.PI * 2); g.fill();
              g.strokeStyle = '#dc2626'; g.lineWidth = 2; g.stroke();
            }
          }

          // Protractor angle readout
          const deg = ((Math.atan2(-dy, dx) * 180) / Math.PI + 360) % 180;
          g.fillStyle = 'rgba(250, 250, 249, 0.92)';
          g.beginPath(); g.roundRect(dragEnd.x + 10, dragEnd.y - 26, 72, 22, 4); g.fill();
          g.strokeStyle = '#dc2626'; g.lineWidth = 1; g.stroke();
          g.fillStyle = '#dc2626';
          g.font = '600 12px Georgia, serif';
          g.textAlign = 'center';
          g.fillText(`θ = ${deg.toFixed(1)}°`, dragEnd.x + 46, dragEnd.y - 11);
          g.restore();
        }

        // Bottom prompt
        g.save();
        g.textAlign = 'center';
        if (warnTimer > 0) {
          warnTimer -= dt;
          g.fillStyle = '#dc2626';
          g.font = '600 13px system-ui, sans-serif';
          g.fillText(warnText, cw * 0.5, ch - 26);
        } else {
          g.fillStyle = '#475569';
          g.font = '13px "Noto Serif SC", system-ui, sans-serif';
          g.fillText('按住鼠标并拖拽一条直线横穿多边形，松手完成几何切割', cw * 0.5, ch - 26);
        }
        g.restore();
      } else if (state === 'sliced' && cutResult) {
        sepAnim = lerp(sepAnim, 1, 1 - Math.exp(-10 * dt));
        const sep = sepAnim * 13;
        const cr = cutResult;

        drawPiece(cr.polyA, cr.edgesA, cr.chords, cr.nx * sep, cr.ny * sep, 'rgba(37, 99, 235, 0.22)', '#2563eb');
        drawPiece(cr.polyB, cr.edgesB, cr.chords, -cr.nx * sep, -cr.ny * sep, 'rgba(220, 38, 38, 0.20)', '#dc2626');

        // Percentage callouts at centroids
        const drawCallout = (cent, ox, oy, pct, color) => {
          const x = cent.x + ox;
          const y = cent.y + oy;
          g.save();
          g.fillStyle = 'rgba(250, 250, 249, 0.94)';
          g.beginPath(); g.roundRect(x - 34, y - 14, 68, 28, 5); g.fill();
          g.strokeStyle = color; g.lineWidth = 1.6; g.stroke();
          g.fillStyle = color;
          g.font = 'bold 14px Georgia, serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(`${pct.toFixed(1)}%`, x, y + 0.5);
          g.restore();
        };
        drawCallout(cr.centA, cr.nx * sep, cr.ny * sep, cr.pctA, '#1d4ed8');
        drawCallout(cr.centB, -cr.nx * sep, -cr.ny * sep, cr.pctB, '#b91c1c');

        // Red-pen grading stamp in upper right
        g.save();
        g.translate(cw - 86, 114);
        g.rotate(-0.14);
        g.strokeStyle = '#dc2626';
        g.lineWidth = 2.4;
        g.strokeRect(-54, -28, 108, 56);
        g.fillStyle = '#dc2626';
        g.textAlign = 'center';
        g.font = 'bold 20px "Noto Serif SC", Georgia, serif';
        g.fillText(cr.stamp, 0, -3);
        g.font = '600 12px Georgia, serif';
        g.fillText(`+${cr.pts} 分 (偏差 ${cr.errPct.toFixed(1)}%)`, 0, 18);
        g.restore();

        drawButtons();
      }
    }

    function renderReportCard() {
      const cardW = Math.min(460, cw - 36);
      const cardH = Math.min(340, ch - 110);
      const x = (cw - cardW) * 0.5;
      const y = (ch - cardH - 42) * 0.5;

      g.save();
      g.fillStyle = 'rgba(250, 250, 249, 0.96)';
      g.beginPath(); g.roundRect(x, y, cardW, cardH, 8); g.fill();
      g.strokeStyle = '#2563eb'; g.lineWidth = 2; g.stroke();

      g.fillStyle = '#1e293b';
      g.textAlign = 'left';
      g.font = 'bold 20px "Noto Serif SC", Georgia, serif';
      g.fillText('平面几何均分测验 · 成绩单', x + 22, y + 36);

      const avgErr = stageRecords.reduce((s, r) => s + r.errPct, 0) / Math.max(1, stageRecords.length);
      const grade = totalScore >= 920 ? 'S · 尺规大师' : totalScore >= 800 ? 'A · 优等' : totalScore >= 650 ? 'B · 良好' : 'C · 合格';

      // Red-ink circled total score
      g.save();
      g.translate(x + cardW - 72, y + 48);
      g.rotate(-0.1);
      g.strokeStyle = '#dc2626';
      g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(0, 0, 48, 26, 0, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#dc2626';
      g.textAlign = 'center';
      g.font = 'bold 24px Georgia, serif';
      g.fillText(`${totalScore}`, 0, 7);
      g.restore();

      g.fillStyle = '#475569';
      g.font = '13px system-ui, sans-serif';
      g.fillText(`评定：${grade}   ·   平均偏差：${avgErr.toFixed(2)}%`, x + 22, y + 66);

      // 10-question accuracy bar chart
      const chartY = y + 96;
      const chartH = cardH - 134;
      const barGap = 8;
      const barW = (cardW - 44 - barGap * (stageRecords.length - 1)) / Math.max(1, stageRecords.length);
      stageRecords.forEach((rec, i) => {
        const bx = x + 22 + i * (barW + barGap);
        const bh = clamp((rec.pts / 100) * (chartH - 24), 4, chartH - 24);
        const by = chartY + (chartH - 24) - bh;
        g.fillStyle = rec.pts >= 90 ? '#2563eb' : rec.pts >= 70 ? '#60a5fa' : '#dc2626';
        g.fillRect(bx, by, barW, bh);
        g.fillStyle = '#334155';
        g.font = '10px Georgia, serif';
        g.textAlign = 'center';
        g.fillText(`${rec.pts}`, bx + barW * 0.5, by - 5);
        g.fillText(`#${i + 1}`, bx + barW * 0.5, chartY + chartH - 8);
      });
      g.restore();
    }

    loadStage(0, true);

    ctx.raf((dt) => {
      render(dt);
    });

    return {
      restart() {
        loadStage(0, true);
      },
      destroy() {},
    };
  },
};
