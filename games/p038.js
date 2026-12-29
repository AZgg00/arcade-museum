// p038 (#146) - 双人踩头逃离岩浆 (2P Co-op Lava Climb)
// Visual Style: 16-bit火山神庙像素 (复古像素与CRT) | Palette: ['#1f1210', '#f97316', '#38bdf8']

export default {
  id: 'p038',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container, { pixelated: true });
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#1f1210',
      bgDeep: '#120908',
      pillar: '#2d1a16',
      pillarHi: '#3d241f',
      stoneDark: '#3b2823',
      stoneMid: '#5c4037',
      stoneHi: '#856054',
      crumble: '#7c4d3a',
      crumbleCrack: '#291510',
      lavaDeep: '#b91c1c',
      lavaMid: '#f97316',
      lavaTop: '#fde047',
      p1: '#f97316',
      p1Hi: '#fde047',
      p1Dark: '#9a3412',
      p2: '#38bdf8',
      p2Hi: '#e0f2fe',
      p2Dark: '#0369a1',
      jade: '#22c55e',
      gold: '#fbbf24',
      cream: '#fef3c7',
      red: '#ef4444',
    };

    // Logical 16-bit world dimensions
    const WORLD_W = 480;
    const VIEW_H = 340;
    const START_Y = 2080;
    const SUMMIT_Y = 120;
    const TOTAL_CLIMB = START_Y - SUMMIT_Y; // 1960px -> 100m

    // Tuned platformer physics
    const GRAVITY = 960;
    const MOVE_SPEED = 162;
    const JUMP_VY = -376;       // ~73px max single jump
    const BOOST_VY = -518;      // ~140px super head-bounce jump!
    const GEYSER_VY = -495;
    const PW = 18;
    const PH = 22;

    const layout = { ox: 0, oy: 0, scale: 1 };
    function computeLayout() {
      const topPad = 48;
      const botPad = 30;
      const availW = Math.max(260, W - 16);
      const availH = Math.max(200, H - topPad - botPad);
      layout.scale = Math.min(availW / WORLD_W, availH / VIEW_H);
      layout.ox = Math.floor((W - WORLD_W * layout.scale) * 0.5);
      layout.oy = Math.floor(topPad + (availH - VIEW_H * layout.scale) * 0.5);
    }

    // ==================== LEVEL BLUEPRINT ====================
    function buildTempleLevel() {
      // kind: 'solid' | 'crumble' | 'gate' | 'bridge'
      const platforms = [
        // Temple Base Floor (0m)
        { x: 0, y: START_Y, w: WORLD_W, h: 48, kind: 'solid' },

        // Zone 1: Warm-up + First Head-Bounce Shortcut (0m - 32m)
        { x: 36, y: 2022, w: 130, h: 16, kind: 'solid' },
        { x: 314, y: 2022, w: 130, h: 16, kind: 'solid' },
        { x: 175, y: 1964, w: 130, h: 16, kind: 'solid' },
        { x: 42, y: 1904, w: 112, h: 16, kind: 'solid' },
        { x: 326, y: 1904, w: 112, h: 16, kind: 'solid' },
        // High center head-bounce shortcut ledge (+104px from 1964!)
        { x: 176, y: 1852, w: 128, h: 16, kind: 'solid', sign: '⬆踩头捷径', ventLink: 'v1' },
        { x: 46, y: 1796, w: 116, h: 16, kind: 'crumble' },
        { x: 318, y: 1796, w: 116, h: 16, kind: 'crumble' },
        { x: 164, y: 1736, w: 152, h: 16, kind: 'solid' },
        { x: 34, y: 1676, w: 118, h: 16, kind: 'solid' },
        { x: 328, y: 1676, w: 118, h: 16, kind: 'solid' },
        { x: 178, y: 1616, w: 124, h: 16, kind: 'crumble' },
        { x: 58, y: 1552, w: 130, h: 16, kind: 'solid' },
        { x: 292, y: 1552, w: 130, h: 16, kind: 'solid' },

        // === CHECKPOINT GATE 1 (~33m, y=1488) ===
        { x: 0, y: 1488, w: 185, h: 18, kind: 'solid' },
        { x: 295, y: 1488, w: 185, h: 18, kind: 'solid' },
        { x: 185, y: 1488, w: 110, h: 18, kind: 'bridge', gateId: 1, active: false },
        // Overhead blocking stone gate (spans full shaft, opens on dual switch #1)
        { x: 10, y: 1378, w: WORLD_W - 20, h: 20, kind: 'gate', gateId: 1, active: true },

        // Zone 2: Totem Climb Shaft (35m - 66m)
        { x: 170, y: 1430, w: 140, h: 16, kind: 'solid' },
        { x: 38, y: 1364, w: 122, h: 16, kind: 'solid' },
        { x: 320, y: 1364, w: 122, h: 16, kind: 'solid' },
        // Signature Head-Bounce Cliff (+106px!) with helper steam vent trigger
        { x: 144, y: 1258, w: 192, h: 16, kind: 'solid', sign: '⬆踩头搭梯!', ventLink: 'v2' },
        { x: 28, y: 1200, w: 108, h: 16, kind: 'crumble' },
        { x: 344, y: 1200, w: 108, h: 16, kind: 'crumble' },
        { x: 174, y: 1140, w: 132, h: 16, kind: 'solid' },
        { x: 52, y: 1080, w: 122, h: 16, kind: 'solid' },
        { x: 306, y: 1080, w: 122, h: 16, kind: 'solid' },
        { x: 184, y: 1020, w: 112, h: 16, kind: 'crumble' },
        { x: 40, y: 954, w: 120, h: 16, kind: 'solid' },
        { x: 320, y: 954, w: 120, h: 16, kind: 'solid' },
        { x: 165, y: 892, w: 150, h: 16, kind: 'solid' },

        // === CHECKPOINT GATE 2 (~66m, y=828) ===
        { x: 14, y: 828, w: 148, h: 18, kind: 'solid' },
        { x: 318, y: 828, w: 148, h: 18, kind: 'solid' },
        { x: 162, y: 828, w: 156, h: 18, kind: 'bridge', gateId: 2, active: false },
        { x: 10, y: 720, w: WORLD_W - 20, h: 20, kind: 'gate', gateId: 2, active: true },

        // Zone 3: Final Volcanic Summit Sprint (68m - 100m)
        { x: 172, y: 766, w: 136, h: 16, kind: 'solid' },
        { x: 44, y: 704, w: 112, h: 16, kind: 'crumble' },
        { x: 324, y: 704, w: 112, h: 16, kind: 'crumble' },
        { x: 166, y: 644, w: 148, h: 16, kind: 'solid' },
        // Second big head-bounce cliff (+104px) with helper steam vent!
        { x: 52, y: 540, w: 140, h: 16, kind: 'solid', sign: '⬆踩头起飞!', ventLink: 'v3' },
        { x: 288, y: 540, w: 140, h: 16, kind: 'solid' },
        { x: 176, y: 480, w: 128, h: 16, kind: 'crumble' },
        { x: 46, y: 420, w: 114, h: 16, kind: 'solid' },
        { x: 320, y: 420, w: 114, h: 16, kind: 'solid' },
        { x: 168, y: 360, w: 144, h: 16, kind: 'crumble' },
        { x: 56, y: 300, w: 122, h: 16, kind: 'solid' },
        { x: 302, y: 300, w: 122, h: 16, kind: 'solid' },
        { x: 164, y: 238, w: 152, h: 16, kind: 'solid', sign: '⬆神庙之巅!' },

        // === SUMMIT ALTAR (100m, y=132) ===
        { x: 64, y: SUMMIT_Y + 12, w: 352, h: 22, kind: 'solid', isSummit: true },
      ];

      // Initialize crumbling state on crumble platforms
      for (const p of platforms) {
        p.shake = 0;
        p.crumbleTimer = 0;
        p.respawnTimer = 0;
        p.broken = false;
      }

      // Dual synchronized rune pressure plates
      const switches = [
        { id: 's1a', gateId: 1, x: 54, y: 1488, w: 34, pressed: false, grace: 0, color: PAL.p1 },
        { id: 's1b', gateId: 1, x: 392, y: 1488, w: 34, pressed: false, grace: 0, color: PAL.p2 },
        { id: 's2a', gateId: 2, x: 58, y: 828, w: 34, pressed: false, grace: 0, color: PAL.p1 },
        { id: 's2b', gateId: 2, x: 388, y: 828, w: 34, pressed: false, grace: 0, color: PAL.p2 },
      ];

      // Helper steam vents (activate when partner climbs up a head-bounce cliff, or always active after gate)
      const vents = [
        { id: 'v1', x: 240, y: 1964, w: 32, active: false, autoActivateY: 1860 },
        { id: 'v2', x: 128, y: 1364, w: 34, active: false, autoActivateY: 1266 },
        { id: 'v3', x: 240, y: 644, w: 34, active: false, autoActivateY: 548 },
        { id: 'vSummit', x: 240, y: 238, w: 38, active: false, autoActivateY: 148 },
      ];

      // Collectible Golden Temple Idols
      const idols = [
        { x: 240, y: 1826, collected: false },
        { x: 96, y: 1650, collected: false },
        { x: 384, y: 1650, collected: false },
        { x: 240, y: 1232, collected: false },
        { x: 240, y: 994, collected: false },
        { x: 98, y: 678, collected: false },
        { x: 382, y: 678, collected: false },
        { x: 118, y: 514, collected: false },
        { x: 240, y: 334, collected: false },
        { x: 240, y: 210, collected: false },
      ];

      // Wall torches for cozy 16-bit volcanic ambiance
      const torches = [];
      for (let y = START_Y - 70; y >= SUMMIT_Y; y -= 140) {
        torches.push({ x: 16, y });
        torches.push({ x: WORLD_W - 16, y });
      }

      return { platforms, switches, vents, idols, torches };
    }

    // ==================== GAME STATE ====================
    const held = new Set();
    let state = 'playing'; // 'playing' | 'won' | 'gameover'
    let level = null;
    let players = [];
    let lavaY = START_Y + 110;
    let lavaStarted = false;
    let lavaFreeze = 0;
    let camY = START_Y - VIEW_H + 56;
    let hearts = 3;
    let maxAlt = 0;
    let gatesOpened = 0;
    let totalBounces = 0;
    let idolsCollected = 0;
    let elapsed = 0;
    let clock = 0;
    let shake = 0;
    let particles = [];
    let bubbles = [];
    let shouts = [];
    let restartRect = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRestart = false;

    const BOUNCE_QUIPS = ['踩头起飞!', '借脑袋一用!', '弹簧铁头功!', '搭人梯冲鸭!', '好兄弟垫脚!'];
    const SQUISH_QUIPS = ['哎哟我头!', '压扁啦>_<', '轻点踩啊!', '我成脚垫了!'];

    function makeExplorer(idx) {
      const isP1 = idx === 0;
      return {
        idx,
        name: isP1 ? 'P1 烈焰' : 'P2 寒冰',
        color: isP1 ? PAL.p1 : PAL.p2,
        hi: isP1 ? PAL.p1Hi : PAL.p2Hi,
        dark: isP1 ? PAL.p1Dark : PAL.p2Dark,
        x: isP1 ? 160 : 302,
        y: START_Y - PH,
        vx: 0,
        vy: 0,
        facing: isP1 ? 1 : -1,
        onGround: true,
        standingOnPartner: false,
        coyote: 0,
        jumpBuf: 0,
        squish: 0,
        stretch: 0,
        invuln: 0,
        walkAnim: 0,
        rescueMode: false,
        rescueTimer: 0,
        bounceCount: 0,
        steppedOnCount: 0,
        atSummit: false,
      };
    }

    function resetGame() {
      level = buildTempleLevel();
      players = [makeExplorer(0), makeExplorer(1)];
      lavaY = START_Y + 95;
      lavaStarted = false;
      lavaFreeze = 0;
      camY = START_Y - VIEW_H + 56;
      hearts = 3;
      maxAlt = 0;
      gatesOpened = 0;
      totalBounces = 0;
      idolsCollected = 0;
      elapsed = 0;
      shake = 0;
      particles = [];
      shouts = [];
      bubbles = [];
      for (let i = 0; i < 14; i++) {
        bubbles.push({
          x: Math.random() * WORLD_W,
          r: 3 + Math.random() * 6,
          phase: Math.random() * Math.PI * 2,
          speed: 1.5 + Math.random() * 2,
        });
      }
      state = 'playing';
      ctx.reportState('playing');
      ctx.reportScore(0);
      addShout(240, START_Y - 52, '快向上爬！互相踩头可以超级二段跳！', PAL.lavaTop, 2.6);
      ctx.setHudInfo('高度 0m / 100m ｜ ❤️❤️❤️ ｜ 合作冲向神庙之巅！');
    }

    // ==================== FX HELPERS ====================
    function addPxParticles(x, y, color, count = 8, speed = 110, grav = 280) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.9);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          grav,
          color,
          size: 2 + Math.floor(Math.random() * 3),
          life: 0.28 + Math.random() * 0.35,
          maxLife: 0.65,
        });
      }
    }

    function addShout(x, y, text, color = PAL.cream, life = 1.3) {
      shouts.push({ x, y, text, color, life, maxLife: life, vy: -24 });
    }

    // ==================== INPUT ====================
    function onKeyDown(e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      held.add(e.code);

      if (state !== 'playing') {
        if (['Space', 'Enter', 'KeyR'].includes(e.code)) {
          ctx.audio.sfx('click', 'retro');
          resetGame();
        }
        return;
      }

      // P1 Jump: W / F / Space
      if (e.code === 'KeyW' || e.code === 'KeyF' || e.code === 'Space') {
        players[0].jumpBuf = 0.14;
      }
      // P2 Jump: ArrowUp (mapped from KeyI) / Enter (mapped from KeyO)
      if (e.code === 'ArrowUp' || e.code === 'Enter') {
        players[1].jumpBuf = 0.14;
      }
    }

    function onKeyUp(e) {
      held.delete(e.code);
    }

    ctx.onKey(onKeyDown, 'keydown');
    ctx.onKey(onKeyUp, 'keyup');

    function getCanvasPt(ev) {
      const rect = view.canvas.getBoundingClientRect();
      return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
    }

    function inRect(pt, r) {
      return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
    }

    function onPointerDown(ev) {
      if (state === 'playing') return;
      const pt = getCanvasPt(ev);
      if (inRect(pt, restartRect)) {
        ctx.audio.sfx('click', 'retro');
        resetGame();
      }
    }

    function onPointerMove(ev) {
      hoverRestart = state !== 'playing' && inRect(getCanvasPt(ev), restartRect);
    }

    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
    });

    // ==================== UPDATE LOOP ====================
    function isSolidPlatform(pl) {
      if (pl.kind === 'bridge') return pl.active;
      if (pl.kind === 'gate') return pl.active;
      if (pl.kind === 'crumble') return !pl.broken;
      return true;
    }

    function computeScore() {
      return Math.round(maxAlt * 10 + idolsCollected * 150 + gatesOpened * 300 + totalBounces * 40 + hearts * 200);
    }

    function updatePlayer(p, other, left, right, dt) {
      if (p.invuln > 0) p.invuln -= dt;
      if (p.squish > 0) p.squish = Math.max(0, p.squish - dt * 3.8);
      if (p.stretch > 0) p.stretch = Math.max(0, p.stretch - dt * 4.5);
      if (p.jumpBuf > 0) p.jumpBuf = Math.max(0, p.jumpBuf - dt);

      // Rescue bubble floats back to surviving partner!
      if (p.rescueMode) {
        p.rescueTimer -= dt;
        const tx = clamp(other.x, 30, WORLD_W - 30 - PW);
        const ty = other.y - 44;
        p.x = lerp(p.x, tx, Math.min(1, dt * 6));
        p.y = lerp(p.y, ty, Math.min(1, dt * 6));
        if (p.rescueTimer <= 0) {
          p.rescueMode = false;
          p.vy = -120;
          p.invuln = 1.6;
          addPxParticles(p.x + PW * 0.5, p.y + PH * 0.5, p.hi, 10, 120, 140);
          ctx.audio.playTone(620, 0.1, 'square', 0.2, 920);
        }
        return;
      }

      // Horizontal control
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      if (dir !== 0) {
        p.facing = dir;
        p.vx = lerp(p.vx, dir * MOVE_SPEED, Math.min(1, dt * 16));
        p.walkAnim += dt * 13;
        lavaStarted = true;
      } else {
        p.vx = lerp(p.vx, 0, Math.min(1, dt * 15));
      }

      // Ride smoothly on partner's head if standing on them!
      if (p.standingOnPartner && !other.rescueMode) {
        p.x += other.vx * dt;
      }

      // Coyote time & buffered jump execution
      if (p.onGround || p.standingOnPartner) {
        p.coyote = 0.11;
      } else {
        p.coyote = Math.max(0, p.coyote - dt);
      }

      if (p.jumpBuf > 0 && p.coyote > 0) {
        const isHeadBoost = p.standingOnPartner;
        p.vy = isHeadBoost ? BOOST_VY : JUMP_VY;
        p.onGround = false;
        p.standingOnPartner = false;
        p.coyote = 0;
        p.jumpBuf = 0;
        p.stretch = 1;
        lavaStarted = true;

        if (isHeadBoost) {
          other.squish = 1;
          p.bounceCount++;
          other.steppedOnCount++;
          totalBounces++;
          shake = Math.max(shake, 5.5);
          addPxParticles(other.x + PW * 0.5, other.y, PAL.lavaTop, 12, 130, 220);
          const q = BOUNCE_QUIPS[totalBounces % BOUNCE_QUIPS.length];
          addShout(p.x + PW * 0.5, p.y - 8, q, p.hi, 1.05);
          if (totalBounces % 2 === 1) {
            addShout(other.x + PW * 0.5, other.y + 18, SQUISH_QUIPS[totalBounces % SQUISH_QUIPS.length], other.hi, 0.9);
          }
          ctx.audio.playTone(340, 0.16, 'square', 0.24, 920);
        } else {
          addPxParticles(p.x + PW * 0.5, p.y + PH, PAL.stoneHi, 5, 70, 220);
          ctx.audio.sfx('jump', 'retro');
        }
      }

      // Gravity
      p.vy = Math.min(540, p.vy + GRAVITY * dt);

      // Horizontal move & solid gate wall check
      p.x = clamp(p.x + p.vx * dt, 10, WORLD_W - 10 - PW);

      // Vertical move & platform collision
      const prevBottom = p.y + PH;
      const prevTop = p.y;
      p.y += p.vy * dt;
      p.onGround = false;
      p.standingOnPartner = false;
      p.atSummit = false;

      for (const pl of level.platforms) {
        if (!isSolidPlatform(pl)) continue;
        const overlapX = p.x + PW > pl.x + 2 && p.x < pl.x + pl.w - 2;
        if (!overlapX) continue;

        // Landing on top of platform
        if (p.vy >= 0 && prevBottom <= pl.y + 8 && p.y + PH >= pl.y) {
          p.y = pl.y - PH;
          p.vy = 0;
          p.onGround = true;
          if (pl.kind === 'crumble' && pl.crumbleTimer === 0) {
            pl.crumbleTimer = 0.85;
            ctx.audio.playTone(180, 0.06, 'square', 0.14, 120);
          }
          if (pl.isSummit) {
            p.atSummit = true;
          }
        } else if (pl.kind === 'gate' && p.vy < 0 && prevTop >= pl.y + pl.h - 8 && p.y <= pl.y + pl.h) {
          // Closed stone gate blocks jumping up from below!
          p.y = pl.y + pl.h;
          p.vy = 20;
          shake = Math.max(shake, 3);
          addShout(p.x + PW * 0.5, pl.y + pl.h + 16, '需要双人同步踩开关开门！', PAL.lavaTop, 1.1);
          ctx.audio.playTone(140, 0.08, 'sawtooth', 0.18, 90);
        }
      }

      // Steam updraft vents
      for (const v of level.vents) {
        if (!v.active) continue;
        if (
          p.x + PW > v.x - 16 &&
          p.x < v.x + 16 &&
          p.y + PH <= v.y + 8 &&
          p.y + PH >= v.y - 135
        ) {
          if (p.vy > GEYSER_VY * 0.72) {
            p.vy = lerp(p.vy, GEYSER_VY, Math.min(1, dt * 12));
            p.stretch = 0.6;
            if (Math.random() < 0.25) {
              addPxParticles(v.x + (Math.random() - 0.5) * 20, p.y + PH, '#e0f2fe', 2, 50, -180);
            }
          }
        }
      }
    }

    function resolveHeadBouncing() {
      const a = players[0];
      const b = players[1];
      if (a.rescueMode || b.rescueMode) return;

      for (const [top, bot] of [[a, b], [b, a]]) {
        const horizOverlap = top.x + PW - 2 > bot.x + 2 && top.x + 2 < bot.x + PW - 2;
        if (!horizOverlap) continue;
        const topBottom = top.y + PH;
        // Top player descending onto bottom player's head
        if (top.vy >= -10 && topBottom >= bot.y - 2 && topBottom <= bot.y + 14 && top.y < bot.y) {
          // If top player buffered a jump OR fell fast from above -> instant super bounce!
          if (top.jumpBuf > 0 || top.vy > 210) {
            top.y = bot.y - PH;
            top.vy = top.jumpBuf > 0 ? BOOST_VY : -435;
            top.jumpBuf = 0;
            top.stretch = 1;
            bot.squish = 1;
            top.bounceCount++;
            bot.steppedOnCount++;
            totalBounces++;
            shake = Math.max(shake, 5.5);
            addPxParticles(bot.x + PW * 0.5, bot.y, PAL.lavaTop, 12, 130, 220);
            addShout(top.x + PW * 0.5, top.y - 8, BOUNCE_QUIPS[totalBounces % BOUNCE_QUIPS.length], top.hi, 1.05);
            ctx.audio.playTone(340, 0.16, 'square', 0.24, 920);
          } else {
            // Stand / ride peacefully on partner's head (搭人梯!)
            top.y = bot.y - PH;
            top.vy = 0;
            top.standingOnPartner = true;
            bot.squish = Math.max(bot.squish, 0.32);
          }
        }
      }
    }

    function updateWorldMechanics(dt) {
      // Crumbling temple stones
      for (const pl of level.platforms) {
        if (pl.kind !== 'crumble') continue;
        if (pl.crumbleTimer > 0 && !pl.broken) {
          pl.crumbleTimer -= dt;
          pl.shake = 1;
          if (pl.crumbleTimer <= 0) {
            pl.broken = true;
            pl.respawnTimer = 2.6;
            pl.shake = 0;
            addPxParticles(pl.x + pl.w * 0.5, pl.y + 8, PAL.crumble, 12, 110, 320);
            ctx.audio.playNoise(0.08, 0.2, 300, 1800);
          }
        } else if (pl.broken) {
          pl.respawnTimer -= dt;
          if (pl.respawnTimer <= 0) {
            pl.broken = false;
            addPxParticles(pl.x + pl.w * 0.5, pl.y + 8, PAL.stoneHi, 6, 70, 120);
          }
        }
      }

      // Helper vents unlock as soon as either player reaches above the high cliff!
      const highestY = Math.min(players[0].y, players[1].y);
      for (const v of level.vents) {
        if (!v.active && highestY <= v.autoActivateY) {
          v.active = true;
          addShout(v.x, v.y - 26, '💨 热气流已开启！快拉队友上来！', '#bae6fd', 1.5);
          ctx.audio.playTone(480, 0.15, 'triangle', 0.22, 840);
        }
      }

      // Dual pressure plates
      for (const sw of level.switches) {
        let onIt = false;
        for (const p of players) {
          if (p.rescueMode) continue;
          if (
            p.x + PW > sw.x &&
            p.x < sw.x + sw.w &&
            Math.abs(p.y + PH - sw.y) < 10
          ) {
            onIt = true;
          }
        }
        if (onIt) {
          if (!sw.pressed) ctx.audio.playTone(580, 0.06, 'square', 0.16, 720);
          sw.pressed = true;
          sw.grace = 1.05; // generous sync window so co-op feels awesome
        } else {
          sw.grace = Math.max(0, sw.grace - dt);
          if (sw.grace <= 0) sw.pressed = false;
        }
      }

      // Check gates 1 & 2
      for (const gateId of [1, 2]) {
        const pair = level.switches.filter((s) => s.gateId === gateId);
        const gatePl = level.platforms.find((p) => p.kind === 'gate' && p.gateId === gateId);
        if (gatePl && gatePl.active && pair.every((s) => s.pressed)) {
          gatePl.active = false;
          const bridgePl = level.platforms.find((p) => p.kind === 'bridge' && p.gateId === gateId);
          if (bridgePl) bridgePl.active = true;
          gatesOpened++;
          lavaFreeze = 2.8;
          shake = 9;
          addPxParticles(gatePl.x + gatePl.w * 0.5, gatePl.y + 10, PAL.gold, 24, 170, 220);
          addShout(240, gatePl.y - 10, `✨ 同步机关 #${gateId} 开启！岩浆暂停 2.8 秒！`, PAL.jade, 2.0);
          ctx.audio.sfx('win', 'retro');
        }
      }

      // Collectible Golden Idols
      for (const idol of level.idols) {
        if (idol.collected) continue;
        for (const p of players) {
          if (p.rescueMode) continue;
          if (Math.hypot(p.x + PW * 0.5 - idol.x, p.y + PH * 0.5 - idol.y) < 20) {
            idol.collected = true;
            idolsCollected++;
            addPxParticles(idol.x, idol.y, PAL.gold, 10, 120, 160);
            addShout(idol.x, idol.y - 12, '+150 黄金神像!', PAL.gold, 0.9);
            ctx.audio.sfx('coin', 'retro');
            break;
          }
        }
      }
    }

    function updateLavaAndProgress(dt) {
      const highestY = Math.min(players[0].y, players[1].y);
      const lowestY = Math.max(players[0].y, players[1].y);
      const altMeters = clamp(Math.floor(((START_Y - PH - highestY) / TOTAL_CLIMB) * 100), 0, 100);
      if (altMeters > maxAlt) {
        maxAlt = altMeters;
        ctx.reportScore(computeScore());
      }

      if (lavaFreeze > 0) {
        lavaFreeze = Math.max(0, lavaFreeze - dt);
      } else if (lavaStarted) {
        const baseSpeed = 24 + (maxAlt / 100) * 19;
        // Gentle catch-up if lava is far below lower player
        const gap = lavaY - (lowestY + PH);
        const catchup = gap > 220 ? (gap - 220) * 0.25 : 0;
        lavaY -= (baseSpeed + catchup) * dt;
      }

      // Check lava burn on each player
      let burnedBoth = true;
      for (const p of players) {
        if (p.rescueMode || p.invuln > 0) {
          burnedBoth = false;
          continue;
        }
        if (p.y + PH >= lavaY + 4) {
          const other = players[1 - p.idx];
          addPxParticles(p.x + PW * 0.5, lavaY, PAL.lavaTop, 18, 160, 260);
          shake = 10;
          ctx.audio.sfx('explosion');

          if (!other.rescueMode && other.y + PH < lavaY - 6 && hearts > 1) {
            hearts--;
            p.rescueMode = true;
            p.rescueTimer = 1.25;
            p.vy = 0;
            addShout(p.x + PW * 0.5, lavaY - 24, '屁股着火!! 救援中!', PAL.lavaTop, 1.4);
          } else {
            hearts = 0;
            state = 'gameover';
            ctx.audio.sfx('lose');
            ctx.reportState('gameover');
            ctx.reportScore(computeScore());
            ctx.setHudInfo(`被岩浆吞噬！最高到达 ${maxAlt}m ｜ 按空格/O重试`);
            return;
          }
        } else {
          burnedBoth = false;
        }
      }
      if (burnedBoth && hearts <= 0) {
        state = 'gameover';
      }

      // Check Summit Victory (both reach altar!)
      if (players[0].atSummit && players[1].atSummit) {
        maxAlt = 100;
        state = 'won';
        shake = 8;
        ctx.audio.sfx('win', 'retro');
        ctx.reportScore(computeScore() + 1000);
        ctx.reportState('won');
        addPxParticles(240, SUMMIT_Y - 12, PAL.gold, 36, 220, 180);
        ctx.setHudInfo(`🎉 双人登顶神庙之巅！总分 ${computeScore() + 1000}`);
        return;
      }

      // Smooth camera tracks midpoint biased slightly upward so players see upcoming ledges
      const activePlayers = players.filter((p) => !p.rescueMode);
      const focusY = activePlayers.length > 0
        ? activePlayers.reduce((s, p) => s + p.y, 0) / activePlayers.length
        : highestY;
      const targetCam = clamp(focusY - VIEW_H * 0.56, SUMMIT_Y - 76, START_Y - VIEW_H + 56);
      camY = lerp(camY, targetCam, Math.min(1, dt * 6.5));

      const heartStr = '❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts));
      ctx.setHudInfo(`高度 ${maxAlt}m/100m ｜ ${heartStr} ｜ 踩头 ${totalBounces}次 ｜ 神像 ${idolsCollected}/${level.idols.length}`);
    }

    function update(dt) {
      clock += dt;
      shake = Math.max(0, shake - dt * 28);

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += pt.grav * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = shouts.length - 1; i >= 0; i--) {
        const sh = shouts[i];
        sh.y += sh.vy * dt;
        sh.life -= dt;
        if (sh.life <= 0) shouts.splice(i, 1);
      }

      if (state !== 'playing') return;
      elapsed += dt;

      updatePlayer(players[0], players[1], held.has('KeyA'), held.has('KeyD'), dt);
      updatePlayer(players[1], players[0], held.has('ArrowLeft'), held.has('ArrowRight'), dt);
      resolveHeadBouncing();
      updateWorldMechanics(dt);
      updateLavaAndProgress(dt);
    }

    // ==================== 16-BIT PIXEL RENDERING ====================
    function pxRect(x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }

    function drawTempleBackdrop() {
      // Deep cavern fill
      pxRect(0, 0, WORLD_W, VIEW_H, PAL.bg);

      // Parallax carved volcanic pillars & distant magma cracks
      const parY = -(camY * 0.35) % 80;
      for (const px of [36, 152, 296, 412]) {
        pxRect(px, 0, 32, VIEW_H, PAL.pillar);
        pxRect(px + 2, 0, 4, VIEW_H, PAL.pillarHi);
        for (let y = parY - 80; y < VIEW_H + 80; y += 80) {
          pxRect(px - 4, y, 40, 8, PAL.pillarHi);
          pxRect(px + 8, y + 26, 16, 4, '#241411');
        }
      }

      // Glowing distant magma veins
      c.fillStyle = 'rgba(249, 115, 22, 0.14)';
      for (let i = 0; i < 6; i++) {
        const vx = 85 + i * 68;
        const vy = ((i * 97 - camY * 0.2) % (VIEW_H + 60) + VIEW_H + 60) % (VIEW_H + 60) - 30;
        pxRect(vx, vy, 3, 28, 'rgba(249, 115, 22, 0.22)');
        pxRect(vx + 3, vy + 24, 3, 18, 'rgba(239, 68, 68, 0.18)');
      }

      // Left & right temple stone walls
      pxRect(0, 0, 10, VIEW_H, PAL.stoneDark);
      pxRect(WORLD_W - 10, 0, 10, VIEW_H, PAL.stoneDark);
      const wallOff = -(camY % 24);
      for (let y = wallOff - 24; y < VIEW_H + 24; y += 24) {
        pxRect(0, y, 10, 2, '#241411');
        pxRect(WORLD_W - 10, y, 10, 2, '#241411');
      }
    }

    function drawPlatformsAndProps() {
      // Flickering wall torches
      for (const t of level.torches) {
        const sy = t.y - camY;
        if (sy < -30 || sy > VIEW_H + 30) continue;
        // Warm pixel glow halo
        c.fillStyle = 'rgba(249, 115, 22, 0.12)';
        c.beginPath();
        c.arc(t.x, sy, 22 + Math.sin(clock * 12 + t.y) * 3, 0, Math.PI * 2);
        c.fill();
        pxRect(t.x - 2, sy, 4, 10, PAL.stoneHi);
        const f = Math.floor(clock * 14 + t.y) % 2;
        pxRect(t.x - 3, sy - 6 - f, 6, 6, PAL.lavaMid);
        pxRect(t.x - 2, sy - 4 - f, 4, 4, PAL.lavaTop);
      }

      // Steam vents
      for (const v of level.vents) {
        const sy = v.y - camY;
        if (sy < -160 || sy > VIEW_H + 40) continue;
        pxRect(v.x - 14, sy - 4, 28, 6, v.active ? PAL.p2 : PAL.stoneDark);
        pxRect(v.x - 10, sy - 6, 20, 2, v.active ? PAL.p2Hi : PAL.stoneMid);
        if (v.active) {
          for (let k = 0; k < 5; k++) {
            const p = ((clock * 2.4 + k * 0.2) % 1);
            const wy = sy - 10 - p * 122;
            const wx = v.x + Math.sin(clock * 8 + k) * 6;
            c.fillStyle = `rgba(186, 230, 253, ${(1 - p) * 0.6})`;
            c.fillRect(Math.round(wx - 7), Math.round(wy), 14, 4);
          }
        }
      }

      // Platforms
      for (const pl of level.platforms) {
        const sy = pl.y - camY;
        if (sy < -40 || sy > VIEW_H + 40) continue;
        if (pl.kind === 'bridge' && !pl.active) {
          // Dotted outline of unactivated bridge
          c.strokeStyle = 'rgba(251, 191, 36, 0.35)';
          c.setLineDash([4, 4]);
          c.strokeRect(pl.x, sy, pl.w, pl.h);
          c.setLineDash([]);
          continue;
        }
        if (pl.kind === 'gate' && !pl.active) continue;
        if (pl.kind === 'crumble' && pl.broken) {
          c.fillStyle = 'rgba(124, 77, 58, 0.22)';
          c.fillRect(pl.x, sy, pl.w, pl.h);
          continue;
        }

        const sx = pl.x + (pl.shake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0);
        if (pl.kind === 'gate') {
          pxRect(sx, sy, pl.w, pl.h, '#451a03');
          pxRect(sx + 2, sy + 2, pl.w - 4, pl.h - 4, '#92400e');
          pxRect(sx + 4, sy + 4, pl.w - 8, 3, PAL.gold);
          c.fillStyle = PAL.cream;
          c.font = 'bold 10px ui-monospace, monospace';
          c.textAlign = 'center';
          c.fillText('🔒 双人同步踩开关解锁', sx + pl.w * 0.5, sy + 14);
          continue;
        }

        if (pl.kind === 'bridge') {
          pxRect(sx, sy, pl.w, pl.h, PAL.jade);
          pxRect(sx + 2, sy + 2, pl.w - 4, 4, '#bbf7d0');
          continue;
        }

        const bodyCol = pl.kind === 'crumble' ? PAL.crumble : PAL.stoneMid;
        const topCol = pl.isSummit ? PAL.gold : (pl.kind === 'crumble' ? '#a16207' : PAL.stoneHi);
        pxRect(sx, sy, pl.w, pl.h, PAL.stoneDark);
        pxRect(sx + 1, sy + 1, pl.w - 2, pl.h - 2, bodyCol);
        pxRect(sx + 1, sy + 1, pl.w - 2, 4, topCol);

        // 16-bit brick mortar lines
        for (let bx = sx + 16; bx < sx + pl.w - 6; bx += 18) {
          pxRect(bx, sy + 5, 2, pl.h - 6, PAL.stoneDark);
        }
        if (pl.kind === 'crumble') {
          // Cracks
          pxRect(sx + pl.w * 0.35, sy + 3, 2, 9, PAL.crumbleCrack);
          pxRect(sx + pl.w * 0.65, sy + 6, 2, 8, PAL.crumbleCrack);
        }

        // Carved helpful hint sign above special ledges
        if (pl.sign) {
          c.fillStyle = 'rgba(254, 243, 199, 0.72)';
          c.font = 'bold 9px ui-monospace, monospace';
          c.textAlign = 'center';
          c.fillText(pl.sign, sx + pl.w * 0.5, sy - 6);
        }

        // Golden Summit Sun Totem
        if (pl.isSummit) {
          const tx = WORLD_W * 0.5;
          pxRect(tx - 16, sy - 32, 32, 32, PAL.gold);
          pxRect(tx - 12, sy - 28, 24, 24, '#f59e0b');
          pxRect(tx - 6, sy - 22, 12, 12, PAL.cream);
          c.fillStyle = PAL.lavaTop;
          c.font = 'bold 11px ui-monospace, monospace';
          c.textAlign = 'center';
          c.fillText('👑 太阳神坛 (双人登顶!)', tx, sy - 38);
        }
      }

      // Pressure switches
      for (const sw of level.switches) {
        const sy = sw.y - camY;
        if (sy < -20 || sy > VIEW_H + 20) continue;
        const h = sw.pressed ? 3 : 7;
        pxRect(sw.x - 2, sy - 3, sw.w + 4, 4, PAL.stoneDark);
        pxRect(sw.x, sy - h, sw.w, h, sw.pressed ? PAL.jade : sw.color);
        pxRect(sw.x + 3, sy - h, sw.w - 6, 2, PAL.cream);
        c.fillStyle = sw.pressed ? PAL.jade : PAL.cream;
        c.font = 'bold 8px ui-monospace, monospace';
        c.textAlign = 'center';
        c.fillText(sw.pressed ? 'OK!' : '踩!', sw.x + sw.w * 0.5, sy - 11);
      }

      // Golden Idols
      for (const idol of level.idols) {
        if (idol.collected) continue;
        const sy = idol.y - camY + Math.sin(clock * 5 + idol.x) * 3;
        if (sy < -20 || sy > VIEW_H + 20) continue;
        pxRect(idol.x - 5, sy - 7, 10, 14, PAL.gold);
        pxRect(idol.x - 3, sy - 5, 6, 10, PAL.lavaTop);
        pxRect(idol.x - 2, sy - 3, 2, 2, PAL.bg);
        pxRect(idol.x + 1, sy - 3, 2, 2, PAL.bg);
      }
    }

    function drawExplorer(p) {
      const keyPfx = p.idx === 0 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.2, 180) : p.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.2, 180) : p.y;
      const sy = vy - camY;
      if (sy < -40 || sy > VIEW_H + 40) return;

      c.save();
      if (p.invuln > 0 && Math.floor(clock * 18) % 2 === 0) {
        c.globalAlpha = 0.5;
      }

      const cx = Math.round(vx + PW * 0.5);
      const bottom = Math.round(sy + PH);

      // Rescue ghost bubble
      if (p.rescueMode) {
        c.fillStyle = 'rgba(254, 243, 199, 0.28)';
        c.strokeStyle = p.hi;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(cx, sy + PH * 0.5, 14, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        pxRect(cx - 5, sy + 5, 10, 10, '#374151');
        pxRect(cx - 3, sy + 8, 2, 2, PAL.lavaTop);
        pxRect(cx + 1, sy + 8, 2, 2, PAL.lavaTop);
        c.restore();
        return;
      }

      // Squash & stretch pixel scaling
      const sxScale = 1 + p.squish * 0.36 - p.stretch * 0.16;
      const syScale = 1 - p.squish * 0.38 + p.stretch * 0.22;
      c.translate(cx, bottom);
      c.scale(sxScale, syScale);

      // Little running feet
      const stride = Math.abs(p.vx) > 15 && p.onGround ? Math.sin(p.walkAnim) * 3 : 0;
      pxRect(-6 + stride, -4, 4, 4, PAL.stoneDark);
      pxRect(2 - stride, -4, 4, 4, PAL.stoneDark);

      // Torso & flutter scarf
      pxRect(-6, -13, 12, 9, p.dark);
      pxRect(-4, -12, 8, 7, p.color);
      // Scarf tail behind facing direction
      const scarfX = p.facing > 0 ? -10 : 6;
      const scarfY = -12 + Math.round(Math.sin(clock * 14) * 1.5);
      pxRect(scarfX, scarfY, 5, 3, p.hi);

      // Bouncy Explorer Helmet (designed to be jumped on!)
      pxRect(-8, -22, 16, 10, p.color);
      pxRect(-6, -23, 12, 3, p.hi); // shiny top spring bumper!
      // Face visor
      const faceX = p.facing > 0 ? -2 : -6;
      pxRect(faceX, -19, 8, 5, '#fef3c7');
      // Expressive pixel eyes
      if (p.squish > 0.25) {
        // >_< squished eyes!
        pxRect(faceX + 1, -17, 2, 1, PAL.bg);
        pxRect(faceX + 5, -17, 2, 1, PAL.bg);
      } else {
        pxRect(faceX + 1, -18, 2, 3, PAL.bg);
        pxRect(faceX + 5, -18, 2, 3, PAL.bg);
      }

      c.restore();

      // Player Tag above head
      c.fillStyle = p.hi;
      c.font = 'bold 9px ui-monospace, monospace';
      c.textAlign = 'center';
      c.fillText(p.idx === 0 ? 'P1' : 'P2', cx, Math.round(sy - 6));
    }

    function drawLava() {
      const ly = Math.round(lavaY - camY);
      if (ly > VIEW_H + 20) return;

      // Heat glow above lava surface
      const glowH = 38;
      const g = c.createLinearGradient(0, ly - glowH, 0, ly);
      g.addColorStop(0, 'rgba(249, 115, 22, 0)');
      g.addColorStop(1, lavaFreeze > 0 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(249, 115, 22, 0.42)');
      c.fillStyle = g;
      c.fillRect(0, ly - glowH, WORLD_W, glowH);

      // Pixel wave crest
      const topCol = lavaFreeze > 0 ? '#7dd3fc' : PAL.lavaTop;
      const midCol = lavaFreeze > 0 ? '#0284c7' : PAL.lavaMid;
      const deepCol = lavaFreeze > 0 ? '#0c4a6e' : PAL.lavaDeep;

      for (let x = 0; x < WORLD_W; x += 8) {
        const wave = Math.round(Math.sin(clock * 5 + x * 0.08) * 2.5);
        pxRect(x, ly + wave, 8, 5, topCol);
        pxRect(x, ly + wave + 5, 8, 12, midCol);
        pxRect(x, ly + wave + 17, 8, Math.max(0, VIEW_H - ly + 30), deepCol);
      }

      // Popping magma bubbles
      for (const b of bubbles) {
        const pop = Math.sin(clock * b.speed + b.phase);
        if (pop > 0.2) {
          const r = Math.round(b.r * pop);
          pxRect(b.x - r, ly + 4 - r, r * 2, r, topCol);
        }
      }
    }

    function drawHUD() {
      // Top pixel bar
      c.fillStyle = 'rgba(18, 9, 8, 0.92)';
      c.fillRect(0, 0, W, 44);
      c.fillStyle = PAL.stoneMid;
      c.fillRect(0, 42, W, 2);

      // Hearts
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.font = 'bold 16px ui-monospace, monospace';
      for (let i = 0; i < 3; i++) {
        c.fillStyle = i < hearts ? PAL.red : '#442824';
        c.fillText('♥', 16 + i * 22, 22);
      }

      // Altitude Progress Bar in center
      const barW = Math.min(240, W * 0.38);
      const bx = (W - barW) * 0.5;
      c.fillStyle = '#3b2823';
      c.fillRect(bx, 14, barW, 14);
      c.fillStyle = PAL.lavaMid;
      c.fillRect(bx + 2, 16, Math.round((barW - 4) * (maxAlt / 100)), 10);
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.5;
      c.strokeRect(bx, 14, barW, 14);

      c.fillStyle = PAL.cream;
      c.font = 'bold 12px ui-monospace, monospace';
      c.textAlign = 'center';
      c.fillText(`神庙高度 ${maxAlt}m / 100m`, W * 0.5, 21);

      // Right stats
      c.textAlign = 'right';
      c.fillStyle = PAL.gold;
      c.font = 'bold 13px ui-monospace, monospace';
      c.fillText(`踩头 ${totalBounces}  神像 ${idolsCollected}/${level.idols.length}`, W - 16, 22);

      // Bottom control legend
      c.fillStyle = 'rgba(18, 9, 8, 0.88)';
      c.fillRect(0, H - 28, W, 28);
      c.fillStyle = PAL.cream;
      c.font = '12px ui-monospace, monospace';
      c.textAlign = 'center';
      c.fillText('P1: A/D走 + W/F跳   ｜   P2: J/L走 + I/O/回车跳   ｜   跳上队友头顶按跳＝超级二段跳！', W * 0.5, H - 14);
    }

    function drawEndOverlay() {
      if (state === 'playing') return;
      const won = state === 'won';
      c.save();
      c.fillStyle = 'rgba(18, 9, 8, 0.78)';
      c.fillRect(0, 0, W, H);

      const cw = 390;
      const ch = 236;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      c.fillStyle = '#241411';
      c.strokeStyle = won ? PAL.gold : PAL.lavaMid;
      c.lineWidth = 3;
      c.fillRect(cx, cy, cw, ch);
      c.strokeRect(cx, cy, cw, ch);

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = won ? PAL.gold : PAL.lavaMid;
      c.font = 'bold 24px ui-monospace, monospace';
      c.fillText(won ? '👑 成功逃离火山神庙！' : '🔥 岩浆吞噬了神庙！', W * 0.5, cy + 40);

      // Hilarious co-op award!
      const cushion = players[0].steppedOnCount >= players[1].steppedOnCount ? 'P1 烈焰' : 'P2 寒冰';
      const flyer = players[0].bounceCount >= players[1].bounceCount ? 'P1 烈焰' : 'P2 寒冰';
      c.fillStyle = PAL.cream;
      c.font = '14px ui-monospace, monospace';
      c.fillText(`最高高度: ${maxAlt}m   ｜   踩头起飞: ${totalBounces}次`, W * 0.5, cy + 82);
      c.fillText(`收集神像: ${idolsCollected}/${level.idols.length}   ｜   同步机关: ${gatesOpened}/2`, W * 0.5, cy + 108);

      c.fillStyle = PAL.p2Hi;
      c.font = 'bold 13px system-ui, sans-serif';
      c.fillText(`🏅 最佳脚垫奖: ${cushion}  ·  起飞大师: ${flyer}`, W * 0.5, cy + 138);

      restartRect = { x: W * 0.5 - 110, y: cy + 166, w: 220, h: 42 };
      c.fillStyle = hoverRestart ? PAL.lavaTop : (won ? PAL.gold : PAL.lavaMid);
      c.fillRect(restartRect.x, restartRect.y, restartRect.w, restartRect.h);
      c.fillStyle = PAL.bgDeep;
      c.font = 'bold 15px ui-monospace, monospace';
      c.fillText('再来一局 (空格 / O / 回车)', W * 0.5, restartRect.y + 22);
      c.restore();
    }

    function render() {
      c.fillStyle = PAL.bgDeep;
      c.fillRect(0, 0, W, H);

      c.save();
      const sx = shake > 0.2 ? Math.round((Math.random() - 0.5) * shake) : 0;
      const sy = shake > 0.2 ? Math.round((Math.random() - 0.5) * shake) : 0;
      c.translate(layout.ox + sx, layout.oy + sy);
      c.scale(layout.scale, layout.scale);

      // Clip to 16-bit viewport
      c.beginPath();
      c.rect(0, 0, WORLD_W, VIEW_H);
      c.clip();

      drawTempleBackdrop();
      drawPlatformsAndProps();
      drawExplorer(players[0]);
      drawExplorer(players[1]);
      drawLava();

      // Pixel particles
      for (const pt of particles) {
        const py = pt.y - camY;
        if (py < -20 || py > VIEW_H + 20) continue;
        c.fillStyle = pt.color;
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillRect(Math.round(pt.x), Math.round(py), pt.size, pt.size);
      }
      c.globalAlpha = 1;

      // Floating pixel shouts
      for (const sh of shouts) {
        const py = sh.y - camY;
        c.save();
        c.globalAlpha = clamp(sh.life / sh.maxLife, 0, 1);
        c.font = 'bold 11px ui-monospace, monospace';
        c.textAlign = 'center';
        c.fillStyle = PAL.bgDeep;
        c.fillText(sh.text, Math.round(sh.x) + 1, Math.round(py) + 1);
        c.fillStyle = sh.color;
        c.fillText(sh.text, Math.round(sh.x), Math.round(py));
        c.restore();
      }

      // Subtle 16-bit CRT scanlines inside game viewport
      c.fillStyle = 'rgba(0, 0, 0, 0.12)';
      for (let y = 0; y < VIEW_H; y += 3) {
        c.fillRect(0, y, WORLD_W, 1);
      }

      // Frame border
      c.strokeStyle = PAL.stoneHi;
      c.lineWidth = 2;
      c.strokeRect(1, 1, WORLD_W - 2, VIEW_H - 2);
      c.restore();

      drawHUD();
      drawEndOverlay();
    }

    // ==================== LIFECYCLE ====================
    computeLayout();
    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    resetGame();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        resetGame();
      },
      destroy() {},
    };
  },
};
