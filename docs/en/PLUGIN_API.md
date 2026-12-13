# Plugin API

> French version: [../PLUGIN_API.md](../PLUGIN_API.md)

Plugins are JavaScript sources (strings stored in `game.json` under `"plugins"`) executed when a battle starts, in the player's browser. They extend the engine **without modifying the core** — inspired in spirit by the SRPG Studio plugin ecosystem, written here from scratch.

Each plugin receives a single `api` object:

| Member | Signature | Description |
| --- | --- | --- |
| `variables` | `Record<string, string \| number \| boolean>` | battle event variables (direct read/write) |
| `registerCommand` | `(type: string, handler: (args: Record<string, unknown>) => void \| Promise<void>) => void` | registers a handler for a custom event command type. The type must be declared in `game.json`'s `customCommands` for loading to accept it |
| `on` | `(trigger: "mapStart" \| "turnStart" \| "tileVisit" \| "unitDeath", handler: (payload) => void) => void` | subscribes to a trigger; the payload contains the trigger parameters (`turn`, `side`, `x`, `y`, `unit`) |
| `log` | `(...args: unknown[]) => void` | prefixed console logging |

## Example

```js
// Custom command: screen shake (type declared in customCommands)
api.registerCommand("shake", (args) => {
  api.log("shake of", args.intensity);
});

// Hook: count played turns
api.on("turnStart", (payload) => {
  api.variables.turnsPlayed = payload.turn;
});
```

## Guarantees and limits

- Plugins run in the same context as the game: they technically have access to `document`. This is an accepted choice (like SRPG Studio plugins), documented rather than hidden.
- Plugin loading errors (syntax, exception at load) are reported in the console and do not interrupt the battle.
- A custom command with no registered plugin raises an error when the event executes it.
- The core (`src/core`) depends on no plugin; a battle without `plugins` behaves exactly as without the API.
