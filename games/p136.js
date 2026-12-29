// p136 - 微型高尔夫造场 (Build-and-Putt Golf)
// Visual Style: Bright Isometric Block Golf Course (sunny blue sky, extruded 3D checkered turf blocks, sand traps, neon bumpers & spinning windmills)

export default {
  id: 'p136',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      skyTop: '#38bdf8',
      skyBot: '#bae6fd',
      turfA: '#4ade80',
      turfB: '#22c55e',
      turfSide: '#15803d',
      railTop: '#f8fafc',
      railSide: '#cbd5e1',
      sand: '#fde68a',
      sandBorder: '#d97706',
      bumper: '#f97316',
      bumperHi: '#ffedd5',
      boost: '#0284c7',
      boostArrow: '#7dd3fc',
      windmill: '#ec4899',
      p1: '#ef4444',
      p2: '#2563eb',
      ink: '#0f172a',
      white: '#ffffff',
      gold: '#facc15',
    };

    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const COLS = 7;
    const ROWS = 9;
    const TILE = 48;
    const COURSE_W = COLS * TILE;
    const COURSE_H = ROWS * TILE;
    const TEE_CELL = { c: 3, r: 8 };
    const CUP_CELL = { c: 3, r: 0 };
    const BALL_R = 10;
    const BUILD_TIME = 12;
    const PUTT_TIME = 25;
    const MAX_BUDGET = 6;

    const TOOLS = ['bumper', 'sand', 'boost', 'windmill'];
    const TOOL_LABELS = {
      bumper: '弹力柱',
      sand: '沙坑',
      boost: '侧推带',
      windmill: '风车闸',
    };

    const layout = {
      leftX: 0, rightX: 0, courseY: 0,
      scale: 1, footerH: 28,
    };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topH = 74;
      const availH = Math.max(220, H - topH - layout.footerH - 22);
      const availW = Math.max(300, W - 48);
      const gap = 42;
      layout.scale = Math.min((availW - gap) / (COURSE_W * 2), availH / COURSE_H);
      const cwPx = COURSE_W * layout.scale;
      const chPx = COURSE_H * layout.scale;
      const totalW = cwPx * 2 + gap;
      layout.leftX = (W - totalW) * 0.5;
      layout.rightX = layout.leftX + cwPx + gap;
      layout.courseY = topH + (availH - chPx) * 0.5;
    }

    function courseOriginX(courseIdx) {
      return courseIdx === 0 ? layout.leftX : layout.rightX;
    }

    function toSX(courseIdx, lx) { return courseOriginX(courseIdx) + lx * layout.scale; }
    function toSY(ly) { return layout.courseY + ly * layout.scale; }

    // ---- Audio ----
    function playPlaceTile(kind) {
      const f = kind === 'bumper' ? 520 : kind === 'sand' ? 320 : kind === 'boost' ? 680 : 440;
      ctx.audio.playTone(f, 0.06, 'triangle', 0.2, f * 1.15);
    }

    function playPuttStrike(power01) {
      ctx.audio.playTone(220 + power01 * 180, 0.07, 'triangle', 0.26, 110);
      ctx.audio.playNoise(0.03, 0.16, 1100, 4200);
    }

    function playBumperHit() {
      ctx.audio.playTone(620, 0.09, 'sine', 0.24, 920);
    }

    function playBoostZip() {
      ctx.audio.playTone(440, 0.1, 'sawtooth', 0.16, 880);
    }

    function playHoleSink() {
      ctx.audio.playTone(587.33, 0.08, 'triangle', 0.28);
      ctx.setTimeout(() => ctx.audio.playTone(880, 0.14, 'sine', 0.28), 75);
      ctx.setTimeout(() => ctx.audio.playTone(1174.66, 0.24, 'triangle', 0.3), 155);
    }

    // ---- State ----
    const held = new Set();
    let state = null;
    let particles = [];

    function spawnSparks(courseIdx, lx, ly, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 45 + Math.random() * 145;
        particles.push({
          courseIdx, x: lx, y: ly,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2 + Math.random() * 2.5,
          color,
          life: 0.3 + Math.random() * 0.28,
          maxLife: 0.58,
        });
      }
    }

    function makeCourse(ownerId) {
      return {
        ownerId, // 1 = left (P1 putts here), 2 = right (P2 putts here)
        tiles: Array.from({ length: ROWS }, () => new Array(COLS).fill(null)),
        ball: {
          x: (TEE_CELL.c + 0.5) * TILE,
          y: (TEE_CELL.r + 0.5) * TILE,
          vx: 0, vy: 0,
          aim: -Math.PI * 0.5,
          charging: false,
          chargeT: 0,
          power: 0.55,
          strokes: 0,
          sunk: false,
          sunkTime: 0,
        },
        builderCursor: { c: 3, r: 4 },
        toolIdx: 0,
        placedCount: 0,
      };
    }

    function updateHud() {
      if (!state) return;
      const pTxt = state.subPhase === 'build'
        ? `造场布障 ${Math.ceil(state.phaseTimer)}s`
        : state.subPhase === 'putt'
          ? `推杆竞速 ${Math.ceil(state.phaseTimer)}s`
          : '回合结算';
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · 高尔夫造场 第${state.hole}洞 · ${pTxt} (先得${getTargetScore()}分)`);
    }

    function initHole() {
      state.courses = [makeCourse(1), makeCourse(2)];
      state.subPhase = 'build'; // 'build' | 'putt' | 'roundover'
      state.phaseTimer = BUILD_TIME;
      state.puttElapsed = 0;
      state.banner = `第 ${state.hole} 洞 · 造场阶段! 给对手球场布设障碍!`;
      state.bannerTimer = 1.6;
      state.phase = 'play';
      updateHud();
    }

    function resetMatch() {
      held.clear();
      particles = [];
      state = {
        time: 0,
        phase: 'play', // 'play' | 'matchover'
        hole: 1,
        scores: { 1: 0, 2: 0 },
        winner: 0,
        courses: [],
        subPhase: 'build',
        phaseTimer: BUILD_TIME,
        puttElapsed: 0,
        banner: '',
        bannerTimer: 0,
        shake: 0,
      };
      initHole();
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('bell', 'default');
    }

    // Builder edits the RIVAL's course! P1 (id=1) edits courses[1] (right); P2 (id=2) edits courses[0] (left).
    function getBuildCourseFor(playerId) {
      return state.courses[playerId === 1 ? 1 : 0];
    }

    function isProtectedTile(r, col) {
      if (r === TEE_CELL.r && col === TEE_CELL.c) return true;
      if (r === CUP_CELL.r && col === CUP_CELL.c) return true;
      return false;
    }

    function placeOrCycleObstacle(playerId, r, col) {
      if (!state || state.phase !== 'play' || state.subPhase !== 'build') return;
      if (isProtectedTile(r, col)) {
        ctx.audio.playTone(185, 0.06, 'sawtooth', 0.14, 145);
        return;
      }
      const course = getBuildCourseFor(playerId);
      const existing = course.tiles[r][col];
      const courseIdx = playerId === 1 ? 1 : 0;

      if (!existing) {
        if (course.placedCount >= MAX_BUDGET) {
          ctx.audio.playTone(185, 0.06, 'sawtooth', 0.14, 145);
          return;
        }
        const kind = TOOLS[course.toolIdx];
        course.tiles[r][col] = {
          kind,
          dir: col < 3 ? 1 : -1, // boost pushes laterally away from center line
          flash: 1,
        };
        course.placedCount += 1;
        playPlaceTile(kind);
        spawnSparks(courseIdx, (col + 0.5) * TILE, (r + 0.5) * TILE, PAL.gold, 8);
      } else {
        const curIdx = TOOLS.indexOf(existing.kind);
        if (curIdx < TOOLS.length - 1) {
          existing.kind = TOOLS[curIdx + 1];
          existing.flash = 1;
          playPlaceTile(existing.kind);
        } else {
          course.tiles[r][col] = null;
          course.placedCount = Math.max(0, course.placedCount - 1);
          ctx.audio.playTone(300, 0.05, 'triangle', 0.15, 210);
        }
      }
    }

    function startPuttPhase() {
      state.subPhase = 'putt';
      state.phaseTimer = PUTT_TIME;
      state.puttElapsed = 0;
      state.banner = '开始推杆竞速! A/D瞄准 · 长按F/O蓄力松手击球!';
      state.bannerTimer = 1.6;
      ctx.audio.sfx('bell', 'default');
      updateHud();
    }

    function launchPutt(courseIdx, power01) {
      const b = state.courses[courseIdx].ball;
      if (b.sunk || Math.hypot(b.vx, b.vy) > 16) return;
      const p = clamp(power01, 0.22, 1);
      const spd = 220 + p * 460;
      b.vx = Math.cos(b.aim) * spd;
      b.vy = Math.sin(b.aim) * spd;
      b.strokes += 1;
      b.charging = false;
      b.chargeT = 0;
      playPuttStrike(p);
      spawnSparks(courseIdx, b.x, b.y, PAL.white, 10);
    }

    function finishHole(winnerId, reason) {
      state.scores[winnerId] += 1;
      state.shake = 6;
      playHoleSink();
      ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
      updateHud();

      if (state.scores[winnerId] >= getTargetScore()) {
        state.phase = 'matchover';
        state.winner = winnerId;
        ctx.reportState('won');
      } else {
        state.subPhase = 'roundover';
        state.phaseTimer = 2.0;
        state.banner = reason;
        state.bannerTimer = 1.9;
      }
    }

    function stepBallPhysics(courseIdx, dt) {
      const course = state.courses[courseIdx];
      const b = course.ball;
      if (b.sunk) return;

      const cupX = (CUP_CELL.c + 0.5) * TILE;
      const cupY = (CUP_CELL.r + 0.5) * TILE;
      const substeps = 4;
      const sdt = dt / substeps;

      for (let s = 0; s < substeps; s++) {
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;

        // Outer course rail bounce
        if (b.x < BALL_R + 4) { b.x = BALL_R + 4; b.vx = Math.abs(b.vx) * 0.84; ctx.audio.playTone(340, 0.03, 'triangle', 0.1); }
        if (b.x > COURSE_W - BALL_R - 4) { b.x = COURSE_W - BALL_R - 4; b.vx = -Math.abs(b.vx) * 0.84; ctx.audio.playTone(340, 0.03, 'triangle', 0.1); }
        if (b.y < BALL_R + 4) { b.y = BALL_R + 4; b.vy = Math.abs(b.vy) * 0.84; ctx.audio.playTone(340, 0.03, 'triangle', 0.1); }
        if (b.y > COURSE_H - BALL_R - 4) { b.y = COURSE_H - BALL_R - 4; b.vy = -Math.abs(b.vy) * 0.84; ctx.audio.playTone(340, 0.03, 'triangle', 0.1); }

        // Tile obstacle interactions
        let inSand = false;
        for (let r = 0; r < ROWS; r++) {
          for (let col = 0; col < COLS; col++) {
            const tile = course.tiles[r][col];
            if (!tile) continue;
            const cx = (col + 0.5) * TILE;
            const cy = (r + 0.5) * TILE;
            const dx = b.x - cx;
            const dy = b.y - cy;

            if (tile.kind === 'bumper') {
              const d = Math.hypot(dx, dy);
              const minD = BALL_R + 15;
              if (d < minD && d > 1e-4) {
                const nx = dx / d, ny = dy / d;
                b.x = cx + nx * (minD + 0.5);
                b.y = cy + ny * (minD + 0.5);
                const vn = b.vx * nx + b.vy * ny;
                if (vn < 0) {
                  b.vx -= 2 * vn * nx;
                  b.vy -= 2 * vn * ny;
                }
                const spd = Math.max(240, Math.hypot(b.vx, b.vy) * 1.12);
                const cur = Math.hypot(b.vx, b.vy) || 1;
                b.vx = (b.vx / cur) * Math.min(680, spd);
                b.vy = (b.vy / cur) * Math.min(680, spd);
                tile.flash = 1;
                playBumperHit();
                spawnSparks(courseIdx, cx + nx * 15, cy + ny * 15, PAL.bumper, 8);
              }
            } else if (tile.kind === 'sand') {
              if (Math.abs(dx) < TILE * 0.48 && Math.abs(dy) < TILE * 0.48) {
                inSand = true;
              }
            } else if (tile.kind === 'boost') {
              if (Math.abs(dx) < TILE * 0.46 && Math.abs(dy) < TILE * 0.46) {
                b.vx += tile.dir * 680 * sdt;
                b.vy += 260 * sdt;
                if (tile.flash <= 0.1) {
                  tile.flash = 0.8;
                  playBoostZip();
                }
              }
            } else if (tile.kind === 'windmill') {
              // Oscillating windmill gate blade sweeps horizontally across tile center
              const bladePhase = Math.sin(state.time * 3.1 + r * 0.7 + col);
              if (Math.abs(bladePhase) < 0.55 && Math.abs(dx) < TILE * 0.48 && Math.abs(dy) < BALL_R + 7) {
                const ny = dy >= 0 ? 1 : -1;
                b.y = cy + ny * (BALL_R + 7.5);
                b.vy = ny * Math.max(180, Math.abs(b.vy) * 0.92);
                tile.flash = 1;
                playBumperHit();
              }
            }
          }
        }

        // Rolling turf / sand friction
        const friction = inSand ? 0.015 : 0.34;
        const damp = Math.pow(friction, sdt);
        b.vx *= damp;
        b.vy *= damp;

        // Cup capture!
        const dCup = Math.hypot(b.x - cupX, b.y - cupY);
        const spd = Math.hypot(b.vx, b.vy);
        if (dCup < 16 && spd < 340) {
          b.sunk = true;
          b.x = cupX; b.y = cupY;
          b.vx = 0; b.vy = 0;
          b.sunkTime = state.puttElapsed;
          spawnSparks(courseIdx, cupX, cupY, PAL.gold, 22);
          finishHole(course.ownerId, `P${course.ownerId} 率先推球入洞! (${b.strokes} 杆)`);
          return;
        }
      }

      if (Math.hypot(b.vx, b.vy) < 14) {
        b.vx = 0; b.vy = 0;
      }
    }

    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 20);
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

      for (const crs of state.courses) {
        for (let r = 0; r < ROWS; r++) {
          for (let col = 0; col < COLS; col++) {
            const t = crs.tiles[r][col];
            if (t && t.flash > 0) t.flash = Math.max(0, t.flash - dt * 3);
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.92; p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      if (state.phase !== 'play') return;

      const prevSec = Math.ceil(state.phaseTimer);
      state.phaseTimer = Math.max(0, state.phaseTimer - dt);
      if (Math.ceil(state.phaseTimer) !== prevSec) updateHud();

      if (state.subPhase === 'build') {
        if (state.phaseTimer <= 0) startPuttPhase();
        return;
      }

      if (state.subPhase === 'roundover') {
        if (state.phaseTimer <= 0) {
          state.hole += 1;
          initHole();
        }
        return;
      }

      // Putting phase!
      state.puttElapsed += dt;
      for (let idx = 0; idx < 2; idx++) {
        const b = state.courses[idx].ball;
        if (b.sunk) continue;
        const stopped = Math.hypot(b.vx, b.vy) < 16;

        if (stopped) {
          let turnDir = 0;
          if (idx === 0) {
            if (held.has('KeyA')) turnDir -= 1;
            if (held.has('KeyD')) turnDir += 1;
            if (held.has('KeyW')) b.aim = lerp(b.aim, -Math.PI * 0.5, dt * 4);
            if (held.has('KeyS')) b.aim = lerp(b.aim, Math.PI * 0.5, dt * 4);
          } else {
            if (held.has('ArrowLeft') || held.has('KeyJ')) turnDir -= 1;
            if (held.has('ArrowRight') || held.has('KeyL')) turnDir += 1;
            if (held.has('ArrowUp') || held.has('KeyI')) b.aim = lerp(b.aim, -Math.PI * 0.5, dt * 4);
            if (held.has('ArrowDown') || held.has('KeyK')) b.aim = lerp(b.aim, Math.PI * 0.5, dt * 4);
          }
          b.aim += turnDir * 2.55 * dt;

          if (b.charging) {
            b.chargeT += dt;
            // Ping-pong power gauge [0.22..1.0]
            const osc = 0.5 - 0.5 * Math.cos(b.chargeT * 3.8);
            b.power = 0.22 + osc * 0.78;
          }
        }
        stepBallPhysics(idx, dt);
        if (state.subPhase !== 'putt') return;
      }

      if (state.phaseTimer <= 0) {
        const cupX = (CUP_CELL.c + 0.5) * TILE;
        const cupY = (CUP_CELL.r + 0.5) * TILE;
        const d1 = Math.hypot(state.courses[0].ball.x - cupX, state.courses[0].ball.y - cupY);
        const d2 = Math.hypot(state.courses[1].ball.x - cupX, state.courses[1].ball.y - cupY);
        const w = d1 <= d2 ? 1 : 2;
        finishHole(w, `时间到! P${w} 距球洞更近获胜!`);
      }
    }

    // ---- Rendering (Bright Isometric Block Mini-Golf) ----
    function drawCourse(courseIdx) {
      const course = state.courses[courseIdx];
      const ox = courseOriginX(courseIdx);
      const oy = layout.courseY;
      const s = layout.scale;
      const cwPx = COURSE_W * s;
      const chPx = COURSE_H * s;
      const extrude = 14 * s;

      c.save();
      // 3D extruded turf foundation block
      c.fillStyle = PAL.turfSide;
      c.beginPath();
      c.roundRect(ox - 6 * s, oy + extrude, cwPx + 12 * s, chPx + 6 * s, 10 * s);
      c.fill();

      // White wooden course bumper frame
      c.fillStyle = PAL.railSide;
      c.beginPath();
      c.roundRect(ox - 6 * s, oy - 4 * s, cwPx + 12 * s, chPx + 10 * s, 10 * s);
      c.fill();

      // Checkered sunlit fairway tiles
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const tx = ox + col * TILE * s;
          const ty = oy + r * TILE * s;
          const tw = TILE * s;
          c.fillStyle = (r + col) % 2 === 0 ? PAL.turfA : PAL.turfB;
          c.fillRect(tx, ty, tw + 0.5, tw + 0.5);

          // Draw tile obstacles
          const tile = course.tiles[r][col];
          if (tile) {
            const cx = tx + tw * 0.5;
            const cy = ty + tw * 0.5;
            if (tile.kind === 'sand') {
              c.fillStyle = PAL.sand;
              c.strokeStyle = PAL.sandBorder;
              c.lineWidth = 2;
              c.beginPath();
              c.roundRect(tx + 4 * s, ty + 4 * s, tw - 8 * s, tw - 8 * s, 9 * s);
              c.fill();
              c.stroke();
            } else if (tile.kind === 'bumper') {
              const br = 15 * s * (1 + tile.flash * 0.18);
              c.fillStyle = '#c2410c';
              c.beginPath(); c.arc(cx, cy + 4 * s, br, 0, Math.PI * 2); c.fill();
              c.fillStyle = tile.flash > 0.2 ? PAL.bumperHi : PAL.bumper;
              c.strokeStyle = PAL.white;
              c.lineWidth = 2;
              c.beginPath(); c.arc(cx, cy, br, 0, Math.PI * 2); c.fill(); c.stroke();
            } else if (tile.kind === 'boost') {
              c.fillStyle = PAL.boost;
              c.beginPath(); c.roundRect(tx + 4 * s, ty + 4 * s, tw - 8 * s, tw - 8 * s, 6 * s); c.fill();
              c.fillStyle = PAL.boostArrow;
              c.font = `900 ${Math.round(20 * s)}px ${MONO}`;
              c.textAlign = 'center';
              c.textBaseline = 'middle';
              c.fillText(tile.dir > 0 ? '↘' : '↙', cx, cy + 1);
            } else if (tile.kind === 'windmill') {
              c.fillStyle = '#9d174d';
              c.fillRect(tx + 6 * s, ty + 6 * s, tw - 12 * s, 10 * s);
              const phase = Math.sin(state.time * 3.1 + r * 0.7 + col);
              const bw = (tw - 6 * s) * (0.28 + 0.72 * Math.max(0, 1 - Math.abs(phase)));
              c.fillStyle = PAL.windmill;
              c.strokeStyle = PAL.white;
              c.lineWidth = 1.6;
              c.beginPath();
              c.roundRect(cx - bw * 0.5, cy - 5 * s, bw, 10 * s, 4 * s);
              c.fill();
              c.stroke();
            }
          }
        }
      }

      // Tee pad (bottom center)
      const teeX = ox + (TEE_CELL.c + 0.5) * TILE * s;
      const teeY = oy + (TEE_CELL.r + 0.5) * TILE * s;
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.beginPath(); c.roundRect(teeX - 18 * s, teeY - 10 * s, 36 * s, 20 * s, 5 * s); c.fill();

      // Golf Cup & Waving Flag (top center)
      const cupX = ox + (CUP_CELL.c + 0.5) * TILE * s;
      const cupY = oy + (CUP_CELL.r + 0.5) * TILE * s;
      c.fillStyle = '#0f172a';
      c.beginPath(); c.arc(cupX, cupY, 13 * s, 0, Math.PI * 2); c.fill();
      c.strokeStyle = PAL.white;
      c.lineWidth = 2;
      c.stroke();

      // Flagpole
      c.strokeStyle = PAL.white;
      c.lineWidth = 2.5 * s;
      c.beginPath(); c.moveTo(cupX, cupY); c.lineTo(cupX, cupY - 36 * s); c.stroke();
      const wave = Math.sin(state.time * 6 + courseIdx) * 3 * s;
      c.fillStyle = courseIdx === 0 ? PAL.p1 : PAL.p2;
      c.beginPath();
      c.moveTo(cupX, cupY - 36 * s);
      c.lineTo(cupX + 24 * s, cupY - 28 * s + wave);
      c.lineTo(cupX, cupY - 20 * s);
      c.closePath();
      c.fill();

      // Course header badge
      const labelColor = courseIdx === 0 ? PAL.p1 : PAL.p2;
      const headerTxt = state.subPhase === 'build'
        ? `P${courseIdx === 0 ? 2 : 1} 在此布障 (${course.placedCount}/${MAX_BUDGET} · ${TOOL_LABELS[TOOLS[course.toolIdx]]})`
        : `P${course.ownerId} 球场 · ${course.ball.strokes} 杆`;
      c.fillStyle = PAL.ink;
      c.beginPath(); c.roundRect(ox, oy - 28, cwPx, 22, 6); c.fill();
      c.fillStyle = labelColor;
      c.beginPath(); c.arc(ox + 12, oy - 17, 5, 0, Math.PI * 2); c.fill();
      c.fillStyle = PAL.white;
      c.font = `800 11px ${FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(headerTxt, ox + 22, oy - 17);

      // Build Phase Cursor
      if (state.subPhase === 'build') {
        const cur = course.builderCursor;
        const cx = ox + cur.c * TILE * s;
        const cy = oy + cur.r * TILE * s;
        const builderColor = courseIdx === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = builderColor;
        c.lineWidth = 3.2;
        c.strokeRect(cx + 2, cy + 2, TILE * s - 4, TILE * s - 4);
      }

      // Golf Ball + Aiming Arrow & Power Gauge
      const b = course.ball;
      if (!b.sunk) {
        const bx = ctx.smoothNet ? ctx.smoothNet(`gb${courseIdx}x`, b.x, 16, 200) : b.x;
        const by = ctx.smoothNet ? ctx.smoothNet(`gb${courseIdx}y`, b.y, 16, 200) : b.y;
        const bsx = toSX(courseIdx, bx);
        const bsy = toSY(by);

        if (state.subPhase === 'putt' && Math.hypot(b.vx, b.vy) < 16) {
          const arrowLen = (32 + (b.charging ? b.power * 64 : 26)) * s;
          const ex = bsx + Math.cos(b.aim) * arrowLen;
          const ey = bsy + Math.sin(b.aim) * arrowLen;
          c.strokeStyle = b.charging ? PAL.gold : PAL.white;
          c.lineWidth = 3.2 * s;
          c.lineCap = 'round';
          c.beginPath(); c.moveTo(bsx, bsy); c.lineTo(ex, ey); c.stroke();

          // Power meter beside ball when charging
          if (b.charging) {
            c.fillStyle = 'rgba(15, 23, 42, 0.85)';
            c.fillRect(bsx - 24 * s, bsy + 15 * s, 48 * s, 8 * s);
            c.fillStyle = b.power > 0.78 ? PAL.p1 : PAL.gold;
            c.fillRect(bsx - 22 * s, bsy + 17 * s, 44 * s * b.power, 4 * s);
          }
        }

        // Ball shadow & dimpled sphere
        c.fillStyle = 'rgba(15, 23, 42, 0.28)';
        c.beginPath(); c.ellipse(bsx + 2 * s, bsy + 4 * s, BALL_R * s, BALL_R * 0.7 * s, 0, 0, Math.PI * 2); c.fill();

        c.fillStyle = PAL.white;
        c.strokeStyle = courseIdx === 0 ? PAL.p1 : PAL.p2;
        c.lineWidth = 2.2;
        c.beginPath(); c.arc(bsx, bsy, BALL_R * s, 0, Math.PI * 2); c.fill(); c.stroke();
      }

      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // Sunny sky backdrop
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, PAL.skyTop);
      sky.addColorStop(1, PAL.skyBot);
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);

      // Soft puffy clouds
      c.fillStyle = 'rgba(255,255,255,0.45)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 340 + state.time * 14) % (W + 180)) - 90;
        const cy = 62 + (i % 2) * 34;
        c.beginPath();
        c.arc(cx, cy, 28, 0, Math.PI * 2);
        c.arc(cx + 26, cy - 8, 32, 0, Math.PI * 2);
        c.arc(cx + 56, cy, 24, 0, Math.PI * 2);
        c.fill();
      }

      // Top HUD (leaving top-right clean)
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.ink;
      c.font = `900 19px ${FONT}`;
      c.fillText('微型高尔夫造场', 18, 22);
      c.fillStyle = 'rgba(15, 23, 42, 0.72)';
      c.font = `700 11px ${MONO}`;
      c.fillText(`BUILD-AND-PUTT · HOLE ${state.hole} · 目标 ${getTargetScore()} 分`, 18, 42);

      // Center score & countdown clock
      const midX = W * 0.5;
      c.fillStyle = 'rgba(15, 23, 42, 0.88)';
      c.beginPath(); c.roundRect(midX - 165, 8, 330, 42, 10); c.fill();
      c.font = `900 17px ${MONO}`;
      c.fillStyle = '#fca5a5'; c.textAlign = 'left'; c.fillText(`P1 ${state.scores[1]}`, midX - 150, 29);
      c.fillStyle = '#93c5fd'; c.textAlign = 'right'; c.fillText(`${state.scores[2]} P2`, midX + 150, 29);
      c.fillStyle = state.subPhase === 'build' ? PAL.gold : '#4ade80';
      c.font = `900 14px ${FONT}`;
      c.textAlign = 'center';
      c.fillText(state.subPhase === 'build' ? `布障 ${Math.ceil(state.phaseTimer)}s` : `推杆 ${Math.ceil(state.phaseTimer)}s`, midX, 29);

      // Draw both mirrored courses
      drawCourse(0);
      drawCourse(1);

      // Sparks
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(toSX(p.courseIdx, p.x), toSY(p.y), p.r * layout.scale, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Banner
      if (state.bannerTimer > 0 && state.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(state.bannerTimer * 1.4, 0, 1);
        c.fillStyle = 'rgba(15, 23, 42, 0.9)';
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.beginPath(); c.roundRect(W * 0.5 - 220, H * 0.5 - 26, 440, 52, 10); c.fill(); c.stroke();
        c.fillStyle = PAL.white;
        c.font = `900 17px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.banner, W * 0.5, H * 0.5);
        c.restore();
      }

      // Footer
      c.fillStyle = 'rgba(15, 23, 42, 0.92)';
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.fillStyle = PAL.white;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('阶段1(布障): WASD/IJKL移动 + F/O在对手球场放障碍(连按切换4种障碍) ｜ 阶段2(推杆): A/D或J/L瞄准 + 按住F/O蓄力松手击球!', W * 0.5, H - layout.footerH * 0.5);

      // Match-over
      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(15, 23, 42, 0.76)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(420, W - 36);
        const ch = 250;
        const cx = (W - cw) * 0.5, cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.p1 : PAL.p2;

        c.fillStyle = PAL.white;
        c.strokeStyle = winCol;
        c.lineWidth = 4;
        c.beginPath(); c.roundRect(cx, cy, cw, ch, 14); c.fill(); c.stroke();

        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = PAL.turfSide;
        c.font = `900 13px ${MONO}`;
        c.fillText('MINI-GOLF ARCHITECT CHAMPION', W * 0.5, cy + 34);

        c.fillStyle = winCol;
        c.font = `900 26px ${FONT}`;
        c.fillText(`P${state.winner} 夺得造场高尔夫冠军!`, W * 0.5, cy + 76);

        c.fillStyle = PAL.ink;
        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 124);

        const bw = 210, bh = 44;
        const bx = W * 0.5 - bw * 0.5, by = cy + ch - 60;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.fillStyle = winCol;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill();
        c.fillStyle = PAL.white;
        c.font = `900 15px ${FONT}`;
        c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
        c.restore();
      }

      c.restore();
    }

    // ---- Inputs ----
    const PREVENT = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      held.add(e.code);
      if (e.repeat || !state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') resetMatch();
        return;
      }

      if (state.subPhase === 'build') {
        const cP1 = getBuildCourseFor(1);
        const cP2 = getBuildCourseFor(2);
        if (e.code === 'KeyW') cP1.builderCursor.r = (cP1.builderCursor.r + ROWS - 1) % ROWS;
        else if (e.code === 'KeyS') cP1.builderCursor.r = (cP1.builderCursor.r + 1) % ROWS;
        else if (e.code === 'KeyA') cP1.builderCursor.c = (cP1.builderCursor.c + COLS - 1) % COLS;
        else if (e.code === 'KeyD') cP1.builderCursor.c = (cP1.builderCursor.c + 1) % COLS;
        else if (e.code === 'KeyQ' || e.code === 'KeyE') cP1.toolIdx = (cP1.toolIdx + 1) % TOOLS.length;
        else if (e.code === 'KeyF' || e.code === 'Space') placeOrCycleObstacle(1, cP1.builderCursor.r, cP1.builderCursor.c);

        else if (e.code === 'ArrowUp' || e.code === 'KeyI') cP2.builderCursor.r = (cP2.builderCursor.r + ROWS - 1) % ROWS;
        else if (e.code === 'ArrowDown' || e.code === 'KeyK') cP2.builderCursor.r = (cP2.builderCursor.r + 1) % ROWS;
        else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') cP2.builderCursor.c = (cP2.builderCursor.c + COLS - 1) % COLS;
        else if (e.code === 'ArrowRight' || e.code === 'KeyL') cP2.builderCursor.c = (cP2.builderCursor.c + 1) % COLS;
        else if (e.code === 'KeyU' || e.code === 'KeyP') cP2.toolIdx = (cP2.toolIdx + 1) % TOOLS.length;
        else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') placeOrCycleObstacle(2, cP2.builderCursor.r, cP2.builderCursor.c);
      } else if (state.subPhase === 'putt') {
        if (e.code === 'KeyF' || e.code === 'Space') {
          const b = state.courses[0].ball;
          if (!b.sunk && Math.hypot(b.vx, b.vy) < 16) { b.charging = true; b.chargeT = 0; b.power = 0.25; }
        } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') {
          const b = state.courses[1].ball;
          if (!b.sunk && Math.hypot(b.vx, b.vy) < 16) { b.charging = true; b.chargeT = 0; b.power = 0.25; }
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
      if (!state || state.phase !== 'play' || state.subPhase !== 'putt') return;
      if ((e.code === 'KeyF' || e.code === 'Space') && state.courses[0].ball.charging) {
        const b = state.courses[0].ball;
        launchPutt(0, b.chargeT < 0.1 ? 0.56 : b.power);
      } else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') && state.courses[1].ball.charging) {
        const b = state.courses[1].ball;
        launchPutt(1, b.chargeT < 0.1 ? 0.56 : b.power);
      }
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (W / Math.max(1, rect.width));
      const py = (e.clientY - rect.top) * (H / Math.max(1, rect.height));

      if (state.phase === 'matchover') {
        const r = rematchRect;
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
        return;
      }

      if (state.phase !== 'play') return;
      const cwPx = COURSE_W * layout.scale;
      const chPx = COURSE_H * layout.scale;
      const inLeft = px >= layout.leftX && px < layout.leftX + cwPx && py >= layout.courseY && py < layout.courseY + chPx;
      const inRight = px >= layout.rightX && px < layout.rightX + cwPx && py >= layout.courseY && py < layout.courseY + chPx;
      if (!inLeft && !inRight) return;

      const courseIdx = inLeft ? 0 : 1;
      const ownerForClick = state.subPhase === 'build'
        ? (courseIdx === 1 ? 1 : 2) // P1 builds on right(1), P2 builds on left(0)
        : (courseIdx === 0 ? 1 : 2); // P1 putts on left(0), P2 putts on right(1)

      // Strict online side isolation
      if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && ownerForClick !== 1) || (e.__arcadeSide === 'P2' && ownerForClick !== 2))) {
        return;
      }

      const lx = (px - courseOriginX(courseIdx)) / layout.scale;
      const ly = (py - layout.courseY) / layout.scale;

      if (state.subPhase === 'build') {
        const col = clamp(Math.floor(lx / TILE), 0, COLS - 1);
        const r = clamp(Math.floor(ly / TILE), 0, ROWS - 1);
        state.courses[courseIdx].builderCursor = { c: col, r };
        placeOrCycleObstacle(ownerForClick, r, col);
      } else if (state.subPhase === 'putt') {
        const b = state.courses[courseIdx].ball;
        if (!b.sunk && Math.hypot(b.vx, b.vy) < 16) {
          const dx = lx - b.x;
          const dy = ly - b.y;
          const d = Math.hypot(dx, dy);
          if (d > 8) {
            b.aim = Math.atan2(dy, dx);
            launchPutt(courseIdx, clamp(d / 180, 0.25, 1));
          }
        }
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    computeLayout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => { held.clear(); };
    cleanup.destroy = cleanup;
    cleanup.restart = () => { held.clear(); resetMatch(); };
    return cleanup;
  },
};
