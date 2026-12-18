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
  "title": "The Iron Valley",          // game title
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
  "strings": { "en": { "status.select": "Choose your hero" } }  // optional: UI string overrides
}
```

### strings (object, optional)

Overrides for runtime UI strings, per locale (`"fr"` and/or `"en"`). Available key groups: `status.*`, `btn.*`, `menu.*`, `dialog.*`, `inv.*`, `info.*`, `objective.*`, `levelup.*`, `chapter.*`, `victory.*`, `prompt.*`, `alert.*`, `skill.confirm`. Values accept `{name}`, `{hp}`, `{n}`, etc. parameters (same syntax as the built-in dictionaries). See `src/runtime/i18n.ts` for the full list.

All asset paths are **relative to the project folder** (e.g. `assets/sprites/classes/knight.png`). A missing or empty asset field keeps procedural rendering / silence: no asset is required for a project to load.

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

## maps/<id>.json

```jsonc
{
  "name": "Chapter 1: The Iron Valley",
  "width": 12,
  "height": 8,
  "rows": [ "ww........ww", "..." ],   // width characters per line, height lines
  "music": "assets/music/map-theme.ogg",  // optional: map music, looped
  "winCondition": { "kind": "rout" },    // optional: `rout` (default, all enemies dead) or `{ "kind": "boss", "unit": "chef-brigand" }`
  "units": [
    { "id": "sir-roland", "name": "Sir Roland", "class": "knight", "side": "player", "x": 2, "y": 6 }
  ]
}
```

### unit (object of the `units` array)

| Key | Type | Description |
| --- | --- | --- |
| `id` | string | unique identifier within the map |
| `name` | string | display name |
| `class` | string | reference to a class of `game.json` |
| `side` | string | `player` or `enemy` |
| `x`, `y` | number | starting position, within the map bounds |
| `items` | string[] ? | specific equipment (otherwise the class's) |

### events (array, optional)

Each event associates a **trigger** with a list of **commands** executed in order. Event ids are unique within the map; an event with a one-shot trigger (map start, tile visit, unit death, turn start with a number) executes only once per battle.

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
| `message` | `text`, `speaker` ? | shows a dialogue box; `speaker` references a unit and displays its class portrait |
| `choice` | `text`, `options` (≥ 2), `variable`, `speaker` ? | shows a choice with portrait; the chosen value is stored in the variable |
| `setVariable` | `name`, `value` (string, number or boolean) | sets an event variable |
| `addVariable` | `name`, `value` (number) | increments a variable (0 if absent) |
| `if` | `condition`, `then`, `else` ? | executes the branch depending on the condition |
| `objective` | `text` | sets the objective displayed during the map |
| `promote` | `unit` | promotes the unit to the `promotion` class of its current class |
| `giveItem` | `unit`, `item`, `uses` ? | adds an item to the unit's inventory |
| `victory` | — | forces victory and interrupts the chain |
| `defeat` | — | forces defeat and interrupts the chain |
| `nextChapter` | — | ends the current map and moves on to the next chapter (requires `chapters` in `game.json`); event variables are preserved |
| *(custom types)* | free | executed by a plugin via `api.registerCommand`; any type absent from standard commands must be declared in `game.json`'s `customCommands` |

#### condition

| Key | Type | Description |
| --- | --- | --- |
| `variable` | string | name of the tested variable |
| `op` | string | `equals`, `greaterThan` or `lessThan` |
| `value` | string, number or boolean | comparison value (`greaterThan`/`lessThan` require numbers) |

## Standardized game rules (v0)

- Units start at their class's `maxHp`.
- Damage: `max(1, round((attack - defense) * (1 - defender_terrain_defenseBonus / 100)))`.
- Counterattack: if the defender survives and the distance is within their range, they counter with the same formula.
- Victory: all enemies out of action, or `victory` command. Defeat: all players out of action, or `defeat` command.
- Events: `mapStart` on map load, `tileVisit` when a player unit ends its movement on the tile, `unitDeath` when a unit falls in battle, `turnStart` at the start of each player turn.

## Design decisions (from the audit)

1. **Readable folder rather than archive**: meaningful git diff, trivial external tooling, no encrypted format to work around.
2. **Helpful errors**: the entire load fails on the first problem encountered, named precisely (lesson from OpenTacticsEngine's strict format, reimplemented from scratch).
3. **Rendering decoupled from data**: terrain color lives in the game data, not in the engine — a future editor has nothing to guess.
4. **Idempotence**: the engine clones the state on load; project files are never mutated during play.
