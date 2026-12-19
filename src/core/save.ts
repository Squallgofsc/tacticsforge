import type { EngineSave } from "./engine";
import type { RunnerSave } from "./events";
import type { GrowthDef } from "./types";
import { checkKeys, fail, isObject, str } from "./validate";

export interface SaveFile {
  format: "tacticsforge-save";
  saveVersion: 1;
  title: string;
  engine: EngineSave;
  events: RunnerSave | null;
}

export const SAVE_FORMAT = "tacticsforge-save";
export const SAVE_VERSION = 1;

export function buildSaveFile(title: string, engine: EngineSave, events: RunnerSave | null): SaveFile {
  return { format: SAVE_FORMAT, saveVersion: SAVE_VERSION, title, engine, events };
}

export function parseSaveFile(raw: unknown): SaveFile {
  const path = "save";
  if (!isObject(raw)) fail(path, "expected an object");
  checkKeys(raw, ["format", "saveVersion", "title", "engine", "events"], path);
  if (raw.format !== SAVE_FORMAT) {
    fail(path, `"format" must be "${SAVE_FORMAT}", got ${JSON.stringify(raw.format)}`);
  }
  if (raw.saveVersion !== SAVE_VERSION) {
    fail(path, `"saveVersion" must be ${SAVE_VERSION}, got ${JSON.stringify(raw.saveVersion)}`);
  }
  const title = str(raw, "title", path);
  if (!isObject(raw.engine)) fail(path, '"engine" must be an object');
  const engineRaw = raw.engine;
  checkKeys(engineRaw, ["currentMapId", "turn", "state", "battles", "points", "chapterOverride", "spawned"], `${path}.engine`);
  const currentMapId = str(engineRaw, "currentMapId", `${path}.engine`);
  const turn = engineRaw.turn;
  if (typeof turn !== "number" || !Number.isInteger(turn) || turn < 1) {
    fail(`${path}.engine`, `"turn" must be a positive integer`);
  }
  const state = engineRaw.state;
  if (state !== "playerPhase" && state !== "enemyPhase" && state !== "victory" && state !== "defeat") {
    fail(`${path}.engine`, `"state" is not a valid phase`);
  }
  if (!isObject(engineRaw.battles)) fail(`${path}.engine`, '"battles" must be an object');
  const battles: Record<string, EngineSave["battles"][string]> = {};
  for (const [mapId, units] of Object.entries(engineRaw.battles)) {
    if (!Array.isArray(units)) fail(`${path}.engine.battles.${mapId}`, "expected an array");
    battles[mapId] = units.map((unit, index) => parseUnit(unit, `${path}.engine.battles.${mapId}[${index}]`));
  }
  const points = parseOptionalInt(engineRaw, "points", `${path}.engine`, 0, 999999);
  let chapterOverride: string | null | undefined;
  if ("chapterOverride" in engineRaw && engineRaw.chapterOverride !== undefined) {
    if (engineRaw.chapterOverride !== null && typeof engineRaw.chapterOverride !== "string") {
      fail(`${path}.engine`, `"chapterOverride" must be a string or null`);
    }
    chapterOverride = engineRaw.chapterOverride as string | null;
  }
  let spawned: Record<string, string[]> | undefined;
  if ("spawned" in engineRaw && engineRaw.spawned !== undefined) {
    if (!isObject(engineRaw.spawned)) fail(`${path}.engine`, '"spawned" must be an object');
    spawned = {};
    for (const [mapId, ids] of Object.entries(engineRaw.spawned)) {
      if (!Array.isArray(ids)) fail(`${path}.engine.spawned.${mapId}`, "expected an array");
      ids.forEach((id, index) => {
        if (typeof id !== "string") fail(`${path}.engine.spawned.${mapId}[${index}]`, "expected a string");
      });
      spawned[mapId] = ids as string[];
    }
  }
  let events: RunnerSave | null = null;
  if (raw.events !== null && raw.events !== undefined) {
    if (!isObject(raw.events)) fail(path, '"events" must be an object or null');
    checkKeys(raw.events, ["variables", "objective", "firedEvents"], `${path}.events`);
    if (!isObject(raw.events.variables)) fail(`${path}.events`, '"variables" must be an object');
    const objective = str(raw.events, "objective", `${path}.events`);
    if (!Array.isArray(raw.events.firedEvents)) fail(`${path}.events`, '"firedEvents" must be an array');
    events = {
      variables: sanitizeVariables(raw.events.variables),
      objective,
      firedEvents: raw.events.firedEvents.map((id, index) => {
        if (typeof id !== "string") fail(`${path}.events.firedEvents[${index}]`, "expected a string");
        return id;
      }),
    };
  }
  return {
    format: SAVE_FORMAT,
    saveVersion: SAVE_VERSION,
    title,
    engine: {
      currentMapId,
      turn,
      state,
      battles,
      ...(points !== undefined ? { points } : {}),
      ...(chapterOverride !== undefined ? { chapterOverride } : {}),
      ...(spawned !== undefined ? { spawned } : {}),
    },
    events,
  };
}

function sanitizeVariables(raw: Record<string, unknown>): Record<string, string | number | boolean> {
  const variables: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      variables[key] = value;
    }
  }
  return variables;
}

function parseUnit(raw: unknown, path: string): EngineSave["battles"][string][number] {
  if (!isObject(raw)) fail(path, "expected an object");
  checkKeys(raw, ["id", "classId", "x", "y", "hp", "acted", "items", "skillUsed", "promoted", "moved", "level", "xp", "xpTotal", "bonus", "xpRate", "growthOverride"], path);
  const id = str(raw, "id", path);
  const classId = str(raw, "classId", path);
  for (const key of ["x", "y", "hp"] as const) {
    if (typeof raw[key] !== "number") fail(path, `"${key}" must be a number`);
  }
  for (const key of ["acted", "skillUsed", "promoted"] as const) {
    if (typeof raw[key] !== "boolean") fail(path, `"${key}" must be a boolean`);
  }
  if (!Array.isArray(raw.items)) fail(path, '"items" must be an array');
  const items = raw.items.map((slot, index) => {
    const slotPath = `${path}.items[${index}]`;
    if (!isObject(slot)) fail(slotPath, "expected an object");
    checkKeys(slot, ["id", "uses"], slotPath);
    const slotId = str(slot, "id", slotPath);
    const uses = slot.uses;
    if (uses !== null && (typeof uses !== "number" || !Number.isInteger(uses) || uses < 0)) {
      fail(slotPath, `"uses" must be a non-negative integer or null`);
    }
    return { id: slotId, uses: uses as number | null };
  });
  return {
    id,
    classId,
    x: raw.x as number,
    y: raw.y as number,
    hp: raw.hp as number,
    acted: raw.acted as boolean,
    items,
    skillUsed: raw.skillUsed as boolean,
    promoted: raw.promoted as boolean,
    moved: parseOptionalBool(raw, "moved", path),
    level: parseOptionalInt(raw, "level", path, 1, 10),
    xp: parseOptionalInt(raw, "xp", path, 0, 99),
    xpTotal: parseOptionalInt(raw, "xpTotal", path, 0, 999999),
    bonus: parseBonus(raw, path),
    xpRate: parseOptionalInt(raw, "xpRate", path, 1, 1000),
    growthOverride: parseGrowthOverride(raw, path),
  };
}

function parseGrowthOverride(raw: Record<string, unknown>, path: string): GrowthDef | undefined {
  if (!("growthOverride" in raw) || raw.growthOverride === undefined) return undefined;
  const value = raw.growthOverride;
  if (!isObject(value)) fail(path, '"growthOverride" must be an object');
  checkKeys(value, ["maxHp", "attack", "defense"], path);
  const growth: GrowthDef = {};
  if ("maxHp" in value) growth.maxHp = parseOptionalInt(value, "maxHp", path, 0, 100);
  if ("attack" in value) growth.attack = parseOptionalInt(value, "attack", path, 0, 100);
  if ("defense" in value) growth.defense = parseOptionalInt(value, "defense", path, 0, 100);
  return growth;
}

function parseOptionalBool(raw: Record<string, unknown>, key: string, path: string): boolean | undefined {
  if (!(key in raw) || raw[key] === undefined) return undefined;
  if (typeof raw[key] !== "boolean") fail(path, `"${key}" must be a boolean`);
  return raw[key] as boolean;
}

function parseOptionalInt(raw: Record<string, unknown>, key: string, path: string, min: number, max: number): number | undefined {
  if (!(key in raw) || raw[key] === undefined) return undefined;
  const value = raw[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    fail(path, `"${key}" must be an integer between ${min} and ${max}`);
  }
  return value;
}

function parseBonus(raw: Record<string, unknown>, path: string): { maxHp: number; attack: number; defense: number } | undefined {
  if (!("bonus" in raw) || raw.bonus === undefined) return undefined;
  const value = raw.bonus;
  if (!isObject(value)) fail(path, '"bonus" must be an object');
  checkKeys(value, ["maxHp", "attack", "defense"], path);
  for (const key of ["maxHp", "attack", "defense"] as const) {
    const stat = value[key];
    if (typeof stat !== "number" || !Number.isInteger(stat) || stat < 0 || stat > 999) {
      fail(path, `"bonus.${key}" must be an integer between 0 and 999`);
    }
  }
  return { maxHp: value.maxHp as number, attack: value.attack as number, defense: value.defense as number };
}
