import { loadEvents } from "./events";
import type { ClassDef, GameDef, GrowthDef, ItemDef, MapDef, Side, SkillDef, TerrainDef, UnitSpawn } from "./types";
import { SOUND_KEYS } from "./types";
import { checkKeys, fail, hexColor, int, isObject, oneOf, ref, str, uniqueIds, ValidationError } from "./validate";

export { ValidationError };

function optStr(obj: Record<string, unknown>, key: string, path: string): string | undefined {
  if (!(key in obj)) return undefined;
  const value = obj[key];
  if (typeof value !== "string" || value.length === 0) fail(path, `"${key}" must be a non-empty string`);
  return value;
}

function loadTerrain(raw: unknown, path: string): TerrainDef {
  checkKeys(raw, ["id", "name", "color", "moveCost", "defenseBonus", "sprite"], path);
  const terrain: TerrainDef = {
    id: str(raw, "id", path),
    name: str(raw, "name", path),
    color: hexColor(raw, "color", path),
    moveCost: int(raw, "moveCost", path, 0, 9999),
    defenseBonus: int(raw, "defenseBonus", path, 0, 100),
  };
  const sprite = optStr(raw, "sprite", path);
  if (sprite) terrain.sprite = sprite;
  return terrain;
}

function loadItem(raw: unknown, path: string): ItemDef {
  checkKeys(raw, ["id", "name", "kind", "icon", "attack", "defense", "heal", "uses"], path);
  const kind = oneOf(raw, "kind", path, ["weapon", "armor", "consumable"]) as ItemDef["kind"];
  const item: ItemDef = { id: str(raw, "id", path), name: str(raw, "name", path), kind };
  if (kind === "weapon") item.attack = int(raw, "attack", path, 0, 9999);
  if (kind === "armor") item.defense = int(raw, "defense", path, 0, 9999);
  if (kind === "consumable") {
    item.heal = int(raw, "heal", path, 1, 9999);
    item.uses = "uses" in raw ? int(raw, "uses", path, 1, 99) : 1;
  }
  const icon = optStr(raw, "icon", path);
  if (icon) item.icon = icon;
  return item;
}

function loadSkill(raw: unknown, path: string): SkillDef {
  checkKeys(raw, ["id", "name", "kind", "icon", "power"], path);
  const skill: SkillDef = {
    id: str(raw, "id", path),
    name: str(raw, "name", path),
    kind: oneOf(raw, "kind", path, ["strike", "heal"]) as SkillDef["kind"],
    power: int(raw, "power", path, 0, 9999),
  };
  const icon = optStr(raw, "icon", path);
  if (icon) skill.icon = icon;
  return skill;
}

function loadClass(raw: unknown, path: string, items: Set<string>, skills: Set<string>): ClassDef {
  checkKeys(
    raw,
    ["id", "name", "color", "sprite", "portrait", "maxHp", "attack", "defense", "moveRange", "minRange", "maxRange", "items", "skill", "promotion", "growth"],
    path,
  );
  const minRange = int(raw, "minRange", path, 1, 99);
  const maxRange = int(raw, "maxRange", path, 1, 99);
  if (minRange > maxRange) fail(path, `"minRange" (${minRange}) must not exceed "maxRange" (${maxRange})`);
  const cls: ClassDef = {
    id: str(raw, "id", path),
    name: str(raw, "name", path),
    maxHp: int(raw, "maxHp", path, 1, 9999),
    attack: int(raw, "attack", path, 0, 9999),
    defense: int(raw, "defense", path, 0, 9999),
    moveRange: int(raw, "moveRange", path, 0, 99),
    minRange,
    maxRange,
  };
  if ("color" in raw) cls.color = hexColor(raw, "color", path);
  const sprite = optStr(raw, "sprite", path);
  if (sprite) cls.sprite = sprite;
  const portrait = optStr(raw, "portrait", path);
  if (portrait) cls.portrait = portrait;
  if ("items" in raw) {
    const list = raw["items"];
    if (!Array.isArray(list)) fail(path, `"items" must be an array of item ids`);
    cls.items = list.map((entry, i) => {
      if (typeof entry !== "string") fail(path, `"items"[${i}] must be an item id string`);
      if (!items.has(entry)) fail(path, `unknown item "${entry}"`);
      return entry;
    });
  }
  if ("skill" in raw) cls.skill = ref(raw, "skill", path, skills, "skill");
  if ("growth" in raw) cls.growth = loadGrowth(raw["growth"], path);
  if ("promotion" in raw) {
    const target = str(raw, "promotion", path);
    if (target === cls.id) fail(path, `"promotion" must differ from "id"`);
    cls.promotion = target;
  }
  return cls;
}

function loadGrowth(raw: unknown, path: string): GrowthDef {
  if (!isObject(raw)) fail(path, `"growth" must be an object`);
  checkKeys(raw, ["maxHp", "attack", "defense"], path);
  const growth: GrowthDef = {};
  if ("maxHp" in raw) growth.maxHp = int(raw, "maxHp", path, 0, 100);
  if ("attack" in raw) growth.attack = int(raw, "attack", path, 0, 100);
  if ("defense" in raw) growth.defense = int(raw, "defense", path, 0, 100);
  return growth;
}

function checkClassGraph(classes: ClassDef[], path: string): void {
  for (const cls of classes) {
    let current = cls;
    const visited = new Set([cls.id]);
    while (current.promotion) {
      if (visited.has(current.promotion)) fail(path, `class "${cls.id}" has a cyclic promotion chain`);
      visited.add(current.promotion);
      const next = classes.find((c) => c.id === current.promotion);
      if (!next) fail(path, `class "${cls.id}" promotes to unknown class "${current.promotion}"`);
      else current = next;
    }
  }
}

function loadUnit(
  raw: unknown,
  path: string,
  classes: Set<string>,
  items: Set<string>,
  width: number,
  height: number,
): UnitSpawn {
  checkKeys(raw, ["id", "name", "class", "side", "x", "y", "items"], path);
  const x = int(raw, "x", path, 0, width - 1);
  const y = int(raw, "y", path, 0, height - 1);
  const unit: UnitSpawn = {
    id: str(raw, "id", path),
    name: str(raw, "name", path),
    class: ref(raw, "class", path, classes, "class"),
    side: oneOf(raw, "side", path, ["player", "enemy"]) as Side,
    x,
    y,
  };
  if ("items" in raw) {
    const list = raw["items"];
    if (!Array.isArray(list)) fail(path, `"items" must be an array of item ids`);
    unit.items = list.map((entry, i) => {
      if (typeof entry !== "string") fail(path, `"items"[${i}] must be an item id string`);
      if (!items.has(entry)) fail(path, `unknown item "${entry}"`);
      return entry;
    });
  }
  return unit;
}

function loadSounds(raw: Record<string, unknown>, path: string): Record<string, string> {
  const soundsRaw = raw["sounds"];
  if (soundsRaw === undefined) return {};
  if (!isObject(soundsRaw)) fail(path, `"sounds" must be an object`);
  const sounds: Record<string, string> = {};
  for (const [key, value] of Object.entries(soundsRaw)) {
    if (!SOUND_KEYS.includes(key as (typeof SOUND_KEYS)[number])) {
      fail(path, `"sounds"."${key}" is not a known sound key (expected one of ${SOUND_KEYS.join(", ")})`);
    }
    if (typeof value !== "string" || value.length === 0) fail(path, `"sounds"."${key}" must be a non-empty file path`);
    sounds[key] = value;
  }
  return sounds;
}

function loadMap(
  raw: unknown,
  mapId: string,
  legend: Record<string, string>,
  classes: Set<string>,
  items: Set<string>,
  customCommands: string[],
): MapDef {
  const path = `maps/${mapId}.json`;
  checkKeys(raw, ["name", "width", "height", "rows", "units", "events", "music", "winCondition"], path);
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
  const units = unitsRaw.map((entry, i) => loadUnit(entry, `${path}: units[${i}]`, classes, items, width, height));
  uniqueIds(units, path);
  const unitIds = new Set(units.map((u) => u.id));
  const events = "events" in raw ? loadEvents(raw["events"], `${path}: events`, unitIds, customCommands) : [];
  const map: MapDef = { id: mapId, name: str(raw, "name", path), width, height, rows: rows as string[], units, events };
  const music = optStr(raw, "music", path);
  if (music) map.music = music;
  if ("winCondition" in raw) {
    const condRaw = raw["winCondition"];
    const condPath = `${path}: winCondition`;
    if (!isObject(condRaw)) fail(condPath, "expected an object");
    const kind = oneOf(condRaw, "kind", condPath, ["rout", "boss"]);
    if (kind === "boss") {
      checkKeys(condRaw, ["kind", "unit"], condPath);
      map.winCondition = { kind: "boss", unit: ref(condRaw, "unit", condPath, unitIds, "unit") };
    } else {
      checkKeys(condRaw, ["kind"], condPath);
      map.winCondition = { kind: "rout" };
    }
  }
  return map;
}

export interface LoadedGame {
  game: GameDef;
  maps: MapDef[];
}

function stringList(raw: Record<string, unknown>, key: string, path: string): string[] {
  const list = raw[key];
  if (!Array.isArray(list)) fail(path, `"${key}" must be an array of strings`);
  list.forEach((entry, i) => {
    if (typeof entry !== "string" || entry.length === 0) fail(path, `"${key}"[${i}] must be a non-empty string`);
  });
  return list as string[];
}

export function loadGame(gameRaw: unknown, mapFiles: Record<string, unknown>): LoadedGame {
  const path = "game.json";
  checkKeys(
    gameRaw,
    ["title", "formatVersion", "chapters", "strings", "terrainLegend", "terrain", "classes", "items", "skills", "customCommands", "plugins", "sounds", "maps"],
    path,
  );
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
  const itemsRaw = game["items"];
  if (!Array.isArray(itemsRaw)) fail(path, `"items" must be an array`);
  const items = itemsRaw.map((entry, i) => {
    const def = loadItem(entry, `${path}: items[${i}]`);
    return def;
  });
  uniqueIds(items, path);
  const itemIds = new Set(items.map((i) => i.id));
  const skillsRaw = game["skills"];
  if (!Array.isArray(skillsRaw)) fail(path, `"skills" must be an array`);
  const skills = skillsRaw.map((entry, i) => loadSkill(entry, `${path}: skills[${i}]`));
  uniqueIds(skills, path);
  const skillIds = new Set(skills.map((s) => s.id));
  const customCommands = "customCommands" in game ? stringList(game, "customCommands", path) : [];
  const plugins = "plugins" in game ? stringList(game, "plugins", path) : [];
  const sounds = loadSounds(game, path);
  const classIds = new Set<string>();
  const classesRaw = game["classes"];
  if (!Array.isArray(classesRaw)) fail(path, `"classes" must be an array`);
  const classes = classesRaw.map((entry, i) => {
    const def = loadClass(entry, `${path}: classes[${i}]`, itemIds, skillIds);
    classIds.add(def.id);
    return def;
  });
  uniqueIds(classes, path);
  checkClassGraph(classes, path);
  if (!isObject(game["maps"])) fail(path, `"maps" must be an object of id -> file`);
  const maps: MapDef[] = [];
  for (const [mapId, file] of Object.entries(game["maps"] as Record<string, unknown>)) {
    if (typeof file !== "string") fail(path, `"maps"."${mapId}" must be a file path string`);
    if (!(mapId in mapFiles)) fail(path, `missing content for map "${mapId}" (${file})`);
    maps.push(loadMap(mapFiles[mapId], mapId, legend, classIds, itemIds, customCommands));
  }
  let chapters: string[] | undefined;
  if ("chapters" in game) {
    chapters = stringList(game, "chapters", path);
    const mapIds = new Set(maps.map((m) => m.id));
    for (const id of chapters) {
      if (!mapIds.has(id)) fail(path, `"chapters" references unknown map "${id}"`);
    }
    if (new Set(chapters).size !== chapters.length) fail(path, `"chapters" must not repeat a map`);
  }
  let strings: { fr?: Record<string, string>; en?: Record<string, string> } | undefined;
  if ("strings" in game) {
    if (!isObject(game["strings"])) fail(path, `"strings" must be an object of locale -> dictionary`);
    strings = {};
    for (const [localeKey, dict] of Object.entries(game["strings"] as Record<string, unknown>)) {
      if (localeKey !== "fr" && localeKey !== "en") fail(path, `"strings" locale must be "fr" or "en", got "${localeKey}"`);
      if (!isObject(dict)) fail(path, `"strings"."${localeKey}" must be an object`);
      const entries: Record<string, string> = {};
      for (const [key, value] of Object.entries(dict as Record<string, unknown>)) {
        if (typeof value !== "string") fail(path, `"strings"."${localeKey}"."${key}" must be a string`);
        entries[key] = value;
      }
      strings[localeKey as "fr" | "en"] = entries;
    }
  }
  return {
    game: {
      title: str(game, "title", path),
      formatVersion: 1,
      terrainLegend: legend,
      terrain,
      classes,
      items,
      skills,
      customCommands,
      plugins,
      sounds,
      maps: game["maps"] as Record<string, string>,
      ...(chapters ? { chapters } : {}),
      ...(strings ? { strings } : {}),
    },
    maps,
  };
}
