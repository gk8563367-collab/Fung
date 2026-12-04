class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.09,
    slideToFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public click(): void {
    this.tone(520, 0.045, 'sine', 0.05, 680);
  }

  public coin(): void {
    this.tone(880, 0.08, 'triangle', 0.08, 1320);
    setTimeout(() => this.tone(1320, 0.11, 'triangle', 0.07, 1760), 55);
  }

  public jump(): void {
    this.tone(240, 0.14, 'sine', 0.09, 540);
  }

  public boost(): void {
    this.tone(180, 0.22, 'sawtooth', 0.06, 520);
  }

  public laser(): void {
    this.tone(760, 0.09, 'sawtooth', 0.06, 210);
  }

  public hit(): void {
    this.tone(130, 0.18, 'square', 0.1, 48);
  }

  public bounce(): void {
    this.tone(420, 0.06, 'triangle', 0.07, 300);
  }

  public swish(): void {
    this.tone(620, 0.12, 'sine', 0.08, 920);
    setTimeout(() => this.tone(920, 0.15, 'triangle', 0.06, 1240), 70);
  }

  public win(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.16, 'triangle', 0.08), idx * 75);
    });
  }
}

export const soundFX = new SoundSynthesizer();
