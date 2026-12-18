// Multi-timbre procedural Web Audio synthesizer for 100 distinct game styles
// Uses rawMathRandom captured at load time so audio noise never perturbs deterministic lockstep RNG!
const rawMathRandom = Math.random.bind(Math);

class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.02);
    }
  }

  isMuted() {
    return this.muted;
  }

  playTone(freq = 440, dur = 0.12, type = 'sine', vol = 0.4, slideTo = null) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playNoise(dur = 0.08, vol = 0.25, highpass = 800, lowpass = 6000) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = rawMathRandom() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = highpass;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lowpass;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  // Distinct style-aware sound effects
  sfx(name, style = 'default') {
    if (this.muted) return;
    const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    switch (name) {
      case 'click':
        if (style === 'wood') return this.playTone(620, 0.045, 'triangle', 0.35, 290);
        if (style === 'paper') return this.playNoise(0.04, 0.2, 1800, 5000);
        if (style === 'retro') return this.playTone(880, 0.04, 'square', 0.2, 660);
        if (style === 'ink') return this.playTone(392, 0.09, 'sine', 0.25, 329);
        return this.playTone(540, 0.045, 'triangle', 0.25, 420);
      case 'score':
      case 'coin':
        if (style === 'guzheng' || style === 'ink') {
          const n = pentatonic[Math.floor(rawMathRandom() * 5) + 2];
          this.playTone(n, 0.22, 'triangle', 0.3);
          setTimeout(() => this.playTone(n * 1.5, 0.25, 'sine', 0.22), 55);
          return;
        }
        if (style === 'retro' || style === 'lcd') {
          this.playTone(987, 0.07, 'square', 0.2);
          setTimeout(() => this.playTone(1318, 0.14, 'square', 0.2), 65);
          return;
        }
        this.playTone(587, 0.09, 'sine', 0.3);
        setTimeout(() => this.playTone(880, 0.16, 'triangle', 0.28), 65);
        return;
      case 'hit':
      case 'slash':
        this.playNoise(0.09, 0.32, 400, 3200);
        this.playTone(220, 0.1, 'sawtooth', 0.22, 85);
        return;
      case 'jump':
        this.playTone(260, 0.14, style === 'retro' ? 'square' : 'sine', 0.24, 580);
        return;
      case 'laser':
        this.playTone(920, 0.12, 'sawtooth', 0.22, 180);
        return;
      case 'explosion':
        this.playNoise(0.28, 0.45, 60, 900);
        this.playTone(120, 0.25, 'sawtooth', 0.28, 38);
        return;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => this.playTone(f, 0.22, style === 'retro' ? 'square' : 'triangle', 0.25), i * 85);
        });
        return;
      case 'lose':
      case 'error':
        [330, 277, 220].forEach((f, i) => {
          setTimeout(() => this.playTone(f, 0.18, 'sawtooth', 0.2, f * 0.88), i * 95);
        });
        return;
      case 'bell':
        this.playTone(1046, 0.45, 'sine', 0.26);
        this.playTone(1568, 0.35, 'sine', 0.14);
        return;
      case 'drum':
        this.playTone(150, 0.14, 'sine', 0.48, 52);
        this.playNoise(0.05, 0.2, 200, 1200);
        return;
      case 'rim':
        this.playTone(960, 0.05, 'triangle', 0.38, 620);
        this.playNoise(0.03, 0.25, 1600, 6000);
        return;
      default:
        this.playTone(440, 0.08, 'sine', 0.25);
    }
  }
}

export const gameAudio = new GameAudio();
