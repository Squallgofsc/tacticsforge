import type { GameEngine } from "../core/engine";
import type { UnitState } from "../core/types";

export const TILE = 44;

export function render(canvas: HTMLCanvasElement, engine: GameEngine): void {
  const map = engine.map;
  canvas.width = map.width * TILE;
  canvas.height = map.height * TILE;
  const ctx = canvas.getContext("2d")!;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      ctx.fillStyle = engine.terrainOf(x, y).color;
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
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
  ctx.fillStyle = "rgba(64, 140, 255, 0.35)";
  for (const key of engine.reachable.keys()) {
    const [x, y] = key.split(",").map(Number);
    ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
  }
  for (const unit of engine.units) {
    if (unit.hp <= 0) continue;
    drawUnit(ctx, engine, unit);
  }
  if (engine.selectedUnit) {
    ctx.strokeStyle = "#ffd54a";
    ctx.lineWidth = 3;
    ctx.strokeRect(engine.selectedUnit.x * TILE + 1.5, engine.selectedUnit.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
}

function drawUnit(ctx: CanvasRenderingContext2D, engine: GameEngine, unit: UnitState): void {
  const px = unit.x * TILE;
  const py = unit.y * TILE;
  const cls = engine.classOf(unit.classId);
  ctx.fillStyle = cls.color ?? (unit.side === "player" ? "#2f6fd0" : "#c0392b");
  ctx.beginPath();
  ctx.arc(px + TILE / 2, py + TILE / 2 - 3, TILE * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${TILE * 0.34}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(cls.name[0] ?? "?", px + TILE / 2, py + TILE / 2 - 3);
  const barWidth = TILE * 0.7;
  const barHeight = 5;
  const bx = px + (TILE - barWidth) / 2;
  const by = py + TILE - 9;
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fillRect(bx - 1, by - 1, barWidth + 2, barHeight + 2);
  ctx.fillStyle = "#3ddc6f";
  ctx.fillRect(bx, by, (barWidth * unit.hp) / cls.maxHp, barHeight);
}
