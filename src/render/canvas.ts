import { Animator } from "./anim";
import { defaultText } from "../core/localized";
import type { GameEngine } from "../core/engine";
import type { UnitState } from "../core/types";
import { requestSprite, resolveAsset, spriteAt } from "./sprites";

export const TILE = 44;

export interface RenderOptions {
  assetsBase?: string;
  onSpriteLoad?: () => void;
  animator?: Animator;
  now?: number;
  shakeStrength?: number;
  cursor?: { x: number; y: number };
}

export function render(canvas: HTMLCanvasElement, engine: GameEngine, options: RenderOptions = {}): void {
  const map = engine.map;
  if (canvas.width !== map.width * TILE || canvas.height !== map.height * TILE) {
    canvas.width = map.width * TILE;
    canvas.height = map.height * TILE;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const shakeStrength = options.shakeStrength ?? 0;
  if (shakeStrength > 0) {
    ctx.save();
    ctx.translate((Math.random() * 2 - 1) * shakeStrength, (Math.random() * 2 - 1) * shakeStrength);
  }
  const reload = options.onSpriteLoad ?? ((): void => undefined);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const terrain = engine.terrainOf(x, y);
      const terrainUrl = terrain.sprite ? resolveAsset(options.assetsBase, terrain.sprite) : undefined;
      requestSprite(terrainUrl, reload);
      const terrainSprite = spriteAt(terrainUrl);
      if (terrainSprite) {
        ctx.drawImage(terrainSprite, x * TILE, y * TILE, TILE, TILE);
      } else {
        ctx.fillStyle = terrain.color;
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }
  }
  ctx.strokeStyle = "rgba(0, 0, 0, 0.15)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= map.width; x++) {
    ctx.beginPath();
    ctx.moveTo(x * TILE + 0.5, 0);
    ctx.lineTo(x * TILE + 0.5, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= map.height; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * TILE + 0.5);
    ctx.lineTo(canvas.width, y * TILE + 0.5);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(61, 220, 111, 0.4)";
  for (const key of engine.reachable.keys()) {
    const [x, y] = key.split(",").map(Number);
    ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
  }
  const selected = engine.selectedUnit;
  if (selected) {
    ctx.fillStyle = "rgba(232, 69, 55, 0.45)";
    for (const key of engine.threatOf(selected)) {
      const [x, y] = key.split(",").map(Number);
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      ctx.strokeStyle = "#e84537";
      ctx.lineWidth = 2;
      ctx.strokeRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  const inspected = engine.inspectedId ? engine.unitById(engine.inspectedId) : undefined;
  if (inspected && inspected.hp > 0 && inspected !== selected) {
    ctx.fillStyle = "rgba(61, 220, 111, 0.4)";
    for (const key of engine.inspectReach.keys()) {
      const [x, y] = key.split(",").map(Number);
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    }
    ctx.fillStyle = "rgba(232, 69, 55, 0.45)";
    for (const key of engine.inspectThreat) {
      const [x, y] = key.split(",").map(Number);
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      ctx.strokeStyle = "#e84537";
      ctx.lineWidth = 2;
      ctx.strokeRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
    ctx.strokeStyle = "#e84537";
    ctx.lineWidth = 3;
    ctx.strokeRect(inspected.x * TILE + 1.5, inspected.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  for (const unit of engine.units) {
    if (unit.hp <= 0) continue;
    if (unit.side === "enemy" && !engine.isTileVisible(unit.x, unit.y)) continue;
    drawUnit(ctx, engine, unit, options);
  }
  if (engine.selectedUnit) {
    const selected = engine.selectedUnit;
    const pos = options.animator ? options.animator.positionOf(selected, options.now ?? 0) : selected;
    ctx.strokeStyle = "#ffd54a";
    ctx.lineWidth = 3;
    ctx.strokeRect(pos.x * TILE + 1.5, pos.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  if (engine.fog) {
    ctx.fillStyle = "rgba(8, 10, 14, 0.82)";
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (!engine.isTileVisible(x, y)) ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }
  }
  if (options.animator) {
    drawAttackEffects(ctx, engine, options);
  }
  if (options.cursor) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(options.cursor.x * TILE + 2.5, options.cursor.y * TILE + 2.5, TILE - 5, TILE - 5);
    ctx.setLineDash([]);
  }
  if (shakeStrength > 0) ctx.restore();
}

function drawAttackEffects(ctx: CanvasRenderingContext2D, engine: GameEngine, options: RenderOptions): void {
  const now = options.now ?? 0;
  for (const effect of options.animator!.activeEffects(now)) {
    const from = engine.unitById(effect.fromId);
    const to = engine.unitById(effect.toId);
    if (!from || !to || to.hp <= 0) continue;
    const fx = (from.x + 0.5) * TILE;
    const fy = (from.y + 0.5) * TILE;
    const tx = (to.x + 0.5) * TILE;
    const ty = (to.y + 0.5) * TILE;
    const t = Math.min(1, (now - effect.start) / 360);
    if (effect.motion === "shot") {
      const px = fx + (tx - fx) * t;
      const py = fy + (ty - fy) * t;
      ctx.strokeStyle = "#e8e2d0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = "#e8e2d0";
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (effect.motion === "magic") {
      ctx.strokeStyle = `rgba(176, 124, 255, ${(1 - t).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tx, ty, 6 + t * TILE * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.7 * (1 - t)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(tx, ty, 2 + t * TILE * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(255, 213, 74, ${(1 - t).toFixed(3)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(tx, ty, TILE * 0.45, Math.PI * 0.15 + t * 2, Math.PI * 0.85 + t * 2);
      ctx.stroke();
    }
  }
}

function drawUnit(ctx: CanvasRenderingContext2D, engine: GameEngine, unit: UnitState, options: RenderOptions = {}): void {
  const pos = options.animator ? options.animator.positionOf(unit, options.now ?? 0) : unit;
  const px = pos.x * TILE;
  const py = pos.y * TILE;
  const cls = engine.classOf(unit.classId);
  const spriteUrl = cls.sprite ? resolveAsset(options.assetsBase, cls.sprite) : undefined;
  requestSprite(spriteUrl, options.onSpriteLoad ?? ((): void => undefined));
  const sprite = spriteAt(spriteUrl);
  if (sprite) {
    ctx.drawImage(sprite, px + 2, py - 4, TILE - 4, TILE - 4);
  } else {
    ctx.fillStyle = cls.color ?? (unit.side === "player" ? "#2f6fd0" : "#c0392b");
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + TILE / 2 - 3, TILE * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${TILE * 0.34}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(defaultText(cls.name)[0] ?? "?", px + TILE / 2, py + TILE / 2 - 3);
  }
  const barWidth = TILE * 0.7;
  const barHeight = 5;
  const bx = px + (TILE - barWidth) / 2;
  const by = py + TILE - 9;
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fillRect(bx - 1, by - 1, barWidth + 2, barHeight + 2);
  ctx.fillStyle = "#3ddc6f";
  ctx.fillRect(bx, by, (barWidth * unit.hp) / cls.maxHp, barHeight);
  if (options.animator) {
    const flash = options.animator.flashStrength(unit.id, options.now ?? 0);
    if (flash > 0) {
      ctx.fillStyle = `rgba(255, 60, 40, ${(0.55 * flash).toFixed(3)})`;
      ctx.fillRect(px, py, TILE, TILE);
    }
  }
}
