// p030 - 双人电音节拍PK (2P Neon DJ Rhythm PK)
// Visual Style: 霓虹电音打碟台 (Neon Electronic DJ Console & Turntable Stage)
// Palette: ['#0c061d', '#00f5ff', '#ff2a85']

export default {
  id: 'p030',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      bg: '#0c061d',
      bgDeep: '#060312',
      p1: '#00f5ff',
      p1Soft: '#7df9ff',
      p1Dark: '#063344',
      p2: '#ff2a85',
      p2Soft: '#ff7eb6',
      p2Dark: '#470b2b',
      violet: '#8b5cf6',
      gold: '#ffe66d',
      green: '#34d399',
      red: '#fb7185',
      white: '#f8fafc',
      muted: 'rgba(248, 250, 252, 0.56)',
    };

    const P1_KEYS = ['KeyA', 'KeyS', 'KeyD'];
    const P2_KEYS = ['KeyJ', 'KeyK', 'KeyL'];
    const P1_LABELS = ['A', 'S', 'D'];
    const P2_LABELS = ['J', 'K', 'L'];

    // MIDI note -> Hz
    const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

    // 3 Original Procedural EDM Tracks (each 128 beats = 32 bars)
    const TRACKS = [
      {
        id: 'neon_pulse',
        name: 'NEON PULSE',
        sub: 'Synthwave Electro · 标准',
        bpm: 124,
        totalBeats: 128,
        seed: 3001,
        density: 0.72,
        chordFreq: 0.14,
        chords: [
          [45, 57, 60, 64], // Am
          [41, 53, 57, 60], // F
          [48, 60, 64, 67], // C
          [43, 55, 59, 62], // G
        ],
        arp: [0, 2, 3, 2, 1, 3, 2, 0],
      },
      {
        id: 'cyber_funk',
        name: 'CYBER FUNK',
        sub: 'Future Disco · 进阶',
        bpm: 134,
        totalBeats: 128,
        seed: 3002,
        density: 0.84,
        chordFreq: 0.22,
        chords: [
          [38, 50, 53, 57], // Dm
          [46, 58, 62, 65], // Bb
          [48, 60, 64, 67], // C
          [45, 57, 60, 64], // Am
        ],
        arp: [0, 1, 3, 2, 3, 1, 2, 0],
      },
      {
        id: 'hyper_rave',
        name: 'HYPER RAVE',
        sub: 'Neon Acid Trance · 狂飙',
        bpm: 144,
        totalBeats: 128,
        seed: 3003,
        density: 0.94,
        chordFreq: 0.30,
        chords: [
          [40, 52, 55, 59], // Em
          [48, 60, 64, 67], // C
          [50, 62, 66, 69], // D
          [47, 59, 62, 66], // Bm
        ],
        arp: [0, 3, 2, 3, 1, 2, 3, 1],
      },
    ];

    const SCROLL_TIME = 1.48; // seconds from top of highway to receptor
    const COUNTIN_BEATS = 4;
    const WIN_PERFECT = 0.062;
    const WIN_GREAT = 0.118;
    const WIN_GOOD = 0.168;
    const WIN_MISS_EARLY = 0.225;

    let trackIdx = 0;
    let phase = 'ready'; // 'ready' | 'playing' | 'results'
    let songTime = 0; // seconds relative to beat 0 (starts negative during count-in)
    let nextSynthStep = -16; // 16th-note step index
    let beatPulse = 0;
    let clock = 0;
    let eqBars = new Float32Array(12);
    let musicGain = null;
    let vinylAngle = [0, 0];

    let players = [null, null];
    let waves = []; // flying interference waves between decks
    let particles = [];
    let shockwaves = [];
    let banners = []; // big center DJ callouts

    // UI button rects
    let trackBtnRects = [];
    let startBtnRect = { x: 0, y: 0, w: 0, h: 0 };

    function ensureMusicBus() {
      const ac = ctx.audio.ensure();
      if (!ac || !ctx.audio.masterGain) return null;
      if (!musicGain || musicGain.context !== ac) {
        musicGain = ac.createGain();
        musicGain.gain.value = 0.78;
        musicGain.connect(ctx.audio.masterGain);
      }
      return { ac, bus: musicGain };
    }

    // Procedural Web Audio EDM Synthesizer scheduled on exact AudioContext timeline
    function scheduleSynthStep(stepIdx, when) {
      const audio = ensureMusicBus();
      const track = TRACKS[trackIdx];
      const stepInBar = ((stepIdx % 16) + 16) % 16;
      const bar = Math.floor(stepIdx / 16);

      // Count-in metronome clicks (steps -16, -12, -8, -4)
      if (stepIdx < 0) {
        if (stepInBar % 4 === 0) {
          beatPulse = 0.85;
          eqBars[5] = 0.75; eqBars[6] = 0.75;
          if (audio) {
            const { ac, bus } = audio;
            const osc = ac.createOscillator();
            const g = ac.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(stepIdx === -4 ? 1046.5 : 660, when);
            g.gain.setValueAtTime(0.001, when);
            g.gain.linearRampToValueAtTime(0.28, when + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
            osc.connect(g); g.connect(bus);
            osc.start(when); osc.stop(when + 0.1);
          }
        }
        return;
      }

      if (bar >= track.totalBeats / 4) return;

      const chord = track.chords[Math.floor(bar / 2) % track.chords.length];
      const isDrop = (bar >= 16 && bar < 24) || (bar >= 28 && bar < 32);
      const isBuild = (bar >= 12 && bar < 16);
      const isBreak = (bar >= 24 && bar < 28);
      const isIntro = bar < 4;

      // Visual spectrum excitation (runs even if muted)
      if (stepInBar % 4 === 0 && !isBreak) {
        beatPulse = isDrop ? 1.0 : 0.72;
        eqBars[0] = Math.max(eqBars[0], 0.95);
        eqBars[1] = Math.max(eqBars[1], 0.85);
        eqBars[10] = Math.max(eqBars[10], 0.85);
        eqBars[11] = Math.max(eqBars[11], 0.95);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        eqBars[4] = Math.max(eqBars[4], 0.8);
        eqBars[7] = Math.max(eqBars[7], 0.8);
      }
      const arpIdx = track.arp[stepInBar % track.arp.length];
      eqBars[2 + (arpIdx * 2) % 8] = Math.max(eqBars[2 + (arpIdx * 2) % 8], isDrop ? 0.9 : 0.6);

      if (!audio || ctx.audio.isMuted()) return;
      const { ac, bus } = audio;

      // 1. Punchy 4-on-the-floor Kick Drum
      const playKick = (!isBreak && stepInBar % 4 === 0) || (isBuild && bar === 15 && stepInBar % 2 === 0);
      if (playKick) {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, when);
        osc.frequency.exponentialRampToValueAtTime(42, when + 0.11);
        g.gain.setValueAtTime(0.52, when);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
        osc.connect(g); g.connect(bus);
        osc.start(when); osc.stop(when + 0.19);
      }

      // 2. Snare / Electro Clap on beats 2 & 4 (plus build-up roll)
      const playSnare = (!isIntro && !isBreak && (stepInBar === 4 || stepInBar === 12))
        || (isBuild && bar >= 14 && stepInBar % 2 === 0)
        || (isBuild && bar === 15);
      if (playSnare) {
        const dur = isBuild && bar === 15 ? 0.06 : 0.13;
        const len = Math.max(1, Math.floor(ac.sampleRate * dur));
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource();
        src.buffer = buf;
        const filt = ac.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = 1800 + (isBuild ? (bar - 12) * 350 : 0);
        const g = ac.createGain();
        g.gain.setValueAtTime(isDrop ? 0.26 : 0.18, when);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        src.connect(filt); filt.connect(g); g.connect(bus);
        src.start(when);
      }

      // 3. Crisp Hi-hat on offbeats / 16ths in drops
      if (!isIntro && (stepInBar % 4 === 2 || (isDrop && stepInBar % 2 === 1))) {
        const dur = 0.035;
        const len = Math.max(1, Math.floor(ac.sampleRate * dur));
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource();
        src.buffer = buf;
        const hp = ac.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6500;
        const g = ac.createGain();
        g.gain.setValueAtTime(stepInBar % 4 === 2 ? 0.11 : 0.055, when);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        src.connect(hp); hp.connect(g); g.connect(bus);
        src.start(when);
      }

      // 4. Driving Synthwave Octave Bassline
      const bassActive = isDrop ? (stepInBar % 2 === 0 || stepInBar % 4 === 3)
        : isBreak ? (stepInBar === 0 || stepInBar === 8)
        : (stepInBar % 2 === 0);
      if (bassActive) {
        const bassMidi = chord[0] + (stepInBar % 4 === 2 ? 12 : 0);
        const osc = ac.createOscillator();
        const lp = ac.createBiquadFilter();
        const g = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiHz(bassMidi), when);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(isDrop ? 1350 : 780, when);
        lp.frequency.exponentialRampToValueAtTime(220, when + 0.14);
        g.gain.setValueAtTime(0.001, when);
        g.gain.linearRampToValueAtTime(isDrop ? 0.22 : 0.16, when + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
        osc.connect(lp); lp.connect(g); g.connect(bus);
        osc.start(when); osc.stop(when + 0.17);
      }

      // 5. Shimmering Lead Arpeggio / Synth Stab
      const playLead = (isDrop && stepInBar % 2 === 0)
        || (isBreak && (stepInBar % 4 === 0 || stepInBar === 6 || stepInBar === 14))
        || (!isIntro && !isBreak && (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 11 || stepInBar === 14));
      if (playLead) {
        const noteMidi = chord[arpIdx] + (isDrop ? 12 : 0);
        const osc = ac.createOscillator();
        const lp = ac.createBiquadFilter();
        const g = ac.createGain();
        osc.type = isDrop ? 'square' : 'triangle';
        osc.frequency.setValueAtTime(midiHz(noteMidi), when);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(isDrop ? 2800 : 1900, when);
        const ndur = isBreak ? 0.28 : 0.15;
        g.gain.setValueAtTime(0.001, when);
        g.gain.linearRampToValueAtTime(isDrop ? 0.13 : 0.11, when + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, when + ndur);
        osc.connect(lp); lp.connect(g); g.connect(bus);
        osc.start(when); osc.stop(when + ndur + 0.02);
      }
    }

    // Generate deterministic, musical, fair 3-lane note chart synced to the track's sections
    function buildChart(track) {
      const rng = createSeededRng(track.seed);
      const secPerBeat = 60 / track.bpm;
      const chart = [];
      let id = 1;
      let prevLane = 1;

      const totalBars = track.totalBeats / 4;
      for (let bar = 0; bar < totalBars; bar++) {
        const isIntro = bar < 4;
        const isBuild = bar >= 12 && bar < 16;
        const isDrop = (bar >= 16 && bar < 24) || (bar >= 28 && bar < 32);
        const isBreak = bar >= 24 && bar < 28;

        // Pick musical rhythmic slots inside this 4-beat bar (in beats: 0..3.5)
        let slots;
        if (isIntro) {
          slots = [0, 1, 2, 3];
        } else if (isBreak) {
          slots = [0, 1.5, 2, 3];
        } else if (isBuild) {
          slots = bar >= 14 ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] : [0, 1, 1.5, 2, 3, 3.5];
        } else if (isDrop) {
          slots = rng() < track.density
            ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]
            : [0, 0.5, 1, 2, 2.5, 3, 3.5];
        } else {
          slots = [0, 1, 1.5, 2, 3, 3.5];
        }

        for (let si = 0; si < slots.length; si++) {
          const beatOffset = slots[si];
          const beat = bar * 4 + beatOffset;
          if (beat >= track.totalBeats - 2) continue;

          // Skip occasional offbeats on standard difficulty for breathing room
          if (!isIntro && beatOffset % 1 !== 0 && rng() > track.density) continue;

          // Musical lane motion (avoid frustrating random teleports, favor flowing patterns)
          let lane;
          if (isBuild && bar >= 14) {
            lane = (si + bar) % 3;
          } else {
            const step = rng() < 0.65 ? (rng() < 0.5 ? 1 : -1) : 0;
            lane = (prevLane + step + 3) % 3;
          }
          prevLane = lane;

          const time = beat * secPerBeat;
          // Hold notes on breakdown/verse downbeats when next slot is >= 1 beat away
          const nextBeatOffset = si + 1 < slots.length ? slots[si + 1] : 4;
          const gapBeats = nextBeatOffset - beatOffset;
          const isHold = (isBreak || (!isBuild && beatOffset === 0)) && gapBeats >= 1.25 && rng() < 0.42;
          const dur = isHold ? Math.min(1.0, gapBeats - 0.35) * secPerBeat : 0;

          // Double-lane chord notes on drops/downbeats
          const makeChord = !isHold && isDrop && beatOffset % 2 === 0 && rng() < track.chordFreq;
          const chordId = makeChord ? id : 0;

          chart.push({ id: id++, lane, time, dur, chordId });
          if (makeChord) {
            const lane2 = (lane + (rng() < 0.5 ? 1 : 2)) % 3;
            chart.push({ id: id++, lane: lane2, time, dur: 0, chordId });
          }
        }
      }
      return chart;
    }

    function createPlayer(idx, baseChart) {
      return {
        idx,
        color: idx === 0 ? PAL.p1 : PAL.p2,
        soft: idx === 0 ? PAL.p1Soft : PAL.p2Soft,
        dark: idx === 0 ? PAL.p1Dark : PAL.p2Dark,
        score: 0,
        combo: 0,
        maxCombo: 0,
        perfect: 0,
        great: 0,
        good: 0,
        miss: 0,
        waveCharge: 0,
        wavesSent: 0,
        jamTimer: 0,
        jamStrength: 0,
        held: [false, false, false],
        laneFlash: [0, 0, 0],
        receptorPop: [0, 0, 0],
        judgeText: '',
        judgeColor: PAL.gold,
        judgeTimer: 0,
        notes: baseChart.map(n => ({
          ...n,
          hit: false,
          missed: false,
          holding: false,
          holdDone: false,
          holdTick: 0,
        })),
      };
    }

    function initMatch(autoStart = false) {
      const track = TRACKS[trackIdx];
      const baseChart = buildChart(track);
      players = [createPlayer(0, baseChart), createPlayer(1, baseChart)];
      const secPerBeat = 60 / track.bpm;
      songTime = -COUNTIN_BEATS * secPerBeat;
      nextSynthStep = -COUNTIN_BEATS * 4;
      beatPulse = 0;
      waves = [];
      particles = [];
      shockwaves = [];
      banners = [];
      phase = autoStart ? 'playing' : 'ready';
      ctx.reportState('playing');
      syncHud();
    }

    function getAccuracy(p) {
      const judged = p.perfect + p.great + p.good + p.miss;
      if (judged === 0) return 100;
      return Math.round(((p.perfect + p.great * 0.72 + p.good * 0.4) / judged) * 100);
    }

    function getGrade(acc) {
      if (acc >= 95) return 'S+';
      if (acc >= 90) return 'S';
      if (acc >= 80) return 'A';
      if (acc >= 68) return 'B';
      return 'C';
    }

    function getMultiplier(combo) {
      if (combo >= 50) return 3.0;
      if (combo >= 35) return 2.5;
      if (combo >= 20) return 2.0;
      if (combo >= 10) return 1.5;
      return 1.0;
    }

    function syncHud() {
      const p1 = players[0], p2 = players[1];
      if (!p1 || !p2) return;
      const track = TRACKS[trackIdx];
      ctx.reportScore(Math.max(p1.score, p2.score));
      ctx.setHudInfo(`${track.name} ${track.bpm}BPM ｜ P1 ${p1.score} (${p1.combo}x) vs P2 ${p2.score} (${p2.combo}x)`);
    }

    function getLayout() {
      const topH = clamp(H * 0.135, 68, 92);
      const botH = clamp(H * 0.11, 52, 68);
      const centerW = clamp(W * 0.24, 150, 240);
      const deckW = clamp((W - centerW - 44) * 0.5, 138, 285);
      const p1X = W * 0.5 - centerW * 0.5 - deckW - 10;
      const p2X = W * 0.5 + centerW * 0.5 + 10;
      const deckTop = topH + 6;
      const deckBot = H - botH;
      const hitY = deckBot - 36;
      const laneW = deckW / 3;
      return { topH, botH, centerW, deckW, p1X, p2X, deckTop, deckBot, hitY, laneW };
    }

    function laneCenterX(pIdx, lane, lay, jamOff = 0) {
      const base = pIdx === 0 ? lay.p1X : lay.p2X;
      return base + (lane + 0.5) * lay.laneW + jamOff;
    }

    function spawnHitBurst(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 190;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          r: 2 + Math.random() * 3.2,
          col: i % 3 === 0 ? PAL.white : color,
          life: 0.32 + Math.random() * 0.28,
          maxLife: 0.6,
        });
      }
      shockwaves.push({ x, y, r: 8, maxR: 54, col: color, life: 0.28, maxLife: 0.28 });
    }

    function addBanner(text, color) {
      banners.push({ text, color, life: 1.45, maxLife: 1.45 });
    }

    function launchInterferenceWave(attackerIdx) {
      const atk = players[attackerIdx];
      const def = players[1 - attackerIdx];
      const isCounter = atk.jamTimer > 0;
      atk.waveCharge = 0;
      atk.wavesSent++;

      if (isCounter) {
        atk.jamTimer = 0;
        atk.jamStrength = 0;
        atk.score += 500;
        addBanner(`⚡ P${attackerIdx + 1} 反制打碟! COUNTER WAVE +500`, PAL.gold);
      } else {
        addBanner(`🌊 P${attackerIdx + 1} 释放干扰波 → 震动 P${2 - attackerIdx} 音轨!`, atk.color);
      }

      // DJ Laser-Scratch Interference SFX
      ctx.audio.playTone(attackerIdx === 0 ? 780 : 640, 0.26, 'sawtooth', 0.22, 110);
      ctx.audio.playNoise(0.18, 0.26, 900, 5200);

      waves.push({
        fromIdx: attackerIdx,
        toIdx: 1 - attackerIdx,
        t: 0,
        dur: 0.38,
        col: isCounter ? PAL.gold : atk.color,
        power: isCounter ? 4.6 : 3.8,
        strength: isCounter ? 15 : 11,
      });

      // Trigger opponent jam on impact (applied when wave arrives, or immediate small tremor)
      def.jamStrength = Math.max(def.jamStrength, 4);
    }

    function registerHit(pIdx, lane) {
      if (phase !== 'playing') return;
      const p = players[pIdx];
      p.laneFlash[lane] = 1.0;
      p.receptorPop[lane] = 1.0;

      // Find closest unhit note in this lane
      let best = null;
      let bestAbs = Infinity;
      for (const n of p.notes) {
        if (n.lane !== lane || n.hit || n.missed) continue;
        const d = Math.abs(n.time - songTime);
        if (d < bestAbs) {
          bestAbs = d;
          best = n;
        }
        if (n.time - songTime > WIN_MISS_EARLY) break;
      }

      const lay = getLayout();
      const jamOff = p.jamTimer > 0 ? Math.sin(clock * 42 + pIdx * 2) * p.jamStrength : 0;
      const rx = laneCenterX(pIdx, lane, lay, jamOff);

      if (!best || bestAbs > WIN_MISS_EARLY) {
        // Gentle dry tap sound on empty space (no unfair combo penalty)
        ctx.audio.playTone(pIdx === 0 ? 320 + lane * 45 : 280 + lane * 45, 0.04, 'triangle', 0.08);
        return;
      }

      if (bestAbs > WIN_GOOD) {
        // Too early hit counts as miss
        best.missed = true;
        p.miss++;
        p.combo = 0;
        p.judgeText = 'EARLY MISS';
        p.judgeColor = PAL.red;
        p.judgeTimer = 0.6;
        ctx.audio.playTone(130, 0.09, 'sawtooth', 0.14, 90);
        syncHud();
        return;
      }

      best.hit = true;
      if (best.dur > 0) best.holding = true;
      p.combo++;
      if (p.combo > p.maxCombo) p.maxCombo = p.combo;
      const mult = getMultiplier(p.combo);

      let pts = 0, charge = 0;
      if (bestAbs <= WIN_PERFECT) {
        p.perfect++;
        pts = Math.round(300 * mult);
        charge = 10.5;
        p.judgeText = 'PERFECT!';
        p.judgeColor = PAL.gold;
        spawnHitBurst(rx, lay.hitY, PAL.gold, 16);
        ctx.audio.playTone(pIdx === 0 ? 880 + lane * 110 : 784 + lane * 98, 0.075, 'triangle', 0.16);
      } else if (bestAbs <= WIN_GREAT) {
        p.great++;
        pts = Math.round(180 * mult);
        charge = 6.5;
        p.judgeText = 'GREAT';
        p.judgeColor = PAL.green;
        spawnHitBurst(rx, lay.hitY, p.color, 10);
        ctx.audio.playTone(pIdx === 0 ? 660 + lane * 80 : 587 + lane * 75, 0.065, 'sine', 0.13);
      } else {
        p.good++;
        pts = Math.round(90 * mult);
        charge = 3.5;
        p.judgeText = 'GOOD';
        p.judgeColor = p.soft;
        spawnHitBurst(rx, lay.hitY, p.soft, 6);
        ctx.audio.playTone(440 + lane * 50, 0.05, 'sine', 0.1);
      }

      p.score += pts;
      p.judgeTimer = 0.65;
      p.waveCharge = Math.min(100, p.waveCharge + charge);
      if (p.waveCharge >= 100) {
        launchInterferenceWave(pIdx);
      }
      syncHud();
    }

    // Keyboard input strictly by e.code so CapsLock & IME never break 2P play
    ctx.onKey((e) => {
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
        e.preventDefault();
      }
      ctx.audio.ensure();

      if (phase === 'ready' || phase === 'results') {
        if (e.repeat) return;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          trackIdx = (trackIdx + TRACKS.length - 1) % TRACKS.length;
          ctx.audio.sfx('click', 'retro');
          if (phase === 'ready') initMatch(false);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          trackIdx = (trackIdx + 1) % TRACKS.length;
          ctx.audio.sfx('click', 'retro');
          if (phase === 'ready') initMatch(false);
        } else if (e.code === 'Space' || e.code === 'Enter') {
          ctx.audio.sfx('bell', 'retro');
          initMatch(true);
        }
        return;
      }

      const l1 = P1_KEYS.indexOf(e.code);
      if (l1 !== -1) {
        players[0].held[l1] = true;
        if (!e.repeat) registerHit(0, l1);
        return;
      }
      const l2 = P2_KEYS.indexOf(e.code);
      if (l2 !== -1) {
        players[1].held[l2] = true;
        if (!e.repeat) registerHit(1, l2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const l1 = P1_KEYS.indexOf(e.code);
      if (l1 !== -1 && players[0]) players[0].held[l1] = false;
      const l2 = P2_KEYS.indexOf(e.code);
      if (l2 !== -1 && players[1]) players[1].held[l2] = false;
    }, 'keyup');

    function inRect(x, y, r) {
      return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    }

    const onPointerDown = (e) => {
      ctx.audio.ensure();
      const rect = view.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (phase === 'ready' || phase === 'results') {
        for (let i = 0; i < trackBtnRects.length; i++) {
          if (inRect(x, y, trackBtnRects[i])) {
            trackIdx = i;
            ctx.audio.sfx('click', 'retro');
            if (phase === 'ready') initMatch(false);
            return;
          }
        }
        if (inRect(x, y, startBtnRect)) {
          ctx.audio.sfx('bell', 'retro');
          initMatch(true);
        }
      }
    };

    const onPointerMove = (e) => {
      if (phase !== 'ready' && phase !== 'results') {
        view.canvas.style.cursor = 'default';
        return;
      }
      const rect = view.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const over = inRect(x, y, startBtnRect) || trackBtnRects.some(r => inRect(x, y, r));
      view.canvas.style.cursor = over ? 'pointer' : 'default';
    };

    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
    });

    function update(dt) {
      clock += dt;
      beatPulse = Math.max(0, beatPulse - dt * 3.8);
      for (let i = 0; i < eqBars.length; i++) {
        eqBars[i] = Math.max(0.08, eqBars[i] - dt * 2.4);
      }

      if (phase === 'ready') {
        // Gentle idle DJ club pulse
        const idleBeat = Math.sin(clock * 4.2);
        for (let i = 0; i < eqBars.length; i++) {
          eqBars[i] = 0.22 + Math.abs(Math.sin(clock * 3.5 + i * 0.65)) * 0.42;
        }
        vinylAngle[0] += dt * 1.4;
        vinylAngle[1] -= dt * 1.4;
        beatPulse = Math.max(0, idleBeat * 0.35);
        return;
      }

      if (phase === 'playing') {
        const track = TRACKS[trackIdx];
        const secPer16 = 60 / track.bpm / 4;
        const totalDur = track.totalBeats * (60 / track.bpm) + 1.8;

        songTime += dt;

        // Lookahead synth scheduler (110ms window)
        const ac = ctx.audio.ctx;
        const nowAc = ac ? ac.currentTime : 0;
        while (nextSynthStep * secPer16 <= songTime + 0.11) {
          const stepTime = nextSynthStep * secPer16;
          const when = ac ? Math.max(nowAc + 0.005, nowAc + (stepTime - songTime)) : 0;
          scheduleSynthStep(nextSynthStep, when);
          nextSynthStep++;
        }

        const lay = getLayout();

        // Update both players' note states, hold ribbons, missed notes, and jam timers
        for (let pIdx = 0; pIdx < 2; pIdx++) {
          const p = players[pIdx];
          vinylAngle[pIdx] += dt * (pIdx === 0 ? 1 : -1) * (2.6 + Math.min(3.0, p.combo * 0.05));

          if (p.jamTimer > 0) {
            p.jamTimer = Math.max(0, p.jamTimer - dt);
            if (p.jamTimer === 0) p.jamStrength = 0;
          }
          if (p.judgeTimer > 0) p.judgeTimer = Math.max(0, p.judgeTimer - dt);
          for (let l = 0; l < 3; l++) {
            p.laneFlash[l] = Math.max(0, p.laneFlash[l] - dt * 5.2);
            p.receptorPop[l] = Math.max(0, p.receptorPop[l] - dt * 7.5);
          }

          const jamOff = p.jamTimer > 0 ? Math.sin(clock * 42 + pIdx * 2) * p.jamStrength : 0;

          for (const n of p.notes) {
            // Active hold note processing
            if (n.holding && !n.holdDone) {
              const endTime = n.time + n.dur;
              if (songTime >= endTime) {
                n.holding = false;
                n.holdDone = true;
                p.score += Math.round(120 * getMultiplier(p.combo));
                spawnHitBurst(laneCenterX(pIdx, n.lane, lay, jamOff), lay.hitY, p.color, 8);
              } else if (p.held[n.lane]) {
                n.holdTick += dt;
                if (n.holdTick >= 0.075) {
                  n.holdTick -= 0.075;
                  p.score += 18;
                  p.waveCharge = Math.min(100, p.waveCharge + 1.4);
                  const rx = laneCenterX(pIdx, n.lane, lay, jamOff);
                  particles.push({
                    x: rx + (Math.random() - 0.5) * 18,
                    y: lay.hitY,
                    vx: (Math.random() - 0.5) * 70,
                    vy: -80 - Math.random() * 80,
                    r: 2.2,
                    col: p.color,
                    life: 0.25,
                    maxLife: 0.25,
                  });
                  if (p.waveCharge >= 100) launchInterferenceWave(pIdx);
                }
              } else {
                // Released early
                n.holding = false;
                n.holdDone = true;
                const progress = (songTime - n.time) / Math.max(0.01, n.dur);
                if (progress < 0.55) {
                  p.combo = 0;
                  p.judgeText = 'DROP HOLD';
                  p.judgeColor = PAL.red;
                  p.judgeTimer = 0.5;
                }
              }
            }

            // Detect passed missed notes
            if (!n.hit && !n.missed && songTime - n.time > WIN_GOOD + 0.012) {
              n.missed = true;
              p.miss++;
              p.combo = 0;
              p.judgeText = 'MISS';
              p.judgeColor = PAL.red;
              p.judgeTimer = 0.55;
              syncHud();
            }
          }
        }

        // Update flying interference waves
        for (let i = waves.length - 1; i >= 0; i--) {
          const w = waves[i];
          w.t += dt;
          if (w.t >= w.dur) {
            const target = players[w.toIdx];
            target.jamTimer = Math.max(target.jamTimer, w.power);
            target.jamStrength = Math.max(target.jamStrength, w.strength);
            const targetX = w.toIdx === 0 ? lay.p1X + lay.deckW * 0.5 : lay.p2X + lay.deckW * 0.5;
            spawnHitBurst(targetX, lay.hitY - 80, w.col, 24);
            waves.splice(i, 1);
          }
        }

        // End of track
        if (songTime >= totalDur) {
          phase = 'results';
          ctx.audio.sfx('win', 'retro');
          ctx.reportState('won');
          const p1 = players[0], p2 = players[1];
          const win = p1.score > p2.score ? 'P1 胜!' : p2.score > p1.score ? 'P2 胜!' : '平局!';
          ctx.setHudInfo(`终场 P1 ${p1.score} vs P2 ${p2.score} ｜ ${win}`);
        }
      }

      // VFX updates
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 240 * dt;
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life -= dt;
        if (sw.life <= 0) { shockwaves.splice(i, 1); continue; }
        sw.r = lerp(sw.maxR, 8, sw.life / sw.maxLife);
      }
      for (let i = banners.length - 1; i >= 0; i--) {
        banners[i].life -= dt;
        if (banners[i].life <= 0) banners.splice(i, 1);
      }
    }

    // --- RENDERING ---
    function drawBackground(lay) {
      // Deep club midnight gradient
      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#13082e');
      bg.addColorStop(0.55, PAL.bg);
      bg.addColorStop(1, PAL.bgDeep);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Beat-reactive dual neon spotlights (Cyan left, Magenta right)
      const pulseR = Math.min(W, H) * (0.42 + beatPulse * 0.10);
      const g1 = c.createRadialGradient(W * 0.22, H * 0.35, 10, W * 0.22, H * 0.35, pulseR);
      g1.addColorStop(0, `rgba(0, 245, 255, ${0.14 + beatPulse * 0.12})`);
      g1.addColorStop(1, 'rgba(12, 6, 29, 0)');
      c.fillStyle = g1;
      c.fillRect(0, 0, W, H);

      const g2 = c.createRadialGradient(W * 0.78, H * 0.35, 10, W * 0.78, H * 0.35, pulseR);
      g2.addColorStop(0, `rgba(255, 42, 133, ${0.14 + beatPulse * 0.12})`);
      g2.addColorStop(1, 'rgba(12, 6, 29, 0)');
      c.fillStyle = g2;
      c.fillRect(0, 0, W, H);

      // Subtle DJ stage floor scanline grid
      c.strokeStyle = 'rgba(139, 92, 246, 0.08)';
      c.lineWidth = 1;
      for (let y = lay.topH; y < H; y += 28) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(W, y);
        c.stroke();
      }
    }

    function drawVinyl(cx, cy, r, angle, col, active) {
      c.save();
      c.translate(cx, cy);
      // Outer neon platter glow
      c.strokeStyle = col;
      c.lineWidth = active ? 3 : 1.6;
      c.shadowColor = col;
      c.shadowBlur = active ? 16 : 6;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
      c.shadowBlur = 0;

      // Vinyl disc
      c.fillStyle = '#090514';
      c.beginPath();
      c.arc(0, 0, r - 2, 0, Math.PI * 2);
      c.fill();

      // Grooves
      c.strokeStyle = 'rgba(255,255,255,0.09)';
      c.lineWidth = 1;
      for (let gr = r * 0.42; gr < r * 0.88; gr += 5.5) {
        c.beginPath();
        c.arc(0, 0, gr, 0, Math.PI * 2);
        c.stroke();
      }

      // Rotating strobe reflection & label
      c.rotate(angle);
      c.strokeStyle = col;
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(0, 0, r * 0.72, -0.45, 0.45);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r * 0.72, Math.PI - 0.45, Math.PI + 0.45);
      c.stroke();

      // Center label
      c.fillStyle = col;
      c.beginPath();
      c.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#0c061d';
      c.beginPath();
      c.arc(0, 0, r * 0.08, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawCenterMixer(lay) {
      const mx = W * 0.5;
      const mw = lay.centerW;
      const top = lay.deckTop + 6;
      const bot = lay.deckBot - 6;
      const mh = bot - top;

      // Metallic dark DJ mixer chassis
      c.save();
      c.fillStyle = 'rgba(16, 10, 38, 0.86)';
      c.strokeStyle = 'rgba(139, 92, 246, 0.45)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.roundRect(mx - mw * 0.5, top, mw, mh, 14);
      c.fill();
      c.stroke();

      // Twin Vinyl Turntables
      const vr = clamp(Math.min(mw * 0.27, mh * 0.145), 22, 42);
      const vY = top + vr + 16;
      drawVinyl(mx - mw * 0.24, vY, vr, vinylAngle[0], PAL.p1, players[0].combo >= 10);
      drawVinyl(mx + mw * 0.24, vY, vr, vinylAngle[1], PAL.p2, players[1].combo >= 10);

      // Track title & live BPM badge
      const track = TRACKS[trackIdx];
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.white;
      c.font = '800 12px "Orbitron", system-ui, sans-serif';
      c.fillText(track.name, mx, vY + vr + 18);
      c.fillStyle = PAL.muted;
      c.font = '600 10px monospace';
      c.fillText(`${track.bpm} BPM`, mx, vY + vr + 33);

      // Live 12-band Neon Spectrum Visualizer
      const eqTop = vY + vr + 48;
      const eqH = clamp(mh * 0.22, 44, 86);
      const eqW = mw - 24;
      const barW = eqW / eqBars.length - 3;
      for (let i = 0; i < eqBars.length; i++) {
        const val = eqBars[i];
        const bh = Math.max(4, val * eqH);
        const bx = mx - eqW * 0.5 + i * (barW + 3);
        const by = eqTop + eqH - bh;
        const grad = c.createLinearGradient(bx, by, bx, eqTop + eqH);
        const col = i < 6 ? PAL.p1 : PAL.p2;
        grad.addColorStop(0, PAL.gold);
        grad.addColorStop(0.35, col);
        grad.addColorStop(1, 'rgba(139, 92, 246, 0.35)');
        c.fillStyle = grad;
        c.beginPath();
        c.roundRect(bx, by, barW, bh, 2);
        c.fill();
      }

      // Crowd Hype Crossfader (score tug-of-war)
      const cfY = eqTop + eqH + 22;
      const cfW = mw - 28;
      const diff = clamp((players[1].score - players[0].score) / 6000, -1, 1);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.beginPath();
      c.roundRect(mx - cfW * 0.5, cfY - 4, cfW, 8, 4);
      c.fill();
      // Left cyan fill, right magenta fill
      const knobX = mx + diff * (cfW * 0.44);
      c.fillStyle = PAL.p1;
      c.fillRect(mx - cfW * 0.5, cfY - 3, Math.max(0, knobX - (mx - cfW * 0.5)), 6);
      c.fillStyle = PAL.p2;
      c.fillRect(knobX, cfY - 3, Math.max(0, (mx + cfW * 0.5) - knobX), 6);
      // Crossfader metallic knob
      c.fillStyle = PAL.white;
      c.beginPath();
      c.roundRect(knobX - 5, cfY - 10, 10, 20, 3);
      c.fill();

      c.fillStyle = PAL.muted;
      c.font = '700 10px system-ui, sans-serif';
      c.fillText('CROWD CROSSFADER', mx, cfY + 19);

      // Dual Interference Wave Charge Meters
      const wgY = bot - 54;
      const wgW = (mw - 32) * 0.5;
      for (let i = 0; i < 2; i++) {
        const p = players[i];
        const x0 = i === 0 ? mx - mw * 0.5 + 12 : mx + 4;
        c.fillStyle = 'rgba(255,255,255,0.09)';
        c.beginPath();
        c.roundRect(x0, wgY, wgW, 12, 6);
        c.fill();
        c.fillStyle = p.waveCharge > 80 ? PAL.gold : p.color;
        c.beginPath();
        c.roundRect(x0, wgY, wgW * (p.waveCharge / 100), 12, 6);
        c.fill();
        c.fillStyle = p.color;
        c.font = '700 10px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(`P${i + 1} 干扰波 ${Math.floor(p.waveCharge)}%`, x0 + wgW * 0.5, wgY - 9);
      }

      // Song Progress Bar at bottom of mixer
      const totalDur = track.totalBeats * (60 / track.bpm);
      const prog = clamp(songTime / totalDur, 0, 1);
      const py = bot - 18;
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.beginPath();
      c.roundRect(mx - cfW * 0.5, py, cfW, 6, 3);
      c.fill();
      const pGrad = c.createLinearGradient(mx - cfW * 0.5, py, mx + cfW * 0.5, py);
      pGrad.addColorStop(0, PAL.p1);
      pGrad.addColorStop(1, PAL.p2);
      c.fillStyle = pGrad;
      c.beginPath();
      c.roundRect(mx - cfW * 0.5, py, cfW * prog, 6, 3);
      c.fill();
      c.restore();
    }

    function drawDeck(pIdx, lay) {
      const p = players[pIdx];
      const baseX = pIdx === 0 ? lay.p1X : lay.p2X;
      const jammed = p.jamTimer > 0;
      const jamOff = jammed ? Math.sin(clock * 44 + pIdx * 2) * p.jamStrength : 0;
      const jamTilt = jammed ? Math.cos(clock * 28) * 0.015 : 0;
      const dx = baseX + jamOff;
      const trackH = lay.deckBot - lay.deckTop;
      const track = TRACKS[trackIdx];
      const secPerBeat = 60 / track.bpm;
      const labels = pIdx === 0 ? P1_LABELS : P2_LABELS;
      const laneHues = pIdx === 0
        ? ['#00f5ff', '#38bdf8', '#7dd3fc']
        : ['#ff2a85', '#f472b6', '#c084fc'];

      c.save();
      if (jamTilt !== 0) {
        c.translate(dx + lay.deckW * 0.5, lay.deckTop + trackH * 0.5);
        c.rotate(jamTilt);
        c.translate(-(dx + lay.deckW * 0.5), -(lay.deckTop + trackH * 0.5));
      }

      // Highway translucent glass deck
      const deckGrad = c.createLinearGradient(dx, lay.deckTop, dx, lay.deckBot);
      deckGrad.addColorStop(0, 'rgba(10, 6, 28, 0.85)');
      deckGrad.addColorStop(1, 'rgba(18, 10, 46, 0.94)');
      c.fillStyle = deckGrad;
      c.beginPath();
      c.roundRect(dx, lay.deckTop, lay.deckW, trackH, 12);
      c.fill();

      // Clip interior to highway bounds
      c.save();
      c.beginPath();
      c.roundRect(dx, lay.deckTop, lay.deckW, trackH, 12);
      c.clip();

      // Vertical lane dividers & laser beams when keys are held/flashed
      for (let l = 0; l < 3; l++) {
        const lx = dx + l * lay.laneW;
        if (p.held[l] || p.laneFlash[l] > 0.02) {
          const alpha = Math.max(p.held[l] ? 0.22 : 0, p.laneFlash[l] * 0.36);
          const beam = c.createLinearGradient(lx, lay.deckTop, lx, lay.hitY);
          beam.addColorStop(0, 'rgba(255,255,255,0)');
          beam.addColorStop(1, pIdx === 0 ? `rgba(0, 245, 255, ${alpha})` : `rgba(255, 42, 133, ${alpha})`);
          c.fillStyle = beam;
          c.fillRect(lx + 2, lay.deckTop, lay.laneW - 4, lay.hitY - lay.deckTop);
        }
        if (l > 0) {
          c.strokeStyle = 'rgba(255, 255, 255, 0.09)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(lx, lay.deckTop);
          c.lineTo(lx, lay.deckBot);
          c.stroke();
        }
      }

      // Scrolling beat gridlines synced to songTime
      const travelH = lay.hitY - lay.deckTop;
      const firstBeat = Math.max(0, Math.floor(songTime / secPerBeat));
      const lastBeat = Math.min(track.totalBeats, Math.ceil((songTime + SCROLL_TIME) / secPerBeat));
      for (let b = firstBeat; b <= lastBeat; b++) {
        const dtBeat = b * secPerBeat - songTime;
        const y = lay.hitY - (dtBeat / SCROLL_TIME) * travelH;
        const isMeasure = b % 4 === 0;
        c.strokeStyle = isMeasure ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.08)';
        c.lineWidth = isMeasure ? 1.8 : 1;
        c.beginPath();
        c.moveTo(dx, y);
        c.lineTo(dx + lay.deckW, y);
        c.stroke();
      }

      // Judgment line laser bar
      c.strokeStyle = p.color;
      c.lineWidth = 3;
      c.shadowColor = p.color;
      c.shadowBlur = 12;
      c.beginPath();
      c.moveTo(dx, lay.hitY);
      c.lineTo(dx + lay.deckW, lay.hitY);
      c.stroke();
      c.shadowBlur = 0;

      // Chord connector bars
      const visibleChords = new Map();
      for (const n of p.notes) {
        if (n.hit || n.missed || !n.chordId) continue;
        const dtN = n.time - songTime;
        if (dtN < -0.2 || dtN > SCROLL_TIME) continue;
        if (!visibleChords.has(n.chordId)) visibleChords.set(n.chordId, []);
        visibleChords.get(n.chordId).push(n);
      }
      for (const pair of visibleChords.values()) {
        if (pair.length < 2) continue;
        const y = lay.hitY - ((pair[0].time - songTime) / SCROLL_TIME) * travelH;
        const x1 = dx + (pair[0].lane + 0.5) * lay.laneW;
        const x2 = dx + (pair[1].lane + 0.5) * lay.laneW;
        c.strokeStyle = PAL.gold;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(x1, y);
        c.lineTo(x2, y);
        c.stroke();
      }

      // Notes & Hold Ribbons
      for (const n of p.notes) {
        if (n.missed || n.holdDone) continue;
        if (n.hit && !n.holding) continue;
        const dtHead = n.time - songTime;
        const dtTail = (n.time + n.dur) - songTime;
        if (dtTail < -0.22 || dtHead > SCROLL_TIME + 0.08) continue;

        const cx = dx + (n.lane + 0.5) * lay.laneW;
        const yHead = lay.hitY - (dtHead / SCROLL_TIME) * travelH;
        const noteCol = laneHues[n.lane];
        const nw = lay.laneW * 0.74;
        const nh = 18;

        // Draw hold ribbon tail
        if (n.dur > 0) {
          const yTail = lay.hitY - (dtTail / SCROLL_TIME) * travelH;
          const yBottom = n.holding ? lay.hitY : Math.min(lay.hitY + 20, yHead);
          const tailH = Math.max(0, yBottom - yTail);
          if (tailH > 0) {
            c.fillStyle = n.holding ? 'rgba(255, 230, 109, 0.52)' : (pIdx === 0 ? 'rgba(0, 245, 255, 0.34)' : 'rgba(255, 42, 133, 0.34)');
            c.beginPath();
            c.roundRect(cx - nw * 0.28, yTail, nw * 0.56, tailH, 6);
            c.fill();
            c.strokeStyle = n.holding ? PAL.gold : noteCol;
            c.lineWidth = 2;
            c.stroke();
          }
        }

        // Draw note head capsule
        if (!n.hit) {
          const jamPulse = jammed ? (0.72 + Math.sin(clock * 28 + n.id) * 0.25) : 1;
          c.save();
          c.globalAlpha = jamPulse;
          c.shadowColor = n.chordId ? PAL.gold : noteCol;
          c.shadowBlur = 12;
          c.fillStyle = n.chordId ? PAL.gold : noteCol;
          c.beginPath();
          c.roundRect(cx - nw * 0.5, yHead - nh * 0.5, nw, nh, 9);
          c.fill();
          c.shadowBlur = 0;

          // Bright white inner neon core
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.roundRect(cx - nw * 0.34, yHead - 3, nw * 0.68, 6, 3);
          c.fill();
          c.restore();
        }
      }

      // Tactile Neon Keycap Receptors (A/S/D and J/K/L)
      for (let l = 0; l < 3; l++) {
        const cx = dx + (l + 0.5) * lay.laneW;
        const pressed = p.held[l];
        const pop = p.receptorPop[l];
        const rw = lay.laneW * 0.78;
        const rh = 30;
        const ry = lay.hitY - rh * 0.5 + (pressed ? 3 : 0);

        c.fillStyle = pressed ? p.color : 'rgba(20, 14, 48, 0.92)';
        c.strokeStyle = pop > 0.1 ? PAL.gold : laneHues[l];
        c.lineWidth = pressed || pop > 0.1 ? 3 : 2;
        c.beginPath();
        c.roundRect(cx - rw * 0.5, ry, rw, rh, 8);
        c.fill();
        c.stroke();

        c.fillStyle = pressed ? PAL.bgDeep : PAL.white;
        c.font = '800 14px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(labels[l], cx, ry + rh * 0.5 + 0.5);
      }

      // Interference Glitch Scanlines & Static Overlay on upper highway when jammed!
      if (jammed) {
        const jamCol = pIdx === 0 ? PAL.p2 : PAL.p1;
        const hazeGrad = c.createLinearGradient(dx, lay.deckTop, dx, lay.hitY - 50);
        hazeGrad.addColorStop(0, pIdx === 0 ? 'rgba(255, 42, 133, 0.38)' : 'rgba(0, 245, 255, 0.38)');
        hazeGrad.addColorStop(1, 'rgba(12, 6, 29, 0)');
        c.fillStyle = hazeGrad;
        c.fillRect(dx, lay.deckTop, lay.deckW, lay.hitY - lay.deckTop - 40);

        c.fillStyle = jamCol;
        c.globalAlpha = 0.25;
        for (let i = 0; i < 6; i++) {
          const gy = lay.deckTop + ((clock * 260 + i * 73) % Math.max(40, travelH - 95));
          c.fillRect(dx, gy, lay.deckW, 3);
        }
        c.globalAlpha = 1;

        c.fillStyle = jamCol;
        c.font = '800 13px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(`⚡ 干扰震动 ${p.jamTimer.toFixed(1)}s`, dx + lay.deckW * 0.5, lay.deckTop + 20);
      }

      // Big Combo + Judgment Callout inside highway
      if (p.combo >= 3) {
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const mult = getMultiplier(p.combo);
        c.fillStyle = p.combo >= 35 ? PAL.gold : p.color;
        c.font = `900 ${clamp(lay.deckW * 0.16, 24, 38)}px "Orbitron", system-ui, sans-serif`;
        c.globalAlpha = 0.88;
        c.fillText(`${p.combo}`, dx + lay.deckW * 0.5, lay.deckTop + trackH * 0.34);
        c.font = '700 11px system-ui, sans-serif';
        c.fillStyle = PAL.white;
        c.fillText(`COMBO · ${mult.toFixed(1)}x`, dx + lay.deckW * 0.5, lay.deckTop + trackH * 0.34 + 24);
        c.restore();
      }
      if (p.judgeTimer > 0) {
        c.save();
        c.globalAlpha = clamp(p.judgeTimer * 2.2, 0, 1);
        const popScale = 1 + Math.max(0, p.judgeTimer - 0.45) * 1.1;
        c.translate(dx + lay.deckW * 0.5, lay.hitY - 56);
        c.scale(popScale, popScale);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 17px "Orbitron", system-ui, sans-serif';
        c.fillStyle = p.judgeColor;
        c.fillText(p.judgeText, 0, 0);
        c.restore();
      }

      c.restore(); // end clip

      // Neon highway outer border
      c.strokeStyle = jammed ? (pIdx === 0 ? PAL.p2 : PAL.p1) : p.color;
      c.lineWidth = jammed ? 3 : 2;
      c.shadowColor = c.strokeStyle;
      c.shadowBlur = jammed ? 16 : 8;
      c.beginPath();
      c.roundRect(dx, lay.deckTop, lay.deckW, trackH, 12);
      c.stroke();
      c.shadowBlur = 0;

      c.restore();
    }

    function drawTopBanner(lay) {
      const y = 12;
      const h = lay.topH - 18;
      for (let i = 0; i < 2; i++) {
        const p = players[i];
        const x = i === 0 ? lay.p1X : lay.p2X;
        const w = lay.deckW;
        c.save();
        c.fillStyle = 'rgba(18, 10, 44, 0.88)';
        c.strokeStyle = p.color;
        c.lineWidth = 1.8;
        c.beginPath();
        c.roundRect(x, y, w, h, 10);
        c.fill();
        c.stroke();

        c.textBaseline = 'middle';
        c.textAlign = 'left';
        c.fillStyle = p.color;
        c.font = '800 13px system-ui, sans-serif';
        c.fillText(i === 0 ? 'P1 CYAN DECK [A S D]' : 'P2 MAGENTA DECK [J K L]', x + 12, y + h * 0.30);

        c.fillStyle = PAL.white;
        c.font = '900 22px "Orbitron", monospace';
        c.fillText(`${p.score}`, x + 12, y + h * 0.72);

        c.textAlign = 'right';
        c.fillStyle = PAL.gold;
        c.font = '700 12px monospace';
        c.fillText(`${getAccuracy(p)}% · MAX ${p.maxCombo}x`, x + w - 12, y + h * 0.72);
        c.restore();
      }

      // Count-in big neon overlay when songTime < 0
      if (phase === 'playing' && songTime < 0) {
        const track = TRACKS[trackIdx];
        const secPerBeat = 60 / track.bpm;
        const beatsLeft = Math.ceil(-songTime / secPerBeat);
        const label = beatsLeft <= 1 ? 'DROP!' : `${beatsLeft - 1}`;
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 54px "Orbitron", system-ui, sans-serif';
        c.shadowColor = PAL.p1;
        c.shadowBlur = 24;
        c.fillStyle = beatsLeft <= 1 ? PAL.gold : PAL.white;
        c.fillText(label, W * 0.5, H * 0.48);
        c.restore();
      }

      // Bottom subtle keycap legend strip
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.muted;
      c.font = '600 12px system-ui, sans-serif';
      c.fillText('P1 敲击 A / S / D  ｜  P2 敲击 J / K / L  ｜  高连击蓄满100%自动发射干扰波震动对手音轨 · 被干扰时蓄满触发反制!', W * 0.5, H - lay.botH * 0.36);
      c.restore();
    }

    function drawFlyingWaves(lay) {
      for (const w of waves) {
        const u = clamp(w.t / w.dur, 0, 1);
        const sx = w.fromIdx === 0 ? lay.p1X + lay.deckW : lay.p2X;
        const ex = w.toIdx === 0 ? lay.p1X + lay.deckW * 0.5 : lay.p2X + lay.deckW * 0.5;
        const x = lerp(sx, ex, u);
        const y = lay.hitY - 90 - Math.sin(u * Math.PI) * 75;
        c.save();
        c.strokeStyle = w.col;
        c.shadowColor = w.col;
        c.shadowBlur = 20;
        c.lineWidth = 5;
        c.beginPath();
        c.arc(x, y, 22 + Math.sin(u * Math.PI) * 14, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = PAL.white;
        c.beginPath();
        c.arc(x, y, 8, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      for (const b of banners) {
        c.save();
        c.globalAlpha = clamp(b.life / 0.4, 0, 1);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '800 15px system-ui, sans-serif';
        const tw = c.measureText(b.text).width + 28;
        c.fillStyle = 'rgba(12, 6, 29, 0.9)';
        c.strokeStyle = b.color;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(W * 0.5 - tw * 0.5, lay.topH + 8, tw, 30, 15);
        c.fill();
        c.stroke();
        c.fillStyle = b.color;
        c.fillText(b.text, W * 0.5, lay.topH + 23);
        c.restore();
      }
    }

    function drawOverlayModal() {
      c.save();
      c.fillStyle = 'rgba(6, 3, 18, 0.72)';
      c.fillRect(0, 0, W, H);

      const isRes = phase === 'results';
      const cw = clamp(W * 0.66, 340, 560);
      const ch = isRes ? clamp(H * 0.68, 310, 390) : clamp(H * 0.56, 270, 340);
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      c.fillStyle = 'rgba(16, 8, 40, 0.96)';
      c.strokeStyle = PAL.p1;
      c.lineWidth = 2.4;
      c.shadowColor = PAL.p2;
      c.shadowBlur = 22;
      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 18);
      c.fill();
      c.stroke();
      c.shadowBlur = 0;

      c.textAlign = 'center';
      c.textBaseline = 'middle';

      if (!isRes) {
        c.fillStyle = PAL.white;
        c.font = '900 24px "Orbitron", system-ui, sans-serif';
        c.fillText('🎧 双人电音节拍 PK · NEON DJ', W * 0.5, cy + 40);

        c.fillStyle = PAL.muted;
        c.font = '600 13px system-ui, sans-serif';
        c.fillText('P1 左盘 [ A · S · D ]   VS   P2 右盘 [ J · K · L ]', W * 0.5, cy + 72);
        c.fillStyle = PAL.gold;
        c.font = '700 12px system-ui, sans-serif';
        c.fillText('连击蓄能释放「干扰波」震动对手音轨 · 被干扰时蓄满触发「反制打碟」!', W * 0.5, cy + 96);
      } else {
        const p1 = players[0], p2 = players[1];
        const winText = p1.score > p2.score ? '🏆 P1 CYAN DJ 称霸舞池!'
          : p2.score > p1.score ? '🏆 P2 MAGENTA DJ 称霸舞池!'
          : '🤝 双人同步率爆表 · 史诗平局!';
        c.fillStyle = p1.score > p2.score ? PAL.p1 : p2.score > p1.score ? PAL.p2 : PAL.gold;
        c.font = '900 23px "Orbitron", system-ui, sans-serif';
        c.fillText(winText, W * 0.5, cy + 38);

        // Side-by-side results table
        for (let i = 0; i < 2; i++) {
          const p = players[i];
          const acc = getAccuracy(p);
          const bx = i === 0 ? cx + 24 : W * 0.5 + 10;
          const bw = cw * 0.5 - 34;
          c.fillStyle = 'rgba(255,255,255,0.05)';
          c.strokeStyle = p.color;
          c.lineWidth = 1.5;
          c.beginPath();
          c.roundRect(bx, cy + 68, bw, 138, 12);
          c.fill();
          c.stroke();

          c.textAlign = 'center';
          c.fillStyle = p.color;
          c.font = '800 13px system-ui, sans-serif';
          c.fillText(`P${i + 1} · RANK ${getGrade(acc)}`, bx + bw * 0.5, cy + 88);
          c.fillStyle = PAL.white;
          c.font = '900 26px "Orbitron", monospace';
          c.fillText(`${p.score}`, bx + bw * 0.5, cy + 118);
          c.fillStyle = PAL.muted;
          c.font = '600 11px monospace';
          c.fillText(`ACC ${acc}% · MAX ${p.maxCombo}x`, bx + bw * 0.5, cy + 146);
          c.fillText(`P:${p.perfect} G:${p.great} OK:${p.good} M:${p.miss}`, bx + bw * 0.5, cy + 166);
          c.fillStyle = PAL.gold;
          c.fillText(`干扰波发射 ×${p.wavesSent}`, bx + bw * 0.5, cy + 186);
        }
      }

      // 3 Track Selector Cards
      const trY = isRes ? cy + 224 : cy + 128;
      const gap = 10;
      const tw = (cw - 48 - gap * 2) / 3;
      const th = isRes ? 56 : 74;
      trackBtnRects = [];
      for (let i = 0; i < TRACKS.length; i++) {
        const tr = TRACKS[i];
        const rx = cx + 24 + i * (tw + gap);
        const rect = { x: rx, y: trY, w: tw, h: th };
        trackBtnRects.push(rect);
        const sel = i === trackIdx;
        c.fillStyle = sel ? 'rgba(0, 245, 255, 0.18)' : 'rgba(255, 255, 255, 0.05)';
        c.strokeStyle = sel ? PAL.p1 : 'rgba(255, 255, 255, 0.2)';
        c.lineWidth = sel ? 2.2 : 1;
        c.beginPath();
        c.roundRect(rx, trY, tw, th, 10);
        c.fill();
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = sel ? PAL.p1 : PAL.white;
        c.font = '800 12px "Orbitron", system-ui, sans-serif';
        c.fillText(tr.name, rx + tw * 0.5, trY + th * 0.34);
        c.fillStyle = PAL.muted;
        c.font = '600 10px system-ui, sans-serif';
        c.fillText(`${tr.bpm} BPM`, rx + tw * 0.5, trY + th * 0.62);
        if (!isRes) {
          c.fillText(tr.sub, rx + tw * 0.5, trY + th * 0.84);
        }
      }

      // Start / Rematch CTA button
      const bw = 230, bh = 46;
      startBtnRect = { x: W * 0.5 - bw * 0.5, y: cy + ch - 66, w: bw, h: bh };
      const btnGrad = c.createLinearGradient(startBtnRect.x, 0, startBtnRect.x + bw, 0);
      btnGrad.addColorStop(0, PAL.p1);
      btnGrad.addColorStop(1, PAL.p2);
      c.fillStyle = btnGrad;
      c.beginPath();
      c.roundRect(startBtnRect.x, startBtnRect.y, bw, bh, 23);
      c.fill();

      c.fillStyle = PAL.bgDeep;
      c.font = '900 15px system-ui, sans-serif';
      c.fillText(isRes ? '再来一曲 REMATCH (Space)' : 'DROP THE BEAT! 开始 (Space)', W * 0.5, startBtnRect.y + bh * 0.5 + 1);
      c.restore();
    }

    function render() {
      const lay = getLayout();
      drawBackground(lay);
      drawCenterMixer(lay);
      drawDeck(0, lay);
      drawDeck(1, lay);
      drawFlyingWaves(lay);

      // Particles & shockwaves on top
      for (const sw of shockwaves) {
        c.save();
        c.globalAlpha = (sw.life / sw.maxLife) * 0.7;
        c.strokeStyle = sw.col;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      for (const pt of particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.col;
        c.beginPath();
        c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      drawTopBanner(lay);
      if (phase === 'ready' || phase === 'results') {
        drawOverlayModal();
      }
    }

    initMatch(false);

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        initMatch(true);
      },
      destroy() {
        if (musicGain) {
          try { musicGain.disconnect(); } catch {}
          musicGain = null;
        }
      },
    };
  },
};
