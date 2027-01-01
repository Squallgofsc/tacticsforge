import { canCounter, computeDamage } from "./combat";
import { manhattan, reachableTiles } from "./grid";
import type { ClassDef, GameDef, GrowthDef, ItemDef, MapDef, MotionType, ReinforcementSpawn, TerrainDef, UnitSpawn, UnitState } from "./types";
import type { GameState } from "./types";

export interface UnitSave {
  id: string;
  classId: string;
  x: number;
  y: number;
  hp: number;
  acted: boolean;
  items: Array<{ id: string; uses: number | null }>;
  skillUsed: boolean;
  promoted: boolean;
  moved?: boolean;
  level?: number;
  xp?: number;
  xpTotal?: number;
  bonus?: { maxHp: number; attack: number; defense: number };
  xpRate?: number;
  growthOverride?: GrowthDef;
}

export const LEVEL_CAP = 10;
export const XP_PER_LEVEL = 100;
export const XP_PER_HIT = 10;
export const XP_PER_KILL = 30;

export interface LevelRecord {
  id: string;
  from: number;
  to: number;
  gains: string[];
}

export interface XpRecord {
  id: string;
  amount: number;
}

export interface BattleRecord {
  attackerId: string;
  targetId: string;
  motion: MotionType;
}

export interface EngineSave {
  currentMapId: string;
  turn: number;
  state: GameState;
  battles: Record<string, UnitSave[]>;
  points?: number;
  chapterOverride?: string | null;
  spawned?: Record<string, string[]>;
}

interface MoveRecord {
  unitId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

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
  private moveLog: MoveRecord[] = [];
  private hitLog: string[] = [];
  private levelLog: LevelRecord[] = [];
  private xpLog: XpRecord[] = [];
  private pendingMove: { unitId: string; x: number; y: number } | null = null;
  private previewId: string | null = null;
  private previewReach = new Map<string, number>();
  private previewThreat = new Set<string>();
  private fogOn = false;
  private visibleTiles = new Set<string>();
  private points: number;
  private chapterOverride: string | null = null;
  private pendingReinforcements = new Map<string, ReinforcementSpawn[]>();
  private spawnedReinforcements = new Map<string, Set<string>>();
  private mapXp = new Map<string, number>();
  private battleLog: BattleRecord[] = [];
  private random: () => number;

  constructor(game: GameDef, maps: MapDef[], startMapId?: string, random: () => number = Math.random) {
    this.game = game;
    this.maps = maps;
    this.random = random;
    this.points = game.startPoints ?? 0;
    for (const map of maps) {
      const units = map.units.map((spawn) => this.createUnitState(spawn));
      this.battles.set(map.id, { map, units });
      this.pendingReinforcements.set(map.id, [...(map.reinforcements ?? [])]);
      this.spawnedReinforcements.set(map.id, new Set());
    }
    this.currentMapId = startMapId ?? maps[0].id;
  }

  private createUnitState(spawn: UnitSpawn): UnitState {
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
      moved: false,
      items: itemIds.map((id) => ({ id, uses: this.initialUses(id) })),
      skillUsed: false,
      promoted: false,
      level: spawn.level ?? 1,
      xp: spawn.xp ?? 0,
      xpTotal: spawn.xp ?? 0,
      bonus: { maxHp: 0, attack: 0, defense: 0 },
      xpRate: spawn.xpRate,
      growthOverride: spawn.growth,
    };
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
    return cls.attack + unit.bonus.attack + best;
  }

  effectiveDefense(unit: UnitState): number {
    const cls = this.classOf(unit.classId);
    const best = unit.items.reduce((acc, slot) => {
      const item = this.itemOf(slot.id);
      return item?.kind === "armor" ? Math.max(acc, item.defense ?? 0) : acc;
    }, 0);
    return cls.defense + unit.bonus.defense + best;
  }

  maxHpOf(unit: UnitState): number {
    return this.classOf(unit.classId).maxHp + unit.bonus.maxHp;
  }

  private blockedFor(mover: UnitState, x: number, y: number): boolean {
    const occupant = this.unitAt(x, y);
    return occupant !== undefined && occupant.side !== mover.side;
  }

  selectUnit(id: string): void {
    const unit = this.unitById(id);
    if (!unit || unit.side !== "player" || unit.acted || this.state !== "playerPhase") return;
    this.selectedUnitId = id;
    this.reach = unit.moved
      ? new Map<string, number>()
      : reachableTiles(
          unit.x,
          unit.y,
          this.classOf(unit.classId).moveRange,
          (x, y) => (this.inBounds(x, y) ? this.terrainOf(x, y).moveCost : 0),
          (x, y) => this.blockedFor(unit, x, y),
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
    if (!unit || unit.moved || !this.canMoveTo(x, y)) return false;
    if (!this.pendingMove) this.pendingMove = { unitId: unit.id, x: unit.x, y: unit.y };
    this.moveLog.push({ unitId: unit.id, fromX: unit.x, fromY: unit.y, toX: x, toY: y });
    unit.x = x;
    unit.y = y;
    unit.moved = true;
    this.reach.clear();
    this.computeFog();
    return true;
  }

  commitMove(): void {
    this.pendingMove = null;
  }

  get pendingMoveOrigin(): { unitId: string; x: number; y: number } | null {
    return this.pendingMove;
  }

  inspect(id: string): void {
    const unit = this.unitById(id);
    if (!unit || unit.hp <= 0) return;
    this.previewId = id;
    this.previewReach = reachableTiles(
      unit.x,
      unit.y,
      this.classOf(unit.classId).moveRange,
      (x, y) => (this.inBounds(x, y) ? this.terrainOf(x, y).moveCost : 0),
      (x, y) => this.blockedFor(unit, x, y),
    );
    this.computeThreatInto(this.previewThreat, unit, this.previewReach);
  }

  clearInspect(): void {
    this.previewId = null;
    this.previewReach.clear();
    this.previewThreat.clear();
  }

  get inspectedId(): string | null {
    return this.previewId;
  }

  get inspectReach(): ReadonlyMap<string, number> {
    return this.previewReach;
  }

  get inspectThreat(): ReadonlySet<string> {
    return this.previewThreat;
  }

  setFog(enabled: boolean): void {
    this.fogOn = enabled;
    this.computeFog();
  }

  get fog(): boolean {
    return this.fogOn;
  }

  isTileVisible(x: number, y: number): boolean {
    if (!this.fogOn) return true;
    return this.visibleTiles.has(`${x},${y}`);
  }

  private computeFog(): void {
    this.visibleTiles.clear();
    if (!this.fogOn) return;
    for (const unit of this.units) {
      if (unit.side !== "player" || unit.hp <= 0) continue;
      const cls = this.classOf(unit.classId);
      const reach = reachableTiles(
        unit.x,
        unit.y,
        cls.moveRange,
        (x, y) => (this.inBounds(x, y) ? this.terrainOf(x, y).moveCost : 0),
        (x, y) => this.unitAt(x, y) !== undefined,
      );
      this.visibleTiles.add(`${unit.x},${unit.y}`);
      for (const key of reach.keys()) {
        this.visibleTiles.add(key);
        const [x, y] = key.split(",").map(Number);
        this.addVisionRing(x, y, cls.maxRange);
      }
      this.addVisionRing(unit.x, unit.y, cls.maxRange);
    }
  }

  private addVisionRing(cx: number, cy: number, maxRange: number): void {
    for (let dy = -maxRange; dy <= maxRange; dy++) {
      for (let dx = -maxRange; dx <= maxRange; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > maxRange) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (this.inBounds(x, y)) this.visibleTiles.add(`${x},${y}`);
      }
    }
  }

  threatOf(unit: UnitState): Set<string> {
    const reach = unit === this.selectedUnit && !this.pendingMove ? this.reach : new Map<string, number>();
    const threat = new Set<string>();
    this.computeThreatInto(threat, unit, reach);
    return threat;
  }

  private computeThreatInto(out: Set<string>, unit: UnitState, reach: ReadonlyMap<string, number>): void {
    out.clear();
    const cls = this.classOf(unit.classId);
    const tiles: Array<[number, number]> = [[unit.x, unit.y]];
    for (const key of reach.keys()) {
      const [x, y] = key.split(",").map(Number);
      tiles.push([x, y]);
    }
    for (const target of this.units) {
      if (target.hp <= 0 || target.side === unit.side) continue;
      for (const [x, y] of tiles) {
        const distance = Math.abs(x - target.x) + Math.abs(y - target.y);
        if (distance >= cls.minRange && distance <= cls.maxRange) {
          out.add(`${target.x},${target.y}`);
          break;
        }
      }
    }
  }

  undoMove(): boolean {
    if (!this.pendingMove || this.state !== "playerPhase") return false;
    const unit = this.unitById(this.pendingMove.unitId);
    if (!unit || unit !== this.selectedUnit) return false;
    unit.x = this.pendingMove.x;
    unit.y = this.pendingMove.y;
    unit.moved = false;
    this.pendingMove = null;
    this.reach.clear();
    this.selectUnit(unit.id);
    this.computeFog();
    return true;
  }

  attackDistance(attacker: UnitState, target: UnitState): number {
    return manhattan(attacker, target);
  }

  canAttack(attacker: UnitState, target: UnitState): boolean {
    if (target.side === attacker.side || target.hp <= 0) return false;
    if (attacker.side === "player" && target.side === "npc") return false;
    const cls = this.classOf(attacker.classId);
    const distance = this.attackDistance(attacker, target);
    return distance >= cls.minRange && distance <= cls.maxRange;
  }

  motionOf(unit: UnitState): MotionType {
    let best: ItemDef | undefined;
    for (const slot of unit.items) {
      const item = this.itemOf(slot.id);
      if (item?.kind !== "weapon") continue;
      if (!best || (item.attack ?? 0) > (best.attack ?? 0)) best = item;
    }
    return best?.motion ?? "slash";
  }

  attack(attackerId: string, targetId: string): void {
    const attacker = this.unitById(attackerId);
    const target = this.unitById(targetId);
    if (!attacker || !target || !this.canAttack(attacker, target)) return;
    this.performAttack(attacker, target);
    attacker.acted = true;
    this.pendingMove = null;
    this.clearSelection();
    this.computeFog();
    this.updateOutcome();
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
    this.pendingMove = null;
    this.clearSelection();
    this.computeFog();
    this.updateOutcome();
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
    this.computeFog();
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

  private performAttack(attacker: UnitState, target: UnitState, bonus = 0, motion: MotionType = this.motionOf(attacker)): void {
    this.battleLog.push({ attackerId: attacker.id, targetId: target.id, motion });
    this.hitLog.push(target.id);
    target.hp = Math.max(
      0,
      target.hp - computeDamage(this.effectiveAttack(attacker) + bonus, this.effectiveDefense(target), this.terrainOf(target.x, target.y).defenseBonus),
    );
    if (target.hp === 0) this.deaths.push(target);
    if (attacker.hp > 0) this.awardXp(attacker, XP_PER_HIT + (target.hp === 0 ? XP_PER_KILL : 0));
    if (target.hp > 0) {
      const targetClass = this.classOf(target.classId);
      if (canCounter(targetClass.minRange, targetClass.maxRange, this.attackDistance(attacker, target))) {
        attacker.hp = Math.max(
          0,
          attacker.hp - computeDamage(this.effectiveAttack(target), this.effectiveDefense(attacker), this.terrainOf(attacker.x, attacker.y).defenseBonus),
        );
        this.hitLog.push(attacker.id);
        if (target.hp > 0) this.awardXp(target, XP_PER_HIT + (attacker.hp === 0 ? XP_PER_KILL : 0));
        if (attacker.hp === 0) this.deaths.push(attacker);
      }
    }
  }

  private awardXp(unit: UnitState, amount: number): void {
    if (unit.level >= LEVEL_CAP) {
      unit.xp = 0;
      return;
    }
    const scaled = Math.max(1, Math.round((amount * (unit.xpRate ?? 100)) / 100));
    unit.xp += scaled;
    unit.xpTotal += scaled;
    this.xpLog.push({ id: unit.id, amount: scaled });
    this.mapXp.set(unit.id, (this.mapXp.get(unit.id) ?? 0) + scaled);
    while (unit.xp >= XP_PER_LEVEL && unit.level < LEVEL_CAP) {
      unit.xp -= XP_PER_LEVEL;
      this.levelUp(unit);
    }
    if (unit.level >= LEVEL_CAP) unit.xp = 0;
  }

  private levelUp(unit: UnitState): void {
    const from = unit.level;
    unit.level += 1;
    const growth = unit.growthOverride ?? this.classOf(unit.classId).growth ?? {};
    const gains: string[] = [];
    const hpGain = growth.maxHp !== undefined && this.random() * 100 < growth.maxHp;
    const attackGain = growth.attack !== undefined && this.random() * 100 < growth.attack;
    const defenseGain = growth.defense !== undefined && this.random() * 100 < growth.defense;
    if (hpGain) {
      unit.bonus.maxHp += 1;
      unit.hp += 1;
      gains.push("PV");
    }
    if (attackGain) {
      unit.bonus.attack += 1;
      gains.push("Attaque");
    }
    if (defenseGain) {
      unit.bonus.defense += 1;
      gains.push("Défense");
    }
    if (gains.length === 0) {
      unit.bonus.maxHp += 1;
      unit.hp += 1;
      gains.push("PV");
    }
    this.levelLog.push({ id: unit.id, from, to: unit.level, gains });
  }

  drainLevels(): LevelRecord[] {
    return this.levelLog.splice(0);
  }

  drainXpLog(): XpRecord[] {
    return this.xpLog.splice(0);
  }

  drainDeaths(): UnitState[] {
    return this.deaths.splice(0);
  }

  drainMoves(): MoveRecord[] {
    return this.moveLog.splice(0);
  }

  drainHits(): string[] {
    return this.hitLog.splice(0);
  }

  exportState(): EngineSave {
    const battles: Record<string, UnitSave[]> = {};
    for (const [mapId, battle] of this.battles) {
      battles[mapId] = battle.units.map((unit) => ({
        id: unit.id,
        classId: unit.classId,
        x: unit.x,
        y: unit.y,
        hp: unit.hp,
        acted: unit.acted,
        items: unit.items.map((slot) => ({ id: slot.id, uses: slot.uses === Infinity ? null : slot.uses })),
        skillUsed: unit.skillUsed,
        promoted: unit.promoted,
        moved: unit.moved,
        level: unit.level,
        xp: unit.xp,
        xpTotal: unit.xpTotal,
        bonus: { ...unit.bonus },
        xpRate: unit.xpRate,
        growthOverride: unit.growthOverride ? { ...unit.growthOverride } : undefined,
      }));
    }
    const spawned: Record<string, string[]> = {};
    for (const [mapId, ids] of this.spawnedReinforcements) {
      if (ids.size > 0) spawned[mapId] = [...ids];
    }
    return {
      currentMapId: this.currentMapId,
      turn: this.turn,
      state: this.state,
      battles,
      points: this.points,
      chapterOverride: this.chapterOverride,
      ...(Object.keys(spawned).length > 0 ? { spawned } : {}),
    };
  }

  importState(data: EngineSave): void {
    this.currentMapId = data.currentMapId;
    this.turn = data.turn;
    this.state = data.state;
    this.points = data.points ?? this.game.startPoints ?? 0;
    this.chapterOverride = data.chapterOverride ?? null;
    this.clearSelection();
    for (const [mapId, savedUnits] of Object.entries(data.battles)) {
      const battle = this.battles.get(mapId);
      if (!battle) continue;
      for (const saved of savedUnits) {
        const unit = battle.units.find((u) => u.id === saved.id);
        if (!unit) continue;
        unit.classId = saved.classId;
        unit.x = saved.x;
        unit.y = saved.y;
        unit.hp = saved.hp;
        unit.acted = saved.acted;
        unit.items = saved.items.map((slot) => ({ id: slot.id, uses: slot.uses === null ? Infinity : slot.uses }));
        unit.skillUsed = saved.skillUsed;
        unit.promoted = saved.promoted;
        unit.moved = saved.moved ?? false;
        unit.level = saved.level ?? 1;
        unit.xp = saved.xp ?? 0;
        unit.xpTotal = saved.xpTotal ?? 0;
        unit.bonus = saved.bonus ?? { maxHp: 0, attack: 0, defense: 0 };
        unit.xpRate = saved.xpRate;
        unit.growthOverride = saved.growthOverride ? { ...saved.growthOverride } : undefined;
      }
    }
    for (const [mapId, ids] of Object.entries(data.spawned ?? {})) {
      const spawnedSet = this.spawnedReinforcements.get(mapId);
      const pending = this.pendingReinforcements.get(mapId);
      if (!spawnedSet || !pending) continue;
      for (const id of ids) {
        spawnedSet.add(id);
        const index = pending.findIndex((spawn) => spawn.id === id);
        if (index !== -1) pending.splice(index, 1);
      }
    }
    this.deaths = [];
    this.moveLog = [];
    this.hitLog = [];
    this.levelLog = [];
    this.xpLog = [];
    this.mapXp.clear();
    this.battleLog = [];
    this.pendingMove = null;
    this.computeFog();
  }

  wait(): void {
    const unit = this.selectedUnit;
    if (!unit) return;
    unit.acted = true;
    this.pendingMove = null;
    this.clearSelection();
    this.updateOutcome();
  }

  get pointsBalance(): number {
    return this.points;
  }

  awardPoints(amount: number): void {
    this.points = Math.max(0, this.points + amount);
  }

  buyItem(unitId: string, itemId: string): boolean {
    const entry = (this.map.shop ?? []).find((s) => s.item === itemId);
    const unit = this.unitById(unitId);
    if (!entry || !unit || unit.side !== "player" || this.points < entry.price) return false;
    this.points -= entry.price;
    this.giveItem(unitId, itemId);
    return true;
  }

  goToChapter(mapId: string): void {
    if (!this.maps.some((m) => m.id === mapId)) return;
    if (mapId === this.currentMapId) return;
    this.chapterOverride = mapId;
    this.state = "chapterComplete";
  }

  spawnUnit(unitId: string): boolean {
    const pending = this.pendingReinforcements.get(this.currentMapId);
    if (!pending) return false;
    const index = pending.findIndex((spawn) => spawn.id === unitId);
    if (index === -1) return false;
    const [spawn] = pending.splice(index, 1);
    this.spawnedReinforcements.get(this.currentMapId)!.add(unitId);
    this.units.push(this.createUnitState(spawn));
    this.computeFog();
    return true;
  }

  private spawnReinforcements(turn: number): void {
    const pending = this.pendingReinforcements.get(this.currentMapId);
    if (!pending || pending.length === 0) return;
    const due = pending.filter((spawn) => spawn.turn === turn);
    if (due.length === 0) return;
    this.pendingReinforcements.set(this.currentMapId, pending.filter((spawn) => spawn.turn !== turn));
    const spawned = this.spawnedReinforcements.get(this.currentMapId)!;
    for (const spawn of due) {
      spawned.add(spawn.id);
      this.units.push(this.createUnitState(spawn));
    }
    this.computeFog();
  }

  mapXpEntries(): Array<{ id: string; amount: number }> {
    return [...this.mapXp.entries()]
      .filter(([id]) => {
        const unit = this.unitById(id);
        return unit !== undefined && unit.side === "player" && unit.hp > 0;
      })
      .map(([id, amount]) => ({ id, amount }));
  }

  drainBattles(): BattleRecord[] {
    return this.battleLog.splice(0);
  }

  endTurn(): void {
    if (this.state !== "playerPhase") return;
    this.pendingMove = null;
    this.clearSelection();
    for (const unit of this.units) {
      unit.acted = false;
      unit.moved = false;
    }
    this.state = "enemyPhase";
    this.enemyTurn();
    if (this.state === "enemyPhase") {
      this.turn += 1;
      this.spawnReinforcements(this.turn);
      this.state = "playerPhase";
    }
    this.computeFog();
    this.updateOutcome();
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
        (x, y) => this.blockedFor(enemy, x, y),
      );
      let best: { x: number; y: number; target: UnitState; score: number } | null = null;
      for (const key of reach.keys()) {
        const [x, y] = key.split(",").map(Number);
        const occupied = this.unitAt(x, y);
        if (occupied && occupied !== enemy) continue;
        for (const target of targets) {
          const distance = manhattan({ x, y }, target);
          if (distance < cls.minRange || distance > cls.maxRange) continue;
          const damage = computeDamage(
            this.effectiveAttack(enemy),
            this.effectiveDefense(target),
            this.terrainOf(target.x, target.y).defenseBonus,
          );
          const kills = damage >= target.hp;
          let score = damage + (kills ? 1000 : 0) + Math.round((this.maxHpOf(target) - target.hp) / 4);
          if (!kills) {
            const targetClass = this.classOf(target.classId);
            if (canCounter(targetClass.minRange, targetClass.maxRange, distance)) {
              const counter = computeDamage(
                this.effectiveAttack(target),
                this.effectiveDefense(enemy),
                this.terrainOf(x, y).defenseBonus,
              );
              score -= counter + (counter >= enemy.hp ? 800 : 0);
            }
            score += this.terrainOf(x, y).defenseBonus / 10;
          }
          if (!best || score > best.score) best = { x, y, target, score };
        }
      }
      if (best) {
        if (best.x !== enemy.x || best.y !== enemy.y) {
          this.moveLog.push({ unitId: enemy.id, fromX: enemy.x, fromY: enemy.y, toX: best.x, toY: best.y });
        }
        enemy.x = best.x;
        enemy.y = best.y;
        this.performAttack(enemy, best.target);
        this.updateOutcome();
        if (this.state !== "enemyPhase") return;
        continue;
      }
      let target = targets[0];
      for (const candidate of targets.slice(1)) {
        const delta = manhattan(enemy, candidate) - manhattan(enemy, target);
        if (delta < 0 || (delta === 0 && candidate.hp < target.hp)) target = candidate;
      }
      let bestKey: string | null = null;
      let bestTravel = Infinity;
      for (const key of reach.keys()) {
        const [x, y] = key.split(",").map(Number);
        const occupied = this.unitAt(x, y);
        if (occupied && occupied !== enemy) continue;
        const travel = manhattan({ x, y }, target);
        if (travel < bestTravel) {
          bestTravel = travel;
          bestKey = key;
        }
      }
      if (bestKey) {
        const [x, y] = bestKey.split(",").map(Number);
        if (x !== enemy.x || y !== enemy.y) {
          this.moveLog.push({ unitId: enemy.id, fromX: enemy.x, fromY: enemy.y, toX: x, toY: y });
        }
        enemy.x = x;
        enemy.y = y;
      }
    }
  }

  get nextChapterId(): string | null {
    if (this.chapterOverride) return this.chapterOverride;
    const chapters = this.game.chapters;
    if (!chapters) return null;
    const index = chapters.indexOf(this.currentMapId);
    if (index === -1 || index + 1 >= chapters.length) return null;
    return chapters[index + 1];
  }

  advanceChapter(): boolean {
    if (this.state !== "chapterComplete") return false;
    const nextId = this.nextChapterId;
    if (!nextId) return false;
    const previous = this.battles.get(this.currentMapId)!;
    const survivors = new Map(previous.units.filter((u) => u.side === "player" && u.hp > 0).map((u) => [u.id, u]));
    const dead = new Set(previous.units.filter((u) => u.side === "player" && u.hp <= 0).map((u) => u.id));
    const next = this.battles.get(nextId)!;
    next.units = next.units.filter((spawn) => !(spawn.side === "player" && dead.has(spawn.id)));
    for (const unit of next.units) {
      unit.acted = false;
      unit.moved = false;
      unit.skillUsed = false;
      const carried = survivors.get(unit.id);
      if (carried) {
        unit.classId = carried.classId;
        unit.promoted = carried.promoted;
        unit.level = carried.level;
        unit.xp = carried.xp;
        unit.xpTotal = carried.xpTotal;
        unit.bonus = { ...carried.bonus };
        unit.items = carried.items.map((slot) => ({ ...slot }));
        unit.hp = Math.min(carried.hp, this.maxHpOf(unit));
      }
    }
    this.currentMapId = nextId;
    this.turn = 1;
    this.state = "playerPhase";
    this.pendingMove = null;
    this.clearSelection();
    this.deaths = [];
    this.moveLog = [];
    this.hitLog = [];
    this.levelLog = [];
    this.xpLog = [];
    this.mapXp.clear();
    this.battleLog = [];
    this.chapterOverride = null;
    this.computeFog();
    return true;
  }

  private winConditionMet(): boolean {
    const condition = this.map.winCondition;
    if (!condition) return !this.units.some((u) => u.side === "enemy" && u.hp > 0);
    if (condition.kind === "boss") {
      const boss = this.unitById(condition.unit);
      return !boss || boss.hp <= 0;
    }
    if (condition.kind === "survive" || condition.kind === "defend") {
      return this.turn > condition.turns;
    }
    if (condition.kind === "escape") {
      if (this.pendingMove?.unitId === condition.unit) return false;
      const unit = this.unitById(condition.unit);
      return unit !== undefined && unit.hp > 0 && unit.x === condition.x && unit.y === condition.y;
    }
    return !this.units.some((u) => u.side === "enemy" && u.hp > 0);
  }

  updateOutcome(): void {
    const playersAlive = this.units.some((u) => u.side === "player" && u.hp > 0);
    if (!playersAlive) {
      this.state = "defeat";
      return;
    }
    const defend = this.map.winCondition?.kind === "defend" ? this.map.winCondition : null;
    if (defend) {
      const guard = this.unitById(defend.unit);
      if (!guard || guard.hp <= 0) {
        this.state = "defeat";
        return;
      }
    }
    const lose = this.map.loseCondition;
    if (lose?.kind === "unitDead") {
      const unit = this.unitById(lose.unit);
      if (!unit || unit.hp <= 0) {
        this.state = "defeat";
        return;
      }
    }
    if (lose?.kind === "turnsOver" && this.turn > lose.turns) {
      this.state = "defeat";
      return;
    }
    if (this.winConditionMet()) {
      const next = this.nextChapterId ? "chapterComplete" : "victory";
      if (this.state !== next) this.points += this.map.clearPoints ?? 0;
      this.state = next;
    }
  }
}
