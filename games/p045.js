// p045 (#153) 双人拉力弯道漂移 (2P Top-Down Drift Race)
// Visual Style: 复古红白拉力赛道 (工业与科技) | Palette: ['#374151', '#ef4444', '#facc15']
// Controls: P1 WASD + F氮气 ｜ P2 IJKL + O/回车氮气

export default {
  id: 'p045',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    canvas.style.touchAction = 'none';
    let W = screen.w;
    let H = screen.h;

    const VW = 1000;
    const VH = 620;
    const TOTAL_LAPS = 3;
    const TRACK_HALF_W = 54;
    const WALL_HALF_W = 79;
    const CAR_RADIUS = 13;
    const SEG_COUNT = 180;

    // Retro red-white rally circuit control points (counter-clockwise, start on bottom straight heading right)
    const CTRL_PTS = [
      [430, 518],
      [650, 518],
      [845, 488],
      [902, 355],
      [838, 195],
      [685, 114],
      [535, 186],
      [405, 268],
      [255, 128],
      [115, 188],
      [98, 372],
      [182, 498],
    ];

    function catmullRom(p0, p1, p2, p3, t) {
      const t2 = t * t;
      const t3 = t2 * t;
      return 0.5 * (
        (2 * p1) +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3
      );
    }

    function buildTrack() {
      const raw = [];
      const n = CTRL_PTS.length;
      const sub = 24;
      for (let i = 0; i < n; i++) {
        const p0 = CTRL_PTS[(i - 1 + n) % n];
        const p1 = CTRL_PTS[i];
        const p2 = CTRL_PTS[(i + 1) % n];
        const p3 = CTRL_PTS[(i + 2) % n];
        for (let s = 0; s < sub; s++) {
          const t = s / sub;
          raw.push({
            x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
            y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
          });
        }
      }
      // Compute cumulative arc length and resample uniformly
      const cum = [0];
      for (let i = 1; i <= raw.length; i++) {
        const a = raw[i - 1];
        const b = raw[i % raw.length];
        cum.push(cum[i - 1] + dist(a.x, a.y, b.x, b.y));
      }
      const totalLen = cum[raw.length];
      const pts = [];
      let rIdx = 0;
      for (let i = 0; i < SEG_COUNT; i++) {
        const target = (i / SEG_COUNT) * totalLen;
        while (rIdx < raw.length - 1 && cum[rIdx + 1] < target) rIdx++;
        const segLen = Math.max(0.0001, cum[rIdx + 1] - cum[rIdx]);
        const f = (target - cum[rIdx]) / segLen;
        const a = raw[rIdx];
        const b = raw[(rIdx + 1) % raw.length];
        pts.push({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) });
      }
      // Compute tangents, normals, curvature
      for (let i = 0; i < SEG_COUNT; i++) {
        const prev = pts[(i - 1 + SEG_COUNT) % SEG_COUNT];
        const next = pts[(i + 1) % SEG_COUNT];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        pts[i].tx = dx / len;
        pts[i].ty = dy / len;
        pts[i].nx = -pts[i].ty;
        pts[i].ny = pts[i].tx;
      }
      for (let i = 0; i < SEG_COUNT; i++) {
        const prev = pts[(i - 2 + SEG_COUNT) % SEG_COUNT];
        const next = pts[(i + 2) % SEG_COUNT];
        const cross = prev.tx * next.ty - prev.ty * next.tx;
        pts[i].curv = cross;
      }
      return { pts, totalLen };
    }

    const track = buildTrack();
    const T = track.pts;

    function trackPointAt(segIdx, lateralOffset = 0) {
      const p = T[((segIdx % SEG_COUNT) + SEG_COUNT) % SEG_COUNT];
      return {
        x: p.x + p.nx * lateralOffset,
        y: p.y + p.ny * lateralOffset,
        angle: Math.atan2(p.ty, p.tx),
        tx: p.tx,
        ty: p.ty,
        nx: p.nx,
        ny: p.ny,
      };
    }

    // Track features: boost pads & oil slicks
    const boostPads = [
      { seg: 20, offset: 0, len: 34, w: 28 },
      { seg: 82, offset: -12, len: 34, w: 28 },
      { seg: 142, offset: 10, len: 34, w: 28 },
    ].map((b) => ({ ...b, ...trackPointAt(b.seg, b.offset) }));

    const oilSlicks = [
      { seg: 48, offset: 18, rx: 22, ry: 14 },
      { seg: 106, offset: -18, rx: 21, ry: 15 },
      { seg: 162, offset: -16, rx: 22, ry: 14 },
    ].map((o) => ({ ...o, ...trackPointAt(o.seg, o.offset) }));

    // Decorative roadside retro rally scenery (tire stacks, stands, pine clusters)
    const props = [
      { type: 'stand', x: 520, y: 588, angle: 0, w: 170, h: 24 },
      { type: 'stand', x: 530, y: 38, angle: 0.08, w: 150, h: 22 },
      { type: 'pit', x: 350, y: 404, angle: 0, w: 118, h: 30 },
      { type: 'banner', x: 645, y: 332, text: 'RALLY 86' },
      { type: 'tires', x: 750, y: 355 },
      { type: 'tires', x: 245, y: 292 },
      { type: 'tires', x: 565, y: 378 },
      { type: 'tires', x: 735, y: 245 },
      { type: 'tree', x: 46, y: 74, r: 22 },
      { type: 'tree', x: 952, y: 86, r: 24 },
      { type: 'tree', x: 944, y: 554, r: 22 },
      { type: 'tree', x: 58, y: 556, r: 21 },
      { type: 'tree', x: 405, y: 82, r: 19 },
      { type: 'tree', x: 255, y: 378, r: 17 },
      { type: 'tree', x: 720, y: 398, r: 18 },
    ];

    function nearestTrackPoint(x, y) {
      let bestDistSq = Infinity;
      let bestIdx = 0;
      let bestT = 0;
      let bestX = T[0].x;
      let bestY = T[0].y;
      for (let i = 0; i < SEG_COUNT; i++) {
        const a = T[i];
        const b = T[(i + 1) % SEG_COUNT];
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const lenSq = abx * abx + aby * aby || 1;
        const t = clamp(((x - a.x) * abx + (y - a.y) * aby) / lenSq, 0, 1);
        const px = a.x + abx * t;
        const py = a.y + aby * t;
        const dSq = (x - px) * (x - px) + (y - py) * (y - py);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
          bestT = t;
          bestX = px;
          bestY = py;
        }
      }
      const p = T[bestIdx];
      const dx = x - bestX;
      const dy = y - bestY;
      const signedOffset = dx * p.nx + dy * p.ny;
      return {
        idx: bestIdx,
        segFloat: bestIdx + bestT,
        x: bestX,
        y: bestY,
        dist: Math.sqrt(bestDistSq),
        signedOffset,
        tx: p.tx,
        ty: p.ty,
        nx: p.nx,
        ny: p.ny,
      };
    }

    // State
    const keys = new Set();
    let phase = 'title'; // 'title' | 'countdown' | 'racing' | 'over'
    let countdown = 3.2;
    let lastBeep = 4;
    let raceTime = 0;
    let time = 0;
    let shake = 0;
    let winner = null;
    let winCounts = [0, 0];

    let cars = [];
    let skids = [];
    let particles = [];
    let popups = [];
    let view = { ox: 0, oy: 0, scale: 1, hudH: 54 };

    function computeView() {
      const hudH = clamp(H * 0.1, 48, 60);
      const padX = 14;
      const padY = 10;
      const scale = Math.min((W - padX * 2) / VW, (H - hudH - padY * 2) / VH);
      const ox = (W - VW * scale) * 0.5;
      const oy = hudH + (H - hudH - VH * scale) * 0.5;
      view = { ox, oy, scale, hudH };
    }

    function createCar(id, name, num, color, accent, segIdx, latOffset) {
      const sp = trackPointAt(segIdx, latOffset);
      return {
        id,
        name,
        num,
        color,
        accent,
        x: sp.x,
        y: sp.y,
        vx: 0,
        vy: 0,
        angle: sp.angle,
        steerVis: 0,
        nitro: 45,
        usingNitro: false,
        boostTimer: 0,
        spinTimer: 0,
        oilImmune: 0,
        driftHeat: 0,
        drifting: false,
        braking: false,
        offTrack: false,
        wrongWay: false,
        lastSegFloat: segIdx,
        totalProgress: segIdx > SEG_COUNT * 0.5 ? segIdx - SEG_COUNT : segIdx,
        completedLaps: 0,
        lapStartTime: 0,
        bestLap: Infinity,
        finished: false,
        finishTime: 0,
        screechCd: 0,
        nitroSfxCd: 0,
      };
    }

    function resetRace(startCountdown = true) {
      cars = [
        createCar(1, 'P1 红焰', '01', '#ef4444', '#ffffff', SEG_COUNT - 3, -17),
        createCar(2, 'P2 雷霆', '02', '#facc15', '#111827', SEG_COUNT - 4, 17),
      ];
      skids = [];
      particles = [];
      popups = [];
      raceTime = 0;
      shake = 0;
      winner = null;
      countdown = 3.15;
      lastBeep = 4;
      phase = startCountdown ? 'countdown' : 'title';
      ctx.reportState('playing');
      updateHudText();
    }

    function updateHudText() {
      if (phase === 'title') {
        ctx.setHudInfo('P1: WASD+F氮气 ｜ P2: IJKL+O氮气 ｜ 漂移充能·三圈决胜');
      } else if (phase === 'over' && winner) {
        ctx.setHudInfo(`🏆 ${winner.name} 夺冠 (${winner.finishTime.toFixed(2)}s) ｜ 战绩 ${winCounts[0]}:${winCounts[1]}`);
      } else {
        const l1 = Math.min(TOTAL_LAPS, cars[0].completedLaps + 1);
        const l2 = Math.min(TOTAL_LAPS, cars[1].completedLaps + 1);
        ctx.setHudInfo(`P1 第${l1}/${TOTAL_LAPS}圈 ｜ P2 第${l2}/${TOTAL_LAPS}圈 ｜ ⏱ ${raceTime.toFixed(1)}s`);
      }
    }

    function spawnParticle(x, y, vx, vy, r, color, life, grow = 0) {
      if (particles.length > 260) particles.shift();
      particles.push({ x, y, vx, vy, r, color, life, maxLife: life, grow });
    }

    function spawnPopup(x, y, text, color) {
      popups.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
    }

    function addSkid(x1, y1, x2, y2, alpha) {
      if (skids.length > 520) skids.shift();
      skids.push({ x1, y1, x2, y2, alpha });
    }

    function startOrRematch() {
      ctx.audio.sfx('click', 'retro');
      resetRace(true);
    }

    // Input handling (strictly via ctx.onKey so IJKL+O maps transparently)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);
      if (phase === 'title' && (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space')) {
        startOrRematch();
      } else if (phase === 'over' && (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR')) {
        startOrRematch();
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.delete(e.code);
    }, 'keyup');

    const onPointerDown = () => {
      if (phase === 'title' || phase === 'over') {
        startOrRematch();
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = screen.resize();
      W = sz.w;
      H = sz.h;
      computeView();
    });

    function getCarControls(car) {
      if (car.id === 1) {
        return {
          up: keys.has('KeyW'),
          down: keys.has('KeyS'),
          left: keys.has('KeyA'),
          right: keys.has('KeyD'),
          nitro: keys.has('KeyF'),
        };
      }
      return {
        up: keys.has('ArrowUp'),
        down: keys.has('ArrowDown'),
        left: keys.has('ArrowLeft'),
        right: keys.has('ArrowRight'),
        nitro: keys.has('Enter'),
      };
    }

    function updateCar(car, dt) {
      const ctrl = phase === 'racing' && !car.finished ? getCarControls(car) : { up: false, down: false, left: false, right: false, nitro: false };
      const cos = Math.cos(car.angle);
      const sin = Math.sin(car.angle);

      // Decompose velocity into car local frame
      let vFwd = car.vx * cos + car.vy * sin;
      let vLat = -car.vx * sin + car.vy * cos;

      car.boostTimer = Math.max(0, car.boostTimer - dt);
      car.oilImmune = Math.max(0, car.oilImmune - dt);
      car.screechCd = Math.max(0, car.screechCd - dt);
      car.nitroSfxCd = Math.max(0, car.nitroSfxCd - dt);

      const steerInput = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
      car.steerVis = lerp(car.steerVis, steerInput * 0.45, Math.min(1, dt * 14));

      // Oil spinout state
      if (car.spinTimer > 0) {
        car.spinTimer = Math.max(0, car.spinTimer - dt);
        car.angle += dt * 7.8 * (car.id === 1 ? 1 : -1);
        car.vx *= Math.exp(-1.5 * dt);
        car.vy *= Math.exp(-1.5 * dt);
        car.usingNitro = false;
        car.drifting = true;
        if (Math.random() < 0.6) {
          spawnParticle(car.x, car.y, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 4, '#111827', 0.35, 3);
        }
      } else {
        // Nitro consumption
        const wantsNitro = ctrl.nitro && car.nitro > 2 && phase === 'racing' && !car.finished;
        car.usingNitro = wantsNitro;
        if (wantsNitro) {
          car.nitro = Math.max(0, car.nitro - dt * 42);
          if (car.nitroSfxCd <= 0) {
            ctx.audio.playNoise(0.11, 0.14, 600, 2600);
            ctx.audio.playTone(190, 0.11, 'sawtooth', 0.1, 310);
            car.nitroSfxCd = 0.14;
          }
        } else {
          // Gentle passive regen
          car.nitro = Math.min(100, car.nitro + dt * 4.5);
        }

        const isBoosted = car.boostTimer > 0 || car.usingNitro;
        const accel = isBoosted ? 640 : 410;
        const maxSpd = car.boostTimer > 0 ? 495 : (car.usingNitro ? 455 : 345);
        const revMax = 135;

        car.braking = ctrl.down && vFwd > 25;
        if (ctrl.up) {
          vFwd += accel * dt;
        } else if (ctrl.down) {
          if (vFwd > 15) vFwd -= 500 * dt;
          else vFwd -= 220 * dt;
        }
        if (car.boostTimer > 0) {
          vFwd = Math.max(vFwd, 420);
        }

        // Steering scaled by forward/reverse motion
        const speedMag = Math.abs(vFwd);
        const steerScale = clamp(speedMag / 85, 0, 1);
        const dirSign = vFwd >= -10 ? 1 : -1;
        const turnRate = (car.braking ? 3.85 : 3.25) * (car.offTrack ? 0.84 : 1);
        car.angle += steerInput * turnRate * steerScale * dirSign * dt;

        // Lateral grip: relaxes during hard high-speed turns to create satisfying power-slide drift
        const hardTurn = Math.abs(steerInput) > 0 && vFwd > 135;
        const latGrip = car.offTrack ? 3.2 : (hardTurn ? (car.braking ? 2.1 : 3.15) : 7.8);
        vLat *= Math.exp(-latGrip * dt);

        // Longitudinal drag
        const longDrag = car.offTrack ? 2.65 : (ctrl.up || isBoosted ? 0.48 : 1.35);
        vFwd *= Math.exp(-longDrag * dt);
        vFwd = clamp(vFwd, -revMax, maxSpd);

        // Reconstruct world velocity using new heading
        const ncos = Math.cos(car.angle);
        const nsin = Math.sin(car.angle);
        car.vx = vFwd * ncos - vLat * nsin;
        car.vy = vFwd * nsin + vLat * ncos;

        // Drift detection & Nitro charging!
        const latSpeed = Math.abs(vLat);
        car.drifting = latSpeed > 44 && vFwd > 110 && !car.offTrack && phase === 'racing';
        if (car.drifting) {
          car.driftHeat = Math.min(1, car.driftHeat + dt * 2.5);
          car.nitro = Math.min(100, car.nitro + dt * 26);
          if (car.screechCd <= 0 && latSpeed > 65) {
            ctx.audio.playNoise(0.07, 0.08, 1900, 4400);
            car.screechCd = 0.11;
          }
        } else {
          car.driftHeat = Math.max(0, car.driftHeat - dt * 3.2);
        }
      }

      const prevX = car.x;
      const prevY = car.y;
      car.x += car.vx * dt;
      car.y += car.vy * dt;

      // Track projection & boundary handling
      const near = nearestTrackPoint(car.x, car.y);
      const absOff = Math.abs(near.signedOffset);
      car.offTrack = absOff > TRACK_HALF_W - 2;

      // Gravel dust spray when off-track
      if (car.offTrack && Math.hypot(car.vx, car.vy) > 65 && Math.random() < 0.65) {
        spawnParticle(
          car.x - Math.cos(car.angle) * 12 + (Math.random() - 0.5) * 8,
          car.y - Math.sin(car.angle) * 12 + (Math.random() - 0.5) * 8,
          -car.vx * 0.18 + (Math.random() - 0.5) * 35,
          -car.vy * 0.18 + (Math.random() - 0.5) * 35,
          3.2,
          '#9ca3af',
          0.38,
          4
        );
      }

      // Outer tire wall barrier bounce
      if (absOff > WALL_HALF_W - CAR_RADIUS) {
        const sign = near.signedOffset >= 0 ? 1 : -1;
        const limit = WALL_HALF_W - CAR_RADIUS;
        car.x = near.x + near.nx * sign * limit;
        car.y = near.y + near.ny * sign * limit;
        const vNorm = car.vx * near.nx * sign + car.vy * near.ny * sign;
        if (vNorm > 0) {
          car.vx -= 1.45 * vNorm * near.nx * sign;
          car.vy -= 1.45 * vNorm * near.ny * sign;
          car.vx *= 0.82;
          car.vy *= 0.82;
          if (vNorm > 80) {
            shake = Math.min(8, shake + vNorm * 0.02);
            ctx.audio.playNoise(0.06, 0.18, 200, 1400);
            for (let k = 0; k < 6; k++) {
              spawnParticle(car.x, car.y, (Math.random() - 0.5) * 160, (Math.random() - 0.5) * 160, 2.4, '#facc15', 0.28);
            }
          }
        }
      }

      // Skidmarks & drift smoke from rear tires
      if ((car.drifting || car.braking) && Math.hypot(car.x - prevX, car.y - prevY) > 1.2) {
        const rx = -Math.cos(car.angle) * 10;
        const ry = -Math.sin(car.angle) * 10;
        const sx = -Math.sin(car.angle) * 6;
        const sy = Math.cos(car.angle) * 6;
        const a = car.drifting ? 0.34 : 0.2;
        addSkid(prevX + rx + sx, prevY + ry + sy, car.x + rx + sx, car.y + ry + sy, a);
        addSkid(prevX + rx - sx, prevY + ry - sy, car.x + rx - sx, car.y + ry - sy, a);
        if (Math.random() < 0.55) {
          spawnParticle(
            car.x + rx + (Math.random() - 0.5) * 8,
            car.y + ry + (Math.random() - 0.5) * 8,
            -car.vx * 0.1 + (Math.random() - 0.5) * 28,
            -car.vy * 0.1 + (Math.random() - 0.5) * 28,
            3.5,
            car.driftHeat > 0.65 ? '#fef08a' : '#e5e7eb',
            0.36,
            6
          );
        }
      }

      // Nitro exhaust flames
      if ((car.usingNitro || car.boostTimer > 0) && phase === 'racing') {
        const bx = car.x - Math.cos(car.angle) * 16;
        const by = car.y - Math.sin(car.angle) * 16;
        spawnParticle(
          bx + (Math.random() - 0.5) * 5,
          by + (Math.random() - 0.5) * 5,
          -Math.cos(car.angle) * 110 + (Math.random() - 0.5) * 30,
          -Math.sin(car.angle) * 110 + (Math.random() - 0.5) * 30,
          4.2,
          car.boostTimer > 0 ? '#facc15' : '#38bdf8',
          0.18,
          -2
        );
      }

      // Boost pad collision
      if (phase === 'racing' && !car.finished) {
        for (const pad of boostPads) {
          if (dist(car.x, car.y, pad.x, pad.y) < 25 && car.boostTimer < 0.45) {
            car.boostTimer = 0.85;
            car.nitro = Math.min(100, car.nitro + 12);
            ctx.audio.playTone(520, 0.08, 'triangle', 0.22, 920);
            spawnPopup(car.x, car.y - 16, 'BOOST!', '#facc15');
            for (let k = 0; k < 8; k++) {
              spawnParticle(pad.x, pad.y, (Math.random() - 0.5) * 160, (Math.random() - 0.5) * 160, 2.8, '#facc15', 0.3);
            }
          }
        }
        // Oil slick collision
        if (car.oilImmune <= 0) {
          for (const oil of oilSlicks) {
            if (dist(car.x, car.y, oil.x, oil.y) < 21) {
              car.spinTimer = 0.72;
              car.oilImmune = 2.1;
              shake = Math.min(9, shake + 5);
              ctx.audio.playTone(300, 0.25, 'sawtooth', 0.2, 95);
              ctx.audio.playNoise(0.15, 0.16, 400, 1800);
              spawnPopup(car.x, car.y - 18, '打滑!', '#f87171');
              for (let k = 0; k < 10; k++) {
                spawnParticle(oil.x, oil.y, (Math.random() - 0.5) * 140, (Math.random() - 0.5) * 140, 3.2, '#1f2937', 0.42);
              }
              break;
            }
          }
        }
      }

      // Continuous anti-cheat lap progress along spline
      let deltaSeg = near.segFloat - car.lastSegFloat;
      if (deltaSeg > SEG_COUNT * 0.5) deltaSeg -= SEG_COUNT;
      if (deltaSeg < -SEG_COUNT * 0.5) deltaSeg += SEG_COUNT;
      car.totalProgress += deltaSeg;
      car.lastSegFloat = near.segFloat;

      // Wrong-way detection
      const fwdDot = car.vx * near.tx + car.vy * near.ty;
      car.wrongWay = phase === 'racing' && !car.finished && fwdDot < -55;

      // Lap completion check
      if (phase === 'racing' && !car.finished && car.totalProgress >= (car.completedLaps + 1) * SEG_COUNT) {
        car.completedLaps += 1;
        const lapDur = raceTime - car.lapStartTime;
        car.lapStartTime = raceTime;
        if (lapDur < car.bestLap) car.bestLap = lapDur;
        car.nitro = Math.min(100, car.nitro + 25);

        if (car.completedLaps >= TOTAL_LAPS) {
          car.finished = true;
          car.finishTime = raceTime;
          if (!winner) {
            winner = car;
            winCounts[car.id - 1] += 1;
            phase = 'over';
            shake = 8;
            ctx.audio.sfx('win', 'retro');
            ctx.reportScore(Math.max(100, Math.round(10000 - raceTime * 100)));
            ctx.reportState('won');
            for (let k = 0; k < 42; k++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 80 + Math.random() * 200;
              spawnParticle(
                car.x,
                car.y,
                Math.cos(ang) * spd,
                Math.sin(ang) * spd,
                4,
                k % 3 === 0 ? '#ef4444' : (k % 3 === 1 ? '#facc15' : '#ffffff'),
                1.1
              );
            }
          }
        } else {
          const isFinal = car.completedLaps === TOTAL_LAPS - 1;
          ctx.audio.sfx(isFinal ? 'bell' : 'score', 'retro');
          spawnPopup(
            car.x,
            car.y - 22,
            isFinal ? '最后一圈!' : `第 ${car.completedLaps + 1} 圈`,
            isFinal ? '#facc15' : '#ffffff'
          );
        }
        updateHudText();
      }
    }

    function resolveCarCollision() {
      const a = cars[0];
      const b = cars[1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = CAR_RADIUS * 2;
      if (d > 0.001 && d < minD) {
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (minD - d) * 0.52;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const relNorm = rvx * nx + rvy * ny;
        if (relNorm < 0) {
          const imp = -relNorm * 0.82;
          a.vx -= imp * nx;
          a.vy -= imp * ny;
          b.vx += imp * nx;
          b.vy += imp * ny;
          if (Math.abs(relNorm) > 50) {
            shake = Math.min(8, shake + Math.abs(relNorm) * 0.025);
            ctx.audio.sfx('hit', 'retro');
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            for (let k = 0; k < 10; k++) {
              spawnParticle(mx, my, (Math.random() - 0.5) * 190, (Math.random() - 0.5) * 190, 2.6, '#facc15', 0.3);
            }
          }
        }
      }
    }

    function update(dt) {
      time += dt;
      shake = Math.max(0, shake - dt * 22);

      if (phase === 'countdown') {
        countdown -= dt;
        const sec = Math.ceil(countdown);
        if (sec < lastBeep && sec >= 1 && sec <= 3) {
          lastBeep = sec;
          ctx.audio.playTone(440, 0.14, 'square', 0.22);
        }
        if (countdown <= 0) {
          phase = 'racing';
          ctx.audio.playTone(880, 0.32, 'square', 0.28);
          spawnPopup(430, 480, 'GO!!', '#4ade80');
          updateHudText();
        }
      } else if (phase === 'racing') {
        raceTime += dt;
        updateCar(cars[0], dt);
        updateCar(cars[1], dt);
        resolveCarCollision();
        if (Math.floor(raceTime * 4) !== Math.floor((raceTime - dt) * 4)) {
          updateHudText();
        }
      } else if (phase === 'over') {
        // Cars coast smoothly after finish
        for (const c of cars) {
          c.vx *= Math.exp(-2.4 * dt);
          c.vy *= Math.exp(-2.4 * dt);
          c.x += c.vx * dt;
          c.y += c.vy * dt;
        }
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-2.8 * dt);
        p.vy *= Math.exp(-2.8 * dt);
        p.r = Math.max(0.5, p.r + p.grow * dt);
      }

      // Popups
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.life -= dt;
        p.y -= 28 * dt;
        if (p.life <= 0) popups.splice(i, 1);
      }
    }

    // Rendering helpers
    function drawTrackPath(width, strokeStyle) {
      g.beginPath();
      g.moveTo(T[0].x, T[0].y);
      for (let i = 1; i < SEG_COUNT; i++) g.lineTo(T[i].x, T[i].y);
      g.closePath();
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.lineWidth = width;
      g.strokeStyle = strokeStyle;
      g.stroke();
    }

    function drawProps() {
      for (const p of props) {
        if (p.type === 'stand') {
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.angle);
          g.fillStyle = '#1f2937';
          g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          g.fillStyle = '#ef4444';
          g.fillRect(-p.w / 2, -p.h / 2, p.w, 5);
          // Tiny retro spectators
          for (let x = -p.w / 2 + 8; x < p.w / 2 - 6; x += 10) {
            g.fillStyle = ((x * 7) % 3 === 0) ? '#facc15' : (((x * 3) % 2 === 0) ? '#f8fafc' : '#ef4444');
            g.fillRect(x, -2, 5, 5);
            g.fillStyle = '#cbd5e1';
            g.fillRect(x + 2, 5, 5, 4);
          }
          g.restore();
        } else if (p.type === 'pit') {
          g.save();
          g.translate(p.x, p.y);
          g.fillStyle = '#1f2937';
          g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          g.strokeStyle = '#ef4444';
          g.lineWidth = 2;
          g.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
          g.fillStyle = '#f8fafc';
          g.font = 'bold 11px monospace';
          g.textAlign = 'center';
          g.fillText('PIT GARAGE', 0, 4);
          g.restore();
        } else if (p.type === 'banner') {
          g.save();
          g.translate(p.x, p.y);
          g.fillStyle = 'rgba(239,68,68,0.16)';
          g.fillRect(-58, -14, 116, 28);
          g.strokeStyle = 'rgba(248,250,252,0.22)';
          g.lineWidth = 1.5;
          g.strokeRect(-58, -14, 116, 28);
          g.fillStyle = 'rgba(250,204,21,0.55)';
          g.font = '900 13px monospace';
          g.textAlign = 'center';
          g.fillText(p.text, 0, 5);
          g.restore();
        } else if (p.type === 'tires') {
          for (let k = -1; k <= 1; k++) {
            g.fillStyle = '#111827';
            g.beginPath();
            g.arc(p.x + k * 14, p.y + (k === 0 ? -5 : 4), 7.5, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = k === 0 ? '#ef4444' : '#f8fafc';
            g.lineWidth = 2;
            g.stroke();
          }
        } else if (p.type === 'tree') {
          g.fillStyle = 'rgba(0,0,0,0.22)';
          g.beginPath();
          g.arc(p.x + 4, p.y + 4, p.r, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#2d4739';
          g.beginPath();
          g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#3b5d4a';
          g.beginPath();
          g.arc(p.x - 3, p.y - 3, p.r * 0.65, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    function drawCircuit() {
      // Gravel shoulder & outer tire barrier edge
      drawTrackPath(WALL_HALF_W * 2 + 12, '#1f2937');
      drawTrackPath(WALL_HALF_W * 2 + 6, '#4b5563');
      drawTrackPath(WALL_HALF_W * 2, '#6b7280');

      // Outer red/white dashed barrier rails
      g.save();
      g.lineWidth = 5;
      g.setLineDash([16, 16]);
      g.strokeStyle = '#ef4444';
      g.beginPath();
      for (let i = 0; i <= SEG_COUNT; i++) {
        const p = T[i % SEG_COUNT];
        const x = p.x + p.nx * WALL_HALF_W;
        const y = p.y + p.ny * WALL_HALF_W;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.beginPath();
      for (let i = 0; i <= SEG_COUNT; i++) {
        const p = T[i % SEG_COUNT];
        const x = p.x - p.nx * WALL_HALF_W;
        const y = p.y - p.ny * WALL_HALF_W;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.lineDashOffset = 16;
      g.strokeStyle = '#f8fafc';
      g.beginPath();
      for (let i = 0; i <= SEG_COUNT; i++) {
        const p = T[i % SEG_COUNT];
        const x = p.x + p.nx * WALL_HALF_W;
        const y = p.y + p.ny * WALL_HALF_W;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.beginPath();
      for (let i = 0; i <= SEG_COUNT; i++) {
        const p = T[i % SEG_COUNT];
        const x = p.x - p.nx * WALL_HALF_W;
        const y = p.y - p.ny * WALL_HALF_W;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.restore();

      // Main asphalt surface
      drawTrackPath(TRACK_HALF_W * 2 + 6, '#f8fafc');
      drawTrackPath(TRACK_HALF_W * 2, '#374151');
      // Darker racing groove inside asphalt
      drawTrackPath(TRACK_HALF_W * 1.4, '#2d3748');

      // Red-white apex kerbs on curves
      for (let i = 0; i < SEG_COUNT; i++) {
        const p = T[i];
        const next = T[(i + 1) % SEG_COUNT];
        if (Math.abs(p.curv) > 0.045) {
          const isRed = i % 2 === 0;
          const color = isRed ? '#ef4444' : '#f8fafc';
          for (const side of [-1, 1]) {
            g.strokeStyle = color;
            g.lineWidth = 6;
            g.beginPath();
            g.moveTo(p.x + p.nx * side * TRACK_HALF_W, p.y + p.ny * side * TRACK_HALF_W);
            g.lineTo(next.x + next.nx * side * TRACK_HALF_W, next.y + next.ny * side * TRACK_HALF_W);
            g.stroke();
          }
        }
      }

      // Dashed yellow rally centerline
      g.save();
      g.setLineDash([12, 16]);
      drawTrackPath(2.2, 'rgba(250, 204, 21, 0.42)');
      g.restore();

      // Persistent skidmarks
      g.lineWidth = 2.6;
      for (let i = 0; i < skids.length; i++) {
        const s = skids[i];
        g.strokeStyle = `rgba(15, 23, 42, ${s.alpha})`;
        g.beginPath();
        g.moveTo(s.x1, s.y1);
        g.lineTo(s.x2, s.y2);
        g.stroke();
      }

      // Boost pads (animated yellow/red industrial chevrons)
      for (const pad of boostPads) {
        g.save();
        g.translate(pad.x, pad.y);
        g.rotate(pad.angle);
        g.fillStyle = 'rgba(17, 24, 39, 0.72)';
        g.fillRect(-20, -13, 40, 26);
        g.strokeStyle = '#facc15';
        g.lineWidth = 1.5;
        g.strokeRect(-20, -13, 40, 26);
        const pulse = (time * 4) % 1;
        for (let k = -1; k <= 1; k++) {
          const cx = k * 10 + pulse * 4 - 2;
          g.strokeStyle = k === 1 ? '#ef4444' : '#facc15';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(cx - 4, -8);
          g.lineTo(cx + 4, 0);
          g.lineTo(cx - 4, 8);
          g.stroke();
        }
        g.restore();
      }

      // Oil slick traps
      for (const oil of oilSlicks) {
        g.save();
        g.translate(oil.x, oil.y);
        g.rotate(oil.angle);
        g.fillStyle = 'rgba(15, 23, 42, 0.88)';
        g.beginPath();
        g.ellipse(0, 0, oil.rx, oil.ry, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(15, 23, 42, 0.75)';
        g.beginPath();
        g.ellipse(12, 6, 8, 5, 0.4, 0, Math.PI * 2);
        g.fill();
        // Iridescent oil sheen
        g.strokeStyle = 'rgba(168, 85, 247, 0.48)';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(-4, -2, oil.rx * 0.55, oil.ry * 0.45, 0.2, 0.2, 2.5);
        g.stroke();
        g.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        g.beginPath();
        g.ellipse(4, 3, oil.rx * 0.4, oil.ry * 0.3, -0.3, 3.2, 5.4);
        g.stroke();
        g.restore();
      }

      // Start / Finish checkered strip & overhead gantry
      const sf = T[0];
      g.save();
      g.translate(sf.x, sf.y);
      g.rotate(Math.atan2(sf.ty, sf.tx));
      const cols = 2;
      const rows = 12;
      const cellH = (TRACK_HALF_W * 2) / rows;
      const cellW = 7;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          g.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
          g.fillRect(-cellW + c * cellW, -TRACK_HALF_W + r * cellH, cellW, cellH);
        }
      }
      // Gantry pillars & red/white crossbar
      g.fillStyle = '#111827';
      g.fillRect(-5, -TRACK_HALF_W - 14, 10, 14);
      g.fillRect(-5, TRACK_HALF_W, 10, 14);
      g.fillStyle = 'rgba(239,68,68,0.88)';
      g.fillRect(-3, -TRACK_HALF_W - 10, 6, TRACK_HALF_W * 2 + 20);
      // Countdown lights on gantry
      const lightsOn = phase === 'countdown' ? clamp(4 - Math.ceil(countdown), 0, 3) : 0;
      for (let i = 0; i < 3; i++) {
        const ly = -22 + i * 22;
        g.fillStyle = '#111827';
        g.beginPath();
        g.arc(0, ly, 5.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = phase === 'racing' && raceTime < 1.2
          ? '#4ade80'
          : (i < lightsOn ? '#ef4444' : '#374151');
        g.beginPath();
        g.arc(0, ly, 3.6, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    function drawCar(car) {
      const keyPfx = car.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', car.x, 7.5, 200) : car.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', car.y, 7.5, 200) : car.y;
      g.save();
      g.translate(vx, vy);
      g.rotate(car.angle);

      // Ground shadow
      g.fillStyle = 'rgba(0,0,0,0.34)';
      g.beginPath();
      g.roundRect(-15, -8, 32, 20, 4);
      g.fill();

      // Turning front wheels & rear wheels
      g.fillStyle = '#111827';
      g.fillRect(-13, -11, 7, 3.5);
      g.fillRect(-13, 7.5, 7, 3.5);
      for (const wy of [-9.2, 9.2]) {
        g.save();
        g.translate(8, wy);
        g.rotate(car.steerVis);
        g.fillRect(-3.5, -1.8, 7, 3.6);
        g.restore();
      }

      // Nitro glow aura
      if (car.usingNitro || car.boostTimer > 0) {
        g.fillStyle = car.boostTimer > 0 ? 'rgba(250,204,21,0.35)' : 'rgba(56,189,248,0.35)';
        g.beginPath();
        g.ellipse(-18, 0, 12, 6, 0, 0, Math.PI * 2);
        g.fill();
      }

      // Group-B Retro Rally body
      g.fillStyle = car.color;
      g.beginPath();
      g.roundRect(-16, -9, 32, 18, 4);
      g.fill();
      g.strokeStyle = '#111827';
      g.lineWidth = 1.6;
      g.stroke();

      // Center racing stripe
      g.fillStyle = car.accent;
      g.fillRect(-15, -2.2, 30, 4.4);

      // Windshield & rear glass
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.roundRect(1, -6.6, 7.5, 13.2, 2);
      g.fill();
      g.fillStyle = 'rgba(248,250,252,0.38)';
      g.fillRect(5.2, -5.2, 1.8, 10.4);
      g.fillStyle = '#1e293b';
      g.fillRect(-10.5, -5.8, 4.5, 11.6);

      // Roof rally number plate
      g.fillStyle = '#f8fafc';
      g.fillRect(-5.5, -4.6, 6.2, 9.2);
      g.fillStyle = '#111827';
      g.font = '900 7px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(car.num, -2.4, 0.4);

      // Rear rally spoiler
      g.fillStyle = '#111827';
      g.fillRect(-16.5, -8.8, 3.2, 17.6);

      // Headlights & brake lights
      g.fillStyle = '#fef9c3';
      g.fillRect(14.6, -7.2, 2, 3.4);
      g.fillRect(14.6, 3.8, 2, 3.4);
      if (car.braking) {
        g.fillStyle = '#ff2a2a';
        g.fillRect(-16.6, -7.4, 2, 4);
        g.fillRect(-16.6, 3.4, 2, 4);
      }

      g.restore();

      // Compact floating label & wrong-way indicator
      g.save();
      g.font = 'bold 10px monospace';
      g.textAlign = 'center';
      if (car.wrongWay) {
        g.fillStyle = '#ef4444';
        g.fillText('⚠️ 逆行', vx, vy - 20);
      } else {
        g.fillStyle = car.color;
        g.fillText(`P${car.id}`, vx, vy - 17);
      }
      g.restore();
    }

    function drawHUD() {
      const h = view.hudH;
      // Industrial dark slate top strip
      g.fillStyle = '#111827';
      g.fillRect(0, 0, W, h);
      // Red-white-yellow rally hazard accent bar
      g.fillStyle = '#ef4444';
      g.fillRect(0, h - 3, W, 3);

      const p1First = cars[0].totalProgress >= cars[1].totalProgress;

      function drawPlayerCard(car, isLeft, isFirst) {
        const cardW = clamp(W * 0.34, 150, 290);
        const x = isLeft ? 10 : W - cardW - 10;
        const y = 7;
        const ch = h - 16;

        g.fillStyle = '#1f2937';
        g.beginPath();
        g.roundRect(x, y, cardW, ch, 6);
        g.fill();
        g.strokeStyle = car.color;
        g.lineWidth = 2;
        g.stroke();

        // Position badge
        g.fillStyle = isFirst ? '#facc15' : '#4b5563';
        g.beginPath();
        g.roundRect(x + 6, y + 6, 30, ch - 12, 4);
        g.fill();
        g.fillStyle = isFirst ? '#111827' : '#f8fafc';
        g.font = '900 12px monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(isFirst ? '1ST' : '2ND', x + 21, y + ch * 0.5);

        // Name & Lap
        const lapShow = Math.min(TOTAL_LAPS, car.completedLaps + 1);
        g.fillStyle = '#f8fafc';
        g.font = 'bold 12px system-ui, sans-serif';
        g.textAlign = 'left';
        g.fillText(`${car.name}  第${lapShow}/${TOTAL_LAPS}圈`, x + 44, y + ch * 0.34);

        // Nitro bar
        const barX = x + 44;
        const barY = y + ch * 0.58;
        const barW = cardW - 54;
        const barH = 8;
        g.fillStyle = '#111827';
        g.fillRect(barX, barY, barW, barH);
        const fillW = barW * (car.nitro / 100);
        g.fillStyle = car.usingNitro ? '#38bdf8' : (car.nitro > 30 ? '#facc15' : '#6b7280');
        g.fillRect(barX, barY, fillW, barH);
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = 1;
        g.strokeRect(barX, barY, barW, barH);
      }

      drawPlayerCard(cars[0], true, p1First);
      drawPlayerCard(cars[1], false, !p1First);

      // Center stopwatch & series score
      g.fillStyle = '#facc15';
      g.font = '900 18px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${raceTime.toFixed(2)}s`, W * 0.5, h * 0.37);
      g.fillStyle = '#9ca3af';
      g.font = 'bold 10px monospace';
      g.fillText(`RALLY CUP  ${winCounts[0]} : ${winCounts[1]}`, W * 0.5, h * 0.72);
    }

    function drawOverlay() {
      if (phase === 'countdown') {
        const num = Math.ceil(countdown);
        const label = num >= 1 ? String(num) : 'GO!';
        const pulse = 1 + (countdown % 1) * 0.25;
        g.save();
        g.translate(W * 0.5, H * 0.52);
        g.scale(pulse, pulse);
        g.fillStyle = 'rgba(17, 24, 39, 0.78)';
        g.beginPath();
        g.arc(0, 0, 56, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = num >= 1 ? '#ef4444' : '#4ade80';
        g.lineWidth = 5;
        g.stroke();
        g.fillStyle = num >= 1 ? '#facc15' : '#4ade80';
        g.font = '900 50px monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(label, 0, 2);
        g.restore();
        return;
      }

      if (phase !== 'title' && phase !== 'over') return;

      g.fillStyle = 'rgba(17, 24, 39, 0.76)';
      g.fillRect(0, view.hudH, W, H - view.hudH);

      const bw = clamp(W * 0.72, 300, 480);
      const bh = phase === 'title' ? 236 : 244;
      const bx = (W - bw) * 0.5;
      const by = view.hudH + (H - view.hudH - bh) * 0.5;

      g.fillStyle = '#1f2937';
      g.beginPath();
      g.roundRect(bx, by, bw, bh, 12);
      g.fill();
      g.strokeStyle = '#ef4444';
      g.lineWidth = 3;
      g.stroke();

      // Checkered header stripe
      const sq = 14;
      for (let x = bx + 12; x < bx + bw - 12; x += sq) {
        const idx = Math.floor((x - bx) / sq);
        g.fillStyle = idx % 2 === 0 ? '#f8fafc' : '#111827';
        g.fillRect(x, by + 10, Math.min(sq, bx + bw - 12 - x), 8);
      }

      g.textAlign = 'center';
      g.textBaseline = 'middle';

      if (phase === 'title') {
        g.fillStyle = '#facc15';
        g.font = '900 26px system-ui, sans-serif';
        g.fillText('🏁 双人拉力弯道漂移', W * 0.5, by + 54);
        g.fillStyle = '#e5e7eb';
        g.font = '13px system-ui, sans-serif';
        g.fillText('过弯漂移积攒氮气 · 踩加速带飙速 · 躲避油渍陷阱', W * 0.5, by + 88);

        g.fillStyle = '#ef4444';
        g.font = 'bold 14px system-ui, sans-serif';
        g.fillText('P1 红焰 (01)：WASD 驾驶 + F 氮气', W * 0.5, by + 124);
        g.fillStyle = '#facc15';
        g.fillText('P2 雷霆 (02)：IJKL 驾驶 + O/回车 氮气', W * 0.5, by + 150);

        g.fillStyle = '#ef4444';
        g.beginPath();
        g.roundRect(W * 0.5 - 108, by + 178, 216, 38, 8);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = 'bold 15px system-ui, sans-serif';
        g.fillText('点击 / 按 F 或 O 发车！', W * 0.5, by + 198);
      } else if (winner) {
        g.fillStyle = winner.color;
        g.font = '900 28px system-ui, sans-serif';
        g.fillText(`🏆 ${winner.name} 冲线夺冠!`, W * 0.5, by + 56);

        g.fillStyle = '#f8fafc';
        g.font = 'bold 15px monospace';
        g.fillText(`总耗时 ${winner.finishTime.toFixed(2)}s  ｜  最佳单圈 ${winner.bestLap < 999 ? winner.bestLap.toFixed(2) + 's' : '--'}`, W * 0.5, by + 98);

        const p1Pct = Math.min(100, Math.round((Math.max(0, cars[0].totalProgress) / (SEG_COUNT * TOTAL_LAPS)) * 100));
        const p2Pct = Math.min(100, Math.round((Math.max(0, cars[1].totalProgress) / (SEG_COUNT * TOTAL_LAPS)) * 100));
        g.fillStyle = '#cbd5e1';
        g.font = '13px system-ui, sans-serif';
        g.fillText(`P1 进度 ${p1Pct}%   ·   P2 进度 ${p2Pct}%   ·   大比分 ${winCounts[0]} : ${winCounts[1]}`, W * 0.5, by + 134);

        g.fillStyle = '#facc15';
        g.beginPath();
        g.roundRect(W * 0.5 - 110, by + 174, 220, 40, 8);
        g.fill();
        g.fillStyle = '#111827';
        g.font = '900 15px system-ui, sans-serif';
        g.fillText('再来一局 (点击 / F / O)', W * 0.5, by + 194);
      }
    }

    function render() {
      // Industrial retro rally infield background (full canvas)
      g.fillStyle = '#2b333b';
      g.fillRect(0, 0, W, H);
      // Subtle industrial grid lines
      g.strokeStyle = 'rgba(255,255,255,0.035)';
      g.lineWidth = 1;
      const step = 36;
      g.beginPath();
      for (let x = 0; x <= W; x += step) { g.moveTo(x, 0); g.lineTo(x, H); }
      for (let y = 0; y <= H; y += step) { g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();

      // World space
      g.save();
      const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      g.translate(view.ox + sx, view.oy + sy);
      g.scale(view.scale, view.scale);

      drawProps();
      drawCircuit();

      // Particles behind/around cars
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      drawCar(cars[0]);
      drawCar(cars[1]);

      // Floating popups
      for (const pop of popups) {
        g.save();
        g.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        g.font = '900 15px system-ui, sans-serif';
        g.textAlign = 'center';
        g.strokeStyle = '#111827';
        g.lineWidth = 3;
        g.strokeText(pop.text, pop.x, pop.y);
        g.fillStyle = pop.color;
        g.fillText(pop.text, pop.x, pop.y);
        g.restore();
      }

      g.restore();

      drawHUD();
      drawOverlay();
    }

    computeView();
    resetRace(false);

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetRace(true);
      },
    };
  },
};
