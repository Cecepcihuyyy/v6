import type { AudioSettings } from '../types/game';

class AudioManagerImpl {
  private ctx: AudioContext | null = null;
  private settings: AudioSettings = {
    muted: false,
    bgmVolume: 0.35,
    sfxVolume: 0.65,
    textSpeed: 'normal',
    showTouchControls: 'auto',
  };
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    if (this.settings.muted || this.settings.bgmVolume <= 0.01) {
      this.stopBgm();
    }
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public startBgm(): void {
    if (this.settings.muted || this.settings.bgmVolume <= 0.01) return;
    if (this.bgmTimer !== null) return;
    if (typeof window === 'undefined') return;

    // Hijaz maqam scale frequencies (D4, Eb4, F#4, G4, A4, Bb4, C5, D5)
    const melody = [293.66, 369.99, 392.0, 440.0, 392.0, 369.99, 311.13, 293.66];
    this.bgmTimer = window.setInterval(() => {
      if (this.settings.muted || this.settings.bgmVolume <= 0.01) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const freq = melody[this.bgmStep % melody.length];
      this.bgmStep += 1;
      this.playPluck(freq, 0.75, 0.06 * this.settings.bgmVolume);
    }, 1150);
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playPluck(freq: number, durationSec: number, gainLevel: number): void {
    const ctx = this.ensureContext();
    if (!ctx || this.settings.muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playClick(): void {
    if (this.settings.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);
    gain.gain.setValueAtTime(0.08 * this.settings.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playTypewriterTick(): void {
    if (this.settings.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const pitch = 520 + (Math.random() - 0.5) * 70;
    osc.frequency.setValueAtTime(pitch, now);
    gain.gain.setValueAtTime(0.028 * this.settings.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playFootstep(): void {
    if (this.settings.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 135 * (0.92 + Math.random() * 0.16);
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.055);
    gain.gain.setValueAtTime(0.045 * this.settings.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playQuestComplete(): void {
    if (this.settings.muted) return;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      window.setTimeout(() => {
        this.playPluck(freq, 0.45, 0.12 * this.settings.sfxVolume);
      }, i * 95);
    });
  }

  public playSuccess(): void {
    if (this.settings.muted) return;
    this.playPluck(523.25, 0.25, 0.1 * this.settings.sfxVolume);
    window.setTimeout(() => {
      this.playPluck(659.25, 0.35, 0.11 * this.settings.sfxVolume);
    }, 90);
  }

  public playError(): void {
    if (this.settings.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.18);
    gain.gain.setValueAtTime(0.06 * this.settings.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }
}

export const AudioManager = new AudioManagerImpl();
