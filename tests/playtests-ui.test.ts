// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { defaultText } from "../src/core/localized";
import { GameEngine } from "../src/core/engine";
import { loadGame } from "../src/core/load";
import { mountRuntime } from "../src/runtime/app";

beforeEach(() => {
  const ctx = new Map<unknown, unknown>();
  const fakeCtx = new Proxy(ctx, {
    get: (target, prop) => (target.has(prop) ? target.get(prop) : () => undefined),
    set: (target, prop, value) => (target.set(prop, value), true),
  }) as unknown as CanvasRenderingContext2D;
  HTMLCanvasElement.prototype.getContext = (() => fakeCtx) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLMediaElement.prototype.play = () => Promise.resolve();
  HTMLMediaElement.prototype.pause = () => undefined;
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) =>
    setTimeout(() => cb(performance.now()), 16)) as unknown as typeof requestAnimationFrame;
  window.localStorage.clear();
});

function demoEngine(): { engine: GameEngine; slug: string } {
  const { game, maps } = loadGame(JSON.parse(JSON.stringify(gameRaw)), {
    chapter1: JSON.parse(JSON.stringify(mapRaw)),
    chapter2: JSON.parse(JSON.stringify(mapRaw2)),
  });
  const engine = new GameEngine(game, maps, "chapter1");
  const slug = defaultText(game.title).replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  return { engine, slug };
}

describe("runtime toolbar from playtest feedback", () => {
  it("shows the surrender and editor buttons", () => {
    const { engine } = demoEngine();
    const root = document.createElement("div");
    document.body.append(root);
    mountRuntime(root, engine, { locale: "fr", contentLocale: "fr" });
    const labels = Array.from(root.querySelectorAll("button")).map((b) => b.textContent);
    expect(labels).toContain("Abandonner");
    expect(labels).toContain("Éditeur");
  });

  it("keeps the fog choice available on the title screen", () => {
    const { engine } = demoEngine();
    const root = document.createElement("div");
    document.body.append(root);
    mountRuntime(root, engine, { locale: "fr", contentLocale: "fr" });
    const title = root.querySelector(".tf-title") as HTMLElement;
    expect(title.hidden).toBe(false);
    expect(title.querySelector("input[type=checkbox]")).not.toBeNull();
  });

  it("starts a new game immediately when the restart flag is set", () => {
    const { engine, slug } = demoEngine();
    window.localStorage.setItem(`tacticsforge-autostart:${slug}`, "1");
    const root = document.createElement("div");
    document.body.append(root);
    mountRuntime(root, engine, { locale: "fr", contentLocale: "fr", events: engine.map.events });
    const title = root.querySelector(".tf-title") as HTMLElement;
    expect(title.hidden).toBe(true);
  });
});
