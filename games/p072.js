// p072 - 西部左轮·十步心理战 (Six-Shooter: Ten Paces)
// Visual Style: 黄金西部宽银幕胶片 (Spaghetti Western CinemaScope)
// Palette: ['#f0dec0', '#92400e', '#1c1917']

export default {
  id: 'p072',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      sand: '#f0dec0',
      sandPale: '#fbf3e2',
      sandMid: '#e4be82',
      amber: '#cf8a42',
      rust: '#92400e',
      rustBright: '#c2410c',
      rustGlow: '#fb923c',
      crimson: '#b91c1c',
      ink: '#1c1917',
      inkSoft: '#44403c',
      inkDeep: '#120f0d',
      slate: '#26466d',
      slateBright: '#3b82f6',
      slatePale: '#bfdbfe',
      gold: '#d99b26',
      goldBright: '#fbbf24',
      goldPale: '#fef3c7',
      silver: '#f1f5f9',
      silverMid: '#cbd5e1',
      silverDark: '#64748b',
      mesaFar: '#c8874e',
      mesaNear: '#9b5526',
      townDark: '#2b180e',
      townMid: '#432515',
      dirtTop: '#d7a568',
      dirtMid: '#ad6d33',
      dirtDeep: '#56290d',
      white: '#ffffff',
    };

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // Logical 1000-unit dusty main street (10 paces = 560 units between 220 and 780)
    const STREET_MIN = 84;
    const STREET_MAX = 916;
    const CENTER_X = 500;
    const P1_START = 220;
    const P2_START = 780;
    const MIN_SEP = 78;
    const BULLET_SPEED = 920;
    const BULLET_Y = -66;
    const MUZZLE_OFF = 42;
    const HIT_HALF_W = 19;

    const heldKeys = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let rematchHover = false;

    let bullets = [];
    let sparks = [];
    let dustPuffs = [];
    let smokePuffs = [];
    let shells = [];
    let flyingProps = [];
    let rings = [];
    let callouts = [];
    let ambientDust = [];
    let tumbleweeds = [];
    let vultures = [];
    let grainPattern = null;
    let pebbles = [];

    const viewMap = { ox: 0, scale: 1, floorY: 0, barH: 52, charScale: 1 };
    function computeViewMap() {
      const sidePad = Math.max(16, W * 0.03);
      viewMap.scale = (W - sidePad * 2) / 1000;
      viewMap.ox = sidePad;
      viewMap.barH = clamp(H * 0.078, 42, 58);
      viewMap.floorY = H - viewMap.barH - Math.max(62, (H - viewMap.barH * 2) * 0.2);
      const availH = Math.max(140, viewMap.floorY - viewMap.barH);
      viewMap.charScale = clamp(Math.min(viewMap.scale * 1.12, availH / 255), 0.62, 1.3);
    }

    function toX(lx) {
      return viewMap.ox + lx * viewMap.scale;
    }

    function toY(yOff) {
      return viewMap.floorY + 5 + yOff * viewMap.charScale;
    }

    function initStaticStage() {
      const rng = createSeededRng(1873);
      pebbles = [];
      for (let i = 0; i < 65; i++) {
        pebbles.push({
          lx: rng() * 1040 - 20,
          dy: rng(),
          rx: 1.4 + rng() * 3.8,
          ry: 0.7 + rng() * 1.6,
          dark: rng() > 0.42,
        });
      }
      // Subtle reusable celluloid film grain tile
      const gc = document.createElement('canvas');
      gc.width = 128;
      gc.height = 128;
      const gx = gc.getContext('2d');
      const img = gx.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = rng() > 0.5 ? 248 : 22;
        img.data[i] = v;
        img.data[i + 1] = v - (v > 100 ? 12 : 4);
        img.data[i + 2] = v - (v > 100 ? 32 : 8);
        img.data[i + 3] = Math.floor(rng() * 28);
      }
      gx.putImageData(img, 0, 0);
      grainPattern = c.createPattern(gc, 'repeat');

      ambientDust = [];
      for (let i = 0; i < 42; i++) {
        ambientDust.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 0.9 + Math.random() * 2.1,
          vx: 24 + Math.random() * 58,
          vy: -4 + Math.random() * 9,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.14 + Math.random() * 0.28,
        });
      }

      tumbleweeds = [
        { lx: 120, yOff: -14, r: 15, vx: 38, ang: 0, bounce: 0.4 },
        { lx: -340, yOff: -10, r: 11, vx: 52, ang: 1.7, bounce: 2.1 },
      ];

      vultures = [
        { cx: 0.38, cy: 0.24, rx: 0.09, ry: 0.024, speed: 0.28, phase: 0.3, size: 7.5 },
        { cx: 0.61, cy: 0.2, rx: 0.075, ry: 0.02, speed: 0.23, phase: 2.6, size: 6.2 },
        { cx: 0.52, cy: 0.16, rx: 0.06, ry: 0.015, speed: 0.19, phase: 4.5, size: 5 },
      ];
    }

    function makeGunslinger(id, dir, startX, name, coat, accent, scarf, keyReload, hatStyle) {
      return {
        id, dir, x: startX, vx: 0,
        name, coat, accent, scarf, keyReload, hatStyle,
        score: 0, dodges: 0, baits: 0, punishes: 0, shots: 0,
        loaded: true,
        // 'idle' | 'draw' | 'fireRec' | 'roll' | 'rollRec' | 'reload' | 'feint' | 'dryClick' | 'hit'
        state: 'idle',
        stateTimer: 0,
        stateDur: 0,
        invuln: 0,
        rollDir: -dir,
        reloadStage: 0,
        feintCd: 0,
        lastFeintAt: -10,
        feintBaitedThisUse: false,
        bufferAction: null,
        bufferTimer: 0,
        stepPhase: 0,
        aimRaise: 0,
        recoil: 0,
        muzzleFlash: 0,
        hitFlash: 0,
        hitProgress: 0,
        hasHat: true,
        hasGun: true,
        emptyShake: 0,
        loadFlash: 0,
        closeCallFlash: 0,
        clothLag: 0,
      };
    }

    let state = null;

    function clearRoundVfx() {
      bullets = [];
      sparks = [];
      dustPuffs = [];
      smokePuffs = [];
      shells = [];
      flyingProps = [];
      rings = [];
      callouts = [];
    }

    function resetFighter(f, startX) {
      f.x = startX;
      f.vx = 0;
      f.loaded = true;
      f.state = 'idle';
      f.stateTimer = 0;
      f.stateDur = 0;
      f.invuln = 0;
      f.rollDir = -f.dir;
      f.reloadStage = 0;
      f.feintCd = 0;
      f.lastFeintAt = -10;
      f.feintBaitedThisUse = false;
      f.bufferAction = null;
      f.bufferTimer = 0;
      f.stepPhase = 0;
      f.aimRaise = 0;
      f.recoil = 0;
      f.muzzleFlash = 0;
      f.hitFlash = 0;
      f.hitProgress = 0;
      f.hasHat = true;
      f.hasGun = true;
      f.emptyShake = 0;
      f.loadFlash = 0;
      f.closeCallFlash = 0;
      f.clothLag = 0;
    }

    function resetMatch() {
      clearRoundVfx();
      rematchHover = false;
      view.canvas.style.cursor = 'default';
      state = {
        phase: 'intro', // 'intro' | 'fight' | 'kill' | 'matchover'
        round: 1,
        introTimer: 0.9,
        killTimer: 0,
        matchOverGuard: 0,
        hitStop: 0,
        slowMoTimer: 0,
        slowMoScale: 1,
        shake: 0,
        shakeDir: 1,
        sepiaFlash: 0,
        barExtra: 12,
        roundWinner: 0,
        killTitle: '',
        killSub: '',
        winner: 0,
        clashes: 0,
        rally: 0,
        maxRally: 0,
        time: 0,
        grainTick: 0,
        grainOx: 0,
        grainOy: 0,
        p1: makeGunslinger(1, 1, P1_START, 'P1 赤巾', PAL.rust, PAL.rustBright, PAL.crimson, 'F', 'flat'),
        p2: makeGunslinger(2, -1, P2_START, 'P2 黑帽', PAL.ink, PAL.slate, PAL.slateBright, 'O', 'pinch'),
      };
      computeViewMap();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playNoonBell();
    }

    function resetRound() {
      clearRoundVfx();
      resetFighter(state.p1, P1_START);
      resetFighter(state.p2, P2_START);
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.78;
      state.roundWinner = 0;
      state.slowMoTimer = 0;
      state.slowMoScale = 1;
      state.sepiaFlash = 0;
      state.rally = 0;
      updateHud();
      playNoonBell(true);
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${getTargetScore()}分夺冠)`);
    }

    function bumpRally() {
      state.rally += 1;
      if (state.rally > state.maxRally) state.maxRally = state.rally;
    }

    // ---- Particle & Callout Spawners ----
    function addCallout(text, lx, yOff, color = PAL.goldBright, dur = 1.05, size = 18) {
      callouts.push({ text, lx: clamp(lx, 125, 875), yOff, color, life: dur, maxLife: dur, size });
    }

    function spawnSparks(lx, yOff, count, color, speed = 280, dirBias = 0) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.9);
        sparks.push({
          lx, yOff,
          vx: Math.cos(ang) * spd + dirBias,
          vy: Math.sin(ang) * spd - 65,
          life: 0.18 + Math.random() * 0.28,
          maxLife: 0.46,
          color,
        });
      }
    }

    function spawnDust(lx, dir, count = 4, spread = 42, size = 4) {
      for (let i = 0; i < count; i++) {
        dustPuffs.push({
          lx: lx - dir * (4 + Math.random() * 14),
          yOff: -3 - Math.random() * 7,
          vx: -dir * (20 + Math.random() * spread) + (Math.random() - 0.5) * 28,
          vy: -14 - Math.random() * 34,
          r: size * (0.65 + Math.random() * 0.8),
          life: 0.26 + Math.random() * 0.26,
          maxLife: 0.52,
        });
      }
    }

    function spawnMuzzleSmoke(lx, yOff, dir) {
      for (let i = 0; i < 8; i++) {
        smokePuffs.push({
          lx: lx + dir * Math.random() * 10,
          yOff: yOff + (Math.random() - 0.5) * 8,
          vx: dir * (55 + Math.random() * 115) + 18,
          vy: -16 - Math.random() * 44,
          r: 4 + Math.random() * 5,
          life: 0.34 + Math.random() * 0.34,
          maxLife: 0.68,
        });
      }
    }

    function spawnShell(f) {
      shells.push({
        lx: f.x + f.dir * 16,
        yOff: -66,
        vx: -f.dir * (65 + Math.random() * 55),
        vy: -195 - Math.random() * 70,
        ang: Math.random() * Math.PI,
        vAng: -f.dir * (14 + Math.random() * 10),
        bounces: 0,
        life: 1.45,
      });
    }

    function spawnFlyingProp(kind, f, hitDir) {
      flyingProps.push({
        kind,
        lx: f.x + (kind === 'gun' ? f.dir * 24 : 0),
        yOff: kind === 'hat' ? -102 : -62,
        vx: hitDir * (kind === 'hat' ? 195 : 130) + (Math.random() - 0.5) * 40,
        vy: kind === 'hat' ? -430 : -290,
        ang: 0,
        vAng: hitDir * (kind === 'hat' ? 13.5 : -16),
        bounces: 0,
        hatStyle: f.hatStyle,
        band: f.accent,
        dir: f.dir,
      });
    }

    function spawnRing(lx, yOff, maxR, color, dur = 0.28, lw = 3.5) {
      rings.push({ lx, yOff, r: 5, maxR, color, life: dur, maxLife: dur, lw });
    }

    // ---- Bespoke Spaghetti Western Web Audio Foley ----
    function playNoonBell(soft = false) {
      const v = soft ? 0.16 : 0.24;
      ctx.audio.playTone(392, 0.58, 'sine', v);
      ctx.audio.playTone(784, 0.42, 'triangle', v * 0.45);
      ctx.audio.playTone(466.16, 0.36, 'sine', v * 0.22);
    }

    function playDrawWhistle() {
      ctx.audio.playTone(880, 0.1, 'sine', 0.14, 1174.66);
      ctx.setTimeout(() => ctx.audio.playTone(1174.66, 0.14, 'sine', 0.12, 880), 92);
      ctx.audio.playNoise(0.055, 0.14, 1200, 4200);
    }

    function playDrawGlint() {
      ctx.audio.playTone(1460, 0.06, 'triangle', 0.18, 2240);
      ctx.audio.playNoise(0.035, 0.16, 2800, 7400);
    }

    function playGunshot() {
      ctx.audio.playTone(155, 0.22, 'sawtooth', 0.44, 42);
      ctx.audio.playTone(112, 0.26, 'sine', 0.5, 40);
      ctx.audio.playNoise(0.065, 0.58, 520, 7800);
      ctx.setTimeout(() => ctx.audio.playNoise(0.26, 0.28, 160, 1750), 72);
      ctx.setTimeout(() => ctx.audio.playNoise(0.32, 0.13, 130, 1050), 170);
    }

    function playDryClick() {
      ctx.audio.playTone(1880, 0.03, 'square', 0.13, 860);
      ctx.audio.playNoise(0.025, 0.16, 3000, 7600);
    }

    function playFeintCock() {
      ctx.audio.playTone(1320, 0.04, 'triangle', 0.26, 1760);
      ctx.audio.playNoise(0.028, 0.22, 2600, 7800);
      ctx.setTimeout(() => {
        ctx.audio.playTone(2180, 0.05, 'triangle', 0.28, 1520);
        ctx.audio.playNoise(0.03, 0.2, 3200, 7800);
      }, 48);
    }

    function playReloadStage(stage) {
      if (stage === 0) {
        ctx.audio.playTone(860, 0.045, 'triangle', 0.22, 500);
        ctx.audio.playNoise(0.04, 0.2, 2200, 6800);
      } else if (stage === 1) {
        ctx.audio.playTone(1640, 0.028, 'triangle', 0.15, 1820);
        ctx.setTimeout(() => ctx.audio.playTone(1920, 0.028, 'triangle', 0.14, 2120), 42);
        ctx.setTimeout(() => ctx.audio.playTone(2180, 0.028, 'triangle', 0.12, 2360), 82);
      } else if (stage === 2) {
        ctx.audio.playTone(1380, 0.05, 'sine', 0.2, 1780);
        ctx.audio.playNoise(0.025, 0.12, 2400, 6000);
      } else if (stage === 3) {
        ctx.audio.playTone(980, 0.065, 'triangle', 0.34, 420);
        ctx.audio.playTone(2360, 0.085, 'sine', 0.22, 1960);
        ctx.audio.playNoise(0.048, 0.28, 1800, 7400);
      }
    }

    function playRoll() {
      ctx.audio.playNoise(0.22, 0.26, 220, 1550);
      ctx.audio.playTone(168, 0.13, 'sine', 0.22, 66);
    }

    function playCloseCall() {
      ctx.audio.playTone(2680, 0.18, 'sine', 0.26, 620);
      ctx.audio.playTone(1760, 0.14, 'triangle', 0.14, 2140);
      ctx.audio.playNoise(0.14, 0.24, 2100, 7800);
    }

    function playRicochet() {
      ctx.audio.playTone(1820, 0.065, 'sine', 0.32, 3450);
      ctx.audio.playTone(2460, 0.14, 'triangle', 0.24, 1920);
      ctx.audio.playNoise(0.06, 0.34, 2400, 7800);
      ctx.setTimeout(() => ctx.audio.playTone(3420, 0.28, 'sine', 0.26, 940), 58);
    }

    function playKillImpact() {
      ctx.audio.playTone(96, 0.32, 'sawtooth', 0.36, 40);
      ctx.audio.playTone(146.83, 0.55, 'triangle', 0.26, 138);
      ctx.audio.playTone(220, 0.48, 'triangle', 0.18);
      ctx.audio.playTone(174.61, 0.52, 'sine', 0.16);
      ctx.audio.playNoise(0.14, 0.36, 260, 3200);
    }

    function playFootstep() {
      ctx.audio.playNoise(0.028, 0.055, 320, 1400);
      ctx.audio.playTone(3100 + Math.random() * 450, 0.026, 'sine', 0.025);
    }

    function playShellTink() {
      ctx.audio.playTone(3050 + Math.random() * 520, 0.036, 'sine', 0.075, 2680);
    }

    // ---- Combat Actions ----
    function getOpponent(f) {
      return f.id === 1 ? state.p2 : state.p1;
    }

    function queueOrRun(f, action, leftCode, rightCode) {
      if (state.phase !== 'fight') return;
      if (f.state !== 'idle') {
        f.bufferAction = action;
        f.bufferTimer = 0.088;
        return;
      }
      f.bufferAction = null;
      f.bufferTimer = 0;
      if (action === 'shoot') triggerShoot(f);
      else if (action === 'roll') triggerRoll(f, leftCode, rightCode);
      else if (action === 'special') triggerSpecial(f);
    }

    function triggerShoot(f) {
      if (!f.loaded) {
        f.state = 'dryClick';
        f.stateDur = 0.12;
        f.stateTimer = 0.12;
        f.emptyShake = 0.38;
        playDryClick();
        addCallout(`空膛! 按[${f.keyReload}]`, f.x, -124, PAL.rustBright, 0.65, 14);
        return;
      }
      f.state = 'draw';
      f.stateDur = 0.085;
      f.stateTimer = 0.085;
      playDrawGlint();
      spawnDust(f.x, f.dir, 3, 32, 3.5);
    }

    function triggerRoll(f, leftCode, rightCode) {
      const l = heldKeys.has(leftCode);
      const r = heldKeys.has(rightCode);
      let rDir = -f.dir;
      let spd = 145;
      if (l && !r) {
        rDir = -1;
        spd = rDir === f.dir ? 320 : 290;
      } else if (r && !l) {
        rDir = 1;
        spd = rDir === f.dir ? 320 : 290;
      }
      f.state = 'roll';
      f.stateDur = 0.34;
      f.stateTimer = 0.34;
      f.invuln = 0.22;
      f.rollDir = rDir;
      f.vx = rDir * spd;
      playRoll();
      spawnDust(f.x, rDir, 8, 65, 5.2);

      // Detect panic-roll baited by opponent's feint
      const foe = getOpponent(f);
      const incoming = bullets.some((b) => b.ownerId === foe.id && (b.x - f.x) * b.dir < 18);
      if (!incoming && !foe.feintBaitedThisUse && state.time - foe.lastFeintAt < 0.5) {
        foe.feintBaitedThisUse = true;
        foe.baits += 1;
        bumpRally();
        addCallout('中计! BAITED!', f.x, -118, PAL.goldBright, 0.95, 16);
      }
    }

    function triggerSpecial(f) {
      if (!f.loaded) {
        f.state = 'reload';
        f.stateDur = 0.46;
        f.stateTimer = 0.46;
        f.reloadStage = 0;
        playReloadStage(0);
        spawnShell(f);
        spawnSparks(f.x + f.dir * 16, -66, 4, PAL.goldPale, 90);
      } else if (f.feintCd <= 0) {
        f.state = 'feint';
        f.stateDur = 0.22;
        f.stateTimer = 0.22;
        f.feintCd = 0.55;
        f.lastFeintAt = state.time;
        f.feintBaitedThisUse = false;
        playFeintCock();
        addCallout('咔嗒!', f.x + f.dir * 26, -98, PAL.goldPale, 0.36, 13);
      }
    }

    function fireBullet(f) {
      f.loaded = false;
      f.shots += 1;
      const mx = f.x + f.dir * MUZZLE_OFF;
      bullets.push({
        ownerId: f.id,
        dir: f.dir,
        originX: mx,
        x: mx,
        prevX: f.x + f.dir * 10,
        spawnedThisTick: true,
        yOff: BULLET_Y,
        vx: f.dir * BULLET_SPEED,
        nearMissed: false,
      });
      f.muzzleFlash = 0.075;
      f.recoil = 1;
      f.vx = -f.dir * 105;
      f.state = 'fireRec';
      f.stateDur = 0.21;
      f.stateTimer = 0.21;
      state.shake = Math.max(state.shake, 7.5);
      state.shakeDir = -f.dir;
      state.sepiaFlash = Math.max(state.sepiaFlash, 0.16);
      spawnMuzzleSmoke(mx, BULLET_Y, f.dir);
      spawnSparks(mx, BULLET_Y, 10, PAL.goldBright, 220, f.dir * 180);
      spawnDust(f.x, f.dir, 5, 50, 4);
      playGunshot();
    }

    function handleBulletClash(midX) {
      state.clashes += 1;
      bumpRally();
      state.hitStop = 0.095;
      state.shake = 11.5;
      state.shakeDir = Math.random() > 0.5 ? 1 : -1;
      state.sepiaFlash = Math.max(state.sepiaFlash, 0.34);
      spawnRing(midX, BULLET_Y, 58, PAL.goldBright, 0.3, 4);
      spawnRing(midX, BULLET_Y, 34, PAL.white, 0.2, 2.5);
      spawnSparks(midX, BULLET_Y, 26, PAL.goldBright, 380);
      spawnSparks(midX, BULLET_Y, 14, PAL.white, 290);
      // Two bright ricochet streaks blasting skyward
      sparks.push(
        { lx: midX, yOff: BULLET_Y, vx: -260, vy: -580, life: 0.34, maxLife: 0.34, color: PAL.white },
        { lx: midX, yOff: BULLET_Y, vx: 260, vy: -580, life: 0.34, maxLife: 0.34, color: PAL.white }
      );
      playRicochet();
      addCallout('子弹相撞! RICOCHET!', midX, -138, PAL.goldBright, 1.15, 20);
    }

    function handleCloseCall(b, target) {
      b.nearMissed = true;
      target.dodges += 1;
      bumpRally();
      target.closeCallFlash = 0.45;
      state.slowMoTimer = 0.22;
      state.slowMoScale = 0.44;
      spawnRing(target.x, BULLET_Y + 6, 36, PAL.goldPale, 0.24, 2.5);
      spawnSparks(target.x, BULLET_Y + 6, 12, PAL.goldBright, 210, b.dir * 120);
      playCloseCall();
      addCallout('擦弹闪避! CLOSE CALL!', target.x, -118, PAL.goldBright, 1.0, 17);
    }

    function scoreKill(attacker, defender, hitDir) {
      let reason = '拔枪绝杀';
      if (defender.state === 'reload') {
        reason = '趁装弹截杀';
        attacker.punishes += 1;
      } else if (defender.state === 'rollRec' || (defender.state === 'roll' && defender.invuln <= 0)) {
        reason = state.time - attacker.lastFeintAt < 1.15 ? '假动作预判绝杀' : '抓翻滚起身';
        attacker.punishes += 1;
      } else if (defender.state === 'feint' || defender.state === 'fireRec') {
        reason = '抓破绽击杀';
        attacker.punishes += 1;
      }

      attacker.score += 1;
      defender.state = 'hit';
      defender.stateDur = 1.2;
      defender.stateTimer = 1.2;
      defender.invuln = 0;
      defender.hitFlash = 1;
      defender.hitProgress = 0;
      defender.vx = hitDir * 220;
      defender.hasHat = false;
      defender.hasGun = false;
      spawnFlyingProp('hat', defender, hitDir);
      spawnFlyingProp('gun', defender, hitDir);

      state.roundWinner = attacker.id;
      state.hitStop = 0.13;
      state.shake = 15;
      state.shakeDir = hitDir;
      state.sepiaFlash = 0.88;
      state.slowMoTimer = 0;
      state.phase = 'kill';
      state.killTimer = 1.5;
      state.killTitle = '一枪毙命! BULLSEYE!';
      state.killSub = `${attacker.name} · ${reason} (${state.p1.score} : ${state.p2.score})`;

      const hitX = defender.x - hitDir * 10;
      spawnRing(hitX, BULLET_Y, 68, PAL.goldBright, 0.34, 4.5);
      spawnRing(hitX, BULLET_Y, 40, PAL.white, 0.22, 3);
      spawnSparks(hitX, BULLET_Y, 26, PAL.goldBright, 360, hitDir * 140);
      spawnSparks(hitX, BULLET_Y, 16, PAL.rustGlow, 280, hitDir * 90);
      spawnDust(defender.x, -hitDir, 10, 75, 5.5);
      addCallout('一枪毙命! BULLSEYE!', hitX, -142, PAL.goldBright, 1.35, 22);
      playKillImpact();

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    // ---- Simulation ----
    function updateGunslinger(f, dt, leftCode, rightCode) {
      f.feintCd = Math.max(0, f.feintCd - dt);
      f.invuln = Math.max(0, f.invuln - dt);
      f.muzzleFlash = Math.max(0, f.muzzleFlash - dt);
      f.recoil = Math.max(0, f.recoil - dt * 5.2);
      f.hitFlash = Math.max(0, f.hitFlash - dt * 2.8);
      f.emptyShake = Math.max(0, f.emptyShake - dt);
      f.loadFlash = Math.max(0, f.loadFlash - dt);
      f.closeCallFlash = Math.max(0, f.closeCallFlash - dt);
      if (f.bufferTimer > 0) {
        f.bufferTimer -= dt;
        if (f.bufferTimer <= 0) f.bufferAction = null;
      }

      if (f.state === 'idle') {
        if (f.bufferAction && state.phase === 'fight') {
          queueOrRun(f, f.bufferAction, leftCode, rightCode);
        }
      }

      if (f.state === 'idle') {
        const l = heldKeys.has(leftCode);
        const r = heldKeys.has(rightCode);
        const moveDir = l && !r ? -1 : r && !l ? 1 : 0;
        if (moveDir !== 0 && state.phase === 'fight') {
          const spd = moveDir === f.dir ? 255 : 235;
          f.vx = lerp(f.vx, moveDir * spd, clamp(dt * 18, 0, 1));
          const prev = Math.sin(f.stepPhase);
          f.stepPhase += dt * 13.5;
          if (prev < 0 && Math.sin(f.stepPhase) >= 0) {
            spawnDust(f.x, moveDir, 3, 28, 3.2);
            playFootstep();
          }
        } else {
          f.vx *= Math.pow(0.001, dt);
        }
        f.aimRaise = lerp(f.aimRaise, 0, clamp(dt * 14, 0, 1));
      } else {
        f.stateTimer -= dt;
        const elapsed = f.stateDur - Math.max(0, f.stateTimer);
        if (f.state === 'draw') {
          f.vx *= Math.pow(0.02, dt);
          f.aimRaise = lerp(f.aimRaise, 1, clamp(dt * 38, 0, 1));
          if (f.stateTimer <= 0) fireBullet(f);
        } else if (f.state === 'fireRec') {
          f.vx *= Math.pow(0.015, dt);
          f.aimRaise = lerp(f.aimRaise, 0.72, clamp(dt * 10, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'roll') {
          f.vx *= Math.pow(0.28, dt);
          f.aimRaise = 0;
          if (Math.random() < dt * 26) spawnDust(f.x, f.rollDir, 1, 30, 3.8);
          if (f.stateTimer <= 0) {
            f.state = 'rollRec';
            f.stateDur = 0.24;
            f.stateTimer = 0.24;
            f.invuln = 0;
            spawnDust(f.x, -f.rollDir, 4, 34, 3.6);
          }
        } else if (f.state === 'rollRec') {
          f.vx *= Math.pow(0.006, dt);
          f.aimRaise = lerp(f.aimRaise, 0, clamp(dt * 12, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'reload') {
          f.vx *= Math.pow(0.015, dt);
          f.aimRaise = lerp(f.aimRaise, 0.55, clamp(dt * 16, 0, 1));
          if (f.reloadStage === 0 && elapsed >= 0.14) {
            f.reloadStage = 1;
            playReloadStage(1);
          } else if (f.reloadStage === 1 && elapsed >= 0.29) {
            f.reloadStage = 2;
            playReloadStage(2);
          }
          if (f.stateTimer <= 0) {
            f.loaded = true;
            f.loadFlash = 0.45;
            f.state = 'idle';
            bumpRally();
            playReloadStage(3);
            spawnSparks(f.x + f.dir * 20, -68, 8, PAL.goldBright, 130);
            addCallout('上膛!', f.x, -128, PAL.silver, 0.55, 14);
          }
        } else if (f.state === 'feint') {
          f.vx *= Math.pow(0.015, dt);
          f.aimRaise = lerp(f.aimRaise, 0.62, clamp(dt * 28, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'dryClick') {
          f.vx *= Math.pow(0.02, dt);
          f.aimRaise = lerp(f.aimRaise, 0.5, clamp(dt * 20, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'hit') {
          f.vx *= Math.pow(0.06, dt);
          f.hitProgress = clamp(f.hitProgress + dt * 2.1, 0, 1);
        }
      }

      f.x = clamp(f.x + f.vx * dt, STREET_MIN, STREET_MAX);
      f.clothLag = lerp(f.clothLag, -f.vx * 0.045 + 6, clamp(dt * 9, 0, 1));
    }

    function updateBullets(dt, canHit) {
      for (const b of bullets) {
        if (b.spawnedThisTick) {
          b.spawnedThisTick = false;
        } else {
          b.prevX = b.x;
        }
        b.x += b.vx * dt;
        if (Math.random() < dt * 42) {
          smokePuffs.push({
            lx: b.x - b.dir * 14,
            yOff: b.yOff + (Math.random() - 0.5) * 3,
            vx: -b.dir * 24 + 14,
            vy: -6 + (Math.random() - 0.5) * 10,
            r: 2.2 + Math.random() * 2.2,
            life: 0.16 + Math.random() * 0.12,
            maxLife: 0.28,
          });
        }
      }

      // 1. Bullet-vs-bullet ricochet check first (swept interval overlap handles point-blank ties)
      const dead = new Set();
      for (let i = 0; i < bullets.length; i++) {
        if (dead.has(i)) continue;
        for (let j = i + 1; j < bullets.length; j++) {
          if (dead.has(j)) continue;
          const a = bullets[i];
          const b = bullets[j];
          if (a.ownerId === b.ownerId) continue;
          const aLo = Math.min(a.prevX, a.x);
          const aHi = Math.max(a.prevX, a.x);
          const bLo = Math.min(b.prevX, b.x);
          const bHi = Math.max(b.prevX, b.x);
          if (Math.max(aLo, bLo) - 9 <= Math.min(aHi, bHi) + 9) {
            dead.add(i);
            dead.add(j);
            const hitX = (Math.max(aLo, bLo) + Math.min(aHi, bHi)) * 0.5;
            handleBulletClash(hitX);
          }
        }
      }

      // 2. Swept bullet-vs-gunslinger check
      if (canHit && state.phase === 'fight') {
        for (let i = 0; i < bullets.length; i++) {
          if (dead.has(i)) continue;
          const b = bullets[i];
          const attacker = b.ownerId === 1 ? state.p1 : state.p2;
          const target = b.ownerId === 1 ? state.p2 : state.p1;
          const lo = Math.min(b.prevX, b.x);
          const hi = Math.max(b.prevX, b.x);
          if (!b.nearMissed && hi >= target.x - HIT_HALF_W && lo <= target.x + HIT_HALF_W) {
            if (target.invuln > 0) {
              handleCloseCall(b, target);
            } else {
              dead.add(i);
              scoreKill(attacker, target, b.dir);
              break;
            }
          }
        }
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        if (dead.has(i)) {
          bullets.splice(i, 1);
        } else if (b.x < -90 || b.x > 1090) {
          bullets.splice(i, 1);
        }
      }
    }

    function updateParticles(dt, simDt) {
      for (const m of ambientDust) {
        m.x += (m.vx + Math.sin(state.time * 1.4 + m.phase) * 10) * dt;
        m.y += (m.vy + Math.cos(state.time * 1.1 + m.phase) * 5) * dt;
        if (m.x > W + 8) { m.x = -8; m.y = Math.random() * H; }
        if (m.y < -8) m.y = H + 8;
        if (m.y > H + 8) m.y = -8;
      }

      for (const tw of tumbleweeds) {
        tw.lx += tw.vx * dt;
        tw.ang += (tw.vx / tw.r) * dt;
        tw.bounce += dt * 4.2;
        if (tw.lx > 1160) tw.lx = -180 - Math.random() * 240;
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.lx += s.vx * simDt;
        s.yOff += s.vy * simDt;
        s.vy += 540 * simDt;
        s.life -= simDt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const p = dustPuffs[i];
        p.lx += (p.vx + 18) * simDt;
        p.yOff += p.vy * simDt;
        p.r += 10 * simDt;
        p.life -= simDt;
        if (p.life <= 0) dustPuffs.splice(i, 1);
      }
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const p = smokePuffs[i];
        p.lx += p.vx * simDt;
        p.yOff += p.vy * simDt;
        p.vx *= Math.pow(0.18, simDt);
        p.r += 15 * simDt;
        p.life -= simDt;
        if (p.life <= 0) smokePuffs.splice(i, 1);
      }
      for (let i = shells.length - 1; i >= 0; i--) {
        const sh = shells[i];
        sh.lx += sh.vx * simDt;
        sh.yOff += sh.vy * simDt;
        sh.vy += 760 * simDt;
        sh.ang += sh.vAng * simDt;
        if (sh.yOff > -2) {
          sh.yOff = -2;
          sh.vy = -sh.vy * 0.42;
          sh.vx *= 0.62;
          sh.vAng *= 0.55;
          if (sh.bounces < 2) playShellTink();
          sh.bounces += 1;
        }
        sh.life -= simDt;
        if (sh.life <= 0) shells.splice(i, 1);
      }
      for (const fp of flyingProps) {
        fp.lx += fp.vx * simDt;
        fp.yOff += fp.vy * simDt;
        fp.vy += 780 * simDt;
        fp.ang += fp.vAng * simDt;
        if (fp.yOff > -5) {
          fp.yOff = -5;
          fp.vy = -fp.vy * 0.45;
          fp.vx *= 0.68;
          fp.vAng *= 0.58;
          if (fp.bounces < 2) spawnDust(fp.lx, -Math.sign(fp.vx) || 1, 3, 24, 3);
          fp.bounces += 1;
        }
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.life -= dt;
        const t = 1 - clamp(rg.life / rg.maxLife, 0, 1);
        rg.r = lerp(5, rg.maxR, 1 - Math.pow(1 - t, 3));
        if (rg.life <= 0) rings.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].yOff -= 20 * dt;
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }
    }

    function update(dt) {
      if (document.hidden && heldKeys.size) heldKeys.clear();
      state.time += dt;
      state.grainTick += 1;
      if (state.grainTick % 2 === 0) {
        state.grainOx = Math.floor(Math.random() * 128);
        state.grainOy = Math.floor(Math.random() * 128);
      }

      state.shake = Math.max(0, state.shake - dt * 42);
      state.sepiaFlash = Math.max(0, state.sepiaFlash - dt * 2.4);
      const targetExtra = state.phase === 'kill' ? 16 : state.phase === 'intro' ? 10 : state.slowMoTimer > 0 ? 7 : 0;
      state.barExtra = lerp(state.barExtra, targetExtra, clamp(dt * 8, 0, 1));

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        updateParticles(dt * 0.25, dt * 0.08);
        return;
      }

      let timeScale = 1;
      if (state.slowMoTimer > 0) {
        state.slowMoTimer -= dt;
        timeScale = state.slowMoScale;
      }

      if (state.phase === 'intro') {
        updateParticles(dt, dt);
        updateGunslinger(state.p1, dt, '__none', '__none');
        updateGunslinger(state.p2, dt, '__none', '__none');
        state.introTimer -= dt;
        if (state.introTimer <= 0) {
          state.phase = 'fight';
          addCallout('DRAW! 开火!', CENTER_X, -162, PAL.goldBright, 0.72, 24);
          playDrawWhistle();
        }
        return;
      }

      if (state.phase === 'fight') {
        const simDt = dt * timeScale;
        updateGunslinger(state.p1, simDt, 'KeyA', 'KeyD');
        updateGunslinger(state.p2, simDt, 'ArrowLeft', 'ArrowRight');

        if (state.p2.x - state.p1.x < MIN_SEP) {
          const mid = (state.p1.x + state.p2.x) * 0.5;
          state.p1.x = clamp(mid - MIN_SEP * 0.5, STREET_MIN, STREET_MAX - MIN_SEP);
          state.p2.x = clamp(state.p1.x + MIN_SEP, STREET_MIN + MIN_SEP, STREET_MAX);
        }

        updateBullets(simDt, true);
        updateParticles(dt, simDt);
      } else if (state.phase === 'kill') {
        const p = 1 - clamp(state.killTimer / 1.5, 0, 1);
        const simDt = dt * lerp(0.28, 0.62, p);
        updateGunslinger(state.p1, simDt, '__none', '__none');
        updateGunslinger(state.p2, simDt, '__none', '__none');
        updateBullets(simDt, false);
        updateParticles(dt, simDt);
        state.killTimer -= dt;
        if (state.killTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.matchOverGuard = 0.35;
            state.winner = state.p1.score >= target ? 1 : 2;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
            ctx.audio.sfx('win', 'default');
          } else {
            resetRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverGuard = Math.max(0, state.matchOverGuard - dt);
        updateParticles(dt, dt * 0.4);
      }
    }

    // ---- Drawing Helpers ----
    function drawRoundRect(x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.lineTo(x + w - rr, y);
      c.quadraticCurveTo(x + w, y, x + w, y + rr);
      c.lineTo(x + w, y + h - rr);
      c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      c.lineTo(x + rr, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - rr);
      c.lineTo(x, y + rr);
      c.quadraticCurveTo(x, y, x + rr, y);
      c.closePath();
    }

    function drawGlintStar(x, y, r, color = PAL.white, alpha = 1) {
      c.save();
      c.translate(x, y);
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r : r * 0.22;
        if (i === 0) c.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else c.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      c.closePath();
      c.fill();
      c.fillStyle = PAL.white;
      c.beginPath();
      c.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawCactus(x, baseY, h, flip = 1) {
      const w = h * 0.14;
      c.save();
      c.translate(x, baseY);
      c.scale(flip, 1);
      c.fillStyle = PAL.townDark;
      c.strokeStyle = PAL.townDark;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -h);
      c.moveTo(0, -h * 0.48);
      c.lineTo(-w * 2.2, -h * 0.48);
      c.lineTo(-w * 2.2, -h * 0.78);
      c.moveTo(0, -h * 0.6);
      c.lineTo(w * 2.0, -h * 0.6);
      c.lineTo(w * 2.0, -h * 0.88);
      c.stroke();
      c.restore();
    }

    function drawCowboyHat(x, y, s, style, bandColor, dir = 1) {
      c.save();
      c.translate(x, y);
      c.fillStyle = PAL.ink;
      c.strokeStyle = PAL.inkDeep;
      c.lineWidth = 1.4 * s;
      // Brim
      c.beginPath();
      if (style === 'flat') {
        c.ellipse(0, 2 * s, 24 * s, 3.8 * s, 0, 0, Math.PI * 2);
      } else {
        c.moveTo(-25 * s, -2 * s);
        c.quadraticCurveTo(-12 * s, 5 * s, 0, 4.5 * s);
        c.quadraticCurveTo(12 * s, 5 * s, 25 * s, -2 * s);
        c.quadraticCurveTo(10 * s, 1 * s, 0, 0.5 * s);
        c.quadraticCurveTo(-10 * s, 1 * s, -25 * s, -2 * s);
      }
      c.fill();
      c.stroke();
      // Crown
      c.beginPath();
      if (style === 'flat') {
        c.moveTo(-12 * s, 1 * s);
        c.lineTo(-10 * s, -12 * s);
        c.lineTo(10 * s, -12 * s);
        c.lineTo(12 * s, 1 * s);
      } else {
        c.moveTo(-12 * s, 2 * s);
        c.lineTo(-9.5 * s, -14 * s);
        c.quadraticCurveTo(0, -9.5 * s, 9.5 * s, -14 * s);
        c.lineTo(12 * s, 2 * s);
      }
      c.closePath();
      c.fill();
      // Warm sunlit rim on crown
      c.strokeStyle = 'rgba(240, 222, 192, 0.35)';
      c.lineWidth = 1.1 * s;
      c.beginPath();
      c.moveTo(-dir * 9.5 * s, -11.5 * s);
      c.lineTo(dir * 9.5 * s, -11.5 * s);
      c.stroke();
      // Hatband
      c.fillStyle = bandColor;
      c.fillRect(-11.3 * s, -3.2 * s, 22.6 * s, 3.2 * s);
      c.fillStyle = PAL.goldBright;
      c.fillRect(dir * 2 * s, -3.5 * s, 4 * s, 3.8 * s);
      c.restore();
    }

    function drawBackground() {
      const fy = viewMap.floorY;
      const horizonY = fy - Math.max(26, (fy - viewMap.barH) * 0.14);

      // Scorching golden CinemaScope sky (overscanned for screen-shake safety)
      const sky = c.createLinearGradient(0, 0, 0, horizonY + 12);
      sky.addColorStop(0, '#f5e6c8');
      sky.addColorStop(0.38, PAL.sand);
      sky.addColorStop(0.75, PAL.sandMid);
      sky.addColorStop(1, PAL.amber);
      c.fillStyle = sky;
      c.fillRect(-32, -32, W + 64, fy + 48);

      // Faint streaky sunlit desert clouds
      c.fillStyle = 'rgba(251, 243, 226, 0.42)';
      for (let i = 0; i < 4; i++) {
        const cx = ((W * (0.18 + i * 0.27) + state.time * (3 + i * 0.8)) % (W + 260)) - 130;
        const cy = viewMap.barH + (horizonY - viewMap.barH) * (0.2 + (i % 2) * 0.14);
        c.beginPath();
        c.ellipse(cx, cy, 88 + i * 18, 8 + (i % 2) * 4, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Giant blazing western sun centered between both duelists
      const sunX = W * 0.5;
      const sunY = horizonY - (horizonY - viewMap.barH) * 0.16;
      const sunR = clamp(Math.min(W, H) * 0.115, 48, 88);
      const halo = c.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 3.1);
      halo.addColorStop(0, 'rgba(255, 247, 220, 0.78)');
      halo.addColorStop(0.4, 'rgba(251, 191, 36, 0.22)');
      halo.addColorStop(1, 'rgba(207, 138, 66, 0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(sunX, sunY, sunR * 3.1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.sandPale;
      c.beginPath();
      c.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      c.fill();

      // Circling desert vultures
      c.strokeStyle = 'rgba(43, 24, 14, 0.55)';
      c.lineWidth = 1.4;
      for (const v of vultures) {
        const vx = W * v.cx + Math.cos(state.time * v.speed + v.phase) * W * v.rx;
        const vy = viewMap.barH + (horizonY - viewMap.barH) * v.cy + Math.sin(state.time * v.speed + v.phase) * H * v.ry;
        const flap = Math.sin(state.time * 3.2 + v.phase) * 2.2;
        c.beginPath();
        c.moveTo(vx - v.size, vy + flap);
        c.quadraticCurveTo(vx - v.size * 0.4, vy - 3, vx, vy);
        c.quadraticCurveTo(vx + v.size * 0.4, vy - 3, vx + v.size, vy + flap);
        c.stroke();
      }

      // Distant Monument Valley mesas (2 layers)
      const drawMesaLayer = (pts, color) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, fy);
        for (const [px, py] of pts) {
          c.lineTo(W * px, horizonY - (horizonY - viewMap.barH) * py);
        }
        c.lineTo(W, fy);
        c.closePath();
        c.fill();
      };
      drawMesaLayer(
        [[0, 0.08], [0.09, 0.09], [0.13, 0.3], [0.22, 0.3], [0.25, 0.11], [0.34, 0.1], [0.37, 0.21], [0.43, 0.21], [0.46, 0.07],
         [0.57, 0.07], [0.61, 0.26], [0.68, 0.26], [0.71, 0.13], [0.79, 0.14], [0.83, 0.34], [0.93, 0.34], [0.96, 0.12], [1, 0.11]],
        PAL.mesaFar
      );
      drawMesaLayer(
        [[0, 0.04], [0.06, 0.04], [0.09, 0.17], [0.16, 0.17], [0.19, 0.03], [0.31, 0.02], [0.35, 0.09], [0.39, 0.02],
         [0.64, 0.02], [0.69, 0.14], [0.76, 0.14], [0.8, 0.03], [0.89, 0.05], [0.92, 0.19], [1, 0.19]],
        PAL.mesaNear
      );

      // Telegraph poles & sagging wire linking left saloon to right sheriff
      const poleL = toX(155);
      const poleR = toX(845);
      const poleH = clamp(viewMap.charScale * 135, 86, 165);
      c.strokeStyle = 'rgba(43, 24, 14, 0.42)';
      c.lineWidth = 2.4;
      for (const px of [poleL, poleR]) {
        c.beginPath();
        c.moveTo(px, horizonY + 18);
        c.lineTo(px, horizonY - poleH);
        c.moveTo(px - 14, horizonY - poleH + 10);
        c.lineTo(px + 14, horizonY - poleH + 10);
        c.stroke();
      }
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(poleL - 11, horizonY - poleH + 10);
      c.quadraticCurveTo(W * 0.5, horizonY - poleH + 34, poleR - 11, horizonY - poleH + 10);
      c.moveTo(poleL + 11, horizonY - poleH + 10);
      c.quadraticCurveTo(W * 0.5, horizonY - poleH + 40, poleR + 11, horizonY - poleH + 10);
      c.stroke();

      // Silhouetted Western frontier buildings framing the dusty street
      const bBase = horizonY + 20;
      const bs = clamp(viewMap.scale, 0.65, 1.18);

      // Left: Wooden Saloon
      const sx = toX(-15);
      const sw = 148 * bs;
      const sh = 148 * bs;
      c.fillStyle = PAL.townMid;
      c.fillRect(sx, bBase - sh, sw, sh);
      c.fillStyle = PAL.townDark;
      // False-front parapet crown
      c.fillRect(sx - 4 * bs, bBase - sh - 22 * bs, sw + 8 * bs, 24 * bs);
      c.fillRect(sx + 26 * bs, bBase - sh - 36 * bs, sw - 52 * bs, 16 * bs);
      // Warm glowing upper saloon windows
      c.fillStyle = 'rgba(245, 178, 72, 0.42)';
      for (let i = 0; i < 3; i++) {
        c.fillRect(sx + (18 + i * 42) * bs, bBase - sh + 22 * bs, 24 * bs, 34 * bs);
      }
      // Porch awning & posts
      c.fillStyle = PAL.townDark;
      c.fillRect(sx, bBase - 68 * bs, sw + 18 * bs, 9 * bs);
      for (let i = 0; i < 3; i++) {
        c.fillRect(sx + (14 + i * 56) * bs, bBase - 60 * bs, 5 * bs, 60 * bs);
      }
      // Swinging batwing doors
      const sway = Math.sin(state.time * 2.1) * 3 * bs;
      c.fillStyle = '#5c3119';
      c.fillRect(sx + 48 * bs, bBase - 42 * bs, 18 * bs + sway * 0.4, 28 * bs);
      c.fillRect(sx + 70 * bs - sway * 0.4, bBase - 42 * bs, 18 * bs + sway * 0.4, 28 * bs);
      c.fillStyle = 'rgba(240, 222, 192, 0.72)';
      c.font = `900 ${Math.round(13 * bs)}px Georgia, serif`;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillText('SALOON', sx + sw * 0.5, bBase - sh - 7 * bs);

      // Right: Sheriff's Office + leaning wagon wheel
      const rx = toX(1015) - 142 * bs;
      const rw = 142 * bs;
      const rh = 132 * bs;
      c.fillStyle = PAL.townMid;
      c.fillRect(rx, bBase - rh, rw, rh);
      c.fillStyle = PAL.townDark;
      c.fillRect(rx - 4 * bs, bBase - rh - 18 * bs, rw + 8 * bs, 20 * bs);
      c.fillStyle = 'rgba(245, 178, 72, 0.32)';
      c.fillRect(rx + 22 * bs, bBase - rh + 24 * bs, 28 * bs, 30 * bs);
      c.fillRect(rx + 88 * bs, bBase - rh + 24 * bs, 28 * bs, 30 * bs);
      c.fillStyle = PAL.townDark;
      c.fillRect(rx - 16 * bs, bBase - 62 * bs, rw + 16 * bs, 8 * bs);
      for (let i = 0; i < 3; i++) {
        c.fillRect(rx + (12 + i * 54) * bs, bBase - 54 * bs, 5 * bs, 54 * bs);
      }
      c.fillStyle = 'rgba(240, 222, 192, 0.72)';
      c.fillText('SHERIFF', rx + rw * 0.5, bBase - rh - 4 * bs);
      // Wagon wheel leaning beside sheriff porch
      const wx = rx - 14 * bs;
      const wy = bBase - 18 * bs;
      c.strokeStyle = PAL.townDark;
      c.lineWidth = 2.8 * bs;
      c.beginPath();
      c.arc(wx, wy, 17 * bs, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = 1.4 * bs;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        c.beginPath();
        c.moveTo(wx - Math.cos(a) * 17 * bs, wy - Math.sin(a) * 17 * bs);
        c.lineTo(wx + Math.cos(a) * 17 * bs, wy + Math.sin(a) * 17 * bs);
        c.stroke();
      }

      // Flanking desert saguaros
      drawCactus(toX(205), bBase - 4, 54 * bs, 1);
      drawCactus(toX(305), bBase - 8, 30 * bs, -1);
      drawCactus(toX(705), bBase - 7, 34 * bs, 1);
      drawCactus(toX(795), bBase - 3, 58 * bs, -1);

      // Sun-baked ochre street surface
      const dirt = c.createLinearGradient(0, horizonY + 12, 0, H);
      dirt.addColorStop(0, '#c6874a');
      dirt.addColorStop(0.22, PAL.dirtTop);
      dirt.addColorStop(0.55, PAL.dirtMid);
      dirt.addColorStop(1, PAL.dirtDeep);
      c.fillStyle = dirt;
      c.fillRect(-32, horizonY + 12, W + 64, H - horizonY + 64);

      // Subtle horizon haze line & wagon wheel ruts
      c.strokeStyle = 'rgba(86, 41, 13, 0.22)';
      c.lineWidth = 2;
      for (const off of [-6, 12, 26]) {
        c.beginPath();
        c.moveTo(0, fy + off);
        c.lineTo(W, fy + off);
        c.stroke();
      }

      // Seeded desert pebbles & cracks
      for (const pb of pebbles) {
        c.fillStyle = pb.dark ? 'rgba(43, 24, 14, 0.28)' : 'rgba(240, 222, 192, 0.26)';
        const py = horizonY + 18 + pb.dy * (H - viewMap.barH - horizonY - 22);
        c.beginPath();
        c.ellipse(toX(pb.lx), py, pb.rx, pb.ry, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Ten Paces chalked duel line markers (220..780, step = 56)
      const laneL = toX(STREET_MIN - 18);
      const laneR = toX(STREET_MAX + 18);
      c.fillStyle = 'rgba(240, 222, 192, 0.14)';
      c.fillRect(laneL, fy - 4, laneR - laneL, 18);
      c.strokeStyle = 'rgba(146, 64, 14, 0.45)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(laneL, fy - 4);
      c.lineTo(laneR, fy - 4);
      c.moveTo(laneL, fy + 14);
      c.lineTo(laneR, fy + 14);
      c.stroke();

      for (let i = 0; i <= 10; i++) {
        const lx = P1_START + i * ((P2_START - P1_START) / 10);
        const sxm = toX(lx);
        const isEnd = i === 0 || i === 10;
        const isMid = i === 5;
        c.strokeStyle = isEnd
          ? (i === 0 ? 'rgba(185, 28, 28, 0.8)' : 'rgba(38, 70, 109, 0.85)')
          : isMid ? 'rgba(251, 191, 36, 0.82)' : 'rgba(240, 222, 192, 0.45)';
        c.lineWidth = isEnd || isMid ? 2.6 : 1.3;
        c.beginPath();
        c.moveTo(sxm, fy - (isMid ? 6 : 3));
        c.lineTo(sxm, fy + (isMid ? 16 : 13));
        c.stroke();
      }

      // Wooden boundary hitching posts at street edges
      for (const endLx of [STREET_MIN - 18, STREET_MAX + 18]) {
        const px = toX(endLx);
        c.fillStyle = PAL.townDark;
        c.fillRect(px - 3, fy - 34, 6, 42);
        c.fillStyle = PAL.gold;
        c.fillRect(px - 4.5, fy - 36, 9, 4);
      }

      // Rolling background tumbleweeds
      for (const tw of tumbleweeds) {
        const tx = toX(tw.lx);
        const ty = fy - 14 - Math.abs(Math.sin(tw.bounce)) * 8;
        c.save();
        c.translate(tx, ty);
        c.rotate(tw.ang);
        c.strokeStyle = 'rgba(67, 37, 21, 0.52)';
        c.lineWidth = 1.4;
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI) / 5;
          c.beginPath();
          c.ellipse(0, 0, tw.r, tw.r * (0.45 + (k % 3) * 0.2), a, 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
      }

      // Wind-swept sunlit desert dust streaks
      for (const m of ambientDust) {
        c.fillStyle = `rgba(251, 243, 226, ${m.alpha})`;
        c.beginPath();
        c.ellipse(m.x, m.y, m.r * 1.9, m.r * 0.65, 0, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawBulletIndicator(f, anchorX, topY, s) {
      const shakeX = f.emptyShake > 0 ? Math.sin(state.time * 58) * 5 * s * (f.emptyShake / 0.38) : 0;
      const iy = Math.max(viewMap.barH + state.barExtra + 28, topY);
      const ix = anchorX + shakeX;

      c.save();
      c.translate(ix, iy);

      const badgeR = clamp(18 * s, 14, 22);
      // Dark medallion plate for razor readability against golden sky
      c.beginPath();
      c.arc(0, 0, badgeR, 0, Math.PI * 2);
      c.fillStyle = f.loaded ? 'rgba(28, 25, 23, 0.84)' : 'rgba(28, 25, 23, 0.66)';
      c.fill();
      c.lineWidth = f.loadFlash > 0 ? 3 : 2;
      c.strokeStyle = f.loadFlash > 0 ? PAL.white : f.loaded ? PAL.goldBright : 'rgba(240, 222, 192, 0.45)';
      c.stroke();

      // Reload circular sweep ring
      if (f.state === 'reload') {
        const prog = 1 - clamp(f.stateTimer / f.stateDur, 0, 1);
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 3.6;
        c.beginPath();
        c.arc(0, 0, badgeR + 4.5, -Math.PI * 0.5, -Math.PI * 0.5 + prog * Math.PI * 2);
        c.stroke();
      }

      // Large unmistakable silver-bullet cartridge silhouette
      const bw = badgeR * 0.52;
      const bh = badgeR * 1.18;
      c.save();
      c.rotate(f.dir * 0.24);
      if (f.loaded) {
        // Silver ogive bullet tip
        const tipGrad = c.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
        tipGrad.addColorStop(0, PAL.silverDark);
        tipGrad.addColorStop(0.4, PAL.white);
        tipGrad.addColorStop(1, PAL.silverMid);
        c.fillStyle = tipGrad;
        c.beginPath();
        c.moveTo(-bw * 0.48, -bh * 0.08);
        c.quadraticCurveTo(-bw * 0.46, -bh * 0.44, 0, -bh * 0.58);
        c.quadraticCurveTo(bw * 0.46, -bh * 0.44, bw * 0.48, -bh * 0.08);
        c.closePath();
        c.fill();
        // Brass casing body
        const casGrad = c.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
        casGrad.addColorStop(0, '#92400e');
        casGrad.addColorStop(0.42, PAL.goldBright);
        casGrad.addColorStop(1, '#b45309');
        c.fillStyle = casGrad;
        c.fillRect(-bw * 0.48, -bh * 0.08, bw * 0.96, bh * 0.52);
        // Rim base
        c.fillRect(-bw * 0.58, bh * 0.4, bw * 1.16, bh * 0.14);
        c.strokeStyle = PAL.inkDeep;
        c.lineWidth = 1.1;
        c.strokeRect(-bw * 0.48, -bh * 0.08, bw * 0.96, bh * 0.52);
        // Shimmer spark on tip
        const gleam = 0.55 + Math.sin(state.time * 6.5 + f.id * 2) * 0.45;
        if (gleam > 0.72) drawGlintStar(-bw * 0.12, -bh * 0.34, 5.5 * (gleam - 0.3), PAL.white, gleam);
      } else {
        // Hollow empty cartridge outline
        c.strokeStyle = 'rgba(240, 222, 192, 0.52)';
        c.setLineDash([2.5, 2.2]);
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(-bw * 0.46, bh * 0.48);
        c.lineTo(-bw * 0.46, -bh * 0.08);
        c.quadraticCurveTo(-bw * 0.44, -bh * 0.44, 0, -bh * 0.56);
        c.quadraticCurveTo(bw * 0.44, -bh * 0.44, bw * 0.46, -bh * 0.08);
        c.lineTo(bw * 0.46, bh * 0.48);
        c.closePath();
        c.stroke();
        c.setLineDash([]);
        // Subtle slash if idle/empty
        if (f.state !== 'reload') {
          c.strokeStyle = 'rgba(248, 113, 113, 0.78)';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(-bw * 0.75, -bw * 0.75);
          c.lineTo(bw * 0.75, bw * 0.75);
          c.stroke();
        }
      }
      c.restore();

      // Tiny crisp status text underneath medallion
      c.font = `900 ${Math.round(clamp(10.5 * s, 9.5, 12))}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'top';
      const label = f.state === 'reload'
        ? '装弹中'
        : f.loaded
          ? `P${f.id} 有弹`
          : `空膛 [${f.keyReload}]`;
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(28, 25, 23, 0.85)';
      c.strokeText(label, 0, badgeR + 4);
      c.fillStyle = f.state === 'reload' ? PAL.goldBright : f.loaded ? PAL.goldPale : '#fca5a5';
      c.fillText(label, 0, badgeR + 4);

      c.restore();
    }

    function drawCowboy(f) {
      const s = viewMap.charScale;
      const sx = toX(ctx.smoothNet ? ctx.smoothNet(f.id === 1 ? 'p1x' : 'p2x', f.x, 6.2, 195) : f.x);
      const fy = viewMap.floorY + 5;
      const d = f.dir;

      c.save();
      c.translate(sx, fy);

      // Ground shadow
      const isRoll = f.state === 'roll';
      const shadW = isRoll ? 28 * s : f.state === 'hit' ? (32 + f.hitProgress * 26) * s : 30 * s;
      c.fillStyle = 'rgba(28, 25, 23, 0.34)';
      c.beginPath();
      c.ellipse(f.state === 'hit' ? -d * f.hitProgress * 22 * s : 0, 2, shadW, 6.5 * s, 0, 0, Math.PI * 2);
      c.fill();

      // Dodge-roll low combat tumble (ducks cleanly underneath BULLET_Y = -66!)
      if (isRoll) {
        const prog = 1 - clamp(f.stateTimer / f.stateDur, 0, 1);
        const cy = (-20 - Math.sin(prog * Math.PI) * 7) * s;
        const spin = f.rollDir * prog * Math.PI * 2.1;

        c.save();
        c.translate(0, cy);
        // Active 220ms i-frame golden-ivory flash aura & motion arc
        if (f.invuln > 0) {
          c.strokeStyle = f.closeCallFlash > 0 ? PAL.white : 'rgba(251, 191, 36, 0.85)';
          c.lineWidth = (f.closeCallFlash > 0 ? 4.2 : 3) * s;
          c.beginPath();
          c.arc(0, 0, 24 * s, spin - 1.1, spin + 1.3);
          c.stroke();
          c.globalAlpha = 0.82;
        }
        c.rotate(spin);
        // Tucked rolling cowboy silhouette
        c.fillStyle = f.coat;
        c.strokeStyle = PAL.inkDeep;
        c.lineWidth = 2 * s;
        c.beginPath();
        c.ellipse(0, 0, 19 * s, 15 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        // Poncho / scarf wrap stripe
        c.fillStyle = f.scarf;
        c.fillRect(-14 * s, -4 * s, 28 * s, 7 * s);
        // Tucked boots & hat rim
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.ellipse(10 * s, 11 * s, 8 * s, 5 * s, 0.4, 0, Math.PI * 2);
        c.fill();
        drawCowboyHat(-8 * s, -12 * s, s * 0.72, f.hatStyle, f.accent, d);
        c.restore();

        c.restore();
        drawBulletIndicator(f, sx, fy - 118 * s, s);
        return;
      }

      // Dramatic articulated standing / kneeling / hit-slump pose
      const walking = f.state === 'idle' && Math.abs(f.vx) > 25;
      const stride = walking ? Math.sin(f.stepPhase) * 14 * s : 0;
      const bob = walking ? Math.abs(Math.sin(f.stepPhase)) * 3.5 * s : Math.sin(state.time * 3.4 + f.id) * 1.4 * s;
      const crouch = f.state === 'rollRec' ? (f.stateTimer / f.stateDur) * 18 * s : 0;
      const hitEase = 1 - Math.pow(1 - f.hitProgress, 2.2);

      let tilt = f.state === 'draw' ? d * 0.14 : f.state === 'fireRec' ? -d * f.recoil * 0.16 : f.state === 'feint' ? d * 0.08 : d * 0.04;
      if (f.state === 'hit') tilt = -d * (0.35 + hitEase * 1.18);

      const hipX = f.state === 'hit' ? -d * hitEase * 16 * s : 0;
      const hipY = f.state === 'hit' ? lerp(-42, -10, hitEase) * s : (-43 + crouch - bob) * s;
      const shX = hipX + Math.sin(tilt) * 35 * s;
      const shY = hipY - Math.cos(tilt) * 35 * s;

      // Legs & spurred cowboy boots
      const drawLeg = (footX, back) => {
        const fx = f.state === 'hit' ? footX - d * hitEase * (back ? 12 : 4) * s : footX;
        const fyOff = -4 * s;
        const kx = lerp(hipX, fx, 0.5) + d * (back ? -3 : 6) * s;
        const ky = lerp(hipY, fyOff, 0.5) + crouch * 0.25;
        c.strokeStyle = back ? '#1b1918' : '#2c2725';
        c.lineWidth = 9.5 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(hipX, hipY);
        c.lineTo(kx, ky);
        c.lineTo(fx, fyOff);
        c.stroke();
        // Leather boot & brass spur
        c.fillStyle = '#3b2010';
        c.beginPath();
        c.ellipse(fx + d * 4.5 * s, -2.5 * s, 8.5 * s, 4 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.goldBright;
        c.beginPath();
        c.arc(fx - d * 5 * s, -3 * s, 2 * s, 0, Math.PI * 2);
        c.fill();
      };
      drawLeg(-d * 18 * s - stride, true);
      drawLeg(d * 18 * s + stride, false);

      // P2's billowing split-tail duster coat (behind torso)
      const windWave = Math.sin(state.time * 6.5 + f.id * 1.7) * 5 * s + f.clothLag * s;
      if (f.id === 2) {
        c.fillStyle = f.coat;
        c.strokeStyle = PAL.inkDeep;
        c.lineWidth = 1.6 * s;
        c.beginPath();
        c.moveTo(hipX - d * 10 * s, hipY - 2 * s);
        c.lineTo(hipX + d * 8 * s, hipY - 2 * s);
        c.quadraticCurveTo(hipX + d * 6 * s + windWave * 0.5, -14 * s, hipX + d * 16 * s + windWave * 0.7, -8 * s);
        c.lineTo(hipX + windWave * 0.6, -16 * s);
        c.lineTo(hipX - d * 24 * s + windWave * 1.1, -9 * s);
        c.quadraticCurveTo(hipX - d * 18 * s + windWave * 0.5, hipY + 14 * s, hipX - d * 10 * s, hipY - 2 * s);
        c.closePath();
        c.fill();
        c.stroke();
      }

      // Off-hand balance arm
      const offEx = shX - d * (15 + (f.state === 'hit' ? 14 : 0)) * s;
      const offEy = shY + (12 - (f.state === 'hit' ? 18 : 0)) * s;
      c.strokeStyle = f.coat;
      c.lineWidth = 7 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX, shY + 3 * s);
      c.lineTo(offEx, offEy);
      c.lineTo(offEx - d * 8 * s, offEy + (f.state === 'reload' ? -8 : 11) * s);
      c.stroke();

      // Torso / Coat / Serape Poncho
      c.save();
      c.translate((hipX + shX) * 0.5, (hipY + shY) * 0.5);
      c.rotate(tilt);
      drawRoundRect(-12 * s, -20 * s, 24 * s, 40 * s, 8 * s);
      c.fillStyle = f.hitFlash > 0.25 ? PAL.white : f.coat;
      c.fill();
      c.strokeStyle = f.id === 2 ? 'rgba(240, 222, 192, 0.35)' : PAL.inkDeep;
      c.lineWidth = 1.6 * s;
      c.stroke();

      // Leather gunbelt & gleaming brass buckle
      c.fillStyle = '#3b1e0c';
      c.fillRect(-13 * s, 12 * s, 26 * s, 6 * s);
      c.fillStyle = PAL.goldBright;
      c.fillRect(d * 2 * s - 3.5 * s, 11.5 * s, 7 * s, 7 * s);

      if (f.id === 1) {
        // Woven Clint Eastwood serape poncho draped across shoulders
        c.fillStyle = f.hitFlash > 0.25 ? PAL.goldPale : PAL.rust;
        c.strokeStyle = PAL.inkDeep;
        c.lineWidth = 1.6 * s;
        c.beginPath();
        c.moveTo(-15 * s, -17 * s);
        c.lineTo(15 * s, -17 * s);
        c.lineTo(19 * s + windWave * 0.25, 11 * s);
        c.lineTo(4 * s + windWave * 0.35, 18 * s);
        c.lineTo(-22 * s + windWave * 0.55, 13 * s);
        c.closePath();
        c.fill();
        c.stroke();
        // Cream & gold geometric poncho stripes
        c.strokeStyle = PAL.sand;
        c.lineWidth = 2.6 * s;
        c.beginPath();
        c.moveTo(-16 * s + windWave * 0.25, -1 * s);
        c.lineTo(16 * s + windWave * 0.15, -1 * s);
        c.stroke();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 1.6 * s;
        c.beginPath();
        c.moveTo(-19 * s + windWave * 0.4, 7 * s);
        c.lineTo(17 * s + windWave * 0.22, 7 * s);
        c.stroke();
      } else {
        // Pale western shirt V-collar & silver vest buttons for crisp contrast
        c.fillStyle = PAL.sand;
        c.beginPath();
        c.moveTo(-6 * s, -19 * s);
        c.lineTo(6 * s, -19 * s);
        c.lineTo(d * 2 * s, -2 * s);
        c.closePath();
        c.fill();
        c.fillStyle = PAL.silver;
        c.beginPath();
        c.arc(d * 3 * s, 2 * s, 1.8 * s, 0, Math.PI * 2);
        c.arc(d * 3 * s, 8 * s, 1.8 * s, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      // Trailing fluttering bandana scarf
      c.fillStyle = f.scarf;
      c.beginPath();
      c.moveTo(shX - d * 6 * s, shY - 1 * s);
      c.lineTo(shX + d * 8 * s, shY + 1 * s);
      c.lineTo(shX + d * 2 * s, shY + 10 * s);
      c.lineTo(shX - d * 8 * s, shY + 7 * s);
      c.closePath();
      c.fill();
      c.strokeStyle = f.scarf;
      c.lineWidth = 5 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX - d * 7 * s, shY + 2 * s);
      c.quadraticCurveTo(shX - d * 18 * s + windWave * 0.5, shY + 7 * s, shX - d * 24 * s + windWave, shY + 3 * s);
      c.stroke();

      // Head & cowboy hat (stays anchored along tilted spine on backward fall)
      const headX = shX + Math.sin(tilt) * 14 * s + (f.state === 'hit' ? 0 : d * 1.5 * s);
      const headY = shY - Math.cos(tilt) * 14 * s;
      c.save();
      c.translate(headX, headY);
      c.rotate(f.state === 'hit' ? tilt : tilt * 0.4);
      c.fillStyle = f.hitFlash > 0.25 ? PAL.white : '#d6a47c';
      c.strokeStyle = PAL.inkDeep;
      c.lineWidth = 1.4 * s;
      c.beginPath();
      c.arc(0, 0, 9.5 * s, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // Narrow brooding eyes under hat shadow
      c.fillStyle = PAL.inkDeep;
      c.fillRect(d * 2 * s, -2 * s, d * 5 * s, 2 * s);
      if (state.phase === 'intro' && state.introTimer <= 0.42) {
        drawGlintStar(d * 5.2 * s, -1.2 * s, 5.5 * s, PAL.goldPale, 0.85);
      }
      if (f.hasHat) {
        drawCowboyHat(0, -9 * s, s, f.hatStyle, f.accent, d);
      }
      c.restore();

      // Gun arm & gleaming silver Peacemaker revolver
      const twitch = f.state === 'idle' && f.loaded ? Math.sin(state.time * 14 + f.id) * 1.4 * s : 0;
      const hipHandX = hipX + d * 12 * s;
      const hipHandY = hipY + 3 * s + twitch;
      const aimHandX = d * (MUZZLE_OFF - 22) * s;
      const aimHandY = (BULLET_Y + 2.5) * s - f.recoil * 9 * s;
      const handX = f.state === 'hit' ? shX + d * 24 * s : lerp(hipHandX, aimHandX, f.aimRaise);
      const handY = f.state === 'hit' ? shY - 12 * s : lerp(hipHandY, aimHandY, f.aimRaise);
      const elbowX = lerp(shX, handX, 0.45) - d * (1 - f.aimRaise) * 6 * s;
      const elbowY = lerp(shY, handY, 0.5) + (1 - f.aimRaise) * 8 * s;

      c.strokeStyle = f.id === 1 ? PAL.sand : f.coat;
      c.lineWidth = 7 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX + d * 2 * s, shY + 4 * s);
      c.lineTo(elbowX, elbowY);
      c.lineTo(handX, handY);
      c.stroke();
      c.fillStyle = '#d6a47c';
      c.beginPath();
      c.arc(handX, handY, 4 * s, 0, Math.PI * 2);
      c.fill();

      if (f.hasGun) {
        const gunAng = f.state === 'reload'
          ? state.time * 22 * d
          : lerp(d * 0.65, -d * f.recoil * 0.68, f.aimRaise);
        c.save();
        c.translate(handX, handY);
        c.rotate(gunAng);
        // Grip
        c.fillStyle = '#5c2d12';
        c.fillRect(-d * 3 * s - 2 * s, 0, 5.5 * s, 9 * s);
        // Cylinder
        c.fillStyle = PAL.gold;
        c.fillRect(0, -5 * s, d * 7 * s, 6.5 * s);
        // Long silver barrel
        c.fillStyle = PAL.silver;
        c.strokeStyle = PAL.inkDeep;
        c.lineWidth = 1.2 * s;
        c.fillRect(d * 5 * s, -4.5 * s, d * 17 * s, 4 * s);
        c.strokeRect(d * 5 * s, -4.5 * s, d * 17 * s, 4 * s);
        c.restore();

        // Spinning brass cylinder glint during reload (telegraphs vulnerability)
        if (f.state === 'reload') {
          c.save();
          c.translate(handX + d * 4 * s, handY - 4 * s);
          c.rotate(state.time * 18 * d);
          c.strokeStyle = PAL.goldBright;
          c.lineWidth = 1.8 * s;
          c.beginPath();
          c.arc(0, 0, 10 * s, 0, Math.PI * 2);
          c.stroke();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            c.fillStyle = k === 0 ? PAL.white : PAL.goldPale;
            c.beginPath();
            c.arc(Math.cos(a) * 5.8 * s, Math.sin(a) * 5.8 * s, 1.5 * s, 0, Math.PI * 2);
            c.fill();
          }
          c.restore();
        }

        // Crisp 85ms draw-glint OR 220ms thumb-cock feint-glint
        if (f.state === 'draw') {
          const t = clamp(f.stateTimer / f.stateDur, 0, 1);
          drawGlintStar(handX + d * 8 * s, handY - 5 * s, (16 + (1 - t) * 14) * s, PAL.white, 0.95);
        } else if (f.state === 'feint') {
          const t = 1 - clamp(f.stateTimer / f.stateDur, 0, 1);
          const a = t < 0.72 ? Math.sin((t / 0.72) * Math.PI) : 0;
          if (a > 0.05) drawGlintStar(handX + d * 6 * s, handY - 5 * s, 19 * s * a, PAL.goldBright, a);
        }

        // Explosive muzzle flash cone
        if (f.muzzleFlash > 0) {
          const a = f.muzzleFlash / 0.075;
          const mx = d * MUZZLE_OFF * s;
          const my = BULLET_Y * s;
          c.save();
          c.globalAlpha = a;
          c.fillStyle = PAL.goldBright;
          c.beginPath();
          c.moveTo(mx, my);
          c.lineTo(mx + d * 34 * s, my - 13 * s);
          c.lineTo(mx + d * 24 * s, my - 3 * s);
          c.lineTo(mx + d * 46 * s, my);
          c.lineTo(mx + d * 24 * s, my + 3 * s);
          c.lineTo(mx + d * 34 * s, my + 13 * s);
          c.closePath();
          c.fill();
          c.fillStyle = PAL.white;
          c.beginPath();
          c.arc(mx + d * 8 * s, my, 8 * s * a, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }

      // Close-call flash halo after dodging a bullet
      if (f.closeCallFlash > 0) {
        c.strokeStyle = `rgba(254, 243, 199, ${f.closeCallFlash * 1.4})`;
        c.lineWidth = 2.6 * s;
        c.beginPath();
        c.ellipse(0, -56 * s, 28 * s, 54 * s, 0, 0, Math.PI * 2);
        c.stroke();
      }

      // Subtle recovery tag after roll
      if (f.state === 'rollRec') {
        c.font = `800 ${Math.round(11 * s)}px "PingFang SC", sans-serif`;
        c.textAlign = 'center';
        c.fillStyle = 'rgba(28, 25, 23, 0.72)';
        c.fillText('起身', 0, -96 * s);
      }

      c.restore();

      if (f.state !== 'hit') {
        drawBulletIndicator(f, sx, fy - 128 * s, s);
      }
    }

    function drawBulletsAndEffects() {
      const s = viewMap.charScale;

      // Ground dust puffs
      for (const p of dustPuffs) {
        const a = clamp(p.life / p.maxLife, 0, 1) * 0.62;
        c.fillStyle = `rgba(232, 195, 142, ${a})`;
        c.beginPath();
        c.arc(toX(p.lx), toY(p.yOff), p.r * s, 0, Math.PI * 2);
        c.fill();
      }

      // Gunpowder muzzle smoke
      for (const p of smokePuffs) {
        const a = clamp(p.life / p.maxLife, 0, 1) * 0.45;
        c.fillStyle = `rgba(248, 241, 226, ${a})`;
        c.beginPath();
        c.arc(toX(p.lx), toY(p.yOff), p.r * s, 0, Math.PI * 2);
        c.fill();
      }

      // Ejected spinning brass casings
      for (const sh of shells) {
        c.save();
        c.translate(toX(sh.lx), toY(sh.yOff));
        c.rotate(sh.ang);
        c.globalAlpha = clamp(sh.life / 0.4, 0, 1);
        c.fillStyle = PAL.goldBright;
        c.strokeStyle = PAL.rust;
        c.lineWidth = 0.8;
        c.fillRect(-3.8 * s, -1.5 * s, 7.6 * s, 3 * s);
        c.strokeRect(-3.8 * s, -1.5 * s, 7.6 * s, 3 * s);
        c.restore();
      }

      // Spinning flying cowboy hats & revolvers on kill!
      for (const fp of flyingProps) {
        c.save();
        c.translate(toX(fp.lx), toY(fp.yOff));
        c.rotate(fp.ang);
        if (fp.kind === 'hat') {
          drawCowboyHat(0, 0, s, fp.hatStyle, fp.band, fp.dir);
        } else {
          c.fillStyle = '#5c2d12';
          c.fillRect(-5 * s, 0, 5 * s, 8 * s);
          c.fillStyle = PAL.silver;
          c.fillRect(-3 * s, -4 * s, 18 * s, 3.8 * s);
        }
        c.restore();
      }

      // Blazing visible silver bullets with dramatic golden smoke trail!
      for (const b of bullets) {
        const bx = toX(b.x);
        const by = toY(b.yOff);
        const traveled = Math.abs(bx - toX(b.originX));
        const tailLen = Math.min(126 * s, traveled + 12 * s);
        const tailX = bx - b.dir * tailLen;

        // Golden billowing streak trail (never pokes behind muzzle)
        const grad = c.createLinearGradient(tailX, by, bx, by);
        grad.addColorStop(0, 'rgba(251, 191, 36, 0)');
        grad.addColorStop(0.5, 'rgba(251, 191, 36, 0.56)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.96)');
        c.strokeStyle = grad;
        c.lineWidth = 8.2 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(tailX, by);
        c.lineTo(bx, by);
        c.stroke();

        // Crisp white-hot center streak
        c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        c.lineWidth = 2.4 * s;
        c.beginPath();
        c.moveTo(bx - b.dir * tailLen * 0.55, by);
        c.lineTo(bx, by);
        c.stroke();

        // Crisp dark outline & gleaming silver slug core
        c.fillStyle = PAL.inkDeep;
        c.beginPath();
        c.ellipse(bx, by, 12.5 * s, 4.8 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.white;
        c.beginPath();
        c.ellipse(bx + b.dir * 2 * s, by, 10 * s, 3.1 * s, 0, 0, Math.PI * 2);
        c.fill();
        drawGlintStar(bx + b.dir * 7 * s, by, 9 * s, PAL.goldPale, 0.9);
      }

      // Shockwave rings
      for (const rg of rings) {
        c.save();
        c.globalAlpha = clamp(rg.life / rg.maxLife, 0, 1);
        c.strokeStyle = rg.color;
        c.lineWidth = rg.lw;
        c.beginPath();
        c.arc(toX(rg.lx), toY(rg.yOff), rg.r * s, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Sparks & ricochet streaks
      for (const sp of sparks) {
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        const sx = toX(sp.lx);
        const sy = toY(sp.yOff);
        c.strokeStyle = sp.color;
        c.globalAlpha = a;
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - sp.vx * 0.03 * s, sy - sp.vy * 0.03 * s);
        c.stroke();
      }
      c.globalAlpha = 1;

      // Floating punchy callouts
      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.32, co.maxLife), 0, 1);
        const pop = co.life > co.maxLife - 0.09 ? 1.18 : 1;
        c.save();
        c.globalAlpha = a;
        c.translate(toX(co.lx), toY(co.yOff));
        c.scale(pop, pop);
        c.font = `900 ${co.size}px Georgia, "PingFang SC", serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 5;
        c.strokeStyle = PAL.inkDeep;
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    function drawFilmAndCinemaBars() {
      // Subtle animated film grain
      if (grainPattern) {
        c.save();
        c.translate(-state.grainOx, -state.grainOy);
        c.fillStyle = grainPattern;
        c.fillRect(state.grainOx, state.grainOy, W + 128, H + 128);
        c.restore();
      }

      // Rare faint vertical celluloid scratch
      if (Math.sin(state.time * 19.3) > 0.96) {
        const scX = ((Math.sin(state.time * 73.1) * 0.5 + 0.5) * W);
        c.strokeStyle = 'rgba(251, 243, 226, 0.16)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(scX, 0);
        c.lineTo(scX, H);
        c.stroke();
      }

      // Warm vintage radial vignette
      const vig = c.createRadialGradient(W * 0.5, H * 0.52, Math.min(W, H) * 0.34, W * 0.5, H * 0.52, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(28, 25, 23, 0)');
      vig.addColorStop(1, 'rgba(18, 12, 8, 0.38)');
      c.fillStyle = vig;
      c.fillRect(0, 0, W, H);

      // Warm sepia/golden impact flash
      if (state.sepiaFlash > 0.01) {
        c.fillStyle = `rgba(253, 224, 155, ${clamp(state.sepiaFlash * 0.48, 0, 0.48)})`;
        c.fillRect(0, 0, W, H);
      }

      // CinemaScope letterbox bars (top & bottom)
      const bh = viewMap.barH + state.barExtra;
      c.fillStyle = PAL.inkDeep;
      c.fillRect(0, 0, W, bh);
      c.fillRect(0, H - bh, W, bh);
      c.strokeStyle = 'rgba(217, 155, 38, 0.45)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(0, bh);
      c.lineTo(W, bh);
      c.moveTo(0, H - bh);
      c.lineTo(W, H - bh);
      c.stroke();
    }

    function drawScoreboard() {
      const target = getTargetScore();
      const pipCount = Math.min(10, target);
      // Keep top-right (x > W - 190, y < 56) completely clean for Hub's custom-score pill
      const maxRight = W - 196;
      const maxBw = Math.max(180, Math.min(480, maxRight - 10));
      const bw = W >= 720 ? Math.min(maxBw, W - 400) : maxBw;
      const bx = Math.max(10, Math.min((W - bw) * 0.5, maxRight - bw));
      const bh = 52;
      const by = 4;

      c.save();
      drawRoundRect(bx, by, bw, bh, 8);
      c.fillStyle = 'rgba(28, 22, 18, 0.94)';
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.stroke();

      drawRoundRect(bx + 3.5, by + 3.5, bw - 7, bh - 7, 5.5);
      c.strokeStyle = 'rgba(217, 155, 38, 0.34)';
      c.lineWidth = 1;
      c.stroke();

      const midX = bx + bw * 0.5;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldBright;
      c.font = '900 13px Georgia, "PingFang SC", serif';
      c.fillText(`第${state.round}局`, midX, by + 19);
      c.fillStyle = PAL.sand;
      c.font = '700 10px "PingFang SC", system-ui, sans-serif';
      c.fillText(`先得${target}分`, midX, by + 37);

      const drawSide = (isLeft, f) => {
        const edgeX = isLeft ? bx + 14 : bx + bw - 14;
        const dir = isLeft ? 1 : -1;
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = isLeft ? PAL.rustGlow : PAL.slatePale;
        c.font = `900 ${bw < 360 ? 12 : 14}px "PingFang SC", Georgia, serif`;
        c.fillText(isLeft ? `${f.name}  ${f.score}` : `${f.score}  ${f.name}`, edgeX, by + 19);

        // Mini loaded/empty chamber pip near center
        const cx = midX - dir * (bw < 360 ? 38 : 48);
        const cy = by + 19;
        c.beginPath();
        c.arc(cx, cy, 4.5, 0, Math.PI * 2);
        c.fillStyle = f.loaded ? PAL.goldBright : 'rgba(240, 222, 192, 0.14)';
        c.fill();
        c.strokeStyle = f.loaded ? PAL.white : 'rgba(240, 222, 192, 0.4)';
        c.lineWidth = 1.2;
        c.stroke();

        // Target score pips (clamped to 10; numeric ratio when > 10)
        const py = by + 37;
        if (target <= 10) {
          const avail = bw * 0.5 - 52;
          const step = Math.min(18, avail / Math.max(1, pipCount));
          const rad = clamp(step * 0.34, 3.6, 5.6);
          for (let i = 0; i < pipCount; i++) {
            const px = edgeX + dir * (rad + i * step);
            const filled = i < f.score;
            c.beginPath();
            c.arc(px, py, rad, 0, Math.PI * 2);
            c.fillStyle = filled ? (isLeft ? PAL.rustBright : PAL.slateBright) : 'rgba(240, 222, 192, 0.14)';
            c.fill();
            c.strokeStyle = filled ? PAL.goldBright : 'rgba(217, 155, 38, 0.45)';
            c.lineWidth = 1.3;
            c.stroke();
          }
        } else {
          c.fillStyle = PAL.goldPale;
          c.font = '800 11px Georgia, sans-serif';
          c.fillText(`${f.score} / ${target}`, edgeX, py);
        }
      };

      drawSide(true, state.p1);
      drawSide(false, state.p2);
      c.restore();
    }

    function drawControlsFooter() {
      const y = H - viewMap.barH * 0.5;
      c.save();
      c.textBaseline = 'middle';
      if (W >= 720) {
        c.font = `700 ${W >= 960 ? 12.5 : 11}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'left';
        c.fillStyle = '#fed7aa';
        c.fillText('P1: A/D横移 · W开枪 · S翻滚躲弹 · F装弹/假动作', 18, y);
        c.textAlign = 'right';
        c.fillStyle = '#bfdbfe';
        c.fillText('P2: J/L横移 · I开枪 · K翻滚躲弹 · O装弹/假动作', W - 18, y);
      } else {
        c.font = `700 ${W >= 500 ? 10.5 : 9.5}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.fillStyle = PAL.sand;
        c.fillText('P1: A/D横移 · W开枪 · S翻滚躲弹 · F装弹/假动作 ｜ P2: J/L · I · K · O', W * 0.5, y);
      }
      c.restore();
    }

    function drawBanners() {
      const cy = viewMap.barH + (viewMap.floorY - viewMap.barH) * 0.36;
      if (state.phase === 'intro') {
        const text = state.introTimer > 0.42 ? '十步就位 · TEN PACES' : '屏息以待 · STEADY...';
        c.save();
        const bw = Math.min(340, W - 40);
        drawRoundRect(W * 0.5 - bw * 0.5, cy - 26, bw, 52, 8);
        c.fillStyle = 'rgba(28, 22, 18, 0.9)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.4;
        c.stroke();
        c.fillStyle = PAL.sandPale;
        c.font = '900 21px Georgia, "PingFang SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W * 0.5, cy);
        c.restore();
      } else if (state.phase === 'kill') {
        const winCol = state.roundWinner === 1 ? PAL.rustBright : PAL.slateBright;
        const bw = Math.min(390, W - 36);
        c.save();
        drawRoundRect(W * 0.5 - bw * 0.5, cy - 38, bw, 76, 10);
        c.fillStyle = 'rgba(28, 22, 18, 0.92)';
        c.fill();
        c.strokeStyle = winCol;
        c.lineWidth = 3;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.goldBright;
        c.font = '900 24px Georgia, "PingFang SC", serif';
        c.fillText(state.killTitle, W * 0.5, cy - 9);
        c.fillStyle = PAL.sand;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.killSub, W * 0.5, cy + 20);
        c.restore();
      }
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(18, 13, 10, 0.68)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(448, W - 32);
      const ch = 334;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const winCol = state.winner === 1 ? PAL.rust : PAL.slate;
      const winTitle = state.winner === 1 ? 'P1 赤巾神枪 制霸荒野!' : 'P2 黑帽独行 制霸荒野!';

      // Vintage wanted-poster parchment plaque
      c.shadowColor = 'rgba(0, 0, 0, 0.45)';
      c.shadowBlur = 28;
      drawRoundRect(cx, cy, cw, ch, 14);
      c.fillStyle = PAL.sandPale;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.rust;
      c.lineWidth = 3.2;
      c.stroke();

      drawRoundRect(cx + 8, cy + 8, cw - 16, ch - 16, 10);
      c.strokeStyle = 'rgba(146, 64, 14, 0.42)';
      c.lineWidth = 1.3;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.rust;
      c.font = '900 13px Georgia, serif';
      c.fillText('★ HIGH NOON · 荒野决斗胜者 ★', W * 0.5, cy + 34);

      c.fillStyle = winCol;
      c.font = '900 24px Georgia, "PingFang SC", serif';
      c.fillText(winTitle, W * 0.5, cy + 70);

      c.fillStyle = PAL.ink;
      c.font = '900 38px Georgia, serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 116);

      // Rich duel stats box
      drawRoundRect(cx + 22, cy + 144, cw - 44, 104, 9);
      c.fillStyle = PAL.sand;
      c.fill();
      c.strokeStyle = 'rgba(146, 64, 14, 0.35)';
      c.lineWidth = 1.2;
      c.stroke();

      c.fillStyle = PAL.ink;
      c.font = '700 12.5px "PingFang SC", system-ui, sans-serif';
      c.fillText(`擦弹闪避：P1 ${state.p1.dodges} 次  ｜  P2 ${state.p2.dodges} 次`, W * 0.5, cy + 165);
      c.fillText(`假动作骗招：P1 ${state.p1.baits} 次  ｜  P2 ${state.p2.baits} 次`, W * 0.5, cy + 187);
      c.fillText(`抓破绽击杀：P1 ${state.p1.punishes} 次  ｜  P2 ${state.p2.punishes} 次`, W * 0.5, cy + 209);
      c.fillStyle = PAL.inkSoft;
      c.fillText(`子弹相撞：${state.clashes} 次  ｜  最高交锋连拍：${state.maxRally} 拍`, W * 0.5, cy + 232);

      // Clickable rematch button
      const bw = 216;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 9);
      c.fillStyle = rematchHover ? PAL.rustBright : winCol;
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '900 15.5px "PingFang SC", Georgia, serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.fillStyle = PAL.inkDeep;
      c.fillRect(0, 0, W, H);
      c.save();
      if (state.shake > 0.1) {
        const t = state.time || 0;
        const dx = (Math.sin(t * 97.3) * 0.5 + 0.15) * state.shake * state.shakeDir;
        const dy = Math.cos(t * 113.7) * 0.5 * state.shake * 0.65;
        c.translate(dx, dy);
      }
      drawBackground();
      drawCowboy(state.p1);
      drawCowboy(state.p2);
      drawBulletsAndEffects();
      c.restore();

      drawFilmAndCinemaBars();
      drawScoreboard();
      drawBanners();
      drawControlsFooter();
      drawMatchOver();
    }

    // ---- Input Handling (ctx.onKey handles IJKL+O -> Arrows+Enter & iPad pad) ----
    const PREVENT_CODES = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter') && state.matchOverGuard <= 0) {
          e.preventDefault();
          resetMatch();
        }
        return;
      }

      if (state.phase === 'fight') {
        // P1: A/D strafe, W shoot, S dodge-roll, F reload/feint
        if (e.code === 'KeyW') queueOrRun(state.p1, 'shoot', 'KeyA', 'KeyD');
        else if (e.code === 'KeyS') queueOrRun(state.p1, 'roll', 'KeyA', 'KeyD');
        else if (e.code === 'KeyF') queueOrRun(state.p1, 'special', 'KeyA', 'KeyD');

        // P2: J/L (ArrowLeft/Right), I (ArrowUp), K (ArrowDown), O (Enter)
        if (e.code === 'ArrowUp') queueOrRun(state.p2, 'shoot', 'ArrowLeft', 'ArrowRight');
        else if (e.code === 'ArrowDown') queueOrRun(state.p2, 'roll', 'ArrowLeft', 'ArrowRight');
        else if (e.code === 'Enter') queueOrRun(state.p2, 'special', 'ArrowLeft', 'ArrowRight');
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    function hitRematch(e) {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    const onPointerDown = (e) => {
      if (state.phase === 'matchover' && hitRematch(e)) resetMatch();
    };
    const onPointerMove = (e) => {
      const over = state.phase === 'matchover' && hitRematch(e);
      if (over !== rematchHover) {
        rematchHover = over;
        view.canvas.style.cursor = over ? 'pointer' : 'default';
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.style.cursor = 'default';
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeViewMap();
      for (const m of ambientDust) {
        m.x = ((m.x % W) + W) % W;
        m.y = ((m.y % H) + H) % H;
      }
    });

    computeViewMap();
    initStaticStage();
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
