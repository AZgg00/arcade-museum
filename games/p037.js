// p037 (#145) - 双人棱镜激光战 (2P Mirror Laser Arena)
// Visual Style: 霓虹水晶实验室 (工业与科技) | Palette: ['#090d1a', '#22d3ee', '#f43f5e']

export default {
  id: 'p037',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#090d1a',
      bgDeep: '#050812',
      grid: 'rgba(34, 211, 238, 0.09)',
      gridBright: 'rgba(34, 211, 238, 0.22)',
      p1: '#22d3ee',
      p1Glow: 'rgba(34, 211, 238, 0.45)',
      p1Dark: '#0e7490',
      p2: '#f43f5e',
      p2Glow: 'rgba(244, 63, 94, 0.45)',
      p2Dark: '#9f1239',
      wallFill: '#141d33',
      wallEdge: '#334155',
      mirrorEdge: '#bae6fd',
      gold: '#fde047',
      violet: '#c084fc',
      white: '#f8fafc',
      muted: '#94a3b8',
    };

    const TARGET_WINS = 3; // 五局三胜
    const MAX_MIRRORS = 3;
    const MIRROR_HALF = 28;
    const PLAYER_R = 16;
    const PLAYER_SPEED = 205;
    const LASER_CD = 0.88;
    const MIRROR_CD = 0.3;
    const MAX_BOUNCES = 7;

    // Logical arena coordinate space (scaled cleanly to any viewport)
    const AW = 860;
    const AH = 520;
    const layout = { ox: 0, oy: 0, scale: 1 };

    function computeLayout() {
      const topPad = 68;
      const botPad = 42;
      const sidePad = 20;
      const availW = Math.max(300, W - sidePad * 2);
      const availH = Math.max(200, H - topPad - botPad);
      layout.scale = Math.min(availW / AW, availH / AH);
      layout.ox = (W - AW * layout.scale) * 0.5;
      layout.oy = topPad + (availH - AH * layout.scale) * 0.5;
    }

    // ==================== LAB ARENA PRESETS ====================
    const MAPS = [
      {
        name: '双折光学舱',
        walls: [
          { x: 255, y: 110, w: 36, h: 175 },
          { x: 569, y: 235, w: 36, h: 175 },
          { x: 405, y: 205, w: 50, h: 110 },
        ],
        stageMirrors: [
          { x: 430, y: 78, angle: 0, half: 42 },
          { x: 430, y: 442, angle: 0, half: 42 },
        ],
        splitters: [],
      },
      {
        name: '钻石分光核心',
        walls: [
          { x: 225, y: 200, w: 36, h: 120 },
          { x: 599, y: 200, w: 36, h: 120 },
          { x: 392, y: 72, w: 76, h: 32 },
          { x: 392, y: 416, w: 76, h: 32 },
        ],
        stageMirrors: [
          { x: 165, y: 88, angle: -Math.PI * 0.25, half: 34 },
          { x: 695, y: 432, angle: -Math.PI * 0.25, half: 34 },
          { x: 695, y: 88, angle: Math.PI * 0.25, half: 34 },
          { x: 165, y: 432, angle: Math.PI * 0.25, half: 34 },
        ],
        splitters: [{ x: 430, y: 260, r: 22, spin: 0 }],
      },
      {
        name: '折光回廊',
        walls: [
          { x: 280, y: 70, w: 34, h: 195 },
          { x: 546, y: 255, w: 34, h: 195 },
          { x: 280, y: 375, w: 120, h: 32 },
          { x: 460, y: 113, w: 120, h: 32 },
        ],
        stageMirrors: [
          { x: 430, y: 260, angle: Math.PI * 0.25, half: 36 },
          { x: 140, y: 260, angle: Math.PI * 0.5, half: 34 },
          { x: 720, y: 260, angle: Math.PI * 0.5, half: 34 },
        ],
        splitters: [],
      },
      {
        name: '双核晶阵',
        walls: [
          { x: 396, y: 165, w: 68, h: 190 },
          { x: 195, y: 110, w: 32, h: 100 },
          { x: 633, y: 310, w: 32, h: 100 },
        ],
        stageMirrors: [
          { x: 245, y: 430, angle: Math.PI * 0.18, half: 36 },
          { x: 615, y: 90, angle: Math.PI * 0.18, half: 36 },
        ],
        splitters: [
          { x: 430, y: 82, r: 20, spin: 0 },
          { x: 430, y: 438, r: 20, spin: 0 },
        ],
      },
    ];

    // ==================== GAME STATE ====================
    const held = new Set();
    let state = 'playing'; // 'playing' | 'roundEnd' | 'matchEnd'
    let roundNum = 1;
    let scores = [0, 0];
    let roundTimer = 0;
    let roundBanner = '';
    let roundSub = '';
    let roundBannerColor = PAL.white;
    let matchWinner = -1;
    let hitstop = 0;
    let shake = 0;
    let clock = 0;
    let pendingHits = []; // allows simultaneous double-KO detection

    let walls = [];
    let mirrors = []; // { x, y, angle, half, owner: -1|0|1, hp, maxHp, flash, age }
    let splitters = []; // { x, y, r, spin, flash }
    let powerups = []; // { x, y, kind: 'overcharge'|'splitter', r, bob }
    let powerupTimer = 5.5;
    let beams = []; // { segments: [{x1,y1,x2,y2}], color, life, maxLife, width, bounces }
    let particles = [];
    let shockwaves = [];
    let callouts = [];
    let players = [];

    // Clickable UI hit rects (in screen coords)
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let p1MirrorBtn = { x: 0, y: 0, w: 0, h: 0 };
    let p2MirrorBtn = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRematch = false;

    function makePlayer(idx) {
      const isP1 = idx === 0;
      return {
        idx,
        name: isP1 ? 'P1 霓虹蓝' : 'P2 脉冲红',
        color: isP1 ? PAL.p1 : PAL.p2,
        dark: isP1 ? PAL.p1Dark : PAL.p2Dark,
        glow: isP1 ? PAL.p1Glow : PAL.p2Glow,
        x: isP1 ? 92 : AW - 92,
        y: AH * 0.5,
        vx: 0,
        vy: 0,
        angle: isP1 ? 0 : Math.PI,
        alive: true,
        laserCd: 0.35,
        mirrorCd: 0,
        overcharge: 0,
        recoil: 0,
        chargeFlash: 0,
        faceMood: 'normal', // 'normal' | 'fire' | 'dead' | 'win'
        moodTimer: 0,
      };
    }

    function setupRound(nextRound) {
      roundNum = nextRound;
      const preset = MAPS[(roundNum - 1) % MAPS.length];
      walls = preset.walls.map((w) => ({ ...w }));
      mirrors = preset.stageMirrors.map((m) => ({
        x: m.x,
        y: m.y,
        angle: m.angle,
        half: m.half,
        owner: -1,
        hp: 999,
        maxHp: 999,
        flash: 0,
        age: 0,
      }));
      splitters = preset.splitters.map((s) => ({ ...s, flash: 0 }));
      powerups = [];
      powerupTimer = 6.0;
      beams = [];
      particles = [];
      shockwaves = [];
      pendingHits = [];
      players = [makePlayer(0), makePlayer(1)];
      state = 'playing';
      roundTimer = 0;
      roundBanner = `第 ${roundNum} 局 · ${preset.name}`;
      roundSub = '善用棱镜折射，绕过掩体一击毙命！';
      roundBannerColor = PAL.white;
      addCallout(AW * 0.5, 56, `ROUND ${roundNum} · ${preset.name}`, PAL.gold, 1.8);
      ctx.setHudInfo(`P1 ${scores[0]} : ${scores[1]} P2 ｜ 第${roundNum}局 ${preset.name}（五局三胜）`);
    }

    function resetMatch() {
      scores = [0, 0];
      matchWinner = -1;
      callouts = [];
      ctx.reportState('playing');
      ctx.reportScore(0);
      setupRound(1);
    }

    // ==================== FX HELPERS ====================
    function addSparks(x, y, color, count = 12, speed = 190, size = 3.2) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          size: size * (0.6 + Math.random() * 0.8),
          life: 0.25 + Math.random() * 0.35,
          maxLife: 0.6,
          shape: Math.random() < 0.45 ? 'diamond' : 'rect',
        });
      }
    }

    function addShockwave(x, y, color, maxR = 64) {
      shockwaves.push({ x, y, color, r: 6, maxR, life: 0.34, maxLife: 0.34 });
    }

    function addCallout(x, y, text, color = PAL.gold, life = 1.45) {
      callouts.push({ x, y, text, color, life, maxLife: life, vy: -26 });
    }

    // ==================== GEOMETRY & RAYCAST ENGINE ====================
    function mirrorEndpoints(m) {
      const dx = Math.cos(m.angle) * m.half;
      const dy = Math.sin(m.angle) * m.half;
      return { x1: m.x - dx, y1: m.y - dy, x2: m.x + dx, y2: m.y + dy };
    }

    // Ray (ox,oy) + t*(dx,dy) vs Segment (x1,y1)-(x2,y2)
    function intersectRaySeg(ox, oy, dx, dy, x1, y1, x2, y2) {
      const sx = x2 - x1;
      const sy = y2 - y1;
      const denom = dx * sy - dy * sx;
      if (Math.abs(denom) < 1e-7) return null;
      const qpx = x1 - ox;
      const qpy = y1 - oy;
      const t = (qpx * sy - qpy * sx) / denom;
      const u = (qpx * dy - qpy * dx) / denom;
      if (t > 0.001 && u >= 0 && u <= 1) {
        const len = Math.hypot(sx, sy) || 1;
        let nx = -sy / len;
        let ny = sx / len;
        if (dx * nx + dy * ny > 0) {
          nx = -nx;
          ny = -ny;
        }
        return { t, x: ox + dx * t, y: oy + dy * t, nx, ny };
      }
      return null;
    }

    function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
      const fx = ox - cx;
      const fy = oy - cy;
      const b = 2 * (fx * dx + fy * dy);
      const cVal = fx * fx + fy * fy - r * r;
      const disc = b * b - 4 * cVal;
      if (disc < 0) return null;
      const sq = Math.sqrt(disc);
      const t1 = (-b - sq) * 0.5;
      const t2 = (-b + sq) * 0.5;
      const t = t1 > 0.001 ? t1 : (t2 > 0.001 ? t2 : -1);
      if (t <= 0.001) return null;
      return { t, x: ox + dx * t, y: oy + dy * t };
    }

    // Arena outer walls: top & bottom middle bands are reflective chrome rails!
    function getArenaSegments() {
      const railL = 170;
      const railR = AW - 170;
      return [
        // Top wall: absorbing corners + reflective center rail
        { x1: 0, y1: 0, x2: railL, y2: 0, reflect: false },
        { x1: railL, y1: 0, x2: railR, y2: 0, reflect: true },
        { x1: railR, y1: 0, x2: AW, y2: 0, reflect: false },
        // Bottom wall
        { x1: 0, y1: AH, x2: railL, y2: AH, reflect: false },
        { x1: railL, y1: AH, x2: railR, y2: AH, reflect: true },
        { x1: railR, y1: AH, x2: AW, y2: AH, reflect: false },
        // Left & Right walls (absorbing)
        { x1: 0, y1: 0, x2: 0, y2: AH, reflect: false },
        { x1: AW, y1: 0, x2: AW, y2: AH, reflect: false },
      ];
    }

    function traceRay(ox, oy, dx, dy, shooterIdx, maxBounces, isLiveFire) {
      const segments = [];
      const hitEvents = [];
      const queue = [{ ox, oy, dx, dy, bounces: 0, usedEnemyMirror: false }];
      const arenaSegs = getArenaSegments();
      let safety = 0;

      while (queue.length > 0 && safety < 24) {
        safety++;
        const ray = queue.shift();
        let best = null;

        // 1. Arena boundary
        for (const s of arenaSegs) {
          const hit = intersectRaySeg(ray.ox, ray.oy, ray.dx, ray.dy, s.x1, s.y1, s.x2, s.y2);
          if (hit && (!best || hit.t < best.t)) {
            best = { ...hit, type: s.reflect ? 'rail' : 'wall' };
          }
        }

        // 2. Cover walls (absorbing)
        for (const w of walls) {
          const edges = [
            [w.x, w.y, w.x + w.w, w.y],
            [w.x + w.w, w.y, w.x + w.w, w.y + w.h],
            [w.x + w.w, w.y + w.h, w.x, w.y + w.h],
            [w.x, w.y + w.h, w.x, w.y],
          ];
          for (const e of edges) {
            const hit = intersectRaySeg(ray.ox, ray.oy, ray.dx, ray.dy, e[0], e[1], e[2], e[3]);
            if (hit && (!best || hit.t < best.t)) {
              best = { ...hit, type: 'wall' };
            }
          }
        }

        // 3. Mirrors (reflective)
        for (const m of mirrors) {
          const ep = mirrorEndpoints(m);
          const hit = intersectRaySeg(ray.ox, ray.oy, ray.dx, ray.dy, ep.x1, ep.y1, ep.x2, ep.y2);
          if (hit && (!best || hit.t < best.t)) {
            best = { ...hit, type: 'mirror', mirror: m };
          }
        }

        // 4. Splitters (splits ray into +/- 45 deg)
        for (const sp of splitters) {
          const hit = intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, sp.x, sp.y, sp.r);
          if (hit && (!best || hit.t < best.t)) {
            best = { ...hit, type: 'splitter', splitter: sp };
          }
        }

        // 5. Players
        for (const p of players) {
          if (!p.alive) continue;
          // Ignore self on initial segment (bounce 0) so gun doesn't clip shooter
          if (p.idx === shooterIdx && ray.bounces === 0) continue;
          const hit = intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, p.x, p.y, PLAYER_R + 2);
          if (hit && (!best || hit.t < best.t)) {
            best = { ...hit, type: 'player', player: p };
          }
        }

        if (!best) continue;
        segments.push({ x1: ray.ox, y1: ray.oy, x2: best.x, y2: best.y, bounces: ray.bounces });

        if (best.type === 'player') {
          if (isLiveFire) {
            hitEvents.push({
              targetIdx: best.player.idx,
              shooterIdx,
              bounces: ray.bounces,
              usedEnemyMirror: ray.usedEnemyMirror,
              x: best.x,
              y: best.y,
            });
          }
          continue;
        }

        if (best.type === 'wall') {
          if (isLiveFire) addSparks(best.x, best.y, PAL.white, 6, 130, 2.4);
          continue;
        }

        if (ray.bounces >= maxBounces) continue;

        if (best.type === 'splitter') {
          if (isLiveFire) {
            best.splitter.flash = 1;
            addSparks(best.x, best.y, PAL.gold, 12, 180, 3);
            addShockwave(best.splitter.x, best.splitter.y, PAL.gold, 42);
          }
          const baseA = Math.atan2(ray.dy, ray.dx);
          for (const offset of [-Math.PI * 0.35, Math.PI * 0.35]) {
            const na = baseA + offset;
            const ndx = Math.cos(na);
            const ndy = Math.sin(na);
            queue.push({
              ox: best.splitter.x + ndx * (best.splitter.r + 3),
              oy: best.splitter.y + ndy * (best.splitter.r + 3),
              dx: ndx,
              dy: ndy,
              bounces: ray.bounces + 1,
              usedEnemyMirror: ray.usedEnemyMirror,
            });
          }
          continue;
        }

        // Reflection off mirror or chrome rail
        const dot = ray.dx * best.nx + ray.dy * best.ny;
        const rdx = ray.dx - 2 * dot * best.nx;
        const rdy = ray.dy - 2 * dot * best.ny;
        const rlen = Math.hypot(rdx, rdy) || 1;
        const ndx = rdx / rlen;
        const ndy = rdy / rlen;

        let usedEnemy = ray.usedEnemyMirror;
        if (best.type === 'mirror') {
          if (best.mirror.owner !== -1 && best.mirror.owner !== shooterIdx) {
            usedEnemy = true;
          }
          if (isLiveFire) {
            best.mirror.flash = 1;
            addSparks(best.x, best.y, PAL.mirrorEdge, 10, 170, 2.8);
            if (best.mirror.owner !== -1) {
              best.mirror.hp--;
            }
          }
        } else if (best.type === 'rail' && isLiveFire) {
          addSparks(best.x, best.y, PAL.mirrorEdge, 8, 150, 2.5);
        }

        queue.push({
          ox: best.x + ndx * 1.2,
          oy: best.y + ndy * 1.2,
          dx: ndx,
          dy: ndy,
          bounces: ray.bounces + 1,
          usedEnemyMirror: usedEnemy,
        });
      }

      return { segments, hitEvents };
    }

    // ==================== PLAYER ACTIONS ====================
    function getNearbyOwnMirror(p) {
      let closest = null;
      let bestD = 46;
      for (const m of mirrors) {
        if (m.owner !== p.idx) continue;
        const d = dist(p.x, p.y, m.x, m.y);
        if (d < bestD) {
          bestD = d;
          closest = m;
        }
      }
      return closest;
    }

    function getProposedMirror(p) {
      const placeDist = 42;
      const x = clamp(p.x + Math.cos(p.angle) * placeDist, 38, AW - 38);
      const y = clamp(p.y + Math.sin(p.angle) * placeDist, 38, AH - 38);
      // Angle at +45 deg from facing direction so firing straight at it banks 90 deg!
      const snapped = Math.round((p.angle + Math.PI * 0.25) / (Math.PI * 0.25)) * (Math.PI * 0.25);
      return { x, y, angle: snapped };
    }

    function pointInWall(x, y, pad = 10) {
      for (const w of walls) {
        if (x > w.x - pad && x < w.x + w.w + pad && y > w.y - pad && y < w.y + w.h + pad) {
          return true;
        }
      }
      return false;
    }

    function deployOrRotateMirror(p) {
      if (state !== 'playing' || !p.alive || p.mirrorCd > 0) return;

      const near = getNearbyOwnMirror(p);
      if (near) {
        near.angle += Math.PI * 0.25;
        near.flash = 0.85;
        p.mirrorCd = 0.16;
        addSparks(near.x, near.y, p.color, 8, 120, 2.6);
        ctx.audio.playTone(760, 0.06, 'triangle', 0.22, 1020);
        return;
      }

      const prop = getProposedMirror(p);
      if (pointInWall(prop.x, prop.y, 12)) {
        ctx.audio.playTone(210, 0.08, 'sawtooth', 0.18, 140);
        addCallout(p.x, p.y - 26, '掩体内无法放镜!', PAL.muted, 0.7);
        return;
      }

      // Enforce per-player max mirror count
      const own = mirrors.filter((m) => m.owner === p.idx);
      if (own.length >= MAX_MIRRORS) {
        const oldest = own.reduce((a, b) => (a.age > b.age ? a : b));
        addSparks(oldest.x, oldest.y, p.color, 10, 110, 2.5);
        mirrors = mirrors.filter((m) => m !== oldest);
      }

      mirrors.push({
        x: prop.x,
        y: prop.y,
        angle: prop.angle,
        half: MIRROR_HALF,
        owner: p.idx,
        hp: 3,
        maxHp: 3,
        flash: 1,
        age: 0,
      });
      p.mirrorCd = MIRROR_CD;
      addSparks(prop.x, prop.y, p.color, 12, 140, 3);
      addShockwave(prop.x, prop.y, p.color, 34);
      ctx.audio.playTone(540, 0.08, 'sine', 0.24, 980);
    }

    function fireLaser(p) {
      if (state !== 'playing' || !p.alive || p.laserCd > 0) return;
      const cd = p.overcharge > 0 ? LASER_CD * 0.45 : LASER_CD;
      p.laserCd = cd;
      p.recoil = 7;
      p.chargeFlash = 1;
      p.faceMood = 'fire';
      p.moodTimer = 0.28;

      const ox = p.x;
      const oy = p.y;
      const dx = Math.cos(p.angle);
      const dy = Math.sin(p.angle);

      const res = traceRay(ox, oy, dx, dy, p.idx, MAX_BOUNCES, true);
      beams.push({
        segments: res.segments,
        color: p.color,
        life: 0.36,
        maxLife: 0.36,
        width: 7,
      });

      // Shatter depleted player mirrors
      for (let i = mirrors.length - 1; i >= 0; i--) {
        if (mirrors[i].owner !== -1 && mirrors[i].hp <= 0) {
          addSparks(mirrors[i].x, mirrors[i].y, PAL.mirrorEdge, 16, 200, 3.2);
          ctx.audio.playNoise(0.08, 0.22, 1600, 6000);
          mirrors.splice(i, 1);
        }
      }

      // Rich laser audio pitched slightly by bounce count
      const maxB = res.segments.reduce((m, s) => Math.max(m, s.bounces), 0);
      ctx.audio.sfx('laser');
      if (maxB > 0) {
        ctx.audio.playTone(640 + maxB * 140, 0.12, 'triangle', 0.2, 1180 + maxB * 120);
      }
      shake = Math.max(shake, 4 + maxB * 1.5);

      for (const ev of res.hitEvents) {
        pendingHits.push(ev);
      }
    }

    function resolvePendingHits() {
      if (pendingHits.length === 0 || state !== 'playing') return;
      const deadSet = new Set();
      let mainEvent = pendingHits[0];

      for (const ev of pendingHits) {
        deadSet.add(ev.targetIdx);
        const victim = players[ev.targetIdx];
        if (victim.alive) {
          victim.alive = false;
          victim.faceMood = 'dead';
          addSparks(victim.x, victim.y, victim.color, 34, 290, 4.4);
          addSparks(victim.x, victim.y, PAL.white, 18, 220, 3.2);
          addShockwave(victim.x, victim.y, victim.color, 95);
        }
        if (ev.bounces > mainEvent.bounces) mainEvent = ev;
      }
      pendingHits = [];

      hitstop = 0.16;
      shake = 15;
      ctx.audio.sfx('explosion');

      if (deadSet.size === 2) {
        roundBanner = '双双汽化！同归于尽！';
        roundSub = '本局作废，准备重赛...';
        roundBannerColor = PAL.gold;
        addCallout(AW * 0.5, AH * 0.45, 'DOUBLE KO!!', PAL.gold, 1.8);
      } else {
        const victimIdx = [...deadSet][0];
        const winnerIdx = 1 - victimIdx;
        const selfZap = mainEvent.shooterIdx === victimIdx;
        scores[winnerIdx]++;
        players[winnerIdx].faceMood = 'win';

        let styleTag = '精准直击！';
        if (selfZap) {
          styleTag = '自杀式折射!! 😂 搬起棱镜砸自己!';
        } else if (mainEvent.usedEnemyMirror && mainEvent.bounces >= 1) {
          styleTag = `借敌镜 ${mainEvent.bounces} 折绝杀!! 😈`;
        } else if (mainEvent.bounces >= 3) {
          styleTag = `${mainEvent.bounces} 折光学鬼才!!! ✨`;
        } else if (mainEvent.bounces === 2) {
          styleTag = '二折几何大师!! 📐';
        } else if (mainEvent.bounces === 1) {
          styleTag = '一折绕后狙杀! 🎯';
        }

        const winName = winnerIdx === 0 ? 'P1 霓虹蓝' : 'P2 脉冲红';
        roundBanner = `${winName} 拿下第 ${roundNum} 局！`;
        roundSub = styleTag;
        roundBannerColor = players[winnerIdx].color;
        addCallout(mainEvent.x, mainEvent.y - 24, styleTag, PAL.gold, 1.7);
        ctx.reportScore(Math.max(scores[0], scores[1]));
      }

      if (scores[0] >= TARGET_WINS || scores[1] >= TARGET_WINS) {
        matchWinner = scores[0] >= TARGET_WINS ? 0 : 1;
        state = 'matchEnd';
        roundTimer = 0;
        ctx.audio.sfx('win');
        ctx.reportState('won');
        ctx.setHudInfo(`${matchWinner === 0 ? 'P1 霓虹蓝' : 'P2 脉冲红'} 夺得光学冠军! (${scores[0]}:${scores[1]})`);
      } else {
        state = 'roundEnd';
        roundTimer = 2.05;
        ctx.setHudInfo(`P1 ${scores[0]} : ${scores[1]} P2 ｜ ${roundSub}`);
      }
    }

    // ==================== PHYSICS & MOVEMENT ====================
    function movePlayer(p, dx, dy, dt) {
      if (!p.alive) return;
      const len = Math.hypot(dx, dy);
      if (len > 0.01) {
        const nx = dx / len;
        const ny = dy / len;
        p.vx = nx * PLAYER_SPEED;
        p.vy = ny * PLAYER_SPEED;
        // Smooth shortest-arc turn toward movement direction
        const targetA = Math.atan2(ny, nx);
        let diff = targetA - p.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.angle += diff * Math.min(1, dt * 16);
      } else {
        p.vx *= Math.pow(0.001, dt);
        p.vy *= Math.pow(0.001, dt);
      }

      p.x = clamp(p.x + p.vx * dt, PLAYER_R + 6, AW - PLAYER_R - 6);
      p.y = clamp(p.y + p.vy * dt, PLAYER_R + 6, AH - PLAYER_R - 6);

      // Push out of cover walls
      for (const w of walls) {
        const cx = clamp(p.x, w.x, w.x + w.w);
        const cy = clamp(p.y, w.y, w.y + w.h);
        const ddx = p.x - cx;
        const ddy = p.y - cy;
        const d = Math.hypot(ddx, ddy);
        if (d < PLAYER_R) {
          if (d > 0.001) {
            p.x += (ddx / d) * (PLAYER_R - d);
            p.y += (ddy / d) * (PLAYER_R - d);
          } else {
            p.y = w.y - PLAYER_R;
          }
        }
      }

      // Push out of splitters
      for (const sp of splitters) {
        const d = dist(p.x, p.y, sp.x, sp.y);
        const minD = PLAYER_R + sp.r;
        if (d < minD && d > 0.001) {
          p.x += ((p.x - sp.x) / d) * (minD - d);
          p.y += ((p.y - sp.y) / d) * (minD - d);
        }
      }
    }

    function spawnPowerup() {
      if (powerups.length >= 2) return;
      for (let tries = 0; tries < 20; tries++) {
        const x = 140 + Math.random() * (AW - 280);
        const y = 76 + Math.random() * (AH - 152);
        if (pointInWall(x, y, 28)) continue;
        if (splitters.some((s) => dist(x, y, s.x, s.y) < 55)) continue;
        if (players.some((p) => dist(x, y, p.x, p.y) < 75)) continue;
        const kind = Math.random() < 0.55 ? 'overcharge' : 'splitter';
        powerups.push({ x, y, kind, r: 15, bob: Math.random() * 6 });
        addShockwave(x, y, kind === 'overcharge' ? PAL.gold : PAL.violet, 38);
        return;
      }
    }

    // ==================== INPUT HANDLING ====================
    function onKeyDown(e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      held.add(e.code);

      if (state === 'matchEnd') {
        if (['Space', 'Enter', 'KeyR'].includes(e.code)) {
          ctx.audio.sfx('click');
          resetMatch();
        }
        return;
      }

      if (state === 'playing') {
        // P1: F / Space fire, Q / E mirror
        if (e.code === 'KeyF' || e.code === 'Space') fireLaser(players[0]);
        if (e.code === 'KeyQ' || e.code === 'KeyE') deployOrRotateMirror(players[0]);
        // P2: Enter (mapped from KeyO) fire, U / P / Slash mirror
        if (e.code === 'Enter') fireLaser(players[1]);
        if (e.code === 'KeyU' || e.code === 'KeyP' || e.code === 'Slash') {
          deployOrRotateMirror(players[1]);
        }
      }
    }

    function onKeyUp(e) {
      held.delete(e.code);
    }

    ctx.onKey(onKeyDown, 'keydown');
    ctx.onKey(onKeyUp, 'keyup');

    function getCanvasPt(ev) {
      const rect = view.canvas.getBoundingClientRect();
      return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
    }

    function inRect(pt, r) {
      return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
    }

    function onPointerDown(ev) {
      const pt = getCanvasPt(ev);
      if (state === 'matchEnd' && inRect(pt, rematchRect)) {
        ctx.audio.sfx('click');
        resetMatch();
        return;
      }
      if (state === 'playing') {
        if (inRect(pt, p1MirrorBtn)) {
          deployOrRotateMirror(players[0]);
        } else if (inRect(pt, p2MirrorBtn)) {
          deployOrRotateMirror(players[1]);
        }
      }
    }

    function onPointerMove(ev) {
      const pt = getCanvasPt(ev);
      hoverRematch = state === 'matchEnd' && inRect(pt, rematchRect);
    }

    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
    });

    // ==================== UPDATE LOOP ====================
    function update(dt) {
      clock += dt;

      if (hitstop > 0) {
        hitstop = Math.max(0, hitstop - dt);
        shake = Math.max(0, shake - dt * 20);
        return;
      }

      shake = Math.max(0, shake - dt * 32);

      // Update VFX
      for (let i = beams.length - 1; i >= 0; i--) {
        beams[i].life -= dt;
        if (beams[i].life <= 0) beams.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.08, dt);
        pt.vy *= Math.pow(0.08, dt);
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.life -= dt;
        s.r = lerp(s.maxR, 6, Math.max(0, s.life / s.maxLife));
        if (s.life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.y += co.vy * dt;
        co.life -= dt;
        if (co.life <= 0) callouts.splice(i, 1);
      }
      for (const m of mirrors) {
        m.age += dt;
        m.flash = Math.max(0, m.flash - dt * 3.5);
      }
      for (const sp of splitters) {
        sp.spin += dt * 0.9;
        sp.flash = Math.max(0, sp.flash - dt * 3);
      }

      if (state === 'roundEnd') {
        roundTimer -= dt;
        if (roundTimer <= 0) {
          setupRound(roundNum + 1);
        }
        return;
      }
      if (state !== 'playing') return;

      // Player movement
      const p1dx = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      const p1dy = (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0);
      const p2dx = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0);
      const p2dy = (held.has('ArrowDown') ? 1 : 0) - (held.has('ArrowUp') ? 1 : 0);

      movePlayer(players[0], p1dx, p1dy, dt);
      movePlayer(players[1], p2dx, p2dy, dt);

      // Push players apart softly
      if (players[0].alive && players[1].alive) {
        const d = dist(players[0].x, players[0].y, players[1].x, players[1].y);
        const minD = PLAYER_R * 2 + 2;
        if (d < minD && d > 0.001) {
          const push = (minD - d) * 0.5;
          const nx = (players[1].x - players[0].x) / d;
          const ny = (players[1].y - players[0].y) / d;
          players[0].x -= nx * push;
          players[0].y -= ny * push;
          players[1].x += nx * push;
          players[1].y += ny * push;
        }
      }

      // Cooldowns & powerup pickups
      for (const p of players) {
        p.laserCd = Math.max(0, p.laserCd - dt);
        p.mirrorCd = Math.max(0, p.mirrorCd - dt);
        p.overcharge = Math.max(0, p.overcharge - dt);
        p.recoil = Math.max(0, p.recoil - dt * 28);
        p.chargeFlash = Math.max(0, p.chargeFlash - dt * 5);
        if (p.moodTimer > 0) {
          p.moodTimer -= dt;
          if (p.moodTimer <= 0 && p.alive) p.faceMood = 'normal';
        }
      }

      powerupTimer -= dt;
      if (powerupTimer <= 0) {
        spawnPowerup();
        powerupTimer = 7.5;
      }

      for (let i = powerups.length - 1; i >= 0; i--) {
        const pu = powerups[i];
        pu.bob += dt * 3.5;
        for (const p of players) {
          if (!p.alive) continue;
          if (dist(p.x, p.y, pu.x, pu.y) < PLAYER_R + pu.r) {
            if (pu.kind === 'overcharge') {
              p.overcharge = 5.5;
              addCallout(p.x, p.y - 24, '⚡ 极速充能!', PAL.gold, 1.1);
            } else {
              splitters.push({ x: pu.x, y: pu.y, r: 20, spin: 0, flash: 1 });
              addCallout(pu.x, pu.y - 24, '💎 分光晶核已部署!', PAL.violet, 1.3);
            }
            addSparks(pu.x, pu.y, pu.kind === 'overcharge' ? PAL.gold : PAL.violet, 14, 170, 3);
            ctx.audio.sfx('coin');
            powerups.splice(i, 1);
            break;
          }
        }
      }

      resolvePendingHits();
    }

    // ==================== RENDERING (NEON CRYSTAL LAB) ====================
    function drawRoundRect(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawBackground() {
      const grad = c.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.6, PAL.bg);
      grad.addColorStop(1, PAL.bgDeep);
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);

      // Subtle laboratory circuit lines in outer frame
      c.strokeStyle = 'rgba(34, 211, 238, 0.045)';
      c.lineWidth = 1;
      for (let x = 0; x < W; x += 48) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, H);
        c.stroke();
      }
      for (let y = 0; y < H; y += 48) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(W, y);
        c.stroke();
      }
    }

    function drawArena() {
      // Optical bench floor
      const floorGrad = c.createLinearGradient(0, 0, AW, AH);
      floorGrad.addColorStop(0, '#0b1122');
      floorGrad.addColorStop(0.5, '#0d1528');
      floorGrad.addColorStop(1, '#120d21');
      c.fillStyle = floorGrad;
      c.fillRect(0, 0, AW, AH);

      // Precision calibration grid
      c.strokeStyle = PAL.grid;
      c.lineWidth = 1;
      c.beginPath();
      for (let x = 40; x < AW; x += 40) {
        c.moveTo(x, 0);
        c.lineTo(x, AH);
      }
      for (let y = 40; y < AH; y += 40) {
        c.moveTo(0, y);
        c.lineTo(AW, y);
      }
      c.stroke();

      // Subtle center optical reticle
      c.save();
      c.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(AW * 0.5, AH * 0.5, 86, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([4, 6]);
      c.beginPath();
      c.moveTo(AW * 0.5, 10);
      c.lineTo(AW * 0.5, AH - 10);
      c.stroke();
      c.restore();

      // Outer frame walls + highlighted reflective chrome rails on top & bottom
      c.strokeStyle = '#334155';
      c.lineWidth = 4;
      c.strokeRect(0, 0, AW, AH);

      const railL = 170;
      const railR = AW - 170;
      c.save();
      c.strokeStyle = PAL.mirrorEdge;
      c.shadowColor = PAL.p1;
      c.shadowBlur = 12;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(railL, 1.5);
      c.lineTo(railR, 1.5);
      c.moveTo(railL, AH - 1.5);
      c.lineTo(railR, AH - 1.5);
      c.stroke();
      c.restore();

      // Tiny label on reflective rails
      c.fillStyle = 'rgba(186, 230, 253, 0.55)';
      c.font = 'bold 10px ui-monospace, monospace';
      c.textAlign = 'center';
      c.fillText('▲ 反射镜墙 REFLECTIVE RAIL ▲', AW * 0.5, 14);
      c.fillText('▼ 反射镜墙 REFLECTIVE RAIL ▼', AW * 0.5, AH - 6);

      // Cover walls (matte obsidian titanium baffles)
      for (const w of walls) {
        c.fillStyle = PAL.wallFill;
        drawRoundRect(w.x, w.y, w.w, w.h, 5);
        c.fill();
        c.strokeStyle = PAL.wallEdge;
        c.lineWidth = 2;
        c.stroke();

        // Diagonal hazard hatching inside baffle
        c.save();
        drawRoundRect(w.x + 3, w.y + 3, w.w - 6, w.h - 6, 3);
        c.clip();
        c.strokeStyle = 'rgba(148, 163, 184, 0.12)';
        c.lineWidth = 3;
        for (let k = -w.h; k < w.w + w.h; k += 14) {
          c.beginPath();
          c.moveTo(w.x + k, w.y);
          c.lineTo(w.x + k - w.h, w.y + w.h);
          c.stroke();
        }
        c.restore();
      }

      // Beam splitters (rotating glowing crystal diamonds)
      for (const sp of splitters) {
        c.save();
        c.translate(sp.x, sp.y);
        c.rotate(sp.spin);
        const r = sp.r;
        c.shadowColor = sp.flash > 0 ? PAL.white : PAL.violet;
        c.shadowBlur = 14 + sp.flash * 14;
        c.fillStyle = sp.flash > 0 ? '#faf5ff' : 'rgba(192, 132, 252, 0.35)';
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(0, -r);
        c.lineTo(r * 0.85, 0);
        c.lineTo(0, r);
        c.lineTo(-r * 0.85, 0);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillStyle = PAL.white;
        c.beginPath();
        c.arc(0, 0, 4, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Powerups
      for (const pu of powerups) {
        const py = pu.y + Math.sin(pu.bob) * 4;
        const col = pu.kind === 'overcharge' ? PAL.gold : PAL.violet;
        c.save();
        c.translate(pu.x, py);
        c.shadowColor = col;
        c.shadowBlur = 14;
        c.fillStyle = 'rgba(15, 23, 42, 0.85)';
        c.strokeStyle = col;
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(0, 0, pu.r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = col;
        c.font = 'bold 14px sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(pu.kind === 'overcharge' ? '⚡' : '💎', 0, 1);
        c.restore();
      }

      // Ghost mirror placement / rotation preview for alive players
      if (state === 'playing') {
        for (const p of players) {
          if (!p.alive) continue;
          const near = getNearbyOwnMirror(p);
          c.save();
          if (near) {
            c.strokeStyle = p.color;
            c.globalAlpha = 0.45 + Math.sin(clock * 8) * 0.2;
            c.lineWidth = 1.6;
            c.setLineDash([4, 4]);
            c.beginPath();
            c.arc(near.x, near.y, 22, 0, Math.PI * 2);
            c.stroke();
          } else {
            const prop = getProposedMirror(p);
            if (!pointInWall(prop.x, prop.y, 12)) {
              c.translate(prop.x, prop.y);
              c.rotate(prop.angle);
              c.globalAlpha = 0.28;
              c.strokeStyle = p.color;
              c.lineWidth = 3;
              c.setLineDash([5, 4]);
              c.beginPath();
              c.moveTo(-MIRROR_HALF, 0);
              c.lineTo(MIRROR_HALF, 0);
              c.stroke();
            }
          }
          c.restore();
        }
      }

      // Live tactical laser preview sightlines (up to 2 bounces!)
      if (state === 'playing') {
        for (const p of players) {
          if (!p.alive) continue;
          const ox = p.x;
          const oy = p.y;
          const preview = traceRay(ox, oy, Math.cos(p.angle), Math.sin(p.angle), p.idx, 2, false);
          c.save();
          c.setLineDash([6, 7]);
          c.lineDashOffset = -clock * 45;
          for (const seg of preview.segments) {
            c.strokeStyle = p.color;
            c.globalAlpha = seg.bounces === 0 ? 0.3 : (seg.bounces === 1 ? 0.22 : 0.14);
            c.lineWidth = 1.6;
            c.beginPath();
            c.moveTo(seg.x1, seg.y1);
            c.lineTo(seg.x2, seg.y2);
            c.stroke();
          }
          c.restore();
        }
      }

      // Crystal Mirrors
      for (const m of mirrors) {
        const col = m.owner === 0 ? PAL.p1 : (m.owner === 1 ? PAL.p2 : PAL.mirrorEdge);
        c.save();
        c.translate(m.x, m.y);
        c.rotate(m.angle);
        c.shadowColor = m.flash > 0 ? PAL.white : col;
        c.shadowBlur = 12 + m.flash * 16;

        // Faceted crystal prism bar
        c.fillStyle = m.flash > 0 ? '#ffffff' : 'rgba(224, 242, 254, 0.92)';
        c.beginPath();
        c.moveTo(-m.half, 0);
        c.lineTo(-m.half + 6, -4.5);
        c.lineTo(m.half - 6, -4.5);
        c.lineTo(m.half, 0);
        c.lineTo(m.half - 6, 4.5);
        c.lineTo(-m.half + 6, 4.5);
        c.closePath();
        c.fill();

        c.strokeStyle = col;
        c.lineWidth = 2.2;
        c.stroke();

        // Owner node & durability pips
        c.shadowBlur = 0;
        if (m.owner !== -1) {
          for (let k = 0; k < m.hp; k++) {
            const px = (k - (m.hp - 1) * 0.5) * 9;
            c.fillStyle = col;
            c.beginPath();
            c.arc(px, 0, 2.2, 0, Math.PI * 2);
            c.fill();
          }
        } else {
          c.fillStyle = '#0f172a';
          c.beginPath();
          c.arc(0, 0, 3.2, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }

      // Active fired laser beams (layered neon bloom + white core)
      for (const b of beams) {
        const alpha = clamp(b.life / b.maxLife, 0, 1);
        c.save();
        c.lineCap = 'round';
        c.lineJoin = 'round';
        // Outer glow
        c.strokeStyle = b.color;
        c.shadowColor = b.color;
        c.shadowBlur = 22;
        c.globalAlpha = alpha * 0.7;
        c.lineWidth = b.width * (1.2 + alpha * 0.8);
        c.beginPath();
        for (const s of b.segments) {
          c.moveTo(s.x1, s.y1);
          c.lineTo(s.x2, s.y2);
        }
        c.stroke();

        // White-hot inner core
        c.shadowBlur = 6;
        c.strokeStyle = '#ffffff';
        c.globalAlpha = Math.min(1, alpha * 1.25);
        c.lineWidth = Math.max(2, b.width * 0.45 * alpha);
        c.stroke();

        // Bounce node diamonds
        for (let i = 1; i < b.segments.length; i++) {
          const s = b.segments[i];
          const r = 7 * alpha;
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.moveTo(s.x1, s.y1 - r);
          c.lineTo(s.x1 + r, s.y1);
          c.lineTo(s.x1, s.y1 + r);
          c.lineTo(s.x1 - r, s.y1);
          c.closePath();
          c.fill();
        }
        c.restore();
      }

      // Players (Neon Lab Emitter Bots)
      for (const p of players) {
        if (!p.alive) continue;
        c.save();
        const rx = p.x - Math.cos(p.angle) * p.recoil;
        const ry = p.y - Math.sin(p.angle) * p.recoil;
        c.translate(rx, ry);

        // Overcharge halo
        if (p.overcharge > 0) {
          c.strokeStyle = PAL.gold;
          c.lineWidth = 2;
          c.setLineDash([4, 4]);
          c.beginPath();
          c.arc(0, 0, PLAYER_R + 7, clock * 4, clock * 4 + Math.PI * 2);
          c.stroke();
          c.setLineDash([]);
        }

        // Laser barrel
        c.save();
        c.rotate(p.angle);
        c.fillStyle = '#1e293b';
        c.strokeStyle = p.color;
        c.lineWidth = 2;
        drawRoundRect(6, -5, 16, 10, 3);
        c.fill();
        c.stroke();
        // Emitter lens tip
        c.fillStyle = p.chargeFlash > 0 ? '#ffffff' : p.color;
        c.shadowColor = p.color;
        c.shadowBlur = 10;
        c.fillRect(19, -3.5, 4, 7);
        c.restore();

        // Bot chassis
        c.shadowColor = p.color;
        c.shadowBlur = 16;
        c.fillStyle = '#0f172a';
        c.strokeStyle = p.color;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, PLAYER_R, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.shadowBlur = 0;

        // Cute visor eyes
        const eyeOffX = Math.cos(p.angle) * 4;
        const eyeOffY = Math.sin(p.angle) * 4;
        c.fillStyle = p.color;
        if (p.faceMood === 'fire') {
          c.fillRect(eyeOffX - 5, eyeOffY - 2, 10, 3.5);
        } else {
          c.beginPath();
          c.arc(eyeOffX - 4, eyeOffY - 1, 2.3, 0, Math.PI * 2);
          c.arc(eyeOffX + 4, eyeOffY - 1, 2.3, 0, Math.PI * 2);
          c.fill();
        }

        // Cooldown arc under player
        if (p.laserCd > 0) {
          const maxCd = p.overcharge > 0 ? LASER_CD * 0.45 : LASER_CD;
          const pct = 1 - clamp(p.laserCd / maxCd, 0, 1);
          c.strokeStyle = 'rgba(255,255,255,0.2)';
          c.lineWidth = 3;
          c.beginPath();
          c.arc(0, 0, PLAYER_R + 5, -Math.PI * 0.5, Math.PI * 1.5);
          c.stroke();
          c.strokeStyle = p.color;
          c.beginPath();
          c.arc(0, 0, PLAYER_R + 5, -Math.PI * 0.5, -Math.PI * 0.5 + pct * Math.PI * 2);
          c.stroke();
        }

        // Player badge
        c.fillStyle = p.color;
        c.font = 'bold 10px ui-monospace, monospace';
        c.textAlign = 'center';
        c.fillText(p.idx === 0 ? 'P1' : 'P2', 0, -PLAYER_R - 7);
        c.restore();
      }

      // Shockwaves
      for (const s of shockwaves) {
        c.save();
        c.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        c.strokeStyle = s.color;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Particles
      for (const pt of particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        if (pt.shape === 'diamond') {
          c.translate(pt.x, pt.y);
          c.rotate(Math.PI * 0.25);
          c.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
        } else {
          c.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
        }
        c.restore();
      }

      // Floating callouts
      for (const co of callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.maxLife, 0, 1);
        c.font = 'bold 18px system-ui, sans-serif';
        c.textAlign = 'center';
        c.strokeStyle = 'rgba(9, 13, 26, 0.9)';
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }
    }

    function drawHUD() {
      // Top Lab Glass Score Bar
      const barW = Math.min(W - 24, 680);
      const barH = 48;
      const bx = (W - barW) * 0.5;
      const by = 10;

      c.save();
      c.fillStyle = 'rgba(15, 23, 42, 0.85)';
      c.strokeStyle = 'rgba(34, 211, 238, 0.3)';
      c.lineWidth = 1.5;
      drawRoundRect(bx, by, barW, barH, 12);
      c.fill();
      c.stroke();

      // P1 side
      const p1Mir = mirrors.filter((m) => m.owner === 0).length;
      const p2Mir = mirrors.filter((m) => m.owner === 1).length;

      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.font = 'bold 15px system-ui, sans-serif';
      c.fillText('P1 霓虹蓝', bx + 16, by + 17);
      c.fillStyle = PAL.muted;
      c.font = '11px ui-monospace, monospace';
      c.fillText(`棱镜 ${p1Mir}/${MAX_MIRRORS}`, bx + 16, by + 35);

      // P1 win dots
      for (let i = 0; i < TARGET_WINS; i++) {
        c.fillStyle = i < scores[0] ? PAL.p1 : 'rgba(148,163,184,0.22)';
        c.beginPath();
        c.arc(bx + 126 + i * 18, by + 24, 6, 0, Math.PI * 2);
        c.fill();
      }

      // Center Round & Map
      c.textAlign = 'center';
      c.fillStyle = PAL.white;
      c.font = 'bold 15px system-ui, sans-serif';
      c.fillText(`${scores[0]}  :  ${scores[1]}`, W * 0.5, by + 18);
      c.fillStyle = PAL.gold;
      c.font = 'bold 11px system-ui, sans-serif';
      c.fillText(`第 ${roundNum} 局 · ${MAPS[(roundNum - 1) % MAPS.length].name}`, W * 0.5, by + 36);

      // P2 side
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.font = 'bold 15px system-ui, sans-serif';
      c.fillText('P2 脉冲红', bx + barW - 16, by + 17);
      c.fillStyle = PAL.muted;
      c.font = '11px ui-monospace, monospace';
      c.fillText(`棱镜 ${p2Mir}/${MAX_MIRRORS}`, bx + barW - 16, by + 35);

      for (let i = 0; i < TARGET_WINS; i++) {
        c.fillStyle = i < scores[1] ? PAL.p2 : 'rgba(148,163,184,0.22)';
        c.beginPath();
        c.arc(bx + barW - 126 - i * 18, by + 24, 6, 0, Math.PI * 2);
        c.fill();
      }

      // Bottom control strip + touchable mirror buttons for iPad
      const btnW = 104;
      const btnH = 26;
      const botY = H - 34;
      p1MirrorBtn = { x: 14, y: botY, w: btnW, h: btnH };
      p2MirrorBtn = { x: W - 14 - btnW, y: botY, w: btnW, h: btnH };

      c.fillStyle = 'rgba(34, 211, 238, 0.16)';
      c.strokeStyle = PAL.p1;
      c.lineWidth = 1.2;
      drawRoundRect(p1MirrorBtn.x, p1MirrorBtn.y, p1MirrorBtn.w, p1MirrorBtn.h, 8);
      c.fill();
      c.stroke();
      c.fillStyle = PAL.p1;
      c.font = 'bold 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('◈ 放/转镜 [Q]', p1MirrorBtn.x + btnW * 0.5, botY + btnH * 0.5 + 1);

      c.fillStyle = 'rgba(244, 63, 94, 0.16)';
      c.strokeStyle = PAL.p2;
      drawRoundRect(p2MirrorBtn.x, p2MirrorBtn.y, p2MirrorBtn.w, p2MirrorBtn.h, 8);
      c.fill();
      c.stroke();
      c.fillStyle = PAL.p2;
      c.fillText('◈ 放/转镜 [U]', p2MirrorBtn.x + btnW * 0.5, botY + btnH * 0.5 + 1);

      c.fillStyle = 'rgba(226, 232, 240, 0.72)';
      c.font = '12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('P1: WASD移动 + F激光 + Q放/转镜   ｜   P2: I/J/K/L移动 + O/回车激光 + U放/转镜', W * 0.5, botY + btnH * 0.5 + 1);
      c.restore();
    }

    function drawOverlays() {
      if (state === 'roundEnd') {
        c.save();
        c.fillStyle = 'rgba(9, 13, 26, 0.65)';
        drawRoundRect(W * 0.5 - 230, H * 0.5 - 52, 460, 104, 16);
        c.fill();
        c.strokeStyle = roundBannerColor;
        c.lineWidth = 2;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = roundBannerColor;
        c.font = 'bold 26px system-ui, sans-serif';
        c.fillText(roundBanner, W * 0.5, H * 0.5 - 14);
        c.fillStyle = PAL.white;
        c.font = '15px system-ui, sans-serif';
        c.fillText(roundSub, W * 0.5, H * 0.5 + 22);
        c.restore();
      } else if (state === 'matchEnd') {
        const winCol = matchWinner === 0 ? PAL.p1 : PAL.p2;
        const winTitle = matchWinner === 0 ? '🏆 P1 霓虹蓝 激光称霸！' : '🏆 P2 脉冲红 激光称霸！';

        c.save();
        c.fillStyle = 'rgba(5, 8, 18, 0.76)';
        c.fillRect(0, 0, W, H);

        const cw = 390;
        const ch = 220;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        c.fillStyle = '#0f172a';
        c.strokeStyle = winCol;
        c.lineWidth = 2.5;
        c.shadowColor = winCol;
        c.shadowBlur = 24;
        drawRoundRect(cx, cy, cw, ch, 18);
        c.fill();
        c.stroke();
        c.shadowBlur = 0;

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = winCol;
        c.font = 'bold 26px system-ui, sans-serif';
        c.fillText(winTitle, W * 0.5, cy + 52);

        c.fillStyle = PAL.white;
        c.font = 'bold 22px ui-monospace, monospace';
        c.fillText(`最终比分  ${scores[0]}  :  ${scores[1]}`, W * 0.5, cy + 96);

        c.fillStyle = PAL.muted;
        c.font = '13px system-ui, sans-serif';
        c.fillText(roundSub, W * 0.5, cy + 126);

        rematchRect = { x: W * 0.5 - 105, y: cy + 150, w: 210, h: 44 };
        c.fillStyle = hoverRematch ? PAL.gold : winCol;
        drawRoundRect(rematchRect.x, rematchRect.y, rematchRect.w, rematchRect.h, 11);
        c.fill();
        c.fillStyle = '#090d1a';
        c.font = 'bold 16px system-ui, sans-serif';
        c.fillText('再来一局 (空格 / O / 回车)', W * 0.5, rematchRect.y + 23);
        c.restore();
      }
    }

    function render() {
      drawBackground();
      c.save();
      const sx = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      c.translate(layout.ox + sx, layout.oy + sy);
      c.scale(layout.scale, layout.scale);
      drawArena();
      c.restore();
      drawHUD();
      drawOverlays();
    }

    // ==================== LIFECYCLE ====================
    computeLayout();
    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    resetMatch();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        resetMatch();
      },
      destroy() {},
    };
  },
};
