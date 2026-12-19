import type { WeaponSpec } from '../types/game';

type SoundKey =
  | 'blaster'
  | 'blaster_repeater'
  | 'enemy_attack'
  | 'enemy_destroy'
  | 'enemy_hurt'
  | 'weapon_change';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loadingStarted = false;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.ctx && !this.loadingStarted) {
      this.loadingStarted = true;
      void this.preloadAll(this.ctx);
    }
    return this.ctx;
  }

  private async preloadAll(ctx: AudioContext) {
    const keys: SoundKey[] = [
      'blaster',
      'blaster_repeater',
      'enemy_attack',
      'enemy_destroy',
      'enemy_hurt',
      'weapon_change',
    ];
    await Promise.all(
      keys.map(async (key) => {
        try {
          const res = await fetch(`/sounds/${key}.ogg`);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          this.buffers.set(key, decoded);
        } catch {
          // Ignore if offline or codec unavailable
        }
      })
    );
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.35);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.06));
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playBuffer(key: SoundKey, rate = 1.0, volume = 0.55): boolean {
    const ctx = this.ensureContext();
    const buf = this.buffers.get(key);
    if (!ctx || !buf) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    return true;
  }

  /**
   * Plays a real .ogg sample layered with physical ballistic/plasma transient punch
   * (sub-bass chest thump + bandpass noise crack + mechanical bolt click).
   */
  playShot(category: WeaponSpec['category'], hapticsEnabled: boolean) {
    const ctx = this.ensureContext();
    if (ctx) {
      const now = ctx.currentTime;
      const cfg = {
        pistol: { key: 'blaster' as SoundKey, rate: 1.12, bassHz: 145, noiseHz: 1850, dur: 0.14 },
        smg: { key: 'blaster_repeater' as SoundKey, rate: 1.24, bassHz: 165, noiseHz: 2400, dur: 0.10 },
        rifle: { key: 'blaster_repeater' as SoundKey, rate: 0.96, bassHz: 120, noiseHz: 1650, dur: 0.16 },
        shotgun: { key: 'blaster' as SoundKey, rate: 0.62, bassHz: 85, noiseHz: 950, dur: 0.28 },
        heavy: { key: 'blaster' as SoundKey, rate: 0.54, bassHz: 68, noiseHz: 780, dur: 0.34 },
      }[category];

      this.playBuffer(cfg.key, cfg.rate, 0.58);

      // Layer 1: Filtered acoustic blast noise transient
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(cfg.noiseHz, now);
      filter.Q.value = 1.1;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.32, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.dur);
      noiseSrc.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noiseSrc.start(now);

      // Layer 2: Sub-bass punch
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(cfg.bassHz, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + cfg.dur * 0.85);
      subGain.gain.setValueAtTime(0.35, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.dur * 0.85);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + cfg.dur);
    }

    if (hapticsEnabled && navigator.vibrate) {
      navigator.vibrate(category === 'heavy' || category === 'shotgun' ? 38 : 18);
    }
  }

  playHitMarker(critical = false) {
    if (this.playBuffer('enemy_hurt', critical ? 1.35 : 1.05, 0.45)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(critical ? 1680 : 1240, now);
    osc.frequency.exponentialRampToValueAtTime(critical ? 2200 : 920, now + 0.06);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playElimination() {
    if (this.playBuffer('enemy_destroy', 1.0, 0.6)) return;
  }

  playReload() {
    this.playBuffer('weapon_change', 1.0, 0.55);
  }

  playCooldownPurge() {
    this.playBuffer('weapon_change', 1.35, 0.6);
  }

  playCrateOpen() {
    this.playBuffer('enemy_destroy', 1.45, 0.55);
  }
}

export const soundEngine = new SoundEngine();
