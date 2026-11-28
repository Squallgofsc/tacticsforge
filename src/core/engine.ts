import { canCounter, computeDamage } from "./combat";
import { manhattan, reachableTiles } from "./grid";
import type { ClassDef, GameDef, ItemDef, MapDef, TerrainDef, UnitState } from "./types";
import type { GameState } from "./types";

interface Battle {
  map: MapDef;
  units: UnitState[];
}

export class GameEngine {
  readonly game: GameDef;
  readonly maps: MapDef[];
  currentMapId: string;
  state: GameState = "playerPhase";
  selectedUnitId: string | null = null;
  private battles = new Map<string, Battle>();
  private reach = new Map<string, number>();
  private turn = 1;
  private deaths: UnitState[] = [];

  constructor(game: GameDef, maps: MapDef[], startMapId?: string) {
    this.game = game;
    this.maps = maps;
    for (const map of maps) {
      const units = map.units.map((spawn) => {
        const cls = this.classOf(spawn.class);
        const itemIds = spawn.items ?? cls.items ?? [];
        return {
          id: spawn.id,
          name: spawn.name,
          classId: spawn.class,
          side: spawn.side,
          x: spawn.x,
          y: spawn.y,
          hp: cls.maxHp,
          acted: false,
          items: itemIds.map((id) => ({ id, uses: this.initialUses(id) })),
          skillUsed: false,
          promoted: false,
        };
      });
      this.battles.set(map.id, { map, units });
    }
    this.currentMapId = startMapId ?? maps[0].id;
  }

  private initialUses(itemId: string): number {
    const def = this.itemOf(itemId);
    if (!def) return 0;
    if (def.kind === "consumable") return def.uses ?? 1;
    return Infinity;
  }

  get turnCount(): number {
    return this.turn;
  }

  get map(): MapDef {
    return this.battles.get(this.currentMapId)!.map;
  }

  get units(): UnitState[] {
    return this.battles.get(this.currentMapId)!.units;
  }

  classOf(classId: string): ClassDef {
    const def = this.game.classes.find((c) => c.id === classId);
    if (!def) throw new Error(`unknown class "${classId}"`);
    return def;
  }

  itemOf(itemId: string): ItemDef | undefined {
    return this.game.items.find((i) => i.id === itemId);
  }

  terrainOf(x: number, y: number): TerrainDef {
    const char = this.map.rows[y][x];
    const terrainId = this.game.terrainLegend[char];
    const def = this.game.terrain.find((t) => t.id === terrainId);
    if (!def) throw new Error(`unknown terrain "${terrainId}" at ${x},${y}`);
    return def;
  }

  unitAt(x: number, y: number): UnitState | undefined {
    return this.units.find((u) => u.x === x && u.y === y && u.hp > 0);
  }

  unitById(id: string): UnitState | undefined {
    return this.units.find((u) => u.id === id);
  }

  effectiveAttack(unit: UnitState): number {
    const cls = this.classOf(unit.classId);
    const best = unit.items.reduce((acc, slot) => {
      const item = this.itemOf(slot.id);
      return item?.kind === "weapon" ? Math.max(acc, item.attack ?? 0) : acc;
    }, 0);
    return cls.attack + best;
  }

  effectiveDefense(unit: UnitState): number {
    const cls = this.classOf(unit.classId);
    const best = unit.items.reduce((acc, slot) => {
      const item = this.itemOf(slot.id);
      return item?.kind === "armor" ? Math.max(acc, item.defense ?? 0) : acc;
    }, 0);
    return cls.defense + best;
  }

  maxHpOf(unit: UnitState): number {
    return this.classOf(unit.classId).maxHp;
  }

  selectUnit(id: string): void {
    const unit = this.unitById(id);
    if (!unit || unit.side !== "player" || unit.acted || this.state !== "playerPhase") return;
    this.selectedUnitId = id;
    this.reach = reachableTiles(
      unit.x,
      unit.y,
      this.classOf(unit.classId).moveRange,
      (x, y) => (this.inBounds(x, y) ? this.terrainOf(x, y).moveCost : 0),
      (x, y) => this.unitAt(x, y) !== undefined,
    );
  }

  clearSelection(): void {
    this.selectedUnitId = null;
    this.reach.clear();
  }

  get selectedUnit(): UnitState | null {
    return this.selectedUnitId ? (this.unitById(this.selectedUnitId) ?? null) : null;
  }

  get reachable(): Map<string, number> {
    return this.reach;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.map.width && y < this.map.height;
  }

  canMoveTo(x: number, y: number): boolean {
    return this.reach.has(`${x},${y}`) && this.unitAt(x, y) === undefined;
  }

  moveTo(x: number, y: number): boolean {
    const unit = this.selectedUnit;
    if (!unit || !this.canMoveTo(x, y)) return false;
    unit.x = x;
    unit.y = y;
    this.reach.clear();
    return true;
  }

  attackDistance(attacker: UnitState, target: UnitState): number {
    return manhattan(attacker, target);
  }

  canAttack(attacker: UnitState, target: UnitState): boolean {
    if (target.side === attacker.side || target.hp <= 0) return false;
    const cls = this.classOf(attacker.classId);
    const distance = this.attackDistance(attacker, target);
    return distance >= cls.minRange && distance <= cls.maxRange;
  }

  attack(attackerId: string, targetId: string): void {
    const attacker = this.unitById(attackerId);
    const target = this.unitById(targetId);
    if (!attacker || !target || !this.canAttack(attacker, target)) return;
    this.performAttack(attacker, target);
    attacker.acted = true;
    this.clearSelection();
    this.checkOutcome();
  }

  canUseSkill(unit: UnitState): boolean {
    return !unit.skillUsed && this.classOf(unit.classId).skill !== undefined;
  }

  skillOf(unit: UnitState) {
    const skillId = this.classOf(unit.classId).skill;
    return skillId ? this.game.skills.find((s) => s.id === skillId) : undefined;
  }

  useSkill(unitId: string, targetId?: string): void {
    const unit = this.unitById(unitId);
    const skill = unit ? this.skillOf(unit) : undefined;
    if (!unit || !skill || unit.skillUsed || unit.hp <= 0) return;
    if (skill.kind === "strike") {
      const target = targetId ? this.unitById(targetId) : undefined;
      if (!target || !this.canAttack(unit, target)) return;
      this.performAttack(unit, target, skill.power);
    } else {
      unit.hp = Math.min(this.maxHpOf(unit), unit.hp + skill.power);
    }
    unit.skillUsed = true;
    unit.acted = true;
    this.clearSelection();
    this.checkOutcome();
  }

  useItem(unitId: string, itemId: string): void {
    const unit = this.unitById(unitId);
    if (!unit || this.state !== "playerPhase") return;
    const slot = unit.items.find((s) => s.id === itemId);
    const def = this.itemOf(itemId);
    if (!slot || !def || def.kind !== "consumable" || slot.uses <= 0) return;
    unit.hp = Math.min(this.maxHpOf(unit), unit.hp + (def.heal ?? 0));
    slot.uses -= 1;
    if (slot.uses <= 0) unit.items = unit.items.filter((s) => s !== slot);
  }

  giveItem(unitId: string, itemId: string, uses?: number): void {
    const unit = this.unitById(unitId);
    const def = this.itemOf(itemId);
    if (!unit || !def) return;
    const count = uses ?? (def.kind === "consumable" ? def.uses ?? 1 : Infinity);
    const slot = unit.items.find((s) => s.id === itemId);
    if (slot) slot.uses += count;
    else unit.items.push({ id: itemId, uses: count });
  }

  promote(unitId: string): void {
    const unit = this.unitById(unitId);
    if (!unit || unit.promoted) return;
    const targetClassId = this.classOf(unit.classId).promotion;
    if (!targetClassId) return;
    const ratio = unit.hp / this.maxHpOf(unit);
    unit.classId = targetClassId;
    unit.promoted = true;
    unit.hp = Math.max(1, Math.round(ratio * this.maxHpOf(unit)));
  }

  private performAttack(attacker: UnitState, target: UnitState, bonus = 0): void {
    target.hp = Math.max(
      0,
      target.hp - computeDamage(this.effectiveAttack(attacker) + bonus, this.effectiveDefense(target), this.terrainOf(target.x, target.y).defenseBonus),
    );
    if (target.hp === 0) this.deaths.push(target);
    if (target.hp > 0) {
      const targetClass = this.classOf(target.classId);
      if (canCounter(targetClass.minRange, targetClass.maxRange, this.attackDistance(attacker, target))) {
        attacker.hp = Math.max(
          0,
          attacker.hp - computeDamage(this.effectiveAttack(target), this.effectiveDefense(attacker), this.terrainOf(attacker.x, attacker.y).defenseBonus),
        );
        if (attacker.hp === 0) this.deaths.push(attacker);
      }
    }
  }

  drainDeaths(): UnitState[] {
    return this.deaths.splice(0);
  }

  wait(): void {
    const unit = this.selectedUnit;
    if (!unit) return;
    unit.acted = true;
    this.clearSelection();
  }

  endTurn(): void {
    if (this.state !== "playerPhase") return;
    this.clearSelection();
    for (const unit of this.units) unit.acted = false;
    this.state = "enemyPhase";
    this.enemyTurn();
    if (this.state === "enemyPhase") {
      this.turn += 1;
      this.state = "playerPhase";
    }
  }

  private enemyTurn(): void {
    for (const enemy of this.units.filter((u) => u.side === "enemy" && u.hp > 0)) {
      const targets = this.units.filter((u) => u.side === "player" && u.hp > 0);
      if (targets.length === 0) return;
      const cls = this.classOf(enemy.classId);
      const reach = reachableTiles(
        enemy.x,
        enemy.y,
        cls.moveRange,
        (x, y) => (this.inBounds(x, y) ? this.terrainOf(x, y).moveCost : 0),
        (x, y) => this.unitAt(x, y) !== undefined,
      );
      let best: { x: number; y: number; target: UnitState } | null = null;
      let bestDistance = Infinity;
      for (const key of reach.keys()) {
        const [x, y] = key.split(",").map(Number);
        for (const target of targets) {
          const distance = manhattan({ x, y }, target);
          if (distance >= cls.minRange && distance <= cls.maxRange && distance < bestDistance) {
            bestDistance = distance;
            best = { x, y, target };
          }
        }
      }
      if (best) {
        enemy.x = best.x;
        enemy.y = best.y;
        this.performAttack(enemy, best.target);
        this.checkOutcome();
        if (this.state !== "enemyPhase") return;
        continue;
      }
      let bestKey: string | null = null;
      let bestTravel = Infinity;
      for (const key of reach.keys()) {
        const [x, y] = key.split(",").map(Number);
        if (this.unitAt(x, y)) continue;
        const nearest = Math.min(...targets.map((t) => manhattan({ x, y }, t)));
        if (nearest < bestTravel) {
          bestTravel = nearest;
          bestKey = key;
        }
      }
      if (bestKey) {
        const [x, y] = bestKey.split(",").map(Number);
        enemy.x = x;
        enemy.y = y;
      }
    }
  }

  private checkOutcome(): void {
    const playersAlive = this.units.some((u) => u.side === "player" && u.hp > 0);
    const enemiesAlive = this.units.some((u) => u.side === "enemy" && u.hp > 0);
    if (!playersAlive) this.state = "defeat";
    else if (!enemiesAlive) this.state = "victory";
  }
}
