// audio.js — fully procedural WebAudio: piston engine growl, wind rush,
// stall horn, ring chimes and a soft evening pad. No audio files at all.

export class AmberAudio {
  constructor() {
    this.ctx = null; this.master = null;
    this.engineOsc = null; this.engineGain = null;
    this.windGain = null; this.hornGain = null;
  }

  // Must be called from a user gesture (the TAKE OFF button).
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows RPM.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 640; filter.Q.value = 2.2;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc = [0, 7].map((detune) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth'; osc.frequency.value = 62; osc.detune.value = detune;
      osc.connect(filter); osc.start(); return osc;
    });
    this.engineFilter = filter;

    // Wind: filtered noise, gain follows airspeed.
    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 900; windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(windFilter); windFilter.connect(this.windGain);
    this.windGain.connect(this.master); noise.start();

    // Stall horn: a reedy square blare, gated by the flight model.
    const horn = ctx.createOscillator();
    horn.type = 'square'; horn.frequency.value = 587;
    this.hornGain = ctx.createGain(); this.hornGain.gain.value = 0;
    horn.connect(this.hornGain); this.hornGain.connect(this.master); horn.start();
  }

  // Per-frame levels from the aircraft state.
  update(a, dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = a.engineOn ? 0.24 + a.throttle * 0.76 : 0;
    const freq = 48 + rpm * 128;
    for (const osc of this.engineOsc) osc.frequency.setTargetAtTime(freq, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(420 + rpm * 1500, t, 0.1);
    this.engineGain.gain.setTargetAtTime(a.engineOn ? 0.05 + a.throttle * 0.13 : 0.012, t, 0.12);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, a.speed / 620), t, 0.15);
    this.hornGain.gain.setTargetAtTime(a.stalled ? 0.045 : 0, t, 0.03);
  }

  // Bright two-note chime when a ring is threaded; pitch rises with streak.
  ringChime(streak) {
    if (!this.ctx) return;
    const base = 659 * Math.pow(1.059, Math.min(streak, 8));
    [base, base * 1.5].forEach((f, i) => this.tone(f, 0.34, 0.16, i * 0.09, 'sine'));
  }

  touchdown(thump) {
    if (!this.ctx) return;
    this.tone(72, 0.28, Math.min(0.4, 0.12 + thump * 0.05), 0, 'sine');
    this.tone(1180, 0.5, 0.07, 0.05, 'triangle');      // tyre chirp
  }

  crash() {
    if (!this.ctx) return;
    this.tone(46, 0.9, 0.5, 0, 'sawtooth');
    this.tone(92, 0.7, 0.32, 0.04, 'square');
  }

  // Two-tone caution when a fault springs; a soft arpeggio for a trophy.
  alarm() {
    if (!this.ctx) return;
    [880, 659, 880].forEach((f, i) => this.tone(f, 0.22, 0.12, i * 0.24, 'square'));
  }

  trophy() {
    if (!this.ctx) return;
    [784, 988, 1175].forEach((f, i) => this.tone(f, 0.4, 0.1, i * 0.1, 'sine'));
  }

  fanfare() {
    if (!this.ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.55, 0.15, i * 0.14, 'triangle'));
  }

  tone(freq, dur, gain, delay, type) {
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
}
