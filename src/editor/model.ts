import type { ClassDef, EventCommand, GameDef, ItemDef, MapDef, SkillDef, TerrainDef, UnitSpawn } from "../core/types";

export function cloneGame(game: GameDef): GameDef {
  return structuredClone(game);
}

export function cloneMap(map: MapDef): MapDef {
  return structuredClone(map);
}

export function upsertClass(game: GameDef, cls: ClassDef): GameDef {
  const next = cloneGame(game);
  const index = next.classes.findIndex((c) => c.id === cls.id);
  if (index >= 0) next.classes[index] = cls;
  else next.classes.push(cls);
  return next;
}

export function classInUse(game: GameDef, maps: MapDef[], classId: string): string | null {
  for (const map of maps) {
    const unit = map.units.find((u) => u.class === classId);
    if (unit) return `${map.id} : unité "${unit.id}"`;
  }
  const promoting = game.classes.find((c) => c.promotion === classId);
  if (promoting) return `promotion de "${promoting.id}"`;
  return null;
}

export function upsertItem(game: GameDef, item: ItemDef): GameDef {
  const next = cloneGame(game);
  const index = next.items.findIndex((i) => i.id === item.id);
  if (index >= 0) next.items[index] = item;
  else next.items.push(item);
  return next;
}

export function itemUsage(game: GameDef, maps: MapDef[], itemId: string): string | null {
  const cls = game.classes.find((c) => c.items?.includes(itemId));
  if (cls) return `classe "${cls.id}"`;
  for (const map of maps) {
    const unit = map.units.find((u) => u.items?.includes(itemId));
    if (unit) return `${map.id} : unité "${unit.id}"`;
  }
  return null;
}

export function deleteItem(game: GameDef, itemId: string): GameDef {
  const next = cloneGame(game);
  next.items = next.items.filter((i) => i.id !== itemId);
  return next;
}

export function upsertSkill(game: GameDef, skill: SkillDef): GameDef {
  const next = cloneGame(game);
  const index = next.skills.findIndex((s) => s.id === skill.id);
  if (index >= 0) next.skills[index] = skill;
  else next.skills.push(skill);
  return next;
}

export function skillUsage(game: GameDef, _maps: MapDef[], skillId: string): string | null {
  const cls = game.classes.find((c) => c.skill === skillId);
  return cls ? `classe "${cls.id}"` : null;
}

export function deleteSkill(game: GameDef, skillId: string): GameDef {
  const next = cloneGame(game);
  next.skills = next.skills.filter((s) => s.id !== skillId);
  return next;
}

export function deleteClass(game: GameDef, classId: string): GameDef {
  return { ...game, classes: game.classes.filter((c) => c.id !== classId) };
}

const CHAR_POOL = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function freeLegendChar(game: GameDef): string {
  const used = new Set(Object.keys(game.terrainLegend));
  for (const char of CHAR_POOL) {
    if (!used.has(char)) return char;
  }
  throw new Error("no free legend character available");
}

export function upsertTerrain(game: GameDef, terrain: TerrainDef, legendChar?: string): GameDef {
  const next = cloneGame(game);
  const existingChar = Object.entries(next.terrainLegend).find(([, id]) => id === terrain.id)?.[0];
  const char = existingChar ?? legendChar ?? freeLegendChar(game);
  const index = next.terrain.findIndex((t) => t.id === terrain.id);
  if (index >= 0) next.terrain[index] = terrain;
  else next.terrain.push(terrain);
  next.terrainLegend[char] = terrain.id;
  return next;
}

export function terrainUsage(game: GameDef, maps: MapDef[], terrainId: string): string | null {
  const char = Object.entries(game.terrainLegend).find(([, id]) => id === terrainId)?.[0];
  if (!char) return null;
  for (const map of maps) {
    if (map.rows.some((row) => row.includes(char))) return `${map.id} : carte`;
  }
  return null;
}

export function deleteTerrain(game: GameDef, terrainId: string): GameDef {
  const next = cloneGame(game);
  next.terrain = next.terrain.filter((t) => t.id !== terrainId);
  for (const [char, id] of Object.entries(next.terrainLegend)) {
    if (id === terrainId) delete next.terrainLegend[char];
  }
  return next;
}

export function paintTile(map: MapDef, char: string, x: number, y: number): MapDef {
  if (y < 0 || y >= map.rows.length) return map;
  const row = map.rows[y];
  if (x < 0 || x >= row.length) return map;
  const next = cloneMap(map);
  next.rows[y] = row.slice(0, x) + char + row.slice(x + 1);
  return next;
}

export function unitAt(map: MapDef, x: number, y: number): UnitSpawn | undefined {
  return map.units.find((u) => u.x === x && u.y === y);
}

export function placeUnit(map: MapDef, spawn: UnitSpawn): MapDef {
  const next = cloneMap(map);
  next.units = next.units.filter((u) => (u.x !== spawn.x || u.y !== spawn.y) && u.id !== spawn.id);
  next.units.push(spawn);
  return next;
}

export function removeUnit(map: MapDef, x: number, y: number): MapDef {
  const next = cloneMap(map);
  next.units = next.units.filter((u) => u.x !== x || u.y !== y);
  return next;
}

export function resizeMap(map: MapDef, width: number, height: number, fillChar: string): MapDef {
  const next = cloneMap(map);
  const rows: string[] = [];
  for (let y = 0; y < height; y++) {
    const source = map.rows[y] ?? "";
    let row = "";
    for (let x = 0; x < width; x++) {
      row += source[x] ?? fillChar;
    }
    rows.push(row);
  }
  next.width = width;
  next.height = height;
  next.rows = rows;
  next.units = next.units.filter((u) => u.x < width && u.y < height);
  return next;
}

export type SimpleCommandType = "message" | "choice" | "setVariable" | "addVariable" | "if" | "objective" | "victory" | "defeat" | "nextChapter" | "promote" | "giveItem" | "custom";

export function newCommand(type: SimpleCommandType): EventCommand {
  switch (type) {
    case "message":
      return { type: "message", text: "Nouveau message" };
    case "choice":
      return { type: "choice", text: "Question ?", options: ["Option 1", "Option 2"], variable: "choix" };
    case "setVariable":
      return { type: "setVariable", name: "variable", value: "valeur" };
    case "addVariable":
      return { type: "addVariable", name: "compteur", value: 1 };
    case "if":
      return { type: "if", condition: { variable: "choix", op: "equals", value: "Option 1" }, then: [{ type: "message", text: "Branche alors" }] };
    case "objective":
      return { type: "objective", text: "Nouvel objectif" };
    case "promote":
      return { type: "promote", unit: "" };
    case "giveItem":
      return { type: "giveItem", unit: "", item: "" };
    case "custom":
      return { type: "custom", customType: "monType", args: {} };
    default:
      return { type } as EventCommand;
  }
}

export function newMapDraft(id: string, name: string, width: number, height: number, fill: string): MapDef {
  const rows: string[] = [];
  for (let y = 0; y < height; y++) rows.push(fill.repeat(width));
  return { id, name, width, height, rows, units: [], events: [] };
}

export function withoutMap(game: GameDef, maps: MapDef[], mapId: string): { game: GameDef; maps: MapDef[] } | null {
  if (maps.length <= 1) return null;
  const nextMaps = maps.filter((m) => m.id !== mapId);
  let nextGame: GameDef = { ...game };
  if (nextGame.chapters) {
    const chapters = nextGame.chapters.filter((c) => c !== mapId);
    nextGame = chapters.length > 0 ? { ...nextGame, chapters } : { ...nextGame, chapters: undefined };
  }
  return { game: nextGame, maps: nextMaps };
}

export function reorderChapters(game: GameDef, from: number, to: number): GameDef {
  const chapters = [...(game.chapters ?? [])];
  if (from < 0 || from >= chapters.length || to < 0 || to >= chapters.length) return game;
  const [moved] = chapters.splice(from, 1);
  chapters.splice(to, 0, moved);
  return { ...game, chapters };
}

export function chaptersWithout(game: GameDef, mapId: string): GameDef {
  if (!game.chapters) return game;
  const chapters = game.chapters.filter((c) => c !== mapId);
  return chapters.length > 0 ? { ...game, chapters } : { ...game, chapters: undefined };
}

export function withChapters(game: GameDef, chapters: string[]): GameDef {
  return { ...game, chapters };
}

export function freeMapId(maps: MapDef[]): string {
  let index = maps.length + 1;
  while (maps.some((m) => m.id === `carte-${index}`)) index++;
  return `carte-${index}`;
}
