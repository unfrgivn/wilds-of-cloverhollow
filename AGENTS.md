# AGENTS.md

This repo is built by autonomous agents. Read `spec.md` first; it is the single
source of truth. Work comes from `docs/plan.md`.

**3D main branch:** `main` is the Three.js campaign, and `/` opens it. The
world is drawn as wool (`docs/three-roam.md`). Two older looks are archived, not
to be merged back: `archive/cartoon-3d-final` and `archive/pixi-2d-final`. Work locally unless
asked to push. For scenes, cast and encounters run `bun tools/workshop/workshop.mjs` and
follow the [workshop checklist](docs/scene-workshop.md). Keep generated pages
in scratch.

## Rules
1. `spec.md` wins. A change to behavior, interfaces, file formats, or decisions
   updates `spec.md` in the same commit.
2. Work one milestone at a time. One commit per milestone:
   `feat: <Title> (Milestone <N>)`. Push to `main` after the gates pass. If an
   HTTPS push cannot find credentials, push with
   `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin main`.
3. Do not stop to ask about implementation details. Make reasonable
   assumptions and record them in the milestone notes. These need the owner:
   a dependency not listed in spec section 2, paid generation beyond the
   milestone's needs, store or account actions, and deleting owner content
   (`NOTES.md`, `docs/art/concepts/`).
4. Keep diffs small. Build nothing from spec section 13 ("Out of scope").
5. Functional core, imperative shell: `src/core` stays pure (no DOM, Three.js,
   timers, `Date`, `Math.random`, or I/O).
6. TypeScript is `strict`. No `any`. Avoid `as` casts; model real shapes and
   narrow with type guards.
7. No mock-based tests. Use core unit tests, headless sim scripts, and
   Playwright e2e tests against the real game.
8. No breadcrumbs. Delete moved or dead code outright.

## Evidence for every gameplay milestone
- A core unit test for new rules.
- A headless sim script when state changes over time.
- A Playwright e2e test that uses real key presses.
- A screenshot the agent has actually viewed. Update visual baselines only
  after viewing the new image.

## Gates (run and report actual output)
- `just check`: typecheck, unit tests, headless sim.
- `just e2e`: Playwright end-to-end tests.
- `just render`: only the specs that draw. CI has no GPU and skips them, so run them
  here before pushing anything that changes how the game looks (`just e2e` includes them).
- `just build`: production build; fails if the dev hook leaks into it.
- `just ios-sim`: from Milestone 4, for milestones touching iOS.

Run the gates in full once, before the milestone's commit. While working, run
only what the change touches: one spec on Chromium
(`just e2e bay.spec --project=chromium`), one test file
(`just unit tests/unit/bay.test.ts`), or the last run's failures
(`just e2e --last-failed`). Don't rerun a full gate to check a one-spec fix.

- Match the check to the change. Docs or a comment: nothing. A test file: that test.
  One module: its unit tests and the one or two specs that use it. CSS or layout: the
  spec for that screen, on one browser.
- When several branches land together, run the full gates once, on the combined result.
  An agent on one of those branches runs only its own specs and says which.
- Don't repeat a gate someone already passed on the same commit; read their output.
- Repeat a test many times only to chase a flake, and only that test at that size.
- Load timings: one before and one after, not on every edit.

## Agent tooling
- Chrome DevTools MCP (project `opencode.json`) opens an isolated Chrome at
  1280x720. Drive the game with real key presses and the `window.__cloverhollow`
  hook (spec section 11); take screenshots to see it.
- MobileBuildMCP builds, runs, taps, and screenshots the iOS Simulator.
- Xcode MCP (`xcrun mcpbridge`) only works while Xcode has the iOS project
  open; it is disabled in `opencode.json` until needed.
- Never open an image with `read`. In OpenCode 2.0.32 it reaches the model as
  base64 text it can't see, about 350k tokens for a 300 KB JPEG, so two or
  three reads fill the context and the session can no longer compact. Look
  with the `vision` tool instead (through `execute` if it isn't listed
  directly): a tight crop, as a JPEG at most 1400 px on its long side, and a
  specific question. Call characters game sprites (a prompt describing a girl
  was blocked). Its model misreads dense overlays and grids, so check its
  answers against numbers before acting on them.

## Art
- Style source: `docs/art/concepts/`. Rules: spec section 12 and
  `docs/art/style-bible.md`.
- Every kept generated asset has a recipe in `art/recipes/`. Runtime assets go
  in `public/assets/`. Scratch output goes in `art/scratch/` (gitignored).
- Review images go in `art/review/` and are committed with the work they
  review: they're often one-offs, and an uncommitted folder of them was lost
  once. Write them as JPEG (quality about 90, a few MB at most). Never delete
  one, even after it's approved; the review queue's history points at them.
- Never overwrite owner-approved art without a new recipe.
- Before making or generating media, search the open sources in
  `docs/media-sources.md` (Openverse: CC0 Freesound sound effects).
- Never alter artwork to satisfy a metric: no added noise or dither, no
  warping, no re-registering or resizing single frames. Fix the source or
  regenerate. If a metric is wrong for an asset, change the metric with
  evidence and say so in your report.
- Pick a chroma key colour the subject doesn't use (magenta for green
  characters). Despill only the band along the alpha edge, never the interior.

## Working trees
- Work only in the tree you were assigned (the main tree or a worktree under
  `.worktrees/`). Before reporting, run `git status --short` in the main tree
  and in your worktree, and account for every change you made.
