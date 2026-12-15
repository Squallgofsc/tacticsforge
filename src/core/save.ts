import type { EngineSave } from "./engine";
import type { RunnerSave } from "./events";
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
  checkKeys(engineRaw, ["currentMapId", "turn", "state", "battles"], `${path}.engine`);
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
    engine: { currentMapId, turn, state, battles },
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
  checkKeys(raw, ["id", "classId", "x", "y", "hp", "acted", "items", "skillUsed", "promoted"], path);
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
  };
}
