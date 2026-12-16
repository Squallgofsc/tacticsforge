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

describe("items and equipment", () => {
  it("adds the best weapon attack and best armor defense", () => {
    const engine = demoEngine();
    const roland = engine.unitById("sir-roland")!;
    expect(roland.items.map((s) => s.id)).toContain("lame-longue");
    expect(engine.effectiveAttack(roland)).toBe(12 + 2);
    expect(engine.effectiveDefense(roland)).toBe(8);
  });

  it("heals with a consumable and consumes a use, then removes the empty slot", () => {
    const engine = demoEngine();
    const roland = engine.unitById("sir-roland")!;
    roland.hp = 10;
    engine.useItem(roland.id, "potion");
    expect(roland.hp).toBe(20);
    expect(roland.items.find((s) => s.id === "potion")?.uses).toBe(1);
    engine.useItem(roland.id, "potion");
    expect(roland.hp).toBe(30);
    expect(roland.items.find((s) => s.id === "potion")).toBeUndefined();
  });

  it("giveItem creates the slot then stacks uses", () => {
    const engine = demoEngine();
    const brigand = engine.unitById("brigand-1")!;
    engine.giveItem(brigand.id, "potion", 1);
    expect(brigand.items.find((s) => s.id === "potion")?.uses).toBe(1);
    engine.giveItem(brigand.id, "potion", 2);
    expect(brigand.items.find((s) => s.id === "potion")?.uses).toBe(3);
  });
});

describe("skills", () => {
  it("strikes with the skill power bonus, once per battle", () => {
    const engine = demoEngine();
    const roland = engine.unitById("sir-roland")!;
    const brigand = engine.unitById("brigand-1")!;
    roland.x = brigand.x - 1;
    roland.y = brigand.y;
    const hpBefore = brigand.hp;
    engine.useSkill(roland.id, brigand.id);
    expect(brigand.hp).toBeLessThan(hpBefore);
    expect(roland.skillUsed).toBe(true);
    const hpAfter = brigand.hp;
    brigand.acted = false;
    engine.units.forEach((u) => (u.acted = false));
    roland.skillUsed = false;
    roland.skillUsed = true;
    engine.useSkill(roland.id, brigand.id);
    expect(brigand.hp).toBe(hpAfter);
  });

  it("heals the caster with a heal skill", () => {
    const engine = demoEngine();
    const roland = engine.unitById("sir-roland")!;
    roland.hp = 5;
    const cls = engine.classOf("archer");
    cls.skill = "premier-soin";
    const ela = engine.unitById("ela")!;
    ela.hp = 5;
    engine.useSkill(ela.id);
    expect(ela.hp).toBe(13);
    expect(ela.skillUsed).toBe(true);
  });
});

describe("promotion", () => {
  it("changes class, keeps hp ratio and happens once", () => {
    const engine = demoEngine();
    const roland = engine.unitById("sir-roland")!;
    roland.hp = 15;
    engine.promote(roland.id);
    expect(roland.classId).toBe("paladin");
    expect(roland.promoted).toBe(true);
    expect(roland.hp).toBe(20);
    engine.promote(roland.id);
    expect(roland.classId).toBe("paladin");
  });

  it("ignores promotion for classes without a promotion target", () => {
    const engine = demoEngine();
    const ela = engine.unitById("ela")!;
    engine.promote(ela.id);
    expect(ela.classId).toBe("archer");
  });
});
