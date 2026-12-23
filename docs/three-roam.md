# Building Cloverhollow in 3D

Work from **`prototype/three-roam`**. Open **`/roam.html`** to play *The Lost
Lullaby*. The regular `/` still opens the PixiJS game. The prototype has its
own world, quest and controls. It never reads or writes campaign saves.

**Start with the [3D work queue and owner decisions](plan.md#3d-refactor-handoff).**
For campaign work use **`/story.html`** and the [scene workshop](scene-workshop.md).
The encounter instructions below apply only to the standalone sandbox. Keep one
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
jumps, F interacts and H hides the main HUD. Outside combat, R resets
position without clearing progress. Reload to restart the quest.

1. Approach the crowned frog and press F. Go around the fountain and
   follow the arrow north across [Clover Crossing](../art/review/three-roam-bridge.jpg).
2. Ring Rose (pink, west), Sun (yellow, east), then Sky (blue, northwest).
   A wrong bell clears only the song. Check the active rings on the shrines.
3. Approach the raccoon near the treehouse and press F. Hold J to repeat
   primary attacks as you move. Jump over the expanding ring. Charge builds
   passively and faster on hits. Tap K to spend a full segment on a special.
   Bank up to two segments. Fill the raccoon's calm meter to finish.
4. Return to the frog and claim the Star Gem. The HUD confirms completion.
   The reward lasts only for this session.

For a short loop, open [battle practice](http://127.0.0.1:5198/roam.html?battle)
and press F. Reload this URL for another attempt. Test one round with only J,
then another with repeated specials. Compare the time to calm, how early the
ring warning reads, and whether you can see the landing area while moving.

## Where to work

| Task | Files and responsibilities |
| --- | --- |
| Campaign slice | `story.html`, `story.js`, `story-core.js`, `story-world.js`, `house-world.js` and `campaign-math.js` load the real core, map the real rooms and plaza and drive HUD and transitions. |
| Camera, controls, movement | `roam.js` owns scene, input, follower and camera. `physics.js` handles character motion and collision. `roam.html` owns HUD markup and styles. |
| Character art | `party.js` builds articulated Fae and Maddie, including joint animations and foot shadows. |
| Environment | `paint.js` makes textures and seeded variations. `village.js` provides the shared prop kit and plaza. `meadow.js` builds the crossing and park. |
| Interactive art | `fountain.js` animates the fountain and petals. `chimes.js` owns the bell models, feedback and raccoon. `combat-fx.js` renders pooled notes, rings and sparkles without changing battle state. |
| Quest and combat | `quest.js` handles quest transitions, `combat.js` simulates battle state and `physics.js` moves characters. `adventure.js` connects them to prompts, HUD and sound. |
| Tests | `quest.test.mjs`, `physics.test.mjs` and `combat.test.mjs` cover pure rules. `roam-check.mjs` drives a browser through the route and captures screenshots. |

## Real campaign slice (`/story.html`)

The standalone `/roam.html` quest proves the feel. **`/story.html` is where the
real game refactor starts.** By default it boots a real new game in Fae's
bedroom via `createState(world, fixtures['new-game'])` and steps the shipped
core at 60 Hz for movement, collision, Ink dialogue, wayfinder objectives and
area transitions. `?checkpoint=fountain-frog` loads the validated QA plaza save
for the later route. The page never writes a save slot.

- **Real coordinates:** every area uses the same 38 pixels per world unit
  mapping in `campaign-math.js`: `mapPoint`, `unmapPoint`, camera-relative
  `moveInput` and the waypoint `arrowAngle` helper. Keep this contract when
  adding an area and derive visible solids from the real area data.
- **Campaign layer:** `story-core.js` wraps the TypeScript core without copying
  rules. `loadStory(checkpointId)` returns the validated starting state,
  `stepStory()` calls the real `step(..., {textSpeed: 'instant'})`, `snapshot()`
  formats the HUD and `window.__storyStats`, and `npcsIn()` exposes live NPC
  points. Add view fields, not duplicate movement or story logic. `story.js`
  builds a Three.js stage per supported area lazily and switches scenes when
  the core changes area. `story-world.js` draws the real Town Plaza from real
  area data; `house-world.js` draws the real bedroom and kitchen from their
  area coordinates in soft rounded 3D on the real walkable floor polygons,
  with approximate furniture placement, low edge trim, one north back
  wall and no view-blocking side walls. `story.html` holds the paper HUD.
- **Controls:** WASD/arrows move in the real core; F interacts/advances dialogue
  and chooses the highlighted option; W/S change choices; Space is a visual
  jump that does not alter core state; Q/E orbit outdoors (interiors keep a
  fixed camera with only a tall back wall, so nothing blocks Fae), C toggles
  the high view, R restores the checkpoint, H hides HUD. Objective text and
  arrow come from real `resolveWayfinder`; verbs/names come from real
  `targetInteractable`.
- **Opening route covered:** wake in Fae's bedroom → look out the window (real
  Ink lines plus a choice) → hall door → kitchen → talk to Mom for breakfast →
  front door → Town Plaza → follow the waypoint into the Fountain Frog. The
  real battle panel uses the core's commands and outcomes (W/S choose, F
  confirm; click also chooses) with gentle timing. After the frog is calm the
  objective updates to School Hallway and the route continues toward school.
  R restores the checkpoint. Thirty-one playable scenes cover the Cloverhollow
  town and school wing, the Arcade and nearby interiors, Meadow Park, the
  lanes, bay, pass, trail and woods. An unsupported transition still shows the
  next-area card.
- **Preview later scenes:** `/story.html?checkpoint=<id>` opens a validated
  read-only QA save: `fountain-frog`, `tree-house`, `east-hall`, `classroom`,
  `gym`, `music`, `arcade`, `clubhouse`, `field`, `bay`, `pass`, `trail`,
  `woods`, `hills`. Unknown IDs fall back to a new game. See
  [the scene workshop](scene-workshop.md) for the builders and the offline
  `bun workshop.mjs` reference catalog.
- **Verify:** `node --test campaign.test.mjs` checks coordinate, orbit and arrow
  math. With the dev server running, `node story-check.mjs` uses real keys to
  jump, change camera, reset, read the window, cross into the kitchen, talk to
  Mom, reach the plaza, enter and win the real Fountain Frog battle. The
  extended route checks the school entry; `node world-check.mjs` loads all QA
  checkpoints, tests movement keys and school transitions, and writes scene
  screenshots under `art/scratch/scene-*.jpg`. `STORY_NO_RENDER=1` and
  `WORLD_NO_RENDER=1` run those checks with the full core, HUD and transition
  loop while skipping WebGL draws, useful on busy hosts or software renderers;
  adding `&no-render` to a URL does the same for a manual session.
  When adding real props, colliders or rooms, render them from real
  coordinates and verify with the same scripts.

## Physics and live combat

- **Movement:** `physics.js` is a lightweight kinematic controller with no external physics dependency. `createWorld({blocks})` takes `[x,z,radius]` circles and union bounds for the plaza, bridge and park. `createBody()` and `resetBody()` place an actor at ground level. `stepBody(world,body,dt,{moveX,moveZ,sprint,jump})` sweeps horizontal movement in small steps and runs gravity at a fixed 120 Hz with a capped frame delta. It returns the same body with `grounded`, `justJumped`, `justLanded`, `movedX` and `movedZ`. Jump is edge-triggered and never double-jumps. New terrain needs bounds and collision entries for both Fae and Maddie; update both. Keep moving NPCs on this module instead of adding an ad-hoc second controller.
- **Battle rules:** `combat.js` is pure. `stepCombat(state,dt,{x,y,z},{primary,special})` returns a fresh state, presentation events and `outcome: null | 'victory' | 'withdraw'`. Hold J for primary notes forever; it never requires charge. K is edge-triggered, spends one of two banked segments and begins Star Chorus. Passive charge and hit charge refill the meter. The raccoon telegraphs a ground pulse; jumping above the clear height or stepping out avoids it. A hit costs a little calm, not the battle. Leaving the arena withdraws back to `meet`. `combatView(state)` gives flat HUD and inspect fields, and constants at the top of the file own balance. Tune constants, not duplicate numbers in the HUD or tests.
- **Presentation:** `adventure.js` passes live input and position to `stepCombat`, maps returned events to `combat-fx.js`, sound, prompts and the `#battle` HUD. The battle uses `phase: 'calm'`. Keep the general footer hidden with `.in-fight` so the bottom panel cannot cover the party. During `calm`, the camera pulls back and lowers its aim to leave room for the full warning ring; on short landscape screens the battle header is omitted and reach increases. `?battle` also offsets Fae from the raccoon so both read clearly. New actions belong in the HUD and input path, not in copy-only overlays. `H` hides all primary HUD, and `R` must remain ignored during `calm`.
- **Preview a change fast:** `/roam.html?battle` starts at the raccoon with all bells rung. Press F, hold J, bank a segment and press K. For the full route run the browser check. These are prototype rules and do not replace the campaign's existing calm-down battle design.
- **Extend the loop carefully:** test new combat rules in `combat.test.mjs` and jump/collision changes in `physics.test.mjs`. Keep primary, charge, special, incoming threat and retry consequences separate. Check that a primary-only run can still win, that specials cannot be held to spend twice, and that a missed dodge is recoverable. Before porting to shipped encounters, reconcile real campaign actions, rewards and state rather than hard-coding them into the raccoon encounter.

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
   extend the bounds in `physics.js` for both actors. Check the approach and return journey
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
- Check foreground lamp clipping and keep the combat HUD clear of Fae,
  Maddie, the raccoon and the expanding ring in both camera views.

## Verify and hand off

With the server running, use a second terminal in the same worktree:

```sh
node --test quest.test.mjs physics.test.mjs combat.test.mjs
# First run only, if Chromium is missing:
bunx playwright install chromium
node roam-check.mjs http://127.0.0.1:5198
git diff --check
git status --short --branch
```

The browser run should end at `phase: done` with all three notes. Inspect
`art/scratch/quest-*.jpg` and look for browser errors. The script uses real
key presses at 720×405 so software WebGL stays responsive; inspect larger
views separately. Keep selected, reviewed JPEGs under new names in
`art/review/`. Do not overwrite existing references. `/roam.html?inspect`
exposes `window.roamStats` for diagnosis, including `y`, `grounded`, `phase`,
`charge`, `calm`, `shots`, `specials`, `hitsTaken`, `attackPose` and
`specialPose`. A sampled battle view at 1100×680 used 104 calls and
434k triangles.
Compare the same view before and after. Counts do not establish frame rate or
phone readiness.

The prototype checks supplement the [repository gates](../AGENTS.md). They do
not certify the PixiJS game, iOS, or release packaging. Before expanding to
the full campaign, test one real area backed by existing game state, touch
input and performance on a target phone. Do not build a second save system.

### Sandbox assignment (for campaign scenes use the [workshop](scene-workshop.md))

> Work in **[worktree]** on **[task branch]** based on `prototype/three-roam`.
> Read `spec.md`, `AGENTS.md` and `docs/three-roam.md`. Play the baseline on
> port **[port]**. Implement **[one player-visible change]** in **[owned files]**.
> Success means **[observable result and recovery case]**. Coordinate shared
> file changes with **[integrator]**. Run the quest and browser tests, inspect
> both cameras, and report the commit, test results, screenshot paths and any
> known issues. Do not push or merge into `main`.
