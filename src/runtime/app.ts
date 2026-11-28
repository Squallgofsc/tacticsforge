import type { GameEngine } from "../core/engine";
import type { MapEvent } from "../core/types";
import { EventRunner, type EventUI } from "../core/events";
import { createPluginRuntime, runPlugins } from "../plugins/api";
import { render, TILE } from "../render/canvas";

export interface RuntimeHandle {
  destroy(): void;
}

export interface RuntimeOptions {
  events?: MapEvent[];
  plugins?: string[];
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

function makeDialogUI(dialog: HTMLElement, buttons: HTMLElement): EventUI {
  return {
    showMessage(text: string): Promise<void> {
      dialog.textContent = text;
      dialog.hidden = false;
      return new Promise((resolve) => {
        const ok = document.createElement("button");
        ok.textContent = "OK";
        ok.addEventListener("click", () => {
          dialog.hidden = true;
          buttons.innerHTML = "";
          resolve();
        });
        buttons.append(ok);
      });
    },
    showChoice(text: string, options: string[]): Promise<number> {
      dialog.textContent = text;
      dialog.hidden = false;
      return new Promise((resolve) => {
        options.forEach((option, index) => {
          const btn = document.createElement("button");
          btn.textContent = option;
          btn.addEventListener("click", () => {
            dialog.hidden = true;
            buttons.innerHTML = "";
            resolve(index);
          });
          buttons.append(btn);
        });
      });
    },
  };
}

export function mountRuntime(root: HTMLElement, engine: GameEngine, options: RuntimeOptions = {}): RuntimeHandle {
  const toolbar = document.createElement("div");
  toolbar.className = "tf-toolbar";
  const waitBtn = document.createElement("button");
  waitBtn.textContent = "Attendre";
  const endBtn = document.createElement("button");
  endBtn.textContent = "Fin du tour";
  const status = document.createElement("span");
  status.className = "tf-status";
  toolbar.append(waitBtn, endBtn, status);
  const objective = document.createElement("div");
  objective.className = "tf-objective";
  const canvas = document.createElement("canvas");
  const dialog = document.createElement("div");
  dialog.className = "tf-dialog";
  dialog.hidden = true;
  const dialogButtons = document.createElement("div");
  dialogButtons.className = "tf-dialog-buttons";
  root.innerHTML = "";
  root.append(toolbar, objective, canvas, dialog, dialogButtons);
  const pluginRuntime = createPluginRuntime();
  const runner = options.events
    ? new EventRunner(engine, options.events, makeDialogUI(dialog, dialogButtons), pluginRuntime)
    : null;
  if (runner && options.plugins?.length) {
    const errors = runPlugins(options.plugins, pluginRuntime, runner.variables);
    for (const message of errors) console.warn(message);
  }
  const draw = (): void => {
    render(canvas, engine);
    status.textContent = describe(engine);
    objective.textContent = runner?.objective ? `Objectif : ${runner.objective}` : "";
  };
  let busy = false;
  const afterDeaths = async (): Promise<void> => {
    if (!runner) return;
    for (const dead of engine.drainDeaths()) {
      await runner.fire({ kind: "unitDeath", unit: dead.id });
    }
  };
  const runAction = (action: () => void | Promise<void>): void => {
    if (!runner) {
      action();
      draw();
      return;
    }
    busy = true;
    void Promise.resolve()
      .then(action)
      .catch(() => undefined)
      .finally(() => {
        busy = false;
        draw();
      });
  };
  const onClick = (event: MouseEvent): void => {
    if (busy || engine.state !== "playerPhase") return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / TILE);
    const y = Math.floor((event.clientY - rect.top) / TILE);
    if (!engine.inBounds(x, y)) return;
    runAction(async () => {
      const clicked = engine.unitAt(x, y);
      if (engine.selectedUnit) {
        if (clicked && engine.canAttack(engine.selectedUnit, clicked)) {
          engine.attack(engine.selectedUnit.id, clicked.id);
          await afterDeaths();
        } else if (engine.canMoveTo(x, y)) {
          engine.moveTo(x, y);
          await runner?.fire({ kind: "tileVisit", x, y });
        } else {
          engine.clearSelection();
        }
      } else if (clicked && clicked.side === "player" && !clicked.acted) {
        engine.selectUnit(clicked.id);
      }
    });
  };
  const onWait = (): void => {
    if (busy) return;
    runAction(() => engine.wait());
  };
  const onEnd = (): void => {
    if (busy) return;
    runAction(async () => {
      engine.endTurn();
      await runner?.fire({ kind: "turnStart", turn: engine.turnCount, side: "player" });
    });
  };
  canvas.addEventListener("click", onClick);
  waitBtn.addEventListener("click", onWait);
  endBtn.addEventListener("click", onEnd);
  draw();
  if (runner) {
    busy = true;
    void runner
      .fire({ kind: "mapStart" })
      .catch(() => undefined)
      .finally(() => {
        busy = false;
        draw();
      });
  }
  return {
    destroy(): void {
      canvas.removeEventListener("click", onClick);
      waitBtn.removeEventListener("click", onWait);
      endBtn.removeEventListener("click", onEnd);
      root.innerHTML = "";
    },
  };
}
