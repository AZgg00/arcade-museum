// p129 - 双人马戏团空中飞人 (Trapeze Catch Circus)
// Visual Style: Vintage red-cream circus poster (复古红奶油马戏海报)
// Palette: ['#1c233a', '#fbf1dc', '#c82333', '#f4b942', '#2a9d8f']
// Core mechanic: Authentic pendulum trapeze physics! The Swinger pumps momentum (A/D or J/L) and releases mid-arc (F/O)
// to perform aerial flips through glowing Star Hoops while the Catcher swings to meet them and times the Catch (F/O) across 5 Spectacle Acts!

export default {
  id: 'p129',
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
      dome: '#161c30',
      domeStripe: '#222b47',
      crimson: '#c82333',
      crimsonDark: '#8b1622',
      cream: '#fbf1dc',
      gold: '#f4b942',
      goldBright: '#fde68a',
      teal: '#2a9d8f',
      ink: '#1a1418',
      p1: '#e63946',
      p2: '#2ec4b6',
    };

    const sm = (k, v, ms = 18, rst = 240) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getTargetActs() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (cfg && cfg.targetScore > 0) return clamp(Math.round(cfg.targetScore), 2, 10);
      return 5;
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

    const BAR_L = { px: 280, py: 95, len: 215 };
    const BAR_R = { px: 1000, py: 95, len: 215 };
    const NET_Y = 635;

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function playLaunch() {
      ctx.audio.playNoise(0.14, 0.16, 600, 3800);
      ctx.audio.playTone(340, 0.14, 'triangle', 0.16, 620);
    }
    function playFlip() {
      ctx.audio.playTone(540, 0.08, 'sine', 0.14, 860);
    }
    function playHoop() {
      ctx.audio.playTone(783.99, 0.12, 'triangle', 0.2, 1174.66);
      ctx.audio.playTone(1046.5, 0.15, 'sine', 0.12);
    }
    function playCatch(perfect) {
      [523.25, 659.25, 783.99, perfect ? 1046.5 : 880].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.18, 'triangle', 0.18), i * 50);
      });
      ctx.audio.playNoise(0.16, 0.22, 1200, 6200);
    }
    function playNetBoing() {
      ctx.audio.playTone(165, 0.26, 'sine', 0.24, 310);
      ctx.audio.playNoise(0.1, 0.15, 200, 1200);
    }
    function playGrandFinale() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.3, 'triangle', 0.2), i * 95);
      });
    }

    function addCallout(text, x, y, color, size = 28) {
      S.callouts.push({ text, x, y, color, size, life: 1.25, max: 1.25 });
      if (S.callouts.length > 8) S.callouts.shift();
    }
    function addStars(x, y, col, n = 14) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = 80 + Math.random() * 210;
        S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, sz: 4 + Math.random() * 4, life: 0.65 + Math.random() * 0.35, max: 1.0 });
      }
      if (S.particles.length > 160) S.particles.splice(0, S.particles.length - 160);
    }

    function barPos(bar, ang) {
      return {
        x: bar.px + Math.sin(ang) * bar.len,
        y: bar.py + Math.cos(ang) * bar.len,
      };
    }

    function buildHoopsForAct(act) {
      const hoops = [];
      const count = Math.min(3, 1 + Math.floor(act / 2));
      for (let i = 0; i < count; i++) {
        const t = (i + 1) / (count + 1);
        hoops.push({
          baseX: 430 + t * 420,
          baseY: 200 + ((i % 2) * 85) + (Math.random() - 0.5) * 40,
          x: 640,
          y: 240,
          r: Math.max(40, 52 - act * 2),
          moveAmp: act >= 3 ? 42 + act * 6 : 0,
          moveSpd: 1.4 + act * 0.25,
          phase: i * 1.9 + act,
          hit: false,
        });
      }
      return hoops;
    }

    function resetPositions(swingerId) {
      S.swingerId = swingerId; // 1 or 2
      S.flyState = 'swing'; // 'swing' | 'air' | 'caught'
      S.caughtT = 0;
      S.flipsThisJump = 0;
      S.flipCooldown = 0;
      // Swinger starts on one bar, Catcher on the opposite bar
      const swBar = swingerId === 1 ? 'L' : 'R';
      const ctBar = swingerId === 1 ? 'R' : 'L';
      S.swBar = swBar;
      S.ctBar = ctBar;
      S.barL.ang = -0.55;
      S.barL.vel = 1.6;
      S.barR.ang = 0.55;
      S.barR.vel = -1.6;

      const sb = swBar === 'L' ? S.barL : S.barR;
      const bp = barPos(swBar === 'L' ? BAR_L : BAR_R, sb.ang);
      S.flyer = { x: bp.x, y: bp.y, vx: 0, vy: 0, rot: 0, spinVel: 0 };
      S.catchPulse = 0;
      S.catchActiveT = 0;
    }

    function resetMatch() {
      held.clear();
      S = {
        phase: 'play',
        won: false,
        time: 0,
        overT: 0,
        shake: 0,
        targetActs: getTargetActs(),
        act: 1,
        catchesInAct: 0,
        totalCatches: 0,
        totalFlips: 0,
        hoopsCleared: 0,
        combo: 0,
        maxCombo: 0,
        hearts: 4,
        maxHearts: 4,
        score: 0,
        barL: { ang: -0.55, vel: 1.6 },
        barR: { ang: 0.55, vel: -1.6 },
        hoops: buildHoopsForAct(1),
        particles: [],
        callouts: [],
        bannerT: 2.3,
        bannerTitle: '第一幕 · 空中双飞人开幕!',
        bannerSub: '飞人蓄力摆荡按F/O起飞翻腾穿星环 · 接手摆荡对准光圈按F/O接住!',
      };
      resetPositions(1);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      ctx.setHudInfo(`马戏合作 · 第${S.act}/${S.targetActs}幕 · 连击×${S.combo} · 喝彩生命 ${S.hearts}/${S.maxHearts} · 得分 ${Math.round(S.score)}`);
    }

    function handlePlayerAction(playerId) {
      if (S.flyState === 'swing' && playerId === S.swingerId) {
        // RELEASE INTO FREE FLIGHT!
        const barDef = S.swBar === 'L' ? BAR_L : BAR_R;
        const bar = S.swBar === 'L' ? S.barL : S.barR;
        const bp = barPos(barDef, bar.ang);
        const dirToTarget = S.swBar === 'L' ? 1 : -1;
        // Tangential pendulum velocity + generous theatrical boost toward opposite catcher!
        const tangX = Math.cos(bar.ang) * bar.vel * barDef.len;
        const tangY = -Math.sin(bar.ang) * bar.vel * barDef.len;
        const launchVx = clamp(tangX * 0.92 + dirToTarget * 210, dirToTarget > 0 ? 290 : -620, dirToTarget > 0 ? 620 : -290);
        const launchVy = clamp(tangY * 0.88 - 220, -490, -140);

        S.flyer = {
          x: bp.x,
          y: bp.y,
          vx: launchVx,
          vy: launchVy,
          rot: 0,
          spinVel: dirToTarget * 5.2,
        };
        S.flyState = 'air';
        S.flipsThisJump = 0;
        playLaunch();
        addStars(bp.x, bp.y, PAL.goldBright, 10);
        addCallout(`P${playerId} 腾空飞跃!`, bp.x, bp.y - 36, PAL.goldBright, 24);
      } else if (S.flyState === 'air') {
        if (playerId === S.swingerId) {
          // Aerial somersault flip!
          if (S.flipCooldown <= 0) {
            S.flipCooldown = 0.28;
            S.flipsThisJump += 1;
            S.totalFlips += 1;
            S.flyer.spinVel = Math.sign(S.flyer.vx || 1) * 14.5;
            S.flyer.vy -= 42;
            S.score += 90;
            playFlip();
            addStars(S.flyer.x, S.flyer.y, PAL.cream, 7);
            addCallout(`空中翻腾 ×${S.flipsThisJump}!`, S.flyer.x, S.flyer.y - 32, PAL.cream, 22);
          }
        } else {
          // CATCHER opens generous catch window!
          S.catchActiveT = 0.34;
          S.catchPulse = 1.0;
          ctx.audio.playTone(440, 0.08, 'triangle', 0.14, 620);
        }
      }
    }

    function executeCatch(perfect) {
      S.flyState = 'caught';
      S.caughtT = 0.65;
      S.totalCatches += 1;
      S.catchesInAct += 1;
      S.combo += 1;
      if (S.combo > S.maxCombo) S.maxCombo = S.combo;
      const pts = (perfect ? 260 : 170) + S.flipsThisJump * 60 + S.combo * 35;
      S.score += pts;
      S.shake = 7;
      playCatch(perfect);
      addStars(S.flyer.x, S.flyer.y, PAL.gold, 22);
      addCallout(perfect ? `★ 完美接住! +${pts} ★` : `成功接住! +${pts}`, S.flyer.x, S.flyer.y - 44, PAL.goldBright, 30);

      if (S.catchesInAct >= 2) {
        S.catchesInAct = 0;
        if (S.act >= S.targetActs) {
          S.phase = 'over';
          S.won = true;
          S.overT = 0;
          S.score += S.hearts * 250;
          playGrandFinale();
          ctx.reportScore(Math.round(S.score));
          ctx.reportState('won');
          updateHud();
          return;
        }
        S.act += 1;
        S.hoops = buildHoopsForAct(S.act);
        S.bannerT = 2.0;
        S.bannerTitle = `第 ${S.act} 幕 · 难度升级!`;
        S.bannerSub = S.act >= 3 ? '移动星环登场! 精准把握抛物线与接手时机!' : '星环加倍! 空中按F/O炫技后空翻!';
      } else {
        // Refresh hoops for return jump!
        for (const hp of S.hoops) hp.hit = false;
      }
      ctx.reportScore(Math.round(S.score));
      updateHud();
    }

    function step(h) {
      S.time += h;
      if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - h);
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 28 * h);
      if (S.flipCooldown > 0) S.flipCooldown = Math.max(0, S.flipCooldown - h);
      if (S.catchActiveT > 0) S.catchActiveT = Math.max(0, S.catchActiveT - h);
      if (S.catchPulse > 0) S.catchPulse = Math.max(0, S.catchPulse - 2.6 * h);

      for (let i = S.particles.length - 1; i >= 0; i--) {
        const pt = S.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vy += 240 * h;
        if (pt.life <= 0) S.particles.splice(i, 1);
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

      // Move Star Hoops
      for (const hp of S.hoops) {
        hp.x = hp.baseX;
        hp.y = hp.baseY + Math.sin(S.time * hp.moveSpd + hp.phase) * hp.moveAmp;
      }

      // Pump both trapeze pendulums!
      const p1Pump = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      const p2Pump = ((held.has('ArrowRight') || held.has('KeyL')) ? 1 : 0) - ((held.has('ArrowLeft') || held.has('KeyJ')) ? 1 : 0);
      const pumpL = S.swBar === 'L' ? (S.swingerId === 1 ? p1Pump : p2Pump) : (S.swingerId === 1 ? p2Pump : p1Pump);
      const pumpR = S.swBar === 'R' ? (S.swingerId === 1 ? p1Pump : p2Pump) : (S.swingerId === 1 ? p2Pump : p1Pump);

      const G_PEND = 7.4;
      for (const [bar, pump] of [[S.barL, pumpL], [S.barR, pumpR]]) {
        const acc = -G_PEND * Math.sin(bar.ang) + pump * 4.4;
        bar.vel += acc * h;
        bar.vel *= Math.pow(0.92, h);
        bar.ang = clamp(bar.ang + bar.vel * h, -1.28, 1.28);
      }

      if (S.flyState === 'caught') {
        S.caughtT -= h;
        const ctBarDef = S.ctBar === 'L' ? BAR_L : BAR_R;
        const ctBar = S.ctBar === 'L' ? S.barL : S.barR;
        const cp = barPos(ctBarDef, ctBar.ang);
        S.flyer.x = cp.x;
        S.flyer.y = cp.y + 18;
        if (S.caughtT <= 0) {
          // Swap Swinger & Catcher roles cleanly!
          resetPositions(S.swingerId === 1 ? 2 : 1);
        }
        return;
      }

      if (S.flyState === 'swing') {
        const swBarDef = S.swBar === 'L' ? BAR_L : BAR_R;
        const swBar = S.swBar === 'L' ? S.barL : S.barR;
        const sp = barPos(swBarDef, swBar.ang);
        S.flyer.x = sp.x;
        S.flyer.y = sp.y;
        S.flyer.rot = -swBar.ang * 0.6;
      } else if (S.flyState === 'air') {
        const f = S.flyer;
        // Subtle air-steering by swinger
        const swPump = S.swingerId === 1 ? p1Pump : p2Pump;
        f.vx += swPump * 110 * h;
        f.vy += 510 * h;
        f.x += f.vx * h;
        f.y += f.vy * h;
        f.rot += f.spinVel * h;
        f.spinVel *= Math.pow(0.45, h);

        // Star Hoops check
        for (const hp of S.hoops) {
          if (!hp.hit && Math.hypot(f.x - hp.x, f.y - hp.y) < hp.r + 22) {
            hp.hit = true;
            S.hoopsCleared += 1;
            S.score += 180;
            playHoop();
            addStars(hp.x, hp.y, PAL.goldBright, 16);
            addCallout('★ 穿过星环 +180 ★', hp.x, hp.y - 38, PAL.gold, 26);
          }
        }

        // Catcher Hand Intersection!
        const ctBarDef = S.ctBar === 'L' ? BAR_L : BAR_R;
        const ctBar = S.ctBar === 'L' ? S.barL : S.barR;
        const cp = barPos(ctBarDef, ctBar.ang);
        const catchDist = Math.hypot(f.x - cp.x, f.y - (cp.y + 16));
        if (catchDist < 72) {
          if (S.catchActiveT > 0) {
            executeCatch(catchDist < 42);
            return;
          } else if (catchDist < 34) {
            // Very close direct hand-to-hand collision still triggers standard catch!
            executeCatch(false);
            return;
          }
        }

        // Missed -> safety net bounce!
        if (f.y >= NET_Y || f.x < 40 || f.x > LW - 40) {
          S.hearts -= 1;
          S.combo = 0;
          S.shake = 12;
          playNetBoing();
          addCallout('落入安全网! 喝彩-1', clamp(f.x, 160, LW - 160), NET_Y - 38, PAL.crimson, 26);
          if (S.hearts <= 0) {
            S.hearts = 0;
            S.phase = 'over';
            S.won = false;
            S.overT = 0;
            ctx.reportScore(Math.round(S.score));
            ctx.reportState('gameover');
          } else {
            resetPositions(S.swingerId);
          }
          updateHud();
        }
      }
    }

    function drawAcrobat(x, y, rot, col, tag, isCatcher) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      // Circus jumpsuit
      c.fillStyle = col;
      rr(c, -12, -14, 24, 28, 7);
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2.5;
      c.stroke();
      // Arms reaching out
      c.strokeStyle = PAL.cream;
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-12, -8); c.lineTo(-22, isCatcher ? 16 : -22);
      c.moveTo(12, -8); c.lineTo(22, isCatcher ? 16 : -22);
      c.stroke();
      // Head
      c.fillStyle = '#fde6c8';
      c.beginPath(); c.arc(0, -22, 10, 0, TAU); c.fill();
      c.restore();

      c.fillStyle = PAL.cream;
      c.font = font(13, 900);
      c.textAlign = 'center';
      c.fillText(tag, x, y - 40);
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = PAL.crimsonDark;
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      if (S.shake > 0.1) {
        c.translate(Math.sin(S.time * 84) * S.shake, Math.cos(S.time * 72) * S.shake);
      }

      // 1. Vintage Big-Top Striped Tent Dome
      c.fillStyle = PAL.dome;
      c.fillRect(0, 56, LW, LH - 94);
      c.fillStyle = PAL.domeStripe;
      for (let i = 0; i < 12; i += 2) {
        c.beginPath();
        c.moveTo(LW * 0.5, 56);
        c.lineTo(i * 120 - 80, LH - 38);
        c.lineTo((i + 1) * 120 - 80, LH - 38);
        c.closePath();
        c.fill();
      }

      // Warm Golden Spotlight Cones sweeping across the Big Top
      for (let s = 0; s < 2; s++) {
        c.save();
        c.fillStyle = 'rgba(244,185,66,0.09)';
        const baseX = s === 0 ? 220 : LW - 220;
        const aimX = LW * 0.5 + Math.sin(S.time * (0.9 + s * 0.35) + s * 2) * 260;
        c.beginPath();
        c.moveTo(baseX, 56);
        c.lineTo(aimX - 130, LH - 38);
        c.lineTo(aimX + 130, LH - 38);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Red Circus Bunting Scallops across top
      c.fillStyle = PAL.crimson;
      for (let x = 0; x < LW; x += 80) {
        c.beginPath();
        c.arc(x + 40, 58, 42, 0, Math.PI);
        c.fill();
      }

      // Safety Net at Bottom
      c.strokeStyle = 'rgba(251,241,220,0.45)';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(60, NET_Y);
      c.quadraticCurveTo(LW * 0.5, NET_Y + 26, LW - 60, NET_Y);
      c.stroke();
      for (let nx = 100; nx < LW - 80; nx += 36) {
        c.beginPath(); c.moveTo(nx, NET_Y + 4); c.lineTo(nx + 18, NET_Y + 22); c.stroke();
      }

      // 2. Glowing Star Hoops
      for (const hp of S.hoops) {
        c.save();
        c.translate(hp.x, hp.y);
        c.strokeStyle = hp.hit ? PAL.teal : PAL.gold;
        c.lineWidth = hp.hit ? 4 : 7;
        c.beginPath();
        c.ellipse(0, 0, hp.r * 0.42, hp.r, 0, 0, TAU);
        c.stroke();
        if (!hp.hit) {
          c.fillStyle = PAL.goldBright;
          c.font = font(22, 900);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('★', 0, -hp.r - 14);
        }
        c.restore();
      }

      // 3. Both Trapeze Rigging Cables & Bars
      const drawTrapezeRig = (def, bar, keyPrefix) => {
        const ang = sm(`${keyPrefix}_ang`, bar.ang, 0.22, 1.5);
        const bp = barPos(def, ang);
        c.strokeStyle = PAL.cream;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(def.px - 14, def.py); c.lineTo(bp.x - 14, bp.y);
        c.moveTo(def.px + 14, def.py); c.lineTo(bp.x + 14, bp.y);
        c.stroke();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 7;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(bp.x - 22, bp.y); c.lineTo(bp.x + 22, bp.y);
        c.stroke();
        return bp;
      };

      const posL = drawTrapezeRig(BAR_L, S.barL, 'trL');
      const posR = drawTrapezeRig(BAR_R, S.barR, 'trR');

      // Catcher & Glowing Catch Window
      const catcherId = S.swingerId === 1 ? 2 : 1;
      const ctPos = S.ctBar === 'L' ? posL : posR;
      c.save();
      const ringR = S.catchActiveT > 0 ? 74 : 58;
      c.strokeStyle = S.catchActiveT > 0 ? PAL.goldBright : 'rgba(244,185,66,0.45)';
      c.lineWidth = S.catchActiveT > 0 ? 5 : 2.5;
      c.setLineDash(S.catchActiveT > 0 ? [] : [8, 6]);
      c.beginPath();
      c.arc(ctPos.x, ctPos.y + 16, ringR, 0, TAU);
      c.stroke();
      c.setLineDash([]);
      c.restore();

      drawAcrobat(ctPos.x, ctPos.y + 8, 0, catcherId === 1 ? PAL.p1 : PAL.p2, `P${catcherId} 接手`, true);

      // Swinger / Flyer
      const fx = sm('fly_x', S.flyer.x, 22, 260);
      const fy = sm('fly_y', S.flyer.y, 22, 260);
      drawAcrobat(fx, fy, S.flyer.rot, S.swingerId === 1 ? PAL.p1 : PAL.p2, `P${S.swingerId} 飞人`, false);

      // Particles & Callouts
      for (const pt of S.particles) {
        c.fillStyle = pt.col;
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillRect(pt.x - pt.sz * 0.5, pt.y - pt.sz * 0.5, pt.sz, pt.sz);
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.max, 0, 1);
        c.font = font(co.size, 900);
        c.textAlign = 'center';
        c.strokeStyle = PAL.ink;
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
        c.fillStyle = 'rgba(139,22,34,0.92)';
        rr(c, LW * 0.5 - 320, 108, 640, 88, 12);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3.5;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = font(28, 900);
        c.textAlign = 'center';
        c.fillText(S.bannerTitle, LW * 0.5, 142);
        c.fillStyle = PAL.goldBright;
        c.font = font(14, 700);
        c.fillText(S.bannerSub, LW * 0.5, 174);
        c.restore();
      }

      if (S.phase === 'over') drawOverCard();
      c.restore();
    }

    function drawHud() {
      c.fillStyle = PAL.crimsonDark;
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.gold;
      c.fillRect(0, 54, LW, 3);

      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.cream;
      c.font = font(16, 900);
      c.fillText('观众喝彩:', 20, 28);
      for (let i = 0; i < S.maxHearts; i++) {
        c.fillStyle = i < S.hearts ? PAL.gold : 'rgba(255,255,255,0.22)';
        c.font = font(22, 900);
        c.fillText('★', 102 + i * 28, 29);
      }

      c.textAlign = 'center';
      c.fillStyle = PAL.goldBright;
      c.font = font(20, 900);
      c.fillText(`第 ${S.act} / ${S.targetActs} 幕  ·  本幕接手 ${S.catchesInAct}/2`, LW * 0.5, 28);

      c.textAlign = 'right';
      c.fillStyle = PAL.cream;
      c.font = font(18, 900);
      c.fillText(`连击 ×${S.combo}  ·  总分 ${Math.round(S.score)}`, LW - 24, 28);

      // Bottom role legend
      c.fillStyle = PAL.crimsonDark;
      c.fillRect(0, LH - 38, LW, 38);
      c.font = font(14, 700);
      c.textAlign = 'left';
      c.fillStyle = '#fca5a5';
      const p1Role = S.swingerId === 1 ? '【当前飞人】A/D蓄力 · F放手飞跃/空中翻腾' : '【当前接手】A/D摆荡对位 · F抓接飞人';
      c.fillText(`P1 红衣 ${p1Role}`, 24, LH - 19);
      c.textAlign = 'right';
      c.fillStyle = '#99f6e4';
      const p2Role = S.swingerId === 2 ? '【当前飞人】J/L(←→)蓄力 · O(回车)放手/翻腾' : '【当前接手】J/L(←→)对位 · O(回车)抓接';
      c.fillText(`P2 青衣 ${p2Role}`, LW - 24, LH - 19);
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(22,28,48,0.82)';
      c.fillRect(0, 0, LW, LH);
      const cw = 540;
      const ch = 330;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = PAL.cream;
      rr(c, cx, cy, cw, ch, 14);
      c.fill();
      c.strokeStyle = S.won ? PAL.gold : PAL.crimson;
      c.lineWidth = 6;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = S.won ? PAL.crimson : PAL.ink;
      c.font = font(36, 900);
      c.fillText(S.won ? '全场起立鼓掌 · 完美谢幕!' : '演出落幕 · 掌声散尽', LW * 0.5, cy + 68);
      c.fillStyle = PAL.ink;
      c.font = font(18, 800);
      c.fillText(`成功接住: ${S.totalCatches}次  ·  空中翻腾: ${S.totalFlips}次  ·  星环: ${S.hoopsCleared}个`, LW * 0.5, cy + 132);
      c.fillText(`最高连击: ×${S.maxCombo}  ·  总分: ${Math.round(S.score)}`, LW * 0.5, cy + 170);

      const bw = 240;
      const bh = 46;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 80;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? PAL.crimson : '#94a3b8';
      rr(c, bx, by, bw, bh, 8);
      c.fill();
      c.fillStyle = PAL.cream;
      c.font = font(20, 900);
      c.fillText('再来一场 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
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
      if (e.code === 'KeyF' || e.code === 'Space') handlePlayerAction(1);
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') handlePlayerAction(2);
      // Allow W/I as convenient extra aerial flip key while flying!
      if (S.flyState === 'air') {
        if (e.code === 'KeyW' && S.swingerId === 1) handlePlayerAction(1);
        if ((e.code === 'ArrowUp' || e.code === 'KeyI') && S.swingerId === 2) handlePlayerAction(2);
      }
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
