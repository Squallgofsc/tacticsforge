import gameRaw from "../../games/demo/game.json";
import mapRaw from "../../games/demo/maps/chapter1.json";
import mapRaw2 from "../../games/demo/maps/chapter2.json";
import type { GameDef, ItemDef, MapDef, MapEvent, Side, SkillDef } from "../core/types";
import { SOUND_KEYS } from "../core/types";
import { GameEngine } from "../core/engine";
import { loadEvents } from "../core/events";
import { loadGame } from "../core/load";
import { mountRuntime, type RuntimeHandle } from "../runtime/app";
import { registerServiceWorker } from "../runtime/pwa";
import "../style.css";
import {
  classInUse,
  deleteClass,
  deleteItem,
  deleteSkill,
  deleteTerrain,
  itemUsage,
  paintTile,
  placeUnit,
  removeUnit,
  resizeMap,
  skillUsage,
  terrainUsage,
  unitAt,
  upsertClass,
  upsertItem,
  upsertSkill,
  upsertTerrain,
} from "./model";

interface EditorState {
  game: GameDef;
  maps: MapDef[];
  mapId: string;
}

type TabId = "terrains" | "classes" | "items" | "assets" | "map" | "events" | "plugins" | "play" | "export";

interface UiState {
  tab: TabId;
  brushChar: string;
  unitClass: string;
  unitSide: Side;
  unitTool: boolean;
  runtime: RuntimeHandle | null;
}

const { game, maps } = loadGame(gameRaw, { chapter1: mapRaw, chapter2: mapRaw2 });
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
    ["items", "Objets"],
    ["assets", "Assets"],
    ["map", "Carte"],
    ["events", "Événements"],
    ["plugins", "Plugins"],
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
  else if (ui.tab === "items") renderItems(body);
  else if (ui.tab === "assets") renderAssets(body);
  else if (ui.tab === "map") renderMap(body);
  else if (ui.tab === "events") renderEvents(body);
  else if (ui.tab === "plugins") renderPlugins(body);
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

function pathInput(placeholder: string, value: string | undefined, onChange: (v: string | undefined) => void): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "text";
  input.value = value ?? "";
  input.placeholder = placeholder;
  input.addEventListener("change", () => {
    onChange(input.value.trim() || undefined);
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
  table.append(headerRow(["", "Nom", "PV", "Att", "Déf", "Dép", "Portée", ""]));
  for (const cls of state.game.classes) {
    const row = document.createElement("tr");
    const colorWrap = document.createElement("span");
    colorWrap.className = "swatch";
    colorWrap.style.background = cls.color ?? "#5a6472";
    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.value = cls.color ?? "#5a6472";
    colorInput.addEventListener("input", () => {
      state.game = upsertClass(state.game, { ...cls, color: colorInput.value });
      colorWrap.style.background = colorInput.value;
    });
    colorWrap.append(colorInput);
    cell(row, colorWrap);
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
      const usage = classInUse(state.game, state.maps, cls.id);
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
    state.game = upsertClass(state.game, { id, name: id, color: "#5a6472", maxHp: 20, attack: 8, defense: 4, moveRange: 4, minRange: 1, maxRange: 1 });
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

function renderItems(body: HTMLDivElement): void {
  const itemsPanel = panel("Objets");
  const table = document.createElement("table");
  table.append(headerRow(["Nom", "Type", "Icône", "Att", "Déf", "Soin", "Usages", ""]));
  for (const item of state.game.items) {
    const row = document.createElement("tr");
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = item.name;
    nameInput.addEventListener("change", () => {
      state.game = upsertItem(state.game, { ...item, name: nameInput.value || item.id });
      render();
    });
    cell(row, nameInput);
    const kindSelect = document.createElement("select");
    for (const kind of ["weapon", "armor", "consumable"] as const) {
      const option = document.createElement("option");
      option.value = kind;
      option.textContent = kind === "weapon" ? "Arme" : kind === "armor" ? "Armure" : "Consommable";
      if (item.kind === kind) option.selected = true;
      kindSelect.append(option);
    }
    kindSelect.addEventListener("change", () => {
      const patch: ItemDef = { ...item, kind: kindSelect.value as ItemDef["kind"] };
      if (patch.kind === "weapon") {
        patch.attack = patch.attack ?? 0;
        delete patch.heal;
        delete patch.uses;
      } else if (patch.kind === "armor") {
        patch.defense = patch.defense ?? 0;
        delete patch.attack;
        delete patch.heal;
        delete patch.uses;
      } else {
        patch.heal = patch.heal ?? 10;
        patch.uses = patch.uses ?? 1;
        delete patch.attack;
        delete patch.defense;
      }
      state.game = upsertItem(state.game, patch);
      render();
    });
    cell(row, kindSelect);
    cell(row, pathInput("assets/sprites/items/…", item.icon, (v) => {
      state.game = upsertItem(state.game, { ...item, icon: v });
    }));
    cell(
      row,
      numberInput(item.attack ?? 0, (v) => {
        state.game = upsertItem(state.game, { ...item, attack: v });
      }, 0, 999),
    );
    cell(
      row,
      numberInput(item.defense ?? 0, (v) => {
        state.game = upsertItem(state.game, { ...item, defense: v });
      }, 0, 999),
    );
    cell(
      row,
      numberInput(item.heal ?? 0, (v) => {
        state.game = upsertItem(state.game, { ...item, heal: v });
      }, 0, 999),
    );
    cell(
      row,
      numberInput(item.uses ?? 1, (v) => {
        state.game = upsertItem(state.game, { ...item, uses: v });
      }, 1, 99),
    );
    const del = document.createElement("button");
    del.textContent = "✕";
    del.classList.add("danger");
    del.addEventListener("click", () => {
      const usage = itemUsage(state.game, state.maps, item.id);
      if (usage) {
        alert(`Objet utilisé (${usage}) — retirez-le d'abord des listes d'équipement.`);
        return;
      }
      state.game = deleteItem(state.game, item.id);
      render();
    });
    cell(row, del);
    table.append(row);
  }
  itemsPanel.append(table);
  const addItem = document.createElement("button");
  addItem.textContent = "+ Nouvel objet";
  addItem.addEventListener("click", () => {
    const id = `item-${state.game.items.length + 1}`;
    state.game = upsertItem(state.game, { id, name: id, kind: "weapon", attack: 0 });
    render();
  });
  itemsPanel.append(addItem);
  body.append(itemsPanel);

  const skillsPanel = panel("Compétences");
  const skillsTable = document.createElement("table");
  skillsTable.append(headerRow(["Nom", "Type", "Icône", "Puissance", ""]));
  for (const skill of state.game.skills) {
    const row = document.createElement("tr");
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = skill.name;
    nameInput.addEventListener("change", () => {
      state.game = upsertSkill(state.game, { ...skill, name: nameInput.value || skill.id });
      render();
    });
    cell(row, nameInput);
    const kindSelect = document.createElement("select");
    for (const kind of ["strike", "heal"] as const) {
      const option = document.createElement("option");
      option.value = kind;
      option.textContent = kind === "strike" ? "Frappe" : "Soin";
      if (skill.kind === kind) option.selected = true;
      kindSelect.append(option);
    }
    kindSelect.addEventListener("change", () => {
      state.game = upsertSkill(state.game, { ...skill, kind: kindSelect.value as SkillDef["kind"] });
      render();
    });
    cell(row, kindSelect);
    cell(row, pathInput("assets/sprites/skills/…", skill.icon, (v) => {
      state.game = upsertSkill(state.game, { ...skill, icon: v });
    }));
    cell(
      row,
      numberInput(skill.power, (v) => {
        state.game = upsertSkill(state.game, { ...skill, power: v });
      }, 0, 999),
    );
    const del = document.createElement("button");
    del.textContent = "✕";
    del.classList.add("danger");
    del.addEventListener("click", () => {
      const usage = skillUsage(state.game, state.maps, skill.id);
      if (usage) {
        alert(`Compétence utilisée (${usage}) — retirez-la d'abord de la classe.`);
        return;
      }
      state.game = deleteSkill(state.game, skill.id);
      render();
    });
    cell(row, del);
    skillsTable.append(row);
  }
  skillsPanel.append(skillsTable);
  const addSkill = document.createElement("button");
  addSkill.textContent = "+ Nouvelle compétence";
  addSkill.addEventListener("click", () => {
    const id = `skill-${state.game.skills.length + 1}`;
    state.game = upsertSkill(state.game, { id, name: id, kind: "strike", power: 5 });
    render();
  });
  skillsPanel.append(addSkill);
  const hint = document.createElement("div");
  hint.className = "legend";
  hint.textContent =
    "Attribuez objets et compétences aux classes dans l'onglet Classes (champs JSON de game.json), ou aux unités via les événements giveItem.";
  skillsPanel.append(hint);
  body.append(skillsPanel);
}

function updateEvents(mapId: string, events: MapEvent[]): void {
  state.maps = state.maps.map((m) => (m.id === mapId ? { ...m, events } : m));
}

function renderEvents(body: HTMLDivElement): void {
  const map = currentMap();
  const listPanel = panel(`Événements — ${map.name}`);
  if (map.events.length === 0) {
    const empty = document.createElement("div");
    empty.className = "legend";
    empty.textContent = "Aucun événement sur cette carte.";
    listPanel.append(empty);
  }
  map.events.forEach((event, index) => {
    const item = document.createElement("div");
    item.className = "event-item";
    const head = document.createElement("div");
    head.className = "event-head";
    const idLabel = document.createElement("strong");
    idLabel.textContent = event.id;
    const kindSelect = document.createElement("select");
    for (const kind of ["mapStart", "turnStart", "tileVisit", "unitDeath"] as const) {
      const option = document.createElement("option");
      option.value = kind;
      option.textContent =
        kind === "mapStart" ? "Début de carte" : kind === "turnStart" ? "Début de tour" : kind === "tileVisit" ? "Visite de case" : "Mort d'une unité";
      if (event.trigger.kind === kind) option.selected = true;
      kindSelect.append(option);
    }
    kindSelect.addEventListener("change", () => {
      const kind = kindSelect.value as MapEvent["trigger"]["kind"];
      const trigger: MapEvent["trigger"] = { kind };
      if (kind === "turnStart") trigger.turn = 1;
      if (kind === "tileVisit") {
        trigger.x = 0;
        trigger.y = 0;
      }
      if (kind === "unitDeath") trigger.unit = map.units[0]?.id ?? "";
      updateEvents(map.id, map.events.map((e, i) => (i === index ? { ...e, trigger } : e)));
      render();
    });
    const del = document.createElement("button");
    del.textContent = "✕";
    del.classList.add("danger");
    del.addEventListener("click", () => {
      updateEvents(map.id, map.events.filter((_, i) => i !== index));
      render();
    });
    head.append(idLabel, kindSelect, del);
    item.append(head);
    const triggerFields = document.createElement("div");
    triggerFields.className = "event-trigger";
    if (event.trigger.kind === "turnStart") {
      triggerFields.append("Tour :");
      triggerFields.append(
        numberInput(event.trigger.turn ?? 1, (v) => {
          updateEvents(map.id, map.events.map((e, i) => (i === index ? { ...e, trigger: { ...e.trigger, turn: v } } : e)));
        }, 1, 9999),
      );
    } else if (event.trigger.kind === "tileVisit") {
      triggerFields.append("Case (x, y) :");
      triggerFields.append(
        numberInput(event.trigger.x ?? 0, (v) => {
          updateEvents(map.id, map.events.map((e, i) => (i === index ? { ...e, trigger: { ...e.trigger, x: v } } : e)));
        }, 0, map.width - 1),
        numberInput(event.trigger.y ?? 0, (v) => {
          updateEvents(map.id, map.events.map((e, i) => (i === index ? { ...e, trigger: { ...e.trigger, y: v } } : e)));
        }, 0, map.height - 1),
      );
    } else if (event.trigger.kind === "unitDeath") {
      triggerFields.append("Unité :");
      const unitSelect = document.createElement("select");
      for (const unit of map.units) {
        const option = document.createElement("option");
        option.value = unit.id;
        option.textContent = `${unit.name} (${unit.id})`;
        if (unit.id === event.trigger.unit) option.selected = true;
        unitSelect.append(option);
      }
      unitSelect.addEventListener("change", () => {
        updateEvents(map.id, map.events.map((e, i) => (i === index ? { ...e, trigger: { ...e.trigger, unit: unitSelect.value } } : e)));
      });
      triggerFields.append(unitSelect);
    } else {
      triggerFields.textContent = "Déclencheur : début de partie";
    }
    item.append(triggerFields);
    const commandsLabel = document.createElement("div");
    commandsLabel.className = "legend";
    commandsLabel.textContent = "Commandes (JSON) :";
    item.append(commandsLabel);
    const textarea = document.createElement("textarea");
    textarea.className = "tf-json";
    textarea.rows = Math.min(12, Math.max(3, event.commands.length * 2 + 1));
    textarea.value = JSON.stringify(event.commands, null, 2);
    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Enregistrer les commandes";
    const feedback = document.createElement("div");
    feedback.className = "valid-error";
    saveBtn.addEventListener("click", () => {
      try {
        const commands = loadEvents([{ id: event.id, trigger: event.trigger, commands: JSON.parse(textarea.value) }], "commandes", new Set(map.units.map((u) => u.id)))[0].commands;
        updateEvents(map.id, map.events.map((e, i) => (i === index ? { ...e, commands } : e)));
        feedback.className = "valid-ok";
        feedback.textContent = "Commandes enregistrées ✓";
      } catch (error) {
        feedback.className = "valid-error";
        feedback.textContent = error instanceof Error ? error.message : String(error);
      }
    });
    item.append(textarea, saveBtn, feedback);
    listPanel.append(item);
  });
  const addBtn = document.createElement("button");
  addBtn.textContent = "+ Nouvel événement";
  addBtn.addEventListener("click", () => {
    const event: MapEvent = {
      id: `event-${map.events.length + 1}`,
      trigger: { kind: "mapStart" },
      commands: [{ type: "message", text: "Nouveau message" }],
    };
    updateEvents(map.id, [...map.events, event]);
    render();
  });
  listPanel.append(addBtn);
  const hint = document.createElement("div");
  hint.className = "legend";
  hint.textContent =
    "Types de commande : message, choice, setVariable, addVariable, if, objective, victory, defeat, promote, giveItem (+ types personnalisés déclarés dans customCommands). Les événements de début de tour sans numéro se rejouent à chaque tour.";
  listPanel.append(hint);
  body.append(listPanel);
}

function renderAssets(body: HTMLDivElement): void {
  const soundsPanel = panel("Sons");
  const soundsTable = document.createElement("table");
  soundsTable.append(headerRow(["Événement", "Fichier"]));
  const labels: Record<string, string> = {
    select: "Sélection",
    move: "Déplacement",
    attack: "Attaque mêlée",
    attackBow: "Attaque à distance",
    death: "Mort",
    heal: "Soin",
    item: "Objet",
    promote: "Promotion",
    turnStart: "Début de tour",
    cancel: "Annulation",
    victory: "Victoire",
    defeat: "Défaite",
  };
  for (const key of SOUND_KEYS) {
    const row = document.createElement("tr");
    cell(row, document.createTextNode(labels[key] ?? key));
    const input = document.createElement("input");
    input.type = "text";
    input.value = state.game.sounds[key] ?? "";
    input.placeholder = "assets/sfx/…";
    input.addEventListener("change", () => {
      const sounds = { ...state.game.sounds };
      if (input.value.trim()) sounds[key] = input.value.trim();
      else delete sounds[key];
      state.game = { ...state.game, sounds };
    });
    const td = document.createElement("td");
    input.style.width = "200px";
    td.append(input);
    row.append(td);
    soundsTable.append(row);
  }
  soundsPanel.append(soundsTable);
  body.append(soundsPanel);

  const spritesPanel = panel("Sprites");
  const terrainTable = document.createElement("table");
  terrainTable.append(headerRow(["Terrain", "Sprite"]));
  for (const terrain of state.game.terrain) {
    const row = document.createElement("tr");
    cell(row, document.createTextNode(terrain.name));
    const input = document.createElement("input");
    input.type = "text";
    input.value = terrain.sprite ?? "";
    input.placeholder = "assets/sprites/terrain/…";
    input.addEventListener("change", () => {
      state.game = upsertTerrain(state.game, { ...terrain, sprite: input.value.trim() || undefined });
    });
    const td = document.createElement("td");
    input.style.width = "220px";
    td.append(input);
    row.append(td);
    terrainTable.append(row);
  }
  spritesPanel.append(terrainTable);
  const classTable = document.createElement("table");
  classTable.append(headerRow(["Classe", "Sprite", "Portrait"]));
  for (const cls of state.game.classes) {
    const row = document.createElement("tr");
    cell(row, document.createTextNode(cls.name));
    for (const field of ["sprite", "portrait"] as const) {
      const input = document.createElement("input");
      input.type = "text";
      input.value = cls[field] ?? "";
      input.placeholder = field === "sprite" ? "assets/sprites/classes/…" : "assets/sprites/portraits/…";
      input.addEventListener("change", () => {
        state.game = upsertClass(state.game, { ...cls, [field]: input.value.trim() || undefined });
      });
      const td = document.createElement("td");
      input.style.width = "200px";
      td.append(input);
      row.append(td);
    }
    classTable.append(row);
  }
  spritesPanel.append(classTable);
  const musicRow = document.createElement("div");
  musicRow.className = "event-trigger";
  musicRow.append("Musique de la carte courante :");
  const musicInput = document.createElement("input");
  musicInput.type = "text";
  musicInput.value = currentMap().music ?? "";
  musicInput.placeholder = "assets/music/map-theme.ogg";
  musicInput.style.width = "240px";
  musicInput.addEventListener("change", () => {
    const music = musicInput.value.trim();
    state.maps = state.maps.map((m) => {
      if (m.id !== state.mapId) return m;
      const next = { ...m };
      if (music) (next as MapDef).music = music;
      else delete (next as MapDef).music;
      return next;
    });
  });
  musicRow.append(musicInput);
  spritesPanel.append(musicRow);
  const hint = document.createElement("div");
  hint.className = "legend";
  hint.textContent =
    "Chemins relatifs au dossier du projet (ex. assets/sprites/classes/knight.png). Un champ vide garde le rendu procédural. Placez les fichiers correspondants dans games/<projet>/assets/.";
  spritesPanel.append(hint);
  body.append(spritesPanel);
}

function renderPlugins(body: HTMLDivElement): void {
  const pluginsPanel = panel("Plugins JavaScript");
  const hint = document.createElement("div");
  hint.className = "legend";
  hint.textContent =
    "Chaque plugin reçoit un objet api : api.variables, api.registerCommand(type, handler), api.on(trigger, handler), api.log(). Voir docs/PLUGIN_API.md.";
  pluginsPanel.append(hint);
  state.game.plugins.forEach((code, index) => {
    const item = document.createElement("div");
    item.className = "event-item";
    const head = document.createElement("div");
    head.className = "event-head";
    const label = document.createElement("strong");
    label.textContent = `Plugin ${index + 1}`;
    const del = document.createElement("button");
    del.textContent = "✕";
    del.classList.add("danger");
    del.addEventListener("click", () => {
      state.game = { ...state.game, plugins: state.game.plugins.filter((_, i) => i !== index) };
      render();
    });
    head.append(label, del);
    const textarea = document.createElement("textarea");
    textarea.className = "tf-json";
    textarea.rows = 8;
    textarea.value = code;
    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Enregistrer le plugin";
    saveBtn.addEventListener("click", () => {
      state.game = { ...state.game, plugins: state.game.plugins.map((c, i) => (i === index ? textarea.value : c)) };
      saveBtn.textContent = "Enregistré ✓";
      setTimeout(() => (saveBtn.textContent = "Enregistrer le plugin"), 1500);
    });
    item.append(head, textarea, saveBtn);
    pluginsPanel.append(item);
  });
  const addBtn = document.createElement("button");
  addBtn.textContent = "+ Nouveau plugin";
  addBtn.addEventListener("click", () => {
    const starter = `api.on("turnStart", (payload) => {\n  api.log("nouveau tour", payload.turn);\n});\n`;
    state.game = { ...state.game, plugins: [...state.game.plugins, starter] };
    render();
  });
  pluginsPanel.append(addBtn);
  body.append(pluginsPanel);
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
  ui.runtime = mountRuntime(host, engine, {
    events: maps.find((m) => m.id === state.mapId)?.events ?? [],
    plugins: loaded.plugins,
    assetsBase: "games/demo/",
  });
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
    mapBtn.addEventListener("click", () => download(`maps-${map.id}.json`, JSON.stringify({ ...map, id: undefined }, null, 2)));
    exportPanel.append(mapBtn);
  }
  const importPanel = panel("Importer un projet");
  const importHint = document.createElement("div");
  importHint.className = "legend";
  importHint.textContent = "Sélectionnez game.json et les fichiers de carte (maps-<id>.json ou <id>.json).";
  importPanel.append(importHint);
  const importInput = document.createElement("input");
  importInput.type = "file";
  importInput.multiple = true;
  importInput.accept = ".json,application/json";
  importInput.addEventListener("change", async () => {
    const files = Array.from(importInput.files ?? []);
    if (files.length === 0) return;
    try {
      let importedGame: unknown = null;
      const mapFiles: Record<string, unknown> = {};
      for (const file of files) {
        const json: unknown = JSON.parse(await file.text());
        if (file.name === "game.json") {
          importedGame = json;
        } else {
          const id = file.name.replace(/\.json$/, "").replace(/^maps-/, "");
          mapFiles[id] = json;
        }
      }
      if (!importedGame) throw new Error("fichier game.json manquant");
      const loaded = loadGame(importedGame, mapFiles);
      state.game = loaded.game;
      state.maps = loaded.maps;
      state.mapId = loaded.maps[0]?.id ?? state.mapId;
      render();
    } catch (error) {
      alert(`Import impossible : ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  importPanel.append(importInput);
  body.append(exportPanel, importPanel);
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

registerServiceWorker();
render();
