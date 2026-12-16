import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "./core/engine";
import { loadGame } from "./core/load";
import { mountRuntime } from "./runtime/app";
import { registerServiceWorker } from "./runtime/pwa";
import "./style.css";

registerServiceWorker();

const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
const engine = new GameEngine(game, maps, "chapter1");
const title = document.createElement("h1");
title.textContent = `TacticsForge — ${game.title}`;
document.body.append(title);
mountRuntime(document.body, engine, { events: maps[0].events, plugins: game.plugins, assetsBase: "games/demo/" });
