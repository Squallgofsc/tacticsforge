export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  if (!window.location.protocol.startsWith("http")) return;
  navigator.serviceWorker.register("/sw.js").catch(() => undefined);
}
