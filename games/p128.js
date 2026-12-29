// p128 - 双人盗墓共抬黄金棺 (Cursed Relic Escape)
// Visual Style: Ancient Egyptian papyrus & gold tomb (古埃及莎草纸与黄金墓室)
// Palette: ['#e8d5a8', '#1f1a15', '#1d4ed8', '#eab308', '#10b981', '#b91c1c']
// Core mechanic: Co-op-turned-BETRAYAL!
// Phase 1 (同舟共济): Jointly lift & carry the heavy Golden Sarcophagus past the rolling boulder & twin scarab pressure plates.
// Phase 2 (过河拆桥): Reaching the single-width chasm bridge triggers SUDDEN BETRAYAL — dash-shove (F/O) to steal the Relic & escape solo!

export default {
  id: 'p128',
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
      sand: '#e8d5a8',
      sandDark: '#cfb47c',
      stone: '#5c4b37',
      obsidian: '#1f1a15',
      lapis: '#1d4ed8',
      gold: '#eab308',
      goldBright: '#fde047',
      emerald: '#10b981',
      crimson: '#b91c1c',
      chasm: '#0f0c0a',
      p1: '#dc2626',
      p2: '#2563eb',
    };

    const sm = (k, v, ms = 18, rst = 240) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getTargetWins() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (cfg && cfg.targetScore > 0) return clamp(Math.round(cfg.targetScore), 1, 7);
      return 2; // Best of 3 (first to 2 rounds)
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

    const HALL_TOP = 148;
    const HALL_BOT = 588;
    const BRIDGE_START = 1660;
    const EXIT_X = 2740;
    const BRIDGE_TOP = 308;
    const BRIDGE_BOT = 428;

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function playPlate() {
      ctx.audio.playTone(440, 0.14, 'triangle', 0.18, 660);
    }
    function playGateOpen() {
      ctx.audio.playNoise(0.32, 0.25, 80, 600);
      ctx.audio.playTone(180, 0.3, 'sawtooth', 0.15, 290);
    }
    function playBetrayalGong() {
      ctx.audio.playTone(110, 1.3, 'sawtooth', 0.3, 98);
      ctx.audio.playTone(233, 0.9, 'triangle', 0.22, 220);
      ctx.audio.playNoise(0.35, 0.28, 300, 3200);
    }
    function playShove() {
      ctx.audio.playNoise(0.1, 0.3, 250, 2600);
      ctx.audio.playTone(260, 0.12, 'square', 0.2, 110);
    }
    function playWin() {
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.24, 'triangle', 0.2), i * 95);
      });
    }

    function addCallout(text, x, y, color, size = 28) {
      S.callouts.push({ text, x, y, color, size, life: 1.3, max: 1.3 });
      if (S.callouts.length > 7) S.callouts.shift();
    }
    function addDust(x, y, col, n = 10) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = 60 + Math.random() * 150;
        S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, sz: 4 + Math.random() * 5, life: 0.45 + Math.random() * 0.3, max: 0.75 });
      }
      if (S.particles.length > 150) S.particles.splice(0, S.particles.length - 150);
    }

    function makePlayer(id, x, y) {
      return {
        id,
        x,
        y,
        vx: 0,
        vy: 0,
        carrying: false,
        hasRelic: false,
        shoveCd: 0,
        shoveT: 0,
        stunT: 0,
        dead: false,
        facingX: 1,
        facingY: 0,
      };
    }

    function setupRound() {
      S.stage = 'coop'; // 'coop' | 'betrayal' | 'roundEnd'
      S.stageT = 0;
      S.camX = 0;
      S.boulder = { x: -120, y: (HALL_TOP + HALL_BOT) * 0.5, r: 92, speed: 62, rot: 0 };
      S.coffin = { x: 290, y: 368, vx: 0, vy: 0, open: false };
      S.relic = { x: BRIDGE_START + 30, y: 368, carrier: 0, dropCd: 0 };
      S.p1 = makePlayer(1, 240, 326);
      S.p2 = makePlayer(2, 240, 410);
      S.p1.carrying = true;
      S.p2.carrying = true;
      S.gates = [
        { x: 760, open: false, pTop: { x: 670, y: 202 }, pBot: { x: 670, y: 534 }, lift: 0 },
        { x: 1320, open: false, pTop: { x: 1230, y: 202 }, pBot: { x: 1230, y: 534 }, lift: 0 },
      ];
      S.traps = [
        { x: 500, y: 368, r: 44, phase: 0.5 },
        { x: 1020, y: 280, r: 42, phase: 1.9 },
        { x: 1020, y: 456, r: 42, phase: 3.1 },
      ];
      S.bannerT = 2.3;
      S.bannerTitle = `第 ${S.round} 回合 · 第一阶段：同舟共济`;
      S.bannerSub = '两人共抬黄金棺(F/O抓放) · 踩双甲虫踏板开门 · 甩开滚石冲向独木桥!';
      updateHud();
    }

    function resetMatch() {
      held.clear();
      S = {
        phase: 'play', // 'play' | 'over'
        time: 0,
        overT: 0,
        shake: 0,
        targetWins: getTargetWins(),
        round: 1,
        p1Wins: 0,
        p2Wins: 0,
        winner: 0,
        roundMsg: '',
        betrayalFlash: 0,
        particles: [],
        callouts: [],
        bannerT: 0,
        bannerTitle: '',
        bannerSub: '',
      };
      setupRound();
      ctx.reportState('playing');
      ctx.reportScore(0);
    }

    function updateHud() {
      if (!S) return;
      const mode = S.stage === 'betrayal' ? '⚔ 突发背叛夺宝!' : '🤝 同抬黄金棺';
      ctx.setHudInfo(`P1 ${S.p1Wins} : ${S.p2Wins} P2 · 第${S.round}回合 · ${mode} (先胜${S.targetWins}局)`);
    }

    function triggerBetrayal() {
      S.stage = 'betrayal';
      S.betrayalFlash = 1.0;
      S.shake = 18;
      S.coffin.open = true;
      S.p1.carrying = false;
      S.p2.carrying = false;
      // Grant Golden Ankh to whichever player is slightly closer to bridge, or spawn right ahead!
      const d1 = Math.hypot(S.p1.x - BRIDGE_START, S.p1.y - 368);
      const d2 = Math.hypot(S.p2.x - BRIDGE_START, S.p2.y - 368);
      S.relic.x = BRIDGE_START + 45;
      S.relic.y = 368;
      S.relic.carrier = d1 <= d2 ? 1 : 2;
      S.p1.hasRelic = S.relic.carrier === 1;
      S.p2.hasRelic = S.relic.carrier === 2;
      // Place both on bridge entrance cleanly
      S.p1.x = BRIDGE_START - 12;
      S.p1.y = 342;
      S.p2.x = BRIDGE_START - 12;
      S.p2.y = 394;
      S.boulder.x = Math.max(S.boulder.x, BRIDGE_START - 340);
      S.boulder.speed = 112;
      playBetrayalGong();
      addDust(BRIDGE_START, 368, PAL.goldBright, 26);
      S.bannerT = 2.4;
      S.bannerTitle = '⚠ 过河拆桥 · 只能活一个! ⚠';
      S.bannerSub = '独木石桥容不下两人! 按 F/O 冲撞推开昔日队友，夺走黄金圣物冲向出口!';
      updateHud();
    }

    function endRound(winner, msg) {
      if (S.stage === 'roundEnd') return;
      S.stage = 'roundEnd';
      S.stageT = 2.3;
      S.roundMsg = msg;
      if (winner === 1) S.p1Wins += 1;
      else if (winner === 2) S.p2Wins += 1;
      playWin();
      ctx.reportScore(Math.max(S.p1Wins, S.p2Wins));
      updateHud();

      if (S.p1Wins >= S.targetWins || S.p2Wins >= S.targetWins) {
        S.winner = S.p1Wins >= S.targetWins ? 1 : 2;
      }
    }

    function doAction(p, other) {
      if (p.dead || p.stunT > 0) return;
      if (S.stage === 'coop') {
        if (p.carrying) {
          p.carrying = false;
          ctx.audio.playTone(320, 0.06, 'triangle', 0.14, 220);
        } else if (Math.hypot(p.x - S.coffin.x, p.y - S.coffin.y) < 88) {
          p.carrying = true;
          ctx.audio.playTone(460, 0.07, 'triangle', 0.16, 620);
          addCallout(`P${p.id} 抬起金棺!`, p.x - S.camX, p.y - 34, PAL.goldBright, 20);
        }
      } else if (S.stage === 'betrayal') {
        if (p.shoveCd > 0) return;
        p.shoveCd = 0.85;
        p.shoveT = 0.22;
        const dx = other.x - p.x;
        const dy = other.y - p.y;
        const dd = Math.hypot(dx, dy);
        const dirX = p.facingX || 1;
        const dirY = p.facingY || 0;
        p.vx += dirX * 360;
        p.vy += dirY * 260;
        playShove();
        if (!other.dead && dd < 68) {
          const nx = dd > 0.01 ? dx / dd : dirX;
          const ny = dd > 0.01 ? dy / dd : dirY;
          other.vx += nx * 380;
          other.vy += ny * 410;
          other.stunT = 0.55;
          S.shake = 10;
          addDust(other.x, other.y, PAL.gold, 14);
          if (other.hasRelic && S.relic.dropCd <= 0) {
            other.hasRelic = false;
            p.hasRelic = true;
            S.relic.carrier = p.id;
            S.relic.dropCd = 0.65;
            addCallout(`P${p.id} 抢走黄金圣物!`, p.x - S.camX, p.y - 42, PAL.goldBright, 26);
          } else {
            addCallout('狠推一把!', other.x - S.camX, other.y - 36, PAL.crimson, 24);
          }
        }
      }
    }

    function updatePlayer(p, dx, dy, h) {
      if (p.dead) return;
      if (p.shoveCd > 0) p.shoveCd = Math.max(0, p.shoveCd - h);
      if (p.shoveT > 0) p.shoveT = Math.max(0, p.shoveT - h);
      if (p.stunT > 0) p.stunT = Math.max(0, p.stunT - h);

      const len = Math.hypot(dx, dy) || 1;
      if (dx || dy) {
        p.facingX = dx / len;
        p.facingY = dy / len;
      }

      if (p.stunT <= 0 && p.shoveT <= 0) {
        let spd = 250;
        if (S.stage === 'coop' && p.carrying) {
          const both = S.p1.carrying && S.p2.carrying;
          spd = both ? 195 : 58;
        } else if (S.stage === 'betrayal' && p.hasRelic) {
          spd = 225; // slight relic weight so chaser can catch up and shove!
        }
        p.vx = lerp(p.vx, dx ? (dx / len) * spd : 0, 10 * h);
        p.vy = lerp(p.vy, dy ? (dy / len) * spd : 0, 10 * h);
      } else {
        p.vx *= Math.pow(0.08, h);
        p.vy *= Math.pow(0.08, h);
      }

      p.x += p.vx * h;
      p.y += p.vy * h;

      // Closed stone gates block movement in Phase 1
      if (S.stage === 'coop') {
        p.y = clamp(p.y, HALL_TOP + 24, HALL_BOT - 24);
        p.x = Math.max(80, p.x);
        for (const g of S.gates) {
          if (!g.open && p.x > g.x - 28 && p.x < g.x + 28) {
            p.x = g.x - 28;
          }
        }
      } else if (S.stage === 'betrayal') {
        // Narrow single-width chasm bridge! Falling past top/bottom edge kills player!
        p.x = clamp(p.x, BRIDGE_START - 40, EXIT_X + 60);
        if (p.x >= BRIDGE_START + 20 && (p.y < BRIDGE_TOP - 8 || p.y > BRIDGE_BOT + 8)) {
          p.dead = true;
          addDust(p.x, p.y, PAL.crimson, 18);
          addCallout(`P${p.id} 坠落深渊!`, p.x - S.camX, p.y, PAL.crimson, 30);
          ctx.audio.sfx('lose');
          const other = p.id === 1 ? S.p2 : S.p1;
          if (!other.dead) {
            other.hasRelic = true;
            S.relic.carrier = other.id;
            endRound(other.id, `P${p.id} 坠崖 · P${other.id} 独吞黄金圣物!`);
          }
        }
      }
    }

    function step(h) {
      S.time += h;
      if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - h);
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 30 * h);
      if (S.betrayalFlash > 0) S.betrayalFlash = Math.max(0, S.betrayalFlash - 1.8 * h);
      if (S.relic && S.relic.dropCd > 0) S.relic.dropCd = Math.max(0, S.relic.dropCd - h);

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

      if (S.stage === 'roundEnd') {
        S.stageT -= h;
        if (S.stageT <= 0) {
          if (S.winner) {
            S.phase = 'over';
            S.overT = 0;
            ctx.reportState('won');
            updateHud();
          } else {
            S.round += 1;
            setupRound();
          }
        }
        return;
      }

      // Move players
      updatePlayer(S.p1, (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0), (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0), h);
      updatePlayer(S.p2, ((held.has('ArrowRight') || held.has('KeyL')) ? 1 : 0) - ((held.has('ArrowLeft') || held.has('KeyJ')) ? 1 : 0), ((held.has('ArrowDown') || held.has('KeyK')) ? 1 : 0) - ((held.has('ArrowUp') || held.has('KeyI')) ? 1 : 0), h);

      // Rolling boulder advances relentlessly!
      S.boulder.x += S.boulder.speed * h;
      S.boulder.rot += (S.boulder.speed / S.boulder.r) * h;

      if (S.stage === 'coop') {
        // Coffin physics linked to carriers
        const c1 = S.p1.carrying;
        const c2 = S.p2.carrying;
        if (c1 && c2) {
          const tx = (S.p1.x + S.p2.x) * 0.5;
          const ty = (S.p1.y + S.p2.y) * 0.5;
          S.coffin.x = lerp(S.coffin.x, tx, 10 * h);
          S.coffin.y = lerp(S.coffin.y, ty, 10 * h);
          // Tether both carriers softly to coffin
          for (const p of [S.p1, S.p2]) {
            const dx = p.x - S.coffin.x;
            const dy = p.y - S.coffin.y;
            const d = Math.hypot(dx, dy);
            if (d > 68) {
              p.x = S.coffin.x + (dx / d) * 68;
              p.y = S.coffin.y + (dy / d) * 68;
            }
          }
        } else if (c1 || c2) {
          const carrier = c1 ? S.p1 : S.p2;
          S.coffin.x = lerp(S.coffin.x, carrier.x + 12, 3.2 * h);
          S.coffin.y = lerp(S.coffin.y, carrier.y, 3.2 * h);
        }

        // Prevent coffin passing closed gates
        for (const g of S.gates) {
          if (!g.open && S.coffin.x > g.x - 42) S.coffin.x = g.x - 42;
          if (!g.open) {
            const onTop = Math.hypot(S.p1.x - g.pTop.x, S.p1.y - g.pTop.y) < 36 || Math.hypot(S.p2.x - g.pTop.x, S.p2.y - g.pTop.y) < 36;
            const onBot = Math.hypot(S.p1.x - g.pBot.x, S.p1.y - g.pBot.y) < 36 || Math.hypot(S.p2.x - g.pBot.x, S.p2.y - g.pBot.y) < 36;
            if (onTop && onBot) {
              g.open = true;
              S.shake = 8;
              playGateOpen();
              addCallout('双踏板触发 · 石门升起!', g.x - S.camX, 240, PAL.emerald, 26);
            }
          } else {
            g.lift = Math.min(1, g.lift + 2.2 * h);
          }
        }

        // Periodic flame/spike floor traps
        for (const tr of S.traps) {
          const active = Math.sin(S.time * 2.4 + tr.phase) > 0.55;
          if (active) {
            for (const p of [S.p1, S.p2]) {
              if (p.stunT <= 0 && Math.hypot(p.x - tr.x, p.y - tr.y) < tr.r) {
                p.stunT = 0.5;
                p.carrying = false;
                p.vx = -150;
                S.shake = 7;
                playShove();
                addCallout('踩中机关!', p.x - S.camX, p.y - 30, PAL.crimson, 20);
              }
            }
          }
        }

        // Boulder catches coffin -> both crushed, tie round restart!
        if (S.boulder.x + S.boulder.r - 20 > S.coffin.x) {
          S.shake = 16;
          playBetrayalGong();
          endRound(0, '黄金棺被巨石碾碎! 本局重来');
          return;
        }

        // Enter Phase 2 Betrayal Bridge!
        if (S.coffin.x >= BRIDGE_START - 20) {
          triggerBetrayal();
          return;
        }
      } else if (S.stage === 'betrayal') {
        // Update relic position
        if (S.relic.carrier === 1) { S.relic.x = S.p1.x; S.relic.y = S.p1.y - 26; }
        else if (S.relic.carrier === 2) { S.relic.x = S.p2.x; S.relic.y = S.p2.y - 26; }

        // Boulder crushes lagging player on bridge
        for (const p of [S.p1, S.p2]) {
          if (!p.dead && S.boulder.x + S.boulder.r - 22 > p.x) {
            p.dead = true;
            const other = p.id === 1 ? S.p2 : S.p1;
            if (!other.dead) {
              other.hasRelic = true;
              endRound(other.id, `P${p.id} 被巨石碾压 · P${other.id} 独享宝藏!`);
              return;
            }
          }
        }

        // Exit portal victory!
        if (S.p1.x >= EXIT_X && S.p1.hasRelic) {
          endRound(1, 'P1 携带黄金圣物抢先逃出生天!');
          return;
        }
        if (S.p2.x >= EXIT_X && S.p2.hasRelic) {
          endRound(2, 'P2 携带黄金圣物抢先逃出生天!');
          return;
        }
      }

      // Camera follows progress
      const focusX = S.stage === 'coop' ? S.coffin.x : Math.max(S.p1.x, S.p2.x);
      S.camX = lerp(S.camX, clamp(focusX - LW * 0.45, 0, EXIT_X - LW + 220), 6 * h);
    }

    function drawExplorer(p, col, tag, camX) {
      if (p.dead) return;
      const sx = sm(p.id === 1 ? 'e1_x' : 'e2_x', p.x, 18, 220) - camX;
      const sy = sm(p.id === 1 ? 'e1_y' : 'e2_y', p.y, 18, 220);
      c.save();
      c.translate(sx, sy);

      if (p.stunT > 0) c.globalAlpha = 0.65;
      // Shadow
      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.beginPath(); c.ellipse(0, 18, 18, 8, 0, 0, TAU); c.fill();

      // Adventurer tunic
      c.fillStyle = col;
      rr(c, -15, -14, 30, 30, 8);
      c.fill();
      c.strokeStyle = PAL.obsidian;
      c.lineWidth = 2.5;
      c.stroke();

      // Pith helmet
      c.fillStyle = PAL.sand;
      c.beginPath(); c.arc(0, -18, 12, 0, TAU); c.fill();
      c.strokeStyle = PAL.obsidian;
      c.lineWidth = 2;
      c.stroke();

      // Shove dash ring
      if (p.shoveT > 0) {
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 4;
        c.beginPath(); c.arc(0, 0, 28, 0, TAU); c.stroke();
      }

      // Golden Ankh Relic above carrier in Phase 2!
      if (p.hasRelic) {
        c.save();
        c.translate(0, -44 + Math.sin(S.time * 10) * 3);
        c.fillStyle = 'rgba(253,224,71,0.35)';
        c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, -6, 7, 0, TAU);
        c.moveTo(0, 1); c.lineTo(0, 15);
        c.moveTo(-8, 6); c.lineTo(8, 6);
        c.stroke();
        c.restore();
      }

      c.fillStyle = '#fff';
      c.font = font(12, 900);
      c.textAlign = 'center';
      c.fillText(tag, 0, 32);
      c.restore();
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = PAL.obsidian;
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      if (S.shake > 0.1) {
        c.translate(Math.sin(S.time * 92) * S.shake, Math.cos(S.time * 74) * S.shake);
      }

      const camX = sm('tomb_cam', S.camX, 18, 260);

      // Phase 1 Papyrus Tomb Corridor Floor
      c.fillStyle = PAL.chasm;
      c.fillRect(0, 56, LW, LH - 94);

      const hallRight = BRIDGE_START - camX;
      if (hallRight > 0) {
        c.fillStyle = PAL.sand;
        c.fillRect(0, HALL_TOP, hallRight, HALL_BOT - HALL_TOP);
        // Stone sandstone blocks & hieroglyph border bands
        c.fillStyle = PAL.stone;
        c.fillRect(0, HALL_TOP - 28, hallRight, 28);
        c.fillRect(0, HALL_BOT, hallRight, 28);
        c.strokeStyle = PAL.sandDark;
        c.lineWidth = 2;
        for (let gx = Math.floor(camX / 96) * 96; gx < BRIDGE_START; gx += 96) {
          const sx = gx - camX;
          c.beginPath(); c.moveTo(sx, HALL_TOP); c.lineTo(sx, HALL_BOT); c.stroke();
        }
      }

      // Phase 2 Single-Width Bridge over Dark Chasm!
      const bx1 = BRIDGE_START - camX;
      const bx2 = EXIT_X + 160 - camX;
      if (bx2 > 0 && bx1 < LW) {
        c.fillStyle = '#c8aa70';
        c.fillRect(bx1, BRIDGE_TOP, bx2 - bx1, BRIDGE_BOT - BRIDGE_TOP);
        c.strokeStyle = PAL.crimson;
        c.lineWidth = 4;
        c.strokeRect(bx1, BRIDGE_TOP, bx2 - bx1, BRIDGE_BOT - BRIDGE_TOP);
        // Warning stripes along precipice edges
        c.fillStyle = 'rgba(185,28,28,0.22)';
        c.fillRect(bx1, BRIDGE_TOP, bx2 - bx1, 14);
        c.fillRect(bx1, BRIDGE_BOT - 14, bx2 - bx1, 14);

        c.fillStyle = PAL.goldBright;
        c.font = font(18, 900);
        c.textAlign = 'center';
        c.fillText('⚔ 独木断桥 · 夺宝决裂区 ⚔', (bx1 + bx2) * 0.5, BRIDGE_TOP - 22);
      }

      // Sunlit Temple Exit Portal
      const ex = EXIT_X - camX;
      if (ex > -80 && ex < LW + 120) {
        c.fillStyle = 'rgba(253,224,71,0.28)';
        c.fillRect(ex, BRIDGE_TOP - 10, 90, BRIDGE_BOT - BRIDGE_TOP + 20);
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 5;
        c.strokeRect(ex, BRIDGE_TOP - 10, 90, BRIDGE_BOT - BRIDGE_TOP + 20);
        c.fillStyle = PAL.goldBright;
        c.font = font(20, 900);
        c.textAlign = 'center';
        c.fillText('太阳出口', ex + 45, (BRIDGE_TOP + BRIDGE_BOT) * 0.5 + 4);
      }

      // Floor Traps
      for (const tr of S.traps) {
        const tx = tr.x - camX;
        if (tx < -60 || tx > LW + 60) continue;
        const val = Math.sin(S.time * 2.4 + tr.phase);
        const active = val > 0.55;
        const warn = val > 0.15 && !active;
        c.fillStyle = active ? 'rgba(185,28,28,0.65)' : (warn ? 'rgba(234,179,8,0.35)' : 'rgba(92,75,55,0.25)');
        c.beginPath(); c.arc(tx, tr.y, tr.r, 0, TAU); c.fill();
        c.strokeStyle = active ? PAL.crimson : PAL.stone;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = active ? '#fff' : PAL.obsidian;
        c.font = font(13, 900);
        c.textAlign = 'center';
        c.fillText(active ? '▲尖刺▲' : '机关', tx, tr.y + 4);
      }

      // Twin Scarab Pressure Plates & Stone Gates
      for (const g of S.gates) {
        for (const pl of [g.pTop, g.pBot]) {
          const px = pl.x - camX;
          if (px < -60 || px > LW + 60) continue;
          const stepped = Math.hypot(S.p1.x - pl.x, S.p1.y - pl.y) < 36 || Math.hypot(S.p2.x - pl.x, S.p2.y - pl.y) < 36;
          c.fillStyle = g.open || stepped ? PAL.emerald : PAL.lapis;
          rr(c, px - 26, pl.y - 26, 52, 52, 8);
          c.fill();
          c.strokeStyle = PAL.gold;
          c.lineWidth = 3;
          c.stroke();
          c.fillStyle = '#fff';
          c.font = font(18, 900);
          c.textAlign = 'center';
          c.fillText('🪲', px, pl.y + 6);
        }
        const gx = g.x - camX;
        if (gx > -40 && gx < LW + 40 && g.lift < 0.99) {
          const hGate = (HALL_BOT - HALL_TOP) * (1 - g.lift);
          c.fillStyle = PAL.stone;
          c.fillRect(gx - 14, HALL_TOP, 28, hGate);
          c.strokeStyle = PAL.gold;
          c.lineWidth = 3;
          c.strokeRect(gx - 14, HALL_TOP, 28, hGate);
        }
      }

      // Golden Sarcophagus (Phase 1)
      if (!S.coffin.open) {
        const cx = sm('cof_x', S.coffin.x, 18, 220) - camX;
        const cy = sm('cof_y', S.coffin.y, 18, 220);
        c.save();
        c.translate(cx, cy);
        c.fillStyle = 'rgba(0,0,0,0.32)';
        rr(c, -46, -20, 96, 48, 12); c.fill();
        c.fillStyle = PAL.gold;
        rr(c, -48, -24, 96, 48, 10); c.fill();
        c.strokeStyle = PAL.lapis;
        c.lineWidth = 4;
        c.stroke();
        // Pharaoh stripes
        c.fillStyle = PAL.lapis;
        for (let k = -26; k <= 26; k += 16) c.fillRect(k, -20, 6, 40);
        c.fillStyle = PAL.goldBright;
        c.font = font(14, 900);
        c.textAlign = 'center';
        c.fillText(S.p1.carrying && S.p2.carrying ? '★合抬★' : '黄金棺', 0, 5);
        c.restore();
      }

      // Giant Rolling Tomb Boulder
      const bx = sm('boulder_x', S.boulder.x, 16, 220) - camX;
      c.save();
      c.translate(bx, S.boulder.y);
      c.rotate(S.boulder.rot);
      c.fillStyle = '#4a3d2f';
      c.beginPath(); c.arc(0, 0, S.boulder.r, 0, TAU); c.fill();
      c.strokeStyle = PAL.obsidian;
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = '#786651';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-55, -20); c.lineTo(40, 35);
      c.moveTo(-20, 50); c.lineTo(35, -45);
      c.stroke();
      c.restore();

      // Explorers
      drawExplorer(S.p1, PAL.p1, 'P1', camX);
      drawExplorer(S.p2, PAL.p2, 'P2', camX);

      // Betrayal crimson-gold flash
      if (S.betrayalFlash > 0) {
        c.fillStyle = `rgba(220,38,38,${(S.betrayalFlash * 0.38).toFixed(3)})`;
        c.fillRect(0, 0, LW, LH);
      }

      // Particles & Callouts
      for (const pt of S.particles) {
        c.fillStyle = pt.col;
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillRect(pt.x - camX - pt.sz * 0.5, pt.y - pt.sz * 0.5, pt.sz, pt.sz);
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.max, 0, 1);
        c.font = font(co.size, 900);
        c.textAlign = 'center';
        c.strokeStyle = PAL.obsidian;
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
        c.fillStyle = S.stage === 'betrayal' ? 'rgba(127,29,29,0.92)' : 'rgba(31,26,21,0.9)';
        rr(c, LW * 0.5 - 340, 102, 680, 88, 10);
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = font(26, 900);
        c.textAlign = 'center';
        c.fillText(S.bannerTitle, LW * 0.5, 136);
        c.fillStyle = PAL.sand;
        c.font = font(14, 700);
        c.fillText(S.bannerSub, LW * 0.5, 170);
        c.restore();
      }

      if (S.stage === 'roundEnd' && S.phase !== 'over') {
        c.fillStyle = 'rgba(31,26,21,0.88)';
        rr(c, LW * 0.5 - 290, LH * 0.5 - 52, 580, 104, 12);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 4;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = font(28, 900);
        c.textAlign = 'center';
        c.fillText(S.roundMsg, LW * 0.5, LH * 0.5 - 8);
        c.fillStyle = PAL.sand;
        c.font = font(16, 700);
        c.fillText(`当前比分 P1 ${S.p1Wins} : ${S.p2Wins} P2`, LW * 0.5, LH * 0.5 + 28);
      }

      if (S.phase === 'over') drawOverCard();
      c.restore();
    }

    function drawHud() {
      c.fillStyle = PAL.obsidian;
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.gold;
      c.fillRect(0, 54, LW, 2);

      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = '#fca5a5';
      c.font = font(20, 900);
      c.fillText(`P1 红帽: ${S.p1Wins}`, 24, 28);

      c.textAlign = 'center';
      c.fillStyle = S.stage === 'betrayal' ? PAL.crimson : PAL.goldBright;
      c.font = font(18, 900);
      c.fillText(S.stage === 'betrayal' ? '⚔ 第二阶段：过河拆桥 · 独吞圣物!' : `🤝 第一阶段：合抬金棺逃离滚石 (第${S.round}回合)`, LW * 0.5, 28);

      c.textAlign = 'right';
      c.fillStyle = '#93c5fd';
      c.font = font(20, 900);
      c.fillText(`P2 蓝帽: ${S.p2Wins}`, LW - 24, 28);

      c.fillStyle = PAL.obsidian;
      c.fillRect(0, LH - 38, LW, 38);
      c.font = font(14, 700);
      c.textAlign = 'left';
      c.fillStyle = '#fca5a5';
      c.fillText(`P1: WASD移动 · F(空格)${S.stage === 'betrayal' ? '冲撞抢宝!' : '抬起/放下金棺'}`, 24, LH - 19);
      c.textAlign = 'right';
      c.fillStyle = '#93c5fd';
      c.fillText(`P2: IJKL/方向键移动 · O(回车)${S.stage === 'betrayal' ? '冲撞抢宝!' : '抬起/放下金棺'}`, LW - 24, LH - 19);
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(15,12,10,0.82)';
      c.fillRect(0, 0, LW, LH);
      const cw = 520;
      const ch = 310;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = PAL.sand;
      rr(c, cx, cy, cw, ch, 12);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 6;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = S.winner === 1 ? PAL.crimson : PAL.lapis;
      c.font = font(38, 900);
      c.fillText(`P${S.winner} 独吞法老黄金!`, LW * 0.5, cy + 72);
      c.fillStyle = PAL.obsidian;
      c.font = font(20, 800);
      c.fillText(`最终比分: P1 ${S.p1Wins} : ${S.p2Wins} P2`, LW * 0.5, cy + 138);
      c.font = font(16, 700);
      c.fillText('“患难时同抬金棺，见光处各凭本事。”', LW * 0.5, cy + 178);

      const bw = 240;
      const bh = 46;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 78;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? PAL.obsidian : '#78716c';
      rr(c, bx, by, bw, bh, 8);
      c.fill();
      c.fillStyle = PAL.goldBright;
      c.font = font(20, 900);
      c.fillText('再探古墓 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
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
      if (e.code === 'KeyF' || e.code === 'Space') doAction(S.p1, S.p2);
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') doAction(S.p2, S.p1);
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
