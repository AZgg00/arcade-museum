// g053.js — 黄金神殿推箱子 (16-bit Temple Sokoban)
// 16-bit SNES像素风格：15关BFS验证精妙神殿谜题、流沙填坑架桥机制、完整撤销栈、最佳步数三星评级

export default {
  id: 'g053',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;

    // 15 BFS-verified levels with exact optimal step par
    const LEVELS = [
      {
        name: '日晷前厅', par: 5, hint: '将所有黄金圣箱推到翡翠莲台 [◆] 上',
        map: ['#######', '#  .  #', '#  $  #', '#.$@$.#', '#     #', '#######'],
      },
      {
        name: '圣甲虫库', par: 15, hint: '注意留出绕背空间，避免把箱子推进死角',
        map: ['########', '# .  . #', '#  ##  #', '# $@$  #', '#  $   #', '#   .  #', '########'],
      },
      {
        name: '黄金密室', par: 20, hint: '巧妙利用中央石柱的左右通道周旋',
        map: ['#########', '#   #   #', '# $   $ #', '#  #.#  #', '# .@$ . #', '#       #', '#########'],
      },
      {
        name: '双柱回廊', par: 28, hint: '按 Z 可无限撤销，R 键随时重开本关',
        map: ['########', '#   # .#', '# $    #', '#  ##$.#', '#@ $  .#', '#      #', '########'],
      },
      {
        name: '翡翠祭坛', par: 42, hint: '先规划好三座箱子进入上方祭坛的先后顺序',
        map: ['########', '#  ... #', '# ###  #', '#  $ $ #', '#@ $   #', '#      #', '########'],
      },
      {
        name: '流沙渡口', par: 12, hint: '新机关！将一只圣箱推入流沙陷坑，填平为可通行沙桥！',
        map: ['#########', '#   #   #', '#@$ ~ . #', '# $ #   #', '#   #   #', '#########'],
      },
      {
        name: '太阳石室', par: 13, hint: '流沙既可封路，也可借箱填桥直通对岸',
        map: ['#########', '# . # . #', '#   ~   #', '# $ @ $ #', '#  $#$  #', '#   ~   #', '#########'],
      },
      {
        name: '沙桥试炼', par: 16, hint: '小心分配多余的箱子去填补正确的流沙口',
        map: ['#########', '#  ~   .#', '# $@$ ###', '#  #  ~.#', '#  $ $  #', '#       #', '#########'],
      },
      {
        name: '流沙迷津', par: 23, hint: '先架好关键通道，再将剩余圣箱送达祭坛',
        map: ['##########', '#   ~  ..#', '#@$ # $  #', '# $ ~    #', '#   #  $ #', '#       .#', '##########'],
      },
      {
        name: '沙渊桥墩', par: 26, hint: '思考哪一处流沙必须填平，哪一处可以绕行',
        map: ['##########', '# . ~ .  #', '#  ###   #', '#@$ $ $  #', '#   ~ $  #', '#   #   .#', '##########'],
      },
      {
        name: '法老密库', par: 23, hint: '对称密室的四重圣箱归位试炼',
        map: ['#########', '# .   . #', '# $ # $ #', '#  #@#  #', '# $   $ #', '# .   . #', '#########'],
      },
      {
        name: '神殿回环', par: 33, hint: '利用下层走廊逐个调换位置',
        map: ['#########', '#  ...  #', '# # # # #', '# $ $ $ #', '#   @   #', '#       #', '#########'],
      },
      {
        name: '沉沙长廊', par: 36, hint: '将右侧密室作为双圣箱的最终归宿',
        map: ['#########', '#   # ..#', '#@$ ~   #', '# $ #   #', '#  $#   #', '#   ~   #', '#########'],
      },
      {
        name: '双流沙阵', par: 36, hint: '上下两道流沙沟壑需要精准调配四只圣箱',
        map: ['#########', '# . #   #', '#   ~ $ #', '## ## @ #', '# . ~ $ #', '#   #$$ #', '#   #   #', '#########'],
      },
      {
        name: '黄金圣殿', par: 18, hint: '终极圣殿！填沙架桥并点亮全部三座翡翠莲台！',
        map: ['##########', '#.. #  . #', '#   ~  $ #', '# $ # @  #', '# $ ~ $  #', '#   # $  #', '#        #', '##########'],
      },
    ];

    container.style.background = '#2a1f16';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';

    const view = createHiDPICanvas(container, { pixelated: true });
    const c = view.ctx;

    // --- 16-bit SNES Pixel Art Tile Sprites (16x16 offscreen canvases) ---
    function makeSprite(drawFn) {
      const cv = document.createElement('canvas');
      cv.width = 16;
      cv.height = 16;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      drawFn(g);
      return cv;
    }

    const SPRITES = {
      wall: makeSprite((g) => {
        g.fillStyle = '#4a3525';
        g.fillRect(0, 0, 16, 16);
        // Beveled temple sandstone blocks
        g.fillStyle = '#7c5a3c';
        g.fillRect(1, 1, 14, 6);
        g.fillRect(1, 9, 6, 6);
        g.fillRect(9, 9, 6, 6);
        // Top highlight
        g.fillStyle = '#a67c52';
        g.fillRect(1, 1, 14, 1);
        g.fillRect(1, 9, 6, 1);
        g.fillRect(9, 9, 6, 1);
        // Gold temple inlay trim
        g.fillStyle = '#d97706';
        g.fillRect(3, 3, 10, 2);
        g.fillStyle = '#fbbf24';
        g.fillRect(4, 3, 8, 1);
        // Shadow seams
        g.fillStyle = '#24180f';
        g.fillRect(0, 7, 16, 2);
        g.fillRect(7, 8, 2, 8);
        g.fillRect(0, 15, 16, 1);
      }),

      floorA: makeSprite((g) => {
        g.fillStyle = '#382a1e';
        g.fillRect(0, 0, 16, 16);
        g.fillStyle = '#423224';
        g.fillRect(1, 1, 14, 14);
        g.fillStyle = '#32251b';
        g.fillRect(3, 4, 2, 1);
        g.fillRect(10, 11, 2, 1);
      }),

      floorB: makeSprite((g) => {
        g.fillStyle = '#34261c';
        g.fillRect(0, 0, 16, 16);
        g.fillStyle = '#3e2f22';
        g.fillRect(1, 1, 14, 14);
        g.fillStyle = '#2d2118';
        g.fillRect(11, 4, 2, 1);
        g.fillRect(4, 12, 2, 1);
      }),

      goal: makeSprite((g) => {
        g.fillStyle = '#35271c';
        g.fillRect(0, 0, 16, 16);
        // Carved stone pedestal
        g.fillStyle = '#523e2c';
        g.fillRect(2, 2, 12, 12);
        g.fillStyle = '#064e3b';
        g.fillRect(3, 3, 10, 10);
        // Glowing emerald diamond lotus
        g.fillStyle = '#10b981';
        g.fillRect(6, 4, 4, 8);
        g.fillRect(4, 6, 8, 4);
        g.fillStyle = '#6ee7b7';
        g.fillRect(6, 6, 4, 4);
        g.fillStyle = '#ecfdf5';
        g.fillRect(7, 7, 2, 2);
      }),

      sand0: makeSprite((g) => {
        g.fillStyle = '#5c3412';
        g.fillRect(0, 0, 16, 16);
        g.fillStyle = '#b45309';
        g.fillRect(1, 1, 14, 14);
        g.fillStyle = '#d97706';
        g.fillRect(2, 2, 12, 12);
        // Swirling pit rings
        g.fillStyle = '#78350f';
        g.fillRect(4, 4, 8, 8);
        g.fillStyle = '#f59e0b';
        g.fillRect(3, 3, 4, 1);
        g.fillRect(10, 12, 4, 1);
        g.fillStyle = '#451a03';
        g.fillRect(6, 6, 4, 4);
      }),

      sand1: makeSprite((g) => {
        g.fillStyle = '#5c3412';
        g.fillRect(0, 0, 16, 16);
        g.fillStyle = '#b45309';
        g.fillRect(1, 1, 14, 14);
        g.fillStyle = '#d97706';
        g.fillRect(2, 2, 12, 12);
        g.fillStyle = '#78350f';
        g.fillRect(4, 4, 8, 8);
        g.fillStyle = '#f59e0b';
        g.fillRect(11, 3, 2, 4);
        g.fillRect(3, 9, 2, 4);
        g.fillStyle = '#451a03';
        g.fillRect(6, 6, 4, 4);
      }),

      bridge: makeSprite((g) => {
        // Sunken chest turned into solid temple bridge
        g.fillStyle = '#92400e';
        g.fillRect(0, 0, 16, 16);
        g.fillStyle = '#b45309';
        g.fillRect(1, 1, 14, 14);
        g.fillStyle = '#78512c';
        g.fillRect(2, 2, 12, 12);
        g.fillStyle = '#a16207';
        g.fillRect(3, 3, 10, 10);
        g.fillStyle = '#d97706';
        g.fillRect(3, 7, 10, 2);
        g.fillRect(7, 3, 2, 10);
      }),

      crate: makeSprite((g) => {
        g.fillStyle = '#24150a';
        g.fillRect(1, 1, 14, 14);
        g.fillStyle = '#b45309';
        g.fillRect(2, 2, 12, 12);
        g.fillStyle = '#f59e0b';
        g.fillRect(2, 2, 12, 2);
        g.fillRect(2, 2, 2, 12);
        g.fillRect(12, 2, 2, 12);
        g.fillRect(2, 12, 12, 2);
        // Inner carved gold relic panel
        g.fillStyle = '#78350f';
        g.fillRect(4, 4, 8, 8);
        g.fillStyle = '#fbbf24';
        g.fillRect(6, 5, 4, 6);
        g.fillRect(5, 6, 6, 4);
        g.fillStyle = '#fef3c7';
        g.fillRect(3, 3, 1, 1);
        g.fillRect(12, 3, 1, 1);
        g.fillRect(3, 12, 1, 1);
        g.fillRect(12, 12, 1, 1);
      }),

      crateLit: makeSprite((g) => {
        g.fillStyle = '#064e3b';
        g.fillRect(1, 1, 14, 14);
        g.fillStyle = '#d97706';
        g.fillRect(2, 2, 12, 12);
        g.fillStyle = '#fde047';
        g.fillRect(2, 2, 12, 2);
        g.fillRect(2, 2, 2, 12);
        g.fillRect(12, 2, 2, 12);
        g.fillRect(2, 12, 12, 2);
        g.fillStyle = '#047857';
        g.fillRect(4, 4, 8, 8);
        g.fillStyle = '#10b981';
        g.fillRect(5, 5, 6, 6);
        g.fillStyle = '#a7f3d0';
        g.fillRect(7, 6, 2, 4);
        g.fillRect(6, 7, 4, 2);
      }),

      player: makeSprite((g) => {
        // 16-bit SNES temple explorer
        // Shadow
        g.fillStyle = 'rgba(0,0,0,0.4)';
        g.fillRect(4, 13, 8, 2);
        // Explorer sun hat
        g.fillStyle = '#b45309';
        g.fillRect(3, 2, 10, 3);
        g.fillStyle = '#f59e0b';
        g.fillRect(5, 1, 6, 3);
        // Face
        g.fillStyle = '#fde68a';
        g.fillRect(5, 5, 6, 3);
        g.fillStyle = '#1c1917';
        g.fillRect(6, 6, 1, 1);
        g.fillRect(9, 6, 1, 1);
        // Emerald explorer scarf & tunic
        g.fillStyle = '#10b981';
        g.fillRect(4, 8, 8, 4);
        g.fillStyle = '#34d399';
        g.fillRect(5, 8, 6, 2);
        // Boots
        g.fillStyle = '#78350f';
        g.fillRect(5, 12, 2, 2);
        g.fillRect(9, 12, 2, 2);
      }),
    };

    let currentLevel = 0;
    let bestStars = new Array(LEVELS.length).fill(0);
    let levelState = null;
    let undoStack = [];
    let particles = [];
    let anim = null; // { t, dur, pFrom, pTo, boxIdx, bFrom, bTo }
    let clearedOverlay = null; // { stars, steps, par, allDone }
    let layout = { ox: 0, oy: 0, tile: 32, pills: [], btns: [] };

    function parseLevel(idx) {
      const lv = LEVELS[idx];
      const h = lv.map.length;
      const w = lv.map[0].length;
      const walls = Array.from({ length: h }, () => new Uint8Array(w));
      const goals = [];
      const boxes = [];
      const sand = new Set();
      const bridges = new Set();
      let px = 1, py = 1;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const ch = lv.map[y][x];
          if (ch === '#') walls[y][x] = 1;
          if (ch === '.' || ch === '*' || ch === '+') goals.push({ x, y });
          if (ch === '$' || ch === '*') boxes.push({ x, y });
          if (ch === '~') sand.add(`${x},${y}`);
          if (ch === '@' || ch === '+') { px = x; py = y; }
        }
      }

      return {
        idx,
        w,
        h,
        walls,
        goals,
        boxes,
        sand,
        bridges,
        px,
        py,
        facing: { x: 0, y: 1 },
        steps: 0,
        pushes: 0,
      };
    }

    function loadLevel(idx) {
      currentLevel = clamp(idx, 0, LEVELS.length - 1);
      levelState = parseLevel(currentLevel);
      undoStack = [];
      anim = null;
      clearedOverlay = null;
      updateHud();
    }

    function totalScore() {
      let stars = 0;
      let cleared = 0;
      for (const s of bestStars) {
        stars += s;
        if (s > 0) cleared++;
      }
      return cleared * 100 + stars * 50;
    }

    function updateHud() {
      const lv = LEVELS[currentLevel];
      const totalSt = bestStars.reduce((a, b) => a + b, 0);
      ctx.setHudInfo(
        `第 ${currentLevel + 1}/${LEVELS.length} 关「${lv.name}」 · 步数 ${levelState.steps} (三星标准≤${lv.par + 2}) · 推箱 ${levelState.pushes} · 总星 ${totalSt}/${LEVELS.length * 3}`
      );
      ctx.reportScore(totalScore());
    }

    function spawnParticles(gx, gy, color, count = 14) {
      const cx = layout.ox + (gx + 0.5) * layout.tile;
      const cy = layout.oy + (gy + 0.5) * layout.tile;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 115;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          color,
          size: 3 + Math.random() * 3,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
        });
      }
    }

    function snapshot() {
      return {
        px: levelState.px,
        py: levelState.py,
        steps: levelState.steps,
        pushes: levelState.pushes,
        boxes: levelState.boxes.map((b) => ({ x: b.x, y: b.y })),
        sand: new Set(levelState.sand),
        bridges: new Set(levelState.bridges),
      };
    }

    function undo() {
      if (clearedOverlay) {
        clearedOverlay = null;
      }
      if (undoStack.length === 0) {
        ctx.audio.sfx('click', 'retro');
        return;
      }
      const prev = undoStack.pop();
      levelState.px = prev.px;
      levelState.py = prev.py;
      levelState.steps = prev.steps;
      levelState.pushes = prev.pushes;
      levelState.boxes = prev.boxes;
      levelState.sand = prev.sand;
      levelState.bridges = prev.bridges;
      anim = null;
      ctx.audio.sfx('click', 'wood');
      updateHud();
    }

    function tryMove(dx, dy) {
      if (clearedOverlay) return;
      const st = levelState;
      st.facing = { x: dx, y: dy };
      const nx = st.px + dx;
      const ny = st.py + dy;
      if (nx < 0 || nx >= st.w || ny < 0 || ny >= st.h) return;
      if (st.walls[ny][nx]) {
        ctx.audio.sfx('click', 'retro');
        return;
      }
      if (st.sand.has(`${nx},${ny}`)) {
        // Quicksand blocks player directly
        spawnParticles(nx, ny, '#f59e0b', 6);
        ctx.audio.sfx('error', 'retro');
        return;
      }

      const boxIdx = st.boxes.findIndex((b) => b.x === nx && b.y === ny);
      if (boxIdx === -1) {
        undoStack.push(snapshot());
        const pFrom = { x: st.px, y: st.py };
        st.px = nx;
        st.py = ny;
        st.steps++;
        anim = { t: 0, dur: 0.085, pFrom, pTo: { x: nx, y: ny }, boxIdx: -1 };
        ctx.audio.playTone(220, 0.03, 'triangle', 0.1, 180);
        updateHud();
        return;
      }

      // Pushing a crate
      const bx = nx + dx;
      const by = ny + dy;
      if (bx < 0 || bx >= st.w || by < 0 || by >= st.h) return;
      if (st.walls[by][bx] || st.boxes.some((b) => b.x === bx && b.y === by)) {
        ctx.audio.sfx('click', 'retro');
        return;
      }

      undoStack.push(snapshot());
      const pFrom = { x: st.px, y: st.py };
      const bFrom = { x: nx, y: ny };
      st.px = nx;
      st.py = ny;
      st.steps++;
      st.pushes++;

      const sandKey = `${bx},${by}`;
      if (st.sand.has(sandKey)) {
        // Crate fills quicksand pit -> turns into solid bridge!
        st.sand.delete(sandKey);
        st.bridges.add(sandKey);
        st.boxes.splice(boxIdx, 1);
        anim = { t: 0, dur: 0.1, pFrom, pTo: { x: nx, y: ny }, boxIdx: -1 };
        spawnParticles(bx, by, '#f59e0b', 18);
        ctx.audio.sfx('drum', 'wood');
      } else {
        st.boxes[boxIdx].x = bx;
        st.boxes[boxIdx].y = by;
        anim = { t: 0, dur: 0.1, pFrom, pTo: { x: nx, y: ny }, boxIdx, bFrom, bTo: { x: bx, y: by } };
        const onGoal = st.goals.some((g) => g.x === bx && g.y === by);
        if (onGoal) {
          spawnParticles(bx, by, '#10b981', 16);
          ctx.audio.sfx('score', 'retro');
        } else {
          ctx.audio.playTone(150, 0.06, 'square', 0.14, 110);
        }
      }

      updateHud();
      checkWin();
    }

    function checkWin() {
      const st = levelState;
      const solved = st.goals.every((g) => st.boxes.some((b) => b.x === g.x && b.y === g.y));
      if (!solved) return;

      const par = LEVELS[currentLevel].par;
      const stars = st.steps <= par + 2 ? 3 : st.steps <= par + 10 ? 2 : 1;
      if (stars > bestStars[currentLevel]) bestStars[currentLevel] = stars;
      const allCleared = bestStars.every((s) => s > 0);
      clearedOverlay = { stars, steps: st.steps, par, allDone: currentLevel === LEVELS.length - 1 || allCleared };

      for (const g of st.goals) spawnParticles(g.x, g.y, '#fbbf24', 18);
      ctx.audio.sfx('win', 'retro');
      updateHud();
      if (allCleared || currentLevel === LEVELS.length - 1) {
        ctx.reportState('won');
      }
    }

    function render(dt, t) {
      const w = view.w;
      const h = view.h;
      if (anim) {
        anim.t += dt;
        if (anim.t >= anim.dur) anim = null;
      }

      // Rich 16-bit SNES temple dark-umber background with subtle stone masonry border
      const bgGrad = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, Math.max(w, h) * 0.72);
      bgGrad.addColorStop(0, '#36271b');
      bgGrad.addColorStop(1, '#1d140d');
      c.fillStyle = bgGrad;
      c.fillRect(0, 0, w, h);

      // Subtle warm torchlight vignette
      const topH = 62;
      const botH = 56;
      const st = levelState;
      const availW = w - 32;
      const availH = h - topH - botH - 16;
      const tile = Math.max(20, Math.floor(Math.min(availW / st.w, availH / st.h) / 2) * 2);
      const boardW = tile * st.w;
      const boardH = tile * st.h;
      const ox = Math.floor((w - boardW) / 2);
      const oy = Math.floor(topH + (availH - boardH) / 2 + 4);
      layout.ox = ox;
      layout.oy = oy;
      layout.tile = tile;

      // Golden SNES frame around board
      c.fillStyle = '#17100a';
      c.fillRect(ox - 8, oy - 8, boardW + 16, boardH + 16);
      c.strokeStyle = '#f59e0b';
      c.lineWidth = 3;
      c.strokeRect(ox - 6, oy - 6, boardW + 12, boardH + 12);
      c.strokeStyle = '#78350f';
      c.lineWidth = 1;
      c.strokeRect(ox - 10, oy - 10, boardW + 20, boardH + 20);

      // Draw map tiles
      c.imageSmoothingEnabled = false;
      const sandFrame = Math.floor(t * 3.5) % 2 === 0 ? SPRITES.sand0 : SPRITES.sand1;
      for (let y = 0; y < st.h; y++) {
        for (let x = 0; x < st.w; x++) {
          const dx = ox + x * tile;
          const dy = oy + y * tile;
          const key = `${x},${y}`;
          if (st.walls[y][x]) {
            c.drawImage(SPRITES.wall, dx, dy, tile, tile);
          } else if (st.sand.has(key)) {
            c.drawImage(sandFrame, dx, dy, tile, tile);
          } else if (st.bridges.has(key)) {
            c.drawImage(SPRITES.bridge, dx, dy, tile, tile);
          } else {
            c.drawImage((x + y) % 2 === 0 ? SPRITES.floorA : SPRITES.floorB, dx, dy, tile, tile);
          }
        }
      }

      // Draw emerald goals with gentle pulse
      for (const g of st.goals) {
        const gx = ox + g.x * tile;
        const gy = oy + g.y * tile;
        c.drawImage(SPRITES.goal, gx, gy, tile, tile);
        const pulse = 0.14 + Math.sin(t * 4.5 + g.x) * 0.08;
        c.fillStyle = `rgba(16, 185, 129, ${pulse})`;
        c.fillRect(gx + tile * 0.18, gy + tile * 0.18, tile * 0.64, tile * 0.64);
      }

      // Draw crates (with smooth slide interpolation)
      const ease = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 2);
      st.boxes.forEach((b, i) => {
        let bx = b.x;
        let by = b.y;
        if (anim && anim.boxIdx === i) {
          const k = ease(anim.t / anim.dur);
          bx = lerp(anim.bFrom.x, anim.bTo.x, k);
          by = lerp(anim.bFrom.y, anim.bTo.y, k);
        }
        const onGoal = st.goals.some((g) => g.x === b.x && g.y === b.y);
        c.drawImage(onGoal ? SPRITES.crateLit : SPRITES.crate, ox + bx * tile, oy + by * tile, tile, tile);
      });

      // Draw player explorer
      let px = st.px;
      let py = st.py;
      if (anim) {
        const k = ease(anim.t / anim.dur);
        px = lerp(anim.pFrom.x, anim.pTo.x, k);
        py = lerp(anim.pFrom.y, anim.pTo.y, k);
      }
      const bob = Math.sin(t * 6) * 1.5;
      c.drawImage(SPRITES.player, ox + px * tile, oy + py * tile + bob, tile, tile);

      // Update & draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 220 * dt;
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);
      }
      c.globalAlpha = 1;

      // --- Top SNES Gold-Framed Header ---
      const lv = LEVELS[currentLevel];
      c.fillStyle = 'rgba(28, 19, 12, 0.92)';
      c.fillRect(0, 0, w, topH - 4);
      c.fillStyle = '#f59e0b';
      c.fillRect(0, topH - 5, w, 2);

      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.font = 'bold 16px ui-monospace, Menlo, monospace';
      c.fillStyle = '#fbbf24';
      c.fillText(`第${currentLevel + 1}关 · ${lv.name}`, 14, 19);

      c.font = '12px ui-monospace, Menlo, monospace';
      c.fillStyle = '#d6c2a8';
      c.fillText(lv.hint, 14, 41);

      // Right side counters & quick buttons
      c.textAlign = 'right';
      c.font = 'bold 13px ui-monospace, Menlo, monospace';
      c.fillStyle = '#10b981';
      c.fillText(`步数 ${st.steps} / 三星≤${lv.par + 2}`, w - 165, 19);
      c.fillStyle = '#f59e0b';
      const totalSt = bestStars.reduce((a, b) => a + b, 0);
      c.fillText(`★ ${totalSt}/${LEVELS.length * 3}`, w - 165, 41);

      // Action buttons: [Z撤销] [R重来]
      layout.btns = [
        { id: 'undo', label: 'Z 撤销', x: w - 148, y: 12, w: 64, h: 32 },
        { id: 'reset', label: 'R 重来', x: w - 76, y: 12, w: 64, h: 32 },
      ];
      for (const b of layout.btns) {
        c.fillStyle = '#3b291c';
        c.fillRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = '#f59e0b';
        c.lineWidth = 1.5;
        c.strokeRect(b.x, b.y, b.w, b.h);
        c.textAlign = 'center';
        c.fillStyle = '#fef3c7';
        c.font = 'bold 12px ui-monospace, monospace';
        c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
      }

      // --- Bottom 15-Level Temple Tablet Selector ---
      const barY = h - botH + 4;
      c.fillStyle = 'rgba(24, 16, 10, 0.94)';
      c.fillRect(0, barY, w, botH);
      c.fillStyle = '#78350f';
      c.fillRect(0, barY, w, 2);

      const pillGap = 4;
      const pillW = clamp(Math.floor((w - 28 - pillGap * (LEVELS.length - 1)) / LEVELS.length), 18, 40);
      const totalBarW = pillW * LEVELS.length + pillGap * (LEVELS.length - 1);
      const startX = Math.floor((w - totalBarW) / 2);
      layout.pills = [];

      for (let i = 0; i < LEVELS.length; i++) {
        const px0 = startX + i * (pillW + pillGap);
        const py0 = barY + 10;
        const ph = 34;
        layout.pills.push({ idx: i, x: px0, y: py0, w: pillW, h: ph });

        const isCur = i === currentLevel;
        const stCount = bestStars[i];
        c.fillStyle = isCur ? '#f59e0b' : stCount > 0 ? '#14532d' : '#332419';
        c.fillRect(px0, py0, pillW, ph);
        c.strokeStyle = isCur ? '#fef08a' : stCount > 0 ? '#10b981' : '#78350f';
        c.lineWidth = isCur ? 2 : 1;
        c.strokeRect(px0, py0, pillW, ph);

        c.textAlign = 'center';
        c.font = 'bold 11px ui-monospace, monospace';
        c.fillStyle = isCur ? '#2a1f16' : '#fef3c7';
        c.fillText(String(i + 1), px0 + pillW / 2, py0 + 12);

        c.font = '9px ui-monospace, monospace';
        c.fillStyle = isCur ? '#2a1f16' : stCount > 0 ? '#fbbf24' : '#78716c';
        c.fillText(stCount > 0 ? '★'.repeat(stCount) : '·', px0 + pillW / 2, py0 + 26);
      }

      // --- Level Clear Modal ---
      if (clearedOverlay) {
        const mw = Math.min(w - 40, 380);
        const mh = 185;
        const mx = (w - mw) / 2;
        const my = (h - mh) / 2;

        c.fillStyle = 'rgba(26, 18, 12, 0.94)';
        c.fillRect(mx, my, mw, mh);
        c.strokeStyle = '#f59e0b';
        c.lineWidth = 3;
        c.strokeRect(mx, my, mw, mh);

        c.textAlign = 'center';
        c.fillStyle = '#fbbf24';
        c.font = 'bold 20px ui-monospace, monospace';
        c.fillText(
          currentLevel === LEVELS.length - 1 ? '黄金神殿 · 全部通关！' : `第 ${currentLevel + 1} 关 通关！`,
          w / 2,
          my + 36
        );

        c.font = 'bold 28px serif';
        c.fillStyle = '#fbbf24';
        const starStr = '★'.repeat(clearedOverlay.stars) + '☆'.repeat(3 - clearedOverlay.stars);
        c.fillText(starStr, w / 2, my + 78);

        c.font = '13px ui-monospace, monospace';
        c.fillStyle = '#d6c2a8';
        c.fillText(`本关步数: ${clearedOverlay.steps}  (最佳参考: ${clearedOverlay.par} 步)`, w / 2, my + 114);

        c.fillStyle = '#10b981';
        c.font = 'bold 14px ui-monospace, monospace';
        c.fillText(
          currentLevel < LEVELS.length - 1 ? '按 [空格/Enter] 或点击进入下一关' : '按 [空格/Enter] 从第1关重新挑战',
          w / 2,
          my + 152
        );
      }
    }

    function advanceAfterClear() {
      if (currentLevel < LEVELS.length - 1) loadLevel(currentLevel + 1);
      else loadLevel(0);
    }

    const onKey = (e) => {
      const k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) {
        e.preventDefault();
      }
      if (clearedOverlay) {
        if (k === 'Enter' || k === ' ') {
          advanceAfterClear();
        } else if (k === 'r' || k === 'R') {
          loadLevel(currentLevel);
        }
        return;
      }

      if (k === 'ArrowUp' || k === 'w' || k === 'W') tryMove(0, -1);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') tryMove(0, 1);
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') tryMove(-1, 0);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') tryMove(1, 0);
      else if (k === 'z' || k === 'Z' || k === 'Backspace') undo();
      else if (k === 'r' || k === 'R') loadLevel(currentLevel);
      else if (k === '[') loadLevel(currentLevel - 1);
      else if (k === ']') loadLevel(currentLevel + 1);
    };

    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      // Check top action buttons
      for (const b of layout.btns) {
        if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
          if (b.id === 'undo') undo();
          else loadLevel(currentLevel);
          return;
        }
      }
      // Check bottom level pills
      for (const pill of layout.pills) {
        if (mx >= pill.x && mx <= pill.x + pill.w && my >= pill.y && my <= pill.y + pill.h) {
          loadLevel(pill.idx);
          ctx.audio.sfx('click', 'retro');
          return;
        }
      }
      if (clearedOverlay) {
        advanceAfterClear();
        return;
      }
      // Click on board direction relative to player
      const gx = Math.floor((mx - layout.ox) / layout.tile);
      const gy = Math.floor((my - layout.oy) / layout.tile);
      const dx = gx - levelState.px;
      const dy = gy - levelState.py;
      if (dx === 0 && dy === 0) return;
      if (Math.abs(dx) >= Math.abs(dy)) tryMove(Math.sign(dx), 0);
      else tryMove(0, Math.sign(dy));
    };

    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));
    ctx.onKey(onKey);
    ctx.onResize(() => {
      const s = view.resize();
      view.w = s.w;
      view.h = s.h;
    });

    loadLevel(0);
    ctx.reportState('playing');
    ctx.raf(render);

    return {
      restart() {
        loadLevel(currentLevel);
      },
      destroy() {
        container.innerHTML = '';
      },
    };
  },
};
