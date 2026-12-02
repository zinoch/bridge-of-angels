/**
 * Zero-asset Web Audio API Game-Show Sound Synthesizer.
 * Generates tactile casino chip clicks, spotlight booms, rubber stamp thuds,
 * studio countdown tick-tocks, warning chimes, buzzers, and victory brass fanfare.
 */

class BoardroomAudioSynth {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(val: boolean): void {
    this.enabled = val;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.08,
    delaySec = 0,
    endFreq?: number,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.025);
  }

  private noiseBurst(durationSec: number, filterFreq: number, gainPeak = 0.06, delaySec = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / length) * 6);
    }

    const now = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(2.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /** Crisp poker/boardroom chip click on every button press */
  public tick(): void {
    this.noiseBurst(0.028, 2800, 0.09);
    this.tone(1180, 0.04, 'triangle', 0.07, 0, 740);
  }

  /** Heavy tactile rubber stamp thud when a player joins or submits */
  public stampThud(): void {
    this.tone(160, 0.12, 'sine', 0.14, 0, 54);
    this.noiseBurst(0.05, 900, 0.08, 0.01);
    this.tone(660, 0.12, 'triangle', 0.06, 0.04);
  }

  /** Contestant arrival chime + stamp */
  public joinChime(): void {
    this.stampThud();
    this.tone(523.25, 0.14, 'triangle', 0.08, 0.02);
    this.tone(659.25, 0.16, 'triangle', 0.08, 0.09);
    this.tone(783.99, 0.22, 'sine', 0.07, 0.16);
  }

  /** Dramatic stage spotlight boom + brass curtain transition */
  public spotlightBoom(): void {
    this.tone(110, 0.42, 'sine', 0.18, 0, 38);
    this.noiseBurst(0.18, 520, 0.08, 0);
    this.tone(293.66, 0.34, 'triangle', 0.07, 0.06);
    this.tone(440, 0.36, 'triangle', 0.08, 0.1);
    this.tone(587.33, 0.44, 'triangle', 0.08, 0.15);
  }

  /** Phase advance chord */
  public phaseAdvance(): void {
    this.spotlightBoom();
  }

  /** Live audience reaction pop */
  public reactionPop(): void {
    this.tone(620, 0.07, 'sine', 0.06, 0, 960);
    this.tone(987.77, 0.09, 'triangle', 0.06, 0.045);
  }

  /** Demo Day studio countdown tick / tock */
  public tickTock(isTock = false): void {
    this.noiseBurst(0.02, isTock ? 1900 : 2600, 0.06);
    this.tone(isTock ? 740 : 980, 0.055, 'triangle', 0.075, 0);
  }

  /** Final 5-second urgent countdown tick */
  public countdownTick(): void {
    this.tickTock(false);
  }

  /** 30-second broadcast double chime */
  public warning30s(): void {
    this.tone(880, 0.18, 'triangle', 0.11, 0);
    this.tone(1046.5, 0.26, 'triangle', 0.11, 0.18);
  }

  /** Time-up broadcast studio buzzer */
  public buzzer(): void {
    this.tone(196, 0.48, 'sawtooth', 0.09, 0, 174);
    this.tone(146.83, 0.56, 'triangle', 0.12, 0.14);
  }

  /** Grand brass victory fanfare on reveals & CEO coronation */
  public fanfare(): void {
    this.tone(110, 0.4, 'sine', 0.14, 0, 55);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.36, 'triangle', 0.1, idx * 0.1);
      this.tone(n * 0.5, 0.36, 'sine', 0.06, idx * 0.1);
    });
  }
}

export const sfx = new BoardroomAudioSynth();
