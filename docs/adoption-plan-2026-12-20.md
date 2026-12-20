# Adoption Plan

> **Generated**: 2026-12-20
> **Project phase**: Production (inferred from 22 source files; no `project.stage` / `production/stage.txt` exists, so this is not authoritative)
> **Engine**: Not configured
> **Template version**: v1.0+ (framework 1.3.0)
> **Workflow tier**: minimal (audit scoped to `design/game-brief.md`, engine reference, project config)

Work through these steps in order. Check off each item as you complete it.
Re-run `/adopt` anytime to check remaining gaps.

## Audit coverage

| Area | Result |
|---|---|
| `design/game-brief.md` format check | **NOT ASSESSED** — the file does not exist, so the six-field check could not run. This is not a pass. |
| v1.0 migration check (2g) | Ran. Nothing to do (`project.yaml` exists, no legacy files, dry run: "Nothing to do"). |
| Engine reference (`docs/engine-reference/web/VERSION.md`) | Present. |
| Project config (2f) | Ran. Gaps below. |
| GDD / ADR / systems-index / story audits | **Skipped by design** at `workflow: minimal`. None of these artifacts exist. |
| TR registry, control manifest, sprint status, stage file, traceability | **Skipped by design** at `workflow: minimal`. `docs/architecture/tr-registry.yaml` exists but was not audited. |
| `docs/master/MASTER_*.md` (22 files) | **Not audited** — not a template artifact type, so there is no format to check against. |

Review mode resolves to `solo` — from `modes.rigor`, unless something pins it.
To change depth, change `modes.rigor`, or pin it on purpose with
`/project-settings --local modes.review_mode=<full|lean|solo>`.

---

## Step 1: Fix Blocking Gaps

None found. (Note: the brief's format check is NOT ASSESSED — see Step 2.)

---

## Step 2: Fix High-Priority Gaps

### 2.1 Engine not configured
`project.yaml` has no `engine` block, and `.claude/docs/technical-preferences.md`
still reads `[TO BE CONFIGURED]` for Engine, Language, Rendering, Physics and
Framework. Engine-aware skills have no configured engine to read.
Context from `CLAUDE.md`: Web — `public/game.html` plus global scripts in
`public/js/`; React/TypeScript in `src/` only embeds the game in an iframe.
**Fix**: `/setup-engine`
**Time**: 15 min
- [x] `engine.name` / `version` / `language` set in `project.yaml` (done 2026-12-20 via `/setup-engine`; `rendering` and `physics` deliberately not written — `package.json` is the record)

### 2.2 No game brief
`design/game-brief.md` does not exist. At `minimal` it is the design record, so
nothing records the core loop, features or build order. Its format check is
**NOT ASSESSED** until it exists.
**Fix**: `/brainstorm` or `/prototype` (or `/reverse-document` to write it from the existing game). Template: `.claude/docs/templates/game-brief.md`
**Time**: 30 min
- [ ] `design/game-brief.md` created
- [ ] Re-run `/adopt gdds` to assess the brief's six required fields

---

## Step 3: Bootstrap Infrastructure

Not on the minimal path — the brief's build order is the plan. Next:
`/create-stories` (or `/dev-story` once stories exist).

---

## Step 4: Medium-Priority Gaps

### 4.1 `naming.*` not configured
Neither `project.yaml` nor technical-preferences.md has naming conventions.
**Fix**: `/project-settings naming.<key>=<value>` or edit `project.yaml`
**Time**: 5 min
- [x] naming conventions set

### 4.2 `performance.*` not configured
No performance budgets in either source.
**Fix**: `/project-settings performance.<key>=<value>` or edit `project.yaml`
**Time**: 5 min
- [x] performance budgets set

---

## Step 5: Optional Improvements

### 5.1 Forbidden Patterns / Allowed Libraries empty
Both lists live only in technical-preferences.md and start empty by design.
**Time**: 5 min
- [ ] populate if the project has rules to enforce

---

## What to Expect from Existing Stories

No stories exist. If you add some later, template format checks auto-pass when
the newer fields are absent. Do not regenerate stories that are in progress or done.

---

## Re-run

Run `/adopt` again after completing Step 2 to verify all blocking and high gaps
are resolved. The new run will reflect the current state of the project.
