// p046 (#154) 双人极地冰球大战 (2P Arctic Ice Hockey)
// Visual Style: 北欧极简冰雪插画 (自然与水彩) | Palette: ['#e0f2fe', '#0369a1', '#dc2626']
// Controls: P1 WASD滑行+F大力抽射 ｜ P2 IJKL滑行+O/回车大力抽射

export default {
  id: 'p046',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    canvas.style.touchAction = 'none';
    let W = screen.w;
    let H = screen.h;

    const VW = 1000;
    const VH = 580;
    const RX = 92;
    const RY = 46;
    const RW = 816;
    const RH = 488;
    const CR = 96; // curved rink corner radius
    const CX = RX + RW * 0.5;
    const CY = RY + RH * 0.5;
    const GOAL_H = 148;
    const GOAL_TOP = CY - GOAL_H * 0.5;
    const GOAL_BOT = CY + GOAL_H * 0.5;
    const GOAL_DEPTH = 40;
    const MATCH_DURATION = 60;

    const GOAL_POSTS = [
      { x: RX, y: GOAL_TOP, r: 6.5 },
      { x: RX, y: GOAL_BOT, r: 6.5 },
      { x: RX + RW, y: GOAL_TOP, r: 6.5 },
      { x: RX + RW, y: GOAL_BOT, r: 6.5 },
    ];

    // Nordic spruce silhouettes & snow drifts outside the rink
    const nordicTrees = [
      { x: 34, y: 78, s: 1.05 },
      { x: 52, y: 122, s: 0.78 },
      { x: 32, y: 472, s: 1.0 },
      { x: 56, y: 518, s: 0.82 },
      { x: 966, y: 84, s: 1.02 },
      { x: 944, y: 128, s: 0.76 },
      { x: 968, y: 476, s: 1.05 },
      { x: 942, y: 522, s: 0.8 },
    ];

    const snowflakes = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 197) % VW),
      y: ((i * 131) % VH),
      r: 1.4 + (i % 4) * 0.75,
      vy: 14 + (i % 5) * 6,
      drift: 10 + (i % 3) * 8,
      phase: i * 0.7,
    }));

    const keys = new Set();
    let phase = 'title'; // 'title' | 'faceoff' | 'playing' | 'goal' | 'over'
    let time = 0;
    let clock = MATCH_DURATION;
    let overtime = false;
    let lastTickSec = 11;
    let faceoffTimer = 0;
    let goalTimer = 0;
    let goalScorer = 0; // 1 or 2
    let netRipple = [0, 0];
    let hitstop = 0;
    let shake = 0;
    let scores = [0, 0];
    let seriesWins = [0, 0];
    let stats = { shots: [0, 0], checks: [0, 0] };
    let winner = 0;

    let players = [];
    let puck = null;
    let rune = null;
    let runeCooldown = 12;
    let puckTrail = [];
    let iceMarks = [];
    let particles = [];
    let popups = [];
    let view = { ox: 0, oy: 0, scale: 1, hudH: 54 };

    function computeView() {
      const hudH = clamp(H * 0.1, 48, 60);
      const scale = Math.min((W - 14) / VW, (H - hudH - 12) / VH);
      const ox = (W - VW * scale) * 0.5;
      const oy = hudH + (H - hudH - VH * scale) * 0.5;
      view = { ox, oy, scale, hudH };
    }

    function createPlayer(id) {
      const isP1 = id === 1;
      return {
        id,
        name: isP1 ? 'P1 红狐' : 'P2 冰熊',
        color: isP1 ? '#dc2626' : '#0369a1',
        trim: isP1 ? '#fef2f2' : '#e0f2fe',
        x: isP1 ? CX - 175 : CX + 175,
        y: CY,
        vx: 0,
        vy: 0,
        r: 18,
        angle: isP1 ? 0 : Math.PI,
        charging: false,
        charge: 0,
        dashTimer: 0,
        dashCd: 0,
        stunTimer: 0,
        stealCd: 0,
        buffTimer: 0,
        stride: 0,
        swingAnim: 0,
        scrapeCd: 0,
        actionHeld: false,
      };
    }

    function setupFaceoff(startPlay = true) {
      players = [createPlayer(1), createPlayer(2)];
      puck = {
        x: CX,
        y: CY,
        vx: 0,
        vy: 0,
        r: 9.5,
        owner: null,
        lastTouch: 0,
        pickupCd: 0,
        hot: 0,
        dropZ: 34,
      };
      puckTrail = [];
      faceoffTimer = 0.72;
      phase = startPlay ? 'faceoff' : 'title';
    }

    function resetMatch(startImmediately = true) {
      scores = [0, 0];
      stats = { shots: [0, 0], checks: [0, 0] };
      clock = MATCH_DURATION;
      overtime = false;
      lastTickSec = 11;
      winner = 0;
      goalScorer = 0;
      netRipple = [0, 0];
      iceMarks = [];
      particles = [];
      popups = [];
      rune = null;
      runeCooldown = 11;
      shake = 0;
      hitstop = 0;
      setupFaceoff(startImmediately);
      ctx.reportState('playing');
      updateHudText();
    }

    function updateHudText() {
      if (phase === 'title') {
        ctx.setHudInfo('P1: WASD滑行+F抽射/冲撞 ｜ P2: IJKL滑行+O抽射/冲撞');
      } else if (phase === 'over') {
        const wText = winner === 1 ? 'P1 红狐胜出' : 'P2 冰熊胜出';
        ctx.setHudInfo(`🏒 ${wText} (${scores[0]}:${scores[1]}) ｜ 总战绩 ${seriesWins[0]}:${seriesWins[1]}`);
      } else {
        const tStr = overtime ? '⚡金球加时' : `⏱ ${Math.ceil(clock)}s`;
        ctx.setHudInfo(`P1 红狐 ${scores[0]} : ${scores[1]} P2 冰熊 ｜ ${tStr}`);
      }
    }

    function spawnParticle(x, y, vx, vy, r, color, life) {
      if (particles.length > 220) particles.shift();
      particles.push({ x, y, vx, vy, r, color, life, maxLife: life });
    }

    function spawnPopup(x, y, text, color) {
      popups.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
    }

    function addIceMark(x1, y1, x2, y2) {
      if (iceMarks.length > 340) iceMarks.shift();
      iceMarks.push({ x1, y1, x2, y2, alpha: 0.42 });
    }

    function playGoalHorn() {
      ctx.audio.playTone(138.6, 0.72, 'sawtooth', 0.24);
      ctx.audio.playTone(174.6, 0.72, 'sawtooth', 0.18);
      ctx.audio.playTone(277.2, 0.65, 'triangle', 0.14);
    }

    function playPostPing() {
      ctx.audio.playTone(1520, 0.2, 'triangle', 0.28, 1390);
      ctx.audio.playTone(2340, 0.14, 'sine', 0.16);
    }

    function startOrRematch() {
      ctx.audio.sfx('click', 'default');
      resetMatch(true);
    }

    // Input strictly via ctx.onKey (IJKL + O mapped to Arrows + Enter automatically)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const isNew = !keys.has(e.code);
      keys.add(e.code);
      if (phase === 'title' && (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space')) {
        startOrRematch();
        return;
      }
      if (phase === 'over' && (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR')) {
        startOrRematch();
        return;
      }
      if (phase === 'playing' && isNew) {
        if (e.code === 'KeyF') onActionPress(players[0]);
        if (e.code === 'Enter') onActionPress(players[1]);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.delete(e.code);
      if (phase === 'playing') {
        if (e.code === 'KeyF') onActionRelease(players[0]);
        if (e.code === 'Enter') onActionRelease(players[1]);
      }
    }, 'keyup');

    const onPointerDown = () => {
      if (phase === 'title' || phase === 'over') startOrRematch();
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = screen.resize();
      W = sz.w;
      H = sz.h;
      computeView();
    });

    function getMoveInput(p) {
      let ix = 0;
      let iy = 0;
      if (p.id === 1) {
        if (keys.has('KeyA')) ix -= 1;
        if (keys.has('KeyD')) ix += 1;
        if (keys.has('KeyW')) iy -= 1;
        if (keys.has('KeyS')) iy += 1;
      } else {
        if (keys.has('ArrowLeft')) ix -= 1;
        if (keys.has('ArrowRight')) ix += 1;
        if (keys.has('ArrowUp')) iy -= 1;
        if (keys.has('ArrowDown')) iy += 1;
      }
      const len = Math.hypot(ix, iy);
      if (len > 0) { ix /= len; iy /= len; }
      return { ix, iy, moving: len > 0 };
    }

    function onActionPress(p) {
      if (p.stunTimer > 0) return;
      p.actionHeld = true;
      const hasPuck = puck.owner === p;
      const nearLoose = !puck.owner && dist(p.x, p.y, puck.x, puck.y) < 38;
      if (hasPuck || nearLoose) {
        if (nearLoose) {
          puck.owner = p;
          puck.lastTouch = p.id;
        }
        p.charging = true;
        p.charge = 0.08;
      } else if (p.dashCd <= 0) {
        // Ice Body-Check Dash!
        p.dashTimer = 0.23;
        p.dashCd = 0.85;
        const spd = p.buffTimer > 0 ? 500 : 445;
        p.vx = Math.cos(p.angle) * spd;
        p.vy = Math.sin(p.angle) * spd;
        ctx.audio.playNoise(0.08, 0.16, 1200, 4800);
        ctx.audio.playTone(280, 0.1, 'triangle', 0.16, 160);
        for (let k = 0; k < 10; k++) {
          spawnParticle(
            p.x - Math.cos(p.angle) * 14,
            p.y - Math.sin(p.angle) * 14,
            -Math.cos(p.angle) * (60 + Math.random() * 90) + (Math.random() - 0.5) * 70,
            -Math.sin(p.angle) * (60 + Math.random() * 90) + (Math.random() - 0.5) * 70,
            2.8,
            '#ffffff',
            0.34
          );
        }
      }
    }

    function releaseSlapshot(p) {
      if (!p.charging) return;
      const power = clamp(p.charge, 0, 1);
      p.charging = false;
      p.charge = 0;
      p.swingAnim = 0.22;

      if (puck.owner === p || (!puck.owner && dist(p.x, p.y, puck.x, puck.y) < 42)) {
        const buffMult = p.buffTimer > 0 ? 1.15 : 1;
        const shotSpeed = lerp(470, 860, power) * buffMult;
        const ax = Math.cos(p.angle);
        const ay = Math.sin(p.angle);
        puck.owner = null;
        puck.lastTouch = p.id;
        puck.pickupCd = 0.16;
        p.stealCd = 0.2;
        puck.x = p.x + ax * 24;
        puck.y = p.y + ay * 24;
        puck.vx = ax * shotSpeed + p.vx * 0.22;
        puck.vy = ay * shotSpeed + p.vy * 0.22;
        puck.hot = power > 0.55 || p.buffTimer > 0 ? 1 : 0.35;
        stats.shots[p.id - 1] += 1;

        // Recoil on heavy slapshot
        p.vx -= ax * (45 + power * 85);
        p.vy -= ay * (45 + power * 85);

        if (power > 0.6) {
          shake = Math.min(9, shake + 4 + power * 4);
          hitstop = 0.032;
          ctx.audio.sfx('drum');
          ctx.audio.playNoise(0.08, 0.26, 900, 4800);
          spawnPopup(p.x, p.y - 24, '爆射!', p.color);
        } else {
          ctx.audio.playTone(460, 0.06, 'triangle', 0.22, 220);
          ctx.audio.playNoise(0.05, 0.16, 1000, 4000);
        }
        for (let k = 0; k < (power > 0.6 ? 14 : 6); k++) {
          spawnParticle(
            puck.x,
            puck.y,
            -ax * (50 + Math.random() * 110) + (Math.random() - 0.5) * 120,
            -ay * (50 + Math.random() * 110) + (Math.random() - 0.5) * 120,
            power > 0.6 ? 3.2 : 2.2,
            power > 0.6 ? p.color : '#e0f2fe',
            0.35
          );
        }
      }
    }

    function onActionRelease(p) {
      p.actionHeld = false;
      releaseSlapshot(p);
    }

    // Exact rounded-rectangle interior rink collision
    function collideRinkBounds(obj, restitution, allowGoalMouth) {
      const r = obj.r;
      let hit = false;
      let impact = 0;

      // Top & bottom straight walls
      if (obj.y - r < RY) {
        obj.y = RY + r;
        if (obj.vy < 0) { impact = Math.max(impact, -obj.vy); obj.vy = -obj.vy * restitution; hit = true; }
      } else if (obj.y + r > RY + RH) {
        obj.y = RY + RH - r;
        if (obj.vy > 0) { impact = Math.max(impact, obj.vy); obj.vy = -obj.vy * restitution; hit = true; }
      }

      const inMouthY = allowGoalMouth && obj.y > GOAL_TOP + r * 0.45 && obj.y < GOAL_BOT - r * 0.45;

      // Left & right walls (open inside goal mouth for puck)
      if (!inMouthY) {
        if (obj.x - r < RX) {
          obj.x = RX + r;
          if (obj.vx < 0) { impact = Math.max(impact, -obj.vx); obj.vx = -obj.vx * restitution; hit = true; }
        } else if (obj.x + r > RX + RW) {
          obj.x = RX + RW - r;
          if (obj.vx > 0) { impact = Math.max(impact, obj.vx); obj.vx = -obj.vx * restitution; hit = true; }
        }
      } else {
        // Inside goal cage back/side net bounds
        if (obj.x < RX) {
          if (obj.x - r < RX - GOAL_DEPTH) {
            obj.x = RX - GOAL_DEPTH + r;
            obj.vx = Math.abs(obj.vx) * 0.2;
          }
          if (obj.y - r < GOAL_TOP) { obj.y = GOAL_TOP + r; obj.vy = Math.abs(obj.vy) * 0.3; }
          if (obj.y + r > GOAL_BOT) { obj.y = GOAL_BOT - r; obj.vy = -Math.abs(obj.vy) * 0.3; }
        } else if (obj.x > RX + RW) {
          if (obj.x + r > RX + RW + GOAL_DEPTH) {
            obj.x = RX + RW + GOAL_DEPTH - r;
            obj.vx = -Math.abs(obj.vx) * 0.2;
          }
          if (obj.y - r < GOAL_TOP) { obj.y = GOAL_TOP + r; obj.vy = Math.abs(obj.vy) * 0.3; }
          if (obj.y + r > GOAL_BOT) { obj.y = GOAL_BOT - r; obj.vy = -Math.abs(obj.vy) * 0.3; }
        }
      }

      // 4 Curved corner boards
      const leftC = RX + CR;
      const rightC = RX + RW - CR;
      const topC = RY + CR;
      const botC = RY + RH - CR;
      let cx = null;
      let cy = null;
      if (obj.x < leftC && obj.y < topC) { cx = leftC; cy = topC; }
      else if (obj.x > rightC && obj.y < topC) { cx = rightC; cy = topC; }
      else if (obj.x < leftC && obj.y > botC) { cx = leftC; cy = botC; }
      else if (obj.x > rightC && obj.y > botC) { cx = rightC; cy = botC; }

      if (cx !== null) {
        const dx = obj.x - cx;
        const dy = obj.y - cy;
        const d = Math.hypot(dx, dy);
        const maxR = CR - r;
        if (d > maxR && d > 0.001) {
          const nx = dx / d;
          const ny = dy / d;
          obj.x = cx + nx * maxR;
          obj.y = cy + ny * maxR;
          const vn = obj.vx * nx + obj.vy * ny;
          if (vn > 0) {
            impact = Math.max(impact, vn);
            obj.vx -= (1 + restitution) * vn * nx;
            obj.vy -= (1 + restitution) * vn * ny;
            hit = true;
          }
        }
      }

      return { hit, impact };
    }

    function updatePlayer(p, dt) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      p.stealCd = Math.max(0, p.stealCd - dt);
      p.buffTimer = Math.max(0, p.buffTimer - dt);
      p.swingAnim = Math.max(0, p.swingAnim - dt);
      p.scrapeCd = Math.max(0, p.scrapeCd - dt);

      const inp = phase === 'playing' && p.stunTimer <= 0 ? getMoveInput(p) : { ix: 0, iy: 0, moving: false };

      // Smoothly update facing angle toward input
      if (inp.moving) {
        const targetAng = Math.atan2(inp.iy, inp.ix);
        let diff = targetAng - p.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.angle += diff * Math.min(1, dt * 15);
      }

      // Charging slapshot
      if (p.charging) {
        if (puck.owner !== p && dist(p.x, p.y, puck.x, puck.y) > 46) {
          p.charging = false;
          p.charge = 0;
        } else {
          p.charge = Math.min(1, p.charge + dt / 0.55);
        }
      }

      // Low-friction Arctic ice skating physics
      const speed = Math.hypot(p.vx, p.vy);
      const isCarving = inp.moving && speed > 125 && ((p.vx * inp.ix + p.vy * inp.iy) / speed) < -0.3;

      if (p.dashTimer <= 0) {
        const buffMult = p.buffTimer > 0 ? 1.2 : 1;
        const chargeSlow = p.charging ? 0.8 : 1;
        const accel = (isCarving ? 980 : 760) * buffMult * chargeSlow;
        if (inp.moving) {
          p.vx += inp.ix * accel * dt;
          p.vy += inp.iy * accel * dt;
        }
        // Authentic icy glide drag
        const drag = isCarving ? 2.4 : (p.stunTimer > 0 ? 2.2 : 1.55);
        p.vx *= Math.exp(-drag * dt);
        p.vy *= Math.exp(-drag * dt);

        const maxSpd = 320 * buffMult * chargeSlow;
        const curSpd = Math.hypot(p.vx, p.vy);
        if (curSpd > maxSpd) {
          p.vx = (p.vx / curSpd) * maxSpd;
          p.vy = (p.vy / curSpd) * maxSpd;
        }
      } else {
        p.vx *= Math.exp(-1.1 * dt);
        p.vy *= Math.exp(-1.1 * dt);
      }

      const prevX = p.x;
      const prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Skate stride animation
      const newSpd = Math.hypot(p.vx, p.vy);
      if (newSpd > 25) p.stride += dt * (4 + newSpd * 0.032);

      // Hockey-stop snow spray & skate scratches
      if (isCarving || p.dashTimer > 0) {
        addIceMark(prevX, prevY, p.x, p.y);
        if (Math.random() < 0.72) {
          spawnParticle(
            p.x + (Math.random() - 0.5) * 10,
            p.y + (Math.random() - 0.5) * 10,
            p.vx * 0.25 + (Math.random() - 0.5) * 70,
            p.vy * 0.25 + (Math.random() - 0.5) * 70,
            2.6,
            '#ffffff',
            0.35
          );
        }
        if (isCarving && p.scrapeCd <= 0) {
          ctx.audio.playNoise(0.06, 0.1, 2200, 5600);
          p.scrapeCd = 0.14;
        }
      }

      const bRes = collideRinkBounds(p, 0.45, false);
      if (bRes.hit && bRes.impact > 180) {
        shake = Math.min(6, shake + bRes.impact * 0.012);
        ctx.audio.playNoise(0.05, 0.12, 240, 1200);
      }
    }

    function resolvePlayerCollision() {
      const a = players[0];
      const b = players[1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.r + b.r;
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
        const rel = rvx * nx + rvy * ny;
        if (rel < 0) {
          const imp = -rel * 0.92;
          a.vx -= imp * nx;
          a.vy -= imp * ny;
          b.vx += imp * nx;
          b.vy += imp * ny;

          const aCheck = a.dashTimer > 0 && b.dashTimer <= 0;
          const bCheck = b.dashTimer > 0 && a.dashTimer <= 0;
          const hardHit = Math.abs(rel) > 220 || aCheck || bCheck;

          if (hardHit) {
            shake = Math.min(9, shake + 4.5);
            ctx.audio.sfx('hit');
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            for (let k = 0; k < 12; k++) {
              spawnParticle(mx, my, (Math.random() - 0.5) * 190, (Math.random() - 0.5) * 190, 3, '#bae6fd', 0.36);
            }
          }

          // Body-check steal!
          if (aCheck) {
            b.vx += nx * 210;
            b.vy += ny * 210;
            b.stunTimer = 0.42;
            b.charging = false;
            b.charge = 0;
            stats.checks[0] += 1;
            if (puck.owner === b) {
              puck.owner = null;
              b.stealCd = 0.45;
              puck.vx = a.vx * 0.55 + (Math.random() - 0.5) * 90;
              puck.vy = a.vy * 0.55 + (Math.random() - 0.5) * 90;
              spawnPopup(b.x, b.y - 22, '断球!', '#dc2626');
            } else {
              spawnPopup(b.x, b.y - 22, '冲撞!', '#dc2626');
            }
          } else if (bCheck) {
            a.vx -= nx * 210;
            a.vy -= ny * 210;
            a.stunTimer = 0.42;
            a.charging = false;
            a.charge = 0;
            stats.checks[1] += 1;
            if (puck.owner === a) {
              puck.owner = null;
              a.stealCd = 0.45;
              puck.vx = b.vx * 0.55 + (Math.random() - 0.5) * 90;
              puck.vy = b.vy * 0.55 + (Math.random() - 0.5) * 90;
              spawnPopup(a.x, a.y - 22, '断球!', '#0369a1');
            } else {
              spawnPopup(a.x, a.y - 22, '冲撞!', '#0369a1');
            }
          }
        }
      }
    }

    function scoreGoal(scoringTeam) {
      goalScorer = scoringTeam;
      scores[scoringTeam - 1] += 1;
      netRipple[scoringTeam === 1 ? 1 : 0] = 1.0;
      shake = 10;
      playGoalHorn();
      ctx.audio.sfx('score');

      const gx = scoringTeam === 1 ? RX + RW + 8 : RX - 8;
      const col = scoringTeam === 1 ? '#dc2626' : '#0369a1';
      for (let k = 0; k < 36; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 240;
        spawnParticle(gx, puck.y, Math.cos(ang) * spd, Math.sin(ang) * spd, 3.8, k % 2 === 0 ? col : '#ffffff', 0.95);
      }

      if (overtime) {
        finishMatch(scoringTeam);
      } else {
        phase = 'goal';
        goalTimer = 1.75;
        updateHudText();
      }
    }

    function finishMatch(winTeam) {
      winner = winTeam;
      seriesWins[winTeam - 1] += 1;
      phase = 'over';
      ctx.audio.sfx('win');
      ctx.reportScore(Math.max(scores[0], scores[1]) * 100 + Math.abs(scores[0] - scores[1]) * 25);
      ctx.reportState('won');
      updateHudText();
    }

    function updatePuck(dt) {
      puck.pickupCd = Math.max(0, puck.pickupCd - dt);
      puck.hot = Math.max(0, puck.hot - dt * 1.15);

      if (puck.owner) {
        const p = puck.owner;
        if (p.stunTimer > 0) {
          puck.owner = null;
        } else {
          const pullBack = p.charging ? p.charge * 6 : 0;
          const bx = p.x + Math.cos(p.angle) * (23 - pullBack);
          const by = p.y + Math.sin(p.angle) * (23 - pullBack);
          puck.x = lerp(puck.x, bx, Math.min(1, dt * 26));
          puck.y = lerp(puck.y, by, Math.min(1, dt * 26));
          puck.vx = p.vx;
          puck.vy = p.vy;
          // Keep puck inside rink even when hugging corner boards
          collideRinkBounds(puck, 0.5, true);
        }
      } else {
        puck.x += puck.vx * dt;
        puck.y += puck.vy * dt;
        puck.vx *= Math.exp(-0.42 * dt);
        puck.vy *= Math.exp(-0.42 * dt);

        const bRes = collideRinkBounds(puck, 0.84, true);
        if (bRes.hit && bRes.impact > 90) {
          ctx.audio.playTone(260, 0.045, 'triangle', 0.16, 150);
        }

        // Goalpost metallic ricochet
        for (const post of GOAL_POSTS) {
          const dx = puck.x - post.x;
          const dy = puck.y - post.y;
          const d = Math.hypot(dx, dy);
          const minD = puck.r + post.r;
          if (d > 0.001 && d < minD) {
            const nx = dx / d;
            const ny = dy / d;
            puck.x = post.x + nx * minD;
            puck.y = post.y + ny * minD;
            const vn = puck.vx * nx + puck.vy * ny;
            if (vn < 0) {
              puck.vx -= 1.88 * vn * nx;
              puck.vy -= 1.88 * vn * ny;
              playPostPing();
              shake = Math.min(8, shake + 4);
              spawnPopup(post.x, post.y - 14, '门柱!', '#f59e0b');
              for (let k = 0; k < 8; k++) {
                spawnParticle(post.x, post.y, (Math.random() - 0.5) * 180, (Math.random() - 0.5) * 180, 2.5, '#fef08a', 0.32);
              }
            }
          }
        }

        // Puck pickup or high-speed pad deflection
        if (puck.pickupCd <= 0 && phase === 'playing') {
          const pSpd = Math.hypot(puck.vx, puck.vy);
          for (const p of players) {
            if (p.stunTimer > 0 || p.stealCd > 0) continue;
            const bx = p.x + Math.cos(p.angle) * 21;
            const by = p.y + Math.sin(p.angle) * 21;
            const dBlade = dist(puck.x, puck.y, bx, by);
            const dBody = dist(puck.x, puck.y, p.x, p.y);
            if (dBlade < 22 || dBody < p.r + puck.r + 3) {
              // Heroic block on blazing slapshot from opponent
              if (pSpd > 560 && puck.lastTouch !== p.id) {
                const nx = (puck.x - p.x) / (dBody || 1);
                const ny = (puck.y - p.y) / (dBody || 1);
                puck.vx = nx * pSpd * 0.55 + p.vx * 0.35;
                puck.vy = ny * pSpd * 0.55 + p.vy * 0.35;
                puck.pickupCd = 0.14;
                puck.lastTouch = p.id;
                shake = Math.min(7, shake + 3.5);
                ctx.audio.sfx('rim');
                spawnPopup(p.x, p.y - 24, '神扑!', p.color);
                for (let k = 0; k < 10; k++) {
                  spawnParticle(puck.x, puck.y, (Math.random() - 0.5) * 160, (Math.random() - 0.5) * 160, 2.6, '#ffffff', 0.3);
                }
              } else {
                puck.owner = p;
                puck.lastTouch = p.id;
                ctx.audio.playTone(580, 0.035, 'triangle', 0.12, 420);
              }
              break;
            }
          }
        }
      }

      // Puck comet trail when moving fast
      const spd = Math.hypot(puck.vx, puck.vy);
      if (spd > 280) {
        puckTrail.push({ x: puck.x, y: puck.y, hot: puck.hot, alpha: 0.65 });
        if (puckTrail.length > 16) puckTrail.shift();
      }
      for (let i = puckTrail.length - 1; i >= 0; i--) {
        puckTrail[i].alpha -= dt * 3.2;
        if (puckTrail[i].alpha <= 0) puckTrail.splice(i, 1);
      }

      // Check goals!
      if (phase === 'playing') {
        if (puck.x < RX - puck.r * 0.65 && puck.y > GOAL_TOP && puck.y < GOAL_BOT) {
          puck.owner = null;
          scoreGoal(2);
        } else if (puck.x > RX + RW + puck.r * 0.65 && puck.y > GOAL_TOP && puck.y < GOAL_BOT) {
          puck.owner = null;
          scoreGoal(1);
        }
      }
    }

    function updateRune(dt) {
      if (phase !== 'playing') return;
      if (!rune) {
        runeCooldown -= dt;
        if (runeCooldown <= 0) {
          rune = {
            x: CX + (Math.random() - 0.5) * 140,
            y: CY + (Math.random() < 0.5 ? -135 : 135),
            r: 14,
            pulse: 0,
          };
          ctx.audio.playTone(740, 0.12, 'sine', 0.14, 1100);
        }
      } else {
        rune.pulse += dt * 4;
        for (const p of players) {
          if (dist(p.x, p.y, rune.x, rune.y) < p.r + rune.r) {
            p.buffTimer = 4.8;
            ctx.audio.sfx('coin');
            spawnPopup(p.x, p.y - 26, '❄ 极光加速!', '#0284c7');
            for (let k = 0; k < 14; k++) {
              spawnParticle(rune.x, rune.y, (Math.random() - 0.5) * 160, (Math.random() - 0.5) * 160, 3, '#38bdf8', 0.45);
            }
            rune = null;
            runeCooldown = 16;
            break;
          }
        }
      }
    }

    function update(dt) {
      time += dt;
      shake = Math.max(0, shake - dt * 24);
      netRipple[0] = Math.max(0, netRipple[0] - dt * 1.4);
      netRipple[1] = Math.max(0, netRipple[1] - dt * 1.4);

      // Ambient drifting snow
      for (const s of snowflakes) {
        s.y += s.vy * dt;
        s.x += Math.sin(time * 0.9 + s.phase) * s.drift * dt;
        if (s.y > VH + 6) { s.y = -6; s.x = Math.random() * VW; }
        if (s.x < -6) s.x = VW + 6;
        if (s.x > VW + 6) s.x = -6;
      }

      if (hitstop > 0) {
        hitstop -= dt;
        return;
      }

      if (phase === 'faceoff') {
        faceoffTimer -= dt;
        puck.dropZ = Math.max(0, (faceoffTimer / 0.72) * 34);
        if (faceoffTimer <= 0) {
          phase = 'playing';
          puck.dropZ = 0;
          ctx.audio.playTone(660, 0.16, 'triangle', 0.24, 880);
          spawnPopup(CX, CY - 24, '开球!', '#0369a1');
        }
      } else if (phase === 'playing') {
        updatePlayer(players[0], dt);
        updatePlayer(players[1], dt);
        resolvePlayerCollision();
        updatePuck(dt);
        updateRune(dt);

        if (!overtime) {
          clock = Math.max(0, clock - dt);
          const sec = Math.ceil(clock);
          if (sec <= 10 && sec > 0 && sec < lastTickSec) {
            lastTickSec = sec;
            ctx.audio.playTone(sec <= 3 ? 880 : 620, 0.06, 'sine', 0.16);
          }
          if (clock <= 0) {
            if (scores[0] === scores[1]) {
              overtime = true;
              ctx.audio.sfx('bell');
              spawnPopup(CX, CY - 40, '⚡ 金球加时赛!', '#dc2626');
              updateHudText();
            } else {
              finishMatch(scores[0] > scores[1] ? 1 : 2);
            }
          } else if (Math.floor(clock * 2) !== Math.floor((clock + dt) * 2)) {
            updateHudText();
          }
        }
      } else if (phase === 'goal') {
        goalTimer -= dt;
        // Let puck settle inside net & skaters coast
        for (const p of players) {
          p.vx *= Math.exp(-3 * dt);
          p.vy *= Math.exp(-3 * dt);
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          collideRinkBounds(p, 0.4, false);
        }
        puck.vx *= Math.exp(-5 * dt);
        puck.vy *= Math.exp(-5 * dt);
        puck.x += puck.vx * dt;
        puck.y += puck.vy * dt;
        collideRinkBounds(puck, 0.3, true);

        if (goalTimer <= 0) {
          setupFaceoff(true);
          updateHudText();
        }
      }

      // Particles & popups
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.exp(-3 * dt);
        pt.vy *= Math.exp(-3 * dt);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.life -= dt;
        pop.y -= 26 * dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }
    }

    // Nordic Minimalist Snow & Ice Illustration Rendering
    function drawNordicTree(x, y, s) {
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      // Soft shadow on snow
      g.fillStyle = 'rgba(3, 105, 161, 0.12)';
      g.beginPath();
      g.ellipse(4, 16, 18, 6, 0, 0, Math.PI * 2);
      g.fill();
      // Layered Scandinavian pine
      const tiers = [
        { y: 12, w: 18, h: 20, col: '#0c4a6e' },
        { y: 0, w: 14, h: 18, col: '#0369a1' },
        { y: -11, w: 10, h: 15, col: '#0284c7' },
      ];
      for (const t of tiers) {
        g.fillStyle = t.col;
        g.beginPath();
        g.moveTo(0, t.y - t.h);
        g.lineTo(-t.w, t.y);
        g.lineTo(t.w, t.y);
        g.closePath();
        g.fill();
        // Snow cap on tip
        g.fillStyle = '#f0f9ff';
        g.beginPath();
        g.moveTo(0, t.y - t.h);
        g.lineTo(-t.w * 0.42, t.y - t.h * 0.55);
        g.lineTo(t.w * 0.42, t.y - t.h * 0.55);
        g.closePath();
        g.fill();
      }
      g.restore();
    }

    function drawSnowflakeCrest(x, y, radius) {
      g.save();
      g.translate(x, y);
      g.strokeStyle = 'rgba(3, 105, 161, 0.24)';
      g.lineWidth = 2.4;
      for (let i = 0; i < 6; i++) {
        g.rotate(Math.PI / 3);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -radius);
        g.moveTo(0, -radius * 0.62);
        g.lineTo(-7, -radius * 0.8);
        g.moveTo(0, -radius * 0.62);
        g.lineTo(7, -radius * 0.8);
        g.stroke();
      }
      g.restore();
    }

    function drawGoalCage(isLeft) {
      const gx = isLeft ? RX : RX + RW;
      const dir = isLeft ? -1 : 1;
      const rip = netRipple[isLeft ? 0 : 1];
      const wobble = rip > 0 ? Math.sin(time * 38) * rip * 6 : 0;

      g.save();
      // Ice shadow inside goal
      g.fillStyle = 'rgba(3, 105, 161, 0.1)';
      g.beginPath();
      g.roundRect(isLeft ? gx - GOAL_DEPTH : gx, GOAL_TOP, GOAL_DEPTH, GOAL_H, 8);
      g.fill();

      // Goal netting mesh
      g.strokeStyle = 'rgba(148, 163, 184, 0.72)';
      g.lineWidth = 1.4;
      const backX = gx + dir * (GOAL_DEPTH + wobble);
      for (let y = GOAL_TOP + 10; y < GOAL_BOT; y += 12) {
        g.beginPath();
        g.moveTo(gx, y);
        g.lineTo(backX, y + wobble * 0.3);
        g.stroke();
      }
      for (let k = 1; k <= 3; k++) {
        const nx = gx + dir * (GOAL_DEPTH * (k / 3.4) + wobble * (k / 3));
        g.beginPath();
        g.moveTo(nx, GOAL_TOP + 4);
        g.lineTo(nx, GOAL_BOT - 4);
        g.stroke();
      }

      // Vermilion red steel frame
      g.strokeStyle = '#dc2626';
      g.lineWidth = 5;
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(gx, GOAL_TOP);
      g.lineTo(backX, GOAL_TOP + 8);
      g.lineTo(backX, GOAL_BOT - 8);
      g.lineTo(gx, GOAL_BOT);
      g.stroke();

      // Iron goalposts
      for (const py of [GOAL_TOP, GOAL_BOT]) {
        g.fillStyle = '#dc2626';
        g.beginPath();
        g.arc(gx, py, 6.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fef2f2';
        g.beginPath();
        g.arc(gx - 1.5, py - 1.5, 2.2, 0, Math.PI * 2);
        g.fill();
      }

      // Red goal lamp behind net
      const lampOn = phase === 'goal' && ((isLeft && goalScorer === 2) || (!isLeft && goalScorer === 1));
      const lx = gx + dir * (GOAL_DEPTH + 14);
      if (lampOn) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 24);
        g.fillStyle = `rgba(220, 38, 38, ${0.42 * pulse})`;
        g.beginPath();
        g.arc(lx, CY, 26, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = lampOn ? '#ef4444' : '#94a3b8';
      g.beginPath();
      g.arc(lx, CY, 6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawRink() {
      // Soft snowdrift shadow under rink
      g.fillStyle = 'rgba(3, 105, 161, 0.14)';
      g.beginPath();
      g.roundRect(RX - 10, RY - 6, RW + 20, RH + 20, CR + 8);
      g.fill();

      // Nordic birch/frost outer dasher boards
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.roundRect(RX - 8, RY - 8, RW + 16, RH + 16, CR + 6);
      g.fill();
      g.strokeStyle = '#0369a1';
      g.lineWidth = 4;
      g.stroke();

      // Ice surface clip
      g.save();
      g.beginPath();
      g.roundRect(RX, RY, RW, RH, CR);
      g.clip();

      // Watercolor glacial ice gradient
      const iceGrad = g.createRadialGradient(CX, CY, 40, CX, CY, RW * 0.65);
      iceGrad.addColorStop(0, '#f8fdff');
      iceGrad.addColorStop(0.65, '#e0f2fe');
      iceGrad.addColorStop(1, '#cdeafe');
      g.fillStyle = iceGrad;
      g.fillRect(RX, RY, RW, RH);

      // Subtle diagonal watercolor ice sheen bands
      g.fillStyle = 'rgba(255, 255, 255, 0.36)';
      g.beginPath();
      g.moveTo(RX + 120, RY);
      g.lineTo(RX + 240, RY);
      g.lineTo(RX + 80, RY + RH);
      g.lineTo(RX - 40, RY + RH);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(RX + 540, RY);
      g.lineTo(RX + 620, RY);
      g.lineTo(RX + 460, RY + RH);
      g.lineTo(RX + 380, RY + RH);
      g.closePath();
      g.fill();

      // Rink lines under the glaze
      // Blue attacking zone lines
      g.fillStyle = 'rgba(3, 105, 161, 0.28)';
      g.fillRect(CX - 145, RY, 6, RH);
      g.fillRect(CX + 139, RY, 6, RH);

      // Center vermilion red line (dashed Nordic style)
      g.fillStyle = 'rgba(220, 38, 38, 0.42)';
      g.fillRect(CX - 3, RY, 6, RH);

      // Goal lines
      g.fillStyle = 'rgba(220, 38, 38, 0.32)';
      g.fillRect(RX + 2, RY, 2.5, RH);
      g.fillRect(RX + RW - 4.5, RY, 2.5, RH);

      // Center face-off circle & Nordic snowflake emblem
      g.strokeStyle = 'rgba(3, 105, 161, 0.34)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(CX, CY, 68, 0, Math.PI * 2);
      g.stroke();
      drawSnowflakeCrest(CX, CY, 46);
      g.fillStyle = '#0369a1';
      g.beginPath();
      g.arc(CX, CY, 6, 0, Math.PI * 2);
      g.fill();

      // 4 Zone face-off circles
      const spots = [
        [RX + 150, CY - 125], [RX + 150, CY + 125],
        [RX + RW - 150, CY - 125], [RX + RW - 150, CY + 125],
      ];
      for (const [sx, sy] of spots) {
        g.strokeStyle = 'rgba(220, 38, 38, 0.24)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(sx, sy, 44, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(220, 38, 38, 0.48)';
        g.beginPath();
        g.arc(sx, sy, 4.5, 0, Math.PI * 2);
        g.fill();
      }

      // Translucent glacial blue goal creases
      g.fillStyle = 'rgba(3, 105, 161, 0.16)';
      g.strokeStyle = 'rgba(220, 38, 38, 0.48)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(RX, CY, 66, -Math.PI * 0.5, Math.PI * 0.5);
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(RX + RW, CY, 66, Math.PI * 0.5, Math.PI * 1.5);
      g.fill();
      g.stroke();

      // Dynamic skate-blade etch marks on ice
      g.lineWidth = 1.6;
      for (const m of iceMarks) {
        g.strokeStyle = `rgba(255, 255, 255, ${m.alpha})`;
        g.beginPath();
        g.moveTo(m.x1, m.y1);
        g.lineTo(m.x2, m.y2);
        g.stroke();
      }

      g.restore();

      // Inner rink rim highlight
      g.strokeStyle = 'rgba(3, 105, 161, 0.32)';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(RX, RY, RW, RH, CR);
      g.stroke();

      drawGoalCage(true);
      drawGoalCage(false);
    }

    function drawRune() {
      if (!rune) return;
      const bob = Math.sin(rune.pulse) * 3;
      g.save();
      g.translate(rune.x, rune.y + bob);
      g.fillStyle = 'rgba(56, 189, 248, 0.25)';
      g.beginPath();
      g.arc(0, 0, 20 + Math.sin(rune.pulse * 1.5) * 3, 0, Math.PI * 2);
      g.fill();
      g.rotate(time * 1.1);
      g.strokeStyle = '#0369a1';
      g.fillStyle = '#ffffff';
      g.lineWidth = 2.5;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const r = i % 2 === 0 ? 13 : 6;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }

    function drawPlayer(p) {
      const keyPfx = p.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.5, 200) : p.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.5, 200) : p.y;
      g.save();
      g.translate(vx, vy);

      // Ice shadow
      g.fillStyle = 'rgba(3, 105, 161, 0.2)';
      g.beginPath();
      g.ellipse(2, 5, p.r * 0.95, p.r * 0.72, 0, 0, Math.PI * 2);
      g.fill();

      // Buff aurora ring
      if (p.buffTimer > 0) {
        g.strokeStyle = 'rgba(2, 132, 199, 0.65)';
        g.lineWidth = 3;
        g.setLineDash([6, 4]);
        g.beginPath();
        g.arc(0, 0, p.r + 7, time * 4, time * 4 + Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }

      // Slapshot charge arc
      if (p.charging) {
        g.strokeStyle = p.charge > 0.65 ? '#dc2626' : '#0284c7';
        g.lineWidth = 4.5;
        g.beginPath();
        g.arc(0, 0, p.r + 9, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * p.charge);
        g.stroke();
      }

      // Dash cooldown mini arc if recovering
      if (p.dashCd > 0 && !p.charging) {
        const frac = 1 - p.dashCd / 0.85;
        g.strokeStyle = 'rgba(3, 105, 161, 0.28)';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(0, 0, p.r + 5, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
        g.stroke();
      }

      // Rotate for facing direction + stun wobble
      const wob = p.stunTimer > 0 ? Math.sin(time * 42) * 0.35 : 0;
      g.rotate(p.angle + wob);

      // Animated skates kicking
      const kick = Math.sin(p.stride) * 4.5;
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.roundRect(-8 + kick, -14, 11, 5, 2);
      g.roundRect(-8 - kick, 9, 11, 5, 2);
      g.fill();

      // Birch wooden hockey stick (pulls back during charge, whips on shot)
      const stickPull = p.charging ? -p.charge * 0.72 : (p.swingAnim > 0 ? 0.55 : 0);
      g.save();
      g.rotate(stickPull);
      g.strokeStyle = '#92400e';
      g.lineWidth = 3.6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(4, 10);
      g.lineTo(24, 6);
      g.stroke();
      // Taped curved stick blade
      g.strokeStyle = p.color;
      g.lineWidth = 4.4;
      g.beginPath();
      g.moveTo(23, 6);
      g.lineTo(27, -4);
      g.stroke();
      g.restore();

      // Nordic sweater shoulders/torso
      g.fillStyle = p.color;
      g.beginPath();
      g.ellipse(0, 0, 14, 17, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2.5;
      g.stroke();

      // Crisp Scandinavian chest stripe
      g.strokeStyle = p.trim;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-4, -14);
      g.lineTo(-4, 14);
      g.stroke();

      // Helmet / wool cap & visor
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(3, 0, 8.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(1.5, 0, 7.6, Math.PI * 0.45, Math.PI * 1.55);
      g.fill();
      // Pom-pom dot
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.arc(-4.5, 0, 2.5, 0, Math.PI * 2);
      g.fill();

      g.restore();

      // Floating compact tag / stun stars
      g.save();
      g.textAlign = 'center';
      if (p.stunTimer > 0) {
        g.fillStyle = '#f59e0b';
        g.font = 'bold 12px system-ui, sans-serif';
        g.fillText('★ 眩晕 ★', vx, vy - 25);
      } else {
        g.fillStyle = p.color;
        g.font = '900 10px monospace';
        g.fillText(`P${p.id}`, vx, vy - 24);
      }
      g.restore();
    }

    function drawPuck() {
      const px = ctx.smoothNet ? ctx.smoothNet('ball_x', puck.x, 13.5, 220) : puck.x;
      const pyBase = ctx.smoothNet ? ctx.smoothNet('ball_y', puck.y, 13.5, 220) : puck.y;
      // Comet trail
      for (const tr of puckTrail) {
        g.fillStyle = tr.hot > 0.4
          ? `rgba(220, 38, 38, ${tr.alpha * 0.55})`
          : `rgba(3, 105, 161, ${tr.alpha * 0.35})`;
        g.beginPath();
        g.arc(tr.x, tr.y, puck.r * (0.45 + tr.alpha * 0.55), 0, Math.PI * 2);
        g.fill();
      }

      // Shadow
      g.fillStyle = 'rgba(15, 23, 42, 0.24)';
      g.beginPath();
      g.ellipse(px + 2, pyBase + 3, puck.r, puck.r * 0.78, 0, 0, Math.PI * 2);
      g.fill();

      const py = pyBase - puck.dropZ;
      if (puck.hot > 0.4) {
        g.fillStyle = `rgba(220, 38, 38, ${puck.hot * 0.45})`;
        g.beginPath();
        g.arc(px, py, puck.r + 5, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#0f172a';
      g.beginPath();
      g.arc(px, py, puck.r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#e0f2fe';
      g.lineWidth = 1.6;
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath();
      g.arc(px - 2.5, py - 2.5, 2.6, 0, Math.PI * 2);
      g.fill();
    }

    function drawHUD() {
      const h = view.hudH;
      // Clean Nordic frost header bar
      g.fillStyle = '#f8fafc';
      g.fillRect(0, 0, W, h);
      g.fillStyle = '#0369a1';
      g.fillRect(0, h - 2.5, W, 2.5);

      const pillW = clamp(W * 0.28, 125, 230);
      const pillH = h - 14;
      const py = 6;

      // P1 Red Nordic pill
      g.fillStyle = '#dc2626';
      g.beginPath();
      g.roundRect(12, py, pillW, pillH, 8);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = 'bold 13px system-ui, sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText('P1 红狐', 24, py + pillH * 0.5);
      g.font = '900 22px monospace';
      g.textAlign = 'right';
      g.fillText(String(scores[0]), 12 + pillW - 14, py + pillH * 0.52);

      // P2 Fjord Blue Nordic pill
      const p2x = W - pillW - 12;
      g.fillStyle = '#0369a1';
      g.beginPath();
      g.roundRect(p2x, py, pillW, pillH, 8);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = '900 22px monospace';
      g.textAlign = 'left';
      g.fillText(String(scores[1]), p2x + 14, py + pillH * 0.52);
      g.font = 'bold 13px system-ui, sans-serif';
      g.textAlign = 'right';
      g.fillText('冰熊 P2', p2x + pillW - 12, py + pillH * 0.5);

      // Center Clock / Overtime badge
      const urgent = !overtime && clock <= 10 && phase === 'playing';
      const secTotal = Math.ceil(clock);
      const mm = Math.floor(secTotal / 60);
      const ss = String(secTotal % 60).padStart(2, '0');
      g.textAlign = 'center';
      g.fillStyle = overtime || urgent ? '#dc2626' : '#0c4a6e';
      g.font = '900 20px monospace';
      g.fillText(overtime ? '⚡ 金球加时' : `${mm}:${ss}`, W * 0.5, h * 0.4);
      g.fillStyle = '#64748b';
      g.font = 'bold 10px monospace';
      g.fillText(`ARCTIC CUP  ${seriesWins[0]} : ${seriesWins[1]}`, W * 0.5, h * 0.76);
    }

    function drawOverlay() {
      if (phase === 'goal') {
        const col = goalScorer === 1 ? '#dc2626' : '#0369a1';
        const label = goalScorer === 1 ? 'GOAL! P1 红狐破门!' : 'GOAL! P2 冰熊破门!';
        const bw = clamp(W * 0.58, 280, 420);
        const bh = 84;
        const bx = (W - bw) * 0.5;
        const by = view.hudH + (H - view.hudH) * 0.22;
        g.fillStyle = 'rgba(248, 250, 252, 0.94)';
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 14);
        g.fill();
        g.strokeStyle = col;
        g.lineWidth = 4;
        g.stroke();
        g.fillStyle = col;
        g.font = '900 26px system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(label, W * 0.5, by + 34);
        g.fillStyle = '#334155';
        g.font = 'bold 15px monospace';
        g.fillText(`${scores[0]}  —  ${scores[1]}`, W * 0.5, by + 64);
        return;
      }

      if (phase !== 'title' && phase !== 'over') return;

      g.fillStyle = 'rgba(12, 74, 110, 0.46)';
      g.fillRect(0, view.hudH, W, H - view.hudH);

      const bw = clamp(W * 0.72, 310, 490);
      const bh = phase === 'title' ? 244 : 250;
      const bx = (W - bw) * 0.5;
      const by = view.hudH + (H - view.hudH - bh) * 0.5;

      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.roundRect(bx, by, bw, bh, 16);
      g.fill();
      g.strokeStyle = '#0369a1';
      g.lineWidth = 3.5;
      g.stroke();

      g.textAlign = 'center';
      g.textBaseline = 'middle';

      if (phase === 'title') {
        g.fillStyle = '#0c4a6e';
        g.font = '900 26px system-ui, sans-serif';
        g.fillText('🏒 双人极地冰球大战', W * 0.5, by + 44);
        g.fillStyle = '#475569';
        g.font = '13px system-ui, sans-serif';
        g.fillText('低摩擦冰面惯性滑行 · 按住蓄力爆射 · 无球冲刺贴身断球', W * 0.5, by + 78);

        g.fillStyle = '#dc2626';
        g.font = 'bold 14px system-ui, sans-serif';
        g.fillText('P1 红狐：WASD 滑行 + F 蓄力抽射 / 无球冲撞', W * 0.5, by + 116);
        g.fillStyle = '#0369a1';
        g.fillText('P2 冰熊：IJKL 滑行 + O/回车 蓄力抽射 / 无球冲撞', W * 0.5, by + 144);

        g.fillStyle = '#0369a1';
        g.beginPath();
        g.roundRect(W * 0.5 - 110, by + 178, 220, 40, 10);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = 'bold 15px system-ui, sans-serif';
        g.fillText('点击 / 按 F 或 O 开球！', W * 0.5, by + 198);
      } else {
        const winCol = winner === 1 ? '#dc2626' : '#0369a1';
        const winTitle = winner === 1 ? '🏆 P1 红狐队 夺冠!' : '🏆 P2 冰熊队 夺冠!';
        g.fillStyle = winCol;
        g.font = '900 28px system-ui, sans-serif';
        g.fillText(winTitle, W * 0.5, by + 48);

        g.fillStyle = '#0c4a6e';
        g.font = '900 26px monospace';
        g.fillText(`${scores[0]}  :  ${scores[1]}`, W * 0.5, by + 92);

        g.fillStyle = '#475569';
        g.font = '13px system-ui, sans-serif';
        g.fillText(`射门数 ${stats.shots[0]} vs ${stats.shots[1]}   ·   冲撞断球 ${stats.checks[0]} vs ${stats.checks[1]}`, W * 0.5, by + 130);
        g.fillText(`大比分 ${seriesWins[0]} : ${seriesWins[1]}${overtime ? ' （金球绝杀!）' : ''}`, W * 0.5, by + 154);

        g.fillStyle = '#dc2626';
        g.beginPath();
        g.roundRect(W * 0.5 - 112, by + 184, 224, 40, 10);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = 'bold 15px system-ui, sans-serif';
        g.fillText('再来一局 (点击 / F / O)', W * 0.5, by + 204);
      }
    }

    function render() {
      // Soft Nordic Arctic watercolor snowfield background
      const bg = g.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#e0f2fe');
      bg.addColorStop(0.5, '#dbeafe');
      bg.addColorStop(1, '#bae6fd');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // World space
      g.save();
      const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      g.translate(view.ox + sx, view.oy + sy);
      g.scale(view.scale, view.scale);

      // Minimalist distant watercolor snow mounds
      g.fillStyle = 'rgba(255, 255, 255, 0.55)';
      g.beginPath();
      g.ellipse(80, 290, 95, 190, 0, 0, Math.PI * 2);
      g.ellipse(920, 290, 95, 190, 0, 0, Math.PI * 2);
      g.fill();

      for (const tr of nordicTrees) drawNordicTree(tr.x, tr.y, tr.s);

      drawRink();
      drawRune();

      // Particles
      for (const pt of particles) {
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.fillStyle = pt.color;
        g.beginPath();
        g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      drawPuck();
      drawPlayer(players[0]);
      drawPlayer(players[1]);

      // Floating callouts
      for (const pop of popups) {
        g.save();
        g.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        g.font = '900 16px system-ui, sans-serif';
        g.textAlign = 'center';
        g.strokeStyle = '#ffffff';
        g.lineWidth = 3.5;
        g.strokeText(pop.text, pop.x, pop.y);
        g.fillStyle = pop.color;
        g.fillText(pop.text, pop.x, pop.y);
        g.restore();
      }

      // Gentle falling Nordic snowflakes
      g.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (const sf of snowflakes) {
        g.beginPath();
        g.arc(sf.x, sf.y, sf.r, 0, Math.PI * 2);
        g.fill();
      }

      g.restore();

      drawHUD();
      drawOverlay();
    }

    computeView();
    resetMatch(false);

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetMatch(true);
      },
    };
  },
};
