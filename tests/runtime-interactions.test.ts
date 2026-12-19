// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import gameRaw from "../games/demo/game.json";
import mapRaw from "../games/demo/maps/chapter1.json";
import mapRaw2 from "../games/demo/maps/chapter2.json";
import { GameEngine } from "../src/core/engine";
import { loadGame } from "../src/core/load";
import { mountRuntime } from "../src/runtime/app";

const TILE = 44;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  const ctx = new Map<unknown, unknown>();
  const fakeCtx = new Proxy(ctx, {
    get: (target, prop) => (target.has(prop) ? target.get(prop) : () => undefined),
    set: (target, prop, value) => (target.set(prop, value), true),
  }) as unknown as CanvasRenderingContext2D;
  HTMLCanvasElement.prototype.getContext = (() => fakeCtx) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLMediaElement.prototype.play = () => Promise.resolve();
  HTMLMediaElement.prototype.pause = () => undefined;
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) =>
    setTimeout(() => cb(performance.now()), 16)) as unknown as typeof requestAnimationFrame;
});

function setup() {
  const { game, maps } = loadGame(JSON.parse(JSON.stringify(gameRaw)), {
    chapter1: JSON.parse(JSON.stringify(mapRaw)),
    chapter2: JSON.parse(JSON.stringify(mapRaw2)),
  });
  const engine = new GameEngine(game, maps, "chapter1");
  const root = document.createElement("div");
  document.body.append(root);
  mountRuntime(root, engine, { events: maps[0].events, plugins: game.plugins, assetsBase: "games/demo/", locale: "fr", contentLocale: "fr" });
  const canvas = root.querySelector("canvas")!;
  const cssWidth = canvas.width * 2;
  canvas.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: cssWidth,
      height: (canvas.height * cssWidth) / canvas.width,
      right: cssWidth,
      bottom: (canvas.height * cssWidth) / canvas.width,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  const clickTile = (x: number, y: number): void => {
    canvas.dispatchEvent(
      new MouseEvent("click", { bubbles: true, clientX: (x + 0.5) * TILE * 2, clientY: (y + 0.5) * TILE * 2 }),
    );
  };
  const button = (label: string): HTMLButtonElement | undefined =>
    Array.from(root.querySelectorAll("button")).find((b) => b.textContent === label && !b.disabled);
  const clickButton = async (label: string): Promise<void> => {
    const target = button(label);
    if (!target) throw new Error(`button "${label}" not found`);
    target.click();
    await sleep(60);
  };
  const drainDialogs = async (): Promise<void> => {
    for (let i = 0; i < 10; i++) {
      const pending = Array.from(root.querySelectorAll("button")).find((b) =>
        ["OK", "Attaque frontale", "Prudence"].includes(b.textContent ?? ""),
      );
      if (!pending) return;
      pending.click();
      await sleep(60);
    }
  };
  const startNewGame = async (): Promise<void> => {
    const start = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Nouvelle partie");
    if (!start) throw new Error("title screen start button not found");
    start.click();
    await sleep(150);
    const begin = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Commencer le combat");
    if (begin) {
      begin.click();
      await sleep(150);
    }
  };
  return { engine, root, canvas, clickTile, button, clickButton, drainDialogs, startNewGame };
}

async function prepare() {
  const context = setup();
  await context.startNewGame();
  await context.drainDialogs();
  context.clickTile(2, 6);
  await sleep(100);
  expect(context.engine.selectedUnit?.id).toBe("sir-roland");
  return context;
}

describe("runtime interactions", () => {
  it("keeps the move pending when clicking the moved unit", async () => {
    const { engine, clickTile } = await prepare();
    clickTile(3, 6);
    await sleep(150);
    expect(engine.unitById("sir-roland")!.x).toBe(3);
    expect(engine.pendingMoveOrigin).not.toBeNull();
    clickTile(3, 6);
    await sleep(150);
    expect(engine.unitById("sir-roland")!.x).toBe(3);
    expect(engine.unitById("sir-roland")!.y).toBe(6);
    expect(engine.pendingMoveOrigin).not.toBeNull();
    expect(engine.selectedUnit?.id).toBe("sir-roland");
  });

  it("never cancels a pending move on misclicks around the unit", async () => {
    const { engine, clickTile } = await prepare();
    clickTile(3, 6);
    await sleep(150);
    clickTile(2, 5);
    await sleep(150);
    clickTile(2, 6);
    await sleep(150);
    clickTile(4, 6);
    await sleep(150);
    expect(engine.unitById("sir-roland")!.x).toBe(3);
    expect(engine.unitById("sir-roland")!.y).toBe(6);
    expect(engine.pendingMoveOrigin).not.toBeNull();
    expect(engine.selectedUnit?.id).toBe("sir-roland");
  });

  it("keeps the moved position when selecting another unit", async () => {
    const { engine, clickTile } = await prepare();
    clickTile(3, 6);
    await sleep(150);
    clickTile(3, 5);
    await sleep(150);
    expect(engine.unitById("sir-roland")!.x).toBe(3);
    expect(engine.pendingMoveOrigin).toBeNull();
    expect(engine.selectedUnit?.id).toBe("ela");
    clickTile(3, 6);
    await sleep(150);
    expect(engine.selectedUnit?.id).toBe("sir-roland");
    clickTile(2, 6);
    await sleep(150);
    expect(engine.unitById("sir-roland")!.x).toBe(3);
  });

  it("cancels the pending move through the menu button", async () => {
    const { engine, clickTile, clickButton } = await prepare();
    clickTile(3, 6);
    await sleep(150);
    await clickButton("Annuler");
    await sleep(100);
    expect(engine.unitById("sir-roland")!.x).toBe(2);
    expect(engine.pendingMoveOrigin).toBeNull();
    expect(engine.selectedUnit?.id).toBe("sir-roland");
  });

  it("allows moving after opening and closing the items panel", async () => {
    const { engine, clickTile, clickButton } = await prepare();
    await clickButton("Objets");
    const close = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Fermer");
    expect(close).toBeDefined();
    close!.click();
    await sleep(80);
    clickTile(3, 6);
    await sleep(150);
    expect(engine.unitById("sir-roland")!.x).toBe(3);
    expect(engine.pendingMoveOrigin).not.toBeNull();
  });

  it("allows using a consumable then attacking with the menu", async () => {
    const { engine, clickTile, clickButton } = await prepare();
    const roland = engine.unitById("sir-roland")!;
    roland.hp = 10;
    await clickButton("Objets");
    await clickButton("Utiliser");
    expect(roland.hp).toBe(20);
    expect(roland.items.find((s) => s.id === "potion")!.uses).toBe(1);
    const brigand = engine.unitById("brigand-3")!;
    brigand.x = 3;
    brigand.y = 6;
    await clickButton("Fermer");
    await clickButton("Attaque");
    clickTile(3, 6);
    await sleep(150);
    expect(engine.selectedUnit).toBeNull();
    expect(brigand.hp).toBeLessThan(26);
  });

  it("updates the item uses count in the inventory panel", async () => {
    const { engine, clickButton } = await prepare();
    const roland = engine.unitById("sir-roland")!;
    roland.hp = 10;
    await clickButton("Objets");
    expect(document.body.textContent).toContain("(2 utilisations)");
    await clickButton("Utiliser");
    await sleep(100);
    expect(roland.items.find((s) => s.id === "potion")!.uses).toBe(1);
    expect(document.body.textContent).toContain("(1 utilisation)");
  });

  it("shows the title screen with the fog option before starting", async () => {
    const { root, startNewGame } = await setup();
    const overlay = root.querySelector(".tf-title") as HTMLElement;
    expect(overlay.hidden).toBe(false);
    expect(document.body.textContent).toContain("La Vallée de Fer");
    expect(document.body.textContent).toContain("Brouillard de guerre");
    const checkbox = overlay.querySelector("input[type=checkbox]") as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    await startNewGame();
    expect(overlay.hidden).toBe(true);
    expect(checkbox.checked).toBe(false);
  });

  it("activates the fog of war when the option is checked", async () => {
    const { engine, root, startNewGame } = await setup();
    const overlay = root.querySelector(".tf-title") as HTMLElement;
    const checkbox = overlay.querySelector("input[type=checkbox]") as HTMLInputElement;
    checkbox.checked = true;
    await startNewGame();
    expect(engine.fog).toBe(true);
    expect(engine.isTileVisible(9, 2)).toBe(false);
  });

  it("shows the victory screen with stats when the campaign is won", async () => {
    const { engine, root, drainDialogs, startNewGame } = await setup();
    await startNewGame();
    await drainDialogs();
    engine.state = "victory";
    const endBtn = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Fin du tour");
    endBtn!.click();
    await sleep(150);
    expect(document.body.textContent).toContain("Victoire !");
    expect(document.body.textContent).toContain("est terminée");
    expect(document.body.textContent).toContain("Survivants");
    const close = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Continuer");
    expect(close).toBeDefined();
    close!.click();
    await sleep(50);
    const overlay = Array.from(document.querySelectorAll(".tf-victory"))[0] as HTMLElement;
    expect(overlay.hidden).toBe(true);
  });

  it("deselects the unit when clicking an unreachable empty tile", async () => {
    const { engine, clickTile } = await prepare();
    clickTile(11, 7);
    await sleep(150);
    expect(engine.selectedUnit).toBeNull();
  });

  it("shows the battle preparation screen and allows buying from the shop", async () => {
    const { engine, root } = await setup();
    const start = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Nouvelle partie");
    if (!start) throw new Error("title screen start button not found");
    start.click();
    await sleep(150);
    const prep = root.querySelector(".tf-prep") as HTMLElement;
    expect(prep.hidden).toBe(false);
    expect(document.body.textContent).toContain("Préparation de bataille");
    expect(document.body.textContent).toContain("Points : 100");
    const buy = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Acheter" && !b.disabled);
    expect(buy).toBeDefined();
    buy!.click();
    await sleep(50);
    expect(document.body.textContent).toContain("Points : 70");
    const begin = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Commencer le combat");
    if (!begin) throw new Error("prep start button not found");
    begin.click();
    await sleep(150);
    expect(prep.hidden).toBe(true);
    expect(engine.pointsBalance).toBe(70);
    expect(engine.unitById("sir-roland")!.items.some((slot) => slot.id === "potion")).toBe(true);
  });

  it("locks manual saving outside the player phase", async () => {
    const { engine, root, startNewGame } = await setup();
    await startNewGame();
    engine.state = "enemyPhase";
    const alerts: string[] = [];
    window.alert = (message: string) => alerts.push(message);
    const saveBtn = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Sauvegarder");
    saveBtn!.click();
    await sleep(50);
    expect(alerts.some((message) => message.includes("phase joueur"))).toBe(true);
  });

  it("has the fog of war already active during the intro sequence", async () => {
    const { engine, root } = await setup();
    const overlay = root.querySelector(".tf-title") as HTMLElement;
    const checkbox = overlay.querySelector("input[type=checkbox]") as HTMLInputElement;
    checkbox.checked = true;
    const start = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Nouvelle partie");
    if (!start) throw new Error("title screen start button not found");
    start.click();
    await sleep(30);
    expect(engine.fog).toBe(true);
    expect(engine.isTileVisible(9, 2)).toBe(false);
  });

  it("switches the whole static UI to English without reloading", async () => {
    const { root } = await setup();
    const langBtn = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "EN");
    if (!langBtn) throw new Error("language button not found");
    langBtn.click();
    await sleep(50);
    expect(Array.from(root.querySelectorAll("button")).some((b) => b.textContent === "Wait")).toBe(true);
    expect(Array.from(root.querySelectorAll("button")).some((b) => b.textContent === "End turn")).toBe(true);
    expect(Array.from(root.querySelectorAll("button")).some((b) => b.textContent === "Save")).toBe(true);
    expect(Array.from(root.querySelectorAll("button")).some((b) => b.textContent === "Autosave: on")).toBe(true);
    const overlay = root.querySelector(".tf-title") as HTMLElement;
    expect(overlay.textContent).toContain("New game");
    expect(overlay.textContent).toContain("Fog of war");
    const status = root.querySelector(".tf-status") as HTMLElement;
    expect(status.textContent).toContain("Turn 1");
  });
});
