import { loadEvents, validateEventMapRefs } from "./events";
import { configureLanguages, type LocalizedText } from "./localized";
import type { ClassDef, GameDef, GrowthDef, ItemDef, LoseConditionDef, MapDef, MotionType, ReinforcementSpawn, Side, SkillDef, TerrainDef, UnitSpawn, WinConditionDef } from "./types";
import { SOUND_KEYS } from "./types";
import { checkKeys, fail, hexColor, int, isObject, oneOf, ref, str, uniqueIds, ValidationError } from "./validate";

export { ValidationError };

function optStr(obj: Record<string, unknown>, key: string, path: string): string | undefined {
  if (!(key in obj)) return undefined;
  const value = obj[key];
  if (typeof value !== "string" || value.length === 0) fail(path, `"${key}" must be a non-empty string`);
  return value;
}

function loadLanguages(game: Record<string, unknown>, path: string): string[] {
  if (!("languages" in game)) return ["fr"];
  const list = game["languages"];
  if (!Array.isArray(list)) fail(path, `"languages" must be an array of language codes`);
  if (list.length < 1 || list.length > 5) fail(path, `"languages" must contain between 1 and 5 codes, got ${list.length}`);
  const languages: string[] = [];
  for (const [i, entry] of list.entries()) {
    if (typeof entry !== "string" || !/^[a-z]{2}(-[A-Za-z]{2})?$/.test(entry)) {
      fail(path, `"languages"[${i}] must be a language code like "fr", "en" or "pt-BR", got ${JSON.stringify(entry)}`);
    }
    if (languages.includes(entry)) fail(path, `"languages" must not repeat "${entry}"`);
    languages.push(entry);
  }
  return languages;
}

function localized(obj: Record<string, unknown>, key: string, path: string, languages: string[]): LocalizedText {
  const value = obj[key];
  if (typeof value === "string") {
    if (value.length === 0) fail(path, `"${key}" must be a non-empty string`);
    return value;
  }
  if (!isObject(value)) fail(path, `"${key}" must be a string or an object of language -> text`);
  const entries = Object.entries(value);
  if (entries.length === 0) fail(path, `"${key}" must contain at least one language`);
  const out: Record<string, string> = {};
  for (const [lang, text] of entries) {
    if (!languages.includes(lang)) {
      fail(path, `"${key}"."${lang}" is not a declared language (expected one of ${languages.join(", ")})`);
    }
    if (typeof text !== "string" || text.length === 0) fail(path, `"${key}"."${lang}" must be a non-empty string`);
    out[lang] = text;
  }
  return out;
}

function loadTerrain(raw: unknown, path: string, languages: string[]): TerrainDef {
  checkKeys(raw, ["id", "name", "color", "moveCost", "defenseBonus", "sprite"], path);
  const terrain: TerrainDef = {
    id: str(raw, "id", path),
    name: localized(raw, "name", path, languages),
    color: hexColor(raw, "color", path),
    moveCost: int(raw, "moveCost", path, 0, 9999),
    defenseBonus: int(raw, "defenseBonus", path, 0, 100),
  };
  const sprite = optStr(raw, "sprite", path);
  if (sprite) terrain.sprite = sprite;
  return terrain;
}

function loadMotion(obj: Record<string, unknown>, path: string): MotionType | undefined {
  if (!("motion" in obj)) return undefined;
  return oneOf(obj, "motion", path, ["slash", "shot", "magic"]) as MotionType;
}

function loadItem(raw: unknown, path: string, languages: string[]): ItemDef {
  checkKeys(raw, ["id", "name", "kind", "icon", "attack", "defense", "heal", "uses", "motion"], path);
  const kind = oneOf(raw, "kind", path, ["weapon", "armor", "consumable"]) as ItemDef["kind"];
  const item: ItemDef = { id: str(raw, "id", path), name: localized(raw, "name", path, languages), kind };
  if (kind === "weapon") item.attack = int(raw, "attack", path, 0, 9999);
  if (kind === "armor") item.defense = int(raw, "defense", path, 0, 9999);
  if (kind === "consumable") {
    item.heal = int(raw, "heal", path, 1, 9999);
    item.uses = "uses" in raw ? int(raw, "uses", path, 1, 99) : 1;
  }
  const icon = optStr(raw, "icon", path);
  if (icon) item.icon = icon;
  const motion = loadMotion(raw, path);
  if (motion) item.motion = motion;
  return item;
}

function loadSkill(raw: unknown, path: string, languages: string[]): SkillDef {
  checkKeys(raw, ["id", "name", "kind", "icon", "power", "motion"], path);
  const skill: SkillDef = {
    id: str(raw, "id", path),
    name: localized(raw, "name", path, languages),
    kind: oneOf(raw, "kind", path, ["strike", "heal"]) as SkillDef["kind"],
    power: int(raw, "power", path, 0, 9999),
  };
  const icon = optStr(raw, "icon", path);
  if (icon) skill.icon = icon;
  const motion = loadMotion(raw, path);
  if (motion) skill.motion = motion;
  return skill;
}

function loadClass(raw: unknown, path: string, items: Set<string>, skills: Set<string>, languages: string[]): ClassDef {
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
    name: localized(raw, "name", path, languages),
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
  languages: string[],
): UnitSpawn {
  checkKeys(raw, ["id", "name", "class", "side", "x", "y", "items", "level", "xp", "growth", "xpRate"], path);
  const x = int(raw, "x", path, 0, width - 1);
  const y = int(raw, "y", path, 0, height - 1);
  const unit: UnitSpawn = {
    id: str(raw, "id", path),
    name: localized(raw, "name", path, languages),
    class: ref(raw, "class", path, classes, "class"),
    side: oneOf(raw, "side", path, ["player", "enemy", "npc"]) as Side,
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
  if ("level" in raw) unit.level = int(raw, "level", path, 1, 10);
  if ("xp" in raw) unit.xp = int(raw, "xp", path, 0, 99);
  if ("growth" in raw) unit.growth = loadGrowth(raw["growth"], path);
  if ("xpRate" in raw) unit.xpRate = int(raw, "xpRate", path, 1, 1000);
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
  languages: string[],
): MapDef {
  const path = `maps/${mapId}.json`;
  checkKeys(
    raw,
    ["name", "width", "height", "rows", "units", "events", "music", "winCondition", "loseCondition", "reinforcements", "shop", "prep", "clearPoints"],
    path,
  );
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
  const units = unitsRaw.map((entry, i) => loadUnit(entry, `${path}: units[${i}]`, classes, items, width, height, languages));
  let reinforcements: ReinforcementSpawn[] = [];
  if ("reinforcements" in raw) {
    const list = raw["reinforcements"];
    if (!Array.isArray(list)) fail(path, `"reinforcements" must be an array`);
    reinforcements = list.map((entry, i) => {
      const entryPath = `${path}: reinforcements[${i}]`;
      if (!isObject(entry)) fail(entryPath, "expected an object");
      checkKeys(entry, ["id", "name", "class", "side", "x", "y", "items", "level", "xp", "growth", "xpRate", "turn"], entryPath);
      const turn = int(entry, "turn", entryPath, 1, 9999);
      const copy = { ...entry };
      delete copy["turn"];
      const spawn = loadUnit(copy, entryPath, classes, items, width, height, languages);
      return { ...spawn, turn };
    });
  }
  uniqueIds([...units, ...reinforcements], path);
  const unitIds = new Set([...units, ...reinforcements].map((u) => u.id));
  const events = "events" in raw ? loadEvents(raw["events"], `${path}: events`, unitIds, customCommands, languages) : [];
  const map: MapDef = { id: mapId, name: localized(raw, "name", path, languages), width, height, rows: rows as string[], units, events };
  const music = optStr(raw, "music", path);
  if (music) map.music = music;
  if (reinforcements.length > 0) map.reinforcements = reinforcements;
  if ("winCondition" in raw) {
    map.winCondition = loadWinCondition(raw["winCondition"], `${path}: winCondition`, unitIds);
  }
  if ("loseCondition" in raw) {
    map.loseCondition = loadLoseCondition(raw["loseCondition"], `${path}: loseCondition`, unitIds);
  }
  if ("shop" in raw) {
    const list = raw["shop"];
    if (!Array.isArray(list)) fail(path, `"shop" must be an array`);
    map.shop = list.map((entry, i) => {
      const entryPath = `${path}: shop[${i}]`;
      checkKeys(entry, ["item", "price"], entryPath);
      const record = entry as Record<string, unknown>;
      return { item: ref(record, "item", entryPath, items, "item"), price: int(record, "price", entryPath, 0, 999999) };
    });
  }
  if ("prep" in raw) {
    if (typeof raw["prep"] !== "boolean") fail(path, `"prep" must be a boolean`);
    map.prep = raw["prep"] as boolean;
  }
  if ("clearPoints" in raw) map.clearPoints = int(raw, "clearPoints", path, 0, 999999);
  return map;
}

function loadWinCondition(raw: unknown, condPath: string, unitIds: Set<string>): WinConditionDef {
  if (!isObject(raw)) fail(condPath, "expected an object");
  const kind = oneOf(raw, "kind", condPath, ["rout", "boss", "survive", "defend", "escape"]);
  if (kind === "boss") {
    checkKeys(raw, ["kind", "unit"], condPath);
    return { kind: "boss", unit: ref(raw, "unit", condPath, unitIds, "unit") };
  }
  if (kind === "survive") {
    checkKeys(raw, ["kind", "turns"], condPath);
    return { kind: "survive", turns: int(raw, "turns", condPath, 1, 999) };
  }
  if (kind === "defend") {
    checkKeys(raw, ["kind", "unit", "turns"], condPath);
    return { kind: "defend", unit: ref(raw, "unit", condPath, unitIds, "unit"), turns: int(raw, "turns", condPath, 1, 999) };
  }
  if (kind === "escape") {
    checkKeys(raw, ["kind", "unit", "x", "y"], condPath);
    return {
      kind: "escape",
      unit: ref(raw, "unit", condPath, unitIds, "unit"),
      x: int(raw, "x", condPath, 0, 16383),
      y: int(raw, "y", condPath, 0, 16383),
    };
  }
  checkKeys(raw, ["kind"], condPath);
  return { kind: "rout" };
}

function loadLoseCondition(raw: unknown, condPath: string, unitIds: Set<string>): LoseConditionDef {
  if (!isObject(raw)) fail(condPath, "expected an object");
  const kind = oneOf(raw, "kind", condPath, ["unitDead", "turnsOver"]);
  if (kind === "unitDead") {
    checkKeys(raw, ["kind", "unit"], condPath);
    return { kind: "unitDead", unit: ref(raw, "unit", condPath, unitIds, "unit") };
  }
  checkKeys(raw, ["kind", "turns"], condPath);
  return { kind: "turnsOver", turns: int(raw, "turns", condPath, 1, 999) };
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
    ["title", "languages", "formatVersion", "chapters", "strings", "terrainLegend", "terrain", "classes", "items", "skills", "customCommands", "plugins", "sounds", "maps", "startPoints", "credits"],
    path,
  );
  const game = gameRaw as Record<string, unknown>;
  if (game["formatVersion"] !== 1) fail(path, `"formatVersion" must be 1, got ${String(game["formatVersion"])}`);
  const languages = loadLanguages(game, path);
  configureLanguages(languages);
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
    const def = loadTerrain(entry, `${path}: terrain[${i}]`, languages);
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
    const def = loadItem(entry, `${path}: items[${i}]`, languages);
    return def;
  });
  uniqueIds(items, path);
  const itemIds = new Set(items.map((i) => i.id));
  const skillsRaw = game["skills"];
  if (!Array.isArray(skillsRaw)) fail(path, `"skills" must be an array`);
  const skills = skillsRaw.map((entry, i) => loadSkill(entry, `${path}: skills[${i}]`, languages));
  uniqueIds(skills, path);
  const skillIds = new Set(skills.map((s) => s.id));
  const customCommands = "customCommands" in game ? stringList(game, "customCommands", path) : [];
  const plugins = "plugins" in game ? stringList(game, "plugins", path) : [];
  const sounds = loadSounds(game, path);
  const classIds = new Set<string>();
  const classesRaw = game["classes"];
  if (!Array.isArray(classesRaw)) fail(path, `"classes" must be an array`);
  const classes = classesRaw.map((entry, i) => {
    const def = loadClass(entry, `${path}: classes[${i}]`, itemIds, skillIds, languages);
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
    maps.push(loadMap(mapFiles[mapId], mapId, legend, classIds, itemIds, customCommands, languages));
  }
  let chapters: string[] | undefined;
  const mapIds = new Set(maps.map((m) => m.id));
  if ("chapters" in game) {
    chapters = stringList(game, "chapters", path);
    for (const id of chapters) {
      if (!mapIds.has(id)) fail(path, `"chapters" references unknown map "${id}"`);
    }
    if (new Set(chapters).size !== chapters.length) fail(path, `"chapters" must not repeat a map`);
  }
  for (const map of maps) {
    validateEventMapRefs(map.events, mapIds, `maps/${map.id}.json`);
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
      title: localized(game, "title", path, languages),
      languages,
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
      ...("startPoints" in game ? { startPoints: int(game, "startPoints", path, 0, 999999) } : {}),
      ...("credits" in game ? { credits: stringList(game, "credits", path) } : {}),
    },
    maps,
  };
}
