/**
 * Zero-asset Web Audio API Game-Show Sound Synthesizer & Palo Alto Garage Lo-Fi BGM Engine.
 * - SFX: tactile casino chip clicks, spotlight booms, rubber stamp thuds, countdown ticks, buzzers, fanfare.
 * - BGM: warm Fender Rhodes Maj9/Min9 chords, soft sub-bass, sparse melodic sparkles, and whisper-soft
 *   lo-fi brush groove — dynamically adapting to each game phase and automatically ducking during live pitches.
 */

export type BgmMood = 'off' | 'garage' | 'focus' | 'live_ducked' | 'boardroom' | 'celebration';

interface ChordBar {
  bass: number;
  notes: number[];
  sparkles: number[];
}

// Warm California F Major 9 → D Minor 9 → Bb Major 9 → C13sus4 (Palo Alto Stanford Garage Lo-Fi)
const GARAGE_PROGRESSION: readonly ChordBar[] = [
  {
    bass: 87.31, // F2
    notes: [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9 (F3 A3 C4 E4 G4)
    sparkles: [523.25, 587.33, 659.25, 783.99], // C5 D5 E5 G5
  },
  {
    bass: 73.42, // D2
    notes: [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9 (D3 F3 A3 C4 E4)
    sparkles: [440.0, 523.25, 587.33, 659.25], // A4 C5 D5 E5
  },
  {
    bass: 116.54, // Bb2
    notes: [174.61, 220.0, 261.63, 293.66, 349.23], // Bbmaj9 voicing (F3 A3 C4 D4 F4)
    sparkles: [523.25, 587.33, 698.46, 783.99], // C5 D5 F5 G5
  },
  {
    bass: 65.41, // C2
    notes: [174.61, 196.0, 233.08, 293.66, 329.63], // C13sus4 → C9 warmth
    sparkles: [440.0, 523.25, 587.33, 783.99], // A4 C5 D5 G5
  },
];

// Slightly deeper Sand Hill boardroom anticipation (Gm9 → C13 → Am9 → Dm9)
const BOARDROOM_PROGRESSION: readonly ChordBar[] = [
  {
    bass: 98.0, // G2
    notes: [196.0, 233.08, 293.66, 349.23, 440.0], // Gm9
    sparkles: [587.33, 659.25, 698.46, 880.0],
  },
  {
    bass: 65.41, // C2
    notes: [174.61, 220.0, 233.08, 293.66, 329.63], // C13sus4
    sparkles: [523.25, 587.33, 659.25, 783.99],
  },
  {
    bass: 110.0, // A2
    notes: [196.0, 246.94, 261.63, 329.63, 392.0], // Am9
    sparkles: [523.25, 659.25, 783.99, 880.0],
  },
  {
    bass: 73.42, // D2
    notes: [174.61, 220.0, 261.63, 329.63, 349.23], // Dm9
    sparkles: [440.0, 523.25, 587.33, 698.46],
  },
];

// Bright golden-hour celebration (Fmaj9 → Am7 → Bbmaj9 → C9add6)
const CELEBRATION_PROGRESSION: readonly ChordBar[] = [
  {
    bass: 87.31, // F2
    notes: [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
    sparkles: [659.25, 783.99, 880.0, 1046.5],
  },
  {
    bass: 110.0, // A2
    notes: [196.0, 261.63, 329.63, 392.0, 440.0], // Am7
    sparkles: [587.33, 659.25, 783.99, 880.0],
  },
  {
    bass: 116.54, // Bb2
    notes: [174.61, 220.0, 293.66, 349.23, 440.0], // Bbmaj9
    sparkles: [587.33, 698.46, 783.99, 880.0],
  },
  {
    bass: 65.41, // C2
    notes: [196.0, 220.0, 293.66, 329.63, 392.0], // C6/9
    sparkles: [523.25, 659.25, 783.99, 1046.5],
  },
];

const MOOD_TARGET_GAIN: Record<BgmMood, number> = {
  off: 0,
  garage: 0.22,
  focus: 0.16,
  live_ducked: 0.045,
  boardroom: 0.19,
  celebration: 0.24,
};

// 76 BPM -> 16th-note step = 197.4ms -> 1 bar = 16 steps = ~3.16s
const BGM_STEP_MS = 198;

class BoardroomAudioSynth {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private bgmEnabled = true;
  private bgmMood: BgmMood = 'off';
  private bgmMasterGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmInterval: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private bgmBar = 0;
  private unlockListenersBound = false;
  private listeners = new Set<() => void>();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(val: boolean): void {
    this.enabled = val;
    this.syncBgmPlayback();
    this.notify();
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public setBgmEnabled(val: boolean): void {
    this.bgmEnabled = val;
    if (val && this.enabled) {
      this.getContext(); // user just clicked the BGM toggle → unlock AudioContext immediately
    }
    this.syncBgmPlayback();
    this.notify();
  }

  public getBgmMood(): BgmMood {
    return this.bgmMood;
  }

  public isBgmPlaying(): boolean {
    return Boolean(this.bgmInterval && this.enabled && this.bgmEnabled && this.bgmMood !== 'off');
  }

  /**
   * Sets the current ambient BGM mood (idempotent).
   * Automatically starts once the browser AudioContext is unlocked by a user gesture.
   */
  public setBgmMood(mood: BgmMood): void {
    if (this.bgmMood === mood && (mood === 'off' || this.bgmInterval)) {
      this.updateBgmGain();
      return;
    }
    this.bgmMood = mood;
    if (mood !== 'off') {
      this.bindFirstGestureUnlock();
    }
    this.syncBgmPlayback();
    this.notify();
  }

  private bindFirstGestureUnlock(): void {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;
    const unlock = () => {
      if (this.enabled && this.bgmEnabled && this.bgmMood !== 'off') {
        const ctx = this.getContext();
        if (ctx) {
          this.syncBgmPlayback();
          this.notify();
        }
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.fadeBgmTo(0, 0.2);
      } else {
        this.updateBgmGain();
      }
    });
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

  private ensureBgmBus(ctx: AudioContext): GainNode {
    if (!this.bgmMasterGain || !this.bgmFilter) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1650, ctx.currentTime);
      filter.Q.setValueAtTime(0.65, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      filter.connect(master);
      master.connect(ctx.destination);
      this.bgmFilter = filter;
      this.bgmMasterGain = master;
    }
    return this.bgmMasterGain;
  }

  private fadeBgmTo(target: number, timeConstantSec = 0.45): void {
    if (!this.ctx || !this.bgmMasterGain) return;
    const now = this.ctx.currentTime;
    try {
      this.bgmMasterGain.gain.cancelScheduledValues(now);
      this.bgmMasterGain.gain.setTargetAtTime(Math.max(0.0001, target), now, timeConstantSec);
    } catch {
      // Ignore if AudioContext closed
    }
  }

  private updateBgmGain(): void {
    const shouldPlay = this.enabled && this.bgmEnabled && this.bgmMood !== 'off';
    const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const target = shouldPlay && !hidden ? MOOD_TARGET_GAIN[this.bgmMood] : 0;
    this.fadeBgmTo(target, target === 0 ? 0.2 : 0.5);
  }

  private syncBgmPlayback(): void {
    const shouldPlay = this.enabled && this.bgmEnabled && this.bgmMood !== 'off';
    if (!shouldPlay) {
      this.fadeBgmTo(0, 0.22);
      if (this.bgmInterval) {
        clearInterval(this.bgmInterval);
        this.bgmInterval = null;
      }
      return;
    }

    // Only start audio loop if AudioContext exists and is active (or resuming from user gesture)
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.ensureBgmBus(this.ctx);
    this.updateBgmGain();

    if (!this.bgmInterval) {
      this.bgmStep = 0;
      this.playBgmStep();
      this.bgmInterval = setInterval(() => {
        this.playBgmStep();
      }, BGM_STEP_MS);
    }
  }

  private getProgression(): readonly ChordBar[] {
    if (this.bgmMood === 'boardroom') return BOARDROOM_PROGRESSION;
    if (this.bgmMood === 'celebration') return CELEBRATION_PROGRESSION;
    return GARAGE_PROGRESSION;
  }

  private playBgmStep(): void {
    if (!this.ctx || !this.bgmFilter || !this.enabled || !this.bgmEnabled || this.bgmMood === 'off') {
      return;
    }
    if (this.ctx.state !== 'running') return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

    const prog = this.getProgression();
    const chord = prog[this.bgmBar % prog.length];
    const step = this.bgmStep;
    const isDucked = this.bgmMood === 'live_ducked';

    // Beat 1: lush warm Rhodes chord swell + sub-bass foundation
    if (step === 0) {
      this.playRhodesChord(chord.notes, 3.05, isDucked ? 0.085 : 0.11);
      this.playWarmBass(chord.bass, 1.55, isDucked ? 0.05 : 0.12);
      if (!isDucked && this.bgmMood !== 'boardroom') {
        this.playSoftKick(0.07);
      }
    }

    // Subtle harmonic breath on beat 3 (step 8)
    if (step === 8 && !isDucked) {
      this.playRhodesChord(chord.notes.slice(1), 1.45, 0.055);
    }

    // Syncopated gentle sub-bass pickup & soft lo-fi kick on beat 3.5 (step 10)
    if (step === 10 && !isDucked) {
      this.playWarmBass(chord.bass * (this.bgmBar % 2 === 0 ? 1 : 1.5), 0.72, 0.08);
      if (this.bgmMood === 'garage' || this.bgmMood === 'celebration') {
        this.playSoftKick(0.05);
      }
    }

    // Whisper-soft jazz brush hi-hat on backbeats (steps 4, 12)
    if ((step === 4 || step === 12) && !isDucked) {
      const brushGain = this.bgmMood === 'focus' ? 0.01 : 0.015;
      this.playSoftBrush(brushGain);
    }

    // Sparse, human-feeling Rhodes upper-register melody sparkles (garage & celebration only)
    if (!isDucked && (this.bgmMood === 'garage' || this.bgmMood === 'celebration')) {
      if (step === 6) {
        const note = chord.sparkles[(this.bgmBar + 1) % chord.sparkles.length];
        this.playRhodesPluck(note, 0.95, 0.048);
      } else if (step === 11 && this.bgmBar % 2 === 0) {
        const note = chord.sparkles[(this.bgmBar + 2) % chord.sparkles.length];
        this.playRhodesPluck(note, 0.8, 0.04);
      } else if (step === 14 && this.bgmBar % 2 === 1) {
        const note = chord.sparkles[(this.bgmBar + 3) % chord.sparkles.length];
        this.playRhodesPluck(note, 1.1, 0.045);
      }
    }

    this.bgmStep += 1;
    if (this.bgmStep >= 16) {
      this.bgmStep = 0;
      this.bgmBar = (this.bgmBar + 1) % prog.length;
    }
  }

  /** Warm electric Fender Rhodes chord voicing (soft sine + gentle 2nd-harmonic bell tine). */
  private playRhodesChord(freqs: number[], durationSec: number, totalPeak: number): void {
    const ctx = this.ctx;
    const dest = this.bgmFilter;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const perNote = totalPeak / Math.max(1, freqs.length);

    freqs.forEach((freq, idx) => {
      // Slight human arpeggio strum (14ms per finger) for organic Rhodes realism
      const start = now + idx * 0.014;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 2.5, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(perNote, start + 0.048);
      gain.gain.exponentialRampToValueAtTime(perNote * 0.45, start + durationSec * 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + durationSec + 0.04);

      // Classic Rhodes bell tine overtone (2nd harmonic, fast gentle decay)
      const tine = ctx.createOscillator();
      const tineGain = ctx.createGain();
      tine.type = 'triangle';
      tine.frequency.setValueAtTime(freq * 2, start);
      tineGain.gain.setValueAtTime(0.0001, start);
      tineGain.gain.linearRampToValueAtTime(perNote * 0.16, start + 0.02);
      tineGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

      tine.connect(tineGain);
      tineGain.connect(dest);
      tine.start(start);
      tine.stop(start + 0.46);
    });
  }

  /** Delicate upper-register Rhodes melody sparkle. */
  private playRhodesPluck(freq: number, durationSec: number, gainPeak: number): void {
    const ctx = this.ctx;
    const dest = this.bgmFilter;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  /** Warm rounded sub-bass foundation. */
  private playWarmBass(freq: number, durationSec: number, gainPeak: number): void {
    const ctx = this.ctx;
    const dest = this.bgmFilter;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  /** Muffled warm lo-fi kick heartbeat. */
  private playSoftKick(gainPeak: number): void {
    const ctx = this.ctx;
    const dest = this.bgmFilter;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Whisper-soft jazz brush snare/hat swish. */
  private playSoftBrush(gainPeak: number): void {
    const ctx = this.ctx;
    const dest = this.bgmFilter;
    if (!ctx || !dest) return;

    const durationSec = 0.07;
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / length) * 4.5);
    }

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    src.start(now);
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
