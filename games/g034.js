// g034 — 英式台球大师 (British Pool Billiards)
// 经典英式台球厅：2D弹性碰撞物理、精准瞄准虚线与目标球折射预测、木质球杆蓄力与三关连进清台

export default {
  id: 'g034',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:#1c120c;user-select:none;touch-action:none;font-family:"Georgia","Songti SC","PingFang SC",serif;';

    const hi = ctx.utils.createHiDPICanvas(container);
    let { canvas, ctx: g, w, h } = hi;
    const { clamp, dist } = ctx.utils;

    // Logical table space (classic 2:1 British pool table + wooden rail frame)
    const VW = 940, VH = 540;
    const FRAME = 44;
    const TX = 70, TY = 66, TW = 800, TH = 408; // Green felt playable bounds
    const BALL_R = 13.5;
    const POCKET_R = 24;
    const BAULK_X = TX + TW * 0.24;
    const FOOT_X = TX + TW * 0.72;
    const MID_Y = TY + TH * 0.5;

    const POCKETS = [
      { x: TX + 4, y: TY + 4, r: POCKET_R },
      { x: TX + TW * 0.5, y: TY - 4, r: POCKET_R - 2 },
      { x: TX + TW - 4, y: TY + 4, r: POCKET_R },
      { x: TX + 4, y: TY + TH - 4, r: POCKET_R },
      { x: TX + TW * 0.5, y: TY + TH + 4, r: POCKET_R - 2 },
      { x: TX + TW - 4, y: TY + TH - 4, r: POCKET_R },
    ];

    const STAGES = [
      { name: '第一关 · 绅士热身 (6球)', rows: 3, lives: 6, bonus: 600 },
      { name: '第二关 · 伦敦酒馆 (10球)', rows: 4, lives: 7, bonus: 1100 },
      { name: '第三关 · 皇家锦标 (15球)', rows: 5, lives: 8, bonus: 1800 },
    ];

    // British pool colors: reds, yellows (gold), and black 8-ball
    const RED_COLOR = '#c92a2a';
    const YELLOW_COLOR = '#eab308';
    const BLACK_COLOR = '#16161a';
    const CUE_COLOR = '#fefae0';

    let stageIdx = 0;
    let balls = [];
    let cueBall = null;
    let score = 0, bestScore = ctx.getBestScore() || 0;
    let lives = 6, streak = 0, totalPotted = 0;
    let state = 'aim'; // 'aim' | 'rolling' | 'place' | 'stageClear' | 'gameover'
    let dragging = false, dragX = 0, dragY = 0, aimAngle = 0, shotPower = 0;
    let strikeAnim = 0, strikeAngle = 0, strikePower = 0;
    let shotPottedLegal = 0, shotScratched = false, shotEightEarly = false;
    let toast = '', toastTimer = 0;
    let particles = [], pocketAnims = [];
    let layout = { ox: 0, oy: 0, scale: 1 };

    function computeLayout() {
      const pad = 8;
      const scale = Math.min((w - pad * 2) / VW, (h - pad * 2) / VH);
      layout = { scale, ox: (w - VW * scale) * 0.5, oy: (h - VH * scale) * 0.5 };
    }

    function toTable(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - layout.ox) / layout.scale,
        y: (clientY - rect.top - layout.oy) / layout.scale,
      };
    }

    function showToast(msg, dur = 2.1) {
      toast = msg;
      toastTimer = dur;
    }

    function spawnBurst(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 40 + Math.random() * 140;
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2 + Math.random() * 2.5, color, life: 0.45 + Math.random() * 0.25, max: 0.7 });
      }
    }

    function updateHud() {
      const st = STAGES[stageIdx % STAGES.length];
      const left = balls.filter((b) => !b.cue && !b.potted).length;
      ctx.setHudInfo(`${st.name} · 得分 ${score} · 连进 ${streak} · 剩球 ${left} · 容错 ${lives}`);
    }

    function setupRack(idx) {
      stageIdx = idx;
      const st = STAGES[stageIdx % STAGES.length];
      balls = [];
      pocketAnims = [];
      dragging = false;
      shotPower = 0;
      state = 'aim';

      // Cue ball at baulk center
      cueBall = { id: 0, cue: true, eight: false, x: BAULK_X - 24, y: MID_Y, vx: 0, vy: 0, color: CUE_COLOR, potted: false };
      balls.push(cueBall);

      // Build triangular rack
      const rows = st.rows;
      const gapX = BALL_R * 1.78;
      const gapY = BALL_R * 2.04;
      const rackList = [];
      let num = 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c <= r; c++) {
          const bx = FOOT_X + r * gapX;
          const by = MID_Y + (c - r * 0.5) * gapY;
          // Place black 8-ball in center of triangle
          const isEight = (rows === 3 && r === 1 && c === 0)
            || (rows === 4 && r === 2 && c === 1)
            || (rows === 5 && r === 2 && c === 1);
          rackList.push({ bx, by, isEight, idx: num++ });
        }
      }
      // Assign alternating red & yellow British pub balls
      let colorToggle = 0;
      for (const item of rackList) {
        const col = item.isEight ? BLACK_COLOR : (colorToggle++ % 2 === 0 ? RED_COLOR : YELLOW_COLOR);
        balls.push({
          id: item.idx,
          cue: false,
          eight: item.isEight,
          x: item.bx,
          y: item.by,
          vx: 0,
          vy: 0,
          color: col,
          potted: false,
        });
      }

      showToast(`${st.name} — 拖动母球反方向蓄力击球`, 2.4);
      updateHud();
    }

    function resetGame() {
      score = 0;
      streak = 0;
      totalPotted = 0;
      lives = STAGES[0].lives;
      particles = [];
      ctx.reportState('playing');
      ctx.reportScore(0);
      setupRack(0);
    }

    function findSafeSpot(prefX, prefY) {
      let x = clamp(prefX, TX + BALL_R + 6, TX + TW - BALL_R - 6);
      let y = clamp(prefY, TY + BALL_R + 6, TY + TH - BALL_R - 6);
      for (let attempt = 0; attempt < 40; attempt++) {
        const tx = clamp(x - attempt * 6, TX + BALL_R + 8, TX + TW - BALL_R - 8);
        const clear = balls.every((b) => b.potted || b.cue || dist(tx, y, b.x, b.y) > BALL_R * 2.15);
        if (clear) return { x: tx, y };
      }
      return { x: BAULK_X - 24, y: MID_Y };
    }

    // Analytic raycast for precision aiming guide + ghost ball + target path
    function computeAimPreview(ox, oy, angle) {
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const minX = TX + BALL_R, maxX = TX + TW - BALL_R;
      const minY = TY + BALL_R, maxY = TY + TH - BALL_R;

      // Wall hit distance
      let tBest = Infinity;
      let hitBall = null;
      if (dx < -1e-6) tBest = Math.min(tBest, (minX - ox) / dx);
      if (dx > 1e-6) tBest = Math.min(tBest, (maxX - ox) / dx);
      if (dy < -1e-6) tBest = Math.min(tBest, (minY - oy) / dy);
      if (dy > 1e-6) tBest = Math.min(tBest, (maxY - oy) / dy);

      // Ball hit distance (swept sphere of radius 2 * BALL_R)
      const rad = BALL_R * 2;
      for (const b of balls) {
        if (b.cue || b.potted) continue;
        const fx = ox - b.x, fy = oy - b.y;
        const proj = fx * dx + fy * dy;
        if (proj >= 0) continue; // behind ray
        const c = fx * fx + fy * fy - rad * rad;
        const disc = proj * proj - c;
        if (disc > 0) {
          const t = -proj - Math.sqrt(disc);
          if (t > 0 && t < tBest) {
            tBest = t;
            hitBall = b;
          }
        }
      }

      const gx = ox + dx * tBest;
      const gy = oy + dy * tBest;
      let targetDir = null, cueDeflect = null;
      if (hitBall) {
        const nx = (hitBall.x - gx) / rad;
        const ny = (hitBall.y - gy) / rad;
        targetDir = { x: nx, y: ny };
        // Tangent direction for cue ball deflection
        const dot = dx * nx + dy * ny;
        const tx = dx - dot * nx, ty = dy - dot * ny;
        const tLen = Math.hypot(tx, ty);
        if (tLen > 0.08) cueDeflect = { x: tx / tLen, y: ty / tLen };
      }
      return { gx, gy, hitBall, targetDir, cueDeflect };
    }

    function shootCueBall() {
      if (state !== 'aim' || shotPower < 0.05) return;
      const maxSpeed = 1120;
      const speed = 150 + Math.pow(shotPower, 1.15) * (maxSpeed - 150);
      cueBall.vx = Math.cos(aimAngle) * speed;
      cueBall.vy = Math.sin(aimAngle) * speed;
      strikeAngle = aimAngle;
      strikePower = shotPower;
      strikeAnim = 1;
      shotPottedLegal = 0;
      shotScratched = false;
      shotEightEarly = false;
      state = 'rolling';
      dragging = false;
      shotPower = 0;
      ctx.audio.playTone(170 + strikePower * 90, 0.06, 'triangle', 0.38, 70);
      ctx.audio.playNoise(0.04, 0.16, 1200, 4200);
    }

    function stepPhysics(dt) {
      const SUB = 8;
      const hdt = dt / SUB;
      const FRIC = 0.9918; // Per substep smooth felt drag

      for (let s = 0; s < SUB; s++) {
        // Move & check pockets + cushions
        for (const b of balls) {
          if (b.potted) continue;
          b.x += b.vx * hdt;
          b.y += b.vy * hdt;

          // Pocket capture check
          let dropped = false;
          for (const pk of POCKETS) {
            const d = dist(b.x, b.y, pk.x, pk.y);
            // Gentle pocket funnel gravity near lip
            if (d < pk.r + 5 && d > pk.r - 4) {
              const pull = 120 * hdt;
              b.vx += ((pk.x - b.x) / Math.max(1, d)) * pull;
              b.vy += ((pk.y - b.y) / Math.max(1, d)) * pull;
            }
            if (d < pk.r - 2) {
              b.potted = true;
              b.vx = 0; b.vy = 0;
              dropped = true;
              pocketAnims.push({ x: pk.x, y: pk.y, color: b.color, r: BALL_R, life: 0.45 });
              spawnBurst(pk.x, pk.y, b.cue ? '#fefae0' : '#d4a373', 10);
              if (b.cue) {
                shotScratched = true;
                ctx.audio.sfx('lose', 'wood');
              } else {
                const coloredRemain = balls.filter((o) => !o.cue && !o.eight && !o.potted).length;
                if (b.eight && coloredRemain > 0) {
                  shotEightEarly = true;
                  ctx.audio.sfx('error', 'wood');
                } else {
                  shotPottedLegal++;
                  totalPotted++;
                  streak++;
                  const pts = (b.eight ? 300 : 120) + (streak - 1) * 45;
                  score += pts;
                  if (score > bestScore) bestScore = score;
                  ctx.reportScore(score);
                  ctx.audio.sfx(b.eight ? 'win' : 'score', 'wood');
                }
              }
              break;
            }
          }
          if (dropped) continue;

          // Cushion collisions (open mouths at the 6 pockets, crisp jaw rebound elsewhere)
          const nearSideX = Math.abs(b.x - (TX + TW * 0.5)) < POCKET_R - 3;
          const nearCornerX = (b.x < TX + POCKET_R - 1) || (b.x > TX + TW - POCKET_R + 1);
          const nearCornerY = (b.y < TY + POCKET_R - 1) || (b.y > TY + TH - POCKET_R + 1);

          if (!nearCornerY) {
            if (b.x < TX + BALL_R) {
              b.x = TX + BALL_R; b.vx = Math.abs(b.vx) * 0.84;
              if (Math.abs(b.vx) > 60) ctx.audio.playTone(145, 0.04, 'sine', 0.14, 95);
            } else if (b.x > TX + TW - BALL_R) {
              b.x = TX + TW - BALL_R; b.vx = -Math.abs(b.vx) * 0.84;
              if (Math.abs(b.vx) > 60) ctx.audio.playTone(145, 0.04, 'sine', 0.14, 95);
            }
          }
          if (!nearCornerX && !nearSideX) {
            if (b.y < TY + BALL_R) {
              b.y = TY + BALL_R; b.vy = Math.abs(b.vy) * 0.84;
              if (Math.abs(b.vy) > 60) ctx.audio.playTone(145, 0.04, 'sine', 0.14, 95);
            } else if (b.y > TY + TH - BALL_R) {
              b.y = TY + TH - BALL_R; b.vy = -Math.abs(b.vy) * 0.84;
              if (Math.abs(b.vy) > 60) ctx.audio.playTone(145, 0.04, 'sine', 0.14, 95);
            }
          }
          // Pocket jaw back-wall safety rebound
          if (b.x < TX) { b.x = TX; b.vx = Math.abs(b.vx) * 0.6; }
          if (b.x > TX + TW) { b.x = TX + TW; b.vx = -Math.abs(b.vx) * 0.6; }
          if (b.y < TY) { b.y = TY; b.vy = Math.abs(b.vy) * 0.6; }
          if (b.y > TY + TH) { b.y = TY + TH; b.vy = -Math.abs(b.vy) * 0.6; }
        }

        // Ball-to-Ball Elastic Collisions
        for (let i = 0; i < balls.length; i++) {
          const a = balls[i];
          if (a.potted) continue;
          for (let j = i + 1; j < balls.length; j++) {
            const b = balls[j];
            if (b.potted) continue;
            const dx = b.x - a.x, dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minD = BALL_R * 2;
            if (d < minD && d > 1e-5) {
              const ux = dx / d, uy = dy / d;
              const overlap = (minD - d) * 0.505;
              a.x -= ux * overlap; a.y -= uy * overlap;
              b.x += ux * overlap; b.y += uy * overlap;

              const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
              const vn = rvx * ux + rvy * uy;
              if (vn < 0) {
                const rest = 0.94;
                const imp = -(1 + rest) * vn * 0.5;
                a.vx -= imp * ux; a.vy -= imp * uy;
                b.vx += imp * ux; b.vy += imp * uy;
                const impact = Math.abs(vn);
                if (impact > 35) {
                  const vol = clamp(impact / 750, 0.06, 0.36);
                  ctx.audio.playTone(1150 + Math.random() * 180, 0.032, 'triangle', vol, 720);
                  ctx.audio.playNoise(0.018, vol * 0.45, 2200, 7000);
                }
              }
            }
          }
        }

        // Apply felt rolling friction
        for (const b of balls) {
          if (b.potted) continue;
          b.vx *= FRIC;
          b.vy *= FRIC;
          const sp = Math.hypot(b.vx, b.vy);
          if (sp < 24) {
            b.vx *= 0.96;
            b.vy *= 0.96;
          }
          if (sp < 4.5) {
            b.vx = 0; b.vy = 0;
          }
        }
      }

      // Check if all balls have come to rest
      const moving = balls.some((b) => !b.potted && (Math.abs(b.vx) > 0.1 || Math.abs(b.vy) > 0.1));
      if (!moving) resolveTurnEnd();
    }

    function resolveTurnEnd() {
      // Re-spot 8-ball if potted prematurely
      if (shotEightEarly) {
        const eight = balls.find((b) => b.eight);
        const spot = findSafeSpot(FOOT_X, MID_Y);
        eight.potted = false;
        eight.x = spot.x;
        eight.y = spot.y;
        streak = 0;
        lives--;
        showToast('黑8须最后击入！已重放球位 (-1容错)', 2.4);
      }

      const remaining = balls.filter((b) => !b.cue && !b.potted).length;
      if (remaining === 0 && !shotScratched) {
        const st = STAGES[stageIdx % STAGES.length];
        score += st.bonus + lives * 80;
        if (score > bestScore) bestScore = score;
        ctx.reportScore(score);
        if (stageIdx >= STAGES.length - 1) ctx.reportState('won');
        ctx.audio.sfx('win', 'wood');
        spawnBurst(TX + TW * 0.5, MID_Y, '#d4a373', 28);
        spawnBurst(TX + TW * 0.5, MID_Y, '#fefae0', 22);
        state = 'stageClear';
        updateHud();
        return;
      }

      if (shotScratched) {
        streak = 0;
        lives--;
        cueBall.potted = false;
        const safe = findSafeSpot(BAULK_X - 28, MID_Y);
        cueBall.x = safe.x;
        cueBall.y = safe.y;
        if (lives <= 0) {
          state = 'gameover';
          ctx.reportState('gameover');
          updateHud();
          return;
        }
        state = 'place';
        showToast('母球落袋犯规 (-1容错)！点击左侧开球区重新摆球', 2.6);
        updateHud();
        return;
      }

      if (shotPottedLegal === 0 && !shotEightEarly) {
        streak = 0;
        lives--;
        if (lives <= 0) {
          state = 'gameover';
          ctx.reportState('gameover');
          ctx.audio.sfx('lose', 'wood');
          updateHud();
          return;
        }
        showToast(`未进球 · 剩余容错 ${lives} 次`, 1.4);
      } else if (shotPottedLegal > 0) {
        showToast(streak >= 2 ? `绝佳连进 ${streak} 杆！继续清台！` : '漂亮进球！继续击球', 1.5);
      }

      state = 'aim';
      updateHud();
    }

    function drawBall(b) {
      g.save();
      // Drop shadow on emerald felt
      g.fillStyle = 'rgba(0,0,0,0.34)';
      g.beginPath();
      g.ellipse(b.x + 3.5, b.y + 4.5, BALL_R * 0.96, BALL_R * 0.88, 0, 0, Math.PI * 2);
      g.fill();

      // Main 3D sphere shading
      const grad = g.createRadialGradient(b.x - 4.5, b.y - 4.5, 1.5, b.x, b.y, BALL_R);
      if (b.cue) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.55, '#fefae0');
        grad.addColorStop(1, '#c8bfa4');
      } else if (b.eight) {
        grad.addColorStop(0, '#55555e');
        grad.addColorStop(0.38, '#1c1c22');
        grad.addColorStop(1, '#070709');
      } else if (b.color === RED_COLOR) {
        grad.addColorStop(0, '#ff6b6b');
        grad.addColorStop(0.45, '#c92a2a');
        grad.addColorStop(1, '#6b1111');
      } else {
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.45, '#eab308');
        grad.addColorStop(1, '#854d0e');
      }
      g.fillStyle = grad;
      g.beginPath(); g.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); g.fill();

      // Number circle on black 8-ball
      if (b.eight) {
        g.fillStyle = '#fefae0';
        g.beginPath(); g.arc(b.x, b.y, 5.8, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#111';
        g.font = 'bold 9px sans-serif';
        g.textAlign = 'center';
        g.fillText('8', b.x, b.y + 3);
      }

      // Glossy ivory highlight
      g.fillStyle = 'rgba(255,255,255,0.62)';
      g.beginPath();
      g.ellipse(b.x - 4.2, b.y - 4.8, 3.6, 2.2, -0.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawCueStick(angle, pullback) {
      const startDist = BALL_R + 8 + pullback;
      const cueLen = 250;
      g.save();
      g.translate(cueBall.x, cueBall.y);
      g.rotate(angle + Math.PI); // extends behind cue ball

      // Subtle shadow
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.moveTo(startDist, 3);
      g.lineTo(startDist + cueLen, 7);
      g.lineTo(startDist + cueLen, 11);
      g.lineTo(startDist, 7);
      g.closePath();
      g.fill();

      // Leather tip (blue chalk) + brass ferrule
      g.fillStyle = '#3b82f6';
      g.fillRect(startDist - 2, -2.5, 4, 5);
      g.fillStyle = '#d4a373';
      g.fillRect(startDist + 2, -2.6, 7, 5.2);

      // Ash wood shaft -> walnut spliced butt
      const shaft = g.createLinearGradient(startDist + 9, 0, startDist + cueLen, 0);
      shaft.addColorStop(0, '#fefae0');
      shaft.addColorStop(0.58, '#e3c08d');
      shaft.addColorStop(0.6, '#5a3118');
      shaft.addColorStop(1, '#2a1408');
      g.fillStyle = shaft;
      g.beginPath();
      g.moveTo(startDist + 9, -2.7);
      g.lineTo(startDist + cueLen, -5.6);
      g.lineTo(startDist + cueLen, 5.6);
      g.lineTo(startDist + 9, 2.7);
      g.closePath();
      g.fill();

      // Brass inlay ring on butt
      g.fillStyle = '#d4a373';
      g.fillRect(startDist + cueLen - 22, -5.2, 4, 10.4);
      g.restore();
    }

    function render() {
      // Warm British billiard parlor paneled wall backdrop
      const bg = g.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
      bg.addColorStop(0, '#332014');
      bg.addColorStop(1, '#140b06');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      g.save();
      g.translate(layout.ox, layout.oy);
      g.scale(layout.scale, layout.scale);

      // Table outer shadow
      g.fillStyle = 'rgba(0,0,0,0.52)';
      g.beginPath();
      g.roundRect(TX - FRAME + 8, TY - FRAME + 12, TW + FRAME * 2, TH + FRAME * 2, 26);
      g.fill();

      // Mahogany wood outer rail
      const railGrad = g.createLinearGradient(0, TY - FRAME, 0, TY + TH + FRAME);
      railGrad.addColorStop(0, '#7c4522');
      railGrad.addColorStop(0.5, '#592d14');
      railGrad.addColorStop(1, '#3e1e0c');
      g.fillStyle = railGrad;
      g.strokeStyle = '#d4a373';
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect(TX - FRAME, TY - FRAME, TW + FRAME * 2, TH + FRAME * 2, 22);
      g.fill();
      g.stroke();

      // Brass corner plates
      g.fillStyle = '#d4a373';
      const corners = [
        [TX - FRAME, TY - FRAME],
        [TX + TW + FRAME - 34, TY - FRAME],
        [TX - FRAME, TY + TH + FRAME - 34],
        [TX + TW + FRAME - 34, TY + TH + FRAME - 34],
      ];
      for (const [cx, cy] of corners) {
        g.beginPath(); g.roundRect(cx, cy, 34, 34, 8); g.fill();
      }

      // Ivory diamond sights along wooden rails
      g.fillStyle = '#fefae0';
      for (let i = 1; i <= 7; i++) {
        if (i === 4) continue;
        const sx = TX + (TW * i) / 8;
        g.beginPath(); g.arc(sx, TY - FRAME * 0.5, 3, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(sx, TY + TH + FRAME * 0.5, 3, 0, Math.PI * 2); g.fill();
      }
      for (let i = 1; i <= 3; i++) {
        const sy = TY + (TH * i) / 4;
        g.beginPath(); g.arc(TX - FRAME * 0.5, sy, 3, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(TX + TW + FRAME * 0.5, sy, 3, 0, Math.PI * 2); g.fill();
      }

      // Emerald Baize Felt Playfield
      g.save();
      g.beginPath();
      g.roundRect(TX - 10, TY - 10, TW + 20, TH + 20, 12);
      g.clip();
      g.translate(TX - 10, TY - 10);
      ctx.styles.drawFelt(g, TW + 20, TH + 20, '#1c6b3d', '#114526');
      g.restore();

      // Inner dark green cushion bevel
      g.strokeStyle = '#0c331c';
      g.lineWidth = 6;
      g.strokeRect(TX - 3, TY - 3, TW + 6, TH + 6);

      // Baulk line & British "D" semicircle + foot spot
      g.strokeStyle = 'rgba(254,250,224,0.34)';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(BAULK_X, TY + 4); g.lineTo(BAULK_X, TY + TH - 4); g.stroke();
      g.beginPath(); g.arc(BAULK_X, MID_Y, 64, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
      g.fillStyle = 'rgba(254,250,224,0.45)';
      g.beginPath(); g.arc(FOOT_X, MID_Y, 3.2, 0, Math.PI * 2); g.fill();

      // Highlight baulk zone when placing cue ball after scratch
      if (state === 'place') {
        g.fillStyle = 'rgba(212,163,115,0.22)';
        g.fillRect(TX + 4, TY + 4, BAULK_X - TX - 4, TH - 8);
        g.strokeStyle = '#fefae0';
        g.setLineDash([6, 5]);
        g.strokeRect(TX + 6, TY + 6, BAULK_X - TX - 8, TH - 12);
        g.setLineDash([]);
      }

      // Leather drop pockets
      for (const pk of POCKETS) {
        g.fillStyle = '#09090b';
        g.beginPath(); g.arc(pk.x, pk.y, pk.r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#d4a373';
        g.lineWidth = 2.5;
        g.beginPath(); g.arc(pk.x, pk.y, pk.r + 1.5, 0, Math.PI * 2); g.stroke();
      }

      // Pocket drop shrink animations
      for (const pa of pocketAnims) {
        g.save();
        g.globalAlpha = pa.life / 0.45;
        g.fillStyle = pa.color;
        g.beginPath(); g.arc(pa.x, pa.y, pa.r * (pa.life / 0.45), 0, Math.PI * 2); g.fill();
        g.restore();
      }

      // Precision Aiming Dotted Line + Ghost Ball + Deflection Prediction
      if (state === 'aim' && dragging && shotPower > 0.04) {
        const preview = computeAimPreview(cueBall.x, cueBall.y, aimAngle);
        g.save();
        g.strokeStyle = 'rgba(254,250,224,0.85)';
        g.lineWidth = 2;
        g.setLineDash([6, 6]);
        g.beginPath();
        g.moveTo(cueBall.x, cueBall.y);
        g.lineTo(preview.gx, preview.gy);
        g.stroke();

        // Ghost ball ring at impact point
        g.setLineDash([]);
        g.strokeStyle = 'rgba(254,250,224,0.72)';
        g.lineWidth = 1.8;
        g.beginPath(); g.arc(preview.gx, preview.gy, BALL_R, 0, Math.PI * 2); g.stroke();

        // Predicted target ball travel direction
        if (preview.hitBall && preview.targetDir) {
          g.strokeStyle = '#d4a373';
          g.lineWidth = 2.4;
          g.beginPath();
          g.moveTo(preview.hitBall.x, preview.hitBall.y);
          g.lineTo(preview.hitBall.x + preview.targetDir.x * 115, preview.hitBall.y + preview.targetDir.y * 115);
          g.stroke();
          if (preview.cueDeflect) {
            g.strokeStyle = 'rgba(254,250,224,0.42)';
            g.lineWidth = 1.5;
            g.beginPath();
            g.moveTo(preview.gx, preview.gy);
            g.lineTo(preview.gx + preview.cueDeflect.x * 54, preview.gy + preview.cueDeflect.y * 54);
            g.stroke();
          }
        }
        g.restore();
      }

      // Draw all active balls
      for (const b of balls) {
        if (!b.potted) drawBall(b);
      }

      // Draw wooden cue stick (either aiming or strike follow-through)
      if (state === 'aim' && dragging && shotPower > 0.03) {
        drawCueStick(aimAngle, shotPower * 95);
      } else if (strikeAnim > 0) {
        const pb = (strikeAnim * strikePower * 70) - (1 - strikeAnim) * 14;
        drawCueStick(strikeAngle, Math.max(-6, pb));
      }

      // Particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.max, 0, 1);
        g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;

      // Top Brass Plaque HUD & Power Gauge
      g.fillStyle = '#fefae0';
      g.font = 'bold 14px Georgia, serif';
      g.textAlign = 'left';
      g.fillText(`英式台球大师 · ${STAGES[stageIdx % STAGES.length].name}`, TX - 26, 22);
      g.textAlign = 'right';
      g.fillStyle = '#d4a373';
      g.fillText(`得分 ${score}   连进 ${streak}   容错 ${'●'.repeat(Math.max(0, lives))}`, TX + TW + 26, 22);

      // Bottom Power Bar & Hint
      const barX = TX, barY = VH - 22, barW = 220, barH = 10;
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.beginPath(); g.roundRect(barX, barY, barW, barH, 5); g.fill();
      if (shotPower > 0.01) {
        const pGrad = g.createLinearGradient(barX, 0, barX + barW, 0);
        pGrad.addColorStop(0, '#4ade80');
        pGrad.addColorStop(0.55, '#facc15');
        pGrad.addColorStop(1, '#ef4444');
        g.fillStyle = pGrad;
        g.beginPath(); g.roundRect(barX, barY, barW * shotPower, barH, 5); g.fill();
      }
      g.fillStyle = 'rgba(254,250,224,0.75)';
      g.font = '12px sans-serif';
      g.textAlign = 'left';
      g.fillText(`击球力度 ${Math.round(shotPower * 100)}%`, barX + barW + 12, barY + 9);
      g.textAlign = 'right';
      g.fillText('拖动母球反方向蓄力 · 右键/ESC取消击球', TX + TW, barY + 9);

      // Toast Notification
      if (toastTimer > 0) {
        g.save();
        g.globalAlpha = clamp(toastTimer * 1.4, 0, 1);
        g.fillStyle = 'rgba(28,18,12,0.9)';
        g.strokeStyle = '#d4a373';
        g.lineWidth = 1.6;
        g.beginPath(); g.roundRect(VW * 0.5 - 210, TY + 14, 420, 34, 10); g.fill(); g.stroke();
        g.fillStyle = '#fefae0';
        g.font = 'bold 14px sans-serif';
        g.textAlign = 'center';
        g.fillText(toast, VW * 0.5, TY + 36);
        g.restore();
      }

      // Stage Clear or Game Over Modal
      if (state === 'stageClear' || state === 'gameover') {
        g.fillStyle = 'rgba(12,8,5,0.76)';
        g.fillRect(0, 0, VW, VH);
        g.fillStyle = '#24150d';
        g.strokeStyle = '#d4a373';
        g.lineWidth = 3;
        g.beginPath(); g.roundRect(VW * 0.5 - 190, VH * 0.5 - 118, 380, 236, 18); g.fill(); g.stroke();
        g.textAlign = 'center';
        g.fillStyle = state === 'stageClear' ? '#d4a373' : '#ef4444';
        g.font = 'bold 28px Georgia, serif';
        g.fillText(state === 'stageClear' ? '清台大捷！' : '机会耗尽', VW * 0.5, VH * 0.5 - 64);
        g.fillStyle = '#fefae0';
        g.font = '18px sans-serif';
        g.fillText(`当前总分: ${score}  (最高 ${bestScore})`, VW * 0.5, VH * 0.5 - 18);
        g.fillStyle = 'rgba(254,250,224,0.78)';
        g.font = '14px sans-serif';
        g.fillText(state === 'stageClear' ? '容错次数已补充，准备迎接更难阵型！' : `累计进球 ${totalPotted} 颗`, VW * 0.5, VH * 0.5 + 16);
        g.fillStyle = '#165b33';
        g.strokeStyle = '#d4a373';
        g.lineWidth = 2;
        g.beginPath(); g.roundRect(VW * 0.5 - 92, VH * 0.5 + 46, 184, 42, 10); g.fill(); g.stroke();
        g.fillStyle = '#fefae0';
        g.font = 'bold 16px sans-serif';
        g.fillText(state === 'stageClear' ? '进入下一关 →' : '重新开局', VW * 0.5, VH * 0.5 + 73);
      }

      g.restore();
    }

    // Pointer & Keyboard Controls
    const onContext = (e) => {
      e.preventDefault();
      if (dragging) { dragging = false; shotPower = 0; }
    };

    const onPointerDown = (e) => {
      if (e.button === 2) { dragging = false; shotPower = 0; return; }
      const pt = toTable(e.clientX, e.clientY);

      if (state === 'stageClear') {
        lives = Math.min(9, lives + 3);
        setupRack(stageIdx + 1);
        ctx.audio.sfx('click', 'wood');
        return;
      }
      if (state === 'gameover') {
        resetGame();
        return;
      }
      if (state === 'place') {
        const px = clamp(pt.x, TX + BALL_R + 6, BAULK_X - BALL_R - 4);
        const py = clamp(pt.y, TY + BALL_R + 6, TY + TH - BALL_R - 6);
        const overlap = balls.some((b) => !b.cue && !b.potted && dist(px, py, b.x, b.y) < BALL_R * 2.15);
        if (!overlap) {
          cueBall.x = px; cueBall.y = py;
          state = 'aim';
          ctx.audio.sfx('click', 'wood');
          showToast('摆球完成！拖动母球反方向蓄力击球', 1.6);
        } else {
          showToast('此处与其他球重叠，请换个位置摆放', 1.4);
        }
        return;
      }
      if (state === 'aim') {
        dragging = true;
        dragX = pt.x; dragY = pt.y;
        updateAimFromDrag();
      }
    };

    function updateAimFromDrag() {
      const dx = cueBall.x - dragX;
      const dy = cueBall.y - dragY;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        aimAngle = Math.atan2(dy, dx);
        shotPower = clamp((d - 10) / 175, 0, 1);
      } else {
        shotPower = 0;
      }
    }

    const onPointerMove = (e) => {
      const pt = toTable(e.clientX, e.clientY);
      if (state === 'place') {
        const px = clamp(pt.x, TX + BALL_R + 6, BAULK_X - BALL_R - 4);
        const py = clamp(pt.y, TY + BALL_R + 6, TY + TH - BALL_R - 6);
        cueBall.x = px; cueBall.y = py;
        return;
      }
      if (!dragging || state !== 'aim') return;
      dragX = pt.x; dragY = pt.y;
      updateAimFromDrag();
    };

    const onPointerUp = () => {
      if (!dragging) return;
      if (state === 'aim' && shotPower >= 0.05) shootCueBall();
      else { dragging = false; shotPower = 0; }
    };

    ctx.onKey((e) => {
      if (e.code === 'Escape') { dragging = false; shotPower = 0; }
      if (e.code === 'Space' && (state === 'stageClear' || state === 'gameover')) {
        e.preventDefault();
        if (state === 'stageClear') { lives = Math.min(9, lives + 3); setupRack(stageIdx + 1); }
        else resetGame();
      }
    });

    canvas.addEventListener('contextmenu', onContext);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('contextmenu', onContext);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onResize(() => {
      const sz = hi.resize();
      w = sz.w; h = sz.h;
      computeLayout();
    });

    computeLayout();
    resetGame();

    ctx.raf((dt) => {
      if (state === 'rolling') stepPhysics(dt);
      if (strikeAnim > 0) strikeAnim = Math.max(0, strikeAnim - dt * 6.5);
      if (toastTimer > 0) toastTimer = Math.max(0, toastTimer - dt);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.94; p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = pocketAnims.length - 1; i >= 0; i--) {
        pocketAnims[i].life -= dt;
        if (pocketAnims[i].life <= 0) pocketAnims.splice(i, 1);
      }

      render();
    });

    return {
      destroy() {},
      restart() { resetGame(); },
    };
  },
};
