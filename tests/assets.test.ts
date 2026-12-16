import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "../src/core/engine";
import { EventRunner, loadEvents, type EventUI } from "../src/core/events";
import { loadGame } from "../src/core/load";

function fakeUI(log: string[]): EventUI {
  return {
    showMessage: async (text: string, portrait?: string) => {
      log.push(`message:${text}|portrait:${portrait ?? "none"}`);
    },
    showChoice: async (text: string, _options: string[], portrait?: string) => {
      log.push(`choice:${text}|portrait:${portrait ?? "none"}`);
      return 0;
    },
  };
}

function gameWithAssets() {
  const raw = JSON.parse(JSON.stringify(gameRaw));
  raw.classes[0].sprite = "assets/sprites/classes/knight.png";
  raw.classes[0].portrait = "assets/sprites/portraits/sir-roland.png";
  raw.terrain[0].sprite = "assets/sprites/terrain/plain.png";
  raw.sounds = { select: "assets/sfx/select.ogg", victory: "assets/music/victory.ogg" };
  const map = JSON.parse(JSON.stringify(mapRaw));
  map.music = "assets/music/map-theme.ogg";
  return loadGame(raw, { chapter1: map, chapter2: mapRaw2 });
}

describe("asset fields", () => {
  it("loads sprites, portraits, sounds and map music", () => {
    const { game, maps } = gameWithAssets();
    expect(game.classes[0].sprite).toBe("assets/sprites/classes/knight.png");
    expect(game.classes[0].portrait).toBe("assets/sprites/portraits/sir-roland.png");
    expect(game.terrain[0].sprite).toBe("assets/sprites/terrain/plain.png");
    expect(game.sounds["select"]).toBe("assets/sfx/select.ogg");
    expect(maps[0].music).toBe("assets/music/map-theme.ogg");
  });

  it("falls back to procedural rendering when asset fields are absent", () => {
    const raw = JSON.parse(JSON.stringify(gameRaw));
    const rawMap = JSON.parse(JSON.stringify(mapRaw));
    delete raw.sounds;
    for (const terrain of raw.terrain) delete terrain.sprite;
    for (const cls of raw.classes) delete cls.sprite;
    delete rawMap.music;
    const { game, maps } = loadGame(raw, { chapter1: rawMap, chapter2: mapRaw2 });
    expect(game.sounds).toEqual({});
    expect(game.terrain.every((terrain) => terrain.sprite === undefined)).toBe(true);
    expect(game.classes.every((cls) => cls.sprite === undefined)).toBe(true);
    expect(maps[0].music).toBeUndefined();
  });

  it("rejects an unknown sound key", () => {
    const raw = JSON.parse(JSON.stringify(gameRaw));
    raw.sounds = { boom: "assets/sfx/boom.ogg" };
    expect(() => loadGame(raw, { chapter1: mapRaw, chapter2: mapRaw2 })).toThrowError(/not a known sound key/);
  });

  it("rejects a non-string sound path", () => {
    const raw = JSON.parse(JSON.stringify(gameRaw));
    raw.sounds = { select: 42 };
    expect(() => loadGame(raw, { chapter1: mapRaw, chapter2: mapRaw2 })).toThrowError(/must be a non-empty file path/);
  });

  it("rejects a message speaker referencing an unknown unit", () => {
    const unitIds = new Set(mapRaw.units.map((u) => u.id));
    const events = [{ id: "e", trigger: { kind: "mapStart" }, commands: [{ type: "message", text: "hi", speaker: "ghost" }] }];
    expect(() => loadEvents(events, "test", unitIds)).toThrowError(/unknown unit "ghost"/);
  });
});

describe("dialog portraits", () => {
  it("passes the class portrait of the speaking unit to the UI", async () => {
    const { game, maps } = gameWithAssets();
    const engine = new GameEngine(game, maps, "chapter1");
    const log: string[] = [];
    const events = loadEvents(
      [
        {
          id: "intro",
          trigger: { kind: "mapStart" },
          commands: [
            { type: "message", text: "En avant !", speaker: "sir-roland" },
            { type: "choice", text: "Le plan ?", options: ["A", "B"], variable: "plan", speaker: "ela" },
          ],
        },
      ],
      "test",
      new Set(engine.units.map((u) => u.id)),
    );
    const runner = new EventRunner(engine, events, fakeUI(log));
    await runner.fire({ kind: "mapStart" });
    expect(log[0]).toBe("message:En avant !|portrait:assets/sprites/portraits/sir-roland.png");
    expect(log[1]).toBe("choice:Le plan ?|portrait:assets/sprites/portraits/archer.png");
  });
});
