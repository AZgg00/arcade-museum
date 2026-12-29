// p051 - 双人黑板极速心算 (2P Chalkboard Math Duel)
// Visual Style: 教室绿黑板粉笔算式 (纸艺与印刷) | Palette: ['#1f362c', '#fde047', '#f8fafc']

export default {
  id: 'p051',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      board: '#1f362c',
      boardDark: '#16271f',
      wood: '#7c4d2b',
      woodLight: '#a66b3c',
      woodDark: '#4e2e16',
      chalk: '#f8fafc',
      chalkDim: 'rgba(248, 250, 252, 0.45)',
      yellow: '#fde047',
      p1: '#fde047',
      p1Glow: 'rgba(253, 224, 71, 0.28)',
      p2: '#67e8f9',
      p2Glow: 'rgba(103, 232, 249, 0.28)',
      pink: '#fda4af',
      green: '#86efac',
      red: '#fb7185',
      orange: '#fdba74',
    };

    const MAX_TUG = 10;
    const Q_TIMEOUT = 10.5;
    const P1_KEYS = ['KeyA', 'KeyS', 'KeyD'];
    const P2_KEYS = ['KeyJ', 'KeyK', 'KeyL'];
    const P1_LABELS = ['A', 'S', 'D'];
    const P2_LABELS = ['J', 'K', 'L'];

    let state = null;
    let rematchBtn = { x: 0, y: 0, w: 210, h: 48 };
    let cardRects = { p1: [], p2: [] };
    let hoveredCard = null;
    let hoverRematch = false;

    function randInt(min, max) {
      return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }

    function generateProblem(qNum) {
      const isGolden = qNum > 1 && qNum % 4 === 0;
      const tier = qNum <= 4 ? 1 : qNum <= 10 ? 2 : 3;
      let expr = '';
      let ans = 0;

      if (tier === 1) {
        const mode = Math.random();
        if (mode < 0.42) {
          const a = randInt(7, 29);
          const b = randInt(5, 24);
          expr = `${a} + ${b}`;
          ans = a + b;
        } else if (mode < 0.78) {
          const b = randInt(6, 22);
          const a = b + randInt(5, 28);
          expr = `${a} - ${b}`;
          ans = a - b;
        } else {
          const a = randInt(3, 9);
          const b = randInt(3, 8);
          expr = `${a} × ${b}`;
          ans = a * b;
        }
      } else if (tier === 2) {
        const mode = Math.random();
        if (mode < 0.25) {
          const a = randInt(18, 56);
          const b = randInt(14, 39);
          expr = `${a} + ${b}`;
          ans = a + b;
        } else if (mode < 0.5) {
          const b = randInt(13, 38);
          const a = b + randInt(12, 48);
          expr = `${a} - ${b}`;
          ans = a - b;
        } else if (mode < 0.78) {
          const a = randInt(4, 12);
          const b = randInt(4, 9);
          expr = `${a} × ${b}`;
          ans = a * b;
        } else {
          const b = randInt(3, 9);
          const q = randInt(4, 12);
          expr = `${b * q} ÷ ${b}`;
          ans = q;
        }
      } else {
        const mode = Math.random();
        if (mode < 0.34) {
          const a = randInt(4, 9);
          const b = randInt(3, 9);
          const cVal = randInt(4, 18);
          if (Math.random() < 0.5) {
            expr = `${a} × ${b} + ${cVal}`;
            ans = a * b + cVal;
          } else {
            const sub = randInt(3, Math.min(18, a * b - 2));
            expr = `${a} × ${b} - ${sub}`;
            ans = a * b - sub;
          }
        } else if (mode < 0.64) {
          const d = randInt(3, 8);
          const q = randInt(4, 11);
          const total = d * q;
          const a = randInt(Math.max(4, Math.floor(total * 0.25)), Math.max(6, Math.floor(total * 0.7)));
          const b = total - a;
          expr = `(${a} + ${b}) ÷ ${d}`;
          ans = q;
        } else if (mode < 0.84) {
          const a = randInt(12, 19);
          const b = randInt(3, 7);
          expr = `${a} × ${b}`;
          ans = a * b;
        } else {
          const b = randInt(24, 59);
          const a = b + randInt(17, 58);
          expr = `${a} - ${b}`;
          ans = a - b;
        }
      }

      // Build plausible distractors close to the true answer
      const opts = new Set([ans]);
      const candidates = [
        ans + 1, ans - 1, ans + 2, ans - 2,
        ans + 10, ans - 10, ans + 3, ans - 3,
        ans + 4, ans - 4, ans + 6, ans - 6,
        ans + 8, ans - 8,
      ].filter((v) => v > 0 && v !== ans);
      shuffle(candidates);
      for (const cand of candidates) {
        if (opts.size >= 3) break;
        opts.add(cand);
      }
      while (opts.size < 3) {
        opts.add(ans + opts.size + 1);
      }
      const choices = shuffle([...opts]);
      const correctIndex = choices.indexOf(ans);

      return {
        num: qNum,
        expr,
        ans,
        choices,
        correctIndex,
        isGolden,
        power: isGolden ? 2 : 1,
        tier,
      };
    }

    function spawnChalkDust(x, y, color = PAL.chalk, count = 18, speed = 170) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.85);
        state.dust.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 24,
          r: 1.8 + Math.random() * 4.2,
          color,
          life: 0.45 + Math.random() * 0.55,
          maxLife: 1.0,
        });
      }
    }

    function addPop(x, y, text, color = PAL.yellow, size = 24) {
      state.pops.push({ x, y, vy: -52, text, color, size, life: 1.15, maxLife: 1.15 });
    }

    function nextQuestion() {
      state.qNum += 1;
      state.problem = generateProblem(state.qNum);
      state.qTimer = Q_TIMEOUT;
      state.qElapsed = 0;
      state.locked = false;
      state.wipeT = 0.28;
      state.writeT = 0;
      state.cardFlash = [
        [0, 0, 0],
        [0, 0, 0],
      ];
      state.cardFlashType = [
        ['', '', ''],
        ['', '', ''],
      ];
      if (state.problem.isGolden) {
        ctx.audio.sfx('bell');
      } else {
        ctx.audio.sfx('click', 'paper');
      }
    }

    function initGame() {
      state = {
        phase: 'playing', // playing | over
        winner: -1,
        overLock: 0,
        time: 0,
        tug: 0,          // -MAX_TUG (P1 wins) .. +MAX_TUG (P2 wins)
        tugVis: 0,
        tugVel: 0,
        qNum: 0,
        problem: null,
        qTimer: Q_TIMEOUT,
        qElapsed: 0,
        locked: false,
        nextDelay: 0,
        wipeT: 0,
        writeT: 0,
        shake: 0,
        players: [
          { score: 0, streak: 0, maxStreak: 0, wrong: 0, stun: 0, fastest: Infinity, pullAnim: 0 },
          { score: 0, streak: 0, maxStreak: 0, wrong: 0, stun: 0, fastest: Infinity, pullAnim: 0 },
        ],
        cardFlash: [[0, 0, 0], [0, 0, 0]],
        cardFlashType: [['', '', ''], ['', '', '']],
        dust: [],
        pops: [],
        ambientDust: Array.from({ length: 28 }, () => ({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 1 + Math.random() * 1.8,
          vx: (Math.random() - 0.5) * 8,
          vy: -4 - Math.random() * 8,
          a: 0.08 + Math.random() * 0.16,
        })),
      };
      nextQuestion();
      ctx.reportState('playing');
      ctx.setHudInfo('P1: A/S/D 抢答 ｜ P2: J/K/L 抢答 ｜ 拉满拔河条获胜');
    }

    function finishMatch(winnerIdx) {
      state.phase = 'over';
      state.winner = winnerIdx;
      state.overLock = 0.65;
      state.shake = 14;
      const winColor = winnerIdx === 0 ? PAL.p1 : PAL.p2;
      for (let i = 0; i < 4; i++) {
        spawnChalkDust(W * (0.2 + i * 0.2), H * 0.38, i % 2 === 0 ? winColor : PAL.chalk, 24, 260);
      }
      ctx.audio.sfx('win');
      ctx.reportScore(Math.max(state.players[0].score, state.players[1].score));
      ctx.reportState('won');
      ctx.setHudInfo(`🏆 P${winnerIdx + 1} 夺得心算王！按 空格/回车 或点击再来一局`);
    }

    function handleAnswer(playerIdx, optIdx) {
      if (state.phase !== 'playing' || state.locked) return;
      const p = state.players[playerIdx];
      if (p.stun > 0) {
        ctx.audio.playTone(150, 0.06, 'sawtooth', 0.12);
        return;
      }

      const rect = (playerIdx === 0 ? cardRects.p1 : cardRects.p2)[optIdx];
      const cx = rect ? rect.x + rect.w * 0.5 : (playerIdx === 0 ? W * 0.28 : W * 0.72);
      const cy = rect ? rect.y + rect.h * 0.5 : H * 0.68;

      if (optIdx === state.problem.correctIndex) {
        // Correct!
        state.locked = true;
        p.score += 1;
        p.streak += 1;
        if (p.streak > p.maxStreak) p.maxStreak = p.streak;
        state.players[1 - playerIdx].streak = 0;

        const reactionMs = Math.max(80, Math.round(state.qElapsed * 1000));
        if (reactionMs < p.fastest) p.fastest = reactionMs;

        const speedBonus = reactionMs < 1350;
        const streakBonus = p.streak >= 3;
        let push = state.problem.power;
        if (streakBonus) push += 1;
        const dir = playerIdx === 0 ? -1 : 1;

        state.tug = clamp(state.tug + dir * push, -MAX_TUG, MAX_TUG);
        state.tugVel += dir * (8 + push * 5);
        p.pullAnim = 0.5;
        state.shake = Math.min(13, 5 + push * 2.8);
        state.cardFlash[playerIdx][optIdx] = 0.5;
        state.cardFlashType[playerIdx][optIdx] = 'ok';

        const col = playerIdx === 0 ? PAL.p1 : PAL.p2;
        spawnChalkDust(cx, cy, col, 26, 230);
        spawnChalkDust(W * 0.5 + (state.tug / MAX_TUG) * (W * 0.34), H * 0.23, col, 22, 200);

        const tag = state.problem.isGolden
          ? `★双倍暴击 +${push}!`
          : streakBonus
            ? `🔥${p.streak}连击 +${push}!`
            : speedBonus
              ? `⚡神速 ${reactionMs}ms +${push}`
              : `✓ 正确 +${push}`;
        addPop(cx, cy - 22, tag, col, 22);

        ctx.audio.sfx('score');
        if (push >= 2) {
          ctx.audio.playTone(playerIdx === 0 ? 784 : 880, 0.14, 'triangle', 0.26, 1175);
        }

        ctx.reportScore(Math.max(state.players[0].score, state.players[1].score));

        if (state.tug <= -MAX_TUG) {
          finishMatch(0);
        } else if (state.tug >= MAX_TUG) {
          finishMatch(1);
        } else {
          state.nextDelay = 0.44;
        }
      } else {
        // Wrong answer -> penalty push backwards & chalk-dust stun, question stays open for rival!
        p.wrong += 1;
        p.streak = 0;
        p.stun = 0.72;
        const backDir = playerIdx === 0 ? 1 : -1;
        state.tug = clamp(state.tug + backDir * 1, -MAX_TUG, MAX_TUG);
        state.tugVel += backDir * 7;
        state.shake = 7;
        state.cardFlash[playerIdx][optIdx] = 0.65;
        state.cardFlashType[playerIdx][optIdx] = 'bad';

        spawnChalkDust(cx, cy, PAL.red, 18, 170);
        addPop(cx, cy - 16, '✗ 答错倒退 -1', PAL.red, 19);
        ctx.audio.sfx('error');

        if (state.tug <= -MAX_TUG) {
          finishMatch(0);
        } else if (state.tug >= MAX_TUG) {
          finishMatch(1);
        }
      }
    }

    function drawChalkRect(x, y, w, h, r, stroke, fill = null, lineW = 2.5, dashed = false) {
      c.save();
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (dashed) c.setLineDash([8, 6]);
      c.strokeStyle = stroke;
      c.lineWidth = lineW;
      c.stroke();
      // Second faint chalk pass for hand-drawn texture
      c.globalAlpha *= 0.35;
      c.lineWidth = lineW + 1.5;
      c.stroke();
      c.restore();
    }

    function drawStickPuller(x, y, facing, color, pullAmt, stunned, time) {
      c.save();
      c.translate(x, y);
      c.scale(facing, 1);
      const lean = -0.18 - pullAmt * 0.32 + Math.sin(time * 7) * 0.04;
      c.rotate(lean);
      c.strokeStyle = stunned ? PAL.red : color;
      c.lineWidth = 3.2;
      c.lineCap = 'round';
      c.lineJoin = 'round';

      // Head
      c.beginPath();
      c.arc(0, -28, 9, 0, Math.PI * 2);
      c.stroke();
      if (stunned) {
        // Dizzy X eyes
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(1, -31); c.lineTo(5, -27);
        c.moveTo(5, -31); c.lineTo(1, -27);
        c.stroke();
        c.lineWidth = 3.2;
      }

      // Body
      c.beginPath();
      c.moveTo(0, -19);
      c.lineTo(-2, 2);
      // Legs braced forward
      const step = Math.sin(time * 12) * (pullAmt > 0.05 ? 4 : 1);
      c.moveTo(-2, 2); c.lineTo(10 + step, 18);
      c.moveTo(-2, 2); c.lineTo(-10 - step, 18);
      // Arms holding chalk rope
      c.moveTo(0, -13); c.lineTo(14, -10);
      c.moveTo(0, -9); c.lineTo(16, -6);
      c.stroke();
      c.restore();
    }

    function drawChalkDecorations() {
      // Wooden chalkboard frame
      const frame = clamp(Math.min(W, H) * 0.022, 10, 18);
      c.fillStyle = PAL.wood;
      c.fillRect(0, 0, W, frame);
      c.fillRect(0, 0, frame, H);
      c.fillRect(W - frame, 0, frame, H);
      c.fillRect(0, H - frame * 1.35, W, frame * 1.35);

      // Frame inner bevel highlight
      c.strokeStyle = PAL.woodLight;
      c.lineWidth = 2;
      c.strokeRect(frame - 1, frame - 1, W - frame * 2 + 2, H - frame * 2.35 + 2);
      c.strokeStyle = PAL.woodDark;
      c.lineWidth = 2;
      c.strokeRect(frame + 1, frame + 1, W - frame * 2 - 2, H - frame * 2.35 - 2);

      // Chalk tray at bottom with chalk sticks & eraser
      const trayY = H - frame * 1.35;
      c.fillStyle = PAL.woodDark;
      c.fillRect(frame, trayY, W - frame * 2, 4);

      const cx = W * 0.5;
      // Felt eraser on tray
      c.fillStyle = '#334155';
      c.fillRect(cx - 110, trayY - 8, 46, 10);
      c.fillStyle = '#d97706';
      c.fillRect(cx - 110, trayY - 12, 46, 5);
      // Chalk sticks on tray
      c.fillStyle = PAL.chalk;
      c.fillRect(cx + 38, trayY - 6, 30, 5);
      c.fillStyle = PAL.yellow;
      c.fillRect(cx + 76, trayY - 6, 26, 5);
      c.fillStyle = PAL.pink;
      c.fillRect(cx + 110, trayY - 6, 22, 5);

      // Subtle nostalgic classroom chalk doodles in corners
      c.save();
      c.strokeStyle = 'rgba(248, 250, 252, 0.08)';
      c.fillStyle = 'rgba(248, 250, 252, 0.08)';
      c.lineWidth = 1.6;
      c.font = 'italic 16px "Georgia", serif';
      c.textAlign = 'left';
      c.fillText('π ≈ 3.14159', frame + 18, H - frame * 2.2);
      c.textAlign = 'right';
      c.fillText('a² + b² = c²', W - frame - 18, H - frame * 2.2);

      // Faint chalk right triangle doodle
      c.beginPath();
      c.moveTo(frame + 22, H * 0.48);
      c.lineTo(frame + 22, H * 0.56);
      c.lineTo(frame + 68, H * 0.56);
      c.closePath();
      c.stroke();

      // Faint chalk star doodle
      const sx = W - frame - 42;
      const sy = H * 0.5;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? 16 : 7;
        const px = sx + Math.cos(a) * r;
        const py = sy + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.stroke();
      c.restore();
    }

    function computeCards() {
      const margin = clamp(W * 0.045, 22, 46);
      const centerGap = clamp(W * 0.045, 20, 44);
      const panelW = (W - margin * 2 - centerGap) * 0.5;
      const cardGap = clamp(panelW * 0.035, 8, 14);
      const cardW = (panelW - cardGap * 2) / 3;
      const cardH = clamp(H * 0.165, 68, 108);
      const cardY = clamp(H * 0.615, H * 0.56, H - cardH - 54);

      cardRects.p1 = [];
      cardRects.p2 = [];
      for (let i = 0; i < 3; i++) {
        cardRects.p1.push({
          x: margin + i * (cardW + cardGap),
          y: cardY,
          w: cardW,
          h: cardH,
        });
        cardRects.p2.push({
          x: margin + panelW + centerGap + i * (cardW + cardGap),
          y: cardY,
          w: cardW,
          h: cardH,
        });
      }
      return { margin, centerGap, panelW, cardY, cardH };
    }

    function draw() {
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // Chalkboard textured background
      ctx.styles.drawChalkboard(c, W, H);
      // Soft chalk smudge clouds
      c.save();
      const sm1 = c.createRadialGradient(W * 0.28, H * 0.45, 10, W * 0.28, H * 0.45, W * 0.25);
      sm1.addColorStop(0, 'rgba(255,255,255,0.035)');
      sm1.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sm1;
      c.fillRect(0, 0, W, H);
      c.restore();

      drawChalkDecorations();

      // Floating chalk dust motes
      for (const m of state.ambientDust) {
        c.fillStyle = `rgba(248, 250, 252, ${m.a})`;
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fill();
      }

      const frame = clamp(Math.min(W, H) * 0.022, 10, 18);
      const topY = frame + 12;

      // Top Scoreboard Header
      c.save();
      c.textBaseline = 'middle';
      // P1 Header (Left)
      c.textAlign = 'left';
      c.font = `900 ${clamp(W * 0.024, 16, 23)}px system-ui, sans-serif`;
      c.fillStyle = PAL.p1;
      c.fillText(`P1  答对 ${state.players[0].score}`, frame + 20, topY + 16);
      c.font = `700 ${clamp(W * 0.015, 11, 14)}px system-ui, sans-serif`;
      c.fillStyle = state.players[0].streak >= 3 ? PAL.orange : PAL.chalkDim;
      c.fillText(
        state.players[0].streak >= 2 ? `🔥 ${state.players[0].streak}连击 (下题+2)` : '按键: A / S / D',
        frame + 20,
        topY + 38
      );

      // P2 Header (Right)
      c.textAlign = 'right';
      c.font = `900 ${clamp(W * 0.024, 16, 23)}px system-ui, sans-serif`;
      c.fillStyle = PAL.p2;
      c.fillText(`答对 ${state.players[1].score}  P2`, W - frame - 20, topY + 16);
      c.font = `700 ${clamp(W * 0.015, 11, 14)}px system-ui, sans-serif`;
      c.fillStyle = state.players[1].streak >= 3 ? PAL.orange : PAL.chalkDim;
      c.fillText(
        state.players[1].streak >= 2 ? `🔥 ${state.players[1].streak}连击 (下题+2)` : '按键: J / K / L',
        W - frame - 20,
        topY + 38
      );

      // Center Title & Question Badge
      c.textAlign = 'center';
      c.font = `900 ${clamp(W * 0.022, 15, 22)}px system-ui, sans-serif`;
      c.fillStyle = PAL.chalk;
      c.fillText('黑板极速心算拔河', W * 0.5, topY + 15);
      const tierName = state.problem.tier === 1 ? '热身算式' : state.problem.tier === 2 ? '进阶乘除' : '极限混合';
      c.font = `700 ${clamp(W * 0.014, 11, 14)}px system-ui, sans-serif`;
      c.fillStyle = state.problem.isGolden ? PAL.yellow : PAL.chalkDim;
      c.fillText(`第 ${state.qNum} 题 · ${tierName}`, W * 0.5, topY + 37);
      c.restore();

      // Tug-of-War Chalk Arena
      const barY = clamp(H * 0.225, topY + 66, H * 0.26);
      const barW = clamp(W * 0.68, 250, 740);
      const barX = (W - barW) * 0.5;
      const barH = 22;

      // Chalk stickmen pulling
      drawStickPuller(barX - 28, barY + 2, 1, PAL.p1, state.players[0].pullAnim, state.players[0].stun > 0, state.time);
      drawStickPuller(barX + barW + 28, barY + 2, -1, PAL.p2, state.players[1].pullAnim, state.players[1].stun > 0, state.time);

      // Tug bar track
      drawChalkRect(barX, barY - barH * 0.5, barW, barH, 11, 'rgba(248,250,252,0.5)', 'rgba(15, 23, 20, 0.42)', 2);

      // Colored fill from center toward knot
      const norm = clamp(state.tugVis / MAX_TUG, -1, 1);
      const midX = barX + barW * 0.5;
      const knotX = midX + norm * (barW * 0.5 - 12);

      if (Math.abs(knotX - midX) > 1) {
        c.save();
        c.beginPath();
        c.roundRect(barX + 2, barY - barH * 0.5 + 2, barW - 4, barH - 4, 9);
        c.clip();
        c.fillStyle = knotX < midX ? 'rgba(253, 224, 71, 0.52)' : 'rgba(103, 232, 249, 0.52)';
        c.fillRect(Math.min(midX, knotX), barY - barH * 0.5, Math.abs(knotX - midX), barH);
        c.restore();
      }

      // Tick marks along tug bar
      c.save();
      for (let i = -MAX_TUG + 1; i < MAX_TUG; i++) {
        const tx = midX + (i / MAX_TUG) * (barW * 0.5 - 12);
        c.strokeStyle = i === 0 ? PAL.chalk : 'rgba(248, 250, 252, 0.25)';
        c.lineWidth = i === 0 ? 2.5 : 1.2;
        c.beginPath();
        c.moveTo(tx, barY - (i === 0 ? 15 : 8));
        c.lineTo(tx, barY + (i === 0 ? 15 : 8));
        c.stroke();
      }

      // Chalk rope & ribbon knot
      c.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      c.lineWidth = 3;
      c.setLineDash([7, 5]);
      c.beginPath();
      c.moveTo(barX - 10, barY);
      c.lineTo(barX + barW + 10, barY);
      c.stroke();
      c.setLineDash([]);

      // Knot flag
      c.fillStyle = norm < -0.05 ? PAL.p1 : norm > 0.05 ? PAL.p2 : PAL.pink;
      c.beginPath();
      c.arc(knotX, barY, 13, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.boardDark;
      c.lineWidth = 2.5;
      c.stroke();

      // Ribbon tails
      c.strokeStyle = PAL.pink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(knotX, barY + 11);
      c.lineTo(knotX - 6 + Math.sin(state.time * 9) * 3, barY + 25);
      c.moveTo(knotX, barY + 11);
      c.lineTo(knotX + 6 + Math.cos(state.time * 9) * 3, barY + 25);
      c.stroke();

      // End goal labels
      c.font = '800 12px system-ui, sans-serif';
      c.textBaseline = 'top';
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText('◀ P1 胜线', barX, barY + 16);
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.fillText('P2 胜线 ▶', barX + barW, barY + 16);
      c.restore();

      // Center Equation Chalk Box
      const eqW = clamp(W * 0.62, 270, 580);
      const eqH = clamp(H * 0.21, 92, 146);
      const eqX = (W - eqW) * 0.5;
      const eqY = clamp(H * 0.34, barY + 46, H * 0.38);

      const isGold = state.problem.isGolden;
      drawChalkRect(
        eqX, eqY, eqW, eqH, 16,
        isGold ? PAL.yellow : 'rgba(248, 250, 252, 0.58)',
        isGold ? 'rgba(253, 224, 71, 0.09)' : 'rgba(15, 28, 22, 0.32)',
        isGold ? 3 : 2.2,
        true
      );

      if (isGold) {
        c.save();
        c.fillStyle = PAL.yellow;
        c.font = '900 13px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('★ 金色双倍暴击题 (推动 +2 格) ★', W * 0.5, eqY + 18);
        c.restore();
      }

      // Equation text with crisp chalk reveal
      c.save();
      const reveal = clamp(state.writeT / 0.16, 0, 1);
      c.globalAlpha = reveal;
      const eqSize = clamp(eqH * 0.44, 28, 56);
      c.font = `900 ${eqSize}px "Trebuchet MS", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = isGold ? PAL.yellow : PAL.chalk;
      c.shadowColor = isGold ? 'rgba(253, 224, 71, 0.4)' : 'rgba(255, 255, 255, 0.22)';
      c.shadowBlur = 10;
      const eqText = `${state.problem.expr} = ?`;
      c.fillText(eqText, W * 0.5, eqY + eqH * (isGold ? 0.55 : 0.48));
      c.restore();

      // Chalkboard eraser wipe sweep
      if (state.wipeT > 0) {
        const p = 1 - state.wipeT / 0.28;
        const wx = eqX + p * eqW;
        c.save();
        c.fillStyle = 'rgba(248, 250, 252, 0.18)';
        c.fillRect(wx - 24, eqY + 6, 48, eqH - 12);
        c.fillStyle = '#d97706';
        c.fillRect(wx - 10, eqY + 12, 20, eqH - 24);
        c.restore();
      }

      // Question countdown chalk fuse bar
      const fuseRatio = clamp(state.qTimer / Q_TIMEOUT, 0, 1);
      const fuseW = eqW - 36;
      const fuseX = eqX + 18;
      const fuseY = eqY + eqH - 14;
      c.fillStyle = 'rgba(248, 250, 252, 0.16)';
      c.fillRect(fuseX, fuseY, fuseW, 5);
      c.fillStyle = fuseRatio < 0.28 ? PAL.red : isGold ? PAL.yellow : PAL.green;
      c.fillRect(fuseX, fuseY, fuseW * fuseRatio, 5);

      // P1 and P2 Answer Cards
      const L = computeCards();
      const panels = [
        { idx: 0, rects: cardRects.p1, keys: P1_LABELS, color: PAL.p1, glow: PAL.p1Glow, name: 'P1 答题区 (A / S / D)' },
        { idx: 1, rects: cardRects.p2, keys: P2_LABELS, color: PAL.p2, glow: PAL.p2Glow, name: 'P2 答题区 (J / K / L)' },
      ];

      for (const panel of panels) {
        const p = state.players[panel.idx];
        const first = panel.rects[0];
        const last = panel.rects[2];
        const pxCenter = (first.x + last.x + last.w) * 0.5;

        // Panel title
        c.save();
        c.font = `800 ${clamp(W * 0.016, 12, 16)}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillStyle = p.stun > 0 ? PAL.red : panel.color;
        c.fillText(p.stun > 0 ? `粉笔灰晕眩 ${p.stun.toFixed(1)}s...` : panel.name, pxCenter, L.cardY - 10);
        c.restore();

        for (let i = 0; i < 3; i++) {
          const r = panel.rects[i];
          const flash = state.cardFlash[panel.idx][i];
          const fType = state.cardFlashType[panel.idx][i];
          const isHover = hoveredCard && hoveredCard.p === panel.idx && hoveredCard.i === i;
          const shakeX = fType === 'bad' && flash > 0 ? Math.sin(flash * 55) * 6 : 0;

          let stroke = panel.color;
          let fill = isHover ? panel.glow : 'rgba(18, 34, 27, 0.65)';
          if (flash > 0 && fType === 'ok') {
            stroke = PAL.green;
            fill = 'rgba(134, 239, 172, 0.28)';
          } else if (flash > 0 && fType === 'bad') {
            stroke = PAL.red;
            fill = 'rgba(251, 113, 133, 0.28)';
          } else if (p.stun > 0) {
            stroke = 'rgba(248, 250, 252, 0.22)';
            fill = 'rgba(15, 23, 20, 0.55)';
          }

          drawChalkRect(r.x + shakeX, r.y, r.w, r.h, 12, stroke, fill, isHover || flash > 0 ? 3.2 : 2.2);

          // Key badge
          c.save();
          const badgeR = 13;
          c.fillStyle = p.stun > 0 ? 'rgba(248,250,252,0.18)' : panel.color;
          c.beginPath();
          c.arc(r.x + shakeX + 20, r.y + 20, badgeR, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = PAL.boardDark;
          c.font = '900 14px system-ui, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(panel.keys[i], r.x + shakeX + 20, r.y + 21);

          // Choice number
          c.fillStyle = p.stun > 0 ? 'rgba(248,250,252,0.35)' : PAL.chalk;
          c.font = `900 ${clamp(r.h * 0.42, 22, 40)}px "Trebuchet MS", system-ui, sans-serif`;
          c.fillText(String(state.problem.choices[i]), r.x + shakeX + r.w * 0.5, r.y + r.h * 0.58);
          c.restore();
        }
      }

      // Vertical chalk divider between P1 and P2 panels
      c.save();
      c.strokeStyle = 'rgba(248, 250, 252, 0.22)';
      c.lineWidth = 2;
      c.setLineDash([6, 6]);
      c.beginPath();
      c.moveTo(W * 0.5, L.cardY - 12);
      c.lineTo(W * 0.5, L.cardY + L.cardH + 8);
      c.stroke();
      c.restore();

      // Bottom subtle tip above chalk tray
      c.save();
      c.font = '700 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'bottom';
      c.fillStyle = PAL.chalkDim;
      c.fillText('抢先答对拉动拔河条 · 3连击或金色题双倍推进 · 答错倒退并短暂晕眩（支持键盘与直接点击）', W * 0.5, H - frame * 1.65);
      c.restore();

      // Chalk dust particles
      for (const d of state.dust) {
        c.save();
        c.globalAlpha = clamp(d.life / d.maxLife, 0, 1);
        c.fillStyle = d.color;
        c.beginPath();
        c.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Floating score popups
      for (const pop of state.pops) {
        c.save();
        c.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        c.font = `900 ${pop.size}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = pop.color;
        c.shadowColor = 'rgba(0,0,0,0.6)';
        c.shadowBlur = 6;
        c.fillText(pop.text, pop.x, pop.y);
        c.restore();
      }

      // Victory Overlay
      if (state.phase === 'over') {
        c.save();
        c.fillStyle = 'rgba(13, 24, 19, 0.78)';
        c.fillRect(0, 0, W, H);

        const cardW = clamp(W * 0.56, 300, 480);
        const cardH = clamp(H * 0.52, 240, 310);
        const cx = (W - cardW) * 0.5;
        const cy = (H - cardH) * 0.5;
        const winCol = state.winner === 0 ? PAL.p1 : PAL.p2;

        drawChalkRect(cx, cy, cardW, cardH, 18, winCol, '#1a2e25', 3.5, false);

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = winCol;
        c.font = `900 ${clamp(cardW * 0.088, 26, 38)}px system-ui, sans-serif`;
        c.fillText(`🏆 P${state.winner + 1} 极速心算夺冠！`, W * 0.5, cy + 52);

        const p0 = state.players[0];
        const p1 = state.players[1];
        const f0 = Number.isFinite(p0.fastest) ? `${p0.fastest}ms` : '--';
        const f1 = Number.isFinite(p1.fastest) ? `${p1.fastest}ms` : '--';

        c.font = '700 15px system-ui, sans-serif';
        c.fillStyle = PAL.p1;
        c.fillText(`P1：答对 ${p0.score} · 最高连击 ${p0.maxStreak} · 最快 ${f0}`, W * 0.5, cy + 114);
        c.fillStyle = PAL.p2;
        c.fillText(`P2：答对 ${p1.score} · 最高连击 ${p1.maxStreak} · 最快 ${f1}`, W * 0.5, cy + 148);

        rematchBtn = { x: W * 0.5 - 108, y: cy + cardH - 76, w: 216, h: 48 };
        drawChalkRect(
          rematchBtn.x, rematchBtn.y, rematchBtn.w, rematchBtn.h, 12,
          winCol, hoverRematch ? winCol : 'rgba(253, 224, 71, 0.16)', 2.5
        );
        c.fillStyle = hoverRematch ? PAL.boardDark : PAL.chalk;
        c.font = '900 18px system-ui, sans-serif';
        c.fillText('再来一局 (空格/回车)', W * 0.5, rematchBtn.y + rematchBtn.h * 0.5 + 1);
        c.restore();
      }

      c.restore();
    }

    function update(dt) {
      state.time += dt;
      state.shake = Math.max(0, state.shake - dt * 32);
      state.wipeT = Math.max(0, state.wipeT - dt);
      state.writeT = Math.min(1, state.writeT + dt);

      // Spring-damped tug-of-war knot
      const force = (state.tug - state.tugVis) * 34;
      state.tugVel = (state.tugVel + force * dt) * Math.exp(-8.5 * dt);
      state.tugVis += state.tugVel * dt;

      for (let pi = 0; pi < 2; pi++) {
        const p = state.players[pi];
        p.stun = Math.max(0, p.stun - dt);
        p.pullAnim = Math.max(0, p.pullAnim - dt);
        for (let i = 0; i < 3; i++) {
          state.cardFlash[pi][i] = Math.max(0, state.cardFlash[pi][i] - dt);
        }
      }

      // Ambient dust drift
      for (const m of state.ambientDust) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < 10) { m.y = H - 18; m.x = Math.random() * W; }
        if (m.x < 10) m.x = W - 10;
        if (m.x > W - 10) m.x = 10;
      }

      // Burst particles
      for (let i = state.dust.length - 1; i >= 0; i--) {
        const d = state.dust[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 120 * dt;
        d.vx *= 0.96;
        d.life -= dt;
        if (d.life <= 0) state.dust.splice(i, 1);
      }

      // Popups
      for (let i = state.pops.length - 1; i >= 0; i--) {
        const pop = state.pops[i];
        pop.y += pop.vy * dt;
        pop.vy *= 0.94;
        pop.life -= dt;
        if (pop.life <= 0) state.pops.splice(i, 1);
      }

      if (state.phase === 'over') {
        state.overLock = Math.max(0, state.overLock - dt);
        return;
      }

      if (state.locked) {
        state.nextDelay -= dt;
        if (state.nextDelay <= 0) nextQuestion();
      } else {
        state.qElapsed += dt;
        state.qTimer -= dt;
        if (state.qTimer <= 0) {
          addPop(W * 0.5, H * 0.44, '⌛ 超时换题！', PAL.chalkDim, 20);
          state.players[0].streak = 0;
          state.players[1].streak = 0;
          nextQuestion();
        }
      }
    }

    function getCanvasPt(e) {
      const rect = view.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    }

    function hitCard(x, y) {
      for (let i = 0; i < 3; i++) {
        const r1 = cardRects.p1[i];
        if (r1 && x >= r1.x && x <= r1.x + r1.w && y >= r1.y && y <= r1.y + r1.h) return { p: 0, i };
        const r2 = cardRects.p2[i];
        if (r2 && x >= r2.x && x <= r2.x + r2.w && y >= r2.y && y <= r2.y + r2.h) return { p: 1, i };
      }
      return null;
    }

    const onMouseMove = (e) => {
      const pt = getCanvasPt(e);
      if (state.phase === 'over') {
        hoverRematch = pt.x >= rematchBtn.x && pt.x <= rematchBtn.x + rematchBtn.w
          && pt.y >= rematchBtn.y && pt.y <= rematchBtn.y + rematchBtn.h;
        hoveredCard = null;
        view.canvas.style.cursor = hoverRematch ? 'pointer' : 'default';
      } else {
        hoverRematch = false;
        hoveredCard = hitCard(pt.x, pt.y);
        view.canvas.style.cursor = hoveredCard ? 'pointer' : 'default';
      }
    };

    const onMouseDown = (e) => {
      const pt = getCanvasPt(e);
      if (state.phase === 'over') {
        if (state.overLock <= 0 && pt.x >= rematchBtn.x && pt.x <= rematchBtn.x + rematchBtn.w
          && pt.y >= rematchBtn.y && pt.y <= rematchBtn.y + rematchBtn.h) {
          ctx.audio.sfx('click');
          initGame();
        }
        return;
      }
      const hit = hitCard(pt.x, pt.y);
      if (hit) handleAnswer(hit.p, hit.i);
    };

    const onTouchStart = (e) => {
      let handled = false;
      for (const t of e.changedTouches) {
        const pt = getCanvasPt(t);
        if (state.phase === 'over') {
          if (state.overLock <= 0 && pt.x >= rematchBtn.x && pt.x <= rematchBtn.x + rematchBtn.w
            && pt.y >= rematchBtn.y && pt.y <= rematchBtn.y + rematchBtn.h) {
            ctx.audio.sfx('click');
            initGame();
            handled = true;
            break;
          }
          continue;
        }
        const hit = hitCard(pt.x, pt.y);
        if (hit) {
          handleAnswer(hit.p, hit.i);
          handled = true;
        }
      }
      if (handled) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    view.canvas.addEventListener('mousemove', onMouseMove);
    view.canvas.addEventListener('mousedown', onMouseDown);
    view.canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('mousemove', onMouseMove);
      view.canvas.removeEventListener('mousedown', onMouseDown);
      view.canvas.removeEventListener('touchstart', onTouchStart);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;

      if (state.phase === 'over') {
        if (state.overLock <= 0 && (e.code === 'Space' || e.code === 'Enter')) {
          ctx.audio.sfx('click');
          initGame();
        }
        return;
      }

      const p1Idx = P1_KEYS.indexOf(e.code);
      if (p1Idx !== -1) {
        handleAnswer(0, p1Idx);
        return;
      }
      const p2Idx = P2_KEYS.indexOf(e.code);
      if (p2Idx !== -1) {
        handleAnswer(1, p2Idx);
        return;
      }
    }, 'keydown');

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    initGame();
    ctx.raf((dt) => {
      update(dt);
      draw();
    });

    return {
      restart() {
        initGame();
      },
      destroy() {},
    };
  },
};
