import { loadEvents } from "./events";
import type { ClassDef, GameDef, MapDef, Side, TerrainDef, UnitSpawn } from "./types";
import { checkKeys, fail, hexColor, int, isObject, oneOf, ref, str, uniqueIds, ValidationError } from "./validate";

export { ValidationError };

function loadTerrain(raw: unknown, path: string): TerrainDef {
  checkKeys(raw, ["id", "name", "color", "moveCost", "defenseBonus"], path);
  return {
    id: str(raw, "id", path),
    name: str(raw, "name", path),
    color: hexColor(raw, "color", path),
    moveCost: int(raw, "moveCost", path, 0, 9999),
    defenseBonus: int(raw, "defenseBonus", path, 0, 100),
  };
}

function loadClass(raw: unknown, path: string): ClassDef {
  checkKeys(raw, ["id", "name", "maxHp", "attack", "defense", "moveRange", "minRange", "maxRange"], path);
  const minRange = int(raw, "minRange", path, 1, 99);
  const maxRange = int(raw, "maxRange", path, 1, 99);
  if (minRange > maxRange) fail(path, `"minRange" (${minRange}) must not exceed "maxRange" (${maxRange})`);
  return {
    id: str(raw, "id", path),
    name: str(raw, "name", path),
    maxHp: int(raw, "maxHp", path, 1, 9999),
    attack: int(raw, "attack", path, 0, 9999),
    defense: int(raw, "defense", path, 0, 9999),
    moveRange: int(raw, "moveRange", path, 0, 99),
    minRange,
    maxRange,
  };
}

function loadUnit(
  raw: unknown,
  path: string,
  classes: Set<string>,
  width: number,
  height: number,
): UnitSpawn {
  checkKeys(raw, ["id", "name", "class", "side", "x", "y"], path);
  const x = int(raw, "x", path, 0, width - 1);
  const y = int(raw, "y", path, 0, height - 1);
  return {
    id: str(raw, "id", path),
    name: str(raw, "name", path),
    class: ref(raw, "class", path, classes, "class"),
    side: oneOf(raw, "side", path, ["player", "enemy"]) as Side,
    x,
    y,
  };
}

function loadMap(raw: unknown, mapId: string, legend: Record<string, string>, classes: Set<string>): MapDef {
  const path = `maps/${mapId}.json`;
  checkKeys(raw, ["name", "width", "height", "rows", "units", "events"], path);
  const width = int(raw, "width", path, 1, 16384);
  const height = int(raw, "height", path, 1, 16384);
  const rows = raw["rows"];
  if (!Array.isArray(rows) || rows.length !== height) {
    fail(path, `"rows" must be an array of exactly ${height} line(s)`);
  }
  rows.forEach((row, i) => {
    if (typeof row !== "string" || row.length !== width) {
      fail(path, `"rows"[${i}] must be a string of exactly ${width} character(s), got ${JSON.stringify(row)}`);
    }
    for (const char of row) {
      if (!(char in legend)) fail(path, `"rows"[${i}] uses character "${char}" which is not in terrainLegend`);
    }
  });
  const unitsRaw = raw["units"];
  if (!Array.isArray(unitsRaw)) fail(path, `"units" must be an array`);
  const units = unitsRaw.map((entry, i) => loadUnit(entry, `${path}: units[${i}]`, classes, width, height));
  uniqueIds(units, path);
  const unitIds = new Set(units.map((u) => u.id));
  const events = "events" in raw ? loadEvents(raw["events"], `${path}: events`, unitIds) : [];
  return { id: mapId, name: str(raw, "name", path), width, height, rows: rows as string[], units, events };
}

export interface LoadedGame {
  game: GameDef;
  maps: MapDef[];
}

export function loadGame(gameRaw: unknown, mapFiles: Record<string, unknown>): LoadedGame {
  const path = "game.json";
  checkKeys(gameRaw, ["title", "formatVersion", "terrainLegend", "terrain", "classes", "maps"], path);
  const game = gameRaw as Record<string, unknown>;
  if (game["formatVersion"] !== 1) fail(path, `"formatVersion" must be 1, got ${String(game["formatVersion"])}`);
  const legendRaw = game["terrainLegend"];
  if (!isObject(legendRaw)) fail(path, `"terrainLegend" must be an object`);
  const legend = legendRaw as Record<string, string>;
  for (const char of Object.keys(legend)) {
    if (char.length !== 1) fail(path, `"terrainLegend" keys must be single characters, got "${char}"`);
  }
  const terrainIds = new Set<string>();
  const terrainRaw = game["terrain"];
  if (!Array.isArray(terrainRaw)) fail(path, `"terrain" must be an array`);
  const terrain = terrainRaw.map((entry, i) => {
    const def = loadTerrain(entry, `${path}: terrain[${i}]`);
    terrainIds.add(def.id);
    return def;
  });
  uniqueIds(terrain, path);
  for (const [char, terrainId] of Object.entries(legend)) {
    if (!terrainIds.has(terrainId)) fail(path, `"terrainLegend" maps "${char}" to unknown terrain "${terrainId}"`);
  }
  const classIds = new Set<string>();
  const classesRaw = game["classes"];
  if (!Array.isArray(classesRaw)) fail(path, `"classes" must be an array`);
  const classes = classesRaw.map((entry, i) => {
    const def = loadClass(entry, `${path}: classes[${i}]`);
    classIds.add(def.id);
    return def;
  });
  uniqueIds(classes, path);
  if (!isObject(game["maps"])) fail(path, `"maps" must be an object of id -> file`);
  const maps: MapDef[] = [];
  for (const [mapId, file] of Object.entries(game["maps"] as Record<string, unknown>)) {
    if (typeof file !== "string") fail(path, `"maps"."${mapId}" must be a file path string`);
    if (!(mapId in mapFiles)) fail(path, `missing content for map "${mapId}" (${file})`);
    maps.push(loadMap(mapFiles[mapId], mapId, legend, classIds));
  }
  return {
    game: {
      title: str(game, "title", path),
      formatVersion: 1,
      terrainLegend: legend,
      terrain,
      classes,
      maps: game["maps"] as Record<string, string>,
    },
    maps,
  };
}
