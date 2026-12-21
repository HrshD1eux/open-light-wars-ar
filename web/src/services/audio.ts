import type { WeaponSpec } from '../types/game';

type SoundKey =
  | 'ak47_shot'
  | 'ak47_silenced'
  | 'ak47_reload'
  | 'ak47_click'
  | 'awp_shot'
  | 'awp_reload'
  | 'deagle_shot'
  | 'deagle_silenced'
  | 'deagle_reload'
  | 'mp5_shot'
  | 'remington_shot'
  | 'remington_reload'
  | 'rpg_shot'
  | 'explosion'
  | 'flashbang_boom'
  | 'smoke_hiss';

const ALL_SOUNDS: SoundKey[] = [
  'ak47_shot',
  'ak47_silenced',
  'ak47_reload',
  'ak47_click',
  'awp_shot',
  'awp_reload',
  'deagle_shot',
  'deagle_silenced',
  'deagle_reload',
  'mp5_shot',
  'remington_shot',
  'remington_reload',
  'rpg_shot',
  'explosion',
  'flashbang_boom',
  'smoke_hiss',
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loadingStarted = false;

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
    await Promise.all(
      ALL_SOUNDS.map(async (key) => {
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

  private playBuffer(key: SoundKey, rate = 1.0, volume = 0.78): boolean {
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
   * Plays real recorded ballistic firearm .ogg audio tailored per weapon ID,
   * category, and suppressor attachment.
   */
  playShot(
    category: WeaponSpec['category'],
    hapticsEnabled: boolean,
    weaponId = '',
    suppressed = false
  ) {
    this.ensureContext();
    let key: SoundKey = 'ak47_shot';
    let rate = 1.0;

    if (weaponId.includes('sniper') || weaponId.includes('dmr')) {
      key = 'awp_shot';
      rate = weaponId.includes('dmr') ? 1.12 : 1.0;
    } else if (weaponId === 'heavy_havoc') {
      key = 'rpg_shot';
    } else if (suppressed || weaponId === 'rifle_aurora') {
      key = category === 'pistol' ? 'deagle_silenced' : 'ak47_silenced';
    } else if (category === 'pistol') {
      key = 'deagle_shot';
      rate = weaponId === 'pistol_magnum' ? 0.88 : 1.08;
    } else if (category === 'smg') {
      key = 'mp5_shot';
    } else if (category === 'shotgun') {
      key = 'remington_shot';
    } else if (category === 'heavy') {
      key = 'ak47_shot';
      rate = 0.86;
    }

    this.playBuffer(key, rate, 0.82);

    if (hapticsEnabled && navigator.vibrate) {
      navigator.vibrate(category === 'heavy' || category === 'shotgun' ? 38 : 18);
    }
  }

  playHitMarker(critical = false) {
    this.playBuffer('ak47_click', critical ? 1.35 : 1.05, 0.45);
  }

  playElimination() {
    this.playBuffer('explosion', 1.1, 0.65);
  }

  playReload(category: WeaponSpec['category'] = 'rifle') {
    const key: SoundKey =
      category === 'pistol'
        ? 'deagle_reload'
        : category === 'shotgun'
          ? 'remington_reload'
          : 'ak47_reload';
    this.playBuffer(key, 1.0, 0.72);
  }

  playCooldownPurge() {
    this.playBuffer('smoke_hiss', 1.3, 0.55);
  }

  playFlashbang() {
    this.playBuffer('flashbang_boom', 1.0, 0.75);
  }

  playCrateOpen() {
    this.playBuffer('awp_reload', 1.05, 0.65);
    setTimeout(() => this.playBuffer('explosion', 1.25, 0.42), 550);
  }
}

export const soundEngine = new SoundEngine();
