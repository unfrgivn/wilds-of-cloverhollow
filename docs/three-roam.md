# Building Cloverhollow in 3D

Work from **`prototype/three-roam`**. Open **`/roam.html`** to play *The Lost
Lullaby*. The regular `/` still opens the PixiJS game. The prototype has its
own world, quest and controls. It never reads or writes campaign saves.

**Start with the [3D work queue and owner decisions](plan.md#3d-refactor-handoff).**
The next assignment is navigation on this route, not another map. Keep one
automatic next step, a reachable waypoint and an in-range prompt. Reserve
Maddie's extra hints for players who ask. The prototype demonstrates the
guide, but does not implement a separate on-demand hint feature.

![Fae and Maddie at Fountain Plaza](../art/review/three-roam-party.jpg)

## Start here

Read [the spec](../spec.md) first, then [the repository rules](../AGENTS.md),
[the plan](plan.md) and [the style bible](art/style-bible.md). This branch is
an experiment, not approval to replace the shipping renderer. Keep work off
`main` and leave the original entry point, saves and owner art alone.

If you have the original checkout, the existing prototype is in
`.worktrees/three-roam`. Give each parallel agent its own worktree and port.
For example, run this from the **main repository root** for a camera task:

```sh
git worktree add -b roam/camera .worktrees/roam-camera prototype/three-roam
cd .worktrees/roam-camera
```

In a separate clone, the owner must publish the branch first. Then run
`git fetch origin` and use `origin/prototype/three-roam` as the starting ref
in the command above. Review task branches against `prototype/three-roam`.
One integrator should handle shared files and run the full route after merges.

Run from your assigned worktree with Bun, Node and a WebGL-capable browser:

```sh
git status --short --branch
bun install --frozen-lockfile
bun run dev --host 127.0.0.1 --port 5198
```

Open [the playtest](http://127.0.0.1:5198/roam.html). If 5198 is busy, choose
another port and substitute it in both the URL and the browser test. The
standard production build does not package this prototype as a release page.

## Play the baseline before changing it

Move with WASD or arrows. Shift runs, Q/E orbit, C switches views, Space
interacts and H hides the main HUD. R returns to the plaza without clearing
progress outside the timing challenge. Reload to restart the quest.

1. Approach the crowned frog and press Space. Go around the fountain and
   follow the arrow north across [Clover Crossing](../art/review/three-roam-bridge.jpg).
2. Ring Rose (pink, west), Sun (yellow, east), then Sky (blue, northwest).
   A wrong bell clears only the song. Check the active rings on the shrines.
3. Approach the raccoon near the treehouse. Start the [timing challenge](../art/review/three-roam-raccoon.jpg).
   Press Space in green three times. A miss preserves previous hits.
4. Return to the frog and claim the Star Gem. The HUD confirms completion.
   The reward lasts only for this session.

## Where to work

| Task | Files and responsibilities |
| --- | --- |
| Camera, controls, movement | `roam.js` owns the scene, frame loop, bounds, collision, follower and camera. `roam.html` owns HUD markup and styles. |
| Character art | `party.js` builds articulated Fae and Maddie, including joint animations and foot shadows. |
| Environment | `paint.js` makes textures and seeded variations. `village.js` provides the shared prop kit and plaza. `meadow.js` builds the crossing and park. |
| Interactive art | `fountain.js` animates the fountain and petals. `chimes.js` owns the bell models, feedback and raccoon. |
| Quest | `quest.js` transforms state in response to events. `adventure.js` owns interaction distance, prompts, direction, sound and timing. |
| Tests | `quest.test.mjs` checks transitions. `roam-check.mjs` drives a browser through the route and captures screenshots. |

## Build one new encounter

1. **Define the rule first.** Specify the interaction, visible response, retry
   cost and reward. Test the event in `quest.test.mjs` before changing
   `advance(state, event)`. Keep that function free of DOM, timers and rendering.
   Preserve the existing `talk → bells → meet → calm → home → done` route.
2. **Place the encounter.** Ground is Y=0, north is negative Z at the default
   camera angle. The fountain is at (0, 0), the bridge runs from Z=-17 to -25,
   and the park is centered near (0, -36). Share one position between the
   model, prompt and collider. Existing bell coordinates are duplicated in
   `chimes.js` and `adventure.js`; change both together if moving a bell.
3. **Build the scenery.** Follow `meadow.js`. Set `kit.place(x,z,yaw)`, add
   local shapes with `kit.add`, then restore `kit.place(0,0)`. Register static
   geometry before the single `kit.finish()` in `roam.js`. Keep moving parts
   separate and return an update function for the existing animation loop.
4. **Make it reachable.** Add solid footprints as `[x,z,radius]` to `blocks`.
   Make interaction range larger than the collision radius. For new terrain,
   extend `constrain()` for both actors. Check the approach and return journey
   at a sprint, including diagonals, bridge edges and different camera angles.
5. **Connect feedback.** `adventure.js` selects the target and dispatches the
   event. Let the model react to state, as the bells do. Use a label or shape
   alongside color and sound. Keep the objective readable during retries.
6. **Prove it works.** Add keyboard coverage for success and recovery. Capture
   the closest camera view, the overhead view and the return route. Document
   changes to behavior or interfaces in `spec.md` in the same commit.

## Match the look and movement

- The [first polish](../art/review/three-roam-character-comparison.jpg) kept
  the compact proportions. Use the **top row** of the [second comparison](../art/review/three-roam-characters-v2.jpg)
  as the reference, not the taller bottom row. Polish connected silhouettes
  and surface detail rather than increasing height or shrinking heads.
- Keep the party in 3D. Fae's star clip, purple hoodie, rainbow socks and
  backpack should read from several angles. Preserve Maddie's tabby stripes,
  cream tail tip and blue collar. Use the existing models for scale.
- `party.js` sculpts in centimeters and scales the body by 0.01. Keep the root
  at the feet and face +Z at rest. `draw(dx,dz,t,dt)` takes resolved movement
  per frame and times in seconds. Animate stride from displacement, not keys.
- Match the warm painted paving, soft foliage edges, rounded shapes and small
  color accents in the review images. Use contact shadows. The sun shadow map
  is cached, so check moving objects for stale shadows.
- Watch the foreground lamp near the starting camera and the timing bar over
  Maddie. Both showed clipping or overlap in the first review.

## Verify and hand off

With the server running, use a second terminal in the same worktree:

```sh
node --test quest.test.mjs
# First run only, if Chromium is missing:
bunx playwright install chromium
node roam-check.mjs http://127.0.0.1:5198
git diff --check
git status --short --branch
```

The browser run should end at `phase: done`, `notes: 3`, `hits: 3`. Inspect
`art/scratch/quest-*.jpg` and look for browser errors. Keep selected, reviewed
JPEGs under new names in `art/review/`. Do not overwrite existing references.
`/roam.html?inspect` exposes `window.roamStats` for diagnosis. At 960×540 the
opening view sampled 284 calls and 458,006 triangles. Compare the same view
before and after. These counts do not establish frame rate or mobile readiness.

The prototype checks supplement the [repository gates](../AGENTS.md). They do
not certify the PixiJS game, iOS, or release packaging. Before expanding to
the full campaign, test one real area backed by existing game state, touch
input and performance on a target phone. Do not build a second save system.

### Copy this assignment to an agent

> Work in **[worktree]** on **[task branch]** based on `prototype/three-roam`.
> Read `spec.md`, `AGENTS.md` and `docs/three-roam.md`. Play the baseline on
> port **[port]**. Implement **[one player-visible change]** in **[owned files]**.
> Success means **[observable result and recovery case]**. Coordinate shared
> file changes with **[integrator]**. Run the quest and browser tests, inspect
> both cameras, and report the commit, test results, screenshot paths and any
> known issues. Do not push or merge into `main`.
