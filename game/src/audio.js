// Pocket Five — tiny synthesised sound effects, no audio files.
// Everything is built with the Web Audio API at run time, so the game
// stays a handful of static files and plays with no network request.

export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.master = null;
  }

  /** Create the audio context on the first user gesture. */
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      this.context = new AudioContext();
    } catch {
      return; // No audio on this browser; the game plays silent.
    }
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  _tone({ frequency, duration, type = 'sine', volume = 0.4, slideTo = null, delay = 0 }) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  _noise({ duration, volume = 0.3, delay = 0, lowpass = 1200 }) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
  }

  /** A short thump when a boot meets the ball. */
  kick(power = 1) {
    this._tone({ frequency: 150, slideTo: 55, duration: 0.12, type: 'triangle', volume: 0.35 * power });
    this._noise({ duration: 0.06, volume: 0.15 * power, lowpass: 900 });
  }

  /** Two short blasts for kick-off, one long blast for full time. */
  whistle(long = false) {
    const blasts = long ? [0, 0.55] : [0, 0.28];
    const length = long ? 0.9 : 0.22;
    for (const delay of blasts) {
      this._tone({ frequency: 2350, duration: length, type: 'square', volume: 0.1, delay });
      this._tone({ frequency: 2480, duration: length, type: 'square', volume: 0.07, delay });
    }
  }

  /** The crowd roars: filtered noise that swells and fades. */
  cheer() {
    this._noise({ duration: 1.6, volume: 0.5, lowpass: 2600 });
    this._noise({ duration: 1.1, volume: 0.3, delay: 0.15, lowpass: 1800 });
  }

  /** A soft bounce when the ball hits a post. */
  post() {
    this._tone({ frequency: 620, slideTo: 380, duration: 0.18, type: 'sine', volume: 0.3 });
  }

  /** A rising two-note sting for the goal scorer's team. */
  goalSting() {
    this._tone({ frequency: 523, duration: 0.16, type: 'triangle', volume: 0.25 });
    this._tone({ frequency: 784, duration: 0.3, type: 'triangle', volume: 0.25, delay: 0.14 });
  }
}
