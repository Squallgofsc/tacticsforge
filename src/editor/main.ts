import gameRaw from "../../games/demo/game.json";
import mapRaw from "../../games/demo/maps/chapter1.json";
import mapRaw2 from "../../games/demo/maps/chapter2.json";
import type { ConditionOp, EventCommand, GameDef, ItemDef, MapDef, MapEvent, Side, SkillDef, VariableValue } from "../core/types";
import { SOUND_KEYS } from "../core/types";
import { GameEngine } from "../core/engine";
import { loadEvents } from "../core/events";
import { loadGame } from "../core/load";
import { defaultText, getContentLanguages, resolveText } from "../core/localized";
import type { LocalizedText } from "../core/types";
import { resolveAsset } from "../render/sprites";
import { mountRuntime, type RuntimeHandle } from "../runtime/app";
import { registerServiceWorker } from "../runtime/pwa";
import "../style.css";
import {
  chaptersWithout,
  classInUse,
  deleteClass,
  deleteItem,
  deleteSkill,
  deleteTerrain,
  freeMapId,
  itemUsage,
  newCommand,
  newMapDraft,
  paintTile,
  placeUnit,
  removeUnit,
  reorderChapters,
  resizeMap,
  skillUsage,
  terrainUsage,
  unitAt,
  upsertClass,
  upsertItem,
  upsertSkill,
  upsertTerrain,
  withChapters,
  withoutMap,
  type SimpleCommandType,
} from "./model";

interface EditorState {
  game: GameDef;
  maps: MapDef[];
  mapId: string;
}

type TabId = "terrains" | "classes" | "items" | "assets" | "map" | "events" | "plugins" | "play" | "demo" | "export";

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

interface Snapshot {
  game: GameDef;
  maps: MapDef[];
  mapId: string;
}

const undoStack: Snapshot[] = [];
const redoStack: Snapshot[] = [];
const capture = (): Snapshot => ({
  game: structuredClone(state.game),
  maps: structuredClone(state.maps),
  mapId: state.mapId,
});
const restore = (snapshot: Snapshot): void => {
  setGame(snapshot.game);
  state.maps = snapshot.maps;
  state.mapId = snapshot.mapId;
};
const pushHistory = (): void => {
  undoStack.push(capture());
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
};
const undo = (): boolean => {
  const snapshot = undoStack.pop();
  if (!snapshot) return false;
  redoStack.push(capture());
  restore(snapshot);
  render();
  return true;
};
const redo = (): boolean => {
  const snapshot = redoStack.pop();
  if (!snapshot) return false;
  undoStack.push(capture());
  restore(snapshot);
  render();
  return true;
};
function setGame(game: GameDef): void {
  pushHistory();
  setGame(game);
}
function setMaps(maps: MapDef[]): void {
  pushHistory();
  state.maps = maps;
}
function setMapId(mapId: string): void {
  pushHistory();
  state.mapId = mapId;
}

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

interface TranslatorLike {
  create(options: { sourceLanguage: string; targetLanguage: string }): Promise<{ translate(text: string): Promise<string> }>;
}

async function autoTranslate(text: string, source: string, target: string): Promise<string | null> {
  const ctor = (window as unknown as { Translator?: TranslatorLike }).Translator;
  if (!ctor || typeof ctor.create !== "function") return null;
  try {
    const translator = await ctor.create({ sourceLanguage: source, targetLanguage: target });
    return await translator.translate(text);
  } catch {
    return null;
  }
}

function localizedTextEditor(value: LocalizedText, onChange: (next: LocalizedText) => void, hint: string): HTMLElement {
  const wrap = document.createElement("span");
  wrap.className = "tf-l10n";
  const langs = getContentLanguages();
  const base = document.createElement("input");
  base.type = "text";
  base.value = defaultText(value);
  base.placeholder = hint;
  base.title = `Langue par défaut : ${langs[0]}`;
  const current: Record<string, string> = typeof value === "string" ? { [langs[0]]: value } : { ...value };
  const emit = (): void => {
    onChange(langs.length === 1 ? current[langs[0]] : { ...current });
  };
  base.addEventListener("change", () => {
    current[langs[0]] = base.value;
    emit();
  });
  wrap.append(base);
  if (langs.length > 1) {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Traductions";
    details.append(summary);
    for (const lang of langs.slice(1)) {
      const line = document.createElement("div");
      line.className = "tf-l10n-row";
      const tag = document.createElement("code");
      tag.textContent = lang;
      const input = document.createElement("input");
      input.type = "text";
      input.value = typeof value === "object" ? value[lang] ?? "" : "";
      input.placeholder = lang;
      const translateBtn = document.createElement("button");
      translateBtn.textContent = "⇄";
      translateBtn.type = "button";
      translateBtn.title = `Traduction automatique (${langs[0]} → ${lang})`;
      translateBtn.addEventListener("click", () => {
        const source = base.value;
        if (!source) return;
        translateBtn.disabled = true;
        void autoTranslate(source, langs[0], lang).then((result) => {
          translateBtn.disabled = false;
          if (result === null) {
            alert("Traduction automatique indisponible dans ce navigateur (API Translator absente). Traduisez manuellement.");
            return;
          }
          input.value = result;
          current[lang] = result;
          emit();
        });
      });
      input.addEventListener("change", () => {
        current[lang] = input.value;
        emit();
      });
      line.append(tag, input, translateBtn);
      details.append(line);
    }
    wrap.append(details);
  }
  return wrap;
}

function stripLanguage(value: unknown, lang: string): unknown {
  if (Array.isArray(value)) return value.map((entry) => stripLanguage(entry, lang));
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const isFlatText = entries.every(([, v]) => typeof v === "string");
    const out: Record<string, unknown> = {};
    for (const [key, v] of entries) {
      if (isFlatText && key === lang) continue;
      out[key] = stripLanguage(v, lang);
    }
    return out;
  }
  return value;
}

function render(): void {
  if (ui.runtime) {
    ui.runtime.destroy();
    ui.runtime = null;
  }
  app.innerHTML = "";
  const title = document.createElement("h1");
  title.textContent = `TacticsForge — Éditeur (${resolveText(state.game.title, "title")})`;
  app.append(title);
  const historyBar = document.createElement("div");
  historyBar.className = "tf-history-bar";
  const undoBtn = document.createElement("button");
  undoBtn.textContent = "↩ Annuler (Ctrl+Z)";
  undoBtn.disabled = undoStack.length === 0;
  undoBtn.addEventListener("click", () => undo());
  const redoBtn = document.createElement("button");
  redoBtn.textContent = "↪ Rétablir (Ctrl+Y)";
  redoBtn.disabled = redoStack.length === 0;
  redoBtn.addEventListener("click", () => redo());
  historyBar.append(undoBtn, redoBtn);
  app.append(historyBar);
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
    ["demo", "Démo"],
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
  else if (ui.tab === "demo") renderDemo(body);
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

function assetPreview(path: string | undefined): HTMLElement {
  const wrap = document.createElement("span");
  wrap.className = "asset-preview";
  if (!path) return wrap;
  const img = document.createElement("img");
  img.alt = "";
  img.src = resolveAsset("games/demo/", path);
  img.addEventListener("error", () => {
    img.remove();
  });
  wrap.append(img);
  return wrap;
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
  const langPanel = panel("Langues du jeu (1 à 5)");
  const langHint = document.createElement("p");
  langHint.textContent = "Première langue = langue par défaut (repli si une traduction manque). Les noms et les textes du jeu acceptent un objet {\"fr\": \"…\", \"en\": \"…\"} ou une simple chaîne.";
  langPanel.append(langHint);
  const langRow = document.createElement("div");
  langRow.className = "tf-l10n-row";
  const declared = state.game.languages ?? ["fr"];
  for (const lang of declared) {
    const chip = document.createElement("span");
    chip.className = "tf-l10n-chip";
    chip.textContent = lang;
    if (declared.length > 1) {
      const remove = document.createElement("button");
      remove.textContent = "×";
      remove.type = "button";
      remove.title = "Retirer cette langue (les traductions correspondantes sont supprimées)";
      remove.addEventListener("click", () => {
        const next = declared.filter((l) => l !== lang);
        const game = stripLanguage(JSON.parse(JSON.stringify(state.game)), lang) as GameDef;
        const maps = state.maps.map((m) => stripLanguage(JSON.parse(JSON.stringify(m)), lang) as MapDef);
        setGame({ ...game, languages: next });
        setMaps(maps);
        render();
      });
      chip.append(remove);
    }
    langRow.append(chip);
  }
  const langInput = document.createElement("input");
  langInput.type = "text";
  langInput.placeholder = "ex. de, es, pt-BR";
  const addLang = document.createElement("button");
  addLang.textContent = "+ Langue";
  addLang.type = "button";
  addLang.addEventListener("click", () => {
    const code = langInput.value.trim();
    if (!/^[a-z]{2}(-[A-Za-z]{2})?$/.test(code)) {
      alert("Code de langue invalide (ex. de, en, pt-BR).");
      return;
    }
    if (declared.includes(code)) {
      alert("Langue déjà déclarée.");
      return;
    }
    if (declared.length >= 5) {
      alert("5 langues maximum.");
      return;
    }
    setGame({ ...state.game, languages: [...declared, code] });
    render();
  });
  langRow.append(langInput, addLang);
  langPanel.append(langRow);
  body.append(langPanel);
  const listPanel = panel("Terrains");
  const table = document.createElement("table");
  table.append(headerRow(["", "Nom", "Coût", "Déf. %", ""]));
  for (const terrain of state.game.terrain) {
    const row = document.createElement("tr");
    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.value = terrain.color;
    colorInput.addEventListener("input", () => {
      setGame(upsertTerrain(state.game, { ...terrain, color: colorInput.value }));
      if (ui.tab === "terrains") render();
    });
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = terrain.color;
    swatch.append(colorInput);
    cell(row, swatch);
    cell(
      row,
      localizedTextEditor(terrain.name, (v) => {
        setGame(upsertTerrain(state.game, { ...terrain, name: v || terrain.id }));
        render();
      }, "Nom"),
    );
    cell(
      row,
      numberInput(terrain.moveCost, (v) => {
        setGame(upsertTerrain(state.game, { ...terrain, moveCost: v }));
        render();
      }, 0, 99),
    );
    cell(
      row,
      numberInput(terrain.defenseBonus, (v) => {
        setGame(upsertTerrain(state.game, { ...terrain, defenseBonus: v }));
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
      setGame(deleteTerrain(state.game, terrain.id));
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
    setGame(upsertTerrain(state.game, { id, name: id, color: "#888888", moveCost: 1, defenseBonus: 0 }));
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
      setGame(upsertClass(state.game, { ...cls, color: colorInput.value }));
      colorWrap.style.background = colorInput.value;
    });
    colorWrap.append(colorInput);
    cell(row, colorWrap);
    cell(
      row,
      localizedTextEditor(cls.name, (v) => {
        setGame(upsertClass(state.game, { ...cls, name: v || cls.id }));
        render();
      }, "Nom"),
    );
    cell(
      row,
      numberInput(cls.maxHp, (v) => {
        setGame(upsertClass(state.game, { ...cls, maxHp: v }));
        render();
      }, 1),
    );
    cell(
      row,
      numberInput(cls.attack, (v) => {
        setGame(upsertClass(state.game, { ...cls, attack: v }));
        render();
      }),
    );
    cell(
      row,
      numberInput(cls.defense, (v) => {
        setGame(upsertClass(state.game, { ...cls, defense: v }));
        render();
      }),
    );
    cell(
      row,
      numberInput(cls.moveRange, (v) => {
        setGame(upsertClass(state.game, { ...cls, moveRange: v }));
        render();
      }, 0, 30),
    );
    const rangeCell = document.createElement("td");
    rangeCell.append(
      numberInput(cls.minRange, (v) => {
        setGame(upsertClass(state.game, { ...cls, minRange: Math.min(v, cls.maxRange) }));
        render();
      }, 1, 30),
      document.createTextNode("–"),
      numberInput(cls.maxRange, (v) => {
        setGame(upsertClass(state.game, { ...cls, maxRange: Math.max(v, cls.minRange) }));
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
      setGame(deleteClass(state.game, cls.id));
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
    setGame(upsertClass(state.game, { id, name: id, color: "#5a6472", maxHp: 20, attack: 8, defense: 4, moveRange: 4, minRange: 1, maxRange: 1 }));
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
    option.textContent = resolveText(m.name, "map");
    if (m.id === state.mapId) option.selected = true;
    mapSelect.append(option);
  }
  mapSelect.addEventListener("change", () => {
    setMapId(mapSelect.value);
    render();
  });
  toolsPanel.append(mapSelect);
  const managePanel = panel("Cartes & chapitres");
  const newMapBtn = document.createElement("button");
  newMapBtn.textContent = "+ Nouvelle carte";
  newMapBtn.addEventListener("click", () => {
    const id = freeMapId(state.maps);
    const fill = Object.keys(state.game.terrainLegend)[0] ?? ".";
    const draft = newMapDraft(id, "Nouvelle carte", 16, 12, fill);
    const chapters = state.game.chapters ? [...state.game.chapters, id] : state.game.chapters;
    pushHistory();
    state.maps = [...state.maps, draft];
    if (chapters) state.game = { ...state.game, chapters };
    state.mapId = id;
    render();
  });
  managePanel.append(newMapBtn);
  const deleteMapBtn = document.createElement("button");
  deleteMapBtn.textContent = "Supprimer cette carte";
  deleteMapBtn.classList.add("danger");
  deleteMapBtn.addEventListener("click", () => {
    if (state.maps.length <= 1) {
      alert("Impossible de supprimer la dernière carte du projet.");
      return;
    }
    if (!confirm(`Supprimer la carte « ${map.name} » ?`)) return;
    const result = withoutMap(state.game, state.maps, map.id);
    if (!result) return;
    pushHistory();
    state.game = result.game;
    state.maps = result.maps;
    state.mapId = result.maps[0].id;
    render();
  });
  managePanel.append(deleteMapBtn);
  const chaptersTitle = document.createElement("div");
  chaptersTitle.className = "legend";
  chaptersTitle.textContent = "Ordre des chapitres :";
  managePanel.append(chaptersTitle);
  if (!state.game.chapters) {
    const enableBtn = document.createElement("button");
    enableBtn.textContent = "Activer le mode campagne";
    enableBtn.addEventListener("click", () => {
      setGame(withChapters(state.game, [state.mapId]));
      render();
    });
    const hint = document.createElement("div");
    hint.className = "legend";
    hint.textContent = "Projet mono-carte. Activez le mode campagne pour enchaîner plusieurs cartes.";
    managePanel.append(hint, enableBtn);
  } else {
    state.game.chapters.forEach((chapterId, chapterIndex) => {
      const chapterMap = state.maps.find((m) => m.id === chapterId);
      const row = document.createElement("div");
      row.className = "tf-chapter-row";
      const label = document.createElement("span");
      label.textContent = `${chapterIndex + 1}. ${chapterMap?.name ?? chapterId}`;
      const up = document.createElement("button");
      up.textContent = "↑";
      up.disabled = chapterIndex === 0;
      up.addEventListener("click", () => {
        setGame(reorderChapters(state.game, chapterIndex, chapterIndex - 1));
        render();
      });
      const down = document.createElement("button");
      down.textContent = "↓";
      down.disabled = chapterIndex === state.game.chapters!.length - 1;
      down.addEventListener("click", () => {
        setGame(reorderChapters(state.game, chapterIndex, chapterIndex + 1));
        render();
      });
      const remove = document.createElement("button");
      remove.textContent = "✕";
      remove.classList.add("danger");
      remove.title = "Retirer du fil de campagne (la carte est conservée)";
      remove.addEventListener("click", () => {
        setGame(chaptersWithout(state.game, chapterId));
        render();
      });
      row.append(label, up, down, remove);
      managePanel.append(row);
    });
    const addRow = document.createElement("div");
    addRow.className = "tf-chapter-row";
    const available = state.maps.filter((m) => !state.game.chapters!.includes(m.id));
    if (available.length > 0) {
      const addSelect = document.createElement("select");
      for (const m of available) {
        const option = document.createElement("option");
        option.value = m.id;
        option.textContent = resolveText(m.name, "map");
        addSelect.append(option);
      }
      const addChapterBtn = document.createElement("button");
      addChapterBtn.textContent = "+ Ajouter au fil";
      addChapterBtn.addEventListener("click", () => {
        setGame(withChapters(state.game, [...state.game.chapters!, addSelect.value]));
        render();
      });
      addRow.append(addSelect, addChapterBtn);
      managePanel.append(addRow);
    }
    const disableBtn = document.createElement("button");
    disableBtn.textContent = "Revenir en mono-carte";
    disableBtn.addEventListener("click", () => {
      setGame({ ...state.game, chapters: undefined });
      render();
    });
    managePanel.append(disableBtn);
  }
  toolsPanel.append(managePanel);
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
      option.textContent = resolveText(cls.name, "class");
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
      setMaps(state.maps.map((m) => (m.id === map.id ? resizeMap(m, v, m.height, ui.brushChar) : m)));
      render();
    }, 1, 128),
    numberInput(map.height, (v) => {
      setMaps(state.maps.map((m) => (m.id === map.id ? resizeMap(m, m.width, v, ui.brushChar) : m)));
      render();
    }, 1, 128),
  );
  const canvasPanel = panel(resolveText(map.name, "map"));
  const canvas = document.createElement("canvas");
  drawMapCanvas(canvas, map);
  canvas.addEventListener("click", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / MAP_TILE);
    const y = Math.floor((event.clientY - rect.top) / MAP_TILE);
    if (ui.unitTool) {
      if (unitAt(map, x, y)) {
        setMaps(state.maps.map((m) => (m.id === map.id ? removeUnit(m, x, y) : m)));
      } else {
        setMaps(
          state.maps.map((m) =>
            m.id === map.id ? placeUnit(m, { id: `unit-${Date.now()}`, name: "Unité", class: ui.unitClass, side: ui.unitSide, x, y }) : m,
          ),
        );
      }
    } else {
      setMaps(state.maps.map((m) => (m.id === map.id ? paintTile(m, ui.brushChar, x, y) : m)));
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
    cell(
      row,
      localizedTextEditor(item.name, (v) => {
        setGame(upsertItem(state.game, { ...item, name: v || item.id }));
        render();
      }, "Nom"),
    );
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
      setGame(upsertItem(state.game, patch));
      render();
    });
    cell(row, kindSelect);
    cell(row, assetPreview(item.icon), pathInput("assets/sprites/items/…", item.icon, (v) => {
      setGame(upsertItem(state.game, { ...item, icon: v }));
      render();
    }));
    cell(
      row,
      numberInput(item.attack ?? 0, (v) => {
        setGame(upsertItem(state.game, { ...item, attack: v }));
      }, 0, 999),
    );
    cell(
      row,
      numberInput(item.defense ?? 0, (v) => {
        setGame(upsertItem(state.game, { ...item, defense: v }));
      }, 0, 999),
    );
    cell(
      row,
      numberInput(item.heal ?? 0, (v) => {
        setGame(upsertItem(state.game, { ...item, heal: v }));
      }, 0, 999),
    );
    cell(
      row,
      numberInput(item.uses ?? 1, (v) => {
        setGame(upsertItem(state.game, { ...item, uses: v }));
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
      setGame(deleteItem(state.game, item.id));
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
    setGame(upsertItem(state.game, { id, name: id, kind: "weapon", attack: 0 }));
    render();
  });
  itemsPanel.append(addItem);
  body.append(itemsPanel);

  const skillsPanel = panel("Compétences");
  const skillsTable = document.createElement("table");
  skillsTable.append(headerRow(["Nom", "Type", "Icône", "Puissance", ""]));
  for (const skill of state.game.skills) {
    const row = document.createElement("tr");
    cell(
      row,
      localizedTextEditor(skill.name, (v) => {
        setGame(upsertSkill(state.game, { ...skill, name: v || skill.id }));
        render();
      }, "Nom"),
    );
    const kindSelect = document.createElement("select");
    for (const kind of ["strike", "heal"] as const) {
      const option = document.createElement("option");
      option.value = kind;
      option.textContent = kind === "strike" ? "Frappe" : "Soin";
      if (skill.kind === kind) option.selected = true;
      kindSelect.append(option);
    }
    kindSelect.addEventListener("change", () => {
      setGame(upsertSkill(state.game, { ...skill, kind: kindSelect.value as SkillDef["kind"] }));
      render();
    });
    cell(row, kindSelect);
    cell(row, assetPreview(skill.icon), pathInput("assets/sprites/skills/…", skill.icon, (v) => {
      setGame(upsertSkill(state.game, { ...skill, icon: v }));
      render();
    }));
    cell(
      row,
      numberInput(skill.power, (v) => {
        setGame(upsertSkill(state.game, { ...skill, power: v }));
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
      setGame(deleteSkill(state.game, skill.id));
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
    setGame(upsertSkill(state.game, { id, name: id, kind: "strike", power: 5 }));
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
  setMaps(state.maps.map((m) => (m.id === mapId ? { ...m, events } : m)));
}


const COMMAND_TYPES: Array<[string, string]> = [
  ["message", "Message"],
  ["choice", "Choix"],
  ["setVariable", "Définir variable"],
  ["addVariable", "Ajouter à une variable"],
  ["if", "Condition"],
  ["objective", "Objectif"],
  ["victory", "Victoire"],
  ["defeat", "Défaite"],
  ["nextChapter", "Chapitre suivant"],
  ["promote", "Promotion"],
  ["giveItem", "Donner un objet"],
  ["custom", "Personnalisé"],
];

function parseVariableValue(raw: string): VariableValue {
  const value = raw.trim();
  if (value === "true") return true;
  if (value === "false") return false;
  if (value !== "" && !Number.isNaN(Number(value))) return Number(value);
  return raw;
}

function renderCommandList(
  host: HTMLDivElement,
  getCommands: () => EventCommand[],
  onChange: (commands: EventCommand[], rerender: boolean) => void,
  map: MapDef,
  depth: number,
): void {
  host.innerHTML = "";
  const commands = getCommands();
  const indent = depth > 0 ? `${depth * 18}px` : "";
  commands.forEach((command, index) => {
    const row = document.createElement("div");
    row.className = "tf-cmd-row";
    row.style.marginLeft = indent;
    const typeSelect = document.createElement("select");
    for (const [value, label] of COMMAND_TYPES) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      if (command.type === value) option.selected = true;
      typeSelect.append(option);
    }
    typeSelect.addEventListener("change", () => {
      const next = [...getCommands()];
      next[index] = newCommand(typeSelect.value as SimpleCommandType);
      onChange(next, true);
    });
    row.append(typeSelect);
    const textInput = (value: string, on: (v: string) => void): HTMLInputElement => {
      const input = document.createElement("input");
      input.type = "text";
      input.value = value;
      input.addEventListener("change", () => on(input.value));
      return input;
    };
    const patch = (fields: Record<string, unknown>): void => {
      const next = [...getCommands()];
      next[index] = { ...command, ...fields } as EventCommand;
      onChange(next, false);
    };
    const unitSelect = (value: string, on: (v: string) => void): HTMLSelectElement => {
      const select = document.createElement("select");
      const none = document.createElement("option");
      none.value = "";
      none.textContent = "—";
      select.append(none);
      for (const unit of map.units) {
        const option = document.createElement("option");
        option.value = unit.id;
        option.textContent = `${resolveText(unit.name, "unit")} (${unit.id})`;
        if (unit.id === value) option.selected = true;
        select.append(option);
      }
      select.addEventListener("change", () => on(select.value));
      return select;
    };
    if (command.type === "message") {
      row.append(localizedTextEditor(command.text, (v) => patch({ text: v }), "Message"));
      row.append(unitSelect(command.speaker ?? "", (v) => patch({ speaker: v || undefined })));
    } else if (command.type === "choice") {
      row.append(localizedTextEditor(command.text, (v) => patch({ text: v }), "Question"));
      const optionsBox = document.createElement("span");
      optionsBox.className = "tf-l10n-options";
      command.options.forEach((option, index) => {
        optionsBox.append(
          localizedTextEditor(option, (v) => {
            const next = [...command.options];
            next[index] = v;
            patch({ options: next });
          }, `Option ${index + 1}`),
        );
      });
      const addOption = document.createElement("button");
      addOption.textContent = "+ option";
      addOption.type = "button";
      addOption.addEventListener("click", () => patch({ options: [...command.options, ""] }));
      optionsBox.append(addOption);
      row.append(optionsBox);
      row.append(textInput(command.variable, (v) => patch({ variable: v })));
      row.append(unitSelect(command.speaker ?? "", (v) => patch({ speaker: v || undefined })));
    } else if (command.type === "setVariable") {
      row.append(textInput(command.name, (v) => patch({ name: v })));
      row.append(textInput(String(command.value), (v) => patch({ value: parseVariableValue(v) })));
    } else if (command.type === "addVariable") {
      row.append(textInput(command.name, (v) => patch({ name: v })));
      row.append(numberInput(command.value, (v) => patch({ value: v }), -999999, 999999));
    } else if (command.type === "objective") {
      row.append(localizedTextEditor(command.text, (v) => patch({ text: v }), "Objectif"));
    } else if (command.type === "promote") {
      row.append(unitSelect(command.unit, (v) => patch({ unit: v })));
    } else if (command.type === "giveItem") {
      row.append(unitSelect(command.unit, (v) => patch({ unit: v })));
      const itemSelect = document.createElement("select");
      for (const item of state.game.items) {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = `${resolveText(item.name, "item")} (${item.id})`;
        if (item.id === command.item) option.selected = true;
        itemSelect.append(option);
      }
      itemSelect.addEventListener("change", () => patch({ item: itemSelect.value }));
      row.append(itemSelect);
      if (command.uses !== undefined) {
        row.append(numberInput(command.uses, (v) => patch({ uses: v }), 1, 999));
      } else {
        const usesBtn = document.createElement("button");
        usesBtn.textContent = "+ utilisations";
        usesBtn.title = "Préciser un nombre d'utilisations";
        usesBtn.addEventListener("click", () => patch({ uses: 1 }));
        row.append(usesBtn);
      }
    } else if (command.type === "custom") {
      row.append(textInput(command.customType, (v) => patch({ customType: v })));
      const argsArea = document.createElement("textarea");
      argsArea.className = "tf-json";
      argsArea.rows = 2;
      argsArea.value = JSON.stringify(command.args ?? {}, null, 2);
      argsArea.addEventListener("change", () => {
        try {
          patch({ args: JSON.parse(argsArea.value) as Record<string, unknown> });
        } catch {
          return;
        }
      });
      row.append(argsArea);
    } else if (command.type === "if") {
      row.append(
        textInput(command.condition.variable, (v) => patch({ condition: { ...command.condition, variable: v } })),
      );
      const opSelect = document.createElement("select");
      for (const op of ["equals", "greaterThan", "lessThan"] as const) {
        const option = document.createElement("option");
        option.value = op;
        option.textContent = op === "equals" ? "=" : op === "greaterThan" ? ">" : "<";
        if (command.condition.op === op) option.selected = true;
        opSelect.append(option);
      }
      opSelect.addEventListener("change", () =>
        patch({ condition: { ...command.condition, op: opSelect.value as ConditionOp } }),
      );
      row.append(opSelect);
      row.append(
        textInput(String(command.condition.value), (v) =>
          patch({ condition: { ...command.condition, value: parseVariableValue(v) } }),
        ),
      );
    }
    const moveUp = document.createElement("button");
    moveUp.textContent = "↑";
    moveUp.disabled = index === 0;
    moveUp.addEventListener("click", () => {
      const next = [...getCommands()];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      onChange(next, true);
    });
    const moveDown = document.createElement("button");
    moveDown.textContent = "↓";
    moveDown.disabled = index === commands.length - 1;
    moveDown.addEventListener("click", () => {
      const next = [...getCommands()];
      [next[index], next[index + 1]] = [next[index + 1], next[index]];
      onChange(next, true);
    });
    const del = document.createElement("button");
    del.textContent = "✕";
    del.classList.add("danger");
    del.addEventListener("click", () => {
      onChange(getCommands().filter((_, i) => i !== index), true);
    });
    row.append(moveUp, moveDown, del);
    host.append(row);
    if (command.type === "if") {
      const branchHost = document.createElement("div");
      const renderBranch = (branchKey: "then" | "else"): void => {
        branchHost.innerHTML = "";
        const branchLabel = document.createElement("div");
        branchLabel.className = "legend";
        branchLabel.textContent = branchKey === "then" ? "Alors :" : "Sinon :";
        branchLabel.style.marginLeft = `${(depth + 1) * 18}px`;
        branchHost.append(branchLabel);
        const listHost = document.createElement("div");
        branchHost.append(listHost);
        renderCommandList(
          listHost,
          () => {
            const parent = getCommands()[index];
            if (!parent || parent.type !== "if") return [];
            return branchKey === "then" ? parent.then : parent.else ?? [];
          },
          (cmds, rerender) => {
            const parent = getCommands()[index];
            if (!parent || parent.type !== "if") return;
            const nextCmd: EventCommand =
              branchKey === "then"
                ? { ...parent, then: cmds }
                : cmds.length > 0
                  ? { ...parent, else: cmds }
                  : { ...parent, else: undefined };
            const next = [...getCommands()];
            next[index] = nextCmd;
            onChange(next, false);
            if (rerender) renderBranch(branchKey);
          },
          map,
          depth + 1,
        );
      };
      renderBranch("then");
      renderBranch("else");
      host.append(branchHost);
    }
  });
  const addRow = document.createElement("div");
  addRow.className = "tf-cmd-row";
  addRow.style.marginLeft = indent;
  const addSelect = document.createElement("select");
  for (const [value, label] of COMMAND_TYPES) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    addSelect.append(option);
  }
  const addBtn = document.createElement("button");
  addBtn.textContent = "+ Ajouter une commande";
  addBtn.addEventListener("click", () => {
    onChange([...getCommands(), newCommand(addSelect.value as SimpleCommandType)], true);
  });
  addRow.append(addSelect, addBtn);
  host.append(addRow);
}

function renderEvents(body: HTMLDivElement): void {
  const map = currentMap();
  const freshEvents = (): MapEvent[] => state.maps.find((m) => m.id === map.id)?.events ?? [];
  const listPanel = panel(`Événements — ${resolveText(map.name, "map")}`);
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
      updateEvents(map.id, freshEvents().map((e, i) => (i === index ? { ...e, trigger } : e)));
      render();
    });
    const del = document.createElement("button");
    del.textContent = "✕";
    del.classList.add("danger");
    del.addEventListener("click", () => {
      updateEvents(map.id, freshEvents().filter((_, i) => i !== index));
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
          updateEvents(map.id, freshEvents().map((e, i) => (i === index ? { ...e, trigger: { ...e.trigger, turn: v } } : e)));
        }, 1, 9999),
      );
    } else if (event.trigger.kind === "tileVisit") {
      triggerFields.append("Case (x, y) :");
      triggerFields.append(
        numberInput(event.trigger.x ?? 0, (v) => {
          updateEvents(map.id, freshEvents().map((e, i) => (i === index ? { ...e, trigger: { ...e.trigger, x: v } } : e)));
        }, 0, map.width - 1),
        numberInput(event.trigger.y ?? 0, (v) => {
          updateEvents(map.id, freshEvents().map((e, i) => (i === index ? { ...e, trigger: { ...e.trigger, y: v } } : e)));
        }, 0, map.height - 1),
      );
    } else if (event.trigger.kind === "unitDeath") {
      triggerFields.append("Unité :");
      const unitSelect = document.createElement("select");
      for (const unit of map.units) {
        const option = document.createElement("option");
        option.value = unit.id;
        option.textContent = `${resolveText(unit.name, "unit")} (${unit.id})`;
        if (unit.id === event.trigger.unit) option.selected = true;
        unitSelect.append(option);
      }
      unitSelect.addEventListener("change", () => {
        updateEvents(map.id, freshEvents().map((e, i) => (i === index ? { ...e, trigger: { ...e.trigger, unit: unitSelect.value } } : e)));
      });
      triggerFields.append(unitSelect);
    } else {
      triggerFields.textContent = "Déclencheur : début de partie";
    }
    item.append(triggerFields);
    const commandsLabel = document.createElement("div");
    commandsLabel.className = "legend";
    commandsLabel.textContent = "Commandes :";
    const jsonToggle = document.createElement("button");
    jsonToggle.textContent = "Mode JSON";
    let jsonMode = false;
    const commandsHost = document.createElement("div");
    const currentEvent = (): MapEvent | undefined => state.maps.find((m) => m.id === map.id)?.events[index];
    const commitCommands = (commands: EventCommand[]): void => {
      updateEvents(map.id, freshEvents().map((e, i) => (i === index ? { ...e, commands } : e)));
    };
    const renderCommands = (): void => {
      commandsHost.innerHTML = "";
      const current = currentEvent();
      if (!current) return;
      if (jsonMode) {
        const textarea = document.createElement("textarea");
        textarea.className = "tf-json";
        textarea.rows = Math.min(12, Math.max(3, current.commands.length * 2 + 1));
        textarea.value = JSON.stringify(current.commands, null, 2);
        const saveBtn = document.createElement("button");
        saveBtn.textContent = "Enregistrer les commandes";
        const feedback = document.createElement("div");
        feedback.className = "valid-error";
        saveBtn.addEventListener("click", () => {
          try {
            const commands = loadEvents([{ id: current.id, trigger: current.trigger, commands: JSON.parse(textarea.value) }], "commandes", new Set(map.units.map((u) => u.id)))[0].commands;
            commitCommands(commands);
            feedback.className = "valid-ok";
            feedback.textContent = "Commandes enregistrées ✓";
          } catch (error) {
            feedback.className = "valid-error";
            feedback.textContent = error instanceof Error ? error.message : String(error);
          }
        });
        commandsHost.append(textarea, saveBtn, feedback);
      } else {
        renderCommandList(commandsHost, () => currentEvent()?.commands ?? [], commitCommands, map, 0);
      }
    };
    jsonToggle.addEventListener("click", () => {
      jsonMode = !jsonMode;
      jsonToggle.textContent = jsonMode ? "Mode formulaire" : "Mode JSON";
      renderCommands();
    });
    item.append(commandsLabel, jsonToggle, commandsHost);
    renderCommands();
    listPanel.append(item);
  });
  const addBtn = document.createElement("button");
  addBtn.textContent = "+ Nouvel événement";
  addBtn.addEventListener("click", () => {
    const event: MapEvent = {
      id: `event-${freshEvents().length + 1}`,
      trigger: { kind: "mapStart" },
      commands: [{ type: "message", text: "Nouveau message" }],
    };
    updateEvents(map.id, [...freshEvents(), event]);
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
      setGame({ ...state.game, sounds });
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
    cell(row, document.createTextNode(resolveText(terrain.name, "terrain")));
    const input = document.createElement("input");
    input.type = "text";
    input.value = terrain.sprite ?? "";
    input.placeholder = "assets/sprites/terrain/…";
    input.addEventListener("change", () => {
      setGame(upsertTerrain(state.game, { ...terrain, sprite: input.value.trim() || undefined }));
      render();
    });
    const td = document.createElement("td");
    input.style.width = "220px";
    td.append(assetPreview(terrain.sprite), input);
    row.append(td);
    terrainTable.append(row);
  }
  spritesPanel.append(terrainTable);
  const classTable = document.createElement("table");
  classTable.append(headerRow(["Classe", "Sprite", "Portrait"]));
  for (const cls of state.game.classes) {
    const row = document.createElement("tr");
    cell(row, document.createTextNode(resolveText(cls.name, "class")));
    for (const field of ["sprite", "portrait"] as const) {
      const input = document.createElement("input");
      input.type = "text";
      input.value = cls[field] ?? "";
      input.placeholder = field === "sprite" ? "assets/sprites/classes/…" : "assets/sprites/portraits/…";
      input.addEventListener("change", () => {
        setGame(upsertClass(state.game, { ...cls, [field]: input.value.trim() || undefined }));
        render();
      });
      const td = document.createElement("td");
      input.style.width = "200px";
      td.append(assetPreview(cls[field]), input);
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
    setMaps(
      state.maps.map((m) => {
      if (m.id !== state.mapId) return m;
      const next = { ...m };
      if (music) (next as MapDef).music = music;
      else delete (next as MapDef).music;
      return next;
    }),
  );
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
      setGame({ ...state.game, plugins: state.game.plugins.filter((_, i) => i !== index) });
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
      setGame({ ...state.game, plugins: state.game.plugins.map((c, i) => (i === index ? textarea.value : c)) });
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
    setGame({ ...state.game, plugins: [...state.game.plugins, starter] });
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
  const start = (): void => {
    const { game, mapFiles } = serialize();
    const { game: loaded, maps } = loadGame(game, mapFiles);
    const engine = new GameEngine(loaded, maps, state.mapId);
    ui.runtime = mountRuntime(host, engine, {
      events: maps.find((m) => m.id === state.mapId)?.events ?? [],
      plugins: loaded.plugins,
      assetsBase: "games/demo/",
      showEditorLink: false,
      onLocaleChange: () => {
        ui.runtime?.destroy();
        ui.runtime = null;
        host.innerHTML = "";
        start();
      },
    });
  };
  start();
}

function demoProject(): { game: unknown; mapFiles: Record<string, unknown> } {
  return {
    game: JSON.parse(JSON.stringify(gameRaw)),
    mapFiles: {
      chapter1: JSON.parse(JSON.stringify(mapRaw)),
      chapter2: JSON.parse(JSON.stringify(mapRaw2)),
    },
  };
}

function renderDemo(body: HTMLDivElement): void {
  const back = document.createElement("button");
  back.textContent = "← Retour à l'éditeur";
  back.addEventListener("click", () => {
    ui.tab = "map";
    render();
  });
  const host = document.createElement("div");
  body.append(back, host);
  const start = (): void => {
    const { game, mapFiles } = demoProject();
    const { game: loaded, maps } = loadGame(game, mapFiles);
    const engine = new GameEngine(loaded, maps, "chapter1");
    ui.runtime = mountRuntime(host, engine, {
      events: maps.find((m) => m.id === "chapter1")?.events ?? [],
      plugins: loaded.plugins,
      assetsBase: "games/demo/",
      showEditorLink: false,
      onLocaleChange: () => {
        ui.runtime?.destroy();
        ui.runtime = null;
        host.innerHTML = "";
        start();
      },
    });
  };
  start();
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
      pushHistory();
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

document.addEventListener("keydown", (event) => {
  if (!(event.ctrlKey || event.metaKey)) return;
  const key = event.key.toLowerCase();
  if (key === "z" && !event.shiftKey) {
    event.preventDefault();
    undo();
  } else if (key === "y" || (key === "z" && event.shiftKey)) {
    event.preventDefault();
    redo();
  } else if (key === "s") {
    event.preventDefault();
    download("game.json", JSON.stringify(state.game, null, 2));
    for (const map of state.maps) {
      download(`maps-${map.id}.json`, JSON.stringify({ ...map, id: undefined }, null, 2));
    }
  }
});

registerServiceWorker();
render();
