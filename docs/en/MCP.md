# MCP server for AI-assisted editing

> French version: [../MCP.md](../MCP.md)

TacticsForge exposes a **MCP (Model Context Protocol) server** allowing an AI assistant (Claude Desktop, MCP-compatible editor, etc.) to read, validate and modify a project directly in its folder. Implementation **with zero dependencies**: JSON-RPC 2.0 over stdio, TypeScript validation core shared with the engine.

## Installation

```bash
npm run build:mcp   # compiles src/core + src/mcp to dist-mcp/
npm run mcp         # compiles then starts the server (stdio)
```

## Exposed tools

| Tool | Arguments | Effect |
| --- | --- | --- |
| `validate_project` | `root` | Validates `game.json` + all maps; returns a summary or the validation error (with a "did you mean" suggestion) |
| `read_game` | `root` | Returns the indented `game.json` |
| `read_map` | `root`, `map` | Returns the map designated by `game.json`'s `maps` index |
| `write_project_file` | `root`, `path`, `content` | Writes a `.json` **inside the project folder only** (`..` traversal refused, other extensions refused), then revalidates the project |

The typical AI-assisted editing flow: `read_game` / `read_map` → proposed change → `write_project_file` (immediate revalidation returns the exact error if the change breaks the format).

## Client-side configuration (example)

```json
{
  "mcpServers": {
    "tacticsforge": {
      "command": "node",
      "args": ["/path/to/tacticsforge/scripts/mcp-server.mjs"]
    }
  }
}
```

Run `npm run build:mcp` first; project paths are passed as an argument of each tool call (absolute `root`).

## Architecture

- `src/mcp/handlers.ts`: pure tools, no Node API, injected input/output (`McpIo`) — testable in memory.
- `scripts/mcp-server.mjs`: stdio JSON-RPC 2.0 glue (`initialize`, `ping`, `tools/list`, `tools/call`), file system via `node:fs`.
- `tsconfig.mcp.json`: CommonJS compilation to `dist-mcp/` (the project is `"type": "module"`, `scripts/mcp-cjs-marker.mjs` writes the marker).

Architecture note: this reimplementation draws on the lesson from OpenTacticsEngine (expose the validator to the AI rather than black-box editors), without copying its code (GPL-3.0).
