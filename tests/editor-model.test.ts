import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { loadGame } from "../src/core/load";
import type { GameDef, MapDef } from "../src/core/types";
import {
  classInUse,
  deleteClass,
  deleteItem,
  deleteSkill,
  deleteTerrain,
  freeLegendChar,
  freeMapId,
  itemUsage,
  newCommand,
  newMapDraft,
  reorderChapters,
  chaptersWithout,
  withChapters,
  withoutMap,
  paintTile,
  placeUnit,
  removeUnit,
  resizeMap,
  skillUsage,
  terrainUsage,
  unitAt,
  upsertClass,
  upsertItem,
  upsertTerrain,
} from "../src/editor/model";

function mapFile(map: MapDef): unknown {
  return JSON.parse(JSON.stringify({ ...map, id: undefined }));
}

function project(): { game: GameDef; maps: MapDef[] } {
  return loadGame(JSON.parse(JSON.stringify(gameRaw)), { chapter1: JSON.parse(JSON.stringify(mapRaw)), chapter2: JSON.parse(JSON.stringify(mapRaw2)) });
}

describe("editor model", () => {
  it("round-trips a validated project through loadGame", () => {
    const { game, maps } = project();
    const { game: loaded, maps: loadedMaps } = loadGame(
      JSON.parse(JSON.stringify(game)),
      Object.fromEntries(maps.map((m) => [m.id, mapFile(m)])),
    );
    expect(loaded.title).toStrictEqual(game.title);
    expect(loadedMaps[0].units).toHaveLength(6);
  });

  it("upserts classes and refuses deletion of a class in use", () => {
    const { game, maps } = project();
    expect(classInUse(game, maps, "knight")).toBe('chapter1 : unité "sir-roland"');
    const updated = upsertClass(game, { ...game.classes[0], maxHp: 40 });
    expect(updated.classes[0].maxHp).toBe(40);
    expect(game.classes[0].maxHp).toBe(30);
    expect(() =>
      loadGame(JSON.parse(JSON.stringify(deleteClass(updated, "knight"))), { chapter1: mapFile(maps[0]), chapter2: mapFile(maps[1]) }),
    ).toThrowError(/unknown class/);
    expect(classInUse(game, maps, "nonexistent")).toBeNull();
  });

  it("upserts items and skills, guards deletion while referenced", () => {
    const { game, maps } = project();
    expect(itemUsage(game, maps, "lame-longue")).toBe('classe "knight"');
    expect(itemUsage(game, maps, "potion")).toBe('chapter1 : unité "sir-roland"');
    const withArmor = upsertItem(game, { id: "armure-cuir", name: "Armure renforcée", kind: "armor", defense: 3 });
    expect(withArmor.items.find((i) => i.id === "armure-cuir")?.defense).toBe(3);
    expect(game.items.find((i) => i.id === "armure-cuir")?.defense).toBe(2);
    const withoutArmor = deleteItem(withArmor, "armure-cuir");
    expect(withoutArmor.items.find((i) => i.id === "armure-cuir")).toBeUndefined();
    expect(skillUsage(game, maps, "fureur")).toBe('classe "knight"');
    expect(skillUsage(game, maps, "premier-soin")).toBeNull();
    const withoutSkill = deleteSkill(game, "premier-soin");
    expect(withoutSkill.skills.find((s) => s.id === "premier-soin")).toBeUndefined();
  });

  it("adds terrain with a free legend character and refuses deletion while painted", () => {
    const { game, maps } = project();
    expect(freeLegendChar(game)).toBe("a");
    const added = upsertTerrain(game, { id: "road", name: "Route", color: "#cccccc", moveCost: 1, defenseBonus: 0 });
    expect(added.terrainLegend["a"]).toBe("road");
    expect(terrainUsage(added, maps, "road")).toBeNull();
    expect(terrainUsage(added, maps, "forest")).toBe("chapter1 : carte");
    const cleaned = deleteTerrain(added, "road");
    expect("a" in cleaned.terrainLegend).toBe(false);
    expect(cleaned.terrain).toHaveLength(4);
  });

  it("paints tiles immutably", () => {
    const { maps } = project();
    const painted = paintTile(maps[0], "m", 5, 0);
    expect(painted.rows[0][5]).toBe("m");
    expect(painted.rows[0][4]).toBe(".");
    expect(maps[0].rows[0][5]).toBe(".");
  });

  it("places, replaces and removes units by position", () => {
    const { maps } = project();
    const placed = placeUnit(maps[0], { id: "u1", name: "U", class: "knight", side: "player", x: 5, y: 5 });
    expect(unitAt(placed, 5, 5)?.id).toBe("u1");
    const replaced = placeUnit(placed, { id: "u2", name: "V", class: "archer", side: "enemy", x: 5, y: 5 });
    expect(unitAt(replaced, 5, 5)?.id).toBe("u2");
    expect(replaced.units.find((u) => u.id === "u1")).toBeUndefined();
    const removed = removeUnit(replaced, 5, 5);
    expect(unitAt(removed, 5, 5)).toBeUndefined();
  });

  it("resizes the map, filling new cells and dropping out-of-bounds units", () => {
    const { maps } = project();
    const grown = resizeMap(maps[0], 14, 9, "m");
    expect(grown.width).toBe(14);
    expect(grown.height).toBe(9);
    expect(grown.rows[8]).toBe("mmmmmmmmmmmmmm");
    expect(grown.rows[0].length).toBe(14);
    expect(grown.units.every((u) => u.x < 14 && u.y < 9)).toBe(true);
    const shrunk = resizeMap(maps[0], 4, 2, ".");
    expect(shrunk.units).toHaveLength(0);
  });
});

describe("campaign editing helpers", () => {
  it("creates default commands for every visual type", () => {
    expect(newCommand("message")).toEqual({ type: "message", text: "Nouveau message" });
    expect(newCommand("if")).toEqual({
      type: "if",
      condition: { variable: "choix", op: "equals", value: "Option 1" },
      then: [{ type: "message", text: "Branche alors" }],
    });
    expect(newCommand("nextChapter")).toEqual({ type: "nextChapter" });
    expect(newCommand("custom")).toEqual({ type: "custom", customType: "monType", args: {} });
  });

  it("drafts an empty map with the requested size", () => {
    const draft = newMapDraft("carte-9", "Test", 5, 3, ".");
    expect(draft.id).toBe("carte-9");
    expect(draft.rows).toEqual([".....", ".....", "....."]);
    expect(draft.units).toEqual([]);
    expect(draft.events).toEqual([]);
  });

  it("removes a map from maps and chapters, refusing the last map", () => {
    const { game, maps } = project();
    const removed = withoutMap(game, maps, "chapter2");
    expect(removed?.maps.map((m) => m.id)).toEqual(["chapter1"]);
    expect(removed?.game.chapters).toEqual(["chapter1"]);
    expect(withoutMap(game, [maps[0]], "chapter1")).toBeNull();
  });

  it("reorders chapters and drops chapters safely", () => {
    const { game } = project();
    const swapped = reorderChapters(game, 0, 1);
    expect(swapped.chapters).toEqual(["chapter2", "chapter1"]);
    expect(reorderChapters(game, 5, 0).chapters).toEqual(game.chapters);
    expect(chaptersWithout(game, "chapter1").chapters).toEqual(["chapter2"]);
    const cleared = { ...game, chapters: ["chapter1"] };
    expect(chaptersWithout(cleared, "chapter1").chapters).toBeUndefined();
    expect(withChapters(game, ["chapter2", "chapter1"]).chapters).toEqual(["chapter2", "chapter1"]);
  });

  it("finds free map ids", () => {
    const { maps } = project();
    expect(freeMapId(maps)).toBe("carte-3");
  });
});
