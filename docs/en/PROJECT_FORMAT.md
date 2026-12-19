# Project format — specification v0

> French version: [../PROJECT_FORMAT.md](../PROJECT_FORMAT.md)

A TacticsForge project is a **folder of human-readable text files**, versionable in git, unlike SRPG Studio's opaque archive (`data.dts`). Every reference to a non-existent identifier is a **loading error**, never a silence.

## Structure

```
my-game/
  game.json            metadata, terrain legend, terrains, classes, map index
  maps/<id>.json       one battle map per file
  (planned v1) data/items.json, data/skills.json, data/events.json, scripts/, assets/
```

## Validation rules

- Every object read **refuses an unknown key**. The message names the file, the entry and the key, and suggests the closest key: `maps/chapter1.json: unit "brigand-1": unknown key "clsss" - did you mean "class"?`
- Identifiers (`id`, `class`, `side`, terrains) are strings unique within their list; every unknown reference is an error.
- Numbers are bounded: `moveCost` ≥ 0 (0 = impassable), `defenseBonus` 0–100, `maxHp` ≥ 1, `minRange` ≤ `maxRange`, `formatVersion` = 1.
- Maps check: `rows` entries of length `width`, exactly `height` lines, each character present in `terrainLegend`, each unit within the map bounds.

## game.json

```jsonc
{
  "title": { "fr": "La Vallée de Fer", "en": "The Iron Valley" },  // game title (localized text, see below)
  "languages": ["fr", "en"],          // optional: game languages (1 to 5 unique codes like "fr", "en" or "pt-BR"), ["fr"] by default
  "formatVersion": 1,                  // format version (1 so far)
  "terrainLegend": { ".": "plain", "f": "forest", "m": "mountain", "w": "water" },
  "terrain": [ /* see below */ ],
  "classes": [ /* see below */ ],
  "items": [ /* array, see below */ ],
  "skills": [ /* array, see below */ ],
  "customCommands": [],               // event command types provided by plugins
  "plugins": [],                      // JavaScript sources executed at battle start
  "sounds": { "select": "assets/sfx/select.ogg" },  // sounds per event, see below
  "maps": { "chapter1": "maps/chapter1.json" },
  "chapters": ["chapter1", "chapter2"],   // optional: campaign chapter order; absent = single-map game
  "startPoints": 100,                     // optional: starting balance for shops (0 by default)
  "credits": ["Sprites: Kenney Tiny Dungeon (CC0)"], // optional: lines shown on the final victory screen
  "strings": { "en": { "status.select": "Choose your hero" } }  // optional: UI string overrides
}
```

### strings (object, optional)

Overrides for runtime UI strings, per locale (`"fr"` and/or `"en"`). Available key groups: `status.*`, `btn.*`, `menu.*`, `dialog.*`, `inv.*`, `info.*`, `objective.*`, `levelup.*`, `chapter.*`, `victory.*`, `prompt.*`, `alert.*`, `skill.confirm`. Values accept `{name}`, `{hp}`, `{n}`, etc. parameters (same syntax as the built-in dictionaries). See `src/runtime/i18n.ts` for the full list.

All asset paths are **relative to the project folder** (e.g. `assets/sprites/classes/knight.png`). A missing or empty asset field keeps procedural rendering / silence: no asset is required for a project to load.

### Localized text (LocalizedText)

The optional `languages` field of `game.json` declares the game languages: **1 to 5 unique codes** in the `fr`, `en` or `pt-BR` format (default: `["fr"]`). These codes are independent from the UI (the runtime interface stays French/English): they cover creator content.

When a game declares at least two languages, displayed texts accept either a **plain string** (identical in every language) or an **inline translation object**:

```jsonc
{
  "title": { "fr": "La Vallée de Fer", "en": "The Iron Valley" },
  "terrain": [ { "id": "plain", "name": { "fr": "Plaine", "en": "Plain" }, /* … */ } ]
}
```

Affected fields: the game `title`, the `name` of terrains, classes, items, skills, maps and units (reinforcements included), the `text` of the `message`, `choice` and `objective` commands, and the `options` of `choice`.

Rules:

- Every key of a translation object must be a declared language with a non-empty value (load error otherwise).
- The player switches the text language with the toolbar button (cycling through the game languages); the browser language is detected on first launch and the choice is remembered per game.
- If a translation is missing in the current language, the **default** language text (first entry of `languages`) is shown and an error is logged to the console.
- A `choice` command stores the **default** language text in its variable: `if` conditions stay stable regardless of the display language.
- The editor provides one field per language for every localizable text, with an automatic translation button (browser Translator API, Chrome/Edge; translate manually elsewhere).
- The demo "The Iron Valley" and the example "The Misty Isles" ship bilingual French/English.

### terrain (array)

| Key | Type | Description |
| --- | --- | --- |
| `id` | string | unique identifier |
| `name` | string | display name |
| `color` | string | hex rendering color (fallback when no sprite) |
| `moveCost` | number | movement cost, 0 = impassable |
| `defenseBonus` | number | damage reduction when defending, in %, 0–100 |
| `sprite` | string ? | tile sprite (PNG 44×44, seamless) |

### classes (array)

| Key | Type | Description |
| --- | --- | --- |
| `id` | string | unique identifier |
| `name` | string | display name |
| `color` | string ? | unit rendering color (otherwise the side's default color) |
| `sprite` | string ? | unit sprite (PNG 44×44, transparent background) |
| `portrait` | string ? | dialogue portrait (PNG 128×128) |
| `maxHp` | number | maximum hit points |
| `attack` | number | raw attack |
| `defense` | number | defense |
| `moveRange` | number | movement range per turn |
| `minRange` | number | minimum attack distance |
| `maxRange` | number | maximum attack distance |
| `items` | string[] ? | default equipment (item references) |
| `skill` | string ? | skill usable once per battle |
| `promotion` | string ? | identifier of the promoted class; cyclic chains are refused |
| `growth` | object ? | growth rates in % (`maxHp`, `attack`, `defense`, 0-100), rolled on each level-up (cap 10); if every roll fails, +1 HP is guaranteed |

### items (array)

| Key | Type | Description |
| --- | --- | --- |
| `id` | string | unique identifier |
| `name` | string | display name |
| `kind` | string | `weapon`, `armor` or `consumable` |
| `icon` | string ? | item icon (PNG 32×32) |
| `attack` | number ? | attack bonus (`weapon` only) |
| `defense` | number ? | defense bonus (`armor` only) |
| `heal` | number ? | HP restored per use (`consumable` only) |
| `uses` | number ? | remaining uses (`consumable` only, 1 by default) |
| `motion` | string ? | battle animation type: `slash` (default), `shot` (projectile) or `magic` (aura) |

Equipped gear is the best weapon + the best armor (bonuses do not stack across weapons). Consumables are discarded once their uses are exhausted.

### sounds (object, optional)

Allowed keys: `select`, `move`, `attack`, `attackBow`, `death`, `heal`, `item`, `promote`, `turnStart`, `cancel`, `victory`, `defeat`. Values: audio file paths (OGG recommended). Missing keys stay silent.

### skills (array)

| Key | Type | Description |
| --- | --- | --- |
| `id` | string | unique identifier |
| `name` | string | display name |
| `kind` | string | `strike` (empowered attack on a target in range) or `heal` (heals self) |
| `icon` | string ? | skill icon (PNG 32×32) |
| `power` | number | damage bonus or HP restored |
| `motion` | string ? | battle animation type for a `strike` skill: `slash`, `shot` or `magic` |

## maps/<id>.json

```jsonc
{
  "name": "Chapter 1: The Iron Valley",
  "width": 12,
  "height": 8,
  "rows": [ "ww........ww", "..." ],   // width characters per line, height lines
  "music": "assets/music/map-theme.ogg",  // optional: map music, looped
  "winCondition": { "kind": "rout" },    // optional: see "victory conditions" below
  "loseCondition": { "kind": "unitDead", "unit": "p1" }, // optional: see "lose conditions" below
  "prep": true,                           // optional: shows the battle preparation screen before the map
  "shop": [ { "item": "potion", "price": 30 } ], // optional: shop of the preparation screen (spends points)
  "clearPoints": 50,                      // optional: points earned when the map is cleared
  "reinforcements": [ { "id": "r1", "name": "Reinforcement", "class": "brigand", "side": "enemy", "x": 5, "y": 3, "turn": 3 } ], // optional: see "reinforcements"
  "units": [
    { "id": "sir-roland", "name": "Sir Roland", "class": "knight", "side": "player", "x": 2, "y": 6 }
  ]
}
```

### victory conditions (`winCondition`, optional)

| Shape | Effect |
| --- | --- |
| `{ "kind": "rout" }` | default: all enemies out of action |
| `{ "kind": "boss", "unit": "id" }` | the designated unit (or a reinforcement with the same id) is out of action |
| `{ "kind": "survive", "turns": 3 }` | survive until the start of turn 4 |
| `{ "kind": "defend", "unit": "id", "turns": 3 }` | like `survive`, and defeat is immediate if the designated unit falls |
| `{ "kind": "escape", "unit": "id", "x": 5, "y": 2 }` | the designated unit commits a move onto the designated tile |

### lose conditions (`loseCondition`, optional)

| Shape | Effect |
| --- | --- |
| `{ "kind": "unitDead", "unit": "id" }` | defeat if the designated unit falls (in addition to the standard rule: all players out of action) |
| `{ "kind": "turnsOver", "turns": 10 }` | defeat at the start of turn 11 |

### reinforcements (`reinforcements`, optional)

Each reinforcement is a unit (same format as `units`, unique ids included) with an extra `turn` field. It is not present at load time and appears at the start of the given turn. A reinforcement can also be summoned by the `spawn` event command (for example with `"turn": 99` so that it never appears on its own). Events and conditions can reference reinforcement ids like any unit.

### points and shop (`startPoints`, `shop`, `clearPoints`)

Points are the campaign currency: `startPoints` sets the initial balance (0 by default), each cleared map awards `clearPoints`, and the preparation screen (`prep: true` or a non-empty shop) lets you buy the `shop` items for a unit of your choice. The balance and purchases are kept in saves.

### unit (object of the `units` array)

| Key | Type | Description |
| --- | --- | --- |
| `id` | string | unique identifier within the map |
| `name` | string | display name |
| `class` | string | reference to a class of `game.json` |
| `side` | string | `player`, `enemy` or `npc` |
| `x`, `y` | number | starting position, within the map bounds |
| `items` | string[] ? | specific equipment (otherwise the class's) |
| `level` | number ? | starting level (1 by default, cap 10) |
| `xp` | number ? | starting XP within the level (0 by default) |
| `growth` | object ? | unit-specific growth rates, taking priority over the class's |
| `xpRate` | number ? | XP gain percentage (100 by default) |

`npc` units are neutral: neither the player nor the AI controls them, the AI does not target them, and the player cannot attack them. They do not count in the standard lose conditions.

### events (array, optional)

Each event associates a **trigger** with a list of **commands** executed in order. Event ids are unique within the map; an event with a one-shot trigger (map start, tile visit, unit death, turn start with a number) executes only once per battle.

An event can carry a `conditions` array (see "appearance conditions"): it only triggers if every condition is true at trigger time — the equivalent of conditional event pages.

```jsonc
{
  "events": [
    {
      "id": "intro",
      "trigger": { "kind": "mapStart" },
      "commands": [
        { "type": "objective", "text": "Defeat all the brigands" },
        { "type": "message", "text": "Sir Roland: Forward!" },
        { "type": "choice", "text": "Which plan?", "options": ["Frontal", "Cautious"], "variable": "plan" },
        { "type": "if", "condition": { "variable": "plan", "op": "equals", "value": "Cautious" }, "then": [ /* … */ ], "else": [ /* … */ ] }
      ]
    }
  ]
}
```

#### trigger

| Key | Type | Description |
| --- | --- | --- |
| `kind` | string | `mapStart`, `turnStart`, `tileVisit` or `unitDeath` |
| `turn` | number ? | `turnStart` only: turn number (1-based); if absent, the event replays every turn |
| `side` | string ? | `turnStart` only: `player` or `enemy` |
| `x`, `y` | number ? | `tileVisit` only: watched tile |
| `unit` | string ? | `unitDeath` only: reference to a unit of the map |

#### command

| `type` | Keys | Effect |
| --- | --- | --- |
| `message` | `text`, `speaker` ?, `position` ? | shows a dialogue box; `speaker` references a unit and displays its class portrait; `position` is `top` or `bottom` (default) |
| `choice` | `text`, `options` (≥ 2), `variable`, `speaker` ?, `position` ? | shows a choice with portrait; the chosen value is stored in the variable |
| `setVariable` | `name`, `value` (string, number or boolean) | sets an event variable |
| `addVariable` | `name`, `value` (number) | increments a variable (0 if absent) |
| `if` | `condition`, `then`, `else` ? | executes the branch depending on the condition |
| `objective` | `text` | sets the objective displayed during the map |
| `promote` | `unit` | promotes the unit to the `promotion` class of its current class |
| `giveItem` | `unit`, `item`, `uses` ? | adds an item to the unit's inventory |
| `victory` | — | forces victory and interrupts the chain |
| `defeat` | — | forces defeat and interrupts the chain |
| `nextChapter` | — | ends the current map and moves on to the next chapter (requires `chapters` in `game.json`); event variables are preserved |
| `goToChapter` | `map` | like `nextChapter`, but jumps to the named map (non-linear campaign); the id must exist in `maps` |
| `spawn` | `unit` | immediately summons the named reinforcement of the current map |
| `shake` | `duration` ?, `strength` ? | screen shake (ms and amplitude in pixels; defaults 400 ms / 8 px) |
| *(custom types)* | free | executed by a plugin via `api.registerCommand`; any type absent from standard commands must be declared in `game.json`'s `customCommands` |

Any command (except `if`, which has its own `condition`) accepts a `when` array of appearance conditions: the command is skipped if any condition is false.

#### condition

| Key | Type | Description |
| --- | --- | --- |
| `variable` | string | name of the tested variable |
| `op` | string | `equals`, `greaterThan` or `lessThan` |
| `value` | string, number or boolean | comparison value (`greaterThan`/`lessThan` require numbers) |

#### appearance conditions (event `conditions`, command `when`)

Array of **all required** conditions, discriminated by `kind`:

| Shape | Effect |
| --- | --- |
| `{ "kind": "variable", "variable": "v", "op": "equals", "value": 1 }` | tests an event variable (same `op` as `if`) |
| `{ "kind": "unitDead", "unit": "id" }` | the unit is absent or out of action |
| `{ "kind": "unitAlive", "unit": "id" }` | the unit is present and alive |
| `{ "kind": "turn", "atLeast": 3, "atMost": 5 }` | current turn number within the range (`atLeast` or `atMost` required) |

## Standardized game rules (v0)

- Units start at their class's `maxHp`.
- Damage: `max(1, round((attack - defense) * (1 - defender_terrain_defenseBonus / 100)))`.
- Counterattack: if the defender survives and the distance is within their range, they counter with the same formula.
- Victory: according to `winCondition` (default: all enemies out of action), or the `victory` command. Defeat: all players out of action, a violated `loseCondition`, or the `defeat` command.
- Reinforcements: appear at the start of the given turn, or through the `spawn` command.
- XP: `10` per landed hit, `+30` per unit put out of action, multiplied by the unit's `xpRate`; level up at 100 XP, cap 10; growths use the unit's `growth` when set, otherwise the class's.
- Events: `mapStart` on map load, `tileVisit` when a player unit ends its movement on the tile, `unitDeath` when a unit falls in battle, `turnStart` at the start of each player turn.

## Design decisions (from the audit)

1. **Readable folder rather than archive**: meaningful git diff, trivial external tooling, no encrypted format to work around.
2. **Helpful errors**: the entire load fails on the first problem encountered, named precisely (lesson from OpenTacticsEngine's strict format, reimplemented from scratch).
3. **Rendering decoupled from data**: terrain color lives in the game data, not in the engine — a future editor has nothing to guess.
4. **Idempotence**: the engine clones the state on load; project files are never mutated during play.
