import { describe, expect, it } from "vitest";
import { resolveText } from "../src/core/localized";
import { GameEngine } from "../src/core/engine";
import { EventRunner, type EventUI, loadEvents, validateEventMapRefs } from "../src/core/events";
import { loadGame } from "../src/core/load";
import { buildSaveFile, parseSaveFile } from "../src/core/save";

const terrain = [{ id: "plain", name: "Plaine", color: "#7ec850", moveCost: 1, defenseBonus: 0 }];

const classes = [
  { id: "hero", name: "Héros", color: "#2f6fd0", maxHp: 20, attack: 10, defense: 5, moveRange: 3, minRange: 1, maxRange: 1 },
  { id: "mob", name: "Monstre", color: "#c0392b", maxHp: 15, attack: 8, defense: 2, moveRange: 3, minRange: 1, maxRange: 1 },
];

const items = [
  { id: "bow", name: "Arc", kind: "weapon", attack: 1, motion: "shot" },
  { id: "potion", name: "Potion", kind: "consumable", heal: 5, uses: 2 },
];

interface MapTweak {
  json?: Record<string, unknown>;
}

function buildEngine(maps: MapTweak[], gameExtras: Record<string, unknown> = {}): GameEngine {
  const baseMap = {
    name: "Carte",
    width: 8,
    height: 6,
    rows: ["........", "........", "........", "........", "........", "........"],
    units: [
      { id: "p1", name: "Héros", class: "hero", side: "player", x: 1, y: 4 },
      { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 6, y: 1 },
    ],
    events: [],
  };
  const mapFiles: Record<string, unknown> = {};
  const mapRefs: Record<string, string> = {};
  maps.forEach((tweak, index) => {
    const id = `m${index + 1}`;
    mapFiles[id] = { ...baseMap, ...(tweak.json ?? {}) };
    mapRefs[id] = `${id}.json`;
  });
  const gameRaw = {
    title: "Test",
    formatVersion: 1,
    terrainLegend: { ".": "plain" },
    terrain,
    classes,
    items,
    skills: [],
    sounds: {},
    maps: mapRefs,
    ...gameExtras,
  };
  const { game, maps: loaded } = loadGame(gameRaw, mapFiles);
  return new GameEngine(game, loaded);
}

function silentUI(): EventUI {
  return {
    showMessage: async () => undefined,
    showChoice: async () => 0,
  };
}

function killEnemy(engine: GameEngine): void {
  const hero = engine.unitById("p1")!;
  const enemy = engine.unitById("e1")!;
  hero.x = enemy.x - 1;
  hero.y = enemy.y;
  enemy.hp = 1;
  engine.attack("p1", "e1");
}

describe("phase 11.5 — win and lose conditions", () => {
  it("wins a survive map after the required turns", () => {
    const engine = buildEngine([{ json: { winCondition: { kind: "survive", turns: 2 } } }]);
    engine.endTurn();
    expect(engine.state).toBe("playerPhase");
    expect(engine.turnCount).toBe(2);
    engine.endTurn();
    expect(engine.state).toBe("victory");
  });

  it("defend requires the guard alive and the turns elapsed", () => {
    const engine = buildEngine([{ json: { winCondition: { kind: "defend", unit: "p1", turns: 1 } } }]);
    const hero = engine.unitById("p1")!;
    hero.hp = 3;
    const enemy = engine.unitById("e1")!;
    enemy.x = hero.x + 1;
    enemy.y = hero.y;
    engine.attack("e1", "p1");
    expect(engine.state).toBe("defeat");
  });

  it("defend wins once the turns are survived", () => {
    const engine = buildEngine([{ json: { winCondition: { kind: "defend", unit: "p1", turns: 1 } } }]);
    engine.endTurn();
    expect(engine.state).toBe("victory");
  });

  it("escape triggers only once the move is committed", () => {
    const engine = buildEngine([{ json: { winCondition: { kind: "escape", unit: "p1", x: 4, y: 2 } } }]);
    const hero = engine.unitById("p1")!;
    hero.x = 3;
    hero.y = 2;
    engine.selectUnit("p1");
    expect(engine.canMoveTo(4, 2)).toBe(true);
    engine.moveTo(4, 2);
    expect(engine.state).toBe("playerPhase");
    engine.undoMove();
    engine.selectUnit("p1");
    engine.moveTo(4, 2);
    engine.wait();
    expect(engine.state).toBe("victory");
  });

  it("loseCondition unitDead defeats when the protected unit dies", () => {
    const engine = buildEngine([{ json: { loseCondition: { kind: "unitDead", unit: "p1" } } }]);
    const hero = engine.unitById("p1")!;
    hero.hp = 1;
    const enemy = engine.unitById("e1")!;
    enemy.x = hero.x + 1;
    enemy.y = hero.y;
    engine.attack("e1", "p1");
    expect(engine.state).toBe("defeat");
  });

  it("loseCondition turnsOver defeats after the deadline", () => {
    const engine = buildEngine([{ json: { loseCondition: { kind: "turnsOver", turns: 2 } } }]);
    engine.endTurn();
    expect(engine.state).toBe("playerPhase");
    engine.endTurn();
    expect(engine.state).toBe("defeat");
  });
});

describe("phase 11.5 — reinforcements and spawn", () => {
  it("spawns turn-based reinforcements once", () => {
    const engine = buildEngine([
      {
        json: {
          reinforcements: [{ id: "r1", name: "Renfort", class: "mob", side: "enemy", x: 5, y: 3, turn: 2 }],
        },
      },
    ]);
    expect(engine.unitById("r1")).toBeUndefined();
    engine.endTurn();
    expect(engine.unitById("r1")).toBeDefined();
    engine.endTurn();
    expect(engine.units.filter((u) => u.id === "r1")).toHaveLength(1);
  });

  it("spawns reinforcements through the spawn event command", async () => {
    const engine = buildEngine([
      {
        json: {
          reinforcements: [{ id: "r1", name: "Renfort", class: "mob", side: "enemy", x: 5, y: 3, turn: 99 }],
          events: [
            {
              id: "ambush",
              trigger: { kind: "turnStart", turn: 2 },
              commands: [{ type: "spawn", unit: "r1" }],
            },
          ],
        },
      },
    ]);
    const runner = new EventRunner(engine, engine.map.events, silentUI());
    engine.endTurn();
    await runner.fire({ kind: "turnStart", turn: 2, side: "player" });
    expect(engine.unitById("r1")).toBeDefined();
    expect(engine.spawnUnit("r1")).toBe(false);
  });

  it("keeps unspawned reinforcements consistent through saves", () => {
    const engine = buildEngine([
      {
        json: {
          reinforcements: [{ id: "r1", name: "Renfort", class: "mob", side: "enemy", x: 5, y: 3, turn: 3 }],
        },
      },
    ]);
    engine.endTurn();
    const save = parseSaveFile(JSON.parse(JSON.stringify(buildSaveFile("Test", engine.exportState(), null))));
    const restored = buildEngine([
      {
        json: {
          reinforcements: [{ id: "r1", name: "Renfort", class: "mob", side: "enemy", x: 5, y: 3, turn: 3 }],
        },
      },
    ]);
    restored.importState(save.engine);
    restored.endTurn();
    expect(restored.unitById("r1")).toBeDefined();
  });
});

describe("phase 11.5 — npc units", () => {
  function npcEngine(): GameEngine {
    return buildEngine([
      {
        json: {
          units: [
            { id: "p1", name: "Héros", class: "hero", side: "player", x: 1, y: 4 },
            { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 6, y: 1 },
            { id: "n1", name: "Villageois", class: "hero", side: "npc", x: 4, y: 3 },
          ],
        },
      },
    ]);
  }

  it("npcs are not controllable and cannot be attacked by players", () => {
    const engine = npcEngine();
    engine.selectUnit("n1");
    expect(engine.selectedUnit).toBeNull();
    const hero = engine.unitById("p1")!;
    const npc = engine.unitById("n1")!;
    hero.x = npc.x + 1;
    hero.y = npc.y;
    expect(engine.canAttack(hero, npc)).toBe(false);
  });

  it("enemy ai ignores npcs and targets players", () => {
    const engine = npcEngine();
    engine.endTurn();
    const npc = engine.unitById("n1")!;
    expect(npc.hp).toBe(20);
    expect(engine.state).toBe("playerPhase");
  });

  it("npc deaths do not end the map", () => {
    const engine = npcEngine();
    const enemy = engine.unitById("e1")!;
    const npc = engine.unitById("n1")!;
    enemy.x = npc.x + 1;
    enemy.y = npc.y;
    npc.hp = 1;
    engine.attack("e1", "n1");
    expect(engine.unitById("n1")!.hp).toBe(0);
    expect(engine.state).toBe("playerPhase");
  });
});

describe("phase 11.5 — event conditions", () => {
  it("event-level conditions gate firing", async () => {
    const engine = buildEngine([
      {
        json: {
          units: [
            { id: "p1", name: "Héros", class: "hero", side: "player", x: 1, y: 4 },
            { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 6, y: 1 },
            { id: "n1", name: "Villageois", class: "hero", side: "npc", x: 4, y: 3 },
          ],
          events: [
            {
              id: "rescued",
              trigger: { kind: "unitDeath", unit: "e1" },
              conditions: [{ kind: "unitAlive", unit: "n1" }],
              commands: [{ type: "setVariable", name: "rescued", value: true }],
            },
          ],
        },
      },
    ]);
    const runner = new EventRunner(engine, engine.map.events, silentUI());
    engine.unitById("n1")!.hp = 0;
    killEnemy(engine);
    await runner.fire({ kind: "unitDeath", unit: "e1" });
    expect(runner.variables["rescued"]).toBeUndefined();
  });

  it("command-level when conditions skip commands", async () => {
    const engine = buildEngine([
      {
        json: {
          events: [
            {
              id: "prologue",
              trigger: { kind: "mapStart" },
              commands: [
                { type: "setVariable", name: "step", value: 1 },
                {
                  type: "setVariable",
                  name: "late",
                  value: true,
                  when: [{ kind: "turn", atLeast: 3 }],
                },
                {
                  type: "message",
                  text: "encore vivant",
                  when: [{ kind: "unitAlive", unit: "e1" }],
                },
              ],
            },
          ],
        },
      },
    ]);
    const log: string[] = [];
    const ui: EventUI = { showMessage: async (text) => void log.push(resolveText(text)), showChoice: async () => 0 };
    const runner = new EventRunner(engine, engine.map.events, ui);
    await runner.fire({ kind: "mapStart" });
    expect(runner.variables["step"]).toBe(1);
    expect(runner.variables["late"]).toBeUndefined();
    expect(log).toEqual(["encore vivant"]);
  });

  it("turn conditions on events gate by turn number", async () => {
    const engine = buildEngine([
      {
        json: {
          events: [
            {
              id: "late-news",
              trigger: { kind: "turnStart" },
              conditions: [{ kind: "turn", atLeast: 3 }],
              commands: [{ type: "setVariable", name: "late", value: true }],
            },
          ],
        },
      },
    ]);
    const runner = new EventRunner(engine, engine.map.events, silentUI());
    engine.endTurn();
    await runner.fire({ kind: "turnStart", turn: 2, side: "player" });
    expect(runner.variables["late"]).toBeUndefined();
    engine.endTurn();
    await runner.fire({ kind: "turnStart", turn: 3, side: "player" });
    expect(runner.variables["late"]).toBe(true);
  });
});

describe("phase 11.5 — branching chapters", () => {
  it("goToChapter overrides the linear chapter order", () => {
    const engine = buildEngine(
      [{}, { json: { events: [{ id: "branch", trigger: { kind: "mapStart" }, commands: [{ type: "goToChapter", map: "m3" }] }] } }, {}],
      { chapters: ["m1", "m2", "m3"] },
    );
    expect(engine.nextChapterId).toBe("m2");
    engine.goToChapter("m3");
    expect(engine.state).toBe("chapterComplete");
    expect(engine.nextChapterId).toBe("m3");
    expect(engine.advanceChapter()).toBe(true);
    expect(engine.currentMapId).toBe("m3");
    expect(engine.nextChapterId).toBeNull();
  });

  it("goToChapter through an event reaches chapterComplete", async () => {
    const engine = buildEngine(
      [{ json: { events: [{ id: "warp", trigger: { kind: "mapStart" }, commands: [{ type: "goToChapter", map: "m2" }] }] } }, {}],
      { chapters: ["m1", "m2"] },
    );
    const runner = new EventRunner(engine, engine.map.events, silentUI());
    await runner.fire({ kind: "mapStart" });
    expect(engine.state).toBe("chapterComplete");
    expect(engine.nextChapterId).toBe("m2");
  });

  it("rejects goToChapter targets that are not maps", () => {
    const engine = buildEngine([{}]);
    expect(() => {
      validateEventMapRefs(engine.map.events, new Set(["other"]), "maps/m1.json");
    }).not.toThrow();
    const events = loadEvents([{ id: "bad", trigger: { kind: "mapStart" }, commands: [{ type: "goToChapter", map: "nope" }] }], "test", new Set(["p1", "e1"]));
    expect(() => validateEventMapRefs(events, new Set(["m1"]), "test")).toThrowError(/unknown map "nope"/);
  });
});

describe("phase 11.5 — points and shop", () => {
  it("starts with game points and buys shop items", () => {
    const engine = buildEngine(
      [{ json: { shop: [{ item: "potion", price: 25 }] } }],
      { startPoints: 50 },
    );
    expect(engine.pointsBalance).toBe(50);
    expect(engine.buyItem("p1", "potion")).toBe(true);
    expect(engine.pointsBalance).toBe(25);
    expect(engine.unitById("p1")!.items.some((slot) => slot.id === "potion")).toBe(true);
    expect(engine.buyItem("p1", "potion")).toBe(true);
    expect(engine.buyItem("p1", "potion")).toBe(false);
    expect(engine.buyItem("e1", "potion")).toBe(false);
  });

  it("awards clear points when the map is won", () => {
    const engine = buildEngine([{ json: { clearPoints: 40 } }]);
    const before = engine.pointsBalance;
    killEnemy(engine);
    expect(engine.state).toBe("victory");
    expect(engine.pointsBalance).toBe(before + 40);
  });

  it("persists points and chapter override through saves", () => {
    const engine = buildEngine([{ json: { clearPoints: 40 } }], { startPoints: 30 });
    killEnemy(engine);
    const save = parseSaveFile(JSON.parse(JSON.stringify(buildSaveFile("Test", engine.exportState(), null))));
    const restored = buildEngine([{ json: { clearPoints: 40 } }], { startPoints: 30 });
    restored.importState(save.engine);
    expect(restored.pointsBalance).toBe(70);
    expect(restored.state).toBe("victory");
  });
});

describe("phase 11.5 — per-unit xp and growth", () => {
  it("honors spawn level, xp and xpRate", () => {
    const engine = buildEngine([
      {
        json: {
          units: [
            { id: "p1", name: "Héros", class: "hero", side: "player", x: 1, y: 4, level: 3, xp: 30, xpRate: 200 },
            { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 6, y: 1 },
          ],
        },
      },
    ]);
    const hero = engine.unitById("p1")!;
    expect(hero.level).toBe(3);
    expect(hero.xp).toBe(30);
    const enemy = engine.unitById("e1")!;
    enemy.hp = 99;
    hero.x = enemy.x - 1;
    hero.y = enemy.y;
    enemy.hp = 1;
    engine.attack("p1", "e1");
    const records = engine.drainXpLog();
    expect(records).toHaveLength(1);
    expect(records[0].amount).toBe(80);
    expect(hero.level).toBe(4);
  });

  it("uses the unit growth override when leveling up", () => {
    const engine = buildEngine([
      {
        json: {
          units: [
            { id: "p1", name: "Héros", class: "hero", side: "player", x: 1, y: 4, level: 9, xp: 95, growth: { maxHp: 100 } },
            { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 6, y: 1 },
          ],
        },
      },
    ]);
    const hero = engine.unitById("p1")!;
    const enemy = engine.unitById("e1")!;
    enemy.hp = 1;
    hero.x = enemy.x - 1;
    hero.y = enemy.y;
    engine.attack("p1", "e1");
    expect(hero.level).toBe(10);
    expect(hero.bonus.maxHp).toBeGreaterThan(0);
    expect(hero.xp).toBe(0);
  });
});

describe("phase 11.5 — battle motion log", () => {
  it("records the attacker motion per battle", () => {
    const engine = buildEngine([
      {
        json: {
          units: [
            { id: "p1", name: "Héros", class: "hero", side: "player", x: 1, y: 4, items: ["bow"] },
            { id: "e1", name: "Monstre", class: "mob", side: "enemy", x: 2, y: 4 },
          ],
        },
      },
    ]);
    engine.attack("p1", "e1");
    const records = engine.drainBattles();
    expect(records).toHaveLength(1);
    expect(records[0].attackerId).toBe("p1");
    expect(records[0].targetId).toBe("e1");
    expect(records[0].motion).toBe("shot");
  });

  it("accumulates per-map xp totals", () => {
    const engine = buildEngine([{}]);
    const hero = engine.unitById("p1")!;
    const enemy = engine.unitById("e1")!;
    hero.x = enemy.x - 1;
    hero.y = enemy.y;
    enemy.hp = 5;
    engine.attack("p1", "e1");
    const entries = engine.mapXpEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].id).toBe("p1");
    expect(entries[0].amount).toBe(40);
  });
});
