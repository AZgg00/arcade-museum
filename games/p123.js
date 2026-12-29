// p123 - 双人高空抬玻璃 (Skyscraper Glass Movers)
// Visual Style: 1930s monochrome-and-cobalt NYC girder print (1930s 摩天钢梁蓝调版画)
// Palette: ['#dce6f2', '#1c3f6e', '#1b222c', '#7dd3fc', '#e09f3e']
// Core mechanic: Both players carry opposite ends of a fragile giant glass pane across high-altitude skyscraper steel beams!
// Keep the glass level and span steady; coordinate jumps (W/I), crouches (S/K) & steady-grip braces (F/O) against crosswinds & pigeons!

export default {
  id: 'p123',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const LW = 1280;
    const LH = 720;
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
    const font = (px, w = 800) => `${w} ${Math.max(10, Math.round(px))}px ${FONT}`;

    const PAL = {
      skyTop: '#c2d4e8',
      skyBot: '#eef3f8',
      skyline: '#9ab0c9',
      skylineFar: '#b5c7dc',
      cobalt: '#1c3f6e',
      cobaltLight: '#2f5e9c',
      iron: '#1b222c',
      glassFill: 'rgba(125,211,252,0.42)',
      glassEdge: '#e0f2fe',
      ochre: '#e09f3e',
      crimson: '#c83e2b',
      ink: '#141920',
      cream: '#f8f5ee',
    };

    const sm = (k, v, ms = 16, rst = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getTargetDist() {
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

    // Deterministic 1930s Art Deco skyline silhouettes
    const towers = [];
    for (let i = 0; i < 24; i++) {
      towers.push({
        x: i * 115,
        w: 58 + ((i * 29) % 44),
        h: 140 + ((i * 67) % 210),
        spire: i % 3 === 0,
      });
    }

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function playJump() {
      ctx.audio.playTone(230, 0.12, 'triangle', 0.16, 460);
    }
    function playCreak(intensity) {
      ctx.audio.playTone(760 + intensity * 260, 0.08, 'sine', 0.08, 620);
    }
    function playShatter() {
      ctx.audio.playNoise(0.32, 0.42, 1800, 9000);
      ctx.audio.playTone(1240, 0.14, 'triangle', 0.2, 420);
      ctx.setTimeout(() => ctx.audio.playNoise(0.22, 0.26, 2600, 9500), 90);
    }
    function playWind() {
      ctx.audio.playNoise(0.45, 0.14, 300, 1400);
    }
    function playPigeon() {
      ctx.audio.playTone(540, 0.08, 'sine', 0.12, 720);
      ctx.setTimeout(() => ctx.audio.playTone(620, 0.09, 'sine', 0.1, 480), 80);
    }
    function playWin() {
      [392, 493.88, 587.33, 783.99].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.28, 'triangle', 0.18), i * 100);
      });
    }

    function addCallout(text, x, y, color) {
      S.callouts.push({ text, x, y, color, life: 1.1, max: 1.1 });
      if (S.callouts.length > 7) S.callouts.shift();
    }
    function addShards(x, y, n = 24) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 90 + Math.random() * 240;
        S.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
          sz: 5 + Math.random() * 10, life: 0.9 + Math.random() * 0.5, max: 1.4,
        });
      }
    }

    const GROUND_Y = 515;
    const PIX_PER_M = 4.2;

    function buildCourse(targetDist) {
      const totalPx = targetDist * PIX_PER_M;
      const gaps = [];
      const beams = []; // low overhead girders to crouch under or jump boxes
      let x = 580;
      while (x < totalPx - 280) {
        const roll = Math.random();
        if (roll < 0.48) {
          // Steel girder gap (jumpable cleanly by both workers)
          const gw = 82 + Math.random() * 34;
          gaps.push({ x, w: gw });
          x += gw + 270 + Math.random() * 120;
        } else if (roll < 0.78) {
          // Rivet crate obstacle on girder (jump over)
          beams.push({ kind: 'crate', x, y: GROUND_Y - 38, w: 46, h: 38 });
          x += 260 + Math.random() * 120;
        } else {
          // Low hanging steel crane beam (crouch S/K to carry glass underneath!)
          beams.push({ kind: 'low', x, y: GROUND_Y - 128, w: 120, h: 28 });
          x += 300 + Math.random() * 120;
        }
      }
      return { gaps, beams, totalPx };
    }

    function makeWorker(id, x) {
      return {
        id,
        x,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        grounded: true,
        crouch: false,
        brace: false,
        stepPhase: 0,
      };
    }

    function resetMatch() {
      const targetDist = getTargetDist();
      const course = buildCourse(targetDist);
      held.clear();
      S = {
        phase: 'play',
        won: false,
        time: 0,
        overT: 0,
        shake: 0,
        targetDist,
        totalPx: course.totalPx,
        gaps: course.gaps,
        beams: course.beams,
        camX: 0,
        panesLeft: 3,
        glassHp: 100,
        glassSlip: 0, // -1..+1 slide offset along pane
        glassAngle: 0,
        score: 0,
        levelTime: 0,
        creakCd: 0,
        invuln: 0,
        p1: makeWorker(1, 210),
        p2: makeWorker(2, 420),
        wind: { active: false, dir: -1, warnT: 0, durT: 0, cd: 5.5 },
        pigeons: [],
        pigeonCd: 4.5,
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
      const distM = Math.min(S.targetDist, Math.max(0, Math.round(((S.p1.x + S.p2.x) * 0.5 - 315) / PIX_PER_M)));
      ctx.setHudInfo(`合作搬运 · ${distM}m/${S.targetDist}m · 玻璃完整度 ${Math.round(S.glassHp)}% · 备用玻璃 ${S.panesLeft}/3`);
    }

    function overGap(wx) {
      for (const g of S.gaps) {
        if (wx > g.x + 10 && wx < g.x + g.w - 10) return true;
      }
      return false;
    }

    function shatterGlass(reason) {
      const gx = (S.p1.x + S.p2.x) * 0.5;
      const gy = (S.p1.y + S.p2.y) * 0.5 - 66;
      addShards(gx, gy, 28);
      addCallout(reason, gx - S.camX, gy - 40, PAL.crimson);
      playShatter();
      S.shake = 16;
      S.panesLeft -= 1;
      if (S.panesLeft <= 0) {
        S.phase = 'over';
        S.won = false;
        S.overT = 0;
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('gameover');
        updateHud();
        return;
      }
      // Respawn on safe girder slightly behind current center
      let safeX = Math.max(210, Math.min(S.p1.x, S.p2.x) - 40);
      while (overGap(safeX) || overGap(safeX + 210)) safeX -= 40;
      safeX = Math.max(180, safeX);
      S.p1.x = safeX;
      S.p1.y = GROUND_Y;
      S.p1.vy = 0;
      S.p1.grounded = true;
      S.p2.x = safeX + 210;
      S.p2.y = GROUND_Y;
      S.p2.vy = 0;
      S.p2.grounded = true;
      S.glassHp = 100;
      S.glassSlip = 0;
      S.invuln = 1.4;
      updateHud();
    }

    function updateWorker(p, left, right, jump, crouch, brace, h) {
      p.crouch = crouch && p.grounded;
      p.brace = brace && p.grounded;
      const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
      const spd = p.brace ? 42 : (p.crouch ? 128 : 205);
      p.vx = lerp(p.vx, moveDir * spd, 12 * h);

      // Crosswind push unless braced!
      if (S.wind.active) {
        const push = p.brace ? 18 : 138;
        p.vx += S.wind.dir * push * h * 6;
      }

      if (jump && p.grounded) {
        p.vy = -515;
        p.grounded = false;
        playJump();
      }
      p.vy += 1260 * h;
      p.x += p.vx * h;
      p.y += p.vy * h;
      p.x = Math.max(80, p.x);

      if (Math.abs(p.vx) > 20 && p.grounded) p.stepPhase += Math.abs(p.vx) * h * 0.08;

      // Ground / gap collision
      const inGap = overGap(p.x);
      if (!inGap && p.y >= GROUND_Y && p.vy >= 0 && p.y - p.vy * h <= GROUND_Y + 26) {
        p.y = GROUND_Y;
        p.vy = 0;
        p.grounded = true;
      } else if (inGap && p.y >= GROUND_Y) {
        p.grounded = false;
      }

      // Crate landing / bump
      for (const b of S.beams) {
        if (b.kind === 'crate') {
          if (p.x + 14 > b.x && p.x - 14 < b.x + b.w) {
            if (p.y >= b.y && p.y - p.vy * h <= b.y + 18 && p.vy >= 0) {
              p.y = b.y;
              p.vy = 0;
              p.grounded = true;
            } else if (p.y > b.y + 14 && p.y - 68 < b.y + b.h) {
              // Push back horizontally
              if (p.x < b.x + b.w * 0.5) p.x = b.x - 14;
              else p.x = b.x + b.w + 14;
            }
          }
        }
      }
    }

    function step(h) {
      S.time += h;
      if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - h);
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 32 * h);
      if (S.invuln > 0) S.invuln = Math.max(0, S.invuln - h);
      if (S.creakCd > 0) S.creakCd = Math.max(0, S.creakCd - h);

      for (let i = S.particles.length - 1; i >= 0; i--) {
        const pt = S.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vy += 580 * h;
        pt.rot += pt.vr * h;
        if (pt.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.callouts.length - 1; i >= 0; i--) {
        const co = S.callouts[i];
        co.life -= h;
        co.y -= 30 * h;
        if (co.life <= 0) S.callouts.splice(i, 1);
      }

      if (S.phase === 'over') {
        S.overT += h;
        return;
      }

      // Crosswind cycle
      const w = S.wind;
      if (w.active) {
        w.durT -= h;
        if (w.durT <= 0) {
          w.active = false;
          w.cd = 5.5 + Math.random() * 3.5;
        }
      } else if (w.warnT > 0) {
        w.warnT -= h;
        if (w.warnT <= 0) {
          w.active = true;
          w.durT = 2.6 + Math.random() * 1.1;
          playWind();
        }
      } else {
        w.cd -= h;
        if (w.cd <= 0) {
          w.dir = Math.random() < 0.7 ? -1 : 1;
          w.warnT = 1.4;
          addCallout('强侧风来袭! 按住 F/O 稳握!', LW * 0.5, 160, PAL.cobalt);
        }
      }

      // Pigeons swooping from right
      S.pigeonCd -= h;
      if (S.pigeonCd <= 0) {
        S.pigeonCd = 4.2 + Math.random() * 3.0;
        S.pigeons.push({
          x: S.camX + LW + 60,
          y: GROUND_Y - 125 - Math.random() * 75,
          vx: -255 - Math.random() * 70,
          hit: false,
          flap: Math.random() * 6,
        });
        playPigeon();
      }

      // Update workers
      updateWorker(
        S.p1,
        held.has('KeyA'),
        held.has('KeyD'),
        held.has('KeyW'),
        held.has('KeyS'),
        held.has('KeyF') || held.has('Space'),
        h
      );
      updateWorker(
        S.p2,
        held.has('ArrowLeft') || held.has('KeyJ'),
        held.has('ArrowRight') || held.has('KeyL'),
        held.has('ArrowUp') || held.has('KeyI'),
        held.has('ArrowDown') || held.has('KeyK'),
        held.has('Enter') || held.has('NumpadEnter') || held.has('KeyO'),
        h
      );

      // Keep P1 left of P2 gently (cannot cross through the glass pane)
      if (S.p2.x - S.p1.x < 120) {
        const mid = (S.p1.x + S.p2.x) * 0.5;
        S.p1.x = mid - 60;
        S.p2.x = mid + 60;
      }

      // Worker fell off skyscraper
      if (S.p1.y > LH + 60 || S.p2.y > LH + 60) {
        shatterGlass('踏空坠落 · 玻璃粉碎!');
        return;
      }

      // Glass endpoints (hands position)
      const h1x = S.p1.x;
      const h1y = S.p1.y - (S.p1.crouch ? 44 : 74);
      const h2x = S.p2.x;
      const h2y = S.p2.y - (S.p2.crouch ? 44 : 74);
      const span = Math.hypot(h2x - h1x, h2y - h1y);
      const ang = Math.atan2(h2y - h1y, h2x - h1x);
      S.glassAngle = ang;

      // Span & tilt stress
      let stress = 0;
      if (span > 265) {
        stress += (span - 265) * 0.72;
        // Pull workers gently together via glass rim
        const pull = (span - 265) * 3.2 * h;
        S.p1.x += pull;
        S.p2.x -= pull;
      } else if (span < 155) {
        stress += (155 - span) * 0.65;
      }

      const absDeg = Math.abs(ang) * (180 / Math.PI);
      const bothBraced = S.p1.brace && S.p2.brace;
      if (absDeg > 17) {
        const slideRate = (absDeg - 17) * (bothBraced ? 0.015 : 0.042);
        S.glassSlip += Math.sign(ang) * slideRate * h;
        stress += (absDeg - 17) * 0.9;
      } else {
        S.glassSlip = lerp(S.glassSlip, 0, 2.2 * h);
        S.levelTime += h;
        S.score += 12 * h;
      }

      // Low steel beam collision against glass top edge
      const gx = (h1x + h2x) * 0.5;
      const gy = (h1y + h2y) * 0.5;
      for (const b of S.beams) {
        if (b.kind === 'low' && S.invuln <= 0) {
          if (h2x > b.x + 8 && h1x < b.x + b.w - 8 && gy - 26 < b.y + b.h && gy + 16 > b.y) {
            S.glassHp -= 34;
            S.invuln = 0.85;
            S.shake = 10;
            playCreak(1.2);
            addCallout('玻璃刮碰钢梁! 按S/K下蹲!', gx - S.camX, gy - 42, PAL.crimson);
          }
        }
      }

      // Pigeons hitting glass
      for (let i = S.pigeons.length - 1; i >= 0; i--) {
        const pg = S.pigeons[i];
        pg.x += pg.vx * h;
        pg.y += Math.sin(S.time * 8 + pg.flap) * 42 * h;
        if (!pg.hit && S.invuln <= 0 && Math.abs(pg.x - gx) < 95 && Math.abs(pg.y - gy) < 34) {
          pg.hit = true;
          pg.vx = 180;
          pg.vy = -120;
          if (bothBraced) {
            S.score += 60;
            addCallout('稳握弹飞鸽子! +60', pg.x - S.camX, pg.y - 22, PAL.cobalt);
            playPigeon();
          } else {
            S.glassHp -= 22;
            S.shake = 8;
            playCreak(1);
            addCallout('鸽子撞裂玻璃!', pg.x - S.camX, pg.y - 22, PAL.crimson);
          }
        }
        if (pg.x < S.camX - 120 || pg.x > S.camX + LW + 200) S.pigeons.splice(i, 1);
      }

      if (stress > 0 && S.invuln <= 0) {
        S.glassHp -= stress * h;
        if (S.creakCd <= 0 && stress > 12) {
          playCreak(clamp(stress / 40, 0, 1));
          S.creakCd = 0.45;
        }
      }

      if (Math.abs(S.glassSlip) >= 1) {
        shatterGlass('倾斜过度 · 玻璃滑落!');
        return;
      }
      if (S.glassHp <= 0) {
        S.glassHp = 0;
        shatterGlass('应力爆表 · 玻璃碎裂!');
        return;
      }

      // Camera tracks center smoothly
      const targetCam = Math.max(0, gx - LW * 0.42);
      S.camX = lerp(S.camX, targetCam, 6 * h);

      const distM = (gx - 315) / PIX_PER_M;
      S.score = Math.max(S.score, distM * 2 + S.levelTime * 5);

      if (gx >= S.totalPx + 240) {
        S.phase = 'over';
        S.won = true;
        S.overT = 0;
        S.score += S.panesLeft * 250 + Math.round(S.glassHp * 3);
        playWin();
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('won');
      } else {
        ctx.reportScore(Math.round(S.score));
      }
      updateHud();
    }

    function drawWorker(p, col, label, camX) {
      const sx = sm(p.id === 1 ? 'p1_x' : 'p2_x', p.x, 18, 220) - camX;
      const sy = sm(p.id === 1 ? 'p1_y' : 'p2_y', p.y, 18, 220);
      const bob = Math.sin(p.stepPhase) * 3;
      const crouchOff = p.crouch ? 24 : 0;

      c.save();
      c.translate(sx, sy);

      // Boots & legs
      const stride = p.grounded ? Math.sin(p.stepPhase) * 11 : 7;
      c.strokeStyle = PAL.iron;
      c.lineWidth = 7;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-4, -28 + crouchOff * 0.4);
      c.lineTo(-4 - stride, -2);
      c.moveTo(4, -28 + crouchOff * 0.4);
      c.lineTo(4 + stride, -2);
      c.stroke();

      // Overalls torso
      c.fillStyle = PAL.cobalt;
      rr(c, -13, -64 + crouchOff + bob, 26, 38 - crouchOff * 0.35, 6);
      c.fill();
      c.strokeStyle = PAL.iron;
      c.lineWidth = 2.5;
      c.stroke();

      // Scarf / bandanna
      c.fillStyle = col;
      c.fillRect(-12, -64 + crouchOff + bob, 24, 7);

      // Head & 1930s hard hat
      const hy = -78 + crouchOff + bob;
      c.fillStyle = '#f3d5b5';
      c.beginPath();
      c.arc(0, hy, 12, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = col;
      c.beginPath();
      c.arc(0, hy - 3, 14, Math.PI, Math.PI * 2);
      c.fill();
      c.fillRect(-17, hy - 4, 34, 4);

      // Steady-grip brace aura
      if (p.brace) {
        c.strokeStyle = PAL.ochre;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, -45 + crouchOff, 28, 0, Math.PI * 2);
        c.stroke();
      }

      // Label tag
      c.fillStyle = PAL.iron;
      c.font = font(13, 900);
      c.textAlign = 'center';
      c.fillText(label, 0, hy - 22);
      c.restore();
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = PAL.cobalt;
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      if (S.shake > 0.1) {
        c.translate(Math.sin(S.time * 82) * S.shake, Math.cos(S.time * 69) * S.shake);
      }

      const camX = sm('cam_x', S.camX, 18, 260);

      // 1930s Sky gradient
      const sg = c.createLinearGradient(0, 0, 0, LH);
      sg.addColorStop(0, PAL.skyTop);
      sg.addColorStop(1, PAL.skyBot);
      c.fillStyle = sg;
      c.fillRect(0, 0, LW, LH);

      // Vintage monochrome halftone sun & clouds
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.beginPath();
      c.arc(1040, 155, 68, 0, Math.PI * 2);
      c.fill();

      // Parallax 1930s Art Deco NYC Skyline
      for (const t of towers) {
        const sx = ((t.x - camX * 0.18) % 2760 + 2760) % 2760 - 140;
        c.fillStyle = PAL.skylineFar;
        c.fillRect(sx, LH - t.h, t.w, t.h);
        if (t.spire) {
          c.beginPath();
          c.moveTo(sx + t.w * 0.35, LH - t.h);
          c.lineTo(sx + t.w * 0.5, LH - t.h - 48);
          c.lineTo(sx + t.w * 0.65, LH - t.h);
          c.closePath();
          c.fill();
        }
        // Subtle window columns
        c.fillStyle = 'rgba(255,255,255,0.32)';
        for (let wy = LH - t.h + 16; wy < LH - 24; wy += 18) {
          c.fillRect(sx + 10, wy, t.w - 20, 5);
        }
      }

      // Main Steel I-Beam Girder with Gaps
      let segStart = 0;
      const drawGirderSeg = (x1, x2) => {
        const sx1 = x1 - camX;
        const sx2 = x2 - camX;
        if (sx2 < -40 || sx1 > LW + 40) return;
        const w = sx2 - sx1;
        // Top & bottom flanges
        c.fillStyle = PAL.cobalt;
        c.fillRect(sx1, GROUND_Y, w, 12);
        c.fillStyle = PAL.cobaltLight;
        c.fillRect(sx1, GROUND_Y + 12, w, 32);
        c.fillStyle = PAL.cobalt;
        c.fillRect(sx1, GROUND_Y + 44, w, 14);
        c.strokeStyle = PAL.iron;
        c.lineWidth = 2.5;
        c.strokeRect(sx1, GROUND_Y, w, 58);
        // Steel rivets & cross-truss
        c.fillStyle = PAL.iron;
        for (let rx = Math.ceil(x1 / 56) * 56; rx < x2 - 8; rx += 56) {
          const rsx = rx - camX;
          c.beginPath();
          c.arc(rsx, GROUND_Y + 28, 3.5, 0, Math.PI * 2);
          c.fill();
        }
      };

      for (const g of S.gaps) {
        drawGirderSeg(segStart, g.x);
        // Warning stanchions at gap edges
        const gx1 = g.x - camX;
        const gx2 = g.x + g.w - camX;
        if (gx2 > -20 && gx1 < LW + 20) {
          c.fillStyle = PAL.ochre;
          c.fillRect(gx1 - 6, GROUND_Y - 10, 6, 12);
          c.fillRect(gx2, GROUND_Y - 10, 6, 12);
        }
        segStart = g.x + g.w;
      }
      drawGirderSeg(segStart, S.totalPx + 700);

      // Delivery Frame at Finish Line
      const finX = S.totalPx + 240 - camX;
      if (finX > -120 && finX < LW + 200) {
        c.fillStyle = PAL.cobalt;
        c.fillRect(finX - 10, GROUND_Y - 220, 20, 220);
        c.fillRect(finX + 190, GROUND_Y - 220, 20, 220);
        c.fillRect(finX - 18, GROUND_Y - 230, 236, 22);
        c.fillStyle = PAL.ochre;
        c.font = font(20, 900);
        c.textAlign = 'center';
        c.fillText('★ 摩天安装窗框 ★', finX + 95, GROUND_Y - 242);
      }

      // Obstacles (crates & low hanging crane beams)
      for (const b of S.beams) {
        const bx = b.x - camX;
        if (bx + b.w < -40 || bx > LW + 40) continue;
        if (b.kind === 'crate') {
          c.fillStyle = PAL.ochre;
          c.fillRect(bx, b.y, b.w, b.h);
          c.strokeStyle = PAL.iron;
          c.lineWidth = 3;
          c.strokeRect(bx, b.y, b.w, b.h);
          c.beginPath();
          c.moveTo(bx, b.y); c.lineTo(bx + b.w, b.y + b.h);
          c.moveTo(bx + b.w, b.y); c.lineTo(bx, b.y + b.h);
          c.stroke();
        } else {
          // Crane cable + low steel beam
          c.strokeStyle = PAL.iron;
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(bx + 18, 56); c.lineTo(bx + 18, b.y);
          c.moveTo(bx + b.w - 18, 56); c.lineTo(bx + b.w - 18, b.y);
          c.stroke();
          c.fillStyle = PAL.crimson;
          c.fillRect(bx, b.y, b.w, b.h);
          c.strokeStyle = PAL.iron;
          c.lineWidth = 2.5;
          c.strokeRect(bx, b.y, b.w, b.h);
          c.fillStyle = PAL.cream;
          c.font = font(13, 900);
          c.textAlign = 'center';
          c.fillText('低梁 · 按S/K下蹲', bx + b.w * 0.5, b.y + 18);
        }
      }

      // Workers
      drawWorker(S.p1, PAL.ochre, 'P1', camX);
      drawWorker(S.p2, PAL.crimson, 'P2', camX);

      // Giant Fragile Glass Pane between P1 & P2 hands!
      const h1x = sm('p1_x', S.p1.x, 18, 220) - camX;
      const h1y = sm('p1_y', S.p1.y, 18, 220) - (S.p1.crouch ? 44 : 74);
      const h2x = sm('p2_x', S.p2.x, 18, 220) - camX;
      const h2y = sm('p2_y', S.p2.y, 18, 220) - (S.p2.crouch ? 44 : 74);
      const gx = (h1x + h2x) * 0.5 + S.glassSlip * 38;
      const gy = (h1y + h2y) * 0.5;
      const ga = Math.atan2(h2y - h1y, h2x - h1x);
      const paneW = 216;
      const paneH = 54;

      c.save();
      c.translate(gx, gy);
      c.rotate(ga);
      c.fillStyle = PAL.glassFill;
      c.fillRect(-paneW * 0.5, -paneH * 0.5, paneW, paneH);
      c.strokeStyle = S.glassHp < 35 ? PAL.crimson : PAL.glassEdge;
      c.lineWidth = 3.5;
      c.strokeRect(-paneW * 0.5, -paneH * 0.5, paneW, paneH);

      // Diagonal gleaming specular streaks
      c.strokeStyle = 'rgba(255,255,255,0.68)';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-64, 22); c.lineTo(-32, -22);
      c.moveTo(16, 22); c.lineTo(48, -22);
      c.stroke();

      // Cracks when damaged
      if (S.glassHp < 75) {
        c.strokeStyle = 'rgba(255,255,255,0.9)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-10, -24); c.lineTo(4, -2); c.lineTo(-14, 14);
        if (S.glassHp < 45) {
          c.moveTo(4, -2); c.lineTo(36, 18);
          c.moveTo(22, -22); c.lineTo(4, -2);
        }
        c.stroke();
      }
      c.restore();

      // Pigeons
      for (const pg of S.pigeons) {
        const px = pg.x - camX;
        const wing = Math.sin(S.time * 18 + pg.flap) * 10;
        c.save();
        c.translate(px, pg.y);
        c.fillStyle = '#475569';
        c.beginPath();
        c.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#1e293b';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(-2, -2); c.lineTo(10, -14 + wing);
        c.stroke();
        c.fillStyle = PAL.ochre;
        c.beginPath();
        c.moveTo(-14, -2); c.lineTo(-21, 1); c.lineTo(-14, 4);
        c.fill();
        c.restore();
      }

      // Wind visual streaks
      if (S.wind.active || S.wind.warnT > 0) {
        c.save();
        c.strokeStyle = S.wind.active ? 'rgba(28,63,110,0.45)' : 'rgba(200,62,43,0.3)';
        c.lineWidth = S.wind.active ? 3 : 2;
        for (let i = 0; i < 12; i++) {
          const wy = 90 + i * 44;
          const speed = S.wind.active ? 760 : 220;
          const wx = ((i * 190 + S.time * speed * S.wind.dir) % (LW + 200) + LW + 200) % (LW + 200) - 100;
          c.beginPath();
          c.moveTo(wx, wy);
          c.lineTo(wx + S.wind.dir * (S.wind.active ? 115 : 55), wy);
          c.stroke();
        }
        c.restore();
      }

      // Shatter glass shards
      for (const pt of S.particles) {
        c.save();
        c.translate(pt.x - camX, pt.y);
        c.rotate(pt.rot);
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillStyle = '#bae6fd';
        c.beginPath();
        c.moveTo(0, -pt.sz); c.lineTo(pt.sz, pt.sz * 0.6); c.lineTo(-pt.sz * 0.7, pt.sz);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Callouts
      for (const co of S.callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.max, 0, 1);
        c.font = font(24, 900);
        c.textAlign = 'center';
        c.strokeStyle = PAL.cream;
        c.lineWidth = 5;
        c.strokeText(co.text, co.x, co.y);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }

      // HUD
      drawHud();

      if (S.bannerT > 0) {
        c.save();
        c.globalAlpha = clamp(S.bannerT, 0, 1);
        c.fillStyle = 'rgba(27,34,44,0.9)';
        rr(c, LW * 0.5 - 320, 110, 640, 86, 10);
        c.fill();
        c.strokeStyle = PAL.ochre;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = font(28, 900);
        c.textAlign = 'center';
        c.fillText('1930 摩天高空抬玻璃', LW * 0.5, 144);
        c.fillStyle = PAL.ochre;
        c.font = font(15, 700);
        c.fillText('保持水平与间距 · 同步跳跃过空隙 · 遇低梁下蹲(S/K) · 遇强风按住F/O稳握!', LW * 0.5, 176);
        c.restore();
      }

      if (S.phase === 'over') drawOverCard();
      c.restore();
    }

    function drawHud() {
      c.fillStyle = PAL.iron;
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.ochre;
      c.fillRect(0, 54, LW, 2);

      // Glass integrity gauge
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.cream;
      c.font = font(16, 900);
      c.fillText('玻璃完整:', 20, 28);
      c.fillStyle = '#334155';
      rr(c, 102, 18, 150, 20, 6);
      c.fill();
      c.fillStyle = S.glassHp > 50 ? '#38bdf8' : (S.glassHp > 25 ? PAL.ochre : PAL.crimson);
      rr(c, 102, 18, 150 * clamp(S.glassHp / 100, 0, 1), 20, 6);
      c.fill();

      // Tilt spirit-level indicator (center)
      const deg = Math.round(S.glassAngle * (180 / Math.PI));
      c.fillStyle = '#263241';
      rr(c, LW * 0.5 - 110, 14, 220, 28, 8);
      c.fill();
      const bubbleX = LW * 0.5 + clamp(deg / 25, -1, 1) * 86;
      c.fillStyle = Math.abs(deg) > 17 ? PAL.crimson : '#38bdf8';
      c.beginPath();
      c.arc(bubbleX, 28, 9, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.cream;
      c.font = font(13, 800);
      c.textAlign = 'center';
      c.fillText(`倾角 ${deg}°`, LW * 0.5, 29);

      // Right: Distance + Panes left
      const distM = Math.min(S.targetDist, Math.max(0, Math.round(((S.p1.x + S.p2.x) * 0.5 - 315) / PIX_PER_M)));
      c.textAlign = 'right';
      c.font = font(17, 900);
      c.fillStyle = PAL.ochre;
      c.fillText(`进度 ${distM}/${S.targetDist}m`, LW - 170, 28);
      c.fillStyle = '#7dd3fc';
      c.fillText(`玻璃 ${S.panesLeft}/3`, LW - 24, 28);

      // Bottom strip
      c.fillStyle = PAL.iron;
      c.fillRect(0, LH - 38, LW, 38);
      c.font = font(14, 700);
      c.textAlign = 'left';
      c.fillStyle = PAL.ochre;
      c.fillText('P1 左工友: A/D走 · W跳 · S蹲 · F稳握', 24, LH - 19);
      c.textAlign = 'right';
      c.fillStyle = '#fca5a5';
      c.fillText('P2 右工友: J/L(←→)走 · I(↑)跳 · K(↓)蹲 · O(回车)稳握', LW - 24, LH - 19);
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(20,25,32,0.75)';
      c.fillRect(0, 0, LW, LH);
      const cw = 520;
      const ch = 320;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = PAL.cream;
      rr(c, cx, cy, cw, ch, 12);
      c.fill();
      c.strokeStyle = S.won ? PAL.cobalt : PAL.crimson;
      c.lineWidth = 6;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = S.won ? PAL.cobalt : PAL.crimson;
      c.font = font(36, 900);
      c.fillText(S.won ? '摩天幕墙顺利就位!' : '玻璃全部碎裂!', LW * 0.5, cy + 68);
      c.fillStyle = PAL.ink;
      c.font = font(18, 800);
      c.fillText(`搬运得分: ${Math.round(S.score)}  ·  平稳时长: ${S.levelTime.toFixed(1)}s`, LW * 0.5, cy + 132);
      c.fillText(`剩余完好玻璃: ${S.panesLeft}/3 块`, LW * 0.5, cy + 170);

      const bw = 240;
      const bh = 46;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 80;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? PAL.cobalt : '#94a3b8';
      rr(c, bx, by, bw, bh, 8);
      c.fill();
      c.fillStyle = PAL.cream;
      c.font = font(20, 900);
      c.fillText('再搬一块 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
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
      }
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
