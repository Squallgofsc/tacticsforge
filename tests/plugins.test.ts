import { describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "../src/core/engine";
import { EventRunner, loadEvents, type EventUI } from "../src/core/events";
import { loadGame } from "../src/core/load";
import { createPluginRuntime, runPlugins } from "../src/plugins/api";

function demoEngine(): GameEngine {
  const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
  return new GameEngine(game, maps, "chapter1");
}

function fakeUI(log: string[]): EventUI {
  return {
    showMessage: async (text: string) => {
      log.push(`message:${text}`);
    },
    showChoice: async () => 0,
  };
}

describe("loadGame plugin fields", () => {
  it("loads customCommands and plugins lists", () => {
    const { game } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
    expect(game.customCommands).toEqual([]);
    expect(game.plugins).toEqual([]);
  });

  it("rejects a non-string plugin entry", () => {
    const broken = JSON.parse(JSON.stringify(gameRaw));
    broken.plugins = [42];
    expect(() => loadGame(broken, { chapter1: mapRaw, chapter2: mapRaw2 })).toThrowError(/"plugins"\[0\]/);
  });
});

describe("custom event commands", () => {
  it("accepts a declared custom command and runs the plugin handler", async () => {
    const engine = demoEngine();
    const raw = [
      {
        id: "custom",
        trigger: { kind: "mapStart" },
        commands: [{ type: "shake", intensity: 3 }],
      },
    ];
    const events = loadEvents(raw, "test", new Set(engine.units.map((u) => u.id)), ["shake"]);
    const pluginRuntime = createPluginRuntime();
    const log: string[] = [];
    const runner = new EventRunner(engine, events, fakeUI(log), pluginRuntime);
    runPlugins(
      [`api.registerCommand("shake", (args) => { api.variables.shakes = args.intensity; });`],
      pluginRuntime,
      runner.variables,
    );
    await runner.fire({ kind: "mapStart" });
    expect(runner.variables["shakes"]).toBe(3);
  });

  it("rejects an undeclared custom command type", () => {
    const engine = demoEngine();
    const raw = [{ id: "c", trigger: { kind: "mapStart" }, commands: [{ type: "teleport" }] }];
    expect(() => loadEvents(raw, "test", new Set(engine.units.map((u) => u.id)))).toThrowError(/unknown command type "teleport"/);
  });

  it("throws at runtime when no plugin handles the declared custom command", async () => {
    const engine = demoEngine();
    const raw = [{ id: "c", trigger: { kind: "mapStart" }, commands: [{ type: "shake" }] }];
    const events = loadEvents(raw, "test", new Set(engine.units.map((u) => u.id)), ["shake"]);
    const runner = new EventRunner(engine, events, fakeUI([]));
    await expect(runner.fire({ kind: "mapStart" })).rejects.toThrowError(/no plugin handles command "shake"/);
  });
});

describe("plugin hooks", () => {
  it("fires hooks with the trigger payload and collects plugin errors", async () => {
    const engine = demoEngine();
    const events = loadEvents([], "test", new Set(engine.units.map((u) => u.id)));
    const pluginRuntime = createPluginRuntime();
    const runner = new EventRunner(engine, events, fakeUI([]), pluginRuntime);
    const errors = runPlugins(
      [
        `api.on("unitDeath", (payload) => { api.variables.lastDeath = payload.unit; });`,
        `throw new Error("boom");`,
      ],
      pluginRuntime,
      runner.variables,
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("boom");
    await runner.fire({ kind: "unitDeath", unit: "brigand-1" });
    expect(runner.variables["lastDeath"]).toBe("brigand-1");
  });
});
