import { resolveAsset } from "../render/sprites";

export class SoundManager {
  private music: HTMLAudioElement | null = null;

  constructor(
    private sounds: Record<string, string>,
    private base?: string,
  ) {}

  play(key: string): void {
    const path = this.sounds[key];
    if (!path) return;
    const audio = new Audio(resolveAsset(this.base, path));
    audio.volume = 0.7;
    void audio.play().catch(() => undefined);
  }

  playMusic(path: string): void {
    this.stopMusic();
    const audio = new Audio(resolveAsset(this.base, path));
    audio.loop = true;
    audio.volume = 0.4;
    this.music = audio;
    void audio.play().catch(() => undefined);
  }

  unlockMusic(): void {
    if (this.music && this.music.paused) void this.music.play().catch(() => undefined);
  }

  stopMusic(): void {
    if (this.music) {
      this.music.pause();
      this.music = null;
    }
  }
}
