// g035 — 马克笔画线接球 (Whiteboard Gravity Draw)
// 彩色马克笔白板：蓝笔滑道、红笔弹床、绿笔加速带，8关手绘重力物理益智解谜

export default {
  id: 'g035',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:#e2e8f0;user-select:none;touch-action:none;font-family:"Comic Sans MS","Chalkboard SE","PingFang SC","Microsoft YaHei",sans-serif;';

    const hi = ctx.utils.createHiDPICanvas(container);
    let { canvas, ctx: g, w, h } = hi;
    const { clamp, dist } = ctx.utils;

    // Logical whiteboard playfield (with bottom marker tray UI overlaid neatly)
    const VW = 900, VH = 560;
    const BOARD_X = 18, BOARD_Y = 16, BOARD_W = 864, BOARD_H = 472;
    const BALL_R = 13;

    const TOOLS = {
      blue: { name: '蓝笔滑道', color: '#0ea5e9', width: 7, rest: 0.34, boost: 0, bounceKick: 0 },
      red: { name: '红笔弹床', color: '#f43f5e', width: 8, rest: 0.96, boost: 0, bounceKick: 320 },
      green: { name: '绿笔加速', color: '#10b981', width: 7.5, rest: 0.28, boost: 460, bounceKick: 0 },
    };

    const LEVELS = [
      {
        title: '第1关 · 初试牛刀',
        hint: '用蓝笔画一条斜坡，把彩球顺着星星导入篮筐！',
        ink: 720,
        spawns: [{ x: 155, y: 82, delay: 0, color: '#0ea5e9' }],
        goal: { x: 745, y: 428, w: 76, h: 48 },
        stars: [{ x: 320, y: 215 }, { x: 495, y: 292 }, { x: 645, y: 365 }],
        walls: [],
        hazards: [],
        spinners: [],
      },
      {
        title: '第2关 · 弹床越墙',
        hint: '切换红笔画出弹力床，让弹珠一跃翻过中间高墙！',
        ink: 780,
        spawns: [{ x: 170, y: 82, delay: 0, color: '#f43f5e' }],
        goal: { x: 740, y: 422, w: 76, h: 48 },
        stars: [{ x: 295, y: 330 }, { x: 458, y: 175 }, { x: 640, y: 280 }],
        walls: [[458, 225, 458, 488]],
        hazards: [],
        spinners: [],
      },
      {
        title: '第3关 · 加速飞跃',
        hint: '用绿笔向右上画加速滑道，助彩球飞越红色禁区！',
        ink: 800,
        spawns: [{ x: 135, y: 92, delay: 0, color: '#0ea5e9' }],
        goal: { x: 752, y: 295, w: 76, h: 48 },
        stars: [{ x: 265, y: 300 }, { x: 470, y: 220 }, { x: 645, y: 215 }],
        walls: [[690, 348, 820, 348]],
        hazards: [{ x: 350, y: 454, w: 280, h: 24 }],
        spinners: [],
      },
      {
        title: '第4关 · 折返迷宫',
        hint: '巧用斜坡与反弹，让彩球沿 Z 字路线穿过两层隔板！',
        ink: 900,
        spawns: [{ x: 740, y: 78, delay: 0, color: '#f59e0b' }],
        goal: { x: 735, y: 432, w: 76, h: 48 },
        stars: [{ x: 520, y: 168 }, { x: 190, y: 265 }, { x: 465, y: 368 }],
        walls: [[260, 210, 882, 210], [18, 338, 620, 338]],
        hazards: [],
        spinners: [],
      },
      {
        title: '第5关 · 危险橡皮',
        hint: '避开红色危险区，把彩球安全护送至右下篮筐！',
        ink: 880,
        spawns: [{ x: 150, y: 78, delay: 0, color: '#0ea5e9' }],
        goal: { x: 755, y: 425, w: 76, h: 48 },
        stars: [{ x: 345, y: 165 }, { x: 465, y: 325 }, { x: 655, y: 305 }],
        walls: [[540, 120, 540, 275]],
        hazards: [{ x: 295, y: 262, w: 120, h: 26 }, { x: 480, y: 452, w: 150, h: 24 }],
        spinners: [],
      },
      {
        title: '第6关 · 双球汇流',
        hint: '两颗彩球从两侧同时落下，画一对导流斜坡汇入中央篮筐！',
        ink: 940,
        spawns: [
          { x: 135, y: 80, delay: 0, color: '#0ea5e9' },
          { x: 765, y: 80, delay: 0.25, color: '#f43f5e' },
        ],
        goal: { x: 450, y: 426, w: 86, h: 48 },
        stars: [{ x: 265, y: 255 }, { x: 635, y: 255 }, { x: 450, y: 335 }],
        walls: [[340, 180, 560, 180]],
        hazards: [{ x: 18, y: 454, w: 180, h: 24 }, { x: 702, y: 454, w: 180, h: 24 }],
        spinners: [],
      },
      {
        title: '第7关 · 旋转风车',
        hint: '绕开或借力中央旋转风车，用红/绿笔送球入筐！',
        ink: 960,
        spawns: [{ x: 145, y: 82, delay: 0, color: '#8b5cf6' }],
        goal: { x: 755, y: 375, w: 76, h: 48 },
        stars: [{ x: 300, y: 225 }, { x: 465, y: 130 }, { x: 650, y: 250 }],
        walls: [[670, 428, 845, 428]],
        hazards: [{ x: 370, y: 454, w: 220, h: 24 }],
        spinners: [{ x: 455, y: 285, len: 82, speed: 1.55, angle: 0 }],
      },
      {
        title: '第8关 · 三球大满贯',
        hint: '终极挑战！依次引导三颗彩球穿越机关，全部入筐！',
        ink: 1080,
        spawns: [
          { x: 140, y: 76, delay: 0, color: '#0ea5e9' },
          { x: 140, y: 76, delay: 0.9, color: '#f43f5e' },
          { x: 140, y: 76, delay: 1.8, color: '#10b981' },
        ],
        goal: { x: 756, y: 416, w: 84, h: 48 },
        stars: [{ x: 325, y: 185 }, { x: 525, y: 165 }, { x: 640, y: 318 }],
        walls: [[390, 260, 390, 488], [620, 120, 620, 250]],
        hazards: [{ x: 170, y: 454, w: 165, h: 24 }, { x: 445, y: 454, w: 155, h: 24 }],
        spinners: [{ x: 505, y: 295, len: 68, speed: -1.8, angle: 0.4 }],
      },
    ];

    // State
    let levelIdx = 0;
    let levelStars = Array(LEVELS.length).fill(0);
    let levelScores = Array(LEVELS.length).fill(0);
    let tool = 'blue'; // 'blue' | 'red' | 'green' | 'eraser'
    let strokes = []; // { kind, pts: [{x,y}], flash: 0 }
    let activeStroke = null;
    let erasing = false;
    let simState = 'draw'; // 'draw' | 'running' | 'won' | 'failed'
    let balls = [];
    let spawnQueue = [];
    let stars = [];
    let spinners = [];
    let inkUsed = 0;
    let runTime = 0, caughtCount = 0, goalWobble = 0;
    let particles = [];
    let banner = '', bannerTimer = 0;
    let layout = { ox: 0, oy: 0, scale: 1 };

    // Bottom Marker Tray UI (whiteboard aluminum ledge)
    const tray = document.createElement('div');
    tray.style.cssText = 'position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;padding:6px 12px;background:linear-gradient(180deg,#f8fafc,#cbd5e1);border:1.5px solid #94a3b8;border-radius:12px;box-shadow:0 4px 14px rgba(15,23,42,0.18);z-index:10;font-size:12px;color:#0f172a;';
    container.appendChild(tray);

    const mkBtn = (label, bg, fg, onClick) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `cursor:pointer;border:2px solid transparent;border-radius:8px;padding:4px 10px;font-weight:700;font-size:12px;font-family:inherit;background:${bg};color:${fg};transition:transform .1s,box-shadow .12s;white-space:nowrap;`;
      b.onclick = () => { onClick(); ctx.audio.sfx('click', 'paper'); };
      return b;
    };

    const toolBtns = {
      blue: mkBtn('✎ 蓝笔滑道', '#e0f2fe', '#0369a1', () => selectTool('blue')),
      red: mkBtn('✎ 红笔弹床', '#ffe4e6', '#be123c', () => selectTool('red')),
      green: mkBtn('✎ 绿笔加速', '#d1fae5', '#047857', () => selectTool('green')),
      eraser: mkBtn('⌫ 橡皮擦', '#f1f5f9', '#475569', () => selectTool('eraser')),
    };
    const undoBtn = mkBtn('撤销', '#ffffff', '#334155', () => undoStroke());
    const clearBtn = mkBtn('清屏', '#ffffff', '#334155', () => clearStrokes());
    const runBtn = mkBtn('▶ 释放弹珠', '#0ea5e9', '#ffffff', () => toggleRun());
    const prevBtn = mkBtn('◀', '#ffffff', '#334155', () => loadLevel((levelIdx + LEVELS.length - 1) % LEVELS.length));
    const nextBtn = mkBtn('▶', '#ffffff', '#334155', () => loadLevel((levelIdx + 1) % LEVELS.length));

    tray.append(toolBtns.blue, toolBtns.red, toolBtns.green, toolBtns.eraser, undoBtn, clearBtn, runBtn, prevBtn, nextBtn);

    function selectTool(t) {
      tool = t;
      for (const [k, btn] of Object.entries(toolBtns)) {
        const active = k === t;
        btn.style.borderColor = active ? '#0f172a' : 'transparent';
        btn.style.transform = active ? 'translateY(-2px)' : 'none';
        btn.style.boxShadow = active ? '0 3px 8px rgba(15,23,42,0.22)' : 'none';
      }
    }

    function computeLayout() {
      const topPad = 6, botPad = 56, sidePad = 8;
      const scale = Math.min((w - sidePad * 2) / VW, (h - topPad - botPad) / (VH - 48));
      layout = {
        scale,
        ox: (w - VW * scale) * 0.5,
        oy: topPad + Math.max(0, (h - topPad - botPad - (VH - 48) * scale) * 0.5),
      };
    }

    function toBoard(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - layout.ox) / layout.scale,
        y: (clientY - rect.top - layout.oy) / layout.scale,
      };
    }

    function recalcInk() {
      let total = 0;
      for (const st of strokes) {
        for (let i = 1; i < st.pts.length; i++) {
          total += dist(st.pts[i - 1].x, st.pts[i - 1].y, st.pts[i].x, st.pts[i].y);
        }
      }
      inkUsed = total;
    }

    function totalScore() {
      return levelScores.reduce((a, b) => a + b, 0);
    }

    function updateHud() {
      const lv = LEVELS[levelIdx];
      const inkPct = Math.max(0, Math.round((1 - inkUsed / lv.ink) * 100));
      const totalSt = levelStars.reduce((a, b) => a + b, 0);
      ctx.setHudInfo(`${lv.title} · 墨水 ${inkPct}% · 收集 ★${totalSt}/${LEVELS.length * 3} · 总分 ${totalScore()}`);
      runBtn.textContent = simState === 'running' ? '↺ 重置试画' : '▶ 释放弹珠';
      runBtn.style.background = simState === 'running' ? '#f43f5e' : '#0ea5e9';
    }

    function showBanner(msg, dur = 2.2) {
      banner = msg;
      bannerTimer = dur;
    }

    function spawnSparks(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 55 + Math.random() * 145;
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2.2 + Math.random() * 2.5, color, life: 0.4 + Math.random() * 0.25, max: 0.65 });
      }
    }

    function resetSimulation(keepLines = true) {
      const lv = LEVELS[levelIdx];
      simState = 'draw';
      balls = [];
      spawnQueue = lv.spawns.map((s) => ({ ...s, spawned: false }));
      stars = lv.stars.map((s) => ({ ...s, collected: false }));
      spinners = lv.spinners.map((sp) => ({ ...sp }));
      runTime = 0;
      caughtCount = 0;
      if (!keepLines) {
        strokes = [];
        recalcInk();
      }
      updateHud();
    }

    function loadLevel(idx) {
      levelIdx = clamp(idx, 0, LEVELS.length - 1);
      strokes = [];
      recalcInk();
      resetSimulation(true);
      showBanner(LEVELS[levelIdx].hint, 3.0);
      updateHud();
    }

    function undoStroke() {
      if (simState === 'running') resetSimulation(true);
      if (strokes.length > 0) {
        strokes.pop();
        recalcInk();
        updateHud();
      }
    }

    function clearStrokes() {
      strokes = [];
      recalcInk();
      resetSimulation(true);
      updateHud();
    }

    function toggleRun() {
      if (simState === 'running' || simState === 'failed') {
        resetSimulation(true);
      } else if (simState === 'won') {
        loadLevel((levelIdx + 1) % LEVELS.length);
      } else {
        resetSimulation(true);
        simState = 'running';
        updateHud();
        ctx.audio.sfx('jump', 'paper');
      }
    }

    // Circle vs Capsule segment collision with marker surface properties
    function collideCapsule(ball, x1, y1, x2, y2, radius, rest, bounceKick, boost, onHit) {
      const dx = x2 - x1, dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1e-5) return false;
      const t = clamp(((ball.x - x1) * dx + (ball.y - y1) * dy) / lenSq, 0, 1);
      const cx = x1 + dx * t, cy = y1 + dy * t;
      const nx = ball.x - cx, ny = ball.y - cy;
      const d = Math.hypot(nx, ny);
      const minD = BALL_R + radius;
      if (d < minD && d > 1e-5) {
        const ux = nx / d, uy = ny / d;
        ball.x += ux * (minD - d + 0.25);
        ball.y += uy * (minD - d + 0.25);
        const vn = ball.vx * ux + ball.vy * uy;
        if (vn < 0) {
          const j = -(1 + rest) * vn;
          ball.vx += ux * j;
          ball.vy += uy * j;
          if (bounceKick > 0) {
            const sp = Math.hypot(ball.vx, ball.vy);
            if (sp < bounceKick + 120) {
              ball.vx += ux * bounceKick * 0.72;
              ball.vy += uy * bounceKick * 0.72 - 90;
            }
          }
          if (onHit && Math.abs(vn) > 35) onHit(cx, cy, Math.abs(vn));
        }
        // Tangential acceleration along green marker drawing direction
        if (boost > 0) {
          const len = Math.sqrt(lenSq);
          const tx = dx / len, ty = dy / len;
          ball.vx += tx * boost * 0.045;
          ball.vy += ty * boost * 0.045;
        }
        return true;
      }
      return false;
    }

    function stepPhysics(dt) {
      const lv = LEVELS[levelIdx];
      runTime += dt;

      // Release queued marbles on schedule
      for (const sp of spawnQueue) {
        if (!sp.spawned && runTime >= sp.delay) {
          sp.spawned = true;
          balls.push({ x: sp.x, y: sp.y, vx: 0, vy: 20, color: sp.color, alive: true, caught: false, trail: [] });
          spawnSparks(sp.x, sp.y, sp.color, 8);
          ctx.audio.playTone(540, 0.07, 'sine', 0.22, 360);
        }
      }

      const SUB = 8;
      const hdt = dt / SUB;
      const GRAV = 740;
      const gGoal = lv.goal;

      // Basket rim & wall segments (open top, catches ball inside)
      const gL = gGoal.x - gGoal.w * 0.5, gR = gGoal.x + gGoal.w * 0.5;
      const gT = gGoal.y - gGoal.h * 0.5, gB = gGoal.y + gGoal.h * 0.5;
      const basketWalls = [
        [gL, gT, gL + 6, gB],
        [gR, gT, gR - 6, gB],
        [gL + 6, gB, gR - 6, gB],
      ];

      for (let s = 0; s < SUB; s++) {
        // Rotate spinners
        for (const sp of spinners) sp.angle += sp.speed * hdt;

        for (const b of balls) {
          if (!b.alive || b.caught) continue;
          b.vy += GRAV * hdt;
          b.vx *= 0.9992;
          b.vy *= 0.9992;

          // Clamp max speed
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > 1050) {
            b.vx = (b.vx / spd) * 1050;
            b.vy = (b.vy / spd) * 1050;
          }

          b.x += b.vx * hdt;
          b.y += b.vy * hdt;

          // Whiteboard outer borders (left, right, top bounce; bottom drains)
          if (b.x < BOARD_X + BALL_R) { b.x = BOARD_X + BALL_R; b.vx = Math.abs(b.vx) * 0.65; }
          if (b.x > BOARD_X + BOARD_W - BALL_R) { b.x = BOARD_X + BOARD_W - BALL_R; b.vx = -Math.abs(b.vx) * 0.65; }
          if (b.y < BOARD_Y + BALL_R) { b.y = BOARD_Y + BALL_R; b.vy = Math.abs(b.vy) * 0.55; }

          // Static black-marker level walls
          for (const wSeg of lv.walls) {
            collideCapsule(b, wSeg[0], wSeg[1], wSeg[2], wSeg[3], 4.5, 0.55, 0, 0);
          }

          // Rotating pinwheel blades
          for (const sp of spinners) {
            for (let k = 0; k < 2; k++) {
              const a = sp.angle + k * Math.PI * 0.5;
              const x1 = sp.x - Math.cos(a) * sp.len, y1 = sp.y - Math.sin(a) * sp.len;
              const x2 = sp.x + Math.cos(a) * sp.len, y2 = sp.y + Math.sin(a) * sp.len;
              const hit = collideCapsule(b, x1, y1, x2, y2, 5, 0.72, 90, 0);
              if (hit) {
                // Add slight rotational push
                const rx = b.x - sp.x, ry = b.y - sp.y;
                b.vx += -ry * sp.speed * 0.25;
                b.vy += rx * sp.speed * 0.25;
              }
            }
          }

          // Basket sides & bottom
          for (const bw of basketWalls) {
            collideCapsule(b, bw[0], bw[1], bw[2], bw[3], 3.5, 0.3, 0, 0);
          }

          // Player-drawn marker strokes
          for (const st of strokes) {
            const spec = TOOLS[st.kind];
            for (let i = 1; i < st.pts.length; i++) {
              const p1 = st.pts[i - 1], p2 = st.pts[i];
              collideCapsule(b, p1.x, p1.y, p2.x, p2.y, spec.width * 0.5, spec.rest, spec.bounceKick, spec.boost, (hx, hy) => {
                st.flash = 1;
                if (st.kind === 'red') {
                  spawnSparks(hx, hy, '#f43f5e', 7);
                  ctx.audio.playTone(310, 0.11, 'sine', 0.28, 690);
                } else if (st.kind === 'green') {
                  spawnSparks(hx, hy, '#10b981', 5);
                  ctx.audio.playTone(620, 0.06, 'triangle', 0.16, 860);
                }
              });
            }
          }

          // Collect Stars
          for (const st of stars) {
            if (!st.collected && dist(b.x, b.y, st.x, st.y) < BALL_R + 16) {
              st.collected = true;
              spawnSparks(st.x, st.y, '#f59e0b', 14);
              ctx.audio.sfx('coin', 'paper');
            }
          }

          // Red Hazard Zones
          for (const hz of lv.hazards) {
            if (b.x + BALL_R > hz.x && b.x - BALL_R < hz.x + hz.w && b.y + BALL_R > hz.y && b.y - BALL_R < hz.y + hz.h) {
              b.alive = false;
              spawnSparks(b.x, b.y, '#f43f5e', 16);
              ctx.audio.sfx('lose', 'paper');
              simState = 'failed';
              showBanner('彩球触碰红色禁区！点击“重置试画”修改线条', 2.4);
              updateHud();
              return;
            }
          }

          // Check Goal Basket Capture
          if (b.x > gL + 8 && b.x < gR - 8 && b.y > gT + 6 && b.y < gB - 4) {
            b.caught = true;
            b.vx *= 0.2; b.vy *= 0.2;
            caughtCount++;
            goalWobble = 1;
            spawnSparks(gGoal.x, gGoal.y, b.color, 18);
            ctx.audio.sfx('score', 'paper');

            if (caughtCount >= lv.spawns.length) {
              const starCnt = stars.filter((st) => st.collected).length;
              const inkBonus = Math.round(Math.max(0, 1 - inkUsed / lv.ink) * 300);
              const lvScore = 400 + starCnt * 200 + inkBonus;
              levelStars[levelIdx] = Math.max(levelStars[levelIdx], starCnt);
              levelScores[levelIdx] = Math.max(levelScores[levelIdx], lvScore);
              ctx.reportScore(totalScore());
              if (levelScores.every((s) => s > 0)) ctx.reportState('won');
              ctx.audio.sfx('win', 'paper');
              simState = 'won';
              showBanner(`过关成功！获得 ${'★'.repeat(starCnt)}${'☆'.repeat(3 - starCnt)} (+${lvScore}分)`, 3.2);
              updateHud();
              return;
            }
          }

          // Fell below whiteboard
          if (b.y > BOARD_Y + BOARD_H + 26) {
            b.alive = false;
            simState = 'failed';
            ctx.audio.sfx('error', 'paper');
            showBanner('彩球掉落板外！点击“重置试画”调整线条即可', 2.2);
            updateHud();
            return;
          }
        }
      }

      // Update ball trails
      for (const b of balls) {
        if (!b.alive) continue;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 10) b.trail.shift();
      }
    }

    function drawStar(x, y, r, filled) {
      g.save();
      g.translate(x, y);
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.45;
        const a = (i * Math.PI) / 5 - Math.PI * 0.5;
        if (i === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      g.closePath();
      g.fillStyle = filled ? '#facc15' : 'rgba(250,204,21,0.16)';
      g.strokeStyle = '#d97706';
      g.lineWidth = 2;
      g.fill();
      g.stroke();
      g.restore();
    }

    function render(t) {
      const lv = LEVELS[levelIdx];

      // Classroom wall backdrop
      g.fillStyle = '#e2e8f0';
      g.fillRect(0, 0, w, h);

      g.save();
      g.translate(layout.ox, layout.oy);
      g.scale(layout.scale, layout.scale);

      // Aluminum Whiteboard Frame & Drop Shadow
      g.fillStyle = 'rgba(15,23,42,0.14)';
      g.beginPath(); g.roundRect(BOARD_X - 4, BOARD_Y + 4, BOARD_W + 14, BOARD_H + 14, 14); g.fill();

      const frameGrad = g.createLinearGradient(0, BOARD_Y - 8, 0, BOARD_Y + BOARD_H + 8);
      frameGrad.addColorStop(0, '#cbd5e1');
      frameGrad.addColorStop(0.5, '#94a3b8');
      frameGrad.addColorStop(1, '#64748b');
      g.fillStyle = frameGrad;
      g.beginPath(); g.roundRect(BOARD_X - 8, BOARD_Y - 8, BOARD_W + 16, BOARD_H + 16, 12); g.fill();

      // Glossy White Dry-Erase Surface
      g.save();
      g.beginPath(); g.roundRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H, 6); g.clip();
      g.fillStyle = '#ffffff';
      g.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);

      // Subtle glossy sheen & dry-erase dot grid
      const sheen = g.createLinearGradient(BOARD_X, BOARD_Y, BOARD_X + BOARD_W, BOARD_Y + BOARD_H);
      sheen.addColorStop(0, 'rgba(14,165,233,0.03)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(244,63,94,0.03)');
      g.fillStyle = sheen;
      g.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);

      g.fillStyle = 'rgba(148,163,184,0.32)';
      for (let gx = BOARD_X + 24; gx < BOARD_X + BOARD_W; gx += 28) {
        for (let gy = BOARD_Y + 24; gy < BOARD_Y + BOARD_H; gy += 28) {
          g.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      // Top-left handwritten level header + ink gauge on whiteboard
      g.fillStyle = '#334155';
      g.font = 'bold 15px sans-serif';
      g.textAlign = 'left';
      g.fillText(`${lv.title}  (${levelIdx + 1}/${LEVELS.length})`, BOARD_X + 14, BOARD_Y + 24);

      const inkRatio = clamp(1 - inkUsed / lv.ink, 0, 1);
      g.fillStyle = '#e2e8f0';
      g.beginPath(); g.roundRect(BOARD_X + BOARD_W - 166, BOARD_Y + 12, 150, 12, 6); g.fill();
      g.fillStyle = inkRatio > 0.25 ? '#0ea5e9' : '#f43f5e';
      g.beginPath(); g.roundRect(BOARD_X + BOARD_W - 166, BOARD_Y + 12, 150 * inkRatio, 12, 6); g.fill();
      g.fillStyle = '#475569';
      g.font = 'bold 11px sans-serif';
      g.textAlign = 'right';
      g.fillText(`墨水 ${Math.round(inkRatio * 100)}%`, BOARD_X + BOARD_W - 174, BOARD_Y + 22);

      // Static black-marker walls
      g.lineCap = 'round';
      for (const seg of lv.walls) {
        g.strokeStyle = 'rgba(15,23,42,0.16)';
        g.lineWidth = 11;
        g.beginPath(); g.moveTo(seg[0], seg[1] + 2); g.lineTo(seg[2], seg[3] + 2); g.stroke();
        g.strokeStyle = '#1e293b';
        g.lineWidth = 8.5;
        g.beginPath(); g.moveTo(seg[0], seg[1]); g.lineTo(seg[2], seg[3]); g.stroke();
      }

      // Red-marker Hazard Zones
      for (const hz of lv.hazards) {
        g.save();
        g.fillStyle = 'rgba(244,63,94,0.16)';
        g.strokeStyle = '#f43f5e';
        g.lineWidth = 2.5;
        g.beginPath(); g.roundRect(hz.x, hz.y, hz.w, hz.h, 6); g.fill(); g.stroke();
        // Diagonal warning stripes
        g.beginPath(); g.roundRect(hz.x, hz.y, hz.w, hz.h, 6); g.clip();
        g.strokeStyle = 'rgba(244,63,94,0.55)';
        g.lineWidth = 3;
        for (let sx = hz.x - 20; sx < hz.x + hz.w + 20; sx += 14) {
          g.beginPath(); g.moveTo(sx, hz.y + hz.h); g.lineTo(sx + 16, hz.y); g.stroke();
        }
        g.restore();
      }

      // Rotating Pinwheels
      for (const sp of spinners) {
        g.save();
        g.translate(sp.x, sp.y);
        g.rotate(sp.angle);
        g.strokeStyle = '#475569';
        g.lineWidth = 9;
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(-sp.len, 0); g.lineTo(sp.len, 0); g.stroke();
        g.beginPath(); g.moveTo(0, -sp.len); g.lineTo(0, sp.len); g.stroke();
        g.fillStyle = '#0ea5e9';
        g.strokeStyle = '#1e293b';
        g.lineWidth = 2.5;
        g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.fill(); g.stroke();
        g.restore();
      }

      // Ball Dispensers (clickable to launch!)
      for (const sp of lv.spawns) {
        g.save();
        g.fillStyle = '#f8fafc';
        g.strokeStyle = sp.color;
        g.lineWidth = 3;
        g.beginPath(); g.roundRect(sp.x - 20, sp.y - 30, 40, 26, 8); g.fill(); g.stroke();
        // Preview marble sitting inside dispenser before release
        if (simState === 'draw') {
          const pulse = Math.sin(t * 5) * 2;
          g.fillStyle = sp.color;
          g.beginPath(); g.arc(sp.x, sp.y + pulse, BALL_R, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.6)';
          g.beginPath(); g.arc(sp.x - 4, sp.y - 4 + pulse, 4, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = '#64748b';
        g.font = 'bold 10px sans-serif';
        g.textAlign = 'center';
        g.fillText('起点', sp.x, sp.y - 14);
        g.restore();
      }

      // Goal Basket (sketch-style hoop & wobbling net)
      const gl = lv.goal;
      g.save();
      g.translate(gl.x, gl.y);
      g.rotate(Math.sin(t * 24) * goalWobble * 0.08);
      const hw = gl.w * 0.5, hh = gl.h * 0.5;
      // Net mesh
      g.fillStyle = 'rgba(14,165,233,0.12)';
      g.beginPath();
      g.moveTo(-hw, -hh); g.lineTo(-hw + 6, hh); g.lineTo(hw - 6, hh); g.lineTo(hw, -hh);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(14,165,233,0.5)';
      g.lineWidth = 1.6;
      for (let nx = -hw + 12; nx < hw - 8; nx += 12) {
        g.beginPath(); g.moveTo(nx, -hh); g.lineTo(nx * 0.85, hh); g.stroke();
      }
      g.beginPath(); g.moveTo(-hw + 3, 0); g.lineTo(hw - 3, 0); g.stroke();
      // Basket rim & bold marker outline
      g.strokeStyle = '#f43f5e';
      g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(-hw, -hh); g.lineTo(-hw + 6, hh); g.lineTo(hw - 6, hh); g.lineTo(hw, -hh);
      g.stroke();
      g.strokeStyle = '#0ea5e9';
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(-hw - 5, -hh); g.lineTo(hw + 5, -hh); g.stroke();
      g.fillStyle = '#f43f5e';
      g.font = 'bold 11px sans-serif';
      g.textAlign = 'center';
      g.fillText(`篮筐 ${caughtCount}/${lv.spawns.length}`, 0, hh + 15);
      g.restore();

      // Collectible Star Stickers
      for (const st of stars) {
        if (!st.collected) {
          drawStar(st.x, st.y + Math.sin(t * 3.5 + st.x * 0.05) * 3, 14, true);
        }
      }

      // Player-Drawn Dry-Erase Marker Strokes
      for (const st of strokes) {
        if (st.pts.length < 2) continue;
        const spec = TOOLS[st.kind];
        g.save();
        g.lineCap = 'round';
        g.lineJoin = 'round';
        // Subtle marker halo
        g.strokeStyle = st.flash > 0.05 ? '#facc15' : spec.color;
        g.globalAlpha = 0.22 + st.flash * 0.35;
        g.lineWidth = spec.width + 6;
        g.beginPath();
        g.moveTo(st.pts[0].x, st.pts[0].y);
        for (let i = 1; i < st.pts.length; i++) g.lineTo(st.pts[i].x, st.pts[i].y);
        g.stroke();

        // Crisp marker core ink
        g.globalAlpha = 0.94;
        g.strokeStyle = spec.color;
        g.lineWidth = spec.width;
        g.stroke();

        // Directional chevron ticks on green boost tracks
        if (st.kind === 'green') {
          g.strokeStyle = '#ffffff';
          g.lineWidth = 2;
          for (let i = 2; i < st.pts.length; i += 3) {
            const p1 = st.pts[i - 1], p2 = st.pts[i];
            const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            g.save();
            g.translate((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5);
            g.rotate(ang);
            g.beginPath(); g.moveTo(-4, -3); g.lineTo(2, 0); g.lineTo(-4, 3); g.stroke();
            g.restore();
          }
        }
        g.restore();
      }

      // Active Rolling Marbles & Trails
      for (const b of balls) {
        if (!b.alive) continue;
        for (let i = 0; i < b.trail.length; i++) {
          const tr = b.trail[i];
          g.globalAlpha = (i / b.trail.length) * 0.28;
          g.fillStyle = b.color;
          g.beginPath(); g.arc(tr.x, tr.y, BALL_R * (0.4 + 0.5 * (i / b.trail.length)), 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
        const grad = g.createRadialGradient(b.x - 4, b.y - 4, 2, b.x, b.y, BALL_R);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.35, b.color);
        grad.addColorStop(1, '#0f172a');
        g.fillStyle = grad;
        g.beginPath(); g.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); g.fill();
      }

      // Particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.max, 0, 1);
        g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;

      // Floating Whiteboard Sticky Note Banner
      if (bannerTimer > 0) {
        g.save();
        g.globalAlpha = clamp(bannerTimer * 1.4, 0, 1);
        g.fillStyle = '#fef9c3';
        g.strokeStyle = '#eab308';
        g.lineWidth = 2;
        g.beginPath(); g.roundRect(VW * 0.5 - 235, BOARD_Y + 34, 470, 34, 8); g.fill(); g.stroke();
        g.fillStyle = '#713f12';
        g.font = 'bold 13px sans-serif';
        g.textAlign = 'center';
        g.fillText(banner, VW * 0.5, BOARD_Y + 56);
        g.restore();
      }

      // Level Clear Overlay on Whiteboard
      if (simState === 'won') {
        g.fillStyle = 'rgba(255,255,255,0.82)';
        g.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
        g.fillStyle = '#ffffff';
        g.strokeStyle = '#0ea5e9';
        g.lineWidth = 3;
        g.beginPath(); g.roundRect(VW * 0.5 - 175, 130, 350, 215, 16); g.fill(); g.stroke();
        g.textAlign = 'center';
        g.fillStyle = '#0ea5e9';
        g.font = 'bold 26px sans-serif';
        g.fillText(levelIdx === LEVELS.length - 1 ? '全部 8 关大满贯！' : '妙笔过关！', VW * 0.5, 178);
        const gotStars = stars.filter((s) => s.collected).length;
        for (let i = 0; i < 3; i++) {
          drawStar(VW * 0.5 + (i - 1) * 44, 222, 17, i < gotStars);
        }
        g.fillStyle = '#334155';
        g.font = 'bold 15px sans-serif';
        g.fillText(`本关得分 ${levelScores[levelIdx]} · 累计总分 ${totalScore()}`, VW * 0.5, 268);
        g.fillStyle = '#f43f5e';
        g.beginPath(); g.roundRect(VW * 0.5 - 92, 286, 184, 40, 10); g.fill();
        g.fillStyle = '#ffffff';
        g.font = 'bold 15px sans-serif';
        g.fillText(levelIdx === LEVELS.length - 1 ? '从头再玩' : '下一关 → (空格)', VW * 0.5, 311);
      }

      g.restore(); // end whiteboard clip

      // Corner screws on aluminum frame
      g.fillStyle = '#475569';
      for (const [sx, sy] of [[BOARD_X - 3, BOARD_Y - 3], [BOARD_X + BOARD_W + 3, BOARD_Y - 3], [BOARD_X - 3, BOARD_Y + BOARD_H + 3], [BOARD_X + BOARD_W + 3, BOARD_Y + BOARD_H + 3]]) {
        g.beginPath(); g.arc(sx, sy, 3, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }

    function eraseAt(pt) {
      let removed = false;
      for (let i = strokes.length - 1; i >= 0; i--) {
        if (strokes[i].pts.some((p) => dist(p.x, p.y, pt.x, pt.y) < 18)) {
          spawnSparks(pt.x, pt.y, '#94a3b8', 5);
          strokes.splice(i, 1);
          removed = true;
        }
      }
      if (removed) {
        recalcInk();
        updateHud();
        ctx.audio.playNoise(0.03, 0.12, 1600, 4800);
      }
    }

    // Input: Draw Marker Strokes, Right-Click Erase, Click Dispenser to Release
    const onContext = (e) => e.preventDefault();
    const onPointerDown = (e) => {
      const pt = toBoard(e.clientX, e.clientY);
      if (simState === 'won') {
        loadLevel((levelIdx + 1) % LEVELS.length);
        return;
      }
      if (pt.x < BOARD_X || pt.x > BOARD_X + BOARD_W || pt.y < BOARD_Y || pt.y > BOARD_Y + BOARD_H) return;

      // Right-click or eraser mode -> erase strokes
      if (e.button === 2 || tool === 'eraser') {
        if (simState === 'running' || simState === 'failed') resetSimulation(true);
        erasing = true;
        eraseAt(pt);
        return;
      }

      // Clicking directly on a dispenser launches the marbles!
      const lv = LEVELS[levelIdx];
      if (simState === 'draw' && lv.spawns.some((sp) => dist(pt.x, pt.y, sp.x, sp.y - 6) < 26)) {
        toggleRun();
        return;
      }

      if (simState === 'running' || simState === 'failed') resetSimulation(true);
      if (inkUsed >= lv.ink) {
        showBanner('墨水已用完！可右键擦除或撤销部分线条', 1.8);
        ctx.audio.sfx('error', 'paper');
        return;
      }

      activeStroke = { kind: tool, pts: [{ x: pt.x, y: pt.y }], flash: 0 };
      strokes.push(activeStroke);
      ctx.audio.playNoise(0.025, 0.08, 2200, 5500);
    };

    const onPointerMove = (e) => {
      const pt = toBoard(e.clientX, e.clientY);
      if (erasing) {
        eraseAt(pt);
        return;
      }
      if (!activeStroke) return;
      const clamped = {
        x: clamp(pt.x, BOARD_X + 4, BOARD_X + BOARD_W - 4),
        y: clamp(pt.y, BOARD_Y + 4, BOARD_Y + BOARD_H - 4),
      };
      const last = activeStroke.pts[activeStroke.pts.length - 1];
      const segLen = dist(last.x, last.y, clamped.x, clamped.y);
      const lv = LEVELS[levelIdx];
      if (segLen >= 8 && inkUsed + segLen <= lv.ink) {
        activeStroke.pts.push(clamped);
        inkUsed += segLen;
        updateHud();
      }
    };

    const onPointerUp = () => {
      if (activeStroke && activeStroke.pts.length < 2) {
        strokes.pop();
      }
      activeStroke = null;
      erasing = false;
    };

    ctx.onKey((e) => {
      if (e.code === 'Space') { e.preventDefault(); toggleRun(); }
      else if (e.code === 'Digit1') selectTool('blue');
      else if (e.code === 'Digit2') selectTool('red');
      else if (e.code === 'Digit3') selectTool('green');
      else if (e.code === 'KeyE') selectTool('eraser');
      else if (e.code === 'KeyZ') undoStroke();
      else if (e.code === 'KeyC') clearStrokes();
    });

    canvas.addEventListener('contextmenu', onContext);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('contextmenu', onContext);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onResize(() => {
      const sz = hi.resize();
      w = sz.w; h = sz.h;
      computeLayout();
    });

    computeLayout();
    selectTool('blue');
    ctx.reportState('playing');
    loadLevel(0);

    ctx.raf((dt, t) => {
      if (simState === 'running') stepPhysics(dt);
      if (goalWobble > 0) goalWobble = Math.max(0, goalWobble - dt * 3.5);
      if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
      for (const st of strokes) st.flash = Math.max(0, st.flash - dt * 4);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      render(t);
    });

    return {
      destroy() {},
      restart() { loadLevel(levelIdx); },
    };
  },
};
