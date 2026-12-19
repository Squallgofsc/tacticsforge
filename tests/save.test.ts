import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "../src/core/engine";
import { EventRunner } from "../src/core/events";
import { loadGame } from "../src/core/load";
import { defaultText } from "../src/core/localized";
import { buildSaveFile, parseSaveFile } from "../src/core/save";
import type { MapEvent } from "../src/core/types";

function demoEngine(): GameEngine {
  const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
  return new GameEngine(game, maps, "chapter1");
}

function demoRunner(engine: GameEngine): EventRunner {
  const ui = {
    showMessage: () => Promise.resolve(),
    showChoice: () => Promise.resolve(0),
  };
  return new EventRunner(engine, [], ui);
}

describe("save and load", () => {
  it("round-trips unit state, turn, phase, variables and fired events", () => {
    const engine = demoEngine();
    const runner = demoRunner(engine);
    const roland = engine.unitById("sir-roland")!;
    roland.hp = 12;
    roland.x = 5;
    roland.y = 1;
    roland.acted = true;
    roland.xpTotal = 140;
    runner.variables["plan"] = "Prudent";
    runner.variables["tours"] = 3;
    runner.objective = "Vaincre tous les brigands";
    const save = buildSaveFile(defaultText(engine.game.title), engine.exportState(), runner.exportState());

    const fresh = demoEngine();
    const freshRunner = demoRunner(fresh);
    fresh.importState(save.engine);
    freshRunner.importState(save.events!);
    const restored = fresh.unitById("sir-roland")!;
    expect(restored.hp).toBe(12);
    expect(restored.x).toBe(5);
    expect(restored.y).toBe(1);
    expect(restored.acted).toBe(true);
    expect(restored.xpTotal).toBe(140);
    expect(fresh.turnCount).toBe(1);
    expect(freshRunner.variables["plan"]).toBe("Prudent");
    expect(freshRunner.objective).toBe("Vaincre tous les brigands");
  });

  it("keeps infinite weapon uses through a JSON round-trip", () => {
    const engine = demoEngine();
    const save = buildSaveFile(defaultText(engine.game.title), engine.exportState(), null);
    const parsed = parseSaveFile(JSON.parse(JSON.stringify(save)));
    const fresh = demoEngine();
    fresh.importState(parsed.engine);
    const roland = fresh.unitById("sir-roland")!;
    expect(roland.items.find((s) => s.id === "lame-longue")?.uses).toBe(Infinity);
  });

  it("restores a mid-turn state and lets the player finish the turn", () => {
    const engine = demoEngine();
    engine.selectUnit("sir-roland");
    engine.moveTo(4, 6);
    const save = buildSaveFile(defaultText(engine.game.title), engine.exportState(), null);
    const fresh = demoEngine();
    fresh.importState(save.engine);
    expect(fresh.unitById("sir-roland")!.x).toBe(4);
    fresh.endTurn();
    expect(fresh.state).toBe("playerPhase");
    expect(fresh.turnCount).toBe(2);
  });

  it("rejects a save with a wrong format, version or unit shape", () => {
    const engine = demoEngine();
    const save = buildSaveFile(defaultText(engine.game.title), engine.exportState(), null);
    expect(() => parseSaveFile({ ...save, format: "other" })).toThrow(/format/);
    expect(() => parseSaveFile({ ...save, saveVersion: 2 })).toThrow(/saveVersion/);
    expect(() => parseSaveFile({ ...save, engine: { ...save.engine, battles: { chapter1: [{ id: 3 }] } } })).toThrow();
  });

  it("keeps fired one-shot events from re-running after a load", async () => {
    const engine = demoEngine();
    const events = [
      {
        id: "intro",
        trigger: { kind: "mapStart" as const },
        commands: [{ type: "setVariable" as const, name: "vu", value: true }],
      },
    ] as unknown as MapEvent[];
    const ui = {
      showMessage: () => Promise.resolve(),
      showChoice: () => Promise.resolve(0),
    };
    const runner = new EventRunner(engine, events, ui);
    await runner.fire({ kind: "mapStart" });
    expect(runner.variables["vu"]).toBe(true);
    const save = buildSaveFile(defaultText(engine.game.title), engine.exportState(), runner.exportState());
    const fresh = demoEngine();
    const freshRunner = new EventRunner(fresh, events, ui);
    fresh.importState(save.engine);
    freshRunner.importState(save.events!);
    await freshRunner.fire({ kind: "mapStart" });
    expect(freshRunner.variables["vu"]).toBe(true);
  });
});
