// g093: 低多边形迷你高尔夫 (Low-Poly Mini Golf)
export default {
  id: 'g093',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const g = createHiDPICanvas(container);
    const canvas = g.canvas;
    const c = g.ctx;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';

    const W = 800, H = 520;
    const BALL_R = 8.5, CUP_R = 13.5, MAX_PULL = 145, MAX_SPEED = 660;
    let cw = g.w, ch = g.h, viewScale = 1, offX = 0, offY = 0;

    // Pre-generate low-poly meadow triangulation & pine trees
    const rng = createSeededRng(93028);
    const polyGrid = [];
    const cols = 10, rows = 7;
    const pts = [];
    for (let r = 0; r <= rows; r++) {
      for (let col = 0; col <= cols; col++) {
        const jx = (col === 0 || col === cols) ? 0 : (rng() - 0.5) * 34;
        const jy = (r === 0 || r === rows) ? 0 : (rng() - 0.5) * 30;
        pts.push({ x: (col / cols) * W + jx, y: (r / rows) * H + jy });
      }
    }
    const meadowColors = ['#3f914f', '#469c56', '#4ea860', '#58b368', '#3c894c', '#62bc71'];
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const i0 = r * (cols + 1) + col;
        const p0 = pts[i0], p1 = pts[i0 + 1], p2 = pts[i0 + cols + 1], p3 = pts[i0 + cols + 2];
        const c1 = meadowColors[Math.floor(rng() * meadowColors.length)];
        const c2 = meadowColors[Math.floor(rng() * meadowColors.length)];
        polyGrid.push([p0, p1, p3, c1], [p0, p3, p2, c2]);
      }
    }
    const flowers = Array.from({ length: 32 }, () => ({
      x: 24 + rng() * (W - 48), y: 24 + rng() * (H - 48),
      r: 2.2 + rng() * 2.2, col: rng() > 0.45 ? '#fefae0' : '#e76f51',
    }));

    // 9 Hand-crafted holes in 800x520 logical space
    const HOLES = [
      {
        name: '迎宾直道', par: 2, start: [155, 270], cup: [645, 270],
        poly: [[100, 195], [700, 195], [700, 345], [100, 345]],
        blocks: [[385, 195, 30, 62]],
        slopes: [], sands: [], waters: [], movers: [],
      },
      {
        name: '折角回廊', par: 3, start: [155, 385], cup: [625, 145],
        poly: [[95, 315], [515, 315], [515, 85], [705, 85], [705, 445], [95, 445]],
        blocks: [[515, 245, 72, 24]],
        slopes: [], sands: [{ x: 325, y: 392, rx: 52, ry: 30 }], waters: [], movers: [],
        bevels: [[[705, 385], [645, 445]]],
      },
      {
        name: '沙丘微坡', par: 3, start: [135, 265], cup: [660, 265],
        poly: [[85, 140], [715, 140], [715, 390], [85, 390]],
        blocks: [[415, 140, 26, 95], [415, 315, 26, 75]],
        slopes: [{ x: 255, y: 155, w: 145, h: 220, ax: 130, ay: -65 }],
        sands: [{ x: 545, y: 215, rx: 48, ry: 34 }, { x: 545, y: 325, rx: 48, ry: 30 }],
        waters: [], movers: [],
      },
      {
        name: '碧水双桥', par: 3, start: [140, 265], cup: [665, 265],
        poly: [[85, 115], [715, 115], [715, 415], [85, 415]],
        blocks: [[430, 115, 28, 72]],
        slopes: [{ x: 255, y: 230, w: 120, h: 70, ax: 95, ay: 0 }],
        sands: [],
        waters: [{ x: 265, y: 125, w: 195, h: 98 }, { x: 265, y: 308, w: 195, h: 98 }],
        movers: [],
      },
      {
        name: '摇摆弹板', par: 3, start: [140, 265], cup: [660, 265],
        poly: [[85, 145], [715, 145], [715, 385], [85, 385]],
        blocks: [[280, 145, 24, 85], [280, 300, 24, 85]],
        slopes: [],
        sands: [{ x: 545, y: 265, rx: 34, ry: 55 }],
        waters: [],
        movers: [{ x: 430, y: 265, w: 24, h: 84, dx: 0, dy: 72, speed: 2.0, phase: 0 }],
      },
      {
        name: '漩涡斜坡', par: 4, start: [140, 390], cup: [655, 145],
        poly: [[85, 90], [715, 90], [715, 440], [85, 440]],
        blocks: [[245, 215, 26, 225], [515, 90, 26, 225]],
        slopes: [
          { x: 278, y: 110, w: 230, h: 115, ax: 145, ay: 45 },
          { x: 278, y: 285, w: 230, h: 135, ax: 0, ay: -135 },
        ],
        sands: [{ x: 165, y: 155, rx: 46, ry: 34 }],
        waters: [{ x: 555, y: 340, w: 145, h: 88 }],
        movers: [],
      },
      {
        name: '风车庭院', par: 3, start: [135, 265], cup: [665, 265],
        poly: [[80, 105], [720, 105], [720, 425], [80, 425]],
        blocks: [[360, 225, 76, 76]],
        slopes: [],
        sands: [{ x: 665, y: 365, rx: 42, ry: 32 }],
        waters: [],
        movers: [
          { x: 398, y: 162, w: 22, h: 68, dx: 95, dy: 0, speed: 2.1, phase: 0 },
          { x: 398, y: 368, w: 22, h: 68, dx: 95, dy: 0, speed: 2.1, phase: Math.PI },
        ],
      },
      {
        name: '阶梯险径', par: 4, start: [135, 155], cup: [665, 370],
        poly: [[80, 95], [720, 95], [720, 435], [80, 435]],
        blocks: [[260, 95, 24, 185], [470, 230, 24, 205]],
        slopes: [{ x: 292, y: 265, w: 170, h: 150, ax: 155, ay: -50 }],
        sands: [{ x: 165, y: 370, rx: 52, ry: 34 }],
        waters: [{ x: 502, y: 105, w: 205, h: 95 }],
        movers: [{ x: 585, y: 280, w: 86, h: 22, dx: 55, dy: 0, speed: 2.3, phase: 0.7 }],
      },
      {
        name: '冠军果岭', par: 4, start: [130, 385], cup: [660, 150],
        poly: [[75, 85], [725, 85], [725, 445], [75, 445]],
        blocks: [[245, 250, 24, 195], [440, 85, 24, 175]],
        slopes: [
          { x: 92, y: 105, w: 145, h: 140, ax: 150, ay: 0 },
          { x: 472, y: 265, w: 235, h: 155, ax: 0, ay: -145 },
        ],
        sands: [{ x: 350, y: 150, rx: 46, ry: 34 }, { x: 655, y: 245, rx: 36, ry: 28 }],
        waters: [{ x: 280, y: 345, w: 160, h: 88 }],
        movers: [{ x: 535, y: 168, w: 22, h: 74, dx: 0, dy: 52, speed: 2.4, phase: 0.4 }],
      },
    ];

    const TOTAL_PAR = HOLES.reduce((s, h) => s + h.par, 0);
    let holeIdx = 0, strokes = 0, totalStrokes = 0, points = 0;
    let holeResults = [];
    let ball = { x: 0, y: 0, vx: 0, vy: 0, safeX: 0, safeY: 0, sinkT: 0, state: 'idle' };
    let dragging = false, dragCur = { x: 0, y: 0 }, keyAim = 0, keyPower = 0.55;
    let particles = [], banner = null, elapsed = 0, finished = false, sessionId = 0, keyAimVis = 0;
    let pointerId = null;

    function updateLayout() {
      cw = g.w; ch = g.h;
      const pad = 16;
      viewScale = Math.min((cw - pad * 2) / W, (ch - pad * 2) / H);
      offX = (cw - W * viewScale) * 0.5;
      offY = (ch - H * viewScale) * 0.5;
    }
    updateLayout();

    function screenToWorld(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - offX) / viewScale,
        y: (clientY - rect.top - offY) / viewScale,
      };
    }

    function getHole() { return HOLES[holeIdx]; }

    function getMoverRect(m, t) {
      const s = Math.sin(t * m.speed + m.phase);
      const cx = m.x + m.dx * s;
      const cy = m.y + m.dy * s;
      const vx = m.dx * m.speed * Math.cos(t * m.speed + m.phase);
      const vy = m.dy * m.speed * Math.cos(t * m.speed + m.phase);
      return { x: cx - m.w / 2, y: cy - m.h / 2, w: m.w, h: m.h, vx, vy };
    }

    function getHoleSegments(hole) {
      const segs = [];
      const p = hole.poly;
      for (let i = 0; i < p.length; i++) {
        segs.push([p[i][0], p[i][1], p[(i + 1) % p.length][0], p[(i + 1) % p.length][1]]);
      }
      if (hole.bevels) {
        for (const [a, b] of hole.bevels) segs.push([a[0], a[1], b[0], b[1]]);
      }
      return segs;
    }

    function spawnParticles(x, y, col, n = 14, spd = 120) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2.5 + Math.random() * 3.5, col, life: 0.45 + Math.random() * 0.45, max: 0.9,
        });
      }
    }

    function formatRelPar(diff) {
      if (diff === 0) return 'E';
      return diff > 0 ? `+${diff}` : `${diff}`;
    }

    function syncHud() {
      const h = getHole();
      const rel = totalStrokes - HOLES.slice(0, holeIdx).reduce((a, b) => a + b.par, 0);
      ctx.setHudInfo(`第 ${holeIdx + 1}/9 洞「${h.name}」 · 标准杆 ${h.par} · 本洞 ${strokes} 杆 · 总杆 ${totalStrokes} (${formatRelPar(rel)})`);
    }

    function loadHole(idx) {
      holeIdx = idx;
      const h = getHole();
      strokes = 0;
      ball = {
        x: h.start[0], y: h.start[1], vx: 0, vy: 0,
        safeX: h.start[0], safeY: h.start[1], sinkT: 0, state: 'idle',
      };
      keyAim = Math.atan2(h.cup[1] - h.start[1], h.cup[0] - h.start[0]);
      dragging = false;
      syncHud();
    }

    function shoot(vx, vy) {
      if (ball.state !== 'idle' || finished) return;
      const spd = Math.hypot(vx, vy);
      if (spd < 18) return;
      ball.safeX = ball.x;
      ball.safeY = ball.y;
      ball.vx = vx;
      ball.vy = vy;
      ball.state = 'moving';
      strokes++;
      totalStrokes++;
      ctx.audio.sfx('click', 'wood');
      spawnParticles(ball.x, ball.y, '#fefae0', 7, 65);
      syncHud();
    }

    function resolveCircleSegment(bx, by, vx, vy, x1, y1, x2, y2, rest = 0.82) {
      const dx = x2 - x1, dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      if (len2 < 1e-6) return null;
      const t = clamp(((bx - x1) * dx + (by - y1) * dy) / len2, 0, 1);
      const cx = x1 + t * dx, cy = y1 + t * dy;
      const rx = bx - cx, ry = by - cy;
      const d = Math.hypot(rx, ry);
      if (d < BALL_R && d > 1e-5) {
        const nx = rx / d, ny = ry / d;
        const pen = BALL_R - d;
        const vn = vx * nx + vy * ny;
        let nvx = vx, nvy = vy, hit = false;
        if (vn < 0) {
          nvx -= (1 + rest) * vn * nx;
          nvy -= (1 + rest) * vn * ny;
          hit = Math.abs(vn) > 25;
        }
        return { x: bx + nx * pen, y: by + ny * pen, vx: nvx, vy: nvy, hit, cx, cy };
      }
      return null;
    }

    function resolveCircleRect(bx, by, vx, vy, r, rest = 0.86, mvx = 0, mvy = 0) {
      const cx = clamp(bx, r.x, r.x + r.w);
      const cy = clamp(by, r.y, r.y + r.h);
      const dx = bx - cx, dy = by - cy;
      const d = Math.hypot(dx, dy);
      if (d < BALL_R) {
        let nx = 0, ny = 0, pen = 0;
        if (d > 1e-5) {
          nx = dx / d; ny = dy / d; pen = BALL_R - d;
        } else {
          const dl = Math.abs(bx - r.x), dr = Math.abs(r.x + r.w - bx);
          const dt = Math.abs(by - r.y), db = Math.abs(r.y + r.h - by);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) { nx = -1; pen = dl + BALL_R; }
          else if (m === dr) { nx = 1; pen = dr + BALL_R; }
          else if (m === dt) { ny = -1; pen = dt + BALL_R; }
          else { ny = 1; pen = db + BALL_R; }
        }
        const rvx = vx - mvx, rvy = vy - mvy;
        const vn = rvx * nx + rvy * ny;
        let nvx = vx, nvy = vy, hit = false;
        if (vn < 0) {
          nvx -= (1 + rest) * vn * nx;
          nvy -= (1 + rest) * vn * ny;
          hit = Math.abs(vn) > 22;
        }
        return { x: bx + nx * pen, y: by + ny * pen, vx: nvx, vy: nvy, hit, cx, cy };
      }
      return null;
    }

    function completeHole() {
      const h = getHole();
      const diff = strokes - h.par;
      const holePts = Math.max(20, 100 - diff * 35) + (strokes === 1 ? 80 : 0);
      points += holePts;
      holeResults.push({ name: h.name, par: h.par, strokes, diff });
      ctx.reportScore(points);
      ctx.audio.sfx(strokes === 1 || diff <= -1 ? 'win' : 'score', 'default');
      spawnParticles(h.cup[0], h.cup[1], '#fefae0', 22, 165);
      spawnParticles(h.cup[0], h.cup[1], '#e76f51', 16, 145);

      let label = '标准杆 PAR';
      if (strokes === 1) label = '一杆进洞 ACE!';
      else if (diff <= -2) label = '老鹰球 EAGLE!';
      else if (diff === -1) label = '小鸟球 BIRDIE!';
      else if (diff === 1) label = '柏忌 BOGEY';
      else if (diff >= 2) label = `+${diff} 杆`;

      const sid = sessionId;
      banner = { title: label, sub: `第 ${holeIdx + 1} 洞完成 · +${holePts} 分`, timer: 1.45 };
      if (holeIdx + 1 >= HOLES.length) {
        ctx.setTimeout(() => {
          if (sid !== sessionId) return;
          finished = true;
          const totalDiff = totalStrokes - TOTAL_PAR;
          if (totalDiff <= 0) {
            points += Math.max(50, (1 - totalDiff) * 50);
            ctx.reportScore(points);
          }
          ctx.reportState('won');
          ctx.setHudInfo(`9洞完赛！总杆 ${totalStrokes} / 标准杆 ${TOTAL_PAR} (${formatRelPar(totalDiff)}) · 总分 ${points}`);
        }, 1200);
      } else {
        ctx.setTimeout(() => { if (sid === sessionId && !finished) loadHole(holeIdx + 1); }, 1350);
      }
    }

    function stepPhysics(dt) {
      const h = getHole();
      const segs = getHoleSegments(h);
      const STEPS = 6;
      const sdt = dt / STEPS;
      let hitSound = false;

      for (let s = 0; s < STEPS; s++) {
        const subT = elapsed - dt + (s + 1) * sdt;
        if (ball.state === 'moving') {
          let ax = 0, ay = 0, drag = 1.15;
          for (const sl of h.slopes) {
            if (ball.x >= sl.x && ball.x <= sl.x + sl.w && ball.y >= sl.y && ball.y <= sl.y + sl.h) {
              ax += sl.ax; ay += sl.ay;
            }
          }
          let inSand = false;
          for (const sd of h.sands) {
            const nx = (ball.x - sd.x) / sd.rx, ny = (ball.y - sd.y) / sd.ry;
            if (nx * nx + ny * ny <= 1) { drag = 4.6; inSand = true; }
          }
          ball.vx += ax * sdt;
          ball.vy += ay * sdt;
          const damp = Math.exp(-drag * sdt);
          ball.vx *= damp;
          ball.vy *= damp;
          ball.x += ball.vx * sdt;
          ball.y += ball.vy * sdt;

          if (inSand && Math.hypot(ball.vx, ball.vy) > 65 && Math.random() < 0.22) {
            spawnParticles(ball.x, ball.y, '#e9d399', 1, 35);
          }

          // Collisions: walls, static blocks, moving bumpers
          for (const sg of segs) {
            const res = resolveCircleSegment(ball.x, ball.y, ball.vx, ball.vy, sg[0], sg[1], sg[2], sg[3], 0.8);
            if (res) {
              ball.x = res.x; ball.y = res.y; ball.vx = res.vx; ball.vy = res.vy;
              if (res.hit) { hitSound = true; spawnParticles(res.cx, res.cy, '#fefae0', 4, 70); }
            }
          }
          for (const b of h.blocks) {
            const res = resolveCircleRect(ball.x, ball.y, ball.vx, ball.vy, { x: b[0], y: b[1], w: b[2], h: b[3] }, 0.84);
            if (res) {
              ball.x = res.x; ball.y = res.y; ball.vx = res.vx; ball.vy = res.vy;
              if (res.hit) { hitSound = true; spawnParticles(res.cx, res.cy, '#fefae0', 5, 85); }
            }
          }
          for (const m of h.movers) {
            const mr = getMoverRect(m, subT);
            const res = resolveCircleRect(ball.x, ball.y, ball.vx, ball.vy, mr, 0.96, mr.vx, mr.vy);
            if (res) {
              ball.x = res.x; ball.y = res.y; ball.vx = res.vx; ball.vy = res.vy;
              if (res.hit) { hitSound = true; spawnParticles(res.cx, res.cy, '#e76f51', 7, 110); }
            }
          }

          // Water hazard check
          let splashed = false;
          for (const wt of h.waters) {
            if (ball.x > wt.x + 3 && ball.x < wt.x + wt.w - 3 && ball.y > wt.y + 3 && ball.y < wt.y + wt.h - 3) {
              splashed = true; break;
            }
          }
          if (splashed) {
            ctx.audio.sfx('lose', 'default');
            spawnParticles(ball.x, ball.y, '#90e0ef', 18, 130);
            strokes++; totalStrokes++;
            ball.x = ball.safeX; ball.y = ball.safeY; ball.vx = 0; ball.vy = 0;
            ball.state = 'idle';
            banner = { title: '落水罚杆 +1', sub: '已重置回上一击位置', timer: 1.05 };
            syncHud();
            break;
          }

          // Cup check
          const dCup = dist(ball.x, ball.y, h.cup[0], h.cup[1]);
          const spd = Math.hypot(ball.vx, ball.vy);
          if (dCup < CUP_R) {
            if (spd < 235) {
              ball.state = 'sinking';
              ball.sinkT = 0;
              ball.vx *= 0.2; ball.vy *= 0.2;
              completeHole();
              break;
            } else {
              // Fast lip-out subtle pull
              const ang = Math.atan2(h.cup[1] - ball.y, h.cup[0] - ball.x);
              ball.vx += Math.cos(ang) * 45 * sdt;
              ball.vy += Math.sin(ang) * 45 * sdt;
            }
          }

          // Stop threshold (unless actively on slope)
          if (spd < 9 && ax === 0 && ay === 0) {
            ball.vx = 0; ball.vy = 0; ball.state = 'idle';
          }
        } else if (ball.state === 'idle') {
          // Even idle ball gets nudged if a mover hits it
          for (const m of h.movers) {
            const mr = getMoverRect(m, subT);
            const res = resolveCircleRect(ball.x, ball.y, 0, 0, mr, 0.9, mr.vx, mr.vy);
            if (res) {
              ball.x = res.x; ball.y = res.y; ball.vx = res.vx; ball.vy = res.vy;
              ball.state = 'moving'; hitSound = true;
            }
          }
        }
      }
      if (hitSound) ctx.audio.sfx('rim', 'wood');
    }

    // Pointer Controls: drag backward from ball (or anywhere on canvas)
    function onPointerDown(e) {
      if (finished) { restart(); return; }
      if (ball.state !== 'idle') return;
      const p = screenToWorld(e.clientX, e.clientY);
      dragging = true;
      pointerId = e.pointerId;
      dragCur = p;
      canvas.setPointerCapture?.(e.pointerId);
      canvas.style.cursor = 'grabbing';
    }
    function onPointerMove(e) {
      if (!dragging || e.pointerId !== pointerId) return;
      dragCur = screenToWorld(e.clientX, e.clientY);
    }
    function onPointerUp(e) {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
      canvas.style.cursor = 'grab';
      const dx = ball.x - dragCur.x, dy = ball.y - dragCur.y;
      const pull = clamp(Math.hypot(dx, dy), 0, MAX_PULL);
      if (pull > 10) {
        const power = (pull / MAX_PULL) * MAX_SPEED;
        const ang = Math.atan2(dy, dx);
        shoot(Math.cos(ang) * power, Math.sin(ang) * power);
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) e.preventDefault();
      if (finished && (e.key === ' ' || e.key === 'Enter')) { restart(); return; }
      if (e.key === 'r' || e.key === 'R') { loadHole(holeIdx); return; }
      if (ball.state !== 'idle') return;
      if (e.key === 'ArrowLeft' || e.key === 'a') { keyAim -= 0.09; keyAimVis = 2.5; }
      if (e.key === 'ArrowRight' || e.key === 'd') { keyAim += 0.09; keyAimVis = 2.5; }
      if (e.key === 'ArrowUp' || e.key === 'w') { keyPower = clamp(keyPower + 0.08, 0.15, 1); keyAimVis = 2.5; }
      if (e.key === 'ArrowDown' || e.key === 's') { keyPower = clamp(keyPower - 0.08, 0.15, 1); keyAimVis = 2.5; }
      if (e.key === ' ' || e.key === 'Enter') {
        keyAimVis = 0;
        const spd = keyPower * MAX_SPEED;
        shoot(Math.cos(keyAim) * spd, Math.sin(keyAim) * spd);
      }
    });

    ctx.onResize(() => {
      const s = g.resize();
      g.w = s.w; g.h = s.h;
      updateLayout();
    });

    function drawFacetedTree(x, y, s) {
      c.save();
      c.translate(x, y);
      c.fillStyle = 'rgba(20, 58, 30, 0.22)';
      c.beginPath(); c.ellipse(5, 7, 15 * s, 9 * s, 0, 0, Math.PI * 2); c.fill();
      // Left lit & right shaded facets
      const layers = [[16 * s, '#2d7a47', '#236339'], [11 * s, '#3fa059', '#318448'], [6 * s, '#64c273', '#4ea860']];
      layers.forEach(([r, colL, colR], idx) => {
        const oy = -idx * 3 * s;
        c.fillStyle = colL;
        c.beginPath(); c.moveTo(0, -r + oy); c.lineTo(-r, r * 0.4 + oy); c.lineTo(0, r * 0.85 + oy); c.closePath(); c.fill();
        c.fillStyle = colR;
        c.beginPath(); c.moveTo(0, -r + oy); c.lineTo(r, r * 0.4 + oy); c.lineTo(0, r * 0.85 + oy); c.closePath(); c.fill();
      });
      c.restore();
    }

    function drawLowPolyBlock(x, y, w, h, topCol, sideCol, shadow = true) {
      if (shadow) {
        c.fillStyle = 'rgba(22, 64, 34, 0.22)';
        c.fillRect(x + 5, y + 6, w, h);
      }
      c.fillStyle = sideCol;
      c.fillRect(x, y + 5, w, h);
      c.fillStyle = topCol;
      c.fillRect(x, y, w, h - 4);
      // Facet diagonal highlight
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x, y + h - 4); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(80, 62, 36, 0.28)';
      c.lineWidth = 1.2;
      c.strokeRect(x, y, w, h - 4);
    }

    function drawTrajectoryPreview(vx, vy) {
      const h = getHole();
      const segs = getHoleSegments(h);
      let px = ball.x, py = ball.y, pvx = vx, pvy = vy;
      c.save();
      for (let i = 1; i <= 14; i++) {
        for (let k = 0; k < 2; k++) {
          const dt = 0.014;
          px += pvx * dt; py += pvy * dt;
          pvx *= 0.985; pvy *= 0.985;
          for (const sg of segs) {
            const res = resolveCircleSegment(px, py, pvx, pvy, sg[0], sg[1], sg[2], sg[3], 0.8);
            if (res) { px = res.x; py = res.y; pvx = res.vx; pvy = res.vy; }
          }
          for (const b of h.blocks) {
            const res = resolveCircleRect(px, py, pvx, pvy, { x: b[0], y: b[1], w: b[2], h: b[3] }, 0.84);
            if (res) { px = res.x; py = res.y; pvx = res.vx; pvy = res.vy; }
          }
        }
        const a = 1 - i / 15;
        c.fillStyle = `rgba(254, 250, 224, ${a * 0.92})`;
        c.beginPath(); c.arc(px, py, 2.2 + a * 2.2, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }

    function render() {
      // Full viewport fresh low-poly base
      c.fillStyle = '#3b8d4c';
      c.fillRect(0, 0, cw, ch);

      c.save();
      c.translate(offX, offY);
      c.scale(viewScale, viewScale);

      // Low-poly meadow triangles
      for (const [p0, p1, p2, col] of polyGrid) {
        c.fillStyle = col;
        c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.closePath();
        c.fill();
      }
      for (const fl of flowers) {
        c.fillStyle = fl.col;
        c.beginPath(); c.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2); c.fill();
      }
      // Corner low-poly pine trees
      drawFacetedTree(42, 62, 1.15);
      drawFacetedTree(758, 72, 1.05);
      drawFacetedTree(44, 468, 1.0);
      drawFacetedTree(755, 458, 1.2);
      drawFacetedTree(760, 260, 0.82);

      const h = getHole();
      const polyPath = () => {
        c.beginPath();
        h.poly.forEach((pt, i) => (i === 0 ? c.moveTo(pt[0], pt[1]) : c.lineTo(pt[0], pt[1])));
        c.closePath();
      };

      // Course drop shadow & extruded cream low-poly rim
      c.save();
      c.translate(8, 12);
      polyPath();
      c.fillStyle = 'rgba(18, 56, 29, 0.34)';
      c.fill();
      c.restore();

      c.save();
      c.translate(0, 7);
      polyPath();
      c.fillStyle = '#c4b592';
      c.fill();
      c.lineWidth = 14;
      c.lineJoin = 'round';
      c.strokeStyle = '#c4b592';
      c.stroke();
      c.restore();

      polyPath();
      c.lineWidth = 14;
      c.lineJoin = 'round';
      c.strokeStyle = '#fefae0';
      c.stroke();

      // Clipped manicured green stripes
      c.save();
      polyPath();
      c.clip();
      c.fillStyle = '#52b264';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#4ea860';
      for (let x = -H; x < W + H; x += 36) {
        c.beginPath();
        c.moveTo(x, 0); c.lineTo(x + 18, 0); c.lineTo(x + 18 + H * 0.25, H); c.lineTo(x + H * 0.25, H);
        c.closePath(); c.fill();
      }

      // Slopes with animated flow chevrons
      for (const sl of h.slopes) {
        const ang = Math.atan2(sl.ay, sl.ax);
        const grad = c.createLinearGradient(
          sl.x + sl.w / 2 - Math.cos(ang) * sl.w * 0.5, sl.y + sl.h / 2 - Math.sin(ang) * sl.h * 0.5,
          sl.x + sl.w / 2 + Math.cos(ang) * sl.w * 0.5, sl.y + sl.h / 2 + Math.sin(ang) * sl.h * 0.5
        );
        grad.addColorStop(0, 'rgba(254, 250, 224, 0.24)');
        grad.addColorStop(1, 'rgba(20, 75, 36, 0.24)');
        c.fillStyle = grad;
        c.fillRect(sl.x, sl.y, sl.w, sl.h);
        c.strokeStyle = 'rgba(254, 250, 224, 0.45)';
        c.lineWidth = 2;
        const cx = sl.x + sl.w / 2, cy = sl.y + sl.h / 2;
        const phase = (elapsed * 32) % 26;
        c.save();
        c.translate(cx, cy);
        c.rotate(ang);
        for (let off = -36; off <= 36; off += 26) {
          const ox = off + phase - 13;
          c.beginPath(); c.moveTo(ox - 6, -9); c.lineTo(ox + 4, 0); c.lineTo(ox - 6, 9); c.stroke();
        }
        c.restore();
      }

      // Sand bunkers
      for (const sd of h.sands) {
        c.fillStyle = '#dfc384';
        c.beginPath(); c.ellipse(sd.x, sd.y + 3, sd.rx, sd.ry, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f4e3b2';
        c.beginPath(); c.ellipse(sd.x, sd.y, sd.rx - 3, sd.ry - 3, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(180, 140, 75, 0.35)';
        for (let i = 0; i < 12; i++) {
          const a = i * 2.399, rr = 0.65 * Math.sqrt(i / 12);
          c.fillRect(sd.x + Math.cos(a) * sd.rx * rr, sd.y + Math.sin(a) * sd.ry * rr, 2, 2);
        }
      }

      // Water hazards (low-poly shimmering pool)
      for (const wt of h.waters) {
        c.fillStyle = '#2a9d8f';
        c.fillRect(wt.x, wt.y, wt.w, wt.h);
        c.fillStyle = '#3fb8af';
        c.beginPath(); c.moveTo(wt.x, wt.y); c.lineTo(wt.x + wt.w, wt.y); c.lineTo(wt.x + wt.w * 0.35, wt.y + wt.h); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(254, 250, 224, 0.42)';
        c.lineWidth = 1.6;
        const sh = Math.sin(elapsed * 2.5) * 6;
        for (let ry = wt.y + 20; ry < wt.y + wt.h - 10; ry += 24) {
          c.beginPath();
          c.moveTo(wt.x + 18 + sh, ry);
          c.lineTo(wt.x + 56 + sh, ry);
          c.moveTo(wt.x + wt.w - 68 - sh, ry + 8);
          c.lineTo(wt.x + wt.w - 22 - sh, ry + 8);
          c.stroke();
        }
        c.strokeStyle = '#d7cb9f';
        c.lineWidth = 3;
        c.strokeRect(wt.x, wt.y, wt.w, wt.h);
      }

      // Bevel corner walls
      if (h.bevels) {
        for (const [a, b] of h.bevels) {
          c.strokeStyle = '#e76f51';
          c.lineWidth = 10;
          c.lineCap = 'round';
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        }
      }

      // Tee marker
      c.fillStyle = 'rgba(254, 250, 224, 0.35)';
      c.beginPath(); c.arc(h.start[0], h.start[1], 14, 0, Math.PI * 2); c.fill();

      // Static walls & blocks
      for (const b of h.blocks) drawLowPolyBlock(b[0], b[1], b[2], b[3], '#fefae0', '#c8b994');

      // Moving coral bumpers
      for (const m of h.movers) {
        // Track groove
        c.strokeStyle = 'rgba(25, 65, 36, 0.35)';
        c.lineWidth = 5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(m.x - m.dx, m.y - m.dy);
        c.lineTo(m.x + m.dx, m.y + m.dy);
        c.stroke();
        const mr = getMoverRect(m, elapsed);
        drawLowPolyBlock(mr.x, mr.y, mr.w, mr.h, '#e76f51', '#b6492f');
      }

      // Cup
      c.fillStyle = '#fefae0';
      c.beginPath(); c.arc(h.cup[0], h.cup[1], CUP_R + 2, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#1f2d23';
      c.beginPath(); c.arc(h.cup[0], h.cup[1], CUP_R - 1, 0, Math.PI * 2); c.fill();
      c.restore();

      // Inner border outline crispness
      polyPath();
      c.lineWidth = 2.5;
      c.strokeStyle = '#d6c89e';
      c.stroke();

      // Aiming preview & elastic drag arrow
      if (dragging && ball.state === 'idle') {
        const dx = ball.x - dragCur.x, dy = ball.y - dragCur.y;
        const pull = clamp(Math.hypot(dx, dy), 0, MAX_PULL);
        if (pull > 10) {
          const ratio = pull / MAX_PULL;
          const ang = Math.atan2(dy, dx);
          const spd = ratio * MAX_SPEED;
          drawTrajectoryPreview(Math.cos(ang) * spd, Math.sin(ang) * spd);
          // Pull-back cord
          const px = ball.x - Math.cos(ang) * pull, py = ball.y - Math.sin(ang) * pull;
          const col = ratio < 0.45 ? '#fefae0' : ratio < 0.8 ? '#f4a261' : '#e76f51';
          c.strokeStyle = col;
          c.lineWidth = 3.5;
          c.beginPath(); c.moveTo(ball.x, ball.y); c.lineTo(px, py); c.stroke();
          c.fillStyle = col;
          c.beginPath(); c.arc(px, py, 6, 0, Math.PI * 2); c.fill();
          // Power pill
          c.fillStyle = 'rgba(26, 54, 34, 0.82)';
          c.beginPath(); c.roundRect(ball.x - 28, ball.y - 36, 56, 20, 8); c.fill();
          c.fillStyle = '#fefae0';
          c.font = '700 11px system-ui, sans-serif';
          c.textAlign = 'center';
          c.fillText(`${Math.round(ratio * 100)}%`, ball.x, ball.y - 22);
        }
      } else if (keyAimVis > 0 && ball.state === 'idle') {
        const spd = keyPower * MAX_SPEED;
        drawTrajectoryPreview(Math.cos(keyAim) * spd, Math.sin(keyAim) * spd);
      }

      // Golf Ball
      const scaleBall = ball.state === 'sinking' ? Math.max(0.15, 1 - ball.sinkT * 1.6) : 1;
      c.save();
      c.translate(ball.x, ball.y);
      c.scale(scaleBall, scaleBall);
      c.fillStyle = 'rgba(18, 52, 26, 0.34)';
      c.beginPath(); c.ellipse(2.5, 4, BALL_R, BALL_R * 0.72, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fefae0';
      c.beginPath(); c.arc(0, 0, BALL_R, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(-2.6, -2.6, 3.1, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(80, 90, 75, 0.35)';
      c.lineWidth = 1;
      c.stroke();
      c.restore();

      // Coral low-poly Flagpole (fades slightly when ball approaches cup)
      const flagAlpha = clamp((dist(ball.x, ball.y, h.cup[0], h.cup[1]) - 18) / 48, 0.25, 1);
      c.save();
      c.globalAlpha = flagAlpha;
      const fx = h.cup[0], fy = h.cup[1];
      const wave = Math.sin(elapsed * 4.5) * 4;
      c.strokeStyle = '#fefae0';
      c.lineWidth = 2.8;
      c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 46); c.stroke();
      c.fillStyle = '#e76f51';
      c.beginPath();
      c.moveTo(fx + 1, fy - 45);
      c.lineTo(fx + 27, fy - 37 + wave * 0.6);
      c.lineTo(fx + 1, fy - 27);
      c.closePath();
      c.fill();
      c.fillStyle = '#f4a261';
      c.beginPath();
      c.moveTo(fx + 1, fy - 45);
      c.lineTo(fx + 27, fy - 37 + wave * 0.6);
      c.lineTo(fx + 1, fy - 36);
      c.closePath();
      c.fill();
      c.restore();

      // Particles
      for (const p of particles) {
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillStyle = p.col;
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;

      // Top course card badge
      c.fillStyle = 'rgba(254, 250, 224, 0.92)';
      c.beginPath(); c.roundRect(18, 14, 240, 42, 12); c.fill();
      c.strokeStyle = '#4ea860';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#1e462a';
      c.font = '800 15px system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText(`#${holeIdx + 1} ${h.name}`, 32, 33);
      c.fillStyle = '#e76f51';
      c.font = '700 12px system-ui, sans-serif';
      c.fillText(`标准杆 ${h.par}  ·  当前 ${strokes} 杆`, 32, 49);

      // Right mini hint pill
      c.fillStyle = 'rgba(30, 70, 42, 0.78)';
      c.beginPath(); c.roundRect(W - 232, 16, 214, 34, 10); c.fill();
      c.fillStyle = '#fefae0';
      c.font = '600 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('向后拖拽球体蓄力推杆 · R 重打本洞', W - 125, 37);

      // Hole banner
      if (banner) {
        c.save();
        c.fillStyle = 'rgba(254, 250, 224, 0.96)';
        c.beginPath(); c.roundRect(W / 2 - 145, H / 2 - 44, 290, 88, 16); c.fill();
        c.strokeStyle = '#e76f51';
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = '#e76f51';
        c.font = '900 24px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(banner.title, W / 2, H / 2 - 4);
        c.fillStyle = '#245231';
        c.font = '600 13px system-ui, sans-serif';
        c.fillText(banner.sub, W / 2, H / 2 + 22);
        c.restore();
      }

      // 9-Hole Final Scorecard overlay
      if (finished) {
        c.fillStyle = 'rgba(21, 51, 30, 0.76)';
        c.fillRect(0, 0, W, H);
        c.fillStyle = '#fefae0';
        c.beginPath(); c.roundRect(120, 68, 560, 384, 18); c.fill();
        c.strokeStyle = '#4ea860';
        c.lineWidth = 4;
        c.stroke();

        const diff = totalStrokes - TOTAL_PAR;
        c.fillStyle = '#1e462a';
        c.font = '900 26px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('⛳ 9洞锦标赛完赛计分卡', W / 2, 114);
        c.fillStyle = '#e76f51';
        c.font = '800 17px system-ui, sans-serif';
        c.fillText(`总杆数 ${totalStrokes} / 标准杆 ${TOTAL_PAR} (${formatRelPar(diff)})   ·   总分 ${points}`, W / 2, 146);

        // 9-hole grid
        const gx = 186, gy = 176, cellW = 50;
        c.font = '700 12px system-ui, sans-serif';
        const rowsY = [gy, gy + 36, gy + 72];
        const rowLabels = ['洞号', '标准', '杆数'];
        for (let r = 0; r < 3; r++) {
          c.fillStyle = r === 0 ? '#4ea860' : r === 1 ? '#e9e2c4' : '#ffffff';
          c.fillRect(gx - 46, rowsY[r], cellW * 9 + 46, 34);
          c.strokeStyle = '#cbbd97';
          c.lineWidth = 1;
          c.strokeRect(gx - 46, rowsY[r], cellW * 9 + 46, 34);
          c.fillStyle = r === 0 ? '#fefae0' : '#245231';
          c.fillText(rowLabels[r], gx - 23, rowsY[r] + 22);
        }
        for (let i = 0; i < 9; i++) {
          const cx = gx + i * cellW + cellW / 2;
          const res = holeResults[i] || { par: HOLES[i].par, strokes: '-' };
          c.fillStyle = '#fefae0';
          c.fillText(`#${i + 1}`, cx, rowsY[0] + 22);
          c.fillStyle = '#3b5c42';
          c.fillText(String(res.par), cx, rowsY[1] + 22);
          c.fillStyle = res.strokes <= res.par ? '#2d8a4e' : '#e76f51';
          c.font = '800 14px system-ui, sans-serif';
          c.fillText(String(res.strokes), cx, rowsY[2] + 22);
          c.font = '700 12px system-ui, sans-serif';
        }

        const rank = diff <= -4 ? '🏆 果岭大师' : diff <= 0 ? '🥇 巡回赛冠军' : diff <= 5 ? '🥈 稳健球手' : '⛳ 再接再厉';
        c.fillStyle = '#245231';
        c.font = '800 20px system-ui, sans-serif';
        c.fillText(rank, W / 2, 336);

        c.fillStyle = '#e76f51';
        c.beginPath(); c.roundRect(W / 2 - 96, 368, 192, 46, 12); c.fill();
        c.fillStyle = '#fefae0';
        c.font = '800 16px system-ui, sans-serif';
        c.fillText('点击或按空格再来一轮', W / 2, 397);
      }

      c.restore();
    }

    ctx.raf((dt) => {
      elapsed += dt;
      if (keyAimVis > 0) keyAimVis = Math.max(0, keyAimVis - dt);
      if (banner) {
        banner.timer -= dt;
        if (banner.timer <= 0) banner = null;
      }
      if (ball.state === 'sinking') {
        ball.sinkT += dt;
        const h = getHole();
        ball.x = lerp(ball.x, h.cup[0], clamp(dt * 12, 0, 1));
        ball.y = lerp(ball.y, h.cup[1], clamp(dt * 12, 0, 1));
      } else if (!finished) {
        stepPhysics(dt);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.94; p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      render();
    });

    function restart() {
      sessionId++;
      finished = false;
      keyAimVis = 0;
      totalStrokes = 0;
      points = 0;
      holeResults = [];
      banner = null;
      particles = [];
      ctx.reportScore(0);
      ctx.reportState('playing');
      loadHole(0);
    }

    restart();
    return {
      restart,
      destroy() {},
    };
  },
};
