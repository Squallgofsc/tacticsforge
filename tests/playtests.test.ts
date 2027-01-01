import { describe, expect, it } from "vitest";
import { GameEngine } from "../src/core/engine";
import { loadGame } from "../src/core/load";

const terrain = [{ id: "plain", name: "Plaine", color: "#7ec850", moveCost: 1, defenseBonus: 0 }];

const classes = [
  { id: "hero", name: "Héros", color: "#2f6fd0", maxHp: 20, attack: 10, defense: 5, moveRange: 3, minRange: 1, maxRange: 1 },
  { id: "mob", name: "Monstre", color: "#c0392b", maxHp: 15, attack: 8, defense: 2, moveRange: 3, minRange: 1, maxRange: 1 },
];

function buildEngine(units: Array<Record<string, unknown>>): GameEngine {
  const map = {
    name: "Carte",
    width: 8,
    height: 6,
    rows: ["........", "........", "........", "........", "........", "........"],
    units,
    events: [],
  };
  const gameRaw = {
    title: "Test",
    formatVersion: 1,
    terrainLegend: { ".": "plain" },
    terrain,
    classes,
    items: [],
    skills: [],
    sounds: {},
    maps: { m1: "m1.json" },
  };
  const { game, maps } = loadGame(gameRaw, { m1: map });
  return new GameEngine(game, maps);
}

describe("movement through allied units", () => {
  it("lets a unit walk through an ally but not stop on the ally's tile", () => {
    const engine = buildEngine([
      { id: "p1", name: "Héros", class: "hero", side: "player", x: 2, y: 3 },
      { id: "p2", name: "Éclaireur", class: "hero", side: "player", x: 3, y: 3 },
      { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 7, y: 0 },
    ]);
    engine.selectUnit("p1");
    expect(engine.canMoveTo(3, 3)).toBe(false);
    expect(engine.reachable.has("4,3")).toBe(true);
    expect(engine.moveTo(4, 3)).toBe(true);
    expect(engine.moveTo(3, 3)).toBe(false);
  });

  it("still blocks the path through an enemy unit", () => {
    const engine = buildEngine([
      { id: "p1", name: "Héros", class: "hero", side: "player", x: 2, y: 3 },
      { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 2, y: 4 },
      { id: "e2", name: "Monstre", class: "mob", side: "enemy", x: 7, y: 0 },
    ]);
    engine.selectUnit("p1");
    expect(engine.reachable.has("2,5")).toBe(false);
    expect(engine.moveTo(2, 4)).toBe(false);
  });

  it("lets enemy units walk through their own allies", () => {
    const engine = buildEngine([
      { id: "p1", name: "Héros", class: "hero", side: "player", x: 7, y: 5 },
      { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 2, y: 3 },
      { id: "e2", name: "Monstre", class: "mob", side: "enemy", x: 3, y: 3 },
    ]);
    engine.selectUnit("p1");
    engine.clearSelection();
    engine.endTurn();
    expect(engine.unitById("e1")!.x).not.toBe(2);
  });
});

describe("map XP entries", () => {
  it("only lists living player units", () => {
    const engine = buildEngine([
      { id: "p1", name: "Héros", class: "hero", side: "player", x: 2, y: 3 },
      { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 4, y: 3 },
      { id: "e2", name: "Monstre", class: "mob", side: "enemy", x: 4, y: 2 },
    ]);
    const p1 = engine.unitById("p1")!;
    const e1 = engine.unitById("e1")!;
    e1.hp = 1;
    p1.x = 3;
    p1.y = 3;
    engine.attack("p1", "e1");
    expect(e1.hp).toBeLessThanOrEqual(0);
    const entries = engine.mapXpEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].id).toBe("p1");
    expect(entries[0].amount).toBeGreaterThan(0);
    p1.hp = 1;
    const e2 = engine.unitById("e2")!;
    e2.x = 3;
    e2.y = 2;
    engine.attack("e2", "p1");
    expect(p1.hp).toBeLessThanOrEqual(0);
    expect(engine.mapXpEntries()).toEqual([]);
  });
});
