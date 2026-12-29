// p124 - 双人合体机甲·上下分治 (Mecha Split Pilot)
// Visual Style: 1980s super-robot pixel/anime HUD (1980s 超级系机甲动画)
// Palette: ['#0b1024', '#e63946', '#f1f5f9', '#38bdf8', '#facc15']
// Core mechanic: Co-op giant Super Robot! P1 pilots legs, movement & jet-boost dodge (WASD+F);
// P2 pilots upper-body dual plasma cannons, 360° aim & reflecting Aegis energy shield (IJKL/Arrows+O).
// Defeat 3 escalating kaiju bosses together and trigger the Co-op Chest Hyper Beam!

export default {
  id: 'p124',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const LW = 1280;
    const LH = 720;
    const TAU = Math.PI * 2;
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
    const font = (px, w = 800) => `${w} ${Math.max(10, Math.round(px))}px ${FONT}`;

    const PAL = {
      space: '#0b1024',
      grid: '#182447',
      crimson: '#e63946',
      titanium: '#f1f5f9',
      steel: '#64748b',
      cyan: '#38bdf8',
      gold: '#facc15',
      kaiju1: '#a855f7',
      kaiju2: '#f97316',
      kaiju3: '#ec4899',
      emerald: '#22c55e',
    };

    const sm = (k, v, ms = 18, rst = 240) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getTargetBosses() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (cfg && cfg.targetScore > 0) return clamp(Math.round(cfg.targetScore), 1, 6);
      return 3;
    }

    function rr(g, x, y, w, h, r) {
      const k = Math.min(r, w * 0.5, h * 0.5);
      g.beginPath();
      g.moveTo(x + k, y);
      g.lineTo(x + w - k, y);
      g.quadraticCurveTo(x + w, y, x + w, y + k);
      g.lineTo(x + w, y + h - k);
      g.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
      g.lineTo(x + k, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - k);
      g.lineTo(x, y + k);
      g.quadraticCurveTo(x, y, x + k, y);
      g.closePath();
    }

    function wrapAng(a) {
      let d = (a + Math.PI) % TAU;
      if (d < 0) d += TAU;
      return d - Math.PI;
    }

    // Deterministic starfield & skyline grid
    const stars = [];
    for (let i = 0; i < 64; i++) {
      stars.push({
        x: (i * 197 + 43) % LW,
        y: 60 + ((i * 131 + 19) % 580),
        s: 1 + (i % 3),
        ph: i * 0.7,
      });
    }

    const BOSS_SPECS = [
      { name: 'STAGE 1 · 电浆甲壳兽 VOLT-CRAB', hp: 520, col: PAL.kaiju1, r: 58, style: 0 },
      { name: 'STAGE 2 · 烈焰双翼龙 PYRO-WYVERN', hp: 720, col: PAL.kaiju2, r: 62, style: 1 },
      { name: 'STAGE 3 · 深空机皇 OMEGA-KAISER', hp: 960, col: PAL.kaiju3, r: 68, style: 2 },
    ];

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function playLaser() {
      ctx.audio.playTone(760, 0.06, 'sawtooth', 0.08, 340);
    }
    function playDash() {
      ctx.audio.playNoise(0.14, 0.2, 400, 3200);
      ctx.audio.playTone(220, 0.14, 'triangle', 0.15, 540);
    }
    function playShield() {
      ctx.audio.playTone(420, 0.16, 'sine', 0.16, 880);
    }
    function playReflect() {
      ctx.audio.playTone(980, 0.12, 'triangle', 0.22, 1560);
      ctx.audio.playNoise(0.05, 0.16, 1800, 7000);
    }
    function playBeam() {
      ctx.audio.playNoise(0.65, 0.35, 180, 4200);
      ctx.audio.playTone(180, 0.65, 'sawtooth', 0.24, 620);
      ctx.audio.playTone(360, 0.65, 'triangle', 0.18, 920);
    }
    function playBossBoom() {
      ctx.audio.playNoise(0.5, 0.45, 50, 1100);
      ctx.audio.playTone(110, 0.45, 'sawtooth', 0.26, 38);
    }
    function playWin() {
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.28, 'square', 0.14), i * 110);
      });
    }

    function addCallout(text, x, y, color, size = 26) {
      S.callouts.push({ text, x, y, color, size, life: 1.15, max: 1.15 });
      if (S.callouts.length > 8) S.callouts.shift();
    }
    function addSparks(x, y, col, n = 12, spd = 220) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = spd * (0.35 + Math.random() * 0.75);
        S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, sz: 3 + Math.random() * 4, life: 0.4 + Math.random() * 0.25, max: 0.65 });
      }
      if (S.particles.length > 180) S.particles.splice(0, S.particles.length - 180);
    }

    function spawnBoss(stageIdx) {
      const spec = BOSS_SPECS[stageIdx % BOSS_SPECS.length];
      const scaleHp = Math.round(spec.hp * (1 + Math.floor(stageIdx / 3) * 0.35));
      S.boss = {
        idx: stageIdx,
        name: spec.name,
        style: spec.style,
        col: spec.col,
        x: LW * 0.78,
        y: LH * 0.5,
        vx: 0,
        vy: 0,
        r: spec.r,
        hp: scaleHp,
        maxHp: scaleHp,
        hitFlash: 0,
        atkCd: 1.6,
        pattern: 0,
        slam: null,
        phaseT: 0,
      };
      S.bannerT = 2.0;
      S.bannerTitle = spec.name;
      S.bannerSub = 'P1喷射闪避踩核 · P2瞄准火力+护盾弹反 · 满能双按F+O超电磁炮!';
    }

    function resetMatch() {
      const targetBosses = getTargetBosses();
      held.clear();
      S = {
        phase: 'play', // 'play' | 'inter' | 'over'
        won: false,
        time: 0,
        overT: 0,
        interT: 0,
        shake: 0,
        targetBosses,
        defeated: 0,
        score: 0,
        reflects: 0,
        hyperCount: 0,
        mech: {
          x: 270,
          y: LH * 0.5,
          vx: 0,
          vy: 0,
          hp: 100,
          maxHp: 100,
          aim: 0,
          fireCd: 0,
          dashT: 0,
          dashCd: 0,
          invuln: 0,
          shieldT: 0,
          shieldCd: 0,
          hyper: 35,
          beamT: 0,
          p1HyperTap: -9,
          p2HyperTap: -9,
          afterimages: [],
        },
        boss: null,
        pShots: [],
        eShots: [],
        aoes: [],
        cores: [],
        particles: [],
        callouts: [],
        bannerT: 0,
        bannerTitle: '',
        bannerSub: '',
      };
      spawnBoss(0);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      ctx.setHudInfo(`合体机甲 · 怪兽 ${S.defeated}/${S.targetBosses} · 装甲 ${Math.ceil(S.mech.hp)}% · 合体能量 ${Math.floor(S.mech.hyper)}%`);
    }

    function tryHyperBeam(who) {
      const m = S.mech;
      if (m.hyper < 100 || m.beamT > 0) return false;
      if (who === 1) m.p1HyperTap = S.time;
      else m.p2HyperTap = S.time;
      if (Math.abs(m.p1HyperTap - m.p2HyperTap) <= 0.65) {
        m.hyper = 0;
        m.beamT = 1.15;
        m.invuln = Math.max(m.invuln, 1.3);
        S.shake = 18;
        S.hyperCount += 1;
        S.score += 350;
        playBeam();
        addCallout('★ 合体超电磁炮 FULL BURST! ★', LW * 0.5, 165, PAL.gold, 34);
        return true;
      }
      addCallout(who === 1 ? 'P1能量锁定! 等P2按O发射!' : 'P2能量锁定! 等P1按F发射!', m.x, m.y - 68, PAL.gold, 22);
      return false;
    }

    function triggerDash() {
      const m = S.mech;
      if (m.hyper >= 100 && tryHyperBeam(1)) return;
      if (m.dashCd > 0) return;
      let dx = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      let dy = (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0);
      const len = Math.hypot(dx, dy);
      if (len > 0.01) { dx /= len; dy /= len; }
      else { dx = Math.cos(m.aim); dy = Math.sin(m.aim); }
      m.vx = dx * 690;
      m.vy = dy * 690;
      m.dashT = 0.22;
      m.dashCd = 1.25;
      m.invuln = Math.max(m.invuln, 0.34);
      playDash();
      addSparks(m.x, m.y + 18, PAL.cyan, 10, 180);
    }

    function triggerShield() {
      const m = S.mech;
      if (m.hyper >= 100 && tryHyperBeam(2)) return;
      if (m.shieldCd > 0) return;
      m.shieldT = 0.92;
      m.shieldCd = 2.6;
      playShield();
      addCallout('神盾展开!', m.x, m.y - 54, PAL.cyan, 20);
    }

    function damageMech(dmg) {
      const m = S.mech;
      if (m.invuln > 0 || S.phase !== 'play') return;
      m.hp -= dmg;
      m.invuln = 0.75;
      S.shake = 12;
      ctx.audio.sfx('hit');
      addSparks(m.x, m.y, PAL.crimson, 14, 240);
      if (m.hp <= 0) {
        m.hp = 0;
        S.phase = 'over';
        S.won = false;
        S.overT = 0;
        playBossBoom();
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('gameover');
        updateHud();
      }
    }

    function damageBoss(dmg, x, y, reflected = false) {
      const b = S.boss;
      if (!b || b.hp <= 0) return;
      b.hp -= dmg;
      b.hitFlash = 1;
      S.score += Math.round(dmg * (reflected ? 2 : 0.8));
      addSparks(x, y, reflected ? PAL.gold : PAL.cyan, reflected ? 14 : 5, reflected ? 260 : 150);
      if (b.hp <= 0) {
        b.hp = 0;
        S.defeated += 1;
        S.score += 500;
        S.shake = 22;
        playBossBoom();
        addSparks(b.x, b.y, b.col, 38, 360);
        addSparks(b.x, b.y, PAL.gold, 24, 280);
        addCallout(`${b.name.split(' ')[2]} 击破!`, b.x, b.y - 60, PAL.gold, 34);
        S.eShots = [];
        S.aoes = [];
        if (S.defeated >= S.targetBosses) {
          S.phase = 'over';
          S.won = true;
          S.overT = 0;
          S.score += Math.round(S.mech.hp * 8);
          playWin();
          ctx.reportScore(Math.round(S.score));
          ctx.reportState('won');
        } else {
          S.phase = 'inter';
          S.interT = 2.1;
          S.mech.hp = Math.min(S.mech.maxHp, S.mech.hp + 25);
          ctx.reportScore(Math.round(S.score));
        }
        updateHud();
      }
    }

    function fireBossAttack(b) {
      const m = S.mech;
      const toMech = Math.atan2(m.y - b.y, m.x - b.x);
      b.pattern = (b.pattern + 1) % 3;

      if (b.pattern === 0) {
        // Fan of reflectable plasma orbs
        const count = 4 + b.style * 2;
        const spread = 0.85 + b.style * 0.15;
        for (let i = 0; i < count; i++) {
          const a = toMech - spread * 0.5 + (spread * i) / (count - 1);
          const spd = 250 + b.style * 40;
          S.eShots.push({
            id: S.time * 100 + i,
            x: b.x + Math.cos(a) * b.r,
            y: b.y + Math.sin(a) * b.r,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            r: 13,
            dmg: 14,
            col: b.col,
            reflected: false,
          });
        }
        ctx.audio.playTone(220, 0.18, 'sawtooth', 0.14, 120);
      } else if (b.pattern === 1) {
        // Telegraphed ground shockwave AoE rings (P1 must jet-boost out!)
        const rings = 2 + b.style;
        for (let i = 0; i < rings; i++) {
          const tx = i === 0 ? m.x : clamp(m.x + (Math.random() - 0.5) * 320, 120, LW - 120);
          const ty = i === 0 ? m.y : clamp(m.y + (Math.random() - 0.5) * 260, 120, LH - 110);
          S.aoes.push({ x: tx, y: ty, r: 78 + b.style * 10, t: 1.15, max: 1.15, burst: false });
        }
        ctx.audio.playTone(160, 0.24, 'square', 0.12, 320);
      } else {
        // Spiral radial ring + drop an Energy Core for P1 to stomp!
        const n = 8 + b.style * 3;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + b.phaseT;
          const spd = 215 + b.style * 35;
          S.eShots.push({
            id: S.time * 100 + i + 20,
            x: b.x + Math.cos(a) * b.r,
            y: b.y + Math.sin(a) * b.r,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            r: 11,
            dmg: 12,
            col: PAL.gold,
            reflected: false,
          });
        }
        if (S.cores.length < 3) {
          S.cores.push({
            x: 160 + Math.random() * 520,
            y: 140 + Math.random() * 440,
            life: 10,
          });
        }
        ctx.audio.playTone(300, 0.22, 'triangle', 0.15, 180);
      }
    }

    function step(h) {
      S.time += h;
      if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - h);
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 34 * h);

      for (let i = S.particles.length - 1; i >= 0; i--) {
        const p = S.particles[i];
        p.life -= h;
        p.x += p.vx * h;
        p.y += p.vy * h;
        if (p.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.callouts.length - 1; i >= 0; i--) {
        const co = S.callouts[i];
        co.life -= h;
        co.y -= 28 * h;
        if (co.life <= 0) S.callouts.splice(i, 1);
      }

      if (S.phase === 'over') {
        S.overT += h;
        return;
      }
      if (S.phase === 'inter') {
        S.interT -= h;
        if (S.interT <= 0) {
          S.phase = 'play';
          spawnBoss(S.defeated);
          updateHud();
        }
        return;
      }

      const m = S.mech;
      if (m.dashCd > 0) m.dashCd = Math.max(0, m.dashCd - h);
      if (m.invuln > 0) m.invuln = Math.max(0, m.invuln - h);
      if (m.shieldT > 0) m.shieldT = Math.max(0, m.shieldT - h);
      if (m.shieldCd > 0) m.shieldCd = Math.max(0, m.shieldCd - h);
      if (m.fireCd > 0) m.fireCd = Math.max(0, m.fireCd - h);

      // P1: Lower-body movement + thruster dash
      const mx = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      const my = (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0);
      if (m.dashT > 0) {
        m.dashT -= h;
        if (Math.random() < 0.65) m.afterimages.push({ x: m.x, y: m.y, life: 0.22 });
      } else {
        const ml = Math.hypot(mx, my) || 1;
        const spd = 255;
        m.vx = lerp(m.vx, mx ? (mx / ml) * spd : 0, 11 * h);
        m.vy = lerp(m.vy, my ? (my / ml) * spd : 0, 11 * h);
      }
      m.x = clamp(m.x + m.vx * h, 64, LW - 64);
      m.y = clamp(m.y + m.vy * h, 102, LH - 78);

      for (let i = m.afterimages.length - 1; i >= 0; i--) {
        m.afterimages[i].life -= h;
        if (m.afterimages[i].life <= 0) m.afterimages.splice(i, 1);
      }

      // P2: Upper-body 360° plasma turret aiming & continuous fire while aiming!
      const ax = ((held.has('ArrowRight') || held.has('KeyL')) ? 1 : 0) - ((held.has('ArrowLeft') || held.has('KeyJ')) ? 1 : 0);
      const ay = ((held.has('ArrowDown') || held.has('KeyK')) ? 1 : 0) - ((held.has('ArrowUp') || held.has('KeyI')) ? 1 : 0);
      if (ax !== 0 || ay !== 0) {
        const targetAng = Math.atan2(ay, ax);
        const diff = wrapAng(targetAng - m.aim);
        m.aim += clamp(diff, -9.5 * h, 9.5 * h);
      }
      // Dual plasma cannon auto-fires when P2 aims or taps continuously
      if ((ax !== 0 || ay !== 0) && m.fireCd <= 0 && m.beamT <= 0) {
        m.fireCd = 0.14;
        const ca = Math.cos(m.aim);
        const sa = Math.sin(m.aim);
        const px = -sa * 16;
        const py = ca * 16;
        for (const side of [-1, 1]) {
          S.pShots.push({
            x: m.x + ca * 34 + px * side,
            y: m.y + sa * 34 + py * side,
            vx: ca * 760,
            vy: sa * 760,
            dmg: 11,
            life: 1.4,
          });
        }
        playLaser();
      }

      // Co-op Hyper Beam active damage along aim ray
      if (m.beamT > 0) {
        m.beamT -= h;
        const b = S.boss;
        if (b && b.hp > 0) {
          const dx = b.x - m.x;
          const dy = b.y - m.y;
          const along = dx * Math.cos(m.aim) + dy * Math.sin(m.aim);
          const perp = Math.abs(-dx * Math.sin(m.aim) + dy * Math.cos(m.aim));
          if (along > 0 && perp < b.r + 36) {
            damageBoss(220 * h, b.x, b.y, true);
          }
        }
        // Vaporize enemy projectiles inside beam
        for (let i = S.eShots.length - 1; i >= 0; i--) {
          const es = S.eShots[i];
          const dx = es.x - m.x;
          const dy = es.y - m.y;
          const along = dx * Math.cos(m.aim) + dy * Math.sin(m.aim);
          const perp = Math.abs(-dx * Math.sin(m.aim) + dy * Math.cos(m.aim));
          if (along > 0 && perp < 46) S.eShots.splice(i, 1);
        }
      }

      // Boss AI
      const b = S.boss;
      if (b && b.hp > 0) {
        b.phaseT += h;
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - 6 * h);
        const tx = LW * 0.72 + Math.sin(b.phaseT * (0.9 + b.style * 0.25)) * 180;
        const ty = LH * 0.5 + Math.cos(b.phaseT * (1.2 + b.style * 0.2)) * 175;
        b.x = lerp(b.x, tx, 2.2 * h);
        b.y = lerp(b.y, ty, 2.2 * h);

        b.atkCd -= h;
        if (b.atkCd <= 0) {
          fireBossAttack(b);
          b.atkCd = Math.max(1.15, 2.15 - b.style * 0.3);
        }
        // Contact damage
        if (Math.hypot(m.x - b.x, m.y - b.y) < b.r + 30) {
          damageMech(14);
        }
      }

      // Player plasma shots
      for (let i = S.pShots.length - 1; i >= 0; i--) {
        const s = S.pShots[i];
        s.x += s.vx * h;
        s.y += s.vy * h;
        s.life -= h;
        if (b && b.hp > 0 && Math.hypot(s.x - b.x, s.y - b.y) < b.r + 8) {
          m.hyper = Math.min(100, m.hyper + 1.1);
          damageBoss(s.dmg, s.x, s.y, false);
          S.pShots.splice(i, 1);
          continue;
        }
        if (s.life <= 0 || s.x < 0 || s.x > LW || s.y < 0 || s.y > LH) S.pShots.splice(i, 1);
      }

      // Enemy shots + P2 Aegis Shield Reflect!
      for (let i = S.eShots.length - 1; i >= 0; i--) {
        const s = S.eShots[i];
        s.x += s.vx * h;
        s.y += s.vy * h;
        if (s.reflected) {
          if (b && b.hp > 0 && Math.hypot(s.x - b.x, s.y - b.y) < b.r + s.r) {
            damageBoss(52, s.x, s.y, true);
            addCallout('神盾反弹! -52', b.x, b.y - b.r - 12, PAL.gold, 22);
            S.eShots.splice(i, 1);
            continue;
          }
        } else {
          const dd = Math.hypot(s.x - m.x, s.y - m.y);
          if (m.shieldT > 0 && dd < 68 && dd > 18) {
            const angToShot = Math.atan2(s.y - m.y, s.x - m.x);
            if (Math.abs(wrapAng(angToShot - m.aim)) < 1.15) {
              s.reflected = true;
              const retAng = b ? Math.atan2(b.y - s.y, b.x - s.x) : m.aim;
              s.vx = Math.cos(retAng) * 680;
              s.vy = Math.sin(retAng) * 680;
              s.col = PAL.gold;
              m.hyper = Math.min(100, m.hyper + 14);
              S.reflects += 1;
              playReflect();
              addSparks(s.x, s.y, PAL.gold, 10, 220);
              continue;
            }
          }
          if (dd < 26 + s.r) {
            damageMech(s.dmg);
            S.eShots.splice(i, 1);
            continue;
          }
        }
        if (s.x < -60 || s.x > LW + 60 || s.y < -60 || s.y > LH + 60) S.eShots.splice(i, 1);
      }

      // AoE telegraphed strikes
      for (let i = S.aoes.length - 1; i >= 0; i--) {
        const a = S.aoes[i];
        a.t -= h;
        if (a.t <= 0) {
          addSparks(a.x, a.y, PAL.crimson, 16, 260);
          S.shake = Math.max(S.shake, 7);
          ctx.audio.playNoise(0.14, 0.22, 120, 1400);
          if (Math.hypot(m.x - a.x, m.y - a.y) < a.r + 18) {
            damageMech(18);
          }
          S.aoes.splice(i, 1);
        }
      }

      // Energy Cores (P1 steps on them for +24% Hyper + 10 HP!)
      for (let i = S.cores.length - 1; i >= 0; i--) {
        const cr = S.cores[i];
        cr.life -= h;
        if (Math.hypot(m.x - cr.x, m.y - cr.y) < 42) {
          m.hyper = Math.min(100, m.hyper + 24);
          m.hp = Math.min(m.maxHp, m.hp + 8);
          S.score += 80;
          addCallout('拾取能量核! +24% 充能', cr.x, cr.y - 24, PAL.emerald, 22);
          ctx.audio.playTone(660, 0.14, 'triangle', 0.18, 990);
          S.cores.splice(i, 1);
          continue;
        }
        if (cr.life <= 0) S.cores.splice(i, 1);
      }

      ctx.reportScore(Math.round(S.score));
      updateHud();
    }

    function drawMech() {
      const m = S.mech;
      const mx = sm('mech_x', m.x, 18, 220);
      const my = sm('mech_y', m.y, 18, 220);
      const aim = sm('mech_aim', m.aim, 0.35, 2.2);

      // Dash afterimages
      for (const ai of m.afterimages) {
        c.save();
        c.globalAlpha = ai.life * 2.2;
        c.fillStyle = PAL.cyan;
        c.beginPath();
        c.arc(ai.x, ai.y, 26, 0, TAU);
        c.fill();
        c.restore();
      }

      c.save();
      c.translate(mx, my);
      if (m.invuln > 0 && Math.floor(S.time * 18) % 2 === 0) c.globalAlpha = 0.5;

      // P1 Lower Legs & Jet Thrusters
      const legSwing = Math.sin(S.time * 12) * clamp(Math.hypot(m.vx, m.vy) / 220, 0, 1) * 7;
      c.fillStyle = PAL.crimson;
      rr(c, -22, 8 + legSwing, 16, 26, 4); c.fill();
      rr(c, 6, 8 - legSwing, 16, 26, 4); c.fill();
      // Thruster flame
      if (m.dashT > 0 || Math.hypot(m.vx, m.vy) > 40) {
        c.fillStyle = PAL.cyan;
        c.beginPath();
        c.moveTo(-16, 34); c.lineTo(-10, 46 + (m.dashT > 0 ? 18 : 4)); c.lineTo(-4, 34);
        c.moveTo(4, 34); c.lineTo(10, 46 + (m.dashT > 0 ? 18 : 4)); c.lineTo(16, 34);
        c.fill();
      }

      // Main Super-Robot Torso (Titanium White + Gold Chest Core)
      c.fillStyle = PAL.titanium;
      rr(c, -24, -22, 48, 36, 7);
      c.fill();
      c.strokeStyle = PAL.crimson;
      c.lineWidth = 3;
      c.stroke();

      // Gold V-Fin & Chest Core
      c.fillStyle = m.hyper >= 100 ? PAL.gold : PAL.cyan;
      c.beginPath();
      c.arc(0, -4, 9, 0, TAU);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-16, -26); c.lineTo(0, -18); c.lineTo(16, -26);
      c.stroke();

      // P2 Rotating Shoulder Dual Plasma Cannons
      c.save();
      c.rotate(aim);
      c.fillStyle = '#334155';
      c.fillRect(6, -24, 32, 10);
      c.fillRect(6, 14, 32, 10);
      c.fillStyle = PAL.cyan;
      c.fillRect(34, -23, 8, 8);
      c.fillRect(34, 15, 8, 8);

      // Directional Aegis Energy Shield
      if (m.shieldT > 0) {
        c.strokeStyle = PAL.cyan;
        c.lineWidth = 7;
        c.beginPath();
        c.arc(0, 0, 56, -1.05, 1.05);
        c.stroke();
        c.strokeStyle = '#fff';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(0, 0, 56, -1.0, 1.0);
        c.stroke();
      }

      // Co-op Hyper Beam!
      if (m.beamT > 0) {
        const bw = 44 + Math.sin(S.time * 48) * 10;
        c.fillStyle = 'rgba(250,204,21,0.35)';
        c.fillRect(16, -bw, 1300, bw * 2);
        c.fillStyle = PAL.cyan;
        c.fillRect(16, -bw * 0.55, 1300, bw * 1.1);
        c.fillStyle = '#ffffff';
        c.fillRect(16, -bw * 0.25, 1300, bw * 0.5);
      }
      c.restore();

      c.restore();
    }

    function drawBoss() {
      const b = S.boss;
      if (!b || b.hp <= 0) return;
      const bx = sm('boss_x', b.x, 16, 200);
      const by = sm('boss_y', b.y, 16, 200);

      c.save();
      c.translate(bx, by);
      const pulse = 1 + Math.sin(S.time * 5) * 0.04;
      c.scale(pulse, pulse);

      // Menacing aura
      c.fillStyle = 'rgba(230,57,70,0.16)';
      c.beginPath();
      c.arc(0, 0, b.r + 18, 0, TAU);
      c.fill();

      // Kaiju body silhouette (3 distinct boss designs)
      c.fillStyle = b.hitFlash > 0.2 ? '#ffffff' : b.col;
      c.strokeStyle = '#0f172a';
      c.lineWidth = 4;
      if (b.style === 0) {
        // Volt-Crab: wide armored carapace + twin pincers
        c.beginPath();
        c.ellipse(0, 0, b.r, b.r * 0.78, 0, 0, TAU);
        c.fill(); c.stroke();
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.arc(-b.r * 0.85, -34, 20, 0.3, TAU - 0.3);
        c.arc(-b.r * 0.85, 34, 20, 0.3, TAU - 0.3);
        c.fill();
      } else if (b.style === 1) {
        // Pyro-Wyvern: sweeping bat-like wings
        c.beginPath();
        c.moveTo(-b.r, 0);
        c.lineTo(10, -b.r * 1.25);
        c.lineTo(b.r * 0.8, -22);
        c.lineTo(b.r * 0.8, 22);
        c.lineTo(10, b.r * 1.25);
        c.closePath();
        c.fill(); c.stroke();
      } else {
        // Omega-Kaiser: octagonal cosmic dreadnought + spinning rings
        c.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + S.time * 0.6;
          const px = Math.cos(a) * b.r;
          const py = Math.sin(a) * b.r;
          if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath();
        c.fill(); c.stroke();
      }

      // Glowing Kaiju Core Eye
      c.fillStyle = '#0b1024';
      c.beginPath();
      c.arc(-14, 0, 20, 0, TAU);
      c.fill();
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.arc(-18, 0, 10, 0, TAU);
      c.fill();

      c.restore();

      // Boss HP bar above boss
      const bw = 240;
      c.fillStyle = 'rgba(11,16,36,0.85)';
      rr(c, bx - bw * 0.5, by - b.r - 34, bw, 14, 5);
      c.fill();
      c.fillStyle = b.col;
      rr(c, bx - bw * 0.5 + 2, by - b.r - 32, (bw - 4) * clamp(b.hp / b.maxHp, 0, 1), 10, 4);
      c.fill();
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = '#060914';
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      if (S.shake > 0.1) {
        c.translate(Math.sin(S.time * 91) * S.shake, Math.cos(S.time * 77) * S.shake);
      }

      // Deep space + 80s retro anime grid
      c.fillStyle = PAL.space;
      c.fillRect(0, 0, LW, LH);
      c.strokeStyle = PAL.grid;
      c.lineWidth = 1.5;
      const off = (S.time * 48) % 64;
      for (let x = -off; x < LW; x += 64) {
        c.beginPath(); c.moveTo(x, 56); c.lineTo(x, LH - 38); c.stroke();
      }
      for (let y = 56; y < LH - 38; y += 64) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(LW, y); c.stroke();
      }
      for (const st of stars) {
        c.fillStyle = 'rgba(241,245,249,0.55)';
        c.fillRect(st.x, st.y, st.s, st.s);
      }

      // AoE telegraphs
      for (const a of S.aoes) {
        const prog = 1 - a.t / a.max;
        c.save();
        c.fillStyle = 'rgba(230,57,70,0.18)';
        c.beginPath(); c.arc(a.x, a.y, a.r, 0, TAU); c.fill();
        c.strokeStyle = PAL.crimson;
        c.lineWidth = 3;
        c.stroke();
        c.strokeStyle = PAL.gold;
        c.beginPath(); c.arc(a.x, a.y, a.r * prog, 0, TAU); c.stroke();
        c.restore();
      }

      // Energy Cores
      for (const cr of S.cores) {
        const pulse = 14 + Math.sin(S.time * 9) * 3;
        c.fillStyle = 'rgba(34,197,94,0.28)';
        c.beginPath(); c.arc(cr.x, cr.y, pulse + 10, 0, TAU); c.fill();
        c.fillStyle = PAL.emerald;
        c.beginPath();
        c.moveTo(cr.x, cr.y - pulse); c.lineTo(cr.x + pulse, cr.y);
        c.lineTo(cr.x, cr.y + pulse); c.lineTo(cr.x - pulse, cr.y);
        c.closePath(); c.fill();
      }

      // Shots
      for (const s of S.pShots) {
        c.fillStyle = PAL.cyan;
        c.beginPath(); c.arc(s.x, s.y, 5, 0, TAU); c.fill();
      }
      for (const s of S.eShots) {
        c.fillStyle = s.col;
        c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.stroke();
      }

      drawBoss();
      drawMech();

      // Particles & Callouts
      for (const p of S.particles) {
        c.fillStyle = p.col;
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillRect(p.x - p.sz * 0.5, p.y - p.sz * 0.5, p.sz, p.sz);
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.max, 0, 1);
        c.font = font(co.size, 900);
        c.textAlign = 'center';
        c.strokeStyle = '#0b1024';
        c.lineWidth = 5;
        c.strokeText(co.text, co.x, co.y);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }

      drawHud();

      if (S.bannerT > 0) {
        c.save();
        c.globalAlpha = clamp(S.bannerT, 0, 1);
        c.fillStyle = 'rgba(11,16,36,0.9)';
        rr(c, LW * 0.5 - 330, 108, 660, 88, 10);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.gold;
        c.font = font(26, 900);
        c.textAlign = 'center';
        c.fillText(S.bannerTitle, LW * 0.5, 142);
        c.fillStyle = PAL.titanium;
        c.font = font(14, 700);
        c.fillText(S.bannerSub, LW * 0.5, 174);
        c.restore();
      }

      if (S.phase === 'over') drawOverCard();
      c.restore();
    }

    function drawHud() {
      c.fillStyle = '#090e1f';
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.crimson;
      c.fillRect(0, 54, LW, 2);

      // Mech HP
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.titanium;
      c.font = font(15, 900);
      c.fillText('装甲 HP', 20, 28);
      c.fillStyle = '#1e293b';
      rr(c, 90, 18, 170, 20, 5); c.fill();
      c.fillStyle = S.mech.hp > 35 ? PAL.emerald : PAL.crimson;
      rr(c, 90, 18, 170 * clamp(S.mech.hp / S.mech.maxHp, 0, 1), 20, 5); c.fill();

      // Hyper Beam Gauge (center)
      const full = S.mech.hyper >= 100;
      c.fillStyle = '#1e293b';
      rr(c, LW * 0.5 - 150, 16, 300, 24, 6); c.fill();
      c.fillStyle = full ? PAL.gold : PAL.cyan;
      rr(c, LW * 0.5 - 150, 16, 300 * clamp(S.mech.hyper / 100, 0, 1), 24, 6); c.fill();
      c.fillStyle = full ? '#0b1024' : PAL.titanium;
      c.font = font(14, 900);
      c.textAlign = 'center';
      c.fillText(full ? '⚡ 合体超电磁炮就绪! 双按 F+O!' : `合体充能 ${Math.floor(S.mech.hyper)}%`, LW * 0.5, 29);

      // Stage & Score
      c.textAlign = 'right';
      c.fillStyle = PAL.gold;
      c.font = font(17, 900);
      c.fillText(`讨伐 ${S.defeated}/${S.targetBosses} · 分数 ${Math.round(S.score)}`, LW - 24, 28);

      // Bottom Cockpit Strip
      c.fillStyle = '#090e1f';
      c.fillRect(0, LH - 38, LW, 38);
      c.font = font(14, 700);
      c.textAlign = 'left';
      c.fillStyle = '#fca5a5';
      const dStr = S.mech.dashCd <= 0 ? '就绪' : `${S.mech.dashCd.toFixed(1)}s`;
      c.fillText(`P1 下半身驱动: WASD移动 · F喷射闪避[${dStr}]`, 24, LH - 19);
      c.textAlign = 'right';
      c.fillStyle = '#7dd3fc';
      const sStr = S.mech.shieldCd <= 0 ? '就绪' : `${S.mech.shieldCd.toFixed(1)}s`;
      c.fillText(`P2 上半身武装: IJKL/方向键瞄射 · O(回车)弹反护盾[${sStr}]`, LW - 24, LH - 19);
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(6,9,20,0.78)';
      c.fillRect(0, 0, LW, LH);
      const cw = 540;
      const ch = 330;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = '#11182d';
      rr(c, cx, cy, cw, ch, 12);
      c.fill();
      c.strokeStyle = S.won ? PAL.gold : PAL.crimson;
      c.lineWidth = 5;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = S.won ? PAL.gold : PAL.crimson;
      c.font = font(36, 900);
      c.fillText(S.won ? '铁钢巨神 · 凯旋!' : '机甲坠毁 · 出击失败', LW * 0.5, cy + 66);
      c.fillStyle = PAL.titanium;
      c.font = font(18, 700);
      c.fillText(`讨伐怪兽: ${S.defeated}/${S.targetBosses}  ·  总分: ${Math.round(S.score)}`, LW * 0.5, cy + 128);
      c.fillText(`神盾弹反: ${S.reflects}次  ·  超电磁炮释放: ${S.hyperCount}次`, LW * 0.5, cy + 168);

      const bw = 240;
      const bh = 46;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 80;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? PAL.crimson : '#475569';
      rr(c, bx, by, bw, bh, 8);
      c.fill();
      c.fillStyle = PAL.titanium;
      c.font = font(20, 900);
      c.fillText('再次出击 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
      c.restore();
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault?.();
      held.add(e.code);
      if (e.repeat || !S) return;
      if (S.phase === 'over' && S.overT > 0.5) {
        if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') {
          resetMatch();
        }
        return;
      }
      if (S.phase !== 'play') return;
      if (e.code === 'KeyF' || e.code === 'Space') triggerDash();
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') triggerShield();
    }, 'keydown');
    ctx.onKey((e) => { held.delete(e.code); }, 'keyup');

    const onPointerDown = (e) => {
      if (!S || S.phase !== 'over' || S.overT <= 0.5) return;
      const rect = view.canvas.getBoundingClientRect();
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;
      const px = (e.clientX - rect.left - ox) / scale;
      const py = (e.clientY - rect.top - oy) / scale;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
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
      const clamped = Math.min(0.05, Math.max(0.001, dt));
      const n = clamped > 0.018 ? Math.ceil(clamped / (1 / 60)) : 1;
      const h = clamped / n;
      for (let i = 0; i < n; i++) step(h);
      render();
    });

    const cleanup = () => {
      held.clear();
      S = null;
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
