// p006 - 双人水墨剑气弹反 (2P Ink Ki-Blade Clash)
// Visual Style: 水墨赤红对决道场 (东方美学 / Sumi-e Ink & Vermilion Martial Dojo)
// Palette: ['#f5efe1', '#dc2626', '#111827']

export default {
  id: 'p006',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      paper: '#f5efe1',
      paperDark: '#e7dcc5',
      vermilion: '#dc2626',
      vermilionBright: '#ef4444',
      vermilionDeep: '#991b1b',
      ink: '#111827',
      inkMid: '#374151',
      inkWash: 'rgba(17, 24, 39, 0.14)',
      whiteGlow: '#fffdf7',
      gold: '#d97706',
      p1: '#111827',
      p2: '#b91c1c',
    };

    const WINS_NEEDED = 3; // 五局三胜 (BO5)
    const WHIFF_COOLDOWN = 0.36;
    const heldKeys = new Set();

    let state = null;
    let particles = [];
    let slashArcs = [];
    let shockwaves = [];
    let floatingTexts = [];
    let petals = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function initPetals() {
      petals = [];
      for (let i = 0; i < 16; i++) {
        petals.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: -18 - Math.random() * 28,
          vy: 14 + Math.random() * 22,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 2.4,
          size: 4 + Math.random() * 5,
          isRed: Math.random() < 0.45,
        });
      }
    }

    function getArenaMetrics() {
      const floorY = H * 0.72;
      const bladeY = floorY - clamp(H * 0.15, 62, 95);
      const p1X = clamp(W * 0.14, 72, 130);
      const p2X = W - p1X;
      const ringOffset = clamp(W * 0.095, 58, 92);
      const p1RingX = p1X + ringOffset;
      const p2RingX = p2X - ringOffset;
      const ringR = clamp(W * 0.056, 36, 52);
      const perfectR = ringR * 0.42;
      const span = Math.max(200, p2RingX - p1RingX);
      return { floorY, bladeY, p1X, p2X, p1RingX, p2RingX, ringR, perfectR, span };
    }

    function makeFighter(id, name, seal) {
      return {
        id,
        name,
        seal,
        score: 0,
        perfects: 0,
        parries: 0,
        bestMs: null,
        cooldown: 0,
        slashAnim: 0,
        pose: 'idle', // 'idle' | 'parry' | 'whiff' | 'hit' | 'win'
        lunge: 0,
        ringGlow: 0,
      };
    }

    function resetMatch() {
      particles = [];
      slashArcs = [];
      shockwaves = [];
      floatingTexts = [];
      initPetals();
      state = {
        phase: 'intro', // 'intro' | 'rally' | 'roundover' | 'matchover'
        round: 1,
        serveFrom: Math.random() < 0.5 ? 1 : 2,
        timer: 1.05,
        hitStop: 0,
        shake: 0,
        flash: 0,
        rally: 0,
        maxRally: 0,
        blade: null,
        roundMsg: '',
        roundSub: '',
        winner: 0,
        time: 0,
        p1: makeFighter(1, 'P1 墨锋', '墨'),
        p2: makeFighter(2, 'P2 赤影', '赤'),
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('drum', 'ink');
    }

    function updateHud() {
      if (!state) return;
      const rallyTxt = state.rally > 0 ? ` · ${state.rally}连弹` : '';
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (五局三胜)${rallyTxt}`);
    }

    function launchBlade() {
      const m = getArenaMetrics();
      const dir = state.serveFrom === 1 ? 1 : -1;
      const startX = dir === 1 ? m.p1RingX : m.p2RingX;
      const baseSpeed = m.span * 0.52;

      state.phase = 'rally';
      state.rally = 0;
      state.p1.pose = 'idle';
      state.p2.pose = 'idle';
      state.p1.cooldown = 0;
      state.p2.cooldown = 0;

      const server = state.serveFrom === 1 ? state.p1 : state.p2;
      server.slashAnim = 0.28;
      server.lunge = 1;

      state.blade = {
        x: startX,
        y: m.bladeY,
        dir,
        speed: baseSpeed,
        power: 0, // 0..1 intensity
        supercharged: false,
        trail: [],
      };

      spawnSlashArc(startX, m.bladeY, dir, PAL.vermilion, 52);
      spawnInkBurst(startX, m.bladeY, dir, 14, true);
      ctx.audio.sfx('slash', 'ink');
      updateHud();
    }

    function spawnInkBurst(x, y, dir, count, includeRed) {
      for (let i = 0; i < count; i++) {
        const ang = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 2.1;
        const spd = 90 + Math.random() * 340;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 50,
          r: 2.5 + Math.random() * 6.5,
          color: includeRed && i % 2 === 0 ? PAL.vermilion : PAL.ink,
          life: 0.35 + Math.random() * 0.4,
          maxLife: 0.75,
        });
      }
    }

    function spawnSlashArc(x, y, dir, color, radius) {
      slashArcs.push({
        x,
        y,
        dir,
        color,
        radius,
        life: 0.26,
        maxLife: 0.26,
      });
    }

    function spawnShockwave(x, y, color, maxR) {
      shockwaves.push({
        x,
        y,
        r: 12,
        maxR,
        color,
        life: 0.36,
        maxLife: 0.36,
      });
    }

    function spawnFloat(x, y, text, sub, color) {
      floatingTexts.push({
        x,
        y,
        text,
        sub,
        color,
        life: 0.95,
        maxLife: 0.95,
      });
    }

    function handleParry(playerNum) {
      if (!state || state.phase !== 'rally' || !state.blade) return;
      const fighter = playerNum === 1 ? state.p1 : state.p2;
      if (fighter.cooldown > 0) return;

      const m = getArenaMetrics();
      const b = state.blade;
      const incoming = (playerNum === 1 && b.dir === -1) || (playerNum === 2 && b.dir === 1);
      const ringX = playerNum === 1 ? m.p1RingX : m.p2RingX;
      const distFromCenter = Math.abs(b.x - ringX);
      const hitWindow = m.ringR * 1.18;

      if (incoming && distFromCenter <= hitWindow) {
        // Successful parry!
        const isPerfect = distFromCenter <= m.perfectR * 1.15;
        const offsetMs = Math.round((distFromCenter / Math.max(1, b.speed)) * 1000);

        fighter.parries += 1;
        if (fighter.bestMs === null || offsetMs < fighter.bestMs) fighter.bestMs = offsetMs;
        fighter.slashAnim = 0.32;
        fighter.lunge = 1;
        fighter.pose = 'parry';
        fighter.ringGlow = 1.0;

        state.rally += 1;
        state.maxRally = Math.max(state.maxRally, state.rally);

        const maxSpd = m.span * 1.78;
        const mult = isPerfect ? 1.19 : 1.11;
        b.speed = Math.min(maxSpd, b.speed * mult + m.span * 0.035);
        b.dir = playerNum === 1 ? 1 : -1;
        b.x = ringX + b.dir * 8;
        b.supercharged = isPerfect;
        b.power = clamp(state.rally / 10, 0, 1);

        if (isPerfect) {
          fighter.perfects += 1;
          state.hitStop = 0.085;
          state.shake = 14;
          state.flash = 0.34;
          spawnShockwave(ringX, m.bladeY, PAL.vermilion, m.ringR * 2.5);
          spawnShockwave(ringX, m.bladeY, PAL.whiteGlow, m.ringR * 1.7);
          spawnSlashArc(ringX, m.bladeY, b.dir, PAL.vermilion, 78);
          spawnInkBurst(ringX, m.bladeY, b.dir, 26, true);
          spawnFloat(ringX, m.bladeY - 58, '极·完美弹反!', `偏差 ${offsetMs} ms · 疾速反击`, PAL.vermilion);
          ctx.audio.sfx('score', 'guzheng');
          ctx.audio.sfx('slash', 'ink');
        } else {
          state.hitStop = 0.04;
          state.shake = 7;
          state.flash = 0.14;
          spawnShockwave(ringX, m.bladeY, PAL.ink, m.ringR * 1.65);
          spawnSlashArc(ringX, m.bladeY, b.dir, PAL.ink, 58);
          spawnInkBurst(ringX, m.bladeY, b.dir, 14, false);
          spawnFloat(ringX, m.bladeY - 52, '弹反!', `${offsetMs} ms · ${state.rally}连弹`, PAL.ink);
          ctx.audio.sfx('rim', 'ink');
          ctx.audio.sfx('slash', 'ink');
        }
        updateHud();
      } else {
        // Whiff! Trigger short recovery cooldown to prevent button mashing
        fighter.cooldown = WHIFF_COOLDOWN;
        fighter.slashAnim = 0.22;
        fighter.pose = 'whiff';
        spawnSlashArc(ringX, m.bladeY, playerNum === 1 ? 1 : -1, 'rgba(17,24,39,0.35)', 42);
        spawnFloat(ringX, m.bladeY - 46, '挥空!', '收剑硬直', PAL.inkMid);
        ctx.audio.sfx('click', 'paper');
      }
    }

    function resolveHit(victimNum) {
      const m = getArenaMetrics();
      const scorerNum = victimNum === 1 ? 2 : 1;
      const scorer = scorerNum === 1 ? state.p1 : state.p2;
      const victim = victimNum === 1 ? state.p1 : state.p2;
      const vx = victimNum === 1 ? m.p1X : m.p2X;

      scorer.score += 1;
      scorer.pose = 'win';
      victim.pose = 'hit';
      state.hitStop = 0.12;
      state.shake = 20;
      state.flash = 0.45;
      state.blade = null;

      spawnShockwave(vx, m.bladeY, PAL.vermilion, 110);
      spawnInkBurst(vx, m.bladeY, victimNum === 1 ? -1 : 1, 36, true);
      spawnSlashArc(vx, m.bladeY, victimNum === 1 ? -1 : 1, PAL.vermilion, 92);
      ctx.audio.sfx('explosion', 'ink');
      ctx.audio.sfx('drum', 'ink');

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();

      if (scorer.score >= WINS_NEEDED) {
        state.phase = 'matchover';
        state.winner = scorerNum;
        ctx.reportState('won');
        ctx.audio.sfx('win', 'guzheng');
      } else {
        state.phase = 'roundover';
        state.timer = 1.45;
        state.serveFrom = victimNum; // loser gets next serve
        state.roundMsg = `P${scorerNum} ${scorer.name.slice(3)} 一剑破防!`;
        state.roundSub = state.rally > 0 ? `本局激战 ${state.rally} 连弹 · 下一局即将开始` : '首击得手 · 下一局即将开始';
      }
    }

    function update(dt) {
      if (!state) return;
      state.time += dt;

      // Drifting ink/vermilion petals
      for (const p of petals) {
        p.x += p.vx * dt;
        p.y += p.vy * dt + Math.sin(state.time * 2 + p.rot) * 12 * dt;
        p.rot += p.vrot * dt;
        if (p.x < -20) p.x = W + 20;
        if (p.y > H + 20) {
          p.y = -16;
          p.x = Math.random() * W;
        }
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        state.shake = Math.max(0, state.shake - dt * 16);
        return;
      }

      state.shake = Math.max(0, state.shake - dt * 36);
      state.flash = Math.max(0, state.flash - dt * 1.8);

      for (const f of [state.p1, state.p2]) {
        f.cooldown = Math.max(0, f.cooldown - dt);
        f.slashAnim = Math.max(0, f.slashAnim - dt);
        f.ringGlow = Math.max(0, f.ringGlow - dt * 2.8);
        f.lunge = lerp(f.lunge, 0, clamp(dt * 12, 0, 1));
        if (f.cooldown === 0 && f.slashAnim === 0 && state.phase === 'rally') {
          f.pose = 'idle';
        }
      }

      if (state.phase === 'intro') {
        state.timer -= dt;
        if (state.timer <= 0) launchBlade();
      } else if (state.phase === 'roundover') {
        state.timer -= dt;
        if (state.timer <= 0) {
          state.round += 1;
          state.phase = 'intro';
          state.timer = 0.9;
          state.p1.pose = 'idle';
          state.p2.pose = 'idle';
          ctx.audio.sfx('drum', 'ink');
          updateHud();
        }
      } else if (state.phase === 'rally' && state.blade) {
        const m = getArenaMetrics();
        const b = state.blade;
        b.y = m.bladeY;
        b.trail.push({ x: b.x, y: b.y, supercharged: b.supercharged });
        const maxTrail = b.supercharged ? 18 : 13;
        if (b.trail.length > maxTrail) b.trail.shift();

        b.x += b.dir * b.speed * dt;

        // Check miss boundary behind the parry ring
        if (b.dir === -1 && b.x < m.p1RingX - m.ringR * 0.92) {
          resolveHit(1);
        } else if (b.dir === 1 && b.x > m.p2RingX + m.ringR * 0.92) {
          resolveHit(2);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 420 * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = slashArcs.length - 1; i >= 0; i--) {
        slashArcs[i].life -= dt;
        if (slashArcs[i].life <= 0) slashArcs.splice(i, 1);
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.life -= dt;
        s.r = lerp(s.r, s.maxR, clamp(dt * 14, 0, 1));
        if (s.life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.life -= dt;
        ft.y -= 28 * dt;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
      }
    }

    function drawBamboo(x, lean) {
      c.save();
      c.strokeStyle = 'rgba(17, 24, 39, 0.16)';
      c.lineCap = 'round';
      const sway = Math.sin(state.time * 1.1 + x) * 6;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x, H);
      c.quadraticCurveTo(x + lean * 24 + sway, H * 0.5, x + lean * 46 + sway * 1.4, H * 0.08);
      c.stroke();

      // Bamboo leaves
      c.fillStyle = 'rgba(17, 24, 39, 0.14)';
      for (let i = 1; i <= 4; i++) {
        const ly = H * (0.18 + i * 0.14);
        const lx = x + lean * (40 - i * 6) + sway;
        for (let k = -1; k <= 1; k += 2) {
          c.save();
          c.translate(lx, ly);
          c.rotate(k * 0.55 + lean * 0.3);
          c.beginPath();
          c.ellipse(14 * k, 0, 16, 3.5, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }
      c.restore();
    }

    function drawDojoBackground(m) {
      ctx.styles.drawInkPaper(c, W, H);

      // Giant crimson sun in upper center
      const sunR = clamp(Math.min(W, H) * 0.22, 74, 130);
      c.save();
      const grad = c.createRadialGradient(W * 0.5, H * 0.38, sunR * 0.1, W * 0.5, H * 0.38, sunR);
      grad.addColorStop(0, 'rgba(220, 38, 38, 0.30)');
      grad.addColorStop(0.85, 'rgba(220, 38, 38, 0.20)');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(W * 0.5, H * 0.38, sunR, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Bamboo silhouettes on outer margins
      drawBamboo(28, 0.5);
      drawBamboo(54, 0.25);
      drawBamboo(W - 30, -0.5);
      drawBamboo(W - 58, -0.22);

      // Ink-wash dojo ground & calligraphy brush horizon
      c.save();
      c.fillStyle = 'rgba(17, 24, 39, 0.08)';
      c.fillRect(0, m.floorY, W, H - m.floorY);

      c.strokeStyle = PAL.ink;
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(0, m.floorY);
      for (let x = 0; x <= W; x += 40) {
        c.lineTo(x, m.floorY + Math.sin(x * 0.04) * 1.4);
      }
      c.stroke();

      // Subtle track line connecting both parry rings
      c.strokeStyle = 'rgba(220, 38, 38, 0.22)';
      c.lineWidth = 2;
      c.setLineDash([8, 8]);
      c.beginPath();
      c.moveTo(m.p1RingX, m.bladeY);
      c.lineTo(m.p2RingX, m.bladeY);
      c.stroke();
      c.setLineDash([]);
      c.restore();

      // Drifting petals
      for (const p of petals) {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.isRed ? 'rgba(220, 38, 38, 0.42)' : 'rgba(17, 24, 39, 0.22)';
        c.beginPath();
        c.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    function drawParryRing(x, y, r, perfectR, isTarget, fighter, bladeDist) {
      const proximity = isTarget ? clamp(1 - bladeDist / (r * 3.8), 0, 1) : 0;
      const pulse = 1 + Math.sin(state.time * 8) * 0.04 + proximity * 0.1;

      c.save();
      c.translate(x, y);

      // Luminous white-light aura (白光格挡圈)
      const auraGrad = c.createRadialGradient(0, 0, perfectR * 0.2, 0, 0, r * 1.45);
      auraGrad.addColorStop(0, `rgba(255, 253, 247, ${0.42 + proximity * 0.45 + fighter.ringGlow * 0.3})`);
      auraGrad.addColorStop(0.7, `rgba(255, 253, 247, ${0.2 + proximity * 0.3})`);
      auraGrad.addColorStop(1, 'rgba(255, 253, 247, 0)');
      c.fillStyle = auraGrad;
      c.beginPath();
      c.arc(0, 0, r * 1.45 * pulse, 0, Math.PI * 2);
      c.fill();

      // Outer white-light ring with ink rim
      c.lineWidth = 6;
      c.strokeStyle = fighter.cooldown > 0 ? 'rgba(107, 114, 128, 0.4)' : PAL.whiteGlow;
      c.beginPath();
      c.arc(0, 0, r * pulse, 0, Math.PI * 2);
      c.stroke();

      c.lineWidth = 2;
      c.strokeStyle = isTarget && proximity > 0.45 ? PAL.vermilion : 'rgba(17, 24, 39, 0.55)';
      c.beginPath();
      c.arc(0, 0, r * pulse, 0, Math.PI * 2);
      c.stroke();

      // Inner Perfect-Parry core ring
      c.lineWidth = 2.5;
      c.strokeStyle = fighter.cooldown > 0 ? 'rgba(107, 114, 128, 0.3)' : 'rgba(220, 38, 38, 0.72)';
      c.setLineDash([5, 4]);
      c.beginPath();
      c.arc(0, 0, perfectR, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      // Small center crosshair dot
      c.fillStyle = isTarget && proximity > 0.55 ? PAL.vermilion : PAL.ink;
      c.beginPath();
      c.arc(0, 0, 3.5, 0, Math.PI * 2);
      c.fill();

      c.restore();
    }

    function drawSwordsman(playerNum, x, floorY, fighter) {
      const dir = playerNum === 1 ? 1 : -1;
      const breath = Math.sin(state.time * 3.5 + playerNum) * 2.5;
      const lungeX = dir * fighter.lunge * 18;
      const hitLean = fighter.pose === 'hit' ? -dir * 26 : 0;

      c.save();
      c.translate(x + lungeX + hitLean, floorY);
      c.scale(dir, 1);

      // Ground ink shadow
      c.fillStyle = 'rgba(17, 24, 39, 0.22)';
      c.beginPath();
      c.ellipse(0, 2, 34, 8, 0, 0, Math.PI * 2);
      c.fill();

      // Flowing ink robe body
      c.fillStyle = playerNum === 1 ? PAL.ink : '#1f2937';
      c.beginPath();
      c.moveTo(-24, 0);
      c.lineTo(-14, -68 + breath);
      c.lineTo(14, -68 + breath);
      c.lineTo(26, 0);
      c.closePath();
      c.fill();

      // Vermilion waist sash / scarf
      c.fillStyle = PAL.vermilion;
      c.fillRect(-16, -34 + breath, 32, 9);
      // Fluttering sash tail
      c.beginPath();
      c.moveTo(-14, -30 + breath);
      c.quadraticCurveTo(-32, -22 + Math.sin(state.time * 7) * 5, -40, -10 + Math.cos(state.time * 6) * 4);
      c.lineTo(-32, -4);
      c.quadraticCurveTo(-24, -18, -12, -25 + breath);
      c.fill();

      // Head
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(2, -82 + breath, 13, 0, Math.PI * 2);
      c.fill();

      if (playerNum === 1) {
        // P1 Vermilion martial headband
        c.fillStyle = PAL.vermilion;
        c.fillRect(-11, -88 + breath, 26, 5);
        c.beginPath();
        c.moveTo(-11, -86 + breath);
        c.lineTo(-34, -80 + Math.sin(state.time * 9) * 5);
        c.lineTo(-31, -74 + Math.sin(state.time * 9) * 5);
        c.lineTo(-10, -83 + breath);
        c.fill();
      } else {
        // P2 Traditional bamboo straw hat (斗笠)
        c.save();
        if (fighter.pose === 'hit') c.translate(-12, -16);
        c.fillStyle = '#292524';
        c.beginPath();
        c.moveTo(-34, -84 + breath);
        c.lineTo(2, -104 + breath);
        c.lineTo(36, -84 + breath);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.vermilion;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-26, -85 + breath);
        c.lineTo(28, -85 + breath);
        c.stroke();
        c.restore();
      }

      // Katana sword pose
      c.save();
      c.translate(12, -52 + breath);
      let swordAngle = -0.55;
      if (fighter.slashAnim > 0) swordAngle = 0.85 - (fighter.slashAnim / 0.32) * 1.9;
      else if (fighter.cooldown > 0) swordAngle = 1.1;
      else if (fighter.pose === 'hit') swordAngle = -1.6;
      c.rotate(swordAngle);

      // Blade
      c.strokeStyle = PAL.whiteGlow;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(54, -8);
      c.stroke();

      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(56, -8);
      c.stroke();

      // Hilt & guard
      c.strokeStyle = PAL.vermilion;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(-14, 2);
      c.lineTo(2, 0);
      c.stroke();
      c.fillStyle = PAL.ink;
      c.fillRect(0, -7, 4, 14);
      c.restore();

      c.restore();
    }

    function drawKiBlade() {
      const b = state.blade;
      if (!b) return;

      // Blazing calligraphy ribbon trail
      for (let i = 0; i < b.trail.length; i++) {
        const t = b.trail[i];
        const ratio = (i + 1) / b.trail.length;
        c.save();
        c.globalAlpha = ratio * 0.55;
        c.fillStyle = t.supercharged ? PAL.vermilionBright : PAL.vermilion;
        c.beginPath();
        c.ellipse(t.x, t.y, 18 * ratio, (10 + b.power * 8) * ratio, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Crescent Ki-Blade Wave
      c.save();
      c.translate(b.x, b.y);
      c.scale(b.dir, 1);

      const size = 28 + b.power * 10 + (b.supercharged ? 6 : 0);

      // Outer crimson fiery aura
      c.shadowColor = PAL.vermilion;
      c.shadowBlur = b.supercharged ? 26 : 14;
      c.fillStyle = PAL.vermilion;
      c.beginPath();
      c.moveTo(size * 0.9, 0);
      c.quadraticCurveTo(0, -size * 1.15, -size * 0.75, -size * 0.95);
      c.quadraticCurveTo(size * 0.15, 0, -size * 0.75, size * 0.95);
      c.quadraticCurveTo(0, size * 1.15, size * 0.9, 0);
      c.closePath();
      c.fill();

      // Inner razor white-hot crescent core
      c.shadowBlur = 0;
      c.fillStyle = PAL.whiteGlow;
      c.beginPath();
      c.moveTo(size * 0.65, 0);
      c.quadraticCurveTo(0, -size * 0.75, -size * 0.35, -size * 0.62);
      c.quadraticCurveTo(size * 0.18, 0, -size * 0.35, size * 0.62);
      c.quadraticCurveTo(0, size * 0.75, size * 0.65, 0);
      c.closePath();
      c.fill();

      // Black ink spine accent
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-size * 0.65, -size * 0.85);
      c.quadraticCurveTo(size * 0.3, 0, -size * 0.65, size * 0.85);
      c.stroke();

      c.restore();
    }

    function drawSealStamp(x, y, char, filled = true) {
      c.save();
      c.translate(x, y);
      c.fillStyle = filled ? PAL.vermilion : 'rgba(220, 38, 38, 0.12)';
      c.strokeStyle = PAL.vermilion;
      c.lineWidth = 2;
      c.fillRect(-15, -15, 30, 30);
      c.strokeRect(-15, -15, 30, 30);
      c.fillStyle = filled ? PAL.paper : PAL.vermilion;
      c.font = '900 18px "Songti SC", "STSong", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(char, 0, 1);
      c.restore();
    }

    function drawScoreboardAndKeycaps(m) {
      // P1 Left Header
      drawSealStamp(40, 40, '墨', true);
      c.fillStyle = PAL.ink;
      c.font = '900 20px "Songti SC", "PingFang SC", serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('P1 墨锋', 64, 30);

      for (let i = 0; i < WINS_NEEDED; i++) {
        const sx = 72 + i * 24;
        const sy = 54;
        c.beginPath();
        c.arc(sx, sy, 7.5, 0, Math.PI * 2);
        c.fillStyle = i < state.p1.score ? PAL.vermilion : 'rgba(17, 24, 39, 0.12)';
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.8;
        c.stroke();
      }

      // P2 Right Header
      drawSealStamp(W - 40, 40, '赤', true);
      c.fillStyle = PAL.ink;
      c.textAlign = 'right';
      c.fillText('P2 赤影', W - 64, 30);

      for (let i = 0; i < WINS_NEEDED; i++) {
        const sx = W - 72 - i * 24;
        const sy = 54;
        c.beginPath();
        c.arc(sx, sy, 7.5, 0, Math.PI * 2);
        c.fillStyle = i < state.p2.score ? PAL.vermilion : 'rgba(17, 24, 39, 0.12)';
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.8;
        c.stroke();
      }

      // Center Rally & Speed Rank Banner
      c.textAlign = 'center';
      c.fillStyle = PAL.ink;
      c.font = '900 18px "Songti SC", "PingFang SC", serif';
      c.fillText(`第 ${state.round} 局 · 五局三胜`, W * 0.5, 28);

      const rank =
        state.rally >= 10 ? '无双剑势' :
        state.rally >= 7 ? '破空裂影' :
        state.rally >= 4 ? '烈焰疾风' :
        state.rally >= 1 ? '剑气交锋' : '凝神待发';
      c.fillStyle = state.rally >= 4 ? PAL.vermilion : PAL.inkMid;
      c.font = '900 22px "Songti SC", "PingFang SC", serif';
      c.fillText(state.rally > 0 ? `${state.rally} 连弹 · ${rank}` : rank, W * 0.5, 56);

      // Keycap Prompts near bottom under each swordsman
      const drawKeycap = (cx, key, label, pressed, cd) => {
        const ky = m.floorY + clamp((H - m.floorY) * 0.5, 34, 62);
        const dy = pressed ? 3 : 0;
        c.save();
        if (cd > 0) c.globalAlpha = 0.45;
        c.fillStyle = PAL.ink;
        c.fillRect(cx - 56 + 3, ky - 22 + 4, 112, 44);
        c.fillStyle = pressed ? PAL.vermilion : PAL.paper;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.5;
        c.fillRect(cx - 56, ky - 22 + dy, 112, 44);
        c.strokeRect(cx - 56, ky - 22 + dy, 112, 44);

        c.fillStyle = pressed ? PAL.paper : PAL.ink;
        c.font = '900 18px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`[${key}] ${label}`, cx, ky + dy);
        c.restore();
      };

      drawKeycap(m.p1X + 24, 'F', '弹反', heldKeys.has('F'), state.p1.cooldown);
      drawKeycap(m.p2X - 24, 'J', '弹反', heldKeys.has('J'), state.p2.cooldown);

      // Center rule hint at very bottom
      c.fillStyle = 'rgba(17, 24, 39, 0.55)';
      c.font = '700 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('剑气入白光格挡圈刹那按 F / J 弹回 · 精准命中红心触发极速完美弹反!', W * 0.5, H - 16);
    }

    function drawCenterBanner() {
      if (state.phase === 'intro') {
        c.save();
        c.fillStyle = 'rgba(245, 239, 225, 0.88)';
        c.fillRect(W * 0.5 - 150, H * 0.36 - 44, 300, 88);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 3;
        c.strokeRect(W * 0.5 - 150, H * 0.36 - 44, 300, 88);
        c.fillStyle = PAL.vermilion;
        c.font = '900 34px "Songti SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('剑 气 将 至 !', W * 0.5, H * 0.36 - 8);
        c.fillStyle = PAL.ink;
        c.font = '700 14px "PingFang SC", sans-serif';
        c.fillText(`由 P${state.serveFrom} 率先出剑`, W * 0.5, H * 0.36 + 24);
        c.restore();
      } else if (state.phase === 'roundover') {
        c.save();
        c.fillStyle = 'rgba(17, 24, 39, 0.86)';
        c.fillRect(W * 0.5 - 190, H * 0.35 - 48, 380, 96);
        c.strokeStyle = PAL.vermilion;
        c.lineWidth = 3;
        c.strokeRect(W * 0.5 - 190, H * 0.35 - 48, 380, 96);
        c.fillStyle = PAL.paper;
        c.font = '900 26px "Songti SC", "PingFang SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.roundMsg, W * 0.5, H * 0.35 - 10);
        c.fillStyle = '#fca5a5';
        c.font = '700 14px "PingFang SC", sans-serif';
        c.fillText(state.roundSub, W * 0.5, H * 0.35 + 24);
        c.restore();
      }
    }

    function drawMatchOver() {
      c.save();
      c.fillStyle = 'rgba(17, 24, 39, 0.68)';
      c.fillRect(0, 0, W, H);

      const mw = clamp(W * 0.62, 330, 490);
      const mh = 290;
      const mx = W * 0.5 - mw * 0.5;
      const my = H * 0.5 - mh * 0.5;

      // Vertical scroll style box
      c.fillStyle = PAL.paper;
      c.fillRect(mx, my, mw, mh);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 5;
      c.strokeRect(mx, my, mw, mh);
      c.strokeStyle = PAL.vermilion;
      c.lineWidth = 2;
      c.strokeRect(mx + 8, my + 8, mw - 16, mh - 16);

      const winName = state.winner === 1 ? 'P1 墨锋剑客' : 'P2 赤影剑客';
      c.fillStyle = PAL.vermilion;
      c.font = '900 32px "Songti SC", "PingFang SC", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`⚔ ${winName} 胜出!`, W * 0.5, my + 54);

      c.fillStyle = PAL.ink;
      c.font = '900 40px Impact, serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, my + 106);

      c.font = '700 14px "PingFang SC", sans-serif';
      c.fillStyle = PAL.inkMid;
      c.fillText(
        `全场最高连弹: ${state.maxRally} 回合 · P1完美弹反 ${state.p1.perfects}次 ｜ P2完美弹反 ${state.p2.perfects}次`,
        W * 0.5,
        my + 154
      );
      const p1ms = state.p1.bestMs !== null ? `${state.p1.bestMs}ms` : '-';
      const p2ms = state.p2.bestMs !== null ? `${state.p2.bestMs}ms` : '-';
      c.fillText(`最佳弹反精度 — P1: ${p1ms} ｜ P2: ${p2ms}`, W * 0.5, my + 180);

      const bw = 220;
      const bh = 48;
      const bx = W * 0.5 - bw * 0.5;
      const by = my + mh - 70;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = PAL.vermilion;
      c.fillRect(bx, by, bw, bh);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.strokeRect(bx, by, bw, bh);

      c.fillStyle = PAL.paper;
      c.font = '900 18px "PingFang SC", serif';
      c.fillText('再战一局 (空格 / 点击)', W * 0.5, by + bh * 0.5 + 1);
      c.restore();
    }

    function render() {
      const m = getArenaMetrics();
      c.save();
      if (state.shake > 0) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawDojoBackground(m);

      // Parry rings
      const b = state.blade;
      const p1Dist = b && b.dir === -1 ? Math.abs(b.x - m.p1RingX) : 9999;
      const p2Dist = b && b.dir === 1 ? Math.abs(b.x - m.p2RingX) : 9999;
      drawParryRing(m.p1RingX, m.bladeY, m.ringR, m.perfectR, !!(b && b.dir === -1), state.p1, p1Dist);
      drawParryRing(m.p2RingX, m.bladeY, m.ringR, m.perfectR, !!(b && b.dir === 1), state.p2, p2Dist);

      // Swordsmen
      drawSwordsman(1, m.p1X, m.floorY, state.p1);
      drawSwordsman(2, m.p2X, m.floorY, state.p2);

      // Shockwaves
      for (const s of shockwaves) {
        const a = clamp(s.life / s.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = s.color;
        c.lineWidth = 4 * a;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Slash arcs
      for (const sl of slashArcs) {
        const a = clamp(sl.life / sl.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.translate(sl.x, sl.y);
        c.scale(sl.dir, 1);
        c.strokeStyle = sl.color;
        c.lineWidth = 9 * a;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(-18, 0, sl.radius, -1.1, 1.1);
        c.stroke();
        c.restore();
      }

      drawKiBlade();

      // Ink droplets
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

      // Floating calligraphy feedback
      for (const ft of floatingTexts) {
        const a = clamp(ft.life / (ft.maxLife * 0.45), 0, 1);
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 24px "Songti SC", "PingFang SC", serif';
        c.strokeStyle = PAL.paper;
        c.lineWidth = 5;
        c.strokeText(ft.text, ft.x, ft.y);
        c.fillStyle = ft.color;
        c.fillText(ft.text, ft.x, ft.y);
        if (ft.sub) {
          c.font = '800 13px "PingFang SC", sans-serif';
          c.fillStyle = PAL.ink;
          c.fillText(ft.sub, ft.x, ft.y + 22);
        }
        c.restore();
      }

      if (state.flash > 0) {
        c.fillStyle = `rgba(255, 253, 247, ${clamp(state.flash, 0, 0.45)})`;
        c.fillRect(0, 0, W, H);
      }

      c.restore();

      drawScoreboardAndKeycaps(m);
      drawCenterBanner();
      if (state.phase === 'matchover') drawMatchOver();
    }

    function mapKey(e) {
      const code = e.code || '';
      const k = (e.key || '').toLowerCase();
      if (code === 'KeyF' || k === 'f') return { player: 1, tag: 'F' };
      if (code === 'KeyJ' || k === 'j') return { player: 2, tag: 'J' };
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
        heldKeys.add(m.tag);
        handleParry(m.player);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const m = mapKey(e);
      if (m) heldKeys.delete(m.tag);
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
      handleParry(px < rect.width * 0.5 ? 1 : 2);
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
