## Expanded campaign world and opening battle bridge (2026-12-23)

- Added shared `scene-kit.js` (authored floor polygons, low trim, wall/door
  openings, compact 3D people, instanced flowers/bushes/trees/pines and painted
  trail ribbons) plus `school-world.js` (school, classroom, east-hall, gym,
  music, art-room), `town-indoor.js` (arcade, clubhouse, cafe, market, parlor,
  milo-house, rosie-cottage, sue-cottage, jordan-cabin, lodge) and
  `nature-world.js` (park, lane, crossing, playground, field, hills, bay, pass,
  trail, woods, greenhouse, sanctuary). That brings the prototype to 31 built
  scenes, all driven by real walkable polygons, prop footprints and NPC points.
- Added the real-core battle panel to `/story.html`: W/S or click chooses real
  campaign commands, F confirms; uses `gentleTiming`, tracks calm, shows real
  messages and returns the real outcome. `story-check.mjs` now fights the
  Fountain Frog with keyboard commands and follows the real objective into
  School Hallway.
- Fixed workshop findings in interiors: removed the white barrier-like trim,
  flushed the floor base, nudged overlapping NPCs away from spawns, lowered
  clipped gym/classroom signs, opened the music instrument shelf so instruments
  read, grounded the arcade cabinets, replaced broken clubhouse rails and
  clarified the classroom doorway, added bedroom/kitchen exit dressing, quieted rugs
  and shortened plaza awnings. Outdoor scenes gained horizon tree belts,
  watercolor canopies, visible trails, smaller bay umbrellas and spawn-safe
  edge planting; repeated flora now uses instanced draw calls (park dropped from
  1,799 to 727 meshes in the headless build smoke).
- Validation in this environment: `bun build story.js` bundled 511 modules;
  `bun art/scratch/scene-smoke.mjs` built all 28 new builders with no non-finite
  transforms; `node --test campaign.test.mjs` passed 3/3. The command
  `STORY_NO_RENDER=1 node story-check.mjs` passed the real-key opening route
  through the Fountain Frog battle (`frog-soothed`) into `school-arrival`; the
  command `WORLD_NO_RENDER=1 node world-check.mjs` passed all 14 QA checkpoints,
  movement keys and school transitions. The earlier real-render
  `node world-check.mjs` run also passed its checkpoints/transitions. The host
  load average was 130–230 during the
  final pass, so real WebGL screenshot regeneration after the last polish edits
  is pending; review those new frames before treating them as visual baselines.

## House styling and plaza lushness follow-up (2026-12-22)

- Replaced the flat painted house rooms with fully 3D cozy interiors: rounded
  furniture, generated wood/tile floor washes, low border trim, a single back
  wall (never between camera and Fae), warm lamps and pastel palette matching
  the watercolor world. Interiors lock camera orbit; C still changes height.
- Dressed the real Town Plaza with midground blossom/green trees, flower
  banks, fallen petals, lamp posts and north bunting, restoring the lush look
  of the original playtest while keeping real collider/prop coordinates.
- `node story-check.mjs` passed the full house route again after both passes.
- Reviewed `art/review/three-roam-house-bedroom-v2.jpg`,
  `three-roam-house-kitchen-v2.jpg` and `three-roam-plaza-lush.jpg`: bedroom
  and kitchen read as clean cozy 3D with no blocking/transparent walls; plaza
  reads lush and cozy with minor foliage/sign overlap and foreground awning
  crowding from the front-door angle.

## House tightness pass (2026-12-22)

Rebuilt both interiors on the real `walkable` floor polygons with low edge
wainscot only, a single north back wall, and no tall side walls. Furniture
placement approximates prop footprints. The south dining chair extends past
the footprint and the fridge has no separate prop. The camera pulls back to keep the
floor, paths and objects together. Kitchen tile gaps were filled with warm
soft grout. `node story-check.mjs` passed the full house route after the pass.

Reviewed `art/review/three-roam-house-bedroom-v3.jpg` and
`three-roam-house-kitchen-v3.jpg`: clear paths, grounded objects, rope-edge
trim and pastel lighting read tighter; some tall back-wall items can still
kiss the top edge in narrow views. `three-roam-plaza-arrival-v2.jpg` keeps
the lush plaza dressing.

## Real campaign slice — Fae's house to Fountain Frog (2026-12-22)

`/story.html` loads the real browser content and `new-game` fixture through
`createState`, steps the real core at 60 Hz with real keyboard input and renders
real bedroom, kitchen and Town Plaza data at 38 px/world unit. `house-world.js`
builds Fae's bedroom and kitchen; `story-world.js` builds the real plaza from
the area's props, blockers, NPCs and signs. `campaign-math.js` owns the pure
coordinate/orbit/arrow transforms.

- `node --test campaign.test.mjs` passed (3 tests: mapping round trip, orbit
  input, waypoint arrows).
- `node story-check.mjs` passed with real keys: check new-game bedroom
  (`x=500,y=410`, objective Kitchen Breakfast), jump and land, C high view,
  Q orbit, R reset, window prompt and real Ink dialogue including a choice,
  bedroom→kitchen transition, Mom breakfast dialogue updating the objective to
  Town Plaza Fountain, kitchen→plaza transition, and walking into the Fountain
  Frog so the real core enters battle state (card shown). No page errors.
- `?checkpoint=fountain-frog` smoke loads the validated QA save (`cd05c443`)
  in Town Plaza with objective School Hallway.
- Visual checks: bedroom, kitchen, Mom dialogue, plaza arrival and encounter
  card are readable. Captures: `art/review/three-roam-house-bedroom.jpg`,
  `three-roam-house-kitchen.jpg`, `three-roam-house-dialogue.jpg`,
  `three-roam-plaza-arrival.jpg`. Kitchen furniture, characters and HUD read
  cleanly; dialogue box is clear. Known next gaps: no campaign battle bridge
  yet (core battle pauses on the card), only bedroom/kitchen/plaza scenes are
  built, touch controls and device performance remain future work.

## The Lost Lullaby — real-time action slice (2026-12-22)

The original edge-triggered jump and kinematic collision live in `physics.js`.
`node --test physics.test.mjs` (4 tests) covers jump height, blocked air jumps,
swept blocking at the fountain and bridge, and clamped large frames.
`node --test combat.test.mjs` (5 tests) covers held primary loops, charge
spending without held-key repeats, passive recharge, pulse dodges and safe
withdraw. `node --test quest.test.mjs` covers ordered bells and encounter start.

Browser (`?battle&inspect`, Chromium with software WebGL):
- `art/scratch/quick-battle.mjs` passed: held J while moving, spent charge with
  K on two specials, jumped a pulse, switched camera; no browser errors. At
  1100×680, 104 calls / 433,892 triangles / 54 geometries / 7 textures.
- `art/scratch/primary-only.mjs` passed with 76 notes, 0 specials and 7 hits:
  primary attacks alone complete the encounter and collect the reward.
- `roam-check.mjs` passed the full route on the final working tree
  (`art/scratch/final-route.log`): jump/land, both cameras, wrong bell,
  Rose → Sun → Sky, live fight with two specials (54 notes, 4 hits), return
  and reward (`phase: done`, `calm: 100`). No page errors.
- Visual checks: combat HUD and full warning ring are clear of Fae, Maddie
  and the raccoon at 1280×720, 874×402 and 390×844. Review images:
  `art/review/three-roam-battle-warning.jpg` and `three-roam-battle-compact.jpg`.
  The live action HUD hides the general footer and duplicate objective chip.
- Repository `just check` and `just build` passed. Full shipping E2E was
  interrupted by the 290-second command timeout after ~230 WebKit/Chromium
  passes and one unrelated failure (`Together! 3-Star Finisher`), so it is
  not claimed as green.

Remaining: touch/gamepad input, campaign state parity, real-device frame time
and owner acceptance of the action combat feel. No save or campaign changes.
The earlier sections below record the prior sprite and static plaza checkpoints.

## The Lost Lullaby (current)

`node --test quest.test.mjs` and `node roam-check.mjs http://127.0.0.1:5198`
passed. The Chromium route switched cameras, visited Frog, crossed the bridge,
played an incorrect bell then the full song, missed a beat, hit three beats,
and returned to claim the Star Gem. No page errors. Samples at 960x540:
284 calls / 458,006 triangles in the plaza, 144 / 452,904 in the park.
Visual checks of `art/scratch/party-start.jpg`, `quest-bridge.jpg` and
`quest-raccoon.jpg` confirmed the new models and readable objectives. Minor
issues: clipped foreground lamp and partial cat overlap with the timing bar.
Desktop prototype only. Mobile performance and campaign integration untested.

## Previous plaza experiment

Scope: Fountain Plaza only. Preserve player and companion animation, replace the
placeholder set with layered watercolor scenery, improve camera visibility and
check actual input in both views. No campaign, combat or save access.

Baseline: art/scratch/roam.jpg (800x500). Weak surfaces: solid-color ground,
primitive scenery, static water jet, hard foot discs, abrupt camera switches.
Use local artwork and procedural geometry. No external asset jobs outstanding.
QA targets: 1280x720 arrival, running, orbit, high view and reset; narrow HUD.

Chromium keyboard check passed at `/roam.html?inspect`. Shift+D moved x from
-1 to 1.16, Q rotated 0.84 radians, C reached 0.979 overhead blend and R
restored x=-1 and blend=0. Local captures in art/scratch: arrival.jpg, run.jpg,
orbit.jpg, overhead.jpg and narrow.jpg (390x844). No browser errors reported.
Orbit: 164 calls, 253,522 triangles, 36 geometries, 8 textures. High angle:
68 calls, 253,330 triangles. These are sampled counts, not hardware FPS.

Provisional design assessment (1-3, not a visual approval):

| Area | Before / after | Change |
| --- | --- | --- |
| Direction | 1 / 2 | Clover pavement, cottage color sets and soft paint masks |
| Characters | 2 / 2 | Same animated atlas art, softer contact shadows |
| Obstacles | 1 / 2 | Slatted benches, capped lamp posts, fountain lip |
| Rewards | n/a | No pickups or campaign content |
| Environment | 1 / 3 | Flower beds, bunting, awnings, hills and layered canopies |
| Materials | 1 / 2 | Generated textures, patterned tile inlay and colored trim |
| Lighting | 1 / 2 | Cached sun shadows, grounding and distance haze |
| Motion | 1 / 2 | Water arcs, ripples, sprint petals and camera easing |
| HUD | 1 / 2 | Paper labels and hideable keycaps |
| Performance evidence | 1 / 2 | Keyboard test and sampled counts within desktop targets |

Screenshot analysis failed authentication. Check composition, foliage clipping,
companion visibility and real-device motion by eye before accepting this look.
The proof of concept is isolated from the main entry point; no release build.
