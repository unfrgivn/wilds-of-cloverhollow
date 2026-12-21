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
