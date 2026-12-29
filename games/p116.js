// p116 - 蜂群酿蜜·花田争夺 (Pollen Swarm Strategy)
// Visual Style: 温暖蜂蜡植物手绘 (Warm Beeswax Botanical Illustration)
// Palette: ['#fbf3dc', '#f0c44d', '#5c4028', '#d97706', '#7c3aed', '#6ca651']

export default {
  id: 'p116',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      wax: '#fbf3dc',
      waxEdge: '#ead7a7',
      honey: '#f0b83a',
      honeyDark: '#b87d14',
      ink: '#422d1b',
      inkSoft: '#7c6248',
      leaf: '#6b9d50',
      leafDark: '#477234',
      p1: '#d97706',
      p1Glow: 'rgba(245, 158, 11, 0.35)',
      p2: '#7c3aed',
      p2Glow: 'rgba(139, 92, 246, 0.35)',
      daisy: '#fffdf7',
      poppy: '#e04f47',
      orchid: '#f5b82e',
      jelly: '#ffe37d',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",Georgia,serif';

    const DEFAULT_TARGET = 60;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (!cfg) return DEFAULT_TARGET;
      if (cfg.targetScore > 0) return cfg.targetScore;
      if (cfg.target > 0) return cfg.target;
      return DEFAULT_TARGET;
    }

    const FW = 1280;
    const FH = 720;
    const ROUND_TIME = 75;
    const STEP = 1 / 60;
    const BEE_COUNT = 26;
    const HIVES = [
      { owner: 1, x: 108, y: 374, r: 58 },
      { owner: 2, x: FW - 108, y: 374, r: 58 },
    ];

    const VM = { ox: 0, oy: 0, s: 1 };
    function computeVM() {
      const s = Math.max(0.1, Math.min(W / FW, H / FH));
      VM.s = s;
      VM.ox = (W - FW * s) * 0.5;
      VM.oy = (H - FH * s) * 0.5;
    }
    const sm = (k, v, step = 16, reset = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, step, reset) : v);

    // Deterministic botanical fern sprigs & watercolor wash spots
    const decoRng = createSeededRng(116555);
    const leaves = Array.from({ length: 28 }, () => ({
      x: 130 + decoRng() * (FW - 260),
      y: 95 + decoRng() * (FH - 160),
      a: decoRng() * TAU,
      sz: 16 + decoRng() * 20,
    }));

    const held = new Set();
    let state = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    function playHoneyDrop(val, isP1) {
      const scale = isP1 ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25, 880];
      const f = scale[clamp(val - 1, 0, 3)];
      ctx.audio.playTone(f, 0.14, 'triangle', 0.16, f * 1.12);
      if (val >= 3) ctx.setTimeout(() => ctx.audio.playTone(f * 1.5, 0.18, 'sine', 0.14), 55);
    }
    function playRoyalJelly(isP1) {
      const base = isP1 ? 493.88 : 415.3;
      [1, 1.25, 1.5, 2].forEach((m, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(base * m, 0.16, 'sine', 0.15), i * 35);
      });
    }
    function playWin() {
      [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.22, 'triangle', 0.17), i * 80);
      });
    }

    function addParticle(x, y, col, n = 8, spd = 110, r = 3.5) {
      for (let i = 0; i < n; i++) {
        if (state.particles.length > 240) state.particles.shift();
        const a = Math.random() * TAU;
        const v = spd * (0.3 + Math.random() * 0.85);
        state.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.35 + Math.random() * 0.45, max: 0.8, col, r: r * (0.6 + Math.random() * 0.7),
        });
      }
    }

    function addCallout(text, x, y, col) {
      state.callouts.push({ text, x, y, col, life: 1.05, max: 1.05 });
      if (state.callouts.length > 14) state.callouts.shift();
    }

    function makeQueen(id) {
      return {
        id,
        name: id === 1 ? 'P1 金琥珀蜂后' : 'P2 紫鸢尾蜂后',
        color: id === 1 ? PAL.p1 : PAL.p2,
        x: id === 1 ? 245 : FW - 245,
        y: 374,
        vx: 0,
        vy: 0,
        heading: id === 1 ? 0 : Math.PI,
        score: 0,
        jellyCd: 0,
        trailT: 0,
        stats: { jars: 0, stolen: 0, jellies: 0, orchids: 0 },
      };
    }

    function spawnFlowerPair(kind = 'daisy') {
      let guard = 0;
      while (guard++ < 60) {
        const fx = 230 + Math.random() * (FW * 0.5 - 260);
        const fy = 120 + Math.random() * (FH - 205);
        let ok = true;
        for (const fl of state.flowers) {
          if (dist(fx, fy, fl.x, fl.y) < 92) { ok = false; break; }
        }
        if (!ok) continue;
        const val = kind === 'orchid' ? 3 : kind === 'poppy' ? 2 : 1;
        const cap = kind === 'orchid' ? 6 : kind === 'poppy' ? 5 : 4;
        state.flowers.push({ x: fx, y: fy, kind, val, nectar: cap, maxNectar: cap, rot: Math.random() * TAU });
        state.flowers.push({ x: FW - fx, y: FH - fy + 36 > FH - 75 ? fy : FH - fy + 36, kind, val, nectar: cap, maxNectar: cap, rot: Math.random() * TAU });
        return;
      }
    }

    function spawnCenterOrchid() {
      const fx = FW * 0.5 + (Math.random() - 0.5) * 140;
      const fy = 160 + Math.random() * (FH - 290);
      state.flowers.push({ x: fx, y: fy, kind: 'orchid', val: 3, nectar: 8, maxNectar: 8, rot: Math.random() * TAU });
      addParticle(fx, fy, PAL.orchid, 14, 100, 4);
    }

    function updateHud() {
      if (!state) return;
      const q1 = state.queens[0], q2 = state.queens[1];
      ctx.setHudInfo(`P1 ${q1.score} : ${q2.score} P2 · 蜜罐目标${getTargetScore()} · ${Math.ceil(state.timeLeft)}s`);
    }

    function resetMatch() {
      held.clear();
      const bees = [];
      for (let i = 0; i < BEE_COUNT; i++) {
        const side = i < 6 ? 1 : i < 12 ? 2 : 0;
        const bx = side === 1 ? 190 + (i % 3) * 32 : side === 2 ? FW - 190 - (i % 3) * 32 : FW * 0.5 + (Math.random() - 0.5) * 320;
        const by = 220 + ((i * 53) % 300);
        bees.push({
          id: i,
          owner: side,
          x: bx, y: by,
          vx: (Math.random() - 0.5) * 60,
          vy: (Math.random() - 0.5) * 60,
          pollen: 0,
          sipT: 0,
          boostT: 0,
          wingPhase: Math.random() * TAU,
        });
      }

      state = {
        phase: 'play',
        time: 0,
        timeLeft: ROUND_TIME,
        overT: 0,
        winner: 0,
        reason: '',
        shake: 0,
        cardT: 3.6,
        queens: [makeQueen(1), makeQueen(2)],
        trails: [], // { owner, x, y, life, maxLife, royal }
        bees,
        flowers: [],
        waves: [],
        particles: [],
        callouts: [],
      };

      spawnFlowerPair('daisy');
      spawnFlowerPair('daisy');
      spawnFlowerPair('poppy');
      spawnFlowerPair('poppy');
      spawnCenterOrchid();

      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function triggerRoyalJelly(q) {
      if (!state || state.phase !== 'play' || q.jellyCd > 0) return;
      q.jellyCd = 3.2;
      q.stats.jellies++;
      const RAD = 185;
      state.waves.push({ x: q.x, y: q.y, r: 16, max: RAD, life: 0.45, maxLife: 0.45, col: q.color });
      addParticle(q.x, q.y, PAL.jelly, 22, 175, 4.5);
      playRoyalJelly(q.id === 1);

      // 1. Steal & supercharge worker bees inside blast!
      let stolen = 0;
      for (const b of state.bees) {
        if (dist(q.x, q.y, b.x, b.y) <= RAD) {
          if (b.owner !== q.id) {
            if (b.owner !== 0) stolen++;
            b.owner = q.id;
          }
          b.boostT = 3.5;
        }
      }
      // 2. Overwrite rival pheromone ribbon nodes with Royal Jelly!
      for (const tr of state.trails) {
        if (dist(q.x, q.y, tr.x, tr.y) <= RAD) {
          tr.owner = q.id;
          tr.royal = true;
          tr.life = Math.max(tr.life, 5.2);
          tr.maxLife = 5.5;
        }
      }
      // Drop an extra rich Royal Jelly node right at Queen
      state.trails.push({ owner: q.id, x: q.x, y: q.y, life: 6.0, maxLife: 6.0, royal: true });
      q.stats.stolen += stolen;
      addCallout(stolen > 0 ? `蜂王浆夺蜂 ×${stolen}!` : '蜂王浆爆发!', q.x, q.y - 32, q.color);
      state.shake = Math.max(state.shake, 4.5);
    }

    function finishMatch(winner, reason) {
      if (state.phase === 'matchover') return;
      state.phase = 'matchover';
      state.winner = winner;
      state.reason = reason;
      state.overT = 0;
      ctx.reportScore(Math.max(state.queens[0].score, state.queens[1].score));
      ctx.reportState('won');
      updateHud();
      playWin();
    }

    function stepSim(h) {
      if (!state) return;
      state.time += h;
      if (state.cardT > 0) state.cardT = Math.max(0, state.cardT - h);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 18);

      if (state.phase === 'matchover') {
        state.overT += h;
        updateVfx(h);
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      // 1. Move Queen Bees & lay glowing Pheromone Trails
      const Q_SPEED = 325;
      for (const q of state.queens) {
        q.jellyCd = Math.max(0, q.jellyCd - h);
        let ix = 0, iy = 0;
        if (q.id === 1) {
          if (held.has('KeyA')) ix -= 1;
          if (held.has('KeyD')) ix += 1;
          if (held.has('KeyW')) iy -= 1;
          if (held.has('KeyS')) iy += 1;
        } else {
          if (held.has('ArrowLeft') || held.has('KeyJ')) ix -= 1;
          if (held.has('ArrowRight') || held.has('KeyL')) ix += 1;
          if (held.has('ArrowUp') || held.has('KeyI')) iy -= 1;
          if (held.has('ArrowDown') || held.has('KeyK')) iy += 1;
        }
        const len = Math.hypot(ix, iy);
        if (len > 0) { ix /= len; iy /= len; }
        const k = 1 - Math.exp(-10 * h);
        q.vx += (ix * Q_SPEED - q.vx) * k;
        q.vy += (iy * Q_SPEED - q.vy) * k;
        q.x = clamp(q.x + q.vx * h, 68, FW - 68);
        q.y = clamp(q.y + q.vy * h, 90, FH - 56);
        if (Math.hypot(q.vx, q.vy) > 20) q.heading = Math.atan2(q.vy, q.vx);

        q.trailT -= h;
        if (q.trailT <= 0 && Math.hypot(q.vx, q.vy) > 45) {
          q.trailT = 0.16;
          state.trails.push({ owner: q.id, x: q.x, y: q.y, life: 5.2, maxLife: 5.2, royal: false });
          if (state.trails.length > 76) state.trails.shift();
        }
      }

      // Decay pheromone trail nodes
      for (let i = state.trails.length - 1; i >= 0; i--) {
        state.trails[i].life -= h;
        if (state.trails[i].life <= 0) state.trails.splice(i, 1);
      }

      // 2. Boid Worker Bee Swarm Simulation (26 autonomous workers!)
      const target = getTargetScore();
      const q1 = state.queens[0], q2 = state.queens[1];

      for (const b of state.bees) {
        b.wingPhase += h * 36;
        if (b.boostT > 0) b.boostT = Math.max(0, b.boostT - h);

        // Neutral bees adopt nearest queen or pheromone trail
        if (b.owner === 0) {
          for (const q of state.queens) {
            if (dist(b.x, b.y, q.x, q.y) < 115) { b.owner = q.id; break; }
          }
          if (b.owner === 0) {
            for (const tr of state.trails) {
              if (dist(b.x, b.y, tr.x, tr.y) < 88) { b.owner = tr.owner; break; }
            }
          }
        }

        // Boid Separation + Alignment + Cohesion among same-swarm neighbors
        let sepX = 0, sepY = 0, aliX = 0, aliY = 0, cohX = 0, cohY = 0, cnt = 0;
        for (const o of state.bees) {
          if (o === b) continue;
          const dx = b.x - o.x, dy = b.y - o.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > 6400 || d2 < 1e-4) continue;
          const d = Math.sqrt(d2);
          if (d < 26) {
            sepX += (dx / d) * ((26 - d) / 26);
            sepY += (dy / d) * ((26 - d) / 26);
          }
          if (o.owner === b.owner) {
            aliX += o.vx; aliY += o.vy;
            cohX += o.x; cohY += o.y;
            cnt++;
          }
        }

        let ax = sepX * 380;
        let ay = sepY * 380;
        if (cnt > 0) {
          ax += (aliX / cnt - b.vx) * 1.1;
          ay += (aliY / cnt - b.vy) * 1.1;
          ax += (cohX / cnt - b.x) * 0.65;
          ay += (cohY / cnt - b.y) * 0.65;
        }

        if (b.pollen > 0 && b.owner > 0) {
          // Carrying pollen -> fly back to owner's Honeycomb Hive!
          const hive = HIVES[b.owner - 1];
          const dx = hive.x - b.x, dy = hive.y - b.y;
          const d = Math.hypot(dx, dy) || 1;
          ax += (dx / d) * 460;
          ay += (dy / d) * 460;
          if (d < hive.r + 12) {
            const queen = state.queens[b.owner - 1];
            queen.score += b.pollen;
            queen.stats.jars += b.pollen;
            if (b.pollen >= 3) queen.stats.orchids++;
            addParticle(hive.x, hive.y, PAL.honey, b.pollen >= 3 ? 16 : 8, 130, 3.5);
            addCallout(`+${b.pollen} 蜜`, hive.x + (b.owner === 1 ? 30 : -30), hive.y - 36, queen.color);
            playHoneyDrop(b.pollen, b.owner === 1);
            b.pollen = 0;
            ctx.reportScore(Math.max(q1.score, q2.score));
            updateHud();
            if (queen.score >= target) {
              finishMatch(queen.id, `蜂巢率先酿满 ${target} 罐花蜜!`);
              return;
            }
          }
        } else {
          // Seeking nectar: follow owner's FRESHEST reachable pheromone trail + nearby flowers!
          let bestTx = 0, bestTy = 0, bestScore = -1e9, foundTrail = false;
          if (b.owner > 0) {
            for (const tr of state.trails) {
              if (tr.owner !== b.owner) continue;
              const d = dist(b.x, b.y, tr.x, tr.y);
              if (d < 220) {
                const sc = tr.life * 45 + (tr.royal ? 120 : 0) - d * 0.55;
                if (sc > bestScore) { bestScore = sc; bestTx = tr.x; bestTy = tr.y; foundTrail = true; }
              }
            }
            const myQ = state.queens[b.owner - 1];
            if (!foundTrail && dist(b.x, b.y, myQ.x, myQ.y) < 280) {
              bestTx = myQ.x; bestTy = myQ.y; foundTrail = true;
            }
          }
          if (foundTrail) {
            const dx = bestTx - b.x, dy = bestTy - b.y;
            const d = Math.hypot(dx, dy) || 1;
            ax += (dx / d) * 320;
            ay += (dy / d) * 320;
          }

          // Strong flower lock-on when near blooming flowers!
          let bestFl = null, bestFlD = 175;
          for (const fl of state.flowers) {
            const d = dist(b.x, b.y, fl.x, fl.y);
            const eff = d - fl.val * 24;
            if (d < 185 && eff < bestFlD) { bestFlD = eff; bestFl = fl; }
          }
          if (bestFl) {
            const dx = bestFl.x - b.x, dy = bestFl.y - b.y;
            const d = Math.hypot(dx, dy) || 1;
            ax += (dx / d) * 380;
            ay += (dy / d) * 380;
            if (d < 26 && bestFl.nectar > 0 && b.owner > 0) {
              b.sipT += h;
              b.vx *= Math.max(0, 1 - 6 * h);
              b.vy *= Math.max(0, 1 - 6 * h);
              if (b.sipT >= 0.55) {
                b.sipT = 0;
                bestFl.nectar -= 1;
                b.pollen = bestFl.val;
                addParticle(bestFl.x, bestFl.y, PAL.honey, 6, 85, 3);
              }
            } else {
              b.sipT = Math.max(0, b.sipT - h);
            }
          } else if (!foundTrail) {
            b.sipT = 0;
            // Gentle meadow wander
            ax += Math.cos(state.time * 1.3 + b.id * 2.1) * 90;
            ay += Math.sin(state.time * 1.1 + b.id * 1.7) * 90;
          }
        }

        b.vx += ax * h;
        b.vy += ay * h;
        const maxSpd = (b.boostT > 0 ? 275 : 195) * (b.pollen > 0 ? 0.94 : 1.0);
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > maxSpd && sp > 0) { b.vx *= maxSpd / sp; b.vy *= maxSpd / sp; }
        b.x = clamp(b.x + b.vx * h, 52, FW - 52);
        b.y = clamp(b.y + b.vy * h, 86, FH - 52);
      }

      // 3. Remove depleted flowers & bloom fresh meadow flowers
      let orchidCnt = 0;
      for (let i = state.flowers.length - 1; i >= 0; i--) {
        if (state.flowers[i].nectar <= 0) {
          addParticle(state.flowers[i].x, state.flowers[i].y, PAL.poppy, 10, 90, 4);
          state.flowers.splice(i, 1);
        } else if (state.flowers[i].kind === 'orchid') {
          orchidCnt++;
        }
      }
      if (state.flowers.length < 7) {
        spawnFlowerPair(Math.random() < 0.45 ? 'poppy' : 'daisy');
      }
      if (orchidCnt < 1 && Math.random() < h * 0.4) {
        spawnCenterOrchid();
      }

      if (state.timeLeft <= 0) {
        finishMatch(q1.score >= q2.score ? 1 : 2, '花季收官 · 酿蜜总罐胜出!');
      }

      updateVfx(h);
    }

    function updateVfx(h) {
      for (let i = state.waves.length - 1; i >= 0; i--) {
        const w = state.waves[i];
        w.life -= h;
        w.r = lerp(16, w.max, 1 - w.life / w.maxLife);
        if (w.life <= 0) state.waves.splice(i, 1);
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vx *= Math.max(0, 1 - 3.5 * h);
        pt.vy *= Math.max(0, 1 - 3.5 * h);
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].life -= h;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }
    }

    // ---- Rendering (Warm Beeswax Botanical Illustration) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawHoneycombHive(hive) {
      const col = hive.owner === 1 ? PAL.p1 : PAL.p2;
      const sc = state.queens[hive.owner - 1].score;
      c.save();
      c.translate(hive.x, hive.y);
      // Hexagon honeycomb cluster
      const offsets = [[0, 0], [0, -34], [0, 34], [-29, -17], [-29, 17], [29, -17], [29, 17]];
      for (const [ox, oy] of offsets) {
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + Math.PI / 6;
          const px = ox + Math.cos(a) * 20;
          const py = oy + Math.sin(a) * 20;
          if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath();
        c.fillStyle = PAL.honey;
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 2.5;
        c.stroke();
      }
      c.fillStyle = PAL.ink;
      c.font = `900 18px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(`${sc}`, 0, 1);
      c.fillStyle = col;
      c.font = `900 13px ${FONT}`;
      c.fillText(`P${hive.owner} 蜂巢`, 0, 68);
      c.restore();
    }

    function drawFlower(fl) {
      const petals = fl.kind === 'orchid' ? 6 : fl.kind === 'poppy' ? 5 : 8;
      const r = fl.kind === 'orchid' ? 24 : fl.kind === 'poppy' ? 20 : 17;
      const pCol = fl.kind === 'orchid' ? PAL.orchid : fl.kind === 'poppy' ? PAL.poppy : PAL.daisy;
      const scale = 0.65 + 0.35 * (fl.nectar / fl.maxNectar);

      c.save();
      c.translate(fl.x, fl.y);
      c.rotate(fl.rot + Math.sin(state.time * 1.6 + fl.x) * 0.08);
      c.scale(scale, scale);

      // Soft botanical leaves behind blossom
      c.fillStyle = PAL.leaf;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.4;
        c.beginPath();
        c.ellipse(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, r * 0.52, r * 0.28, a, 0, TAU);
        c.fill();
      }

      // Petals
      for (let k = 0; k < petals; k++) {
        const a = (k / petals) * TAU;
        c.fillStyle = pCol;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.48, r * 0.3, a, 0, TAU);
        c.fill();
        c.stroke();
      }

      // Golden pollen center
      c.fillStyle = fl.kind === 'orchid' ? '#fff3b0' : PAL.honey;
      c.beginPath(); c.arc(0, 0, r * 0.38, 0, TAU); c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.4;
      c.stroke();

      c.restore();
      if (fl.val >= 2) {
        c.fillStyle = PAL.ink;
        c.font = `900 11px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(`+${fl.val}`, fl.x, fl.y + 0.5);
      }
    }

    function render() {
      c.save();
      c.fillStyle = PAL.wax;
      c.fillRect(0, 0, W, H);
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 67) * state.shake, Math.cos(state.time * 83) * state.shake);
      }

      // Botanical paper plate frame
      const grad = c.createRadialGradient(FW * 0.5, FH * 0.5, 80, FW * 0.5, FH * 0.5, FW * 0.65);
      grad.addColorStop(0, '#fdf8e8');
      grad.addColorStop(1, '#efe0b8');
      c.fillStyle = grad;
      c.fillRect(0, 0, FW, FH);

      c.strokeStyle = PAL.honeyDark;
      c.globalAlpha = 0.25;
      c.lineWidth = 2;
      c.strokeRect(18, 76, FW - 36, FH - 116);
      c.globalAlpha = 1;

      // Subtle botanical foliage silhouette watermarks
      c.fillStyle = 'rgba(107, 157, 80, 0.11)';
      for (const lf of leaves) {
        c.save();
        c.translate(lf.x, lf.y);
        c.rotate(lf.a);
        c.beginPath(); c.ellipse(0, 0, lf.sz, lf.sz * 0.42, 0, 0, TAU); c.fill();
        c.restore();
      }

      // Glowing Pheromone Ribbon Trails
      for (const tr of state.trails) {
        const a = clamp(tr.life / tr.maxLife, 0, 1);
        c.globalAlpha = a * (tr.royal ? 0.55 : 0.34);
        c.fillStyle = tr.owner === 1 ? PAL.p1 : PAL.p2;
        c.beginPath(); c.arc(tr.x, tr.y, tr.royal ? 22 : 14, 0, TAU); c.fill();
        if (tr.royal) {
          c.strokeStyle = PAL.jelly;
          c.lineWidth = 2;
          c.stroke();
        }
      }
      c.globalAlpha = 1;

      // Honeycomb Hives
      for (const hv of HIVES) drawHoneycombHive(hv);

      // Blooming Flowers
      for (const fl of state.flowers) drawFlower(fl);

      // Royal Jelly Shockwaves
      for (const w of state.waves) {
        c.strokeStyle = w.col;
        c.globalAlpha = clamp(w.life / w.maxLife, 0, 1);
        c.lineWidth = 4;
        c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.stroke();
      }
      c.globalAlpha = 1;

      // 26 Boid Worker Bees (first 12 wrapped in smoothNet for fluid remote rollback!)
      for (let i = 0; i < state.bees.length; i++) {
        const b = state.bees[i];
        const bx = i < 12 ? sm(`bx${i}`, b.x, 16, 200) : b.x;
        const by = i < 12 ? sm(`by${i}`, b.y, 16, 200) : b.y;
        const ang = Math.atan2(b.vy, b.vx);
        const flap = Math.sin(b.wingPhase) * 4;

        c.save();
        c.translate(bx, by);
        c.rotate(ang);
        // Translucent wings
        c.fillStyle = 'rgba(255, 255, 255, 0.78)';
        c.beginPath(); c.ellipse(-1, -6 - flap * 0.3, 5.5, 3, -0.4, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(-1, 6 + flap * 0.3, 5.5, 3, 0.4, 0, TAU); c.fill();
        // Bee body colored by owning queen
        c.fillStyle = b.owner === 1 ? PAL.p1 : b.owner === 2 ? PAL.p2 : '#8d8272';
        c.beginPath(); c.ellipse(0, 0, 7.5, 4.8, 0, 0, TAU); c.fill();
        // Dark stripe
        c.fillStyle = PAL.ink;
        c.fillRect(-2, -4.5, 2.5, 9);
        // Golden pollen sac when carrying nectar!
        if (b.pollen > 0) {
          c.fillStyle = PAL.jelly;
          c.beginPath(); c.arc(-5, 0, 4.2, 0, TAU); c.fill();
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1;
          c.stroke();
        }
        c.restore();
      }

      // Queen Bees (wrapped in smoothNet!)
      for (const q of state.queens) {
        const qx = sm(q.id === 1 ? 'q1x' : 'q2x', q.x, 18, 220);
        const qy = sm(q.id === 1 ? 'q1y' : 'q2y', q.y, 18, 220);
        const flap = Math.sin(state.time * 28 + q.id) * 5;

        c.save();
        c.translate(qx, qy);
        c.rotate(q.heading);
        // Crown aura
        c.fillStyle = q.id === 1 ? PAL.p1Glow : PAL.p2Glow;
        c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill();
        // Large botanical wings
        c.fillStyle = 'rgba(255, 255, 255, 0.85)';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(-2, -13 - flap * 0.3, 12, 6, -0.35, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(-2, 13 + flap * 0.3, 12, 6, 0.35, 0, TAU); c.fill(); c.stroke();
        // Queen thorax & striped abdomen
        c.fillStyle = q.color;
        c.beginPath(); c.ellipse(0, 0, 17, 11, 0, 0, TAU); c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.jelly;
        c.fillRect(-7, -9, 4, 18);
        c.fillRect(1, -9, 4, 18);
        c.restore();

        // Cooldown arc for Royal Jelly
        if (q.jellyCd > 0) {
          c.strokeStyle = q.color;
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(qx, qy, 24, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * (1 - q.jellyCd / 3.2));
          c.stroke();
        }
        c.fillStyle = PAL.ink;
        c.font = `900 11px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(`P${q.id}`, qx, qy - 26);
      }

      // Particles & callouts
      for (const pt of state.particles) {
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillStyle = pt.col;
        c.beginPath(); c.arc(pt.x, pt.y, pt.r, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;

      for (const co of state.callouts) {
        const p = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / 0.35, 0, 1);
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = PAL.wax;
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 24);
        c.fillStyle = co.col;
        c.fillText(co.text, co.x, co.y - p * 24);
      }
      c.globalAlpha = 1;

      // Top HUD Banner (leaves top-right clear)
      const q1 = state.queens[0], q2 = state.queens[1];
      const swarm1 = state.bees.filter((b) => b.owner === 1).length;
      const swarm2 = state.bees.filter((b) => b.owner === 2).length;
      c.fillStyle = 'rgba(251, 243, 220, 0.94)';
      rr(115, 12, 860, 54, 14);
      c.fill();
      c.strokeStyle = PAL.honeyDark;
      c.lineWidth = 2;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 20px ${FONT}`;
      c.textAlign = 'left'; c.fillStyle = PAL.p1; c.fillText(`P1 ${q1.score}蜜 (工蜂${swarm1})`, 140, 39);
      c.textAlign = 'right'; c.fillStyle = PAL.p2; c.fillText(`(工蜂${swarm2}) ${q2.score}蜜 P2`, 950, 39);
      c.textAlign = 'center'; c.fillStyle = PAL.ink; c.font = `900 19px ${FONT}`;
      c.fillText(`🐝 蜂群酿蜜 · ${Math.ceil(state.timeLeft)}s (目标${getTargetScore()})`, 545, 39);

      // Bottom control bar
      c.fillStyle = 'rgba(66, 45, 27, 0.92)';
      c.fillRect(0, FH - 34, FW, 34);
      c.fillStyle = PAL.wax;
      c.font = `600 13.5px ${FONT}`;
      c.fillText('P1: WASD飞舞留信息素 · F/Space蜂王浆夺蜂  ｜  P2: IJKL/方向键飞舞 · O/Enter蜂王浆夺蜂  ｜  引导26只工蜂采蜜归巢，金色太阳兰+3蜜!', FW * 0.5, FH - 17);

      // Opening quick card
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.95);
        c.fillStyle = 'rgba(251, 243, 220, 0.96)';
        rr(FW * 0.5 - 295, 122, 590, 126, 14);
        c.fill();
        c.strokeStyle = PAL.honeyDark;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = `900 20px ${FONT}`;
        c.fillText('🐝 蜂群酿蜜·花田争夺', FW * 0.5, 150);
        c.font = `600 15px ${FONT}`;
        c.fillText('① 操控蜂后飞过花田留下发光信息素轨迹，工蜂会自动沿轨迹采蜜归巢！', FW * 0.5, 182);
        c.fillText('② 雏菊 +1蜜、罂粟 +2蜜、珍稀金色太阳兰 +3蜜！', FW * 0.5, 208);
        c.fillText('③ 按 F / O 喷洒【蜂王浆冲击】，瞬间策反对手蜂群并覆盖其香道！', FW * 0.5, 232);
        c.globalAlpha = 1;
      }

      // Match over modal
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(66, 45, 27, ${0.65 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 540, ch = 340;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = PAL.wax;
        rr(cx0, cy0, cw, ch, 16);
        c.fill();
        c.strokeStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.lineWidth = 3.5;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = `900 32px ${FONT}`;
        c.fillText(`P${state.winner} 登基花田蜂王!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.ink;
        c.font = `700 17px ${FONT}`;
        c.fillText(`${state.reason}  (${q1.score} : ${q2.score})`, FW * 0.5, cy0 + 84);

        const rows = [
          ['酿蜜总罐', q1.score, q2.score],
          ['太阳兰高蜜', q1.stats.orchids, q2.stats.orchids],
          ['策反工蜂数', q1.stats.stolen, q2.stats.stolen],
          ['蜂王浆施放', q1.stats.jellies, q2.stats.jellies],
        ];
        rows.forEach((row, idx) => {
          const ry = cy0 + 130 + idx * 31;
          c.font = `700 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.inkSoft; c.fillText(row[0], cx0 + 74, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1; c.fillText(String(row[1]), cx0 + 340, ry);
          c.fillStyle = PAL.p2; c.fillText(String(row[2]), cx0 + 455, ry);
        });

        const bw = 205, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 70;
        c.fillStyle = PAL.leaf;
        rr(bx, by, bw, bh, 12);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('再来一局', FW * 0.5, by + bh * 0.5 + 1);
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.restore();
      } else {
        rematchRect = { x: 0, y: 0, w: 0, h: 0 };
      }

      c.restore();
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'NumpadEnter']);
    const P1_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space']);
    const P2_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyO', 'Enter', 'NumpadEnter']);

    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      if (e.__arcadeSide === 'P1' && !P1_KEYS.has(code)) return;
      if (e.__arcadeSide === 'P2' && !P2_KEYS.has(code)) return;
      if (PREVENT.has(e.code)) e.preventDefault?.();
      held.add(code);
      if (e.repeat) return;
      if (state && state.cardT > 0) state.cardT = Math.min(state.cardT, 0.25);

      if (state.phase === 'matchover') {
        if ((code === 'Space' || code === 'Enter' || code === 'KeyF' || code === 'KeyO') && state.overT > 0.55) {
          resetMatch();
        }
        return;
      }
      if (code === 'KeyF' || code === 'Space') triggerRoyalJelly(state.queens[0]);
      else if (code === 'Enter' || code === 'KeyO') triggerRoyalJelly(state.queens[1]);
    }, 'keydown');

    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      if (e.__arcadeSide === 'P1' && !P1_KEYS.has(code)) return;
      if (e.__arcadeSide === 'P2' && !P2_KEYS.has(code)) return;
      held.delete(code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (e.__arcadeSide && e.__arcadeSide !== 'P1' && e.__arcadeSide !== 'P2') return;
      if (state && state.cardT > 0) state.cardT = Math.min(state.cardT, 0.2);
      if (!state || state.phase !== 'matchover' || state.overT < 0.4) return;
      const rect = view.canvas.getBoundingClientRect();
      const lx = (e.clientX - rect.left - VM.ox) / VM.s;
      const ly = (e.clientY - rect.top - VM.oy) / VM.s;
      const r = rematchRect;
      if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeVM();
    });

    computeVM();
    resetMatch();

    ctx.raf((dt) => {
      const clamped = Math.min(0.05, Math.max(0.001, dt));
      if (Math.abs(clamped - STEP) < 1e-6) {
        stepSim(STEP);
      } else {
        acc += clamped;
        let guard = 0;
        while (acc >= STEP - 1e-9 && guard++ < 4) {
          acc = Math.max(0, acc - STEP);
          stepSim(STEP);
        }
      }
      render();
    });

    const cleanup = () => { held.clear(); state = null; };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
