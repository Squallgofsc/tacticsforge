const images = new Map<string, HTMLImageElement>();
const pending = new Map<string, (() => void)[]>();
const embedded = new Map<string, string>();

export function registerEmbeddedAssets(map: Record<string, string>): void {
  for (const [key, value] of Object.entries(map)) embedded.set(key, value);
}

export function resolveAsset(base: string | undefined, path: string): string {
  const data = embedded.get(path);
  if (data) return data;
  if (!base) return path;
  return `${base.replace(/\/+$/, "")}/${path}`;
}

export function spriteAt(url: string | undefined): HTMLImageElement | null {
  if (!url) return null;
  const img = images.get(url);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

export function requestSprite(url: string | undefined, onLoad: () => void): void {
  if (!url) return;
  if (images.has(url)) return;
  if (pending.has(url)) {
    pending.get(url)!.push(onLoad);
    return;
  }
  pending.set(url, [onLoad]);
  const img = new Image();
  img.decoding = "async";
  img.onload = (): void => {
    images.set(url, img);
    for (const callback of pending.get(url) ?? []) callback();
    pending.delete(url);
  };
  img.onerror = (): void => {
    pending.delete(url);
  };
  img.src = url;
}
