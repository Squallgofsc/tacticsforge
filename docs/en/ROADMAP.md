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

## Phase 7 — Game feel and extras (in progress)
- [x] Richer enemy AI: scoring of reachable positions (damage dealt, kills, counters taken, defensive terrain), targeting weakened units, approaching the nearest player
- [x] Animations: movement interpolation and impact flash in the render layer, played by the runtime and the editor
- [x] First demo balancing pass (threatening brigand, sturdier archer)
- [x] Save/load: Save/Load buttons in the runtime, validated JSON file (unit states, turn, phase, variables and already-fired events)
- [x] Demo class portraits (original creations, Tiny Dungeon palette) shown in dialogues
- [x] Item and skill icons: `icon` field in the format, editor inputs, original demo pixel-art icons
