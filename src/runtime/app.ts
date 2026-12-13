import type { GameEngine } from "../core/engine";
import type { MapEvent } from "../core/types";
import { EventRunner, type EventUI } from "../core/events";
import { createPluginRuntime, runPlugins } from "../plugins/api";
import { Animator } from "../render/anim";
import { render, TILE } from "../render/canvas";
import { resolveAsset } from "../render/sprites";
import { SoundManager } from "./sound";

export interface RuntimeHandle {
  destroy(): void;
}

export interface RuntimeOptions {
  events?: MapEvent[];
  plugins?: string[];
  assetsBase?: string;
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

function makeDialogUI(dialog: HTMLElement, buttons: HTMLElement, assetsBase?: string): EventUI {
  const withPortrait = (container: HTMLElement, portrait: string | undefined, text: string): void => {
    container.innerHTML = "";
    if (portrait) {
      const img = document.createElement("img");
      img.className = "tf-portrait";
      img.src = resolveAsset(assetsBase, portrait);
      img.alt = "";
      container.append(img);
    }
    const span = document.createElement("span");
    span.textContent = text;
    container.append(span);
  };
  return {
    showMessage(text: string, portrait?: string): Promise<void> {
      withPortrait(dialog, portrait, text);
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
    showChoice(text: string, options: string[], portrait?: string): Promise<number> {
      withPortrait(dialog, portrait, text);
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
  const animator = new Animator();
  const dialog = document.createElement("div");
  dialog.className = "tf-dialog";
  dialog.hidden = true;
  const dialogButtons = document.createElement("div");
  dialogButtons.className = "tf-dialog-buttons";
  root.innerHTML = "";
  root.append(toolbar, objective, canvas, dialog, dialogButtons);
  const sound = new SoundManager(engine.game.sounds, options.assetsBase);
  const pluginRuntime = createPluginRuntime();
  const runner = options.events
    ? new EventRunner(engine, options.events, makeDialogUI(dialog, dialogButtons, options.assetsBase), pluginRuntime)
    : null;
  if (runner && options.plugins?.length) {
    const errors = runPlugins(options.plugins, pluginRuntime, runner.variables);
    for (const message of errors) console.warn(message);
  }
  let lastState = engine.state;
  const draw = (now: number = performance.now()): void => {
    render(canvas, engine, { assetsBase: options.assetsBase, onSpriteLoad: draw, animator, now });
    status.textContent = describe(engine);
    objective.textContent = runner?.objective ? `Objectif : ${runner.objective}` : "";
    if (engine.state !== lastState) {
      if (engine.state === "victory") sound.play("victory");
      if (engine.state === "defeat") sound.play("defeat");
      if (engine.state === "victory" || engine.state === "defeat") sound.stopMusic();
      lastState = engine.state;
    }
  };
  if (engine.map.music) sound.playMusic(engine.map.music);
  const unlock = (): void => {
    sound.unlockMusic();
    root.removeEventListener("pointerdown", unlock);
  };
  root.addEventListener("pointerdown", unlock);
  let busy = false;
  let looping = false;
  const feedAnimations = (): void => {
    const now = performance.now();
    for (const move of engine.drainMoves()) {
      animator.moveUnit(move.unitId, move.fromX, move.fromY, move.toX, move.toY, now);
    }
    for (const unitId of engine.drainHits()) animator.flash(unitId, now);
  };
  const loop = (): void => {
    const now = performance.now();
    animator.prune(now);
    draw(now);
    if (animator.pending(now)) requestAnimationFrame(loop);
    else looping = false;
  };
  const startLoop = (): void => {
    if (!looping) {
      looping = true;
      requestAnimationFrame(loop);
    }
  };
  const afterDeaths = async (): Promise<void> => {
    const dead = engine.drainDeaths();
    if (dead.length > 0) sound.play("death");
    if (!runner) return;
    for (const unit of dead) {
      await runner.fire({ kind: "unitDeath", unit: unit.id });
    }
  };
  const runAction = (action: () => void | Promise<void>): void => {
    if (!runner) {
      action();
      feedAnimations();
      draw();
      startLoop();
      return;
    }
    busy = true;
    void Promise.resolve()
      .then(action)
      .catch(() => undefined)
      .finally(() => {
        busy = false;
        feedAnimations();
        draw();
        startLoop();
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
          sound.play(engine.classOf(engine.selectedUnit.classId).minRange > 1 ? "attackBow" : "attack");
          engine.attack(engine.selectedUnit.id, clicked.id);
          await afterDeaths();
        } else if (engine.canMoveTo(x, y)) {
          engine.moveTo(x, y);
          sound.play("move");
          await runner?.fire({ kind: "tileVisit", x, y });
        } else {
          engine.clearSelection();
        }
      } else if (clicked && clicked.side === "player" && !clicked.acted) {
        engine.selectUnit(clicked.id);
        sound.play("select");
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
      sound.play("turnStart");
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
      root.removeEventListener("pointerdown", unlock);
      canvas.removeEventListener("click", onClick);
      waitBtn.removeEventListener("click", onWait);
      endBtn.removeEventListener("click", onEnd);
      sound.stopMusic();
      root.innerHTML = "";
    },
  };
}
