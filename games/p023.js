// p023 - 双人北欧冰壶对决 (2P Nordic Curling)
// Visual Style: 北欧冰雪竞技场 (自然与水彩 / Nordic Watercolor Ice Arena)
// Palette: ['#e0f2fe', '#dc2626', '#1d4ed8']

export default {
  id: 'p023',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      skyTop: '#e0f2fe',
      skyMid: '#edf7ff',
      skyBot: '#dbeafe',
      iceBase: '#f4faff',
      iceTint: '#e0f2fe',
      iceDeep: '#bae6fd',
      red: '#dc2626',
      redDark: '#991b1b',
      redLight: '#fca5a5',
      blue: '#1d4ed8',
      blueDark: '#1e3a8a',
      blueLight: '#93c5fd',
      slate: '#0f172a',
      slateMid: '#334155',
      slateSoft: '#64748b',
      wood: '#b08968',
      woodDark: '#7f5539',
      woodLight: '#ddb892',
      gold: '#d97706',
      granite: '#475569',
      graniteHi: '#94a3b8',
      white: '#ffffff',
    };

    // Logical curling sheet dimensions
    const RINK_W = 356;
    const RINK_H = 610;
    const HOUSE_X = RINK_W / 2;
    const HOUSE_Y = 148;
    const HOUSE_R = 112;
    const RINGS = [
      { r: 112, fill: 'rgba(29, 78, 216, 0.78)', stroke: '#1e40af' },
      { r: 76, fill: 'rgba(248, 250, 252, 0.94)', stroke: '#93c5fd' },
      { r: 42, fill: 'rgba(220, 38, 38, 0.84)', stroke: '#b91c1c' },
      { r: 14, fill: '#f8fafc', stroke: '#cbd5e1' },
    ];
    const BACK_LINE_Y = 34;
    const HOG_LINE_Y = 404;
    const LAUNCH_X = RINK_W / 2;
    const LAUNCH_Y = 550;
    const STONE_R = 16.5;

    const TOTAL_ENDS = 3;
    const STONES_PER_PLAYER = 4;
    const BASE_FRICTION = 278;
    const STOP_SPEED = 7.5;

    const heldKeys = new Set();
    let snowFlakes = [];
    let particles = [];
    let sweepTrails = [];
    let callouts = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    // Cached procedural watercolor paper texture
    let paperPattern = null;
    function getPaperPattern() {
      if (paperPattern) return paperPattern;
      const p = document.createElement('canvas');
      p.width = 96;
      p.height = 96;
      const g = p.getContext('2d');
      g.fillStyle = 'rgba(255,255,255,0)';
      g.fillRect(0, 0, 96, 96);
      for (let i = 0; i < 650; i++) {
        const x = Math.random() * 96;
        const y = Math.random() * 96;
        g.fillStyle = i % 2 === 0 ? 'rgba(14, 116, 144, 0.035)' : 'rgba(255, 255, 255, 0.08)';
        g.fillRect(x, y, 2, 1);
      }
      paperPattern = c.createPattern(p, 'repeat');
      return paperPattern;
    }

    // Rink transform cache
    const layout = { sx: 0, sy: 0, scale: 1, rw: RINK_W, rh: RINK_H };
    function computeLayout() {
      const topPad = 68;
      const botPad = 24;
      const availH = Math.max(220, H - topPad - botPad);
      const sideSpace = W >= 820 ? 310 : W >= 620 ? 220 : 30;
      const availW = Math.max(220, W - sideSpace);
      layout.scale = Math.min(availH / RINK_H, availW / RINK_W);
      layout.rw = RINK_W * layout.scale;
      layout.rh = RINK_H * layout.scale;
      layout.sx = (W - layout.rw) / 2;
      layout.sy = topPad + (availH - layout.rh) / 2;
    }

    function toScreen(rx, ry) {
      return {
        x: layout.sx + rx * layout.scale,
        y: layout.sy + ry * layout.scale,
      };
    }

    function initSnow() {
      snowFlakes = [];
      for (let i = 0; i < 42; i++) {
        snowFlakes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 1.2 + Math.random() * 2.6,
          vy: 14 + Math.random() * 26,
          vx: -8 + Math.random() * 16,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.45,
        });
      }
    }

    let state = null;

    function resetMatch() {
      particles = [];
      sweepTrails = [];
      callouts = [];
      state = {
        phase: 'aim', // 'aim' | 'charging' | 'sliding' | 'endScore' | 'matchover'
        end: 1,
        extraEnd: false,
        hammer: 2, // Player with last stone advantage in current end
        turn: 1,   // Active thrower (1 or 2)
        stonesThrown: 0,
        p1: { name: 'P1 红队', score: 0, left: STONES_PER_PLAYER, takeouts: 0, sweeps: 0, bestDist: Infinity },
        p2: { name: 'P2 蓝队', score: 0, left: STONES_PER_PLAYER, takeouts: 0, sweeps: 0, bestDist: Infinity },
        stones: [],
        activeStone: null,
        aimAngle: 0,       // radians from straight up (-0.42 to +0.42)
        spin: 0,           // -1 (left curl), 0 (straight), +1 (right curl)
        power: 0,
        powerDir: 1,
        sweepHeat: 0,
        sweepPulse: 0,
        sweepSide: 1,
        hitStop: 0,
        shake: 0,
        throwTakeouts: 0,
        throwHitAny: false,
        endSummary: null,
        endTimer: 0,
        measureSweep: 0,
        winner: 0,
        time: 0,
      };
      computeLayout();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'default');
      addCallout('第 1 局开始!', RINK_W / 2, HOUSE_Y + 46, PAL.slate, 1.3);
    }

    function startNewEnd(nextHammer) {
      sweepTrails = [];
      state.stones = [];
      state.activeStone = null;
      state.stonesThrown = 0;
      state.p1.left = STONES_PER_PLAYER;
      state.p2.left = STONES_PER_PLAYER;
      state.hammer = nextHammer;
      state.turn = nextHammer === 1 ? 2 : 1; // Non-hammer throws first
      state.phase = 'aim';
      state.aimAngle = 0;
      state.spin = 0;
      state.power = 0;
      state.powerDir = 1;
      state.sweepHeat = 0;
      state.endSummary = null;
      updateHud();
      const label = state.extraEnd ? '加时决胜局!' : `第 ${state.end} 局开始!`;
      addCallout(label, RINK_W / 2, HOUSE_Y + 44, PAL.slate, 1.35);
      ctx.audio.sfx('bell', 'default');
    }

    function updateHud() {
      if (!state) return;
      const endLabel = state.extraEnd ? '加时赛' : `第${state.end}/${TOTAL_ENDS}局`;
      const activeName = state.turn === 1 ? 'P1红队掷壶' : 'P2蓝队掷壶';
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · ${endLabel} · ${activeName}`);
    }

    function addCallout(text, rx, ry, color = PAL.slate, dur = 1.25) {
      callouts.push({ text, x: rx, y: ry, color, life: dur, maxLife: dur });
    }

    function spawnIceBurst(rx, ry, count, color = '#e0f2fe', speed = 130) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.9);
        particles.push({
          x: rx,
          y: ry,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.8 + Math.random() * 3.4,
          life: 0.28 + Math.random() * 0.36,
          maxLife: 0.64,
          color,
        });
      }
    }

    function playGraniteClack(intensity = 1) {
      const vol = clamp(0.22 + intensity * 0.3, 0.18, 0.55);
      ctx.audio.playTone(940 + Math.random() * 140, 0.055, 'triangle', vol, 480);
      ctx.audio.playTone(210, 0.085, 'sine', vol * 0.85, 95);
      ctx.audio.playNoise(0.045, vol * 0.5, 1600, 5600);
    }

    function playSweepSwoosh() {
      ctx.audio.playNoise(0.065, 0.16, 1900, 6200);
      ctx.audio.playTone(520 + Math.random() * 120, 0.04, 'sine', 0.06, 760);
    }

    function playStoneRelease() {
      ctx.audio.playNoise(0.11, 0.16, 400, 2200);
      ctx.audio.playTone(260, 0.12, 'triangle', 0.2, 390);
    }

    function launchStone() {
      const p = clamp(state.power, 0.14, 1);
      const speed = lerp(290, 710, p);
      const vx = Math.sin(state.aimAngle) * speed;
      const vy = -Math.cos(state.aimAngle) * speed;
      const stone = {
        id: `${state.end}-${state.stonesThrown}`,
        owner: state.turn,
        x: LAUNCH_X,
        y: LAUNCH_Y,
        vx,
        vy,
        spin: state.spin,
        rot: 0,
        rotVel: state.spin * 4.2 + (Math.random() - 0.5) * 0.4,
        out: false,
        fade: 1,
        justThrown: true,
        crossedHog: false,
      };
      state.stones.push(stone);
      state.activeStone = stone;
      if (state.turn === 1) state.p1.left -= 1;
      else state.p2.left -= 1;
      state.stonesThrown += 1;
      state.phase = 'sliding';
      state.sweepHeat = 0;
      state.sweepPulse = 0;
      state.throwTakeouts = 0;
      state.throwHitAny = false;
      playStoneRelease();
      spawnIceBurst(LAUNCH_X, LAUNCH_Y + 8, 10, '#bae6fd', 75);
    }

    function triggerSweep() {
      if (state.phase !== 'sliding' || !state.activeStone || state.activeStone.out) return;
      const st = state.activeStone;
      const spd = Math.hypot(st.vx, st.vy);
      if (spd < 18) return;
      state.sweepHeat = clamp(state.sweepHeat + 0.34, 0, 1);
      state.sweepPulse = 1;
      state.sweepSide *= -1;
      if (state.turn === 1) state.p1.sweeps += 1;
      else state.p2.sweeps += 1;
      playSweepSwoosh();
      // Spawn ice shavings right ahead of the stone
      const nx = st.vx / spd;
      const ny = st.vy / spd;
      const fx = st.x + nx * (STONE_R + 10);
      const fy = st.y + ny * (STONE_R + 10);
      spawnIceBurst(fx, fy, 6, '#ffffff', 95);
      sweepTrails.push({ x: fx, y: fy, r: 10 + state.sweepHeat * 6, alpha: 0.52 });
    }

    function computeHouseRanking() {
      const inHouse = [];
      for (const st of state.stones) {
        if (st.out) continue;
        const d = dist(st.x, st.y, HOUSE_X, HOUSE_Y);
        if (d <= HOUSE_R + STONE_R) {
          inHouse.push({ stone: st, dist: d });
        }
      }
      inHouse.sort((a, b) => a.dist - b.dist);
      if (inHouse.length === 0) {
        return { leader: 0, points: 0, scoringStones: [], ranked: [] };
      }
      const leader = inHouse[0].stone.owner;
      const scoringStones = [];
      for (const item of inHouse) {
        if (item.stone.owner === leader) scoringStones.push(item);
        else break;
      }
      return {
        leader,
        points: scoringStones.length,
        scoringStones,
        ranked: inHouse,
        cutoffRadius: inHouse.length > scoringStones.length
          ? inHouse[scoringStones.length].dist
          : scoringStones[scoringStones.length - 1].dist + STONE_R * 0.5,
      };
    }

    function finishThrow() {
      // Check hog line violation on the thrown stone (if it didn't hit anything & stopped short of hog line)
      const st = state.activeStone;
      if (st && !st.out && !state.throwHitAny && st.y > HOG_LINE_Y - STONE_R * 0.25) {
        st.out = true;
        addCallout('未过前掷线 · 判出局', st.x, Math.min(st.y, HOG_LINE_Y - 12), PAL.slateMid, 1.35);
        ctx.audio.sfx('error', 'default');
      } else if (st && !st.out) {
        const d = dist(st.x, st.y, HOUSE_X, HOUSE_Y);
        const player = st.owner === 1 ? state.p1 : state.p2;
        if (d < player.bestDist) player.bestDist = d;
        if (d <= 22 && state.throwTakeouts === 0) {
          addCallout('稳占圆心! BUTTON!', st.x, st.y - 26, st.owner === 1 ? PAL.red : PAL.blue, 1.45);
          ctx.audio.sfx('score', 'default');
        }
      }

      if (state.throwTakeouts >= 2) {
        addCallout('一记双飞! DOUBLE TAKEOUT!', RINK_W / 2, HOUSE_Y - 24, PAL.gold, 1.75);
        ctx.audio.sfx('win', 'default');
      } else if (state.throwTakeouts === 1) {
        addCallout('漂亮清壶! TAKEOUT!', RINK_W / 2, HOUSE_Y - 24, state.turn === 1 ? PAL.red : PAL.blue, 1.4);
        ctx.audio.sfx('score', 'wood');
      }

      state.activeStone = null;
      state.sweepHeat = 0;

      // Remove out stones cleanly from array once faded
      state.stones = state.stones.filter((s) => !s.out);

      // Check if all stones in this end have been thrown
      if (state.p1.left <= 0 && state.p2.left <= 0) {
        scoreCurrentEnd();
      } else {
        state.turn = state.turn === 1 ? 2 : 1;
        state.phase = 'aim';
        state.aimAngle = 0;
        state.spin = 0;
        state.power = 0;
        state.powerDir = 1;
        updateHud();
      }
    }

    function scoreCurrentEnd() {
      const rank = computeHouseRanking();
      let nextHammer = state.hammer;
      if (rank.leader === 1) {
        state.p1.score += rank.points;
        nextHammer = 2; // Team that scored gives hammer to opponent
        ctx.audio.sfx('win', 'default');
      } else if (rank.leader === 2) {
        state.p2.score += rank.points;
        nextHammer = 1;
        ctx.audio.sfx('win', 'default');
      } else {
        ctx.audio.sfx('bell', 'default');
      }

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      state.phase = 'endScore';
      state.endTimer = 3.0;
      state.measureSweep = 0;
      state.endSummary = {
        leader: rank.leader,
        points: rank.points,
        nextHammer,
        cutoffRadius: rank.cutoffRadius || 0,
        scoringStones: rank.scoringStones,
      };
      updateHud();
    }

    function advanceAfterEndScore() {
      const summary = state.endSummary;
      if (!summary) return;
      const doneRegular = state.end >= TOTAL_ENDS;
      if (doneRegular && state.p1.score !== state.p2.score) {
        state.phase = 'matchover';
        state.winner = state.p1.score > state.p2.score ? 1 : 2;
        ctx.reportScore(Math.max(state.p1.score, state.p2.score));
        ctx.reportState('won');
        ctx.audio.sfx('win', 'default');
        updateHud();
      } else if (doneRegular && state.p1.score === state.p2.score) {
        state.end += 1;
        state.extraEnd = true;
        startNewEnd(summary.nextHammer);
      } else {
        state.end += 1;
        startNewEnd(summary.nextHammer);
      }
    }

    function stepPhysics(dt) {
      const substeps = 4;
      const sdt = dt / substeps;
      let anyMoving = false;

      for (let step = 0; step < substeps; step++) {
        for (const st of state.stones) {
          if (st.out) {
            st.fade = Math.max(0, st.fade - sdt * 2.8);
            continue;
          }
          const spd = Math.hypot(st.vx, st.vy);
          if (spd > STOP_SPEED) {
            anyMoving = true;
            const isActive = st === state.activeStone;
            const sweepFactor = isActive ? state.sweepHeat : 0;
            const friction = BASE_FRICTION * (1 - 0.42 * sweepFactor);
            const newSpd = Math.max(0, spd - friction * sdt);
            const ratio = newSpd / spd;
            st.vx *= ratio;
            st.vy *= ratio;

            // Curl perpendicular to travel direction
            if (Math.abs(st.spin) > 0.01 && newSpd > 14) {
              const nx = st.vx / newSpd;
              const ny = st.vy / newSpd;
              const px = -ny;
              const py = nx;
              const curlMag = st.spin * 42 * (1 - 0.52 * sweepFactor) * clamp(newSpd / 230, 0.28, 1.15);
              st.vx += px * curlMag * sdt;
              st.vy += py * curlMag * sdt;
            }

            st.x += st.vx * sdt;
            st.y += st.vy * sdt;
            st.rot += st.rotVel * sdt * clamp(newSpd / 200, 0.25, 1.4);

            if (st.y < HOG_LINE_Y) st.crossedHog = true;

            // Sweep gloss trail
            if (isActive && sweepFactor > 0.2 && step === 0 && Math.random() < 0.45) {
              sweepTrails.push({
                x: st.x,
                y: st.y,
                r: STONE_R * 0.72,
                alpha: 0.22 * sweepFactor,
              });
            }

            // Out-of-bounds checks (side rails or back line)
            const outSide = st.x < STONE_R * 0.65 || st.x > RINK_W - STONE_R * 0.65;
            const outBack = st.y < BACK_LINE_Y - STONE_R * 0.4;
            if (outSide || outBack) {
              st.out = true;
              if (st.owner !== state.turn && st !== state.activeStone) {
                state.throwTakeouts += 1;
                if (state.turn === 1) state.p1.takeouts += 1;
                else state.p2.takeouts += 1;
              }
              spawnIceBurst(clamp(st.x, 12, RINK_W - 12), clamp(st.y, BACK_LINE_Y, RINK_H - 12), 14, '#bae6fd', 120);
              if (st === state.activeStone) {
                addCallout('用力过猛 · 出界!', clamp(st.x, 85, RINK_W - 85), clamp(st.y, 60, RINK_H - 60), PAL.slateMid, 1.1);
              }
            }
          } else {
            st.vx = 0;
            st.vy = 0;
            st.rotVel *= 0.85;
          }
        }

        // Elastic granite-on-granite collisions
        const n = state.stones.length;
        for (let i = 0; i < n; i++) {
          const a = state.stones[i];
          if (a.out) continue;
          for (let j = i + 1; j < n; j++) {
            const b = state.stones[j];
            if (b.out) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minDist = STONE_R * 2;
            if (d > 0.0001 && d < minDist) {
              const nx = dx / d;
              const ny = dy / d;
              const overlap = (minDist - d) * 0.505;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;
              if (velAlongNormal < 0) {
                const restitution = 0.91;
                const imp = -(1 + restitution) * velAlongNormal * 0.5;
                a.vx -= imp * nx;
                a.vy -= imp * ny;
                b.vx += imp * nx;
                b.vy += imp * ny;

                // Tangential spin kick
                const tx = -ny;
                const ty = nx;
                const vt = rvx * tx + rvy * ty;
                a.rotVel += vt * 0.014;
                b.rotVel -= vt * 0.014;

                const impactSpd = -velAlongNormal;
                if (impactSpd > 24) {
                  state.throwHitAny = true;
                  const cx = (a.x + b.x) * 0.5;
                  const cy = (a.y + b.y) * 0.5;
                  const intensity = clamp(impactSpd / 420, 0.2, 1.3);
                  playGraniteClack(intensity);
                  spawnIceBurst(cx, cy, Math.floor(8 + intensity * 14), '#ffffff', 110 + intensity * 140);
                  spawnIceBurst(cx, cy, Math.floor(4 + intensity * 6), '#bae6fd', 80 + intensity * 90);
                  state.shake = Math.max(state.shake, intensity * 6.5);
                  if (impactSpd > 180) {
                    state.hitStop = Math.max(state.hitStop, 0.042);
                  }
                }
              }
            }
          }
        }
      }

      return anyMoving;
    }

    function update(dt) {
      state.time += dt;

      // Snow ambient animation
      for (const s of snowFlakes) {
        s.y += s.vy * dt;
        s.x += (s.vx + Math.sin(state.time * 1.4 + s.phase) * 10) * dt;
        if (s.y > H + 8) { s.y = -8; s.x = Math.random() * W; }
        if (s.x < -8) s.x = W + 8;
        if (s.x > W + 8) s.x = -8;
      }

      // Particles & sweep trails decay
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = sweepTrails.length - 1; i >= 0; i--) {
        sweepTrails[i].alpha -= dt * 0.16;
        if (sweepTrails[i].alpha <= 0) sweepTrails.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].y -= 18 * dt;
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }

      state.shake = Math.max(0, state.shake - dt * 24);
      state.sweepPulse = Math.max(0, state.sweepPulse - dt * 4.5);

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      if (state.phase === 'aim' || state.phase === 'charging') {
        const leftHeld = state.turn === 1 ? heldKeys.has('KeyA') : heldKeys.has('ArrowLeft');
        const rightHeld = state.turn === 1 ? heldKeys.has('KeyD') : heldKeys.has('ArrowRight');
        const aimRate = state.phase === 'charging' ? 0.34 : 0.72;
        if (leftHeld) state.aimAngle = clamp(state.aimAngle - aimRate * dt, -0.44, 0.44);
        if (rightHeld) state.aimAngle = clamp(state.aimAngle + aimRate * dt, -0.44, 0.44);

        if (state.phase === 'charging') {
          state.power += state.powerDir * 0.92 * dt;
          if (state.power >= 1) {
            state.power = 1;
            state.powerDir = -1;
            ctx.audio.playTone(720, 0.04, 'sine', 0.12);
          } else if (state.power <= 0.1) {
            state.power = 0.1;
            state.powerDir = 1;
          }
        }
      } else if (state.phase === 'sliding') {
        state.sweepHeat = Math.max(0, state.sweepHeat - dt * 0.78);
        const moving = stepPhysics(dt);
        if (!moving) {
          finishThrow();
        }
      } else if (state.phase === 'endScore') {
        state.measureSweep = Math.min(1, state.measureSweep + dt * 1.35);
        state.endTimer -= dt;
        if (state.endTimer <= 0) {
          advanceAfterEndScore();
        }
      }
    }

    // ---- Drawing Helpers ----

    function drawRoundRect(x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    }

    function drawNordicBackdrop() {
      // Soft Nordic winter watercolor sky wash
      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#d6eefc');
      bg.addColorStop(0.45, PAL.skyTop);
      bg.addColorStop(1, '#cfe7fa');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Subtle translucent watercolor blooms
      const drawBloom = (x, y, rad, color) => {
        const g = c.createRadialGradient(x, y, rad * 0.1, x, y, rad);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(224, 242, 254, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, rad, 0, Math.PI * 2);
        c.fill();
      };
      drawBloom(W * 0.15, H * 0.25, Math.min(W, H) * 0.35, 'rgba(186, 230, 253, 0.55)');
      drawBloom(W * 0.85, H * 0.72, Math.min(W, H) * 0.38, 'rgba(147, 197, 253, 0.34)');
      drawBloom(W * 0.5, H * 0.12, Math.min(W, H) * 0.42, 'rgba(255, 255, 255, 0.45)');

      // Distant watercolor fjord mountains & pines along bottom
      c.save();
      c.fillStyle = 'rgba(148, 197, 233, 0.28)';
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W + 40; x += 48) {
        const y = H * 0.8 + Math.sin(x * 0.007) * 28 + Math.cos(x * 0.019) * 14;
        c.lineTo(x, y);
      }
      c.lineTo(W, H);
      c.closePath();
      c.fill();

      // Nordic watercolor paper grain overlay
      const pat = getPaperPattern();
      if (pat) {
        c.fillStyle = pat;
        c.fillRect(0, 0, W, H);
      }

      // Gentle falling snow outside sheet
      for (const s of snowFlakes) {
        c.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawCurlingSheet() {
      const { sx, sy, scale, rw, rh } = layout;
      c.save();

      // Warm Scandinavian birch wood outer bumper frame
      const framePad = 10 * scale;
      c.shadowColor = 'rgba(15, 23, 42, 0.18)';
      c.shadowBlur = 18;
      c.shadowOffsetY = 6;
      drawRoundRect(sx - framePad, sy - framePad, rw + framePad * 2, rh + framePad * 2, 14 * scale);
      const woodGrad = c.createLinearGradient(sx - framePad, sy, sx + rw + framePad, sy);
      woodGrad.addColorStop(0, PAL.woodDark);
      woodGrad.addColorStop(0.06, PAL.woodLight);
      woodGrad.addColorStop(0.5, PAL.wood);
      woodGrad.addColorStop(0.94, PAL.woodLight);
      woodGrad.addColorStop(1, PAL.woodDark);
      c.fillStyle = woodGrad;
      c.fill();
      c.shadowColor = 'transparent';

      // Clip to ice surface
      drawRoundRect(sx, sy, rw, rh, 8 * scale);
      c.save();
      c.clip();

      // Translucent multi-layer pebbled ice
      const iceGrad = c.createLinearGradient(sx, sy, sx + rw, sy + rh);
      iceGrad.addColorStop(0, '#f0f9ff');
      iceGrad.addColorStop(0.5, '#f8fcff');
      iceGrad.addColorStop(1, '#e6f4fe');
      c.fillStyle = iceGrad;
      c.fillRect(sx, sy, rw, rh);

      // Diagonal frost sheen bands
      c.fillStyle = 'rgba(255, 255, 255, 0.42)';
      for (let i = -1; i < 6; i++) {
        c.beginPath();
        const y0 = sy + i * 115 * scale;
        c.moveTo(sx, y0);
        c.lineTo(sx + rw, y0 - 45 * scale);
        c.lineTo(sx + rw, y0 - 15 * scale);
        c.lineTo(sx, y0 + 30 * scale);
        c.closePath();
        c.fill();
      }

      // Subtle painted ice lane lines
      const hx = sx + HOUSE_X * scale;
      const hy = sy + HOUSE_Y * scale;

      // Back line
      const backY = sy + BACK_LINE_Y * scale;
      c.strokeStyle = 'rgba(100, 116, 139, 0.4)';
      c.lineWidth = Math.max(1.5, 2 * scale);
      c.beginPath();
      c.moveTo(sx, backY);
      c.lineTo(sx + rw, backY);
      c.stroke();

      // Concentric House rings (watercolor crispness)
      for (const ring of RINGS) {
        c.beginPath();
        c.arc(hx, hy, ring.r * scale, 0, Math.PI * 2);
        c.fillStyle = ring.fill;
        c.fill();
        c.lineWidth = Math.max(1, 1.5 * scale);
        c.strokeStyle = ring.stroke;
        c.stroke();
      }

      // Center line & Tee line
      c.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      c.lineWidth = Math.max(1, 1.4 * scale);
      c.beginPath();
      c.moveTo(hx, backY);
      c.lineTo(hx, sy + rh - 18 * scale);
      c.moveTo(sx, hy);
      c.lineTo(sx + rw, hy);
      c.stroke();

      // Hog line (crimson dashed band)
      const hogY = sy + HOG_LINE_Y * scale;
      c.fillStyle = 'rgba(220, 38, 38, 0.14)';
      c.fillRect(sx, hogY - 4 * scale, rw, 8 * scale);
      c.strokeStyle = 'rgba(220, 38, 38, 0.55)';
      c.lineWidth = Math.max(1.5, 2 * scale);
      c.setLineDash([7 * scale, 5 * scale]);
      c.beginPath();
      c.moveTo(sx, hogY);
      c.lineTo(sx + rw, hogY);
      c.stroke();
      c.setLineDash([]);

      c.fillStyle = 'rgba(153, 27, 27, 0.65)';
      c.font = `700 ${Math.max(9, Math.round(10 * scale))}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'right';
      c.fillText('前掷线 HOG LINE', sx + rw - 8 * scale, hogY - 7 * scale);

      // Hack (foot starter pad at bottom)
      const lx = sx + LAUNCH_X * scale;
      const ly = sy + LAUNCH_Y * scale;
      c.fillStyle = 'rgba(51, 65, 85, 0.22)';
      drawRoundRect(lx - 26 * scale, ly + 18 * scale, 52 * scale, 12 * scale, 4 * scale);
      c.fill();

      // Melted glossy sweep trails on ice
      for (const tr of sweepTrails) {
        const pt = toScreen(tr.x, tr.y);
        c.fillStyle = `rgba(186, 230, 253, ${tr.alpha})`;
        c.beginPath();
        c.arc(pt.x, pt.y, tr.r * scale, 0, Math.PI * 2);
        c.fill();
      }

      // End scoring caliper visualization
      if (state.phase === 'endScore' && state.endSummary && state.endSummary.leader !== 0) {
        const es = state.endSummary;
        const rVis = es.cutoffRadius * scale * state.measureSweep;
        c.strokeStyle = es.leader === 1 ? PAL.red : PAL.blue;
        c.lineWidth = 2.5 * scale;
        c.setLineDash([6 * scale, 4 * scale]);
        c.beginPath();
        c.arc(hx, hy, rVis, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      }

      // Live closest-stone highlight ring in house
      const liveRank = computeHouseRanking();
      for (let i = 0; i < liveRank.scoringStones.length; i++) {
        const item = liveRank.scoringStones[i];
        const pt = toScreen(item.stone.x, item.stone.y);
        const pulse = 1 + Math.sin(state.time * 6 + i) * 0.08;
        c.strokeStyle = item.stone.owner === 1 ? 'rgba(220, 38, 38, 0.85)' : 'rgba(29, 78, 216, 0.85)';
        c.lineWidth = 2.5 * scale;
        c.beginPath();
        c.arc(pt.x, pt.y, (STONE_R + 4.5) * scale * pulse, 0, Math.PI * 2);
        c.stroke();
      }

      // Aiming trajectory preview & ready stone at hack
      if (state.phase === 'aim' || state.phase === 'charging') {
        drawAimGuide();
        drawStone({
          owner: state.turn,
          x: LAUNCH_X,
          y: LAUNCH_Y,
          rot: state.aimAngle,
          spin: state.spin,
          fade: 1,
        });
      }

      // Draw all stones on sheet
      for (const st of state.stones) {
        if (st.fade <= 0.01) continue;
        drawStone(st);
      }

      // Draw rank tags (#1, #2) on scoring stones when stationary or endScore
      if (state.phase !== 'sliding') {
        for (let i = 0; i < liveRank.scoringStones.length; i++) {
          const st = liveRank.scoringStones[i].stone;
          const pt = toScreen(st.x, st.y - STONE_R - 8);
          c.fillStyle = st.owner === 1 ? PAL.red : PAL.blue;
          drawRoundRect(pt.x - 10 * scale, pt.y - 7 * scale, 20 * scale, 14 * scale, 5 * scale);
          c.fill();
          c.fillStyle = PAL.white;
          c.font = `800 ${Math.max(8, Math.round(9 * scale))}px system-ui, sans-serif`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`+${i + 1}`, pt.x, pt.y);
        }
      }

      // Draw animated sweeping brooms in front of moving active stone!
      if (state.phase === 'sliding' && state.activeStone && !state.activeStone.out) {
        drawSweepBrooms(state.activeStone);
      }

      // Ice particles inside rink
      for (const p of particles) {
        const pt = toScreen(p.x, p.y);
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(pt.x, pt.y, p.r * scale, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // Floating callouts
      for (const co of callouts) {
        const pt = toScreen(co.x, co.y);
        const alpha = clamp(co.life / Math.min(0.45, co.maxLife), 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.font = `900 ${Math.max(13, Math.round(16 * scale))}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = 'rgba(255, 255, 255, 0.94)';
        c.strokeText(co.text, pt.x, pt.y);
        c.fillStyle = co.color;
        c.fillText(co.text, pt.x, pt.y);
        c.restore();
      }

      // Glossy top-left ice rim highlight
      c.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      c.lineWidth = 2;
      drawRoundRect(sx + 1, sy + 1, rw - 2, rh - 2, 8 * scale);
      c.stroke();

      c.restore(); // unclip ice
      c.restore();
    }

    function drawAimGuide() {
      const { scale } = layout;
      const teamColor = state.turn === 1 ? PAL.red : PAL.blue;
      const previewPower = state.phase === 'charging' ? state.power : 0.46;
      const speed = lerp(290, 710, previewPower);
      let px = LAUNCH_X;
      let py = LAUNCH_Y;
      let vx = Math.sin(state.aimAngle) * speed;
      let vy = -Math.cos(state.aimAngle) * speed;

      c.save();
      c.strokeStyle = state.turn === 1 ? 'rgba(220, 38, 38, 0.58)' : 'rgba(29, 78, 216, 0.58)';
      c.lineWidth = Math.max(2, 2.6 * scale);
      c.setLineDash([6 * scale, 6 * scale]);
      c.beginPath();
      const startPt = toScreen(px, py);
      c.moveTo(startPt.x, startPt.y);

      const simDt = 0.045;
      const steps = state.phase === 'charging' ? 18 : 13;
      for (let i = 0; i < steps; i++) {
        const spd = Math.hypot(vx, vy);
        if (spd <= 15) break;
        const newSpd = Math.max(0, spd - BASE_FRICTION * simDt);
        vx = (vx / spd) * newSpd;
        vy = (vy / spd) * newSpd;
        if (Math.abs(state.spin) > 0.01 && newSpd > 14) {
          const nx = vx / newSpd;
          const ny = vy / newSpd;
          const curlMag = state.spin * 42 * clamp(newSpd / 230, 0.28, 1.15);
          vx += -ny * curlMag * simDt;
          vy += nx * curlMag * simDt;
        }
        px += vx * simDt;
        py += vy * simDt;
        const pt = toScreen(px, py);
        c.lineTo(pt.x, pt.y);
      }
      c.stroke();
      c.setLineDash([]);

      // Arrowhead at tip of guide
      const tip = toScreen(px, py);
      c.fillStyle = teamColor;
      c.beginPath();
      c.arc(tip.x, tip.y, 4 * scale, 0, Math.PI * 2);
      c.fill();

      // Curl direction arc indicator around launch stone
      const lp = toScreen(LAUNCH_X, LAUNCH_Y);
      if (state.spin !== 0) {
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.4 * scale;
        const arcR = (STONE_R + 9) * scale;
        c.beginPath();
        if (state.spin < 0) {
          c.arc(lp.x, lp.y, arcR, -Math.PI * 0.2, -Math.PI * 0.85, true);
        } else {
          c.arc(lp.x, lp.y, arcR, -Math.PI * 0.8, -Math.PI * 0.15, false);
        }
        c.stroke();
      }
      c.restore();
    }

    function drawStone(st) {
      const { scale } = layout;
      const pt = toScreen(st.x, st.y);
      const r = STONE_R * scale;
      const isRed = st.owner === 1;
      const mainColor = isRed ? PAL.red : PAL.blue;
      const darkColor = isRed ? PAL.redDark : PAL.blueDark;

      c.save();
      c.globalAlpha = st.fade;
      c.translate(pt.x, pt.y);

      // Soft ice contact shadow
      c.fillStyle = 'rgba(15, 23, 42, 0.22)';
      c.beginPath();
      c.ellipse(2 * scale, 3.5 * scale, r * 1.02, r * 0.94, 0, 0, Math.PI * 2);
      c.fill();

      // Polished granite outer body
      const bodyGrad = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      bodyGrad.addColorStop(0, '#cbd5e1');
      bodyGrad.addColorStop(0.55, '#64748b');
      bodyGrad.addColorStop(1, '#334155');
      c.fillStyle = bodyGrad;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.fill();

      // Colored striking band / team collar
      c.fillStyle = mainColor;
      c.beginPath();
      c.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = darkColor;
      c.lineWidth = Math.max(1, 1.5 * scale);
      c.stroke();

      // Inner metallic ring
      c.fillStyle = '#e2e8f0';
      c.beginPath();
      c.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      c.fill();

      // Rotating curved granite handle
      c.rotate(st.rot);
      c.fillStyle = mainColor;
      c.strokeStyle = '#ffffff';
      c.lineWidth = Math.max(1, 1.2 * scale);
      drawRoundRect(-r * 0.14, -r * 0.42, r * 0.28, r * 0.68, r * 0.12);
      c.fill();
      c.stroke();

      // Specular gleam
      c.fillStyle = 'rgba(255, 255, 255, 0.45)';
      c.beginPath();
      c.ellipse(-r * 0.28, -r * 0.34, r * 0.26, r * 0.12, -0.5, 0, Math.PI * 2);
      c.fill();

      c.restore();
    }

    function drawSweepBrooms(st) {
      const spd = Math.hypot(st.vx, st.vy);
      if (spd < 18) return;
      const { scale } = layout;
      const nx = st.vx / spd;
      const ny = st.vy / spd;
      const px = -ny;
      const py = nx;

      // Sweeping brush position right ahead of the gliding stone
      const activeOsc = state.sweepHeat > 0.05
        ? Math.sin(state.time * 34) * (10 + state.sweepHeat * 14)
        : Math.sin(state.time * 5) * 3;
      const bx = st.x + nx * (STONE_R + 15) + px * activeOsc;
      const by = st.y + ny * (STONE_R + 15) + py * activeOsc;
      const pt = toScreen(bx, by);
      const ang = Math.atan2(ny, nx);

      c.save();
      c.translate(pt.x, pt.y);
      c.rotate(ang);

      const teamColor = st.owner === 1 ? PAL.red : PAL.blue;
      const glow = state.sweepHeat;
      if (glow > 0.08) {
        c.fillStyle = `rgba(56, 189, 248, ${0.38 * glow})`;
        c.beginPath();
        c.ellipse(0, 0, 14 * scale, (18 + glow * 8) * scale, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Broom handle extending to the side
      c.strokeStyle = PAL.woodDark;
      c.lineWidth = 3 * scale;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(14 * scale, 28 * scale * state.sweepSide);
      c.stroke();

      // Broom head pad
      c.fillStyle = teamColor;
      drawRoundRect(-4 * scale, -13 * scale, 8 * scale, 26 * scale, 3 * scale);
      c.fill();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.2 * scale;
      c.stroke();
      c.restore();
    }

    function drawTopBanner() {
      const barH = 54;
      c.save();
      c.fillStyle = 'rgba(255, 255, 255, 0.86)';
      c.fillRect(0, 0, W, barH);
      c.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, barH);
      c.lineTo(W, barH);
      c.stroke();

      // P1 score badge (left of center)
      const midX = W / 2;
      const drawBadge = (x, label, score, color, active, hasHammer) => {
        c.save();
        drawRoundRect(x - 76, 8, 152, 38, 10);
        c.fillStyle = active ? color : 'rgba(241, 245, 249, 0.95)';
        c.fill();
        c.strokeStyle = color;
        c.lineWidth = active ? 2.5 : 1.5;
        c.stroke();

        c.fillStyle = active ? PAL.white : color;
        c.font = '800 13px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(label + (hasHammer ? ' 🔨' : ''), x - 64, 27);

        c.font = '900 22px system-ui, sans-serif';
        c.textAlign = 'right';
        c.fillText(String(score), x + 64, 27);
        c.restore();
      };

      drawBadge(midX - 146, 'P1 红队', state.p1.score, PAL.red, state.turn === 1 && state.phase !== 'matchover', state.hammer === 1);
      drawBadge(midX + 146, 'P2 蓝队', state.p2.score, PAL.blue, state.turn === 2 && state.phase !== 'matchover', state.hammer === 2);

      // Center End pill
      drawRoundRect(midX - 58, 9, 116, 36, 18);
      c.fillStyle = '#0f172a';
      c.fill();
      c.fillStyle = '#e0f2fe';
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(state.extraEnd ? '加时决胜局' : `第 ${state.end} / ${TOTAL_ENDS} 局`, midX, 27);
      c.restore();
    }

    function drawSidePanels() {
      if (W < 620) {
        drawCompactMeters();
        return;
      }
      const leftW = Math.min(188, layout.sx - 24);
      const rightX = layout.sx + layout.rw + 18;
      const rightW = Math.min(188, W - rightX - 14);
      const panelTop = layout.sy + 4;

      if (leftW >= 115) {
        drawPlayerPanel(14, panelTop, leftW, 1, state.p1, PAL.red, 'A / D 瞄准', 'W / S 旋球', '空格 蓄力·刷冰');
      }
      if (rightW >= 115) {
        drawPlayerPanel(rightX, panelTop, rightW, 2, state.p2, PAL.blue, '← / → 瞄准', '↑ / ↓ 旋球', '回车 蓄力·刷冰');
      }

      // Bottom-left: Live Spin + Power / Sweep Gauge for active player
      const meterX = state.turn === 1 ? 14 : rightX;
      const meterW = state.turn === 1 ? leftW : rightW;
      const meterY = panelTop + 228;
      if (meterW >= 115) {
        drawActionMeter(meterX, meterY, meterW);
      }

      // Opposite side: Live House Standing Card
      const standX = state.turn === 1 ? rightX : 14;
      const standW = state.turn === 1 ? rightW : leftW;
      if (standW >= 115) {
        drawHouseStandingsCard(standX, meterY, standW);
      }
    }

    function drawPlayerPanel(x, y, w, id, player, color, k1, k2, k3) {
      const active = state.turn === id && state.phase !== 'matchover';
      c.save();
      drawRoundRect(x, y, w, 212, 14);
      c.fillStyle = active ? 'rgba(255, 255, 255, 0.94)' : 'rgba(255, 255, 255, 0.72)';
      c.fill();
      c.strokeStyle = active ? color : 'rgba(148, 163, 184, 0.4)';
      c.lineWidth = active ? 2.5 : 1.2;
      c.stroke();

      // Header strip
      drawRoundRect(x + 8, y + 8, w - 16, 30, 8);
      c.fillStyle = active ? color : 'rgba(226, 232, 240, 0.8)';
      c.fill();
      c.fillStyle = active ? PAL.white : PAL.slateMid;
      c.font = '800 13px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(active ? `${player.name} · 回合中` : player.name, x + w / 2, y + 23);

      // Remaining Stones Rack
      c.fillStyle = PAL.slateSoft;
      c.font = '700 11px "PingFang SC", system-ui, sans-serif';
      c.fillText(`本局剩余冰壶 (${player.left}/${STONES_PER_PLAYER})`, x + w / 2, y + 54);

      const spacing = Math.min(34, (w - 28) / STONES_PER_PLAYER);
      const startX = x + w / 2 - ((STONES_PER_PLAYER - 1) * spacing) / 2;
      for (let i = 0; i < STONES_PER_PLAYER; i++) {
        const cx = startX + i * spacing;
        const cy = y + 80;
        const avail = i < player.left;
        c.beginPath();
        c.arc(cx, cy, 11, 0, Math.PI * 2);
        c.fillStyle = avail ? '#64748b' : 'rgba(203, 213, 225, 0.45)';
        c.fill();
        if (avail) {
          c.beginPath();
          c.arc(cx, cy, 7.5, 0, Math.PI * 2);
          c.fillStyle = color;
          c.fill();
          c.fillStyle = '#ffffff';
          c.fillRect(cx - 1.5, cy - 5, 3, 7);
        }
      }

      // Keycap hints
      const drawKeyRow = (ky, text) => {
        drawRoundRect(x + 10, ky, w - 20, 24, 6);
        c.fillStyle = active ? 'rgba(224, 242, 254, 0.72)' : 'rgba(241, 245, 249, 0.65)';
        c.fill();
        c.fillStyle = PAL.slate;
        c.font = '700 11px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, x + w / 2, ky + 12);
      };
      drawKeyRow(y + 108, k1);
      drawKeyRow(y + 138, k2);
      drawKeyRow(y + 168, k3);
      c.restore();
    }

    function drawActionMeter(x, y, w) {
      const teamColor = state.turn === 1 ? PAL.red : PAL.blue;
      const isSliding = state.phase === 'sliding';
      c.save();
      drawRoundRect(x, y, w, 178, 14);
      c.fillStyle = 'rgba(255, 255, 255, 0.92)';
      c.fill();
      c.strokeStyle = teamColor;
      c.lineWidth = 2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';

      if (!isSliding) {
        c.fillStyle = teamColor;
        c.font = '800 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.phase === 'charging' ? '松手推壶!' : '蓄力推壶槽', x + w / 2, y + 22);

        // Power bar
        const bx = x + 16;
        const by = y + 40;
        const bw = w - 32;
        const bh = 22;
        drawRoundRect(bx, by, bw, bh, 8);
        c.fillStyle = '#e2e8f0';
        c.fill();

        // Sweet spot marker (Button draw zone ~42%-52%)
        c.fillStyle = 'rgba(16, 185, 129, 0.28)';
        c.fillRect(bx + bw * 0.40, by + 2, bw * 0.14, bh - 4);

        const fillW = bw * state.power;
        if (fillW > 2) {
          drawRoundRect(bx, by, fillW, bh, 8);
          const pg = c.createLinearGradient(bx, by, bx + bw, by);
          pg.addColorStop(0, '#38bdf8');
          pg.addColorStop(0.5, '#10b981');
          pg.addColorStop(1, '#ef4444');
          c.fillStyle = pg;
          c.fill();
        }
        c.strokeStyle = '#94a3b8';
        c.lineWidth = 1.2;
        drawRoundRect(bx, by, bw, bh, 8);
        c.stroke();

        c.fillStyle = PAL.slateSoft;
        c.font = '700 10px "PingFang SC", system-ui, sans-serif';
        c.fillText('占点', bx + bw * 0.22, by + 34);
        c.fillStyle = '#059669';
        c.fillText('圆心区', bx + bw * 0.47, by + 34);
        c.fillStyle = PAL.red;
        c.fillText('清壶', bx + bw * 0.85, by + 34);

        // Curl Spin Selector display
        const spinLabel = state.spin < 0 ? '↺ 左旋弧线' : state.spin > 0 ? '↻ 右旋弧线' : '↑ 直线推壶';
        drawRoundRect(x + 14, y + 96, w - 28, 30, 8);
        c.fillStyle = state.spin === 0 ? '#f1f5f9' : '#fef3c7';
        c.fill();
        c.fillStyle = state.spin === 0 ? PAL.slateMid : PAL.gold;
        c.font = '800 12px "PingFang SC", system-ui, sans-serif';
        c.fillText(spinLabel, x + w / 2, y + 111);

        c.fillStyle = PAL.slateSoft;
        c.font = '700 11px "PingFang SC", system-ui, sans-serif';
        const holdKey = state.turn === 1 ? '按住 [空格] 蓄力' : '按住 [回车] 蓄力';
        c.fillText(holdKey, x + w / 2, y + 150);
      } else {
        // Sweeping frenzy gauge!
        const pulseScale = 1 + state.sweepPulse * 0.08;
        c.fillStyle = '#0284c7';
        c.font = '900 14px "PingFang SC", system-ui, sans-serif';
        c.fillText('狂刷冰面减阻!!', x + w / 2, y + 24);

        const bx = x + 16;
        const by = y + 48;
        const bw = w - 32;
        const bh = 26;
        drawRoundRect(bx, by, bw, bh, 9);
        c.fillStyle = '#e0f2fe';
        c.fill();

        const sw = bw * state.sweepHeat;
        if (sw > 2) {
          drawRoundRect(bx, by, sw, bh, 9);
          const sg = c.createLinearGradient(bx, by, bx + bw, by);
          sg.addColorStop(0, '#38bdf8');
          sg.addColorStop(1, '#0284c7');
          c.fillStyle = sg;
          c.fill();
        }
        c.strokeStyle = '#0284c7';
        c.lineWidth = 1.5;
        drawRoundRect(bx, by, bw, bh, 9);
        c.stroke();

        c.fillStyle = PAL.slate;
        c.font = '800 12px "PingFang SC", system-ui, sans-serif';
        c.fillText(`摩擦阻力 -${Math.round(state.sweepHeat * 42)}%`, x + w / 2, y + 96);

        c.save();
        c.translate(x + w / 2, y + 136);
        c.scale(pulseScale, pulseScale);
        drawRoundRect(-(w - 30) / 2, -18, w - 30, 36, 9);
        c.fillStyle = teamColor;
        c.fill();
        c.fillStyle = PAL.white;
        c.font = '900 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.turn === 1 ? '狂按 [空格] 刷冰!' : '狂按 [回车] 刷冰!', 0, 0);
        c.restore();
      }
      c.restore();
    }

    function drawHouseStandingsCard(x, y, w) {
      const rank = computeHouseRanking();
      c.save();
      drawRoundRect(x, y, w, 178, 14);
      c.fillStyle = 'rgba(255, 255, 255, 0.82)';
      c.fill();
      c.strokeStyle = 'rgba(148, 163, 184, 0.4)';
      c.lineWidth = 1.2;
      c.stroke();

      c.fillStyle = PAL.slateMid;
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('大本营实时占点', x + w / 2, y + 22);

      if (rank.leader === 0) {
        c.fillStyle = PAL.slateSoft;
        c.font = '700 12px "PingFang SC", system-ui, sans-serif';
        c.fillText('暂无冰壶进入营区', x + w / 2, y + 78);
        c.font = '600 11px "PingFang SC", system-ui, sans-serif';
        c.fillText('靠近圆心的一方得分', x + w / 2, y + 102);
      } else {
        const col = rank.leader === 1 ? PAL.red : PAL.blue;
        const name = rank.leader === 1 ? 'P1 红队领先' : 'P2 蓝队领先';
        drawRoundRect(x + 14, y + 42, w - 28, 46, 10);
        c.fillStyle = rank.leader === 1 ? 'rgba(220, 38, 38, 0.12)' : 'rgba(29, 78, 216, 0.12)';
        c.fill();
        c.fillStyle = col;
        c.font = '900 14px "PingFang SC", system-ui, sans-serif';
        c.fillText(name, x + w / 2, y + 58);
        c.font = '900 17px system-ui, sans-serif';
        c.fillText(`预计 +${rank.points} 分`, x + w / 2, y + 77);

        const closest = rank.ranked[0];
        const cm = Math.max(0, Math.round((closest.dist / HOUSE_R) * 183));
        c.fillStyle = PAL.slateMid;
        c.font = '700 11px "PingFang SC", system-ui, sans-serif';
        c.fillText(`最近距圆心: ${cm} cm`, x + w / 2, y + 114);
        c.fillStyle = PAL.slateSoft;
        c.fillText(`营内共 ${rank.ranked.length} 枚冰壶`, x + w / 2, y + 136);
      }

      c.fillStyle = PAL.slateSoft;
      c.font = '600 10px "PingFang SC", system-ui, sans-serif';
      c.fillText('🔨 后手锤 = 最后一投优势', x + w / 2, y + 162);
      c.restore();
    }

    function drawCompactMeters() {
      const bw = Math.min(260, W - 40);
      const bx = (W - bw) / 2;
      const by = H - 32;
      c.save();
      drawRoundRect(bx, by, bw, 22, 8);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fill();
      const val = state.phase === 'sliding' ? state.sweepHeat : state.power;
      drawRoundRect(bx + 2, by + 2, (bw - 4) * val, 18, 6);
      c.fillStyle = state.phase === 'sliding' ? '#0284c7' : (state.turn === 1 ? PAL.red : PAL.blue);
      c.fill();
      c.fillStyle = PAL.slate;
      c.font = '800 11px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const hint = state.phase === 'sliding'
        ? (state.turn === 1 ? '狂按空格刷冰!' : '狂按回车刷冰!')
        : (state.turn === 1 ? 'P1: A/D瞄准 W/S旋球 按住空格推壶' : 'P2: J/L瞄准 I/K旋球 按住回车推壶');
      c.fillText(hint, W / 2, by + 11);
      c.restore();
    }

    function drawEndScoreBanner() {
      if (state.phase !== 'endScore' || !state.endSummary) return;
      const es = state.endSummary;
      const bw = Math.min(350, W - 40);
      const bh = 112;
      const bx = (W - bw) / 2;
      const by = H * 0.52 - bh / 2;

      c.save();
      c.shadowColor = 'rgba(15, 23, 42, 0.22)';
      c.shadowBlur = 22;
      drawRoundRect(bx, by, bw, bh, 16);
      c.fillStyle = 'rgba(255, 255, 255, 0.95)';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = es.leader === 1 ? PAL.red : es.leader === 2 ? PAL.blue : PAL.slateSoft;
      c.lineWidth = 3;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.slateSoft;
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.fillText(state.extraEnd ? '加时赛结算' : `第 ${state.end} 局结算`, W / 2, by + 24);

      if (es.leader === 0) {
        c.fillStyle = PAL.slate;
        c.font = '900 22px "PingFang SC", system-ui, sans-serif';
        c.fillText('本局空局 · 0 : 0', W / 2, by + 58);
      } else {
        c.fillStyle = es.leader === 1 ? PAL.red : PAL.blue;
        c.font = '900 23px "PingFang SC", system-ui, sans-serif';
        c.fillText(`${es.leader === 1 ? 'P1 红队' : 'P2 蓝队'} 斩获 +${es.points} 分!`, W / 2, by + 58);
      }

      c.fillStyle = PAL.slateSoft;
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.fillText(`当前总分  P1 ${state.p1.score} : ${state.p2.score} P2`, W / 2, by + 90);
      c.restore();
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(15, 23, 42, 0.42)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(410, W - 36);
      const ch = 290;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;
      const winColor = state.winner === 1 ? PAL.red : PAL.blue;
      const winName = state.winner === 1 ? 'P1 红队 夺得北欧冰壶冠军!' : 'P2 蓝队 夺得北欧冰壶冠军!';

      c.shadowColor = 'rgba(15, 23, 42, 0.3)';
      c.shadowBlur = 28;
      drawRoundRect(cx, cy, cw, ch, 20);
      c.fillStyle = '#f8fcff';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = winColor;
      c.lineWidth = 3;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.gold;
      c.font = '900 14px "PingFang SC", system-ui, sans-serif';
      c.fillText('🏆 NORDIC CURLING CHAMPION 🏆', W / 2, cy + 34);

      c.fillStyle = winColor;
      c.font = '900 22px "PingFang SC", system-ui, sans-serif';
      c.fillText(winName, W / 2, cy + 70);

      c.fillStyle = PAL.slate;
      c.font = '900 34px system-ui, sans-serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W / 2, cy + 118);

      // Stats box
      drawRoundRect(cx + 22, cy + 146, cw - 44, 62, 10);
      c.fillStyle = '#e0f2fe';
      c.fill();
      c.fillStyle = PAL.slateMid;
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.fillText(`清壶击出: P1 ${state.p1.takeouts} 次  |  P2 ${state.p2.takeouts} 次`, W / 2, cy + 167);
      c.fillText(`狂刷冰面: P1 ${state.p1.sweeps} 下  |  P2 ${state.p2.sweeps} 下`, W / 2, cy + 191);

      // Rematch button
      const bw = 196;
      const bh = 44;
      const bx = W / 2 - bw / 2;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 12);
      c.fillStyle = winColor;
      c.fill();
      c.fillStyle = PAL.white;
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.fillText('再来一局 (空格 / 回车)', W / 2, by + bh / 2);
      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawNordicBackdrop();
      drawCurlingSheet();
      drawTopBanner();
      drawSidePanels();
      drawEndScoreBanner();
      drawMatchOverOverlay();
      c.restore();
    }

    // ---- Input Handling (e.code, IME-safe) ----
    const PREVENT_CODES = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') resetMatch();
        return;
      }

      if (state.phase === 'endScore') {
        if (e.code === 'Space' || e.code === 'Enter') {
          state.endTimer = 0;
        }
        return;
      }

      const isP1Throw = state.turn === 1;
      const actionKey = isP1Throw ? (e.code === 'Space' || e.code === 'KeyF') : e.code === 'Enter';
      const curlLeft = isP1Throw ? e.code === 'KeyW' : e.code === 'ArrowUp';
      const curlRight = isP1Throw ? e.code === 'KeyS' : e.code === 'ArrowDown';

      if (state.phase === 'aim') {
        if (curlLeft) {
          state.spin = clamp(state.spin - 1, -1, 1);
          ctx.audio.sfx('click', 'default');
        } else if (curlRight) {
          state.spin = clamp(state.spin + 1, -1, 1);
          ctx.audio.sfx('click', 'default');
        } else if (actionKey) {
          state.phase = 'charging';
          state.power = 0.12;
          state.powerDir = 1;
          ctx.audio.playTone(340, 0.05, 'sine', 0.12);
        }
      } else if (state.phase === 'sliding') {
        if (actionKey) {
          triggerSweep();
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
      if (state.phase === 'charging') {
        const isP1Throw = state.turn === 1;
        const releaseKey = isP1Throw ? (e.code === 'Space' || e.code === 'KeyF') : e.code === 'Enter';
        if (releaseKey) {
          launchStone();
        }
      }
    }, 'keyup');

    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (state.phase === 'matchover') {
        const r = rematchRect;
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
          resetMatch();
        }
      } else if (state.phase === 'endScore') {
        state.endTimer = 0;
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

    initSnow();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
