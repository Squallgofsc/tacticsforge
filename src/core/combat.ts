import type { ClassDef, TerrainDef } from "./types";

export function computeDamage(attacker: ClassDef, defender: ClassDef, defenderTerrain: TerrainDef | undefined): number {
  const mitigation = defenderTerrain ? 1 - defenderTerrain.defenseBonus / 100 : 1;
  return Math.max(1, Math.round((attacker.attack - defender.defense) * mitigation));
}

export function canCounter(defender: ClassDef, distance: number): boolean {
  return distance >= defender.minRange && distance <= defender.maxRange;
}
