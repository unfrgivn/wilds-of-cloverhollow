# Building Cloverhollow in wool

The game at `/` is drawn as felt, yarn and loose fibre. Read [the spec](../spec.md)
and [the repository rules](../AGENTS.md) first, then the
[scene workshop](scene-workshop.md) if you are building a room, person or fight.

```sh
bun install --frozen-lockfile
bun run dev --host 127.0.0.1 --port 5198
```

Move with WASD or arrows. Space or Enter talks, and hops when there is nothing to
talk to. Q/E orbit outdoors, C is the high view (on a touch
screen, two fingers turn the camera and a pinch zooms it), Shift+Q or the QA button opens the QA console.
On the title, Q lists saves to start from. In a
fight, up and down pick a command, Space takes it, right opens a list and left or X shuts
it (J always sings); on the critter's turn she walks and Space hops a ring. Friends help on
their own. `?foe=<critter>` starts a dev build on any fight. Add `?touch=1` for the thumb buttons
(`src/view3d/thumb-pad.ts`).

## Where things live

| Task | Files |
| --- | --- |
| Boot, canvas, frame | `src/play.ts`, `src/view3d/surface.ts`, `src/view3d/view.ts`, `src/shell/surface.ts` |
| Area builder and camera | `src/scene/stage.js`, `src/view3d/area-scene.ts`, `src/wool/sight.js` |
| Hand-knit sets and props | `src/wool/sets.js` (bedroom, kitchen, plaza, meadow), `src/wool/knit.js` (`Batch`, `yarn`, `ball`, `surface`) |
| Hand-knit furniture for any room | `src/wool/furnish.js` (embroidered signs, door frames, stool, potted plant, notice board, shelf, clock, lamp, window) |
| Special things, knitted with their stitches showing | `src/wool/specials.js` |
| Embroidered words, and the names at every way out | `src/wool/lettering.js`, `src/wool/exits.js` |
| Signs, slates and pinned boards in the felted areas | `plate`, `slate`, `pinBoard`, `words` and `sewOn` in `src/wool/furnish.js` |
| Meadow Park's tree house, fences, planters and picnic | `src/wool/park.js`, laid out by `parkWorld` in `src/scene/nature-world.js` |
| The Arcade's machines and counter | `src/wool/arcade.js`, laid out by `arcadeRoom` in `src/scene/town-indoor.js` |
| Ms. Maple's classroom | `src/wool/classroom.js`, laid out by `buildClassroom` in `src/scene/school-world.js` |
| The school hallway's furniture | `src/wool/hallway.js` (trophy cabinet, lockers, megaphone), laid out by `buildSchool` in `src/scene/school-world.js` |
| Felted areas | `src/scene/scene-kit.js`, `src/scene/school-world.js`, `src/scene/town-indoor.js`, `src/scene/nature-world.js`, `src/scene/mill-world.js`, `src/view3d/wild-*.ts` |
| Turning older models into wool | `src/wool/fleece.js`, and the Lambert and Basic patch in `src/wool/felt.js` |
| Light, shadows, lens | `src/wool/frame.js`, `src/wool/lens.js` |
| Speed: what a device draws, and how often | `src/wool/budget.ts`, `src/wool/pace.ts`, `src/view3d/readout.ts` |
| People and critters | `src/wool/cast.js` (who wears what), `src/wool/dolls.js`, `src/wool/players.js`, `src/scene/small-critters.js`, `src/view3d/actors.ts` |
| Fights | `src/scene/combat.js` (rules), `src/scene/story-arena.js`, `src/scene/arena-stage.js`, `src/wool/song.js`, `src/view3d/arena-*.ts` |
| Minigame close-ups, prizes | `tools/art/wool-arcade/` (`machines.js`, `sprites.js`, then `bun tools/art/wool-arcade/bake.ts`), drawn by `src/ui/{claw,skee,mole,comet,cook,fish,taco}*` |
| Doors that swing, the greenhouse | `src/wool/leaf.js` (`doorSwing` in `src/motion/door-walk.ts`), `src/wool/glasshouse.js` |
| Puzzle pieces | `src/scene/contraptions.js`, `src/scene/rides.js`, `src/view3d/puzzle-*.ts` |
| Prompts and names | `src/view3d/screen-marks.ts`, `src/view3d/target-name.ts` |
| Speech balloons | `src/view3d/speaker.ts` (who talks), `src/view3d/balloon-layout.ts` (where it goes), `src/view3d/balloon.ts` |
| Paper-pop styles | `src/view3d/pop.css`, menus in `src/view3d/pop-menus.css` |
| Room to talk | `src/view3d/step-back.ts` |

## Rules of the wool

- **Nothing vanishes near Fae.** If a prop hides her, move the prop or teach the
  camera. Do not fold, fade or clip it.
- **Every scene is dressed.** `dress(scene, {indoor, dark})` adds the sky and sun
  and `scene.userData.wool`. Scene `PointLight`s are gathered as lamps. Finish a
  felted scene with `finishWool(scene)`.
- **Fuzzy wool is the usual look.** Visible stitches are for signs and special objects.
  Furnished rooms sew with `sewing()` (`src/wool/furnish.js`), which turns whatever is
  written as knitted into plush felt (kind `plush`: a mottled face, two-tone fibres, none
  underneath or on the side turned from the camera, and domed `cushion`s whose face centres
  do not move, so what is sewn in front of one stays in front). Signs and special things sew
  inside `batch.asWritten` and keep their stitches. The park's finds use `sewing()` too;
  finds elsewhere are a plain `Batch`, as written.
- **Never paint words on a flat card.** A canvas with `fillText` in the world is a bug:
  sew a `plate` (or a `slate`, or `words` on a picture) with `sewOn`. `render.spec.ts`
  fails on a word painted while an area loads, except lettering on a floor. `plate` turns
  pale-on-colour signs round (cream cloth, coloured border, dark ink of the same hue), so
  pass it the sign's own colours; dark boards letter in `BOLD`. Letters are
  capitals from `src/wool/lettering.js`; add a glyph there if one is missing. A sign's
  face sits where a flat card would, so what stands in front of it is not swallowed,
  and signs carry no fibres: an area may have a dozen.
- **No floor is knitted.** `floorArt` in `src/scene/drawn.js` marks its floor `userData.nap`,
  and `finishWool` sows it in the floor's own colours (`FLOOR` in `src/wool/fleece.js`). A
  rug says which spots it hides (`userData.hides`), and nothing is sown there. A `plain`
  floor is one piece of felt; don't rule boards on it, they read as wood. A felt
  floor's colour is lifted so that it shows as light as the knitted one did: a darker
  floor swallows a fight's red warning ring where it falls off the mat.
- **Walls and rugs are knitted.** `knitted(stitches, {...})` in `src/scene/drawn.js` makes
  one whose picture is stitched one colour per stitch. Set `material.defines` after
  construction: three.js ignores it in the options.
- **Fibres cast no shadow.**
- **People are data.** Add a line to `CAST` in `src/wool/cast.js`. Everyone named in
  an area's `npcs` needs one that matches their portrait or 2D art (`cast-wardrobe.test.ts`);
  only fairies draw a wardrobe from their name. Dye ochres and olives a shade deeper than
  the art, because the warm light lifts them.
- **Warning rings are red.** Keep red, coral and rust off arena floors.
- `U.uWave.z` must rest at `1e7`. A large negative value opens every flower.

A new move needs a skill in `content/skills.json` (its effect is read from the
fields in `src/view3d/arena-moves.ts`) and, for a new `vfxStyle`, a shape and a
moment in `src/wool/moves.js`. `combat.js` applies every effect in one place,
`applyEffect`. Whose turn it is, the friends and the commands are pure (`arena-turns.ts`, `arena-deck.ts`,
`arena-turn.ts`), so `tests/unit/world/arena-turns.test.ts` can play every critter headlessly; run it
after touching a number, and read the table it prints.

A new attack pattern is a line in `VOLLEYS`. `combat.test.mjs` checks that hopping
alone can beat every pattern, so keep rings under Fae either within one hop or a
full hop (0.62 seconds) apart.

## Speed and heat
A phone or tablet (a screen with touch and no hover) has its own budget, `PHONE` in
`budget.ts`, from the first frame. `?budget=phone` or `?budget=full` overrides it.

`pace.ts` draws at 60 until a second of frames runs late, then at an even 30 with the
picture unchanged. Only a device that cannot hold 30 loses fibres and pixels. It tries
for more after half a minute of keeping up, and waits twice as long after a failed try.
Each new area and each fight starts again at 60 with the whole picture, and its first
1.5 seconds (loading, shaders) are not judged. Low Power Mode holds the screen to 30, so
it lands on 30 and stays whole. A resting phone or desktop draws at 30 while nothing is steered, in
talk or at a turn's menu, and at 15 after 12 seconds untouched; cutscenes, rides and live
fight action are not slowed. Behind the journal, a minigame or the credits it draws five
times a second. A hot phone (iOS `serious` or `critical`) is held at 30, and `critical`
loses a step of wool; `window.dispatchEvent(new CustomEvent("thermalstate", { detail:
"serious" }))` tries that in a browser. `?steady` turns the adjusting off.

Solid things are drawn nearest first, then fibres, then the sky (`nearest` in `frame.js`), so
what is hidden is not shaded. Keep `discard` out of the felt shader for the same reason: only a
`Batch` with a `weave`, such as the title's lettering, gets the version that has it. A refresh
that will not be drawn skips the whole scene update (`due` in `surface.ts`).

On a desktop, scenery's fibres past `plainPast` metres (`budget.ts`) are drawn without their curl.
Characters (`groomed`) and the title (`curly`) always keep it, and so does a phone, which gains
nothing by losing it. To compare two ways of drawing, time them in turn on one frozen frame with
`EXT_disjoint_timer_query_webgl2`: the clock on the wall drifts more than the difference.

For a readout on a real phone, hold three fingers on the screen for a second (this works
in the installed game), add `?readout`, or use the QA menu's Settings. It shows frames a
second, the worst frame, the budget, the drawing scale and script time per refresh.
The test build's flight log (`just ios-flight`) records the thermal state, draw rate, script
time, worst gap and frames drawn each second.

## Prompts and marks
A prompt hangs over the thing it names. The builder that makes the thing calls
`mark(parent, id, x, y, z)` from `src/scene/marks.js`, with y at its top, and the prompt
follows it. If a thing has an interactable but no scenery, knit it in
`src/wool/finds.js`. Set low things to Fae's side: right behind her, her head hides them.

## Check it

Use the dev server and real key presses. Pass your own URL if you are not on 5198,
or you will test somebody else's build:

```sh
node tools/play-check.mjs http://127.0.0.1:5198 route
just unit tests/unit/world/campaign.test.mjs tests/unit/world/combat.test.mjs
```

| Check | What it proves |
| --- | --- |
| `route` | Title to the Fountain Frog, then save and Continue |
| `chapter` | New Game to the end of Act 1 in about eight minutes, and how often Fae was hidden |
| `lose` | Run out of hearts, resume, win the rematch |
| `mash` | Random keys in every early room and mid-fight |
| `feel` | Start and stop times, the hop, frame times |
| `areas` | Every area loads, draws and lets Fae move |

Run `chapter` on its own: after another check it inherits that check's save. Look
at the pictures as well, at full size. Shrunken contact sheets hide the stitches.

`just e2e` runs the player journeys with drawing off (`?no-render`); only
`render.spec.ts` draws. New rules belong in a unit test, new journeys in the
spec for their part of the game.

`just build` puts the game in `dist/`. A new root scene file needs a line in the
`scene-*` groups in `vite.config.ts`.

## Not drawn in 3D
The removed 2D page drew these and this view doesn't, neither before nor after
the removal.

- Ambient flyers (each area's `ambient` list)
- Time-of-day colour grading and falling weather
- Footstep puffs and splashes (the footstep sounds play)
- The boss rooms' chest changing between sealed, ready and opened, with its beacon
- The companions' sky-watching play
- Drifting petals and motes on the title
- Camera shake on heavy impacts

