// p125 - 双人冰川绳结求生 (Glacier Rope Climbers)
// Visual Style: Nordic aurora watercolor ice cliff (北欧极光水彩冰壁)
// Palette: ['#0d1b2a', '#34d399', '#a78bfa', '#bae6fd', '#f97316', '#ec4899']
// Core mechanic: Real pendulum climbing rope links both players!
// One plants their ice-axe anchor (F/O) on an ice ledge while the other swings across crevasses,
// reels up (W/I), and launches onto higher ledges while dodging falling icicles to reach the Summit!

export default {
  id: 'p125',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const LW = 1280;
    const LH = 720;
    const TAU = Math.PI * 2;
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
    const font = (px, w = 800) => `${w} ${Math.max(10, Math.round(px))}px ${FONT}`;

    const PAL = {
      skyTop: '#081221',
      skyBot: '#152d48',
      aurora1: 'rgba(52,211,153,0.34)',
      aurora2: 'rgba(167,139,250,0.28)',
      cliffDark: '#16324f',
      cliffMid: '#244e73',
      iceLight: '#bae6fd',
      snow: '#f8fafc',
      rope: '#fde68a',
      p1: '#f97316',
      p2: '#ec4899',
      gold: '#facc15',
      danger: '#fb7185',
    };

    const sm = (k, v, ms = 18, rst = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getTargetAltitude() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (cfg && cfg.targetScore > 0) return Math.max(400, Math.round(cfg.targetScore * 100));
      return 1000;
    }

    function rr(g, x, y, w, h, r) {
      const k = Math.min(r, w * 0.5, h * 0.5);
      g.beginPath();
      g.moveTo(x + k, y);
      g.lineTo(x + w - k, y);
      g.quadraticCurveTo(x + w, y, x + w, y + k);
      g.lineTo(x + w, y + h - k);
      g.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
      g.lineTo(x + k, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - k);
      g.lineTo(x, y + k);
      g.quadraticCurveTo(x, y, x + k, y);
      g.closePath();
    }

    const ROPE_LEN = 200;
    const PIX_PER_M = 2.4;
    const BASE_Y = 600;

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function playAxe() {
      ctx.audio.playTone(980, 0.08, 'triangle', 0.18, 520);
      ctx.audio.playNoise(0.05, 0.18, 2200, 7500);
    }
    function playJump() {
      ctx.audio.playTone(300, 0.12, 'sine', 0.14, 520);
    }
    function playIcicleBreak() {
      ctx.audio.playNoise(0.14, 0.25, 2000, 8800);
      ctx.audio.playTone(820, 0.12, 'sawtooth', 0.14, 340);
    }
    function playFlag() {
      ctx.audio.playTone(587.33, 0.12, 'triangle', 0.18, 880);
    }
    function playSummit() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.28, 'triangle', 0.18), i * 110);
      });
    }

    function addCallout(text, x, y, color) {
      S.callouts.push({ text, x, y, color, life: 1.1, max: 1.1 });
      if (S.callouts.length > 7) S.callouts.shift();
    }
    function addIceChips(x, y, col = PAL.iceLight, n = 10) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = 70 + Math.random() * 170;
        S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, col, sz: 3 + Math.random() * 4, life: 0.55 + Math.random() * 0.3, max: 0.85 });
      }
      if (S.particles.length > 160) S.particles.splice(0, S.particles.length - 160);
    }

    function buildCliff(targetAlt) {
      const topY = BASE_Y - targetAlt * PIX_PER_M;
      const ledges = [];
      const flags = [];
      // Starting broad base glacier shelf
      ledges.push({ x: 340, y: BASE_Y, w: 600, h: 28, isBase: true });

      let y = BASE_Y - 115;
      let side = -1;
      while (y > topY + 110) {
        side = -side;
        const w = 150 + Math.random() * 105;
        const center = side < 0 ? (310 + Math.random() * 240) : (640 + Math.random() * 260);
        const x = clamp(center - w * 0.5, 190, LW - 190 - w);
        ledges.push({ x, y, w, h: 22 });

        // Occasional companion central ice crag for creative swing-belay routes
        if (Math.random() < 0.35) {
          const w2 = 115 + Math.random() * 55;
          const x2 = clamp((side < 0 ? 790 : 320) + (Math.random() - 0.5) * 140, 210, LW - 210 - w2);
          ledges.push({ x: x2, y: y - 24, w: w2, h: 20 });
        }
        if (Math.random() < 0.52) {
          flags.push({ x: x + w * 0.5, y: y - 26, taken: false });
        }
        y -= 108 + Math.random() * 34;
      }

      // Summit plateau
      ledges.push({ x: 380, y: topY, w: 520, h: 30, isSummit: true });
      return { ledges, flags, topY };
    }

    function makeClimber(id, x, y) {
      return {
        id,
        x,
        y,
        vx: 0,
        vy: 0,
        anchored: false,
        grounded: true,
        hitStun: 0,
        facing: id === 1 ? 1 : -1,
      };
    }

    function resetMatch() {
      const targetAlt = getTargetAltitude();
      const cliff = buildCliff(targetAlt);
      held.clear();
      S = {
        phase: 'play',
        won: false,
        time: 0,
        overT: 0,
        shake: 0,
        targetAlt,
        topY: cliff.topY,
        ledges: cliff.ledges,
        flags: cliff.flags,
        camY: BASE_Y - 560,
        hearts: 3,
        maxHearts: 3,
        maxAltReached: 0,
        score: 0,
        flagsGot: 0,
        p1: makeClimber(1, 560, BASE_Y - 18),
        p2: makeClimber(2, 700, BASE_Y - 18),
        icicles: [],
        icicleCd: 2.2,
        particles: [],
        callouts: [],
        bannerT: 2.4,
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const highestY = Math.min(S.p1.y, S.p2.y);
      const alt = clamp(Math.round((BASE_Y - highestY) / PIX_PER_M), 0, S.targetAlt);
      ctx.setHudInfo(`合作攀冰 · 海拔 ${alt}m/${S.targetAlt}m · 绳索生命 ${S.hearts}/${S.maxHearts} · 得分 ${Math.round(S.score)}`);
    }

    function canAnchor(p) {
      // Can plant ice-axe on any ledge OR within the sheer ice wall column [170..1110]
      if (p.grounded) return true;
      for (const l of S.ledges) {
        if (p.x >= l.x - 20 && p.x <= l.x + l.w + 20 && Math.abs(p.y - l.y) < 38) return true;
      }
      // Ice wall grip zones on left/right cliff ribs
      if (p.x < 245 || p.x > LW - 245) return true;
      return false;
    }

    function toggleAnchor(p) {
      if (p.hitStun > 0) return;
      if (p.anchored) {
        p.anchored = false;
        playJump();
        return;
      }
      if (canAnchor(p)) {
        p.anchored = true;
        p.vx = 0;
        p.vy = 0;
        playAxe();
        addIceChips(p.x, p.y - 6, PAL.iceLight, 10);
        addCallout(p.id === 1 ? 'P1 冰镐锚定!' : 'P2 冰镐锚定!', p.x, p.y - S.camY - 36, p.id === 1 ? PAL.p1 : PAL.p2);
      } else {
        // Mid-air upward ice-axe lunge when swinging near peak!
        if (Math.abs(p.vy) < 260) {
          p.vy = Math.min(p.vy, -360);
          playJump();
        }
      }
    }

    function updateClimber(p, other, left, right, up, down, h) {
      if (p.hitStun > 0) p.hitStun = Math.max(0, p.hitStun - h);

      if (p.anchored) {
        p.vx = 0;
        p.vy = 0;
        // Anchored belayer can subtly reel in partner if pressing Up!
        if (up && !other.anchored) {
          const dx = p.x - other.x;
          const dy = p.y - other.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d > 38) {
            other.vx += (dx / d) * 420 * h;
            other.vy += (dy / d) * 520 * h;
          }
        }
        return;
      }

      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      if (dir !== 0) p.facing = dir;

      if (p.grounded) {
        p.vx = lerp(p.vx, dir * 235, 11 * h);
        if (up && p.hitStun <= 0) {
          p.vy = -490;
          p.grounded = false;
          playJump();
        }
      } else {
        // Pendulum air pump + rope reel up/down!
        p.vx += dir * 420 * h;
        if (other.anchored) {
          const dx = other.x - p.x;
          const dy = other.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          if (up && d > 44) {
            p.vx += (dx / d) * 340 * h;
            p.vy += (dy / d) * 460 * h;
          } else if (down) {
            p.vy += 200 * h;
          }
        }
        p.vx *= Math.pow(0.88, h);
      }

      p.vy += 860 * h;
      const prevY = p.y;
      p.x += p.vx * h;
      p.y += p.vy * h;
      p.x = clamp(p.x, 180, LW - 180);

      // Ledge landing (one-way platforms from above so swinging upward passes cleanly through!)
      p.grounded = false;
      if (p.vy >= 0) {
        for (const l of S.ledges) {
          if (p.x + 14 > l.x && p.x - 14 < l.x + l.w && prevY + 18 <= l.y + 12 && p.y + 18 >= l.y) {
            p.y = l.y - 18;
            p.vy = 0;
            p.grounded = true;
            break;
          }
        }
      }
    }

    function solveRopeConstraint() {
      const a = S.p1;
      const b = S.p2;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= ROPE_LEN || dist < 0.001) return;

      const nx = dx / dist;
      const ny = dy / dist;
      const over = dist - ROPE_LEN;

      if (a.anchored && !b.anchored) {
        b.x -= nx * over;
        b.y -= ny * over;
        const rv = b.vx * nx + b.vy * ny;
        if (rv > 0) {
          b.vx -= rv * nx * 1.02;
          b.vy -= rv * ny * 1.02;
        }
      } else if (b.anchored && !a.anchored) {
        a.x += nx * over;
        a.y += ny * over;
        const rv = a.vx * (-nx) + a.vy * (-ny);
        if (rv > 0) {
          a.vx += rv * nx * 1.02;
          a.vy += rv * ny * 1.02;
        }
      } else if (!a.anchored && !b.anchored) {
        a.x += nx * over * 0.5;
        a.y += ny * over * 0.5;
        b.x -= nx * over * 0.5;
        b.y -= ny * over * 0.5;
        const relV = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (relV > 0) {
          a.vx += relV * nx * 0.5;
          a.vy += relV * ny * 0.5;
          b.vx -= relV * nx * 0.5;
          b.vy -= relV * ny * 0.5;
        }
      }
    }

    function recoverFall() {
      S.hearts -= 1;
      S.shake = 14;
      playIcicleBreak();
      if (S.hearts <= 0) {
        S.phase = 'over';
        S.won = false;
        S.overT = 0;
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('gameover');
        updateHud();
        return;
      }
      // Find nearest ledge above the fall line and rescue both climbers there
      let best = S.ledges[0];
      const targetY = S.camY + LH * 0.55;
      let bestDiff = Infinity;
      for (const l of S.ledges) {
        const diff = Math.abs(l.y - targetY);
        if (diff < bestDiff) { bestDiff = diff; best = l; }
      }
      S.p1.x = best.x + best.w * 0.35;
      S.p1.y = best.y - 18;
      S.p1.vx = 0; S.p1.vy = 0; S.p1.anchored = true; S.p1.grounded = true;
      S.p2.x = best.x + best.w * 0.65;
      S.p2.y = best.y - 18;
      S.p2.vx = 0; S.p2.vy = 0; S.p2.anchored = false; S.p2.grounded = true;
      addCallout(`冰绳自救! 剩余生命 ${S.hearts}`, LW * 0.5, LH * 0.45, PAL.danger);
      updateHud();
    }

    function step(h) {
      S.time += h;
      if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - h);
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 30 * h);

      for (let i = S.particles.length - 1; i >= 0; i--) {
        const pt = S.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vy += 420 * h;
        if (pt.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.callouts.length - 1; i >= 0; i--) {
        const co = S.callouts[i];
        co.life -= h;
        co.y -= 28 * h;
        if (co.life <= 0) S.callouts.splice(i, 1);
      }

      if (S.phase === 'over') {
        S.overT += h;
        return;
      }

      updateClimber(S.p1, S.p2, held.has('KeyA'), held.has('KeyD'), held.has('KeyW'), held.has('KeyS'), h);
      updateClimber(S.p2, S.p1, held.has('ArrowLeft') || held.has('KeyJ'), held.has('ArrowRight') || held.has('KeyL'), held.has('ArrowUp') || held.has('KeyI'), held.has('ArrowDown') || held.has('KeyK'), h);
      // Iterate rope constraint 3x for crisp non-stretchy pendulum feel
      for (let k = 0; k < 3; k++) solveRopeConstraint();

      // Falling icicles
      S.icicleCd -= h;
      if (S.icicleCd <= 0) {
        S.icicleCd = 1.65 + Math.random() * 1.4;
        const target = Math.random() < 0.5 ? S.p1 : S.p2;
        const ix = clamp(target.x + (Math.random() - 0.5) * 180, 200, LW - 200);
        S.icicles.push({ x: ix, y: S.camY + 45, vy: 0, warnT: 0.95, falling: false });
      }
      for (let i = S.icicles.length - 1; i >= 0; i--) {
        const ic = S.icicles[i];
        if (!ic.falling) {
          ic.warnT -= h;
          ic.y = S.camY + 62;
          if (ic.warnT <= 0) ic.falling = true;
        } else {
          ic.vy += 740 * h;
          ic.y += ic.vy * h;
          for (const p of [S.p1, S.p2]) {
            if (Math.hypot(p.x - ic.x, p.y - ic.y) < 26) {
              p.anchored = false;
              p.hitStun = 0.65;
              p.vy = 180;
              p.vx += (p.x < ic.x ? -1 : 1) * 160;
              S.shake = 10;
              playIcicleBreak();
              addIceChips(ic.x, ic.y, PAL.iceLight, 14);
              addCallout('冰锥砸脱锚点!', ic.x, ic.y - S.camY - 24, PAL.danger);
              S.icicles.splice(i, 1);
              break;
            }
          }
          if (S.icicles[i] && ic.y > S.camY + LH + 90) S.icicles.splice(i, 1);
        }
      }

      // Collectible alpine flags
      for (const fl of S.flags) {
        if (fl.taken) continue;
        if (Math.hypot(S.p1.x - fl.x, S.p1.y - fl.y) < 34 || Math.hypot(S.p2.x - fl.x, S.p2.y - fl.y) < 34) {
          fl.taken = true;
          S.flagsGot += 1;
          S.score += 120;
          playFlag();
          addCallout('插旗补给 +120', fl.x, fl.y - S.camY - 20, PAL.gold);
        }
      }

      // Camera follows midpoint upward smoothly
      const midY = (S.p1.y + S.p2.y) * 0.5;
      const desiredCam = midY - LH * 0.54;
      S.camY = lerp(S.camY, Math.min(BASE_Y - 560, desiredCam), 5.5 * h);

      // Altitude & Summit check
      const bestAlt = clamp(Math.round((BASE_Y - Math.min(S.p1.y, S.p2.y)) / PIX_PER_M), 0, S.targetAlt);
      if (bestAlt > S.maxAltReached) {
        S.score += (bestAlt - S.maxAltReached) * 1.5;
        S.maxAltReached = bestAlt;
      }

      // Both players dropped below bottom frost abyss!
      if (S.p1.y > S.camY + LH + 85 && S.p2.y > S.camY + LH + 85) {
        recoverFall();
        return;
      }

      // Summit reached when EITHER climber lands on summit plateau and the other is within 120px!
      if (S.p1.y <= S.topY + 24 && S.p2.y <= S.topY + 120) {
        S.phase = 'over';
        S.won = true;
        S.overT = 0;
        S.score += S.hearts * 300 + 500;
        playSummit();
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('won');
      } else if (S.p2.y <= S.topY + 24 && S.p1.y <= S.topY + 120) {
        S.phase = 'over';
        S.won = true;
        S.overT = 0;
        S.score += S.hearts * 300 + 500;
        playSummit();
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('won');
      } else {
        ctx.reportScore(Math.round(S.score));
      }
      updateHud();
    }

    function drawClimber(p, col, tag, camY) {
      const sx = sm(p.id === 1 ? 'c1_x' : 'c2_x', p.x, 18, 220);
      const sy = sm(p.id === 1 ? 'c1_y' : 'c2_y', p.y, 18, 220) - camY;
      c.save();
      c.translate(sx, sy);

      // Anchor piton glow
      if (p.anchored) {
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, 26 + Math.sin(S.time * 8) * 2, 0, TAU);
        c.stroke();
      }

      // Parka body
      c.fillStyle = col;
      rr(c, -12, -14, 24, 26, 7);
      c.fill();
      c.strokeStyle = '#0f172a';
      c.lineWidth = 2.5;
      c.stroke();

      // Hood & goggles
      c.fillStyle = PAL.snow;
      c.beginPath();
      c.arc(0, -18, 10, 0, TAU);
      c.fill();
      c.fillStyle = '#0f172a';
      c.fillRect(p.facing > 0 ? 1 : -9, -21, 8, 5);

      // Ice axe in hand
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(p.facing * 10, -4);
      c.lineTo(p.facing * 22, -20);
      c.moveTo(p.facing * 16, -24);
      c.lineTo(p.facing * 28, -16);
      c.stroke();

      // Label
      c.fillStyle = PAL.snow;
      c.font = font(12, 900);
      c.textAlign = 'center';
      c.fillText(p.anchored ? `${tag}⚓` : tag, 0, -34);
      c.restore();
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = PAL.skyTop;
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      if (S.shake > 0.1) {
        c.translate(Math.sin(S.time * 83) * S.shake, Math.cos(S.time * 67) * S.shake);
      }

      const camY = sm('cam_y', S.camY, 16, 260);

      // Nordic twilight sky gradient
      const sg = c.createLinearGradient(0, 0, 0, LH);
      sg.addColorStop(0, PAL.skyTop);
      sg.addColorStop(1, PAL.skyBot);
      c.fillStyle = sg;
      c.fillRect(0, 0, LW, LH);

      // Flowing watercolor Aurora Borealis ribbons
      for (let band = 0; band < 3; band++) {
        c.save();
        c.fillStyle = band % 2 === 0 ? PAL.aurora1 : PAL.aurora2;
        c.beginPath();
        c.moveTo(0, 120 + band * 70);
        for (let x = 0; x <= LW; x += 64) {
          const y = 110 + band * 68 + Math.sin(x * 0.006 + S.time * (0.7 + band * 0.25) + band) * 44;
          c.lineTo(x, y);
        }
        c.lineTo(LW, 260 + band * 70);
        c.lineTo(0, 260 + band * 70);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Flanking Glacier Cliff Walls (climbable ice-axe grip walls!)
      c.fillStyle = PAL.cliffDark;
      c.fillRect(0, 0, 175, LH);
      c.fillRect(LW - 175, 0, 175, LH);
      c.fillStyle = PAL.cliffMid;
      c.fillRect(150, 0, 28, LH);
      c.fillRect(LW - 178, 0, 28, LH);

      // Translucent glacier center ice-face shimmer
      c.fillStyle = 'rgba(186,230,253,0.06)';
      c.fillRect(178, 0, LW - 356, LH);

      // Ice Ledges
      for (const l of S.ledges) {
        const ly = l.y - camY;
        if (ly < -60 || ly > LH + 60) continue;
        c.fillStyle = l.isSummit ? '#38bdf8' : '#0369a1';
        rr(c, l.x, ly, l.w, l.h, 8);
        c.fill();
        // Snow cap
        c.fillStyle = PAL.snow;
        rr(c, l.x - 2, ly - 3, l.w + 4, 10, 5);
        c.fill();
        // Hanging icicle teeth under ledge
        c.fillStyle = PAL.iceLight;
        for (let ix = l.x + 14; ix < l.x + l.w - 14; ix += 26) {
          c.beginPath();
          c.moveTo(ix, ly + l.h - 2);
          c.lineTo(ix + 5, ly + l.h + 10);
          c.lineTo(ix + 10, ly + l.h - 2);
          c.closePath();
          c.fill();
        }
        if (l.isSummit) {
          // Summit Pole & Golden Pennant
          const fx = l.x + l.w * 0.5;
          c.strokeStyle = PAL.gold;
          c.lineWidth = 5;
          c.beginPath(); c.moveTo(fx, ly); c.lineTo(fx, ly - 88); c.stroke();
          c.fillStyle = PAL.gold;
          c.beginPath();
          c.moveTo(fx, ly - 88);
          c.lineTo(fx + 62, ly - 70 + Math.sin(S.time * 7) * 5);
          c.lineTo(fx, ly - 50);
          c.closePath();
          c.fill();
          c.fillStyle = PAL.snow;
          c.font = font(18, 900);
          c.textAlign = 'center';
          c.fillText('★ 冰川峰顶 ★', fx, ly - 98);
        }
      }

      // Collectible Flags
      for (const fl of S.flags) {
        if (fl.taken) continue;
        const fy = fl.y - camY;
        if (fy < -40 || fy > LH + 40) continue;
        c.strokeStyle = PAL.snow;
        c.lineWidth = 3;
        c.beginPath(); c.moveTo(fl.x, fy + 24); c.lineTo(fl.x, fy - 12); c.stroke();
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.moveTo(fl.x, fy - 12); c.lineTo(fl.x + 24, fy - 4); c.lineTo(fl.x, fy + 5);
        c.closePath(); c.fill();
      }

      // Connecting Climbing Rope (catenary sag when slack, taut glowing gold under tension!)
      const x1 = sm('c1_x', S.p1.x, 18, 220);
      const y1 = sm('c1_y', S.p1.y, 18, 220) - camY;
      const x2 = sm('c2_x', S.p2.x, 18, 220);
      const y2 = sm('c2_y', S.p2.y, 18, 220) - camY;
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const slack = Math.max(0, ROPE_LEN - dist) * 0.35;
      c.save();
      c.strokeStyle = dist > ROPE_LEN * 0.92 ? PAL.gold : PAL.rope;
      c.lineWidth = dist > ROPE_LEN * 0.92 ? 4.5 : 3.5;
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 + slack, x2, y2);
      c.stroke();
      c.restore();

      // Climbers
      drawClimber(S.p1, PAL.p1, 'P1', camY);
      drawClimber(S.p2, PAL.p2, 'P2', camY);

      // Falling Icicles & Danger Warning Lines
      for (const ic of S.icicles) {
        const sy = ic.y - camY;
        if (!ic.falling) {
          c.strokeStyle = 'rgba(251,113,133,0.45)';
          c.setLineDash([8, 8]);
          c.lineWidth = 2;
          c.beginPath(); c.moveTo(ic.x, 56); c.lineTo(ic.x, LH - 38); c.stroke();
          c.setLineDash([]);
          const j = Math.sin(S.time * 48) * 3;
          c.fillStyle = PAL.danger;
          c.beginPath();
          c.moveTo(ic.x - 10 + j, 58); c.lineTo(ic.x + 10 + j, 58); c.lineTo(ic.x + j, 96);
          c.closePath(); c.fill();
        } else {
          c.fillStyle = PAL.iceLight;
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(ic.x - 10, sy - 24); c.lineTo(ic.x + 10, sy - 24); c.lineTo(ic.x, sy + 22);
          c.closePath(); c.fill(); c.stroke();
        }
      }

      // Ice chips
      for (const pt of S.particles) {
        c.fillStyle = pt.col;
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillRect(pt.x - pt.sz * 0.5, pt.y - camY - pt.sz * 0.5, pt.sz, pt.sz);
      }
      c.globalAlpha = 1;

      for (const co of S.callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.max, 0, 1);
        c.font = font(22, 900);
        c.textAlign = 'center';
        c.strokeStyle = PAL.skyTop;
        c.lineWidth = 5;
        c.strokeText(co.text, co.x, co.y);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }

      drawHud();

      if (S.bannerT > 0) {
        c.save();
        c.globalAlpha = clamp(S.bannerT, 0, 1);
        c.fillStyle = 'rgba(8,18,33,0.9)';
        rr(c, LW * 0.5 - 320, 108, 640, 88, 10);
        c.fill();
        c.strokeStyle = PAL.iceLight;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.snow;
        c.font = font(28, 900);
        c.textAlign = 'center';
        c.fillText('北欧冰川绳结求生', LW * 0.5, 142);
        c.fillStyle = PAL.iceLight;
        c.font = font(15, 700);
        c.fillText('一人在冰台/两侧冰壁按 F/O 插镐锚定 · 另一人荡绳摆动(A/D或J/L)并按W/I收绳登高!', LW * 0.5, 174);
        c.restore();
      }

      if (S.phase === 'over') drawOverCard();
      c.restore();
    }

    function drawHud() {
      c.fillStyle = 'rgba(8,18,33,0.9)';
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.iceLight;
      c.fillRect(0, 54, LW, 2);

      // Hearts
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.snow;
      c.font = font(16, 900);
      c.fillText('安全绳:', 20, 28);
      for (let i = 0; i < S.maxHearts; i++) {
        c.fillStyle = i < S.hearts ? PAL.danger : '#334155';
        c.font = font(22, 900);
        c.fillText('♥', 88 + i * 28, 29);
      }

      // Altitude progress
      const alt = clamp(Math.round((BASE_Y - Math.min(S.p1.y, S.p2.y)) / PIX_PER_M), 0, S.targetAlt);
      c.fillStyle = '#1e293b';
      rr(c, LW * 0.5 - 160, 18, 320, 20, 8); c.fill();
      c.fillStyle = '#34d399';
      rr(c, LW * 0.5 - 160, 18, Math.max(16, 320 * (alt / S.targetAlt)), 20, 8); c.fill();
      c.fillStyle = PAL.snow;
      c.font = font(14, 900);
      c.textAlign = 'center';
      c.fillText(`海拔 ${alt}m / ${S.targetAlt}m`, LW * 0.5, 10);

      c.textAlign = 'right';
      c.fillStyle = PAL.gold;
      c.font = font(17, 900);
      c.fillText(`插旗 ${S.flagsGot} · 分数 ${Math.round(S.score)}`, LW - 24, 28);

      // Bottom legend
      c.fillStyle = 'rgba(8,18,33,0.9)';
      c.fillRect(0, LH - 38, LW, 38);
      c.font = font(14, 700);
      c.textAlign = 'left';
      c.fillStyle = '#fdba74';
      c.fillText(`P1 橙衣: A/D摆荡 · W跳/拉绳 · F冰镐锚定[${S.p1.anchored ? '已锚' : '自由'}]`, 24, LH - 19);
      c.textAlign = 'right';
      c.fillStyle = '#f9a8d4';
      c.fillText(`P2 粉衣: J/L(←→)摆荡 · I(↑)跳/拉绳 · O(回车)冰镐锚定[${S.p2.anchored ? '已锚' : '自由'}]`, LW - 24, LH - 19);
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(8,18,33,0.78)';
      c.fillRect(0, 0, LW, LH);
      const cw = 520;
      const ch = 320;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = '#13263e';
      rr(c, cx, cy, cw, ch, 12);
      c.fill();
      c.strokeStyle = S.won ? PAL.gold : PAL.danger;
      c.lineWidth = 5;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = S.won ? PAL.gold : PAL.danger;
      c.font = font(36, 900);
      c.fillText(S.won ? '极光峰顶 · 登顶成功!' : '失足坠入冰隙!', LW * 0.5, cy + 68);
      c.fillStyle = PAL.snow;
      c.font = font(18, 700);
      c.fillText(`最高海拔: ${S.maxAltReached}/${S.targetAlt}m  ·  总分: ${Math.round(S.score)}`, LW * 0.5, cy + 130);
      c.fillText(`采集雪旗: ${S.flagsGot}面  ·  剩余安全绳: ${S.hearts}/${S.maxHearts}`, LW * 0.5, cy + 168);

      const bw = 240;
      const bh = 46;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 80;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? '#0284c7' : '#475569';
      rr(c, bx, by, bw, bh, 8);
      c.fill();
      c.fillStyle = PAL.snow;
      c.font = font(20, 900);
      c.fillText('再次攀登 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
      c.restore();
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault?.();
      held.add(e.code);
      if (e.repeat || !S) return;
      if (S.phase === 'over' && S.overT > 0.5) {
        if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') {
          resetMatch();
        }
        return;
      }
      if (S.phase !== 'play') return;
      if (e.code === 'KeyF' || e.code === 'Space') toggleAnchor(S.p1);
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') toggleAnchor(S.p2);
    }, 'keydown');
    ctx.onKey((e) => { held.delete(e.code); }, 'keyup');

    const onPointerDown = (e) => {
      if (!S || S.phase !== 'over' || S.overT <= 0.5) return;
      const rect = view.canvas.getBoundingClientRect();
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;
      const px = (e.clientX - rect.left - ox) / scale;
      const py = (e.clientY - rect.top - oy) / scale;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    resetMatch();

    ctx.raf((dt) => {
      const clamped = Math.min(0.05, Math.max(0.001, dt));
      const n = clamped > 0.018 ? Math.ceil(clamped / (1 / 60)) : 1;
      const h = clamped / n;
      for (let i = 0; i < n; i++) step(h);
      render();
    });

    const cleanup = () => {
      held.clear();
      S = null;
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
