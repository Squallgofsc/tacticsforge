export function computeDamage(attack: number, defense: number, defenseBonus = 0): number {
  const mitigation = 1 - defenseBonus / 100;
  return Math.max(1, Math.round((attack - defense) * mitigation));
}

export function canCounter(minRange: number, maxRange: number, distance: number): boolean {
  return distance >= minRange && distance <= maxRange;
}
