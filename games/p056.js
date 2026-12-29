// p056 (#164) 双人冰火神庙协作 (2P Co-op Fire & Ice)
// Visual Style: 玛雅红蓝神殿石雕 (古典与桌游) | Palette: ['#1c1917', '#ef4444', '#38bdf8']

export default {
  id: 'p056',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const g = view.ctx;
    let W = view.w;
    let H = view.h;

    const SW = 800;
    const SH = 480;
    const T = 32; // 25 x 15 grid
    const GRAV = 1220;
    const JUMP_V = -468;
    const RUN_V = 194;

    const PAL = {
      bg: '#1c1917',
      bgDeep: '#12100e',
      stone: '#292524',
      stoneMid: '#3f3a36',
      stoneTop: '#57534e',
      stoneEdge: '#78716c',
      fire: '#ef4444',
      fireBright: '#f97316',
      fireGlow: '#fde047',
      ice: '#38bdf8',
      iceDeep: '#0284c7',
      iceBright: '#e0f2fe',
      acid: '#10b981',
      acidGlow: '#6ee7b7',
      gold: '#f59e0b',
      goldBright: '#fde68a',
      cream: '#fafaf9',
    };

    const LINK_COLORS = {
      gold: '#f59e0b',
      cyan: '#38bdf8',
      amber: '#fb923c',
      emerald: '#34d399',
    };

    // Helper for tile rects (x, y, w, h in tile units)
    const R = (cx, cy, cw, ch) => ({ x: cx * T, y: cy * T, w: cw * T, h: ch * T });

    // 5 Hand-crafted, verified solvable Mayan temple levels
    const LEVELS = [
      {
        name: '第1关 · 双生圣坛',
        hint: '火过熔岩踩金板开吊桥，冰过冰池踩蓝板开吊桥！',
        spawns: [
          { x: 2 * T, y: 12 * T },
          { x: 4 * T, y: 12 * T },
        ],
        solids: [
          R(0, 0, 25, 1), R(0, 14, 25, 1), R(0, 1, 1, 13), R(24, 1, 1, 13),
          // Floor 1 base (row 13)
          R(1, 13, 23, 1),
          // Right stairs up to Floor 2
          R(21, 11, 3, 1),
          R(19, 9, 3, 1),
          // Floor 2 main walkway (row 9)
          R(1, 9, 18, 1),
          // Upper central jewel altar (row 7)
          R(10, 7, 5, 0.6),
        ],
        pools: [
          { type: 'lava', x: 6 * T, y: 13 * T, w: 3 * T },
          { type: 'ice', x: 13 * T, y: 13 * T, w: 3 * T },
        ],
        plates: [
          { id: 'gold', x: 10.2 * T, y: 13 * T, w: 1.5 * T },
          { id: 'cyan', x: 17.2 * T, y: 13 * T, w: 1.5 * T },
        ],
        levers: [],
        bridges: [
          { id: 'gold', x: 6 * T, y: 12.62 * T, w: 3 * T, h: 12, dir: 1 },
          { id: 'cyan', x: 13 * T, y: 12.62 * T, w: 3 * T, h: 12, dir: 1 },
        ],
        gates: [],
        lifts: [],
        boxes: [],
        gems: [
          { type: 'fire', x: 7.5 * T, y: 11.7 * T },
          { type: 'ice', x: 14.5 * T, y: 11.7 * T },
          { type: 'fire', x: 11.3 * T, y: 5.9 * T },
          { type: 'ice', x: 13.7 * T, y: 5.9 * T },
        ],
        doors: [
          { type: 'fire', x: 2.4 * T, y: 9 * T },
          { type: 'ice', x: 5.0 * T, y: 9 * T },
        ],
      },
      {
        name: '第2关 · 升降石台',
        hint: '一人踩金板升石梯送同伴上二层，扳动蓝拉杆放下台阶桥！',
        spawns: [
          { x: 2 * T, y: 12 * T },
          { x: 4 * T, y: 12 * T },
        ],
        solids: [
          R(0, 0, 25, 1), R(0, 14, 25, 1), R(0, 1, 1, 13), R(24, 1, 1, 13),
          // Floor 1
          R(1, 13, 23, 1),
          // Floor 2 (row 8) — leaves cols 20.8..24 open for Gold Lift
          R(4, 8, 16.6, 1),
          // Left steps up to Doors (staggered for clean headroom!)
          R(1, 6.5, 2.0, 0.7),
          R(2.8, 4.8, 6.4, 0.7),
        ],
        pools: [
          { type: 'acid', x: 10.5 * T, y: 13 * T, w: 2 * T },
          { type: 'lava', x: 13 * T, y: 8 * T, w: 2.5 * T },
          { type: 'ice', x: 7 * T, y: 8 * T, w: 2.5 * T },
        ],
        plates: [
          { id: 'gold', x: 15.2 * T, y: 13 * T, w: 1.6 * T },
          { id: 'amber', x: 11 * T, y: 8 * T, w: 1.5 * T },
        ],
        levers: [
          { id: 'cyan', x: 17.5 * T, y: 8 * T },
          { id: 'emerald', x: 5.2 * T, y: 8 * T },
        ],
        bridges: [
          // Staggered Cyan step-bridges deploy after lift rider flips Cyan lever
          { id: 'cyan', x: 17.8 * T, y: 11.2 * T, w: 2.6 * T, h: 12, dir: -1 },
          { id: 'cyan', x: 20.1 * T, y: 9.5 * T, w: 2.6 * T, h: 12, dir: -1 },
          { id: 'amber', x: 13 * T, y: 7.62 * T, w: 2.5 * T, h: 12, dir: -1 },
          { id: 'emerald', x: 7 * T, y: 7.62 * T, w: 2.5 * T, h: 12, dir: -1 },
        ],
        gates: [],
        lifts: [
          { id: 'gold', x: 21.0 * T, y1: 12.4 * T, y2: 8.1 * T, w: 2.6 * T, h: 14 },
        ],
        boxes: [],
        gems: [
          { type: 'fire', x: 14.2 * T, y: 6.7 * T },
          { type: 'ice', x: 8.2 * T, y: 6.7 * T },
          { type: 'fire', x: 11.5 * T, y: 11.1 * T },
          { type: 'ice', x: 8.2 * T, y: 3.7 * T },
        ],
        doors: [
          { type: 'fire', x: 4.3 * T, y: 4.8 * T },
          { type: 'ice', x: 6.9 * T, y: 4.8 * T },
        ],
      },
      {
        name: '第3关 · 巨石祭坛',
        hint: '把雕刻石块推上压力板压住机关，再借拱石与元素池分工通行！',
        spawns: [
          { x: 2 * T, y: 12 * T },
          { x: 3.8 * T, y: 12 * T },
        ],
        solids: [
          R(0, 0, 25, 1), R(0, 14, 25, 1), R(0, 1, 1, 13), R(24, 1, 1, 13),
          // Floor 1
          R(1, 13, 23, 1),
          // Small curb at col 10.5 so stone block #1 stays safely on Gold plate
          R(10.5, 12.65, 0.45, 0.35),
          // Right stairs up to Floor 2
          R(21, 11, 3, 1),
          R(19, 9, 3, 1),
          // Floor 2 (row 9) + curb at col 20.1 for stone block #2 + wall above Cyan Gate
          R(1, 9, 19, 1),
          R(20.1, 8.65, 0.4, 0.35),
          R(5.5, 1, 0.7, 5),
          // Upper arch stones over Floor 2 pools so opposite element can hop safely
          R(12, 7.1, 3, 0.55),
          R(7, 7.1, 3, 0.55),
        ],
        pools: [
          { type: 'acid', x: 11 * T, y: 13 * T, w: 3.8 * T },
          { type: 'lava', x: 12 * T, y: 9 * T, w: 3 * T },
          { type: 'ice', x: 7 * T, y: 9 * T, w: 3 * T },
        ],
        plates: [
          { id: 'gold', x: 8.6 * T, y: 13 * T, w: 1.6 * T },
          { id: 'cyan', x: 18.4 * T, y: 9 * T, w: 1.5 * T },
        ],
        levers: [],
        bridges: [
          { id: 'gold', x: 11 * T, y: 12.62 * T, w: 3.8 * T, h: 12, dir: 1 },
        ],
        gates: [
          { id: 'gold', x: 16.2 * T, y: 10 * T, w: 22, h: 3 * T },
          { id: 'cyan', x: 5.5 * T, y: 6 * T, w: 22, h: 3 * T },
        ],
        lifts: [],
        boxes: [
          { x: 6.2 * T, y: 12 * T },
          { x: 16.2 * T, y: 8 * T },
        ],
        gems: [
          { type: 'fire', x: 13.5 * T, y: 8.0 * T },
          { type: 'ice', x: 13.5 * T, y: 6.0 * T },
          { type: 'ice', x: 8.5 * T, y: 8.0 * T },
          { type: 'fire', x: 8.5 * T, y: 6.0 * T },
        ],
        doors: [
          { type: 'fire', x: 2.1 * T, y: 9 * T },
          { type: 'ice', x: 4.1 * T, y: 9 * T },
        ],
      },
      {
        name: '第4关 · 冰火双塔',
        hint: '上下双层接力开石门！冰踩蓝板放火过关，火踩金板放冰扳杆！',
        spawns: [
          { x: 2.2 * T, y: 12 * T },
          { x: 2.2 * T, y: 7 * T },
        ],
        solids: [
          R(0, 0, 25, 1), R(0, 14, 25, 1), R(0, 1, 1, 13), R(24, 1, 1, 13),
          // Lower wing (row 13)
          R(1, 13, 23, 1),
          // Right open stairwell from Lower to Upper wing
          R(21.6, 11.2, 2.4, 0.7),
          R(19.6, 9.6, 2.2, 0.7),
          // Upper wing (row 8, ends at col 19.5 for open stairwell!)
          R(1, 8, 18.5, 1),
          // Stairs to Summit Altar (row 4.2)
          R(17.2, 6.1, 2.3, 0.7),
          R(8, 4.2, 9, 0.8),
        ],
        pools: [
          { type: 'lava', x: 6 * T, y: 13 * T, w: 3 * T },
          { type: 'ice', x: 16.8 * T, y: 13 * T, w: 3 * T },
          { type: 'ice', x: 5 * T, y: 8 * T, w: 2.8 * T },
        ],
        plates: [
          { id: 'cyan', x: 9.2 * T, y: 8 * T, w: 1.6 * T },
          { id: 'gold', x: 14.0 * T, y: 13 * T, w: 1.6 * T },
        ],
        levers: [
          { id: 'amber', x: 15.8 * T, y: 8 * T },
        ],
        bridges: [
          { id: 'amber', x: 16.8 * T, y: 12.62 * T, w: 3 * T, h: 12, dir: 1 },
        ],
        gates: [
          { id: 'cyan', x: 11.6 * T, y: 9 * T, w: 22, h: 4 * T },
          { id: 'gold', x: 12.8 * T, y: 5 * T, w: 22, h: 3 * T },
        ],
        lifts: [],
        boxes: [],
        gems: [
          { type: 'fire', x: 7.5 * T, y: 11.8 * T },
          { type: 'ice', x: 6.4 * T, y: 6.8 * T },
          { type: 'fire', x: 18.2 * T, y: 11.2 * T },
          { type: 'ice', x: 18.4 * T, y: 4.8 * T },
        ],
        doors: [
          { type: 'fire', x: 10.2 * T, y: 4.2 * T },
          { type: 'ice', x: 14.6 * T, y: 4.2 * T },
        ],
      },
      {
        name: '第5关 · 太阳神巅峰',
        hint: '终极协力：火升石梯送冰推巨石开左阶，再合启天桥共登太阳神殿！',
        spawns: [
          { x: 2.2 * T, y: 12 * T },
          { x: 21.8 * T, y: 12 * T },
        ],
        solids: [
          R(0, 0, 25, 1), R(0, 14, 25, 1), R(0, 1, 1, 13), R(24, 1, 1, 13),
          // Floor 1
          R(1, 13, 23, 1),
          // Floor 2 Left & Right wings (separated by chasm cols 10..15)
          R(4.2, 8, 5.8, 1),
          R(15, 8, 6, 1),
          // Small curb on Floor 2 Right edge so box never falls off into chasm
          R(15.0, 7.65, 0.35, 0.35),
          // Twin pyramid steps to Summit (row 4.2, staggered cleanly!)
          R(7.2, 6.1, 2.2, 0.65),
          R(15.6, 6.1, 2.2, 0.65),
          // Grand Sun-Moon Summit Altar
          R(9.2, 4.2, 6.6, 0.8),
        ],
        pools: [
          { type: 'lava', x: 5.5 * T, y: 13 * T, w: 2.8 * T },
          { type: 'acid', x: 11.2 * T, y: 13 * T, w: 2.6 * T },
          { type: 'ice', x: 16.5 * T, y: 13 * T, w: 2.8 * T },
        ],
        plates: [
          { id: 'gold', x: 9.2 * T, y: 13 * T, w: 1.5 * T },
          { id: 'cyan', x: 15.8 * T, y: 8 * T, w: 1.5 * T },
        ],
        levers: [
          { id: 'amber', x: 5.6 * T, y: 8 * T },
        ],
        bridges: [
          // Staggered Cyan stairs on left wall for Fire to climb up!
          { id: 'cyan', x: 1.0 * T, y: 11.2 * T, w: 2.2 * T, h: 12, dir: 1 },
          { id: 'cyan', x: 2.5 * T, y: 9.5 * T, w: 2.0 * T, h: 12, dir: 1 },
          // Amber central sky-bridge across chasm!
          { id: 'amber', x: 10 * T, y: 8 * T, w: 5 * T, h: 14, dir: 1 },
        ],
        gates: [],
        lifts: [
          { id: 'gold', x: 21.1 * T, y1: 12.4 * T, y2: 8.1 * T, w: 2.6 * T, h: 14 },
        ],
        boxes: [
          { x: 18.6 * T, y: 7 * T },
        ],
        gems: [
          { type: 'fire', x: 6.9 * T, y: 11.8 * T },
          { type: 'ice', x: 17.9 * T, y: 11.8 * T },
          { type: 'fire', x: 8.2 * T, y: 4.9 * T },
          { type: 'ice', x: 16.8 * T, y: 4.9 * T },
          { type: 'fire', x: 11.6 * T, y: 6.8 * T },
          { type: 'ice', x: 13.4 * T, y: 6.8 * T },
        ],
        doors: [
          { type: 'fire', x: 10.7 * T, y: 4.2 * T },
          { type: 'ice', x: 14.3 * T, y: 4.2 * T },
        ],
      },
    ];

    const keys = new Set();
    let scale = 1;
    let offX = 0;
    let offY = 0;
    let levelIdx = 0;
    let phase = 'playing'; // 'playing' | 'dying' | 'levelClear' | 'allClear'
    let phaseTimer = 0;
    let deathMsg = '';
    let totalTime = 0;
    let totalGemsCollected = 0;
    let totalGemsPossible = LEVELS.reduce((acc, lv) => acc + lv.gems.length, 0);
    let levelStartGems = 0;
    let shake = 0;
    let animT = 0;

    // Runtime entities
    let curLevel = null;
    let players = [];
    let plates = [];
    let levers = [];
    let bridges = [];
    let gates = [];
    let lifts = [];
    let boxes = [];
    let gems = [];
    let particles = [];
    let floaters = [];

    // Clickable canvas buttons for iPad convenience
    let resetBtnRect = { x: 0, y: 0, w: 0, h: 0 };
    let rematchBtnRect = { x: 0, y: 0, w: 0, h: 0 };

    function updateViewport() {
      scale = Math.min(W / SW, H / SH);
      offX = Math.floor((W - SW * scale) * 0.5);
      offY = Math.floor((H - SH * scale) * 0.5);
    }

    function addBurst(x, y, color, count = 14, speed = 140, grav = 320, size = 4) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          size: size * (0.6 + Math.random() * 0.8),
          color,
          life: 0.35 + Math.random() * 0.45,
          maxLife: 0.8,
          grav,
        });
      }
    }

    function addFloater(x, y, text, color = PAL.goldBright, size = 15) {
      floaters.push({ x, y, vy: -34, text, color, size, life: 1.15, maxLife: 1.15 });
    }

    function loadLevel(idx, preserveScore = false) {
      levelIdx = idx;
      curLevel = LEVELS[levelIdx];
      if (!preserveScore) {
        totalGemsCollected = levelStartGems;
      } else {
        levelStartGems = totalGemsCollected;
      }

      players = [
        {
          id: 0,
          type: 'fire',
          name: '火娃',
          x: curLevel.spawns[0].x,
          y: curLevel.spawns[0].y,
          w: 20,
          h: 28,
          vx: 0,
          vy: 0,
          facing: 1,
          grounded: false,
          coyote: 0,
          jumpBuf: 0,
          atDoor: false,
          dead: false,
          walkPhase: 0,
        },
        {
          id: 1,
          type: 'ice',
          name: '冰娃',
          x: curLevel.spawns[1].x,
          y: curLevel.spawns[1].y,
          w: 20,
          h: 28,
          vx: 0,
          vy: 0,
          facing: 1,
          grounded: false,
          coyote: 0,
          jumpBuf: 0,
          atDoor: false,
          dead: false,
          walkPhase: 0,
        },
      ];

      plates = curLevel.plates.map((p) => ({ ...p, pressed: false, pressAmt: 0 }));
      levers = curLevel.levers.map((l) => ({ ...l, on: false, cd: 0, wasInside: [false, false] }));
      bridges = curLevel.bridges.map((b) => ({ ...b, progress: 0 }));
      gates = curLevel.gates.map((gt) => ({ ...gt, progress: 0 }));
      lifts = curLevel.lifts.map((lf) => ({ ...lf, y: lf.y1, prevY: lf.y1 }));
      boxes = curLevel.boxes.map((bx) => ({ x: bx.x, y: bx.y, w: 28, h: 28, vx: 0, vy: 0 }));
      gems = curLevel.gems.map((gm) => ({ ...gm, collected: false }));
      particles = [];
      floaters = [];
      phase = 'playing';
      phaseTimer = 0;
      deathMsg = '';
      updateHud();
    }

    function restartGame() {
      totalTime = 0;
      totalGemsCollected = 0;
      levelStartGems = 0;
      ctx.reportState('playing');
      loadLevel(0, true);
    }

    function updateHud() {
      const lvGems = gems.filter((gm) => gm.collected).length;
      const mins = Math.floor(totalTime / 60);
      const secs = Math.floor(totalTime % 60).toString().padStart(2, '0');
      ctx.setHudInfo(`${curLevel.name} (${levelIdx + 1}/5) ｜ 本关宝石 ${lvGems}/${gems.length} ｜ 用时 ${mins}:${secs}`);
    }

    function rectsOverlap(a, b) {
      return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    function getActiveSolids(excludeBox = null) {
      const list = curLevel.solids.slice();
      for (const br of bridges) {
        if (br.progress > 0.42) {
          const curW = br.w * br.progress;
          const bx = br.dir === 1 ? br.x : br.x + (br.w - curW);
          list.push({ x: bx, y: br.y, w: curW, h: br.h });
        }
      }
      for (const gt of gates) {
        const curH = gt.h * (1 - gt.progress);
        if (curH > 4) {
          list.push({ x: gt.x, y: gt.y, w: gt.w, h: curH });
        }
      }
      for (const lf of lifts) {
        list.push({ x: lf.x, y: lf.y, w: lf.w, h: lf.h, lift: lf });
      }
      for (const bx of boxes) {
        if (bx !== excludeBox) {
          list.push({ x: bx.x, y: bx.y, w: bx.w, h: bx.h, box: bx });
        }
      }
      return list;
    }

    function moveBox(bx, dx, dt) {
      const solids = getActiveSolids(bx);
      bx.x += dx;
      for (const s of solids) {
        if (rectsOverlap(bx, s)) {
          if (dx > 0) bx.x = s.x - bx.w;
          else if (dx < 0) bx.x = s.x + s.w;
        }
      }
    }

    function updateBoxes(dt) {
      for (const bx of boxes) {
        bx.vy = Math.min(540, bx.vy + GRAV * dt);
        bx.y += bx.vy * dt;
        const solids = getActiveSolids(bx);
        for (const s of solids) {
          if (rectsOverlap(bx, s)) {
            if (bx.vy > 0) {
              bx.y = s.y - bx.h;
              bx.vy = 0;
            } else if (bx.vy < 0) {
              bx.y = s.y + s.h;
              bx.vy = 0;
            }
          }
        }
      }
    }

    function triggerDeath(p, poolType) {
      if (phase !== 'playing') return;
      p.dead = true;
      phase = 'dying';
      phaseTimer = 0.85;
      shake = 12;
      ctx.audio.sfx('lose', 'wood');
      const col = poolType === 'lava' ? PAL.fireBright : (poolType === 'ice' ? PAL.ice : PAL.acid);
      addBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, col, 24, 190, 260, 5);
      addBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, '#e7e5e4', 14, 130, -90, 5);
      if (poolType === 'acid') deathMsg = '☠️ 踩中剧毒沼泽！重试本关...';
      else if (p.type === 'fire') deathMsg = '💨 火娃掉进冰池熄灭了！重试本关...';
      else deathMsg = '💨 冰娃掉进熔岩融化了！重试本关...';
    }

    function step(dt, t) {
      animT = t;
      if (shake > 0) shake = Math.max(0, shake - dt * 32);

      // Update particles & floaters always
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.vy += pt.grav * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const fl = floaters[i];
        fl.y += fl.vy * dt;
        fl.life -= dt;
        if (fl.life <= 0) floaters.splice(i, 1);
      }

      if (phase === 'dying') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          loadLevel(levelIdx, false);
        }
        return;
      }

      if (phase === 'levelClear') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          if (levelIdx + 1 < LEVELS.length) {
            loadLevel(levelIdx + 1, true);
          } else {
            phase = 'allClear';
            const score = totalGemsCollected * 100 + 1500 + Math.max(0, Math.round(400 - totalTime * 2));
            ctx.reportScore(score);
            ctx.reportState('won');
            ctx.audio.sfx('win', 'guzheng');
          }
        }
        return;
      }

      if (phase === 'allClear') {
        // Celebratory fire & ice fireworks
        if (Math.random() < dt * 3.5) {
          const fx = 120 + Math.random() * (SW - 240);
          const fy = 90 + Math.random() * 170;
          addBurst(fx, fy, Math.random() < 0.5 ? PAL.fire : PAL.ice, 16, 160, 140, 4);
        }
        return;
      }

      totalTime += dt;

      // 1. Evaluate Pressure Plates & Levers -> active link IDs
      const activeLinks = new Set();
      for (const pl of plates) {
        const prev = pl.pressed;
        const zone = { x: pl.x, y: pl.y - 10, w: pl.w, h: 12 };
        let down = false;
        for (const p of players) {
          if (!p.dead && rectsOverlap(p, zone)) down = true;
        }
        for (const bx of boxes) {
          if (rectsOverlap(bx, zone)) down = true;
        }
        pl.pressed = down;
        pl.pressAmt = lerp(pl.pressAmt, down ? 1 : 0, Math.min(1, dt * 16));
        if (down) activeLinks.add(pl.id);
        if (down && !prev) {
          ctx.audio.playTone(440, 0.08, 'triangle', 0.25, 660);
          addBurst(pl.x + pl.w * 0.5, pl.y - 4, LINK_COLORS[pl.id] || PAL.gold, 8, 90, 220, 3);
        }
      }

      for (const lv of levers) {
        if (lv.cd > 0) lv.cd = Math.max(0, lv.cd - dt);
        const zone = { x: lv.x - 14, y: lv.y - 30, w: 28, h: 30 };
        players.forEach((p, idx) => {
          const inside = !p.dead && rectsOverlap(p, zone);
          const manualFlip = idx === 0
            ? (keys.has('KeyS') || keys.has('KeyF'))
            : (keys.has('ArrowDown') || keys.has('Enter'));
          if (inside && (!lv.wasInside[idx] || manualFlip) && lv.cd <= 0) {
            lv.on = !lv.on;
            lv.cd = 0.55;
            ctx.audio.playTone(lv.on ? 520 : 340, 0.11, 'square', 0.22, lv.on ? 780 : 240);
            addBurst(lv.x, lv.y - 16, LINK_COLORS[lv.id] || PAL.gold, 12, 120, 200, 3);
            addFloater(lv.x, lv.y - 34, lv.on ? '机关开启!' : '机关关闭', LINK_COLORS[lv.id] || PAL.gold, 13);
          }
          lv.wasInside[idx] = inside;
        });
        if (lv.on) activeLinks.add(lv.id);
      }

      // 2. Animate Bridges, Gates, Lifts
      for (const br of bridges) {
        const target = activeLinks.has(br.id) ? 1 : 0;
        br.progress = clamp(br.progress + (target - br.progress) * Math.min(1, dt * 6.5) + Math.sign(target - br.progress) * dt * 0.4, 0, 1);
      }
      for (const gt of gates) {
        const target = activeLinks.has(gt.id) ? 1 : 0;
        gt.progress = clamp(gt.progress + (target - gt.progress) * Math.min(1, dt * 6.5) + Math.sign(target - gt.progress) * dt * 0.4, 0, 1);
      }
      for (const lf of lifts) {
        lf.prevY = lf.y;
        const targetY = activeLinks.has(lf.id) ? lf.y2 : lf.y1;
        const dy = targetY - lf.y;
        const maxStep = 145 * dt;
        lf.y += clamp(dy, -maxStep, maxStep);
        const liftDelta = lf.y - lf.prevY;
        if (Math.abs(liftDelta) > 0.001) {
          for (const p of players) {
            const onLift = p.x + p.w > lf.x + 2 && p.x < lf.x + lf.w - 2 && Math.abs((p.y + p.h) - lf.prevY) <= 5;
            if (onLift) {
              p.y += liftDelta;
            }
          }
        }
      }

      // 3. Update Pushable Boxes
      updateBoxes(dt);

      // 4. Update Players (Movement, Platforming, Pushing, Friendly Head-Stand)
      for (let i = 0; i < 2; i++) {
        const p = players[i];
        const moveL = i === 0 ? keys.has('KeyA') : keys.has('ArrowLeft');
        const moveR = i === 0 ? keys.has('KeyD') : keys.has('ArrowRight');
        const dir = (moveR ? 1 : 0) - (moveL ? 1 : 0);

        p.vx = lerp(p.vx, dir * RUN_V, Math.min(1, dt * (p.grounded ? 20 : 12)));
        if (dir !== 0) {
          p.facing = dir;
          if (p.grounded) p.walkPhase += dt * 12;
        }

        if (p.grounded) p.coyote = 0.11;
        else p.coyote = Math.max(0, p.coyote - dt);
        if (p.jumpBuf > 0) p.jumpBuf = Math.max(0, p.jumpBuf - dt);

        if (p.jumpBuf > 0 && p.coyote > 0) {
          p.vy = JUMP_V;
          p.grounded = false;
          p.coyote = 0;
          p.jumpBuf = 0;
          ctx.audio.sfx('jump', 'wood');
          addBurst(p.x + p.w * 0.5, p.y + p.h, p.type === 'fire' ? PAL.fireBright : PAL.ice, 6, 85, 220, 3);
        }

        p.vy = Math.min(620, p.vy + GRAV * dt);

        // Horizontal move + box pushing
        const solids = getActiveSolids();
        const prevX = p.x;
        p.x += p.vx * dt;
        for (const s of solids) {
          if (!rectsOverlap(p, s)) continue;
          if (s.box) {
            const pushDx = p.x - prevX;
            moveBox(s.box, pushDx * 0.65, dt);
            // Refresh box rect and resolve player against box
            if (rectsOverlap(p, s.box)) {
              if (pushDx > 0) p.x = s.box.x - p.w;
              else if (pushDx < 0) p.x = s.box.x + s.box.w;
            }
          } else if (p.grounded && s.y >= p.y + p.h - 14 && s.y < p.y + p.h) {
            // Smooth auto-step onto low drawbridges & curbs without snagging!
            p.y = s.y - p.h;
          } else {
            if (p.vx > 0) p.x = s.x - p.w;
            else if (p.vx < 0) p.x = s.x + s.w;
            p.vx = 0;
          }
        }

        // Vertical move
        const prevY = p.y;
        p.y += p.vy * dt;
        p.grounded = false;
        const solidsV = getActiveSolids();
        for (const s of solidsV) {
          if (!rectsOverlap(p, s)) continue;
          if (p.vy >= 0 && prevY + p.h <= s.y + 10) {
            p.y = s.y - p.h;
            p.vy = 0;
            p.grounded = true;
          } else if (p.vy < 0 && prevY >= s.y + s.h - 10) {
            p.y = s.y + s.h;
            p.vy = 0;
          }
        }

        // Friendly piggyback / standing on partner's head
        const other = players[1 - i];
        if (!other.dead && p.vy >= 0 && prevY + p.h <= other.y + 6 && rectsOverlap(p, other)) {
          p.y = other.y - p.h;
          p.vy = 0;
          p.grounded = true;
        }

        // Ambient elemental trail sparks
        if (Math.abs(p.vx) > 45 && Math.random() < dt * 14) {
          particles.push({
            x: p.x + p.w * 0.5 + (Math.random() - 0.5) * 8,
            y: p.y + p.h - 4,
            vx: -p.vx * 0.15 + (Math.random() - 0.5) * 20,
            vy: -25 - Math.random() * 25,
            size: 2.5 + Math.random() * 2,
            color: p.type === 'fire' ? PAL.fireGlow : PAL.iceBright,
            life: 0.28,
            maxLife: 0.28,
            grav: -30,
          });
        }

        // 5. Pool Hazard Check (pools sit at the top lip of floor tiles)
        for (const pl of curLevel.pools) {
          const footZone = { x: p.x + 4, y: p.y + p.h - 5, w: p.w - 8, h: 7 };
          const poolRect = { x: pl.x + 3, y: pl.y - 3, w: pl.w - 6, h: 10 };
          if (rectsOverlap(footZone, poolRect)) {
            const safe = (pl.type === 'lava' && p.type === 'fire') || (pl.type === 'ice' && p.type === 'ice');
            if (!safe) {
              triggerDeath(p, pl.type);
              return;
            }
          }
        }

        // 6. Gem Collection
        for (const gm of gems) {
          if (gm.collected || gm.type !== p.type) continue;
          const dist = Math.hypot((p.x + p.w * 0.5) - gm.x, (p.y + p.h * 0.5) - gm.y);
          if (dist < 22) {
            gm.collected = true;
            totalGemsCollected++;
            ctx.audio.sfx('coin', 'guzheng');
            addBurst(gm.x, gm.y, gm.type === 'fire' ? PAL.fire : PAL.ice, 16, 150, 120, 4);
            addFloater(gm.x, gm.y - 12, gm.type === 'fire' ? '+1 红宝石' : '+1 蓝宝石', gm.type === 'fire' ? PAL.fireGlow : PAL.iceBright, 13);
            updateHud();
          }
        }

        // 7. Door Check
        const myDoor = curLevel.doors.find((d) => d.type === p.type);
        if (myDoor) {
          const cx = p.x + p.w * 0.5;
          const cy = p.y + p.h;
          p.atDoor = Math.abs(cx - myDoor.x) < 20 && Math.abs(cy - myDoor.y) < 14;
        }
      }

      // Check both heroes at doors -> Level Clear!
      if (players[0].atDoor && players[1].atDoor) {
        phase = 'levelClear';
        phaseTimer = 1.55;
        ctx.audio.sfx('win', 'guzheng');
        for (const d of curLevel.doors) {
          addBurst(d.x, d.y - 24, d.type === 'fire' ? PAL.fireGlow : PAL.iceBright, 22, 180, 100, 4);
        }
        const allLvGems = gems.every((gm) => gm.collected);
        addFloater(SW * 0.5, 160, allLvGems ? '✨ 完美通关! 全宝石收集! ✨' : '✦ 双人协力通关! ✦', PAL.goldBright, 22);
      }
    }

    function drawMayanBg() {
      // Deep obsidian basalt stone backdrop
      const grad = g.createLinearGradient(0, 0, 0, SH);
      grad.addColorStop(0, '#141210');
      grad.addColorStop(0.5, PAL.bg);
      grad.addColorStop(1, '#12100e');
      g.fillStyle = grad;
      g.fillRect(0, 0, SW, SH);

      // Subtle carved Mayan stone brick background pattern
      g.strokeStyle = 'rgba(120, 113, 108, 0.08)';
      g.lineWidth = 1;
      for (let row = 1; row < 14; row++) {
        const y = row * T;
        g.beginPath();
        g.moveTo(T, y);
        g.lineTo(SW - T, y);
        g.stroke();
        const offset = (row % 2) * (T * 0.5);
        for (let x = T + offset; x < SW - T; x += T * 2) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y + T);
          g.stroke();
        }
      }

      // Mayan stepped sun-moon medallion relief in background center
      g.save();
      g.translate(SW * 0.5, SH * 0.52);
      g.strokeStyle = 'rgba(239, 68, 68, 0.08)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, 118, Math.PI * 0.5, Math.PI * 1.5);
      g.stroke();
      g.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      g.beginPath();
      g.arc(0, 0, 118, -Math.PI * 0.5, Math.PI * 0.5);
      g.stroke();
      g.strokeStyle = 'rgba(245, 158, 11, 0.07)';
      g.lineWidth = 2;
      g.strokeRect(-72, -72, 144, 144);
      g.rotate(Math.PI / 4);
      g.strokeRect(-72, -72, 144, 144);
      g.restore();

      // Atmospheric Red & Blue Mayan wall torches
      const torches = [
        { x: 112, y: 120, col: PAL.fire },
        { x: SW - 112, y: 120, col: PAL.ice },
        { x: 112, y: 310, col: PAL.fire },
        { x: SW - 112, y: 310, col: PAL.ice },
      ];
      for (const tc of torches) {
        const flick = 4 + Math.sin(animT * 9 + tc.x) * 2.5;
        const rg = g.createRadialGradient(tc.x, tc.y, 4, tc.x, tc.y, 58 + flick);
        rg.addColorStop(0, tc.col === PAL.fire ? 'rgba(239,68,68,0.22)' : 'rgba(56,189,248,0.22)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.beginPath();
        g.arc(tc.x, tc.y, 62, 0, Math.PI * 2);
        g.fill();

        // Stone sconce
        g.fillStyle = '#44403c';
        g.fillRect(tc.x - 7, tc.y + 4, 14, 10);
        // Flame
        g.fillStyle = tc.col;
        g.beginPath();
        g.moveTo(tc.x - 5, tc.y + 4);
        g.quadraticCurveTo(tc.x, tc.y - 10 - flick * 0.5, tc.x + 5, tc.y + 4);
        g.fill();
      }
    }

    function drawStoneBlock(r) {
      g.fillStyle = PAL.stone;
      g.fillRect(r.x, r.y, r.w, r.h);

      // Carved stone top highlight & bevel
      g.fillStyle = PAL.stoneTop;
      g.fillRect(r.x, r.y, r.w, 4);
      g.fillStyle = '#141210';
      g.fillRect(r.x, r.y + r.h - 3, r.w, 3);

      g.strokeStyle = '#57534e';
      g.lineWidth = 1;
      g.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);

      // Subtle Mayan greca notches along wide stone floors
      if (r.w >= T * 3 && r.h >= 18) {
        g.fillStyle = 'rgba(245, 158, 11, 0.14)';
        for (let gx = r.x + 10; gx < r.x + r.w - 14; gx += 32) {
          g.fillRect(gx, r.y + 8, 12, 3);
          g.fillRect(gx + 3, r.y + 13, 6, 3);
        }
      }
    }

    function drawPools() {
      for (const pl of curLevel.pools) {
        const isLava = pl.type === 'lava';
        const isIce = pl.type === 'ice';
        const baseCol = isLava ? '#b91c1c' : (isIce ? '#0369a1' : '#047857');
        const topCol = isLava ? PAL.fireBright : (isIce ? PAL.ice : PAL.acid);
        const hiCol = isLava ? PAL.fireGlow : (isIce ? PAL.iceBright : PAL.acidGlow);

        // Recessed basin
        g.fillStyle = '#0c0a09';
        g.fillRect(pl.x - 2, pl.y - 2, pl.w + 4, 18);
        g.fillStyle = baseCol;
        g.fillRect(pl.x, pl.y, pl.w, 15);

        // Animated surface wave
        g.fillStyle = topCol;
        g.beginPath();
        g.moveTo(pl.x, pl.y + 8);
        for (let wx = 0; wx <= pl.w; wx += 8) {
          const wy = pl.y + Math.sin(animT * 5 + wx * 0.14 + pl.x) * 2.2;
          g.lineTo(pl.x + wx, wy);
        }
        g.lineTo(pl.x + pl.w, pl.y + 15);
        g.lineTo(pl.x, pl.y + 15);
        g.closePath();
        g.fill();

        // Rising glowing bubbles
        for (let b = 0; b < 3; b++) {
          const bx = pl.x + ((b + 0.5) / 3) * pl.w + Math.sin(animT * 2 + b * 2) * 8;
          const phaseB = (animT * 1.4 + b * 0.37) % 1;
          const by = pl.y + 4 - phaseB * 12;
          g.fillStyle = hiCol;
          g.globalAlpha = 1 - phaseB;
          g.beginPath();
          g.arc(bx, by, 2.5 * (1 - phaseB * 0.4), 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
      }
    }

    function drawLinkRuneLines() {
      // Subtle dashed glowing rune lines connecting switches to their mechanisms
      const sources = [
        ...plates.map((p) => ({ id: p.id, x: p.x + p.w * 0.5, y: p.y - 3, active: p.pressed })),
        ...levers.map((l) => ({ id: l.id, x: l.x, y: l.y - 12, active: l.on })),
      ];
      const targets = [
        ...bridges.map((b) => ({ id: b.id, x: b.x + b.w * 0.5, y: b.y + b.h * 0.5 })),
        ...gates.map((gt) => ({ id: gt.id, x: gt.x + gt.w * 0.5, y: gt.y + gt.h * 0.5 })),
        ...lifts.map((lf) => ({ id: lf.id, x: lf.x + lf.w * 0.5, y: lf.y + lf.h * 0.5 })),
      ];
      g.save();
      g.setLineDash([5, 6]);
      g.lineWidth = 1.5;
      for (const s of sources) {
        for (const tg of targets) {
          if (s.id !== tg.id) continue;
          g.strokeStyle = LINK_COLORS[s.id] || PAL.gold;
          g.globalAlpha = s.active ? 0.55 : 0.16;
          g.beginPath();
          g.moveTo(s.x, s.y);
          g.lineTo(tg.x, tg.y);
          g.stroke();
        }
      }
      g.restore();
    }

    function drawMechanisms() {
      // Bridges
      for (const br of bridges) {
        const col = LINK_COLORS[br.id] || PAL.gold;
        // Anchor socket
        g.fillStyle = '#44403c';
        g.fillRect(br.dir === 1 ? br.x - 4 : br.x + br.w - 4, br.y - 2, 8, br.h + 4);
        if (br.progress > 0.03) {
          const curW = br.w * br.progress;
          const bx = br.dir === 1 ? br.x : br.x + (br.w - curW);
          g.fillStyle = '#57534e';
          g.fillRect(bx, br.y, curW, br.h);
          g.fillStyle = col;
          g.fillRect(bx, br.y, curW, 3);
          g.strokeStyle = '#1c1917';
          g.lineWidth = 1;
          g.strokeRect(bx, br.y, curW, br.h);
        }
      }

      // Gates
      for (const gt of gates) {
        const col = LINK_COLORS[gt.id] || PAL.gold;
        const curH = gt.h * (1 - gt.progress);
        if (curH > 3) {
          g.fillStyle = '#44403c';
          g.fillRect(gt.x, gt.y, gt.w, curH);
          g.fillStyle = col;
          g.fillRect(gt.x + 3, gt.y + 4, 4, Math.max(0, curH - 8));
          g.fillRect(gt.x + gt.w - 7, gt.y + 4, 4, Math.max(0, curH - 8));
          g.strokeStyle = '#0c0a09';
          g.lineWidth = 1.5;
          g.strokeRect(gt.x, gt.y, gt.w, curH);
        }
      }

      // Lifts
      for (const lf of lifts) {
        const col = LINK_COLORS[lf.id] || PAL.gold;
        // Vertical track rail
        g.strokeStyle = 'rgba(245, 158, 11, 0.22)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(lf.x + lf.w * 0.5, Math.min(lf.y1, lf.y2));
        g.lineTo(lf.x + lf.w * 0.5, Math.max(lf.y1, lf.y2) + lf.h);
        g.stroke();

        g.fillStyle = '#44403c';
        g.fillRect(lf.x, lf.y, lf.w, lf.h);
        g.fillStyle = col;
        g.fillRect(lf.x, lf.y, lf.w, 4);
        g.strokeStyle = '#0c0a09';
        g.lineWidth = 1.5;
        g.strokeRect(lf.x, lf.y, lf.w, lf.h);
      }

      // Pressure plates
      for (const pl of plates) {
        const col = LINK_COLORS[pl.id] || PAL.gold;
        const h = 7 - pl.pressAmt * 4;
        g.fillStyle = '#292524';
        g.fillRect(pl.x - 2, pl.y - 3, pl.w + 4, 4);
        g.fillStyle = col;
        g.fillRect(pl.x, pl.y - h, pl.w, h);
        if (pl.pressed) {
          g.fillStyle = '#ffffff';
          g.globalAlpha = 0.35;
          g.fillRect(pl.x + 2, pl.y - h, pl.w - 4, 2);
          g.globalAlpha = 1;
        }
      }

      // Levers
      for (const lv of levers) {
        const col = LINK_COLORS[lv.id] || PAL.gold;
        g.fillStyle = '#44403c';
        g.fillRect(lv.x - 10, lv.y - 6, 20, 6);
        const angle = lv.on ? 0.58 : -0.58;
        g.save();
        g.translate(lv.x, lv.y - 5);
        g.rotate(angle);
        g.fillStyle = '#a8a29e';
        g.fillRect(-2.5, -22, 5, 22);
        g.fillStyle = col;
        g.beginPath();
        g.arc(0, -23, 6, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Pushable Mayan Stone Blocks
      for (const bx of boxes) {
        g.fillStyle = '#57534e';
        g.fillRect(bx.x, bx.y, bx.w, bx.h);
        g.fillStyle = '#78716c';
        g.fillRect(bx.x + 3, bx.y + 3, bx.w - 6, bx.h - 6);
        g.strokeStyle = '#1c1917';
        g.lineWidth = 2;
        g.strokeRect(bx.x, bx.y, bx.w, bx.h);
        // Carved Mayan spiral square symbol on boulder
        g.strokeStyle = PAL.gold;
        g.lineWidth = 1.8;
        g.strokeRect(bx.x + 8, bx.y + 8, bx.w - 16, bx.h - 16);
      }
    }

    function drawDoors() {
      for (const d of curLevel.doors) {
        const isFire = d.type === 'fire';
        const accent = isFire ? PAL.fire : PAL.ice;
        const glow = isFire ? PAL.fireGlow : PAL.iceBright;
        const p = players[isFire ? 0 : 1];
        const lit = p && p.atDoor;
        const dw = 38;
        const dh = 50;
        const dx = d.x - dw * 0.5;
        const dy = d.y - dh;

        // Carved stone portal frame
        g.fillStyle = '#44403c';
        g.fillRect(dx - 5, dy - 6, dw + 10, dh + 6);
        g.fillStyle = lit ? accent : '#141210';
        g.fillRect(dx, dy, dw, dh);

        // Inner portal glow when matching hero stands inside
        if (lit) {
          g.fillStyle = glow;
          g.globalAlpha = 0.45 + Math.sin(animT * 8) * 0.15;
          g.fillRect(dx + 4, dy + 4, dw - 8, dh - 4);
          g.globalAlpha = 1;
        }

        // Mayan Sun (Fire) or Moon-Crystal (Ice) emblem
        g.strokeStyle = accent;
        g.lineWidth = 2.2;
        g.strokeRect(dx, dy, dw, dh);
        g.fillStyle = lit ? '#ffffff' : accent;
        g.beginPath();
        if (isFire) {
          g.moveTo(d.x, dy + 10);
          g.lineTo(d.x + 9, dy + 25);
          g.lineTo(d.x, dy + 34);
          g.lineTo(d.x - 9, dy + 25);
        } else {
          g.arc(d.x, dy + 23, 9, 0, Math.PI * 2);
        }
        g.fill();

        // Tiny label
        g.fillStyle = accent;
        g.font = 'bold 10px sans-serif';
        g.textAlign = 'center';
        g.fillText(isFire ? '火门' : '冰门', d.x, dy - 10);
      }
    }

    function drawGems() {
      for (const gm of gems) {
        if (gm.collected) continue;
        const bob = Math.sin(animT * 4.5 + gm.x * 0.1) * 3.5;
        const isFire = gm.type === 'fire';
        const col = isFire ? PAL.fire : PAL.ice;
        const hi = isFire ? PAL.fireGlow : PAL.iceBright;
        const gx = gm.x;
        const gy = gm.y + bob;

        g.save();
        g.translate(gx, gy);
        // Soft aura
        g.fillStyle = isFire ? 'rgba(239,68,68,0.22)' : 'rgba(56,189,248,0.22)';
        g.beginPath();
        g.arc(0, 0, 14, 0, Math.PI * 2);
        g.fill();

        // Faceted diamond gem
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, -10);
        g.lineTo(8, -2);
        g.lineTo(0, 10);
        g.lineTo(-8, -2);
        g.closePath();
        g.fill();

        g.fillStyle = hi;
        g.beginPath();
        g.moveTo(0, -8);
        g.lineTo(4, -2);
        g.lineTo(0, 2);
        g.lineTo(-4, -2);
        g.closePath();
        g.fill();
        g.restore();
      }
    }

    function drawHero(p) {
      const keyPfx = p.type === 'fire' ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.2, 185) : p.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.2, 185) : p.y;
      if (p.dead) return;
      const cx = vx + p.w * 0.5;
      const by = vy + p.h;
      const isFire = p.type === 'fire';
      const bob = p.grounded && Math.abs(p.vx) > 20 ? Math.abs(Math.sin(p.walkPhase)) * 2.5 : 0;

      g.save();
      g.translate(cx, by - bob);

      // Soft elemental aura
      const aura = g.createRadialGradient(0, -14, 3, 0, -14, 24);
      aura.addColorStop(0, isFire ? 'rgba(239,68,68,0.32)' : 'rgba(56,189,248,0.32)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = aura;
      g.beginPath();
      g.arc(0, -14, 24, 0, Math.PI * 2);
      g.fill();

      // Little animated feet
      const stride = p.grounded && Math.abs(p.vx) > 15 ? Math.sin(p.walkPhase) * 4 : 0;
      g.fillStyle = isFire ? '#991b1b' : '#0369a1';
      g.fillRect(-7 + stride, -5, 5, 5);
      g.fillRect(2 - stride, -5, 5, 5);

      if (isFire) {
        // Fire Spirit teardrop flame body
        const flick = Math.sin(animT * 18) * 2.5;
        g.fillStyle = PAL.fire;
        g.beginPath();
        g.moveTo(-10, -5);
        g.quadraticCurveTo(-12, -18, -4, -26);
        g.lineTo(0 + flick * 0.6, -33 - Math.abs(flick * 0.5));
        g.lineTo(5, -24);
        g.quadraticCurveTo(12, -18, 10, -5);
        g.closePath();
        g.fill();

        // Inner bright flame core
        g.fillStyle = PAL.fireBright;
        g.beginPath();
        g.moveTo(-6, -6);
        g.quadraticCurveTo(-7, -16, 0, -25);
        g.quadraticCurveTo(7, -16, 6, -6);
        g.closePath();
        g.fill();
      } else {
        // Ice Spirit faceted crystal & frost crown body
        g.fillStyle = PAL.ice;
        g.beginPath();
        g.moveTo(-9, -5);
        g.lineTo(-11, -18);
        g.lineTo(-6, -26);
        g.lineTo(0, -32);
        g.lineTo(6, -26);
        g.lineTo(11, -18);
        g.lineTo(9, -5);
        g.closePath();
        g.fill();

        g.fillStyle = PAL.iceBright;
        g.beginPath();
        g.moveTo(-4, -8);
        g.lineTo(-5, -18);
        g.lineTo(0, -26);
        g.lineTo(5, -18);
        g.lineTo(4, -8);
        g.closePath();
        g.fill();
      }

      // Expressive glowing eyes facing movement direction
      const ex = p.facing * 2.5;
      g.fillStyle = isFire ? PAL.fireGlow : '#ffffff';
      g.fillRect(-5 + ex, -18, 3.5, 4.5);
      g.fillRect(1.5 + ex, -18, 3.5, 4.5);
      g.fillStyle = '#1c1917';
      g.fillRect(-4 + ex + p.facing * 0.8, -16.5, 1.8, 2.2);
      g.fillRect(2.5 + ex + p.facing * 0.8, -16.5, 1.8, 2.2);

      // Tiny P1/P2 marker above head
      g.fillStyle = isFire ? '#fca5a5' : '#bae6fd';
      g.font = 'bold 9px sans-serif';
      g.textAlign = 'center';
      g.fillText(isFire ? 'P1' : 'P2', 0, -35);

      g.restore();
    }

    function drawHud() {
      // Top carved stone HUD strip (fits in row 0: y=0..32)
      g.fillStyle = 'rgba(20, 18, 16, 0.92)';
      g.fillRect(0, 0, SW, 32);
      g.fillStyle = PAL.gold;
      g.fillRect(0, 31, SW, 1.5);

      g.textAlign = 'left';
      g.fillStyle = PAL.goldBright;
      g.font = 'bold 13px sans-serif';
      g.fillText(`${curLevel.name}  (${levelIdx + 1}/5)`, 14, 21);

      // Hint in center
      g.textAlign = 'center';
      g.fillStyle = '#d6d3d1';
      g.font = '12px sans-serif';
      g.fillText(curLevel.hint, SW * 0.5 + 10, 21);

      // Gem counter & clickable Reset Level button on right
      const lvGems = gems.filter((gm) => gm.collected).length;
      g.textAlign = 'right';
      g.fillStyle = PAL.cream;
      g.font = 'bold 12px sans-serif';
      g.fillText(`💎 ${lvGems}/${gems.length}`, SW - 102, 21);

      const rx = SW - 90;
      const ry = 5;
      const rw = 78;
      const rh = 22;
      resetBtnRect = { x: offX + rx * scale, y: offY + ry * scale, w: rw * scale, h: rh * scale };
      g.fillStyle = '#44403c';
      g.fillRect(rx, ry, rw, rh);
      g.strokeStyle = PAL.gold;
      g.lineWidth = 1;
      g.strokeRect(rx, ry, rw, rh);
      g.textAlign = 'center';
      g.fillStyle = PAL.goldBright;
      g.font = 'bold 11px sans-serif';
      g.fillText('重玩本关(R)', rx + rw * 0.5, ry + 15);

      // Bottom stone control strip (row 14: y=448..480)
      g.fillStyle = 'rgba(20, 18, 16, 0.92)';
      g.fillRect(0, SH - 32, SW, 32);
      g.fillStyle = 'rgba(120, 113, 108, 0.45)';
      g.fillRect(0, SH - 32, SW, 1);

      g.font = 'bold 12px sans-serif';
      g.textAlign = 'left';
      g.fillStyle = '#fca5a5';
      g.fillText('🔥 P1火娃: A/D 移动 · W 跳（避冰池）', 18, SH - 12);
      g.textAlign = 'right';
      g.fillStyle = '#bae6fd';
      g.fillText('❄️ P2冰娃: J/L 移动 · I 跳（避熔岩）', SW - 18, SH - 12);
      g.textAlign = 'center';
      g.fillStyle = '#a8a29e';
      g.font = '11px sans-serif';
      g.fillText('双人同时站入各自神门即通关', SW * 0.5, SH - 12);
    }

    function drawOverlays() {
      if (phase === 'dying') {
        g.fillStyle = 'rgba(20, 10, 10, 0.58)';
        g.fillRect(SW * 0.5 - 190, SH * 0.5 - 32, 380, 64);
        g.strokeStyle = PAL.fire;
        g.lineWidth = 2.5;
        g.strokeRect(SW * 0.5 - 190, SH * 0.5 - 32, 380, 64);
        g.textAlign = 'center';
        g.fillStyle = PAL.cream;
        g.font = 'bold 18px sans-serif';
        g.fillText(deathMsg, SW * 0.5, SH * 0.5 + 6);
      } else if (phase === 'levelClear') {
        g.fillStyle = 'rgba(20, 18, 16, 0.72)';
        g.fillRect(SW * 0.5 - 190, SH * 0.5 - 42, 380, 84);
        g.strokeStyle = PAL.gold;
        g.lineWidth = 3;
        g.strokeRect(SW * 0.5 - 190, SH * 0.5 - 42, 380, 84);
        g.textAlign = 'center';
        g.fillStyle = PAL.goldBright;
        g.font = 'bold 22px sans-serif';
        g.fillText(`${curLevel.name} · 通关!`, SW * 0.5, SH * 0.5 - 6);
        g.fillStyle = PAL.cream;
        g.font = '13px sans-serif';
        g.fillText(levelIdx + 1 < LEVELS.length ? '正在开启下一座玛雅神殿...' : '即将解锁终极太阳神宝藏!', SW * 0.5, SH * 0.5 + 22);
      } else if (phase === 'allClear') {
        g.fillStyle = 'rgba(18, 16, 14, 0.86)';
        g.fillRect(0, 0, SW, SH);

        g.fillStyle = '#292524';
        g.fillRect(SW * 0.5 - 230, 84, 460, 292);
        g.strokeStyle = PAL.gold;
        g.lineWidth = 4;
        g.strokeRect(SW * 0.5 - 230, 84, 460, 292);

        g.textAlign = 'center';
        g.fillStyle = PAL.goldBright;
        g.font = 'bold 26px sans-serif';
        g.fillText('🏆 冰火神庙 · 五关全破! 🏆', SW * 0.5, 136);

        const mins = Math.floor(totalTime / 60);
        const secs = Math.floor(totalTime % 60).toString().padStart(2, '0');
        const ratio = totalGemsCollected / Math.max(1, totalGemsPossible);
        const rank = ratio >= 1 ? 'S 传奇双星' : (ratio >= 0.75 ? 'A 默契搭档' : 'B 神庙探险家');

        g.fillStyle = PAL.cream;
        g.font = 'bold 16px sans-serif';
        g.fillText(`宝石收集：${totalGemsCollected} / ${totalGemsPossible}`, SW * 0.5, 182);
        g.fillText(`通关用时：${mins}分 ${secs}秒`, SW * 0.5, 212);
        g.fillStyle = PAL.ice;
        g.font = 'bold 20px sans-serif';
        g.fillText(`双人评级：${rank}`, SW * 0.5, 254);

        const bx = SW * 0.5 - 115;
        const by = 294;
        const bw = 230;
        const bh = 48;
        rematchBtnRect = { x: offX + bx * scale, y: offY + by * scale, w: bw * scale, h: bh * scale };
        g.fillStyle = PAL.gold;
        g.fillRect(bx, by, bw, bh);
        g.strokeStyle = PAL.cream;
        g.lineWidth = 2;
        g.strokeRect(bx, by, bw, bh);
        g.fillStyle = '#1c1917';
        g.font = 'bold 16px sans-serif';
        g.fillText('再闯神庙 (F / O / 点击)', SW * 0.5, by + 30);
      }
    }

    function render() {
      g.fillStyle = '#0e0c0a';
      g.fillRect(0, 0, W, H);

      g.save();
      const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      g.translate(offX + sx * scale, offY + sy * scale);
      g.scale(scale, scale);

      drawMayanBg();
      drawLinkRuneLines();

      // Solid stone architecture
      for (const s of curLevel.solids) {
        drawStoneBlock(s);
      }

      drawPools();
      drawDoors();
      drawMechanisms();
      drawGems();

      // Heroes
      players.forEach(drawHero);

      // Particles
      for (const pt of particles) {
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.fillStyle = pt.color;
        g.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }
      g.globalAlpha = 1;

      // Floating callouts
      for (const fl of floaters) {
        g.globalAlpha = clamp(fl.life / fl.maxLife, 0, 1);
        g.font = `bold ${fl.size}px sans-serif`;
        g.textAlign = 'center';
        g.fillStyle = '#0c0a09';
        g.fillText(fl.text, fl.x + 1.5, fl.y + 1.5);
        g.fillStyle = fl.color;
        g.fillText(fl.text, fl.x, fl.y);
      }
      g.globalAlpha = 1;

      drawHud();
      drawOverlays();
      g.restore();
    }

    // Keyboard input (ctx.onKey transparently maps I/J/K/L/O -> Arrows/Enter!)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);

      if (phase === 'allClear') {
        if (!e.repeat && (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space')) {
          restartGame();
        }
        return;
      }

      if (!e.repeat) {
        if (e.code === 'KeyW') players[0].jumpBuf = 0.12;
        if (e.code === 'ArrowUp') players[1].jumpBuf = 0.12;
        if (e.code === 'KeyR' && phase === 'playing') {
          ctx.audio.sfx('click', 'wood');
          loadLevel(levelIdx, false);
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (phase === 'allClear') {
        if (
          px >= rematchBtnRect.x && px <= rematchBtnRect.x + rematchBtnRect.w &&
          py >= rematchBtnRect.y && py <= rematchBtnRect.y + rematchBtnRect.h
        ) {
          restartGame();
        }
        return;
      }

      if (
        phase === 'playing' &&
        px >= resetBtnRect.x && px <= resetBtnRect.x + resetBtnRect.w &&
        py >= resetBtnRect.y && py <= resetBtnRect.y + resetBtnRect.h
      ) {
        ctx.audio.sfx('click', 'wood');
        loadLevel(levelIdx, false);
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      updateViewport();
    });

    updateViewport();
    restartGame();
    ctx.raf((dt, t) => {
      step(dt, t);
      render();
    });

    return {
      destroy() {
        view.canvas.remove();
      },
      restart() {
        restartGame();
      },
    };
  },
};
