# Roadmap

Estimates for AI-assisted development (iterations of this kind of session); for classic solo work, multiply by 4 to 5.

> French version: [../ROADMAP.md](../ROADMAP.md)

## Phase 2 — Core (in progress)
- [x] Project format v0 specification
- [x] Loading and strict validation with helpful errors
- [x] Grid: BFS movement range, terrain costs, occupancy
- [x] Combat: damage, defensive terrain bonus, counterattack
- [x] Engine: player/enemy phases, selection, movement, attack, basic AI, victory conditions
- [x] Asset-free canvas rendering + playable demo
- [x] Save/load (delivered in phase 7)

## Phase 3 — Minimal editor (done)
- [x] Database editor (classes, terrains) in forms
- [x] Map editor (terrain painting, unit placement, resizing)
- [x] Play-testing from the editor
- [x] Continuous validation in the editor
- [ ] Project file import (export exists; import arrived in phase 4)

## Phase 4 — Events and narration (done)
- [x] Event system specification (triggers, commands, variables, conditions)
- [x] Dialogues, choices, map objectives
- [x] Event editor (trigger form + JSON commands, graphical v1 to come)
- [x] Project file import into the editor

## Phase 5 — Ecosystem (done)
- [x] Items (weapons, armor, consumables), skills, class promotion
- [x] JavaScript plugin API (compatible in spirit with the SRPG Studio plugin ecosystem, written from public documentation)
- [x] Standalone game export (`npm run build:game`: static build of runtime + project)
- [x] Free assets by default: 100% data-driven procedural rendering, documented CC0 policy
- [x] External resource import: `sprite`/`portrait`/`sounds`/`music` fields in the format, PNG/OGG loading in the runtime (procedural fallback), path editing in the Assets tab
- [x] Bundled CC0 pack (Kenney): terrain tiles + sounds + jingles shipped with the compiled game, traceability in `games/demo/assets/CREDITS.md`; import serves to enrich

## Phase 6 — Differentiation (done)
- [x] Cross-platform packaging: PWA (manifest + service worker) included in the build; Tauri 2 scaffolding in `src-tauri/` ([docs/en/DESKTOP.md](DESKTOP.md))
- [x] AI-assisted editing MCP server: zero-dependency stdio JSON-RPC, 4 tools (validate / read / write + revalidation) ([docs/en/MCP.md](MCP.md))
- [x] Demo assets finalized: 4 Tiny Dungeon class sprites (CC0) verified and retouched, CC0 music theme, complete credits

## Phase 7 — Game feel and extras (done)
- [x] Richer enemy AI: scoring of reachable positions (damage dealt, kills, counters taken, defensive terrain), targeting weakened units, approaching the nearest player
- [x] Animations: movement interpolation and impact flash in the render layer, played by the runtime and the editor
- [x] First demo balancing pass (threatening brigand, sturdier archer)
- [x] Save/load: Save/Load buttons in the runtime, validated JSON file (unit states, turn, phase, variables and already-fired events)
- [x] Demo class portraits (original creations, Tiny Dungeon palette) shown in dialogues
- [x] Item and skill icons: `icon` field in the format, editor inputs, original demo pixel-art icons
- [x] Visual aids: attackable targets highlighted in red on selection, canvas fitted to the window, single-file standalone export (embedded assets, no-freeze, no-ghost fixes)
- [x] Release v0.1.0 published with the demo attached, automated release workflow

## Phase 8 — Progression: experience, levels and game menu (delivered — v0.2)
- [x] Experience system: XP earned in combat (damage dealt, kill bonus), level-up threshold
- [x] Level-up: stat gains through class growth rates (`growth` in the format), level cap before promotion (10)
- [x] SRPG-like game menu: after selecting and moving a unit, an Attack / Items / Skill / Wait / Cancel menu
- [x] Information windows: unit inventory (item use), stats sheet (level, XP, portrait)
- [x] In-game skill use with confirmation
- [x] Save: level, XP and bonuses included in the save file; auto (default) / manual option with game resume
- [x] Demo balancing around the new system (growth rates for the 4 classes)

## Phase 9 — Multi-chapter campaigns (v0.3)
- [x] Map completion: per-map victory condition (`rout` default or `boss`) + "next chapter" event command
- [x] Transitions: chapter title screen, automatic map chaining in the runtime
- [x] Unit carry-over: survivors (HP, items, XP, promotion) move to the next chapter, the dead stay dead
- [x] Persistent saves between chapters
- [x] Demo: extend the demo game to 2 chapters (boss with a dedicated victory condition)

## Phase 10 — Visual editor and comfort (v0.4)
- [x] Visual event editor: command palette, guided forms per type, condition builder, reordering — JSON mode kept as a fallback
- [x] Asset previews in the editor (sprites, portraits, icons, tiles)
- [x] Multi-map management: create / delete maps, chapter ordering, opt-in campaign mode
- [x] Comfort: global undo/redo (Ctrl+Z / Ctrl+Y), quick export (Ctrl+S)
- [x] Campaign victory screen with stats and a dedicated jingle
- [x] Fix: chapter titles no longer display twice during transitions

## Phase 11 — Internationalization and tutorial (v0.5)
- [x] Game UI i18n: French and English, browser detection, language toggle button, creator-overridable strings (`strings` in `game.json`)
- [x] Fix: the "click a blue unit" message replaced with wording that fits the sprite-based rendering
- [x] Bilingual step-by-step tutorial: "create your first game in 30 minutes"
- [x] A second example game showcasing advanced mechanics (skills, promotion, multi-chapter, string overrides)

## Pre-v1.0 additions (shipped)
- [x] Title screen / main menu: new game, resume from the autosave
- [x] Fog of war: optional toggle before the game starts, remembered per game; vision follows allied unit movement and range

## Phase 11.5 — Pre-v1.0 additions inspired by the SRPG Studio report (v0.6)
- [x] Reinforcements: units appearing on the given turn (`reinforcements` + `turn`) or through the `spawn` command
- [x] Multiple lose conditions: `unitDead` and `turnsOver` in addition to the standard rule
- [x] Extended victory conditions: `survive`, `defend`, `escape` in addition to `rout` and `boss`
- [x] Conditional event pages: per-event `conditions` array (variable, unitDead, unitAlive, turn)
- [x] Per-command conditions: a `when` array on any event command
- [x] Neutral NPC units: neither controlled nor targeted by the AI, unattackable by the player, standalone portraits in dialogues
- [x] Battle preparation screen: deployment and shop before maps that enable it
- [x] Clear points and shop: campaign currency (`startPoints`, `clearPoints`, item purchases during prep)
- [x] Battle result screen (Map Clear): points earned and per-unit XP after each map
- [x] Screen shake: `shake` command (duration and strength)
- [x] Save locked outside game phases (alert instead of an inconsistent state)
- [x] Attack animation types: `slash`, `shot` (projectile), `magic` (aura) on items and skills
- [x] Per-unit XP tuning: `level`, `xp`, `growth` and `xpRate` at spawn
- [x] Gamepad support: dpad, A/B, Start; keyboard (arrows + Enter/Escape) as a complement
- [x] Non-linear campaigns: `goToChapter` command jumping to a named map, with reference validation
- [x] End credits: credit lines shown on the final victory screen (`credits` in `game.json`)
- [x] Message position: `top` or `bottom` for `message` and `choice`
- [x] Multilingual content: `languages` field (1 to 5 languages per game), inline translation objects for narration and the database, browser language detection, cycle button, fallback to the default language with a console error, automatic translation through the browser Translator API in the editor; demo and example bilingual fr/en

Report item A11 (unit fusion/mount) deliberately postponed past v1.0.

## Phase 12 — Desktop and v1.0 (upcoming)
- [ ] CI-built Tauri 2 binaries: Windows installer (.exe/.msi) + Linux package (.deb/.AppImage) + macOS app (.app/.dmg, Intel and Apple Silicon)
- [ ] Unsigned binaries: no Windows certificate, no macOS notarization — Gatekeeper will ask for a confirmation (right-click → Open) on first macOS launch
- [ ] Automatic attachment of desktop binaries to releases
- [ ] CI check of the Rust core (cargo check) on every pull request
- [ ] Testing campaign and fixes
- [ ] v1.0.0 release
