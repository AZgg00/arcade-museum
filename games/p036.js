// p036 - 双人冰湖抢鱼王 (2P Ice Fishing Tug)
// Visual Style: 极地冰湖水粉插画 (自然与水彩) | Palette: ['#dbeafe', '#0284c7', '#f59e0b']

export default {
  id: 'p036',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      skyTop: '#eff6ff', skyBot: '#dbeafe', iceTop: '#f8fafc', iceEdge: '#bfdbfe',
      waterTop: '#bae6fd', waterMid: '#0284c7', waterDeep: '#0c4a6e',
      p1: '#f59e0b', p1Dark: '#b45309', p1Light: '#fef3c7',
      p2: '#0284c7', p2Dark: '#0369a1', p2Light: '#e0f2fe',
      gold: '#f59e0b', goldBright: '#fde047', coral: '#fb7185', ink: '#1e293b',
    };

    const MATCH_DUR = 60;
    const held = new Set();
    let rematchBtn = { x: 0, y: 0, w: 196, h: 46 };
    let hoverRematch = false;
    let state = {};

    function layout() {
      const iceY = Math.max(122, H * 0.25);
      const holeW = clamp(W * 0.52, 220, 440);
      return {
        iceY,
        holeL: W * 0.5 - holeW * 0.5,
        holeR: W * 0.5 + holeW * 0.5,
        holeW,
        p1X: W * 0.5 - holeW * 0.5 - 52,
        p2X: W * 0.5 + holeW * 0.5 + 52,
      };
    }

    function addPop(x, y, text, color = '#fff', size = 20, dur = 1.2) {
      state.pops.push({ x, y, vy: -46, text, color, size, t: dur, maxT: dur });
    }

    function addSplash(x, y, color, count = 14, speed = 180) {
      for (let i = 0; i < count; i++) {
        const a = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
        const sp = speed * (0.4 + Math.random() * 0.8);
        state.parts.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 2.5 + Math.random() * 4.5, color, life: 0.45 + Math.random() * 0.45, maxLife: 0.9, grav: 340,
        });
      }
    }

    function addBubbles(x, y, count = 5) {
      for (let i = 0; i < count; i++) {
        state.bubbles.push({
          x: x + (Math.random() - 0.5) * 24, y: y + (Math.random() - 0.5) * 14,
          r: 2 + Math.random() * 4.5, vy: -35 - Math.random() * 45, phase: Math.random() * 6,
        });
      }
    }

    function spawnFish(kind) {
      const L = layout();
      const fromLeft = Math.random() < 0.5;
      const depthMin = L.iceY + 64, depthMax = H - 46;
      const specs = {
        minnow: { r: 16, pts: 10, sp: 118, pull: 34, col: '#e0f2fe', fin: '#38bdf8', name: '银雪小鱼' },
        salmon: { r: 23, pts: 25, sp: 88, pull: 68, col: '#38bdf8', fin: '#fb7185', name: '极地鲑鱼' },
        goldkoi: { r: 27, pts: 50, sp: 108, pull: 96, col: '#f59e0b', fin: '#fde047', name: '黄金锦鲤' },
        boot: { r: 20, pts: 0, sp: 38, pull: 55, col: '#78716c', fin: '#57534e', name: '臭靴子' },
        king: { r: 44, pts: 100, sp: 78, pull: 155, col: '#f59e0b', fin: '#fef08a', name: '冰湖鱼王' },
      };
      const sp = specs[kind];
      const yFrac = kind === 'boot' ? (0.78 + Math.random() * 0.18)
        : kind === 'king' ? (0.45 + Math.random() * 0.32)
        : (0.12 + Math.random() * 0.78);
      const y = lerp(depthMin, depthMax, yFrac);
      const f = {
        id: state.nextId++,
        kind, ...sp,
        x: fromLeft ? -sp.r - 18 : W + sp.r + 18,
        y,
        dir: fromLeft ? 1 : -1,
        baseY: y,
        wave: Math.random() * 6,
        hookedBy: [], // array of angler indices (0, 1)
        shakeHits: 0,
        fleeT: 0,
      };
      state.fishes.push(f);
      if (kind === 'king') {
        state.kingBannerT = 2.6;
        addBubbles(W * 0.5, y, 18);
        ctx.audio.sfx('bell');
        ctx.audio.playTone(523.25, 0.25, 'triangle', 0.3, 783.99);
      }
      return f;
    }

    function initGame() {
      const L = layout();
      state = {
        time: 0,
        timeLeft: MATCH_DUR,
        suddenDeath: false,
        phase: 'playing', // playing | tug | over
        scores: [0, 0],
        tugWins: [0, 0],
        nextId: 1,
        fishes: [],
        parts: [],
        pops: [],
        bubbles: [],
        snow: Array.from({ length: 42 }, () => ({
          x: Math.random() * W, y: Math.random() * L.iceY,
          r: 1.4 + Math.random() * 2.4, sp: 16 + Math.random() * 22, drift: Math.random() * 6,
        })),
        kelp: Array.from({ length: 11 }, (_, i) => ({
          x: (i + 0.5) * (W / 11) + (Math.random() - 0.5) * 24,
          h: 44 + Math.random() * 58, phase: Math.random() * 6,
        })),
        anglers: [
          { idx: 0, hx: W * 0.4, hy: L.iceY + 130, hvx: 0, hvy: 0, fish: null, yankT: 0, slipT: 0, rodBend: 0, label: 'P1 暖橙渔夫' },
          { idx: 1, hx: W * 0.6, hy: L.iceY + 130, hvx: 0, hvy: 0, fish: null, yankT: 0, slipT: 0, rodBend: 0, label: 'P2 冰蓝渔夫' },
        ],
        tug: null, // { fish, pos (-1..1), timer, maxTimer, p1Taps, p2Taps }
        flyingCatch: [],
        spawnAcc: 0,
        kingMarks: [48, 28, 12], // remaining time triggers for Giant Fish King!
        kingBannerT: 0,
        shake: 0,
        winner: -1,
      };
      for (let i = 0; i < 6; i++) {
        const f = spawnFish(i === 0 ? 'goldkoi' : (i < 3 ? 'salmon' : 'minnow'));
        f.x = lerp(80, W - 80, Math.random());
      }
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.setHudInfo('60秒冰湖抢鱼王 ｜ P1 0 : 0 P2');
    }

    function releaseHook(a) {
      if (!a.fish) return;
      a.fish.hookedBy = a.fish.hookedBy.filter((id) => id !== a.idx);
      a.fish = null;
    }

    function startTug(fish) {
      state.phase = 'tug';
      state.tug = { fish, pos: 0, timer: 5.4, maxTimer: 5.4, p1Taps: 0, p2Taps: 0 };
      state.shake = 10;
      addBubbles(fish.x, fish.y, 20);
      addPop(fish.x, fish.y - 46, '⚡ 双钩拔河拉锯战！狂按 F vs O！', PAL.goldBright, 22, 1.4);
      ctx.audio.playTone(330, 0.14, 'sawtooth', 0.3, 660);
      ctx.audio.sfx('drum');
    }

    function landFish(winnerIdx, fish, wasTug = false) {
      const L = layout();
      const angler = state.anglers[winnerIdx];
      const loser = state.anglers[1 - winnerIdx];
      // Clear hooks
      for (const a of state.anglers) {
        if (a.fish === fish) a.fish = null;
      }
      state.fishes = state.fishes.filter((f) => f !== fish);

      state.scores[winnerIdx] += fish.pts;
      if (wasTug) state.tugWins[winnerIdx]++;
      ctx.reportScore(Math.max(state.scores[0], state.scores[1]));

      const splashX = clamp(fish.x, L.holeL + 24, L.holeR - 24);
      addSplash(splashX, L.iceY, PAL.waterTop, wasTug ? 28 : 16, wasTug ? 260 : 180);
      addSplash(splashX, L.iceY, PAL.goldBright, fish.pts >= 50 ? 18 : 6, 220);

      // Launch flying fish arc into winner's bucket!
      const destX = winnerIdx === 0 ? L.p1X - 24 : L.p2X + 24;
      state.flyingCatch.push({
        fish, x: splashX, y: L.iceY, sx: splashX, sy: L.iceY,
        tx: destX, ty: L.iceY - 12, t: 0, dur: 0.72,
      });

      const col = winnerIdx === 0 ? PAL.p1 : PAL.p2;
      addPop(splashX, L.iceY - 26, `${winnerIdx === 0 ? 'P1' : 'P2'} 钓起${fish.name} +${fish.pts}!`, fish.pts >= 50 ? PAL.goldBright : col, fish.pts >= 50 ? 24 : 19, 1.35);

      if (wasTug) {
        state.phase = 'playing';
        state.tug = null;
        state.shake = 14;
        loser.slipT = 1.45;
        loser.hy = L.iceY + 95;
        angler.hy = L.iceY + 70;
        addSplash(winnerIdx === 0 ? L.p2X : L.p1X, L.iceY - 10, '#fff', 16, 150);
        addPop(winnerIdx === 0 ? L.p2X : L.p1X, L.iceY - 56, '滑倒啦！鱼王被抢走！', '#ef4444', 18, 1.4);
        ctx.audio.sfx('win');
      } else {
        ctx.audio.sfx(fish.pts >= 50 ? 'win' : 'coin');
      }

      if (state.suddenDeath && fish.kind === 'king') {
        finishMatch();
      }
    }

    function finishMatch() {
      state.phase = 'over';
      state.winner = state.scores[0] >= state.scores[1] ? 0 : 1;
      ctx.reportState('won');
      ctx.reportScore(Math.max(state.scores[0], state.scores[1]));
      ctx.audio.sfx('win');
    }

    function triggerYank(pIdx) {
      if (state.phase === 'over') { initGame(); return; }
      const a = state.anglers[pIdx];
      if (!a || a.slipT > 0) return;

      // Tug-of-war mashing!
      if (state.phase === 'tug' && state.tug) {
        const dir = pIdx === 0 ? -1 : 1;
        state.tug.pos = clamp(state.tug.pos + dir * 0.115, -1.05, 1.05);
        if (pIdx === 0) state.tug.p1Taps++; else state.tug.p2Taps++;
        a.yankT = 0.16;
        a.rodBend = 1;
        state.shake = Math.max(state.shake, 5);
        addBubbles(state.tug.fish.x, state.tug.fish.y, 4);
        ctx.audio.playTone(pIdx === 0 ? 460 : 540, 0.06, 'triangle', 0.25, pIdx === 0 ? 640 : 720);

        if (state.tug.pos <= -1) landFish(0, state.tug.fish, true);
        else if (state.tug.pos >= 1) landFish(1, state.tug.fish, true);
        return;
      }

      a.yankT = 0.22;
      a.rodBend = 0.9;
      if (a.fish) {
        if (a.fish.kind === 'boot') {
          a.fish.shakeHits++;
          a.hvy = -120;
          addBubbles(a.hx, a.hy, 5);
          ctx.audio.playTone(190, 0.09, 'sawtooth', 0.2, 120);
          if (a.fish.shakeHits >= 2) {
            const boot = a.fish;
            releaseHook(a);
            boot.fleeT = 1.6;
            addPop(a.hx, a.hy - 22, '🥾 甩掉臭靴子！', '#64748b', 16, 0.9);
          }
          return;
        }
        // Yank hooked fish strongly upward!
        const lift = a.fish.kind === 'king' ? 36 : (a.fish.kind === 'goldkoi' ? 62 : 84);
        a.hy -= lift;
        a.hvy = -140;
        addBubbles(a.hx, a.hy, 4);
        ctx.audio.playTone(340 + pIdx * 70, 0.09, 'sine', 0.24, 580 + pIdx * 70);
      } else {
        // Quick upward snap-hook attempt!
        a.hvy = -210;
        ctx.audio.playTone(280 + pIdx * 60, 0.07, 'triangle', 0.16, 420);
        // Check generous bite snap radius
        for (const f of state.fishes) {
          if (f.fleeT > 0) continue;
          if (dist(a.hx, a.hy, f.x, f.y) < f.r + 24) {
            tryHookFish(a, f);
            break;
          }
        }
      }
    }

    function tryHookFish(a, f) {
      if (a.fish || f.fleeT > 0) return;
      const canDoubleHook = f.kind === 'king' || f.kind === 'goldkoi';
      if (f.hookedBy.length > 0 && !canDoubleHook) return;
      if (f.hookedBy.includes(a.idx)) return;

      a.fish = f;
      f.hookedBy.push(a.idx);
      addBubbles(f.x, f.y, 8);
      ctx.audio.playTone(580, 0.11, 'triangle', 0.28, 860);

      if (f.kind === 'boot') {
        addPop(f.x, f.y - 24, '🥾 钩到臭靴子! 连按甩掉!', '#475569', 16, 1.0);
      } else if (f.hookedBy.length === 2) {
        startTug(f);
      } else if (f.kind === 'king') {
        addPop(f.x, f.y - 44, '👑 钩中鱼王! 对手快去抢钩!', PAL.goldBright, 19, 1.25);
      }
    }

    function update(dt) {
      const L = layout();
      state.time += dt;
      state.shake = Math.max(0, state.shake - dt * 26);
      state.kingBannerT = Math.max(0, state.kingBannerT - dt);

      // Snow & bubbles
      for (const s of state.snow) {
        s.y += s.sp * dt;
        s.x += Math.sin(state.time * 1.4 + s.drift) * 14 * dt;
        if (s.y > L.iceY) { s.y = -4; s.x = Math.random() * W; }
      }
      for (let i = state.bubbles.length - 1; i >= 0; i--) {
        const b = state.bubbles[i];
        b.y += b.vy * dt;
        b.x += Math.sin(state.time * 5 + b.phase) * 12 * dt;
        if (b.y < L.iceY + 4) state.bubbles.splice(i, 1);
      }
      for (let i = state.parts.length - 1; i >= 0; i--) {
        const pt = state.parts[i];
        pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pt.grav * dt;
        if (pt.life <= 0) state.parts.splice(i, 1);
      }
      for (let i = state.pops.length - 1; i >= 0; i--) {
        const pp = state.pops[i];
        pp.t -= dt; pp.y += pp.vy * dt; pp.vy *= 0.94;
        if (pp.t <= 0) state.pops.splice(i, 1);
      }
      for (let i = state.flyingCatch.length - 1; i >= 0; i--) {
        const fc = state.flyingCatch[i];
        fc.t += dt;
        const u = clamp(fc.t / fc.dur, 0, 1);
        fc.x = lerp(fc.sx, fc.tx, u);
        fc.y = lerp(fc.sy, fc.ty, u) - Math.sin(u * Math.PI) * 115;
        if (u >= 1) state.flyingCatch.splice(i, 1);
      }

      if (state.phase === 'over') return;

      // Match timer (paused during active Tug-of-War climax so tug always finishes!)
      if (state.phase === 'playing' && !state.suddenDeath) {
        state.timeLeft = Math.max(0, state.timeLeft - dt);
        if (state.kingMarks.length > 0 && state.timeLeft <= state.kingMarks[0]) {
          state.kingMarks.shift();
          if (!state.fishes.some((f) => f.kind === 'king')) spawnFish('king');
        }
        if (state.timeLeft <= 0) {
          if (state.scores[0] === state.scores[1]) {
            state.suddenDeath = true;
            for (const a of state.anglers) releaseHook(a);
            state.fishes = state.fishes.filter((f) => f.kind === 'king');
            addPop(W * 0.5, L.iceY + 56, '👑 平局加时！决胜鱼王现身！', PAL.goldBright, 26, 1.8);
            if (!state.fishes.some((f) => f.kind === 'king')) {
              const k = spawnFish('king');
              k.x = W * 0.5;
            }
          } else {
            finishMatch();
            return;
          }
        }
      }

      // Tug-of-War update!
      if (state.phase === 'tug' && state.tug) {
        const tg = state.tug;
        tg.timer -= dt;
        // Directional pulling gives a small steady assist
        if (held.has('KeyA') || held.has('KeyW')) tg.pos -= 0.14 * dt;
        if (held.has('ArrowRight') || held.has('ArrowUp')) tg.pos += 0.14 * dt;
        tg.pos = clamp(tg.pos, -1, 1);

        // Move Fish King dynamically between the two sides
        const targetX = W * 0.5 + tg.pos * (L.holeW * 0.36);
        const targetY = L.iceY + 115 - Math.abs(tg.pos) * 42 + Math.sin(state.time * 18) * 7;
        tg.fish.x = lerp(tg.fish.x, targetX, clamp(dt * 12, 0, 1));
        tg.fish.y = lerp(tg.fish.y, targetY, clamp(dt * 12, 0, 1));
        for (const a of state.anglers) {
          a.hx = tg.fish.x + (a.idx === 0 ? -tg.fish.r * 0.55 : tg.fish.r * 0.55);
          a.hy = tg.fish.y;
          a.yankT = Math.max(0, a.yankT - dt);
          a.rodBend = lerp(a.rodBend, 1, dt * 8);
        }
        if (Math.random() < dt * 14) addBubbles(tg.fish.x, tg.fish.y, 1);

        if (tg.timer <= 0) {
          const winner = tg.pos <= 0 ? 0 : 1;
          landFish(winner, tg.fish, true);
        }
        ctx.setHudInfo(`⚡ 鱼王拔河中！狂按 F vs O ｜ P1 ${state.scores[0]} : ${state.scores[1]} P2`);
        return;
      }

      // Spawn ambient arctic fish (disabled during sudden death so only the King Fish decides!)
      if (!state.suddenDeath) {
        state.spawnAcc += dt;
        const frenzied = state.timeLeft <= 15;
        if (state.spawnAcc >= (frenzied ? 1.15 : 1.55) && state.fishes.length < 10) {
          state.spawnAcc = 0;
          const r = Math.random();
          const kind = r < (frenzied ? 0.34 : 0.18) ? 'goldkoi'
            : r < 0.55 ? 'salmon'
            : r < 0.86 ? 'minnow' : 'boot';
          spawnFish(kind);
        }
      }

      // Update anglers & hooks
      for (const a of state.anglers) {
        a.yankT = Math.max(0, a.yankT - dt);
        a.slipT = Math.max(0, a.slipT - dt);
        a.rodBend = lerp(a.rodBend, a.fish ? 0.72 : 0.08, clamp(dt * 8, 0, 1));

        let ix = 0, iy = 0;
        if (a.slipT <= 0) {
          if (a.idx === 0) {
            if (held.has('KeyA')) ix -= 1; if (held.has('KeyD')) ix += 1;
            if (held.has('KeyW')) iy -= 1; if (held.has('KeyS')) iy += 1;
          } else {
            if (held.has('ArrowLeft')) ix -= 1; if (held.has('ArrowRight')) ix += 1;
            if (held.has('ArrowUp')) iy -= 1; if (held.has('ArrowDown')) iy += 1;
          }
        }
        const sp = a.fish ? (a.fish.kind === 'king' ? 110 : 160) : 255;
        a.hvx = lerp(a.hvx, ix * sp, clamp(dt * 9, 0, 1));
        a.hvy = lerp(a.hvy, iy * sp + (a.fish ? a.fish.pull : 0), clamp(dt * 9, 0, 1));
        a.hx += a.hvx * dt;
        a.hy += a.hvy * dt;

        // Keep hook inside underwater lake bounds
        a.hx = clamp(a.hx, 34, W - 34);
        a.hy = clamp(a.hy, L.iceY + 8, H - 24);

        if (a.fish) {
          // Fish struggles slightly left-right while hooked solo
          const f = a.fish;
          f.x = lerp(f.x, a.hx, clamp(dt * 14, 0, 1));
          f.y = lerp(f.y, a.hy, clamp(dt * 14, 0, 1));
          a.hx += Math.sin(state.time * 9 + f.id) * (f.kind === 'king' ? 38 : 16) * dt;
          if (a.hy <= L.iceY + 18 && f.kind !== 'boot') {
            landFish(a.idx, f, false);
          }
        }
      }

      // Update free-swimming fishes & bite detection
      for (let i = state.fishes.length - 1; i >= 0; i--) {
        const f = state.fishes[i];
        f.fleeT = Math.max(0, f.fleeT - dt);
        if (f.hookedBy.length === 0) {
          f.x += f.dir * f.sp * dt;
          f.y = clamp(f.baseY + Math.sin(state.time * 2.6 + f.wave) * 16, L.iceY + 56, H - 36);
          // King fish loops around inside the lake so players get plenty of chance!
          if (f.kind === 'king') {
            if (f.x < 56 && f.dir < 0) f.dir = 1;
            if (f.x > W - 56 && f.dir > 0) f.dir = -1;
          } else if (f.x < -90 || f.x > W + 90) {
            state.fishes.splice(i, 1);
            continue;
          }
        }
        // Check hook contact!
        if (f.fleeT <= 0) {
          for (const a of state.anglers) {
            if (a.fish || a.slipT > 0) continue;
            if (dist(a.hx, a.hy, f.x, f.y) < f.r + 14) {
              tryHookFish(a, f);
            }
          }
        }
      }

      const sec = Math.ceil(state.timeLeft);
      ctx.setHudInfo(`${state.suddenDeath ? '👑 加时赛' : `剩余 ${sec}秒`} ｜ P1 ${state.scores[0]} : ${state.scores[1]} P2`);
    }

    // ==================== WATERCOLOR RENDERING ====================
    function drawLakeBackdrop(L) {
      // Polar gouache sky
      const skyG = c.createLinearGradient(0, 0, 0, L.iceY);
      skyG.addColorStop(0, PAL.skyTop);
      skyG.addColorStop(1, PAL.skyBot);
      c.fillStyle = skyG;
      c.fillRect(0, 0, W, L.iceY);

      // Soft watercolor aurora wave
      c.save();
      c.fillStyle = 'rgba(56, 189, 248, 0.14)';
      c.beginPath();
      c.moveTo(0, L.iceY * 0.48);
      for (let x = 0; x <= W; x += 36) {
        c.lineTo(x, L.iceY * 0.34 + Math.sin(x * 0.012 + state.time * 0.7) * 14);
      }
      c.lineTo(W, L.iceY); c.lineTo(0, L.iceY); c.closePath(); c.fill();

      // Distant snowy peaks
      c.fillStyle = '#cbd5e1';
      c.beginPath();
      c.moveTo(0, L.iceY);
      c.lineTo(W * 0.14, L.iceY - 46); c.lineTo(W * 0.28, L.iceY - 12);
      c.lineTo(W * 0.48, L.iceY - 56); c.lineTo(W * 0.68, L.iceY - 18);
      c.lineTo(W * 0.85, L.iceY - 48); c.lineTo(W, L.iceY);
      c.closePath(); c.fill();
      c.restore();

      // Underwater watercolor depth gradient
      const watG = c.createLinearGradient(0, L.iceY, 0, H);
      watG.addColorStop(0, '#7dd3fc');
      watG.addColorStop(0.28, '#0284c7');
      watG.addColorStop(1, '#0c4a6e');
      c.fillStyle = watG;
      c.fillRect(0, L.iceY, W, H - L.iceY);

      // Soft sunbeams pouring through the ice hole!
      c.save();
      const beamG = c.createLinearGradient(0, L.iceY, 0, H * 0.92);
      beamG.addColorStop(0, 'rgba(224, 242, 254, 0.34)');
      beamG.addColorStop(1, 'rgba(224, 242, 254, 0)');
      c.fillStyle = beamG;
      c.beginPath();
      c.moveTo(L.holeL + 10, L.iceY);
      c.lineTo(L.holeR - 10, L.iceY);
      c.lineTo(L.holeR + 75, H);
      c.lineTo(L.holeL - 75, H);
      c.closePath();
      c.fill();
      c.restore();

      // Swaying watercolor kelp on lakebed
      for (const k of state.kelp) {
        c.save();
        c.strokeStyle = 'rgba(16, 185, 129, 0.32)';
        c.lineWidth = 7;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(k.x, H);
        const sway = Math.sin(state.time * 1.8 + k.phase) * 14;
        c.quadraticCurveTo(k.x + sway, H - k.h * 0.55, k.x + sway * 1.4, H - k.h);
        c.stroke();
        c.restore();
      }

      // Left & Right Thick Ice Shelves leaving a shared wide Ice Hole!
      const drawIceShelf = (x, w) => {
        c.fillStyle = PAL.iceEdge;
        c.fillRect(x, L.iceY - 4, w, 24);
        c.fillStyle = PAL.iceTop;
        c.beginPath();
        c.roundRect(x, L.iceY - 12, w, 18, 6);
        c.fill();
        c.strokeStyle = '#93c5fd';
        c.lineWidth = 2;
        c.stroke();
      };
      drawIceShelf(-8, L.holeL + 8);
      drawIceShelf(L.holeR, W - L.holeR + 8);

      // Sparkling ice water ripple across the ice hole
      c.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      c.lineWidth = 3;
      c.beginPath();
      for (let x = L.holeL; x <= L.holeR; x += 12) {
        const y = L.iceY + 3 + Math.sin(x * 0.06 + state.time * 4.5) * 2.5;
        if (x === L.holeL) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();

      // Falling snow in sky
      c.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (const s of state.snow) {
        c.beginPath(); c.arc(s.x, s.y, s.r, 0, Math.PI * 2); c.fill();
      }
    }

    function drawAngler(a, L) {
      const isP1 = a.idx === 0;
      const ax = isP1 ? L.p1X : L.p2X;
      const ay = L.iceY - 12;
      const dir = isP1 ? 1 : -1;
      const col = isP1 ? PAL.p1 : PAL.p2;
      const dark = isP1 ? PAL.p1Dark : PAL.p2Dark;

      const lean = a.slipT > 0 ? -dir * 0.95
        : (state.phase === 'tug' ? -dir * (0.34 + Math.sin(state.time * 22) * 0.08)
        : (a.yankT > 0 ? -dir * 0.28 : 0));

      c.save();
      c.translate(ax, ay);
      if (a.slipT > 0) c.translate(-dir * 18, 4);
      c.rotate(lean);

      // Wooden stool / ice seat
      c.fillStyle = isP1 ? '#b45309' : '#93c5fd';
      c.fillRect(-14, -12, 28, 12);

      // Cozy puffy parka body
      c.fillStyle = col;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2;
      c.beginPath();
      c.roundRect(-14, -40, 28, 30, 11);
      c.fill(); c.stroke();

      // Fur trim + head
      c.fillStyle = '#fff7ed';
      c.beginPath(); c.arc(0, -49, 13, 0, Math.PI * 2); c.fill(); c.stroke();
      // Pom-pom winter beanie
      c.fillStyle = dark;
      c.beginPath(); c.arc(0, -53, 13, Math.PI, 0); c.fill();
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(0, -67, 4.5, 0, Math.PI * 2); c.fill();

      // Face
      c.fillStyle = PAL.ink;
      c.beginPath(); c.arc(dir * 5, -50, 2, 0, Math.PI * 2); c.fill();
      if (state.phase === 'tug') {
        // Straining expression + flying sweat drop!
        c.fillStyle = '#38bdf8';
        c.beginPath(); c.arc(-dir * 14, -58 + Math.sin(state.time * 16) * 4, 3.5, 0, Math.PI * 2); c.fill();
      }
      c.restore();

      // Fishing rod extending out over ice hole, bending toward hook!
      const handX = ax + dir * 10;
      const handY = ay - 26;
      const tipX = ax + dir * (58 - a.rodBend * 14);
      const tipY = ay - 52 + a.rodBend * 22;

      c.save();
      c.strokeStyle = '#78350f';
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(handX, handY);
      c.quadraticCurveTo(ax + dir * 36, ay - 56, tipX, tipY);
      c.stroke();

      // Fishing line from rod tip down to hook
      c.strokeStyle = state.phase === 'tug' ? PAL.goldBright : 'rgba(255, 255, 255, 0.85)';
      c.lineWidth = state.phase === 'tug' ? 2.6 : 1.7;
      c.beginPath();
      c.moveTo(tipX, tipY);
      const midX = lerp(tipX, a.hx, 0.5) + (state.phase === 'tug' ? Math.sin(state.time * 40) * 4 : 0);
      const midY = lerp(tipY, a.hy, 0.5);
      c.quadraticCurveTo(midX, midY, a.hx, a.hy);
      c.stroke();

      // Hook bobber / glowing lure
      c.fillStyle = col;
      c.strokeStyle = '#fff';
      c.lineWidth = 2;
      c.beginPath(); c.arc(a.hx, a.hy, 6.5, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#e2e8f0';
      c.lineWidth = 2.2;
      c.beginPath(); c.arc(a.hx + dir * 3, a.hy + 8, 5.5, 0, Math.PI * 1.15); c.stroke();
      c.restore();
    }

    function drawFish(f, overrideX = null, overrideY = null) {
      const fx = overrideX ?? f.x;
      const fy = overrideY ?? f.y;
      c.save();
      c.translate(fx, fy);
      const flip = f.dir < 0 ? -1 : 1;
      const wag = Math.sin(state.time * (f.hookedBy.length ? 22 : 9) + f.wave) * 0.14;
      c.scale(flip, 1);
      c.rotate(wag);

      if (f.kind === 'boot') {
        // Comedic soggy old boot
        c.fillStyle = f.col;
        c.strokeStyle = '#292524';
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(-12, -16, 15, 24, 4);
        c.roundRect(-12, 2, 26, 12, 5);
        c.fill(); c.stroke();
        c.restore();
        return;
      }

      // Golden glow aura for King Fish and Golden Koi
      if (f.kind === 'king' || f.kind === 'goldkoi') {
        const auraR = f.r * (f.kind === 'king' ? 1.55 : 1.35);
        const g = c.createRadialGradient(0, 0, f.r * 0.2, 0, 0, auraR);
        g.addColorStop(0, 'rgba(253, 224, 71, 0.48)');
        g.addColorStop(1, 'rgba(253, 224, 71, 0)');
        c.fillStyle = g;
        c.beginPath(); c.arc(0, 0, auraR, 0, Math.PI * 2); c.fill();
      }

      // Tail fin
      c.fillStyle = f.fin;
      c.beginPath();
      c.moveTo(-f.r * 0.78, 0);
      c.lineTo(-f.r * 1.45, -f.r * 0.58);
      c.lineTo(-f.r * 1.45, f.r * 0.58);
      c.closePath();
      c.fill();

      // Watercolor body
      c.fillStyle = f.col;
      c.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(0, 0, f.r, f.r * 0.62, 0, 0, Math.PI * 2);
      c.fill(); c.stroke();

      // Soft watercolor belly sheen
      c.fillStyle = 'rgba(255, 255, 255, 0.35)';
      c.beginPath();
      c.ellipse(f.r * 0.08, f.r * 0.16, f.r * 0.65, f.r * 0.25, 0, 0, Math.PI * 2);
      c.fill();

      // Dorsal fin
      c.fillStyle = f.fin;
      c.beginPath();
      c.moveTo(-f.r * 0.2, -f.r * 0.58);
      c.quadraticCurveTo(f.r * 0.1, -f.r * 1.05, f.r * 0.35, -f.r * 0.52);
      c.closePath(); c.fill();

      // Googly expressive eye
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(f.r * 0.48, -f.r * 0.14, f.r * 0.21, 0, Math.PI * 2); c.fill();
      c.fillStyle = PAL.ink;
      c.beginPath(); c.arc(f.r * 0.53, -f.r * 0.14, f.r * 0.11, 0, Math.PI * 2); c.fill();

      // Royal crown on the Giant Fish King!
      if (f.kind === 'king') {
        c.fillStyle = '#fde047';
        c.strokeStyle = '#b45309';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(4, -f.r * 0.6); c.lineTo(8, -f.r * 1.02); c.lineTo(15, -f.r * 0.78);
        c.lineTo(22, -f.r * 1.05); c.lineTo(26, -f.r * 0.58); c.closePath();
        c.fill(); c.stroke();
      }
      c.restore();

      // Invite rival to join Tug-of-War if King Fish is solo-hooked!
      if (f.kind === 'king' && f.hookedBy.length === 1 && state.phase === 'playing') {
        c.save();
        c.font = 'bold 14px sans-serif';
        c.textAlign = 'center';
        c.fillStyle = PAL.goldBright;
        c.strokeStyle = PAL.ink; c.lineWidth = 3;
        const msg = '⚡ 快游来抢钩触发拔河!';
        c.strokeText(msg, fx, fy - f.r - 12);
        c.fillText(msg, fx, fy - f.r - 12);
        c.restore();
      }
    }

    function drawHUDAndTug(L) {
      // Score badges
      const drawCard = (x, title, score, col, ctrl) => {
        c.save();
        c.fillStyle = 'rgba(255, 255, 255, 0.9)';
        c.strokeStyle = col; c.lineWidth = 3;
        c.beginPath(); c.roundRect(x, 12, 162, 54, 12); c.fill(); c.stroke();
        c.fillStyle = col; c.font = 'bold 14px sans-serif'; c.textAlign = 'left';
        c.fillText(title, x + 12, 32);
        c.font = 'bold 26px sans-serif'; c.textAlign = 'right';
        c.fillText(`${score}`, x + 150, 40);
        c.fillStyle = '#475569'; c.font = '11px sans-serif'; c.textAlign = 'left';
        c.fillText(ctrl, x + 12, 55);
        c.restore();
      };
      drawCard(14, '🎣 P1 暖橙', state.scores[0], PAL.p1, 'WASD控钩 + F猛拉');
      drawCard(W - 176, '🎣 P2 冰蓝', state.scores[1], PAL.p2, 'IJKL控钩 + O/回车猛拉');

      // Center Timer Pill
      c.save();
      const urgent = state.timeLeft <= 15 && !state.suddenDeath;
      c.fillStyle = urgent ? '#fef2f2' : 'rgba(255, 255, 255, 0.92)';
      c.strokeStyle = urgent ? '#ef4444' : PAL.p2; c.lineWidth = 3;
      c.beginPath(); c.roundRect(W * 0.5 - 64, 14, 128, 42, 21); c.fill(); c.stroke();
      c.fillStyle = urgent ? '#dc2626' : PAL.ink;
      c.font = 'bold 20px sans-serif'; c.textAlign = 'center';
      c.fillText(state.suddenDeath ? '👑 加时赛' : `⏱ ${Math.ceil(state.timeLeft)}s`, W * 0.5, 42);
      c.restore();

      // King Fish Spawn Banner
      if (state.kingBannerT > 0 && state.phase === 'playing') {
        c.save();
        c.fillStyle = 'rgba(180, 83, 9, 0.9)';
        c.strokeStyle = PAL.goldBright; c.lineWidth = 3;
        c.beginPath(); c.roundRect(W * 0.5 - 190, 64, 380, 38, 12); c.fill(); c.stroke();
        c.fillStyle = '#fffbeb';
        c.font = 'bold 16px sans-serif'; c.textAlign = 'center';
        c.fillText('👑 传说冰湖鱼王现身！(+100分 · 双钩触发拔河!)', W * 0.5, 89);
        c.restore();
      }

      // BIG JUICY TUG-OF-WAR METER!
      if (state.phase === 'tug' && state.tug) {
        const tg = state.tug;
        const bw = Math.min(390, W - 64), bh = 28;
        const bx = W * 0.5 - bw * 0.5, by = L.iceY - 46;
        c.save();
        c.fillStyle = 'rgba(15, 23, 42, 0.86)';
        c.strokeStyle = PAL.goldBright; c.lineWidth = 3.5;
        c.beginPath(); c.roundRect(bx - 12, by - 34, bw + 24, 76, 14); c.fill(); c.stroke();

        c.fillStyle = PAL.goldBright;
        c.font = 'bold 16px sans-serif'; c.textAlign = 'center';
        c.fillText(`🔥 狂按拔河！P1狂按[F]  ⚡  P2狂按[O/回车]  (${tg.timer.toFixed(1)}s)`, W * 0.5, by - 11);

        // Tug track: crown pulls LEFT toward P1 (pos -> -1) or RIGHT toward P2 (pos -> +1)
        const split = clamp((tg.pos + 1) * 0.5, 0, 1);
        const midX = bx + bw * 0.5;
        const mx = bx + bw * split;
        c.fillStyle = 'rgba(245, 158, 11, 0.24)';
        c.beginPath(); c.roundRect(bx, by, bw * 0.5, bh, [8, 0, 0, 8]); c.fill();
        c.fillStyle = 'rgba(2, 132, 199, 0.28)';
        c.beginPath(); c.roundRect(midX, by, bw * 0.5, bh, [0, 8, 8, 0]); c.fill();
        if (mx < midX) {
          c.fillStyle = PAL.p1;
          c.fillRect(mx, by, midX - mx, bh);
        } else {
          c.fillStyle = PAL.p2;
          c.fillRect(midX, by, mx - midX, bh);
        }
        c.strokeStyle = 'rgba(255, 255, 255, 0.7)'; c.lineWidth = 2;
        c.strokeRect(bx, by, bw, bh);
        c.beginPath(); c.moveTo(midX, by - 2); c.lineTo(midX, by + bh + 2); c.stroke();

        // Crown marker moving in exact sync with fish & rope
        c.fillStyle = '#fff';
        c.beginPath(); c.arc(mx, by + bh * 0.5, 16, 0, Math.PI * 2); c.fill();
        c.strokeStyle = PAL.gold; c.lineWidth = 3; c.stroke();
        c.font = 'bold 16px sans-serif';
        c.fillText('👑', mx, by + bh * 0.5 + 6);
        c.restore();
      }
    }

    function render() {
      const L = layout();
      c.save();
      if (state.shake > 0) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawLakeBackdrop(L);

      // Bubbles
      c.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      c.lineWidth = 1.6;
      for (const b of state.bubbles) {
        c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.stroke();
      }

      // Fishes
      for (const f of state.fishes) drawFish(f);

      // Anglers & Fishing Lines
      for (const a of state.anglers) drawAngler(a, L);

      // Flying caught fish arcing into bucket
      for (const fc of state.flyingCatch) drawFish(fc.fish, fc.x, fc.y);

      // Splash particles
      for (const pt of state.parts) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        c.beginPath(); c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      // Floating score & comedy popups
      for (const pp of state.pops) {
        c.save();
        c.globalAlpha = clamp(pp.t / (pp.maxT * 0.4), 0, 1);
        c.font = `bold ${pp.size}px sans-serif`;
        c.textAlign = 'center';
        c.lineWidth = 4; c.strokeStyle = 'rgba(15, 23, 42, 0.78)';
        c.strokeText(pp.text, pp.x, pp.y);
        c.fillStyle = pp.color;
        c.fillText(pp.text, pp.x, pp.y);
        c.restore();
      }

      drawHUDAndTug(L);

      // Game Over Modal
      if (state.phase === 'over') {
        c.fillStyle = 'rgba(12, 74, 110, 0.65)';
        c.fillRect(0, 0, W, H);
        const bw = 390, bh = 236, bx = W * 0.5 - bw * 0.5, by = H * 0.5 - bh * 0.5;
        c.fillStyle = '#f8fafc';
        c.strokeStyle = PAL.gold; c.lineWidth = 5;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 20); c.fill(); c.stroke();

        const winCol = state.winner === 0 ? PAL.p1 : PAL.p2;
        const winName = state.winner === 0 ? '🎣 P1 暖橙渔夫称王！' : '🎣 P2 冰蓝渔夫称王！';
        c.fillStyle = winCol;
        c.font = 'bold 30px sans-serif'; c.textAlign = 'center';
        c.fillText(`👑 ${winName}`, W * 0.5, by + 58);

        c.fillStyle = PAL.ink;
        c.font = 'bold 22px sans-serif';
        c.fillText(`总分  P1 ${state.scores[0]} : ${state.scores[1]} P2`, W * 0.5, by + 102);
        c.font = '14px sans-serif'; c.fillStyle = '#475569';
        c.fillText(`拔河胜场：P1 ${state.tugWins[0]} 胜  ｜  P2 ${state.tugWins[1]} 胜`, W * 0.5, by + 132);

        rematchBtn = { x: W * 0.5 - 98, y: by + 158, w: 196, h: 46 };
        c.fillStyle = hoverRematch ? PAL.p2Dark : PAL.p2;
        c.beginPath(); c.roundRect(rematchBtn.x, rematchBtn.y, rematchBtn.w, rematchBtn.h, 12); c.fill();
        c.fillStyle = '#fff'; c.font = 'bold 18px sans-serif';
        c.fillText('❄️ 再钓一局', W * 0.5, rematchBtn.y + 29);
      }

      c.restore();
    }

    // ==================== INPUT & LIFECYCLE ====================
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      held.add(e.code);
      if (e.code === 'KeyF' || e.code === 'Space') triggerYank(0);
      if (e.code === 'Enter') triggerYank(1);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const getPos = (ev) => {
      const r = view.canvas.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    };
    const onMove = (ev) => {
      const p = getPos(ev);
      hoverRematch = state.phase === 'over'
        && p.x >= rematchBtn.x && p.x <= rematchBtn.x + rematchBtn.w
        && p.y >= rematchBtn.y && p.y <= rematchBtn.y + rematchBtn.h;
    };
    const onDown = (ev) => {
      const p = getPos(ev);
      if (state.phase === 'over'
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
