// p064 - 双人和纸飞机穿环 (2P Origami Plane Race)
// Visual Style: 蓝天和纸折纸天空 (纸艺与印刷) | Palette: ['#dbeafe', '#e11d48', '#1d4ed8']

export default {
  id: 'p064',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      skyTop: '#93c5fd',
      skyMid: '#dbeafe',
      skyBot: '#f0f9ff',
      sunsetTop: '#60a5fa',
      sunsetMid: '#fde68a',
      sunsetBot: '#fff7ed',
      p1Main: '#e11d48',
      p1Light: '#fda4af',
      p1Dark: '#9f1239',
      p1Paper: '#fff1f2',
      p2Main: '#1d4ed8',
      p2Light: '#93c5fd',
      p2Dark: '#1e3a8a',
      p2Paper: '#eff6ff',
      gold: '#f59e0b',
      goldBright: '#fde047',
      ringCyan: '#0284c7',
      ringLight: '#bae6fd',
      ink: '#1e293b',
      washi: '#fffdf8',
    };

    const MATCH_DURATION = 60;
    let sessionWins = [0, 0];
    let state = null;
    let keys = Object.create(null);
    let washiPattern = null;
    let hoverRematch = false;
    let rematchBtn = { x: 0, y: 0, w: 224, h: 48 };

    function ensureWashiPattern() {
      if (washiPattern) return washiPattern;
      const tile = document.createElement('canvas');
      tile.width = 128;
      tile.height = 128;
      const g = tile.getContext('2d');
      g.clearRect(0, 0, 128, 128);
      // Delicate handmade washi paper fibers
      g.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      g.lineWidth = 0.8;
      for (let i = 0; i < 42; i++) {
        const x = Math.random() * 128;
        const y = Math.random() * 128;
        const len = 8 + Math.random() * 18;
        const ang = Math.random() * Math.PI * 2;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(
          x + Math.cos(ang + 0.3) * len * 0.5,
          y + Math.sin(ang + 0.3) * len * 0.5,
          x + Math.cos(ang) * len,
          y + Math.sin(ang) * len
        );
        g.stroke();
      }
      g.fillStyle = 'rgba(29, 78, 216, 0.035)';
      for (let i = 0; i < 160; i++) {
        g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5);
      }
      washiPattern = c.createPattern(tile, 'repeat');
      return washiPattern;
    }

    function createPlane(id, yRatio) {
      return {
        id,
        name: id === 0 ? 'P1 赤红折纸' : 'P2 靛蓝折纸',
        x: W * 0.26,
        y: H * yRatio,
        angle: 0,
        speed: 255,
        vy: 0,
        boost: 70,
        boostTimer: 0,
        boostCooldown: 0,
        wobbleTimer: 0,
        slipstream: 0,
        score: 0,
        combo: 0,
        maxCombo: 0,
        ringsPassed: 0,
        goldPassed: 0,
        trail: [],
      };
    }

    function seedScenery() {
      const clouds = [];
      for (let i = 0; i < 11; i++) {
        clouds.push({
          x: Math.random() * (W + 260) - 100,
          y: 72 + Math.random() * (H * 0.62),
          scale: 0.55 + Math.random() * 0.95,
          depth: 0.22 + Math.random() * 0.45,
          seed: Math.random() * 10,
        });
      }
      const mountains = [];
      for (let i = 0; i < 9; i++) {
        mountains.push({
          x: i * (W / 5.5),
          w: 150 + Math.random() * 150,
          h: 65 + Math.random() * 95,
          layer: i % 2,
        });
      }
      const petals = [];
      for (let i = 0; i < 24; i++) {
        petals.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: -35 - Math.random() * 55,
          vy: 14 + Math.random() * 24,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 3,
          size: 3 + Math.random() * 4,
          color: i % 3 === 0 ? '#fecdd3' : (i % 3 === 1 ? '#ffffff' : '#bfdbfe'),
        });
      }
      return { clouds, mountains, petals };
    }

    function initGame() {
      const scenery = seedScenery();
      state = {
        phase: 'playing', // playing | gameover
        timeLeft: MATCH_DURATION,
        elapsed: 0,
        worldX: 0,
        worldSpeed: 245,
        planes: [createPlane(0, 0.39), createPlane(1, 0.61)],
        rings: [],
        stars: [],
        thermals: [],
        storms: [],
        particles: [],
        shockwaves: [],
        popups: [],
        nextRingX: W * 0.82,
        nextThermalX: W * 1.15,
        nextStormX: W * 1.35,
        ringCount: 0,
        shake: 0,
        finalSprintTriggered: false,
        winner: -1,
        clouds: scenery.clouds,
        mountains: scenery.mountains,
        petals: scenery.petals,
      };

      // Pre-populate initial sky course so action starts immediately
      spawnRingCourse(W * 0.72);
      spawnRingCourse(W * 1.06);
      spawnRingCourse(W * 1.40);
      state.nextRingX = W * 1.74;

      ctx.reportState('playing');
      updateHud();
      ctx.audio.sfx('click', 'paper');
    }

    function updateHud() {
      const [p1, p2] = state.planes;
      ctx.setHudInfo(
        `P1 ${p1.score}分 vs P2 ${p2.score}分 ｜ 剩 ${Math.ceil(state.timeLeft)}s ｜ 战绩 ${sessionWins[0]}:${sessionWins[1]}`
      );
    }

    function spawnParticles(x, y, colors, count = 16, speed = 210) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.3 + Math.random() * 0.85);
        state.particles.push({
          x, y,
          vx: Math.cos(ang) * spd - state.worldSpeed * 0.25,
          vy: Math.sin(ang) * spd,
          life: 0.42 + Math.random() * 0.48,
          maxLife: 0.9,
          size: 4 + Math.random() * 5,
          color: colors[i % colors.length],
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 11,
        });
      }
    }

    function spawnPopup(x, y, text, color, scale = 1) {
      state.popups.push({
        x, y, vy: -52, text, color, scale,
        life: 0.95, maxLife: 0.95,
      });
    }

    function spawnRingCourse(screenX) {
      state.ringCount++;
      const topSafe = 92;
      const botSafe = H - 88;
      const span = Math.max(120, botSafe - topSafe);
      const isSprint = state.timeLeft <= 15;
      const isGold = state.ringCount % 3 === 0 || (isSprint && state.ringCount % 2 === 0);

      // Alternate high & low daring paths so dive-and-climb feels rewarding!
      let y;
      if (isGold) {
        const high = (state.ringCount % 6 === 0);
        y = high ? topSafe + span * (0.14 + Math.random() * 0.18) : topSafe + span * (0.68 + Math.random() * 0.18);
      } else {
        y = topSafe + span * (0.18 + Math.random() * 0.64);
      }

      const ry = isGold ? 46 : 52;
      const rx = isGold ? 18 : 20;

      state.rings.push({
        x: screenX,
        y,
        baseY: y,
        rx,
        ry,
        isGold,
        bobPhase: Math.random() * Math.PI * 2,
        bobAmp: isGold ? 14 : 7,
        passedBy: [false, false],
        firstOwner: -1,
        flash: 0,
      });

      // Spawn a graceful arc of folded paper lucky stars leading into the ring
      const prevRing = state.rings.length >= 2 ? state.rings[state.rings.length - 2] : null;
      const startX = prevRing ? prevRing.x + 56 : screenX - 180;
      const startY = prevRing ? prevRing.y : H * 0.5;
      const count = 4;
      for (let i = 1; i <= count; i++) {
        const frac = i / (count + 1);
        const sx = lerp(startX, screenX - 38, frac);
        const sy = clamp(
          lerp(startY, y, frac) + Math.sin(frac * Math.PI) * (isGold ? -26 : 18),
          topSafe,
          botSafe
        );
        state.stars.push({
          x: sx,
          y: sy,
          rot: Math.random() * Math.PI * 2,
          taken: false,
        });
      }
    }

    function spawnThermal(screenX) {
      state.thermals.push({
        x: screenX,
        w: 62 + Math.random() * 24,
        phase: Math.random() * Math.PI * 2,
      });
    }

    function spawnStorm(screenX) {
      const topSafe = 110;
      const botSafe = H - 110;
      // Avoid overlapping directly on top of a ring
      let y = topSafe + Math.random() * Math.max(80, botSafe - topSafe);
      for (const r of state.rings) {
        if (Math.abs(r.x - screenX) < 110 && Math.abs(r.y - y) < 90) {
          y = r.y > H * 0.5 ? topSafe + 36 : botSafe - 36;
        }
      }
      state.storms.push({
        x: screenX,
        y,
        rad: 32 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        hitCooldown: [0, 0],
      });
    }

    function triggerBoost(pIdx) {
      if (!state || state.phase !== 'playing') return;
      const p = state.planes[pIdx];
      if (p.boost < 26 || p.boostCooldown > 0) return;

      p.boost = Math.max(0, p.boost - 34);
      p.boostTimer = 0.58;
      p.boostCooldown = 0.35;
      p.wobbleTimer = 0;
      p.speed = Math.min(460, p.speed + 145);

      const col = pIdx === 0 ? PAL.p1Main : PAL.p2Main;
      state.shockwaves.push({
        x: p.x - Math.cos(p.angle) * 14,
        y: p.y - Math.sin(p.angle) * 14,
        angle: p.angle,
        r: 10,
        maxR: 48,
        life: 0.38,
        maxLife: 0.38,
        color: col,
      });
      spawnParticles(p.x - 12, p.y, [col, '#ffffff', PAL.goldBright], 14, 190);
      spawnPopup(p.x, p.y - 24, '💨 气流加速!', col, 0.95);
      state.shake = Math.max(state.shake, 4.5);

      ctx.audio.playNoise(0.11, 0.24, 900, 4800);
      ctx.audio.playTone(pIdx === 0 ? 480 : 560, 0.14, 'triangle', 0.24, pIdx === 0 ? 840 : 940);
    }

    // Keyboard input via ctx.onKey (IJKL + O transparently mapped to Arrows + Enter for P2!)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys[e.code] = true;

      if (e.repeat) return;

      if (state.phase === 'gameover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') {
          initGame();
        }
        return;
      }

      if (e.code === 'KeyF') triggerBoost(0);
      if (e.code === 'Enter') triggerBoost(1);
    }, 'keydown');

    ctx.onKey((e) => {
      keys[e.code] = false;
    }, 'keyup');

    // Pointer for clicking Rematch button on gameover
    function getCanvasPoint(e) {
      const rect = view.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    }

    const onPointerDown = (e) => {
      if (state.phase !== 'gameover') return;
      const pt = getCanvasPoint(e);
      if (
        pt.x >= rematchBtn.x - 8 && pt.x <= rematchBtn.x + rematchBtn.w + 8 &&
        pt.y >= rematchBtn.y - 8 && pt.y <= rematchBtn.y + rematchBtn.h + 8
      ) {
        initGame();
      }
    };

    const onPointerMove = (e) => {
      if (state.phase !== 'gameover') {
        hoverRematch = false;
        view.canvas.style.cursor = 'default';
        return;
      }
      const pt = getCanvasPoint(e);
      hoverRematch =
        pt.x >= rematchBtn.x - 8 && pt.x <= rematchBtn.x + rematchBtn.w + 8 &&
        pt.y >= rematchBtn.y - 8 && pt.y <= rematchBtn.y + rematchBtn.h + 8;
      view.canvas.style.cursor = hoverRematch ? 'pointer' : 'default';
    };

    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    // Drawing Helpers
    function roundRectPath(x, y, w, h, r) {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rad, y);
      c.arcTo(x + w, y, x + w, y + h, rad);
      c.arcTo(x + w, y + h, x, y + h, rad);
      c.arcTo(x, y + h, x, y, rad);
      c.arcTo(x, y, x + w, y, rad);
      c.closePath();
    }

    function drawSkyAndScenery(t) {
      const sprintBlend = clamp((15 - state.timeLeft) / 5, 0, 1);

      // Layered sunlit sky gradient (shifts softly toward golden hour in final 15s)
      const sky = c.createLinearGradient(0, 0, 0, H);
      if (sprintBlend < 0.01) {
        sky.addColorStop(0, PAL.skyTop);
        sky.addColorStop(0.55, PAL.skyMid);
        sky.addColorStop(1, PAL.skyBot);
      } else {
        sky.addColorStop(0, '#60a5fa');
        sky.addColorStop(0.55, '#e0f2fe');
        sky.addColorStop(1, '#fef3c7');
      }
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);

      // Warm origami sun medallion with folded geometric rays
      const sunX = W * 0.84;
      const sunY = H * 0.22;
      c.save();
      c.translate(sunX, sunY);
      c.rotate(t * 0.08);
      c.fillStyle = 'rgba(255, 251, 235, 0.35)';
      for (let i = 0; i < 12; i++) {
        c.rotate(Math.PI / 6);
        c.beginPath();
        c.moveTo(-7, 46);
        c.lineTo(0, 74);
        c.lineTo(7, 46);
        c.closePath();
        c.fill();
      }
      c.fillStyle = 'rgba(255, 253, 245, 0.92)';
      c.beginPath();
      c.arc(0, 0, 38, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Parallax faceted origami clouds
      for (const cl of state.clouds) {
        drawOrigamiCloud(cl.x, cl.y, cl.scale);
      }

      // Distant folded paper mountains along bottom
      for (let layer = 0; layer < 2; layer++) {
        for (const m of state.mountains) {
          if (m.layer !== layer) continue;
          const baseY = H;
          const peakX = m.x + m.w * 0.48;
          const peakY = baseY - m.h * (layer === 0 ? 1.05 : 0.72);
          // Left sunlit facet
          c.beginPath();
          c.moveTo(m.x, baseY);
          c.lineTo(peakX, peakY);
          c.lineTo(m.x + m.w * 0.56, baseY);
          c.closePath();
          c.fillStyle = layer === 0 ? 'rgba(147, 197, 253, 0.42)' : 'rgba(96, 165, 250, 0.34)';
          c.fill();
          // Right shaded facet
          c.beginPath();
          c.moveTo(peakX, peakY);
          c.lineTo(m.x + m.w, baseY);
          c.lineTo(m.x + m.w * 0.56, baseY);
          c.closePath();
          c.fillStyle = layer === 0 ? 'rgba(59, 130, 246, 0.25)' : 'rgba(29, 78, 216, 0.22)';
          c.fill();
          // Fold highlight crease
          c.strokeStyle = 'rgba(255,255,255,0.45)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(peakX, peakY);
          c.lineTo(m.x + m.w * 0.56, baseY);
          c.stroke();
        }
      }

      // Delicate washi paper fiber texture overlay
      const pat = ensureWashiPattern();
      if (pat) {
        c.save();
        c.fillStyle = pat;
        c.fillRect(0, 0, W, H);
        c.restore();
      }

      // Drifting sakura / paper motes
      for (const pt of state.petals) {
        c.save();
        c.translate(pt.x, pt.y);
        c.rotate(pt.rot);
        c.fillStyle = pt.color;
        c.globalAlpha = 0.72;
        c.beginPath();
        c.moveTo(0, -pt.size);
        c.lineTo(pt.size * 0.65, 0);
        c.lineTo(0, pt.size);
        c.lineTo(-pt.size * 0.65, 0);
        c.closePath();
        c.fill();
        c.restore();
      }
    }

    function drawOrigamiCloud(x, y, s) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      // Soft blue paper drop shadow
      c.fillStyle = 'rgba(147, 197, 253, 0.35)';
      c.beginPath();
      c.moveTo(-48, 18);
      c.lineTo(-22, -16);
      c.lineTo(14, -22);
      c.lineTo(54, 18);
      c.closePath();
      c.fill();

      // Main left bright paper facet
      c.fillStyle = 'rgba(255, 255, 255, 0.92)';
      c.beginPath();
      c.moveTo(-52, 12);
      c.lineTo(-24, -18);
      c.lineTo(8, -4);
      c.lineTo(-8, 12);
      c.closePath();
      c.fill();

      // Center peak facet
      c.fillStyle = 'rgba(248, 250, 252, 0.96)';
      c.beginPath();
      c.moveTo(-24, -18);
      c.lineTo(12, -26);
      c.lineTo(26, 12);
      c.lineTo(-8, 12);
      c.closePath();
      c.fill();

      // Right shaded fold facet
      c.fillStyle = 'rgba(219, 234, 254, 0.92)';
      c.beginPath();
      c.moveTo(12, -26);
      c.lineTo(52, 12);
      c.lineTo(26, 12);
      c.closePath();
      c.fill();

      // Crisp fold line
      c.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-24, -18);
      c.lineTo(-8, 12);
      c.moveTo(12, -26);
      c.lineTo(26, 12);
      c.stroke();
      c.restore();
    }

    function drawThermals(t) {
      for (const th of state.thermals) {
        c.save();
        const grad = c.createLinearGradient(th.x - th.w * 0.5, H, th.x + th.w * 0.5, 0);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
        grad.addColorStop(0.5, 'rgba(186, 230, 253, 0.26)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
        c.fillStyle = grad;
        c.fillRect(th.x - th.w * 0.5, 62, th.w, H - 90);

        // Rising swirling wind ribbons
        c.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        c.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          const offset = ((t * 140 + k * 140 + th.phase * 50) % (H - 90));
          const yy = H - 30 - offset;
          const xx = th.x + Math.sin(t * 5 + k * 2.1) * (th.w * 0.26);
          c.beginPath();
          c.moveTo(xx - 8, yy + 26);
          c.quadraticCurveTo(xx + 10, yy + 12, xx - 4, yy - 12);
          c.stroke();
        }
        c.restore();
      }
    }

    function drawRingHalf(ring, isFront, t) {
      c.save();
      c.translate(ring.x, ring.y);

      const startAng = isFront ? -Math.PI * 0.5 : Math.PI * 0.5;
      const endAng = isFront ? Math.PI * 0.5 : Math.PI * 1.5;

      const bothDone = ring.passedBy[0] && ring.passedBy[1];
      const baseAlpha = bothDone ? 0.38 : 0.96;
      c.globalAlpha = baseAlpha;

      // Outer ribbon stroke
      c.lineWidth = ring.isGold ? 9 : 7.5;
      c.lineCap = 'round';
      c.strokeStyle = ring.isGold
        ? (isFront ? PAL.gold : '#b45309')
        : (isFront ? PAL.ringCyan : '#0369a1');
      c.beginPath();
      c.ellipse(0, 0, ring.rx, ring.ry, 0, startAng, endAng);
      c.stroke();

      // Inner bright paper edge highlight
      c.lineWidth = ring.isGold ? 4 : 3.2;
      c.strokeStyle = ring.isGold
        ? (isFront ? PAL.goldBright : '#fcd34d')
        : (isFront ? '#ffffff' : PAL.ringLight);
      c.beginPath();
      c.ellipse(0, 0, ring.rx, ring.ry, 0, startAng, endAng);
      c.stroke();

      // Gold Star Crest atop Golden Star Gates (front pass)
      if (isFront && ring.isGold) {
        drawPaperStar(0, -ring.ry - 4, 11 + Math.sin(t * 6) * 1.5, t * 2.2, PAL.goldBright, PAL.gold);
        drawPaperStar(0, ring.ry + 4, 8, -t * 2.2, PAL.goldBright, PAL.gold);
      }

      // Flash ring when recently crossed
      if (isFront && ring.flash > 0) {
        c.strokeStyle = ring.firstOwner === 0 ? PAL.p1Light : PAL.p2Light;
        c.lineWidth = 4 * ring.flash;
        c.globalAlpha = ring.flash;
        c.beginPath();
        c.ellipse(0, 0, ring.rx + (1 - ring.flash) * 26, ring.ry + (1 - ring.flash) * 26, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }

    function drawPaperStar(x, y, r, rot, fill, stroke) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : r * 0.44;
        const a = (i * Math.PI) / 4;
        if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = 1.4;
        c.stroke();
      }
      c.restore();
    }

    function drawStormCloud(st, t) {
      c.save();
      c.translate(st.x, st.y + Math.sin(t * 3 + st.phase) * 5);
      const r = st.rad;

      // Dark origami storm facets
      c.fillStyle = '#334155';
      c.beginPath();
      c.moveTo(-r * 1.15, r * 0.35);
      c.lineTo(-r * 0.65, -r * 0.72);
      c.lineTo(r * 0.15, -r * 0.92);
      c.lineTo(r * 1.15, r * 0.25);
      c.lineTo(r * 0.55, r * 0.65);
      c.lineTo(-r * 0.7, r * 0.68);
      c.closePath();
      c.fill();

      // Lighter geometric upper crease facet
      c.fillStyle = '#475569';
      c.beginPath();
      c.moveTo(-r * 0.65, -r * 0.72);
      c.lineTo(r * 0.15, -r * 0.92);
      c.lineTo(r * 0.25, r * 0.22);
      c.lineTo(-r * 0.7, r * 0.2);
      c.closePath();
      c.fill();

      c.strokeStyle = '#94a3b8';
      c.lineWidth = 1.2;
      c.stroke();

      // Little crisp origami lightning bolt
      c.fillStyle = PAL.goldBright;
      c.beginPath();
      c.moveTo(2, -6);
      c.lineTo(-7, 6);
      c.lineTo(0, 6);
      c.lineTo(-4, 18);
      c.lineTo(9, 2);
      c.lineTo(2, 2);
      c.closePath();
      c.fill();
      c.restore();
    }

    function drawPlaneAndTrail(p, t) {
      const isP1 = p.id === 0;
      const mainCol = isP1 ? PAL.p1Main : PAL.p2Main;
      const lightCol = isP1 ? PAL.p1Light : PAL.p2Light;
      const darkCol = isP1 ? PAL.p1Dark : PAL.p2Dark;
      const paperCol = isP1 ? PAL.p1Paper : PAL.p2Paper;

      // Silky tapering ribbon contrail
      if (p.trail.length > 2) {
        c.save();
        for (let i = 1; i < p.trail.length; i++) {
          const prev = p.trail[i - 1];
          const curr = p.trail[i];
          const frac = i / p.trail.length;
          c.strokeStyle = p.boostTimer > 0 ? PAL.goldBright : mainCol;
          c.globalAlpha = frac * (p.boostTimer > 0 ? 0.65 : 0.36);
          c.lineWidth = frac * (p.boostTimer > 0 ? 9 : 5.5);
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(prev.x, prev.y);
          c.lineTo(curr.x, curr.y);
          c.stroke();
        }
        c.restore();
      }

      // Slipstream draft wind lines
      if (p.slipstream > 0.1) {
        c.save();
        c.strokeStyle = 'rgba(255,255,255,0.75)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(p.x + 24, p.y - 11);
        c.lineTo(p.x + 48, p.y - 11);
        c.moveTo(p.x + 26, p.y + 11);
        c.lineTo(p.x + 46, p.y + 11);
        c.stroke();
        c.restore();
      }

      // Folded Origami Plane
      c.save();
      c.translate(p.x, p.y);
      const wobbleRot = p.wobbleTimer > 0 ? Math.sin(t * 40) * 0.28 : 0;
      c.rotate(p.angle + wobbleRot);

      // Boost halo glow
      if (p.boostTimer > 0) {
        c.save();
        c.globalAlpha = 0.4;
        c.fillStyle = PAL.goldBright;
        c.beginPath();
        c.ellipse(-18, 0, 22, 8, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Subtle paper drop shadow
      c.fillStyle = 'rgba(15, 23, 42, 0.16)';
      c.beginPath();
      c.moveTo(26, 6);
      c.lineTo(-22, -10);
      c.lineTo(-14, 15);
      c.closePath();
      c.fill();

      // Upper main wing (bright washi + colored trim)
      c.beginPath();
      c.moveTo(27, 0);
      c.lineTo(-22, -15);
      c.lineTo(-14, -2);
      c.closePath();
      c.fillStyle = paperCol;
      c.fill();
      c.strokeStyle = mainCol;
      c.lineWidth = 1.5;
      c.stroke();

      // Colored wing leading edge stripe
      c.beginPath();
      c.moveTo(27, 0);
      c.lineTo(-22, -15);
      c.lineTo(-18, -9);
      c.closePath();
      c.fillStyle = mainCol;
      c.fill();

      // Center inner fold valley (rich primary color)
      c.beginPath();
      c.moveTo(27, 0);
      c.lineTo(-14, -2);
      c.lineTo(-19, 6);
      c.closePath();
      c.fillStyle = darkCol;
      c.fill();

      // Lower keel & far wing
      c.beginPath();
      c.moveTo(27, 0);
      c.lineTo(-19, 6);
      c.lineTo(-11, 13);
      c.closePath();
      c.fillStyle = mainCol;
      c.fill();

      // Crisp specular crease along spine
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(25, 0);
      c.lineTo(-14, -2);
      c.stroke();

      c.restore();

      // Floating compact P1/P2 origami tag above plane
      c.save();
      c.fillStyle = mainCol;
      roundRectPath(p.x - 16, p.y - 31, 32, 16, 8);
      c.fill();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = '#ffffff';
      c.font = '800 10px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(isP1 ? 'P1' : 'P2', p.x, p.y - 23);
      c.restore();
    }

    function drawHUD() {
      const [p1, p2] = state.planes;
      const barH = 56;
      const pad = 12;

      c.save();
      // Left P1 Washi Card
      const cardW = clamp(W * 0.31, 150, 240);
      roundRectPath(pad, pad, cardW, barH, 14);
      c.fillStyle = 'rgba(255, 253, 248, 0.9)';
      c.fill();
      c.strokeStyle = PAL.p1Main;
      c.lineWidth = 2;
      c.stroke();

      c.fillStyle = PAL.p1Main;
      c.font = '900 16px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`P1 赤红`, pad + 12, pad + 19);
      c.textAlign = 'right';
      c.font = '900 20px system-ui, sans-serif';
      c.fillText(`${p1.score}`, pad + cardW - 12, pad + 19);

      // P1 Boost gauge
      const gX = pad + 12;
      const gY = pad + 37;
      const gW = cardW - 24;
      roundRectPath(gX, gY, gW, 10, 5);
      c.fillStyle = 'rgba(225, 29, 72, 0.16)';
      c.fill();
      roundRectPath(gX, gY, Math.max(4, gW * (p1.boost / 100)), 10, 5);
      c.fillStyle = p1.boost >= 26 ? PAL.p1Main : '#fda4af';
      c.fill();
      if (p1.combo >= 2) {
        c.fillStyle = PAL.gold;
        c.font = '800 11px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(`🔥x${p1.combo}`, pad + cardW * 0.5, pad + 19);
      }

      // Right P2 Washi Card
      const rX = W - pad - cardW;
      roundRectPath(rX, pad, cardW, barH, 14);
      c.fillStyle = 'rgba(255, 253, 248, 0.9)';
      c.fill();
      c.strokeStyle = PAL.p2Main;
      c.lineWidth = 2;
      c.stroke();

      c.fillStyle = PAL.p2Main;
      c.font = '900 16px system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillText(`P2 靛蓝`, rX + cardW - 12, pad + 19);
      c.textAlign = 'left';
      c.font = '900 20px system-ui, sans-serif';
      c.fillText(`${p2.score}`, rX + 12, pad + 19);

      // P2 Boost gauge
      const g2X = rX + 12;
      roundRectPath(g2X, gY, gW, 10, 5);
      c.fillStyle = 'rgba(29, 78, 216, 0.16)';
      c.fill();
      roundRectPath(g2X, gY, Math.max(4, gW * (p2.boost / 100)), 10, 5);
      c.fillStyle = p2.boost >= 26 ? PAL.p2Main : '#93c5fd';
      c.fill();
      if (p2.combo >= 2) {
        c.fillStyle = PAL.gold;
        c.font = '800 11px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(`🔥x${p2.combo}`, rX + cardW * 0.5, pad + 19);
      }

      // Center Sky Clock Medallion
      const isUrgent = state.timeLeft <= 10;
      const isSprint = state.timeLeft <= 15;
      const cw = 124;
      roundRectPath(W * 0.5 - cw * 0.5, pad, cw, barH, 16);
      c.fillStyle = isUrgent ? '#fee2e2' : 'rgba(255, 253, 248, 0.94)';
      c.fill();
      c.strokeStyle = isUrgent ? PAL.p1Main : (isSprint ? PAL.gold : '#60a5fa');
      c.lineWidth = 2.2;
      c.stroke();

      c.fillStyle = isUrgent ? PAL.p1Main : PAL.ink;
      c.font = '900 22px ui-monospace, monospace';
      c.textAlign = 'center';
      c.fillText(`${Math.max(0, state.timeLeft).toFixed(1)}s`, W * 0.5, pad + 22);
      c.fillStyle = isSprint ? '#b45309' : '#475569';
      c.font = '800 10px system-ui, sans-serif';
      c.fillText(isSprint ? '⭐ 最终金星冲刺!' : '俯冲蓄速 · 拉升穿环', W * 0.5, pad + 43);

      // Subtle bottom control legend
      const pillW = Math.min(W - 24, 520);
      roundRectPath(W * 0.5 - pillW * 0.5, H - 30, pillW, 22, 11);
      c.fillStyle = 'rgba(255, 253, 248, 0.78)';
      c.fill();
      c.fillStyle = '#334155';
      c.font = '700 11px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: W/S俯仰 + F气流加速  ｜  P2: I/K俯仰 + O/回车气流加速', W * 0.5, H - 19);
      c.restore();
    }

    function drawGameOverOverlay() {
      const [p1, p2] = state.planes;
      const title = state.winner === 0
        ? '👑 P1 赤红折纸王 称霸蓝天!'
        : state.winner === 1
          ? '👑 P2 靛蓝折纸王 称霸蓝天!'
          : '🤝 双翼齐飞 · 蓝天平局!';
      const accent = state.winner === 0 ? PAL.p1Main : (state.winner === 1 ? PAL.p2Main : PAL.gold);

      c.save();
      c.fillStyle = 'rgba(15, 23, 42, 0.58)';
      c.fillRect(0, 0, W, H);

      const pw = clamp(W * 0.64, 320, 500);
      const ph = clamp(H * 0.58, 260, 340);
      const px = W * 0.5 - pw * 0.5;
      const py = H * 0.5 - ph * 0.5;

      roundRectPath(px, py, pw, ph, 22);
      c.fillStyle = PAL.washi;
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = 3;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = accent;
      c.font = '900 26px system-ui, sans-serif';
      c.fillText(title, W * 0.5, py + 48);

      // Score comparison cards
      const colW = (pw - 56) * 0.5;
      for (let i = 0; i < 2; i++) {
        const pl = state.planes[i];
        const bx = px + 20 + i * (colW + 16);
        const by = py + 84;
        roundRectPath(bx, by, colW, 118, 14);
        c.fillStyle = i === 0 ? '#fff1f2' : '#eff6ff';
        c.fill();
        c.strokeStyle = i === 0 ? '#fda4af' : '#93c5fd';
        c.lineWidth = 1.6;
        c.stroke();

        c.fillStyle = i === 0 ? PAL.p1Main : PAL.p2Main;
        c.font = '800 15px system-ui, sans-serif';
        c.fillText(pl.name, bx + colW * 0.5, by + 24);
        c.font = '900 32px system-ui, sans-serif';
        c.fillText(`${pl.score} 分`, bx + colW * 0.5, by + 60);
        c.fillStyle = '#475569';
        c.font = '600 12px system-ui, sans-serif';
        c.fillText(`穿环 ${pl.ringsPassed} · 金星门 ${pl.goldPassed} · ${pl.maxCombo}连`, bx + colW * 0.5, by + 96);
      }

      c.fillStyle = '#64748b';
      c.font = '700 13px system-ui, sans-serif';
      c.fillText(`本场累计战绩  P1 ${sessionWins[0]}  :  ${sessionWins[1]} P2`, W * 0.5, py + 224);

      // Rematch Button
      rematchBtn.x = W * 0.5 - 112;
      rematchBtn.y = py + ph - 66;
      roundRectPath(rematchBtn.x, rematchBtn.y, rematchBtn.w, rematchBtn.h, 24);
      c.fillStyle = hoverRematch ? '#0f172a' : accent;
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = '900 16px system-ui, sans-serif';
      c.fillText('✈️ 再飞一局 (空格/回车/点此)', rematchBtn.x + rematchBtn.w * 0.5, rematchBtn.y + rematchBtn.h * 0.5);

      c.restore();
    }

    initGame();

    ctx.raf((dt, t) => {
      if (state.phase === 'playing') {
        state.elapsed += dt;
        state.timeLeft = Math.max(0, state.timeLeft - dt);

        if (!state.finalSprintTriggered && state.timeLeft <= 15) {
          state.finalSprintTriggered = true;
          spawnPopup(W * 0.5, H * 0.28, '⭐ 最终15秒 · 金星双倍风暴!', PAL.gold, 1.3);
          ctx.audio.sfx('bell');
        }

        const isSprint = state.timeLeft <= 15;
        const baseCruise = isSprint ? 275 : 245;

        // Update both origami planes with silky dive-to-accelerate physics
        for (let i = 0; i < 2; i++) {
          const p = state.planes[i];
          const up = i === 0 ? !!keys.KeyW : !!keys.ArrowUp;
          const down = i === 0 ? !!keys.KeyS : !!keys.ArrowDown;

          const pitchRate = 2.75;
          if (up && !down) {
            p.angle = clamp(p.angle - pitchRate * dt, -0.82, 0.82);
          } else if (down && !up) {
            p.angle = clamp(p.angle + pitchRate * dt, -0.82, 0.82);
          } else {
            // Natural gentle glider trim back toward slight glide
            p.angle = lerp(p.angle, 0.04, clamp(dt * 2.6, 0, 1));
          }

          // Aerodynamic energy exchange: diving builds speed, climbing spends it
          const diveAccel = Math.sin(p.angle) * 265;
          p.speed += diveAccel * dt;

          // Natural cruise drag & boost thrust
          if (p.boostTimer > 0) {
            p.boostTimer = Math.max(0, p.boostTimer - dt);
            p.speed = lerp(p.speed, 430, clamp(dt * 4, 0, 1));
          } else {
            p.speed = lerp(p.speed, baseCruise, clamp(dt * 0.85, 0, 1));
          }
          p.boostCooldown = Math.max(0, p.boostCooldown - dt);
          p.wobbleTimer = Math.max(0, p.wobbleTimer - dt);

          // Slipstream draft behind leader
          const rival = state.planes[1 - i];
          const inDraft = rival.x - p.x > 26 && rival.x - p.x < 210 && Math.abs(rival.y - p.y) < 48;
          p.slipstream = lerp(p.slipstream, inDraft ? 1 : 0, clamp(dt * 6, 0, 1));
          if (inDraft) {
            p.speed += 65 * dt;
            p.boost = Math.min(100, p.boost + 14 * dt);
          }

          // Thermal updraft check
          for (const th of state.thermals) {
            if (Math.abs(p.x - th.x) < th.w * 0.55) {
              p.y -= 92 * dt;
              p.boost = Math.min(100, p.boost + 42 * dt);
              p.speed = Math.min(440, p.speed + 40 * dt);
            }
          }

          p.speed = clamp(p.speed, 165, 470);
          p.boost = Math.min(100, p.boost + 9.5 * dt);

          // Vertical flight motion
          const vy = Math.sin(p.angle) * p.speed * 1.15;
          p.y += vy * dt;

          // Smooth sky ceiling & horizon bounce
          const topBound = 76;
          const botBound = H - 46;
          if (p.y < topBound) {
            p.y = topBound;
            if (p.angle < 0) p.angle *= 0.45;
          } else if (p.y > botBound) {
            p.y = botBound;
            if (p.angle > 0) p.angle *= 0.45;
          }
        }

        // Shared scrolling world speed based on average horizontal velocity
        const vx0 = Math.cos(state.planes[0].angle) * state.planes[0].speed;
        const vx1 = Math.cos(state.planes[1].angle) * state.planes[1].speed;
        state.worldSpeed = clamp((vx0 + vx1) * 0.5, 190, 390);
        state.worldX += state.worldSpeed * dt;

        // Horizontal screen-space overtake positioning (faster plane pulls ahead visibly!)
        for (let i = 0; i < 2; i++) {
          const p = state.planes[i];
          const vx = Math.cos(p.angle) * p.speed;
          p.x += (vx - state.worldSpeed) * dt * 0.72;
          // Gentle centering elastic so lead feels vivid while both planes stay on screen
          const targetCenter = W * 0.31 + (p.speed - baseCruise) * 0.45;
          p.x = lerp(p.x, clamp(targetCenter, W * 0.14, W * 0.56), clamp(dt * 1.1, 0, 1));
          p.x = clamp(p.x, W * 0.12, W * 0.60);

          // Update silky ribbon trail in scrolling space
          p.trail.push({ x: p.x - Math.cos(p.angle) * 16, y: p.y - Math.sin(p.angle) * 16 });
          for (const pt of p.trail) pt.x -= state.worldSpeed * dt;
          if (p.trail.length > 26) p.trail.shift();
        }

        // Scroll & spawn sky course
        const dx = state.worldSpeed * dt;
        state.nextRingX -= dx;
        state.nextThermalX -= dx;
        state.nextStormX -= dx;

        if (state.nextRingX <= W + 80) {
          spawnRingCourse(W + 90);
          state.nextRingX = W + 90 + (isSprint ? 215 : 265) + Math.random() * 65;
        }
        if (state.nextThermalX <= W + 80) {
          spawnThermal(W + 100);
          state.nextThermalX = W + 100 + 480 + Math.random() * 240;
        }
        if (state.nextStormX <= W + 80) {
          spawnStorm(W + 100);
          state.nextStormX = W + 100 + (isSprint ? 420 : 520) + Math.random() * 240;
        }

        // Update & check Rings
        for (let i = state.rings.length - 1; i >= 0; i--) {
          const r = state.rings[i];
          r.x -= dx;
          r.y = r.baseY + Math.sin(t * 2.2 + r.bobPhase) * r.bobAmp;
          r.flash = Math.max(0, r.flash - dt * 2.5);

          for (let pIdx = 0; pIdx < 2; pIdx++) {
            if (r.passedBy[pIdx]) continue;
            const p = state.planes[pIdx];
            if (Math.abs(p.x - r.x) < r.rx + 18 && Math.abs(p.y - r.y) < r.ry + 10) {
              r.passedBy[pIdx] = true;
              const isFirst = r.firstOwner === -1;
              if (isFirst) r.firstOwner = pIdx;
              r.flash = 1;

              p.combo++;
              p.maxCombo = Math.max(p.maxCombo, p.combo);
              p.ringsPassed++;
              if (r.isGold) p.goldPassed++;

              const mult = isSprint ? 1.5 : 1;
              const comboBonus = Math.min(20, (p.combo - 1) * 3);
              const basePts = r.isGold ? (isFirst ? 40 : 25) : (isFirst ? 15 : 10);
              const pts = Math.round((basePts + comboBonus) * mult);
              p.score += pts;
              p.boost = Math.min(100, p.boost + (r.isGold ? 55 : 26));
              p.speed = Math.min(460, p.speed + (r.isGold ? 75 : 38));

              const col = r.isGold ? PAL.gold : (pIdx === 0 ? PAL.p1Main : PAL.p2Main);
              spawnParticles(r.x, r.y, r.isGold ? [PAL.goldBright, PAL.gold, '#fff'] : [col, '#fff', PAL.ringLight], r.isGold ? 24 : 15, 230);
              spawnPopup(
                r.x,
                r.y - r.ry * 0.65,
                r.isGold
                  ? `⭐ +${pts} 金星门!`
                  : (isFirst ? `⚡ +${pts} 抢先穿环!` : `+${pts} 穿环`),
                col,
                r.isGold ? 1.2 : 1.0
              );
              state.shake = Math.max(state.shake, r.isGold ? 6 : 3);

              const pitch = r.isGold ? 784 : 523 + Math.min(260, p.combo * 35);
              ctx.audio.playTone(pitch, 0.14, 'triangle', 0.28, pitch * 1.25);
              if (r.isGold) {
                ctx.setTimeout(() => ctx.audio.playTone(1046.5, 0.18, 'sine', 0.24), 70);
              }
            }
          }

          // Reset combo if plane completely missed a ring behind it
          for (let pIdx = 0; pIdx < 2; pIdx++) {
            if (!r.passedBy[pIdx] && r.x < state.planes[pIdx].x - 56) {
              r.passedBy[pIdx] = true; // mark missed so it only resets once
              state.planes[pIdx].combo = 0;
            }
          }

          if (r.x < -90) state.rings.splice(i, 1);
        }

        // Update & check Lucky Paper Stars
        for (let i = state.stars.length - 1; i >= 0; i--) {
          const st = state.stars[i];
          st.x -= dx;
          st.rot += dt * 3;
          if (!st.taken) {
            for (let pIdx = 0; pIdx < 2; pIdx++) {
              const p = state.planes[pIdx];
              if (dist(p.x, p.y, st.x, st.y) < 28) {
                st.taken = true;
                p.score += 3;
                p.boost = Math.min(100, p.boost + 6);
                spawnParticles(st.x, st.y, [PAL.goldBright, '#fff'], 6, 120);
                ctx.audio.playTone(880 + pIdx * 110, 0.06, 'sine', 0.14);
                break;
              }
            }
          }
          if (st.taken || st.x < -40) state.stars.splice(i, 1);
        }

        // Update Thermals
        for (let i = state.thermals.length - 1; i >= 0; i--) {
          state.thermals[i].x -= dx;
          if (state.thermals[i].x < -100) state.thermals.splice(i, 1);
        }

        // Update & check Storm Clouds
        for (let i = state.storms.length - 1; i >= 0; i--) {
          const st = state.storms[i];
          st.x -= dx * 1.06;
          for (let pIdx = 0; pIdx < 2; pIdx++) {
            st.hitCooldown[pIdx] = Math.max(0, st.hitCooldown[pIdx] - dt);
            const p = state.planes[pIdx];
            if (st.hitCooldown[pIdx] <= 0 && dist(p.x, p.y, st.x, st.y) < st.rad + 14) {
              st.hitCooldown[pIdx] = 1.2;
              if (p.boostTimer > 0) {
                // Boost punches right through storm clouds!
                spawnParticles(st.x, st.y, ['#94a3b8', PAL.goldBright], 12, 200);
                spawnPopup(st.x, st.y - 20, '💨 冲破乱流!', PAL.gold, 1.0);
                state.storms.splice(i, 1);
                break;
              } else {
                p.wobbleTimer = 0.65;
                p.speed = Math.max(165, p.speed * 0.68);
                p.combo = 0;
                state.shake = Math.max(state.shake, 5.5);
                spawnParticles(p.x, p.y, ['#64748b', PAL.goldBright], 10, 160);
                spawnPopup(p.x, p.y - 22, '⚡ 乱流颠簸!', '#64748b', 0.95);
                ctx.audio.sfx('hit');
              }
            }
          }
          if (state.storms[i] && state.storms[i].x < -90) state.storms.splice(i, 1);
        }

        // Match End at 0.0s
        if (state.timeLeft <= 0) {
          state.phase = 'gameover';
          const [p1, p2] = state.planes;
          if (p1.score > p2.score) {
            state.winner = 0;
            sessionWins[0]++;
          } else if (p2.score > p1.score) {
            state.winner = 1;
            sessionWins[1]++;
          } else {
            state.winner = -1;
          }
          ctx.audio.sfx('win');
          ctx.reportScore(Math.max(p1.score, p2.score));
          ctx.reportState('won');
          for (let k = 0; k < 5; k++) {
            spawnParticles(
              W * (0.18 + k * 0.16),
              H * 0.35,
              [PAL.p1Main, PAL.p2Main, PAL.goldBright, '#ffffff'],
              22,
              300
            );
          }
        }

        updateHud();
      }

      // Scenery Parallax (runs smoothly even during gameover celebration)
      const bgSpeed = state.phase === 'playing' ? state.worldSpeed : 75;
      for (const cl of state.clouds) {
        cl.x -= bgSpeed * cl.depth * dt;
        if (cl.x < -120) {
          cl.x = W + 110 + Math.random() * 80;
          cl.y = 70 + Math.random() * (H * 0.62);
        }
      }
      for (const m of state.mountains) {
        m.x -= bgSpeed * (m.layer === 0 ? 0.14 : 0.24) * dt;
        if (m.x + m.w < -40) {
          m.x = W + 30 + Math.random() * 60;
        }
      }
      for (const pt of state.petals) {
        pt.x += (pt.vx - bgSpeed * 0.22) * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;
        if (pt.x < -12 || pt.y > H + 12) {
          pt.x = Math.random() < 0.5 ? W + 10 : Math.random() * W;
          pt.y = -10;
        }
      }

      // Effects update
      state.shake = Math.max(0, state.shake - dt * 26);
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 150 * dt;
        pt.rot += pt.vrot * dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.shockwaves.length - 1; i >= 0; i--) {
        const sw = state.shockwaves[i];
        sw.life -= dt;
        sw.x -= bgSpeed * 0.45 * dt;
        sw.r = lerp(sw.maxR, 10, sw.life / sw.maxLife);
        if (sw.life <= 0) state.shockwaves.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pop = state.popups[i];
        pop.life -= dt;
        pop.y += pop.vy * dt;
        pop.vy *= 0.94;
        if (pop.life <= 0) state.popups.splice(i, 1);
      }

      // Render layered world
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawSkyAndScenery(t);
      drawThermals(t);

      // Lucky paper stars
      for (const st of state.stars) {
        drawPaperStar(st.x, st.y, 7.5, st.rot, PAL.goldBright, PAL.gold);
      }

      // 3D Ring Back Half (behind planes)
      for (const r of state.rings) drawRingHalf(r, false, t);

      // Storm clouds
      for (const st of state.storms) drawStormCloud(st, t);

      // Airflow boost shockwaves
      for (const sw of state.shockwaves) {
        c.save();
        c.translate(sw.x, sw.y);
        c.rotate(sw.angle);
        c.globalAlpha = clamp(sw.life / sw.maxLife, 0, 1);
        c.strokeStyle = sw.color;
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(0, 0, sw.r * 0.38, sw.r, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Origami Planes + Contrails
      for (const p of state.planes) drawPlaneAndTrail(p, t);

      // 3D Ring Front Half (in front of planes so planes fly cleanly THROUGH rings!)
      for (const r of state.rings) drawRingHalf(r, true, t);

      // Origami confetti particles
      for (const pt of state.particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.translate(pt.x, pt.y);
        c.rotate(pt.rot);
        c.fillStyle = pt.color;
        c.beginPath();
        c.moveTo(0, -pt.size);
        c.lineTo(pt.size * 0.7, pt.size * 0.6);
        c.lineTo(-pt.size * 0.7, pt.size * 0.6);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Score popups
      for (const pop of state.popups) {
        c.save();
        c.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        c.font = `900 ${Math.round(16 * pop.scale)}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = 'rgba(255,255,255,0.92)';
        c.strokeText(pop.text, pop.x, pop.y);
        c.fillStyle = pop.color;
        c.fillText(pop.text, pop.x, pop.y);
        c.restore();
      }

      drawHUD();
      if (state.phase === 'gameover') drawGameOverOverlay();
      c.restore();
    });

    return {
      restart() {
        keys = Object.create(null);
        initGame();
      },
      destroy() {
        keys = Object.create(null);
      },
    };
  },
};
