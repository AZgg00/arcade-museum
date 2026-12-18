// p043 (#151) 双人英式8球台球 (2P English 8-Ball Pool)
// Visual Style: 经典英式呢绒台球室 (古典与桌游) | Palette: ['#14532d', '#d97706', '#fef3c7']

export default {
  id: 'p043',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    canvas.style.touchAction = 'none';
    let W = screen.w;
    let H = screen.h;

    const BALL_COLORS = {
      1: '#eab308', 2: '#2563eb', 3: '#dc2626', 4: '#7c3aed',
      5: '#ea580c', 6: '#16a34a', 7: '#991b1b', 8: '#18181b',
      9: '#eab308', 10: '#2563eb', 11: '#dc2626', 12: '#7c3aed',
      13: '#ea580c', 14: '#16a34a', 15: '#991b1b',
    };

    const keys = new Set();
    let tbl = { x: 80, y: 90, w: 640, h: 320, rail: 26, r: 12, pr: 22 };
    let pockets = [];
    let balls = [];
    let particles = [];
    let pocketAnims = [];
    let popups = [];

    let phase = 'title'; // 'title' | 'aim' | 'moving' | 'ballInHand' | 'over'
    let turn = 0; // 0 = P1, 1 = P2
    let groups = [null, null]; // 'solid' | 'stripe' | null
    let matchWins = [0, 0];
    let winner = -1;
    let winReason = '';
    let banner = { text: '', sub: '', color: '#fef3c7', timer: 0 };

    let aimAngle = 0;
    let charging = false;
    let chargeVal = 0;
    let chargeDir = 1;
    let drag = null; // { sx, sy, cx, cy, power, angle, valid }
    let placingCue = false;
    let hoverPt = { x: 0, y: 0 };

    // Turn tracking
    let firstHitNum = null;
    let pottedThisTurn = [];
    let scratchedThisTurn = false;
    let shotStartRem = [7, 7];
    let isBreakShot = true;
    let moveElapsed = 0;
    let shake = 0;
    let time = 0;

    function computeTable() {
      const topHud = 66;
      const botPad = 30;
      const sidePad = clamp(W * 0.06, 28, 72);
      const availW = Math.max(260, W - sidePad * 2);
      const availH = Math.max(160, H - topHud - botPad);
      const rail = clamp(Math.min(availW, availH) * 0.068, 18, 30);

      // 2:1 classic billiard felt aspect ratio
      let fw = availW - rail * 2;
      let fh = fw * 0.5;
      if (fh > availH - rail * 2) {
        fh = availH - rail * 2;
        fw = fh * 2;
      }
      const fx = Math.round((W - fw) * 0.5);
      const fy = Math.round(topHud + (availH - fh) * 0.5);
      const br = clamp(fh * 0.036, 8.5, 13.5);
      const pr = br * 1.72;

      tbl = { x: fx, y: fy, w: fw, h: fh, rail, r: br, pr };
      const inset = br * 0.18;
      pockets = [
        { x: fx + inset, y: fy + inset, corner: true },
        { x: fx + fw * 0.5, y: fy - br * 0.25, corner: false },
        { x: fx + fw - inset, y: fy + inset, corner: true },
        { x: fx + inset, y: fy + fh - inset, corner: true },
        { x: fx + fw * 0.5, y: fy + fh + br * 0.25, corner: false },
        { x: fx + fw - inset, y: fy + fh - inset, corner: true },
      ];
    }

    function ballGroup(num) {
      if (num === 0) return 'cue';
      if (num === 8) return 'eight';
      return num <= 7 ? 'solid' : 'stripe';
    }

    function remainingFor(playerIdx) {
      const grp = groups[playerIdx];
      if (!grp) return 7;
      return balls.filter((b) => !b.potted && ballGroup(b.num) === grp).length;
    }

    function cueBall() {
      return balls[0];
    }

    function showBanner(text, sub = '', color = '#fef3c7', dur = 1.9) {
      banner = { text, sub, color, timer: dur };
    }

    function spawnBurst(x, y, color, count = 10, spd = 120) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.35 + Math.random() * 0.75);
        particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: 0.35 + Math.random() * 0.35, maxLife: 0.7,
          r: 1.8 + Math.random() * 2.4, color,
        });
      }
    }

    function addPopup(x, y, text, color = '#fef3c7') {
      popups.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
    }

    function sfxClack(intensity) {
      const v = clamp(intensity / 520, 0.06, 0.55);
      const pitch = 1050 + Math.min(480, intensity * 0.5) + (Math.random() - 0.5) * 140;
      ctx.audio.playTone(pitch, 0.032, 'triangle', v * 0.85, pitch * 0.55);
      ctx.audio.playNoise(0.024, v * 0.55, 2200, 6800);
    }

    function sfxCushion(intensity) {
      const v = clamp(intensity / 500, 0.05, 0.36);
      ctx.audio.playTone(155, 0.06, 'sine', v, 70);
      ctx.audio.playNoise(0.035, v * 0.35, 180, 900);
    }

    function sfxPocket() {
      ctx.audio.playTone(230, 0.11, 'triangle', 0.34, 92);
      ctx.audio.playNoise(0.08, 0.22, 300, 1400);
    }

    function rackBalls() {
      balls = [];
      const r = tbl.r;
      const cueX = tbl.x + tbl.w * 0.24;
      const cueY = tbl.y + tbl.h * 0.5;
      balls.push({
        num: 0, x: cueX, y: cueY, vx: 0, vy: 0, r, potted: false, spin: 0,
      });

      // Standard 8-ball rack: 8 in center (row 2 col 1), bottom corners one solid + one stripe
      const rackOrder = [
        1,
        9, 2,
        10, 8, 3,
        4, 11, 5, 12,
        13, 6, 14, 7, 15,
      ];
      const footX = tbl.x + tbl.w * 0.72;
      const footY = tbl.y + tbl.h * 0.5;
      const stepX = r * Math.sqrt(3) + 0.6;
      const stepY = r * 2 + 0.7;
      let idx = 0;
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col <= row; col++) {
          const num = rackOrder[idx++];
          const bx = footX + row * stepX;
          const by = footY + (col - row * 0.5) * stepY;
          balls.push({
            num, x: bx, y: by, vx: 0, vy: 0, r, potted: false, spin: Math.random() * 6.28,
          });
        }
      }
    }

    function autoAimCue() {
      const cb = cueBall();
      if (!cb || cb.potted) return;
      const grp = groups[turn];
      let target = null;
      let bestD = Infinity;
      for (const b of balls) {
        if (b.num === 0 || b.potted) continue;
        const bg = ballGroup(b.num);
        const valid = grp
          ? (remainingFor(turn) > 0 ? bg === grp : bg === 'eight')
          : bg !== 'eight';
        if (!valid) continue;
        const d = dist(cb.x, cb.y, b.x, b.y);
        if (d < bestD) { bestD = d; target = b; }
      }
      aimAngle = target ? Math.atan2(target.y - cb.y, target.x - cb.x) : 0;
    }

    function startRack(keepWins = true) {
      if (!keepWins) matchWins = [0, 0];
      computeTable();
      rackBalls();
      particles = [];
      pocketAnims = [];
      popups = [];
      groups = [null, null];
      turn = (matchWins[0] + matchWins[1]) % 2;
      winner = -1;
      winReason = '';
      isBreakShot = true;
      charging = false;
      chargeVal = 0;
      drag = null;
      placingCue = false;
      phase = 'aim';
      autoAimCue();
      showBanner(`P${turn + 1} 开球！`, '拖拽母球反向蓄力 或 键盘瞄准击球', '#fef3c7', 2.0);
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const gName = (gType) => (gType === 'solid' ? '全色(1-7)' : gType === 'stripe' ? '花色(9-15)' : '未分阵');
      const p1Txt = `P1[${gName(groups[0])}] 胜${matchWins[0]}`;
      const p2Txt = `P2[${gName(groups[1])}] 胜${matchWins[1]}`;
      const act = phase === 'ballInHand' ? `P${turn + 1} 自由球摆位` : `轮到 P${turn + 1}`;
      ctx.setHudInfo(`${p1Txt}  |  ${act}  |  ${p2Txt}`);
      ctx.reportScore(matchWins[0] + matchWins[1]);
    }

    function shootCue(angle, power) {
      const cb = cueBall();
      if (!cb || cb.potted || phase !== 'aim') return;
      const p = clamp(power, 0.08, 1);
      const maxSpd = clamp(tbl.w * 1.55, 760, 1080);
      const spd = maxSpd * (0.14 + 0.86 * Math.pow(p, 1.15));
      cb.vx = Math.cos(angle) * spd;
      cb.vy = Math.sin(angle) * spd;
      firstHitNum = null;
      pottedThisTurn = [];
      scratchedThisTurn = false;
      shotStartRem = [remainingFor(0), remainingFor(1)];
      moveElapsed = 0;
      charging = false;
      chargeVal = 0;
      drag = null;
      phase = 'moving';

      // Cue strike juice
      ctx.audio.playTone(190 + p * 140, 0.06, 'triangle', 0.35 + p * 0.25, 85);
      ctx.audio.playNoise(0.035, 0.18 + p * 0.2, 1200, 4800);
      spawnBurst(cb.x - Math.cos(angle) * cb.r, cb.y - Math.sin(angle) * cb.r, '#7dd3fc', 7, 70 + p * 60);
      if (p > 0.78) shake = Math.max(shake, p * 5.5);
    }

    function isValidCuePos(x, y) {
      const r = tbl.r;
      const minX = tbl.x + r + 2;
      const maxX = isBreakShot ? tbl.x + tbl.w * 0.28 : tbl.x + tbl.w - r - 2;
      const minY = tbl.y + r + 2;
      const maxY = tbl.y + tbl.h - r - 2;
      if (x < minX || x > maxX || y < minY || y > maxY) return false;
      for (const b of balls) {
        if (b.num === 0 || b.potted) continue;
        if (dist(x, y, b.x, b.y) < r * 2.12) return false;
      }
      return true;
    }

    function placeCueSafely(tx, ty) {
      const r = tbl.r;
      const maxX = isBreakShot ? tbl.x + tbl.w * 0.28 : tbl.x + tbl.w - r - 2;
      let cx = clamp(tx, tbl.x + r + 2, maxX);
      let cy = clamp(ty, tbl.y + r + 2, tbl.y + tbl.h - r - 2);
      if (!isValidCuePos(cx, cy)) {
        // Spiral search for nearest valid spot
        let found = false;
        for (let rad = r; rad < tbl.h && !found; rad += r * 0.7) {
          for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
            const nx = cx + Math.cos(a) * rad;
            const ny = cy + Math.sin(a) * rad;
            if (isValidCuePos(nx, ny)) { cx = nx; cy = ny; found = true; break; }
          }
        }
      }
      const cb = cueBall();
      cb.x = cx;
      cb.y = cy;
      cb.vx = 0;
      cb.vy = 0;
      cb.potted = false;
    }

    function resolveTurn() {
      const shooter = turn;
      const opp = 1 - turn;
      const eightPotted = pottedThisTurn.includes(8);
      const objPotted = pottedThisTurn.filter((n) => n !== 0 && n !== 8);
      const myGroupBefore = groups[shooter];
      const remBefore = shotStartRem[shooter];

      // Check 8-ball outcome first
      if (eightPotted) {
        const clearedBeforeShot = myGroupBefore !== null && remBefore === 0;
        const legalFirstHit = firstHitNum === 8;
        if (clearedBeforeShot && !scratchedThisTurn && legalFirstHit) {
          finishRack(shooter, `P${shooter + 1} 清台打进黑8绝杀！`);
        } else {
          const reason = scratchedThisTurn
            ? `P${shooter + 1} 黑8同时母球落袋犯规！`
            : `P${shooter + 1} 过早打进黑8判负！`;
          finishRack(opp, reason);
        }
        return;
      }

      // Determine foul
      let foulReason = '';
      if (scratchedThisTurn) {
        foulReason = '母球落袋犯规';
      } else if (firstHitNum === null) {
        foulReason = '空杆未碰球犯规';
      } else if (myGroupBefore !== null) {
        const hitGrp = ballGroup(firstHitNum);
        const needEight = remBefore === 0;
        if (needEight && hitGrp !== 'eight') foulReason = '需先击打黑8犯规';
        else if (!needEight && hitGrp !== myGroupBefore) foulReason = '先碰对手目标球犯规';
      } else if (firstHitNum === 8 && !isBreakShot) {
        foulReason = '未清台先碰黑8犯规';
      }

      // Assign groups on first legal pot when table is open
      let assignedNow = false;
      if (!foulReason && groups[0] === null && objPotted.length > 0 && !isBreakShot) {
        const firstGrp = ballGroup(objPotted[0]);
        if (firstGrp === 'solid' || firstGrp === 'stripe') {
          groups[shooter] = firstGrp;
          groups[opp] = firstGrp === 'solid' ? 'stripe' : 'solid';
          assignedNow = true;
          const label = firstGrp === 'solid' ? '全色 (1-7)' : '花色 (9-15)';
          showBanner(`P${shooter + 1} 锁定${label}！`, '精准进球，继续连杆！', '#facc15', 2.2);
          ctx.audio.sfx('score', 'wood');
        }
      }

      isBreakShot = false;

      if (foulReason) {
        turn = opp;
        phase = 'ballInHand';
        placeCueSafely(tbl.x + tbl.w * 0.25, tbl.y + tbl.h * 0.5);
        hoverPt = { x: cueBall().x, y: cueBall().y };
        showBanner(`犯规 · P${turn + 1} 自由球！`, `${foulReason}，点击/拖动摆放母球`, '#fca5a5', 2.3);
        ctx.audio.sfx('error');
        updateHud();
        return;
      }

      // Did shooter pot a valid ball?
      const myGrp = groups[shooter];
      const pottedOwn = myGrp
        ? objPotted.some((n) => ballGroup(n) === myGrp)
        : objPotted.length > 0;

      if (pottedOwn) {
        if (!assignedNow) {
          const rem = remainingFor(shooter);
          const sub = myGrp && rem === 0 ? '已清台！瞄准黑8绝杀！' : '手感火热，继续击球！';
          showBanner(`P${shooter + 1} 精彩连杆！`, sub, '#fde68a', 1.7);
          ctx.audio.sfx('score', 'wood');
        }
      } else {
        turn = opp;
        const rem = remainingFor(turn);
        const sub = groups[turn] && rem === 0 ? '已清台！打进黑8即胜！' : '轮换击球';
        showBanner(`轮到 P${turn + 1}`, sub, '#fef3c7', 1.3);
      }

      phase = 'aim';
      autoAimCue();
      updateHud();
    }

    function finishRack(winIdx, reason) {
      winner = winIdx;
      winReason = reason;
      matchWins[winIdx] += 1;
      phase = 'over';
      shake = 10;
      spawnBurst(W * 0.5, H * 0.45, '#d97706', 32, 240);
      spawnBurst(W * 0.5, H * 0.45, '#fef3c7', 24, 190);
      ctx.audio.sfx('win');
      ctx.reportState('won');
      updateHud();
    }

    function stepPhysics(dt) {
      const substeps = 8;
      const subDt = dt / substeps;
      const frictionPerSec = 0.44; // smooth English baize roll
      const frictionStep = Math.pow(frictionPerSec, subDt);
      const minX = tbl.x + tbl.r;
      const maxX = tbl.x + tbl.w - tbl.r;
      const minY = tbl.y + tbl.r;
      const maxY = tbl.y + tbl.h - tbl.r;
      const pocketMouth = tbl.pr * 1.12;

      for (let s = 0; s < substeps; s++) {
        // Move & check pockets / cushions
        for (const b of balls) {
          if (b.potted) continue;
          b.x += b.vx * subDt;
          b.y += b.vy * subDt;
          b.vx *= frictionStep;
          b.vy *= frictionStep;

          const spd = Math.hypot(b.vx, b.vy);
          b.spin += spd * subDt * 0.04;
          if (spd < 5.5) {
            b.vx = 0;
            b.vy = 0;
          }

          // Check pocket capture
          let inPocket = false;
          let nearPocket = false;
          for (const p of pockets) {
            const d = dist(b.x, b.y, p.x, p.y);
            if (d < tbl.pr * 0.92) {
              inPocket = true;
              b.potted = true;
              b.vx = 0;
              b.vy = 0;
              pocketAnims.push({
                num: b.num, x: b.x, y: b.y, px: p.x, py: p.y, t: 0, dur: 0.34, r: b.r,
              });
              sfxPocket();
              if (b.num === 0) {
                scratchedThisTurn = true;
                spawnBurst(p.x, p.y, '#fca5a5', 14, 120);
                addPopup(p.x, p.y - 12, '母球落袋!', '#fca5a5');
              } else {
                pottedThisTurn.push(b.num);
                const col = BALL_COLORS[b.num] || '#fef3c7';
                spawnBurst(p.x, p.y, col, 16, 150);
                addPopup(p.x, p.y - 12, b.num === 8 ? '黑8落袋!' : `#${b.num} 进袋!`, '#fde68a');
              }
              break;
            }
            if (d < pocketMouth) nearPocket = true;
          }
          if (inPocket) continue;

          // Cushion bounce (skip strict wall clamping right inside pocket mouth)
          if (!nearPocket) {
            if (b.x < minX) {
              b.x = minX;
              b.vx = Math.abs(b.vx) * 0.84;
              sfxCushion(Math.abs(b.vx));
            } else if (b.x > maxX) {
              b.x = maxX;
              b.vx = -Math.abs(b.vx) * 0.84;
              sfxCushion(Math.abs(b.vx));
            }
            if (b.y < minY) {
              b.y = minY;
              b.vy = Math.abs(b.vy) * 0.84;
              sfxCushion(Math.abs(b.vy));
            } else if (b.y > maxY) {
              b.y = maxY;
              b.vy = -Math.abs(b.vy) * 0.84;
              sfxCushion(Math.abs(b.vy));
            }
          } else {
            // Soft outer boundary so ball doesn't fly out behind pocket
            const pad = tbl.pr * 0.7;
            b.x = clamp(b.x, tbl.x - pad, tbl.x + tbl.w + pad);
            b.y = clamp(b.y, tbl.y - pad, tbl.y + tbl.h + pad);
          }
        }

        // Elastic ball-ball collisions
        for (let i = 0; i < balls.length; i++) {
          const a = balls[i];
          if (a.potted) continue;
          for (let j = i + 1; j < balls.length; j++) {
            const b = balls[j];
            if (b.potted) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minD = a.r + b.r;
            const d2 = dx * dx + dy * dy;
            if (d2 >= minD * minD || d2 < 1e-8) continue;

            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = (minD - d) * 0.505;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const e = 0.94;
              const imp = -(1 + e) * vn * 0.5;
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              b.vx += imp * nx;
              b.vy += imp * ny;

              if (a.num === 0 && firstHitNum === null) firstHitNum = b.num;
              else if (b.num === 0 && firstHitNum === null) firstHitNum = a.num;

              const hitMag = Math.abs(vn);
              if (hitMag > 28) {
                sfxClack(hitMag);
                if (hitMag > 240) {
                  spawnBurst((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#fef3c7', 5, 90);
                  shake = Math.max(shake, Math.min(5, hitMag * 0.006));
                }
              }
            }
          }
        }
      }
    }

    // Raycast from cue ball along aimAngle to show ghost-ball & deflection preview
    function computeAimRay(angle) {
      const cb = cueBall();
      if (!cb || cb.potted) return null;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const r = cb.r;

      let bestT = Infinity;
      let hitBall = null;

      // Wall intersections
      const minX = tbl.x + r;
      const maxX = tbl.x + tbl.w - r;
      const minY = tbl.y + r;
      const maxY = tbl.y + tbl.h - r;
      if (dx > 1e-5) bestT = Math.min(bestT, (maxX - cb.x) / dx);
      if (dx < -1e-5) bestT = Math.min(bestT, (minX - cb.x) / dx);
      if (dy > 1e-5) bestT = Math.min(bestT, (maxY - cb.y) / dy);
      if (dy < -1e-5) bestT = Math.min(bestT, (minY - cb.y) / dy);

      // Ball intersections (circle of radius 2r)
      const rr = (r * 2) * (r * 2);
      for (const b of balls) {
        if (b.num === 0 || b.potted) continue;
        const fx = b.x - cb.x;
        const fy = b.y - cb.y;
        const proj = fx * dx + fy * dy;
        if (proj <= 0) continue;
        const perp2 = fx * fx + fy * fy - proj * proj;
        if (perp2 >= rr) continue;
        const t = proj - Math.sqrt(rr - perp2);
        if (t > 0 && t < bestT) {
          bestT = t;
          hitBall = b;
        }
      }
      if (!Number.isFinite(bestT)) return null;
      const gx = cb.x + dx * bestT;
      const gy = cb.y + dy * bestT;
      return { gx, gy, hitBall };
    }

    // Input Helpers (Mouse + Touch bridged seamlessly by core/touch.js)
    function canvasPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    }

    function onPointerDown(e) {
      const pt = canvasPoint(e);
      hoverPt = pt;
      if (phase === 'title') {
        ctx.audio.sfx('click', 'wood');
        startRack(false);
        return;
      }
      if (phase === 'over') {
        ctx.audio.sfx('click', 'wood');
        startRack(true);
        return;
      }
      if (phase === 'ballInHand') {
        if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && turn !== 0) || (e.__arcadeSide === 'P2' && turn !== 1))) return;
        placingCue = true;
        placeCueSafely(pt.x, pt.y);
        return;
      }
      if (phase === 'aim') {
        if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && turn !== 0) || (e.__arcadeSide === 'P2' && turn !== 1))) return;
        const cb = cueBall();
        if (!cb || cb.potted) return;
        drag = { sx: pt.x, sy: pt.y, cx: pt.x, cy: pt.y, power: 0, angle: aimAngle, valid: false };
      }
    }

    function onPointerMove(e) {
      if (e.__arcadeSide && (phase === 'ballInHand' || phase === 'aim') && ((e.__arcadeSide === 'P1' && turn !== 0) || (e.__arcadeSide === 'P2' && turn !== 1))) {
        return;
      }
      const pt = canvasPoint(e);
      hoverPt = pt;
      if (phase === 'ballInHand') {
        placeCueSafely(pt.x, pt.y);
        return;
      }
      if (drag && phase === 'aim') {
        const cb = cueBall();
        drag.cx = pt.x;
        drag.cy = pt.y;
        // Pull-back slingshot vector from pointer toward cue ball
        const vx = cb.x - pt.x;
        const vy = cb.y - pt.y;
        const pullD = Math.hypot(vx, vy);
        const maxPull = clamp(tbl.h * 0.52, 110, 175);
        if (pullD > cb.r * 1.15) {
          drag.angle = Math.atan2(vy, vx);
          aimAngle = drag.angle;
          drag.power = clamp((pullD - cb.r * 1.15) / maxPull, 0, 1);
          drag.valid = drag.power >= 0.05;
        } else {
          drag.power = 0;
          drag.valid = false;
        }
      }
    }

    function onPointerUp() {
      if (placingCue && phase === 'ballInHand') {
        placingCue = false;
        phase = 'aim';
        autoAimCue();
        ctx.audio.sfx('click', 'wood');
        updateHud();
        return;
      }
      if (drag && phase === 'aim') {
        const { angle, power, valid } = drag;
        drag = null;
        if (valid) shootCue(angle, power);
      }
    }

    canvas.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
    });

    // Keyboard Controls (P1: WASD + Space/F, P2: IJKL/Arrows + O/Enter)
    const isP1Fire = (code) => code === 'Space' || code === 'KeyF';
    const isP2Fire = (code) => code === 'Enter';

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);

      if (phase === 'title' && (isP1Fire(e.code) || isP2Fire(e.code))) {
        ctx.audio.sfx('click', 'wood');
        startRack(false);
        return;
      }
      if (phase === 'over' && (isP1Fire(e.code) || isP2Fire(e.code))) {
        ctx.audio.sfx('click', 'wood');
        startRack(true);
        return;
      }
      if (phase === 'ballInHand') {
        const activeFire = turn === 0 ? isP1Fire(e.code) : isP2Fire(e.code);
        if (activeFire) {
          phase = 'aim';
          autoAimCue();
          ctx.audio.sfx('click', 'wood');
          updateHud();
        }
        return;
      }
      if (phase === 'aim' && !e.repeat) {
        const activeFire = turn === 0 ? isP1Fire(e.code) : isP2Fire(e.code);
        if (activeFire && !charging) {
          charging = true;
          chargeVal = 0.08;
          chargeDir = 1;
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
      if (phase === 'aim' && charging) {
        const activeFire = turn === 0 ? isP1Fire(e.code) : isP2Fire(e.code);
        if (activeFire) {
          shootCue(aimAngle, chargeVal);
        }
      }
    }, 'keyup');

    ctx.onResize(() => {
      const prev = { ...tbl };
      const sz = screen.resize();
      W = sz.w;
      H = sz.h;
      computeTable();
      // Preserve relative ball coordinates cleanly on resize
      if (balls.length && prev.w > 0 && prev.h > 0) {
        for (const b of balls) {
          const rx = (b.x - prev.x) / prev.w;
          const ry = (b.y - prev.y) / prev.h;
          b.x = tbl.x + clamp(rx, 0.03, 0.97) * tbl.w;
          b.y = tbl.y + clamp(ry, 0.05, 0.95) * tbl.h;
          b.r = tbl.r;
        }
      }
    });

    function update(dt) {
      time += dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 26);
      if (banner.timer > 0) banner.timer = Math.max(0, banner.timer - dt);

      // Update particles & pocket animations
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = pocketAnims.length - 1; i >= 0; i--) {
        pocketAnims[i].t += dt;
        if (pocketAnims[i].t >= pocketAnims[i].dur) pocketAnims.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        popups[i].y -= 26 * dt;
        popups[i].life -= dt;
        if (popups[i].life <= 0) popups.splice(i, 1);
      }

      if (phase === 'ballInHand') {
        const cb = cueBall();
        const spd = tbl.h * 0.72;
        const dx = (turn === 0
          ? (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)
          : (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0));
        const dy = (turn === 0
          ? (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0)
          : (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0));
        if (dx || dy) placeCueSafely(cb.x + dx * spd * dt, cb.y + dy * spd * dt);
      }

      if (phase === 'aim') {
        const left = turn === 0 ? keys.has('KeyA') : keys.has('ArrowLeft');
        const right = turn === 0 ? keys.has('KeyD') : keys.has('ArrowRight');
        const fine = turn === 0
          ? (keys.has('KeyW') || keys.has('KeyS'))
          : (keys.has('ArrowUp') || keys.has('ArrowDown'));
        const rotSpd = fine ? 0.55 : 1.85;
        if (left) aimAngle -= rotSpd * dt;
        if (right) aimAngle += rotSpd * dt;

        if (charging) {
          chargeVal += chargeDir * dt * 1.15;
          if (chargeVal >= 1) { chargeVal = 1; chargeDir = -1; }
          if (chargeVal <= 0.1) { chargeVal = 0.1; chargeDir = 1; }
        }
      }

      if (phase === 'moving') {
        moveElapsed += dt;
        stepPhysics(dt);
        const anyMoving = balls.some((b) => !b.potted && (b.vx !== 0 || b.vy !== 0));
        if (!anyMoving && moveElapsed > 0.12) {
          resolveTurn();
        }
      }
    }

    function drawBall(b, x, y, r, alpha = 1) {
      g.save();
      g.globalAlpha = alpha;
      // Felt shadow
      g.fillStyle = 'rgba(0, 0, 0, 0.34)';
      g.beginPath();
      g.ellipse(x + r * 0.24, y + r * 0.28, r * 1.02, r * 0.88, 0, 0, Math.PI * 2);
      g.fill();

      // Base sphere
      const isCue = b.num === 0;
      const isStripe = b.num >= 9;
      const col = isCue ? '#fef3c7' : (BALL_COLORS[b.num] || '#18181b');

      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = isStripe ? '#fef3c7' : col;
      g.fill();

      // Stripe band
      if (isStripe) {
        g.save();
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.clip();
        g.translate(x, y);
        g.rotate(b.spin * 0.35);
        g.fillStyle = col;
        g.fillRect(-r * 1.2, -r * 0.54, r * 2.4, r * 1.08);
        g.restore();
      }

      // 3D depth shading
      const shade = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      shade.addColorStop(0, 'rgba(255,255,255,0.34)');
      shade.addColorStop(0.55, 'rgba(255,255,255,0)');
      shade.addColorStop(1, 'rgba(0,0,0,0.42)');
      g.fillStyle = shade;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();

      // Number badge
      if (!isCue) {
        g.fillStyle = '#fefce8';
        g.beginPath();
        g.arc(x, y, r * 0.44, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#111827';
        g.font = `700 ${Math.max(8, Math.round(r * 0.68))}px system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(b.num), x, y + 0.5);
      } else {
        // Subtle red English cue-ball dot
        g.fillStyle = 'rgba(185, 28, 28, 0.55)';
        g.beginPath();
        g.arc(x + Math.cos(b.spin) * r * 0.35, y + Math.sin(b.spin) * r * 0.35, r * 0.14, 0, Math.PI * 2);
        g.fill();
      }

      // Specular glint
      g.fillStyle = 'rgba(255,255,255,0.58)';
      g.beginPath();
      g.ellipse(x - r * 0.32, y - r * 0.34, r * 0.24, r * 0.14, -0.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawTable() {
      // Parlor wood backdrop
      ctx.styles.drawWood(g, W, H, '#2b1810', 'rgba(15, 7, 3, 0.28)');
      // Overhead billiard lamp pool glow
      const lamp = g.createRadialGradient(W * 0.5, tbl.y + tbl.h * 0.5, 40, W * 0.5, tbl.y + tbl.h * 0.5, Math.max(W, H) * 0.65);
      lamp.addColorStop(0, 'rgba(254, 243, 199, 0.13)');
      lamp.addColorStop(0.6, 'rgba(20, 83, 45, 0.06)');
      lamp.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
      g.fillStyle = lamp;
      g.fillRect(0, 0, W, H);

      const { x, y, w, h, rail } = tbl;
      const ox = x - rail;
      const oy = y - rail;
      const ow = w + rail * 2;
      const oh = h + rail * 2;

      // Table drop shadow
      g.save();
      g.fillStyle = 'rgba(0,0,0,0.48)';
      g.beginPath();
      g.roundRect(ox + 6, oy + 10, ow, oh, 18);
      g.fill();

      // Mahogany outer rail
      const woodGrad = g.createLinearGradient(ox, oy, ox, oy + oh);
      woodGrad.addColorStop(0, '#6b3416');
      woodGrad.addColorStop(0.5, '#4a210c');
      woodGrad.addColorStop(1, '#311406');
      g.fillStyle = woodGrad;
      g.beginPath();
      g.roundRect(ox, oy, ow, oh, 16);
      g.fill();
      g.strokeStyle = '#92400e';
      g.lineWidth = 2;
      g.stroke();

      // Brass corner plates (#d97706)
      const brass = g.createLinearGradient(ox, oy, ox + 36, oy + 36);
      brass.addColorStop(0, '#fde68a');
      brass.addColorStop(0.45, '#d97706');
      brass.addColorStop(1, '#78350f');
      g.fillStyle = brass;
      const cs = rail * 1.45;
      const corners = [
        [ox, oy], [ox + ow - cs, oy], [ox, oy + oh - cs], [ox + ow - cs, oy + oh - cs],
      ];
      for (const [cx, cy] of corners) {
        g.beginPath();
        g.roundRect(cx, cy, cs, cs, 10);
        g.fill();
      }
      // Side pocket brass plates
      g.fillRect(x + w * 0.5 - rail * 0.85, oy, rail * 1.7, rail * 0.55);
      g.fillRect(x + w * 0.5 - rail * 0.85, oy + oh - rail * 0.55, rail * 1.7, rail * 0.55);

      // Emerald English baize felt
      g.save();
      g.beginPath();
      g.roundRect(x, y, w, h, 4);
      g.clip();
      ctx.styles.drawFelt(g, W, H, '#1b6b3e', '#14532d');
      // Subtle cushion shadow frame
      g.strokeStyle = 'rgba(0, 0, 0, 0.38)';
      g.lineWidth = 10;
      g.strokeRect(x, y, w, h);

      // Baulk line & English D-zone
      const baulkX = x + w * 0.25;
      g.strokeStyle = 'rgba(254, 243, 199, 0.26)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(baulkX, y + 4);
      g.lineTo(baulkX, y + h - 4);
      g.stroke();
      g.beginPath();
      g.arc(baulkX, y + h * 0.5, h * 0.17, Math.PI * 0.5, Math.PI * 1.5);
      g.stroke();
      // Foot spot
      g.fillStyle = 'rgba(254, 243, 199, 0.35)';
      g.beginPath();
      g.arc(x + w * 0.72, y + h * 0.5, 3, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Inner cushion rim bevel
      g.strokeStyle = '#0f3d22';
      g.lineWidth = 3;
      g.strokeRect(x, y, w, h);

      // Mother-of-pearl diamond sights (#fef3c7)
      g.fillStyle = '#fef3c7';
      const sights = [0.125, 0.25, 0.375, 0.625, 0.75, 0.875];
      for (const s of sights) {
        const sx = x + w * s;
        for (const sy of [oy + rail * 0.5, oy + oh - rail * 0.5]) {
          g.beginPath();
          g.arc(sx, sy, 2.6, 0, Math.PI * 2);
          g.fill();
        }
      }
      for (const s of [0.25, 0.5, 0.75]) {
        const sy = y + h * s;
        for (const sx of [ox + rail * 0.5, ox + ow - rail * 0.5]) {
          g.beginPath();
          g.arc(sx, sy, 2.6, 0, Math.PI * 2);
          g.fill();
        }
      }

      // 6 Leather Pockets
      for (const p of pockets) {
        g.fillStyle = '#09090b';
        g.beginPath();
        g.arc(p.x, p.y, tbl.pr, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#b45309';
        g.lineWidth = 2.4;
        g.stroke();
      }
      g.restore();
    }

    function drawCueAndAim() {
      const cb = cueBall();
      if (!cb || cb.potted || phase !== 'aim') return;

      const activePower = drag ? drag.power : (charging ? chargeVal : 0);
      const ray = computeAimRay(aimAngle);

      // Aiming guideline & ghost ball
      if (ray) {
        g.save();
        g.strokeStyle = 'rgba(254, 243, 199, 0.62)';
        g.lineWidth = 1.6;
        g.setLineDash([6, 6]);
        g.beginPath();
        g.moveTo(cb.x, cb.y);
        g.lineTo(ray.gx, ray.gy);
        g.stroke();

        // Ghost ball ring
        g.setLineDash([]);
        g.strokeStyle = ray.hitBall ? 'rgba(250, 204, 21, 0.75)' : 'rgba(254, 243, 199, 0.4)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(ray.gx, ray.gy, cb.r, 0, Math.PI * 2);
        g.stroke();

        // Target ball deflection vector
        if (ray.hitBall) {
          const tx = ray.hitBall.x - ray.gx;
          const ty = ray.hitBall.y - ray.gy;
          const td = Math.hypot(tx, ty) || 1;
          const len = cb.r * 5.2;
          g.strokeStyle = 'rgba(250, 204, 21, 0.85)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(ray.hitBall.x, ray.hitBall.y);
          g.lineTo(ray.hitBall.x + (tx / td) * len, ray.hitBall.y + (ty / td) * len);
          g.stroke();
        }
        g.restore();
      }

      // English wooden cue stick behind cue ball
      const pullDist = cb.r + 10 + activePower * clamp(tbl.h * 0.28, 42, 74);
      const cueLen = clamp(tbl.w * 0.34, 155, 225);
      const bx = Math.cos(aimAngle);
      const by = Math.sin(aimAngle);
      const tipX = cb.x - bx * pullDist;
      const tipY = cb.y - by * pullDist;
      const buttX = tipX - bx * cueLen;
      const buttY = tipY - by * cueLen;

      g.save();
      // Cue shadow
      g.strokeStyle = 'rgba(0,0,0,0.36)';
      g.lineWidth = 7;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(tipX + 4, tipY + 6);
      g.lineTo(buttX + 4, buttY + 6);
      g.stroke();

      // Maple shaft & ebony butt
      g.translate(tipX, tipY);
      g.rotate(aimAngle + Math.PI);
      const shaftGrad = g.createLinearGradient(0, -4, cueLen, 4);
      shaftGrad.addColorStop(0, '#fef3c7');
      shaftGrad.addColorStop(0.55, '#d97706');
      shaftGrad.addColorStop(0.65, turn === 0 ? '#7f1d1d' : '#1e3a5f');
      shaftGrad.addColorStop(1, '#1c1917');
      g.fillStyle = shaftGrad;
      g.beginPath();
      g.moveTo(0, -2.1);
      g.lineTo(cueLen, -4.8);
      g.lineTo(cueLen, 4.8);
      g.lineTo(0, 2.1);
      g.closePath();
      g.fill();

      // Brass ferrule & blue chalk tip
      g.fillStyle = '#f59e0b';
      g.fillRect(0, -2.2, 6, 4.4);
      g.fillStyle = '#38bdf8';
      g.fillRect(-2.5, -2.1, 3, 4.2);
      g.restore();

      // Power ring / meter when charging or dragging
      if (activePower > 0.02) {
        const pct = Math.round(activePower * 100);
        const col = activePower > 0.75 ? '#ef4444' : activePower > 0.42 ? '#f59e0b' : '#22c55e';
        g.save();
        g.strokeStyle = col;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(cb.x, cb.y, cb.r + 9, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * activePower);
        g.stroke();
        g.fillStyle = '#fef3c7';
        g.font = '700 12px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(`${pct}%`, cb.x, cb.y - cb.r - 14);
        g.restore();
      }
    }

    function drawHud() {
      // Top brass-trimmed scoreboard bar
      const barH = 54;
      g.save();
      g.fillStyle = 'rgba(20, 12, 8, 0.86)';
      g.fillRect(0, 0, W, barH);
      g.strokeStyle = 'rgba(217, 119, 6, 0.65)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, barH);
      g.lineTo(W, barH);
      g.stroke();

      const drawPlayerPanel = (pIdx, alignRight) => {
        const isTurn = turn === pIdx && phase !== 'over';
        const grp = groups[pIdx];
        const px = alignRight ? W - 16 : 16;
        const badgeW = Math.min(230, W * 0.36);
        const bx = alignRight ? px - badgeW : px;

        g.fillStyle = isTurn ? 'rgba(217, 119, 6, 0.24)' : 'rgba(255,255,255,0.04)';
        g.strokeStyle = isTurn ? '#f59e0b' : 'rgba(254, 243, 199, 0.18)';
        g.lineWidth = isTurn ? 2 : 1;
        g.beginPath();
        g.roundRect(bx, 7, badgeW, 40, 8);
        g.fill();
        g.stroke();

        g.fillStyle = isTurn ? '#fef3c7' : '#d6d3d1';
        g.font = '700 13px system-ui, sans-serif';
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        const grpLabel = grp === 'solid' ? '全色' : grp === 'stripe' ? '花色' : '待分阵';
        g.fillText(`P${pIdx + 1} · ${grpLabel}`, bx + 10, 20);

        g.textAlign = 'right';
        g.fillStyle = '#f59e0b';
        g.fillText(`胜 ${matchWins[pIdx]}`, bx + badgeW - 10, 20);

        // Mini remaining balls row
        const nums = grp === 'solid' ? [1, 2, 3, 4, 5, 6, 7]
          : grp === 'stripe' ? [9, 10, 11, 12, 13, 14, 15]
          : [];
        for (let i = 0; i < nums.length; i++) {
          const n = nums[i];
          const bObj = balls.find((b) => b.num === n);
          const potted = bObj ? bObj.potted : false;
          const mx = bx + 16 + i * 18;
          const my = 36;
          g.globalAlpha = potted ? 0.22 : 1;
          g.fillStyle = n >= 9 ? '#fef3c7' : BALL_COLORS[n];
          g.beginPath();
          g.arc(mx, my, 6, 0, Math.PI * 2);
          g.fill();
          if (n >= 9) {
            g.fillStyle = BALL_COLORS[n];
            g.fillRect(mx - 5.5, my - 2.4, 11, 4.8);
          }
        }
        g.globalAlpha = 1;
        if (grp && remainingFor(pIdx) === 0) {
          g.fillStyle = '#fde047';
          g.font = '700 11px system-ui, sans-serif';
          g.textAlign = 'right';
          g.fillText('瞄准黑8!', bx + badgeW - 10, 36);
        }
      };

      drawPlayerPanel(0, false);
      drawPlayerPanel(1, true);

      // Center indicator
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fef3c7';
      g.font = '700 14px Georgia, serif';
      g.fillText('英式 8 球', W * 0.5, 20);
      g.fillStyle = '#f59e0b';
      g.font = '600 11px system-ui, sans-serif';
      const statusTxt = phase === 'ballInHand'
        ? `P${turn + 1} 自由球摆位`
        : phase === 'moving' ? '球体滚动中…' : `轮到 P${turn + 1} 击球`;
      g.fillText(statusTxt, W * 0.5, 38);

      // Bottom control hint
      g.fillStyle = 'rgba(254, 243, 199, 0.72)';
      g.font = '500 12px system-ui, sans-serif';
      g.fillText(
        '拖拽母球反向拉杆蓄力击打 ｜ P1: A/D瞄准(W/S微调)+空格击球 ｜ P2: J/L瞄准(I/K微调)+O/回车击球',
        W * 0.5,
        H - 12,
      );
      g.restore();
    }

    function drawOverlay() {
      if (banner.timer > 0 && phase !== 'title' && phase !== 'over') {
        const a = clamp(banner.timer * 2.2, 0, 1);
        g.save();
        g.globalAlpha = a;
        const bw = Math.min(340, W * 0.74);
        const bx = (W - bw) * 0.5;
        const by = tbl.y + 14;
        g.fillStyle = 'rgba(15, 23, 18, 0.86)';
        g.strokeStyle = '#d97706';
        g.lineWidth = 2;
        g.beginPath();
        g.roundRect(bx, by, bw, 52, 10);
        g.fill();
        g.stroke();
        g.fillStyle = banner.color;
        g.font = '700 17px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(banner.text, W * 0.5, by + 22);
        if (banner.sub) {
          g.fillStyle = '#e7e5e4';
          g.font = '500 12px system-ui, sans-serif';
          g.fillText(banner.sub, W * 0.5, by + 40);
        }
        g.restore();
      }

      if (phase === 'title' || phase === 'over') {
        g.save();
        g.fillStyle = 'rgba(10, 18, 12, 0.72)';
        g.fillRect(0, 0, W, H);
        const cw = Math.min(440, W * 0.86);
        const ch = 228;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;

        g.fillStyle = '#143321';
        g.strokeStyle = '#d97706';
        g.lineWidth = 3;
        g.beginPath();
        g.roundRect(cx, cy, cw, ch, 16);
        g.fill();
        g.stroke();

        g.textAlign = 'center';
        g.fillStyle = '#fef3c7';
        g.font = '800 26px Georgia, serif';
        g.fillText(phase === 'title' ? '经典英式 8 球台球' : `P${winner + 1} 赢得本局！`, W * 0.5, cy + 54);

        g.fillStyle = '#fde68a';
        g.font = '600 14px system-ui, sans-serif';
        g.fillText(
          phase === 'title'
            ? '全色 (1-7) vs 花色 (9-15) · 清台后打进黑8绝杀'
            : winReason,
          W * 0.5,
          cy + 94,
        );

        g.fillStyle = '#d6d3d1';
        g.font = '500 13px system-ui, sans-serif';
        g.fillText(
          phase === 'title'
            ? 'iPad/鼠标：按住母球向后拖拽蓄力，松手出杆！'
            : `当前总比分  P1  ${matchWins[0]}  :  ${matchWins[1]}  P2`,
          W * 0.5,
          cy + 128,
        );

        // Action button
        const bw = 200;
        const bh = 44;
        const bx = (W - bw) * 0.5;
        const by = cy + 156;
        g.fillStyle = '#d97706';
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 22);
        g.fill();
        g.fillStyle = '#1c1917';
        g.font = '800 16px system-ui, sans-serif';
        g.fillText(phase === 'title' ? '开始开球 (点击/空格)' : '再来一局 (点击/空格)', W * 0.5, by + 27);
        g.restore();
      }
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawTable();

      // Pocket drop animations
      for (const pa of pocketAnims) {
        const k = clamp(pa.t / pa.dur, 0, 1);
        const px = lerp(pa.x, pa.px, k);
        const py = lerp(pa.y, pa.py, k);
        drawBall({ num: pa.num, spin: k * 6 }, px, py, pa.r * (1 - k * 0.55), 1 - k);
      }

      // Active balls
      for (const b of balls) {
        if (b.potted) continue;
        const alpha = phase === 'ballInHand' && b.num === 0 ? 0.72 + Math.sin(time * 8) * 0.2 : 1;
        drawBall(b, b.x, b.y, b.r, alpha);
      }

      // Ball-in-hand ring guide
      if (phase === 'ballInHand') {
        const cb = cueBall();
        g.save();
        g.strokeStyle = '#fde047';
        g.lineWidth = 2;
        g.setLineDash([5, 4]);
        g.beginPath();
        g.arc(cb.x, cb.y, cb.r + 7 + Math.sin(time * 7) * 2, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      drawCueAndAim();

      // Particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // Floating callout popups
      for (const pop of popups) {
        g.save();
        g.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        g.fillStyle = pop.color;
        g.font = '800 14px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(pop.text, pop.x, pop.y);
        g.restore();
      }

      g.restore();
      drawHud();
      drawOverlay();
    }

    computeTable();
    rackBalls();
    updateHud();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        startRack(false);
      },
      destroy() {},
    };
  },
};
