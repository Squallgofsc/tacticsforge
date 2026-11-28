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
}

export interface ClassDef {
  id: string;
  name: string;
  maxHp: number;
  attack: number;
  defense: number;
  moveRange: number;
  minRange: number;
  maxRange: number;
}

export type Side = "player" | "enemy";

export interface UnitSpawn {
  id: string;
  name: string;
  class: string;
  side: Side;
  x: number;
  y: number;
}

export interface MapDef {
  id: string;
  name: string;
  width: number;
  height: number;
  rows: string[];
  units: UnitSpawn[];
}

export interface GameDef {
  title: string;
  formatVersion: number;
  terrainLegend: Record<string, string>;
  terrain: TerrainDef[];
  classes: ClassDef[];
  maps: Record<string, string>;
}

export interface UnitState {
  id: string;
  name: string;
  classId: string;
  side: Side;
  x: number;
  y: number;
  hp: number;
  acted: boolean;
}

export type GameState = "playerPhase" | "enemyPhase" | "victory" | "defeat";
