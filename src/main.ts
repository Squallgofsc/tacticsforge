import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import { GameEngine } from "./core/engine";
import { loadGame } from "./core/load";
import { render, TILE } from "./render/canvas";

function boot(): void {
  const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw });
  const engine = new GameEngine(game, maps, "chapter1");
  const canvas = document.getElementById("board") as HTMLCanvasElement;
  const status = document.getElementById("status")!;
  const draw = (): void => {
    render(canvas, engine);
    const unit = engine.selectedUnit;
    const parts = [`Tour ${engine.turnCount}`, `${game.title} — ${engine.map.name}`];
    if (engine.state === "playerPhase") {
      parts.push(
        unit
          ? `Sélection : ${unit.name} (${unit.hp} PV) — cliquez une case bleue pour avancer, un ennemi à portée pour attaquer`
          : "Cliquez une unité bleue",
      );
    } else if (engine.state === "enemyPhase") {
      parts.push("Phase ennemie…");
    } else if (engine.state === "victory") {
      parts.push("Victoire !");
    } else {
      parts.push("Défaite…");
    }
    status.textContent = parts.join(" | ");
  };
  canvas.addEventListener("click", (event) => {
    if (engine.state !== "playerPhase") return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / TILE);
    const y = Math.floor((event.clientY - rect.top) / TILE);
    if (!engine.inBounds(x, y)) return;
    const clicked = engine.unitAt(x, y);
    if (engine.selectedUnit) {
      if (clicked && engine.canAttack(engine.selectedUnit, clicked)) {
        engine.attack(engine.selectedUnit.id, clicked.id);
      } else if (engine.canMoveTo(x, y)) {
        engine.moveTo(x, y);
      } else {
        engine.clearSelection();
      }
    } else if (clicked && clicked.side === "player" && !clicked.acted) {
      engine.selectUnit(clicked.id);
    }
    draw();
  });
  document.getElementById("wait")!.addEventListener("click", () => {
    engine.wait();
    draw();
  });
  document.getElementById("endTurn")!.addEventListener("click", () => {
    engine.endTurn();
    draw();
  });
  draw();
}

boot();
