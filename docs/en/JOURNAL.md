# Decision log — founding conversation

> French version: [../JOURNAL.md](../JOURNAL.md)

History of decisions made with Squallgofsc between the first legal question and the asset production plan. Each entry summarizes the exchange and the retained decision; this document serves as proof of the clean-room method (design choices are reasoned here, never copied from any product).

## 1. Legal framework of an open-source clone

**Question**: can one create an open-source clone of a game or program without taking a single line of its code?

**Retained answers**:
- Copyright protects **code** and **assets**, not **game mechanics** (precedent: *Nintendo v. Kaga*, Tear Ring Saga, 2001 — mechanics similar to Fire Emblem were judged non-infringing).
- Limits: no registered trademarks, no copied names/characters, no decompilation, no protection circumvention (encryption, DRM).
- Method: **clean room** — study the product through its public documentation and lawful materials, then rewrite from scratch.

## 2. Study of SRPG Studio

Research done exclusively from public sources (official site, documentation, press):
- SRPG Studio: Japanese tactical RPG creation tool (SapphireSoft, April 2015, Windows, ~$25), JavaScript plugin system, `.srpgs` projects and encrypted `.dts` data archives. Used by Shouzou Kaga (creator of Fire Emblem) for Vestaria Saga.
- EULA: explicit prohibition on reusing the runtime or assets in another engine — hence the obligation to rewrite everything.

## 3. Audit of two existing projects

| Project | License | Lessons |
| --- | --- | --- |
| LT-Maker (onehundredpercent/Eternia) | MIT | project format as a JSON folder (`.ltproj`), rich event system, ~123k lines of Python |
| OpenTacticsEngine (legobutts/LegoMakerSix) | GPL-3.0 | strict JSON validation with helpful errors, web+Qt editors, MCP server, ~274k lines |

**Decision**: draw on the ideas (documented here), copy **no code** from either project.

## 4. Implementation scenarios

Three scenarios costed then compared:
- **A. Fork an existing project**: fast but inherits existing debt and technical identity.
- **B. Clean-room clone from scratch**: total autonomy, costly to start.
- **C. Hybrid A+B**: study existing projects as references, code TacticsForge from scratch.

**Final choice: hybrid A+B.**

## 5. Architecture and differentiation

- **Strict TypeScript + Vite, web-first** (differentiation: SRPG Studio is Windows-only), no runtime dependency, MIT license.
- **Project format = human-readable, git-friendly JSON folder** (as opposed to the opaque encrypted `.dts` archive), strict validation with helpful errors and "did you mean" suggestions.
- Strict separation: `core` (pure logic, no DOM) ← `render` ← applications; the same `core` will serve a future CLI validator and MCP server.

## 6. Repository setup and phases

- Repository: `Squallgofsc/tacticsforge`. Obstacles solved together: 403 on push (token), default branch (orphan `main` created then working branch rebased, finalized manually by Squallgofsc via Settings), replacement of the GitHub App installation with `gh` CLI access.
- Successive deliveries on PR #1:
  - **Phase 2**: core (validation, BFS grid, combat, phase engine, canvas rendering, "The Iron Valley" demo).
  - **CI**: GitHub Actions (typecheck + tests + build), then upgrade to `checkout@v5`/`setup-node@v5` (end of the Node 20 warning).
  - **Phase 3**: minimal web editor (terrains, classes, map painting, built-in play-testing, continuous validation, JSON export).
  - **Phase 4**: events and narration (triggers, commands, variables, conditions, dialogue boxes, event editor, project import).
  - **Phase 5**: items/armor/consumables with uses, skills, class promotion, JavaScript plugin API, standalone game export (`npm run build:game`), data-driven class colors.

## 7. AI-generated asset strategy

**Question**: create sprites and sounds with AI based on historical figures (Hundred Years War kings and knights) to avoid copyright problems.

**Retained conclusions**:
- Feasible: historical figures and period visual sources are in the public domain; never copy a protected **representation** (a game's design, a modern musical arrangement).
- Tools: open-weight models (Stable Diffusion + pixel art LoRA, Stable Audio Open, ACE-Step) — locally or via free Google Colab (T4 16 GB, models and outputs persisted on Drive, seeds logged).
- The full production reference (list, formats, sizes, priorities, 18-file MVP) is in [docs/en/ASSETS.md](ASSETS.md).
- Outcome update: AI generation did not reach sufficient quality for unit sprites; missing assets are covered by CC0 packs (see ASSETS.md). The AI option remains open for portraits and icons.

## Phase tracking

See [docs/en/ROADMAP.md](ROADMAP.md) for the current state.
