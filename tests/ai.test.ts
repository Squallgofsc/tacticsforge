import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "../src/core/engine";
import { loadGame } from "../src/core/load";

function demoEngine(): GameEngine {
  const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
  return new GameEngine(game, maps, "chapter1");
}

function soloBrigandEngine(): GameEngine {
  const engine = demoEngine();
  for (const id of ["brigand-2", "brigand-3"]) {
    engine.unitById(id)!.hp = 0;
  }
  return engine;
}

describe("enemy AI", () => {
  it("prefers a lethal attack on a weakened unit over a risky attack", () => {
    const engine = soloBrigandEngine();
    const brigand = engine.unitById("brigand-1")!;
    const ela = engine.unitById("ela")!;
    const roland = engine.unitById("sir-roland")!;
    brigand.x = 5;
    brigand.y = 5;
    ela.x = 6;
    ela.y = 5;
    ela.hp = 1;
    roland.x = 7;
    roland.y = 5;
    engine.endTurn();
    expect(ela.hp).toBe(0);
    expect(brigand.hp).toBe(26);
    expect(roland.hp).toBe(30);
  });

  it("avoids a counterattack that would kill it and hits the safe target instead", () => {
    const engine = soloBrigandEngine();
    const brigand = engine.unitById("brigand-1")!;
    const ela = engine.unitById("ela")!;
    const roland = engine.unitById("sir-roland")!;
    brigand.x = 5;
    brigand.y = 5;
    brigand.hp = 5;
    ela.x = 6;
    ela.y = 5;
    roland.x = 7;
    roland.y = 5;
    engine.endTurn();
    expect(brigand.hp).toBe(5);
    expect(ela.hp).toBe(16);
  });

  it("chooses defensive terrain when several attack positions are equivalent", () => {
    const engine = soloBrigandEngine();
    const brigand = engine.unitById("brigand-1")!;
    const roland = engine.unitById("sir-roland")!;
    engine.unitById("ela")!.hp = 0;
    brigand.x = 6;
    brigand.y = 4;
    roland.x = 6;
    roland.y = 2;
    engine.endTurn();
    expect(brigand.x).toBe(5);
    expect(brigand.y).toBe(2);
    expect(engine.terrainOf(5, 2).defenseBonus).toBeGreaterThan(0);
  });

  it("approaches the nearest player when no target is in range and records moves", () => {
    const engine = demoEngine();
    engine.endTurn();
    const moves = engine.drainMoves();
    expect(moves.length).toBeGreaterThan(0);
    expect(engine.drainHits()).toEqual([]);
    for (const move of moves) {
      expect(move.fromX !== move.toX || move.fromY !== move.toY).toBe(true);
    }
    expect(engine.drainMoves()).toEqual([]);
  });

  it("records hits for both sides when a counter happens", () => {
    const engine = soloBrigandEngine();
    const brigand = engine.unitById("brigand-1")!;
    const roland = engine.unitById("sir-roland")!;
    engine.unitById("ela")!.hp = 0;
    brigand.x = 3;
    brigand.y = 6;
    roland.x = 4;
    roland.y = 6;
    engine.endTurn();
    const hits = engine.drainHits();
    expect(hits).toEqual([roland.id, brigand.id]);
    expect(engine.drainMoves()).toEqual([]);
  });
});
