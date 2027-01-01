import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { ValidationError, loadGame } from "../src/core/load";
import { defaultText } from "../src/core/localized";

describe("loadGame", () => {
  it("loads the demo project", () => {
    const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
    expect(defaultText(game.title)).toBe("La Vallée de Fer");
    expect(game.terrain).toHaveLength(4);
    expect(game.classes).toHaveLength(6);
    expect(game.chapters).toEqual(["chapter1", "chapter2"]);
    expect(maps).toHaveLength(2);
    expect(maps[0].units).toHaveLength(6);
  });

  it("bundles default assets in the demo project", () => {
    const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
    for (const terrain of game.terrain) {
      expect(terrain.sprite).toMatch(/^assets\/sprites\/terrain\//);
    }
    for (const cls of game.classes) {
      if (cls.id === "chef") {
        expect(cls.sprite).toBe("assets/sprites/classes/chef.png");
        continue;
      }
      if (cls.id === "villageois") {
        expect(cls.sprite).toBe("assets/sprites/classes/villageois.png");
        continue;
      }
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
    expect(() => loadGame(gameRaw, { chapter1: broken, chapter2: mapRaw2 })).toThrowError(ValidationError);
    expect(() => loadGame(gameRaw, { chapter1: broken, chapter2: mapRaw2 })).toThrowError(/did you mean "class"/);
  });

  it("rejects a unit referencing an unknown class", () => {
    const broken = JSON.parse(JSON.stringify(mapRaw));
    broken.units[0].class = "dragon";
    expect(() => loadGame(gameRaw, { chapter1: broken, chapter2: mapRaw2 })).toThrowError(/unknown class "dragon"/);
  });

  it("rejects a row of the wrong length", () => {
    const broken = JSON.parse(JSON.stringify(mapRaw));
    broken.rows[0] = "w";
    expect(() => loadGame(gameRaw, { chapter1: broken, chapter2: mapRaw2 })).toThrowError(/exactly 12 character/);
  });

  it("rejects a unit outside the map bounds", () => {
    const broken = JSON.parse(JSON.stringify(mapRaw));
    broken.units[0].x = 99;
    expect(() => loadGame(gameRaw, { chapter1: broken, chapter2: mapRaw2 })).toThrowError(ValidationError);
  });

  it("rejects a chapters entry that is not a known map", () => {
    const broken = JSON.parse(JSON.stringify(gameRaw));
    broken.chapters = ["chapter1", "chapter9"];
    expect(() => loadGame(broken, { chapter1: mapRaw, chapter2: mapRaw2 })).toThrowError(/unknown map "chapter9"/);
  });

  it("rejects duplicate chapters", () => {
    const broken = JSON.parse(JSON.stringify(gameRaw));
    broken.chapters = ["chapter1", "chapter1"];
    expect(() => loadGame(broken, { chapter1: mapRaw, chapter2: mapRaw2 })).toThrowError(/must not repeat a map/);
  });

  it("rejects missing map content", () => {
    expect(() => loadGame(gameRaw, { chapter1: mapRaw })).toThrowError(/missing content for map "chapter2"/);
  });

  it("parses boss win conditions", () => {
    const { maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
    expect(maps[0].winCondition).toBeUndefined();
    expect(maps[1].winCondition).toEqual({ kind: "boss", unit: "chef-brigand" });
  });
});
