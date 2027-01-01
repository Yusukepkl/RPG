# VM Test Memory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep VM-heavy gameplay test suites below the process memory limit by allowing discarded VM contexts to be reclaimed between cases.

**Architecture:** Replace immediate execution in the affected script test harnesses with a shared sequential runner. The runner awaits each case, yields one event-loop turn, and invokes exposed GC when available; gameplay code and assertions remain unchanged.

**Tech Stack:** Node.js ESM, `node:vm`, existing `.mjs` test scripts.

**Spec:** The user request to resolve the failing Bloco 2 validation run, preserving routes and gameplay logic.

## Global Constraints

- Do not change gameplay logic or public routes.
- Keep each test case's assertions and order unchanged.
- Preserve existing test filters, output labels, and failure exit behavior.

## Review Focus

- Cases must remain sequential and isolated; regression test confirms an earlier sandbox is collectible before the next case.
- Existing environment filters must still select the same tests; each affected filtered suite is run.
- A failing async test must still affect the suite exit code; the runner awaits callbacks and returns a failing status.
- Empty filters must preserve each suite's existing zero-test behavior.
- Large test cases that boot multiple contexts internally must still fit; focused affected suites run before the full suite.

---

### Task 1: Add a sequential test-case runner

**Files:**
- Create: `scripts/lib/sequential-test-runner.mjs`
- Create: `scripts/test-sequential-vm-contexts.mjs`

**Interfaces:**
- Produces `createSequentialTestRunner({ filters, stackLines })`, returning `{ t, finish }`.
- `t(name, fn)` registers matching test cases; `finish()` awaits them in order, yields an event-loop turn between cases, optionally collects garbage, and returns `{ passed, total }` so each suite retains its exact summary and exit behavior.

- [ ] Write a regression test that registers one case which drops a VM sandbox and a following case which requires the prior sandbox's `WeakRef` to be cleared after runner cleanup.
- [ ] Run the regression test and confirm it fails because the runner module is not implemented.
- [ ] Implement the minimal runner contract and run the regression test again.

### Task 2: Apply runner to the previously failing VM suites

**Files:**
- Modify: `scripts/test-arc1.mjs`
- Modify: `scripts/test-arcos-sem-trilho.mjs`
- Modify: `scripts/test-arcs-2-5.mjs`
- Modify: `scripts/test-culturas.mjs`
- Modify: `scripts/test-ideias-jogo-anterior.mjs`
- Modify: `scripts/test-poder-por-cultura.mjs`
- Modify: `scripts/test-raca-e-elementos.mjs`
- Modify: `scripts/test-ranks.mjs`
- Modify: `scripts/test-ritmo-final.mjs`
- Modify: `scripts/test-ritmo.mjs`
- Modify: `scripts/run-all-tests.mjs`
- Modify: `scripts/update-engine.mjs`

**Interfaces:**
- Consume `createSequentialTestRunner` from Task 1.

- [ ] Replace immediate test execution with runner registration in each affected suite; retain all case bodies and filters.
- [ ] Remove temporary VM-GC diagnostics and the ineffective GC-at-boot workaround.
- [ ] Give only `test-raca-e-elementos.mjs` a 20-minute suite timeout, preserving 10 minutes for other suites.
- [ ] Run each previously failing suite and filtered cases, then run `npm test`.
- [ ] Run `npx tsc --noEmit`, `npx vite build`, and inspect `git diff --stat`.
