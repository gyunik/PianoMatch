import { midiToFreq } from '../data/pianoKeys';

interface ActiveVoice {
  stop: (immediate?: boolean) => void;
}

class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeVoices = new Map<number, ActiveVoice>();
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.15;

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public async unlock(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore browser autoplay restrictions until next user gesture
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopAll();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public noteOn(midi: number, velocity = 0.85): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    // Re-trigger cleanly if the same note is already sounding
    const existing = this.activeVoices.get(midi);
    if (existing) {
      existing.stop(true);
      this.activeVoices.delete(midi);
    }

    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const voiceGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(7200, freq * 7.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(900, freq * 2.4), now + 0.65);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);

    const g1 = ctx.createGain();
    g1.gain.value = 0.68;
    const g2 = ctx.createGain();
    g2.gain.value = 0.24;
    const g3 = ctx.createGain();
    g3.gain.value = 0.08;

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(filter);
    g2.connect(filter);
    g3.connect(filter);
    filter.connect(voiceGain);
    voiceGain.connect(this.masterGain);

    const peak = 0.34 * velocity;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(peak, now + 0.008);
    voiceGain.gain.exponentialRampToValueAtTime(peak * 0.45, now + 0.28);
    voiceGain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    let stopped = false;
    const stop = (immediate = false) => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      const releaseTime = immediate ? 0.03 : 0.22;
      try {
        voiceGain.gain.cancelScheduledValues(t);
        voiceGain.gain.setValueAtTime(Math.max(0.0001, voiceGain.gain.value), t);
        voiceGain.gain.exponentialRampToValueAtTime(0.0001, t + releaseTime);
        osc1.stop(t + releaseTime + 0.02);
        osc2.stop(t + releaseTime + 0.02);
        osc3.stop(t + releaseTime + 0.02);
      } catch {
        // Ignore already stopped oscillators
      }
    };

    this.activeVoices.set(midi, { stop });
  }

  public noteOff(midi: number): void {
    const voice = this.activeVoices.get(midi);
    if (voice) {
      voice.stop(false);
      this.activeVoices.delete(midi);
    }
  }

  public stopAll(): void {
    for (const voice of this.activeVoices.values()) {
      voice.stop(true);
    }
    this.activeVoices.clear();
  }

  public playTick(high = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(high ? 880 : 520, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playVictory(): void {
    if (this.muted) return;
    const notes = [60, 64, 67, 72];
    notes.forEach((midi, idx) => {
      setTimeout(() => {
        this.noteOn(midi, 0.7);
        setTimeout(() => this.noteOff(midi), 320);
      }, idx * 95);
    });
  }
}

export const pianoAudio = new PianoAudioEngine();
