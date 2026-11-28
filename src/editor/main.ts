import gameRaw from "../../games/demo/game.json";
import mapRaw from "../../games/demo/maps/chapter1.json";
import type { GameDef, MapDef, Side } from "../core/types";
import { GameEngine } from "../core/engine";
import { loadGame } from "../core/load";
import { mountRuntime, type RuntimeHandle } from "../runtime/app";
import "../style.css";
import {
  classInUse,
  deleteClass,
  deleteTerrain,
  paintTile,
  placeUnit,
  removeUnit,
  resizeMap,
  terrainUsage,
  unitAt,
  upsertClass,
  upsertTerrain,
} from "./model";

interface EditorState {
  game: GameDef;
  maps: MapDef[];
  mapId: string;
}

type TabId = "terrains" | "classes" | "map" | "play" | "export";

interface UiState {
  tab: TabId;
  brushChar: string;
  unitClass: string;
  unitSide: Side;
  unitTool: boolean;
  runtime: RuntimeHandle | null;
}

const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw });
const state: EditorState = { game, maps, mapId: "chapter1" };
const ui: UiState = {
  tab: "terrains",
  brushChar: "f",
  unitClass: state.game.classes[0]?.id ?? "",
  unitSide: "player",
  unitTool: false,
  runtime: null,
};

const app = document.getElementById("app")!;
const MAP_TILE = 40;

function currentMap(): MapDef {
  return state.maps.find((m) => m.id === state.mapId)!;
}

function serialize(): { game: unknown; mapFiles: Record<string, unknown> } {
  return {
    game: JSON.parse(JSON.stringify(state.game)),
    mapFiles: Object.fromEntries(
      state.maps.map((m) => [m.id, JSON.parse(JSON.stringify({ ...m, id: undefined }))]),
    ),
  };
}

function validate(): string | null {
  try {
    const { game, mapFiles } = serialize();
    loadGame(game, mapFiles);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function render(): void {
  if (ui.runtime) {
    ui.runtime.destroy();
    ui.runtime = null;
  }
  app.innerHTML = "";
  const title = document.createElement("h1");
  title.textContent = `TacticsForge — Éditeur (${state.game.title})`;
  app.append(title);
  const tabs = document.createElement("div");
  tabs.id = "editor-tabs";
  const tabsDef: Array<[TabId, string]> = [
    ["terrains", "Terrains"],
    ["classes", "Classes"],
    ["map", "Carte"],
    ["play", "Tester"],
    ["export", "Exporter"],
  ];
  for (const [id, label] of tabsDef) {
    const btn = document.createElement("button");
    btn.textContent = label;
    if (ui.tab === id) btn.classList.add("active");
    btn.addEventListener("click", () => {
      ui.tab = id;
      render();
    });
    tabs.append(btn);
  }
  const body = document.createElement("div");
  body.id = "editor-body";
  app.append(tabs, body, validityBanner());
  if (ui.tab === "terrains") renderTerrains(body);
  else if (ui.tab === "classes") renderClasses(body);
  else if (ui.tab === "map") renderMap(body);
  else if (ui.tab === "play") renderPlay(body);
  else renderExport(body);
}

function validityBanner(): HTMLElement {
  const error = validate();
  const div = document.createElement("div");
  if (error) {
    div.className = "valid-error";
    div.textContent = `Projet invalide : ${error}`;
  } else {
    div.className = "valid-ok";
    div.textContent = "Projet valide ✓";
  }
  return div;
}

function panel(title: string): HTMLDivElement {
  const div = document.createElement("div");
  div.className = "panel";
  const h2 = document.createElement("h2");
  h2.textContent = title;
  div.append(h2);
  return div;
}

function numberInput(value: number, onChange: (v: number) => void, min = 0, max = 9999): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "number";
  input.value = String(value);
  input.min = String(min);
  input.max = String(max);
  input.addEventListener("change", () => {
    const parsed = Math.round(Number(input.value));
    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) onChange(parsed);
  });
  return input;
}

function cell(row: HTMLTableRowElement, ...children: (HTMLElement | Text)[]): void {
  const td = document.createElement("td");
  td.append(...children);
  row.append(td);
}

function headerRow(labels: string[]): HTMLTableRowElement {
  const row = document.createElement("tr");
  for (const label of labels) {
    const th = document.createElement("th");
    th.textContent = label;
    row.append(th);
  }
  return row;
}

function renderTerrains(body: HTMLDivElement): void {
  const listPanel = panel("Terrains");
  const table = document.createElement("table");
  table.append(headerRow(["", "Nom", "Coût", "Déf. %", ""]));
  for (const terrain of state.game.terrain) {
    const row = document.createElement("tr");
    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.value = terrain.color;
    colorInput.addEventListener("input", () => {
      state.game = upsertTerrain(state.game, { ...terrain, color: colorInput.value });
      if (ui.tab === "terrains") render();
    });
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = terrain.color;
    swatch.append(colorInput);
    cell(row, swatch);
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = terrain.name;
    nameInput.addEventListener("change", () => {
      state.game = upsertTerrain(state.game, { ...terrain, name: nameInput.value || terrain.id });
      render();
    });
    cell(row, nameInput);
    cell(
      row,
      numberInput(terrain.moveCost, (v) => {
        state.game = upsertTerrain(state.game, { ...terrain, moveCost: v });
        render();
      }, 0, 99),
    );
    cell(
      row,
      numberInput(terrain.defenseBonus, (v) => {
        state.game = upsertTerrain(state.game, { ...terrain, defenseBonus: v });
        render();
      }, 0, 100),
    );
    const del = document.createElement("button");
    del.textContent = "✕";
    del.classList.add("danger");
    del.addEventListener("click", () => {
      const usage = terrainUsage(state.game, state.maps, terrain.id);
      if (usage) {
        alert(`Terrain utilisé (${usage}) — repeignez d'abord les cases concernées.`);
        return;
      }
      state.game = deleteTerrain(state.game, terrain.id);
      render();
    });
    cell(row, del);
    table.append(row);
  }
  listPanel.append(table);
  const addBtn = document.createElement("button");
  addBtn.textContent = "+ Nouveau terrain";
  addBtn.addEventListener("click", () => {
    const id = `terrain-${state.game.terrain.length + 1}`;
    state.game = upsertTerrain(state.game, { id, name: id, color: "#888888", moveCost: 1, defenseBonus: 0 });
    render();
  });
  listPanel.append(addBtn);
  const legend = document.createElement("div");
  legend.className = "legend";
  legend.textContent = `Légende de carte : ${Object.entries(state.game.terrainLegend)
    .map(([char, id]) => `"${char}" → ${id}`)
    .join(", ")}`;
  listPanel.append(legend);
  body.append(listPanel);
}

function renderClasses(body: HTMLDivElement): void {
  const listPanel = panel("Classes");
  const table = document.createElement("table");
  table.append(headerRow(["Nom", "PV", "Att", "Déf", "Dép", "Portée", ""]));
  for (const cls of state.game.classes) {
    const row = document.createElement("tr");
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = cls.name;
    nameInput.addEventListener("change", () => {
      state.game = upsertClass(state.game, { ...cls, name: nameInput.value || cls.id });
      render();
    });
    cell(row, nameInput);
    cell(
      row,
      numberInput(cls.maxHp, (v) => {
        state.game = upsertClass(state.game, { ...cls, maxHp: v });
        render();
      }, 1),
    );
    cell(
      row,
      numberInput(cls.attack, (v) => {
        state.game = upsertClass(state.game, { ...cls, attack: v });
        render();
      }),
    );
    cell(
      row,
      numberInput(cls.defense, (v) => {
        state.game = upsertClass(state.game, { ...cls, defense: v });
        render();
      }),
    );
    cell(
      row,
      numberInput(cls.moveRange, (v) => {
        state.game = upsertClass(state.game, { ...cls, moveRange: v });
        render();
      }, 0, 30),
    );
    const rangeCell = document.createElement("td");
    rangeCell.append(
      numberInput(cls.minRange, (v) => {
        state.game = upsertClass(state.game, { ...cls, minRange: Math.min(v, cls.maxRange) });
        render();
      }, 1, 30),
      document.createTextNode("–"),
      numberInput(cls.maxRange, (v) => {
        state.game = upsertClass(state.game, { ...cls, maxRange: Math.max(v, cls.minRange) });
        render();
      }, 1, 30),
    );
    row.append(rangeCell);
    const del = document.createElement("button");
    del.textContent = "✕";
    del.classList.add("danger");
    del.addEventListener("click", () => {
      const usage = classInUse(state.maps, cls.id);
      if (usage) {
        alert(`Classe utilisée (${usage}) — retirez d'abord les unités concernées.`);
        return;
      }
      state.game = deleteClass(state.game, cls.id);
      render();
    });
    cell(row, del);
    table.append(row);
  }
  listPanel.append(table);
  const addBtn = document.createElement("button");
  addBtn.textContent = "+ Nouvelle classe";
  addBtn.addEventListener("click", () => {
    const id = `class-${state.game.classes.length + 1}`;
    state.game = upsertClass(state.game, { id, name: id, maxHp: 20, attack: 8, defense: 4, moveRange: 4, minRange: 1, maxRange: 1 });
    render();
  });
  listPanel.append(addBtn);
  body.append(listPanel);
}

function renderMap(body: HTMLDivElement): void {
  const map = currentMap();
  const toolsPanel = panel("Outils");
  const mapSelect = document.createElement("select");
  for (const m of state.maps) {
    const option = document.createElement("option");
    option.value = m.id;
    option.textContent = m.name;
    if (m.id === state.mapId) option.selected = true;
    mapSelect.append(option);
  }
  mapSelect.addEventListener("change", () => {
    state.mapId = mapSelect.value;
    render();
  });
  toolsPanel.append(mapSelect);
  const toolTerrain = document.createElement("button");
  toolTerrain.textContent = "Peindre le terrain";
  const toolUnits = document.createElement("button");
  toolUnits.textContent = "Unités";
  const refreshToolButtons = (): void => {
    toolTerrain.classList.toggle("active", !ui.unitTool);
    toolUnits.classList.toggle("active", ui.unitTool);
  };
  toolTerrain.addEventListener("click", () => {
    ui.unitTool = false;
    refreshToolButtons();
  });
  toolUnits.addEventListener("click", () => {
    ui.unitTool = true;
    refreshToolButtons();
  });
  refreshToolButtons();
  toolsPanel.append(toolTerrain, toolUnits);
  const brushLabel = document.createElement("div");
  brushLabel.className = "legend";
  brushLabel.textContent = ui.unitTool ? "Nouvelle unité :" : "Pinceau :";
  toolsPanel.append(brushLabel);
  if (ui.unitTool) {
    const classSelect = document.createElement("select");
    for (const cls of state.game.classes) {
      const option = document.createElement("option");
      option.value = cls.id;
      option.textContent = cls.name;
      if (cls.id === ui.unitClass) option.selected = true;
      classSelect.append(option);
    }
    classSelect.addEventListener("change", () => {
      ui.unitClass = classSelect.value;
    });
    const sideSelect = document.createElement("select");
    for (const side of ["player", "enemy"] as const) {
      const option = document.createElement("option");
      option.value = side;
      option.textContent = side === "player" ? "Joueur" : "Ennemi";
      if (side === ui.unitSide) option.selected = true;
      sideSelect.append(option);
    }
    sideSelect.addEventListener("change", () => {
      ui.unitSide = sideSelect.value as Side;
    });
    toolsPanel.append(classSelect, sideSelect);
  } else {
    for (const terrain of state.game.terrain) {
      const char = Object.entries(state.game.terrainLegend).find(([, id]) => id === terrain.id)?.[0];
      if (!char) continue;
      const btn = document.createElement("button");
      btn.textContent = `${terrain.name} (${char})`;
      if (ui.brushChar === char) btn.classList.add("active");
      btn.addEventListener("click", () => {
        ui.brushChar = char;
        render();
      });
      toolsPanel.append(btn);
    }
  }
  const sizeLabel = document.createElement("div");
  sizeLabel.className = "legend";
  sizeLabel.textContent = "Dimensions :";
  toolsPanel.append(sizeLabel);
  toolsPanel.append(
    numberInput(map.width, (v) => {
      state.maps = state.maps.map((m) => (m.id === map.id ? resizeMap(m, v, m.height, ui.brushChar) : m));
      render();
    }, 1, 128),
    numberInput(map.height, (v) => {
      state.maps = state.maps.map((m) => (m.id === map.id ? resizeMap(m, m.width, v, ui.brushChar) : m));
      render();
    }, 1, 128),
  );
  const canvasPanel = panel(map.name);
  const canvas = document.createElement("canvas");
  drawMapCanvas(canvas, map);
  canvas.addEventListener("click", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / MAP_TILE);
    const y = Math.floor((event.clientY - rect.top) / MAP_TILE);
    if (ui.unitTool) {
      if (unitAt(map, x, y)) {
        state.maps = state.maps.map((m) => (m.id === map.id ? removeUnit(m, x, y) : m));
      } else {
        state.maps = state.maps.map((m) =>
          m.id === map.id ? placeUnit(m, { id: `unit-${Date.now()}`, name: "Unité", class: ui.unitClass, side: ui.unitSide, x, y }) : m,
        );
      }
    } else {
      state.maps = state.maps.map((m) => (m.id === map.id ? paintTile(m, ui.brushChar, x, y) : m));
    }
    render();
  });
  canvasPanel.append(canvas);
  body.append(toolsPanel, canvasPanel);
}

function drawMapCanvas(canvas: HTMLCanvasElement, map: MapDef): void {
  canvas.width = map.width * MAP_TILE;
  canvas.height = map.height * MAP_TILE;
  const ctx = canvas.getContext("2d")!;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const terrainId = state.game.terrainLegend[map.rows[y][x]];
      const terrain = state.game.terrain.find((t) => t.id === terrainId);
      ctx.fillStyle = terrain?.color ?? "#000000";
      ctx.fillRect(x * MAP_TILE, y * MAP_TILE, MAP_TILE, MAP_TILE);
      const unit = unitAt(map, x, y);
      if (unit) {
        ctx.fillStyle = unit.side === "player" ? "#2f6fd0" : "#c0392b";
        ctx.beginPath();
        ctx.arc(x * MAP_TILE + MAP_TILE / 2, y * MAP_TILE + MAP_TILE / 2, MAP_TILE * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = "rgba(0, 0, 0, 0.2)";
  for (let x = 0; x <= map.width; x++) {
    ctx.beginPath();
    ctx.moveTo(x * MAP_TILE + 0.5, 0);
    ctx.lineTo(x * MAP_TILE + 0.5, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= map.height; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * MAP_TILE + 0.5);
    ctx.lineTo(canvas.width, y * MAP_TILE + 0.5);
    ctx.stroke();
  }
}

function renderPlay(body: HTMLDivElement): void {
  const error = validate();
  if (error) {
    const msg = document.createElement("div");
    msg.className = "valid-error";
    msg.textContent = `Impossible de tester : ${error}`;
    body.append(msg);
    return;
  }
  const back = document.createElement("button");
  back.textContent = "← Retour à l'éditeur";
  back.addEventListener("click", () => {
    ui.tab = "map";
    render();
  });
  const host = document.createElement("div");
  body.append(back, host);
  const { game, mapFiles } = serialize();
  const { game: loaded, maps } = loadGame(game, mapFiles);
  const engine = new GameEngine(loaded, maps, state.mapId);
  ui.runtime = mountRuntime(host, engine);
}

function renderExport(body: HTMLDivElement): void {
  const exportPanel = panel("Exporter le projet");
  const hint = document.createElement("div");
  hint.className = "legend";
  hint.textContent = "Téléchargez les fichiers JSON et placez-les dans un dossier de projet (game.json + maps/).";
  exportPanel.append(hint);
  const gameBtn = document.createElement("button");
  gameBtn.textContent = "Télécharger game.json";
  gameBtn.addEventListener("click", () => download("game.json", JSON.stringify(state.game, null, 2)));
  exportPanel.append(gameBtn);
  for (const map of state.maps) {
    const mapBtn = document.createElement("button");
    mapBtn.textContent = `Télécharger maps/${map.id}.json`;
    mapBtn.addEventListener("click", () => download(`maps-${map.id}.json`, JSON.stringify(map, null, 2)));
    exportPanel.append(mapBtn);
  }
  body.append(exportPanel);
}

function download(filename: string, content: string): void {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

render();
