// p035 - 双人音乐抢椅子 (2P Musical Chairs Party)
// Visual Style: 温暖马戏团木地板 (古典与桌游) | Palette: ['#f4e2c6', '#dc2626', '#1d4ed8']

export default {
  id: 'p035',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      wood: '#f4e2c6', woodDark: '#d6b482', ringCream: '#fdf5e6',
      p1: '#dc2626', p1Light: '#fca5a5', p1Dark: '#991b1b',
      p2: '#1d4ed8', p2Light: '#93c5fd', p2Dark: '#1e3a8a',
      gold: '#f59e0b', goldBright: '#fde047', velvet: '#b91c1c', velvetGold: '#eab308',
      ink: '#3b2314', clown: '#16a34a', fart: '#84cc16',
    };

    const ROUNDS = [
      { name: '第一轮·经典独座', pts: 1, trap: false, bananas: 0, scoot: false, clown: false, gold: false },
      { name: '第二轮·放屁陷阱椅', pts: 1, trap: true, bananas: 1, scoot: false, clown: false, gold: false },
      { name: '第三轮·香蕉滑梯战', pts: 1, trap: false, bananas: 4, scoot: false, clown: false, gold: false },
      { name: '第四轮·逃跑滚轮椅', pts: 1, trap: false, bananas: 2, scoot: true, clown: false, gold: false },
      { name: '终极轮·双倍金王座', pts: 2, trap: true, bananas: 3, scoot: false, clown: true, gold: true },
    ];
    const SUDDEN = { name: '加时赛·绝杀金王座', pts: 1, trap: true, bananas: 2, scoot: true, clown: false, gold: true };

    // Circus oom-pah melody notes (Hz)
    const MELODY = [
      523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 739.99,
      659.25, 783.99, 1046.5, 987.77, 880.0, 783.99, 659.25, 587.33,
    ];
    const BASS = [130.81, 196.0, 146.83, 220.0, 164.81, 246.94, 174.61, 196.0];

    const held = new Set();
    let arena = { cx: 0, cy: 0, rx: 220, ry: 140, ropeR: 82 };
    let rematchBtn = { x: 0, y: 0, w: 200, h: 48 };
    let hoverRematch = false;

    let state = {};

    function computeArena() {
      const topPad = 86, botPad = 46;
      arena.cx = W * 0.5;
      arena.cy = topPad + (H - topPad - botPad) * 0.52;
      arena.rx = Math.min(W * 0.42, 340);
      arena.ry = Math.min((H - topPad - botPad) * 0.44, 215);
      arena.ropeR = Math.min(arena.rx, arena.ry) * 0.48;
    }

    function makePlayer(idx, x, y, color, light, dark, label) {
      return {
        idx, x, y, vx: 0, vy: 0, r: 21, face: idx === 0 ? 0 : Math.PI,
        color, light, dark, label,
        dashCd: 0, diveT: 0, stunT: 0, dizzyT: 0, seated: false,
        stepPhase: 0, blush: 0, expr: 'happy', bounceY: 0,
      };
    }

    function addPop(x, y, text, color = '#fff', size = 20, dur = 1.1) {
      state.pops.push({ x, y, vy: -48, text, color, size, t: dur, maxT: dur });
    }

    function addBurst(x, y, color, count = 14, speed = 170) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        state.parts.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
          r: 3 + Math.random() * 4.5, color, life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
          shape: Math.random() < 0.4 ? 'star' : 'rect',
        });
      }
    }

    function addNote(x, y) {
      const syms = ['♪', '♫', '♩', '♬'];
      const cols = ['#dc2626', '#1d4ed8', '#f59e0b', '#16a34a', '#9333ea'];
      state.notes.push({
        x: x + (Math.random() - 0.5) * 28, y: y - 8,
        vx: (Math.random() - 0.5) * 55, vy: -52 - Math.random() * 35,
        sym: syms[Math.floor(Math.random() * syms.length)],
        color: cols[Math.floor(Math.random() * cols.length)],
        t: 1.0, phase: Math.random() * 6,
      });
    }

    function shake(amt) {
      state.shake = Math.max(state.shake, amt);
    }

    function setupRound(idx) {
      const cfg = idx < ROUNDS.length ? ROUNDS[idx] : SUDDEN;
      state.roundIdx = idx;
      state.cfg = cfg;
      state.phase = 'intro'; // intro -> music -> scramble -> roundEnd -> matchOver
      state.phaseT = 1.15;
      state.musicDur = 2.7 + Math.random() * 3.1;
      state.musicElapsed = 0;
      state.beatAcc = 0;
      state.beatIdx = 0;
      state.gramPulse = 0;
      state.stopFlash = 0;
      state.fakeDone = false;
      state.fakeTimer = (idx >= 2 && Math.random() < 0.45) ? (1.2 + Math.random() * 1.4) : 99;
      state.fakePause = 0;
      state.scrambleT = 0;
      state.roundWinner = -1;
      state.winnerBanner = '';
      state.winnerSub = '';
      state.notes = [];
      state.bananas = [];

      const rx = arena.rx * 0.72, ry = arena.ry * 0.72;
      state.players = [
        makePlayer(0, arena.cx - rx, arena.cy, PAL.p1, PAL.p1Light, PAL.p1Dark, 'P1 红帽'),
        makePlayer(1, arena.cx + rx, arena.cy, PAL.p2, PAL.p2Light, PAL.p2Dark, 'P2 蓝帽'),
      ];

      // Build chairs inside the velvet rope
      state.chairs = [];
      if (cfg.trap) {
        const flip = Math.random() < 0.5 ? -1 : 1;
        const off = Math.min(46, arena.ropeR * 0.56);
        state.chairs.push({ x: arena.cx - off * flip, y: arena.cy, vx: 0, vy: 0, trap: false, gold: cfg.gold, claimedBy: -1, squash: 0, wobble: 0 });
        state.chairs.push({ x: arena.cx + off * flip, y: arena.cy, vx: 0, vy: 0, trap: true, gold: false, claimedBy: -1, squash: 0, wobble: 0, sprung: false });
      } else {
        state.chairs.push({ x: arena.cx, y: arena.cy, vx: 0, vy: 0, trap: false, gold: cfg.gold, claimedBy: -1, squash: 0, wobble: 0 });
      }

      // Banana peels placed on the circling track
      for (let i = 0; i < cfg.bananas; i++) {
        const a = (i / cfg.bananas) * Math.PI * 2 + 0.4 + Math.random() * 0.5;
        const rScale = 0.68 + Math.random() * 0.14;
        state.bananas.push({
          x: arena.cx + Math.cos(a) * arena.rx * rScale,
          y: arena.cy + Math.sin(a) * arena.ry * rScale,
          cd: 0, rot: Math.random() * 6,
        });
      }

      // Optional silly NPC clown
      state.clown = cfg.clown ? {
        x: arena.cx, y: arena.cy + ry * 0.95, vx: 0, vy: 0, r: 19,
        ang: Math.PI * 0.5, stunT: 0, seated: false, step: 0,
      } : null;

      ctx.setHudInfo(`${cfg.name} ｜ P1 ${state.scores[0]} : ${state.scores[1]} P2`);
      ctx.audio.sfx('bell');
    }

    function initGame() {
      computeArena();
      state = {
        scores: [0, 0],
        roundIdx: 0,
        cfg: ROUNDS[0],
        phase: 'intro',
        phaseT: 1.1,
        players: [],
        chairs: [],
        bananas: [],
        clown: null,
        parts: [],
        pops: [],
        notes: [],
        shake: 0,
        time: 0,
        spotAng: 0,
        matchWinner: -1,
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      setupRound(0);
    }

    function triggerAction(pIdx) {
      if (state.phase === 'matchOver') {
        initGame();
        return;
      }
      const p = state.players[pIdx];
      if (!p || p.stunT > 0 || p.seated || state.phase === 'intro' || state.phase === 'roundEnd') return;
      if (p.dashCd > 0) return;

      // Determine aim direction: held keys or towards nearest real chair (during scramble) or facing
      let dx = 0, dy = 0;
      if (pIdx === 0) {
        if (held.has('KeyA')) dx -= 1;
        if (held.has('KeyD')) dx += 1;
        if (held.has('KeyW')) dy -= 1;
        if (held.has('KeyS')) dy += 1;
      } else {
        if (held.has('ArrowLeft')) dx -= 1;
        if (held.has('ArrowRight')) dx += 1;
        if (held.has('ArrowUp')) dy -= 1;
        if (held.has('ArrowDown')) dy += 1;
      }
      if (dx === 0 && dy === 0) {
        if (state.phase === 'scramble' && state.chairs.length > 0) {
          let best = state.chairs[0], bestD = Infinity;
          for (const ch of state.chairs) {
            if (ch.sprung) continue;
            const d = dist(p.x, p.y, ch.x, ch.y);
            if (d < bestD) { bestD = d; best = ch; }
          }
          const ang = Math.atan2(best.y - p.y, best.x - p.x);
          dx = Math.cos(ang); dy = Math.sin(ang);
        } else {
          dx = Math.cos(p.face); dy = Math.sin(p.face);
        }
      } else {
        const len = Math.hypot(dx, dy);
        dx /= len; dy /= len;
      }

      p.face = Math.atan2(dy, dx);
      if (state.phase === 'music') {
        // Fake-out stumble if pressing during fake pause!
        if (state.fakePause > 0) {
          p.stunT = 0.45;
          p.dizzyT = 0.6;
          p.vx = -dx * 160; p.vy = -dy * 160;
          addPop(p.x, p.y - 26, '假动作上当啦!', PAL.gold, 17);
          ctx.audio.playTone(220, 0.18, 'sawtooth', 0.25, 110);
          return;
        }
        // Shoulder bump dash!
        p.vx = dx * 430; p.vy = dy * 430;
        p.dashCd = 0.65;
        p.diveT = 0.22;
        ctx.audio.playTone(320 + pIdx * 90, 0.1, 'triangle', 0.28, 560);
        addBurst(p.x, p.y, p.light, 6, 95);
      } else if (state.phase === 'scramble') {
        // Big comedic belly-flop dive toward the chair!
        p.vx = dx * 580; p.vy = dy * 580;
        p.dashCd = 0.42;
        p.diveT = 0.28;
        p.expr = 'dive';
        ctx.audio.playTone(380 + pIdx * 80, 0.14, 'sine', 0.32, 760);
        addBurst(p.x, p.y, PAL.goldBright, 8, 120);
      }
    }

    function claimChair(chair, whoIdx) {
      if (chair.trap) {
        if (chair.sprung) return;
        chair.sprung = true;
        chair.squash = 1;
        shake(11);
        // Comedic fart sound!
        ctx.audio.playTone(135, 0.28, 'sawtooth', 0.36, 58);
        ctx.audio.playNoise(0.22, 0.3, 120, 900);
        addBurst(chair.x, chair.y, PAL.fart, 22, 220);
        if (whoIdx >= 0) {
          const p = state.players[whoIdx];
          const a = Math.atan2(p.y - chair.y, p.x - chair.x) || (whoIdx === 0 ? Math.PI : 0);
          p.vx = Math.cos(a) * 480; p.vy = Math.sin(a) * 480;
          p.stunT = 0.72; p.dizzyT = 0.95; p.expr = 'dizzy';
          addPop(chair.x, chair.y - 34, '噗——放屁陷阱椅!', '#4d7c0f', 21, 1.3);
        }
        return;
      }

      // Real chair claimed!
      chair.claimedBy = whoIdx;
      chair.squash = 1.25;
      state.phase = 'roundEnd';
      state.phaseT = 2.05;
      state.roundWinner = whoIdx;
      shake(12);
      addBurst(chair.x, chair.y, PAL.goldBright, 26, 260);
      addBurst(chair.x, chair.y, whoIdx === 0 ? PAL.p1 : (whoIdx === 1 ? PAL.p2 : PAL.clown), 20, 220);

      if (whoIdx === 0 || whoIdx === 1) {
        const w = state.players[whoIdx];
        const l = state.players[1 - whoIdx];
        w.seated = true; w.x = chair.x; w.y = chair.y - 4; w.vx = 0; w.vy = 0; w.expr = 'smug';
        // Bounce the loser comically away
        const a = Math.atan2(l.y - chair.y, l.x - chair.x) || (whoIdx === 0 ? 0 : Math.PI);
        l.vx = Math.cos(a) * 380; l.vy = Math.sin(a) * 380;
        l.dizzyT = 2.0; l.expr = 'dizzy';
        state.scores[whoIdx] += state.cfg.pts;
        ctx.reportScore(Math.max(state.scores[0], state.scores[1]));
        const ms = Math.round(state.scrambleT * 1000);
        state.winnerBanner = `${w.label} 抢座成功！+${state.cfg.pts}分`;
        const quips = ['屁股精准降落！', '一屁股坐稳王座！', '对手慢了半拍！', '丝滑飞扑抢座！'];
        state.winnerSub = `${quips[Math.floor(Math.random() * quips.length)]}（耗时 ${(ms / 1000).toFixed(2)}秒）`;
        addPop(w.x, w.y - 38, `+${state.cfg.pts} 分!`, PAL.gold, 26, 1.5);
        addPop(l.x, l.y - 34, '坐空摔屁墩!', l.color, 18, 1.4);
        ctx.audio.sfx('win');
      } else {
        // Clown stole it!
        state.clown.seated = true;
        state.clown.x = chair.x; state.clown.y = chair.y - 4;
        for (const p of state.players) {
          const a = Math.atan2(p.y - chair.y, p.x - chair.x);
          p.vx = Math.cos(a) * 320; p.vy = Math.sin(a) * 320;
          p.dizzyT = 1.9; p.expr = 'dizzy';
        }
        state.winnerBanner = '🤡 小丑渔翁得利！本轮无人得分';
        state.winnerSub = '两人光顾着互撞，椅子被小丑坐走啦！';
        ctx.audio.sfx('lose');
      }
      ctx.setHudInfo(`${state.cfg.name} ｜ P1 ${state.scores[0]} : ${state.scores[1]} P2`);
    }

    function updateMusic(dt) {
      if (state.fakePause > 0) {
        state.fakePause -= dt;
        if (state.fakePause <= 0) {
          addPop(arena.cx, arena.cy - arena.ropeR - 18, '哈哈假停顿！继续转！', PAL.gold, 20, 1.1);
          ctx.audio.playTone(660, 0.1, 'triangle', 0.3, 880);
        }
        return;
      }
      state.musicElapsed += dt;
      if (!state.fakeDone && state.musicElapsed >= state.fakeTimer && state.musicElapsed < state.musicDur - 0.9) {
        state.fakeDone = true;
        state.fakePause = 0.52;
        ctx.audio.playTone(420, 0.12, 'triangle', 0.25, 290);
        addPop(arena.cx, arena.cy - arena.ropeR - 16, '呃…？', PAL.ink, 20, 0.55);
        return;
      }

      // Speed up tempo slightly as music nears stopping
      const progress = clamp(state.musicElapsed / state.musicDur, 0, 1);
      const beatInterval = lerp(0.24, 0.17, progress);
      state.beatAcc += dt;
      if (state.beatAcc >= beatInterval) {
        state.beatAcc -= beatInterval;
        const n = MELODY[state.beatIdx % MELODY.length];
        const b = BASS[state.beatIdx % BASS.length];
        ctx.audio.playTone(n, 0.13, 'triangle', 0.22);
        if (state.beatIdx % 2 === 0) ctx.audio.playTone(b, 0.14, 'sine', 0.22);
        else ctx.audio.sfx('rim');
        state.beatIdx++;
        state.gramPulse = 1;
        addNote(arena.cx, 56);
      }

      if (state.musicElapsed >= state.musicDur) {
        // MUSIC STOPS ABRUPTLY!
        state.phase = 'scramble';
        state.scrambleT = 0;
        state.stopFlash = 1;
        shake(9);
        // Record scratch SFX!
        ctx.audio.playNoise(0.16, 0.36, 1200, 5200);
        ctx.audio.playTone(760, 0.2, 'sawtooth', 0.28, 120);
        addPop(arena.cx, arena.cy - 54, '音乐停！快抢座！', PAL.p1, 30, 1.15);
        for (const p of state.players) p.expr = 'shock';
      }
    }

    function updatePlayers(dt) {
      const moveSpeed = state.phase === 'scramble' ? 285 : 235;
      for (const p of state.players) {
        p.dashCd = Math.max(0, p.dashCd - dt);
        p.diveT = Math.max(0, p.diveT - dt);
        p.dizzyT = Math.max(0, p.dizzyT - dt);
        if (p.seated) { p.bounceY = Math.abs(Math.sin(state.time * 8)) * 5; continue; }

        if (p.stunT > 0) {
          p.stunT -= dt;
          p.vx *= Math.pow(0.06, dt);
          p.vy *= Math.pow(0.06, dt);
        } else if (state.phase === 'music' || state.phase === 'scramble') {
          let ix = 0, iy = 0;
          if (p.idx === 0) {
            if (held.has('KeyA')) ix -= 1;
            if (held.has('KeyD')) ix += 1;
            if (held.has('KeyW')) iy -= 1;
            if (held.has('KeyS')) iy += 1;
          } else {
            if (held.has('ArrowLeft')) ix -= 1;
            if (held.has('ArrowRight')) ix += 1;
            if (held.has('ArrowUp')) iy -= 1;
            if (held.has('ArrowDown')) iy += 1;
          }
          if (ix !== 0 || iy !== 0) {
            const len = Math.hypot(ix, iy);
            ix /= len; iy /= len;
            p.face = Math.atan2(iy, ix);
            if (p.diveT <= 0) {
              p.vx = lerp(p.vx, ix * moveSpeed, clamp(dt * 12, 0, 1));
              p.vy = lerp(p.vy, iy * moveSpeed, clamp(dt * 12, 0, 1));
            }
            p.stepPhase += dt * 15;
          } else if (p.diveT <= 0) {
            p.vx *= Math.pow(0.002, dt);
            p.vy *= Math.pow(0.002, dt);
          }
        } else {
          p.vx *= Math.pow(0.04, dt);
          p.vy *= Math.pow(0.04, dt);
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Keep inside oval circus ring
        const nx = (p.x - arena.cx) / (arena.rx - p.r);
        const ny = (p.y - arena.cy) / (arena.ry - p.r);
        const nLen = Math.hypot(nx, ny);
        if (nLen > 1) {
          p.x = arena.cx + (nx / nLen) * (arena.rx - p.r);
          p.y = arena.cy + (ny / nLen) * (arena.ry - p.r);
          p.vx *= -0.45; p.vy *= -0.45;
        }

        // During music, velvet rope keeps players outside center circle!
        if (state.phase === 'music' || state.phase === 'intro') {
          const d = dist(p.x, p.y, arena.cx, arena.cy);
          const minR = arena.ropeR + p.r + 4;
          if (d < minR) {
            const a = Math.atan2(p.y - arena.cy, p.x - arena.cx) || (p.idx === 0 ? Math.PI : 0);
            p.x = arena.cx + Math.cos(a) * minR;
            p.y = arena.cy + Math.sin(a) * minR;
            p.vx = Math.cos(a) * 170; p.vy = Math.sin(a) * 170;
            ctx.audio.playTone(210, 0.08, 'sine', 0.2, 340);
          }
        }

        // Banana peel slip check!
        if (p.stunT <= 0 && (state.phase === 'music' || state.phase === 'scramble')) {
          for (const b of state.bananas) {
            if (b.cd <= 0 && dist(p.x, p.y, b.x, b.y) < p.r + 14) {
              b.cd = 2.4;
              p.stunT = 0.55; p.dizzyT = 0.75; p.expr = 'dizzy';
              const a = Math.atan2(p.vy, p.vx) || p.face;
              p.vx = Math.cos(a) * 390; p.vy = Math.sin(a) * 390;
              ctx.audio.playTone(540, 0.22, 'sine', 0.3, 1180);
              addPop(p.x, p.y - 26, '🍌 滑倒啦!', PAL.gold, 19);
              addBurst(b.x, b.y, PAL.goldBright, 10, 140);
            }
          }
        }
      }

      // Player-vs-Player hilarious booty bump!
      const [p1, p2] = state.players;
      if (!p1.seated && !p2.seated) {
        const d = dist(p1.x, p1.y, p2.x, p2.y);
        const minD = p1.r + p2.r;
        if (d < minD && d > 0.01) {
          const nx = (p2.x - p1.x) / d, ny = (p2.y - p1.y) / d;
          const overlap = (minD - d) * 0.52;
          p1.x -= nx * overlap; p1.y -= ny * overlap;
          p2.x += nx * overlap; p2.y += ny * overlap;
          const p1Boost = p1.diveT > 0 ? 1.55 : 1;
          const p2Boost = p2.diveT > 0 ? 1.55 : 1;
          const impulse = 270;
          p1.vx -= nx * impulse * p2Boost; p1.vy -= ny * impulse * p2Boost;
          p2.vx += nx * impulse * p1Boost; p2.vy += ny * impulse * p1Boost;
          shake(6);
          ctx.audio.sfx('drum');
          addBurst((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5, '#fff', 10, 150);
          if (p1.diveT > 0 || p2.diveT > 0) {
            addPop((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5 - 24, '💥 屁股暴击!', PAL.goldBright, 18, 0.7);
          }
        }
      }
    }

    function updateClown(dt) {
      const cl = state.clown;
      if (!cl || cl.seated) return;
      cl.step += dt * 10;
      if (state.phase === 'music') {
        cl.ang += dt * 1.15;
        cl.x = arena.cx + Math.cos(cl.ang) * arena.rx * 0.68;
        cl.y = arena.cy + Math.sin(cl.ang) * arena.ry * 0.68;
      } else if (state.phase === 'scramble') {
        const real = state.chairs.find((ch) => !ch.trap);
        if (real) {
          const a = Math.atan2(real.y - cl.y, real.x - cl.x);
          const sp = 148;
          cl.x += Math.cos(a) * sp * dt;
          cl.y += Math.sin(a) * sp * dt;
          if (dist(cl.x, cl.y, real.x, real.y) < cl.r + 16) claimChair(real, 2);
        }
      }
    }

    function update(dt) {
      state.time += dt;
      state.spotAng += dt * (state.phase === 'music' ? 1.9 : 0.4);
      state.shake = Math.max(0, state.shake - dt * 28);
      state.gramPulse = Math.max(0, state.gramPulse - dt * 5);
      state.stopFlash = Math.max(0, state.stopFlash - dt * 3.5);

      for (const b of state.bananas) b.cd = Math.max(0, b.cd - dt);
      for (const ch of state.chairs) {
        ch.squash = Math.max(0, ch.squash - dt * 4);
        ch.wobble += dt * (ch.trap ? 9 : 3);
      }

      if (state.phase === 'intro') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) state.phase = 'music';
      } else if (state.phase === 'music') {
        updateMusic(dt);
        updatePlayers(dt);
        updateClown(dt);
      } else if (state.phase === 'scramble') {
        state.scrambleT += dt;
        // Scooting chair in Round 4!
        if (state.cfg.scoot) {
          const real = state.chairs.find((ch) => !ch.trap);
          if (real) {
            const p0 = state.players[0], p1 = state.players[1];
            const near = dist(p0.x, p0.y, real.x, real.y) < dist(p1.x, p1.y, real.x, real.y) ? p0 : p1;
            const d = dist(near.x, near.y, real.x, real.y);
            if (d < 135 && d > 1) {
              real.vx += ((real.x - near.x) / d) * 260 * dt;
              real.vy += ((real.y - near.y) / d) * 260 * dt;
            }
            real.vx *= Math.pow(0.18, dt); real.vy *= Math.pow(0.18, dt);
            real.x += real.vx * dt; real.y += real.vy * dt;
            const cr = dist(real.x, real.y, arena.cx, arena.cy);
            const maxR = arena.ropeR * 1.15;
            if (cr > maxR) {
              real.x = arena.cx + ((real.x - arena.cx) / cr) * maxR;
              real.y = arena.cy + ((real.y - arena.cy) / cr) * maxR;
              real.vx *= -0.6; real.vy *= -0.6;
            }
          }
        }
        updatePlayers(dt);
        updateClown(dt);
        // Check chair claims!
        for (const ch of state.chairs) {
          if (ch.claimedBy >= 0 || ch.sprung) continue;
          // Check both players; if tied in same frame, closer wins
          let bestIdx = -1, bestD = Infinity;
          for (const p of state.players) {
            if (p.stunT > 0) continue;
            const d = dist(p.x, p.y, ch.x, ch.y);
            const grabR = p.diveT > 0 ? 36 : 28;
            if (d < grabR && d < bestD) { bestD = d; bestIdx = p.idx; }
          }
          if (bestIdx >= 0) { claimChair(ch, bestIdx); break; }
        }
      } else if (state.phase === 'roundEnd') {
        updatePlayers(dt);
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          const next = state.roundIdx + 1;
          if (next >= ROUNDS.length && state.scores[0] !== state.scores[1]) {
            state.phase = 'matchOver';
            state.matchWinner = state.scores[0] > state.scores[1] ? 0 : 1;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.scores[0], state.scores[1]));
            ctx.audio.sfx('win');
            addBurst(arena.cx, arena.cy - 20, PAL.goldBright, 42, 320);
            addBurst(arena.cx, arena.cy - 20, state.matchWinner === 0 ? PAL.p1 : PAL.p2, 34, 290);
          } else {
            setupRound(next);
          }
        }
      }

      // Particles, pops, notes
      for (let i = state.parts.length - 1; i >= 0; i--) {
        const pt = state.parts[i];
        pt.life -= dt;
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; pt.rot += pt.vr * dt;
        if (pt.life <= 0) state.parts.splice(i, 1);
      }
      for (let i = state.pops.length - 1; i >= 0; i--) {
        const pp = state.pops[i];
        pp.t -= dt; pp.y += pp.vy * dt; pp.vy *= 0.94;
        if (pp.t <= 0) state.pops.splice(i, 1);
      }
      for (let i = state.notes.length - 1; i >= 0; i--) {
        const nt = state.notes[i];
        nt.t -= dt; nt.x += nt.vx * dt + Math.sin(state.time * 6 + nt.phase) * 18 * dt; nt.y += nt.vy * dt;
        if (nt.t <= 0) state.notes.splice(i, 1);
      }
    }

    // ==================== RENDERING ====================
    function drawCircusStage() {
      ctx.styles.drawWood(c, W, H, PAL.wood, 'rgba(139, 90, 43, 0.11)');

      // Circus awning scallops along top border
      const segW = 44;
      const count = Math.ceil(W / segW) + 1;
      for (let i = 0; i < count; i++) {
        c.fillStyle = i % 2 === 0 ? PAL.p1 : PAL.ringCream;
        c.beginPath();
        c.arc(i * segW + segW * 0.5, 0, segW * 0.55, 0, Math.PI);
        c.fill();
        c.strokeStyle = 'rgba(59, 35, 20, 0.2)';
        c.lineWidth = 1.5;
        c.stroke();
      }

      // Outer wooden circus ring
      c.save();
      c.beginPath();
      c.ellipse(arena.cx, arena.cy, arena.rx + 14, arena.ry + 14, 0, 0, Math.PI * 2);
      c.fillStyle = PAL.p1Dark;
      c.fill();
      c.beginPath();
      c.ellipse(arena.cx, arena.cy, arena.rx, arena.ry, 0, 0, Math.PI * 2);
      c.fillStyle = PAL.ringCream;
      c.fill();

      // Subtle radial circus floor sunburst
      c.save();
      c.clip();
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2 + state.time * 0.08;
        const a1 = a0 + Math.PI / 16;
        c.beginPath();
        c.moveTo(arena.cx, arena.cy);
        c.arc(arena.cx, arena.cy, Math.max(arena.rx, arena.ry) + 20, a0, a1);
        c.closePath();
        c.fillStyle = 'rgba(220, 38, 38, 0.055)';
        c.fill();
      }
      c.restore();

      // Ring brass trim
      c.strokeStyle = PAL.gold;
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(arena.cx, arena.cy, arena.rx, arena.ry, 0, 0, Math.PI * 2);
      c.stroke();

      // Center carpet & velvet rope barrier during music
      c.beginPath();
      c.arc(arena.cx, arena.cy, arena.ropeR, 0, Math.PI * 2);
      c.fillStyle = state.phase === 'scramble' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(220, 38, 38, 0.09)';
      c.fill();
      if (state.phase === 'music' || state.phase === 'intro') {
        c.setLineDash([10, 7]);
        c.strokeStyle = PAL.p1;
        c.lineWidth = 4;
        c.stroke();
        c.setLineDash([]);
        // Brass stanchion posts
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const px = arena.cx + Math.cos(a) * arena.ropeR;
          const py = arena.cy + Math.sin(a) * arena.ropeR;
          c.fillStyle = PAL.gold;
          c.beginPath(); c.arc(px, py, 5, 0, Math.PI * 2); c.fill();
          c.strokeStyle = PAL.ink; c.lineWidth = 1.5; c.stroke();
        }
      } else {
        c.strokeStyle = 'rgba(245, 158, 11, 0.45)';
        c.lineWidth = 2.5;
        c.stroke();
      }
      c.restore();
    }

    function drawChair(ch) {
      c.save();
      c.translate(ch.x, ch.y);
      const sx = 1 + ch.squash * 0.22;
      const sy = 1 - ch.squash * 0.18;
      const wob = ch.trap && !ch.sprung ? Math.sin(ch.wobble) * 0.07 : 0;
      c.rotate(wob);
      c.scale(sx, sy);

      // Spotlight glow on real chair during scramble
      if (state.phase === 'scramble' && !ch.sprung) {
        c.beginPath();
        c.arc(0, 0, 34 + Math.sin(state.time * 12) * 3, 0, Math.PI * 2);
        c.fillStyle = ch.gold ? 'rgba(253, 224, 71, 0.35)' : 'rgba(251, 191, 36, 0.24)';
        c.fill();
      }

      // Shadow
      c.fillStyle = 'rgba(59, 35, 20, 0.24)';
      c.beginPath(); c.ellipse(0, 18, 24, 9, 0, 0, Math.PI * 2); c.fill();

      // Golden legs (or caster wheels if scoot)
      c.strokeStyle = PAL.gold;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-14, 6); c.lineTo(-17, 18);
      c.moveTo(14, 6); c.lineTo(17, 18);
      c.stroke();
      if (state.cfg.scoot && !ch.trap) {
        c.fillStyle = PAL.ink;
        c.beginPath(); c.arc(-17, 20, 4, 0, Math.PI * 2); c.arc(17, 20, 4, 0, Math.PI * 2); c.fill();
      }

      // Plush backrest
      const seatCol = ch.gold ? '#eab308' : (ch.sprung ? '#65a30d' : PAL.velvet);
      c.fillStyle = seatCol;
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(-18, -26, 36, 26, [12, 12, 4, 4]);
      c.fill(); c.stroke();

      // Seat cushion
      c.fillStyle = ch.gold ? '#fde047' : (ch.sprung ? '#84cc16' : '#ef4444');
      c.beginPath();
      c.roundRect(-21, -2, 42, 14, 6);
      c.fill(); c.stroke();

      // Subtle tell for whoopee cushion trap!
      if (ch.trap && !ch.sprung) {
        c.fillStyle = PAL.fart;
        c.beginPath(); c.ellipse(15, 4, 9, 4, 0.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#3f6212'; c.lineWidth = 1.4; c.stroke();
      }
      // Crown emblem on golden throne
      if (ch.gold) {
        c.fillStyle = '#fffbeb';
        c.font = 'bold 14px sans-serif';
        c.textAlign = 'center';
        c.fillText('👑', 0, -10);
      }
      c.restore();
    }

    function drawBanana(b) {
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.rot);
      c.globalAlpha = b.cd > 0 ? 0.35 : 1;
      c.fillStyle = '#facc15';
      c.strokeStyle = '#854d0e';
      c.lineWidth = 2;
      for (const a of [-0.5, 0.5, 2.5]) {
        c.save();
        c.rotate(a);
        c.beginPath();
        c.ellipse(7, 0, 10, 4, 0.3, 0, Math.PI * 2);
        c.fill(); c.stroke();
        c.restore();
      }
      c.fillStyle = '#713f12';
      c.beginPath(); c.arc(0, 0, 3, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    function drawCharacter(p, isClown = false) {
      const keyPfx = p.idx === 0 ? 'p1' : 'p2';
      const vx = !isClown && ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.2, 185) : p.x;
      const vy = !isClown && ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.2, 185) : p.y;
      c.save();
      c.translate(vx, vy - (p.bounceY || 0));

      // Ground shadow
      c.fillStyle = 'rgba(59, 35, 20, 0.25)';
      c.beginPath(); c.ellipse(0, 18, p.r * 0.9, 8, 0, 0, Math.PI * 2); c.fill();

      // Dive stretch
      if (!isClown && p.diveT > 0) {
        c.rotate(p.face);
        c.scale(1.24, 0.82);
        c.rotate(-p.face);
      }

      // Waddling feet
      const step = Math.sin(isClown ? p.step : p.stepPhase) * 5;
      c.fillStyle = PAL.ink;
      c.beginPath(); c.ellipse(-8, 15 + step * 0.4, 6, 4, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(8, 15 - step * 0.4, 6, 4, 0, 0, Math.PI * 2); c.fill();

      // Body
      const bodyCol = isClown ? PAL.clown : p.color;
      c.fillStyle = bodyCol;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.beginPath(); c.arc(0, 2, p.r, 0, Math.PI * 2); c.fill(); c.stroke();

      // Face circle
      c.fillStyle = '#fff5eb';
      c.beginPath(); c.arc(0, -1, p.r * 0.68, 0, Math.PI * 2); c.fill();

      // Eyes & expression
      const expr = isClown ? 'happy' : p.expr;
      c.strokeStyle = PAL.ink; c.fillStyle = PAL.ink; c.lineWidth = 2;
      if (expr === 'dizzy' || (p.dizzyT && p.dizzyT > 0)) {
        for (const ex of [-5, 5]) {
          c.beginPath(); c.moveTo(ex - 3, -5); c.lineTo(ex + 3, 1); c.moveTo(ex + 3, -5); c.lineTo(ex - 3, 1); c.stroke();
        }
        c.beginPath(); c.arc(0, 6, 4, 0, Math.PI * 2); c.stroke();
      } else if (expr === 'shock' || expr === 'dive') {
        c.beginPath(); c.arc(-5, -3, 3.2, 0, Math.PI * 2); c.arc(5, -3, 3.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#dc2626';
        c.beginPath(); c.ellipse(0, 6, 4, 5.5, 0, 0, Math.PI * 2); c.fill();
      } else {
        c.beginPath(); c.arc(-5, -3, 2.3, 0, Math.PI * 2); c.arc(5, -3, 2.3, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(0, 3, 5, 0.15, Math.PI - 0.15); c.stroke();
      }

      // Hat / Clown nose
      if (isClown) {
        c.fillStyle = '#ef4444';
        c.beginPath(); c.arc(0, 1, 4, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#facc15';
        c.beginPath(); c.moveTo(-12, -16); c.lineTo(0, -32); c.lineTo(12, -16); c.closePath(); c.fill(); c.stroke();
      } else if (p.idx === 0) {
        // P1 Red Circus Top Hat
        c.fillStyle = PAL.p1Dark;
        c.fillRect(-16, -20, 32, 5);
        c.fillStyle = PAL.p1;
        c.fillRect(-11, -33, 22, 14);
        c.fillStyle = PAL.gold;
        c.fillRect(-11, -23, 22, 3);
      } else {
        // P2 Blue Bowler Hat with gold feather
        c.fillStyle = PAL.p2Dark;
        c.beginPath(); c.ellipse(0, -18, 17, 4, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = PAL.p2;
        c.beginPath(); c.arc(0, -19, 12, Math.PI, 0); c.fill();
        c.strokeStyle = PAL.goldBright; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(8, -23); c.quadraticCurveTo(16, -34, 21, -28); c.stroke();
      }

      // Dizzy orbiting stars
      if (p.dizzyT > 0) {
        for (let i = 0; i < 3; i++) {
          const a = state.time * 7 + (i * Math.PI * 2) / 3;
          c.fillStyle = PAL.goldBright;
          c.font = 'bold 13px sans-serif';
          c.textAlign = 'center';
          c.fillText('★', Math.cos(a) * 20, -30 + Math.sin(a) * 6);
        }
      }

      // Player tag
      if (!isClown) {
        c.fillStyle = p.color;
        c.font = 'bold 12px sans-serif';
        c.textAlign = 'center';
        c.fillText(p.idx === 0 ? 'P1' : 'P2', 0, 32);
      }
      c.restore();
    }

    function drawGramophoneAndHUD() {
      // Gramophone at top center
      const gx = arena.cx, gy = 48;
      const sc = 1 + state.gramPulse * 0.14;
      c.save();
      c.translate(gx, gy);
      c.scale(sc, sc);
      c.fillStyle = '#78350f';
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.5;
      c.beginPath(); c.roundRect(-24, -4, 48, 22, 5); c.fill(); c.stroke();
      // Brass horn
      c.fillStyle = state.phase === 'scramble' ? '#ef4444' : PAL.gold;
      c.beginPath(); c.moveTo(-4, -4); c.lineTo(18, -24); c.lineTo(24, -8); c.lineTo(4, -2); c.closePath(); c.fill(); c.stroke();
      c.font = 'bold 13px sans-serif';
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.fillText(state.phase === 'scramble' ? '停!' : (state.phase === 'music' ? '♪奏乐' : '准备'), 0, 11);
      c.restore();

      // Floating musical notes
      for (const nt of state.notes) {
        c.save();
        c.globalAlpha = clamp(nt.t, 0, 1);
        c.fillStyle = nt.color;
        c.font = 'bold 22px sans-serif';
        c.textAlign = 'center';
        c.fillText(nt.sym, nt.x, nt.y);
        c.restore();
      }

      // P1 & P2 Scoreboards
      const drawBadge = (x, label, score, col, ctrl) => {
        c.save();
        c.fillStyle = 'rgba(255, 250, 240, 0.92)';
        c.strokeStyle = col;
        c.lineWidth = 3;
        c.beginPath(); c.roundRect(x, 14, 152, 54, 12); c.fill(); c.stroke();
        c.fillStyle = col;
        c.font = 'bold 14px sans-serif';
        c.textAlign = 'left';
        c.fillText(label, x + 12, 34);
        c.font = 'bold 26px sans-serif';
        c.textAlign = 'right';
        c.fillText(`${score}`, x + 140, 42);
        c.fillStyle = PAL.ink;
        c.font = '11px sans-serif';
        c.textAlign = 'left';
        c.fillText(ctrl, x + 12, 57);
        c.restore();
      };
      drawBadge(16, '🎩 P1 红帽', state.scores[0], PAL.p1, 'WASD 移动 + F 抢座');
      drawBadge(W - 168, '🎩 P2 蓝帽', state.scores[1], PAL.p2, 'IJKL 移动 + O/回车 抢座');

      // Round label
      c.fillStyle = PAL.ink;
      c.font = 'bold 14px sans-serif';
      c.textAlign = 'center';
      c.fillText(`${state.cfg.name}（第 ${Math.min(state.roundIdx + 1, 5)}/5 轮${state.roundIdx >= 5 ? ' 加时' : ''}）`, W * 0.5, H - 16);
    }

    function render() {
      c.save();
      if (state.shake > 0) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawCircusStage();

      // Rotating warm spotlights during music, dramatic dark focus during scramble!
      if (state.phase === 'music') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 2; i++) {
          const a = state.spotAng * (i === 0 ? 1 : -0.8) + i * Math.PI;
          const sx = arena.cx + Math.cos(a) * arena.rx * 0.55;
          const sy = arena.cy + Math.sin(a) * arena.ry * 0.55;
          const g = c.createRadialGradient(sx, sy, 6, sx, sy, 90);
          g.addColorStop(0, i === 0 ? 'rgba(253, 224, 71, 0.25)' : 'rgba(252, 165, 165, 0.2)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g;
          c.beginPath(); c.arc(sx, sy, 90, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      } else if (state.phase === 'scramble') {
        c.fillStyle = 'rgba(28, 16, 10, 0.24)';
        c.fillRect(0, 0, W, H);
      }

      for (const b of state.bananas) drawBanana(b);
      for (const ch of state.chairs) drawChair(ch);
      if (state.clown) drawCharacter(state.clown, true);

      // Sort players by y for clean depth overlap
      const sorted = [...state.players].sort((a, b) => a.y - b.y);
      for (const p of sorted) drawCharacter(p, false);

      // Particles
      for (const pt of state.parts) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.translate(pt.x, pt.y);
        c.rotate(pt.rot);
        c.fillStyle = pt.color;
        if (pt.shape === 'star') {
          c.font = `bold ${Math.round(pt.r * 3)}px sans-serif`;
          c.textAlign = 'center';
          c.fillText('★', 0, 4);
        } else {
          c.fillRect(-pt.r, -pt.r * 0.6, pt.r * 2, pt.r * 1.2);
        }
        c.restore();
      }

      // Floating text popups
      for (const pp of state.pops) {
        c.save();
        c.globalAlpha = clamp(pp.t / (pp.maxT * 0.4), 0, 1);
        c.font = `bold ${pp.size}px sans-serif`;
        c.textAlign = 'center';
        c.lineWidth = 4;
        c.strokeStyle = '#fff';
        c.strokeText(pp.text, pp.x, pp.y);
        c.fillStyle = pp.color;
        c.fillText(pp.text, pp.x, pp.y);
        c.restore();
      }

      // Record-scratch flash
      if (state.stopFlash > 0) {
        c.fillStyle = `rgba(255, 255, 255, ${state.stopFlash * 0.45})`;
        c.fillRect(0, 0, W, H);
      }

      drawGramophoneAndHUD();

      // Phase banners
      if (state.phase === 'intro') {
        c.save();
        c.fillStyle = 'rgba(59, 35, 20, 0.82)';
        c.beginPath(); c.roundRect(W * 0.5 - 190, H * 0.5 - 48, 380, 96, 16); c.fill();
        c.strokeStyle = PAL.gold; c.lineWidth = 3; c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = 'bold 26px sans-serif'; c.textAlign = 'center';
        c.fillText(state.cfg.name, W * 0.5, H * 0.5 - 8);
        c.fillStyle = '#fff';
        c.font = '15px sans-serif';
        c.fillText(state.cfg.trap ? '⚠️ 小心放屁陷阱椅！音乐停立刻飞扑抢座！' : '音乐停下瞬间冲进圈内按 F / O 飞扑抢座！', W * 0.5, H * 0.5 + 26);
        c.restore();
      } else if (state.phase === 'roundEnd') {
        c.save();
        c.fillStyle = 'rgba(255, 250, 240, 0.94)';
        c.strokeStyle = PAL.gold; c.lineWidth = 3.5;
        c.beginPath(); c.roundRect(W * 0.5 - 205, H - 118, 410, 74, 14); c.fill(); c.stroke();
        c.fillStyle = state.roundWinner === 0 ? PAL.p1 : (state.roundWinner === 1 ? PAL.p2 : PAL.ink);
        c.font = 'bold 22px sans-serif'; c.textAlign = 'center';
        c.fillText(state.winnerBanner, W * 0.5, H - 84);
        c.fillStyle = PAL.ink;
        c.font = '14px sans-serif';
        c.fillText(state.winnerSub, W * 0.5, H - 58);
        c.restore();
      } else if (state.phase === 'matchOver') {
        c.fillStyle = 'rgba(30, 15, 8, 0.62)';
        c.fillRect(0, 0, W, H);
        const bw = 380, bh = 230, bx = W * 0.5 - bw * 0.5, by = H * 0.5 - bh * 0.5;
        c.fillStyle = '#fffbeb';
        c.strokeStyle = PAL.gold; c.lineWidth = 5;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 20); c.fill(); c.stroke();
        const winCol = state.matchWinner === 0 ? PAL.p1 : PAL.p2;
        const winName = state.matchWinner === 0 ? '🎩 P1 红帽夺冠！' : '🎩 P2 蓝帽夺冠！';
        c.fillStyle = winCol;
        c.font = 'bold 32px sans-serif'; c.textAlign = 'center';
        c.fillText(`👑 ${winName}`, W * 0.5, by + 62);
        c.fillStyle = PAL.ink;
        c.font = 'bold 22px sans-serif';
        c.fillText(`最终比分  P1 ${state.scores[0]} : ${state.scores[1]} P2`, W * 0.5, by + 108);
        c.font = '14px sans-serif';
        c.fillText('丝绒座椅之王诞生！按 F / O / 回车 或点击再来一局', W * 0.5, by + 138);

        rematchBtn = { x: W * 0.5 - 95, y: by + 158, w: 190, h: 46 };
        c.fillStyle = hoverRematch ? '#b91c1c' : PAL.p1;
        c.beginPath(); c.roundRect(rematchBtn.x, rematchBtn.y, rematchBtn.w, rematchBtn.h, 12); c.fill();
        c.fillStyle = '#fff';
        c.font = 'bold 18px sans-serif';
        c.fillText('🎪 再来一局', W * 0.5, rematchBtn.y + 29);
      }

      c.restore();
    }

    // ==================== INPUT & LIFECYCLE ====================
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      held.add(e.code);
      if (e.code === 'KeyF' || e.code === 'Space') triggerAction(0);
      if (e.code === 'Enter') triggerAction(1);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const getCanvasPos = (ev) => {
      const r = view.canvas.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    };
    const onMove = (ev) => {
      const p = getCanvasPos(ev);
      hoverRematch = state.phase === 'matchOver'
        && p.x >= rematchBtn.x && p.x <= rematchBtn.x + rematchBtn.w
        && p.y >= rematchBtn.y && p.y <= rematchBtn.y + rematchBtn.h;
    };
    const onDown = (ev) => {
      const p = getCanvasPos(ev);
      if (state.phase === 'matchOver'
        && p.x >= rematchBtn.x && p.x <= rematchBtn.x + rematchBtn.w
        && p.y >= rematchBtn.y && p.y <= rematchBtn.y + rematchBtn.h) {
        initGame();
      }
    };
    view.canvas.addEventListener('pointermove', onMove);
    view.canvas.addEventListener('pointerdown', onDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointermove', onMove);
      view.canvas.removeEventListener('pointerdown', onDown);
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w; H = s.h;
      computeArena();
    });

    initGame();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() { held.clear(); },
      restart() { held.clear(); initGame(); },
    };
  },
};
