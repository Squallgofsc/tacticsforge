// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "../src/core/engine";
import { EventRunner, type EventUI } from "../src/core/events";
import { ValidationError, loadGame } from "../src/core/load";
import {
  configureLanguages,
  defaultText,
  getContentLanguages,
  getContentLocale,
  resolveText,
  setContentLocale,
} from "../src/core/localized";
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
  document.body.innerHTML = "";
});

function cloneGame() {
  return loadGame(JSON.parse(JSON.stringify(gameRaw)), {
    chapter1: JSON.parse(JSON.stringify(mapRaw)),
    chapter2: JSON.parse(JSON.stringify(mapRaw2)),
  });
}

function fakeUI(log: string[]): EventUI {
  return {
    showMessage: async (text) => {
      log.push(`message:${resolveText(text, "dialog")}`);
    },
    showChoice: async (text, options) => {
      log.push(`choice:${resolveText(text, "dialog")}`);
      log.push(options.map((option) => resolveText(option, "choice")).join("|"));
      return 0;
    },
  };
}

describe("localized game content", () => {
  it("configures the declared languages from game.json", () => {
    const { game } = cloneGame();
    expect(game.languages).toEqual(["fr", "en"]);
    expect(getContentLanguages()).toEqual(["fr", "en"]);
    expect(getContentLocale()).toBe("fr");
    expect(defaultText(game.title)).toBe("La Vallée de Fer");
  });

  it("resolves terrain, class and item names in the selected language", () => {
    const { game } = cloneGame();
    setContentLocale("en");
    expect(resolveText(game.title, "title")).toBe("The Iron Valley");
    expect(resolveText(game.terrain[0].name, "terrain")).toBe("Plain");
    expect(resolveText(game.classes[0].name, "class")).toBe("Knight");
    expect(resolveText(game.classes[4].name, "class")).toBe("Brigand Chief");
    expect(resolveText(game.items[0].name, "item")).toBe("Long Sword");
    expect(resolveText(game.skills[0].name, "skill")).toBe("Fury");
    setContentLocale("fr");
    expect(resolveText(game.terrain[0].name, "terrain")).toBe("Plaine");
  });

  it("accepts plain strings shared by every language", () => {
    const { game, maps } = cloneGame();
    expect(resolveText(maps[0].units[0].name, "unit")).toBe("Sir Roland");
    expect(game.terrain.map((terrain) => resolveText(terrain.name, "terrain"))).toContain("Rivière");
  });

  it("rejects invalid languages declarations", () => {
    const base = () => ({
      game: JSON.parse(JSON.stringify(gameRaw)),
      maps: {
        chapter1: JSON.parse(JSON.stringify(mapRaw)),
        chapter2: JSON.parse(JSON.stringify(mapRaw2)),
      },
    });
    const tooMany = base();
    tooMany.game.languages = ["fr", "en", "de", "es", "it", "pt"];
    expect(() => loadGame(tooMany.game, tooMany.maps)).toThrowError(ValidationError);
    expect(() => loadGame(tooMany.game, tooMany.maps)).toThrowError(/between 1 and 5/);

    const badCode = base();
    badCode.game.languages = ["frr"];
    expect(() => loadGame(badCode.game, badCode.maps)).toThrowError(/language code/);

    const duplicate = base();
    duplicate.game.languages = ["fr", "fr"];
    expect(() => loadGame(duplicate.game, duplicate.maps)).toThrowError(/must not repeat/);
  });

  it("rejects translations in undeclared languages or with empty values", () => {
    const broken = JSON.parse(JSON.stringify(gameRaw));
    broken.languages = ["fr", "en"];
    broken.terrain[0].name = { de: "Ebene" };
    const maps = {
      chapter1: JSON.parse(JSON.stringify(mapRaw)),
      chapter2: JSON.parse(JSON.stringify(mapRaw2)),
    };
    expect(() => loadGame(broken, maps)).toThrowError(/not a declared language/);

    const empty = JSON.parse(JSON.stringify(gameRaw));
    empty.languages = ["fr", "en"];
    empty.terrain[0].name = { fr: "", en: "Plain" };
    expect(() => loadGame(empty, maps)).toThrowError(/non-empty string/);
  });

  it("falls back to the default language and reports the missing translation once", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      configureLanguages(["fr", "en"]);
      setContentLocale("en");
      const value = { fr: "Bonjour" };
      expect(resolveText(value, "greeting")).toBe("Bonjour");
      expect(resolveText(value, "greeting")).toBe("Bonjour");
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(errorSpy.mock.calls[0][0]).toMatch(/missing translation "en" for greeting/);
      expect(defaultText(value)).toBe("Bonjour");
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("keeps choice variables in the default language while showing translated options", async () => {
    const { game, maps } = cloneGame();
    configureLanguages(["fr", "en"]);
    setContentLocale("en");
    const engine = new GameEngine(game, maps, "chapter1");
    const log: string[] = [];
    const runner = new EventRunner(engine, maps[0].events, fakeUI(log));
    await runner.fire({ kind: "mapStart" });
    expect(resolveText(runner.objective, "objective")).toBe("Defeat all the brigands");
    expect(log).toContain("choice:Ela: Do we take them head-on?");
    expect(log).toContain("Frontal assault|Cautious");
    expect(runner.variables["plan"]).toBe("Attaque frontale");
    setContentLocale("fr");
    expect(defaultText(runner.objective)).toBe("Vaincre tous les brigands");
  });

  it("cycles the content language from the runtime toolbar", async () => {
    const { game, maps } = cloneGame();
    const engine = new GameEngine(game, maps, "chapter1");
    const root = document.createElement("div");
    document.body.append(root);
    mountRuntime(root, engine, {
      events: maps[0].events,
      plugins: game.plugins,
      assetsBase: "games/demo/",
      locale: "fr",
      contentLocale: "fr",
    });
    expect(root.textContent).toContain("La Vallée de Fer");
    const langBtn = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "EN");
    expect(langBtn).toBeDefined();
    langBtn!.click();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(getContentLocale()).toBe("en");
    expect(root.textContent).toContain("The Iron Valley");
    expect(window.localStorage.getItem("tacticsforge-lang:la-vall-e-de-fer")).toBe("en");
    const back = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "FR");
    expect(back).toBeDefined();
    back!.click();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(getContentLocale()).toBe("fr");
    root.remove();
  });
});
