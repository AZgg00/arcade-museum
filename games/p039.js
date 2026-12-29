// p039 (#147) 双人鬼屋手电抓鬼 (2P Haunted Ghost Hunt)
// Visual Style: 哥特剪纸暗影手电 | Palette: ['#100d18', '#fde047', '#a855f7']

export default {
  id: 'p039',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    let W = screen.w;
    let H = screen.h;
    let dpr = screen.dpr || 1;

    // Offscreen darkness mask for gothic flashlight cones
    const maskCanvas = document.createElement('canvas');
    const mg = maskCanvas.getContext('2d');
    function syncMask() {
      maskCanvas.width = Math.max(1, Math.floor(W * dpr));
      maskCanvas.height = Math.max(1, Math.floor(H * dpr));
      mg.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    syncMask();

    const MATCH_TIME = 60;
    const keys = new Set();

    let state = 'title'; // 'title' | 'playing' | 'over'
    let timer = MATCH_TIME;
    let shake = 0;
    let flashOverlay = 0;
    let midnightBanner = 0;
    let winnerText = '';
    let players = [];
    let ghosts = [];
    let pumpkins = [];
    let pillars = [];
    let particles = [];
    let popups = [];
    let candles = [];
    let spawnAcc = 0;
    let pumpkinAcc = 0;
    let time = 0;

    function buildArena() {
      const mx = W * 0.5;
      const my = H * 0.53;
      const dx = Math.min(W * 0.25, 220);
      const dy = Math.min(H * 0.22, 130);
      const pr = clamp(Math.min(W, H) * 0.036, 18, 28);
      pillars = [
        { x: mx - dx, y: my - dy, r: pr },
        { x: mx + dx, y: my - dy, r: pr },
        { x: mx - dx, y: my + dy, r: pr },
        { x: mx + dx, y: my + dy, r: pr },
      ];
      candles = [
        { x: 34, y: 84 },
        { x: W - 34, y: 84 },
        { x: 34, y: H - 34 },
        { x: W - 34, y: H - 34 },
      ];
    }

    function createPlayers() {
      const speed = clamp(Math.min(W, H) * 0.36, 195, 265);
      return [
        {
          id: 1, name: 'P1', color: '#fde047', beamRGB: '253, 224, 71', cape: '#ca8a04',
          x: W * 0.22, y: H * 0.53, vx: 0, vy: 0, angle: 0,
          r: 17, speed, score: 0, caught: 0, goldCaught: 0,
          flashCd: 0, flashFx: 0, stun: 0, bob: 0,
        },
        {
          id: 2, name: 'P2', color: '#a855f7', beamRGB: '192, 132, 252', cape: '#6b21a8',
          x: W * 0.78, y: H * 0.53, vx: 0, vy: 0, angle: Math.PI,
          r: 17, speed, score: 0, caught: 0, goldCaught: 0,
          flashCd: 0, flashFx: 0, stun: 0, bob: 0,
        },
      ];
    }

    function spawnGhost(forceGold = false) {
      const margin = 58;
      let x = margin + Math.random() * Math.max(40, W - margin * 2);
      let y = 84 + Math.random() * Math.max(40, H - 130);
      // Avoid spawning right on top of a player
      for (let tries = 0; tries < 6; tries++) {
        if (players.every((p) => dist(x, y, p.x, p.y) > 120)) break;
        x = margin + Math.random() * Math.max(40, W - margin * 2);
        y = 84 + Math.random() * Math.max(40, H - 130);
      }
      const roll = Math.random();
      const isFrenzy = timer <= 12;
      let kind = 'boo';
      if (forceGold || roll < (isFrenzy ? 0.34 : 0.19)) kind = 'gold';
      else if (roll < 0.5) kind = 'shy';

      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'gold' ? 115 : kind === 'shy' ? 78 : 66;
      ghosts.push({
        kind,
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: kind === 'gold' ? 16 : 19,
        pts: kind === 'gold' ? 3 : kind === 'shy' ? 2 : 1,
        reveal: 0,
        litBy: 0, // bitmask 1=P1, 2=P2
        wobble: Math.random() * 6.28,
        life: kind === 'gold' ? 11 : 16,
        captured: false,
        capBy: null,
        capT: 0,
        turnTimer: 1 + Math.random() * 1.6,
      });
    }

    function spawnPumpkin() {
      const margin = 65;
      let x = margin + Math.random() * Math.max(40, W - margin * 2);
      let y = 92 + Math.random() * Math.max(40, H - 140);
      for (let tries = 0; tries < 6; tries++) {
        if (players.every((p) => dist(x, y, p.x, p.y) > 140)) break;
        x = margin + Math.random() * Math.max(40, W - margin * 2);
        y = 92 + Math.random() * Math.max(40, H - 140);
      }
      const ang = Math.random() * Math.PI * 2;
      pumpkins.push({
        x, y,
        vx: Math.cos(ang) * 44,
        vy: Math.sin(ang) * 44,
        r: 19,
        reveal: 0,
        pulse: Math.random() * 6.28,
        life: 14,
      });
    }

    function addParticles(x, y, color, count = 14, spd = 160, paper = false) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.3 + Math.random() * 0.85);
        particles.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          size: paper ? 4 + Math.random() * 5 : 2 + Math.random() * 3.5,
          rot: Math.random() * 6.28,
          vrot: (Math.random() - 0.5) * 10,
          color,
          life: 0.4 + Math.random() * 0.45,
          maxLife: 0.85,
          paper,
        });
      }
    }

    function addPopup(x, y, text, color = '#fde047', scale = 1) {
      popups.push({ x, y, text, color, scale, life: 1.05, maxLife: 1.05 });
    }

    function beamLen() {
      return clamp(Math.min(W, H) * 0.42, 185, 290);
    }

    function isInCone(p, tx, ty, maxDist, halfAngle) {
      const dx = tx - p.x;
      const dy = ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d > maxDist || d < 1) return false;
      const ang = Math.atan2(dy, dx);
      let diff = ang - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return Math.abs(diff) <= halfAngle;
    }

    function triggerFlash(p) {
      if (state !== 'playing' || p.stun > 0 || p.flashCd > 0) return;
      p.flashCd = 0.85;
      p.flashFx = 0.34;
      flashOverlay = Math.max(flashOverlay, 0.24);
      shake = Math.max(shake, 6);
      ctx.audio.playNoise(0.08, 0.22, 1600, 6200);
      ctx.audio.playTone(p.id === 1 ? 820 : 690, 0.14, 'triangle', 0.25, 1320);

      const range = beamLen() * 1.08;
      const halfCone = 0.52;
      const mult = timer <= 10 ? 2 : 1;
      let caughtCount = 0;
      let totalPts = 0;

      // Check ghosts inside flash cone
      for (const gh of ghosts) {
        if (gh.captured) continue;
        if (isInCone(p, gh.x, gh.y, range, halfCone) && gh.reveal > 0.18) {
          gh.captured = true;
          gh.capBy = p;
          gh.capT = 0;
          caughtCount++;
          const crossBonus = gh.litBy === 3 ? 1 : 0;
          const pts = (gh.pts + crossBonus) * mult;
          totalPts += pts;
          p.score += pts;
          p.caught++;
          if (gh.kind === 'gold') p.goldCaught++;

          const col = gh.kind === 'gold' ? '#fde047' : gh.kind === 'shy' ? '#e879f9' : '#f8fafc';
          addParticles(gh.x, gh.y, col, gh.kind === 'gold' ? 24 : 14, 210, true);
          const label = gh.kind === 'gold'
            ? `金鬼暴击! +${pts}`
            : crossBonus
            ? `交叉抢鬼! +${pts}`
            : `抓到了! +${pts}`;
          addPopup(gh.x, gh.y - 12, label, col, gh.kind === 'gold' ? 1.25 : 1);
        }
      }

      if (caughtCount > 0) {
        if (caughtCount >= 2) {
          p.score += caughtCount;
          addPopup(p.x, p.y - 34, `${caughtCount}连收鬼! +${caughtCount}`, '#fde047', 1.28);
        }
        ctx.audio.sfx('coin', 'paper');
        ctx.audio.playTone(540 + caughtCount * 140, 0.18, 'sine', 0.28, 1180);
        shake = Math.max(shake, caughtCount >= 2 ? 11 : 7);
      }

      // Check cursed pumpkins inside flash cone -> CURSE BACKFIRE!
      for (let i = pumpkins.length - 1; i >= 0; i--) {
        const pk = pumpkins[i];
        if (isInCone(p, pk.x, pk.y, range * 0.92, halfCone * 0.9)) {
          p.stun = 1.25;
          p.score = Math.max(0, p.score - 2);
          shake = Math.max(shake, 13);
          ctx.audio.sfx('explosion');
          addParticles(pk.x, pk.y, '#a855f7', 22, 230, true);
          addParticles(pk.x, pk.y, '#fb923c', 14, 170, false);
          addPopup(pk.x, pk.y - 10, '照到诅咒南瓜! -2', '#fb923c', 1.2);
          pumpkins.splice(i, 1);
          break;
        }
      }

      // Hilarious rival dazzle if flashing right in rival's face!
      const other = players[p.id === 1 ? 1 : 0];
      if (other.stun <= 0 && isInCone(p, other.x, other.y, range * 0.65, 0.38)) {
        other.stun = 0.68;
        ctx.audio.playTone(980, 0.12, 'square', 0.15, 420);
        addParticles(other.x, other.y, '#fde047', 12, 150, false);
        addPopup(other.x, other.y - 26, '闪瞎眼啦! 😵', '#fef08a', 1.05);
      }

      updateHud();
    }

    function updateHud() {
      const p1 = players[0];
      const p2 = players[1];
      if (!p1 || !p2) return;
      ctx.setHudInfo(`P1黄灯 ${p1.score} 分  ⚔️  ${Math.ceil(timer)}s  ⚔️  P2紫灯 ${p2.score} 分`);
      ctx.reportScore(Math.max(p1.score, p2.score));
    }

    function startGame() {
      state = 'playing';
      timer = MATCH_TIME;
      shake = 0;
      flashOverlay = 0;
      midnightBanner = 0;
      ghosts = [];
      pumpkins = [];
      particles = [];
      popups = [];
      spawnAcc = 0;
      pumpkinAcc = 0;
      buildArena();
      players = createPlayers();
      for (let i = 0; i < 6; i++) spawnGhost(i === 0);
      for (let i = 0; i < 2; i++) spawnPumpkin();
      ctx.reportState('playing');
      ctx.audio.sfx('bell');
      updateHud();
    }

    function finishGame() {
      state = 'over';
      const [p1, p2] = players;
      if (p1.score > p2.score) winnerText = '🏆 P1 黄金捉鬼大师获胜！';
      else if (p2.score > p1.score) winnerText = '🏆 P2 暗影紫魅猎手获胜！';
      else winnerText = '🤝 势均力敌！双人捉鬼拍档！';
      ctx.audio.sfx('win');
      ctx.reportScore(Math.max(p1.score, p2.score));
      ctx.reportState('won');
      addParticles(W * 0.5, H * 0.45, '#fde047', 32, 260, true);
      addParticles(W * 0.5, H * 0.45, '#a855f7', 32, 260, true);
    }

    function resolvePillars(ent) {
      for (const pil of pillars) {
        const dx = ent.x - pil.x;
        const dy = ent.y - pil.y;
        const d = Math.hypot(dx, dy);
        const minD = ent.r + pil.r;
        if (d < minD && d > 0.001) {
          const push = minD - d;
          ent.x += (dx / d) * push;
          ent.y += (dy / d) * push;
        }
      }
      ent.x = clamp(ent.x, 30, W - 30);
      ent.y = clamp(ent.y, 76, H - 30);
    }

    function update(dt) {
      time += dt;
      shake = Math.max(0, shake - dt * 28);
      flashOverlay = Math.max(0, flashOverlay - dt * 1.3);

      // Particles & popups animate in all states
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        pt.rot += pt.vrot * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 36 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      if (state !== 'playing') {
        if (state === 'title' && players.length === 2) {
          players[0].angle = Math.sin(time * 0.9) * 0.55;
          players[1].angle = Math.PI - Math.sin(time * 0.9 + 1.2) * 0.55;
        }
        return;
      }

      const prevT = timer;
      timer = Math.max(0, timer - dt);
      if (prevT > 10 && timer <= 10) {
        midnightBanner = 2.6;
        ctx.audio.sfx('bell');
        spawnGhost(true);
        spawnGhost(true);
      }
      if (midnightBanner > 0) midnightBanner = Math.max(0, midnightBanner - dt);
      if (Math.ceil(prevT) !== Math.ceil(timer)) updateHud();
      if (timer <= 0) {
        finishGame();
        return;
      }

      // Move players
      const inputs = [
        {
          ix: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
          iy: (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0),
        },
        {
          ix: (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0),
          iy: (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0),
        },
      ];

      for (let i = 0; i < 2; i++) {
        const p = players[i];
        p.flashCd = Math.max(0, p.flashCd - dt);
        p.flashFx = Math.max(0, p.flashFx - dt);
        if (p.stun > 0) {
          p.stun = Math.max(0, p.stun - dt);
          continue;
        }
        let { ix, iy } = inputs[i];
        const mag = Math.hypot(ix, iy);
        if (mag > 0) {
          ix /= mag;
          iy /= mag;
          p.x += ix * p.speed * dt;
          p.y += iy * p.speed * dt;
          p.bob += dt * 12;
          // Smoothly rotate beam toward movement direction
          const targetAng = Math.atan2(iy, ix);
          let diff = targetAng - p.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.angle += diff * clamp(dt * 15, 0, 1);
        }
        resolvePillars(p);
      }

      // Keep players from overlapping
      const pdx = players[1].x - players[0].x;
      const pdy = players[1].y - players[0].y;
      const pd = Math.hypot(pdx, pdy);
      if (pd < 34 && pd > 0.001) {
        const push = (34 - pd) * 0.5;
        players[0].x -= (pdx / pd) * push;
        players[0].y -= (pdy / pd) * push;
        players[1].x += (pdx / pd) * push;
        players[1].y += (pdy / pd) * push;
      }

      // Spawning ghosts & cursed pumpkins
      const maxGhosts = timer <= 12 ? 10 : 7;
      spawnAcc += dt;
      if (spawnAcc >= (timer <= 12 ? 1.15 : 1.75)) {
        spawnAcc = 0;
        if (ghosts.length < maxGhosts) spawnGhost();
      }
      pumpkinAcc += dt;
      if (pumpkinAcc >= 5.2) {
        pumpkinAcc = 0;
        if (pumpkins.length < 3) spawnPumpkin();
      }

      const bLen = beamLen();

      // Update ghosts
      for (let i = ghosts.length - 1; i >= 0; i--) {
        const gh = ghosts[i];
        gh.wobble += dt * 5;
        if (gh.captured) {
          gh.capT += dt * 4.5;
          gh.x = lerp(gh.x, gh.capBy.x, clamp(dt * 14, 0, 1));
          gh.y = lerp(gh.y, gh.capBy.y, clamp(dt * 14, 0, 1));
          if (gh.capT >= 1) ghosts.splice(i, 1);
          continue;
        }

        gh.life -= dt;
        if (gh.life <= 0) {
          ghosts.splice(i, 1);
          continue;
        }

        // Check flashlight cone reveal
        let litMask = 0;
        for (const p of players) {
          if (p.stun <= 0 && isInCone(p, gh.x, gh.y, bLen, 0.44)) {
            litMask |= p.id;
          }
        }
        gh.litBy = litMask;
        if (litMask > 0) {
          gh.reveal = clamp(gh.reveal + dt * 3.4, 0, 1);
        } else {
          gh.reveal = clamp(gh.reveal - dt * 1.4, 0, 1);
        }

        // Movement: shy freezes if lit by both; gold flees flashlight; boo wanders playfully
        let spdMult = 1;
        if (gh.kind === 'shy' && litMask === 3) {
          spdMult = 0.08;
        } else if (litMask > 0 && gh.kind === 'gold') {
          const litP = litMask === 1 ? players[0] : players[1];
          const fAng = Math.atan2(gh.y - litP.y, gh.x - litP.x);
          gh.vx = lerp(gh.vx, Math.cos(fAng) * 145, dt * 4);
          gh.vy = lerp(gh.vy, Math.sin(fAng) * 145, dt * 4);
        } else {
          gh.turnTimer -= dt;
          if (gh.turnTimer <= 0) {
            gh.turnTimer = 1.0 + Math.random() * 1.6;
            const a = Math.atan2(gh.vy, gh.vx) + (Math.random() - 0.5) * 2.1;
            const s = gh.kind === 'gold' ? 115 : gh.kind === 'shy' ? 78 : 66;
            gh.vx = Math.cos(a) * s;
            gh.vy = Math.sin(a) * s;
          }
        }

        gh.x += gh.vx * spdMult * dt;
        gh.y += gh.vy * spdMult * dt;
        if (gh.x < 34 || gh.x > W - 34) { gh.vx *= -1; gh.x = clamp(gh.x, 34, W - 34); }
        if (gh.y < 82 || gh.y > H - 34) { gh.vy *= -1; gh.y = clamp(gh.y, 82, H - 34); }
      }

      // Update cursed pumpkins
      for (let i = pumpkins.length - 1; i >= 0; i--) {
        const pk = pumpkins[i];
        pk.pulse += dt * 4.2;
        pk.life -= dt;
        if (pk.life <= 0) {
          pumpkins.splice(i, 1);
          continue;
        }
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;
        if (pk.x < 40 || pk.x > W - 40) { pk.vx *= -1; pk.x = clamp(pk.x, 40, W - 40); }
        if (pk.y < 84 || pk.y > H - 40) { pk.vy *= -1; pk.y = clamp(pk.y, 84, H - 40); }

        let lit = false;
        for (const p of players) {
          if (p.stun <= 0 && isInCone(p, pk.x, pk.y, bLen, 0.44)) lit = true;
          if (p.stun <= 0 && dist(p.x, p.y, pk.x, pk.y) < p.r + pk.r - 3) {
            p.stun = 1.15;
            p.score = Math.max(0, p.score - 1);
            shake = Math.max(shake, 10);
            ctx.audio.sfx('hit');
            addParticles(pk.x, pk.y, '#a855f7', 16, 180, true);
            addPopup(p.x, p.y - 24, '撞到诅咒南瓜! -1', '#fb923c', 1.1);
            pumpkins.splice(i, 1);
            updateHud();
            break;
          }
        }
        pk.reveal = clamp(pk.reveal + (lit ? dt * 3.2 : -dt * 1.4), 0, 1);
      }
    }

    // ---- RENDERING ----
    function drawGothicFloor() {
      // Deep gothic midnight base
      g.fillStyle = '#151024';
      g.fillRect(0, 0, W, H);

      // Victorian floorboards & paper-cut damask tiles
      const tile = 48;
      g.strokeStyle = 'rgba(168, 85, 247, 0.08)';
      g.lineWidth = 1;
      for (let y = 64; y < H; y += tile) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(W, y);
        g.stroke();
      }
      for (let x = 0; x < W; x += tile) {
        g.beginPath();
        g.moveTo(x, 64);
        g.lineTo(x, H);
        g.stroke();
      }

      // Ornate Victorian hall rug in center (paper-cut silhouette layers)
      const rw = Math.min(W * 0.56, 460);
      const rh = Math.min(H * 0.44, 240);
      const rx = (W - rw) * 0.5;
      const ry = H * 0.53 - rh * 0.5;
      g.save();
      g.fillStyle = '#221536';
      g.strokeStyle = 'rgba(253, 224, 71, 0.24)';
      g.lineWidth = 3;
      g.fillRect(rx, ry, rw, rh);
      g.strokeRect(rx + 8, ry + 8, rw - 16, rh - 16);
      // Diamond motif
      g.strokeStyle = 'rgba(168, 85, 247, 0.22)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(W * 0.5, ry + 18);
      g.lineTo(rx + rw - 24, ry + rh * 0.5);
      g.lineTo(W * 0.5, ry + rh - 18);
      g.lineTo(rx + 24, ry + rh * 0.5);
      g.closePath();
      g.stroke();
      g.restore();

      // Gothic paper-cut arch silhouettes along top wall
      g.fillStyle = '#0c0815';
      g.fillRect(0, 0, W, 62);
      g.strokeStyle = 'rgba(253, 224, 71, 0.25)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, 62);
      g.lineTo(W, 62);
      g.stroke();

      // Corner cobwebs
      g.strokeStyle = 'rgba(226, 215, 255, 0.16)';
      g.lineWidth = 1;
      for (const c of candles) {
        for (let k = 1; k <= 3; k++) {
          g.beginPath();
          g.arc(c.x < W / 2 ? 0 : W, c.y < H / 2 ? 62 : H, k * 20, 0, Math.PI * 2);
          g.stroke();
        }
      }

      // Pillars (layered gothic paper-cut columns)
      for (const pil of pillars) {
        g.save();
        g.fillStyle = '#0a0712';
        g.beginPath();
        g.arc(pil.x + 4, pil.y + 6, pil.r + 2, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = '#251a3d';
        g.strokeStyle = '#4c3575';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(pil.x, pil.y, pil.r, 0, Math.PI * 2);
        g.fill();
        g.stroke();

        // Inner gothic cross-cut
        g.strokeStyle = 'rgba(253, 224, 71, 0.28)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(pil.x, pil.y, pil.r * 0.55, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }

    function drawGhost(gh) {
      const vis = gh.captured ? 1 : gh.reveal;
      // Outside flashlight: only tiny eerie glinting eyes occasionally
      if (vis < 0.06) {
        const blink = Math.sin(time * 3 + gh.wobble) > 0.65 ? 0.35 : 0.1;
        g.save();
        g.fillStyle = gh.kind === 'gold' ? `rgba(253,224,71,${blink})` : `rgba(192,132,252,${blink})`;
        g.beginPath();
        g.arc(gh.x - 4, gh.y - 2, 1.8, 0, Math.PI * 2);
        g.arc(gh.x + 4, gh.y - 2, 1.8, 0, Math.PI * 2);
        g.fill();
        g.restore();
        return;
      }

      const scale = gh.captured ? Math.max(0.15, 1 - gh.capT * 0.85) : 1;
      const shiver = gh.litBy > 0 ? Math.sin(time * 42) * 2.4 : 0;
      const bob = Math.sin(gh.wobble) * 4;
      g.save();
      g.globalAlpha = clamp(vis, 0.12, 1);
      g.translate(gh.x + shiver, gh.y + bob);
      g.scale(scale, scale);

      // Paper-cut shadow offset
      g.fillStyle = 'rgba(8, 4, 18, 0.55)';
      g.beginPath();
      g.arc(3, 4, gh.r, Math.PI, 0);
      g.lineTo(gh.r + 3, gh.r + 3);
      g.lineTo(-gh.r + 3, gh.r + 3);
      g.closePath();
      g.fill();

      // Ghost silhouette body (crisp paper-cut look)
      const bodyCol = gh.kind === 'gold' ? '#fde047' : gh.kind === 'shy' ? '#d8b4fe' : '#f8fafc';
      const trimCol = gh.kind === 'gold' ? '#b45309' : gh.kind === 'shy' ? '#7e22ce' : '#475569';
      g.fillStyle = bodyCol;
      g.strokeStyle = trimCol;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, -3, gh.r, Math.PI, 0);
      g.lineTo(gh.r, gh.r * 0.85);
      // Scalloped paper hem
      const waves = 4;
      for (let k = waves; k >= 0; k--) {
        const wx = -gh.r + (k / waves) * (gh.r * 2);
        const wy = gh.r * 0.85 + (k % 2 === 0 ? 4 : -3);
        g.lineTo(wx, wy);
      }
      g.closePath();
      g.fill();
      g.stroke();

      // Golden Baron crown / monocle
      if (gh.kind === 'gold') {
        g.fillStyle = '#f59e0b';
        g.beginPath();
        g.moveTo(-9, -gh.r - 1);
        g.lineTo(-6, -gh.r - 10);
        g.lineTo(0, -gh.r - 5);
        g.lineTo(6, -gh.r - 10);
        g.lineTo(9, -gh.r - 1);
        g.closePath();
        g.fill();
      }

      // Hilarious panicked eyes & O-mouth when caught in light!
      g.fillStyle = '#100d18';
      const eyeR = gh.litBy > 0 ? 4.2 : 2.8;
      g.beginPath();
      g.arc(-6, -4, eyeR, 0, Math.PI * 2);
      g.arc(6, -4, eyeR, 0, Math.PI * 2);
      g.fill();
      if (gh.litBy > 0) {
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(-5, -5, 1.5, 0, Math.PI * 2);
        g.arc(7, -5, 1.5, 0, Math.PI * 2);
        g.fill();
        // Screaming O mouth
        g.fillStyle = '#100d18';
        g.beginPath();
        g.ellipse(0, 5, 4.5, 5.8, 0, 0, Math.PI * 2);
        g.fill();
      } else {
        g.beginPath();
        g.arc(0, 3, 3, 0, Math.PI);
        g.stroke();
      }

      // Ready-to-flash target ring when sufficiently revealed
      if (!gh.captured && gh.reveal > 0.25) {
        g.strokeStyle = gh.litBy === 3 ? '#f43f5e' : '#fde047';
        g.lineWidth = 2;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.arc(0, 0, gh.r + 7 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
      g.restore();
    }

    function drawPumpkin(pk) {
      const vis = Math.max(0.18, pk.reveal);
      const s = 1 + Math.sin(pk.pulse) * 0.06;
      g.save();
      g.globalAlpha = vis;
      g.translate(pk.x, pk.y);
      g.scale(s, s);

      // Cursed aura
      g.fillStyle = 'rgba(168, 85, 247, 0.26)';
      g.beginPath();
      g.arc(0, 0, pk.r + 6, 0, Math.PI * 2);
      g.fill();

      // Pumpkin silhouette
      g.fillStyle = '#ea580c';
      g.strokeStyle = '#100d18';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(0, 1, pk.r, pk.r * 0.84, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Stem
      g.fillStyle = '#4d7c0f';
      g.fillRect(-3, -pk.r - 4, 6, 8);

      // Evil glowing eyes & jagged mouth
      g.fillStyle = '#fde047';
      g.beginPath();
      g.moveTo(-9, -4); g.lineTo(-3, -2); g.lineTo(-7, 2); g.closePath();
      g.moveTo(9, -4); g.lineTo(3, -2); g.lineTo(7, 2); g.closePath();
      g.fill();

      g.beginPath();
      g.moveTo(-9, 6);
      g.lineTo(-5, 9); g.lineTo(-2, 6); g.lineTo(2, 9); g.lineTo(5, 6); g.lineTo(9, 8);
      g.lineTo(6, 12); g.lineTo(-6, 12);
      g.closePath();
      g.fill();

      if (pk.reveal > 0.3) {
        g.fillStyle = '#fb923c';
        g.font = 'bold 11px sans-serif';
        g.textAlign = 'center';
        g.fillText('勿闪!', 0, -pk.r - 8);
      }
      g.restore();
    }

    function drawPlayer(p) {
      const keyPfx = p.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.0, 185) : p.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.0, 185) : p.y;
      g.save();
      g.translate(vx, vy);

      // Cooldown / Flash charge arc
      if (p.flashCd > 0) {
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(0, 0, p.r + 8, -Math.PI / 2, -Math.PI / 2 + (1 - p.flashCd / 0.85) * Math.PI * 2);
        g.stroke();
      } else {
        g.strokeStyle = p.color;
        g.globalAlpha = 0.55;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, p.r + 6, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }

      // Rotate hunter body to aim direction
      g.save();
      g.rotate(p.angle);
      const stride = Math.sin(p.bob) * 2.5;

      // Cape
      g.fillStyle = p.cape;
      g.beginPath();
      g.moveTo(-4, -12);
      g.lineTo(-18 - stride * 0.5, 0);
      g.lineTo(-4, 12);
      g.closePath();
      g.fill();

      // Brass flashlight held forward
      g.fillStyle = '#e2e8f0';
      g.fillRect(8, -4, 14, 8);
      g.fillStyle = p.color;
      g.fillRect(20, -5, 4, 10);

      // Paper-cut Victorian hunter head & brimmed hat
      g.fillStyle = '#1e1b2e';
      g.strokeStyle = p.color;
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(0, 0, p.r - 2, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Hat crown detail
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(-2, 0, 5.5, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Dizzy stars if stunned
      if (p.stun > 0) {
        for (let k = 0; k < 3; k++) {
          const a = time * 8 + k * 2.09;
          g.fillStyle = '#fde047';
          g.beginPath();
          g.arc(Math.cos(a) * 18, Math.sin(a) * 12 - 16, 3.2, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Tag badge
      g.fillStyle = p.color;
      g.font = 'bold 12px sans-serif';
      g.textAlign = 'center';
      g.fillText(p.name, 0, -p.r - 10);
      g.restore();
    }

    function drawDarknessAndBeams() {
      const bLen = beamLen();
      // 1) Draw offscreen darkness mask & punch out flashlight cones + candles
      mg.clearRect(0, 0, W, H);
      mg.globalCompositeOperation = 'source-over';
      mg.fillStyle = 'rgba(10, 7, 20, 0.90)';
      mg.fillRect(0, 62, W, H - 62);

      mg.globalCompositeOperation = 'destination-out';

      // Corner candles small warm halo
      for (const c of candles) {
        const flick = 48 + Math.sin(time * 11 + c.x) * 5;
        const cg = mg.createRadialGradient(c.x, c.y, 4, c.x, c.y, flick);
        cg.addColorStop(0, 'rgba(0,0,0,0.85)');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        mg.fillStyle = cg;
        mg.beginPath();
        mg.arc(c.x, c.y, flick, 0, Math.PI * 2);
        mg.fill();
      }

      // Player flashlight cutouts
      for (const p of players) {
        const keyPfx = p.id === 1 ? 'p1' : 'p2';
        const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.0, 185) : p.x;
        const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.0, 185) : p.y;
        // Personal lantern aura
        const auraR = p.stun > 0 ? 34 : 58;
        const ag = mg.createRadialGradient(vx, vy, 6, vx, vy, auraR);
        ag.addColorStop(0, 'rgba(0,0,0,0.92)');
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        mg.fillStyle = ag;
        mg.beginPath();
        mg.arc(vx, vy, auraR, 0, Math.PI * 2);
        mg.fill();

        if (p.stun > 0 && Math.sin(time * 36) > 0) continue; // Flicker when cursed!

        const len = p.flashFx > 0 ? bLen * 1.15 : bLen;
        const spread = p.flashFx > 0 ? 0.54 : 0.43;
        const bg = mg.createRadialGradient(vx, vy, 12, vx, vy, len);
        bg.addColorStop(0, 'rgba(0,0,0,1)');
        bg.addColorStop(0.75, 'rgba(0,0,0,0.85)');
        bg.addColorStop(1, 'rgba(0,0,0,0)');
        mg.fillStyle = bg;
        mg.beginPath();
        mg.moveTo(vx, vy);
        mg.arc(vx, vy, len, p.angle - spread, p.angle + spread);
        mg.closePath();
        mg.fill();
      }

      g.drawImage(maskCanvas, 0, 0, W, H);

      // 2) Additive volumetric colored beam tint & camera flash blast
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const p of players) {
        if (p.stun > 0 && Math.sin(time * 36) > 0) continue;
        const keyPfx = p.id === 1 ? 'p1' : 'p2';
        const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.0, 185) : p.x;
        const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.0, 185) : p.y;
        const isFlash = p.flashFx > 0;
        const len = isFlash ? bLen * 1.14 : bLen;
        const spread = isFlash ? 0.52 : 0.42;
        const alpha = isFlash ? 0.52 * (p.flashFx / 0.34) + 0.14 : 0.17;
        const grad = g.createRadialGradient(vx, vy, 10, vx, vy, len);
        grad.addColorStop(0, `rgba(${p.beamRGB}, ${alpha})`);
        grad.addColorStop(0.7, `rgba(${p.beamRGB}, ${alpha * 0.45})`);
        grad.addColorStop(1, `rgba(${p.beamRGB}, 0)`);
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(vx, vy);
        g.arc(vx, vy, len, p.angle - spread, p.angle + spread);
        g.closePath();
        g.fill();
      }
      g.restore();

      // Candle flames
      for (const c of candles) {
        g.fillStyle = '#fde047';
        g.beginPath();
        g.ellipse(c.x, c.y, 3.5, 6 + Math.sin(time * 14 + c.y) * 1.5, 0, 0, Math.PI * 2);
        g.fill();
      }
    }

    function drawTopBanner() {
      const [p1, p2] = players;
      // Score bar
      g.save();
      g.font = 'bold 18px sans-serif';
      g.textBaseline = 'middle';

      // P1 Score pill
      g.fillStyle = 'rgba(253, 224, 71, 0.15)';
      g.strokeStyle = '#fde047';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(14, 12, 162, 38, 10);
      g.fill();
      g.stroke();
      g.fillStyle = '#fde047';
      g.textAlign = 'left';
      g.fillText(`🔦 P1  ${p1.score} 分`, 26, 32);

      // P2 Score pill
      g.fillStyle = 'rgba(168, 85, 247, 0.18)';
      g.strokeStyle = '#a855f7';
      g.beginPath();
      g.roundRect(W - 176, 12, 162, 38, 10);
      g.fill();
      g.stroke();
      g.fillStyle = '#d8b4fe';
      g.textAlign = 'right';
      g.fillText(`${p2.score} 分  P2 🔦`, W - 26, 32);

      // Center Timer
      const urgent = timer <= 10 && state === 'playing';
      g.fillStyle = urgent ? '#f43f5e' : '#f8fafc';
      g.font = `bold ${urgent ? 24 : 21}px sans-serif`;
      g.textAlign = 'center';
      g.fillText(urgent ? `⚡ ${Math.ceil(timer)}s 双倍!` : `⏱ ${Math.ceil(timer)}s`, W * 0.5, 32);
      g.restore();
    }

    function drawOverlays() {
      // Midnight frenzy toast
      if (midnightBanner > 0) {
        g.save();
        g.globalAlpha = Math.min(1, midnightBanner);
        g.fillStyle = 'rgba(16, 13, 24, 0.82)';
        g.strokeStyle = '#fde047';
        g.lineWidth = 2;
        g.beginPath();
        g.roundRect(W * 0.5 - 150, 74, 300, 42, 12);
        g.fill();
        g.stroke();
        g.fillStyle = '#fde047';
        g.font = 'bold 18px sans-serif';
        g.textAlign = 'center';
        g.fillText('🌙 午夜狂潮！最后10秒双倍积分！', W * 0.5, 101);
        g.restore();
      }

      if (state === 'title' || state === 'over') {
        g.save();
        g.fillStyle = 'rgba(10, 7, 18, 0.78)';
        g.fillRect(0, 62, W, H - 62);

        const cw = Math.min(460, W - 36);
        const ch = state === 'title' ? 268 : 254;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5 + 16;

        g.fillStyle = '#161126';
        g.strokeStyle = '#fde047';
        g.lineWidth = 3;
        g.beginPath();
        g.roundRect(cx, cy, cw, ch, 18);
        g.fill();
        g.stroke();

        g.textAlign = 'center';
        if (state === 'title') {
          g.fillStyle = '#fde047';
          g.font = 'bold 28px sans-serif';
          g.fillText('👻 双人鬼屋手电抓鬼', W * 0.5, cy + 48);

          g.fillStyle = '#e2e8f0';
          g.font = '15px sans-serif';
          g.fillText('用手电光束照出隐形幽灵，再按强光闪光灯瞬间收服！', W * 0.5, cy + 84);
          g.fillStyle = '#fbbf24';
          g.fillText('👑 金鬼 +3分  |  👻 紫魅 +2分  |  🎃 照到南瓜会被诅咒 -2分!', W * 0.5, cy + 112);

          g.fillStyle = '#fde047';
          g.font = 'bold 15px sans-serif';
          g.fillText('P1 黄金猎手：WASD 移动 ＋ F / 空格 强光捕鬼', W * 0.5, cy + 154);
          g.fillStyle = '#c084fc';
          g.fillText('P2 暗影猎手：I / J / K / L 移动 ＋ O / 回车 强光捕鬼', W * 0.5, cy + 182);

          g.fillStyle = '#fde047';
          g.beginPath();
          g.roundRect(W * 0.5 - 105, cy + 206, 210, 42, 12);
          g.fill();
          g.fillStyle = '#100d18';
          g.font = 'bold 17px sans-serif';
          g.fillText('点击 / 按 F 或 O 开始', W * 0.5, cy + 233);
        } else {
          const [p1, p2] = players;
          g.fillStyle = '#fde047';
          g.font = 'bold 26px sans-serif';
          g.fillText(winnerText, W * 0.5, cy + 52);

          g.fillStyle = '#f8fafc';
          g.font = 'bold 20px sans-serif';
          g.fillText(`P1  ${p1.score} 分   vs   P2  ${p2.score} 分`, W * 0.5, cy + 100);

          g.fillStyle = '#cbd5e1';
          g.font = '14px sans-serif';
          g.fillText(`P1 捕鬼 ${p1.caught} 只（金鬼 ${p1.goldCaught}）   ｜   P2 捕鬼 ${p2.caught} 只（金鬼 ${p2.goldCaught}）`, W * 0.5, cy + 136);

          g.fillStyle = '#a855f7';
          g.beginPath();
          g.roundRect(W * 0.5 - 108, cy + 174, 216, 44, 12);
          g.fill();
          g.fillStyle = '#ffffff';
          g.font = 'bold 17px sans-serif';
          g.fillText('🔄 再来一局 (F / O / 点击)', W * 0.5, cy + 202);
        }
        g.restore();
      }
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      drawGothicFloor();

      // Entities beneath darkness mask (ghosts & pumpkins glow inside cones)
      for (const pk of pumpkins) drawPumpkin(pk);
      for (const gh of ghosts) drawGhost(gh);
      for (const p of players) drawPlayer(p);

      drawDarknessAndBeams();

      // Crisp bright particles & popups ABOVE darkness so feedback always pops!
      for (const pt of particles) {
        g.save();
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.translate(pt.x, pt.y);
        g.rotate(pt.rot);
        g.fillStyle = pt.color;
        if (pt.paper) g.fillRect(-pt.size * 0.6, -pt.size * 0.4, pt.size * 1.2, pt.size * 0.8);
        else {
          g.beginPath();
          g.arc(0, 0, pt.size, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }

      for (const pop of popups) {
        g.save();
        g.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        g.font = `bold ${Math.round(16 * pop.scale)}px sans-serif`;
        g.textAlign = 'center';
        g.lineWidth = 4;
        g.strokeStyle = '#100d18';
        g.strokeText(pop.text, pop.x, pop.y);
        g.fillStyle = pop.color;
        g.fillText(pop.text, pop.x, pop.y);
        g.restore();
      }

      if (flashOverlay > 0.01) {
        g.fillStyle = `rgba(255, 250, 220, ${flashOverlay * 0.45})`;
        g.fillRect(0, 62, W, H - 62);
      }

      g.restore();
      drawTopBanner();
      drawOverlays();
    }

    // Input handlers (ctx.onKey maps IJKL -> Arrows, O -> Enter automatically)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (state !== 'playing') {
        if (['KeyF', 'Space', 'Enter'].includes(e.code)) startGame();
        return;
      }
      if (!e.repeat) {
        if (e.code === 'KeyF' || e.code === 'Space') triggerFlash(players[0]);
        if (e.code === 'Enter') triggerFlash(players[1]);
      }
      keys.add(e.code);
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onPointerDown = () => {
      if (state !== 'playing') startGame();
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = screen.resize();
      W = sz.w;
      H = sz.h;
      dpr = sz.dpr || 1;
      syncMask();
      buildArena();
      for (const p of players) resolvePillars(p);
    });

    // Init title preview
    buildArena();
    players = createPlayers();
    for (let i = 0; i < 4; i++) spawnGhost(i === 0);
    updateHud();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        startGame();
      },
      destroy() {
        keys.clear();
      },
    };
  },
};
