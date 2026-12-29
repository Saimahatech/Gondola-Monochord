// Procedural Web Audio API Monochord Synthesizer & Canvas Art Helpers

const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicEnabled = true;
    this.volume = 0.7;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopMusic();
    else if (this.musicEnabled) this.startMusic();
    return this.muted;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (enabled && !this.muted) this.startMusic();
    else this.stopMusic();
  }

  startMusic() {
    if (this.muted || !this.musicEnabled || this.musicTimer) return;
    this.ensureContext();
    const playPad = () => {
      if (this.muted || !this.musicEnabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = PENTATONIC_HZ[this.musicStep % PENTATONIC_HZ.length] * 0.5;
      this.musicStep += 1;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      const peak = 0.045 * this.volume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 2.3);
    };
    playPad();
    this.musicTimer = setInterval(playPad, 1800);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playPluck(noteIndex = 0) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const freq = PENTATONIC_HZ[noteIndex % PENTATONIC_HZ.length];

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    overtoneGain.gain.setValueAtTime(0.001, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    gain.connect(this.ctx.destination);
    overtoneGain.connect(this.ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.7);
    overtone.stop(now + 0.4);
  }

  playOrb(combo = 1) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const freq = PENTATONIC_HZ[(combo + 2) % PENTATONIC_HZ.length] * 1.5;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.04, now + 0.15);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  playDissonance() {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.35);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.4);
  }
}

export const sound = new SoundEngine();

export function drawGondola(ctx, x, y, tilt, accentColor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Lantern glow
  const glow = ctx.createRadialGradient(14, -10, 2, 14, -10, 28);
  glow.addColorStop(0, "rgba(244, 201, 93, 0.55)");
  glow.addColorStop(1, "rgba(244, 201, 93, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(14, -10, 28, 0, Math.PI * 2);
  ctx.fill();

  // Gondola hull
  ctx.fillStyle = "#161b26";
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-28, -2);
  ctx.quadraticCurveTo(-18, 12, 0, 12);
  ctx.quadraticCurveTo(20, 12, 30, -6);
  ctx.quadraticCurveTo(26, -12, 22, -4);
  ctx.lineTo(-22, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cabin / Ferro
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(-8, -10, 14, 8, 3);
  ctx.fill();

  // Lantern
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(16, -9, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
