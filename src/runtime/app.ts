import type { GameEngine } from "../core/engine";
import type { MapEvent, UnitState } from "../core/types";
import { EventRunner, type EventUI } from "../core/events";
import { buildSaveFile, parseSaveFile } from "../core/save";
import { createPluginRuntime, runPlugins } from "../plugins/api";
import { Animator } from "../render/anim";
import { render, TILE } from "../render/canvas";
import { registerEmbeddedAssets, resolveAsset } from "../render/sprites";
import { SoundManager } from "./sound";
import { configureI18n, getLocale, switchLocale, t, type Locale } from "./i18n";
import { configureLanguages, defaultText, getContentLocale, getContentLanguages, resolveText, setContentLocale, type LocalizedText } from "../core/localized";

export interface RuntimeHandle {
  destroy(): void;
}

export interface RuntimeOptions {
  events?: MapEvent[];
  plugins?: string[];
  assetsBase?: string;
  embeddedAssets?: Record<string, string>;
  maxScale?: number;
  locale?: Locale;
  contentLocale?: string;
  onLocaleChange?: () => void;
  showEditorLink?: boolean;
}

function describe(engine: GameEngine): string {
  const parts = [t("status.turn", { n: engine.turnCount })];
  const unit = engine.selectedUnit;
  if (engine.state === "playerPhase") {
    parts.push(
      unit
        ? t("status.selected", { name: resolveText(unit.name, "unit"), hp: unit.hp })
        : t("status.select"),
    );
  } else if (engine.state === "enemyPhase") {
    parts.push(t("status.enemy"));
  } else if (engine.state === "victory") {
    parts.push(t("status.victory"));
  } else {
    parts.push(t("status.defeat"));
  }
  return parts.join(" | ");
}

function makeDialogUI(dialog: HTMLElement, buttons: HTMLElement, assetsBase?: string): EventUI {
  const withPortrait = (container: HTMLElement, portrait: string | undefined, text: LocalizedText, position?: "top" | "bottom"): void => {
    const resolved = resolveText(text, "dialog");
    dialog.classList.toggle("tf-dialog-top", position === "top");
    container.innerHTML = "";
    if (portrait) {
      const img = document.createElement("img");
      img.className = "tf-portrait";
      img.src = resolveAsset(assetsBase, portrait);
      img.alt = "";
      container.append(img);
    }
    const span = document.createElement("span");
    span.textContent = resolved;
    container.append(span);
  };
  return {
    showMessage(text: LocalizedText, portrait?: string, position?: "top" | "bottom"): Promise<void> {
      withPortrait(dialog, portrait, text, position);
      dialog.hidden = false;
      return new Promise((resolve) => {
        const ok = document.createElement("button");
        ok.textContent = t("dialog.ok");
        ok.addEventListener("click", () => {
          dialog.hidden = true;
          buttons.innerHTML = "";
          resolve();
        });
        buttons.append(ok);
      });
    },
    showChoice(text: LocalizedText, options: LocalizedText[], portrait?: string, position?: "top" | "bottom"): Promise<number> {
      withPortrait(dialog, portrait, text, position);
      dialog.hidden = false;
      return new Promise((resolve) => {
        options.forEach((option, index) => {
          const btn = document.createElement("button");
          btn.textContent = resolveText(option, "choice");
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
  configureI18n({ locale: options.locale, strings: engine.game.strings });
  const slug = defaultText(engine.game.title).replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const langKey = `tacticsforge-lang:${slug}`;
  const storedLang = (() => {
    try {
      return window.localStorage.getItem(langKey) ?? undefined;
    } catch {
      return undefined;
    }
  })();
  const browserLang = (): string | undefined => {
    try {
      const code = (window.navigator.language ?? "").slice(0, 2).toLowerCase();
      return (engine.game.languages ?? ["fr"]).includes(code) ? code : undefined;
    } catch {
      return undefined;
    }
  };
  const preferredLang = options.contentLocale ?? storedLang ?? browserLang();
  configureLanguages(engine.game.languages ?? ["fr"], preferredLang);
  if (preferredLang && (preferredLang === "fr" || preferredLang === "en")) switchLocale(preferredLang);
  const toolbar = document.createElement("div");
  toolbar.className = "tf-toolbar";
  const waitBtn = document.createElement("button");
  waitBtn.textContent = t("btn.wait");
  const endBtn = document.createElement("button");
  endBtn.textContent = t("btn.endTurn");
  const saveBtn = document.createElement("button");
  saveBtn.textContent = t("btn.save");
  const loadBtn = document.createElement("button");
  loadBtn.textContent = t("btn.load");
  const langBtn = document.createElement("button");
  const refreshLangBtn = (): void => {
    const langs = getContentLanguages();
    const next = langs[(langs.indexOf(getContentLocale()) + 1) % langs.length];
    langBtn.textContent = next.toUpperCase();
    langBtn.title = t("btn.language");
  };
  refreshLangBtn();
  langBtn.addEventListener("click", () => {
    const langs = getContentLanguages();
    const next = langs[(langs.indexOf(getContentLocale()) + 1) % langs.length];
    setContentLocale(next);
    try {
      window.localStorage.setItem(langKey, next);
    } catch {}
    if (next === "fr" || next === "en") switchLocale(next);
    refreshLangBtn();
    refreshTexts();
    draw();
    if (options.onLocaleChange) options.onLocaleChange();
  });
  const modeBtn = document.createElement("button");
  const surrenderBtn = document.createElement("button");
  surrenderBtn.textContent = t("btn.surrender");
  const editorBtn = document.createElement("button");
  editorBtn.textContent = t("btn.editor");
  editorBtn.hidden = options.showEditorLink === false;
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = ".json,application/json";
  fileInput.hidden = true;
  const status = document.createElement("span");
  status.className = "tf-status";
  toolbar.append(waitBtn, endBtn, saveBtn, loadBtn, modeBtn, langBtn, surrenderBtn, editorBtn, status);
  const objective = document.createElement("div");
  objective.className = "tf-objective";
  const canvas = document.createElement("canvas");
  const animator = new Animator();
  const infoCard = document.createElement("div");
  infoCard.className = "tf-infocard";
  infoCard.hidden = true;
  const levelupBox = document.createElement("div");
  levelupBox.className = "tf-levelup";
  levelupBox.hidden = true;
  const actionMenu = document.createElement("div");
  actionMenu.className = "tf-menu";
  actionMenu.hidden = true;
  const attackMenuBtn = document.createElement("button");
  attackMenuBtn.textContent = t("menu.attack");
  const itemsMenuBtn = document.createElement("button");
  itemsMenuBtn.textContent = t("menu.items");
  const skillMenuBtn = document.createElement("button");
  skillMenuBtn.textContent = t("menu.skill");
  const waitMenuBtn = document.createElement("button");
  waitMenuBtn.textContent = t("btn.wait");
  const cancelMenuBtn = document.createElement("button");
  cancelMenuBtn.textContent = t("menu.cancel");
  actionMenu.append(attackMenuBtn, itemsMenuBtn, skillMenuBtn, waitMenuBtn, cancelMenuBtn);
  const inventoryPanel = document.createElement("div");
  inventoryPanel.className = "tf-inventory";
  inventoryPanel.hidden = true;
  const dialog = document.createElement("div");
  dialog.className = "tf-dialog";
  dialog.hidden = true;
  const dialogButtons = document.createElement("div");
  dialogButtons.className = "tf-dialog-buttons";
  const chapterOverlay = document.createElement("div");
  chapterOverlay.className = "tf-chapter";
  chapterOverlay.hidden = true;
  const chapterTitle = document.createElement("h2");
  chapterOverlay.append(chapterTitle);
  const resultOverlay = document.createElement("div");
  resultOverlay.className = "tf-result";
  resultOverlay.hidden = true;
  const resultBox = document.createElement("div");
  resultBox.className = "tf-result-box";
  const resultTitle = document.createElement("h2");
  const resultStats = document.createElement("div");
  resultStats.className = "tf-result-stats";
  const resultBtn = document.createElement("button");
  resultBox.append(resultTitle, resultStats, resultBtn);
  resultOverlay.append(resultBox);
  const prepOverlay = document.createElement("div");
  prepOverlay.className = "tf-prep";
  prepOverlay.hidden = true;
  const prepBox = document.createElement("div");
  prepBox.className = "tf-prep-box";
  const prepTitle = document.createElement("h2");
  const prepPoints = document.createElement("div");
  prepPoints.className = "tf-prep-points";
  const prepRoster = document.createElement("div");
  prepRoster.className = "tf-prep-roster";
  const prepShop = document.createElement("div");
  prepShop.className = "tf-prep-shop";
  const prepTarget = document.createElement("select");
  prepTarget.className = "tf-prep-target";
  const prepFogLabel = document.createElement("label");
  prepFogLabel.className = "tf-title-fog";
  const prepFogCheckbox = document.createElement("input");
  prepFogCheckbox.type = "checkbox";
  prepFogLabel.append(prepFogCheckbox, document.createTextNode(t("prep.fog")));
  const prepStartBtn = document.createElement("button");
  prepBox.append(prepTitle, prepPoints, prepRoster, prepShop, prepTarget, prepFogLabel, prepStartBtn);
  prepOverlay.append(prepBox);
  const victoryOverlay = document.createElement("div");
  victoryOverlay.className = "tf-victory";
  victoryOverlay.hidden = true;
  const victoryBox = document.createElement("div");
  victoryBox.className = "tf-victory-box";
  const victoryTitle = document.createElement("h2");
  victoryTitle.textContent = t("victory.title");
  const victoryText = document.createElement("p");
  const victoryStats = document.createElement("div");
  victoryStats.className = "tf-victory-stats";
  const victoryButtons = document.createElement("div");
  victoryButtons.className = "tf-victory-buttons";
  const replayBtn = document.createElement("button");
  replayBtn.textContent = t("victory.replay");
  replayBtn.addEventListener("click", () => {
    storeSet(`tacticsforge-autostart:${slug}`, "1");
    window.location.reload();
  });
  const titleVictoryBtn = document.createElement("button");
  titleVictoryBtn.textContent = t("victory.titleScreen");
  titleVictoryBtn.addEventListener("click", () => {
    victoryOverlay.hidden = true;
    victoryDismissed = true;
    window.location.reload();
  });
  const quitVictoryBtn = document.createElement("button");
  quitVictoryBtn.textContent = t("victory.quit");
  quitVictoryBtn.addEventListener("click", () => {
    victoryOverlay.hidden = true;
    victoryDismissed = true;
    sound.stopMusic();
    window.close();
    window.setTimeout(() => showTitle(), 250);
  });
  victoryButtons.append(replayBtn, titleVictoryBtn, quitVictoryBtn);
  victoryBox.append(victoryTitle, victoryText, victoryStats, victoryButtons);
  victoryOverlay.append(victoryBox);
  victoryOverlay.addEventListener("click", (event) => {
    if (event.target === victoryOverlay) {
      victoryOverlay.hidden = true;
      victoryDismissed = true;
    }
  });
  const titleOverlay = document.createElement("div");
  titleOverlay.className = "tf-title";
  titleOverlay.hidden = true;
  const titleBox = document.createElement("div");
  titleBox.className = "tf-title-box";
  const titleHeading = document.createElement("h1");
  const titleButtons = document.createElement("div");
  titleButtons.className = "tf-title-buttons";
  const startBtn = document.createElement("button");
  const continueBtn = document.createElement("button");
  const fogLabel = document.createElement("label");
  fogLabel.className = "tf-title-fog";
  const fogCheckbox = document.createElement("input");
  fogCheckbox.type = "checkbox";
  fogLabel.append(fogCheckbox, document.createTextNode(t("title.fog")));
  titleButtons.append(startBtn, continueBtn);
  titleBox.append(titleHeading, titleButtons, fogLabel);
  titleOverlay.append(titleBox);
  root.innerHTML = "";
  root.append(toolbar, objective, canvas, infoCard, levelupBox, actionMenu, inventoryPanel, chapterOverlay, resultOverlay, prepOverlay, victoryOverlay, titleOverlay, dialog, dialogButtons, fileInput);
  if (options.embeddedAssets) registerEmbeddedAssets(options.embeddedAssets);
  const fitCanvas = (): void => {
    const availW = Math.max(TILE * 4, root.clientWidth - 24);
    const availH = Math.max(TILE * 4, window.innerHeight - 250);
    const scale = Math.min(availW / canvas.width, availH / canvas.height, options.maxScale ?? 4);
    canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
  };
  window.addEventListener("resize", fitCanvas);
  fitCanvas();
  const sound = new SoundManager(engine.game.sounds, options.assetsBase);
  const pluginRuntime = createPluginRuntime();
  const eventUI: EventUI = {
    ...makeDialogUI(dialog, dialogButtons, options.assetsBase),
    shake: (duration: number, strength: number): void => startShake(duration, strength),
  };
  const runner = options.events ? new EventRunner(engine, options.events, eventUI, pluginRuntime) : null;
  if (runner && options.plugins?.length) {
    const errors = runPlugins(options.plugins, pluginRuntime, runner.variables);
    for (const message of errors) console.warn(message);
  }
  let lastState = engine.state;
  let victoryDismissed = false;
  let targeting: "attack" | "skill" | null = null;
  let levelupTimer: number | undefined;
  const xpTimers: number[] = [];
  let chapterTimer: number | undefined;
  let shakeUntil = 0;
  let shakeStrength = 0;
  const cursor = { x: 0, y: 0 };
  let cursorActive = false;
  const refreshMenu = (): void => {
    const unit = engine.selectedUnit;
    actionMenu.hidden = unit === null || engine.state !== "playerPhase" || targeting !== null || busy;
    if (unit) {
      attackMenuBtn.disabled = !engine.units.some((other) => engine.canAttack(unit, other));
      itemsMenuBtn.disabled = unit.items.length === 0;
      skillMenuBtn.disabled = !engine.canUseSkill(unit);
      cancelMenuBtn.disabled = !engine.pendingMoveOrigin;
    }
    if (!unit) inventoryPanel.hidden = true;
  };
  const closePanels = (): void => {
    inventoryPanel.hidden = true;
  };
  const updateInfoCard = (): void => {
    const inspected = engine.inspectedId && !engine.selectedUnit ? engine.unitById(engine.inspectedId) : undefined;
    const unit = engine.selectedUnit ?? (inspected && inspected.hp > 0 ? inspected : null);
    infoCard.innerHTML = "";
    infoCard.hidden = unit === null;
    if (!unit) return;
    const cls = engine.classOf(unit.classId);
    if (cls.portrait) {
      const img = document.createElement("img");
      img.className = "tf-portrait";
      img.src = resolveAsset(options.assetsBase, cls.portrait);
      img.alt = "";
      infoCard.append(img);
    }
    const name = document.createElement("strong");
    name.textContent = t("info.name", { name: resolveText(unit.name, "unit"), class: resolveText(cls.name, "class"), level: unit.level });
    const stats = document.createElement("div");
    stats.textContent = t("info.stats", {
      hp: unit.hp,
      max: engine.maxHpOf(unit),
      atk: engine.effectiveAttack(unit),
      def: engine.effectiveDefense(unit),
    });
    const xp = document.createElement("div");
    xp.textContent = t("info.xpTotal", { n: unit.xpTotal });
    const xpBar = document.createElement("div");
    xpBar.className = "tf-xpbar";
    const xpFill = document.createElement("div");
    xpFill.className = "tf-xpbar-fill";
    if (unit.level >= 10) {
      xpFill.style.width = "100%";
      xpBar.title = t("info.maxLevel");
    } else {
      xpFill.style.width = `${Math.min(100, Math.round((unit.xp / 100) * 100))}%`;
      xpBar.title = t("info.xpNext", { xp: unit.xp, rest: 100 - unit.xp });
    }
    xpBar.append(xpFill);
    const xpText = document.createElement("div");
    xpText.className = "tf-xpbar-text";
    xpText.textContent = unit.level >= 10 ? t("info.maxLevel") : t("info.xpNext", { xp: unit.xp, rest: 100 - unit.xp });
    infoCard.append(name, stats, xp, xpBar, xpText);
  };
  let redrawQueued = false;
  const queueRedraw = (): void => {
    if (redrawQueued) return;
    redrawQueued = true;
    requestAnimationFrame(() => {
      redrawQueued = false;
      draw();
    });
  };
  const draw = (now: number = performance.now()): void => {
    render(canvas, engine, {
      assetsBase: options.assetsBase,
      onSpriteLoad: queueRedraw,
      animator,
      now,
      shakeStrength: now < shakeUntil ? shakeStrength : 0,
      cursor: cursorActive ? cursor : undefined,
    });
    status.textContent = describe(engine);
    objective.textContent = runner?.objective ? t("objective.label", { text: resolveText(runner.objective, "objective") }) : "";
    refreshMenu();
    updateInfoCard();
    if (!inventoryPanel.hidden) renderInventory();
    if (engine.state === "victory" && lastState !== "victory") {
      sound.stopMusic();
      sound.play("victory");
      victoryDismissed = false;
      showVictory();
    }
    if (engine.state !== lastState) {
      if (engine.state === "victory" || engine.state === "defeat") sound.stopMusic();
      if (engine.state === "defeat") sound.play("defeat");
      lastState = engine.state;
    }
    if (engine.state === "victory" && !victoryDismissed) victoryOverlay.hidden = false;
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
    for (const battle of engine.drainBattles()) {
      animator.attack(battle.attackerId, battle.targetId, battle.motion, now);
    }
    for (const unitId of engine.drainHits()) animator.flash(unitId, now);
  };
  const startShake = (duration: number, strength: number): void => {
    const now = performance.now();
    shakeUntil = Math.max(shakeUntil, now + duration);
    shakeStrength = strength;
    startLoop();
  };
  const loop = (): void => {
    const now = performance.now();
    animator.prune(now);
    draw(now);
    if (animator.pending(now) || now < shakeUntil) requestAnimationFrame(loop);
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
  const showLevelUps = (): void => {
    const records = engine.drainLevels();
    if (records.length === 0) return;
    sound.play("promote");
    const parts = records.map((record) => {
      const unit = engine.unitById(record.id);
      const name = unit ? resolveText(unit.name, "unit") : record.id;
      return t("levelup.text", { name, level: record.to, gains: record.gains.join(", +") });
    });
    levelupBox.textContent = parts.join(" • ");
    levelupBox.hidden = false;
    if (levelupTimer !== undefined) window.clearTimeout(levelupTimer);
    levelupTimer = window.setTimeout(() => {
      levelupBox.hidden = true;
    }, 3500);
  };
  const showVictory = (): void => {
    victoryText.textContent = t("victory.text", { title: resolveText(engine.game.title, "title") });
    victoryStats.innerHTML = "";
    const survivors = engine.units.filter((u) => u.side === "player" && u.hp > 0);
    const levelLabel = getLocale() === "fr" ? "niveau" : "level";
    const lines = [t("victory.turn", { n: engine.turnCount })];
    const gained = engine.map.clearPoints ?? 0;
    if (gained > 0) lines.push(t("result.points", { n: gained }));
    if (survivors.length > 0) {
      lines.push(t("victory.survivors", { names: survivors.map((u) => `${resolveText(u.name, "unit")} (${levelLabel} ${u.level})`).join(", ") }));
    }
    for (const entry of engine.mapXpEntries()) {
      if (entry.amount <= 0) continue;
      const unit = engine.unitById(entry.id);
      lines.push(t("result.xp", { name: unit ? resolveText(unit.name, "unit") : entry.id, n: entry.amount }));
    }
    for (const line of lines) {
      const div = document.createElement("div");
      div.textContent = line;
      victoryStats.append(div);
    }
    if (engine.game.credits && engine.game.credits.length > 0) {
      const creditsBox = document.createElement("div");
      creditsBox.className = "tf-credits";
      const heading = document.createElement("strong");
      heading.textContent = t("credits.title");
      creditsBox.append(heading);
      for (const line of engine.game.credits) {
        const div = document.createElement("div");
        div.textContent = line;
        creditsBox.append(div);
      }
      victoryStats.append(creditsBox);
    }
    victoryOverlay.hidden = false;
  };
  const showXpGains = (): void => {
    const records = engine.drainXpLog();
    if (records.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / canvas.width;
    const scaleY = rect.height / canvas.height;
    for (const record of records) {
      const unit = engine.unitById(record.id);
      if (!unit || unit.hp <= 0) continue;
      const pop = document.createElement("div");
      pop.className = "tf-xp-pop";
      pop.textContent = `+${record.amount} XP`;
      pop.style.left = `${rect.left + window.scrollX + (unit.x + 0.5) * TILE * scaleX}px`;
      pop.style.top = `${rect.top + window.scrollY + unit.y * TILE * scaleY - 6}px`;
      document.body.append(pop);
      xpTimers.push(window.setTimeout(() => pop.remove(), 1600));
    }
  };
  const saveKey = `tacticsforge-save:${slug}`;
  const modeKey = "tacticsforge-savemode";
  const storeGet = (key: string): string | null => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const storeSet = (key: string, value: string): void => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      return;
    }
  };
  let autoSave = storeGet(modeKey) !== "manual";
  const updateModeBtn = (): void => {
    modeBtn.textContent = autoSave ? t("btn.saveAuto") : t("btn.saveManual");
  };
  updateModeBtn();
  const refreshTexts = (): void => {
    waitBtn.textContent = t("btn.wait");
    endBtn.textContent = t("btn.endTurn");
    saveBtn.textContent = t("btn.save");
    loadBtn.textContent = t("btn.load");
    surrenderBtn.textContent = t("btn.surrender");
    editorBtn.textContent = t("btn.editor");
    updateModeBtn();
    titleHeading.textContent = resolveText(engine.game.title, "title");
    startBtn.textContent = t("title.start");
    continueBtn.textContent = t("title.continue");
    const fogText = fogLabel.childNodes[1];
    if (fogText) fogText.textContent = t("title.fog");
    const prepFogText = prepFogLabel.childNodes[1];
    if (prepFogText) prepFogText.textContent = t("prep.fog");
  };
  const writeAutosave = (): void => {
    if (!autoSave) return;
    if (engine.state !== "playerPhase" && engine.state !== "enemyPhase") return;
    storeSet(saveKey, JSON.stringify(buildSaveFile(defaultText(engine.game.title), engine.exportState(), runner ? runner.exportState() : null)));
  };
  const showChapterTitle = async (text: string): Promise<void> => {
    chapterTitle.textContent = text;
    chapterOverlay.hidden = false;
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        window.clearTimeout(chapterTimer);
        chapterOverlay.removeEventListener("click", finish);
        resolve();
      };
      chapterTimer = window.setTimeout(finish, 2400);
      chapterOverlay.addEventListener("click", finish);
    });
    chapterOverlay.hidden = true;
  };
  const showMapResult = async (): Promise<void> => {
    resultTitle.textContent = t("result.title");
    resultStats.innerHTML = "";
    const lines = [t("victory.turn", { n: engine.turnCount })];
    const gained = engine.map.clearPoints ?? 0;
    if (gained > 0) lines.push(t("result.points", { n: gained }));
    for (const entry of engine.mapXpEntries()) {
      if (entry.amount <= 0) continue;
      const unit = engine.unitById(entry.id);
      lines.push(t("result.xp", { name: unit ? resolveText(unit.name, "unit") : entry.id, n: entry.amount }));
    }
    for (const line of lines) {
      const div = document.createElement("div");
      div.textContent = line;
      resultStats.append(div);
    }
    resultBtn.textContent = t("dialog.ok");
    resultOverlay.hidden = false;
    await new Promise<void>((resolve) => {
      const finish = (): void => {
        resultBtn.removeEventListener("click", finish);
        resolve();
      };
      resultBtn.addEventListener("click", finish);
    });
    resultOverlay.hidden = true;
  };
  const runPrep = async (): Promise<void> => {
    if (!engine.map.prep && !(engine.map.shop && engine.map.shop.length > 0)) return;
    const players = (): UnitState[] => engine.units.filter((u) => u.side === "player" && u.hp > 0);
    const renderPrep = (): void => {
      prepTitle.textContent = t("prep.title");
      prepPoints.textContent = t("prep.points", { n: engine.pointsBalance });
      prepRoster.innerHTML = "";
      prepTarget.innerHTML = "";
      for (const unit of players()) {
        const option = document.createElement("option");
        option.value = unit.id;
        option.textContent = resolveText(unit.name, "unit");
        prepTarget.append(option);
        const row = document.createElement("div");
        row.className = "tf-prep-row";
        const cls = engine.classOf(unit.classId);
        const items = unit.items.map((slot) => { const def = engine.itemOf(slot.id); return def ? resolveText(def.name, "item") : slot.id; }).join(", ");
        row.textContent = t("prep.unit", { name: resolveText(unit.name, "unit"), class: resolveText(cls.name, "class"), level: unit.level, items: items || "-" });
        prepRoster.append(row);
      }
      prepShop.innerHTML = "";
      const shop = engine.map.shop ?? [];
      if (shop.length === 0) {
        const empty = document.createElement("div");
        empty.textContent = t("prep.noShop");
        prepShop.append(empty);
      }
      for (const entry of shop) {
        const def = engine.itemOf(entry.item);
        const row = document.createElement("div");
        row.className = "tf-prep-row";
        const label = document.createElement("span");
        label.textContent = `${def?.name ?? entry.item} — ${entry.price}`;
        const buy = document.createElement("button");
        buy.textContent = t("prep.buy");
        buy.disabled = engine.pointsBalance < entry.price || players().length === 0;
        buy.addEventListener("click", () => {
          if (engine.buyItem(prepTarget.value, entry.item)) sound.play("item");
          renderPrep();
        });
        row.append(label, buy);
        prepShop.append(row);
      }
    };
    renderPrep();
    prepStartBtn.textContent = t("prep.start");
    prepFogCheckbox.checked = storeGet(fogKey) === "on";
    prepOverlay.hidden = false;
    await new Promise<void>((resolve) => {
      const finish = (): void => {
        prepStartBtn.removeEventListener("click", finish);
        resolve();
      };
      prepStartBtn.addEventListener("click", finish);
    });
    prepOverlay.hidden = true;
    applyFogChoice();
  };
  const applyDefaultObjective = (): void => {
    if (!runner || runner.objective) return;
    const win = engine.map.winCondition;
    if (!win) return;
    if (win.kind === "rout") runner.objective = t("objective.rout");
    else if (win.kind === "boss") { const boss = engine.unitById(win.unit); runner.objective = t("objective.boss", { name: boss ? resolveText(boss.name, "unit") : win.unit }); }
    else if (win.kind === "survive") runner.objective = t("objective.survive", { n: win.turns });
    else if (win.kind === "defend") runner.objective = t("objective.defend", { n: win.turns });
    else runner.objective = t("objective.escape");
  };
  const runChapterTransition = async (): Promise<void> => {
    try {
      const nextId = engine.nextChapterId;
      if (!nextId) return;
      await showMapResult();
      const nextMap = engine.maps.find((m) => m.id === nextId);
      const index = engine.game.chapters?.indexOf(nextId) ?? -1;
      const base = nextMap ? resolveText(nextMap.name, "map") : nextId;
      const label = /^chapitre\b/i.test(base) ? base : t("chapter.title", { n: index + 1, name: base });
      await showChapterTitle(label);
      engine.advanceChapter();
      runner?.loadEvents(engine.maps.find((m) => m.id === nextId)?.events ?? []);
      applyDefaultObjective();
      resetCursor();
      sound.stopMusic();
      if (engine.map.music) sound.playMusic(engine.map.music);
      draw();
      if (nextMap?.prep) await runPrep();
      await runner?.fire({ kind: "mapStart" });
    } catch {
      return;
    } finally {
      busy = false;
      draw();
      startLoop();
    }
  };
  const runAction = (action: () => void | Promise<void>): void => {
    if (!runner) {
      action();
      feedAnimations();
      showXpGains();
      showLevelUps();
      writeAutosave();
      if (engine.state === "chapterComplete") {
        busy = true;
        void runChapterTransition();
        return;
      }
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
        showXpGains();
        showLevelUps();
        writeAutosave();
        if (engine.state === "chapterComplete") {
          busy = true;
          void runChapterTransition();
          return;
        }
        draw();
        startLoop();
      });
  };
  const onTileClick = (x: number, y: number): void => {
    if (busy || engine.state !== "playerPhase") return;
    if (!engine.inBounds(x, y)) return;
    closePanels();
    if (targeting) {
      const selected = engine.selectedUnit;
      const clicked = engine.unitAt(x, y);
      if (!selected || !clicked || !engine.canAttack(selected, clicked)) return;
      if (engine.fog && !engine.isTileVisible(clicked.x, clicked.y)) return;
      const mode = targeting;
      targeting = null;
      runAction(async () => {
        sound.play(engine.classOf(selected.classId).minRange > 1 ? "attackBow" : "attack");
        if (mode === "skill") engine.useSkill(selected.id, clicked.id);
        else engine.attack(selected.id, clicked.id);
        await afterDeaths();
      });
      return;
    }
    runAction(async () => {
      const clicked = engine.unitAt(x, y);
      const selected = engine.selectedUnit;
      if (selected) {
        if (clicked === selected) return;
        if (clicked && engine.canAttack(selected, clicked)) {
          engine.clearInspect();
          sound.play(engine.classOf(selected.classId).minRange > 1 ? "attackBow" : "attack");
          engine.attack(selected.id, clicked.id);
          await afterDeaths();
        } else if (engine.canMoveTo(x, y)) {
          engine.clearInspect();
          engine.moveTo(x, y);
          sound.play("move");
          await runner?.fire({ kind: "tileVisit", x, y });
        } else if (clicked && clicked.side === "player" && !clicked.acted) {
          engine.commitMove();
          engine.clearSelection();
          engine.selectUnit(clicked.id);
          sound.play("select");
        } else if (!engine.pendingMoveOrigin) {
          if (clicked && clicked.side === "enemy" && engine.isTileVisible(clicked.x, clicked.y)) {
            engine.clearSelection();
            engine.inspect(clicked.id);
            sound.play("select");
          } else {
            engine.clearSelection();
            engine.clearInspect();
          }
        }
      } else if (clicked && clicked.side === "player" && !clicked.acted) {
        engine.clearInspect();
        engine.selectUnit(clicked.id);
        sound.play("select");
      } else if (clicked && clicked.side === "enemy" && engine.isTileVisible(clicked.x, clicked.y)) {
        engine.inspect(clicked.id);
        sound.play("select");
      } else {
        engine.clearInspect();
      }
    });
  };
  const cancelAction = (): void => {
    if (targeting) {
      targeting = null;
      refreshMenu();
      draw();
      return;
    }
    if (engine.pendingMoveOrigin) {
      runAction(() => {
        engine.undoMove();
      });
      return;
    }
    if (engine.selectedUnit) {
      engine.clearSelection();
      engine.clearInspect();
      draw();
    }
  };
  const onClick = (event: MouseEvent): void => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.floor(((event.clientX - rect.left) * scaleX) / TILE);
    const y = Math.floor(((event.clientY - rect.top) * scaleY) / TILE);
    cursor.x = x;
    cursor.y = y;
    cursorActive = true;
    onTileClick(x, y);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (!titleOverlay.hidden || !prepOverlay.hidden || !resultOverlay.hidden || !chapterOverlay.hidden) return;
    if (busy || engine.state !== "playerPhase") return;
    if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      cursorActive = true;
      if (event.key === "ArrowUp") cursor.y = Math.max(0, cursor.y - 1);
      else if (event.key === "ArrowDown") cursor.y = Math.min(engine.map.height - 1, cursor.y + 1);
      else if (event.key === "ArrowLeft") cursor.x = Math.max(0, cursor.x - 1);
      else cursor.x = Math.min(engine.map.width - 1, cursor.x + 1);
      draw();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onTileClick(cursor.x, cursor.y);
      return;
    }
    if (event.key === "Escape") cancelAction();
  };
  const padPrev: boolean[] = [];
  let padAxisAt = 0;
  let padRaf: number | undefined;
  const pollGamepad = (now: number): void => {
    const pads = typeof navigator.getGamepads === "function" ? navigator.getGamepads() : [];
    const pad = pads && pads.length > 0 ? pads[0] : undefined;
    if (!pad) return;
    const pressed = (index: number): boolean => pad.buttons[index]?.pressed ?? false;
    const axisX = pad.axes[0] ?? 0;
    const axisY = pad.axes[1] ?? 0;
    if (now >= padAxisAt) {
      let moved = false;
      const step = (dx: number, dy: number): void => {
        cursor.x = Math.min(engine.map.width - 1, Math.max(0, cursor.x + dx));
        cursor.y = Math.min(engine.map.height - 1, Math.max(0, cursor.y + dy));
        moved = true;
      };
      if (axisX < -0.5 || pressed(14)) step(-1, 0);
      else if (axisX > 0.5 || pressed(15)) step(1, 0);
      if (axisY < -0.5 || pressed(12)) step(0, -1);
      else if (axisY > 0.5 || pressed(13)) step(0, 1);
      if (moved) {
        cursorActive = true;
        padAxisAt = now + 160;
        draw();
      }
    }
    if (pressed(0) && !padPrev[0]) {
      padPrev[0] = true;
      onTileClick(cursor.x, cursor.y);
    } else if (!pressed(0)) padPrev[0] = false;
    if (pressed(1) && !padPrev[1]) {
      padPrev[1] = true;
      cancelAction();
    } else if (!pressed(1)) padPrev[1] = false;
    if (pressed(9) && !padPrev[9]) {
      padPrev[9] = true;
      onEnd();
    } else if (!pressed(9)) padPrev[9] = false;
  };
  const padLoop = (): void => {
    pollGamepad(performance.now());
    padRaf = requestAnimationFrame(padLoop);
  };
  padRaf = requestAnimationFrame(padLoop);
  const renderInventory = (): void => {
    const unit = engine.selectedUnit;
    inventoryPanel.innerHTML = "";
    if (!unit) {
      inventoryPanel.hidden = true;
      return;
    }
    const title = document.createElement("strong");
    title.textContent = t("inv.title", { name: resolveText(unit.name, "unit") });
    inventoryPanel.append(title);
    if (unit.items.length === 0) {
      const empty = document.createElement("div");
      empty.textContent = t("inv.empty");
      inventoryPanel.append(empty);
    }
    for (const slot of unit.items) {
      const def = engine.itemOf(slot.id);
      const row = document.createElement("div");
      row.className = "tf-inv-row";
      const label = document.createElement("span");
      const usesText =
        slot.uses === Infinity ? "" : slot.uses > 1 ? ` ${t("inv.usesPlural", { n: slot.uses })}` : ` ${t("inv.uses", { n: slot.uses })}`;
      label.textContent = `${def?.name ?? slot.id}${usesText}`;
      row.append(label);
      if (def?.kind === "consumable" && slot.uses > 0) {
        const use = document.createElement("button");
        use.textContent = t("inv.use");
        use.addEventListener("click", () => {
          if (busy || !engine.selectedUnit) return;
          const unitId = engine.selectedUnit.id;
          runAction(() => {
            engine.useItem(unitId, slot.id);
          });
          sound.play("item");
        });
        row.append(use);
      }
      inventoryPanel.append(row);
    }
    const close = document.createElement("button");
    close.textContent = t("inv.close");
    close.addEventListener("click", () => {
      inventoryPanel.hidden = true;
      refreshMenu();
    });
    inventoryPanel.append(close);
  };
  const onMenuAttack = (): void => {
    if (busy) return;
    closePanels();
    targeting = "attack";
    refreshMenu();
  };
  const onMenuItems = (): void => {
    if (busy) return;
    targeting = null;
    renderInventory();
    inventoryPanel.hidden = false;
    actionMenu.hidden = true;
  };
  const onMenuSkill = (): void => {
    if (busy) return;
    const unit = engine.selectedUnit;
    const skill = unit ? engine.skillOf(unit) : undefined;
    if (!unit || !skill || !engine.canUseSkill(unit)) return;
    closePanels();
    targeting = null;
    if (skill.kind === "strike") {
      targeting = "skill";
      refreshMenu();
      return;
    }
    if (!window.confirm(t("skill.confirm", { name: resolveText(skill.name, "skill") }))) return;
    runAction(() => {
      engine.useSkill(unit.id);
    });
    sound.play("heal");
  };
  const onMenuWait = (): void => {
    if (busy) return;
    closePanels();
    targeting = null;
    runAction(() => {
      engine.wait();
    });
  };
  const onMenuCancel = (): void => {
    if (busy) return;
    closePanels();
    targeting = null;
    runAction(() => {
      engine.undoMove();
    });
  };
  const resetCursor = (): void => {
    const unit = engine.units.find((u) => u.side === "player" && u.hp > 0);
    cursor.x = unit?.x ?? 0;
    cursor.y = unit?.y ?? 0;
  };
  const fogKey = `tacticsforge-fog:${slug}`;
  const runIntro = (): void => {
    if (!runner) {
      busy = false;
      draw();
      return;
    }
    busy = true;
    void runner
      .fire({ kind: "mapStart" })
      .catch(() => undefined)
      .finally(() => {
        busy = false;
        draw();
      });
  };
  const showTitle = (): void => {
    titleHeading.textContent = resolveText(engine.game.title, "title");
    startBtn.textContent = t("title.start");
    continueBtn.textContent = t("title.continue");
    fogCheckbox.checked = storeGet(fogKey) === "on";
    continueBtn.hidden = !storeGet(saveKey) || engine.state !== "playerPhase";
    titleOverlay.hidden = false;
  };
  const applyFogChoice = (): void => {
    engine.setFog(fogCheckbox.checked);
    storeSet(fogKey, fogCheckbox.checked ? "on" : "off");
    draw();
  };
  const beginNewGame = (): void => {
    titleOverlay.hidden = true;
    applyFogChoice();
    storeSet(saveKey, "");
    applyDefaultObjective();
    resetCursor();
    if (engine.map.prep || (engine.map.shop && engine.map.shop.length > 0)) {
      busy = true;
      void runPrep()
        .catch(() => undefined)
        .finally(() => {
          busy = false;
          runIntro();
        });
      return;
    }
    runIntro();
  };
  const continueGame = (): void => {
    titleOverlay.hidden = true;
    applyFogChoice();
    const raw = storeGet(saveKey);
    if (raw && engine.state === "playerPhase") {
      try {
        const parsed = parseSaveFile(JSON.parse(raw));
        if (parsed.title === engine.game.title) {
          engine.importState(parsed.engine);
          runner?.loadEvents(engine.maps.find((m) => m.id === engine.currentMapId)?.events ?? []);
          runner?.importState(parsed.events ?? { variables: {}, objective: "", firedEvents: [] });
          applyDefaultObjective();
          resetCursor();
          sound.stopMusic();
          if (engine.map.music) sound.playMusic(engine.map.music);
          draw();
          return;
        }
      } catch {}
    }
    runIntro();
  };
  startBtn.addEventListener("click", () => {
    if (busy) return;
    beginNewGame();
  });
  continueBtn.addEventListener("click", () => {
    if (busy) return;
    continueGame();
  });
  const onSave = (): void => {
    if (engine.state !== "playerPhase") {
      alert(t("alert.saveLocked"));
      return;
    }
    const save = buildSaveFile(defaultText(engine.game.title), engine.exportState(), runner ? runner.exportState() : null);
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${slug}-tour${engine.turnCount}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };
  const onLoad = (): void => {
    if (busy) return;
    fileInput.click();
  };
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    void file
      .text()
      .then((text) => {
        const save = parseSaveFile(JSON.parse(text));
        if (save.title !== defaultText(engine.game.title)) {
          alert(t("alert.wrongGame", { found: save.title, expected: defaultText(engine.game.title) }));
          return;
        }
        engine.importState(save.engine);
        runner?.loadEvents(engine.maps.find((m) => m.id === engine.currentMapId)?.events ?? []);
        runner?.importState(save.events ?? { variables: {}, objective: "", firedEvents: [] });
        sound.stopMusic();
        if (engine.map.music) sound.playMusic(engine.map.music);
        writeAutosave();
        draw();
      })
      .catch((error: unknown) => {
        alert(t("alert.invalidSave", { message: error instanceof Error ? error.message : String(error) }));
      });
  });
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
  const onMode = (): void => {
    autoSave = !autoSave;
    storeSet(modeKey, autoSave ? "auto" : "manual");
    updateModeBtn();
    if (autoSave) writeAutosave();
  };
  let surrenderArmedUntil = 0;
  const resetSurrender = (): void => {
    surrenderArmedUntil = 0;
    surrenderBtn.textContent = t("btn.surrender");
  };
  const onSurrender = (): void => {
    if (busy) return;
    if (Date.now() < surrenderArmedUntil) {
      resetSurrender();
      window.location.reload();
      return;
    }
    surrenderArmedUntil = Date.now() + 3000;
    surrenderBtn.textContent = t("confirm.surrender");
    window.setTimeout(() => {
      if (surrenderArmedUntil !== 0 && Date.now() >= surrenderArmedUntil) resetSurrender();
    }, 3100);
  };
  const onEditor = (): void => {
    window.location.href = "index.html";
  };
  canvas.addEventListener("click", onClick);
  window.addEventListener("keydown", onKey);
  waitBtn.addEventListener("click", onWait);
  endBtn.addEventListener("click", onEnd);
  saveBtn.addEventListener("click", onSave);
  loadBtn.addEventListener("click", onLoad);
  modeBtn.addEventListener("click", onMode);
  surrenderBtn.addEventListener("click", onSurrender);
  editorBtn.addEventListener("click", onEditor);
  attackMenuBtn.addEventListener("click", onMenuAttack);
  itemsMenuBtn.addEventListener("click", onMenuItems);
  skillMenuBtn.addEventListener("click", onMenuSkill);
  waitMenuBtn.addEventListener("click", onMenuWait);
  cancelMenuBtn.addEventListener("click", onMenuCancel);
  draw();
  const autoStartKey = `tacticsforge-autostart:${slug}`;
  if (storeGet(autoStartKey) === "1") {
    storeSet(autoStartKey, "");
    beginNewGame();
  } else {
    showTitle();
  }
  return {
    destroy(): void {
      if (levelupTimer !== undefined) window.clearTimeout(levelupTimer);
      if (chapterTimer !== undefined) window.clearTimeout(chapterTimer);
      for (const timer of xpTimers) window.clearTimeout(timer);
      if (padRaf !== undefined) cancelAnimationFrame(padRaf);
      window.removeEventListener("resize", fitCanvas);
      window.removeEventListener("keydown", onKey);
      root.removeEventListener("pointerdown", unlock);
      canvas.removeEventListener("click", onClick);
      waitBtn.removeEventListener("click", onWait);
      endBtn.removeEventListener("click", onEnd);
      modeBtn.removeEventListener("click", onMode);
      surrenderBtn.removeEventListener("click", onSurrender);
      editorBtn.removeEventListener("click", onEditor);
      attackMenuBtn.removeEventListener("click", onMenuAttack);
      itemsMenuBtn.removeEventListener("click", onMenuItems);
      skillMenuBtn.removeEventListener("click", onMenuSkill);
      waitMenuBtn.removeEventListener("click", onMenuWait);
      cancelMenuBtn.removeEventListener("click", onMenuCancel);
      sound.stopMusic();
      root.innerHTML = "";
    },
  };
}
