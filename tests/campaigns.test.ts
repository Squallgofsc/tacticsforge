import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "../src/core/engine";
import { EventRunner, type EventUI } from "../src/core/events";
import { loadGame } from "../src/core/load";
import { defaultText } from "../src/core/localized";
import type { MapEvent } from "../src/core/types";

function fakeUI(log: string[]): EventUI {
  return {
    showMessage: async (text: string) => {
      log.push(`message:${text}`);
    },
    showChoice: async (text: string) => {
      log.push(`choice:${text}`);
      return 0;
    },
  };
}

function engineWith(random: () => number = Math.random): GameEngine {
  const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
  return new GameEngine(game, maps, "chapter1", random);
}

function setupKill(engine: GameEngine, killerId: string, targetId: string): void {
  const killer = engine.unitById(killerId)!;
  const target = engine.unitById(targetId)!;
  killer.x = target.x - 1;
  killer.y = target.y;
  target.hp = 1;
  engine.attack(killerId, targetId);
}

describe("campaigns", () => {
  it("enters chapterComplete after routing chapter 1 and advances to chapter 2", () => {
    const engine = engineWith();
    setupKill(engine, "sir-roland", "brigand-1");
    setupKill(engine, "sir-roland", "brigand-2");
    expect(engine.state).toBe("playerPhase");
    setupKill(engine, "sir-roland", "brigand-3");
    expect(engine.state).toBe("chapterComplete");
    expect(engine.nextChapterId).toBe("chapter2");
    expect(engine.advanceChapter()).toBe(true);
    expect(engine.currentMapId).toBe("chapter2");
    expect(engine.state).toBe("playerPhase");
    expect(engine.turnCount).toBe(1);
    expect(engine.unitById("brigand-4")).toBeDefined();
    expect(engine.unitById("chef-brigand")).toBeDefined();
  });

  it("carries survivor stats, xp and items into the next chapter", () => {
    const engine = engineWith(() => 0);
    setupKill(engine, "sir-roland", "brigand-1");
    setupKill(engine, "sir-roland", "brigand-2");
    setupKill(engine, "sir-roland", "brigand-3");
    const roland = engine.unitById("sir-roland")!;
    const carriedHp = roland.hp;
    expect(roland.xp).toBeGreaterThan(0);
    engine.advanceChapter();
    const carried = engine.unitById("sir-roland")!;
    expect(carried.level).toBe(roland.level);
    expect(carried.xp).toBe(roland.xp);
    expect(carried.bonus).toEqual(roland.bonus);
    expect(carried.promoted).toBe(roland.promoted);
    expect(carried.hp).toBe(Math.min(carriedHp, engine.maxHpOf(carried)));
    expect(carried.items.some((slot) => slot.id === "potion")).toBe(true);
    expect(carried.acted).toBe(false);
    expect(carried.moved).toBe(false);
  });

  it("removes dead players from the next chapter", () => {
    const engine = engineWith();
    engine.unitById("ela")!.hp = 0;
    setupKill(engine, "sir-roland", "brigand-1");
    setupKill(engine, "sir-roland", "brigand-2");
    setupKill(engine, "sir-roland", "brigand-3");
    engine.advanceChapter();
    expect(engine.unitById("ela")).toBeUndefined();
    expect(engine.unitById("sir-roland")).toBeDefined();
  });

  it("requires the boss to fall in chapter 2 before victory", () => {
    const engine = engineWith();
    engine.importState({ ...engine.exportState(), currentMapId: "chapter2" });
    setupKill(engine, "sir-roland", "brigand-4");
    setupKill(engine, "sir-roland", "brigand-5");
    expect(engine.state).toBe("playerPhase");
    setupKill(engine, "sir-roland", "chef-brigand");
    expect(engine.state).toBe("victory");
    expect(engine.nextChapterId).toBeNull();
    expect(engine.advanceChapter()).toBe(false);
  });

  it("goes straight to victory without a chapters list", () => {
    const raw = JSON.parse(JSON.stringify(gameRaw)) as Partial<typeof gameRaw>;
    delete raw.chapters;
    const { game, maps } = loadGame(raw, { chapter1: mapRaw, chapter2: mapRaw2 });
    const engine = new GameEngine(game, maps, "chapter1");
    setupKill(engine, "sir-roland", "brigand-1");
    setupKill(engine, "sir-roland", "brigand-2");
    setupKill(engine, "sir-roland", "brigand-3");
    expect(engine.state).toBe("victory");
    expect(engine.nextChapterId).toBeNull();
  });

  it("supports the nextChapter event command", async () => {
    const engine = engineWith();
    const log: string[] = [];
    const events: MapEvent[] = [
      {
        id: "skip",
        trigger: { kind: "mapStart" },
        commands: [{ type: "nextChapter" }],
      },
    ];
    const runner = new EventRunner(engine, events, fakeUI(log));
    await runner.fire({ kind: "mapStart" });
    expect(engine.state).toBe("chapterComplete");
    expect(engine.advanceChapter()).toBe(true);
    expect(engine.currentMapId).toBe("chapter2");
  });

  it("resets fired events and objective but keeps variables on loadEvents", async () => {
    const engine = engineWith();
    const log: string[] = [];
    const runner = new EventRunner(engine, mapRaw.events as MapEvent[], fakeUI(log));
    await runner.fire({ kind: "mapStart" });
    expect(runner.variables["plan"]).toBe("Attaque frontale");
    expect(defaultText(runner.objective)).toBe("Vaincre tous les brigands");
    const firedBefore = runner.exportState().firedEvents.length;
    expect(firedBefore).toBeGreaterThan(0);
    runner.loadEvents((mapRaw2.events as MapEvent[]).slice(0, 1));
    expect(runner.exportState().firedEvents).toEqual([]);
    expect(runner.objective).toBe("");
    expect(runner.variables["plan"]).toBe("Attaque frontale");
    await runner.fire({ kind: "mapStart" });
    expect(defaultText(runner.objective)).toBe("Vaincre le chef brigand");
  });
});
