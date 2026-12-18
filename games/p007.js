// p007 - 双人粘土抢地鼠 (2P Clay Frenzy Whack)
// Visual Style: 游乐场软糖粘土盘 (自然与水彩 / Tactile Soft Clay & Gummy Playground Board)
// Palette: ['#fde6cc', '#ec4899', '#14b8a6']

export default {
  id: 'p007',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      bgTop: '#fde6cc',
      bgBot: '#f8cfa4',
      boardTop: '#fff4e4',
      boardSide: '#dfaf7c',
      boardRim: '#f3d1aa',
      holeDark: '#4a2e1b',
      holeInner: '#2e1a0e',
      cocoa: '#5c3a21',
      p1: '#ec4899',
      p1Light: '#fbcfe8',
      p1Dark: '#be185d',
      p2: '#14b8a6',
      p2Light: '#99f6e4',
      p2Dark: '#0f766e',
      gold: '#f59e0b',
      goldBright: '#fde047',
      timeBlue: '#6366f1',
      bomb: '#374151',
      bombRed: '#ef4444',
      white: '#ffffff',
    };

    const P1_LABELS = ['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C'];
    const P2_LABELS = ['U', 'I', 'O', 'J', 'K', 'L', 'M', ',', '.'];
    const P1_CODES = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC'];
    const P2_CODES = ['KeyU', 'KeyI', 'KeyO', 'KeyJ', 'KeyK', 'KeyL', 'KeyM', 'Comma', 'Period'];

    const MATCH_SECONDS = 60;
    const MAX_TIME_BONUSES = 5;
    const heldP1 = new Set();
    const heldP2 = new Set();

    let state = null;
    let particles = [];
    let floats = [];
    let mallets = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function makePlayer(id, name, color, dark) {
      return {
        id,
        name,
        color,
        dark,
        score: 0,
        combo: 0,
        maxCombo: 0,
        hits: 0,
        goldHits: 0,
        timeHits: 0,
        bombHits: 0,
        bestMs: null,
        stunTimer: 0,
        bounce: 0,
      };
    }

    function makeHole(index) {
      return {
        index,
        mole: null, // { type: 'normal'|'gold'|'time'|'bomb', age, stay, pop, bonked, bonkedBy, spawnedAt }
        lastSnatchedAt: 0,
        lastSnatchedBy: 0,
        flashTimer: 0,
        flashColor: PAL.white,
      };
    }

    function resetMatch() {
      particles = [];
      floats = [];
      mallets = [];
      state = {
        phase: 'playing', // 'playing' | 'matchover'
        timeLeft: MATCH_SECONDS,
        elapsed: 0,
        timeBonusCount: 0,
        timeFlash: 0,
        spawnCd: 0.45,
        shake: 0,
        winner: 0, // 1 | 2 | 0 (draw)
        holes: Array.from({ length: 9 }, (_, i) => makeHole(i)),
        p1: makePlayer(1, 'P1 粉红锤', PAL.p1, PAL.p1Dark),
        p2: makePlayer(2, 'P2 薄荷锤', PAL.p2, PAL.p2Dark),
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'wood');
    }

    function updateHud() {
      if (!state) return;
      const secs = Math.ceil(state.timeLeft);
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 剩余 ${secs}s`);
    }

    function getBoardLayout() {
      const topPad = 92;
      const botPad = 36;
      const availW = W - 40;
      const availH = H - topPad - botPad;
      const boardW = clamp(Math.min(availW, availH * 1.24), 310, 580);
      const boardH = clamp(boardW * 0.78, 250, 445);
      const bx = (W - boardW) * 0.5;
      const by = topPad + (availH - boardH) * 0.5;

      const cols = 3;
      const rows = 3;
      const padX = boardW * 0.1;
      const padY = boardH * 0.12;
      const cellW = (boardW - padX * 2) / cols;
      const cellH = (boardH - padY * 2) / rows;

      const holes = [];
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          holes.push({
            cx: bx + padX + cellW * (col + 0.5),
            cy: by + padY + cellH * (r + 0.55),
            rx: clamp(cellW * 0.36, 30, 58),
            ry: clamp(cellH * 0.24, 18, 34),
          });
        }
      }
      return { bx, by, boardW, boardH, holes };
    }

    function spawnParticles(x, y, colors, count = 16) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 240;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 90,
          r: 4 + Math.random() * 6,
          color: colors[i % colors.length],
          life: 0.38 + Math.random() * 0.32,
          maxLife: 0.7,
        });
      }
    }

    function spawnFloat(x, y, text, sub, color) {
      floats.push({ x, y, text, sub, color, life: 0.9, maxLife: 0.9 });
    }

    function spawnMole() {
      const empty = state.holes.filter((h) => !h.mole);
      if (empty.length === 0) return;
      const hole = empty[Math.floor(Math.random() * empty.length)];
      const fever = state.timeLeft <= 15;
      const roll = Math.random();

      let type = 'normal';
      let stay = fever ? 0.95 + Math.random() * 0.45 : 1.25 + Math.random() * 0.65;
      const canSpawnTime = state.timeBonusCount < MAX_TIME_BONUSES && state.timeLeft < 52 && state.timeLeft > 4;

      if (roll < (fever ? 0.26 : 0.18)) {
        type = 'gold';
        stay = fever ? 0.78 + Math.random() * 0.35 : 0.95 + Math.random() * 0.42;
      } else if (canSpawnTime && roll < (fever ? 0.34 : 0.25)) {
        type = 'time';
        stay = 1.05 + Math.random() * 0.4;
      } else if (roll < (fever ? 0.50 : 0.43)) {
        type = 'bomb';
        stay = 1.25 + Math.random() * 0.55;
      }

      hole.mole = {
        type,
        age: 0,
        stay,
        pop: 0,
        bonked: false,
        bonkedTimer: 0,
        bonkedBy: 0,
        spawnedAt: performance.now(),
      };
    }

    function handleWhack(playerNum, holeIdx) {
      if (!state || state.phase !== 'playing') return;
      const p = playerNum === 1 ? state.p1 : state.p2;
      if (p.stunTimer > 0) return;

      const layout = getBoardLayout();
      const pos = layout.holes[holeIdx];
      const hole = state.holes[holeIdx];
      const now = performance.now();

      // Launch clay mallet swing visual
      mallets.push({
        player: playerNum,
        x: pos.cx,
        y: pos.cy - 10,
        life: 0.24,
        maxLife: 0.24,
        color: p.color,
        dark: p.dark,
      });

      if (hole.mole && !hole.mole.bonked && hole.mole.pop > 0.22) {
        const m = hole.mole;
        m.bonked = true;
        m.bonkedBy = playerNum;
        m.bonkedTimer = 0.26;
        hole.lastSnatchedAt = now;
        hole.lastSnatchedBy = playerNum;
        hole.flashTimer = 0.3;

        const rt = Math.max(1, Math.round(now - m.spawnedAt));

        if (m.type === 'bomb') {
          // Hit bomb mole: penalty + dizzy mallet stun!
          p.score = Math.max(0, p.score - 20);
          p.combo = 0;
          p.bombHits += 1;
          p.stunTimer = 0.6;
          p.bounce = -0.8;
          hole.flashColor = PAL.bombRed;
          state.shake = 14;
          spawnParticles(pos.cx, pos.cy - 18, [PAL.bomb, PAL.bombRed, PAL.goldBright], 24);
          spawnFloat(pos.cx, pos.cy - 34, 'BOOM! -20', '炸弹眩晕!', PAL.bombRed);
          ctx.audio.sfx('explosion', 'wood');
        } else {
          p.combo += 1;
          p.maxCombo = Math.max(p.maxCombo, p.combo);
          p.hits += 1;
          if (p.bestMs === null || rt < p.bestMs) p.bestMs = rt;
          p.bounce = 1.0;

          const comboBonus = p.combo >= 6 ? 10 : p.combo >= 3 ? 5 : 0;
          let basePts = 10;
          let title = `+${10 + comboBonus}`;
          let sub = p.combo >= 3 ? `🔥${p.combo}连击 · ${rt}ms` : `${rt}ms`;
          let fxColors = [p.color, PAL.white, '#fbbf24'];

          if (m.type === 'gold') {
            basePts = 30;
            p.goldHits += 1;
            title = `👑 +${30 + comboBonus}`;
            sub = `抢到金鼠! ${rt}ms`;
            fxColors = [PAL.gold, PAL.goldBright, p.color];
            state.shake = 8;
            ctx.audio.sfx('coin', 'default');
          } else if (m.type === 'time') {
            basePts = 15;
            p.timeHits += 1;
            state.timeBonusCount += 1;
            state.timeLeft = Math.min(MATCH_SECONDS + 15, state.timeLeft + 3);
            state.timeFlash = 0.7;
            title = `⏱ +${15 + comboBonus} · +3s!`;
            sub = '加时鼠到手!';
            fxColors = [PAL.timeBlue, '#a5b4fc', PAL.white];
            state.shake = 6;
            ctx.audio.sfx('bell', 'default');
          } else {
            ctx.audio.sfx('score', 'wood');
          }

          p.score += basePts + comboBonus;
          hole.flashColor = p.color;
          spawnParticles(pos.cx, pos.cy - 16, fxColors, m.type === 'gold' ? 24 : 15);
          spawnFloat(pos.cx, pos.cy - 34, title, sub, p.color);
        }

        ctx.reportScore(Math.max(state.p1.score, state.p2.score));
        updateHud();
      } else {
        // Missed / empty hole
        p.combo = 0;
        const justStolen = now - hole.lastSnatchedAt < 240 && hole.lastSnatchedBy !== playerNum;
        if (justStolen) {
          spawnFloat(pos.cx, pos.cy - 22, '慢一步!', '被对手抢走了', p.dark);
        }
        spawnParticles(pos.cx, pos.cy, ['#e5c49f', PAL.white], 6);
        ctx.audio.sfx('click', 'wood');
      }
    }

    function update(dt) {
      if (!state) return;
      state.elapsed += dt;
      state.shake = Math.max(0, state.shake - dt * 32);
      state.timeFlash = Math.max(0, state.timeFlash - dt);

      for (const p of [state.p1, state.p2]) {
        p.stunTimer = Math.max(0, p.stunTimer - dt);
        p.bounce = lerp(p.bounce, 0, clamp(dt * 12, 0, 1));
      }

      if (state.phase === 'playing') {
        const prevSec = Math.ceil(state.timeLeft);
        state.timeLeft = Math.max(0, state.timeLeft - dt);
        const curSec = Math.ceil(state.timeLeft);
        if (curSec !== prevSec) {
          updateHud();
          if (curSec <= 5 && curSec > 0) ctx.audio.sfx('rim', 'wood');
        }

        if (state.timeLeft <= 0) {
          state.phase = 'matchover';
          state.winner = state.p1.score > state.p2.score ? 1 : state.p2.score > state.p1.score ? 2 : 0;
          ctx.reportScore(Math.max(state.p1.score, state.p2.score));
          ctx.reportState('won');
          ctx.audio.sfx('win', 'default');
        } else {
          // Spawn cadence ramps smoothly and accelerates during final 15s Fever Time
          const fever = state.timeLeft <= 15;
          const activeCount = state.holes.filter((h) => h.mole && !h.mole.bonked).length;
          const maxActive = fever ? 4 : 3;
          state.spawnCd -= dt;
          if (state.spawnCd <= 0 && activeCount < maxActive) {
            spawnMole();
            if (fever && activeCount < 2 && Math.random() < 0.45) spawnMole();
            state.spawnCd = fever ? 0.24 + Math.random() * 0.22 : 0.42 + Math.random() * 0.34;
          }
        }
      }

      // Update moles in holes
      for (const h of state.holes) {
        h.flashTimer = Math.max(0, h.flashTimer - dt);
        const m = h.mole;
        if (!m) continue;
        if (m.bonked) {
          m.bonkedTimer -= dt;
          m.pop = Math.max(0, m.pop - dt * 4.5);
          if (m.bonkedTimer <= 0) h.mole = null;
        } else {
          m.age += dt;
          const riseT = 0.16;
          const fallT = 0.18;
          if (m.age < riseT) {
            m.pop = clamp(m.age / riseT, 0, 1);
          } else if (m.age < riseT + m.stay) {
            m.pop = 1;
          } else {
            const out = (m.age - riseT - m.stay) / fallT;
            m.pop = clamp(1 - out, 0, 1);
            if (out >= 1) h.mole = null;
          }
        }
      }

      for (let i = mallets.length - 1; i >= 0; i--) {
        mallets[i].life -= dt;
        if (mallets[i].life <= 0) mallets.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 520 * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        const fl = floats[i];
        fl.life -= dt;
        fl.y -= 34 * dt;
        if (fl.life <= 0) floats.splice(i, 1);
      }
    }

    function roundRect(x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr);
      c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr);
      c.arcTo(x, y, x + w, y, rr);
      c.closePath();
    }

    function drawBackground() {
      const grad = c.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, PAL.bgTop);
      grad.addColorStop(1, PAL.bgBot);
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);

      // Soft pastel watercolor bokeh polka-dots
      c.save();
      const dots = [
        { x: 0.1, y: 0.22, r: 44, col: 'rgba(236, 72, 153, 0.12)' },
        { x: 0.9, y: 0.24, r: 48, col: 'rgba(20, 184, 166, 0.14)' },
        { x: 0.08, y: 0.82, r: 58, col: 'rgba(245, 158, 11, 0.12)' },
        { x: 0.92, y: 0.8, r: 54, col: 'rgba(236, 72, 153, 0.11)' },
        { x: 0.5, y: 0.94, r: 70, col: 'rgba(255, 255, 255, 0.22)' },
      ];
      for (const d of dots) {
        c.fillStyle = d.col;
        c.beginPath();
        c.arc(W * d.x, H * d.y, d.r, 0, Math.PI * 2);
        c.fill();
      }

      // Scalloped carnival bunting flags along very top edge
      const flagColors = [PAL.p1, PAL.p2, PAL.gold, '#a855f7'];
      const flagW = 34;
      for (let i = 0; i * flagW < W + flagW; i++) {
        c.fillStyle = flagColors[i % flagColors.length];
        c.globalAlpha = 0.28;
        c.beginPath();
        c.moveTo(i * flagW, 0);
        c.lineTo((i + 1) * flagW, 0);
        c.lineTo((i + 0.5) * flagW, 18);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    function drawClayBoard(layout) {
      const { bx, by, boardW, boardH } = layout;
      const fever = state.timeLeft <= 15 && state.phase === 'playing';

      c.save();
      // Soft ground shadow beneath clay tray
      c.fillStyle = 'rgba(92, 58, 33, 0.18)';
      roundRect(bx + 4, by + 18, boardW, boardH, 32);
      c.fill();

      // 3D clay tray extruded side
      c.fillStyle = fever ? '#f59e0b' : PAL.boardSide;
      roundRect(bx, by + 11, boardW, boardH, 30);
      c.fill();
      c.strokeStyle = PAL.cocoa;
      c.lineWidth = 3.5;
      c.stroke();

      // Main pillow clay top surface
      const topGrad = c.createLinearGradient(bx, by, bx, by + boardH);
      topGrad.addColorStop(0, '#fffaf2');
      topGrad.addColorStop(1, '#fbe4c4');
      c.fillStyle = topGrad;
      roundRect(bx, by, boardW, boardH, 30);
      c.fill();
      c.strokeStyle = PAL.cocoa;
      c.lineWidth = 3.5;
      c.stroke();

      // Glossy inner rim highlight
      c.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      c.lineWidth = 4;
      roundRect(bx + 8, by + 7, boardW - 16, boardH - 16, 24);
      c.stroke();
      c.restore();
    }

    function drawMoleInHole(holeState, pos) {
      const { cx, cy, rx, ry } = pos;
      const m = holeState.mole;

      // Raised soft clay lip around hole
      c.save();
      c.fillStyle = PAL.boardRim;
      c.beginPath();
      c.ellipse(cx, cy + 3, rx * 1.13, ry * 1.18, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.cocoa;
      c.lineWidth = 2.5;
      c.stroke();

      // Dark burrow interior
      c.fillStyle = PAL.holeDark;
      c.beginPath();
      c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.holeInner;
      c.beginPath();
      c.ellipse(cx, cy + 4, rx * 0.84, ry * 0.72, 0, 0, Math.PI * 2);
      c.fill();

      if (holeState.flashTimer > 0) {
        c.strokeStyle = holeState.flashColor;
        c.lineWidth = 5;
        c.globalAlpha = clamp(holeState.flashTimer * 3, 0, 1);
        c.beginPath();
        c.ellipse(cx, cy, rx * 1.15, ry * 1.2, 0, 0, Math.PI * 2);
        c.stroke();
        c.globalAlpha = 1;
      }

      // Clip above the hole front rim so the clay mole emerges cleanly from inside!
      if (m && m.pop > 0.02) {
        c.save();
        c.beginPath();
        c.rect(cx - rx * 1.4, cy - rx * 2.1, rx * 2.8, rx * 2.1);
        c.ellipse(cx, cy, rx * 0.98, ry * 0.96, 0, 0, Math.PI);
        c.clip();

        const popEased = Math.sin(m.pop * Math.PI * 0.5);
        const bodyR = rx * 0.72;
        const riseH = bodyR * 1.38 * popEased;
        const my = cy + ry * 0.45 - riseH;
        const squashX = m.bonked ? 1.24 : 1 + Math.sin(state.elapsed * 12 + holeState.index) * 0.03;
        const squashY = m.bonked ? 0.68 : 1 - Math.sin(state.elapsed * 12 + holeState.index) * 0.03;

        c.translate(cx, my);
        c.scale(squashX, squashY);

        // Choose clay body fill by mole type
        let bodyCol = '#d98a54';
        let bellyCol = '#f9dec4';
        if (m.type === 'gold') {
          bodyCol = PAL.gold;
          bellyCol = '#fef08a';
        } else if (m.type === 'time') {
          bodyCol = '#6366f1';
          bellyCol = '#e0e7ff';
        } else if (m.type === 'bomb') {
          bodyCol = PAL.bomb;
          bellyCol = '#6b7280';
        }

        // Rounded clay dome body
        c.fillStyle = bodyCol;
        c.strokeStyle = PAL.cocoa;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, bodyR, Math.PI, 0);
        c.lineTo(bodyR, bodyR * 1.25);
        c.lineTo(-bodyR, bodyR * 1.25);
        c.closePath();
        c.fill();
        c.stroke();

        // Glossy gummy-clay specular highlight
        c.fillStyle = 'rgba(255,255,255,0.42)';
        c.beginPath();
        c.ellipse(-bodyR * 0.36, -bodyR * 0.42, bodyR * 0.24, bodyR * 0.13, -0.5, 0, Math.PI * 2);
        c.fill();

        if (m.type === 'bomb') {
          // Bomb sizzling fuse + spark
          c.strokeStyle = '#92400e';
          c.lineWidth = 4;
          c.beginPath();
          c.moveTo(0, -bodyR);
          c.quadraticCurveTo(8, -bodyR - 14, 15, -bodyR - 12);
          c.stroke();
          const spR = 5 + Math.sin(state.elapsed * 32) * 2.5;
          c.fillStyle = '#fde047';
          c.beginPath();
          c.arc(16, -bodyR - 12, spR, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = PAL.bombRed;
          c.beginPath();
          c.arc(16, -bodyR - 12, spR * 0.5, 0, Math.PI * 2);
          c.fill();

          // Grumpy bomb eyes & skull-like warning icon
          c.fillStyle = PAL.white;
          c.beginPath();
          c.arc(-bodyR * 0.3, -2, 5.5, 0, Math.PI * 2);
          c.arc(bodyR * 0.3, -2, 5.5, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = PAL.bombRed;
          c.beginPath();
          c.arc(-bodyR * 0.3, -2, 2.8, 0, Math.PI * 2);
          c.arc(bodyR * 0.3, -2, 2.8, 0, Math.PI * 2);
          c.fill();
          // Angry brows
          c.strokeStyle = PAL.white;
          c.lineWidth = 2.5;
          c.beginPath();
          c.moveTo(-bodyR * 0.48, -11);
          c.lineTo(-bodyR * 0.14, -6);
          c.moveTo(bodyR * 0.48, -11);
          c.lineTo(bodyR * 0.14, -6);
          c.stroke();
        } else {
          // Cute tummy / snout patch
          c.fillStyle = bellyCol;
          c.beginPath();
          c.ellipse(0, bodyR * 0.35, bodyR * 0.45, bodyR * 0.32, 0, 0, Math.PI * 2);
          c.fill();

          // Crown for Golden Mole
          if (m.type === 'gold') {
            c.fillStyle = PAL.goldBright;
            c.strokeStyle = PAL.cocoa;
            c.lineWidth = 2.2;
            c.beginPath();
            c.moveTo(-13, -bodyR + 3);
            c.lineTo(-15, -bodyR - 12);
            c.lineTo(-5, -bodyR - 4);
            c.lineTo(0, -bodyR - 15);
            c.lineTo(5, -bodyR - 4);
            c.lineTo(15, -bodyR - 12);
            c.lineTo(13, -bodyR + 3);
            c.closePath();
            c.fill();
            c.stroke();
          }

          // Clock badge for Time Mole
          if (m.type === 'time') {
            c.fillStyle = PAL.white;
            c.strokeStyle = PAL.cocoa;
            c.lineWidth = 2.2;
            c.beginPath();
            c.arc(0, -bodyR - 4, 11, 0, Math.PI * 2);
            c.fill();
            c.stroke();
            c.fillStyle = PAL.timeBlue;
            c.font = '900 10px monospace';
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText('+3s', 0, -bodyR - 3);
          }

          // Eyes (dizzy X when bonked)
          if (m.bonked) {
            c.strokeStyle = PAL.cocoa;
            c.lineWidth = 2.5;
            for (const ex of [-bodyR * 0.3, bodyR * 0.3]) {
              c.beginPath();
              c.moveTo(ex - 4, -8);
              c.lineTo(ex + 4, 0);
              c.moveTo(ex + 4, -8);
              c.lineTo(ex - 4, 0);
              c.stroke();
            }
          } else {
            c.fillStyle = PAL.cocoa;
            c.beginPath();
            c.arc(-bodyR * 0.3, -4, 4.2, 0, Math.PI * 2);
            c.arc(bodyR * 0.3, -4, 4.2, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = PAL.white;
            c.beginPath();
            c.arc(-bodyR * 0.3 - 1.3, -5.5, 1.5, 0, Math.PI * 2);
            c.arc(bodyR * 0.3 - 1.3, -5.5, 1.5, 0, Math.PI * 2);
            c.fill();
          }

          // Cute pink button nose + rosy cheeks
          c.fillStyle = '#fb7185';
          c.beginPath();
          c.ellipse(0, 6, 6, 4.2, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = 'rgba(236, 72, 153, 0.35)';
          c.beginPath();
          c.arc(-bodyR * 0.5, 6, 4.5, 0, Math.PI * 2);
          c.arc(bodyR * 0.5, 6, 4.5, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }

      // Dual miniature keycap pills right along the front rim (P1 pink left, P2 teal right)
      const capW = 24;
      const capH = 20;
      const capY = cy + ry * 0.72;
      const p1Down = heldP1.has(holeState.index);
      const p2Down = heldP2.has(holeState.index);

      const drawCap = (kx, label, bg, down) => {
        c.save();
        c.fillStyle = down ? PAL.cocoa : bg;
        roundRect(kx - capW * 0.5, capY + (down ? 2 : 0), capW, capH, 6);
        c.fill();
        c.strokeStyle = PAL.cocoa;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = '900 12px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, kx, capY + capH * 0.5 + (down ? 2 : 0));
        c.restore();
      };

      drawCap(cx - rx * 0.54, P1_LABELS[holeState.index], PAL.p1, p1Down);
      drawCap(cx + rx * 0.54, P2_LABELS[holeState.index], PAL.p2, p2Down);
      c.restore();
    }

    function drawMallets() {
      for (const m of mallets) {
        const t = 1 - m.life / m.maxLife; // 0 -> 1
        const swing = t < 0.35 ? lerp(-1.15, 0.18, t / 0.35) : lerp(0.18, -0.35, (t - 0.35) / 0.65);
        const dir = m.player === 1 ? 1 : -1;
        const alpha = clamp(m.life / 0.1, 0, 1);

        c.save();
        c.globalAlpha = alpha;
        c.translate(m.x - dir * 32, m.y - 6);
        c.scale(dir, 1);
        c.rotate(swing);

        // Wooden-clay handle
        c.fillStyle = '#f3d1aa';
        c.strokeStyle = PAL.cocoa;
        c.lineWidth = 2.8;
        roundRect(-6, -4, 44, 11, 5);
        c.fill();
        c.stroke();

        // Big puffy gummy mallet head
        c.fillStyle = m.color;
        roundRect(24, -22, 26, 44, 11);
        c.fill();
        c.stroke();

        // Glossy candy stripe on mallet
        c.fillStyle = 'rgba(255,255,255,0.45)';
        roundRect(29, -15, 7, 26, 4);
        c.fill();

        c.restore();
      }
    }

    function drawHud() {
      const topY = 16;
      const cardW = clamp(W * 0.29, 155, 240);
      const cardH = 62;

      const drawPlayerCard = (x, p, keysHint, alignRight) => {
        const sc = 1 + p.bounce * 0.07;
        c.save();
        c.translate(x + cardW * 0.5, topY + cardH * 0.5);
        c.scale(sc, sc);
        c.fillStyle = p.stunTimer > 0 ? '#fee2e2' : PAL.white;
        roundRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH, 18);
        c.fill();
        c.strokeStyle = p.color;
        c.lineWidth = 3.5;
        c.stroke();

        c.textAlign = alignRight ? 'right' : 'left';
        c.fillStyle = p.color;
        c.font = '900 16px "PingFang SC", sans-serif';
        c.fillText(p.name, alignRight ? cardW * 0.5 - 14 : -cardW * 0.5 + 14, -12);

        c.fillStyle = PAL.cocoa;
        c.font = '700 11px "PingFang SC", sans-serif';
        const sub =
          p.stunTimer > 0
            ? `💫 眩晕 ${p.stunTimer.toFixed(1)}s`
            : p.combo >= 3
            ? `🔥 ${p.combo}连击加成!`
            : keysHint;
        c.fillText(sub, alignRight ? cardW * 0.5 - 14 : -cardW * 0.5 + 14, 14);

        c.textAlign = alignRight ? 'left' : 'right';
        c.fillStyle = p.dark;
        c.font = '900 32px Impact, "Arial Black", sans-serif';
        c.textBaseline = 'middle';
        c.fillText(String(p.score), alignRight ? -cardW * 0.5 + 14 : cardW * 0.5 - 14, 2);
        c.restore();
      };

      drawPlayerCard(18, state.p1, 'QWE / ASD / ZXC', false);
      drawPlayerCard(W - 18 - cardW, state.p2, 'UIO / JKL / M,.', true);

      // Center Glossy Timer Pill
      const fever = state.timeLeft <= 15 && state.phase === 'playing';
      const urgent = state.timeLeft <= 10 && state.phase === 'playing';
      const pillW = 128;
      const pillH = 56;
      const px = W * 0.5 - pillW * 0.5;
      const py = topY + 3;
      const pulse = urgent ? 1 + Math.sin(state.elapsed * 14) * 0.06 : 1;

      c.save();
      c.translate(W * 0.5, py + pillH * 0.5);
      c.scale(pulse, pulse);
      c.fillStyle = state.timeFlash > 0 ? PAL.timeBlue : urgent ? PAL.bombRed : fever ? PAL.gold : PAL.white;
      roundRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH, 28);
      c.fill();
      c.strokeStyle = PAL.cocoa;
      c.lineWidth = 3.5;
      c.stroke();

      c.fillStyle = state.timeFlash > 0 || urgent || fever ? PAL.white : PAL.cocoa;
      c.font = '900 28px Impact, "Arial Black", monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${Math.ceil(state.timeLeft)}s`, 0, fever ? -6 : 1);
      if (fever) {
        c.font = '900 11px "PingFang SC", sans-serif';
        c.fillText('🔥 狂热冲刺!', 0, 16);
      }
      c.restore();

      // Legend at very bottom
      c.fillStyle = PAL.cocoa;
      c.font = '800 12px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('🐹 普通+10 ｜ 👑 金鼠+30 ｜ ⏱ 加时鼠+15 & +3秒 ｜ 💣 炸弹鼠 -20且眩晕', W * 0.5, H - 14);
    }

    function drawMatchOver() {
      c.save();
      c.fillStyle = 'rgba(74, 46, 27, 0.56)';
      c.fillRect(0, 0, W, H);

      const mw = clamp(W * 0.64, 330, 500);
      const mh = 300;
      const mx = W * 0.5 - mw * 0.5;
      const my = H * 0.5 - mh * 0.5;

      c.fillStyle = PAL.boardTop;
      roundRect(mx, my, mw, mh, 28);
      c.fill();
      c.strokeStyle = PAL.cocoa;
      c.lineWidth = 4.5;
      c.stroke();

      const bannerCol = state.winner === 1 ? PAL.p1 : state.winner === 2 ? PAL.p2 : PAL.gold;
      const title =
        state.winner === 1 ? '🏆 P1 粉红锤 反应之王!' :
        state.winner === 2 ? '🏆 P2 薄荷锤 反应之王!' : '🤝 势均力敌 · 平局!';

      c.fillStyle = bannerCol;
      roundRect(mx + 26, my - 24, mw - 52, 50, 25);
      c.fill();
      c.strokeStyle = PAL.cocoa;
      c.lineWidth = 3.5;
      c.stroke();

      c.fillStyle = PAL.white;
      c.font = '900 24px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(title, W * 0.5, my + 2);

      c.fillStyle = PAL.cocoa;
      c.font = '900 44px Impact, "Arial Black", sans-serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, my + 78);

      c.font = '800 13.5px "PingFang SC", sans-serif';
      c.fillStyle = PAL.p1Dark;
      c.fillText(
        `P1: 命中${state.p1.hits} · 金鼠${state.p1.goldHits} · 炸弹${state.p1.bombHits} · 最高${state.p1.maxCombo}连击 · 最快${state.p1.bestMs ?? '-'}ms`,
        W * 0.5,
        my + 132
      );
      c.fillStyle = PAL.p2Dark;
      c.fillText(
        `P2: 命中${state.p2.hits} · 金鼠${state.p2.goldHits} · 炸弹${state.p2.bombHits} · 最高${state.p2.maxCombo}连击 · 最快${state.p2.bestMs ?? '-'}ms`,
        W * 0.5,
        my + 162
      );

      const bw = 224;
      const bh = 52;
      const bx = W * 0.5 - bw * 0.5;
      const by = my + mh - 74;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      c.fillStyle = PAL.gold;
      roundRect(bx, by, bw, bh, 26);
      c.fill();
      c.strokeStyle = PAL.cocoa;
      c.lineWidth = 3.5;
      c.stroke();

      c.fillStyle = PAL.white;
      c.font = '900 20px "PingFang SC", sans-serif';
      c.fillText('再来一局 (空格 / 点击)', W * 0.5, by + bh * 0.5 + 1);
      c.restore();
    }

    function render() {
      const layout = getBoardLayout();
      c.save();
      if (state.shake > 0) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawBackground();
      drawClayBoard(layout);

      for (let i = 0; i < 9; i++) {
        drawMoleInHole(state.holes[i], layout.holes[i]);
      }

      drawMallets();

      for (const pt of particles) {
        const a = clamp(pt.life / pt.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      for (const fl of floats) {
        const a = clamp(fl.life / (fl.maxLife * 0.45), 0, 1);
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 21px "PingFang SC", Impact, sans-serif';
        c.strokeStyle = PAL.white;
        c.lineWidth = 5;
        c.strokeText(fl.text, fl.x, fl.y);
        c.fillStyle = fl.color;
        c.fillText(fl.text, fl.x, fl.y);
        if (fl.sub) {
          c.font = '800 12px "PingFang SC", sans-serif';
          c.strokeText(fl.sub, fl.x, fl.y + 18);
          c.fillStyle = PAL.cocoa;
          c.fillText(fl.sub, fl.x, fl.y + 18);
        }
        c.restore();
      }

      c.restore();

      drawHud();
      if (state.phase === 'matchover') drawMatchOver();
    }

    // IME / CapsLock-proof 3x3 key mapping for P1 & P2
    function mapKey(e) {
      const code = e.code || '';
      const k = (e.key || '').toLowerCase();

      const p1CodeIdx = P1_CODES.indexOf(code);
      if (p1CodeIdx !== -1) return { player: 1, holeIdx: p1CodeIdx };
      const p2CodeIdx = P2_CODES.indexOf(code);
      if (p2CodeIdx !== -1) return { player: 2, holeIdx: p2CodeIdx };

      const p1KeyMap = ['q', 'w', 'e', 'a', 's', 'd', 'z', 'x', 'c'];
      const p2KeyMap = ['u', 'i', 'o', 'j', 'k', 'l', 'm', ',', '.'];
      const p1k = p1KeyMap.indexOf(k);
      if (p1k !== -1) return { player: 1, holeIdx: p1k };
      const p2k = p2KeyMap.indexOf(k);
      if (p2k !== -1) return { player: 2, holeIdx: p2k };
      // Chinese IME punctuation fallback for ',' and '.'
      if (k === '，') return { player: 2, holeIdx: 7 };
      if (k === '。') return { player: 2, holeIdx: 8 };
      return null;
    }

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') resetMatch();
        return;
      }

      const m = mapKey(e);
      if (m) {
        if (m.player === 1) heldP1.add(m.holeIdx);
        else heldP2.add(m.holeIdx);
        handleWhack(m.player, m.holeIdx);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const m = mapKey(e);
      if (m) {
        if (m.player === 1) heldP1.delete(m.holeIdx);
        else heldP2.delete(m.holeIdx);
      }
    }, 'keyup');

    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (state.phase === 'matchover') {
        if (
          px >= rematchRect.x &&
          px <= rematchRect.x + rematchRect.w &&
          py >= rematchRect.y &&
          py <= rematchRect.y + rematchRect.h
        ) {
          resetMatch();
        }
        return;
      }

      // Allow mouse/touch clicking a hole directly (left half of hole = P1, right half = P2)
      const layout = getBoardLayout();
      for (let i = 0; i < 9; i++) {
        const h = layout.holes[i];
        const dx = (px - h.cx) / (h.rx * 1.25);
        const dy = (py - (h.cy - 10)) / (h.ry * 2.2);
        if (dx * dx + dy * dy <= 1.2) {
          handleWhack(px < h.cx ? 1 : 2, i);
          return;
        }
      }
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
