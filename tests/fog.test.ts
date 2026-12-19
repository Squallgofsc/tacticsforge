import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "../src/core/engine";
import { loadGame } from "../src/core/load";

function makeEngine(): GameEngine {
  const { game, maps } = loadGame(JSON.parse(JSON.stringify(gameRaw)), {
    chapter1: JSON.parse(JSON.stringify(mapRaw)),
    chapter2: JSON.parse(JSON.stringify(mapRaw2)),
  });
  return new GameEngine(game, maps, "chapter1");
}

describe("fog of war", () => {
  it("is disabled by default and shows every tile", () => {
    const engine = makeEngine();
    expect(engine.fog).toBe(false);
    expect(engine.isTileVisible(0, 0)).toBe(true);
    expect(engine.isTileVisible(11, 7)).toBe(true);
  });

  it("reveals tiles around player units only when enabled", () => {
    const engine = makeEngine();
    engine.setFog(true);
    expect(engine.fog).toBe(true);
    expect(engine.isTileVisible(2, 6)).toBe(true);
    expect(engine.isTileVisible(4, 6)).toBe(true);
    expect(engine.isTileVisible(9, 2)).toBe(false);
    expect(engine.isTileVisible(10, 7)).toBe(false);
  });

  it("reveals more terrain as a unit moves forward", () => {
    const engine = makeEngine();
    engine.setFog(true);
    engine.selectUnit("sir-roland");
    expect(engine.isTileVisible(9, 7)).toBe(false);
    expect(engine.moveTo(6, 6)).toBe(true);
    expect(engine.isTileVisible(9, 7)).toBe(true);
  });

  it("hides enemy positions on invisible tiles", () => {
    const engine = makeEngine();
    engine.setFog(true);
    const enemy = engine.unitById("brigand-1")!;
    expect(engine.isTileVisible(enemy.x, enemy.y)).toBe(false);
  });

  it("keeps the fog setting across chapter transitions", () => {
    const engine = makeEngine();
    engine.setFog(true);
    engine.state = "chapterComplete";
    expect(engine.advanceChapter()).toBe(true);
    expect(engine.fog).toBe(true);
    expect(engine.isTileVisible(9, 2)).toBe(false);
  });
});
