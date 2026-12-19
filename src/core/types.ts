export interface Vec2 {
  x: number;
  y: number;
}

export interface TerrainDef {
  id: string;
  name: string;
  color: string;
  moveCost: number;
  defenseBonus: number;
  sprite?: string;
}

export type ItemKind = "weapon" | "armor" | "consumable";

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  icon?: string;
  attack?: number;
  defense?: number;
  heal?: number;
  uses?: number;
}

export type SkillKind = "strike" | "heal";

export interface SkillDef {
  id: string;
  name: string;
  kind: SkillKind;
  icon?: string;
  power: number;
}

export interface GrowthDef {
  maxHp?: number;
  attack?: number;
  defense?: number;
}

export interface ClassDef {
  id: string;
  name: string;
  color?: string;
  sprite?: string;
  portrait?: string;
  maxHp: number;
  attack: number;
  defense: number;
  moveRange: number;
  minRange: number;
  maxRange: number;
  items?: string[];
  skill?: string;
  promotion?: string;
  growth?: GrowthDef;
}

export type Side = "player" | "enemy";

export interface UnitSpawn {
  id: string;
  name: string;
  class: string;
  side: Side;
  x: number;
  y: number;
  items?: string[];
}

export type VariableValue = string | number | boolean;

export interface TriggerDef {
  kind: "mapStart" | "turnStart" | "tileVisit" | "unitDeath";
  turn?: number;
  side?: Side;
  x?: number;
  y?: number;
  unit?: string;
}

export type ConditionOp = "equals" | "greaterThan" | "lessThan";

export interface ConditionDef {
  variable: string;
  op: ConditionOp;
  value: VariableValue;
}

export type EventCommand =
  | { type: "message"; text: string; speaker?: string }
  | { type: "choice"; text: string; options: string[]; variable: string; speaker?: string }
  | { type: "setVariable"; name: string; value: VariableValue }
  | { type: "addVariable"; name: string; value: number }
  | { type: "if"; condition: ConditionDef; then: EventCommand[]; else?: EventCommand[] }
  | { type: "objective"; text: string }
  | { type: "victory" }
  | { type: "defeat" }
  | { type: "nextChapter" }
  | { type: "promote"; unit: string }
  | { type: "giveItem"; unit: string; item: string; uses?: number }
  | { type: "custom"; customType: string; args: Record<string, unknown> };

export interface MapEvent {
  id: string;
  trigger: TriggerDef;
  commands: EventCommand[];
}

export type WinConditionDef = { kind: "rout" } | { kind: "boss"; unit: string };

export interface MapDef {
  id: string;
  name: string;
  width: number;
  height: number;
  rows: string[];
  units: UnitSpawn[];
  events: MapEvent[];
  music?: string;
  winCondition?: WinConditionDef;
}

export interface GameDef {
  title: string;
  formatVersion: number;
  terrainLegend: Record<string, string>;
  terrain: TerrainDef[];
  classes: ClassDef[];
  items: ItemDef[];
  skills: SkillDef[];
  customCommands: string[];
  plugins: string[];
  sounds: Record<string, string>;
  maps: Record<string, string>;
  chapters?: string[];
  strings?: { fr?: Record<string, string>; en?: Record<string, string> };
}

export const SOUND_KEYS = [
  "select",
  "move",
  "attack",
  "attackBow",
  "death",
  "heal",
  "item",
  "promote",
  "turnStart",
  "cancel",
  "victory",
  "defeat",
] as const;

export interface UnitState {
  id: string;
  name: string;
  classId: string;
  side: Side;
  x: number;
  y: number;
  hp: number;
  acted: boolean;
  moved: boolean;
  items: { id: string; uses: number }[];
  skillUsed: boolean;
  promoted: boolean;
  level: number;
  xp: number;
  xpTotal: number;
  bonus: { maxHp: number; attack: number; defense: number };
}

export type GameState = "playerPhase" | "enemyPhase" | "chapterComplete" | "victory" | "defeat";
