// p033 - 双人木头人123 (2P Red Light Green Light)
// Visual Style: 复古操场粉笔跑道 (纸艺与印刷 / Vintage Chalkboard Playground Track)
// Palette: ['#2f4f4f', '#ef4444', '#fde047']

export default {
  id: 'p033',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      slate: '#2f4f4f',
      slateDeep: '#1d3232',
      red: '#ef4444',
      redDark: '#991b1b',
      yellow: '#fde047',
      green: '#4ade80',
      chalk: '#f8fafc',
      chalkSoft: 'rgba(248, 250, 252, 0.35)',
      p1: '#fb7185',
      p1Deep: '#e11d48',
      p2: '#38bdf8',
      p2Deep: '#0284c7',
    };

    const TARGET_WINS = 2; // BO3 三局两胜
    const GRACE_TIME = 0.16; // Fair reaction buffer when turning red
    const CHANTS = ['一…', '二…', '三…', '木头人!'];
    const CAUGHT_QUIPS = ['抓到了! 回去!', '偷动被发现!', '刹不住啦!!', '给我重跑!', '脚还在抖!'];
    const FAKE_QUIPS = ['嘿嘿 骗你的!', '假动作! 别慌!', '差点转身~'];
    const FREEZE_QUIPS = ['神级急停!', '稳如泰山!', '差一点点!', '完美石化!'];

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRematch = false;

    const S = {
      phase: 'ready', // ready | playing | roundEnd | matchEnd
      round: 1,
      wins: [0, 0],
      winner: -1,
      phaseTimer: 0,
      matchEndLock: 0,
      matchBanner: '',
      subBanner: '',
      // Doll state machine
      dollState: 'green', // green | warning | red | fakeout
      dollTimer: 2.2,
      dollDuration: 2.2,
      dollHeadAngle: 0, // 0 = facing away (safe), 1 = facing players (RED!)
      dollChantIdx: 0,
      dollChantTimer: 0,
      dollBubble: '准备起跑！',
      dollBubbleTimer: 2,
      redElapsed: 0,
      greenCount: 0,
      // Juice
      shake: 0,
      flashAlpha: 0,
      flashColor: PAL.red,
      particles: [],
      popups: [],
      lasers: [],
      skids: [],
      doodles: [],
      players: [],
      t: 0,
    };

    function buildDoodles() {
      S.doodles = [];
      for (let i = 0; i < 18; i++) {
        S.doodles.push({
          x: 0.06 + ((i * 0.19) % 0.84),
          y: i % 2 === 0 ? 0.17 + (i % 3) * 0.025 : 0.84 + (i % 3) * 0.025,
          kind: i % 4,
          rot: (i * 0.7) % 1.2 - 0.6,
          size: 7 + (i % 4) * 3,
        });
      }
    }

    function makePlayer(idx) {
      return {
        idx,
        name: idx === 0 ? 'P1 红粉笔' : 'P2 蓝粉笔',
        color: idx === 0 ? PAL.p1 : PAL.p2,
        deep: idx === 0 ? PAL.p1Deep : PAL.p2Deep,
        progress: 0, // 0..1
        speed: 0, // progress/sec
        stride: 0,
        running: false,
        caughtTimer: 0, // >0 while tumbling back to start
        tumbleStart: 0,
        pose: 0,
        wobble: 0,
        sweat: 0,
        boostTimer: 0,
        caughtCount: 0,
        perfectStops: 0,
        justStoppedAt: -10,
        checkedRed: false,
        finishTime: 0,
      };
    }

    function resetRound(keepWins = true) {
      if (!keepWins) {
        S.wins = [0, 0];
        S.round = 1;
        S.winner = -1;
      }
      S.players = [makePlayer(0), makePlayer(1)];
      S.particles = [];
      S.popups = [];
      S.lasers = [];
      S.skids = [];
      S.shake = 0;
      S.flashAlpha = 0;
      S.phase = 'ready';
      S.phaseTimer = 1.45;
      S.matchEndLock = 0;
      S.dollState = 'green';
      S.dollHeadAngle = 0;
      S.dollTimer = 2.0;
      S.dollDuration = 2.0;
      S.dollChantIdx = 0;
      S.dollChantTimer = 0;
      S.dollBubble = `第 ${S.round} 局 预备！`;
      S.dollBubbleTimer = 1.45;
      S.redElapsed = 0;
      S.greenCount = 0;
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const p1Pct = Math.round((S.players[0]?.progress || 0) * 100);
      const p2Pct = Math.round((S.players[1]?.progress || 0) * 100);
      ctx.setHudInfo(
        `第${S.round}局(三局两胜) | P1 ${S.wins[0]}:${S.wins[1]} P2 | 进度 ${p1Pct}% vs ${p2Pct}%`
      );
    }

    function trackGeom() {
      const top = Math.max(82, H * 0.18);
      const bot = Math.min(H - 54, H * 0.83);
      const trackH = Math.max(150, bot - top);
      const startX = Math.max(70, W * 0.1);
      const finishX = Math.min(W - 125, W * 0.8);
      const dollX = Math.min(W - 58, finishX + (W - finishX) * 0.54);
      const laneY = [top + trackH * 0.28, top + trackH * 0.72];
      return { top, bot, trackH, startX, finishX, dollX, laneY };
    }

    function spawnParticles(x, y, color, count = 12, spread = 140, size = 4) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * spread;
        S.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          life: 0.35 + Math.random() * 0.45,
          maxLife: 0.8,
          size: size * (0.6 + Math.random() * 0.8),
          color,
        });
      }
    }

    function addPopup(x, y, text, color = PAL.yellow, scale = 1) {
      S.popups.push({ x, y, text, color, scale, life: 1.05, maxLife: 1.05 });
    }

    function isRunHeld(idx) {
      if (idx === 0) return held.has('KeyD') || held.has('Space');
      return held.has('ArrowRight') || held.has('Enter');
    }

    function enterGreen() {
      const lead = Math.max(S.players[0].progress, S.players[1].progress);
      S.greenCount++;
      S.dollState = 'green';
      // Shorter, tenser green windows as players near the finish line
      const baseMin = lead > 0.65 ? 0.95 : 1.35;
      const baseMax = lead > 0.65 ? 2.15 : 2.95;
      S.dollDuration = baseMin + Math.random() * (baseMax - baseMin);
      S.dollTimer = S.dollDuration;
      S.dollChantIdx = 0;
      S.dollChantTimer = 0.05;
      S.dollBubble = '绿灯！快跑！';
      S.dollBubbleTimer = 0.8;
      ctx.audio.playTone(523.25, 0.1, 'triangle', 0.26, 659.25);
    }

    function enterWarning() {
      S.dollState = 'warning';
      const lead = Math.max(S.players[0].progress, S.players[1].progress);
      // Occasional hilarious fake-out after first cycle
      const willFake = S.greenCount >= 2 && Math.random() < 0.22;
      S.dollDuration = willFake ? 0.34 : clamp(0.42 - lead * 0.12, 0.28, 0.42);
      S.dollTimer = S.dollDuration;
      S.dollBubble = willFake ? '呃…回头？' : '木头人!!';
      S.dollBubbleTimer = 0.5;
      S._willFake = willFake;
      ctx.audio.playTone(680, 0.12, 'square', 0.16, 860);
    }

    function enterFakeout() {
      S.dollState = 'fakeout';
      S.dollDuration = 0.62;
      S.dollTimer = S.dollDuration;
      S.dollBubble = FAKE_QUIPS[Math.floor(Math.random() * FAKE_QUIPS.length)];
      S.dollBubbleTimer = 0.85;
      ctx.audio.playTone(440, 0.08, 'sine', 0.22, 620);
      ctx.setTimeout(() => ctx.audio.playTone(580, 0.09, 'sine', 0.2, 480), 80);
    }

    function enterRed() {
      S.dollState = 'red';
      const lead = Math.max(S.players[0].progress, S.players[1].progress);
      S.dollDuration = lead > 0.7 ? 1.35 + Math.random() * 0.75 : 1.15 + Math.random() * 0.85;
      S.dollTimer = S.dollDuration;
      S.redElapsed = 0;
      S.dollBubble = '红灯！不许动！';
      S.dollBubbleTimer = S.dollDuration;
      S.shake = Math.max(S.shake, 7);
      S.flashAlpha = 0.24;
      S.flashColor = PAL.red;
      for (const p of S.players) p.checkedRed = false;
      ctx.audio.playTone(260, 0.2, 'sawtooth', 0.24, 130);
      ctx.audio.sfx('rim', 'paper');
    }

    function catchPlayer(p) {
      const g = trackGeom();
      const px = lerp(g.startX, g.finishX, p.progress);
      const py = g.laneY[p.idx];
      p.caughtTimer = 0.75;
      p.tumbleStart = p.progress;
      p.speed = 0;
      p.boostTimer = 0;
      p.caughtCount++;
      S.shake = 14;
      S.flashAlpha = 0.34;
      S.flashColor = PAL.red;
      S.lasers.push({
        x1: g.dollX - 10,
        y1: (g.top + g.bot) * 0.5 - 32,
        x2: px,
        y2: py - 10,
        life: 0.42,
        maxLife: 0.42,
      });
      spawnParticles(px, py - 10, PAL.red, 18, 190, 5);
      spawnParticles(px, py - 10, PAL.yellow, 10, 140, 4);
      const quip = CAUGHT_QUIPS[Math.floor(Math.random() * CAUGHT_QUIPS.length)];
      addPopup(px, py - 42, quip, PAL.red, 1.12);
      S.dollBubble = `${p.idx === 0 ? 'P1' : 'P2'} 动啦！退回起点！`;
      S.dollBubbleTimer = 1.1;
      ctx.audio.sfx('laser');
      ctx.setTimeout(() => ctx.audio.sfx('lose'), 70);
    }

    function winRound(idx) {
      const g = trackGeom();
      S.wins[idx]++;
      S.winner = idx;
      const py = g.laneY[idx];
      spawnParticles(g.finishX, py, PAL.yellow, 28, 220, 5.5);
      spawnParticles(g.finishX, py, S.players[idx].color, 20, 190, 4.5);
      addPopup(g.finishX - 40, py - 45, `${idx === 0 ? 'P1' : 'P2'} 冲线夺旗!!`, PAL.yellow, 1.3);
      ctx.audio.sfx('win');
      const totalScore = S.wins[0] * 100 + S.wins[1] * 100 + (S.players[idx].perfectStops * 25);
      ctx.reportScore(totalScore);

      if (S.wins[idx] >= TARGET_WINS) {
        S.phase = 'matchEnd';
        S.matchEndLock = 0.55;
        S.matchBanner = `${idx === 0 ? 'P1 红粉笔' : 'P2 蓝粉笔'} 制霸操场！`;
        S.subBanner = `大比分 ${S.wins[0]} : ${S.wins[1]} ｜ 完美急停 P1:${S.players[0].perfectStops} / P2:${S.players[1].perfectStops}`;
        ctx.reportState('won');
      } else {
        S.phase = 'roundEnd';
        S.phaseTimer = 2.0;
        S.matchBanner = `${idx === 0 ? 'P1' : 'P2'} 拿下第 ${S.round} 局！`;
        S.subBanner = `当前比分 ${S.wins[0]} : ${S.wins[1]} — 即将开启下一局`;
      }
      updateHud();
    }

    function update(dt) {
      S.t += dt;
      S.shake = Math.max(0, S.shake - dt * 28);
      S.flashAlpha = Math.max(0, S.flashAlpha - dt * 1.4);
      if (S.matchEndLock > 0) S.matchEndLock -= dt;
      if (S.dollBubbleTimer > 0) S.dollBubbleTimer -= dt;

      // Particles & popups
      for (let i = S.particles.length - 1; i >= 0; i--) {
        const pt = S.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 260 * dt;
        pt.life -= dt;
        if (pt.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.popups.length - 1; i >= 0; i--) {
        const pp = S.popups[i];
        pp.y -= 36 * dt;
        pp.life -= dt;
        if (pp.life <= 0) S.popups.splice(i, 1);
      }
      for (let i = S.lasers.length - 1; i >= 0; i--) {
        S.lasers[i].life -= dt;
        if (S.lasers[i].life <= 0) S.lasers.splice(i, 1);
      }
      for (let i = S.skids.length - 1; i >= 0; i--) {
        S.skids[i].life -= dt;
        if (S.skids[i].life <= 0) S.skids.splice(i, 1);
      }

      if (S.phase === 'ready') {
        S.phaseTimer -= dt;
        if (S.phaseTimer <= 0) {
          S.phase = 'playing';
          enterGreen();
        }
        return;
      }

      if (S.phase === 'roundEnd') {
        S.phaseTimer -= dt;
        if (S.phaseTimer <= 0) {
          S.round++;
          resetRound(true);
        }
        return;
      }

      if (S.phase !== 'playing') return;

      // Doll state machine
      S.dollTimer -= dt;
      if (S.dollState === 'green') {
        S.dollHeadAngle = lerp(S.dollHeadAngle, 0, Math.min(1, dt * 14));
        S.dollChantTimer -= dt;
        if (S.dollChantTimer <= 0 && S.dollChantIdx < CHANTS.length - 1) {
          const step = S.dollDuration / 3.2;
          S.dollChantTimer = Math.max(0.24, step);
          S.dollBubble = CHANTS[S.dollChantIdx];
          S.dollBubbleTimer = step;
          const notes = [392, 440, 523.25];
          ctx.audio.playTone(notes[S.dollChantIdx % 3], 0.08, 'triangle', 0.2);
          S.dollChantIdx++;
        }
        if (S.dollTimer <= 0) enterWarning();
      } else if (S.dollState === 'warning') {
        S.dollHeadAngle = lerp(S.dollHeadAngle, S._willFake ? 0.45 : 0.35, Math.min(1, dt * 18));
        if (S.dollTimer <= 0) {
          if (S._willFake) enterFakeout();
          else enterRed();
        }
      } else if (S.dollState === 'fakeout') {
        S.dollHeadAngle = lerp(S.dollHeadAngle, 0.1, Math.min(1, dt * 10));
        if (S.dollTimer <= 0) enterGreen();
      } else if (S.dollState === 'red') {
        S.dollHeadAngle = lerp(S.dollHeadAngle, 1, Math.min(1, dt * 24));
        S.redElapsed += dt;
        if (S.dollTimer <= 0) enterGreen();
      }

      // Update players
      const g = trackGeom();
      for (const p of S.players) {
        if (p.caughtTimer > 0) {
          p.caughtTimer = Math.max(0, p.caughtTimer - dt);
          const u = 1 - p.caughtTimer / 0.75;
          p.progress = lerp(p.tumbleStart, 0, Math.min(1, u * 1.18));
          continue;
        }

        const wantRun = isRunHeld(p.idx);
        const wasRunning = p.running;
        p.running = wantRun;

        if (p.boostTimer > 0) p.boostTimer -= dt;

        // Release brake sound & freeze pose!
        if (wasRunning && !wantRun && p.speed > 0.06) {
          p.pose = (p.pose + 1 + Math.floor(Math.random() * 4)) % 5;
          p.wobble = 0.55;
          p.justStoppedAt = S.t;
          const px = lerp(g.startX, g.finishX, p.progress);
          const py = g.laneY[p.idx];
          S.skids.push({ x: px - 12, y: py + 16, life: 0.7, color: p.color });
          spawnParticles(px, py + 16, PAL.chalk, 5, 60, 3);
          ctx.audio.playNoise(0.055, 0.16, 1500, 5200);
        }

        if (wantRun) {
          const maxSpd = p.boostTimer > 0 ? 0.255 : 0.205;
          p.speed = Math.min(maxSpd, p.speed + 0.95 * dt);
          p.stride += dt * (14 + p.speed * 38);
          p.progress = clamp(p.progress + p.speed * dt, 0, 1);
          if (Math.random() < dt * 11) {
            const px = lerp(g.startX, g.finishX, p.progress);
            spawnParticles(px - 10, g.laneY[p.idx] + 18, PAL.chalkSoft, 1, 35, 2.5);
          }
        } else {
          // Crisp friction braking with slight fun slide
          p.speed = Math.max(0, p.speed - 1.55 * dt);
          p.progress = clamp(p.progress + p.speed * dt, 0, 1);
          p.wobble = Math.max(0, p.wobble - dt * 1.2);
        }

        // Red light detection!
        if (S.dollState === 'red' && S.redElapsed >= GRACE_TIME) {
          if (wantRun || p.speed > 0.032) {
            catchPlayer(p);
            continue;
          } else if (!p.checkedRed) {
            p.checkedRed = true;
            // Reward clutch last-second freeze!
            if (p.progress > 0.06 && S.t - p.justStoppedAt < 0.34) {
              p.perfectStops++;
              p.boostTimer = 1.4;
              const px = lerp(g.startX, g.finishX, p.progress);
              const py = g.laneY[p.idx];
              const q = FREEZE_QUIPS[Math.floor(Math.random() * FREEZE_QUIPS.length)];
              addPopup(px, py - 38, `★ ${q}`, PAL.yellow, 0.95);
              spawnParticles(px, py - 14, PAL.yellow, 8, 90, 3.5);
              ctx.audio.sfx('coin', 'paper');
            }
          }
          p.sweat = Math.min(1, p.sweat + dt * 2.5);
        } else {
          p.sweat = Math.max(0, p.sweat - dt * 4);
        }

        // Check finish line!
        if (p.progress >= 1) {
          winRound(p.idx);
          return;
        }
      }

      updateHud();
    }

    // ==================== CHALKBOARD DRAWING ====================

    function drawChalkLine(x1, y1, x2, y2, color, width = 2.5, dashed = false) {
      c.save();
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineCap = 'round';
      if (dashed) c.setLineDash([12, 10]);
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
      c.restore();
    }

    function drawBackground(g) {
      ctx.styles.drawChalkboard(c, W, H);
      // Slate #2f4f4f playground wash so palette matches faithfully
      c.fillStyle = 'rgba(47, 79, 79, 0.56)';
      c.fillRect(0, 0, W, H);

      // Subtle red alert tint across arena during red light
      if (S.dollState === 'red') {
        const pulse = 0.08 + Math.sin(S.t * 16) * 0.04;
        c.fillStyle = `rgba(239, 68, 68, ${pulse})`;
        c.fillRect(0, 0, W, H);
      }

      // Cute chalk playground margin doodles (stars, hopscotch squares, swirls)
      c.save();
      c.strokeStyle = 'rgba(248, 250, 252, 0.14)';
      c.lineWidth = 1.6;
      for (const d of S.doodles) {
        const dx = d.x * W;
        const dy = d.y * H;
        c.save();
        c.translate(dx, dy);
        c.rotate(d.rot);
        if (d.kind === 0) {
          c.strokeRect(-d.size / 2, -d.size / 2, d.size, d.size);
        } else if (d.kind === 1) {
          c.beginPath();
          c.arc(0, 0, d.size * 0.55, 0, Math.PI * 2);
          c.stroke();
        } else if (d.kind === 2) {
          c.beginPath();
          c.moveTo(-d.size * 0.6, 0);
          c.lineTo(d.size * 0.6, 0);
          c.moveTo(0, -d.size * 0.6);
          c.lineTo(0, d.size * 0.6);
          c.stroke();
        } else {
          c.beginPath();
          c.moveTo(-d.size * 0.6, d.size * 0.4);
          c.lineTo(0, -d.size * 0.6);
          c.lineTo(d.size * 0.6, d.size * 0.4);
          c.closePath();
          c.stroke();
        }
        c.restore();
      }
      c.restore();

      // Track borders & lanes
      c.fillStyle = 'rgba(18, 32, 32, 0.34)';
      c.fillRect(g.startX - 24, g.top, g.finishX - g.startX + 42, g.trackH);
      drawChalkLine(g.startX - 24, g.top, g.finishX + 18, g.top, 'rgba(248,250,252,0.75)', 3);
      drawChalkLine(g.startX - 24, g.bot, g.finishX + 18, g.bot, 'rgba(248,250,252,0.75)', 3);
      drawChalkLine(g.startX - 18, (g.top + g.bot) * 0.5, g.finishX + 12, (g.top + g.bot) * 0.5, PAL.chalkSoft, 2, true);

      // Distance tick marks (25%, 50%, 75%)
      c.save();
      c.font = 'bold 12px "Courier New", monospace';
      c.fillStyle = 'rgba(248,250,252,0.32)';
      c.textAlign = 'center';
      for (const pct of [0.25, 0.5, 0.75]) {
        const tx = lerp(g.startX, g.finishX, pct);
        drawChalkLine(tx, g.top + 8, tx, g.bot - 8, 'rgba(248,250,252,0.14)', 1.5, true);
        c.fillText(`${Math.round(pct * 100)}m`, tx, g.top - 7);
      }
      c.restore();

      // Start chalk line
      drawChalkLine(g.startX, g.top, g.startX, g.bot, PAL.yellow, 4);
      c.save();
      c.fillStyle = PAL.yellow;
      c.font = 'bold 13px sans-serif';
      c.textAlign = 'center';
      c.fillText('起点', g.startX, g.top - 8);
      c.restore();

      // Finish checkered chalk line
      const sq = 11;
      const rows = Math.ceil(g.trackH / sq);
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < 2; col++) {
          c.fillStyle = (r + col) % 2 === 0 ? PAL.chalk : 'rgba(15, 23, 23, 0.7)';
          c.fillRect(g.finishX - sq + col * sq, g.top + r * sq, sq, Math.min(sq, g.bot - (g.top + r * sq)));
        }
      }
      c.save();
      c.fillStyle = PAL.yellow;
      c.font = 'bold 13px sans-serif';
      c.textAlign = 'center';
      c.fillText('终点线', g.finishX, g.top - 8);
      c.restore();

      // Skid marks
      for (const sk of S.skids) {
        c.save();
        c.globalAlpha = clamp(sk.life, 0, 1) * 0.6;
        drawChalkLine(sk.x - 16, sk.y, sk.x + 8, sk.y, sk.color, 3);
        drawChalkLine(sk.x - 12, sk.y + 5, sk.x + 4, sk.y + 5, PAL.chalk, 2);
        c.restore();
      }
    }

    function drawDoll(g) {
      const dx = g.dollX;
      const dy = (g.top + g.bot) * 0.5;
      const facing = S.dollHeadAngle; // 0 away, 1 facing left toward players
      const isRed = S.dollState === 'red';
      const isWarn = S.dollState === 'warning';

      c.save();
      c.translate(dx, dy);

      // Red vision scan cone when facing players
      if (isRed) {
        const grad = c.createLinearGradient(-12, -26, g.startX - dx, -26);
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.34)');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0.03)');
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(-10, -28);
        c.lineTo(g.startX - dx - 20, -g.trackH * 0.52);
        c.lineTo(g.startX - dx - 20, g.trackH * 0.52);
        c.closePath();
        c.fill();
      }

      // Traffic signal lamp above doll
      const lampY = -98;
      c.fillStyle = '#182424';
      c.strokeStyle = PAL.chalk;
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(-24, lampY - 16, 48, 30, 8);
      c.fill();
      c.stroke();

      const lightColor = isRed ? PAL.red : (isWarn ? PAL.yellow : PAL.green);
      c.fillStyle = lightColor;
      c.shadowColor = lightColor;
      c.shadowBlur = isRed ? 18 : 10;
      c.beginPath();
      c.arc(0, lampY - 1, 10, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;

      // Ground chalk shadow
      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.beginPath();
      c.ellipse(0, 44, 28, 9, 0, 0, Math.PI * 2);
      c.fill();

      // Dress / wooden body
      c.fillStyle = isRed ? '#b91c1c' : '#d97706';
      c.strokeStyle = PAL.chalk;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-14, -8);
      c.lineTo(14, -8);
      c.lineTo(24, 38);
      c.lineTo(-24, 38);
      c.closePath();
      c.fill();
      c.stroke();

      // Yellow collar
      c.fillStyle = PAL.yellow;
      c.beginPath();
      c.roundRect(-13, -10, 26, 9, 4);
      c.fill();

      // Head wobble on warning
      const twitch = isWarn ? Math.sin(S.t * 48) * 3.5 : 0;
      c.save();
      c.translate(twitch, -34);

      // Pigtails
      const tailShift = lerp(0, 6, facing);
      c.fillStyle = '#1f2937';
      c.strokeStyle = PAL.chalk;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(-20 + tailShift, -2, 9, 0, Math.PI * 2);
      c.arc(20 - tailShift * 0.4, -2, 9, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Head sphere
      c.fillStyle = facing > 0.5 ? '#fde6c4' : '#262b30';
      c.strokeStyle = PAL.chalk;
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(0, 0, 22, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Face when turned toward players
      if (facing > 0.35) {
        c.globalAlpha = clamp((facing - 0.35) / 0.5, 0, 1);
        // Bangs
        c.fillStyle = '#1f2937';
        c.beginPath();
        c.arc(0, -4, 21, Math.PI * 1.05, Math.PI * 1.95);
        c.fill();
        // Glowing red scanning eyes!
        const eyeCol = isRed ? PAL.red : '#111827';
        c.fillStyle = eyeCol;
        if (isRed) {
          c.shadowColor = PAL.red;
          c.shadowBlur = 12;
        }
        c.beginPath();
        c.arc(-10, 1, isRed ? 4.8 : 3.5, 0, Math.PI * 2);
        c.arc(1, 1, isRed ? 4.8 : 3.5, 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;
        // Cheek blush & stern mouth
        c.fillStyle = 'rgba(239,68,68,0.45)';
        c.beginPath();
        c.arc(-14, 7, 3.5, 0, Math.PI * 2);
        c.arc(5, 7, 3.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#1f2937';
        c.lineWidth = 2;
        c.beginPath();
        if (isRed) {
          c.moveTo(-9, 10);
          c.lineTo(0, 10);
        } else {
          c.arc(-4.5, 8, 4, 0, Math.PI);
        }
        c.stroke();
        c.globalAlpha = 1;
      } else {
        // Back of hair ribbon
        c.fillStyle = PAL.red;
        c.beginPath();
        c.arc(0, 4, 5, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      // Speech bubble
      if (S.dollBubbleTimer > 0 && S.dollBubble) {
        c.save();
        c.font = 'bold 14px sans-serif';
        const tw = Math.max(82, c.measureText(S.dollBubble).width + 24);
        const bx = -tw - 20;
        const by = -78;
        c.fillStyle = isRed ? PAL.red : PAL.yellow;
        c.strokeStyle = '#182424';
        c.lineWidth = 2.5;
        c.beginPath();
        c.roundRect(bx, by, tw, 30, 10);
        c.fill();
        c.stroke();
        c.fillStyle = isRed ? '#ffffff' : '#182424';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(S.dollBubble, bx + tw / 2, by + 15);
        c.restore();
      }

      c.restore();
    }

    function drawPlayer(p, g) {
      const px = lerp(g.startX, g.finishX, p.progress);
      const py = g.laneY[p.idx];
      const tumbling = p.caughtTimer > 0;
      const moving = p.speed > 0.02 && !tumbling;

      c.save();
      c.translate(px, py);

      if (tumbling) {
        const arcY = -Math.sin((1 - p.caughtTimer / 0.75) * Math.PI) * 58;
        c.translate(0, arcY);
        c.rotate(S.t * 16 * (p.idx === 0 ? -1 : 1));
      } else if (moving) {
        c.translate(0, -Math.abs(Math.sin(p.stride)) * 6);
        c.rotate(0.18 + Math.sin(p.stride) * 0.06);
      } else if (p.wobble > 0) {
        c.rotate(Math.sin(S.t * 28) * p.wobble * 0.25);
      }

      // Shadow
      if (!tumbling) {
        c.fillStyle = 'rgba(0,0,0,0.28)';
        c.beginPath();
        c.ellipse(0, 22, 16, 5.5, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Boost aura
      if (p.boostTimer > 0 && !tumbling) {
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, -4, 24 + Math.sin(S.t * 18) * 3, 0, Math.PI * 2);
        c.stroke();
      }

      // Chalk stick-runner body
      c.strokeStyle = p.color;
      c.lineWidth = 4.2;
      c.lineCap = 'round';
      c.lineJoin = 'round';

      // Legs
      let l1x = -7, l1y = 20, l2x = 8, l2y = 20;
      let a1x = -12, a1y = 2, a2x = 13, a2y = -2;
      if (moving) {
        const s = Math.sin(p.stride);
        l1x = -s * 14; l1y = 19 - Math.max(0, s) * 6;
        l2x = s * 14;  l2y = 19 - Math.max(0, -s) * 6;
        a1x = s * 14;  a1y = -1;
        a2x = -s * 14; a2y = -3;
      } else if (!tumbling) {
        // Hilarious freeze poses!
        if (p.pose === 0) { a1x = -15; a1y = -14; a2x = 15; a2y = -14; l1x = -10; l2x = 10; }
        else if (p.pose === 1) { a1x = -17; a1y = -4; a2x = 17; a2y = -10; l1x = 0; l2x = 13; l2y = 11; }
        else if (p.pose === 2) { a1x = -14; a1y = -10; a2x = 16; a2y = -16; l1x = -11; l2x = 8; }
        else if (p.pose === 3) { a1x = -6; a1y = 8; a2x = 14; a2y = 6; l1x = -9; l2x = 9; }
        else { a1x = -16; a1y = 0; a2x = 15; a2y = 2; l1x = -12; l2x = 12; l2y = 16; }
      }

      // Torso
      c.beginPath();
      c.moveTo(0, -10);
      c.lineTo(0, 6);
      // Legs
      c.moveTo(0, 6); c.lineTo(l1x, l1y);
      c.moveTo(0, 6); c.lineTo(l2x, l2y);
      // Arms
      c.moveTo(0, -5); c.lineTo(a1x, a1y);
      c.moveTo(0, -5); c.lineTo(a2x, a2y);
      c.stroke();

      // Head with chalk headband
      c.fillStyle = PAL.chalk;
      c.strokeStyle = p.color;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, -20, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Headband
      c.fillStyle = p.deep;
      c.fillRect(-10, -27, 20, 4.5);

      // Eyes (dizzy X when caught, focused when running, wide when frozen in red!)
      c.fillStyle = '#1e293b';
      c.strokeStyle = '#1e293b';
      c.lineWidth = 1.8;
      if (tumbling) {
        c.beginPath();
        c.moveTo(-5, -22); c.lineTo(-1, -18); c.moveTo(-1, -22); c.lineTo(-5, -18);
        c.moveTo(2, -22); c.lineTo(6, -18); c.moveTo(6, -22); c.lineTo(2, -18);
        c.stroke();
      } else {
        const r = S.dollState === 'red' ? 2.4 : 1.9;
        c.beginPath();
        c.arc(2, -20, r, 0, Math.PI * 2);
        c.arc(7, -20, r, 0, Math.PI * 2);
        c.fill();
      }

      // Sweat drops when frozen during red light
      if (p.sweat > 0.2 && !tumbling) {
        c.fillStyle = '#7dd3fc';
        const dropY = -28 + ((S.t * 28) % 10);
        c.beginPath();
        c.arc(-13, dropY, 2.8, 0, Math.PI * 2);
        c.fill();
      }

      c.restore();

      // Player label tag
      c.save();
      c.font = 'bold 12px sans-serif';
      c.textAlign = 'center';
      c.fillStyle = p.color;
      c.fillText(p.idx === 0 ? 'P1' : 'P2', px, py - 38);
      c.restore();
    }

    function drawHUD() {
      // Top chalkboard scoreboard bar
      const barW = Math.min(W - 32, 620);
      const barX = (W - barW) / 2;
      c.save();
      c.fillStyle = 'rgba(20, 34, 34, 0.88)';
      c.strokeStyle = 'rgba(248, 250, 252, 0.45)';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(barX, 12, barW, 50, 12);
      c.fill();
      c.stroke();

      // P1 score & dots
      c.textBaseline = 'middle';
      c.font = 'bold 16px sans-serif';
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText(`P1 红粉笔`, barX + 16, 37);
      for (let i = 0; i < TARGET_WINS; i++) {
        c.fillStyle = i < S.wins[0] ? PAL.yellow : 'rgba(255,255,255,0.18)';
        c.beginPath();
        c.arc(barX + 114 + i * 20, 37, 6.5, 0, Math.PI * 2);
        c.fill();
      }

      // Center lamp status pill
      const statusText =
        S.phase === 'ready'
          ? '准备起跑...'
          : S.dollState === 'red'
            ? '🔴 红灯 停!'
            : S.dollState === 'warning'
              ? '🟡 小心转身!'
              : '🟢 绿灯 狂奔!';
      const statusCol =
        S.dollState === 'red' ? PAL.red : (S.dollState === 'warning' ? PAL.yellow : PAL.green);
      c.textAlign = 'center';
      c.font = 'bold 18px sans-serif';
      c.fillStyle = statusCol;
      c.fillText(statusText, W / 2, 37);

      // P2 score & dots
      c.textAlign = 'right';
      c.font = 'bold 16px sans-serif';
      c.fillStyle = PAL.p2;
      c.fillText(`P2 蓝粉笔`, barX + barW - 16, 37);
      for (let i = 0; i < TARGET_WINS; i++) {
        c.fillStyle = i < S.wins[1] ? PAL.yellow : 'rgba(255,255,255,0.18)';
        c.beginPath();
        c.arc(barX + barW - 114 - i * 20, 37, 6.5, 0, Math.PI * 2);
        c.fill();
      }

      // Bottom control legend
      c.fillStyle = 'rgba(248, 250, 252, 0.78)';
      c.font = 'bold 13px sans-serif';
      c.textAlign = 'center';
      c.fillText(
        'P1 按住 D / 空格 狂奔   ｜   P2 按住 L / O(回车) 狂奔   ｜   红灯亮起瞬间立刻松手！',
        W / 2,
        H - 18
      );
      c.restore();
    }

    function drawOverlay() {
      if (S.phase === 'ready') {
        const n = Math.ceil(S.phaseTimer * 2);
        c.save();
        c.fillStyle = 'rgba(15, 28, 28, 0.45)';
        c.fillRect(0, 0, W, H);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.yellow;
        c.font = 'bold 42px sans-serif';
        c.fillText(`第 ${S.round} 局`, W / 2, H * 0.44);
        c.fillStyle = PAL.chalk;
        c.font = 'bold 20px sans-serif';
        c.fillText(n > 1 ? '手指放在跑键上，准备…' : '绿灯即刻出发！', W / 2, H * 0.54);
        c.restore();
        return;
      }

      if (S.phase === 'roundEnd' || S.phase === 'matchEnd') {
        c.save();
        c.fillStyle = 'rgba(15, 25, 25, 0.62)';
        c.fillRect(0, 0, W, H);

        const cw = Math.min(W - 40, 440);
        const ch = S.phase === 'matchEnd' ? 210 : 140;
        const cx = (W - cw) / 2;
        const cy = (H - ch) / 2;
        c.fillStyle = '#223838';
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(cx, cy, cw, ch, 16);
        c.fill();
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.yellow;
        c.font = 'bold 28px sans-serif';
        c.fillText(S.matchBanner, W / 2, cy + 48);

        c.fillStyle = PAL.chalk;
        c.font = '15px sans-serif';
        c.fillText(S.subBanner, W / 2, cy + 90);

        if (S.phase === 'matchEnd') {
          const bw = 186;
          const bh = 44;
          const bx = W / 2 - bw / 2;
          const by = cy + ch - 62;
          rematchRect = { x: bx, y: by, w: bw, h: bh };
          c.fillStyle = hoverRematch ? '#fef08a' : PAL.yellow;
          c.beginPath();
          c.roundRect(bx, by, bw, bh, 10);
          c.fill();
          c.fillStyle = '#1b2e2e';
          c.font = 'bold 17px sans-serif';
          c.fillText('再来一局 (空格/O)', W / 2, by + bh / 2);
        }
        c.restore();
      }
    }

    function render() {
      const g = trackGeom();
      c.save();
      if (S.shake > 0.2) {
        c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
      }

      drawBackground(g);
      drawDoll(g);
      for (const p of S.players) drawPlayer(p, g);

      // Red chalk lasers when catching cheaters
      for (const ls of S.lasers) {
        const a = ls.life / ls.maxLife;
        c.save();
        c.strokeStyle = PAL.red;
        c.lineWidth = 8 * a;
        c.shadowColor = PAL.red;
        c.shadowBlur = 16;
        c.beginPath();
        c.moveTo(ls.x1, ls.y1);
        c.lineTo(ls.x2, ls.y2);
        c.stroke();
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 2.5 * a;
        c.stroke();
        c.restore();
      }

      // Chalk dust & star particles
      for (const pt of S.particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Floating comic popups
      for (const pp of S.popups) {
        c.save();
        c.globalAlpha = clamp(pp.life / pp.maxLife, 0, 1);
        c.font = `bold ${Math.round(16 * pp.scale)}px sans-serif`;
        c.textAlign = 'center';
        c.strokeStyle = '#102020';
        c.lineWidth = 4;
        c.strokeText(pp.text, pp.x, pp.y);
        c.fillStyle = pp.color;
        c.fillText(pp.text, pp.x, pp.y);
        c.restore();
      }

      if (S.flashAlpha > 0.01) {
        c.fillStyle = S.flashColor;
        c.globalAlpha = S.flashAlpha;
        c.fillRect(0, 0, W, H);
        c.globalAlpha = 1;
      }

      c.restore();
      drawHUD();
      drawOverlay();
    }

    // ==================== INPUT & LIFECYCLE ====================

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (
        S.phase === 'matchEnd' &&
        S.matchEndLock <= 0 &&
        !e.repeat &&
        (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyD' || e.code === 'ArrowRight')
      ) {
        resetRound(false);
        return;
      }
      held.add(e.code);
    }, 'keydown');

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      held.delete(e.code);
    }, 'keyup');

    const getCanvasPos = (e) => {
      const r = view.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e) => {
      if (S.phase !== 'matchEnd') { hoverRematch = false; return; }
      const p = getCanvasPos(e);
      hoverRematch =
        p.x >= rematchRect.x && p.x <= rematchRect.x + rematchRect.w &&
        p.y >= rematchRect.y && p.y <= rematchRect.y + rematchRect.h;
    };
    const onClick = (e) => {
      if (S.phase !== 'matchEnd') return;
      const p = getCanvasPos(e);
      if (
        p.x >= rematchRect.x && p.x <= rematchRect.x + rematchRect.w &&
        p.y >= rematchRect.y && p.y <= rematchRect.y + rematchRect.h
      ) {
        resetRound(false);
      }
    };
    view.canvas.addEventListener('mousemove', onMove);
    view.canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('mousemove', onMove);
      view.canvas.removeEventListener('click', onClick);
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    buildDoodles();
    resetRound(false);
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        held.clear();
        resetRound(false);
      },
    };
  },
};
