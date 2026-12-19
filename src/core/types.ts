import type { LocalizedText } from "./localized";

export type { LocalizedText };

export interface Vec2 {
  x: number;
  y: number;
}

export interface TerrainDef {
  id: string;
  name: LocalizedText;
  color: string;
  moveCost: number;
  defenseBonus: number;
  sprite?: string;
}

export type ItemKind = "weapon" | "armor" | "consumable";

export type MotionType = "slash" | "shot" | "magic";

export interface ItemDef {
  id: string;
  name: LocalizedText;
  kind: ItemKind;
  icon?: string;
  attack?: number;
  defense?: number;
  heal?: number;
  uses?: number;
  motion?: MotionType;
}

export type SkillKind = "strike" | "heal";

export interface SkillDef {
  id: string;
  name: LocalizedText;
  kind: SkillKind;
  icon?: string;
  power: number;
  motion?: MotionType;
}

export interface GrowthDef {
  maxHp?: number;
  attack?: number;
  defense?: number;
}

export interface ClassDef {
  id: string;
  name: LocalizedText;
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

export type Side = "player" | "enemy" | "npc";

export interface UnitSpawn {
  id: string;
  name: LocalizedText;
  class: string;
  side: Side;
  x: number;
  y: number;
  items?: string[];
  level?: number;
  xp?: number;
  growth?: GrowthDef;
  xpRate?: number;
}

export type ReinforcementSpawn = UnitSpawn & { turn: number };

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

export type EventCondition =
  | { kind: "variable"; variable: string; op: ConditionOp; value: VariableValue }
  | { kind: "unitDead"; unit: string }
  | { kind: "unitAlive"; unit: string }
  | { kind: "turn"; atLeast?: number; atMost?: number };

type MessageCommand = { type: "message"; text: LocalizedText; speaker?: string; position?: "top" | "bottom" };
type ChoiceCommand = { type: "choice"; text: LocalizedText; options: LocalizedText[]; variable: string; speaker?: string; position?: "top" | "bottom" };
type SetVariableCommand = { type: "setVariable"; name: string; value: VariableValue };
type AddVariableCommand = { type: "addVariable"; name: string; value: number };
type IfCommand = { type: "if"; condition: ConditionDef; then: EventCommand[]; else?: EventCommand[] };
type ObjectiveCommand = { type: "objective"; text: LocalizedText };
type VictoryCommand = { type: "victory" };
type DefeatCommand = { type: "defeat" };
type NextChapterCommand = { type: "nextChapter" };
type GoToChapterCommand = { type: "goToChapter"; map: string };
type PromoteCommand = { type: "promote"; unit: string };
type GiveItemCommand = { type: "giveItem"; unit: string; item: string; uses?: number };
type SpawnCommand = { type: "spawn"; unit: string };
type ShakeCommand = { type: "shake"; duration?: number; strength?: number };
type CustomCommand = { type: "custom"; customType: string; args: Record<string, unknown> };

export type BaseEventCommand =
  | MessageCommand
  | ChoiceCommand
  | SetVariableCommand
  | AddVariableCommand
  | IfCommand
  | ObjectiveCommand
  | VictoryCommand
  | DefeatCommand
  | NextChapterCommand
  | GoToChapterCommand
  | PromoteCommand
  | GiveItemCommand
  | SpawnCommand
  | ShakeCommand
  | CustomCommand;

export type EventCommand = BaseEventCommand & { when?: EventCondition[] };

export interface MapEvent {
  id: string;
  trigger: TriggerDef;
  commands: EventCommand[];
  conditions?: EventCondition[];
}

export type WinConditionDef =
  | { kind: "rout" }
  | { kind: "boss"; unit: string }
  | { kind: "survive"; turns: number }
  | { kind: "defend"; unit: string; turns: number }
  | { kind: "escape"; unit: string; x: number; y: number };

export type LoseConditionDef = { kind: "unitDead"; unit: string } | { kind: "turnsOver"; turns: number };

export interface ShopEntry {
  item: string;
  price: number;
}

export interface MapDef {
  id: string;
  name: LocalizedText;
  width: number;
  height: number;
  rows: string[];
  units: UnitSpawn[];
  events: MapEvent[];
  music?: string;
  winCondition?: WinConditionDef;
  loseCondition?: LoseConditionDef;
  reinforcements?: ReinforcementSpawn[];
  shop?: ShopEntry[];
  prep?: boolean;
  clearPoints?: number;
}

export interface GameDef {
  title: LocalizedText;
  languages?: string[];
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
  startPoints?: number;
  credits?: string[];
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
  name: LocalizedText;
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
  xpRate?: number;
  growthOverride?: GrowthDef;
}

export type GameState = "playerPhase" | "enemyPhase" | "chapterComplete" | "victory" | "defeat";
