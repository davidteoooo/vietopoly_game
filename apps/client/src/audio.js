// Procedural audio for Vietopoly. No external mp3/assets, so the project stays 100% free.
// Browsers require a user gesture before sound can actually play; the first click resumes the context.
class VietopolyAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicTimer = null;
    this.noteIndex = 0;
    this.enabled = true;
    this.musicStarted = false;
    this.melody = [392, 440, 523.25, 659.25, 587.33, 523.25, 440, 392, 329.63, 392, 493.88, 523.25, 587.33, 659.25, 587.33, 523.25];
    this.bass = [196, 196, 220, 220, 261.63, 261.63, 293.66, 246.94];
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.24;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.46;
    this.sfxGain.connect(this.master);
    window.addEventListener('pointerdown', () => this.resume(), { passive: true });
    return this.ctx;
  }

  async resume() {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') {
      try { await ctx.resume(); } catch (_) {}
    }
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    if (this.master) this.master.gain.setTargetAtTime(this.enabled ? 0.85 : 0.0001, this.ctx.currentTime, 0.03);
    if (this.enabled) this.resume();
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  startBackground() {
    if (this.musicStarted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.musicStarted = true;
    this.resume();
    this.musicTimer = window.setInterval(() => this.playMusicStep(), 260);
  }

  stopBackground() {
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.musicStarted = false;
  }

  playMusicStep() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || ctx.state !== 'running') return;
    const i = this.noteIndex++;
    const note = this.melody[i % this.melody.length];
    const bass = this.bass[Math.floor(i / 2) % this.bass.length];
    if (i % 2 === 0) this.pluck(bass, 0.22, 0.105, 'triangle', this.musicGain, -0.15);
    this.pluck(note, 0.20, 0.090, 'sine', this.musicGain, 0.12);
    if (i % 4 === 0) this.pluck(note * 1.5, 0.16, 0.030, 'triangle', this.musicGain, -0.08);
    if (i % 8 === 0 || i % 8 === 4) this.noise(0.055, 0.035, this.musicGain);
  }

  click() { this.tone(720, 0.055, 0.09, 'square'); }
  coin() { this.tone(880, 0.08, 0.12, 'triangle'); setTimeout(() => this.tone(1320, 0.08, 0.08, 'triangle'), 55); }
  moveTick() { this.tone(520, 0.055, 0.08, 'sine'); }
  jail() { this.tone(155, 0.18, 0.13, 'sawtooth'); setTimeout(() => this.tone(120, 0.16, 0.08, 'sawtooth'), 120); }
  diceRoll() {
    this.noise(0.42, 0.16, this.sfxGain);
    [260, 330, 420, 520].forEach((f, i) => setTimeout(() => this.tone(f, 0.045, 0.06, 'square'), i * 70));
  }

  tone(freq, dur = 0.1, vol = 0.12, type = 'sine') {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain || ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  pluck(freq, dur, vol, type, output, detune = 0) {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune * 100;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), ctx.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(output || this.musicGain || ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.03);
  }

  noise(dur = 0.2, vol = 0.12, output = null) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.resume();
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(output || this.sfxGain || ctx.destination);
    source.start();
  }
}

let singleton = null;
export function getAudio() {
  if (!singleton) singleton = new VietopolyAudio();
  return singleton;
}
