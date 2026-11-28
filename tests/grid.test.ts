import { describe, expect, it } from "vitest";
import { manhattan, reachableTiles } from "../src/core/grid";

function gridCosts(rows: string[], legend: Record<string, number>) {
  return (x: number, y: number) => {
    const row = rows[y];
    if (!row || row[x] === undefined) return 0;
    return legend[row[x]] ?? 0;
  };
}

describe("reachableTiles", () => {
  it("accumulates terrain costs and respects the movement budget", () => {
    const costs = gridCosts([".....", ".fff.", "....."], { ".": 1, f: 2 });
    const reach = reachableTiles(2, 0, 3, costs, () => false);
    expect(reach.get("2,1")).toBe(2);
    expect(reach.get("2,2")).toBe(3);
    expect(reach.get("4,0")).toBe(2);
    const tight = reachableTiles(2, 0, 2, costs, () => false);
    expect(tight.has("2,1")).toBe(true);
    expect(tight.has("2,2")).toBe(false);
  });

  it("blocks impassable terrain but allows going around it", () => {
    const costs = gridCosts([".w.", ".w.", ".w."], { ".": 1, w: 0 });
    const reach = reachableTiles(0, 0, 9, costs, () => false);
    expect(reach.has("1,0")).toBe(false);
    expect(reach.has("1,1")).toBe(false);
    expect(reach.has("2,0")).toBe(false);
    expect(reach.has("2,2")).toBe(false);
    expect(reach.has("0,1")).toBe(true);
    expect(reach.has("0,2")).toBe(true);
  });

  it("cannot enter an occupied tile but can route around it", () => {
    const costs = gridCosts(["...", "...", "..."], { ".": 1 });
    const reach = reachableTiles(1, 0, 4, costs, (x, y) => x === 1 && y === 1);
    expect(reach.has("1,1")).toBe(false);
    expect(reach.has("0,1")).toBe(true);
    expect(reach.has("1,2")).toBe(true);
  });

  it("computes manhattan distance", () => {
    expect(manhattan({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(7);
  });
});
