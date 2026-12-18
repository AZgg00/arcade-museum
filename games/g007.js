// g007 — 彩窗弹幕织梦 (Stained Glass Danmaku)
// Visual Style: 哥特彩绘玻璃 | Palette: ['#171124', '#f4b942', '#e85d75']

const ARENA_W = 580;
const ARENA_H = 620;

const SPELL_CARDS = [
  {
    name: '第一幕 · 玫瑰花窗圆舞',
    en: 'SPELL I // ROSETTE KALEIDOSCOPE',
    hp: 950,
    accent: '#f4b942',
    secondary: '#e85d75',
  },
  {
    name: '第二幕 · 铅条星盘圣律',
    en: 'SPELL II // LEADED ASTROLABE',
    hp: 1200,
    accent: '#e85d75',
    secondary: '#60a5fa',
  },
  {
    name: '第三幕 · 破晓穹顶终曲',
    en: 'SPELL III // CATHEDRAL DAWN FINALE',
    hp: 1500,
    accent: '#c084fc',
    secondary: '#f4b942',
  },
];

export default {
  id: 'g007',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.background = '#171124';
    container.style.userSelect = 'none';
    container.style.fontFamily = "'Georgia', 'Songti SC', 'Noto Serif SC', serif";

    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;

    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:10;
    `;
    container.appendChild(overlay);

    let W = view.w;
    let H = view.h;
    let scale = 1;
    let ax = 0;
    let ay = 0;

    function updateLayout() {
      const s = view.resize();
      W = s.w;
      H = s.h;
      const padY = 26;
      const padX = 24;
      scale = Math.min((W - padX * 2) / ARENA_W, (H - padY * 2) / ARENA_H);
      scale = Math.max(0.42, scale);
      ax = Math.floor((W - ARENA_W * scale) / 2);
      ay = Math.floor((H - ARENA_H * scale) / 2);
    }
    updateLayout();
    ctx.onResize(updateLayout);

    // Input
    const keys = new Set();
    let pointerRightDown = false;

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      const k = e.key.toLowerCase();
      keys.add(k);
      if ((k === ' ' || e.code === 'Space' || k === 'x') && state.mode === 'playing') {
        triggerPrismCounter();
      }
      if ((k === 'r' || k === 'enter') && (state.mode === 'gameover' || state.mode === 'won')) {
        restart();
      }
      if (k === 'enter' && state.mode === 'title') {
        startGame();
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.key.toLowerCase());
    }, 'keyup');

    const onMouseDown = (e) => {
      if (e.button === 2) {
        pointerRightDown = true;
      } else if (e.button === 0 && state.mode === 'playing') {
        triggerPrismCounter();
      }
    };
    const onMouseUp = (e) => {
      if (e.button === 2) pointerRightDown = false;
    };
    const onContextMenu = (e) => e.preventDefault();
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    ctx.addCleanup(() => {
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
    });

    // State
    const state = {
      mode: 'title', // title | playing | gameover | won
      score: 0,
      graze: 0,
      lives: 4,
      maxLives: 4,
      gauge: 40, // 0..100
      phase: 0,
      phaseBannerTimer: 0,
      phaseTime: 0,
      shake: 0,
      novaWave: null, // { x, y, r, maxR, power }
      player: null,
      boss: null,
      pBullets: [],
      eBullets: [],
      lasers: [],
      crystals: [],
      shards: [],
      floatTexts: [],
    };

    function resetEntities() {
      state.player = {
        x: ARENA_W / 2,
        y: ARENA_H - 96,
        hitboxR: 3.8,
        grazeR: 36,
        focus: false,
        fireCd: 0,
        invuln: 1.5,
      };
      state.boss = {
        x: ARENA_W / 2,
        y: 148,
        targetX: ARENA_W / 2,
        targetY: 148,
        r: 34,
        hp: SPELL_CARDS[0].hp,
        maxHp: SPELL_CARDS[0].hp,
        moveTimer: 2.0,
        shotTimer: 0.4,
        altTimer: 1.2,
        laserTimer: 2.6,
        spin: 0,
        hitFlash: 0,
        orbiters: [0, 1, 2].map((i) => ({ ang: (i * Math.PI * 2) / 3, dist: 86 })),
      };
      state.pBullets = [];
      state.eBullets = [];
      state.lasers = [];
      state.crystals = [];
      state.shards = [];
      state.floatTexts = [];
      state.novaWave = null;
      state.phase = 0;
      state.phaseTime = 0;
      state.phaseBannerTimer = 2.1;
    }

    function updateHud() {
      const sc = SPELL_CARDS[state.phase] || SPELL_CARDS[0];
      ctx.setHudInfo(`${sc.name} · 生命 ${'♦'.repeat(state.lives)} · 擦弹 ${state.graze} · 圣光 ${Math.floor(state.gauge)}% · 得分 ${state.score}`);
    }

    function showOverlay(html) {
      overlay.innerHTML = html;
      overlay.style.pointerEvents = html ? 'auto' : 'none';
    }

    function showTitleOverlay() {
      showOverlay(`
        <div style="
          background:linear-gradient(160deg, rgba(28,18,46,0.95), rgba(16,10,28,0.96));
          border:2px solid #f4b942; box-shadow:0 0 0 6px #0b0714, 0 22px 50px rgba(0,0,0,0.65);
          padding:30px 36px; max-width:470px; color:#fdf4dc; text-align:center;
          border-radius:14px 14px 4px 4px;
        ">
          <div style="font-size:11px; letter-spacing:4px; color:#f4b942; margin-bottom:6px;">CATHEDRAL DANMAKU // NO.007</div>
          <h2 style="margin:0 0 10px; font-size:28px; color:#fff8e7; text-shadow:0 2px 12px rgba(244,185,66,0.45);">彩窗弹幕织梦</h2>
          <p style="margin:0 0 16px; font-size:13.5px; line-height:1.75; color:#e6d8c3;">
            迎战三幕哥特玫瑰花窗 Boss。<br/>
            按住 <b style="color:#f4b942">Shift</b> 进入慢速聚焦，显现极小菱形核心并集中火力；<br/>
            贴近弹幕进行 <b style="color:#e85d75">擦弹</b> 积攒圣光能量，按 <b style="color:#f4b942">空格 / X / 左键</b> 释放「彩窗净蚀」清屏反击！
          </p>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:12px; color:#f4b942; border-top:1px solid rgba(244,185,66,0.3); border-bottom:1px solid rgba(244,185,66,0.3); padding:10px 0; margin-bottom:18px;">
            <div>WASD / 方向键：穿梭弹幕</div>
            <div>Shift：慢速聚焦 · 空格：圣光反击</div>
          </div>
          <button id="g007-start" style="
            background:linear-gradient(180deg, #f4b942, #c9861b); color:#171124;
            border:2px solid #fff3c4; padding:10px 32px; font-size:15px; font-weight:700;
            letter-spacing:2px; cursor:pointer; font-family:inherit; border-radius:4px;
          ">步入圣殿 [ENTER]</button>
        </div>
      `);
      const btn = overlay.querySelector('#g007-start');
      if (btn) btn.addEventListener('click', startGame);
    }

    function showEndOverlay(won) {
      const best = ctx.getBestScore();
      const rank = state.score >= 28000 ? 'S+' : state.score >= 20000 ? 'S' : state.score >= 13000 ? 'A' : 'B';
      showOverlay(`
        <div style="
          background:linear-gradient(160deg, rgba(28,18,46,0.96), rgba(16,10,28,0.97));
          border:2px solid ${won ? '#f4b942' : '#e85d75'};
          box-shadow:0 0 0 6px #0b0714, 0 22px 50px rgba(0,0,0,0.7);
          padding:28px 36px; max-width:440px; color:#fdf4dc; text-align:center; border-radius:12px;
        ">
          <div style="font-size:11px; letter-spacing:4px; color:${won ? '#f4b942' : '#e85d75'}; margin-bottom:6px;">
            ${won ? 'ROSE WINDOW ILLUMINATED' : 'SHATTERED IN MIDNIGHT'}
          </div>
          <h2 style="margin:0 0 12px; font-size:26px;">
            ${won ? '三幕彩窗织梦通关！' : '彩窗碎裂 · 挑战终结'}
          </h2>
          <div style="font-size:14px; line-height:1.9; color:#e6d8c3; margin-bottom:18px;">
            <div>最终得分：<b style="color:#f4b942; font-size:20px;">${state.score}</b> ${won ? `<span style="color:#e85d75; margin-left:6px;">评级 ${rank}</span>` : ''}</div>
            <div>历史最高：<b style="color:#fff;">${Math.max(best || 0, state.score)}</b></div>
            <div>累计擦弹：<b style="color:#f4b942;">${state.graze} 次</b> · 到达幕次：<b>${state.phase + 1}/${SPELL_CARDS.length}</b></div>
          </div>
          <button id="g007-retry" style="
            background:linear-gradient(180deg, #e85d75, #b4324c); color:#fff8e7;
            border:2px solid #f4b942; padding:10px 30px; font-size:14px; font-weight:700;
            letter-spacing:2px; cursor:pointer; font-family:inherit; border-radius:4px;
          ">再织梦境 [R]</button>
        </div>
      `);
      const btn = overlay.querySelector('#g007-retry');
      if (btn) btn.addEventListener('click', restart);
    }

    function startGame() {
      showOverlay('');
      state.score = 0;
      state.graze = 0;
      state.lives = state.maxLives;
      state.gauge = 45;
      resetEntities();
      state.mode = 'playing';
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('bell');
      updateHud();
    }

    function restart() {
      startGame();
    }

    function spawnShards(x, y, color, count = 10, speed = 170) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.9);
        state.shards.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          size: 3 + Math.random() * 5,
          color,
          life: 0.35 + Math.random() * 0.4,
          maxLife: 0.75,
        });
      }
    }

    function addFloatText(x, y, text, color = '#f4b942') {
      state.floatTexts.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
    }

    function spawnEnemyBullet(opts) {
      state.eBullets.push({
        x: opts.x,
        y: opts.y,
        vx: opts.vx,
        vy: opts.vy,
        r: opts.r || 6,
        shape: opts.shape || 'diamond', // diamond | petal | orb | shard
        color: opts.color || '#f4b942',
        grazed: false,
        age: 0,
        bloomTime: opts.bloomTime || 0,
        bloomed: false,
        drag: opts.drag || 1,
      });
    }

    function triggerPrismCounter() {
      if (state.gauge < 50 || state.novaWave) {
        if (state.gauge < 50) ctx.audio.playTone(220, 0.08, 'triangle', 0.14, 180);
        return;
      }
      const full = state.gauge >= 99;
      const cost = full ? 100 : 50;
      const power = full ? 1.0 : 0.6;
      state.gauge = Math.max(0, state.gauge - cost);
      state.player.invuln = Math.max(state.player.invuln, full ? 1.45 : 0.85);
      state.novaWave = {
        x: state.player.x,
        y: state.player.y,
        r: 16,
        maxR: full ? 430 : 250,
        power,
      };
      state.shake = full ? 11 : 6;
      addFloatText(state.player.x, state.player.y - 26, full ? '✦ 圣光净蚀 · 满能反击!' : '✦ 彩窗反击!', '#f4b942');
      ctx.audio.sfx('bell');
      ctx.audio.playTone(523.25, 0.25, 'triangle', 0.28, 1046.5);

      // Launch homing prism lances toward boss
      const lanceCount = full ? 14 : 7;
      for (let i = 0; i < lanceCount; i++) {
        const ang = -Math.PI / 2 + ((i - (lanceCount - 1) / 2) * 0.22);
        state.pBullets.push({
          x: state.player.x,
          y: state.player.y,
          vx: Math.cos(ang) * 420,
          vy: Math.sin(ang) * 420,
          dmg: full ? 14 : 11,
          homing: true,
          color: full ? '#f4b942' : '#e85d75',
          r: 7,
        });
      }
      updateHud();
    }

    function advancePhase() {
      const b = state.boss;
      // Convert all bullets into score crystals!
      for (const eb of state.eBullets) {
        state.crystals.push({ x: eb.x, y: eb.y, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 50, color: eb.color });
      }
      state.eBullets = [];
      state.lasers = [];
      spawnShards(b.x, b.y, '#f4b942', 36, 260);
      spawnShards(b.x, b.y, '#e85d75', 28, 220);
      state.shake = 12;
      state.score += 1800;
      ctx.reportScore(state.score);
      ctx.audio.sfx('win');

      if (state.phase + 1 < SPELL_CARDS.length) {
        state.phase += 1;
        const sc = SPELL_CARDS[state.phase];
        b.hp = sc.hp;
        b.maxHp = sc.hp;
        b.targetX = ARENA_W / 2;
        b.targetY = 148;
        b.shotTimer = 0.85;
        b.altTimer = 1.4;
        b.laserTimer = 2.4;
        state.phaseTime = 0;
        state.phaseBannerTimer = 2.3;
        addFloatText(ARENA_W / 2, b.y + 42, '符卡击破 +1800!', '#f4b942');
        updateHud();
      } else {
        // Victory!
        const bonus = state.lives * 1500 + state.graze * 25;
        state.score += bonus;
        ctx.reportScore(state.score);
        ctx.reportState('won');
        state.mode = 'won';
        updateHud();
        showEndOverlay(true);
      }
    }

    function damagePlayer() {
      const p = state.player;
      if (p.invuln > 0) return;
      state.lives -= 1;
      p.invuln = 2.2;
      state.shake = 12;
      spawnShards(p.x, p.y, '#e85d75', 28, 220);
      addFloatText(p.x, p.y - 24, '彩窗受损!', '#fb7185');
      ctx.audio.sfx('explosion');

      // Mercy clear nearby bullets
      for (let i = state.eBullets.length - 1; i >= 0; i--) {
        if (Math.hypot(state.eBullets[i].x - p.x, state.eBullets[i].y - p.y) < 170) {
          spawnShards(state.eBullets[i].x, state.eBullets[i].y, state.eBullets[i].color, 2, 90);
          state.eBullets.splice(i, 1);
        }
      }
      state.gauge = Math.min(100, state.gauge + 25);
      updateHud();

      if (state.lives <= 0) {
        state.mode = 'gameover';
        ctx.reportScore(state.score);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose');
        showEndOverlay(false);
      }
    }

    function updateBossPatterns(dt) {
      const b = state.boss;
      const p = state.player;
      state.phaseTime += dt;
      b.spin += dt * (0.9 + state.phase * 0.35);

      // Gentle figure-8 / cathedral patrol
      b.moveTimer -= dt;
      if (b.moveTimer <= 0) {
        b.moveTimer = state.phase === 2 ? 2.4 : 3.0;
        b.targetX = ctx.utils.clamp(ARENA_W / 2 + (Math.random() - 0.5) * 260, 110, ARENA_W - 110);
        b.targetY = ctx.utils.clamp(120 + Math.random() * 78, 105, 200);
      }
      b.x = ctx.utils.lerp(b.x, b.targetX, Math.min(1, dt * 1.9));
      b.y = ctx.utils.lerp(b.y, b.targetY, Math.min(1, dt * 1.9));

      // Orbiters
      for (const orb of b.orbiters) {
        orb.ang += dt * (state.phase === 1 ? 1.15 : 0.75);
      }

      if (state.phase === 0) {
        // PHASE 1: Rosette Kaleidoscope — twin counter-rotating amber & ruby spirals + aimed stained-glass fans
        b.shotTimer -= dt;
        if (b.shotTimer <= 0) {
          b.shotTimer = 0.24;
          const petals = 6;
          for (let i = 0; i < petals; i++) {
            const a1 = b.spin * 1.6 + (i * Math.PI * 2) / petals;
            const a2 = -b.spin * 1.35 + (i * Math.PI * 2) / petals + 0.25;
            spawnEnemyBullet({
              x: b.x + Math.cos(a1) * 18,
              y: b.y + Math.sin(a1) * 18,
              vx: Math.cos(a1) * 158,
              vy: Math.sin(a1) * 158,
              r: 6,
              shape: 'petal',
              color: '#f4b942',
            });
            spawnEnemyBullet({
              x: b.x + Math.cos(a2) * 18,
              y: b.y + Math.sin(a2) * 18,
              vx: Math.cos(a2) * 138,
              vy: Math.sin(a2) * 138,
              r: 5.5,
              shape: 'diamond',
              color: '#e85d75',
            });
          }
        }
        b.altTimer -= dt;
        if (b.altTimer <= 0) {
          b.altTimer = 2.0;
          const aim = Math.atan2(p.y - b.y, p.x - b.x);
          for (let k = -2; k <= 2; k++) {
            const a = aim + k * 0.19;
            spawnEnemyBullet({
              x: b.x,
              y: b.y,
              vx: Math.cos(a) * 225,
              vy: Math.sin(a) * 225,
              r: 6.5,
              shape: 'shard',
              color: '#60a5fa',
            });
          }
          ctx.audio.playTone(680, 0.06, 'sine', 0.1, 440);
        }
      } else if (state.phase === 1) {
        // PHASE 2: Leaded Astrolabe — orbiting lanterns shoot geometric hex rings + telegraphed cathedral lasers
        b.shotTimer -= dt;
        if (b.shotTimer <= 0) {
          b.shotTimer = 0.56;
          const colors = ['#f4b942', '#e85d75', '#60a5fa'];
          b.orbiters.forEach((orb, idx) => {
            const ox = b.x + Math.cos(orb.ang) * orb.dist;
            const oy = b.y + Math.sin(orb.ang) * orb.dist;
            const n = 5;
            for (let i = 0; i < n; i++) {
              const a = orb.ang + (i * Math.PI * 2) / n;
              spawnEnemyBullet({
                x: ox,
                y: oy,
                vx: Math.cos(a) * 145,
                vy: Math.sin(a) * 145,
                r: 5.5,
                shape: 'diamond',
                color: colors[idx % 3],
              });
            }
          });
        }

        b.laserTimer -= dt;
        if (b.laserTimer <= 0) {
          b.laserTimer = 2.65;
          const aim = Math.atan2(p.y - b.y, p.x - b.x);
          for (const off of [-0.26, 0, 0.26]) {
            state.lasers.push({
              ox: b.x,
              oy: b.y,
              angle: aim + off,
              telegraph: 0.85,
              active: 0.42,
              width: 14,
              color: off === 0 ? '#f4b942' : '#e85d75',
            });
          }
          ctx.audio.playTone(880, 0.14, 'triangle', 0.15, 620);
        }
      } else {
        // PHASE 3: Cathedral Dawn Finale — blooming mandala rosettes + cascading sapphire/amber shards
        b.shotTimer -= dt;
        if (b.shotTimer <= 0) {
          b.shotTimer = 1.05;
          const count = 12;
          const base = b.spin * 1.4;
          for (let i = 0; i < count; i++) {
            const a = base + (i * Math.PI * 2) / count;
            spawnEnemyBullet({
              x: b.x,
              y: b.y,
              vx: Math.cos(a) * 185,
              vy: Math.sin(a) * 185,
              r: 7,
              shape: 'orb',
              color: i % 2 === 0 ? '#c084fc' : '#f4b942',
              bloomTime: 0.82,
              drag: 0.985,
            });
          }
          ctx.audio.playTone(740, 0.08, 'sine', 0.12, 920);
        }

        b.altTimer -= dt;
        if (b.altTimer <= 0) {
          b.altTimer = 0.32;
          const arms = 4;
          for (let i = 0; i < arms; i++) {
            const a = -b.spin * 1.9 + (i * Math.PI * 2) / arms;
            spawnEnemyBullet({
              x: b.x + Math.cos(a) * 20,
              y: b.y + Math.sin(a) * 20,
              vx: Math.cos(a) * 165,
              vy: Math.sin(a) * 165,
              r: 5.5,
              shape: 'petal',
              color: '#e85d75',
            });
          }
        }
      }
    }

    function update(dt) {
      state.shake = Math.max(0, state.shake - dt * 30);
      if (state.phaseBannerTimer > 0) state.phaseBannerTimer -= dt;

      // Update cosmetic shards & float texts
      for (let i = state.shards.length - 1; i >= 0; i--) {
        const s = state.shards[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.95;
        s.vy *= 0.95;
        s.rot += s.vrot * dt;
        s.life -= dt;
        if (s.life <= 0) state.shards.splice(i, 1);
      }
      for (let i = state.floatTexts.length - 1; i >= 0; i--) {
        const ft = state.floatTexts[i];
        ft.y -= 30 * dt;
        ft.life -= dt;
        if (ft.life <= 0) state.floatTexts.splice(i, 1);
      }

      if (state.mode !== 'playing') return;

      const p = state.player;
      const b = state.boss;
      p.invuln = Math.max(0, p.invuln - dt);
      b.hitFlash = Math.max(0, b.hitFlash - dt);

      // Player Movement & Focus
      p.focus = keys.has('shift') || pointerRightDown;
      let mx = 0;
      let my = 0;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (mx !== 0 || my !== 0) {
        const l = Math.hypot(mx, my);
        mx /= l;
        my /= l;
        const sp = p.focus ? 118 : 268;
        p.x = ctx.utils.clamp(p.x + mx * sp * dt, 22, ARENA_W - 22);
        p.y = ctx.utils.clamp(p.y + my * sp * dt, 30, ARENA_H - 24);
      }

      // Auto-fire player stained-glass bolts
      p.fireCd -= dt;
      if (p.fireCd <= 0) {
        p.fireCd = p.focus ? 0.085 : 0.1;
        if (p.focus) {
          // Focused high-DPS golden lance stream
          for (const ox of [-7, 0, 7]) {
            state.pBullets.push({
              x: p.x + ox,
              y: p.y - 12,
              vx: ox * 1.5,
              vy: -680,
              dmg: 4.4,
              color: '#f4b942',
              r: 4,
            });
          }
        } else {
          // Wide rose & gold spread
          for (const ang of [-Math.PI / 2 - 0.14, -Math.PI / 2, -Math.PI / 2 + 0.14]) {
            state.pBullets.push({
              x: p.x,
              y: p.y - 10,
              vx: Math.cos(ang) * 620,
              vy: Math.sin(ang) * 620,
              dmg: 3.6,
              color: ang === -Math.PI / 2 ? '#f4b942' : '#e85d75',
              r: 4,
            });
          }
        }
      }

      // Passive gentle gauge trickle
      state.gauge = Math.min(100, state.gauge + dt * 1.5);

      // Update Prism Nova Wave
      if (state.novaWave) {
        const nw = state.novaWave;
        nw.r += 540 * dt;
        // Convert enemy bullets inside nova ring to magnetized crystals
        for (let i = state.eBullets.length - 1; i >= 0; i--) {
          const eb = state.eBullets[i];
          if (Math.hypot(eb.x - nw.x, eb.y - nw.y) <= nw.r) {
            state.crystals.push({ x: eb.x, y: eb.y, vx: (eb.x - nw.x) * 0.4, vy: (eb.y - nw.y) * 0.4, color: '#f4b942' });
            spawnShards(eb.x, eb.y, eb.color, 2, 110);
            state.eBullets.splice(i, 1);
          }
        }
        // Cancel telegraphing/active lasers inside nova
        for (let i = state.lasers.length - 1; i >= 0; i--) {
          if (nw.r > 180) state.lasers.splice(i, 1);
        }
        if (nw.r >= nw.maxR) state.novaWave = null;
      }

      // Update Boss
      updateBossPatterns(dt);

      // Update Player Bullets
      for (let i = state.pBullets.length - 1; i >= 0; i--) {
        const pb = state.pBullets[i];
        if (pb.homing) {
          const aim = Math.atan2(b.y - pb.y, b.x - pb.x);
          pb.vx = ctx.utils.lerp(pb.vx, Math.cos(aim) * 580, Math.min(1, dt * 10));
          pb.vy = ctx.utils.lerp(pb.vy, Math.sin(aim) * 580, Math.min(1, dt * 10));
        }
        pb.x += pb.vx * dt;
        pb.y += pb.vy * dt;
        if (pb.y < -20 || pb.x < -20 || pb.x > ARENA_W + 20 || pb.y > ARENA_H + 20) {
          state.pBullets.splice(i, 1);
          continue;
        }
        if (Math.hypot(pb.x - b.x, pb.y - b.y) < b.r + pb.r) {
          b.hp -= pb.dmg;
          b.hitFlash = 0.08;
          state.score += pb.homing ? 18 : 6;
          spawnShards(pb.x, pb.y, pb.color, 2, 95);
          state.pBullets.splice(i, 1);
          if (b.hp <= 0) {
            advancePhase();
            return;
          }
        }
      }

      // Update Enemy Bullets + Graze + Hitbox
      for (let i = state.eBullets.length - 1; i >= 0; i--) {
        const eb = state.eBullets[i];
        eb.age += dt;
        eb.x += eb.vx * dt;
        eb.y += eb.vy * dt;
        if (eb.drag < 1) {
          eb.vx *= Math.pow(eb.drag, dt * 60);
          eb.vy *= Math.pow(eb.drag, dt * 60);
        }

        // Phase 3 blooming stained-glass rosette
        if (eb.bloomTime > 0 && !eb.bloomed && eb.age >= eb.bloomTime) {
          eb.bloomed = true;
          const baseA = Math.atan2(eb.vy, eb.vx);
          for (const off of [-0.55, 0.55]) {
            const a = baseA + off;
            spawnEnemyBullet({
              x: eb.x,
              y: eb.y,
              vx: Math.cos(a) * 145,
              vy: Math.sin(a) * 145,
              r: 5,
              shape: 'shard',
              color: eb.color === '#c084fc' ? '#60a5fa' : '#f4b942',
            });
          }
          spawnShards(eb.x, eb.y, eb.color, 3, 80);
          state.eBullets.splice(i, 1);
          continue;
        }

        if (eb.x < -30 || eb.x > ARENA_W + 30 || eb.y < -30 || eb.y > ARENA_H + 30) {
          state.eBullets.splice(i, 1);
          continue;
        }

        const d = Math.hypot(eb.x - p.x, eb.y - p.y);
        // Graze check
        if (!eb.grazed && d < p.grazeR + eb.r && d >= p.hitboxR + eb.r * 0.65) {
          eb.grazed = true;
          state.graze += 1;
          state.score += p.focus ? 80 : 50;
          state.gauge = Math.min(100, state.gauge + (p.focus ? 5.2 : 3.8));
          spawnShards((eb.x + p.x) / 2, (eb.y + p.y) / 2, '#f4b942', 3, 120);
          ctx.audio.playTone(1180 + (state.graze % 6) * 110, 0.045, 'sine', 0.08, 1520);
          updateHud();
        }
        // Hit check (forgiving danmaku inner core)
        if (d < p.hitboxR + eb.r * 0.62) {
          state.eBullets.splice(i, 1);
          damagePlayer();
          if (state.mode !== 'playing') return;
        }
      }

      // Update Cathedral Lasers
      for (let i = state.lasers.length - 1; i >= 0; i--) {
        const ls = state.lasers[i];
        ls.ox = b.x;
        ls.oy = b.y;
        if (ls.telegraph > 0) {
          ls.telegraph -= dt;
          if (ls.telegraph <= 0) {
            ctx.audio.playTone(320, 0.25, 'sawtooth', 0.14, 180);
          }
        } else {
          ls.active -= dt;
          // Check distance from player to laser ray
          const dx = Math.cos(ls.angle);
          const dy = Math.sin(ls.angle);
          const proj = (p.x - ls.ox) * dx + (p.y - ls.oy) * dy;
          if (proj > 0) {
            const perp = Math.abs((p.x - ls.ox) * -dy + (p.y - ls.oy) * dx);
            if (perp < ls.width * 0.5 + p.hitboxR) {
              damagePlayer();
              if (state.mode !== 'playing') return;
            } else if (perp < ls.width * 0.5 + p.grazeR && Math.random() < dt * 14) {
              state.graze += 1;
              state.score += 35;
              state.gauge = Math.min(100, state.gauge + 2.2);
            }
          }
          if (ls.active <= 0) state.lasers.splice(i, 1);
        }
      }

      // Update Magnetized Score Crystals
      for (let i = state.crystals.length - 1; i >= 0; i--) {
        const c = state.crystals[i];
        const dx = p.x - c.x;
        const dy = p.y - c.y;
        const d = Math.hypot(dx, dy);
        if (d < 16) {
          state.score += 40;
          state.gauge = Math.min(100, state.gauge + 0.5);
          state.crystals.splice(i, 1);
          continue;
        }
        const pull = 520;
        c.vx = ctx.utils.lerp(c.vx, (dx / Math.max(1, d)) * pull, Math.min(1, dt * 8));
        c.vy = ctx.utils.lerp(c.vy, (dy / Math.max(1, d)) * pull, Math.min(1, dt * 8));
        c.x += c.vx * dt;
        c.y += c.vy * dt;
      }

      ctx.reportScore(state.score);
      if (Math.floor(state.phaseTime * 5) !== Math.floor((state.phaseTime - dt) * 5)) {
        updateHud();
      }
    }

    // Stained-Glass Rose Window Backdrop Renderer
    function drawRoseWindow(cx, cy, radius, rot, accent, secondary) {
      g.save();
      g.translate(cx, cy);
      g.rotate(rot);

      const petals = 12;
      for (let i = 0; i < petals; i++) {
        const a0 = (i * Math.PI * 2) / petals;
        const a1 = ((i + 1) * Math.PI * 2) / petals;
        const mid = (a0 + a1) / 2;

        // Outer stained-glass wedge
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, radius, a0, a1);
        g.closePath();
        g.fillStyle = i % 3 === 0 ? accent : i % 3 === 1 ? secondary : '#3b2463';
        g.globalAlpha = 0.13;
        g.fill();
        g.globalAlpha = 0.45;
        g.strokeStyle = '#0b0714';
        g.lineWidth = 3;
        g.stroke();

        // Inner petal lobe
        g.beginPath();
        g.arc(Math.cos(mid) * radius * 0.62, Math.sin(mid) * radius * 0.62, radius * 0.21, 0, Math.PI * 2);
        g.fillStyle = i % 2 === 0 ? secondary : accent;
        g.globalAlpha = 0.14;
        g.fill();
        g.globalAlpha = 0.4;
        g.strokeStyle = '#0b0714';
        g.lineWidth = 2.5;
        g.stroke();
      }

      // Concentric lead rings
      g.globalAlpha = 0.5;
      g.strokeStyle = '#0b0714';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(0, 0, radius, 0, Math.PI * 2);
      g.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
      g.stroke();

      g.strokeStyle = 'rgba(244, 185, 66, 0.25)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(0, 0, radius - 3, 0, Math.PI * 2);
      g.arc(0, 0, radius * 0.44 - 2, 0, Math.PI * 2);
      g.stroke();

      g.restore();
    }

    function drawStainedBullet(eb) {
      g.save();
      g.translate(eb.x, eb.y);
      const ang = Math.atan2(eb.vy, eb.vx);
      g.rotate(ang);

      // Lead came dark outline + radiant glass core
      g.fillStyle = eb.color;
      g.strokeStyle = '#0b0714';
      g.lineWidth = 2.2;

      if (eb.shape === 'diamond' || eb.shape === 'shard') {
        const l = eb.shape === 'shard' ? eb.r * 1.9 : eb.r * 1.45;
        const w = eb.r * 0.9;
        g.beginPath();
        g.moveTo(l, 0);
        g.lineTo(0, w);
        g.lineTo(-l * 0.8, 0);
        g.lineTo(0, -w);
        g.closePath();
        g.fill();
        g.stroke();
        // Inner specular glass glint
        g.fillStyle = 'rgba(255,255,255,0.72)';
        g.beginPath();
        g.arc(l * 0.15, -w * 0.18, eb.r * 0.26, 0, Math.PI * 2);
        g.fill();
      } else if (eb.shape === 'petal') {
        g.beginPath();
        g.moveTo(eb.r * 1.5, 0);
        g.quadraticCurveTo(0, eb.r * 1.25, -eb.r * 1.1, 0);
        g.quadraticCurveTo(0, -eb.r * 1.25, eb.r * 1.5, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(255, 248, 225, 0.65)';
        g.beginPath();
        g.arc(0, 0, eb.r * 0.34, 0, Math.PI * 2);
        g.fill();
      } else {
        g.beginPath();
        g.arc(0, 0, eb.r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.8)';
        g.beginPath();
        g.arc(-eb.r * 0.25, -eb.r * 0.25, eb.r * 0.35, 0, Math.PI * 2);
        g.fill();
      }

      g.restore();
    }

    function render(timeSec) {
      // Cathedral dark masonry background
      const bg = g.createRadialGradient(W / 2, H * 0.35, 40, W / 2, H / 2, Math.max(W, H) * 0.78);
      bg.addColorStop(0, '#251a3c');
      bg.addColorStop(0.6, '#171124');
      bg.addColorStop(1, '#0c0816');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Subtle gothic side stained-glass strips on wide displays
      if (ax > 90) {
        drawSideStainedPanels(timeSec);
      }

      const sx = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
      const sy = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;

      g.save();
      g.translate(ax + sx, ay + sy);
      g.scale(scale, scale);

      // Clip inside Gothic Cathedral Arena
      g.save();
      g.beginPath();
      g.rect(0, 0, ARENA_W, ARENA_H);
      g.clip();

      // Arena interior gradient
      const ag = g.createLinearGradient(0, 0, 0, ARENA_H);
      ag.addColorStop(0, '#1e1535');
      ag.addColorStop(0.55, '#140e24');
      ag.addColorStop(1, '#1a1026');
      g.fillStyle = ag;
      g.fillRect(0, 0, ARENA_W, ARENA_H);

      // Rotating Rose Window behind Boss
      const sc = SPELL_CARDS[state.phase] || SPELL_CARDS[0];
      drawRoseWindow(ARENA_W / 2, 185, 220, timeSec * 0.12, sc.accent, sc.secondary);
      drawRoseWindow(ARENA_W / 2, 185, 118, -timeSec * 0.22, sc.secondary, sc.accent);

      // Subtle leaded vertical lancet lines
      g.strokeStyle = 'rgba(11, 7, 20, 0.55)';
      g.lineWidth = 3;
      for (let x = 96; x < ARENA_W; x += 96) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, ARENA_H);
        g.stroke();
      }

      // Prism Nova Shockwave
      if (state.novaWave) {
        const nw = state.novaWave;
        const alpha = 1 - nw.r / nw.maxR;
        g.save();
        g.strokeStyle = `rgba(244, 185, 66, ${alpha})`;
        g.lineWidth = 10 * alpha + 2;
        g.beginPath();
        g.arc(nw.x, nw.y, nw.r, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = `rgba(232, 93, 117, ${alpha * 0.7})`;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(nw.x, nw.y, nw.r * 0.86, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Cathedral Lasers
      for (const ls of state.lasers) {
        const ex = ls.ox + Math.cos(ls.angle) * 900;
        const ey = ls.oy + Math.sin(ls.angle) * 900;
        g.save();
        if (ls.telegraph > 0) {
          g.strokeStyle = ls.color;
          g.globalAlpha = 0.35 + Math.sin(timeSec * 28) * 0.2;
          g.lineWidth = 2;
          g.setLineDash([8, 6]);
          g.beginPath();
          g.moveTo(ls.ox, ls.oy);
          g.lineTo(ex, ey);
          g.stroke();
          g.setLineDash([]);
        } else {
          g.strokeStyle = '#0b0714';
          g.lineWidth = ls.width + 6;
          g.beginPath();
          g.moveTo(ls.ox, ls.oy);
          g.lineTo(ex, ey);
          g.stroke();
          g.strokeStyle = ls.color;
          g.lineWidth = ls.width;
          g.beginPath();
          g.moveTo(ls.ox, ls.oy);
          g.lineTo(ex, ey);
          g.stroke();
          g.strokeStyle = '#fff9e6';
          g.lineWidth = ls.width * 0.38;
          g.beginPath();
          g.moveTo(ls.ox, ls.oy);
          g.lineTo(ex, ey);
          g.stroke();
        }
        g.restore();
      }

      // Player Bullets
      for (const pb of state.pBullets) {
        g.save();
        g.translate(pb.x, pb.y);
        g.rotate(Math.atan2(pb.vy, pb.vx));
        g.fillStyle = pb.color;
        g.strokeStyle = '#0b0714';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(pb.r * 2.2, 0);
        g.lineTo(-pb.r, pb.r * 0.9);
        g.lineTo(-pb.r * 0.4, 0);
        g.lineTo(-pb.r, -pb.r * 0.9);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }

      // Magnetized Crystals
      for (const c of state.crystals) {
        g.save();
        g.translate(c.x, c.y);
        g.rotate(timeSec * 5);
        g.fillStyle = '#fde68a';
        g.strokeStyle = '#0b0714';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(0, -5);
        g.lineTo(4, 0);
        g.lineTo(0, 5);
        g.lineTo(-4, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }

      // Boss & Orbiting Stained-Glass Lanterns
      const b = state.boss;
      if (b) {
        if (state.phase === 1) {
          b.orbiters.forEach((orb, idx) => {
            const ox = b.x + Math.cos(orb.ang) * orb.dist;
            const oy = b.y + Math.sin(orb.ang) * orb.dist;
            g.save();
            g.translate(ox, oy);
            g.rotate(timeSec * 2 + idx);
            g.fillStyle = idx === 0 ? '#f4b942' : idx === 1 ? '#e85d75' : '#60a5fa';
            g.strokeStyle = '#0b0714';
            g.lineWidth = 2.5;
            g.beginPath();
            for (let k = 0; k < 6; k++) {
              const a = (k * Math.PI) / 3;
              const rx = Math.cos(a) * 14;
              const ry = Math.sin(a) * 14;
              if (k === 0) g.moveTo(rx, ry);
              else g.lineTo(rx, ry);
            }
            g.closePath();
            g.fill();
            g.stroke();
            g.restore();
          });
        }

        // Boss Ornate Stained-Glass Seraph Motif
        g.save();
        g.translate(b.x, b.y);
        // Rotating halo
        g.save();
        g.rotate(timeSec * 0.9);
        g.strokeStyle = sc.accent;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, b.r + 12, 0, Math.PI * 2);
        g.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          g.beginPath();
          g.moveTo(Math.cos(a) * (b.r + 5), Math.sin(a) * (b.r + 5));
          g.lineTo(Math.cos(a) * (b.r + 18), Math.sin(a) * (b.r + 18));
          g.stroke();
        }
        g.restore();

        // Stained-glass wings
        const wingFlap = Math.sin(timeSec * 3.5) * 6;
        for (const dir of [-1, 1]) {
          g.fillStyle = b.hitFlash > 0 ? '#ffffff' : sc.secondary;
          g.strokeStyle = '#0b0714';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(dir * 12, -4);
          g.lineTo(dir * 58, -28 + wingFlap);
          g.lineTo(dir * 46, 16 + wingFlap * 0.5);
          g.lineTo(dir * 14, 14);
          g.closePath();
          g.fill();
          g.stroke();
        }

        // Core cathedral medallion
        g.fillStyle = b.hitFlash > 0 ? '#ffffff' : sc.accent;
        g.strokeStyle = '#0b0714';
        g.lineWidth = 3.5;
        g.beginPath();
        g.moveTo(0, -32);
        g.lineTo(24, 0);
        g.lineTo(0, 32);
        g.lineTo(-24, 0);
        g.closePath();
        g.fill();
        g.stroke();

        // Inner jewel
        g.fillStyle = '#fff9e6';
        g.beginPath();
        g.arc(0, 0, 9, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.restore();
      }

      // Player Lantern Weaver
      const p = state.player;
      if (p) {
        const blink = p.invuln > 0 && Math.floor(timeSec * 16) % 2 === 0;
        g.save();
        g.translate(p.x, p.y);

        // Graze Ring (vivid in Focus mode, subtle otherwise)
        g.save();
        g.rotate(timeSec * (p.focus ? 2.4 : 0.8));
        g.strokeStyle = p.focus ? 'rgba(244, 185, 66, 0.78)' : 'rgba(244, 185, 66, 0.22)';
        g.lineWidth = p.focus ? 1.8 : 1.2;
        g.setLineDash([6, 5]);
        g.beginPath();
        g.arc(0, 0, p.grazeR, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.restore();

        if (!blink) {
          // Stained-glass avatar cloak
          g.fillStyle = '#e85d75';
          g.strokeStyle = '#0b0714';
          g.lineWidth = 2.4;
          g.beginPath();
          g.moveTo(0, -18);
          g.lineTo(13, 12);
          g.lineTo(0, 6);
          g.lineTo(-13, 12);
          g.closePath();
          g.fill();
          g.stroke();

          // Gold filigree collar
          g.fillStyle = '#f4b942';
          g.beginPath();
          g.moveTo(0, -14);
          g.lineTo(7, 2);
          g.lineTo(0, -1);
          g.lineTo(-7, 2);
          g.closePath();
          g.fill();
        }

        // Exact Danmaku Core Hitbox (always visible in focus, soft glint outside)
        g.fillStyle = p.focus ? '#ffffff' : 'rgba(255,255,255,0.65)';
        g.strokeStyle = '#e85d75';
        g.lineWidth = p.focus ? 2.2 : 1.2;
        g.beginPath();
        g.moveTo(0, -p.hitboxR - 1.5);
        g.lineTo(p.hitboxR + 1.5, 0);
        g.lineTo(0, p.hitboxR + 1.5);
        g.lineTo(-p.hitboxR - 1.5, 0);
        g.closePath();
        g.fill();
        g.stroke();

        g.restore();
      }

      // Enemy Bullets (drawn above player cloak for crystal readability)
      for (const eb of state.eBullets) drawStainedBullet(eb);

      // Glass Shards
      for (const s of state.shards) {
        g.save();
        g.globalAlpha = Math.max(0, s.life / s.maxLife);
        g.translate(s.x, s.y);
        g.rotate(s.rot);
        g.fillStyle = s.color;
        g.strokeStyle = '#0b0714';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(0, -s.size);
        g.lineTo(s.size * 0.7, s.size * 0.6);
        g.lineTo(-s.size * 0.7, s.size * 0.4);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }

      // Floating Texts
      for (const ft of state.floatTexts) {
        g.save();
        g.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        g.fillStyle = ft.color;
        g.strokeStyle = '#0b0714';
        g.lineWidth = 3;
        g.font = "bold 15px 'Georgia', 'Songti SC', serif";
        g.textAlign = 'center';
        g.strokeText(ft.text, ft.x, ft.y);
        g.fillText(ft.text, ft.x, ft.y);
        g.restore();
      }

      // Top Boss HP Bar & Spell Name inside Arena
      if (b) {
        const barW = ARENA_W - 76;
        const bx = 38;
        const by = 18;
        g.fillStyle = 'rgba(11, 7, 20, 0.82)';
        g.fillRect(bx, by, barW, 12);
        const ratio = ctx.utils.clamp(b.hp / b.maxHp, 0, 1);
        const hpGrad = g.createLinearGradient(bx, 0, bx + barW, 0);
        hpGrad.addColorStop(0, sc.secondary);
        hpGrad.addColorStop(1, sc.accent);
        g.fillStyle = hpGrad;
        g.fillRect(bx + 2, by + 2, (barW - 4) * ratio, 8);
        g.strokeStyle = '#f4b942';
        g.lineWidth = 1.6;
        g.strokeRect(bx, by, barW, 12);

        // Spell Card title & remaining phase gems
        g.fillStyle = '#fdf4dc';
        g.font = "bold 13px 'Georgia', 'Songti SC', serif";
        g.textAlign = 'left';
        g.fillText(sc.name, bx, by + 29);

        g.textAlign = 'right';
        let pips = '';
        for (let i = 0; i < SPELL_CARDS.length; i++) {
          pips += i >= state.phase ? '◆ ' : '◇ ';
        }
        g.fillStyle = '#f4b942';
        g.fillText(pips.trim(), bx + barW, by + 29);
      }

      // Bottom Inside-Arena Compact Gauge Bar (always visible at any width)
      const gW = 220;
      const gx = (ARENA_W - gW) / 2;
      const gy = ARENA_H - 22;
      g.fillStyle = 'rgba(11, 7, 20, 0.85)';
      g.fillRect(gx, gy, gW, 11);
      const ready = state.gauge >= 50;
      g.fillStyle = state.gauge >= 99 ? '#f4b942' : ready ? '#e85d75' : '#6d5491';
      g.fillRect(gx + 2, gy + 2, ((gW - 4) * state.gauge) / 100, 7);
      g.strokeStyle = ready ? '#f4b942' : '#584478';
      g.lineWidth = 1.4;
      g.strokeRect(gx, gy, gW, 11);
      // 50% threshold tick
      g.fillStyle = '#fff8e7';
      g.fillRect(gx + gW / 2 - 0.5, gy, 1.5, 11);

      g.fillStyle = ready ? '#f4b942' : '#c9b8e3';
      g.font = "bold 11px 'Georgia', 'Songti SC', serif";
      g.textAlign = 'center';
      g.fillText(
        state.gauge >= 99 ? '圣光满溢！按 [空格] 释放满能彩窗净蚀' : ready ? '圣光反击就绪 [空格 / 左键]' : `擦弹充能 ${Math.floor(state.gauge)}%`,
        ARENA_W / 2,
        gy - 4
      );

      // Phase Announcement Banner
      if (state.phaseBannerTimer > 0 && state.mode === 'playing') {
        const alpha = Math.min(1, state.phaseBannerTimer * 1.4);
        g.save();
        g.globalAlpha = alpha;
        g.fillStyle = 'rgba(16, 10, 28, 0.82)';
        g.fillRect(40, ARENA_H * 0.44 - 34, ARENA_W - 80, 68);
        g.strokeStyle = sc.accent;
        g.lineWidth = 2;
        g.strokeRect(40, ARENA_H * 0.44 - 34, ARENA_W - 80, 68);
        g.fillStyle = sc.accent;
        g.font = "11px 'Georgia', serif";
        g.textAlign = 'center';
        g.fillText(sc.en, ARENA_W / 2, ARENA_H * 0.44 - 10);
        g.fillStyle = '#fff8e7';
        g.font = "bold 22px 'Georgia', 'Songti SC', serif";
        g.fillText(sc.name, ARENA_W / 2, ARENA_H * 0.44 + 18);
        g.restore();
      }

      g.restore(); // end clip

      // Ornate Gothic Brass & Lead Frame around Arena
      g.strokeStyle = '#0b0714';
      g.lineWidth = 8;
      g.strokeRect(0, 0, ARENA_W, ARENA_H);
      g.strokeStyle = '#f4b942';
      g.lineWidth = 2.2;
      g.strokeRect(2, 2, ARENA_W - 4, ARENA_H - 4);
      // Corner rosettes
      for (const [cx, cy] of [[0, 0], [ARENA_W, 0], [0, ARENA_H], [ARENA_W, ARENA_H]]) {
        g.fillStyle = '#171124';
        g.strokeStyle = '#f4b942';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(cx, cy, 8, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }

      g.restore();
    }

    function drawSideStainedPanels() {
      const panelW = Math.min(220, ax - 28);
      if (panelW < 110) return;
      const py = ay + 24;
      const ph = Math.min(310, ARENA_H * scale - 48);

      // Left Cathedral Status Panel
      const lx = ax - panelW - 16;
      g.save();
      g.fillStyle = 'rgba(20, 14, 36, 0.85)';
      g.strokeStyle = 'rgba(244, 185, 66, 0.55)';
      g.lineWidth = 1.6;
      g.fillRect(lx, py, panelW, ph);
      g.strokeRect(lx, py, panelW, ph);

      g.fillStyle = '#f4b942';
      g.font = "bold 14px 'Georgia', 'Songti SC', serif";
      g.textAlign = 'center';
      g.fillText('圣殿织梦录', lx + panelW / 2, py + 28);

      g.textAlign = 'left';
      g.fillStyle = '#e6d8c3';
      g.font = "13px 'Georgia', 'Songti SC', serif";
      g.fillText(`得分：${state.score}`, lx + 16, py + 62);
      g.fillText(`擦弹：${state.graze} 次`, lx + 16, py + 88);
      g.fillText(`圣光：${Math.floor(state.gauge)}%`, lx + 16, py + 114);
      g.fillStyle = '#e85d75';
      g.fillText(`生命：${'♦ '.repeat(state.lives)}${'◇ '.repeat(state.maxLives - state.lives)}`, lx + 16, py + 144);

      g.fillStyle = 'rgba(244, 185, 66, 0.7)';
      g.font = "11px 'Georgia', 'Songti SC', serif";
      g.fillText('操作说明', lx + 16, py + 186);
      g.fillStyle = '#c8badc';
      g.fillText('WASD / 方向键：移动', lx + 16, py + 208);
      g.fillText('Shift：慢速聚焦核心', lx + 16, py + 228);
      g.fillText('空格 / X：彩窗反击', lx + 16, py + 248);

      // Right Decorative Stained-Glass Lancet Window
      const rx = ax + ARENA_W * scale + 16;
      g.fillStyle = 'rgba(20, 14, 36, 0.72)';
      g.strokeStyle = 'rgba(244, 185, 66, 0.45)';
      g.fillRect(rx, py, panelW, ph);
      g.strokeRect(rx, py, panelW, ph);

      // Stained glass mosaic diamonds inside right lancet
      const cols = 3;
      const rows = 5;
      const cw = (panelW - 24) / cols;
      const ch = (ph - 24) / rows;
      const palette = ['#f4b942', '#e85d75', '#60a5fa', '#c084fc', '#2ec4b6'];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = rx + 12 + c * cw + cw / 2;
          const cy = py + 12 + r * ch + ch / 2;
          g.fillStyle = palette[(r * 3 + c + state.phase) % palette.length];
          g.globalAlpha = 0.18 + (r === state.phase ? 0.18 : 0);
          g.beginPath();
          g.moveTo(cx, cy - ch * 0.44);
          g.lineTo(cx + cw * 0.44, cy);
          g.lineTo(cx, cy + ch * 0.44);
          g.lineTo(cx - cw * 0.44, cy);
          g.closePath();
          g.fill();
          g.globalAlpha = 0.65;
          g.strokeStyle = '#0b0714';
          g.lineWidth = 2;
          g.stroke();
        }
      }
      g.restore();
    }

    // Boot
    resetEntities();
    state.mode = 'title';
    showTitleOverlay();

    ctx.raf((dt, timeSec) => {
      update(dt);
      render(timeSec);
    });

    return {
      restart,
      destroy() {},
    };
  },
};
