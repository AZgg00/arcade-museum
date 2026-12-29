// g042 - 祭典太鼓达人 (Matsuri Taiko Drum)
// Style: 日本夏日祭典灯笼 (东方美学) | Palette: ['#2b1414', '#ef4444', '#38bdf8']

export default {
  id: 'g042',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.background = '#2b1414';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    // 3 Curated Matsuri songs: [beat, type, rollLen?]
    // type: 'd'=don, 'k'=ka, 'D'=bigDon, 'K'=bigKa, 'r'=roll
    const SONGS = [
      {
        name: '夏夜盆踊',
        diff: '普通',
        bpm: 112,
        speed: 310,
        lead: [293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0],
        pattern: [
          'd.d.k.d.','d.k.d.k.','ddk.d.k.','D...K...',
          'd.d.k.k.','d.k.ddk.','k.k.d.d.','r===....',
          'd.k.d.d.','k.d.k.k.','ddk.kkd.','D.K.D...',
          'd.ddk.k.','d.k.d.kk','ddk.ddk.','r=====..',
          'D.k.d.k.','d.K.k.d.','ddkkd.d.','D...D...',
        ],
      },
      {
        name: '红莲祭典',
        diff: '进阶',
        bpm: 132,
        speed: 375,
        lead: [329.6, 392.0, 440.0, 493.9, 587.3, 659.3, 784.0, 880.0],
        pattern: [
          'd.k.ddk.','k.d.kkd.','ddk.ddk.','D.k.K.d.',
          'd.dkk.d.','k.kdd.k.','dkdkd.k.','r====...',
          'ddk.k.dd','k.d.dkdk','D.ddK.kk','dkdkD...',
          'k.dkd.kd','ddkkddkk','d.k.D.K.','r=====..',
          'dkddk.dk','kdkkd.kd','ddk.kkd.','D.K.D.K.',
          'dkdkddkk','r=====..','D.d.K.k.','D...D...',
        ],
      },
      {
        name: '疾风太鼓',
        diff: '达人',
        bpm: 152,
        speed: 440,
        lead: [392.0, 440.0, 523.3, 587.3, 659.3, 784.0, 880.0, 1046.5],
        pattern: [
          'ddk.dkdk','kkd.kdkd','dkddkdkk','D.dkK.kd',
          'ddkkdkdk','kdkkddkd','dkdkdkd.','r====...',
          'ddk.kkd.','dkdkddkk','D.kkK.dd','dkdkD.K.',
          'kddkkddk','dkkddkkd','ddkkdkdk','r=====..',
          'D.dkD.kd','K.dkK.kd','dkdkddkk','kkddkdkd',
          'ddkkddkk','dkdkD.K.','r======.','D.D.D...',
        ],
      },
    ];

    function buildChart(song) {
      const notes = [];
      const stepSec = 60 / song.bpm / 2; // 8th-note steps
      let stepIdx = 6; // 3-beat lead-in
      let id = 1;
      for (const bar of song.pattern) {
        for (let i = 0; i < bar.length; i++) {
          const ch = bar[i];
          const time = stepIdx * stepSec;
          if (ch === 'd' || ch === 'k' || ch === 'D' || ch === 'K') {
            notes.push({
              id: id++,
              time,
              type: ch === 'd' || ch === 'D' ? 'don' : 'ka',
              big: ch === 'D' || ch === 'K',
              hit: false,
              missed: false,
            });
          } else if (ch === 'r') {
            let len = 1;
            while (i + len < bar.length && bar[i + len] === '=') len++;
            notes.push({
              id: id++,
              time,
              endTime: time + len * stepSec,
              type: 'roll',
              big: true,
              hits: 0,
              hit: false,
              missed: false,
            });
            i += len - 1;
            stepIdx += len - 1;
          }
          stepIdx++;
        }
      }
      return { notes, duration: (stepIdx + 5) * stepSec, stepSec };
    }

    // State
    let songIdx = 0;
    let phase = 'title'; // 'title' | 'playing' | 'result'
    let chart = buildChart(SONGS[songIdx]);
    let songTime = 0;
    let lastBeatStep = -1;
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let soul = 20; // 0..100, >=70 clear, >=78 fever
    let counts = { great: 0, good: 0, miss: 0, rolls: 0 };
    let drumFlash = { d: 0, f: 0, j: 0, k: 0 };
    let drumBounce = 0;
    let laneShake = 0;
    let judgePop = null; // { text, color, life, scale }
    let comboBanner = null; // { text, life }
    let particles = [];
    let fireworks = [];
    let fireworkTimer = 0;
    let buttons = []; // interactive hitboxes for canvas UI

    // Precompute decorative lantern positions
    const LANTERN_CHARS = ['祭', '夏', '魂', '火', '鼓', '雅'];

    function spawnFirework(x, y, palette) {
      const colors = palette || ['#ef4444', '#fbbf24', '#38bdf8', '#fef3c7', '#fb7185'];
      const baseColor = colors[Math.floor(Math.random() * colors.length)];
      const count = 26 + Math.floor(Math.random() * 14);
      const ring = [];
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.12;
        const spd = 65 + Math.random() * 115;
        ring.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: i % 3 === 0 ? '#fef3c7' : baseColor,
          size: 2 + Math.random() * 2.2,
          life: 0.75 + Math.random() * 0.45,
          maxLife: 1.15,
        });
      }
      fireworks.push(...ring);
    }

    function spawnHitBurst(x, y, color, big = false) {
      const n = big ? 20 : 12;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (big ? 110 : 75) + Math.random() * 120;
        particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 25,
          color: i % 3 === 0 ? '#fef3c7' : color,
          size: (big ? 4.5 : 3) + Math.random() * 2.5,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
        });
      }
    }

    function playBgStep(step) {
      const song = SONGS[songIdx];
      const scale = song.lead;
      // Shamisen/flute Japanese pentatonic festival riff
      if (step % 4 === 0) {
        ctx.audio.playTone(scale[0] * 0.5, 0.16, 'triangle', 0.14, scale[0] * 0.46);
      }
      const melIdx = [0, 2, 3, 2, 4, 3, 2, 5, 4, 3, 2, 0, 2, 4, 5, 7][step % 16];
      if (step % 2 === 0 || (step % 8 === 5)) {
        const freq = scale[melIdx % scale.length];
        ctx.audio.playTone(freq, 0.13, 'triangle', 0.11);
      }
      if (soul >= 75 && step % 4 === 2) {
        // High matsuri fue (flute) shimmer in fever mode
        ctx.audio.playTone(scale[(melIdx + 2) % scale.length] * 2, 0.18, 'sine', 0.06);
      }
    }

    function layoutMetrics() {
      const laneY = Math.round(H * 0.54);
      const laneH = clamp(Math.round(H * 0.22), 76, 114);
      const hitX = clamp(Math.round(W * 0.24), 108, 220);
      const drumR = clamp(Math.round(laneH * 0.56), 40, 62);
      return { laneY, laneH, hitX, drumR };
    }

    function startSong(idx = songIdx) {
      songIdx = clamp(idx, 0, SONGS.length - 1);
      chart = buildChart(SONGS[songIdx]);
      songTime = 0;
      lastBeatStep = -1;
      score = 0;
      combo = 0;
      maxCombo = 0;
      soul = 20;
      counts = { great: 0, good: 0, miss: 0, rolls: 0 };
      judgePop = null;
      comboBanner = null;
      particles = [];
      fireworks = [];
      phase = 'playing';
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'wood');
    }

    function updateHud() {
      const s = SONGS[songIdx];
      const pct = Math.round(soul);
      ctx.setHudInfo(`${s.name}(${s.diff}) · ${combo}连击 · 魂${pct}%`);
    }

    function finishSong() {
      phase = 'result';
      const cleared = soul >= 70;
      ctx.reportScore(score);
      ctx.reportState(cleared ? 'won' : 'gameover');
      ctx.audio.sfx(cleared ? 'win' : 'lose', 'wood');
      if (cleared) {
        spawnFirework(W * 0.28, H * 0.24);
        spawnFirework(W * 0.72, H * 0.22);
      }
      updateHud();
    }

    function handleStrike(type, sideKey) {
      if (phase === 'title') {
        startSong(songIdx);
        return;
      }
      if (phase !== 'playing') return;

      // Visual + audio drum feedback
      drumFlash[sideKey] = 1;
      drumBounce = 1;
      if (type === 'don') {
        ctx.audio.sfx('drum');
      } else {
        ctx.audio.sfx('rim');
      }

      const { laneY, hitX } = layoutMetrics();

      // Check active roll note first
      const activeRoll = chart.notes.find(
        (n) => n.type === 'roll' && songTime >= n.time - 0.08 && songTime <= n.endTime + 0.08
      );
      if (activeRoll) {
        activeRoll.hits++;
        counts.rolls++;
        score += 120;
        soul = clamp(soul + 0.9, 0, 100);
        judgePop = { text: `连打 ×${activeRoll.hits}`, color: '#fbbf24', life: 0.45, scale: 1.25 };
        spawnHitBurst(hitX, laneY, '#fbbf24', true);
        if (activeRoll.hits % 4 === 0) {
          spawnFirework(W * (0.2 + Math.random() * 0.6), H * (0.14 + Math.random() * 0.22));
        }
        ctx.reportScore(score);
        updateHud();
        return;
      }

      // Find nearest unhit regular note within 0.145s window
      let bestNote = null;
      let bestAbs = Infinity;
      for (const n of chart.notes) {
        if (n.type === 'roll' || n.hit || n.missed) continue;
        const diff = Math.abs(n.time - songTime);
        if (diff <= 0.145 && diff < bestAbs) {
          bestAbs = diff;
          bestNote = n;
        }
      }
      if (!bestNote) return;

      if (bestNote.type !== type) {
        // Wrong drum surface hit close to note
        if (bestAbs < 0.095) {
          bestNote.missed = true;
          combo = 0;
          counts.miss++;
          soul = clamp(soul - 5.5, 0, 100);
          laneShake = 0.28;
          judgePop = { text: '敲错!', color: '#94a3b8', life: 0.55, scale: 1.0 };
          ctx.audio.playTone(135, 0.09, 'sawtooth', 0.18, 95);
          updateHud();
        }
        return;
      }

      bestNote.hit = true;
      const bigMult = bestNote.big ? 1.5 : 1;
      if (bestAbs <= 0.058) {
        counts.great++;
        combo++;
        const mult = 1 + Math.min(2.0, Math.floor(combo / 10) * 0.25);
        score += Math.round(300 * bigMult * mult);
        soul = clamp(soul + (bestNote.big ? 3.8 : 2.6), 0, 100);
        judgePop = { text: bestNote.big ? '大良!!' : '良', color: '#fbbf24', life: 0.55, scale: 1.3 };
        spawnHitBurst(hitX, laneY, type === 'don' ? '#ef4444' : '#38bdf8', bestNote.big);
        if (bestNote.big || (combo > 0 && combo % 15 === 0)) {
          spawnFirework(W * (0.18 + Math.random() * 0.64), H * (0.14 + Math.random() * 0.22));
        }
      } else if (bestAbs <= 0.112) {
        counts.good++;
        combo++;
        const mult = 1 + Math.min(2.0, Math.floor(combo / 10) * 0.25);
        score += Math.round(150 * bigMult * mult);
        soul = clamp(soul + 1.3, 0, 100);
        judgePop = { text: '可', color: '#fef3c7', life: 0.5, scale: 1.08 };
        spawnHitBurst(hitX, laneY, '#fef3c7', false);
      } else {
        counts.miss++;
        combo = 0;
        soul = clamp(soul - 4.5, 0, 100);
        laneShake = 0.24;
        judgePop = { text: '不可', color: '#94a3b8', life: 0.5, scale: 0.95 };
      }

      if (combo > maxCombo) maxCombo = combo;
      if (combo > 0 && combo % 20 === 0) {
        comboBanner = { text: `${combo} 连击！祭典沸腾！`, life: 1.25 };
        ctx.audio.sfx('score', 'guzheng');
      }
      ctx.reportScore(score);
      updateHud();
    }

    // Input: Keyboard
    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (phase === 'title') {
        if (k === '1') { songIdx = 0; ctx.audio.sfx('click', 'wood'); return; }
        if (k === '2') { songIdx = 1; ctx.audio.sfx('click', 'wood'); return; }
        if (k === '3') { songIdx = 2; ctx.audio.sfx('click', 'wood'); return; }
        if (e.code === 'Space' || e.code === 'Enter') { startSong(songIdx); return; }
      }
      if (phase === 'result') {
        if (e.code === 'Space' || e.code === 'Enter') { startSong(songIdx); return; }
        if (k === '1') { startSong(0); return; }
        if (k === '2') { startSong(1); return; }
        if (k === '3') { startSong(2); return; }
      }
      if (k === 'f') handleStrike('don', 'f');
      else if (k === 'j') handleStrike('don', 'j');
      else if (k === 'd') handleStrike('ka', 'd');
      else if (k === 'k') handleStrike('ka', 'k');
    });

    // Input: Pointer (buttons + clickable taiko drum)
    function onPointerDown(e) {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      for (const b of buttons) {
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          b.onClick();
          return;
        }
      }

      if (phase === 'playing') {
        // Click left/right interactive drum pads at bottom OR the lane drum
        const { laneY, hitX, drumR } = layoutMetrics();
        const padY = H * 0.82;
        const padR = clamp(H * 0.125, 42, 66);
        const dCenter = Math.hypot(px - W * 0.5, py - padY);
        const dLane = Math.hypot(px - hitX, py - laneY);

        if (dLane <= drumR * 1.3) {
          const isRim = dLane > drumR * 0.68;
          const side = px < hitX ? (isRim ? 'd' : 'f') : (isRim ? 'k' : 'j');
          handleStrike(isRim ? 'ka' : 'don', side);
          return;
        }
        if (dCenter <= padR * 1.45) {
          const isRim = dCenter > padR * 0.7;
          const side = px < W * 0.5 ? (isRim ? 'd' : 'f') : (isRim ? 'k' : 'j');
          handleStrike(isRim ? 'ka' : 'don', side);
          return;
        }
        // Fallback: upper/outer screen tap = Ka, center band = Don
        const isEdge = px < W * 0.28 || px > W * 0.72;
        handleStrike(isEdge ? 'ka' : 'don', isEdge ? (px < W * 0.5 ? 'd' : 'k') : (px < W * 0.5 ? 'f' : 'j'));
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // Drawing helpers
    function drawRoundRect(x, y, w, h, r) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
    }

    function drawBackground(t) {
      // Deep warm matsuri summer night gradient
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#1a0a0c');
      bg.addColorStop(0.55, '#2b1414');
      bg.addColorStop(1, '#3b1816');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Subtle seigaiha wave pattern along lower festival backdrop
      g.save();
      g.strokeStyle = 'rgba(251, 191, 36, 0.06)';
      g.lineWidth = 1.2;
      const rad = 28;
      for (let row = 0; row < 4; row++) {
        const cy = H - row * 22;
        for (let cx = (row % 2) * rad; cx < W + rad; cx += rad * 2) {
          for (let k = 1; k <= 3; k++) {
            g.beginPath();
            g.arc(cx, cy, (rad * k) / 3, Math.PI, 0);
            g.stroke();
          }
        }
      }
      g.restore();

      // Distant vermilion Torii gate silhouette
      const tx = W * 0.5;
      const ty = H * 0.4;
      g.save();
      g.fillStyle = 'rgba(120, 22, 22, 0.34)';
      g.fillRect(tx - 62, ty - 42, 12, 85);
      g.fillRect(tx + 50, ty - 42, 12, 85);
      g.beginPath();
      g.moveTo(tx - 92, ty - 48);
      g.quadraticCurveTo(tx, ty - 34, tx + 92, ty - 48);
      g.lineTo(tx + 84, ty - 34);
      g.quadraticCurveTo(tx, ty - 24, tx - 84, ty - 34);
      g.closePath();
      g.fill();
      g.fillRect(tx - 70, ty - 20, 140, 8);
      g.restore();

      // Fireworks layer (behind lanterns)
      for (const f of fireworks) {
        const a = clamp(f.life / f.maxLife, 0, 1);
        g.globalAlpha = a;
        g.fillStyle = f.color;
        g.beginPath();
        g.arc(f.x, f.y, f.size * (0.5 + a * 0.6), 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // Overhead festival rope & swaying chochin paper lanterns
      const lanternCount = clamp(Math.floor(W / 120), 4, 8);
      g.strokeStyle = 'rgba(254, 243, 199, 0.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 14);
      g.quadraticCurveTo(W * 0.5, 42, W, 14);
      g.stroke();

      const feverGlow = soul >= 75 ? 1.25 : 1;
      for (let i = 0; i < lanternCount; i++) {
        const u = (i + 0.5) / lanternCount;
        const lx = u * W;
        const cordY = 14 + 4 * u * (1 - u) * 28;
        const sway = Math.sin(t * 1.8 + i * 1.1) * 4;
        const ly = cordY + 26;

        // Warm radial halo
        const halo = g.createRadialGradient(lx + sway, ly, 4, lx + sway, ly, 46 * feverGlow);
        halo.addColorStop(0, 'rgba(251, 146, 60, 0.34)');
        halo.addColorStop(1, 'rgba(239, 68, 68, 0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(lx + sway, ly, 46 * feverGlow, 0, Math.PI * 2);
        g.fill();

        // String
        g.strokeStyle = '#fef3c7';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(lx, cordY);
        g.lineTo(lx + sway, ly - 18);
        g.stroke();

        // Lantern body
        const lGrad = g.createRadialGradient(lx + sway - 3, ly - 3, 2, lx + sway, ly, 22);
        lGrad.addColorStop(0, '#fef3c7');
        lGrad.addColorStop(0.55, i % 2 === 0 ? '#ef4444' : '#f97316');
        lGrad.addColorStop(1, '#991b1b');
        g.fillStyle = lGrad;
        g.beginPath();
        g.ellipse(lx + sway, ly, 16, 20, 0, 0, Math.PI * 2);
        g.fill();

        // Lantern ribs & caps
        g.fillStyle = '#1f0b0b';
        g.fillRect(lx + sway - 9, ly - 21, 18, 4);
        g.fillRect(lx + sway - 8, ly + 17, 16, 4);
        g.fillStyle = '#fef3c7';
        g.font = 'bold 12px serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(LANTERN_CHARS[i % LANTERN_CHARS.length], lx + sway, ly + 1);
      }
    }

    function drawTaikoNote(x, y, r, type, big) {
      // Drop shadow
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      g.arc(x, y + 4, r, 0, Math.PI * 2);
      g.fill();

      // White rim
      g.fillStyle = '#fef3c7';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();

      // Colored face
      g.fillStyle = type === 'don' ? '#ef4444' : '#38bdf8';
      g.beginPath();
      g.arc(x, y, r - (big ? 5 : 3.5), 0, Math.PI * 2);
      g.fill();

      // Cute traditional drum face eyes + smile
      g.fillStyle = '#2b1414';
      const eo = r * 0.27;
      g.beginPath();
      g.arc(x - eo, y - r * 0.08, big ? 3 : 2.2, 0, Math.PI * 2);
      g.arc(x + eo, y - r * 0.08, big ? 3 : 2.2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#2b1414';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(x, y + r * 0.06, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();

      // Label below note
      g.fillStyle = 'rgba(254, 243, 199, 0.9)';
      g.font = `bold ${big ? 13 : 11}px sans-serif`;
      g.textAlign = 'center';
      g.fillText(type === 'don' ? (big ? '大咚' : '咚') : (big ? '大咔' : '咔'), x, y + r + 14);
    }

    function drawLaneAndDrum(t) {
      const { laneY, laneH, hitX, drumR } = layoutMetrics();
      const shakeY = laneShake > 0 ? Math.sin(t * 70) * laneShake * 8 : 0;

      g.save();
      g.translate(0, shakeY);

      // Soul Gauge Bar above lane
      const barW = Math.min(W * 0.56, 420);
      const barX = W - barW - 22;
      const barY = laneY - laneH * 0.5 - 38;
      g.fillStyle = 'rgba(20, 8, 8, 0.82)';
      drawRoundRect(barX, barY, barW, 18, 9);
      g.fill();
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 1.5;
      g.stroke();

      const fillW = (barW - 4) * (soul / 100);
      const soulGrad = g.createLinearGradient(barX, 0, barX + barW, 0);
      soulGrad.addColorStop(0, '#38bdf8');
      soulGrad.addColorStop(0.68, '#fbbf24');
      soulGrad.addColorStop(1, '#ef4444');
      g.fillStyle = soulGrad;
      if (fillW > 2) {
        drawRoundRect(barX + 2, barY + 2, fillW, 14, 7);
        g.fill();
      }
      // 70% clear threshold marker
      const clearX = barX + barW * 0.7;
      g.strokeStyle = '#fef3c7';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(clearX, barY - 3);
      g.lineTo(clearX, barY + 21);
      g.stroke();
      g.fillStyle = soul >= 70 ? '#fbbf24' : '#fef3c7';
      g.font = 'bold 12px sans-serif';
      g.textAlign = 'left';
      g.fillText(soul >= 75 ? '🔥 祭典狂热 魂' : '魂槽 (70%合格)', barX, barY - 7);
      g.textAlign = 'right';
      g.fillText(`${Math.round(soul)}%`, barX + barW, barY - 7);

      // Song progress bar & score on top-left
      const prog = clamp(songTime / chart.duration, 0, 1);
      g.fillStyle = '#fef3c7';
      g.font = 'bold 22px monospace';
      g.textAlign = 'left';
      g.fillText(`${String(score).padStart(6, '0')}`, 22, barY + 6);
      g.fillStyle = 'rgba(254, 243, 199, 0.72)';
      g.font = '12px sans-serif';
      g.fillText(`${SONGS[songIdx].name} · ${SONGS[songIdx].diff} · 进度 ${Math.round(prog * 100)}%`, 22, barY + 22);

      // Wooden lane housing
      const laneTop = laneY - laneH * 0.5;
      g.fillStyle = soul >= 75 ? '#3f1916' : '#241111';
      g.fillRect(0, laneTop, W, laneH);
      // Gold & crimson lacquered borders
      g.fillStyle = '#991b1b';
      g.fillRect(0, laneTop - 6, W, 6);
      g.fillRect(0, laneTop + laneH, W, 6);
      g.fillStyle = '#fbbf24';
      g.fillRect(0, laneTop - 2, W, 2);
      g.fillRect(0, laneTop + laneH, W, 2);

      // Measure beat lines scrolling across lane
      const song = SONGS[songIdx];
      const beatSec = 60 / song.bpm;
      const firstBeat = Math.floor(songTime / beatSec);
      g.strokeStyle = 'rgba(254, 243, 199, 0.14)';
      g.lineWidth = 1.5;
      for (let b = firstBeat; b < firstBeat + 16; b++) {
        const bx = hitX + (b * beatSec - songTime) * song.speed;
        if (bx > hitX - 30 && bx < W + 20) {
          g.beginPath();
          g.moveTo(bx, laneTop + 4);
          g.lineTo(bx, laneTop + laneH - 4);
          g.stroke();
        }
      }

      // Judgment target ring at hitX
      const pulse = 1 + Math.sin(t * (song.bpm / 60) * Math.PI * 2) * 0.04;
      g.strokeStyle = 'rgba(254, 243, 199, 0.78)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(hitX, laneY, 26 * pulse, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(hitX, laneY, 34, 0, Math.PI * 2);
      g.stroke();

      // Render Notes (back to front so earlier notes draw on top)
      for (let i = chart.notes.length - 1; i >= 0; i--) {
        const n = chart.notes[i];
        if (n.hit) continue;
        const x = hitX + (n.time - songTime) * song.speed;
        if (n.type === 'roll') {
          const ex = hitX + (n.endTime - songTime) * song.speed;
          if (ex < -40 || x > W + 50) continue;
          const r = 24;
          g.fillStyle = '#fbbf24';
          drawRoundRect(x, laneY - r, Math.max(20, ex - x), r * 2, r);
          g.fill();
          g.strokeStyle = '#fef3c7';
          g.lineWidth = 3;
          g.stroke();
          g.fillStyle = '#2b1414';
          g.font = 'bold 13px sans-serif';
          g.textAlign = 'center';
          g.fillText('疾风连打!!', (x + ex) * 0.5, laneY + 5);
          continue;
        }
        if (x < -45 || x > W + 45) continue;
        drawTaikoNote(x, laneY, n.big ? 28 : 20, n.type, n.big);
      }

      // Left Taiko Drum Body (shows exact D/F/J/K quarter flashes)
      const drumX = Math.max(54, hitX - drumR - 22);
      const scale = 1 + drumBounce * 0.08;
      g.save();
      g.translate(drumX, laneY);
      g.scale(scale, scale);

      // Outer wooden rim (Ka)
      g.fillStyle = '#475569';
      g.beginPath();
      g.arc(0, 0, drumR, 0, Math.PI * 2);
      g.fill();
      if (drumFlash.d > 0) {
        g.fillStyle = `rgba(56, 189, 248, ${drumFlash.d})`;
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, drumR, Math.PI * 0.5, Math.PI * 1.5);
        g.closePath();
        g.fill();
      }
      if (drumFlash.k > 0) {
        g.fillStyle = `rgba(56, 189, 248, ${drumFlash.k})`;
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, drumR, -Math.PI * 0.5, Math.PI * 0.5);
        g.closePath();
        g.fill();
      }

      // Inner parchment drum face (Don)
      const faceR = drumR * 0.72;
      g.fillStyle = '#f5e6c8';
      g.beginPath();
      g.arc(0, 0, faceR, 0, Math.PI * 2);
      g.fill();
      if (drumFlash.f > 0) {
        g.fillStyle = `rgba(239, 68, 68, ${drumFlash.f})`;
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, faceR, Math.PI * 0.5, Math.PI * 1.5);
        g.closePath();
        g.fill();
      }
      if (drumFlash.j > 0) {
        g.fillStyle = `rgba(239, 68, 68, ${drumFlash.j})`;
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, faceR, -Math.PI * 0.5, Math.PI * 0.5);
        g.closePath();
        g.fill();
      }

      // Center divider & combo count
      g.strokeStyle = 'rgba(43, 20, 20, 0.25)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, -drumR);
      g.lineTo(0, drumR);
      g.stroke();

      g.fillStyle = combo >= 10 ? '#b91c1c' : '#2b1414';
      g.font = `bold ${combo >= 10 ? 22 : 18}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(combo > 0 ? `${combo}` : '咚', 0, -2);
      g.font = 'bold 10px sans-serif';
      g.fillText(combo > 0 ? '连击' : '太鼓', 0, 16);
      g.restore();

      // Judgment pop text
      if (judgePop && judgePop.life > 0) {
        const a = clamp(judgePop.life * 2.2, 0, 1);
        g.save();
        g.globalAlpha = a;
        g.translate(hitX, laneY - laneH * 0.5 - 18 - (0.55 - judgePop.life) * 28);
        g.scale(judgePop.scale, judgePop.scale);
        g.font = '900 24px sans-serif';
        g.textAlign = 'center';
        g.strokeStyle = '#2b1414';
        g.lineWidth = 5;
        g.strokeText(judgePop.text, 0, 0);
        g.fillStyle = judgePop.color;
        g.fillText(judgePop.text, 0, 0);
        g.restore();
      }

      // Hit burst particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      g.restore();

      // Bottom Interactive Touch/Visual Drum Pad + Key Legend
      const padY = H * 0.82;
      const padR = clamp(H * 0.125, 42, 66);
      g.save();
      g.translate(W * 0.5, padY);
      // Outer blue rim
      g.fillStyle = (drumFlash.d > 0.1 || drumFlash.k > 0.1) ? '#38bdf8' : '#1e3a5f';
      g.beginPath();
      g.arc(0, 0, padR, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 3;
      g.stroke();

      // Inner red center
      g.fillStyle = (drumFlash.f > 0.1 || drumFlash.j > 0.1) ? '#ef4444' : '#7f1d1d';
      g.beginPath();
      g.arc(0, 0, padR * 0.66, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fef3c7';
      g.lineWidth = 2.5;
      g.stroke();

      g.fillStyle = '#fef3c7';
      g.font = 'bold 13px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('F / J 咚', 0, 0);
      g.fillStyle = '#bae6fd';
      g.font = 'bold 11px sans-serif';
      g.fillText('D 咔', -padR * 1.48, 0);
      g.fillText('K 咔', padR * 1.48, 0);
      g.restore();

      // Combo milestone banner
      if (comboBanner && comboBanner.life > 0) {
        g.save();
        g.globalAlpha = clamp(comboBanner.life, 0, 1);
        g.fillStyle = '#fbbf24';
        g.font = '900 22px serif';
        g.textAlign = 'center';
        g.fillText(comboBanner.text, W * 0.5, H * 0.28);
        g.restore();
      }
    }

    function drawTitleOverlay() {
      buttons = [];
      g.fillStyle = 'rgba(26, 10, 12, 0.72)';
      g.fillRect(0, 0, W, H);

      const cx = W * 0.5;
      const cy = H * 0.5;

      g.fillStyle = '#fbbf24';
      g.font = '900 34px serif';
      g.textAlign = 'center';
      g.fillText('祭典太鼓达人', cx, cy - 102);

      g.fillStyle = '#fef3c7';
      g.font = '14px sans-serif';
      g.fillText('F / J 敲击红咚(鼓面) · D / K 敲击蓝咔(鼓边) · 黄色长条疾风连打', cx, cy - 68);

      // 3 Song selection cards
      const cardW = clamp((W - 80) / 3, 118, 172);
      const gap = 14;
      const totalW = cardW * 3 + gap * 2;
      const startX = cx - totalW * 0.5;
      const cardY = cy - 36;
      const cardH = 82;

      SONGS.forEach((s, idx) => {
        const x = startX + idx * (cardW + gap);
        const sel = idx === songIdx;
        g.fillStyle = sel ? 'rgba(239, 68, 68, 0.36)' : 'rgba(43, 20, 20, 0.85)';
        drawRoundRect(x, cardY, cardW, cardH, 12);
        g.fill();
        g.strokeStyle = sel ? '#fbbf24' : 'rgba(254, 243, 199, 0.35)';
        g.lineWidth = sel ? 2.5 : 1.2;
        g.stroke();

        g.fillStyle = '#fef3c7';
        g.font = 'bold 16px serif';
        g.textAlign = 'center';
        g.fillText(`${idx + 1}. ${s.name}`, x + cardW * 0.5, cardY + 30);

        g.fillStyle = idx === 2 ? '#ef4444' : idx === 1 ? '#fbbf24' : '#38bdf8';
        g.font = 'bold 12px sans-serif';
        g.fillText(`${s.diff} · BPM ${s.bpm}`, x + cardW * 0.5, cardY + 56);

        buttons.push({
          x, y: cardY, w: cardW, h: cardH,
          onClick: () => { songIdx = idx; ctx.audio.sfx('click', 'wood'); },
        });
      });

      // Start button
      const bw = 200, bh = 46;
      const bx = cx - bw * 0.5, by = cardY + cardH + 26;
      g.fillStyle = '#ef4444';
      drawRoundRect(bx, by, bw, bh, 23);
      g.fill();
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = '#fef3c7';
      g.font = 'bold 18px sans-serif';
      g.fillText('开演！ (空格 / 点击)', cx, by + 29);

      buttons.push({ x: bx, y: by, w: bw, h: bh, onClick: () => startSong(songIdx) });
    }

    function drawResultOverlay() {
      buttons = [];
      g.fillStyle = 'rgba(26, 10, 12, 0.82)';
      g.fillRect(0, 0, W, H);

      const cx = W * 0.5;
      const cy = H * 0.5;
      const cleared = soul >= 70;
      const totalNotes = Math.max(1, counts.great + counts.good + counts.miss);
      const acc = Math.round(((counts.great + counts.good * 0.5) / totalNotes) * 100);
      const rank = acc >= 95 && cleared ? '极' : acc >= 88 && cleared ? '雅' : cleared ? '优' : '惜';

      // Panel
      const pw = Math.min(W - 40, 420);
      const ph = 276;
      g.fillStyle = '#2b1414';
      drawRoundRect(cx - pw * 0.5, cy - ph * 0.5, pw, ph, 16);
      g.fill();
      g.strokeStyle = cleared ? '#fbbf24' : '#94a3b8';
      g.lineWidth = 2.5;
      g.stroke();

      g.fillStyle = cleared ? '#fbbf24' : '#94a3b8';
      g.font = '900 28px serif';
      g.textAlign = 'center';
      g.fillText(cleared ? `祭典圆满 · 评价「${rank}」` : '魂槽未满 · 再战一曲', cx, cy - 92);

      g.fillStyle = '#fef3c7';
      g.font = 'bold 26px monospace';
      g.fillText(`${score} 分`, cx, cy - 50);

      g.font = '14px sans-serif';
      g.fillStyle = '#fde68a';
      g.fillText(`良 ${counts.great}   可 ${counts.good}   不可 ${counts.miss}   连打 ${counts.rolls}`, cx, cy - 16);
      g.fillStyle = '#bae6fd';
      g.fillText(`最大连击 ${maxCombo} · 精准度 ${acc}% · 最终魂槽 ${Math.round(soul)}%`, cx, cy + 12);

      // Replay & Next Song buttons
      const bw = 152, bh = 42;
      const b1x = cx - bw - 10, b2x = cx + 10, by = cy + 56;
      g.fillStyle = '#ef4444';
      drawRoundRect(b1x, by, bw, bh, 21);
      g.fill();
      g.fillStyle = '#fef3c7';
      g.font = 'bold 15px sans-serif';
      g.fillText('再奏本曲 (空格)', b1x + bw * 0.5, by + 26);
      buttons.push({ x: b1x, y: by, w: bw, h: bh, onClick: () => startSong(songIdx) });

      const nextIdx = (songIdx + 1) % SONGS.length;
      g.fillStyle = '#0284c7';
      drawRoundRect(b2x, by, bw, bh, 21);
      g.fill();
      g.fillStyle = '#fef3c7';
      g.fillText(`下曲: ${SONGS[nextIdx].name}`, b2x + bw * 0.5, by + 26);
      buttons.push({ x: b2x, y: by, w: bw, h: bh, onClick: () => startSong(nextIdx) });
    }

    // Main Loop
    ctx.raf((dt, t) => {
      // Decay flashes & timers
      for (const k of ['d', 'f', 'j', 'k']) drumFlash[k] = Math.max(0, drumFlash[k] - dt * 5.5);
      drumBounce = Math.max(0, drumBounce - dt * 8);
      laneShake = Math.max(0, laneShake - dt * 2.2);
      if (judgePop) judgePop.life -= dt;
      if (comboBanner) comboBanner.life -= dt;

      // Update particles & fireworks
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = fireworks.length - 1; i >= 0; i--) {
        const f = fireworks[i];
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= 0.97;
        f.vy = f.vy * 0.97 + 42 * dt;
        f.life -= dt;
        if (f.life <= 0) fireworks.splice(i, 1);
      }

      // Ambient festival fireworks in title/fever
      fireworkTimer -= dt;
      if (fireworkTimer <= 0 && (phase !== 'playing' || soul >= 75)) {
        fireworkTimer = phase === 'playing' ? 1.15 : 2.1;
        spawnFirework(W * (0.15 + Math.random() * 0.7), H * (0.12 + Math.random() * 0.25));
      }

      if (phase === 'playing') {
        songTime += dt;
        const step = Math.floor(songTime / chart.stepSec);
        if (step > lastBeatStep) {
          lastBeatStep = step;
          playBgStep(step);
        }

        // Check missed notes
        for (const n of chart.notes) {
          if (n.type === 'roll' || n.hit || n.missed) continue;
          if (songTime - n.time > 0.13) {
            n.missed = true;
            counts.miss++;
            combo = 0;
            soul = clamp(soul - 5.2, 0, 100);
            judgePop = { text: '不可', color: '#94a3b8', life: 0.45, scale: 0.95 };
            updateHud();
          }
        }

        if (songTime >= chart.duration) {
          finishSong();
        }
      }

      drawBackground(t);
      if (phase === 'playing') {
        buttons = [];
        drawLaneAndDrum(t);
      } else if (phase === 'title') {
        drawLaneAndDrum(t);
        drawTitleOverlay();
      } else {
        drawLaneAndDrum(t);
        drawResultOverlay();
      }
    });

    ctx.setHudInfo('选择曲目 · F/J红咚 D/K蓝咔');

    return {
      destroy() {},
      restart() {
        startSong(songIdx);
      },
    };
  },
};
