// p020 - 双人炸弹传球狂潮 (2P Hot Potato Bomb)
// Visual Style: 复古美式漫画波普 (Retro American Comic Book Pop-Art)
// Palette: ['#fff3c4', '#dc2626', '#1d4ed8']

export default {
  id: 'p020',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      cream: '#fff3c4',
      creamDark: '#f4df9a',
      panelBg: '#fff8dc',
      p1: '#dc2626',
      p1Light: '#fca5a5',
      p2: '#1d4ed8',
      p2Light: '#93c5fd',
      yellow: '#facc15',
      orange: '#f97316',
      ink: '#111111',
      white: '#ffffff',
      mint: '#10b981',
    };

    const WINS_NEEDED = 3; // BO5 (五局三胜)
    const PLAYER_R = 20;
    const BOMB_R = 14;
    const BASE_SPD = 248;
    const CARRIER_BONUS = 1.2;
    const heldKeys = new Set();

    let state = null;
    let halftonePat = null;
    let rematchBtn = { x: 0, y: 0, w: 0, h: 0 };
    let roundBtn = { x: 0, y: 0, w: 0, h: 0 };
    let hoveredBtn = '';

    function makeHalftonePattern() {
      const p = document.createElement('canvas');
      p.width = 16;
      p.height = 16;
      const g = p.getContext('2d');
      g.fillStyle = 'rgba(17, 17, 17, 0.065)';
      g.beginPath();
      g.arc(4, 4, 1.5, 0, Math.PI * 2);
      g.arc(12, 12, 1.5, 0, Math.PI * 2);
      g.fill();
      return c.createPattern(p, 'repeat');
    }

    function getArena() {
      const top = 66;
      const bot = 48;
      const side = Math.max(18, Math.min(34, W * 0.03));
      const x = side;
      const y = top;
      const w = Math.max(260, W - side * 2);
      const h = Math.max(180, H - top - bot);
      return { x, y, w, h, cx: x + w * 0.5, cy: y + h * 0.5 };
    }

    function buildBumpers(roundNum, arena) {
      const layout = (roundNum - 1) % 4;
      const { x, y, w, h, cx, cy } = arena;
      const r = clamp(Math.min(w, h) * 0.068, 18, 28);
      if (layout === 0) {
        return [
          { x: cx - w * 0.2, y: cy - h * 0.2, r, color: PAL.yellow, bounce: 0 },
          { x: cx + w * 0.2, y: cy + h * 0.2, r, color: PAL.yellow, bounce: 0 },
          { x: cx - w * 0.2, y: cy + h * 0.2, r: r * 0.82, color: PAL.orange, bounce: 0 },
          { x: cx + w * 0.2, y: cy - h * 0.2, r: r * 0.82, color: PAL.orange, bounce: 0 },
        ];
      }
      if (layout === 1) {
        return [
          { x: cx, y: cy, r: r * 1.25, color: PAL.yellow, bounce: 0 },
          { x: x + w * 0.22, y: cy, r: r * 0.8, color: PAL.orange, bounce: 0 },
          { x: x + w * 0.78, y: cy, r: r * 0.8, color: PAL.orange, bounce: 0 },
        ];
      }
      if (layout === 2) {
        return [
          { x: cx, y: cy - h * 0.24, r, color: PAL.yellow, bounce: 0 },
          { x: cx, y: cy + h * 0.24, r, color: PAL.yellow, bounce: 0 },
          { x: x + w * 0.16, y: y + h * 0.22, r: r * 0.75, color: PAL.orange, bounce: 0 },
          { x: x + w * 0.84, y: y + h * 0.78, r: r * 0.75, color: PAL.orange, bounce: 0 },
        ];
      }
      return [
        { x: cx - w * 0.16, y: cy, r: r * 0.95, color: PAL.yellow, bounce: 0 },
        { x: cx + w * 0.16, y: cy, r: r * 0.95, color: PAL.yellow, bounce: 0 },
        { x: cx, y: cy - h * 0.26, r: r * 0.75, color: PAL.orange, bounce: 0 },
        { x: cx, y: cy + h * 0.26, r: r * 0.75, color: PAL.orange, bounce: 0 },
      ];
    }

    function createPlayer(id, x, y, fx, color) {
      return {
        id,
        x, y,
        vx: 0, vy: 0,
        fx, fy: 0,
        color,
        dashTimer: 0,
        dashCd: 0,
        deflectWindow: 0,
        throwAnim: 0,
        turboTimer: 0,
        charred: false,
        walkPhase: 0,
        trail: [],
      };
    }

    function startRound(roundNum, initialOwner) {
      const arena = getArena();
      const fuseTotal = 9.5 + Math.random() * 4.2;
      const p1 = createPlayer(1, arena.x + arena.w * 0.2, arena.cy, 1, PAL.p1);
      const p2 = createPlayer(2, arena.x + arena.w * 0.8, arena.cy, -1, PAL.p2);
      const owner = initialOwner || (Math.random() < 0.5 ? 1 : 2);
      const holder = owner === 1 ? p1 : p2;

      state.round = roundNum;
      state.phase = 'intro'; // 'intro' | 'playing' | 'boom' | 'roundover' | 'matchover'
      state.introTimer = 1.05;
      state.boomTimer = 0;
      state.hitStop = 0;
      state.shake = 0;
      state.flash = 0;
      state.roundWinner = 0;
      state.passes = 0;
      state.arena = arena;
      state.bumpers = buildBumpers(roundNum, arena);
      state.p1 = p1;
      state.p2 = p2;
      state.bomb = {
        mode: 'held', // 'held' | 'thrown' | 'loose'
        owner,
        x: holder.x,
        y: holder.y - 26,
        vx: 0,
        vy: 0,
        fuse: fuseTotal,
        fuseTotal,
        passCd: 0.45,
        selfPickCd: 0,
        bounces: 0,
        tickTimer: 0.4,
        lastCountNum: 4,
        rot: 0,
      };
      state.pickup = null;
      state.pickupSpawned = false;
      state.particles = [];
      state.bursts = [];

      addBurst(holder.x, holder.y - 42, `P${owner} 持弹!`, PAL.yellow, PAL.ink, 1.05);
      ctx.audio.sfx('bell', 'retro');
      ctx.reportState('playing');
      updateHud();
    }

    function resetMatch() {
      state = {
        scores: [0, 0],
        round: 1,
        matchWinner: 0,
        phase: 'intro',
      };
      ctx.reportScore(0);
      startRound(1, Math.random() < 0.5 ? 1 : 2);
    }

    function updateHud() {
      if (!state || !state.bomb) return;
      const holder = `P${state.bomb.owner}`;
      const danger = state.bomb.fuse <= 3.0 ? ` ⚠ ${state.bomb.fuse.toFixed(1)}s!` : '';
      ctx.setHudInfo(`P1 ${state.scores[0]}:${state.scores[1]} P2 · 第${state.round}局(五局三胜) · 持弹:${holder}${danger}`);
    }

    function addBurst(x, y, text, bg = PAL.yellow, fg = PAL.ink, scale = 1.0) {
      state.bursts.push({
        x, y, text, bg, fg,
        scale,
        life: 0.85,
        maxLife: 0.85,
        rot: (Math.random() - 0.5) * 0.28,
      });
    }

    function addParticles(x, y, count, colors, speed = 220, size = 5) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: size * (0.55 + Math.random() * 0.85),
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 0.28 + Math.random() * 0.42,
          maxLife: 0.7,
          star: Math.random() < 0.35,
          rot: Math.random() * Math.PI,
        });
      }
    }

    function getPlayer(id) {
      return id === 1 ? state.p1 : state.p2;
    }

    function getOther(id) {
      return id === 1 ? state.p2 : state.p1;
    }

    function transferBombTo(targetId, label, burstColor, knockDirX, knockDirY) {
      const b = state.bomb;
      const target = getPlayer(targetId);
      b.mode = 'held';
      b.owner = targetId;
      b.vx = 0;
      b.vy = 0;
      b.passCd = 0.42;
      b.bounces = 0;
      state.passes += 1;
      state.hitStop = 0.055;
      state.shake = Math.max(state.shake, 11);
      target.vx += knockDirX * 260;
      target.vy += knockDirY * 260;
      ctx.audio.sfx('hit', 'retro');
      addBurst(target.x, target.y - 36, label, burstColor, PAL.ink, 1.15);
      addParticles(target.x, target.y, 16, [PAL.yellow, target.color, PAL.white], 260, 6);
      updateHud();
    }

    function handleAction(playerId) {
      if (state.phase !== 'playing') return;
      const p = getPlayer(playerId);
      const other = getOther(playerId);
      const b = state.bomb;

      // Case 1: Player holds the bomb -> Stuff (close) OR Power Throw (range)
      if (b.mode === 'held' && b.owner === playerId) {
        if (b.passCd > 0) return;
        const d = dist(p.x, p.y, other.x, other.y);
        const dx = (other.x - p.x) / (d || 1);
        const dy = (other.y - p.y) / (d || 1);

        if (d < 92) {
          // Close-range lunge & stuff directly into opponent!
          p.vx += dx * 240;
          p.vy += dy * 240;
          p.throwAnim = 0.22;
          transferBombTo(other.id, 'STUFFED! 接招!', PAL.yellow, dx, dy);
          return;
        }

        // Power Throw with gentle smart aim-assist within ~26 degrees
        let dirX = p.fx;
        let dirY = p.fy;
        const dot = dirX * dx + dirY * dy;
        if (dot > 0.86) {
          dirX = lerp(dirX, dx, 0.52);
          dirY = lerp(dirY, dy, 0.52);
          const m = Math.hypot(dirX, dirY) || 1;
          dirX /= m;
          dirY /= m;
        }

        const throwSpd = 590;
        b.mode = 'thrown';
        b.owner = playerId; // Thrower remains accountable until opponent is hit!
        b.x = p.x + dirX * (PLAYER_R + 10);
        b.y = p.y + dirY * (PLAYER_R + 10);
        b.vx = dirX * throwSpd;
        b.vy = dirY * throwSpd;
        b.selfPickCd = 0.28;
        b.bounces = 0;
        p.throwAnim = 0.24;
        ctx.audio.sfx('slash', 'retro');
        addBurst(p.x, p.y - 34, 'PASS!', PAL.white, PAL.ink, 0.85);
        addParticles(b.x, b.y, 10, [PAL.yellow, PAL.orange, PAL.white], 180, 4);
        return;
      }

      // Case 2: Non-carrier (or thrower without bomb in hand) -> Comic Dash + Counter-Deflect!
      if (p.dashCd <= 0) {
        p.dashTimer = 0.16;
        p.dashCd = 0.72;
        p.deflectWindow = 0.2;
        const dashSpd = 560;
        p.vx = p.fx * dashSpd;
        p.vy = p.fy * dashSpd;
        ctx.audio.playNoise(0.07, 0.2, 1000, 4200);
        ctx.audio.playTone(460, 0.08, 'triangle', 0.22, 680);
        addBurst(p.x, p.y - 30, 'WHOOSH!', PAL.white, p.color, 0.8);
        addParticles(p.x, p.y, 10, [p.color, PAL.white, PAL.yellow], 190, 4);

        // Instant deflect check if a thrown bomb is right in front!
        tryDeflect(p);
      }
    }

    function tryDeflect(p) {
      const b = state.bomb;
      if (b.mode !== 'thrown' || b.owner === p.id) return false;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < PLAYER_R + BOMB_R + 30) {
        const other = getOther(p.id);
        const od = dist(p.x, p.y, other.x, other.y) || 1;
        const dx = (other.x - p.x) / od;
        const dy = (other.y - p.y) / od;
        const spd = Math.min(760, Math.hypot(b.vx, b.vy) * 1.25 + 110);
        b.owner = p.id;
        b.vx = dx * spd;
        b.vy = dy * spd;
        b.selfPickCd = 0.25;
        b.bounces = 0;
        p.deflectWindow = 0;
        state.passes += 1;
        state.hitStop = 0.065;
        state.shake = 14;
        ctx.audio.sfx('rim', 'retro');
        ctx.audio.playTone(720, 0.12, 'square', 0.24, 1100);
        addBurst(b.x, b.y - 22, 'SMACK! 拍回!', PAL.yellow, PAL.p1, 1.3);
        addParticles(b.x, b.y, 20, [PAL.yellow, PAL.white, p.color], 310, 6);
        updateHud();
        return true;
      }
      return false;
    }

    function explodeBomb() {
      const b = state.bomb;
      const victim = getPlayer(b.owner);
      const winnerId = b.owner === 1 ? 2 : 1;

      state.phase = 'boom';
      state.boomTimer = 1.45;
      state.roundWinner = winnerId;
      state.hitStop = 0.09;
      state.shake = 26;
      state.flash = 1.0;

      // Explode at victim if held, or chain-explode both bomb & victim if loose!
      const ex = b.mode === 'held' ? victim.x : b.x;
      const ey = b.mode === 'held' ? victim.y : b.y;
      victim.charred = true;
      victim.vx = (victim.x - state.arena.cx) * 2.2;
      victim.vy = (victim.y - state.arena.cy) * 2.2;

      ctx.audio.sfx('explosion', 'retro');
      addBurst(ex, ey - 10, 'KABOOM!!', PAL.p1, PAL.yellow, 1.75);
      addParticles(ex, ey, 46, [PAL.p1, PAL.yellow, PAL.orange, PAL.ink, PAL.white], 420, 9);
      if (b.mode !== 'held') {
        addBurst(victim.x, victim.y - 26, 'ZAP!!', PAL.yellow, PAL.p1, 1.35);
        addParticles(victim.x, victim.y, 28, [PAL.ink, PAL.p1, PAL.yellow], 300, 7);
      }

      state.scores[winnerId - 1] += 1;
      ctx.reportScore(Math.max(state.scores[0], state.scores[1]) * 100 + state.passes * 10);
      updateHud();
    }

    function resolveCircleBumpers(ent, rad, bounceMul = 0) {
      const { x, y, w, h } = state.arena;
      let hitWall = false;
      if (ent.x - rad < x) {
        ent.x = x + rad;
        if (bounceMul > 0) { ent.vx = Math.abs(ent.vx) * bounceMul; hitWall = true; }
        else ent.vx = Math.max(0, ent.vx);
      } else if (ent.x + rad > x + w) {
        ent.x = x + w - rad;
        if (bounceMul > 0) { ent.vx = -Math.abs(ent.vx) * bounceMul; hitWall = true; }
        else ent.vx = Math.min(0, ent.vx);
      }
      if (ent.y - rad < y) {
        ent.y = y + rad;
        if (bounceMul > 0) { ent.vy = Math.abs(ent.vy) * bounceMul; hitWall = true; }
        else ent.vy = Math.max(0, ent.vy);
      } else if (ent.y + rad > y + h) {
        ent.y = y + h - rad;
        if (bounceMul > 0) { ent.vy = -Math.abs(ent.vy) * bounceMul; hitWall = true; }
        else ent.vy = Math.min(0, ent.vy);
      }

      let hitBumper = false;
      for (const bp of state.bumpers) {
        const dx = ent.x - bp.x;
        const dy = ent.y - bp.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const minD = rad + bp.r;
        if (d < minD) {
          const nx = dx / d;
          const ny = dy / d;
          ent.x = bp.x + nx * minD;
          ent.y = bp.y + ny * minD;
          bp.bounce = 1.0;
          hitBumper = true;
          if (bounceMul > 0) {
            const dot = ent.vx * nx + ent.vy * ny;
            ent.vx = (ent.vx - 2 * dot * nx) * 1.06;
            ent.vy = (ent.vy - 2 * dot * ny) * 1.06;
          } else {
            ent.vx += nx * 165;
            ent.vy += ny * 165;
          }
        }
      }
      return { hitWall, hitBumper };
    }

    function updatePlayer(p, ix, iy, dt) {
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.deflectWindow = Math.max(0, p.deflectWindow - dt);
      p.throwAnim = Math.max(0, p.throwAnim - dt);
      p.turboTimer = Math.max(0, p.turboTimer - dt);

      const isCarrier = state.bomb.mode === 'held' && state.bomb.owner === p.id;
      const moveLen = Math.hypot(ix, iy);
      if (moveLen > 0) {
        p.fx = ix / moveLen;
        p.fy = iy / moveLen;
      }

      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.trail.push({ x: p.x, y: p.y, alpha: 0.55 });
      } else {
        const spd = BASE_SPD * (isCarrier ? CARRIER_BONUS : 1) * (p.turboTimer > 0 ? 1.28 : 1);
        const tvx = moveLen > 0 ? (ix / moveLen) * spd : 0;
        const tvy = moveLen > 0 ? (iy / moveLen) * spd : 0;
        p.vx = lerp(p.vx, tvx, clamp(dt * 12, 0, 1));
        p.vy = lerp(p.vy, tvy, clamp(dt * 12, 0, 1));
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (Math.hypot(p.vx, p.vy) > 35) p.walkPhase += dt * 15;

      const { hitBumper } = resolveCircleBumpers(p, PLAYER_R, 0);
      if (hitBumper) {
        ctx.audio.playTone(340, 0.08, 'triangle', 0.22, 560);
      }

      for (let i = p.trail.length - 1; i >= 0; i--) {
        p.trail[i].alpha -= dt * 3.5;
        if (p.trail[i].alpha <= 0) p.trail.splice(i, 1);
      }
    }

    function update(dt) {
      state.shake = Math.max(0, state.shake - dt * 38);
      state.flash = Math.max(0, state.flash - dt * 2.8);

      for (const bp of state.bumpers) {
        bp.bounce = Math.max(0, bp.bounce - dt * 5);
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        pt.rot += dt * 6;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.bursts.length - 1; i >= 0; i--) {
        const bu = state.bursts[i];
        bu.y -= 26 * dt;
        bu.life -= dt;
        if (bu.life <= 0) state.bursts.splice(i, 1);
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      if (state.phase === 'intro') {
        state.introTimer -= dt;
        if (state.introTimer <= 0) {
          state.phase = 'playing';
          addBurst(state.arena.cx, state.arena.cy, 'GO!! 开传!', PAL.yellow, PAL.p1, 1.35);
          ctx.audio.playTone(740, 0.16, 'square', 0.22, 980);
        }
        return;
      }

      if (state.phase === 'boom') {
        state.boomTimer -= dt;
        state.p1.x += state.p1.vx * dt * 0.25;
        state.p1.y += state.p1.vy * dt * 0.25;
        state.p2.x += state.p2.vx * dt * 0.25;
        state.p2.y += state.p2.vy * dt * 0.25;
        resolveCircleBumpers(state.p1, PLAYER_R, 0);
        resolveCircleBumpers(state.p2, PLAYER_R, 0);
        if (state.boomTimer <= 0) {
          if (state.scores[state.roundWinner - 1] >= WINS_NEEDED) {
            state.phase = 'matchover';
            state.matchWinner = state.roundWinner;
            ctx.audio.sfx('win', 'retro');
            ctx.reportState('won');
          } else {
            state.phase = 'roundover';
            ctx.audio.sfx('score', 'retro');
          }
        }
        return;
      }

      if (state.phase !== 'playing') return;

      // Read simultaneous 2P movement inputs
      const p1x = (heldKeys.has('KeyD') ? 1 : 0) - (heldKeys.has('KeyA') ? 1 : 0);
      const p1y = (heldKeys.has('KeyS') ? 1 : 0) - (heldKeys.has('KeyW') ? 1 : 0);
      const p2x = (heldKeys.has('ArrowRight') ? 1 : 0) - (heldKeys.has('ArrowLeft') ? 1 : 0);
      const p2y = (heldKeys.has('ArrowDown') ? 1 : 0) - (heldKeys.has('ArrowUp') ? 1 : 0);

      updatePlayer(state.p1, p1x, p1y, dt);
      updatePlayer(state.p2, p2x, p2y, dt);

      // Player vs Player collision + body-tag bomb transfer!
      const p1 = state.p1, p2 = state.p2;
      const pdx = p2.x - p1.x;
      const pdy = p2.y - p1.y;
      const pd = Math.hypot(pdx, pdy) || 0.001;
      const minPD = PLAYER_R * 2;
      if (pd < minPD) {
        const nx = pdx / pd;
        const ny = pdy / pd;
        const overlap = (minPD - pd) * 0.5;
        p1.x -= nx * overlap;
        p1.y -= ny * overlap;
        p2.x += nx * overlap;
        p2.y += ny * overlap;

        if (state.bomb.mode === 'held' && state.bomb.passCd <= 0) {
          if (state.bomb.owner === 1) {
            transferBombTo(2, 'TAG! 塞给你!', PAL.yellow, nx, ny);
          } else {
            transferBombTo(1, 'TAG! 塞给你!', PAL.yellow, -nx, -ny);
          }
        }
      }

      // Active deflect checks during dash windows
      if (p1.deflectWindow > 0) tryDeflect(p1);
      if (p2.deflectWindow > 0) tryDeflect(p2);

      // Bomb fuse & ticking tension
      const b = state.bomb;
      b.passCd = Math.max(0, b.passCd - dt);
      b.selfPickCd = Math.max(0, b.selfPickCd - dt);
      b.fuse -= dt;

      const urgency = 1 - clamp(b.fuse / b.fuseTotal, 0, 1);
      b.tickTimer -= dt;
      if (b.tickTimer <= 0 && b.fuse > 0) {
        const interval = b.fuse <= 3.0 ? 0.17 : lerp(0.58, 0.24, urgency);
        b.tickTimer = interval;
        const freq = b.fuse <= 3.0 ? 780 + (3 - b.fuse) * 140 : lerp(420, 680, urgency);
        ctx.audio.playTone(freq, 0.055, 'square', b.fuse <= 3.0 ? 0.24 : 0.14);
        updateHud();
      }

      // Countdown popups at 3, 2, 1
      const cNum = Math.ceil(b.fuse);
      if (cNum <= 3 && cNum >= 1 && cNum < b.lastCountNum) {
        b.lastCountNum = cNum;
        addBurst(b.x, b.y - 38, `${cNum}!!`, PAL.p1, PAL.yellow, 1.25);
        state.shake = Math.max(state.shake, 7);
      }

      // Fuse spark particles
      if (Math.random() < (b.fuse <= 3.0 ? 0.9 : 0.5)) {
        addParticles(b.x + 8, b.y - 16, 1, [PAL.yellow, PAL.orange, PAL.white], 110, 3.2);
      }

      // Spawn one surprise comic pickup around mid-round
      if (!state.pickupSpawned && b.fuse < b.fuseTotal * 0.58) {
        state.pickupSpawned = true;
        const type = Math.random() < 0.58 ? 'turbo' : 'shortfuse';
        state.pickup = {
          x: state.arena.cx + (Math.random() - 0.5) * state.arena.w * 0.45,
          y: state.arena.cy + (Math.random() - 0.5) * state.arena.h * 0.42,
          type,
          r: 15,
          pulse: 0,
        };
      }

      if (state.pickup) {
        state.pickup.pulse += dt * 6;
        for (const pl of [p1, p2]) {
          if (dist(pl.x, pl.y, state.pickup.x, state.pickup.y) < PLAYER_R + state.pickup.r) {
            if (state.pickup.type === 'turbo') {
              pl.turboTimer = 2.8;
              addBurst(pl.x, pl.y - 34, '⚡ 涡轮鞋!', PAL.yellow, PAL.ink, 1.1);
              ctx.audio.sfx('coin', 'retro');
            } else {
              b.fuse = Math.max(1.2, b.fuse - 1.8);
              addBurst(state.pickup.x, state.pickup.y - 24, '🔥 导火索-1.8s!', PAL.p1, PAL.yellow, 1.2);
              ctx.audio.sfx('laser', 'retro');
              state.shake = 10;
            }
            addParticles(state.pickup.x, state.pickup.y, 14, [PAL.yellow, PAL.white, pl.color], 220, 5);
            state.pickup = null;
            break;
          }
        }
      }

      // Bomb motion
      if (b.mode === 'held') {
        const holder = getPlayer(b.owner);
        b.x = holder.x + holder.fx * 12;
        b.y = holder.y - 22 + Math.sin(performance.now() * 0.015) * 2;
      } else if (b.mode === 'thrown' || b.mode === 'loose') {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += Math.hypot(b.vx, b.vy) * 0.012 * dt;
        const drag = b.mode === 'thrown' ? 0.986 : 0.92;
        b.vx *= Math.pow(drag, dt * 60);
        b.vy *= Math.pow(drag, dt * 60);

        const { hitWall, hitBumper } = resolveCircleBumpers(b, BOMB_R, 0.88);
        if (hitWall || hitBumper) {
          b.bounces += 1;
          ctx.audio.playTone(hitBumper ? 520 : 280, 0.08, 'triangle', 0.25, hitBumper ? 780 : 180);
          addParticles(b.x, b.y, 8, [PAL.yellow, PAL.white], 160, 4);
          if (hitBumper) addBurst(b.x, b.y - 18, 'BOING!', PAL.yellow, PAL.ink, 0.9);
        }

        if (b.mode === 'thrown' && Math.hypot(b.vx, b.vy) < 120) {
          b.mode = 'loose';
        }

        // Check bomb hit against both players
        const target = getOther(b.owner);
        if (dist(b.x, b.y, target.x, target.y) < PLAYER_R + BOMB_R + 2) {
          const spd = Math.hypot(b.vx, b.vy) || 1;
          transferBombTo(
            target.id,
            b.mode === 'thrown' ? 'GOTCHA! 中招!' : 'WHOOPS! 踩雷!',
            PAL.yellow,
            b.vx / spd,
            b.vy / spd
          );
        } else {
          // Owner can pick their own loose/thrown bomb back up after brief grace
          const ownerP = getPlayer(b.owner);
          if (b.selfPickCd <= 0 && dist(b.x, b.y, ownerP.x, ownerP.y) < PLAYER_R + BOMB_R) {
            b.mode = 'held';
            b.passCd = 0.22;
            ctx.audio.sfx('click', 'retro');
          }
        }
      }

      if (b.fuse <= 0) {
        explodeBomb();
      }
    }

    function drawComicStarburst(x, y, rOuter, rInner, points, fill, stroke = PAL.ink, lw = 3) {
      c.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const ang = (i * Math.PI) / points;
        const rad = i % 2 === 0 ? rOuter : rInner;
        const px = x + Math.cos(ang) * rad;
        const py = y + Math.sin(ang) * rad;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      if (lw > 0) {
        c.strokeStyle = stroke;
        c.lineWidth = lw;
        c.stroke();
      }
    }

    function drawComicBackdrop() {
      const a = state.arena;
      // Outer comic page cream paper
      c.fillStyle = PAL.creamDark;
      c.fillRect(0, 0, W, H);
      if (halftonePat) {
        c.fillStyle = halftonePat;
        c.fillRect(0, 0, W, H);
      }

      // Arena comic panel offset hard ink shadow
      c.fillStyle = PAL.ink;
      c.fillRect(a.x + 6, a.y + 6, a.w, a.h);

      // Main comic panel interior
      c.fillStyle = PAL.cream;
      c.fillRect(a.x, a.y, a.w, a.h);

      // Radial pop-art speed rays in background (subtle warm cream)
      c.save();
      c.beginPath();
      c.rect(a.x, a.y, a.w, a.h);
      c.clip();

      c.translate(a.cx, a.cy);
      const rays = 20;
      const maxR = Math.hypot(a.w, a.h);
      c.fillStyle = 'rgba(249, 115, 22, 0.065)';
      for (let i = 0; i < rays; i += 2) {
        const a1 = (i / rays) * Math.PI * 2;
        const a2 = ((i + 1) / rays) * Math.PI * 2;
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, maxR, a1, a2);
        c.closePath();
        c.fill();
      }
      c.restore();

      if (halftonePat) {
        c.fillStyle = halftonePat;
        c.fillRect(a.x, a.y, a.w, a.h);
      }

      // Center court comic circle & split line
      c.save();
      c.strokeStyle = 'rgba(17, 17, 17, 0.14)';
      c.lineWidth = 2.5;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(a.cx, a.y + 12);
      c.lineTo(a.cx, a.y + a.h - 12);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.arc(a.cx, a.cy, Math.min(a.w, a.h) * 0.18, 0, Math.PI * 2);
      c.stroke();
      c.restore();

      // Critical panic red border vignette when fuse <= 3.0s
      if (state.phase === 'playing' && state.bomb.fuse <= 3.0) {
        const pulse = 0.25 + Math.abs(Math.sin(performance.now() * 0.016)) * 0.35;
        c.save();
        c.strokeStyle = `rgba(220, 38, 38, ${pulse})`;
        c.lineWidth = 14;
        c.strokeRect(a.x + 7, a.y + 7, a.w - 14, a.h - 14);
        c.restore();
      }

      // Thick comic ink frame border
      c.strokeStyle = PAL.ink;
      c.lineWidth = 4;
      c.strokeRect(a.x, a.y, a.w, a.h);
    }

    function drawBumpers() {
      for (const bp of state.bumpers) {
        const s = 1 + bp.bounce * 0.22;
        c.save();
        c.translate(bp.x, bp.y);
        c.scale(s, s);
        // Hard ink shadow
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.arc(4, 4, bp.r, 0, Math.PI * 2);
        c.fill();
        // Bumper body
        c.fillStyle = bp.color;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 3.5;
        c.beginPath();
        c.arc(0, 0, bp.r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        // Inner pop-art star emblem
        drawComicStarburst(0, 0, bp.r * 0.56, bp.r * 0.26, 6, PAL.white, PAL.ink, 2);
        c.restore();
      }
    }

    function drawPickup() {
      const pk = state.pickup;
      if (!pk) return;
      const bob = Math.sin(pk.pulse) * 3;
      c.save();
      c.translate(pk.x, pk.y + bob);
      drawComicStarburst(0, 0, pk.r + 7, pk.r - 1, 8, pk.type === 'turbo' ? PAL.yellow : PAL.p1, PAL.ink, 2.5);
      c.fillStyle = pk.type === 'turbo' ? PAL.ink : PAL.yellow;
      c.font = 'bold 14px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(pk.type === 'turbo' ? '⚡' : '🔥', 0, 1);
      c.restore();
    }

    function drawPlayer(p) {
      // Dash afterimage trail
      for (const tr of p.trail) {
        c.save();
        c.globalAlpha = tr.alpha * 0.4;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(tr.x, tr.y, PLAYER_R * 0.9, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      const isCarrier = state.bomb.mode === 'held' && state.bomb.owner === p.id;
      const bob = Math.sin(p.walkPhase) * 2.5;
      const kPre = p.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', p.x, 7.2, 200) : p.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', p.y, 7.2, 200) : p.y;

      c.save();
      c.translate(vx, vy);

      // Deflect ring flash when active
      if (p.deflectWindow > 0) {
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, PLAYER_R + 14, 0, Math.PI * 2);
        c.stroke();
      }

      // Turbo aura
      if (p.turboTimer > 0) {
        drawComicStarburst(0, 0, PLAYER_R + 11, PLAYER_R + 3, 10, 'rgba(250, 204, 21, 0.55)', PAL.ink, 1.5);
      }

      // Dash cooldown arc under feet
      if (p.dashCd > 0) {
        const pct = 1 - p.dashCd / 0.72;
        c.strokeStyle = p.color;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, PLAYER_R + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        c.stroke();
      }

      // Comic ground shadow
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.ellipse(3, PLAYER_R * 0.72, PLAYER_R * 0.85, 7, 0, 0, Math.PI * 2);
      c.fill();

      // Aim arrow chevron
      const ang = Math.atan2(p.fy, p.fx);
      c.save();
      c.rotate(ang);
      c.fillStyle = isCarrier ? PAL.yellow : PAL.white;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(PLAYER_R + 11, 0);
      c.lineTo(PLAYER_R + 2, -6);
      c.lineTo(PLAYER_R + 2, 6);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();

      // Body circle (comic hero silhouette with bold ink outline)
      c.translate(0, bob * 0.5);
      c.fillStyle = p.charred ? '#262626' : p.color;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(0, 0, PLAYER_R, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Comic specular highlight crescent
      if (!p.charred) {
        c.fillStyle = 'rgba(255,255,255,0.28)';
        c.beginPath();
        c.arc(-6, -6, 7, 0, Math.PI * 2);
        c.fill();
      }

      // Expressive comic eyes looking in facing direction
      const ex = p.fx * 4;
      const ey = p.fy * 3 - 2;
      if (p.charred) {
        // Comically charred X-X dizzy eyes
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 2.5;
        for (const ox of [-6, 6]) {
          c.beginPath();
          c.moveTo(ox - 3, -4); c.lineTo(ox + 3, 2);
          c.moveTo(ox + 3, -4); c.lineTo(ox - 3, 2);
          c.stroke();
        }
      } else {
        c.fillStyle = PAL.white;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(ex - 6, ey, 5, 0, Math.PI * 2);
        c.arc(ex + 6, ey, 5, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.arc(ex - 6 + p.fx * 1.8, ey + p.fy * 1.5, 2.2, 0, Math.PI * 2);
        c.arc(ex + 6 + p.fx * 1.8, ey + p.fy * 1.5, 2.2, 0, Math.PI * 2);
        c.fill();

        // Sweat / panic mouth if holding bomb!
        if (isCarrier) {
          c.fillStyle = PAL.ink;
          c.beginPath();
          c.ellipse(ex, ey + 9, 5, 3.5, 0, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Player tag pill below
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.roundRect(-14, PLAYER_R + 2, 28, 14, 4);
      c.fill();
      c.fillStyle = PAL.white;
      c.font = 'bold 10px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`P${p.id}`, 0, PLAYER_R + 9.5);

      c.restore();
    }

    function drawBomb() {
      if (state.phase === 'boom' || state.phase === 'roundover' || state.phase === 'matchover') return;
      const b = state.bomb;
      const ownerP = getPlayer(b.owner);
      const bx = ctx.smoothNet ? ctx.smoothNet('ball_x', b.x, 13.5, 220) : b.x;
      const by = ctx.smoothNet ? ctx.smoothNet('ball_y', b.y, 13.5, 220) : b.y;

      // If bomb is thrown or loose, draw comic dashed accountability tether to its owner!
      if (b.mode !== 'held') {
        const oPre = ownerP.id === 1 ? 'p1' : 'p2';
        const ox = ctx.smoothNet ? ctx.smoothNet(oPre + 'x', ownerP.x, 7.2, 200) : ownerP.x;
        const oy = ctx.smoothNet ? ctx.smoothNet(oPre + 'y', ownerP.y, 7.2, 200) : ownerP.y;
        c.save();
        c.strokeStyle = ownerP.color;
        c.lineWidth = 2.5;
        c.setLineDash([7, 6]);
        c.beginPath();
        c.moveTo(ox, oy);
        c.lineTo(bx, by);
        c.stroke();
        c.restore();
      }

      const urgency = 1 - clamp(b.fuse / b.fuseTotal, 0, 1);
      const pulseFreq = b.fuse <= 3.0 ? 0.026 : 0.012;
      const swell = 1 + Math.sin(performance.now() * pulseFreq) * (0.06 + urgency * 0.14);
      const flashRed = b.fuse <= 3.0 && Math.floor(performance.now() / 90) % 2 === 0;

      c.save();
      c.translate(bx, by);
      c.scale(swell, swell);

      // Danger glow ring under bomb
      if (b.fuse <= 3.0) {
        drawComicStarburst(0, 0, BOMB_R + 14, BOMB_R + 4, 10, 'rgba(220, 38, 38, 0.35)', PAL.p1, 1.5);
      }

      // Hard shadow
      c.fillStyle = 'rgba(17,17,17,0.35)';
      c.beginPath();
      c.arc(3, 4, BOMB_R, 0, Math.PI * 2);
      c.fill();

      // Fuse cap
      c.fillStyle = '#4b5563';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.fillRect(-5, -BOMB_R - 5, 10, 7);
      c.strokeRect(-5, -BOMB_R - 5, 10, 7);

      // Burning curved fuse rope (shortens as fuse burns!)
      const fuseLen = clamp(b.fuse / b.fuseTotal, 0.08, 1) * 18;
      c.strokeStyle = '#d97706';
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0, -BOMB_R - 5);
      c.quadraticCurveTo(6, -BOMB_R - 8 - fuseLen * 0.5, 4 + fuseLen * 0.5, -BOMB_R - 5 - fuseLen);
      c.stroke();

      // Sputtering comic spark star at fuse tip
      const tipX = 4 + fuseLen * 0.5;
      const tipY = -BOMB_R - 5 - fuseLen;
      drawComicStarburst(tipX, tipY, 7 + Math.random() * 3, 3, 6, PAL.yellow, PAL.p1, 1.4);

      // Cast-iron cartoon bomb sphere
      c.fillStyle = flashRed ? PAL.p1 : '#18181b';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3.2;
      c.beginPath();
      c.arc(0, 0, BOMB_R, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Gloss highlight
      c.fillStyle = PAL.white;
      c.beginPath();
      c.ellipse(-5, -5, 4, 2.5, -0.6, 0, Math.PI * 2);
      c.fill();

      // Bomb face / skull warning
      c.fillStyle = flashRed ? PAL.yellow : PAL.p1;
      c.font = 'bold 11px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(b.fuse <= 3.0 ? Math.ceil(b.fuse).toString() : '!', 1, 2);

      c.restore();
    }

    function drawHeaderAndFooter() {
      const a = state.arena;

      // Top Comic Banner
      c.save();
      // P1 Red Box
      c.fillStyle = PAL.ink;
      c.fillRect(a.x + 3, 13, 162, 40);
      c.fillStyle = PAL.p1;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.fillRect(a.x, 10, 162, 40);
      c.strokeRect(a.x, 10, 162, 40);
      c.fillStyle = PAL.white;
      c.font = 'bold 15px sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('P1 红队', a.x + 10, 30);
      for (let i = 0; i < WINS_NEEDED; i++) {
        c.fillStyle = i < state.scores[0] ? PAL.yellow : 'rgba(0,0,0,0.3)';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(a.x + 92 + i * 22, 30, 7.5, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }

      // P2 Blue Box
      const p2x = a.x + a.w - 162;
      c.fillStyle = PAL.ink;
      c.fillRect(p2x + 3, 13, 162, 40);
      c.fillStyle = PAL.p2;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.fillRect(p2x, 10, 162, 40);
      c.strokeRect(p2x, 10, 162, 40);
      c.fillStyle = PAL.white;
      c.font = 'bold 15px sans-serif';
      c.textAlign = 'right';
      c.fillText('P2 蓝队', p2x + 152, 30);
      for (let i = 0; i < WINS_NEEDED; i++) {
        c.fillStyle = i < state.scores[1] ? PAL.yellow : 'rgba(0,0,0,0.3)';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(p2x + 22 + i * 22, 30, 7.5, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }

      // Center Fuse Tension Meter Banner
      const midW = Math.max(120, p2x - (a.x + 162) - 24);
      const midX = W * 0.5 - midW * 0.5;
      c.fillStyle = PAL.ink;
      c.fillRect(midX + 3, 13, midW, 40);
      c.fillStyle = PAL.yellow;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.fillRect(midX, 10, midW, 40);
      c.strokeRect(midX, 10, midW, 40);

      const b = state.bomb;
      const pct = clamp(b.fuse / b.fuseTotal, 0, 1);
      // Tension bar
      const barPad = 10;
      const barW = midW - barPad * 2;
      c.fillStyle = PAL.ink;
      c.fillRect(midX + barPad, 34, barW, 10);
      c.fillStyle = b.fuse <= 3.0 ? PAL.p1 : PAL.orange;
      c.fillRect(midX + barPad + 2, 36, Math.max(0, (barW - 4) * pct), 6);

      c.fillStyle = PAL.ink;
      c.font = 'bold 12px monospace';
      c.textAlign = 'center';
      const statusTxt = b.fuse <= 3.0
        ? `💣 危险! ${b.fuse.toFixed(1)}s`
        : `第${state.round}局 · 持弹: P${b.owner} · 传球:${state.passes}`;
      c.fillText(statusTxt, W * 0.5, 23);

      // Footer keycap bar
      const fy = a.y + a.h + 10;
      const bw = Math.min(256, Math.floor((a.w - 10) * 0.5));
      const p1Txt = bw < 220 ? 'WASD + F 传/拍' : 'WASD 移动 + F 投掷/闪避拍回';
      const p2Txt = bw < 220 ? 'IJKL + Enter' : 'IJKL 移动 + Enter 投掷/拍回';
      drawComicKeyBadge(a.x, fy, bw, 'P1', p1Txt, PAL.p1, heldKeys.has('KeyF'));
      drawComicKeyBadge(a.x + a.w - bw, fy, bw, 'P2', p2Txt, PAL.p2, heldKeys.has('Enter') || heldKeys.has('NumpadEnter'));
      c.restore();
    }

    function drawComicKeyBadge(x, y, w, tag, text, color, active) {
      const h = 28;
      c.save();
      c.fillStyle = PAL.ink;
      c.fillRect(x + 2, y + 2, w, h);
      c.fillStyle = active ? PAL.yellow : PAL.white;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.4;
      c.fillRect(x, y, w, h);
      c.strokeRect(x, y, w, h);

      c.fillStyle = color;
      c.fillRect(x, y, 36, h);
      c.strokeRect(x, y, 36, h);

      c.fillStyle = PAL.white;
      c.font = 'bold 12px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(tag, x + 18, y + h * 0.5);

      c.fillStyle = PAL.ink;
      c.font = 'bold 11px sans-serif';
      c.textAlign = 'left';
      c.fillText(text, x + 44, y + h * 0.5 + 0.5);
      c.restore();
    }

    function drawComicButton(rect, label, bg, isHover) {
      c.save();
      const off = isHover ? 2 : 5;
      c.fillStyle = PAL.ink;
      c.fillRect(rect.x + off, rect.y + off, rect.w, rect.h);
      c.fillStyle = isHover ? PAL.yellow : bg;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3.5;
      c.fillRect(rect.x, rect.y, rect.w, rect.h);
      c.strokeRect(rect.x, rect.y, rect.w, rect.h);

      c.fillStyle = isHover ? PAL.ink : PAL.white;
      c.font = 'bold 16px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5);
      c.restore();
    }

    function drawOverlay() {
      if (state.phase !== 'roundover' && state.phase !== 'matchover') return;
      const isMatch = state.phase === 'matchover';
      const winId = isMatch ? state.matchWinner : state.roundWinner;
      const winColor = winId === 1 ? PAL.p1 : PAL.p2;

      c.save();
      c.fillStyle = 'rgba(17, 17, 17, 0.55)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(420, W - 40);
      const ch = 228;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      // Hard comic ink shadow
      c.fillStyle = PAL.ink;
      c.fillRect(cx + 8, cy + 8, cw, ch);

      // Card body
      c.fillStyle = PAL.cream;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 4.5;
      c.fillRect(cx, cy, cw, ch);
      c.strokeRect(cx, cy, cw, ch);

      // Header ribbon
      c.fillStyle = winColor;
      c.fillRect(cx, cy, cw, 56);
      c.strokeRect(cx, cy, cw, 56);

      c.fillStyle = PAL.yellow;
      c.font = 'bold 24px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(isMatch ? `🏆 P${winId} 漫画总冠军!` : `💥 P${winId} 赢得第${state.round}局!`, W * 0.5, cy + 28);

      c.fillStyle = PAL.ink;
      c.font = 'bold 22px monospace';
      c.fillText(`P1  ${state.scores[0]}  :  ${state.scores[1]}  P2`, W * 0.5, cy + 94);

      c.fillStyle = '#374151';
      c.font = 'bold 13px sans-serif';
      c.fillText(`本局极限传球 ${state.passes} 次 · 五局三胜制`, W * 0.5, cy + 126);

      const bw = 216, bh = 44;
      if (isMatch) {
        rematchBtn = { x: W * 0.5 - bw * 0.5, y: cy + ch - 68, w: bw, h: bh };
        roundBtn = { x: 0, y: 0, w: 0, h: 0 };
        drawComicButton(rematchBtn, '再来一局 (空格/回车)', winColor, hoveredBtn === 'rematch');
      } else {
        roundBtn = { x: W * 0.5 - bw * 0.5, y: cy + ch - 68, w: bw, h: bh };
        rematchBtn = { x: 0, y: 0, w: 0, h: 0 };
        drawComicButton(roundBtn, '下一回合 (空格/回车)', winColor, hoveredBtn === 'round');
      }
      c.restore();
    }

    function render() {
      c.clearRect(0, 0, W, H);
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawComicBackdrop();
      drawBumpers();
      drawPickup();
      drawPlayer(state.p1);
      drawPlayer(state.p2);
      drawBomb();

      // Comic ink particles
      for (const pt of state.particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.translate(pt.x, pt.y);
        c.rotate(pt.rot);
        if (pt.star) {
          drawComicStarburst(0, 0, pt.r * 1.6, pt.r * 0.65, 5, pt.color, PAL.ink, 1.5);
        } else {
          c.fillStyle = pt.color;
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(0, 0, pt.r, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
        c.restore();
      }

      // Pop-Art Onomatopoeia Starbursts
      for (const bu of state.bursts) {
        const t = 1 - bu.life / bu.maxLife;
        const pop = t < 0.18 ? lerp(0.4, 1.15, t / 0.18) : lerp(1.15, 0.95, (t - 0.18) / 0.82);
        c.save();
        c.translate(bu.x, bu.y);
        c.rotate(bu.rot);
        c.scale(bu.scale * pop, bu.scale * pop);
        c.globalAlpha = clamp(bu.life / 0.28, 0, 1);
        drawComicStarburst(0, 0, 44, 27, 10, bu.bg, PAL.ink, 3);
        c.fillStyle = bu.fg;
        c.font = '900 13px sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(bu.text, 0, 1);
        c.restore();
      }

      // Explosion flash
      if (state.flash > 0.02) {
        c.fillStyle = `rgba(255, 243, 196, ${state.flash * 0.65})`;
        c.fillRect(0, 0, W, H);
      }

      c.restore();
      drawHeaderAndFooter();
      drawOverlay();
    }

    // Strict e.code keyboard handling
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(e.code)) {
        e.preventDefault();
      }
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'roundover' && (e.code === 'Space' || e.code === 'Enter')) {
        ctx.audio.sfx('click', 'retro');
        startRound(state.round + 1, state.roundWinner);
        return;
      }
      if (state.phase === 'matchover' && (e.code === 'Space' || e.code === 'Enter')) {
        ctx.audio.sfx('click', 'retro');
        resetMatch();
        return;
      }

      if (e.code === 'KeyF') handleAction(1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') handleAction(2);
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    function getCanvasPt(e) {
      const r = view.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function hitRect(pt, r) {
      return r.w > 0 && pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
    }

    const onMove = (e) => {
      const pt = getCanvasPt(e);
      if (hitRect(pt, rematchBtn)) hoveredBtn = 'rematch';
      else if (hitRect(pt, roundBtn)) hoveredBtn = 'round';
      else hoveredBtn = '';
      view.canvas.style.cursor = hoveredBtn ? 'pointer' : 'default';
    };

    const onClick = (e) => {
      const pt = getCanvasPt(e);
      if (state.phase === 'matchover' && hitRect(pt, rematchBtn)) {
        ctx.audio.sfx('click', 'retro');
        resetMatch();
      } else if (state.phase === 'roundover' && hitRect(pt, roundBtn)) {
        ctx.audio.sfx('click', 'retro');
        startRound(state.round + 1, state.roundWinner);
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
      if (state && state.arena) {
        const old = state.arena;
        const next = getArena();
        const scalePlayer = (pl) => {
          pl.x = next.x + clamp((pl.x - old.x) / old.w, 0.08, 0.92) * next.w;
          pl.y = next.y + clamp((pl.y - old.y) / old.h, 0.08, 0.92) * next.h;
        };
        state.arena = next;
        state.bumpers = buildBumpers(state.round, next);
        scalePlayer(state.p1);
        scalePlayer(state.p2);
        if (state.bomb && state.bomb.mode !== 'held') {
          state.bomb.x = clamp(state.bomb.x, next.x + BOMB_R, next.x + next.w - BOMB_R);
          state.bomb.y = clamp(state.bomb.y, next.y + BOMB_R, next.y + next.h - BOMB_R);
        }
      }
    });

    halftonePat = makeHalftonePattern();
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
