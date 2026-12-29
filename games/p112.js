// p112 - 菌丝帝国·孢子进化 (Mycelium Network War)
// Visual Style: 微距森林苔藓水彩 (Macro Forest Moss Watercolor)
// Palette: ['#18261a', '#354f34', '#dce6cc', '#4de0b8', '#f07148']

export default {
  id: 'p112',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      humus: '#172318',
      mossDeep: '#243825',
      mossMid: '#375435',
      mossLight: '#5c7c4e',
      parchment: '#ecf2df',
      ink: '#e7f0db',
      inkSoft: '#a7bc9b',
      p1: '#49e3b8',
      p1Cap: '#2bb893',
      p1Soft: 'rgba(73, 227, 184, 0.25)',
      p2: '#f2784b',
      p2Cap: '#c94f26',
      p2Soft: 'rgba(242, 120, 75, 0.25)',
      gold: '#f4c95d',
      toxic: '#c56cf0',
      speed: '#70d6ff',
      neutral: '#94a684',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';

    const DEFAULT_TARGET = 30;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (!cfg) return DEFAULT_TARGET;
      if (cfg.targetScore > 0) return cfg.targetScore;
      if (cfg.target > 0) return cfg.target;
      return DEFAULT_TARGET;
    }

    const FW = 1280;
    const FH = 720;
    const ROUND_TIME = 80;
    const STEP = 1 / 60;
    const MUTATIONS = ['harvester', 'turret', 'bridge'];
    const MUT_LABELS = { none: '', harvester: '采菌伞', turret: '毒孢塔', bridge: '疾行桥' };

    const VM = { ox: 0, oy: 0, s: 1 };
    function computeVM() {
      const s = Math.max(0.1, Math.min(W / FW, H / FH));
      VM.s = s;
      VM.ox = (W - FW * s) * 0.5;
      VM.oy = (H - FH * s) * 0.5;
    }
    const sm = (k, v, step = 16, reset = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, step, reset) : v);

    // Deterministic forest moss blotches & dappled canopy light
    const decoRng = createSeededRng(112404);
    const mossPatches = Array.from({ length: 34 }, () => ({
      x: 60 + decoRng() * (FW - 120),
      y: 90 + decoRng() * (FH - 150),
      rx: 48 + decoRng() * 110,
      ry: 32 + decoRng() * 75,
      rot: decoRng() * TAU,
      col: decoRng() > 0.5 ? 'rgba(59, 92, 54, 0.28)' : 'rgba(96, 128, 76, 0.16)',
    }));
    const sunDapples = Array.from({ length: 18 }, () => ({
      x: 80 + decoRng() * (FW - 160),
      y: 90 + decoRng() * (FH - 160),
      r: 22 + decoRng() * 54,
      a: 0.04 + decoRng() * 0.07,
    }));

    // 16 symmetric nutrient nodes across the forest floor
    const NODE_LAYOUT = [
      { x: 140, y: 372, rich: 1, home: 1 },
      { x: 1140, y: 372, rich: 1, home: 2 },
      { x: 265, y: 205, rich: 1 },
      { x: 1015, y: 539, rich: 1 },
      { x: 265, y: 539, rich: 1 },
      { x: 1015, y: 205, rich: 1 },
      { x: 430, y: 372, rich: 1 },
      { x: 850, y: 372, rich: 1 },
      { x: 465, y: 175, rich: 2 },
      { x: 815, y: 569, rich: 2 },
      { x: 465, y: 569, rich: 1 },
      { x: 815, y: 175, rich: 1 },
      { x: 640, y: 248, rich: 2 },
      { x: 640, y: 496, rich: 2 },
      { x: 640, y: 372, rich: 3 }, // Prime Amber Sap Core
      { x: 345, y: 372, rich: 0 }, // Tiny dew waypoint? Let's make symmetric 16th at center-top/bottom instead!
    ];
    // Replace 15th & 16th with exact point-symmetric pair around center
    NODE_LAYOUT[14] = { x: 565, y: 372, rich: 2 };
    NODE_LAYOUT[15] = { x: 715, y: 372, rich: 2 };

    const held = new Set();
    let state = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    function playCapture(isP1) {
      const f = isP1 ? 440 : 370;
      ctx.audio.playTone(f, 0.14, 'triangle', 0.18, f * 1.25);
      ctx.setTimeout(() => ctx.audio.playTone(f * 1.5, 0.16, 'sine', 0.14), 55);
    }
    function playMutate(kind) {
      const base = kind === 'harvester' ? 523 : kind === 'turret' ? 311 : 659;
      ctx.audio.playTone(base, 0.12, 'triangle', 0.17, base * 1.35);
      ctx.audio.playNoise(0.04, 0.08, 1200, 3800);
    }
    function playSporeShot() {
      ctx.audio.playTone(340, 0.09, 'sine', 0.1, 190);
    }
    function playBiomass(isP1) {
      ctx.audio.playTone(isP1 ? 660 : 554, 0.08, 'sine', 0.09, isP1 ? 880 : 740);
    }
    function playWin() {
      [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.22, 'triangle', 0.17), i * 80);
      });
    }

    function addParticle(x, y, col, n = 8, spd = 95, r = 3.5) {
      for (let i = 0; i < n; i++) {
        if (state.particles.length > 260) state.particles.shift();
        const a = Math.random() * TAU;
        const v = spd * (0.3 + Math.random() * 0.8);
        state.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.4 + Math.random() * 0.45, max: 0.85, col, r: r * (0.6 + Math.random() * 0.7),
        });
      }
    }

    function addCallout(text, x, y, col) {
      state.callouts.push({ text, x, y, col, life: 1.1, max: 1.1 });
      if (state.callouts.length > 14) state.callouts.shift();
    }

    function makeQueen(id) {
      const home = NODE_LAYOUT[id === 1 ? 0 : 1];
      return {
        id,
        color: id === 1 ? PAL.p1 : PAL.p2,
        x: home.x,
        y: home.y,
        vx: 0,
        vy: 0,
        heading: id === 1 ? 0 : Math.PI,
        spores: 30,
        score: 0,
        slowT: 0,
        mutCd: 0,
        pulse: 0,
        stats: { captured: 1, mutated: 0, shots: 0, harvested: 0 },
      };
    }

    function updateHud() {
      if (!state) return;
      const q1 = state.queens[0];
      const q2 = state.queens[1];
      ctx.setHudInfo(`P1 ${q1.score} : ${q2.score} P2 · 菌群目标${getTargetScore()} · ${Math.ceil(state.timeLeft)}s`);
    }

    function resetMatch() {
      held.clear();
      const nodes = NODE_LAYOUT.map((n, i) => ({
        id: i,
        x: n.x,
        y: n.y,
        rich: n.rich,
        home: n.home || 0,
        owner: n.home || 0,
        hp: n.home ? 100 : 0,
        growthOwner: n.home || 0,
        mutation: n.home ? 'harvester' : 'none',
        harvestT: 0,
        fireCd: 0.8 + (i % 4) * 0.3,
        wobble: i * 0.7,
      }));

      // Build organic proximity graph (edges <= 265 units)
      const edges = [];
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const d = dist(nodes[i].x, nodes[i].y, nodes[j].x, nodes[j].y);
          if (d <= 268) {
            edges.push({ a: i, b: j, len: d, bend: ((i * 7 + j * 13) % 11 - 5) * 4.5 });
          }
        }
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
        nodes,
        edges,
        queens: [makeQueen(1), makeQueen(2)],
        shots: [],
        orbs: [],
        particles: [],
        callouts: [],
      };

      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function getNeighbors(nodeId) {
      const out = [];
      for (const e of state.edges) {
        if (e.a === nodeId) out.push(state.nodes[e.b]);
        else if (e.b === nodeId) out.push(state.nodes[e.a]);
      }
      return out;
    }

    function isConnectedToOwner(nodeId, ownerId) {
      for (const nb of getNeighbors(nodeId)) {
        if (nb.owner === ownerId) return true;
      }
      return false;
    }

    function triggerMutate(q) {
      if (!state || state.phase !== 'play' || q.mutCd > 0) return;
      // Find nearest owned node within 82 logical units
      let best = null;
      let bestD = 84;
      for (const n of state.nodes) {
        if (n.owner !== q.id) continue;
        const d = dist(q.x, q.y, n.x, n.y);
        if (d < bestD) { bestD = d; best = n; }
      }
      if (!best) {
        // Not near owned node: spend 12 spores for an emergency spore-burst wave to weaken nearby enemy node!
        if (q.spores >= 12) {
          q.spores -= 12;
          q.mutCd = 0.55;
          q.pulse = 1;
          addParticle(q.x, q.y, q.color, 18, 180, 4);
          for (const n of state.nodes) {
            if (dist(q.x, q.y, n.x, n.y) < 135 && isConnectedToOwner(n.id, q.id)) {
              if (n.owner !== q.id) {
                if (n.owner === 0 && (n.growthOwner === 0 || n.growthOwner === q.id)) {
                  n.growthOwner = q.id;
                  n.hp = Math.min(100, n.hp + 38);
                } else {
                  n.hp = Math.max(0, n.hp - 36);
                }
              }
            }
          }
          addCallout('孢子爆发!', q.x, q.y - 26, q.color);
          playMutate('bridge');
        }
        return;
      }

      const cost = best.mutation === 'none' ? 14 : 10;
      if (q.spores < cost) {
        addCallout('孢子不足', best.x, best.y - 32, PAL.inkSoft);
        ctx.audio.playTone(180, 0.08, 'triangle', 0.1, 130);
        q.mutCd = 0.25;
        return;
      }
      q.spores -= cost;
      q.mutCd = 0.35;
      q.pulse = 1;
      const curIdx = MUTATIONS.indexOf(best.mutation);
      const nextMut = MUTATIONS[(curIdx + 1) % MUTATIONS.length];
      best.mutation = nextMut;
      q.stats.mutated++;
      addParticle(best.x, best.y, nextMut === 'harvester' ? PAL.gold : nextMut === 'turret' ? PAL.toxic : PAL.speed, 16, 130, 4);
      addCallout(`进化: ${MUT_LABELS[nextMut]}!`, best.x, best.y - 34, nextMut === 'harvester' ? PAL.gold : nextMut === 'turret' ? PAL.toxic : PAL.speed);
      playMutate(nextMut);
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
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 20);

      if (state.phase === 'matchover') {
        state.overT += h;
        updateVfx(h);
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      const target = getTargetScore();

      // 1. Move Queen Spores
      for (const q of state.queens) {
        q.mutCd = Math.max(0, q.mutCd - h);
        q.slowT = Math.max(0, q.slowT - h);
        q.pulse = Math.max(0, q.pulse - h * 3);
        q.spores = Math.min(99, q.spores + h * 3.8);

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

        // Speed Bridge aura check
        let speedMult = q.slowT > 0 ? 0.58 : 1.0;
        for (const n of state.nodes) {
          if (n.owner === q.id && n.mutation === 'bridge' && dist(q.x, q.y, n.x, n.y) < 165) {
            speedMult *= 1.55;
            break;
          }
        }
        const maxSpd = 290 * speedMult;
        const k = 1 - Math.exp(-12 * h);
        q.vx += (ix * maxSpd - q.vx) * k;
        q.vy += (iy * maxSpd - q.vy) * k;
        q.x = clamp(q.x + q.vx * h, 52, FW - 52);
        q.y = clamp(q.y + q.vy * h, 86, FH - 58);
        if (Math.hypot(q.vx, q.vy) > 18) q.heading = Math.atan2(q.vy, q.vx);
      }

      // 2. Hyphae growth, node capture, Harvester income, Turret shots, Bridge growth boost
      for (const n of state.nodes) {
        // Check if either Queen is channeling growth near this node (must be linked to her network!)
        for (const q of state.queens) {
          const d = dist(q.x, q.y, n.x, n.y);
          if (d < 92 && (n.owner === q.id || isConnectedToOwner(n.id, q.id))) {
            let bridgeBoost = 1.0;
            for (const nb of getNeighbors(n.id)) {
              if (nb.owner === q.id && nb.mutation === 'bridge') bridgeBoost += 0.45;
            }
            const growRate = 48 * bridgeBoost * h;
            if (n.owner === q.id) {
              n.hp = Math.min(100, n.hp + growRate * 0.7);
            } else if (n.owner === 0) {
              if (n.growthOwner === 0 || n.growthOwner === q.id) {
                n.growthOwner = q.id;
                n.hp += growRate;
                if (n.hp >= 100) {
                  n.hp = 100;
                  n.owner = q.id;
                  n.mutation = 'none';
                  q.spores = Math.min(99, q.spores + 10);
                  q.stats.captured++;
                  addParticle(n.x, n.y, q.color, 18, 140, 4.5);
                  addCallout('菌落占领!', n.x, n.y - 28, q.color);
                  playCapture(q.id === 1);
                }
              } else {
                n.hp -= growRate * 1.1;
                if (n.hp <= 0) { n.hp = 0; n.growthOwner = q.id; }
              }
            } else {
              // Attacking rival's colonized node!
              n.hp -= growRate * 0.85;
              if (n.hp <= 0) {
                n.owner = 0;
                n.mutation = 'none';
                n.growthOwner = q.id;
                n.hp = 12;
                state.shake = Math.max(state.shake, 4.5);
                addParticle(n.x, n.y, q.color, 16, 150, 4);
                addCallout('菌丝瓦解!', n.x, n.y - 28, PAL.gold);
                playCapture(q.id === 1);
              }
            }
          }
        }

        // Owned node passive abilities
        if (n.owner > 0) {
          const ownerQ = state.queens[n.owner - 1];
          const rivalQ = state.queens[n.owner === 1 ? 1 : 0];
          const isHarv = n.mutation === 'harvester';
          const harvestPeriod = isHarv ? (n.rich >= 2 ? 2.5 : 3.4) : (n.rich >= 2 ? 5.6 : 7.5);
          n.harvestT += h;
          if (n.harvestT >= harvestPeriod) {
            n.harvestT = 0;
            const pts = (isHarv ? 1 : 0) + (n.rich >= 2 ? 1 : (isHarv ? 0 : 1));
            ownerQ.score += pts;
            ownerQ.spores = Math.min(99, ownerQ.spores + (isHarv ? 9 : 4));
            ownerQ.stats.harvested += pts;
            // Launch glowing nutrient orb toward home cap
            const home = state.nodes[ownerQ.id === 1 ? 0 : 1];
            state.orbs.push({ x: n.x, y: n.y, tx: home.x, ty: home.y, t: 0, col: ownerQ.color });
            addCallout(`+${pts}`, n.x, n.y - 24, isHarv ? PAL.gold : ownerQ.color);
            playBiomass(ownerQ.id === 1);
            ctx.reportScore(Math.max(state.queens[0].score, state.queens[1].score));
            updateHud();
            if (ownerQ.score >= target) {
              finishMatch(ownerQ.id, `菌丝帝国率先达成 ${target} 生物量!`);
              return;
            }
          }

          // Toxic Spore Turret fires at nearby rival nodes or rival Queen!
          if (n.mutation === 'turret') {
            n.fireCd -= h;
            if (n.fireCd <= 0) {
              let tgt = null;
              let bestD = 300;
              // Prioritize rival Queen if in range
              if (dist(n.x, n.y, rivalQ.x, rivalQ.y) < 280) {
                tgt = { kind: 'queen', ref: rivalQ, x: rivalQ.x, y: rivalQ.y };
              } else {
                for (const en of state.nodes) {
                  if (en.owner === rivalQ.id) {
                    const dd = dist(n.x, n.y, en.x, en.y);
                    if (dd < bestD) { bestD = dd; tgt = { kind: 'node', ref: en, x: en.x, y: en.y }; }
                  }
                }
              }
              if (tgt) {
                n.fireCd = 1.65;
                ownerQ.stats.shots++;
                const ang = Math.atan2(tgt.y - n.y, tgt.x - n.x);
                state.shots.push({
                  owner: n.owner,
                  x: n.x, y: n.y,
                  vx: Math.cos(ang) * 265, vy: Math.sin(ang) * 265,
                  life: 1.35, col: PAL.toxic,
                });
                playSporeShot();
              } else {
                n.fireCd = 0.4;
              }
            }
          }
        }
      }

      // 3. Update Toxic Spore Projectiles
      for (let i = state.shots.length - 1; i >= 0; i--) {
        const sh = state.shots[i];
        sh.life -= h;
        sh.x += sh.vx * h;
        sh.y += sh.vy * h;
        let hit = false;
        const rivalQ = state.queens[sh.owner === 1 ? 1 : 0];
        if (dist(sh.x, sh.y, rivalQ.x, rivalQ.y) < 24) {
          rivalQ.slowT = 2.0;
          addParticle(sh.x, sh.y, PAL.toxic, 10, 110, 3.5);
          addCallout('毒孢减速!', rivalQ.x, rivalQ.y - 26, PAL.toxic);
          hit = true;
        }
        if (!hit) {
          for (const n of state.nodes) {
            if (n.owner === rivalQ.id && dist(sh.x, sh.y, n.x, n.y) < 26) {
              n.hp = Math.max(0, n.hp - 18);
              addParticle(sh.x, sh.y, PAL.toxic, 9, 100, 3.2);
              if (n.hp <= 0) {
                n.owner = 0;
                n.mutation = 'none';
                n.growthOwner = sh.owner;
                n.hp = 10;
                addCallout('毒蚀瓦解!', n.x, n.y - 26, PAL.toxic);
              }
              hit = true;
              break;
            }
          }
        }
        if (hit || sh.life <= 0) state.shots.splice(i, 1);
      }

      if (state.timeLeft <= 0) {
        const s1 = state.queens[0].score;
        const s2 = state.queens[1].score;
        if (s1 !== s2) finishMatch(s1 > s2 ? 1 : 2, '森林季终结 · 生物量领先!');
        else {
          const n1 = state.nodes.filter((x) => x.owner === 1).length;
          const n2 = state.nodes.filter((x) => x.owner === 2).length;
          finishMatch(n1 >= n2 ? 1 : 2, '同分结算 · 菌落数量胜出!');
        }
      }

      updateVfx(h);
    }

    function updateVfx(h) {
      for (let i = state.orbs.length - 1; i >= 0; i--) {
        state.orbs[i].t += h * 1.9;
        if (state.orbs[i].t >= 1) state.orbs.splice(i, 1);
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

    // ---- Rendering (Forest Moss Watercolor) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawMushroomCap(x, y, r, color, capColor, mutation, rich) {
      // Soft watercolor shadow
      c.fillStyle = 'rgba(10, 18, 11, 0.45)';
      c.beginPath(); c.ellipse(x + 3, y + 6, r * 1.05, r * 0.72, 0, 0, TAU); c.fill();

      // Base soil ring
      c.fillStyle = '#293d27';
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();

      // Cap dome
      c.fillStyle = capColor;
      c.beginPath(); c.arc(x, y, r * 0.88, 0, TAU); c.fill();
      c.strokeStyle = color;
      c.lineWidth = rich >= 2 ? 3 : 2;
      c.stroke();

      // Distinct watercolor icon per mutation
      if (mutation === 'harvester') {
        // Golden fluted gill rays
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + state.time * 0.4;
          c.beginPath();
          c.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
          c.lineTo(x + Math.cos(a) * (r * 0.74), y + Math.sin(a) * (r * 0.74));
          c.stroke();
        }
        c.fillStyle = PAL.gold;
        c.beginPath(); c.arc(x, y, 5.5, 0, TAU); c.fill();
      } else if (mutation === 'turret') {
        // Spotted purple toxic ring
        c.fillStyle = PAL.toxic;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU - state.time * 0.8;
          c.beginPath(); c.arc(x + Math.cos(a) * (r * 0.46), y + Math.sin(a) * (r * 0.46), 3.6, 0, TAU); c.fill();
        }
        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(x, y, 4, 0, TAU); c.fill();
      } else if (mutation === 'bridge') {
        // Glowing speed chevrons
        c.strokeStyle = PAL.speed;
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(x, y, r * 0.56, 0, TAU);
        c.stroke();
        c.beginPath();
        c.arc(x, y, r * 0.26, 0, TAU);
        c.stroke();
      } else {
        c.fillStyle = 'rgba(255,255,255,0.45)';
        c.beginPath(); c.arc(x - r * 0.25, y - r * 0.25, r * 0.2, 0, TAU); c.fill();
      }
    }

    function render() {
      c.save();
      c.fillStyle = PAL.humus;
      c.fillRect(0, 0, W, H);
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 61) * state.shake, Math.cos(state.time * 79) * state.shake);
      }

      // Layered watercolor moss floor
      const bgGrad = c.createRadialGradient(FW * 0.5, FH * 0.5, 60, FW * 0.5, FH * 0.5, FW * 0.65);
      bgGrad.addColorStop(0, '#273c26');
      bgGrad.addColorStop(1, '#131e14');
      c.fillStyle = bgGrad;
      c.fillRect(0, 0, FW, FH);

      for (const mp of mossPatches) {
        c.save();
        c.translate(mp.x, mp.y);
        c.rotate(mp.rot);
        c.fillStyle = mp.col;
        c.beginPath(); c.ellipse(0, 0, mp.rx, mp.ry, 0, 0, TAU); c.fill();
        c.restore();
      }
      for (const sd of sunDapples) {
        c.fillStyle = `rgba(244, 232, 178, ${sd.a})`;
        c.beginPath(); c.arc(sd.x, sd.y, sd.r, 0, TAU); c.fill();
      }

      // Organic Bézier Hyphae Connections
      for (const e of state.edges) {
        const a = state.nodes[e.a];
        const b = state.nodes[e.b];
        const mx = (a.x + b.x) * 0.5 - (b.y - a.y) / e.len * e.bend;
        const my = (a.y + b.y) * 0.5 + (b.x - a.x) / e.len * e.bend;

        const sameOwner = a.owner > 0 && a.owner === b.owner;
        const anyBridge = sameOwner && (a.mutation === 'bridge' || b.mutation === 'bridge');

        c.beginPath();
        c.moveTo(a.x, a.y);
        c.quadraticCurveTo(mx, my, b.x, b.y);
        if (sameOwner) {
          c.strokeStyle = a.owner === 1 ? PAL.p1 : PAL.p2;
          c.lineWidth = anyBridge ? 6.5 : 4.2;
          c.globalAlpha = anyBridge ? 0.92 : 0.72;
          c.stroke();
          // Fine white silk mycelium core
          c.strokeStyle = anyBridge ? PAL.speed : '#eefae8';
          c.lineWidth = 1.5;
          c.setLineDash([7, 9]);
          c.lineDashOffset = -state.time * (anyBridge ? 68 : 28);
          c.stroke();
          c.setLineDash([]);
        } else {
          c.strokeStyle = 'rgba(180, 206, 164, 0.16)';
          c.lineWidth = 2;
          c.setLineDash([4, 7]);
          c.stroke();
          c.setLineDash([]);
        }
        c.globalAlpha = 1;
      }

      // Speed bridge aura rings
      for (const n of state.nodes) {
        if (n.owner > 0 && n.mutation === 'bridge') {
          c.strokeStyle = 'rgba(112, 214, 255, 0.22)';
          c.lineWidth = 2;
          c.setLineDash([8, 8]);
          c.beginPath(); c.arc(n.x, n.y, 160, 0, TAU); c.stroke();
          c.setLineDash([]);
        }
      }

      // Nutrient Nodes & Mutated Caps
      for (const n of state.nodes) {
        const r = n.rich >= 2 ? 27 : 22;
        const bob = Math.sin(state.time * 2.4 + n.wobble) * 1.4;
        if (n.owner === 0) {
          c.fillStyle = n.rich >= 2 ? 'rgba(244, 201, 93, 0.22)' : 'rgba(148, 166, 132, 0.2)';
          c.beginPath(); c.arc(n.x, n.y + bob, r + 5, 0, TAU); c.fill();
          c.fillStyle = n.rich >= 2 ? '#705825' : '#3a4a35';
          c.beginPath(); c.arc(n.x, n.y + bob, r, 0, TAU); c.fill();
          c.strokeStyle = n.rich >= 2 ? PAL.gold : PAL.neutral;
          c.lineWidth = 2.2;
          c.stroke();
          if (n.hp > 0 && n.growthOwner > 0) {
            const gCol = n.growthOwner === 1 ? PAL.p1 : PAL.p2;
            c.strokeStyle = gCol;
            c.lineWidth = 4.5;
            c.beginPath();
            c.arc(n.x, n.y + bob, r + 4, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * (n.hp / 100));
            c.stroke();
          }
          if (n.rich >= 2) {
            c.fillStyle = PAL.gold;
            c.font = `900 13px ${FONT}`;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText('★2', n.x, n.y + bob + 1);
          }
        } else {
          const col = n.owner === 1 ? PAL.p1 : PAL.p2;
          const capCol = n.owner === 1 ? PAL.p1Cap : PAL.p2Cap;
          drawMushroomCap(n.x, n.y + bob, r, col, capCol, n.mutation, n.rich);
          // Integrity ring if damaged
          if (n.hp < 99) {
            c.strokeStyle = '#ffffff';
            c.lineWidth = 3;
            c.beginPath();
            c.arc(n.x, n.y + bob, r + 5, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * (n.hp / 100));
            c.stroke();
          }
          if (n.mutation !== 'none') {
            c.fillStyle = '#ffffff';
            c.font = `700 11px ${FONT}`;
            c.textAlign = 'center';
            c.fillText(MUT_LABELS[n.mutation], n.x, n.y + r + 15);
          }
        }
      }

      // Nutrient orbs flowing to home
      for (const orb of state.orbs) {
        const ox = lerp(orb.x, orb.tx, orb.t);
        const oy = lerp(orb.y, orb.ty, orb.t) - Math.sin(orb.t * Math.PI) * 28;
        c.fillStyle = PAL.gold;
        c.beginPath(); c.arc(ox, oy, 5, 0, TAU); c.fill();
        c.strokeStyle = orb.col;
        c.lineWidth = 2;
        c.stroke();
      }

      // Toxic spore projectiles (smoothNet for first 6)
      for (let i = 0; i < state.shots.length; i++) {
        const sh = state.shots[i];
        const sx = i < 6 ? sm(`shx${i}`, sh.x, 18, 220) : sh.x;
        const sy = i < 6 ? sm(`shy${i}`, sh.y, 18, 220) : sh.y;
        c.fillStyle = 'rgba(197, 108, 240, 0.35)';
        c.beginPath(); c.arc(sx, sy, 11, 0, TAU); c.fill();
        c.fillStyle = PAL.toxic;
        c.beginPath(); c.arc(sx, sy, 6, 0, TAU); c.fill();
      }

      // Queen Spores (wrapped in smoothNet!)
      for (const q of state.queens) {
        const qx = sm(q.id === 1 ? 'q1x' : 'q2x', q.x, 16, 200);
        const qy = sm(q.id === 1 ? 'q1y' : 'q2y', q.y, 16, 200);

        // Channeling tendrils to nearby nodes
        for (const n of state.nodes) {
          if (dist(qx, qy, n.x, n.y) < 96 && (n.owner === q.id || isConnectedToOwner(n.id, q.id))) {
            c.strokeStyle = q.color;
            c.globalAlpha = 0.55;
            c.lineWidth = 2.5;
            c.beginPath(); c.moveTo(qx, qy); c.lineTo(n.x, n.y); c.stroke();
            c.globalAlpha = 1;
          }
        }

        // Growth aura ring
        c.strokeStyle = q.color;
        c.globalAlpha = 0.25 + q.pulse * 0.45;
        c.lineWidth = 2;
        c.beginPath(); c.arc(qx, qy, 34 + q.pulse * 18, 0, TAU); c.stroke();
        c.globalAlpha = 1;

        // Watercolor Queen Spore body with trailing cilia
        c.save();
        c.translate(qx, qy);
        c.rotate(q.heading);
        c.strokeStyle = q.color;
        c.lineWidth = 2;
        for (let k = -1; k <= 1; k++) {
          const wave = Math.sin(state.time * 12 + k * 1.4) * 5;
          c.beginPath();
          c.moveTo(-10, k * 6);
          c.quadraticCurveTo(-20, k * 8 + wave, -28, k * 5 - wave);
          c.stroke();
        }
        c.fillStyle = q.slowT > 0 ? PAL.toxic : q.color;
        c.beginPath(); c.ellipse(0, 0, 15, 12, 0, 0, TAU); c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2.2;
        c.stroke();
        c.restore();

        c.fillStyle = '#101a11';
        c.font = `900 11px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${q.id}`, qx, qy + 0.5);
        // Spore gauge tiny bar beneath queen
        c.fillStyle = 'rgba(0,0,0,0.5)';
        c.fillRect(qx - 18, qy + 18, 36, 4);
        c.fillStyle = PAL.gold;
        c.fillRect(qx - 18, qy + 18, 36 * clamp(q.spores / 30, 0, 1), 4);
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
        c.font = `900 17px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = '#0e170f';
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 24);
        c.fillStyle = co.col;
        c.fillText(co.text, co.x, co.y - p * 24);
      }
      c.globalAlpha = 1;

      // Top HUD (leaves top-right clear)
      const q1 = state.queens[0], q2 = state.queens[1];
      c.fillStyle = 'rgba(18, 29, 19, 0.9)';
      rr(120, 12, 850, 54, 14);
      c.fill();
      c.strokeStyle = 'rgba(172, 206, 152, 0.35)';
      c.lineWidth = 1.5;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 20px ${FONT}`;
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText(`P1 ${q1.score}分 · 孢子${Math.floor(q1.spores)}`, 144, 39);

      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.fillText(`孢子${Math.floor(q2.spores)} · ${q2.score}分 P2`, 946, 39);

      c.textAlign = 'center';
      c.fillStyle = PAL.parchment;
      c.font = `900 19px ${FONT}`;
      c.fillText(`菌丝帝国 · ${Math.ceil(state.timeLeft)}s (目标${getTargetScore()})`, 545, 39);

      // Bottom control bar
      c.fillStyle = 'rgba(13, 21, 14, 0.88)';
      c.fillRect(0, FH - 34, FW, 34);
      c.fillStyle = PAL.inkSoft;
      c.font = `600 13.5px ${FONT}`;
      c.fillText('P1: WASD控母孢 · F/Space进化节点  ｜  P2: IJKL/方向键控母孢 · O/Enter进化  ｜  靠近相邻营养点生长菌丝，按进化切换 采菌伞 / 毒孢塔 / 疾行桥!', FW * 0.5, FH - 17);

      // Opening quick card
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.94);
        c.fillStyle = 'rgba(20, 34, 21, 0.95)';
        rr(FW * 0.5 - 290, 118, 580, 126, 14);
        c.fill();
        c.strokeStyle = PAL.p1;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.gold;
        c.font = `900 20px ${FONT}`;
        c.fillText('🍄 菌丝帝国·孢子进化', FW * 0.5, 146);
        c.fillStyle = PAL.parchment;
        c.font = `600 15px ${FONT}`;
        c.fillText('① 飞到己方相邻营养点旁自动蔓延菌丝，占领 ★2 琥珀核心收益翻倍', FW * 0.5, 178);
        c.fillText('② 在己方菌落按 F / O 消耗孢子进化：采菌伞(产分) → 毒孢塔(攻击) → 疾行桥(提速)', FW * 0.5, 204);
        c.fillText('③ 野外按 F / O 释放孢子爆发，急速瓦解对手前哨！', FW * 0.5, 228);
        c.globalAlpha = 1;
      }

      // Match over
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(12, 20, 13, ${0.72 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 550, ch = 340;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = '#1b2c1d';
        rr(cx0, cy0, cw, ch, 18);
        c.fill();
        c.strokeStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.lineWidth = 3;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = `900 32px ${FONT}`;
        c.fillText(`P${state.winner} 菌丝帝国统御林海!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.gold;
        c.font = `700 17px ${FONT}`;
        c.fillText(`${state.reason}  (${q1.score} : ${q2.score})`, FW * 0.5, cy0 + 84);

        const rows = [
          ['累计占领菌落', q1.stats.captured, q2.stats.captured],
          ['孢子进化次数', q1.stats.mutated, q2.stats.mutated],
          ['毒孢发射次数', q1.stats.shots, q2.stats.shots],
          ['最终生物量', q1.score, q2.score],
        ];
        rows.forEach((r, idx) => {
          const ry = cy0 + 130 + idx * 31;
          c.font = `600 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.inkSoft; c.fillText(r[0], cx0 + 75, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1; c.fillText(String(r[1]), cx0 + 335, ry);
          c.fillStyle = PAL.p2; c.fillText(String(r[2]), cx0 + 455, ry);
        });

        const bw = 205, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 70;
        c.fillStyle = PAL.gold;
        rr(bx, by, bw, bh, 12);
        c.fill();
        c.fillStyle = '#162417';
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
      if (code === 'KeyF' || code === 'Space') triggerMutate(state.queens[0]);
      else if (code === 'Enter' || code === 'KeyO') triggerMutate(state.queens[1]);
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

    const cleanup = () => {
      held.clear();
      state = null;
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
