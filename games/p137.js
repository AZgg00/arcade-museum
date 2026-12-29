// p137 - 热气球风层竞赛 (Balloon Wind-Layer Race)
// Visual Style: Victorian Painted Hot-Air Balloon Tapestry (antique parchment sky, 3 stratified wind layers, Montgolfier balloons, brass altimeter & storm clouds)

export default {
  id: 'p137',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      parchment: '#f3e7ce',
      skyHigh: '#c7dced',
      skyMid: '#e8d8b7',
      skyLow: '#cfb791',
      ink: '#2d2118',
      inkSoft: 'rgba(45, 33, 24, 0.58)',
      brass: '#b8862d',
      brassBright: '#ecc165',
      p1Main: '#b91c1c',
      p1Stripe: '#facc15',
      p2Main: '#1d4ed8',
      p2Stripe: '#f8fafc',
      tailwind: '#15803d',
      headwind: '#b91c1c',
      breeze: '#0369a1',
      storm: '#475569',
      lightning: '#fde047',
      cream: '#fffaf0',
    };

    const FONT = '"Songti SC", "Georgia", "PingFang SC", serif';
    const UI_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const WORLD_H = 480;
    const LAYER_H = WORLD_H / 3;
    const VIEW_W = 920;
    const FINISH_DIST = 2500;
    const BALLOON_R = 22;

    const layout = { sx: 0, sy: 0, scale: 1, footerH: 28 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topH = 74;
      const availW = Math.max(300, W - 28);
      const availH = Math.max(220, H - topH - layout.footerH - 16);
      layout.scale = Math.min(availW / VIEW_W, availH / WORLD_H);
      layout.sx = (W - VIEW_W * layout.scale) * 0.5;
      layout.sy = topH + (availH - WORLD_H * layout.scale) * 0.5;
    }

    function toSX(worldX) { return layout.sx + (worldX - state.camX) * layout.scale; }
    function toSY(worldY) { return layout.sy + worldY * layout.scale; }

    // ---- Audio (Propane Burner, Vent Hiss, Sandbag Thump & Thunder) ----
    function playBurnerPulse() {
      ctx.audio.playNoise(0.08, 0.08, 180, 950);
      ctx.audio.playTone(115, 0.08, 'triangle', 0.07, 138);
    }

    function playBallastDrop() {
      ctx.audio.playTone(320, 0.09, 'sine', 0.2, 180);
      ctx.audio.playNoise(0.04, 0.12, 900, 3200);
    }

    function playSandbagHit() {
      ctx.audio.playTone(135, 0.16, 'sawtooth', 0.26, 62);
      ctx.audio.playNoise(0.1, 0.24, 240, 1400);
    }

    function playStormZap() {
      ctx.audio.playNoise(0.14, 0.26, 600, 4800);
      ctx.audio.playTone(220, 0.18, 'square', 0.18, 90);
    }

    function playRingBoost() {
      ctx.audio.playTone(587.33, 0.12, 'triangle', 0.22, 880);
      ctx.setTimeout(() => ctx.audio.playTone(1046.5, 0.16, 'sine', 0.2), 60);
    }

    function playWindShiftBell() {
      ctx.audio.playTone(659.25, 0.16, 'triangle', 0.2);
      ctx.setTimeout(() => ctx.audio.playTone(523.25, 0.2, 'sine', 0.18), 90);
    }

    // ---- State ----
    const held = new Set();
    let state = null;
    let particles = [];
    let callouts = [];

    function spawnPuffs(wx, wy, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 30 + Math.random() * 110;
        particles.push({
          x: wx, y: wy,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2.5 + Math.random() * 4,
          color,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65,
        });
      }
    }

    function addCallout(text, wx, wy, color = PAL.ink, dur = 1.1) {
      callouts.push({ text, x: wx, y: wy, color, life: dur, maxLife: dur });
    }

    function makeBalloon(id, startY, mainCol, stripeCol) {
      return {
        id,
        x: 110,
        y: startY,
        vx: 0,
        vy: 0,
        mainCol,
        stripeCol,
        burnerOn: false,
        ventOn: false,
        burnerSfxCd: 0,
        bags: 3,
        bagRecharge: 0,
        dropCd: 0,
        stun: 0,
        weightTimer: 0,
        boostTimer: 0,
        hitsLanded: 0,
      };
    }

    function buildCourseObjects() {
      state.storms = [];
      state.rings = [];
      for (let dist = 440; dist < FINISH_DIST - 180; dist += 310) {
        const layer = Math.floor(Math.random() * 3);
        state.storms.push({
          id: state.seq++,
          x: dist + (Math.random() - 0.5) * 90,
          y: layer * LAYER_H + 55 + Math.random() * (LAYER_H - 110),
          rx: 46, ry: 26,
          zapCd: 0,
        });
        const ringLayer = (layer + 1 + Math.floor(Math.random() * 2)) % 3;
        state.rings.push({
          id: state.seq++,
          x: dist + 140 + (Math.random() - 0.5) * 60,
          y: ringLayer * LAYER_H + LAYER_H * 0.5,
          r: 24,
          usedBy: new Set(),
        });
      }
    }

    function rollWinds(prev) {
      const patterns = [
        [195, 55, -90],
        [-90, 195, 55],
        [55, -90, 195],
        [195, -90, 55],
        [-90, 55, 195],
        [55, 195, -90],
      ];
      let next = patterns[Math.floor(Math.random() * patterns.length)];
      if (prev && next[0] === prev[0] && next[1] === prev[1]) {
        next = patterns[(patterns.indexOf(next) + 1) % patterns.length];
      }
      return next.slice();
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · 热气球风层竞赛 第${state.leg}赛段 (先得${getTargetScore()}分)`);
    }

    function initLeg() {
      state.balloons = [
        makeBalloon(1, WORLD_H * 0.34, PAL.p1Main, PAL.p1Stripe),
        makeBalloon(2, WORLD_H * 0.66, PAL.p2Main, PAL.p2Stripe),
      ];
      state.sandbags = [];
      state.winds = rollWinds(null);
      state.nextWinds = rollWinds(state.winds);
      state.windTimer = 7.5;
      state.camX = 0;
      state.phase = 'play';
      state.legOverTimer = 0;
      state.banner = `第 ${state.leg} 赛段 · 乘顺风急流冲线!`;
      state.bannerTimer = 1.4;
      buildCourseObjects();
      updateHud();
    }

    function resetMatch() {
      held.clear();
      particles = [];
      callouts = [];
      state = {
        time: 0,
        phase: 'play', // 'play' | 'legover' | 'matchover'
        leg: 1,
        scores: { 1: 0, 2: 0 },
        winner: 0,
        camX: 0,
        winds: [195, 55, -90],
        nextWinds: [55, 195, -90],
        windTimer: 7.5,
        balloons: [],
        sandbags: [],
        storms: [],
        rings: [],
        seq: 1,
        banner: '',
        bannerTimer: 0,
        legOverTimer: 0,
        shake: 0,
      };
      initLeg();
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('bell', 'default');
    }

    function dropSandbag(bl) {
      if (!state || state.phase !== 'play' || bl.bags <= 0 || bl.dropCd > 0) return;
      bl.bags -= 1;
      bl.dropCd = 0.45;
      // Ballast drop gives immediate upward buoyancy kick!
      bl.vy = Math.min(bl.vy - 92, -60);
      state.sandbags.push({
        id: state.seq++,
        owner: bl.id,
        x: bl.x,
        y: bl.y + BALLOON_R + 10,
        vx: bl.vx * 0.45,
        vy: 170,
        life: 3.2,
      });
      playBallastDrop();
      spawnPuffs(bl.x, bl.y + BALLOON_R + 8, PAL.parchment, 8);
    }

    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 20);
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.94; p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.life -= dt; co.y -= dt * 22;
        if (co.life <= 0) callouts.splice(i, 1);
      }

      if (state.phase === 'legover') {
        state.legOverTimer -= dt;
        if (state.legOverTimer <= 0) {
          state.leg += 1;
          initLeg();
        }
        return;
      }
      if (state.phase !== 'play') return;

      // Wind-layer rotation cycle
      state.windTimer -= dt;
      if (state.windTimer <= 0) {
        state.winds = state.nextWinds.slice();
        state.nextWinds = rollWinds(state.winds);
        state.windTimer = 7.5;
        playWindShiftBell();
        state.banner = '气旋转向! 风层已切换!';
        state.bannerTimer = 1.1;
      }

      // Balloons physics
      for (const bl of state.balloons) {
        if (bl.dropCd > 0) bl.dropCd = Math.max(0, bl.dropCd - dt);
        if (bl.stun > 0) bl.stun = Math.max(0, bl.stun - dt);
        if (bl.weightTimer > 0) bl.weightTimer = Math.max(0, bl.weightTimer - dt);
        if (bl.boostTimer > 0) bl.boostTimer = Math.max(0, bl.boostTimer - dt);
        if (bl.burnerSfxCd > 0) bl.burnerSfxCd = Math.max(0, bl.burnerSfxCd - dt);

        if (bl.bags < 3) {
          bl.bagRecharge += dt;
          if (bl.bagRecharge >= 3.8) {
            bl.bagRecharge = 0;
            bl.bags += 1;
          }
        }

        const up = bl.id === 1 ? held.has('KeyW') : (held.has('ArrowUp') || held.has('KeyI'));
        const down = bl.id === 1 ? held.has('KeyS') : (held.has('ArrowDown') || held.has('KeyK'));
        const left = bl.id === 1 ? held.has('KeyA') : (held.has('ArrowLeft') || held.has('KeyJ'));
        const right = bl.id === 1 ? held.has('KeyD') : (held.has('ArrowRight') || held.has('KeyL'));

        bl.burnerOn = up && bl.stun <= 0;
        bl.ventOn = down;

        // Vertical buoyancy
        let ay = 26; // gentle natural sink
        if (bl.weightTimer > 0) ay += 170;
        if (bl.burnerOn) {
          ay -= 330;
          if (bl.burnerSfxCd <= 0) {
            bl.burnerSfxCd = 0.14;
            playBurnerPulse();
          }
        }
        if (bl.ventOn) ay += 270;

        bl.vy = clamp(bl.vy + ay * dt, -210, 230);
        bl.vy *= Math.pow(0.28, dt);
        bl.y = clamp(bl.y + bl.vy * dt, 34, WORLD_H - 36);
        if (bl.y <= 35 || bl.y >= WORLD_H - 37) bl.vy *= 0.2;

        // Layer wind current!
        const layerIdx = clamp(Math.floor(bl.y / LAYER_H), 0, 2);
        const windSpeed = state.winds[layerIdx];
        const trimX = (right ? 52 : 0) - (left ? 52 : 0);
        const bonusX = bl.boostTimer > 0 ? 150 : 0;
        const penX = bl.stun > 0 ? -70 : (bl.weightTimer > 0 ? -65 : 0);
        const targetVx = windSpeed + trimX + bonusX + penX;

        bl.vx = lerp(bl.vx, targetVx, Math.min(1, dt * 3.4));
        bl.x = clamp(bl.x + bl.vx * dt, 36, FINISH_DIST + 40);

        // Storm cloud collision
        for (const st of state.storms) {
          const dx = (bl.x - st.x) / (st.rx + BALLOON_R * 0.7);
          const dy = (bl.y - st.y) / (st.ry + BALLOON_R * 0.7);
          if (dx * dx + dy * dy < 1 && bl.stun <= 0) {
            bl.stun = 0.85;
            bl.vy = 135;
            state.shake = Math.max(state.shake, 6);
            playStormZap();
            spawnPuffs(bl.x, bl.y, PAL.lightning, 14);
            addCallout('⚡ 雷云失压!', bl.x, bl.y - 26, PAL.headwind, 0.95);
          }
        }

        // Brass wind-ring boost
        for (const rg of state.rings) {
          if (rg.usedBy.has(bl.id)) continue;
          if (Math.hypot(bl.x - rg.x, bl.y - rg.y) < rg.r + BALLOON_R) {
            rg.usedBy.add(bl.id);
            bl.boostTimer = 1.25;
            bl.bags = Math.min(3, bl.bags + 1);
            playRingBoost();
            spawnPuffs(rg.x, rg.y, PAL.brassBright, 14);
            addCallout('风环加速 +沙袋!', bl.x, bl.y - 28, PAL.tailwind, 1.0);
          }
        }
      }

      // Sandbags fall & hit rival balloon below!
      for (let i = state.sandbags.length - 1; i >= 0; i--) {
        const sb = state.sandbags[i];
        sb.vy += 420 * dt;
        sb.x += sb.vx * dt;
        sb.y += sb.vy * dt;
        sb.life -= dt;
        if (sb.life <= 0 || sb.y > WORLD_H + 20) {
          state.sandbags.splice(i, 1);
          continue;
        }
        const rival = state.balloons[sb.owner === 1 ? 1 : 0];
        if (Math.hypot(rival.x - sb.x, rival.y - sb.y) < BALLOON_R + 12) {
          rival.weightTimer = 1.5;
          rival.vy = Math.max(rival.vy, 210);
          const dropper = state.balloons[sb.owner - 1];
          dropper.hitsLanded += 1;
          state.shake = Math.max(state.shake, 7);
          playSandbagHit();
          spawnPuffs(rival.x, rival.y - 12, PAL.parchment, 16);
          addCallout('沙袋砸顶! 下坠!', rival.x, rival.y - 28, PAL.headwind, 1.15);
          state.sandbags.splice(i, 1);
        }
      }

      // Smooth camera tracking
      const leadX = Math.max(state.balloons[0].x, state.balloons[1].x);
      const midX = (state.balloons[0].x + state.balloons[1].x) * 0.5;
      const focusX = lerp(midX, leadX, 0.55);
      const targetCam = clamp(focusX - VIEW_W * 0.52, 0, FINISH_DIST - VIEW_W + 130);
      state.camX = lerp(state.camX, targetCam, Math.min(1, dt * 5));

      // Finish line check!
      const f1 = state.balloons[0].x >= FINISH_DIST;
      const f2 = state.balloons[1].x >= FINISH_DIST;
      if (f1 || f2) {
        const w = f1 && f2
          ? (state.balloons[0].x >= state.balloons[1].x ? 1 : 2)
          : (f1 ? 1 : 2);
        state.scores[w] += 1;
        state.shake = 7;
        ctx.audio.sfx('win', 'default');
        ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
        updateHud();

        if (state.scores[w] >= getTargetScore()) {
          state.phase = 'matchover';
          state.winner = w;
          ctx.reportState('won');
        } else {
          state.phase = 'legover';
          state.legOverTimer = 1.9;
          state.banner = `P${w} 热气球率先冲过终点拱门!`;
          state.bannerTimer = 1.8;
        }
      }
    }

    // ---- Rendering (Victorian Painted Tapestry) ----
    function drawBalloonSprite(bl) {
      const lx = ctx.smoothNet ? ctx.smoothNet(`bl${bl.id}x`, bl.x, 16, 220) : bl.x;
      const ly = ctx.smoothNet ? ctx.smoothNet(`bl${bl.id}y`, bl.y, 16, 220) : bl.y;
      const sx = toSX(lx);
      const sy = toSY(ly);
      const s = layout.scale;
      const r = BALLOON_R * s;

      // Offscreen catch-up arrow if lagging behind left edge
      if (sx < layout.sx + 10) {
        c.save();
        c.fillStyle = bl.mainCol;
        c.beginPath(); c.roundRect(layout.sx + 8, clamp(sy - 14, layout.sy + 10, layout.sy + WORLD_H * s - 34), 62, 26, 6); c.fill();
        c.fillStyle = PAL.cream;
        c.font = `900 11px ${MONO}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(`◀ P${bl.id} ${Math.round(bl.x)}m`, layout.sx + 39, clamp(sy - 1, layout.sy + 23, layout.sy + WORLD_H * s - 21));
        c.restore();
        return;
      }

      c.save();
      c.translate(sx, sy);
      const tilt = clamp(bl.vx * 0.0009, -0.18, 0.18);
      c.rotate(tilt);

      // Ropes & wicker gondola basket
      c.strokeStyle = '#6b4c2a';
      c.lineWidth = 1.4 * s;
      c.beginPath();
      c.moveTo(-7 * s, r * 0.85); c.lineTo(-6 * s, r + 12 * s);
      c.moveTo(7 * s, r * 0.85); c.lineTo(6 * s, r + 12 * s);
      c.stroke();

      c.fillStyle = '#8b5e34';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.4;
      c.beginPath();
      c.roundRect(-8 * s, r + 10 * s, 16 * s, 10 * s, 3 * s);
      c.fill();
      c.stroke();

      // Burner flame glow
      if (bl.burnerOn) {
        c.fillStyle = '#f97316';
        c.beginPath();
        c.arc(0, r + 6 * s, (4.5 + Math.sin(state.time * 36) * 1.4) * s, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(0, r + 6 * s, 2.5 * s, 0, Math.PI * 2);
        c.fill();
      }

      // Quilted Montgolfier balloon envelope
      c.fillStyle = bl.stun > 0 ? '#64748b' : bl.mainCol;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, -2 * s, r, Math.PI * 0.78, Math.PI * 0.22, false);
      c.lineTo(8 * s, r * 0.92);
      c.lineTo(-8 * s, r * 0.92);
      c.closePath();
      c.fill();
      c.stroke();

      // Damask vertical stripes
      c.fillStyle = bl.stripeCol;
      c.beginPath();
      c.ellipse(0, -2 * s, r * 0.36, r * 0.92, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.2;
      c.stroke();

      // Gold belt & player tag
      c.fillStyle = PAL.ink;
      c.beginPath(); c.roundRect(-13 * s, -9 * s, 26 * s, 16 * s, 5 * s); c.fill();
      c.fillStyle = PAL.cream;
      c.font = `900 ${Math.round(11 * s)}px ${MONO}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(`P${bl.id}`, 0, -1 * s);

      // Vent steam puff on top
      if (bl.ventOn) {
        c.fillStyle = 'rgba(255,255,255,0.65)';
        c.beginPath(); c.arc(0, -r - 6 * s, 5 * s, 0, Math.PI * 2); c.fill();
      }

      // Sandbag ammo pips next to basket
      for (let k = 0; k < bl.bags; k++) {
        c.fillStyle = '#d97706';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1;
        c.beginPath();
        c.arc((-7 + k * 7) * s, r + 24 * s, 3.2 * s, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      c.fillStyle = PAL.parchment;
      c.fillRect(0, 0, W, H);

      // Top HUD & Brass Route Progress Map (leaving top-right clean!)
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.ink;
      c.font = `900 19px ${FONT}`;
      c.fillText('热气球风层竞赛', 18, 22);
      c.fillStyle = PAL.inkSoft;
      c.font = `700 11px ${MONO}`;
      c.fillText(`MONTGOLFIER WIND RACE · 赛段 ${state.leg} · 目标 ${getTargetScore()} 分`, 18, 43);

      // Route progress gauge across top center
      const barW = Math.min(390, W - 410);
      const barX = Math.max(210, (W - barW) * 0.5 - 35);
      const barY = 26;
      c.fillStyle = '#3b2c1e';
      c.strokeStyle = PAL.brass;
      c.lineWidth = 2;
      c.beginPath(); c.roundRect(barX, barY - 12, barW, 24, 12); c.fill(); c.stroke();

      const p1Frac = clamp(state.balloons[0].x / FINISH_DIST, 0, 1);
      const p2Frac = clamp(state.balloons[1].x / FINISH_DIST, 0, 1);
      c.fillStyle = PAL.p1Main;
      c.beginPath(); c.arc(barX + 12 + p1Frac * (barW - 24), barY - 3, 6, 0, Math.PI * 2); c.fill();
      c.fillStyle = PAL.p2Main;
      c.beginPath(); c.arc(barX + 12 + p2Frac * (barW - 24), barY + 4, 6, 0, Math.PI * 2); c.fill();

      c.fillStyle = PAL.ink;
      c.font = `900 13px ${MONO}`;
      c.textAlign = 'center';
      c.fillText(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · 变风倒计时 ${Math.ceil(state.windTimer)}s`, barX + barW * 0.5, 55);

      // Framed Victorian Tapestry Viewport
      const vw = VIEW_W * layout.scale;
      const vh = WORLD_H * layout.scale;
      c.save();
      c.beginPath();
      c.roundRect(layout.sx, layout.sy, vw, vh, 10);
      c.clip();

      // 3 Atmospheric Wind Layer Bands with flowing ribbons!
      const bandColors = [PAL.skyHigh, PAL.skyMid, PAL.skyLow];
      const layerNames = ['高空急流层', '中层信风带', '低谷气流层'];
      for (let i = 0; i < 3; i++) {
        const y0 = layout.sy + i * LAYER_H * layout.scale;
        const lh = LAYER_H * layout.scale;
        c.fillStyle = bandColors[i];
        c.fillRect(layout.sx, y0, vw, lh + 1);

        // Layer separator rule
        if (i > 0) {
          c.strokeStyle = 'rgba(45, 33, 24, 0.22)';
          c.setLineDash([8, 6]);
          c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(layout.sx, y0); c.lineTo(layout.sx + vw, y0); c.stroke();
          c.setLineDash([]);
        }

        // Animated silk wind ribbons showing exact direction & speed!
        const spd = state.winds[i];
        const windCol = spd > 120 ? PAL.tailwind : (spd < 0 ? PAL.headwind : PAL.breeze);
        c.strokeStyle = windCol;
        c.globalAlpha = 0.34;
        c.lineWidth = spd > 120 ? 3 : 2;
        for (let k = 0; k < 5; k++) {
          const offset = ((state.time * spd * 0.9 + k * 210) % (VIEW_W + 160) + (VIEW_W + 160)) % (VIEW_W + 160) - 80;
          const rx = layout.sx + offset * layout.scale;
          const ry = y0 + (0.2 + (k % 3) * 0.3) * lh;
          const len = (Math.abs(spd) > 120 ? 74 : 44) * layout.scale;
          c.beginPath();
          c.moveTo(rx, ry);
          c.quadraticCurveTo(rx + len * 0.5, ry + Math.sin(state.time * 4 + k) * 6, rx + len, ry);
          c.stroke();
        }
        c.globalAlpha = 1;

        // Left altitude wind badge
        const dirSym = spd > 120 ? '▶▶▶ 强顺风' : (spd < 0 ? '◀◀ 逆风' : '▶ 微顺风');
        const nextWarn = state.windTimer < 2.2 ? ` → ${state.nextWinds[i] > 120 ? '顺风!' : (state.nextWinds[i] < 0 ? '逆风!' : '微风')}` : '';
        c.fillStyle = 'rgba(255, 250, 240, 0.85)';
        c.strokeStyle = windCol;
        c.lineWidth = 1.6;
        c.beginPath(); c.roundRect(layout.sx + 10, y0 + 10, nextWarn ? 174 : 118, 24, 6); c.fill(); c.stroke();
        c.fillStyle = windCol;
        c.font = `900 11px ${UI_FONT}`;
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(`${layerNames[i].slice(0, 2)} ${dirSym}${nextWarn}`, layout.sx + 17, y0 + 22);
      }

      // Finish Archway at FINISH_DIST
      const finSX = toSX(FINISH_DIST);
      if (finSX < layout.sx + vw + 80) {
        c.strokeStyle = PAL.brass;
        c.lineWidth = 6 * layout.scale;
        c.setLineDash([12 * layout.scale, 8 * layout.scale]);
        c.beginPath();
        c.moveTo(finSX, layout.sy);
        c.lineTo(finSX, layout.sy + vh);
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = PAL.ink;
        c.fillRect(finSX - 34, layout.sy + 10, 68, 22);
        c.fillStyle = PAL.brassBright;
        c.font = `900 12px ${UI_FONT}`;
        c.textAlign = 'center';
        c.fillText('终点线', finSX, layout.sy + 21);
      }

      // Golden Brass Wind-Rings
      for (const rg of state.rings) {
        const sx = toSX(rg.x);
        if (sx < layout.sx - 60 || sx > layout.sx + vw + 60) continue;
        const sy = toSY(rg.y);
        c.save();
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 4 * layout.scale;
        c.beginPath();
        c.ellipse(sx, sy, rg.r * 0.45 * layout.scale, rg.r * layout.scale, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Thunderhead Storm Clouds
      for (const st of state.storms) {
        const sx = toSX(st.x);
        if (sx < layout.sx - 90 || sx > layout.sx + vw + 90) continue;
        const sy = toSY(st.y);
        const s = layout.scale;
        c.save();
        c.fillStyle = PAL.storm;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(sx - 20 * s, sy + 4 * s, 20 * s, 0, Math.PI * 2);
        c.arc(sx, sy - 6 * s, 26 * s, 0, Math.PI * 2);
        c.arc(sx + 22 * s, sy + 3 * s, 21 * s, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.lightning;
        c.font = `900 ${Math.round(16 * s)}px ${UI_FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('⚡', sx, sy + 2 * s);
        c.restore();
      }

      // Falling Sandbags
      for (const sb of state.sandbags) {
        const bx = ctx.smoothNet ? ctx.smoothNet(`sb${sb.id}x`, sb.x, 16, 200) : sb.x;
        const by = ctx.smoothNet ? ctx.smoothNet(`sb${sb.id}y`, sb.y, 16, 200) : sb.y;
        const sx = toSX(bx);
        const sy = toSY(by);
        c.fillStyle = '#92400e';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(sx, sy, 8 * layout.scale, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }

      // Draw Both Hot-Air Balloons
      drawBalloonSprite(state.balloons[0]);
      drawBalloonSprite(state.balloons[1]);

      // Particles & Callouts
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(toSX(p.x), toSY(p.y), p.r * layout.scale, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const co of callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.maxLife, 0, 1);
        c.fillStyle = co.color;
        c.font = `900 15px ${UI_FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(co.text, toSX(co.x), toSY(co.y));
        c.restore();
      }
      c.restore();

      // Ornate Victorian Brass Frame around Tapestry
      c.strokeStyle = PAL.brass;
      c.lineWidth = 4;
      c.beginPath(); c.roundRect(layout.sx, layout.sy, vw, vh, 10); c.stroke();

      // Banner
      if (state.bannerTimer > 0 && state.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(state.bannerTimer * 1.4, 0, 1);
        c.fillStyle = 'rgba(45, 33, 24, 0.9)';
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 2;
        c.beginPath(); c.roundRect(W * 0.5 - 200, H * 0.5 - 26, 400, 52, 10); c.fill(); c.stroke();
        c.fillStyle = PAL.cream;
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(state.banner, W * 0.5, H * 0.5);
        c.restore();
      }

      // Footer
      c.fillStyle = PAL.ink;
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.fillStyle = PAL.parchment;
      c.font = `700 12px ${UI_FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('P1(红金): W喷火上升 · S放气速降 · A/D微调 · F/空格抛沙袋 ｜ P2(蓝白): I喷火 · K放气 · J/L微调 · O/回车抛沙袋砸下方对手!', W * 0.5, H - layout.footerH * 0.5);

      // Match-over
      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(45, 33, 24, 0.76)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(420, W - 36), ch = 258;
        const cx = (W - cw) * 0.5, cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.p1Main : PAL.p2Main;

        c.fillStyle = PAL.parchment;
        c.strokeStyle = PAL.brass;
        c.lineWidth = 4;
        c.beginPath(); c.roundRect(cx, cy, cw, ch, 14); c.fill(); c.stroke();

        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = PAL.brass;
        c.font = `900 13px ${MONO}`;
        c.fillText('ROYAL AERONAUTICAL CUP · 1889', W * 0.5, cy + 34);

        c.fillStyle = winCol;
        c.font = `900 25px ${FONT}`;
        c.fillText(`P${state.winner} 荣膺天际气球领航员!`, W * 0.5, cy + 76);

        c.fillStyle = PAL.ink;
        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 124);

        c.fillStyle = PAL.inkSoft;
        c.font = `700 12px ${UI_FONT}`;
        c.fillText(`沙袋命中: P1 ${state.balloons[0].hitsLanded} 次 · P2 ${state.balloons[1].hitsLanded} 次`, W * 0.5, cy + 162);

        const bw = 210, bh = 44;
        const bx = W * 0.5 - bw * 0.5, by = cy + ch - 58;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.fillStyle = winCol;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill();
        c.fillStyle = PAL.cream;
        c.font = `900 15px ${UI_FONT}`;
        c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
        c.restore();
      }

      c.restore();
    }

    // ---- Inputs ----
    const PREVENT = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      held.add(e.code);
      if (e.repeat || !state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') resetMatch();
        return;
      }

      if (e.code === 'KeyF' || e.code === 'Space') dropSandbag(state.balloons[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') dropSandbag(state.balloons[1]);
    }, 'keydown');

    ctx.onKey((e) => { held.delete(e.code); }, 'keyup');

    const onPointerDown = (e) => {
      if (!state || state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (W / Math.max(1, rect.width));
      const py = (e.clientY - rect.top) * (H / Math.max(1, rect.height));
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    computeLayout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => { held.clear(); };
    cleanup.destroy = cleanup;
    cleanup.restart = () => { held.clear(); resetMatch(); };
    return cleanup;
  },
};
