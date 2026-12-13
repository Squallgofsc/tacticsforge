# Asset policy

> French version: [../ASSETS.md](../ASSETS.md)

## Default asset-free rendering

The TacticsForge runtime and editor bundle **no image, sound or font files**: all rendering is procedural (canvas 2D) and driven by the project's data.

- Terrains: hex color per terrain (`terrain[].color`)
- Units: color per class (`classes[].color`), otherwise color per side (blue player, red enemy)
- Symbols: first letter of the class name drawn inside the unit's circle

This is what makes the standalone export possible as a single static folder with no asset dependency.

## Rules for a project's assets

- Every asset bundled in this repository or in project templates must be **CC0** (public domain) or created for the project under an MIT-compatible license.
- Projects created by users may reference their own assets; TacticsForge does not redistribute them.
- **No asset from SRPG Studio, commercial games or any proprietary content is accepted** in this repository, in accordance with the clean-room method documented in the README.

## Production reference (AI-generated assets)

Validated strategy: AI-generated assets based on **public-domain historical figures** (Hundred Years War), avoiding any reuse of a protected existing representation (game/movie characters, modern musical arrangements). Generation via open-weight models — locally or through free Google Colab (T4 16 GB): Stable Diffusion 1.5/SDXL + pixel art LoRA for images, Stable Audio Open for SFX, ACE-Step for music. Traceability: model, version, prompt and seed recorded per asset in the project's `assets/CREDITS.md`.

Outcome update: AI generation did not reach sufficient quality for unit sprites; missing graphic and sound assets are covered by free CC0 packs (see below). The AI option remains open for portraits and icons, with the same traceability.

### Sprites — PNG-32 (alpha), generated at 512 px then downscaled nearest-neighbor

| Target | Path | Size | Content | Priority |
| --- | --- | --- | --- | --- |
| Terrains | `assets/sprites/terrain/<id>.png` | 44×44 | plain, forest, mountain, water — **seamless**, water: 2-3 variants for future animation | Medium |
| Units | `assets/sprites/classes/<id>.png` | 44×44 | knight, paladin, archer, brigand — **transparency required**, readable silhouette, 3-4 colors, ~36 px of centered content, same seed/palette for all 4 | **High** |
| Portraits | `assets/sprites/portraits/<id>.png` | 128×128 | sir-roland, ela, brigand — busts for dialogues | **High** |
| Items | `assets/sprites/items/<id>.png` | 32×32 | lame-longue, arc-long, armure-cuir, potion | Low |
| Skills | `assets/sprites/skills/<id>.png` | 32×32 | fureur, premier-soin | Low |
| Interface | `assets/sprites/ui/*.png` | 44×44 / 16×16 | selection cursor, objective icon | Low |

### Sound effects — OGG Vorbis (q≈5) or 16-bit WAV, 44.1 kHz, normalized to −6 dBFS

| File | Length | Description | Priority |
| --- | --- | --- | --- |
| `assets/sfx/select.ogg` | < 0.3 s | Unit selection blip | **High** |
| `assets/sfx/move.ogg` | < 0.4 s | Movement confirmation | **High** |
| `assets/sfx/attack-melee.ogg` | 0.5-1 s | Weapon clash | **High** |
| `assets/sfx/attack-bow.ogg` | 0.5-1 s | Bow release + arrow impact | **High** |
| `assets/sfx/death.ogg` | 1-1.5 s | Unit fall | **High** |
| `assets/sfx/heal.ogg` | ~1 s | Healing chime | Medium |
| `assets/sfx/item.ogg` | < 1 s | Vial / drink | Medium |
| `assets/sfx/promote.ogg` | 1.5-2 s | Bright promotion rise | Medium |
| `assets/sfx/turn-start.ogg` | < 1 s | Turn-start horn/drum | Medium |
| `assets/sfx/cancel.ogg` | < 0.3 s | Cancel | Low |

### Music — OGG Vorbis (q≈4-6), stereo, 44.1 kHz, **seamless loops** (except jingles)

| File | Length | Mood | Priority |
| --- | --- | --- | --- |
| `assets/music/map-theme.ogg` | 90-150 s | Iron Valley theme: medieval strings, light drum | **High** |
| `assets/music/victory.ogg` | 5-8 s | Short fanfare, non-looped | **High** |
| `assets/music/defeat.ogg` | 5-8 s | Dark descending phrase, non-looped | **High** |
| `assets/music/event-theme.ogg` | 60-90 s | Calm variant for dialogues | Medium |

### MVP

**18 files** for a complete demo: 4 units + 4 terrains + 3 portraits + 4 SFX (select, move, attack, death) + 3 music tracks. No asset is required for a project to load: procedural rendering and silence remain the fallbacks as long as asset fields are not declared in `game.json`.

### Bundled default pack (implemented)

The demo bundles a **CC0 pack** (Kenney Asset Pack 1 — terrain tiles + sound effects + jingles) directly in the repository, under `games/demo/assets/`. Concretely:

- compiling is enough: `npm run build` (demo served by Vite) and `npm run build:game` (standalone export) copy the project's `assets/` folder — the shipped game shows drawn tiles and plays sounds **with no manual step**;
- resource import (the editor's **Assets** tab) then serves to **enrich**: replace a tile or a sound, add AI-generated class sprites, portraits and icons;
- class sprites are provided in the demo via Kenney's Tiny Dungeon pack (verified tiles, light pixel retouches documented in the credits); portraits and icons are not yet provided: procedural rendering (colors, initials) and silence remain the fallbacks for those categories;
- traceability: [games/demo/assets/CREDITS.md](../../games/demo/assets/CREDITS.md) (Kenney/OpenGameArt source, CC0 license, source file per asset; full license in `KENNEY-LICENSE.txt`).

### Engine integration (implemented)

- `classes[].sprite` / `classes[].portrait` / `terrain[].sprite`: paths relative to the project folder, editable in the editor's **Assets** tab.
- `game.json` → `sounds`: sounds played at the right moments (selection, movement, melee or ranged attack depending on the class range, death, turn start, victory/defeat).
- `maps/<id>.json` → `music`: looping map music (deferred start on first click if the browser blocks autoplay).
- `message`/`choice` → `speaker`: displays the speaking unit's class portrait in dialogues.
- The standalone export (`npm run build:game`) copies the project's `assets/` folder into the build.
- Demo generation prompts: [games/demo/assets/PROMPTS.md](../../games/demo/assets/PROMPTS.md).
