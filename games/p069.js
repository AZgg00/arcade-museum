// p069 - 角斗士·网叉死斗 (Gladiator Trident & Net)
// Visual Style: 炽热罗马斗兽场砂岩 (Sun-Baked Colosseum Sandstone Arena)
// Palette: ['#f5e6cc', '#c2410c', '#334155']

export default {
  id: 'p069',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;
    const FONT_UI = '"PingFang SC", system-ui, sans-serif';
    const FONT_SERIF = 'Georgia, "PingFang SC", serif';

    const PAL = {
      sandLight: '#f5e6cc', sandPale: '#fbf3e4', sandMid: '#e6c38e', sandWarm: '#d19e5c',
      stoneLight: '#ecd8b8', stoneShadow: '#4f321c',
      terracotta: '#c2410c', terraBright: '#ea580c', terraGlow: '#fdba74',
      slate: '#334155', slateBright: '#475569', slateRim: '#93c5fd', slatePale: '#cbd5e1',
      crimson: '#dc2626', crimsonHot: '#ff2442', crimsonGlow: '#fecaca',
      bronze: '#b47b2b', bronzeDark: '#6e4715', gold: '#f59e0b', goldBright: '#fde047', goldPale: '#fef3c7',
      steel: '#e2e8f0', steelDark: '#64748b',
      skin1: '#d99b6c', skin1Shade: '#b57448', skin2: '#c98e63', skin2Shade: '#9e653e',
      ink: '#21140b', inkSoft: '#5c3f28', velarium: '#991b1b', white: '#ffffff',
    };

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // Logical 1000-unit Colosseum arena & RPS combat frame data (seconds)
    const ARENA_MIN = 78, ARENA_MAX = 922, ARENA_CENTER = 500, MIN_SEP = 68;
    const START_P1 = 330, START_P2 = 670;

    const THRUST_START = 0.095, RIPOSTE_START = 0.050, THRUST_ACTIVE = 0.130, THRUST_REC = 0.260;
    const THRUST_REACH = 162, RIPOSTE_REACH = 178, EXEC_REACH = 192;

    const PARRY_ACTIVE = 0.230, PARRY_REC = 0.280, PARRY_CATCH = 180;
    const STAGGER_DUR = 0.70, RIPOSTE_WINDOW = 0.74;

    const NET_START = 0.215, NET_ACTIVE = 0.120, NET_REC = 0.300, NET_HIT_REC = 0.135;
    const NET_REACH = 185, NETTED_DUR = 0.85;

    const heldKeys = new Set();
    const viewMap = { ox: 0, scale: 1, floorY: 0, charScale: 1 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    const crowd = [];
    const sandSpecks = [];
    let dustMotes = [], sparks = [], sandPuffs = [], shards = [], rings = [], scuffs = [], callouts = [], petals = [];

    function initStaticStage() {
      const rng = createSeededRng(690177);
      const tunics = ['#5c2818', '#3c2519', '#6e341d', '#2f3542', '#7c4d2b', '#4d1f16', '#8a6239', '#382a22'];
      crowd.length = 0;
      [74, 66, 58].forEach((count, tier) => {
        for (let i = 0; i < count; i++) {
          crowd.push({
            tier, u: (i + 0.15 + rng() * 0.7) / count,
            w: 0.0085 + rng() * 0.0055, h: 0.75 + rng() * 0.45,
            phase: rng() * TAU, armBias: rng() > 0.42 ? 1 : -1,
            hasFlag: rng() > 0.91 && tier < 2, flagCol: rng() > 0.5 ? PAL.crimson : PAL.gold,
            col: tunics[Math.floor(rng() * tunics.length)],
          });
        }
      });
      sandSpecks.length = 0;
      for (let i = 0; i < 160; i++) {
        sandSpecks.push({ u: rng(), v: rng(), r: 0.7 + rng() * 2.1, dark: rng() > 0.45, a: 0.08 + rng() * 0.16 });
      }
    }

    function initDustMotes() {
      dustMotes = Array.from({ length: 40 }, () => ({
        x: Math.random() * Math.max(1, W), y: Math.random() * Math.max(1, H * 0.8),
        r: 1 + Math.random() * 2.2, vx: 8 + Math.random() * 14, vy: -3 - Math.random() * 7,
        phase: Math.random() * TAU, a: 0.14 + Math.random() * 0.28,
      }));
    }

    function computeViewMap() {
      const sidePad = Math.max(14, W * 0.025);
      viewMap.scale = (W - sidePad * 2) / 1000;
      viewMap.ox = sidePad;
      viewMap.floorY = clamp(H * 0.755, 250, H - 92);
      viewMap.charScale = clamp(Math.min(viewMap.scale * 1.04, (viewMap.floorY * 0.78) / 155), 0.58, 1.22);
    }
    const toX = (lx) => viewMap.ox + lx * viewMap.scale;

    // ---- Bespoke Multi-Oscillator Roman Colosseum Web Audio Foley ----
    const tone = (f, d, t, v, sl = null) => ctx.audio.playTone(f, d, t, v, sl);
    const noise = (d, v, hp, lp) => ctx.audio.playNoise(d, v, hp, lp);
    const sfx = {
      horn(short = false) {
        const d = short ? 0.34 : 0.62;
        tone(73.4, d, 'sawtooth', 0.11, short ? 75 : 73.4);
        tone(146.8, d, 'sawtooth', 0.14, 150);
        tone(220, d * 0.92, 'triangle', 0.13, 224);
        noise(d * 0.5, 0.05, 180, 900);
      },
      fight() {
        tone(293.7, 0.32, 'sawtooth', 0.13, 290);
        tone(440, 0.38, 'triangle', 0.18, 436);
        tone(880, 0.22, 'sine', 0.14, 660);
        noise(0.09, 0.22, 800, 3800);
      },
      step: () => noise(0.038, 0.06, 550, 2100),
      thrust(special) {
        noise(0.095, special ? 0.28 : 0.2, 950, 5200);
        tone(special ? 720 : 490, 0.09, 'triangle', 0.16, special ? 1320 : 240);
        if (special) tone(1180, 0.12, 'sine', 0.14, 1680);
      },
      parryRaise() { tone(360, 0.06, 'triangle', 0.13, 560); noise(0.04, 0.12, 1400, 4200); },
      parryClang() {
        tone(140, 0.18, 'sine', 0.36, 46);
        tone(620 + Math.random() * 40, 0.34, 'triangle', 0.26, 540);
        tone(1240 + Math.random() * 80, 0.30, 'triangle', 0.22, 1080);
        tone(1960 + Math.random() * 140, 0.24, 'sine', 0.18, 1740);
        noise(0.08, 0.32, 1600, 6800);
      },
      clash() {
        tone(1480 + Math.random() * 160, 0.22, 'triangle', 0.26, 1220);
        tone(2260 + Math.random() * 200, 0.18, 'sine', 0.20, 1980);
        tone(3120 + Math.random() * 200, 0.12, 'sine', 0.12, 2800);
        noise(0.06, 0.28, 2200, 7400);
      },
      netWarn() {
        tone(680, 0.11, 'square', 0.11, 1020);
        tone(1040, 0.16, 'triangle', 0.16, 1480);
        noise(0.15, 0.14, 340, 1900);
        ctx.setTimeout(() => tone(1320, 0.08, 'sine', 0.12, 1560), 70);
      },
      netThrow() { noise(0.16, 0.28, 320, 2600); tone(300, 0.14, 'triangle', 0.18, 110); },
      netCatch(shattered) {
        tone(125, 0.22, 'sine', 0.34, 48);
        noise(0.16, 0.28, 280, 2000);
        if (shattered) {
          tone(880, 0.26, 'sawtooth', 0.2, 210);
          tone(1420, 0.2, 'triangle', 0.18, 520);
          noise(0.12, 0.36, 1200, 6200);
        }
      },
      netEscape() { noise(0.1, 0.22, 700, 3200); tone(380, 0.1, 'triangle', 0.14, 640); },
      kill(special) {
        tone(130, 0.28, 'sine', 0.42, 34);
        tone(220, 0.2, 'sawtooth', 0.18, 68);
        noise(0.15, 0.36, 420, 4200);
        if (special) { tone(587.3, 0.26, 'triangle', 0.22, 880); tone(880, 0.34, 'sine', 0.18, 1174.6); }
      },
      crowd(power = 0.7) {
        noise(0.55, 0.13 * power, 220, 1250);
        ctx.setTimeout(() => noise(0.48, 0.11 * power, 480, 2200), 90);
      },
      fanfare() {
        [293.7, 370.0, 440.0, 587.3].forEach((f, i) => ctx.setTimeout(() => {
          tone(f, i === 3 ? 0.65 : 0.2, 'sawtooth', 0.13);
          tone(f * 1.5, i === 3 ? 0.65 : 0.18, 'triangle', 0.11);
        }, i * 115));
        this.crowd(1.1);
      },
    };

    // ---- Fighter & Match State ----
    function makeFighter(id, dir, x, name, shortName, primary, bright, rim, skin, skinShade, plumeTip) {
      return {
        id, dir, x, vx: 0, name, shortName, primary, bright, rim, skin, skinShade, plumeTip,
        score: 0, parries: 0, ripostes: 0, executions: 0, guardBreaks: 0, netHits: 0, interrupts: 0,
        state: 'idle', stateTimer: 0, stateDur: 0, activeAt: 0,
        isRiposte: false, isExec: false, netHasHit: false,
        riposteWindow: 0, execWindow: 0, bufferAction: null, bufferTimer: 0,
        stepPhase: 0, lungeExt: 0, guardLift: 0, netCharge: 0, netThrowT: 0,
        lean: 0, crouch: 0, weaponFlex: 0, hitFlash: 0, bannerGlow: 0, sashLag: 0,
      };
    }

    let state = null;
    function resetPose(f, x) {
      Object.assign(f, {
        x, vx: 0, state: 'idle', stateTimer: 0, stateDur: 0,
        isRiposte: false, isExec: false, netHasHit: false,
        riposteWindow: 0, execWindow: 0, bufferAction: null, bufferTimer: 0,
        lungeExt: 0, guardLift: 0, netCharge: 0, netThrowT: 0,
        lean: 0, crouch: 0, weaponFlex: 0, hitFlash: 0,
      });
    }

    function updateHud() {
      if (state) ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${getTargetScore()}分夺冠)`);
    }

    function clearVfx(all = false) {
      sparks = []; sandPuffs = []; shards = []; rings = []; scuffs = [];
      if (all) { callouts = []; petals = []; }
    }

    function resetMatch() {
      clearVfx(true);
      view.canvas.style.cursor = 'default';
      state = {
        phase: 'intro', round: 1, introTimer: 0.90, koTimer: 0, matchOverGuard: 0,
        hitStop: 0, timeScale: 1, shakeX: 0, shakeY: 0, shakeMag: 0,
        flashAlpha: 0, flashCol: PAL.white, crowdExcite: 0.35,
        roundWinner: 0, koTitle: '', koSub: '', winner: 0,
        clashes: 0, curRally: 0, maxRally: 0, time: 0,
        p1: makeFighter(1, 1, START_P1, 'P1 烈阳角斗士', 'P1 烈阳', PAL.terracotta, PAL.terraBright, PAL.goldBright, PAL.skin1, PAL.skin1Shade, PAL.goldBright),
        p2: makeFighter(2, -1, START_P2, 'P2 铁枭角斗士', 'P2 铁枭', PAL.slate, PAL.slateBright, PAL.slateRim, PAL.skin2, PAL.skin2Shade, PAL.steel),
      };
      computeViewMap();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      sfx.horn(false);
      sfx.crowd(0.65);
    }

    function resetRound() {
      clearVfx(false);
      resetPose(state.p1, START_P1);
      resetPose(state.p2, START_P2);
      Object.assign(state, {
        round: state.round + 1, phase: 'intro', introTimer: 0.78, timeScale: 1,
        roundWinner: 0, curRally: 0, crowdExcite: Math.max(state.crowdExcite, 0.25),
      });
      updateHud();
      sfx.horn(true);
    }

    // ---- VFX Spawners ----
    function addShake(mag, dx = 0, dy = 0) {
      state.shakeMag = Math.max(state.shakeMag, mag);
      state.shakeX = dx * mag * 0.55;
      state.shakeY = dy * mag * 0.35;
    }
    function addFlash(col, alpha) { state.flashCol = col; state.flashAlpha = Math.max(state.flashAlpha, alpha); }
    const addCallout = (text, lx, yOff, color = PAL.goldBright, stroke = PAL.ink, dur = 1.05, size = 18) =>
      callouts.push({ text, lx, yOff, color, stroke, life: dur, maxLife: dur, size, pop: 1.45 });
    const addRing = (lx, yOff, maxR, col, dur = 0.32, lw = 4) =>
      rings.push({ lx, yOff, r: 8, maxR, col, life: dur, maxLife: dur, lw });
    function addScuff(lx, len, dir) {
      scuffs.push({ lx, len, dir, a: 0.36 });
      if (scuffs.length > 48) scuffs.shift();
    }
    function spawnSparks(lx, yOff, n, col = PAL.goldBright, speed = 320, bias = 0) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, sp = speed * (0.35 + Math.random() * 0.9);
        sparks.push({ lx, yOff, vx: Math.cos(a) * sp + bias, vy: Math.sin(a) * sp - 70, life: 0.2 + Math.random() * 0.28, maxLife: 0.48, col, w: 1.8 + Math.random() * 1.8 });
      }
    }
    function spawnSand(lx, dir, n = 6, pow = 1) {
      for (let i = 0; i < n; i++) {
        sandPuffs.push({
          lx: lx + (Math.random() - 0.5) * 14, yOff: -2 - Math.random() * 6,
          vx: (-dir * (45 + Math.random() * 90) + (Math.random() - 0.5) * 50) * pow,
          vy: (-18 - Math.random() * 58) * pow, r: (3.2 + Math.random() * 5.2) * Math.min(1.4, pow),
          life: 0.28 + Math.random() * 0.32, maxLife: 0.6, warm: Math.random() > 0.35,
        });
      }
    }
    function spawnShards(lx, yOff, n, col, speed = 280, bias = 0) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, sp = speed * (0.4 + Math.random() * 0.85);
        shards.push({ lx, yOff, vx: Math.cos(a) * sp + bias, vy: Math.sin(a) * sp - 120, rot: Math.random() * TAU, vrot: (Math.random() - 0.5) * 18, sz: 4 + Math.random() * 6, life: 0.45 + Math.random() * 0.35, maxLife: 0.8, col });
      }
    }
    function spawnPetals(n, col) {
      for (let i = 0; i < n; i++) {
        petals.push({ x: Math.random() * W, y: -10 - Math.random() * 90, vx: 18 + Math.random() * 44, vy: 42 + Math.random() * 58, rot: Math.random() * TAU, vrot: (Math.random() - 0.5) * 7, sz: 3.5 + Math.random() * 3.5, col: i % 3 === 0 ? PAL.goldBright : col, life: 2.2 + Math.random() * 1.4 });
      }
    }
    const bumpRally = () => { state.curRally += 1; if (state.curRally > state.maxRally) state.maxRally = state.curRally; };

    // ---- Combat Actions & Input Buffering ----
    function queueAction(f, action) {
      if (state.phase !== 'fight') return;
      if (state.hitStop > 0 || f.state !== 'idle') {
        if (f.state !== 'hit' && f.state !== 'stagger' && f.state !== 'netted') {
          f.bufferAction = action;
          f.bufferTimer = 0.095;
        }
        return;
      }
      executeAction(f, action);
    }

    function executeAction(f, action) {
      const rival = f.id === 1 ? state.p2 : state.p1;
      f.bufferAction = null;
      f.bufferTimer = 0;

      if (action === 'thrust') {
        const riposte = f.riposteWindow > 0;
        const exec = rival.state === 'netted' || f.execWindow > 0;
        Object.assign(f, { isRiposte: riposte, isExec: !riposte && exec, riposteWindow: 0, execWindow: 0, netHasHit: false, netThrowT: 0, state: 'thrustStart', stateDur: riposte ? RIPOSTE_START : THRUST_START });
        f.stateTimer = f.stateDur;
        sfx.thrust(riposte || exec);
        spawnSand(f.x - f.dir * 12, f.dir, riposte ? 10 : 6, riposte ? 1.25 : 0.9);
        if (riposte) addCallout('黄金反杀!', f.x + f.dir * 26, -138, PAL.goldBright, PAL.ink, 0.78, 17);
      } else if (action === 'parry') {
        Object.assign(f, { state: 'parryActive', stateDur: PARRY_ACTIVE, stateTimer: PARRY_ACTIVE, netHasHit: false, netThrowT: 0 });
        f.vx *= 0.22;
        sfx.parryRaise();
        spawnSand(f.x, -f.dir, 4, 0.65);
      } else if (action === 'net') {
        Object.assign(f, { state: 'netStart', stateDur: NET_START, stateTimer: NET_START, netHasHit: false, netThrowT: 0 });
        f.vx *= 0.32;
        sfx.netWarn();
        addRing(f.x - f.dir * 10, -96, 56, PAL.crimsonHot, 0.21, 3.2);
        addCallout('红光破防!', f.x, -142, PAL.crimsonHot, PAL.white, 0.42, 14);
        spawnSand(f.x, f.dir, 5, 0.7);
      }
    }

    const thrustReach = (f, rival) => (rival.state === 'netted' || f.isExec) ? EXEC_REACH : f.isRiposte ? RIPOSTE_REACH : THRUST_REACH;

    // ---- Combat Resolution ----
    function scoreKO(atk, def, kind) {
      atk.score += 1;
      atk.bannerGlow = 1.4;
      if (kind === 'riposte') atk.ripostes += 1;
      if (kind === 'exec' || kind === 'slam') atk.executions += 1;
      if (kind === 'interrupt') atk.interrupts += 1;

      Object.assign(def, { state: 'hit', stateDur: 1.2, stateTimer: 1.2, hitFlash: 1, riposteWindow: 0, execWindow: 0, vx: atk.dir * (kind === 'slam' ? 300 : 250) });
      atk.weaponFlex = kind === 'slam' ? -0.4 : 1.0;

      const hitLx = def.x - atk.dir * 14;
      const special = kind !== 'thrust';
      Object.assign(state, { roundWinner: atk.id, hitStop: special ? 0.14 : 0.12, timeScale: 0.22, phase: 'ko', crowdExcite: 1.0 });
      addShake(special ? 14 : 11, atk.dir, 0.35);
      addFlash(kind === 'riposte' ? PAL.goldBright : (kind === 'exec' || kind === 'slam') ? PAL.crimsonHot : PAL.sandPale, 0.34);

      spawnSparks(hitLx, -78, special ? 32 : 24, special ? PAL.goldBright : atk.bright, 390, atk.dir * 120);
      spawnSparks(hitLx, -78, 12, PAL.white, 260, atk.dir * 80);
      spawnSand(def.x, -atk.dir, 14, 1.45);
      addScuff(def.x, 58, atk.dir);
      addRing(hitLx, -78, 92, special ? PAL.goldBright : atk.bright, 0.38, 5);
      if (kind === 'exec' || kind === 'slam') spawnShards(def.x, -68, 14, PAL.crimsonHot, 290, atk.dir * 90);
      spawnPetals(16, atk.bright);
      sfx.kill(special);
      sfx.crowd(1.0);

      const [title, tag] = {
        riposte: ['RIPOSTE! 盾反绝杀!', '反杀贯胸!'],
        exec: ['EXECUTION! 网缚处决!', '网缚处决!'],
        slam: ['NET SLAM! 重网绝杀!', '重网猛摔!'],
        interrupt: ['COUNTER! 打断破网!', '打断破网!'],
        thrust: ['VICTORIA! 长戟贯胸!', '一击必杀!'],
      }[kind];
      state.koTitle = title;
      state.koSub = `${atk.name} 拿下这一分 (${state.p1.score} : ${state.p2.score})`;
      addCallout(tag, hitLx, -148, special ? PAL.goldBright : atk.bright, PAL.ink, 1.25, 22);

      updateHud();
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      state.koTimer = atk.score >= getTargetScore() ? 1.3 : 1.55;
    }

    function handleParry(atk, def) {
      def.parries += 1;
      Object.assign(def, { state: 'idle', stateTimer: 0, riposteWindow: RIPOSTE_WINDOW, bannerGlow: 0.85, vx: -atk.dir * 38, guardLift: 1 });
      Object.assign(atk, { state: 'stagger', stateDur: STAGGER_DUR, stateTimer: STAGGER_DUR, isRiposte: false, isExec: false, netHasHit: false, vx: -atk.dir * 270, weaponFlex: -0.95 });

      const mid = (atk.x + def.x) * 0.5;
      bumpRally();
      state.hitStop = 0.105;
      state.crowdExcite = Math.max(state.crowdExcite, 0.78);
      addShake(9.5, -atk.dir, 0);
      addFlash(PAL.goldBright, 0.2);
      spawnSparks(mid, -82, 28, PAL.goldBright, 360, -atk.dir * 60);
      spawnSparks(mid, -82, 12, PAL.white, 260);
      spawnSand(atk.x, atk.dir, 10, 1.1);
      addScuff(atk.x, 42, -atk.dir);
      addRing(mid, -82, 82, PAL.goldBright, 0.3, 4.5);
      sfx.parryClang();
      sfx.crowd(0.72);
      addCallout('完美盾反!', mid, -148, PAL.goldBright, PAL.ink, 1.0, 21);
      addCallout('硬直 0.7s!', atk.x, -118, PAL.crimsonHot, PAL.white, 0.75, 14);
    }

    function handleNetHit(atk, def) {
      const wasParry = def.state === 'parryActive';
      atk.netHasHit = true;
      if (def.state === 'netted') { scoreKO(atk, def, 'slam'); return; }

      atk.netHits += 1;
      if (wasParry) atk.guardBreaks += 1;
      Object.assign(atk, { state: 'netRec', stateDur: NET_HIT_REC, stateTimer: NET_HIT_REC, execWindow: NETTED_DUR });
      atk.vx *= 0.25;

      const curDist = Math.abs(def.x - atk.x);
      Object.assign(def, { state: 'netted', stateDur: NETTED_DUR, stateTimer: NETTED_DUR, riposteWindow: 0, hitFlash: 0.85, vx: curDist > 125 ? -atk.dir * 230 : -atk.dir * 85 });

      const hitLx = def.x - atk.dir * 12;
      bumpRally();
      state.hitStop = wasParry ? 0.12 : 0.085;
      state.crowdExcite = Math.max(state.crowdExcite, wasParry ? 0.88 : 0.65);
      addShake(wasParry ? 11.5 : 8, atk.dir, 0.2);
      addFlash(PAL.crimsonHot, wasParry ? 0.28 : 0.16);
      spawnSparks(hitLx, -78, wasParry ? 28 : 18, PAL.crimsonHot, 330, atk.dir * 70);
      if (wasParry) spawnShards(hitLx, -80, 16, PAL.goldBright, 340, atk.dir * 100);
      addRing(hitLx, -79, wasParry ? 96 : 70, PAL.crimsonHot, wasParry ? 0.36 : 0.28, wasParry ? 5.5 : 3.8);
      spawnSand(def.x, atk.dir, 9, 1.0);
      addScuff(def.x, 34, -atk.dir);
      sfx.netCatch(wasParry);
      sfx.crowd(wasParry ? 0.82 : 0.55);
      addCallout(wasParry ? '破防! 网缚!' : '网缚!', def.x, -148, PAL.crimsonHot, PAL.white, 1.0, wasParry ? 22 : 19);
      addCallout(`快按 [${atk.id === 1 ? 'W' : 'I'}] 处决!`, atk.x, -138, PAL.goldBright, PAL.ink, 0.82, 14);
    }

    function handleClash(a, b, isNet = false) {
      const mid = (a.x + b.x) * 0.5;
      const rec = isNet ? 0.22 : 0.19;
      for (const f of [a, b]) {
        Object.assign(f, { state: isNet ? 'netRec' : 'thrustRec', stateDur: rec, stateTimer: rec, isRiposte: false, isExec: false, netHasHit: isNet, vx: -f.dir * 295, weaponFlex: -0.7 });
        spawnSand(f.x, f.dir, 7, 1.0);
        addScuff(f.x, 30, -f.dir);
      }
      state.clashes += 1;
      bumpRally();
      state.hitStop = 0.075;
      state.crowdExcite = Math.max(state.crowdExcite, 0.62);
      addShake(7.5, 0, 0.2);
      addFlash(isNet ? PAL.crimsonGlow : PAL.white, 0.16);
      spawnSparks(mid, -82, 24, isNet ? PAL.crimsonHot : PAL.white, 320);
      spawnSparks(mid, -82, 14, PAL.goldBright, 240);
      addRing(mid, -82, 74, isNet ? PAL.crimsonHot : PAL.goldBright, 0.28, 3.8);
      if (isNet) sfx.netCatch(false); else sfx.clash();
      sfx.crowd(0.5);
      addCallout(isNet ? '双网缠斗!' : '铁戟交锋!', mid, -146, PAL.goldBright, PAL.ink, 0.9, 19);
    }

    function resolveCombat() {
      const { p1, p2 } = state;
      const d = p2.x - p1.x;
      const p1T = p1.state === 'thrustActive', p2T = p2.state === 'thrustActive';
      const p1N = p1.state === 'netActive' && !p1.netHasHit, p2N = p2.state === 'netActive' && !p2.netHasHit;
      const p1R = thrustReach(p1, p2), p2R = thrustReach(p2, p1);

      if (p1T && p2T && d <= Math.max(p1R, p2R) + 18) {
        const diff = p1.activeAt - p2.activeAt;
        if (Math.abs(diff) < 0.048) return handleClash(p1, p2, false);
        if (diff < 0 && d <= p1R) return scoreKO(p1, p2, p1.isRiposte ? 'riposte' : 'thrust');
        if (diff > 0 && d <= p2R) return scoreKO(p2, p1, p2.isRiposte ? 'riposte' : 'thrust');
      }
      if (p1N && p2N && d <= NET_REACH + 16) return handleClash(p1, p2, true);
      if (p1T && p2N) {
        if (p1.activeAt - p2.activeAt <= 0.035 && d <= p1R) return scoreKO(p1, p2, 'interrupt');
        if (d <= NET_REACH) return handleNetHit(p2, p1);
      }
      if (p2T && p1N) {
        if (p2.activeAt - p1.activeAt <= 0.035 && d <= p2R) return scoreKO(p2, p1, 'interrupt');
        if (d <= NET_REACH) return handleNetHit(p1, p2);
      }

      const checkThrust = (atk, def, reach) => {
        if (def.state === 'parryActive' && d <= PARRY_CATCH) { handleParry(atk, def); return true; }
        if (d <= reach) {
          const kind = atk.isRiposte ? 'riposte' : def.state === 'netted' ? 'exec' : def.state === 'netStart' ? 'interrupt' : 'thrust';
          scoreKO(atk, def, kind);
          return true;
        }
        return false;
      };
      if (p1T && checkThrust(p1, p2, p1R)) return;
      if (p2T && checkThrust(p2, p1, p2R)) return;
      if (p1N && d <= NET_REACH) return handleNetHit(p1, p2);
      if (p2N && d <= NET_REACH) return handleNetHit(p2, p1);
    }

    // ---- Simulation Update ----
    function updateFighter(f, dt, leftCode, rightCode) {
      f.riposteWindow = Math.max(0, f.riposteWindow - dt);
      f.execWindow = Math.max(0, f.execWindow - dt);
      f.hitFlash = Math.max(0, f.hitFlash - dt * 2.6);
      f.bannerGlow = Math.max(0, f.bannerGlow - dt * 1.4);
      f.weaponFlex *= Math.pow(0.05, dt);
      f.sashLag = lerp(f.sashLag, clamp(-f.vx / 280, -1.6, 1.6), clamp(dt * 9, 0, 1));
      if (f.bufferTimer > 0 && (f.bufferTimer -= dt) <= 0) f.bufferAction = null;

      const k = (r) => clamp(dt * r, 0, 1);
      const pose = (lunge, guard, net, lean, crouch, rate) => {
        const a = k(rate);
        f.lungeExt = lerp(f.lungeExt, lunge, a);
        f.guardLift = lerp(f.guardLift, guard, a);
        f.netCharge = lerp(f.netCharge, net, a);
        f.lean = lerp(f.lean, lean, a);
        f.crouch = lerp(f.crouch, crouch, a);
      };

      if (f.state === 'idle') {
        if (f.bufferAction && state.phase === 'fight') return executeAction(f, f.bufferAction);
        const move = (heldKeys.has(rightCode) ? 1 : 0) - (heldKeys.has(leftCode) ? 1 : 0);
        if (move !== 0 && state.phase === 'fight') {
          f.vx = lerp(f.vx, move * (move === f.dir ? 248 : 270), k(19));
          const prev = Math.sin(f.stepPhase);
          f.stepPhase += dt * 13.5;
          if (prev < 0 && Math.sin(f.stepPhase) >= 0) { spawnSand(f.x, move, 4, 0.65); sfx.step(); }
        } else {
          f.vx *= Math.pow(0.0008, dt);
        }
        f.netThrowT = Math.max(0, f.netThrowT - dt * 6);
        pose(0, 0, 0, clamp(f.vx / 900, -0.14, 0.14), 0, 14);
      } else {
        f.stateTimer -= dt;
        const d = f.dir, st = f.state, done = f.stateTimer <= 0;
        if (st === 'thrustStart') {
          f.vx *= Math.pow(0.03, dt);
          pose(-0.34, 0, 0, -d * 0.16, 0.55, 25);
          if (done) {
            Object.assign(f, { state: 'thrustActive', stateDur: THRUST_ACTIVE, stateTimer: THRUST_ACTIVE, activeAt: state.time, vx: d * (f.isRiposte ? 670 : f.isExec ? 620 : 565) });
            spawnSand(f.x - d * 16, d, 10, 1.25);
            addScuff(f.x, 44, d);
          }
        } else if (st === 'thrustActive') {
          f.vx *= Math.pow(0.045, dt);
          pose(f.isRiposte ? 1.12 : 1.0, 0, 0, d * 0.28, 0.72, 34);
          if (done) Object.assign(f, { state: 'thrustRec', stateDur: THRUST_REC, stateTimer: THRUST_REC });
        } else if (st === 'thrustRec') {
          f.vx *= Math.pow(0.008, dt);
          pose(0.28, 0, 0, d * 0.12, 0.25, 8);
          if (done) Object.assign(f, { state: 'idle', isRiposte: false, isExec: false });
        } else if (st === 'parryActive') {
          f.vx *= Math.pow(0.02, dt);
          pose(-0.08, 1, 0, -d * 0.08, 0.35, 26);
          if (done) Object.assign(f, { state: 'parryRec', stateDur: PARRY_REC, stateTimer: PARRY_REC });
        } else if (st === 'parryRec') {
          f.vx *= Math.pow(0.02, dt);
          pose(0, 0.18, 0, d * 0.06, 0.1, 10);
          if (done) f.state = 'idle';
        } else if (st === 'netStart') {
          f.vx *= Math.pow(0.03, dt);
          pose(-0.22, 0, 1, -d * 0.26, 0.45, 17);
          if (done) {
            Object.assign(f, { state: 'netActive', stateDur: NET_ACTIVE, stateTimer: NET_ACTIVE, activeAt: state.time, netThrowT: 0.08, vx: d * 240 });
            sfx.netThrow();
            spawnSand(f.x - d * 10, d, 8, 1.0);
          }
        } else if (st === 'netActive') {
          f.vx *= Math.pow(0.04, dt);
          f.netThrowT = clamp(1 - f.stateTimer / NET_ACTIVE, 0.08, 1);
          pose(0.1, 0, -0.35, d * 0.25, 0.4, 26);
          if (done) Object.assign(f, { state: 'netRec', stateDur: NET_REC, stateTimer: NET_REC });
        } else if (st === 'netRec') {
          f.vx *= Math.pow(0.01, dt);
          f.netThrowT = Math.max(0, f.netThrowT - dt * 3.2);
          pose(0, 0, 0, d * 0.08, 0.15, 9);
          if (done) Object.assign(f, { state: 'idle', netHasHit: false });
        } else if (st === 'stagger') {
          f.vx *= Math.pow(0.035, dt);
          pose(-0.4, 0, 0, -d * 0.34, 0.1, 13);
          if (done) f.state = 'idle';
        } else if (st === 'netted') {
          f.vx *= Math.pow(0.025, dt);
          pose(-0.15, 0.25, 0, Math.sin(state.time * 42) * 0.1, 0.65, 15);
          if (done) {
            f.state = 'idle';
            bumpRally();
            spawnShards(f.x, -68, 10, PAL.crimsonHot, 220);
            sfx.netEscape();
            addCallout('挣脱!', f.x, -124, PAL.sandPale, PAL.ink, 0.72, 16);
          }
        } else if (st === 'hit') {
          f.vx *= Math.pow(0.03, dt);
          pose(-0.5, 0, 0, -d * 0.58, 0.85, 8);
        }
      }
      f.x = clamp(f.x + f.vx * dt, ARENA_MIN, ARENA_MAX);
    }

    function update(rawDt) {
      if (typeof document !== 'undefined' && document.hidden) heldKeys.clear();
      state.time += rawDt;
      state.crowdExcite = lerp(state.crowdExcite, state.phase === 'matchover' ? 0.85 : 0.1, clamp(rawDt * 0.9, 0, 1));
      state.flashAlpha = Math.max(0, state.flashAlpha - rawDt * 1.9);
      state.shakeMag = Math.max(0, state.shakeMag - rawDt * 42);
      state.shakeX *= Math.pow(0.002, rawDt);
      state.shakeY *= Math.pow(0.002, rawDt);

      for (const m of dustMotes) {
        m.x += (m.vx + Math.sin(state.time * 1.1 + m.phase) * 6) * rawDt;
        m.y += m.vy * rawDt;
        if (m.y < -8) { m.y = viewMap.floorY + 20; m.x = Math.random() * W; }
        if (m.x > W + 8) m.x = -8;
      }
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.x += (p.vx + Math.sin(state.time * 3 + p.rot) * 18) * rawDt;
        p.y += p.vy * rawDt; p.rot += p.vrot * rawDt; p.life -= rawDt;
        if (p.life <= 0 || p.y > H + 12) petals.splice(i, 1);
      }

      if (state.hitStop > 0) { state.hitStop -= rawDt; return; }

      const simDt = state.phase === 'ko' ? rawDt * state.timeScale : rawDt;
      if (state.phase === 'ko') state.timeScale = lerp(state.timeScale, 0.45, clamp(rawDt * 2.2, 0, 1));

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.lx += sp.vx * simDt; sp.yOff += sp.vy * simDt; sp.vy += 520 * simDt; sp.life -= rawDt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }
      for (let i = sandPuffs.length - 1; i >= 0; i--) {
        const p = sandPuffs[i];
        p.lx += p.vx * simDt; p.yOff = Math.min(2, p.yOff + p.vy * simDt); p.vy += 120 * simDt; p.r += 9 * simDt; p.life -= rawDt;
        if (p.life <= 0) sandPuffs.splice(i, 1);
      }
      for (let i = shards.length - 1; i >= 0; i--) {
        const sh = shards[i];
        sh.lx += sh.vx * simDt; sh.yOff += sh.vy * simDt; sh.vy += 640 * simDt; sh.rot += sh.vrot * simDt;
        if (sh.yOff > 0) { sh.yOff = 0; sh.vy *= -0.35; sh.vx *= 0.6; }
        if ((sh.life -= rawDt) <= 0) shards.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.life -= rawDt;
        const u = 1 - clamp(rg.life / rg.maxLife, 0, 1);
        rg.r = lerp(10, rg.maxR, 1 - Math.pow(1 - u, 3));
        if (rg.life <= 0) rings.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.yOff -= 24 * rawDt; co.pop = lerp(co.pop, 1, clamp(rawDt * 18, 0, 1));
        if ((co.life -= rawDt) <= 0) callouts.splice(i, 1);
      }

      if (state.phase === 'intro') {
        if ((state.introTimer -= rawDt) <= 0) {
          state.phase = 'fight';
          addCallout('FIGHT! 开战!', ARENA_CENTER, -168, PAL.goldBright, PAL.ink, 0.78, 24);
          addRing(ARENA_CENTER, -84, 130, PAL.goldBright, 0.35, 3);
          sfx.fight();
        }
      } else if (state.phase === 'fight') {
        updateFighter(state.p1, simDt, 'KeyA', 'KeyD');
        updateFighter(state.p2, simDt, 'ArrowLeft', 'ArrowRight');
        if (state.p2.x - state.p1.x < MIN_SEP) {
          const mid = (state.p1.x + state.p2.x) * 0.5;
          state.p1.x = clamp(mid - MIN_SEP * 0.5, ARENA_MIN, ARENA_MAX - MIN_SEP);
          state.p2.x = clamp(state.p1.x + MIN_SEP, ARENA_MIN + MIN_SEP, ARENA_MAX);
        }
        resolveCombat();
      } else if (state.phase === 'ko') {
        updateFighter(state.p1, simDt, '__none', '__none');
        updateFighter(state.p2, simDt, '__none', '__none');
        if ((state.koTimer -= rawDt) <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.matchOverGuard = 0.38;
            state.winner = state.p1.score >= state.p2.score ? 1 : 2;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
            spawnPetals(32, state.winner === 1 ? PAL.terraBright : PAL.slateRim);
            sfx.fanfare();
          } else {
            resetRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverGuard = Math.max(0, state.matchOverGuard - rawDt);
      }
    }

    // ---- Compact Canvas2D Drawing Primitives ----
    const paint = (fill, stroke, lw = 1.5) => {
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
    };
    function linGrad(x0, y0, x1, y1, stops) {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      for (const [o, col] of stops) g.addColorStop(o, col);
      return g;
    }
    function rrect(x, y, w, h, r, fill, stroke, lw = 1.5) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath(); c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr); c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr); c.arcTo(x, y, x + w, y, rr); c.closePath();
      paint(fill, stroke, lw);
    }
    function circ(x, y, r, fill, stroke, lw = 1.5) {
      c.beginPath(); c.arc(x, y, Math.max(0.2, r), 0, TAU); paint(fill, stroke, lw);
    }
    function ell(x, y, rx, ry, rot, fill, stroke, lw = 1.5) {
      c.beginPath(); c.ellipse(x, y, Math.max(0.2, rx), Math.max(0.2, ry), rot, 0, TAU); paint(fill, stroke, lw);
    }
    function seg(x0, y0, x1, y1, col, lw = 2, cap = 'butt') {
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
      c.strokeStyle = col; c.lineWidth = lw; c.lineCap = cap; c.stroke();
    }
    function poly(pts, fill, stroke, lw = 1.5) {
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.closePath(); paint(fill, stroke, lw);
    }
    function txt(text, x, y, font, fill, align = 'center', base = 'middle') {
      c.font = font; c.fillStyle = fill; c.textAlign = align; c.textBaseline = base; c.fillText(text, x, y);
    }

    function drawStarGlint(x, y, r, col, core = PAL.white, rot = 0) {
      c.save(); c.translate(x, y); c.rotate(rot);
      for (const [len, th, fill] of [[r, r * 0.22, col], [r * 0.62, r * 0.14, core]]) {
        c.beginPath(); c.moveTo(0, -len);
        c.quadraticCurveTo(th * 0.4, -th * 0.4, len, 0);
        c.quadraticCurveTo(th * 0.4, th * 0.4, 0, len);
        c.quadraticCurveTo(-th * 0.4, th * 0.4, -len, 0);
        c.quadraticCurveTo(-th * 0.4, -th * 0.4, 0, -len);
        paint(fill);
      }
      c.restore();
    }

    function drawWovenNet(cx, cy, rx, ry, rot, cols, rimCol, ropeCol, alpha = 1) {
      c.save(); c.translate(cx, cy); c.rotate(rot); c.globalAlpha = alpha;
      ell(0, 0, rx, ry, 0, 'rgba(33, 20, 11, 0.22)');
      c.save();
      c.beginPath(); c.ellipse(0, 0, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TAU); c.clip();
      const lw = Math.max(1.2, rx * 0.032);
      for (let i = -cols; i <= cols; i++) {
        const u = i / cols;
        seg(u * rx - ry * 0.55, -ry * 1.1, u * rx + ry * 0.55, ry * 1.1, ropeCol, lw);
        seg(u * rx + ry * 0.55, -ry * 1.1, u * rx - ry * 0.55, ry * 1.1, ropeCol, lw);
      }
      c.restore();
      ell(0, 0, rx, ry, 0, null, rimCol, Math.max(2, rx * 0.055));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU, wx = Math.cos(a) * rx, wy = Math.sin(a) * ry;
        circ(wx, wy, Math.max(2.3, rx * 0.068), PAL.ink);
        circ(wx - 0.7, wy - 0.7, Math.max(1.1, rx * 0.032), i % 2 === 0 ? PAL.crimsonHot : PAL.goldBright);
      }
      c.restore();
    }

    // ---- Museum-Grade Sun-Baked Colosseum Stage ----
    function drawColosseum() {
      const fy = viewMap.floorY, t = state.time, excite = state.crowdExcite;
      const curveY = (u, base, dip) => base + Math.sin(u * Math.PI) * dip;
      const wallTop = fy * 0.26, midLedge = fy * 0.50, lowLedge = fy * 0.72, podTop = fy * 0.86;

      // 1. Mediterranean blazing sky & sun disc
      c.fillStyle = linGrad(0, 0, 0, fy, [[0, '#c86a3a'], [0.28, '#e8a25d'], [0.62, '#f7d9a4'], [1, PAL.sandLight]]);
      c.fillRect(0, 0, W, fy + 20);
      const sunG = c.createRadialGradient(W * 0.24, fy * 0.22, 8, W * 0.24, fy * 0.22, Math.max(W, H) * 0.34);
      sunG.addColorStop(0, 'rgba(255,252,232,0.92)');
      sunG.addColorStop(0.18, 'rgba(254,235,178,0.52)');
      sunG.addColorStop(0.56, 'rgba(245,176,86,0.14)');
      sunG.addColorStop(1, 'rgba(245,176,86,0)');
      c.fillStyle = sunG;
      c.fillRect(0, 0, W, fy + 36);

      // 2. Curved Colosseum sandstone bowl & two classical arcade tiers
      c.beginPath(); c.moveTo(0, curveY(0, wallTop, 30));
      for (let i = 1; i <= 20; i++) c.lineTo((i / 20) * W, curveY(i / 20, wallTop, 30));
      c.lineTo(W, fy); c.lineTo(0, fy); c.closePath();
      paint(linGrad(0, wallTop, 0, fy, [[0, '#e5c191'], [0.46, '#cca06c'], [1, '#9d6e41']]));

      const drawArcade = (count, topB, botB, dip, dark) => {
        const step = W / count;
        for (let i = 0; i < count; i++) {
          const u = (i + 0.5) / count, cx = u * W;
          const y0 = curveY(u, topB, dip), y1 = curveY(u, botB, dip * 0.85);
          const archR = Math.max(4, Math.min(step * 0.28, (y1 - y0 - 8) * 0.48));
          c.beginPath(); c.moveTo(cx - archR, y1); c.lineTo(cx - archR, y0 + archR + 5);
          c.arc(cx, y0 + archR + 5, archR, Math.PI, 0); c.lineTo(cx + archR, y1); c.closePath();
          paint(dark);
          c.beginPath(); c.arc(cx, y0 + archR + 5, archR + 1, Math.PI * 1.08, Math.PI * 1.92);
          paint(null, 'rgba(251,243,228,0.34)', 1.5);
          c.fillStyle = 'rgba(79,50,28,0.22)';
          c.fillRect(cx + step * 0.42, y0, step * 0.08, Math.max(0, y1 - y0));
        }
      };
      drawArcade(Math.max(10, Math.round(W / 76)), wallTop + 4, midLedge - 4, 28, 'rgba(92,56,30,0.52)');
      drawArcade(Math.max(8, Math.round(W / 96)), midLedge + 6, lowLedge - 4, 22, 'rgba(69,41,21,0.62)');

      for (const [base, dip, col, lw] of [[wallTop, 30, PAL.sandLight, 5], [midLedge, 24, '#f0d7b1', 4.5], [lowLedge, 16, '#e3be8a', 4]]) {
        for (const [dy, sc, w] of [[0, col, lw], [4, 'rgba(79,50,28,0.35)', 2]]) {
          c.beginPath();
          for (let i = 0; i <= 20; i++) {
            const u = i / 20;
            if (i === 0) c.moveTo(0, curveY(0, base + dy, dip));
            else c.lineTo(u * W, curveY(u, base + dy, dip));
          }
          paint(null, sc, w);
        }
      }

      // 3. Roaring tiered crowd silhouettes (bounce & cheer wildly on parries/KOs)
      c.fillStyle = 'rgba(66,39,20,0.48)';
      c.fillRect(0, lowLedge + 2, W, podTop - lowLedge + 10);
      const tiers = [
        [lowLedge - 4, 16, 11, 0.72],
        [lerp(lowLedge, podTop, 0.48), 12, 13.5, 0.84],
        [podTop - 1, 8, 16, 0.94],
      ];
      for (const sp of crowd) {
        const [base, dip, sz, alpha] = tiers[sp.tier];
        const bx = sp.u * W, spd = 3.2 + excite * 11.5;
        const bounce = Math.abs(Math.sin(t * spd + sp.phase)) * (1.2 + excite * 9.5);
        const by = curveY(sp.u, base, dip) - bounce;
        const cw = Math.max(6, sp.w * W), ch = sz * sp.h;
        c.globalAlpha = alpha;
        c.beginPath(); c.ellipse(bx, by - ch * 0.28, cw * 0.52, ch * 0.42, 0, Math.PI, 0);
        c.lineTo(bx + cw * 0.52, by + 6); c.lineTo(bx - cw * 0.52, by + 6); c.closePath();
        paint(sp.col);
        circ(bx, by - ch * 0.78, cw * 0.34, sp.col);
        if (excite > 0.28 && Math.sin(t * spd * 0.8 + sp.phase * 1.7) > 0.45 - excite * 0.9) {
          seg(bx + sp.armBias * cw * 0.32, by - ch * 0.42, bx + sp.armBias * cw * 0.65, by - ch * 1.25 - bounce * 0.3, sp.col, Math.max(2, cw * 0.22), 'round');
        }
        if (sp.hasFlag) {
          const wv = Math.sin(t * (5 + excite * 8) + sp.phase) * 5;
          seg(bx, by - ch * 0.6, bx + wv * 0.3, by - ch * 2.1, PAL.ink, 1.2);
          poly([[bx + wv * 0.3, by - ch * 2.1], [bx + 11 + wv, by - ch * 1.85], [bx + wv * 0.3, by - ch * 1.6]], sp.flagCol);
        }
      }
      c.globalAlpha = 1;

      // 4. Heavy stone podium, vomitoria gates, Imperial SPQR box, banners & braziers
      c.fillStyle = linGrad(0, podTop, 0, fy + 4, [[0, '#c89b67'], [0.25, '#a87846'], [1, '#714a27']]);
      c.fillRect(0, podTop, W, fy - podTop + 8);
      c.fillStyle = PAL.sandLight; c.fillRect(0, podTop - 4, W, 6);
      c.fillStyle = 'rgba(79,50,28,0.35)'; c.fillRect(0, podTop + 2, W, 3);

      for (const gx of [toX(145), toX(855)]) {
        const gw = clamp(42 * viewMap.scale, 28, 56), gh = fy - podTop - 4;
        c.beginPath(); c.moveTo(gx - gw * 0.5, fy + 2); c.lineTo(gx - gw * 0.5, podTop + gh * 0.45);
        c.arc(gx, podTop + gh * 0.45, gw * 0.5, Math.PI, 0); c.lineTo(gx + gw * 0.5, fy + 2); c.closePath();
        paint('#25150b');
        for (let b = -2; b <= 2; b++) seg(gx + b * gw * 0.18, podTop + 10, gx + b * gw * 0.18, fy + 2, '#5a4332', 1.6);
      }

      const boxW = clamp(150 * viewMap.scale, 106, 190), boxX = W * 0.5 - boxW * 0.5, boxY = podTop - 22;
      c.fillStyle = PAL.stoneLight; c.fillRect(boxX - 8, boxY, boxW + 16, 18);
      c.fillStyle = PAL.velarium; c.fillRect(boxX, boxY + 18, boxW, fy - boxY - 22);
      c.strokeStyle = PAL.gold; c.lineWidth = 2; c.strokeRect(boxX + 3, boxY + 21, boxW - 6, fy - boxY - 28);
      txt('S · P · Q · R', W * 0.5, (boxY + 18 + fy) * 0.5, `900 ${clamp(Math.round(13 * viewMap.scale), 10, 15)}px Georgia, serif`, PAL.goldPale);

      for (const [lx, f] of [[64, state.p1], [936, state.p2]]) {
        const bx = toX(lx), bw = clamp(24 * viewMap.scale, 16, 32), topY = podTop - 52;
        const glow = f.bannerGlow + (f.riposteWindow > 0 ? 0.6 : 0);
        seg(bx, fy, bx, topY - 8, PAL.bronzeDark, 3);
        circ(bx, topY - 10, 4.5, glow > 0.1 ? PAL.goldBright : PAL.bronze);
        const sway = Math.sin(t * 3.4 + f.id * 2) * (3 + excite * 4);
        c.save();
        if (glow > 0.1) { c.shadowColor = f.rim; c.shadowBlur = 14 * glow; }
        poly([[bx - bw * 0.5, topY], [bx + bw * 0.5, topY], [bx + bw * 0.5 + sway, topY + 46], [bx + sway * 1.1, topY + 38], [bx - bw * 0.5 + sway, topY + 46]], f.primary, PAL.gold, 1.4);
        c.restore();

        const fx = bx + f.dir * clamp(32 * viewMap.scale, 20, 40), by = fy - 24;
        c.fillStyle = PAL.stoneShadow; c.fillRect(fx - 7, by, 14, 24);
        c.beginPath(); c.arc(fx, by, 10, 0, Math.PI); paint(PAL.bronze);
        const fh = 12 + Math.sin(t * 15 + lx) * 4 + excite * 6;
        c.beginPath(); c.moveTo(fx - 7, by - 1);
        c.quadraticCurveTo(fx - 2, by - fh * 1.2, fx + Math.sin(t * 11 + lx) * 3, by - fh);
        c.quadraticCurveTo(fx + 5, by - fh * 0.8, fx + 7, by - 1);
        paint('#f97316');
        circ(fx, by - 4, 3.6, PAL.goldBright);
      }

      // 5. Waving scarlet & cream velarium awning overhead
      const sails = 6, sailW = W / sails;
      for (let i = 0; i < sails; i++) {
        const x0 = i * sailW, x1 = x0 + sailW, u = i / sails;
        const edge = Math.abs((i + 0.5) / sails - 0.5) * 2;
        const drop = 24 + edge * 64 + Math.sin(t * (2.2 + excite * 3) + i * 1.1) * (4 + excite * 4);
        if (i > 0) seg(x0, 0, x0 + (u < 0.5 ? 10 : -10), curveY(u, wallTop, 30), 'rgba(92,51,23,0.38)', 2.4);
        c.beginPath(); c.moveTo(x0, 0); c.lineTo(x1, 0); c.lineTo(x1 - 4, drop * 0.78);
        c.quadraticCurveTo((x0 + x1) * 0.5, drop, x0 + 4, drop * 0.86); c.closePath();
        paint(i % 2 === 0 ? PAL.velarium : '#b8321a');
        poly([[x0 + sailW * 0.34, 0], [x0 + sailW * 0.66, 0], [x0 + sailW * 0.62, drop * 0.88], [x0 + sailW * 0.38, drop * 0.9]], 'rgba(245,230,204,0.24)');
      }

      // 6. Volumetric golden sunbeams
      for (const [bx, bw, a] of [[W * 0.18, W * 0.18, 0.10], [W * 0.42, W * 0.22, 0.085], [W * 0.68, W * 0.15, 0.06]]) {
        poly([[bx, 0], [bx + bw, 0], [bx + bw + W * 0.19, fy + 90], [bx + W * 0.11, fy + 90]],
          linGrad(bx, 0, bx + W * 0.16, fy + 60, [[0, `rgba(255,248,220,${a})`], [0.7, `rgba(254,226,160,${a * 0.45})`], [1, 'rgba(254,226,160,0)']]));
      }

      // 7. Sun-baked ochre Colosseum sand floor, markings, scuffs & footsies range cue
      c.fillStyle = linGrad(0, fy, 0, H, [[0, '#c89250'], [0.08, PAL.sandLight], [0.38, PAL.sandMid], [0.78, PAL.sandWarm], [1, '#9c662e']]);
      c.fillRect(0, fy, W, H - fy);
      c.fillStyle = linGrad(0, fy, 0, fy + 26, [[0, 'rgba(54,31,14,0.44)'], [1, 'rgba(54,31,14,0)']]);
      c.fillRect(0, fy, W, 26);
      const spot = c.createRadialGradient(W * 0.5, fy + 26, 20, W * 0.5, fy + 34, W * 0.48);
      spot.addColorStop(0, 'rgba(255,249,232,0.42)'); spot.addColorStop(1, 'rgba(255,249,232,0)');
      c.fillStyle = spot; c.fillRect(0, fy, W, H - fy);

      const laneY = fy + 16;
      seg(toX(ARENA_MIN), laneY, toX(ARENA_MAX), laneY, 'rgba(138,86,39,0.34)', 2);
      ell(toX(ARENA_CENTER), laneY, 56 * viewMap.scale, 13, 0, null, 'rgba(194,65,12,0.28)', 2.2);
      for (const [lx, col] of [[START_P1, 'rgba(194,65,12,0.42)'], [START_P2, 'rgba(51,65,85,0.42)'], [ARENA_MIN, 'rgba(138,86,39,0.55)'], [ARENA_MAX, 'rgba(138,86,39,0.55)']]) {
        seg(toX(lx), laneY - 9, toX(lx), laneY + 11, col, 2.4);
      }
      const sandH = H - fy;
      for (const sp of sandSpecks) {
        c.fillStyle = sp.dark ? `rgba(110,68,28,${sp.a})` : `rgba(255,248,230,${sp.a})`;
        c.fillRect(sp.u * W, fy + sp.v * sandH, sp.r * 1.4, sp.r * 0.7);
      }
      for (const sc of scuffs) {
        ell(toX(sc.lx + sc.dir * sc.len * 0.25), laneY + 2, sc.len * viewMap.scale * 0.45, 3.2, 0, `rgba(112,69,28,${sc.a})`);
      }
      if (state.phase === 'fight') {
        const d = state.p2.x - state.p1.x, x1 = toX(state.p1.x + 18), x2 = toX(state.p2.x - 18);
        if (d <= NET_REACH + 28 && x2 > x1) {
          c.save(); c.setLineDash([5, 5]);
          seg(x1, laneY + 18, x2, laneY + 18, d <= THRUST_REACH ? 'rgba(245,158,11,0.58)' : 'rgba(220,38,38,0.38)', d <= THRUST_REACH ? 2.4 : 1.6);
          c.restore();
        }
      }
      for (const m of dustMotes) circ(m.x, m.y, m.r, `rgba(255,245,212,${m.a})`);
    }

    // ---- Expressive Articulated Roman Gladiator ----
    function drawGladiator(f) {
      const s = viewMap.charScale, vs = viewMap.scale, fy = viewMap.floorY + 14;
      const d = f.dir, t = state.time, isP1 = f.id === 1;
      const lunge = f.lungeExt, tilt = f.lean;

      c.save();
      c.translate(toX(ctx.smoothNet ? ctx.smoothNet(f.id === 1 ? 'p1x' : 'p2x', f.x, 6.2, 195) : f.x), fy);

      // Crimson unblockable floor range sweep during netStart telegraph
      if (f.state === 'netStart') {
        const prog = 1 - clamp(f.stateTimer / f.stateDur, 0, 1);
        const reachPx = NET_REACH * vs * (0.4 + 0.6 * prog);
        const pulse = 0.55 + Math.sin(t * 48) * 0.45;
        ell(d * reachPx * 0.5, 2, reachPx * 0.5, 10 * s, 0,
          linGrad(0, 0, d * reachPx, 0, [[0, `rgba(255,36,66,${0.44 * pulse})`], [1, 'rgba(255,36,66,0.04)']]));
      }

      // Ground shadow & golden riposte / crimson execution aura
      ell(d * lunge * 18 * s, 3, (36 + Math.abs(lunge) * 20) * s, 8 * s, 0, 'rgba(42,24,10,0.34)');
      if (f.riposteWindow > 0 || f.execWindow > 0) {
        const pulse = 0.6 + Math.sin(t * 26) * 0.4;
        ell(0, -58 * s, 38 * s, 60 * s, 0, null, f.riposteWindow > 0 ? `rgba(253,224,71,${0.86 * pulse})` : `rgba(255,36,66,${0.66 * pulse})`, 3.2 * s);
      }

      const speedNorm = Math.min(1, Math.abs(f.vx) / 145);
      const bob = f.state === 'idle' ? Math.abs(Math.sin(f.stepPhase)) * speedNorm * 4.2 + Math.sin(t * 4.5 + f.id * 2) * -1.4 : 0;
      const stride = f.state === 'idle' ? Math.sin(f.stepPhase) * speedNorm * 9 : 0;
      const tremble = f.state === 'netted' ? Math.sin(t * 58) * 2.2 * s : 0;
      const hipX = d * lunge * 20 * s + tremble;
      const hipY = (-46 + f.crouch * 11 + Math.max(0, lunge) * 6 - bob) * s;
      const shX = hipX + Math.sin(tilt) * 38 * s;
      const shY = hipY - Math.cos(tilt) * 38 * s;
      const lag = f.sashLag * 14, capeW = Math.sin(t * 7 + f.id) * 5;

      // Flowing shoulder sash / capelet (trails behind motion in world space)
      c.beginPath(); c.moveTo(shX - d * 6 * s, shY + 2 * s);
      c.quadraticCurveTo(shX + (-d * (25 + capeW) + lag * 0.8) * s, shY + 24 * s, shX + (-d * (34 + capeW * 1.3) + lag * 1.25) * s, hipY + 12 * s);
      c.lineTo(hipX + (-d * (18 + capeW * 0.8) + lag) * s, hipY + 16 * s);
      c.quadraticCurveTo(hipX - d * 12 * s, shY + 20 * s, shX - d * 2 * s, shY + 8 * s); c.closePath();
      paint(f.primary, PAL.gold, 1.2 * s);

      // Legs with armored greaves (ocreae) & sandals
      for (const [fx, back] of [[(-24 - stride - Math.max(0, lunge) * 18) * d * s, true], [(24 + stride + Math.max(0, lunge) * 30) * d * s, false]]) {
        const kx = lerp(hipX, fx, 0.52) + d * (back ? -2 : 9 + Math.max(0, lunge) * 5) * s;
        const ky = lerp(hipY, 0, 0.48) - 4 * s;
        seg(hipX, hipY, kx, ky, back ? f.skinShade : f.skin, 11.5 * s, 'round');
        seg(kx, ky, fx, -4 * s, back ? PAL.bronzeDark : (isP1 ? PAL.bronze : PAL.steelDark), 10 * s, 'round');
        circ(kx + d * 2 * s, ky, 3.8 * s, isP1 ? PAL.gold : PAL.slatePale);
        ell(fx + d * 4 * s, -2 * s, 8.5 * s, 3.8 * s, 0, PAL.ink);
      }

      // Rear net arm + coiled/spinning weighted net
      let netX = shX - d * (18 + f.netCharge * 12) * s, netY = shY + (8 - f.netCharge * 24) * s;
      if (f.state === 'netActive' || f.netThrowT > 0.05) {
        netX = lerp(netX, shX + d * 36 * s, f.netThrowT);
        netY = lerp(netY, shY - 2 * s, f.netThrowT);
      } else if (f.state === 'thrustActive') {
        netX = shX - d * 24 * s; netY = shY - 6 * s;
      }
      c.beginPath(); c.moveTo(shX - d * 3 * s, shY + 3 * s);
      c.lineTo(lerp(shX, netX, 0.5) - d * 5 * s, lerp(shY, netY, 0.5) + 6 * s); c.lineTo(netX, netY);
      c.lineCap = 'round'; paint(null, f.skinShade, 8.5 * s);

      if (f.state === 'netStart') {
        const p = 1 - clamp(f.stateTimer / f.stateDur, 0, 1), nr = (16 + p * 11) * s;
        c.save(); c.shadowColor = PAL.crimsonHot; c.shadowBlur = 18 * s;
        drawWovenNet(netX, netY - 4 * s, nr, nr * 0.72, t * 28 * d, 3, PAL.crimsonHot, PAL.crimsonGlow, 0.96);
        c.restore();
        drawStarGlint(netX, netY - 4 * s, (18 + p * 18) * s, PAL.crimsonHot, PAL.white, t * 9);
      } else if (f.netThrowT <= 0.05 && f.state !== 'hit') {
        drawWovenNet(netX, netY + 4 * s, 9 * s, 7 * s, 0.4, 2, PAL.velarium, '#d6b48a', 0.85);
      }

      // Subligaculum kilt & balteus belt
      c.save(); c.translate(hipX, hipY); c.rotate(tilt * 0.4);
      poly([[-13 * s, -4 * s], [13 * s, -4 * s], [16 * s, 14 * s], [-16 * s, 14 * s]], f.primary, PAL.ink, 1.3 * s);
      c.fillStyle = PAL.bronze; c.fillRect(-14 * s, -7 * s, 28 * s, 6.5 * s);
      c.fillStyle = PAL.goldBright; c.fillRect(-3.5 * s, -6.5 * s, 7 * s, 5.5 * s);
      c.restore();

      // Athletic gladiator torso & leather baldric
      c.save(); c.translate((hipX + shX) * 0.5, (hipY + shY) * 0.5); c.rotate(tilt);
      poly([[-14.5 * s, -19 * s], [14.5 * s, -19 * s], [11.5 * s, 18 * s], [-11.5 * s, 18 * s]], f.hitFlash > 0.2 ? PAL.white : f.skin, PAL.ink, 1.5 * s);
      seg(-d * 11 * s, -18 * s, d * 10 * s, 16 * s, '#4a2b16', 4.2 * s);
      circ(0, -3 * s, 6.5 * s, f.primary, PAL.goldBright, 1.4 * s);
      c.restore();

      // Crested Roman helmet, flowing horsehair plume & forward-facing visor slit
      const hx = shX + d * 2 * s, hy = shY - 16 * s, pW = Math.sin(t * 9 + f.id * 1.7) * 3.5;
      c.beginPath(); c.moveTo(hx + d * 8 * s, hy - 13 * s);
      c.quadraticCurveTo(hx - d * 2 * s, hy - 29 * s, hx + (-d * (18 + pW * 0.5) + lag * 0.55) * s, hy - 16 * s);
      c.quadraticCurveTo(hx + (-d * (24 + pW) + lag * 0.95) * s, hy - 4 * s, hx - d * 12 * s, hy + 2 * s);
      c.quadraticCurveTo(hx - d * 10 * s, hy - 12 * s, hx + d * 4 * s, hy - 10 * s); c.closePath();
      paint(f.bright, f.plumeTip, 1.6 * s);
      ell(hx, hy, 12.5 * s, 14 * s, d * 0.1, isP1 ? PAL.bronze : PAL.slate, PAL.ink, 1.5 * s);
      seg(hx - d * 13 * s, hy + 5 * s, hx + d * 15 * s, hy + 3 * s, f.rim, 2.2 * s);
      c.fillStyle = PAL.ink;
      c.fillRect(hx + (d > 0 ? 3 : -10) * s, hy - 4 * s, 7 * s, 3.6 * s);
      c.fillStyle = f.riposteWindow > 0 ? PAL.goldBright : f.state === 'netStart' ? PAL.crimsonHot : PAL.sandPale;
      c.fillRect(hx + (d > 0 ? 5 : -8) * s, hy - 3 * s, 3 * s, 1.8 * s);

      // Lead arm (segmented manica) & Retiarius galerus shoulder fin
      const extPx = Math.max(0, lunge) * 32 * s - Math.max(0, -lunge) * 18 * s;
      const handX = shX + d * (18 - f.guardLift * 14) * s + d * extPx;
      const handY = shY + (10 + f.guardLift * 10 - Math.max(0, lunge) * 10) * s;
      c.beginPath(); c.moveTo(shX + d * 3 * s, shY + 3 * s);
      c.lineTo(lerp(shX, handX, 0.5) - d * (4 - Math.max(0, lunge) * 4) * s, lerp(shY, handY, 0.5) + 7 * s);
      c.lineTo(handX, handY); c.lineCap = 'round';
      paint(null, isP1 ? '#c7934c' : '#64748b', 9.5 * s);
      poly([[shX - d * 6 * s, shY - 2 * s], [shX - d * 12 * s, shY - 19 * s], [shX + d * 4 * s, shY - 8 * s], [shX + d * 8 * s, shY + 6 * s]], isP1 ? PAL.bronze : PAL.slateBright, f.rim, 1.4 * s);

      // 1. TRIDENT (visual tip lands on exact logical reach when lungeExt === 1)
      const fullR = (f.isExec ? EXEC_REACH : f.isRiposte ? RIPOSTE_REACH : THRUST_REACH) * vs;
      let tipX = d * lerp(88 * vs, fullR, clamp(lunge, -0.35, 1.08));
      let tipY = shY + lerp(2 * s, -4 * s, clamp(lunge, 0, 1)) + f.guardLift * 24 * s + f.weaponFlex * 10 * s;
      if (f.state === 'stagger') { tipX = d * 56 * vs; tipY = shY - 30 * s; }
      if (f.state === 'hit') { tipX = d * 42 * vs; tipY = shY - 38 * s; }
      const ang = Math.atan2(tipY - handY, tipX - handX);
      const collarX = tipX - Math.cos(ang) * 19 * s, collarY = tipY - Math.sin(ang) * 19 * s;

      if (f.state === 'thrustActive') {
        poly([[tipX + d * 12 * s, tipY], [tipX - d * 112 * vs, tipY - 12 * s], [tipX - d * 112 * vs, tipY + 12 * s]],
          linGrad(tipX - d * 112 * vs, tipY, tipX + d * 10, tipY, [
            [0, 'rgba(255,255,255,0)'],
            [0.65, f.isRiposte ? 'rgba(253,224,71,0.55)' : 'rgba(255,248,225,0.45)'],
            [1, f.isRiposte ? PAL.goldBright : f.isExec ? PAL.crimsonHot : PAL.sandPale],
          ]));
      }
      seg(handX - Math.cos(ang) * 68 * s, handY - Math.sin(ang) * 68 * s, collarX, collarY, '#3f2614', 4.2 * s, 'round');

      c.save(); c.translate(collarX, collarY); c.rotate(ang);
      const hot = f.riposteWindow > 0 || f.isRiposte;
      const bCol = hot ? PAL.goldBright : PAL.steel;
      c.fillStyle = hot ? PAL.gold : PAL.bronze; c.fillRect(-3 * s, -7.5 * s, 5 * s, 15 * s);
      seg(0, 0, 21 * s, 0, bCol, 2.7 * s);
      poly([[24 * s, 0], [17 * s, -3 * s], [17 * s, 3 * s]], bCol);
      for (const sd of [-1, 1]) {
        c.beginPath(); c.moveTo(1 * s, sd * 5.8 * s); c.quadraticCurveTo(8 * s, sd * 9.8 * s, 16 * s, sd * 7 * s);
        paint(null, bCol, 2.5 * s);
        poly([[19.5 * s, sd * 7 * s], [13.5 * s, sd * 4.5 * s], [14 * s, sd * 9.2 * s]], bCol);
      }
      c.restore();
      if (f.state === 'thrustStart') {
        const p = 1 - clamp(f.stateTimer / f.stateDur, 0, 1);
        drawStarGlint(tipX, tipY, (12 + p * 12) * s, f.isRiposte ? PAL.goldBright : PAL.white, PAL.white, p * 2.4);
      } else if (f.riposteWindow > 0) {
        drawStarGlint(tipX, tipY, (10 + Math.sin(t * 28) * 3) * s, PAL.goldBright, PAL.white, t * 5);
      }

      // 2. BUCKLER SHIELD (Parma)
      const sx2 = lerp(shX + d * 10 * s, shX + d * 30 * s, f.guardLift);
      const sy2 = lerp(shY + 18 * s, shY - 2 * s, f.guardLift);
      const srx = lerp(5.5, 9.5, f.guardLift) * s, sry = lerp(13, 21, f.guardLift) * s;
      if (f.state === 'parryActive') {
        const prog = clamp(f.stateTimer / f.stateDur, 0, 1);
        c.save(); c.shadowColor = PAL.goldBright; c.shadowBlur = 18 * s;
        c.beginPath(); c.arc(sx2 - d * 4 * s, sy2, 34 * s, d > 0 ? -1.15 : Math.PI - 1.15, d > 0 ? 1.15 : Math.PI + 1.15);
        paint(null, `rgba(253,224,71,${0.55 + prog * 0.45})`, 5 * s);
        c.beginPath(); c.arc(sx2 - d * 2 * s, sy2, 27 * s, d > 0 ? -0.9 : Math.PI - 0.9, d > 0 ? 0.9 : Math.PI + 0.9);
        paint(null, 'rgba(255,255,255,0.85)', 2 * s);
        c.restore();
      }
      ell(sx2, sy2, srx, sry, d * (0.2 - f.guardLift * 0.2), f.state === 'parryActive' ? PAL.goldBright : isP1 ? PAL.bronze : PAL.slateBright, f.state === 'parryActive' ? PAL.white : PAL.gold, 2 * s);
      ell(sx2 + d * 2 * s, sy2, srx * 0.44, sry * 0.44, 0, f.primary);

      // 3. THROWN CRIMSON NET (expands across NET_REACH on cast, reels back on whiff)
      if (f.netThrowT > 0.05 && !f.netHasHit) {
        const fly = f.netThrowT, fx2 = d * fly * (NET_REACH - 18) * vs;
        const fy2 = shY - Math.sin(fly * Math.PI) * 26 * s + 6 * s;
        const rx = (18 + fly * 22) * s, ry = (26 + fly * 18) * s;
        c.beginPath(); c.moveTo(netX, netY); c.quadraticCurveTo(fx2 * 0.5, fy2 + 18 * s, fx2 - d * rx * 0.6, fy2);
        paint(null, '#9f1239', 2 * s);
        c.save(); c.shadowColor = PAL.crimsonHot; c.shadowBlur = 14 * s;
        drawWovenNet(fx2, fy2, rx, ry, fly * 1.4 * d, 4, PAL.crimsonHot, PAL.crimsonGlow, 0.95);
        c.restore();
      }

      // Entangled net lattice & escape timer bar
      if (f.state === 'netted') {
        const rem = clamp(f.stateTimer / f.stateDur, 0, 1), bw = 48 * s;
        drawWovenNet(hipX, (hipY + shY) * 0.5 - 2 * s, 26 * s, 38 * s, Math.sin(t * 24) * 0.06, 4, PAL.crimsonHot, '#fee2e2', 0.94);
        c.fillStyle = 'rgba(33,20,11,0.72)'; c.fillRect(-bw * 0.5, -118 * s, bw, 6 * s);
        c.fillStyle = PAL.crimsonHot; c.fillRect(-bw * 0.5, -118 * s, bw * rem, 6 * s);
      }

      // Diegetic combat state tag
      if (f.riposteWindow > 0) drawMiniTag('反杀!', 0, -114 * s, PAL.goldBright, PAL.ink, s);
      else if (f.state === 'stagger') {
        const bw = 44 * s;
        c.fillStyle = 'rgba(33,20,11,0.68)'; c.fillRect(-bw * 0.5, -112 * s, bw, 5 * s);
        c.fillStyle = PAL.gold; c.fillRect(-bw * 0.5, -112 * s, bw * clamp(f.stateTimer / f.stateDur, 0, 1), 5 * s);
        drawMiniTag('硬直', 0, -124 * s, PAL.crimson, PAL.white, s);
      } else if (f.state === 'netted') drawMiniTag('网缚!', 0, -130 * s, PAL.crimsonHot, PAL.white, s);
      else if ((f.state === 'parryRec' || f.state === 'thrustRec' || (f.state === 'netRec' && !f.netHasHit)) && f.stateTimer > 0.08) {
        drawMiniTag('破绽', 0, -108 * s, 'rgba(33,20,11,0.58)', PAL.sandLight, s);
      }

      c.restore();
    }

    function drawMiniTag(text, x, y, bg, fg, s) {
      const font = `900 ${Math.max(10, Math.round(11.5 * s))}px ${FONT_UI}`;
      c.font = font;
      const tw = c.measureText(text).width + 10 * s, th = 16 * s;
      rrect(x - tw * 0.5, y - th * 0.5, tw, th, 4 * s, bg);
      txt(text, x, y + 0.5, font, fg);
    }

    // ---- VFX & HUD ----
    function drawEffects() {
      const fy = viewMap.floorY + 14, vs = viewMap.scale, s = viewMap.charScale;
      for (const p of sandPuffs) {
        const a = clamp(p.life / p.maxLife, 0, 1) * 0.65;
        circ(toX(p.lx), fy + p.yOff * s, p.r * s, p.warm ? `rgba(232,195,138,${a})` : `rgba(186,130,68,${a})`);
      }
      for (const rg of rings) {
        const a = clamp(rg.life / rg.maxLife, 0, 1);
        c.globalAlpha = a * 0.85;
        circ(toX(rg.lx), fy + rg.yOff * s, rg.r * s, null, rg.col, Math.max(1, rg.lw * a * s));
      }
      for (const sp of sparks) {
        c.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1);
        const sx = toX(sp.lx), sy = fy + sp.yOff * s;
        seg(sx, sy, sx - sp.vx * 0.03 * vs, sy - sp.vy * 0.03 * s, sp.col, sp.w * s, 'round');
      }
      for (const sh of shards) {
        c.save(); c.globalAlpha = clamp(sh.life / sh.maxLife, 0, 1);
        c.translate(toX(sh.lx), fy + sh.yOff * s); c.rotate(sh.rot);
        poly([[0, -sh.sz * s], [sh.sz * 0.7 * s, sh.sz * 0.5 * s], [-sh.sz * 0.6 * s, sh.sz * 0.7 * s]], sh.col);
        c.restore();
      }
      for (const p of petals) {
        c.save(); c.globalAlpha = clamp(p.life, 0, 0.9); c.translate(p.x, p.y); c.rotate(p.rot);
        ell(0, 0, p.sz, p.sz * 0.55, 0, p.col); c.restore();
      }
      c.globalAlpha = 1;

      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.32, co.maxLife), 0, 1);
        c.save(); c.globalAlpha = a;
        c.translate(clamp(toX(co.lx), 74, W - 74), clamp(fy + co.yOff * s, 96, fy - 24));
        c.scale(co.pop, co.pop);
        c.font = `900 ${Math.round(co.size * clamp(s, 0.82, 1.15))}px ${FONT_SERIF}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 4.5; c.lineJoin = 'round'; c.strokeStyle = co.stroke; c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color; c.fillText(co.text, 0, 0);
        c.restore();
      }
      if (state.flashAlpha > 0.01) {
        c.fillStyle = state.flashCol; c.globalAlpha = state.flashAlpha; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
      }
      const vig = c.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.36, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(33,20,11,0)'); vig.addColorStop(1, 'rgba(33,20,11,0.34)');
      c.fillStyle = vig; c.fillRect(0, 0, W, H);
    }

    // Scoreboard stays strictly clear of top-right (x > W - 190, y < 56) custom-score pill
    function drawScoreboard() {
      const target = getTargetScore(), safeRight = 196;
      const bw = clamp(Math.min(548, W - safeRight - 18), 260, 548), bh = 60;
      const bx = Math.max(10, Math.min((W - bw) * 0.5, W - safeRight - bw)), by = 10;
      const midX = bx + bw * 0.5, compact = bw < 400, crestW = compact ? 54 : 74;

      c.save(); c.shadowColor = 'rgba(33,20,11,0.32)'; c.shadowBlur = 14;
      rrect(bx, by, bw, bh, 11, 'rgba(251,243,228,0.94)', PAL.bronze, 2.4);
      c.restore();
      rrect(bx + 4, by + 4, bw - 8, bh - 8, 8, null, 'rgba(180,123,43,0.38)', 1);
      rrect(midX - crestW * 0.5, by + 8, crestW, bh - 16, 7, PAL.ink, PAL.gold, 1.4);
      txt(`第${state.round}局`, midX, by + 23, `900 ${compact ? 11 : 12.5}px ${FONT_SERIF}`, PAL.goldBright);
      txt(`先得${target}分`, midX, by + 40, `700 ${compact ? 9.5 : 10.5}px ${FONT_UI}`, PAL.sandLight);

      const pips = Math.min(10, target), avail = bw * 0.5 - crestW * 0.5 - 24;
      const step = pips > 1 ? Math.min(19, (avail - 12) / (pips - 1)) : 0;
      const pr = pips >= 8 || compact ? 4.4 : 5.8;

      for (const [isLeft, f] of [[true, state.p1], [false, state.p2]]) {
        const edge = isLeft ? bx + 14 : bx + bw - 14;
        const inner = isLeft ? midX - crestW * 0.5 - 12 : midX + crestW * 0.5 + 12;
        txt(compact ? f.shortName : f.name, edge, by + 22, `900 ${compact ? 12 : 14}px ${FONT_SERIF}`, f.primary, isLeft ? 'left' : 'right');
        txt(target > 10 ? `${f.score}/${target}` : `${f.score}`, inner, by + 22, `900 ${compact ? 15 : 18}px Georgia, serif`, PAL.ink, isLeft ? 'right' : 'left');
        const filled = target > 10 ? Math.min(10, Math.floor((f.score / target) * 10)) : f.score;
        for (let i = 0; i < pips; i++) {
          const lit = i < filled, px = isLeft ? edge + pr + i * step : edge - pr - i * step;
          circ(px, by + 43, pr, lit ? f.bright : 'rgba(33,20,11,0.12)', lit ? PAL.goldBright : 'rgba(180,123,43,0.45)', lit ? 1.6 : 1.1);
        }
      }
    }

    function drawCenterBanners() {
      const fy = viewMap.floorY;
      if (state.phase === 'intro') {
        const w = Math.min(330, W - 40);
        rrect(W * 0.5 - w * 0.5, fy * 0.43 - 26, w, 52, 10, 'rgba(33,20,11,0.86)', PAL.goldBright, 2.4);
        txt(state.introTimer > 0.40 ? 'GLADIATORES · 备战' : 'PUGNATE · 准备...', W * 0.5, fy * 0.43, `900 22px ${FONT_SERIF}`, PAL.sandPale);
      } else if (state.phase === 'ko') {
        const w = Math.min(390, W - 36), col = state.roundWinner === 1 ? PAL.terracotta : PAL.slate;
        c.save(); c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 18;
        rrect(W * 0.5 - w * 0.5, fy * 0.36 - 38, w, 78, 12, 'rgba(251,243,228,0.96)', col, 3.2);
        c.restore();
        txt(state.koTitle, W * 0.5, fy * 0.36 - 9, `900 24px ${FONT_SERIF}`, col);
        txt(state.koSub, W * 0.5, fy * 0.36 + 21, `700 13.5px ${FONT_UI}`, PAL.inkSoft);
        c.fillStyle = state.roundWinner === 1 ? PAL.terraBright : PAL.slateRim;
        c.fillRect(W * 0.5 - w * 0.5 + 8, fy * 0.36 - 26, 5, 54);
        c.fillRect(W * 0.5 + w * 0.5 - 13, fy * 0.36 - 26, 5, 54);
      }
    }

    function drawControlsFooter() {
      const h = 42, y = H - 21, fs = W < 700 ? 10.5 : 12.5;
      c.fillStyle = 'rgba(33,20,11,0.72)'; c.fillRect(0, H - h, W, h);
      seg(0, H - h, W, H - h, 'rgba(245,158,11,0.45)', 1.2);
      if (W >= 1040) {
        txt('P1: A/D步法 · W长戟刺 · S盾反 · F红光破防网', 18, y, `700 ${fs}px ${FONT_UI}`, PAL.terraGlow, 'left');
        txt('长戟刺 ▸ 红光网 ▸ 盾反 ▸ 长戟刺', W * 0.5 + 16, y, `800 11.5px ${FONT_UI}`, PAL.goldBright);
        txt('P2: J/L · I · K · O', W - 18, y, `700 ${fs}px ${FONT_UI}`, PAL.slateRim, 'right');
      } else {
        txt('P1: A/D步法 · W长戟刺 · S盾反 · F红光破防网 ｜ P2: J/L · I · K · O', W * 0.5, y, `700 ${fs}px ${FONT_UI}`, PAL.sandPale);
      }
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;
      c.fillStyle = 'rgba(28,16,8,0.62)'; c.fillRect(0, 0, W, H);
      const cw = Math.min(460, W - 32), ch = 342, cx = (W - cw) * 0.5, cy = (H - ch) * 0.5;
      const isP1 = state.winner === 1, winCol = isP1 ? PAL.terracotta : PAL.slate;

      c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 30;
      rrect(cx, cy, cw, ch, 16, PAL.sandPale, PAL.gold, 3); c.restore();
      rrect(cx + 8, cy + 8, cw - 16, ch - 16, 12, null, 'rgba(180,123,43,0.42)', 1.2);
      txt('VICTORIA · 罗马斗兽场霸主', W * 0.5, cy + 36, `900 13px ${FONT_SERIF}`, PAL.bronze);
      txt(isP1 ? 'P1 烈阳角斗士 制霸沙场!' : 'P2 铁枭角斗士 制霸沙场!', W * 0.5, cy + 72, `900 24px ${FONT_SERIF}`, winCol);
      txt(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 120, '900 38px Georgia, serif', PAL.ink);

      rrect(cx + 22, cy + 150, cw - 44, 108, 10, PAL.sandLight, 'rgba(180,123,43,0.36)', 1.1);
      const { p1, p2 } = state;
      [
        ['完美盾反', `${p1.parries} 次`, `${p2.parries} 次`],
        ['反杀 / 处决', `${p1.ripostes} / ${p1.executions}`, `${p2.ripostes} / ${p2.executions}`],
        ['破防 / 网缚', `${p1.guardBreaks} / ${p1.netHits}`, `${p2.guardBreaks} / ${p2.netHits}`],
      ].forEach(([lbl, v1, v2], i) => {
        const ry = cy + 170 + i * 24;
        txt(`P1  ${v1}`, cx + 38, ry, `800 12.5px ${FONT_UI}`, PAL.terracotta, 'left');
        txt(lbl, W * 0.5, ry, `800 12.5px ${FONT_UI}`, PAL.inkSoft);
        txt(`${v2}  P2`, cx + cw - 38, ry, `800 12.5px ${FONT_UI}`, PAL.slate, 'right');
      });
      txt(`交锋对拼: ${state.clashes} 次  ·  打断破网: ${p1.interrupts + p2.interrupts} 次  ·  最高拉锯: ${state.maxRally} 合`, W * 0.5, cy + 242, `700 11.5px ${FONT_UI}`, PAL.bronzeDark);

      const bw = 216, bh = 46, bx = W * 0.5 - bw * 0.5, by = cy + ch - 64;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      rrect(bx, by, bw, bh, 11, winCol, PAL.goldBright, 1.8);
      txt('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5, `900 15.5px ${FONT_SERIF}`, PAL.white);
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shakeMag > 0.1) {
        const t = state.time || 0;
        c.translate(state.shakeX + Math.sin(t * 97.3) * 0.5 * state.shakeMag, state.shakeY + Math.cos(t * 113.7) * 0.5 * state.shakeMag * 0.85);
      }
      drawColosseum();
      for (const [atk, def] of [[state.p1, state.p2], [state.p2, state.p1]]) {
        if (def.state === 'netted') {
          const fy = viewMap.floorY + 14, s = viewMap.charScale;
          c.beginPath(); c.moveTo(toX(atk.x) - atk.dir * 8 * s, fy - 62 * s);
          c.quadraticCurveTo((toX(atk.x) + toX(def.x)) * 0.5, fy - 42 * s, toX(def.x) - atk.dir * 16 * s, fy - 58 * s);
          paint(null, PAL.crimsonHot, 2.2 * s);
        }
      }
      const p1Front = state.p1.state === 'thrustActive' || state.p1.state === 'netActive' || state.roundWinner === 1;
      drawGladiator(p1Front ? state.p2 : state.p1);
      drawGladiator(p1Front ? state.p1 : state.p2);
      drawEffects();
      drawScoreboard();
      drawCenterBanners();
      drawControlsFooter();
      drawMatchOverOverlay();
      c.restore();
    }

    // ---- Input Handling (ctx.onKey transparently maps IJKL+O -> Arrows+Enter) ----
    const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;
      if (state.phase === 'matchover') {
        if (state.matchOverGuard <= 0 && (e.code === 'Space' || e.code === 'Enter')) resetMatch();
        return;
      }
      if (state.phase === 'fight') {
        if (e.code === 'KeyW') queueAction(state.p1, 'thrust');
        else if (e.code === 'KeyS') queueAction(state.p1, 'parry');
        else if (e.code === 'KeyF') queueAction(state.p1, 'net');
        if (e.code === 'ArrowUp') queueAction(state.p2, 'thrust');
        else if (e.code === 'ArrowDown') queueAction(state.p2, 'parry');
        else if (e.code === 'Enter') queueAction(state.p2, 'net');
      }
    }, 'keydown');
    ctx.onKey((e) => heldKeys.delete(e.code), 'keyup');

    const hitRematch = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top, r = rematchRect;
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    };
    const onPointerDown = (e) => {
      if (state.phase === 'matchover' && state.matchOverGuard <= 0.15 && hitRematch(e)) resetMatch();
    };
    const onPointerMove = (e) => {
      view.canvas.style.cursor = state.phase === 'matchover' && hitRematch(e) ? 'pointer' : 'default';
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
      computeViewMap();
    });

    initStaticStage();
    computeViewMap();
    initDustMotes();
    resetMatch();
    ctx.raf((dt) => { update(dt); render(); });

    return { destroy() {}, restart() { resetMatch(); } };
  },
};
