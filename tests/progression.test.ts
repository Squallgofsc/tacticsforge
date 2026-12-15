import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import { GameEngine, LEVEL_CAP, XP_PER_HIT, XP_PER_KILL, XP_PER_LEVEL } from "../src/core/engine";
import { loadGame } from "../src/core/load";

function engineWith(random: () => number): GameEngine {
  const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw });
  return new GameEngine(game, maps, "chapter1", random);
}

function setupDuel(engine: GameEngine): void {
  const roland = engine.unitById("sir-roland")!;
  const brigand = engine.unitById("brigand-3")!;
  roland.x = brigand.x - 1;
  roland.y = brigand.y;
  return;
}

describe("experience and levels", () => {
  it("grants XP for a hit and for surviving a counter", () => {
    const engine = engineWith(() => 0);
    setupDuel(engine);
    engine.attack("sir-roland", "brigand-3");
    expect(engine.unitById("sir-roland")!.xp).toBe(XP_PER_HIT);
    expect(engine.unitById("brigand-3")!.xp).toBe(XP_PER_HIT);
  });

  it("grants the kill bonus on top of the hit XP", () => {
    const engine = engineWith(() => 0);
    setupDuel(engine);
    engine.unitById("brigand-3")!.hp = 9;
    engine.attack("sir-roland", "brigand-3");
    expect(engine.unitById("brigand-3")!.hp).toBe(0);
    expect(engine.unitById("sir-roland")!.xp).toBe(XP_PER_HIT + XP_PER_KILL);
    expect(engine.unitById("brigand-3")!.xp).toBe(0);
  });

  it("levels up at the XP threshold with all growth rolls succeeding", () => {
    const engine = engineWith(() => 0);
    setupDuel(engine);
    const roland = engine.unitById("sir-roland")!;
    roland.xp = XP_PER_LEVEL - 10;
    const attackBefore = engine.effectiveAttack(roland);
    const maxHpBefore = engine.maxHpOf(roland);
    const defenseBefore = engine.effectiveDefense(roland);
    engine.attack("sir-roland", "brigand-3");
    expect(roland.level).toBe(2);
    expect(roland.xp).toBe(0);
    expect(engine.effectiveAttack(roland)).toBe(attackBefore + 1);
    expect(engine.maxHpOf(roland)).toBe(maxHpBefore + 1);
    expect(engine.effectiveDefense(roland)).toBe(defenseBefore + 1);
    const levels = engine.drainLevels();
    expect(levels).toEqual([{ id: "sir-roland", from: 1, to: 2, gains: ["PV", "Attaque", "Défense"] }]);
    expect(engine.drainLevels()).toEqual([]);
  });

  it("guarantees +1 HP when every growth roll fails", () => {
    const engine = engineWith(() => 0.99);
    setupDuel(engine);
    const roland = engine.unitById("sir-roland")!;
    roland.xp = XP_PER_LEVEL - 10;
    engine.attack("sir-roland", "brigand-3");
    expect(roland.level).toBe(2);
    expect(roland.bonus).toEqual({ maxHp: 1, attack: 0, defense: 0 });
    expect(engine.drainLevels()[0].gains).toEqual(["PV"]);
  });

  it("stops at the level cap and resets XP to zero", () => {
    const engine = engineWith(() => 0);
    setupDuel(engine);
    const roland = engine.unitById("sir-roland")!;
    roland.level = LEVEL_CAP;
    roland.xp = 99;
    engine.attack("sir-roland", "brigand-3");
    expect(roland.level).toBe(LEVEL_CAP);
    expect(roland.xp).toBe(0);
    expect(engine.drainLevels()).toEqual([]);
  });

  it("awards hit XP to an attacker later killed by the counter", () => {
    const engine = engineWith(() => 0);
    setupDuel(engine);
    const roland = engine.unitById("sir-roland")!;
    roland.hp = 1;
    engine.attack("sir-roland", "brigand-3");
    expect(roland.hp).toBe(0);
    expect(roland.xp).toBe(XP_PER_HIT);
  });
});

describe("move cancellation", () => {
  it("restores the origin position and keeps the selection", () => {
    const engine = engineWith(() => 0);
    const roland = engine.unitById("sir-roland")!;
    engine.selectUnit("sir-roland");
    expect(engine.moveTo(3, 6)).toBe(true);
    expect(roland.x).toBe(3);
    expect(roland.y).toBe(6);
    expect(engine.pendingMoveOrigin).toEqual({ unitId: "sir-roland", x: 2, y: 6 });
    expect(engine.undoMove()).toBe(true);
    expect(roland.x).toBe(2);
    expect(roland.y).toBe(6);
    expect(engine.pendingMoveOrigin).toBeNull();
    expect(engine.selectedUnit?.id).toBe("sir-roland");
  });

  it("cannot undo once the action is resolved", () => {
    const engine = engineWith(() => 0);
    engine.selectUnit("sir-roland");
    engine.moveTo(3, 6);
    setupDuel(engine);
    engine.attack("sir-roland", "brigand-3");
    expect(engine.pendingMoveOrigin).toBeNull();
    expect(engine.undoMove()).toBe(false);
  });
});

describe("progression save round-trip", () => {
  it("exports and imports level, xp and bonus", () => {
    const engine = engineWith(() => 0);
    const roland = engine.unitById("sir-roland")!;
    roland.level = 5;
    roland.xp = 45;
    roland.bonus = { maxHp: 2, attack: 1, defense: 1 };
    const saved = engine.exportState();

    const fresh = engineWith(() => 0);
    fresh.importState(saved);
    const restored = fresh.unitById("sir-roland")!;
    expect(restored.level).toBe(5);
    expect(restored.xp).toBe(45);
    expect(restored.bonus).toEqual({ maxHp: 2, attack: 1, defense: 1 });
    expect(fresh.effectiveAttack(restored)).toBe(12 + 2 + 1);
    expect(fresh.maxHpOf(restored)).toBe(30 + 2);
  });

  it("defaults level, xp and bonus for legacy saves", () => {
    const engine = engineWith(() => 0);
    const saved = engine.exportState();
    for (const list of Object.values(saved.battles)) {
      for (const unit of list) {
        delete unit.level;
        delete unit.xp;
        delete unit.bonus;
      }
    }
    engine.importState(saved);
    const roland = engine.unitById("sir-roland")!;
    expect(roland.level).toBe(1);
    expect(roland.xp).toBe(0);
    expect(roland.bonus).toEqual({ maxHp: 0, attack: 0, defense: 0 });
  });
});
