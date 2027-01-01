import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "./core/engine";
import { loadGame } from "./core/load";
import { mountRuntime } from "./runtime/app";
import { t } from "./runtime/i18n";
import { registerServiceWorker } from "./runtime/pwa";
import "./style.css";

registerServiceWorker();

let booted = false;

const showBootError = (): void => {
  document.body.innerHTML = "";
  const box = document.createElement("div");
  box.className = "tf-boot-error";
  const text = document.createElement("p");
  text.textContent = t("boot.error");
  const reload = document.createElement("button");
  reload.textContent = t("boot.reload");
  reload.addEventListener("click", () => window.location.reload());
  box.append(text, reload);
  document.body.append(box);
};

window.addEventListener("error", () => {
  if (!booted) showBootError();
});

try {
  const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
  const engine = new GameEngine(game, maps, "chapter1");
  mountRuntime(document.body, engine, { events: maps[0].events, plugins: game.plugins, assetsBase: "games/demo/" });
  booted = true;
} catch (error) {
  console.error(error);
  showBootError();
}
