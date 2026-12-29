// g006 — 蓝图弹跳坦克 (Blueprint Ricochet Tanks)
// Visual Style: 工程蓝图CAD | Palette: ['#0f3666', '#7dd3fc', '#f0f9ff']

const ARENA_W = 920;
const ARENA_H = 540;
const WALL_T = 20;

const LEVELS = [
  {
    name: 'FIG.01 折角试射',
    subtitle: '利用蓝图墙体反射，击毁掩体后的哨兵炮塔',
    player: { x: 110, y: 430 },
    walls: [
      { x: 310, y: 180, w: 30, h: 340 },
      { x: 560, y: 20, w: 30, h: 280 },
    ],
    enemies: [
      { x: 450, y: 390, type: 'turret' },
      { x: 770, y: 150, type: 'turret' },
    ],
  },
  {
    name: 'FIG.02 交叉走廊',
    subtitle: '巡逻轻坦出动，小心双向夹击与虚线木隔板',
    player: { x: 105, y: 270 },
    walls: [
      { x: 250, y: 120, w: 26, h: 130 },
      { x: 250, y: 290, w: 26, h: 130 },
      { x: 450, y: 185, w: 26, h: 170, destructible: true, hp: 2 },
      { x: 640, y: 90, w: 26, h: 150 },
      { x: 640, y: 300, w: 26, h: 150 },
    ],
    enemies: [
      { x: 360, y: 100, type: 'patrol', waypoints: [{ x: 360, y: 100 }, { x: 360, y: 440 }] },
      { x: 770, y: 140, type: 'turret' },
      { x: 770, y: 400, type: 'patrol', waypoints: [{ x: 770, y: 400 }, { x: 550, y: 400 }] },
    ],
  },
  {
    name: 'FIG.03 折射棱镜',
    subtitle: '弹跳狙击坦会计算反弹轨迹，保持机动！',
    player: { x: 110, y: 110 },
    walls: [
      { x: 240, y: 20, w: 28, h: 210 },
      { x: 240, y: 330, w: 28, h: 190 },
      { x: 440, y: 150, w: 120, h: 28 },
      { x: 440, y: 362, w: 120, h: 28 },
      { x: 690, y: 170, w: 28, h: 200 },
    ],
    enemies: [
      { x: 500, y: 270, type: 'sniper' },
      { x: 810, y: 110, type: 'sniper' },
      { x: 810, y: 430, type: 'patrol', waypoints: [{ x: 810, y: 430 }, { x: 370, y: 450 }] },
    ],
  },
  {
    name: 'FIG.04 堡垒装配间',
    subtitle: '击碎隔断墙开辟新射界，迎战重装双管战车',
    player: { x: 105, y: 440 },
    walls: [
      { x: 230, y: 230, w: 160, h: 26 },
      { x: 364, y: 256, w: 26, h: 140, destructible: true, hp: 2 },
      { x: 510, y: 100, w: 26, h: 210 },
      { x: 536, y: 284, w: 150, h: 26 },
      { x: 686, y: 120, w: 26, h: 190, destructible: true, hp: 2 },
    ],
    enemies: [
      { x: 300, y: 120, type: 'patrol', waypoints: [{ x: 140, y: 120 }, { x: 420, y: 120 }] },
      { x: 615, y: 190, type: 'heavy' },
      { x: 810, y: 420, type: 'sniper' },
      { x: 810, y: 120, type: 'turret' },
    ],
  },
  {
    name: 'FIG.05 迷宫谐振腔',
    subtitle: '多重折返炮火通道，善用三次弹射极限击杀',
    player: { x: 460, y: 460 },
    walls: [
      { x: 180, y: 130, w: 180, h: 24 },
      { x: 560, y: 130, w: 180, h: 24 },
      { x: 180, y: 154, w: 24, h: 200 },
      { x: 716, y: 154, w: 24, h: 200 },
      { x: 330, y: 260, w: 260, h: 24, destructible: true, hp: 3 },
      { x: 330, y: 360, w: 24, h: 100 },
      { x: 566, y: 360, w: 24, h: 100 },
    ],
    enemies: [
      { x: 270, y: 215, type: 'sniper' },
      { x: 650, y: 215, type: 'sniper' },
      { x: 460, y: 80, type: 'heavy' },
      { x: 105, y: 270, type: 'patrol', waypoints: [{ x: 105, y: 90 }, { x: 105, y: 440 }] },
      { x: 815, y: 270, type: 'patrol', waypoints: [{ x: 815, y: 440 }, { x: 815, y: 90 }] },
    ],
  },
  {
    name: 'FIG.06 总装测试场',
    subtitle: '最终蓝图考验：双管重坦编队与狙击阵地',
    player: { x: 95, y: 270 },
    walls: [
      { x: 210, y: 90, w: 24, h: 130 },
      { x: 210, y: 320, w: 24, h: 130 },
      { x: 380, y: 185, w: 130, h: 24 },
      { x: 380, y: 331, w: 130, h: 24 },
      { x: 380, y: 209, w: 24, h: 122, destructible: true, hp: 2 },
      { x: 620, y: 80, w: 24, h: 145 },
      { x: 620, y: 315, w: 24, h: 145 },
      { x: 750, y: 220, w: 24, h: 100, destructible: true, hp: 2 },
    ],
    enemies: [
      { x: 465, y: 270, type: 'heavy' },
      { x: 700, y: 120, type: 'sniper' },
      { x: 700, y: 420, type: 'sniper' },
      { x: 840, y: 270, type: 'heavy' },
      { x: 300, y: 100, type: 'patrol', waypoints: [{ x: 300, y: 80 }, { x: 540, y: 80 }] },
      { x: 300, y: 440, type: 'patrol', waypoints: [{ x: 540, y: 460 }, { x: 300, y: 460 }] },
    ],
  },
];

const ENEMY_SPECS = {
  turret: { label: '哨兵', hp: 1, speed: 0, radius: 17, cooldown: 2.0, bounces: 1, bulletSpeed: 300, score: 150, color: '#38bdf8' },
  patrol: { label: '巡逻', hp: 1, speed: 88, radius: 17, cooldown: 1.85, bounces: 1, bulletSpeed: 320, score: 200, color: '#7dd3fc' },
  sniper: { label: '折射', hp: 1, speed: 46, radius: 17, cooldown: 2.25, bounces: 2, bulletSpeed: 390, score: 300, color: '#fde047' },
  heavy:  { label: '重装', hp: 2, speed: 54, radius: 21, cooldown: 2.35, bounces: 1, bulletSpeed: 310, score: 420, color: '#fb923c' },
};

export default {
  id: 'g006',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.background = '#0b294f';
    container.style.userSelect = 'none';
    container.style.fontFamily = "'SF Mono', 'JetBrains Mono', 'Courier New', monospace";

    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    canvas.style.cursor = 'crosshair';

    // Overlay UI for start / stage banner / game over / victory
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:10;
    `;
    container.appendChild(overlay);

    let W = view.w;
    let H = view.h;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;

    function updateLayout() {
      const s = view.resize();
      W = s.w;
      H = s.h;
      const padX = 36;
      const padTop = 54;
      const padBot = 36;
      scale = Math.min((W - padX * 2) / ARENA_W, (H - padTop - padBot) / ARENA_H);
      scale = Math.max(0.4, scale);
      offsetX = Math.floor((W - ARENA_W * scale) / 2);
      offsetY = Math.floor(padTop + (H - padTop - padBot - ARENA_H * scale) / 2);
    }
    updateLayout();
    ctx.onResize(updateLayout);

    // Input state
    const keys = new Set();
    const mouse = { x: ARENA_W * 0.5, y: ARENA_H * 0.5, down: false };

    function toArena(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - offsetX) / scale,
        y: (clientY - rect.top - offsetY) / scale,
      };
    }

    const onMouseMove = (e) => {
      const p = toArena(e.clientX, e.clientY);
      mouse.x = p.x;
      mouse.y = p.y;
    };
    const onMouseDown = (e) => {
      if (e.button !== 0) return;
      const p = toArena(e.clientX, e.clientY);
      mouse.x = p.x;
      mouse.y = p.y;
      mouse.down = true;
      if (state.mode === 'playing') firePlayerShell();
    };
    const onMouseUp = () => { mouse.down = false; };
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      const k = e.key.toLowerCase();
      keys.add(k);
      if ((k === ' ' || e.code === 'Space') && state.mode === 'playing') {
        firePlayerShell();
      }
      if ((k === 'r' || k === 'enter') && (state.mode === 'gameover' || state.mode === 'won')) {
        restart();
      }
      if (k === 'enter' && state.mode === 'title') {
        startGame();
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.key.toLowerCase());
    }, 'keyup');

    // Game State
    const state = {
      mode: 'title', // title | stageIntro | playing | gameover | won
      levelIdx: 0,
      score: 0,
      bankKills: 0,
      hp: 3,
      maxHp: 3,
      stageTimer: 0,
      shake: 0,
      player: null,
      walls: [],
      enemies: [],
      bullets: [],
      particles: [],
      tracks: [],
      floatTexts: [],
      bounceMarks: [],
    };

    function getBorderWalls() {
      return [
        { x: 0, y: 0, w: ARENA_W, h: WALL_T, border: true },
        { x: 0, y: ARENA_H - WALL_T, w: ARENA_W, h: WALL_T, border: true },
        { x: 0, y: 0, w: WALL_T, h: ARENA_H, border: true },
        { x: ARENA_W - WALL_T, y: 0, w: WALL_T, h: ARENA_H, border: true },
      ];
    }

    function loadLevel(idx) {
      const lv = LEVELS[idx];
      state.levelIdx = idx;
      state.walls = [
        ...getBorderWalls(),
        ...lv.walls.map((w) => ({ ...w, maxHp: w.hp || 99 })),
      ];
      state.player = {
        x: lv.player.x,
        y: lv.player.y,
        r: 17,
        bodyAngle: 0,
        turretAngle: 0,
        speed: 172,
        cooldown: 0,
        invuln: 1.0,
        recoil: 0,
        trackAcc: 0,
      };
      state.enemies = lv.enemies.map((e, i) => {
        const spec = ENEMY_SPECS[e.type];
        return {
          id: i,
          x: e.x,
          y: e.y,
          r: spec.radius,
          type: e.type,
          hp: spec.hp,
          maxHp: spec.hp,
          speed: spec.speed,
          bodyAngle: Math.PI,
          turretAngle: Math.PI,
          cooldown: 0.9 + Math.random() * 1.1,
          charge: 0,
          aimAngle: Math.PI,
          waypoints: e.waypoints ? e.waypoints.map((p) => ({ ...p })) : null,
          wpIdx: 0,
          wanderAngle: Math.random() * Math.PI * 2,
          wanderTimer: 1.2 + Math.random() * 1.5,
          recoil: 0,
          hitFlash: 0,
          trackAcc: 0,
        };
      });
      state.bullets = [];
      state.particles = [];
      state.tracks = [];
      state.floatTexts = [];
      state.bounceMarks = [];
      state.mode = 'stageIntro';
      state.stageTimer = 1.15;
      updateHud();
    }

    function updateHud() {
      const lv = LEVELS[state.levelIdx] || LEVELS[0];
      ctx.setHudInfo(`图纸 ${state.levelIdx + 1}/${LEVELS.length} · ${lv.name} · 装甲 ${'■'.repeat(state.hp)}${'□'.repeat(state.maxHp - state.hp)} · 得分 ${state.score}`);
    }

    function showOverlay(html) {
      overlay.innerHTML = html;
      overlay.style.pointerEvents = html ? 'auto' : 'none';
    }

    function showTitleOverlay() {
      showOverlay(`
        <div style="
          background:rgba(11, 41, 79, 0.92); border:2px solid #7dd3fc;
          box-shadow:0 0 0 6px rgba(15,54,102,0.85), 0 18px 40px rgba(0,0,0,0.45);
          padding:28px 36px; max-width:480px; color:#f0f9ff; text-align:center;
        ">
          <div style="font-size:11px; letter-spacing:3px; color:#7dd3fc; margin-bottom:6px;">CAD-SHEET // NO.006 // REV 2.4</div>
          <h2 style="margin:0 0 10px; font-size:26px; letter-spacing:2px; color:#f0f9ff;">蓝图弹跳坦克</h2>
          <p style="margin:0 0 16px; font-size:13px; line-height:1.7; color:#bae6fd;">
            炮弹可在工程墙体上最多反弹 <b style="color:#f0f9ff">3次</b>！<br/>
            跟随蓝图反射辅助线规划折线弹道，利用反弹击杀可获得高额几何加分。<br/>
            虚线隔断墙可被炮火击穿，炮弹之间亦可空中对撞抵消。
          </p>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:12px; color:#7dd3fc; border-top:1px dashed rgba(125,211,252,0.35); border-bottom:1px dashed rgba(125,211,252,0.35); padding:10px 0; margin-bottom:18px;">
            <div>WASD / 方向键：移动战车</div>
            <div>鼠标瞄准 + 左键/空格：开炮</div>
          </div>
          <button id="g006-start" style="
            background:#0284c7; color:#f0f9ff; border:2px solid #bae6fd;
            padding:10px 30px; font-size:14px; font-weight:700; letter-spacing:2px;
            cursor:pointer; font-family:inherit;
          ">开始制图作战 [ENTER]</button>
        </div>
      `);
      const btn = overlay.querySelector('#g006-start');
      if (btn) btn.addEventListener('click', startGame);
    }

    function showEndOverlay(won) {
      const best = ctx.getBestScore();
      showOverlay(`
        <div style="
          background:rgba(11, 41, 79, 0.94); border:2px solid ${won ? '#fde047' : '#fb7185'};
          box-shadow:0 0 0 6px rgba(15,54,102,0.9), 0 18px 44px rgba(0,0,0,0.5);
          padding:28px 38px; max-width:440px; color:#f0f9ff; text-align:center;
        ">
          <div style="font-size:11px; letter-spacing:3px; color:${won ? '#fde047' : '#fda4af'}; margin-bottom:6px;">
            ${won ? 'BLUEPRINT VERIFIED // ALL SECTORS CLEARED' : 'STRUCTURAL FAILURE // HULL BREACHED'}
          </div>
          <h2 style="margin:0 0 12px; font-size:26px; letter-spacing:2px;">
            ${won ? '全图纸作战胜利！' : '战车装甲损毁'}
          </h2>
          <div style="font-size:14px; line-height:1.9; color:#bae6fd; margin-bottom:18px;">
            <div>最终得分：<b style="color:#f0f9ff; font-size:18px;">${state.score}</b></div>
            <div>历史最高：<b style="color:#7dd3fc;">${Math.max(best || 0, state.score)}</b></div>
            <div>几何弹射击毁：<b style="color:#fde047;">${state.bankKills} 辆</b> · 到达图纸：<b>${state.levelIdx + 1}/${LEVELS.length}</b></div>
          </div>
          <button id="g006-retry" style="
            background:#0284c7; color:#f0f9ff; border:2px solid #bae6fd;
            padding:10px 28px; font-size:14px; font-weight:700; letter-spacing:2px;
            cursor:pointer; font-family:inherit;
          ">重新部署 [R]</button>
        </div>
      `);
      const btn = overlay.querySelector('#g006-retry');
      if (btn) btn.addEventListener('click', restart);
    }

    function startGame() {
      showOverlay('');
      state.score = 0;
      state.bankKills = 0;
      state.hp = state.maxHp;
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('click', 'retro');
      loadLevel(0);
    }

    function restart() {
      startGame();
    }

    // Geometry Helpers
    function resolveCircleRect(ent, r, rect) {
      const closestX = ctx.utils.clamp(ent.x, rect.x, rect.x + rect.w);
      const closestY = ctx.utils.clamp(ent.y, rect.y, rect.y + rect.h);
      const dx = ent.x - closestX;
      const dy = ent.y - closestY;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) return false;
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const push = r - d;
        ent.x += (dx / d) * push;
        ent.y += (dy / d) * push;
      } else {
        // Inside rect fallback
        const left = Math.abs(ent.x - rect.x);
        const right = Math.abs(rect.x + rect.w - ent.x);
        const top = Math.abs(ent.y - rect.y);
        const bottom = Math.abs(rect.y + rect.h - ent.y);
        const m = Math.min(left, right, top, bottom);
        if (m === left) ent.x = rect.x - r;
        else if (m === right) ent.x = rect.x + rect.w + r;
        else if (m === top) ent.y = rect.y - r;
        else ent.y = rect.y + rect.h + r;
      }
      return true;
    }

    function pointInWall(x, y, pad = 0) {
      for (const w of state.walls) {
        if (x >= w.x - pad && x <= w.x + w.w + pad && y >= w.y - pad && y <= w.y + w.h + pad) {
          return w;
        }
      }
      return null;
    }

    // Raycast against AABB walls with reflections
    function raycastWalls(ox, oy, dx, dy, maxDist = 1400, maxBounces = 2) {
      const points = [{ x: ox, y: oy }];
      const bounces = [];
      let cx = ox;
      let cy = oy;
      let vx = dx;
      let vy = dy;
      let rem = maxDist;

      for (let b = 0; b <= maxBounces && rem > 1; b++) {
        let bestT = rem;
        let hitNormal = null;
        let hitWall = null;

        for (const w of state.walls) {
          const pad = 4;
          const minX = w.x - pad;
          const maxX = w.x + w.w + pad;
          const minY = w.y - pad;
          const maxY = w.y + w.h + pad;

          let tmin = -Infinity;
          let tmax = Infinity;
          let nx = 0;
          let ny = 0;

          if (Math.abs(vx) > 1e-6) {
            const tx1 = (minX - cx) / vx;
            const tx2 = (maxX - cx) / vx;
            const tNear = Math.min(tx1, tx2);
            const tFar = Math.max(tx1, tx2);
            if (tNear > tmin) {
              tmin = tNear;
              nx = vx > 0 ? -1 : 1;
              ny = 0;
            }
            tmax = Math.min(tmax, tFar);
          } else if (cx < minX || cx > maxX) {
            continue;
          }

          if (Math.abs(vy) > 1e-6) {
            const ty1 = (minY - cy) / vy;
            const ty2 = (maxY - cy) / vy;
            const tNear = Math.min(ty1, ty2);
            const tFar = Math.max(ty1, ty2);
            if (tNear > tmin) {
              tmin = tNear;
              nx = 0;
              ny = vy > 0 ? -1 : 1;
            }
            tmax = Math.min(tmax, tFar);
          } else if (cy < minY || cy > maxY) {
            continue;
          }

          if (tmax >= Math.max(0.5, tmin) && tmin > 0.5 && tmin < bestT) {
            bestT = tmin;
            hitNormal = { x: nx, y: ny };
            hitWall = w;
          }
        }

        const hx = cx + vx * bestT;
        const hy = cy + vy * bestT;
        points.push({ x: hx, y: hy });

        if (!hitNormal) break;

        bounces.push({ x: hx, y: hy, nx: hitNormal.x, ny: hitNormal.y, wall: hitWall });
        // Reflect vector
        const dot = vx * hitNormal.x + vy * hitNormal.y;
        vx = vx - 2 * dot * hitNormal.x;
        vy = vy - 2 * dot * hitNormal.y;
        cx = hx + hitNormal.x * 0.6;
        cy = hy + hitNormal.y * 0.6;
        rem -= bestT;
      }

      return { points, bounces };
    }

    function hasLineOfSight(x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 1) return true;
      const res = raycastWalls(x1, y1, dx / len, dy / len, len, 0);
      const last = res.points[res.points.length - 1];
      return Math.hypot(last.x - x2, last.y - y2) < 8;
    }

    // Check if an angle hits target point within maxBounces
    function findBankShotAngle(ex, ey, px, py, maxBounces) {
      const directAngle = Math.atan2(py - ey, px - ex);
      if (hasLineOfSight(ex, ey, px, py)) return directAngle;
      if (maxBounces < 1) return null;
      const steps = 36;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const ray = raycastWalls(ex + Math.cos(ang) * 20, ey + Math.sin(ang) * 20, Math.cos(ang), Math.sin(ang), 950, maxBounces);
        for (let s = 1; s < ray.points.length; s++) {
          const a = ray.points[s - 1];
          const b = ray.points[s];
          if (pointToSegDist(px, py, a.x, a.y, b.x, b.y) < 18) {
            return ang;
          }
        }
      }
      return null;
    }

    function pointToSegDist(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const l2 = dx * dx + dy * dy;
      if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
      const t = ctx.utils.clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    function spawnSparks(x, y, color, count = 10, speed = 160) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.25 + Math.random() * 0.35,
          maxLife: 0.6,
          size: 1.5 + Math.random() * 2.5,
          color,
        });
      }
    }

    function addFloatText(x, y, text, color = '#f0f9ff') {
      state.floatTexts.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
    }

    function firePlayerShell() {
      const p = state.player;
      if (!p || p.cooldown > 0) return;
      const activePlayerBullets = state.bullets.filter((b) => b.owner === 'player').length;
      if (activePlayerBullets >= 4) return;

      const ang = p.turretAngle;
      const mx = p.x + Math.cos(ang) * 24;
      const my = p.y + Math.sin(ang) * 24;
      if (pointInWall(mx, my, 2)) return;

      const speed = 440;
      state.bullets.push({
        owner: 'player',
        x: mx,
        y: my,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        r: 4.5,
        bouncesLeft: 3,
        bouncesDone: 0,
        trail: [{ x: mx, y: my }],
        age: 0,
      });
      p.cooldown = 0.26;
      p.recoil = 6;
      spawnSparks(mx, my, '#f0f9ff', 6, 110);
      ctx.audio.playTone(460, 0.08, 'triangle', 0.24, 140);
      ctx.audio.playNoise(0.05, 0.16, 600, 3200);
    }

    function fireEnemyShell(e, ang) {
      const spec = ENEMY_SPECS[e.type];
      const offsets = e.type === 'heavy' ? [-0.08, 0.08] : [0];
      for (const off of offsets) {
        const a = ang + off;
        const mx = e.x + Math.cos(a) * (e.r + 7);
        const my = e.y + Math.sin(a) * (e.r + 7);
        if (pointInWall(mx, my, 2)) continue;
        state.bullets.push({
          owner: 'enemy',
          x: mx,
          y: my,
          vx: Math.cos(a) * spec.bulletSpeed,
          vy: Math.sin(a) * spec.bulletSpeed,
          r: 4.5,
          bouncesLeft: spec.bounces,
          bouncesDone: 0,
          trail: [{ x: mx, y: my }],
          age: 0,
          color: spec.color,
        });
      }
      e.recoil = 5;
      spawnSparks(e.x + Math.cos(ang) * 22, e.y + Math.sin(ang) * 22, spec.color, 6, 95);
      ctx.audio.playTone(280, 0.09, 'sawtooth', 0.16, 95);
    }

    function damagePlayer() {
      const p = state.player;
      if (p.invuln > 0) return;
      state.hp -= 1;
      p.invuln = 1.6;
      state.shake = 10;
      spawnSparks(p.x, p.y, '#fb7185', 22, 220);
      addFloatText(p.x, p.y - 22, '装甲受损!', '#fda4af');
      ctx.audio.sfx('explosion');
      updateHud();

      if (state.hp <= 0) {
        state.mode = 'gameover';
        ctx.reportScore(state.score);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose');
        showEndOverlay(false);
      }
    }

    function update(dt) {
      state.shake = Math.max(0, state.shake - dt * 28);

      // Update particles & float texts always
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.floatTexts.length - 1; i >= 0; i--) {
        const ft = state.floatTexts[i];
        ft.y -= 28 * dt;
        ft.life -= dt;
        if (ft.life <= 0) state.floatTexts.splice(i, 1);
      }
      for (let i = state.bounceMarks.length - 1; i >= 0; i--) {
        state.bounceMarks[i].life -= dt;
        if (state.bounceMarks[i].life <= 0) state.bounceMarks.splice(i, 1);
      }
      for (let i = state.tracks.length - 1; i >= 0; i--) {
        state.tracks[i].life -= dt;
        if (state.tracks[i].life <= 0) state.tracks.splice(i, 1);
      }

      if (state.mode === 'stageIntro') {
        state.stageTimer -= dt;
        if (state.stageTimer <= 0) state.mode = 'playing';
        return;
      }
      if (state.mode !== 'playing') return;

      // Update Player
      const p = state.player;
      p.cooldown = Math.max(0, p.cooldown - dt);
      p.invuln = Math.max(0, p.invuln - dt);
      p.recoil = Math.max(0, p.recoil - dt * 24);

      let mx = 0;
      let my = 0;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        p.x += mx * p.speed * dt;
        p.y += my * p.speed * dt;
        const targetAng = Math.atan2(my, mx);
        p.bodyAngle = lerpAngle(p.bodyAngle, targetAng, Math.min(1, dt * 12));
        p.trackAcc += p.speed * dt;
        if (p.trackAcc > 14) {
          p.trackAcc = 0;
          state.tracks.push({ x: p.x, y: p.y, ang: p.bodyAngle, life: 4.5, maxLife: 4.5 });
        }
      }

      for (const w of state.walls) resolveCircleRect(p, p.r, w);
      p.turretAngle = Math.atan2(mouse.y - p.y, mouse.x - p.x);

      // Update Enemies
      for (const e of state.enemies) {
        const spec = ENEMY_SPECS[e.type];
        e.recoil = Math.max(0, e.recoil - dt * 20);
        e.hitFlash = Math.max(0, e.hitFlash - dt);

        // Movement
        if (e.speed > 0) {
          let dirX = 0;
          let dirY = 0;
          if (e.waypoints && e.waypoints.length >= 2) {
            const wp = e.waypoints[e.wpIdx];
            const dx = wp.x - e.x;
            const dy = wp.y - e.y;
            const d = Math.hypot(dx, dy);
            if (d < 10) {
              e.wpIdx = (e.wpIdx + 1) % e.waypoints.length;
            } else {
              dirX = dx / d;
              dirY = dy / d;
            }
          } else {
            e.wanderTimer -= dt;
            if (e.wanderTimer <= 0) {
              e.wanderTimer = 1.4 + Math.random() * 1.6;
              e.wanderAngle = Math.random() * Math.PI * 2;
            }
            dirX = Math.cos(e.wanderAngle);
            dirY = Math.sin(e.wanderAngle);
          }

          const ox = e.x;
          const oy = e.y;
          e.x += dirX * e.speed * dt;
          e.y += dirY * e.speed * dt;
          let hit = false;
          for (const w of state.walls) {
            if (resolveCircleRect(e, e.r, w)) hit = true;
          }
          if (hit && !e.waypoints) {
            e.wanderAngle += Math.PI * (0.65 + Math.random() * 0.7);
          }
          const moved = Math.hypot(e.x - ox, e.y - oy);
          if (moved > 0.2) {
            e.bodyAngle = lerpAngle(e.bodyAngle, Math.atan2(e.y - oy, e.x - ox), Math.min(1, dt * 8));
            e.trackAcc += moved;
            if (e.trackAcc > 16) {
              e.trackAcc = 0;
              state.tracks.push({ x: e.x, y: e.y, ang: e.bodyAngle, life: 3.5, maxLife: 3.5 });
            }
          }
        }

        // Separate tanks from each other and player
        const dp = Math.hypot(e.x - p.x, e.y - p.y);
        if (dp < e.r + p.r && dp > 0.1) {
          const push = (e.r + p.r - dp) * 0.5;
          const nx = (e.x - p.x) / dp;
          const ny = (e.y - p.y) / dp;
          e.x += nx * push;
          e.y += ny * push;
          p.x -= nx * push;
          p.y -= ny * push;
        }

        // Aiming & Firing
        if (e.charge > 0) {
          e.charge -= dt;
          e.turretAngle = lerpAngle(e.turretAngle, e.aimAngle, Math.min(1, dt * 14));
          if (e.charge <= 0) {
            fireEnemyShell(e, e.aimAngle);
            e.cooldown = spec.cooldown * (0.85 + Math.random() * 0.35);
          }
        } else {
          const directAng = Math.atan2(p.y - e.y, p.x - e.x);
          e.turretAngle = lerpAngle(e.turretAngle, directAng, Math.min(1, dt * 5));
          e.cooldown -= dt;
          if (e.cooldown <= 0) {
            const shotAng = findBankShotAngle(e.x, e.y, p.x, p.y, spec.bounces);
            if (shotAng !== null) {
              e.aimAngle = shotAng;
              e.charge = 0.38;
            } else {
              e.cooldown = 0.45;
            }
          }
        }
      }

      // Update Bullets (sub-stepped for zero tunneling)
      for (let i = state.bullets.length - 1; i >= 0; i--) {
        const b = state.bullets[i];
        b.age += dt;
        const speed = Math.hypot(b.vx, b.vy);
        const totalDist = speed * dt;
        const steps = Math.max(1, Math.ceil(totalDist / 4));
        const stepDt = dt / steps;
        let alive = true;

        for (let s = 0; s < steps && alive; s++) {
          const nx = b.x + b.vx * stepDt;
          const ny = b.y + b.vy * stepDt;

          // Check wall collision
          let hitX = false;
          let hitY = false;
          let hitWall = null;

          const wx = pointInWall(nx, b.y, b.r);
          if (wx) {
            hitX = true;
            hitWall = wx;
          }
          const wy = pointInWall(b.x, ny, b.r);
          if (wy) {
            hitY = true;
            if (!hitWall) hitWall = wy;
          }
          if (!hitX && !hitY) {
            const wc = pointInWall(nx, ny, b.r);
            if (wc) {
              hitX = true;
              hitY = true;
              hitWall = wc;
            }
          }

          if (hitWall) {
            if (hitWall.destructible) {
              hitWall.hp -= 1;
              spawnSparks(b.x, b.y, '#7dd3fc', 12, 170);
              if (hitWall.hp <= 0) {
                const idx = state.walls.indexOf(hitWall);
                if (idx >= 0) state.walls.splice(idx, 1);
                spawnSparks(hitWall.x + hitWall.w / 2, hitWall.y + hitWall.h / 2, '#bae6fd', 24, 210);
                addFloatText(hitWall.x + hitWall.w / 2, hitWall.y + hitWall.h / 2, '隔断击穿!', '#7dd3fc');
                ctx.audio.sfx('explosion');
                state.shake = Math.max(state.shake, 5);
              } else {
                ctx.audio.sfx('hit', 'wood');
              }
              alive = false;
              break;
            }

            if (b.bouncesLeft > 0) {
              if (hitX) b.vx = -b.vx;
              if (hitY) b.vy = -b.vy;
              b.bouncesLeft -= 1;
              b.bouncesDone += 1;
              state.bounceMarks.push({ x: b.x, y: b.y, life: 0.75, maxLife: 0.75, n: b.bouncesDone });
              spawnSparks(b.x, b.y, '#f0f9ff', 7, 130);
              ctx.audio.playTone(620 + b.bouncesDone * 140, 0.06, 'sine', 0.2, 860 + b.bouncesDone * 110);
            } else {
              spawnSparks(b.x, b.y, '#7dd3fc', 8, 120);
              alive = false;
              break;
            }
          } else {
            b.x = nx;
            b.y = ny;
          }

          // Bullet vs Enemies
          for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
            const e = state.enemies[ei];
            if (b.owner === 'enemy' && b.age < 0.14) continue;
            if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) {
              e.hp -= 1;
              e.hitFlash = 0.2;
              alive = false;
              if (e.hp <= 0) {
                const spec = ENEMY_SPECS[e.type];
                const bankBonus = b.owner === 'player' ? b.bouncesDone * 120 : 0;
                const pts = spec.score + bankBonus;
                state.score += pts;
                if (b.owner === 'player' && b.bouncesDone > 0) state.bankKills += 1;
                ctx.reportScore(state.score);
                spawnSparks(e.x, e.y, '#f0f9ff', 24, 240);
                spawnSparks(e.x, e.y, spec.color, 16, 180);
                const msg = b.bouncesDone > 0 ? `${b.bouncesDone}次弹射 +${pts}!` : `+${pts}`;
                addFloatText(e.x, e.y - 16, msg, b.bouncesDone > 0 ? '#fde047' : '#f0f9ff');
                state.enemies.splice(ei, 1);
                state.shake = Math.max(state.shake, 7);
                ctx.audio.sfx('explosion');
                updateHud();
              } else {
                spawnSparks(b.x, b.y, '#fde047', 12, 160);
                addFloatText(e.x, e.y - 18, '装甲破裂!', '#fde047');
                ctx.audio.sfx('hit', 'retro');
              }
              break;
            }
          }
          if (!alive) break;

          // Bullet vs Player (player's own bounced shell cannot hurt self for fairness, only enemy shells)
          if (b.owner === 'enemy' && Math.hypot(b.x - p.x, b.y - p.y) < p.r + b.r - 2) {
            alive = false;
            damagePlayer();
            break;
          }
        }

        if (alive) {
          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > 14) b.trail.shift();
        } else {
          state.bullets.splice(i, 1);
        }
      }

      // Bullet vs Bullet interception
      for (let i = state.bullets.length - 1; i >= 0; i--) {
        for (let j = i - 1; j >= 0; j--) {
          const a = state.bullets[i];
          const b = state.bullets[j];
          if (!a || !b || a.owner === b.owner) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 3) {
            spawnSparks((a.x + b.x) / 2, (a.y + b.y) / 2, '#f0f9ff', 10, 150);
            addFloatText((a.x + b.x) / 2, (a.y + b.y) / 2 - 10, '拦截!', '#7dd3fc');
            ctx.audio.sfx('rim');
            state.bullets.splice(i, 1);
            state.bullets.splice(j, 1);
            i--;
            break;
          }
        }
      }

      // Stage Clear check
      if (state.enemies.length === 0 && state.mode === 'playing') {
        state.score += 300;
        ctx.reportScore(state.score);
        ctx.audio.sfx('win');
        if (state.levelIdx + 1 < LEVELS.length) {
          if ((state.levelIdx + 1) % 2 === 0 && state.hp < state.maxHp) {
            state.hp += 1;
          }
          loadLevel(state.levelIdx + 1);
        } else {
          state.mode = 'won';
          state.score += state.hp * 250;
          ctx.reportScore(state.score);
          ctx.reportState('won');
          updateHud();
          showEndOverlay(true);
        }
      }
    }

    function lerpAngle(a, b, t) {
      let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return a + diff * t;
    }

    // Rendering
    function drawTank(x, y, bodyAng, turretAng, r, style) {
      g.save();
      g.translate(x, y);

      // Tank Hull
      g.save();
      g.rotate(bodyAng);
      // Treads
      g.fillStyle = style.tread;
      g.strokeStyle = style.stroke;
      g.lineWidth = 1.6;
      g.fillRect(-r, -r * 0.92, r * 2, r * 0.42);
      g.strokeRect(-r, -r * 0.92, r * 2, r * 0.42);
      g.fillRect(-r, r * 0.5, r * 2, r * 0.42);
      g.strokeRect(-r, r * 0.5, r * 2, r * 0.42);
      // Tread ticks
      g.strokeStyle = 'rgba(240,249,255,0.35)';
      g.lineWidth = 1;
      for (let tx = -r + 4; tx < r; tx += 6) {
        g.beginPath();
        g.moveTo(tx, -r * 0.92); g.lineTo(tx, -r * 0.5);
        g.moveTo(tx, r * 0.5); g.lineTo(tx, r * 0.92);
        g.stroke();
      }
      // Chassis body
      g.fillStyle = style.fill;
      g.strokeStyle = style.stroke;
      g.lineWidth = 2;
      g.fillRect(-r * 0.82, -r * 0.55, r * 1.64, r * 1.1);
      g.strokeRect(-r * 0.82, -r * 0.55, r * 1.64, r * 1.1);
      // Front chevron
      g.beginPath();
      g.moveTo(r * 0.3, -r * 0.32);
      g.lineTo(r * 0.62, 0);
      g.lineTo(r * 0.3, r * 0.32);
      g.stroke();
      g.restore();

      // Turret
      g.save();
      g.rotate(turretAng);
      const recoil = style.recoil || 0;
      g.fillStyle = style.barrelFill;
      g.strokeStyle = style.stroke;
      g.lineWidth = 1.8;
      if (style.twin) {
        g.fillRect(4 - recoil, -7, r + 9, 4.5);
        g.strokeRect(4 - recoil, -7, r + 9, 4.5);
        g.fillRect(4 - recoil, 2.5, r + 9, 4.5);
        g.strokeRect(4 - recoil, 2.5, r + 9, 4.5);
      } else {
        g.fillRect(4 - recoil, -3.2, r + 10, 6.4);
        g.strokeRect(4 - recoil, -3.2, r + 10, 6.4);
      }
      // Turret dome
      g.beginPath();
      g.arc(0, 0, r * 0.54, 0, Math.PI * 2);
      g.fillStyle = style.dome;
      g.fill();
      g.stroke();
      // CAD center crosshair inside dome
      g.strokeStyle = 'rgba(240,249,255,0.45)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-4, 0); g.lineTo(4, 0);
      g.moveTo(0, -4); g.lineTo(0, 4);
      g.stroke();
      g.restore();

      g.restore();
    }

    function drawBlueprintWall(w) {
      g.save();
      if (w.border) {
        g.fillStyle = 'rgba(125, 211, 252, 0.16)';
        g.fillRect(w.x, w.y, w.w, w.h);
        g.strokeStyle = '#7dd3fc';
        g.lineWidth = 1.6;
        g.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
      } else if (w.destructible) {
        g.fillStyle = w.hp === 1 ? 'rgba(251, 146, 60, 0.22)' : 'rgba(125, 211, 252, 0.12)';
        g.fillRect(w.x, w.y, w.w, w.h);
        g.setLineDash([6, 4]);
        g.strokeStyle = w.hp === 1 ? '#fb923c' : '#bae6fd';
        g.lineWidth = 1.8;
        g.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
        g.setLineDash([]);
        // Cross bracing
        g.strokeStyle = w.hp === 1 ? 'rgba(251,146,60,0.45)' : 'rgba(186,230,253,0.35)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(w.x, w.y); g.lineTo(w.x + w.w, w.y + w.h);
        g.moveTo(w.x + w.w, w.y); g.lineTo(w.x, w.y + w.h);
        g.stroke();
      } else {
        // Solid architectural wall with 45° CAD hatch
        g.fillStyle = 'rgba(15, 54, 102, 0.92)';
        g.fillRect(w.x, w.y, w.w, w.h);
        g.save();
        g.beginPath();
        g.rect(w.x, w.y, w.w, w.h);
        g.clip();
        g.strokeStyle = 'rgba(125, 211, 252, 0.28)';
        g.lineWidth = 1;
        const span = w.w + w.h;
        g.beginPath();
        for (let d = -w.h; d < span; d += 10) {
          g.moveTo(w.x + d, w.y);
          g.lineTo(w.x + d - w.h, w.y + w.h);
        }
        g.stroke();
        g.restore();

        g.strokeStyle = '#f0f9ff';
        g.lineWidth = 2;
        g.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
        // Corner drafting ticks
        g.fillStyle = '#7dd3fc';
        g.fillRect(w.x - 1, w.y - 1, 4, 4);
        g.fillRect(w.x + w.w - 3, w.y - 1, 4, 4);
        g.fillRect(w.x - 1, w.y + w.h - 3, 4, 4);
        g.fillRect(w.x + w.w - 3, w.y + w.h - 3, 4, 4);
      }
      g.restore();
    }

    function render(timeSec) {
      // Blueprint CAD full canvas backdrop
      ctx.styles.drawBlueprint(g, W, H);

      // Outer drafting sheet border & ruler ticks
      g.save();
      g.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      g.lineWidth = 1.5;
      g.strokeRect(10, 10, W - 20, H - 20);
      g.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      g.lineWidth = 1;
      g.strokeRect(15, 15, W - 30, H - 30);

      // Top CAD Header Bar
      const lv = LEVELS[state.levelIdx] || LEVELS[0];
      g.fillStyle = '#f0f9ff';
      g.font = "bold 13px 'SF Mono', 'Courier New', monospace";
      g.textAlign = 'left';
      g.fillText(`BLUEPRINT CAD // ${lv.name} — ${lv.subtitle}`, 26, 34);

      g.textAlign = 'right';
      g.fillStyle = '#7dd3fc';
      g.fillText(`得分 ${String(state.score).padStart(5, '0')}   剩余敌车 ${state.enemies.length}   装甲 ${'█'.repeat(state.hp)}${'░'.repeat(state.maxHp - state.hp)}`, W - 26, 34);
      g.restore();

      // Arena Transform + Screen Shake
      g.save();
      const sx = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
      const sy = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
      g.translate(offsetX + sx, offsetY + sy);
      g.scale(scale, scale);

      // Arena subtle coordinate ticks along top & left
      g.fillStyle = 'rgba(186, 230, 253, 0.45)';
      g.font = "10px 'Courier New', monospace";
      g.textAlign = 'center';
      for (let x = 100; x < ARENA_W; x += 100) {
        g.fillText(`${x}`, x, -5);
      }
      g.textAlign = 'right';
      for (let y = 100; y < ARENA_H; y += 100) {
        g.fillText(`${y}`, -6, y + 3);
      }

      // Arena floor micro-grid & compass watermark
      g.fillStyle = 'rgba(8, 30, 62, 0.35)';
      g.fillRect(WALL_T, WALL_T, ARENA_W - WALL_T * 2, ARENA_H - WALL_T * 2);

      // Compass rose watermark in center
      g.save();
      g.translate(ARENA_W / 2, ARENA_H / 2);
      g.strokeStyle = 'rgba(125, 211, 252, 0.1)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(0, 0, 72, 0, Math.PI * 2);
      g.arc(0, 0, 52, 0, Math.PI * 2);
      g.moveTo(-90, 0); g.lineTo(90, 0);
      g.moveTo(0, -90); g.lineTo(0, 90);
      g.stroke();
      g.restore();

      // Tread tracks
      for (const tr of state.tracks) {
        const a = (tr.life / tr.maxLife) * 0.24;
        g.save();
        g.translate(tr.x, tr.y);
        g.rotate(tr.ang);
        g.fillStyle = `rgba(186, 230, 253, ${a})`;
        g.fillRect(-3, -12, 5, 3);
        g.fillRect(-3, 9, 5, 3);
        g.restore();
      }

      // Walls
      for (const w of state.walls) drawBlueprintWall(w);

      // Player Geometric Bounce Raycast Sightline
      const p = state.player;
      if (p && (state.mode === 'playing' || state.mode === 'stageIntro')) {
        const dx = Math.cos(p.turretAngle);
        const dy = Math.sin(p.turretAngle);
        const ray = raycastWalls(p.x + dx * 22, p.y + dy * 22, dx, dy, 880, 2);

        g.save();
        for (let i = 1; i < ray.points.length; i++) {
          const a = ray.points[i - 1];
          const b = ray.points[i];
          g.strokeStyle = i === 1 ? 'rgba(240, 249, 255, 0.55)' : i === 2 ? 'rgba(125, 211, 252, 0.42)' : 'rgba(125, 211, 252, 0.22)';
          g.lineWidth = i === 1 ? 1.5 : 1.2;
          g.setLineDash([7, 6]);
          g.lineDashOffset = -timeSec * 36;
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
        g.setLineDash([]);

        // Draw CAD bounce node markers
        ray.bounces.forEach((bn, idx) => {
          g.strokeStyle = idx === 0 ? '#fde047' : '#7dd3fc';
          g.lineWidth = 1.4;
          g.beginPath();
          g.arc(bn.x, bn.y, 6, 0, Math.PI * 2);
          g.stroke();
          // Normal tick
          g.beginPath();
          g.moveTo(bn.x, bn.y);
          g.lineTo(bn.x + bn.nx * 14, bn.y + bn.ny * 14);
          g.stroke();
          g.fillStyle = idx === 0 ? '#fde047' : '#bae6fd';
          g.font = "10px 'Courier New', monospace";
          g.textAlign = 'left';
          g.fillText(`R${idx + 1}`, bn.x + 8, bn.y - 6);
        });
        g.restore();
      }

      // Bounce impact ripples
      for (const bm of state.bounceMarks) {
        const t = 1 - bm.life / bm.maxLife;
        g.save();
        g.strokeStyle = `rgba(253, 224, 71, ${(1 - t) * 0.8})`;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(bm.x, bm.y, 5 + t * 18, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Enemies
      for (const e of state.enemies) {
        const spec = ENEMY_SPECS[e.type];
        drawTank(e.x, e.y, e.bodyAngle, e.turretAngle, e.r, {
          fill: e.hitFlash > 0 ? '#f0f9ff' : 'rgba(15, 54, 102, 0.95)',
          tread: 'rgba(10, 32, 66, 0.95)',
          dome: e.hitFlash > 0 ? '#ffffff' : '#123e75',
          barrelFill: spec.color,
          stroke: spec.color,
          recoil: e.recoil,
          twin: e.type === 'heavy',
        });

        // Telegraph charge glow before enemy fires
        if (e.charge > 0) {
          const tipX = e.x + Math.cos(e.turretAngle) * (e.r + 12);
          const tipY = e.y + Math.sin(e.turretAngle) * (e.r + 12);
          g.save();
          g.strokeStyle = '#fde047';
          g.lineWidth = 2;
          g.beginPath();
          g.arc(tipX, tipY, 3 + e.charge * 18, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }

        // Tag & HP pips
        g.fillStyle = spec.color;
        g.font = "10px 'Courier New', monospace";
        g.textAlign = 'center';
        g.fillText(spec.label, e.x, e.y - e.r - 8);
        if (e.maxHp > 1) {
          for (let h = 0; h < e.maxHp; h++) {
            g.fillStyle = h < e.hp ? '#fb923c' : 'rgba(251,146,60,0.22)';
            g.fillRect(e.x - 10 + h * 11, e.y + e.r + 5, 9, 3);
          }
        }
      }

      // Player Tank
      if (p) {
        const blink = p.invuln > 0 && Math.floor(timeSec * 16) % 2 === 0;
        if (!blink) {
          drawTank(p.x, p.y, p.bodyAngle, p.turretAngle, p.r, {
            fill: '#1e60a8',
            tread: '#0c2c57',
            dome: '#0284c7',
            barrelFill: '#f0f9ff',
            stroke: '#f0f9ff',
            recoil: p.recoil,
          });
        }
      }

      // Bullets
      for (const b of state.bullets) {
        const col = b.owner === 'player' ? (b.bouncesDone > 0 ? '#fde047' : '#f0f9ff') : (b.color || '#fb7185');
        // Trail
        if (b.trail.length > 1) {
          g.save();
          g.strokeStyle = col;
          g.lineWidth = 2.2;
          g.globalAlpha = 0.45;
          g.beginPath();
          g.moveTo(b.trail[0].x, b.trail[0].y);
          for (let k = 1; k < b.trail.length; k++) g.lineTo(b.trail[k].x, b.trail[k].y);
          g.stroke();
          g.restore();
        }
        // Shell core
        g.save();
        g.fillStyle = col;
        g.beginPath();
        g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#0f3666';
        g.lineWidth = 1;
        g.stroke();
        g.restore();
      }

      // Particles
      for (const pt of state.particles) {
        g.save();
        g.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        g.fillStyle = pt.color;
        g.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        g.restore();
      }

      // Floating CAD annotations
      for (const ft of state.floatTexts) {
        g.save();
        g.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        g.fillStyle = ft.color;
        g.font = "bold 13px 'SF Mono', 'Courier New', monospace";
        g.textAlign = 'center';
        g.fillText(ft.text, ft.x, ft.y);
        g.restore();
      }

      // Stage Intro Banner inside Arena
      if (state.mode === 'stageIntro') {
        g.save();
        g.fillStyle = 'rgba(11, 41, 79, 0.86)';
        g.fillRect(ARENA_W / 2 - 220, ARENA_H / 2 - 46, 440, 92);
        g.strokeStyle = '#7dd3fc';
        g.lineWidth = 2;
        g.strokeRect(ARENA_W / 2 - 220, ARENA_H / 2 - 46, 440, 92);
        g.fillStyle = '#f0f9ff';
        g.font = "bold 22px 'SF Mono', 'Courier New', monospace";
        g.textAlign = 'center';
        g.fillText(lv.name, ARENA_W / 2, ARENA_H / 2 - 6);
        g.fillStyle = '#bae6fd';
        g.font = "13px 'SF Mono', 'Courier New', monospace";
        g.fillText(lv.subtitle, ARENA_W / 2, ARENA_H / 2 + 22);
        g.restore();
      }

      // Reticle at mouse cursor
      if (state.mode === 'playing') {
        g.save();
        g.translate(mouse.x, mouse.y);
        g.strokeStyle = '#f0f9ff';
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(0, 0, 10, 0, Math.PI * 2);
        g.moveTo(-15, 0); g.lineTo(-6, 0);
        g.moveTo(6, 0); g.lineTo(15, 0);
        g.moveTo(0, -15); g.lineTo(0, -6);
        g.moveTo(0, 6); g.lineTo(0, 15);
        g.stroke();
        g.restore();
      }

      g.restore();

      // Bottom-right CAD Title Block Stamp
      g.save();
      const bx = W - 216;
      const by = H - 30;
      g.fillStyle = 'rgba(15, 54, 102, 0.82)';
      g.fillRect(bx, by, 196, 16);
      g.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      g.lineWidth = 1;
      g.strokeRect(bx, by, 196, 16);
      g.fillStyle = '#7dd3fc';
      g.font = "10px 'Courier New', monospace";
      g.textAlign = 'center';
      g.fillText('WASD移动 · 左键/空格开炮 · 3次反射', bx + 98, by + 11.5);
      g.restore();
    }

    // Boot
    loadLevel(0);
    state.mode = 'title';
    showTitleOverlay();

    ctx.raf((dt, timeSec) => {
      update(dt);
      render(timeSec);
    });

    return {
      restart,
      destroy() {},
    };
  },
};
