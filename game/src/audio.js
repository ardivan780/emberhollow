// Procedural WebAudio for EMBERHOLLOW: no audio files, no downloads.
// Every sound is a tiny synthesized gesture with a job: shard chime rises
// with your combo, the key turns with a metallic click, a hedge shift
// rustles like leaves, and the music loop quickens as the lantern dies.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.step = 0;
  }

  ensureStarted() {
    if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
    this.ctx = new window.AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  noiseBurst(seconds, volume = 0.12, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x40000000 - 1) * (1 - i / length);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t0);
  }

  shard(combo) { this.tone(660 + Math.min(combo, 12) * 45, 0.09, 'triangle', 0.12); }
  key() { this.tone(1180, 0.08, 'square', 0.06); this.tone(1760, 0.16, 'triangle', 0.12, null, 0.07); }
  gate() { this.noiseBurst(0.35, 0.1); this.tone(196, 0.4, 'sawtooth', 0.05, 98); }
  flare() { this.tone(320, 0.45, 'sawtooth', 0.1, 1280); this.noiseBurst(0.3, 0.08); }
  frost() { this.tone(1560, 0.3, 'sine', 0.1, 780); this.tone(2090, 0.22, 'sine', 0.06, 1040, 0.05); }
  oil() { this.tone(440, 0.18, 'triangle', 0.12, 660); }
  wispEaten(chain) { this.tone(220 * Math.pow(1.5, chain), 0.25, 'square', 0.1, 880 * Math.pow(1.5, chain)); }
  hurt() { this.tone(392, 0.35, 'sawtooth', 0.14, 98); this.noiseBurst(0.2, 0.12); }
  hedgeShift() { this.noiseBurst(0.5, 0.09); this.tone(147, 0.5, 'triangle', 0.06, 110); }
  modeTurn(chase) { this.tone(chase ? 523 : 392, 0.12, 'triangle', 0.07); }
  clear() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.13, null, i * 0.11)); }
  gameOver() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.12, null, i * 0.16)); }
  uiClick() { this.tone(880, 0.05, 'triangle', 0.06); }

  // A slow two-voice night loop; tempo follows lantern pressure so danger
  // is audible before it is fatal.
  updateMusic(dt, lanternShare, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    const beat = lanternShare < 0.25 ? 0.24 : lanternShare < 0.5 ? 0.34 : 0.46;
    this.musicTimer = beat;
    const bass = [110, 110, 131, 98, 110, 110, 147, 131][this.step % 8];
    const lead = [440, 0, 523, 0, 659, 523, 0, 392][this.step % 8];
    this.tone(bass, beat * 0.95, 'triangle', 0.07);
    if (lead) this.tone(lead, beat * 0.8, 'sine', 0.045);
    this.step++;
  }
}
