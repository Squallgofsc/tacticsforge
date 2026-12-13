import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import { ValidationError, loadGame } from "../src/core/load";

describe("loadGame", () => {
  it("loads the demo project", () => {
    const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw });
    expect(game.title).toBe("La Vallée de Fer");
    expect(game.terrain).toHaveLength(4);
    expect(game.classes).toHaveLength(4);
    expect(maps).toHaveLength(1);
    expect(maps[0].units).toHaveLength(5);
  });

  it("bundles default assets in the demo project", () => {
    const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw });
    for (const terrain of game.terrain) {
      expect(terrain.sprite).toMatch(/^assets\/sprites\/terrain\//);
    }
    for (const cls of game.classes) {
      expect(cls.sprite).toBe(`assets/sprites/classes/${cls.id}.png`);
    }
    expect(Object.keys(game.sounds ?? {})).toHaveLength(12);
    for (const soundPath of Object.values(game.sounds ?? {})) {
      expect(soundPath).toMatch(/^assets\/sfx\//);
    }
    expect(maps[0].music).toBe("assets/music/theme.ogg");
  });

  it("rejects an unknown key with a suggestion", () => {
    const broken = JSON.parse(JSON.stringify(mapRaw));
    broken.units[0].clsss = "knight";
    expect(() => loadGame(gameRaw, { chapter1: broken })).toThrowError(ValidationError);
    expect(() => loadGame(gameRaw, { chapter1: broken })).toThrowError(/did you mean "class"/);
  });

  it("rejects a unit referencing an unknown class", () => {
    const broken = JSON.parse(JSON.stringify(mapRaw));
    broken.units[0].class = "dragon";
    expect(() => loadGame(gameRaw, { chapter1: broken })).toThrowError(/unknown class "dragon"/);
  });

  it("rejects a row of the wrong length", () => {
    const broken = JSON.parse(JSON.stringify(mapRaw));
    broken.rows[0] = "w";
    expect(() => loadGame(gameRaw, { chapter1: broken })).toThrowError(/exactly 12 character/);
  });

  it("rejects a unit outside the map bounds", () => {
    const broken = JSON.parse(JSON.stringify(mapRaw));
    broken.units[0].x = 99;
    expect(() => loadGame(gameRaw, { chapter1: broken })).toThrowError(ValidationError);
  });
});
