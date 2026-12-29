// g032: 星际引力弹弓 (Orbital Slingshot) — 深空古典星图
export default {
  id: 'g032',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const VW = 1000;
    const VH = 600;
    const VMAX = 440;
    const MAX_DRAG = 185;
    const SUB_DT = 1 / 120;

    // 12 curated, physics-verified celestial chart levels (mu > 0 attracts, mu < 0 repels)
    const LEVELS = [
      {
        roman: 'I', name: '初试引力',
        start: [120, 310], goal: [865, 290],
        planets: [{ x: 500, y: 365, r: 44, mu: 5.5e6, tint: '#60a5fa' }],
        rocks: [],
        stars: [[308, 233], [525, 195], [706, 222]],
      },
      {
        roman: 'II', name: '双星走廊',
        start: [110, 300], goal: [880, 300],
        planets: [
          { x: 470, y: 170, r: 40, mu: 5.2e6, tint: '#fbbf24' },
          { x: 520, y: 435, r: 40, mu: 5.2e6, tint: '#60a5fa' },
        ],
        rocks: [],
        stars: [[299, 304], [538, 294], [725, 283]],
      },
      {
        roman: 'III', name: '金星借力',
        start: [130, 445], goal: [840, 165],
        planets: [{ x: 515, y: 315, r: 48, mu: 7.4e6, tint: '#fbbf24' }],
        rocks: [{ x: 350, y: 345, r: 26 }],
        stars: [[340, 475], [583, 441], [748, 314]],
      },
      {
        roman: 'IV', name: '双子绕轨',
        start: [110, 185], goal: [880, 415],
        planets: [
          { x: 375, y: 350, r: 42, mu: 6.0e6, tint: '#60a5fa' },
          { x: 645, y: 245, r: 42, mu: 6.0e6, tint: '#fbbf24' },
        ],
        rocks: [],
        stars: [[328, 104], [581, 99], [789, 221]],
      },
      {
        roman: 'V', name: '小行星带',
        start: [115, 315], goal: [880, 315],
        planets: [{ x: 500, y: 390, r: 44, mu: 6.8e6, tint: '#60a5fa' }],
        rocks: [
          { x: 500, y: 280, r: 26 },
          { x: 500, y: 215, r: 22 },
        ],
        stars: [[295, 431], [546, 494], [740, 421]],
      },
      {
        roman: 'VI', name: '三重星链',
        start: [105, 450], goal: [885, 170],
        planets: [
          { x: 320, y: 260, r: 36, mu: 4.5e6, tint: '#60a5fa' },
          { x: 540, y: 410, r: 40, mu: 5.4e6, tint: '#fbbf24' },
          { x: 740, y: 255, r: 36, mu: 4.6e6, tint: '#93c5fd' },
        ],
        rocks: [],
        stars: [[211, 215], [456, 87], [678, 78]],
      },
      {
        roman: 'VII', name: '斥力脉冲星',
        start: [115, 340], goal: [870, 290],
        planets: [
          { x: 410, y: 405, r: 30, mu: -2.2e6, tint: '#38bdf8' },
          { x: 660, y: 365, r: 40, mu: 6.8e6, tint: '#fbbf24' },
        ],
        rocks: [],
        stars: [[293, 325], [477, 278], [685, 234]],
      },
      {
        roman: 'VIII', name: '日蚀回旋',
        start: [215, 160], goal: [215, 455],
        planets: [{ x: 520, y: 310, r: 50, mu: 1.15e7, tint: '#f59e0b' }],
        rocks: [{ x: 215, y: 310, r: 42 }, { x: 145, y: 310, r: 32 }],
        stars: [[442, 47], [699, 274], [461, 548]],
      },
      {
        roman: 'IX', name: '星门迷宫',
        start: [105, 465], goal: [885, 150],
        planets: [
          { x: 375, y: 240, r: 38, mu: 5.5e6, tint: '#60a5fa' },
          { x: 660, y: 380, r: 42, mu: 6.2e6, tint: '#fbbf24' },
        ],
        rocks: [
          { x: 495, y: 455, r: 28 },
          { x: 515, y: 155, r: 28 },
        ],
        stars: [[343, 524], [613, 514], [822, 353]],
      },
      {
        roman: 'X', name: '黑洞边缘',
        start: [115, 360], goal: [875, 220],
        planets: [
          { x: 500, y: 300, r: 24, mu: 9.8e6, tint: '#0f172a', hole: true },
          { x: 760, y: 445, r: 36, mu: 4.0e6, tint: '#60a5fa' },
        ],
        rocks: [],
        stars: [[266, 217], [485, 121], [690, 139]],
      },
      {
        roman: 'XI', name: '四象星阵',
        start: [105, 300], goal: [885, 300],
        planets: [
          { x: 365, y: 175, r: 30, mu: 3.6e6, tint: '#fbbf24' },
          { x: 365, y: 425, r: 30, mu: -1.7e6, tint: '#38bdf8' },
          { x: 645, y: 175, r: 30, mu: -1.7e6, tint: '#38bdf8' },
          { x: 645, y: 425, r: 30, mu: 3.6e6, tint: '#fbbf24' },
        ],
        rocks: [{ x: 505, y: 300, r: 22 }],
        stars: [[313, 314], [524, 260], [705, 236]],
      },
      {
        roman: 'XII', name: '银河终章',
        start: [105, 455], goal: [885, 155],
        planets: [
          { x: 330, y: 265, r: 34, mu: 4.8e6, tint: '#60a5fa' },
          { x: 545, y: 345, r: 24, mu: 7.4e6, tint: '#0f172a', hole: true },
          { x: 745, y: 410, r: 30, mu: -1.6e6, tint: '#38bdf8' },
        ],
        rocks: [{ x: 640, y: 215, r: 22 }],
        stars: [[208, 232], [456, 102], [699, 114]],
      },
    ];

    container.style.position = 'relative';
    container.style.userSelect = 'none';
    container.style.overflow = 'hidden';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;
    let scale = 1, offX = 0, offY = 0;

    function computeTransform() {
      scale = Math.min((W - 24) / VW, (H - 56) / VH);
      offX = (W - VW * scale) / 2;
      offY = 44 + (H - 56 - VH * scale) / 2;
    }

    const toWorld = (px, py) => ({ x: (px - offX) / scale, y: (py - offY) / scale });

    // Classical celestial brass toolbar
    const bar = document.createElement('div');
    bar.style.cssText =
      'position:absolute;top:8px;left:12px;right:12px;display:flex;justify-content:space-between;' +
      'align-items:center;z-index:5;pointer-events:none;font-family:"Songti SC",Georgia,serif;';
    const btnCss =
      'border:1px solid rgba(251,191,36,0.55);background:rgba(9,15,36,0.84);color:#fbbf24;' +
      'padding:4px 10px;border-radius:4px;font-size:12px;font-weight:700;cursor:pointer;' +
      'font-family:inherit;letter-spacing:0.5px;';

    const leftBar = document.createElement('div');
    leftBar.style.cssText = 'display:flex;gap:6px;align-items:center;pointer-events:auto;';
    const rightBar = document.createElement('div');
    rightBar.style.cssText = 'display:flex;gap:6px;align-items:center;pointer-events:auto;';

    const prevBtn = document.createElement('button');
    prevBtn.textContent = '‹ 上一星图';
    prevBtn.style.cssText = btnCss;
    prevBtn.onclick = (e) => {
      e.stopPropagation();
      ctx.audio.sfx('click', 'default');
      loadLevel((levelIdx + LEVELS.length - 1) % LEVELS.length);
    };

    const nextBtn = document.createElement('button');
    nextBtn.textContent = '下一星图 ›';
    nextBtn.style.cssText = btnCss;
    nextBtn.onclick = (e) => {
      e.stopPropagation();
      ctx.audio.sfx('click', 'default');
      loadLevel((levelIdx + 1) % LEVELS.length);
    };

    const retryBtn = document.createElement('button');
    retryBtn.textContent = '重置 (R)';
    retryBtn.style.cssText = btnCss;
    retryBtn.onclick = (e) => {
      e.stopPropagation();
      ctx.audio.sfx('click', 'default');
      resetShot();
    };

    const launchBtn = document.createElement('button');
    launchBtn.textContent = '发射 (Space)';
    launchBtn.style.cssText = btnCss + 'border-color:#60a5fa;color:#93c5fd;';
    launchBtn.onclick = (e) => {
      e.stopPropagation();
      if (state === 'aim') fireProbe();
      else if (state === 'flying') resetShot();
      else if (state === 'won') loadLevel((levelIdx + 1) % LEVELS.length);
    };

    leftBar.append(prevBtn, nextBtn);
    rightBar.append(retryBtn, launchBtn);
    bar.append(leftBar, rightBar);
    container.appendChild(bar);

    // Static background starfield (seeded)
    const rng = createSeededRng(320904);
    const bgStars = Array.from({ length: 140 }, () => ({
      x: rng(), y: rng(),
      r: 0.5 + rng() * 1.5,
      tw: rng() * Math.PI * 2,
      gold: rng() > 0.72,
    }));

    // Game state
    let levelIdx = 0;
    let completed = new Set();
    let bestStars = Array(LEVELS.length).fill(0);
    let totalScore = 0;
    let attempts = 0;
    let state = 'aim'; // 'aim' | 'flying' | 'won'
    let aimVec = { vx: 260, vy: -85 };
    let lastVec = null;
    let dragging = false;
    let dragAnchor = null;
    let probe = null;
    let trail = [];
    let stars = [];
    let particles = [];
    let winTimer = 0;
    let statusMsg = '';
    let statusTimer = 0;

    function accelAt(x, y, lv) {
      let ax = 0, ay = 0;
      for (const p of lv.planets) {
        const dx = p.x - x;
        const dy = p.y - y;
        const d2 = dx * dx + dy * dy;
        const inv = 1 / (d2 * Math.sqrt(d2 + 160));
        ax += dx * p.mu * inv;
        ay += dy * p.mu * inv;
      }
      return { ax, ay };
    }

    function stepRK2(x, y, vx, vy, dt, lv) {
      const a1 = accelAt(x, y, lv);
      const mx = x + vx * dt * 0.5;
      const my = y + vy * dt * 0.5;
      const mvx = vx + a1.ax * dt * 0.5;
      const mvy = vy + a1.ay * dt * 0.5;
      const a2 = accelAt(mx, my, lv);
      return {
        x: x + mvx * dt,
        y: y + mvy * dt,
        vx: vx + a2.ax * dt,
        vy: vy + a2.ay * dt,
      };
    }

    function computePreview(vec, lv, maxSteps = 165) {
      const pts = [];
      let x = lv.start[0], y = lv.start[1];
      let vx = vec.vx, vy = vec.vy;
      for (let i = 0; i < maxSteps; i++) {
        const n = stepRK2(x, y, vx, vy, SUB_DT * 2, lv);
        x = n.x; y = n.y; vx = n.vx; vy = n.vy;
        if (i % 3 === 0) pts.push({ x, y });
        if (x < -40 || x > VW + 40 || y < -40 || y > VH + 40) break;
        if (lv.planets.some((p) => dist(x, y, p.x, p.y) < p.r + 4)) break;
        if (lv.rocks.some((r) => dist(x, y, r.x, r.y) < r.r + 4)) break;
        if (dist(x, y, lv.goal[0], lv.goal[1]) < 24) break;
      }
      return pts;
    }

    function updateHud() {
      const lv = LEVELS[levelIdx];
      const totalStarCount = bestStars.reduce((a, b) => a + b, 0);
      const gotNow = stars.filter((s) => s.got).length;
      ctx.setHudInfo(
        `星图 ${lv.roman}/XII「${lv.name}」| 星光 ${gotNow}/3 (总 ${totalStarCount}/36) | 试射 ${attempts} | 得分 ${totalScore}`
      );
    }

    function loadLevel(idx) {
      levelIdx = idx;
      const lv = LEVELS[idx];
      attempts = 0;
      const dx = lv.goal[0] - lv.start[0];
      const dy = lv.goal[1] - lv.start[1];
      const ang = Math.atan2(dy, dx) - 0.32;
      aimVec = { vx: Math.cos(ang) * 280, vy: Math.sin(ang) * 280 };
      lastVec = null;
      resetShot(true);
      statusMsg = `星图 ${lv.roman} · ${lv.name} — 拖拽设定发射矢量`;
      statusTimer = 2.4;
      ctx.reportState('playing');
    }

    function resetShot(silent = false) {
      const lv = LEVELS[levelIdx];
      state = 'aim';
      probe = null;
      trail = [];
      stars = lv.stars.map(([x, y]) => ({ x, y, got: false, anim: 0 }));
      winTimer = 0;
      if (!silent) ctx.audio.sfx('click', 'default');
      updateHud();
    }

    function spawnSparks(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 145;
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 1.5 + Math.random() * 2.5,
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
          color,
        });
      }
    }

    function fireProbe() {
      const lv = LEVELS[levelIdx];
      const spd = Math.hypot(aimVec.vx, aimVec.vy);
      if (spd < 35) return;
      attempts++;
      lastVec = { ...aimVec };
      probe = {
        x: lv.start[0],
        y: lv.start[1],
        vx: aimVec.vx,
        vy: aimVec.vy,
        life: 0,
      };
      trail = [{ x: probe.x, y: probe.y }];
      stars.forEach((s) => { s.got = false; s.anim = 0; });
      state = 'flying';
      ctx.audio.sfx('laser', 'default');
      spawnSparks(probe.x, probe.y, '#60a5fa', 10);
      updateHud();
    }

    function computeScore() {
      const starSum = bestStars.reduce((a, b) => a + b, 0);
      return completed.size * 300 + starSum * 120;
    }

    function updatePhysics(dt) {
      const lv = LEVELS[levelIdx];
      if (statusTimer > 0) statusTimer -= dt;

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.95;
        p.vy *= 0.95;
      }

      if (state === 'won') {
        winTimer -= dt;
        if (probe) {
          probe.x = lerp(probe.x, lv.goal[0], dt * 8);
          probe.y = lerp(probe.y, lv.goal[1], dt * 8);
        }
        if (winTimer <= 0) {
          loadLevel((levelIdx + 1) % LEVELS.length);
        }
        return;
      }

      if (state !== 'flying' || !probe) return;

      const subSteps = Math.max(1, Math.min(8, Math.round(dt / SUB_DT)));
      const h = dt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        const n = stepRK2(probe.x, probe.y, probe.vx, probe.vy, h, lv);
        probe.x = n.x;
        probe.y = n.y;
        probe.vx = n.vx;
        probe.vy = n.vy;
        probe.life += h;

        // Collect starlights
        for (const st of stars) {
          if (!st.got && dist(probe.x, probe.y, st.x, st.y) < 22) {
            st.got = true;
            st.anim = 1;
            spawnSparks(st.x, st.y, '#fbbf24', 14);
            ctx.audio.sfx('coin', 'guzheng');
            updateHud();
          }
        }

        // Wormhole arrival!
        if (dist(probe.x, probe.y, lv.goal[0], lv.goal[1]) < 27) {
          state = 'won';
          winTimer = 1.65;
          const got = stars.filter((st) => st.got).length;
          completed.add(levelIdx);
          bestStars[levelIdx] = Math.max(bestStars[levelIdx], got);
          const oneShotBonus = attempts === 1 ? 150 : 0;
          totalScore = Math.max(totalScore, computeScore() + oneShotBonus);
          ctx.reportScore(totalScore);
          if (completed.size === LEVELS.length) ctx.reportState('won');
          ctx.audio.sfx('win', 'guzheng');
          spawnSparks(lv.goal[0], lv.goal[1], '#fbbf24', 28);
          spawnSparks(lv.goal[0], lv.goal[1], '#60a5fa', 18);
          statusMsg = `跃迁成功！收集 ${got}/3 星光${oneShotBonus ? ' · 一发入魂!' : ''}`;
          statusTimer = 2.0;
          updateHud();
          return;
        }

        // Planet or asteroid impact
        const hitPlanet = lv.planets.find((p) => dist(probe.x, probe.y, p.x, p.y) < p.r + 5);
        const hitRock = lv.rocks.find((r) => dist(probe.x, probe.y, r.x, r.y) < r.r + 5);
        if (hitPlanet || hitRock) {
          spawnSparks(probe.x, probe.y, hitPlanet?.hole ? '#fbbf24' : '#ef4444', 18);
          ctx.audio.sfx('explosion', 'default');
          statusMsg = hitPlanet?.hole ? '被黑洞吞噬！微调矢量重试' : '坠毁于天体！微调角度重试';
          statusTimer = 1.8;
          resetShot(true);
          return;
        }

        // Out of charted space or timeout
        if (probe.x < -70 || probe.x > VW + 70 || probe.y < -70 || probe.y > VH + 70 || probe.life > 12) {
          ctx.audio.sfx('lose', 'default');
          statusMsg = '飞出星图边界，已返回发射点';
          statusTimer = 1.5;
          resetShot(true);
          return;
        }
      }

      const last = trail[trail.length - 1];
      if (!last || dist(last.x, last.y, probe.x, probe.y) > 4.5) {
        trail.push({ x: probe.x, y: probe.y });
        if (trail.length > 260) trail.shift();
      }
    }

    // Pointer & keyboard aiming
    const getEventWorld = (e) => {
      const r = canvas.getBoundingClientRect();
      return toWorld(e.clientX - r.left, e.clientY - r.top);
    };

    function setAimFromDelta(dx, dy) {
      const len = Math.hypot(dx, dy);
      if (len < 6) return;
      const clamped = Math.min(len, MAX_DRAG);
      const sp = (clamped / MAX_DRAG) * VMAX;
      aimVec.vx = (dx / len) * sp;
      aimVec.vy = (dy / len) * sp;
    }

    const onPointerDown = (e) => {
      if (e.button !== 0) return;
      if (state === 'won') {
        loadLevel((levelIdx + 1) % LEVELS.length);
        return;
      }
      if (state === 'flying') {
        resetShot();
        return;
      }
      const pt = getEventWorld(e);
      const lv = LEVELS[levelIdx];
      dragging = true;
      // Direct vector from launcher when clicking near launcher; otherwise free drag vector
      if (dist(pt.x, pt.y, lv.start[0], lv.start[1]) < 150) {
        dragAnchor = { x: lv.start[0], y: lv.start[1] };
        setAimFromDelta(pt.x - dragAnchor.x, pt.y - dragAnchor.y);
      } else {
        dragAnchor = { x: pt.x, y: pt.y };
      }
      canvas.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e) => {
      if (!dragging || !dragAnchor) return;
      const pt = getEventWorld(e);
      setAimFromDelta(pt.x - dragAnchor.x, pt.y - dragAnchor.y);
    };

    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      dragAnchor = null;
      fireProbe();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'r' || e.key === 'R') {
        resetShot();
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (state === 'aim') fireProbe();
        else if (state === 'flying') resetShot();
        else if (state === 'won') loadLevel((levelIdx + 1) % LEVELS.length);
        return;
      }
      if (state !== 'aim') return;
      let ang = Math.atan2(aimVec.vy, aimVec.vx);
      let spd = Math.hypot(aimVec.vx, aimVec.vy);
      if (e.key === 'ArrowLeft') ang -= 0.03;
      else if (e.key === 'ArrowRight') ang += 0.03;
      else if (e.key === 'ArrowUp') spd = clamp(spd + 14, 55, VMAX);
      else if (e.key === 'ArrowDown') spd = clamp(spd - 14, 55, VMAX);
      else return;
      aimVec.vx = Math.cos(ang) * spd;
      aimVec.vy = Math.sin(ang) * spd;
    });

    // Classical celestial star-chart backdrop
    function drawStarChartBackdrop(t) {
      const grad = g.createRadialGradient(W * 0.5, H * 0.48, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      grad.addColorStop(0, '#111c42');
      grad.addColorStop(0.58, '#090f24');
      grad.addColorStop(1, '#040712');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      // Twinkling background stars
      for (const s of bgStars) {
        const a = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.9 + s.tw));
        g.fillStyle = s.gold ? `rgba(251, 191, 36, ${a})` : `rgba(191, 219, 254, ${a})`;
        g.beginPath();
        g.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        g.fill();
      }

      // Classical brass border & ecliptic degree rings
      g.save();
      g.strokeStyle = 'rgba(251, 191, 36, 0.24)';
      g.lineWidth = 1.2;
      g.strokeRect(10, 40, W - 20, H - 50);
      g.strokeStyle = 'rgba(251, 191, 36, 0.1)';
      g.beginPath();
      const cx = W / 2, cy = H / 2 + 12;
      const rad = Math.min(W, H) * 0.44;
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.arc(cx, cy, rad * 0.65, 0, Math.PI * 2);
      g.moveTo(14, cy);
      g.lineTo(W - 14, cy);
      g.moveTo(cx, 44);
      g.lineTo(cx, H - 14);
      g.stroke();

      // Compass rose degree ticks around outer astrolabe circle
      g.strokeStyle = 'rgba(251, 191, 36, 0.22)';
      for (let deg = 0; deg < 360; deg += 15) {
        const a = (deg * Math.PI) / 180;
        const r1 = deg % 45 === 0 ? rad - 9 : rad - 5;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.lineTo(cx + Math.cos(a) * (rad + 4), cy + Math.sin(a) * (rad + 4));
        g.stroke();
      }
      g.restore();
    }

    function drawFourPointStar(x, y, rad, fill, stroke) {
      g.save();
      g.translate(x, y);
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? rad : rad * 0.34;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = 1.2;
        g.stroke();
      }
      g.restore();
    }

    function drawPlanet(p, t) {
      const repulse = p.mu < 0;
      g.save();
      g.translate(p.x, p.y);

      // Gravity well concentric brass/azure rings
      const rings = 3;
      for (let k = 1; k <= rings; k++) {
        const phase = repulse ? (t * 0.45 + k / rings) % 1 : 1 - ((t * 0.38 + k / rings) % 1);
        const rr = p.r + 18 + phase * (p.hole ? 125 : 95);
        g.strokeStyle = repulse
          ? `rgba(96, 165, 250, ${(1 - phase) * 0.34})`
          : `rgba(251, 191, 36, ${(1 - phase) * 0.26})`;
        g.lineWidth = 1.2;
        g.setLineDash(repulse ? [4, 5] : [8, 6]);
        g.beginPath();
        g.arc(0, 0, rr, 0, Math.PI * 2);
        g.stroke();
      }
      g.setLineDash([]);

      // Body
      if (p.hole) {
        const aura = g.createRadialGradient(0, 0, p.r * 0.7, 0, 0, p.r * 2.1);
        aura.addColorStop(0, '#000000');
        aura.addColorStop(0.55, 'rgba(251, 191, 36, 0.8)');
        aura.addColorStop(1, 'rgba(96, 165, 250, 0)');
        g.fillStyle = aura;
        g.beginPath();
        g.arc(0, 0, p.r * 2.1, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#03060f';
        g.beginPath();
        g.arc(0, 0, p.r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fbbf24';
        g.lineWidth = 2.2;
        g.stroke();
      } else {
        const grad = g.createRadialGradient(-p.r * 0.32, -p.r * 0.32, p.r * 0.15, 0, 0, p.r);
        grad.addColorStop(0, repulse ? '#bae6fd' : '#fde68a');
        grad.addColorStop(0.55, p.tint);
        grad.addColorStop(1, '#0c1633');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(0, 0, p.r, 0, Math.PI * 2);
        g.fill();

        // Classical cartographic meridian lines on globe
        g.strokeStyle = 'rgba(255, 248, 220, 0.28)';
        g.lineWidth = 1;
        g.beginPath();
        g.ellipse(0, 0, p.r * 0.5, p.r, 0.25, 0, Math.PI * 2);
        g.ellipse(0, 0, p.r, p.r * 0.36, -0.18, 0, Math.PI * 2);
        g.stroke();

        // Outer antique brass ring
        g.strokeStyle = repulse ? '#60a5fa' : '#fbbf24';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, p.r + 3, 0, Math.PI * 2);
        g.stroke();

        // Sign label (+ attraction / - repulsion)
        g.fillStyle = 'rgba(255,255,255,0.88)';
        g.font = '700 13px Georgia,serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(repulse ? '斥' : '引', 0, 1);
      }
      g.restore();
    }

    function drawWormhole(gx, gy, t) {
      g.save();
      g.translate(gx, gy);
      const glow = g.createRadialGradient(0, 0, 4, 0, 0, 42);
      glow.addColorStop(0, 'rgba(251, 191, 36, 0.92)');
      glow.addColorStop(0.45, 'rgba(96, 165, 250, 0.55)');
      glow.addColorStop(1, 'rgba(9, 15, 36, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(0, 0, 42, 0, Math.PI * 2);
      g.fill();

      // Rotating astrolabe wormhole rings
      g.rotate(t * 1.4);
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 2;
      g.setLineDash([10, 6]);
      g.beginPath();
      g.arc(0, 0, 26, 0, Math.PI * 2);
      g.stroke();

      g.rotate(-t * 2.8);
      g.strokeStyle = '#93c5fd';
      g.lineWidth = 1.8;
      g.setLineDash([6, 6]);
      g.beginPath();
      g.arc(0, 0, 17, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);

      drawFourPointStar(0, 0, 10, '#fef3c7', '#fbbf24');
      g.restore();
    }

    function drawProbe(x, y, ang) {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.fillStyle = '#fbbf24';
      g.strokeStyle = '#fef3c7';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(12, 0);
      g.lineTo(-8, -6.5);
      g.lineTo(-4, 0);
      g.lineTo(-8, 6.5);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }

    function render(dt, t) {
      updatePhysics(dt);
      drawStarChartBackdrop(t);

      const lv = LEVELS[levelIdx];
      g.save();
      g.translate(offX, offY);
      g.scale(scale, scale);

      // Subtle constellation link between collectible stars
      g.save();
      g.strokeStyle = 'rgba(251, 191, 36, 0.14)';
      g.lineWidth = 1;
      g.setLineDash([4, 6]);
      g.beginPath();
      g.moveTo(lv.start[0], lv.start[1]);
      for (const st of stars) g.lineTo(st.x, st.y);
      g.lineTo(lv.goal[0], lv.goal[1]);
      g.stroke();
      g.restore();

      // Planets & Asteroid rocks
      for (const p of lv.planets) drawPlanet(p, t);
      for (const r of lv.rocks) {
        g.save();
        g.translate(r.x, r.y);
        g.fillStyle = '#1e293b';
        g.strokeStyle = '#94a3b8';
        g.lineWidth = 2;
        g.beginPath();
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const rr = r.r * (0.86 + Math.sin(i * 2.7 + r.x) * 0.14);
          if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }

      // Wormhole
      drawWormhole(lv.goal[0], lv.goal[1], t);

      // Starlights
      for (const st of stars) {
        if (st.got) continue;
        const bob = Math.sin(t * 3.4 + st.x * 0.02) * 2.2;
        g.save();
        const halo = g.createRadialGradient(st.x, st.y, 2, st.x, st.y, 19);
        halo.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
        halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(st.x, st.y, 19, 0, Math.PI * 2);
        g.fill();
        drawFourPointStar(st.x, st.y, 10 + bob * 0.5, '#fbbf24', '#fef3c7');
        g.restore();
      }

      // Launch ring & ghost previous vector
      g.save();
      g.strokeStyle = 'rgba(96, 165, 250, 0.55)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(lv.start[0], lv.start[1], 18, 0, Math.PI * 2);
      g.stroke();
      g.restore();

      if (state === 'aim') {
        // Previous launch vector ghost
        if (lastVec) {
          const lx = lv.start[0] + (lastVec.vx / VMAX) * MAX_DRAG;
          const ly = lv.start[1] + (lastVec.vy / VMAX) * MAX_DRAG;
          g.save();
          g.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          g.lineWidth = 1.5;
          g.setLineDash([4, 4]);
          g.beginPath();
          g.moveTo(lv.start[0], lv.start[1]);
          g.lineTo(lx, ly);
          g.stroke();
          g.restore();
        }

        // Predictive orbital trajectory preview
        const preview = computePreview(aimVec, lv, dragging ? 185 : 130);
        for (let i = 0; i < preview.length; i++) {
          const alpha = clamp(1 - i / preview.length, 0.08, 0.85);
          g.fillStyle = `rgba(251, 191, 36, ${alpha})`;
          g.beginPath();
          g.arc(preview[i].x, preview[i].y, Math.max(1.5, 3.2 - i * 0.03), 0, Math.PI * 2);
          g.fill();
        }

        // Launch vector arrow
        const vxLen = (Math.hypot(aimVec.vx, aimVec.vy) / VMAX) * MAX_DRAG;
        const ang = Math.atan2(aimVec.vy, aimVec.vx);
        const ex = lv.start[0] + Math.cos(ang) * vxLen;
        const ey = lv.start[1] + Math.sin(ang) * vxLen;
        g.save();
        g.strokeStyle = '#60a5fa';
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(lv.start[0], lv.start[1]);
        g.lineTo(ex, ey);
        g.stroke();
        g.fillStyle = '#fbbf24';
        g.beginPath();
        g.arc(ex, ey, 4.5, 0, Math.PI * 2);
        g.fill();

        // Cartographic telemetry readout
        const deg = Math.round(((-ang * 180) / Math.PI + 360) % 360);
        const pct = Math.round((Math.hypot(aimVec.vx, aimVec.vy) / VMAX) * 100);
        g.fillStyle = 'rgba(251, 191, 36, 0.9)';
        g.font = '600 12px "Songti SC",Georgia,serif';
        g.textAlign = 'left';
        g.fillText(`仰角 ${deg}° · 推力 ${pct}%`, lv.start[0] - 24, lv.start[1] + 36);
        g.restore();

        drawProbe(lv.start[0], lv.start[1], ang);
      }

      // Live orbital ribbon trail & flying probe
      if (trail.length > 1) {
        g.save();
        for (let i = 1; i < trail.length; i++) {
          const k = i / trail.length;
          g.strokeStyle = `rgba(96, 165, 250, ${k * 0.85})`;
          g.lineWidth = 1.2 + k * 2.4;
          g.beginPath();
          g.moveTo(trail[i - 1].x, trail[i - 1].y);
          g.lineTo(trail[i].x, trail[i].y);
          g.stroke();
        }
        g.restore();
      }
      if (probe) {
        drawProbe(probe.x, probe.y, Math.atan2(probe.vy, probe.vx));
      }

      // Sparks
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Bottom antique star-chart legend
      g.save();
      g.fillStyle = 'rgba(251, 191, 36, 0.82)';
      g.font = '600 13px "Songti SC",Georgia,serif';
      g.textAlign = 'center';
      const footer =
        statusTimer > 0 && statusMsg
          ? statusMsg
          : `星图 ${lv.roman}「${lv.name}」· 拖拽设定发射矢量，借行星引力收集星光并飞入虫洞（方向键可微调，空格发射）`;
      g.fillText(footer, VW / 2, VH - 14);
      g.restore();

      g.restore();
    }

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w;
      H = sz.h;
      computeTransform();
    });

    computeTransform();
    loadLevel(0);
    ctx.raf((dt, t) => render(dt, t));

    return {
      restart() {
        completed.clear();
        bestStars.fill(0);
        totalScore = 0;
        loadLevel(0);
      },
      destroy() {
        bar.remove();
        canvas.remove();
      },
    };
  },
};
