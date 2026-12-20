# Technical Preferences

<!-- project.yaml at the repo root is the machine-readable source of truth for
     engine, specialists, naming, performance, platform, and testing.framework.
     This file is the human-readable LEGACY FALLBACK: agents and skills resolve
     each key from project.yaml first and fall back here only when the
     project.yaml key is absent. /setup-engine dual-writes both.
     Forbidden patterns and allowed libraries are NOT migrated — they live only
     in this file. Populated by /setup-engine; updated as decisions are made. -->

## Engine & Language

- **Engine**: Web (Vite 8.3.0)
- **Language**: TypeScript (React wrapper, `server.ts`); the game itself is JavaScript in `public/js/`
- **Rendering**: Not recorded — `package.json` is the record of what the game uses
- **Physics**: Not recorded — `package.json` is the record of what the game uses

## Input & Platform

<!-- Written by /setup-engine. Read by /ux-design, /ux-review, /test-setup, /team-ui, and /dev-story -->
<!-- to scope interaction specs, test helpers, and implementation to the correct input methods. -->

- **Target Platforms**: Web
- **Input Methods**: Touch (primary)
- **Primary Input**: Touch
- **Gamepad Support**: Partial
- **Touch Support**: Partial
- **Platform Notes**: Mobile and desktop browsers. Genre not yet established (no brief): revisit Primary Input with /project-settings once `design/game-brief.md` exists.

## Naming Conventions

- **Classes**: PascalCase (types and interfaces too)
- **Variables**: camelCase (functions too)
- **Signals/Events**: handlers `on<Event>`
- **Files**: kebab-case in `public/js/` (numbered prefix, e.g. `04-core-engines.js`); `src/` uses camelCase modules (`narrativeService.ts`) and PascalCase React components (`App.tsx`)
- **Scenes/Prefabs**: N/A (web)
- **Constants**: SCREAMING_SNAKE

## Performance Budgets

- **Target Framerate**: 60 fps
- **Frame Budget**: 16.6 ms
- **Draw Calls**: 500 draw operations per frame (starting default, tunable; not a sourced limit)
- **Memory Ceiling**: [TO BE CONFIGURED]

## Testing

- **Framework**: Node's built-in `node:test` (2 test files in `src/server/`); no `test` script exists yet, so test checks read NOT ASSESSED
- **Minimum Coverage**: [TO BE CONFIGURED]
- **Required Tests**: Balance formulas, gameplay systems, networking (if applicable)

## Forbidden Patterns

<!-- Add patterns that should never appear in this project's codebase -->
- [None configured yet — add as architectural decisions are made]

## Allowed Libraries / Addons

<!-- Add approved third-party dependencies here -->
- [None configured yet — add as dependencies are approved]

## Architecture Decisions Log

<!-- Quick reference linking to full ADRs in docs/architecture/ -->
- [No ADRs yet — use /architecture-decision to create one]

## Engine Specialists

<!-- Written by /setup-engine when engine is configured. -->
<!-- Read by /code-review, /architecture-decision, /architecture-review, and team skills -->
<!-- to know which specialist to spawn for engine-specific validation. -->

- **Primary**: none — Web has no engine specialist agent
- **Language/Code Specialist**: lead-programmer
- **Shader Specialist**: lead-programmer
- **UI Specialist**: lead-programmer
- **Additional Specialists**: none
- **Routing Notes**: Engine work and API checks go to `lead-programmer` against `docs/engine-reference/web/`.

### File Extension Routing

<!-- Skills use this table to select the right specialist per file type. -->
<!-- If a row says [TO BE CONFIGURED], fall back to Primary for that file type. -->

| File Extension / Type | Specialist to Spawn |
|-----------------------|---------------------|
| Game code (primary language) | lead-programmer |
| Shader / material files | lead-programmer |
| UI / screen files | lead-programmer |
| Scene / prefab / level files | lead-programmer |
| Native extension / plugin files | lead-programmer |
| General architecture review | Primary |
