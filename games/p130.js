// p130 - 双人合奏交响乐团 (Duet Symphony Builders)
// Visual Style: Black-gold concert hall sheet music (黑金音乐厅乐谱)
// Palette: ['#0e0f17', '#e6b84c', '#f6efe0', '#f97316', '#38bdf8']
// Core mechanic: Musical co-op rhythm symphony! P1 plays 4 Bass & Timpani lanes (A/S/D/F),
// P2 plays 4 Treble Violin & Piano lanes (J/K/L/O or Left/Down/Right/Enter).
// Web Audio synthesizes genuine layered harmonic chords that blossom into golden acoustic mandalas as Synergy Combo climbs!

export default {
  id: 'p130',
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
      hall: '#0d0e16',
      hallCard: '#151724',
      gold: '#e6b84c',
      goldBright: '#fde68a',
      ivory: '#f6efe0',
      p1: '#f97316',
      p1Glow: 'rgba(249,115,22,0.34)',
      p2: '#38bdf8',
      p2Glow: 'rgba(56,189,248,0.34)',
      emerald: '#34d399',
      crimson: '#f43f5e',
    };

    const sm = (k, v, ms = 18, rst = 240) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getSongBars() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (cfg && cfg.targetScore > 0) return clamp(Math.round(cfg.targetScore), 8, 48);
      return 24; // 24 musical measures (~58s full 3-movement concert)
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

    // Authentic C-Major / A-Minor / F-Major / G-Major Orchestral Frequencies (Hz)
    const BASS_FREQS = [130.81, 164.81, 174.61, 196.0];   // C3, E3, F3, G3 (Cello / Timpani)
    const TREBLE_FREQS = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6 (Violin / Grand Piano)
    const P1_LABELS = ['A', 'S', 'D', 'F'];
    const P2_LABELS = ['J/←', 'K/↓', 'L/→', 'O/↵'];
    const P1_NOTES = ['C3', 'E3', 'F3', 'G3'];
    const P2_NOTES = ['C5', 'E5', 'G5', 'C6'];

    // Lane x positions (Left Staff: P1, Center Concert Mandala Stage, Right Staff: P2)
    const P1_X = [98, 178, 258, 338];
    const P2_X = [942, 1022, 1102, 1182];
    const HIT_Y = 582;
    const SCROLL_SPD = 330; // px per second

    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    // Synthesize authentic cello/timpani (P1) and violin/piano (P2) timbres!
    function playP1Note(lane, boost = 1) {
      const f = BASS_FREQS[lane] || 130.81;
      ctx.audio.playTone(f, 0.28, 'triangle', 0.24 * boost, f * 0.995);
      ctx.audio.playTone(f * 0.5, 0.14, 'sine', 0.18 * boost, f * 0.45);
      ctx.audio.playNoise(0.035, 0.08 * boost, 100, 600); // soft timpani mallet attack
    }
    function playP2Note(lane, boost = 1) {
      const f = TREBLE_FREQS[lane] || 523.25;
      ctx.audio.playTone(f, 0.32, 'sine', 0.2 * boost, f * 1.003);
      ctx.audio.playTone(f * 2, 0.16, 'triangle', 0.07 * boost); // bright harmonic shimmer
    }
    function playDuetChord(p1Lane, p2Lane) {
      playP1Note(p1Lane, 1.15);
      playP2Note(p2Lane, 1.15);
      // Warm fifth shimmer uniting both players!
      ctx.audio.playTone(392.0, 0.36, 'triangle', 0.12);
    }
    function playMiss() {
      ctx.audio.playTone(115, 0.1, 'sawtooth', 0.1, 92);
    }
    function playFinaleChord() {
      [130.81, 261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.55, i < 3 ? 'triangle' : 'sine', 0.14), i * 55);
      });
    }

    // Compose a deterministic 3-movement orchestral chart!
    function composeSymphony(totalBars) {
      const notes = [];
      const beatSec = 0.56; // ~107 BPM graceful concert tempo
      let idSeq = 1;
      // Classical progression across bars: I - vi - IV - V
      const bassProg = [0, 0, 2, 3, 0, 1, 2, 3];
      const leadMotifs = [
        [0, 1, 2, 3],
        [2, 1, 0, 2],
        [3, 2, 1, 2],
        [0, 2, 3, 2],
      ];

      for (let bar = 0; bar < totalBars; bar++) {
        const barStart = 2.0 + bar * 4 * beatSec;
        const mov = bar < totalBars * 0.33 ? 1 : (bar < totalBars * 0.67 ? 2 : 3);
        const root = bassProg[bar % bassProg.length];
        const motif = leadMotifs[bar % leadMotifs.length];

        for (let beat = 0; beat < 4; beat++) {
          const t = barStart + beat * beatSec;
          const isDownbeat = beat === 0;
          const isBackbeat = beat === 2;

          // P1 Bass / Percussion pattern (escalates gracefully across movements)
          let p1Lane = -1;
          if (mov === 1) {
            if (isDownbeat || isBackbeat) p1Lane = isDownbeat ? root : (root + 3) % 4;
          } else if (mov === 2) {
            if (beat === 0 || beat === 1 || beat === 2) p1Lane = beat === 0 ? root : (root + beat) % 4;
          } else {
            p1Lane = (root + (beat % 2 === 0 ? 0 : 2)) % 4;
          }

          // P2 Violin / Piano treble melody pattern
          let p2Lane = -1;
          if (mov === 1) {
            if (beat === 0 || beat === 2 || beat === 3) p2Lane = motif[beat];
          } else if (mov === 2) {
            p2Lane = motif[beat];
          } else {
            p2Lane = motif[beat];
          }

          const isDuet = p1Lane >= 0 && p2Lane >= 0;
          if (p1Lane >= 0) {
            notes.push({ id: idSeq++, side: 1, lane: p1Lane, time: t, duet: isDuet, state: 'pending' });
          }
          if (p2Lane >= 0) {
            notes.push({ id: idSeq++, side: 2, lane: p2Lane, time: t, duet: isDuet, state: 'pending' });
          }

          // Movement 3 soaring eighth-note sparkle on off-beats!
          if (mov === 3 && (beat === 1 || beat === 3)) {
            notes.push({ id: idSeq++, side: 2, lane: (motif[beat] + 1) % 4, time: t + beatSec * 0.5, duet: false, state: 'pending' });
          }
        }
      }
      const endTime = 2.0 + totalBars * 4 * beatSec + 1.8;
      return { notes, endTime };
    }

    function addCallout(text, x, y, color, size = 24) {
      S.callouts.push({ text, x, y, color, size, life: 0.9, max: 0.9 });
      if (S.callouts.length > 10) S.callouts.shift();
    }
    function addBlossom(radius, col, petals = 8) {
      S.blossoms.push({ r: 16, maxR: radius, col, petals, rot: S.time * 0.6, life: 1.25, max: 1.25 });
      if (S.blossoms.length > 14) S.blossoms.shift();
    }

    function resetMatch() {
      const bars = getSongBars();
      const chart = composeSymphony(bars);
      S = {
        phase: 'play',
        won: false,
        time: 0,
        overT: 0,
        shake: 0,
        bars,
        endTime: chart.endTime,
        notes: chart.notes,
        cohesion: 78, // 0..100 shared orchestra gauge
        combo: 0,
        maxCombo: 0,
        duetBlossoms: 0,
        hitsP1: 0,
        hitsP2: 0,
        misses: 0,
        score: 0,
        laneFlash1: [0, 0, 0, 0],
        laneFlash2: [0, 0, 0, 0],
        lastHitP1Time: -9,
        lastHitP1Lane: 0,
        lastHitP2Time: -9,
        lastHitP2Lane: 0,
        energyVis: 0,
        blossoms: [],
        callouts: [],
        bannerT: 2.3,
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const pct = clamp(Math.round((S.time / S.endTime) * 100), 0, 100);
      ctx.setHudInfo(`双人交响 · 乐章进度 ${pct}% · 共鸣连击 ×${S.combo} · 乐团默契 ${Math.round(S.cohesion)}%`);
    }

    function triggerLane(side, lane) {
      if (S.phase !== 'play') return;
      if (side === 1) S.laneFlash1[lane] = 1;
      else S.laneFlash2[lane] = 1;

      // Find nearest pending note in this side & lane within generous timing window (±0.19s)
      let best = null;
      let bestAbs = 0.19;
      for (const nt of S.notes) {
        if (nt.state !== 'pending' || nt.side !== side || nt.lane !== lane) continue;
        const diff = Math.abs(nt.time - S.time);
        if (diff < bestAbs) {
          bestAbs = diff;
          best = nt;
        }
      }

      const lx = side === 1 ? P1_X[lane] : P2_X[lane];
      if (!best) {
        // Gentle quiet acoustic note if pressed early/freestyle (tiny cohesion tap only if way off)
        if (side === 1) playP1Note(lane, 0.45);
        else playP2Note(lane, 0.45);
        return;
      }

      best.state = 'hit';
      const perfect = bestAbs <= 0.085;
      S.combo += 1;
      if (S.combo > S.maxCombo) S.maxCombo = S.combo;
      if (side === 1) {
        S.hitsP1 += 1;
        S.lastHitP1Time = S.time;
        S.lastHitP1Lane = lane;
      } else {
        S.hitsP2 += 1;
        S.lastHitP2Time = S.time;
        S.lastHitP2Lane = lane;
      }

      const mult = 1 + Math.min(2.5, Math.floor(S.combo / 8) * 0.25);
      const pts = Math.round((perfect ? 100 : 65) * mult);
      S.score += pts;
      S.cohesion = clamp(S.cohesion + (perfect ? 2.4 : 1.4), 0, 100);

      // Check synchronized Duet Harmony Blossom!
      if (best.duet && Math.abs(S.lastHitP1Time - S.lastHitP2Time) <= 0.18) {
        S.duetBlossoms += 1;
        S.score += 120;
        S.cohesion = clamp(S.cohesion + 3.0, 0, 100);
        playDuetChord(S.lastHitP1Lane, S.lastHitP2Lane);
        addBlossom(155 + Math.min(80, S.combo * 2), PAL.goldBright, 12);
        addCallout(`✦ 共鸣和弦! ×${S.combo} ✦`, LW * 0.5, 290, PAL.goldBright, 28);
      } else {
        if (side === 1) playP1Note(lane, 1);
        else playP2Note(lane, 1);
        addBlossom(85, side === 1 ? PAL.p1 : PAL.p2, 6);
        addCallout(perfect ? 'PERFECT' : 'GOOD', lx, HIT_Y - 34, perfect ? PAL.goldBright : PAL.ivory, 20);
      }

      ctx.reportScore(Math.round(S.score));
      updateHud();
    }

    function step(h) {
      S.time += h;
      if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - h);
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 28 * h);

      for (let i = 0; i < 4; i++) {
        S.laneFlash1[i] = Math.max(0, S.laneFlash1[i] - 5.5 * h);
        S.laneFlash2[i] = Math.max(0, S.laneFlash2[i] - 5.5 * h);
      }
      const targetEnergy = clamp(S.combo / 28, 0, 1);
      S.energyVis = lerp(S.energyVis, targetEnergy, 4 * h);

      for (let i = S.blossoms.length - 1; i >= 0; i--) {
        const bl = S.blossoms[i];
        bl.life -= h;
        bl.r = lerp(bl.maxR, 16, clamp(bl.life / bl.max, 0, 1));
        bl.rot += 0.65 * h;
        if (bl.life <= 0) S.blossoms.splice(i, 1);
      }
      for (let i = S.callouts.length - 1; i >= 0; i--) {
        const co = S.callouts[i];
        co.life -= h;
        co.y -= 32 * h;
        if (co.life <= 0) S.callouts.splice(i, 1);
      }

      if (S.phase === 'over') {
        S.overT += h;
        return;
      }

      // Check missed notes passing below hit line
      for (const nt of S.notes) {
        if (nt.state === 'pending' && S.time - nt.time > 0.21) {
          nt.state = 'miss';
          S.misses += 1;
          S.combo = 0;
          S.cohesion = clamp(S.cohesion - 6.5, 0, 100);
          playMiss();
          const lx = nt.side === 1 ? P1_X[nt.lane] : P2_X[nt.lane];
          addCallout('MISS', lx, HIT_Y + 24, PAL.crimson, 18);
          if (S.cohesion <= 0) {
            S.phase = 'over';
            S.won = false;
            S.overT = 0;
            ctx.audio.sfx('lose');
            ctx.reportScore(Math.round(S.score));
            ctx.reportState('gameover');
            updateHud();
            return;
          }
          updateHud();
        }
      }

      // Symphony complete!
      if (S.time >= S.endTime) {
        S.phase = 'over';
        S.won = true;
        S.overT = 0;
        S.score += Math.round(S.cohesion * 15);
        playFinaleChord();
        ctx.reportScore(Math.round(S.score));
        ctx.reportState('won');
        updateHud();
      }
    }

    function drawStaffTrack(xs, labels, noteNames, flashes, accent, title) {
      const x0 = xs[0] - 46;
      const w = xs[3] - xs[0] + 92;
      // Velvet score panel
      c.fillStyle = PAL.hallCard;
      rr(c, x0, 68, w, LH - 118, 12);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.5;
      c.stroke();

      // Title
      c.fillStyle = accent;
      c.font = font(16, 900);
      c.textAlign = 'center';
      c.fillText(title, x0 + w * 0.5, 92);

      // Vertical musical staff guide rails & horizontal measure bars
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = flashes[i] > 0.1 ? accent : 'rgba(230,184,76,0.22)';
        c.lineWidth = flashes[i] > 0.1 ? 4 : 1.5;
        c.beginPath();
        c.moveTo(xs[i], 112);
        c.lineTo(xs[i], HIT_Y + 26);
        c.stroke();

        // Hit receptor golden ring
        c.save();
        c.fillStyle = flashes[i] > 0.1 ? accent : 'rgba(230,184,76,0.12)';
        c.beginPath();
        c.arc(xs[i], HIT_Y, 26 + flashes[i] * 5, 0, TAU);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.ivory;
        c.font = font(16, 900);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(labels[i], xs[i], HIT_Y);
        c.fillStyle = PAL.gold;
        c.font = font(11, 700);
        c.fillText(noteNames[i], xs[i], HIT_Y + 38);
        c.restore();
      }

      // Golden horizontal hit line
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(x0 + 12, HIT_Y);
      c.lineTo(x0 + w - 12, HIT_Y);
      c.stroke();
    }

    function drawCenterOrchestra() {
      const cx = LW * 0.5;
      const cy = 345;
      const energy = sm('orch_e', S.energyVis, 0.12, 1.0);

      // Concert Hall Arch & Chandelier Glow
      const glow = c.createRadialGradient(cx, cy, 18, cx, cy, 220);
      glow.addColorStop(0, `rgba(230,184,76,${(0.14 + energy * 0.34).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(13,14,22,0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(cx, cy, 220, 0, TAU);
      c.fill();

      // 5 gilded horizontal sheet-music staff lines behind centerpiece
      c.strokeStyle = 'rgba(230,184,76,0.18)';
      c.lineWidth = 1.5;
      for (let k = -2; k <= 2; k++) {
        c.beginPath();
        c.moveTo(420, cy + k * 18);
        c.lineTo(860, cy + k * 18);
        c.stroke();
      }

      // Acoustic Harmonic Blossom Mandalas!
      for (const bl of S.blossoms) {
        const a = clamp(bl.life / bl.max, 0, 1);
        c.save();
        c.translate(cx, cy);
        c.rotate(bl.rot);
        c.globalAlpha = a * 0.85;
        c.strokeStyle = bl.col;
        c.lineWidth = 2.5;
        for (let p = 0; p < bl.petals; p++) {
          c.rotate(TAU / bl.petals);
          c.beginPath();
          c.ellipse(bl.r * 0.52, 0, bl.r * 0.42, bl.r * 0.16, 0, 0, TAU);
          c.stroke();
        }
        c.restore();
      }

      // Live Reactive Golden Soundwave Ring
      c.save();
      c.translate(cx, cy);
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      c.beginPath();
      const segs = 48;
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * TAU;
        const amp = 78 + energy * 34 + Math.sin(ang * 6 + S.time * 6) * (6 + energy * 14);
        const px = Math.cos(ang) * amp;
        const py = Math.sin(ang) * amp;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.stroke();

      // Center Treble & Bass Clef Synergy Emblem
      c.fillStyle = PAL.goldBright;
      c.font = font(42, 900);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(S.combo > 0 ? `×${S.combo}` : '𝄞', 0, -6);
      c.fillStyle = PAL.ivory;
      c.font = font(14, 800);
      const mov = S.time < S.endTime * 0.33 ? '第一乐章 · 晨曦序曲' : (S.time < S.endTime * 0.67 ? '第二乐章 · 星空圆舞曲' : '第三乐章 · 辉煌终章');
      c.fillText(mov, 0, 32);
      c.restore();

      // Orchestra Tier Lamps below stage
      const tiers = [
        { name: '弦乐组', req: 5 },
        { name: '木管组', req: 14 },
        { name: '铜管组', req: 24 },
        { name: '全厅璀璨', req: 36 },
      ];
      for (let i = 0; i < tiers.length; i++) {
        const tx = 485 + i * 104;
        const ty = 556;
        const lit = S.combo >= tiers[i].req;
        c.fillStyle = lit ? PAL.gold : '#232638';
        rr(c, tx - 44, ty - 16, 88, 32, 8);
        c.fill();
        c.fillStyle = lit ? PAL.hall : '#64748b';
        c.font = font(13, 900);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(tiers[i].name, tx, ty);
      }
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = PAL.hall;
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      // Left P1 Staff, Center Orchestra Stage, Right P2 Staff
      drawStaffTrack(P1_X, P1_LABELS, P1_NOTES, S.laneFlash1, PAL.p1, 'P1 低音大提琴 · 定音鼓');
      drawStaffTrack(P2_X, P2_LABELS, P2_NOTES, S.laneFlash2, PAL.p2, 'P2 小提琴 · 音乐会钢琴');
      drawCenterOrchestra();

      // Falling Musical Notes (smoothed clock so rollback stays butter-smooth!)
      const visTime = sm('sym_t', S.time, 0.08, 2.0);
      for (const nt of S.notes) {
        if (nt.state !== 'pending') continue;
        const dt = nt.time - visTime;
        const ny = HIT_Y - dt * SCROLL_SPD;
        if (ny < 98 || ny > HIT_Y + 65) continue;
        const nx = nt.side === 1 ? P1_X[nt.lane] : P2_X[nt.lane];
        const col = nt.duet ? PAL.goldBright : (nt.side === 1 ? PAL.p1 : PAL.p2);

        c.save();
        c.translate(nx, ny);
        if (nt.duet) {
          c.fillStyle = 'rgba(253,224,71,0.28)';
          c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill();
        }
        // Musical eighth-note head + stem
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(0, 0, 18, 12, -0.25, 0, TAU);
        c.fill();
        c.strokeStyle = PAL.ivory;
        c.lineWidth = 2;
        c.stroke();
        c.strokeStyle = col;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(15, -2);
        c.lineTo(15, -28);
        c.stroke();
        c.restore();
      }

      // Callouts
      for (const co of S.callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.max, 0, 1);
        c.font = font(co.size, 900);
        c.textAlign = 'center';
        c.strokeStyle = PAL.hall;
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
        c.fillStyle = 'rgba(13,14,22,0.92)';
        rr(c, LW * 0.5 - 320, 108, 640, 88, 12);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = font(28, 900);
        c.textAlign = 'center';
        c.fillText('双人合奏交响乐团 · 盛大启幕', LW * 0.5, 142);
        c.fillStyle = PAL.ivory;
        c.font = font(14, 700);
        c.fillText('P1弹奏低音声部(A/S/D/F) · P2弹奏高音声部(J/K/L/O或←↓→回车) · 金色音符同奏绽放和弦!', LW * 0.5, 174);
        c.restore();
      }

      if (S.phase === 'over') drawOverCard();
      c.restore();
    }

    function drawHud() {
      c.fillStyle = '#090a10';
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.gold;
      c.fillRect(0, 54, LW, 2);

      // Cohesion bar
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.ivory;
      c.font = font(15, 900);
      c.fillText('乐团默契', 20, 28);
      c.fillStyle = '#1e2030';
      rr(c, 96, 18, 170, 20, 6); c.fill();
      c.fillStyle = S.cohesion > 35 ? PAL.gold : PAL.crimson;
      rr(c, 96, 18, 170 * (S.cohesion / 100), 20, 6); c.fill();

      // Song Progress Bar (center)
      const prog = clamp(S.time / S.endTime, 0, 1);
      c.fillStyle = '#1e2030';
      rr(c, LW * 0.5 - 150, 20, 300, 16, 6); c.fill();
      c.fillStyle = PAL.emerald;
      rr(c, LW * 0.5 - 150, 20, 300 * prog, 16, 6); c.fill();
      c.fillStyle = PAL.goldBright;
      c.font = font(13, 800);
      c.textAlign = 'center';
      c.fillText(`交响进度 ${Math.round(prog * 100)}%`, LW * 0.5, 10);

      c.textAlign = 'right';
      c.fillStyle = PAL.goldBright;
      c.font = font(18, 900);
      c.fillText(`共鸣和弦 ${S.duetBlossoms}  ·  得分 ${Math.round(S.score)}`, LW - 24, 28);

      // Bottom strip
      c.fillStyle = '#090a10';
      c.fillRect(0, LH - 38, LW, 38);
      c.font = font(14, 700);
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText('P1 低音轨: A / S / D / F (空格同F)', 24, LH - 19);
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.fillText('P2 高音轨: J(←) / K(↓) / L(→) / O(回车)', LW - 24, LH - 19);
      c.textAlign = 'center';
      c.fillStyle = PAL.gold;
      c.fillText('金色音符 = 双人共鸣和弦', LW * 0.5, LH - 19);
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(9,10,16,0.84)';
      c.fillRect(0, 0, LW, LH);
      const cw = 540;
      const ch = 340;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = PAL.hallCard;
      rr(c, cx, cy, cw, ch, 14);
      c.fill();
      c.strokeStyle = S.won ? PAL.gold : PAL.crimson;
      c.lineWidth = 5;
      c.stroke();

      const total = S.hitsP1 + S.hitsP2 + S.misses;
      const acc = total > 0 ? Math.round(((S.hitsP1 + S.hitsP2) / total) * 100) : 0;
      const rank = !S.won ? 'C' : (acc >= 92 ? 'S' : acc >= 80 ? 'A' : 'B');

      c.textAlign = 'center';
      c.fillStyle = S.won ? PAL.goldBright : PAL.crimson;
      c.font = font(36, 900);
      c.fillText(S.won ? `音乐会圆满落幕 · 评级 ${rank}` : '演奏中断 · 默契归零', LW * 0.5, cy + 68);
      c.fillStyle = PAL.ivory;
      c.font = font(18, 700);
      c.fillText(`准确度: ${acc}%  ·  最高连击: ×${S.maxCombo}  ·  共鸣和弦: ${S.duetBlossoms}次`, LW * 0.5, cy + 132);
      c.fillText(`P1命中: ${S.hitsP1}  ·  P2命中: ${S.hitsP2}  ·  总分: ${Math.round(S.score)}`, LW * 0.5, cy + 172);

      const bw = 240;
      const bh = 46;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 80;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? PAL.gold : '#475569';
      rr(c, bx, by, bw, bh, 8);
      c.fill();
      c.fillStyle = PAL.hall;
      c.font = font(20, 900);
      c.fillText('安可重奏 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
      c.restore();
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault?.();
      if (e.repeat || !S) return;
      if (S.phase === 'over' && S.overT > 0.5) {
        if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') {
          resetMatch();
        }
        return;
      }
      if (S.phase !== 'play') return;
      // P1 lanes: A, S, D, F (Space/W mirror lane 3)
      if (e.code === 'KeyA') triggerLane(1, 0);
      else if (e.code === 'KeyS') triggerLane(1, 1);
      else if (e.code === 'KeyD') triggerLane(1, 2);
      else if (e.code === 'KeyF' || e.code === 'Space' || e.code === 'KeyW') triggerLane(1, 3);
      // P2 lanes: J/Left, K/Down, L/Right, O/Enter/Up/I
      else if (e.code === 'KeyJ' || e.code === 'ArrowLeft') triggerLane(2, 0);
      else if (e.code === 'KeyK' || e.code === 'ArrowDown') triggerLane(2, 1);
      else if (e.code === 'KeyL' || e.code === 'ArrowRight') triggerLane(2, 2);
      else if (e.code === 'KeyO' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'ArrowUp' || e.code === 'KeyI') triggerLane(2, 3);
    }, 'keydown');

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
      S = null;
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
