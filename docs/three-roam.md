# Building Cloverhollow in wool

The game at `/` is drawn as felt, yarn and loose fibre. Read [the spec](../spec.md)
and [the repository rules](../AGENTS.md) first, then the
[scene workshop](scene-workshop.md) if you are building a room, person or fight.

```sh
bun install --frozen-lockfile
bun run dev --host 127.0.0.1 --port 5198
```

Move with WASD or arrows. Space or Enter talks, and hops when there is nothing to
talk to. Q/E orbit outdoors, C is the high view, Shift+Q opens the QA menu. In a
fight hold J to sing, K spends a star on a big song (it also wins back a heart),
and Space hops a ring. Add `?touch=1` for the thumb buttons
(`src/view3d/thumb-pad.ts`).

## Where things live

| Task | Files |
| --- | --- |
| Boot, canvas, frame | `src/play.ts`, `src/view3d/surface.ts`, `src/view3d/view.ts`, `src/shell/surface.ts` |
| Area builder and camera | `stage.js`, `src/view3d/area-scene.ts`, `wool/sight.js` |
| Hand-knit sets and props | `wool/sets.js` (bedroom, kitchen, plaza, meadow), `wool/knit.js` (`Batch`, `yarn`, `ball`, `surface`) |
| Felted areas | `scene-kit.js`, `school-world.js`, `town-indoor.js`, `nature-world.js`, `mill-world.js`, `src/view3d/wild-*.ts` |
| Turning older models into wool | `wool/fleece.js`, and the Lambert and Basic patch in `wool/felt.js` |
| Light, shadows, lens, speed | `wool/frame.js`, `wool/lens.js` |
| People and critters | `wool/cast.js` (who wears what), `wool/dolls.js`, `wool/players.js`, `small-critters.js`, `src/view3d/actors.ts` |
| Fights | `combat.js` (rules), `story-arena.js`, `arena-stage.js`, `wool/song.js`, `src/view3d/arena-*.ts` |
| Minigame close-ups, prizes | `tools/art/wool-arcade/` (`machines.js`, `sprites.js`, then `bun tools/art/wool-arcade/bake.ts`), drawn by `src/ui/{claw,skee,mole,comet,cook,fish,taco}*` |
| Puzzle pieces | `contraptions.js`, `rides.js`, `src/view3d/puzzle-*.ts` |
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
- **Knit big flat things.** `knitted(stitches, {...})` in `drawn.js` makes a wall,
  floor or rug whose picture is stitched one colour per stitch. Set
  `material.defines` after construction: three.js ignores it in the options.
- **Fibres cast no shadow** and thin out first when a device is slow, then pixels.
- **People are data.** Add a line to `CAST` in `wool/cast.js`. Everyone named in
  an area's `npcs` needs one that matches their portrait or 2D art (`cast-wardrobe.test.ts`);
  only fairies draw a wardrobe from their name. Dye ochres and olives a shade deeper than
  the art, because the warm light lifts them.
- **Warning rings are red.** Keep red, coral and rust off arena floors.
- `U.uWave.z` must rest at `1e7`. A large negative value opens every flower.

A new attack pattern is a line in `VOLLEYS`. `combat.test.mjs` checks that hopping
alone can beat every pattern, so keep rings under Fae either within one hop or a
full hop (0.62 seconds) apart.

## Prompts and marks
A prompt hangs over the thing it names. The builder that makes the thing calls
`mark(parent, id, x, y, z)` from `marks.js`, with y at its top, and the prompt
follows it. If a thing has an interactable but no scenery, knit it in
`wool/finds.js`. Set low things to Fae's side: right behind her, her head hides them.

## Check it

Use the dev server and real key presses. Pass your own URL if you are not on 5198,
or you will test somebody else's build:

```sh
node play-check.mjs http://127.0.0.1:5198 route
node --test campaign.test.mjs combat.test.mjs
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

`just build` puts the game in `dist/`. A new root scene file needs a line in the
`scene-*` groups in `vite.config.ts`.
