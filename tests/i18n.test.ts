// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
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
  window.localStorage.clear();
  document.body.innerHTML = "";
});

function mount(locale?: "fr" | "en", strings?: Record<string, Record<string, string>>) {
  const { game, maps } = loadGame(JSON.parse(JSON.stringify(gameRaw)), {
    chapter1: JSON.parse(JSON.stringify(mapRaw)),
    chapter2: JSON.parse(JSON.stringify(mapRaw2)),
  });
  if (strings) game.strings = strings;
  const engine = new GameEngine(game, maps, "chapter1");
  const root = document.createElement("div");
  document.body.append(root);
  let localeChanges = 0;
  const handle = mountRuntime(root, engine, {
    events: maps[0].events,
    plugins: game.plugins,
    locale,
    contentLocale: locale,
    onLocaleChange: () => {
      localeChanges += 1;
    },
  });
  const button = (label: string): HTMLButtonElement | undefined =>
    Array.from(root.querySelectorAll("button")).find((b) => b.textContent === label);
  return { root, engine, handle, button, getLocaleChanges: () => localeChanges };
}

describe("runtime i18n", () => {
  it("renders French UI strings when the locale is fr", () => {
    const { root } = mount("fr");
    expect(root.textContent).toContain("Fin du tour");
    expect(root.textContent).toContain("Sélectionnez une unité");
    expect(root.textContent).not.toContain("Cliquez une unité bleue");
  });

  it("renders English UI strings when the locale is en", () => {
    const { root } = mount("en");
    expect(root.textContent).toContain("End turn");
    expect(root.textContent).toContain("Select a unit");
    expect(root.textContent).not.toContain("Fin du tour");
  });

  it("switches locale with the toolbar button and persists it", () => {
    const { button, getLocaleChanges } = mount("fr");
    const langBtn = button("EN");
    expect(langBtn).toBeDefined();
    langBtn!.click();
    expect(getLocaleChanges()).toBe(1);
    expect(window.localStorage.getItem("tacticsforge-locale")).toBe("en");
    expect(button("FR")).toBeDefined();
    const { root: root2 } = mount();
    expect(root2.textContent).toContain("End turn");
    root2.remove();
  });

  it("applies game string overrides on top of the built-in dictionary", () => {
    const { root } = mount("en", { en: { "btn.endTurn": "Finish round" } });
    expect(root.textContent).toContain("Finish round");
    expect(root.textContent).toContain("Select a unit");
  });

  it("applies French game string overrides", () => {
    const { root } = mount("fr", { fr: { "status.select": "Choisissez un héros" } });
    expect(root.textContent).toContain("Choisissez un héros");
  });
});
