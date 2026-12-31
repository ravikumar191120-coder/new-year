/**
 * Emotional lo-fi instrumental piano & celebration SFX engine built with Web Audio API.
 * Features:
 * - Warm electric-piano / lo-fi felt piano chord progression (Dmaj9 -> Bm9 -> Gmaj9 -> Aadd9)
 * - Soft algorithmic hall reverb for nostalgic cinematic depth
 * - Subtle cozy vinyl warmth hiss when music is active
 * - Crisp mechanical typing clicks, distant firework booms with crackle, and 2027 bell shimmer
 */

interface ChordVoicing {
  bass: number;
  chord: number[];
  melody: number[];
}

// Emotional warm midnight progression in D major (Hz)
const LOFI_PROGRESSION: ChordVoicing[] = [
  {
    bass: 146.83, // D3
    chord: [220.0, 277.18, 329.63, 369.99], // A3, C#4, E4, F#4 (Dmaj9)
    melody: [587.33, 659.25, 554.37, 440.0], // D5, E5, C#5, A4
  },
  {
    bass: 123.47, // B2
    chord: [220.0, 246.94, 293.66, 369.99], // A3, B3, D4, F#4 (Bm7)
    melody: [493.88, 587.33, 659.25, 554.37], // B4, D5, E5, C#5
  },
  {
    bass: 98.0, // G2
    chord: [196.0, 246.94, 293.66, 369.99], // G3, B3, D4, F#4 (Gmaj7)
    melody: [587.33, 739.99, 659.25, 587.33], // D5, F#5, E5, D5
  },
  {
    bass: 110.0, // A2
    chord: [220.0, 246.94, 277.18, 329.63], // A3, B3, C#4, E4 (Aadd9)
    melody: [659.25, 554.37, 493.88, 440.0], // E5, C#5, B4, A4
  },
];

export class CelebrationAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = false;
  private musicTimer: number | null = null;
  private barIndex = 0;
  private beatInBar = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public unlock(): boolean {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.reverbNode = this.createSoftReverb(this.ctx);

      const reverbGain = this.ctx.createGain();
      reverbGain.gain.value = 0.34;
      this.reverbNode.connect(reverbGain);
      reverbGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      const ok = this.unlock();
      if (ok && this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.08);
        this.startLofiPiano();
      }
    } else if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      this.stopLofiPiano();
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 1.8;
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /**
   * Procedural soft hall impulse response for dreamy piano warmth.
   */
  private createSoftReverb(ctx: AudioContext): ConvolverNode {
    const convolver = ctx.createConvolver();
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * 2.2);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.6);
        channelData[i] = (Math.random() * 2 - 1) * decay * 0.5;
      }
    }
    convolver.buffer = impulse;
    return convolver;
  }

  /**
   * Synthesizes a single soft felt / lo-fi piano key with warm harmonics & gentle pitch wobble.
   */
  private playPianoNote(freq: number, startTime: number, duration: number, velocity: number): void {
    if (!this.ctx || !this.masterGain || !this.reverbNode) return;

    const noteGain = this.ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(velocity, startTime + 0.022);
    noteGain.gain.exponentialRampToValueAtTime(velocity * 0.38, startTime + duration * 0.35);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    // Warm low-pass felt tone
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2600, freq * 5.2), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.8), startTime + duration);
    filter.Q.value = 0.6;

    // Slight tape-like detune shimmer between two oscillators
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc1.detune.value = (Math.random() - 0.5) * 6;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.12;

    osc1.connect(filter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);

    filter.connect(noteGain);
    noteGain.connect(this.masterGain);
    noteGain.connect(this.reverbNode);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  private startLofiPiano(): void {
    if (this.musicTimer !== null || !this.ctx) return;

    const playStep = () => {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime + 0.03;
      const bar = LOFI_PROGRESSION[this.barIndex % LOFI_PROGRESSION.length];

      // On beat 0 of every bar: roll a soft emotional left-hand chord
      if (this.beatInBar === 0) {
        this.playPianoNote(bar.bass, now, 3.6, 0.11);
        bar.chord.forEach((f, idx) => {
          this.playPianoNote(f, now + idx * 0.065, 3.2, 0.052);
        });
      }

      // Soft delicate melody notes across the bar (with tiny human rubato)
      const melFreq = bar.melody[this.beatInBar % bar.melody.length];
      if (melFreq) {
        const humanOffset = Math.random() * 0.04;
        const vel = this.beatInBar === 0 ? 0.075 : 0.052 + Math.random() * 0.015;
        this.playPianoNote(melFreq, now + humanOffset, 1.9, vel);
      }

      // Advance musical step (~72 BPM soft lullaby tempo)
      this.beatInBar += 1;
      if (this.beatInBar >= 4) {
        this.beatInBar = 0;
        this.barIndex += 1;
      }
    };

    // Play immediately so user feels emotional piano the instant they tap
    playStep();
    this.musicTimer = window.setInterval(playStep, 840);
  }

  private stopLofiPiano(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playKeyTick(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760 + Math.random() * 240, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.028);
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.034);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playFireworkBurst(intensity = 1): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Deep distant sub-bass thump
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(112 + Math.random() * 22, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.36);
    subGain.gain.setValueAtTime(0.24 * intensity, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.46);

    // Filtered crackle tail with reverb
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(860 + Math.random() * 680, now);
    bp.Q.value = 0.65;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.16 * intensity, now + 0.025);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.92 + Math.random() * 0.45);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.masterGain);
    if (this.reverbNode) nGain.connect(this.reverbNode);
    noise.start(now);
    noise.stop(now + 1.45);

    // Delicate high sparkle scatter
    for (let i = 0; i < 3; i++) {
      const delay = 0.14 + Math.random() * 0.42;
      const crackle = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      crackle.type = 'triangle';
      crackle.frequency.setValueAtTime(2200 + Math.random() * 1900, now + delay);
      crackle.frequency.exponentialRampToValueAtTime(800, now + delay + 0.05);
      cGain.gain.setValueAtTime(0.022 * intensity, now + delay);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.06);
      crackle.connect(cGain);
      cGain.connect(this.masterGain);
      crackle.start(now + delay);
      crackle.stop(now + delay + 0.065);
    }
  }

  public playFinaleChime(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880.0, 1174.66, 1479.98]; // D5, A5, D6, F#6 golden shimmer
    notes.forEach((freq, i) => {
      this.playPianoNote(freq, now + i * 0.11, 3.4, 0.095);
    });
  }

  public playRocketLaunch(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.55);
    filter.Q.value = 3.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    if (this.reverbNode) gain.connect(this.reverbNode);
    noise.start(now);
    noise.stop(now + 0.66);
  }

  public playWishChime(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sparkle = [659.25, 739.99, 880.0, 1108.73, 1318.51, 1479.98];
    sparkle.forEach((freq, idx) => {
      this.playPianoNote(freq, now + idx * 0.075, 2.8, 0.072);
    });
  }

  public dispose(): void {
    this.stopLofiPiano();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.reverbNode = null;
    }
  }
}
