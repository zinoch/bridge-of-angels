import type { PitchTimerState } from '../shared/types.js';

export class PitchTimerController {
  private currentIndex = 0;
  private startupIds: string[] = [];
  private durationSeconds: number;
  private remainingSeconds: number;
  private running = false;
  private interval: NodeJS.Timeout | null = null;
  private onTick: (state: PitchTimerState) => void;

  constructor(defaultDuration: number, onTick: (state: PitchTimerState) => void) {
    this.durationSeconds = defaultDuration;
    this.remainingSeconds = defaultDuration;
    this.onTick = onTick;
  }

  public configure(startupIds: string[], defaultDuration: number): void {
    this.stopInterval();
    this.startupIds = [...startupIds];
    this.currentIndex = 0;
    this.durationSeconds = defaultDuration;
    this.remainingSeconds = defaultDuration;
    this.running = false;
  }

  public restore(
    startupIds: string[],
    durationSeconds: number,
    currentIndex: number,
    remainingSeconds: number,
  ): void {
    this.stopInterval();
    this.startupIds = [...startupIds];
    this.durationSeconds = Math.max(1, durationSeconds);
    this.currentIndex =
      this.startupIds.length > 0
        ? Math.max(0, Math.min(this.startupIds.length - 1, currentIndex))
        : 0;
    this.remainingSeconds = Math.max(0, Math.min(600, remainingSeconds));
    this.running = false;
  }

  public getIds(): string[] {
    return [...this.startupIds];
  }

  public getState(): PitchTimerState {
    return {
      currentIndex: this.currentIndex,
      totalDecks: this.startupIds.length,
      durationSeconds: this.durationSeconds,
      remainingSeconds: this.remainingSeconds,
      running: this.running,
      currentStartupId: this.startupIds[this.currentIndex] ?? null,
    };
  }

  public start(): PitchTimerState {
    if (this.startupIds.length === 0) return this.getState();
    if (this.remainingSeconds <= 0) {
      this.remainingSeconds = this.durationSeconds;
    }
    if (!this.running) {
      this.running = true;
      this.stopInterval();
      this.interval = setInterval(() => {
        if (!this.running) return;
        if (this.remainingSeconds > 0) {
          this.remainingSeconds -= 1;
        }
        if (this.remainingSeconds <= 0) {
          this.remainingSeconds = 0;
          this.running = false;
          this.stopInterval();
        }
        this.onTick(this.getState());
      }, 1000);
    }
    const state = this.getState();
    this.onTick(state);
    return state;
  }

  public pause(): PitchTimerState {
    this.running = false;
    this.stopInterval();
    const state = this.getState();
    this.onTick(state);
    return state;
  }

  public reset(): PitchTimerState {
    this.running = false;
    this.stopInterval();
    this.remainingSeconds = this.durationSeconds;
    const state = this.getState();
    this.onTick(state);
    return state;
  }

  public adjust(deltaSeconds: number): PitchTimerState {
    this.remainingSeconds = Math.max(0, Math.min(600, this.remainingSeconds + deltaSeconds));
    const state = this.getState();
    this.onTick(state);
    return state;
  }

  public setDuration(seconds: number): PitchTimerState {
    this.running = false;
    this.stopInterval();
    this.durationSeconds = seconds;
    this.remainingSeconds = seconds;
    const state = this.getState();
    this.onTick(state);
    return state;
  }

  public goto(index: number): PitchTimerState {
    if (this.startupIds.length === 0) return this.getState();
    const clamped = Math.max(0, Math.min(this.startupIds.length - 1, index));
    this.currentIndex = clamped;
    this.running = false;
    this.stopInterval();
    this.remainingSeconds = this.durationSeconds;
    const state = this.getState();
    this.onTick(state);
    return state;
  }

  public next(): PitchTimerState {
    return this.goto(this.currentIndex + 1);
  }

  public prev(): PitchTimerState {
    return this.goto(this.currentIndex - 1);
  }

  public destroy(): void {
    this.running = false;
    this.stopInterval();
  }

  private stopInterval(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }
}
