// p107 - 潜意识同步测验 (Telepathy Wavelength)
// Visual Style: 北欧马卡龙复古电台 (Nordic Pastel Radio Dial: oat cream, sage mint, dusty coral, fjord slate)
// Palette: ['#f7f3eb', '#7eb8a4', '#e67e6e', '#e9be58', '#2f3e46', '#7b8cde']

export default {
  id: 'p107',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const DEFAULT_TARGET = 12;
    const TUNE_TIME = 9.5;
    const DIAL_CX = 640;
    const DIAL_CY = 465;
    const DIAL_R = 265;

    const PAL = {
      cream: '#f7f3eb',
      creamDeep: '#ebe3d3',
      slate: '#2f3e46',
      slateMid: '#4c5f69',
      coral: '#e67e6e',
      coralDeep: '#c85a4a',
      mint: '#6ab09a',
      mintDeep: '#3d826d',
      gold: '#e9be58',
      goldDeep: '#b88924',
      periwinkle: '#7b8cde',
      brass: '#c9a66b',
      white: '#ffffff',
    };

    // 32 calibrated dual-pole telepathy prompts across 10 witty Chinese spectrums
    const PROMPTS = [
      { left: '极寒冰爽', right: '滚烫炽热', clue: '刚出炉的流心蛋挞', val: 76 },
      { left: '极寒冰爽', right: '滚烫炽热', clue: '便利店冰美式(少冰)', val: 18 },
      { left: '极寒冰爽', right: '滚烫炽热', clue: '初秋午后的公园长椅', val: 56 },
      { left: '极寒冰爽', right: '滚烫炽热', clue: '火山口煮温泉蛋', val: 94 },
      { left: '软绵绵', right: '硬邦邦', clue: '晒过太阳的棉花糖', val: 12 },
      { left: '软绵绵', right: '硬邦邦', clue: '放了三天的法棍面包', val: 84 },
      { left: '软绵绵', right: '硬邦邦', clue: '刚蒸好的糯米汤圆', val: 24 },
      { left: '软绵绵', right: '硬邦邦', clue: '老式诺基亚直板手机', val: 92 },
      { left: '平价日常', right: '极致奢华', clue: '街角两块钱的茶叶蛋', val: 10 },
      { left: '平价日常', right: '极致奢华', clue: '私人游艇顶层香槟宴', val: 94 },
      { left: '平价日常', right: '极致奢华', clue: '周末网红brunch早午餐', val: 58 },
      { left: '平价日常', right: '极致奢华', clue: '星级酒店自助海鲜餐', val: 76 },
      { left: '绝对安静', right: '震耳欲聋', clue: '深夜三点的图书馆', val: 8 },
      { left: '绝对安静', right: '震耳欲聋', clue: '摇滚音乐节音箱正前方', val: 95 },
      { left: '绝对安静', right: '震耳欲聋', clue: '咖啡馆里的轻爵士与谈笑', val: 42 },
      { left: '绝对安静', right: '震耳欲聋', clue: '下课铃响后的走廊', val: 74 },
      { left: '远古怀旧', right: '硬核科幻', clue: '甲骨文龟甲占卜', val: 6 },
      { left: '远古怀旧', right: '硬核科幻', clue: '曲率引擎跃迁星门', val: 96 },
      { left: '远古怀旧', right: '硬核科幻', clue: '1990年代绿屏显像管电脑', val: 38 },
      { left: '远古怀旧', right: '硬核科幻', clue: '全自动智能扫地机器人', val: 68 },
      { left: '佛系摸鱼', right: '终极卷王', clue: '周日下午在阳台上发呆', val: 12 },
      { left: '佛系摸鱼', right: '终极卷王', clue: '凌晨四点打卡背单词', val: 93 },
      { left: '佛系摸鱼', right: '终极卷王', clue: '提前十分钟到会议室', val: 64 },
      { left: '微甜清新', right: '地狱爆辣', clue: '青柠气泡苏打水', val: 14 },
      { left: '微甜清新', right: '地狱爆辣', clue: '特辣牛油九宫格老火锅', val: 90 },
      { left: '微甜清新', right: '地狱爆辣', clue: '微辣蒜香小龙虾', val: 58 },
      { left: '超级袖珍', right: '庞然大物', clue: '一粒黑芝麻', val: 5 },
      { left: '超级袖珍', right: '庞然大物', clue: '停泊在港口的航空母舰', val: 92 },
      { left: '超级袖珍', right: '庞然大物', clue: '一只圆滚滚的橘猫', val: 34 },
      { left: '合情合理', right: '彻底离谱', clue: '下雨天出门带把伞', val: 8 },
      { left: '合情合理', right: '彻底离谱', clue: '骑着鸵鸟去早高峰通勤', val: 94 },
      { left: '合情合理', right: '彻底离谱', clue: '穿着睡衣下楼取快递', val: 36 },
    ];

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let railRects = { 1: { x: 80, y: 585, w: 460, h: 52 }, 2: { x: 740, y: 585, w: 460, h: 52 } };
    let lockBtnRects = { 1: { x: 550, y: 585, w: 80, h: 52 }, 2: { x: 650, y: 585, w: 80, h: 52 } };
    let lastHud = '';

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    function sm(key, val, maxStep = 6, teleportReset = 80) {
      return ctx.smoothNet ? ctx.smoothNet(key, val, maxStep, teleportReset) : val;
    }

    function getTransform() {
      const s = Math.min(W / LW, H / LH);
      return { s, ox: (W - LW * s) * 0.5, oy: (H - LH * s) * 0.5 };
    }

    function sfxLock() {
      ctx.audio.playTone(660, 0.08, 'triangle', 0.18, 880);
      ctx.audio.playNoise(0.04, 0.1, 1800, 5000);
    }
    function sfxBluffStatic() {
      ctx.audio.playNoise(0.12, 0.15, 900, 4800);
      ctx.audio.playTone(420, 0.1, 'sawtooth', 0.1, 580);
    }
    function sfxShutterOpen() {
      ctx.audio.playNoise(0.22, 0.18, 1200, 5200);
      ctx.audio.playTone(392, 0.18, 'triangle', 0.2, 659);
    }
    function sfxBullseye() {
      [523, 659, 784, 1046].forEach((f, i) => ctx.setTimeout(() => ctx.audio.playTone(f, 0.16, 'sine', 0.2), i * 65));
    }

    let state = null;

    function spawnNotes(x, y, color, count = 18) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 160;
        state.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 45,
          r: 3 + Math.random() * 4.5, color, life: 0.45 + Math.random() * 0.45, max: 0.9,
        });
      }
    }

    function nextPrompt() {
      if (state.deck.length === 0) {
        state.deck = PROMPTS.map((_, i) => i);
        for (let i = state.deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const t = state.deck[i]; state.deck[i] = state.deck[j]; state.deck[j] = t;
        }
      }
      const p = PROMPTS[state.deck.pop()];
      const jitter = (Math.random() - 0.5) * 6;
      return { ...p, target: clamp(Math.round(p.val + jitter), 6, 94) };
    }

    function startRound() {
      const prompt = nextPrompt();
      state.prompt = prompt;
      state.isDouble = state.round % 3 === 0;
      state.phase = 'tune'; // 'tune' | 'reveal' | 'matchover'
      state.phaseT = TUNE_TIME;
      state.shutterOpen = 0; // 0 = closed, 1 = open
      state.p1.needle = 32;
      state.p1.locked = false;
      state.p1.bluffOff = 0;
      state.p1.bluffT = 0;
      state.p1.bluffCd = 0;
      state.p2.needle = 68;
      state.p2.locked = false;
      state.p2.bluffOff = 0;
      state.p2.bluffT = 0;
      state.p2.bluffCd = 0;
      state.outcome = null;
      ctx.audio.playTone(440, 0.1, 'sine', 0.14, 587);
      updateHud();
    }

    function resetMatch() {
      held.clear();
      state = {
        round: 1,
        deck: [],
        phase: 'tune',
        phaseT: TUNE_TIME,
        time: 0,
        shake: 0,
        winner: 0,
        matchOverT: 0,
        shutterOpen: 0,
        isDouble: false,
        prompt: PROMPTS[0],
        p1: { id: 1, score: 0, needle: 32, locked: false, bluffOff: 0, bluffT: 0, bluffCd: 0, bullseyes: 0, syncWins: 0 },
        p2: { id: 2, score: 0, needle: 68, locked: false, bluffOff: 0, bluffT: 0, bluffCd: 0, bullseyes: 0, syncWins: 0 },
        outcome: null,
        particles: [],
      };
      lastHud = '';
      ctx.reportState('playing');
      ctx.reportScore(0);
      startRound();
    }

    function updateHud() {
      if (!state) return;
      const dbl = state.isDouble ? ' · ★双倍频段!' : '';
      const txt = `P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}轮${dbl} (先得${getTargetScore()}分)`;
      if (txt !== lastHud) {
        lastHud = txt;
        ctx.setHudInfo(txt);
      }
    }

    function triggerBluff(p, dirSign) {
      if (state.phase !== 'tune' || p.locked || p.bluffCd > 0) return;
      p.bluffOff = dirSign * 22;
      p.bluffT = 2.0;
      p.bluffCd = 2.4;
      sfxBluffStatic();
    }

    function lockPlayer(p) {
      if (state.phase !== 'tune' || p.locked) return;
      p.locked = true;
      sfxLock();
      if (state.p1.locked && state.p2.locked) {
        revealRound();
      }
    }

    function scoreForDiff(d) {
      if (d <= 5.5) return 3;
      if (d <= 12.5) return 2;
      if (d <= 20.5) return 1;
      return 0;
    }

    function revealRound() {
      state.phase = 'reveal';
      state.phaseT = 3.2;
      sfxShutterOpen();
      const tgt = state.prompt.target;
      const d1 = Math.abs(state.p1.needle - tgt);
      const d2 = Math.abs(state.p2.needle - tgt);
      const mult = state.isDouble ? 2 : 1;

      let pts1 = scoreForDiff(d1) * mult;
      let pts2 = scoreForDiff(d2) * mult;
      if (scoreForDiff(d1) === 3) state.p1.bullseyes += 1;
      if (scoreForDiff(d2) === 3) state.p2.bullseyes += 1;

      let syncBonus = 0;
      if (Math.abs(d1 - d2) > 0.6 && Math.min(d1, d2) <= 22) {
        syncBonus = d1 < d2 ? 1 : 2;
        if (syncBonus === 1) { pts1 += 1; state.p1.syncWins += 1; }
        else { pts2 += 1; state.p2.syncWins += 1; }
      }

      state.p1.score += pts1;
      state.p2.score += pts2;

      if (scoreForDiff(d1) === 3 || scoreForDiff(d2) === 3) {
        sfxBullseye();
        state.shake = 8;
        const tAng = Math.PI + (tgt / 100) * Math.PI;
        spawnNotes(DIAL_CX + Math.cos(tAng) * (DIAL_R - 45), DIAL_CY + Math.sin(tAng) * (DIAL_R - 45), PAL.gold, 28);
      }

      state.outcome = {
        tgt, d1, d2, pts1, pts2, syncBonus, mult,
      };
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();

      const winTgt = getTargetScore();
      if (state.p1.score >= winTgt || state.p2.score >= winTgt) {
        state.winner = state.p1.score >= state.p2.score ? 1 : 2;
      }
    }

    function update(dt) {
      if (!state) return;
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 24);

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 180 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }

      if (state.phase === 'tune') {
        state.phaseT -= dt;
        const spd = 48;

        // P1 tuning
        if (state.p1.bluffCd > 0) state.p1.bluffCd = Math.max(0, state.p1.bluffCd - dt);
        if (state.p1.bluffT > 0) state.p1.bluffT = Math.max(0, state.p1.bluffT - dt);
        if (!state.p1.locked) {
          let dir1 = 0;
          if (held.has('KeyA')) dir1 -= 1;
          if (held.has('KeyD')) dir1 += 1;
          state.p1.needle = clamp(state.p1.needle + dir1 * spd * dt, 2, 98);
        }

        // P2 tuning
        if (state.p2.bluffCd > 0) state.p2.bluffCd = Math.max(0, state.p2.bluffCd - dt);
        if (state.p2.bluffT > 0) state.p2.bluffT = Math.max(0, state.p2.bluffT - dt);
        if (!state.p2.locked) {
          let dir2 = 0;
          if (held.has('ArrowLeft') || held.has('KeyJ')) dir2 -= 1;
          if (held.has('ArrowRight') || held.has('KeyL')) dir2 += 1;
          state.p2.needle = clamp(state.p2.needle + dir2 * spd * dt, 2, 98);
        }

        if (state.phaseT <= 0) {
          state.p1.locked = true;
          state.p2.locked = true;
          revealRound();
        }
      } else if (state.phase === 'reveal') {
        state.shutterOpen = Math.min(1, state.shutterOpen + dt * 3.0);
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          if (state.winner) {
            state.phase = 'matchover';
            state.matchOverT = 0;
            ctx.audio.sfx('win', 'default');
            ctx.reportState('won');
          } else {
            state.round += 1;
            startRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverT += dt;
      }
    }

    function rr(x, y, w, h, r) {
      const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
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

    function valToAng(v) {
      return Math.PI + (clamp(v, 0, 100) / 100) * Math.PI;
    }

    function drawRadioDial() {
      // Nordic cream cabinet backdrop
      c.fillStyle = PAL.cream;
      c.fillRect(0, 0, LW, LH);

      // Subtle pastel geometric backdrop bands
      c.fillStyle = 'rgba(126, 184, 164, 0.14)';
      c.fillRect(0, 0, LW, 140);
      c.fillStyle = 'rgba(233, 190, 88, 0.12)';
      c.fillRect(0, 520, LW, 200);

      // Radio wooden-slate console bezel
      rr(265, 168, 750, 368, 28);
      c.fillStyle = PAL.slate;
      c.fill();
      c.strokeStyle = PAL.brass;
      c.lineWidth = 4;
      c.stroke();

      // Inner dial aperture
      c.save();
      c.beginPath();
      c.arc(DIAL_CX, DIAL_CY, DIAL_R, Math.PI, 0);
      c.closePath();
      c.fillStyle = '#fdfaf2';
      c.fill();
      c.clip();

      // Target wavelength pastel scoring zones (revealed as brass shutter opens!)
      const tgt = state.prompt.target;
      const drawBand = (halfW, color) => {
        const a0 = valToAng(tgt - halfW);
        const a1 = valToAng(tgt + halfW);
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(DIAL_CX, DIAL_CY);
        c.arc(DIAL_CX, DIAL_CY, DIAL_R - 8, a0, a1);
        c.closePath();
        c.fill();
      };
      drawBand(20.5, 'rgba(123, 140, 222, 0.45)'); // Outer +1
      drawBand(12.5, 'rgba(233, 190, 88, 0.72)');  // Inner +2
      drawBand(5.5, 'rgba(230, 126, 110, 0.92)');  // Bullseye +3

      // Brass shutter cover (sweeps open symmetrically from center on reveal!)
      const openFrac = sm('shut', state.shutterOpen, 0.12, 1.0);
      if (openFrac < 0.99) {
        const sweep = (1 - openFrac) * (Math.PI * 0.5);
        c.fillStyle = '#3a4c56';
        // Left shutter wing
        c.beginPath();
        c.moveTo(DIAL_CX, DIAL_CY);
        c.arc(DIAL_CX, DIAL_CY, DIAL_R + 4, Math.PI, Math.PI + sweep);
        c.closePath();
        c.fill();
        // Right shutter wing
        c.beginPath();
        c.moveTo(DIAL_CX, DIAL_CY);
        c.arc(DIAL_CX, DIAL_CY, DIAL_R + 4, -sweep, 0);
        c.closePath();
        c.fill();
        // Center sealed medallion while closed
        if (openFrac < 0.15) {
          c.fillStyle = '#3a4c56';
          c.beginPath();
          c.arc(DIAL_CX, DIAL_CY, DIAL_R + 4, Math.PI, 0);
          c.fill();
          // Decorative radio wave pattern on closed brass shutter
          c.strokeStyle = 'rgba(201, 166, 107, 0.35)';
          c.lineWidth = 2;
          for (let r = 60; r <= 220; r += 40) {
            c.beginPath();
            c.arc(DIAL_CX, DIAL_CY, r, Math.PI, 0);
            c.stroke();
          }
          c.fillStyle = PAL.gold;
          c.font = '800 16px "PingFang SC", sans-serif';
          c.textAlign = 'center';
          c.fillText('电波频段已遮蔽 · 凭直觉调频锁定!', DIAL_CX, DIAL_CY - 120);
        }
      }

      // Tick marks along outer FM arc
      for (let i = 0; i <= 20; i++) {
        const a = Math.PI + (i / 20) * Math.PI;
        const r0 = i % 5 === 0 ? DIAL_R - 22 : DIAL_R - 12;
        c.strokeStyle = PAL.slate;
        c.lineWidth = i % 5 === 0 ? 2.5 : 1.2;
        c.beginPath();
        c.moveTo(DIAL_CX + Math.cos(a) * r0, DIAL_CY + Math.sin(a) * r0);
        c.lineTo(DIAL_CX + Math.cos(a) * (DIAL_R - 2), DIAL_CY + Math.sin(a) * (DIAL_R - 2));
        c.stroke();
      }
      c.restore();

      // Outer dial ring stroke
      c.strokeStyle = PAL.brass;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(DIAL_CX, DIAL_CY, DIAL_R, Math.PI, 0);
      c.stroke();

      // Draw Tuning Needles (with Bluff Ghost Interferer during tuning!)
      const drawNeedle = (p, color, key) => {
        const nVal = sm(key, p.needle, 6, 80);
        const jitter = p.bluffT > 0 ? Math.sin(state.time * 28) * 3.5 : 0;
        const showGhost = state.phase === 'tune' && p.bluffT > 0;

        // Ghost decoy interference needle if player fired Bluff Shift
        if (showGhost) {
          const gAng = valToAng(clamp(nVal + p.bluffOff + jitter, 2, 98));
          c.save();
          c.strokeStyle = color;
          c.globalAlpha = 0.42;
          c.lineWidth = 5;
          c.setLineDash([8, 6]);
          c.beginPath();
          c.moveTo(DIAL_CX, DIAL_CY);
          c.lineTo(DIAL_CX + Math.cos(gAng) * (DIAL_R - 14), DIAL_CY + Math.sin(gAng) * (DIAL_R - 14));
          c.stroke();
          c.setLineDash([]);
          c.restore();
        }

        // Main needle
        const ang = valToAng(nVal);
        c.save();
        c.strokeStyle = color;
        c.lineWidth = p.locked ? 6 : 4.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(DIAL_CX, DIAL_CY);
        c.lineTo(DIAL_CX + Math.cos(ang) * (DIAL_R - 10), DIAL_CY + Math.sin(ang) * (DIAL_R - 10));
        c.stroke();

        // Tip badge
        const tx = DIAL_CX + Math.cos(ang) * (DIAL_R + 18);
        const ty = DIAL_CY + Math.sin(ang) * (DIAL_R + 18);
        c.fillStyle = color;
        c.beginPath();
        c.arc(tx, ty, 15, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.white;
        c.font = '900 12px sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${p.id}`, tx, ty);
        c.restore();
      };

      drawNeedle(state.p1, PAL.coral, 'n1');
      drawNeedle(state.p2, PAL.mint, 'n2');

      // Center brass pivot knob
      c.fillStyle = PAL.brass;
      c.beginPath();
      c.arc(DIAL_CX, DIAL_CY, 22, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.slate;
      c.lineWidth = 3;
      c.stroke();

      // Left & Right Spectrum Pole Cards
      rr(44, 290, 198, 128, 14);
      c.fillStyle = PAL.periwinkle;
      c.fill();
      c.strokeStyle = PAL.slate;
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '800 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('◀ 频段左极 (88.0)', 143, 326);
      c.font = '900 24px "PingFang SC", sans-serif';
      c.fillText(state.prompt.left, 143, 372);

      rr(LW - 242, 290, 198, 128, 14);
      c.fillStyle = PAL.coral;
      c.fill();
      c.strokeStyle = PAL.slate;
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '800 13px "PingFang SC", sans-serif';
      c.fillText('频段右极 (108.0) ▶', LW - 143, 326);
      c.font = '900 24px "PingFang SC", sans-serif';
      c.fillText(state.prompt.right, LW - 143, 372);
    }

    function drawRailsAndHud() {
      // Top broadcast header + Mystery Clue placard
      rr(80, 52, 240, 40, 10);
      c.fillStyle = PAL.coral;
      c.fill();
      c.fillStyle = PAL.white;
      c.font = '900 16px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`P1 珊瑚频 · ${state.p1.score} 分`, 200, 72);

      rr(LW - 320, 52, 240, 40, 10);
      c.fillStyle = PAL.mint;
      c.fill();
      c.fillStyle = PAL.white;
      c.fillText(`P2 薄荷频 · ${state.p2.score} 分`, LW - 200, 72);

      // Center Mystery Clue Box
      rr(350, 52, 580, 96, 16);
      c.fillStyle = PAL.white;
      c.fill();
      c.strokeStyle = state.isDouble ? PAL.gold : PAL.slate;
      c.lineWidth = state.isDouble ? 4 : 2.5;
      c.stroke();
      c.fillStyle = state.isDouble ? PAL.goldDeep : PAL.slateMid;
      c.font = '800 13px "PingFang SC", sans-serif';
      c.fillText(
        `第 ${state.round} 轮电台词条${state.isDouble ? '  ★ 双倍积分轮!' : ''}  ·  倒计时 ${Math.ceil(state.phaseT)}s`,
        640, 76
      );
      c.fillStyle = PAL.slate;
      c.font = '900 30px "PingFang SC", Georgia, serif';
      c.fillText(`「 ${state.prompt.clue} 」`, 640, 118);

      // Bottom private tuning rails (clickable with e.__arcadeSide isolation!)
      const drawRail = (p, color, keysStr) => {
        const r = railRects[p.id];
        const lb = lockBtnRects[p.id];
        rr(r.x, r.y, r.w, r.h, 12);
        c.fillStyle = PAL.white;
        c.fill();
        c.strokeStyle = p.locked ? PAL.gold : color;
        c.lineWidth = 2.5;
        c.stroke();

        // Slider fill & thumb
        const tx = r.x + 16 + (p.needle / 100) * (r.w - 32);
        c.strokeStyle = PAL.creamDeep;
        c.lineWidth = 6;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(r.x + 16, r.y + 32);
        c.lineTo(r.x + r.w - 16, r.y + 32);
        c.stroke();

        c.fillStyle = color;
        c.beginPath();
        c.arc(tx, r.y + 32, 11, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = PAL.slate;
        c.font = '800 12px "PingFang SC", sans-serif';
        c.textAlign = 'left';
        c.fillText(`P${p.id} ${keysStr}  |  ${(88 + p.needle * 0.2).toFixed(1)} MHz`, r.x + 14, r.y + 13);

        // Lock button
        rr(lb.x, lb.y, lb.w, lb.h, 12);
        c.fillStyle = p.locked ? PAL.gold : color;
        c.fill();
        c.fillStyle = PAL.white;
        c.font = '900 14px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(p.locked ? '已锁定' : (p.id === 1 ? 'F 锁定' : 'O 锁定'), lb.x + lb.w * 0.5, lb.y + lb.h * 0.5);
      };

      drawRail(state.p1, PAL.coral, 'A/D 调频 · W/S 干扰波');
      drawRail(state.p2, PAL.mint, 'J/L 调频 · I/K 干扰波');

      // Reveal score card
      if (state.phase === 'reveal' && state.outcome) {
        const o = state.outcome;
        rr(320, 488, 640, 82, 14);
        c.fillStyle = 'rgba(47, 62, 70, 0.95)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.gold;
        c.font = '900 20px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(
          `真实频率 ${(88 + o.tgt * 0.2).toFixed(1)} MHz   |   P1 +${o.pts1} 分   VS   P2 +${o.pts2} 分`,
          640, 518
        );
        c.fillStyle = PAL.cream;
        c.font = '700 14px "PingFang SC", sans-serif';
        const syncTxt = o.syncBonus ? `★ P${o.syncBonus} 更贴近靶心 (+1 精准共振)!` : '双方精准度持平!';
        c.fillText(`误差: P1 ±${o.d1.toFixed(1)}% · P2 ±${o.d2.toFixed(1)}%   ${syncTxt}`, 640, 548);
      }

      // Footer
      c.fillStyle = PAL.slate;
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.cream;
      c.font = '700 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText(`红心+3 · 金环+2 · 蓝环+1 · 最准+1共振 · 先达 ${getTargetScore()} 分获胜!  按 W/S 或 I/K 发射假频率干扰波迷惑对手!`, LW * 0.5, LH - 22);

      // Match over modal
      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(47, 62, 70, 0.78)';
        c.fillRect(0, 0, LW, LH);
        const mw = 520;
        const mh = 330;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 20);
        c.fillStyle = PAL.cream;
        c.fill();
        c.strokeStyle = PAL.slate;
        c.lineWidth = 4;
        c.stroke();
        c.fillStyle = state.winner === 1 ? PAL.coralDeep : PAL.mintDeep;
        c.font = '900 32px "PingFang SC", serif';
        c.fillText(`📻 P${state.winner} 潜意识读心大师!`, LW * 0.5, my + 70);
        c.fillStyle = PAL.slate;
        c.font = '900 34px monospace';
        c.fillText(`${state.p1.score}  :  ${state.p2.score}`, LW * 0.5, my + 122);
        c.font = '700 15px "PingFang SC", sans-serif';
        c.fillStyle = PAL.slateMid;
        c.fillText(`红心直击: P1 ${state.p1.bullseyes}  vs  P2 ${state.p2.bullseyes}`, LW * 0.5, my + 170);
        c.fillText(`精准共振: P1 ${state.p1.syncWins}  vs  P2 ${state.p2.syncWins}`, LW * 0.5, my + 202);

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 66;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = state.winner === 1 ? PAL.coral : PAL.mint;
        c.fill();
        c.fillStyle = PAL.white;
        c.font = '900 16px "PingFang SC", sans-serif';
        c.fillText('再来一局 (空格 / 回车)', LW * 0.5, by + bh * 0.5 + 1);
      }
    }

    function render() {
      if (!state) return;
      c.fillStyle = PAL.creamDeep;
      c.fillRect(0, 0, W, H);
      const tf = getTransform();
      c.save();
      c.translate(tf.ox, tf.oy);
      c.scale(tf.s, tf.s);
      if (state.shake > 0.2) {
        c.translate(Math.sin(state.time * 73) * state.shake, Math.cos(state.time * 89) * state.shake);
      }

      drawRadioDial();
      for (const p of state.particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      drawRailsAndHud();
      c.restore();
    }

    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      held.add(e.code);
      if (e.repeat || !state) return;
      if (state.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyF' || e.code === 'KeyO') && state.matchOverT > 0.5) {
          resetMatch();
        }
        return;
      }
      if (e.code === 'KeyF' || e.code === 'Space') lockPlayer(state.p1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') lockPlayer(state.p2);
      else if (e.code === 'KeyW') triggerBluff(state.p1, 1);
      else if (e.code === 'KeyS') triggerBluff(state.p1, -1);
      else if (e.code === 'ArrowUp' || e.code === 'KeyI') triggerBluff(state.p2, 1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyK') triggerBluff(state.p2, -1);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state) return;
      const rect = view.canvas.getBoundingClientRect();
      const tf = getTransform();
      const lx = (e.clientX - rect.left - tf.ox) / tf.s;
      const ly = (e.clientY - rect.top - tf.oy) / tf.s;

      if (state.phase === 'matchover' && state.matchOverT > 0.4) {
        const r = rematchRect;
        if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) resetMatch();
        return;
      }
      if (state.phase !== 'tune') return;

      const sideLock = e.__arcadeSide;
      const allows = (pid) => !sideLock || (sideLock === 'P1' && pid === 1) || (sideLock === 'P2' && pid === 2);

      for (const pid of [1, 2]) {
        if (!allows(pid)) continue;
        const p = pid === 1 ? state.p1 : state.p2;
        const r = railRects[pid];
        if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h && !p.locked) {
          p.needle = clamp(((lx - (r.x + 16)) / (r.w - 32)) * 100, 2, 98);
          ctx.audio.sfx('click', 'default');
          return;
        }
        const lb = lockBtnRects[pid];
        if (lx >= lb.x && lx <= lb.x + lb.w && ly >= lb.y && ly <= lb.y + lb.h) {
          lockPlayer(p);
          return;
        }
      }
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

    const cleanup = () => {
      held.clear();
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
