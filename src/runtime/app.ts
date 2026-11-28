import type { GameEngine } from "../core/engine";
import { render, TILE } from "../render/canvas";

export interface RuntimeHandle {
  destroy(): void;
}

function describe(engine: GameEngine): string {
  const parts = [`Tour ${engine.turnCount}`];
  const unit = engine.selectedUnit;
  if (engine.state === "playerPhase") {
    parts.push(
      unit
        ? `Sélection : ${unit.name} (${unit.hp} PV) — case bleue : avancer, ennemi à portée : attaquer`
        : "Cliquez une unité bleue",
    );
  } else if (engine.state === "enemyPhase") {
    parts.push("Phase ennemie…");
  } else if (engine.state === "victory") {
    parts.push("Victoire !");
  } else {
    parts.push("Défaite…");
  }
  return parts.join(" | ");
}

export function mountRuntime(root: HTMLElement, engine: GameEngine): RuntimeHandle {
  const toolbar = document.createElement("div");
  toolbar.className = "tf-toolbar";
  const waitBtn = document.createElement("button");
  waitBtn.textContent = "Attendre";
  const endBtn = document.createElement("button");
  endBtn.textContent = "Fin du tour";
  const status = document.createElement("span");
  status.className = "tf-status";
  toolbar.append(waitBtn, endBtn, status);
  const canvas = document.createElement("canvas");
  root.innerHTML = "";
  root.append(toolbar, canvas);
  const draw = (): void => {
    render(canvas, engine);
    status.textContent = describe(engine);
  };
  const onClick = (event: MouseEvent): void => {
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
  };
  const onWait = (): void => {
    engine.wait();
    draw();
  };
  const onEnd = (): void => {
    engine.endTurn();
    draw();
  };
  canvas.addEventListener("click", onClick);
  waitBtn.addEventListener("click", onWait);
  endBtn.addEventListener("click", onEnd);
  draw();
  return {
    destroy(): void {
      canvas.removeEventListener("click", onClick);
      waitBtn.removeEventListener("click", onWait);
      endBtn.removeEventListener("click", onEnd);
      root.innerHTML = "";
    },
  };
}
