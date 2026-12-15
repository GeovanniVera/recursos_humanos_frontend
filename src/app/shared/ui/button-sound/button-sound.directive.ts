import { isPlatformBrowser } from '@angular/common';
import { Directive, ElementRef, PLATFORM_ID, effect, inject, input } from '@angular/core';
import { SPRITE_DATA, type SoundName } from 'button-sounds';

const SOUND_BASE_PATH = '/sounds/btn';
const bufferCache = new Map<string, Promise<AudioBuffer | null>>();
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function loadAudioBuffer(sound: SoundName): Promise<AudioBuffer | null> {
  const cached = bufferCache.get(sound);
  if (cached) {
    return cached;
  }

  const ctx = getAudioContext();
  if (!ctx || typeof fetch !== 'function') {
    return Promise.resolve(null);
  }

  const promise = fetch(`${SOUND_BASE_PATH}/${sound}.mp3`)
    .then((res) => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return res.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data))
    .catch(() => null);

  bufferCache.set(sound, promise);
  return promise;
}

function pickRandomKey(keys: readonly string[], lastKey: string | null): string | null {
  if (keys.length === 0) {
    return null;
  }
  if (keys.length === 1) {
    return keys[0];
  }
  const pool = lastKey ? keys.filter((k) => k !== lastKey) : keys;
  const candidates = pool.length > 0 ? pool : keys;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Conecta un elemento interactivo con los efectos táctiles de `button-sounds`
 * usando Web Audio API nativa y los sprites de `SPRITE_DATA`.
 */
@Directive({
  selector: '[appButtonSound]',
})
export class ButtonSoundDirective {
  readonly appButtonSound = input<SoundName>('hi75-soft');
  readonly soundVolume = input<number>(0.45);

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly platformId = inject(PLATFORM_ID);

  constructor() {
    effect((onCleanup) => {
      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

      const sound = this.appButtonSound();
      const volume = this.soundVolume();
      const spriteMap = SPRITE_DATA[sound];
      if (!spriteMap) {
        return;
      }

      const downKeys = Object.keys(spriteMap).filter((k) => k.startsWith('down'));
      const upKeys = Object.keys(spriteMap).filter((k) => k.startsWith('up'));
      let lastDownKey: string | null = null;
      let lastUpKey: string | null = null;

      void loadAudioBuffer(sound);

      const playSlice = (key: string | null): void => {
        if (!key) {
          return;
        }
        const slice = spriteMap[key];
        const ctx = getAudioContext();
        if (!slice || !ctx) {
          return;
        }
        const [offsetMs, durationMs] = slice;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        void loadAudioBuffer(sound).then((buffer) => {
          if (!buffer) {
            return;
          }
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          const gain = ctx.createGain();
          gain.gain.value = volume;
          source.connect(gain);
          gain.connect(ctx.destination);
          source.start(0, offsetMs / 1000, durationMs / 1000);
        });
      };

      const activeReleases = new Set<() => void>();
      const host = this.el.nativeElement;

      const onPointerDown = (): void => {
        lastDownKey = pickRandomKey(downKeys, lastDownKey);
        playSlice(lastDownKey);

        const onPointerUp = (): void => {
          activeReleases.delete(onPointerUp);
          lastUpKey = pickRandomKey(upKeys, lastUpKey);
          playSlice(lastUpKey);
        };

        activeReleases.add(onPointerUp);
        window.addEventListener('pointerup', onPointerUp, { once: true });
      };

      host.addEventListener('pointerdown', onPointerDown);

      onCleanup(() => {
        host.removeEventListener('pointerdown', onPointerDown);
        for (const release of activeReleases) {
          window.removeEventListener('pointerup', release);
        }
        activeReleases.clear();
      });
    });
  }
}
