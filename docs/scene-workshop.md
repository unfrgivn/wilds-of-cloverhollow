# Campaign workshop: scenes, cast and encounters

From the prototype worktree run:

```sh
bun workshop.mjs
bun workshop-check.mjs
open art/scratch/workshop/index.html
```

On other platforms open the index directly in a browser. No server or generation
account is needed. Rebuild after changing content. Keep the pages in place so
their references to original art resolve. Edit the generators, never the output.
The sheets are developer references and contain story spoilers.

## Build one character or encounter

1. Search the ID and open the matching sheet. Check both roles for `hooded-kid`.
   An NPC and a foe can share an ID without sharing a performance. A shared
   atlas (for example `frog` and `fountain-frog`) doesn't imply shared stats.
2. Inspect the source frames in order. Write down the silhouette, two signature
   details and the body part that leads the movement. Match those in geometry.
   Never use the frame as a billboard. Keep battle framing separate from field
   height. Atlas padding and painted shadows are not part of the body.
3. Compare against `party.js` and the [top row of the approved proportions](../art/review/three-roam-characters-v2.jpg).
   Put the root at ground contact. Pivot limbs at joints. Shape clothing and
   fur around the body, not as separate balloons. Inspect front, side and back
   beside Fae, first still and then moving at gameplay scale.
4. For NPCs, check idle, turn and conversation at their real position. For
   companions, check follow, stop and tight turns. For encounters, compare
   agitation, anticipation, action and the calm pose. Keep the same identity
   after calming. Use posture and expression, not injury or a color swap.
   Do not invent attacks, joins, visibility conditions or rewards.
5. Capture the model beside its source reference and in its scene. Check feet
   through a full stride, overlapping faces, detached accessories and readability
   behind effects. Report which poses or live story states remain unverified.

**Example assignment:** Build the Fountain Frog from `foe-fountain-frog.html`.
Compare it to `foe-frog.html`, reuse compatible anatomy, and preview both poses
at the fountain. Show the same camera before and after calming. If a live battle
bridge is unavailable, label pose previews as such. Don't fake a campaign win.

## Build one campaign scene

Use the assigned prototype worktree. Start with [spec §2](../spec.md),
[setup](three-roam.md#start-here) and the [style bible](art/style-bible.md).
Work in `/story.html`. `/roam.html` is a visual reference only. Don't change
campaign data, saves, combat, objectives or party proportions to make art fit.

## Review the reference before modeling

Open each relevant JPEG at gameplay size. These are comparisons, not approved baselines.

| Frame | Keep | Fix before copying the design |
| --- | --- | --- |
| [Original plaza](../art/review/three-roam-party.jpg) | Pale paving separates both silhouettes. Concentric rings lead to the crowned frog. | Keep foreground posts out of the camera path. |
| [Campaign arrival](../art/review/three-roam-plaza-arrival-v2.jpg) | Blossom canopy and layered planting | The striped valance competes with Fae and blends into Maddie. Shorten the projection or move the camera clear at arrival. Keep the flowers. |
| [Bedroom](../art/review/three-roam-house-bedroom-v3.jpg) | Warm boards, quilt and string lights | Quiet the rug. The hall reads as a dark panel. Split the continuous wall trim at the opening and carry the floor through it. |
| [Kitchen](../art/review/three-roam-house-kitchen-v3.jpg) | Light tiles and low perimeter | The isolated post doesn't explain the stairs. Connect it to short stair treads. Break trim at the front door and add a threshold visible from inside. |

## Read the layout inspector

Run `bun scene-plan.mjs --help` for area IDs. For example, `bun scene-plan.mjs school`
prints measurements and writes `art/scratch/school-scene-plan.svg`. Open it in
place so relative background images resolve. Use the polygon edges and point
markers for placement, not the labels, which shift to avoid overlap.

The inspector reads authored data, not a save. Filled prop footprints show the
authored state. Dashed alternatives might never be solid at the same time.
Check NPC visibility and gate conditions in the text output, then verify them
in play. The map doesn't detect mesh overhangs, camera obstructions or runtime
objects such as puzzle pieces.

## Build in this order

1. **Map.** Run `bun scene-plan.mjs school` (substitute your area ID). Open the
   printed SVG path in a browser. Trace entry to interaction to exit, then the
   return route. Mark the first thing the player should recognize at each spawn.
   Look up conditional gates in the area data. A spawn is not an exit polygon.
2. **Block out.** Use `campaign-math.js` `mapPoint(px, py)`: east is +X, south
   is +Z, height is Y, 38 pixels per unit. Use the footprint, not the sprite
   anchor. Example: the bedroom bed bounds are 180..450 by 288..380. Center
   `mapPoint(315,334)`, size 7.11 by 2.42. For angled solids trace the actual
   edges. A bounding rectangle can cover walkable corners. Check rotated parts,
   not just centers. The kitchen south chair, for example, reaches about y=492
   (`405 + 2.3 * 38`), beyond the dining footprint's y=450. Test that approach.
3. **Wire the view.** Follow `bedroomWorld(scene, kit, area)` in `house-world.js`
   or `storyWorld` in `story-world.js`. Return `setNpc` and `update` for the live
   stage. In `story.js` check `SUPPORTED`, `AREA_TITLES`, builder selection, both
   indoor checks, light center and shadow coverage. Don't inherit the kitchen
   fallback by accident. Use `story-core.js` for state, never sandbox `blocks`.
4. **Walk before decorating.** Show exits in the geometry without relying on the
   HUD. Keep tall forms at the back and low trim on camera-facing edges. Check
   both C views. Fix the obstructing object before changing the global camera.
   No transparent walls, flat room paintings or decorative solids in travel lanes.
5. **Dress the edges.** Pick one landmark. Give it a distinctive silhouette,
   a material break and a story detail. Example: recessed oak trophy case,
   brass cups, one crooked ribbon. Repeat the brass on door handles. Use warm
   light, soft contact shadows and low-contrast floor grain. Keep the strongest
   color differences around the party and destination. Check feet, furniture
   legs and shelf contents for gaps, intersections or flicker while moving.

## Prove it works

With the server on 5198, run `node --test campaign.test.mjs` and
`node story-check.mjs`. The latter writes `art/scratch/story-*.jpg` at 800×450
and walks the real new-game opening through the Fountain Frog battle into
School Hallway. `node world-check.mjs` loads every QA checkpoint, checks
movement keys and school transitions, and writes `art/scratch/scene-*.jpg`.
Extend real-key coverage for new routes. Compare the same position before and
after. Also inspect at 1280×720.

- At arrival, an interaction and the return approach, capture normal and high
  views. Check Q/E outdoors. With H hiding the HUD, point to the exit and name
  the landmark. Restore the HUD and verify the arrow, prompt and dialogue.
- Sweep each furniture edge and narrow turn. Check that neither actor disappears,
  that visible paths work and that blocked paths look blocked. Try a locked exit,
  then back away. Don't bypass story flags to get a screenshot.
- Inspect the actual JPEGs with a local image viewer or available vision tool.
  Ask “Which object covers either character? Where would you walk next?” Compare
  with coordinates. If images can't be inspected, report **visual review pending**
  and provide paths for human review. A passing route doesn't certify the art.

## Copyable assignment: School Hallway

> Build only `school` on the prototype branch. Run `bun scene-plan.mjs school`.
> Start at `/story.html?checkpoint=fountain-frog` and follow the real school exit.
> Frame the trophy cabinet and lockers around the through route. Keep the board,
> trophies and megaphone approachable. Sync teacher, nurse and hooded kid to live
> state. Distinguish front doors, classroom and east hall. Respect `hall_pass`
> and `story_time`, including any blocked return. Leave unbuilt destinations on
> their existing cards. Follow this checklist. Report commit, route, test results,
> reviewed JPEGs, one defect corrected and any untested gate. No push or merge.
