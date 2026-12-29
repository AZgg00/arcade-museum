// g038: 瑞士极简叠叠塔 (Swiss Tower Stacker)
// Style: 瑞士国际主义平面 | Palette: ['#f5f5f4', '#dc2626', '#171717']
export default {
  id: 'g038',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: c } = view;
    let W = view.w, H = view.h;

    const FONT = '"Helvetica Neue", Helvetica, Arial, "PingFang SC", sans-serif';
    const BASE_W = 220;
    const BLOCK_H = 26;
    const PERFECT_TOL = 5.5;
    const EXPAND_STEP = 16;

    // World coordinates: x=0 is tower centerline, y=0 is ground, y grows UPWARD
    let state = 'playing'; // playing | gameover
    let stack = []; // { x, w, floor, style: 'black'|'white'|'red', expanded: bool }
    let mover = null; // { x, w, dir, speed, floor }
    let debris = []; // sheared falling offcuts
    let pulses = []; // expanding registration frames for perfect drops
    let notices = []; // crisp Swiss telemetry tags

    let score = 0;
    let floors = 0;
    let perfectStreak = 0;
    let maxStreak = 0;
    let lastDeltaMm = null;
    let lastTag = '准备就绪';

    // Camera (world Y at bottom anchor, and zoom for gameover monument view)
    let camY = 0;
    let targetCamY = 0;
    let camZoom = 1;
    let targetZoom = 1;
    let shake = 0;

    const pad2 = (n) => String(n).padStart(2, '0');

    const updateHud = () => {
      const topW = stack.length ? Math.round(stack[stack.length - 1].w) : BASE_W;
      const streakTxt = perfectStreak > 0 ? `完美连击 ×${perfectStreak}` : '精准落块';
      ctx.setHudInfo(`层数 ${pad2(floors)}F | 得分 ${score} | 宽度 ${topW}mm | ${streakTxt}`);
    };

    const spawnNextMover = () => {
      const top = stack[stack.length - 1];
      const nextFloor = top.floor + 1;
      const dir = nextFloor % 2 === 1 ? 1 : -1;
      const span = Math.max(155, BASE_W * 0.88);
      const speed = Math.min(500, 190 + nextFloor * 9.5 + Math.sin(nextFloor * 0.65) * 18);
      mover = {
        x: top.x - dir * span,
        w: top.w,
        dir,
        span,
        anchorX: top.x,
        speed,
        floor: nextFloor,
      };
      targetCamY = Math.max(0, (nextFloor - 7) * BLOCK_H);
    };

    const restart = () => {
      state = 'playing';
      score = 0;
      floors = 0;
      perfectStreak = 0;
      maxStreak = 0;
      lastDeltaMm = null;
      lastTag = '空格或点击落块';
      debris = [];
      pulses = [];
      notices = [];
      camY = 0;
      targetCamY = 0;
      camZoom = 1;
      targetZoom = 1;
      shake = 0;

      // Architectural foundation plinth + floor 0
      stack = [{ x: 0, w: BASE_W, floor: 0, style: 'black', expanded: false }];
      spawnNextMover();
      ctx.reportScore(0);
      ctx.reportState('playing');
      updateHud();
    };

    const pickBlockStyle = (floor, expanded) => {
      if (expanded || floor % 5 === 0) return 'red';
      return floor % 2 === 1 ? 'white' : 'black';
    };

    const dropBlock = () => {
      if (state === 'gameover') { restart(); return; }
      if (state !== 'playing' || !mover) return;

      const top = stack[stack.length - 1];
      const m = mover;
      const mLeft = m.x - m.w / 2;
      const mRight = m.x + m.w / 2;
      const tLeft = top.x - top.w / 2;
      const tRight = top.x + top.w / 2;

      const overlapL = Math.max(mLeft, tLeft);
      const overlapR = Math.min(mRight, tRight);
      const overlapW = overlapR - overlapL;
      const rawDelta = m.x - top.x;

      // Missed completely -> Game Over
      if (overlapW <= 1.5) {
        debris.push({
          x: m.x, y: m.floor * BLOCK_H, w: m.w, h: BLOCK_H,
          vx: m.dir * 80, vy: 20, rot: 0, vrot: m.dir * 2.1,
          style: 'red',
        });
        mover = null;
        state = 'gameover';
        shake = 9;
        lastTag = '重心失衡 · 建筑封顶';
        // Compute monument zoom to frame the whole tower nicely
        const towerH = (stack.length + 2) * BLOCK_H;
        const availH = H * 0.62;
        targetZoom = clamp(availH / Math.max(availH, towerH), 0.34, 1);
        targetCamY = Math.max(0, (stack.length * BLOCK_H) * 0.48 - H * 0.14);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose');
        updateHud();
        return;
      }

      const isPerfect = Math.abs(rawDelta) <= PERFECT_TOL;
      let placedX, placedW, expanded = false;

      if (isPerfect) {
        perfectStreak++;
        maxStreak = Math.max(maxStreak, perfectStreak);
        placedX = top.x;
        placedW = top.w;
        lastDeltaMm = 0;

        // 3+ consecutive perfect placements expand the tower base!
        if (perfectStreak >= 3 && placedW < BASE_W) {
          placedW = Math.min(BASE_W, placedW + EXPAND_STEP);
          expanded = true;
          lastTag = `完美连击 ×${perfectStreak} · 塔基拓宽!`;
          notices.push({
            x: placedX, y: m.floor * BLOCK_H + BLOCK_H,
            text: `+拓宽 ${Math.round(placedW)}mm`,
            color: '#dc2626', life: 1.25, maxLife: 1.25,
          });
        } else {
          lastTag = `0.0mm 完美重合 ×${perfectStreak}`;
          notices.push({
            x: placedX, y: m.floor * BLOCK_H + BLOCK_H,
            text: `完美 ×${perfectStreak}`,
            color: '#dc2626', life: 1.0, maxLife: 1.0,
          });
        }

        pulses.push({
          x: placedX, y: m.floor * BLOCK_H, w: placedW, h: BLOCK_H,
          expanded, life: 0.55, maxLife: 0.55,
        });

        // Ascending crisp Swiss harmonic chime
        const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0, 880.0];
        const freq = scale[Math.min(scale.length - 1, perfectStreak - 1)];
        ctx.audio.playTone(freq, 0.18, 'triangle', 0.32);
        if (expanded) {
          ctx.audio.playTone(freq * 1.5, 0.24, 'sine', 0.26);
        }
      } else {
        perfectStreak = 0;
        placedW = overlapW;
        placedX = (overlapL + overlapR) / 2;
        lastDeltaMm = rawDelta;
        const sideTxt = rawDelta > 0 ? '偏右' : '偏左';
        lastTag = `${sideTxt} ${(Math.abs(rawDelta) * 0.45).toFixed(1)}mm · 裁切`;

        // Spawn sheared offcut debris
        const cutW = m.w - overlapW;
        const cutLeft = rawDelta > 0 ? overlapR : mLeft;
        const cutX = cutLeft + cutW / 2;
        const sideDir = rawDelta > 0 ? 1 : -1;
        debris.push({
          x: cutX, y: m.floor * BLOCK_H, w: cutW, h: BLOCK_H,
          vx: sideDir * (45 + Math.min(90, cutW * 0.8)),
          vy: 35,
          rot: 0,
          vrot: sideDir * (1.8 + Math.random() * 1.4),
          style: pickBlockStyle(m.floor, false),
        });
        ctx.audio.sfx('click', 'wood');
      }

      floors = m.floor;
      const gain = 10 + (isPerfect ? perfectStreak * 15 : 0) + (expanded ? 50 : 0);
      score += gain;
      ctx.reportScore(score);

      stack.push({
        x: placedX,
        w: placedW,
        floor: m.floor,
        style: pickBlockStyle(m.floor, expanded),
        expanded,
      });

      spawnNextMover();
      updateHud();
    };

    // Controls
    ctx.onKey((e) => {
      if (['Space', ' ', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (e.code === 'Space' || e.key === 'Enter' || e.key === 'ArrowDown') {
        dropBlock();
      }
    }, 'keydown');

    const onPointerDown = (e) => {
      if (e.button === 2) return;
      dropBlock();
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
    });

    const update = (dt) => {
      if (shake > 0) shake = Math.max(0, shake - dt * 28);
      camY = lerp(camY, targetCamY, Math.min(1, dt * 7.5));
      camZoom = lerp(camZoom, targetZoom, Math.min(1, dt * 4.5));

      if (state === 'playing' && mover) {
        mover.x += mover.dir * mover.speed * dt;
        const minX = mover.anchorX - mover.span;
        const maxX = mover.anchorX + mover.span;
        if (mover.x > maxX) { mover.x = maxX; mover.dir = -1; }
        else if (mover.x < minX) { mover.x = minX; mover.dir = 1; }
      }

      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.vy -= 920 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rot += d.vrot * dt;
        if (d.y < camY - H) debris.splice(i, 1);
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].life -= dt;
        if (pulses[i].life <= 0) pulses.splice(i, 1);
      }

      for (let i = notices.length - 1; i >= 0; i--) {
        notices[i].y += 42 * dt;
        notices[i].life -= dt;
        if (notices[i].life <= 0) notices.splice(i, 1);
      }
    };

    const drawSlab = (x, y, w, h, style, floorNum) => {
      // y is world bottom edge; in canvas transform y is inverted via worldToScreen
      const left = x - w / 2;
      if (style === 'black') {
        c.fillStyle = '#171717';
        c.fillRect(left, y, w, h);
        c.strokeStyle = '#171717';
        c.lineWidth = 1;
        c.strokeRect(left + 0.5, y + 0.5, w - 1, h - 1);
      } else if (style === 'red') {
        c.fillStyle = '#dc2626';
        c.fillRect(left, y, w, h);
        c.strokeStyle = '#991b1b';
        c.lineWidth = 1;
        c.strokeRect(left + 0.5, y + 0.5, w - 1, h - 1);
      } else {
        c.fillStyle = '#f5f5f4';
        c.fillRect(left, y, w, h);
        c.strokeStyle = '#171717';
        c.lineWidth = 1.6;
        c.strokeRect(left + 0.8, y + 0.8, w - 1.6, h - 1.6);
      }

      // Crisp Swiss grotesque floor numeral inside slab
      if (floorNum !== null && w >= 28) {
        c.fillStyle = style === 'white' ? '#171717' : '#f5f5f4';
        c.font = `700 11px ${FONT}`;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(pad2(floorNum), left + 7, y + h / 2 + 0.5);
        // Right subtle width tick for wider blocks
        if (w >= 86) {
          c.fillStyle = style === 'white' ? 'rgba(23,23,23,0.45)' : 'rgba(245,245,244,0.55)';
          c.font = `500 9px ${FONT}`;
          c.textAlign = 'right';
          c.fillText(`${Math.round(w)}`, left + w - 7, y + h / 2 + 0.5);
        }
      }
    };

    const drawSwissCross = (x, y, size, color = '#dc2626') => {
      const arm = size * 0.32;
      c.fillStyle = color;
      c.fillRect(x - size / 2, y - arm / 2, size, arm);
      c.fillRect(x - arm / 2, y - size / 2, arm, size);
    };

    const draw = () => {
      // Archival matte off-white Swiss poster ground
      c.fillStyle = '#f5f5f4';
      c.fillRect(0, 0, W, H);

      const scale = Math.min(1.18, Math.max(0.72, Math.min(W / 540, H / 520))) * camZoom;
      const originX = W * 0.5 + (shake > 0.2 ? (Math.random() - 0.5) * shake : 0);
      const baseScreenY = H * 0.84;

      const worldToScreenY = (wy) => baseScreenY - (wy - camY) * scale;

      // Swiss mathematical grid (vertical modular columns + horizontal floor rules)
      c.strokeStyle = '#e7e5e4';
      c.lineWidth = 1;
      const colStep = Math.max(44, Math.round(W / 12));
      for (let gx = colStep; gx < W; gx += colStep) {
        c.beginPath(); c.moveTo(gx + 0.5, 0); c.lineTo(gx + 0.5, H); c.stroke();
      }
      // Subtle horizontal elevation rules aligned with floors
      const firstVisFloor = Math.max(0, Math.floor((camY - H * 0.3 / scale) / BLOCK_H));
      const lastVisFloor = Math.ceil((camY + H * 1.1 / scale) / BLOCK_H);
      for (let f = firstVisFloor; f <= lastVisFloor; f++) {
        const sy = worldToScreenY(f * BLOCK_H);
        if (sy < -20 || sy > H + 20) continue;
        const isMajor = f % 5 === 0;
        c.strokeStyle = isMajor ? '#d6d3d1' : 'rgba(214, 211, 209, 0.45)';
        c.lineWidth = isMajor ? 1.1 : 0.7;
        c.beginPath(); c.moveTo(42, Math.round(sy) + 0.5); c.lineTo(W - 24, Math.round(sy) + 0.5); c.stroke();

        // Left architectural datum ruler labels
        if (isMajor) {
          c.fillStyle = f === 0 ? '#171717' : '#78716c';
          c.font = `700 10px ${FONT}`;
          c.textAlign = 'right';
          c.textBaseline = 'middle';
          c.fillText(`${pad2(f)}F`, 36, sy);
        }
      }

      // Vertical spine hairline at center x=0
      c.strokeStyle = 'rgba(220, 38, 38, 0.22)';
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(originX + 0.5, 18); c.lineTo(originX + 0.5, H - 18); c.stroke();

      // Ground datum bar
      const groundY = worldToScreenY(0);
      if (groundY < H + 40) {
        c.fillStyle = '#171717';
        c.fillRect(42, groundY, W - 66, 2.5);
      }

      // Draw world-space architectural tower
      c.save();
      c.translate(originX, baseScreenY);
      c.scale(scale, scale);

      // Stacked slabs
      for (const b of stack) {
        const topY = -(b.floor * BLOCK_H - camY) - BLOCK_H;
        drawSlab(b.x, topY, b.w, BLOCK_H, b.style, b.floor);
      }

      // Sheared falling debris
      for (const d of debris) {
        const cy = -(d.y - camY) - d.h / 2;
        c.save();
        c.translate(d.x, cy);
        c.rotate(d.rot);
        drawSlab(0, -d.h / 2, d.w, d.h, d.style, null);
        c.restore();
      }

      // Active reciprocating slider + precision registration guide hairlines
      if (mover && state === 'playing') {
        const top = stack[stack.length - 1];
        const mTopY = -(mover.floor * BLOCK_H - camY) - BLOCK_H;

        // Vertical guide ticks projecting down onto top slab edges
        c.strokeStyle = Math.abs(mover.x - top.x) <= PERFECT_TOL
          ? '#dc2626'
          : 'rgba(23, 23, 23, 0.28)';
        c.lineWidth = Math.abs(mover.x - top.x) <= PERFECT_TOL ? 1.5 : 1;
        c.beginPath();
        c.moveTo(mover.x - mover.w / 2, mTopY + BLOCK_H);
        c.lineTo(mover.x - mover.w / 2, mTopY + BLOCK_H + 10);
        c.moveTo(mover.x + mover.w / 2, mTopY + BLOCK_H);
        c.lineTo(mover.x + mover.w / 2, mTopY + BLOCK_H + 10);
        c.stroke();

        // Active block
        const activeStyle = pickBlockStyle(mover.floor, false);
        drawSlab(mover.x, mTopY, mover.w, BLOCK_H, activeStyle, mover.floor);

        // Red Swiss alignment dot on centerline of active block
        c.fillStyle = activeStyle === 'red' ? '#f5f5f4' : '#dc2626';
        c.fillRect(mover.x - 2, mTopY - 6, 4, 4);
      }

      // Perfect registration flash frames
      for (const p of pulses) {
        const prog = 1 - p.life / p.maxLife;
        const topY = -(p.y - camY) - p.h;
        const pad = prog * (p.expanded ? 22 : 13);
        c.save();
        c.globalAlpha = (1 - prog) * 0.9;
        c.strokeStyle = '#dc2626';
        c.lineWidth = p.expanded ? 2.8 : 1.8;
        c.strokeRect(p.x - p.w / 2 - pad, topY - pad * 0.45, p.w + pad * 2, p.h + pad * 0.9);
        c.restore();
      }

      // World-space telemetry callouts
      for (const n of notices) {
        const sy = -(n.y - camY) - 8;
        c.save();
        c.globalAlpha = clamp(n.life / n.maxLife, 0, 1);
        c.fillStyle = n.color;
        c.font = `700 13px ${FONT}`;
        c.textAlign = 'center';
        c.fillText(n.text, n.x, sy);
        c.restore();
      }

      c.restore(); // end world transform

      // Swiss Editorial Poster Header (Top-Left)
      const marginL = 52;
      drawSwissCross(marginL + 9, 28, 16, '#dc2626');
      c.fillStyle = '#171717';
      c.font = `800 13px ${FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('SWISS TOWER / 叠叠塔', marginL + 24, 28);

      // Giant Swiss Index Numeral (Current Floor)
      c.fillStyle = '#171717';
      c.font = `800 ${W < 420 ? 44 : 58}px ${FONT}`;
      c.textBaseline = 'top';
      c.fillText(pad2(floors), marginL - 2, 42);
      c.fillStyle = '#dc2626';
      c.font = `700 12px ${FONT}`;
      c.fillText(`得分 ${score}`, marginL, W < 420 ? 92 : 106);

      // Top-Right Precision Telemetry Column
      const marginR = W - 24;
      c.textAlign = 'right';
      c.fillStyle = '#171717';
      c.font = `700 12px ${FONT}`;
      const curW = stack.length ? Math.round(stack[stack.length - 1].w) : BASE_W;
      c.fillText(`宽度 ${curW} / ${BASE_W} mm`, marginR, 22);
      c.fillStyle = perfectStreak >= 3 ? '#dc2626' : '#57534e';
      c.font = `700 12px ${FONT}`;
      c.fillText(lastTag, marginR, 40);

      // Streak pips (3 pips to trigger base expansion!)
      const pipY = 58;
      for (let i = 0; i < 3; i++) {
        const lit = i < Math.min(3, perfectStreak);
        c.fillStyle = lit ? '#dc2626' : '#d6d3d1';
        c.fillRect(marginR - (3 - i) * 14 + 2, pipY, 10, 5);
      }
      c.fillStyle = '#78716c';
      c.font = `500 10px ${FONT}`;
      c.fillText(perfectStreak >= 3 ? '连击拓宽已激活' : '3连完美可扩大塔基', marginR, 70);

      // Bottom-left minimal Swiss footnote rule
      c.fillStyle = '#171717';
      c.fillRect(marginL, H - 24, 28, 2);
      c.fillStyle = '#78716c';
      c.font = `500 11px ${FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('空格 / 点击 精准落块', marginL + 36, H - 23);

      // Game Over Swiss Typographic Card (positioned cleanly without hiding the zoomed monument)
      if (state === 'gameover') {
        const cardW = Math.min(300, W - 48);
        const cardH = 148;
        const cx = (W - cardW) / 2;
        const cy = Math.max(106, H * 0.22);

        c.fillStyle = 'rgba(245, 245, 244, 0.96)';
        c.fillRect(cx, cy, cardW, cardH);
        c.strokeStyle = '#171717';
        c.lineWidth = 2;
        c.strokeRect(cx, cy, cardW, cardH);
        // Red Swiss top bar
        c.fillStyle = '#dc2626';
        c.fillRect(cx, cy, cardW, 6);

        c.fillStyle = '#171717';
        c.font = `800 22px ${FONT}`;
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText('建筑封顶', cx + 20, cy + 20);

        c.fillStyle = '#dc2626';
        c.font = `800 22px ${FONT}`;
        c.textAlign = 'right';
        c.fillText(`${pad2(floors)}F`, cx + cardW - 20, cy + 20);

        c.fillStyle = '#171717';
        c.fillRect(cx + 20, cy + 52, cardW - 40, 1);

        c.font = `600 14px ${FONT}`;
        c.textAlign = 'left';
        c.fillText(`最终得分：${score}`, cx + 20, cy + 64);
        c.fillStyle = '#57534e';
        c.fillText(`最高完美连击：×${maxStreak}`, cx + 20, cy + 86);
        c.textAlign = 'right';
        c.fillText(`最高纪录：${Math.max(score, ctx.getBestScore() || 0)}`, cx + cardW - 20, cy + 64);

        c.fillStyle = '#dc2626';
        c.font = `700 13px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('点击或按空格重新筑塔', cx + cardW / 2, cy + 118);
      }
    };

    restart();

    ctx.raf((dt) => {
      update(dt);
      draw();
    });

    return {
      restart,
      destroy() {},
    };
  },
};
