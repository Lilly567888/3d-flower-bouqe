// Procedural Web Audio API soundscape (zero external audio files, safe on user gesture)

class GardenAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private masterGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.22;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      this.ensureContext();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private playTone(
    freq: number,
    delay: number,
    duration: number,
    volume = 0.16,
    type: OscillatorType = 'sine',
  ): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(freq * 2, now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    subOsc.connect(subGain);
    subGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + duration + 0.05);
    subOsc.stop(now + duration + 0.05);
  }

  public playSeedAwaken(): void {
    // Warm rising pentatonic harp notes (F major 9)
    const notes = [349.23, 440.0, 523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, idx * 0.14, 1.5, 0.14, 'sine');
    });
  }

  public playBloomChord(): void {
    // Lush blooming celesta chord
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((n, idx) => {
      this.playTone(n, idx * 0.09, 2.2, 0.13, 'sine');
    });
  }

  public playPetalSparkle(): void {
    // Gentle crystalline chime when clicking the flower
    const scale = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const base = scale[Math.floor(Math.random() * 3)];
    this.playTone(base, 0, 0.9, 0.12, 'sine');
    this.playTone(base * 1.5, 0.07, 1.1, 0.09, 'triangle');
  }

  public playBouquetSurprise(): void {
    const arpeggio = [
      392.0, 493.88, 587.33, 739.99, 783.99, 987.77, 1174.66, 1479.98,
    ];
    arpeggio.forEach((n, idx) => {
      this.playTone(n, idx * 0.085, 2.0, 0.12, 'sine');
    });
  }
}

export const gardenAudio = new GardenAudioEngine();
