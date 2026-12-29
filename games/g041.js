// g041: 蒸汽波四轨音游 (Vaporwave 4K Rhythm) — 蒸汽波日落舞台
export default {
  id: 'g041',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const g = view.ctx;
    let W = view.w, H = view.h;

    const LANE_KEYS = ['d', 'f', 'j', 'k'];
    const LANE_LABELS = ['D', 'F', 'J', 'K'];
    const LANE_COLORS = ['#00f0ff', '#ff4ecd', '#ff4ecd', '#00f0ff'];

    // MIDI note number -> Hz
    const m2f = (m) => 440 * Math.pow(2, (m - 69) / 12);

    // 3 Original Vaporwave / Synthwave Tracks (procedural synth patterns + synchronized charts)
    const SONGS = [
      {
        id: 0,
        title: '霓虹黄昏 · NEON SUNSET',
        diff: '★★☆ 舒缓蒸汽波',
        bpm: 108,
        bars: 16,
        chords: [
          [57, 60, 64, 67], // Am7
          [53, 57, 60, 64], // Fmaj7
          [48, 52, 55, 59], // Cmaj7
          [55, 59, 62, 67], // G6
        ],
        bass: [45, 41, 36, 43],
        melody: [
          72, 0, 76, 0, 79, 0, 76, 72,
          74, 0, 72, 0, 69, 0, 67, 0,
          72, 0, 76, 79, 81, 0, 79, 76,
          74, 0, 71, 0, 67, 0, 69, 0,
        ],
        density: 1,
      },
      {
        id: 1,
        title: '午夜高架 · MIDNIGHT HIGHWAY',
        diff: '★★★ 疾驰合成波',
        bpm: 124,
        bars: 18,
        chords: [
          [53, 56, 60, 63], // Fm7
          [49, 53, 56, 60], // Dbmaj7
          [51, 55, 58, 63], // Eb6
          [48, 52, 55, 58], // C7
        ],
        bass: [41, 37, 39, 36],
        melody: [
          77, 75, 72, 0, 75, 77, 80, 0,
          73, 72, 68, 0, 72, 73, 77, 0,
          75, 79, 82, 79, 75, 0, 72, 75,
          72, 70, 67, 70, 72, 0, 76, 0,
        ],
        density: 2,
      },
      {
        id: 2,
        title: '超维幻梦 · HYPER DREAM',
        diff: '★★★★ 极限幻彩',
        bpm: 138,
        bars: 20,
        chords: [
          [50, 53, 57, 60], // Dm7
          [46, 50, 53, 57], // Bbmaj7
          [48, 52, 55, 57], // C6
          [45, 49, 52, 55], // A7
        ],
        bass: [38, 34, 36, 33],
        melody: [
          74, 77, 81, 77, 86, 84, 81, 77,
          74, 70, 74, 77, 81, 77, 74, 70,
          72, 76, 79, 84, 81, 79, 76, 72,
          73, 76, 81, 76, 85, 81, 76, 73,
        ],
        density: 3,
      },
    ];

    let songIdx = 0;
    let phase = 'menu'; // menu | playing | results
    let notes = [];
    let nextNoteToJudge = 0;
    let songTime = 0;
    let songDuration = 30;
    let leadIn = 1.6;
    let lastScheduledStep = -1;
    let audioAnchorCtxTime = 0;
    let audioAnchorSongTime = 0;

    // Gameplay metrics
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let counts = { perfect: 0, great: 0, good: 0, miss: 0 };
    let judgeText = '';
    let judgeCol = '#00f0ff';
    let judgeTimer = 0;
    let comboPop = 0;
    let kickPulse = 0;

    const laneFlash = [0, 0, 0, 0];
    const laneHeld = [false, false, false, false];
    const particles = [];
    const eqBars = new Float32Array(16);

    function buildChart(song) {
      const spb = 60 / song.bpm;
      const stepDur = spb / 2; // 8th-note resolution
      const totalSteps = song.bars * 8;
      const list = [];
      let prevLane = 1;

      for (let s = 0; s < totalSteps; s++) {
        const bar = Math.floor(s / 8);
        const beatInBar = s % 8;
        const t = leadIn + s * stepDur;
        const mel = song.melody[s % song.melody.length];

        // Determine if note spawns at this 8th-note step
        let spawn = false;
        let chord = false;
        if (song.density === 1) {
          spawn = beatInBar % 2 === 0 || (mel > 0 && bar >= 4 && beatInBar === 7);
          chord = bar >= 8 && beatInBar === 0;
        } else if (song.density === 2) {
          spawn = mel > 0 || beatInBar === 0 || beatInBar === 4;
          chord = bar >= 4 && (beatInBar === 0 || (bar % 2 === 1 && beatInBar === 4));
        } else {
          spawn = mel > 0 || beatInBar % 2 === 0 || (bar >= 6 && s % 3 === 0);
          chord = bar >= 2 && (beatInBar === 0 || beatInBar === 4);
        }

        if (!spawn) continue;

        // Melodic contour maps naturally onto 4 lanes
        let lane;
        if (mel > 0) {
          lane = clamp(Math.floor(((mel - 67) / 16) * 4), 0, 3);
          if (lane === prevLane && beatInBar % 2 === 1) lane = (lane + 1 + (s % 2)) % 4;
        } else {
          lane = (bar + beatInBar) % 4;
        }
        prevLane = lane;
        list.push({ time: t, lane, hit: false, missed: false });

        if (chord) {
          const lane2 = lane < 2 ? lane + 2 : lane - 2;
          list.push({ time: t, lane: lane2, hit: false, missed: false });
        }
      }

      songDuration = leadIn + totalSteps * stepDur + 1.8;
      return list;
    }

    // === Sample-Accurate Web Audio Vaporwave Synth Scheduler ===
    function scheduleSynthStep(song, step, when) {
      if (ctx.audio.isMuted()) return;
      const ac = ctx.audio.ensure();
      if (!ac || !ctx.audio.masterGain) return;
      const dest = ctx.audio.masterGain;
      const spb = 60 / song.bpm;
      const stepDur = spb / 2;
      const bar = Math.floor(step / 8);
      const b = step % 8;
      const chordIdx = bar % song.chords.length;

      // 1. Punchy 80s Kick on beats 0 & 4
      if (b === 0 || b === 4 || (song.density === 3 && b === 6 && bar % 2 === 1)) {
        const osc = ac.createOscillator();
        const gn = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, when);
        osc.frequency.exponentialRampToValueAtTime(42, when + 0.13);
        gn.gain.setValueAtTime(0.55, when);
        gn.gain.exponentialRampToValueAtTime(0.001, when + 0.17);
        osc.connect(gn); gn.connect(dest);
        osc.start(when); osc.stop(when + 0.18);
      }

      // 2. Gated Reverb Snare on beats 2 & 6
      if (b === 2 || b === 6) {
        const len = Math.floor(ac.sampleRate * 0.14);
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource();
        src.buffer = buf;
        const filt = ac.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = 1850;
        const gn = ac.createGain();
        gn.gain.setValueAtTime(0.28, when);
        gn.gain.exponentialRampToValueAtTime(0.001, when + 0.14);
        src.connect(filt); filt.connect(gn); gn.connect(dest);
        src.start(when);
      }

      // 3. Crisp Hi-Hat on off-beats
      if (b % 2 === 1) {
        const osc = ac.createOscillator();
        const gn = ac.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(6800, when);
        gn.gain.setValueAtTime(0.035, when);
        gn.gain.exponentialRampToValueAtTime(0.001, when + 0.03);
        osc.connect(gn); gn.connect(dest);
        osc.start(when); osc.stop(when + 0.035);
      }

      // 4. Driving Outrun Saw Bass (8th-note octave bounce)
      const bassNote = song.bass[chordIdx] + (b % 2 === 1 ? 12 : 0);
      {
        const osc = ac.createOscillator();
        const lp = ac.createBiquadFilter();
        const gn = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(m2f(bassNote), when);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(720, when);
        lp.frequency.exponentialRampToValueAtTime(220, when + stepDur * 0.9);
        gn.gain.setValueAtTime(0.18, when);
        gn.gain.exponentialRampToValueAtTime(0.001, when + stepDur * 0.92);
        osc.connect(lp); lp.connect(gn); gn.connect(dest);
        osc.start(when); osc.stop(when + stepDur);
      }

      // 5. Lush Vaporwave Pad Chord at bar start
      if (b === 0) {
        const notesInChord = song.chords[chordIdx];
        const padDur = stepDur * 7.8;
        for (const mn of notesInChord) {
          const osc = ac.createOscillator();
          const lp = ac.createBiquadFilter();
          const gn = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(m2f(mn), when);
          lp.type = 'lowpass';
          lp.frequency.value = 1400;
          gn.gain.setValueAtTime(0.001, when);
          gn.gain.linearRampToValueAtTime(0.055, when + 0.14);
          gn.gain.exponentialRampToValueAtTime(0.001, when + padDur);
          osc.connect(lp); lp.connect(gn); gn.connect(dest);
          osc.start(when); osc.stop(when + padDur + 0.04);
        }
      }

      // 6. Detuned Neon Lead Synth Melody
      const mel = song.melody[step % song.melody.length];
      if (mel > 0) {
        for (const det of [-6, 6]) {
          const osc = ac.createOscillator();
          const gn = ac.createGain();
          osc.type = song.density === 1 ? 'triangle' : 'sawtooth';
          osc.frequency.setValueAtTime(m2f(mel), when);
          osc.detune.value = det;
          const lp = ac.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(2600, when);
          lp.frequency.exponentialRampToValueAtTime(900, when + stepDur * 1.4);
          gn.gain.setValueAtTime(0.075, when);
          gn.gain.exponentialRampToValueAtTime(0.001, when + stepDur * 1.5);
          osc.connect(lp); lp.connect(gn); gn.connect(dest);
          osc.start(when); osc.stop(when + stepDur * 1.55);
        }
      }
    }

    function startSong(idx) {
      songIdx = clamp(idx, 0, SONGS.length - 1);
      const song = SONGS[songIdx];
      notes = buildChart(song);
      nextNoteToJudge = 0;
      songTime = 0;
      lastScheduledStep = -1;
      score = 0;
      combo = 0;
      maxCombo = 0;
      counts = { perfect: 0, great: 0, good: 0, miss: 0 };
      judgeText = '';
      judgeTimer = 0;
      particles.length = 0;
      phase = 'playing';

      const ac = ctx.audio.ensure();
      audioAnchorCtxTime = ac ? ac.currentTime : 0;
      audioAnchorSongTime = 0;

      ctx.reportScore(0);
      ctx.reportState('playing');
      ctx.setHudInfo(`${song.title} · ${song.bpm} BPM`);
      syncTrackUI();
    }

    function spawnHitBurst(lane, col, count = 14) {
      const { hitX, hitY } = getLaneHitPos(lane);
      for (let i = 0; i < count; i++) {
        const a = -Math.PI * Math.random();
        const sp = 70 + Math.random() * 210;
        particles.push({
          x: hitX + (Math.random() - 0.5) * 28,
          y: hitY,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          life: 0.35 + Math.random() * 0.28,
          maxLife: 0.63,
          r: 2 + Math.random() * 3.5,
          col,
        });
      }
    }

    function registerJudge(type, lane) {
      if (type === 'miss') {
        counts.miss++;
        combo = 0;
        judgeText = 'MISS';
        judgeCol = '#fb7185';
        judgeTimer = 0.55;
        return;
      }
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      comboPop = 1;
      const mult = 1 + Math.min(3, Math.floor(combo / 15)) * 0.25;
      if (type === 'perfect') {
        counts.perfect++;
        score += Math.round(300 * mult);
        judgeText = 'PERFECT';
        judgeCol = '#ffd166';
        spawnHitBurst(lane, '#ffd166', 16);
      } else if (type === 'great') {
        counts.great++;
        score += Math.round(200 * mult);
        judgeText = 'GREAT';
        judgeCol = '#00f0ff';
        spawnHitBurst(lane, '#00f0ff', 11);
      } else {
        counts.good++;
        score += Math.round(100 * mult);
        judgeText = 'GOOD';
        judgeCol = '#ff4ecd';
        spawnHitBurst(lane, '#ff4ecd', 7);
      }
      judgeTimer = 0.55;
      ctx.reportScore(score);
    }

    function triggerLane(lane) {
      laneFlash[lane] = 1;
      if (phase !== 'playing') return;

      // Find closest unhit note in this lane within 155ms window
      let best = null;
      let bestAbs = 0.155;
      for (let i = nextNoteToJudge; i < notes.length; i++) {
        const n = notes[i];
        if (n.hit || n.missed) continue;
        if (n.time - songTime > 0.16) break;
        if (n.lane !== lane) continue;
        const diff = Math.abs(n.time - songTime);
        if (diff < bestAbs) {
          bestAbs = diff;
          best = n;
        }
      }

      if (best) {
        best.hit = true;
        ctx.audio.playTone(540 + lane * 130, 0.045, 'triangle', 0.14, 880 + lane * 120);
        if (bestAbs <= 0.052) registerJudge('perfect', lane);
        else if (bestAbs <= 0.10) registerJudge('great', lane);
        else registerJudge('good', lane);
      } else {
        ctx.audio.playTone(180 + lane * 25, 0.035, 'sine', 0.06);
      }
    }

    function calcAccuracy() {
      const tot = counts.perfect + counts.great + counts.good + counts.miss;
      if (!tot) return 100;
      return ((counts.perfect + counts.great * 0.75 + counts.good * 0.4) / tot) * 100;
    }

    function getRank(acc) {
      if (acc >= 96 && counts.miss === 0) return 'S+';
      if (acc >= 92) return 'S';
      if (acc >= 84) return 'A';
      if (acc >= 72) return 'B';
      return 'C';
    }

    // Perspective highway geometry helpers
    function getHighwayMetrics() {
      const topY = H * 0.34;
      const hitY = H - 72;
      const topW = Math.min(170, W * 0.24);
      const botW = Math.min(440, W * 0.82);
      return { topY, hitY, topW, botW, cx: W / 2 };
    }

    function getLaneHitPos(lane) {
      const m = getHighwayMetrics();
      const frac = (lane + 0.5) / 4 - 0.5;
      return { hitX: m.cx + frac * m.botW, hitY: m.hitY };
    }

    function update(dt) {
      for (let i = 0; i < 4; i++) {
        laneFlash[i] = Math.max(0, laneFlash[i] - dt * 5.2);
      }
      if (judgeTimer > 0) judgeTimer = Math.max(0, judgeTimer - dt);
      if (comboPop > 0) comboPop = Math.max(0, comboPop - dt * 5);
      kickPulse = Math.max(0, kickPulse - dt * 4.5);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 460 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // Ambient equalizer decay
      for (let i = 0; i < eqBars.length; i++) {
        eqBars[i] = Math.max(0.08, eqBars[i] - dt * 2.2);
      }

      if (phase !== 'playing') return;

      const song = SONGS[songIdx];
      const ac = ctx.audio.ctx;
      if (ac && ac.state === 'running' && !ctx.audio.isMuted() && audioAnchorCtxTime > 0) {
        songTime = audioAnchorSongTime + (ac.currentTime - audioAnchorCtxTime);
      } else {
        songTime += dt;
        if (ac && ac.state === 'running') {
          audioAnchorCtxTime = ac.currentTime;
          audioAnchorSongTime = songTime;
        }
      }

      // Schedule Web Audio synth steps with 140ms lookahead
      const spb = 60 / song.bpm;
      const stepDur = spb / 2;
      const totalSteps = song.bars * 8;
      const lookahead = 0.14;
      const targetStep = Math.floor((songTime + lookahead - leadIn) / stepDur);
      for (let s = lastScheduledStep + 1; s <= Math.min(targetStep, totalSteps - 1); s++) {
        if (s < 0) continue;
        lastScheduledStep = s;
        const stepSongTime = leadIn + s * stepDur;
        const acNow = ctx.audio.ctx ? ctx.audio.ctx.currentTime : 0;
        const when = Math.max(acNow + 0.005, acNow + (stepSongTime - songTime));
        scheduleSynthStep(song, s, when);
      }

      // Visual beat pulse & horizon spectrum animation
      const beatPhase = (songTime - leadIn) / spb;
      if (beatPhase >= 0 && songTime < songDuration - 1.5) {
        const frac = beatPhase - Math.floor(beatPhase);
        if (frac < 0.08) kickPulse = Math.max(kickPulse, 1 - frac * 10);
        const curStep = Math.floor((songTime - leadIn) / stepDur);
        for (let i = 0; i < eqBars.length; i++) {
          const target = 0.18 + 0.72 * Math.abs(Math.sin(curStep * 0.7 + i * 0.55)) * (0.6 + kickPulse * 0.4);
          eqBars[i] = lerp(eqBars[i], target, clamp(dt * 14, 0, 1));
        }
      }

      // Detect missed notes
      while (nextNoteToJudge < notes.length) {
        const n = notes[nextNoteToJudge];
        if (n.hit || n.missed) { nextNoteToJudge++; continue; }
        if (songTime - n.time > 0.155) {
          n.missed = true;
          registerJudge('miss', n.lane);
          nextNoteToJudge++;
        } else {
          break;
        }
      }

      // End of song check
      if (songTime >= songDuration) {
        phase = 'results';
        const acc = calcAccuracy();
        const isFC = counts.miss === 0 && counts.perfect + counts.great + counts.good > 0;
        ctx.reportScore(score);
        if (acc >= 70) {
          ctx.reportState('won');
          ctx.audio.sfx('win');
        } else {
          ctx.audio.sfx('bell');
        }
        ctx.setHudInfo(`${song.title} 完成 · 评级 ${getRank(acc)}${isFC ? ' · FULL COMBO!' : ''}`);
        syncTrackUI();
      }
    }

    function render(t) {
      const m = getHighwayMetrics();
      const hy = m.topY;

      // 1. Vaporwave Twilight Sky
      const sky = g.createLinearGradient(0, 0, 0, hy);
      sky.addColorStop(0, '#0f0420');
      sky.addColorStop(0.55, '#1b0933');
      sky.addColorStop(1, '#7a196a');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, hy);

      // 2. Retro Sliced Sunset Sun (pulses on kick)
      const sunR = Math.min(W, H) * (0.14 + kickPulse * 0.015);
      const sunY = hy - sunR * 0.18;
      g.save();
      g.beginPath();
      g.arc(W / 2, sunY, sunR, 0, Math.PI * 2);
      g.clip();
      const sunGrad = g.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
      sunGrad.addColorStop(0, '#ffe66d');
      sunGrad.addColorStop(0.5, '#ff6b9d');
      sunGrad.addColorStop(1, '#ff4ecd');
      g.fillStyle = sunGrad;
      g.fillRect(W / 2 - sunR, sunY - sunR, sunR * 2, sunR * 2);
      // Horizontal VHS slices through bottom half of sun
      g.fillStyle = '#3c0d4d';
      for (let k = 0; k < 6; k++) {
        const sy = sunY + sunR * (0.08 + k * 0.15);
        g.fillRect(W / 2 - sunR, sy, sunR * 2, 2 + k * 1.4);
      }
      g.restore();

      // 3. Horizon Spectrum Equalizer Bars
      const barSpan = Math.min(W * 0.72, 560);
      const barW = barSpan / eqBars.length;
      for (let i = 0; i < eqBars.length; i++) {
        const bh = eqBars[i] * 48;
        g.fillStyle = i % 2 === 0 ? 'rgba(0, 240, 255, 0.36)' : 'rgba(255, 78, 205, 0.36)';
        g.fillRect(W / 2 - barSpan / 2 + i * barW + 2, hy - bh, barW - 4, bh);
      }

      // 4. Synthwave Perspective Horizon Floor
      const floor = g.createLinearGradient(0, hy, 0, H);
      floor.addColorStop(0, '#220742');
      floor.addColorStop(1, '#090214');
      g.fillStyle = floor;
      g.fillRect(0, hy, W, H - hy);

      // Animated scrolling perspective grid outside the highway
      g.strokeStyle = 'rgba(0, 240, 255, 0.2)';
      g.lineWidth = 1;
      for (let i = -9; i <= 9; i++) {
        g.beginPath();
        g.moveTo(W / 2 + i * 32, hy);
        g.lineTo(W / 2 + i * 210, H);
        g.stroke();
      }
      const gridScroll = (t * 0.75) % 1;
      for (let k = 0; k < 9; k++) {
        const z = (k + gridScroll) / 9;
        const y = hy + z * z * (H - hy);
        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      }

      // Horizon neon glow line
      g.strokeStyle = '#ff4ecd';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, hy); g.lineTo(W, hy); g.stroke();

      // 5. Perspective 4-Lane Highway Deck
      const tl = m.cx - m.topW / 2, tr = m.cx + m.topW / 2;
      const bl = m.cx - m.botW / 2, br = m.cx + m.botW / 2;
      g.fillStyle = 'rgba(15, 5, 32, 0.88)';
      g.beginPath();
      g.moveTo(tl, hy); g.lineTo(tr, hy); g.lineTo(br, H); g.lineTo(bl, H);
      g.closePath();
      g.fill();

      // Lane flash columns & dividers
      for (let l = 0; l < 4; l++) {
        const f0 = l / 4 - 0.5, f1 = (l + 1) / 4 - 0.5;
        const alpha = Math.max(laneFlash[l] * 0.32, laneHeld[l] ? 0.16 : 0);
        if (alpha > 0.01) {
          g.fillStyle = l === 0 || l === 3 ? `rgba(0,240,255,${alpha})` : `rgba(255,78,205,${alpha})`;
          g.beginPath();
          g.moveTo(m.cx + f0 * m.topW, hy);
          g.lineTo(m.cx + f1 * m.topW, hy);
          g.lineTo(m.cx + f1 * m.botW, H);
          g.lineTo(m.cx + f0 * m.botW, H);
          g.closePath();
          g.fill();
        }
      }
      for (let i = 0; i <= 4; i++) {
        const f = i / 4 - 0.5;
        g.strokeStyle = i === 0 || i === 4 ? '#00f0ff' : 'rgba(255, 78, 205, 0.35)';
        g.lineWidth = i === 0 || i === 4 ? 2.4 : 1.2;
        g.beginPath();
        g.moveTo(m.cx + f * m.topW, hy);
        g.lineTo(m.cx + f * m.botW, H);
        g.stroke();
      }

      // Judgment line & 4 Key Receptors
      const hitFrac = (m.hitY - hy) / (H - hy);
      const hitW = lerp(m.topW, m.botW, hitFrac);
      g.strokeStyle = '#ffd166';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(m.cx - hitW / 2, m.hitY);
      g.lineTo(m.cx + hitW / 2, m.hitY);
      g.stroke();

      for (let l = 0; l < 4; l++) {
        const cx = m.cx + ((l + 0.5) / 4 - 0.5) * hitW;
        const lw = hitW / 4 - 10;
        const col = LANE_COLORS[l];
        const active = laneHeld[l] || laneFlash[l] > 0.25;
        g.fillStyle = active ? col : 'rgba(27, 9, 51, 0.9)';
        g.strokeStyle = col;
        g.lineWidth = 2.2;
        g.beginPath();
        g.roundRect(cx - lw / 2, m.hitY - 12, lw, 24, 6);
        g.fill();
        g.stroke();
        g.fillStyle = active ? '#1b0933' : '#f8fafc';
        g.font = '800 14px ui-monospace, Menlo, monospace';
        g.textAlign = 'center';
        g.fillText(LANE_LABELS[l], cx, m.hitY + 5);
      }

      // 6. Approaching Neon Notes (perspective-projected)
      if (phase === 'playing') {
        const approachTime = 1.35; // seconds from horizon to hit line
        for (let i = nextNoteToJudge; i < notes.length; i++) {
          const n = notes[i];
          if (n.hit || n.missed) continue;
          const dtNote = n.time - songTime;
          if (dtNote > approachTime) break;
          if (dtNote < -0.16) continue;

          // Perspective z curve (slow near horizon, crisp acceleration toward hit line)
          const raw = 1 - dtNote / approachTime;
          const p = clamp(raw, 0, 1.12);
          const ease = p * p * 0.55 + p * 0.45;
          const ny = lerp(hy, m.hitY, ease);
          const curW = lerp(m.topW, hitW, ease);
          const nw = curW / 4 - 8;
          const nh = lerp(5, 18, ease);
          const nx = m.cx + ((n.lane + 0.5) / 4 - 0.5) * curW;
          const col = LANE_COLORS[n.lane];

          g.fillStyle = col;
          g.shadowColor = col;
          g.shadowBlur = 12;
          g.beginPath();
          g.roundRect(nx - nw / 2, ny - nh / 2, nw, nh, 4);
          g.fill();
          g.shadowBlur = 0;
          g.fillStyle = '#ffffff';
          g.fillRect(nx - nw * 0.35, ny - nh * 0.2, nw * 0.7, Math.max(2, nh * 0.25));
        }

        // Song progress bar & live HUD
        const prog = clamp(songTime / songDuration, 0, 1);
        g.fillStyle = 'rgba(255,255,255,0.14)';
        g.fillRect(16, 12, W - 32, 4);
        const pg = g.createLinearGradient(16, 0, W - 16, 0);
        pg.addColorStop(0, '#00f0ff'); pg.addColorStop(1, '#ff4ecd');
        g.fillStyle = pg;
        g.fillRect(16, 12, (W - 32) * prog, 4);

        const acc = calcAccuracy();
        g.textAlign = 'left';
        g.fillStyle = '#00f0ff';
        g.font = '700 13px ui-monospace, Menlo, monospace';
        g.fillText(`ACC ${acc.toFixed(1)}% · ${getRank(acc)}`, 18, 36);

        g.textAlign = 'right';
        g.fillStyle = '#ff4ecd';
        g.fillText(`SCORE ${score}`, W - 18, 36);

        // Center Combo & Judgment callout
        if (combo >= 2) {
          const sc = 1 + comboPop * 0.22;
          g.save();
          g.translate(W / 2, hy + 48);
          g.scale(sc, sc);
          g.textAlign = 'center';
          g.fillStyle = '#ffd166';
          g.font = '900 34px system-ui, sans-serif';
          g.fillText(`${combo}`, 0, 0);
          g.fillStyle = '#e2e8f0';
          g.font = '700 11px ui-monospace, Menlo, monospace';
          g.fillText('COMBO', 0, 16);
          g.restore();
        }
        if (judgeTimer > 0) {
          g.save();
          g.globalAlpha = clamp(judgeTimer * 2.2, 0, 1);
          g.textAlign = 'center';
          g.fillStyle = judgeCol;
          g.font = '900 22px ui-monospace, Menlo, monospace';
          g.fillText(judgeText, W / 2, m.hitY - 44);
          g.restore();
        }
      }

      // Hit Burst Particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.col;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;

      // Subtle Vaporwave scanlines
      g.fillStyle = 'rgba(255, 255, 255, 0.022)';
      for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
    }

    // === Track Select & Results Overlay DOM (crisp Vaporwave styling) ===
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:6;';
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    function syncTrackUI() {
      if (phase === 'playing') {
        overlay.innerHTML = '';
        overlay.style.pointerEvents = 'none';
        return;
      }
      overlay.style.pointerEvents = 'auto';
      if (phase === 'menu') {
        overlay.innerHTML = `
          <div style="width:min(440px,92%);background:rgba(19,6,38,0.9);border:2px solid #ff4ecd;box-shadow:0 0 28px rgba(255,78,205,0.35);border-radius:14px;padding:18px 20px;color:#f8fafc;text-align:center;font-family:system-ui,sans-serif;">
            <div style="font-size:11px;letter-spacing:3px;color:#00f0ff;margin-bottom:4px;">VAPORWAVE 4K SYNTH STAGE</div>
            <h2 style="margin:0 0 12px;font-size:22px;background:linear-gradient(90deg,#00f0ff,#ff4ecd);-webkit-background-clip:text;color:transparent;">选择合成器曲目开始演奏</h2>
            <div id="vTracks" style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;"></div>
            <div style="font-size:12px;color:#cbd5e1;">键位：<b style="color:#00f0ff;">D</b> / <b style="color:#ff4ecd;">F</b> / <b style="color:#ff4ecd;">J</b> / <b style="color:#00f0ff;">K</b>（也支持直接点击四条轨道）</div>
          </div>
        `;
        const box = overlay.querySelector('#vTracks');
        SONGS.forEach((s, i) => {
          const btn = document.createElement('button');
          const sel = i === songIdx;
          btn.style.cssText = `display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:9px;border:1.5px solid ${sel ? '#00f0ff' : 'rgba(255,78,205,0.45)'};background:${sel ? 'rgba(0,240,255,0.14)' : 'rgba(27,9,51,0.75)'};color:#f8fafc;cursor:pointer;text-align:left;`;
          btn.innerHTML = `<div><div style="font-weight:700;font-size:14px;">${s.title}</div><div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${s.diff} · ${s.bpm} BPM</div></div><span style="padding:4px 10px;border-radius:6px;background:#ff4ecd;color:#1b0933;font-weight:800;font-size:12px;">演奏 ▶</span>`;
          btn.addEventListener('click', () => startSong(i));
          box.appendChild(btn);
        });
      } else if (phase === 'results') {
        const s = SONGS[songIdx];
        const acc = calcAccuracy();
        const rank = getRank(acc);
        const fc = counts.miss === 0 && (counts.perfect + counts.great + counts.good) > 0;
        overlay.innerHTML = `
          <div style="width:min(420px,92%);background:rgba(19,6,38,0.93);border:2px solid #00f0ff;box-shadow:0 0 30px rgba(0,240,255,0.3);border-radius:14px;padding:20px;color:#f8fafc;text-align:center;font-family:system-ui,sans-serif;">
            <div style="font-size:12px;color:#ff4ecd;letter-spacing:2px;">${s.title}</div>
            <div style="font-size:48px;font-weight:900;color:#ffd166;line-height:1.1;margin:4px 0;">${rank}</div>
            ${fc ? '<div style="display:inline-block;padding:2px 10px;border-radius:99px;background:#ffd166;color:#1b0933;font-weight:800;font-size:12px;margin-bottom:8px;">★ FULL COMBO 全连达成 ★</div>' : ''}
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin:10px 0 14px;font-size:13px;background:rgba(255,255,255,0.06);padding:10px;border-radius:8px;">
              <div>得分：<b style="color:#00f0ff;">${score}</b></div>
              <div>准确度：<b style="color:#ffd166;">${acc.toFixed(1)}%</b></div>
              <div>最大连击：<b style="color:#ff4ecd;">${maxCombo}</b></div>
              <div>PERFECT：<b>${counts.perfect}</b></div>
              <div>GREAT：<b>${counts.great}</b></div>
              <div>GOOD / MISS：<b>${counts.good} / ${counts.miss}</b></div>
            </div>
            <div style="display:flex;gap:8px;justify-content:center;">
              <button id="vReplay" style="padding:8px 14px;border-radius:8px;border:1.5px solid #00f0ff;background:rgba(0,240,255,0.18);color:#fff;font-weight:700;cursor:pointer;">重玩本曲</button>
              <button id="vNext" style="padding:8px 14px;border-radius:8px;border:none;background:#ff4ecd;color:#1b0933;font-weight:800;cursor:pointer;">下一曲 ▶</button>
              <button id="vMenu" style="padding:8px 14px;border-radius:8px;border:1.5px solid #64748b;background:transparent;color:#cbd5e1;font-weight:600;cursor:pointer;">选曲列表</button>
            </div>
          </div>
        `;
        overlay.querySelector('#vReplay').addEventListener('click', () => startSong(songIdx));
        overlay.querySelector('#vNext').addEventListener('click', () => startSong((songIdx + 1) % SONGS.length));
        overlay.querySelector('#vMenu').addEventListener('click', () => { phase = 'menu'; syncTrackUI(); });
      }
    }

    // Touch / Click directly on highway lanes
    const onPointerDown = (e) => {
      if (phase !== 'playing') return;
      const rect = view.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const m = getHighwayMetrics();
      const rel = (x - (m.cx - m.botW / 2)) / m.botW;
      if (rel >= -0.05 && rel <= 1.05) {
        const lane = clamp(Math.floor(rel * 4), 0, 3);
        laneHeld[lane] = true;
        triggerLane(lane);
      }
    };
    const onPointerUp = () => { laneHeld.fill(false); };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) || e.key === ' ') {
        e.preventDefault();
      }
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      const lane = LANE_KEYS.indexOf(k);
      if (lane !== -1) {
        laneHeld[lane] = true;
        triggerLane(lane);
        return;
      }
      if (phase === 'menu') {
        if (k === '1' || k === '2' || k === '3') startSong(Number(k) - 1);
        else if (e.code === 'Space' || e.key === 'Enter') startSong(songIdx);
      } else if (phase === 'results') {
        if (e.code === 'Space' || e.key === 'Enter') startSong(songIdx);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const lane = LANE_KEYS.indexOf(e.key.toLowerCase());
      if (lane !== -1) laneHeld[lane] = false;
    }, 'keyup');

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
    });

    ctx.setHudInfo('选择曲目或按 [空格] 立即开演 · D / F / J / K 四轨敲击');
    syncTrackUI();

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      restart() {
        if (phase === 'menu') startSong(songIdx);
        else startSong(songIdx);
      },
      destroy() {},
    };
  },
};
