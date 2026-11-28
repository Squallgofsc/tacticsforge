import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import { ValidationError, loadGame } from "../src/core/load";

describe("loadGame", () => {
  it("loads the demo project", () => {
    const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw });
    expect(game.title).toBe("La Vallée de Fer");
    expect(game.terrain).toHaveLength(4);
    expect(game.classes).toHaveLength(3);
    expect(maps).toHaveLength(1);
    expect(maps[0].units).toHaveLength(5);
  });

  it("rejects an unknown key with a suggestion", () => {
    const broken = JSON.parse(JSON.stringify(mapRaw));
    broken.units[0].clsss = "knight";
    expect(() => loadGame(gameRaw, { chapter1: broken })).toThrowError(ValidationError);
    expect(() => loadGame(gameRaw, { chapter1: broken })).toThrowError(/did you mean "class"/);
  });

  it("rejects a unit referencing an unknown class", () => {
    const broken = JSON.parse(JSON.stringify(mapRaw));
    broken.units[0].class = "paladin";
    expect(() => loadGame(gameRaw, { chapter1: broken })).toThrowError(/unknown class "paladin"/);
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
