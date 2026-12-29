// p049 (#157) 双人六角坍塌浮台 (2P Hex Fall-Guys Arena)
// Visual Style: 霓虹六边形浮空平台 (霓虹与幻彩) | Palette: ['#0f172a', '#38bdf8', '#f43f5e']

export default {
  id: 'p049',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const g = view.ctx;
    let W = view.w, H = view.h;

    const MAX_WINS = 3;
    const HEX_RINGS = 4; // 61 hex tiles per layer
    const COLLAPSE_TIME = 0.6;
    const LAYERS = [
      { name: '底层 L1', fill: '#f43f5e', dark: '#881337', edge: '#fda4af', glow: 'rgba(244,63,94,0.45)', yOff: 38, scale: 0.90 },
      { name: '中层 L2', fill: '#a855f7', dark: '#581c87', edge: '#e9d5ff', glow: 'rgba(168,85,247,0.45)', yOff: 0, scale: 0.95 },
      { name: '顶层 L3', fill: '#38bdf8', dark: '#0c4a6e', edge: '#bae6fd', glow: 'rgba(56,189,248,0.50)', yOff: -38, scale: 1.00 },
    ];

    const keys = new Set();
    let hexR = 24;
    let cx = W / 2, cy = H / 2;
    let phase = 'ready'; // 'ready' | 'playing' | 'roundEnd' | 'matchEnd'
    let roundNum = 1;
    let roundTimer = 0;
    let stateTimer = 0;
    let hitstop = 0;
    let shake = 0;
    let bannerText = '';
    let bannerSub = '';
    let bannerColor = '#38bdf8';
    let matchWinner = 0;
    let scores = [0, 0];
    let totalShattered = 0;
    let tiles = [[], [], []];
    let particles = [];
    let floaters = [];
    let bgStars = [];
    let players = [];

    function initStars() {
      bgStars = [];
      for (let i = 0; i < 65; i++) {
        bgStars.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.8 + Math.random() * 1.8,
          sp: 0.015 + Math.random() * 0.04,
          hue: i % 3 === 0 ? '#38bdf8' : (i % 3 === 1 ? '#f43f5e' : '#a855f7'),
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    function updateLayout() {
      cx = W * 0.5;
      cy = H * 0.54;
      const minDim = Math.min(W * 0.78, H * 0.76);
      hexR = clamp(minDim / 15.2, 14, 29);
    }

    function axialToWorld(q, r) {
      const s3 = Math.sqrt(3);
      return {
        x: s3 * (q + r * 0.5),
        y: 1.5 * r,
      };
    }

    function worldToScreen(wx, wy, layerIdx, z = 0) {
      const L = LAYERS[layerIdx];
      const sc = hexR * L.scale;
      const sx = cx + wx * sc;
      const sy = cy + L.yOff * (hexR / 24) + wy * sc * 0.72 - z * (hexR / 24);
      return { x: sx, y: sy, sc };
    }

    function buildLayers() {
      tiles = [[], [], []];
      for (let l = 0; l < 3; l++) {
        for (let q = -HEX_RINGS; q <= HEX_RINGS; q++) {
          const r1 = Math.max(-HEX_RINGS, -q - HEX_RINGS);
          const r2 = Math.min(HEX_RINGS, -q + HEX_RINGS);
          for (let r = r1; r <= r2; r++) {
            const p = axialToWorld(q, r);
            tiles[l].push({
              q, r, wx: p.x, wy: p.y, layer: l,
              state: 0, // 0=solid, 1=cracking, 2=falling/gone
              timer: COLLAPSE_TIME,
              fallT: 0,
              owner: -1,
              pulse: Math.random() * Math.PI * 2,
            });
          }
        }
        tiles[l].sort((a, b) => a.wy - b.wy);
      }
    }

    function makePlayer(id) {
      const isP1 = id === 0;
      const start = axialToWorld(isP1 ? -2 : 2, 0);
      return {
        id,
        name: isP1 ? 'P1' : 'P2',
        color: isP1 ? '#38bdf8' : '#f43f5e',
        accent: isP1 ? '#e0f2fe' : '#ffe4e6',
        wx: start.x,
        wy: start.y,
        vx: 0,
        vy: 0,
        z: 0,
        vz: 0,
        layer: 2,
        alive: true,
        fallOutT: 0,
        facingX: isP1 ? 1 : -1,
        facingY: 0,
        coyote: 0.12,
        jumpBuf: 0,
        jumpCd: 0,
        squash: 0,
        walkPhase: 0,
        bumpCd: 0,
        hops: 0,
        deathTime: 0,
      };
    }

    function spawnParticles(x, y, color, count = 10, speed = 150, life = 0.5) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 25,
          r: 2 + Math.random() * 3.5,
          color,
          life,
          maxLife: life,
          gravity: 220,
        });
      }
    }

    function addFloater(x, y, text, color = '#ffffff') {
      floaters.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
    }

    function startRound(isFirst = false) {
      buildLayers();
      players = [makePlayer(0), makePlayer(1)];
      particles = [];
      floaters = [];
      roundTimer = 0;
      hitstop = 0;
      shake = 0;
      if (isFirst) {
        phase = 'ready';
        stateTimer = 1.35;
        bannerText = '六角坍塌浮台';
        bannerSub = '踩过0.6秒崩落 · 抢3胜！';
        bannerColor = '#38bdf8';
      } else {
        phase = 'ready';
        stateTimer = 1.05;
        bannerText = `第 ${roundNum} 回合`;
        bannerSub = `比分 P1 ${scores[0]} : ${scores[1]} P2`;
        bannerColor = '#facc15';
      }
      ctx.audio.sfx('click', 'default');
      updateHud();
    }

    function resetMatch() {
      scores = [0, 0];
      roundNum = 1;
      totalShattered = 0;
      matchWinner = 0;
      ctx.reportState('playing');
      startRound(true);
    }

    function updateHud() {
      const rem = tiles.map((arr) => arr.filter((t) => t.state < 2).length);
      ctx.setHudInfo(`P1 ${scores[0]} : ${scores[1]} P2 ｜ 剩余地砖 顶${rem[2]} 中${rem[1]} 底${rem[0]}`);
    }

    function findSupportingTile(wx, wy, layerIdx) {
      const arr = tiles[layerIdx];
      let best = null;
      let bestD = 0.96; // hex center-to-center is sqrt(3)≈1.732; forgiving foot radius
      for (let i = 0; i < arr.length; i++) {
        const t = arr[i];
        if (t.state === 2) continue;
        const d = Math.hypot(wx - t.wx, wy - t.wy);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      return best;
    }

    function triggerJump(p) {
      p.jumpBuf = 0.13;
    }

    function executeJump(p) {
      p.vz = 345;
      p.z = Math.max(p.z, 2);
      p.coyote = 0;
      p.jumpBuf = 0;
      p.jumpCd = 0.16;
      p.squash = 0.38;
      p.hops++;
      // Small forward momentum boost
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 0.3) {
        p.vx *= 1.16;
        p.vy *= 1.16;
      }
      const pos = worldToScreen(p.wx, p.wy, p.layer, 0);
      spawnParticles(pos.x, pos.y + 4, p.color, 7, 110, 0.34);
      ctx.audio.playTone(p.id === 0 ? 310 : 350, 0.12, 'sine', 0.24, p.id === 0 ? 640 : 720);
    }

    function onKeyDown(e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const fresh = !keys.has(e.code);
      keys.add(e.code);

      if (phase === 'matchEnd' && fresh && (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space')) {
        resetMatch();
        return;
      }
      if (phase === 'playing' && fresh) {
        if (e.code === 'KeyF' && players[0]?.alive) triggerJump(players[0]);
        if (e.code === 'Enter' && players[1]?.alive) triggerJump(players[1]);
      }
    }

    function onKeyUp(e) {
      keys.delete(e.code);
    }

    ctx.onKey(onKeyDown, 'keydown');
    ctx.onKey(onKeyUp, 'keyup');

    const onPointerDown = () => {
      if (phase === 'matchEnd') resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      updateLayout();
    });

    function updatePlayer(p, dt) {
      if (!p.alive) {
        p.fallOutT += dt;
        p.z -= (320 + p.fallOutT * 420) * dt;
        return;
      }

      let ix = 0, iy = 0;
      if (p.id === 0) {
        if (keys.has('KeyA')) ix -= 1;
        if (keys.has('KeyD')) ix += 1;
        if (keys.has('KeyW')) iy -= 1;
        if (keys.has('KeyS')) iy += 1;
      } else {
        if (keys.has('ArrowLeft')) ix -= 1;
        if (keys.has('ArrowRight')) ix += 1;
        if (keys.has('ArrowUp')) iy -= 1;
        if (keys.has('ArrowDown')) iy += 1;
      }

      const mag = Math.hypot(ix, iy);
      if (mag > 0) {
        ix /= mag;
        iy /= mag;
        p.facingX = ix;
        p.facingY = iy;
      }

      const airFactor = p.z > 2 ? 0.68 : 1.0;
      const maxSpeed = 5.15;
      const accel = 25.0 * airFactor;
      const drag = p.z > 2 ? 2.4 : 7.8;

      if (mag > 0) {
        p.vx += ix * accel * dt;
        p.vy += iy * accel * dt;
      } else {
        p.vx *= Math.max(0, 1 - drag * dt);
        p.vy *= Math.max(0, 1 - drag * dt);
      }

      const curSp = Math.hypot(p.vx, p.vy);
      if (curSp > maxSpeed) {
        const s = maxSpeed / curSp;
        p.vx *= s;
        p.vy *= s;
      }

      p.wx += p.vx * dt;
      p.wy += p.vy * dt;

      // Soft outer arena leash so you can't drift off-screen horizontally
      const radial = Math.hypot(p.wx, p.wy);
      const maxRad = (HEX_RINGS + 1.45) * 1.732;
      if (radial > maxRad) {
        p.wx = (p.wx / radial) * maxRad;
        p.wy = (p.wy / radial) * maxRad;
      }

      p.jumpBuf = Math.max(0, p.jumpBuf - dt);
      p.jumpCd = Math.max(0, p.jumpCd - dt);
      p.bumpCd = Math.max(0, p.bumpCd - dt);
      p.squash = lerp(p.squash, 0, clamp(dt * 12, 0, 1));

      if (curSp > 0.35 && p.z <= 2) {
        p.walkPhase += dt * (7 + curSp * 2.1);
      }

      const tile = findSupportingTile(p.wx, p.wy, p.layer);
      const wasAir = p.z > 2;

      // Vertical physics
      if (p.z > 0 || p.vz > 0) {
        p.z += p.vz * dt;
        p.vz -= 1060 * dt;
        if (p.z <= 0) {
          if (tile) {
            p.z = 0;
            p.vz = 0;
            p.coyote = 0.11;
            if (wasAir) {
              p.squash = -0.34;
              const lp = worldToScreen(p.wx, p.wy, p.layer, 0);
              spawnParticles(lp.x, lp.y + 4, LAYERS[p.layer].edge, 5, 80, 0.28);
              ctx.audio.playTone(190, 0.06, 'triangle', 0.16, 110);
            }
          } else {
            // Fell through gap!
            handleLayerDrop(p);
          }
        }
      } else {
        if (tile) {
          p.coyote = 0.11;
          if (tile.state === 0) {
            tile.state = 1;
            tile.timer = COLLAPSE_TIME;
            tile.owner = p.id;
            const tp = worldToScreen(tile.wx, tile.wy, tile.layer, 0);
            spawnParticles(tp.x, tp.y, LAYERS[tile.layer].edge, 4, 70, 0.25);
            ctx.audio.playTone(420 + tile.layer * 110, 0.055, 'triangle', 0.13, 300 + tile.layer * 90);
          }
        } else {
          p.coyote = Math.max(0, p.coyote - dt);
          if (p.coyote <= 0 && p.jumpBuf <= 0) {
            handleLayerDrop(p);
          }
        }
      }

      if (p.jumpBuf > 0 && p.coyote > 0 && p.jumpCd <= 0) {
        executeJump(p);
      }
    }

    function handleLayerDrop(p) {
      if (p.layer > 0) {
        p.layer -= 1;
        p.z = 105;
        p.vz = -95;
        p.coyote = 0;
        const sp = worldToScreen(p.wx, p.wy, p.layer, p.z);
        addFloater(sp.x, sp.y - 16, `坠入 ${LAYERS[p.layer].name}!`, LAYERS[p.layer].edge);
        ctx.audio.playTone(460, 0.22, 'sine', 0.22, 160);
        shake = Math.max(shake, 4.5);
      } else {
        p.alive = false;
        p.deathTime = roundTimer;
        p.fallOutT = 0;
        hitstop = 0.11;
        shake = 13;
        const sp = worldToScreen(p.wx, p.wy, 0, 0);
        spawnParticles(sp.x, sp.y, p.color, 28, 250, 0.78);
        spawnParticles(sp.x, sp.y, '#ffffff', 12, 180, 0.55);
        addFloater(sp.x, sp.y - 20, `${p.name} 跌入虚空!`, p.color);
        ctx.audio.sfx('explosion');
      }
    }

    function handlePlayerBump() {
      const a = players[0], b = players[1];
      if (!a.alive || !b.alive) return;
      if (a.layer !== b.layer || Math.abs(a.z - b.z) > 26) return;
      if (a.bumpCd > 0 || b.bumpCd > 0) return;
      const dx = b.wx - a.wx;
      const dy = b.wy - a.wy;
      const d = Math.hypot(dx, dy);
      const minD = 1.08;
      if (d > 0.001 && d < minD) {
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (minD - d) * 0.52;
        a.wx -= nx * overlap;
        a.wy -= ny * overlap;
        b.wx += nx * overlap;
        b.wy += ny * overlap;

        const knock = 4.6;
        a.vx = -nx * knock;
        a.vy = -ny * knock;
        b.vx = nx * knock;
        b.vy = ny * knock;
        a.bumpCd = 0.24;
        b.bumpCd = 0.24;
        a.squash = -0.28;
        b.squash = -0.28;
        shake = Math.max(shake, 5.5);

        const mid = worldToScreen((a.wx + b.wx) * 0.5, (a.wy + b.wy) * 0.5, a.layer, (a.z + b.z) * 0.5);
        spawnParticles(mid.x, mid.y - 10, '#facc15', 12, 175, 0.42);
        addFloater(mid.x, mid.y - 26, '弹撞!', '#facc15');
        ctx.audio.playTone(260, 0.1, 'triangle', 0.3, 520);
      }
    }

    function updateTiles(dt) {
      let changed = false;
      for (let l = 0; l < 3; l++) {
        const arr = tiles[l];
        for (let i = 0; i < arr.length; i++) {
          const t = arr[i];
          if (t.state === 1) {
            t.timer -= dt;
            if (t.timer <= 0) {
              t.state = 2;
              t.fallT = 0;
              totalShattered++;
              changed = true;
              const p = worldToScreen(t.wx, t.wy, l, 0);
              spawnParticles(p.x, p.y, LAYERS[l].fill, 7, 115, 0.44);
              ctx.audio.playTone(260 + l * 85, 0.075, 'sawtooth', 0.1, 120);
            }
          } else if (t.state === 2 && t.fallT < 1) {
            t.fallT = Math.min(1, t.fallT + dt * 2.2);
          }
        }
      }
      if (changed) updateHud();
    }

    function checkRoundResult() {
      const a = players[0], b = players[1];
      if (a.alive && b.alive) return;
      // Wait a tiny grace window (0.14s) in case both fell at the exact same instant
      const deadP = !a.alive ? a : b;
      const otherP = !a.alive ? b : a;
      if (otherP.alive && deadP.fallOutT < 0.14) return;

      phase = 'roundEnd';
      stateTimer = 1.85;
      if (!a.alive && !b.alive) {
        bannerText = '双双坠落 · 平局!';
        bannerSub = '无人得分，马上重开本轮';
        bannerColor = '#facc15';
        ctx.audio.sfx('lose');
      } else {
        const winIdx = a.alive ? 0 : 1;
        scores[winIdx]++;
        bannerText = `${players[winIdx].name} 存活胜利!`;
        bannerColor = players[winIdx].color;
        if (scores[winIdx] >= MAX_WINS) {
          phase = 'matchEnd';
          matchWinner = winIdx;
          bannerText = `${players[winIdx].name} 夺得六角王冠!`;
          bannerSub = `最终比分 ${scores[0]} : ${scores[1]} ｜ 崩落 ${totalShattered} 块地砖`;
          ctx.reportScore(scores[winIdx] * 100 + totalShattered);
          ctx.reportState('won');
          ctx.audio.sfx('win');
        } else {
          bannerSub = `当前比分 P1 ${scores[0]} : ${scores[1]} P2（抢${MAX_WINS}胜）`;
          roundNum++;
          ctx.audio.sfx('score');
        }
      }
      updateHud();
    }

    function update(dt) {
      for (let i = 0; i < bgStars.length; i++) {
        bgStars[i].y -= bgStars[i].sp * dt;
        if (bgStars[i].y < -0.02) {
          bgStars[i].y = 1.02;
          bgStars[i].x = Math.random();
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
      }

      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.life -= dt;
        f.y -= 36 * dt;
        if (f.life <= 0) floaters.splice(i, 1);
      }

      shake = Math.max(0, shake - dt * 28);

      if (hitstop > 0) {
        hitstop -= dt;
        return;
      }

      if (phase === 'ready') {
        stateTimer -= dt;
        if (stateTimer <= 0) {
          phase = 'playing';
          ctx.audio.sfx('bell');
        }
        return;
      }

      if (phase === 'roundEnd') {
        updateTiles(dt);
        for (const p of players) {
          if (!p.alive) {
            p.fallOutT += dt;
            p.z -= 420 * dt;
          }
        }
        stateTimer -= dt;
        if (stateTimer <= 0) startRound(false);
        return;
      }

      if (phase === 'matchEnd') {
        updateTiles(dt);
        return;
      }

      roundTimer += dt;
      updatePlayer(players[0], dt);
      updatePlayer(players[1], dt);
      handlePlayerBump();
      updateTiles(dt);
      checkRoundResult();
    }

    function drawHexPath(x, y, rad, squashY = 0.72) {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 180) * (60 * i - 30);
        const px = x + Math.cos(ang) * rad;
        const py = y + Math.sin(ang) * rad * squashY;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
    }

    function drawBackground(t) {
      const bg = g.createRadialGradient(cx, cy, 30, cx, cy, Math.max(W, H) * 0.78);
      bg.addColorStop(0, '#172554');
      bg.addColorStop(0.55, '#0f172a');
      bg.addColorStop(1, '#040712');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Abyss neon perspective rings
      g.save();
      for (let i = 1; i <= 4; i++) {
        const pulse = Math.sin(t * 1.4 - i * 0.7) * 0.04;
        g.strokeStyle = i % 2 === 0 ? `rgba(56,189,248,${0.12 + pulse})` : `rgba(244,63,94,${0.10 + pulse})`;
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(cx, cy + 44 * (hexR / 24), hexR * (2.6 + i * 2.2), hexR * (2.6 + i * 2.2) * 0.68, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();

      // Rising neon plasma motes
      for (let i = 0; i < bgStars.length; i++) {
        const s = bgStars[i];
        const a = 0.25 + 0.35 * Math.sin(t * 2.5 + s.phase);
        g.fillStyle = s.hue;
        g.globalAlpha = a;
        g.beginPath();
        g.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    function drawTile(tile, lIdx, alpha, ghostOnly, t) {
      const L = LAYERS[lIdx];
      let dropZ = 0;
      let tileAlpha = alpha;
      let jx = 0, jy = 0;

      if (tile.state === 2) {
        if (tile.fallT >= 1) return;
        dropZ = -tile.fallT * tile.fallT * 150;
        tileAlpha *= (1 - tile.fallT);
      } else if (tile.state === 1) {
        const urgency = 1 - clamp(tile.timer / COLLAPSE_TIME, 0, 1);
        jx = Math.sin(t * 79 + tile.q * 5.3 + tile.r * 9.1) * 1.75 * urgency;
        jy = Math.cos(t * 91 + tile.q * 7.7 - tile.r * 4.3) * 1.25 * urgency;
      }

      const p = worldToScreen(tile.wx, tile.wy, lIdx, dropZ);
      const rad = p.sc * 0.94;
      const depth = Math.max(4, p.sc * 0.26);
      const x = p.x + jx;
      const y = p.y + jy;

      g.save();
      g.globalAlpha = tileAlpha;

      if (ghostOnly) {
        drawHexPath(x, y, rad);
        g.strokeStyle = L.edge;
        g.lineWidth = 1;
        g.stroke();
        g.restore();
        return;
      }

      // 3D extruded prism base
      drawHexPath(x, y + depth, rad);
      g.fillStyle = tile.state === 1 ? '#78350f' : L.dark;
      g.fill();

      // Top face
      drawHexPath(x, y, rad);
      if (tile.state === 1) {
        const frac = clamp(tile.timer / COLLAPSE_TIME, 0, 1);
        const blink = Math.sin(t * 42) > 0;
        g.fillStyle = blink ? '#fde047' : '#fb923c';
        g.fill();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 2;
        g.stroke();
        // Shrinking collapse ring
        drawHexPath(x, y, rad * Math.max(0.15, frac * 0.85));
        g.strokeStyle = 'rgba(255,255,255,0.85)';
        g.lineWidth = 1.6;
        g.stroke();
      } else {
        g.fillStyle = L.fill;
        g.fill();
        // Specular bevel highlight
        g.strokeStyle = L.edge;
        g.lineWidth = 1.4;
        g.stroke();
        drawHexPath(x, y, rad * 0.68);
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = 1;
        g.stroke();
      }

      g.restore();
    }

    function drawBean(p, t, dimmed = false) {
      const kPre = p.id === 0 ? 'p1' : 'p2';
      const swx = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', p.wx, 0.36, 3.6) : p.wx;
      const swy = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', p.wy, 0.36, 3.6) : p.wy;
      const ground = worldToScreen(swx, swy, p.layer, 0);
      const body = worldToScreen(swx, swy, p.layer, p.z);
      const sc = clamp(hexR / 22, 0.72, 1.25);

      g.save();
      if (dimmed) g.globalAlpha = 0.55;

      // Ground shadow when tile exists beneath
      const hasTile = !!findSupportingTile(p.wx, p.wy, p.layer);
      if (hasTile && p.alive) {
        const shScale = clamp(1 - p.z / 210, 0.35, 1);
        g.fillStyle = 'rgba(2, 6, 23, 0.55)';
        g.beginPath();
        g.ellipse(ground.x, ground.y + 3 * sc, 12 * sc * shScale, 7 * sc * shScale, 0, 0, Math.PI * 2);
        g.fill();
      }

      // Bean body with squash & stretch
      const sx = 1 - p.squash * 0.35;
      const sy = 1 + p.squash * 0.35;
      const bob = p.z <= 2 ? Math.abs(Math.sin(p.walkPhase)) * 3.2 * sc : 0;

      g.translate(body.x, body.y - 10 * sc - bob);
      g.scale(sx, sy);

      // Neon aura glow
      g.shadowColor = p.color;
      g.shadowBlur = 14;

      // Feet
      const footOff = Math.sin(p.walkPhase) * 4 * sc;
      g.fillStyle = '#0f172a';
      g.beginPath();
      g.ellipse(-5 * sc, 11 * sc + (p.z > 2 ? 2 : footOff * 0.4), 4.2 * sc, 3 * sc, 0, 0, Math.PI * 2);
      g.ellipse(5 * sc, 11 * sc - (p.z > 2 ? 2 : footOff * 0.4), 4.2 * sc, 3 * sc, 0, 0, Math.PI * 2);
      g.fill();

      // Capsule body
      const grad = g.createLinearGradient(-10 * sc, -16 * sc, 10 * sc, 12 * sc);
      grad.addColorStop(0, p.accent);
      grad.addColorStop(0.32, p.color);
      grad.addColorStop(1, p.id === 0 ? '#0284c7' : '#be123c');
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(-11 * sc, -16 * sc, 22 * sc, 26 * sc, 11 * sc);
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#ffffff';
      g.stroke();

      g.shadowBlur = 0;

      // Cute visor face
      const vx = clamp(p.facingX * 3.5 * sc, -3.5 * sc, 3.5 * sc);
      const vy = clamp(p.facingY * 2 * sc, -2 * sc, 2 * sc);
      g.fillStyle = '#0f172a';
      g.beginPath();
      g.roundRect(-7 * sc + vx, -9 * sc + vy, 14 * sc, 8 * sc, 4 * sc);
      g.fill();

      // Bright eyes
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(-3 * sc + vx, -5 * sc + vy, 1.9 * sc, 0, Math.PI * 2);
      g.arc(3 * sc + vx, -5 * sc + vy, 1.9 * sc, 0, Math.PI * 2);
      g.fill();

      // Player tag pill above head
      g.font = `bold ${Math.round(11 * sc)}px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.fillStyle = p.color;
      g.fillText(p.name, 0, -21 * sc);

      // Crown for current leader
      if (scores[p.id] > scores[1 - p.id]) {
        g.fillStyle = '#facc15';
        g.beginPath();
        g.moveTo(-6 * sc, -30 * sc);
        g.lineTo(-4 * sc, -36 * sc);
        g.lineTo(0, -32 * sc);
        g.lineTo(4 * sc, -36 * sc);
        g.lineTo(6 * sc, -30 * sc);
        g.closePath();
        g.fill();
      }

      g.restore();
    }

    function drawHUD() {
      // Top neon scoreboard bar
      const barW = Math.min(470, W - 24);
      const bx = (W - barW) * 0.5;
      const by = 10;

      g.save();
      g.fillStyle = 'rgba(15, 23, 42, 0.84)';
      g.strokeStyle = 'rgba(56, 189, 248, 0.4)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(bx, by, barW, 46, 12);
      g.fill();
      g.stroke();

      // P1 side
      g.textAlign = 'left';
      g.font = 'bold 15px system-ui, sans-serif';
      g.fillStyle = '#38bdf8';
      g.fillText('P1 霓虹蓝', bx + 14, by + 21);
      for (let i = 0; i < MAX_WINS; i++) {
        g.fillStyle = i < scores[0] ? '#38bdf8' : 'rgba(148,163,184,0.28)';
        g.beginPath();
        g.arc(bx + 22 + i * 18, by + 35, 5.5, 0, Math.PI * 2);
        g.fill();
      }

      // Center round/timer
      g.textAlign = 'center';
      g.fillStyle = '#f8fafc';
      g.font = 'bold 14px system-ui, sans-serif';
      g.fillText(`第 ${roundNum} 局 · 抢${MAX_WINS}胜`, W * 0.5, by + 20);
      g.fillStyle = '#94a3b8';
      g.font = '600 12px monospace';
      g.fillText(`${roundTimer.toFixed(1)}s`, W * 0.5, by + 37);

      // P2 side
      g.textAlign = 'right';
      g.font = 'bold 15px system-ui, sans-serif';
      g.fillStyle = '#f43f5e';
      g.fillText('霓虹红 P2', bx + barW - 14, by + 21);
      for (let i = 0; i < MAX_WINS; i++) {
        g.fillStyle = i < scores[1] ? '#f43f5e' : 'rgba(148,163,184,0.28)';
        g.beginPath();
        g.arc(bx + barW - 22 - i * 18, by + 35, 5.5, 0, Math.PI * 2);
        g.fill();
      }

      // Side Layer Altitude Mini-Tower (right margin if wide enough)
      if (W >= 540) {
        const tx = W - 82;
        const ty = H * 0.5 - 52;
        g.fillStyle = 'rgba(15, 23, 42, 0.72)';
        g.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        g.beginPath();
        g.roundRect(tx, ty, 70, 104, 10);
        g.fill();
        g.stroke();

        for (let l = 2; l >= 0; l--) {
          const rowY = ty + 14 + (2 - l) * 30;
          const cnt = tiles[l].filter((t) => t.state < 2).length;
          g.fillStyle = LAYERS[l].fill;
          g.globalAlpha = 0.25;
          g.beginPath();
          g.roundRect(tx + 7, rowY, 56, 22, 5);
          g.fill();
          g.globalAlpha = 1;
          g.strokeStyle = LAYERS[l].fill;
          g.lineWidth = 1;
          g.stroke();

          g.textAlign = 'left';
          g.font = 'bold 11px system-ui, sans-serif';
          g.fillStyle = '#e2e8f0';
          g.fillText(`L${l + 1}:${cnt}`, tx + 11, rowY + 15);

          // Dots showing which players are on this layer
          players.forEach((pl, idx) => {
            if (pl.alive && pl.layer === l) {
              g.fillStyle = pl.color;
              g.beginPath();
              g.arc(tx + 49 + idx * 9, rowY + 11, 3.8, 0, Math.PI * 2);
              g.fill();
            }
          });
        }
      }

      // Bottom control legend
      g.textAlign = 'center';
      g.font = '600 12px system-ui, sans-serif';
      g.fillStyle = 'rgba(226, 232, 240, 0.78)';
      g.fillText('P1: WASD 移动 + F 小跳   ｜   P2: IJKL 移动 + O/回车 小跳', W * 0.5, H - 12);
      g.restore();
    }

    function drawOverlays() {
      if (phase === 'playing') return;
      g.save();
      const boxW = Math.min(430, W - 32);
      const boxH = phase === 'matchEnd' ? 164 : 112;
      const bx = (W - boxW) * 0.5;
      const by = (H - boxH) * 0.5;

      g.fillStyle = 'rgba(15, 23, 42, 0.90)';
      g.strokeStyle = bannerColor;
      g.lineWidth = 2.5;
      g.shadowColor = bannerColor;
      g.shadowBlur = 24;
      g.beginPath();
      g.roundRect(bx, by, boxW, boxH, 16);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;

      g.textAlign = 'center';
      g.fillStyle = bannerColor;
      g.font = '900 28px system-ui, sans-serif';
      g.fillText(bannerText, W * 0.5, by + 48);

      g.fillStyle = '#e2e8f0';
      g.font = '600 15px system-ui, sans-serif';
      g.fillText(bannerSub, W * 0.5, by + 82);

      if (phase === 'matchEnd') {
        g.fillStyle = '#facc15';
        g.font = 'bold 14px system-ui, sans-serif';
        g.fillText('按 F / O / 回车 / 空格 或 点击屏幕 立刻再来一局!', W * 0.5, by + 126);
        g.fillStyle = '#94a3b8';
        g.font = '12px system-ui, sans-serif';
        g.fillText(`小跳次数: P1 ${players[0].hops}次 · P2 ${players[1].hops}次`, W * 0.5, by + 148);
      }
      g.restore();
    }

    function render(t) {
      if (ctx.isHeadlessFastForward?.()) return;
      g.save();
      if (shake > 0.2) {
        g.translate(Math.sin(t * 97) * 0.5 * shake, Math.cos(t * 131) * 0.5 * shake);
      }

      drawBackground(t);

      // Highest layer currently occupied by an alive player
      let highestActiveLayer = -1;
      for (const p of players) {
        if (p.alive) highestActiveLayer = Math.max(highestActiveLayer, p.layer);
      }

      // Draw layers bottom -> top, interleaving players on their respective layer!
      for (let l = 0; l < 3; l++) {
        const hasPlayerHere = players.some((p) => p.alive && p.layer === l);
        const aboveEveryone = highestActiveLayer >= 0 && l > highestActiveLayer;
        const alpha = aboveEveryone ? 0.16 : (hasPlayerHere ? 0.98 : (l < highestActiveLayer ? 0.48 : 0.85));

        // Sort tiles back-to-front by wy for crisp 2.5D overlap
        const sorted = tiles[l];
        for (let i = 0; i < sorted.length; i++) {
          drawTile(sorted[i], l, alpha, aboveEveryone, t);
        }

        // Draw players on this layer (sorted by wy)
        const layerPlayers = players.filter((p) => p.layer === l && (p.alive || p.fallOutT < 0.75));
        layerPlayers.sort((a, b) => a.wy - b.wy);
        for (const p of layerPlayers) {
          drawBean(p, t, false);
        }
      }

      // If a player is hidden under an occupied upper layer, draw a translucent locator ring
      for (const p of players) {
        if (p.alive && p.layer < highestActiveLayer) {
          const pos = worldToScreen(p.wx, p.wy, p.layer, p.z);
          g.save();
          g.strokeStyle = p.color;
          g.lineWidth = 2;
          g.setLineDash([4, 3]);
          g.beginPath();
          g.arc(pos.x, pos.y - 8, 16 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }
      }

      // Particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // Floating callouts
      for (let i = 0; i < floaters.length; i++) {
        const f = floaters[i];
        g.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        g.font = 'bold 15px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillStyle = '#0f172a';
        g.fillText(f.text, f.x + 1, f.y + 1);
        g.fillStyle = f.color;
        g.fillText(f.text, f.x, f.y);
      }
      g.globalAlpha = 1;

      g.restore();

      drawHUD();
      drawOverlays();
    }

    initStars();
    updateLayout();
    resetMatch();

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      restart() {
        resetMatch();
      },
      destroy() {
        keys.clear();
      },
    };
  },
};
