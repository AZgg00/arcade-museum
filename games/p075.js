// p075 - 时光残影·回放军团 (Echo Clones: Replay Army)  #183
// Visual Style: 暗房胶片负片 (Darkroom film-negative: sprocket strips, grain, light leaks, chromatic ghosts)
// Palette: ['#0e0e10', '#22d3ee', '#f0abfc']
// CORE INNOVATION: every round your inputs are recorded at a fixed 60Hz tick and replayed next round
// as an "echo clone" fighting on your side. Round N = you + up to 5 echoes of your previous rounds.

export default {
  id: 'p075',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      bg: '#0e0e10',
      floor: '#0b0b0d',
      cyan: '#22d3ee',
      mag: '#f0abfc',
      ink: '#f5f1e8',
      inkDim: 'rgba(245,241,232,0.62)',
      amber: '#fbbf24',
      burn: '#ff8a3d',
      red: '#ef4444',
      grey: '#8b8b95',
    };
    const TEAM = [
      null,
      { name: 'P1', color: '#22d3ee', rgb: '34,211,238', deep: '#0e7490' },
      { name: 'P2', color: '#f0abfc', rgb: '240,171,252', deep: '#a21caf' },
    ];
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // ---- Simulation constants (logical arena 1000 x 600, fixed 60Hz) ----
    const AW = 1000;
    const AH = 600;
    const TICK = 1 / 60;
    const ROUND_TICKS = 720; // 12s
    const SPEED = 3.5; // units per tick (210 u/s)
    const BULLET_SPEED = 10.5; // units per tick (630 u/s)
    const HALF = 12; // unit collision half-size vs walls
    const UNIT_R = 13;
    const HIT_R = 16;
    const CANCEL_R = 9;
    const COOLDOWN_TICKS = 21; // 0.35s
    const MAX_ECHO = 5;
    const PREVIEW_TICKS = 180;
    const SPAWN = [null, { x: 60, y: 300, fx: 1, fy: 0 }, { x: 940, y: 300, fx: -1, fy: 0 }];
    const WALLS = (() => {
      const half = [
        { x: 170, y: 90, w: 36, h: 150 },
        { x: 170, y: 360, w: 36, h: 150 },
        { x: 330, y: 265, w: 100, h: 70 },
      ];
      const out = [];
      for (const b of half) {
        out.push(b);
        out.push({ x: AW - b.x - b.w, y: b.y, w: b.w, h: b.h });
      }
      out.push({ x: 478, y: 70, w: 44, h: 120 });
      out.push({ x: 478, y: 410, w: 44, h: 120 });
      return out;
    })();

    const KEYS = [
      null,
      { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', f: 'KeyF' },
      { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', f: 'Enter' },
    ];
    const held = new Set();
    const fireLatch = [false, false, false];

    // ---- Layout: logical arena projected to any viewport ----
    const L = { s: 1, ox: 0, oy: 0, aw: AW, ah: AH, strip: 18, top: 60, bottom: 30, ui: 1 };
    function layout() {
      L.ui = clamp(Math.min(W / 1000, H / 700), 0.72, 1.25);
      L.top = 60;
      L.bottom = Math.round(clamp(28 * L.ui, 24, 32));
      L.strip = Math.round(clamp(Math.min(W, H) * 0.03, 14, 24));
      const availW = Math.max(100, W - 24);
      const availH = Math.max(80, H - L.top - L.bottom - L.strip * 2 - 10);
      L.s = Math.max(0.1, Math.min(availW / AW, availH / AH));
      L.aw = AW * L.s;
      L.ah = AH * L.s;
      L.ox = (W - L.aw) / 2;
      L.oy = L.top + L.strip + 4 + Math.max(0, (availH - L.ah) / 2);
    }
    const AX = (x) => L.ox + x * L.s;
    const AY = (y) => L.oy + y * L.s;
    const fs = (px) => Math.max(11, Math.round(px * L.ui));

    // ---- Film grain patterns (procedural) ----
    const grain = [];
    for (let i = 0; i < 4; i++) {
      const g = document.createElement('canvas');
      g.width = 128;
      g.height = 128;
      const gx = g.getContext('2d');
      if (!gx) break;
      const img = gx.createImageData(128, 128);
      for (let p = 0; p < 128 * 128; p++) {
        const v = (Math.random() * 255) | 0;
        img.data[p * 4] = v;
        img.data[p * 4 + 1] = v;
        img.data[p * 4 + 2] = v;
        img.data[p * 4 + 3] = Math.random() < 0.55 ? 0 : 40 + ((Math.random() * 140) | 0);
      }
      gx.putImageData(img, 0, 0);
      const pat = c.createPattern(g, 'repeat');
      if (pat) grain.push(pat);
    }

    // ---- Audio (bespoke synthesis) ----
    const A = ctx.audio;
    function tone(f, d, type, v, slide) {
      try { A && A.playTone(f, d, type, v, slide); } catch (e) { /* audio optional */ }
    }
    function noise(d, v, hp, lp) {
      try { A && A.playNoise(d, v, hp, lp); } catch (e) { /* audio optional */ }
    }
    let lastEchoShotSfx = 0;
    let lastWallSfx = 0;
    function sfxLiveShot(team) {
      tone(team === 1 ? 640 : 520, 0.07, 'square', 0.08, team === 1 ? 240 : 190);
      noise(0.04, 0.07, 1500, 6000);
    }
    function sfxEchoShot(team) {
      if (S.time - lastEchoShotSfx < 0.06) return;
      lastEchoShotSfx = S.time;
      const f = team === 1 ? 1040 : 900;
      tone(f, 0.14, 'sine', 0.045, f * 1.45);
      tone(f * 1.012, 0.14, 'triangle', 0.025, f * 1.47);
    }
    function sfxWall() {
      if (S.time - lastWallSfx < 0.05) return;
      lastWallSfx = S.time;
      noise(0.03, 0.05, 2500, 8000);
    }
    function sfxCancel() {
      tone(1760, 0.09, 'triangle', 0.1, 2500);
      tone(2640, 0.06, 'sine', 0.06);
    }
    function sfxEchoBurn() {
      noise(0.38, 0.17, 300, 2600);
      tone(420, 0.32, 'sawtooth', 0.06, 70);
    }
    function sfxLiveKill() {
      noise(0.32, 0.3, 120, 4200);
      tone(190, 0.42, 'square', 0.12, 40);
      tone(880, 0.16, 'triangle', 0.11, 1320);
    }
    function sfxFreeze() {
      tone(330, 0.22, 'sine', 0.04, 90);
    }
    function sfxProjector(accent) {
      noise(0.012, accent ? 0.045 : 0.025, 2800, 9000);
      if (accent) tone(95, 0.03, 'square', 0.02);
    }
    function sfxRewindStart(dur) {
      tone(1500, dur, 'sawtooth', 0.03, 160);
      noise(dur, 0.04, 900, 5200);
    }
    function sfxArp(notes, gap, type, vol) {
      notes.forEach((n, i) => ctx.setTimeout(() => tone(n, 0.22, type, vol), i * gap));
    }

    // ---- State ----
    let S = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let cardShown = false;

    function newStats() {
      return { liveKills: 0, echoKills: 0, clutch: 0, echoLost: 0, cancels: 0, shots: 0 };
    }

    function resetMatch() {
      held.clear();
      fireLatch[1] = fireLatch[2] = false;
      const prevTime = S ? S.time : 0;
      S = {
        time: prevTime,
        phase: 'rewind',
        phaseT: 0,
        phaseDur: 1,
        round: 0,
        score: [0, 0, 0],
        stats: [null, newStats(), newStats()],
        recs: [null, [], []],
        dropped: [0, 0, 0],
        pendingDrop: [],
        recCur: [null, new Uint8Array(ROUND_TICKS), new Uint8Array(ROUND_TICKS)],
        units: [],
        live: [null, null, null],
        bullets: [],
        snaps: [],
        prevSnaps: [],
        tick: 0,
        acc: 0,
        hitStop: 0,
        shake: 0,
        leak: 0,
        film: 0,
        clickAcc: 0,
        clickN: 0,
        liveKilledBy: [null, null, null],
        lastKillT: [0, -9, -9],
        history: [],
        matchWinner: 0,
        winner: 0,
        sparks: [],
        burns: [],
        rings: [],
        flashes: [],
        callouts: [],
        banner: null,
        cardT: 0,
        cardMax: 3.5,
      };
      if (!cardShown) {
        cardShown = true;
        S.cardT = S.cardMax;
      }
      ctx.reportState('playing');
      ctx.reportScore(0);
      startRound(1);
    }

    function updateHud() {
      if (!S) return;
      const k = S.recs[1].length;
      ctx.setHudInfo(`P1 ${S.score[1]} : ${S.score[2]} P2 · 第${S.round}局 · 残影×${k} (先得${getTargetScore()}分)`);
    }

    function makeUnit(team, rec) {
      const sp = SPAWN[team];
      const u = {
        team,
        echo: !!rec,
        rec: rec || null,
        label: rec ? 'R' + rec.round : TEAM[team].name,
        x: sp.x,
        y: sp.y,
        fx: sp.fx,
        fy: sp.fy,
        cd: 0,
        alive: true,
        frozen: false,
        moving: false,
        flick: Math.random() * 10,
        muzzle: 0,
        path: null,
      };
      if (rec) u.path = precomputePath(team, rec.inputs);
      return u;
    }

    // ---- Deterministic kinematics (shared by live, echo and preview) ----
    function wallAt(x, y) {
      for (let i = 0; i < WALLS.length; i++) {
        const w = WALLS[i];
        if (x + HALF > w.x && x - HALF < w.x + w.w && y + HALF > w.y && y - HALF < w.y + w.h) return w;
      }
      return null;
    }
    function pointInWall(x, y) {
      for (let i = 0; i < WALLS.length; i++) {
        const w = WALLS[i];
        if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return true;
      }
      return false;
    }
    function stepUnit(u, mask) {
      const dx = (mask & 8 ? 1 : 0) - (mask & 4 ? 1 : 0);
      const dy = (mask & 2 ? 1 : 0) - (mask & 1 ? 1 : 0);
      u.moving = false;
      if (dx !== 0 || dy !== 0) {
        const n = dx !== 0 && dy !== 0 ? Math.SQRT1_2 : 1;
        u.fx = dx * n;
        u.fy = dy * n;
        if (dx !== 0) {
          let nx = clamp(u.x + dx * n * SPEED, HALF, AW - HALF);
          const w = wallAt(nx, u.y);
          if (w) nx = dx > 0 ? w.x - HALF : w.x + w.w + HALF;
          u.x = nx;
        }
        if (dy !== 0) {
          let ny = clamp(u.y + dy * n * SPEED, HALF, AH - HALF);
          const w = wallAt(u.x, ny);
          if (w) ny = dy > 0 ? w.y - HALF : w.y + w.h + HALF;
          u.y = ny;
        }
        u.moving = true;
      }
      if (u.cd > 0) u.cd -= 1;
      if ((mask & 16) && u.cd <= 0) {
        u.cd = COOLDOWN_TICKS;
        return true;
      }
      return false;
    }
    function precomputePath(team, inputs) {
      const sp = SPAWN[team];
      const d = { x: sp.x, y: sp.y, fx: sp.fx, fy: sp.fy, cd: 0, moving: false };
      const n = inputs.length;
      const pts = new Float32Array((n + 1) * 2);
      pts[0] = d.x;
      pts[1] = d.y;
      const fires = [];
      for (let t = 0; t < n; t++) {
        if (stepUnit(d, inputs[t])) fires.push({ t, x: d.x, y: d.y, fx: d.fx, fy: d.fy });
        pts[(t + 1) * 2] = d.x;
        pts[(t + 1) * 2 + 1] = d.y;
      }
      return { n: n + 1, pts, fires };
    }

    function sampleInput(team) {
      const k = KEYS[team];
      let m = 0;
      if (held.has(k.u)) m |= 1;
      if (held.has(k.d)) m |= 2;
      if (held.has(k.l)) m |= 4;
      if (held.has(k.r)) m |= 8;
      if (held.has(k.f) || fireLatch[team]) m |= 16;
      fireLatch[team] = false;
      return m;
    }

    // ---- Round flow ----
    function startRound(n) {
      S.round = n;
      S.phase = 'rewind';
      S.phaseT = 0;
      S.phaseDur = n === 1 ? 0.7 : 1.2;
      S.prevSnaps = S.snaps;
      S.snaps = [];
      S.bullets = [];
      S.tick = 0;
      S.acc = 0;
      S.hitStop = 0;
      S.recCur = [null, new Uint8Array(ROUND_TICKS), new Uint8Array(ROUND_TICKS)];
      S.liveKilledBy = [null, null, null];
      S.units = [];
      S.live = [null, makeUnit(1, null), makeUnit(2, null)];
      for (const team of [1, 2]) {
        for (const rec of S.recs[team]) S.units.push(makeUnit(team, rec));
      }
      S.units.push(S.live[1], S.live[2]);
      sfxRewindStart(S.phaseDur);
      updateHud();
    }

    function enterReady() {
      S.phase = 'ready';
      S.phaseT = 0;
      S.phaseDur = S.round === 1 ? 1.7 : 1.25;
      const k = S.recs[1].length;
      const sub = S.round === 1
        ? '● 录制中 —— 这一局的走位与开火，下一局会变成你的残影'
        : '虚线 = 残影接下来的路线 · 它们只会盲目照做';
      setBanner(`第${S.round}局 · 你有 ${k} 个残影`, sub, PAL.ink, S.phaseDur + 0.2);
      if (k > 0) {
        addCallout(`残影 ×${k}`, SPAWN[1].x + 70, SPAWN[1].y - 60, TEAM[1].color, 1.6, 26);
        addCallout(`残影 ×${k}`, SPAWN[2].x - 70, SPAWN[2].y - 60, TEAM[2].color, 1.6, 26);
      }
      if (S.pendingDrop.length) {
        addCallout(`✂ R${S.pendingDrop[0]} 胶片已剪掉 (最多保留${MAX_ECHO}段)`, AW / 2, AH - 70, PAL.amber, 2.0, 20);
        S.pendingDrop = [];
      }
      tone(660, 0.1, 'sine', 0.1);
    }

    function enterFight() {
      S.phase = 'fight';
      S.phaseT = 0;
      S.acc = 0;
      fireLatch[1] = fireLatch[2] = false;
      setBanner('开拍!', S.round === 1 ? '● REC' : `${S.recs[1].length} 段录像同步回放`, PAL.amber, 0.7);
      tone(990, 0.18, 'square', 0.08, 1320);
      noise(0.06, 0.1, 2000, 8000);
    }

    function countAlive(team) {
      let n = 0;
      for (const u of S.units) if (u.team === team && u.alive) n++;
      return n;
    }

    function endRound(reason) {
      S.phase = 'roundEnd';
      S.phaseT = 0;
      S.phaseDur = 2.3;
      const len = S.tick;
      const dropped = [];
      for (const team of [1, 2]) {
        S.recs[team].push({ round: S.round, inputs: S.recCur[team].slice(0, Math.max(1, len)) });
        while (S.recs[team].length > MAX_ECHO) {
          const old = S.recs[team].shift();
          S.dropped[team] += 1;
          if (team === 1) dropped.push(old.round);
        }
      }
      S.pendingDrop = dropped;

      const alive = [0, countAlive(1), countAlive(2)];
      let winner = 0;
      let title = '';
      let sub = '';
      let viaEcho = false;
      if (reason === 'kill') {
        const d1 = !S.live[1].alive;
        const d2 = !S.live[2].alive;
        if (d1 && d2) {
          title = '同归于尽!';
          sub = '双方真身同一帧倒下 · 本局平局';
        } else {
          winner = d1 ? 2 : 1;
          const loser = 3 - winner;
          if (S.liveKilledBy[loser] === 'echo') {
            viaEcho = true;
            S.stats[winner].clutch += 1;
            title = `${TEAM[winner].name} 的残影 击毙真身!`;
            sub = '过去的你立功了 —— 这一局也会被录成新残影';
          } else {
            title = `${TEAM[winner].name} 击毙真身!`;
            sub = `存活单位 ${alive[1]} : ${alive[2]}`;
          }
        }
      } else {
        addCallout('时间到!', AW / 2, AH / 2 - 120, PAL.amber, 1.2, 34);
        if (alive[1] !== alive[2]) {
          winner = alive[1] > alive[2] ? 1 : 2;
          title = `时间到 · ${TEAM[winner].name} 兵力占优`;
        } else {
          title = '时间到 · 平局';
        }
        sub = `存活单位 ${alive[1]} : ${alive[2]}`;
      }
      S.history.push({ w: winner, echo: viaEcho });
      if (winner) {
        S.score[winner] += 1;
        ctx.reportScore(Math.max(S.score[1], S.score[2]));
        sfxArp(winner === 1 ? [523, 659, 784] : [494, 622, 740], 90, 'triangle', 0.13);
      } else {
        sfxArp([392, 370], 140, 'sine', 0.1);
      }
      setBanner(title, sub, winner ? TEAM[winner].color : PAL.ink, S.phaseDur);
      updateHud();
    }

    function afterRoundEnd() {
      const T = getTargetScore();
      if (S.score[1] >= T || S.score[2] >= T) {
        S.phase = 'matchover';
        S.phaseT = 0;
        S.winner = S.score[1] > S.score[2] ? 1 : S.score[2] > S.score[1] ? 2 : 0;
        S.banner = null;
        ctx.reportState('won');
        updateHud();
        sfxArp([523, 659, 784, 1047, 1319], 110, 'triangle', 0.15);
        ctx.setTimeout(() => noise(0.5, 0.08, 1500, 9000), 560);
      } else {
        startRound(S.round + 1);
      }
    }

    // ---- Fixed-step simulation tick ----
    function spawnBullet(u) {
      const bx = u.x + u.fx * 16;
      const by = u.y + u.fy * 16;
      S.bullets.push({
        team: u.team,
        echo: u.echo,
        x: bx,
        y: by,
        vx: u.fx * BULLET_SPEED,
        vy: u.fy * BULLET_SPEED,
        alive: true,
      });
      u.muzzle = 0.07;
      if (u.echo) sfxEchoShot(u.team);
      else {
        sfxLiveShot(u.team);
        S.stats[u.team].shots += 1;
      }
    }

    function simTick() {
      const t = S.tick;
      const m1 = sampleInput(1);
      const m2 = sampleInput(2);
      S.recCur[1][t] = m1;
      S.recCur[2][t] = m2;

      for (const u of S.units) {
        if (!u.alive) continue;
        let mask = 0;
        if (!u.echo) mask = u.team === 1 ? m1 : m2;
        else if (t < u.rec.inputs.length) mask = u.rec.inputs[t];
        else {
          mask = 0;
          if (!u.frozen) {
            u.frozen = true;
            addCallout('定格', u.x, u.y - 30, PAL.grey, 0.9, 15);
            sfxFreeze();
          }
        }
        if (stepUnit(u, mask)) spawnBullet(u);
      }

      // Bullets: 2 sub-steps to avoid tunnelling
      const victims = [];
      const bl = S.bullets;
      for (let sub = 0; sub < 2; sub++) {
        for (const b of bl) {
          if (!b.alive) continue;
          b.x += b.vx * 0.5;
          b.y += b.vy * 0.5;
          if (b.x < 0 || b.x > AW || b.y < 0 || b.y > AH || pointInWall(b.x, b.y)) {
            b.alive = false;
            spawnSparks(clamp(b.x, 0, AW), clamp(b.y, 0, AH), 6, TEAM[b.team].color, 160);
            sfxWall();
          }
        }
        for (let i = 0; i < bl.length; i++) {
          const a = bl[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < bl.length; j++) {
            const b = bl[j];
            if (!b.alive || b.team === a.team) continue;
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            if (dx * dx + dy * dy < CANCEL_R * CANCEL_R) {
              a.alive = false;
              b.alive = false;
              S.stats[a.team].cancels += 1;
              S.stats[b.team].cancels += 1;
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2;
              spawnSparks(mx, my, 14, '#ffffff', 220);
              S.rings.push({ x: mx, y: my, r: 4, max: 34, life: 0.3, maxLife: 0.3, color: '255,255,255' });
              addCallout('对消!', mx, my - 22, PAL.ink, 0.8, 18);
              sfxCancel();
              break;
            }
          }
        }
        for (const b of bl) {
          if (!b.alive) continue;
          for (const u of S.units) {
            if (!u.alive || u.team === b.team) continue;
            const dx = u.x - b.x;
            const dy = u.y - b.y;
            if (dx * dx + dy * dy < HIT_R * HIT_R) {
              b.alive = false;
              u.alive = false;
              victims.push({ u, b });
              break;
            }
          }
        }
      }
      S.bullets = bl.filter((b) => b.alive);
      for (const v of victims) onKill(v.u, v.b);

      S.tick += 1;
      if (S.tick % 2 === 0) takeSnapshot();

      const d1 = !S.live[1].alive;
      const d2 = !S.live[2].alive;
      if (d1 || d2) endRound('kill');
      else if (S.tick >= ROUND_TICKS) endRound('time');
    }

    function takeSnapshot() {
      const u = [];
      for (const k of S.units) if (k.alive) u.push(k.x, k.y, k.team, k.echo ? 1 : 0);
      const b = [];
      for (const k of S.bullets) b.push(k.x, k.y, k.team);
      S.snaps.push({ u, b });
    }

    function onKill(victim, b) {
      const kt = b.team;
      const st = S.stats[kt];
      if (b.echo) st.echoKills += 1;
      else st.liveKills += 1;
      const col = TEAM[kt].color;
      if (victim.echo) {
        S.stats[victim.team].echoLost += 1;
        S.burns.push({ x: victim.x, y: victim.y, team: victim.team, t: 0, max: 0.75, seed: Math.random() * 10 });
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * TAU;
          const sp = 30 + Math.random() * 90;
          S.sparks.push({ x: victim.x, y: victim.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, life: 0.5 + Math.random() * 0.5, maxLife: 1, color: Math.random() < 0.5 ? PAL.burn : PAL.amber, len: 3, ember: true });
        }
        addCallout(b.echo ? '残影对决!' : '烧毁残影!', victim.x, victim.y - 34, col, 1.0, 20);
        addCallout(`${victim.label} 烧毁`, victim.x, victim.y + 30, PAL.grey, 0.9, 13);
        S.hitStop = Math.max(S.hitStop, 0.08);
        S.shake = Math.max(S.shake, 6);
        S.leak = Math.max(S.leak, 0.4);
        sfxEchoBurn();
      } else {
        S.liveKilledBy[victim.team] = b.echo ? 'echo' : 'live';
        victim.deadAt = { x: victim.x, y: victim.y };
        spawnSparks(victim.x, victim.y, 34, TEAM[victim.team].color, 340);
        spawnSparks(victim.x, victim.y, 18, '#ffffff', 260);
        S.rings.push({ x: victim.x, y: victim.y, r: 6, max: 110, life: 0.5, maxLife: 0.5, color: TEAM[victim.team].rgb });
        addCallout(b.echo ? '残影击杀!!' : '击毙!', victim.x, victim.y - 40, col, 1.4, b.echo ? 34 : 30);
        S.hitStop = Math.max(S.hitStop, 0.12);
        S.shake = Math.max(S.shake, 14);
        S.leak = 1;
        sfxLiveKill();
      }
      if (S.time - S.lastKillT[kt] < 0.7) addCallout('双杀!', victim.x, victim.y - 66, PAL.amber, 1.0, 26);
      S.lastKillT[kt] = S.time;
    }

    // ---- FX helpers ----
    function spawnSparks(x, y, n, color, speed) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.18 + Math.random() * 0.3, maxLife: 0.48, color, len: 4 + Math.random() * 8, ember: false });
      }
      if (S.sparks.length > 500) S.sparks.splice(0, S.sparks.length - 500);
    }
    function addCallout(text, x, y, color, dur, size) {
      S.callouts.push({ text, x, y, color, life: dur, maxLife: dur, size: size || 22 });
      if (S.callouts.length > 14) S.callouts.shift();
    }
    function setBanner(title, sub, color, dur) {
      S.banner = { title, sub, color, life: dur, maxLife: dur };
    }

    function updateFx(dt) {
      for (const p of S.sparks) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const drag = p.ember ? 0.97 : 0.9;
        p.vx *= Math.pow(drag, dt * 60);
        p.vy *= Math.pow(drag, dt * 60);
        if (p.ember) p.vy -= 40 * dt;
        p.life -= dt;
      }
      S.sparks = S.sparks.filter((p) => p.life > 0);
      for (const b of S.burns) b.t += dt;
      S.burns = S.burns.filter((b) => b.t < b.max);
      for (const r of S.rings) {
        r.life -= dt;
        r.r = lerp(r.r, r.max, Math.min(1, dt * 12));
      }
      S.rings = S.rings.filter((r) => r.life > 0);
      for (const co of S.callouts) co.life -= dt;
      S.callouts = S.callouts.filter((co) => co.life > 0);
      for (const u of S.units) if (u.muzzle > 0) u.muzzle -= dt;
    }

    // ---- Update ----
    function update(dtRaw) {
      const dt = Math.min(0.05, Math.max(0, dtRaw || 0));
      S.time += dt;
      if (S.cardT > 0) S.cardT -= dt;
      if (S.banner) {
        S.banner.life -= dt;
        if (S.banner.life <= 0) S.banner = null;
      }
      S.shake = Math.max(0, S.shake - dt * 45);
      S.leak = Math.max(0, S.leak - dt * 1.6);
      let fxDt = dt;
      if (S.hitStop > 0) {
        S.hitStop -= dt;
        fxDt = dt * 0.15;
      }
      updateFx(fxDt);
      const filmSpeed = S.phase === 'rewind' ? -1100 : S.phase === 'fight' ? 70 : 22;
      S.film += dt * filmSpeed;

      switch (S.phase) {
        case 'rewind':
          S.phaseT += dt;
          S.clickAcc += dt;
          if (S.clickAcc >= 0.045) {
            S.clickAcc = 0;
            sfxProjector(false);
          }
          if (S.phaseT >= S.phaseDur) enterReady();
          break;
        case 'ready':
          S.phaseT += dt;
          if (S.phaseT >= S.phaseDur) enterFight();
          break;
        case 'fight':
          S.phaseT += dt;
          if (S.hitStop <= 0) {
            S.acc += dt;
            let guard = 0;
            while (S.acc >= TICK && S.phase === 'fight' && guard < 6) {
              S.acc -= TICK;
              guard += 1;
              simTick();
              if (S.hitStop > 0) {
                S.acc = 0;
                break;
              }
            }
          }
          S.clickAcc += dt;
          if (S.clickAcc >= 0.125) {
            S.clickAcc = 0;
            S.clickN += 1;
            sfxProjector(S.clickN % 4 === 0);
          }
          break;
        case 'roundEnd':
          S.phaseT += dt;
          if (S.phaseT >= S.phaseDur) afterRoundEnd();
          break;
        case 'matchover':
          S.phaseT += dt;
          break;
        default:
          break;
      }
    }

    // ---- Drawing helpers ----
    function rr(x, y, w, h, r) {
      const rad = Math.max(0, Math.min(r, w / 2, h / 2));
      c.beginPath();
      c.moveTo(x + rad, y);
      c.lineTo(x + w - rad, y);
      c.quadraticCurveTo(x + w, y, x + w, y + rad);
      c.lineTo(x + w, y + h - rad);
      c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      c.lineTo(x + rad, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - rad);
      c.lineTo(x, y + rad);
      c.quadraticCurveTo(x, y, x + rad, y);
      c.closePath();
    }
    function strokeText(text, x, y, fill, lw) {
      c.lineJoin = 'round';
      c.lineWidth = lw;
      c.strokeStyle = 'rgba(0,0,0,0.85)';
      c.strokeText(text, x, y);
      c.fillStyle = fill;
      c.fillText(text, x, y);
    }

    function drawBackdrop() {
      c.fillStyle = PAL.bg;
      c.fillRect(0, 0, W, H);
    }

    function drawFilmStrip(y, h, isTop) {
      c.fillStyle = '#050506';
      c.fillRect(0, y, W, h);
      const holeW = h * 0.62;
      const holeH = h * 0.42;
      const gap = h * 1.15;
      const scroll = S.film * L.s;
      const off = ((scroll % gap) + gap) % gap;
      const hy = isTop ? y + h * 0.12 : y + h - h * 0.12 - holeH;
      c.fillStyle = '#2b2925';
      for (let x = -gap + off; x < W + gap; x += gap) {
        rr(x, hy, holeW, holeH, 2);
        c.fill();
      }
      const codeGap = gap * 8;
      const offc = ((scroll % codeGap) + codeGap) % codeGap;
      const base = Math.floor(scroll / codeGap);
      c.fillStyle = 'rgba(251,191,36,0.4)';
      c.font = `700 ${Math.max(7, Math.round(h * 0.3))}px ${MONO}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const ty = isTop ? y + h * 0.8 : y + h * 0.22;
      let i = 0;
      for (let x = -codeGap + offc; x < W + codeGap; x += codeGap, i++) {
        const idx = ((i - base) % 1000 + 1000) % 1000;
        c.fillText(`ECHO-400 ▸ ${String(idx).padStart(3, '0')}A`, x + gap * 0.3, ty);
      }
    }

    function drawArena() {
      const x0 = L.ox;
      const y0 = L.oy;
      c.save();
      rr(x0, y0, L.aw, L.ah, 4);
      c.clip();
      c.fillStyle = PAL.floor;
      c.fillRect(x0, y0, L.aw, L.ah);
      // easel grid
      c.strokeStyle = 'rgba(255,255,255,0.028)';
      c.lineWidth = 1;
      c.beginPath();
      for (let gx = 50; gx < AW; gx += 50) {
        c.moveTo(AX(gx), y0);
        c.lineTo(AX(gx), y0 + L.ah);
      }
      for (let gy = 50; gy < AH; gy += 50) {
        c.moveTo(x0, AY(gy));
        c.lineTo(x0 + L.aw, AY(gy));
      }
      c.stroke();
      // centre line
      c.setLineDash([8 * L.s, 10 * L.s]);
      c.strokeStyle = 'rgba(255,255,255,0.07)';
      c.beginPath();
      c.moveTo(AX(500), y0);
      c.lineTo(AX(500), y0 + L.ah);
      c.stroke();
      c.setLineDash([]);
      // team halves tint
      const g1 = c.createLinearGradient(x0, 0, x0 + L.aw, 0);
      g1.addColorStop(0, 'rgba(34,211,238,0.05)');
      g1.addColorStop(0.5, 'rgba(0,0,0,0)');
      g1.addColorStop(1, 'rgba(240,171,252,0.05)');
      c.fillStyle = g1;
      c.fillRect(x0, y0, L.aw, L.ah);
      // spawn pads
      for (const team of [1, 2]) {
        const sp = SPAWN[team];
        c.strokeStyle = `rgba(${TEAM[team].rgb},0.28)`;
        c.lineWidth = 1.5;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.arc(AX(sp.x), AY(sp.y), 26 * L.s, 0, TAU);
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = `rgba(${TEAM[team].rgb},0.35)`;
        c.font = `700 ${Math.max(9, Math.round(10 * L.s))}px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`${TEAM[team].name} START`, AX(sp.x), AY(sp.y + 40));
      }
      // cover blocks
      for (const w of WALLS) {
        const x = AX(w.x);
        const y = AY(w.y);
        const ww = w.w * L.s;
        const hh = w.h * L.s;
        c.fillStyle = 'rgba(0,0,0,0.55)';
        c.fillRect(x + 5 * L.s, y + 6 * L.s, ww, hh);
        c.fillStyle = '#18181d';
        c.fillRect(x, y, ww, hh);
        c.save();
        c.beginPath();
        c.rect(x, y, ww, hh);
        c.clip();
        c.strokeStyle = 'rgba(255,240,220,0.045)';
        c.lineWidth = 1;
        c.beginPath();
        const step = 9 * L.s;
        for (let k = -hh; k < ww; k += step) {
          c.moveTo(x + k, y + hh);
          c.lineTo(x + k + hh, y);
        }
        c.stroke();
        c.restore();
        c.strokeStyle = 'rgba(255,236,210,0.22)';
        c.lineWidth = 1.2;
        c.strokeRect(x + 0.5, y + 0.5, ww - 1, hh - 1);
        c.fillStyle = 'rgba(255,236,210,0.16)';
        c.fillRect(x, y, ww, Math.max(1.5, 2 * L.s));
      }
      c.restore();
    }

    function drawPreviews(alpha) {
      if (alpha <= 0.01) return;
      const labelSpots = [];
      c.save();
      c.lineCap = 'round';
      for (const u of S.units) {
        if (!u.echo || !u.alive || !u.path) continue;
        const P = u.path;
        const start = Math.min(S.tick, P.n - 1);
        const end = Math.min(P.n - 1, start + PREVIEW_TICKS);
        const rgb = TEAM[u.team].rgb;
        c.lineWidth = Math.max(1.5, 2.2 * L.s);
        c.setLineDash([5 * L.s, 5 * L.s]);
        for (let k = start; k < end; k += 12) {
          const k2 = Math.min(end, k + 12);
          const a = alpha * 0.85 * (1 - (k - start) / PREVIEW_TICKS);
          c.strokeStyle = `rgba(${rgb},${a.toFixed(3)})`;
          c.beginPath();
          c.moveTo(AX(P.pts[k * 2]), AY(P.pts[k * 2 + 1]));
          for (let q = k + 1; q <= k2; q++) c.lineTo(AX(P.pts[q * 2]), AY(P.pts[q * 2 + 1]));
          c.stroke();
        }
        c.setLineDash([]);
        // fire markers
        for (const f of P.fires) {
          if (f.t < start || f.t >= end) continue;
          const a = alpha * (1 - (f.t - start) / PREVIEW_TICKS);
          const fx = AX(f.x);
          const fy = AY(f.y);
          c.strokeStyle = `rgba(255,255,255,${(a * 0.8).toFixed(3)})`;
          c.lineWidth = Math.max(1.5, 2 * L.s);
          c.beginPath();
          c.moveTo(fx, fy);
          c.lineTo(fx + f.fx * 22 * L.s, fy + f.fy * 22 * L.s);
          c.stroke();
          c.fillStyle = `rgba(${rgb},${a.toFixed(3)})`;
          c.beginPath();
          c.arc(fx + f.fx * 22 * L.s, fy + f.fy * 22 * L.s, 2.5 * L.s + 1, 0, TAU);
          c.fill();
        }
        // end label
        let ex = AX(P.pts[end * 2]);
        let ey = AY(P.pts[end * 2 + 1]) - 16 * L.s;
        for (let it = 0; it < 6; it++) {
          const hit = labelSpots.some((sp) => Math.abs(sp.x - ex) < 26 && Math.abs(sp.y - ey) < 13);
          if (!hit) break;
          ey -= 13;
        }
        labelSpots.push({ x: ex, y: ey });
        c.font = `800 ${fs(11)}px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.globalAlpha = alpha;
        strokeText(u.label + ' ▸', ex, ey, `rgb(${rgb})`, 3);
        c.globalAlpha = 1;
      }
      c.restore();
    }

    function drawBullets() {
      for (const b of S.bullets) {
        const x = AX(b.x);
        const y = AY(b.y);
        const tx = AX(b.x - b.vx * 2.2);
        const ty = AY(b.y - b.vy * 2.2);
        const rgb = TEAM[b.team].rgb;
        if (!b.echo) {
          c.strokeStyle = `rgba(${rgb},0.85)`;
          c.lineWidth = Math.max(2, 3.5 * L.s);
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(tx, ty);
          c.lineTo(x, y);
          c.stroke();
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(x, y, Math.max(2, 3.6 * L.s), 0, TAU);
          c.fill();
        } else {
          c.save();
          c.globalCompositeOperation = 'lighter';
          const o = 1.6 * L.s + 0.5;
          c.lineWidth = Math.max(1.5, 3 * L.s);
          c.lineCap = 'round';
          c.strokeStyle = 'rgba(255,60,80,0.4)';
          c.beginPath();
          c.moveTo(tx - o, ty);
          c.lineTo(x - o, y);
          c.stroke();
          c.strokeStyle = 'rgba(60,140,255,0.4)';
          c.beginPath();
          c.moveTo(tx + o, ty);
          c.lineTo(x + o, y);
          c.stroke();
          c.strokeStyle = `rgba(${rgb},0.6)`;
          c.beginPath();
          c.moveTo(tx, ty);
          c.lineTo(x, y);
          c.stroke();
          c.fillStyle = `rgba(${rgb},0.9)`;
          c.beginPath();
          c.arc(x, y, Math.max(2, 3.2 * L.s), 0, TAU);
          c.fill();
          c.restore();
        }
      }
    }

    function drawUnits(showLabels) {
      const spots = [];
      // echoes first, live on top
      for (const pass of [true, false]) {
        for (const u of S.units) {
          if (u.echo !== pass) continue;
          if (!u.alive) {
            if (!u.echo && u.deadAt) drawDeadLive(u);
            continue;
          }
          if (u.echo) drawEcho(u, showLabels, spots);
          else drawLive(u);
        }
      }
    }

    function drawLive(u) {
      const keyPfx = u.team === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', u.x, 6.8, 200) : u.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', u.y, 6.8, 200) : u.y;
      const x = AX(vx);
      const y = AY(vy);
      const r = UNIT_R * L.s;
      const T = TEAM[u.team];
      const pulse = 0.85 + 0.15 * Math.sin(S.time * 6 + u.team);
      const g = c.createRadialGradient(x, y, r * 0.4, x, y, r * 2.8);
      g.addColorStop(0, `rgba(${T.rgb},${(0.42 * pulse).toFixed(3)})`);
      g.addColorStop(1, `rgba(${T.rgb},0)`);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r * 2.8, 0, TAU);
      c.fill();
      // barrel
      c.strokeStyle = T.color;
      c.lineWidth = Math.max(3, 5 * L.s);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + u.fx * r * 1.65, y + u.fy * r * 1.65);
      c.stroke();
      if (u.muzzle > 0) {
        c.fillStyle = `rgba(255,255,255,${clamp(u.muzzle / 0.07, 0, 1).toFixed(3)})`;
        c.beginPath();
        c.arc(x + u.fx * r * 1.9, y + u.fy * r * 1.9, r * 0.6, 0, TAU);
        c.fill();
      }
      c.fillStyle = T.color;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      c.fillStyle = PAL.bg;
      c.beginPath();
      c.arc(x, y, r * 0.58, 0, TAU);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(x, y, r * 0.3, 0, TAU);
      c.fill();
      // tag
      c.font = `900 ${fs(12)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      strokeText(T.name, x, y - r - 11 * L.s - 4, '#ffffff', 3);
      if (S.phase === 'fight' && Math.sin(S.time * 8) > 0) {
        c.fillStyle = PAL.red;
        c.beginPath();
        c.arc(x + r + 3, y - r - 3, Math.max(2.5, 3 * L.s), 0, TAU);
        c.fill();
      }
    }

    function drawDeadLive(u) {
      const x = AX(u.deadAt.x);
      const y = AY(u.deadAt.y);
      const r = UNIT_R * L.s;
      c.strokeStyle = `rgba(${TEAM[u.team].rgb},0.7)`;
      c.lineWidth = Math.max(2, 3 * L.s);
      c.beginPath();
      c.moveTo(x - r, y - r);
      c.lineTo(x + r, y + r);
      c.moveTo(x + r, y - r);
      c.lineTo(x - r, y + r);
      c.stroke();
      c.beginPath();
      c.arc(x, y, r * 1.2, 0, TAU);
      c.stroke();
    }

    function drawEcho(u, showLabels, spots) {
      const x = AX(u.x);
      const y = AY(u.y);
      const r = UNIT_R * L.s;
      const T = TEAM[u.team];
      const flick = 0.78 + 0.22 * Math.sin(S.time * 21 + u.flick) * Math.sin(S.time * 7.3 + u.flick * 2);
      const a = u.frozen ? 0.3 : 0.55 * flick;
      const o = u.frozen ? 1 : 2.2 * L.s + 0.6 + (Math.random() < 0.04 ? 3 : 0);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(255,50,70,${(a * 0.55).toFixed(3)})`;
      c.beginPath();
      c.arc(x - o, y, r, 0, TAU);
      c.fill();
      c.fillStyle = `rgba(50,130,255,${(a * 0.55).toFixed(3)})`;
      c.beginPath();
      c.arc(x + o, y + o * 0.3, r, 0, TAU);
      c.fill();
      c.fillStyle = u.frozen ? `rgba(160,160,170,${a.toFixed(3)})` : `rgba(${T.rgb},${a.toFixed(3)})`;
      c.beginPath();
      c.arc(x, y, r * 0.92, 0, TAU);
      c.fill();
      c.strokeStyle = `rgba(${T.rgb},${(a + 0.2).toFixed(3)})`;
      c.lineWidth = Math.max(2, 4 * L.s);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + u.fx * r * 1.55, y + u.fy * r * 1.55);
      c.stroke();
      if (u.muzzle > 0) {
        c.fillStyle = `rgba(${T.rgb},${clamp(u.muzzle / 0.07, 0, 1).toFixed(3)})`;
        c.beginPath();
        c.arc(x + u.fx * r * 1.8, y + u.fy * r * 1.8, r * 0.5, 0, TAU);
        c.fill();
      }
      c.restore();
      // hollow core (negative)
      c.strokeStyle = `rgba(14,14,16,${(0.6 * flick).toFixed(3)})`;
      c.lineWidth = Math.max(1, 2 * L.s);
      c.beginPath();
      c.arc(x, y, r * 0.45, 0, TAU);
      c.stroke();
      if (u.frozen) {
        c.fillStyle = 'rgba(220,220,230,0.7)';
        const bw = 2.5 * L.s + 1;
        c.fillRect(x - bw * 1.6, y - r * 0.4, bw, r * 0.8);
        c.fillRect(x + bw * 0.6, y - r * 0.4, bw, r * 0.8);
      }
      if (!showLabels) return;
      let ly = y - r - 9 * L.s - 2;
      for (let it = 0; it < 6; it++) {
        if (!spots.some((sp) => Math.abs(sp.x - x) < 24 && Math.abs(sp.y - ly) < 12)) break;
        ly -= 12;
      }
      spots.push({ x, y: ly });
      c.font = `800 ${fs(11)}px ${MONO}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = 0.9;
      strokeText(u.label, x, ly, `rgb(${T.rgb})`, 3);
      c.globalAlpha = 0.4;
      c.font = `600 ${Math.max(8, Math.round(8 * L.ui))}px ${MONO}`;
      c.fillStyle = PAL.ink;
      c.fillText(u.frozen ? '定格' : `F${String(S.tick).padStart(3, '0')}`, x, y + r + 8 * L.s + 2);
      c.globalAlpha = 1;
    }

    function drawFx() {
      // burns: film burn-out dissolve
      for (const b of S.burns) {
        const p = clamp(b.t / b.max, 0, 1);
        const x = AX(b.x);
        const y = AY(b.y);
        const r0 = UNIT_R * L.s * (0.8 + p * 2.2);
        const fade = 1 - p;
        // shrinking ghost
        c.fillStyle = `rgba(${TEAM[b.team].rgb},${(0.5 * fade * fade).toFixed(3)})`;
        c.beginPath();
        c.arc(x, y, UNIT_R * L.s * (1 - p * 0.8), 0, TAU);
        c.fill();
        // jagged burn hole
        c.beginPath();
        const N = 20;
        for (let i = 0; i <= N; i++) {
          const ang = (i / N) * TAU;
          const rr0 = r0 * (0.82 + 0.18 * Math.sin(b.seed + i * 2.37 + p * 5));
          const px = x + Math.cos(ang) * rr0;
          const py = y + Math.sin(ang) * rr0;
          if (i === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.closePath();
        const g = c.createRadialGradient(x, y, r0 * 0.3, x, y, r0);
        g.addColorStop(0, `rgba(0,0,0,${(0.85 * fade).toFixed(3)})`);
        g.addColorStop(0.62, `rgba(90,30,5,${(0.8 * fade).toFixed(3)})`);
        g.addColorStop(0.85, `rgba(255,150,50,${fade.toFixed(3)})`);
        g.addColorStop(1, `rgba(255,240,200,${(0.6 * fade).toFixed(3)})`);
        c.fillStyle = g;
        c.fill();
      }
      // rings
      for (const r of S.rings) {
        const a = clamp(r.life / r.maxLife, 0, 1);
        c.strokeStyle = `rgba(${r.color},${(a * 0.8).toFixed(3)})`;
        c.lineWidth = Math.max(1.5, 4 * a * L.s);
        c.beginPath();
        c.arc(AX(r.x), AY(r.y), r.r * L.s, 0, TAU);
        c.stroke();
      }
      // sparks
      c.lineCap = 'round';
      for (const p of S.sparks) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        const x = AX(p.x);
        const y = AY(p.y);
        if (p.ember) {
          c.fillStyle = p.color;
          c.globalAlpha = a;
          c.fillRect(x - 1, y - 1, 2.4, 2.4);
          c.globalAlpha = 1;
          continue;
        }
        const sp = Math.hypot(p.vx, p.vy) || 1;
        const lx = (p.vx / sp) * p.len * L.s;
        const ly = (p.vy / sp) * p.len * L.s;
        c.strokeStyle = p.color;
        c.globalAlpha = a;
        c.lineWidth = Math.max(1, 2 * L.s);
        c.beginPath();
        c.moveTo(x - lx, y - ly);
        c.lineTo(x, y);
        c.stroke();
        c.globalAlpha = 1;
      }
      // callouts
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (const co of S.callouts) {
        const p = 1 - co.life / co.maxLife;
        const pop = p < 0.12 ? lerp(1.5, 1, p / 0.12) : 1;
        const a = clamp(co.life / 0.3, 0, 1);
        const size = Math.max(12, co.size * L.ui * pop);
        const x = clamp(AX(co.x), L.ox + 60, L.ox + L.aw - 60);
        const y = AY(co.y) - p * 26 * L.s;
        c.globalAlpha = a;
        c.font = `900 ${Math.round(size)}px ${FONT}`;
        strokeText(co.text, x, y, co.color, Math.max(3, size * 0.18));
        c.globalAlpha = 1;
      }
    }

    function drawRewind() {
      const p = clamp(S.phaseT / Math.max(0.01, S.phaseDur), 0, 1);
      const x0 = L.ox;
      const y0 = L.oy;
      c.save();
      rr(x0, y0, L.aw, L.ah, 4);
      c.clip();
      c.fillStyle = 'rgba(40,26,8,0.32)';
      c.fillRect(x0, y0, L.aw, L.ah);
      const snaps = S.prevSnaps;
      if (snaps.length > 0) {
        const e = p * p * (3 - 2 * p);
        const idx = Math.round((1 - e) * (snaps.length - 1));
        for (let k = 4; k >= 0; k--) {
          const sn = snaps[Math.min(snaps.length - 1, idx + k * 4)];
          const al = k === 0 ? 0.85 : 0.14;
          for (let i = 0; i < sn.u.length; i += 4) {
            const ux = AX(sn.u[i]);
            const uy = AY(sn.u[i + 1]);
            const rgb = TEAM[sn.u[i + 2]].rgb;
            const echo = sn.u[i + 3] === 1;
            c.fillStyle = `rgba(${rgb},${(al * (echo ? 0.5 : 1)).toFixed(3)})`;
            c.beginPath();
            c.arc(ux + (Math.random() - 0.5) * 3, uy, UNIT_R * L.s, 0, TAU);
            c.fill();
            if (k === 0) {
              c.strokeStyle = 'rgba(255,255,255,0.5)';
              c.lineWidth = 1;
              c.stroke();
            }
          }
          if (k === 0) {
            for (let i = 0; i < sn.b.length; i += 3) {
              c.fillStyle = `rgba(${TEAM[sn.b[i + 2]].rgb},0.9)`;
              c.beginPath();
              c.arc(AX(sn.b[i]), AY(sn.b[i + 1]), 3 * L.s + 1, 0, TAU);
              c.fill();
            }
          }
        }
      }
      // tracking bars
      for (let i = 0; i < 3; i++) {
        const by = y0 + ((S.time * 520 * (1 + i * 0.3) + i * L.ah * 0.37) % L.ah);
        const bh = (10 + i * 7) * L.s + 4;
        c.fillStyle = 'rgba(255,255,255,0.07)';
        c.fillRect(x0, by, L.aw, bh);
        c.fillStyle = 'rgba(255,255,255,0.18)';
        for (let k = 0; k < 18; k++) c.fillRect(x0 + Math.random() * L.aw, by + Math.random() * bh, 10 + Math.random() * 40, 1);
      }
      c.restore();
      // labels
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.font = `900 ${fs(20)}px ${MONO}`;
      const blink = Math.sin(S.time * 14) > -0.3;
      if (blink) strokeText('◀◀ REWIND', x0 + 14, y0 + 12, PAL.ink, 4);
      const remain = snaps.length ? (1 - p) * snaps.length * 2 / 60 : 0;
      c.font = `700 ${fs(13)}px ${MONO}`;
      strokeText(`TC 00:${remain.toFixed(2).padStart(5, '0')}`, x0 + 14, y0 + 12 + fs(24), PAL.amber, 3);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `900 ${fs(26)}px ${FONT}`;
      strokeText(S.round === 1 ? '胶片装载中…' : '倒带 · 回到起点', W / 2, L.oy + L.ah * 0.5, 'rgba(245,241,232,0.9)', 5);
    }

    function drawOverlayFilm() {
      // scratches & dust on the arena
      if (Math.random() < 0.35) {
        const n = 1 + ((Math.random() * 2) | 0);
        for (let i = 0; i < n; i++) {
          const sx = L.ox + Math.random() * L.aw;
          c.strokeStyle = `rgba(255,250,235,${(0.04 + Math.random() * 0.08).toFixed(3)})`;
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(sx, L.oy);
          c.lineTo(sx + (Math.random() - 0.5) * 6, L.oy + L.ah);
          c.stroke();
        }
      }
      for (let i = 0; i < 3; i++) {
        if (Math.random() < 0.5) continue;
        c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.5)';
        c.beginPath();
        c.arc(L.ox + Math.random() * L.aw, L.oy + Math.random() * L.ah, 0.6 + Math.random() * 1.4, 0, TAU);
        c.fill();
      }
      // vignette
      const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.5)');
      c.fillStyle = vg;
      c.fillRect(0, 0, W, H);
      // light leaks
      c.save();
      c.globalCompositeOperation = 'lighter';
      const t = S.time;
      const a1 = 0.07 + 0.04 * Math.sin(t * 0.7) + S.leak * 0.22;
      const R = Math.max(W, H) * 0.42;
      const l1x = W * 0.02;
      const l1y = H * (0.3 + 0.12 * Math.sin(t * 0.23));
      const g1 = c.createRadialGradient(l1x, l1y, 0, l1x, l1y, R);
      g1.addColorStop(0, `rgba(255,110,40,${a1.toFixed(3)})`);
      g1.addColorStop(1, 'rgba(255,110,40,0)');
      c.fillStyle = g1;
      c.fillRect(0, 0, W, H);
      const a2 = 0.05 + 0.035 * Math.sin(t * 0.53 + 2) + S.leak * 0.15;
      const l2x = W * 0.98;
      const l2y = H * (0.82 + 0.08 * Math.sin(t * 0.31));
      const g2 = c.createRadialGradient(l2x, l2y, 0, l2x, l2y, R * 0.9);
      g2.addColorStop(0, `rgba(255,50,110,${Math.max(0, a2).toFixed(3)})`);
      g2.addColorStop(1, 'rgba(255,50,110,0)');
      c.fillStyle = g2;
      c.fillRect(0, 0, W, H);
      if (S.leak > 0.02) {
        c.fillStyle = `rgba(255,170,90,${(S.leak * 0.1).toFixed(3)})`;
        c.fillRect(0, 0, W, H);
      }
      c.restore();
      // grain
      if (grain.length) {
        const pat = grain[(Math.random() * grain.length) | 0];
        const rx = Math.random() * 128;
        const ry = Math.random() * 128;
        c.save();
        c.globalAlpha = 0.085;
        c.translate(rx, ry);
        c.fillStyle = pat;
        c.fillRect(-rx, -ry, W, H);
        c.restore();
      }
    }

    function drawHUD() {
      const T = getTargetScore();
      const hudW = Math.max(250, Math.min(540 * L.ui, W - 392));
      const hx = W / 2 - hudW / 2;
      const hy = 6;
      const hh = 46;
      rr(hx, hy, hudW, hh, 10);
      c.fillStyle = 'rgba(8,8,10,0.88)';
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.1)';
      c.lineWidth = 1;
      c.stroke();
      // timer bar
      const frac = S.phase === 'fight' || S.phase === 'roundEnd' ? 1 - S.tick / ROUND_TICKS : 1;
      c.fillStyle = 'rgba(251,191,36,0.75)';
      c.fillRect(hx + 10, hy + hh - 4, (hudW - 20) * clamp(frac, 0, 1), 2);

      c.textBaseline = 'middle';
      for (const team of [1, 2]) {
        const left = team === 1;
        const col = TEAM[team].color;
        const sx = left ? hx + 12 : hx + hudW - 12;
        c.textAlign = left ? 'left' : 'right';
        c.font = `900 ${fs(26)}px ${MONO}`;
        c.fillStyle = col;
        c.fillText(String(S.score[team]), sx, hy + hh / 2 + 1);
        const numW = c.measureText(String(S.score[team])).width + 8;
        const lx = left ? sx + numW : sx - numW;
        c.font = `800 ${fs(11)}px ${FONT}`;
        c.fillStyle = PAL.inkDim;
        c.fillText(TEAM[team].name, lx, hy + 14);
        if (T <= 9) {
          const pr = Math.max(3, 4 * L.ui);
          for (let i = 0; i < T; i++) {
            const px = left ? lx + pr + i * pr * 2.6 : lx - pr - i * pr * 2.6;
            c.beginPath();
            c.arc(px, hy + 31, pr, 0, TAU);
            if (i < S.score[team]) {
              c.fillStyle = col;
              c.fill();
            } else {
              c.strokeStyle = 'rgba(255,255,255,0.3)';
              c.lineWidth = 1;
              c.stroke();
            }
          }
        } else {
          c.font = `700 ${fs(11)}px ${MONO}`;
          c.fillStyle = PAL.inkDim;
          c.fillText(`/ ${T}`, lx, hy + 31);
        }
      }
      // centre: round + timer
      c.textAlign = 'center';
      c.font = `800 ${fs(11)}px ${FONT}`;
      c.fillStyle = PAL.inkDim;
      c.fillText(`第${S.round}局 · 先得${T}分`, W / 2, hy + 13);
      const remain = S.phase === 'fight' || S.phase === 'roundEnd' ? Math.max(0, (ROUND_TICKS - S.tick) / 60) : 12;
      c.font = `900 ${fs(20)}px ${MONO}`;
      c.fillStyle = remain < 3 && S.phase === 'fight' ? PAL.red : PAL.ink;
      c.fillText(remain.toFixed(1).padStart(4, '0'), W / 2, hy + 31);
      if (S.phase === 'fight' && Math.sin(S.time * 7) > -0.2) {
        const tw = c.measureText('00.0').width;
        c.fillStyle = PAL.red;
        c.beginPath();
        c.arc(W / 2 - tw / 2 - 12, hy + 31, 4, 0, TAU);
        c.fill();
        c.font = `800 ${Math.max(8, Math.round(9 * L.ui))}px ${MONO}`;
        c.textAlign = 'left';
        c.fillText('REC', W / 2 + tw / 2 + 6, hy + 31);
      }
      // title on the left if room
      if (hx > 180) {
        c.textAlign = 'left';
        c.font = `900 ${fs(15)}px ${FONT}`;
        c.fillStyle = PAL.ink;
        c.fillText('时光残影', 16, 22);
        c.font = `700 ${Math.max(9, Math.round(10 * L.ui))}px ${MONO}`;
        c.fillStyle = 'rgba(251,191,36,0.7)';
        c.fillText('ECHO CLONES · 回放军团', 16, 41);
      }
    }

    function drawEchoChips() {
      const y = L.oy - L.strip / 2 - 2;
      const h = Math.max(13, L.strip * 0.78);
      c.textBaseline = 'middle';
      for (const team of [1, 2]) {
        const left = team === 1;
        const col = TEAM[team].color;
        let x = left ? L.ox + 4 : L.ox + L.aw - 4;
        const items = [];
        const showUnits = S.phase !== 'rewind' && S.units.length;
        if (showUnits) {
          for (const u of S.units) if (u.echo && u.team === team) items.push({ t: u.label, dead: !u.alive, frozen: u.frozen });
        } else {
          for (const r of S.recs[team]) items.push({ t: 'R' + r.round, dead: false, frozen: false });
        }
        const prefix = items.length ? `${TEAM[team].name} 残影` : `${TEAM[team].name} · 本局录制中`;
        c.font = `800 ${Math.max(9, Math.round(h * 0.62))}px ${FONT}`;
        const pw = c.measureText(prefix).width + 12;
        const drawChip = (text, w, fill, stroke, txtCol, strike) => {
          const cx = left ? x : x - w;
          rr(cx, y - h / 2, w, h, h / 2);
          c.fillStyle = fill;
          c.fill();
          c.strokeStyle = stroke;
          c.lineWidth = 1;
          c.stroke();
          c.fillStyle = txtCol;
          c.textAlign = 'center';
          c.fillText(text, cx + w / 2, y + 0.5);
          if (strike) {
            c.strokeStyle = PAL.burn;
            c.lineWidth = 1.5;
            c.beginPath();
            c.moveTo(cx + 3, y + h * 0.3);
            c.lineTo(cx + w - 3, y - h * 0.3);
            c.stroke();
          }
          x += left ? w + 4 : -(w + 4);
        };
        drawChip(prefix, pw, 'rgba(5,5,6,0.9)', `rgba(${TEAM[team].rgb},0.5)`, col, false);
        c.font = `800 ${Math.max(9, Math.round(h * 0.62))}px ${MONO}`;
        const ordered = left ? items : items.slice().reverse();
        for (const it of ordered) {
          const label = it.frozen && !it.dead ? `${it.t}❚❚` : it.t;
          const w = c.measureText(label).width + 12;
          if (it.dead) drawChip(label, w, 'rgba(30,14,6,0.9)', 'rgba(255,138,61,0.5)', 'rgba(255,190,140,0.5)', true);
          else drawChip(label, w, `rgba(${TEAM[team].rgb},0.18)`, `rgba(${TEAM[team].rgb},0.7)`, it.frozen ? PAL.grey : col, false);
        }
        if (S.dropped[team] > 0) {
          const label = `✂${S.dropped[team]}`;
          const w = c.measureText(label).width + 12;
          drawChip(label, w, 'rgba(5,5,6,0.9)', 'rgba(255,255,255,0.15)', PAL.grey, false);
        }
      }
    }

    function drawBanner() {
      const b = S.banner;
      if (!b || S.phase === 'matchover') return;
      const p = 1 - b.life / b.maxLife;
      const pop = p < 0.1 ? lerp(1.35, 1, p / 0.1) : 1;
      const a = clamp(b.life / 0.3, 0, 1) * clamp(p / 0.05, 0, 1);
      const cy = L.oy + L.ah * 0.4;
      const bandH = 84 * L.ui;
      c.save();
      c.globalAlpha = a;
      const g = c.createLinearGradient(L.ox, 0, L.ox + L.aw, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.2, 'rgba(0,0,0,0.62)');
      g.addColorStop(0.8, 'rgba(0,0,0,0.62)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(L.ox, cy - bandH / 2, L.aw, bandH);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      let size = 34 * L.ui * pop;
      c.font = `900 ${Math.round(size)}px ${FONT}`;
      const tw = c.measureText(b.title).width;
      if (tw > L.aw - 30) {
        size *= (L.aw - 30) / tw;
        c.font = `900 ${Math.round(size)}px ${FONT}`;
      }
      strokeText(b.title, W / 2, cy - 10 * L.ui, b.color, Math.max(4, size * 0.16));
      c.font = `700 ${fs(13)}px ${FONT}`;
      c.fillStyle = PAL.inkDim;
      c.fillText(b.sub, W / 2, cy + 22 * L.ui);
      c.restore();
    }

    function drawCard() {
      if (S.cardT <= 0) return;
      const a = clamp(S.cardT / 0.4, 0, 1) * clamp((S.cardMax - S.cardT) / 0.2, 0, 1);
      const u = L.ui;
      const lines = [
        '① 每局你的操作都会被 ● 录下',
        '② 下一局它变成「残影」和你并肩作战',
        '③ 残影只会盲目照做 —— 会撞上新子弹!',
        '④ 击毙敌方真身得分 · 超时比存活数',
      ];
      const fsz = fs(13);
      c.font = `700 ${fsz}px ${FONT}`;
      let tw = 0;
      for (const ln of lines) tw = Math.max(tw, c.measureText(ln).width);
      const diagW = 112 * u;
      const cw = Math.min(W - 24, diagW + tw + 48);
      const ch = fsz * 1.6 * lines.length + 52 * u;
      const cx = W / 2 - cw / 2;
      const cy = Math.min(H - L.bottom - ch - 8, L.oy + L.ah * 0.58);
      c.save();
      c.globalAlpha = a;
      rr(cx, cy, cw, ch, 12);
      c.fillStyle = 'rgba(10,10,12,0.82)';
      c.fill();
      c.strokeStyle = 'rgba(251,191,36,0.45)';
      c.lineWidth = 1.2;
      c.stroke();
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.font = `900 ${fs(14)}px ${FONT}`;
      c.fillStyle = PAL.amber;
      c.fillText('玩法速览 · 时光残影', cx + 16, cy + 18 * u);
      c.font = `600 ${Math.max(9, Math.round(10 * u))}px ${FONT}`;
      c.fillStyle = PAL.grey;
      c.textAlign = 'right';
      c.fillText('任意键关闭', cx + cw - 14, cy + 18 * u);
      // mini diagram: round 1 solid path, round 2 ghost replays it
      const dx = cx + 16;
      const dy = cy + 36 * u;
      const rowH = (ch - 46 * u) / 2;
      const r = 6 * u;
      c.textAlign = 'left';
      c.font = `800 ${Math.max(9, Math.round(10 * u))}px ${MONO}`;
      for (let row = 0; row < 2; row++) {
        const yy = dy + rowH * (row + 0.5);
        c.fillStyle = PAL.inkDim;
        c.fillText(row === 0 ? '局1' : '局2', dx, yy);
        const px0 = dx + 26 * u;
        const px1 = dx + diagW - 8 * u;
        c.setLineDash([3, 3]);
        c.strokeStyle = row === 0 ? 'rgba(34,211,238,0.8)' : 'rgba(34,211,238,0.4)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(px0, yy);
        c.quadraticCurveTo((px0 + px1) / 2, yy - rowH * 0.45, px1, yy);
        c.stroke();
        c.setLineDash([]);
        const tt = (S.time * 0.6) % 1;
        const qx = (1 - tt) * (1 - tt) * px0 + 2 * (1 - tt) * tt * ((px0 + px1) / 2) + tt * tt * px1;
        const qy = (1 - tt) * (1 - tt) * yy + 2 * (1 - tt) * tt * (yy - rowH * 0.45) + tt * tt * yy;
        if (row === 0) {
          c.fillStyle = PAL.cyan;
          c.beginPath();
          c.arc(qx, qy, r, 0, TAU);
          c.fill();
        } else {
          c.globalCompositeOperation = 'lighter';
          c.fillStyle = 'rgba(255,50,70,0.35)';
          c.beginPath();
          c.arc(qx - 2, qy, r, 0, TAU);
          c.fill();
          c.fillStyle = 'rgba(50,130,255,0.35)';
          c.beginPath();
          c.arc(qx + 2, qy, r, 0, TAU);
          c.fill();
          c.fillStyle = 'rgba(34,211,238,0.45)';
          c.beginPath();
          c.arc(qx, qy, r, 0, TAU);
          c.fill();
          c.globalCompositeOperation = 'source-over';
          c.fillStyle = PAL.cyan;
          c.font = `800 ${Math.max(8, Math.round(9 * u))}px ${MONO}`;
          c.fillText('R1', qx - 6, qy - r - 6);
          // the new live self takes a different route
          const lx = px0 + (px1 - px0) * tt;
          const ly = yy + rowH * 0.3;
          c.fillStyle = PAL.cyan;
          c.beginPath();
          c.arc(lx, ly, r, 0, TAU);
          c.fill();
          c.font = `800 ${Math.max(9, Math.round(10 * u))}px ${MONO}`;
        }
      }
      c.font = `700 ${fsz}px ${FONT}`;
      c.fillStyle = PAL.ink;
      const tx = cx + diagW + 32;
      for (let i = 0; i < lines.length; i++) {
        c.fillText(lines[i], tx, cy + 40 * u + fsz * 1.6 * (i + 0.5));
      }
      c.restore();
    }

    function drawControlsStrip() {
      const h = L.bottom;
      const y = H - h;
      c.fillStyle = 'rgba(5,5,6,0.92)';
      c.fillRect(0, y, W, h);
      c.fillStyle = 'rgba(251,191,36,0.25)';
      c.fillRect(0, y, W, 1);
      const segs = [
        { t: 'P1: WASD移动 · F开火', col: PAL.cyan },
        { t: '  ｜  ', col: PAL.grey },
        { t: 'P2: IJKL移动 · O开火', col: PAL.mag },
      ];
      const rule = '   ·   残影=你上一局的录像 · 击毙敌方真身得分 · 超时比存活单位数';
      c.font = `700 ${fs(12)}px ${FONT}`;
      let total = 0;
      for (const s of segs) total += c.measureText(s.t).width;
      const ruleW = c.measureText(rule).width;
      const withRule = total + ruleW < W - 24;
      if (withRule) segs.push({ t: rule, col: PAL.inkDim });
      const full = withRule ? total + ruleW : total;
      let x = W / 2 - full / 2;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const s of segs) {
        c.fillStyle = s.col;
        c.fillText(s.t, x, y + h / 2 + 1);
        x += c.measureText(s.t).width;
      }
    }

    function drawMatchOver() {
      if (S.phase !== 'matchover') return;
      const a = clamp(S.phaseT / 0.4, 0, 1);
      c.save();
      c.globalAlpha = a;
      c.fillStyle = 'rgba(4,4,6,0.74)';
      c.fillRect(0, 0, W, H);
      const u = L.ui;
      const cw = Math.min(540 * u, W - 32);
      const rowH = Math.max(18, 22 * u);
      const rows = [
        ['真身击杀', 'liveKills'],
        ['残影击杀', 'echoKills'],
        ['残影制胜局', 'clutch'],
        ['残影被烧毁', 'echoLost'],
        ['子弹对消', 'cancels'],
        ['真身开火', 'shots'],
      ];
      const ch = Math.min(H - 70, 150 * u + rows.length * rowH + 110 * u);
      const cx = W / 2 - cw / 2;
      const cy = Math.max(62, H / 2 - ch / 2);
      rr(cx, cy, cw, ch, 14);
      c.fillStyle = 'rgba(12,12,14,0.96)';
      c.fill();
      const wc = S.winner ? TEAM[S.winner].color : PAL.ink;
      c.strokeStyle = wc;
      c.lineWidth = 1.6;
      c.stroke();
      // sprocket edges on the card
      c.fillStyle = 'rgba(255,255,255,0.06)';
      for (let x = cx + 14; x < cx + cw - 14; x += 18) {
        c.fillRect(x, cy + 6, 9, 5);
        c.fillRect(x, cy + ch - 11, 9, 5);
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 ${fs(12)}px ${MONO}`;
      c.fillStyle = 'rgba(251,191,36,0.8)';
      c.fillText('— FINAL CUT · 终剪 —', W / 2, cy + 28 * u);
      c.font = `900 ${fs(28)}px ${FONT}`;
      strokeText(S.winner ? `${TEAM[S.winner].name} 赢得胶片之战!` : '平局', W / 2, cy + 62 * u, wc, 5);
      c.font = `900 ${fs(34)}px ${MONO}`;
      c.fillStyle = TEAM[1].color;
      c.textAlign = 'right';
      c.fillText(String(S.score[1]), W / 2 - 18, cy + 104 * u);
      c.textAlign = 'center';
      c.fillStyle = PAL.inkDim;
      c.fillText(':', W / 2, cy + 104 * u);
      c.textAlign = 'left';
      c.fillStyle = TEAM[2].color;
      c.fillText(String(S.score[2]), W / 2 + 18, cy + 104 * u);
      // round film reel
      const hist = S.history.slice(-14);
      const fw = Math.max(14, 18 * u);
      const reelW = hist.length * (fw + 3);
      let rx = W / 2 - reelW / 2;
      const ry = cy + 130 * u;
      for (const hi of hist) {
        rr(rx, ry - fw * 0.4, fw, fw * 0.8, 3);
        c.fillStyle = hi.w ? `rgba(${TEAM[hi.w].rgb},0.75)` : 'rgba(255,255,255,0.15)';
        c.fill();
        if (hi.echo) {
          c.fillStyle = '#0e0e10';
          c.font = `900 ${Math.max(8, Math.round(9 * u))}px ${MONO}`;
          c.textAlign = 'center';
          c.fillText('E', rx + fw / 2, ry + 0.5);
        }
        rx += fw + 3;
      }
      // stats
      const sy = cy + 150 * u;
      const colL = W / 2 - cw * 0.3;
      const colR = W / 2 + cw * 0.3;
      for (let i = 0; i < rows.length; i++) {
        const yy = sy + rowH * (i + 0.5);
        if (i % 2 === 0) {
          c.fillStyle = 'rgba(255,255,255,0.035)';
          c.fillRect(cx + 16, yy - rowH / 2, cw - 32, rowH);
        }
        const v1 = S.stats[1][rows[i][1]];
        const v2 = S.stats[2][rows[i][1]];
        c.font = `700 ${fs(12)}px ${FONT}`;
        c.fillStyle = PAL.inkDim;
        c.textAlign = 'center';
        c.fillText(rows[i][0], W / 2, yy);
        c.font = `900 ${fs(14)}px ${MONO}`;
        c.fillStyle = TEAM[1].color;
        c.fillText(String(v1), colL, yy);
        c.fillStyle = TEAM[2].color;
        c.fillText(String(v2), colR, yy);
      }
      // rematch button
      const bw = Math.min(cw - 40, 240 * u);
      const bh = Math.max(36, 42 * u);
      const bx = W / 2 - bw / 2;
      const by = cy + ch - bh - 22 * u;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      rr(bx, by, bw, bh, 10);
      c.fillStyle = S.winner ? `rgba(${TEAM[S.winner].rgb},0.22)` : 'rgba(255,255,255,0.1)';
      c.fill();
      c.strokeStyle = wc;
      c.lineWidth = 1.6;
      c.stroke();
      c.font = `900 ${fs(15)}px ${FONT}`;
      c.fillStyle = PAL.ink;
      c.textAlign = 'center';
      c.fillText('再来一局 (空格 / 回车)', W / 2, by + bh / 2 + 1);
      c.restore();
    }

    function render() {
      drawBackdrop();
      c.save();
      if (S.shake > 0.1) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
      drawFilmStrip(L.oy - L.strip - 4, L.strip, true);
      drawFilmStrip(L.oy + L.ah + 4, L.strip, false);
      drawArena();
      c.save();
      rr(L.ox, L.oy, L.aw, L.ah, 4);
      c.clip();
      if (S.phase === 'rewind') {
        c.restore();
        drawRewind();
      } else {
        let prevA = 0;
        if (S.phase === 'ready') prevA = 1;
        else if (S.phase === 'fight') prevA = clamp(1 - S.tick / 36, 0, 1);
        drawPreviews(prevA);
        drawBullets();
        drawUnits(S.phase !== 'ready');
        drawFx();
        c.restore();
      }
      c.strokeStyle = 'rgba(255,236,210,0.16)';
      c.lineWidth = 1;
      rr(L.ox, L.oy, L.aw, L.ah, 4);
      c.stroke();
      drawEchoChips();
      drawOverlayFilm();
      c.restore();
      drawBanner();
      drawHUD();
      drawCard();
      drawControlsStrip();
      drawMatchOver();
    }

    // ---- Input ----
    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault?.();
      if (!S) return;
      held.add(e.code);
      if (e.repeat) return;
      if (S.cardT > 0.3) S.cardT = 0.3;
      if (S.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter') && S.phaseT > 0.6) resetMatch();
        return;
      }
      if (e.code === KEYS[1].f) fireLatch[1] = true;
      if (e.code === KEYS[2].f) fireLatch[2] = true;
    }, 'keydown');
    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!S) return;
      if (S.cardT > 0.3) S.cardT = 0.3;
      if (S.phase !== 'matchover' || S.phaseT < 0.4) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      if (sz) {
        W = sz.w;
        H = sz.h;
      } else {
        W = view.w;
        H = view.h;
      }
      layout();
    });

    layout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        held.clear();
      },
      restart() {
        resetMatch();
      },
    };
  },
};
