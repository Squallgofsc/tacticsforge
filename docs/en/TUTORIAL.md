# Tutorial — create your first game in 30 minutes

This tutorial walks you through creating **Les Îles de Brume** (The Misty Isles), a small 2-chapter game with promotion, a skill, and UI string overrides. The finished result lives in `games/example/` — feel free to compare it with your own work. The shipped version is also bilingual French/English; to translate the texts of your own game, see "Localized text" in [PROJECT_FORMAT.md](PROJECT_FORMAT.md).

## Prerequisites

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`: the visual editor is the home page (the playable demo lives in the “Demo” tab). No code is needed for this tutorial.

## Step 1 — Project skeleton (~5 min)

In the editor, each tab edits a part of `game.json`. Start from the demo (loaded by default) or create your own data:

1. **Terrains tab**: keep 4 terrains (plain, forest, mountain, water). Water has move cost 0: impassable.
2. **Classes tab**: create "Squire" (HP 26, Atk 10, Def 6, Move 4), "Knight" (HP 38, Atk 14, Def 10, Move 5), "Ranger" (range 2–2), "Raider" and "Raider Captain".
3. **Skills tab**: "First Aid" (Heal, power 8) and "Fury" (Strike, power 5).
4. **Items tab**: "Short Sword" (weapon, +2 atk), "Long Bow" (weapon, +1 atk), "Leather Armor" (armor, +2 def), "Potion" (consumable, heal 10, 2 uses).

## Step 2 — Promotion and skill (~5 min)

In the Classes tab, open "Squire":

- **promotion**: `chevalier` — at level 10 (or via the `promote` event command), the Squire becomes a Knight and takes its stats.
- **skill**: `premier-soin` — the Squire can heal through the Skill menu.
- **growth**: tune the growth rates (0–100); they drive the stat gains at each level.

## Step 3 — The first map (~10 min)

1. **Map tab**: paint the terrain with the brushes (left click = paint). Place your blue units (Maël, Ysa) and the red raiders with the unit tool.
2. **Events tab**: create an event triggered "at map start" (`mapStart`):
   - `objective` command: "Defeat all raiders";
   - `message` command with a **speaker**: the speaker's portrait shows in the dialog box.
3. Add an "on unit death" event (`unitDeath`, unit `pillard-2`) with a reaction message.

Tip: the Maps panel (inside Map) lets you create several maps and set the chapter order (campaign mode).

## Step 4 — Chapter 2 and the boss (~5 min)

1. Create a second map, "The cliff hideout".
2. Place the "Raider Captain" — this is the **boss**.
3. In the map settings, pick the **Boss** win condition and select the captain. The campaign then flows automatically: chapter 1 survivors (HP, XP, items, promotion) carry over to chapter 2, the dead stay dead.
4. Add a `mapStart` event on map 2: objective "Defeat Captain Mist" + a message from the boss.

## Step 5 — UI string overrides (~2 min)

TacticsForge ships its UI in French and English (toggle button in the toolbar). To customize a string, add this to `game.json`:

```jsonc
"strings": {
  "fr": { "status.select": "Choisissez votre héros" },
  "en": { "status.select": "Choose your hero" }
}
```

Keys cover every runtime text (status, buttons, menus, unit card, victory screen…). See `docs/en/PROJECT_FORMAT.md` for the full list.

## Step 6 — Assets (~3 min)

In the **Assets** tab:

- fill in sprite paths (`assets/sprites/…`), portraits and icons — a **preview thumbnail** appears next to each field;
- paths are relative to the project folder: put your files in `games/<project>/assets/`;
- an empty field keeps the colored procedural rendering: assets are optional.

Only use free assets (CC0 or permissive licenses) and document them in `assets/CREDITS.md`.

## Step 7 — Export and play (~2 min)

1. **Export tab**: download `game.json` and the maps, put them in a project folder (e.g. `games/my-game/` with `maps/` and `assets/`).
2. **Play tab**: test your campaign right inside the editor (the language toggle works there too). The game starts from the title screen, which also offers the "Fog of war" option.
3. **Standalone build**: `npm run build:game -- games/my-game` produces a `dist-game/` playable anywhere (a single `index.html` with embedded assets).

## What's next?

- **Plugins**: `docs/en/PLUGIN_API.md` for custom event commands.
- **Going further**: reinforcements (`reinforcements`), `survive`/`defend`/`escape` victory conditions, shop and campaign points (`prep`, `shop`, `clearPoints`), conditional events (`conditions`, `when`) — all documented in the full format.
- **Full format**: `docs/en/PROJECT_FORMAT.md`.
- **Roadmap**: `docs/en/ROADMAP.md` — phase 12 brings desktop binaries (v1.0).
