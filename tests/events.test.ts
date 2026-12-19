import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "../src/core/engine";
import { EventRunner, evaluateCondition, loadEvents, triggerMatches } from "../src/core/events";
import { loadGame } from "../src/core/load";
import { defaultText, resolveText } from "../src/core/localized";
import type { MapEvent, VariableValue } from "../src/core/types";
import type { EventUI } from "../src/core/events";

function fakeUI(log: string[]): EventUI {
  return {
    showMessage: async (text) => {
      log.push(`message:${resolveText(text, "dialog")}`);
    },
    showChoice: async (text) => {
      log.push(`choice:${resolveText(text, "dialog")}`);
      return 1;
    },
  };
}

function demoEngine(): GameEngine {
  const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
  return new GameEngine(game, maps, "chapter1");
}

describe("loadEvents", () => {
  it("loads the demo events", () => {
    const unitIds = new Set(mapRaw.units.map((u) => u.id));
    const events = loadEvents(mapRaw.events, "test", unitIds, [], ["fr", "en"]);
    expect(events).toHaveLength(6);
    expect(events[0].trigger.kind).toBe("mapStart");
  });

  it("rejects an unknown command type with a suggestion", () => {
    const unitIds = new Set(mapRaw.units.map((u) => u.id));
    const events = [{ id: "e1", trigger: { kind: "mapStart" }, commands: [{ type: "mesage", text: "hi" }] }];
    expect(() => loadEvents(events, "test", unitIds)).toThrowError(/did you mean "message"/);
  });

  it("rejects a unitDeath trigger referencing an unknown unit", () => {
    const unitIds = new Set(mapRaw.units.map((u) => u.id));
    const events = [{ id: "e1", trigger: { kind: "unitDeath", unit: "ghost" }, commands: [] }];
    expect(() => loadEvents(events, "test", unitIds)).toThrowError(/unknown unit "ghost"/);
  });

  it("rejects duplicate event ids", () => {
    const unitIds = new Set(mapRaw.units.map((u) => u.id));
    const events = [
      { id: "e1", trigger: { kind: "mapStart" }, commands: [] },
      { id: "e1", trigger: { kind: "mapStart" }, commands: [] },
    ];
    expect(() => loadEvents(events, "test", unitIds)).toThrowError(/duplicate event id "e1"/);
  });
});

describe("evaluateCondition", () => {
  const vars: Record<string, VariableValue> = { score: 5, plan: "Prudence" };
  it("compares numbers and strings", () => {
    expect(evaluateCondition(vars, { variable: "score", op: "equals", value: 5 })).toBe(true);
    expect(evaluateCondition(vars, { variable: "score", op: "greaterThan", value: 6 })).toBe(false);
    expect(evaluateCondition(vars, { variable: "score", op: "lessThan", value: 10 })).toBe(true);
    expect(evaluateCondition(vars, { variable: "plan", op: "equals", value: "Prudence" })).toBe(true);
    expect(evaluateCondition(vars, { variable: "missing", op: "equals", value: 0 })).toBe(false);
  });
});

describe("triggerMatches", () => {
  it("filters by kind and parameters", () => {
    expect(triggerMatches({ kind: "tileVisit", x: 2, y: 3 }, { kind: "tileVisit", x: 2, y: 3 })).toBe(true);
    expect(triggerMatches({ kind: "tileVisit", x: 2, y: 3 }, { kind: "tileVisit", x: 3, y: 3 })).toBe(false);
    expect(triggerMatches({ kind: "unitDeath", unit: "a" }, { kind: "unitDeath", unit: "b" })).toBe(false);
    expect(triggerMatches({ kind: "turnStart", turn: 3 }, { kind: "turnStart", turn: 3 })).toBe(true);
    expect(triggerMatches({ kind: "turnStart", turn: 3 }, { kind: "turnStart", turn: 4 })).toBe(false);
  });
});

describe("EventRunner", () => {
  it("sets the objective and stores a choice result", async () => {
    const engine = demoEngine();
    const log: string[] = [];
    const runner = new EventRunner(engine, mapRaw.events as MapEvent[], fakeUI(log));
    await runner.fire({ kind: "mapStart" });
    expect(defaultText(runner.objective)).toBe("Vaincre tous les brigands");
    expect(runner.variables["plan"]).toBe("Prudence");
    expect(log).toHaveLength(3);
  });

  it("fires a one-shot turnStart event only once", async () => {
    const engine = demoEngine();
    const log: string[] = [];
    const runner = new EventRunner(engine, mapRaw.events as MapEvent[], fakeUI(log));
    await runner.fire({ kind: "turnStart", turn: 3 });
    await runner.fire({ kind: "turnStart", turn: 3 });
    expect(log.filter((entry) => entry.startsWith("message:Ela"))).toHaveLength(1);
  });

  it("fires a unitDeath event once", async () => {
    const engine = demoEngine();
    const log: string[] = [];
    const runner = new EventRunner(engine, mapRaw.events as MapEvent[], fakeUI(log));
    await runner.fire({ kind: "unitDeath", unit: "brigand-3" });
    await runner.fire({ kind: "unitDeath", unit: "brigand-3" });
    expect(log).toHaveLength(1);
    expect(runner.variables["prestige"]).toBe(1);
  });

  it("does not fire unitDeath events for other units", async () => {
    const engine = demoEngine();
    const log: string[] = [];
    const runner = new EventRunner(engine, mapRaw.events as MapEvent[], fakeUI(log));
    await runner.fire({ kind: "unitDeath", unit: "ela" });
    expect(log).toHaveLength(0);
  });

  it("fires conditional unitDeath events only when conditions are met", async () => {
    const engine = demoEngine();
    const log: string[] = [];
    const runner = new EventRunner(engine, mapRaw.events as MapEvent[], fakeUI(log));
    engine.unitById("paysan")!.hp = 0;
    await runner.fire({ kind: "unitDeath", unit: "brigand-1" });
    expect(log).toHaveLength(0);
  });

  it("fires the conditional villager event when the guard is alive", async () => {
    const engine = demoEngine();
    const log: string[] = [];
    const runner = new EventRunner(engine, mapRaw.events as MapEvent[], fakeUI(log));
    await runner.fire({ kind: "unitDeath", unit: "brigand-1" });
    expect(log).toHaveLength(1);
  });

  it("sets the engine state on victory and stops the event chain", async () => {
    const engine = demoEngine();
    const log: string[] = [];
    const events: MapEvent[] = [
      {
        id: "win",
        trigger: { kind: "mapStart" },
        commands: [
          { type: "victory" },
          { type: "message", text: "never shown" },
        ],
      },
    ];
    const runner = new EventRunner(engine, events, fakeUI(log));
    await runner.fire({ kind: "mapStart" });
    expect(engine.state).toBe("victory");
    expect(log).toHaveLength(0);
  });
});
