// p010 (#118) - 双人蓝图坦克迷宫 (2P Blueprint Tank Duel)
// Visual Style: 军事工程蓝图战盘 (工业与科技)
// Palette: ['#0f3666', '#38bdf8', '#fbbf24']

export default {
  id: 'p010',
  mount(container, ctx) {
    const { clamp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#0f3666';

    const surface = createHiDPICanvas(container);
    const { ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_UI = '"PingFang SC", "Inter", "Microsoft YaHei", sans-serif';
    const FONT_MONO = '"SF Mono", "Menlo", "Consolas", monospace';

    const BLUEPRINT_BG = '#0f3666';
    const P1_CYAN = '#38bdf8';
    const P2_AMBER = '#fbbf24';
    const INK_WHITE = '#e0f2fe';
    const TARGET_WINS = 3; // BO5: first to 3

    // Logical Arena: 11 cols x 7 rows of 80px cells = 880 x 560
    const COLS = 11;
    const ROWS = 7;
    const CELL = 80;
    const AW = COLS * CELL;
    const AH = ROWS * CELL;
    const WALL_THICK = 14;
    const TANK_R = 17;
    const BULLET_R = 5;
    const BULLET_SPEED = 420;
    const MAX_BOUNCES = 3;

    // 5 Symmetric, guaranteed-connected tactical CAD maze layouts
    // Each layout defines interior wall rectangles as [col, row, wCells, hCells, isVert] or grid segments
    // Using clean tile wall definitions: 'H' = horizontal wall below cell (c,r), 'V' = vertical wall right of cell (c,r)
    const MAZE_PRESETS = [
      {
        name: 'SECTOR-01 · 十字棱堡',
        hWalls: [
          [2, 1], [3, 1], [7, 1], [8, 1],
          [1, 3], [4, 2], [6, 2], [9, 3],
          [4, 4], [6, 4], [2, 5], [3, 5], [7, 5], [8, 5],
        ],
        vWalls: [
          [2, 1], [2, 4], [5, 1], [5, 5],
          [8, 1], [8, 4], [3, 3], [7, 3],
        ],
      },
      {
        name: 'SECTOR-02 · 折射回廊',
        hWalls: [
          [1, 1], [2, 1], [5, 1], [8, 1], [9, 1],
          [3, 2], [7, 2], [3, 4], [7, 4],
          [1, 5], [2, 5], [5, 5], [8, 5], [9, 5],
        ],
        vWalls: [
          [1, 2], [1, 4], [4, 2], [4, 4],
          [6, 2], [6, 4], [9, 2], [9, 4],
        ],
      },
      {
        name: 'SECTOR-03 · 双子掩体',
        hWalls: [
          [2, 2], [3, 2], [7, 2], [8, 2],
          [2, 4], [3, 4], [7, 4], [8, 4],
          [5, 0], [5, 5],
        ],
        vWalls: [
          [1, 1], [1, 5], [3, 0], [3, 6],
          [5, 2], [5, 4], [7, 0], [7, 6], [9, 1], [9, 5],
        ],
      },
      {
        name: 'SECTOR-04 · 镜面迷阵',
        hWalls: [
          [0, 2], [1, 2], [4, 1], [6, 1], [9, 2], [10, 2],
          [2, 3], [5, 3], [8, 3],
          [0, 4], [1, 4], [4, 5], [6, 5], [9, 4], [10, 4],
        ],
        vWalls: [
          [2, 1], [2, 5], [4, 2], [4, 4],
          [6, 2], [6, 4], [8, 1], [8, 5],
        ],
      },
      {
        name: 'SECTOR-05 · 中央反应堆',
        hWalls: [
          [4, 2], [5, 2], [6, 2],
          [4, 4], [5, 4], [6, 4],
          [1, 1], [9, 1], [1, 5], [9, 5],
        ],
        vWalls: [
          [2, 2], [2, 3], [2, 4],
          [8, 2], [8, 3], [8, 4],
          [4, 0], [6, 0], [4, 6], [6, 6],
        ],
      },
    ];

    // Overlay DOM
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:12; font-family:${FONT_UI};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // Simultaneous 2P key tracking
    const keys = {
      p1Fwd: false, p1Back: false, p1Left: false, p1Right: false,
      p2Fwd: false, p2Back: false, p2Left: false, p2Right: false,
    };

    function clearKeys() {
      for (const k of Object.keys(keys)) keys[k] = false;
    }

    function getArenaTransform() {
      const topPad = 64;
      const botPad = 36;
      const sidePad = 24;
      const availW = Math.max(260, W - sidePad * 2);
      const availH = Math.max(180, H - topPad - botPad);
      const scale = Math.min(availW / AW, availH / AH);
      const ox = (W - AW * scale) * 0.5;
      const oy = topPad + (availH - AH * scale) * 0.5;
      return { ox, oy, scale };
    }

    // Match state
    let state = 'ready'; // 'ready' | 'playing' | 'roundEnd' | 'gameover'
    let roundNum = 1;
    let p1Wins = 0;
    let p2Wins = 0;
    let winner = 0;
    let roundEndTimer = 0;
    let roundBanner = '';
    let roundBannerCol = INK_WHITE;
    let koWaitTimer = 0; // allows fair draw detection if both die within 0.3s
    let currentMazeIdx = 0;
    let walls = [];

    let p1 = null;
    let p2 = null;
    let bullets = [];
    let pickups = [];
    let pickupSpawnTimer = 4.0;
    let particles = [];
    let shockwaves = [];
    let tracks = [];
    let floatTexts = [];
    let shake = 0;
    let hitStop = 0;

    function syncHud() {
      ctx.setHudInfo(`P1 ${p1Wins} : ${p2Wins} P2`);
      ctx.reportScore(Math.max(p1Wins, p2Wins));
    }

    function buildMazeWalls(preset) {
      const list = [];
      const ht = WALL_THICK * 0.5;
      // Outer boundary walls
      list.push({ x: 0, y: 0, w: AW, h: WALL_THICK });
      list.push({ x: 0, y: AH - WALL_THICK, w: AW, h: WALL_THICK });
      list.push({ x: 0, y: 0, w: WALL_THICK, h: AH });
      list.push({ x: AW - WALL_THICK, y: 0, w: WALL_THICK, h: AH });

      for (const [c, r] of preset.hWalls) {
        if (r < 0 || r >= ROWS - 1) continue;
        list.push({
          x: c * CELL - ht,
          y: (r + 1) * CELL - ht,
          w: CELL + WALL_THICK,
          h: WALL_THICK,
        });
      }
      for (const [c, r] of preset.vWalls) {
        if (c < 0 || c >= COLS - 1) continue;
        list.push({
          x: (c + 1) * CELL - ht,
          y: r * CELL - ht,
          w: WALL_THICK,
          h: CELL + WALL_THICK,
        });
      }
      return list;
    }

    function createTank(id, x, y, angle) {
      return {
        id,
        x,
        y,
        angle,
        r: TANK_R,
        alive: true,
        cooldown: 0,
        recoil: 0,
        shield: false,
        shieldInvuln: 0,
        shotgunShots: 0,
        trackDist: 0,
        color: id === 1 ? P1_CYAN : P2_AMBER,
      };
    }

    function spawnExplosion(x, y, color, count = 30, speed = 260) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.25 + Math.random() * 0.85);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: 2.5 + Math.random() * 4.5,
          color: i % 4 === 0 ? '#ffffff' : color,
          life: 0.3 + Math.random() * 0.45,
          maxLife: 0.75,
        });
      }
      shockwaves.push({ x, y, r: 8, maxR: 72, color, life: 0.42, maxLife: 0.42 });
    }

    function spawnFloat(x, y, text, color) {
      floatTexts.push({ x, y, vy: -42, text, color, life: 1.0, maxLife: 1.0 });
    }

    function startRound() {
      currentMazeIdx = (roundNum - 1) % MAZE_PRESETS.length;
      walls = buildMazeWalls(MAZE_PRESETS[currentMazeIdx]);
      p1 = createTank(1, CELL * 0.5 + 8, AH * 0.5, 0);
      p2 = createTank(2, AW - CELL * 0.5 - 8, AH * 0.5, Math.PI);
      bullets = [];
      pickups = [];
      tracks = [];
      shockwaves = [];
      koWaitTimer = 0;
      pickupSpawnTimer = 3.2;
      state = 'playing';
      ctx.audio.playTone(460, 0.08, 'triangle', 0.24, 680);
    }

    function startMatch() {
      p1Wins = 0;
      p2Wins = 0;
      roundNum = 1;
      winner = 0;
      particles = [];
      floatTexts = [];
      clearKeys();
      overlay.innerHTML = '';
      overlay.style.pointerEvents = 'none';
      syncHud();
      ctx.reportState('playing');
      startRound();
    }

    function showReadyOverlay() {
      overlay.style.pointerEvents = 'auto';
      overlay.innerHTML = `
        <div style="
          background:rgba(15,54,102,0.95); border:2px solid ${P1_CYAN}; border-radius:16px;
          padding:24px 30px; max-width:520px; width:92%; text-align:center;
          box-shadow:0 18px 46px rgba(0,0,0,0.45), inset 0 0 0 3px rgba(56,189,248,0.18);
          color:${INK_WHITE};
        ">
          <div style="font-family:${FONT_MONO}; font-size:11px; letter-spacing:2.5px; color:${P1_CYAN}; margin-bottom:8px;">
            BLUEPRINT SPEC // DWG-P010 // BO5 五局三胜
          </div>
          <h2 style="margin:0 0 8px; font-size:28px; font-weight:900; letter-spacing:1px;">双人蓝图坦克迷宫</h2>
          <p style="margin:0 0 18px; font-size:14px; color:#bae6fd; line-height:1.6;">
            炮弹可在蓝图墙壁<strong>三次折射</strong>，巧妙绕墙狙杀对手！<br/>
            抢夺场中<strong style="color:${P2_AMBER};">三向散弹</strong>与<strong style="color:#4ade80;">能量护盾</strong>，率先赢得 3 局称王！
          </p>
          <div style="display:flex; gap:12px; margin-bottom:20px;">
            <div style="flex:1; background:rgba(56,189,248,0.12); border:1.5px solid ${P1_CYAN}; border-radius:10px; padding:10px;">
              <div style="font-weight:900; color:${P1_CYAN}; font-size:14px;">蓝图 P1 (左侧)</div>
              <div style="font-family:${FONT_MONO}; font-size:12px; margin-top:6px;">W/S 进退 · A/D 转向</div>
              <div style="font-family:${FONT_MONO}; font-size:12px; color:#fff; font-weight:800; margin-top:3px;">[ F ] 开炮</div>
            </div>
            <div style="flex:1; background:rgba(251,191,36,0.12); border:1.5px solid ${P2_AMBER}; border-radius:10px; padding:10px;">
              <div style="font-weight:900; color:${P2_AMBER}; font-size:14px;">琥珀 P2 (右侧)</div>
              <div style="font-family:${FONT_MONO}; font-size:12px; margin-top:6px;">I/K 进退 · J/L 转向</div>
              <div style="font-family:${FONT_MONO}; font-size:12px; color:#fff; font-weight:800; margin-top:3px;">[ 回车 ] 开炮</div>
            </div>
          </div>
          <button id="p010-start" style="
            background:${P1_CYAN}; color:#0c264a; border:none; border-radius:10px;
            padding:12px 34px; font-size:16px; font-weight:900; cursor:pointer;
            box-shadow:0 4px 0 #0284c7; letter-spacing:1px;
          ">部署坦克开战</button>
        </div>
      `;
      const btn = overlay.querySelector('#p010-start');
      if (btn) btn.addEventListener('click', startMatch);
    }

    function showVictoryOverlay() {
      const isP1 = winner === 1;
      const winCol = isP1 ? P1_CYAN : P2_AMBER;
      overlay.style.pointerEvents = 'auto';
      overlay.innerHTML = `
        <div style="
          background:rgba(15,54,102,0.96); border:3px solid ${winCol}; border-radius:18px;
          padding:26px 32px; max-width:450px; width:90%; text-align:center;
          box-shadow:0 20px 50px rgba(0,0,0,0.5); color:${INK_WHITE};
        ">
          <div style="font-family:${FONT_MONO}; font-size:12px; letter-spacing:2px; color:${winCol}; margin-bottom:6px;">
            MISSION COMPLETE · 战盘决胜
          </div>
          <h2 style="margin:0 0 10px; font-size:32px; font-weight:900; color:${winCol};">
            ${isP1 ? '蓝图 P1 获胜！' : '琥珀 P2 获胜！'}
          </h2>
          <div style="font-size:32px; font-weight:900; font-family:${FONT_MONO}; margin-bottom:18px;">
            <span style="color:${P1_CYAN};">P1 ${p1Wins}</span>
            <span style="color:#64748b; margin:0 12px;">:</span>
            <span style="color:${P2_AMBER};">${p2Wins} P2</span>
          </div>
          <button id="p010-rematch" style="
            background:${winCol}; color:#0c264a; border:none; border-radius:10px;
            padding:12px 32px; font-size:16px; font-weight:900; cursor:pointer;
            box-shadow:0 4px 0 rgba(0,0,0,0.35);
          ">再来一局 (Rematch)</button>
        </div>
      `;
      const btn = overlay.querySelector('#p010-rematch');
      if (btn) btn.addEventListener('click', startMatch);
    }

    function circleIntersectsRect(cx, cy, r, rect) {
      const nx = clamp(cx, rect.x, rect.x + rect.w);
      const ny = clamp(cy, rect.y, rect.y + rect.h);
      const dx = cx - nx;
      const dy = cy - ny;
      return dx * dx + dy * dy < r * r;
    }

    function resolveTankWalls(tank) {
      for (let iter = 0; iter < 3; iter++) {
        for (const w of walls) {
          const nx = clamp(tank.x, w.x, w.x + w.w);
          const ny = clamp(tank.y, w.y, w.y + w.h);
          const dx = tank.x - nx;
          const dy = tank.y - ny;
          const d2 = dx * dx + dy * dy;
          if (d2 < tank.r * tank.r) {
            if (d2 > 0.0001) {
              const d = Math.sqrt(d2);
              const push = tank.r - d;
              tank.x += (dx / d) * push;
              tank.y += (dy / d) * push;
            } else {
              // Center inside rect fallback: push out along shallowest axis
              const dl = Math.abs(tank.x - w.x);
              const dr = Math.abs(w.x + w.w - tank.x);
              const dt = Math.abs(tank.y - w.y);
              const db = Math.abs(w.y + w.h - tank.y);
              const m = Math.min(dl, dr, dt, db);
              if (m === dl) tank.x = w.x - tank.r;
              else if (m === dr) tank.x = w.x + w.w + tank.r;
              else if (m === dt) tank.y = w.y - tank.r;
              else tank.y = w.y + w.h + tank.r;
            }
          }
        }
      }
      tank.x = clamp(tank.x, WALL_THICK + tank.r, AW - WALL_THICK - tank.r);
      tank.y = clamp(tank.y, WALL_THICK + tank.r, AH - WALL_THICK - tank.r);
    }

    function fireTank(tank) {
      if (state !== 'playing' || !tank || !tank.alive) return;
      if (tank.cooldown > 0) return;
      // Limit simultaneous active bullets per player to keep duels tactical
      const activeOwn = bullets.filter((b) => b.owner === tank.id).length;
      if (activeOwn >= (tank.shotgunShots > 0 ? 9 : 4)) return;

      const isShotgun = tank.shotgunShots > 0;
      const angles = isShotgun ? [-0.2, 0, 0.2] : [0];
      if (isShotgun) tank.shotgunShots -= 1;

      const muzzleDist = tank.r + 7;
      for (const da of angles) {
        const a = tank.angle + da;
        const bx = tank.x + Math.cos(a) * muzzleDist;
        const by = tank.y + Math.sin(a) * muzzleDist;
        // Don't spawn embedded inside a wall
        let blocked = false;
        for (const w of walls) {
          if (circleIntersectsRect(bx, by, BULLET_R, w)) {
            blocked = true;
            break;
          }
        }
        const sx = blocked ? tank.x + Math.cos(a) * 6 : bx;
        const sy = blocked ? tank.y + Math.sin(a) * 6 : by;
        bullets.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * BULLET_SPEED,
          vy: Math.sin(a) * BULLET_SPEED,
          owner: tank.id,
          color: tank.color,
          bouncesLeft: MAX_BOUNCES,
          age: 0,
          trail: [{ x: sx, y: sy }],
        });
      }

      tank.cooldown = isShotgun ? 0.42 : 0.28;
      tank.recoil = 6.5;
      shake = Math.max(shake, isShotgun ? 5.5 : 2.8);
      ctx.audio.playTone(isShotgun ? 240 : 320, 0.09, 'sawtooth', 0.24, 90);
      ctx.audio.playNoise(0.06, 0.2, 500, 2800);
      spawnExplosion(
        tank.x + Math.cos(tank.angle) * (tank.r + 8),
        tank.y + Math.sin(tank.angle) * (tank.r + 8),
        tank.color,
        isShotgun ? 10 : 5,
        130
      );
    }

    function spawnPickup() {
      if (pickups.length >= 2) return;
      const type = Math.random() < 0.55 ? 'shotgun' : 'shield';
      for (let tries = 0; tries < 24; tries++) {
        const c = 1 + Math.floor(Math.random() * (COLS - 2));
        const r = Math.floor(Math.random() * ROWS);
        const px = (c + 0.5) * CELL;
        const py = (r + 0.5) * CELL;
        if (Math.hypot(px - p1.x, py - p1.y) < 95) continue;
        if (Math.hypot(px - p2.x, py - p2.y) < 95) continue;
        if (pickups.some((pk) => Math.hypot(pk.x - px, pk.y - py) < 90)) continue;
        let hitWall = false;
        for (const w of walls) {
          if (circleIntersectsRect(px, py, 20, w)) { hitWall = true; break; }
        }
        if (hitWall) continue;
        pickups.push({ x: px, y: py, type, r: 15, life: 16 });
        ctx.audio.playTone(720, 0.08, 'sine', 0.16, 980);
        return;
      }
    }

    function hitTank(tank, bullet) {
      if (!tank.alive) return;
      if (tank.shieldInvuln > 0) return;

      if (tank.shield) {
        tank.shield = false;
        tank.shieldInvuln = 0.45;
        shake = 8;
        spawnExplosion(tank.x, tank.y, '#4ade80', 22, 240);
        spawnFloat(tank.x, tank.y - 24, '🛡 护盾抵挡!', '#4ade80');
        ctx.audio.sfx('bell');
        return;
      }

      tank.alive = false;
      hitStop = 0.055;
      shake = 16;
      spawnExplosion(tank.x, tank.y, tank.color, 44, 340);
      spawnExplosion(tank.x, tank.y, '#ffffff', 16, 260);
      ctx.audio.sfx('explosion');

      if (koWaitTimer <= 0) koWaitTimer = 0.38;
    }

    function evaluateRoundResult() {
      if (!p1.alive && !p2.alive) {
        roundBanner = '同归于尽 · 平局重赛';
        roundBannerCol = INK_WHITE;
        state = 'roundEnd';
        roundEndTimer = 1.45;
        ctx.audio.sfx('error');
        return;
      }
      const roundWinner = p1.alive ? 1 : 2;
      if (roundWinner === 1) p1Wins += 1;
      else p2Wins += 1;
      syncHud();

      if (p1Wins >= TARGET_WINS || p2Wins >= TARGET_WINS) {
        winner = p1Wins >= TARGET_WINS ? 1 : 2;
        state = 'gameover';
        ctx.audio.sfx('win');
        ctx.reportState('won');
        showVictoryOverlay();
      } else {
        roundBanner = roundWinner === 1 ? 'P1 击毁敌坦！得分 +1' : 'P2 击毁敌坦！得分 +1';
        roundBannerCol = roundWinner === 1 ? P1_CYAN : P2_AMBER;
        roundNum += 1;
        state = 'roundEnd';
        roundEndTimer = 1.5;
        ctx.audio.sfx('score');
      }
    }

    function updateTank(tank, fwd, back, left, right, dt) {
      if (!tank.alive) return;
      tank.cooldown = Math.max(0, tank.cooldown - dt);
      tank.recoil = Math.max(0, tank.recoil - dt * 28);
      tank.shieldInvuln = Math.max(0, tank.shieldInvuln - dt);

      const turnSpeed = 3.55;
      if (left) tank.angle -= turnSpeed * dt;
      if (right) tank.angle += turnSpeed * dt;

      const moveDir = (fwd ? 1 : 0) - (back ? 1 : 0);
      if (moveDir !== 0) {
        const spd = moveDir > 0 ? 195 : 135;
        const dx = Math.cos(tank.angle) * spd * moveDir * dt;
        const dy = Math.sin(tank.angle) * spd * moveDir * dt;
        tank.x += dx;
        tank.y += dy;
        resolveTankWalls(tank);

        // Leave blueprint tread dots
        tank.trackDist += Math.hypot(dx, dy);
        if (tank.trackDist > 12) {
          tank.trackDist = 0;
          const px = -Math.sin(tank.angle) * 9;
          const py = Math.cos(tank.angle) * 9;
          tracks.push({ x: tank.x + px, y: tank.y + py, life: 2.2, color: tank.color });
          tracks.push({ x: tank.x - px, y: tank.y - py, life: 2.2, color: tank.color });
          if (tracks.length > 140) tracks.splice(0, 2);
        }
      }
    }

    function updateBullets(dt) {
      const subSteps = 3;
      const sdt = dt / subSteps;

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.age += dt;
        let dead = false;

        for (let s = 0; s < subSteps; s++) {
          // Move X and check walls
          b.x += b.vx * sdt;
          let bounced = false;
          for (const w of walls) {
            if (circleIntersectsRect(b.x, b.y, BULLET_R, w)) {
              b.x -= b.vx * sdt;
              b.vx = -b.vx;
              bounced = true;
              break;
            }
          }

          // Move Y and check walls
          b.y += b.vy * sdt;
          for (const w of walls) {
            if (circleIntersectsRect(b.x, b.y, BULLET_R, w)) {
              b.y -= b.vy * sdt;
              b.vy = -b.vy;
              bounced = true;
              break;
            }
          }

          if (bounced) {
            if (b.bouncesLeft > 0) {
              b.bouncesLeft -= 1;
              spawnExplosion(b.x, b.y, INK_WHITE, 6, 110);
              ctx.audio.playTone(680 + (MAX_BOUNCES - b.bouncesLeft) * 140, 0.05, 'triangle', 0.2, 420);
            } else {
              spawnExplosion(b.x, b.y, b.color, 10, 140);
              dead = true;
              break;
            }
          }

          // Tank hit checks
          for (const tank of [p1, p2]) {
            if (!tank.alive) continue;
            if (b.owner === tank.id && b.age < 0.25) continue;
            const d = Math.hypot(b.x - tank.x, b.y - tank.y);
            if (d < tank.r + BULLET_R - 1) {
              hitTank(tank, b);
              dead = true;
              break;
            }
          }
          if (dead) break;
        }

        if (dead || b.age > 8.5) {
          bullets.splice(i, 1);
        } else {
          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > 10) b.trail.shift();
        }
      }
    }

    // Input listeners
    ctx.onKey((e) => {
      const code = e.code || '';
      const k = (e.key || '').toLowerCase();
      if (code.startsWith('Arrow') || code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
        e.preventDefault();
      }

      if (code === 'KeyW' || k === 'w') keys.p1Fwd = true;
      if (code === 'KeyS' || k === 's') keys.p1Back = true;
      if (code === 'KeyA' || k === 'a') keys.p1Left = true;
      if (code === 'KeyD' || k === 'd') keys.p1Right = true;

      if (code === 'ArrowUp' || k === 'arrowup') keys.p2Fwd = true;
      if (code === 'ArrowDown' || k === 'arrowdown') keys.p2Back = true;
      if (code === 'ArrowLeft' || k === 'arrowleft') keys.p2Left = true;
      if (code === 'ArrowRight' || k === 'arrowright') keys.p2Right = true;

      if (e.repeat) return;

      const isP1Fire = code === 'KeyF' || k === 'f';
      const isP2Fire = code === 'Enter' || code === 'NumpadEnter' || k === 'enter';

      if (state === 'ready') {
        if (isP1Fire || isP2Fire || code === 'Space') startMatch();
        return;
      }
      if (state === 'gameover') {
        if (code === 'KeyR' || k === 'r' || code === 'Space' || isP2Fire) startMatch();
        return;
      }
      if (state === 'playing') {
        if (isP1Fire) fireTank(p1);
        if (isP2Fire) fireTank(p2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const code = e.code || '';
      const k = (e.key || '').toLowerCase();
      if (code === 'KeyW' || k === 'w') keys.p1Fwd = false;
      if (code === 'KeyS' || k === 's') keys.p1Back = false;
      if (code === 'KeyA' || k === 'a') keys.p1Left = false;
      if (code === 'KeyD' || k === 'd') keys.p1Right = false;

      if (code === 'ArrowUp' || k === 'arrowup') keys.p2Fwd = false;
      if (code === 'ArrowDown' || k === 'arrowdown') keys.p2Back = false;
      if (code === 'ArrowLeft' || k === 'arrowleft') keys.p2Left = false;
      if (code === 'ArrowRight' || k === 'arrowright') keys.p2Right = false;
    }, 'keyup');

    const onBlur = () => clearKeys();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // --- Drawing ---
    function drawRoundRect(x, y, w, h, r) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }

    function drawTopBlueprintHud() {
      const bw = clamp(W * 0.62, 320, 560);
      const bh = 46;
      const bx = (W - bw) * 0.5;
      const by = 9;

      g.save();
      drawRoundRect(bx, by, bw, bh, 8);
      g.fillStyle = 'rgba(10, 36, 72, 0.9)';
      g.fill();
      g.lineWidth = 1.6;
      g.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      g.stroke();

      // P1 info & active buffs
      g.font = `900 13px ${FONT_UI}`;
      g.fillStyle = P1_CYAN;
      g.textAlign = 'left';
      g.fillText('P1 蓝图', bx + 14, by + 20);
      g.font = `700 10px ${FONT_MONO}`;
      g.fillStyle = '#bae6fd';
      const p1Buff = p1 ? `${p1.shotgunShots > 0 ? `散弹×${p1.shotgunShots} ` : ''}${p1.shield ? '🛡护盾' : ''}`.trim() : '';
      g.fillText(p1Buff || 'WASD + F', bx + 14, by + 36);

      // P2 info & active buffs
      g.font = `900 13px ${FONT_UI}`;
      g.fillStyle = P2_AMBER;
      g.textAlign = 'right';
      g.fillText('琥珀 P2', bx + bw - 14, by + 20);
      g.font = `700 10px ${FONT_MONO}`;
      g.fillStyle = '#fde68a';
      const p2Buff = p2 ? `${p2.shotgunShots > 0 ? `散弹×${p2.shotgunShots} ` : ''}${p2.shield ? '🛡护盾' : ''}`.trim() : '';
      g.fillText(p2Buff || 'IJKL + 回车', bx + bw - 14, by + 36);

      // Score readout
      g.font = `900 24px ${FONT_MONO}`;
      g.textAlign = 'right';
      g.fillStyle = P1_CYAN;
      g.fillText(String(p1Wins), W * 0.5 - 20, by + 29);

      g.textAlign = 'center';
      g.font = `800 16px ${FONT_MONO}`;
      g.fillStyle = INK_WHITE;
      g.fillText(':', W * 0.5, by + 27);

      g.font = `900 24px ${FONT_MONO}`;
      g.textAlign = 'left';
      g.fillStyle = P2_AMBER;
      g.fillText(String(p2Wins), W * 0.5 + 20, by + 29);

      // Sector stamp under score
      g.font = `700 10px ${FONT_MONO}`;
      g.fillStyle = 'rgba(186, 230, 253, 0.78)';
      g.textAlign = 'center';
      g.fillText(`${MAZE_PRESETS[currentMazeIdx].name} · 先胜 ${TARGET_WINS} 局`, W * 0.5, by + 42);

      // Bottom technical legend
      g.font = `700 11px ${FONT_MONO}`;
      g.fillStyle = 'rgba(186, 230, 253, 0.72)';
      g.fillText('DWG NO. P010-CAD  |  炮弹最大折射: 3 次  |  [⚡] 三向散弹  [🛡] 能量护盾', W * 0.5, H - 12);
      g.restore();
    }

    function drawArenaGridAndWalls() {
      // Subtle CAD arena frame & coordinate markers
      g.save();
      g.fillStyle = 'rgba(7, 29, 58, 0.55)';
      g.fillRect(0, 0, AW, AH);

      // Cell grid
      g.strokeStyle = 'rgba(125, 211, 252, 0.14)';
      g.lineWidth = 1;
      g.beginPath();
      for (let c = 1; c < COLS; c++) {
        g.moveTo(c * CELL, 0);
        g.lineTo(c * CELL, AH);
      }
      for (let r = 1; r < ROWS; r++) {
        g.moveTo(0, r * CELL);
        g.lineTo(AW, r * CELL);
      }
      g.stroke();

      // Technical crosshairs at cell centers
      g.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          const cx = (c + 0.5) * CELL;
          const cy = (r + 0.5) * CELL;
          g.beginPath();
          g.moveTo(cx - 4, cy);
          g.lineTo(cx + 4, cy);
          g.moveTo(cx, cy - 4);
          g.lineTo(cx, cy + 4);
          g.stroke();
        }
      }

      // Dimension ticks outside arena border
      g.font = `700 9px ${FONT_MONO}`;
      g.fillStyle = 'rgba(186, 230, 253, 0.55)';
      g.textAlign = 'center';
      for (let c = 0; c < COLS; c++) {
        g.fillText(String.fromCharCode(65 + c), (c + 0.5) * CELL, -5);
      }

      // Draw hatched blueprint walls
      for (const w of walls) {
        g.fillStyle = 'rgba(56, 189, 248, 0.22)';
        g.fillRect(w.x, w.y, w.w, w.h);

        // Diagonal architectural hatch lines
        g.save();
        g.beginPath();
        g.rect(w.x, w.y, w.w, w.h);
        g.clip();
        g.strokeStyle = 'rgba(224, 242, 254, 0.3)';
        g.lineWidth = 1;
        g.beginPath();
        const span = w.w + w.h;
        for (let d = -w.h; d < span; d += 8) {
          g.moveTo(w.x + d, w.y);
          g.lineTo(w.x + d - w.h, w.y + w.h);
        }
        g.stroke();
        g.restore();

        // Crisp CAD double-border outline
        g.strokeStyle = '#bae6fd';
        g.lineWidth = 2;
        g.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
      }
      g.restore();
    }

    function drawPickups(t) {
      for (const pk of pickups) {
        const isShotgun = pk.type === 'shotgun';
        const col = isShotgun ? P2_AMBER : '#4ade80';
        const pulse = 1 + Math.sin(t * 6) * 0.12;

        g.save();
        g.translate(pk.x, pk.y);

        // Radar ring
        g.strokeStyle = col;
        g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 5);
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(0, 0, pk.r * (1.2 + (t * 0.8 % 0.6)), 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;

        // Octagonal CAD crate
        g.scale(pulse, pulse);
        g.fillStyle = 'rgba(15, 54, 102, 0.92)';
        g.strokeStyle = col;
        g.lineWidth = 2.5;
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + t * 0.6;
          const x = Math.cos(a) * pk.r;
          const y = Math.sin(a) * pk.r;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.closePath();
        g.fill();
        g.stroke();

        // Crisp icon inside
        g.fillStyle = col;
        if (isShotgun) {
          // 3 fan bullets icon
          for (const a of [-0.45, 0, 0.45]) {
            g.save();
            g.rotate(a - Math.PI * 0.5);
            g.fillRect(-1.8, -8, 3.6, 11);
            g.restore();
          }
        } else {
          // Shield chevron icon
          g.beginPath();
          g.moveTo(0, -8);
          g.lineTo(7, -4);
          g.lineTo(5, 4);
          g.lineTo(0, 8);
          g.lineTo(-5, 4);
          g.lineTo(-7, -4);
          g.closePath();
          g.fill();
        }
        g.restore();
      }
    }

    function drawTank(tank, t) {
      if (!tank || !tank.alive) return;
      const kPre = tank.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', tank.x, 7.0, 185) : tank.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', tank.y, 7.0, 185) : tank.y;
      g.save();
      g.translate(vx, vy);

      // Energy Shield hex ring if active
      if (tank.shield) {
        g.save();
        g.rotate(t * 1.8);
        g.strokeStyle = '#4ade80';
        g.fillStyle = 'rgba(74, 222, 128, 0.12)';
        g.lineWidth = 2.5;
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const rx = Math.cos(a) * (tank.r + 9);
          const ry = Math.sin(a) * (tank.r + 9);
          if (i === 0) g.moveTo(rx, ry);
          else g.lineTo(rx, ry);
        }
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }

      // Brief invulnerability blink
      if (tank.shieldInvuln > 0 && Math.floor(t * 24) % 2 === 0) {
        g.globalAlpha = 0.55;
      }

      g.rotate(tank.angle);

      // Short dotted CAD targeting sightline
      g.save();
      g.strokeStyle = tank.shotgunShots > 0 ? P2_AMBER : tank.color;
      g.globalAlpha = 0.35;
      g.lineWidth = 1.4;
      g.setLineDash([4, 5]);
      g.beginPath();
      g.moveTo(tank.r + 6, 0);
      g.lineTo(tank.r + 48, 0);
      g.stroke();
      g.restore();

      // Left & Right treads
      g.fillStyle = 'rgba(15, 23, 42, 0.65)';
      g.strokeStyle = tank.color;
      g.lineWidth = 2;
      drawRoundRect(-17, -15, 34, 7, 2);
      g.fill();
      g.stroke();
      drawRoundRect(-17, 8, 34, 7, 2);
      g.fill();
      g.stroke();

      // Main armored chassis (CAD blueprint style)
      g.fillStyle = '#0f3666';
      drawRoundRect(-14, -10, 28, 20, 4);
      g.fill();
      g.strokeStyle = tank.color;
      g.lineWidth = 2.5;
      g.stroke();

      // Inner chassis accent stripe
      g.fillStyle = tank.color;
      g.globalAlpha = 0.28;
      g.fillRect(-10, -7, 20, 14);
      g.globalAlpha = 1;

      // Cannon barrel with recoil kickback
      const bx = 4 - tank.recoil;
      g.fillStyle = '#0c264a';
      g.strokeStyle = tank.shotgunShots > 0 ? '#fef08a' : INK_WHITE;
      g.lineWidth = 2;
      g.fillRect(bx, -3.5, 20, 7);
      g.strokeRect(bx, -3.5, 20, 7);
      // Muzzle brake tip
      g.fillStyle = tank.color;
      g.fillRect(bx + 17, -4.5, 4, 9);

      // Turret dome
      g.fillStyle = '#0c264a';
      g.strokeStyle = tank.color;
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(0, 0, 8.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Tiny player ID inside turret
      g.rotate(-tank.angle);
      g.font = `900 8px ${FONT_MONO}`;
      g.fillStyle = INK_WHITE;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(tank.id === 1 ? 'P1' : 'P2', 0, 0.5);

      g.restore();
    }

    function drawBullets() {
      for (const b of bullets) {
        // Dashed blueprint flight path
        if (b.trail.length > 1) {
          g.save();
          g.strokeStyle = b.color;
          g.globalAlpha = 0.45;
          g.lineWidth = 2;
          g.beginPath();
          for (let i = 0; i < b.trail.length; i++) {
            const pt = b.trail[i];
            if (i === 0) g.moveTo(pt.x, pt.y);
            else g.lineTo(pt.x, pt.y);
          }
          g.stroke();
          g.restore();
        }

        // Shell core
        g.save();
        g.fillStyle = '#ffffff';
        g.strokeStyle = b.color;
        g.lineWidth = 2.2;
        g.shadowColor = b.color;
        g.shadowBlur = 8;
        g.beginPath();
        g.arc(b.x, b.y, BULLET_R, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.restore();
      }
    }

    // Main loop
    ctx.raf((dt, t) => {
      if (hitStop > 0) {
        hitStop -= dt;
      } else if (state === 'playing') {
        updateTank(p1, keys.p1Fwd, keys.p1Back, keys.p1Left, keys.p1Right, dt);
        updateTank(p2, keys.p2Fwd, keys.p2Back, keys.p2Left, keys.p2Right, dt);

        // Tank-to-tank bump separation
        if (p1.alive && p2.alive) {
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const minD = p1.r + p2.r;
          if (d < minD) {
            const push = (minD - d) * 0.5;
            const nx = dx / d;
            const ny = dy / d;
            p1.x -= nx * push;
            p1.y -= ny * push;
            p2.x += nx * push;
            p2.y += ny * push;
            resolveTankWalls(p1);
            resolveTankWalls(p2);
          }
        }

        updateBullets(dt);

        // Pickup spawning & collection
        pickupSpawnTimer -= dt;
        if (pickupSpawnTimer <= 0) {
          spawnPickup();
          pickupSpawnTimer = 5.2 + Math.random() * 2.5;
        }
        for (let i = pickups.length - 1; i >= 0; i--) {
          const pk = pickups[i];
          pk.life -= dt;
          if (pk.life <= 0) {
            pickups.splice(i, 1);
            continue;
          }
          for (const tank of [p1, p2]) {
            if (!tank.alive) continue;
            if (Math.hypot(tank.x - pk.x, tank.y - pk.y) < tank.r + pk.r) {
              if (pk.type === 'shotgun') {
                tank.shotgunShots = 3;
                spawnFloat(tank.x, tank.y - 24, '⚡ 三向散弹 x3!', P2_AMBER);
              } else {
                tank.shield = true;
                spawnFloat(tank.x, tank.y - 24, '🛡 能量护盾!', '#4ade80');
              }
              ctx.audio.sfx('coin');
              spawnExplosion(pk.x, pk.y, pk.type === 'shotgun' ? P2_AMBER : '#4ade80', 14, 150);
              pickups.splice(i, 1);
              break;
            }
          }
        }

        // Handle KO countdown (allows fair simultaneous kill draw)
        if (koWaitTimer > 0) {
          koWaitTimer -= dt;
          if (koWaitTimer <= 0) {
            evaluateRoundResult();
          }
        }
      } else if (state === 'roundEnd') {
        roundEndTimer -= dt;
        if (roundEndTimer <= 0) {
          startRound();
        }
      }

      // Decay FX
      shake = Math.max(0, shake - dt * 36);
      for (let i = tracks.length - 1; i >= 0; i--) {
        tracks[i].life -= dt;
        if (tracks[i].life <= 0) tracks.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-4.5 * dt);
        p.vy *= Math.exp(-4.5 * dt);
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.life -= dt;
        s.r = s.maxR * (1 - clamp(s.life / s.maxLife, 0, 1));
        if (s.life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const f = floatTexts[i];
        f.y += f.vy * dt;
        f.life -= dt;
        if (f.life <= 0) floatTexts.splice(i, 1);
      }

      // --- Render ---
      ctx.styles.drawBlueprint(g, W, H);
      drawTopBlueprintHud();

      const { ox, oy, scale } = getArenaTransform();
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      g.translate(ox, oy);
      g.scale(scale, scale);

      drawArenaGridAndWalls();

      // Fading tread marks
      for (const tr of tracks) {
        g.fillStyle = tr.color;
        g.globalAlpha = clamp(tr.life / 2.2, 0, 1) * 0.28;
        g.fillRect(tr.x - 1.5, tr.y - 1.5, 3, 3);
      }
      g.globalAlpha = 1;

      drawPickups(t);
      drawTank(p1, t);
      drawTank(p2, t);
      drawBullets();

      // Blueprint shockwaves
      for (const s of shockwaves) {
        g.save();
        g.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        g.strokeStyle = s.color;
        g.lineWidth = 2.5;
        g.setLineDash([6, 4]);
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        g.restore();
      }

      // Floating pickup / shield labels
      for (const f of floatTexts) {
        g.save();
        g.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        g.font = `900 15px ${FONT_UI}`;
        g.textAlign = 'center';
        g.fillStyle = f.color;
        g.fillText(f.text, f.x, f.y);
        g.restore();
      }

      // Round transition stamp
      if (state === 'roundEnd') {
        drawRoundRect(AW * 0.5 - 190, AH * 0.5 - 40, 380, 80, 12);
        g.fillStyle = 'rgba(10, 36, 72, 0.94)';
        g.fill();
        g.lineWidth = 2.5;
        g.strokeStyle = roundBannerCol;
        g.stroke();

        g.font = `900 24px ${FONT_UI}`;
        g.fillStyle = roundBannerCol;
        g.textAlign = 'center';
        g.fillText(roundBanner, AW * 0.5, AH * 0.5 + 4);
        g.font = `700 12px ${FONT_MONO}`;
        g.fillStyle = '#bae6fd';
        g.fillText('正在切换下一蓝图扇区...', AW * 0.5, AH * 0.5 + 27);
      }

      g.restore();
    });

    walls = buildMazeWalls(MAZE_PRESETS[0]);
    p1 = createTank(1, CELL * 0.5 + 8, AH * 0.5, 0);
    p2 = createTank(2, AW - CELL * 0.5 - 8, AH * 0.5, Math.PI);
    syncHud();
    showReadyOverlay();

    return {
      destroy() {},
      restart() {
        startMatch();
      },
    };
  },
};
