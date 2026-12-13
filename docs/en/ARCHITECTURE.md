# Architecture

> French version: [../ARCHITECTURE.md](../ARCHITECTURE.md)

## Target (v1)

```
apps/
  editor/       project editor (web or Tauri)          — phase 3
  runtime/      application that plays a project       — the current src/ is its core
packages/
  core/         pure rules: format, validation, grid, combat, engine (zero DOM dependency)
  render/       canvas rendering; future: WebGL, multiple backends
games/
  demo/         sample project, used as a test fixture
docs/
  PROJECT_FORMAT.md   format specification (contract between editor and runtime)
```

Dependency rule: `core` depends on nothing; `render` depends on `core`; applications depend on both. The same `core` will serve the runtime, the editor, future tools (CLI validator, import/export) and a possible AI-assisted editing MCP server.

## Current decisions

| Decision | Rationale |
| --- | --- |
| TypeScript, web-first runtime | SRPG Studio is Windows-only: browser distribution is differentiator #1; Tauri/Electron will extend to desktop without duplicating code |
| Strict JSON with helpful errors | lesson from OpenTacticsEngine (public docs), reimplemented without copying its code (GPL-3.0) |
| Event system as data, not code | lesson common to LT-Maker and OTE: it is the module that decides the editor's longevity (phase 4) |
| No binary assets in the core | the demo project renders with colors; sprites arrive behind a resource interface |
| Game state cloned on load | project files stay immutable during play; saves (v1) will serialize the state, not the files |

## What the audit ruled out

- **Reusing LT-Maker's code (MIT)**: compatible license, but Python/pygame requires a heavy redistributable and a dated UI; we keep our repository's MIT for fully free use.
- **Copying OpenTacticsEngine's code**: GPL-3.0 is contaminating; only its public documentation served as a teaching source, following the clean-room method.
