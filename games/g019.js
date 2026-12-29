// g019 — 炼金力矩天平 (Alchemist Torque Scale)
// 中世纪炼金手稿风格：利用物理力矩公式（重量 × 力臂），配置药剂砝码让黄铜天平完美归零

export default {
  id: 'g019',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;user-select:none;background:#efe2c4;font-family:"Songti SC","Noto Serif SC",Georgia,serif;';

    const hi = ctx.utils.createHiDPICanvas(container);
    let { canvas, ctx: g, w, h } = hi;

    const NOTCHES = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
    const VIAL_STYLES = [
      { liquid: '#9c2f2f', glow: '#d9534f', shape: 'round', sym: '☉' },
      { liquid: '#b4691e', glow: '#e09f3e', shape: 'flask', sym: '☿' },
      { liquid: '#2d6a4f', glow: '#52b788', shape: 'amphora', sym: '♀' },
      { liquid: '#2c4c7c', glow: '#5b84b1', shape: 'diamond', sym: '☽' },
      { liquid: '#6d3b6e', glow: '#a864a8', shape: 'round', sym: '♃' },
      { liquid: '#8c3b2b', glow: '#c85a3a', shape: 'flask', sym: '♂' },
      { liquid: '#3d5a58', glow: '#6ba39e', shape: 'amphora', sym: '♄' },
      { liquid: '#a47e1b', glow: '#deb841', shape: 'diamond', sym: '★' },
    ];

    // 10 curated mathematically verified chapters (sum of fixed + sol torques === 0)
    const CHAPTERS = [
      { name: '第一卷·初识力臂', fixed: [{ p: -4, w: 3 }], broken: [], vials: [2, 4], sol: [[4, 2], [1, 4]] },
      { name: '第二卷·朱砂配平', fixed: [{ p: -5, w: 4 }], broken: [], vials: [2, 3, 5], sol: [[-3, 2], [2, 3], [4, 5]] },
      { name: '第三卷·双锚制衡', fixed: [{ p: -4, w: 5 }, { p: 2, w: 3 }], broken: [], vials: [2, 4, 6], sol: [[-1, 2], [-2, 4], [4, 6]] },
      { name: '第四卷·残缺黄铜', fixed: [{ p: -3, w: 7 }], broken: [3, 4], vials: [1, 3, 5], sol: [[2, 1], [-2, 3], [5, 5]] },
      { name: '第五卷·四象合剂', fixed: [{ p: -5, w: 6 }, { p: 3, w: 2 }], broken: [4], vials: [2, 3, 4, 5], sol: [[-3, 2], [-1, 3], [2, 4], [5, 5]] },
      { name: '第六卷·铅汞转化', fixed: [{ p: 5, w: 5 }, { p: -2, w: 4 }], broken: [-5], vials: [2, 3, 5, 6], sol: [[3, 2], [-3, 3], [2, 5], [-4, 6]] },
      { name: '第七卷·贤者之石', fixed: [{ p: -4, w: 8 }, { p: 1, w: 5 }], broken: [5], vials: [1, 3, 4, 6, 7], sol: [[-1, 1], [-2, 3], [-3, 4], [3, 6], [4, 7]] },
      { name: '第八卷·黄金分割', fixed: [{ p: 4, w: 7 }, { p: -1, w: 2 }, { p: -3, w: 2 }], broken: [-5, 2], vials: [2, 3, 5, 6, 8], sol: [[5, 2], [3, 3], [1, 5], [-2, 6], [-4, 8]] },
      { name: '第九卷·星辰律动', fixed: [{ p: -5, w: 7 }, { p: 4, w: 6 }], broken: [3, -2], vials: [1, 2, 4, 5, 7, 9], sol: [[-1, 1], [1, 2], [2, 4], [-3, 5], [-4, 7], [5, 9]] },
      { name: '第十卷·大炼金术师', fixed: [{ p: -4, w: 9 }, { p: 5, w: 7 }], broken: [], vials: [1, 2, 3, 4, 5, 6, 7, 8], sol: [[1, 1], [-1, 2], [-2, 3], [2, 4], [-3, 5], [3, 6], [-5, 7], [4, 8]] },
    ];

    function genEndlessLevel(idx) {
      const rng = ctx.utils.createSeededRng(19001 + idx * 97);
      for (let tries = 0; tries < 200; tries++) {
        const count = Math.min(7, 4 + (idx % 4));
        const pool = [...NOTCHES];
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        const used = pool.slice(0, count);
        const weights = used.map(() => 1 + Math.floor(rng() * 8));
        // Adjust one weight so sum(pos * w) === 0
        let sum = 0;
        for (let i = 0; i < count - 1; i++) sum += used[i] * weights[i];
        const lastP = used[count - 1];
        if (sum % lastP !== 0) continue;
        const lastW = -sum / lastP;
        if (lastW < 1 || lastW > 9) continue;
        weights[count - 1] = lastW;
        const fixedCount = 2;
        const fixed = [];
        const vials = [];
        const sol = [];
        for (let i = 0; i < count; i++) {
          if (i < fixedCount) fixed.push({ p: used[i], w: weights[i] });
          else { vials.push(weights[i]); sol.push([used[i], weights[i]]); }
        }
        if (fixed.reduce((a, b) => a + b.p * b.w, 0) === 0) continue;
        const broken = pool.slice(count, count + (idx % 2));
        return { name: `秘录·第${idx + 1}章`, fixed, broken, vials, sol };
      }
      return CHAPTERS[idx % CHAPTERS.length];
    }

    // State
    let levelIdx = 0;
    let level = CHAPTERS[0];
    let vials = []; // { id, w, style, pos: null | notch }
    let selectedId = null;
    let cursorNotchIdx = 5;
    let angle = 0;
    let angVel = 0;
    let moves = 0;
    let hintsUsed = 0;
    let totalScore = 0;
    let solved = false;
    let solvedTimer = 0;
    let hintFlash = null; // { pos, vialId, t }
    let particles = [];
    let hoverNotch = null;
    let hoverVialId = null;

    // UI bar
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:center;padding:5px 12px;border-radius:4px;background:rgba(239,226,196,0.94);border:1.5px solid #3d2c1d;box-shadow:0 3px 10px rgba(61,44,29,0.18);z-index:10;font-size:12px;color:#3d2c1d;flex-wrap:wrap;justify-content:center;';
    container.appendChild(bar);

    const chapterLbl = document.createElement('span');
    chapterLbl.style.cssText = 'font-weight:700;color:#9c2f2f;letter-spacing:0.06em;padding:0 4px;';
    bar.appendChild(chapterLbl);

    const mkBtn = (txt, fn, accent = false) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = `cursor:pointer;font-family:inherit;font-size:12px;padding:3px 10px;border-radius:3px;border:1px solid ${accent ? '#9c2f2f' : '#3d2c1d'};background:${accent ? '#9c2f2f' : '#f6ecd4'};color:${accent ? '#efe2c4' : '#3d2c1d'};font-weight:600;`;
      b.addEventListener('click', fn);
      bar.appendChild(b);
      return b;
    };

    const prevBtn = mkBtn('‹ 上卷', () => loadLevel(Math.max(0, levelIdx - 1)));
    const nextBtn = mkBtn('下卷 ›', () => loadLevel(levelIdx + 1));
    mkBtn('提示 (H)', triggerHint);
    mkBtn('清空 (R)', () => { loadLevel(levelIdx, true); ctx.audio.sfx('click', 'wood'); });
    const advanceBtn = mkBtn('下一卷 →', () => loadLevel(levelIdx + 1), true);
    advanceBtn.style.display = 'none';

    function loadLevel(idx, keepScore = false) {
      levelIdx = idx;
      level = idx < CHAPTERS.length ? CHAPTERS[idx] : genEndlessLevel(idx);
      vials = level.vials.map((weight, i) => ({
        id: i,
        w: weight,
        style: VIAL_STYLES[(i + idx) % VIAL_STYLES.length],
        pos: null,
      }));
      selectedId = vials[0]?.id ?? null;
      moves = 0;
      hintsUsed = 0;
      solved = false;
      solvedTimer = 0;
      hintFlash = null;
      particles = [];
      advanceBtn.style.display = 'none';
      prevBtn.disabled = idx === 0;
      prevBtn.style.opacity = idx === 0 ? '0.4' : '1';
      chapterLbl.textContent = level.name;
      if (!keepScore && idx === 0) totalScore = 0;
      updateHud();
    }

    function getTorques() {
      let left = 0, right = 0;
      for (const f of level.fixed) {
        if (f.p < 0) left += Math.abs(f.p) * f.w;
        else right += f.p * f.w;
      }
      for (const v of vials) {
        if (v.pos !== null) {
          if (v.pos < 0) left += Math.abs(v.pos) * v.w;
          else right += v.pos * v.w;
        }
      }
      return { left, right, net: right - left };
    }

    function updateHud() {
      const { left, right, net } = getTorques();
      const placed = vials.filter(v => v.pos !== null).length;
      ctx.setHudInfo(`${level.name} | 左力矩:${left} 右力矩:${right} (Δ${net > 0 ? '+' + net : net}) | 已放:${placed}/${vials.length} | 总分:${totalScore}`);
    }

    function isNotchBlocked(p) {
      return level.broken.includes(p) || level.fixed.some(f => f.p === p);
    }

    function placeVial(vialId, notchPos) {
      if (solved) return;
      const v = vials.find(x => x.id === vialId);
      if (!v) return;
      if (notchPos === null) {
        if (v.pos !== null) {
          v.pos = null;
          moves++;
          ctx.audio.sfx('click', 'paper');
          updateHud();
        }
        return;
      }
      if (isNotchBlocked(notchPos)) {
        ctx.audio.sfx('error');
        return;
      }
      const occupant = vials.find(x => x.pos === notchPos && x.id !== vialId);
      if (occupant) occupant.pos = v.pos;
      v.pos = notchPos;
      moves++;
      angVel += (notchPos > 0 ? 1 : -1) * Math.min(0.45, v.w * 0.06);
      ctx.audio.sfx('click', 'wood');
      // Auto-select next unplaced vial
      const nextUnplaced = vials.find(x => x.pos === null);
      selectedId = nextUnplaced ? nextUnplaced.id : null;
      checkWin();
      updateHud();
    }

    function triggerHint() {
      if (solved) return;
      // Find first solution entry not yet satisfied
      const solList = level.sol;
      for (const [sp, sw] of solList) {
        const already = vials.find(v => v.pos === sp && v.w === sw);
        if (!already) {
          // Pick a vial with weight sw not already in a correct spot
          const cand = vials.find(v => v.w === sw && !solList.some(([p2, w2]) => v.pos === p2 && v.w === w2));
          if (cand) {
            hintsUsed++;
            selectedId = cand.id;
            hintFlash = { pos: sp, vialId: cand.id, t: 2.6 };
            ctx.audio.sfx('bell');
            return;
          }
        }
      }
    }

    function checkWin() {
      const allPlaced = vials.every(v => v.pos !== null);
      const { net } = getTorques();
      if (allPlaced && net === 0) {
        solved = true;
        solvedTimer = 0;
        const pts = Math.max(250, 1000 - Math.max(0, moves - vials.length) * 35 - hintsUsed * 150);
        totalScore += pts;
        ctx.reportScore(totalScore);
        if (levelIdx === CHAPTERS.length - 1) ctx.reportState('won');
        ctx.audio.sfx('bell');
        ctx.setTimeout(() => ctx.audio.sfx('win'), 180);
        advanceBtn.style.display = 'inline-block';
        advanceBtn.textContent = levelIdx + 1 < CHAPTERS.length ? '进入下卷 →' : '无尽炼金 →';
        // Golden manuscript sparkles
        const cx = w * 0.5, cy = h * 0.44;
        for (let i = 0; i < 42; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 50 + Math.random() * 140;
          particles.push({
            x: cx + (Math.random() - 0.5) * Math.min(w * 0.5, 280),
            y: cy + (Math.random() - 0.5) * 40,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 45,
            life: 1.2 + Math.random() * 0.8,
            maxLife: 2,
            r: 2 + Math.random() * 3,
            col: i % 3 === 0 ? '#9c2f2f' : '#c89b3c',
          });
        }
      }
    }

    // Geometry helpers
    function getLayout() {
      const cx = w * 0.5;
      const pivotY = Math.max(155, Math.min(h * 0.42, h - 250));
      const beamHalf = Math.min(w * 0.41, 310);
      const step = beamHalf / 5.35;
      const trayY = h - 78;
      const trayW = Math.min(w - 48, Math.max(360, vials.length * 76 + 44));
      return { cx, pivotY, beamHalf, step, trayY, trayW };
    }

    function notchScreenPos(p, lay, ang) {
      const lx = p * lay.step;
      const cos = Math.cos(ang), sin = Math.sin(ang);
      return { x: lay.cx + lx * cos, y: lay.pivotY + lx * sin };
    }

    function trayVialPos(idx, lay) {
      const n = vials.length;
      const gap = Math.min(72, (lay.trayW - 40) / Math.max(1, n));
      const startX = lay.cx - ((n - 1) * gap) / 2;
      return { x: startX + idx * gap, y: lay.trayY };
    }

    // Pointer interaction
    function getCanvasPt(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function hitTest(pt) {
      const lay = getLayout();
      // Check notches & hanging vials
      for (const p of NOTCHES) {
        const np = notchScreenPos(p, lay, angle);
        const hangY = np.y + 44;
        if (Math.hypot(pt.x - np.x, pt.y - np.y) < 22 || Math.hypot(pt.x - np.x, pt.y - hangY) < 26) {
          return { kind: 'notch', p };
        }
      }
      // Check tray vials
      for (let i = 0; i < vials.length; i++) {
        const v = vials[i];
        const tp = trayVialPos(i, lay);
        if (Math.hypot(pt.x - tp.x, pt.y - tp.y) < 28) {
          return { kind: 'trayVial', vial: v };
        }
      }
      // Tray area generally
      if (pt.y > lay.trayY - 46) return { kind: 'tray' };
      return null;
    }

    const onPointerDown = (e) => {
      if (e.button === 2) return;
      const pt = getCanvasPt(e);
      const hit = hitTest(pt);
      if (!hit) { selectedId = null; return; }
      if (hit.kind === 'trayVial') {
        if (hit.vial.pos !== null) {
          // Clicking empty slot of a placed vial recalls it
          placeVial(hit.vial.id, null);
          selectedId = hit.vial.id;
        } else {
          selectedId = selectedId === hit.vial.id ? null : hit.vial.id;
          ctx.audio.sfx('click', 'paper');
        }
      } else if (hit.kind === 'notch') {
        const occupant = vials.find(v => v.pos === hit.p);
        if (selectedId !== null) {
          if (occupant && occupant.id === selectedId) {
            placeVial(occupant.id, null);
          } else {
            placeVial(selectedId, hit.p);
          }
        } else if (occupant) {
          selectedId = occupant.id;
          ctx.audio.sfx('click', 'paper');
        } else if (isNotchBlocked(hit.p)) {
          ctx.audio.sfx('error');
        }
      } else if (hit.kind === 'tray' && selectedId !== null) {
        placeVial(selectedId, null);
      }
    };

    const onContextMenu = (e) => {
      e.preventDefault();
      const hit = hitTest(getCanvasPt(e));
      if (hit && hit.kind === 'notch') {
        const occ = vials.find(v => v.pos === hit.p);
        if (occ) placeVial(occ.id, null);
      }
    };

    const onPointerMove = (e) => {
      const hit = hitTest(getCanvasPt(e));
      hoverNotch = hit?.kind === 'notch' ? hit.p : null;
      hoverVialId = hit?.kind === 'trayVial' ? hit.vial.id : null;
      canvas.style.cursor = hit && hit.kind !== 'tray' ? 'pointer' : 'default';
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('contextmenu', onContextMenu);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('contextmenu', onContextMenu);
    });

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'r' || e.key === 'R') { loadLevel(levelIdx, true); return; }
      if (e.key === 'h' || e.key === 'H') { triggerHint(); return; }
      if (e.key === 'ArrowLeft') { cursorNotchIdx = (cursorNotchIdx + NOTCHES.length - 1) % NOTCHES.length; hoverNotch = NOTCHES[cursorNotchIdx]; }
      if (e.key === 'ArrowRight') { cursorNotchIdx = (cursorNotchIdx + 1) % NOTCHES.length; hoverNotch = NOTCHES[cursorNotchIdx]; }
      if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1;
        if (vials[idx]) { selectedId = vials[idx].id; ctx.audio.sfx('click', 'paper'); }
      }
      if ((e.key === ' ' || e.key === 'Enter') && selectedId !== null) {
        if (solved) loadLevel(levelIdx + 1);
        else placeVial(selectedId, NOTCHES[cursorNotchIdx]);
      }
    });

    ctx.onResize(() => { ({ w, h } = hi.resize()); });

    // Drawing helpers
    function drawVial(x, y, v, t, scale = 1, isSelected = false, isHovered = false) {
      g.save();
      g.translate(x, y);
      g.scale(scale, scale);

      if (isSelected || isHovered) {
        g.beginPath();
        g.arc(0, 4, 24, 0, Math.PI * 2);
        g.fillStyle = isSelected ? 'rgba(156,47,47,0.18)' : 'rgba(184,134,11,0.14)';
        g.fill();
        g.strokeStyle = isSelected ? '#9c2f2f' : '#b8860b';
        g.lineWidth = isSelected ? 2 : 1.2;
        g.setLineDash([4, 3]);
        g.stroke();
        g.setLineDash([]);
      }

      // Cork & neck
      g.fillStyle = '#8b5e34';
      g.fillRect(-5, -22, 10, 6);
      g.strokeStyle = '#3d2c1d';
      g.lineWidth = 1.4;
      g.strokeRect(-5, -22, 10, 6);

      // Glass body path
      g.beginPath();
      const s = v.style.shape;
      if (s === 'round') {
        g.moveTo(-4, -16); g.lineTo(-4, -9);
        g.arc(0, 4, 15, -Math.PI * 0.62, Math.PI * 1.62, false);
        g.lineTo(4, -16);
      } else if (s === 'flask') {
        g.moveTo(-4, -16); g.lineTo(-4, -8); g.lineTo(-16, 15);
        g.quadraticCurveTo(-16, 19, -11, 19); g.lineTo(11, 19);
        g.quadraticCurveTo(16, 19, 16, 15); g.lineTo(4, -8); g.lineTo(4, -16);
      } else if (s === 'diamond') {
        g.moveTo(-4, -16); g.lineTo(-4, -10); g.lineTo(-15, 4);
        g.lineTo(0, 19); g.lineTo(15, 4); g.lineTo(4, -10); g.lineTo(4, -16);
      } else {
        g.moveTo(-5, -16); g.lineTo(-4, -9);
        g.bezierCurveTo(-16, -2, -16, 15, -6, 19);
        g.lineTo(6, 19);
        g.bezierCurveTo(16, 15, 16, -2, 4, -9);
        g.lineTo(5, -16);
      }
      g.closePath();

      // Clip for liquid
      g.save();
      g.clip();
      g.fillStyle = 'rgba(255,250,238,0.68)';
      g.fillRect(-20, -20, 40, 44);
      const wave = Math.sin(t * 3 + v.id) * 1.6;
      g.fillStyle = v.style.liquid;
      g.beginPath();
      g.moveTo(-20, 0 + wave);
      g.quadraticCurveTo(0, -3 - wave, 20, 0 + wave);
      g.lineTo(20, 24);
      g.lineTo(-20, 24);
      g.closePath();
      g.fill();
      // Bubbles
      g.fillStyle = v.style.glow;
      const by = 14 - ((t * 14 + v.id * 9) % 14);
      g.beginPath();
      g.arc(-4 + Math.sin(t * 2 + v.id) * 3, by, 1.8, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Glass outline & specular shine
      g.strokeStyle = '#3d2c1d';
      g.lineWidth = 1.6;
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.65)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(-8, -2); g.quadraticCurveTo(-10, 5, -6, 11);
      g.stroke();

      // Weight seal medallion
      g.fillStyle = '#efe2c4';
      g.strokeStyle = '#3d2c1d';
      g.lineWidth = 1.3;
      g.beginPath();
      g.arc(0, 6, 9, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#3d2c1d';
      g.font = 'bold 12px Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(v.w), 0, 6.5);
      g.restore();
    }

    function drawFixedWeight(x, y, weight) {
      g.save();
      g.translate(x, y);
      // Dark iron trapezoid weight with crimson wax seal
      g.beginPath();
      g.moveTo(-11, -12); g.lineTo(11, -12); g.lineTo(15, 16); g.lineTo(-15, 16);
      g.closePath();
      const grad = g.createLinearGradient(-14, -12, 14, 16);
      grad.addColorStop(0, '#5a4636');
      grad.addColorStop(0.5, '#3d2c1d');
      grad.addColorStop(1, '#261a10');
      g.fillStyle = grad;
      g.fill();
      g.strokeStyle = '#1f140c';
      g.lineWidth = 1.5;
      g.stroke();
      // Brass ring
      g.strokeStyle = '#c89b3c';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, -14, 4, 0, Math.PI * 2);
      g.stroke();
      // Wax seal stamp
      g.fillStyle = '#9c2f2f';
      g.beginPath();
      g.arc(0, 3, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#efe2c4';
      g.font = 'bold 12px Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(weight), 0, 3.5);
      g.restore();
    }

    function drawManuscriptFrame(t) {
      ctx.styles.drawParchment(g, w, h);
      // Double-ruled medieval border
      g.strokeStyle = 'rgba(61,44,29,0.5)';
      g.lineWidth = 2;
      g.strokeRect(12, 12, w - 24, h - 24);
      g.strokeStyle = 'rgba(156,47,47,0.4)';
      g.lineWidth = 1;
      g.strokeRect(17, 17, w - 34, h - 34);

      // Faint astrolabe watermark behind fulcrum
      const lay = getLayout();
      g.save();
      g.translate(lay.cx, lay.pivotY);
      g.strokeStyle = 'rgba(61,44,29,0.08)';
      g.lineWidth = 1;
      const rad = Math.min(w, h) * 0.34;
      g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0, 0, rad * 0.72, 0, Math.PI * 2); g.stroke();
      g.rotate(t * 0.04);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * rad * 0.72, Math.sin(a) * rad * 0.72);
        g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        g.stroke();
      }
      g.restore();
    }

    function drawScale(t) {
      const lay = getLayout();
      const { left, right, net } = getTorques();
      const balanced = net === 0 && vials.every(v => v.pos !== null);

      // Ornate pedestal & central column
      const baseY = Math.min(lay.trayY - 58, lay.pivotY + 135);
      g.save();
      const colGrad = g.createLinearGradient(lay.cx - 12, 0, lay.cx + 12, 0);
      colGrad.addColorStop(0, '#7c5a1a');
      colGrad.addColorStop(0.45, '#e2be68');
      colGrad.addColorStop(1, '#5e4210');
      g.fillStyle = colGrad;
      g.beginPath();
      g.moveTo(lay.cx - 7, lay.pivotY + 6);
      g.lineTo(lay.cx + 7, lay.pivotY + 6);
      g.lineTo(lay.cx + 13, baseY - 12);
      g.lineTo(lay.cx - 13, baseY - 12);
      g.closePath();
      g.fill();
      g.strokeStyle = '#3d2c1d';
      g.lineWidth = 1.4;
      g.stroke();

      // Base plinth
      g.fillStyle = '#3d2c1d';
      g.beginPath();
      g.moveTo(lay.cx - 58, baseY);
      g.lineTo(lay.cx + 58, baseY);
      g.lineTo(lay.cx + 44, baseY - 14);
      g.lineTo(lay.cx - 44, baseY - 14);
      g.closePath();
      g.fill();
      g.strokeStyle = '#c89b3c';
      g.lineWidth = 1.5;
      g.stroke();

      // Degree arc & equilibrium needle
      g.strokeStyle = 'rgba(61,44,29,0.45)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(lay.cx, lay.pivotY, 54, -Math.PI * 0.72, -Math.PI * 0.28);
      g.stroke();
      // Zero mark
      g.strokeStyle = balanced ? '#2d6a4f' : '#9c2f2f';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(lay.cx, lay.pivotY - 46);
      g.lineTo(lay.cx, lay.pivotY - 62);
      g.stroke();
      g.restore();

      // Rotated brass beam
      g.save();
      g.translate(lay.cx, lay.pivotY);
      g.rotate(angle);

      // Pointer needle upward
      g.strokeStyle = balanced ? '#2d6a4f' : '#9c2f2f';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -52);
      g.stroke();

      // Main brass beam body
      const bGrad = g.createLinearGradient(0, -9, 0, 9);
      bGrad.addColorStop(0, '#f1d382');
      bGrad.addColorStop(0.5, '#b8860b');
      bGrad.addColorStop(1, '#6c4d0f');
      g.fillStyle = bGrad;
      g.beginPath();
      g.moveTo(-lay.beamHalf, -4);
      g.lineTo(0, -10);
      g.lineTo(lay.beamHalf, -4);
      g.lineTo(lay.beamHalf, 4);
      g.lineTo(0, 9);
      g.lineTo(-lay.beamHalf, 4);
      g.closePath();
      g.fill();
      g.strokeStyle = '#3d2c1d';
      g.lineWidth = 1.6;
      g.stroke();

      // End finials
      for (const side of [-1, 1]) {
        g.fillStyle = '#c89b3c';
        g.beginPath();
        g.arc(side * lay.beamHalf, 0, 6.5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }

      // Notch markings on beam
      for (const p of NOTCHES) {
        const nx = p * lay.step;
        const broken = level.broken.includes(p);
        const isHov = hoverNotch === p;
        const isHint = hintFlash && hintFlash.pos === p;
        g.fillStyle = broken ? '#7a6b5a' : (isHint ? '#9c2f2f' : (isHov ? '#9c2f2f' : '#3d2c1d'));
        g.beginPath();
        g.arc(nx, 0, isHov || isHint ? 5.5 : 3.8, 0, Math.PI * 2);
        g.fill();
        if (isHint) {
          g.strokeStyle = `rgba(156,47,47,${0.5 + 0.5 * Math.sin(t * 10)})`;
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(nx, 0, 12 + Math.sin(t * 8) * 3, 0, Math.PI * 2);
          g.stroke();
        }
        g.fillStyle = broken ? 'rgba(61,44,29,0.38)' : '#3d2c1d';
        g.font = 'bold 12px Georgia, serif';
        g.textAlign = 'center';
        g.fillText(String(Math.abs(p)), nx, -15);
        if (broken) {
          g.strokeStyle = '#9c2f2f';
          g.lineWidth = 1.8;
          g.beginPath();
          g.moveTo(nx - 6, 8); g.lineTo(nx + 6, 20);
          g.moveTo(nx + 6, 8); g.lineTo(nx - 6, 20);
          g.stroke();
        }
      }

      // Center ruby pivot
      g.fillStyle = balanced ? '#2d6a4f' : '#9c2f2f';
      g.beginPath();
      g.arc(0, 0, 7.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#f1d382';
      g.lineWidth = 2;
      g.stroke();
      g.restore();

      // Hanging items (always vertical under gravity!)
      for (const p of NOTCHES) {
        if (level.broken.includes(p)) continue;
        const np = notchScreenPos(p, lay, angle);
        const fixed = level.fixed.find(f => f.p === p);
        const vial = vials.find(v => v.pos === p);
        if (fixed || vial) {
          g.strokeStyle = '#5c4218';
          g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(np.x, np.y + 4);
          g.lineTo(np.x, np.y + 30);
          g.stroke();
          if (fixed) drawFixedWeight(np.x, np.y + 42, fixed.w);
          else drawVial(np.x, np.y + 44, vial, t, 0.96, selectedId === vial.id, hoverNotch === p);
          // Torque tag under item
          const wt = fixed ? fixed.w : vial.w;
          g.fillStyle = 'rgba(61,44,29,0.72)';
          g.font = '11px Georgia, serif';
          g.textAlign = 'center';
          g.fillText(`${wt}×${Math.abs(p)}=${wt * Math.abs(p)}`, np.x, np.y + 74);
        } else if (selectedId !== null || hoverNotch === p) {
          // Subtle hook drop cue
          g.strokeStyle = hoverNotch === p ? '#9c2f2f' : 'rgba(61,44,29,0.28)';
          g.lineWidth = hoverNotch === p ? 1.8 : 1.1;
          g.beginPath();
          g.moveTo(np.x, np.y + 4);
          g.lineTo(np.x, np.y + 24);
          g.arc(np.x, np.y + 28, 4, -Math.PI / 2, Math.PI * 1.1);
          g.stroke();
        }
      }

      // Torque Ledger Panel
      const ledgerY = Math.max(58, lay.pivotY - 102);
      g.save();
      g.fillStyle = 'rgba(239,226,196,0.82)';
      g.strokeStyle = 'rgba(61,44,29,0.45)';
      g.lineWidth = 1.2;
      const lw = Math.min(340, w - 48);
      g.fillRect(lay.cx - lw / 2, ledgerY, lw, 34);
      g.strokeRect(lay.cx - lw / 2, ledgerY, lw, 34);
      g.font = 'bold 13px "Songti SC", Georgia, serif';
      g.textBaseline = 'middle';
      g.fillStyle = '#3d2c1d';
      g.textAlign = 'left';
      g.fillText(`左矩 Σ = ${left}`, lay.cx - lw / 2 + 12, ledgerY + 17);
      g.textAlign = 'right';
      g.fillText(`右矩 Σ = ${right}`, lay.cx + lw / 2 - 12, ledgerY + 17);
      g.textAlign = 'center';
      g.fillStyle = net === 0 ? '#2d6a4f' : '#9c2f2f';
      g.fillText(net === 0 ? '✦ 力矩归零 ✦' : `差值 Δ ${net > 0 ? '+' + net : net}`, lay.cx, ledgerY + 17);
      g.restore();

      // Alchemy Tray at bottom
      g.save();
      g.fillStyle = 'rgba(61,44,29,0.1)';
      g.strokeStyle = '#3d2c1d';
      g.lineWidth = 1.5;
      const tx = lay.cx - lay.trayW / 2;
      g.fillRect(tx, lay.trayY - 38, lay.trayW, 74);
      g.strokeRect(tx, lay.trayY - 38, lay.trayW, 74);
      g.fillStyle = '#3d2c1d';
      g.font = '11px "Songti SC", serif';
      g.textAlign = 'left';
      g.fillText('炼金药瓶架 · 点选药瓶再点天平刻度（右键可取下）', tx + 10, lay.trayY - 26);

      for (let i = 0; i < vials.length; i++) {
        const v = vials[i];
        const tp = trayVialPos(i, lay);
        if (v.pos === null) {
          drawVial(tp.x, tp.y + 4, v, t, 1, selectedId === v.id, hoverVialId === v.id);
        } else {
          // Empty wooden recess
          g.strokeStyle = 'rgba(61,44,29,0.28)';
          g.setLineDash([3, 3]);
          g.beginPath();
          g.arc(tp.x, tp.y + 6, 15, 0, Math.PI * 2);
          g.stroke();
          g.setLineDash([]);
          g.fillStyle = 'rgba(61,44,29,0.4)';
          g.font = '11px Georgia, serif';
          g.textAlign = 'center';
          g.fillText(`${v.w}g`, tp.x, tp.y + 10);
        }
      }
      g.restore();

      // Victory wax seal overlay
      if (solved) {
        const pop = Math.min(1, solvedTimer * 3.5);
        g.save();
        g.translate(lay.cx, lay.pivotY + 58);
        g.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop);
        g.fillStyle = 'rgba(156,47,47,0.92)';
        g.beginPath();
        g.arc(0, 0, 38, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#efe2c4';
        g.lineWidth = 2;
        g.setLineDash([4, 2]);
        g.beginPath();
        g.arc(0, 0, 32, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = '#efe2c4';
        g.font = 'bold 14px "Songti SC", serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('配平成功', 0, -5);
        g.font = '11px Georgia, serif';
        g.fillText('Σ M = 0', 0, 12);
        g.restore();
      }
    }

    loadLevel(0);
    ctx.reportState('playing');

    ctx.raf((dt, t) => {
      const { net } = getTorques();
      const targetAngle = ctx.utils.clamp(net / 26, -0.34, 0.34);
      const spring = 18;
      const damp = 4.6;
      angVel += ((targetAngle - angle) * spring - angVel * damp) * dt;
      angle += angVel * dt;
      if (solved) solvedTimer += dt;
      if (hintFlash) {
        hintFlash.t -= dt;
        if (hintFlash.t <= 0) hintFlash = null;
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      drawManuscriptFrame(t);
      drawScale(t);

      // Particles
      for (const p of particles) {
        g.globalAlpha = Math.max(0, p.life / p.maxLife);
        g.fillStyle = p.col;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    });

    return {
      destroy() {},
      restart() {
        totalScore = 0;
        loadLevel(0);
        ctx.reportState('playing');
      },
    };
  },
};
