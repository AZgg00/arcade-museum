// p126 - 双人急诊室抢救大作战 (Chaos ER Co-op)
// Visual Style: Crisp editorial vector hospital floor (明快矢量急诊平面图)
// Palette: ['#f0f7f4', '#0f766e', '#ef4444', '#2563eb', '#f59e0b', '#9333ea']
// Core mechanic: Split-wing co-op clinic! P1 (LEFT Pharmacy/Lab, WASD+F) prepares Red/Blue/Yellow meds
// or blends Purple serum in the Centrifuge and places them on the Pass-Through Counter.
// P2 (RIGHT ER Floor, IJKL/Arrows+O) picks up meds to cure waiting patients AND operates the Defibrillator on cardiac flatlines!

export default {
  id: 'p126',
  mount(container, ctx) {
    const { clamp } = ctx.utils;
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
      floor: '#edf6f2',
      tile: '#dfeee8',
      teal: '#0f766e',
      tealDark: '#115e59',
      wall: '#1e293b',
      ink: '#0f172a',
      red: '#ef4444',
      blue: '#2563eb',
      yellow: '#f59e0b',
      purple: '#9333ea',
      green: '#10b981',
      white: '#ffffff',
    };

    const MEDS = {
      red: { name: '止血包', short: '红', col: PAL.red, icon: '+' },
      blue: { name: '抗毒针', short: '蓝', col: PAL.blue, icon: '◆' },
      yellow: { name: '强心剂', short: '黄', col: PAL.yellow, icon: '★' },
      purple: { name: '特效血清', short: '紫', col: PAL.purple, icon: '✦' },
      defib: { name: '除颤仪', short: '电', col: '#eab308', icon: '⚡' },
    };

    const sm = (k, v, ms = 18, rst = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getTargetCures() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (cfg && cfg.targetScore > 0) return clamp(Math.round(cfg.targetScore), 5, 40);
      return 15;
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

    // Station coordinates (1280x720 editorial floor plan)
    const CABINETS = [
      { id: 'red', x: 118, y: 175, label: '止血药柜' },
      { id: 'blue', x: 118, y: 345, label: '抗毒药柜' },
      { id: 'yellow', x: 118, y: 515, label: '强心药柜' },
    ];
    const MIXER = { x: 350, y: 575, label: '离心混药机 (红+蓝=紫)' };
    const TRASH = { x: 350, y: 145, label: '医疗废桶' };
    const COUNTERS = [
      { x: 640, y: 215 },
      { x: 640, y: 360 },
      { x: 640, y: 505 },
    ];
    const DEFIB_STATION = { x: 845, y: 145, label: '⚡ 除颤仪充能台' };
    const BEDS = [
      { x: 1080, y: 185 },
      { x: 1080, y: 315 },
      { x: 1080, y: 445 },
      { x: 1080, y: 575 },
    ];

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function playPickup() {
      ctx.audio.playTone(540, 0.06, 'triangle', 0.16, 720);
    }
    function playMix() {
      ctx.audio.playTone(440, 0.14, 'sine', 0.16, 880);
      ctx.audio.playNoise(0.08, 0.1, 900, 3500);
    }
    function playHeal() {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.14, 'triangle', 0.18), i * 55);
      });
    }
    function playDefib() {
      ctx.audio.playNoise(0.12, 0.3, 1400, 7200);
      ctx.audio.playTone(920, 0.16, 'sawtooth', 0.2, 240);
    }
    function playFlatline() {
      ctx.audio.playTone(1120, 0.22, 'square', 0.14);
    }
    function playMiss() {
      ctx.audio.playTone(210, 0.32, 'sawtooth', 0.22, 130);
    }
    function playWin() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.26, 'triangle', 0.2), i * 95);
      });
    }

    function addCallout(text, x, y, color) {
      S.callouts.push({ text, x, y, color, life: 1.15, max: 1.15 });
      if (S.callouts.length > 8) S.callouts.shift();
    }
    function addBurst(x, y, col, n = 12) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = 70 + Math.random() * 140;
        S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, life: 0.45 + Math.random() * 0.25, max: 0.7 });
      }
      if (S.particles.length > 140) S.particles.splice(0, S.particles.length - 140);
    }

    function resetMatch() {
      const targetCures = getTargetCures();
      held.clear();
      S = {
        phase: 'play',
        won: false,
        time: 0,
        overT: 0,
        shake: 0,
        targetCures,
        cured: 0,
        combo: 0,
        maxCombo: 0,
        defibsDone: 0,
        lives: 5,
        maxLives: 5,
        score: 0,
        p1: { x: 350, y: 360, holding: null, facing: 1 },
        p2: { x: 860, y: 360, holding: null, facing: -1 },
        counters: [null, null, null],
        mixerIng: [], // stores 'red' / 'blue'
        mixerTimer: 0,
        mixerReady: false,
        patients: [null, null, null, null],
        spawnCd: 1.0,
        particles: [],
        callouts: [],
        bannerT: 2.4,
      };
      spawnPatient();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      ctx.setHudInfo(`急诊合作 · 治愈 ${S.cured}/${S.targetCures} · 医院口碑 ${S.lives}/${S.maxLives} · 连击×${S.combo}`);
    }

    function spawnPatient() {
      const empty = [];
      for (let i = 0; i < 4; i++) if (!S.patients[i]) empty.push(i);
      if (empty.length === 0) return;
      const bedIdx = empty[Math.floor(Math.random() * empty.length)];
      // Escalate recipes after 4 patients cured
      const pool = S.cured >= 4 ? ['red', 'blue', 'yellow', 'purple'] : ['red', 'blue', 'yellow'];
      const need = pool[Math.floor(Math.random() * pool.length)];
      const maxPatience = need === 'purple' ? 28 : Math.max(17, 24 - S.cured * 0.3);
      S.patients[bedIdx] = {
        need,
        hp: maxPatience,
        maxHp: maxPatience,
        flatline: false,
        flatT: 0,
        ekgSeed: Math.random() * 10,
      };
    }

    function interactP1() {
      const p = S.p1;
      // 1. Cabinets
      for (const cb of CABINETS) {
        if (Math.hypot(p.x - cb.x, p.y - cb.y) < 76) {
          p.holding = cb.id;
          playPickup();
          addCallout(`取到${MEDS[cb.id].name}`, cb.x + 20, cb.y - 36, MEDS[cb.id].col);
          return;
        }
      }
      // 2. Trash bin
      if (Math.hypot(p.x - TRASH.x, p.y - TRASH.y) < 68 && p.holding) {
        p.holding = null;
        playPickup();
        addCallout('已弃置', TRASH.x, TRASH.y - 30, PAL.ink);
        return;
      }
      // 3. Centrifuge Mixer (Red + Blue = Purple!)
      if (Math.hypot(p.x - MIXER.x, p.y - MIXER.y) < 84) {
        if (S.mixerReady && !p.holding) {
          p.holding = 'purple';
          S.mixerReady = false;
          playPickup();
          addCallout('取出特效紫血清!', MIXER.x, MIXER.y - 42, PAL.purple);
          return;
        }
        if ((p.holding === 'red' || p.holding === 'blue') && !S.mixerReady && S.mixerTimer <= 0) {
          if (!S.mixerIng.includes(p.holding)) {
            S.mixerIng.push(p.holding);
            p.holding = null;
            playMix();
            if (S.mixerIng.length === 2) {
              S.mixerTimer = 1.6;
              S.mixerIng = [];
              addCallout('离心合成中...', MIXER.x, MIXER.y - 42, PAL.purple);
            } else {
              addCallout(`已放入${S.mixerIng[0] === 'red' ? '红' : '蓝'}药 · 再加${S.mixerIng[0] === 'red' ? '蓝' : '红'}药!`, MIXER.x, MIXER.y - 42, PAL.purple);
            }
          }
          return;
        }
      }
      // 4. Pass-Through Counter Slots
      for (let i = 0; i < COUNTERS.length; i++) {
        const ct = COUNTERS[i];
        if (Math.hypot(p.x - (ct.x - 42), p.y - ct.y) < 76) {
          if (p.holding && !S.counters[i]) {
            S.counters[i] = p.holding;
            p.holding = null;
            playPickup();
            addCallout('递出窗口!', ct.x, ct.y - 34, PAL.teal);
            return;
          } else if (!p.holding && S.counters[i]) {
            p.holding = S.counters[i];
            S.counters[i] = null;
            playPickup();
            return;
          }
        }
      }
    }

    function interactP2() {
      const p = S.p2;
      // 1. Defibrillator Station
      if (Math.hypot(p.x - DEFIB_STATION.x, p.y - DEFIB_STATION.y) < 78) {
        p.holding = p.holding === 'defib' ? null : 'defib';
        playPickup();
        addCallout(p.holding === 'defib' ? '拿起除颤仪⚡' : '放回除颤仪', DEFIB_STATION.x, DEFIB_STATION.y - 34, PAL.yellow);
        return;
      }
      // 2. Pass-Through Counter Slots
      for (let i = 0; i < COUNTERS.length; i++) {
        const ct = COUNTERS[i];
        if (Math.hypot(p.x - (ct.x + 42), p.y - ct.y) < 76) {
          if (!p.holding && S.counters[i]) {
            p.holding = S.counters[i];
            S.counters[i] = null;
            playPickup();
            return;
          } else if (p.holding && p.holding !== 'defib' && !S.counters[i]) {
            S.counters[i] = p.holding;
            p.holding = null;
            playPickup();
            return;
          }
        }
      }
      // 3. ER Beds
      for (let i = 0; i < BEDS.length; i++) {
        const bd = BEDS[i];
        const pt = S.patients[i];
        if (!pt) continue;
        if (Math.hypot(p.x - (bd.x - 78), p.y - bd.y) < 92) {
          if (pt.flatline) {
            if (p.holding === 'defib') {
              pt.flatline = false;
              pt.hp = Math.min(pt.maxHp, pt.hp + 9);
              p.holding = null;
              S.defibsDone += 1;
              S.score += 110;
              S.shake = 7;
              playDefib();
              addBurst(bd.x, bd.y, PAL.yellow, 14);
              addCallout('电击复律成功! +110', bd.x - 40, bd.y - 36, PAL.yellow);
            } else {
              addCallout('心搏骤停! 快拿除颤仪⚡!', bd.x - 50, bd.y - 36, PAL.red);
              playFlatline();
            }
            return;
          }
          if (p.holding === pt.need) {
            S.patients[i] = null;
            p.holding = null;
            S.cured += 1;
            S.combo += 1;
            if (S.combo > S.maxCombo) S.maxCombo = S.combo;
            const pts = (pt.need === 'purple' ? 220 : 120) + S.combo * 20;
            S.score += pts;
            playHeal();
            addBurst(bd.x, bd.y, PAL.green, 16);
            addCallout(`治愈成功! +${pts}`, bd.x - 30, bd.y - 34, PAL.green);
            if (S.cured >= S.targetCures) {
              S.phase = 'over';
              S.won = true;
              S.overT = 0;
              S.score += S.lives * 150;
              playWin();
              ctx.reportScore(Math.round(S.score));
              ctx.reportState('won');
            }
            updateHud();
            return;
          } else if (p.holding) {
            addCallout(`需 ${MEDS[pt.need].name}!`, bd.x - 40, bd.y - 34, PAL.red);
            playMiss();
            return;
          }
        }
      }
    }

    function step(h) {
      S.time += h;
      if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - h);
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 30 * h);

      for (let i = S.particles.length - 1; i >= 0; i--) {
        const pt = S.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        if (pt.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.callouts.length - 1; i >= 0; i--) {
        const co = S.callouts[i];
        co.life -= h;
        co.y -= 26 * h;
        if (co.life <= 0) S.callouts.splice(i, 1);
      }

      if (S.phase === 'over') {
        S.overT += h;
        return;
      }

      // Move P1 (confined to Left Pharmacy Wing x: 185..592)
      const p1dx = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      const p1dy = (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0);
      const p1l = Math.hypot(p1dx, p1dy) || 1;
      S.p1.x = clamp(S.p1.x + (p1dx / p1l) * (p1dx ? 295 : 0) * h, 180, 594);
      S.p1.y = clamp(S.p1.y + (p1dy / p1l) * (p1dy ? 295 : 0) * h, 108, LH - 76);
      if (p1dx) S.p1.facing = Math.sign(p1dx);

      // Move P2 (confined to Right ER Wing x: 686..998)
      const p2dx = ((held.has('ArrowRight') || held.has('KeyL')) ? 1 : 0) - ((held.has('ArrowLeft') || held.has('KeyJ')) ? 1 : 0);
      const p2dy = ((held.has('ArrowDown') || held.has('KeyK')) ? 1 : 0) - ((held.has('ArrowUp') || held.has('KeyI')) ? 1 : 0);
      const p2l = Math.hypot(p2dx, p2dy) || 1;
      S.p2.x = clamp(S.p2.x + (p2dx / p2l) * (p2dx ? 295 : 0) * h, 686, 1005);
      S.p2.y = clamp(S.p2.y + (p2dy / p2l) * (p2dy ? 295 : 0) * h, 108, LH - 76);
      if (p2dx) S.p2.facing = Math.sign(p2dx);

      // Centrifuge timer
      if (S.mixerTimer > 0) {
        S.mixerTimer -= h;
        if (S.mixerTimer <= 0) {
          S.mixerReady = true;
          playPickup();
          addCallout('特效紫血清合成完毕!', MIXER.x, MIXER.y - 44, PAL.purple);
        }
      }

      // Spawn patients
      const activeCount = S.patients.filter(Boolean).length;
      S.spawnCd -= h;
      if (S.spawnCd <= 0 && activeCount < 4) {
        spawnPatient();
        S.spawnCd = Math.max(2.6, 5.4 - S.cured * 0.16);
      }

      // Update patient vitals & sudden flatlines
      for (let i = 0; i < 4; i++) {
        const pt = S.patients[i];
        if (!pt) continue;
        pt.hp -= h * (pt.flatline ? 2.1 : 1.0);
        // Chance of sudden cardiac flatline once 3+ cured
        if (!pt.flatline && S.cured >= 2 && pt.hp < pt.maxHp * 0.6 && pt.hp > 5 && Math.random() < 0.055 * h) {
          pt.flatline = true;
          playFlatline();
          addCallout('⚡ 警报: 病床心搏骤停!', BEDS[i].x - 50, BEDS[i].y - 34, PAL.red);
        }
        if (pt.hp <= 0) {
          S.patients[i] = null;
          S.combo = 0;
          S.lives -= 1;
          S.shake = 12;
          playMiss();
          addCallout('抢救超时! 口碑-1', BEDS[i].x - 40, BEDS[i].y - 24, PAL.red);
          if (S.lives <= 0) {
            S.lives = 0;
            S.phase = 'over';
            S.won = false;
            S.overT = 0;
            ctx.reportScore(Math.round(S.score));
            ctx.reportState('gameover');
          }
          updateHud();
        }
      }

      ctx.reportScore(Math.round(S.score));
    }

    function drawMedBadge(id, x, y, r = 16) {
      const m = MEDS[id];
      if (!m) return;
      c.save();
      c.fillStyle = m.col;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      c.strokeStyle = PAL.white;
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = font(r * 1.05, 900);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(m.icon, x, y + 1);
      c.restore();
    }

    function drawDoctor(p, keyPrefix, coatAccent, tag) {
      const sx = sm(`${keyPrefix}_x`, p.x, 18, 220);
      const sy = sm(`${keyPrefix}_y`, p.y, 18, 220);
      c.save();
      c.translate(sx, sy);

      // Soft floor shadow
      c.fillStyle = 'rgba(15,23,42,0.14)';
      c.beginPath();
      c.ellipse(0, 22, 22, 9, 0, 0, TAU);
      c.fill();

      // White lab coat / scrubs
      c.fillStyle = PAL.white;
      rr(c, -18, -14, 36, 36, 10);
      c.fill();
      c.strokeStyle = coatAccent;
      c.lineWidth = 3.5;
      c.stroke();

      // Head & surgical cap
      c.fillStyle = '#fde6c8';
      c.beginPath();
      c.arc(0, -24, 13, 0, TAU);
      c.fill();
      c.fillStyle = coatAccent;
      c.beginPath();
      c.arc(0, -28, 13, Math.PI, TAU);
      c.fill();

      // Held item floating in front
      if (p.holding) {
        drawMedBadge(p.holding, p.facing * 26, -6, 16);
      }

      c.fillStyle = PAL.ink;
      c.font = font(12, 900);
      c.textAlign = 'center';
      c.fillText(tag, 0, -45);
      c.restore();
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = '#0f2f2b';
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      if (S.shake > 0.1) {
        c.translate(Math.sin(S.time * 86) * S.shake, Math.cos(S.time * 74) * S.shake);
      }

      // Crisp hospital tiled floor
      c.fillStyle = PAL.floor;
      c.fillRect(0, 56, LW, LH - 94);
      c.strokeStyle = PAL.tile;
      c.lineWidth = 2;
      for (let x = 0; x < LW; x += 48) {
        c.beginPath(); c.moveTo(x, 56); c.lineTo(x, LH - 38); c.stroke();
      }
      for (let y = 56; y < LH - 38; y += 48) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(LW, y); c.stroke();
      }

      // Zone watermarks
      c.fillStyle = 'rgba(15,118,110,0.08)';
      c.font = font(42, 900);
      c.textAlign = 'center';
      c.fillText('P1 药房配制区', 360, 360);
      c.fillText('P2 急诊抢救区', 890, 360);

      // Central Pass-Through Pharmacy Divider Wall & 3 Window Slots
      c.fillStyle = PAL.tealDark;
      c.fillRect(616, 56, 48, LH - 94);
      for (let i = 0; i < COUNTERS.length; i++) {
        const ct = COUNTERS[i];
        c.fillStyle = '#ccfbf1';
        rr(c, ct.x - 32, ct.y - 32, 64, 64, 10);
        c.fill();
        c.strokeStyle = PAL.teal;
        c.lineWidth = 3;
        c.stroke();
        if (S.counters[i]) drawMedBadge(S.counters[i], ct.x, ct.y, 19);
        else {
          c.fillStyle = '#5eead4';
          c.font = font(13, 800);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`窗${i + 1}`, ct.x, ct.y);
        }
      }

      // Left Wing Cabinets
      for (const cb of CABINETS) {
        const m = MEDS[cb.id];
        c.fillStyle = PAL.white;
        rr(c, cb.x - 66, cb.y - 46, 132, 92, 12);
        c.fill();
        c.strokeStyle = m.col;
        c.lineWidth = 4;
        c.stroke();
        drawMedBadge(cb.id, cb.x, cb.y - 10, 20);
        c.fillStyle = PAL.ink;
        c.font = font(14, 900);
        c.textAlign = 'center';
        c.fillText(cb.label, cb.x, cb.y + 28);
      }

      // Trash Bin
      c.fillStyle = '#cbd5e1';
      rr(c, TRASH.x - 52, TRASH.y - 28, 104, 56, 10);
      c.fill();
      c.strokeStyle = '#475569';
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = PAL.ink;
      c.font = font(14, 800);
      c.textAlign = 'center';
      c.fillText('🗑 废药桶', TRASH.x, TRASH.y + 4);

      // Centrifuge Mixer
      c.fillStyle = S.mixerReady ? '#f3e8ff' : PAL.white;
      rr(c, MIXER.x - 105, MIXER.y - 42, 210, 84, 12);
      c.fill();
      c.strokeStyle = PAL.purple;
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = PAL.purple;
      c.font = font(14, 900);
      c.textAlign = 'center';
      c.fillText(MIXER.label, MIXER.x, MIXER.y - 20);
      if (S.mixerReady) {
        drawMedBadge('purple', MIXER.x, MIXER.y + 12, 18);
      } else if (S.mixerTimer > 0) {
        c.fillStyle = '#e2e8f0';
        rr(c, MIXER.x - 65, MIXER.y + 4, 130, 16, 6); c.fill();
        c.fillStyle = PAL.purple;
        rr(c, MIXER.x - 65, MIXER.y + 4, 130 * (1 - S.mixerTimer / 1.6), 16, 6); c.fill();
      } else {
        c.fillStyle = '#64748b';
        c.font = font(13, 700);
        const ing = S.mixerIng.length === 0 ? '空槽 (放红+蓝)' : `已有: ${MEDS[S.mixerIng[0]].short} (缺另一色)`;
        c.fillText(ing, MIXER.x, MIXER.y + 14);
      }

      // Right Wing: Defibrillator Charging Station
      c.fillStyle = '#fef9c3';
      rr(c, DEFIB_STATION.x - 95, DEFIB_STATION.y - 32, 190, 64, 10);
      c.fill();
      c.strokeStyle = PAL.yellow;
      c.lineWidth = 3.5;
      c.stroke();
      c.fillStyle = PAL.ink;
      c.font = font(15, 900);
      c.textAlign = 'center';
      c.fillText(DEFIB_STATION.label, DEFIB_STATION.x, DEFIB_STATION.y + 3);

      // Right Wing: 4 ER Beds & Patients
      for (let i = 0; i < 4; i++) {
        const bd = BEDS[i];
        const pt = S.patients[i];
        c.fillStyle = pt && pt.flatline && Math.floor(S.time * 10) % 2 === 0 ? '#fee2e2' : PAL.white;
        rr(c, bd.x - 98, bd.y - 46, 196, 92, 12);
        c.fill();
        c.strokeStyle = pt ? (pt.flatline ? PAL.red : PAL.teal) : '#cbd5e1';
        c.lineWidth = pt && pt.flatline ? 4.5 : 3;
        c.stroke();

        if (!pt) {
          c.fillStyle = '#94a3b8';
          c.font = font(14, 700);
          c.textAlign = 'center';
          c.fillText(`病床 #${i + 1} · 待诊`, bd.x, bd.y + 4);
        } else {
          // Patient head & blanket
          c.fillStyle = '#fde6c8';
          c.beginPath(); c.arc(bd.x + 58, bd.y - 8, 16, 0, TAU); c.fill();
          c.fillStyle = '#99f6e4';
          rr(c, bd.x - 24, bd.y - 24, 66, 36, 8); c.fill();

          // Required Medicine Bubble OR Flatline Alert
          if (pt.flatline) {
            drawMedBadge('defib', bd.x - 58, bd.y - 6, 22);
            c.fillStyle = PAL.red;
            c.font = font(13, 900);
            c.textAlign = 'center';
            c.fillText('⚡需电击!', bd.x - 58, bd.y + 26);
          } else {
            drawMedBadge(pt.need, bd.x - 58, bd.y - 6, 21);
            c.fillStyle = MEDS[pt.need].col;
            c.font = font(12, 900);
            c.textAlign = 'center';
            c.fillText(MEDS[pt.need].name, bd.x - 58, bd.y + 26);
          }

          // Vital EKG bar
          const pct = clamp(pt.hp / pt.maxHp, 0, 1);
          c.fillStyle = '#e2e8f0';
          rr(c, bd.x - 24, bd.y + 22, 108, 12, 5); c.fill();
          c.fillStyle = pct > 0.45 ? PAL.green : (pct > 0.22 ? PAL.yellow : PAL.red);
          rr(c, bd.x - 24, bd.y + 22, 108 * pct, 12, 5); c.fill();
        }
      }

      // Doctors
      drawDoctor(S.p1, 'doc1', PAL.blue, 'P1 药师');
      drawDoctor(S.p2, 'doc2', PAL.teal, 'P2 医生');

      // Particles & Callouts
      for (const pt of S.particles) {
        c.fillStyle = pt.col;
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.beginPath(); c.arc(pt.x, pt.y, 4.5, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.max, 0, 1);
        c.font = font(21, 900);
        c.textAlign = 'center';
        c.strokeStyle = PAL.white;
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
        c.fillStyle = 'rgba(15,23,42,0.9)';
        rr(c, LW * 0.5 - 330, 105, 660, 88, 10);
        c.fill();
        c.strokeStyle = PAL.green;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = font(28, 900);
        c.textAlign = 'center';
        c.fillText('急诊室双人抢救大作战', LW * 0.5, 138);
        c.fillStyle = '#99f6e4';
        c.font = font(15, 700);
        c.fillText('P1配药递至中窗(红+蓝离心=紫) · P2取药救治病床 · 遇⚡骤停立刻拿除颤仪电击!', LW * 0.5, 172);
        c.restore();
      }

      if (S.phase === 'over') drawOverCard();
      c.restore();
    }

    function drawHud() {
      c.fillStyle = PAL.wall;
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.green;
      c.fillRect(0, 54, LW, 2);

      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.white;
      c.font = font(16, 900);
      c.fillText('医院口碑:', 20, 28);
      for (let i = 0; i < S.maxLives; i++) {
        c.fillStyle = i < S.lives ? PAL.red : '#475569';
        c.font = font(22, 900);
        c.fillText('♥', 102 + i * 26, 29);
      }

      c.textAlign = 'center';
      c.fillStyle = '#99f6e4';
      c.font = font(19, 900);
      c.fillText(`治愈进度: ${S.cured} / ${S.targetCures} 位患者`, LW * 0.5, 28);

      c.textAlign = 'right';
      c.fillStyle = PAL.yellow;
      c.font = font(17, 900);
      c.fillText(`连击 ×${S.combo}  ·  得分 ${Math.round(S.score)}`, LW - 24, 28);

      c.fillStyle = PAL.wall;
      c.fillRect(0, LH - 38, LW, 38);
      c.font = font(14, 700);
      c.textAlign = 'left';
      c.fillStyle = '#93c5fd';
      c.fillText('P1 药房: WASD移动 · F(空格)取药/混药/放上递药窗', 24, LH - 19);
      c.textAlign = 'right';
      c.fillStyle = '#5eead4';
      c.fillText('P2 急诊: IJKL/方向键移动 · O(回车)取药/给药/拿除颤仪', LW - 24, LH - 19);
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(15,23,42,0.78)';
      c.fillRect(0, 0, LW, LH);
      const cw = 520;
      const ch = 320;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = PAL.white;
      rr(c, cx, cy, cw, ch, 12);
      c.fill();
      c.strokeStyle = S.won ? PAL.green : PAL.red;
      c.lineWidth = 6;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = S.won ? PAL.teal : PAL.red;
      c.font = font(36, 900);
      c.fillText(S.won ? '急诊值班 · 圆满收官!' : '急诊过载 · 抢救失败', LW * 0.5, cy + 68);
      c.fillStyle = PAL.ink;
      c.font = font(18, 700);
      c.fillText(`成功治愈: ${S.cured}/${S.targetCures}  ·  最高连击: ×${S.maxCombo}`, LW * 0.5, cy + 130);
      c.fillText(`除颤复律: ${S.defibsDone}次  ·  总分: ${Math.round(S.score)}`, LW * 0.5, cy + 168);

      const bw = 240;
      const bh = 46;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 80;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? PAL.teal : '#94a3b8';
      rr(c, bx, by, bw, bh, 8);
      c.fill();
      c.fillStyle = PAL.white;
      c.font = font(20, 900);
      c.fillText('再来一班 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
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
      if (e.code === 'KeyF' || e.code === 'Space') interactP1();
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') interactP2();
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
