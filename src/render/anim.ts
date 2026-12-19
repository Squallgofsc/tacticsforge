export const MOVE_MS = 160;
export const FLASH_MS = 280;
export const EFFECT_MS = 360;

export type EffectMotion = "slash" | "shot" | "magic";

interface MoveAnim {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  start: number;
}

interface AttackEffect {
  fromId: string;
  toId: string;
  motion: EffectMotion;
  start: number;
}

export class Animator {
  private moves = new Map<string, MoveAnim>();
  private flashes = new Map<string, number>();
  private effects: AttackEffect[] = [];

  moveUnit(unitId: string, fromX: number, fromY: number, toX: number, toY: number, now: number): void {
    this.moves.set(unitId, { fromX, fromY, toX, toY, start: now });
  }

  flash(unitId: string, now: number): void {
    this.flashes.set(unitId, now);
  }

  attack(fromId: string, toId: string, motion: EffectMotion, now: number): void {
    this.effects.push({ fromId, toId, motion, start: now });
  }

  activeEffects(now: number): AttackEffect[] {
    return this.effects.filter((effect) => now - effect.start >= 0 && now - effect.start < EFFECT_MS);
  }

  positionOf(unit: { id: string; x: number; y: number }, now: number): { x: number; y: number } {
    const move = this.moves.get(unit.id);
    if (!move) return { x: unit.x, y: unit.y };
    const t = Math.min(1, Math.max(0, (now - move.start) / MOVE_MS));
    return {
      x: move.fromX + (move.toX - move.fromX) * t,
      y: move.fromY + (move.toY - move.fromY) * t,
    };
  }

  flashStrength(unitId: string, now: number): number {
    const start = this.flashes.get(unitId);
    if (start === undefined) return 0;
    const t = (now - start) / FLASH_MS;
    if (t < 0 || t >= 1) return 0;
    return 1 - t;
  }

  pending(now: number): boolean {
    for (const move of this.moves.values()) {
      if (now - move.start < MOVE_MS) return true;
    }
    for (const start of this.flashes.values()) {
      if (now - start < FLASH_MS) return true;
    }
    return this.effects.some((effect) => now - effect.start < EFFECT_MS);
  }

  prune(now: number): void {
    for (const [id, move] of this.moves) {
      if (now - move.start >= MOVE_MS) this.moves.delete(id);
    }
    for (const [id, start] of this.flashes) {
      if (now - start >= FLASH_MS) this.flashes.delete(id);
    }
    this.effects = this.effects.filter((effect) => now - effect.start < EFFECT_MS);
  }
}
