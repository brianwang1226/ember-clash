// All sound is synthesized with WebAudio: no audio files, no network.
// A short thump for hits, a metallic clink for blocks, a whoosh for the
// fireball, a bell for the round, and a quiet pentatonic loop underneath.
// Audio starts only after the first key press (browsers demand a gesture).
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this._musicTimer = 0;
    this._nextNote = 0;
  }

  /** Call from a key handler: creates the context on the first gesture. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.12;
      this.musicGain.connect(this.master);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  jab() { this._noise(0.09, 0.5, 900); this._tone(160, 0.09, 'sine', 0.5, 60); }
  kick() { this._noise(0.14, 0.65, 600); this._tone(110, 0.14, 'sine', 0.6, 45); }
  block() { this._tone(1250, 0.08, 'square', 0.16, 900); this._noise(0.05, 0.25, 4000); }
  whiff() { this._noise(0.08, 0.18, 1800); }
  fireball() { this._noise(0.3, 0.4, 2400); this._tone(520, 0.28, 'sawtooth', 0.12, 180); }
  hit() { this._noise(0.1, 0.55, 1200); this._tone(200, 0.1, 'triangle', 0.5, 70); }
  ko() {
    this._tone(440, 0.5, 'sawtooth', 0.3, 110);
    this._tone(220, 0.7, 'sine', 0.4, 55);
    this._noise(0.5, 0.5, 500);
  }
  bell() { this._tone(880, 0.5, 'sine', 0.35); this._tone(1320, 0.4, 'sine', 0.15); }
  round() { this._tone(660, 0.16, 'square', 0.2); this._tone(990, 0.24, 'square', 0.2); }

  // A slow pentatonic loop: one plucked note every beat, bass every two.
  // Called every frame with the wall-clock time; it schedules ahead.
  music(nowMs) {
    if (!this.ctx || this.muted) return;
    const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
    const beatMs = 420;
    if (this._nextNote === 0) this._nextNote = nowMs + 100;
    while (this._nextNote <= nowMs + 120) {
      const step = Math.floor(this._nextNote / beatMs);
      const note = scale[(step * 2 + (step % 5 === 3 ? 2 : 0)) % scale.length];
      const t = this.ctx.currentTime + Math.max(0, (this._nextNote - nowMs) / 1000);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = note;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.5, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain).connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.55);
      if (step % 2 === 0) {
        const bass = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bass.type = 'sine';
        bass.frequency.value = note / 2;
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.4, t + 0.02);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        bass.connect(bg).connect(this.musicGain);
        bass.start(t);
        bass.stop(t + 0.75);
      }
      this._nextNote += beatMs;
    }
  }
}
