# Wilds of Cloverhollow: spec

Last updated: 2026-11-30 (Milestone 552 + Milestone 551 + Grand Landmark Milestone 550 + Landmark Milestone 540 + Landmark Milestone 530 + Landmark Milestone 520 + Landmark Milestone 510 + Grand Landmark Milestone 500 + Phase D + PR #80/#81/#82 Complete: Steam Deck / Gamepad `LB`/`RB` Multi-Foe Battle Target Cycling Parity (`src/shell/input-gamepad.ts`) + Three Pure Zero-Cycle Headroom Splits (`journal-map-controls.ts`, `restoration-math-pulse.ts`, `view-models-rewards.ts`), Cloverhollow Playground Activity Plaque Touch-Aware Hints & Live `0..3` Joy Momentum Progressbar (`src/ui/playground-plaque.{ts,css}`) + Battle Party Status Cards W3C ARIA 1.2 HP/MP `role="progressbar"` & Live Vitals Hover Tooltips (`src/ui/battle-meters.ts`), Grand Landmark Milestone 550 — Multi-Foe Held-`Tab` Focus-Escape Guard, Permanent `107`-CSS Full-A11y Floor, Historic 100% Global `<= 310`-Line `src/` Architecture Gate Across All 659 Non-`types.ts` Modules, Full `191/191` Chromium+WebKit E2E & iOS Device Build, Clubhouse Quick Garden Care 3-of-3 Emoji-Free VoiceOver Labels & Tooltips, Battle Multi-Foe Formation Target Badge (`▶`), Live Fizz `%` & `(Tab)` Target Switching + Cozy Rest Plaque Live Party Companion Portrait Stack, Soundtrack Album & Charm Pins Keyboard Focus-Recovery Bugfixes, Battle `TOGETHER!` Live Active-Party Medallion Stack & Combo Preview + ARIA Sparkle Progressbar, Valley Sky Almanac `↺ Auto` Focus-Recovery, 51/51 Non-Shrinking UI Entrances Closure, Ranger Fern's Valley Sky Almanac Live Signature Fish Boosts & `↺ Auto` Pill + Soundtrack Stingers Audition Sweep, 6-of-6 Celebration Toast WCAG 2.2.1 Hover/Focus Pause + Hairline Countdown Strip + Harmony Flute Wheel ARIA Progressbar & `♪ N/M` Pill, Ask Maddie Living Companion Polish (`"wayfinder-ping"`, Medallion, Route Stops & Hover Pause), Live Arcade Challenger Pace Pill Completing 7-of-7 Valley Minigames Craft, Clubhouse Microwave Fae Medallion & Fishing Cast/Reel ARIA Progressbars + Catch Reveal Medallion, Chef Mateo's Taco Truck Expression-Reactive Customer Medallions & Catch Book ARIA Progressbar, Photo Mode Live Viewfinder Stationery Frame Matte Preview & Caption Strip, 15-of-15 Journal Modal Self-Defending OS-Modifier Guard Closure, Complete 5-of-5 Valley Chronicle Tabs Filter Bars & Progressbars, Battle Field Guide Peek (`I`) Live `ENCORE` Row, Live Dream Encore Battle HUD Pill, 100% 10-of-10 Field Treasures Completion Album ARIA Progressbars, Fullscreen Valley Map Landmark Visited Checkmarks & Inspector Progress Bar, Complete 3-of-3 Clubhouse Workbench Tab Banners, Complete 3-of-3 Battle Sub-Tray Visual Cohesion, Persistent 54-Area Explorer Stamp Book, Complete 6-Pillar Celebration Toast Suite, 54 Playable Areas, 41 Critters, 16 Encore Bosses, 22 Sanctuary Species, 20 Merit Ribbons, 37 Spatial Puzzles)

This file is the single source of truth. If code changes behavior, interfaces,
file formats, or decisions, update this file in the same commit. The previous
Godot pixel-art build is archived at tag `archive/godot-pixel`; treat it as
reference material only.

## 1. Product

### 1.1 Audience and tone
- Kids 8 to 12, family friendly. Cozy, safe, playful magic realism. Nothing
  scary and nobody gets hurt.
- Story source: `NOTES.md` (owner's notes) plus this section.

### 1.2 Story spine
- Fae (10) wakes up in her bedroom in Cloverhollow. Chaos starts spreading
  through town.
- She balances school life with stopping it, helped by Maddie (the family cat,
  who follows her), Sue (met in Bubblegum Bay), and Jordan (met in Pinecone
  Pass).
- **4-Act progression and gates (all 4 expansion dungeons mandatory; cozy side areas optional)**:
  - **Act 1 (Cloverhollow: Fae + Maddie solo, 6 bosses)**: Morning breakfast,
    Fountain Frog, School Hall Pass, Plaza Raccoon, and Meadow Park Tree House
    (`club_open`) -> Cloverhollow Arcade (Mr. Pip, unlocked on `club_open`) ->
    School Hallway Principal Mr. Bell -> Classroom Story Time & Hallway Hood
    Chase (requires both Mr. Pip and Principal Mr. Bell calmed) -> PE Gym
    (Coach Ash & Gym Pup -> Rainbow Lasso) -> Music Room (Ms. Willow & Music
    Bird -> Harmony Flute) -> Playing Field Stash -> East Hall Art Room (Ms.
    Rowan, setting `art_open`), School Basement (`school-basement`, Caretaker
    Bramble `custodian`, Lv 4, `calmMax: 150`, Phase-2 `whack`), the 3-room
    Old Cloverhollow Mill dungeon off `field` on `art_open` (`mill-yard` ->
    `mill-gearhouse` setting `mill_gears_solved` -> `mill-loft` Millkeeper
    Bram `mill-keeper`, Lv 5, `calmMax: 170`, Phase-2 `spin-snag`, setting
    `mill_wheel_restored`), & Clover Hills Taco Truck (Chef Mateo, `taco-chef`,
    Lv 6). Calming ALL FOUR late-Act-1 bosses (`art-teacher`, `custodian`,
    `mill-keeper`, and `taco-chef`) in any order sets `bay_road_open`. East
    Road (`bay-road`) stays locked (`bay_road_closed` with contextual hints
    for whichever boss remains) until `bay_road_open`, and Clover Hills' north
    path to Whispering Woods stays locked (`hills_woods_closed`) until Act 3's
    `found_old_trail`. Optional Act 1 side quests: Old Greenhouse (`greenhouse`,
    off `park` on `club_open`: sunlight prism + 3-note bee bell), Town
    Sprout/Plaza errands, Chef Bea's Star Cinnamon, Flora's Playground Locket,
    and Rosie's Kite.
  - **Act 2 (East Road, Bubblegum Bay, Whispering Kelp Cove, Starlight Island,
    Sunken Sea-Glass Grotto & Cliffside Trail: Fae + Maddie + Sue)**: East Road
    -> Bubblegum Bay (`sue_joined`, Bay Bluebird, Lifeguard Ms. Coral, Coastal
    Pirate Treasure Hunt setting `treasure_found`), Whispering Kelp Cove
    (`kelp-cove`, gated on `sue_joined`, Captain Anchor `harbor-master`),
    Starlight Island 4-Note Seashell Harmony (`island_shells_solved`), and the
    3-room Sunken Sea-Glass Grotto off Starlight Island (`grotto-entry` ->
    `grotto-vault` -> `grotto-heart`, Sculptor Marina `glass-sculptor`).
    Completing ALL SEVEN Bubblegum Bay beats (`sue_joined`, `bluebird`,
    `lifeguard`, `treasure_found`, `harbor-master`, `island_shells_solved`,
    and `glass-sculptor`) in any order flips `bay_trail_open` (`bay_cliff_path`
    gives contextual hints for each remaining beat, including Captain Anchor
    and Sculptor Marina) -> Cliffside Trail (Lookout Gull setting `gull_calmed`
    to unblock `trail -> pass`). Optional Act 2 side quests: Coral Pier Market
    (`tidal-market`) fish orders & Lucky Tackle Charm, Sue's Beach Cottage,
    and Postcard delivery.
  - **Act 3 (Pinecone Pass, Mountain Lodge, 4-Room Crystal Cavern, Whispering
    Woods & The Ancient Hollow: Full Party Fae + Maddie + Sue + Jordan)**:
    Pinecone Pass (Jordan joins, Hiker Hamster -> Blacklight Lantern, Mrs.
    Flurry's Mountain Lodge `lodge-keeper`), and the mandatory 4-Room Crystal
    Cavern 3-Tool Dungeon: Room 1 `cavern` (`cavern_bridge_lit` &
    `cavern_chime_rung`), Room 2 `cavern-mirrors` (Hall of UV Prisms setting
    `cavern_mirrors_solved`), Room 3 `cavern-resonance` (Chime Waterfall Vault:
    4-Party simultaneous lock with `minPartySize: 3` companions matching Fae +
    Maddie + Sue + Jordan & `requiredCompanion: "jordan"|"sue"|"maddie"`,
    sliding frost-quartz boulders, and 5-note Harmony Flute shrine chord
    setting `cavern_resonance_solved`), and Room 4 `cavern-heart` (Geode Heart
    Chamber: Quartz Guardian Stag `quartz-guardian` Lv 9 boss setting
    `cavern_deep_cleared`, Prism Tuning Fork keepsake `prism_tuning_fork`, and
    crystal warp shortcut back to `cavern`). `old_trail_marker` requires ALL
    THREE of `calmed("lodge-keeper")`, `cavern_bridge_lit`, and
    `calmed("quartz-guardian")` before setting `found_old_trail` and opening
    `pass -> woods` and `hills -> woods`. In Whispering Woods: Whispering Owl,
    Secret Clubhouse (`clubhouse_claimed`), Starey Owl (`moon-owl`), Clubhouse
    Fix-Up (`fridge_fixed` + `garden_planted`), AND The Ancient Hollow
    (`ancient-hollow`, gated on `clubhouse_claimed`, awakening
    `hollow_crest_awakened` via Lantern spiral, Jordan/Sue/Maddie companion
    lock, and Twin Hollow Flute Bells, plus §1.2-safe origami rocket clue
    `origami_rocket_seen`). ALL FIVE (`clubhouse_claimed`, `moon-owl`,
    `fridge_fixed`, `garden_planted`, and `hollow_crest_awakened`) are required
    to light Misty Path's stepping stones in both `mist_flowers` and
    `mist-lantern-stones`. Optional Act 3 side quests: Pinecone Hot Springs
    (`hot-springs`, Captain Holt `ski-captain` & Thermal Cocoa Bath), Alpine
    Summit Overlook (`summit`), Jordan's Mountain Cabin, Star Chart, and Flute
    animal friends. Combined Act 1 + Act 2 + Act 3 + Act 4 expansions bring
    the world to 55 areas (54 playable + `harness`), 41 critters/bosses (36
    sticker slots), 30 biome formations, 37 spatial puzzles across 26 areas,
    and modular expansion Ink stories (`exp_act1.ink`..`exp_act4.ink`), with
    Act 2-4 encounter levels scaled cleanly through Lv 12 for the woven
    campaign XP curve.
  - **Act 4 (Misty Path, Root Labyrinth & Enchanted Canopy, Enchanted Forest)**:
    3-Tool Seal Ritual (lantern, lasso, and flute setting `seal_open`) ->
    mandatory Pre-Finale 3-Room Dungeon via `mist.root-arch` (gated on
    `seal_open`; direct `mist.forest` -> `enchanted` is now gated on
    `starlight_nexus_cleared` via `mist_forest_canopy_gate`, which diverts to
    `mist_seal` before `seal_open` and guides Fae through the southeast Root
    Labyrinth archway afterward): `root-entry` ("Woven Root Labyrinth" setting
    `root_labyrinth_solved`) -> `canopy-bridges` ("Starlight Canopy Walk",
    chained Lasso swings + lever + Four-Seasons 4-party companion lock at
    `minPartySize: 3` companions setting `canopy_lock_solved` + roaming
    `star-moth`) -> `starlight-nexus` ("Heartwood Sanctuary Gate", 4 fairy
    totems + Pre-Finale Guardian Boss `dream-stag` Dreamweaver Stag Lv 10,
    `calmMax: 240`, Phase-2 `"Starlight Antler Symphony!"` `echo` check,
    setting `starlight_nexus_cleared` and `dream_stag_blessing` with full party
    `# heal: full` blessing, glowing bough arch into `enchanted.mist`, and
    southeast fairy ring shortcut to `mist.root-return`; modular Ink in
    `content/story/chapters/exp_act4.ink` with strict §1.2 Milo secrecy) ->
    Enchanted Forest -> Ancient Tree Finale (Hooded Kid / Milo, Lv 12) ->
    Morning Epilogue -> Sanctuary Jubilee.
- The culprit is a friend from school under a chaos spell: a kid in a purple
  hood, never named until the very end (owner, 2026-10-07). The kid is Milo,
  Fae's classmate (owner, 2026-10-17), and no line names him until the hood
  falls in the finale's calm-down. The kid knows their secret; the player
  doesn't. They're glimpsed running off and talked about through the story.
  Raccoons are an ordinary chaos critter species, met all over the world like
  the pups and the cats.
- The finale (owner, 2026-10-17; `docs/plan.md`, Milestones 53 to 56): Fae's
  three tools (the lantern, the lasso, and the flute) unseal the Enchanted
  Forest, and the calm-down under the Ancient Tree is Trace (she paints the
  kid's scribbles back) and then Talk (she reaches him with what the clues
  say).
- Finale twist: Mom wakes Fae up. It was all a dream. A short playable
  morning follows (Milo waits by the front door in a purple hoodie), then the
  credits and the title; Continue returns to the dream, the forest calm.

### 1.3 Creative frame
- The world is Fae's dream, painted in her own art: watercolor washes, thin
  warm-brown ink outlines, die-cut stickers.
- Her journal is the main menu (notes and sticker album now, map later).
- Chaos appears as scribbles and crumpled paper over the painting. Calming it
  restores the paint.
- Battles calm chaos-touched critters down. Nobody is hurt.

### 1.4 Pillars
1. Concept-art fidelity: the game should look like `docs/art/concepts/`.
2. Gentle puzzles and tool gating.
3. Short, readable, non-violent turn-based calm-downs.
4. Agent-buildable: every feature can be driven, inspected, stepped, and
   screenshotted through the harness (section 11).

## 2. Platforms and stack (locked)
- Ship target: iOS (iPhone and iPad, landscape only) via Capacitor 8.
  Development and tests run in desktop Chrome/Chromium. `index.html` links a
  standalone landscape web app manifest (`public/manifest.webmanifest`,
  `#f8edcf` paper theme/background, referencing `icons/icon-512.png` alongside
  the inline SVG icon), iOS web-app shell meta tags
  (`apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`,
  `apple-mobile-web-app-title`, `theme-color`, `description`),
  `<link rel="apple-touch-icon" sizes="180x180" href="./icons/apple-touch-icon.png">`,
  and an inline four-leaf clover SVG favicon matching the title plate emblem
  (Milestone 97, expanded with bespoke storybook PNGs in Milestone 112). The
  deterministic generator `tools/art/build-brand-icons.ts` builds the custom
  hand-inked storybook four-leaf clover iOS App Icon
  (`ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`,
  1024x1024 opaque 24-bit RGB PNG with zero alpha channel), the seamless
  `#f8edcf` iOS Launch Splash medallion (`Splash.imageset/splash-2732x2732*.png`,
  2732x2732 opaque RGB PNGs), and the PWA icons (`public/icons/icon-512.png`,
  512x512; `public/icons/apple-touch-icon.png`, 180x180).
- Nintendo Switch: deferred. It would be a separate port, so keep content
  portable (Ink, JSON, PNG).
- Language: TypeScript with `strict`. No `any`; avoid `as` casts by modeling
  real shapes and narrowing with type guards.
- Tooling: Vite 8 / Rolldown (dev server and production/harness builds with
  `build.rolldownOptions.output.codeSplitting` into `vendor-pixi`, `vendor-ink`,
  `area-content`, `critter-content` (`content/critters/*` & `content/fixtures/*`,
  priority 19), `audio-scores` (`scores*.ts`, `score-liner-notes.ts`, `stingers.ts`, `footstep-foley.ts`,
  `audio-recipes.ts`, `audio-cue-recipes.ts`, `audio-effects.ts`,
  `audio-playback.ts`, `audio-settings.ts`, `voices.ts`, `voice-catalog.ts`,
  `music-synth.ts`, `music-mix.ts`, `ambience.ts`, `weather-ambience.ts`,
  `home-record-prefs.ts`, `jukebox-favorites.ts`, `postcard-album.ts`, `includeDependenciesRecursively: false`,
  priority 18), `ui-minigames` (`src/ui/{claw,skee,mole,comet,cook,fish,taco,arcade,minigame-weather}*`,
  `includeDependenciesRecursively: false`, priority 18), `ui-journal-modals`
  (`src/ui/journal-*.ts`, `includeDependenciesRecursively: false`, priority 18),
  `ui-overlays` (`src/ui/*`, `includeDependenciesRecursively: false`, priority
  17, dropping below 300 kB so every non-vendor production JS chunk stays under
  340 kB with zero circular chunk warnings, Milestone 264), `render-engine` (`includeDependenciesRecursively: false`, including
  `src/platform/reduced-motion.ts` and `src/platform/weather-prefs.ts` so
  `render-engine` never forms a circular chunk dependency with the
  `index`/`game` entry chunk, priority 16),
  `world-content` (`includeDependenciesRecursively: false`, priority 15),
  `core-engine` (`src/core/*`, `includeDependenciesRecursively: false`, priority
  14, keeping `index` under 200 kB and `core-engine` under 300 kB with zero
  circular chunk dependencies, Milestone 254), and `index`/`game` app chunks,
  keeping every non-vendor production JS chunk under 400 kB and enforced under
  500 kB by `tools/check-dist.ts` via `just build` and audited alongside total
  `public/assets/` weight, per-area decoded RGBA GPU texture footprints (every
  spritesheet atlas strictly `<= 2048x2048` and `index-*.js` strictly `< 360 kB`),
  zero dev-hook leaks, 33-critter (28 stickers) + 27-formation + Levels 1–15 Standard/Gentle
  battle envelopes (`tools/sim/balance.ts`), Reduced Motion / `TextSpeed` / Gentle
  Timing contracts, Ink knot resolution, QA saves, section 1.2 Milo secrecy, and
  full Wave 3 & Phase 8 cross-track cohesion (40 OST tracks, 5 cutscene stingers
  with cycle-free `createReverbImpulse` in `src/platform/music-synth.ts`, 7
  organic surface footsteps, 10 mini-boss Phase-2 signature checks, 110
  5-expression cast portraits, 6 Milo action poses, Meadow Park playground +
  East Road puzzles, 8 Discovery Cards, 4-stage Ask Maddie Wayfinder, 23
  cutscenes, and Weather synergies across Fishing/Garden/Battle) by
  `tools/audit-elevation.ts`, `tests/unit/release-readiness.test.ts`,
  `tests/unit/ship-signoff.test.ts`, and `tests/e2e/ship-signoff.spec.ts`
  (Milestones 154, 177, 197, 229, 230, 253, 254 & 286), Bun (package
  manager and script runner), Node 24 LTS for Node-based tools (`.nvmrc`),
  `just` for tasks. Compiled Ink story JSON lives out of the static JS bundle as
  a runtime-fetched asset at `public/assets/story/main.ink.json` (fetched via
  `loadBrowserContent()` / `fetchStoryJson()` respecting Vite `BASE_URL` and iOS
  Capacitor `./` paths in browser builds, read synchronously from disk via
  `loadStoryFromDisk()` in Bun/Vitest/sim loaders, and checked in `dist` and
  `dist-harness` by `tools/check-dist.ts` alongside linked entry stylesheet
  integrity and zero bundled `story-content*.js` chunks; `tools/ink/compile.ts`
  compiles modular Ink `INCLUDE` files deterministically, Milestone 177 /
  Track E0).
- Approved npm dependencies. Anything else needs the owner's approval first,
  then an update to this list:
  - Runtime: `pixi.js` 8, `inkjs` 2, `@capacitor/core` 8, `@capacitor/ios` 8,
    `@capacitor/preferences` 8 (the 3-slot Storybook Save Bookmarks; owner-approved 2026-10-05).
  - Dev: `typescript`, `vite`, `vitest`, `@playwright/test`,
    `@capacitor/cli` 8, `@types/bun`.
- External tools (not npm dependencies): ImageMagick (art processing), ffmpeg,
  Xcode 27.

## 3. Architecture (locked)

```
src/core/       Pure simulation. No DOM, Pixi, timers, Date, Math.random, or I/O.
src/render/     PixiJS view. Reads core state; never mutates it.
src/ui/         DOM/CSS overlay: dialogue, prompts, menus, journal, HUD.
src/platform/   Input devices, storage, audio, Capacitor glue.
src/dev/        Dev-only harness hook (section 11). Excluded from production builds.
src/main.ts     Composition root that wires core, render, ui, and platform.
content/        Areas, critters, party, fixtures, tunables (JSON); story (Ink).
public/assets/  Runtime art, audio, and compiled story JSON, loaded by URL.
art/            Generation recipes and selected source images (never loaded at runtime).
tools/          Bun scripts: art pipeline, headless sim runner.
tests/          unit/ (Vitest), sim/ (headless scripted runs), e2e/ (Playwright).
ios/            Capacitor iOS project (from Milestone 4).
```

### 3.1 Simulation contract
- Fixed 60 Hz ticks: `step(world, state, input) -> { state, events }`. `world`
  is static content (areas, tunables) loaded by the shell and passed in;
  `input` is one tick's `ActionFrame`.
- `state` is plain JSON-serializable data. The seeded PRNG state lives inside
  `state`.
- Determinism: the same world, initial state, and action frames produce the
  same state hash in Chrome (V8) and in Bun (JavaScriptCore, the engine iOS
  uses).
- Canonical object keys in the state hash use plain JavaScript code-unit
  ordering, never locale-sensitive comparison.
- Core math uses only `+ - * /`, `Math.sqrt`, `Math.abs`, `min`, `max`,
  `floor`, `ceil`, `round`, `trunc`, `sign`, and `Math.imul`. Never
  `Math.sin`, `cos`, `tan`, `atan2`, `pow`, `**`, `exp`, `log`, or `hypot`:
  their results can differ between JavaScript engines.
- Real time drives ticks through an accumulator in `src/main.ts`, at most 5
  ticks per animation frame (extra time is dropped at the cap; the
  `src/core/timing.ts` `drainTicks` function). While an area load is pending,
  the accumulator is reset and no ticks run. In live running play (not paused,
  same area, no door transition), `src/main.ts` passes `previousState` and
  sub-tick `alpha = min(1, accumulator / (1000 / 60))` into `GameView.render`
  to linearly interpolate (`interpolatePoint` in `src/render/camera.ts`) the
  drawn positions of Fae, matching party members, and matching roaming critters
  at 120 Hz for presentation only. When paused in the harness or crossing
  areas, rendering snaps to `alpha = 1`.
- The shell draws the canvas from its own animation-frame callback (Pixi's
  automatic per-frame render is removed). While the harness has the game
  paused, it draws only after something changes: a step or reset, an area
  load, a resize, or a pointer press. Running, it draws every frame.
- Visual-only animation (walk frames, bobbing, text reveal, tweens) derives
  from state and tick and never feeds back into the core.
- `src/core` remains pure. The sole package import exception is `inkjs` in
  `src/core/ink.ts`; Ink is always loaded from a fresh Story per command.
  Core simulation helpers are split cleanly across pure modules
  (`src/core/geometry.ts` for polygon/collision math, `src/core/party.ts` for
  party formation, trail following, and battle party helpers alongside pure
  zero-cycle `src/core/party-slots.ts` extracted in Milestone 320 / Track E19BK
  for canonical party ordering, `restingParty`, `haltedParty`, `segmentClear`,
  `validFollowerPoint`, `hiddenFraction`, `visibleFollowerSlot`, `partySlots`,
  and `spawnParty` re-exported identically through `src/core/party.ts` to keep
  `src/core/party.ts` `< 490` lines and `src/core/party-slots.ts` `< 290` lines,
  `src/core/roam.ts` (`< 500` lines) for recurring critter rolling, wandering,
  sight, touch checks, and `inkFacts` (alongside pure zero-cycle
  `src/core/roam-math.ts`, `< 260` lines, extracted in Milestone 323 / Track
  E19BM for `WILD_GRID`, `WILD_BOX`, `WILD_ATTEMPTS`, `WILD_FACINGS`,
  `solidBox`, `pointClearOfSolids`, `cellPassable`, `roamSegmentClear`,
  `segmentInsideClear`, `reachableFrom`, `isReachablePoint`, `sceneryHidden`,
  `chooseRoamTarget`, and `sendHome`, re-exported identically through
  `src/core/roam.ts`), `src/core/battle-commands.ts` (Milestone 254 / Track
  E19AD, pure zero-cycle extraction of battle command lists, active turn roster,
  treat inventory/tray helpers, flute/lasso assist views, talk helpers, and
  text-reveal utilities, re-exported identically through `src/core/battle-view.ts`
  to keep `src/core/battle-view.ts` `< 580` lines), `src/core/battle-view.ts`
  for pure read-only battle view projection and battle scoring/resolution
  helpers, `src/core/battle-formations-data.ts` (Milestone 267 / Track E19AH,
  pure zero-cycle extraction of the 25-entry `BIOME_FORMATIONS` catalog,
  formation lookups, foe targeting, skill/flute foe calm math, reward summaries,
  and `buildFormationBattle`, re-exported identically through
  `src/core/battle-formations.ts` so `src/core/battle-formations.ts` stays
  `< 500` lines), `src/core/battle-resolve.ts` (Milestone 267 / Track E19AH,
  pure zero-cycle extraction of `CALM_HOOK`, `afterCalm`, `startFormationBattle`,
  `startBattle`, `resolveSoothedPhase`, `resolveRewardPhase`, `resolveRunPhase`,
  `resolveRestPhase`, `resolveBurstCheckDefense`, `tryToolFirstStrike`, and
  `startFirstStrike`, re-exported identically through `src/core/battle.ts` so
  `src/core/battle.ts` stays `< 680` lines and every non-`types.ts` file across
  `src/` stays `< 910` lines), `src/core/battle.ts` for the turn-based calm-down
  battle state machine and treat inventory mutations, re-exporting all public
  battle views, `src/core/cutscene.ts` for the pure 60 Hz deterministic cutscene and
  stage choreography runner (with pure actor, facing, movement, camera-target, effect,
  temp-actor, tick-prep, and sprite-id helpers extracted into zero-cycle
  `src/core/cutscene-actors.ts` in Milestone 269 / Track E19AI, re-exported identically
  through `src/core/cutscene.ts` so `src/core/cutscene.ts` stays `< 600` lines and
  every non-`types.ts` `.ts` file across `src/` stays `<= 900` lines), `src/core/sim-state.ts` for pure initial state
  creation, interaction targeting, solid-area assembly, NPC facing, level-up
  events, and `stableHash`, extracted in Milestone 249 / Track E19AA,
  pure zero-cycle `src/core/sim-dialogue.ts` (`< 360` lines, extracted in
  Milestone 322 / Track E19BL for `FLUTE_KNOT`, `dialogueState`, `runSilentKnot`,
  `afterArrival`, `respawnAtSafeSpot`, `openTalk`, `startDialogue`,
  `openTalkForCutscene`, `closeDialogue`, and `dialogueStep`, re-exported
  identically through `src/core/sim.ts` to keep `src/core/sim.ts` `< 480` lines),
  and pure zero-cycle `src/core/playground-types.ts` (`< 180` lines, extracted
  in Milestone 322 / Track E19BL for declarative playground types, tuning
  constants, `SANDBOX_TREASURES`, `isInteractivePlaygroundKind`, and
  `playgroundPromptLabel`), pure zero-cycle `src/core/playground-poses.ts`
  (`< 220` lines, extracted in Milestone 330 / Track E19BQ for `smoothWave`,
  `swingSeatPose`, `swingCheerSlots`, `slideRiderPose`, `pickSeesawPartner`,
  `seesawPose`, `sandboxTreasureRoll`, and `binocularsVistaCamera`, re-exported
  identically via `src/core/playground.ts` `< 460` lines), pure zero-cycle
  `src/core/npc-conditions.ts` and `src/core/npc-party.ts` (`< 210` lines,
  extracted in Milestone 330 / Track E19BQ for `PartyAttention`,
  `PartyLifeEntry`, `PartyBanterOutcome`, `makePartyBubble`,
  `evaluatePartyBanter`, and `evaluatePartyLife`, re-exported identically via
  `src/core/npc-events.ts` `< 450` lines), pure zero-cycle `src/core/battle-setup.ts`
  (`< 230` lines, extracted in Milestone 335 / Track E19BT for `drawFeelings`, `drawWindUp`,
  `firstEnabledCommand`, `enterOpeningTurn`, `nextTurn`, and `revealBattleInstant`, re-exported
  identically via `src/core/battle.ts` `< 460` lines), pure zero-cycle `src/core/cutscene-types.ts`
  (`< 210` lines, extracted in Milestone 335 / Track E19BT for cutscene timing constants,
  `OpenCutsceneKnot`, `StepResult`, `stepDone`, `FastForwardResult`, `ffDone`, `isCutsceneSeen`,
  `completeWaitingDialogue`, `findTriggeredCutscene`, and `cutsceneView`, re-exported identically
  via `src/core/cutscene.ts` `< 440` lines and `src/core/cutscene-actors.ts`), pure zero-cycle
  `src/core/battle-skills-view.ts` (`< 160` lines, extracted in Milestone 337 / Track E19BU for
  `skillTrayItems`, `firstEnabledSkillIndex`, `usableSkillFeeling`, `skillsCommandSlot`,
  `skillTrayViewForBattle`, `activeSkillViewForBattle`, and `skillCheckHint`, re-exported
  identically via `src/core/battle-skills.ts` `< 440` lines), pure zero-cycle
  `src/core/journal-atlas.ts` (`< 210` lines, extracted in Milestone 337 / Track E19BU for
  `AtlasBusStatus`, `AtlasFilter`, `AtlasBossRef`, `AtlasPinSummary`, `mapLandName`,
  `landStickerProgress`, `landAtlasSummaries`, and `matchesAtlasFilter`, re-exported identically
  via `src/core/journal.ts` `< 390` lines), pure zero-cycle `src/platform/scores-scales.ts`
  (`< 70` lines, extracted in Milestone 337 / Track E19BU for musical scale tables and
  `TRACK_SCALES`, routed into `audio-scores` via `scores(-[a-z0-9]+)?` and re-exported identically
  via `src/platform/voice-catalog.ts` `< 510` lines and `src/platform/voices.ts`), pure zero-cycle
  `src/core/battle-outcomes.ts` (`< 390` lines, extracted in Milestone 341 / Track E19BW for
  `resolveCritterCheck`, `battleCalmXp`, `nextSparkle`, `widenBattleCheck`, `resolveEncoreSparkle`,
  `applyCritterCommandStatuses`, `resolveBurstDefense`, `togetherCalm`, and `answerFeeling`,
  re-exported identically via `src/core/battle-view.ts` `< 220` lines while keeping Milestone 267's
  `src/core/battle-resolve.ts` intact `< 360` lines), zero-cycle `src/content/raw-bundle.ts`
  (`< 240` lines, extracted in Milestone 341 / Track E19BW for static area/prop/surface/fixture JSON
  imports `RAW_AREAS`, `RAW_FIXTURES`, and `RAW_WORLD_BUNDLE`, routed cleanly to `world-content` and
  slimming `src/content/load.ts` `< 370` lines), pure zero-cycle `src/core/decor-visitors.ts`
  (`< 250` lines, extracted in Milestone 343 / Track E19BX for Clubhouse rotating visitors, pure
  decor query helpers, fish catch counts, and basket/ticket exchanges, re-exported identically via
  `src/core/decor.ts` `< 350` lines), pure zero-cycle `src/core/checks-steps.ts` (`< 310` lines,
  extracted in Milestone 343 / Track E19BX for individual battle check steppers `stepPeekaboo`,
  `stepEcho`, `stepTrace`, `stepCharge`, `stepChain`, `stepCatch`, `stepLean`, and `gradeAim`,
  re-exported identically via `src/core/checks.ts` `< 300` lines), alongside modular `src/shell/chrome-mount.ts` (`< 110` lines,
  mounting persistent UI overlay singletons, touch tool buttons, overworld prompt/marks, and
  battle/dialogue chrome rendering), modular zero-cycle `src/shell/lifecycle.ts` (`mountPixiSurface`,
  `startLiveLoop`, `createButtonSwallowTracker`, `createSyncedGameSettings`, `reportBootFailure`,
  `mountOverworldInput`, `createBattlePeekController`, `createShellResetController`,
  Milestones 337 & 350 / Tracks E19BU & E19CB), and modular zero-cycle `src/shell/tick-effects.ts`
  (`< 160` lines, extracted in Milestone 332 / Track E19BR for shell tick gating,
  credits return, level-up queue, arcade record/streak tracking, and post-step
  side effects) paired with `syncOverlayDomFlags` in `src/shell/shell-bindings.ts`
  so `src/main.ts` stays `<= 520` lines, zero-cycle `src/ui/journal-map-inspector.ts` (`< 190`
  lines, extracted in Milestone 346 / Track E19BZ for the Valley Atlas filter bar, inspector card,
  and footer detail renderer, slimming `src/ui/journal-map.ts` `< 420` lines) and zero-cycle
  `src/ui/battle-meter-icons.ts` (`< 175` lines, extracted in Milestone 346 / Track E19BZ for
  inline battle HUD SVG icons, `syncScaledIcons`, `BattleHealthState`, `classifyBattleHealthState`,
  `isLowBattleLife`, `battlePartyHealthAlert`, and `battleLassoIcon`, re-exported identically via
  `src/ui/battle-meters.ts` `< 410` lines) bring every `.ts` module in `src/ui/` strictly `< 530`
  lines, zero-cycle Pixi-free `src/render/overworld-vfx-glints.ts` (`< 240` lines, extracted in
  Milestone 348 / Track E19CA for `BackdropTransform`, `StarGemGlint`, `computeBackdropTransform`,
  `computeLanternBlend`, `computeGlowTransform`, `evaluateStarGemGlints`, and
  `computeOverworldEmoteInputs`, re-exported identically via `src/render/overworld-vfx-math.ts`
  `< 340` lines), zero-cycle `src/render/nav-signposts.ts` (`< 270` lines, extracted in
  Milestone 348 / Track E19CA for `drawPathwayGround`, `arrowBoardPoints`, `buildSignpost`, and
  `pathwaySignature`, slimming `src/render/nav-overlay.ts` `< 310` lines), zero-cycle Pixi-free
  `src/render/overworld-scenery.ts` (`< 200` lines, extracted in Milestone 350 / Track E19CB for
  `INDOOR_AREAS`, `ADULT_NPCS`, `EntityAtlas`, `ShadowTransform`, `FlyerGlowTransform`,
  `FlyerVisual`, `computeFlyerVisual`, `liftShadowScale`, `warmFlashTint`, and `areaEntityAtlases`,
  re-exported identically via `src/render/overworld-render.ts` `< 420` lines), and zero-cycle
  `src/platform/scores-stingers.ts` (`< 295` lines, routed automatically into `audio-scores` via
  `scores(-[a-z0-9]+)?`, extracted in Milestone 350 / Track E19CB for `StingerId`, `STINGER_IDS`,
  `StingerNote`, `StingerArrangement`, and `STINGER_ARRANGEMENTS`, re-exported identically via
  `src/platform/stingers.ts` `< 270` lines) modularize the final hotspots so 100% of non-`types.ts`
  `.ts` files across all of `src/` (all 429 modules, including `src/main.ts` and 100% of `src/core/`)
  enforce a historic 100% global `<= 500`-line architecture gate (tightened in Milestone 363 / Track
  E19CJ from Milestone 361's `<= 510` and Milestone 350's `<= 520` ceilings via the final 7 modular
  trims across `src/dev/console.ts`, `src/main.ts`, `src/platform/voice-catalog.ts`,
  `src/shell/input-shortcuts.ts`, `src/shell/title-flow.ts`, `src/render/vfx-textures.ts`, and
  `src/render/motion.ts`, with zero-cycle headroom splits in Milestone 366 / Track E19CL extracting
  pure formatting/summary helpers into `src/ui/journal-camp-format.ts` (`< 160` lines, routed into
  `ui-journal-modals` via `journal-[a-z-]+\.ts`, re-exported identically from
  `src/ui/journal-camp.ts` `< 370` lines) and overworld-input / battle-peek / shell-reset boot
  controllers into `src/shell/shell-boot.ts` (`< 195` lines, re-exported identically from
  `src/shell/lifecycle.ts` `< 340` lines), plus Milestone 367 / Track E19CM extracting pure
  Pixi-free overworld camera, viewport, area-eviction, lantern visual, and dark-reveal projections
  into zero-cycle `src/render/view-camera.ts` (`< 225` lines, routed into `render-engine`,
  re-exported identically from `src/render/view-projections.ts` `< 310` lines), and Milestone 370 /
  Track E19CO extracting the pure track-titles / album-liner-notes / jukebox metadata catalog into
  zero-cycle `src/core/music-catalog.ts` (`< 240` lines, routed into `core-engine`, re-exported
  identically from `src/core/music.ts` `< 300` lines) plus Web Audio synthesis primitives, stereo
  reverb impulse, and sustained voice schedulers (`bass`/`pad`/`chip`) into zero-cycle
  `src/platform/scores-synth.ts` (`< 240` lines, routed automatically into `audio-scores` via
  `scores(-[a-z0-9]+)?`, re-exported identically from `src/platform/music-synth.ts` `< 340` lines),
  and Milestone 371 / Track E19CP extracting pure Pixi-free title-screen clock, camera drift,
  entity idle breathing, and ambient particle math into zero-cycle `src/render/title-life-math.ts`
  (`< 245` lines, routed into `render-engine`, re-exported identically from `src/render/title-life.ts`
  `< 280` lines) plus static backdrop/fade/dark-reveal, weather-atmosphere, and scene-graph layer
  mounting helpers into zero-cycle `src/render/view-helpers.ts` (`< 120` lines, routed into
  `render-engine`, slimming `src/render/view.ts` `498 -> < 430` lines), and Milestone 373 / Track
  E19CQ extracting the pure Pixi-free Spin-Snag VFX palette and emitter (`RAINBOW_LASSO_COLORS`,
  `SpinSnagColors`, `SPIN_SNAG_COLORS`, `SpinSnagMotion`, `emitSpinSnagVfx`) into zero-cycle
  `src/render/battle-vfx-spin.ts` (`< 180` lines, routed into `render-engine`, re-exported
  identically from `src/render/battle-vfx-checks-v2.ts` `494 -> < 345` lines) plus self-contained
  battle-stage sprite/pool/indicator/shadow helpers (`BattleBackdropBounds`, `makeShadowSprite`,
  `makeSpritePool`, `makeUnderlaySprite`, `applyMoodSprite`, `hideTail`,
  `initBattleStageIndicators`, `applyFoeShadowSprite`, `updateStageIndicator`, `paintPooledSprite`)
  into zero-cycle `src/render/battle-stage-helpers.ts` (`< 120` lines, routed into `render-engine`,
  re-exporting `BattleBackdropBounds` & `makeShadowSprite` identically from
  `src/render/battle-stage-render.ts` `496 -> < 420` lines), and Milestone 374 / Track E19CR
  extracting pure zero-cycle party vitals primitives (`PLAIN_SNACK_ENERGY`, `PLAIN_SNACK_STAMINA`,
  `treatMagicValue`, `treatStaminaValue`, `battleRosterIds`, `memberXp`, `memberLevel`,
  `maxMemberVitals`, `currentMemberVitals`, `maxLife`, `maxEnergy`, `maxMagic`, `currentLife`,
  `currentEnergy`, `currentMagic`, `withVitals`, `withMemberVitals`, `withPartyVitals`,
  `partyVitalsSnapshot`, `partyRestHealTotals`) into `src/core/vitals-party.ts` (`< 240` lines,
  routed into `core-engine`, re-exported identically from `src/core/vitals.ts` `491 -> < 290` lines)
  plus pure zero-cycle fishing types, wave math, catch picker, and catalog summary (`FishPhase`,
  `FishGame`, `FishCatalogSlot`, `FishView`, `newFish`, `pickFishCatch`, `fishAimPower`,
  `fishWavePosition`, `fishCatalogSummary`, `catchById`, `rollGap`) into `src/core/fish-math.ts`
  (`< 210` lines, routed into `core-engine`, re-exported identically from `src/core/fish.ts`
  `487 -> < 310` lines), bringing every non-`types.ts` module in `src/core/` strictly `<= 490` lines),
  and Milestone 376 / Track E19CS extracting self-contained Journal Options types, callback
  binders, control-reference formatters, and slider/button/row widget builders (`JukeboxMeta`,
  `JournalInputMode`, `JournalControlTools`, `JournalControlsTools`, `JournalControlsLines`,
  `JournalOptionsView`, `JournalOptionsCallbacks`, `JournalOptionsHandlers`,
  `defaultOptionsCallbacks`, `bindOptionsCallbacks`, `journalControlsLines`, `formatJukeboxLabel`,
  `syncSlider`, `wireSlider`, `makeJournalButton`, `syncOptionToggle`, `textSpeedLabel`,
  `makeOptionRow`) into zero-cycle `src/ui/journal-options-controls.ts` (`< 270` lines, routed
  automatically into `ui-journal-modals`, re-exported identically from `src/ui/journal-options.ts`
  `486 -> < 260` lines, bringing every module in `src/ui/` strictly `<= 485` lines),
  and Milestone 377 / Track E19CT extracting pure DOM-free discovery unlock detection and
  snapshot diffing (`DiscoveryWorld`, `ObserveSnapshot`, `detectUnlockedDiscoveries`,
  `diffNewDiscoveries`, `snapshotMatches`, `captureSnapshot`) into zero-cycle
  `src/shell/discoveries-detect.ts` (`< 150` lines, re-exported identically from
  `src/shell/discoveries.ts` `488 -> < 370` lines) plus pure zero-cycle story-hint route
  formatting and types (`StoryHint`, `StoryHintWorld`, `StoryHintState`, `areaDisplayName`,
  `formatWhereNext`) into `src/core/story-hint-format.ts` (`< 115` lines, routed into
  `core-engine`, re-exported identically from `src/core/story-hint.ts` `486 -> < 395` lines,
  bringing every non-`types.ts` module in `src/core/` strictly `<= 480` lines),
  and Milestone 379 / Track E19CU adding shared `isModalDismissKey` in `src/ui/journal-nav.ts`
  for 100% universal unmodified `Backspace` back-navigation and `Cmd`/`Ctrl`/`Alt` OS-modifier
  safety across all 13 Journal child modals (`journal-chronicle`, `journal-bestiary`,
  `journal-cast`, `journal-jukebox`, `journal-skill-book`, `journal-badges`,
  `journal-postcards` grid & lightbox, `journal-weather`, `journal-encore`, `journal-ribbons`,
  `journal-hearts` grid & spotlight, `journal-arcade`, `journal-gems-ledger`) plus Field
  Treasures Hub (`isTreasuresDismissKey` in `src/ui/journal-treasures-card.ts`) and platform
  `Keyboard` OS-modifier chord protection (`src/platform/keyboard.ts` ignoring non-`Escape`
  `Ctrl`/`Meta`/`Alt` chords so `Ctrl+X`/`Cmd+R` never leak into `cancel`/action edges), while
  extracting the self-contained Gamepad polling loop (`createGamepadShortcutsPoller` and
  `ShortcutJournalControl` / `ShortcutGamepadSource` / `ShortcutEncoreControl` /
  `ShortcutDecorControl` / `GamepadShortcutsDeps` / `GamepadShortcutsOptions`) into zero-cycle
  `src/shell/input-gamepad.ts` (`< 190` lines, re-exported identically from
  `src/shell/input-shortcuts.ts` `495 -> < 370` lines) and procedural Canvas2D VFX texture shape
  builders (`STAR_GEM_CHARM_SPEC`, `makeCanvas`, `toTexture`, `buildContactShadow`,
  `buildSoftGlow`, `buildSparkle`, `buildStarGemCharm`, `buildPetal`, `buildWaterGlint`,
  `buildMistWisp`) into zero-cycle `src/render/vfx-textures-shapes.ts` (`< 235` lines, routed
  automatically into `render-engine`, re-exported identically from `src/render/vfx-textures.ts`
  `485 -> < 290` lines),
  and Milestone 380 / Track E19CV completing Steam Deck / Gamepad Photo Mode Postcard Corner
  Stamps (`D-Pad Left` / `D-Pad Right` cycling `stepPostcardStamp(±1)` via
  `GamepadShortcutsDeps.onCyclePhotoStamp` in `src/shell/input-gamepad.ts` `< 190` lines while
  `LB`/`RB` retains live sky weather cycling), Postcard Scrapbook Album (`src/ui/journal-postcards.ts`
  `< 345` lines, Grid & Lightbox) & Ending Credits (`src/ui/credits.ts` `< 330` lines, live
  `.credits-frame-live` `"Postcard stamp: <Label>"` announcement & paper-flip foley) `T`/`Shift+T`
  stamp cycling, and extracting pure Pixi-free zero-cycle NPC living-idle and turn-squash pose math
  (`MotionPose`, `idleBreathing`, `fairyHover`, `npcLivingPose`) into `src/render/motion-npc.ts`
  (`< 230` lines, routed automatically into `render-engine`, re-exported reference-identically
  from `src/render/motion.ts` `484 -> < 275` lines) enforcing a permanent `<= 475`-line
  `src/render/` architecture gate across every renderer module,
  and Milestone 382 / Track E19CW extending Steam Deck / Gamepad `D-Pad Left`/`Right` Postcard
  Corner Stamp cycling (`stepPostcardStamp(±1)` in `src/shell/input-gamepad.ts` `< 190` lines)
  to Ending Credits with live `.credits-frame-live` `subscribePostcardStamp` announcements in
  `src/ui/credits.ts` (`< 330` lines, zero double announcements on keyboard `T`/`Shift+T`, while
  `LB`/`RB` retains stationery frame cycling and `D-Pad Up`/`Down` scrolls the cast roll),
  adding Postcard Scrapbook Album Lightbox unmodified `Home`/`End` first/last postcard jumps in
  `src/ui/journal-postcards.ts` (`< 345` lines, preserving action-bar focus parity), and
  extracting zero-cycle `src/ui/encore-shrine-detail.ts` (`< 160` lines, re-exported
  reference-identically `===` from `src/ui/encore-shrine.ts` `482 -> < 350` lines) and zero-cycle
  `src/ui/workbench-garden.ts` (`< 180` lines, re-exported reference-identically `===` from
  `src/ui/workbench-panels.ts` `479 -> < 330` lines, both routed cleanly into `ui-overlays`)
  enforcing a permanent `<= 480`-line `src/ui/` architecture gate across every UI module,
  and Milestone 384 / Track E19CX extending unmodified `Home`/`End` first/last item jumps to both
  the Heart-to-Heart Keepsake Memory Spotlight (`jumpSpotlight` in `src/ui/journal-hearts.ts`
  `< 260` lines) and Journal Field Note Inspection (`jumpInspectedItem` in
  `src/ui/journal-field-note-data.ts` wired into `src/ui/journal-field-note.ts` `< 450` lines),
  plus extracting 100% pure zero-cycle party roster, boss set-piece, calmed-species & NPC
  visibility query helpers (`battleParty`, `partyCommand`, `isSpeciesCalmed`, `BOSS_SET_PIECES`,
  `calmedFact`, `bossesCalmedCount`, `npcVisible`, `partyLeader`) into `src/core/party-facts.ts`
  (`< 130` lines, routed into `core-engine`, re-exported reference-identically `===` from
  `src/core/party.ts` `478 -> < 370` lines) enforcing a permanent `<= 475`-line `src/core/`
  architecture gate across all non-`types.ts` core modules, and extracting dev-only zero-cycle
  story/collection/save command helpers into `src/dev/console-commands.ts` (`< 180` lines, strictly
  inside `src/dev/` with zero production `dist/` leaks, re-exported reference-identically `===`
  from `src/dev/console.ts` `480 -> < 340` lines),
  and Milestone 386 / Track E19CY completing 100% WCAG 2.1.1 keyboard (`Enter`/`Space` with
  `preventDefault` + `stopPropagation` + repeat guard) and VoiceOver/Switch Control (`click`
  with `event.detail === 0`, zero mouse double-fire) activation parity across ALL five
  interactive battle-check `<button>` families (`.battle-which-one-cup`, `.battle-whack-slot`,
  `.battle-spin-snag-petal`, `.battle-spin-snag-btn` in `src/ui/battle-checks-v2.ts`, and
  `.battle-echo-chime` in `src/ui/battle-checks.ts`) via shared pure DOM helper
  `bindAccessibleActionButton` in zero-cycle `src/ui/battle-checks-v2-meta.ts` (`< 180` lines,
  routed into `ui-overlays`, re-exported reference-identically `===` alongside `WHACK_SLOT_META`,
  `SPIN_PETALS`, `whackKeyCap`, `spinSnagButtonLabel`, `whichOnePhaseLabel`, and v2 view/callback
  types from `src/ui/battle-checks-v2.ts` `476 -> < 340` lines), plus extracting self-contained
  battle command preview, feeling badge, and ally-target expression/label builders (`drawFeeling`,
  `battleCommandPreview`, `allyTargetPortraitExpression`, `formatAllyTargetLabel`,
  `isPartyCastId`, and command/treat/ally view types) into zero-cycle
  `src/ui/battle-command-icons.ts` (`< 190` lines, routed into `ui-overlays`, re-exported
  reference-identically `===` from `src/ui/battle-command-menu.ts` `477 -> < 350` lines)
  enforcing a permanent `<= 475`-line `src/ui/` architecture gate across every UI module,
  and Milestone 388 / Track E19CZ completing W3C ARIA 1.2 APG Slider `PageUp`/`PageDown`
  support, `event.stopPropagation()` bubble isolation (preventing slider arrow/`Home`/`End`/
  `PageUp`/`PageDown` keys from bubbling to `window` and flipping the Journal page away from
  `NOTES`/`OPTIONS`), and OS-modifier (`Ctrl`/`Meta`/`Alt`) chord safety in `wireSlider`
  (`src/ui/journal-options-controls.ts` `< 270` lines, with structural `SliderControlTarget` /
  `SliderValueTarget` / `SliderKeyEvent` contracts), plus the final two modular trims — compacting
  score headers in `src/platform/scores-town.ts` (`479 -> <= 470` lines, bit-for-bit identical
  musical data) and delegating boot platform/service wiring (`createBootPlatform`, `mountBootInputs`,
  `mountBootServices`) into `src/shell/shell-boot.ts` (`< 195` lines) and `src/shell/lifecycle.ts`
  (`< 360` lines) so `src/main.ts` drops to `<= 470` lines — enforcing a historic 100% global
  `<= 475`-line architecture gate across ALL 460+ non-`types.ts` `.ts` modules in `src/`
  (including `src/main.ts`!),
  and Milestone 391 / Track E19DB adding Field Treasures Hub unmodified `Digit1`–`Digit9` instant
  shelf album launch (`modalDigitIndex` in `src/ui/journal-treasures-card.ts` `< 270` lines) plus
  OS-modifier (`Ctrl`/`Meta`/`Alt`) safety on `[`/`]` (`BracketLeft`/`BracketRight`) so browser
  back/forward chords never hijack the shelf, alongside two pure zero-cycle headroom splits —
  extracting the DOM-free rich-text markup parser, types, and typewriter progress math
  (`MAX_PAUSE_BEATS`, `isRichTextColor`, `parseRichText`, `stripRichText`,
  `resolveRichTextProgress`) into `src/ui/rich-text-parser.ts` (`< 315` lines, routed into
  `ui-overlays`, re-exported reference-identically `===` from `src/ui/rich-text.ts`
  `472 -> < 205` lines) and extracting pure puzzle goal evaluation, pressure-plate activation,
  and area-state helpers (`DEFAULT_PLATE_RADIUS`, `isPuzzleSolved`, `isPressurePlateActive`,
  `clearPuzzleArea`, `resolveOverworldMove`, `pruneAreaState`, `evaluatePuzzleGoals`) into
  `src/core/puzzles-goals.ts` (`< 210` lines, 100% pure, routed into `core-engine`, re-exported
  reference-identically `===` from `src/core/puzzles-queries.ts` `473 -> < 340` lines),
  and Milestone 392 / Track E19DC completing 100% Shell & Journal OS-modifier
  (`Ctrl`/`Meta`/`Alt`) safety across all global/Photo/Journal shortcuts (`if (!noMod && event.code !== "Escape") return;` in `src/shell/input-shortcuts.ts` plus `noMod` guard on Journal focus arrow keys, and `if (event.ctrlKey || event.metaKey || event.altKey) return;` before vertical scroll & horizontal/page-flip `Arrow`/`a`/`d` handling in `src/ui/journal-nav.ts`) so OS/browser chords (`Cmd+P`/`Ctrl+P`, `Cmd+T`/`Ctrl+T`, `Cmd+W`/`Ctrl+W`, `Cmd+F`/`Ctrl+F`, `Cmd+G`/`Ctrl+G`, `Cmd+H`/`Ctrl+H`, `Cmd+B`/`Ctrl+B`, `Cmd+I`/`Ctrl+I`, `Cmd+[`/`Cmd+]`, `Cmd+A`/`Cmd+D`) never hijack game actions while `Escape` always works, adding unmodified `Backspace` exit parity for Battle Field Guide Peek (`src/shell/input-shortcuts.ts`) and Photo Mode (`photoKeyAction("Backspace") === "exit"` in `src/shell/overlay-gates.ts` `< 220` lines), alongside two 100% pure zero-cycle `core-engine` headroom splits — extracting Encore Star-Challenge check-speed modifier helpers (`blendInt`, `briskCheckSpec`, `applyEncoreCheckSpec`) into `src/core/encore-checks.ts` (`< 195` lines, re-exported `===` from `src/core/encore.ts` `472 -> < 290` lines) and extracting Check-v2 view projection & hint helpers (`CheckV2State`, `whichOneSlotsAfter`, `whichOneTargetSlot`, `viewCheckV2`, `checkHintV2`) into `src/core/checks-v2-view.ts` (`< 140` lines, re-exported `===` from `src/core/checks-v2.ts` `472 -> < 365` lines),
  and Milestone 394 / Track E19DD completing 100% W3C ARIA 1.2 `role="button"` `Enter`/`Space` bubble-isolation (`event.stopPropagation()`) and `!event.repeat` guard parity across every focusable custom `role="button"` control (`src/ui/battle.ts` `.battle-calm` `<= 470` lines so focused `Enter`/`Space` opens Field Guide Peek without bubbling into global `Keyboard` `GAME_KEYS`, `src/ui/journal-shelves.ts` `.journal-slot.is-inspectable`, `src/ui/journal-map.ts` `.journal-map-land.is-revealed`, `src/ui/hud-hints.ts` `.hud-hint`, and `src/ui/credits.ts` `postcardFigure`), adding unmodified `Backspace` dismiss parity to Ending Credits (`src/ui/credits.ts` `< 330` lines, ignoring `Ctrl`/`Meta`/`Alt` chords), and trimming the final 3 files above 470 lines (`src/core/battle-formations-data.ts`, `src/platform/voice-catalog.ts`, `src/shell/title-flow.ts`, each `<= 468` lines with zero behavioral/data/hash changes) to enforce a permanent 100% global `<= 470`-line architecture gate across ALL non-`types.ts` `.ts` modules in `src/` (including `src/main.ts`!),
  and Milestone 396 / Track E19DE adding unmodified `KeyH` jump-to-current-Land (`★ Here` card auto-scroll) and `noMod` OS-modifier scroll-key safety (`Ctrl`/`Meta`/`Alt` ignored on `ArrowUp`/`ArrowDown`/`PageUp`/`PageDown`/`Home`/`End`) in World Explorer Atlas (`src/ui/journal-world-atlas.ts` `< 320` lines), alongside three zero-cycle headroom splits — extracting Chef Mateo's Taco Truck stage sub-renderers (`createTacoFrameCache`, `createTacoTicket`, `renderTacoTicket`, `createTacoHud`, `renderTacoHud`, `createTacoOrderBanner`, `renderTacoOrderBanner`, `renderTacoAssembly`) into `src/ui/taco-stage.ts` (`< 175` lines, routed into `ui-minigames`, slimming `src/ui/taco.ts` `470 -> < 340` lines), extracting procedural ground textures and grass/footstep sprite pool allocation (`getGroundTextures`, `createGrassTuftPool`, `createFootstepPool`) into `src/render/ground-reactivity-pools.ts` (`< 170` lines, routed into `render-engine`, slimming `src/render/ground-reactivity.ts` `470 -> < 340` lines), and extracting the floating Paper-Mario battle popups DOM controller (`createBattlePopupsLayer`) into `src/ui/battle-popups.ts` (routed into `ui-overlays`, zero imports from `./battle`, slimming `src/ui/battle.ts` `469 -> < 365` lines) — enforcing permanent `<= 465`-line architecture gates across EVERY `.ts` file in `src/ui/` and `src/render/`,
  and Milestone 397 / Track E19DF adding OS-modifier (`Ctrl`/`Meta`/`Alt`) safety (`if (!noMod && code !== "Escape") return false;`) and unmodified `Home`/`End` first/last focus jump (`focusEdge`) to Inventor Workbench (`src/ui/workbench.ts` `<= 452` lines), adding OS-modifier (`Ctrl`/`Meta`/`Alt`) safety to Journal OPTIONS Music Box `jukebox` `ArrowLeft`/`ArrowRight` stepping and `!event.repeat` guard to `nowPlaying` `Enter`/`Space` reset (`src/ui/journal-options.ts` `< 260` lines), alongside two zero-cycle headroom splits — extracting the hand-inked 64×64 SVG icon catalog and portrait badge builders (`DiscoveryIconKind`, `DISCOVERY_ICON_MARKUP`, `createIconSvg`, `createPortraitBadge`) into `src/ui/discovery-card-art.ts` (`< 175` lines, routed into `ui-overlays`, zero imports from `./discovery-card`, slimming `src/ui/discovery-card.ts` `461 -> < 310` lines) and extracting the Pixi-free coastal, island, and woods outdoor particle evaluator (`COASTAL_ATMOSPHERE_AREAS`, `evaluateCoastalAtmosphere`) into `src/render/atmosphere-coastal.ts` (`< 190` lines, routed into `render-engine`, zero imports from `./atmosphere-outdoor`, re-exported `===` from `src/render/atmosphere-outdoor.ts` `463 -> < 310` lines) — enforcing permanent `<= 460`-line architecture gates across EVERY `.ts` file in `src/ui/` and `src/render/`,
  and Milestone 399 / Track E19DG adding 100% universal Journal overlay and spread OS/browser chord passthrough (`if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;` at the top of `handleKeydown` in `src/ui/journal-field-note.ts` `< 450` lines and `if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return;` before `host.handleOverlayKeydown(event)` in `src/ui/journal-nav.ts` `<= 460` lines) so non-`Escape` `Ctrl`/`Meta`/`Alt` chords (`Ctrl+PageUp`/`PageDown`, `Cmd+ArrowLeft`/`ArrowRight`, `Ctrl+ArrowDown`, `Cmd+R`/`T`/`W`/`C`) pass straight through without calling `preventDefault()` across all 14 Journal child modals (including Bestiary), Field Treasures Hub, Field Note inspection, and Journal spreads, alongside the final 4 tiny trims (`src/main.ts`, `src/core/battle-formations-data.ts`, `src/shell/title-flow.ts`, and `src/platform/scores-expansion.ts`, each `<= 458` lines with zero behavioral, audio, or replay-hash changes) enforcing a permanent 100% global `<= 460`-line architecture gate across ALL non-`types.ts` `.ts` modules in `src/` (including `src/main.ts`!),
  and Milestone 401 / Track E19DH adding unmodified, non-repeating `Backspace` dismiss parity to Ask Maddie's Wayfinder Bubble (`isMaddieHintDismissKey` accepting unmodified, non-repeating `Escape` or `Backspace` while ignoring `Ctrl`/`Meta`/`Alt` chords and repeats) alongside two zero-cycle headroom splits — extracting `MaddieHintDismissKeyEvent`, `formatMaddieRouteBreadcrumbs`, `isMaddieHintDismissKey`, `pawCompassIcon`, and `butterflyBadgeIcon` (every `<svg>` carrying `aria-hidden="true"` and zero `<text>` nodes) into `src/ui/maddie-hint-icons.ts` (`< 175` lines, routed into `ui-overlays`, zero imports from `./maddie-hint`, re-exported `===` from `src/ui/maddie-hint.ts` `459 -> < 340` lines) and extracting pure multi-foe target synchronization, status routing, and opening Charm Pin badge helpers (`syncBattleTarget`, `updateTargetFoe`, `applyMultiFoeStatuses`, `applyFormationStartBadges`) into `src/core/battle-formations-rules.ts` (`< 180` lines, routed into `core-engine`, zero imports from `./battle-formations`, re-exported `===` from `src/core/battle-formations.ts` `459 -> < 325` lines) — enforcing a permanent `<= 455`-line `src/ui/` architecture gate alongside the 100% global `<= 460`-line `src/` gate and the Landmark 400-Milestone Full-Repo Ship-Readiness Certification Gate (54+ playable areas, 41+ critters/bosses, 36+ stickers, 16+ Encore bosses, 20+ Party Skills, 37+ Spatial Puzzles, 40+ OST tracks, 5 stingers, and 0 Milo §1.2 secrecy leaks),
  and Milestone 402 / Track E19DI adding unmodified, non-repeating `KeyL` live OST theme preview shortcut (`!event.repeat && noMod && (key === "l" || key === "L")` invoking enabled visible `.journal-atlas-spot-play` with `stop()`) and `!event.repeat` guard on Spotlight `Enter`/`Space` active button clicks in World Explorer Atlas (`src/ui/journal-world-atlas.ts` `< 320` lines), alongside two zero-cycle headroom splits — extracting puzzle prop entry types, `bellStyleTint`, `createEmptyPuzzleProps`, and `mountAreaPuzzleProps` into `src/render/puzzles-render-props.ts` (`< 160` lines, routed into `render-engine`, zero imports from `./puzzles-render`, re-exported `===` from `src/render/puzzles-render.ts` `457 -> < 340` lines) and extracting archetype dialogue voice presets (`NARRATION_VOICE`, `FALLBACK_VOICE`, `FAIRY_VOICE`, `MYSTERY_VOICE`, `BIRD_CRITTER_VOICE`, `BOOPY_CRITTER_VOICE`, `BOUNCY_CRITTER_VOICE`), `EXTENDED_NAMED_VOICES`, `VOICE_ALIASES`, and critter keyword lists (`BIRD_KEYWORDS`, `BOOPY_KEYWORDS`, `BOUNCY_KEYWORDS`) into `src/platform/scores-voices.ts` (`< 200` lines, routed automatically into `audio-scores` via `scores(-[a-z0-9]+)?`, zero imports from `./voice-catalog`, re-exported `===` from `src/platform/voice-catalog.ts` `459 -> < 310` lines) — enforcing a permanent `<= 455`-line `src/render/` architecture gate alongside the permanent `<= 455`-line `src/ui/` gate and `<= 460`-line global `src/` gate,
  and Milestone 404 / Track E19DJ adding shared pure 2D grid keyboard navigation (`stepGridCardIndex(currentIndex, count, key, cols)` exported from `src/ui/journal-nav.ts` `<= 455` lines) wired into World Explorer Atlas Grid mode (`src/ui/journal-world-atlas.ts` `< 320` lines) so unmodified `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`/`Home`/`End` focus-step across revealed `.journal-world-atlas-item[data-revealed="true"][tabindex="0"]` cards in the 2-column grid (falling back cleanly to `applyModalScrollKey([grid, card], key)` when no revealed cards are shown, such as on an uncharted fog Land filter, while `PageUp`/`PageDown` scroll directly), letting keyboard players navigate `Arrow` -> `Enter` -> `L` -> `Backspace` across all 54 areas with zero mouse input, alongside the final 5 tiny trims (`src/platform/scores-town.ts`, `src/shell/title-flow.ts`, `src/platform/scores-expansion.ts`, `src/main.ts`, and `src/core/battle-formations-data.ts`, each `<= 452` lines with zero behavioral, audio, or replay-hash changes) enforcing a permanent 100% global `<= 455`-line architecture gate across ALL non-`types.ts` `.ts` modules in `src/` (including `src/main.ts`!),
  and Milestone 405 / Track E19DK fixing the filtered-grid negative-modulo `ArrowUp` bug across ALL 7 Journal 2D grid modals (`journal-chronicle.ts`, `journal-encore.ts`, `journal-ribbons.ts`, `journal-hearts.ts`, `journal-gems-ledger.ts`, `journal-arcade.ts`, and `journal-world-atlas.ts`) by replacing duplicated inline `(idx - cols + len) % len` ternaries (which produced negative indices whenever `len < cols`, e.g. `Earned · 3` on a 4-column Dream Encore grid or `Earned · 2` on a 5-column Merit Ribbons grid) and dead `stepArcadeCardIndex` with shared Euclidean-modulo `stepGridCardIndex(idx, len, key, cols)` from `src/ui/journal-nav.ts` (and resolving computed CSS `gridTemplateColumns` in `gridColumnCount` inside `src/ui/journal-encore-art.ts` so filtered single-row grids keep true desktop column counts), alongside a pure zero-cycle `src/core/roam-interact.ts` (`< 150` lines, routed into `core-engine`, extracting `setPieceOut`, `presentCritters`, `battleFoe`, `touchingCritter`, and `targetInteractable` and re-exporting them `===` from `src/core/roam.ts` `< 340` lines) plus clean headroom trims on `src/core/sim.ts` (`<= 450` lines) and `src/ui/journal.ts` (`<= 445` lines) enforcing permanent `<= 450`-line architecture gates across 100% of non-`types.ts` `src/core/*.ts` and 100% of `src/ui/*.ts` (alongside the 100% global `<= 455`-line `src/` gate),
  and Milestone 407 / Track E19DL completing 100% 10-of-10 Journal 2D card-grid Euclidean-modulo `ArrowUp` closure by migrating the final 3 modals (`src/ui/journal-postcards.ts` `< 345` lines, `src/ui/journal-jukebox.ts` `< 360` lines, and `src/ui/journal-skill-book.ts` `< 340` lines) onto shared `stepGridCardIndex(idx, len, key, cols)` from `src/ui/journal-nav.ts` (eliminating negative-index `ArrowUp` breakage on 1–2-card Postcard Scrapbook 3-column desktop grids and 1-track `♥ Favorites` 2-column Soundtrack Album grids), alongside the final 3 tiny formatting trims (`src/render/battle-choreography.ts` `<= 448` lines, `src/platform/music.ts` `<= 448` lines, and `src/render/npc-life.ts` `<= 448` lines, zero behavioral, visual, audio, or replay-hash changes) enforcing a historic 100% global `<= 450`-line architecture gate across ALL non-`types.ts` `.ts` modules in `src/` (including `src/main.ts`!),
  and Milestone 409 / Track E19DM adding Valley Chronicle Tab 5 (`Puzzles`) vertical keyboard flow (`Tab Bar <-> 6-Pill Puzzle Filter Bar <-> Cards`: pressing `ArrowDown` from the Tab Bar focuses the active `.journal-puzzle-filter[aria-pressed="true"]` pill, `ArrowDown` from a Puzzle Filter Pill steps into `tiles[0]`, and `ArrowUp` from a Puzzle Filter Pill returns directly to the active Tab button) and unmodified non-repeating `F` / `Shift+F` quick filter cycling (`+1` on `F`, `-1` on `Shift+F` across all 6 `PUZZLE_FILTERS` pills via `pBtns[nextIdx]?.click()`) in `src/ui/journal-chronicle.ts` (`< 340` lines), alongside two pure zero-cycle headroom splits — extracting Harmony Flute Shrine Bell Wheel rules (`openFluteWheel`, `stepFluteWheel`, `frozenBase`, `chooseToDirection`, `FLUTE_WHEEL_STATUS_TICKS`) into 100% pure zero-cycle `src/core/puzzles-flute.ts` (`< 160` lines, routed into `core-engine`, zero imports from `./puzzles`, re-exported `===` from `src/core/puzzles.ts` `449 -> < 320` lines) and extracting Pixi-free Beach Ball Sandbox physics & Pebble Skipping simulation (`BEACH_BALL_*`, `BeachBallState`, `createBeachBallState`, `stepBeachBall`, `PEBBLE_SKIP_*`, `PebbleSkip*`, `findPebbleSkipSpot`, `createPebbleSkip`, `stepPebbleSkip`, `isOverworldActionOpen`) into zero-cycle `src/render/micro-delights-beach.ts` (`< 235` lines, routed into `render-engine`, zero Pixi imports, zero imports from `./micro-delights`, re-exported `===` from `src/render/micro-delights.ts` `448 -> < 245` lines) with zero behavioral, visual, audio, or replay-hash changes,
  and Milestone 410 / Track E19DN adding Cast Yearbook (22 characters, `src/ui/journal-cast.ts` `<= 320 < 360` lines) and Strategy Bestiary (36 critters, `src/ui/journal-bestiary.ts` `< 360` lines) unmodified `Home`/`End` first/last roster jump parity (`jumpEntry("first" | "last")` focusing and scrolling `[data-cast-id]` / `[data-bestiary-id]` into view, falling back cleanly to `applyModalScrollKey([detail, roster], key)` when already at the edge or on a 1-item filtered list) and `!event.repeat` repeat-safe `Enter`/`Space` active button click parity inside `card`, alongside a pure zero-cycle headroom split — extracting Pixi-free Snack / Specialty Treat / Favorite-Treat battle theater choreography (`SnackTheaterKind`, `classifySnackTheater`, `applySnackTheater`, plus shared `RAINBOW_HEARTS`, `SPARKLE_TINTS`, `clamp01`, `emitVfx`, and `radialBurst`) into zero-cycle `src/render/battle-theater-snack.ts` (`< 195` lines, routed into `render-engine`, zero Pixi imports, zero imports from `./battle-theater`, re-exported `===` from `src/render/battle-theater.ts` `448 -> < 290` lines) with zero core, visual, audio, or replay-hash changes,
  and Milestone 414 / Track E19DP adding Backpack Charm Pins unmodified non-repeating 1-key smart loadout preset hotkeys (`L` -> `"lucky"`, `S` -> `"sparkle"`, `C` -> `"cozy"` beside `!event.repeat`-guarded `U` Unpin All in `src/ui/journal-badges.ts` `<= 360` lines), upgrading Ranger Fern's Valley Sky Almanac (`src/ui/journal-weather.ts` `< 190` lines) to true 2D `3×2` desktop / `2×3` phone grid navigation via shared `stepGridCardIndex` and repeat-safe `modalDigitIndex` (unifying 11-of-11 Journal 2D card-grid modals onto `stepGridCardIndex`), alongside two zero-cycle headroom splits — extracting Inventor Workbench shell/header/toolbar chrome and pure tab/feedback/signature helpers (`WORKBENCH_TABS`, `WORKBENCH_TAB_SPECS`, `stepWorkbenchTab`, `workbenchFeedbackEffect`, `workbenchHapticKind`, `workbenchRenderSignature`, `buildWorkbenchShell`, `buildWorkbenchHeader`, `buildWorkbenchToolbar`) into `src/ui/workbench-chrome.ts` (`< 140` lines, routed into `ui-overlays`, zero imports from `./workbench`, re-exported `===` from `src/ui/workbench.ts` `450 -> < 345` lines) and extracting the QA Console Cheats tab builder (`TOOL_BUTTONS`, `SUPPLY_SLIDERS`, `ACTION_BUTTONS`, `buildCheatsTab`) into dev-only `src/dev/qa-cheats-tab.ts` (zero imports from `./qa`, alongside existing `src/dev/qa-console-ui.ts` `218 < 220` lines, re-exported `===` from `src/dev/qa.ts` `446 -> < 230` lines with zero production leaks) — with zero core, visual, audio, or replay-hash changes,
  and Milestone 415 / Track E19DQ completing 100% static + dynamic W3C ARIA 1.2 `role="progressbar"` initialization across ALL 11 progressbar widgets in `src/ui/` by adding static `aria-valuenow="100"` and `aria-label="Critter fizz"` at creation on `.battle-calm-track` (`src/ui/battle.ts`) and `.battle-foe-track` (`src/ui/battle-foes.ts`) alongside their dynamic render updates, restoring `tests/e2e/e2-sprite-poses.spec.ts` step 5 `#pose:cheer` full-party fixture to `qa=clubhouse` after PR `#80` moved `qa=music` to Act 1 (2/2 Chromium + WebKit pass), and trimming the final modules above 445 lines (`src/platform/scores-expansion.ts`, `src/platform/scores-town.ts`, `src/main.ts`, `src/ui/journal-field-note.ts`, `src/core/sim.ts`, `src/core/garden.ts`, and `src/core/npc-context.ts`, each `<= 444` lines with zero behavioral, audio, or replay-hash changes) to enforce a historic 100% global `<= 445`-line `src/` architecture gate across ALL non-`types.ts` `.ts` modules in `src/` (including `src/main.ts`!),
  and Milestone 417 / Track E19DR completing Fullscreen Interactive Valley Map Steam Deck / Gamepad full parity (`mapPanVectorForDirection`, `mapPanDirectionForKey`, and `mapZoomDeltaForKey` in `src/ui/map-fullscreen-input.ts`, `panDirection`, `zoomStep`, `stepFilter`, and `centerOnGoal` on `FullscreenMapOverlay` in `src/ui/map-fullscreen.ts` `<= 420` lines, routed through `JournalControl`'s `focusStoryObjectiveLand`, `stepOverlay`, `navigateOverlay`, `activateOverlay`, `scrollOverlay`, and `dismissOverlay` in `src/ui/journal.ts` `<= 445` lines and hoisted `L3` wayfinder dispatch in `src/shell/input-gamepad.ts` `< 190` lines) so `D-Pad`/`Left-Stick` pans, `LB`/`RB` and `Right-Stick` zoom, `L3` centers on Fae's active story goal, `A` activates focused map controls, and `B` dismisses Fullscreen Map back to Journal MAP, alongside keyboard `[`/`]` Atlas filter cycling (`BracketLeft`/`BracketRight`), `PageUp`/`PageDown` zoom, and `End` story-goal jump with zero core, save, or replay-hash changes,
  and Milestone 418 / Track E19DS adding Fullscreen Interactive Valley Map keyboard revealed-land stepping (`mapLandStepDeltaForKey` and `nextRevealedLandId` in `src/ui/map-fullscreen-input.ts` `< 200` lines, exposed via `stepLand` on `FullscreenMapOverlay` in `src/ui/map-fullscreen.ts` `<= 420` lines so non-repeating `N`/`.` steps forward and `Shift+N`/`,` steps backward across all revealed Lands while skipping unrevealed fog Lands and updating `.map-fs-land.is-selected` + the live `.map-fs-inspector` card) and Windows High Contrast `@media (forced-colors: active)` `Highlight` pin/focus outlines in `src/ui/map-fullscreen.css`, alongside two pure zero-cycle headroom splits — extracting the DOM-free Title state machine & Continue-detail formatter (`TitleMode`, `TitleAction`, `TitleInput`, `TitleResult`, `titleEffectForTransition`, `titleFlow`, `continueDetail`, `titleInputFromFrames`) into `src/shell/title-state.ts` (`< 135` lines, zero DOM imports, zero imports from `./title-flow`, re-exported `===` from `src/shell/title-flow.ts` `445 -> < 325` lines) and extracting Pixi-free camera interpolation, follow-camera, and coordinate-projection math (`interpolatePoint`, `followCamera`, `smoothFollowCamera`, `cutsceneCameraPoint`, `worldToScreen`, `screenToWorld`, plus internal `clamp`/`dampAxis`) into `src/render/camera-math.ts` (`< 145` lines, routed into `render-engine`, zero Pixi/DOM imports, zero imports from `./camera`, re-exported `===` from `src/render/camera.ts` `444 -> < 310` lines) — with zero core, save, visual, audio, or replay-hash changes,
  and Milestone 419 / Track E19DT adding Dream Memory Shrine 1-key Star Challenge presets (`setAllModifiers` in `src/ui/encore-shrine.ts` `<= 360` lines so unmodified, non-repeating `Digit0`/`Numpad0` clears all modifiers to Standard Practice `0★` and `KeyC` toggles Max `★★★` All-3 Challenge <-> Standard `0★` while updating spotlight, Rematch Odds, and live tactical scout strip cleanly) and Fullscreen Valley Map unmodified, non-repeating `KeyI` inspector drawer collapse/expand shortcut (`hud.inspectorToggleBtn.click()` in `src/ui/map-fullscreen.ts` `<= 420` lines), alongside two pure zero-cycle headroom splits — extracting the 100% pure 55-spot `RestSpot` / `REST_SPOTS` catalog into `src/core/rest-spots-catalog.ts` (`< 330` lines, routed into `core-engine`, zero imports from `./rest-spots`, re-exported `===` from `src/core/rest-spots.ts` `445 -> < 160` lines) and extracting single-foe placement, battle party sprite rendering, and `BattleRenderInfo` snapshot building (`FAE_BATTLE_SCALE`, `FAE_BATTLE_LAYOUT_HEIGHT`, `renderSingleBattleFoe`, `renderBattlePartyMembers`, `buildBattleRenderInfo`) into `src/render/battle-view-helpers.ts` (`< 135` lines, routed into `render-engine`, zero imports from `./battle-view`, re-exported `===` from `src/render/battle-view.ts` `442 -> < 340` lines) — with zero core behavior, save, visual, audio, or replay-hash changes,
  and Milestone 421 / Track E19DU adding Room Decor Picker unmodified, non-repeating `Digit1`–`Digit5` instant section focus jump (`focusSection` jumping directly to the first visible enabled `<button>` in the Nth `.decor-section` or scrolling that section into view when buttonless) and `PageUp`/`PageDown` card scrolling (`applyModalScrollKey([bodyEl, modal], ...)` via `./journal-nav`) inside `src/ui/decor-picker.ts` (`<= 378 < 380` lines), alongside two pure zero-cycle headroom splits — extracting save normalization and validation helpers (`normalizeSeedPouch`, `withSeedPouch`, `normalizeGarden`, `withGarden`, `validSeedPouch`, `validGardenState`) into 100% pure zero-cycle `src/core/garden-normalize.ts` (`< 235` lines, routed into `core-engine`, zero imports from `./garden`, re-exported `===` from `src/core/garden.ts` `442 -> < 225` lines) and extracting Pixi-free actor mood, command step-forward, Rainbow Lasso throw, critter burst lunge, and Fae burst reaction helpers (`puffLevel`, `battleStageMood`, `applyCommandStepForward`, `applyLassoThrowChoreography`, `applyCritterBurstLunge`, `applyFaeBurstReaction`) into zero-cycle `src/render/battle-choreography-actors.ts` (`< 165` lines, routed into `render-engine`, zero Pixi/DOM imports, zero imports from `./battle-choreography`, re-exported `===` from `src/render/battle-choreography.ts` `444 -> < 315` lines) — with zero core behavior, save, visual, audio, or replay-hash changes,
  and Milestone 423 / Track E19DV closing 100% (75-of-75) interactive CSS WCAG 2.4.7 `:focus-visible` coverage across `src/ui/` by adding `#6b9e56` `3px solid` focus-visible rings to the final 4 arcade/minigame stylesheets (`src/ui/claw.css`, `src/ui/comet.css`, `src/ui/cook.css`, and `src/ui/skee.css`) with zero resting pixel drift, upgrading `src/shell/title-flow.ts` (`<= 340` lines) so unmodified, non-repeating `Backspace` cancels the `"Start a new game?"` Confirm prompt cleanly alongside `KeyB`, `Digit1`–`Digit3` in `"continue"` mode quick-picks Continue / New Game / Save Bookmarks, and `Digit1`–`Digit2` in `"fresh"` mode quick-picks New Game / Save Bookmarks, and tightening the final 10 non-`types.ts` files over 440 lines (`src/platform/scores-wave3.ts`, `src/platform/scores-expansion.ts`, `src/core/battle-formations-data.ts`, `src/platform/music.ts`, `src/core/npc-context.ts`, `src/ui/journal-field-note.ts`, `src/platform/scores-town.ts`, `src/main.ts`, `src/core/sim.ts`, and `src/render/npc-life.ts`, each `<= 438` lines with zero behavioral, audio, visual, or replay-hash changes) to enforce a historic 100% global `<= 440`-line `src/` architecture gate across ALL non-`types.ts` `.ts` modules in `src/` (including `src/main.ts`!),
  and Milestone 424 / Track E19DW unifying 100% repeat-safe, modifier-safe `Enter`/`Space` button activation across ALL 14 Journal child modals & Field Treasures Hub (`src/ui/journal-arcade.ts`, `src/ui/journal-chronicle.ts`, `src/ui/journal-encore.ts`, `src/ui/journal-gems-ledger.ts`, `src/ui/journal-hearts.ts`, `src/ui/journal-jukebox.ts`, `src/ui/journal-postcards.ts`, `src/ui/journal-ribbons.ts`, `src/ui/journal-skill-book.ts`, and `src/ui/journal-treasures-card.ts`, alongside already-guarded `journal-bestiary.ts`, `journal-cast.ts`, `journal-weather.ts`, `journal-world-atlas.ts`, and `journal-nav.ts`) via shared `isModalActivateKey(event)` extracted into zero-cycle `src/ui/journal-nav-keys.ts` (`< 195` lines, routed into `ui-journal-modals`, zero imports from `./journal-nav`, re-exported `===` from `src/ui/journal-nav.ts` `440 -> < 280` lines), upgrading Soundtrack Album (`src/ui/journal-jukebox.ts` `< 360` lines) so `nowEnhancer.jumpBtn` (`♪ Room: <Title>`) participates in toolbar `ArrowLeft`/`ArrowRight`/`Home`/`End` focus stepping (`barBtns`) and `S`/`F`/`P` hotkeys ignore held `event.repeat`, and extracting the World Prompt & Critter Notice-Mark overlays (`PromptView`, `Insets`, `clampPromptPosition`, `createPrompt`, `NoticeMarkView`, `createNoticeMarks`) into zero-cycle `src/ui/sticker-prompts.ts` (`< 175` lines, routed into `ui-overlays`, zero imports from `./sticker`, re-exported `===` from `src/ui/sticker.ts` `438 -> < 290` lines) with zero core, save, visual, audio, or replay-hash changes,
  and Milestone 426 / Track E19DX adding Nintendo-grade anti-double-dismiss hold-repeat absorption across all nested menu stacks (`src/ui/journal-nav.ts` absorbing `event.repeat && isModalDismissKey(event)` with `preventDefault()` + `stopPropagation()` before `host.handleOverlayKeydown(event)` so holding `Escape`/`Backspace`/`KeyX`/`KeyB` inside any nested Journal modal, Spotlight, Lightbox, Field Note, or Fullscreen Map closes strictly 1 layer per fresh press and never triggers browser Back navigation; `src/ui/save-bookmarks.ts` generalizing repeat absorption to all four dismiss keys `Escape`/`Backspace`/`KeyX`/`KeyB` so canceling `"Clear Bookmark?"`/`"Copy Bookmark"` prompts never blasts out of Save Bookmarks; `src/ui/workbench.ts` and `src/ui/encore-shrine.ts` cleanly absorbing repeating dismiss keys without calling `close()`), and tightening the final 9 non-`types.ts` files above 435 lines (`src/ui/journal.ts`, `src/platform/scores-village.ts`, `src/platform/scores-expansion.ts`, `src/ui/journal-field-note.ts`, `src/platform/music.ts`, `src/core/sim.ts`, `src/render/npc-life.ts`, `src/platform/scores-town.ts`, and `src/main.ts`, each `<= 433` lines with zero behavioral, audio, visual, or replay-hash changes) to enforce a historic 100% global `<= 435`-line `src/` architecture gate across ALL 511 non-`types.ts` `.ts` modules in `src/` (including `src/main.ts`!),
  and Milestone 428 / Track E19DY completing 100% universal held-`Backspace` browser-Back protection across Ending Credits (`src/ui/credits.ts` `< 330` lines absorbing `event.repeat && unmodified && event.key === "Backspace"` with `preventDefault()` + `stopPropagation()` before `if (event.repeat) return;`), Harmony Flute Wheel (`src/ui/flute-wheel.ts` `<= 366 < 380` lines checking `<input>`/`<textarea>`/`<select>` first and absorbing repeating unmodified `Backspace` with `preventDefault()` + `stopPropagation()` without closing), and global shell shortcuts (`src/shell/input-shortcuts.ts` exiting for `input, textarea, select` and absorbing repeating unmodified `Backspace` with `preventDefault()` + `stopPropagation()` before overlay/Photo Mode/Battle Peek/roaming handlers while preserving `Ctrl`/`Meta`/`Alt` chords), alongside two pure zero-cycle headroom splits — extracting Pixi-free Battle Check V1/V2 geometry and multi-foe formation layout (`BattleLayout`, `FormationFoeLayout`, `BattleCheckGeometryV2`, `BattleCheckGeometry`, `formationFoeLayouts`, `computeBattleCheckGeometryV2`, `computeBattleCheckGeometry`) into zero-cycle `src/render/battle-layout-checks.ts` (`< 230` lines, routed into `render-engine`, zero Pixi/DOM imports, zero imports from `./battle-layout`, re-exported `===` from `src/render/battle-layout.ts` `435 -> 112` lines) and extracting 100% pure Playground story-trigger, sound-cue, and activity-dismount resolvers (`resolvePlaygroundStoryTrigger`, `playgroundSoundCues`, `finishPlaygroundActivity`) into zero-cycle `src/core/playground-cues.ts` (`< 95` lines, routed into `core-engine`, zero imports from `./playground`, re-exporting `resolvePlaygroundStoryTrigger` and `playgroundSoundCues` `===` from `src/core/playground.ts` `434 -> 303` lines) with zero behavioral, visual, audio, save, or replay-hash changes,
  and Milestone 429 / Track E19DZ upgrading Postcard Scrapbook Album (`src/ui/journal-postcards.ts` `<= 330 < 345` lines) with Grid-mode unmodified non-repeating `F` / `Shift+F` dynamic Area/Pinned filter cycling (clicking the next `+1` or previous `-1` visible enabled `.journal-postcards-filter` chip via positive modulo, matching Valley Chronicle Tab 5), horizontal filter-chip arrow navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End` stepping focus across visible enabled filter chips cleanly), and `!event.repeat` guards on `T`/`Shift+T` (`stepPostcardStamp`), `P` (`lbPin.click()`), and `S` (`lbSave.click()`), alongside the final 8 tiny formatting trims (`src/core/battle-formations-data.ts`, `src/render/ground-reactivity-math.ts`, `src/ui/journal.ts`, `src/ui/battle-foes.ts`, `src/platform/scores-wave3.ts`, `src/ui/journal-field-note.ts`, `src/platform/scores-village.ts`, and `src/main.ts`, each `<= 428` lines with zero behavioral, visual, audio, save, or replay-hash changes) enforcing a historic 100% global `<= 430`-line `src/` architecture gate across ALL 516 non-`types.ts` `.ts` modules in `src/` (all 517 `.ts` files including `src/main.ts`, excluding only `src/core/types.ts`),
  and Milestone 431 / Track E19EA completing 100% repeat-safe `[`/`]` (`BracketLeft`/`BracketRight`) tab/filter stepping across ALL 14 Journal modals & Dream Memory Shrine via shared `modalBracketDelta(event)` exported from `src/ui/journal-nav-keys.ts` (`< 195` lines, re-exported `===` from `src/ui/journal-nav.ts`), deleting all 4 duplicate local `bracketDelta` helpers (`src/ui/journal-arcade.ts`, `src/ui/journal-world-atlas.ts`, `src/ui/journal-hearts.ts`, `src/ui/journal-gems-ledger.ts`), migrating `src/ui/journal-skill-book.ts`, `src/ui/journal-bestiary.ts`, and `src/ui/journal-cast.ts` onto `modalBracketDelta(event)`, and guarding `[`/`]` stepping against `event.repeat` in `src/ui/journal-badges.ts`, `src/ui/journal-chronicle.ts`, `src/ui/journal-encore.ts`, `src/ui/journal-jukebox.ts`, `src/ui/journal-postcards.ts`, `src/ui/journal-ribbons.ts`, `src/ui/journal-weather.ts`, and `src/ui/encore-shrine.ts`, alongside two zero-cycle headroom splits — extracting pure `widenCheckSpec` into 100% pure zero-cycle `src/core/statuses-checks.ts` (`< 230` lines, routed into `core-engine`, zero imports from `./statuses`, re-exported `===` from `src/core/statuses.ts` `429 -> 211` lines) and extracting the battle-check / HUD / command-menu / feeling-bubble / wind-up gallery fixture builders (`buildGalleryBattleHudView`, `buildGalleryCommandMenuView`, `buildGalleryFeelingBubble`, `buildGalleryWindUpBubbles`, `buildGalleryBattleCheck`) into dev-only zero-cycle `src/dev/ui-gallery-arcade.ts` (`< 210` lines, strictly inside `src/dev/` with zero production leaks and zero imports from `./ui-gallery-fixtures`, re-exported `===` from `src/dev/ui-gallery-fixtures.ts` `430 -> 242` lines) with zero core behavior, save, visual, audio, or replay-hash changes,
  and Milestone 432 / Track E19EB completing full universal repeat-safe keyboard ergonomics across every shortcut family by adding `event.repeat === true` early guards to both `modalDigitIndex(event, max)` and `optionsTrackStep(event)` in `src/ui/journal-nav-keys.ts` (`190 < 200` lines, re-exported `===` from `src/ui/journal-nav.ts`) so held `Digit1`–`Digit9` never rapid-toggles Dream Memory Shrine modifiers, Field Treasures Hub launches, or any of the 14 Journal modals, Battle Menu, Dialogue Choices, Title Screen, Decor Picker, Workbench, or Fullscreen Valley Map, and held `,`/`.`/`MediaTrackPrevious`/`MediaTrackNext` steps strictly 1 track per fresh press on both Journal `OPTIONS` Music Box and Soundtrack Album (`src/ui/journal-jukebox.ts` `355 < 360` lines guarding `,`/`.`/`MediaTrack*` with `!event.repeat`), alongside two zero-cycle headroom splits — extracting Pixi-free, DOM-free Echo Chime VFX emitter & palette (`EchoColor`, `ECHO_CHIME_COLORS`, `echoNoteColor`, `EchoChimeMotion`, `emitEchoChimeVfx`) into zero-cycle `src/render/battle-vfx-rhythm.ts` (`171 < 180` lines, routed into `render-engine`, zero imports from `./battle-vfx-checks`, re-exported `===` from `src/render/battle-vfx-checks.ts` `428 -> 270` lines) and extracting Journal/Audio/Settings/Jukebox & QA Settings callback binders (`ShellToggleFactory`, `JournalBindingDeps`, `bindJournalCallbacks`, `QaSettingsBindingDeps`, `createQaSettingsBindings`) into zero-cycle `src/shell/shell-journal-bindings.ts` (`163 < 180` lines, zero imports from `./shell-bindings`, re-exported `===` from `src/shell/shell-bindings.ts` `428 -> 275` lines) with zero core behavior, save, visual, audio, or replay-hash changes,
  and Milestone 434 / Track E19EC upgrading Save Bookmarks (`src/ui/save-bookmarks.ts` `383 < 400` lines) with full anti-double-confirm hold-repeat absorption (`return stop()` on repeating `Escape`/`Backspace`/`KeyX`/`KeyB`/`Enter`/`Space`/`KeyZ`/`BracketLeft`/`BracketRight`/`Digit1`–`Digit3`/`Home`/`End`/`KeyC` while preserving smooth arrow-key holding on `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight`) and `!event.shiftKey` guards on `Digit1`–`Digit3` & `KeyC`, adding a unified 79-CSS full accessibility certification gate across ALL `src/ui/*.css` stylesheets (100% zero bare `:hover` outside `@media (hover: hover)`, 100% `-webkit-touch-callout: none`, 100% `:focus-visible` across every interactive stylesheet, and 100% dual `data-reduced-motion` + `prefers-reduced-motion` across every animated stylesheet), and completing the final 11 tiny formatting trims (`src/render/view.ts`, `src/platform/scores-town.ts`, `src/platform/scores-expansion.ts`, `src/main.ts`, `src/ui/journal.ts`, `src/ui/journal-field-note.ts`, `src/platform/scores-wave3.ts`, `src/platform/scores-village.ts`, `src/core/sim.ts`, `src/platform/scores-sanctuary.ts`, and `src/platform/audio.ts`, each `<= 423` lines with zero behavioral, visual, audio, musical, save, or replay-hash changes) enforcing a historic 100% global `<= 425`-line `src/` architecture gate across ALL 522 non-`types.ts` `.ts` modules in `src/` (including `src/main.ts`!),
  and Milestone 436 / Track E19ED upgrading the Journal `OPTIONS` Music Box (`src/ui/journal-options.ts` `< 260` lines, `src/ui/journal-nav.ts` `< 280` lines, `src/ui/journal.ts` `<= 423` lines) so `ArrowLeft`/`ArrowRight` on `.journal-jukebox` always prevent default/stop propagation while calling `onStepTrack(±1)` strictly when `!event.repeat` (preventing rapid multi-track skips when held) and exposing `resetJukeboxIfBrowsing()` wired to unmodified, non-repeating `KeyR` (`r`/`R`, rejecting `Ctrl`/`Meta`/`Alt`/`Shift` so browser reload chords stay untouched) on `page === "options"` for instant one-key reset back to Area Auto-Music whenever browsing a track, alongside two pure zero-cycle headroom splits — extracting the Pixi-free, DOM-free `Together!` combo finisher VFX functions & particle types (`applyTogetherReady`, `applyTogetherActive`, `BattleVfxTexture`, `BattleVfxTextureKey`, `BattleVfxBlend`, `BattleVfxAnchor`, `BattleVfxParticle`) into zero-cycle `src/render/battle-vfx-together.ts` (`< 245` lines, routed into `render-engine`, zero Pixi/DOM imports, zero imports from `./battle-vfx`, re-exported `===` from `src/render/battle-vfx.ts` `425 -> < 225` lines) and extracting 100% pure battle vitals resolution & UI/turn-roster/target-tray selectors (`resolveBattlePartyVitals`, `recoverMessage`, `recoverAllyMessage`, `recoverAllMessage`, `breatheMessage`, `inTalkMode`, `battleTurnRoster`, `activeBattleActor`, `defaultAllyTargetIndex`, `allyTargetItems`, `battlePartyVitalsView`, `burstTargetInfo`) into zero-cycle `src/core/battle-vitals-view.ts` (`< 245` lines, routed into `core-engine`, zero imports from `./battle-vitals`, re-exported `===` from `src/core/battle-vitals.ts` `424 -> < 235` lines) with zero core behavior, save, visual, audio, or replay-hash changes,
  and Milestone 438 / Track E19EE bringing docked Journal `MAP` keyboard ergonomics to exact parity with PR #81's Fullscreen Valley Map (`C` = Focus Fae's current land, `H` = Story Goal, `F` = Fullscreen Map, `1`–`4` = Filters) by adding `focusCurrentLand: () => boolean` to `JournalMapPage` (`src/ui/journal-map.ts` `<= 420` lines), guarding `KeyH` with `!event.repeat && !event.shiftKey`, and binding unmodified non-repeating `KeyC` to `host.focusCurrentLand?.()` in `src/ui/journal-nav.ts` (`< 280` lines) wired through `src/ui/journal.ts` (`<= 418` lines), alongside a pure zero-cycle split extracting `calmLimitFor`, `skillBattleMessage`, `moveOnSkill`, `answerSkillFeeling`, `resolveSkillEncoreSparkle`, and `resolveSkillCheck` into 100% pure zero-cycle `src/core/battle-skills-catalog.ts` (`< 230` lines, routed into `core-engine`, zero imports from `./battle-skills`, re-exported `===` from `src/core/battle-skills.ts` `422 -> < 235` lines) and the final 12 tiny formatting trims (`src/platform/scores-town.ts`, `src/platform/music.ts`, `src/main.ts`, `src/ui/journal.ts`, `src/render/npc-life.ts`, `src/render/ground-reactivity-math.ts`, `src/platform/scores-interiors.ts`, `src/platform/scores-expansion.ts`, `src/platform/audio.ts`, `src/ui/battle-foes.ts`, `src/render/view.ts`, and `src/platform/scores-village.ts`, each `<= 418` lines with zero behavioral, visual, audio, musical, save, or replay-hash changes) enforcing a historic 100% global `<= 420`-line `src/` architecture gate across ALL 527 non-`types.ts` `.ts` modules in `src/` (all 528 `.ts` files including `src/main.ts`, excluding only `src/core/types.ts`),
  and Milestone 440 / Track E19EF completing docked Journal `MAP` full keyboard parity with PR #81's Fullscreen Valley Map in `src/ui/journal-nav.ts` (`275 < 280` lines) and `src/ui/journal-nav-keys.ts` (`192 < 195` lines) by binding unmodified, non-repeating `Home` to `host.focusCurrentLand?.()`, `End` to `host.focusStoryObjectiveLand?.()`, and non-repeating `N`/`Shift+N` and unmodified `,`/`.` (via shared pure `mapLandStepDelta(event)` in `journal-nav-keys.ts`, re-exported `===` from `journal-nav.ts`) to `host.stepMapLandFocus(±1)` when `page === "map" && !host.hasOpenOverlay()`, alongside two zero-cycle headroom splits — extracting the Field Note dialog DOM builder, sync, and focus-restoration helpers (`createFieldNoteDialog`, `makeOverlayButton`, `makeFieldRow`, `activeFocusElement`) into zero-cycle `src/ui/journal-field-note-dialog.ts` (`162 < 165` lines, routed into `ui-journal-modals`, zero imports from `./journal-field-note`, slimming `src/ui/journal-field-note.ts` from `420 -> 308 < 310` lines) and extracting the pooled cutscene burst-particle & cinema letterbox renderer (`CutsceneFxRenderer`, `buildCutsceneSpritePool`, `hideCutsceneLayerPool`, `CUTSCENE_PARTICLE_POOL_SIZE`) into zero-cycle `src/render/cutscene-render-fx.ts` (`128 < 155` lines, routed into `render-engine`, zero imports from `./cutscene-render`, slimming `src/render/cutscene-render.ts` from `418 -> 237 < 295` lines) with zero core, visual, audio, save, or replay-hash changes,
  and Milestone 442 / Track E19EG completing shell-level `New Discovery!` walkthrough keyboard parity in `src/shell/discoveries.ts` (`367 < 380` lines) by binding unmodified, non-repeating `Home` to `selectStep(0)` and `End` to `selectStep(stepCountFor(activeId) - 1)` and routing `Digit1`–`Digit9` through Shift-safe, repeat-safe `modalDigitIndex(event, 9)` from `../ui/journal-nav` (so `Shift+Digit` never jumps walkthrough steps), alongside two pure zero-cycle headroom splits — extracting the pure sound-cue types, stinger catalog, type guards, and pure predicates (`StingerCue`, `STINGER_CUES`, `isStingerCue`, `SoundCue`, `StorySound`, `storySounds`, `isStorySound`, `isSoundCue`, `echoChimes`, `pushUnique`, `readStoryFlag`, `inkFlagOpened`, `fluteChimeCue`, `recordDiffers`, `treatCount`, `hits`) into 100% pure zero-cycle `src/core/sound-cues.ts` (`157 < 170` lines, routed into `core-engine`, zero imports from `./sound`, re-exporting every public type/constant/guard `===` from `src/core/sound.ts` `418 -> 272 < 275` lines) and extracting the Fullscreen Valley Map inline SVG builders (`landmarkKindIcon`, `compassIcon`, `pinToggleIcon` with WCAG 1.1.1 `aria-hidden="true"` and zero `<text>`) and pure inspector model resolver (`resolveFullscreenInspectorContent`, `FullscreenSelection`, `FullscreenInspectorContent`) into zero-cycle `src/ui/map-fullscreen-icons.ts` (`126 < 130` lines, routed into `ui-overlays`, zero imports from `./map-fullscreen-hud`, re-exporting `landmarkKindIcon` `===` from `src/ui/map-fullscreen-hud.ts` `418 -> 304 < 325` lines) with zero core, visual, audio, save, or replay-hash changes,
  and Milestone 444 / Track E19EH enforcing a 100% Frame-1 Apple HIG `>= 44 px` non-shrinking interactive modal/dialog entrance guarantee across ALL 20 interactive modal/dialog/bubble entrance `@keyframes` (`hearts-album-pop` + `discovery-card-pop`, `decor-picker-pop`, `flute-wheel-in`, `arcade-ledger-pop`, `pins-pop`, `bestiary-pop`, `cast-yearbook-pop`, `chronicle-pop`, `encore-case-pop`, `jukebox-album-pop`, `postcards-album-pop`, `ribbons-pop`, `skill-book-pop`, `weather-almanac-pop`, `world-atlas-pop`, `field-note-pop`, `maddie-hint-pop`, `bookmarks-card-in`, and `workbench-pop`) by replacing `scale(0.9x)` with crisp non-shrinking `translateY(...)` + `opacity` fades (`0.01 -> 1`, preserving `translateX(-50%)` where used and leaving tactile `:active` feedback & decorative popups untouched, eliminating entrance-scale touch hit-target flakes at the root), alongside two pure zero-cycle headroom splits — extracting pure Act 1–2 & Post-Finale Star Gem wayfinder resolvers (`resolvePostFinaleGem`, `resolveAct2Objective`, `resolveAct1Objective`) into 100% pure zero-cycle `src/core/wayfinder-acts.ts` (`193 < 210` lines, routed into `core-engine`, zero imports from `./wayfinder`, slimming `src/core/wayfinder.ts` `417 -> 228 < 235` lines) and extracting the docked Journal MAP SVG bus-route layer, atlas badge-tray layer, and footer bar DOM builders (`createMapRoutesLayer`, `createMapBadgesLayer`, `createMapFooterBar` with `type="button"`, `aria-hidden="true"`, and zero `<text>`) into zero-cycle `src/ui/journal-map-routes.ts` (`148 < 150` lines, routed into `ui-journal-modals`, zero imports from `./journal-map`, slimming `src/ui/journal-map.ts` `418 -> 308 < 310` lines) with zero core, resting visual, audio, save, or replay-hash changes,
  and Milestone 445 / Track E19EI fixing `DEFAULT_DEFEAT_COACH_TIP` in `src/shell/defeat-flow.ts` so Maddie's fallback / `hooded-kid` recovery tip accurately names `I` (`"Peek feelings with I, match counters to charge Together!, or pin Bubble Charm & Steady Star!"`, matching `KeyI` in `src/shell/input-shortcuts.ts`), closing the final 4 UI banner/toast entrance `@keyframes` (`ribbon-toast-in` and `ribbon-toast-touch-in` in `src/ui/ribbon-toast.css`, `battle-cutin-in` in `src/ui/battle-cutin-ribbon.css`, and `battle-phase2-in` in `src/ui/battle.css`) to remove `scale(0.9x)` while preserving `translateY`/`translateX(-50%)` + `opacity` (bringing ALL 24/24 UI modal/banner/toast entrance `@keyframes` across all 85 CSS files to 100% non-shrinking), and completing the final 13 tiny formatting trims (`src/core/sim.ts`, `src/ui/journal.ts`, `src/platform/scores-wave3.ts`, `src/shell/discovery-catalog.ts`, `src/render/view.ts`, `src/platform/scores-town.ts`, `src/platform/scores-sanctuary.ts`, `src/content/area-checks.ts`, `src/ui/journal-field-note-data.ts`, `src/render/ground-reactivity-math.ts`, `src/platform/scores-village.ts`, `src/core/story-chronicle-specs.ts`, and `src/content/npc-parsers.ts`, each `<= 414` lines with zero behavioral, visual, audio, musical, parser, save, or replay-hash changes) enforcing a historic 100% global `<= 415`-line `src/` architecture gate across ALL 537 non-`types.ts` `.ts` modules in `src/` (including `src/main.ts`!),
  and Milestone 447 / Track E19EJ polishing Ending Credits' commemorative postcard accessibility & tooltip (`src/ui/credits.ts` `323 < 330` lines) by updating `postcardFigure.title` to `"Click or press P/S to save · 1–4 / [/] Frame · T Stamp"` and adding `syncPostcardAriaLabel(frame, stamp)` called on both stationery frame updates (`syncPostcardFrame`) and corner stamp updates (`subscribePostcardStamp`) so `aria-label` stays identical for `"none"` (`Save commemorative ending postcard (<Frame> frame)`) while announcing both active stationery frame and corner stamp (`Save commemorative ending postcard (<Frame> frame, <Stamp> stamp)`) for non-`"none"` stamps, alongside two zero-cycle headroom splits from the two former `#1` largest non-`types.ts` modules in `src/` — extracting the 100% Pixi-free, DOM-free area-restoration status evaluator (`RestorationStatus`, `evaluateAreaRestoration`, `restorationMaxRadius`) into zero-cycle `src/render/restoration-status.ts` (`116 < 125` lines, routed into `render-engine`, zero Pixi/DOM imports, zero imports from `./restoration-math`, re-exported `===` from `src/render/restoration-math.ts` `415 -> 309 < 310` lines) and extracting companion sprite/shadow/glint pool allocation & per-member texture/playground/cutscene/title/sky-play pose rendering (`PartyRenderPools`, `PartyMemberRenderParams`, `PartyMemberRenderResult`, `createPartyRenderPools`, `applyPartyMemberRender`) into zero-cycle `src/render/entity-party-render.ts` (`130 < 135` lines, routed into `render-engine`, zero imports from `./entity-layer`, re-exported `===` from `src/render/entity-layer.ts` `415 -> 300 < 315` lines) with zero core, resting visual, audio, save, or replay-hash changes,
  and Milestone 449 / Track E19EK completing 100% universal `Escape`/`Backspace`/`KeyB`/`KeyX` cancel parity across every single overlay in Cloverhollow by adding `KeyX` to `photoKeyAction` in `src/shell/overlay-gates.ts` (`216 < 220` lines), adding `deps.playChoiceMove()` audio feedback on Photo Mode `KeyT`/`Shift+KeyT` corner-stamp cycling and `event.stopPropagation(); deps.swallow("cancel"); deps.clearKeyboardTaps();` cancel-edge swallowing on Photo Mode exit in `src/shell/input-shortcuts.ts` (`336 <= 340` lines), alongside two zero-cycle headroom splits — extracting save-slot storage metadata parsing/serialization, active-slot persistence, payload read/write/remove, and legacy Slot 1 migration helpers (`SlotKey`, `StoredSlotMeta`, `RawBootBundle`, `LegacyMigrationResult`, `slotKeyOf`, `emptyStoredMeta`, `parseSlotMeta`, `formatSlotMeta`, `safeStorageGet`, `readRawBootBundle`, `writeSlotMeta`, `writeActiveSlotKey`, `writeSlotPayload`, `writeMigratedSlot1Payload`, `removeSlotPayload`, `resolveLegacySlot1Migration`) into zero-cycle `src/shell/save-slots-storage.ts` (`152 < 160` lines, zero imports from `./save-slots`, slimming `src/shell/save-slots.ts` `415 -> 248 < 285` lines) and extracting playground/coastal/pass prop sprite mounting & per-tick pose/shadow/glint updaters (`MountedPlaygroundProp`, `PlaygroundMountLayers`, `mountPlaygroundProp`, `updateMountedPlaygroundProp`) into zero-cycle `src/render/playground-props.ts` (`163 < 165` lines, routed into `render-engine`, zero imports from `./playground-render`, re-exported `===` from `src/render/playground-render.ts` `414 -> 263 < 285` lines) with zero core, resting visual, save, or replay-hash changes,
  and Landmark Milestone 450 / Track E19EL updating Photo Mode's floating `.photo-stamp-chip` (`src/ui/postcard-frame-bar.ts` `184` lines) so `syncStamp` announces the live Corner Stamp selection (`Cycle postcard stamp: ${POSTCARD_STAMP_META[stamp].label} (T)`) on mount and every `T` / `Shift+T` / click / Gamepad change (matching `.journal-stamp-btn` and Ending Credits), completing the final 16 tiny formatting trims (`src/platform/scores-interiors.ts`, `src/main.ts`, `src/platform/music.ts`, `src/ui/map-fullscreen.ts`, `src/platform/scores-expansion.ts`, `src/core/battle-formations-data.ts`, `src/shell/journal-view-model.ts`, `src/shell/discovery-catalog.ts`, `src/render/ground-reactivity-math.ts`, `src/render/clubhouse-display.ts`, `src/platform/scores-wave3.ts`, `src/platform/scores-village.ts`, `src/platform/scores-town.ts`, `src/ui/journal.ts`, `src/platform/scores-sanctuary.ts`, and `src/platform/scores-rooms.ts`, each `<= 408` lines with zero behavioral, visual, audio, musical, save, or replay-hash changes) enforcing a historic 100% global `<= 410`-line `src/` architecture gate across ALL 543 non-`types.ts` `.ts` modules in `src/` (544 total `.ts` files, including `src/main.ts`!), and certifying all Landmark 450-Milestone ship-readiness invariants in `tests/unit/milestone-450.test.ts` (86/86 `src/ui/*.css` a11y, 26/26 non-shrinking UI entrance `@keyframes`, 100% universal cancel parity & repeat-safe keyboard navigation),
  and Milestone 453 / Track E19EM closing three keyboard / OS-modifier / held-`Backspace` edge cases — guarding Journal MAP Atlas filter bar's `filterGroup` keydown listener (`src/ui/journal-map-inspector.ts` `189 < 190` lines) against `ctrlKey`/`metaKey`/`altKey` so macOS `Cmd+ArrowLeft` / Windows `Alt+ArrowLeft` browser navigation passes through untouched, guarding Ask Maddie's Wayfinder bubble keydown listener (`src/ui/maddie-hint.ts` `335 < 340` lines) against editable `input, textarea, select` targets (so QA Console typing never gets swallowed) while absorbing repeating unmodified `Backspace` cleanly via `event.preventDefault()`, and upgrading Title Screen's `bindKeyboard` (`src/shell/title-flow.ts` `332 < 335` lines) to exit early on `input, textarea, select` targets and absorb repeating unmodified `Backspace` (`event.preventDefault(); event.stopPropagation(); return;`) before `if (event.repeat) return;` so holding `Backspace` on Title Confirm (`"Start a new game?"`) never triggers browser Back navigation — alongside two zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` files in `src/`: extracting prop-occlusion, scenario/state enumeration, and prop-drawing/blocker validation (`GRID`, `HiddenPosition`, `Scenario`, `scenarios`, `possibleStates`, `Hiders`, `hidersOf`, `bodyCoverage`, `propDrawingErrors`, `propBlockerErrors`) into zero-cycle `src/content/area-prop-checks.ts` (`209 < 235` lines, zero imports from `./area-checks`, re-exported `===` from `src/content/area-checks.ts` `410 -> 214 < 260` lines) and extracting the pooled lantern-mote, heal-burst/ambient-mote, and Star Gem glint sprite allocators & sync helpers (`StarGemPoolEntry`, `createLanternMotePool`, `syncLanternMotePool`, `createHealBurstPool`, `hideHealBurstPool`, `syncHealBurstPool`, `clearStarGemPool`, `syncStarGemPool`) into zero-cycle `src/render/overworld-effects-pools.ts` (`142 < 160` lines, routed into `render-engine`, zero imports from `./overworld-effects`, re-exported `===` from `src/render/overworld-effects.ts` `410 -> 290 < 305` lines) with zero `src/core`, resting visual, audio, save, or replay-hash changes,
  and Milestone 454 / Track E19EN achieving 100% universal OS-modifier (`ctrlKey || metaKey || altKey`) and repeat-safe `keydown` closure across ALL 22 `src/ui/` `addEventListener("keydown", ...)` sites by guarding all 11 remaining interactive component listeners across 10 files (`src/ui/battle.ts` `calm`, `src/ui/fish.ts` `escape` plus `!event.repeat`, `src/ui/mole.ts` `hit`, `src/ui/taco.ts` `escape` & `button`, `src/ui/hud-hints.ts` `root`, `src/ui/journal-map.ts` `item`, `src/ui/journal-shelves.ts` `root`, `src/ui/journal-options.ts` `nowPlaying`, `src/ui/credits.ts` `postcardFigure`, and `src/ui/battle-checks-v2-meta.ts` `bindAccessibleActionButton`) so macOS `Cmd+Space` Spotlight, Windows `Alt+Space`, `Ctrl+Enter`, and `Cmd+Home`/`Ctrl+End` always pass through untouched, alongside two zero-cycle headroom splits — extracting the 100% pure cutscene fast-forward / instant-skip engine (`fastForwardStep`, `fastForwardCutscene`) into zero-cycle `src/core/cutscene-fastforward.ts` (`122 < 150` lines, routed into `core-engine`, zero imports from `./cutscene`, re-exported `===` from `src/core/cutscene.ts` `409 -> 253 < 285` lines) and extracting the Area Banner & Postcard Capture/Delivery trackers (`AreaBannerTracker`, `resolveAreaBannerContext`, `createAreaBannerTracker`, `captureAreaPostcard`, `deliverAreaPostcard`) into zero-cycle `src/shell/overworld-postcards.ts` (`153 < 155` lines, zero imports from `./overworld-feedback`, re-exported `===` from `src/shell/overworld-feedback.ts` `409 -> 261 < 290` lines) with zero behavioral, resting visual, audio, save, or replay-hash changes,
  and Milestone 456 / Track E19EO closing 100% of whole-repo `keydown` editable-form (`input, textarea, select`), OS-modifier, and repeat-safety gaps across `src/ui/`, `src/shell/`, `src/platform/`, and `src/dev/` — upgrading `src/platform/audio.ts` (`KeyM` adds `!event.shiftKey` and `closest("input, textarea, select")`), `src/ui/journal-nav.ts` (`closest("input, textarea, select")`), `src/ui/credits.ts` (`closest("input, textarea, select")`), `src/shell/input-shortcuts.ts` (`handleQaKeydown` upgrades `matchesClosest(event.target, "input, textarea, select")` and guards `(event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape"`), and `src/dev/qa-console-ui.ts` (`slotInput` `Enter` guards `!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey` so held `Enter` never fires 30 saves/sec) — alongside 15 zero-behavior formatting trims (`src/render/npc-life.ts`, `src/core/sim.ts`, `src/ui/journal-field-note-data.ts`, `src/render/view.ts`, `src/platform/audio.ts`, `src/ui/battle-foes.ts`, `src/core/npc-context.ts`, `src/ui/map-fullscreen.ts`, `src/main.ts`, `src/core/journal-progress.ts`, `src/ui/journal.ts`, `src/render/ground-reactivity-math.ts`, `src/platform/scores-expansion.ts`, `src/core/story-chronicle-specs.ts`, and `src/core/bestiary.ts`, every one `<= 404` lines) enforcing a historic 100% global `<= 405`-line `src/` architecture gate across all 551 non-`types.ts` modules (including `src/main.ts`!) with zero behavioral, resting visual, audio, save, or replay-hash changes,
  and Milestone 457 / Track E19EP polishing the Boot Recovery Overlay (`src/shell/lifecycle.ts` `351 < 360` lines) with W3C ARIA 1.2 `role="alertdialog"`, `aria-modal="true"`, and `aria-labelledby="boot-error-heading"` on `.boot-error-card`, `id="boot-error-heading"` on its `<h1>` heading, and Apple HIG `>= 44 px` touch target (`min-height:44px;min-width:44px`) plus explicit `button.type = "button"` on `.boot-error-reload` (certifying 100% explicit `type="button"` / `type="submit"` across every `<button>` creation in `src/`), certifying 28/28 non-shrinking UI entrance `@keyframes` (adding `battle-weather-in` in `src/ui/battle-weather-pill.css` and `photo-stamp-preview-in` in `src/ui/photo-stamp-preview.css` alongside all 26 M450 entrances) & 88/88 `src/ui/*.css` a11y invariants, and landing the final 19 zero-behavior formatting trims (`src/platform/scores-town.ts`, `src/platform/scores-interiors.ts`, `src/ui/journal.ts`, `src/platform/music.ts`, `src/ui/map-fullscreen.ts`, `src/ui/battle-foes.ts`, `src/render/view.ts`, `src/platform/scores-frontier.ts`, `src/platform/audio.ts`, `src/core/battle-items.ts`, `src/platform/scores-village.ts`, `src/platform/scores-sanctuary.ts`, `src/platform/scores-expansion.ts`, `src/main.ts`, `src/render/ground-reactivity-math.ts`, `src/render/battle-stage-render.ts`, `src/platform/scores-wave3.ts`, `src/platform/scores-rooms.ts`, and `src/core/blessings.ts`, every one `<= 397` lines) enforcing the historic 100% global `<= 400`-line `src/` architecture gate across ALL 551 non-`types.ts` modules in `src/` (552 total `.ts` files, including `src/main.ts`!) with zero behavioral, resting visual, audio, musical, save, or replay-hash changes,
  and Milestone 459 / Track E19EQ completing Steam Deck / Gamepad Photo Mode & Ending Credits ergonomics in `src/shell/input-gamepad.ts` (`186 < 190` lines) — binding `D-Pad Up`/`Down` in Photo Mode to cycle Stationery Frames (`(deps.onCyclePhotoFrame ?? stepPostcardFrame)(±1)` + `playChoiceMove()`), adding `playChoiceMove()` audio feedback on Photo Mode `D-Pad Left`/`Right` Corner Stamp cycling (matching keyboard `T` and Ending Credits), and wiring analog Right-Stick `Y` (`computeJournalScrollDelta(gamepad.rightStickY())`) to smoothly scroll the Ending Credits cast roll — closing 100% whole-repo W3C ARIA 1.2 `role="tablist"` accessible naming by adding `tabs.setAttribute("aria-label", "Workbench sections")` in `src/ui/workbench-chrome.ts` (certifying 100% of all `role="tablist"`, `role="dialog"`, `role="progressbar"`, `<svg>`, `<img>`, and `<button>` elements across `src/`), and executing two pure zero-cycle headroom splits off the `#1` and `#2` largest non-`types.ts` files in `src/`: extracting `NAV_DIRS` & `buildNavField` into pure zero-cycle `src/core/nav-field.ts` (`94 < 120` lines, routed into `core-engine`) and `NavCluster`, `NavAuditReport`, & `auditAreaNavigation` into pure zero-cycle `src/core/nav-audit.ts` (`107 < 120` lines, routed into `core-engine`, re-exported `===` through `src/core/nav.ts` `400 -> 219 < 310` lines and `src/core/index.ts`), plus extracting NPC type guards, stroll/schedule parsers, and condition parsing (`isNpcPersonality`, `isNpcEmote`, `isNpcStoryStage`, `isNpcChatterTone`, `isNpcToolTrigger`, `isNpcToolEventTone`, `knownCalmNames`, `parseNpcStroll`, `npcScheduleErrors`, `parseNpcCondition`) into zero-cycle `src/content/npc-schedule-parsers.ts` (`188 < 195` lines, re-exporting `parseNpcStroll` and `npcScheduleErrors` `===` through `src/content/npc-parsers.ts` `399 -> 221 < 230` lines) with zero behavioral, resting visual, save, or replay-hash changes,
  and Milestone 460 / Track E19ER completing 3-of-3 live VoiceOver accessible label sync on the Photo Mode Touch Bar (`src/ui/postcard.ts` `387 <= 395` lines) by subscribing `.photo-touch-weather` to `subscribeCozyWeather` alongside `.photo-touch-frame` and `.photo-touch-stamp` — setting `weather.dataset.weather = mode` and `aria-label="Cozy weather: <Label> — tap to switch"` via `weatherModeLabel(mode)` on mount (`getCozyWeatherMode()`) and on every live weather change with zero visual pixel changes — alongside two pure zero-cycle headroom splits off the `#1` and tied-`#2` largest non-`types.ts` files in `src/`: extracting confirmation-gated advance & timed-press check battle phase handlers (`ADVANCE_PHASES`, `stepAdvancePhase`, `stepCheckPhase`) into 100% pure zero-cycle `src/core/battle-phase-step.ts` (`172 < 190` lines, routed into `core-engine`, zero imports from `./battle`, re-exported `===` through `src/core/battle.ts` `398 -> 267 < 280` lines and `src/core/index.ts`), and extracting all 100% Pixi-free, DOM-free atmosphere types, area sets, landmark coordinates, and tint palette constants (`AtmosphereLayer`, `AtmosphereTextureKey`, `AtmosphereBlend`, `AtmosphereParticle`, `AtmosphereOptions`, `INDOOR_SUNLIT`, `MEADOW_AREAS`, `PLAZA_ARCHES`, `ENCHANTED_FAIRIES`, `*_TINTS`, `*_GLINTS`, `CAVERN_*`) into zero-cycle `src/render/atmosphere-palettes.ts` (`119 < 170` lines, routed into `render-engine`, zero imports from `./atmosphere-shared`, re-exported `===` through `src/render/atmosphere-shared.ts` `397 -> 236 < 270` lines) with zero behavioral, resting visual, save, or replay-hash changes,
  and Milestone 463 / Track E19ES hardening the Harmony Flute Wheel (`src/ui/flute-wheel.ts` `361 <= 366 < 380` lines) with `Shift`-safe shortcut rejection (`shiftKey?: boolean` rejected alongside `ctrlKey || metaKey || altKey` in `fluteWheelShortcutAction` so `Shift+Digit1` (`!`) never misfires Note 0 and `Shift+KeyB` never closes the wheel) plus full anti-double-dismiss hold-repeat absorption in the capture `keydown` listener (absorbing repeating `Escape` even with `shiftKey`, and unmodified repeating `Backspace`, `KeyB`, and `KeyX` via `event.preventDefault(); event.stopPropagation();` while passing through `Ctrl`/`Meta`/`Alt` chords) — alongside two pure zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` modules in `src/`: extracting 100% pure NPC world-situation, banter-selection, and idle-direction helpers (`NpcLifeEntry`, `NpcLifeSnapshot`, `facingToward`, `hashIdBucket`, `idleLookDirection`, `deriveStoryStage`, `nearestCritterTo`, `npcWorldSituation`, `selectActiveBanter`, `celebrationEmoteFor`) into pure zero-cycle `src/core/npc-situation.ts` (`166 < 180` lines, routed into `core-engine`, zero imports from `./npc-context`, re-exporting `NpcLifeEntry`, `NpcLifeSnapshot`, and `npcWorldSituation` `===` through `src/core/npc-context.ts` `397 -> 192 < 235` lines and `src/core/index.ts`), and extracting GameView scene controller assembly, area-switch mounting, and camera-cut controller reset (`GameViewSystems`, `createAndMountViewScene`, `mountAreaIntoScene`, `resetSceneControllers`) into zero-cycle `src/render/view-area-mount.ts` (`138 < 150` lines, routed into `render-engine`, zero imports from `./view`, re-exported `===` through `src/render/view.ts` `397 -> 283 < 285` lines) with zero behavioral, resting visual, audio, save, or replay-hash changes,
  and Milestone 464 / Track E19ET achieving 100% crash-proof multi-touch `setPointerCapture` closure across every single `.setPointerCapture(` site in `src/` by wrapping the final 3 unguarded sites — `arrow` (Battle Reach, Battle Lean, Comet Cruise) and `trace` (Battle Trace pad) in `src/ui/touch-controls.ts` (`379 <= 385` lines) plus `hit` (Boop-a-Mole arcade holes) in `src/ui/mole.ts` (`277 <= 285` lines) — inside `try { ...setPointerCapture(event.pointerId); } catch { /* ignore */ }` so iOS Safari multi-touch / synthetic pointer `NotFoundError` rejections never drop player actions, certifying 31/31 non-shrinking UI entrance `@keyframes` (adding `arcade-trophy-in`, `encore-victory-in`, and `title-continue-meta-in` alongside all 28 M457 entrances) and 91/91 `src/ui/*.css` a11y invariants, and landing the final 9 zero-behavior formatting trims (`src/render/keepsake-textures-valley.ts`, `src/platform/scores-town.ts`, `src/platform/scores-frontier.ts`, `src/core/sim.ts`, `src/ui/journal-field-note-data.ts`, `src/shell/journal-view-model.ts`, `src/render/cutscene-math.ts`, `src/main.ts`, and `src/core/boss-profiles.ts`, every one `<= 393` lines) enforcing the historic 100% global `<= 395`-line `src/` architecture gate across ALL 561 non-`types.ts` modules in `src/` (562 total `.ts` files, including `src/main.ts`!) with zero behavioral, resting visual, audio, musical, save, or replay-hash changes,
  and Milestone 468 / Track E19EV adding OS-modifier-safe horizontal keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`, calling `event.preventDefault(); event.stopPropagation();` via `cycleIndex` from `./journal-nav`) to the Field Treasures Dream Blessings chip bar in `src/ui/journal-blessings.ts` (`209 < 220` lines) so pressing horizontal arrow keys or `Home`/`End` on a `.journal-blessing-chip` cycles across visible Dream Blessing chips instead of bubbling up to `journal-treasures-card.ts` and stealing focus back to the album shelf (while `Ctrl`/`Meta`/`Alt` chords pass through untouched and `Enter`/`Space` still toggles the live Dream Blessing Perk Inspector) alongside two pure zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` modules in `src/`: extracting Bubblegum Bay fishing stage HUD builders & layout sync (`FishArtLookup`, `FishCatchBook`, `FishStageHud`, `createFishCatchBook`, `createFishStageHud`) into zero-cycle `src/ui/fish-stage.ts` (`153 < 155` lines, auto-routed into `ui-minigames`, zero imports from `./fish`, re-exported `===` through `src/ui/fish.ts` `395 -> 251 < 280` lines) and extracting 100% Pixi-free, DOM-free footstep surface classification, shore checks, VFX styles, pool-slot factory, and circular-pool particle emission (`FOOTSTEP_POOL_SIZE`, `FootstepVfxKind`, `FootstepTextureKey`, `FootstepVfxStyle`, `FOOTSTEP_VFX_STYLES`, `FootstepSlot`, `createEmptyFootstepSlot`, `isNearWaterShore`, `classifyFootstepEffect`, `emitFootstepParticles`) into pure zero-cycle `src/render/ground-reactivity-footsteps.ts` (`164 < 165` lines, auto-routed into `render-engine`, zero imports from `./ground-reactivity-math`, re-exported `===` through `src/render/ground-reactivity-math.ts` `395 -> 194 < 260` lines) with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 469 / Track E19EW achieving full WCAG 2.1.1 keyboard focus & dismiss parity on both interactive celebration toasts — setting `tabindex="0"` and adding OS-modifier-safe (`!ctrlKey && !metaKey && !altKey`) and repeat-safe (`!repeat`) `Enter` / `Space` / `Escape` `keydown` dismissal (`event.preventDefault(); event.stopPropagation(); showNext();`) on both `.blessing-toast` (`src/ui/blessing-toast.ts` `125 < 130` lines) and `.ribbon-toast` (`src/ui/ribbon-toast.ts` `113 < 115` lines), certifying 34/34 non-shrinking UI entrance `@keyframes` (adding `blessing-toast-in`, `blessing-toast-touch-in`, and `blessing-inspector-in` alongside all 31 Milestone 464 entrances) and 92/92 `src/ui/*.css` a11y invariants, and landing the final 19 zero-behavior formatting trims (`scores-wave3.ts`, `map-fullscreen.ts`, `scores-village.ts`, `scores-expansion.ts`, `music.ts`, `battle-items.ts`, `journal.ts`, `journal-view-model.ts`, `keepsake-textures-valley.ts`, `cutscene-math.ts`, `scores-town.ts`, `scores-interiors.ts`, `hook.ts`, `blessings.ts`, `battle-formations-data.ts`, `scores-frontier.ts`, `main.ts`, `boss-profiles.ts`, and `camera-directives.ts`, every one `<= 388` lines) enforcing the historic 100% global `<= 390`-line `src/` architecture gate across ALL 567 non-`types.ts` modules in `src/` (568 total `.ts` files, including `src/main.ts`!) with zero behavioral, resting visual, audio, musical, save, or replay-hash changes,
  and Milestone 471 / Track E19EX hardening Field Treasures Hub `[`/`]` (`BracketLeft`/`BracketRight`) stepping against `event.repeat` in `src/ui/journal-treasures-card.ts` (`268 < 270` lines, absorbing repeating unmodified `[`/`]` cleanly via `stop()` while preserving single-step presses, `ArrowLeft`/`ArrowRight` repeat, and OS-modified chord pass-through) and adding unmodified `ArrowUp` return-to-shelf ergonomics on the Dream Blessings chip bar in `src/ui/journal-blessings.ts` (`218 < 220` lines, moving focus back up to the last visible enabled `.journal-treasures-shelf button` inside `.journal-treasures-card` with `{ preventScroll: true }` + `scrollIntoView?.({ block: "nearest" })` while passing `Ctrl`/`Meta`/`Alt` chords through untouched), alongside two pure zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` modules in `src/`: extracting battle stage underlay/shadow layer builders, blurred backdrop sync, mood/lighting/ground-stage/sunburst sync, and Flute Friend cameo actor painting (`BattlePhase2Tint`, `BattleUnderlayLayers`, `BattleShadowLayers`, `BattleBackdropSyncParams`, `BattleBackdropSyncResult`, `createBattleUnderlayLayers`, `createBattleShadowLayers`, `syncBattleBackdropLayer`, `syncBattleLightingLayers`, `paintFluteCameoActors`) into zero-cycle `src/render/battle-stage-layers.ts` (`155 < 160` lines, auto-routed into `render-engine`, zero imports from `./battle-stage-render`, re-exported `===` through `src/render/battle-stage-render.ts` `390 -> 252 < 265` lines) and extracting WebAudio sound-cue, companion-effect, ambient-chatter, and stinger/voice audition routing (`SoundLogEntry`, `SoundPlayContext`, `AudioState`, `AudioSfxRouterDeps`, `AudioSfxRouter`, `audioContextStateOf`, `shouldResumeAudioOnVisible`, `dispatchSoundCue`, `dispatchCompanionEffect`, `createAudioSfxRouter`) into zero-cycle `src/platform/audio-sfx-router.ts` (`153 < 155` lines, zero imports from `./audio`, re-exported `===` through `src/platform/audio.ts` `390 -> 254 < 270` lines) with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 473 / Track E19EY folding permanent, concise whole-repo architecture & accessibility invariants directly into the domain test suites — adding `describe("repository architecture invariants")` in `tests/unit/tooling/purity.test.ts` (enforcing the historic 100% global `<= 385`-line `src/` ceiling across ALL 570 non-`types.ts` modules in `src/` including `src/main.ts`, zero `any` and zero non-`const` `as` casts, and 100% `try { ... } catch`-guarded `.setPointerCapture(` and `localStorage`/`sessionStorage` calls) and `it("enforces whole-repo CSS, ARIA 1.2, WCAG 1.1.1, and keydown modifier/form invariants")` in `tests/unit/platform/input-accessibility.test.ts` (guarding all 93/93 `src/ui/*.css` files for zero bare `:hover` outside `@media (hover: hover)`, 100% `:focus-visible` & `-webkit-touch-callout: none`, 100% dual `data-reduced-motion` + `prefers-reduced-motion`, 36/36 non-shrinking modal/dialog/banner/toast/plaque entrance `@keyframes` including `heart-toast-in` and `heart-toast-touch-in`, 100% explicit button `type`, 100% WCAG 1.1.1 `<svg>`/`<img>`, 100% W3C ARIA 1.2 `role="tablist"` / `role="dialog"` / `role="progressbar"`, and 100% editable-form `input, textarea, select` on global `keydown` listeners) — landing the final 16 zero-behavior formatting trims (`journal-field-note-data.ts`, `scores-sanctuary.ts`, `scores-rooms.ts`, `story-chronicle-specs.ts`, `map-fullscreen.ts`, `npc-life.ts`, `main.ts`, `sim.ts`, `postcard.ts`, `journal.ts`, `overworld-render.ts`, `scores-wave3.ts`, `battle-foes.ts`, `hook.ts`, `journal-progress.ts`, and `battle-items.ts`, every one `<= 384` lines) to bring ALL 570 non-`types.ts` `.ts` files in `src/` strictly `<= 385` lines with zero behavioral, visual, musical, save, or replay-hash shifts, and syncing the `vision`-audited Town Plaza south exit-signpost edge in `tests/e2e/battle-core.spec.ts-snapshots/battle-intro-chromium-darwin.png` and `battle-reward-chromium-darwin.png`,
  and Milestone 475 / Track E19EZ completing Steam Deck / Gamepad analog Right-Stick smooth scrolling for both Room Decor Picker (`src/ui/decor-picker.ts` `375 < 380` lines) and Inventor Workbench (`src/ui/workbench.ts` `339 < 350` lines) by adding optional `scrollBy?: (deltaY: number) => boolean` to `ShortcutDecorControl` and polling `computeJournalScrollDelta(gamepad.rightStickY())` inside `createGamepadShortcutsPoller` (`src/shell/input-gamepad.ts` `189 < 190` lines, calling `invalidate()` whenever `deps.decorPicker?.scrollBy?.(stickScroll) === true`, routed through `clubhouseHub.shortcuts` in `src/ui/workbench.ts`), extending the permanent non-shrinking UI entrance gate in `tests/unit/platform/input-accessibility.test.ts` to 38/38 across all 94/94 CSS files (adding `gem-toast.css:gem-toast-in` and `gem-toast.css:gem-toast-touch-in`) alongside live gamepad Right-Stick coverage, and executing two pure zero-cycle headroom splits off the `#1` and `#2` largest non-`types.ts` modules across all of `src/`: extracting Pixi-free, DOM-free dialogue partner resolution & NPC emote entry collection (`DialogueEmotePartner`, `NpcEmoteEntry`, `resolveDialoguePartner`, `collectNpcEmoteEntries`) into zero-cycle `src/render/emotes-dialogue.ts` (`116 < 120` lines, auto-routed into `render-engine`, zero imports from `./emotes`, re-exported `===` through `src/render/emotes.ts` `385 -> 270 < 280` lines) and extracting `drawHalo`, `buildKeepsakeWreath`, and `buildKeepsakeCompass` into zero-cycle `src/render/keepsake-textures-meadow.ts` (`204 < 210` lines, auto-routed into `render-engine`, zero imports from `./keepsake-textures-valley`, slimming `src/render/keepsake-textures-valley.ts` `384 -> 191 < 205` lines with 100% bit-identical canvas textures) with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 476 / Track E19FA completing 5-pillar Overworld Celebration Toast dismiss-tooltip discoverability by adding `setAttribute(toast, "title", "Click or press Enter to dismiss")` across all 5 interactive celebration toasts (`src/ui/ribbon-toast.ts` `114 < 120`, `src/ui/blessing-toast.ts` `127 < 130`, `src/ui/heart-toast.ts` `136 < 140`, `src/ui/gem-toast.ts` `145 < 150`, and `src/ui/party-toast.ts` `138 < 145`), extending the permanent domain accessibility gate in `tests/unit/platform/input-accessibility.test.ts` to certify 40/40 non-shrinking UI entrance `@keyframes` across all 95/95 CSS files (adding `party-toast.css:party-toast-in` and `party-toast.css:party-toast-touch-in` plus all 5 dismiss-tooltip assertions), and landing the final 21 zero-behavior formatting trims (`map-fullscreen.ts`, `journal-field-note-data.ts`, `scores-wilds.ts`, `scores-frontier.ts`, `boss-profiles.ts`, `save-bookmarks.ts`, `clubhouse-display.ts`, `camera-directives.ts`, `battle-check-choreography.ts`, `scores-village.ts`, `ui-gallery.ts`, `blessings.ts`, `battle-formations-data.ts`, `cutscene-math.ts`, `scores-rooms.ts`, `scores-town.ts`, `scores-interiors.ts`, `music.ts`, `audio-cue-recipes.ts`, `main.ts`, and `battle-items.ts`, every one `<= 378` lines) to tighten the permanent global `src/` architecture gate in `tests/unit/tooling/purity.test.ts` to strictly `<= 380` lines across ALL 574 non-`types.ts` `.ts` modules in `src/` (575 total `.ts` files, including `src/main.ts`!) with zero behavioral, resting visual, audio, musical, save, or replay-hash shifts,
  and Milestone 478 / Track E19FB upgrading Cloverhollow's Windows High-Contrast (`@media (forced-colors: active)`) and high-contrast (`@media (prefers-contrast: more)`) layers in `src/ui/sticker.css` to cover `[role="radio"]:focus-visible` and `[role="slider"]:focus-visible` outlines, `[role="radio"][aria-checked="true"]` `Highlight` active borders, `[role="progressbar"]` & `[role="slider"]` `2px solid CanvasText` frames, `[role="progressbar"] > *` `Highlight` fills with `forced-color-adjust: none`, and `[role="status"]:not([hidden])` `CanvasText` borders (guarded permanently in `tests/unit/platform/input-accessibility.test.ts` with zero standard-mode visual pixel diffs), alongside two pure zero-cycle headroom splits off the `#1` and `#2` largest render modules: extracting Pixi-free, DOM-free pathway/exit types, lookup tables, constants, and biome/label formatters (`AreaTrigger`, `PathwayBiome`, `SteppingStone`, `PathwayVisual`, `DoorApproachCue`, `EXIT_DOOR_CUE_RANGE`, `OUTDOOR_PATHWAY_TRIGGERS`, `COAST_PATHWAY_AREAS`, `MOUNTAIN_PATHWAY_AREAS`, `AREA_EXIT_LABELS`, `SIGN_POS_OVERRIDES`, `isPathwayExit`, `pathwayBiomeForArea`, `formatExitLabel`) into zero-cycle `src/render/exit-markers-catalog.ts` (`131 < 150` lines, auto-routed into `render-engine`, zero imports from `./exit-markers`, re-exported `===` through `src/render/exit-markers.ts` `380 -> 240 < 245` lines), and extracting Pixi-free, DOM-free NPC & wild roamer pose/frame/shadow helpers (`resolveNpcTextureFrame`, `resolveNpcWalkOrIdleFrame`, `computeNpcOverworldHeight`, `computeNpcPose`, `computeNpcShadow`, `computeRoamerBobAndFacing`, `computeCritterShadow`) into zero-cycle `src/render/overworld-render-npc.ts` (`158 < 175` lines, auto-routed into `render-engine`, zero imports from `./overworld-render`, re-exported `===` through `src/render/overworld-render.ts` `379 -> 194 < 235` lines), both verified reference-identically in `tests/unit/platform/render-camera.test.ts` with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 479 / Track E19FC completing 6-pillar Celebration Toast dismiss-tooltip & 42/42 non-shrinking UI entrance `@keyframes` certification across all 96/96 `src/ui/*.css` files in `tests/unit/platform/input-accessibility.test.ts` (raising the CSS floor `>= 95 -> >= 96`, certifying `skill-toast.css:skill-toast-in` and `skill-toast.css:skill-toast-touch-in`, adding `"src/ui/skill-toast.ts"` to the 6/6 dismiss-tooltip check, and guarding `medallionSlot.setAttribute("aria-hidden", "true")` in `src/ui/battle-skills.ts` so the polite live-region skill header announces `"<ACTOR>'S SKILLS"` cleanly without redundant decorative portrait nodes), alongside the final 18 zero-behavior formatting trims (`journal.ts` `370`, `scores-expansion.ts` `371`, `story-chronicle-specs.ts` `370`, `touch-controls.ts` `370`, `map-fullscreen.ts` `372`, `scores-village.ts` `369`, `journal-progress.ts` `370`, `progression-parsers.ts` `359`, `postcard.ts` `366`, `battle-foes.ts` `369`, `scores-wave3.ts` `371`, `scores-frontier.ts` `368`, `cutscene-actors.ts` `368`, `npc-life.ts` `368`, `scores-sanctuary.ts` `367`, `main.ts` `370`, `hook.ts` `363`, and `bestiary.ts` `367`, every one `<= 372` lines) enforcing the historic 100% global `<= 375`-line `src/` architecture gate in `tests/unit/tooling/purity.test.ts` across ALL 577 non-`types.ts` `.ts` modules in `src/` (578 total `.ts` files, including `src/main.ts`!, global max `375`) with zero behavioral, resting visual, audio, musical, save, or replay-hash shifts,
  and Milestone 481 / Track E19FD adding Journal `NOTES` & `OPTIONS` spread `Home`/`End` first/last control jump (focusing `list[0]` + resetting pane scroll to `0` on unmodified non-repeating `Home`, focusing `list[list.length - 1]` with `scrollIntoView?.({ block: "nearest" })` on unmodified non-repeating `End`, falling back to `applyModalScrollKey` when empty) and `PageUp`/`PageDown` smooth scrolling (via `applyModalScrollKey` whenever an active `NOTES` or `OPTIONS` pane overflows and moves `scrollTop`, preserving `PageUp`/`PageDown` tab-flipping at boundaries and non-overflowing spreads, `MAP` `Home`/`End`, and ARIA 1.2 `sliderSteppers` volume slider ownership) inside `src/ui/journal-nav.ts` (`312` lines), alongside two pure zero-cycle headroom splits off the `#1` largest `src/` module and `#1` largest `src/render/` module: extracting score compilation, voice-step scheduling, and track-dynamics/filter helpers (`CompiledScore`, `TrackChannel`, `StepScheduleInput`, `StepScheduleResult`, `DUCK_FILTER_OPEN_HZ`, `DUCK_FILTER_DUCKED_HZ`, `FRESH_START_TRACKS`, `duckFilterCutoff`, `resumeBarStep`, `isPlayableTrack`, `compileScore`, `scheduleScoreStep`) into zero-cycle `src/platform/music-scheduler.ts` (`163 < 180` lines, zero imports from `./music`, re-exported `===` through `src/platform/music.ts` `375 -> 233 < 245` lines), and extracting 100% Pixi-free, DOM-free party skill choreography (`PartySkillChoreographyInput`, `actorForCommand`, `shiftPose`, `applyPartySkillChoreography`) into zero-cycle `src/render/battle-check-choreography-skills.ts` (`181 < 195` lines, auto-routed into `render-engine`, zero imports from `./battle-check-choreography`, re-exported `===` through `src/render/battle-check-choreography.ts` `374 -> 171 < 200` lines), verified in `tests/unit/platform/input-accessibility.test.ts`, `tests/unit/platform/audio-soundtrack.test.ts`, and `tests/unit/battle/presentation.test.ts` with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 482 / Track E19FE polishing World Explorer Atlas (`src/ui/journal-world-atlas.ts` `365 <= 370` lines) with `!event.repeat` guards on both Spotlight & Grid `KeyH` jump-to-current-area handlers (focusing `.journal-world-atlas-item.is-current` with `{ preventScroll: true }` before `scrollIntoView({ block: "nearest" })`) and adding unmodified, non-repeating `KeyU`/`Shift+U` jump-to-next/previous-unvisited revealed area in Grid mode (filtering revealed entries not yet stamped via `getVisitedAreas()`/`isAtlasVisited`, widening filter via `selectFilter("all", false)` when the target belongs to another land, focusing `[data-area="${target.id}"]`, scrolling into view, and invoking `options?.onStep?.()`), syncing the `vision`-audited 9-pixel `Stickers 18/36` digit in `tests/e2e/journal-map.spec.ts-snapshots/journal-map-routes-1280-chromium-darwin.png` (`art/review/m482-journal-map-diff-audit.jpg`), and landing the final 19 zero-behavior formatting trims (`decor-picker.ts` `365`, `sim.ts` `368`, `scores-wilds.ts` `356`, `scores-town.ts` `368`, `workbench.ts` `366`, `battle-commands.ts` `358`, `camera-directives.ts` `365`, `scores-interiors.ts` `361`, `ui-gallery.ts` `365`, `battle-formations-data.ts` `358`, `postcard-canvas.ts` `363`, `map-fullscreen.ts` `366`, `journal-camp.ts` `363`, `overworld-pointer.ts` `363`, `skills.ts` `361`, `battle-items.ts` `367`, `scores-wave3.ts` `369`, `scores-expansion.ts` `365`, and `audio-cue-recipes.ts` `365`, every one `<= 369` lines) enforcing the historic 100% global `<= 370`-line `src/` architecture gate in `tests/unit/tooling/purity.test.ts` across ALL 581 non-`types.ts` `.ts` modules in `src/` (582 total `.ts` files, including `src/main.ts` `370`!) with zero behavioral, audio, musical, save, or replay-hash shifts,
  and Milestone 484 / Track E19FF adding OS-modifier-safe `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation to Journal Camp's Specialty Treats strip (`treatsStrip` in `src/ui/journal-camp.ts` `364 <= 370` lines via shared `stepStripIndex`, stepping cleanly across enabled visible `.journal-treat-pill` buttons including Clover Wake-Up Tea with positive-modulo wrapping, `preventDefault()`, `stopPropagation()`, and `focus({ preventScroll: true })` so keyboard users never flip Journal pages while browsing Specialty Treats), guarding all 7 `art/review/m47*.jpg` screenshot writes across `tests/e2e/journal-map.spec.ts`, `tests/e2e/overworld-traversal.spec.ts`, and `tests/e2e/battle-systems.spec.ts` behind `CLOVERHOLLOW_REVIEW_SHOTS === "1"` (and restoring the 3 untouched `art/review/m478-*.jpg` captures from `ddf48fe7`) so standard `just e2e` runs never dirty tracked review artifacts, and landing two pure zero-cycle headroom splits off the tied `#1` largest non-`types.ts` modules across all of `src/`: extracting the 4 self-contained inline SVG touch-control icon builders (`lanternIcon`, `fluteIcon`, `lassoIcon`, `journalIcon`, plus private `svgNode`, every `<svg>` carrying `aria-hidden="true"` and zero `<text>`, zero imports from `./touch-controls`) into zero-cycle `src/ui/touch-icons.ts` (`145 < 165` lines, re-exported `===` through `src/ui/touch-controls.ts` `370 -> 227 < 230` lines), and extracting `CanvasContext`, `CanvasFactory`, `TextureFactory`, `buildKeepsakeCrystal`, `buildKeepsakePin`, and `buildKeepsakeGeode` (zero imports from `./keepsake-textures`, auto-routed into `render-engine`) into zero-cycle `src/render/keepsake-textures-core.ts` (`212 < 220` lines, re-exported `===` through `src/render/keepsake-textures.ts` `370 -> 178 < 205` lines with 100% bit-identical canvas textures), verified in `tests/unit/platform/input-accessibility.test.ts` and `tests/unit/platform/render-camera.test.ts` with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 486 / Track E19FG adding `button.journal-audio` to `JOURNAL_NOTES_HORIZONTAL_SELECTOR` and including `button.journal-audio:not([hidden])` and `button.journal-volume-slider:not([hidden])` in `inspectableSlots()` inside `src/ui/journal-nav.ts` (`314 <= 370` lines) so pressing `ArrowRight` from `Toggle sound` steps focus cleanly onto the adjacent `Sound volume` slider instead of flipping the Journal to `MAP`, alongside two pure zero-cycle headroom splits off the tied `#1` largest non-`types.ts` modules across all of `src/`: extracting pure `SceneSpec` and `SCENE_SPECS` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./story-chronicle-specs`, auto-routed into `core-engine`) into zero-cycle `src/core/story-chronicle-scenes.ts` (`177 < 185` lines, re-exported `===` through `src/core/story-chronicle-specs.ts` `370 -> 194 < 205` lines), and extracting the Journal shell/header/supplies/tab-bar/notes/party-member DOM builders & `stepJournalPage` (`JournalPage`, `JournalSupplyPill`, `JournalMemberEntry`, `JournalHeaderChrome`, `stepJournalPage`, `createSupplyPill`, `createJournalHeaderChrome`, `syncJournalNotes`, `syncJournalMembers`, every `<button>` setting `.type = "button"`, every `<svg>` carrying `aria-hidden="true"`, zero imports from `./journal`, auto-routed into `ui-journal-modals`) into zero-cycle `src/ui/journal-chrome.ts` (`141 < 145` lines, re-exported `===` through `src/ui/journal.ts` `370 -> 267 < 270` lines), verified in `tests/unit/platform/input-accessibility.test.ts`, `tests/unit/persistence/journal-albums.test.ts`, and `tests/unit/story/progression-arcs.test.ts` with zero behavioral regressions, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 487 / Track E19FH adding unmodified, non-repeating `KeyR` reset-to-fit (`fitAll()`) shortcut parity beside `Digit0`/`Numpad0`/`"0"` inside `src/ui/map-fullscreen.ts` (`367 <= 368 <= 370` lines, guarded by `noMod` so `Cmd+R`/`Ctrl+R` reload stays untouched), raising the permanent `src/ui/*.css` accessibility floor in `tests/unit/platform/input-accessibility.test.ts` from `>= 96` to `>= 97` (certifying `src/ui/battle-treat-polish.css` alongside all 97 stylesheets), and landing two pure zero-cycle headroom splits off the `#1` largest `src/shell/` and tied `#1` largest `src/render/` modules: extracting Credits View projection & Journal auxiliary builders (`StickerPrizeArt`, `JournalArt`, `AtlasFrameResolver`, `cropCreditFrame`, `buildBadgesView`, `buildBestiaryView`, `buildJournalMembers`, `normalizeCreditPortraitName`, `resolveCreditPortrait`, `buildCreditsView`, zero imports from `./journal-view-model`) into zero-cycle `src/shell/credits-view-model.ts` (`181 < 185` lines, re-exported `===` through `src/shell/journal-view-model.ts` `369 -> 209 < 235` lines), and extracting the 100% Pixi-free, DOM-free alpine wilds atmosphere evaluator (`addChimneyWisps`, `evaluateAlpineBiomeAtmosphere` for `pass` & `summit`, zero imports from `./atmosphere-biomes`, auto-routed into `render-engine`) into zero-cycle `src/render/atmosphere-biomes-wilds.ts` (`148 < 195` lines, slimming `src/render/atmosphere-biomes.ts` `369 -> 192 < 210` lines with bit-identical `WILDS_BIOME_AREAS` and `evaluateWildsBiomeAtmosphere`), verified in `tests/unit/platform/input-accessibility.test.ts`, `tests/unit/persistence/journal-albums.test.ts`, and `tests/unit/platform/render-camera.test.ts` with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 489 / Track E19FI eliminating horizontal and vertical long-name overflow on Ending Credits sticker cards at full `18 px` (`src/ui/credits.css`: adding `grid-template-columns: minmax(0, 1fr)` on `.credits-entry`, `min-width: 0; max-width: 100%; overflow-wrap: break-word; text-wrap: balance;` on `.credits-entry-name`, responsive `width: clamp(124px, 10vw, 128px); height: auto; min-height: 86px;` with `column-gap: 6px; padding: 4px 3px 5px;` and `line-height: 1.04; letter-spacing: -0.015em;` on desktop standard cards, plus `max-width: min(856px, 100%); column-gap: 6px; row-gap: 5px;` and `width: clamp(128px, 10.7vw, 138px);` with `line-height: 1.04; letter-spacing: -0.015em;` on desktop `data-cast-density="expanded"` cards, verified with zero card overflow and zero desktop scroll in `tests/e2e/qa-ending.spec.ts` and `art/review/m489-ending-credits-containment-audit.jpg`) alongside two pure zero-cycle headroom splits off the `#1` largest `src/core/` and `#1` largest `src/render/` modules: extracting 100% pure Charm Pin types, constants, and lookup/ownership/PP helpers (`BadgeId`, `BadgeCategory`, `BadgeUnlock`, `BadgeSpec`, `BadgeCatalogue`, `BadgeModifiers`, `JournalBadgeEntry`, `JournalBadgesView`, `BASE_PIN_POINTS`, `MAX_PIN_POINTS`, `maxPinPoints`, `badgeById`, `isBadgeUnlockedByProgress`, `ownedBadgeIds`, `isBadgeOwned`, `equippedBadgeIds`, `hasEquippedBadge`, `usedPinPoints`, zero imports from `./badges`, auto-routed into `core-engine`) into pure zero-cycle `src/core/badges-catalog.ts` (`183 < 215` lines, re-exported `===` through `src/core/badges.ts` `369 -> 198 < 205` lines), and extracting 100% Pixi-free, DOM-free defeat cutscene timing constants, types, easing/spin/sparkle helpers, and `defeatOptionsReady` (`DEFEAT_FADE_TICKS`, `DEFEAT_SPIN_START`, `DEFEAT_SPIN_END`, `DEFEAT_KNEEL_START`, `DEFEAT_FALL_START`, `DEFEAT_LAND_TICK`, `DEFEAT_OPTIONS_TICK`, `DEFEAT_REDUCED_OPTIONS_TICK`, `DefeatCutsceneStage`, `DefeatSpriteSpec`, `DefeatCutsceneFrame`, `DefeatCutsceneInput`, `clamp01`, `smoothstep`, `lerp`, `resolveSpinStep`, `pushOrbitingSparkles`, `defeatOptionsReady`, zero imports from `./battle-defeat`, auto-routed into `render-engine`) into zero-cycle `src/render/battle-defeat-math.ts` (`118 < 160` lines, re-exported `===` through `src/render/battle-defeat.ts` `369 -> 208 < 240` lines), verified in `tests/unit/battle/progression-vitals.test.ts`, `tests/unit/battle/presentation.test.ts`, and `tests/e2e/qa-ending.spec.ts` with zero behavioral regressions, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 491 / Track E19FJ wiring W3C ARIA 1.2 `aria-describedby` live-footer linking across all 3 Battle Sub-Trays via `setAttribute(...)` (`src/ui/battle-skills.ts` `330` lines: `battle-skill-detail`, `src/ui/battle-treat-polish.ts` `103 < 105` lines: `battle-treat-detail`, and `src/ui/battle-ally-polish.ts` `104 < 105` lines: `battle-ally-detail`, permanently guarded in `tests/unit/platform/input-accessibility.test.ts`) alongside the final 23 zero-behavior formatting trims (`main.ts` `362`, `battle-foes.ts` `363`, `scores-wave3.ts` `359`, `scores-village.ts` `360`, `save-bookmarks.ts` `357`, `journal-field-note-data.ts` `355`, `npc-life.ts` `362`, `scores-town.ts` `362`, `scores-frontier.ts` `359`, `sim.ts` `360`, `journal-progress.ts` `356`, `cutscene-actors.ts` `361`, `boss-profiles.ts` `360`, `map-fullscreen.ts` `361`, `battle-meters.ts` `361`, `discoveries.ts` `357`, `scores-sanctuary.ts` `352`, `scores-rooms.ts` `359`, `geometry.ts` `359`, `bestiary.ts` `351`, `battle-items.ts` `361`, `postcard.ts` `362`, and `workbench.ts` `358`, every one `<= 363` lines) tightening the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 370` to strictly `<= 365` lines across ALL 591 non-`types.ts` `.ts` modules in `src/` (592 total `.ts` files including `src/main.ts`, global max `365`) with zero behavioral, resting visual, audio, musical, save, or replay-hash shifts,
  and Milestone 492 / Track E19FK closing Critterpedia Field Note Inspection Modal keyboard ergonomics (`src/ui/journal-field-note.ts` `323` lines & `src/ui/journal-field-note-dialog.ts` `167 < 175` lines exposing `card: HTMLElement`) by absorbing repeating unmodified `Backspace`/`[`/`]`/`Home`/`End` cleanly, stepping entries via repeat-safe `modalBracketDelta(event)` alongside `ArrowLeft`/`ArrowRight`, guarding `Home`/`End` with `!event.repeat && !event.shiftKey`, and scrolling tall Field Note cards (including Enrichment & Dream Blessing plaques) smoothly via `applyModalScrollKey([fieldDialog.card], key)` on unmodified `ArrowUp`/`ArrowDown`/`PageUp`/`PageDown`, raising the permanent `src/ui/*.css` accessibility floor in `tests/unit/platform/input-accessibility.test.ts` from `>= 97` to `>= 98` (certifying `src/ui/journal-field-note-extra.css` across all 98 stylesheets), and landing two pure zero-cycle headroom splits off the tied `#1` largest non-`types.ts` modules across all of `src/`: extracting 100% Pixi-free, DOM-free Encore Trophy sparkle/glow & Sunberry Bloom mote evaluators (`ClubhouseEncoreTrophySparkle`, `ClubhouseEncoreTrophyGlow`, `ClubhouseSunberryMote`, `ENCORE_TROPHY_PERCH`, `evaluateEncoreTrophySparkles`, `hasSunberryBloom`, `evaluateSunberryMotes`, plus private `storyCount`, zero imports from `./clubhouse-decor-math`, auto-routed into `render-engine`) into zero-cycle `src/render/clubhouse-decor-glow.ts` (`136 < 160` lines, re-exported `===` through `src/render/clubhouse-decor-math.ts` `365 -> 219 < 225` lines), and extracting 100% Pixi-free, DOM-free Ink camera-tag extraction/parsing & dialogue focus resolution (`CameraDirective`, `MIN_CAMERA_ZOOM`, `MAX_CAMERA_ZOOM`, `extractInkCurrentTags`, `parseCameraTags`, `resolveDialogueFocus`, plus private `isRecord` & `nearestPoint`, zero imports from `./camera-directives`, auto-routed into `render-engine`) into zero-cycle `src/render/camera-tags.ts` (`172 < 175` lines, re-exported `===` through `src/render/camera-directives.ts` `365 -> 210 < 220` lines), verified in `tests/unit/platform/input-accessibility.test.ts`, `tests/unit/persistence/journal-albums.test.ts`, and `tests/unit/platform/render-camera.test.ts` with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 494 / Track E19FL closing 14-of-14 Journal modal keyboard ergonomics in Ranger Fern's Valley Sky Almanac (`src/ui/journal-weather.ts` `198 < 200` lines) via shared `applyModalScrollKey`, `isModalActivateKey`, and `modalBracketDelta` from `./journal-nav` (replacing inline `[`/`]` & `Enter`/`Space` handling, absorbing repeating unmodified `[`/`]`, adding unmodified non-repeating `KeyR` Reset-to-Auto via `selectMode("auto")`, adding unmodified `Home`/`End` edge focus with `scrollIntoView({ block: "nearest" })` + `applyModalScrollKey([card], key)`, and `PageUp`/`PageDown` scrolling via `applyModalScrollKey([card], key)`, permanently enforced across all 14 Journal modals in `tests/unit/platform/input-accessibility.test.ts`), alongside two pure zero-cycle headroom splits off `#1` and `#3` largest UI modules: extracting Decor Picker shell, signature, stay-open, document flag, button focus/identity/restore, and section jump helpers (`DecorPickerRoom`, `DecorPickerFeedback`, `DecorPickerShell`, `decorFeedbackEffect`, `decorRenderSignature`, `canDecorPickerStayOpen`, `buildDecorPickerShell`, `syncDecorDocumentFlag`, `enabledDecorButtons`, `findFocusedDecorButton`, `focusDecorButton`, `decorButtonIdentity`, `restoreDecorFocus`, `focusDecorSection`, zero imports from `./decor-picker`, auto-routed into `ui-overlays`) into zero-cycle `src/ui/decor-picker-chrome.ts` (`139 < 145` lines, re-exporting `decorFeedbackEffect`, `DecorPickerRoom`, and `DecorPickerFeedback` reference-identically through `src/ui/decor-picker.ts` `365 -> 246 < 255` lines), and extracting Battle HUD key/dialogue/meter helpers, SVG icons (`aria-hidden="true"`, zero `<text>`), and action button builder (`BattleActionKeys`, `battleActionKeys`, `battleTalkDialogueView`, `talkChoicesShown`, `battleMeterRemaining`, `battlePathIcon`, `sparkleStarIcon`, `softenSparkleIcon`, `calmHeartIcon`, `fluteNoteIcon`, `makeBattleActionButton`, plus private `clamp01`, zero imports from `./battle`, auto-routed into `ui-overlays`) into zero-cycle `src/ui/battle-hud-icons.ts` (`113 < 125` lines, re-exporting `BattleActionKeys`, `battleActionKeys`, `battleTalkDialogueView`, `talkChoicesShown`, `battleMeterRemaining`, `battlePathIcon`, and `fluteNoteIcon` reference-identically `===` through `src/ui/battle.ts` `364 -> 263 < 275` lines), verified in `tests/unit/platform/input-accessibility.test.ts`, `tests/unit/economy/garden-workbench.test.ts`, and `tests/unit/battle/presentation.test.ts` with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 497 / Track E19FM closing 14-of-14 (100%) Journal modal shared keyboard primitives across `src/ui/journal-cast.ts` (`319 <= 325` lines), `src/ui/journal-badges.ts` (`361 <= 362 <= 365` lines), `src/ui/journal-bestiary.ts` (`361 <= 365` lines), `src/ui/journal-hearts.ts` (`256 <= 365` lines), and `src/ui/journal-world-atlas.ts` (`234 < 235` lines) via shared `isModalDismissKey`, `isModalActivateKey`, `modalDigitIndex`, `applyModalScrollKey`, `Home`/`End`, and repeat-safe `modalBracketDelta` (eliminating `Cmd+[`/`Cmd+]`/`Cmd+Space`/`Cmd+ArrowLeft` OS-modifier leaks, absorbing repeating unmodified `[`/`]` cleanly, guarding `Home`/`End` with `!event.repeat && !event.shiftKey`, and permanently certifying all 14 Journal modals in `tests/unit/platform/input-accessibility.test.ts`), alongside two pure zero-cycle headroom splits off the tied `#1` largest non-`types.ts` modules across all of `src/`: extracting World Explorer Atlas shell, header/body/grid/spotlight renderers, filter/visited/unvisited-jump/grid-focus helpers, and trigger sync (`WorldAtlasFilter`, `WorldAtlasShell`, `WorldAtlasRenderContext`, `worldAtlasFilterOrder`, `stepWorldAtlasFilter`, `filterWorldAtlasEntries`, `formatExploredAtlasCount`, `isAtlasFocusable`, `isAtlasVisited`, `pickUnvisitedAtlasTarget`, `focusNextAtlasGridCard`, `buildWorldAtlasShell`, `renderWorldAtlasBody`, `syncWorldAtlasTrigger`, zero imports from `./journal-world-atlas`, auto-routed into `ui-journal-modals`) into zero-cycle `src/ui/journal-world-atlas-card.ts` (`172 < 175` lines, slimming `src/ui/journal-world-atlas.ts` `365 -> 234 < 235` lines with `===` re-exports), and extracting the 34 overworld/reward/minigame Web Audio cue recipes (`WorldSoundCue`, `worldCueRecipes`, zero imports from `./audio-cue-recipes`, routed cleanly into `audio-scores` via `cue-recipes(-[a-z0-9]+)?` in `vite.config.ts` so `ui-gallery.html` never pulls in `game`/`src/main.ts`) into zero-cycle `src/platform/audio-cue-recipes-world.ts` (`189 < 195` lines, slimming `src/platform/audio-cue-recipes.ts` `365 -> 193 < 220` lines with 100% identical runtime recipes for every `SoundCue`), verified in `tests/unit/platform/input-accessibility.test.ts`, `tests/unit/persistence/journal-albums.test.ts`, and `tests/unit/platform/audio-soundtrack.test.ts` with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 499 / Track E19FN tightening Dream Memory Shrine (`src/ui/encore-shrine.ts` `359 <= 360` lines) with inline repeat-safe `KeyF` filter cycling (`if (!event.repeat) setFilter(...)` inside `consume`) and `!event.shiftKey` + repeat-absorbing `Digit0`/`Numpad0` & `KeyC` Star Challenge preset guards (permanently guarded in `tests/unit/platform/input-accessibility.test.ts`), raising the permanent `src/ui/*.css` accessibility floor in `tests/unit/platform/input-accessibility.test.ts` from `>= 98` to `>= 100` (certifying all 100/100 stylesheets including `encore-shrine-filters.css` & `decor-picker-visitors.css` and tightening `map-fullscreen.ts` to `<= 360` lines), and landing the final 25 zero-behavior formatting trims (`scores-expansion.ts` `357`, `ui-gallery.ts` `355`, `journal-camp.ts` `356`, `postcard-canvas.ts` `354`, `battle-foes.ts` `356`, `overworld-pointer.ts` `356`, `assets.ts` `356`, `clubhouse-display.ts` `357`, `hook.ts` `357`, `postcard.ts` `358`, `npc-life.ts` `355`, `scores-town.ts` `352`, `main.ts` `358`, `progression-parsers.ts` `353`, `map-fullscreen.ts` `358`, `journal-bestiary.ts` `358`, `journal-badges.ts` `356`, `flute-wheel.ts` `350`, `battle-meters.ts` `352`, `cutscene-math.ts` `356`, `scores-interiors.ts` `353`, `story-hint.ts` `351`, `skills.ts` `347`, `cutscene-actors.ts` `353`, and `battle-items.ts` `359`, every one `<= 359` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 365` to strictly `<= 360` lines across ALL 600 non-`types.ts` `.ts` modules in `src/` (601 total `.ts` files including `src/main.ts`, file floor `>= 600`, global max `360`) with zero behavioral, resting visual, audio, musical, save, or replay-hash shifts,
  and Grand Landmark Milestone 500 / Track E19FO closing 100% repeat-safe `Enter`/`Space`/`KeyZ` activation and held-`Backspace` browser-Back absorption across all Clubhouse & Shrine overlays (`src/ui/workbench.ts` `340 <= 360` lines guarding `Enter`/`Space`/`KeyZ` with `if (event.repeat !== true) activateFocused()` to prevent accidental 30×/sec coin spending or crafting while holding Confirm; `src/ui/decor-picker.ts` `251 < 260` lines absorbing repeating `Escape`/`Backspace`/`KeyX`/`KeyB` cleanly so held `Backspace` never triggers browser Back navigation, upgrading `modalDigitIndex(event, 5)` -> `modalDigitIndex(event, 6)` so `Digit6` jumps directly to Clubhouse's 6th `Visiting Friends` `.decor-section`, and absorbing repeating `Enter`/`Space`/`KeyZ` via `if (!event.repeat) activateFocused(); return consume();`; `src/ui/encore-shrine.ts` `358 <= 360` lines guarding `Escape`/`KeyX`/`KeyB`/`Backspace`, `KeyZ`, and `Enter`/`Space` with `!event.repeat` inside `consume(...)` and absorbing repeated `Enter`/`Space` on focused buttons — all permanently certified in `tests/unit/platform/input-accessibility.test.ts`), alongside two pure zero-cycle headroom splits off the tied `#1` largest non-`types.ts` modules across all 603 files in `src/`: extracting 100% pure `battleCalmXp`, `nextSparkle`, `widenBattleCheck`, `resolveEncoreSparkle`, `applyCritterCommandStatuses`, `resolveBurstDefense`, `togetherCalm`, and `answerFeeling` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./battle-outcomes`, auto-routed into `core-engine`) into zero-cycle `src/core/battle-outcomes-defense.ts` (`166 < 170` lines, re-exported `===` through `src/core/battle-outcomes.ts` `360 -> 208 < 220` lines, verified in `tests/unit/battle/core-loop.test.ts`), and extracting 100% pure `BossPhase2Profile` and the 8 expansion boss Phase-2 profiles (`EXPANSION_BOSS_PHASE2_PROFILES`, zero imports from `./boss-profiles`, auto-routed into `core-engine`) into zero-cycle `src/core/boss-profiles-expansion.ts` (`166 < 200` lines, re-exporting `type BossPhase2Profile` and spreading bit-identical 17 distinct boss / 18-key `BOSS_PHASE2_PROFILES` in `src/core/boss-profiles.ts` `360 -> 187 < 200` lines, verified in `tests/unit/battle/presentation.test.ts`) — completing full-repo 500-Milestone ship certification across all 602 non-`types.ts` `.ts` modules (`<= 360` lines), all 100/100 `src/ui/*.css` full-a11y stylesheets, and zero behavioral, resting visual, audio, save, or replay-hash shifts,
  and Milestone 501 / Track E19FP upgrading Save Bookmarks (`src/ui/save-bookmarks.ts` `360 <= 360` lines) with modifier-safe `Escape` dismissal (`((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape")`), unmodified one-handed WASD navigation (`KeyW: "up"`, `KeyS: "down"`, `KeyA: "left"`, `KeyD: "right"`) alongside Arrows, and `!event.shiftKey`-guarded `BracketLeft`/`BracketRight` & WASD (`unshiftedNav`, so `Shift+[` never unexpectedly moves slots, permanently verified in `tests/unit/persistence/save-slots.test.ts`), alongside two pure zero-cycle headroom splits off the tied `#2` largest `src/core/` modules: extracting 100% pure `distance`, `pointInPolygon`, `closestPointOnPolygon`, `distanceToPolygon`, `pushFromPolygon`, `resolveCollision`, `validResolved`, `vertex`, and `beyond` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./geometry`, auto-routed into `core-engine`) into zero-cycle `src/core/geometry-polygons.ts` (`149 < 160` lines, re-exported `===` through `src/core/geometry.ts` `359 -> 220 < 225` lines, verified in `tests/unit/world/movement-navigation.test.ts`), and extracting 100% pure `KeepsakeBlessingCategory`, `KeepsakeBlessingSpec`, `KeepsakeBlessingEntry`, `DreamBlessingBonuses`, `ActiveBlessingEffects`, `KeepsakeBlessingSummary`, `KEEPSAKE_BLESSING_IDS`, `isKeepsakeId`, `KEEPSAKE_BLESSINGS`, and `keepsakeBlessingFor` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./blessings`, auto-routed into `core-engine`) into zero-cycle `src/core/blessings-catalog.ts` (`156 < 165` lines, re-exported `===` through `src/core/blessings.ts` `359 -> 215 < 220` lines, verified in `tests/unit/story/progression-arcs.test.ts`), with zero behavioral, resting visual, audio, save, or replay-hash shifts,
  and Milestone 503 / Track E19FQ adding an unmodified `Backspace` browser-Back guard to the Battle Defeat recovery overlay (`src/ui/battle-defeat.ts` `126 <= 360` lines: `!section.hidden && !event.ctrlKey && !event.metaKey && !event.altKey && event.code === "Backspace"` calls `event.preventDefault(); return;` after the editable-form guard so pressing or holding `Backspace` never triggers Safari/WebKit browser Back navigation while OS chords like `Cmd+Backspace` still pass through), upgrading Discovery Walkthrough step navigation (`src/shell/discoveries.ts` `359 <= 360` lines: wiring `PageDown` -> `nextStep("ui")` and `PageUp` -> `prevStep("ui")` alongside `ArrowRight`/`ArrowLeft`, and guarding `KeyD`/`BracketRight` & `KeyA`/`BracketLeft` against `event.shiftKey` so `Shift+[` / `Shift+]` never step accidentally, permanently verified in `tests/unit/platform/input-accessibility.test.ts`), alongside two pure zero-cycle headroom splits off the tied `#2` and `#3` largest `src/core/` modules: extracting 100% pure `addTreat`, `consumeTreat`, `purchaseTreat`, `purchaseSnack`, `applyItemTags`, `battleMessage`, `moveOn`, `restTurn`, `buildVitalRestorePatches`, `rollTreatSaver`, and `snackFeelingGain` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./battle-items`, auto-routed into `core-engine`) into zero-cycle `src/core/battle-items-inventory.ts` (`151 < 160` lines, re-exporting all 8 public functions `===` through `src/core/battle-items.ts` `359 -> 227 < 230` lines, verified in `tests/unit/battle/core-loop.test.ts`), and extracting 100% pure `TOOL_IDS`, `LanternTierBonuses`, `LassoTierBonuses`, `FluteTierBonuses`, `isToolId`, `isToolTier`, `toolTierOf`, `normalizeToolTiers`, `withToolTiers`, `validToolTiers`, `lanternTierBonuses`, `lassoTierBonuses`, and `fluteTierBonuses` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./workbench`, auto-routed into `core-engine`) into zero-cycle `src/core/workbench-tiers.ts` (`153 < 180` lines, re-exporting every extracted public type, constant, and function `===` through `src/core/workbench.ts` `358 -> 148 < 225` lines, verified in `tests/unit/economy/garden-workbench.test.ts`), with zero behavioral, resting visual, audio, save, or replay-hash shifts,
  and Milestone 504 / Track E19FR polishing Fullscreen Interactive Valley Map HUD controls (`src/ui/map-fullscreen-hud.ts` `345 <= 355 <= 360` lines) with concise desktop hover shortcut tooltips (`title`) on all 7 HUD action buttons (`zoomOutBtn`, `zoomPctBtn`, `zoomInBtn`, `centerMeBtn`, `centerGoalBtn`, `landmarksBtn`, and `closeBtn`) and `aria-hidden="true"` on the decorative `.map-fs-kbd` keycap badges (`1`–`4`, `L`, and `Esc`) so screen readers announce clean button `aria-label`s without trailing keycap noise (verified in `tests/unit/world/weather-wayfinder.test.ts`), alongside first-principles single-source-of-truth deduplication in `src/core/battle-commands.ts` (`358 -> 319 < 320` lines: deleting the 5 duplicate implementations of `addTreat`, `consumeTreat`, `purchaseTreat`, `restTurn`, and `battleMessage` and re-exporting them reference-identically `===` from pure zero-cycle `src/core/battle-items-inventory.ts`, verified in `tests/unit/battle/core-loop.test.ts`), and a pure zero-cycle headroom split off `src/core/party.ts` (`357 -> 179 < 190` lines: extracting 100% pure `facingFromDelta`, `pathDistance`, `updateFollower`, and `heldPlateForMember` with zero DOM/Pixi/timers/`Date`/`Math.random`/I/O and zero imports from `./party`, auto-routed into `core-engine`, into zero-cycle `src/core/party-follower.ts` `180 < 185` lines, verified in `tests/unit/story/party-roster.test.ts`), with zero behavioral, resting visual, audio, save, or replay-hash shifts,
  and Milestone 506 / Track E19FS polishing HUD Key-Hint Pills (`src/ui/hud-hints.ts` `346 <= 350 <= 355` lines) with `aria-hidden="true"` on decorative `<kbd class="hud-hint-key">` badges so screen readers announce clean `aria-label`s without redundant raw keycap letters, plus initial and live zero-churn shortcut tooltips (`root.title = \`${labelText} (${keyText})\`` synced via `syncPillKeyAndTitle` guarded by `if (pill.root.title !== nextTitle) pill.root.title = nextTitle;` across keyboard/gamepad glyphs and dynamic `Talk`/`Pet`/`Rest`/`Stand`/`Lantern on`/`Muted` states, permanently verified in `tests/unit/platform/input-accessibility.test.ts`), alongside the final 27 zero-behavior formatting trims (`save-bookmarks.ts` `351`, `scores-village.ts` `354`, `sim.ts` `354`, `discoveries.ts` `352`, `voices.ts` `350`, `scores-wave3.ts` `351`, `scores-rooms.ts` `344`, `scores-frontier.ts` `352`, `postcard.ts` `347`, `map-fullscreen.ts` `353`, `journal-bestiary.ts` `354`, `encore-shrine.ts` `353`, `keepsake-textures-expansion.ts` `350`, `main.ts` `354`, `battle-formations-data.ts` `351`, `clubhouse-display.ts` `341`, `scores-expansion.ts` `349`, `hook.ts` `352`, `journal-camp.ts` `352`, `journal-badges.ts` `353`, `battle-foes.ts` `353`, `overworld-pointer.ts` `348`, `assets.ts` `348`, `cutscene-math.ts` `351`, `scores-wilds.ts` `348`, `taco.ts` `343`, and `journal-progress.ts` `352`, every one `<= 354` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 360` to strictly `<= 355` lines across ALL 607 non-`types.ts` `.ts` modules in `src/` (608 total `.ts` files including `src/main.ts`, global max `355`) and tightening `map-fullscreen.ts` & `encore-shrine.ts` checks in `tests/unit/platform/input-accessibility.test.ts` to `<= 355` lines, with zero behavioral, resting visual, audio, musical, save, or replay-hash shifts,
  and Milestone 508 / Track E19FT upgrading Soundtrack Album (`src/ui/journal-jukebox.ts` `355 -> 232 < 235` lines & zero-cycle `src/ui/journal-jukebox-shell.ts` `144 < 150` lines auto-routed into `ui-journal-modals`) with unmodified, non-repeating `KeyR` Return-to-Area-Theme reset (`!event.repeat && !event.shiftKey && noMod && event.code === "KeyR"`: clicking `resetBtn` when `!resetBtn.hidden` to match Journal `OPTIONS` Music Box, Valley Sky Almanac, and Fullscreen Valley Map's `KeyR` reset, and falling back to pinned Room Record `nowEnhancer.jumpBtn.click()` when already on the Area Theme) plus complete desktop hover shortcut tooltips (`title`) across all Soundtrack Album controls (`Return to Area Theme (R)`, `Close Soundtrack Album (Esc)`, `Previous track (,)`, `Next track (.)`, `Toggle Favorite (F)`, `Shuffle track in category (S)`, `Pin or unpin Home Record (P)`, and `Filter <label> (1..8)` on all 8 category filter pills, verified in `tests/unit/persistence/journal-albums.test.ts`), alongside a pure zero-cycle headroom split off tied `#1` largest `src/` file `src/render/paper-grain.ts` (`355 -> 188 < 200` lines: extracting the 100% Pixi-free, DOM-free procedural cold-press watercolor paper grain generator `PAPER_GRAIN_SIZE`, `PAPER_GRAIN_LIVE_ALPHA`, `PAPER_GRAIN_PAUSED_ALPHA`, `CSS_GRAIN_SIZE`, `nextLcg`, `samplePeriodicLattice`, `computeColdPressField`, `generateColdPressPaperGrainPixels`, and `generateCssPaperGrainPixels` into zero-cycle `src/render/paper-grain-pixels.ts` `143 < 175` lines auto-routed into `render-engine` with reference-identical `===` re-exports, verified in `tests/unit/platform/render-camera.test.ts`), with zero `src/core` edits, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 509 / Track E19FU polishing desktop hover shortcut tooltips (`title`) across Charm Pins smart loadouts (`src/ui/journal-badges-loadout.ts` `205 <= 355` lines: `Equip <label> loadout (L|S|C)` on the 3 smart-loadout preset buttons and `Unpin all Charm Pins (U)` on `clearBtn`), Postcard Scrapbook lightbox controls (`src/ui/journal-postcards.ts` `333 <= 355` lines: `Pin or unpin postcard to room walls (P)`, `Save postcard as PNG (S)`, and `Remove postcard from album`), and Dream Memory Shrine filter pills (`src/ui/encore-shrine-filters.ts` `154 < 155 < 165` lines: `Filter boss memories: <label> (F / Shift+F)` on all 3 filter pills, verified in `tests/unit/persistence/journal-albums.test.ts`), alongside two pure zero-cycle headroom splits off `#4` largest `src/ui/postcard-canvas.ts` (`354 -> 149 < 165` lines: extracting 100% pure Canvas 2D postmark drawing helpers `drawCloverStamp` and `drawWeatherStamp` with zero imports from `./postcard-canvas`, auto-routed into `ui-overlays`, into zero-cycle `src/ui/postcard-canvas-stamps.ts` `192 < 215` lines, preserving bit-identical postcard output, verified in `tests/unit/persistence/journal-albums.test.ts`) and tied `#1` largest `src/render/npc-life.ts` (`355 -> 218 < 235` lines: extracting `NpcReactionPool`, `NpcLifeRenderInfo`, `NpcReactionBurstAttention`, `applyReducedMotionNpcSnapshot`, and `buildNpcLifeRenderInfo` with zero imports from `./npc-life`, auto-routed into `render-engine`, into zero-cycle `src/render/npc-life-draw.ts` `151 < 155` lines while preserving 100% of `NpcLifeController`'s API, `isAdultNpc`, and `NpcLifeRenderInfo`, verified in `tests/unit/story/npcs-cutscenes.test.ts`), with zero `src/core` edits, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Landmark Milestone 510 / Track E19FV polishing desktop hover shortcut tooltips (`title`) across Cast Yearbook (`src/ui/journal-cast-voice.ts` `180` lines: `Hear <displayName>'s voice (V)` on `.journal-cast-voice-btn` and `<label> expression (1..5)` on each expression switcher button), Valley Sky Almanac (`src/ui/journal-weather.ts` `198 < 200` lines: `Auto Biome Cycle (1 / R)` on `auto` and `<label> (2..5)` on each sky-mode button in `COZY_WEATHER_MODES`), and Inventor Workbench tabs (`src/ui/workbench-chrome.ts` `137` lines: `<label> (1..3)` on each Workbench tab button, all verified in `tests/unit/platform/input-accessibility.test.ts`), alongside the final 30 zero-behavior formatting trims (`journal-field-note-data.ts` `337`, `ui-gallery.ts` `338`, `journal-bestiary.ts` `349`, `scores-village.ts` `348`, `main.ts` `349`, `sim.ts` `347`, `map-fullscreen.ts` `347`, `journal-badges.ts` `345`, `encore-shrine.ts` `346`, `battle-foes.ts` `348`, `scores-interiors.ts` `344`, `cutscene-actors.ts` `345`, `progression-parsers.ts` `347`, `journal-camp.ts` `347`, `battle-meters.ts` `342`, `discoveries.ts` `339`, `scores-town.ts` `343`, `scores-sanctuary.ts` `347`, `scores-frontier.ts` `347`, `hook.ts` `342`, `journal-progress.ts` `345`, `save-bookmarks.ts` `349`, `lifecycle.ts` `344`, `cutscene-math.ts` `347`, `animation.ts` `347`, `scores-wave3.ts` `345`, `ambience.ts` `334`, `story-hint.ts` `344`, `bestiary.ts` `337`, and `battle-formations-data.ts` `343`, every single one `<= 349` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 355` to strictly `<= 350` lines across ALL 611 non-`types.ts` `.ts` modules in `src/` (612 total `.ts` files including `src/main.ts`, file floor `>= 610`, global max `350`) and tightening `map-fullscreen.ts` & `encore-shrine.ts` checks in `tests/unit/platform/input-accessibility.test.ts` to `<= 350` lines, with zero behavioral, resting visual, audio, musical, save, or replay-hash shifts,
  and Milestone 512 / Track E19FW polishing desktop hover shortcut tooltips (`title`) across the Harmony Flute Wheel (`src/ui/flute-wheel.ts` `225 < 235` lines: `Close Harmony Flute (Esc / B)` on `.flute-wheel-close` and `Play <Note> (1..4 / Arrow)` on all 4 compass note buttons), Journal `OPTIONS` Music Box (`src/ui/journal-options.ts` `266` lines: `Previous track ([ / ←)` on `prevTrack`, `Next track (] / →)` on `nextTrack`, and zero-churn `Return to area music (Enter / R)` on `nowPlaying` at creation and while browsing), and Docked Journal `MAP` Atlas filter bar (`src/ui/journal-map-inspector.ts` `190` lines: `Filter <label> (1..4)` on all 4 filter buttons in `ATLAS_FILTER_SPECS`, all verified in `tests/unit/platform/input-accessibility.test.ts`), alongside two pure zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` modules across all 611 files in `src/`: extracting 100% DOM-free Flute Wheel model/view/shortcut helpers (`FluteWheelView`, `FluteWheelShortcutAction`, `NOTE_ORDER`, `NOTE_GLYPHS`, `NOTE_NAMES`, `fluteWheelPortraitExpression`, `fluteNoteGlyph`, `fluteWheelStatusText`, `fluteWheelShortcutAction`, and `buildFluteWheelView`, zero DOM imports, zero imports from `./flute-wheel`, auto-routed cleanly into `ui-overlays`) into zero-cycle `src/ui/flute-wheel-model.ts` (`121 < 135` lines, re-exported `===` through `src/ui/flute-wheel.ts` `350 -> 225 < 235` lines, verified in `tests/unit/world/puzzles-tools.test.ts`), and extracting `drawHalo`, `tracePoly`, `traceStar`, `buildKeepsakeSketch`, and `buildKeepsakeAurora` (zero imports from `./keepsake-textures-expansion`, auto-routed into `render-engine`) into zero-cycle `src/render/keepsake-textures-alpine.ts` (`218 < 230` lines, slimming `src/render/keepsake-textures-expansion.ts` `350 -> 142 < 165` lines while preserving 100% bit-identical canvas textures for all 4 expansion keepsakes, verified in `tests/unit/platform/render-camera.test.ts`), with zero `src/core` edits, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 513 / Track E19FX fixing World Explorer Atlas Spotlight `KeyH` jump-to-current-area when `unvisitedOnly === true` (`src/ui/journal-world-atlas.ts` `256 < 265` lines: clearing `if (unvisitedOnly) unvisitedOnly = false;` right before `if (activeFilter !== "all") activeFilter = here.landId; openSpotlight(here);` to match Grid mode so jumping to Fae's current visited area never filters `here` out and closes Spotlight) and polishing World Explorer Atlas hover shortcut tooltips (`src/ui/journal-world-atlas-card.ts` `212 <= 220` lines: `unvisitedBtn.title = "Show only unvisited areas (V)"` and `closeBtn.title = "Close World Explorer Atlas (Esc)"`, verified in `tests/unit/world/weather-wayfinder.test.ts`), alongside two pure zero-cycle headroom splits off the two tied `#3` largest non-`types.ts` modules across all of `src/`: extracting 100% pure, navigator/window-free Gamepad frame, latch, and button-polling helpers (`StandardGamepad`, `gamepadFrame`, `combineInputFrames`, `GamepadLatch`, `gamepadBumpers`, `gamepadSelectPressed`, `GamepadPhotoAction`, `gamepadWayfinderPressed`, `gamepadPhotoButtons`, `gamepadPhotoFramePressed`, `gamepadRightStickY`, `gamepadNavDirection`, `gamepadHasActivity`, plus private `pressed`, `stick`, `padFrame`, zero `navigator`/`window` globals, zero imports from `./gamepad`) into zero-cycle `src/platform/gamepad-poll.ts` (`219 < 225` lines, re-exported `===` through `src/platform/gamepad.ts` `349 -> 142 < 155` lines, verified in `tests/unit/platform/input-accessibility.test.ts`), and extracting the self-contained 6-Pillar Celebration Toast detection & sync engine (`RibbonCelebrationSync`, `hasNewlyFoundKeepsake`, `hasNewlySharedHeart`, `hasNewlyJoinedPartyMember`, `createRibbonCelebrationSync`, zero imports from `./overworld-feedback`) into zero-cycle `src/shell/overworld-celebrations.ts` (`191 < 195` lines, re-exported `===` through `src/shell/overworld-feedback.ts` `349 -> 154 < 180` lines, verified in `tests/unit/platform/shell-lifecycle.test.ts`), with zero `src/core` edits, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 515 / Track E19FY polishing Critterpedia Field Note Dialog desktop hover shortcut tooltips (`src/ui/journal-field-note-dialog.ts` `170 < 175` lines: `closeBtn.title = "Close field note (Esc)"`, `prevBtn.title = "Previous entry (← / [)"`, `nextBtn.title = "Next entry (→ / ])"`) and Strategy Bestiary desktop hover shortcut tooltips (`src/ui/journal-bestiary-card.ts` `163 < 165` lines, auto-routed cleanly into `ui-journal-modals`: `closeBtn.title = "Close Strategy Bestiary (Esc)"`, `prevBtn.title = "Previous critter (←)"`, `nextBtn.title = "Next critter (→)"`, and `btn.title = \`Filter ${label} (${idx + 1})\`` on all 4 filter pills), alongside two pure zero-cycle headroom splits off `#1` `src/ui/` and `#1` `src/core/` modules: extracting `JournalBestiaryEntry`, `JournalBestiaryRenderView`, `BESTIARY_FILTERS`, `stepBestiaryFilter`, `filterBestiaryEntries`, `buildTacticalDetail`, `bestiaryViewSignature`, and `buildBestiaryShell` (explicit `type="button"`, `<svg aria-hidden="true">`, zero imports from `./journal-bestiary`) into zero-cycle `src/ui/journal-bestiary-card.ts` (`163 < 165` lines, re-exporting `JournalBestiaryEntry`, `JournalBestiaryRenderView`, `BESTIARY_FILTERS`, and `stepBestiaryFilter` reference-identically `===` from `src/ui/journal-bestiary.ts` `349 -> 222 < 225` lines while preserving all 14-of-14 Journal modal primitives, verified in `tests/unit/persistence/journal-albums.test.ts`), and extracting 100% pure `HeartToHeartId`, `HeartToHeartSpec`, `ActiveHeartSpot`, `HeartToHeartEntry`, `HeartToHeartSummary`, `HeartToHeartMeta`, `LullabyFluteSpot`, `HEART_TO_HEARTS`, and `LULLABY_FLUTE_SPOTS` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./heart-to-hearts`, auto-routed into `core-engine`) into zero-cycle `src/core/heart-to-hearts-catalog.ts` (`187 < 195` lines, re-exporting every extracted public type & constant reference-identically `===` from `src/core/heart-to-hearts.ts` `348 -> 173 < 185` lines, verified in `tests/unit/story/progression-arcs.test.ts`), with zero behavioral, resting visual, save-version, or replay-hash shifts,
  and Milestone 516 / Track E19FZ closing 100% (14-of-14 + Field Treasures Hub) Journal modal desktop hover shortcut tooltips (`title`) on `closeBtn` (`(Esc)`) and tab/filter pills (`(1..N)`) across the final 8 Journal modal modules (`src/ui/journal-chronicle.ts` `337`, `src/ui/journal-skill-book.ts` `319`, `src/ui/journal-arcade.ts` `283`, `src/ui/journal-encore.ts` `256`, `src/ui/journal-hearts.ts` `264`, `src/ui/journal-ribbons.ts` `265`, `src/ui/journal-gems-ledger.ts` `302`, and `src/ui/journal-treasures-card.ts` `269 < 270`), raising the permanent `src/ui/*.css` full-a11y floor in `tests/unit/platform/input-accessibility.test.ts` from `>= 100` to `>= 101` (certifying `src/ui/journal-meter-bar.css` alongside all 101 stylesheets, permanently asserting all 8 newly tooltipped Journal modal files, and tightening `map-fullscreen.ts`, `encore-shrine.ts`, and `hud-hints.ts` checks to `<= 345` lines), and landing the final 25 zero-behavior formatting trims (`assets.ts` `342`, `voices.ts` `333`, `save-bookmarks.ts` `344`, `map-fullscreen-hud.ts` `329`, `scores-expansion.ts` `336`, `main.ts` `344`, `battle-foes.ts` `340`, `overworld-pointer.ts` `343`, `scores-wilds.ts` `342`, `scores-village.ts` `340`, `travel-overlay.ts` `337`, `postcard.ts` `343`, `map-fullscreen.ts` `341`, `journal-camp.ts` `340`, `battle-command-menu.ts` `336`, `cutscene-math.ts` `327`, `animation.ts` `325`, `scores-sanctuary.ts` `336`, `scores-frontier.ts` `339`, `skills.ts` `328`, `sim.ts` `342`, `progression-parsers.ts` `339`, `hud-hints.ts` `332`, `encore-shrine.ts` `343`, and `battle-view.ts` `343`, every single one `<= 344` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 350` to strictly `<= 345` lines across ALL 618 non-`types.ts` `.ts` modules in `src/` (619 total `.ts` files including `src/main.ts`, file floor `>= 615`, global max `345`) with zero behavioral, resting visual, audio, musical, save, or replay-hash shifts,
  and Milestone 518 / Track E19GA polishing top-level shell & chrome desktop hover shortcut tooltips (`title`) across Journal Shell Chrome (`src/ui/journal-chrome.ts` `146 < 150` lines: `close.title = "Close Journal (Esc / J)"`, `audio.title = "Toggle sound (M)"`, `notesTab.title = "Notes & Stickers (1)"`, `mapTab.title = "Valley Map (2)"`, and `optionsTab.title = "Options & Music Box (3)"`), Ask Maddie's Wayfinder Bubble (`src/ui/maddie-hint.ts` `334` lines: `closeBtn.title = "Dismiss Maddie hint (Esc)"`), and Save Bookmarks (`src/ui/save-bookmarks.ts` `344 <= 345` lines: `closeBtn.title = "Close Save Bookmarks (Esc / B)"`, all verified in `tests/unit/platform/input-accessibility.test.ts`), alongside two pure zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` modules across all of `src/`: extracting 100% pure `KeepsakeId`, `JournalKeepsake`, `STAR_GEM_VARIABLES`, `StarGemId`, `StarGemEntry`, `starGemsFound`, `journalStarGems`, and `journalKeepsakes` (plus private `STAR_GEM_SPECS`, zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./journal-progress`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/journal-keepsakes.ts` (`207 < 235` lines, re-exporting every extracted public type, constant, and function reference-identically `===` from `src/core/journal-progress.ts` `345 -> 144 < 165` lines, verified in `tests/unit/persistence/journal-albums.test.ts`), and extracting 100% pure cutscene lifecycle, step-mutation, tick-prep, and sprite-collection helpers (`markCutsceneSeen`, `finishCutscene`, `dominantDirection`, `withCutscene`, `addEffect`, `applyFlagStep`, `applySpawnTemp`, `applyDespawnTemp`, `prepareTickCutscene`, and `cutsceneSpriteIds`, zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./cutscene-actors`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/cutscene-steps.ts` (`132 < 180` lines, re-exporting every extracted function reference-identically `===` from `src/core/cutscene-actors.ts` `345 -> 223 < 235` lines, verified in `tests/unit/story/npcs-cutscenes.test.ts`), with zero behavioral changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 519 / Track E19GB closing 100% whole-game modal close and primary-action desktop hover shortcut tooltips (`title`) across the final 4 gameplay modal modules (`src/ui/workbench-chrome.ts` `138 < 150` lines: `closeBtn.title = "Close Inventor Workbench (Esc)"`; `src/ui/decor-picker-sections.ts` `291` lines alongside untouched `src/ui/decor-picker-chrome.ts` `141 < 150` lines: `closeBtn.title = "Close Room Decor (Esc)"`; `src/ui/encore-shrine.ts` `335 <= 340` lines: `closeBtn.title = "Close Dream Memory Shrine (Esc)"` and `launchBtn.title = "Start Dream Encore rematch (Enter / Z)"`; and `src/ui/battle-defeat.ts` `128` lines: `resume.button.title = "Resume from last save (1)"` and `title.button.title = "Return to title screen (2)"`, all permanently asserted in `tests/unit/platform/input-accessibility.test.ts`), alongside the final 24 zero-behavior formatting trims (`journal-badges.ts` `336`, `scores-wave3.ts` `321`, `save-bookmarks.ts` `338`, `lifecycle.ts` `327`, `scores-rooms.ts` `328`, `scores-interiors.ts` `332`, `main.ts` `339`, `story-hint.ts` `337`, `postcard.ts` `332`, `encore-shrine.ts` `335`, `overworld-pointer.ts` `334`, `battle-view.ts` `337`, `scores-town.ts` `338`, `taco.ts` `328`, `sim-dialogue.ts` `314`, `battle-formations-data.ts` `337`, `battle-meters.ts` `334`, `assets.ts` `338`, `scores-wilds.ts` `334`, `hook.ts` `325`, `sim.ts` `338`, `map-fullscreen.ts` `337`, `area-loader.ts` `334`, and `clubhouse-display.ts` `329`, every single one `<= 339` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 345` to strictly `<= 340` lines across ALL 620 non-`types.ts` `.ts` modules in `src/` (621 total `.ts` files including `src/main.ts`, file floor `>= 620`, global max `340`) and tightening `map-fullscreen.ts`, `encore-shrine.ts`, and `save-bookmarks.ts` checks in `tests/unit/platform/input-accessibility.test.ts` to `<= 340` lines, with zero behavioral, resting visual, audio, musical, save, or replay-hash shifts,
  and Landmark Milestone 521 / Track E19GC polishing Minigame Escape and Battle Field Guide Peek desktop hover shortcut tooltips (`title`) (`src/ui/fish.ts` `252` lines: `escape.title = "Pack up fishing rod (Esc / X)"`; `src/ui/taco.ts` `312` lines: `escape.title = "Leave taco truck (Esc / X)"`; and `src/ui/battle-peek-card.ts` `208 < 215` lines: `close.title = "Close Field Guide (Esc / I)"`, all permanently asserted in `tests/unit/platform/input-accessibility.test.ts`), alongside two pure zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` modules across all of `src/`: extracting `createBattlePeekCard` (zero imports from `./battle-foes`, auto-routed cleanly into `ui-overlays`, explicit `type="button"`, preserving 100% of W3C ARIA 1.2 `role="progressbar"` in `battle-foes.ts` and `PINS`/`BLESSINGS` rows) into zero-cycle `src/ui/battle-peek-card.ts` (`208 < 215` lines, re-exported reference-identically `===` through `src/ui/battle-foes.ts` `340 -> 128 < 150` lines, verified in `tests/unit/battle/presentation.test.ts`), and extracting self-contained camp UI DOM helpers & target/treat-pill builders (`CampVitalPill`, `CampVitalPills`, `CampActionButton`, `makeVitalPill`, `makeCampButton`, `syncVitalPills`, `syncCampTargetPills`, and `syncSpecialtyTreatPills`, explicit `type="button"`, `<svg aria-hidden="true">` via `icon()`, zero imports from `./journal-camp`, auto-routed cleanly into `ui-journal-modals`) into zero-cycle `src/ui/journal-camp-render.ts` (`157 < 165` lines, slimming `src/ui/journal-camp.ts` `340 -> 198 < 200` lines while preserving `stepStripIndex`, `createJournalCampSection`, and all existing exports identically, verified in `tests/unit/persistence/journal-albums.test.ts`), with zero `src/core` edits, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 523 / Track E19GD polishing Discovery Walkthrough, Travel Vignette, and Battle Action-Button desktop hover shortcut tooltips (`title`) (`src/ui/discovery-card.ts` `296` lines: `backBtn.title = "Previous walkthrough step (← / [)"`, `dismissBtn.title = "Next step or close (Enter / Space)"`, and zero-churn `setAttribute(dot, "title", \`Step ${index + 1} (${index + 1})\`)` on every `role="tab"` step dot; `src/ui/travel-overlay.ts` `332 <= 334` lines: `skipButton.title = "Skip travel vignette (Enter / Space / Esc)"`; and `src/ui/battle.ts` `266` lines: live zero-churn `setAttribute` tooltips on `fluteBtn`, `lassoBtn`, `togetherBtn`, and `sparklePill` using the active `keys`, all permanently asserted in `tests/unit/platform/input-accessibility.test.ts`), alongside the final 28 zero-behavior formatting trims (`workbench.ts` `330`, `scores-village.ts` `332`, `battle-checks-helpers.ts` `329`, `discoveries.ts` `329`, `scores-frontier.ts` `329`, `main.ts` `333`, `progression-parsers.ts` `332`, `save-bookmarks.ts` `331`, `qa-session.ts` `320`, `assets.ts` `329`, `scores-town.ts` `328`, `ui-gallery.ts` `329`, `sim.ts` `330`, `travel-overlay.ts` `332`, `map-fullscreen.ts` `331`, `journal-field-note-data.ts` `315`, `journal-chronicle.ts` `333`, `input-shortcuts.ts` `329`, `battle-view.ts` `329`, `story-hint.ts` `324`, `bestiary.ts` `328`, `battle-formations-data.ts` `330`, `battle-command-menu.ts` `327`, `battle-checks-v2.ts` `330`, `atmosphere-indoor.ts` `319`, `scores-sanctuary.ts` `326`, `scores-expansion.ts` `326`, and `cutscene-parsers.ts` `319`, every single one `<= 333` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 340` to strictly `<= 335` lines across ALL 622 non-`types.ts` `.ts` modules in `src/` (623 total `.ts` files including `src/main.ts`, file floor `>= 620`, global max `335`) and tightening `map-fullscreen.ts`, `encore-shrine.ts`, `save-bookmarks.ts`, and `travel-overlay.ts` checks in `tests/unit/platform/input-accessibility.test.ts` to `<= 335` lines, with zero behavioral, resting visual, audio, musical, save, or replay-hash shifts,
  and Milestone 524 / Track E19GE polishing zero-churn desktop digit-shortcut hover tooltips (`setAttribute(..., "title", ...)`) across all four interactive battle trays (`src/ui/battle-command-menu.ts` `333 <= 335` lines: `${command.label} (${index + 1})` on main battle commands `0..5`, `Back to battle commands (Esc)` / `${item.label} (${index + 1})` on treat tray buttons, and `Back (Esc)` / `${item.label} (${index + 1})` on ally-target tray buttons; `src/ui/battle-skills.ts` `332 <= 335` lines: `Back to battle commands (Esc)` / `${item.label} (${index + 1})` on skill tray buttons), extending the permanent non-shrinking UI entrance `@keyframes` gate in `tests/unit/platform/input-accessibility.test.ts` to `44/44` (adding `battle-encore-pill.css`'s `battle-encore-in` and `battle-encore-side-in`) and raising the permanent full-a11y `src/ui/*.css` floor from `>= 101` to `>= 102`, alongside two pure zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` modules across all of `src/`: extracting 100% pure `BusRoute`, `StorySoFar`, `mapBusRoutes`, and `storySoFar` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./journal`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/journal-story-summary.ts` (`119 < 145` lines, re-exported reference-identically `===` through `src/core/journal.ts` `335 -> 222 < 225` lines, verified in `tests/unit/persistence/journal-albums.test.ts`), and extracting the self-contained Clubhouse rug, pennant, fairy-bulb, and sunberry-mote renderer `ClubhouseDisplayDecorRenderer` (zero imports from `./clubhouse-display-render`, auto-routed cleanly into `render-engine`) into zero-cycle `src/render/clubhouse-display-decor.ts` (`151 < 160` lines, slimming `src/render/clubhouse-display-render.ts` `335 -> 203 < 220` lines while preserving 100% identical Clubhouse & Bedroom rendering, verified in `tests/unit/economy/garden-workbench.test.ts`), with zero behavioral, resting visual, save-version, or replay-hash shifts,
  and Milestone 526 / Track E19GF completing 100% `Digit1`–`6` hover tooltip discoverability across all Overworld Dialogue and Battle Talk choice lists (`src/ui/sticker.ts` `291 <= 330` lines: zero-churn `const nextTitle = index < 6 ? `${choice.text} (${index + 1})` : choice.text; if (element.title !== nextTitle) element.title = nextTitle;`), alongside the final 32 zero-behavior formatting trims (`encore-shrine.ts` `328`, `puzzles-render.ts` `326`, `maddie-hint.ts` `325`, `journal-badges.ts` `327`, `battle-meters.ts` `327`, `title-flow.ts` `327`, `overworld-pointer.ts` `327`, `area-loader.ts` `327`, `restoration-zones.ts` `327`, `scores-wilds.ts` `328`, `ambience.ts` `326`, `journal-chronicle.ts` `328`, `battle-command-menu.ts` `325`, `voices.ts` `325`, `main.ts` `328`, `claw.ts` `325`, `travel-overlay.ts` `328`, `skee.ts` `327`, `postcard.ts` `327`, `journal-postcards.ts` `327`, `hud-hints.ts` `318`, `battle-skills.ts` `323`, `emote-textures.ts` `320`, `scores-village.ts` `327`, `scores-interiors.ts` `326`, `puzzles-prism.ts` `326`, `progression-parsers.ts` `324`, `save-bookmarks.ts` `325`, `map-fullscreen.ts` `326`, `puzzles-queries.ts` `324`, `checks-v2.ts` `313`, and `load.ts` `322`, every single one `<= 328` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 335` to strictly `<= 330` lines across ALL 625 non-`types.ts` `.ts` modules in `src/` (626 total `.ts` files including `src/main.ts`, file floor `>= 625`, global max `330`) and tightening `map-fullscreen.ts`, `encore-shrine.ts`, `save-bookmarks.ts`, `travel-overlay.ts`, `battle-command-menu.ts`, `battle-skills.ts`, and `sticker.ts` checks in `tests/unit/platform/input-accessibility.test.ts` to `<= 330` lines, with zero behavioral, resting visual, audio, musical, save-version, or replay-hash shifts,
  and Milestone 527 / Track E19GG hardening 14-of-14 Journal modals with a self-defending top-of-`handleKeydown` OS-modifier chord guard (`if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;` right after `if (!openState) return false;`) across all 6 remaining modals (`src/ui/journal-chronicle.ts` `330` lines also migrated onto shared `modalBracketDelta(event)` + repeat absorption, `src/ui/journal-ribbons.ts` `266`, `src/ui/journal-encore.ts` `262`, `src/ui/journal-arcade.ts` `284`, `src/ui/journal-skill-book.ts` `326`, `src/ui/journal-gems-ledger.ts` `303`) plus `src/ui/journal-weather.ts` (`199 < 200` lines), upgrading the Valley Chronicle Spatial Puzzles filter hover tooltip (`src/ui/journal-chronicle-puzzles.ts` `119` lines: `btn.title = \`Filter ${def.label} spatial puzzles (F / Shift+F)\`;`), and executing two pure zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` modules across all 625 files in `src/`: extracting 100% pure `CALM_HOOK`, `afterCalm`, `startFormationBattle`, and `startBattle` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./battle-resolve`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/battle-start.ts` (`156 < 165` lines, re-exported reference-identically `===` through `src/core/battle-resolve.ts` `330 -> 189 < 200` lines, verified in `tests/unit/battle/core-loop.test.ts`), and extracting 100% Pixi-free, DOM-free `clamp01`, `SKILL_VFX_PALETTES`, `EmitSpec`, `emit`, `offensiveTextureFor`, `emitCasterAura`, `emitSupportSkillVfx`, and `emitOffenseSkillVfx` (zero Pixi/DOM imports, zero imports from `./battle-skill-vfx`, auto-routed cleanly into `render-engine`) into zero-cycle `src/render/battle-skill-vfx-emit.ts` (`213 < 235` lines, re-exporting `SKILL_VFX_PALETTES` reference-identically `===` through `src/render/battle-skill-vfx.ts` `330 -> 116 < 120` lines, verified in `tests/unit/battle/presentation.test.ts`), with zero behavioral, resting visual, save-version, or replay-hash shifts,
  and Milestone 529 / Track E19GH closing 15-of-15 (100%) Journal modals + Field Treasures Hub with the self-defending top-of-`handleKeydown` OS-modifier chord guard (`if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;` right after `if (!openState) return false;`) across all 8 remaining modules (`src/ui/journal-badges.ts` `328`, `src/ui/journal-bestiary.ts` `224`, `src/ui/journal-cast.ts` `322`, `src/ui/journal-hearts.ts` `265`, `src/ui/journal-jukebox.ts` `233`, `src/ui/journal-postcards.ts` `328`, `src/ui/journal-world-atlas.ts` `257`, and `src/ui/journal-treasures-card.ts` `269 < 270`, all 15-of-15 permanently certified in `tests/unit/platform/input-accessibility.test.ts`), alongside two pure zero-cycle headroom splits off the two tied `#1` largest non-`types.ts` modules across all 627 files in `src/`: extracting 100% pure `battleFoes`, `activeFoeIndices`, `activeTargetIndex`, `cycleTargetIndex`, `allFoesSoothed`, `commandTargetScope`, `foeCalmLimit`, `applySkillToFoes`, `applyFluteChorusToFoes`, `FormationRewardSummary`, `formationRewards`, `battleEnergyMax`, `FormationBattleOptions`, and `buildFormationBattle` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./battle-formations-data`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/battle-formations-ops.ts` (`218 < 220` lines, re-exported reference-identically `===` through `src/core/battle-formations-data.ts` `330 -> 121 < 140` lines, verified in `tests/unit/battle/core-loop.test.ts`), and extracting `ExplorerGearMastery`, `SnackKitchenSummary`, `evaluateExplorerGearMastery`, `buildExplorerGearBanner`, `evaluateSnackKitchen`, and `buildSnackKitchenBanner` (zero imports from `./workbench-intel`, auto-routed cleanly into `ui-overlays`, preserving 100% of W3C ARIA 1.2 `role="progressbar"`) into zero-cycle `src/ui/workbench-banners.ts` (`156 < 165` lines, re-exported reference-identically `===` through `src/ui/workbench-intel.ts` `330 -> 177 < 200` lines, verified in `tests/unit/economy/garden-workbench.test.ts`), with zero behavioral, resting visual, save-version, or replay-hash shifts,
  and Milestone 531 / Track E19GI achieving 4-of-4 Valley Chronicle filter bar `(F / Shift+F)` hover shortcut tooltip parity in `src/ui/journal-chronicle-quests.ts` (`263 <= 275` lines: `btn.title = \`Filter ${def.label} ${cfg.subjectPlural} (F / Shift+F)\`;`, matching `src/ui/journal-chronicle-puzzles.ts` across Town Quests, Mystery Clues, Story Scenes, and Spatial Puzzles, certified in `tests/unit/platform/input-accessibility.test.ts` and `tests/e2e/journal-map.spec.ts`), alongside three pure zero-cycle headroom splits off the top 3 tied `#1` largest non-`types.ts` modules across all 630 files in `src/`: extracting `ClubhouseHubController`, `RoomOverlaysDeps`, and `mountClubhouseHub` into zero-cycle `src/ui/clubhouse-hub.ts` (`88 < 95` lines, auto-routed cleanly into `ui-overlays`, zero imports from `./clubhouse-hub` in `src/ui/workbench.ts` `330 -> 247 < 255` lines, imported by `src/main.ts`, `src/shell/shell-bindings.ts`, and `src/shell/tick-effects.ts`, verified in `tests/unit/economy/garden-workbench.test.ts`), extracting pooled grass-tuft & footstep/puddle-ripple sprite mount/clear/sync helpers (`GrassTuftPoolState`, `mountGrassTuftPool`, `clearGrassTuftPool`, `syncGrassTuftPool`, `clearFootstepPoolSprites`, `syncFootstepPoolSprites`) into zero-cycle `src/render/ground-reactivity-tufts.ts` (`136 < 150` lines, auto-routed cleanly into `render-engine`, zero imports from `./ground-reactivity`, slimming `src/render/ground-reactivity.ts` `330 -> 171 < 215` lines while keeping `GroundReactivityController` API & labels identical, verified in `tests/unit/platform/render-camera.test.ts`), and extracting the Spin-Snag lasso overlay + shared `syncAtlasArt` helper (`GradeRenderer`, `SpinSnagCheckView`, `SpinSnagOverlay`, `syncAtlasArt`, `createSpinSnagOverlay`, preserving guarded `try { spinPad.setPointerCapture(event.pointerId); } catch {}`, explicit `button.type = "button"`, and `<svg aria-hidden="true">`) into zero-cycle `src/ui/battle-checks-v2-render.ts` (`147 < 155` lines, auto-routed cleanly into `ui-overlays`, zero imports from `./battle-checks-v2`, slimming `src/ui/battle-checks-v2.ts` `330 -> 192 < 215` lines, verified in `tests/unit/battle/checks.test.ts`), with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 533 / Track E19GJ completing Photo Mode touch/viewfinder bar 6-control keyboard shortcut hover tooltips in `src/ui/postcard.ts` (`frame.title = "Cycle Postcard Stationery Frame (F)"`, `stamp.title = "Cycle Postcard Corner Stamp (T)"`, `grid.title = "Toggle framing grid (G)"`, `weather.title = "Cycle sky weather (W)"`, `snap.title = "Snap postcard (Space / Enter / Z)"`, and `close.title = "Exit photo mode (Esc / P / X)"`), raising the permanent full-a11y `src/ui/*.css` floor in `tests/unit/platform/input-accessibility.test.ts` from `>= 102` to `>= 103` and expanding the permanent non-shrinking UI entrance `@keyframes` gate to `45/45` (adding `["photo-frame-preview.css", "photo-frame-preview-in"]`), alongside three pure zero-cycle headroom splits across `src/ui/` and `src/render/`: extracting the Photo Mode inline SVG icon builders (`cameraIcon`, `weatherSkyIcon`, `gridIcon`, plus re-exporting `photoFrameIcon` and `photoStampIcon`, every `<svg>` carrying `aria-hidden="true"`, zero `<text>` nodes, zero imports from `./postcard`, auto-routed cleanly into `ui-overlays`) into zero-cycle `src/ui/postcard-icons.ts` (`61 < 125` lines, re-exported reference-identically `===` through `src/ui/postcard.ts` `327 -> 222 < 225` lines, verified in `tests/unit/platform/input-accessibility.test.ts`), extracting the 5 Battle Check SVG icon builders (`chainIcon`, `starIcon`, `swooshIcon`, `peekabooEyesIcon`, `peekabooStarIcon` plus private `buildStarSvg`, every `<svg>` carrying `aria-hidden="true"`, zero `<text>` nodes, zero imports from `./battle-checks-helpers`, auto-routed cleanly into `ui-overlays`) into zero-cycle `src/ui/battle-checks-icons.ts` (`115 < 130` lines, re-exported reference-identically `===` through `src/ui/battle-checks-helpers.ts` `329 -> 171 < 220` lines, verified in `tests/unit/battle/checks.test.ts`), and extracting the 100% Pixi-free, DOM-free static perch placement tables & pinned-postcard perch types/evaluator (`ClubhousePrizePlacement`, `ClubhouseEncoreTrophy`, `ClubhouseKeepsakeKey`, `ClubhouseKeepsakePlacement`, `ClubhouseDisplay`, `ClubhouseDisplayPlan`, `PRIZE_PERCHES`, `KEEPSAKE_RULES`, `RoomPostcardArea`, `RoomPostcardPerch`, `PinnedPostcardSource`, `EvaluatedRoomPostcard`, `PinnedPostcardRenderInfo`, `ROOM_POSTCARD_PERCHES`, and `evaluateRoomPostcardPerch`, zero Pixi/DOM imports, zero imports from `./clubhouse-display`, auto-routed cleanly into `render-engine`) into zero-cycle `src/render/clubhouse-display-perches.ts` (`200 < 215` lines, re-exported reference-identically `===` through `src/render/clubhouse-display.ts` `329 -> 82 < 175` lines, verified in `tests/unit/economy/garden-workbench.test.ts`), with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 535 / Track E19GK adding zero-churn keyboard/gamepad shortcut hover tooltips to Chef Mateo's Taco Truck topping bowls (`src/ui/taco.ts` `322 <= 325` lines: `setAttribute(nodes.button, "title", \`Add ${spec.label} (${spec.arrow})\`);`) and Boop-a-Mole hole buttons (`src/ui/mole.ts` `287 <= 325` lines: `setAttribute(nodes.hit, "title", \`Boop ${nodes.hole} hole (${at.key.label})\`);`), alongside the final 36 zero-behavior formatting trims (`src/core/sim.ts` `324`, `src/ui/map-fullscreen-hud.ts` `323`, `src/shell/input-shortcuts.ts` `322`, `src/shell/discoveries.ts` `318`, `src/shell/assets.ts` `322`, `src/render/battle-view.ts` `323`, `src/platform/scores-frontier.ts` `317`, `src/dev/ui-gallery.ts` `324`, `src/ui/travel-overlay.ts` `324`, `src/ui/journal-badges.ts` `322`, `src/ui/encore-shrine.ts` `323`, `src/platform/scores-wilds.ts` `320`, `src/platform/scores-town.ts` `319`, `src/platform/scores-rooms.ts` `314`, `src/main.ts` `324`, `src/core/taco.ts` `318`, `src/core/skills.ts` `299`, `src/core/bestiary.ts` `306`, `src/ui/skee.ts` `321`, `src/ui/journal-postcards.ts` `324`, `src/ui/battle-meters.ts` `315`, `src/shell/title-flow.ts` `321`, `src/shell/overworld-pointer.ts` `315`, `src/shell/lifecycle.ts` `311`, `src/shell/area-loader.ts` `317`, `src/render/restoration-zones.ts` `302`, `src/render/cutscene-math.ts` `316`, `src/platform/scores-village.ts` `320`, `src/ui/map-fullscreen.ts` `323`, `src/ui/journal-skill-book.ts` `320`, `src/render/puzzles-render.ts` `316`, `src/platform/scores-sanctuary.ts` `320`, `src/platform/scores-interiors.ts` `319`, `src/platform/scores-expansion.ts` `320`, `src/platform/ambience.ts` `320`, and `src/core/puzzles-prism.ts` `317`, every single one `<= 324` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 330` to strictly `<= 325` lines across ALL 637 non-`types.ts` `.ts` modules in `src/` (638 total `.ts` files including `src/main.ts`, file floor `>= 635`, global max `325`) and tightening `map-fullscreen.ts`, `encore-shrine.ts`, `save-bookmarks.ts`, `travel-overlay.ts`, `battle-command-menu.ts`, `battle-skills.ts`, `sticker.ts`, and all 15 `selfDefendingModals` checks in `tests/unit/platform/input-accessibility.test.ts` to `<= 325` lines alongside permanent `taco.ts`/`mole.ts` tooltip assertions, with zero behavioral, resting visual, audio, musical, save-version, or replay-hash shifts,
  and Milestone 537 / Track E19GL hardening Ending Credits keyboard input in `src/ui/credits.ts` (`323 <= 325` lines: guarding `Enter` & `" "` dismiss behind `unmodified` so `Cmd+Space`/`Alt+Space`/`Ctrl+Enter` never close Credits, migrating `[`/`]` frame stepping onto shared `Shift`-safe `modalBracketDelta(event)` alongside `F`/`Shift+F`, and absorbing repeating unmodified `Backspace`, `" "`, `Enter`, `[`, `]`, `BracketLeft`, `BracketRight`, `f`/`F`, and `t`/`T` so holding Space/Backspace never triggers browser scroll or Back navigation while OS chords pass through cleanly, verified in `tests/unit/platform/input-accessibility.test.ts`), alongside three pure zero-cycle headroom splits off three tied `#1` (`325`-line) `src/` modules: extracting 100% pure `ClubhouseSwatchPalette`, `ClubhouseSwatchSpec`, `CLUBHOUSE_SWATCH_IDS`, `CLUBHOUSE_SWATCHES`, `PLUSH_PEDESTAL_DEFAULT_PRICE`, `isClubhouseSwatchId`, `swatchPriceFor`, and `plushPedestalPrice` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./decor`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/decor-swatches.ts` (`136 < 160` lines, re-exported reference-identically `===` through `src/core/decor.ts` `325 -> 168 < 185` lines, verified in `tests/unit/economy/garden-workbench.test.ts`), extracting 100% Pixi-free, DOM-free `AnimationSelection`, `CHARACTER_POSE_ATLASES`, `FaePoseName`, `MaddiePoseName`, `FriendPoseName`, `MiloPoseName`, `CharacterPoseName`, `facingToward`, `dialoguePartner`, `dialogueFacing`, `selectFaeAnimation`, and `faePoseFromDialogueKind` (zero imports from `./animation`, auto-routed cleanly into `render-engine`) into zero-cycle `src/render/animation-poses.ts` (`85 < 110` lines, re-exported reference-identically `===` through `src/render/animation.ts` `325 -> 214 < 235` lines, verified in `tests/unit/platform/render-camera.test.ts`), and extracting `AskMaddieViewTarget`, `AskMaddieControllerDeps`, `AskMaddieController`, and `createAskMaddieController` into zero-cycle `src/ui/maddie-hint-controller.ts` (`87 < 100` lines, auto-routed cleanly into `ui-overlays`, importing `createMaddieHint` & `MaddieHintControl` from `./maddie-hint` with zero imports from `./maddie-hint-controller` in `src/ui/maddie-hint.ts` `325 -> 207 < 245` lines, wired cleanly in `src/main.ts` `325 <= 325` lines with injected `wayfinderPref` preserving zero harness chunk cycles, verified in `tests/unit/story/progression-arcs.test.ts`), with zero behavioral, resting visual, save-version, or replay-hash shifts,
  and Milestone 538 / Track E19GM raising the permanent `src/ui/*.css` full-a11y floor in `tests/unit/platform/input-accessibility.test.ts` from `>= 103` to `>= 104` (certifying `src/ui/arcade-challenger.css`), extending the permanent non-shrinking UI entrance `@keyframes` gate from `45/45` to `46/46` (adding `["arcade-challenger.css", "arcade-challenger-in"]`), and adding a zero-churn desktop hover shortcut tooltip (`button.title = "Open Fae's Journal & Camp (J)";`) to the Overworld Vitals HUD button (`src/ui/overworld-vitals.ts` `208 <= 325` lines), alongside three pure zero-cycle headroom splits off three tied `#1` (`325`-line) `src/` modules: extracting 100% pure `ClawPhase`, `ClawOutcome`, `ClawGame`, `GENTLE_CLAW_REACH_SCALE`, `GENTLE_CLAW_SPEED_SCALE`, `clawReach`, `heldDown`, `topPlush`, `ClawView`, and `clawView` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./claw`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/claw-view.ts` (`155 < 165` lines, re-exported reference-identically `===` through `src/core/claw.ts` `325 -> 155 < 190` lines, verified in `tests/unit/economy/minigames.test.ts`), extracting the self-contained Treat Tray & Ally-Target Tray row DOM/render helpers (`TreatButton`, `AllyTargetButton`, `BattleTreatTrayView`, `syncTreatTrayRows`, `syncAllyTargetRows`, zero imports from `./battle-command-menu`, auto-routed cleanly into `ui-overlays`, preserving explicit `button.type = "button"`, `<svg aria-hidden="true">`, 3-of-3 Battle Sub-Tray visual cohesion, `aria-describedby`, and zero-churn digit tooltips) into zero-cycle `src/ui/battle-command-rows.ts` (`144 < 145` lines, slimming `src/ui/battle-command-menu.ts` `325 -> 196 < 225` lines, verified in `tests/unit/battle/presentation.test.ts` and `tests/unit/platform/input-accessibility.test.ts`), and extracting 100% Pixi-free, DOM-free `RESTORATION_ATLAS_ALIAS`, `RESTORATION_ATLAS_URL`, `RESTORATION_RING_SEGMENTS`, `RESTORATION_DECAL_MIN_VISIBLE`, `RESTORATION_RING_GOLD_COLOR`, `RestorationRingBand`, `isDecalLayerVisible`, `scallopedRingPoints`, and `buildRestorationRingBands` (zero Pixi/DOM imports, zero imports from `./restoration`, auto-routed cleanly into `render-engine`) into zero-cycle `src/render/restoration-geometry.ts` (`78 < 115` lines, re-exporting `RESTORATION_ATLAS_ALIAS` and `RESTORATION_ATLAS_URL` reference-identically `===` through `src/render/restoration.ts` `325 -> 249 < 260` lines, verified in `tests/unit/platform/render-camera.test.ts`), with zero behavioral, resting visual, save-version, or replay-hash shifts,
  and Milestone 540 / Track E19GN adding zero-churn desktop hover tooltips on the Docked Journal `MAP` Full Map button (`src/ui/journal-map.ts` `310 <= 320` lines: `expandBtn.title = "Open fullscreen valley map (F)";`, matching `src/ui/journal-nav.ts`'s `KeyF` shortcut) and every active Keepsake Dream Blessing chip in Field Treasures (`src/ui/journal-blessings.ts` `219 <= 320` lines: `chip.title = \`${blessing.title} — ${blessing.effectNote}\`;`), alongside the final 33 zero-behavior formatting trims (`src/ui/save-bookmarks.ts` `319`, `src/platform/voices.ts` `313`, `src/main.ts` `319`, `src/dev/hook.ts` `317`, `src/ui/travel-overlay.ts` `314`, `src/dev/ui-gallery.ts` `318`, `src/core/story-hint.ts` `312`, `src/core/sim.ts` `319`, `src/core/puzzles-queries.ts` `316`, `src/content/progression-parsers.ts` `317`, `src/ui/postcard-frame-paint.ts` `293`, `src/ui/map-fullscreen.ts` `319`, `src/ui/map-fullscreen-hud.ts` `312`, `src/ui/journal-postcards.ts` `318`, `src/ui/journal-field-note.ts` `314`, `src/ui/encore-shrine.ts` `319`, `src/ui/credits.ts` `315`, `src/ui/battle-skills.ts` `311`, `src/shell/vitals-flow.ts` `311`, `src/shell/assets.ts` `302`, `src/render/battle-view.ts` `318`, `src/platform/scores-school.ts` `310`, `src/ui/taco.ts` `299`, `src/ui/journal-cast.ts` `317`, `src/ui/journal-badges.ts` `316`, `src/shell/input-shortcuts.ts` `318`, `src/core/roam.ts` `288`, `src/content/load.ts` `314`, `src/ui/skee.ts` `313`, `src/shell/title-flow.ts` `315`, `src/shell/discovery-catalog.ts` `312`, `src/render/area-view.ts` `313`, and `src/platform/scores-wave3.ts` `318`, every single one `<= 319` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 325` to strictly **`<= 320` lines** across ALL **644** non-`types.ts` `.ts` modules in `src/` (645 total `.ts` files including `src/main.ts`, file floor `>= 640`, global max `320` lines) and tighten every `<= 325`-line cap in `tests/unit/platform/input-accessibility.test.ts` (including `map-fullscreen.ts`, `encore-shrine.ts`, `journal-cast.ts`, `save-bookmarks.ts`, `travel-overlay.ts`, `overworld-vitals.ts`, `battle-skills.ts`, `sticker.ts`, `credits.ts`, `taco.ts`, `mole.ts`, `journal-map.ts`, `journal-blessings.ts`, and all 15 `selfDefendingModals`) to **`<= 320` lines**,
  and Milestone 542 / Track E19GO certifying the permanent `105`-CSS full-a11y floor (`src/ui/toast-pause.css`) and permanent 6-of-6 Celebration Toast WCAG 2.2.1 hover/focus pause gate in `tests/unit/platform/input-accessibility.test.ts` (`toast-pause.ts < 90` lines, `ui-overlays` routing, zero `*-toast` imports, `mouseenter`/`mouseleave`/`focusin`/`focusout`/`.is-paused`, and all 6 celebration toasts wired to `createPausableToastTimer`), alongside two pure zero-cycle headroom splits off tied `#1` (`320`-line) `src/` modules: extracting `EmoteTextureKey`, `EMOTE_TEXTURE_KEYS`, `CanvasFactory`, `TextureFactory`, `drawComicBubble`, `buildEmoteQuestion`, `buildEmoteExclaim`, `buildEmoteNote`, and `buildEmoteZzz` (zero imports from `./emote-textures`, auto-routed cleanly into `render-engine`) into zero-cycle `src/render/emote-textures-bubble.ts` (`168 < 180` lines, re-exporting `EmoteTextureKey` & `EMOTE_TEXTURE_KEYS` reference-identically `===` through `src/render/emote-textures.ts` `320 -> 161 < 175` lines, verified in `tests/unit/platform/render-camera.test.ts`), and extracting `isTier3SignatureSkill`, `skillBookSignature`, `buildSkillCard`, and `actorFooterText` (zero imports from `./journal-skill-book`, auto-routed cleanly into `ui-journal-modals`) into zero-cycle `src/ui/journal-skill-book-card.ts` (`85 < 115` lines, re-exporting `isTier3SignatureSkill` reference-identically `===` through `src/ui/journal-skill-book.ts` `320 -> 233 < 235` lines, verified in `tests/unit/persistence/journal-albums.test.ts`), with zero `src/core` changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 544 / Track E19GP closing the permanent non-shrinking UI entrance `@keyframes` gate in `tests/unit/platform/input-accessibility.test.ts` from `46/46` to **51/51** across all `105/105` `src/ui/*.css` files by replacing the final 5 `scale(0.76..0.84)` shrink-on-entry keyframes (`battle-pop` & `battle-status-pop` in `src/ui/battle.css`, `fish-card-pop` in `src/ui/fish.css`, `taco-banner-pop` in `src/ui/taco.css`, and `sticker-medallion-pop` in `src/ui/sticker.css`) with jitter-free `translateY`/`translate` + `opacity` entrances preserving exact `100%` resting transforms, alongside two pure zero-cycle `src/core/` headroom splits: extracting `TextSpeed`, `FluteAssistFriends`, `totalTreatCount`, `talkContent`, `calmLimit`, `critterSideCommand`, `fluteAssistKind`, `fluteAssistFriends`, `fluteAssistView`, `lassoAssistView`, and `treatTrayItems` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./battle-commands`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/battle-commands-assists.ts` (`143 < 155` lines, re-exported reference-identically `===` through `src/core/battle-commands.ts` `319 -> 177 < 185` lines, verified in `tests/unit/battle/core-loop.test.ts`), and extracting `DEFAULT_PUSHABLE_RADIUS`, `DEFAULT_LANTERN_RANGE`, all spatial-puzzle definition/live-state types (`PushableKind`, `PushableDef`, `PressurePlateDef`, `PrismOrientation`, `PrismEmitterDef`, `PrismMirrorDef`, `PrismReceiverDef`, `ResonanceBellStyle`, `ResonanceBellDef`, `GrapplePostKind`, `GrapplePostDef`, `VineBridgeStyle`, `VineBridgeDef`, `SteppingStoneGroupDef`, `PuzzleGoalDef`, `AreaPuzzles`, `PushableLiveState`, `LassoArcState`, `FluteWheelState`, `AreaPuzzleState`, `PrismBeamSegment`, `PuzzleActionTarget`), and pure direction/lookup helpers (`directionVector`, `facingBetween`, `rotateOrientation`, `pushablePosition`, `mirrorOrientation`) (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./puzzles-prism`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/puzzles-defs.ts` (`132 < 145` lines, re-exported reference-identically `===` through `src/core/puzzles-prism.ts` `317 -> 194 < 215` lines, verified in `tests/unit/world/puzzles-tools.test.ts`), with zero behavioral changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 545 / Track E19GQ fixing keyboard focus recovery when the Valley Sky Almanac `↺ Auto` reset pill hides itself upon activation (`src/ui/journal-weather.ts` `197 < 200` lines: captures `const hadFocus = document.activeElement === resetBtn;` before `selectMode("auto")` and restores focus to `modeButtons.get("auto")?.focus({ preventScroll: true })`, plus adds `closeBtn.title = "Close Valley Sky Almanac (Esc)";`, permanently verified in `tests/unit/platform/input-accessibility.test.ts`), alongside the final 36 zero-behavior formatting trims (`src/shell/qa-session.ts` `309`, `src/platform/scores-wilds.ts` `307`, `src/platform/scores-village.ts` `311`, `src/platform/scores-sanctuary.ts` `309`, `src/platform/scores-expansion.ts` `312`, `src/platform/ambience.ts` `306`, `src/content/puzzle-parsers.ts` `297`, `src/ui/save-bookmarks.ts` `313`, `src/ui/map-fullscreen.ts` `314`, `src/ui/encore-shrine.ts` `313`, `src/render/atmosphere-indoor.ts` `304`, `src/platform/scores-town.ts` `313`, `src/platform/scores-interiors.ts` `313`, `src/main.ts` `314`, `src/core/sim.ts` `311`, `src/content/cutscene-parsers.ts` `298`, `src/ui/hud-hints.ts` `294`, `src/shell/input-shortcuts.ts` `309`, `src/shell/discoveries.ts` `302`, `src/render/battle-view.ts` `314`, `src/platform/scores-wave3.ts` `308`, `src/dev/ui-gallery.ts` `313`, `src/core/taco.ts` `312`, `src/ui/journal-postcards.ts` `313`, `src/ui/journal-cast.ts` `312`, `src/shell/area-loader.ts` `310`, `src/platform/scores-frontier.ts` `312`, `src/dev/hook.ts` `306`, `src/core/npc-chatter.ts` `303`, `src/content/progression-parsers.ts` `313`, `src/ui/journal-badges.ts` `314`, `src/render/puzzles-render.ts` `309`, `src/render/cutscene-math.ts` `306`, `src/core/puzzles.ts` `309`, `src/core/puzzles-queries.ts` `313`, and `src/content/arcade-parsers.ts` `287`, every single one `<= 314` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 320` to strictly **`<= 315` lines** across ALL **649** non-`types.ts` `.ts` modules in `src/` (650 total `.ts` files including `src/main.ts`, file floor `>= 645`, global max `315` lines) and tighten every `<= 320`-line cap in `tests/unit/platform/input-accessibility.test.ts` to `<= 315` lines with zero behavioral changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 547 / Track E19GR fixing keyboard focus recovery when the Soundtrack Album `Area Theme` pill (`src/ui/journal-jukebox.ts` `237 < 240` lines: captures `const hadFocus = document.activeElement === resetBtn;` before `options?.onResetTrack?.()` and restores focus to `(filterBtns[0]?.btn ?? closeBtn).focus({ preventScroll: true })`) or Charm Pins `Unpin All` button (`src/ui/journal-badges-loadout.ts` `210` lines: captures `const hadFocus = document.activeElement === clearBtn;` before unpinning all pins and restores focus to the first enabled preset button / `presetButtons[0]?.btn` / `.journal-pins-card` via `focus({ preventScroll: true })`) hides or disables itself on keyboard activation (permanently verified in `tests/unit/platform/input-accessibility.test.ts`), alongside three pure zero-cycle headroom splits off three tied `#1` (`315`-line) `src/` modules: extracting `BattleEnergyMeter` and `createBattleEnergyMeter` (zero imports from `./battle-meters`, auto-routed cleanly into `ui-overlays`) into zero-cycle `src/ui/battle-energy-meter.ts` (`91 < 115` lines, re-exported reference-identically `===` through `src/ui/battle-meters.ts` `315 -> 221 < 225` lines, verified in `tests/unit/battle/presentation.test.ts`), extracting 100% Pixi-free, DOM-free `WhackVfxColors`, `WHACK_VFX_COLORS`, `WhackMotion`, and `emitWhackVfx` (zero imports from `./battle-vfx-checks-v2`, auto-routed cleanly into `render-engine`) into zero-cycle `src/render/battle-vfx-whack.ts` (`131 < 135` lines, re-exported reference-identically `===` through `src/render/battle-vfx-checks-v2.ts` `315 -> 193 < 210` lines, verified in `tests/unit/battle/checks.test.ts`), and extracting `InspectedJournalItem`, `FieldNoteData`, `PrizeFieldNoteMeta`, `JournalFieldNotePrize`, `JournalFieldNoteFish`, `PRIZE_NOTES`, `prizeFieldNote`, `fieldNoteBlurb`, `prizeFieldNoteData`, `fishFieldNote`, and `keepsakeFieldNote` (zero imports from `./journal-field-note-data`, auto-routed cleanly into `ui-journal-modals`) into zero-cycle `src/ui/journal-field-note-prizes.ts` (`132 < 150` lines, re-exported reference-identically `===` through `src/ui/journal-field-note-data.ts` `315 -> 160 < 195` lines, verified in `tests/unit/persistence/journal-albums.test.ts`), with zero `src/core` edits, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 549 / Track E19GS giving all 3 Clubhouse Quick Garden Care buttons emoji-free VoiceOver `aria-label`s & matching desktop hover tooltips (`src/ui/workbench-actions.ts` `230 <= 230` lines: required `ariaLabel: string` on `quickBtn` setting both `btn.setAttribute("aria-label", ariaLabel)` and `btn.title = ariaLabel` across `Plant ... empty ... with seeds from pouch`, `Water ... thirsty ... in the Magical Garden`, and `Harvest ... blooming ... in the Magical Garden`), certifying the permanent `106`-CSS full-a11y floor (`src/ui/battle-together-polish.css`) in `tests/unit/platform/input-accessibility.test.ts`, and executing three pure zero-cycle headroom splits off three `314`-line `src/` modules: extracting 100% DOM-free `BattlePopupKind`, `BattlePopupSide`, `BattlePopupSpec`, `BattlePopupSnapshot`, and `classifyBattlePopup` (zero DOM imports, zero imports from `./battle-popups`, auto-routed cleanly into `ui-overlays`) into zero-cycle `src/ui/battle-popups-classify.ts` (`213 < 220` lines, re-exported reference-identically `===` through `src/ui/battle-popups.ts` `314 -> 117 < 120` lines, verified in `tests/unit/battle/presentation.test.ts`), extracting 100% Pixi-free, DOM-free `DUAL_COMBO_PALETTES`, `isDualComboActive`, `emitRainbowJuggleVfx`, and `emitCloverhollowHarmonyVfx` (plus shared `clamp01`, zero imports from `./battle-vfx-combos`, auto-routed cleanly into `render-engine`) into zero-cycle `src/render/battle-vfx-harmony.ts` (`138 < 150` lines, re-exporting `DUAL_COMBO_PALETTES` & `isDualComboActive` reference-identically `===` through `src/render/battle-vfx-combos.ts` `314 -> 183 < 185` lines, verified in `tests/unit/battle/checks.test.ts`), and extracting 100% pure `FLUTE_KNOT`, `dialogueState`, `runSilentKnot`, `afterArrival`, `respawnAtSafeSpot`, `openTalk`, `startDialogue`, and `openTalkForCutscene` (zero DOM/Pixi/timers/`Date`/`Math.random`/I/O, zero imports from `./sim-dialogue`, auto-routed cleanly into `core-engine`) into zero-cycle `src/core/sim-dialogue-open.ts` (`164 < 170` lines, re-exported reference-identically `===` through `src/core/sim-dialogue.ts` `314 -> 165 < 175` lines, verified in `tests/unit/story/ink-dialogue.test.ts`), with zero behavioral changes, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Grand Landmark Milestone 550 / Track E19GT hardening `src/shell/input-shortcuts.ts` (`306 <= 310` lines) with a Multi-Foe Battle held-`Tab` browser focus-escape guard (absorbing repeating unmodified `Tab` and `Shift+Tab` via `preventDefault()` + `stopPropagation()` strictly when `canBattlePeek(ctx)` is active and `>= 2` unsoothed foes remain, matching `stepBattleTarget` / `stepMultiFoeTargetIndex` 100% without interfering with single-foe Tab focus) and `Shift`-safe Journal page stepping (`!event.shiftKey` on `BracketLeft`/`BracketRight` while keeping `PageUp`/`PageDown` active), certifying the permanent `>= 107` `src/ui/*.css` full-a11y floor (covering Milestone 548's `src/ui/battle-foes-polish.css`) and tightening every `<= 315`-line cap in `tests/unit/platform/input-accessibility.test.ts` to `<= 310` lines, and completing the final 39 zero-behavior formatting trims (`src/ui/credits.ts` `308`, `src/shell/title-flow.ts` `304`, `src/shell/overworld-pointer.ts` `296`, `src/ui/travel-overlay.ts` `308`, `src/ui/map-fullscreen.ts` `308`, `src/ui/journal-nav.ts` `302`, `src/ui/journal-field-note.ts` `309`, `src/ui/journal-badges.ts` `308`, `src/render/battle-view.ts` `307`, `src/platform/scores-rooms.ts` `305`, `src/main.ts` `309`, `src/content/load.ts` `304`, `src/ui/skee.ts` `303`, `src/ui/save-bookmarks.ts` `307`, `src/ui/encore-shrine.ts` `305`, `src/render/battle-choreography.ts` `304`, `src/render/area-view.ts` `308`, `src/platform/voices.ts` `305`, `src/platform/scores-town.ts` `304`, `src/platform/scores-interiors.ts` `293`, `src/dev/ui-gallery.ts` `304`, `src/core/puzzles-queries.ts` `305`, `src/core/checks-v2.ts` `298`, `src/content/progression-parsers.ts` `307`, `src/ui/map-fullscreen-hud.ts` `308`, `src/ui/journal-postcards.ts` `309`, `src/ui/journal-cast.ts` `306`, `src/shell/vitals-flow.ts` `302`, `src/shell/input-shortcuts.ts` `306`, `src/shell/discovery-catalog.ts` `304`, `src/render/puzzles-render-fx.ts` `307`, `src/platform/scores-frontier.ts` `297`, `src/platform/scores-expansion.ts` `301`, `src/core/taco.ts` `299`, `src/core/story-hint.ts` `306`, `src/ui/battle-skills.ts` `303`, `src/shell/lifecycle.ts` `295`, `src/platform/scores-village.ts` `309`, and `src/core/sim.ts` `306`, every single one `<= 309` lines) to tighten the permanent global `src/` ceiling in `tests/unit/tooling/purity.test.ts` from `<= 315` to strictly **`<= 310` lines** across ALL **656** non-`types.ts` `.ts` modules in `src/` (657 total `.ts` files including `src/main.ts`, file floor `>= 655`, global max `310` lines) for 550-Milestone full-suite ship certification, with zero behavioral regressions, zero resting visual diffs, zero save-version bumps, and zero replay-hash shifts,
  and Milestone 552 / Track E19GU adding Steam Deck / Gamepad `LB`/`RB` multi-foe battle target cycling parity (`src/shell/input-gamepad.ts` `189 < 190` lines: allows `bumperStep` (`LB`/`RB`) to cycle active foes via `deps.stepBattleTarget?.(peekDelta) === true` during ANY multi-foe battle whenever `canBattlePeek(ctx)` holds, matching keyboard `Tab`/`Shift+Tab`, while keeping D-pad Left/Right target cycling gated on `deps.getBattlePeekOpen()` so battle command-menu D-pad navigation stays untouched when Peek is closed, verified live in `tests/unit/platform/input-accessibility.test.ts`), alongside three pure zero-cycle headroom splits off top `309–310`-line `src/` modules: extracting `MapLandPinCallbacks`, `MapControlFocusParams`, `visibleMapLandPins`, `syncMapFilterHighlights`, `syncMapBusStops`, `syncMapCurrentStar`, `stepMapControlFocus`, and `renderMapLandPins` (zero imports from `./journal-map`, auto-routed cleanly into `ui-journal-modals`) into zero-cycle `src/ui/journal-map-controls.ts` (`121 < 125` lines, slimming `src/ui/journal-map.ts` `310 -> 219 < 225` lines while preserving `expandBtn.title = "Open fullscreen valley map (F)"`, verified in `tests/unit/persistence/journal-albums.test.ts`), extracting 100% Pixi-free, DOM-free `RESTORATION_PULSE_TICKS`, `RESTORATION_PETAL_COUNT`, `RestorationPulseState`, `RestorationPulseStep`, `DecalVisual`, `RestorationRingVisual`, `RestorationPetalVisual`, `RestorationFrame`, `clamp01`, `smoothstep`, `easeOutCubic`, `easeOutBack`, `hashSeed`, and `advanceRestorationPulse` (zero imports from `./restoration-math`, auto-routed cleanly into `render-engine`) into zero-cycle `src/render/restoration-math-pulse.ts` (`156 < 170` lines, re-exported reference-identically `===` through `src/render/restoration-math.ts` `309 -> 152 < 170` lines, verified in `tests/unit/platform/render-camera.test.ts`), and extracting `RewardStickerView`, `buildRewardStickerView`, `encoreStarCount`, and `buildEncoreVictoryView` (zero imports from `./view-models`) into zero-cycle `src/shell/view-models-rewards.ts` (`105 < 115` lines, re-exported reference-identically `===` through `src/shell/view-models.ts` `309 -> 216 < 225` lines, verified in `tests/unit/battle/presentation.test.ts`),
  and a permanent Zero-`any` / Zero-Non-`const`-`as`
  type-safety gate guards every `.ts` file across all of `src/` (Milestone 335 / Track E19BT),
  all re-exported through `src/core/sim.ts` and `src/core/index.ts` (Milestones 91, 96, 125, 186,
  247, 321, 329, 331, 335 & 336).
- **Deterministic Cutscene & Stage Choreography Engine** (`src/core/cutscene.ts`,
  `src/content/cutscene-parsers.ts`, `content/cutscenes/*.json`,
  `src/render/cutscene-render.ts` with Pixi-free pure cutscene geometry/burst/emote
  evaluators in `src/render/cutscene-math.ts` re-exported identically through
  `src/render/cutscene-render.ts` in Milestone 223 / Track E19N, `cutsceneCameraPoint`
  in `src/render/camera.ts`, Milestone 186 / Track E4): pure 60 Hz declarative JSON choreography engine
  using `+ - * / Math.sqrt` only (zero trig, DOM, Pixi, timers, `Date`, or
  `Math.random`). Supports `moveActor`, `face`, `pose` (8 expressive poses with
  optional burst `effect`), `emote` (all 8 emote kinds), `wait`, `cameraPan`
  (fixed point, `"fae"`, or `"actor:<ref>"` with smooth linear zoom), `sfx`
  (projected through `soundCues` via `tickSfx`), `sayKnot` (hands control
  cleanly to Ink dialogue and resumes on the exact tick dialogue closes),
  `parallel` (recursive lockstep execution), `setFlag` (`ink` or `cutscene`
  scope), `spawnTempActor`, `despawnTempActor`, and `propState`. Holding Cancel
  for `CUTSCENE_SKIP_HOLD_TICKS = 30` ticks deterministically fast-forwards
  remaining choreography (pausing cleanly at any unplayed `sayKnot` recruitment
  beat). Automatic triggers (`area-enter`, `after-knot`, `after-calm`,
  `on-variable`, and `before-knot`) are opt-in via `StepOptions.cutscenes = true`
  (default `false`); `src/main.ts` passes `cutscenes: !paused && !harnessStepping`
  during live gameplay (Milestone 265 / Track E20), preserving bit-identical
  replays across all 77 recorded sims, 23 QA packs, and paused harness steps.
  Ships 23 validated story cutscenes: 4 core chapter beats (`dawn-wakeup`,
  `plaza-hood-sighting`, `sue-bay-intro`, `jordan-pass-intro`, Milestone 186),
  5 Milo foreshadowing beats (`milo-school-sketch`, `milo-plaza-raccoon`,
  `milo-bay-wrapper`, `milo-pass-melody`, `milo-loft-sketch`, Milestone 239 /
  Track E10), 6 empathetic mini-boss pre-battle stress vignettes
  (`miniboss-mrs-flurry`, `miniboss-ms-rowan`, `miniboss-mr-bell`,
  `miniboss-ms-coral`, `miniboss-mr-pip`, `miniboss-chef-mateo`, Milestone 239 /
  Track E10), the Milo Hood-Drop Climax (`milo-hood-drop`, `after-calm` on
  `hooded-kid` in `enchanted`), the 3-Tool Enchanted Forest Seal Ritual
  (`forest-seal-ritual`, `on-variable` `seal_open` in `mist` reconciling
  `mist_seal` and `mist.json`'s spatial `mist-forest-seal` puzzle via
  `forest_seal_ritual_beat`), and all 6 Party Heart-to-Hearts (`hth-maddie`,
  `hth-sue`, `hth-jordan`, `hth-sue-jordan`, `hth-trio`, `hth-sanctuary`,
  `before-knot` triggers rewinding pre-dialogue Ink cleanly, Milestone 265 /
  Track E20), rendered with y-sorted temporary actors, animated NPC
  walk overrides, watercolor burst particles, emote bubbles, and opaque 24 px
  warm paper-edged cinema letterbox bars (snapping cleanly under Reduced Motion
  with zoom locked to `1`). While `html[data-cutscene="open"]` is active,
  defensive `:root[data-cutscene="open"]` CSS guards hide overworld chrome
  (`.qa-touch-trigger` in `src/ui/qa.css`, `.npc-chatter` in
  `src/ui/npc-chatter.css`, `.save-toast` in `src/ui/save-toast.css` and
  `src/ui/sticker.css`, `.hud-hints` in `src/ui/hud-hints.css` and
  `src/ui/sticker.css`, plus `.sticker-prompt` and `.notice-marks` in
  `src/ui/sticker.css`, Milestone 190). Milestone 198 (Track E19A) extends this
  universal overlay-suppression contract to `html[data-shrine="open"]`,
  `html[data-decor="open"]`, and `html[data-flute-wheel="open"]` (synced every
  render via `syncOpenFlag` in `src/shell/shell-bindings.ts` and `src/main.ts`)
  across `qa.css`, `npc-chatter.css`, `hud-hints.css`, `save-toast.css`, and
  `sticker.css`, enforces 100% `-webkit-touch-callout: none` parity across every
  stylesheet in `src/ui/*.css`, and guarantees `min-height: 44px` on
  `.decor-close-btn`, `.decor-btn`, and `.decor-prize-pill` under
  `:root[data-touch="on"]` in `src/ui/decor-picker.css` (placed after
  `@media (max-height: 500px)` so `874×402` iPhone touch landscape preserves
  `>= 44 px` touch targets while non-touch layouts stay pixel-identical,
  verified across Chromium & WebKit in Milestone 285 / Track E19AQ). Milestone
  298 (Track E19AW) closes 100% iOS Safari zero-sticky-hover parity
  across every stylesheet in `src/ui/*.css` by scoping every remaining non-Reduced-Motion
  `:hover` rule in `encore-shrine.css`, `journal.css`, `battle.css`, `qa.css`,
  `taco.css`, and `travel-overlay.css` inside
  `@media (hover: hover) and (pointer: fine)` while keeping `:focus-visible`,
  `:active`, and `.is-selected` rules unguarded so keyboard focus and touch
  press feedback remain universal. Milestone 303 (Track E19BA) closes 100% WCAG
  2.4.7 AA `:focus-visible` keyboard focus-ring parity (`outline: 3px solid
  #6b9e56; outline-offset: 2px;`) across the final five interactive button
  stylesheets in `src/ui/` (`mole.css`, `taco.css`, `hud-hints.css`,
  `touch-controls.css`, and `qa.css`, zero resting pixel change when unfocused)
  and closes 100% `aria-atomic` live-region parity across every
  `aria-live="polite"` container in `src/ui/*.ts` (including Harmony Flute
  Wheel's `.flute-wheel-orbs` in `src/ui/flute-wheel.ts`). Milestone 312 (Track
  E19BF) hardens PR `#65`'s Claw Machine tries counter (`src/ui/claw.ts`) for
  ARIA 1.2 / VoiceOver compliance by setting `role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`, and live `aria-label` (`"<left> of <tries> tries left"`)
  on `.arcade-tries`, `aria-hidden="true"` on `.arcade-tries-label`, and
  `role="img"` alongside `aria-label` on `.arcade-tries-dots` so screen readers
  announce tries cleanly without reading raw Unicode glyphs, while restoring the
  remaining 5 modern `@smoke` e2e specs (`e27-living-title-discoveries`,
  `milestone-254`, `milestone-259`, `milestone-288`, `milestone-304`) after
  PR `#52`/`#60`. Milestone 317 (Track E19BI) closes 100% W3C ARIA 1.2
  valid-role parity across every `src/ui/*.ts` generic `<div>`/`<span>` element
  carrying `aria-label` (explicit `role="group"` on `.battle-portraits`,
  `.battle-portrait`, `.journal-treats-strip`, `.save-bookmark-party`, and
  `.touch-controls`; `role="status"` on `.battle-status-pill`; and `role="img"`
  on `.encore-boss-stars`, `.journal-arcade-stars`, `.journal-jukebox-fav-tag`,
  `.journal-atlas-badge`, `.journal-map-star`, `.journal-map-stop`,
  `.journal-unknown`, `.save-bookmark-portrait`, `.skee-balls`,
  `.sticker-advance`, `.arcade-plush`, and `.flute-wheel-clue`, enforced across
  all `src/ui/*.ts` with zero visual changes). Milestone 332 (Track E19BR) closes
  100% W3C ARIA 1.2 valid-attribute compliance across every `.ts`/`.css` file in
  `src/` and `index.html`, replacing the last non-standard ARIA attribute
  (`aria-valuestep`) on Journal Options audio sliders (`src/ui/journal-options.ts`,
  `makeSliderButton`) with valid W3C ARIA 1.2 `aria-orientation="horizontal"`
  (zero visual changes). Milestone 334 (Track E19BS) closes 100% WCAG 1.1.1 &
  HTML structural accessibility compliance across every `.ts` module in
  `src/ui/` and `src/dev/` (every created `<button>` sets explicit
  `type="button"`, every `<svg>` carries `aria-hidden`, `aria-label`, or `role`,
  every `<img>` carries `alt` or `aria-hidden`, and every `aria-labelledby` /
  `aria-describedby` target ID resolves inside `src/ui/`), adding
  `aria-hidden="true"` to `traceSvg` (`src/ui/battle-checks.ts`) and `fishIcon`
  (`src/ui/fish-art.ts`) plus initial `lbImg.alt = ""` on the Postcard Album
  lightbox image (`src/ui/journal-postcards.ts`) with zero visual pixel changes. Milestone 376
  (Track E19CS) adds the system high-contrast & forced-colors accessibility layer in
  `src/ui/sticker.css` (`@media (prefers-contrast: more)` deepening root `--sticker-ink: #1f140b`
  and `--sticker-taupe: #3e2b1b` for WCAG AAA 7:1+ contrast on cream parchment plus `3px`
  `:focus-visible` outlines, and `@media (forced-colors: active)` painting Windows High Contrast
  `Highlight` focus/selection outlines and `GrayText` disabled borders/text with zero standard-mode
  visual diffs).
  Milestone 213 (Track
  E19H) completes phone touch and travel-vignette cinema hygiene:
  `src/ui/touch-controls.css` hides `.touch-stick` and `.touch-menu` on
  `:root[data-cutscene="open"]` (showing the dedicated top-right `.touch-cutscene-skip`
  `"Hold to Skip"` pill for direct-touch hold-Cancel skipping while bottom dialogue
  advances by direct tap), hides `.touch-stick` and `.touch-menu` on
  `:root[data-flute-wheel="open"]` so only the Harmony Flute Wheel and its own close
  button appear, and hides `.touch-controls` outright on
  `:root[data-shrine="open"]`; meanwhile `:root[data-travel-vignette="open"]`
  defensively hides `.qa-touch-trigger:not([hidden])` (`src/ui/qa.css`),
  `.npc-chatter` (`src/ui/npc-chatter.css`), and `.ribbon-toast`
  (`src/ui/ribbon-toast.css`). Milestone 244 (Track E19Y) closes the remaining
  top-center phone overlap between `.area-banner` and `.qa-touch-trigger`:
  `createAreaBanner` (`src/ui/area-banner.ts`) sets
  `document.documentElement.dataset.banner = "open"` while an Area Arrival
  Banner is shown and deletes it immediately when hidden, and `src/ui/qa.css`
  hides `.qa-touch-trigger:not([hidden])` under `:root[data-banner="open"]`
  (leaving `.qa-badge` untouched since `.area-banner.has-qa-offset` shifts below
  it when a QA pack or Sandbox is active). Milestone 246 (Track E19Z) extends
  this defensive suppression contract to `html[data-workbench="open"]` (synced
  via `syncOpenFlag("workbench", ...)` in `src/shell/shell-bindings.ts` and
  `src/main.ts` alongside `createWorkbench`) across `src/ui/qa.css`
  (`.qa-touch-trigger:not([hidden])`), `src/ui/npc-chatter.css` (`.npc-chatter`),
  `src/ui/ribbon-toast.css` (`.ribbon-toast`), `src/ui/save-toast.css`
  (`.save-toast`), and `src/ui/hud-hints.css` (`.hud-hints`). Milestone 249
  (Track E19AA) closes the same defensive suppression contract for
  `html[data-defeat="open"]` across `src/ui/npc-chatter.css` (`.npc-chatter`),
  `src/ui/ribbon-toast.css` (`.ribbon-toast`), `src/ui/save-toast.css`
  (`.save-toast`), `src/ui/hud-hints.css` (`.hud-hints` and
  `.hud-battle-hint`), and `src/ui/sticker.css` (`.sticker-prompt`,
  `.notice-marks`, `.save-toast`, `.hud-hints`) so zero overworld chrome can
  ever leak onto the fade-to-black Battle Defeat Cutscene. Milestone 250
  (Track E19AB) completes the same defensive CSS suppression contract in
  `src/ui/overworld-vitals.css`, hiding both `.overworld-vitals` and
  `.overworld-heal-toast` across all 15 overlay states (`data-photo="on"`,
  `data-title="open"`, `data-credits="open"`, `data-battle="open"`,
  `data-defeat="open"`, `data-cutscene="open"`, `data-journal="open"`,
  `data-arcade="open"`, `data-shrine="open"`, `data-decor="open"`,
  `data-workbench="open"`, `data-flute-wheel="open"`, `data-qa-console="open"`
  added in Milestone 256 / Track E19AE, `data-travel-vignette="open"`, and
  `data-vista="open"` added in Milestone 274 / Track E19AK). Milestone 274
  (Track E19AK) extends `OpenFlagName` in `src/shell/shell-bindings.ts` with
  `"playground"` and `"vista"`, synced every render in `src/main.ts`
  (`state.playground?.active !== undefined` and
  `state.playground?.active?.kind === "binoculars"`, via `syncPlaygroundTouchFlags`
  in `src/shell/shell-bindings.ts`, which also syncs `data-playground-pump="on"` for
  swing/seesaw rides): on phones (`?touch=1`), `:root[data-playground="open"]` in
  `src/ui/touch-controls.css` hides `.touch-lantern`, `.touch-flute`, `.touch-lasso`,
  `.touch-stick`, and `.touch-menu` while showing the compact bottom-right
  `.touch-ride-bar` sticker pills (`.touch-ride-pump` `"Pump"` when
  `:root[data-playground-pump="on"]` and `.touch-ride-exit` `"Hop Off"` or `"Back"`
  when `:root[data-vista="open"]`; Cozy Dash and `.touch-dash` were removed in
  `53f4ffd4` and aligned in Milestone 290 / Track E19AR; `.touch-confirm` and
  `.touch-cancel` were removed in favor of direct-touch affordances), and
  `:root[data-vista="open"]` hides `.overworld-vitals` / `.overworld-heal-toast`
  (`src/ui/overworld-vitals.css`), `.qa-touch-trigger:not([hidden])`
  (`src/ui/qa.css`), and `.npc-chatter` (`src/ui/npc-chatter.css`) for an
  unobstructed panoramic horizon. Milestone 283 (Track E19AO) closes the
  remaining touch-mode CSS specificity gap in `src/ui/hud-hints.css` (adding
  `:root[data-playground="open"] .hud-wayfinder-touch` to the base rule and
  matching `:root[data-touch="on"][data-vista="open"]`,
  `:root[data-touch="on"][data-discovery="open"]`, and
  `:root[data-touch="on"][data-playground="open"]` `.hud-wayfinder-touch` rules
  after `:root[data-touch="on"] .hud-wayfinder-touch:not([hidden])`) so the
  phone paw-compass pill never floats over Vista Binoculars, Discovery Cards, or
  playground rides, and extends `src/ui/maddie-hint.css` with
  `:root[data-playground="open"] .maddie-hint` and
  `:root[data-banner="open"] .maddie-hint` so Maddie's thought bubble never
  collides with Area Arrival Banners or playground rides. Milestone 284 (Track
  E19AP) completes logic-level Ask Maddie & Guiding Golden Butterfly isolation
  across every active playground ride and panoramic binoculars vista
  (`state.playground?.active !== undefined`): `OverlayGateState` in
  `src/shell/overlay-gates.ts` carries optional `playground?: State["playground"]`,
  `canAskMaddie` in `src/shell/input-shortcuts.ts` gates `KeyH` and Gamepad
  `L3` / `consumeWayfinderEdge` on `ctx.state.playground?.active === undefined`,
  `createAskMaddieController` in `src/ui/maddie-hint.ts` blocks `summon()` and
  auto-clears any active butterfly and Maddie bubble inside `sync()` when
  `state.playground?.active !== undefined`, and `buildHudHintsView` in
  `src/shell/view-models.ts` hides `[H] Ask Maddie` (`wayfinderEnabled: false`,
  `wayfinderActive: false`, `touchWayfinderVisible: false`) during active rides
  and panoramic vistas while preserving `[Z] Pump` / `[Z] Hop Off` / `[Z] Back`.
- Battle stage mood washes, Flute Friend on-stage cameo poses, and battle VFX
  anchor resolution live in `src/render/battle-stage.ts` (Milestone 91), while
  pure battle VFX particle/theater builders (`applyTogetherReady`,
  `applyTogetherActive`, `applyWindUpAndFizzle`) live in Pixi-free
  `src/render/battle-vfx.ts`, self-contained Talk/Snack/Recover/Soothed theater
  choreography helpers (`SnackTheaterKind`, `classifySnackTheater`,
  `isTalkTheater`, `isRecoverTheater`, `RECOVER_SPARKLE_TINTS`, `RAINBOW_HEARTS`,
  `SPARKLE_TINTS`, `RELIEF_PETALS`, `radialBurst`, `applyTalkTheater`,
  `applySnackTheater`, `applyRecoverTheater`, `applySoothedAndReward`) live in
  Pixi-free `src/render/battle-theater.ts` (Milestone 174), the core battle
  check stage VFX emitters (`ECHO_CHIME_COLORS`, `echoNoteColor`,
  `emitEchoChimeVfx`, `LEAN_WIND_TINTS`, `emitLeanWindVfx`,
  `PEEKABOO_WARNING_TINT`, `PEEKABOO_WATCH_TINTS`, `PEEKABOO_DUST_TINT`,
  `emitPeekabooVfx`, `TRACE_BRUSH_COLORS`, `emitTraceBrushVfx`) live in
  Pixi-free `src/render/battle-vfx-checks.ts` (Milestone 216 / Track E19J), the
  Lasso / Soothed Confetti emitters (`isLassoActionActive`,
  `emitRainbowLassoVfx`, `emitSoothedConfettiVfx`) live in Pixi-free
  `src/render/battle-vfx-stage.ts`, the dedicated battle defeat cutscene
  evaluator (`evaluateDefeatCutscene`, `defeatOptionsReady`) and Pixi renderer
  (`BattleDefeatRenderer`) live in `src/render/battle-defeat.ts` and
  `src/render/battle-defeat-render.ts` alongside the shell defeat flow
  (`src/shell/defeat-flow.ts`) and post-defeat options overlay
  (`src/ui/battle-defeat.{ts,css}`), and the three Track E7 v2 battle
  check stage VFX emitters (`WHICH_ONE_VFX_COLORS`, `emitWhichOneVfx`,
  `WHACK_VFX_COLORS`, `emitWhackVfx`, `SPIN_SNAG_COLORS`, `emitSpinSnagVfx`,
  sharing `RAINBOW_LASSO_COLORS`) live in Pixi-free
  `src/render/battle-vfx-checks-v2.ts` (all re-exported identically through
  `src/render/battle-vfx-stage.ts`, `src/render/battle-vfx.ts`, and
  `src/render/battle-choreography.ts`, Milestones 137, 157, 173, 198 & 216),
  while per-skill and per-check actor choreography
  (`applyPartySkillChoreography` for Soothe/Play/Cast/Juggle and
  `applyInteractiveCheckChoreography` for `lean`, `catch`, `peekaboo`, `echo`,
  `trace`, `which-one`, `whack`, and `spin-snag`) lives in Pixi-free, DOM-free
  `src/render/battle-check-choreography.ts` (composed by
  `computeBattleChoreography` in `src/render/battle-choreography.ts`, Milestone
  221 / Track E19M). The Pixi battle stage container, sprites, check
  geometry, and `renderBattle` orchestration live in `BattleViewController`
  (`src/render/battle-view.ts`, mounted by `GameView` in `src/render/view.ts`),
  delegating blurred backdrop texture caching/invalidation, stage wash scrim,
  painted lighting waves, spotlight, ground ellipse, sunburst rays, contact
  shadows, flute cameo staging, and pooled stage VFX sprites
  (`BATTLE_VFX_POOL_SIZE = 80`) to `BattleStageRenderer`
  (`src/render/battle-stage-render.ts`, Milestone 155),
  and the eight active battle timing-check DOM overlays (`ring`, `charge`,
  `chain`, `catch`, `lean`, `trace`, `peekaboo`, `echo`) live in
  `src/ui/battle-checks.ts` (re-exported through `src/ui/battle.ts`, Milestone
  105; with pure hint adaptation `adaptHintForInputMode`, shared view types,
  constants, SVG icon builders, and pointer/trace helpers extracted into
  `src/ui/battle-checks-helpers.ts` and re-exported identically through
  `src/ui/battle-checks.ts`, Milestone 218 / Track E19K; and the 5 classic
  overlays `ring`, `charge`, `chain`, `catch`, `lean` extracted into zero-cycle
  `src/ui/battle-checks-modes.ts` (`< 240` lines, `createClassicBattleChecks` &
  `isClassicCheckView` re-exported identically from `src/ui/battle-checks.ts`,
  bringing `battle-checks.ts` from `518 -> < 340` lines, Milestone 360 / Track
  E19CH), while the secondary battle DOM overlays (`createCommandMenu`,
  `createFeelingBubble`, `createWindUpBubbles`, and
  `battleCommandPreview`) live in `src/ui/battle-overlays.ts` (re-exported
  identically through `src/ui/battle.ts`, Milestone 134), with the self-contained
  Reward Sticker Card & Cozy Battle Status Pills (`RewardStickerView`,
  `BattleStatusPillView`, `statusIconMarkup`, `createRewardSticker`,
  `createStatusPills`) extracted into `src/ui/battle-status-reward.ts` and
  re-exported identically through `src/ui/battle-overlays.ts` (Milestone 259 /
  Track E19AF).
- Lazy DOM atlas metadata caching, single-decode image warming, frame crop
  resolvers (`stickerArt`, `prizeArt`, `speakerPortrait`, `fishArt`, `toyArt`),
  and per-area close-up overlays (`ensureClawOverlay`, `ensureSkeeOverlay`,
  `ensureMoleOverlay`, `ensureCometOverlay`, `ensureArcadeOverlay`,
  `ensureCookOverlay`, `ensureFishOverlay`, `warmAreaOverlays`,
  `warmAreaMedia`, `warmJournalAssets`, `warmBattlePortraits`) live in
  `src/shell/assets.ts` (`< 430` lines), with lazy DOM atlas metadata caching,
  single-decode image warming, portrait/critter/prize/fish/badge/toy frame crop
  resolvers, and boot meta preloads (`createAtlasPortraitStore`,
  `encoreBossAtlases`, `AtlasPortraitStore`, `AtlasPortraitStoreOptions`)
  extracted into zero-cycle `src/shell/assets-portraits.ts` (`< 230` lines,
  re-exported identically through `src/shell/assets.ts`, Milestone 334 / Track
  E19BS), and with pure touch-sink adapters and atlas-path planning
  helpers (`MOLE_ATLAS`, `FOOD_ATLAS`, `FISH_ATLAS`, `TACO_ATLAS`,
  `COMET_ATLAS`, `FAE_ATLAS`, `BATTLE_CHECKS_V2_ATLAS`, `MoleHoleTouch`,
  `BattleCheckTouchSink`, `BattleCheckBindTarget`, `bindBattleCheckTouch`,
  `createTacoToppingHandler`, `createMoleHoleHandler`, `areaMediaAtlases`,
  `ownedJournalAtlases`, `battlePortraitAtlases`) extracted into Pixi-free
  `src/shell/asset-touch.ts` and re-exported identically through
  `src/shell/assets.ts` (Milestone 222 / Track E19M), while the pure shell UI view-model projectors
  (`battleCheckOverlay`, `buildCommandMenuView`, `buildHudHintsView`, `playgroundActivePrompt`,
  `buildRewardStickerView`) live in Pixi-free `src/shell/view-models.ts` (`< 360` lines), the
  self-contained Dialogue & Battle HUD view-model projectors (`DialogueViewParams`,
  `buildDialogueView`, `localizeBattleActorPrompt`, `BattleHudViewParams`, `buildBattleHudView`,
  `resolveDialogueSpeakerSide`, `levelUpNoticeMember`, `extractInkCurrentTags`,
  `extractInkExpression`) live in Pixi-free `src/shell/battle-view-model.ts` (Milestone 293 / Track
  E19AT, Milestone 307 active-actor battle command prompt localization swapping leading
  `"What should Fae"` / `"How can Fae"` prompts to the active companion's name on `"command"` turns
  while keeping Fae turns byte-identical, `< 270` lines, re-exported identically through
  `src/shell/view-models.ts` and `src/shell/assets.ts`), and
  the self-contained Journal & Credits view-model builders (`StickerPrizeArt`, `JournalArt`,
  `AtlasFrameResolver`, `cropCreditFrame`, `JournalViewParams`, `buildJournalView`,
  `buildCreditsView`) live in Pixi-free `src/shell/journal-view-model.ts` (Milestone 250 / Track
  E19AB, re-exported identically through `src/shell/view-models.ts` and `src/shell/assets.ts`,
  Milestone 137); pure gameplay
  feedback and outcome helpers (`buildSoundContext`, `resolveArcadeOutcome`,
  `collectLevelUpNotices`, `shouldClearRest`, `stepJukeboxTrack`,
  `resolveSoundtrack`, `createJournalNotesCache`) live in `src/shell/feedback.ts`
  (`< 310` lines), while pure tick haptics & battle-change detection
  (`countBattleStatuses`, `didSwitchBattleTarget`, `playgroundHaptic`,
  `hapticForTick`) live in zero-cycle `src/shell/feedback-haptics.ts` (`< 240`
  lines) and are re-exported identically through `src/shell/feedback.ts`
  (Milestone 361 / Track E19CI) — including
  Track E19N multi-foe battle command-phase target-switch tactile feedback
  (Milestone 223: genuine player target switches detected by
  `didSwitchBattleTarget` emit `"atlas-pin"` foley and `"light"` haptic across
  keyboard Left/Right, gamepad, and `.battle-foe-plate` click/tap while staying
  silent on single-foe battles, non-command phases, unchanged targets, or
  auto-retarging when the previous foe just became soothed), while overworld visual/audio feedback, postcard,
  arrival banner, chatter, tool-chime, overworld confirm, and ribbon toast
  helpers (`petEffectForCompanion`, `isOverworldConfirm`,
  `hasOverworldTapAction`, `performOverworldConfirm`, `createAreaBannerTracker`,
  `captureAreaPostcard`, `deliverAreaPostcard`, `shouldPlayToolEventChime`,
  `createToolEventChimeSync`, `createNpcChatterSync`,
  `createRibbonCelebrationSync`) live in `src/shell/overworld-feedback.ts` and
  are re-exported identically through `src/shell/feedback.ts` (Milestone 215 /
  Track E19I; Milestone 274 / Track E19AK hardens `isOverworldConfirm` against
  accidental double-actions during cutscenes, playground rides, Harmony Flute
  Wheel sessions, and spatial-puzzle confirmations by guarding `cutscene`,
  `playground?.active`, `puzzleArea?.fluteWheel`, `previous.puzzles ===
  next.puzzles`, and `previous.puzzleArea === next.puzzleArea`, and exports
  `hasOverworldTapAction` so near-player mouse clicks in `src/main.ts` gain
  1-to-1 tap parity for interactables, spatial puzzles, playground props, and
  active playground rides alongside resting, petting, pebble skipping, and
  sanctuary critter hops); desktop mouse/pen
  overworld press-and-hold steering and tap classification
  (`computeOverworldSteer`, `isOverworldTap`, `isOverworldGroundTap`,
  `bindOverworldPointerSteer`) live in `src/shell/overworld-pointer.ts`; and
  shell keyboard/gamepad overlay & journal shortcut orchestration
  (`createInputShortcuts`) lives in `src/shell/input-shortcuts.ts` (with
  universal unmodified `KeyM` mute dispatched right after the `input, textarea`
  guard — before Dream Memory Shrine, Room Decor Picker, Clubhouse Workbench,
  and Journal handlers — while ignoring `event.repeat`, `ctrlKey`, `metaKey`,
  and `altKey` so `Cmd+M`/`Ctrl+M` never mute audio, paired identically with
  `src/platform/audio.ts`'s `KeyM` listener in Milestone 364 / Track E19CK)
  while its
  pure zero-DOM overlay-gate types and classifiers (`QA_HOLD_MS`,
  `OverlayGateState`, `OverlayGateContext`, `ShortcutKeyTarget`,
  `ShortcutKeyEvent`, `PhotoKeyAction`, `photoKeyAction`, `canPhotoMode`,
  `canPhotoFromJournal`, `canBattlePeek` (which also guards
  `state.battle.allyTarget === undefined` so Battle Field Guide Peek closes and
  cannot toggle over the Ally Target Tray, Milestone 300 / Track E19AX),
  `canBattleDigitPick` (returns `true` only during `state.battle.phase === "command"`
  with no battle talk dialogue, title, QA overlay, journal, photo mode, shrine,
  decor picker, discovery toast, or Battle Field Guide Peek open, gating
  unmodified `Digit1`–`Digit6` instant picking across all 4 battle menus via
  `pickBattleMenuByIndex` in Milestone 348 / Track E19CA),
  `canDialogueDigitPick` (returns `true` only when `state.dialogue !== null` or
  `state.battle?.phase === "talk"` with all modal blockers closed, gating
  unmodified `Digit1`–`Digit6` instant dialogue & Battle Talk choice picking via
  `pickDialogueChoiceByIndex` -> `dialogueBox.pickChoiceByIndex` in Milestone 373
  / Track E19CQ),
  `canOverworldSteer`,
  `isJournalShortcutActive`, `isOverworldFree`, `isBannerEligible`,
  `matchesClosest`) live in modular `src/shell/overlay-gates.ts` and are
  re-exported identically from `src/shell/input-shortcuts.ts` (Milestone 229 /
  Track E19Q); dynamic
  browser tab title formatting (`formatDocumentTitle`) lives in
  `src/shell/document-title.ts`, serialized area loading and door-fade target
  prefetching (`createAreaLoader`) live in `src/shell/area-loader.ts`, and
  dev/harness-only QA menu, console, badge, and pack/slot session management
  (`loadQaBoot`, `createQaSession`) live in `src/shell/qa-session.ts`
  (dynamically imported only outside production builds, Milestone 138) so
  `src/main.ts` stays cleanly under 950 lines and focused on composition and
  lifecycle.
- WebGL context-loss recovery and cozy boot-error fallback
  (`src/shell/lifecycle.ts`, `src/render/battle-view.ts`, `src/render/view.ts`,
  `src/main.ts`, Milestone 141): `LifecycleContext` carries optional
  `contextLost?: boolean` so `shouldFreezeLiveLoop` freezes fixed-timestep
  accumulation and rendering whenever GPU context is lost. `bindWebGlRecovery`
  listens on the game canvas for `webglcontextlost` (calling
  `event.preventDefault()` so the GPU context can be restored, clearing live
  inputs, zeroing the accumulator, and flushing any eligible save) and
  `webglcontextrestored` (invalidating the cached blurred battle/arcade
  backdrop via `view.invalidateBackdrop()`, reloading the active area via
  `areaLoader.ensureArea(true)`, and redrawing). If `boot()` ever rejects,
  `renderBootError` mounts a self-contained inline-styled `#f8edcf` / `#47321f`
  storybook recovery card (`"Cloverhollow hit a bump!"`, safe error summary,
  and `"Reload"` button) inside `#app` with zero cost on normal boot. During
  startup, `index.html` renders a static `#boot-loader` splash (`#f8edcf`
  backdrop, Fae's `./assets/characters/fae/fae.webp` `500% 500%` walk loop with
  ground shadow, clover/dot trail, `"Loading..."` label, and a calm
  `down_idle_01` fallback under both OS `prefers-reduced-motion: reduce` and
  the saved in-game Reduced Motion preference `:root[data-reduced-motion="on"]`,
  hydrated synchronously before `#boot-loader` renders via a resilient pre-boot
  inline `<script>` reading `CapacitorStorage.cloverhollow-settings`, Milestone
  301 / Track E19AY), while
  `uiRoot` starts `hidden = true` (and dialogue, prompt, and battle-check UI
  factories start hidden) until the first `render(); app.render();` pass
  reveals `uiRoot` and calls `dismissBootLoader(document)` (which
  `renderBootError` also invokes so boot error cards are never obscured).
- Tactile haptics (`src/platform/haptics.ts`, Milestones 91, 121, 122, 142 &
  165):
  progressive enhancement with zero new npm dependencies. `createHaptics()`
  checks for a native Capacitor Haptics plugin (`Capacitor.Plugins.Haptics`) via
  strict type guards, then fires dual-rumble Gamepad haptic actuators via
  `triggerGamepadRumble(pads, kind)` (`GAMEPAD_RUMBLE_EFFECTS`: `light` 35 ms
  0.08/0.22, `medium` 70 ms 0.22/0.45, `celebrate` 150 ms 0.38/0.65; probed by
  `hasRumbleGamepad(pads)` across `navigator.getGamepads?.()`), and finally
  falls back to `navigator.vibrate` (`light: 10`, `medium: 18`,
  `celebrate: [14, 40, 22]`), respecting both OS
  `prefers-reduced-motion: reduce` and the in-game Reduced Motion toggle via
  `isReducedMotionActive()` (`src/platform/reduced-motion.ts`) and no-oping
  safely on unsupported browsers or during synthetic harness steps.
  Projected via `hapticForTick` (`src/shell/feedback.ts`, with pure
  `countBattleStatuses` and `playgroundHaptic`, Milestone 270 / Track E19AJ) with strict priority
  `"celebrate"` > `"medium"` > `"light"`:
  `"celebrate"` on Golden Chef (`goldenCooked`), `soothed` transition,
  Overworld Tool First-Strike battle entry (`previous.battle === null` into
  `next.battle.firstStrike !== undefined`),
  directional Sneak-Up Surprise Hit battle entry (`previous.battle === null` into
  `next.battle.ambush === "player"`, Milestone 328),
  Dual-Friend Synergy Combo start (`isDualComboCommand`), Boss Phase-2 shift
  (crossing 50% calm on single-foe or multi-foe mini-bosses), Spatial
  Puzzle solve (`puzzleArea.lastSolved` transition), new Boss Encore Star Trophy
  (`encore.trophies.length` increase), Sandbox treasure unearth
  (`playground.active.kind === "sandbox"` `awarded` transition `false -> true`),
  `battle-together`, `prize-won`,
  `fish-catch`, `level-up`, `sticker`, `skee-hundred`, `taco-order`, and
  choreographed cutscene SFX steps emitting `chime-blue`, `sticker`, or
  `prize-won` (`cutscene.tickSfx` on advancing `cutscene.tick`);
  `"medium"` on Enemy Ambush battle entry (`previous.battle === null` into
  `next.battle.ambush === "enemy"`, Milestone 328), `GREAT!` `battle-hit`, Coral Slide landing
  (`playground.active.kind === "slide"` crossing `Math.floor(duration * 0.84)`),
  `comet-bump`, `lasso-twirl`, `cook-ding`,
  `taco-oops`, and `battle-faint`; and `"light"` on newly applied Cozy Battle
  Statuses (`countBattleStatuses(next.battle) > countBattleStatuses(previous.battle)`),
  `whack` ticket hits,
  `spin-snag` lasso quarter-turns, Prism Mirror rotation
  (`puzzleArea.mirrors` change), Pressure Plate hold/release
  (`puzzleArea.heldPlates` change), Overworld Rainbow Lasso grapple launch
  (`puzzleArea.lasso.tick === 0`), Harmony Flute chime (`puzzleArea.recentChime`
  change), Playground ride/dig/binoculars start (`playground.active` appearing)
  and Swing pump (`playground.active.pumps` increase), `battle-recover`, `claw-grab`,
  `mole-boop`, `taco-top`, `fish-bite`,
  `skee-score`, `comet-star`, `flute`, `lantern-on`, `coin`, `item`,
  companion pet, and all other choreographed cutscene `tickSfx` steps
  (Milestones 122, 142, 165, 195, 198, 241, 249 & 269).

### 3.2 Input
- Devices produce one `ActionFrame` per tick: a `move` vector (x and y in
  -1..1) plus booleans `confirm`, `cancel`, and `menu`, and optional
  `lantern`, `flute`, and `lasso` (Milestone 193 / Track E5), each
  present only while pressed/active (like a
  touch `choose`): a blank
  frame, a recorded one, and a real key's frame then have the same shape, so a
  save's last input matches a new game's (section 10), and older recordings
  and their hashes stand. `.touch-lasso` (rendering a hand-inked rainbow rope
  lasso SVG with tilted open loop, cinched slip-knot, flowing S-curved tail,
  and golden star handle) appears beside `.touch-flute` once `has_lasso` is
  true (hidden during dialogue, battle, arcade, cutscene, flute-wheel,
  journal, title, credits, and photo overlays). A trace check may additionally carry
  `pointer: { x, y }`, integer coordinates from 0 through 1000 in the trace
  square, only while a finger is down; `blankInput()` has no pointer. Only
  touch supplies it, and the device merge (`combineInputFrames`) passes it on
  untouched. Button
  edges (pressed this tick) are derived in the
  core from the previous frame.
- Taps are never lost: a key pressed since the previous tick counts as held for
  that tick, even if it was already released.
- Keyboard: arrows or WASD move; Z, Space, or Enter confirm; X or Escape
  cancel; J opens the journal (`menu`); L switches the blacklight lantern on or
  off (`lantern`); F plays the flute (`flute`, Milestone 47); R twirls Coach
  Ash's rainbow lasso in battle (`lasso`). Game keys never
  respond while a text field has focus: the QA console's input owns the
  keyboard then (section 11), so typing a command never moves Fae or submits
  the dialogue. On touch, `.touch-confirm` (✓) and `.touch-cancel` (×) are not
  mounted (`--touch-reserve-right: 0px` gives dialogue cards and close-ups full
  safe-area width, while `TouchInput` in `src/platform/touch.ts` retains
  `confirm` and `cancel` for UI callbacks): overworld interactions use tappable
  `.sticker-prompt` pills (including touch-only `SIT` for rest benches/rugs and
  `PET` for pettable companions and calm Sanctuary critters via
  `computePromptScreenView`'s `touchUi` flag in `src/render/view-projections.ts`,
  leaving desktop untouched), playground rides and vista binoculars show
  `.touch-ride-bar` (`.touch-ride-pump` `"Pump"` and `.touch-ride-exit`
  `"Hop Off"`/`"Back"`), cutscenes show top-right `.touch-cutscene-skip`
  (`"Hold to Skip"`), and Bobber Beach fishing's `.fish-escape` (`"Pack up"` on
  touch, enforced `min-height: 44px` under `:root[data-touch="on"]` in Milestone
  309 / Track E19BD, which also restores 16 legacy e2e specs for PR `#60`'s
  seeded-RNG battle flow) is a tappable `<button>` wired to `onCancel` via
  `pointerdown`, VoiceOver/Switch Control `click` (`event.detail === 0`), and
  focused `Enter`/`Space` `keydown` (`preventDefault` + `stopPropagation`,
  Milestone 363 / Track E19CJ) without triggering a cast.
  In the bottom-right overworld cluster, a lantern button (`.touch-lantern`,
  rendering an inline storybook lantern SVG via `lanternIcon()` rather than the
  magnifying-glass PNG) appears once Fae has the lantern, showing muted unlit
  glass while off and lighting up with a glowing lavender chamber, star core,
  and light rays while it's on, a painted wooden flute button (`.touch-flute`,
  inline SVG rather than a `♪` glyph) appears beside it once she has the flute,
  and `.touch-lasso` appears beside that once she has the lasso. The tool
  buttons and journal menu button step aside while a conversation,
  arcade/minigame, or battle is open.
- Gamepad (standard mapping) and touch (virtual stick plus buttons, section
  3.2.1) map to the same frame. The left stick uses a radial 25% dead zone,
  rescaled so its remaining range is 0..1; d-pad directions (standard buttons
  12..15) override the stick. A/Cross confirms, B/Circle cancels, Y/Triangle
  or Start opens the journal, X/Square toggles the lantern, the left shoulder
  (LB/L1, standard button 4) twirls the lasso in battle, and the right
  shoulder (RB/R1, standard button 5) plays the flute. Select/Back/View
  (standard button 8, read via pure `gamepadSelectPressed` and
  `gamepadPhotoButtons` in `src/platform/gamepad.ts` without altering
  `ActionFrame`, Milestones 115 & 117)
  toggles the Battle Field Guide Peek card during battle `command` phase or
  Photo Mode in the free overworld; while Photo Mode is active, gamepad A
  (button 0) snaps a framed Postcard (swallowing overworld confirm), `X`
  (button 2, via `gamepadPhotoButtons().grid` and
  `consumePhotoAction() === "grid"`, clearing taps, Milestone 249 / Track
  E19AA) toggles the Rule-of-Thirds framing grid, `Y` (button 3, via
  `gamepadPhotoButtons().frame` and `consumePhotoAction() === "frame"`,
  swallowing `"menu"` and clearing taps so Journal never opens, Milestone 268 /
  Track E19AI) cycles the 4 Storybook Postcard Stationery Frames forward (`+1`), `LB`/`RB`
  (buttons 4/5) step outdoor Cozy Weather skies backward/forward via
  `stepPhotoWeatherMode` without stepping Journal tabs (Milestone 220), and B
  (button 1) exits Photo Mode; while Battle Peek is open, gamepad B dismisses
  only the peek card (swallowing `cancel`). `gamepadHasActivity` detects active
  standard-pad stick movement (`> 0.25`, left or right stick Y) or button
  presses (`0..15`) so the HUD Key Hints ribbon (including `P`/`View` Photo and
  `I`/`View` Field Guide), Journal `OPTIONS` Controls card, battle action
  badges, and Boop-a-Mole's middle hole cap (`Z`/`A`) adapt dynamically between
  keyboard and gamepad glyphs. While the Journal
  is open without an overlay, `gamepadRightStickY` (`axes[3]`),
  `gamepadNavDirection` (D-Pad `12..15` or left stick past `0.55`), and
  `GamepadInput.consumeNavStep` / `consumeConfirmEdge` / `rightStickY` drive
  smooth page scrolling, focus cycling, Land Guide pin stepping, and option
  activation alongside `LB`/`RB` tab flipping (Milestone 124). Only
  standard-mapping pads count; connected pads merge with button OR and first
  non-zero movement.
  When devices provide different movement vectors, touch wins, then keyboard,
  then gamepad.
- Overworld desktop mouse/pen steering and near-player tap actions
  (`src/shell/overworld-pointer.ts`, Milestones 129 & 130): pressing and holding
  the primary mouse or pen button (`(pointerType === "mouse" || pointerType ===
  "pen") && button === 0`) on the overworld canvas steers Fae toward the cursor
  via `computeOverworldSteer` using `GameView.playerScreenPoint(state)` (18 px
  dead radius so Fae stops cleanly beside the cursor without jitter; smooth
  linear speed ramp out to 64 px at full stride, fed through
  `TouchInput.setPointerArrow` clamped to `-1..1` without interfering with touch
  virtual-stick controls). Active holds recompute per tick via `sync()` and
  release idempotently on pointer end, lost capture, window blur, hidden
  visibility, harness reset, or opening any overlay, transition, battle,
  dialogue, arcade game, journal, photo mode, title, or QA panel
  (`canOverworldSteer` in `src/shell/input-shortcuts.ts`). On `pointerup`, a
  brief low-drag click near Fae (`isOverworldTap`: `<= 12 px` drag, `<= 260 ms`,
  within `96 px` of `playerScreen`) invokes `onTapNearPlayer`, which triggers
  overworld `confirm` only when Fae is resting (`view.isResting()`), at a rest
  spot (`findRestSpot`), or beside a pettable companion (`findPettableCompanion`)
  so random canvas clicks never open unintended dialogue while clicking near
  Maddie or a bench cleanly pets or rests. Crisp open-ground clicks outside the
  near-player radius trigger `onTapGround` only when `isOverworldGroundTap`
  holds (Milestone 183: `<= 12 px` pointer drag, `<= 260 ms` duration, outside
  `isOverworldTap`, and Fae's screen and world travel during the press stays
  `<= 20` units/px, so releasing a brief hold-steer never triggers accidental
  click-to-walk auto-pathing).

### 3.2.1 iOS shell decisions (Milestone 4)
- WKWebView exposes the Gamepad API when the web view is first responder. With
  Capacitor's default initial focus, gamepads are expected to work on iOS 18+
  (including when focus is acquired later); support on iOS 15..17 and physical
  hardware remains unverified.
- Capacitor is 8.5.2 with the Swift Package Manager iOS template. The
  placeholder bundle ID is `com.unfrgivn.cloverhollow`; it may change before
  TestFlight. The display name is Cloverhollow and the web directory defaults
  to `dist`, overridable with `CLOVERHOLLOW_WEB_DIR`.
- The iOS deployment target remains the Capacitor template default, iOS 15.0.
- Signing (owner, 2026-10-06): the owner's Apple developer account is unpaid
  for now, so device builds use free personal-team signing (7-day profiles,
  up to three devices, no TestFlight) until it's paid.
- Device builds (`tools/ios/device.ts`): `just ios-device-build` builds the
  production web bundle into `dist`, checks it for the harness hook, syncs it
  with `CLOVERHOLLOW_WEB_DIR=dist`, and compiles the Release app for
  `generic/platform=iOS` unsigned. `just ios-device` signs it automatically
  with `DEVELOPMENT_TEAM=$CLOVERHOLLOW_TEAM_ID` (`-allowProvisioningUpdates`,
  device registration allowed), then installs and launches it with `xcrun
  devicectl` on the first connected physical iOS device, or the one named by
  `CLOVERHOLLOW_DEVICE`. The team id lives only in the gitignored `.env.ios`,
  which `just` loads; `.env.ios.example` documents it. Missing team or device
  fails with a one-paragraph message.
  The shell is landscape-only on iPhone and iPad, uses full screen, hides the
  status bar, disables WebView scrolling and zoom, and uses `#f8edcf` as its
  background.
- Harness device builds (`tools/ios/device.ts --harness`, Milestone 280):
  `just ios-device-dev-build` builds the harness web bundle into
  `dist-harness`, runs `tools/check-dist.ts --harness` (hook, gallery, QA save
  library, and QA console present), syncs it with
  `CLOVERHOLLOW_WEB_DIR=dist-harness`, and compiles the same Release app
  unsigned. `just ios-device-dev` adds the personal-team signing, install,
  and launch of `just ios-device`, so the QA save library (long-press the
  title logo) and the live touch QA pill work on a physical iPhone or iPad.
  Both modes share the production bundle id, so installing the harness
  replaces a production install; rerun `just ios-device` to restore it. The
  production tasks are unchanged. Because `just` exports `.env.ios` to every
  recipe, both `*-build` tasks deliberately drop the team id and stay unsigned;
  only the install tasks sign.
- Touch controls are a temporary DOM sticker-style overlay. An anchored stick
  fixed in the bottom-left safe area uses a 56 CSS-pixel radius, 12% dead zone,
  and an inner thumb knob (`.touch-stick-knob`) that deflects within the ring;
  a full-screen transparent `.touch-stick-surface` (first child of
  `.touch-controls`, beneath every touch button and every `z-index >= 25` UI
  element, and hidden whenever overworld movement is inactive across all 19
  overlay states including `:root[data-travel-vignette="open"]`, Milestone 302 /
  Track E19AZ) also lets players
  drag anywhere on the open overworld screen relative to the touch-down point
  while `.touch-stick` remains anchored in the lower-left and `.touch-stick-knob`
  animates to reflect movement. Active stick input resets automatically (clearing
  the tracked pointer, zeroing movement, and re-centering `.touch-stick-knob`)
  whenever overworld steering becomes inactive (overlays, dialogue, battles, door
  transitions, cutscenes, arcade, journal, flute wheel, playground, modals,
  post-battle `hasLevelUpNotice` popups, or active cross-land travel vignettes via
  `areaLoader.isTravelVignetteActive()`, Milestone 302 / Track E19AZ),
  on window pointer/touch release or cancellation, or on app blur, pagehide, or
  visibility hide. The journal menu button (`.touch-menu`), overworld tool
  buttons (`.touch-lantern`, `.touch-flute`, `.touch-lasso`), contextual
  `.touch-ride-bar` pills, and `.touch-cutscene-skip` pill are cream outlined
  controls with 20-pixel safe-area margins (bottom-right `.touch-confirm` and
  `.touch-cancel` buttons are removed in favor of direct-touch affordances).
  Controls are shown natively or for coarse pointers, with `?touch=1` and
  `?touch=0` overrides.
- `just ios-sync` syncs the harness build, while `just ios-sim` resolves the
  simulator by name (default `iPhone 17`) and uses a gitignored
  `.derived-data` directory. Release web syncing is deferred until the
  TestFlight milestone. MobileBuildMCP is configured for simulator and UI
  automation workflows with telemetry off.
- Landscape safe areas include the left and right environment insets and the
  bottom inset. The resting stick uses the left inset, while the menu is a
  direct child of the root overlay and uses top/right insets, so it cannot
  overlap the action buttons. Chromium and desktop WebKit are both Playwright
  projects; WebKit has a dedicated 874x402 layout assertion.
- Harness and development builds emit `[cloverhollow]` JSON log lines:
  `state` (tick, area, x, y, facing, moving, the targeted interactable,
  whether the journal is open, and `fading` during a door fade) on the initial
  state, area, facing, movement, target, journal, and fade changes, and
  position changes at most four times per second; `dialogue` (open, speaker,
  text) on every line change; `dialogue-box` (the box's rect after it paints);
  `layout` (the confirm, cancel, and menu rects, once); and `pointer` (each
  press's position and target). Capacitor's Debug console forwards them to
  native stdout. Production builds contain neither the logger nor its marker.
- `just ios-smoke` launches with `--console-pty`, resolves AXe from `AXE_PATH`,
  PATH, or the bundled MobileBuildMCP npx cache, and reads the simulator frame
  (failing fast if it is portrait). It walks Fae to the window with short stick
  drags and position feedback, approaching from below and never stepping left
  (AXe sometimes releases a leftward drag late), taps confirm with `axe touch`
  down and up, reads the conversation to its close, checks that the dialogue
  box clears the buttons, walks left along the door's row into the plaza, and
  drags right there. Every gesture is checked against the `pointer` log and
  retried once; AXe's transient simulator errors are retried. It stores the
  console transcript and screenshots under `$TMPDIR`, with no OCR or
  fabricated state. If AXe keeps reporting that it cannot determine the
  simulator's rotation, reboot the simulator. Under heavy load (a concurrent
  Playwright run) AXe's coordinate probe fails ("Unable to determine
  coordinate mapping"), so run it on a quiet machine. Arrival screenshots wait
  for the latest state line to be in the new area with `fading: false`; an
  earlier version shot the plaza while the door fade still covered it.

### 3.3 Gameplay sound, soundtrack, and ambience
- Sound effects, synthesized cozy JRPG soundtrack, and procedural ambience beds
  (still no voice acting, section 13). `src/core/sound.ts` derives a closed set
  of `SoundCue` values from state diffs, and `src/core/music.ts` projects
  `soundtrackFor(world, state, { titleOpen })` to `{ track, ambience, duck, title }`;
  both stay 100% pure with no DOM, timers, clock, randomness, or I/O. The cue
  and soundtrack layers are source-agnostic, so generated or recorded clips can
  replace synthesized voices without changing gameplay. Arcade transitions add
  `claw-move`, `claw-drop`, `claw-grab`, `claw-miss`, and `prize-won` for the
  claw machine, and `skee-aim`, `skee-roll`, `skee-score`, `skee-hundred`, and
  `tickets-won` for skee-ball, and `mole-pop`, `mole-boop`, and `mole-whiff`
  for Boop-a-Mole, `comet-move`, `comet-star`, and `comet-bump` for Comet
  Cruise, `cook-start`, `cook-frozen`, and `cook-ding` for the clubhouse
  microwave, `fish-cast`, `fish-nibble`, `fish-bite`, `fish-reel`, and
  `fish-catch` for Bubblegum Bay fishing, and `taco-top`, `taco-oops`, and
  `taco-order` for Chef Mateo's Taco Truck Kitchen (Milestone 165). Battle
  depth adds `battle-together` (a rising C-major-9th sparkle arpeggio when
  Together! launches, replacing `battle-command`), `battle-recover` (emitted
  instead of `battle-hit` when entering `battle.phase === "result"` with
  `battle.command === "recover"`, Milestone 172), `battle-faint` (emitted on
  entering `battle.phase === "rest"` when Fae runs out of energy and plays her
  cozy fainting choreography, Milestone 165), projects `flute` when Flute
  Friends assist in battle, and adds `lasso-twirl` (a rising rope whoosh and
  wooden star ping) when Fae twirls Coach Ash's rainbow lasso in battle.
- Soundtrack projection (`src/core/music.ts`): closed track set `title`
  ("Watercolor Morning"), `home` ("Cloverhollow Town"), `cafe` ("Cinnamon
  Waltz"), `market` ("Pippin's Basket Waltz", 102 BPM 3/4 G major corner-grocer
  waltz for `market`), `parlor` ("Sweet Scoop Rag", 112 BPM 4/4 Bb major parlor
  ragtime for `parlor`), `loft` ("Paper Plane Sketchbook", 96 BPM 4/4 C major /
  A minor daydream for `milo-house`), `bloom` ("Rosie's Flower Window", 94 BPM
  3/4 F major pastoral waltz for `rosie-cottage`), `morning-home` ("Pancake
  Sunbeams", 92 BPM 4/4 G major 16-bar 5-voice sunlit acoustic-harp, celesta,
  flute, piano & bass home theme for `bedroom` and `kitchen` over `"none"`
  ambience, Track E25 / Milestone 258), `meadow-park` ("Clover & Swings", 112
  BPM 4/4 C major 16-bar 6-voice breezy pizzicato-harp, marimba, flute,
  woodblock, shaker & bass recess theme for `park` and `field` over
  `"town-breeze"` ambience, Track E25 / Milestone 258), `hills` ("Clover Meadow"),
  `road` ("Sunberry Road", 104 BPM 4/4 sunny F major 5-voice country road
  stroll for connected East Road areas `lane` over `"town-breeze"` and
  `crossing` over `"forest"`, Milestone 172),
  `sanctuary` ("Meadow of Friends", pre-reveal Wildlife Sanctuary), `festival`
  ("Cloverhollow Jubilee", 108 BPM 4/4 D major / G major celebration jubilee for
  post-finale `sanctuary` once `milo_revealed === true`, over `"forest"`
  ambience), `school` ("Bell & Chalk"), `melody` ("Ms. Willow's Recital", 96 BPM
  3/4 C major 16-bar 5-voice conservatory waltz across `piano`, `flute`,
  `celesta`, `harp`, and `bass` for `music` over `"none"` ambience, Milestone
  225), `canvas` ("Skylight Watercolor", 88 BPM 4/4 F major 16-bar 5-voice
  pastel studio air across `harp`, `celesta`, `flute`, `pad`, and `bass` for
  `art-room` over `"none"` ambience, Milestone 225), `bay`
  ("Bubblegum Breeze"), `fishing` ("Docked by the Tide", unducked over
  `"ocean"` ambience while `state.arcade.game === "fish"` at Bubblegum Bay's
  dock, ducking only when dialogue opens), `cottage` ("Sea-Glass Sunroom", 88
  BPM 4/4 Eb major coastal lullaby for `sue-cottage`), `island` ("Starlight
  Beacon", 86 BPM 4/4 D major / Lydian coastal nocturne for `island`),
  `coastal-trail` ("Sea-Glass Breeze", 102 BPM 4/4 D major 16-bar 6-voice
  sparkling acoustic-harp, kalimba-marimba, celesta, flute, shaker & bass stroll
  for `boardwalk` and `trail` over `"ocean"` ambience, Track E25 / Milestone
  256), `pass`
  ("Pinecone Snowfall"), `lodge` ("Hearth & Cocoa"), `cabin` ("Timber & Tea",
  92 BPM 3/4 A major alpine folk air for `jordan-cabin`), `summit` ("Above the
  Pines", 90 BPM 3/4 G major soaring alpine vista waltz for `summit`), `cavern`
  ("Crystal Echoes"), `woods` ("Whispering Canopy"), `clubhouse` ("Our Secret
  Treehouse"), `arcade` ("Star Racer Tokens"), `taco` ("Mateo's Fiesta Truck",
  120 BPM 4/4 A major festive kitchen groove, unducked over `"town-breeze"`
  ambience while `state.arcade.game === "taco"`, ducking only when dialogue
  opens), `misty-path` ("Lantern in the Mist", 82 BPM 3/4 A Dorian 16-bar
  5-voice hushed harp, celesta, flute, pad & bass waltz for `mist` over
  `"enchanted-shimmer"` ambience, Track E25 / Milestone 258), `enchanted`
  ("Misty Dream"), `enchanted-calm` ("Ancient Tree's Song",
  once `forest_fizzy` is false), `battle` ("Fizzy Calm-Down!"), `boss` ("The
  Purple Hood", for wind-up mini-bosses, Talk battles, or non-runnable
  battles), `encore` ("Starlight Encore!", 132 BPM 4/4 E minor / G major 16-bar
  6-voice sunlit heroic chamber-boss remix across `harp`, `marimba`, `flute`,
  `celesta`, `bass`, and `shaker` for Dream Memory Shrine Boss Encore rematches
  when `state.battle.encore !== undefined`, yielding to `"talk"` during Talk
  climax, Milestone 195), `talk` ("Listening Heart", once Talk opens or calm reaches
  `talkAt`), `hearts` ("Warm Hearth Hearts", 84 BPM 3/4 E-flat major 16-bar
  5-voice chamber waltz across `harp`, `piano`, `flute`, `celesta`, and `pad`,
  softly ducked over the area's active ambience bed whenever a Party
  Heart-to-Heart `h2h_*` dialogue knot is active outside battles/arcade,
  Milestone 191), `mystery` ("Footprints in Purple", 92 BPM 4/4 D minor / F major
  16-bar 5-voice hushed chamber mystery across `celesta`, `harp`, `flute`, `pad`,
  and `bass`, Milestone 241), `morning` ("Waking Up", during the morning and
  credits finale and `dawn-wakeup`), and `silent` ("Quiet", for `harness`).
  `cutsceneSoundtrackTrack(cutsceneId)` (`src/core/music.ts`, Milestones 241,
  265 & 269) scores all 23 choreographed story cutscenes while preserving each area's
  natural ambience bed and ducking softly under spoken dialogue: all 6
  Purple-Hood foreshadowing cutscenes (`plaza-hood-sighting`,
  `milo-school-sketch`, `milo-plaza-raccoon`, `milo-bay-wrapper`,
  `milo-pass-melody`, `milo-loft-sketch`) play `"mystery"`, all 6 empathetic
  mini-boss stress vignettes (`miniboss-ms-coral`, `miniboss-mr-bell`,
  `miniboss-mrs-flurry`, `miniboss-ms-rowan`, `miniboss-mr-pip`,
  `miniboss-chef-mateo`) plus `milo-hood-drop` play `"talk"`, all 6 Party
  Heart-to-Heart cutscenes (`hth-maddie`, `hth-sue`, `hth-jordan`,
  `hth-sue-jordan`, `hth-trio`, `hth-sanctuary`) play `"hearts"`,
  `dawn-wakeup` plays `"morning"`, `forest-seal-ritual` rises into `"enchanted"`
  ("Misty Dream", Enchanted Forest theme) over Misty Path's shimmer ambience as
  the 3-tool seal opens, and arrival intros (`sue-bay-intro`,
  `jordan-pass-intro`) return `null` so area themes
  continue naturally. `jukeboxTracks` exports all 40
  non-silent themes in story/album order (`title`, `home`, `cafe`, `market`,
  `parlor`, `loft`, `bloom`, `morning-home`, `meadow-park`, `school`, `melody`,
  `canvas`, `bay`, `fishing`, `cottage`, `island`, `coastal-trail`,
  `pass`, `lodge`, `cabin`, `summit`, `cavern`, `woods`, `clubhouse`, `hills`,
  `road`, `sanctuary`, `festival`, `arcade`, `taco`, `misty-path`, `enchanted`,
  `enchanted-calm`, `battle`, `boss`, `encore`, `talk`, `hearts`, `mystery`,
  `morning`) for the
  Journal OPTIONS Music Box and the interactive **Soundtrack Album** modal
  (`JUKEBOX_ALBUM` / `trackAlbumEntry` / `TrackCategory` / `TrackAlbumMeta` in
  `src/core/music.ts`, Milestones 213, 225, 241 & 258 — exhaustive 40-track
  liner-notes registry
  with track numbers `1..40`, region tags, 5 categories `town` / `interiors` /
  `wilds` / `festive` / `story`, warm 1-line mood notes, and accent hues; shell-only
  override, never saved, plays unducked while the journal is open and returns
  smoothly to the live area theme on close, title, or reset). In addition,
  players can pin any of the 40 themes as their custom **Bedroom & Clubhouse Home
  Record** (`HOME_RECORD_AREAS`, `isJukeboxTrack`, `applyHomeRecord`, and
  deterministic zero-`Math.random()` `pickShuffleTrack` in `src/core/music.ts`,
  persisted cleanly via `src/platform/home-record-prefs.ts` under
  `"cloverhollow-home-record"`, default `null`, applied in `resolveSoundtrack` /
  `stepJukeboxTrack` outside title/QA/Jukebox overrides while yielding to
  battles, Clubhouse Microwave/`arcade`, scored story cutscenes, Waking-Up
  morning/credits `finale`, and
  `h2h_*` Heart-to-Hearts, Milestones 227 & 241). Ambience beds
  (`none`, `town-breeze`, `ocean`, `mountain-wind`, `hearth`, `forest`,
  `enchanted-shimmer`, `arcade-hum`, `cavern-drips`, `cafe-murmur`) match each
  outdoor area, the café, the lodge, the cavern, and the arcade, and pause in
  battles. Music ducks smoothly during dialogue, the journal, non-fishing /
  non-taco arcade games (and clubhouse microwave cooking), battle rewards, and
  cozy battle-faint rest (`battle.phase === "rest"`, Milestone 165).
- `src/platform/audio.ts` creates a single AudioContext first thing at boot,
  before anything awaits, and resumes it at every chance: right away, on each
  key, pointer, or touch, and whenever a cue plays while it isn't running. Its
  Web Audio output graph, noise/reverb buffer builders, gain-enveloped
  segment/recipe schedulers, voice blip and ambient chatter synthesis helpers,
  and scale/footstep pitch helpers live in modular
  `src/platform/audio-playback.ts` (Milestone 229 / Track E19Q).
  Its master chain routes SFX, music (`src/platform/music.ts` over the 40
  multi-voice scores split across `src/platform/scores-helpers.ts`,
  `src/platform/scores-town.ts`, `src/platform/scores-village.ts` (Milestone 295
  / Track E19AU headroom split re-exported identically from `scores-town.ts`),
  `src/platform/scores-wilds.ts` (slimmed to `< 420` lines in Milestone 315 /
  Track E19BH by extracting `bay`, `pass`, `cavern`, `hills`, and `sanctuary`
  as `frontierScores` into zero-cycle `src/platform/scores-frontier.ts` (`< 410`
  lines), re-exported identically (`===`) from `scores-wilds.ts` and routed
  automatically into `audio-scores`),
  `src/platform/scores-interiors.ts`, `src/platform/scores-rooms.ts` (Milestone
  304 / Track E19BB headroom split extracting `cabin`, `hearts`, and `encore`
  as `roomScores` and re-exporting them identically from `scores-interiors.ts`,
  routed automatically into `audio-scores`), `src/platform/scores-expansion.ts`,
  `src/platform/scores-sanctuary.ts` (Milestone 296 / Track E19AV headroom split
  extracting `summit`, `taco`, and `festival` and re-exporting them identically
  from `scores-expansion.ts` so every non-`types.ts` module across `src/` stays
  strictly `< 880` lines),
  `src/platform/scores-school.ts`, and `src/platform/scores-wave3.ts`,
  re-exported by `src/platform/scores.ts`, dry plus warm stereo ConvolverNode
  reverb), dramatic cutscene stingers (`src/platform/stingers.ts`: 5 bespoke
  1.55–2.65 s multi-voice Web Audio arrangements `stinger-dawn`, `stinger-hood`,
  `stinger-party-join`, `stinger-seal-open`, `stinger-milo-reveal` played via
  `playStinger` through a warm lowpass filter envelope, stereo panning, and
  cached `WeakMap<AudioContext, AudioBuffer>` ConvolverNode reverb, projected
  purely in `src/core/sound.ts` on Dawn Wakeup / morning finale, Purple-Hood
  mystery cutscenes, Sue/Jordan party joins, Forest Seal unlock, and Milo's
  hood-drop reconciliation with zero double-fire, Track E25 / Milestone 258),
  and procedural ambience (`src/platform/ambience.ts`) through a
  shared `DynamicsCompressorNode`. Music arranges its 10 instrument voices
  across a balanced stereo chamber soundstage (`VOICE_PAN`, `phraseDynamics`,
  `hasMicroTiming`, `midiToHz`, `rampParam`, and `scheduleInstrumentNote`
  extracted cleanly into `src/platform/music-synth.ts` and re-exported
  identically from `src/platform/music.ts` in Milestone 204 / Track E19D,
  within `[-0.4, 0.4]` via feature-guarded per-voice
  `StereoPannerNode`s cleaned up on track crossfade) and shapes every note with
  deterministic `phraseDynamics` (a smooth 16-step sinusoidal phrase breath in
  `[0.92, 1.07]`, subtle `0..8 ms` pluck micro-timing on melodic voices with
  zero drift on rhythmic anchors, and a whisper-soft `0.16x` celesta octave
  shimmer on loop-2+ bar 1 and mid-score downbeats for harp/piano notes
  `<= 76`). Music crossfades (~0.55 s) on track changes, ducks smoothly over
  ~0.3 s to 0.55x gain while gently rolling off highs through a feature-guarded
  warm low-pass `BiquadFilterNode` (`Q = 0.55`, `duckFilterCutoff` ramping
  between `DUCK_FILTER_DUCKED_HZ = 2600` Hz and `DUCK_FILTER_OPEN_HZ = 18000`
  Hz so character voice prosody stays clear, Milestone 152), applies adaptive
  vertical mixing and warm Journal filtering via pure `projectMusicMix`
  (`src/platform/music-mix.ts`, re-exported from `src/platform/audio.ts`,
  Milestone 180: engaging `JOURNAL_FILTER_HZ = 1400` Hz / `JOURNAL_DUCK_GAIN =
  0.46` on music and `AMBIENCE_JOURNAL_FILTER_HZ = 1400` Hz /
  `AMBIENCE_JOURNAL_GAIN_SCALE = 0.62` on ambience via `AmbiencePlayer.setWarmFilter`
  whenever the Journal is open outside Jukebox preview; fading in a bar-synced
  high celesta/music-box counter-voice via `lanternShimmerNote` tuned to
  `trackScaleMidi(track)` in `[79, 93]` while Fae's blacklight lantern is on in
  the overworld; and latching a bar-quantized rhythmic percussion/energy lift
  via `nextBarAdaptiveState` + `battleTensionNotes` + `TENSION_PERCUSSION_BOOST`
  on Wind-Up or `>= 50%` Calm in mini-boss/finale/encore battles outside `talk`/calm
  phases, surfaced read-only in `MusicDebugInfo.adaptive`), resumes
  exploration themes on the nearest bar downbeat after battles or shop visits
  via `resumeBarStep` (preserving `stepsPerBar` alignment across 4/4 and 3/4
  waltz scores while `FRESH_START_TRACKS` (`title`, `taco`, `battle`, `boss`,
  `encore`, `talk`, `hearts`, `mystery`, and `morning`) always start fresh at
  step 0, Milestones 152, 160, 191, 195 & 241),
  and pauses cleanly on `visibilitychange` when backgrounded; when returning
  visible on `visibilitychange` or `pageshow` (Milestone 132), pure
  `shouldResumeAudioOnVisible(hidden, state)` (`src/platform/audio.ts`)
  triggers `unlock()` before `syncPlayers()` whenever the context is
  `interrupted` or was previously unlocked by a user gesture (`suspended`),
  so iOS WKWebView and Safari auto-resume music and ambience after lock-screen
  or app-switch interruptions without violating initial browser autoplay gates;
  ambience crossfades (~0.7 s), schedules spatialized one-shot biome accents
  (`createAmbienceAccents` extracted into `src/platform/ambience-accents.ts` and
  routed into the `audio-scores` chunk in `vite.config.ts`, Milestone 235 / Track
  E19U)
  across all 9 active ambience beds via `AMBIENCE_ACCENT_CADENCE_MS` (including
  `mountain-wind` sweeping alpine pine gusts with whisper-soft D6/F6 frost-bell
  harmonics and `arcade-hum` distant Star Racer cabinet twinkles, Milestone 152)
  and deterministic `ambiencePan` (`[-0.55, 0.55]`, guarded `StereoPannerNode`s
  disconnected on `onended`), and cleans up all nodes and timers on stop.
  Dynamic Cozy Weather acoustic soundscapes (`src/platform/weather-ambience.ts`,
  Elevation Track E17+E19G, Milestone 211) layer gentle bandpass-filtered
  pink-noise beds and stereo-panned sine/triangle accents (`WEATHER_AMBIENCE_SPECS`,
  `weatherAmbienceSpec`, `weatherAmbiencePan`, `createWeatherAmbienceLayer`)
  for all 4 active outdoor weather modes (`sunshower`, `breeze-petals`,
  `snow-flurry`, `twilight-fireflies`) directly into `createAmbiencePlayer`'s
  `masterGain` so weather audio automatically shares ambience mute, volume,
  ducking, and the `1400 Hz` Journal warm filter while creating zero extra Web
  Audio nodes on `"clear"`; pure `resolveSoundtrackWeather` hushes weather
  soundscapes to `"clear"` on title, battle, finale, and all 19 sheltered
  indoor areas, surfaced read-only in `MusicDebugInfo.weather`.
  Character-voiced talking blips and key-aligned UI clicks
  (`src/platform/voices.ts` backed by pure declarative speaker/scale tables in
  `src/platform/voice-catalog.ts`, Milestones 80, 142, 152, 160 & 205 / Track
  E19E) give every named cast
  member, `"Fizzy "` mini-boss (via optional leading `"fizzy "` prefix stripping
  after exact lookup, plus `"Fizzy Kid"` / `"Kid"` mapped to `MYSTERY_VOICE`),
  fairy, critter archetype, and narrator a distinct warm sine/triangle register
  (with optional gentle pitch glide or harmonic overtone and pauses on
  spaces/punctuation, achieving 100% cast voice coverage across all compiled
  story speakers and battle critters), apply deterministic sentence-aware voice
  prosody (`dialogueProsody(text, revealed)` and
  `blipFrequency(speaker, step, char, prosody)` in `src/platform/voices.ts`,
  wired in `dialogueBlipRecipe` in `src/platform/audio.ts`, Milestone 152:
  inquisitive rising tail on `?` clauses, bright enthusiastic lift on `!`, soft
  hushed tone on trailing/leading `...`/`…` whispers, and gentle pitch/gain
  emphasis on uppercase words like `REALLY`/`THAT'S`, clamped to `[0.85, 1.25]`
  pitch and `[0.65, 1.25]` gain with bit-identical output when `prosody` is
  omitted or `NEUTRAL_PROSODY`), layer expression-tuned mood modulation
  (`VoiceExpression`, `expressionVoiceModifier`, `applyExpressionProsody`, and
  optional `expression` in `blipFrequency` / `SoundPlayContext`, Milestone 185:
  `happy` brighter upbeat alternating intervals, `worried` softer descending
  inflection, `surprised` crisp upward chirp, `determined` steady warm cadence,
  bit-identical on `neutral`/omitted, pausing blips cleanly during `{pause:N}`
  dramatic beats via `buildSoundContext`), and pitch `choice-move`,
  `battle-command`, and `choice-select` clicks to the active soundtrack's
  pentatonic scale (across all 40 tracks + `silent`, with `hearts` tuned to
  `EB_MAJOR_WARM`, `encore` & `morning-home` tuned to `G_MAJOR`, `melody` &
  `meadow-park` tuned to `C_MAJOR`, `canvas` tuned to `F_MAJOR`,
  `coastal-trail` tuned to `D_MAJOR`, `misty-path` tuned to `A_DORIAN`, and
  `mystery` tuned to `D_MINOR_PENTA`).
  Browsers hold the context (`suspended`, or WebKit's `interrupted`) until a
  key, click, or tap; a gamepad press is not a user activation in any browser,
  so a pad-only player on the web hears nothing until one. The iOS app's web
  view lets it run at once (Capacitor sets
  `mediaTypesRequiringUserActionForPlayback` to none), so pads get sound there
  from the start. Audio unavailable or held must never break the game. The
  context exists before the page has loaded: Playwright runs each evaluate in
  Chromium as a user gesture, and a context made after one would start without
  a key (`sound.spec.ts` slows every script to check).
- iOS: Web Audio keeps WebKit's default `ambient` session, so the ring/silent
  switch mutes the game (Apple's guidance for non-essential game sound).
- Sound, music (default 75%), and ambience are on by default. Master mute is
  toggled by M (ignored while typing in an input or textarea), the `♪ on/off`
  pill on the journal's notes heading, or Sound Effects on the journal's
  OPTIONS page; music mute, four-step music volume (25%..100%), and ambience
  mute live on the OPTIONS page. All five preferences are stored together under
  `cloverhollow-audio` in Capacitor Preferences, never in the save, while
  remaining backwards-compatible with legacy boolean and `{ muted, level }`
  shapes.
- A four-step volume control (25%, 50%, 75%, 100%) sits beside the mute pill
  in the notes heading (and mirrors Sound Effects volume on OPTIONS). It is a
  sticker-style 44 CSS-pixel control with a slider role: taps/clicks cycle
  through the levels, and arrows, Home, and End work from the keyboard without
  stealing the journal's page-flip arrows. Its visible value is accessible by
  keyboard, touch, and mouse. 100% keeps the existing moderate master gain.
  There is no zero step, so mute stays an independent choice and unmuting
  restores the selected level. The old boolean-only preference shape loads at
  100% SFX and 75% music.
- Story lines may carry one of the closed `sound:` tags `chime-red`,
  `chime-yellow`, `chime-green`, `chime-blue`, or `flute`. The tag is carried
  by dialogue state and projected as a cue whenever that line opens or replaces
  another line, including when the text is repeated. Unknown story sounds are
  rejected by the content loader. The music-room recipes are synthesized
  xylophone bars (C5, E5, G5, C6) and a short breathy rising flute call. Echo
  Chimes battle checks (`kind: "echo"`) reuse `chime-red`, `chime-yellow`,
  `chime-green`, and `chime-blue` (notes `0` through `3`) on each demo note
  start and each echoed note press.
- Footsteps use a closed surface set (`grass`, `sand`, `wood`, `snow`, `stone`,
  `tile`, `carpet`). Each area has a required `content/surfaces/<area>.json`
  with a default and first-match polygon regions in area units. The loader
  rejects unknown surfaces, malformed or out-of-bounds polygons, and a missing
  file throws an error naming `content/surfaces/<id>.json` and directing registration
  in `src/content/load.ts`. Surface lookup is pure and footstep cues are
  `footstep-<surface>`, emitted on walk half-cycles (`walkCycleUnits / 2`) while
  moving. The platform shell (`src/platform/audio.ts`,
  `src/platform/footstep-foley.ts`, Track E25 / Milestone 258) pairs 7
  level-matched (`-6 dBFS`), trimmed (`0.18–0.26 s`, `23.6 KB` total) CC0
  Freesound surface clips (`public/assets/audio/footsteps/<surface>.mp3`,
  provenance & ffmpeg commands recorded in `art/recipes/footsteps.json`, lazily
  decoded by `createFootstepClipBank`) with deeply organic 4–5 layer procedural
  acoustic foley recipes (`footstepCueRecipes`, `varyFootstepRecipe`, zero
  square waves, gentle gains `<= 0.036`) as an instant zero-latency / offline
  fallback, modulating both clips and procedural layers with deterministic
  zero-`Math.random()` per-stride variation (`footstepStepVariation(tick)`:
  pitch `0.94..1.06` via `footstepPitchFactor(tick)`, timbre `0.88..1.12`, gain
  `0.90..1.08`, and heel-toe spread `0.92..1.08`). The plaza's default is stone,
  because it is a paved square.
- Celebration fanfares & camera shutter audio (Milestone 107, `src/platform/audio.ts`):
  `sticker` plays a warm 6-note storybook harp/celesta sparkle flourish
  (C5→E5→G5→B5→C6 + C7 sparkle overtone, ~0.48 s); `level-up` plays an uplifting
  7-note celebratory RPG arpeggio (C5→D5→E5→G5→A5→C6→E6 over a C4 bass root +
  C7 shimmer, ~0.55 s); and `AudioController.playEffect` adds `"camera-shutter"`
  (dual-transient mechanical click + soft lowpass lens whirr, ~0.12 s). Pure
  static cue recipe tables (`soundCueRecipes`) live in modular
  `src/platform/audio-cue-recipes.ts` (Milestone 227 / Track E19P, type-only
  import of `AudioRecipe` from `./audio-recipes`, zero circular runtime
  dependency), while `AudioSegment`, `AudioRecipe`, and `soundCueRecipe` live in
  `src/platform/audio-recipes.ts` (Milestone 114, re-exporting `soundCueRecipes`
  identically), and the 29 shell companion, UI, travel, garden/workbench & overworld
  micro-delight foley recipes (`CompanionAudioEffect`, `effectRecipes`, `effectRecipe`)
  live in modular `src/platform/audio-effects.ts` (Milestones 172, 180, 184, 200, 232 &
  246, type-only import of `AudioRecipe` from `./audio-recipes`, zero circular runtime
  dependency) and are re-exported identically from
  `src/platform/audio-recipes.ts` and `src/platform/audio.ts` for
  backwards-compatible unit verification.
  Milestone 188 (Elevation Track E16) adds five gentle (`<= 0.08` gain, zero
  square waves, smooth attacks) tactile world foley recipes: `"beach-ball-boop"`
  (hollow rubber pop), `"pebble-skip"` (3-skip watery plink-plink-plonk + soft
  splash), `"shop-bell"` (warm brass door chime), `"arcade-bell"` (cheerful
  vintage parlor chime), and `"sanctuary-hop"` (joyful critter chirp-pop).
  Milestone 232 adds three bespoke travel departure foley recipes (`<= 0.08` gain,
  `<= 0.34 s`, zero square waves): `"travel-bus"` (vintage two-tone `440 -> 554.37 Hz`
  bus chime-honk + `220 Hz` octave hum, `0.32 s`), `"travel-boat"` (lowpass `1100 Hz`
  wooden-oar water lap + `659.25 -> 880 Hz` aqua droplet chime, `0.34 s`), and
  `"travel-lift"` (`392 Hz` cable chord + `1318.5 -> 1975.5 Hz` alpine brass bell
  shimmer, `0.34 s`).
  Milestone 246 adds three bespoke Magical Garden & Inventor Workbench foley recipes
  (`<= 0.075` gain, `<= 0.36 s`, zero square waves): `"garden-water"` (`1400 Hz`
  lowpass watering-can sprinkle + `783.99 -> 987.77 -> 1174.66 Hz` rising dew chimes,
  `0.30 s`), `"garden-plant"` (earthy seed pat + `260 -> 392 Hz` triangle sprout pop +
  `659.25 Hz` sine bloom ping, `0.22 s`), and `"workbench-craft"` (`523.25 -> 659.25 ->
  783.99 -> 1046.5 Hz` brass chime-arpeggio + triangle sparkle, `0.36 s`), mapped by
  `workbenchFeedbackEffect` alongside `workbenchHapticKind` (`"celebrate"` on `"craft"`
  / `"upgrade"`, `"light"` on other actions via `RoomOverlaysDeps.celebrateHaptic`).
  Milestone 253 adds three bespoke RPG Camp & Cozy Rest-Heal foley recipes
  (`<= 0.075` gain, `<= 0.44 s`, zero square waves): `"camp-recover"` (warm
  emerald-gold ascending `523.25 -> 659.25 -> 783.99 -> 1046.5 Hz` sine triad +
  `2093 Hz` triangle shimmer, `0.36 s`), `"camp-snack"` (cozy `1800 Hz` lowpass
  cookie nibble crunch + `659.25 -> 880 Hz` restorative chime, `0.26 s`), and
  `"rest-heal"` (sunlit harp-and-celesta `523.25 -> 659.25 -> 783.99 -> 987.77 ->
  1046.5 Hz` sine restoration chord + `261.63 Hz` warm octave triangle bloom,
  `0.42 s`), mapped by pure `campEffectForAction` (`src/shell/vitals-flow.ts`)
  with a `"celebrate"` haptic on `"rest-heal"` and `"light"` haptic on camp actions.
- Tactile storybook UI foley & haptic micro-feedback (Milestones 133 & 180,
  `src/platform/audio-recipes.ts`, `src/platform/audio-effects.ts`,
  `src/platform/audio.ts`, `src/shell/title-flow.ts`,
  `src/ui/journal-field-note.ts`, `src/ui/journal.ts`,
  `src/shell/input-shortcuts.ts`, `src/main.ts`): extends
  `CompanionAudioEffect` / `effectRecipes` with ten gentle (`<= 0.08` gain,
  zero square wave) acoustic recipes: `"title-move"` (soft wooden-marimba
  cursor tick), `"title-start"` (4-note sunlit harp/celesta chord with gentle
  harmonic bloom), `"page-turn"` (feathery lowpass paper-rustle + bookmark tap),
  `"card-open"` (crisp cardstock lift + rising chime), `"card-close"` (soft
  cardstock tuck + settling tone), `"toggle-on"` (cheerful wooden-button click),
  `"toggle-off"` (gentle wooden-button release), `"paper-flip"` (dual warm
  lowpass paper-rustle bursts + wooden crease tap, `<= 0.06` gain),
  `"sticker-peel"` (filtered adhesive-peel rustle + warm lifting curl,
  `<= 0.06` gain), and `"atlas-pin"` (wooden push-pin tap resonance + muted
  map-paper press + brass-pin ring, `<= 0.06` gain). `AudioController` records
  played non-core effects in a rolling 64-entry buffer (`effects()`, cleared via
  `clearEffects()` on harness resets) while keeping `log()` strictly
  `SoundCue[]`. Title transitions map via pure `titleEffectForTransition`
  (adding `"light"` haptic on `"title-start"`), Journal tab flips fire
  `onPageChange` (`"page-turn"` + `"light"` haptic without double-playing
  `"choice-move"`), Valley Atlas pin clicks and keyboard/gamepad land-pin
  steps fire `onMapSelect` (`"atlas-pin"` when selecting/stepping, `"sticker-peel"`
  when deselecting a selected pin, + `"light"` haptic, Milestones 169 & 180),
  Valley Atlas filter toggles fire `onMapFilter` (`"paper-flip"` + `"light"`
  haptic, Milestone 180), Field Note / Field Treasures cards fire
  `onOverlayChange`
  only on real user open/dismiss flips (`"card-open"` / `"card-close"` +
  `"light"` haptic on open), Battle Field Guide Peek plays `"card-open"` /
  `"card-close"` during active battle only, Photo Mode plays `"toggle-on"` /
  `"toggle-off"` during live overworld transitions (silent on harness reset or
  backup import), and Journal `OPTIONS` toggles (`Sound Effects` when unmuting,
  `Music`, `Ambience`, `Gentle Timing`, `Key Hints`, `Text Speed`, and `Reduced
  Motion`) play `"toggle-on"` / `"toggle-off"` + `"light"` haptic. Interactive
  NPC tool micro-events also play `"tool-sparkle"` (Milestone 155: delicate
  3-note sunlit celesta shimmer, `sine` 659 -> 880 -> 1318.5 Hz at `0 / 0.055 /
  0.11 s`, gentle gains `0.055 / 0.05 / 0.045`, zero square waves) + `"light"`
  haptic once per fresh activation in live overworld play via
  `shouldPlayToolEventChime` / `createToolEventChimeSync`
  (`src/shell/feedback.ts`, `src/main.ts`).
- Celebratory minigame audio flourishes (Milestone 152,
  `src/platform/audio-recipes.ts`, re-exported via `src/platform/audio.ts`):
  upgrades three key minigame reward cues into warm multi-segment storybook
  flourishes (gains `<= 0.10`, zero core `SoundCue` changes): `skee-hundred`
  plays a 6-segment boardwalk bullseye bell arpeggio (C5->E5->G5->C6->E6 +
  2637 Hz high harmonic shimmer, 0.46 s); `cook-ding` plays a 5-segment vintage
  microwave bell resonance (1319 Hz, 2637 Hz, 3951 Hz) with a warm two-note
  golden chime (1047 -> 1568 Hz, 0.42 s); and `tickets-won` plays a 6-segment
  ascending ticket/coin twinkle cascade (784 -> 880 -> 1047 -> 1175 -> 1568 Hz +
  3136 Hz sparkle overtone, 0.40 s).
- Bespoke Taco Truck Kitchen foley & battle-faint lullaby (Milestone 165,
  `src/platform/audio-recipes.ts`, re-exported via `src/platform/audio.ts`):
  `taco-top` plays a cheerful marimba topping pop (`587.33 -> 783.99 Hz`
  triangle/sine pluck + whisper crisp crunch burst at `lowpass: 3200`, `0.09 s`);
  `taco-oops` plays a soft playful wooden klunk (`340 -> 235 Hz` triangle bend +
  low woody body, `0.11 s`, peak gain `0.055`); `taco-order` pairs a crisp
  vintage kitchen service bell (`1568 Hz` + `3136 Hz` sine resonance) with a
  3-note fiesta bell trill (`783.99 -> 987.77 -> 1174.66 Hz`, `0.36 s`); and
  `battle-faint` plays a tender descending music-box lullaby (`659.25 -> 587.33
  -> 523.25 -> 440 Hz`, warm sine + triangle blend, `0.50 s`, gains `<= 0.065`);
  and `battle-recover` (Milestone 172) plays a warm ascending leaf-breath triad
  (`523.25 -> 659.25 -> 783.99 -> 1046.5 Hz` sine + soft triangle shimmer,
  `0.36 s`, gains `<= 0.08`).
## 4. Presentation (locked)
- Logical view: 720 units tall. Width = 720 x screen aspect, clamped to
  960..1600 (4:3 to 20:9). Letterbox outside that range.
- Canvas backing resolution: devicePixelRatio, capped at 2. The canvas CSS size
  always equals the viewport (Pixi `autoDensity`); an e2e test at
  deviceScaleFactor 3 guards this, because iPhones report a ratio of 3.
- Dev and harness builds draw a `tick N · x,y` readout in the top-left (centred
  at the top edge during battles so it stays clear of the energy sticker) so
  screenshots describe state. Production builds draw no debug text.
- Painted art, not pixel art: linear filtering with mipmaps. Runtime asset URLs
  are document-relative (`assets/...`), which works under Vite sub-paths and
  Capacitor's `capacitor://localhost` scheme.
- Source art is authored at 2x logical units (1 unit = 2 source pixels).
- The camera follows the player with a small dead zone, clamps to area bounds,
  and snaps to whole device pixels. `smoothFollowCamera` (`src/render/camera.ts`)
  delegates straight to `followCamera` when `snap` is true (area load, reset,
  `harness`, or paused harness stepping); during live running play (`snap`
  false), it applies a subtle facing look-ahead (`±22u` x / `±14u` y) through
  `followCamera` and smoothly damps toward it (`0.14` per frame, snapping within
  `0.15u`), clamped cleanly to area bounds. Presentation-only `CameraDirector`
  (`src/render/camera.ts`, Milestone 181 / Track E1, Pixi-free, hash-safe;
  Ink directives, dialogue framing, zoom/bounds clamping, trauma shake, and
  depth parallax extracted cleanly into Pixi-free
  `src/render/camera-directives.ts` and re-exported identically from
  `src/render/camera.ts` in Milestone 213 / Track E19H) wraps
  `smoothFollowCamera` with:
  - Dialogue partner midpoint framing (`resolveDialogueFocus`, 55/45 player-to-partner
    weighting with `+44u` downward camera focus clearance so conversing sprites sit
    cleanly above the bottom dialogue card, max `220u` pull clamp, supporting
    `dialogue.partnerPoint`, visible NPCs, calm critters, area interactables/glows,
    and narration fallback) paired with smooth subtle conversation zoom
    (`DIALOGUE_ZOOM = 1.07`, damped via `CAMERA_ZOOM_DAMP = 0.12`, safely clamped
    by `clampZoomToArea` and `clampCameraToArea` so margins never expose black bars).
  - Optional Ink camera directive tags (`# cam: x,y`, `# zoom: 1.12`, `# shake: 0.5`)
    extracted purely from serialized `state.ink` JSON via `extractInkCurrentTags`
    and parsed by `parseCameraTags` (zero `inkjs` dependency in render and zero
    `src/core` mutations).
  - Deterministic quadratic trauma screen-shake (`createCameraTraumaState`,
    `addCameraTrauma`, `stepCameraTrauma`, `detectTraumaImpulse`; max `±7u` x /
    `±5u` y, `TRAUMA_DECAY_PER_TICK = 0.038`) triggered on chaos battle entry,
    chaos bursts, lasso snaps, heavy `GREAT!` / `Together!` impacts, and impact
    dialogue beats, strictly clamped to `{ x: 0, y: 0 }` when
    `isReducedMotionActive()` is true, when `paused` in harness mode, or in
    `harness`.
  - Subtle bounded foreground/ambient depth parallax (`computeParallaxOffset`:
    `atmosphere.over` at `0.04` / max `18u` outdoors, `0.015` / max `6u` indoors;
    `ambientLayer` at `0.025` / max `12u` outdoors), strictly `{ x: 0, y: 0 }`
    when paused, under Reduced Motion, or in `harness`.
  - `worldToScreen` and `screenToWorld` accept an optional `zoom = 1` factor for
    round-trip screen/world coordinate accuracy during live dialogue zoom.
  - Under `paused === true` with no explicit Ink camera directive, `CameraDirector`
    snaps bit-for-bit to `followCamera` at `zoom = 1` to preserve exact paused
    harness visual baselines.
- Depth: the area ground layer is always at the back; characters y-sort by
  their feet, and props sort against them column by column by the front edge
  of their footprints (section 6.2).
- Procedural watercolor VFX kit (`src/render/vfx-textures.ts` composing the eight
  comic-bubble emote builders from `src/render/emote-textures.ts` and re-exporting
  `EMOTE_TEXTURE_KEYS` / `EmoteTextureKey` in Milestone 220 / Track E19L, plus the thirteen
  keepsake builders from `src/render/keepsake-textures.ts`,
  `src/render/keepsake-textures-valley.ts` (extracted in Milestone 225 / Track E19O so every
  `.ts` file across `src/render/` and `src/ui/` stays cleanly under `700` lines), and
  `src/render/keepsake-textures-expansion.ts` and re-exporting
  `KeepsakeTextureKey`, Milestones 72–73,
  84, 88, 93, 95–96, 98, 114, 164, 219, 224): thirty-four small cached offscreen-canvas Pixi
  textures (`contactShadow`, `softGlow`, `sparkle`, `starGemCharm`, `petal`,
  `waterGlint`, `mistWisp`, `sunbeam`, `sunburst`, `paperGrain`, `puff`, `heart`,
  `energyRing`, eight hand-inked 48x48 comic emote bubbles `emoteQuestion`,
  `emoteExclaim`, `emoteNote`, `emoteZzz`, `emoteHeart`, `emoteSparkle`,
  `emoteWave`, and `emoteWorry`, plus thirteen hand-inked 48x48 quest keepsake
  tokens `keepsakeCrystal`, `keepsakePin`, `keepsakeGeode`, `keepsakeFeather`,
  `keepsakeTaco`, `keepsakeWreath`, `keepsakeCompass`, `keepsakeClover`,
  `keepsakeWhistle`, `keepsakeSketch`, `keepsakeAurora`, `keepsakeShell`, and
  `keepsakeRibbon`, plus two hand-inked 80x80 boss-room treasure chest textures
  `bossChestClosed` and `bossChestOpen` from `src/render/boss-chest-textures.ts`,
  mounted Y-sorted in `depthLayer` with emissive halos/beacons via
  `BossChestRenderer` in `src/render/boss-chest.ts` and pure zero-Pixi
  `evaluateBossChests` in `src/render/boss-chest-math.ts` — rendering boss
  keepsake chests in `cavern-heart`, `mill-loft`, and `grotto-heart` as
  `sealed` with soft lavender shimmer before the boss is calmed, `ready` with a
  pulsing warm-gold halo, sunburst rays, and bobbing star beacon visible without
  the lantern once calmed, and `opened` resting calmly once collected, while
  respecting `reducedMotion`), rendered with warm plum-brown shadows (`#52455F`), warm
  `#47321F` ink outlines, pastel washes, gouache puffs, and seamless cold-press
  paper tooth. In non-harness areas, a `shadowLayer` sits directly above `ground`
  and below `depth` (with a pooled `footstepLayer` above it) to ground Fae, party
  members, visible NPCs (hover shadows under the four fairies, skipping the
  painted `bus-stop`, soft indoor `0.24` alpha across all 25 indoor rooms in
  `INDOOR_AREAS` including `cafe`, `market`, `parlor`, `sue-cottage`,
  `jordan-cabin`, `milo-house`, `rosie-cottage`, and the 7 expansion indoor
  chambers `school-basement`, `greenhouse`, `mill-gearhouse`, `mill-loft`,
  `cavern-mirrors`, `cavern-resonance`, and `cavern-heart` (Milestone 351 /
  Track E19CC; leaving `cavern` untouched for visual baseline parity) vs `0.30`
  outdoors, and `52 px` adult contact shadows / `132 px`
  adult emote head clearance across all 15 adult townspeople in `ADULT_NPCS`:
  `mom`, `dad`, `teacher`, `nurse`, `coach`, `music-teacher`, `fern`, `chef`,
  `barnaby`, `bree`, `buster`, `bay-keeper`, `pass-keeper`, `pippin`, and
  `penny`, Milestone 123), and
  overworld critters (scaling slightly as characters
  bounce or hover); a deterministic `BiomeAtmosphere` (`src/render/atmosphere.ts`,
  with pure stateless zero-Pixi particle recipes modularized across
  `src/render/atmosphere-shared.ts`,
  `src/render/atmosphere-outdoor.ts`,
  `src/render/atmosphere-biomes.ts` (`pass`, `summit`, `mist`, `enchanted`, and
  `cavern` wilds biome recipes re-exported identically through
  `atmosphere-outdoor.ts`, Milestone 218 / Track E19K),
  `src/render/atmosphere-indoor.ts`, `src/render/atmosphere-rooms.ts`
  (`sue-cottage`, `jordan-cabin`, `milo-house`, `rosie-cottage`, and
  `INDOOR_SUNLIT` room recipes re-exported identically through
  `atmosphere-indoor.ts`, Milestone 232 / Track E19S), and the `< 120`-line
  dispatcher barrel
  `src/render/atmosphere-recipes.ts`, re-exported from `atmosphere.ts`,
  Milestones 118 and 136; zero `Math.random()`) adds per-biome water glints, lamp pools, drifting
  petals/pollen, snow and lodge chimney smoke, sunbeams, lavender mist, fairy
  aura halos, hearth glow, arcade neon blooms, blooming clubhouse planter-deck
  pollen sparkles (while `garden_sprouted` or `garden_ripe`), Milestone 108
  story-reactive world atmosphere accents (`cafeCinnamonSteam` in `cafe` when
  `spice_returned` and (`buster_reward` or `taco-chef` calmed): 6 warm amber
  `#FFE2A8` rising cinnamon wisps and sparkles over Chef Bea's counter;
  `plazaStarGlow` in `plaza` when `buster_reward`: 8 pastel-gold `#FFE89A` and
  sky-blue `#B8E8FF` fountain mist sparkles; `passHearthWisps` in `pass` when
  `sanctuary_gift`: 6 cream-gold `#FFF5DF` chimney smoke curls above Mrs.
  Flurry's Ski Lodge roof; plus Milestone 159 bounded accents via
  `addBoundedSparkles`: `marketOrchardGlow` in `market` when
  `market_note_read` and `sunberry_harvests > 0`: 5 golden-honey `#FFE399` /
  `#FFD2A6` sparkles over the produce bins; `parlorSundaeSparkle` in `parlor`
  when `parlor_note_read` and `buster_reward`: 5 berry/mint `#FFB8D2` /
  `#AEEBD8` sparkles above the gelato case; `cavernChimeShimmer` in `cavern`
  when `cavern_chime_rung` and `buster_reward`: 6 additive prismatic `#9AE8FF`
  / `#D8B8FF` / `#FFE89E` sparkles over the cavern waters; `musicRoomHarmony`
  in `music` when `has_flute` and `buster_reward`: 5 golden-lavender `#FFE29A`
  / `#D6C2FF` acoustic sparkles above the piano and chimes; and
  `artRoomPaletteGlow` in `art-room` when `art_open` and `buster_reward`: 5
  pastel watercolor `#FFA8C5` / `#FFE082` / `#9CE3B4` / `#9AD4FF` sparkles
  under the studio skylight; plus Milestone 161 `sanctuaryFestival` in
  `sanctuary` when `milo_revealed`: 14 sunlit pastel clover-petal and
  golden-star sparkles drifting gently across the picnic meadow; all biomes
  and story-reactive accents respect
  `reducedMotion` by holding positions and pulses steady across ticks,
  Milestones 119 and 159), plus **Dynamic Cozy Weather & Watercolor Sky Effects**
  (Elevation Track E17, Milestone 183, Owner-Unlocked §13): pure zero-DOM core
  engine `src/core/weather.ts` (`weatherBiomeForArea` across all 36 playable
  areas into `town`, `woods`, `coast`, `alpine`, `enchanted`, and sheltered
  `indoor`; `weatherForArea` deterministic `WEATHER_CYCLE_TICKS = 3600` biome
  schedules under `"auto"` plus explicit `COZY_WEATHER_MODES`; `weatherEffects`
  fish bite charm, garden dew bonus, and pastel sky notes), pure zero-Pixi
  particle & 5-band pastel rainbow evaluator `src/render/weather-particles.ts`
  (`RAINBOW_ARC_TINTS`, `evaluateWeatherParticles`: 0 particles for `"clear"`,
  42 for `"sunshower"` including 16 rain streaks, 6 ground ripples, and 20
  emissive 5-band watercolor rainbow arc lobes, 20 `"snow-flurry"` puff/sparkle
  crystals, 14 `"breeze-petals"`, and 14 emissive `"twilight-fireflies"`, all
  honoring `reducedMotion` with `rotation: 0` and tick-invariant positions),
  and resilient preference store `src/platform/weather-prefs.ts`
  (`"cloverhollow-weather"`, default `"clear"`, reflecting `data-weather` on
  `<html>` while `GameView` merges outdoor weather into `BiomeAtmosphere` and
  reflects `data-active-weather`, keeping interiors sheltered and `"clear"` with
  zero baseline drift). In Milestone 260 (Elevation Track E22), the pure core
  bridge `src/core/weather-effects.ts` (`fishWeatherBonus`,
  `fishBiteTicksWithWeather`, `effectiveFishCatchWeight`,
  `gardenDewBonusForWeather`, `battleWeatherResonance`, `critterWeatherHint`),
  threaded through `StepOptions.weatherMode` (`src/core/sim.ts`, defaulting to
  `"clear"` for bit-identical replays) and `getCozyWeatherMode()` in
  `src/main.ts`, makes every advertised weather effect mechanically real:
  outdoor fishing (`src/core/fish.ts`, `src/core/arcade.ts`) gains extra bite
  grace ticks (`+2..+7`), wider reeling `zoneHalf` (`+0.01..+0.03`), and
  elevated rare/weather-signature fish pull weights (Rainbow Koi & Golden
  Starfish Crown in Sunshower, Moonlight Jelly & Starfish in Twilight
  Fireflies, Koi & Shell in Blossom Breeze, Shell & Jelly in Snow Flurry);
  Clubhouse Garden (`src/core/garden.ts`, `src/core/sim.ts`, `src/core/battle.ts`,
  `src/ui/workbench-panels.ts`) applies real `+1 Garden Dew` on calm ticks,
  `waterBed` watering (`+2 Dew`), and Ink `on_calm` strawberries during
  Sunshowers; and calm-down battles (`src/core/battle-view.ts`,
  `src/core/battle-assists.ts` (slimmed to `< 400` lines in Milestone 314 /
  Track E19BG by extracting pure zero-cycle `src/core/battle-items.ts` for
  battle treats, snacks, Recover, and Ally Target stepping with identical
  re-exports), `src/core/journal.ts`,
  `src/ui/journal-field-note-data.ts`) add `+2` Calm on matching feeling /
  biome weather resonance plus a concise Field Guide `weatherHint` (zero effect
  on `"clear"` or indoors). Alongside this, an `emissive`
  `emissiveLayer` (boosted smoothly
  during lantern dusk for cavern crystals/lanterns, enchanted fairies, plaza lamp
  arches, lodge hearth, and café counter glows, plus cool subterranean edge
  framing and crossing shimmer rings in `cavern`); **Live Watercolor
  Chaos-to-Paint Area Restoration** (`src/render/restoration-math.ts`,
  composing and re-exporting the pure Pixi-free, DOM-free 9-zone decal catalog
  from `src/render/restoration-zones.ts`, Milestone 220 / Track E19L, alongside
  `src/render/restoration.ts`, wired into `GameView` in `src/render/view.ts`,
  Milestone 179 / Track E13, Art Wave C1): fulfills §1.3 across all 9 signature
  regions (`plaza`, `park`, `bay`, `pass`, `woods`, `school`, `hills`, `cavern`,
  `enchanted`) strictly from existing `state.critters` / `state.calms` /
  `state.stickers` / `state.ink` facts (100% presentation-only, zero `src/core`
  changes, Save `v10`, bit-identical sim hashes). Uses a single lean `1024x512`
  alpha-WebP decal atlas (`public/assets/restoration/restoration.{webp,json}`,
  `205.2 KB`, 4 chaos patches `chaos_{scribble_loop,scribble_zigzag,crumple_patch,fizzy_doodle}`
  drawn with `"multiply"` blend at toned-down `0.48..0.58` alpha and 4 bloom accents
  `bloom_{wildflowers,clover_tuft,meadow_sprig,sunbeam_dew}` with additive sunbeam
  dew at `0.52..0.64` alpha, sized at `0.29..0.34` ground scale across all 9 zones;
  `art/recipes/restoration-decals.json`) mounted on
  `restoration.groundLayer` directly above `next.ground` and below `shadowLayer`
  (leaving `AreaView.ground` and blurred battle backdrops untouched) at
  walkable, prop-silhouette-clear coordinates (`school` uses sunlit dew flourishes
  only on indoor tiles; `park` places all blooms strictly on open meadow grass).
  When a zone transitions from chaotic to calmed during live overworld play
  (deferred while battle/arcade hides the overworld), a 90-frame **Watercolor
  Wash-Bloom Wipe** (`calmPulse` `0 -> 1`, `RESTORATION_PULSE_TICKS = 90`) sweeps
  an organic scalloped 3-band pastel wash ring and 32 drifting watercolor
  petals/sparkles outward from the area's chaos anchor on `restoration.fxLayer`,
  radially peeling chaos patches away and unfurling restored blooms; Reduced
  Motion (`isReducedMotionActive()`), paused harness mode, fresh arrival, area
  switches, and harness resets snap instantaneously to settled state with zero
  wipe ring or drift; a pooled `emoteLayer` sits
  above `depth` and below `paperGrain`; and `PaperGrainOverlay`
  (`src/render/paper-grain.ts`, Milestone 181 / Track E1) generates a deterministic
  seamless 256x256 multi-octave cold-press cotton-rag watercolor paper texture
  once (`generateColdPressPaperGrainPixels`) and blends it across the Pixi stage
  (`multiply`, `PAPER_GRAIN_LIVE_ALPHA = 0.05` across both overworld and battle
  stages in live play, with world-anchored `tilePosition` in overworld, paired
  with a matching subtle CSS unity hook `--cloverhollow-paper-grain` /
  `data-paper-grain="live"` over sticker UI cards; under `paused` harness mode,
  it preserves the exact world-anchored `sceneSprite` at `alpha = 0.035` and
  `data-paper-grain="paused"` for baseline fidelity; hidden in `harness`).
  Door fades use cubic smoothstep easing (`fadeAlpha`) paired with a subtle
  viewport-centered page-turn zoom (`transitionZoom` in `src/render/fade.ts`:
  `1.00 -> 1.022` on `"out"`, `0.972 -> 1.00` on `"in"`, strictly clipped inside
  `viewportMask` and `1` outside transitions or in `harness`) and a whisper-soft
  paper-rustle noise tail in the `"door"` sound recipe (`src/platform/audio.ts`).
  During live fast-travel rides (Star-Line Bus between `plaza`, `bay`, and
  `pass`; Bay Rowboat between `bay` and `island`; and Alpine Ski Lift between
  `pass` and `summit`), presentation-only **Illustrated Storybook Travel
  Vignettes** (`src/render/travel-vignette.ts`, `vignetteEnvelope` in
  `src/render/fade.ts`, `src/ui/travel-overlay.ts` /
  `src/ui/travel-overlay.css`, and `src/shell/area-loader.ts`, Milestone 176 /
  Track E14, Art Wave C2) present one of 5 compact `800x450` hand-painted
  watercolor WebP diorama cards (`public/assets/travel/{bus-hills,bus-coast,
  bus-pass,boat-island,lift-summit}.webp`, 42–65 KB each, `art/recipes/travel-vignettes.json`)
  inside a framed die-cut cream postcard (`z-index: 65`, `data-travel-vignette="open"`,
  hiding gameplay HUD/touch chrome plus `.qa-touch-trigger`, `.npc-chatter`, and
  `.ribbon-toast` as of Milestone 213 / Track E19H) for `1680 ms` (`200 ms` fade-in, `220 ms`
  fade-out) with a `"Next stop: <Destination>!"` header, bespoke departure foley via
  `travelEffectForMode(mode)` (`"travel-bus"` / `"travel-boat"` / `"travel-lift"`, Milestone 232,
  strictly skipped on paused instant bypass), optional live Cozy Weather continuity
  (`TravelOverlayView.weather`, Milestone 232: strictly hidden on `"clear"`/`undefined` for zero
  baseline drift; on active outdoor skies mounts `.travel-weather-fx` watercolor wash/accents
  frozen under Reduced Motion and an upper-right `.travel-weather-pill` with zero-`<text>`
  `minigameWeatherIcon` + `weatherLabel(weather)` resolved via
  `weatherForArea(state.area, state.tick, getCozyWeatherMode()).kind`), a bottom-left
  **Travelling Party Watercolor Portrait Parade** (`.travel-party-strip`, `role="img"`,
  `aria-label={formatTravelPartyLabel(castIds)}`, Milestone 325: `travelPartyCastIds(view.partyIds)`
  projects `state.party` into canonical `["fae", "maddie", "sue", "jordan"]` order, always leading
  with Fae and filtering out non-portrait flute friends, rendered via `createPortraitMedallionStack`
  with `"happy"` circular watercolor bust medallions at `30 px` desktop / `24 px` phone under
  `@media (max-height: 500px)` inside a warm cream halo pill cached by `partyKey` with zero DOM
  thrashing across 60 Hz animation frames), `aria-live="polite"` + `aria-atomic="true"` route
  caption announcements, and an animated origin-to-destination W3C ARIA 1.2 progressbar track
  (`.travel-track`, Milestone 444: `role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax="100"`,
  live numeric `aria-valuenow`, and `aria-label="Travel progress from <origin> to <destination>"`,
  with decorative inner track line/fill/marker marked `aria-hidden="true"`) while the target area
  warms in parallel behind the paper fade.
  Tapping/clicking the overlay, pressing unmodified Confirm/Cancel (`Z`, `Space`,
  `Enter`, `X`, `B`, `Backspace`, or `Escape`; OS `Ctrl`/`Meta`/`Alt` combos
  ignored on non-`Escape` keys in Milestone 377 / Track E19CT; held unmodified repeating `Backspace`
  absorbed cleanly via `isTravelRepeatAbsorbKey` in Milestone 444 so it never triggers browser Back), or pressing a fresh Gamepad A/B edge skips the scenic hold
  immediately (swallowing confirm/cancel so arrival never re-triggers the travel
  interactable and playing `"card-close"` while still awaiting any in-flight
  `setArea`), and `travelSkipButtonLabel` (`src/ui/travel-overlay.ts`, Milestone
  201 / Track E19C) adapts the skip pill cleanly across touch (`"Skip"`),
  gamepad (`"Skip · A"`), and keyboard (`"Skip · Z"`). Paused harness synthetic
  stepping (`harnessStepping` / `paused`),
  Reduced Motion (`isReducedMotionActive()`), walking doors, same-area hops, and
  dark battle-rest fades bypass vignettes instantaneously with zero added delay,
  preserving 100% deterministic `src/core` hashes and Save `v10` compatibility.
- Story-driven time-of-day lighting arc (`src/render/time-of-day.ts`, Milestone
  90): pure presentation-only `storyTimeOfDay(world, state)` computes a subtle
  `TimeOfDayGrade` (`morning`, `day`, `golden-hour`, `enchanted-twilight`,
  `golden-meadow`, or `sunrise`), rendered inside `viewport` (strictly clipped
  by `viewportMask`, mounted right after `scene` and before `lanternLayer`) as a
  cached viewport tint plus a soft diagonal top-left additive sun wash
  (`vfx.softGlow`). It always stays neutral (`day`, zero alpha) on `harness`,
  during battles or arcade close-ups, and while the lantern is on. `sunrise`
  warms the Morning Wake-Up finale (`state.finale !== null`);
  `enchanted-twilight` washes `mist`, `root-entry`, `canopy-bridges`,
  `starlight-nexus`, and fizzy `enchanted`; `golden-meadow`
  warms calmed `enchanted` (`forest_fizzy === false`) and post-finale
  `sanctuary` (`milo_revealed === true`); `golden-hour` bathes outdoor
  adventure areas (`plaza`, `park`, `playground`, `lane`, `crossing`, `boardwalk`, `bay`,
  `island`, `pass`, `summit`, `trail`, `woods`, `hills`,
  `sanctuary`, `field`, plus PR `#76`/`#77` sunlit expansion outdoors
  `mill-yard`, `hot-springs`, and `ancient-hollow`, Milestone 352 / Track E19CC)
  once `has_lantern` is set; and `morning` washes `bedroom` and
  `kitchen` before any sticker is earned and before `has_lantern`.
- Photo / Showcase mode (Milestone 90), Postcard Camera (Milestone 107),
  Gamepad Parity (Milestone 114), Touch Camera Controls (Milestone 118),
  Desktop Click-to-Snap / Right-Click-to-Exit (Milestone 151), Touch Journal
  Photo Mode Launcher (Milestone 154), & Mobile Web Share Delivery + Accessible
  Photo Toast (Milestone 160):
  pressing `P` (`KeyP`), gamepad Select (standard button 8), or tapping the
  touch-only `Photo Mode` button (`.journal-photo-btn`) inside Journal
  `OPTIONS`'s `CONTROLS` card (shown strictly under `:root[data-touch="on"]`
  when `canPhotoFromJournal` is true in the free overworld, closing the Journal
  and entering Photo Mode with zero keyboard input) while exploring the free
  overworld (ignored inside inputs, on title, dialogue, battle, arcade,
  transition, finale, loading, or QA overlays, and ignored on `P`/Select while
  the Journal is open) toggles
  `data-photo="on"` on the root, hiding `.sticker-prompt`, `.touch-controls`,
  `.hud-hints`, `.area-banner`, `.qa-badge`, `.notice-marks`, `.overworld-vitals`,
  `.overworld-heal-toast`, and the dev debug
  readout (`view.setPhotoMode`) for unobstructed storybook views. Photo Mode
  lifecycle, shutter flash, photo toast, framing grid, weather cycler, touch
  control bar, pinned-postcard toggle feedback, and postcard capture are
  encapsulated in `createPhotoModeController` (`src/shell/photo-flow.ts`,
  slimming `src/main.ts` to `< 830` lines, Milestone 302 / Track E19AZ). On touch devices
  (`:root[data-touch="on"][data-photo="on"]`), `createPhotoTouchBar`
  (`src/ui/postcard.ts`, styled in `src/ui/sticker.css` and
  `src/ui/touch-controls.css`) displays `.photo-touch-bar`
  (`role="group"`, `aria-label="Photo mode controls"`) in the bottom-right safe
  area with up to five 44×44 px warm cream (`#fbf6e8`) circular `#47321f`-inked
  buttons: `.photo-touch-frame` (`title="Cycle Postcard Stationery Frame"`,
  `data-frame="classic"|"meadow"|"starlight"|"seaside"`, live-synced
  `aria-label="Postcard frame: <Label> — tap to switch"` via
  `subscribePostcardFrame`, shared exported `photoFrameIcon()` framed-postcard
  + corner-star inline SVG with zero `<text>` nodes in `src/ui/photo-icons.ts`
  re-exported via `src/ui/postcard.ts`, active swatch tinting for `meadow`,
  `starlight` midnight-indigo/gold, and `seaside`, calling `onCycleFrame` or
  `stepPostcardFrame(1)`, Milestone 264), `.photo-touch-grid` (`aria-label="Toggle framing grid"`,
  `aria-pressed`, `.is-on` warm-gold active highlight, shared exported
  `gridIcon()` 3×3 viewfinder inline SVG with zero `<text>` nodes, wired via
  `onGrid` and synced via `setGridActive` on toggle and Photo Mode exit,
  Milestone 249 / Track E19AA), `.photo-touch-weather` (`data-weather="<mode>"`, live-synced
  `aria-label="Cozy weather: <Label> — tap to switch"` via `subscribeCozyWeather` &
  `weatherModeLabel`, Milestone 460 / Track E19ER, upgrading the initial Milestone 218 / Track
  E17 static label, `title="Cycle sky"`, shared exported `weatherSkyIcon()` inline SVG with zero
  `<text>` nodes, placed neatly left of `.photo-touch-snap` and hidden cleanly via
  `setCanWeather(false)` in sheltered indoor rooms), `.photo-touch-snap` (`aria-label="Snap postcard"`, shared exported
  `cameraIcon()` inline SVG with zero `<text>` nodes), and `.photo-touch-close`
  (`aria-label="Exit photo mode"`,
  `×`), completely hidden on desktop and outside Photo Mode and excluded from Pixi
  `extract.canvas` captures. While Photo Mode is active, pressing `W` /
  `Shift+W` (`KeyW`, mapped to `"weather"` by pure `photoKeyAction` in
  `src/shell/overlay-gates.ts` strictly while `photoMode === true` so
  overworld WASD movement is never affected), pressing unmodified `[` / `]`
  (`BracketLeft` / `BracketRight`, stepping `-1` / `+1` in
  `src/shell/input-shortcuts.ts`, Milestone 357 / Track E19CF), pressing gamepad `LB`/`RB`
  (buttons 4/5 in `pollGamepad`, returning cleanly without stepping Journal
  tabs), or tapping `.photo-touch-weather` steps outdoor areas backward (`-1`)
  or forward (`+1`) through `PHOTO_WEATHER_CYCLE` (`clear <-> sunshower <->
  breeze-petals <-> snow-flurry <-> twilight-fireflies`, mapping `"auto"` to
  `"sunshower"` on `+1` and `"twilight-fireflies"` on `-1`) via pure
  `stepPhotoWeatherMode` (`src/core/weather.ts`, with `nextPhotoWeatherMode`
  delegating to `stepPhotoWeatherMode(current, 1)`), plays `"toggle-on"` /
  `"toggle-off"` foley, announces `"Sky · <Label>"` in `.photo-toast` (or
  `"Indoors · Sheltered & Cozy"` in sheltered indoor rooms), and immediately
  updates the live canvas, soundscape, and next snapped postcard (Milestones
  218, 220 & 356). While Photo Mode is active, pressing `G` (`KeyG`,
  mapped to `"grid"` by pure `photoKeyAction` in `src/shell/overlay-gates.ts`),
  pressing gamepad `X` (standard button 2 via `gamepadPhotoButtons().grid` and
  `GamepadInput.consumePhotoAction() === "grid"`), or tapping `.photo-touch-grid`
  (dispatched via `createPhotoGridToggler` in `src/shell/photo-actions.ts`,
  re-exported identically from `src/shell/shell-bindings.ts`)
  toggles an opt-in non-interactive photographer's **Rule-of-Thirds Viewfinder
  Grid & Corner Brackets** (`.photo-grid-overlay`, `src/ui/photo-grid.{ts,css}`,
  strictly hidden by default and hidden automatically when
  `:root[data-photo="off"]` or exiting Photo Mode, excluded from Pixi WebGL
  postcard captures), playing `"toggle-on"` / `"toggle-off"` foley + light
  haptic and displaying `"Framing grid · On"` / `"Framing grid · Off"` in
  `.photo-toast` (Milestones 243 & 249 / Track E19AA). While Photo Mode is
  active, pressing `Escape` or unmodified `KeyB`/`Backspace` (all mapped to
  `"exit"` by pure `photoKeyAction` in `src/shell/overlay-gates.ts`, Milestone
  357 / Track E19CF & Milestone 392 / Track E19DC, with `Ctrl`/`Meta`/`Alt`
  chords ignored for every non-`Escape` shortcut in
  `src/shell/input-shortcuts.ts`) exits Photo Mode cleanly;
  pressing unmodified `Digit1`–`Digit4` (`modalDigitIndex` in
  `src/shell/input-shortcuts.ts`, Milestone 357 / Track E19CF) jumps straight to
  `POSTCARD_FRAME_IDS[0..3]` (`classic`, `meadow`, `starlight`, `seaside`) via
  `setPostcardFrame` (or optional `onSelectPhotoFrame`) with choice-move foley
  and live `.photo-toast` announcement; and pressing `F` / `Shift+F` (`KeyF`,
  mapped to `"frame"` by pure
  `photoKeyAction` in `src/shell/overlay-gates.ts` strictly inside Photo Mode),
  pressing gamepad `Y` (standard button 3 via `gamepadPhotoFramePressed` and
  `GamepadInput.consumePhotoAction() === "frame"` in `src/platform/gamepad.ts`
  and `src/shell/input-shortcuts.ts`, swallowing `"menu"` and clearing taps so
  Journal never opens while keeping `Y` intact for Journal outside Photo Mode),
  or tapping `.photo-touch-frame`
  steps forward (`+1`) or backward (`-1`) through 4 hand-inked **Storybook
  Postcard Stationery Frames** persisted in
  `localStorage["cloverhollow-postcard-frame"]` (`POSTCARD_FRAME_KEY`, default
  `"classic"`, `src/platform/postcard-frames.ts` re-exported via
  `src/platform/postcard-album.ts`): `"classic"` (**Classic Cream**, `#fbf6e8`
  paper / `#d6c3a1` accent / `#47321f` ink, byte-identical to existing
  baselines), `"meadow"` (**Clover Meadow**, `#edf6e3` sage paper, dashed
  stitched `#7cb87a` inner border, upper-corner 3-leaf clover sprigs, `#354a34`
  ink), `"starlight"` (**Starlight Night**, `#2c2e54` midnight indigo, double
  `#f5d87e` gold border, 4-corner twinkling golden stars, `#fff8e4` warm-cream
  caption & gilded clover/weather medallions), and `"seaside"` (**Seaside
  Shell**, `#e6f5fa` coastal aqua paper, `#e89886` coral inner rule & corner
  scallop shells, `#324c5c` ink), playing choice-move foley and announcing
  `"Frame · <Label>"` in `.photo-toast` (never firing over the Journal); both
  Photo Mode snaps and Commemorative Ending Credits keepsake postcards compose
  with the active frame via `composePostcardFrame` / `createPostcardAlbumCopy`
  (`src/ui/postcard-canvas.ts` & `src/ui/postcard-frame-paint.ts`), and the
  Postcard Album grid mounts a 4-swatch `.journal-frame-bar` Stationery Picker
  (`src/ui/postcard-frame-bar.{ts,css}`, hidden in Lightbox mode, `>= 44 px`
  touch parity, Reduced Motion & iOS tap hygiene, Milestone 258; unmodified
  `[`/`]` / `BracketLeft`/`BracketRight` inside the Postcard Album cycles the
  active Stationery Frame via `stepPostcardFrame`, fires action foley, and
  focuses the newly active frame pill in grid mode, paired with
  `aria-atomic="true"` on the count pill, lightbox counter, and status banner
  plus `role="list"` / `role="listitem"` on `.journal-postcards-grid` /
  `.journal-postcard-tile`, Milestone 296 / Track E19AV; smiling Fae's `32 px`
  (`24 px` phone, `src/ui/journal-curator-medallions.css`) circular watercolor
  bust `.journal-postcards-curator` medallion mounts left of the camera SVG
  emblem in `.journal-postcards-title-wrap` with `preloadPortraitMedallions()`
  on open to complete 12-of-12 Journal showcase curator medallions, and
  unmodified `P` / `S` shortcuts in Lightbox mode immediately trigger Pin to
  Room (`lbPin.click()`) and Save PNG (`lbSave.click()`), Milestone 339, while unmodified
  `Backspace` in Lightbox mode returns cleanly to the Postcard Grid without closing the Album,
  Milestone 376 / Track E19CS). Additionally, **Hand-Inked Storybook Postcard Corner Stamps**
  (Milestone 378, `src/platform/postcard-stamps.ts` routed into `ui-overlays`, persisted in
  `localStorage["cloverhollow-postcard-stamp"]` via `POSTCARD_STAMP_KEY`,
  default `"none"` so all existing Photo Mode and postcard visual baselines stay
  100% pixel-identical) let players stamp a tilted perforated postage stamp +
  3 wavy airmail cancellation lines onto the lower-right corner of every
  composed postcard (`drawPostcardCornerStamp` & `postcardStampReserve` in
  `src/ui/postcard-stamp-paint.ts`, wired into `renderPostcardCanvas` in
  `src/ui/postcard-canvas.ts`, flowing automatically into PNG downloads,
  Postcard Scrapbook Album copies, Pinned Bedroom/Clubhouse Wall Postcards, and
  Ending Credits Commemorative Postcards): `"none"` (**No Stamp**), `"clover"`
  (**Clover Seal**, 4-leaf clover + sparkle), `"paw"` (**Maddie Paw**, warm
  apricot paw pad + 4 toe beans), `"star"` (**Star Gem**, radiant golden 5-point
  star), and `"music"` (**Melody Note**, lavender beamed eighth notes). Players
  cycle stamps with `T` / `Shift+T` (`KeyT` -> `"stamp"` in `photoKeyAction`,
  `onCyclePhotoStamp` / `stepPostcardStamp` in `src/shell/input-shortcuts.ts`),
  the `.photo-stamp-chip` pill inside the desktop Photo Mode floating
  `.photo-frame-bar` (`createPhotoStationeryBar` in
  `src/ui/postcard-frame-bar.{ts,css}`, visible strictly on
  `:root[data-photo="on"]:not([data-touch="on"])`, excluded from Pixi WebGL
  captures, paired with 4 `.photo-frame-chip` swatches and `.journal-stamp-btn`
  inside `.journal-frame-bar`), or the `>= 44×44 px` `.photo-touch-stamp` button
  (`photoStampIcon()` zero-`<text>` SVG in `src/ui/photo-icons.ts`, tinted per
  stamp in `src/ui/touch-controls.css`) inside `.photo-touch-bar`, playing
  `"sticker-peel"` foley + `lightHaptic()` and announcing `"Stamp: None"` or
  `"Stamp: <Label>"` in `.photo-toast`. Whenever Photo Mode is active with any
  non-`"none"` corner stamp selected (Milestone 452, `photoStampPreviewVisible`
  & `createPhotoStampPreview` in `src/ui/photo-stamp-preview.{ts,css}` routed
  into `ui-overlays` and wired in `src/shell/photo-flow.ts`), a non-interactive
  live viewfinder badge (`.photo-stamp-preview`, `role="status"`,
  `aria-live="polite"`, `aria-atomic="true"`, `pointer-events: none`, excluded
  from Pixi WebGL captures and strictly hidden on `"none"` or outside Photo
  Mode) renders the real hand-inked perforated stamp + wavy cancellation lines
  onto a HiDPI `168×144` `<canvas>` via `drawPostcardCornerStamp` above a
  matching pastel stamp caption pill in the lower-right viewfinder corner,
  clearing `.photo-frame-bar` on desktop and `.photo-touch-bar` on compact
  touch phones. Paired symmetrically on the viewfinder perimeter and lower-left
  corner whenever Photo Mode is active (Milestone 529, `formatPhotoFrameCaption`
  & `createPhotoFramePreview` in `src/ui/photo-frame-preview.{ts,css}` routed
  into `ui-overlays` and wired in `src/shell/photo-flow.ts`), a non-interactive
  live stationery preview (`.photo-frame-preview`, `pointer-events: none`,
  excluded from Pixi WebGL captures and strictly hidden outside
  `:root[data-photo="on"]`) hugs the screen edge with a delicate double-stitched
  `.photo-frame-preview-matte` border tinted live from `postcardFrameSpec(frame)`'s
  `swatch`, `accent`, and `ink` colors (`classic`, `meadow`, `starlight`,
  `seaside`, leaving 96%+ of the center unobstructed) plus a dainty lower-left
  `.photo-frame-preview-tag` (`role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`, displaying `<Area Name> · <Frame Label>` with its
  circular swatch dot cleanly clear of `.photo-frame-bar`, `.photo-touch-bar`,
  and `.photo-stamp-preview` on both `1280×720` and `874×402` phone touch),
  while every `.journal-frame-btn` / `.photo-frame-chip` in
  `src/ui/postcard-frame-bar.ts` carries a `Select <Label> postcard frame`
  desktop hover tooltip. While Photo
  Mode is active, pressing `Enter`, `Space`, gamepad A (button 0), or
  left-clicking
  the canvas on desktop (via pure `photoModePointerAction` in
  `src/shell/overworld-pointer.ts`, requiring `<= 12 px` drag from `pointerdown`
  and ignoring touch UI or `pointerType === "touch"`) (swallowing
  confirm so it never interacts
  or scrolls) plays `camera-shutter`, triggers a gentle `light` haptic tap and a
  240 ms warm-cream `.photo-shutter-flash` overlay (softened to a subtle 220 ms
  pulse under Reduced Motion, hidden cleanly on exit or reset), extracts the live
  viewport via Pixi `app.renderer.extract.canvas`,
  frames it inside a warm cream watercolor postcard border (`#fbf6e8` margin,
  `#47321f` hand-inked inner rule, four-leaf clover emblem, plus a delicate
  hand-inked miniature postal weather cancel stamp beside the clover whenever
  an active outdoor cozy weather kind is passed to `composePostcardFrame` (2D
  canvas watercolor frame and postal/weather stamp drawing isolated in
  `src/ui/postcard-canvas.ts` and re-exported identically through
  `src/ui/postcard.ts`, Milestone 223 / Track E19N) —
  rainbow + raindrops for `sunshower`, 6-spoke frost crystal for `snow-flurry`,
  sakura petals + wind curl for `breeze-petals`, crescent moon + firefly stars
  for `twilight-fireflies`, Milestone 220 — region + active
  companion subcaption via `formatPostcardCompanions` / `postcardMetadata` /
  `postcardWeatherLabel` in `src/ui/postcard.ts` and `captureAreaPostcard` /
  `deliverAreaPostcard` in `src/shell/feedback.ts`,
  stamping `"with Maddie"`, `"with Maddie & Sue"`, `"with Maddie, Sue & Jordan"`,
  or trimming `> 4` followers to the first 3 plus `"& friends"`, Milestone 136,
  and appending the live cozy weather stamp (`"Rainbow Sunshower"`,
  `"Petal Breeze"`, `"Snow Flurry"`, or `"Twilight Fireflies"`) whenever an
  outdoor weather mode is active while leaving `"clear"` / sheltered indoor
  postcards byte-identical, Milestone 211 / Track E17+E19G,
  and bottom-right `"<Area> · Wilds of Cloverhollow"` stamp),
  and delivers `cloverhollow-postcard-<areaId>.png` via `deliverPostcard`
  (`src/ui/postcard.ts`, Milestone 160): on touch/iOS (`preferShare` active when
  `data-touch="on"`), `dataUrlToPngFile` decodes the PNG into a `File`
  (`image/png`) and opens the native Web Share sheet (`navigator.share` gated by
  `navigator.canShare`, treating `AbortError` as `"cancelled"` without double
  downloading, and falling back to `triggerPostcardDownload` on unsupported or
  non-abort errors); on desktop it downloads immediately. After non-cancelled
  delivery (`"shared"` or `"downloaded"`), `createPhotoToast` renders a gentle
  top-center `.photo-toast` storybook pill (`role="status"`, `aria-live="polite"`,
  `#47321f` ink on `#fbf6e8`, `pointer-events: none`, excluded from Pixi WebGL
  capture, defensively hidden whenever
  `:root:not([data-photo="on"]):not([data-credits="open"]):not([data-journal="open"])`, with full
  `@media (prefers-reduced-motion: reduce)` and `:root[data-reduced-motion="on"]`
  transition/animation suppression) announcing `"Postcard shared · <Area>"` or
  `"Postcard saved · <Area>"` (appending `" · <Weather>"` via
  `postcardWeatherLabel` whenever an active outdoor cozy weather mode is
  present while keeping `undefined` / `"clear"` strings unchanged, Milestone
  216 / Track E19J) via `postcardToastMessage` for `1800 ms` and hiding
  immediately on Photo Mode exit or harness reset. Every snapped Photo Mode
  postcard (and commemorative Ending Credits postcard) also tucks a compact
  JPEG copy (`createPostcardAlbumCopy`, `maxWidth = 640`, quality `0.85`,
  ~35–55 kB) into Fae's quota-safe `localStorage["cloverhollow-postcards"]`
  **Postcard Scrapbook Album** (`src/platform/postcard-album.ts`, FIFO newest-first
  limit `POSTCARD_ALBUM_LIMIT = 6` with automatic oldest-first eviction on
  `QuotaExceededError`), browsable inside Fae's Journal (`FIELD TREASURES`
  header `.journal-postcards-btn` `"📷 Photos"` / `"📷 Photos · N"`,
  `src/ui/journal-postcards.{ts,css}`, Milestone 234) with a 3×2 watercolor
  corkboard grid (2-column compact at `874×402`), inline lightbox preview,
  tactile `.journal-postcard-pin-btn` (`"☆ Pin to Room"` / golden `aria-pressed="true"`
  `"★ Pinned in Room"`, `>= 44 px` on touch) plus warm-gold `.journal-postcard-pinned-tag`
  (`"★ In Room"`) tile badge persisting the pinned postcard ID in
  `localStorage["cloverhollow-pinned-postcard"]` (`PINNED_POSTCARD_KEY`, default `null`,
  auto-cleared on `remove`/`clear`/eviction, Milestone 237),
  1-click `Save PNG` / Web Share delivery, `Remove`, 2D keyboard/gamepad
  navigation (including Lightbox `ArrowDown` / `ArrowUp` / `Home` / `End`
  focus cycling across enabled `← Back to Album`, `Save PNG`, `Remove`, and `×`
  action buttons alongside `ArrowLeft` / `ArrowRight` postcard stepping, and
  `:root[data-touch="on"]` Apple HIG / WCAG 2.5.5 `>= 44 px` height on all five
  Lightbox buttons plus `>= 44 px` width on `‹`/`›` even at `@media
  (max-height: 500px)` phone landscape with zero overflow or clipping, Milestone
  238 / Track E19W), a compact dynamic filter bar + live capacity progress meter
  (`.journal-postcards-toolbar` in `src/ui/journal-postcards-filters.{ts,css}`,
  Milestone 426 — strictly hidden when the album is empty or in Lightbox mode,
  resetting to `"all"` on `open()` / `clear()` and auto-recovering via
  `resolveActivePostcardFilter` if a pinned/area postcard is unpinned or removed:
  left `role="group"` `.journal-postcards-filters` rendering `aria-pressed`
  pills for `All · N`, `★ In Room · 1` when pinned, and each distinct
  photographed Cloverhollow location when `>= 2` areas exist with seamless
  filtered grid & Lightbox stepping and `>= 44 px` touch pills under
  `:root[data-touch="on"]`, paired on the right with a `role="progressbar"`
  `.journal-postcards-meter` displaying `0..POSTCARD_ALBUM_LIMIT` emerald-to-gold
  capacity fill shifting warm gold `.is-full` when full; in Grid mode, unmodified
  non-repeating `F` / `Shift+F` cycles active filter chips forward/backward,
  `ArrowLeft`/`ArrowRight`/`Home`/`End` steps focus horizontally across filter
  chips, and `T`/`Shift+T`, Lightbox `P`, and Lightbox `S` guard against
  `event.repeat`, Milestone 429 / Track E19DZ), Reduced Motion &
  Safari/iOS tap hygiene, and zero `<text>` SVG emblems. Pressing `P` again,
  `Escape`, gamepad Select/B (button 8 / button 1), right-clicking the canvas on
  desktop (`contextmenu` prevented via `photoModePointerAction`), or opening any
  overlay exits Photo Mode automatically.
- Overworld Vitals HUD & Rest-Heal Toast (`src/ui/overworld-vitals.ts`,
  `src/shell/vitals-flow.ts`, `src/shell/view-models.ts`): while roaming freely
  outside `harness`, travel vignettes, and area transitions
  (`buildOverworldVitalsView`), a compact top-left die-cut sticker button
  (`.overworld-vitals`, `top: 14px + safe-top`, `left: 16px + safe-left`,
  `--z-hud`, `max-width: 158px` on phone `< 1000px`, `width: 188px` on desktop
  `>= 1000px`, and `min-height: 44px; justify-content: center` under
  `:root[data-touch="on"]`, Milestone 251 / Track E19AC) shows Fae's persistent
  Life leaves + `Lv N` pill, Energy (`EN`) amber bolts, and Magic (`MP`)
  stars (`data-life`, `data-energy`, `data-magic`, `data-low-life="on"|"off"`;
  clicking/tapping opens the Journal). When `isLowOverworldLife(life, lifeMax)`
  is true (`lifeMax > 1 && life <= 1`, Milestone 253), `.overworld-vitals` sets
  `data-low-life="on"` for a warm coral-rose (`#e87d7d`) outline glow and slow
  remaining-leaf pulse (`@keyframes overworld-low-life-pulse`, collapsing to a
  static coral-rose outline under `@media (prefers-reduced-motion: reduce)` and
  `:root[data-reduced-motion="on"]`) and appends
  `", low life — rest or open Camp to heal"` to its `aria-label` for VoiceOver. In
  non-harness areas (and during battles), `GameView`'s dev tick readout
  (`this.label`) centers along the top edge (`y = 4`) so it stays clear of
  `.overworld-vitals`. Resting at any pure `REST_SPOTS` bench, chair, or rug
  (`src/core/rest.ts`) with depleted vitals restores full party Health, Energy,
  and Magic, emits a `rest-heal` event, plays the bespoke `"rest-heal"` foley
  with a `"celebrate"` haptic (Milestone 253), triggers a 48-tick pooled
  overworld watercolor healing burst (`computeOverworldHealBurst` in pure
  zero-Pixi/zero-DOM `src/render/overworld-heal-vfx.ts`, Milestone 334 —
  emerald-gold `energyRing` + warm `softGlow` + rising `sparkle`s + pastel rose
  `heart`s framing up to 4 anchors around `anchor.y - 36` on `"rest-heal"`,
  and Fae-centered bursts on Journal Camp `"camp-recover"` / `"camp-snack"`,
  extended in Milestone 363 to celebrate live overworld milestones via the same
  pre-allocated 32-sprite `overworld:heal-burst` pool with zero extra Pixi
  containers or allocations: `"ribbon-earned"` frames Fae and up to 3 party
  companions (`8 + 6×3 <= 26 <= 32` sprites: sunlit gold `softGlow` + expanding
  golden `energyRing` + ascending pastel-rainbow `sparkle`s + celebratory
  `heart`s whenever `ribbonSync` stitches any of the 20 Valley Merit Ribbons
  outside battles in `src/main.ts`), `"puzzle-solve"` blooms on Fae (prism
  `softGlow` + dual concentric aqua/lavender `energyRing`s + 6 spiraling prism
  `sparkle` chimes rising cleanly above Fae's crown whenever any of the 37
  Spatial Tool Puzzles solves), and `"gem-found"` blooms on Fae (starlight
  `softGlow` + expanding gold `energyRing` + 6 golden/cyan starlight `sparkle`s
  + 2 pastel `heart`s whenever any of Grandpa Barnaby's 7 Star Gems flips true,
  and in Milestone 409 extended with `"level-up"` framing Fae (`9` sprites:
  sunlit-gold `softGlow` + dual rising concentric sunlit-gold `energyRing`s
  `[0xffe878, 0xffc668]` + 4 spiraling celebratory pastel-gold/rose/mint/aqua
  `sparkle`s + 2 triumphant `heart`s) and up to 3 party companions (`6` sprites
  each -> max `27 <= 32` sprites, palette
  `[0xffe878, 0xffc668, 0xffa8c8, 0x9be8be, 0x9fd8ff]`), all detected via pure
  `overworldCelebrationBurstForTick(world, previous, next, events)` in
  `src/shell/tick-effects.ts` during live overworld ticks — returning
  `"level-up"` whenever `next.battle === null` and `events` includes a
  `"level-up"` event (running after `ribbonSync.observe` so battle-exit
  level-ups are never overwritten by simultaneous first-calm ribbons, while
  preserving area-change and battle-transition guards for Star Gems and
  spatial puzzles), and in Milestone 412 extended via pure zero-Pixi/zero-DOM
  `src/render/overworld-affection-vfx.ts` (`emitAffectionBurst`, 38-tick
  duration with smooth 10-tick fade-out & strict `rotation: 0` static-coordinate
  Reduced Motion parity, re-exported cleanly through
  `src/render/overworld-heal-vfx.ts`) with optional custom `anchorOverride` on
  `GameView.triggerHealBurst` / `OverworldEffectsController.triggerHealBurst`
  to celebrate live living-world interactions in `src/shell/tick-effects.ts`
  (`"maddie-pet"` 7 sprites: warm apricot `softGlow` + 3 ear-framing floating
  pastel-rose/gold `heart`s + 3 warm `sparkle`s anchored on Maddie;
  `"sanctuary-pet"` 9 sprites: soft pastel `softGlow` + expanding friendship
  `energyRing` + 3 rising `heart`s + 4 rainbow `sparkle`s anchored on any of
  the 22 Wildlife Sanctuary critters; and `"pebble-skip"` 6 sprites: expanding
  aqua `energyRing` ripple + 5 arc-splashing `sparkle` droplets anchored at
  `spot.launch`), and in Milestone 449 extended via pure zero-Pixi/zero-DOM
  `src/render/overworld-tool-vfx.ts` (`OverworldToolBurstKind`, `TOOL_BURST_TINTS`,
  `TOOL_BURST_TICKS = 32`, `isToolBurstKind`, `emitToolBurst`, 8-tick tail fade &
  strict `rotation: 0` static-coordinate Reduced Motion parity, delegated cleanly
  from `src/render/overworld-heal-vfx.ts`) to celebrate live overworld Blacklight
  Lantern toggle-ON (`"lantern-on"`: sunlit-violet UV prism `softGlow` + expanding
  sky-prism `energyRing` + 5 framing prism `sparkle`s), overworld free-play
  Harmony Flute chimes (`"flute-play"`: warm-gold `softGlow` + mint harmony
  `energyRing` + 5 ascending melody `sparkle`s, strictly suppressed on shrine
  flute wheel open, walking, and battle transitions), in Milestone 452
  overworld Rainbow Lasso casts (`"lasso-snap"`: sunlit-gold `softGlow` +
  expanding rainbow-pink `energyRing` + 5 twirling rainbow prism `sparkle`s
  firing on `next.puzzleArea?.lasso.tick === 0` whenever a fresh lasso arc
  begins, completing 3-of-3 Magical Explorer Tools), in Milestone 456
  overworld Arcade New-Best triumph returns (`"arcade-best"`: golden `softGlow`
  + expanding trophy `energyRing` + 4 celebratory `sparkle` stars + 2 pastel
  `heart`s firing around Fae whenever she exits a minigame right after setting a
  `record.isNewBest === true` personal best), and in Milestone 459 Sanctuary
  Dream Encore Victory returns (`"encore-win"`: luminous lavender-gold
  `softGlow` + dual concentric lavender & warm-gold `energyRing`s + 4 ascending
  starlight `sparkle`s + 1 celebratory rose `heart`, `8` sprites total, firing
  around Fae as she steps back out to the Wildlife Sanctuary Shrine when
  `previous.battle?.encore !== undefined && previous.battle.phase === "reward" && state.battle === null`),
  and in Milestone 491 Clubhouse Inventor Workbench crafting/upgrades/garden harvests
  (`"workbench-craft"`: `[0xffe478, 0x9be8be, 0xffc668, 0x8be2f7, 0xfff5c4]`, `8` sprites:
  inventor-gold `softGlow`, expanding mint `energyRing`, `4` rising pastel `sparkle`s, and `2`
  above-crown `heart`s) and Bedroom/Clubhouse Room Decor styling sessions (`"decor-style"`:
  `[0xffa8c8, 0xffe478, 0xd4b6fa, 0xfff5c4, 0x9be8be]`, `8` sprites: cozy gold `softGlow`,
  expanding rose `energyRing`, `4` rising pastel `sparkle`s, and `2` above-crown `heart`s),
  classified purely by `snapshotClubhouseActivity` & `clubhouseCloseBurstKind` when
  `clubhouseHub.isAnyOpen()` closes back into Fae's room with actual craft/decor changes (firing
  nothing on no-change browse & close) in `src/shell/tick-effects.ts`),
  rendered in a pre-allocated 32-sprite `overworld:heal-burst` pool on
  `emissiveLayer` inside `OverworldEffectsController` with 0 draw calls at rest,
  auto-clear on area/battle change, and strict `rotation: 0` static-coordinate
  Reduced-Motion parity), and shows a transient 2200 ms
  `.overworld-heal-toast` (`role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`, Milestone 251 / Track E19AC) directly below
  `.overworld-vitals` (defensively suppressed in `src/ui/overworld-vitals.css`
  alongside `.overworld-vitals` under `photo="on"` and all 12 `data-*="open"`
  modal/overlay flags: `title`, `credits`, `battle`, `defeat`, `cutscene`,
  `journal`, `arcade`, `shrine`, `decor`, `workbench`, `flute-wheel`, and
  `travel-vignette`, Milestone 250 / Track E19AB, as well as on harness reset).
  While Fae remains seated at any Cozy Rest Spot across all 54 playable areas
  (Milestone 436), pure zero-Pixi/zero-DOM `src/render/overworld-rest-vfx.ts`
  (`REST_MOTE_TINTS`, `computeRestingAmbientMotes`) emits 6 calm, slow-rising
  biome-tinted watercolor motes (`softGlow` cushion halo + 3 drifting `sparkle`s
  + 2 floating `heart`s, or mineral steam `mistWisp`s in `"alpine"`, framing
  `anchor.y - 22..-68` with strict `rotation: 0` static-coordinate Reduced
  Motion parity) through `OverworldEffectsController.updateHealBurst` reusing
  the exact pre-allocated 32-sprite `overworld:heal-burst` pool once no active
  burst is playing (0 extra Pixi containers, 0 allocations, 0 idle draw calls,
  exposed read-only as `renderInfo().restingMotes`), paired with a peaceful
  non-blocking bottom-center Storybook Rest Plaque (`src/ui/rest-plaque.{ts,css}`,
  `formatRestSpotName`, `createRestPlaque`, `role="status"`,
  `aria-live="polite"`, `aria-atomic="true"`, wired via
  `VitalsController.setRestSpot` in `src/shell/vitals-flow.ts` and
  `src/shell/tick-effects.ts`) displaying Fae's lazily preloaded `"happy"`
  circular watercolor medallion (`30 px` desktop / `24 px` phone) when solo or
  an overlapping smiling circular watercolor stack (`26 px` desktop / `20 px`
  phone via `restPartyCastIds` & `createPortraitMedallionStack`, strictly
  spoiler-safe per §1.2) of Fae and all joined companions (`Maddie`, `Sue`,
  `Jordan`) when traveling together (Milestone 547), warm human-friendly spot
  title (`RESTING · <Spot Name>`), live party subtitle (`formatRestPartySubtitle`,
  e.g. `Resting together · Fae, Maddie, Sue & Jordan`), biome pastel tint
  (`data-biome`), `♥ Rested & Refreshed` chip, and responsive stand-up hint
  (`Move or Z to stand` / `Tap to stand` on `:root[data-touch="on"]`), hiding
  immediately on movement, Photo Mode, area transitions, or any overlay. While
  seated (`isResting = true`), `computePromptScreenView`
  (`src/render/view-projections.ts`, wired via `this.restingSpot !== null` from
  `GameView.promptView` in `src/render/view.ts`, Milestone 438) strictly hides
  floating overworld touch prompts (`SIT` / `PET` / `SKIP`) so seated Fae and
  resting motes stay completely unobstructed on phone touch viewports.
- Texture budget: at most 96 MB of decoded textures per loaded area (UI
  excluded) and no single texture over 2048x2048. Every Pixi spritesheet and
  ground tile loads with `autoGenerateMipmaps: true`. One `AreaView`
  (`src/render/area-view.ts`) owns an area's sprites; swapping areas destroys
  them, and the game neither ticks nor renders until the new area has loaded.
  At boot, `GameView` loads only permanent core sheets (`fae-sheet`, party
  members in `world.party`, `glow-sheet`, `ambient-sheet`, `restoration-sheet`,
  and the battle toy atlas — deduplicating party members that also appear in
  `world.characters`).
  Per-area NPC and critter atlases (`areaEntityAtlases`, extracted with pure
  stateless overworld render helpers into `src/render/overworld-render.ts`, with
  Pixi-free overworld VFX, lantern, companion emote, backdrop, and Star Gem glint
  math extracted into `src/render/overworld-vfx-math.ts` and re-exported
  identically through `src/render/overworld-render.ts`, Milestone 160, and
  re-exported from `src/render/view.ts`, alongside pooled overworld visual
  effects in `OverworldEffectsController` inside `src/render/overworld-effects.ts`
  (Milestone 120, composing the pooled floating emote renderer
  `OverworldEmotesRenderer` extracted into `src/render/overworld-emotes.ts` with
  Pixi-free dialogue-partner and NPC/party emote input helpers in
  `src/render/emotes.ts`, Milestone 244 / Track E19Y), overworld entity sprite pools (player, party followers, NPCs,
  critters, and ambient flyers) in `OverworldEntityLayer` inside
  `src/render/entity-layer.ts` (Milestone 130, composing the pooled critter &
  ambient flyer controller `OverworldCritterAmbientLayer` extracted into
  `src/render/entity-critters.ts`, Milestone 206 / Track E19E, and the pooled
  NPC sprite/shadow/stroll/pose controller `EntityNpcLayer` extracted into
  `src/render/entity-npcs.ts` with `NpcFrameInfo` re-exported identically from
  `src/render/entity-layer.ts`, Milestone 275 / Track E19AL, keeping
  `src/render/entity-layer.ts` `< 420` lines, `src/render/entity-npcs.ts`
  `< 240` lines, and every `.ts` file in `src/render/` strictly `< 585` lines), Pixi-free
  camera/viewport,
  eviction, story-atmosphere, prompt, chatter-anchor, notice-mark, and render-info
  projections in `src/render/view-projections.ts` (Milestone 167), Pixi
  permanent-sheet preloading, area loading/prefetching, and bounded current +
  previous residency eviction in `AreaAssetManager` (`src/render/view-loader.ts`,
  Milestone 190), and the self-contained blacklight lantern dusk tint, additive
  spotlight, and area glow sprite pool in `LanternGlowLayer`
  (`src/render/lantern-layer.ts`, composed into `GameView` in Milestone 241 /
  Track E19X, followed by `OverworldEmotesRenderer` in Milestone 244 / Track
  E19Y, battle aura placement / battle check-info & feeling-anchor helpers in
  `src/render/battle-aura.ts` re-exported identically from
  `src/render/battle-view.ts`, and `GameView` diagnostic snapshot / debug-label /
  chatter-anchor helpers in `src/render/view-diagnostics.ts` alongside tightened
  `src/render/title-life.ts` in Milestone 285 / Track E19AQ so EVERY `.ts` file
  across BOTH `src/ui/` AND `src/render/` stays strictly `< 560` lines), reusable
  primitive/geometry JSON validators in `src/content/parsers.ts` (`< 285` lines,
  Milestone 97; with battle check spec schema validators `checkSpec` and
  `faeSideCheck` extracted into zero-cycle `src/content/check-parsers.ts`
  `< 280` lines and re-exported identically through `src/content/parsers.ts`,
  Milestone 361 / Track E19CI), arcade content & calibration parsers
  in `src/content/arcade-parsers.ts` (Milestone 110) and standalone world
  minigame content & calibration parsers (`parseCook`, `parseFish`, `parseTaco`,
  `parseCookCalibration`, `parseFishCalibration`, `parseTacoCalibration`) in
  `src/content/minigame-parsers.ts` (re-exported identically through
  `src/content/arcade-parsers.ts`, Milestone 227 / Track E19P), and
  battle/critter/feeling parsers & validators in
  `src/content/battle-parsers.ts` (Milestone 121; with critter, recurring,
  talk, and feeling parsers/validators `parseRecurring`, `talkErrors`,
  `parseCritter`, `feelingErrors`, `critterErrors` extracted into zero-cycle
  `src/content/critter-parsers.ts` `< 280` lines and re-exported identically
  through `src/content/battle-parsers.ts` `< 280` lines and `src/content/load.ts`,
  Milestone 360 / Track E19CH), party/sticker/level/treat/
  encore/gift-basket parsers & validators in `src/content/progression-parsers.ts`
  (re-exported identically through `src/content/battle-parsers.ts`, Milestone
  216 / Track E19J), pure area parsers (`parseArea`) in
  `src/content/area-parsers.ts` (`< 400` lines), and pure world tunables, lands,
  fixture, ground manifest, map centre, character, and surface-map parsers
  (`parseTunables`, `parseLands`, `parseFixture`, `parseGroundManifest`,
  `parseMapCentres`, `parseCharacters`, `completeSurfaceMaps`) in zero-cycle
  `src/content/world-parsers.ts` (`< 270` lines, re-exported identically through
  `src/content/area-parsers.ts` and `src/content/load.ts`, Milestone 154 &
  Milestone 334 / Track E19BS, bringing every `.ts` file in `src/shell/` and
  `src/content/` strictly `< 560` lines) load on demand with
  their area (and warm on door fade-out prefetch) and unload on the same
  bounded current + previous area residency window as ground tiles and prop
  atlases, so the way back through a door is a cache hit instead of a reload
  (owner, 2026-11-23: every door crossing held a paper-white screen for the
  whole target reload). DOM-only sticker/prize/credits frame crops read tiny
  atlas JSON metadata without loading unused WebGL textures or decoding all
  critter sheets up front; arcade, clubhouse microwave, fishing dock, and taco
  truck close-ups (paintings and DOM atlases) load on demand when entering
  `arcade`, `clubhouse`, `bay`, or `hills`.
  Runtime spritesheet and prop atlases under `public/assets/` ship as WebP with
  lossless alpha (`cwebp -q 90/92 -alpha_q 100 -m 6`, falling back to
  `-lossless -z 9` if PSNR < 42 dB, via `tools/art/optimize-atlases.ts`,
  Milestone 91; standalone `public/assets/items/lantern/lantern.png` remains PNG
  on disk while `.touch-lantern` renders the inline storybook lantern SVG), and DOM callers resolve image paths from
  `meta.image` via `atlasImagePath` (`src/ui/atlas.ts`).

## 5. Characters and animation (locked)
- Frame-by-frame animation in 4 directions: down, up, left, right. Right may
  mirror left until a dedicated right set exists.
- Walk: 6 frames per direction (minimum 4). Frames advance with distance walked
  so feet do not slide: the core accumulates each tick's resolved displacement
  in `state.motion.distance` (sliding along a wall counts only the slide), and
  one full cycle spans `walkCycleUnits` (126). Idle shows when a tick's
  displacement is below epsilon.
- Procedural living motion (`src/render/motion.ts`, Milestones 73 & 84,
  non-harness areas): pure deterministic pose offsets from `(state, tick)` apply
  subtle stride-synced vertical bounce and elastic squash-stretch (`walkPose`,
  with parabolic airborne bounds for `acorn-squirrel` side walks), gentle
  feet-anchored idle breathing (`idleBreathing`, skipping `bus-stop`), 8-tick
  landing squash-pop when sitters settle (`sitSquash`), distinct companion idle
  personality poses after 180 ticks of stillness (`companionIdlePose`: Maddie's
  cozy loaf nap breathing, Pond Pup's happy mini-hop & tail wag, Acorn
  Squirrel's double-perk hop, Ribbon Bunny's gentle ear-bounce hop, and
  standing friends' relaxed weight-shift sway; falling back to `idleBreathing`
  below 180 ticks), continuous hover bob and banking tilt on `fairy-*` NPCs
  (`fairyHover`, with grounded altitude-scaled shadows), and playful startle
  jumps, snappy hops, and forward lean on roaming critters (`roamerHop`).
  **Living Ground Reactivity** (`src/render/ground-reactivity.ts`, with its
  Pixi-free math, shore-polygon, footstep-emitter, and grass-sampling helpers
  extracted cleanly into `src/render/ground-reactivity-math.ts` in Milestone
  201 / Track E19C and re-exported identically through `ground-reactivity.ts`
  and `src/render/overworld-effects.ts`, Milestones 119 & 181 /
  Track E1, presentation-only, zero per-frame allocations): in non-harness
  areas advancing `1..5` ticks per render, each half-stride writes into a
  pre-allocated 32-slot circular footstep pool (`FOOTSTEP_POOL_SIZE = 32`)
  keyed from `content/surfaces/*.json` via `classifyFootstepEffect(surface, areaId,
  point)` and `isNearWaterShore`: warm gouache dust puffs (`dust`) on stone, wood,
  tile, and carpet; cool snow powder + hand-inked pastel frost crystals
  (`snow-sparkle`) on snow; golden sand puffs + hopping grains (`sand-fleck`) on
  dry sand; concentric elliptical teal/aqua rings + coastal glints (`water-ripple`)
  along wet shorelines, pond banks, stream stepping stones, cavern pools
  (including `cavern-heart`'s upper-left subterranean spring rim), the steaming
  `hot-springs` pool & thermal bath terrace rims (Milestone 352 / Track E19CC),
  and the plaza fountain rim; and sage puffs + leaf flecks (`grass-fleck`) on
  grass,
  fading smoothly via `(1 - u * u)`. In live running play (`!paused &&
  !reducedMotion`), a pre-allocated 28-slot `grassLayer` (`GRASS_TUFT_POOL_SIZE
  = 28`) scatters deterministic hand-inked watercolor grass tufts and meadow
  wildflowers across nearby `grass` surfaces (excluding wet shore zones) that
  sway gently in the breeze and bend smoothly away from Fae and party feet
  (`computeGrassTuftSway`). When Reduced Motion is active
  (`isReducedMotionActive()`), `updateFootsteps` and `updateGrassTufts` clear all
  active particles and tufts and return early so walking stays calm and
  particle-free; paused harness mode also keeps `grassLayer` hidden for exact
  visual baseline stability.
- Hand-painted overworld emote bubbles (`src/render/emotes.ts`, Milestones 85 &
  144, render-only, skipped on `harness`, dialogue, battles, and arcades): pure
  deterministic `evaluateOverworldEmotes` drives a pooled 20-slot `emoteLayer`
  (`vfx-textures.ts` adds hand-inked 48x48 `emoteSparkle`, `emoteWave`, and
  `emoteWorry` beside `emoteQuestion`, `emoteExclaim`, `emoteNote`, `emoteZzz`,
  and `emoteHeart`) with `emoteQuestion` / `emoteExclaim` over noticing/chasing
  chaos roamers, contented drifting `emoteNote` (`♪`) on a 90-tick loop over
  calmed critters within 185 units of Fae, sleepy `emoteZzz` on a 100-tick loop
  over napping Maddie (`stillTicks >= 240`), a rising warm `emoteHeart` for 38
  ticks after finishing a chat with an NPC or calm critter, and reactive NPC
  emotes (skipping any NPC displaying an active chatter bubble or post-talk
  heart). When `reducedMotion` is `true` (Milestone 139), every overworld emote
  holds upright (`rotation = 0`) at a steady anchor without bob, bounce, sway,
  or vertical drift (`emoteNote` and `emoteZzz` at fixed `scale: 0.66`,
  `alpha: 0.85`; `emoteHeart` keeping gentle fade in/out at `x = talk.x`).
- Living NPC Intelligence & Organic World Cast (Milestones 144–145,
  `src/core/npc-context.ts`, pure zero-cycle `src/core/npc-chatter.ts` extracted
  in Milestone 312 / Track E19BF to enforce a global `<= 780`-line `src/`
  architecture ceiling across every non-`types.ts` module, `content/npc-profiles.json`,
  `src/render/npc-life.ts`, `src/ui/npc-chatter.ts`, `src/render/motion.ts`):
  - Twenty-eight additional blinking 4-direction hand-painted watercolor NPCs
    (`tools/art/build-living-npcs.ts`, `art/recipes/living-npcs.json`; lossless
    WebP atlases; unified world-scale calibration places all 30 adult NPCs in
    `[0.41, 0.43]` (subtly taller than kids without inflated chibi head scale)
    and all kid NPCs in `[0.44, 0.47]`)
    populate Cloverhollow's plaza, grocery market, ice cream parlor, park,
    arcade, school east hall, playing field, art room, Bubblegum Bay, Cliffside
    Trail, Pinecone Pass, Mountain Lodge, Crystal Cavern, Whispering Woods,
    Clover Hills, and Misty Path: `flora`, `gus`, `sammy`, `poppy`, `pippa`,
    `hazel`, `leo`, `maya`, `theo`, `bert`, `sal`, `kai`, `nora`, `lark`,
    `bramble`, `mina`, `tuck`, `otis`, `clara`, `pebble`, `gemma`, `moss`,
    `wren`, `sunny`, `bram`, `sage`, `marigold` (`market` at `(520, 640)`,
    facing `right`, knot `npc_marigold`), and `danny` (`parlor` at `(360, 450)`,
    facing `right`, knot `npc_danny`), each with bespoke voice profiles
    (`src/platform/voices.ts`) and circular die-cut dialogue portraits
    (`src/ui/portraits.ts`). Every Living NPC placement across all 16 inhabited
    areas maintains `>= 220` units separation outdoors and `>= 190` units indoors
    (across all strolling waypoints too), bans flat `Δy = 0` mannequin lineups
    (`|Δy| >= 40` or distance `>= 300`), and stays `0%` occluded and clear of
    all recorded simulation trails (Milestone 159).
  - Dynamic story relocations via optional NPC schedule fields (`hiddenWhile`,
    `visibleAfterCalm`, `hiddenAfterCalm`, validated in
    `src/content/npc-parsers.ts`): Sammy moves from `plaza` into `arcade`
    (joined by Poppy) once `arcade-keeper` is calmed; Leo moves from
    `east-hall` to `field` once `recess` is true; Maya moves from `field` to
    `art-room` (joined by Theo) once `art_open` is true.
  - Pure deterministic `npcWorldSituation`, `reactionRippleTicks`, and
    `evaluateNpcLife` (zero banned trig, zero `State` or save-version changes)
    read `content/npc-profiles.json` (53 named character profiles covering the
    entire town cast with 100% bespoke voice, non-default speaker accent, and
    painted bust-portrait parity across every profile, banter pair, party
    banter entry, and tool event speaker including `"Nurse Clover"` aliased to
    Nurse Holly's warm clinical timbre, `"school"` accent, and `["nurse",
    "adult"]` portrait in Milestone 155, 34 biome-wide NPC-to-NPC social
    banter entries including shop duos and six post-finale celebration banter
    pairs, 17 traveling party companion banter entries `partyBanter` including
    two Alpine Summit Overlook scenes, and 8 interactive tool micro-events
    `toolEvents` across `lantern`, `flute`, and `lasso` including party-only
    `summit-aurora-lantern` on the NPC-free Alpine Summit Overlook, skipping
    `bus-stop` and `sanctuary-*` critters) to drive live organic facing,
    distance-rippled
    attention (`dialogue` > `lantern-awe` > `celebrate` > `music-delight` >
    `chaos-worry` > `companion-greet` > `player-greet` > `social-chat` > `idle`,
    preserving authored arrival facing during a 48-tick arrival grace window),
    party companion attention (`party: PartyLifeEntry[]` with `lantern-awe`,
    `celebrate`, `music-delight`, `party-chat`, and `idle`, rendering floating
    party emotes during active tool micro-events and party chat while skipping
    napping Maddie and respecting `reducedMotion`), interactive tool
    micro-events (`activeToolEventId` with 180-tick turn alternation, pooled
    celebration sparkles on fresh activation skipped under `reducedMotion` and
    `harness`, and live `"tool-sparkle"` celesta chime + light haptic via
    `createToolEventChimeSync`), traveling party companion banter anchored
    at live `(member.x, member.y)` coordinates on a calm 360-tick cycle
    staggered cleanly around area NPC banter, post-finale `forest_calm`
    celebration warmth (festive `heart`/`sparkle` emotes for `player-greet` and
    `idle` NPCs within 240 units after arrival grace, plus `warm` chatter tone
    on matching `notVariable: "forest_fizzy"` / `calmed: "hooded-kid"` ambient
    rules), personality-driven living motion (`npcLivingPose` including
    `mystic`, `celebrate`, and 6-tick turn-squash, respecting `reducedMotion`),
    pooled celebration sparkles (skipped under `reducedMotion`), whisper-soft
    voiced ambient chatter chimes during live running play
    (`AudioController.playAmbientChatter`), and at most one crisp die-cut
    watercolor overworld chatter bubble (`.npc-chatter` with six high-contrast
    tones `normal`, `lantern`, `worry`, `warm`, `banter`, and `music`, inline
    SVG emblems, smart top-or-side placement clamping
    `data-side="top|left|right"`, `TALK`-prompt yielding, reduced-motion &
    Safari tap-selection hygiene including `-webkit-touch-callout: none`, and
    defensive CSS hiding across all root overlay flags `data-photo="on"`,
    `data-battle="open"`, `data-journal="open"`, `data-title="open"`,
    `data-credits="open"`, and `data-arcade="open"` plus `harness`, Milestone
    148). In Milestone 442, pure zero-cycle `src/ui/npc-chatter-portrait.{ts,css}`
    (routed into `ui-overlays`, leaving `src/ui/npc-chatter.css` untouched) wires
    `createChatterPortraitSlot()` into `src/ui/npc-chatter.ts` at the start of
    `.npc-chatter-header` (`npcChatterPortraitCast` across all 22
    `ExpressionCastId`s with strict §1.2 Milo secrecy — never mapping
    `"hooded-kid"`, `"stranger"`, or `"???"` to `"milo"` — and
    `npcChatterExpression`: `worry -> worried`, `lantern -> surprised`,
    `warm`/`music`/`banter -> happy`, `normal -> neutral`) to display a 0-churn
    cached, lazily preloaded `22 px` (`18 px` compact `@media (max-height: 500px)`
    phone) circular watercolor bust medallion (`.npc-chatter-medallion`,
    `aria-hidden="true"`, toggling `.npc-chatter.has-portrait` before
    `clampChatterPosition` measurement so viewport bounds remain unclipped) while
    keeping `.npc-chatter-portrait` strictly `hidden` on non-portrait townsfolk.
    `renderInfo().npcLife` exposes read-only
    `{ stage, activeToolEventId, npcs, party, chatter }` (with each `npcs` entry
    including live `{ id, x, y, moving, attention, facing, emote }`).
  - Deterministic Kinetic Strolling NPCs (Milestone 156,
    `src/core/npc-stroll.ts`, `src/content/npc-parsers.ts`,
    `src/content/area-checks.ts`, `src/render/entity-layer.ts`,
    `src/render/overworld-effects.ts`): optional `stroll: { waypoints, speed,
    pauseTicks }` on outdoor NPCs (strictly validated: `>= 2` finite waypoints
    starting at `npc.point`, `speed` in `(0, 2]`, integer `pauseTicks >= 30`,
    and every waypoint and segment midpoint inside `area.walkable`, clear of
    static blockers/props/crossings, and within interaction reach). Seven
    outdoor townspeople stroll along sunlit closed loops (`bay.sal`, `bay.nora`,
    `hills.sunny`, `hills.bram`, `pass.tuck`, `woods.wren`, `field.leo`):
    `npcStrollAt` glides linearly between `pauseTicks` rests (holding incoming
    segment facing during pauses, or `"down"` at `waypoints[0]`) with exact
    walked `distance` and cycle periodicity; `npcLivePoint` freezes a strolling
    NPC in place via `dialogue.partnerPoint` for the full duration of a
    conversation (`state.dialogue` remains `null` in saves so save shape and
    version stay unchanged); `npcLiveFootprint` translates solid collision and
    interaction targets live; presentation interpolates at 120 Hz with
    Paper-Mario `walkPose(distance, 72, true)` bounce, lift-scaled contact
    shadows, seamless y-sorting, and surface-tinted footstep dust puffs on
    walk half-cycles (`Math.floor(distance / 36)`), while honoring 100%
    `reducedMotion` parity (holding strolling NPCs calmly at `waypoints[0]`
    with `NEUTRAL_POSE`, anchored chatter/emotes, and zero footstep puffs).
  - Cross-biome living errands, automatic Journal `NOTES` tracking &
    snack-sharing (all stitch-gated with zero new global Ink `VAR`s): Mailman
    Gus's Postal Chain (`Gus -> Captain Sal -> Mina -> Gus`), Wren's Botanical
    & Crystal Sketchbook (`Wren -> Professor Pebble & Sunny -> Wren ->
    Maya/Theo`), automatic Fae-voice Journal `NOTES` entries in the `journal`
    knot driven purely by native Ink stitch visit counts (zero impact on
    baseline 0-visit saves), shop regular thank-you treats/coins (`npc_marigold`
    and `npc_danny`), and cozy neighbor snack-sharing (`# feed: snack 1`) with
    Otis, Grandma Hazel, Tuck, Hiker Lark, and Clara.
- Idle: 1 to 4 frames per direction.
- Fae is about 140 units tall (about 280 source pixels).
- Sprite sheets: one WebP atlas (lossless alpha, generated from lossless PNG
  sources in `art/source/` via `tools/art/optimize-atlases.ts`) plus JSON frame
  data per character (Pixi spritesheet format, `meta.image` naming the sibling
  image). Every frame shares a feet-centered pivot.
- Fae's atlas (`public/assets/characters/fae/`): 384x384 source-pixel frames
  (192x192 units), feet baseline at row 375 (anchor `{x: 0.5, y: 375/384}`),
  animations `walk_down`, `walk_up`, `walk_left` (6 frames each) and
  `idle_down`, `idle_up`, `idle_left` (1 frame each). Right mirrors left.
- Expressive character pose companion atlases & Paper-Flip motion (Elevation
  Track E2, Art Wave A1, Milestone 184; 100% presentation-only, hash-safe,
  save `v10`):
  - Dedicated alpha-WebP companion pose sheets built deterministically by
    `tools/art/build-poses.ts` and validated by `tools/art/validate-sprite.ts`
    (`validator.poses` mode, supporting `.webp` atlases, edge-band-only despill,
    zero modification to base walk/idle sheets or `fae-faint`):
    - `public/assets/characters/fae/fae-poses.{json,webp}` (384x384, baseline
      375, `art/recipes/fae-poses.json`): `pose_cheer`, `pose_shock`,
      `pose_sit`, `pose_talk` (`pose_talk_01`), `pose_tool_lantern`,
      `pose_tool_lasso`, `pose_tool_flute`.
    - `public/assets/characters/maddie/maddie-poses.{json,webp}` (256x256,
      baseline 247, `art/recipes/maddie-poses.json`): `pose_groom`,
      `pose_stretch`, `pose_nap`, `pose_cheer`.
    - `public/assets/characters/sue/sue-poses.{json,webp}` (384x384, baseline
      375, `art/recipes/sue-poses.json`) and
      `public/assets/characters/jordan/jordan-poses.{json,webp}` (384x384,
      baseline 375, `art/recipes/jordan-poses.json`): `pose_cheer`,
      `pose_shock`, `pose_sit`.
    - `public/assets/characters/milo/milo-poses.{json,webp}` (448x448, baseline
      439, 1344x896 lossless alpha-WebP, 245 KB, `art/recipes/milo-poses.json`,
      Milestone 271 / Track E21, Art Wave D2): `pose_sit`, `pose_cheer`,
      `pose_shock`, `pose_sketch` (holding open sketchbook & pencil),
      `pose_shy_wave`, and `pose_hood_down` (relieved smile with patched purple
      hoodie resting on shoulders), shared across `milo` and `milo-hoodie` via
      `poseAtlasIdForCharacter`.
  - Pure deterministic pose selectors (`src/render/animation.ts`:
    `CHARACTER_POSE_ATLASES`, `poseAtlasIdForCharacter`,
    `selectFaeOverworldPose`, `selectPartyOverworldPose`,
    `selectNpcOverworldPose`, `selectCutsceneSpritePose`,
    `selectBattleActorPose`; pure Pixi-free / DOM-free Ink tag parser & knot
    line tag extractor `DialoguePoseKind`, `DialoguePoseDirective`,
    `parsePoseTags`, `extractInkOutputTags`, `extractStoryKnotLineTags`,
    `extractDialogueTags` extracted into `src/render/animation-tags.ts` and
    re-exported identically from `src/render/animation.ts`, Milestone 284 /
    Track E19AP):
    - Active tool use while standing in non-harness areas selects Fae's tool
      poses (`pose_tool_flute` on flute play / flute micro-events,
      `pose_tool_lasso` on lasso micro-events / lasso action lines,
      `pose_tool_lantern` when the blacklight lantern is active or during
      lantern micro-events); walking always preserves the 6-frame walk cycle.
    - Ink `# pose: [fae|maddie|sue|jordan|milo|milo-hoodie|party] cheer|shock|sit|talk|sketch|shy_wave|hood_down`
      dialogue tags (with aliases `wave`/`shy-wave` -> `shy_wave` and
      `hood-down`/`hood_drop`/`hood-drop` -> `hood_down`, read from
      `state.ink`'s `outputStream` with a cached `world.story` knot-line
      fallback) drive speaker, party, and Milo NPC pose reactions
      (`OverworldEntityLayer.renderNpcs` & `CutsceneRenderController.updateTempActors`
      for `hop`/`cheer`/`shock`/`sit`/`wave`) without mutating `src/core/sim.ts`
      or saves.
    - Battle `soothed` and `reward` phases display `pose_cheer` for Fae,
      Maddie, Sue, and Jordan (`BattleViewController`); companion petting and
      party `celebrate` attention display `pose_cheer`; Cozy Resting displays
      `pose_sit` for Fae, Sue, and Jordan; active Fae dialogue reveal displays
      `pose_talk`.
  - Pure Maddie long-idle state machine (`src/render/companions.ts`:
    `maddieIdlePhase`, `MADDIE_STRETCH_START = 120`,
    `MADDIE_GROOM_START = 180`, `MADDIE_NAP_START = 240`,
    `MADDIE_IDLE_CYCLE_TICKS = 420`): below 120 still ticks Maddie keeps base
    `idle_*`; from 120 ticks onward she cycles naturally through `pose_stretch`
    (60 ticks) -> `pose_groom` (60 ticks) -> `pose_nap` (300 ticks, aligned
    with `emoteZzz` at 240), waking immediately into `pose_cheer` when petted.
  - Snappy Paper-Flip horizontal turns (`src/render/motion.ts`:
    `PAPER_FLIP_TICKS = 8`, `stepPaperFlip`, `paperFlipPose`): when horizontal
    facing reverses `left <-> right` during live play, applies a crisp 8-tick
    2D card-flip squash (`scaleX` easing to `0.16` at midpoint with subtle
    vertical lift and settle overshoot, always strictly positive so mirroring
    never inverts), strictly disabled under Reduced Motion, in `harness`, and
    in paused harness snapshots (`scaleX === 1`).
- Maddie's atlas (`public/assets/characters/maddie/`): 256x256 source-pixel
  frames (128x128 units), feet baseline at row 247 (anchor
  `{x: 0.5, y: 247/256}`), the same six animation names. She stands about 50
  units tall and sits about 65; one uniform scale covers every pose.
- The Pond Pup's atlas (`public/assets/characters/pond-pup/`, Milestone 47):
  Maddie's frame contract (256x256, baseline 247, the same six animation
  names). He stands about 50 units tall, sits about 51, and his idle down is
  sitting. Built by `tools/art/build-pond-pup.ts` from whole figures
  (`tools/art/extract-figures.ts`), one scale per source sheet.
- The Acorn Squirrel's atlas (`public/assets/characters/acorn-squirrel/`,
  Milestone 60): the same frame contract. His walks are hops: upright toward
  and away from the camera, a bound on all fours to the side. He sits about
  46 units tall (his idle down is sitting up) and stands about 62 hopping
  toward the camera, his tail over his head. Built by
  `tools/art/build-acorn-squirrel.ts` the pup's way, one scale per source
  sheet, chosen so his acorn cap is one size from every side.
- `tools/art/validate-sprite.ts` must pass for every character atlas. All of its
  checks are mandatory (no switches); biped-only head checks are enabled by
  `"validator": { "biped": true }` in the character's `art/recipes/` file.
- Followers (the party) and NPCs follow the same rules. NPCs may ship
  idle-only.
- The party: the friends who walk behind Fae and fight beside her. The roster
  is `content/party/<id>.json` (validated by the loader; `world.party` keeps
  roster order): `id`, `name`, `atlas`, optional positive finite `scale`
  (default `0.5`; Sue and Jordan use `0.46` to match Fae's crown height), the
  feet-anchored `box`
  (`{ width, height }`), `walkCycleUnits`, `sits` (sits down after
  `sitDelayTicks`; otherwise idles standing; settled standing members turn
  render-only toward Fae's active dialogue partner or match Fae's facing when
  idle), `start` (in the party at a new
  game), an optional `joins` Ink variable (null for starters), an optional
  `befriended` Ink variable (true once the member is Fae's friend, where that
  differs from following her: a flute friend's `joins` is true only while it
  follows, so every flute friend names one and the loader refuses one
  without; the credits read it, section 7.4), an optional
  `flute` (a flute friend, below), and one battle `command` (`{ id, label,
  resting }`, section 8; null for a flute friend). Exactly one of `start: true`
  or a non-null `joins` is required, and a joins variable must be declared.
  Maddie is `maddie`: box 44x60, `walkCycleUnits` 84, sits, starts, command
  `play` / "Play" / "resting". Sue (`cast` / "Cast" / "reeling in", joins
  `sue_joined`) and Jordan (`juggle` / "Juggle" / "finding pinecones", joins
  `jordan_joined`) are standing human friends (`sits: false`). Canonical party
  ordering (`orderPartyContent`, `orderPartyIds`, `orderPartyMembers` in
  `src/core/party.ts`) always places standing/human friends (`sits === false`,
  e.g. `sue`, `jordan`) ahead of pet/animal companions (`sits === true`, e.g.
  `maddie`, `pond-pup`, `acorn-squirrel`, `ribbon-bunny`), preserving relative
  order within each group. `spawnParty` orders IDs before placing slots,
  `syncParty` maintains this order when members join, leave, or load from older
  saves (refreshing any member's `trail` to `[member, newLeader]` whenever its
  leader changes), and `areaConnectionErrors` checks all spawns against the
  canonical ordered roster. A full 6-member party fits at every spawn: members
  after the first also try wider diagonal heel slots and narrow-mouth fallbacks,
  after the existing candidates, so no earlier placement moves and no spawn has
  to. `state.party` is the ordered list of members, each
  `{ id, x, y, facing, motion, stillTicks, trail }`. No one joins while
  `finale` isn't null: the morning's party is Maddie alone (section 7.4),
  though the dream's join variables are still true.
- Flute friends (Milestone 47): a roster member with `flute: true` is an
  animal friend Fae calls with her flute. It has `command: null` (no battle
  command) and a `joins` variable, and it's the only kind of member that
  leaves: while its variable isn't true, it's out of the party. It sits
  battles out: the battle party (`battleParty`) is the members with a
  command, so it gives no command and isn't drawn in the battle scene. A
  flute friend may name the recurring critter kind it is (`critter`, a
  critter id): joining while a calm one of that kind is out in Fae's area,
  the nearest steps out of the area into the party, where it stood (it
  leaves `state.wild` for the visit); otherwise it comes from a follower
  slot, like anyone joining. The Pond Pup is `pond-pup` ("Pond Pup"): box
  44x56, `walkCycleUnits` 84, sits, joins `pup_with_me`, befriended
  `pup_friend`, critter `pup`. After
  him, the Acorn Squirrel is `acorn-squirrel` ("Acorn Squirrel", Milestone
  60): box 40x56, `walkCycleUnits` 72, sits, joins `squirrel_with_me`,
  befriended `squirrel_friend`, critter `squirrel`. Last in the roster is
  Ribbon Bunny (`ribbon-bunny`, "Ribbon Bunny", Milestone 80): atlas
  `assets/characters/ribbon-bunny/ribbon-bunny.json`, box 40x56,
  `walkCycleUnits` 72, sits, joins `bunny_with_me`, befriended `bunny_friend`,
  critter `bunny`. All three can come along at once: the whole 6-member roster
  fits behind Fae at every spawn (the area checks).
- Chain rule: member 0 follows Fae; member i follows member i-1, with the same
  algorithm, the leader being the member ahead *after* its own move this tick
  (the party updates in order). Each member keeps its own breadcrumb trail of
  its leader's recent positions. Followers never collide with Fae or with each
  other, only with the floor, blockers, and people.
- Each member follows its leader using a capped recent-position trail. The
  follow tunables are `distance` 90, `stop` 60, `trailSpacing` 8, `trailMax`
  64, `catchUp` 1.15, `radius` 12, `slot` 50, `heel` 52, `settleDelayTicks`
  12, and `sitDelayTicks` 30; each member's `walkCycleUnits` is in its party
  content. A member uses hysteresis, line-of-sight proximity stopping, its own
  distance-based animation, and (if it `sits`) sits after the delay.
- Visibility is measured with feet-anchored boxes: Fae is 50x140 units
  (`faeBox` in the core) and each member's box comes from its content (Maddie
  44x60). `hiddenFraction(follower, followerBox, leader, leaderBox)` is the
  overlap area divided by the follower's box area when its feet are north of
  its leader's; beside or in front is zero. For members after member 0, a
  settled member also moves when it hides more than 25% of anyone ahead or is
  hidden more than 25% by anyone ahead; the candidate must make both overlaps
  at most 25%. Every member uses that same rule for spawn, join, and settle:
  collision-valid, line-of-sight clear, two radii from everyone ahead, and both
  hidden fractions at most 25%. Placement tries side heel slots at ±52 x and
  -6 y, then +24 y, before the ordinary rear/perpendicular fallbacks. Chained
  members additionally try diagonal heels at ±36 x with -40 y and +36 y
  offsets, which give Sue's tall box more natural clearance. When the leader is
  standing still and
  the member has been stopped for `settleDelayTicks` (12) while more than 25%
  hidden, it walks to the first valid visible heel slot. `stillTicks` keeps
  counting during that short walk, so Maddie sits soon after arriving. A
  member may stay partly hidden while everyone is walking.

## 6. World
- Areas are discrete. `content/areas/<id>.json` is canonical (Tiled may be used
  for editing if its export matches): `id`, `width` and `height` in units, the
  optional `land`, the `walkable` floor polygon, `blockers` (floor-plane
  footprints of walls nobody walks behind), `props` (its scenery, section
  6.2), named `spawns` (`{ x, y, facing }`), and optional `ground` (the
  folder of its painting or ground plate).
  Doors arrive in Milestone 6 and interactables in Milestone 8. An area's
  `critters` are its story set pieces and its optional `recurring` its
  recurring critters (section 6.1).
- Player collider: a circle of radius 14 units at the feet that slides along
  blockers. Each step is resolved by the solver (`resolveMove` in
  `src/core/geometry.ts`). Where the solver succeeds and moves cleanly
  (`moved >= 0.15 * desiredLen`), the step is exactly the solver's. When a step
  stalls against a corner near an opening, asymmetric corner-funneling nudges
  Fae smoothly around the corner into the gap (while dead-center hits on wide
  obstacles stop cleanly). In a tight gap or acute corner where opposing pushes
  fight, multi-constraint tangent and open-bisector sliding replaces pure-axis
  dead stops so characters glide smoothly through corridors. Followers and
  roaming critters move the same way.
- Navigation field & smart pathing (`src/core/nav.ts`, pure zero-cycle
  `src/core/nav-geom.ts` extracted in Milestone 326 / Track E19BO for
  `NAV_CELL_SIZE`, `NavField`, `BoundedPolygon`, `boundPolygon`,
  `signedClearance`, `findSpawnSeed`, `clearanceAt`, `gradientAt`,
  `nearestWalkablePoint`, `segmentWalkable`, and `stringPull` with identical
  `===` re-exports keeping `src/core/nav.ts` `< 420` lines and
  `src/core/nav-geom.ts` `< 260` lines; `src/shell/nav-steer.ts`,
  `src/render/nav-overlay.ts`, `tools/audit-navigation.ts`): a deterministic
  10-unit signed clearance field (`NavField`, zero trig) powers clearance-
  weighted A* with line-of-sight string-pulling (`findPath`), medial-axis
  gradient queries (`gradientAt`), and navigation auditing
  (`auditAreaNavigation`, `navigationQualityErrors` extracted into
  `src/content/area-connection-checks.ts` and re-exported identically from
  `src/content/area-checks.ts`, Milestone 230 / Track E19R). Crisp ground clicks/taps outside the
  near-player pet/rest radius (`isOverworldGroundTap` + `onTapGround` in
  `src/shell/overworld-pointer.ts`, guarding against accidental click-to-walk
  when hold-steering already walked Fae `> 20` px/units during the press,
  Milestone 183) walk Fae smoothly around obstacles along the corridor
  centerline, cancelling
  immediately on any manual directional/button input or overlay. Outdoor
  screen-transition pathways (`isPathwayExit` / `computePathwayVisuals` in
  `src/render/exit-markers.ts`, rendered in PixiJS world space by
  `src/render/nav-overlay.ts` under the watercolor paper grain; `AREA_EXIT_LABELS`
  and `MOUNTAIN_PATHWAY_AREAS` cover all 49 playable areas including PR
  `#75`/`#76`/`#77` expansion destinations, Milestone 352 / Track E19CC) blend
  biome-matched watercolor stepping-stone trails on the ground layer with
  hand-inked wooden directional trail signposts on `signLayer` (warm
  cedar-tan wood when unlocked, weathered lavender-wood when story-gated,
  cached per area and unlock state), while houses, stores, cottages, cabins,
  ladders, and indoor doors remain uncluttered with subtle proximity-only
  ground approach rings (`dist < 210`, max alpha `0.42`) and zero DOM
  exit-marker overlays, plus a warm watercolor destination ring while pathing
  (respecting `reducedMotion`); the dev hook exposes `navOverlay(visible?)` to
  toggle a live clearance/pinch heatmap overlay over the area painting.
- `content/tunables.json`: `walkSpeed` (240 units per second), `playerRadius`
  (14), and `walkCycleUnits` (126).
- **Spatial Puzzle Engine & Real Overworld Tools** (Milestone 193 / Elevation
  Track E5, Art Wave B1; pure core in `src/core/puzzles.ts`,
  `src/core/puzzles-queries.ts`, and pure zero-cycle prism/types module
  `src/core/puzzles-prism.ts` extracted in Milestone 317 / Track E19BI to keep
  `src/core/puzzles-queries.ts` `< 510` lines and `src/core/puzzles-prism.ts`
  `< 360` lines with identical re-exports, strict validator `src/content/puzzle-parsers.ts`
  and zero-cycle primitive/element parser module `src/content/puzzle-element-parsers.ts`
  extracted in Milestone 344 / Track E19BY so `src/content/puzzle-parsers.ts` stays
  `< 350` lines (and `src/content/puzzle-element-parsers.ts` `< 245` lines) with headroom
  for expansion puzzles,
  Pixi renderer `src/render/puzzles-render.ts` with modular puzzle FX &
  geometry helpers extracted into `src/render/puzzles-render-fx.ts` (Milestone
  230 / Track E19R), Harmony Flute Wheel dialog
  `src/ui/flute-wheel.{ts,css}`, permanent 12-frame `1024×768` alpha-WebP
  prop kit `public/assets/puzzles/puzzles.{webp,json}`, `123 KB`, PSNR
  `43.86 dB`, `art/recipes/puzzle-props.json`):
  - **Physical Overworld Tools:**
    - **Rainbow Lasso (`lasso` / `R` / `LB` / `.touch-lasso`):** fires a visible
      5-band pastel rainbow arc in Fae's facing direction (forgiving corridor,
      up to `260u`) to smoothly swing across gaps on `swing` grapple posts
      (16 ticks, moving party along), yank `post`/`lever` switches from afar,
      rotate `prism-mirror`s 90° clockwise, yank `lassoable` crates/rocks/snowballs
      toward Fae, or twirl playfully in open air (`miss`, 12 ticks).
    - **Blacklight Lantern Lens (`lantern` / `L` / `X`):** illuminates invisible
      `steppingStones` (making their `gapPolygon` / `overridesCrossing` walkable
      ONLY while lit within `lanternRange` or once permanently solved, safely
      nudging Fae out if switched off inside an unlit gap) and energizes
      `emitters` within `lanternRange` to trace pure axis-aligned crystal beams
      (`tracePrismBeams`, zero trig, up to 8 bounces across rotatable
      `ne`/`se`/`sw`/`nw` `mirrors`, blocked by pushables/walls) into `receivers`.
      Each `PrismBeamSegment` tags `requiresLantern?: boolean`: sunlight emitters
      (`requiresLantern: false`) shine without the lantern and render with a warm
      golden-amber solar tint (`SOLAR_BEAM_COLOR`), while Blacklight Lantern
      emitters (`requiresLantern: true`) keep their lavender-violet tint
      (`LANTERN_BEAM_COLOR` / `prismBeamColor`).
    - **Harmony Flute Wheel (`flute` / `F` / `RB` / `.touch-flute`):** when
      within `bell.radius` of a `ResonanceBellDef` (preserving `FLUTE_KNOT`
      and Toby's lullaby landmarks everywhere else), opens the opaque die-cut
      `.flute-wheel` dialog (`role="dialog"`, `aria-modal="true"`,
      `tabIndex="-1"`, `data-flute-wheel="open"`, with `aria-live="polite"` and
      `aria-atomic="true"` on `.flute-wheel-orbs`, Milestone 303 / Track E19BA),
      moving focus into
      `.flute-wheel` on open and restoring the prior focused element on close,
      with touch-safe `@media (hover: hover) and (pointer: fine)` button lift
      suppressed under both `@media (prefers-reduced-motion: reduce)` and
      `:root[data-reduced-motion="on"]` (Milestone 206 / Track E19E), accepting
      directional edges (`Up` Red / `Right` Yellow / `Down` Green / `Left` Blue)
      or direct taps (`input.choose` `0..3`) to match 3-note melodies, bloom
      vine bridges, harmonize seashells, or unseal shrines. **Milestone 348**
      elevates `src/ui/flute-wheel.{ts,css}` for full WCAG 1.4.1 non-color-only
      accessibility & polish: every `.flute-wheel-clue-dot` and filled
      `.flute-wheel-orb` renders its high-contrast directional triangle glyph
      (`fluteNoteGlyph`: `▲`, `▶︎`, `▼`, `◀︎`), completed clue steps dim via
      `.is-done` while the active next step shines with a golden `.is-next`
      pulse halo (flattened under both Reduced Motion guards); Fae's cached
      circular watercolor bust medallion (`.flute-wheel-portrait`, `32 px`
      desktop / `26 px` compact phone, `preloadPortraitMedallions()` on open)
      reacts live via `fluteWheelPortraitExpression` (`listening` ->
      `determined`, `matched` -> `happy`, `wrong` -> `worried`) beside the
      header title; a visible polite live status pill (`.flute-wheel-status`,
      `role="status"`, `aria-live="polite"`, `aria-atomic="true"`, formatted by
      `fluteWheelStatusText`) announces melody length, played note progress,
      gentle retries, and shrine awakenings; and unmodified `Digit1`–`Digit4`
      (surfaced via subtle `.flute-wheel-key` rim badges hidden under
      `:root[data-touch="on"]`) and `KeyB`/`Backspace` dismiss shortcuts route cleanly via
      `fluteWheelShortcutAction` (ignoring `Ctrl`/`Meta`/`Alt`/`Shift` combos, Milestone 377 / Track
      E19CT & Milestone 463 / Track E19ES; with full anti-double-dismiss hold-repeat absorption for
      `Escape`, `Backspace`, `KeyB`, and `KeyX` while open)
      while keeping `>= 44 px` touch targets across
      all 4 compass petals and `.flute-wheel-close` on `874×402` phones.
  - **Pushables, Sliding Snowballs & Companion Hold-Switches:** pushable crates
    and rocks move cleanly clamped to walkable/solid polygons; `slides: true`
    snowballs glide smoothly until hitting a solid or snapping onto an open
    pressure plate; standing beside or facing any displaced, non-sliding
    pushable in an area with unsolved puzzle goals offers a lower-priority
    `"Reset"` confirm action (`reset-pushable`) returning it cleanly to its
    home position (clearing any overlapping displaced pushables and nudging Fae
    clear if she stands on its home spot) without disturbing other placed
    pushables or companion-held plates; `companionHold: true` pressure plates
    allow Fae to press Confirm (`Hold` / `Call Back`) to station a party
    companion (softly preferring `preferredCompanion`, e.g., Jordan, with
    fallback to any other free companion) on the plate while remaining
    companions follow Fae. Plates with optional `requiredCompanion?: string`
    strictly require that named companion (ignoring Fae, other companions, and
    pushables, with no fallback). `PuzzleGoalDef` also supports optional
    `minPartySize?: number` (integer `>= 1`) gating goal completion on active
    companion count (`state.party.length`).
  - **Seven Retrofitted Signature Areas** (all existing golden-path Ink flows
    and all 74 prior sim scripts remain 100% compatible and bit-identical):
    `gym` (`gym-crate` + `gym-plate` + `gym-lever` -> `gym-supply-puzzle`),
    `trail` (`trail-stones` + `trail-grapple` + `trail-swing` -> `trail-crossing`),
    `cavern` (blacklight prism beam puzzle `cavern-emitter` -> 2 rotating mirrors
    -> `cavern-receiver` mirroring `cavern_bridge_lit`), `woods` (`woods-bell`
    3-note flute harmony blooming `woods-vines` -> `woods-vine-harmony`),
    `pass` (`pass-snowball` sliding snowball + co-op double pressure plates
    `pass-plate-jordan` & `pass-plate-snow` -> `pass-snowball-coop`),
    `island` (`island-seashell-bell` 3-note seashell flute harmony mirroring
    `island_shells_solved`), and `mist` (interactive 3-tool Enchanted Forest
    Seal ritual: Lantern `mist-lantern-stones` -> `found_mist_way`, Lasso
    `mist-gully-post` -> `rope_bridge`, Flute `mist-seal-shrine` -> `seal_open`
    + `mist-forest-seal`). Milestone 266 (Elevation Track E26) extends these
    primitives cleanly onto all three East Road coastal wilds areas with zero
    nav or sim-route drift: `lane` (`lane-crate` + `lane-plate` ->
    `lane-sunberry-cache`, `+12` coins), `crossing` (`crossing-brook-post`
    lasso pull + `crossing-brook-swing` lowering `crossing-log-bridge` ->
    `crossing-brook-shortcut`, `+14` coins), and `boardwalk` (Blacklight
    Lantern `boardwalk-lantern-stones` -> `boardwalk-seaglass-nook`, `+15`
    coins). `renderInfo().puzzles` exposes read-only
    `{ solved, activeBeams, fluteWheelOpen, lassoActive }`.
- **Living Cloverhollow Playground & World-Life Props** (Milestone 266 /
  Elevation Track E26, Art Wave D3; pure zero-DOM/zero-trig core in
  `src/core/playground.ts`, strict `Area.playground` validation in
  `src/content/area-parsers.ts`, Pixi renderer `src/render/playground-render.ts`
  with Pixi-free/DOM-free actor-override, vista, and lookup math extracted into
  `src/render/playground-math.ts` and re-exported identically in Milestone 268 /
  Track E19AI so `src/render/playground-render.ts` stays `< 430` lines,
  per-area lazy atlas `public/assets/props/playground/playground.{webp,json}`,
  `90 KB`, PSNR `43.73 dB`, `art/recipes/playground-props.json`):
  - All playground and stand props are non-blocking and placed in open meadow,
    beach, and pass clearings (`playground`, `bay`, `pass`), keeping Meadow
    Park uncluttered and keeping all 77 recorded sims and 23 QA save hashes
    bit-identical; transient `state.playground` omits itself when idle and
    strips cleanly on save/load and area transitions.
  - **Cloverhollow Playground (`content/areas/playground.json`, 1500x1000):**
    dedicated cozy town playground clearing (`land: "cloverhollow"`, zero wild
    critters, Cozy Rest Spot `playground-bench` at `(750, 225)` on the north
    bench, `meadow-park` music over `town-breeze` ambience, `town` weather &
    `MEADOW_AREAS` atmosphere, painted ground in
    `public/assets/areas/playground/ground.json`, `art/recipes/playground.json`)
    reached off Town Square's northwest cobblestone path behind Fae's house
    (`plaza` trigger `playground-path` at `x=435..525, y=250..290` ->
    `playground.plaza-path` at `(750, 880)` facing `up`; return trigger
    `plaza-path` at `x=605..895, y=945..1000` -> `plaza.playground-path` at
    `(478, 335)` facing `down`). Houses all four interactive playground props
    with generous non-overlapping spacing on the central lawn: rideable wooden
    `park-swing` at `(500, 390)` (`SWING`, rhythmic Confirm/Up/Down pumping with
    ascending chimes, drifting breeze petals, giggle sparkles/hearts, and
    cheering party beside the frame), companion `park-seesaw` at `(1000, 395)`
    (`SEESAW` or direct step-on auto-boarding at either seat end watching
    Maddie, Sue, or Jordan hop onto the opposite end to teeter-totter together),
    sunny coral `park-slide` at `(470, 635)` (`SLIDE`, 60-tick climb -> crest ->
    swoosh -> landing dust-puff & sparkle burst), and cozy `park-sandbox` at
    `(1015, 635)` (`DIG`, seeded deterministic shell & coin finds).
  - **Cloverhollow Playground Story Moments (`resolvePlaygroundStoryTrigger` in
    `src/core/playground.ts`, wired after `stepPlaygroundActivity` in
    `src/core/sim.ts`, Ink knots in `content/story/town/living_npcs_valley.ink`
    and journal entries in `content/story/systems/journal.ink`):**
    - *Sandbox Keepsake Errand (Flora's Lost Brass Seed Locket):* Ink variables
      `playground_locket_quest`, `playground_locket_found`, and
      `playground_locket_returned` (all default `false`). Talking to Flora
      (`npc_flora`) in Town Square offers `[Ask about the playground behind our
      house]` (`playground_locket_quest = true`). Completing a `park-sandbox`
      dig in `playground` opens `playground_sandbox_locket`
      (`playground_locket_found = true`) on dig `#2` (or dig `#1` when
      `playground_locket_quest` is already `true`), leaving existing single-dig
      runs unaffected. Returning to `npc_flora` unlocks `[Return her Brass Seed
      Locket]` (`playground_locket_returned = true`, `# gift: coins 12`,
      `# gift: snack 1`, `# sound: chime-yellow`).
    - *Swing Childhood Memory (`playground_swing_memory`):* Ink variable
      `playground_swing_memory_seen` (default `false`; distinct from the knot
      name per Ink rules). While swinging on
      `park-swing` in `playground`, reaching `pumps >= 3` and
      `amplitude >= 0.85` cleanly dismounts Fae onto `active.returnPoint` and
      opens `playground_swing_memory` once (`playground_swing_memory_seen = true`),
      recalling a sunset swing-set race and four-note countdown with a quiet
      classmate in a purple hoodie while strictly honoring §1.2 Milo secrecy
      (naming Milo only when `milo_revealed` is `true`).
  - **Bubblegum Bay & Pinecone Pass World Life (`content/areas/bay.json`,
    `pass.json`):** fluttering pastel pennant banners (`bay-pennant-gift`,
    `bay-pennant-boats`), sunlit beach `bay-sandbox`, cozy pine-wreath
    `pass-signpost` beside the Pass Souvenir Stand, and vintage brass
    `bay-binoculars` / `pass-binoculars` (`PEEK`, smooth `0.92x` panoramic
    `vistaFocus` camera sweep in `CameraDirector`, snapping cleanly at
    `zoom = 1` under Reduced Motion). `renderInfo().playground` exposes
    read-only `{ propCount, activeKind, activePropId, pumps, bounces,
    partnerId, vistaLabel }`.
- Transitions: entering a trigger fades out, loads the target area, places the
  player at the named spawn facing the given direction, and fades in. The
  target's art is prefetched as the fade-out begins and its tiles and prop
  atlases load concurrently, so the fade covers the load.
- Storybook area arrival banner (`src/ui/area-banner.ts`, `area-banner.css`,
  `src/ui/area-banner-theme.{ts,css}`, Milestones 85, 229 & 431, render/UI-only):
  on genuine area arrivals (never on initial
  boot, fixture resets, QA loads, or `harness`), once the door transition
  finishes, a die-cut parchment ribbon (`z-index: var(--z-hud)`,
  `pointer-events: none`, high-contrast `#47321f`/`#543d2a` on `#f7f2e3`,
  botanical leaf/star sprigs, `max-width: min(460px, calc(100vw - 220px))` to
  clear touch buttons on 874x402 phones while keeping enriched weather and Home
  Record eyebrows unclipped, shifting down cleanly below `.qa-badge` when a QA
  pack is active, setting `html[data-banner="open"]` while visible so
  `src/ui/qa.css` hides `.qa-touch-trigger:not([hidden])` on touch phones and
  deleting the flag immediately on hide (Milestone 244 / Track E19Y),
  reduced-motion guarded) glides in over 150 ticks (~2.5 s)
  showing the area's display title (`areaBannerInfo`) and its land region
  eyebrow (omitted when the land name matches the area name). Milestone 431
  layers pure zero-DOM `areaBannerTheme` (`src/ui/area-banner-theme.{ts,css}`,
  wired through `createAreaBannerTracker` in `src/shell/overworld-feedback.ts`)
  onto `.area-banner` via `data-biome` across all 6 canonical `WeatherBiome`
  palettes (`town` Meadow `#6b9e56`, `coast` Coast `#49a8c9`, `alpine` Alpine
  `#6c9ed4`, `woods` Woodland `#4f9460`, `enchanted` Enchanted `#9b78d6`,
  `indoor` Cozy Interior `#d49452`) — tinting the watercolor wash, inset border,
  dashed stitch, and botanical leaf/star sprigs while preserving high-contrast
  `background-color` (`>= 8.5:1`) — plus a cached single-row `.area-banner-tags`
  (`role="list"`, `aria-label="Area features"`, hidden when empty) surfacing up
  to 3 live micro-chips (`☕ Rest`, `🚌 Bus`, `🧩 N/M` / golden-mint
  `✓ N/N Puzzles`) that stay ultra-compact under `@media (max-height: 500px)`
  to preserve phone HUD clearance. **Milestone 478** pairs the banner with a
  persistent 54-Area Explorer Stamp Book (`src/platform/visited-areas.ts`,
  `localStorage["cloverhollow-visited-areas"]`, routed cleanly into
  `audio-scores` in `vite.config.ts` with zero circular chunk warnings,
  ignoring `"harness"` and deduplicating/sorting all visited playable area
  IDs): `createAreaBannerTracker` (`src/shell/overworld-postcards.ts`) marks
  departing playable areas silently and records arrivals via `markAreaVisited`,
  attaching `firstVisit: { count, total }` strictly on first visits and `null`
  on revisits so `.area-banner.is-first-visit` gleams with a subtle golden rim
  and `.area-banner-discovery` (`formatAreaFirstVisitLabel`, `★ FIRST VISIT ·
  N/54` or `★ ALL 54 AREAS EXPLORED!`, hidden strictly on revisits) cleanly
  above `.area-banner-region`. When an optional
  `AreaBannerContext` (`{ weather?, homeRecord? }`) is supplied by the shell
  (`src/shell/overworld-feedback.ts`, `src/main.ts`), the eyebrow weaves in a
  non-default suffix separated by ` · ` (or standing alone when the land matches
  the area): `♪ <Track Title>` when `homeRecord` is pinned in a
  `HOME_RECORD_AREAS` room (`bedroom`, `clubhouse`, e.g. `"The Forest · ♪
  Cloverhollow Jubilee"`), or the active outdoor `weatherLabel(weather)` when
  `weather !== "clear"` outside indoor biomes (e.g. `"Cloverhollow · Rainbow
  Sunshower"` or `"Rainbow Sunshower"` at Bubblegum Bay); default `"clear"`
  skies and unpinned rooms keep the legacy eyebrow byte-identical. It hides
  immediately on dialogue, battles, arcade close-ups, journal, title/QA
  overlays, finale, or another transition.
- Area triggers use `{ id, polygon, target: { area, spawn } }`. A trigger fires
  only when the player centre crosses from outside to inside. During the
  `doorFadeTicks` (18 ticks) fade-out and fade-in phases, input is ignored and
  motion is idle. The core state stores `transition: null` or
  `{ target, phase: "out" | "in", elapsed }`; the area and spawn switch at the
  boundary between phases.
- A trigger may need a story variable: `requires: { variable, knot }`. While
  the Ink variable isn't true, crossing in plays `knot` as a dialogue (like an
  interaction) instead of starting a transition; Fae stands in the doorway, so
  it plays again only after she steps out and back in. Once the variable is
  true, it's an ordinary door. A trigger may also declare a post-boss exit guard
  `requiresAfterBoss: { critter, variable, knot }` (parsed and validated by
  `parseArea`, enforced by `triggerLock` in `src/core/sim-state.ts`, and
  mirrored in `areaWayfinderEdges` in `src/core/wayfinder-graph.ts`): before
  `state.critters[critter] === "calm"` the exit remains open (allowing retreat
  to heal or prepare), whereas once the boss is calmed and `variable` is still
  not true, crossing in blocks the exit and plays `knot` reminding Fae to open
  the glowing boss treasure chest (`cavern-heart` `cavern-resonance` + `cavern-warp`
  requiring `prism_tuning_fork`, `mill-loft` `mill-gearhouse` requiring
  `mill_bell_keepsake`, and `grotto-heart` `grotto-vault` requiring
  `sea_glass_pearl`; their keepsake interactables use the `"Open"` prompt and
  are prioritized by Guiding Butterfly / Ask Maddie right after calming the
  boss). The core reads variables with
  `inkVariable(story, ink, name)`. The school's front doors need `hall_pass`
  during class.
- Content validation requires trigger targets and spawns to exist, trigger
  polygons to be reachable, and every spawn to be at least twice the player
  radius outside every trigger. Door spawns face away from the doorway into
  their destination area. The plaza fixture starts near its fountain.
- Every area spawn must have a valid slot for every roster member, chained:
  member 0 at Fae's heel (or behind her, or on one of the two perpendicular
  sides), member i at member i-1's, each with the follow radius clearance and
  two radii clear of Fae and the members ahead (`partySlots`; member 0 retains
  its original heel and perpendicular candidates, while chained members get
  additional diagonal heel candidates before rear fallbacks plus wide
  shallow-vertical fallback offsets tried only if all earlier candidates fail,
  ensuring narrow spawns like `mist.field` fit a 6-member party without
  shifting any 1-to-5-member placement; the area checks
  test the whole roster so any party fits). At a door switch every member is
  placed in its slot, its trail resets to `[slot, leader]`, and everyone is
  frozen.
- Prototype areas: `bedroom` (from `hero_house_bedroom.png`), `kitchen`
  (the downstairs family room), `plaza` (from `town_center_plaza.png`), and
  `park` (Meadow Park, from `meadow_park_environment.png`), `school` (the
  school hallway, from `school_interior.png`), and `bay` (Bubblegum Bay, from
  `beach_cove_environment.png`). The house is wired bedroom door to the
  kitchen's stairs, the kitchen's front door to the plaza, and the plaza's
  house door back to the kitchen; the plaza's lower-right cobbled path leads to
  the park, the lower-left path to the school's front doors, the northwest
  cobblestone path behind Fae's house to `playground` ("Cloverhollow
  Playground"), and the east road
  (its doorway at the plaza's right edge, x 1600-1625, y 500-610) through three
  2520x1080 open-world coastal route areas (`lane` "Sunberry Lane", `crossing`
  "Willowbrook Crossing", and `boardwalk` "Salt-Marsh Boardwalk", totaling 7,560
  logical units across ~6 desktop screens) to the bay, and each leads back. The
  east road `requires` `bay_road_open` (knot `bay_road_closed`): Fae walks the
  east road to the bay once both Ms. Rowan (`art-teacher`) and Chef Mateo
  (`taco-chef`) are calmed at the end of Act 1.
  The kitchen's front door `requires` `dreaming` (knot
  `front_door_morning_notice`), so it's shut only in the morning (section
  7.4).
- Every room is an open cutaway, a diorama with no front wall: its doors
  stand on its back and side walls, or its floor runs off the painting's
  edge. The school hallway's front doors are glass double doors at the left
  end of its back-left wall (trigger `front-doors`, a band along the whole
  painted door, to `plaza.school-path`; spawn `front-doors` (290, 625)
  facing down, by the doormat).
- Bubblegum Bay: a sandy cove with a dock reaching into the water, palms, a
  blank sign, and a picnic under an umbrella. Fae arrives on the path at the
  left edge (spawn `plaza-road`, (180, 545) facing right). Its floor is the
  sand and the dock's planks between the rails; it was traced against a map of
  the painting itself (`tools/art/paint-map.ts`, checked by
  `tests/unit/bay-paint.test.ts`). The dock's near (south) rail is one prop,
  `dock-rail-south`, footed along its posts' feet, so it sorts column by
  column in front of Fae on the planks; the far rail stays in the painting and
  is never drawn over her (`tests/unit/bay-depth.test.ts`). Sue fishes at the
  dock's far end (a person, `npcs`, until she joins).
- Pinecone Pass: a snowy mountain clearing with trails, a lodge, cocoa stand,
  snowman, ski lifts, and a bus stop. Fae arrives at `pass.bus`; the plaza's
  standing bus stop prop is an `npcs` entry at the star sign, with a solid
  footprint and a `Look` prompt. The pass stop returns to `plaza.bus-stop`.
  The placeholder `harness` area stays for deterministic tests (fixture
  `harness`). Areas have a display `name` (the title's Continue line).
- The plaza's north storefronts host three active shops: the bakery (`bakery` at
  (1180, 420), selling plain snacks for 5 coins), the Grocery Market (`grocery`
  at (655, 345), knot `grocery`, selling `Orchard Apple` and `Fish Cracker` for
  8 coins each), and the Ice Cream Shop (`ice-cream` at (895, 340), knot
  `ice_cream`, selling `Berry Swirl Cone` for 10 coins and `Cozy Cocoa Sundae`
  for 12 coins). Regional souvenir stands extend specialty treats across the
  bus line (Milestones 91–92): Bubblegum Bay's coastal shopkeeper NPC (`bay-keeper`
  in `content/characters.json`, scale `0.43`, adult portrait in `src/ui/portraits.ts`,
  at (785, 455), knot `bay_souvenirs`, `Bay keeper`) sells `Sea-Salt Taffy` for 9
  coins, and Pinecone Pass's mountain shopkeeper NPC (`pass-keeper` in
  `content/characters.json`, scale `0.43`, adult portrait in `src/ui/portraits.ts`,
  at (1190, 910), knot `pass_souvenirs`, `Pass keeper`) sells `Maple Pine Brittle`
  for 11 coins.
  Buster the Bus Driver (`buster` in `content/characters.json`, scale `0.41`,
  adult portrait in `src/ui/portraits.ts`, warm baritone triangle voice in
  `src/platform/voices.ts`) stands beside the plaza's Star-Line bus stop at
  (515, 780) (knot `buster`, `Talk`) and hands Fae his Star-Line Stamp Card
  (`buster_quest`): visiting `bay_souvenirs` stamps `stamp_bay` (`chime-blue`)
  and `pass_souvenirs` stamps `stamp_pass` (`chime-green`) for free, and
  returning to Buster awards `+25` coins, `+2` snacks, and his Golden Star-Line
  Whistle keepsake (`buster_reward`, `chime-yellow`) recorded in the journal
  and `club_chest`. Specialty treats are authored in `content/treats.json` and
  validated at load (`parseTreats`): unique valid ids, positive integer
  `price`/`energy`/`calm`/`favouriteCalm` (`favouriteCalm >= calm`), and
  non-empty `favourites` species lists covering every critter species in the
  game (six treats total).
- Living World Landmarks (Milestone 94):
  - **Nurse Holly's Clinic Care** (`nurse` stitch `thanks` in
    `content/story/main.ink`): keeps the pre-`hall_pass` hall-pass quest
    byte-identical; once `hall_pass` is true, Nurse Holly reacts to story
    progress (`milo_revealed` / `calmed("hooded-kid")`, `calmed("principal")`,
    `art_open` / `calmed("art-teacher")` / `has_flute`, or a warm default
    check-in) and offers a free cozy apple-juice & cracker pack (`+2` snacks,
    `chime-green`) via sticky choice whenever `snacks() < 2`, or a warm
    stocked-backpack check-in when `snacks() >= 2`.
  - **Bubblegum Bay Boat Rental** (`bay-boats` interactable in
    `content/areas/bay.json` at `(1350, 650)`, knot `bay_boats`, prompt
    `Look`): free community pastel rowboats beside the south pier rail with
    reactive companion banter (`sue_joined`, `jordan_joined`, `pup_with_me` /
    Maddie). The first sunny cove cruise sets `bay_boat_charm = true`, awards
    `+10` coins (`chime-blue`) for finding a Sea-Glass Clover, and logs a
    Journal note; revisits cruise peacefully without repeating coins. Once
    `sue_joined` holds, choice 1 (`[Row out to Starlight Island!]`) glides
    across Bubblegum Bay to `island.pier` with `chime-blue`.
  - **Pinecone Pass Wildlife Sanctuary** (`pass-sanctuary` interactable in
    `content/areas/pass.json` at `(1400, 640)`, knot `pass_sanctuary`, prompt
    `Look`): carved pine trail board tallying Fae's calmed mountain and
    woodland species (`hamster`, `penguin`, `owl`, `squirrel`, `lamb`,
    `hedgehog`, `bat`, `crystal-mole`, out of 8). Calming at least 3 species
    awards a one-time Sanctuary Ranger Basket (`sanctuary_gift = true`, `+12`
    coins, `+2` snacks, `chime-yellow`) and logs a Journal note; reaching 8 of
    8 adds a valley celebration line.
- The arcade (Milestone 29): `arcade`, "Cloverhollow Arcade", a 1200x800
  painted cutaway from `arcade_interior.png` (arcade cabinets, the ticket
  counter, a claw machine, a skee-ball lane, a gumball machine). Its door is on the back-left
  wall: trigger `door` to `plaza.arcade-door`, spawn `door` (270, 535) facing
  right. The plaza's trigger `arcade-door` (the storefront's door, x
  1385-1440, y 455-500) leads to `arcade.door` and `requires` `club_open` (knot
  `arcade_closed`, the locked door); spawn
  `arcade-door` (1412, 560) faces down. Mr. Pip, the arcade keeper, is its
  set piece at (630, 392), at the left end of the ticket counter. Look
  points: `claw-machine` (prompt `Play`, at (908, 477), the left of its
  front, clear of the lane), `ticket-counter`, `star-racer` (a back-row
  cabinet), `boop-a-mole` (prompt `Play`, at (290, 462), the front of the
  first cabinet, Milestone 46), `comet-cruise` (prompt `Play`, at (366,
  433), the front of the teal second cabinet, Milestone 59), and `skee-ball`
  (prompt `Play`, at (850, 593), on the lane's foot near its left corner, so
  Fae plays from its left).
  Since Milestone 58 the room is nearer its concept
  (`art/recipes/arcade-concept-edits.json`): neon "ARCADE" (pink) and "PLAY"
  (teal) on its walls, "TICKETS" on the counter and "CLAW" on the claw
  machine. Milestone 61 rearranged it (`art/recipes/arcade-rearranged.json`):
  the skee-ball lane stands in the back-right corner, its hood against the
  wall in front of the claw machine's right side and its foot toward the
  middle of the room; one big red gumball machine, kid height, stands at the
  front corner facing into the room (its plain back to us); the floor between
  them stays open. The lane's first place on the front-left floor (Milestone
  45), the rocket cabinet and the gumball machine beside the claw machine
  (Milestone 58), and the three gumball machines on stands are gone: their
  floor is the approved painting's again, and the lane's hood was painted
  where the stands were.
- Story time (Milestone 30): the school hallway's classroom door (trigger
  `classroom-door`, the porthole door on the back-left wall) leads to
  `classroom.door` and `requires` `story_time` (knot `classroom_closed`);
  spawn `classroom-door` (700, 450) faces down. Ms. Maple in the hall is
  `visibleWhile` `maple_in_hall` (she goes in at story time). The kid in the
  purple hood (person `hooded-kid`, knot `hood_glimpse`, a single back view)
  stands at the east end of the hall while `hood_waiting`, by the gym doors.
  `classroom`, "Ms. Maple's Classroom", is a 1200x800
  painted cutaway: its floor a diamond, the door on the back-left wall
  (trigger `door` to `school.classroom-door`, a band along the whole painted
  door; spawn `door` (280, 535) facing right). People: Ms. Maple (`teacher`,
  knot `classroom_teacher`) at (850, 470) by the reading corner, Milo (knot
  `milo`) at (520, 610), and Rosie (knot `rosie`) at (270, 470) by the door.
  Look points: `art-wall`, `cubbies`, and `reading-corner`. Its props
  (section 6.2) are each desk with its chair, the teacher's desk, the cubbies,
  the bookshelf, and the two beanbags; the strip under the wall-hung
  chalkboard is a blocker.
- The gym (Milestone 31): its double doors are in the east hall (below),
  locked until `pe_time` (knot `gym_hall`). Ms. Maple sets `pe_time` the first time Fae talks to her in the classroom
  after glimpsing the hood (`saw_hood`): story time is over. If Fae hasn't
  heard her dragon story yet, she reads it first, in the same talk. `gym`,
  "School Gym", is a 1400x900 painted cutaway in the school's style (no
  concept sheet): a honey-wood court, double doors on the
  back-left wall (trigger `door` to `east-hall.gym-doors`, a slanted band along
  the whole painted door; spawn `door` (350, 650) facing right), a basketball
  hoop, a climbing rope with a bell, a bin of bouncy balls, the blue mats,
  bleachers, a bench pair, and the back door to the playing field (trigger
  `back-door` to `field.gym`, `requires` `recess`, knot `back_door`, the shut
  door; spawn `back-door` (960, 490) facing down). Coach Ash, the
  PE teacher (`coach`, knot `coach`), stands at (560, 720). Look points:
  `hoop`, `ball-bin`, and `climbing-rope`. The gym pup is its set
  piece at (850, 650), out on the court. Its props (section 6.2) are the
  bleachers, the ball bin (footed on its four wheels), the mats, and the
  bench pair; blockers fill the pocket behind the mats, the gaps too narrow
  to walk through between the bench pair, the bin, and the bleachers, and
  the floor's front edge under the bench pair.
- The lasso (Milestone 31) is a story item, `has_lasso`, not a button: Coach
  Ash lends it for his clipboard on the hoop and lets Fae keep it. A Look
  point's knot checks it (the gym's `hoop`), so a lasso spot needs no engine
  support until one changes the world (a lever, a gap).
- The east hall (Milestone 38): the hall's floor runs off the painting's east
  edge into it. Trigger `east-hall`, a band along that whole edge (x
  1330-1355, y 614-795), leads to `east-hall.west`; spawn `east-hall` (1250,
  700) faces left. `east-hall`, "East Hall", is a 1400x800 painted corridor in
  the hall's style. Fae comes in at its west end (trigger `west`, the wedge
  where its floor runs off the left edge, back to `school.east-hall`; spawn
  `west` (260, 620) facing right, so the whole party lines up behind her). On
  its walls: the gym's double doors (trigger `gym-doors` to `gym.door`,
  `requires` `pe_time`, knot `gym_hall`; spawn `gym-doors` (220, 575) facing
  right), the music room door (trigger `music-door` to `music.door`,
  `requires` `music_time`, knot `music_closed`; spawn `music-door` (500, 450)
  facing down), and the art room's door with a palette sign (Look point
  `art-room`, knot `art_room`; once open, trigger `art-door` to
  `art-room.door`, `requires` `art_open`, knot `art_room`; spawn `art-room`
  (760, 380) facing right). Its props are the lockers, the bench, and the art
  room's door (`art-room-door`, hidden by default and `open` while `art_open`,
  cut from `east-hall-art-open.png`, with no footprint); a blocker fills the
  pocket under the wall fountain.
- The music room (Milestone 38): `music`, "Music Room", a 1200x800 painted
  cutaway on the classroom's frame. Its door is on the left back wall
  (trigger `door` to `east-hall.music-door`; spawn `door` (280, 545) facing
  right). Ms. Willow, the music teacher (`music-teacher`, knot
  `music_teacher`), stands by the piano at (735, 410). Look points: `piano`,
  `song-poster`, `music-window`, `instrument-shelf`, and the `xylophone`
  (prompt `Play`). The music bird, a bluebird set piece, flutters at (560,
  620). Its props are the xylophone, the piano with its bench, and the
  instrument shelf.
- The flute (Milestone 38): Coach Ash's thanks set `music_time`. Ms. Willow
  tells Fae how the class song starts, red, yellow, blue (`song_start`); the
  kid in the purple hood scribbled over the rest. A calm music bird has
  dropped her mallet (`calmed("music-bird")`), and listening to it
  (`heard_bird`) gives the last note: red. The xylophone takes four bars from
  the choices Red, Yellow, Green, and Blue (or Stop), each line carrying its
  bar's `sound:` tag, then judges the song: red, yellow, blue, red earns Ms.
  Willow's very first flute, the painted wooden one (`has_flute`), which Fae
  plays once (`sound: flute`); a wrong song ends with a hint. After that the
  xylophone is free play. From Milestone 47, once Fae has the flute, F, RB/R1,
  or the touch flute button (`.touch-flute`, painted wooden flute SVG) plays it.
- The clubhouse kitchen (Milestone 52): once the club is claimed, Mom gives it
  her old microwave and her old toy chest, first thing when Fae talks to her
  (`mom.kitchen`: `has_microwave`, `has_chest`). Both are added props in the
  clubhouse (section 6.2), cut from an edit of its painting
  (`clubhouse-kitchen.png`): the microwave on the fridge (prop `microwave`,
  sorted just in front of it) and the chest on the floor under the drawings
  (prop `chest`, solid), each `there` while its variable. Once the microwave's
  given, Mom's freezer (the kitchen's `fridge` look point) gives a box at a
  time: dino nuggets (`has_nuggets`) or mac n cheese (`has_mac`). With a box,
  the clubhouse fridge's look point offers to cook it (`play: cook-nuggets 0`
  or `play: cook-mac 0`, the cooking game, section 8.2; the box used up,
  `meals_cooked` up by one) or to open the fridge as ever. The chest's look
  point (`chest` at (410, 452); the drawings on the wall before the chest
  comes) shows what Fae has found, oldest first, each from the variable that
  says she found it: the pup's purple thread (`pup_calm`), the note from under
  the comics (always: the club is claimed), the hooded kid's marker
  (`saw_hood`), the Star Racer token (`stash_found`), the pond's tin
  (`pond_tin`), the treasure map (`has_map`), a bow from Rosie's kite
  (`kite_returned`), the golden acorn (`acorn_found`, Milestone 60), and
  Buster's Golden Star-Line Whistle (`buster_reward`, Milestone 91). The
  journal tells of the freezer, the box in hand, and the chest.
- Lasso spots (Milestone 49): once Fae has Coach Ash's lasso, three things
  are stuck out of reach, each an added prop (section 6.2) shown while
  `has_lasso` and hidden again once it's down. In Meadow Park, Rosie's kite
  hangs on the play tower (prop `kite`, state `stuck`; look point `tower` at
  (1040, 548)): lassoed down (`kite_seen`, `kite_down`), it goes back to Rosie
  in the classroom, after her first talk, for her six arcade coins
  (`kite_returned`, `gift: coins 6`). At Bubblegum Bay, a bottle bobs past the
  dock's end (prop `bottle`, state `bobbing`; look point `dock-end` at (1540,
  315)): reeled in (`bottle_seen`, `has_map`), it holds a treasure map, and
  digging between the two palms by the big log (look point `palms` at (1600,
  960)) finds twenty coins (`treasure_found`, `gift: coins 20`). At Pinecone
  Pass, the cocoa seller's scarf is caught on a lift chair (prop `scarf`, state
  `stuck`; look point `ski-lift` at (500, 412)); she misses it at the stand,
  and lassoed down (`scarf_seen`, `scarf_down`) and given back, it's a mug of
  cocoa on the house (`scarf_returned`, `gift: snack 1`). The journal tells
  each errand from when it's seen, then how it ended. Each placement's rules
  are `default` while its down variable, then the shown state while
  `has_lasso`.
- The Misty Path (Milestone 53) is area `mist`, named "Misty Path", in the
  `enchanted` land, 1650x1100 units. Its `field`, `stones`, and `forest` spawns
  are the field path, stepping-stone landing, and forest side of the seal. Its
  field trigger returns to `field.mist`. The `mist-band` crossing opens with
  `found_mist_way`, and `gully` opens with `rope_bridge`. Four bluebell glows
  lead to `mist_flowers`; reading the last one sets `found_mist_way` and uses a
  `travel:` line to move Fae to `mist.stones`. Look points are `mist-band`,
  `gully-posts`, and `seal`; the gully point pulls the bridge with `has_lasso`.
- The seal has red, yellow-green, and blue bell flowers. Its choices are Red,
  Yellow, Green, Blue, and Stop. The class song is red, yellow, blue, red. A
  wrong tune gives a hint. The four note lines carry `flute-red`,
  `flute-yellow`, `flute-green`, and `flute-blue`; the right tune sets
  `seal_open` and shows the open seal for Milestone 54. The journal tells each
  stretch as it opens. The map shows Enchanted Forest as `???` until Fae finds
  the Misty Path or enters that land.
 - The Misty Path's east arch mouth extends the walkable floor to x 1350 around
   y 530 to 625. Its thin `forest` trigger leads to `enchanted.mist` and requires
   `seal_open`, playing `mist_seal` while the seal is shut.
 - The Enchanted Forest (Milestone 54) is area `enchanted`, named "The Enchanted
   Forest", in the `enchanted` land, 1650x1100 units. Its `mist` spawn is the
   forest side of the seal. Its `mist-door` trigger returns to `mist.forest`.
   The Misty Path's `forest` trigger leads here and requires `seal_open`.
  - The forest has the hooded-kid battle set piece and four fairies: lavender, mint,
   sky, and peach. The lavender fairy's `fairy_lavender` knot alone sets
   `heard_wish`. The pond and Ancient Tree are look points, with their after-
    lore lines unlocked by that variable. Walking into the kid starts its battle;
    its calm `milo_calm` knot reveals Milo and has a short `again` line on later
    talks. No line before the soothed reveal names Milo. Seven ambient entries draw the butterflies and fairy lights from
   the tick, and `renderInfo().ambient` exposes the seven current flyers.
 - The forest's `forest_fizzy` variable starts true. `tree-scribbles`, the
   scribbled stones, and `pond-fizz` are chaos overlays with restored default
   states. Milestone 55 clears `forest_fizzy` as part of the calm-down.
 - The forest kit includes the painted lower-right stone and the chaos overlays
   as added props. Props use `flat` where nobody can stand behind what they are
   painted on. The scoped opt-in `"key": "bright"` selects dark-purple paint's
   bright key colour; it is not a global art-pipeline setting.
 - The forest journal notes cover the fairies, the fizzy pond, the dreaming tree,
   and the kid's secret forest, newest first as each clue is found.
- Flute friends (Milestone 47): once Fae has the flute, a calm Pond Pup's
  talk (`pup_calm`, after its first) offers Pet him and Share a snack; doing
  both, in either order, makes the pups her friends (`pup_petted`,
  `pup_fed`, `pup_friend`; a snack shared is `feed: snack 1`, and without one
  Fae says where snacks come from). Then a calm pup greets her as an old
  friend. The `flute` knot calls the Pond Pup (`pup_with_me`, so he joins)
  or sends him home; before she has a friend, nobody comes, yet. The park's
  pond is a look point (`pond` at (930, 838), its south rim): something
  glints at the bottom (`pond_seen`), out of reach; with the Pond Pup along,
  "Fetch, boy!" sends him swimming for an old tin of twelve coins
  (`pond_tin`, `gift: coins 12`), once. The journal tells of the tin, the
  glint until then, and the friend, on top.
- A second flute friend (Milestone 60): the Acorn Squirrel, the Cliffside
  Trail's recurring squirrel, bonds the pup's way. Once Fae has the flute, a
  calm squirrel's talk (`squirrel_calm`, after its first) offers Scratch his
  chin and Share a snack; both, in either order, make him her friend
  (`squirrel_petted`, `squirrel_fed`, `squirrel_friend`). Then a calm
  squirrel greets her as an old friend. The `flute` knot offers a call or a
  send-home for each friend (the pup's, then the squirrel's, then Just play),
  so with only the pup a friend its choices are what they were, and both
  can come along at once. In the Whispering Woods, the big west oak's painted
  knothole has a look point at the oak's foot (`knothole` at (400, 635)):
  something rattles inside (`knothole_seen`), too high to climb and too small
  for a hand, and no place for a lasso; with the Acorn Squirrel along, "Up
  you go!" sends him up for a golden acorn and a pile of hazelnuts
  (`acorn_found`, `gift: snack 3`), once. The journal tells of the acorn, the
  knothole until then, and the friend, above the pup's notes.
- A third flute friend & collectible Star Gems (Milestone 80): Ribbon Bunny,
  the recurring trail and hills bunny, bonds like the pup and squirrel. Once
  Fae has the flute, a calm Ribbon Bunny's talk (`bunny_calm`, after its first)
  offers Smooth her ribbon (`bunny_petted`) and Share a snack (`bunny_fed`,
  `feed: snack 1`, or a snack hint when `snacks() == 0`); both, in either
  order, make her Fae's friend (`bunny_friend`). Revisit greets Fae as an old
  friend. The `flute` knot appends Call Ribbon Bunny / Send Ribbon Bunny home
  (`bunny_with_me`) after the pup and squirrel choices (leaving earlier choices
  unchanged when `bunny_friend` is false). Seven collectible Star Gems
  (`gem_park`, `gem_bay`, `gem_trail`, `gem_pass`, `gem_cavern`, `gem_woods`,
  `gem_hills`, counted by pure `starGemsFound` in `src/core/journal.ts` and
  `gem_count()` in Ink) hide across seven areas, each awarding `+5` coins and a
  chime:
  1. Meadow Park (`park-gem-glow`, `park_gem`): blacklight lantern glow in the
     north meadow (Amethyst Star Gem, `chime-blue`).
  2. Bubblegum Bay (`bay-gem`, `bay_gem`): east tide pool surf, fetched by Pond
     Pup (`pup_with_me`, Aqua Star Gem, `chime-blue`).
  3. Cliffside Trail (`trail-gem`, `trail_gem`): rocky cliffside burrow, fetched
     by Ribbon Bunny (`bunny_with_me`, Citrine Star Gem, `chime-yellow`).
  4. Pinecone Pass (`pass-gem`, `pass_gem`): high snow-dusted pine branch,
     reeled down with Coach Ash's lasso (`has_lasso`, Frost Star Gem,
     `chime-blue`).
  5. Crystal Cavern (`cavern-gem-glow`, `cavern_gem`): blacklight lantern glow
     on the east crystal grotto floor (Prism Star Gem, `chime-red`).
  6. Whispering Woods (`woods-gem`, `woods_gem`): mossy east tree hollow,
     fetched by Acorn Squirrel (`squirrel_with_me`, Amber Star Gem,
     `chime-yellow`).
  7. Clover Hills (`hills-gem`, `hills_gem`): meadow boulder clover burrow,
     fetched by Ribbon Bunny (`bunny_with_me`, Clover Star Gem, `chime-green`).
  Uncollected Star Gems shimmer in the overworld via pure
  `evaluateStarGemGlints` (`src/render/overworld-render.ts`, Milestone 120),
  rendered on `emissiveLayer` by `OverworldEffectsController`
  (`src/render/overworld-effects.ts`): an additive pastel halo cycling smoothly
  across lavender (`0xd4b2ff`), aqua (`0x9be7f2`), and butter-gold (`0xffe58f`,
  steady `0xffe58f` at `haloAlpha: 0.42` under Reduced Motion) paired with a
  rotating bespoke 48x48 hand-inked 4-point storybook star sparkle charm
  (`starGemCharm` in `src/render/vfx-textures.ts`, Milestone 121: golden-cream
  radial fill `#fffdf0` -> `#ffe37a` -> `#f4b93a`, warm cocoa-brown ink outline
  `#47321f`, ivory center glint dot, drawn at `starScale * 1.15`, stationary
  under Reduced Motion). The five open-air interactable gems shimmer whenever uncollected;
  the two blacklight-secret glow gems (`park_gem`, `cavern_gem`) shimmer only
  while Fae's lantern is active (`state.lantern === true`), and all glints hide
  during battle, arcade, `harness`, or once collected.
  Grandpa Barnaby (`barnaby` in Bon Appetit Cafe) celebrates Fae's gem count,
  awarding `+15` coins (`gem_reward_3`, `chime-yellow`) at 3+ gems and `+50`
  coins, `+2` snacks (`chime-red`), and the Rainbow Star Geode keepsake for
  `club_chest` (`gem_reward_all`) when all 7 are found. The journal records
  Ribbon Bunny's friendship, Star Gem progress, and the Rainbow Star Geode.
- Peekaboo check, Starry Owl & Chef Mateo (Milestone 81):
  - First-class battle burst check `kind: "peekaboo"` (`PeekabooSpec`:
    `ticks` 1..180, `goal >= 1`, `warningTicks >= 1`, `graceTicks >= 0`,
    non-empty sorted non-overlapping `peeks: { start, end }[]` with safe ticks
    `>= goal`; disallowed on Soothe/friend commands; zero extra PRNG draws
    beyond the burst `bigChance` roll). Holding confirm while the critter looks
    away (`"safe"` or `"warning"`) increments `progress`; holding confirm at or
    past `start + graceTicks` inside an unspotted peek marks that peek spotted
    and nudges `progress` back by 8. Cleanly freezing through a peek's end
    increments `peeksCleared` (triggering `battle-beat`). Reaching `goal` with
    zero spots wins early (`"great"`); on timeout, zero spots at `goal` is
    `"great"`, at most 1 spot at `ceil(goal * 0.55)` is `"good"`, else `"miss"`.
    `gentleCheckSpec` widens `warningTicks` (+6, cap 28), `graceTicks` (+5, cap
    10), and softens `goal` (`round(goal * 0.78)`, floor 20 when `goal >= 20`).
    Rendered as a die-cut sticker overlay above Fae (`battleCheckGeometry`
    `kind: "peekaboo"`, `battle-peekaboo` gallery state) with inline SVG eyes
    (`"LOOKING AWAY · HOLD!"`, `"TURN SOON..."`, `"WATCHING · FREEZE!"`), a
    cream progress bar to a gold star, and peek dots; choreography tiptoes Fae
    forward while safe, freezes her low when watching, and snaps the critter
    wide-eyed tall while watching.
  - Starey Owl / Starry Owl (`moon-owl`, Lv 9, 160 calmMax, 6 energyMax, 25
    coins, 80 XP, sticker `starry-owl`): Act 3 Whispering Woods Peekaboo
    mini-boss summoned in the quiet southeast clearing (`moon-perch` Look point
    once `clubhouse_claimed`, setting `moon_owl_out` with `chime-blue`). Calm
    talk (`moon_owl_calm`) gifts the Moon Feather keepsake in `club_chest` and
    hints toward Clover Hills (never names Milo); required alongside
    `clubhouse_claimed`, `fridge_fixed`, and `garden_planted` before Misty Path
    stepping stones light.
  - Fizzy Chef Mateo / Chef Mateo (`taco-chef`, Lv 6, 160 calmMax, 6 energyMax,
    25 coins, 70 XP, sticker `taco-chef`): Act 1 Clover Hills Taco Truck
    Talk mini-boss (`canRun: true`, dust-cloud `chain` bursts, `talkAt: 85`,
    3 graded Talk knots `mateo_talk_1`..`3` referencing Bon Appetit's Tuesday
    crispy tacos chalkboard, Principal Bell's lunch announcement, and sharing
    snacks with friends, never naming Milo) summoned via `taco-flyer`
    (`taco_chef_out`). Calm talk (`taco_chef_calm`) gifts 2 snacks
    (`mateo_snacks_given`) + Golden Taco Badge keepsake in `club_chest`,
    sells crispy taco snacks for 4 coins (`buy: snack 4`), and opens
    `bay_road_open` alongside Ms. Rowan.
  - Sticker catalogue expands to 24 slots (`starry-owl`, `taco-chef`);
    Favourite Treats add `moon-owl` (`orchard-apple`, `cocoa-sundae`) and
    `taco-chef` (`berry-cone`, `fish-cracker`).
- The lodge keeper (Milestone 57): once Fae has calmed a hamster at Pinecone
  Pass (`calmed("hamster")`, its sticker), the lodge's note leads on
  (`lodge_door.back`): a snowball whizzes past, and its keeper, Mrs. Flurry,
  is home and fizzy (`keeper_back`), a set piece on her porch. Calmed, she
  tells of her runaway hamster Biscuit and the hooded kid's soda, and opens
  the lodge (`lodge_open`): its door is open (the pass's added prop
  `lodge-door`, state `open`, cut from `pass-lodge-open.png`), and walking
  into it (trigger `lodge`, `requires` `lodge_open`, knot `lodge_door`; spawn
  `lodge` (1195, 545) facing down) goes in. The journal tells of her fizzy,
  then calm.
- The art teacher (Milestone 63): once Fae has found the hooded kid's stash
  (`stash_found`), purple paint seeps under the art room door
  (`art_room.paint`), and reading it brings the art teacher, Ms. Rowan, out
  into the east hall, fizzy (`art_teacher_out`), a set piece. Calmed, she
  tells of the hooded kid's soda and the borrowed purple markers, and opens
  the art room (`art_open`): its door stands open, and walking into it goes
  in. She stays in the hall, calm; later talks get her `again` line. The
  journal tells of her fizzy ("Ms. Rowan is fizzy in the east hall, swishing
  wild purple paint."), then calm ("I calmed Ms. Rowan, the art teacher. Her
  room is open, and every purple marker is missing!").
- The lodge (Milestone 57): `lodge`, "Mountain Lodge", in the `pass` land, a
  1200x800 painted cutaway of the log lodge's one room, split into a kit (a
  counter with the cocoa pot and the guestbook, the stone fireplace, two
  armchairs and a side table, and Biscuit's house; all painted). Its door, in
  the left wall, leads back out (trigger `door` to `pass.lodge`; spawn `door`
  (270, 540) facing right). Look points: the fire (`lodge_fire`), the cocoa
  (`lodge_cocoa`: one mug to take along, `gift: snack 1`, once), the
  guestbook (`lodge_guestbook`: a name signed in purple marker and scribbled
  out, and a paper plane doodled in the corner), and Biscuit asleep
  (`lodge_hamster`). Its floor is wood, and its fixture `lodge` stands at the
  door with the whole party.
- Crystal Cavern: `cavern`, "Crystal Cavern", in the `pass` land, a 1650x1100
  painted glowing cave off Pinecone Pass's north snow gap (trigger `cavern`
  at x=795..875, y=155..185, `requires` `has_lantern`, knot `cavern_dark`;
  return spawn `pass.cavern` at (940, 185) facing down). Inside, the SW
  snow-dusted archway exits back to Pinecone Pass (`entrance` spawn at
  (365, 785) facing up; east bank spawn `grotto` at (1005, 560) facing right).
  Its kit has 8 props: five crystal clusters, two mossy stone lanterns, and
  `crystal-steps` (hidden by default; `lit`, flat, while `cavern_bridge_lit`).
  A turquoise stream and crystal pool split the cavern; the mid-stream
  crossing `spring` opens on `cavern_bridge_lit`. Blacklight lantern glows
  (`cavern-mote-1..3`, `cavern-mural-glow`) lead to the NW carved tablet where
  `cavern_mural` lights the three crystal stepping stones (`chime-blue`). On
  the east bank, `star-chime` (`cavern_chime`) uses Coach Ash's lasso for
  15 coins and a Shimmering Star Crystal keepsake in `club_chest`, and
  `crystal-spring` (`cavern_spring`) lets the Pond Pup dive for 2 snacks and
  10 coins. Five `fairy_light` ambient flyers drift over the crystals and
  water; stone is the default surface with sand on the mineral paths. Two
  recurring dens roll two cave critters: `bat` (Duzzy Bat / Cozy Bat, Lv 6,
  `lean` burst, `cozy-bat` sticker, `bat_calm`) on the west floor and
  `crystal-mole` (Glimmer Mole / Gem Mole, Lv 7, `chain` dust burst,
  `gem-mole` sticker, `crystal_mole_calm`) on the east floor. Its fixture
  `cavern` starts at `entrance` with Maddie, Sue, Jordan, lantern, lasso,
  flute, and Pond Pup befriended. Its atmosphere (`src/render/atmosphere.ts`)
  adds soft pulsing crystal halos, turquoise water glints, and pastel crystal
  sparkle motes; its soundtrack plays `"cavern"` ("Crystal Echoes") with
  `"cavern-drips"` ambience (`src/core/music.ts`); `bat` favours `orchard-apple` and
  `berry-cone` and `crystal-mole` favours `cocoa-sundae` and `orchard-apple`
  (`content/treats.json`).
- Bon Appetit Café & Cloverhollow Town Life (Milestone 79): `cafe`, "Bon
  Appetit Café", in the `cloverhollow` land, a 1200x800 painted isometric
  cutaway off the plaza's muted-teal bakery/café doorway (plaza trigger
  `cafe-door` at x=1040..1096, y=378..412 -> `cafe.door`; return spawn
  `plaza.cafe-door` at (1068, 452) facing down, keeping `bakery`, `grocery`,
  and `ice-cream` storefront talk windows untouched). Inside, the NW teal door
  returns to `plaza.cafe-door` (`door` spawn at (360, 538) facing right). Its
  five-prop kit lifts `table-west`, `table-east`, `counter`, `plant-east`, and
  `stand-south`; floor surface is wood with a carpet doormat; three Look spots
  cover `cafe-pastries` (`cafe_pastries`), `cafe-menu` (`cafe_menu`), and
  `cafe-window` (`cafe_window`). Three blinking Cloverhollow townspeople
  (`content/characters.json`: `chef` at (652, 476), `dad` at (455, 628), and
  `barnaby` at (835, 618)) inhabit the café (Milestone 289 World-Wide NPC
  Density & Spatial Dispersion Cleanup Pass relocated `bree` to Sunberry Lane
  `(1685, 420)` and `toby` at kid scale `0.44` to Meadow Park `(145, 645)` to
  keep every small/medium interior `<= 3` static actors): Dad (`dad`,
  first-visit journal pep talk and `gift: snack 1` + `gift: coins 10`, dynamic
  progress revisits), Chef Bea (`chef_bea`, Lost Star Cinnamon errand to Meadow
  Park's `spice-tin` / `park_spice_tin` for `gift: snack 2`, `gift: coins 15`,
  and the Bon Appetit Star Pin keepsake in `club_chest`, plus sticky 5-coin
  cinnamon bun sales), Grandpa Barnaby (`barnaby`, Cloverhollow lore,
  calmed-critter milestones, and one-time `gift: coins 15` after calming an
  out-of-town critter), Bree (`bree` in `lane`, Star Bus info and Crystal Cavern
  hint after `rode_bus` or `has_lantern`), and Toby (`toby` in `park`, arcade
  hype, Favourite Treats battle tip, and Three-Note Valley Lullaby quest).
  Milestone 289 also dispersed `kitchen` (`milo-hoodie@(980,468)`), `parlor`
  (`danny@(535,735)`), `pass` (`tuck@(1445,780)` clear of the SE lookout), `bay`
  (`bay-keeper@(760,275)`, `sal@(385,185)` clear of the umbrella,
  `nora@(1115,985)` clear of `bay-sandbox` and `bay-south-cove`), and
  `sanctuary` (4 festival guests `dad@(555,355)`, `milo@(910,745)`,
  `rosie@(1375,605)`, `chef@(1178,975)` plus 16 spread critters while keeping
  `fern@(675,765)` and `sanctuary-frog@(365,448)` anchored; `plaza.buster`
  stays at `(515, 780)` to preserve `chapter-one.json` / `follower-ends.json`
  zero-drift), guarded permanently across all 35 playable areas in
  `tests/unit/living-npcs.test.ts` (`<= 3` small/medium interiors, `<= 4` large
  interiors, `>= 190u` indoors, `>= 200u` non-sanctuary outdoors for permanent
  actors, and `>= 200u` human-human / `>= 150u` human-critter / `>= 135u`
  critter-critter in `sanctuary`). Its fixture `cafe` starts at `door` with
  Maddie, Sue, and Jordan; its
  atmosphere (`src/render/atmosphere.ts`) adds warm counter glows, two NW
  window sunbeams, and ten rising cocoa-steam motes; its soundtrack plays
  `"cafe"` ("Cinnamon Waltz") with `"cafe-murmur"` ambience (`src/core/music.ts`).
- Cloverhollow's Final Two Plaza Shops (`market` & `parlor`, making all five
  painted buildings on Cloverhollow Town Plaza enterable):
  - `market`, "Cloverhollow Grocery Market", in the `cloverhollow` land, a
    1200x800 painted isometric cutaway off the plaza's Grocery Store door
    (plaza trigger `market-door` at x=672..728, y=335..368 -> `market.door`;
    return spawn `plaza.market-door` at (685, 415) facing down, keeping
    sidewalk talk windows `grocery` at (655, 345) and `ice-cream` at (895, 340)
    untouched). Inside, the back-left sage door returns to `plaza.market-door`
    (`door` spawn at (315, 535) facing right). Its 2-prop alpha-WebP kit lifts
    `produce-island` at (668, 496) and `berry-barrel` at (756, 680); floor
    surface is wood with carpet polygons for the entrance doormat and checkout
    counter rug. Blinking adult shopkeeper Grocer Pippin (`pippin`, `grocer_pippin`)
    greets Fae on first visit (`market_visited`) with a free Orchard Apple sample
    (`gift: snack 1`) and runs a sticky treat & snack shop (`orchard-apple` 8,
    `fish-cracker` 8, `snack` 5). Three Look spots (`market-produce`,
    `market-shelves`, `market-berries`) and one blacklight lantern glow
    `market-list-glow` (`frame: "ink_note"`, `market_list_glow`, sets
    `market_note_read`, `gift: coins 10`, `chime-yellow`) share orchard treat
    tips. Its fixture `market` starts at `door` with Maddie, Sue, Jordan, and
    the blacklight lantern; its atmosphere adds two golden NW window sunbeams
    and ten produce-stand warmth motes; its soundtrack plays `"market"`
    ("Pippin's Basket Waltz") with `"cafe-murmur"` ambience.
  - `parlor`, "Sweet Scoop Ice Cream Parlor", in the `cloverhollow` land, a
    1200x800 painted isometric cutaway off the plaza's Ice Cream Parlor door
    (plaza trigger `parlor-door` at x=912..964, y=335..364 -> `parlor.door`;
    return spawn `plaza.parlor-door` at (948, 410) facing down). Inside, the
    back-left sky-blue door returns to `plaza.parlor-door` (`door` spawn at
    (280, 555) facing right). Its 2-prop alpha-WebP kit lifts `table-west` at
    (415, 660) and `table-east` at (670, 696); floor surface is tile with a
    carpet polygon for the scalloped cream doormat. Blinking adult shopkeeper
    Scooper Penny (`penny`, `scooper_penny`) offers a first-visit free
    "Cloverhollow Dream Sundae" tasting choice (`Strawberry Swirl!`, `Mint Cloud
    Chip!`, or `Warm Honey Caramel!` with Maddie/Sue/Jordan reactions,
    `gift: snack 1`, `chime-blue`, `parlor_visited`) and runs a sticky treat
    shop (`berry-cone` 10, `cocoa-sundae` 12). Three Look spots (`parlor-gelato`,
    `parlor-menu`, `parlor-window`) and one blacklight lantern glow
    `parlor-secret-glow` (`frame: "ink_note"`, `parlor_secret_glow`, sets
    `parlor_note_read`, `gift: coins 10`, `chime-yellow`) reveal the "Secret
    Sundae Club" doodle. Its fixture `parlor` starts at `door` with Maddie, Sue,
    Jordan, and the blacklight lantern; its atmosphere adds two pastel window
    sunbeams and ten mint-pink gelato-case shimmer sparkles; its soundtrack
    plays `"parlor"` ("Sweet Scoop Rag") with `"cafe-murmur"` ambience.
  - Quiet shop-exit arrival (`src/core/roam.ts` & `src/content/area-checks.ts`):
    `rollWild` always draws two PRNG values per den (preserving RNG cadence) and
    suppresses spawning a wild critter from any den within `sight + touch` of
    Fae's arrival position so stepping out of single-door plaza shops (`market`,
    `parlor`) back onto Cloverhollow Plaza never ambushes Fae beside the north
    plaza den.
- The Wildlife Sanctuary: `sanctuary`, "Wildlife Sanctuary", in the `hills`
  land, a 1650x1100 sunlit alpine meadow branching east off Clover Hills
  (`hills` trigger `sanctuary` at x=1555..1615, y=375..445 ->
  `sanctuary.entrance` at (545, 710) facing right; return trigger `hills` at
  the SW timber archway road x=140..310, y=800..910 -> `hills.sanctuary` at
  (1495, 405) facing left). Its 7-prop depth-sorted kit lifts `bulletin-board`,
  `birdbath`, `hay-trough`, `hay-barn`, `hollow-oak` (canopy), `moss-boulders`,
  and `picnic-basket`, with the NW lily pond as a solid water blocker, 5
  ambient butterflies, grass default surface with sand footpaths and a carpet
  gingham picnic blanket, and three Look spots (`sanctuary-board`,
  `sanctuary-picnic`, `sanctuary-barn`). Caretaker Ranger Fern (`fern` in
  `content/characters.json`, `ranger_fern`) welcomes Fae (`sanctuary_visited`),
  counts calmed valley animals (`sanctuary_count()` out of 22), and awards
  progressive rewards at 3 (`sanctuary_reward_3`: +15 coins, +1 snack), 8
  (`sanctuary_reward_8`: +25 coins, +2 snacks), and 14+ (`sanctuary_reward_14`:
  +40 coins, +2 snacks, plus the Sanctuary Clover Wreath keepsake in
  `club_chest`). All 22 calmed valley animal species (`fountain-frog`, `pup`,
  `cat`, `raccoon`, `bluebird`, `crab`, `hamster`, `penguin`, `bunny`,
  `squirrel`, `gull`, `owl`, `lamb`, `hedgehog`, `bat`, `crystal-mole`,
  `moon-owl`, plus the 5 expansion roamers `otter`, `pelican`, `echo-fox`,
  `quartz-badger`, `star-moth`) visit their meadow habitats as
  `visibleWhenCalmed` NPCs with `prompt: "Pet"`, unique `pet_*` reactions, and
  unique `SANCTUARY_HOP_STYLES` hops. Post-finale `ranger_fern.festival_menu`,
  `sanctuary_picnic`, and `festival_dad` celebrate the restored Old Mill,
  Sunken Sea-Glass Grotto, Deep Crystal Cavern, Pinecone Hot Springs, and
  Enchanted Canopy while maintaining strict §1.2 Milo secrecy prior to
  `milo_revealed`; `club_chest` in `content/story/chapters/act4_forest.ink`
  displays keepsake memories for all 5 expansion keepsakes (`mill_bell_keepsake`,
  `sea_glass_pearl`, `prism_tuning_fork`, `hollow_crest_awakened`,
  `dream_stag_blessing`). Its fixture `sanctuary`
  populates 8 calmed animals with Maddie, Sue, and Jordan; its atmosphere adds
  warm alpine sunbeams, NW lily-pond water glints, and golden wildflower pollen
  motes; its pre-reveal soundtrack plays `"sanctuary"` ("Meadow of Friends")
  with `"forest"` ambience, shifting to `"festival"` ("Cloverhollow Jubilee")
  once `milo_revealed` is true.
  - **Post-Finale "Sunny Cloverhollow" Epilogue & Sanctuary Celebration
    Festival**: once `milo_revealed` is true (never beforehand, keeping Milo
    100% unnamed before `calmed("hooded-kid")` and `milo_revealed`), four
    beloved Cloverhollow friends gather in `sanctuary` as `visibleWhile:
    "milo_revealed"` NPCs (`milo` at `(840, 758)`, knot `festival_milo`;
    `rosie` at `(975, 645)`, knot `festival_rosie`; `dad` at `(735, 635)`, knot
    `festival_dad`; `chef` at `(1040, 742)`, knot `festival_chef`), using their
    existing character atlases, voices, portraits, and 53 living NPC profiles.
    Five bottom-appended Ink `VAR`s track the celebration
    (`festival_milo_talked`, `festival_rosie_gift`, `festival_dad_talked`,
    `festival_chef_talked`, `festival_toast_done`): Milo sketches the crew by
    the picnic blanket (`chime-yellow`, reacting to `milo_loft_visited` and
    `sue_joined`/`jordan_joined`); Rosie weaves clover garlands and hands Fae
    Clover Festival Lemonade (`gift: snack 1`, `chime-green`, reacting to
    `rosie_cottage_visited`); Dad celebrates Fae's courage and dynamic
    `sanctuary_count()` plus Chef Mateo's fiesta tacos; Chef Bea serves warm
    honey-clover tarts with a tart-sampling choice (and Maddie's purr).
    `ranger_fern` keeps all pre-finale milestone rewards intact and adds a
    post-finale Sunny Cloverhollow Festival Toast menu (`festival_toast`: sets
    `festival_toast_done`, ensemble toast with Ranger Fern, Milo, Rosie, Dad,
    Chef Bea, Sue, Jordan, Maddie, and Fae, awarding the Festival Star Pouch
    `gift: coins 30`, `gift: snack 2`, `chime-red`; replayable via
    `festival_toast_replay` without duplicate gifts). Post-finale epilogue
    echoes enrich `sanctuary_picnic` (Milo sketching Maddie), `mom.again`,
    `buster`, `club_chest` (celebrating `milo_loft_visited` +
    `rosie_cottage_visited`, `summit_aurora_read`, `island_shells_solved`, and
    `festival_toast_done`), and `journal`. Post-finale `sanctuary` shifts
    `storyTimeOfDay` to `golden-meadow` and enables `sanctuaryFestival`
    atmosphere sparkles. Its fixture `festival` (`content/fixtures/festival.json`)
    starts at `sanctuary.entrance` with Maddie, Sue, Jordan, `milo_revealed`,
    cleared `forest_fizzy`, world-expansion milestones, and all 17 valley
    animals plus `hooded-kid` calmed.
- Other Kids' Houses: Sue's Beach Cottage & Jordan's Mountain Cabin:
  - `sue-cottage`, "Sue's Beach Cottage", in the `bay` land, a 1200x800 painted
    isometric cutaway entered from Bubblegum Bay's NW sandy cove (`bay` trigger
    `sue-cottage` at x=215..355, y=62..112 -> `sue-cottage.door`, gated on
    `sue_joined` via `sue_cottage_locked`; return spawn `bay.sue-cottage` at
    (285, 190) facing down). Inside, the back-left driftwood porthole door
    returns to `bay.sue-cottage` (`door` spawn at (290, 540) facing right). Its
    1-prop alpha-WebP kit lifts the depth-sorted wicker `snack-basket` at
    (870, 628); its floor surface is wood with carpet polygons for the braided
    coastal center rug and jute doormat. Four Look spots cover `sue-workbench`
    (`sue_workbench`: fishing tip for the Golden Starfish Crown in the golden
    `RARE` band, sets `sue_cottage_visited` & `sue_compass`, awards Sue's
    Sea-Glass Compass keepsake in `club_chest` + 10 coins with `chime-blue`),
    `sue-bed` (`sue_bed`: mom's coral bandana patchwork quilt), `sue-lamp`
    (`sue_lamp`: aqua sea-glass jar lamp hinting at a secret glow-ink doodle),
    and `sue-snacks` (`sue_snacks`: one-time `gift: snack 2` via
    `sue_basket_taken`), plus one blacklight lantern glow `sue-secret-note`
    (`frame: "ink_note"`, `sue_secret_note`: Sue's glow-ink "Bay Explorers Club"
    star chart, sets `sue_note_read`, `gift: coins 10`, `chime-yellow`). Its
    fixture `sue-cottage` starts at `door` with Maddie, Sue, Jordan, and the
    blacklight lantern; its atmosphere adds warm coastal window sunbeams, an
    emissive aqua-mint sea-glass lamp halo at (756, 305), and 10 sunlit sea-dust
    motes; its soundtrack plays `"cottage"` ("Sea-Glass Sunroom") with `"ocean"`
    ambience.
  - `jordan-cabin`, "Jordan's Mountain Cabin", in the `pass` land, a 1200x800
    painted isometric cutaway entered from Pinecone Pass's west snow trail
    (`pass` trigger `jordan-cabin` at x=170..235, y=555..605 ->
    `jordan-cabin.door`, gated on `jordan_joined` via `jordan_cabin_locked`;
    return spawn `pass.jordan-cabin` at (325, 575) facing right). Inside, the
    back-left cedar door returns to `pass.jordan-cabin` (`door` spawn at
    (290, 545) facing right). Its 1-prop alpha-WebP kit lifts the depth-sorted
    woven `firewood-basket` at (885, 622); its floor surface is wood with carpet
    polygons for the braided wool center rug and plaid doormat. Four Look spots
    cover `jordan-table` (`jordan_table`: grandma's pressed alpine wildflowers,
    strawberry seeds, and steaming copper cocoa pot, sets `jordan_cabin_visited`
    & `jordan_clover`, awards the Pressed Alpine Clover keepsake in `club_chest`
    + `gift: snack 1` with `chime-green`), `jordan-bed` (`jordan_bed`: plaid
    mountain quilts banter), `jordan-rack` (`jordan_rack`: hiking pack, trail
    rope, and brass camp lantern hinting at invisible trail-blaze map marks),
    and `jordan-firewood` (`jordan_firewood`: cedar logs), plus one blacklight
    lantern glow `jordan-map-glow` (`frame: "trail_marker"`, `jordan_map_glow`:
    secret trail-blaze compass marks linking Pinecone Pass to Crystal Cavern and
    Clover Hills to the Wildlife Sanctuary, sets `jordan_note_read`,
    `gift: coins 10`, `chime-blue`). Its fixture `jordan-cabin` starts at `door`
    with Maddie, Sue, Jordan, and the blacklight lantern; its atmosphere adds a
    crisp snowy window sunbeam, warm amber emissive halos over the steaming
    cocoa kettle (890, 360) and brass camp lantern (1080, 380), and rising warm
    cocoa-steam wisps; its soundtrack plays `"cabin"` ("Timber & Tea") with
    `"hearth"` ambience.
  - `milo-house`, "Milo's Sketch Loft", in the `cloverhollow` land, a 1200x800
    painted isometric cutaway entered from Meadow Park's west-northwest fence
    gap (`park` trigger `milo-house` at x=110..165, y=445..510 ->
    `milo-house.door`; return spawn `park.milo-house` at (235, 465) facing
    right). Inside, the back-left door returns to `park.milo-house` (`door`
    spawn at (290, 545) facing right). Its 1-prop alpha-WebP kit lifts the
    depth-sorted woven `cushion-stack` at (780, 686); its floor surface is wood
    with carpet polygons for the starry center rug and starry doormat. Four Look
    spots cover `milo-desk` (`milo_desk`: rocket watercolor sketchbooks,
    classmate comic panels, colored markers, and Star Racer token jar, sets
    `milo_loft_visited` & `milo_desk_checked`, one-time `gift: coins 10` with
    `chime-yellow`), `milo-bed` (`milo_bed`: periwinkle-and-plum striped quilt
    with sketchbook under the pillow), `milo-comics` (`milo_comics`: space
    comics crate, skateboard shelf, and school trophies), and `milo-cushion`
    (`milo_cushion`: floor reading nook hinting at glow ink), plus one
    blacklight lantern glow `milo-loft-glow` (`frame: "ink_note"`,
    `milo_loft_glow`: subtle invisible-ink rocket margin note with zero
    hooded-kid spoilers before `calmed("hooded-kid")`, sets
    `milo_loft_glow_read`, one-time `gift: coins 10` with `chime-blue`). After
    `milo_revealed` is true, Milo stands on his starry rug at (670, 518) facing
    down (`milo_loft_talk`) for a post-finale watercolor hangout. Its fixture
    `milo-house` starts at `door` with Maddie, Sue, Jordan, and the blacklight
    lantern; its atmosphere adds 2 arched-window sunbeams and 10 stardust motes;
    its soundtrack plays `"loft"` ("Paper Plane Sketchbook") with `"none"` ambience.
  - `rosie-cottage`, "Rosie's Flower Cottage", in the `cloverhollow` land, a
    1200x800 painted isometric cutaway entered from Meadow Park's
    north-northwest sunlit meadow gap (`park` trigger `rosie-cottage` at
    x=430..500, y=244..292 -> `rosie-cottage.door`; return spawn
    `park.rosie-cottage` at (490, 340) facing down). Inside, the back-left
    rose-wood door returns to `park.rosie-cottage` (`door` spawn at (295, 540)
    facing right). Its 1-prop alpha-WebP kit lifts the depth-sorted
    `rattan-stool` at (891, 607); its floor surface is wood with carpet polygons
    for the oval floral center rug and daisy doormat. Once `hall_pass` is true,
    Rosie stands in front of her craft table at (775, 495) facing down
    (`rosie_home`: welcomes Fae on first visit with `rosie_cottage_visited` and
    a Sunlit Clover Tea Snack `gift: snack 1` with `chime-green`, awards a
    Pressed Clover Craft lucky ribbon `gift: coins 15` with `chime-yellow` via
    `rosie_clover_gift` once `visited_hills` or `sanctuary_visited` is true, and
    shares neighborhood tips on revisits). Three Look spots cover `rosie-table`
    (`rosie_table`: pressed flowers, watercolors, cloches, and ribbon spools),
    `rosie-bed` (`rosie_bed`: lavender-scented peach-and-rose patchwork quilt),
    and `rosie-plants` (`rosie_plants`: potted clover, daisies, and succulents
    hinting at a window fairy doodle), plus one blacklight lantern glow
    `rosie-cottage-glow` (`frame: "bluebell_4"`, `rosie_cottage_glow`: Rosie's
    Four-Leaf Clover Fairy Doodle hinting at Enchanted Forest wildflowers, sets
    `rosie_cottage_glow_read`, one-time `gift: coins 10` with `chime-yellow`).
    Its fixture `rosie-cottage` starts at `door` with Maddie, Sue, Jordan, the
    blacklight lantern, and `hall_pass`; its atmosphere adds 2 floral-window
    sunbeams and 10 pastel petal/sunbeam motes; its soundtrack plays `"bloom"`
    ("Rosie's Flower Window") with `"none"` ambience.
- Alpine Summit Overlook & Rideable Pinecone Pass Ski Lift: `summit`,
  "Alpine Summit Overlook", in the `pass` land, is a 1650x1100 snow-capped
  mountaintop clearing reached by riding Pinecone Pass's ski lift (`ski_lift`
  keeps `{has_lasso and not scarf_down: -> scarf}` first, and once
  `calmed("lodge-keeper")` holds, offers riding up to `summit.lift-top` with
  `sound: chime-blue` and `travel: summit.lift-top`; returning via `summit-lift`
  at (425, 875), knot `summit_lift`, glides back to `pass.ski-lift` at (485,
  490) facing down). Its 2-prop alpha-WebP kit lifts the depth-sorted
  `stone-cairn` at (436, 581) and `bench-thermos` at (1305, 816); a thin rear
  blocker behind the cairn keeps Fae cleanly visible; its floor surface is snow
  with stone polygons under the cabin stepping stones and stone cairn ring and
  wood along the ski-lift unloading deck. Four Look spots cover `summit-lift`
  (`summit_lift`), `summit-telescope` at (1015, 365) (`summit_telescope`: sets
  `summit_visited` & `summit_telescope_used`, awards one-time `gift: coins 10`
  with `chime-yellow`, and opens a sticky 4-direction lookout menu over
  Cloverhollow, Bubblegum Bay, Whispering Woods & the Ancient Tree without
  pre-finale Milo spoilers, or stepping back), `summit-thermos` at (1270, 810)
  (`summit_thermos`: sets `summit_cocoa_taken` and awards one-time
  `gift: snack 2` with `chime-green` from Mrs. Flurry's cocoa thermos), and
  `summit-cabin` at (1205, 720) (`summit_cabin`: ski-patrol warming hut plaque
  hinting at blacklight cairn runes). A blacklight aurora trail (`summit-aurora-1..3`
  using `bluebell_1..3` leading to `summit-cairn-glow` at (530, 560),
  `frame: "trail_marker"`, knot `summit_cairn_glow`) reveals the Alpine Aurora
  Legend (`summit_aurora_read`, one-time `gift: coins 15` with `chime-red`). Its
  fixture `summit` starts at `lift-top` (525, 825, facing up) with Maddie, Sue,
  Jordan, `has_lantern`, `has_lasso`, `lodge_open`, and `lodge-keeper` calmed;
  its outdoor atmosphere emits 6 pastel aurora `softGlow` ribbons + 3 `sunbeam`
  curtains (`y = 70..220`), 22 mountain snowflakes, and 6 warming-hut chimney
  smoke wisps from `(1458, 380)`; its soundtrack plays `"summit"` ("Above the
  Pines") with `"mountain-wind"` ambience; its rest spot `summit-bench` sits at (1335, 860).
- Starlight Island & Bubblegum Bay Rowboat Crossing: `island`,
  "Starlight Island", in the `bay` land, is a 1650x1100 sunlit coastal islet
  with a coral-striped Tide-Pool Lighthouse reached by rowing from Bubblegum
  Bay's south pier (`bay_boats` keeps choice 0 sunny cove unchanged, and once
  `sue_joined` holds, offers choice 1 rowing to `island.pier` at (560, 700)
  facing right with `sound: chime-blue`; returning via `island-boat` at (365,
  830) on the SW landing pier, knot `island_boat`, glides back to `bay.boats`
  at (1450, 685) facing left, >250u clear of every bay den). Its 4-prop
  alpha-WebP kit lifts the depth-sorted `lighthouse` at (1260, 426),
  `driftwood-log` at (1270, 782), and fading canopy palms `west-palm` at (254,
  546) and `east-palm` at (1429, 722); blockers cover the NW sparkling tide
  pool, all 4 giant pastel seashells, the east tide-pool rocks, and the north
  palm trunk. Its floor surface is sand with wood along the SW landing pier
  deck, carpet over the SE woven beach mat, and grass across the central clover
  meadow and NE lighthouse bluff; 4 looping ambient butterflies (`butterfly_pink`
  and `butterfly_blue`) glide over the meadow and shells. Four Look spots cover
  `island-boat` (`island_boat`), `island-shells` at (545, 472) (`island_shells`:
  4-note pastel seashell chime puzzle playing `chime-red`, `chime-yellow`,
  `chime-green`, `chime-blue` with a silver-flute harmony bonus when `has_flute`
  holds, setting `island_shells_solved` and awarding one-time `gift: coins 20`
  from the Tide-Pool Pearl Cache, plus a playful random-chord try-again option
  and post-solve replay), `island-lighthouse` at (1205, 432) (`island_lighthouse`:
  sets `island_visited` & `island_lighthouse_checked` and awards one-time
  `gift: snack 2` with `chime-yellow` from the Lighthouse Sea-Breeze Snack Tin),
  and `island-bottle` at (1255, 825) (`island_bottle`: sets `island_bottle_found`
  and awards one-time `gift: coins 15` with `chime-green` from an old Bubblegum
  Bay explorer's note). A blacklight rune trail (`island-star-1..2` using
  `bluebell_1..2` leading to `island-beacon-glow` at (980, 440),
  `frame: "bluebell_4"`, knot `island_beacon_glow`) reveals the bioluminescent
  Starlight Beacon Verse (`island_glow_read`, one-time `gift: coins 10` with
  `chime-red`). Its fixture `island` starts at `pier` with Maddie, Sue, Jordan,
  `sue_joined`, `has_lantern`, and `has_flute`; its outdoor atmosphere emits a
  2-layer emissive golden Lighthouse Beacon Halo at `(1260, 152)`, 14 turquoise
  bay/tide-pool `waterGlint`s, and 10 drifting sea-breeze sparkle motes; its
  soundtrack plays `"island"` ("Starlight Beacon") with `"ocean"` ambience; its rest spot `island-mat`
  sits at (1150, 796) on the SE woven beach mat.
- Act 2 Expansion (Coral Pier Market, Whispering Kelp Cove, & 3-Room Sunken Sea-Glass Grotto):
  expands the `bay` land with 5 new areas (bringing the world to 42 areas / 41 playable areas,
  all with matching surfaces, Cozy Rest spots, coastal/grotto atmosphere particles, and
  soundtracks/ambience) while leaving existing `bay_trail_open` and golden paths untouched:
  `tidal-market` ("Coral Pier Market", 1650x1050, east of `bay`, wooden promenade featuring
  `catch_of_the_tide` fish orders, `tackle_charm_stand` setting `tackle_charm_earned`, boatwright
  bench, and shell chimes), `kelp-cove` ("Whispering Kelp Cove", 1650x1100, east of `bay` gated
  on `sue_joined`, with a 3-mirror sunlight prism puzzle `kelp-tide-lock` setting
  `kelp_tide_solved` without lantern, mini-boss `harbor-master` Captain Anchor Lv 6 `calmMax: 185`
  with Phase-2 `catch` "Buoy Toss Volley" and pre-battle log `vignette_harbor_master_seen`, plus
  recurring `otter` Bubble Otter and `pelican` Tide Pelican dens and `kelp-cove-pair`/`kelp-cove-trio`
  formations), and a 3-room Sunken Sea-Glass Grotto descended from NW `island` once
  `island_shells_solved` holds: `grotto-entry` ("Sea-Glass Descent", 1500x1000, Rainbow Lasso
  swing, 2-mirror sunlight prism, and strict `requiredCompanion: "sue"` & `"maddie"` twin-plate
  gate setting `grotto_entry_solved`), `grotto-vault` ("Echo Tide Vault", 1500x1000, lassoable
  driftwood crate, sliding pearl-shell boulders onto plates, and 4-note `seashell` Harmony Flute
  bell setting `grotto_vault_solved`), and `grotto-heart` ("Pearl Chorus Sanctuary", 1300x900,
  3-plate Sue + Maddie + Fae Tide Lock, mini-boss `glass-sculptor` Sculptor Marina Lv 7
  `calmMax: 200` with Phase-2 `which-one` "Shatter-Prism Shell Shuffle" and
  `vignette_glass_sculptor_seen`, and the `sea_glass_chorus_pearl` keepsake setting
  `sea_glass_pearl` and `grotto_cleared`). Sticker album expands to 28 slots (67 valley
  collectibles total), with all 4 species registered in `content/levels.json`, `content/treats.json`,
  `src/core/bestiary.ts`, `src/platform/voice-catalog.ts`, `src/ui/portraits-data.ts`, and
  modular Ink chapter `content/story/chapters/exp_act2.ink` obeying strict §1.2 Milo secrecy.
- The lifeguard (Milestone 64): once Sue has joined (`sue_joined`), the bay's
  picnic leads on (`bay_picnic.back`): a whistle blasts, and the picnic's
  owner, Ms. Coral, the bay's lifeguard, is back and fizzy (`lifeguard_back`),
  a set piece on the sand by the dock approach. Until then the picnic reads as
  it always has. Calmed, she tells of the hooded kid's soda and shares her
  watermelon (`gift: snack 3`, once); the picnic then has its shared line
  (`bay_picnic.shared`). The journal tells of her fizzy, then calm.
- The art room (Milestone 63): `art-room`, "Art Room", in the
  `cloverhollow` land, a 1200x800 painted cutaway in the school's style,
  split into a three-prop kit: the two easels are lifted, with a shadow; the
  work table, with the empty marker box on it, and the supply shelves stay
  painted. Blockers hold the drying rack and the low cubbies, back to the
  wall, and the floor just behind the easels; the sink hangs on the wall over
  open floor. Its floor is tile with a carpet rug. Its door, in the left wall,
  leads back out (trigger `door` to
  `east-hall.art-room`; spawn `door` (270, 540) facing right). Look points are
  the easels (`art_easels`), the class art wall (`art_paintings`), the sink
  (`art_sink`), and the empty purple marker box (`art_markers`).
- The clubhouse (Milestone 43): `clubhouse`, "Clubhouse", in the `forest` land,
  is a 1200x800 painted cutaway of the Whispering Woods tree house's one room
  and its deck. The ladder at the tree house's front in the woods is a door
  (trigger `clubhouse` to `clubhouse.ladder`, `requires` `clubhouse_claimed`,
  knot `club_ladder`; the woods' spawn `clubhouse` (735, 548) faces down).
  Inside, the ladder's top in the deck's hole leads back down (trigger
  `ladder` to `woods.clubhouse`; spawn `ladder` (687, 493) facing up). Its
  floor is the plank floor and the deck inside the rope railing. Its props
  are the old fridge, the crate table with its comics, the beanbag, the
  two runs of rope railing, and the three planter boxes as one prop, the
  garden. Look points: `club-fridge` (knot `club_fridge`), `club-garden`
  (`club_garden`), `comics`, and `bottles` (the kid's purple soda bottles).
- The fix-up (Milestone 43): the fridge's `fixed` state (while
  `fridge_fixed`) and the garden's `planted`, `growing`, and `ripe` states
  (while `garden_planted`, `garden_sprouted`, and `garden_ripe`; the ripest
  that holds wins) are cut from three more paintings of the room. Sue fixes
  the fridge; Jordan plants strawberries. Through the calm hook (section 7)
  every calm after the planting grows the garden: one sprouts it, three ripen
  it, and a ripe garden waits to be picked. Picked (once the fridge works), the
  first harvest (`fridge_baskets == 0` and `sunberry_harvests == 0`) puts a
  strawberry basket into the fridge (`fridge_baskets`) and leaves the plants one
  calm along, so two more calms ripen them again. Each basket is three snacks
  (`gift: snack 3`), all taken at once. On subsequent ripe harvests
  (`fridge_baskets > 0` or `sunberry_harvests > 0`, Milestone 111), warm golden
  shimmer motes (`0xffd966`, `evaluateSunberryMotes` in
  `src/render/clubhouse-display.ts`) float above the planter boxes, and Jordan
  offers a choice between picking a strawberry basket or plucking a homegrown
  magical Golden Sunberry (`sunberry-nectar`, `# gift: treat sunberry-nectar 1`,
  `sunberry_harvests += 1`, restoring 4 energy and +45 calm, or +60 for woodland
  and magical favourites, with its own journal note).
- Living Clubhouse display, companion petting & cozy resting (Milestone 88,
  pure presentation shell — zero `src/core` state or replay hash changes):
  - `evaluateClubhouseDisplay` (`src/render/clubhouse-display.ts`) places every
    owned arcade prize from `state.prizes` (all 13 catalogue prizes, lazily
    loading `world.arcade.atlas` under alias `clubhouse-prizes` only when
    entering `clubhouse` and evicting it on the same current + previous area
    residency window) onto non-blocking Clubhouse perches (beanbag cushion,
    right-wall shelves, crate top, and wall nooks) alongside Fae's thirteen
    shimmering hand-inked quest keepsakes (`star-crystal` on `cavern_chime_rung`,
    `star-pin` on `spice_returned`, `star-geode` on `gem_reward_all`,
    `moon-feather` on sticker `starry-owl`, `taco-badge` on sticker `taco-chef`,
    `clover-wreath` on `sanctuary_reward_14` mounted on the left wood wall at
    `(468, 314)`, `sea-compass` on `sue_compass` perched on the crate
    front-right corner at `(796, 350)`, `alpine-clover` on `jordan_clover`
    mounted beside the wreath at `(516, 308)`, `star-whistle` on
    `buster_reward` perched on the round window sill at `(805, 259)`,
    `loft-sketch` on `milo_loft_visited && rosie_cottage_visited` pinned on the
    back-left lower plank wall at `(326, 376)`, `aurora-rubbing` on
    `summit_aurora_read` hung on the upper-left plank wall at `(492, 184)`,
    `shell-shard` on `island_shells_solved` mounted on the front-left timber
    post at `(280, 330)`, and `festival-ribbon` on `festival_toast_done` hung on
    the front-right timber post at `(976, 344)` — 26 total Living Clubhouse
    items, with Milestone 107 & Milestone 164 spacing polish across the upper
    and lower right shelves, beanbag 2×2 cuddle arc, crate keepsake row, wall
      planks, timber posts, and left floor perches), each grounded with a
      miniature contact shadow and subtle breathing sparkle aura.
    - **Living Clubhouse Dream Encore Star Trophy Pedestal (Milestone 211):**
      `evaluateClubhouseDisplay` (`src/render/clubhouse-display.ts`) also
      projects `encoreTrophy: ClubhouseEncoreTrophy | null` on
      `ENCORE_TROPHY_PERCH` (`(264, 158)`, `zIndex: 320`, `scale: 0.44` — flat
      top cap of the left wooden wall end-post, strictly outside
      `clubhouse.walkable` and `>= 172 px` clear of all 26 prizes/keepsakes,
      string lights, window, mini-fridge/microwave, and banners). Returns
      `null` outside `clubhouse` or when `0` Encore trophies are earned (zero
      visual diff on existing baselines). Once `>= 1` trophy is claimed,
      `ClubhouseDisplayRenderer` (`src/render/clubhouse-display-render.ts`)
      lazily loads `public/assets/props/encore-shrine/star-trophy.webp` via
      Pixi `Assets.load` and renders `clubhouse:encore:star-trophy` with a soft
      contact shadow, golden aura halo, and `evaluateEncoreTrophySparkles`
      twinkling star sparkles (`2` at `1..4`, `4` at `5..8`, and a `6`-sparkle
      radiant crown glow at `9/9`; steady zero-rotation glow under
      `reducedMotion === true`).
    - **Pinned Wall Memory Postcards in Bedroom & Clubhouse (Milestone 237):**
      Pure Pixi-free `ROOM_POSTCARD_PERCHES` and `evaluateRoomPostcardPerch`
      (`src/render/clubhouse-display.ts`) project the player's pinned Postcard
      Album entry (`getPinnedPostcard` from `src/platform/postcard-album.ts`,
      persisted in `localStorage["cloverhollow-pinned-postcard"]`, default
      `null`) onto unobstructed non-walkable wall frames in Fae's Bedroom
      (`(348, 150)`, `96×60`, `zIndex: 180`, `rotation: -0.025`, sunlit back
      wall above the bed) and Living Clubhouse (`(336, 220)`, `52×33`,
      `zIndex: 315`, `rotation: -0.34` matching the upper-left plank wall slope,
      `>= 95 px` clear of all 13 prizes, 13 keepsakes, and the Encore Star
      Trophy), returning `null` when unpinned or outside those two rooms (zero
      baseline drift) and flattening `rotation` to `0` under
      `reducedMotion === true`. `ClubhousePostcardRenderer`
      (`src/render/clubhouse-postcard-render.ts`, mounted in
      `ClubhouseDisplayRenderer` under container label `clubhouse:pinned-postcard`
      and reported read-only via `renderInfo().pinnedPostcard`) draws a soft
      drop shadow, crisp hand-inked cream watercolor mat, pastel washi-tape
      strip, and golden push-pin over the asynchronously decoded `dataUrl`
      texture (cached by `id + dataUrl` and cleanly disposed on change or unpin).
  - **Bedroom Shelf Plush Display, Clubhouse Decor Swatches, Velvet Plush
    Pedestals & Visiting Friends (Milestone 195, Elevation Track E9B):**
    - Pure `src/core/decor.ts` manages optional `state.decor` (omitted when
      default) for five Clubhouse swatches (`classic` free default plus 4
      unlockable palettes bought with Coins or Tickets: `sunlit-meadow` 35c/25t,
      `starlight-cozy` 55c/40t, `bubblegum-beach` 70c/50t, `pinecone-cabin`
      85c/65t), `Velvet Plush Pedestals` (50c/35t, adding soft gilded velvet
      cushions under displayed plushes and expanding Fae's Bedroom shelf from 4
      to 5 slots), Bedroom shelf prize curation (`resolvedBedroomShelfPrizes`,
      `toggleBedroomShelfPrize`, `resetBedroomShelfPrizes` mapped onto
      `content/areas/bedroom.json` `shelfAnchors`), and deterministic Visiting
      Friends in the Clubhouse (`sue`, `jordan`, `milo`, `rosie`, `barnaby`,
      `fern` via `eligibleClubhouseVisitors`, `activeClubhouseVisitor`,
      `clubhouseVisitorNpc`, `effectiveAreaNpcs`, `cycleClubhouseVisitor`) with
      warm hangout knots (`club_visit_*`) at `(360, 505)`.
    - `evaluateBedroomDisplay` and `evaluateClubhouseDecor` (extracted alongside
      `ENCORE_TROPHY_PERCH`, `evaluateEncoreTrophySparkles`, `hasSunberryBloom`,
      and `evaluateSunberryMotes` into Pixi-free, DOM-free
      `src/render/clubhouse-decor-math.ts` and re-exported identically through
      `src/render/clubhouse-display.ts`, Milestone 223 / Track E19N) render owned Arcade Plushes & Counter
      Prizes onto Fae's Bedroom bookshelf (`bedroom:prize:<id>`, loading
      `clubhouse-prizes` for `bedroom` as well as `clubhouse` in
      `src/render/view-loader.ts`) and paint the active Clubhouse swatch's
      isometric watercolor floor rug, upper back-wall pennant garlands, and
      12 pulsing fairy-light glow halos via modular `ClubhouseDisplayRenderer`
      (`src/render/clubhouse-display-render.ts`, composed inside
      `OverworldEffectsController` in `src/render/overworld-effects.ts`,
      Milestone 198; drawing nothing extra on `classic` so uncustomized
      baselines stay pixel-identical).
    - Interactive hand-drawn storybook Decor Picker (`src/ui/decor-picker.ts`,
      with modular section builders `buildDecorHeader`, `buildSwatchesSection`,
      `buildPedestalsSection`, `buildShelfSection`, and `buildVisitorsSection`
      extracted into `src/ui/decor-picker-sections.ts` in Milestone 235 / Track
      E19U, styled by `src/ui/decor-picker.css`) opens in `clubhouse` or `bedroom` via `KeyB`
      or diegetic `# open-decor: clubhouse|bedroom` dialogue events emitted by
      `club_decor` / `bedroom_shelf`, pausing overworld ticks while open and
      autosaving decor changes cleanly. Milestone 202 (Track E19C) adds full
      keyboard & gamepad navigation (`Arrow`/`WASD`/`Home`/`End` focus stepping
      via `stepFocus`, `Enter`/`Space`/`KeyZ` & Gamepad `A` activation via
      `activateFocused`, `Escape`/`KeyX`/`KeyB` & Gamepad `B` close wired in
      `src/shell/input-shortcuts.ts`), focusable `.decor-picker-modal`
      (`tabIndex = -1`) with focus restoration on close, and a visually hidden
      `role="status" aria-live="polite"` `.decor-picker-status` live region for
      swatch/pedestal/shelf/visitor announcements. **Watercolor Header Medallion
      Stack (Milestone 277):** `buildDecorHeader` (`src/ui/decor-picker-sections.ts`,
      preloaded on open in `src/ui/decor-picker.ts`) mounts an overlapping
      **Fae + Maddie** twin `happy` watercolor portrait medallion stack
      (`createPortraitMedallionStack(["fae", "maddie"], "happy", { size: 32,
      className: "decor-header-medallions" })`, compact `26 px` on `<= 500 px`
      phone height) cleanly to the left of the Room Decor Picker title.
      **Room Keepsakes & Music Ambiance Studio (Milestone 352):**
      `src/ui/decor-picker-ambiance.ts` & `src/ui/decor-picker-ambiance.css`
      (routed cleanly into `ui-overlays`, wired into `src/ui/decor-picker.ts`
      with live `decorAmbianceSignature()` and `data-decor-ambiance` keyboard
      focus identity preservation) mount a two-card **`Room Keepsakes & Music`**
      studio section inside the Room Decor Picker for both `clubhouse` and
      `bedroom`: (1) **Wall Postcard Card** (`.decor-ambiance-card.is-photo`)
      with live golden `Pinned ★` / `Unpinned` / `No Photos Yet` status badge,
      framed `48×30 px` miniature `.decor-wall-thumb` preview (`alt=""`),
      postcard title & subcaption, and tactile `‹` / `›` / `Unpin` buttons
      (`stepPinnedPostcardId` -> `setPinnedPostcardId`) that immediately update
      the room's framed wall memory photo; and (2) **Room Record Player Card**
      (`.decor-ambiance-card.is-record`) automatically cycling the player's
      Soundtrack Album `♥ Favorites` playlist (blush-rose badge) when non-empty
      or `CURATED_ROOM_RECORDS` (`Cozy Vinyl` cream badge) via
      `decorRecordPlaylist` & `stepAlbumPlaylist` -> `setHomeRecordTrack`,
      displaying the active track title, 3-bar warm-gold `.decor-record-eq`
      equalizer (flattened cleanly under both `prefers-reduced-motion: reduce`
      and `:root[data-reduced-motion="on"]`), real `scoreLinerNote` BPM &
      chamber ensemble voices, and `‹` / `›` / `Default` turntable controls
      (`>= 44 px` touch targets under `:root[data-touch="on"]`, `#6b9e56`
      `:focus-visible`, and 100% `@media (hover: hover) and (pointer: fine)`
      zero-sticky-hover hygiene). **Turntable Transport & Gamepad Bumper
      Shortcuts (Milestone 355 / Track E19CE):** `DecorPickerController.stepRecord`
      (`src/ui/decor-picker.ts`) spins the live Home Record Player turntable on
      unmodified `,`/`.` (`Comma`/`Period`), `[`/`]` (`BracketLeft`/`BracketRight`),
      and hardware `MediaTrackPrevious`/`MediaTrackNext` keys (while preserving
      current button focus across re-renders), and `mountClubhouseHub`
      (`src/ui/workbench.ts`) routes `shortcuts.stepTab(delta)` to
      `decorPicker.stepRecord(delta)` so Steam Deck / Gamepad `LB`/`RB` bumpers
      spin records live whenever Room Decor Picker is open. Milestone 377 / Track E19CT
      completes universal OS-modifier safety (`Ctrl`/`Meta`/`Alt` guard on non-`Escape` keys)
      and unmodified `Backspace` dismiss parity across `decor-picker.ts`, `encore-shrine.ts`,
      `discoveries.ts` (including `Digit1`–`Digit3`), `flute-wheel.ts`, and `travel-overlay.ts`.
      **Cozy Room Style Mastery Progress Bar (`0..7`) & Visiting Friends Watercolor Medallions
      (Milestone 496):** zero-cycle `src/ui/decor-picker-visitors.{ts,css}` (`183 < 185` lines TS,
      `138 < 140` lines CSS, routed cleanly into `ui-overlays` with zero edits to
      `src/ui/decor-picker.css`) extracts `buildVisitorsSection` (re-exported identically `===`
      from slimmed `src/ui/decor-picker-sections.ts`, `353 -> 290 <= 365` lines) and exports pure
      `DecorStyleProgress`, `evaluateDecorStyleProgress` (scoring the 4 purchasable Clubhouse
      swatches beyond always-unlocked `classic` + Velvet Plush Pedestals + Wall Postcard Pinned +
      Home Vinyl Record Set = `0..7` milestones), `visitorPortraitCast` (mapping all 6
      `ClubhouseVisitorId`s to smiling watercolor bust portraits while enforcing strict §1.2
      `milo_revealed` secrecy), `selectClubhouseVisitorState` (stepping cleanly via
      `cycleClubhouseVisitor` with zero `src/core/` edits), and `buildDecorStyleBanner`. Prepended
      inside `.decor-picker-body` in `src/ui/decor-picker.ts` (`250 < 260 <= 365` lines, which
      also preserves `body.scrollTop` across in-place re-renders), `<div class="decor-style-banner">`
      (explicitly non-`.decor-section` with `focusDecorSection` filtering `.decor-section` in
      `src/ui/decor-picker-chrome.ts` `141 < 150` lines so `Digit1`–`Digit5` section jumps stay
      100% intact, and sticky with a top parchment veil on `@media (min-height: 600px)`) displays
      `COZY ROOM STYLE`, an emerald-to-gold `role="progressbar"` `.decor-style-meter` (`0..7`,
      radiant gold `★ 7/7 Dream Home Styled!` at 100%), and 4 milestone chips (`Swatches N/4`,
      `Velvet Pedestals`, `Wall Postcard`, `Home Vinyl`). `buildVisitorsSection` adds a guest count
      pill (`N Friend(s)`), the active visitor's `38 px` (`30 px` phone) circular smiling
      watercolor medallion (`.decor-visitor-medallion`), and (when `>= 2` friends are eligible) a
      `role="group"` strip of one-tap `type="button"` `.decor-visitor-chip` pills (`aria-pressed`,
      `20 px` / `18 px`-phone circular medallions, `>= 44 px` touch height under
      `:root[data-touch="on"]` declared after `@media (max-height: 500px)`, keyboard focus identity
      preserved via `[data-invite-visitor]` in `decorButtonIdentity`).
    - **Coin, Ticket & Fish Economy Rebalance (`content/arcade.json`,
      `content/treats.json`, `content/tunables.json`, `content/story/town/shops.ink`,
      `content/story/chapters/act2_bay.ink`, `content/story/systems/arcade.ink`):**
      curbs late-game coin inflation (`taco.coinsPerOrder: 4`, rare repeat fish
      `11/14/18` coins), introduces 520+ coins / 395+ tickets of worthwhile
      sinks (Decor Swatches, Velvet Plush Pedestals, 4 Specialty Treat Gift
      Baskets via `# buy-basket:`, and Mr. Pip's 25-coin -> 15-ticket exchange
      via `# buy-tickets:`), and enables Bubblegum Bay Fish-to-Ticket (+12t) and
      Fish-to-Coin (+14c) trade-ins via `EXTERNAL fishCount()` and
      `# trade-fish:` backed by `state.decor.fishTraded` without ever erasing
      Catch Book entries in `state.caughtFish` (audited in `tools/sim/balance.ts`).
  - `findPettableCompanion` & `findRestSpot` (`src/render/companions.ts`): on a
    fresh overworld confirm press when no real interactable (`targetInteractable`)
    or overlay is active, Fae can pet Maddie or any active Flute Friend
    (`pond-pup`, `acorn-squirrel`, `ribbon-bunny`) within range — `78u` in front
    and `56u` close with zero human followers ahead, scaling by `+52u` per human
    party member standing ahead of the pet in canonical party order (`130u`/`108u`
    behind 1 human, `182u`/`160u` behind 2 humans, Milestone 183) while
    `findRestSpot` still wins whenever Fae stands at a rest spot facing away from
    a farther pet (triggering a
    42-tick joyful squash-and-stretch double bounce, affectionate nod, 3 rising
    `emoteHeart` + pastel `sparkle` puffs, and a synthesized species affection
    cue via `AudioController.playEffect`), or relax at curated painted benches,
    chairs, rugs, picnic blanket, glades, overlooks, and the Clubhouse beanbag
    across all 32 playable areas (`plaza`, `park`, `bay`, `island`, `cafe`,
    `market`, `parlor`, `lodge`, `clubhouse`, `sue-cottage`, `jordan-cabin`,
    `milo-house`, `rosie-cottage`, `sanctuary`, `bedroom`, `kitchen`, `pass`,
    `summit`, `trail`, `woods`, `hills`, `enchanted`, `cavern`, `mist`,
    `field`, `music`, `art-room`, `arcade`, `school`, `east-hall`, `classroom`,
    and `gym` — 33 curated spots in total, 100% playable-world coverage,
    Milestone 159), settling into a cozy seated-rest
    pose with a warm harp chord and lazily drifting `emoteNote` (`♪`) until any
    movement, cancel, menu, or confirm input stands her back up.
  - `renderInfo()` exposes `clubhouseDisplay` (visible display item count),
    `atmosphereParticles` (active `BiomeAtmosphere` particle count),
    `footstepPuffs` (active footstep gouache puff count),
    `starGemGlints` (active prismatic Star Gem glint count),
    `petting` (currently petted companion id or `null`), `resting` (active
    rest spot id or `null`), and `microDelights` (`{ beachBall, activeSkips,
    activeHopNpc, scenicZoom, activeCompanionSkyPlays }`, Milestone 188 &
    Milestone 379).
  - **Living-World Weather-Reactive Companion Sky Play** (Milestone 379, pure
    zero-Pixi/zero-DOM `src/render/companion-weather-idle.ts` routed into
    `render-engine`, wired cleanly in `src/render/entity-layer.ts`,
    `src/render/view.ts`, `src/render/micro-delights-render.ts`, and
    `src/render/view-diagnostics.ts`, 100% presentation-only with zero
    `src/core` changes and zero visual baseline drift): when standing still
    outdoors under Cloverhollow's 4 active weather skies (`breeze-petals` ->
    `"petal-swat"` playful kitty double-hop + `#ffb3d1` pink petal glint,
    `twilight-fireflies` -> `"firefly-chase"` curious pounce-bob + `#ffe478`
    gold glint, `sunshower` -> `"puddle-tap"` buoyant double-bounce +
    `#8be2f7` aqua raindrop glint, `snow-flurry` -> `"snow-catch"` gentle
    upward catch-bob + `#d6ecff` snow crystal glint), Fae's companions take
    staggered 28-tick turns (`SKY_PLAY_WINDOW_TICKS = 28` inside
    `SKY_PLAY_CYCLE_TICKS = 144`: `maddie: 0`, `sue: 48`, `jordan: 96`,
    fallback `24`) composing a playful `MotionPose` via `composePose` alongside
    3 pre-allocated pooled `vfx.sparkle` glints on `emissiveLayer` (`visible =
    false` at rest -> 0 draw calls). Strictly 0-op (`null`, 0 active sky plays)
    when moving, petting, resting, in cutscenes/title clock, indoors, under
    Reduced Motion, or in `"clear"` / `"enchanted"` skies.
  - Overworld Micro-Delights & Tactile World Props (Milestone 188 / Elevation
    Track E16, `src/render/micro-delights.ts`,
    `src/render/micro-delights-render.ts`, `src/shell/shell-bindings.ts`,
    100% presentation-only, zero `src/core` changes, zero replay hash shifts):
    1. **Kickable Bubblegum Bay Beach Ball**: rests on sunlit south-east sand at
       `BEACH_BALL_HOME` `(1465, 946)` (strictly outside both `1280x720` and
       `874x402` bay arrival viewports, clear of all props and interactables);
       walking within `34u` launches it away from Fae (`6.4 u/tick`, `zVel 4.2`,
       14-tick cooldown, `"beach-ball-boop"` + light haptic) with smooth sand
       drag (`0.935`), vertical bounce & spin (`z = 0` calm roll under Reduced
       Motion), and soft elastic sandbox reflection inside
       `[1160..1580] x [690..965]`.
    2. **Pond & Shore Pebble Skipping**: `PEBBLE_SKIP_SPOTS` (`park-pond-skip`,
       `bay-surf-skip`, `island-cove-skip`) yield to real interactables, rest
       spots, and party petting; pressing Confirm projects a flat painted stone
       across 3–4 parabolic water bounces (`54` ticks) with concentric ripple
       rings, droplet glints, `"pebble-skip"`, and a calm single ripple under
       Reduced Motion.
    3. **Cozy Shop Door Bells**: `shopBellForAreaEntry` plays `"shop-bell"` on
       live entry (`!paused && !harnessStepping`) into `cafe`, `market`,
       `parlor`, or `lodge`, and `"arcade-bell"` into `arcade`.
    4. **Scenic Camera-Pullback Benches with Warm Party Chatter**: resting on
       any of the 6 iconic scenic `REST_SPOTS` (`bay-bench`, `park-bench`,
       `trail-stream-overlook`, `summit-bench`, `island-mat`,
       `sanctuary-blanket`) smoothly eases camera zoom `1 -> 0.91` across ticks
       `18..48` via `scenicBenchZoom` (clamped by `clampZoomToArea`; `1` under
       Reduced Motion) and surfaces spoiler-safe warm party chatter (`sue`,
       `jordan`, `maddie`) across ticks `36..240` via `scenicBenchChatter`.
    5. **Unique Sanctuary Calm Critter Pet Hops**: `SANCTUARY_HOP_STYLES` and
       `sanctuaryCritterHopPose` give all 17 calm `sanctuary-*` critters
       species-distinct 36-tick joyful hop poses + 4 rising heart/sparkle
       particles and `"sanctuary-hop"` on dialogue close or nearby clear Confirm
       (neutral under Reduced Motion).
    6. **`src/shell/shell-bindings.ts` & `src/shell/photo-actions.ts`**: modular
       shell binding helpers (`bindShellUiControls`, `createQaSettingsBindings`,
       `bindShellLifecycle`, `syncOpenFlag`, `createDocumentTitleSync`,
       `syncOverlayDomFlags`) keeping `src/shell/shell-bindings.ts` strictly
       `< 430` lines and `src/main.ts` cleanly `<= 520` lines, with zero-cycle
       Photo Mode action factories (`canCyclePhotoWeather`,
       `createPhotoWeatherCycler`, `createPhotoGridToggler`,
       `createPostcardSnapper`) split into `src/shell/photo-actions.ts`
       (`< 130` lines) and re-exported identically (`===`) from
       `src/shell/shell-bindings.ts` (Milestone 357 / Track E19CF).
  - Living Valley Townspeople & Epilogue Heart (Milestones 108 and 159,
    `content/story/main.ink`): zero-drift late-game and post-completion revisit
    dialogue across twenty-six beloved valley characters — ten townspeople &
    biome friends (`dad`, `chef_bea`, `barnaby`, `bree`, `toby`, `buster`,
    `lodge_keeper`, `lifeguard`, `principal`, and `ranger_fern`, Milestone 108)
    plus sixteen shopkeepers, school faculty, classmates, family, and
    Enchanted Forest fairies (`grocer_pippin`, `scooper_penny`,
    `bay_souvenirs`, `pass_souvenirs`, `classroom_teacher`, `rosie`, `coach`,
    `music_teacher`, `art_teacher`, `mom`, `oliver`, `milo`, `fairy_lavender`,
    `fairy_mint`, `fairy_sky`, and `fairy_peach`, Milestone 159) — reacting
    warmly to cross-biome achievements (`milo_revealed`, never naming Milo
    beforehand; `gem_reward_all`; `sanctuary_reward_14`; `sanctuary_visited`;
    `sanctuary_gift`; `buster_reward`; `cavern_chime_rung`;
    `sunberry_harvests > 0`; `kite_returned`; `sue_compass` and
    `jordan_clover`; `sue_cottage_visited` and `jordan_cabin_visited`;
    `bay_boat_charm`; and calmed school/town friends `taco-chef`, `principal`,
    and `art-teacher`), with every new line sized `<= 105` characters to fit
    cleanly in 2 lines inside `.sticker-box`.
- Recess (Milestone 39): the flute's last line rings the bell (`recess`), and
  Coach Ash props the gym's back door open. `field`, "Playing Field", is a
  1650x1100 painted schoolyard behind the school (no concept sheet): the
  school's back wall and its door (trigger `gym` to `gym.back-door`; spawn
  `gym` (615, 365) facing down), a hopscotch, bike racks, a soccer goal, a
  tetherball, a bench, a flowering hedge, an old oak whose branch reaches over
  a creek, and, on the creek's far bank, an old stump and a footbridge raised
  on its posts with a lever high on its post. Its floor is the painted ground,
  traced from the painting; the creek is blockers, and the deck's line across
  it is the crossing `creek` (opens with `bridge_down`, section 6.2).
  - The oak squirrel (set piece `oak-squirrel`, a squirrel, "Fizzy Squirrel"
    in battle) guards the oak. Calmed, it tells how the kid in the purple
    hood swung across the creek on the branch.
  - The gap: the Look point `oak-branch` (knot `oak_branch`) needs the
    squirrel calm and `has_lasso`; the lasso swings Fae over the creek
    (`swung`, `travel: field.east-bank`; spawn `east-bank` (1340, 330)),
    as often as she likes.
  - The far bank: the hooded kid's stash behind the stump (Look point
    `stash`, knot `hood_stash`, `stash_found`), and the lever (Look point
    `lever`, knot `bridge_lever`): the lasso pulls it (`bridge_down`), and
    the bridge's and lever's rules lay the footbridge across the creek and
    pull the lever down, opening the crossing for the way back.
  - Also: `hopscotch` and `tetherball` to look at. Nobody names the kid.
- The seven painted lands are `cloverhollow` (Cloverhollow), `bay` (Bubblegum
  Bay), `pass` (Pinecone Pass), `trail` (Cliffside Trail), `forest` (The Forest),
  `enchanted` (The Enchanted Forest), and `hills` (Clover Hills), in that order.
  Every non-harness area belongs to one. Bubblegum Bay has a bus-stop prop at
  (355, 505), with spawn `bus-stop` at (355, 545), by the welcome sign. Clover
  Hills has no bus stop and its map label is hidden until Fae first arrives there,
  then remains revealed in saves and after she leaves. Its west door is on the painted
  path at the left edge and its north door is on the path exit at x=1000..1080; the
  return spawns are on those paths, at (180,650) from the park and (1040,180) from
  the woods. The painted lookout cache is by the oak's stepping stones at (1130,345).
  Its open meadow ground is traced from the painting and its den rolls the new lamb
  and hedgehog kinds alongside bunny at (450,850), plus a second den of squirrels
  and raccoons at (700,200). The lookout cache is the Acorn Squirrel's secret: with
  Fae's flute friend along, he climbs and returns two snacks; without him it is only
  a view. The dirt path sounds like sand and the lookout's stepping stones sound like
  stone. These recurring encounters use the same arrival rolls, calm rewards, stickers,
  and temporary calm state as the trail. Map labels are data-driven: lands with no
  `revealVariable` are always known, while Hills uses `visited_hills` and reveals on
  its silent arrival hook. The Hills doors are the painted park gap by the play tower
  and signpost and the north path exit to the woods; there is no bus stop.
- At the pass, Jordan stands by the snowman (person `jordan`, knot `jordan`,
  `Talk`) watching the Snowball Hamster, a critter loose in the clearing at
  (850, 760). He joins whatever Fae answers (`jordan_joined`); the calm
  hamster gets him to hand her his blacklight lantern (`has_lantern`).
- Cliffside Trail (Milestone 21): the first trail between lands, a painted
  1750x1100 area climbing from Bubblegum Bay's south beach to Pinecone Pass's
  east path; its floor is written by `tools/art/geometry/trail.ts` and every
  standing thing on it (its rocks, pines, bench, signpost, and reeds) is a
  kit prop, solid on its own footprint (section 6.2), so it has no blockers.
  Its ways in and out are thin triggers on the
  floor's outer edges: the pass's east edge to the trail's west edge
  (`trail.pass`, facing right) and back (`pass.trail`, facing left); the bay's
  south edge to the trail's beach (`trail.bay`, facing up) and back
  (`bay.trail`, facing up). The bay's way requires `bay_trail_open` (set once
  Sue has joined, Bay Bluebird and Lifeguard Ms. Coral are calmed, the beach
  pirate treasure is dug up (`treasure_found`), and Starlight Island's 4-note
  seashell harmony is solved (`island_shells_solved`); knot `bay_cliff_path`
  while it's false), and the trail's west way into Pinecone Pass requires
  `gull_calmed` (knot `trail_pass_blocked` while false), letting Fae hike up
  Cliffside Trail to Pinecone Pass on foot. Look
  points: `trail-signpost`,
  `lookout-bench`, and the pass's `pass-trail-sign`. The Grumpy Gull stands at
  (1440, 480), between the lookout rock and bench, guarding the bench until its
  mini-boss battle is calmed. Bunnies and squirrels roam the upper and lower
  meadows (section 6.1).
- The back-link rule: after Fae arrives through a door, the trigger that leads
  straight back to the area she came from doesn't fire while she keeps holding
  the direction she was walking when she left (`state.backLink`); letting go
  or turning re-arms it. Earlier links all keep her direction, so it matters
  only where a link turns her round (the bay's south edge and the trail's
  beach), where a kid holding down would otherwise bounce between them.
- People: an area's `npcs` are `{ id, point, facing, knot, prompt, footprint,
  visibleWhile?, hiddenWhile?, visibleWhenCalmed?, visibleAfterCalm?,
  hiddenAfterCalm? }` (Ms. Maple the teacher and Nurse Holly
  in the school hallway, and the kid in the purple hood there for a moment; Ms.
  Maple, Milo, and Rosie in the classroom; Coach Ash in the gym; Mom and Oliver
  in the kitchen; Ranger Fern and the 17 calm-animal visitors in the Wildlife
  Sanctuary; plus Cloverhollow's expanded living townspeople, classmates, and
  biome residents from Milestone 144). `prompt` is `"Look"`, `"Talk"`, or
  `"Pet"`. Regular NPCs are
  drawn from the atlas named for their id in `content/characters.json` (`{ atlas,
  idleTicks, scale? }`, where `idleTicks` are the ticks per `idle_down` frame:
  Mom holds her smile 180 ticks, then blinks for 8, and optional positive finite
  `scale` defaults to `0.5` for Fae, pets, Oliver, fairies, and standing props,
  with kid NPCs calibrated in `[0.44, 0.47]` (`0.46` for Sue, Jordan, Milo, and
  the hooded kid) and all 30 adult NPCs calibrated in `[0.41, 0.43]` so adults
  stand subtly taller than kids without inflated chibi head scale); an NPC with
  `visibleWhenCalmed` names a critter kind in
  `world.critters`, renders its `calm_idle_01` frame scaled to
  `overworldHeight / figureHeight` with gentle calm breathing and a contact
  shadow, and appears only once `isSpeciesCalmed(world, state, species)` is
  true. Everyone is y-sorted with the party and props, and targeted like an
  interactable. Every NPC must have at least one reachable floor point within
  `interact.range` (`areaConnectionErrors`). While Fae talks to one (the
  dialogue's knot is theirs), they face her along the larger axis of the gap
  between them (`npcFacing`), mirroring `idle_left` when facing right without an
  `idle_right` animation, and Fae turns render-only toward her conversation
  partner (`dialogueFacing`, also for calm critters, which mirror toward Fae
  while speaking); outside dialogue, non-prop people use `evaluateNpcLife` for
  organic facing and living motion after the 48-tick arrival grace window.
  Without a frame for that facing they show their front.
  Standing props such as the plaza bus stop use the same person entry and
  y-sorted renderer, but are props rather than people.
- A person's `footprint` polygon is solid, for Fae and for the party, like a
  blocker. A person with `visibleWhile` / `hiddenWhile` (Ink variables),
  `visibleWhenCalmed` (a calmed critter kind/species), or `visibleAfterCalm` /
  `hiddenAfterCalm` (`calmedFact` critter/species ids) is only there while all
  specified conditions hold; otherwise they aren't drawn, can't be talked to or
  petted, and aren't solid (`npcVisible`). The area checks count every footprint
  as solid, since someone may be standing there. Story variables are read per
  tick through `world.storyVariable(ink, name)`: one Story built at load, reused
  for each read, since building one costs about 0.2 ms.
- Area paintings: opaque WebP tiles (each at most 2048x2048) at 2 source px
  per unit, listed in `public/assets/areas/<id>/ground.json` (tile offsets in
  source px and the painting's `paper` margin colour). The paper colour fills
  the logical viewport behind the painting; the page colour `#f8edcf` shows
  only in letterbox bars outside it.
- Areas may define `interactables` with `{ id, knot, point, prompt }`;
  `prompt` is `Look`, or `Play` for something Fae plays (the music room's
  xylophone). Each point must be reachable within the interaction range.
- Glows (the blacklight lantern, Milestone 23; overhauled Milestone 72): an
  area's `glows` are `{ id, frame, point, knot?, prompt?, flip? }`, a frame of
  `assets/glows/glows.json` (light painted on black, lifted by brightness).
  They're never solid. While the lantern is on (`state.lantern`, switched by a
  lantern press once `has_lantern` is true and Fae is free), the viewport
  (clipped inside `viewportMask`, never tinting letterbox bars) eases smoothly
  into a deep indigo-plum dusk (`0x170b33`, up to 56% alpha) with an additive
  radial UV blacklight pool (`0xb084ff`) and 12 drifting lavender UV motes
  centred on Fae, and each glow is added on top with staggered pulse phases,
  a subtle bloom pulse, and proximity brightening within 320 units (all
  render-only); a glow with a knot is a Look target (`glow:<id>`) only then.
  `flip` mirrors the decal. At Pinecone Pass, three glowing paw prints lead
  from the clearing to a trail marker on the west pines (`old_trail_marker`,
  which sets `found_old_trail`), and a doodle is painted on the north ski-lift
  tower (`lift_note`). `renderInfo().lantern` reports `{ on, glows }`, the ids
  drawn.
- Ambient flyers (Milestone 54; Catmull-Rom splines Milestone 72; valley-wide
  wildlife Milestone 106): an area may define `ambient` as flyers with
  `{ id, animation, path, loopTicks, phase, frameTicks, size }`. `path` is a
  closed loop of at least three in-bounds `[x, y]` world points; `loopTicks`
  and `phase` are integers with `loopTicks >= 120` and `0 <= phase <
  loopTicks`, `frameTicks` is an integer of at least 1, and `size` is the
  drawn height in world units. Animations are names in
  `public/assets/ambient/ambient.json` (`butterfly_pink`, `butterfly_blue`,
  `fairy_light`). Across the valley, butterflies and fireflies drift in
  `enchanted`, `sanctuary`, `cavern`, `park`, `hills`, `field`, `trail`,
  `woods`, `mist`, and `plaza`. Flyers follow a closed uniform Catmull-Rom spline
  through `path` at constant chord-parameter speed with a small render-only
  bob, cycle across their animation's full frame count at `frameTicks`, and
  mirror from the smooth spline tangent while travelling left. They draw above
  overworld figures and props, below the fade, dusk tint, and glows, and are
  hidden in battles. Via `computeFlyerVisual` (`src/render/overworld-render.ts`,
  Milestone 117), butterflies project subtle grounded contact shadows onto
  `shadowLayer` (`y + 18`, `size * 0.72 x size * 0.28`, alpha `0.16`), and
  `fairy_light` fireflies cast warm-gold additive halos (`0xffe484`,
  `size * 2.6`, pulsing alpha `0.34..0.58` from a deterministic id phase or
  steady `0.44` under Reduced Motion) onto `emissiveLayer` above twilight and
  blacklight dusk (hidden on `harness` and outside the overworld). Under
  Reduced Motion (Milestone 139), `OverworldEntityLayer.renderAmbient`
  evaluates `flyerAt(flyer, 0)` with steady `frame: 0` so butterflies and
  fireflies stay calmly perched/hovering instead of sweeping across the scene.
  They never enter simulation state, hashes, or saves.
- Canopies: a prop with `canopy: true` is a tree Fae can walk under (a palm,
  crown and trunk cut whole, its front edge at the trunk's foot). While it
  draws over more than 5% of her body box (its picture, in the columns where
  her feet are north of its front edge), it fades to 40% (0.08 a tick,
  render-only), so she's drawn behind it and still seen; it eases back once
  she steps out. `renderInfo().canopies` reports each one's alpha. Bubblegum
  Bay's palms are canopy props (`tests/unit/canopy.test.ts`,
  `tests/e2e/canopy.spec.ts`).
- Hiding check (`src/content/area-checks.ts`, run by `just check`): from every
  spawn, no position reachable on a 5-unit grid may have 75% or more of Fae's
  body box (50x140 units above her feet) covered by props (in
  any of their states). Canopies, flat states, and hidden states don't count. The checks
  count every footprint of every prop state as solid, since the story may
  change a state, except where a crossing's flag settles it (section 6.2).
- Area scale rule: a standard door is about 1.4x Fae's height (about 200
  units) and furniture is proportional. Paintings are resampled uniformly to
  meet it, never stretched. The bedroom is 1050x700 units (the whole room fits
  on one phone screen); the plaza is 1750x1100 units.

### Milestone 26 additions, The Whispering Woods
The west Pinecone Pass arrow trigger requires `found_old_trail` and leads to the
`woods` area, whose reverse trigger returns to the pass. The Whispering Woods is
a 1750x1100 forest clearing in the `forest` land, with a north clubhouse,
roaming `owl`, and `clubhouse` interactable. The owl uses `owl.json`, has chaos
screeches and swoops, a wise `owl_calm` knot, and the full Soothe, Play, Cast,
Juggle, Snack, and Run command set. The clubhouse knot records the purple soda,
comic books, half-eaten fizzy cracker, and lantern-revealed note about meeting
“the boss” at the sealed Ancient Tree in the Enchanted Forest. Once the owl is
calm it sets `clubhouse_claimed`; Sue promises a fridge and Jordan a garden.
Journal output records the trail, owl, and clubhouse beats newest first.
Its stream is water (blockers along its banks); Fae crosses it on the stepping
stones. Its floor is the painted clearing, one polygon round the open ground
and the stream's banks: the forest behind the clearing, the big trunks, and
the ground behind the clubhouse are off it, and corridors behind the edge
trunks keep its two exits.

### 6.1 Critters out in an area (Milestone 28)
- Critters come two ways. Story set pieces are an area's `critters`,
  `{ id, point, visibleWhile? }`: each a critter kind placed once, standing
  still, calm or chaos for the whole game (`state.critters`, keyed by id).
  `visibleWhile` (an Ink variable) puts one there only while it's true. The
  set pieces are the fountain frog (plaza), the school raccoon (plaza, while
  `raccoon_waiting`), the grumpy gull (the trail's lookout), Mr. Pip, the
  arcade keeper (the arcade), the gym pup (the gym), Mrs. Flurry, the lodge
  keeper (the pass, on her porch at (1300, 590), while `keeper_back`), Ms.
  Coral, the lifeguard (the bay, on the sand by the dock approach at (760,
  590), while `lifeguard_back`), and Ms. Rowan, the art teacher (the east
  hall, at (1040, 500), while `art_teacher_out`), and Mr. Bell, the
  principal (the school hall, by the south lockers, while `principal_out`,
  Milestone 69).
- Recurring critters, EarthBound style, are an area's `recurring`:
  `{ after?, until?, dens: { point, radius, kinds, chance?, after? }[] }`. On
  every arrival (a door, a bus ride, a rest's fade, and the start of a game or
  fixture) each den, in order, draws twice from the state's PRNG: is one out
  (`chance`, default 1), and which of its `kinds`. Every den draws whatever
  comes out, so an arrival's draws depend only on the content. Until `after` (a
  `calmed()` fact) is true, or once `until` (a `calmed()` fact) is true, the
  area draws nothing and stays quiet. A den's own `after` keeps that one den
  quiet alone (Milestone 69), so a new kind can join an area's dens without
  disturbing what the dens before it roll. Towns only have early chaos critters
  before their chaos is cleared and stay safe afterward (`plaza` has no
  recurring dens and stays safe once `fountain-frog` is calmed; `park` stops at
  `until: "pup"`; `bay` stops at `until: "bluebird"`; `pass` stops at
  `until: "hamster"`), while open-world areas outside of towns (`lane`,
  `crossing`, `boardwalk`, `trail`, `hills`, `woods`, `cavern`) keep respawning
  recurring critters unconditionally (`cat` also roams `lane`, `crab` roams
  `boardwalk`, and `hamster` / `penguin` roam `trail` after `hamster` /
  `lodge-keeper`). The ones out
  this visit are `state.wild`: `{ kind, den, mood, x, y, home?, target,
  pauseTicks, cooldownTicks, facing, moving, notice }`, starting in chaos
  with `notice` 0. Each spawning critter derives a deterministic 32-bit
  local PRNG sub-stream from the post-pick `rng` and den index (preserving
  the exact two-draw-per-den cadence on `state.rng`) and samples up to 32
  walkable spots across the area's floor bounding box, choosing the first
  spot clear of floor edges (`playerRadius + 8`) and solids (blockers,
  closed crossings, prop footprints, and visible NPC footprints by
  `playerRadius`), outside Fae's arrival sight (`roam.sight + touch`),
  clear of door triggers (`touch + 60`), not over half occluded behind
  non-canopy scenery (`50 × 70` body box), separated from active set pieces
  (`>= 180`), visible NPCs (`>= 100`), and earlier wild critters (`>= 220`),
  and reachable from `den.point` on the player-passable floor (25-unit
  BFS), falling back to `den.point` if all samples fail; initial
  `facing` and `pauseTicks` (`0..roam.pauseTicks`) are drawn from the same
  local sub-stream. One Fae calms stays calm, a Talk target, only until she
  leaves; the next arrival rolls the area fresh.
- A recurring critter wanders inside its den's radius around its rolled
  visit `home` (older saves without `home` fall back to `den.point`),
  returns there on cooldown, and comes after a Fae it has noticed in its
  sight (section 8).
- The roster across towns (early chaos only) and open-world areas (always
  respawning): Meadow Park (`until: "pup"`), pups, cats, and raccoons;
  Bubblegum Bay (`until: "bluebird"`), bluebirds and frogs; Pinecone Pass
  (`until: "hamster"`), hamsters; Sunberry Lane, bunnies, frogs, pups, and
  cats; Willowbrook Crossing, frogs, squirrels, and bunnies; Salt-Marsh
  Boardwalk, bluebirds, crabs, and bunnies; Cliffside Trail, bunnies and
  squirrels (plus hamsters after `hamster` and penguins after `lodge-keeper`);
  Clover Hills, lambs, hedgehogs, bunnies, squirrels, and raccoons; Whispering
  Woods, owls and raccoons; Crystal Cavern, bats and crystal moles. A species
  the story needs early has a den of its own with `chance` 1: the park's pond
  (pups), the bay's sand (bluebirds), and the pass's clearing (hamsters).
- `presentCritters(world, state)` lists every critter out in Fae's area, set
  pieces first, each with a `key` (a set piece's id, or `wild:<den>`) used
  for its Talk target (`critter:<key>`) and its render labels and info.
- Authoring checks (`areaConnectionErrors` extracted into
  `src/content/area-connection-checks.ts` and re-exported identically from
  `src/content/area-checks.ts`, Milestone 230 / Track E19R): a den must be on the
  floor; farther from every spawn than sight plus its kinds' touch radius,
  so Fae never arrives in a critter's sight; clear of every door by its
  radius plus that touch; and mostly in view (of 48 sample spots on rings
  round it, no more than a tenth with over half of a critter's body, 50 by
  70 units, drawn behind scenery). The loader
  (`critterErrors`) checks that set pieces are kinds placed once, dens list
  only the other kinds, a species has one sticker and it's in the album,
  and `after` / `until` name a set piece or a species.

### 6.2 Props and area kits (Milestone 32)
- An area's scenery (everything Fae can walk behind or bump into) is props:
  sprites cut from its painting, each with a ground footprint (solid), its
  own depth, and states. The ground plate is the painting with the lifted
  props and their cast shadows painted out.
- A prop is one object, and its picture is that whole object, top to feet,
  and nothing else. Furniture that reads as one piece is one prop (a desk and
  its chair). Things fixed to a wall (boards, signs, windows) stay in the
  painting: nobody walks behind them. A prop's footprint is its own ground
  contact (from the wall to its front, for wall-backed furniture); anything
  else solid that isn't an object (a pocket behind furniture nobody should
  enter, a gap too narrow to walk through, a strip along a wall) is a plain
  blocker. The authoring check `propDrawingErrors`
  (`src/content/area-checks.ts`, run by `just check`) holds every prop to its
  footprint: its picture covers every 5-unit column its footprint covers
  (one may go spare at an end), except where another prop in front of it
  there covers its footprint's front with its own picture (a tree's crown
  high above covers nothing), and in those columns reaches to within 15 units
  of its front. Its companion `propBlockerErrors` keeps plain blockers off
  props: a blocker over half or more of a footprint's cells is that prop's
  collision drawn again as a box.
- A catalogue, `content/props/<area>.json` (written by `tools/art/kit.ts`),
  lists the area's atlases (Pixi spritesheets in
  `public/assets/areas/<area>/props-N.json`, frames anchored at the prop's
  home point, 2 source px per unit, each a whole number of 5-unit columns
  wide) and its props: `{ canopy, painted, home: [x, y], states }`, every
  state `{ frame, shadow, footprint, silhouette }`. A `footprint` is a list
  of polygons relative to home (an arch has one per leg; a pile of planks
  none); `shadow` is a multiply decal frame or null; `silhouette` is
  `{ left, step: 5, columns }`, each column the frame's opaque runs as
  "top bottom ..." in units relative to home. Every prop has a `default`
  state.
- The area places them: `props: [{ id, prop, x, y, flip?, state?, rules? }]`.
  `rules` are `{ state, while }`: the first whose Ink variable is true sets
  the state, else `state` (default `default`). A `painted` prop is still on
  the plate (its neighbours overlap it there), so it must stay at home,
  unflipped, in its default state, with no rules. The loader resolves every
  placement into world units and rejects unknown props or states, duplicate
  ids, moved painted props, and rules reading undeclared Ink variables
  (`propRuleErrors`).
- Surface maps live beside props in `content/surfaces/<area>.json`: `{ default,
  precedence: "first", regions: [{ surface, polygon }] }`. `default` and each
  region's `surface` are from the closed set in section 3.3. Regions are tested
  in file order, polygons must have at least three finite points and stay inside
  the area's bounds, and every loaded area, including `harness`, has a file
  registered in `src/content/load.ts`.
- Collision: each prop's current footprint is solid for Fae, the party, and
  roaming critters, like a blocker (`sceneryArea`); spawning and joining
  party slots avoid them too.
- A flat state lies on the ground (Milestone 39, the lowered footbridge): it
  has no footprint, it's drawn on the ground layer under everyone (never in
  strips), and it never covers or hides anyone. `renderInfo().props` reports
  each prop's `flat`.
- A hidden state is a prop not being there (Milestone 49): in the catalogue it
  is only `{ "hidden": true }`, with no frame, no footprint, and an empty
  silhouette, so nothing is drawn and it covers nobody; a prop must have some
  state that isn't hidden. `renderInfo().props` reports each prop's `hidden`.
- Crossings (Milestone 39): an area's `crossings` are `{ id, polygon, opens }`:
  ground that's solid (water, say) until the Ink variable `opens` is true,
  then walkable (`sceneryArea`), like a bridge laid over it. The area checks
  walk every combination of an area's crossing flags as its own scenario,
  each prop in the states its rules allow then (a rule on an open flag
  settles the prop's state; one on a shut flag is skipped; any other rule may
  or may not hold): look points, set pieces, and party slots must work with
  every crossing shut, the floor must be one piece with every crossing open,
  and nothing may hide Fae in any scenario. A spawn may not stand on a
  crossing, a crossing may not overlap a door, and its flag must be a
  declared Ink variable.
- A kit subject can be a state of another (`stateOf: "<prop>.<state>"`) cut
  from another painting of the area at the same size (`painting`), so a
  state can be painted in place (the lowered footbridge and the pulled
  lever, from the field painted with the bridge down); it's registered
  against its prop's home and may be `flat`. `keepPieces` keeps every solid
  piece of an isolate in its crop (a deck a post cuts in two). An `exclude`
  polygon is part of neither the prop nor its hole: it stays in the plate.
- An added prop (`added: "<state>"`, Milestone 49) is an object the approved
  painting doesn't have, painted into an edit of it (`painting`, the same
  size) and cut there like a painted subject: it leaves no hole, since the
  plate is the painting without it. Its catalogue entry is hidden by default
  and drawn in the `added` state, which the area's rules show; it's drawn
  whole like a lifted prop (`painted` false). Rebuilding the default layout
  leaves it out.
- The Misty Path kit (Milestone 53) uses painted canopies and solids from its
  whole painting, plus a lifted rope bridge. The bridge's `across` state is a
  flat bridge from the second painting and is shown while `rope_bridge`.
  `mist-stones` and `seal-open` are added props from that second painting,
  hidden until `found_mist_way` and `seal_open` respectively. Only ink-outlined
  objects are taken from the second painting; its colour cast is not treated as
  new scenery.
- Depth: each prop's front edge is its footprint's southmost y in every
  5-unit column (`frontEdge`): straight across gaps between its polygons
  (between an arch's legs), flat past its ends, and the home y with no
  footprint. Someone whose feet are north of the front edge in a column is
  behind the prop there. The renderer draws each prop as vertical strips,
  sub-textures of its frame where consecutive columns share a front y, each
  strip sorted at that y with the characters' feet; the strips together draw
  exactly the frame. `propCovers` measures the same rule for the checks. A
  painted prop's strips are drawn only where they overlap someone in the
  depth layer (the plate already shows it everywhere else), which keeps a kit
  area as cheap to draw as its painting; `renderInfo().drawOrder` lists the
  strips drawn.
- Shadows are multiply decals on the ground layer, under everyone, and move
  with their prop.
- A canopy prop (the trees, the notice board) fades to 40% (0.08 a tick)
  while it covers more than 5% of Fae's body box;
  `renderInfo().canopies` lists them.
- The battle backdrop is rendered from the plate with every prop on it.
- The plaza (Milestone 32) is a kit: 20 props (the fountain; six benches;
  the four lamp arches, each one prop with a footprint per leg; the two
  planters and the flowerbed; the notice board; three trees; two bushes).
  Lifted (movable, with shadows): the fountain, the north, northwest,
  southeast, and south benches, and the two planters; bench-north was
  finished where the fountain hid its legs. bench-southeast has a `smashed`
  state (a pile of planks with purple scribbles, footprint empty). The rest
  are painted. Its blockers are the house and the four shops. The south-west
  critter den moved to (620, 810), clear of the arch.
- The indoor rooms (Milestone 33) are kits too, every prop painted (nothing
  indoors moves or changes yet; any can be lifted later): the bedroom (the
  bed, the desk, the desk chair, the shelf, the cat bed), the kitchen (the
  island, the dining set (the table, its four chairs, and the high chair),
  the sofa, the stair's newel post; the banister stays in the painting, since
  Fae never walks behind it), the school hallway (the trophy cabinet and the
  lockers on the nurse's block),
  the classroom, the gym, and the arcade (the five cabinets, the ticket
  counter, the claw machine, the skee-ball lane, and the gumball machine;
  the claw machine's `front` lists the lane, whose hood hides its right
  side). The kitchen's
  `stairs` spawn is (600, 650), facing right, so the whole party fits behind
  Fae at the foot of the stairs.
- The outdoor areas (Milestone 34) are kits too, so every area is: Meadow
  Park (the tree house, the tower, two bushes, the basket, five fence runs, the
  park sign, the pond), Bubblegum Bay (the near dock rail, the umbrella, the
  sign, three palms, two driftwood logs, three beach balls, the bucket, two
  spades, the picnic basket), Pinecone Pass (four pine stands, the lodge, the
  cocoa stand, three groups of benches, the bus shelter, the lift towers, the
  snowman, the signs), the Cliffside Trail (pines, rocks, the signpost, the
  lookout bench, the footbridge's near rail as one prop, two reed clumps),
  and the Whispering Woods (its trees, the tree house, three logs, two fern
  beds). Trees, ferns, reeds, the bay's sign and its umbrella fade while Fae
  is behind them (canopies).
  Every prop is painted but the woods' south log, which is lifted; the plates
  are the approved paintings but for its hole.
  The art room (Milestone 63) is also a kit: its two easels are lifted with a
  shadow, while its work table and supply shelves stay painted; the drying rack
  and the low cubbies are blockers. The table stays painted because a lifted
  table showed its plate's fill round its legs and papers; painted, the room
  is the approved painting pixel for pixel, and the table's silhouette (its
  top and everything on it) still hides Fae behind it.
- An area's floor is one piece: from any spawn, Fae can walk to every other
  (`areaConnectionErrors` reports a floor split by furniture).

## 7. Interaction and dialogue
- Targeting: the core targets the nearest interactable within
  `interact.range` (60 units) whose direction from Fae has a dot product of at
  least 0.34 with her facing. The shell shows the Talk prompt sticker (the
  interactable's `prompt` label in capitals) over that point. Nothing is
  targeted during a door transition or while dialogue is open.
- A confirm press (down this tick, up the previous tick) on a target starts
  its Ink knot.
- Dialogue is modular Ink (`content/story/main.ink` `INCLUDE`ing focused files
  under `content/story/{systems,chapters,party,town}/*.ink`), compiled by
  `tools/ink/compile.ts` with a deterministic disk `fileHandler` anchored at
  `content/story/` (rejecting missing/recursive/escaping includes, orphan `.ink`
  files, and native `POW`) to committed JSON at
  `public/assets/story/main.ink.json` (Milestone 177 / Track E0). Browser boots
  (`src/main.ts`, `src/dev/ui-gallery.ts`) fetch `assets/story/main.ink.json`
  through `loadBrowserContent()` (respecting Vite `BASE_URL` and iOS Capacitor
  `./` asset paths) before creating state; Bun, Vitest, and headless sims load
  the same file synchronously from disk through `loadContent()` /
  `loadStoryFromDisk()`. inkjs runs inside the core through `src/core/ink.ts`:
  each command (start a knot, next line, choose) loads the saved Ink state,
  runs once, and saves it again; `storySeed` comes from the game seed. Ink
  variables are the canonical story flags; there is no separate flag system.
  Lines name their speaker with a `# speaker: Name` tag.
- A line may carry `# travel: <area>.<spawn>`. The target remains in the
  dialogue state through that line and its close, then starts the same 18-tick
  fade as a door, placing Fae and the party at the named spawn and autosaving
  on arrival. Load validation rejects travel tags naming an unknown area or
  spawn. The bus line (Milestone 24, updated for open-world discovery) is three
  stops' knots (`bus_stop`, `bay_bus_stop`, `pass_bus_stop`) travelling between
  `plaza.bus-stop`, `bay.bus-stop`, and `pass.bus`. Towns must be discovered on
  foot before fast-traveling to them: silent arrival knots (`arrive_bay`,
  `arrive_pass`) set `visited_bay` and `visited_pass` when Fae arrives in `bay`
  or `pass`. Bubblegum Bay unlocks once `visited_bay` (or legacy `sue_joined`)
  is true; Pinecone Pass unlocks once `visited_pass` (or legacy `rode_bus`) is
  true; riding back home to Cloverhollow is available any time.
- The finale tags (Milestone 56) take no argument (load validation refuses
  one) and act as their line's dialogue closes. `# ending` (the last line of
  `tree_ending`) emits an `ending-save` event carrying the dream as it stands,
  dialogue closed and `finale` null, then wakes Fae: `finale` becomes
  `morning`, she is in the bedroom at `bed` (her safe spot too) with Maddie
  alone, `morning_start` sets `awake` and clears `dreaming`, and Mom's `mom`
  knot opens. `# credits` (the last line of `front_door_morning`) sets
  `finale` to `credits`. A story with `# ending` must have the bedroom, its
  `bed` spawn, and the `morning_start` and `mom` knots (load validation). The
  morning and the credits are section 7.4.
- A line may carry `# buy: snack <price>`: as it's shown, Fae pays `price`
  coins for one snack if she has them (`purchaseSnack`). The story's
  `coins()` external answers her coins, so a shop only offers to sell when
  she can pay. The snack shops are the plaza bakery (interactable `bakery` at
  (1180, 420), under its window) and Pinecone Pass's cocoa stand
  (`cocoa_stand`), 5 coins a snack. Their choices are sticky (`+`), so they
  sell on every visit.
- A line may carry `# buy-treat: <treat-id> <price>`: as it's shown, if Fae has
  `price` coins she pays them and gains one of `<treat-id>` in `state.treats`
  (capped at 99 per treat, `purchaseTreat`), emitting the `item` sound cue. Load
  validation (`storyTagErrors`) checks every `buy-treat` tag against
  `content/treats.json` so only known treats at their exact content prices are
  accepted. The plaza's `grocery` and `ice_cream` knots use sticky choices
  (`+`) gated on `coins()` with zero new Ink `VAR` declarations.
- A line may carry `# gift: snack <count>`: as it's shown, Fae gets `count`
  snacks for free (the clubhouse fridge, Milestone 43). `# gift: coins
  <count>` gives her coins (the pond's tin, Milestone 47), `# gift: treat
  <treat-id> <count>` (Milestone 111) grants `count` of a known treat from
  `content/treats.json` via `addTreat` (capped at 99), and `# feed: snack
  <count>` gives snacks away (a treat for an animal friend), never below
  none; the story only offers it when `snacks()` says she has one. Item tags
  (`buy`, `gift`, `feed`) act on every line they're on, a conversation's
  opening line and a locked door's included.
- Load validation (`src/content/story-checks.ts` `< 265` lines, with Milo
  foreshadowing, mini-boss vignette, arc integrity, and ending validators
  `MILO_FORESHADOW_BEATS`, `MINIBOSS_VIGNETTES`, `collectKnotBranches`,
  `miloArcIntegrityErrors`, and `endingContentErrors` extracted into zero-cycle
  `src/content/story-milo-checks.ts` `< 280` lines and re-exported identically
  through `src/content/story-checks.ts` and `src/content/load.ts`, Milestones
  148, 189, 239 & 361 / Track E19CI) reads every tag in the compiled
  story (`storyTags`: a
  tag's text follows its `#` command, and its `/#` may close in an enclosing
  container) and rejects a travel tag naming an unknown area or spawn, any
  `buy` tag but `snack <digits>`, any `gift` tag but `snack <count>`,
  `coins <count>`, or `treat <known-treat-id> <count>`, any `feed` tag but
  `snack <count>`, each count 1 or more, any `heal` tag but `full` (which
  restores full persistent Life & Magic via `restoreFullVitals`),
  any `play` tag but `<game> <digits>` naming an arcade, cooking, fishing,
  or taco truck game (`claw`, `skee`, `mole`, `comet`, `cook-nuggets`,
  `cook-mac`, `fish`, `taco`), any `expr:` tag outside `STORY_EXPRESSIONS`
  (`neutral`, `happy`, `worried`, `determined`, `surprised`), and any `pose:`
  tag outside `STORY_POSES` (`idle`, `sit`, `cheer`, `shock`, `tool_lantern`,
  `tool_lasso`, `tool_flute`, `talk`, with optional target prefix
  `fae`, `maddie`, `sue`, `jordan`, or `party`). `miloSecrecyErrors` verifies
  zero §1.2 Milo name leaks across all branches of pre-reveal knots, and
  `miloArcIntegrityErrors` verifies reachability, variable flips, and strict
  §1.2 culprit secrecy across all 5 Milo foreshadowing beats, 5 subtle
  `"Quiet Clue:"` journal notes, and 6 empathetic mini-boss pre-battle
  vignettes.
- Acts 1 to 3 Narrative Depth, Milo Foreshadowing Arc & Empathetic Mini-Boss
  Vignettes (Elevation Track E10, Milestone 239):
  - Enriches Acts 1 to 3 dialogue voice, humor, character specificity, E3
    `# expr:` portraits, E2 `# pose:` cues, and kinetic rich-text markup across
    `act1_morning.ink`, `act1_school.ink`, `act2_bay.ink`, and `act3_pass.ink`
    while preserving all existing sim choice indices and replay hashes.
  - Adds 5 subtle, strictly §1.2-compliant Milo foreshadowing beats tracked by
    `milo_beat_school`, `milo_beat_plaza`, `milo_beat_bay`, `milo_beat_pass`,
    and `milo_beat_loft` (`milo_foreshadow_school`, `milo_foreshadow_plaza`,
    `milo_foreshadow_bay`, `milo_foreshadow_pass`, `milo_foreshadow_loft`),
    paired with 5 choreographed JSON cutscenes in `content/cutscenes/milo-*.json`
    and 5 non-spoiler `"Quiet Clue:"` entries in `content/story/systems/journal.ink`
    that never name Milo early.
  - Adds 6 empathetic pre-battle stress vignettes (`vignette_mrs_flurry`,
    `vignette_ms_rowan`, `vignette_mr_bell`, `vignette_ms_coral`,
    `vignette_mr_pip`, `vignette_chef_mateo`), tracked by `vignette_*_seen` and
    choreographed via `content/cutscenes/miniboss-*.json`, illuminating the
    relatable everyday overwhelm each chaos spell exaggerated.
- A line may carry `# play: <game> <price>` (Milestone 44): the dialogue keeps
  it to its close, and then, if Fae has the coins, she pays them and the game
  opens (spec 8.2). It is the one place a game's price is set.
- A line may carry `# trade: <prize> <price>` (Milestone 45): as it's shown,
  Fae pays `price` tickets for the prize if she has them and hasn't won it,
  and it joins `state.prizes`. The loader allows only the ticket counter's
  prizes at their content prices (`storyTagErrors` is given the counter's
  prices), so the story's offers can't drift from the counter's.
- The Ink adapter skips blank lines (a conditional line whose condition is
  false), and looks past blank lines after a line, so choices that follow
  them come with that line rather than as an empty step. The story's
  externals, `calmed(name)`, `coins()` (Fae's coins), `snacks()` (her
  snacks, Milestone 47), `won(prize)` (a prize she has won),
  `plushesLeft()` (how many plushes are still in the claw machine),
  `tickets()` (her tickets, Milestone 45), `withParty(id)`, `lanternOn()`,
  `areaCalm()`, `level()`, `stickers()`, `treats()`, and `bossesCalmed()`
  (Milestone 144), are answered from the core's state (`inkFacts`) for every
  command, not only a knot's first line. `calmed` answers a set piece by its id
  from its own mood, and a species once Fae owns its sticker (she has calmed one
  of them, anywhere).
- The flute (Milestone 47, extended in Milestone 189): a flute press, once
  `has_flute` is true and Fae is free (no dialogue, battle, journal, or door),
  checks `findLullabyFluteSpot` (`src/core/heart-to-hearts.ts`) first when
  Toby's Sleepy Lullaby quest (`lullaby_quest`) is active and opens an
  unrecorded nearby musical landmark (`lullaby_plaza`, `lullaby_park`,
  `lullaby_woods`, within 115 units); otherwise it opens the story's `flute`
  knot like a talk. Its first line plays the `flute` story sound.
- Party Heart-to-Hearts & Interactive Multi-Step Town Quests (Elevation Track
  E11, Milestone 189):
  - Six optional Heart-to-Heart scenes live in
    `content/story/party/heart_to_hearts.ink` (included from
    `content/story/main.ink` and tracked by pure `src/core/heart-to-hearts.ts`:
    `HEART_TO_HEARTS`, `heartToHeartSpotsInArea`, `heartToHeartSummary`):
    `h2h_fae_maddie` (Fae's Bedroom + Meadow Park unseen fallback, Mom & Dad's
    journal gift when baby Oliver was born and Maddie curling up beside it on
    night one per `NOTES.md`), `h2h_fae_sue` (Bubblegum Bay dock, sea-glass
    compass courage), `h2h_fae_jordan` (Pinecone Pass lookout, taking a
    breather from being the cheerful guide), `h2h_sue_jordan` (Bon Appetit
    Café, hot cocoa vs. sea-salt taffy treaty), `h2h_clubhouse_trio`
    (Clubhouse snack night found-family reflection strictly obeying §1.2
    secrecy before `milo_revealed`), and `h2h_sanctuary_encore` (post-finale
    Wildlife Sanctuary encore with Milo once `milo_revealed` is true).
  - Active Heart-to-Heart spots participate in `targetInteractable` without
    mutating static `area.interactables`, projecting a warm rose-blush
    `♥ HEART` prompt cue (`tone: "heart"`, `.sticker-prompt.is-heart`,
    `data-tone="heart"`, >= 8:1 contrast) in `computePromptScreenView` and
    `createPrompt`. Completing scenes awards Journal memories, coins, snacks,
    specialty treats, and `h2h_*_done` friendship flags (replayable without
    re-granting gifts).
  - Four tool-driven multi-step Living NPC quests live in
    `content/story/town/living_npcs_valley.ink` and `living_npcs_wilds.ink`
    (with tool-gated entry hooks in `shops.ink` and `homes.ink`): Grandpa
    Barnaby's Star Chart (3 invisible Blacklight Lantern `glows` across
    `plaza`, `bay`, `pass`), Rosie's Runaway Kite Chain (4 Rainbow Lasso
    ribbon tails across `park`, `lane`, `crossing`, `boardwalk`), Toby's
    Sleepy Lullaby (3 Harmony Flute musical landmarks across `plaza`, `park`,
    `woods`), and Chef Bea's Valley Spice Run (Coastal Sea-Salt in `bay`,
    Alpine Pine-Sugar in `pass`, Woodland Mint in `woods`). All new lines carry
    validated `# expr:` and `# pose:` direction tags, zero §1.2 Milo leaks
    (also tightening `journal.ink`'s Milo identity line behind
    `milo_revealed`), and zero Save v10 or QA-pack hash drift.
- The calm hook (Milestone 43): after every battle that ends in a calm (the
  reward's last confirm), the core runs the story's `on_calm` knot, if it has
  one, with the facts as they are then, and keeps the variables it sets. It
  must print nothing: a hook that prints a line or offers a choice changes
  nothing. The story uses it to count calms for the clubhouse garden.
- Dialogue state machine (core):

  ```
  typing ──confirm──▶ shown (the whole line at once)
  typing ──ticks────▶ shown (interact.revealPerTick characters per tick)
  shown, choices    ──up/down──▶ move the selection (wraps)
  shown, choices    ──confirm / touch choose──▶ Ink choose ▶ next line
  shown, no choices ──confirm──▶ Ink next ▶ next line, or closed when ended
  ```

  While a line is typing, directions and choice taps are ignored. While
  dialogue is open Fae doesn't move, doors don't fire, cancel and menu are
  ignored (v0), and Maddie keeps settling until she sits. The press that
  closes a dialogue cannot reopen it.
- Shell contract: the root element has `data-dialogue="open"` while a dialogue
  is open (CSS hides the movement stick) and loses it on close. Choices appear
  once the line has finished typing; the advance arrow shows only on a fully
  shown line without choices. A tap on a choice sticker reaches the core as
  `choose: index` in that tick's action frame.
- Pointer and touch click-to-advance ergonomics (Milestone 126):
  - `shouldAdvanceDialogueClick` (`src/ui/sticker.ts`) returns `true` when the
    dialogue card is visible and either still revealing characters
    (`revealed < text.length`) or advanceable without choices
    (`canAdvance && choices.length === 0`). `createDialogueBox` exposes
    `onAdvance`, toggles `.is-clickable` (`cursor: pointer; pointer-events: auto`)
    on `.sticker-dialogue`, and shows a full-screen transparent
    `.dialogue-advance-tap` (`z-index: 8`, above the canvas and below
    `.battle-check-tap`, `.touch-controls`, HUD, dialogue, choices, prompts,
    and modals, hidden under modal overlays and `[hidden]`); clicking or tapping
    `.sticker-dialogue` (ignoring clicks inside `.sticker-choice` /
    `.sticker-choices`) or any open non-action-target area on screen emits a
    `confirm` tap via `touch.tapButton("confirm")` in `src/main.ts`, so players
    can reveal and advance overworld, cutscene, battle, arcade, and level-up
    dialogue from anywhere without accidentally picking an open choice or
    confirming a battle command prompt.
  - `createPrompt` (`src/ui/sticker.ts`) marks `.sticker-prompt` as an
    interactive button (`role="button"`, `aria-label` synced to `view.label`
    while visible and removed when hidden so VoiceOver announces `"TALK"`,
    `"LOOK"`, `"SWING"`, `"DIG"`, `"SIT"`, `"PET"`, or `"PUSH"`,
    `cursor: pointer; pointer-events: auto; touch-action: manipulation;
    -webkit-tap-highlight-color: transparent` with `.sticker-prompt-arrow` kept
    at `pointer-events: none`) and exposes `onActivate`, wired to
    `touch.tapButton("confirm")` so clicking or tapping the floating
    `TALK`/`LOOK`/`OPEN`/`PLAY`/`PET`/`SIT` pill activates the interaction
    directly on both desktop and touch devices (at `--z-prompt: 45`, above
    `.touch-stick-surface`). In touch mode (`:root[data-touch="on"]`),
    `.sticker-prompt:active` provides tactile press feedback
    (`filter: brightness(0.95); transform: translate(-50%, calc(-100% - 43px)) scale(0.97)`),
    flattened cleanly to `transform: translate(-50%, calc(-100% - 45px))` under
    both `@media (prefers-reduced-motion: reduce)` and
    `:root[data-reduced-motion="on"]` (Milestone 302 / Track E19AZ).
- Ink choices are once-only by default, so every knot must still say
  something sensible on a revisit (the window's `again` stitch remembers the
  plan). A choice offered on every visit (the shops, the bus stops, the
  teacher and nurse) is sticky (`+`).
- The dialogue UI is the DOM overlay in the sticker style: cream paper,
  die-cut border, dark-brown rounded text, speaker name, and choices navigable
  by keyboard, gamepad, and touch.

### 7.1 Sticker UI layout
- Global iOS WKWebView / Mobile Safari tap-highlight & double-tap-zoom hygiene
  (Milestone 364 / Track E19CK): `index.html` declares
  `-webkit-tap-highlight-color: transparent` on `html, body, #app`, and
  `src/ui/sticker.css` sets `-webkit-tap-highlight-color: transparent` and
  `touch-action: manipulation` on `button, [role="button"], [role="tab"], [role="option"]`
  before component rules (so higher-specificity `touch-action: none` surfaces
  like `.touch-stick`, `.arcade-overlay`, and `.skee-board` still override it
  cleanly).
- The dialogue sticker is anchored inside the bottom safe area, at most 900 CSS
  pixels wide and about three lines tall. Body text is at least 18 CSS pixels and
  is limited to roughly 45 characters per line.
- Dialogue leaves the confirm, cancel, and menu touch buttons clear at 874x402,
  1180x820, and 1280x720. The virtual stick is hidden while dialogue is open.
- Choice stickers have at least 44 CSS pixel touch targets and body text has at
  least 7:1 contrast against the paper.
- Nunito's Latin variable font is shipped under OFL in
  `src/assets/fonts/nunito`. It was
  chosen for its friendly rounded forms and strong small-size legibility. It
  loads with `font-display: swap`, so text measured to fit (an arcade
  close-up's marquee, the fridge's front) is measured again when the page's
  fonts finish loading: measured before, it was fitted to the fallback font.
- UI safe-area insets are centralized as `--safe-top`, `--safe-right`,
  `--safe-bottom`, and `--safe-left`, sourced from the platform environment.
  Dialogue, choices, prompts, and touch controls all use these variables. A
  dialogue-open root attribute hides the virtual stick while preserving the
  confirm, cancel, and menu buttons.
- When touch controls are shown, the root has `data-touch="on"`, and CSS sets
  `--touch-reserve-right` to the confirm and cancel buttons' width plus their
  margin, the right inset, and 12 px. The dialogue box and choices end at that
  reserve, so they never cover the buttons. While Comet Cruise is open,
  `--touch-reserve-left` is the room its two arrows take at the bottom left,
  and its close-up keeps clear of it. Five or more choices on a screen
  at most 560 px tall sit in two columns, filled top to bottom, so every
  choice stays on screen at its 44 px height. It is pure CSS (no measuring in
  JavaScript), so it follows the insets as iOS applies them; `just ios-smoke`
  asserts it on the simulator.
- Speaker tags are cream or subtle pastel-tinted stickers (`speakerAccent` in
  `src/ui/portraits.ts`, with pure zero-DOM declarative speaker/expression/cast
  constants, types, and lookup tables extracted into `src/ui/portraits-data.ts`
  and re-exported identically from `src/ui/portraits.ts`, Milestones 80, 142 &
  284 / Track E19AP, >= 8:1 dark ink contrast) with
  dark ink lettering, an ink outline, light die-cut rim, and a soft shadow.
  `speakerAccent` also strips an optional leading `"fizzy "` prefix and maps
  `"Fizzy Kid"` to `"mystery"`, so every non-sign story speaker and all six
  mini-bosses (`Fizzy Mr. Pip`, `Fizzy Mrs. Flurry`, `Fizzy Ms. Coral`,
  `Fizzy Ms. Rowan`, `Fizzy Mr. Bell`, `Fizzy Kid`) wear their true speaker
  accent. Every non-sign speaker across all compiled `# speaker:` tags and
  critters (113/113 = 100%, including Plaza sidewalk windows `Baker` -> `chef`,
  `Grocer` -> `pippin`, `Scoops` -> `penny`, and Pinecone Pass `Cocoa seller`
  -> `pass-keeper`, Milestone 151) also displays a circular die-cut portrait
  medallion (`.sticker-portrait`, Milestone 185 / Elevation Track E3, Art Wave
  A2, expanded to 22 cast members in Milestone 271 / Elevation Track E21, Art
  Wave D1): the 10 core cast members (`CORE_EXPRESSION_CAST_IDS`: `fae`,
  `maddie`, `sue`, `jordan`, `milo`, `mom`, `dad`, `barnaby`, `teacher` / Ms.
  Maple, and `nurse` / Nurse Holly) and 12 expanded cast members
  (`WAVE_D_EXPRESSION_CAST_IDS`: all 6 mini-bosses `taco-chef` / Chef Mateo,
  `principal` / Mr. Bell, `arcade-keeper` / Mr. Pip, `lodge-keeper` / Mrs.
  Flurry, `lifeguard` / Ms. Coral, `art-teacher` / Ms. Rowan — covering both
  calm and `"Fizzy ..."` battle Talk speakers while keeping `"Hooded kid"` /
  `"Fizzy Kid"` strictly unmapped from `"milo"` for §1.2 spoiler safety — plus
  6 key townsfolk/friends `coach` / Coach Ash, `buster` / Buster, `fern` /
  Ranger Fern, `rosie` / Rosie, `pippin` / Grocer Pippin, and `penny` /
  Scooper Penny) display bespoke warm-watercolor bust portraits in 5
  expressions (`neutral`, `happy`, `worried`, `determined`, `surprised`) packed
  across two iOS-safe `<= 2048 px` alpha-WebP atlases (`PORTRAIT_ATLASES`:
  `public/assets/portraits/portraits.{json,webp}` `2000×1000` 50 frames via
  `tools/art/build-portraits.ts` & `art/recipes/portraits-expressions.json`,
  and `PORTRAITS_CAST_ATLAS`
  `public/assets/portraits/portraits-cast.{json,webp}` `2000×1200` 60 frames
  via `tools/art/build-portraits-wave-d.ts` & `art/recipes/portraits-wave-d.json`,
  200×200 cells, `cropMode: "bust"` zoomed cleanly to 88% inside the 68 px
  desktop / 58 px phone medallion with subtle expression ring tints, preloaded
  and decoded in `src/shell/assets.ts`, warmed across all `PORTRAIT_ATLASES`
  (both `portraits.json` and Wave-D `portraits-cast.json`) in `src/main.ts`
  `warmPortraits` (`Promise.all(PORTRAIT_ATLASES.map((a) =>
  assets.decodeAtlasImage(a))).then(invalidate)`, Milestone 277 / Track E19AM),
  and routed by `expressionAtlasForCast` /
  `isExpressionPortraitAtlas`), while all other NPCs and critters
  gracefully fall back to `cropPortraitFrame` over their existing character or
  critter sprite atlas. Ink `# expr: neutral|happy|worried|determined|surprised`
  tags are extracted purely from serialized `state.ink` (`extractInkCurrentTags`
  & `extractInkExpression` in `src/shell/battle-view-model.ts`, re-exported from
  `src/shell/view-models.ts`; `parseExpressionTag` in `src/ui/portraits.ts`,
  zero `src/core` or save-version changes). The
  `.sticker-dialogue` card renders as tactile hand-inked deckled watercolor
  paper (`#faf3e1` opaque base with cold-press SVG grain sheen, organic deckled
  border radii, inset warm-sepia dashed stitching, tucked diamond-pip nameplate
  ribbon, and a world-anchored inline-SVG `.sticker-tail` speech pointer for
  `left` / `right` / `center` speakers resolved via
  `resolveDialogueSpeakerSide`). Inline kinetic storybook markup is parsed and
  rendered incrementally through pure, zero-`innerHTML` DOM nodes in
  `src/ui/rich-text.ts` (`{shake}`, `{wave}`, `{pop}`, `{whisper}`,
  `{color:berry|teal|gold|lavender}`, and `{pause:N}` dramatic reveal beats
  that pause both reveal cadence and talking bob without altering core dialogue
  state; all four color accents and `{whisper}` exceed 7.5:1 WCAG AAA contrast
  on `#faf3e1`, `aria-live` announces stripped plain text — emitting plain text
  without a leading `": "` colon whenever `view.speaker === null` so narrator,
  battle-prompt, and level-up VoiceOver announcements read cleanly (Milestone
  293 / Track E19AT) — and Reduced Motion
  disables shake/wave/pop animations while preserving color, bold weight, and
  italic tint). Talking bob motion (`portrait-bob`) stays scoped strictly to
  `.sticker-portrait.is-talking .sticker-portrait-img` in `src/ui/sticker.css`
  (suppressed under both `@media (prefers-reduced-motion: reduce)` and
  `:root[data-reduced-motion="on"]`) so removing `.is-talking` when a line
  finishes revealing or hits a `{pause:N}` beat never restarts
  `sticker-medallion-pop` on `.sticker-portrait`. Dialogue panels and choice
  stickers use brief reduced-motion-guarded pop-in motion; dialogue panels and
  TALK prompts use a low-opacity inset dashed stitch border. Labels use Nunito
  800, choices use 600, and body copy uses 400 for readable small-size text.

### 7.2 Title screen layout
- The title screen (`src/ui/title.ts`, Milestone 97 polish) is the top layer
  (`--z-title`) over a warm radial cream halo (`#fffaf070` -> `#fffaf028` ->
  `#f8edcf18`) above the area painting: the "Wilds of Cloverhollow" wordmark
  (`Nunito 900`) on a gently tilted (`-1.2deg`) warm cream-to-ivory parchment
  die-cut sticker plate (`.title-plate`) with inset warm-brown dashed stitching
  (`::after`), an upper-right four-leaf clover sprig (`.title-clover`), and a
  complementary bottom-left botanical wildflower/clover sprig (`.title-blossom`,
  `aria-hidden="true"`, zero text). Choice-style option stickers sit centred
  below it, at least 44 px tall: unselected buttons use warm cream paper
  (`--sticker-paper`), while the selected button uses `--sticker-green` with a
  subtle spring lift (`translateY(-2px)`), a zero-text CSS leaf/pip selection
  indicator (`::before`), and deepened dark-espresso detail ink (`#362313`,
  > 7.5:1 contrast on `--sticker-green`). All transitions and motion respect
  `prefers-reduced-motion: reduce`.
- Modes: `fresh` (no save: New game only), `continue` (a save exists:
  Continue, with a detail line saying where Fae is and how many stickers she
  has, then New game), and `confirm` (choosing New game over a save asks
  "Start a new game? Your saved game will be replaced." with "Yes, start over"
  and "No, go back", No selected by default, on a stitched parchment modal card
  over a soft dim, with matching `::before` selection pip). The `.title-confirm`
  modal declares `role="alertdialog"`, `aria-modal="true"`, and
  `aria-labelledby="title-confirm-text"` (targeting `.title-confirm-text`), and
  clicking the dimmed backdrop outside `.title-confirm-card` cancels cleanly via
  `confirm-no` without wiping the save (Milestone 227 / Track E19P).
- `data-title="open"` on the root hides the touch controls; the option and
  confirm stickers take taps directly, and keys move the selection.
- **3-Slot Storybook Save Bookmarks UI (`src/ui/save-bookmarks.{ts,css}`,
  `src/ui/save-bookmarks-card.ts` extracted in Milestone 277 / Track E19AM with
  all public types and helpers re-exported identically from
  `src/ui/save-bookmarks.ts`, `src/ui/save-bookmarks-mastery.{ts,css}` added in
  Milestone 388,
  `src/ui/title.{ts,css}`, `src/shell/title-flow.ts`, Milestone 264 / Track
  E24):** Below `.title-options` on the live Title Screen sits a tactile
  hand-inked ribbon trigger pill (`.title-bookmarks-btn`, `>= 44 px` tall,
  color-coded to the active bookmark slot with 3 slot status dots and adaptive
  `B` / `Y` keycap hidden on touch; omitted and hidden when `TitleView.bookmarks`
  is `undefined` so `ui-gallery` baselines stay pixel-identical with zero DOM
  churn). Clicking/tapping `.title-bookmarks-btn`, pressing `B` (or `J`), or
  pressing Gamepad `Y` on the Title opens the `.save-bookmarks-overlay` modal
  (`role="dialog"`, `aria-modal="true"`, `aria-labelledby="save-bookmarks-title"`,
  `z-index: calc(var(--z-title) + 2)`), displaying 3 pastel ribbon Bookmark
  cards side-by-side across desktop (`1280x720`) and phone landscape (`874x402`):
  Slot 1 (**Clover Mint** `#a2ce8f`), Slot 2 (**Bubblegum Rose** `#f2b2c6`),
  and Slot 3 (**Starlight Butter** `#f5dc82`), each headed by a subtle desktop
  `1`/`2`/`3` quick-jump keycap (`.save-bookmark-key`, `aria-hidden="true"`,
  hidden under `:root[data-touch="on"]`, Milestone 388). Each occupied card shows
  an area watercolor swatch tinted by land accent, current location name,
  a compact pastel 4-Act chapter pill (`.save-bookmark-act-pill`, `data-act="1"`
  sage `#e2f4df`, `data-act="2"` aqua `#dff2fb`, `data-act="3"` butter `#fdf2d2`,
  `data-act="4"` lavender `#ede6fa`, `.is-complete` warm gold `#ffeaa0`,
  `"Act 1"`..`"Act 4"` / `"★ Complete"`, hidden on empty bookmarks, Milestone
  339) and butter-cream party level pill (`.save-bookmark-level`, `"Lv N"`,
  hidden on empty bookmarks, Milestone 388) tucked inside `.save-bookmark-meta`
  beside the deduplicated land/timestamp subtitle (leaving `.save-bookmark-area`
  text unchanged and appending `Level N, P% Valley Mastery` alongside `actLabel`
  in the card's accessible `aria-label`), up to 4 circular die-cut mini party
  portraits (`Fae` + `Maddie`/`Sue`/`Jordan` from `PORTRAITS_ATLAS`, calling
  `speakerPortrait(id, summary.crown !== "none" ? "happy" : "neutral")` in
  `src/shell/title-flow.ts` so crowned Valley Explorer / Valley Legend
  bookmarks beam `"happy"` while standard saves stay `"neutral"`, Milestone 283),
  Stickers/Gems/Ribbons counter pills, a sleek emerald-to-gold live **Valley
  Mastery** progress bar (`.save-bookmark-mastery` / `.save-bookmark-mastery-track`
  with `role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax="100"`,
  `aria-valuenow`, shifting to radiant warm gold `.is-complete` + `★ 100%` at
  `100%`, hidden on empty bookmarks, Milestone 388), a golden crowned `100%
  Valley Explorer` or live `${ribbonTotal}/${ribbonTotal} Valley Legend` banner (`20/20 Valley Legend`, Milestone 503) when complete, and `>= 44x44 px` `Play`,
  `Copy`, and `Erase` buttons (`Start Fresh Here` on empty cards). `Copy` and
  `Erase` open cozy inline two-step `alertdialog` sub-prompts (`"Copy Bookmark
  N"` target picker; `"Clear Bookmark N?"` with `"Keep bookmark"` focused by
  default). Supports full keyboard (`ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight`/
  `[`/`]`/`Digit1`–`3`/`Home`/`End`/`C`/`Enter`/`Space`/`Z`/`X`/`B`/`Backspace`/`Escape`
  (with `Backspace` cancelling Copy/Erase sub-prompts or closing Save Bookmarks cleanly, Milestone
  376 / Track E19CS),
  edge-triggered Gamepad (`D-Pad`/`LB`/`RB`/`A`/`B`/`Y`, with
  `src/shell/input-shortcuts.ts` deferring `consumeBumperStep()` while
  `ctx.titleMode !== null` and `src/main.ts` forwarding `consumeBumperStep()`
  into `titleCtrl.pollGamepad` so the very first bumper press is never dropped,
  Milestone 323 / Track E19BM), polite live status announcements, `-webkit-touch-callout:
  none` + `-webkit-tap-highlight-color: transparent`, Reduced Motion parity,
  and WCAG focus restoration back to `.title-bookmarks-btn` on close. Tactile
  dialog foley is projected via `saveBookmarkFeedbackEffect` (`card-open` on
  dialog or Copy/Erase prompt open, `card-close` on dialog or prompt cancel,
  `paper-flip` on slot focus/navigation, `toggle-on` on Copy confirm, and
  `sticker-peel` on Erase confirm; Milestone 269).

### 7.3 Boot and the title flow
- **Living Storybook Title Screen (`src/render/title-life.ts`, `src/render/view.ts`,
  `src/render/entity-layer.ts`, `src/main.ts`, Milestone 273 / Track E27):**
  While `titleMode !== null`, core `state` stays 100% frozen (never calling
  `step()` so `Continue` restores the exact save `stableHash` byte-for-byte),
  while a pure presentation ambient clock (`stepTitleClock` /
  `createTitleClock`) advances smoothly in `requestAnimationFrame` and resets
  strictly to `0` whenever paused in harness mode, under `isReducedMotionActive()`,
  or after the title closes (keeping existing Title Playwright baselines
  deterministic). While live, `TitleLifeRenderer` and `GameView.render` layer a
  gentle `±10 px` × `±7.5 px` figure-eight breathing camera drift clamped
  strictly inside area bounds (`computeTitleCameraDrift`), 16 drifting pastel
  clover/cherry/peach/buttercup petals, 18 sunlit golden floating dust motes,
  3 fluttering `ambient-sheet` pink/blue watercolor butterflies framing the
  wordmark plate (`evaluateTitleAmbientParticles`), live area atmosphere &
  ambient flyer motion, and subtle cozy idle breathing / tail-sway motion on
  Fae, Maddie, and accompanying party sprites (`computeTitleEntityPose`).
- **Celebratory Hand-Inked "New Discovery!" Tool & Feature Cards
  (`src/shell/discoveries.ts`, `src/shell/discovery-catalog.ts`,
  `src/shell/discovery-steps.ts`, `src/shell/discoveries-detect.ts`,
  `src/ui/discovery-card.ts`, `src/ui/discovery-card-art.ts`,
  `src/ui/discovery-card.css`, `src/shell/overlay-gates.ts`, `src/main.ts`,
  Milestone 273 / Track E27 + post-sprint reconciliation):**
  Pure unlock-diff detector (`detectUnlockedDiscoveries`, `diffNewDiscoveries`)
  watches live overworld state transitions across all 9 active major unlocks
  (`lantern` Blacklight Lantern, `lasso` Rainbow Lasso, `flute` Harmony Flute,
  `charm-pins` Backpack Charm Pins, `dual-combos` Dual-Friend Combos,
  `clubhouse-garden` Clubhouse Magical Garden, `encore-shrine` Dream Encore
  Shrine, `skills` Character Skills & Spells when any party member learns a
  Lv 3+ skill, and `valley-map` Fullscreen Valley Map when stepping into or
  unlocking a second region outside Cloverhollow; Milestone 290 / Track E19AR
  removed the stale `dash` Cozy Dash card after Cozy Dash removal in
  `53f4ffd4`, while `parseSeenDiscoveries` cleanly drops any legacy `"dash"`
  entry in saved preferences) without mutating `src/core` state or bumping save
  versions. Persists seen IDs via
  `createPreferenceStore("cloverhollow-discoveries")`, syncs baseline on
  boot/reset/save load, and strictly bypasses auto-popup during paused harness
  stepping (`live: false`). Displays a die-cut watercolor `role="dialog"`
  (`aria-modal="true"`) card once the overworld is clear with a
  `★ NEW DISCOVERY! ★` pastel ribbon, bespoke zero-`<text>` hand-inked SVG
  medallion paired with a bottom-right circular watercolor mentor/companion
  portrait medallion badge (`.discovery-portrait-badge`, `28 px` single /
  `24 px` twin stack on desktop; `24 px` / `20 px` on phone `<= 480 px` height,
  mapped exhaustively across all 9 `DiscoveryIconKind`s by `discoveryPortraitCast`
  in `src/ui/portrait-medallion.ts` — Jordan for `lantern`, Coach Ash `"coach"`
  for `lasso`, Fae for `flute`/`clubhouse-garden`, Fae + Maddie for
  `charm-pins`/`skills`, Sue + Jordan for `dual-combos`, Ranger Fern `"fern"`
  for `encore-shrine`, and Fae + Jordan for `valley-map`), adaptive Keyboard /
  Gamepad / direct-touch iOS control badges (`resolveDiscoveryControl`, zero
  removed `✓`/`×` button copy), `item` / `sticker` chime +
  `"light"` haptic, `>= 44 CSS px` interactive targets, WCAG focus restoration,
  `:root[data-discovery="open"]` defensive suppression of competing HUD/chrome/
  touch controls, and `discoveryOpen` gating across
  `src/shell/overlay-gates.ts`.
  - **3-Step Explorer-Tool Walkthrough (`lantern`, `lasso`, `flute`):**
    Acquiring any of the 3 major explorer tools opens a 3-step interactive
    walkthrough (`resolveDiscoverySteps` in `src/shell/discovery-steps.ts`,
    re-exported from `src/shell/discovery-catalog.ts`) inside the Discovery
    Card while the other 6 discoveries remain single-step cards. Each tool walks through its
    overworld, puzzle/melody, and battle/first-strike mechanics adapted to
    Keyboard, Gamepad, and iOS Touch (`lantern`: UV Light & Hidden Clues,
    Puzzles & Crystal Beams, Battle & First-Strikes; `lasso`: Swing & Grab,
    Puzzles & Switches, Battle & First-Strikes; `flute`: Call Flute Friends,
    Harmony Flute Wheel, Battle & First-Strikes). Renders a step badge, step
    heading, step body, `1 / 3` step counter (`aria-live="polite"`,
    `aria-atomic="true"`, Milestone 283 / Track E19AO), 3 clickable
    `>= 44 CSS px` progress dots (with crisp `#6b9e56` `.discovery-step-dot:focus-visible`
    keyboard focus ring in `src/ui/discovery-card.css`, Milestone 285 / Track E19AQ),
    a `← Back` button (hidden on step 1), and a
    primary button (`Next →` on steps 1–2, `Got it!` on step 3). `Enter` /
    `Space` / `KeyZ` or gamepad `A` advances steps 1–2 (playing `choice-move` +
    `"page-turn"` foley + `"light"` haptic, Milestone 283 / Track E19AO) and
    dismisses on step 3 (`card-close` + `"light"` haptic); `ArrowRight` /
    `KeyD` / `BracketRight` (`]`) or gamepad right / `RB` advances; `ArrowLeft` /
    `KeyA` / `BracketLeft` (`[`) or gamepad left / `LB` steps back; `Digit1`–`3`
    jump directly to steps 1–3 on 3-step walkthroughs (no-op on 1-step cards);
    `Escape` / `KeyX` / `KeyB` or gamepad `B` dismisses immediately from any
    step (Milestone 320 / Track E19BK, with `src/shell/input-shortcuts.ts`
    deferring `consumeBumperStep()` while `ctx.discoveryOpen === true` so
    `src/main.ts` passes the bumper step cleanly into `discoveries.pollGamepad`).
    Milestone 438 adds a live ARIA 1.2 `role="progressbar"` step bar
    (`.discovery-step-progress` / `.discovery-step-progress-fill` styled in
    `src/ui/discovery-card-polish.css` with dual Reduced-Motion parity, zero
    bare `:hover`, `#6b9e56` `:focus-visible`, and `-webkit-touch-callout: none`,
    strictly hidden on single-page cards) at the top of `.discovery-step-panel`,
    plus pure exported `discoveryCardStepJump` (`src/ui/discovery-card.ts`)
    delivering universal unmodified `Digit1`–`Digit9` (`modalDigitIndex`),
    `[`/`]` (`modalBracketDelta`), `Home`/`End`, repeat-key absorption, and
    W3C ARIA 1.2 Tablist wrapping `ArrowLeft`/`ArrowRight` focus transfer when
    focused inside `.discovery-step-dots`. Milestone 442 (Track E19EG) brings
    shell-level `createDiscoveryController` (`src/shell/discoveries.ts`) to
    exact parity with unmodified `Home`/`End` first/last step jumping and
    Shift-safe, repeat-safe `modalDigitIndex(event, 9)` digit jumping.
- A real boot builds the game state (the restored save, or a new game) and
  opens on the title over that area's painting, with the game frozen: no core
  ticks run while the title is up, so Continue resumes the save exactly (the
  state hash matches). Fixture resets (the harness) skip the title.
- The flow is a pure function in `src/shell/title-flow.ts` (mode, selection,
  input edges or a tap) returning the next mode, selection, and action.
  Up/down move between the options and left/right between the confirm
  buttons; confirm picks; cancel backs out of the question. Defaults:
  Continue with a save, New game without; "No, go back" in the question,
  which returns to Continue. Pure `titleEffectForTransition(before, after)`
  maps title transitions to `"title-start"`, `"card-open"` / `"card-close"`,
  `"title-move"`, or `null` (Milestone 133). Inside `createTitleSlotController`'s
  `bindKeyboard` (`src/shell/title-flow.ts`, Milestone 366 / Track E19CL),
  unmodified `KeyB` cancels the `"Start a new game?"` confirm modal back to
  Continue (while continuing to open Save Bookmarks in `continue`/`fresh` modes),
  and unmodified `Digit1`/`Digit2` via `modalDigitIndex` quick-pick `Continue` /
  `New game` in `continue` mode (and `Digit1` -> `New game` in `fresh` mode),
  ignoring repeat/modified keys and focused text inputs.
- Continue starts ticking the restored state as it is. New game (with no
  save, or "Yes, start over") replaces the state with a new game and deletes
  the old save. A button held when the title closes stays hidden from the
  game until it is released, so the press that starts the game can't also
  act in it. The title reads its own input edges and never writes to the
  game state.
- After the credits, the title opens in `continue` mode over the dream
  (section 7.4).
- In dev and harness builds only, Q on the title opens the QA save library. A
  long press on the logo does the same on touch. `?qa=<id>` boots that named
  pack directly; unknown ids show an error listing the known ids and freeze
  without reading the player's save. The title's production appearance is
  unchanged. The menu can be cancelled back to the prior title mode, and a
  harness fixture reset clears the active pack and badge. QA mode is also left
  by reload or relaunch.
- The Continue detail (`continueDetail` in `src/shell/title-flow.ts`) is the
  area's `name` (area JSON) and the sticker count (`"0 stickers"`,
  `"1 sticker"`, `"2 stickers"`), followed by up to two non-zero adventure
  highlights from `journalProgress` in order (`"<found>/<total> gems"`,
  `"<n> keepsake(s)"`, `"<n> fish"`), separated by `" · "` (Milestone 111;
  unchanged when all three are zero). Once `valleyCompletion(progress).complete`
  is true (all 63 valley collectibles across stickers, prizes, fish, keepsakes,
  and gems), `continueDetail` crowns the save as
  `"<area> · ★ 100% Valley Explorer"` (Milestone 168); when the optional 3rd
  `records?: MinigameRecords` parameter is passed (wired from `minigameRecords.records()` in
  `src/main.ts`, Milestone 232) and all 16 Valley Merit Ribbons are stitched
  (`evaluateMeritRibbons(world, state, records).complete`), it upgrades the crown to
  `"<area> · ★ <ribbonTotal>/<ribbonTotal> Valley Legend"` (`20/20 Valley Legend`).
- Dev builds log `[cloverhollow] title {mode, options}` (the visible buttons'
  rects, CSS px) when the mode changes; `just ios-smoke` taps New game from
  them on a fresh install and Continue after the relaunch.
- Dynamic browser tab title (`src/shell/document-title.ts`, Milestones 138,
  202, 241, 246, 248, 249, 270, 271 & 275 / Track E19AL): `formatDocumentTitle(world, state, { titleOpen,
  creditsOpen, bookmarksOpen?, defeatOpen?, discoveryTitle?, photoMode?, encoreShrineOpen?, decorOpen?,
  workbenchTab?, workbenchOpen? })` keeps `document.title` in sync on change
  only (zero per-frame DOM churn): `"Storybook Saves · Wilds of Cloverhollow"`
  while the 3-Slot Storybook Save Bookmarks drawer is open (`bookmarksOpen`),
  `"Wilds of Cloverhollow"` on the title
  screen or `harness`, `"Thank You for Playing · Wilds of Cloverhollow"` during
  credits, `"Catching a Breath · Wilds of Cloverhollow"` during the battle
  defeat cutscene (`defeatOpen` or `state.battle?.phase === "rest"`),
  `"New Discovery: <Title> · Wilds of Cloverhollow"` while a celebratory
  `"New Discovery!"` card is open (`discoveryTitle`), `"Starlight
  Encore: <Boss> · Wilds of Cloverhollow"` during Boss Encore rematches
  (`battle.encore`), `"Calming <Critter> +<N> · Wilds of Cloverhollow"` during
  multi-critter formations while more than one active foe remains (collapsing to
  `"Calming <Critter> · Wilds of Cloverhollow"` once one remains or in single-foe
  calm-downs), `"<Minigame> · Wilds of Cloverhollow"` across all seven minigames
  (`Claw Machine`, `Skee-Ball`, `Boop-a-Mole`, `Comet Cruise`, `Clubhouse
  Microwave`, `Bubblegum Bay Fishing`, `Chef Mateo's Taco Truck`), `"Story Scene
  · <Area Name> · Wilds of Cloverhollow"` (or `"Story Scene · Wilds of
  Cloverhollow"`) during active choreographed cutscenes (`state.cutscene !==
  undefined`, spoiler-free), `"Dream Memory Shrine · Wilds of Cloverhollow"`
  while the Encore Shrine is open, `"Magical Garden · Wilds of Cloverhollow"`
  while Fae's Inventor Workbench is on the `"garden"` tab, `"Inventor Workbench ·
  Wilds of Cloverhollow"` while on the `"snacks"`/`"upgrades"` tab (or
  `workbenchOpen`), `"Decorating <Area Name> · Wilds of Cloverhollow"` (or
  `"Decorating · Wilds of Cloverhollow"`) while the Room Decor Picker is open,
  `"Photo Mode · <Area Name> · Wilds of Cloverhollow"` (or `"Photo Mode · Wilds
  of Cloverhollow"`) in Photo Mode, `"<Activity> · <Area Name> · Wilds of
  Cloverhollow"` (or `"<Activity> · Wilds of Cloverhollow"`) during active
  Living Playground activities (`Swinging`, `Sliding`, `Seesaw`, `Sandbox Dig`,
  and `Scenic Vista`), and `"<Area Name> · Wilds of Cloverhollow"`
  in overworld areas.

### 7.4 The wake-up and the credits (Milestones 56 & 192, Elevation Track E12)
- `state.finale` is `null` in the dream, `morning` once the ending wakes Fae,
  and `credits` once Milo's last line closes (section 7's finale tags).
- Approaching the Enchanted Forest (`content/story/chapters/act4_forest.ink`,
  Milestone 192) stages a multi-beat 3-tool ritual across `mist_flowers`
  (Lantern reveals silver bluebell runes and stepping stones with `# zoom: 1.09`
  and `# sound: chime-blue`), `gully_bridge` (Lasso parts the thorny mist-veil
  with `# shake: 0.35`), and `mist_seal` (Flute plays Red-Yellow-Blue-Red to
  weave lantern runes, lasso sparks, and melody together and awaken the glowing
  fairies beyond the arch), preserving `spec.md` §1.2 secrecy (zero mention of
  `kid` or `Milo` before the final Talk reveal). Under the Ancient Tree,
  `kid_talk_1`..`kid_talk_3` reference Fae's collected clues (missing Art Room
  purple markers, hall marker, Star Racer initials, stump stash, school name
  tag, and Milo's Sketch Loft rocket margin note), followed by `milo_calm`'s
  hood-drop reconciliation (`# expr: worried|happy|surprised`, kinetic
  `{whisper}`/`{wave}`/`{color:gold}`/`{pause:8}`, Fae, Maddie, Sue, and Jordan)
  and golden-pastel Ancient Tree bloom.
- Milo's talk after the calm-down (`milo_calm.again`, under the restored
  Ancient Tree) offers [Watch the tree glow], which plays `tree_ending`
  (`milo_calm.epilogue_tree_ending`, blooming golden light as Mom's whispered
  waking voice echoes through the petals before `# ending`), and
  [Not yet]. Both are sticky (`+`), so after Continue the ending can be
  watched again.
- The morning is playable and grounded. Fae and Maddie are alone (no one joins,
  section 5). Mom wakes Fae in the bedroom (`milo_calm.morning_mom`, where Mom
  shows only while `awake`; she is in the kitchen too, as in the dream). Talked
  to again, upstairs or down, Mom sends Fae to Milo (`milo_calm.morning_mom_again`).
  Bedroom and kitchen interactables (`desk`, `pillow_journal`, `cat_bed`,
  `breakfast`, `fridge`, `oliver`) route cleanly when `awake` to enriched
  morning epilogue stitches in `act4_forest.ink` (inspecting Fae's desk reveals
  her open watercolor sketchbook echoing her dream adventure, Maddie purrs at
  her heels, and Oliver points at the fridge drawings). Downstairs, Milo
  (`milo-hoodie`, shown only while `awake`) waits in his real purple hoodie by
  the front door. That door needs `dreaming` (section 6), so in the morning it
  plays `front_door_morning_notice` instead of opening; in the dream it still
  leads to the plaza. The lantern and the flute do nothing. Talking to Milo
  plays `front_door_morning` (`milo_calm.epilogue_front_door`), where Milo hugs
  his rocket sketchbook, grins shyly, asks to walk to school together, and
  closes on `# credits`.
- From the wake-up on, nothing is saved: `autosaveNeeded` is false while
  `finale` isn't null (section 10). The `ending-save` event's snapshot is the
  save; the shell writes it and keeps it for the credits.
- The credits (`src/ui/credits.ts`, `src/ui/credits.css`, Milestone 192) are a
  paper sheet over everything (`--z-credits` and shared `--sticker-*` tokens,
  with `.die-cut` on entry images): a balanced 2-column storybook spread from
  1000 px wide (left hero/footer column: \"THE END\", the bespoke illustrated
  16:9 watercolor Ending Postcard `.credits-postcard` rendering
  `public/assets/ending/morning-postcard.webp` (`960x540`,
  `art/recipes/ending-postcard.json`, `DEFAULT_ENDING_POSTCARD`, framed with a
  dashed inner rim, decorative inline SVG four-leaf clover postal stamp with
  zero `<text>` nodes, and caption `\"Morning walk to school · Cloverhollow\"`,
  suppressed only if `postcard: null`), an optional Journey Summary ribbon
  (`.credits-summary`, populated from pure `creditsSummary` in
  `src/core/journal.ts` with compact pills for each non-zero collection
  category among Stickers, Star Gems, Fish, Keepsakes, and Prizes, hidden when
  empty; when `valleyCompletion` reaches 100% across all five collections,
  `creditsSummary` prepends a golden `.credits-summary-pill.is-master` pill
  `\"★ 100% Valley Explorer!\"`, Milestone 120; Milestone 204 appends Elevation
  celebration pills only when earned: `\"N/6 Hearts\"` when at least one
  Heart-to-Heart is completed, `\"N/9 Encore\"` when at least one Boss Encore
  Star Trophy is earned, and a golden `.credits-summary-pill.is-master` pill
  `\"★ 16/16 Ribbons!\"` when all 16 Valley Merit Ribbons are stitched via
  `buildCreditsView` / `evaluateMeritRibbons`), and \"Thank you for playing!\";
  right cast column: FRIENDS and MET ALONG THE WAY, from `creditEntries`
  (`src/core/credits.ts`)). Below 1000 px, the sheet stacks cleanly in single
  column (`hero -> cast -> footer`). FRIENDS is each roster member who
  starts with Fae or whose `befriended` (else `joins`) variable is true, in
  roster order, on the frame `down_idle_01`; small animal party frames
  (`<= 280x280`, via `cropCreditFrame` in `src/shell/view-models.ts`,
  re-exported through `src/shell/assets.ts`) tightly crop
  to their lower-centre figure so they match Sue, Jordan, and critters in scale.
  MET is each sticker in `state.stickers`, by its name, on its critter's atlas
  at the sticker's frame. In `buildCreditsView`, pure `resolveCreditPortrait`
  (`src/shell/journal-view-model.ts`, re-exported via `src/shell/view-models.ts`
  and `src/shell/assets.ts`, Milestone 320) upgrades cast members with
  hand-painted expression sheets — Fae's reunited friends (`Maddie`, `Sue`,
  `Jordan`, `Milo`) and calmed Valley Leaders (`Mr. Pip`, `Ms. Coral`,
  `Mrs. Flurry`, `Ms. Rowan`, `Mr. Bell`, `Chef Mateo`) — to their beaming
  `"happy"` watercolor bust portraits (`portraits.json` / `portraits-cast.json`,
  cropped via `cropPortraitFrame(..., "bust")` and framed inside crisp 1:1
  circular `.credits-entry-portrait` medallions at `44 px` desktop / `76 px`
  (or `32 px` circular portrait / `34×30 px` sticker inside
  `clamp(128px, 10.7vw, 138px)`-wide `6×6` zero-orphan cards with `18 px`
  `overflow-wrap: break-word; text-wrap: balance; line-height: 1.04; letter-spacing: -0.015em;`
  labels when `metCount > 24` via `data-cast-density="expanded"`, Milestone 368 /
  Track E19CN & Milestone 489 / Track E19FI, alongside `clamp(124px, 10vw, 128px)`
  `height: auto` desktop standard cards with `grid-template-columns: minmax(0, 1fr)`
  so `"Dreamweaver Stag"` and `"Quartz Guardian Stag"` stay cleanly contained at
  full `18 px` without desktop scrolling)
  phone in `src/ui/credits.{ts,css}`), while falling back seamlessly to
  `cropCreditFrame` die-cut sticker art for all wild critters or when portrait
  atlases are unavailable. Each entry is a small sticker or circular bust
  portrait over its name; the
  stickers, bust portraits, and ending postcard show together once their images
  are decoded
  (`data-stickers="ready"` waits for both atlases and `postcardImg.decode()` so
  WebKit draws them identically every time). The names and the thanks are at least
  18 px. At 1180x820 and 1280x720 the largest credits (every friend and the
  whole catalogue plus the illustrated ending postcard) fit without scrolling;
  on a phone the sheet scrolls. On touch only the confirm button shows, at least
  44 px and clear of the entries. Reduced Motion disables `.credits-postcard`'s
  settle animation and hover transform. Clicking `figure.credits-postcard`
  (`tabindex="0"`, `role="button"`, dynamic
  `aria-label="Save commemorative ending postcard (<Frame Label> frame)"` synced
  with `getPostcardFrame()` / `subscribePostcardFrame()` alongside
  `.credits-postcard-frame[data-frame="<id>"]`, zero visual change at rest on
  default `classic` with subtle non-default border/glow accents for `meadow`,
  `starlight`, and `seaside`, Milestone 304 / Track E19BB), activating it with
  `Enter`/`Space` while focused, or pressing unmodified `P` or `S` while Credits
  is open invokes
  `createCredits` `onSavePostcard` without closing Credits (`src/ui/credits.{ts,css}`,
  `src/shell/shell-bindings.ts`, Milestone 234 & Milestone 366 / Track E19CL),
  composing a personalized
  commemorative keepsake PNG via `composePostcardFrame(image, "Wilds of Cloverhollow",
  summary.join(" · "))`, tucking a compact copy into Fae's Postcard Scrapbook Album,
  playing `"camera-shutter"` + light haptic, delivering via `deliverPostcard`, and
  announcing `"Keepsake postcard saved!"` in `.photo-toast`. While Credits is open,
  pressing unmodified `F` (`+1`, or `Shift+F` `-1`), `[` (`-1`), or `]` (`+1`)
  cycles all 4 Storybook Postcard Stationery Frames live via `stepPostcardFrame`,
  and unmodified `Digit1`–`Digit4` (`modalDigitIndex(event, POSTCARD_FRAME_IDS.length)`)
  jumps directly to any of the 4 frames (`classic`, `meadow`, `starlight`, `seaside`)
  via `setPostcardFrame` before saving (`src/ui/credits.ts`, Milestone 304 / Track
  E19BB & Milestone 366 / Track E19CL), invoking
  `createCredits` `onFrameStep` for `"paper-flip"` foley + light haptic
  (`src/shell/shell-bindings.ts`, Milestone 325 / Track E19BN), and pressing
  Steam Deck / Gamepad `LB` (`-1`) or `RB` (`+1`) while `state.finale === "credits"`
  (and no title/QA overlay is open) likewise cycles all 4 Stationery Frames live
  via `stepPostcardFrame(bumperStep)` with choice-move foley and shell
  invalidation (`src/shell/input-shortcuts.ts`, Milestone 322 / Track E19BL), while
  Steam Deck / Gamepad `D-Pad Up`/`Down` and `Left-Stick Up`/`Down`
  (`navStep === "up" || navStep === "down"`) scroll the `.credits-screen` cast roll
  via `CreditsOverlay.scrollStep(delta)` (`applyModalScrollKey([screen], delta > 0 ? "ArrowDown" : "ArrowUp")`,
  matching keyboard `ArrowUp`/`ArrowDown` scroll distance identically; `src/ui/credits.ts`,
  `src/shell/input-shortcuts.ts`, `src/main.ts`, Milestone 370 / Track E19CO).
  Whenever `subscribePostcardFrame` fires while Credits is visible (from either
  keyboard `F`/`[`/`]` or Gamepad `LB`/`RB`), a visually hidden offscreen status
  region `.credits-frame-live` (`role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`) announces `Postcard frame: <Frame Label>` for VoiceOver
  / screen readers with zero visual pixel change and clears its text on Credits
  hide (`src/ui/credits.{ts,css}`, Milestone 325 / Track E19BN). Additionally,
  while Credits and its commemorative postcard figure are visible, pressing
  unmodified `T` (`+1`) or `Shift+T` (`-1`) (`handleCreditsStampKey` in
  `src/ui/credits.ts`, ignoring `Ctrl`/`Meta`/`Alt` and `event.repeat`,
  Milestone 379) cycles all 5 Hand-Inked Storybook Postcard Corner Stamps via
  `stepPostcardStamp`, announces `Postcard stamp: <Stamp Label>` in
  `.credits-frame-live`, and fires `frameStepHandler()` (`"paper-flip"` foley +
  `lightHaptic()`), completing 100% Photo Mode / Postcard Album / Ending Credits
  stamp parity with zero resting visual pixel changes.
- The shell steps the core on every credits tick, and the core holds the
  world still (only the tick, the previous input, and the resting pose
  change), so the ticks and their input stay a replay's.
- A confirm counts after a 12-tick beat (`CREDITS_BEAT_TICKS`,
  `creditsConfirmAllowed`), so a press still down from Milo's last line can't
  skip the credits. `.credits-screen` declares `role="dialog"`,
  `aria-modal="true"`, `aria-label="Credits"`, and `tabindex="-1"`, moves
  keyboard/VoiceOver focus onto itself on the hidden -> visible transition
  (`focus({ preventScroll: true })`, with `.credits-screen:focus` /
  `:focus-visible { outline: none; }` so the full-viewport spread shows zero
  focus-ring bleed), and routes `Escape`, `Enter`, Space (`" "`), or unmodified
  `Backspace`/`B`/`X` keydowns (with a `document` fallback when focus leaves `.credits-screen`)
  through the same `onClose` callback and beat guard (Milestone 229 / Track
  E19Q; Milestone 304 / Track E19BB; Milestone 394 / Track E19DD), while unmodified `ArrowDown`, `ArrowUp`,
  `PageDown`, `PageUp`, `Home`, and `End` scroll `.credits-screen` smoothly via
  `applyModalScrollKey([screen], event.key)` (calling `preventDefault()` +
  `stopPropagation()` and allowing `event.repeat` so holding Up/Down/PageUp/PageDown
  glides through long phone/4-Act cast lists while keeping `!event.repeat` on
  all close/frame/save actions, and resetting `screen.scrollTop = 0` on every
  hidden -> visible transition, Milestone 367 / Track E19CM). Clicking or tapping `.credits-screen` (`createCredits`
  `onClose`, Milestone 126; with `:root[data-credits="open"] .touch-controls`
  set to `pointer-events: none` so touch taps reach the sheet while
  `.touch-buttons` keeps `pointer-events: auto`) emits a `confirm` tap through
  the same beat guard. It puts the kept snapshot back as the state, with no core
  tick, and opens the title in `continue` mode over it: Continue resumes the
  dream at the save's exact hash, as a later boot does. The credits only
  follow an ending in the same session (the morning is never saved), so
  closing them without a snapshot is a bug and throws.

## 8. Calm-down battles (v0)
- Talk phases: a critter kind may carry `talk` (`label`, the command's name;
  `prompt`, the battle's line while Talk is the only command; `talkAt`; three
  Ink knots; and great/good/miss calm amounts) and `canRun` (default true).
  Once calm reaches `talkAt`, the command menu contains only Talk, under the
  `prompt` line, with no burst,
  wind-up, feelings, or PRNG draws. Talk uses a battle-local dialogue state,
  including typed speaker text, wrapped choices, touch selection, and a grade
  tag on each selected Ink response. The grade adds its configured calm and
  the three knots play once in turn order. While any Talk knot remains, a kind
  with Talk content is clamped to `calmMax - 1`, including ordinary battle
  commands before `talkAt`; its final graded Talk response fills the meter to
  `calmMax` regardless of grade. Every Talk knot therefore plays.
- Critter kinds (`content/critters/<id>.json`, the file named for its `id`),
  each of a `species`; kinds of one species share its sticker (spec 9). The
  set pieces (section 6.1): the Fizzy Frog (`fountain-frog`, the plaza
  fountain; calm, the Fountain Frog), the school raccoon (`school-raccoon`,
  calm, the Ringtail Raccoon, who tells the club password it overheard), the
  Grumpy Gull at the lookout (calm, the Lookout Gull), and the gym pup
  (`gym-pup`, a pup with indoor lines; calm, the Gym Pup, who drops Coach
  Ash's stopwatch; its sticker is the Pond Pup's). The recurring kinds:
  the Zoomie Pup (calm, the Pond Pup), the Pouncy Cat (the Cozy Cat, who bats
  yarn balls), the Sneaky Raccoon (the Ringtail Raccoon, who flings bottle
  caps), the bay's Fizzy Frog (`frog`, the fountain frog's species; calm, the
  Beach Frog), the Flappy Bluebird (the Bay Bluebird, whose burst kicks a gust
  of sand at Fae), the Snowball Hamster (the Hiker Hamster, who flings
  snowballs), the Thumpy Bunny and Zippy Squirrel (the Ribbon Bunny and the
  Acorn Squirrel), and the Screeching Owl (the Whispering Owl). The gull is
  the first mini-boss: it is larger and tougher, stands still, and blocks the
  route to the bench until calmed. Mr. Pip, the arcade keeper
  (`arcade-keeper`, his own species; calm, Mr. Pip), is the second, and the
  first person under the chaos spell: a person is a kind like any critter,
  with the gull's mini-boss numbers, `battleHeight` 280, and cohesive
  `overworldHeight` calibrated in `[132, 140]` across the six adult human
  mini-bosses (`lifeguard` 132, `arcade-keeper` 134, `principal` and
  `lodge-keeper` 136, `taco-chef` 138, `art-teacher` 140) so they stand subtly
  taller than kids while sharing the same world scale. The others share the
  battle numbers for now; each
  has its own lines, atlas, sticker, and calm knot. Mrs. Flurry, the lodge
  keeper (`lodge-keeper`, Milestone 57; feelings zoomy, grumpy, hungry; 25
  coins), is the second person, with Mr. Pip's numbers, friend commands, and
  wind-up (a giant snowball), and snowballs to catch. Ms. Coral, the lifeguard
  (`lifeguard`, Milestone 64; feelings grumpy, hungry, curious; 25 coins), is
  the third person, with Mr. Pip's numbers and friend commands, a wind-up (a
  giant beach ball), and beach balls to catch, cut from the bay's painting and
  drawn at her `toyScale` (0.5). Ms. Rowan, the art teacher (`art-teacher`,
  Milestone 63; feelings curious, zoomy, grumpy; 25 coins), is the fourth
  person, with Mrs. Flurry's numbers and a wind-up (a giant paint bucket); her
  bursts are Trace, not catches, and she has no Talk phase. Snack costs one
  snack and restores 2 energy, as for the other person battles. Each person's
  battle atlas is built by `tools/art/build-person.ts <id>` from one 2x2 body
  sheet.
- Mini-boss numbers: the Grumpy Gull has `overworldHeight` 110 (ordinary
  critters are 66 or 70), `battleHeight` 260 (ordinary critters are 145;
  bosses remain 260–280 so small critters stand ~70% of Fae's battle height
  while bosses tower over her),
  `touchRadius` 85 (ordinary critters are 70), `calmMax` 160 (ordinary
  critters are 100), and `energyMax` 6 (ordinary critters are 5). Its burst
  `bigChance` is 0.5 (ordinary critters are 0.3), so its gust can hit harder.
  Its friend-command values and checks are every critter's (a check belongs
  to its command, not to the critter); the extra difficulty comes from its
  larger meter, extra energy, larger reach, and stronger burst, and from its
  wind-ups (Milestone 50, below), which Mr. Pip shares.
- The hooded kid (`hooded-kid`) is the finale set piece under the Ancient Tree.
  It has `overworldHeight` 130 (matching kid world scale), `battleHeight` 280,
  `calmMax` 200, `energyMax` 6, `touchRadius` 95, and pays 40 coins.
  It cannot run. Its Trace tuning is `reachRadius` 105, `brushSpeed` 20, and
  `dryTicks` 180. Its Talk starts at `talkAt` 100, always plays all three
  knots, and the final knot fills the meter. The three Talk grades add 35, 25,
  or 20 calm. Its battle atlas contains the chaos, burst, soothed, and calm
  looks. The battle reward is Milo's sticker.
- Friend commands & per-member turns: Maddie's Play, Sue's Cast, and Jordan's
  Juggle (pinecones; calm 30, great 15, good 5, rest 2 on every critter). Each
  plays its own check (Milestone 40): Play the ring (Maddie's pounce), Cast a
  charge (Sue winds up and throws her bobber), Juggle a beat chain. Battle
  turns rotate through standing members of `battleTurnRoster(world, state)`
  (`Fae`, then fighting party members in canonical order via `battle.actorIndex`,
  skipping any member at `0` HP who is Resting, and resetting to the first
  standing actor on `intro -> command`, after a turn-0 caught burst, and during
  Talk mode). Each turn's menu shows only the active member's signature move
  (`Soothe` for Fae, or `Cast`/`Juggle`/`Play` for a party member), `Recover`
  (`+N · 2 MP`, switching to zero-MP `Breathe` `+1 MP · +2 EN` when the active
  actor's MP `< 2`), `Snack`, and `Run` (when `critter.canRun`). The top-left
  battle meter (`.battle-energy`, `src/ui/battle-meters.ts`) displays the active
  actor's name and level (`FAE Lv N`, `SUE Lv N`, etc.) over Health leaves,
  Energy (`EN`) bolts (`data-energy`), and Magic (`MP`) stars (`data-magic`),
  while each desktop `.battle-portrait` medallion shows ultra-compact per-member
  `HP`/`EN`/`MP` badges (`data-life`, `data-energy`, `data-magic`,
  `data-resting`) and gently dims with a `Resting` badge at `0` HP.
- Content: `content/critters/*.json` (validated by the loader) supplies every
  battle number and line: the touch radius, calm and energy maxima, the
  `coins` it pays when calmed (8 for ordinary critters, 25 for the gull and
  the people under the chaos spell, 40 for the kid in the purple hood),
  command values (`commands.soothe`, `commands.snack`, and
  `commands.friends.<command id>` with `{ calm, great, good, rest }` for every
  party command), the burst (`bigChance`, its `check`, and an optional `big`
  check of the same kind), the sticker, and the calm knot and prompt. Friends
  decide how Fae calms and critters how they burst: Soothe's check is
  `commands.soothe.check` in `content/battle.json`, each friend's is
  `command.check` in its `content/party/` entry, and critters carry none.
  Lines follow the same split: `lines.soothe` and
  `lines.friends.<command id>` are per-grade. The loader rejects a critter
  missing a roster command (numbers or lines), and a party command whose id is
  `soothe`, `recover`, `snack`, or `run`, or another member's. The shared
  command labels and config (Soothe, Recover with its `energy` restore of `3`
  and `magicCost` of `2`, Snack with its `×N` template and `magic` restore of `1`,
  Run), the check hints, and the feelings live in
  `content/battle.json`; each friend's label and resting detail live in its
  `content/party/` entry; the reward lines, `rewards.sticker` ("New sticker:
  {sticker}! +{coins} coins.") and `rewards.coins` ("+{coins} coins!"), in
  `content/battle.json`. State adds `critters` (the set pieces' moods),
  `wild` (section 6.1), `stickers`, `safeSpot`, a nullable `battle`, and
  Fae's `coins` (0 in a new game) and `snacks` (2).
- Start: crossing into a chaos critter's touch circle (outside on the previous
  tick, inside now; exactly on the radius counts as inside) starts a battle and
  records `battle.entry`, Fae's position on the tick before. `battle.critterId`
  is the kind and `battle.den` the recurring critter's den, or null for a set
  piece. A calm critter never battles; it is a Talk target where it stands
  with its `calmKnot`.
- Flow (messages type like dialogue: a confirm press shows the whole line, the
  next press advances):

  ```
  intro -> command --Soothe / friend / skill / combo / Together! (RNG roll)--> result
                   --Snack / Recover / support skill--------------------------> result
                   --Run------------------------------------------------------> run -> ends at entry, facing away
  intro -> burst (turn 0: a recurring critter that caught Fae bursts first)
  soothed (at once: a recurring old friend) -> reward
  result -> soothed -> reward -> ends: critter calm, its coins paid, the
            (when calm reached calmMax)     species' sticker added if new
         -> burst --(RNG defense roll)--> burstResult -> command
            (or rest when all party members reach 0 HP)
         -> command (a wind-up puffing on: no burst)
         -> fizzle -> command (a wind-up's last turn, every bubble popped, or Tangled >= 2)
  rest -> pitch-black battle defeat cutscene (fade -> dizzy spin -> kneel -> fall ->
          settled Zzz) + post-defeat options (`Resume from last save` / `Main menu`);
          no-save fallback respawns at `safeSpot` via `respawnAtSafeSpot`; core
          `stepBattle` keeps deterministic dark blackout transition for headless sims
  ```

- Reward (Milestone 28): every calm pays the kind's `coins`; the species'
  sticker comes only the first time. As the reward shows, `rewardSticker` is
  set to the sticker if it's new (the reward card shows it, with "New
  sticker: ... +N coins.") or null (no card; the line is "+N coins!"). The
  reward ends the battle with the set piece's or the recurring critter's
  mood calm. The aura and the check are gone at the reward.

- Rest / Battle Defeat Cutscene (losing a battle when `energy <= 0`): enters
  `phase: "rest"` with `stageMood: "rest"` while keeping battle choreography
  upright (`NEUTRAL_POSE`, zero VFX/shake), hiding the battle HUD, popups,
  dialogue box, Encore banner, touch controls (`data-defeat="open"`), and
  outdoor battle weather overlay, and fading the warm stage wash down to `0`
  over 16 ticks (immediately under reduced motion). `BattleDefeatRenderer`
  (`src/render/battle-defeat-render.ts`, driven by pure
  `evaluateDefeatCutscene` in `src/render/battle-defeat.ts`) mounts its
  `0x05040a` blackout curtain, soft lavender spotlight, and contact shadow
  directly behind `battleFae` and plays a 5-stage Zelda-inspired defeat
  cutscene using Fae's permanent `fae-faint-sheet`
  (`public/assets/characters/fae/fae-faint.{webp,json}`, `faint_kneel` and
  `faint_down`): `fade` (ticks `0..23`: curtain ramps `0 -> 1` while Fae glides
  to stage center `(0.5, 0.53)` with overhead orbiting sparkles at `-134`),
  `spin` (ticks `24..79`: decelerating 4-way dizzy spin across `idle_down`,
  `idle_left`, `idle_up`, `idle_left:flip`), `kneel` (ticks `80..91`:
  `faint_kneel` with flanking gouache dust puffs), `fall` (ticks `92..103`:
  `faint_down` drop + bounce + 4-puff dust burst), and `settled` (ticks `104+`:
  gentle resting breath, twinkling pastel sparkles, and rising `emoteZzz`
  particles). Under reduced motion, the cutscene starts immediately in
  `settled` (`faint_down`, static sparkles, zero rotation). Once
  `defeatOptionsReady` fires (tick `112`, or `18` under reduced motion),
  `createDefeatController` (`src/shell/defeat-flow.ts`) shows the die-cut
  post-defeat options overlay (`src/ui/battle-defeat.{ts,css}`, `role="dialog"`,
  `aria-modal="true"`, `.battle-defeat-panel` `tabIndex = -1` receiving focus
  with `preventScroll: true` on hidden -> visible transition with `:focus` /
  `:focus-visible` outline suppressed cleanly, Milestone 249 / Track E19AA,
  horizontal `.battle-defeat-header` pairing a circular `42 px` (`34 px` at
  `max-height: 500px`) `"worried"` Fae watercolor bust medallion
  `.battle-defeat-portrait` preloaded via `preloadPortraitMedallions()` beside
  the polite `aria-atomic="true"` live status message, plus descriptive
  VoiceOver `aria-label`s on both `>= 48 px` touch-safe options —
  `"Resume from last save: <detail>"` / `"Resume from last save"` and
  `"Main menu: Return to title screen"`, Milestone 304 / Track E19BB; unmodified
  `Digit1`/`Digit2` via `modalDigitIndex(event, 2)` instantly selects
  `"resume"` or `"title"` while the overlay is visible, ignoring key repeat,
  modified keys, and focused form inputs, Milestone 364 / Track E19CK;
  Milestone 440 adds zero-cycle `src/ui/battle-defeat-coach.{ts,css}` mounting
  Maddie's `"determined"` circular watercolor medallion (`26 px` desktop /
  `22 px` compact phone) and spoiler-free `.battle-defeat-tip` (`MADDIE'S TIP`
  tailored via pure `battleDefeatCoachTip(world, critterId)` in
  `src/shell/defeat-flow.ts` with strict §1.2 `hooded-kid` secrecy and accurate
  `KeyI` Field Guide hint `"Peek feelings with I"` fixed in Milestone 445) between
  header and options, plus beveled `aria-hidden="true"` `1`/`2` desktop keycaps
  `.battle-defeat-key` hidden cleanly under `:root[data-touch="on"]`) with
  `Resume from last save` (restoring `saveSession.lastSaved()`
  via synchronous `SaveStore.latestRaw()`, or `respawnAtSafeSpot(world, state)`
  in `src/core/sim.ts` when no save exists or in QA-restricted mode, followed
  by a live-only 320 ms `0x05040a` `computeDarkReveal` fade-in skipped when
  paused or under reduced motion) and `Main menu` (returning cleanly to the
  title screen). In `src/core/battle.ts`, `stepBattle` remains untouched so
  recorded headless simulations (`frog-rest.json`) stay 100% deterministic
  with `transition.tone = "dark"` and deferred post-rest autosave.

- Commands & per-member turn rotation: outside Talk mode, `battleCommands`
  builds the active actor's menu (`activeBattleActor(world, state)`): their
  signature command (`soothe` for Fae; `cast`, `juggle`, or `play` for a party
  member), `recover` (`commands.recover.label`, `"+N · 2 MP"` where `N` scales as
  `recover.energy + max(0, stats.magic - 1)` from `recoverHealAmountForMember`,
  switching to zero-MP `Breathe` `"+1 MP · +2 EN"` whenever the active actor's
  Magic `< recoverMagicCost`), `snack`, and `run` (when `critter.canRun`). On
  entering a command menu, `selected` defaults to the first enabled command
  (`firstEnabledCommand`) so the cursor never starts on a resting move. Up/down
  edges skip disabled commands; confirm or a touch `choose` picks. Choosing
  `recover` with enough MP opens the Ally Target Picker when `roster.length > 1`
  (or targets Fae directly when solo): targeting one standing ally spends
  `recoverMagicCost` (`2`) MP and restores `recoverHealAmountForMember` leaves
  (plus `snackHealBonus`); targeting `All Party` spends `recoverAllMagicCost`
  (`3`) MP (disabled when actor MP `< 3`) and restores `recoverAllHealAmount`
  (`max(1, ceil(singleHeal * 0.65))`) leaves to every standing roster member.
  Neither `Recover`, support healing skills (`clover-shield`, `cozy-purr`,
  `campfire-glow`), Plain `Snack`, nor ordinary specialty treats can revive a
  `0`-HP Resting ally (in battle or overworld Journal Camp). When MP `< 2`,
  `Breathe` runs immediately without targeting, restoring `+1 MP` and `+2 EN`
  to the active actor. Both `Recover` and `Breathe` tick `battle.rest`, clear
  any rest cooldown on the active member's own command, set `battle.command = "recover"`,
  and enter `"result"`. The chosen command id (`soothe`, `recover`, or a
  friend's id) is stored in `battle.command`. `battle.rest` maps each friend's
  command id to the turns it still rests (missing means ready): choosing a
  friend's command sets its rest to the critter's content `rest` for it, and
  every command choice takes one turn off every other resting friend. A resting
  command is disabled with its member's `resting` detail. Battle Energy
  (`energy`): landing a `good` or `miss` on a critter-side signature move
  spends `1` EN (`great` spends `0` EN); acting at `0` EN still executes at
  `75%` calm (`Math.round(gain * 0.75)`) so the party never soft-locks. Bursts
  target the active actor's Health (`battleView.burstTargetId`); when a member
  hits `0` HP they become Resting — visibly falling down on the battle stage at
  full opacity (`alpha = 1`, `src/render/battle-ko.ts`: Fae `faint_kneel` ->
  `faint_down` on `fae-faint-sheet`, Maddie `pose_nap` mirrored on
  `maddie-poses`, Sue & Jordan `pose_shock` -> slumped `pose_sit` with
  `rotation: -0.24`, `offsetY: 8`, plus crisp fall-down stagger/squash bounce,
  landing dust puffs, and floating `emoteZzz` particles), skipped in turn
  rotation, with Dual Combos requiring them hidden. A `0`-HP Resting ally can
  only be revived by a revive treat (`revives: true`, `Clover Wake-Up Tea` /
  `wake-up-tea`, 18 coins at Town Grocery & Grocer Pippin's Market, `+4 HP /
  +2 EN / +2 MP` single or `shareAllAmount` for `All Party`) or by resting
  (overworld `REST_SPOTS`, bed / `# heal: full`, or full-party defeat
  `phase: "rest"`). Defeat (`phase: "rest"`) triggers only when all battle
  roster members reach `0` HP. During critter attacks (`phase === "burst"` or
  defense `check`), `critterFrameForBattle` (`src/render/battle-aura.ts`) keeps
  `chaos_idle_01` (with full burst lunge & aura choreography) for species in
  `BURST_FRAME_DROPS_SPIRAL_EYES` (`crab`, `echo-fox`, `moon-owl`, `penguin`,
  `principal`, `quartz-badger`, `ski-captain`, `star-moth`) whose `chaos_burst_01`
  art omits the chaos spiral eyes so foes never lose their spiral eyes while
  attacking; multi-foe formations (`src/render/battle-formation-render.ts`)
  evaluate `critterFrameForBattle` per foe species. Snack spends one of Fae's `snacks` (gone for
  good, whatever happens next), restores Health (`critter.commands.snack.energy`,
  `2`), Energy (`PLAIN_SNACK_STAMINA`, `2`), and Magic (`commands.snack.magic`,
  `1`) on a single standing ally (or `shareAllAmount = max(1, ceil(amount * 0.5))`
  of each vital to every standing roster member when targeting `All Party`)
  while always applying full critter calm, shows her combined snack and
  specialty treat count (`×N`), and is disabled at zero. Specialty treats
  (`content/treats.json`, optional `revives?: boolean`) likewise restore Health
  (`energy`), Energy (`stamina`, defaulting to `max(2, energy)` via
  `treatStaminaValue`), and Magic (`magic`, defaulting to `1` via
  `treatMagicValue`: `1` for orchard apple/fish cracker/sea-salt taffy, `2` for
  berry cone/cocoa sundae/maple brittle/Clover Wake-Up Tea, `4` for Golden
  Sunberry) to either one ally or `All Party` (`shareAllAmount` each + full
  critter calm), reviving `0`-HP allies only when `treat.revives === true`.
- Per-Character Persistent Health, Energy & Magic (`src/core/vitals.ts`,
  `src/core/battle-vitals.ts`, `src/core/levels.ts`, `src/core/rest.ts`):
  `content/levels.json` defines per-character `stats.members` vital curves
  (`vitalCapsForMember`): `fae` (`life 5/+3`, `energy 5/+3`, `mp 4/+2`),
  `maddie` (`life 4/+3`, `energy 6/+2`, `mp 2/+4`), `sue` (`life 5/+3`,
  `energy 4/+3`, `mp 5/+2`), and `jordan` (`life 6/+2`, `energy 6/+3`,
  `mp 3/+3`). Flute-only companions never store vitals. Depleted vitals persist
  omit-when-full on `State.{life?, energy?, magic?}` for Fae and
  `PartyMember.{life?, energy?, magic?}` for fighting friends (preserved across
  door transitions by `spawnParty`, validated in Save v11 as integers `0..99`).
  `startBattle` and `buildFormationBattle` initialize `battle.partyVitals` from
  persistent vitals (clamping Fae to `1` HP if all were somehow `0`; Encore
  battles start full and leave overworld vitals untouched on exit). Winning or
  running persists every battle member's exact remaining Health (including
  `0`-HP Resting allies, who stay Resting until revived by `wake-up-tea` or
  resting), Energy, and Magic back to state; leveling up restores only the
  leveled member's full vitals (`restoreMemberFullVitals`); fainting (`rest`
  confirm or `respawnAtSafeSpot`), resting at any overworld `REST_SPOTS` spot
  (`rest-heal` event), or hitting `# heal: full` in Ink restores full vitals for
  the whole party via `restoreFullVitals`.
- Specialty Treats, Battle Treat Tray & Ally Target Picker (`content/treats.json`,
  `src/ui/battle-command-menu.ts`): when Fae carries zero specialty treats,
  choosing `Snack` opens the Ally Target Picker if `roster.length > 1` (or uses
  a plain snack immediately when solo). When Fae carries one or more specialty
  treats (`totalTreatCount > 0`), choosing `Snack` opens the die-cut Battle
  Treat Tray (`battle.treatMenu`, `battleView.treatTray`, `.battle-treat-tray`)
  inside the command menu slot, listing Plain Snack (if `snacks > 0`), each
  carried specialty treat in catalogue order (marking `revives: true` treats
  with `"Revives"` in detail/count and emerald `.is-revive` left stripe + pill
  and favourite treats with blush-gold `.is-favourite` left stripe alongside the
  preserved `"Fav!"` badge), and `Back`. In Milestone 484
  (`src/ui/battle-treat-polish.{ts,css}`, routed into `ui-overlays`),
  `.battle-treat-title` mounts the acting friend's smiling circular watercolor
  medallion (`fae`, `maddie`, `sue`, `jordan`, `aria-hidden="true"`, `22 px`
  desktop / `18 px` phone) beside `<ACTOR>'S TREATS` (or `TREATS`), and a live
  Selected-Treat Detail Footer (`.battle-treat-detail`, `role="status"`,
  `aria-live="polite"`, `aria-atomic="true"`, driven by pure
  `describeSelectedTreat`) surfaces crisp status tags (`☕ Revives Fallen Friend`
  in emerald, `♥ Critter Favorite!` in blush-gold, or combined
  `☕ Revives · ♥ Favorite!`) plus the projected `item.description`, hiding
  cleanly on `"back"` while preserving desktop hover guards, `#6b9e56`
  `:focus-visible`, dual Reduced Motion, and `874×402` phone clearance. Picking a snack or treat with
  `roster.length > 1` (or picking `Recover` with MP `>= 2` and
  `roster.length > 1`) opens the Ally Target Picker (`battle.allyTarget`,
  `battleView.allyTargetTray`, `.battle-ally-target-tray` with
  `data-ally-target-tray="open"` and `data-ally-target="<id>"` options,
  defaulting cursor to the first resting member when `allowRevive` is true or
  to the standing member with the lowest HP ratio otherwise, and `>= 44 px`
  touch targets under `data-touch="on"`), listing each battle member (with
  `HP X/Y` for standing allies, disabled `Resting · Needs Wake-Up Tea` when
  `!allowRevive`, or enabled `Resting · Revives (+HP, +EN, +MP)` when
  `allowRevive`), `All Party` (disabled when Recover MP `< 3`), and `Back`. Each
  individual ally row mounts a cached health-reactive `26 px` (`22 px` on compact
  phone `max-height: 500px`) hand-painted watercolor bust medallion
  (`.battle-ally-avatar` / `.battle-ally-portrait` via `createPortraitMedallion`
  and `allyTargetPortraitExpression`: `"worried"` when resting, `"happy"` when
  disabled/full, `"neutral"` when healable), `All Party` mounts an overlapping
  2-friend `20 px` medallion stack (`.battle-ally-portrait-stack`), `Back` keeps
  its avatar slot hidden, `.battle-ally-target-title` announces changes politely
  (`aria-live="polite"`, `aria-atomic="true"`), every row carries a non-redundant
  VoiceOver `aria-label` (`formatAllyTargetLabel`), and `src/ui/battle-ally-polish.css`
  adds desktop hover lift, `:focus-visible` ring, Safari touch-callout hygiene,
  and full Reduced Motion parity (Milestone 299). Completing 3-of-3 battle
  sub-tray visual cohesion (`Skills`, `Treats`, and `Choose Party Target`),
  Milestone 486 adds zero-cycle `src/ui/battle-ally-polish.ts` (routed cleanly
  into `ui-overlays`) and extends `src/ui/battle-ally-polish.css`:
  `.battle-ally-target-title` mounts the acting friend's smiling circular
  watercolor medallion (`fae`, `maddie`, `sue`, `jordan`, `aria-hidden="true"`,
  `22 px` desktop / `18 px` phone via `createPortraitMedallion` + lazy
  `preloadPortraitMedallions()`) beside `<ACTOR> · PICK ALLY` (or `TARGET`),
  updates `allyTray` `aria-label` cleanly, highlights revivable resting allies
  with subtle emerald `.is-revive-target`, and mounts a live polite atomic
  `.battle-ally-detail` footer (`role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`, driven by pure `describeSelectedAllyTarget`) displaying
  target readiness pills (`☕ Ready to Revive!` in emerald, `♥ Full Party` in
  warm gold, `! Low HP` in blush-rose, `♥ Ready` in sage, hiding cleanly on
  `"back"` / `undefined`) while keeping `874×402` phone clearance against
  `.battle-calm` and `.sticker-dialogue`. `canBattlePeek`
  (`src/shell/overlay-gates.ts`, Milestone 300 / Track E19AX) guards
  `state.battle.allyTarget === undefined` so Battle Field Guide Peek closes and
  cannot overlap the Ally Target Tray, while Milestone 300 also raises Peekaboo's
  phone clearance floor (`track.y >= 158`) and syncs all post-PR `#52`
  per-character HP/EN/MP Chromium and WebKit visual baselines. Up/down
  skips disabled targets; Cancel (`X`/Escape) or `Back` returns to the Treat Tray
  (when opened from a treat/snack with treats) or command menu without spending a
  turn; confirm or click/tap picks. Once Fae owns a critter's sticker in her
  album, any carried treat listing that critter's species displays a coral-cream
  heart `Fav!` badge (inline SVG). Using a specialty treat decrements its count
  (dropping the key at zero and omitting `state.treats` when empty), restores
  Health/Energy/Magic to the chosen target (`individual` or `all`), adds
  `treat.favouriteCalm` (if the critter's species is a favourite) or `treat.calm`
  calm, answers a `hungry` feeling or pops a `hungry` wind-up bubble for the
  feeling bonus, ticks resting friends, and shows `treat.favouriteLine` or
  `treat.useLine`.
- **Simplified RNG Battle Resolution (`src/core/battle-rng.ts`, `content/battle.json` `rng`, `src/content/battle-rng-parser.ts`)**:
  player offensive actions (`Soothe`, `Play`, `Cast`, `Juggle`, offensive learned
  skills, Dual-Friend Synergy Combos, and `Together!`) and critter burst
  defenses resolve immediately via the deterministic seeded PRNG into `"great"`,
  `"good"`, or `"miss"` without interactive timing-check mini-games (`command ->
  result` and `burst -> burstResult`, leaving `battle.check` `null` and storing
  the rolled grade in `battle.lastGrade`). Normal critter bursts consume two
  PRNG draws (the `bigChance` roll followed by `rollBurstDefenseGrade`); wind-up
  bursts consume one PRNG draw (defense grade only, since big vs small is set by
  whether any wind-up bubble was popped). Every attack consumes one PRNG draw
  (`rollAttackGrade`).
  - **Base odds (`content/battle.json` `rng`, validated by `parseBattleRng`)**:
    - Player attacks (`rng.attack`): **20% Great** (`0.20`), **75% Good**
      (`0.75`), **5% Miss** (`0.05`).
    - Critter bursts (`rng.burst`): level-scaled higher enemy miss rate
      (`baseMiss = 0.30` at Lv 1, `-0.015` per critter level, floor
      `minMiss = 0.12` -> Fae defense `"great"`, 0 damage) and lower enemy great
      rate (`baseGreat = 0.05` at Lv 1, `+0.01` per critter level, cap
      `maxGreat = 0.14` -> Fae defense `"miss"`, full damage), with the
      remainder resolving as a regular hit (`"good"`).
  - **Luck & odds modifiers (`attackGradeOdds` and `burstDefenseOdds`)**:
    - **Gentle Timing** (`rng.gentleBonus`: `+0.10` Great/dodge, `-0.03`
      Miss/big-hit; halved to `+0.05` / `-0.015` when combined with Encore
      `brisk-breeze`) boosts battle RNG luck odds instead of widening battle
      timing windows.
    - **Steady Star** and **Lucky Clover** badges (`badgeModifiers`):
      `+greatWindowBonus * 0.4` Great/dodge, `-goodWindowBonus * 0.1`
      Miss/big-hit.
    - **Harmony** keepsake blessings (`harmonyTimingBonus`): `+0.04`
      Great/dodge and `-0.01` Miss/big-hit per point.
    - **Distracted** status (`rng.distractedBonus`: `+0.08` Great/dodge,
      `-0.03` Miss/big-hit on both attacks and burst defenses) and **Tangled**
      status (`rng.tangledBonus`: `+0.10` enemy miss / dodge and `-0.05` enemy
      great / big-hit on burst defenses, alongside preventing big bursts at 1
      turn and fizzling bursts at `>= 2` turns).
    - **Encore Brisk Breeze** (`rng.encoreBriskPenalty`: `-0.05` Great/dodge,
      `+0.03` Miss/big-hit when Gentle Timing is off).
    - Clamps: attack Great in `[0.02, 0.85]`, burst dodge (`great`) in
      `[0.05, 0.85]`, and Miss in `[0, min(0.5, 1 - great)]`, with Good taking
      the remainder `max(0, 1 - great - miss)`.
  - **Paper-Mario die-cut grade & Charm-Pin trigger popups (`src/ui/battle-popups.ts` `classifyBattlePopup`)**:
    entering `phase: "result"` spawns `GREAT! ★` (`kind: "big"`, over the
    critter, when `lastGrade === "great"` and `deltaCalm > 0`) or `MISS!`
    (`kind: "normal"`, over the critter, when `lastGrade === "miss"`), plus
    `TREAT SAVED! ★` (`kind: "steady"`, over Fae, when `/Treat Saver/i` matches
    `next.message`, Milestone 434); entering `phase: "burstResult"` spawns
    `DODGED! ★` (`kind: "assist"`, over Fae, when `lastGrade === "great"`) plus
    `COUNTER BELL! ♪` (`kind: "fav"`, over the critter, when
    `lastGrade === "great"` and `/Counter Bell/i` matches `next.message`,
    Milestone 434), or `BIG HIT!` (`kind: "pop"`, over Fae, when
    `lastGrade === "miss"`), plus `BUBBLE BLOCK! ○` (`kind: "assist"`, over Fae,
    when `"bubbled"` is consumed on `burstResult` entry, Milestone 434);
    tracking `restingCount` on `BattlePopupSnapshot` (projected from
    `battle.partyVitals.filter((m) => m.resting).length` in
    `src/shell/battle-view-model.ts`, Milestone 481) spawns `REVIVED! ★`
    (`kind: "fav"`, over Fae) whenever `restingCount` drops and `TUCKERED OUT!`
    (`kind: "pop"`, over Fae) whenever `restingCount` rises, with zero spurious
    popups when unchanged or on battle open.
- Legacy interactive check primitives (`src/core/checks.ts`, Milestone 40; pure
  zero-cycle view projection, hint, and input/draw helper module
  `src/core/checks-view.ts` extracted in Milestone 318 / Track E19BJ to slim
  `src/core/checks.ts` `< 560` lines and `src/core/checks-view.ts` `< 250` lines
  with reference-identical re-exports): the pure check specs and `stepCheck`
  state machines (`ring`, `charge`, `chain`, `catch`, `trace`, `lean`, `echo`,
  `peekaboo`, `which-one`, `whack`, `spin-snag`) remain in `src/core/checks.ts`
  for content schema validation, bestiary flavor metadata, and direct check unit
  tests, though live battle commands and bursts no longer enter `phase: "check"`:
  - `ring` (`ticks`, `targetTick`, `greatWindow`, `goodWindow`): the first
    confirm edge is graded by its distance in ticks from the target (great
    window, then good); no press by `ticks` is a miss.
  - `charge` (`waitTicks`, `maxTicks`, `targetTick`, `greatWindow`,
    `goodWindow`): charging starts only on a fresh confirm edge, so the press
    that chose the command can't start it (that tick `held` is 1), and every
    later tick with confirm still down adds one. The first tick it's let go
    grades `held` against `targetTick` like the ring. Reaching `maxTicks` is a
    miss (overwound), and so is no press by `waitTicks` (a press on that tick
    still starts the charge).
  - `chain` (`travelTicks`, `hitWindow`, `arrivals`, `look`: `pinecone`,
    `bubble`, `dust`, or `star`): beat j lands at `arrivals[j]` and is seen travelling
    for the `travelTicks` before. Each tick, a pending beat more than
    `hitWindow` past its arrival is a miss; then a confirm edge goes to the
    beat whose arrival is nearest (the earlier on a tie). If that beat is
    pending and has appeared, it's a hit within `hitWindow` (inclusive), else
    a miss; otherwise the press does nothing. One press resolves at most one
    beat, so mashing misses and a late press never costs the next beat. Every
    beat a hit grades great, at least half good, fewer a miss. Each hit plays
    the `battle-beat` sound.
  - `catch` (Milestone 41; `travelTicks`, `arrivals`, `toys`): only a burst's.
    Toys fly at Fae in three lanes (0 high, 1 middle, 2 low), toy j landing
    at `arrivals[j]` in `lanes[j]`, drawn when the burst starts. No button:
    each tick the catch first moves to the lane the stick or arrows point at
    (up past -0.5 high, down past 0.5 low, else the middle), then every
    pending toy landing on that tick is caught if the catch is in its lane,
    else missed. Every toy caught grades great, at least half good, fewer a
    miss, like a chain, and each catch plays `battle-beat`. `toys` are frames
    of the toy atlas (`content/battle.json` `toyAtlas`), thrown in turn.
  - `trace` (Milestone 55; `dryTicks`, `brushSpeed`, `reachRadius`, and
    authored paths of at least four integer points in the 0..1000 square): the
    brush starts on the first point, which is hit on the first tick, then moves
    at most `brushSpeed` toward the pointer, or by the stick vector capped at
    length 1 and scaled by `brushSpeed` (so a light tilt moves slowly and a
    diagonal is no faster than straight). It is clamped to the square and
    reaches at most one next point
    per tick within `reachRadius`. At `dryTicks`, unresolved points miss. All
    hits grade great, at least half good, fewer miss, and every hit plays
    `battle-beat`.
  - `lean` (Milestone 48; `puffTicks`, `starts`, `forces`, `steer`,
    `spring`): only a burst's. A gust's puffs push Fae's balance, which runs
    from -100 (blown over backward) to 100 (leaned over forward) and starts
    straight at 0. Puff j blows from `starts[j]` for `puffTicks` at the force
    in `strengths[j]`, drawn when the burst starts. No button: each tick the
    puff in play (one still pending) pushes her back by its force, and the
    stick or arrows lean her by `steer`, forward into the wind past 0.5
    (right, toward the critter) or back past -0.5; with no puff in play and
    no lean she settles back toward 0 by `spring`, never past it. The balance
    stays within -100 and 100. Reaching either end in a puff loses it: it
    stops blowing and she stands straight again. A puff that blows its whole
    time is held, on its last tick. Every puff held grades great, at least
    half good, fewer a miss, like a chain, and each held puff plays
    `battle-beat`.
  - `echo` (Milestone 85; `notes`, `demoTicks`, `gapTicks`, `inputTicks`): only
    a burst's (Clover Hills' Bouncy Lamb). Draws `notes` chime values in `0..3`
    (`0` up/red, `1` right/yellow, `2` down/green, `3` left/blue) from the
    seeded PRNG (`min(3, floor(value x 4))`). Plays each note for `demoTicks`
    with `gapTicks` silence between them (ignoring player input while demoing),
    then scores fresh directional edges (deterministic priority up, right,
    down, left) or taps on the four chime stickers against the sequence until
    all notes are entered or `inputTicks` elapse. All hits grade `great`, at
    least half `good`, fewer `miss`.
  - **Gentle Timing accessibility** (`attackGradeOdds`/`burstDefenseOdds` in
    `src/core/battle-rng.ts`, `gentleCheckSpec` in `src/core/checks.ts`,
    `StepOptions.gentleTiming` in `src/core/sim.ts`): an optional preference
    (default `false`, stored outside the save slot under `cloverhollow-settings`
    in `@capacitor/preferences`) that shifts battle RNG odds in Fae's favor
    (`+0.10` Great/dodge, `-0.03` Miss/big-hit; halved under Encore
    `brisk-breeze`) and softens legacy check helpers plus all six minigames
    threaded through `stepArcade` /
    `arcadeView` (`src/core/arcade.ts`, Milestone 112): Claw Machine (+35% grab
    reach on both `stepClaw` and `clawView`, 0.75x aiming gantry speed, and
    unpinned plush priority inside reach), Skee-Ball (0.72x aim sweep and power
    meter speed), Boop-a-Mole (+35% `moleWindow` stay-up ticks), Comet Cruise
    (0.78x scroll speed and +22% star collection tolerance without widening rock
    collisions), Microwave Cooking (+35% clamped golden window half-width in
    both `stepCook` and `cookView`, reflected in `goldenWindow`, `darkness`, and
    `zone`), and Bubblegum Bay Fishing (+20 tick bite window, +0.08 catch zone
    half-width, halved reel drain). When `gentleTiming` is `false` or omitted,
    `step()` is bit-for-bit identical to standard timing.
  - **Dialogue & Battle Text Speed** (`TextSpeed = "cozy" | "brisk" | "instant"`,
    `revealCharacters`, and `StepOptions.textSpeed` in `src/core/sim.ts`): an
    optional preference (default `"cozy"`, stored under `cloverhollow-settings`
    alongside `gentleTiming`, `keyHints`, and `reducedMotion`) controlling text
    reveal speed across overworld dialogue, battle messages, and battle Talk
    lines. `"cozy"` (and omitted) uses `world.tunables.interact.revealPerTick`
    bit-identically (zero replay hash drift), `"brisk"` reveals 2.5x faster,
    and `"instant"` reveals each line in full immediately.
  - **In-Game Reduced Motion** (`reducedMotion` in `src/platform/game-settings.ts`,
    default `false`): synced to `document.documentElement.dataset.reducedMotion`
    (`"on"` / `"off"`) and checked alongside OS
    `prefers-reduced-motion: reduce` via `isReducedMotionActive()`
    (`src/platform/reduced-motion.ts`). When active, it collapses UI CSS
    animations/transitions across every UI stylesheet with explicit
    `:root[data-reduced-motion="on"]` parity mirroring every
    `@media (prefers-reduced-motion: reduce)` rule (all 7 minigames:
    `claw.css`, `skee.css`, `mole.css`, `comet.css`, `cook.css`, `fish.css`,
    `taco.css`, plus `area-banner.css`, `title.css`, `touch-controls.css`,
    `battle.css`, `journal.css`, `sticker.css`, `save-toast.css`, and
    `arcade-popups.css`, Milestone 140), silences
    haptics (`src/platform/haptics.ts`), keeps door transitions as calm opacity
    fades (`transitionZoom = 1`), snaps camera follow (`smoothFollowCamera`
    with `snap = true`, zero look-ahead swing), holds overworld figures in
    grounded stillness (skipping `walkPose` bounce/squash, `idleBreathing`,
    `fairyHover` tilt, `roamerHop`, `companionIdlePose`, and `petReaction`
    shake while keeping contact shadows), holds overworld emotes, companion
    pet/rest particles (`computeCompanionEmoteSpecs`), blacklight lantern
    motes/spotlight/glows (`computeLanternMote`, `computeGlowTransform`),
    clubhouse keepsake sparkles, chaos critter auras, and ambient flyers
    (`flyerAt(flyer, 0)`, steady `frame: 0`) calm, upright, and tick-invariant
    (Milestone 139), and calms battle presentation
    (skipping `battleIntro` slide/zoom, zeroing `stageShake` in both
    `battle-view.ts` and `computeBattleChoreography` impact/`burstResult`,
    suppressing critter wind-up high-frequency micro-tremble and spinning fizz,
    holding `Together!` ready/active sparkles, hearts, rings, and Relief Bloom
    petals calm and upright in `src/render/battle-vfx.ts` (Milestone 140),
    holding `battleSunburst` at steady orientation, and freezing ambient mood
    wash drift/pulse in `src/render/battle-view.ts`).
  - **Universal Safari / iOS Tap-Selection Hygiene** (Milestones 139–140):
    interactive game UI controls, tap surfaces, and all 6 direct press-and-hold
    minigame overlays/cabinets across `src/ui/title.css`,
    `src/ui/battle.css`, `src/ui/journal.css`, `src/ui/sticker.css`,
    `src/ui/touch-controls.css`, `src/ui/credits.css`, `src/ui/claw.css`,
    `src/ui/skee.css`, `src/ui/mole.css`, `src/ui/comet.css`, `src/ui/cook.css`,
    `src/ui/fish.css`, `src/ui/taco.css`, `src/ui/encore-shrine.css`, and
    `src/ui/flute-wheel.css` declare
    `user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;`
    so rapid taps and long-presses on Safari/WebKit and iOS never trigger
    accidental text selection or link callouts, while keeping dev QA console
    output and text inputs selectable.
- Every critter kind has a content `level`; `content/levels.json` maps it to
  `calmMax`, burst base/big strength, and calm XP. On `great` or `good` timing,
  Soothe and a friend's command use the actor's Power (20 at level 1, +2 per
  level), with Magic (+1), plus `feelingBonus` if the command answered this
  turn's feeling or popped a wind-up bubble, clamped to `calmMax`. Missing an
  ordinary critter-side timing check (`miss`) deals `0` calm (no base Power, no
  feeling bonus, leaves wind-up bubbles unpopped, and triggers no hit-stop or
  stage shake); `Together!` keeps its 3-star finisher scaling, and `Snack` /
  specialty treats have no timing check so they apply immediately. Fae earns
  every calm; a friend earns it
  only when that friend's command was used. A burst's check
  starts with seeded PRNG draws, in this order: first the big roll (under
  `bigChance` it's big, plays `burst.big`, or the burst's `check` if the kind
  has none; after a wind-up there's no
  roll, as its pops set the size), then one draw per catch toy,
  `min(2, floor(value x 3))` its lane, or per lean puff, `forces[min(n - 1,
  floor(value x n))]` its force (with n forces, each as likely). Ring and
  chain bursts make the one draw (none after a wind-up). Great, good, and
 miss deal 0, base minus 1, and base, less Fae's Guard (one per five levels),
 except a miss always costs at least one leaf. Great timing costs zero.
  `levels.json` stores cumulative XP thresholds through level 99 (level 2 is
  20 XP, level 5 is 339 XP, level 10 is 2,200 XP), command Power and Magic,
  default and per-character `stats.members` Health (`lifeBase`/`lifeEvery`),
  Energy (`energyBase`/`energyEvery`), and Magic (`mpBase`/`mpEvery`) curves
  for `fae`, `maddie`, `sue`, and `jordan`, plus Guard (1 every 5 levels).
- Check numbers (Milestone 40): Soothe and Maddie's Play are rings of 60
  ticks, target 39, windows 5 and 11. Soothe stays the ring (owner,
  2026-10-17), not the no-timing Pet the battle ideas proposed. Sue's Cast is a charge: wait 180, max
  60, target 44, windows 5 and 11. Jordan's Juggle is a pinecone chain:
  travel 36, hit window 8, arrivals 40, 64, 88, 112. Both frogs' bursts are
  bubble chains (travel 40, window 8, arrivals 44, 70, 96; big 44, 66, 88,
  110, 132), the bunny's a dust chain (travel 30, window 8, arrivals 40, 66,
  92; big 40, 62, 84, 106, 128). The nine flurry bursts are catches
  (Milestone 41): the Zoomie Pup and the gym pup throw tennis balls, the
  Pouncy Cat yarn, both squirrels acorns, the hamster snowballs, both
  raccoons bottle caps, Mr. Pip tickets and tokens, and Mrs. Flurry her own
  snowballs (`snowball-05` to `07`, cut from her throw); four toys land at 54,
  78, 102, and 126 (travel 50), six when big at 54, 74, 94, 114, 134, and 154.
  The three gusts (both bluebirds and the gull) are leans (Milestone 48): two
  puffs of 56 ticks from 44 and 116, each force 2 or 3; big, three of 36
  ticks from 44, 94, and 144, all force 3; steer 5 and spring 3. Left alone,
  a puff blows her over; leaning blindly through it tips her over the other
  way; leaning back toward straight holds it. The owl's is a ring of 60
  ticks, target 45, windows 5 and 11. Clover Hills' Bouncy Lamb uses `echo`
  (3 notes, demo 20, gap 6, input 102; big 4 notes, demo 18, gap 5, input 88).
  Every timed part fits in 180 ticks; a
  charge's wait for its first press isn't timed play (the player picks the
  moment) and gives up after its 180 ticks.
- The loader validates every check: a known kind; integer ticks;
  `greatWindow <= goodWindow`; the target's good window inside the ring or
  the meter (`targetTick - goodWindow >= 1`, `targetTick + goodWindow` under
  `ticks` or `maxTicks`); `waitTicks >= 1`; for a chain, `hitWindow >= 1`, the
  first arrival at least `travelTicks`, each later one at least
  `2 x hitWindow + 2` after the one before, and a known look; for a catch,
  the first arrival at least `travelTicks`, each later one at least 8 after
  the one before, and at least one toy; for a lean, `puffTicks` and `spring`
  at least 1, the first start at least 1 and each later one at least
  `puffTicks` after the one before (one puff at a time), and one or more
  forces, each at least 1 and under `steer`; for `peekaboo`, `ticks` 1..180,
  `goal >= 1`, `warningTicks >= 1`, `graceTicks >= 0`, sorted non-overlapping
  `peeks` inside `1..ticks` leaving at least `goal` safe ticks; for `echo`,
  integer `notes >= 2`, `demoTicks >= 4`, `gapTicks >= 1`, and
  `inputTicks >= notes * 10`. A `burst.big` must be its burst
  check's kind, every party command needs a check, and neither Soothe's nor
  a friend's may be a catch, lean, trace, peekaboo, or echo.
- Hints: while a charge waits for its first press, before a chain's first
  beat or a catch's first toy lands, before a lean's first puff blows, before a
  peekaboo moves (`tick < 28 && progress === 0`), or while an echo is in demo
  or has `entered === 0`, the battle view carries that kind's hint from
  `content/battle.json` (`hints.charge`, `hints.chain`, `hints.catch`,
  `hints.lean`, `hints.trace`, `hints.peekaboo`, and `hints.echo`). A trace
  hint is shown while its second checkpoint is pending.
  It never uses `battle.message`, whose reveal would eat a confirm press.
- Feelings (Milestone 42): once two friends fight beside Fae, each bringing
  a battle command (Sue's arrival; a party member without one doesn't
  count), a chaos critter shows what it feels each turn, and the command that
  answers it is worth `feelingBonus` (15) more calm. `content/battle.json`
  `feelings` maps the closed set to a label and its answer: zoomy, Play;
  curious, Cast; bored, Juggle; grumpy, Soothe; hungry, Snack. Each kind
  lists the feelings it can have (`feelings`, one or more, none twice; every
  kind has one Soothe, Play, or Cast answers). `battle.feelings` holds this
  turn's, the next turn's, and the one after (null where nothing it can feel
  has an answer Fae has now: that friend in the party, or a snack for
  hungry); `[]` while feelings are off, which draws nothing.
  - Draws: as the intro ends, three seeded PRNG values, one per feeling in
    order; at each new turn's menu (after a burst, with energy left) the row
    moves up one and one more is drawn. A value picks from the kind's
    feelings Fae can answer at that moment, spread evenly
    (`min(n - 1, floor(value x n))`). These and a wind-up's are the only
    draws outside a burst's.
  - An answered Snack or specialty treat sets `battle.answered` and adds the
    bonus to its calm at once. Soothe and friend commands evaluate
    `answerFeeling` when their check resolves: `great` or `good` sets
    `battle.answered` and adds `feelingBonus`, while `miss` leaves `answered`
    false and deals `0` calm. Calm stays clamped to `calmMax`. A new turn clears
    `answered`.
  - The lantern: once Fae has it, its button (L, X/Square, or the lantern
    sticker) in the command menu shows the turn after's feeling too, for the
    rest of the battle (`battle.lanternPeek`); it draws nothing, leaves the
    overworld lantern as it was, and plays `lantern-on`.
- Wind-ups (Milestone 50): a mini-boss (`windUp` in its kind: `start`,
  `every`, `bubbles`, and `lines.start`, `lines.puffing`, `lines.fizzle`)
  puffs up on turn `start`, then every `every` turns, feeling several things
  at once. The gull, Mr. Pip, Mrs. Flurry, and Ms. Rowan start on turn 2,
  every 3
  turns, with 2 bubbles. `battle.turn` counts turns from 1; `battle.windUp`
  holds the bubbles' feelings, which are popped, and the turns `left` (this
  one too).
  - Starting: as that turn's menu opens, `bubbles` feelings are drawn, all
    different, from the kind's feelings Fae can answer then: one seeded
    value each, picked evenly from those not yet drawn, fewer if fewer are
    open (no wind-up if none are). It lasts a turn per bubble. Its menu says
    `lines.start`, later turns `lines.puffing`. Meanwhile `battle.feelings`
    waits: no move, no draw, and the cloud gives way to the bubbles. Wind-ups
    don't need feelings on: a mini-boss winds up beside Maddie alone.
  - Popping: a Snack (or specialty treat) pops the first matching bubble at
    once, and a check-based command pops it when its check lands (`great` or
    `good`), counting as answering (the feeling bonus); a missed check leaves
    the bubble unpopped and deals `0` calm, and a command that answers none
    earns nothing extra. Each command answering a bubble not yet popped wears
    its badge.
  - No burst comes between wind-up turns: after a result the next turn's
    menu opens. After the last turn's result it lets go: every bubble popped,
    it fizzles (phase `fizzle`, `lines.fizzle`, no burst) and the next turn
    comes; otherwise its burst follows with no big roll, big if nothing was
    popped, else small. Either way the feelings move up one on the next
    ordinary turn, as at any new turn, and the wind-up is over. Soothed
    mid-wind-up, it's over too.
  - The lantern does nothing during a wind-up: its bubbles show what the
    critter feels, and the cloud it would peek into is hidden.
  - The loader checks a wind-up never starts on turn 1, leaves a plain turn
    between two (`every > bubbles`), shows no more bubbles than the kind has
    feelings, and has all three lines.
- Together! party sparkle finisher (`together` in `content/battle.json`,
  validated by `parseBattleContent`: positive integer `chargeMax`, non-empty
  `label` and `hint`, a Fae-side `chain` `check`, and non-empty `lines` for
  `great`, `good`, and `miss`):
  - Active whenever at least two battle party members are along
    (`battleParty.length >= 2`) and the battle is not in Talk mode.
  - Any check (Fae or friend command except `together`, plus enemy bursts)
    resolving `great` adds 1 to `battle.sparkle`, capped at `chargeMax` (3).
    `good` and `miss` leave `sparkle` unchanged; `sparkle` is omitted when 0.
  - In the `command` phase (once the message has revealed) with
    `sparkle >= chargeMax` and outside Talk mode, a fresh `cancel` press (X,
    Escape, or tapping the Together! sticker) launches `command: "together"`
    as a `critter`-side chain check (`look: "star"`, travel 34, hit window 9,
    arrivals 38, 60, 82; widened by `gentleTiming`), resets `sparkle`, sets
    `answered: true`, pops every active mini-boss wind-up bubble, ticks resting
    friends down by 1 without resting anyone, and plays `battle-together`.
  - Before the first star lands, `battleView.hint` carries `together.hint`.
  - Resolution sums Fae's Soothe Power plus each `battleParty` member's command
    Power at their current levels: `great` adds `teamPower + feelingBonus`,
    `good` adds `round(teamPower * 0.75)`, and `miss` adds
    `round(teamPower * 0.5)`, clamped to `calmLimit(critter)` (`calmMax - 1`
    on Talk bosses until Talk finishes), and shows `together.lines[grade]`.
    Winning a battle whose final command was `together` awards `+xp` to Fae
    and to every `battleParty` member (excluding flute friends).
- Flute Friends in battle (`fluteAssist` in `content/battle.json`, validated by
  `parseBattleContent`: positive integers `pupCalm`, `squirrelEnergy`,
  `squirrelSoften`, `bunnyCalm`, `bunnyTogether`, and non-empty `lines` for
  `pup`, `squirrel`, `bunny`, `both`, `pupBunny`, `squirrelBunny`, and `all`):
  - Once per battle (`battle.fluteUsed`), in the `command` phase (after reveal)
    outside Talk mode when `has_flute` is true and at least one of `pup_friend`,
    `squirrel_friend`, or `bunny_friend` is true, a fresh `flute` press (F or
    tapping the flute sticker) calls Fae's befriended animals and plays `flute`.
    The HUD pill names the single befriended friend (`Pond Pup`, `Acorn
    Squirrel`, or `Ribbon Bunny`) or `Flute Friends` when two or more are
    befriended.
  - Pond Pup (`pup_friend`) adds `pupCalm` (25) calm (clamped to
    `calmLimit(critter)`). Acorn Squirrel (`squirrel_friend`) restores
    `squirrelEnergy` (1) leaf (capped at `energyMax`) and adds `squirrelSoften`
    (1) to `battle.burstSoften`. Ribbon Bunny (`bunny_friend`) adds `bunnyCalm`
    (15) calm and `bunnyTogether` (1) Together! sparkle star charge (clamped to
    `chargeMax` when `battleParty` has at least two members). Multiple
    befriended animals combine all of their effects.
  - If calm reaches `calmMax`, the battle transitions straight to `soothed`
    (clearing any wind-up); otherwise it stays in `command` with the assist
    line so Fae still takes her turn.
  - When a burst resolves with raw damage above 0 while `burstSoften > 0`,
    damage is reduced by `burstSoften` (clamped at 0) and `burstSoften` clears;
    a `great` 0-damage burst preserves `burstSoften` for the next damaging
    burst.
- Coach Ash's Rainbow Lasso in battle (`lassoAssist` in `content/battle.json`,
  validated by `parseBattleContent`: positive integers `calm` and `coins`, and
  non-empty `lines.windUp` and `lines.snag`):
  - Once per battle (`battle.lassoUsed`), in the `command` phase (after reveal)
    outside Talk mode (`!talkMode`, `battle.talk === null`) when `has_lasso` is
    true, a fresh `lasso` press (R, gamepad LB/L1, or clicking/tapping
    `.battle-lasso-btn`) twirls the lasso without consuming Fae's turn and
    emits `lasso-twirl`.
  - If an active mini-boss wind-up has any unpopped bubble, the lasso pops the
    first unpopped bubble, adds `lassoAssist.calm` (15, clamped to
    `calmLimit(critter)`), and displays `lines.windUp`.
  - Otherwise (Steady Snag), it adds `lassoAssist.calm` (15, clamped to
    `calmLimit(critter)`), grants `lassoAssist.coins` (+4 coins), sets
    `battle.lassoSteady = true`, and displays `lines.snag`. While `lassoSteady`
    is set, the critter's next burst keeps its seeded `bigChance` PRNG draw
    order untouched but cannot upgrade to `big`, clearing `lassoSteady` as that
    burst starts.
  - If calm reaches `calmMax`, the battle transitions straight to `soothed`
    (clearing any wind-up); otherwise it stays in `command` so Fae still takes
    her turn.
- While a battle runs Fae is frozen, doors don't fire, menu is ignored (v0),
  cancel is ignored unless Together! is ready, and the party keeps settling.
  `safeSpot` is set at new game and on every area arrival.
- Ink: the adapter binds a pure external `calmed(name)`, answered from facts
  the core passes in (section 7). Once the fountain frog is calm the fountain
  has a new line, and the frog has his own talk (a first visit, then a revisit
  line). A calm recurring critter's talk is its kind's knot: the first talk
  with any of that kind plays its story clue, later ones the revisit line.
- Overworld: each critter is drawn where it stands, y-sorted with the
  characters and props, its figure `overworldHeight` units tall: chaos
  with its aura pulsing and turning behind it, calm without. The view keeps
  one sprite pair per present critter (`critter:<key>`), rebuilt when who is
  out changes.
- A recurring critter is drawn, sorted, and collided at its current position.
  While Fae is free it wanders to seeded random points inside its den's
  radius, pausing for 45 ticks, or chases Fae at 2.5 units per tick once it
  has noticed her. Wandering is 1.25 units per tick, deliberately slower
  than Fae's 4 units per tick.
- Noticing (Milestone 51, directional blind spot): Fae is in a critter's sight
  (`critterSeesPlayer`) within 180 units of it (and within its den plus twice
  sight, its leash; never while it cools down). While unaware (`!noticed`), a
  critter has a directional blind spot strictly behind its `facing`
  (`isBehindFacing`: negative dot product against its unit cardinal vector,
  trig-free) so Fae can sneak up from behind without being spotted; once alerted
  (`noticed`), it tracks 360° while Fae stays in sight and leash. Each tick she
  is seen, its `notice` counts one more, up to `noticeTicks` plus `alertTicks`
  (30 and 30); the first tick she isn't, it's 0 again. It has noticed her, and
  chases, from `noticeTicks`. A chaser gives up when she leaves its sight or its
  leash. It stays on the floor with the 12-unit follow radius. Dialogue,
  battles, transitions, and the journal freeze it. Touch is an outside-to-inside
  crossing by either mover; a battle with it (and Run, which also puts it back
  at its den) gives it a 240-tick cooldown, heading home, with its `notice` back
  to 0, and an arrival rolls the area fresh.
- First touch & directional sneak ambush (Milestone 51+): as a recurring critter
  meets Fae (`firstTouch`), whoever got the jump shows in the opening:
  1. Enemy ambush (`"ambushed"`): if the critter is strictly behind Fae's
     `facing` (`isBehindFacing`) and she isn't walking toward it (`toward <= 0`,
     whether it was chasing or wandered into her back), the battle opens on
     turn 0 with `ambush: "enemy"`, `firstTouch.lines.ambushed` ("The {name}
     sneaks up behind Fae for a big surprise first hit!"), sound cues
     `battle-miss` + `battle-start`, the `AMBUSHED! !` popup on Fae, and a
     coral/magenta opening starburst on `fae`. Its turn-0 burst lands a
     guaranteed surprise big first hit (`big = true`, `grade = "miss"`, dealing
     `bigBurst` damage minus guard) before turn 1 opens normally.
  2. Player sneak (`"sneak"`): if the critter hadn't noticed Fae yet and she
     approached from behind its `facing`, the battle opens on turn 1 with
     `ambush: "player"`, `firstTouch.sneak` calm (45; capped at `calmMax - 1`),
     `firstTouch.lines.sneak` ("Fae sneaks up behind the {name} for a big
     surprise first hit!"), sound cues `battle-great` + `battle-start`,
     `SURPRISE HIT! ★` and `+45 ★` popups on the critter, and a gold/mint
     opening starburst on `critter`.
  3. Front/side surprise (`"surprised"`): if it hadn't noticed her yet from the
     front or side, the battle opens with `firstTouch.surprise` calm (25; capped
     at `calmMax - 1`) and `firstTouch.lines.surprised`.
  4. Caught (`"caught"`): if it had noticed her and she wasn't walking toward it
     from the front/side, the battle opens on turn 0 with
     `firstTouch.lines.caught`, and its intro leads to a normal turn-0 burst
     (the intro's feelings drawn as ever) before turn 1's menu.
  5. Even (`"even"`): otherwise it opens plainly with the kind's intro.
  Multi-foe formations carry `ambush`, `surpriseCalm`, `turn`, and
  `introMessage` for sneak/ambush openings as well. A set piece always opens
  plainly.
- Old friends (Milestone 51): `state.calms` counts every calm by species
  (set pieces too) as its reward ends the battle. Once Fae has calmed
  `oldFriends.calms` (3) of a species, a recurring critter of it calms on
  touch: the battle opens soothed, its calm full, with `oldFriends.line`
  ("The Zoomie Pup remembers Fae and calms right down!"), then pays its
  coins as any reward does. Set pieces always battle.
- Critter kinds own their atlas, battle content, sticker, and measured
  `auraCentre` and `bodyCentre` frame-pixel centroids, and may set a
  `toyScale` (a number above 0, 1 unless set; section 8.1) and optional
  `facesRight` (`"all"` or a non-empty deduplicated list of `CritterBodyFrame`
  names drawn facing right in the atlas). Kinds may share an
  atlas (the fountain frog and the bay's frogs; shared atlases must carry
  matching `facesRight` metadata), so atlases load and are
  found by their URL; in battle, frames matched by `critterFrameFacesRight`
  mirror horizontally (`scale.x < 0`) with mirrored `placeAura` body offsets
  so foes always face left toward Fae's party, and render info
  names the active kind `battle.critter: { id, frame }` plus
  `battle.foeFlips` (one boolean per visible foe slot). Sue uses the generic party renderer with
  `assets/characters/sue/sue.json`: walk animation advances from her own
  displacement and `walkCycleUnits` (126), idle follows her facing, and right
  mirrors left. She never sits. `renderInfo().party` reports each member's id,
  animation, and frame, and the depth labels include `sue` when present.
- Battle scene (render only), from one pure CSS-px layout
  (`src/render/battle-layout.ts`) at the overworld scale: the frog's figure is
  `battleHeight` units tall with its body centre at (0.5 W, 0.42 H); Fae, seen
  from behind, stands with her baseline at (0.22 W, 0.57 H). The party shares
  her baseline (`layout.party`, one point per member): member 0 is 42 units
  toward the critter (where Maddie sits), and member i>0 stands i x 64 units
  on Fae's far side, away from the critter. A member that `sits` shows its
  `idle_down` frame; anyone else is seen from behind (`idle_up`). Members are
  drawn from their own atlas at the overworld scale. This clears the HUD,
  command menu, message box, and touch buttons on phones and desktops. The aura turns about its own centroid on the
  frog's body. Checks are drawn from the same layout (`battleCheckGeometry`,
  with Wind-Gust Lean clamping `track.y = Math.max(130, fae.baseline - 1.45 *
  fae.height)` in Milestone 256 / Track E19AE so `.battle-lean-puff` dots clear
  the expanded `ENERGY + MP` meter cleanly on `874×402` phones and Peekaboo
  clamping `track.y = Math.max(158, fae.baseline - 1.52 * fae.height)` in
  Milestone 300 / Track E19AX so `.battle-peekaboo-badge` clears the 3-row
  `HP + EN + MP` meter cleanly on `874×402` phones while leaving desktop
  unchanged):
  a ring is centred on the critter's (in a burst, Fae's) body centre with a
  radius of 0.55 times the figure height. A charge meter (1.1 x Fae's height
  tall, max(22 px, 0.18 x her height) wide) stands on the acting friend's
  baseline on the side away from the critter, its right edge 0.3 x Fae's
  height left of them. A friend's chain drops its beats from 1.6 x Fae's
  height above their feet into a dashed target 0.6 x her height above them
  (radius 0.16 x her height); a burst's chain flies from the critter's body
  centre to a dashed target on Fae's (radius 0.3 x her height). Soothe's
  checks stand at Fae. A catch's three lanes are 1.05, 0.55, and 0.1 x Fae's
  height above her feet, its catch 0.7 x her height in front of her (radius
  0.2 x her height); toys set out from 0.35 x the critter's height in front
  of the critter and are drawn at the critter's own scale (most were cut from
  its art) times its kind's `toyScale`: the lifeguard's beach balls, cut from
  the bay's painting, are drawn at 0.5, about 50 battle units across.
  A lean's track (1.6 x Fae's height wide, max(12 px,
  0.12 x her height) tall) is centred over her, 1.45 x her height above her
  feet: just over her bun, which stands about 1.3 x her height, and under the
  HUD. Its swooshes are max(56 px, 0.6 x her height) long, in four rows 1.05,
  0.8, 0.55, and 0.3 x her height above her feet, each setting out centred 1
  x her height in front of her and drifting its own length toward her. A
  hint hangs just under the feet line (0.18 x Fae's height below it) under
  its check, kept 130 px from the screen's sides; a catch's hangs midway
  between the catch and the critter, and a lean's midway between Fae and the
  critter, clear of the touch arrows on a notched phone.
- Backdrop: the area painting itself, scaled so its painted interior (8% in
  from each side, past the watercolour's paper margins) covers the canvas plus
  a 32 px margin, centred on the critter where it stands (`battleFoe`) and
  clamped, softly blurred, with a light cream wash. In battle, a soft centred
  warm-cream spotlight (`screen`, keeping the four corners untouched) and
  multiply contact shadows sit behind Fae, her fighting party, and the critter
  (scaling with wind-up swell); during the `intro` phase, the backdrop zoom,
  layer fade, and opposing slide-in ease smoothly to their marks. The overworld
  characters hide during the battle.
- Shell: `data-battle="open"` is on the root while a battle runs. Battle
  messages use the dialogue box with no speaker and hide when empty. While
  `battle.talk` is non-null, that same box is a dialogue with its speaker,
  typed line, advance arrow when the line has no choices, and the shared choice
  stickers once the line is revealed. The command menu is hidden while a Talk
  line is open, and the HUD while a question's answers are on screen
  (`talkChoicesShown`): on a phone the band above the dialogue box is too short
  for the answers and the meters, and the calm meter only moves once an answer
  is picked. Talk choices use the same keyboard, gamepad, and touch
  selection as ordinary dialogue. Dev builds log
  `[cloverhollow] battle-talk {speaker, choices}` when those values change.
  Dev
  builds log `[cloverhollow] battle {phase, message}` and the command buttons'
  rects. `renderInfo().battle` reports, in CSS px, the layout, the drawn
  backdrop rect, the check (`{ kind, side, x, y, hintAt }` plus a ring's
  `radius`, a meter's `width` and `height`, a chain's `from`, `to`, and
  `radius`, a catch's `lanes`, `fromX`, `catcherX`, `radius`, and
  `toyScale`, or a lean's `track` (`{ x, y, width, height }`, its centre and
  size) and `wind` (`{ x, rows, length }`); `x, y` is a ring's centre, a
  meter's top-left, a chain's target, the catch where it is, or a lean's
  star where it is), the battle's critter (`{ id, frame }`),
  `foeFlips` (horizontal mirror flags per visible battle foe),
  the aura alpha, and whether the
  overworld is visible; `renderInfo().critters` lists each overworld critter
  as `{ id, kind, frame, x, y }`, `id` its key (section 6.1).
  `renderInfo().battle.talk` is null outside Talk, otherwise
  `{ speaker, text, revealed, choices, selected }`.
- **Dream Memory Shrine / Boss Encore** (Elevation Track E18A, Milestone 191,
  Owner §13 Unlock; `src/core/encore.ts` alongside pure zero-cycle
  `src/core/encore-view.ts` extracted in Milestone 320 / Track E19BK for Encore
  types, unlock predicates, `buildEncoreShrineView`, `encoreSummary`, and
  `encoreJournalSummary` re-exported identically through `src/core/encore.ts` to
  keep `src/core/encore.ts` `< 490` lines and `src/core/encore-view.ts` `< 320`
  lines; `content/encore.json`,
  `src/ui/encore-shrine.ts`, `src/ui/encore-shrine.css`,
  `art/recipes/encore-shrine.json`, `public/assets/props/encore-shrine/`):
  - Carved limestone Dream Memory Shrine lantern prop (`dream-shrine`,
    `painted: false`, 118 logical units tall) placed at `(770, 390)` in the
    Wildlife Sanctuary (`content/areas/sanctuary.json`,
    `content/props/sanctuary.json`, `dream_shrine` knot in
    `content/story/town/sanctuary.ink` tagged `# shrine: encore`, emitting
    `{ type: "open-encore-shrine" }`). Locked with a cozy teaser until at least
    one boss is calmed; calming a mini-boss unlocks that boss memory, and
    calming the Ancient Tree finale (`milo_revealed` or `hooded-kid` calm)
    unlocks all 16 canonical `BOSS_SET_PIECES` bosses (`gull`, `arcade-keeper`,
    `lifeguard`, `lodge-keeper`, `art-teacher`, `principal`, `moon-owl`,
    `taco-chef`, plus the 7 expansion bosses `custodian` Caretaker Bramble,
    `mill-keeper` Millkeeper Bram, `harbor-master` Captain Anchor,
    `glass-sculptor` Sculptor Marina, `quartz-guardian` Quartz Guardian Stag,
    `ski-captain` Captain Holt, `dream-stag` Dreamweaver Stag, and climactic
    finale `hooded-kid`, keeping `hooded-kid` spoiler-free prior to the
    finale; 16 unique trophies and 48 Star Challenge stars total).
  - Three optional toggleable **Star Challenge** modifiers (`ENCORE_MODIFIER_IDS`):
    `brisk-breeze` (`applyEncoreCheckSpec` tightens timing check windows across
    all 8 check kinds while preserving Gentle Timing grace so Gentle Timing
    never goes tighter than standard), `windup-surge` (`encoreWindUpSpec` starts
    wind-up bubbles on Turn 1 and recurs faster with up to 3 bubbles), and
    `pure-heart` (disables `Snack`, excludes `"hungry"` feelings/wind-ups, and
    adds `+10` `pureHeartFeelingBonus` calm on every feeling match).
  - Non-destructive rematch lifecycle: `startEncoreBattle` attaches
    `battle.encore` (with sandboxed `talkInk` for Talk-phase bosses `taco-chef`
    and `hooded-kid` so story `state.ink` and once-only Talk choices are never
    mutated or exhausted), always enables `Run` (`"Exit dream"`), wakes smoothly
    beside the Shrine on faint (`rest`) without darkening back to `safeSpot`,
    and on victory skips `on_calm` / `critters` / `wild` / `calms` / `stickers`
    mutations while awarding bonus coins (`15 + 10 * stars`, capped at `999`),
    updating `state.encore` (`clears`, `bestStars`, `modifiersCleared`), and
    unlocking each boss's exclusive Clubhouse Encore Trophy on any 1+ Star
    Challenge win (`prize-won` fanfare + `"celebrate"` haptic).
  - Tactile die-cut Shrine modal (`createEncoreShrine` in
    `src/ui/encore-shrine.ts`, composing and re-exporting
    `EncoreShrineSession`, `mountEncoreShrineSession`, and `encoreFooterHint`
    from `src/ui/encore-shrine-session.ts`, Milestone 234 / Track E19T) renders
    the 3×3 boss sticker grid, Clubhouse
    Trophy Shelf pips, spotlight preview, 3 Star Challenge toggle pills (3-column
    horizontal layout on phone `<= 520px` height so the `>= 44 px` launch button
    stays 100% visible with zero clipping), full keyboard/gamepad/touch support
    with live adaptive `.encore-foot-hint` copy (`encoreFooterHint` in
    `src/ui/encore-shrine.ts`, Milestone 202 / Track E19C: touch tap copy,
    gamepad `D-Pad`/`L/R`/`A`/`B` copy, and keyboard `Arrows/WASD` copy),
    `aria-live="polite"` / `aria-atomic="true"` on `.encore-reward-preview`
    (Milestone 225 / Track E19O) and `.encore-battle-banner` (Milestone 298 /
    Track E19AW) so toggling Star Challenges and entering Encore rematches
    announce updated payouts and banners cleanly to screen readers, universal
    `Escape`/`KeyX`/`KeyB` dismissal plus `[`/`]` (`BracketLeft`/`BracketRight`)
    Challenge Modifier cycling via `cycleModifier(-1 | 1)` mirroring Gamepad
    `LB`/`RB` (Milestone 298 / Track E19AW),
    on-demand boss atlas loading (`GameView.ensureCritterAtlas`), and a floating
    `.encore-battle-banner` during active Encore rematches (suppressed cleanly
    via `:root:has(.battle-peek-card:not([hidden]))` whenever Battle Field Guide
    Peek is open, Milestone 281 / Track E19AN). **Watercolor Boss
    Medallions (Milestone 277):** `createEncoreShrine` preloads both watercolor
    portrait atlases (`preloadPortraitMedallions()`) on open and renders each of
    the 9 roster cards with a balanced left-hand `40 px` (`30 px` on phone)
    circular medallion beside the boss title, region, and star pips: all 7
    portrait-backed bosses (including post-finale `hooded-kid` -> `milo` via
    `encoreBossPortraitCast(boss.critterId, true)`) display a painted bust
    medallion (`.encore-boss-medallion`, `happy` + golden corner star SVG badge
    `.encore-boss-corner-badge` when `trophyEarned`, `determined` when
    unchallenged), while `Grumpy Gull` and `Starey Owl` display a matching
    hand-inked circular golden trophy-cup SVG crest (`.encore-boss-crest`, zero
    `<text>` nodes). **Live Seeded-RNG Rematch Odds Preview & Unmodified
    `Digit1`–`Digit3` Star-Challenge Toggles (Milestone 350):** pure
    `previewEncoreRematchOdds` and `createEncoreOddsStrip` in zero-cycle
    `src/ui/encore-shrine-odds.{ts,css}` (`< 240` lines TS, `< 160` lines CSS,
    routed into `ui-overlays`; also housing `WON_CORNER_STAR_MARKUP` so
    `src/ui/encore-shrine.ts` stays `<= 480` lines and
    `src/ui/encore-shrine-session.ts` stays `< 260` lines) evaluate live
    `attackGradeOdds` & `burstDefenseOdds` (`Great N% · Miss N% · Dodge M%`) for
    the selected boss, equipped Charm Pins, Keepsake blessings, active Star
    Challenge modifiers, and `getGentleTiming()`, rendering a compact pastel
    mint-gold `.encore-odds-strip` (`role="status"`, `aria-live="polite"`,
    `aria-atomic="true"`, shifting warm peach when `data-brisk="on"`, hiding
    cleanly when `oddsFor` is omitted) directly above `.encore-launch-box` with
    active rule chips (`Brisk Odds`, `+1 Wind-Up`,
    `No Treats · +${pureHeartFeelingBonus} Calm`, `Gentle Timing`); keyboard
    `Digit1`–`Digit3` toggling uses `modalDigitIndex` (ignoring modified
    `Ctrl`/`Meta`/`Alt`/`Shift` combos) paired with crisp `.encore-mod-key`
    `1`/`2`/`3` keycaps (`aria-hidden="true"`, hidden under
    `:root[data-touch="on"]`). **Live Boss Tactical Scout Strip & Reactive
    `Pure Heart` Highlighting (Milestone 384):** pure exported
    `encoreBossTactics(world, bossId, modifiers)` (`EncoreScoutFeeling`,
    `EncoreBossTactics`, attached as `EncoreRematchOddsSummary.tactics`) projects
    each unlocked boss's canonical Feelings counters (up to 3, resolving
    `world.battle.feelings` & party command labels matching `src/core/bestiary.ts`)
    and Favorite Treats (up to 2, from `world.treats`), while locked bosses
    (checked via `encoreBossById` + `isEncoreBossUnlocked`, especially
    pre-reveal `hooded-kid`) return `tactics: null` for strict pre-unlock
    spoiler protection; `createEncoreOddsStrip` renders a compact
    `.encore-tactics-row` (`SCOUT` label + `role="list"` `.encore-tactics-chips`
    with `role="listitem"` `.encore-tactic-chip.is-feeling` and `.is-treat`
    chips) directly beneath `.encore-odds-rules` (hidden when `tactics === null`)
    that reacts instantaneously when toggling `Pure Heart` (`Digit3`), lighting
    feeling chips in warm gold-mint `.is-boosted` (`+10 Calm with Pure Heart`)
    and striking/dimming favorite treat chips with dashed `.is-blocked`
    (`"${treat} disabled under Pure Heart"`), keeping `.encore-odds-strip` and
    `Replay Calm-Down!` 100% unclipped inside `.encore-detail-pane` at both
    `1280×720` desktop and `874×402` touch phone. **16-Boss Roster `Home`/`End`/`PageUp`/`PageDown`
    Navigation & Slimming (Milestone 358 / Track E19CG):** following PR `#79`'s
    expansion from 9 to 16 bosses (6 scrollable rows in the 3-column roster),
    `src/ui/encore-shrine.ts` exports pure `encoreBossJumpIndex` (`Home -> 0`,
    `End -> bossCount - 1`, `PageDown -> min(bossCount - 1, idx + 6)`,
    `PageUp -> max(0, idx - 6)` stepping 2 full rows of 3 bosses, ignoring
    `Ctrl`/`Meta`/`Alt` combos) and routes both `stepNav` (via `NAV_DIRS`) and
    jump keys through `selectBossIndex(nextIndex)`, which clamps into
    `[0, bosses.length - 1]`, updates selection + spotlight + live Rematch Odds,
    fires `onSelect` when changed, focuses `[data-encore-boss="<id>"]` with
    `{ preventScroll: true }`, resets `rosterPane.scrollTop = 0` at index `0`,
    and calls `scrollIntoView({ block: "nearest" })` while slimming
    `src/ui/encore-shrine.ts` strictly below `500` lines (`515 -> 484` lines). **1-Key Star Challenge
    Presets (Milestone 419 / Track E19DT):** unmodified, non-repeating `Digit0`/`Numpad0` clears
    all active Star Challenge modifiers back to Standard Practice (`0★`) and `KeyC` toggles all 3
    Star Challenges (`★★★` Max Challenge <-> `0★` Standard) via `setAllModifiers` in
    `src/ui/encore-shrine.ts` (`<= 360` lines), firing `onToggle` only on real state changes and
    immediately syncing spotlight, Rematch Odds, and the live Boss Tactical Scout Strip. **16-Boss
    Quick Filter Bar & Live `0..48 ★` Star Mastery Meter (Milestone 494):** zero-cycle
    `src/ui/encore-shrine-filters.{ts,css}` (`< 155` lines TS, `< 125` lines CSS, routed cleanly
    into `ui-overlays` with zero edits to `src/ui/encore-shrine.css`, housing `encoreBossJumpIndex`
    re-exported reference-identically `===` from `src/ui/encore-shrine.ts`) exports
    `EncoreRosterFilter` (`"all" | "to-master" | "mastered"`), `ENCORE_ROSTER_FILTERS`,
    `stepEncoreRosterFilter`, `filterEncoreBosses`, `encoreEmptyFilterMessage`,
    `createEncoreRosterToolbar`, and `createEncoreRosterEmpty`; mounts `.encore-roster-toolbar`
    cleanly above `.encore-roster-grid` pairing left `role="group"` `aria-pressed` filter pills
    (`All · 16`, `To Master · N` for unlocked bosses with `< 3` stars, `★★★ · N` for 3-Star
    mastered bosses, with horizontal `ArrowLeft`/`ArrowRight`/`Home`/`End` focus stepping using
    `stopPropagation()` and `>= 44 px` touch height under `:root[data-touch="on"]` declared after
    `@media (max-height: 500px)`) with a right-hand emerald-to-gold `role="progressbar"`
    `.encore-mastery-meter` (`aria-valuemin="0"`, `aria-valuemax="48"`, `aria-valuenow`,
    `aria-label="Dream Memory Shrine mastery: N of 48 stars earned"`, turning radiant gold
    `.is-complete` at `48/48 ★`), renders a polite `.encore-roster-empty` card when a filter matches
    `0` bosses, resets cleanly to `"all"` on every `open()` & `close()`, scopes `stepNav` &
    `encoreBossJumpIndex` to the active visible roster, and binds unmodified non-repeating `KeyF`
    (`F` forward / `Shift+F` backward, absorbing held `KeyF` repeat and ignoring `Ctrl`/`Meta`/`Alt`
    combos) and `!event.shiftKey` + repeat-absorbing `Digit0`/`Numpad0` & `KeyC` Star Challenge
    preset guards (Milestone 499 / Track E19FN) and repeat-safe `Enter`/`Space`/`KeyZ` launch &
    dismiss absorption (Grand Landmark Milestone 500 / Track E19FO) in `src/ui/encore-shrine.ts`
    (`358 <= 360` lines).
  - **Dream Encore Victory Trophy Card (Milestone 459):** Pure zero-DOM
    `buildEncoreVictoryView` (`src/shell/view-models.ts`, re-exported via
    `src/shell/assets.ts`) projects active Dream Memory Shrine rematch clears
    (`activeBattle && state.battle?.phase === "reward" && state.battle.encore !== undefined`,
    returning `null` outside Dream Encore reward phase so all 99/99 `ui-gallery`
    and story battle baselines stay pixel-identical) onto the radiant
    lavender-and-gold **Encore Victory Trophy Card** (`createEncoreVictoryCard`,
    `encoreVictoryEyebrow` in zero-cycle `src/ui/encore-victory.{ts,css}`,
    routed cleanly into `ui-overlays`, mounted and tap-to-confirm wired in
    `src/shell/chrome-mount.ts`): centered above `.sticker-dialogue` (`top: 40%`
    desktop / `top: 34%` compact phone, suppressing the redundant
    `.encore-battle-banner` while shown), displaying the star-tier eyebrow pill
    (`✦ PRACTICE ENCORE CLEAR!` / `★ ENCORE VICTORY!` / `★★ DREAM ENCORE CLEAR!`
    / `★★★ GRAND ENCORE MASTER!`), radiant golden `🏆 NEW TROPHY!` badge when
    `wonTrophy === true`, smiling Party circular watercolor medallion stack
    (`Fae` & joined companions) paired via a warm `♥` heart connector with the
    Boss's `"happy"` circular watercolor bust medallion (via
    `encoreBossPortraitCast(bossId, false)` enforcing strict §1.2 secrecy so
    `hooded-kid` never leaks Milo), bold `<Boss> — Soothed!` heading + 3 large
    Star Challenge pips (`role="img"`, `aria-label="N of 3 Star Challenges cleared"`),
    and a `role="list"` reward chip strip (cleared Star Challenge modifiers or
    `Practice Rematch`, `+<bonusCoins> Coins`, and `🏆 <trophyName>` on new
    trophies), with non-shrinking `translate` + `opacity` entrance, `#6b9e56`
    `:focus-visible`, `@media (hover: hover) and (pointer: fine)` zero-sticky-hover,
    `-webkit-touch-callout: none`, and dual Reduced-Motion parity.
  - **Journal Dream Encore Trophy Case (Milestones 211, 273, 277, 359):** Pure
    `encoreJournalSummary` (`src/core/encore.ts`, projected onto
    `JournalView.encoreSummary` in `src/shell/view-models.ts` and
    `JournalFieldNoteSource` in `src/ui/journal-field-note-data.ts`) stays
    locked (`unlocked: false`) pre-finale with `0` trophies (zero Milo/finale
    spoilers or early-game Field Treasures clutter) and unlocks once
    `milo_revealed === true` or `earned > 0`. Composed into
    `src/ui/journal-field-note.ts` via `createJournalEncoreCase`
    (`src/ui/journal-encore.ts`, `src/ui/journal-encore-art.ts`,
    `src/ui/journal-encore.css`), the `.journal-encore-btn`
    (`"★ Encore · N/16"`) pill in Field Treasures opens the
    `.journal-encore-overlay` **4×4 Grand 16-Boss Trophy Wall** modal
    (`width: min(840px, calc(100% - 14px))`, fitting all 16 bosses cleanly on
    `1280×720` with zero vertical scrolling and responsive 2-column wrapping
    at `<= 720 px`) featuring hand-inked golden trophy SVG medallions (zero
    `<text>` nodes), all 16 canonical Encore bosses with Star Challenge star
    pips (`bestStars/3 Stars`) or `"Unchallenged"` pills, golden
    `★ 16/16 ENCORE MASTER!` header & footer celebration (`aria-live="polite"`
    + `aria-atomic="true"` on `.journal-encore-count` plus `role="list"` on
    `.journal-encore-grid` and `role="listitem"` on `.journal-encore-tile`,
    Milestone 277 / Track E19AM), a single-row `.journal-encore-filters` bar
    (`role="group"`, `aria-label="Filter Encore trophies"`) with 3
    `aria-pressed` filter pills (`All · N`, `Earned · N`, `To Challenge · N`,
    paired with the right-aligned lavender-to-gold shared W3C ARIA 1.2
    `role="progressbar"` mastery meter from `src/ui/journal-meter-bar.{ts,css}`
    tracking `0..48 ★` Dream Encore stars earned, Milestone 515,
    backed by pure exported `ENCORE_CASE_FILTERS`, `stepEncoreCaseFilter`, and
    `filterEncoreCaseBosses`, resetting cleanly to `"all"` on `open()` &
    `clear()`, displaying a warm dashed `.journal-encore-empty` card when a
    filtered pool is empty, wired to unmodified `Digit1`–`3` via
    `modalDigitIndex`, unmodified `[`/`]` cycling with `onStep`, and `stepTab`
    gamepad LB/RB parity, plus `>= 44 px` touch height under
    `:root[data-touch="on"]`, Milestone 357), 2D keyboard navigation
    (`Arrow` with live 4-col/2-col vertical stride, `PageUp`/`PageDown`,
    `Home`/`End`), `Escape`/`X`/`B`/backdrop/`×` dismiss restoring Field
    Treasures & focus to `.journal-encore-btn`, 100% zero-sticky-hover,
    `#6b9e56` `:focus-visible`, dual Reduced Motion parity, and iOS tap
    hygiene fitting cleanly on both `1280×720` and `874×402`. **Watercolor
    Portrait Medallions (Milestone 273):** reusable
    `src/ui/portrait-medallion.{ts,css}` lazily caches both watercolor portrait
    atlases (`portraits.json` & `portraits-cast.json`) and renders `32 px`
    (`28 px` on phone) circular bust medallions (`happy` + golden star corner
    SVG badge on won cards, `determined` on unchallenged cards) for all 6
    Wave-D mini-bosses (`arcade-keeper`, `lifeguard`, `lodge-keeper`,
    `art-teacher`, `principal`, `taco-chef`) plus post-reveal `hooded-kid` ->
    `milo` (`encoreBossPortraitCast` returns `null` pre-reveal per §1.2), while
    the remaining 9 bosses keep the hand-inked golden trophy SVG.
- **Character Skill Progression** (`content/skills.json`,
  `src/content/skill-parsers.ts`, `src/core/skills.ts`,
  `src/core/battle-skills.ts`, `src/render/battle-skill-vfx.ts`):
  - Twenty learnable character Attacks and Spells across the four fighting
    party members (`fae`, `maddie`, `sue`, `jordan`), five each on a staggered
    join-point unlock curve across Levels 3 to 12 (7 free rest-cooldown Attacks
    + 13 MP Spells total, including 4 Tier-3 AoE spells at Levels 9–12: Fae,
    starting at Lv 1, learns `Lullaby Glow` Lv 3, `Brush Flurry` Lv 5,
    `Clover Shield` Lv 7, `Starlight Chorus` Lv 9, `Prism Lullaby` Lv 9;
    Maddie, starting at Lv 1 and offset from Fae so they never unlock on the
    same battle, learns `Double Pounce` Lv 4, `Cozy Purr` Lv 6, `Yarn Whirl`
    Lv 8, `Moonbeam Nap` Lv 10, `Sunbeam Nap` Lv 10; Sue, joining around Lv 3,
    learns `Bubble Dome` Lv 4, `Skip Stone` Lv 6, `Tide Wave` Lv 8,
    `Rainbow Net` Lv 10, `Bubble Reef Chorus` Lv 11; Jordan, joining around
    Lv 4, learns `Acorn Lob` Lv 5, `Pine Breeze` Lv 7, `Campfire Glow` Lv 9,
    `Comet Toss` Lv 11, `Trailblazer Campfire` Lv 12). `tools/sim/balance.ts`
    and `auditBattleEnvelopes` verify 100% Standard and Gentle Timing win rates
    across all encounters, formations, and Levels 1–15.
  - Learned skills are derived purely from each member's saved XP and level
    (`learnedSkillsForActor`, `nextSkillForActor`, `newlyLearnedSkills`,
    `memberSkillsInfo` in `src/core/skills.ts`), requiring zero save-schema or
    save-version changes.
  - Once the active turn actor has learned at least one skill (outside Talk
    mode), a top-level `Skills` command (`id: "skills"`) is appended after `Run`
    in `battleCommands` (before any unlocked Dual-Friend Synergy Combos).
    `Skills` is omitted at Levels 1–2 and on freshly joined Sue (Lv 3) and
    Jordan (Lv 4) until they level up and unlock their first move, so early and
    onboarding battles stay focused on basics.
  - Choosing `Skills` opens `battle.skillMenu` (storing `skillSelected`, cleared
    on cancel, Back, or cast; Escape/cancel closes the tray cleanly without
    firing `Together!` or spending the turn). Launching an MP skill deducts
    `mpCost` immediately via `withVitals`; missing an offensive spell deals `0`
    calm and refunds `Math.floor(mpCost / 2)` MP as a cozy fizzle refund.
    Free Attacks apply their `rest` cooldown (`battle.rest[skill.id]`), which
    ticks down by 1 each subsequent turn and clears immediately alongside the
    actor's signature move whenever that actor uses `Recover` / `Breathe` (or
    Maddie's `Cozy Purr` with `clearOwnRest: true`).
  - Support spells (`check: null`, `targetScope: "party"`) resolve immediately
    into `phase: "result"`, applying party healing (`healEnergy`, scaling with
    caster Magic and blessings), party statuses (`bubbled` / `giddy`),
    `burstSoften`, `sparkleGain`, `clearOwnRest`, and/or gentle critter calm
    (`calmBase + magic * calmMagicScale`), triggering die-cut status/heal/calm
    battle popups (`classifyBattlePopup`).
  - Offensive skills run standard action checks (`ring`, `charge`, `chain`, or
    `spin-snag`), scale calm by `round(power * powerScale) + magic * magicScale`
    (`0.78x` on `good`), answer matching critter feelings via `answersCommand`,
    spread across formations via `targetScope` (`single`, `splash`, `ricochet`,
    `all`), apply optional status riders (`sleepy`, `distracted`, `tangled`),
    bubble pops, `burstSoften`, or `sparkleOnGreat`, and play per-style
    Pixi-free choreography & VFX palettes (`SKILL_VFX_PALETTES` in
    `src/render/battle-skill-vfx.ts`), with bespoke multi-layered watercolor
    Tier-3 Signature Ultimate stage spectacles (`TIER3_SIGNATURE_SKILL_IDS`,
    `TIER3_SKILL_PALETTES`, `isTier3SkillId`, `emitTier3UltimateVfx` in pure
    zero-Pixi/zero-DOM `src/render/battle-skill-vfx-tier3.ts`, re-exported via
    `src/render/battle-skill-vfx.ts` & `src/render/battle-choreography.ts`,
    Milestone 346) for `skill:prism-lullaby` (6-color rainbow prism orbit +
    outer flare on `great`), `skill:sunbeam-nap` (golden sanctuary rings +
    rising hearts & sunbeams), `skill:bubble-reef-chorus` (iridescent reef
    ripple + buoyant mist/sparkle bubbles + pearl splash on `great`), and
    `skill:trailblazer-campfire` (blazing campfire ring + spiraling starlight
    embers & cozy hearts), all obeying strict `rotation: 0` and static-placement
    Reduced-Motion parity with gentle tail fade over ticks `20..29` and leaving
    all 16 Tier 1–2 skill VFX unchanged.
  - Crossing a skill unlock threshold appends `Learned <Skill>!` to the
    level-up dialogue line (`levelUpLine` in `src/core/levels.ts`,
    `collectLevelUpNotices` in `src/shell/feedback.ts`).

### 8.1 Battle UI layout
- Battle UI is the sticker DOM layer (`src/ui/battle.ts`): a HUD, a command
  menu, a check overlay (a ring, a charge meter, a beat chain, a catch, or a
  lean) with its
  grade sticker and hint, and a reward card (`.battle-reward`, which exposes
  `role="status"` and `aria-live="polite"` in Milestone 138 and
  `onConfirm` in Milestone 126 with `cursor: pointer; pointer-events: auto` so
  clicking or tapping the reward sticker or arcade prize card emits a `confirm`
  tap). For confirm-driven checks (`ring`, `charge`, `chain`, `peekaboo`,
  classified by `isConfirmCheckKind` in `src/ui/pointer-hold.ts`, Milestone
  127) and directional checks (`catch`, `lean`, classified by
  `isDirectionalCheckKind`, Milestone 128), `createBattleCheck` pre-mounts a
  transparent full-stage `.battle-check-tap` (`z-index: 9`, below
  `.touch-controls` at `10`, `.battle-hud`, and `.battle-echo`, hidden whenever
  inactive or graded). Confirm checks bind via `bindPointerHold` and wire
  through `onConfirmHold` to `confirm` press and hold; directional checks bind
  via `bindPointerMoveHold` (`resolveCatchDirection` across the three lane
  heights, `resolveLeanDirection` around `track.x`) and wire through
  `onDirectionHold` to `TouchInput.setPointerArrow` (kept separate from touch
  arrow stickers so `.touch-reach` and `.touch-lean` stay unobstructed while
  direct taps/drags reach the stage; with `:root[data-battle="open"]
  .touch-controls` at `pointer-events: none` and `.touch-button` keeping
  `pointer-events: auto`). Combined with `trace` (direct pointer drawing) and
  `echo` (clickable chime stickers), all 8 battle timing checks support direct
  mouse and touch pointer play. The game passes a full view to
  each `render` every frame; identical views change no DOM nodes. Battle
  messages use the dialogue box with no speaker.
- One stacking scale (`--z-*` in sticker.css), bottom to top: HUD, dialogue,
  commands, choices, prompt, check and grade, reward.
- HUD: ENERGY (showing Fae's own level from `levelForXp`; `.battle-energy-row`
  exposes `role="meter"`, `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`,
  and `aria-label="Life <current> of <max>"` — appending
  `", low life — use Recover or Snack"` when `isLowBattleLife(life.current, life.max)`
  is true, `energyMax > 0 && energy > 0 && energy <= 1` — while `.battle-energy`
  preserves `aria-label="Energy <current> of <max>"` and sets
  `data-low-life="on"|"off"` for a matching warm coral-rose `#e87d7d` outline
  glow, `#fdf0ea` card tint, and slow remaining-leaf pulse
  `@keyframes battle-low-life-pulse` suppressed cleanly under both
  `@media (prefers-reduced-motion: reduce)` and `:root[data-reduced-motion="on"]`,
  Milestones 254 / Track E19AD & 259 / Track E19AF; one
  leaf per point up to 10, compact for 6..10, and capped at 10 proportionally
  filled leaves plus a `current/max` count above 10; spent leaves outlined;
  directly below the leaf row sits a slim `.battle-magic-row` with
  `role="meter"`, `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`,
  `data-magic="current/max"`, and `aria-label="Magic <current> of <max>"`
  showing `MP` and 4-point pastel sky-lavender stars `#7fa4f5` / empty
  `#e6dcc6` with the same `<= 10` / compact / capped count scaling) at the top
  left and
  the critter's fizz/calm countdown meter (its level and name in capitals,
  a track starting full at `100%` and counting down to `0%` via
  `battleMeterRemaining(calm) = 1 - clamp01(calm)` as Fae calms the critter,
  exposing `<name> fizz` and remaining percentage on `.battle-calm-track`,
  a cozy heart emblem beside the track that warms to soft coral-pink in the
  final 25% of remaining fizz / `calm >= 0.75`, and subtle 25% / 50% / 75%
  vertical milestone tick marks inside `.battle-calm-track`) at
  the top right, left of the menu button, inside the safe area. Directly under
  ENERGY sits `.battle-actions-left` (a compact wrapping horizontal row on
  phones and desktops, clear of ENERGY, thought clouds, wind-ups, commands,
  dialogue, and touch controls): `.battle-sparkle-pill` (W3C ARIA 1.2
  `role="progressbar"` with `aria-valuemin="0"`, dynamic `aria-valuemax`,
  `aria-valuenow`, `aria-valuetext`, and `aria-label` over filled gold and
  outlined stars while sparkle is 1..2), `.battle-together-btn` (sunny gold
  44 px sticker button with a reduced-motion-guarded diagonal sheen sweep,
  zero-cycle `src/ui/battle-together-polish.{ts,css}` overlapping smiling
  circular watercolor medallion stack of the active non-resting party
  `resolveTogetherPartyCast` between the star icon and `"Together!"` label,
  radiant butter-gold `.is-synergy-ready` & 4-friend `.is-quad-harmony`
  non-scaling glow aura, `data-together-cast`, live combo preview
  `formatTogetherComboTooltip` `title`/`aria-label`, and `X` key badge hidden
  on touch when sparkle is ready, Milestone 544), `.battle-flute-btn` (soft
  mint 44 px sticker button naming Pond Pup, Acorn Squirrel, Ribbon Bunny, or
  Flute Friends with descriptive `Harmony Flute Chime · Bonus Calm & Sparkle`
  `aria-label`/`title` and `F` key badge hidden on touch while available),
  `.battle-lasso-btn` (warm peach-cream `#fdecd8` 44 px sticker button with an
  inline SVG coiled-lasso-with-star icon, `"Lasso"` or `"Pop Bubble!"` during
  an unpopped wind-up, descriptive `Rainbow Lasso Snag · Bonus Calm & Tangled`
  / `Pops Wind-Up & Bonus Calm` `aria-label`/`title`, and `R` key badge hidden
  on touch while available),
  `.battle-soften-pill` (`Softened` badge while Acorn Squirrel's burst soften
  is active), `.battle-steady-pill` (`✦ Steady` cream badge while
  `lassoSteady` is active), and `.battle-status-row.is-party` (party cozy status
  pills `Bubbled` and `Giddy`, centered cleanly beside the action pills and
  hidden when empty). Directly beneath the top-right `.battle-calm` meter sits
  `.battle-status-row.is-critter` (critter cozy status pills `Sleepy`,
  `Tangled`, and `Distracted`, right-aligned and hidden when empty, each a
  pastel die-cut `.battle-status-pill` with a zero-`<text>` inline SVG emblem
  from `statusIconMarkup` in `src/ui/battle-status-reward.ts` (re-exported via
  `src/ui/battle-overlays.ts`), `>= 7:1` dark-ink
  contrast, remaining turn count `<n>t`, tooltip `title`, and descriptive
  `aria-label="<Label>, <n> turn(s): <description>"` for VoiceOver/screen-reader
  parity, Milestones 247 / E6 & 254 / E19AD).
- **Overworld Tool First-Strikes & Cozy Battle Statuses** (`src/core/encounter.ts`,
  `src/core/statuses.ts`, `src/core/sim.ts`, `src/core/battle.ts`,
  `src/ui/battle-overlays.ts`, `src/ui/battle-popups.ts`, Milestone 247 / Track
  E6):
  - When free in the overworld and no Track E5 spatial puzzle consumes the tool
    press, swinging the Rainbow Lasso (`R` / `LB`, `FIRST_STRIKE_RANGE.lasso = 190`),
    flashing the Blacklight Lantern ON (`L` / `X`, `FIRST_STRIKE_RANGE.lantern = 175`),
    or playing the Flute (`F` / `RB`, `FIRST_STRIKE_RANGE.flute = 230`) near a
    roaming chaos critter (`state.wild`, `mood === "chaos"`, `cooldownTicks === 0`)
    triggers a deterministic **Tool First-Strike** (`battle.firstStrike`),
    emitting the matching tool cue (`lasso-twirl`, `lantern-on`, `flute`) beside
    `battle-start` and spawning a warm die-cut First-Strike pop-in callout:
    - *Lasso First-Strike*: opens with `+15` Calm (`+25` for old friends) and
      critter **Tangled** (`2` turns, or `3` turns with *Lasso Loop*).
    - *Lantern First-Strike*: opens with `+10` Calm, feelings immediately
      peeked (`lanternPeek: true`), and critter **Distracted** (`2` turns).
    - *Flute First-Strike*: opens with `+25` Calm and critter **Sleepy** (`2`
      turns), or calms `oldFriend` critters playfully from afar straight into
      `"soothed"` with full calm and reward payout.
  - Five cozy non-violent Storybook battle statuses (`BattleStatusId` in
    `src/core/statuses.ts`, omitted from `battle.statuses` when empty,
    decaying deterministically by 1 turn in `nextTurn`):
    - `sleepy` (critter): reduces incoming chaos burst leaf loss by `1` (min `0`).
    - `tangled` (critter): skips the next non-wind-up burst into a cozy
      `"fizzle"` while `turns >= 2`; prevents `big` burst upgrades and widens
      defense check timing windows by `+20%` (`TANGLED_DEFENSE_WINDOW_BONUS`)
      while active.
    - `bubbled` (party): cozy bubble shield absorbing `1` leaf of chaos burst
      damage (popping on absorb; applied by *Bubble Charm* or Sue's `Cast`).
    - `giddy` (party): doubles `feelingBonus` on feeling matches and popped
      wind-up bubbles for `2` turns.
    - `distracted` (critter): widens GREAT/GOOD timing windows by `+20%`
      (`DISTRACTED_WINDOW_BONUS = 0.2`) across all 11 battle check kinds via
      pure `widenCheckSpec`. The action keycap badges on `.battle-together-btn`,
  `.battle-lasso-btn`, and `.battle-flute-btn` (plus the `.battle-calm` field
  guide tooltip) adapt dynamically between keyboard (`X`, `R`, `F`, `I`) and
  gamepad (`B`, `LB`, `RB`, `View`) glyphs via `battleActionKeys(mode)` in
  `src/ui/battle.ts` (Milestone 134, defaulting to `"keyboard"` so existing
  baselines stay unchanged). Beside ENERGY on desktop viewports (`>= 960 px`,
  hidden on compact phone screens `< 960 px`) sits `.battle-portraits`, a row
  of compact RPG Party Status Cards (`src/ui/battle-meters.ts`,
  `src/ui/battle-party-hud.css`, `src/ui/battle-portraits.ts`) for Fae and
  each active fighting party member (excluding flute friends). Each
  `.battle-portrait` card combines a 34 px circular die-cut watercolor bust
  medallion (mapped through `evaluateBattlePortraits` and
  `battleMoodToExpression(mood)` across all 6 moods and all 5 hand-painted
  `PortraitExpression`s — `cozy -> neutral`, `eager -> determined`,
  `cheering`/`radiant -> happy`, `flustered -> worried`, and
  `startled -> surprised` — plus zero-text inline SVG corner badges including
  the coral-magenta `"!"` pip `.battle-portrait-icon-startled` and `"surprised"`
  ARIA label, Milestone 328), bold character
  name (`.battle-portrait-name`), compact `EN` pill (`.battle-portrait-stat.is-en`),
  and W3C ARIA 1.2 `HP` / `MP` progress bars (`.battle-party-bar.is-hp` and
  `.battle-party-bar.is-mp` with `role="progressbar"`, `aria-valuemin="0"`,
  live `aria-valuemax`/`aria-valuenow`/`aria-label`/`aria-valuetext`, numeric
  `HP <cur>/<max>` and `MP <cur>/<max>` readouts inside
  `.battle-portrait-vitals`, plus zero-churn `title` hover tooltips on each
  `.battle-portrait` card synced to `cardView.ariaLabel`, Milestone 549). `evaluateBattlePortraits` reacts
  independently to each character's own `view?.partyVitals` entry (falling back
  to shared `energy <= 1` when `partyVitals` is omitted): resting (`0 HP`)
  members stay `"flustered"` (`"worried"`) outside victory (`soothed`/`reward`),
  standing members gasp `"startled"` (`"surprised"`) on Enemy Ambush intros
  (`phase === "intro" && ambush === "enemy"`), beam `"radiant"` (`"happy"`) when
  `Together!` is ready or active, cheer `"cheering"` (`"happy"`) on victory,
  `GREAT!` attacks, Sneak-Up Surprise Hit intros (`ambush === "player"`), and
  lucky burst dodges (`burstResult && lastGrade === "great"`), look `"flustered"`
  (`"worried"`) individually when `life <= 1` or on non-dodged burst hits, and
  show `"eager"` (`"determined"`) on their own active turn. Pure
  `classifyBattleHealthState(life, lifeMax)` sets `data-health-state` to
  `"ok"` (clover green), `"caution"` (`<= 50%`, warm amber), `"danger"`
  (`life <= 1 || life / lifeMax <= 0.35`, coral-red outline glow, pulsing
  `"LOW!"` badge `.battle-portrait-alert`), or `"resting"` (`life <= 0`, muted
  card tint and `"Resting"` pill), with reduced-motion guards under both
  `@media (prefers-reduced-motion: reduce)` and `:root[data-reduced-motion="on"]`.
  To give VoiceOver players parity with those visual trouble and resting cues
  without altering any pixels, `createBattlePortraitStrip()` mounts a visually
  hidden offscreen status region `.battle-party-alert-live` (`role="status"`,
  `aria-live="polite"`, `aria-atomic="true"`, styled offscreen in
  `src/ui/battle-party-hud.css`) driven by pure `battlePartyHealthAlert`
  (`src/ui/battle-meter-icons.ts`, re-exported identically through
  `src/ui/battle-meters.ts`, Milestones 330 / Track E19BQ & 346 / Track E19BZ): silent on initial
  battle open, announcing `"<Name> is low on health!"` on transitions into
  `"danger"`, `"<Name> is resting!"` on transitions into `"resting"`, and
  `"<Name> is back up!"` when a resting member recovers, and clearing cleanly
  when portraits hide.
  On the Pixi battle stage, `partyFormationSlots(width, height, scale, total)`
  in `src/render/battle-layout.ts` spreads the fighting team vertically across
  the battlefield: solo Fae (`total === 1`) remains at `(0.27*w, 0.59*h)`,
  `2..4` members stand in a single staggered vertical column filling the
  vertical band clear of the top HUD and bottom dialogue box, and `5+` members
  automatically split into two staggered vertical columns (front
  `ceil(total/2)`, back `floor(total/2)`) with a half-step vertical offset.
  `BattleViewController` depth-sorts Fae and party sprites by baseline `y`
  inside `partyLayer` (`sortableChildren = true`), dims resting sprites to
  `alpha = 0.65`, and renders compact storybook on-stage HP/MP mini plaques
  right beneath each character's feet via `BattlePartyVitalsBars`
  (`src/render/battle-vitals-bars.ts`, hidden during `rest` and `reward`). Like
  the feelings cloud, `.battle-actions-left` steps aside
  during active checks and burst results (`phase === "check"` or
  `"burstResult"`) so check overlays such as Lean's balance track stay
  completely clear on notched phones. The HUD hides during the reward.
  The dialogue box hides its advance triangle (`▼`) during the command phase,
  and during live command selection (outside Talk and the treat tray) displays
  a high-contrast `.sticker-subtitle` preview line (`battleCommandPreview`)
  describing the highlighted command, any active feeling match, clear low-MP
  guidance (`Not enough Magic (<detail>) — use Breathe or a Snack!` whenever a
  disabled non-snack command's `detail` mentions `MP`, Milestone 262 / Track
  E19AG), or cooldown (`Catching a breath (<detail>).`).
- Die-cut Paper-Mario battle popups (Milestone 107, extended Milestone 134,
  `src/ui/battle-popups.ts` & `src/ui/battle.ts`): purely UI-driven by diffing
  consecutive live battle HUD snapshots (zero `src/core` changes, zero popups on
  battle open/close/switch or static gallery renders). Ephemeral `.battle-popup`
  pills mount inside `.battle-popups` (`z-index: 28`, `pointer-events: none`,
  `aria-live="polite"`, `aria-atomic="false"`, Milestone 138),
  rising and fading over 850 ms (or a calm 450 ms fade under
  `prefers-reduced-motion: reduce` and `data-reduced-motion="on"`), clearing
  immediately on battle end/reset: calm gains spawn over the critter (`+N`
  mint-cream `#dff2cf`, `+N ★` butter-yellow `#ffe896` for `>= 28`, `+N ♥`
  coral-pink `#ffd7e2` for `>= 45` or favourite-treat text), RNG grade badges
  spawn on phase transitions (`GREAT! ★` `kind: "big"` over critter on `result`
  when `lastGrade === "great"` and `deltaCalm > 0`, `MISS!` `kind: "normal"`
  over critter on `result` when `lastGrade === "miss"`, `DODGED! ★`
  `kind: "assist"` over Fae on `burstResult` when `lastGrade === "great"`, and
  `BIG HIT!` `kind: "pop"` over Fae on `burstResult` when `lastGrade === "miss"`),
  popped wind-up
  bubbles spawn sky-blue `"POP!"` (`#d6eefc`), energy restores spawn peach-mint
  `+N ⚡` (`#e6f5d5`) over Fae (and when per-member `Recover` fires at full
  energy, transitioning `recovered: false -> true` with `next.energy <=
  prev.energy` and zero magic gain, `classifyBattlePopup` spawns `READY! ✦` with
  `kind: "energy"` over Fae without double-popping when `+N ⚡` or `+N MP ★`
  already fired, Milestone 172), magic restores spawn pastel lavender-blue
  `+N MP ★` (`.battle-popup-magic`, `#e3ecff` / `#5a7be0`) over Fae,
  and live tactical assist transitions spawn
  WCAG-AAA `#47321f`-ink pills: Flute Friends (`FLUTE! ♪`, `.battle-popup-assist`,
  sky-meadow teal `#c7f0e8`, over Fae), Lasso (`STEADY! ✦`, `.battle-popup-steady`,
  buttercup gold `#ffe484`, over the critter), Lantern Mood Peek (`MOOD PEEK! ✦`,
  `.battle-popup-peek`, pastel lavender `#ede0ff`, over the critter),
  `Together!` (`TOGETHER! ★`, `kind: "big"`, butter-yellow `#ffe896`, over Fae),
  Dual-Friend Synergy Combos (`SYNERGY! ★`, `.battle-popup-assist`, teal
  `#c7f0e8`, over Fae on `comboActive: false -> true`, Milestone 200 / Track
  E19B), and Boss Phase-2 shifts (`PHASE 2! ⚡`, `.battle-popup-peek`, pastel
  lavender `#ede0ff`, over the critter on `bossPhase2: false -> true`,
  Milestone 200 / Track E19B).
- **Full-World Multi-Foe Formations & Bespoke Mini-Boss Phase-2 Signature
  Checks** (Milestone 261 / Elevation Track E23, `src/core/battle-formations.ts`,
  `src/core/boss-ai.ts`, `src/core/battle.ts`, `src/core/battle-view.ts`,
  `src/core/sim.ts`, `src/main.ts`, `src/ui/battle.css`):
  - `BIOME_FORMATIONS` expands from 8 to 25 thematic 2-to-3 critter formations
    covering every remaining wild area (`park`, `hills`, `field`, `island`,
    `summit`, `mist`, `enchanted`, and East Road `lane`, `crossing`,
    `boardwalk`) while preserving the 8 original formations at indices `0..7`
    and 100% single-foe backward compatibility (`resolveBiomeFormation` gates on
    repeat visits, `partyCount >= 2`, and `calms >= 1`).
  - Every mini-boss in `BOSS_PHASE2_PROFILES` defines a bespoke Phase-2
    `signatureCheck` honoring `gentleCheckSpec` and `widenBattleCheck`:
    Mr. Pip (`arcade-keeper` -> `whack`), Chef Mateo (`taco-chef` ->
    `which-one` 3-cloche shell shuffle), Mr. Bell (`principal` -> `spin-snag`
    hall-pass lasso snag), Grumpy Gull (`gull` -> `spin-snag` picnic snack
    snag), Mrs. Flurry (`lodge-keeper` -> `lean` blizzard swirl flurry),
    Ms. Coral (`lifeguard` -> 5-ball high-tide `catch` surf volley),
    Ms. Rowan (`art-teacher` -> quick-dry painterly `trace`), Gym Pup
    (`gym-pup`/`coach` -> 5-ball fastball `catch`), Starey Owl (`moon-owl` ->
    3-blink `peekaboo`), and the Hooded Kid (`hooded-kid` -> sketchstorm
    `trace`). `upgradeBossPhase2Check` handles all 11 check kinds (including
    `spin-snag`) while preserving `kind` and `checkDraws` for legacy recorded
    replays; `resolveBossPhase2Check(spec, bossId, useSignature, big)` activates
    the bespoke `signatureCheck` automatically in Dream Memory Shrine Encore
    rematches (`battle.encore !== undefined`), multi-foe boss formations without
    a custom `signatureBurst`, and live campaign play (`StepOptions.bossSignatureChecks = true`
    passed by `src/main.ts` when `!paused && !harnessStepping`), keeping all 77
    recorded sims and 23 QA save packs bit-identical. All 11 battle check kinds
    (`ring`, `charge`, `chain`, `catch`, `lean`, `trace`, `peekaboo`, `echo`,
    `which-one`, `whack`, `spin-snag`) appear across the campaign and Encore
    Shrine. In `src/ui/battle.css`, `:root:has(.encore-battle-banner:not([hidden]))
    .battle-phase2-banner` stacks the Phase-2 callout cleanly beneath the
    `★ DREAM ENCORE` ribbon with zero overlap.
- **Battle Field Guide Peek** (Milestone 110, gamepad parity Milestone 114,
  multi-foe target/intent/Phase-2 & gamepad tip adaptation Milestone 232 /
  Track E19S, in-peek multi-foe flipper Milestone 234 / Track E19T,
  status-aware critter status summary Milestone 254 / Track E19AD,
  `src/ui/battle-peek.ts`, `src/ui/battle-foes.ts`,
  `src/ui/battle.ts`, `src/shell/view-models.ts`, `src/shell/input-shortcuts.ts`,
  `src/main.ts`): during live
  battle `command` phase (outside Talk and QA overlays), pressing `I`, gamepad
  Select (standard button 8), or clicking/tapping the top-right
  foe plate (`.battle-calm`, styled identically at rest so existing battle
  baselines stay unchanged) toggles a compact warm-paper `.battle-peek-card`
  (`createBattlePeekCard` in `src/ui/battle-foes.ts`, `role="region"`,
  `aria-label="Critter field guide"`, `tabindex="-1"`, `hidden` by default,
  `z-index: var(--z-prompt)`, `#fbf6e8` card with `#47321f` dark-ink text and
  pills; opening moves focus to `.battle-peek-card` without altering its 2 px
  ink outline and closing restores focus to the prior connected, visible trigger
  element when battle remains active, Milestone 152). In multi-foe formations
  (`state.battle.foes`), `battlePeekData(world, state, options?)` resolves the
  currently targeted un-soothed foe (`state.battle.foes[targetIndex ?? 0]`,
  falling back to the first un-soothed foe or `state.battle.critterId`) and
  attaches `formationPager: { index, total }` whenever at least two un-soothed
  foes remain (strictly `null` and `.battle-peek-pager[hidden]` on single-foe
  and 1-remaining-foe battles). Pure DOM-free `stepMultiFoeTargetIndex(foes,
  currentIndex, delta)` wraps forward/backward across active un-soothed foes so
  clicking/tapping `.battle-peek-step` (`‹` / `›`, `>= 44×44 px` on
  `:root[data-touch="on"]`), pressing keyboard `ArrowLeft`/`ArrowRight` or
  unmodified `[`/`]` (`BracketLeft`/`BracketRight`, Milestone 371 / Track E19CP), or
  pressing gamepad `LB`/`RB`/D-Pad Left/Right flips targets live without
  closing Peek (playing `"atlas-pin"` foley and blocking leaked `flute`/`lasso`
  inputs while Peek is open); pressing `Escape` or unmodified
  `Backspace`/`KeyB`/`KeyX` closes Peek immediately inside
  `src/shell/input-shortcuts.ts` with `"cancel"` swallow and keyboard-tap
  clearing (Milestone 371 / Track E19CP & Milestone 392 / Track E19DC). It shows critter name,
  level, familiarity (`New Friend` / `Befriended ✓` / `Old Friend ★` using
  `state.calms[species]` and `world.battle.oldFriends.calms`), region name,
  check mechanic badge (`checkMechanicLabel`, exhaustive over all `CheckSpec["kind"]`
  values), optional Boss Phase-2 badge (`.battle-peek-phase2`, formatted as
  `Phase 2 · <title> (<rhythm>)`), optional live `NEXT MOVE` telegraphed intent
  row (`.battle-peek-intent`, fed from the active targeted multi-foe intent or
  `bossIntent` during Boss Phase 2 and strictly `hidden` when absent so
  single-foe Turn 1 Peek cards stay visually identical), optional live `STATUS`
  row (`.battle-peek-status` / `.battle-peek-status-text`, formatted by pure
  DOM-free `formatPeekStatusNote(critterStatuses)` as
  `<Label> (<turns>t): <description>` joined with ` · ` from active
  critter-targeted Track E6 statuses in `buildBattleHudView`, and strictly
  `hidden` whenever `statusNote == null` so battles with no active critter
  statuses stay 100% visually unchanged), live seeded-RNG `ODDS` row
  (Milestone 310: `.battle-peek-row.is-odds` / `.battle-peek-odds-text`,
  formatted by pure `formatPeekOddsNote(attack, defense)` from
  `attackGradeOdds` & `burstDefenseOdds` as
  `Great <N>% · Miss <N>% · Dodge <N>%`, reflecting equipped Charm Pins,
  Distracted/Tangled statuses, Dream Encore `brisk-breeze`, and live Gentle
  Timing via `getGentleTiming()` in `src/platform/game-settings.ts` &
  `buildBattleHudView`, hidden when `oddsNote == null`, alongside modernized
  post-PR-#60 copy across `battle-command-menu.ts`, `statuses.ts`,
  `content/badges.json`, `content/encore.json`, and `discovery-catalog.ts`;
  completed in Milestone 313 across all 11 `CHECK_STYLE_LABELS`
  and `BOSS_PHASE2_TIPS` in `src/core/bestiary.ts` plus every `peekTip` branch
  in `src/ui/battle-peek.ts`, preserving live Keyboard `"confirm"` -> Gamepad
  `"A"` adaptation and all 11 burst-style badge labels), optional active
  Backpack Charm Pins row (Milestone 423: `.battle-peek-row.is-pins` /
  `.battle-peek-pins-text`, warm butter-gold `PINS` tag directly beneath `ODDS`,
  fed from pure zero-DOM `projectBattlePins` & `formatPeekPinsSummary` in
  `src/shell/battle-loadout.ts` via `src/shell/battle-view-model.ts`, rendering
  each pin as an indivisible `white-space: nowrap` `.battle-peek-pin-item` and
  strictly `hidden` whenever `0` pins are equipped; plus Milestone 463's
  optional active Keepsake Dream Blessings row (`.battle-peek-row.is-blessings` /
  `.battle-peek-blessings-text`, soft lavender-gold `BLESSINGS` tag directly
  beneath `PINS`, fed from pure zero-DOM `projectBattleBlessings` &
  `formatPeekBlessingsSummary` in `src/shell/battle-loadout.ts` via
  `src/shell/battle-view-model.ts`, `src/ui/battle-peek.ts`, `src/ui/battle-foes.ts`,
  and `src/ui/battle-loadout-strip.css`, surfacing Fae's active battle-impacting
  Dream Blessings — `Chime Resonance`, `Prismatic Calm`, `Quiet Footsteps`,
  `Pinecone Footing`, `Coastal Harmony` — as indivisible `.battle-peek-blessing-item`
  `✦ <Title>` tokens and strictly `hidden` whenever `0` battle blessings are owned
  so all 99/99 `ui-gallery` & legacy battle baselines stay 100.000% pixel-identical;
  paired with the live top-left
  `.battle-pins-strip` / `.battle-pin-pill` die-cut HUD strip in
  `src/ui/battle-loadout-strip.{ts,css}` & `src/ui/battle.ts`, `role="list"` /
  `role="listitem"`, up to 4 pins with colored left accent stripes, signature
  cached for zero 60fps churn, shifting cleanly below `.battle-actions-left` on
  desktop and tucking beside `.battle-energy` on `874×402` phone touch, and
  strictly `hidden` whenever `0` pins are equipped so all empty-build battle
  baselines remain 100% pixel-identical; plus Milestone 453's live Encore Ribbon
  `★ Great Streak` badge (`BattleLoadoutPin.badge` from `projectBattlePins(world, state, greatStreak)`
  in `src/shell/battle-loadout.ts`, wired via `src/shell/battle-view-model.ts`
  into `.battle-pin-pill.has-streak` + golden `.battle-pin-badge` reading
  `★ 1/2` in `src/ui/battle-loadout-strip.{ts,css}`, paired with
  `BattlePopupSnapshot.greatStreak` emitting `ENCORE SPARKLE! ✦` in
  `src/ui/battle-popups.ts` when a `greatStreak` cashes in for bonus Sparkle on
  a `great` grade); plus Milestone 449's Live Battle Sky
  Resonance tactical pill in `src/shell/battle-loadout.ts` (`BattleWeatherPillView`,
  `projectBattleWeather`), `src/shell/battle-view-model.ts`, `src/ui/battle-weather-pill.{ts,css}`,
  and `src/ui/battle.ts`, anchored right-aligned beneath `.battle-calm` / `.battle-foes`
  with `role="status"`, `aria-live="polite"`, `aria-atomic="true"`, zero-`<text>`
  `minigameWeatherIcon` SVG, sky label, and golden-mint `+2 <Feelings>` bonus pill
  for all 4 active outdoor skies (`sunshower`, `breeze-petals`, `snow-flurry`,
  `twilight-fireflies`), strictly `hidden` on `"clear"` skies and all indoor areas
  so all 99/99 `ui-gallery` and legacy battle baselines remain 100% pixel-identical;
  plus Milestone 521's Live Dream Encore Star-Challenge Battle HUD Pill in
  `src/shell/battle-loadout.ts` (`BattleEncoreChipView`, `BattleEncorePillView`,
  `projectBattleEncorePill`), `src/shell/battle-view-model.ts`,
  `src/ui/battle-encore-pill.{ts,css}`, and `src/ui/battle.ts`, showing the live
  Star Challenge Rank (`★☆☆` / `★★☆` / `★★★`, or `✦ Practice` for 0 modifiers),
  `ENCORE` eyebrow, active Star Challenge chips (`⚡ Brisk`, `✦ Surge`,
  `♥ Pure Heart` with exact rule descriptions in `title` and `aria-label`), warm
  gold `+Coins` reward chip, and radiant golden `🏆 Trophy` badge when `>= 1`
  modifier is active and that boss's Clubhouse Trophy is still unowned, strictly
  `null` / `hidden` outside active Encore fights and during `phase === "reward"`,
  suppressing the legacy `.encore-battle-banner` cleanly while shown, yielding via
  CSS `:has(...)` whenever `.battle-peek-card`, `.battle-cutin-ribbon`, or
  `.battle-phase2-banner` opens, and docking cleanly clear of `.battle-portraits`,
  `.battle-windup`, `.battle-calm`, `.battle-energy`, and stage sprites across
  `1280x720` and `874x402` phone touch; and Milestone 523's Battle Field Guide
  Peek (`I`) Live `ENCORE` Star-Challenges Row via `formatPeekEncoreSummary`
  (`src/shell/battle-loadout.ts`), optional `encoreNote` on `BattlePeekData` /
  `BattlePeekOptions` (`src/ui/battle-peek.ts`), `src/shell/battle-view-model.ts`,
  `.battle-peek-row.is-encore` (`ENCORE` + dot-joined nowrap `.battle-peek-encore-item`
  tokens for Star Rank / `✦ Practice`, active full modifier labels, `+N Coins`,
  and `🏆 New Trophy` in `src/ui/battle-peek-card.ts` & `src/ui/battle-encore-pill.css`),
  strictly hidden on all normal battles & `ui-gallery`),
  known feelings
  (revealed after calming once or carrying the lantern, else a gentle hint),
  discovered favourite treats (revealed only after calming once so undiscovered
  favourites are never spoiled), and a concise `<= 72`-char post-PR-#60
  seeded-RNG tactical tip (Milestone 312) tailored to Talk, wind-ups, or burst
  style (highlighting Feelings matching, Favourite Treats, Tangled/Distracted/Sleepy
  statuses, Charm Pins, Flute Friends, and `Together!` sparkle with zero legacy
  timing-mini-game button prompts) and adapted for Steam Deck / Gamepad via
  `adaptHintForInputMode` (`"confirm"` -> `"A"` on gamepad while keeping keyboard
  byte-identical). Pressing `Escape`,
  `X` (`KeyX`), touch `×`, or gamepad B (button 1)
  dismisses only the peek card (swallowing `cancel` and returning early from
  `tick` in `src/main.ts` so `stepBattle` never receives a leaked `cancel` press
  such as launching `Together!` or backing out of the treat tray, Milestone
  125), and leaving `command` phase or closing battle auto-hides it. Responsive
  layout keeps it clear of HUD meters, party medallions, commands, dialogue,
  sprites, and touch buttons at `1280x720`, `874x402`, and `667x375`. **Boss
  Portrait Medallion Header (Milestone 281 / Track E19AN):** `.battle-peek-head`
  prepends a `.battle-peek-avatar` slot (`hidden` by default) resolved via
  `encoreBossPortraitCast(peek.critterId, peek.critterId !== "hooded-kid" ||
  peek.calmedCount > 0)` so Wave-D mini-bosses and post-reveal Encore `milo`
  display a `38 px` (`32 px` compact) `"determined"` watercolor bust medallion
  (`.battle-peek-portrait`) while the first hooded finale encounter stays
  strictly §1.2-hidden and all non-human critters leave `.battle-peek-avatar`
  `hidden` and empty with zero layout shift.
- Battle staging, facing & proportions: Fae (`scale: 0.72`) and all fighting
  party members (`((content.scale ?? 0.5) / 0.5) * 0.72`; flute cameos match
  this `0.72` base scale) face right toward the critter using horizontally
  mirrored `idle_left` frames (`-scaleX`, positive `scaleY`). `battleLayout`
  places Fae at the front (`x = width * 0.27`, `baseline = height * 0.59`),
  all fighting party members lined up behind her (`x = fae.x - (index + 1) *
  68 * scale`, `y = fae.baseline`, keeping pets like Maddie at the end of the
  line), and the critter at `x = width * 0.5`, `baseline = height * 0.42 +
  (critterHeight * scale) / 2`. During `command` phase, the active turn actor
  steps `+16` logical units forward toward the critter with a floating golden
  and cream die-cut chevron (`battle:turn-indicator`, static under reduced
  motion, hidden outside `command` phase) above their head, and party
  medallions highlight `view.activeActor.id` directly.
- **Live Dynamic Cozy Weather on the Battle Stage** (Milestone 215,
  `src/render/battle-weather.ts`, `src/render/battle-stage-render.ts`,
  `src/render/battle-view.ts`, `src/dev/hook.ts`): carries active outdoor
  Dynamic Cozy Weather seamlessly onto the Battle Stage via a pure zero-Pixi,
  zero-DOM evaluator (`evaluateBattleWeather`, reading `weatherForArea` and
  `getCozyWeatherMode()`) rendered into a dedicated 32-sprite pooled
  `weatherLayer` (`label = "battle:weather"`) mounted inside `battleLayer`
  above the blurred backdrop, wash scrim, and lighting underlays and strictly
  below contact shadows, combatant sprites, indicators, VFX, and HUD. Sheltered
  indoor battle areas (`gym`, `arcade`, `school`, `cavern`, `lodge`,
  `art-room`, etc.) and `"clear"` skies always emit `0` particles (preserving
  0-pixel diffs on all battle baselines). Active outdoor weather renders
  tastefully behind combatants across the logical stage (`sunshower`: 14
  upper-sky 5-band pastel watercolor rainbow wash lobes across `x = 0.20..0.80`
  and `y = 0.14..0.28` + 14 delicate diagonal watercolor rain streaks = 28;
  `snow-flurry`: 18 drifting frost crystals; `breeze-petals`: 14 floating
  pastel petals; `twilight-fireflies`: 14 additive warm golden-lime lanterns
  across `y = 0.22..0.72`). Under Reduced Motion, every particle enforces
  `rotation: 0` and strict tick-invariant placement and alpha.
  `renderInfo().battle.weather` exposes read-only `{ kind, count }`.
- Commands: a two-column grid of sticker buttons on phones (one column from
  1000 px wide), right-aligned above confirm and cancel, clear of the HUD, the
  dialogue box, and the touch buttons. A compact `.battle-turn-header` badge at
  the top of `.battle-commands` (`FAE'S TURN`, `SUE'S TURN`, `MADDIE'S TURN`,
  `data-actor`, spanning both columns on phones, updating `aria-label` to
  `<Name>'s battle commands`) announces whose turn it is above that member's
  four actions (signature move, `Recover`, `Snack`, `Run`; three when
  `!critter.canRun`). Each button
  renders a zero-text inline-SVG storybook icon (`.battle-command-icon`,
  including a leaf-sparkle icon for `recover`), its
  label/detail column, and a feeling-match badge tucked cleanly inside its
  right edge (never clipping outside the button border). Commands matching a
  current feeling receive `.is-match` (warm golden-honey accent border and
  reduced-motion-guarded pulse). The selected command is lifted, green, and
  marked with a zero-text CSS leaf/pill accent (`::before`). Disabled commands
  are dashed and grey in explicit colours (never opacity), carry a detail line
  such as "resting", and never emit a choice.
- Timing ring: an SVG centred exactly on the CSS point the game passes (the
  critter or Fae on screen). The moving ring's radius is
  `radius * (1 - progress)` and the dashed target's is `radius * (1 - target)`.
  The grade sticker (GREAT! green, GOOD! teal, MISS cream) sits centred 6 px
  above the target circle.
- **Battle-Phase WCAG 4.1.3 / VoiceOver Live-Region Parity
  (`src/ui/{battle-checks,battle-checks-v2,battle-overlays,battle-foes}.ts`,
  Milestone 227 / Track E19P):** Dynamic battle check and phase callouts declare
  polite atomic live regions (`aria-live="polite"`, `aria-atomic="true"`) with
  zero CSS or layout changes: `.battle-grade`, `.battle-peekaboo-status`,
  `.battle-echo-phase`, `.battle-which-one-phase`, and `.battle-phase2-banner`
  pair `role="status"` with `aria-live="polite"` + `aria-atomic="true"`, while
  `.battle-check-hint` and `.battle-turn-header` declare `aria-live="polite"` +
  `aria-atomic="true"` so timing grades, check prompts, phase transitions,
  boss Phase-2 callouts, and per-member turn headers announce cleanly to desktop
  screen readers and iOS VoiceOver.
- Charge meter (Milestone 40): a cream sticker capsule with a warm-brown ink
  outline; the fill rises from the bottom as Sue winds up, over a teal good
  band and a green great band (the GOOD!/GREAT! colours) with a tick at the
  great band's foot. The grade sticker sits above the meter.
- Beat chain (Milestone 40): a dashed target circle with a cream rim and a
  soft paper fill (so it reads over whoever it sits on) and the beats in
  flight, small inline-SVG icons drawn in code: a pinecone with ink scale
  marks, a round pink bubble with a shine (like the frog's own), a butter-gold
  five-point star with cream sparkle highlights (Together!), or a puff of
  dust. A hit pops (a quick grow and fade); a miss drops away grey. The grade
  sticker sits above the target. A chain with another look redraws its
  icons, and beats past a shorter chain's count are hidden.
- Catch (Milestone 41): small ink dots mark the three lanes, and the catch
  is the beat chain's sticker target, sliding between them. Toys are crops of
  the toy atlas in flight along their lanes; a caught toy pops into the
  catch (a quick grow and fade), a missed one sails on past Fae and fades.
  The grade sticker sits above the catch.
- Lean (Milestone 48): a sticker track, green in its middle half and coral
  in its outer tenths where Fae tips over, with a butter-yellow star riding
  on it at her balance (-1 at the left end, 1 at the right). A dot per puff
  sits over the track: teal and larger while it blows, green once held, grey
  once lost. While a puff blows, swooshes (ink streaks on a cream rim, curled
  at the end nearest Fae, at the ring's stroke weight) drift in at her and
  fade, each three times over a puff: three rows, all four when the puff's
  force is at least half her lean. The grade sticker hangs over her head,
  just under the track, since above it would meet the HUD on a phone. All of
  it is drawn in code; nothing is generated.
- Trace (Milestone 55): a square authored in 0..1000 coordinates sits in the
  open ground between Fae and the critter, clear of the HUD, menu, message box,
  and touch buttons. The purple marker scribble is a thick wobbly path with
  dotted checkpoints, a pastel painted trail, a brush tip, and a drying ring.
  The next checkpoint pulses, hits fill teal, and misses remain empty/grey, so
  colour is never the only cue. A finger maps to the square while held; its
  pointer is separate from the movement stick. The square is centred and sized
  by `battleCheckGeometry` for desktop and notched phone safe areas.
  Ms. Rowan's Trace paths are `flower`, `spiral`, and `rainbow`; her big paths
  are `big-flower` and `big-rainbow`. They use the kid's tuning:
  `brushSpeed` 20, `reachRadius` 105, and `dryTicks` 180. The flower reads as
  a four-petal flower or a star.
- Echo Chimes (Milestone 85): a handcrafted cream die-cut board on the open
  right stage (`x = min(width - (width >= 1000 ? 164 : 206), max(critter.x +
  critter.height * 0.56 + 132, round(width * 0.77)))`, `y = max(width >= 1000 ?
  214 : 166, round(critterCentre.y))`, keeping Fae and the critter completely
  unobstructed while commands hide), showing note progress dots (`is-demo`,
  pulsing `is-current`, teal `✓` hit, grey `×` miss), a phase pill
  (`LISTEN...` / `YOUR TURN!`), a thin input timer strip, and four
  clickable/tappable directional pastel chime stickers (`>= 44 px` touch
  targets, `>= 7:1` ink contrast) in a diamond layout (Up Red `#f4a6a0`, Right
  Yellow `#f7df85`, Down Green `#a8d99c`, Left Blue `#9ecaf2`). Tapping or
  clicking any chime fires a directional tap via `touch.tapArrow(...)`,
  matching keyboard arrows and gamepad directions. Live choreography bounces
  the critter on each demo note and Fae on each echoed note.
- Battle stage VFX choreography (Milestones 155 & 198, `src/render/battle-vfx.ts`,
  `src/render/battle-vfx-stage.ts`, `src/render/battle-vfx-checks-v2.ts`,
  `src/render/battle-choreography.ts`, `src/render/battle-view.ts` with
  `BATTLE_VFX_POOL_SIZE = 80` and `"mistWisp"` in `BattleVfxTexture`): nine
  reduced-motion-aware stage VFX emitters (all holding `rotation: 0` and steady
  positions across ticks when `reducedMotion` is enabled) join Snack Theater
  (Milestone 135) and Talk Theater (Milestone 136) to complete 11-of-11 battle
  check stage choreography with zero `src/core` changes:
  - Rainbow Lasso Arc (`LASSO_ARC_DURATION = 32`, `RAINBOW_LASSO_COLORS`,
    `isLassoActionActive`, `emitRainbowLassoVfx`): during live Rainbow Lasso
    command lines (`phaseTicks < 32`), Fae leans forward while a 7-color pastel
    rainbow arc (`alpha <= 0.96`) whips across `anchor: "between"` into a double
    shimmering critter loop with orbiting sparkles, plus 4 golden Steady Snag
    glints (`lassoSteady === true`) or 4 sky-blue wind-up bubble-pop puffs &
    sparkles.
  - Synesthetic Echo Chimes (`EchoColor`, `EchoChimeMotion`,
    `ECHO_CHIME_COLORS`, `echoNoteColor`, `emitEchoChimeVfx`): maps each
    `EchoNote` (`0..3`) to `red`/`yellow`/`green`/`blue`, emitting a
    color-matched glow, ripple ring, and 4 rising sparkles over the critter on
    demo notes or arcing from Fae on echoed notes, paired with gentle musical
    sway (held neutral under `reducedMotion`).
  - Wind-Gust Lean (`LEAN_WIND_TINTS` `[0x7ac7ea, 0x82d8be]`,
    `emitLeanWindVfx`): strictly while a Lean gust is `blowing`, emits 6 crisp
    sky-blue/seafoam-mint horizontal `mistWisp` ribbons and 3 wind sparkles
    streaming right-to-left across `anchor: "between"` (`t = 0.66 -> 0.16`,
    strictly clear of both sprites; held steady in `0.22..0.66` under
    `reducedMotion`).
  - Starry Owl Peekaboo Freeze (`PEEKABOO_WARNING_TINT`,
    `PEEKABOO_WATCH_TINTS`, `PEEKABOO_DUST_TINT`, `emitPeekabooVfx`): emits an
    amber-gold alert halo + 3 sparkles above the critter during `"warning"`, a
    luminous moonbeam watch ring + lavender-blue gaze glow + 4 starlight flecks
    during `"watching"`, and 2 subtle tiptoe dust `puff`s behind Fae during
    `"safe"` when `progress > 0` (all held steady under `reducedMotion`).
  - Shape Trace Watercolor Brush Choreography (`TRACE_BRUSH_COLORS`,
    `TraceBrushMotion`, `emitTraceBrushVfx`): emits 0 particles and neutral sway
    before tracing starts (`progress <= 0 && !drawing`); once actively painting,
    blooms 1 pastel `softGlow` + 2–6 pastel `sparkle` particles (scaling with
    progress) beside Fae's right hand (`anchor: "fae"`, `offsetX: 24..64`,
    `offsetY: -56..-10`, strictly clear of Fae's face and the Trace canvas) with
    gentle painting sway (`faeOffsetX`, `faeOffsetY`, `faeRotation`), holding
    zero sway and zero particle rotation across ticks under `reducedMotion`.
  - Soothed Victory Confetti (`SOOTHED_CONFETTI_COLORS`,
    `emitSoothedConfettiVfx`): strictly during `phase === "soothed"`, frames the
    critter outside `|offsetX| >= 90` with a warm golden halo and 10 pastel
    petals & sparkles (5 petals + 5 sparkles), leaving `phase === "reward"` (8
    Relief Bloom petals) untouched.
  - Battle `Recover` Hit-Stop Guard (Milestone 173): skips the critter result
    recoil/hit-stop/heart-burst block whenever `isRecoverTheater(battle)` holds
    (so prior-turn `"great"` / `answered` state never triggers `hitStop`,
    `stageShake`, critter recoil, or critter heart bursts during `Recover`),
    paired with bespoke `"battle-recover"` audio & `"light"` haptic feedback.
  - Cup Shuffle Stage VFX (`WHICH_ONE_VFX_COLORS`, `WhichOneMotion`,
    `emitWhichOneVfx`, Milestone 198): emits a warm golden carnival `softGlow` +
    3 pastel wonder `sparkle`s over the critter with mischievous bounce during
    `"show"`, 3 swirling lilac-and-peach `mistWisp` sleight-of-hand ribbons +
    4 twinkling carnival `sparkle`s across the open corridor above the cups with
    focused Fae lean (`faeOffsetX: 6`) during `"shuffle"`, and a crisp
    mint-gold anticipation `energyRing` + 3 orbiting focus `sparkle`s framing
    Fae during `"pick"` (strict `rotation: 0`, zero sway/bounce, and
    tick-invariant placement under `reducedMotion`).
  - Arcade Ticket Whack Stage VFX (`WHACK_VFX_COLORS`, `WhackMotion`,
    `emitWhackVfx`, Milestone 198): emits a coral-gold carnival hit `sparkle`
    starburst (4 sparkles + warm `softGlow` pop on `anchor: "between"`) with
    joyful Fae swing lean on `lastSwing.hit === true`, a soft lavender `puff`
    whiff on `lastSwing.hit === false`, and 2–4 pastel arcade ticket `sparkle`
    motes scaling with hit count flanking the corridor (strict `rotation: 0` and
    zero bounce under `reducedMotion`).
  - Spin & Snag Lasso Stage VFX (`SPIN_SNAG_COLORS`, `SpinSnagMotion`,
    `emitSpinSnagVfx`, Milestone 198): emits an orbiting 7-color pastel Rainbow
    Lasso loop (`RAINBOW_LASSO_COLORS`, 7 `sparkle` beads) + golden `energyRing`
    halo spinning above Fae (speed & glow scaling with `turns / spinsNeeded`)
    with playful twirl sway during `"spin"`, transitioning into a sweeping
    7-color pastel rainbow rope Bézier arc across `anchor: "between"` beneath
    the snag dial + crisp golden snag `energyRing` and warm `softGlow` framing
    the target critter during `"snag"` (strict `rotation: 0`, zero sway, and
    calm steady lasso halo/arc under `reducedMotion`).
  - Cozy Battle Statuses & First-Strike Entrance Stage VFX
    (`src/render/battle-vfx-statuses.ts`, re-exported through
    `src/render/battle-vfx.ts` and `src/render/battle-choreography.ts`,
    Milestone 249): pure zero-Pixi/zero-DOM palettes (`STATUS_VFX_TINTS`,
    `FIRST_STRIKE_VFX_TINTS`) and emitters called in
    `computeBattleChoreography`:
    - `emitBattleStatusVfx` skips `"soothed"`, `"reward"`, `"rest"`, and `"run"`
      (and emits 0 particles when `battle.statuses` is empty) while rendering
      all 5 active statuses on their exact combatant anchor without obstructing
      faces: `sleepy` (`critter`: periwinkle-lavender `softGlow` + 3 rising
      dreamy `sparkle`s at `offsetY` `-58..-108`), `tangled` (`critter`: 2
      criss-crossing coral-peach & mint `mistWisp` ribbons + 2 knot `sparkle`s
      at `offsetY` `4..22`), `bubbled` (`fae`: soft aqua `softGlow` + 3
      iridescent soap-bubble `energyRing`s flanking `|offsetX| 26..46`,
      `offsetY -68..-16`), `giddy` (`fae`: 3 sunlit-gold & rose-pink orbiting
      `heart`/`sparkle` celebration motes flanking `|offsetX| 32..52`,
      `offsetY -88..-28`), and `distracted` (`critter`: warm-amber `softGlow` +
      3 orbiting golden firefly `sparkle`s at `offsetY -72..-96`), all enforcing
      `rotation: 0` and tick-invariant placement/alphas under `reducedMotion`.
    - `emitFirstStrikeVfx` fires strictly during `phase === "intro"` when
      `battle.firstStrike` is set and `phaseTicks < 36`, emitting an expanding
      tool-tinted (`lantern` amber-gold, `lasso` pastel rainbow, `flute`
      lavender-mint) starburst `energyRing` + 6 radiating `sparkle`s on
      `anchor: "critter"` fading smoothly over ticks `26..35` (or a calm static
      zero-rotation halo + 4 sparkles for `phaseTicks < 28` under
      `reducedMotion`).
    - `emitAmbushVfx` (`AMBUSH_VFX_TINTS`, re-exported through
      `src/render/battle-vfx.ts` and `src/render/battle-choreography.ts`) mirrors
      `emitFirstStrikeVfx` during `phase === "intro"` (`phaseTicks < 36`, or
      static halo + 4 sparkles for `phaseTicks < 28` under `reducedMotion`) when
      `battle.ambush` is set: warm gold/mint on `anchor: "critter"` for
      `"player"` sneak, warm coral/magenta on `anchor: "fae"` for `"enemy"`
      ambush.
    - `emitBattleMissVfx` (`MISS_VFX_TINTS`, Milestone 307, re-exported through
      `src/render/battle-vfx.ts` and `src/render/battle-choreography.ts`) fires
      strictly when `battle.lastGrade === "miss"` and `battle.phaseTicks < 24`
      during `"result"` (3 curling lilac-cream `mistWisp` whiff puffs drifting
      past `anchor: "critter"` across `offsetX -24..+32`, `offsetY -68..-22`) or
      `"burstResult"` (a sunlit aqua-mint expanding `energyRing` + 3 flanking
      `sparkle` glints around `anchor: "fae"` at `|offsetX| 28..46`,
      `offsetY -72..-24`), fading smoothly over ticks `16..23`, emitting zero
      particles on all non-miss frames, and enforcing `rotation: 0` with
      tick-invariant placement under `reducedMotion`.
    - **Bespoke 18-Boss Phase-2 Battle Stage Watercolor Aura Choreography**
      (`src/render/battle-vfx-boss-phase2.ts`, hooked in
      `src/render/battle-choreography.ts`, Milestone 414): pure zero-Pixi/zero-DOM
      `bossPhase2AuraStyle(bossId)` classifies all 18 bosses in
      `BOSS_PHASE2_PROFILES` across 6 signature aura styles (`"starlight"` for
      `dream-stag`/`quartz-guardian`/`moon-owl`, `"tidal"` for
      `lifeguard`/`harbor-master`/`glass-sculptor`/`gull`, `"blizzard"` for
      `lodge-keeper`/`ski-captain`, `"fiesta"` for
      `arcade-keeper`/`taco-chef`/`gym-pup`/`coach`, `"studio"` for
      `art-teacher`/`principal`/`custodian`/`mill-keeper`, and `"mystery"` for
      `hooded-kid`, defaulting to `"starlight"`). `emitBossPhase2AuraVfx` no-ops
      outside active Boss Phase 2 (emitting `0` particles in Phase 1, non-boss
      encounters, and `"soothed"`/`"reward"`/`"rest"`/`"run"` phases) and emits
      `6–7` watercolor particles around `anchor: "critter"` tinted from
      `view.bossPhase2` (`waveATint`, `waveBTint`, `spotlightTint`) — crown
      `softGlow`, stage-floor `energyRing` halo or twin `mistWisp` ribbons, and
      outer-perimeter `sparkle` shards keeping the boss's face unobstructed —
      with strict `rotation: 0` and tick-invariant coordinates under
      `reducedMotion`.
    - **Lucky Dodge, Counter-Bell Riposte & Treat-Saver Battle Stage Watercolor VFX**
      (`src/render/battle-vfx-defense.ts`, hooked in
      `src/render/battle-choreography.ts`, Milestone 434): pure zero-Pixi/zero-DOM
      `classifyDefenseVfx` & `emitBattleDefenseVfx` (`BattleDefenseVfxKind`,
      `DEFENSE_VFX_TINTS`) fire strictly during `phaseTicks` in `[0, 28)` and fade
      cleanly over ticks `20..27` while emitting `0` particles on normal turns and
      non-trigger states: `"lucky-dodge"` on `burstResult` + `lastGrade === "great"`
      emits a mint-aqua `softGlow`, expanding shield `energyRing`, and 5 ascending
      perimeter `sparkle`s on `anchor: "fae"`; `"counter-bell"` when `/Counter Bell/i`
      matches `battle.message` on `burstResult` + `"great"` adds a golden `softGlow`,
      dual expanding golden `energyRing`s, and 5 perimeter chime `sparkle`s on
      `anchor: "critter"`; and `"treat-saver"` when `/Treat Saver/i` matches
      `battle.message` on `result` emits a lucky-clover `softGlow`, 4 floating
      golden-mint `sparkle`s, and 1 celebratory pastel `heart` cleanly above Fae's
      crown on `anchor: "fae"`; and `"revive"` (Milestone 481) when
      `/Clover Wake-Up Tea/i` matches `battle.message` on `result` (coexisting
      cleanly with `"treat-saver"`) emits an emerald `softGlow`, dual rising
      concentric emerald/gold `energyRing`s, 4 ascending clover-gold `sparkle`s,
      and 2 celebratory pastel `heart`s tinted from `DEFENSE_VFX_TINTS.revive`
      on `anchor: "fae"`, all enforcing strict `rotation: 0` and static
      framing coordinates under `reducedMotion`.
- The kid's reveal plays `milo_calm`, clears `forest_fizzy` through `on_calm`,
  and leaves Milo calm under the tree. The sticker catalogue has 24 slots,
  including Milo, Cozy Bat, Gem Mole, Starry Owl, and Chef Mateo. The front-view NPC art is no longer
  loaded by the runtime. Its raw source and recipe remain in `art/source/` and
  `art/recipes/` for provenance.
- Feelings (Milestone 42): a thought cloud (a cream sticker) floats in the
  open ground between Fae's party and the critter (`battleFeelingAnchor`:
  centred between 0.45 x Fae's height past her and the critter's aura edge,
  0.62 x its height before it; its top 0.4 x Fae's height above the
  critter's head, but never higher than 96 px below the safe top, clear of
  the HUD). It shows this turn's feeling, big, with its label, and a trail of
  thought dots down toward the critter: the next turn's feeling in the
  middle dot and, once the lantern has peeked, the one after in the smallest,
  glowing lavender like the lantern. It shows in the menu and over the
  result, where a heart pops if the choice answered it; it steps aside for
  checks. The command that answers this turn's feeling wears the feeling as
  a small round badge on its top-right corner. The icons are drawn in code
  (`src/ui/icons.ts`, shared with the journal's coin and cookie): zoomy a
  lightning bolt, curious a question mark, bored a flat little face, grumpy
  a storm cloud, hungry a cookie.
- Wind-ups (Milestone 50): in the menu and over its result, where the cloud
  would float (the same anchor, kept below the HUD), a row of round bubbles
  (64 px; 52 px at 720 px wide and under, so the row keeps to about the
  cloud's width on an iPhone SE): cream-rimmed stickers tinted sky blue with
  a shine, every other one a little lower, each with a feeling's icon and
  label. A popped one bursts (a quick swell and fade) into a faint dashed
  ring. The critter swells from its feet, 6% a wind-up turn (`puff`),
  breathing a little as it puffs, aura and all, and is its own size again as
  it lets go or fizzles.
- Hint: a cream sticker label with the check's hint (section 8), shown only
  while the view carries one.
- Marks (Milestone 51): over a chaos recurring critter that has Fae in its
  sight, a small round sticker (28 px, cream rim, ink outline) hangs 6
  units over its head: "?" in cream until it notices her, then "!" in
  butter yellow, popping in, for `alertTicks`. Only while she walks free:
  none in a battle, a talk, the arcade, the journal, or a door's fade. They
  sit under every other sticker.
- Reward card: a centred die-cut card with the title, one atlas frame cropped
  by CSS to 150 px wide, and the name. Stacked drop-shadows give the image a
  white rim and an ink outline that follow the critter's silhouette. Asset
  URLs are document-relative so they work on iOS.
- Reward messages include the coin and XP payout. Level-up notices queue in
  order (one per confirm), name the member and new level with only positive
  stat gains (`levelUpLine` omits `+0` deltas), and play the level-up cue.
  `levelUpNoticeMember` in `src/shell/battle-view-model.ts` (Milestone 293 /
  Track E19AT) identifies the leveling party member (`Fae`, `Maddie`, `Sue`,
  `Jordan`, or any named `world.party` companion) from `levelUpLine` notices so
  `buildDialogueView` attaches their beaming `"happy"` watercolor bust portrait
  medallion (`speakerPortrait(member, "happy")`) and warm speaker accent while
  keeping `speaker: null` (with `src/ui/sticker.ts` showing `.sticker-portrait`
  whenever `view.portrait` is non-null and leaving speakerless narration/prompts
  portrait-free). The
  critter plate shows `Lv N`, the journal shows each member's XP bar and stats,
  and the battle leaves cap at 10 with a `current/max` count above ten.
- `data-battle="open"` on the root hides `.touch-stick`, `.touch-buttons`
  (`.touch-confirm`, `.touch-cancel`, and overworld tools), and `.touch-menu`
  (the overworld Journal button), leaving only `.touch-reach`/`.touch-lean`
  check arrows when a catch or lean check is in play. On touch/iPad
  (`data-touch="on"`), battle UI is direct-touch: `.battle-command[aria-selected="true"]`,
  `.battle-treat-item[aria-selected="true"]`, and battle talk
  `.sticker-choice[aria-selected="true"]` drop the green keyboard-cursor
  pre-selection highlight (keeping `aria-selected` for accessibility/keyboard
  parity, preserving `.is-match` golden feeling-match and `.is-combo` highlights,
  hiding `.sticker-subtitle` while commands are shown, and providing `:active`
  press feedback); a single tap runs any enabled command immediately.
  `.battle-commands` and `.battle-treat-tray` anchor at
  `bottom: calc(20px + var(--safe-bottom))` on touch (reclaiming the space
  above the hidden touch buttons, and allowing `.battle-treat-list` to use the
  full compact height on `@media (max-height: 500px)`). The shell syncs
  `data-battle-commands="open"` from `commandMenuView.visible` so right-side
  dialogue width (`300px`) is reserved only while commands or treats are shown;
  during `intro`, `result`, `burst`, `soothed`, `reward`, `run`, and `talk`,
  `--touch-reserve-right` drops to `0px` on touch and `.sticker-dialogue` uses
  the full width. The shared full-screen transparent `.dialogue-advance-tap`
  (`z-index: 8`, beneath `.battle-check-tap`, touch controls, battle HUD,
  stickers, commands, peek cards, rewards, and modals) allows tapping any
  non-action-target area on screen to reveal or advance text whenever dialogue
  is advanceable (in battle as well as overworld, cutscenes, arcade results, and
  level-up notices), and interactive battle surfaces use
  `touch-action: manipulation` for instant iOS WKWebView taps.
  While a catch or a lean is in play the shell sets `data-check` to its
  kind, and two arrow stickers (the cancel button's size) stand where the
  stick would: a catch's up above down, held, point the catch high or low;
  a lean's back beside forward (left and right) lean Fae, as the stick or
  arrows would. Let go, the catch returns to the middle and the lean stops;
  lifting one arrow never lets go of the other if a second finger holds it.
  Outside a catch, a lean, or a round of Boop-a-Mole the shell lets go of
  them, so one held as the check ends never walks Fae on. A round of
  Boop-a-Mole takes taps on its holes instead (spec 8.2): the outer four hold
  their arrow and the middle the confirm button while pressed, and, like a
  tapped button, a tapped arrow counts for the next frame however quickly it
  lifts. Every battle text pair measures at least
  4.5:1 contrast in the gallery tests.
- `content/fixtures/plaza-party.json` is the two-member visual and battle
  fixture: plaza fountain spawn, seed 1, party `["maddie", "sue"]`.
- The Pixi battle scene dims the loaded area painting and presents the critter,
  Fae (at scale `0.58`), the party (each at `((scale ?? 0.5) / 0.5) * 0.58` so
  classmates match Fae's crown height), and aura in a fixed logical
  composition. It is render-only. Inside the central 70% of the viewport (leaving
  all four painted corners bright and textured), `battleLayer` draws a sunlit
  butter-cream ground stage oval framing the combatants' shared baseline and two
  slowly drifting sinusoidal watercolour mood washes (`battleMoodWaveA`,
  `battleMoodWaveB`) tinted dynamically by `battleStageMood` (`"calm-normal"`,
  `"windup"`, `"together-ready"`, `"together-active"`, `"soothed"`).
  `computeBattleChoreography` (`src/render/battle-choreography.ts`, paired with
  pure theater VFX helpers in `src/render/battle-theater.ts`,
  `src/render/battle-vfx.ts`, and `src/render/battle-vfx-stage.ts`, Milestones
  73, 82, 135, 136, 137, 155, 172, and 173) drives deterministic Paper Mario / EarthBound combat poses,
  `stageMood`, `hitStop`, and pooled `battleVfxLayer` particles (`sparkle`,
  `heart`, `energyRing`, `puff`, `petal`, `softGlow`, `mistWisp`, pool size 80): staggered breathing,
  highlighted actor step-forward on command selection, Heart-to-Heart `Talk`
  climax choreography classified by `isTalkTheater` (Fae's warm empathetic lean
  forward `offsetX: 6`, Milo/critter's calm lowered listening posture wrapped in
  a warm amber-cream `softGlow` `0xffebb8` at `alpha: 0.24..0.34`, 4 pastel
  hearts `0xffb7cf`/`0xffe599`/`0xc5e8d5`/`0xd8c4ff` and 3 warm golden sparkles
  `0xfff0b2` drifting gently along `"between"` `t: 0.22..0.82`, plus 3 extra
  soft rising golden sparkles around Milo during graded Talk replies when
  `battle.talk.grade !== null`, holding steady with `rotation: 0` and zero
  oscillation under `reducedMotion`), Soothe hops with luminous
  aqua energy ripples, Maddie pounce arcs, Sue charge lean-back proportional to
  `fill` and pastel cast arcs, Jordan beat-synced juggle tosses, three-tier
  Snack & Specialty Treat sharing theater classified by `classifySnackTheater`
  (`"snack"`: Fae refreshed bob + warm `softGlow` + 5 rising sunlit green-gold
  restorative sparkles `0x9be38a`/`0xffe58a`; `"treat"`: Fae toss lean +
  critter happy munch bounce + 4 arcing pastel hearts/sparkles along
  `"between"`; `"favourite"` / Golden Sunberry: Fae toss lean + bigger critter
  munch bounce + 7 golden/rainbow arcing hearts & sparkles + golden critter
  `softGlow` + 6-heart / 6-sparkle `radialBurst`, collapsing to steady non-
  bouncing glow/hearts when `reducedMotion` is enabled), per-member `Recover`
  theater classified by `isRecoverTheater` & applied by `applyRecoverTheater`
  (Milestone 172: cozy inhale-exhale bob `offsetY: -7 * arc` with subtle
  squash/stretch on the active recovering character only, a warm clover-meadow
  `softGlow` `0x9be38a`, and 6 rising clover-green & golden-leaf restorative
  sparkles `0x9be38a`/`0xc5f0b8`/`0xffe58a` anchored on `"fae"` or `"party"`
  with `actorId`, collapsing to zero bob and steady upright glow/sparkles under
  `reducedMotion`), live Lean balance
  tilting, live Catch lane posing with
  caught-toy sparkles, critter burst crouch-and-lunge, 3-tick render-only
  impact hit-stop (`phaseTicks < 4` on `great` / `answered` / `together`
  results: critter squash-stretch, golden starburst flash, and damped `±3.5 px`
  directional stage shake), `great`/`good`/`miss` reactions and rainbow bursts,
  on-field `Together!` ready eager bounce and curving golden sparkle tether,
  synchronized team wave-hop, rotating/breathing 12-ray watercolor
  `battleSunburst` behind the party over a deepened `0x201042` (`0.54`) twilight
  stage wash, and a 6-heart pastel rainbow + golden ring/sparkle cascade during
  `Together!` activation, damped Fae recoil with warm blush flash and gentle 3 px stage
  shake on spent energy, wind-up micro-tremble and fizzle wide squash-deflate,
  expanding aura dissolve with celebratory hearts, sparkles, and 8 gently rising
  pastel watercolour Relief Bloom petals on `soothed`/`reward`, and a ~45-tick
  on-stage hopping cameo with aqua/gold sparkles from resident flute-friend
  atlases when Fae plays her flute in battle. The shell logs `[cloverhollow]
  battle` with phase and message changes, and `renderInfo()` exposes the phase,
  the check's geometry, and critter frame.
- **Multi-Critter Formations, Multi-Phase Boss AI, Dual-Friend Synergy Combos &
  v2 Battle Checks (Elevation Track E7, Art Wave B3, Milestone 196; Save `v10`
  unchanged, single-foe battles 100% hash-identical):**
  - **Multi-Critter Formations (`src/core/battle-formations.ts`,
    `src/render/battle-formation-render.ts`, `src/render/battle-layout.ts`,
    `src/render/battle-stage-render.ts`, `src/ui/battle-foes.ts`):** supports
    1 to 3 foes on stage via optional `Battle.foes`, `targetIndex`,
    `formationId`, and `signatureBurst` (all omitted on single-foe battles so
    existing single-foe state hashes, PRNG draws, and layouts remain
    bit-identical). Includes 8 authored formations across biomes (`bay-pair`
    Zoomie Pup + Snappy Crab, `woods-pair` Sneaky Raccoon + Zippy Squirrel with
    `which-one`, `pass-pair` Slippy Penguin + Snowball Hamster, `cavern-pair`
    Duzzy Bat + Glimmer Mole, 3-foe trios `bay-trio`, `woods-trio`, `pass-trio`,
    and `arcade-encore` Fizzy Mr. Pip + Zoomie Pup with `whack`), triggered on
    repeat biome visits once Fae has `>= 2` battle companions and has calmed
    each species once, or via configured `Fixture.battleFormation`
    (`bay-duo`, `woods-duo`, `arcade-encore`) / `startFormationBattle`.
    `areaEntityAtlases` preloads formation partner atlases for those biomes.
    During `command` phase with `>= 2` active foes, Left/Right edges, `Tab` /
    `Shift+Tab` (`src/shell/input-shortcuts.ts`), or clicking a `.battle-foe-plate`
    (`ActionFrame.target` via `TouchInput.tapTarget`) switches `targetIndex`,
    moving both the coral-gold `battle:target-indicator` chevron over the
    targeted foe and the golden `▶` `.battle-foe-target-badge` pill on the
    active `.battle-foe-plate` alongside a live tabular-nums `.battle-foe-pct`
    remaining fizz `%` readout and zero-churn `formatFoePlateTooltip` hover
    tooltips (`src/ui/battle-foes.ts`, `src/ui/battle-foes-polish.css`,
    Milestone 547). Skills differentiate cleanly by
    `commandTargetScope`: `soothe` and `play` are single-target; Sue's `cast`
    splashes adjacent active foes (`|i - target| === 1`, 50% calm); Jordan's
    `juggle` ricochets across additional active foes (`65%` / `40%` on `great`,
    `45%` on `good`); and Fae's Flute Chorus calms all active foes gently.
    Individually soothed foes switch to `calm_idle_01` with zero aura while
    remaining foes fight on; clearing all foes pays combined coins, XP,
    stickers, and species calms.
  - **Telegraphed Enemy Intent & 50% Calm Boss Phase-2 AI
    (`src/core/boss-ai.ts`, `src/ui/battle-foes.ts`,
    `src/ui/battle-phase2-banner.{ts,css}`,
    `src/render/battle-stage-render.ts`, `src/render/battle-vfx-boss-phase2.ts`,
    `src/ui/battle-popups.ts`):**
    `resolveEnemyIntent` projects die-cut intent stickers (`Puffing Up`,
    `Calling Cheer`, `Swirling Scribbles`, `Sharing Fizz`) with Art Wave B3
    emblems (`intent-puffing`, `intent-cheer`, `intent-scribbles`,
    `intent-fizz`) onto every multi-foe plate and onto single-foe mini-boss
    plates during Phase 2. Every mini-boss across all 18 entries in
    `BOSS_PHASE2_PROFILES` (`gull`, `arcade-keeper`, `gym-pup` / `coach`,
    `art-teacher`, `lodge-keeper`, `lifeguard`, `principal`, `taco-chef`,
    `hooded-kid`, `moon-owl`, `dream-stag`, `custodian`, `mill-keeper`,
    `quartz-guardian`, `ski-captain`, `harbor-master`, `glass-sculptor`) shifts
    into **Phase 2** deterministically at `>= 50%` Calm (outside Talk/end
    phases), applying per-boss custom watercolor stage mood lighting tints,
    emitting its bespoke 6-style Phase-2 watercolor aura via
    `emitBossPhase2AuraVfx` (Milestone 414), rendering the die-cut
    `.battle-phase2-banner` crest and signature line (`createPhase2Banner` in
    `src/ui/battle-phase2-banner.ts`, re-exported identically `===` from
    `src/ui/battle-foes.ts`, framing portrait-backed bosses with a cached
    `34 px` / `26 px` phone circular `"determined"` watercolor medallion via
    `encoreBossPortraitCast(view.bossId, false)` while keeping non-portrait
    critters and pre-reveal `"hooded-kid"` portrait-free for strict §1.2
    secrecy), firing a `PHASE 2! ⚡` (`.battle-popup-peek`) popup on transition
    (Milestone 200 / Track E19B), and tightening burst check rhythm via
    `upgradeBossPhase2Check` (while keeping PRNG draws and legacy single-foe
    replay timings intact).
  - **Dual-Friend Synergy Combos (`src/core/combos.ts`,
    `src/render/battle-vfx-combos.ts`, `src/render/battle-vfx-stage.ts`,
    `src/ui/battle-overlays.ts`):** when `sparkle >= 2` (or `3` for full party)
    outside Talk mode, matching party combos involving the active turn actor
    unlock inside `.battle-commands` (appended after `run`, spanning full width
    on `< 1000 px` phone grids — which tighten to `gap: 5 px`, `min-height:
    40 px`, and `bottom: calc(112px + var(--safe-bottom))` at `<= 500 px` height
    so the 3-row stack + turn header stays clear of the top-right critter meter
    — styled with golden ribbon borders, `★2`/`★3`
    star cost badges, and Art Wave B3 combo emblems):
    - *Fae + Maddie: Yarn-Ball Lullaby* (`combo:yarn-ball-lullaby`, `2` stars,
      ring check, single-target calm + `+1` leaf + `+1` `burstSoften` + pops 1
      wind-up bubble).
    - *Fae + Sue: Bubblegum Lasso Spin* (`combo:bubblegum-lasso-spin`, `2`
      stars, `spin-snag` check, multi-foe splash calm + `+4` coins on `great` +
      pops 1 wind-up bubble).
    - *Sue + Jordan: Rainbow Splash-Juggle* (`combo:rainbow-splash-juggle`, `2`
      stars, 5-beat star chain, high formation calm + pops 2 wind-up bubbles).
    - *Full Party: Cloverhollow Harmony* (`combo:cloverhollow-harmony`, `3`
      stars, 4-beat grand finale star chain, full-formation burst + `+1` leaf +
      pops all wind-up bubbles + `together-active` twilight sunburst).
    Each combo has a Pixi-free partner choreography & VFX emitter in
    `src/render/battle-vfx-combos.ts` (re-exported through
    `src/render/battle-vfx-stage.ts`, `src/render/battle-vfx.ts`, and
    `src/render/battle-choreography.ts`) with full `reducedMotion` parity.
  - **Battle Painted Watercolor Portrait Cut-In Callout Ribbon (Milestones 428,
    453 & 481 — `src/shell/battle-cutin.ts`, `src/ui/battle-cutin-ribbon.{ts,css}`,
    `src/shell/battle-view-model.ts`, `src/ui/battle.ts`):** whenever Fae & her
    friends execute any of the 4 Friendship Synergy Combos (`combo:yarn-ball-lullaby`
    -> `dual-combo` `★ DUAL COMBO`, `combo:bubblegum-lasso-spin` -> `dual-combo`,
    `combo:rainbow-splash-juggle` -> `dual-combo`, `combo:cloverhollow-harmony` ->
    `harmony-combo` `✦ QUAD HARMONY`) or any of the 4 Lv 9–12 Tier-3 Signature
    Ultimates (`skill:prism-lullaby`, `skill:sunbeam-nap`, `skill:bubble-reef-chorus`,
    `skill:trailblazer-campfire` -> `tier3-ultimate` `★ TIER-3 ULTIMATE`) during
    Fae-side `"check"` or `"result"` phases, whenever a party member is revived
    with Clover Wake-Up Tea during `phase === "result"` (`/Clover Wake-Up Tea/i`
    -> `revive:wake-up-tea`, `kind: "revive"`, `☕ WAKE-UP REVIVAL!`,
    `"Clover Wake-Up Tea!"`, `"Back in the fight!"`, Fae's `"happy"` medallion,
    `accentHex: "#4f9e66"`, emerald-mint `#6ec485` border & mint-cream-to-gold
    gradient wash, Milestone 481), OR whenever a battle opens in
    `phase === "intro"` with an Explorer-Tool First-Strike (`firstStrike`:
    `"lasso"` -> `opening:lasso` `➰ FIRST-STRIKE!` `"Rainbow Lasso Snag!"`,
    `"lantern"` -> `opening:lantern` `✦ FIRST-STRIKE!` `"Blacklight Flash!"`,
    `"flute"` -> `opening:flute` `♪ FIRST-STRIKE!` `"Harmony Chime!"`, all
    `kind: "first-strike"` with emerald-gold rim glow, taking precedence over
    `ambush`) or a PR `#66` directional encounter (`ambush === "player"` ->
    `opening:sneak` `★ SNEAK-UP!` `"Surprise Hit!"` `kind: "first-strike"`;
    `ambush === "enemy"` -> `opening:ambush` `! WATCH OUT` `"Critter Ambush!"`
    `kind: "ambush"` with Fae's `"surprised"` medallion and coral-rose `#d95b72`
    / `#fff2f4` alert wash), pure zero-DOM `projectBattleCutin`
    projects a `BattleCutinView` onto `BattleHudView.cutin` and mounts a
    die-cut top-center `.battle-cutin-ribbon` (`role="status"`,
    `aria-live="polite"`, `aria-atomic="true"`, signature-cached for 0-churn 60fps
    ticks, auto-shifting cleanly beneath `.battle-phase2-banner` when active,
    rainbow-gold shimmer rim for `harmony-combo`, sunlit gold rim for
    `tier3-ultimate`, emerald-gold rim for `first-strike`, coral-rose alert rim
    for `ambush`, high-contrast dark-ink eyebrow pills, circular watercolor
    medallion stacks via `createPortraitMedallionStack` with
    `preloadPortraitMedallions()`, dual Reduced-Motion parity, `#6b9e56`
    `:focus-visible`, zero sticky hover, and compact `874×402` phone placement).
    Strictly `null` / `hidden` during normal `"intro"` (without `firstStrike` or
    `ambush`), `"command"`, `"talk"`, `"burst"`,
    `"burstResult"`, `"fizzle"`, `"soothed"`, `"reward"`, `"rest"`, `"run"`,
    critter-side checks, and all normal / Tier-1–2 commands so all resting battle
    and `ui-gallery` visual baselines remain 100% pixel-identical.
  - **Three New Battle Checks (`src/core/checks-v2.ts`, `src/core/checks.ts`,
    `src/ui/battle-checks-v2.ts`, `src/ui/battle-checks.ts`,
    `content/battle.json`):** all three are pure, zero-trig, validated by
    `checkSpec` (`spin-snag` also permitted in `faeSideCheck`), softened by
    `gentleCheckSpec` and `briskCheckSpec`, labeled by `checkMechanicLabel`,
    and playable via keyboard, gamepad, and direct mouse/touch:
    - `which-one` (3-Cup Shuffle): reveals `cup-star` under one of three pastel
      watercolor cups (`cup-mint`, `cup-butter`, `cup-sky`), plays deterministic
      seeded swaps, then lets the player pick via Left/Right + Confirm or direct
      cup tap (`great` exact cup, `good` adjacent, `miss` far/timeout).
    - `whack` (Popping Ticket Slots): pops arcade tickets (`ticket-pop` /
      `ticket-hit`) from 5 plus-shaped `ticket-slot` bezels; press Up/Right/
      Down/Left or Confirm (middle), or tap any slot directly (one swing per pop
      to prevent mashing; `battle-beat` per hit). Adaptive keycap helper
      `whackKeyCap(slot, inputMode)` renders `"Z"` on keyboard and `"A"` on
      gamepad for the `"middle"` slot while keeping `"↑"`, `"→"`, `"↓"`, `"←"`
      on directional slots (Milestone 200 / Track E19B).
    - `spin-snag` (Lasso Spin & Snag): circle directions (arrow keys, stick,
      directional petal taps, or finger/mouse circle via `pointer` in `0..1000`
      using zero-trig dominant-axis quadrants) for `spinsNeeded` quarter-turns
      (`battle-beat` per turn, rejecting opposite-axis bouncing), then press
      Confirm or tap `SNAG!` as the golden ring meets the dashed target.
      Adaptive action label helper `spinSnagButtonLabel(snagReady, inputMode)`
      renders `"SNAG!"` on keyboard and `"SNAG! [A]"` on gamepad when snag-ready
      (and `"SPIN!"` while spinning, Milestone 200 / Track E19B). Across all
      battle checks (including Dual-Friend Synergy Combos), `.battle-check-hint`
      formats through `adaptHintForInputMode(hint, inputMode)`
      (`src/ui/battle-checks-helpers.ts`, re-exported from
      `src/ui/battle-checks.ts`, Milestone 218 / Track E19K), keeping keyboard
      and touch copy byte-identical while replacing `"Confirm"` / `"confirm"`
      with `"A"` on gamepad. All five interactive battle-check `<button>`
      families (`.battle-which-one-cup`, `.battle-whack-slot`,
      `.battle-spin-snag-petal`, `.battle-spin-snag-btn`, and
      `.battle-echo-chime`) bind through shared `bindAccessibleActionButton`
      (`src/ui/battle-checks-v2-meta.ts`, Milestone 386 / Track E19CY) so
      `pointerdown`, VoiceOver/Switch Control `click` (`event.detail === 0`),
      and focused `Enter`/`Space` `keydown` activate once without double-fire
      or firing while disabled/hidden (preserving `stopPropagation: true` on
      `spin-snag` petals and `SNAG!` so `spinPad` drag is undisturbed).
  - **Die-cut Battle Skill Tray (`src/ui/battle-skills.ts`, `src/ui/battle.css`,
    `src/ui/battle-skill-polish.css`):** replaces `.battle-commands` when
    `battle.skillMenu` is active, showing a `<ACTOR>'S SKILLS` header tab
    (`role="listbox"`, `.battle-skill-title` with `aria-live="polite"` and
    `aria-atomic="true"`, Milestone 291 / Track E19AS) paired with a crisp
    `22 px` circular painted actor portrait medallion
    (`.battle-skill-actor-medallion`, `"determined"` expression via
    `createPortraitMedallion` / `preloadPortraitMedallions` for
    `fae`/`maddie`/`sue`/`jordan`, Milestone 292), one `>= 44 px` option row
    per learned skill plus `Back` (each carrying a descriptive `aria-label`
    built by pure `formatSkillOptionLabel(item)` announcing kind — or
    `Tier-3 Spell` / `Tier-3 Attack` for PR `#69`'s 4 Lv 9–12 Tier-3 Signature
    skills, Milestone 346 — non-redundant cost/detail, feeling match or
    unavailable reason, and description, or `"Back to battle commands"` on
    `Back`), warm-amber `Attack` / periwinkle `Spell` kind pills (`data-kind`)
    upgraded to warm-gold `★ Spell` / `★ Attack` pills (`#ffe899` fill,
    `#b7851c` border) on `.is-tier3[data-tier="3"]` Tier-3 Signature rows with
    a warm storybook gold left-accent bar (`inset 4px 0 0 #e6b83a`) and subtle
    cream-gold tint (`#fff9e4`) at identical `>= 44 px` dimensions and touch
    parity, matching critter feeling icon badges, MP
    cost or `Free` / `Resting Nt` chips, dashed disabled styling when MP is
    insufficient or resting, `:focus-visible` keyboard focus rings on both
    `.battle-skill-item` and `.battle-treat-item` (`3px solid #6b9e56`,
    `outline-offset: 2px`), desktop `@media (hover: hover) and (pointer: fine)`
    hover lift on unselected enabled items, a polite VoiceOver live-region
    detail strip (`.battle-skill-detail`, `role="status"`, `aria-live="polite"`,
    `aria-atomic="true"`, compact visible footer on desktop, sr-only under
    `max-height: 500px` for zero phone height inflation, Milestone 292, and
    `display: none` under `:root[data-touch="on"]` so direct-touch battles never
    render a phantom keyboard-cursor preview of row 0, Milestone 295 / Track
    E19AU), full Reduced-Motion parity (`prefers-reduced-motion: reduce` and
    `:root[data-reduced-motion="on"]` disabling transitions and flattening both
    `[aria-selected="true"]` and direct-touch
    `:root[data-touch="on"] .battle-skill-item:active:not([aria-disabled="true"])`
    transforms to `none`, Milestones 292 & 294), and live
    `.sticker-subtitle` preview text (`skillTrayPreview`, appending
    `Needs N MP` or `Resting (Nt)` when disabled, or `Matches <Feeling>!` when
    answering an active feeling). Command button icons (`commandIcon`) live
    solely in `src/ui/battle-skills.ts` (dead duplicate `battleCommandIcon`
    removed from `src/ui/icons.ts` in Milestone 291 / Track E19AS). Width
    (`266 px` on `< 1000 px` phone viewports, `268 px` on desktop) stays clear
    of `.sticker-dialogue` (`right: 300 px`), `.battle-energy`, `.battle-calm`,
    and `.battle-foes` across both `1280×720` and `874×402`.
  - **Battle Instant `Digit1`–`Digit6` Keyboard Picking (Milestone 348 / Track E19CA):**
    on desktop/laptop keyboards, pressing unmodified `Digit1`–`Digit6` during
    `battle.phase === "command"` (gated by `canBattleDigitPick` in
    `src/shell/overlay-gates.ts`, blocked whenever Battle Field Guide Peek,
    Journal, Photo Mode, Title, QA overlays, Shrine, Decor Picker, or Discovery
    is open) dispatches through `createInputShortcuts` (`src/shell/input-shortcuts.ts`)
    to `commandMenu.pickByIndex(0..5)` (`src/ui/battle-command-menu.ts`,
    delegating to `BattleSkillTray.pickByIndex` in `src/ui/battle-skills.ts`),
    instantly picking visible enabled items across all 4 battle menus in
    priority order (`Ally Target Tray`, `Skill Tray`, `Treat Tray`, `Battle Commands`)
    via the same `choose(index)` / `touch.tapChoice(index)` path used by mouse
    clicks and phone direct-touch (preserving disabled low-MP skill click guards).
  - **Overworld Dialogue & Battle Talk Instant `Digit1`–`Digit6` Choice Picking (Milestone 373 / Track E19CQ):**
    on desktop/laptop keyboards, pressing unmodified `Digit1`–`Digit6` while an
    overworld dialogue (`state.dialogue !== null`) or Battle Talk heart-to-heart
    (`state.battle?.phase === "talk"`) has revealed its choices (gated by
    `canDialogueDigitPick` in `src/shell/overlay-gates.ts`, blocked whenever
    title, QA overlays, journal, photo mode, shrine, decor picker, discovery
    toast, or Battle Field Guide Peek is open) dispatches through
    `createInputShortcuts` (`src/shell/input-shortcuts.ts`) to
    `dialogueBox.pickChoiceByIndex(0..5)` (`src/ui/sticker.ts`), reusing the
    exact `choose(index)` / `touch.tapChoice(index)` callback used by mouse
    click and phone direct-tap. While dialogue text is still revealing or no
    choices are present (`choices.hidden === true`), pressing `1`–`6` safely
    returns `false` and does not prematurely pick a choice.

### 8.2 Arcade games (Milestones 44 to 46, and 59) and the clubhouse microwave (52)
- The claw machine, skee-ball, Boop-a-Mole, and Comet Cruise, once Mr. Pip
  is calm (`calmed("arcade-keeper")`): a line tagged `play: <game> <price>`
  (`claw`, `skee`, `mole`, or `comet`, 2 coins each) opens the game when the
  conversation closes, paying the price then; too few coins at the close
  opens nothing. `state.arcade` is the game in play (`game: "claw" | "skee" |
  "mole" | "comet"`) or null, `state.prizes` the prizes won, in order, and
  `state.tickets` Fae's tickets (Milestone 45). `src/core/arcade.ts` opens,
  steps, and views whichever is open; each game's rules are their own module
  (`claw.ts`, `skee.ts`, `mole.ts`, `comet.ts`).
- The claw machine's content (`claw` in `content/arcade.json`, validated by
  `parseArcade`): `tries: 3` per play; the box's floor is 1000 wide (x, left to right) by 460 deep
  (z, from the front glass to the back wall). The claw travels x 185..940 and z 72..420; its home, (185, 72),
  is over the prize chute, out of reach of every plush. Speed 4 units a tick on
  either axis, reach 48, and drop, grab, lift, and release last 40, 14, 40, and
  20 ticks. The heap is nine collectible plushes, each `{ prize, x, z, level, on, tilt?, flip? }`: level
  0 on the floor (`on` empty), level n resting on plushes one level down within
  three reaches (`on` names them), with optional resting `tilt` (-25..25 degrees)
  and horizontal `flip`. Today: the frog, the cat, the hamster, the
  owl, and the raccoon on the floor; the bunny on the frog and the owl, the
  squirrel on the raccoon, the bluebird on the hamster and the raccoon; and
  the pup on top, on the bunny and the squirrel. So the pup, the cat, and the
  bluebird are free at the start, and the raccoon only once the squirrel and
  the bluebird are won. Around them, `claw.crowd` packs a dense bed of 48
  filler plushes `{ id, prize, x, z, level, tilt?, flip? }` across levels 0, 1,
  and 2 filling the cabinet floor and lower tiers while keeping the front-left
  chute mouth clear (unique ids not colliding with `heap` or each other, valid
  catalogue prizes, inside the box, out of reach of the claw's home). The prize
  catalogue and its atlas are `content/prizes.json`.
- Each play grants `tries` (3) attempts; each attempt takes two holds and only a fresh confirm press starts each:
  ```
  ready --press--> sliding --let go / rail end--> aiming --press--> pushing
  pushing --let go / back wall--> dropping --> grabbing --> lifting
  lifting --> returning --home, over the chute--> releasing --> result (triesLeft - 1)
  result --press (show it all)--> shown --press--> closed (on win or triesLeft === 0)
                                                 | ready (miss/stuck with tries remaining)
  ```
  Each held tick slides x (then pushes z) by the speed, up to the end; the tick
  it's let go doesn't move. When grabbing ends, the claw closes on the topmost
  plush in reach (squared floor distance at most reach squared): the highest
  level, then the nearest, then content order. If another plush still in the
  heap rests on it, it's stuck and stays; otherwise it's won, carried home, and
  dropped into the chute. Returning moves both axes home by the speed a tick.
  When releasing finishes, `triesLeft` decrements by one and the result line
  (`won` with the prize's name, `stuck`, or `missed`) types like dialogue. A
  won prize joins `state.prizes` once, leaves the heap, and exits the game on
  dismiss even when tries remain. On a miss or stuck result, dismissing returns
  to `ready` at home `(railLeft, depthFront)` with one fewer try until
  `triesLeft === 0`, which closes the game.
- `clawView` (`arcadeView` gives the open game's view) is logical: `tries` and
  `triesLeft`, the box,
  the travel, the reach, the claw (x, z,
  `drop` 0..1, `stop` the plush levels it comes down to: `topPlush`'s
  `level + 1`, or the highest in-reach `crowd` plush's `level + 1` when no heap
  plush is in reach, else 0; open or closed), the plushes in the machine (the
  remaining `heap` plushes plus all `crowd` plushes, each with x, z, level,
  held, `tug` for a stuck one being pulled, `fall` 0..1 into the chute, `tilt`,
  and `flip`), the hint (`slide` in ready, `push` in aiming), the result line,
  and the prize won.
- The close-up (`src/ui/claw.ts`, laid out by `layoutClaw` in
  `src/ui/claw-layout.ts`; `src/ui/arcade.ts` hands each game's view to its
  own close-up) is a painting of the machine's front with its glass
  box in one-point perspective (`public/assets/arcade/claw-machine.webp`) and
  its calibration in the painting's pixels (`claw-machine.json`, validated by
  `parseClawCalibration`): the window, the floor's front and back edges, where
  the ceiling meets the glass and the back wall, the chute's mouth, and the
  blank plate. The cabinet is as large as the safe area left of the touch
  buttons allows, keeping its shape, and draws under the dialogue box, the
  reward card, the touch buttons, and the journal (`--z-hud`).
- The floor in perspective: a depth share u of the box lies a share
  t = u / (s + (1 - s) u) up the painted floor, s being the back edge's width
  over the front's; the floor's edges, the ceiling, and a plush's size all
  follow t. A plush's box (its 320 px atlas frame, its base on row 300) is
  0.28 of the floor's width at its depth, standing at its spot on the floor
  and 0.34 of a box higher a level (tightly nestled across levels 0, 1, and 2,
  with resting `tilt` and `flip` applied to the sprite, straight while held). Everything is drawn back to front by
  depth, the higher level first at the same depth, so whatever is nearer
  covers whatever is farther. The claw is half a box, its cable and the
  gantry (two rails along the ceiling's sides, the crossbar at the claw's
  depth, the carriage on it) drawn over the ceiling; dropping, its prong tips
  go down to the bare floor, or 0.3 of a box into the top of the plush it
  lands on. A held plush hangs by its head between the closed prongs and, in
  releasing, sinks into the chute's mouth, cut off at its front edge. A stuck
  plush tilts while the claw pulls at it. While Fae aims, a dashed pink
  ellipse as wide as the reach marks where the claw would come down. The hint
  is lettered on the plate (CLAW when there's none), on two balanced lines
  when it's long.
- The result line uses the shared speakerless dialogue box, and a prize won
  shows on the shared battle reward card (`prizeTitle` "NEW PRIZE!", the plush,
  its name), set high over the cabinet, clear of the dialogue box and the
  touch buttons. Remaining tries show in a compact storybook sticker
  (`.arcade-tries`, `TRIES` plus filled/hollow dots) in the upper-left safe
  area, hidden only on the winning reward screen. The backdrop is the blurred
  arcade, focused on Fae.
- The gallery's claw states are real game states (`src/dev/claw-gallery.ts`):
  ready, aiming, pushing, grabbing, lifting, a tug, releasing, and the result.
  `tests/unit/claw-layout.test.ts` checks the layout itself (the floor's
  corners, the shortening with depth, the claw's home over the chute, every
  plush on its level, nearer over farther, the claw over what's behind it and
  under what's in front, on a grid across the box), and the gallery e2e checks
  the DOM is that layout within a pixel, at 874x402 and 1280x720 in both
  engines (`tools/arcade-layout.ts` gives Node either game's layout from
  Bun). The
  recorded run `arcade/claw.json` (`tools/sim/record-claw.ts`, from the
  `arcade` fixture) calms Mr. Pip and plays two games (2 coins each): Play 1
  gets stuck on the raccoon (2 tries left), misses in the bare back corner
  (1 try left), and wins the pup on Try 3; Play 2 wins the cat on Try 1;
  `claw.spec.ts`
  plays it with real keys and its state must hash the same as Bun's replay,
  and wins the pup with two holds of the touch confirm sticker on a phone, in
  both engines.
- While a game runs, Fae, doors, triggers, targeting, the menu, the journal,
  and cancel are ignored, and the party settles as in battle. A game's end
  autosaves. The claw's cues: `claw-move` (each hold starts), `claw-drop`,
  `claw-grab` or `claw-miss` (stuck or empty), and `prize-won`.
- Skee-ball (Milestone 45): the lane on the arcade's floor (spec 6), `play:
  skee 2`. Its content (`skee` in `content/arcade.json`, validated by
  `parseArcade`): five balls; a target board 600 wide (x -300..300) and 400
  tall (y up from the hump); rings round (0, 230) of radius 40, 80, 120, and
  160 for 50, 40, 30, and 20; two corner holes at (±240, 360), radius 32, for
  100; and the floor's pocket, 10, everywhere else. The arrow moves 6 a tick
  (`sweepStep`); each tick the press is held sends the ball 8 further up
  (`powerStep`), for at most 55 ticks (440, past the top). A ball rolls 45
  ticks, hops the hump in 15, and sits in its hole 40. A game pays its score
  over 10 in tickets, rounded down.
- Five balls, each in two presses; only a fresh confirm press starts each:
  ```
  aiming --press--> winding --press--> powering --let go / held to the end--> rolling
  rolling --> hopping --> scored --balls left--> aiming
  scored --the last ball--> result --press (show it all)--> shown --press--> closed
  ```
  The arrow starts at the board's left edge sweeping right, and turns exactly
  at each edge; the press that sets it doesn't move it. Powering counts the
  ticks held from 1; the tick it's let go rolls with the count as it is, and
  reaching the end rolls at once. The ball lands at (aim, held × `powerStep`):
  past the top, the floor's pocket; else a corner hole, else the smallest ring
  round the centre it's in (edges included), else the floor (`skeeZone`,
  `skeePoints`). After the last ball, the result line ("You scored {score}!
  +{tickets} tickets.") types like dialogue, and the tickets join
  `state.tickets` once. No timer and no random draw: aim decides left and
  right, the hold how far up.
- The loader checks: integers throughout; the arrow turns exactly at the
  board's edges; held to the end, the ball flies off the top; the rings grow
  outward, the outer one on the board; the corner holes on the board and clear
  of the rings; the floor at least 1; the result line has `{score}` and
  `{tickets}`.
- `skeeView` is logical: the board, its rings, corners, and floor; the arrow's
  aim; the power meter (`fill` 0..1, `0` while aiming, winding, or on the
  result and `held / powerTicks` while powering, rolling, hopping, and scored,
  plus `top`, where on it the board's top falls); the ball in play (where it
  lands, its stage, rolling, hopping, or landed, how far along, its zone and
  points); the balls left; the score of the balls landed; the hint (`aim` while
  aiming, `power` winding up); and the result line.
- The close-up (`src/ui/skee.ts`, laid out by `layoutSkee` in
  `src/ui/skee-layout.ts`) is a painting looking up the lane from its foot in
  one-point perspective (`public/assets/arcade/skee-lane.webp`), calibrated in
  its pixels (`skee-lane.json`, validated by `parseSkeeCalibration`): the
  lane's surface at its foot and at the hump, the target board's flat face,
  and the blank marquee plate. It shows the hood and the upper half of the
  lane (`skeeFrame`: the middle 75% of the painting's width, from just above
  the plate down to halfway up the lane, fading out below), as large as the
  safe area left of the touch buttons allows, under the same UI as the claw.
- On it, the lane is a plane in one-point perspective like the claw machine's
  floor. The board's face is seen straight on, at one scale both ways (the
  board fits the face, its foot on the face's bottom edge), so the rings are
  round. The rings and holes are drawn in code (pastel collars with ink rims;
  the 50 and the corners dark holes; each band's points lettered on it), so
  what's drawn is exactly what scores. The arrow stands 0.58 up the lane at
  the aim, pointing up it, cream while it sweeps and green once set. A vertical
  storybook power meter (`PWR`) sits to the right of the target board across
  all active play phases (hidden on `result` alongside the score sticker): it
  rests at 0% while aiming or winding, fills smoothly from bottom to top while
  powering with an active glow, marks the top-of-board overpower threshold with
  a dashed line (`top = board.height / reach`), switches to warning red/coral
  past `top`, and holds the thrown power while the ball rolls, hops, and
  scores before resetting for the next ball. Winding up, a dashed ghost ball
  shows where the ball would land now, red past the top. The ball sets off from
  the arrow, rolls up the lane (shrinking with it), hops the hump in an arc,
  and sinks into its hole, or, rolled too hard, drops from the top into the
  floor's pocket; its target lights, and its points pop up over it. A score
  sticker (SCORE, and a dot a ball, filled for those still to roll) sits in the
  paper left of the hood; the hint is lettered on the marquee (SKEE-BALL when
  there's none). The result line uses the shared speakerless dialogue box;
  tickets have no reward card.
- The gallery's skee-ball states are real game states scored by the core
  (`src/dev/skee-gallery.ts`): aiming, powering, over (wound past the top),
  rolling, hopping, fifty, corner, and the result.
  `tests/unit/skee-layout.test.ts` checks the layout itself (the lane's
  corners and its shortening, a round target on the board, the ball's way
  from the arrow without a jump at any stage, landing where the core scores
  it and lighting that target and no other, the ghost, the power meter, the
  arrow, and the frame keeping every part in view), and the gallery e2e checks
  the DOM is that layout within a pixel at 874x402 and 1280x720 in both
  engines.
- Skee-ball's cues: `skee-aim` (the aim set), `skee-roll`, `skee-score` (or
  `skee-hundred` in a corner hole), and `tickets-won` at the result.
- The ticket counter (Milestone 45): Mr. Pip runs it once he's calm. Its
  prizes (`counter` in `content/arcade.json`) are the rainbow pinwheel (20
  tickets), the star bouncy ball (30), the toy rocket (50), and the Star Racer
  keychain (80): catalogue prizes, never a claw plush, each once, each at least
  a ticket. `ticket_counter` offers each while Fae has its price and hasn't
  won it, its line tagged `trade: <prize> <price>` (spec 7). With nothing she
  can pay for, Mr. Pip says how many tickets she has; with all four won, that
  she's a champ.
- Boop-a-Mole (Milestone 46): the first cabinet, `play: mole 2`. Its content
  (`mole` in `content/arcade.json`, validated by `parseArcade`): 16 moles a
  round, one at a time, after a 60-tick "Get ready!". Each rises over 8
  ticks, stays up for a window that shrinks from 64 ticks (the first mole)
  to 32 (the last) in even steps (`moleWindow`), and ducks over 8; booped,
  it winces and giggles for 24 ticks first, then ducks giggling; 16 ticks
  pass between moles. A round pays 2 tickets a boop. The loader checks
  positive integers, at least two moles, a window that shrinks or holds, a
  boop of at least two ticks (both faces show), and a result line with
  `{booped}`, `{moles}`, and `{tickets}`.
- The round's holes are drawn as it opens, one draw of the game's random
  generator a mole (`nextRandom`, `src/core/random.ts`), each among the five
  holes but the last mole's, so no hole comes twice in a row; the order is
  kept with the game, so a replay is exact. A fresh press (down now, not on
  the previous tick) of an arrow boops that hole, and of Z the middle; two at
  once, the middle, then up, down, left, right (`moleHole`). A swing at the
  mole's hole while it's rising or up boops it; at any other hole, or once
  it's booped or ducking, the hammer only squeaks. Nothing is ever lost.
  ```
  ready --readyTicks--> playing --the last mole down--> result
  result --press (show it all)--> shown --press--> closed
  a mole: rising --> up --its window--> ducking --> waiting --gapTicks--> the next
          rising or up --boop--> booped --> giggling --> waiting
  ```
  After the last mole, the result line ("You booped {booped} of {moles}
  moles! +{tickets} tickets.") types like dialogue, and the tickets join
  `state.tickets` once.
- `moleView` is logical: each hole and the mole in it, if one's out (how far
  risen, 0 to 1, and its face: up, booped for the first half of the boop,
  then giggle), the hammer's swing (its hole, how far through, and whether
  it booped), the boops, the moles still to come, the hint (`ready`, then
  `boop`), and the result line.
- The close-up (`src/ui/mole.ts`, laid out by `layoutMole` in
  `src/ui/mole-layout.ts`) is a painting of the cabinet's deck seen from
  where Fae stands, its five holes in a plus in one-point perspective under a
  blank marquee (`public/assets/arcade/mole-cabinet.webp`), calibrated in its
  pixels (`mole-cabinet.json`, validated by `parseMoleCalibration`: the
  plate, and each hole's opening, the ellipse where its dark inside meets the
  rim). It shows the painting's whole width from just above the marquee to
  past the near hole (`moleFrame`), the cabinet's front faded out, as large as
  the safe area left of the touch buttons allows.
- A mole is a frame of `public/assets/arcade/moles.json` (`mole-up`,
  `mole-booped`, `mole-giggle`: its upper body cut straight at the waist on
  the frame's last row), 2.1 times its hole's rx on a side, standing with its
  waist on the hole's near rim. Its box is clipped to everything above the
  hole's centre line plus the opening's lower half, so it rises out of the
  hole and the near rim hides its waist; rising and ducking slide it down
  inside the box. The squeaky hammer (drawn in code) comes down on the top of
  the mole's head, then lifts, turns back, and fades over `hammerTicks`;
  "Boop!" pops up over a wincing mole. With a keyboard, each hole's key (↑ ←
  Z → ↓) is lettered on a little cap just left of it; with gamepad input active,
  `layoutMole` switches the middle hole cap from `Z` to `A` (`↑ ← A → ↓`,
  Milestone 135); on touch the holes
  themselves are the targets (at least 48 px each way), so the caps are
  hidden. Each `.mole-hit` `<button>` pairs `pointerdown` with VoiceOver /
  Switch Control `click` (`event.detail === 0`) and focused `Enter`/`Space`
  `keydown` activation (triggering a clean 1-tick `onHole(hole, true)` ->
  `onHole(hole, false)` tap with zero stuck holes and zero double-fire on
  mouse/touch, Milestone 361 / Track E19CI). A score sticker (BOOPS, MOLES still to come) sits just left of the
  marquee, which is lettered with the hint (BOOP-A-MOLE when there's none).
  The result line uses the shared speakerless dialogue box.
- The gallery's Boop-a-Mole states are a real round's (`src/dev/mole-gallery.ts`):
  ready, rising, up, booped, giggling, a squeak at an empty hole, and the
  result. `tests/unit/mole-layout.test.ts` checks the layout itself (each
  mole standing in its hole with its waist on the rim, rising and ducking,
  the hammer on its head, Boop!, the keys, and the frame keeping every hole
  and risen mole in view), and the gallery e2e checks the DOM is that layout
  within a pixel at 874x402 (touch) and 1280x720 (keys) in both engines,
  `tools/arcade-layout.ts` giving Node the layout from Bun. The recorded run
  `arcade/mole.json` (`tools/sim/record-mole.ts`, from the `arcade` fixture)
  calms Mr. Pip and plays a round: fourteen moles booped (one while still
  rising), two let go, and two squeaks; `mole.spec.ts` plays it with real
  keys and its state must hash the same as Bun's replay, and boops two moles
  with quick taps on their holes on a phone, in both engines.
- Boop-a-Mole's cues: `mole-pop` as each mole starts rising, `mole-boop` or
  `mole-whiff` (a squeak) as the hammer lands, and `tickets-won` at the
  result.
- Comet Cruise (Milestone 59): the teal cabinet beside Boop-a-Mole's
  (`cabinet-second`), `play: comet 2`. A little rocket at the foot of the
  cabinet's screen steers between three lanes, catching the stars and
  slipping past the space rocks that come down them. Its content (`comet` in
  `content/arcade.json`, validated by `parseArcade`): 16 stars and 8 rocks a
  run, after a 60-tick "Get ready!". One sets off every 48 ticks
  (`gapTicks`), and each takes from 96 ticks (the first) down to 60 (the
  last), in even steps (`cometTravel`, like `moleWindow`), to come down to
  the rocket's row. A star that reaches the rocket's lane there is caught and
  pays 2 tickets; a rock there bumps the rocket, which wobbles for 24 ticks
  and can't steer. Anything else goes on past for 24 ticks (`passTicks`) and
  leaves the screen. Nothing is ever lost, and the run never ends early. The
  loader checks positive integers, at least one star, no more rocks than
  stars, a travel that shrinks or holds, a pass at least as long as a catch's
  sparkle (`flashTicks`, 16), and a result line with `{stars}`, `{total}`,
  and `{tickets}`.
- The run is drawn as it opens, by the game's random generator
  (`nextRandom`, `src/core/random.ts`): first where the rocks go, one draw a
  rock among the places after a star not yet taken, so a run starts with a
  star and no two rocks come in a row; then each one's lane, one draw each,
  among all three for the first and the two the one before isn't in for the
  rest. The run is kept with the game, so a replay is exact. A fresh press
  (down now, not on the previous tick) of left or right moves the rocket a
  lane that way, to the edge and no further, before anything reaches its row
  that tick; it slides there over 6 ticks (`moveTicks`), leaning into the
  turn. While it wobbles, presses do nothing; up, down, and confirm do
  nothing in a run.
  ```
  ready --readyTicks--> playing --the last one past--> result
  result --press (show it all)--> shown --press--> closed
  one: coming --its travel--> at the rocket's row --> caught (a star in its lane)
       | bumped (a rock in its lane) | passing --passTicks--> gone
  ```
  The run ends `passTicks` after the last one reaches the rocket's row. Then
  the result line ("You caught {stars} of {total} stars! +{tickets}
  tickets.") types like dialogue, and the tickets join `state.tickets` once.
- `cometView` is logical: the rocket (where it is across the lanes, 0 to 2,
  as it slides; which way it leans; how far through a wobble, 0 to 1), each
  one on the screen (star or rock, its lane, how far down, 0 at the screen's
  top and 1 at the rocket's row, more while it passes, and, caught or
  bumped, how far through its sparkle or puff), the stars caught, how many
  are still to come, the hint (`ready`, then `play`), and the result line.
- The close-up (`src/ui/comet.ts`, laid out by `layoutComet` in
  `src/ui/comet-layout.ts`) is a painting of the teal cabinet's front seen
  from where Fae stands: a blank marquee over the screen in its bezel, and
  the deck's stick and buttons below (`public/assets/arcade/comet-cabinet.webp`),
  calibrated in its pixels (`comet-cabinet.json`, validated by
  `parseCometCalibration`): the marquee; the screen, the box of its dark
  glass (a CRT's, its corners rounded and its edges bulging); the field, the
  largest box wholly inside the glass, where the run is drawn; and the deck,
  the stick and buttons. It shows the painting's whole width from a sixth of
  the marquee's height above it to the deck's foot, its top and bottom 6%
  faded out (the painted wing tips are cut flat), as large as the safe area
  left of the touch buttons allows (`cometFrame`).
- The run is drawn in code on the field, over the glass's own dark blue: a
  scatter of tiny stars at fixed places, and the two lines between the
  lanes, faint and dotted, in one-point perspective toward a point half the
  field's height above its top centre. The rocket's row is at 78% of the
  field's height, its three lanes centred at a sixth, a half, and five
  sixths of the field's width there. One coming down is on its lane's line,
  `progress` of the way from the field's top to the row, at 0.4 + 0.6 ×
  `progress` of its full size; a frame is 26% of the field's width at full
  size, so the rocket stands clear of the field's foot. Passing, it goes on
  down the same line, fading out between the row and the field's foot, and
  is clipped there. The rocket stands on its row at its `position` across the lanes:
  `rocket-left` or `rocket-right` while it leans that way, `rocket-wobble`
  while it wobbles. A caught star shows `star-sparkle` and a bumped rock
  `rock-puff`, on the row, fading out with their `flash`.
- The rocket, the stars, and the rocks are frames of
  `public/assets/arcade/comet.json` (`rocket`, `rocket-left`, `rocket-right`,
  `rocket-wobble`, `star`, `star-sparkle`, `rock`, `rock-puff`), each centred
  on its place. With a keyboard, ← and → are lettered on little caps on the
  cabinet's teal sides either side of the screen, level with the rocket's
  row. On touch the caps are hidden, and left and right arrow stickers stand
  where the stick would, like Lean's (spec 8.1), at least 48 px each way: the
  stick is hidden while the game is open and the arrows while its result
  reads, and a tap quicker than a frame moves the rocket too. A score sticker
  (STARS caught, LEFT still to come) sits just left of the marquee, which is
  lettered with the hint (COMET CRUISE when there's none). The result line
  uses the shared speakerless dialogue box.
- The gallery's Comet Cruise states are a real run's (`src/dev/comet-gallery.ts`):
  ready, coming (a star and a rock on the screen), sliding a lane, a star
  caught, a bump, and the result. `tests/unit/comet-layout.test.ts` checks
  the layout itself (each one in its lane and growing, the rocket on its row,
  the caps, and the frame keeping the screen in view), and the gallery e2e
  checks the DOM is that layout within a pixel at 874x402 (touch) and
  1280x720 (keys) in both engines, `tools/arcade-layout.ts` giving Node the
  layout from Bun. The recorded run `arcade/comet.json`
  (`tools/sim/record-comet.ts`, from the `arcade` fixture) calms Mr. Pip and
  plays a run: fourteen stars caught, two let go, and one rock bumped;
  `comet.spec.ts` plays it with real keys and its state must hash the same as
  Bun's replay, and steers by the arrow stickers on a phone to catch a star,
  in both engines.
- Comet Cruise's cues: `comet-move` as the rocket changes lanes,
  `comet-star` as it catches one, `comet-bump` as a rock bumps it, and
  `tickets-won` at the result.
- The clubhouse microwave's cooking game (Milestone 52) opens the same way,
  from the clubhouse fridge's look point with a box of Mom's in hand:
  `play: cook-nuggets 0` or `play: cook-mac 0`, free. `state.arcade` is then
  `{ game: "cook", dish: "nuggets" | "mac", phase, phaseTicks, cooked,
  message, revealed }` (`src/core/cook.ts`). A step returns what the game owns
  and Fae's snacks (`ArcadeStep`); only cooking changes the snacks.
- Its rules: `ready` until a press starts it (`cooking`); each tick the press
  is held, `cooked` goes up by one. Let go still frozen (`cooked` under the
  dish's `frozen` seconds) and it's `paused`, the frozen line showing, until a
  press cooks on from there. Let go later, or hold to the dish's `stop` (the
  microwave stops itself), and it dings (`ding`, `dingTicks`), then the
  `result`: how it came out pays its snacks into Fae's backpack and its line
  types out (a press shows it all; the next closes it). How it came out, at
  `cooked / ticksPerSecond` seconds: `burnt` from the dish's `burnt` on, else
  `golden` within `golden` seconds of its `time` (the box's), else `under` or
  `over`. No clock but the stop, no random draw: where Fae lets go decides it.
- Its content (`cook` in `content/arcade.json`, validated by `parseArcade`):
  `ticksPerSecond` 2 (the timer runs 30 seconds a real second), `golden` 10,
  the dishes (Dino nuggets: `time` 60, `frozen` 30, `burnt` 96, `stop` 120;
  Mac n cheese: 90, 45, 144, 180), the `snacks` each way pays (under 2, golden
  3, over 2, burnt 1), `dingTicks` 40, and the `lines` (`start` with the box's
  `{time}`, `frozen`, and one per way out with `{snacks}`). Whole numbers;
  each dish frozen, then under, golden, and over, then burnt, then the stop;
  every way out pays at least one.
- Its view (`cookView`): the dish's `label`, the `display` (m:ss of the
  seconds cooked) and `boxTime`, the normalized `goldenWindow` (`start`/`end` in
  `[0, 1]` relative to `dish.stop`, widened by +35% under Gentle Timing), how
  the food looks (`frost` 1 to 0 by the frozen time; `steam` from then;
  `darkness` 0 to 1 from golden's end to burnt; `smoke` once burnt), `cooking`
  (the light on, the button held), `cooked`, the `zone` once it's dinged, the
  `hint` (the start line while ready, the frozen line while paused), and the
  message.
- The close-up (`src/ui/cook.ts`, laid out by `layoutCook`): the painted
  microwave on the clubhouse's navy fridge (`public/assets/arcade/
  microwave.webp`, 1600x1048, cut by `tools/art/build-microwave.ts`), fit to
  the safe area like skee-ball's. Its calibration (`microwave.json`, read by
  `parseCookCalibration`), in the image's pixels: the door's `glass` (with its
  corner radius `r`), the turntable's rim (`plate`), the `display`,
  the start `button`, and the fridge's `front`. Mom's dish
  (`public/assets/arcade/cook-food.json`: `nuggets` and `mac`, 512x320 cells
  anchored at the dish's foot, cut by `tools/art/build-cook-food.ts`) stands on
  the turntable at (plate.cx, plate.cy + 0.4 plate.ry), clipped to the glass;
  its frost is its own shape in white at 0.7 of `frost`; overcooking darkens
  it (brightness 1 - 0.62d, sepia 0.35d); the inside is dim with the light off
  and glows warm while it cooks; four puffs rise from it by the ticks cooked
  (steam, or smoke once burnt), never by a clock; and a sheen crosses the
  glass. The timer shows in green LCD digits (`role="status"`,
  `aria-label="Microwave timer: <display>"`), the button is pressed in while
  held, and the fridge's front is lettered with the hint, or the box and its
  time ("Dino nuggets · Heat 1:00"), paired with Fae's zero-churn
  expression-reactive watercolor taste-tester medallion (`.cook-fae-avatar` /
  `.cook-fae-medallion`, `aria-hidden="true"`, pure `cookFaeExpression` shifting
  live across `"neutral"` on ready/paused, `"determined"` while cooking cold,
  `"happy"` inside the golden sweet spot or golden ding, `"worried"` when
  smoky/overheating, and `"surprised"` on burnt/underdone result, reserving
  horizontal space so `.cook-front-text` never clips on desktop or phone touch,
  Milestone 533); in the result the line shows in the dialogue box instead.
- Its gallery states (`src/dev/cook-gallery.ts`), each a real game state the
  core cooked: `cook-ready`, `cook-golden` (cooking at the box's minute),
  `cook-frozen`, `cook-result` (mac n cheese, golden), and `cook-burnt`.
- Bubblegum Bay's fishing spot (`dock_end` in `content/story/main.ink`) opens
  once `sue_joined` is true (preserving the lasso bottle quest whenever
  `has_lasso and not has_map`) via `play: fish 0`, free. `state.arcade` is then
  `FishGame` (`src/core/fish.ts`, phases `aim`, `casting`, `waiting`, `bite`,
  `reeling`, `result`). During `aim`, cast power sweeps smoothly `0..1..0` over
  `aimPeriod` ticks via pure algebraic interpolation (`fishAimPower`); pressing
  Confirm rolls deterministic `castX`, `castY` (farther casts unlock rarer
  species), 1-2 nibbles, nibble gaps, and a weighted species from `fish.catches`
  (`minnow`, `perch`, `shell`, `koi`, `jelly`, `starfish`) in
  `content/arcade.json`, then arcs out over `castTicks`. During `waiting`,
  Cancel packs up cleanly, early Confirm ends with `lines.early`, and nibbles
  emit `fish-nibble` until the `bite` splash (`biteTicks`, widened by +20 ticks
  under Gentle Timing). Pressing Confirm during `bite` starts `reeling`: hold
  or tap Confirm to keep the catch zone (`zoneHalf`, widened by +0.08 with
  halved drain under Gentle Timing) over the deterministic swimming wave
  (`fishWavePosition`) until `reelProgress` reaches 1. Landing a catch awards
  the species' `coins` and `snacks`, records species counts in optional
  `state.caughtFish` (omitted when empty, validated alongside `treats` in save
  version 10), and shows the Catch Reveal card alongside the dialogue line.
- The fishing close-up (`src/ui/fish.ts`, with live SVG fishing rig & reel fish
  icon builders extracted into `src/ui/fish-art.ts` in Milestone 277 / Track
  E19AM so every `.ts` file across both `src/ui/` and `src/render/` stays
  strictly `< 580` lines, laid out by `layoutFish` in
  `src/ui/fish-layout.ts`, loaded on demand in `bay`) renders the painted dock
  vista (`public/assets/arcade/fishing-dock.{webp,json}`, parsed by
  `parseFishCalibration`), the 6-item catch atlas (`public/assets/arcade/
  fish-catches.{png,json}`, built by `tools/art/build-fish.ts`), a live SVG
  wooden fishing rod, quadratic Bezier line, cork bobber, water ripples, and
  submerged fish shadow, plus the top-left Bubblegum Bay Catch Book (`N / 6`,
  exposing W3C ARIA 1.2 `role="progressbar"` progress semantics across `0..6`
  species caught with `aria-valuemin`/`aria-valuemax`/`aria-valuenow`/`aria-valuetext`/`aria-label`/`title`
  plus zero-churn `role="img"` species slot `title` & `aria-label` hover tooltips
  via `fishBookSlotTooltip` in `src/ui/fish-stage.ts`: `"<Name> (Caught)"`,
  `"<Name> (Rare catch)"`, or `"Undiscovered Bubblegum Bay fish"`, Milestone 531),
  touch-aware pack-up pill (`.fish-escape` pairing `pointerdown`, `click`
  `event.detail === 0`, and focused `Enter`/`Space` `keydown` with
  `preventDefault` + `stopPropagation`, completing 100% minigame `<button>`
  WCAG 2.1.1 keyboard activation parity alongside `src/ui/taco.ts` and
  `src/ui/mole.ts`, Milestone 363 / Track E19CJ), Cast Power Gauge
  (`.fish-power-track`, W3C ARIA 1.2 `role="progressbar"`, `0..100`, live
  zero-churn `aria-valuenow`, `aria-label="Cast power"`), Watercolor Reel-In
  Meter (`.fish-reel-progress-track`, W3C ARIA 1.2 `role="progressbar"`,
  `0..100`, live zero-churn `aria-valuenow`, `aria-label="Reel-in catch
  progress"`), `! BITE !` sticker, and 2-column Catch Reveal card (enriched
  with Fae's beaming `"happy"` circular watercolor medallion `.fish-catch-fae` /
  `.fish-catch-fae-medallion` pinned cleanly in the upper-right corner clear of
  the fish medallion, species name, and reward pills across desktop and phone
  touch, toggling a warm golden `.is-rare` halo on rare or newly discovered
  catches, Milestone 533); its bottom caption bar
  accepts `inputMode` (`render(view, record, inputMode)`) and formats via
  `adaptHintForInputMode` so Steam Deck / Gamepad shows `"Press A"` / `"Hold or
  tap A"` live while leaving keyboard/touch copy untouched (Milestone 218 /
  Track E19K). Both Bubblegum Bay Fishing (`bay`, `variant = "fish"`) and Chef
  Mateo's Taco Truck Kitchen (`hills`, `variant = "taco"`) mount
  `createMinigameWeatherLayer` (`src/ui/minigame-weather.{ts,css}`, Milestone
  219 / Track E17) inside their painted stage frames: hidden completely
  (`hidden = true`) whenever sky weather resolves to `"clear"` (preserving zero
  visual baseline drift), and otherwise displaying subtle pointer-events-none
  watercolor sky accents (`.minigame-weather-fx`, frozen calmly under Reduced
  Motion) plus a non-overlapping cream die-cut `.minigame-weather-pill`
  (`data-weather="<kind>"`, `aria-live="polite"`, hand-inked zero-`<text>` SVG
  emblem + sky label + variant flavor tag such as `"+15% bite charm"` or
  `"Cozy awning"`, and on active Fishing skies a compact coastal-gold
  `.minigame-weather-boost` callout from pure `minigameFishBoostTag` via
  `fishWeatherBonus` such as `"★ +50% Koi · Starfish"` in Rainbow Sunshower or
  `"★ +55% Jelly · Starfish"` in Twilight Fireflies, strictly hidden on Taco
  Truck and `"clear"` skies, Milestone 512). Its gallery states
  (`src/dev/fish-gallery.ts`) are `arcade-fish-aim`, `arcade-fish-reeling`, and
  `arcade-fish-catch`.
- Chef Mateo's Taco Truck Kitchen (`taco_chef_calm.mateo_shop` in
  `content/story/main.ink`, choice 1 `Help run the Taco Truck kitchen!`, keeping
  choice 0's 4-coin crispy taco snack unchanged) opens via `play: taco 0`, free.
  `state.arcade` is then `TacoGame` (`src/core/taco.ts`, phases `ready`,
  `serving`, `order-clear`, `result`). When opened, `newTaco` deterministically
  draws `orders` (3) distinct customers from `taco.customers` in
  `content/arcade.json` (parsed by `parseArcade` in
  `src/content/arcade-parsers.ts`) and 3 topping recipes (`orderSizes`
  `[3, 4, 5]`, capped at `[3, 4, 4]` under Gentle Timing) with no 3 identical
  toppings in a row. During `ready`, fresh `cancel` exits cleanly (`arcade:
  null`) and fresh `confirm` starts the lunch shift (`shiftTicks` 1080 = 18 s,
  widened to 1620 = 27 s under Gentle Timing). During `serving`, fresh
  directional edges map directly to the 4 toppings (`up` `beans`, `right`
  `cheese`, `down` `salsa`, `left` `avocado`): matching the next ticket step
  advances `stepIndex`, adds +10 score, and emits `taco-top`; a wrong topping
  increments `mistakes`, sets `oopsTicks` (20) for a gentle wobble without
  resetting progress, and emits `taco-oops`. Completing an order adds +25
  bonus, enters `order-clear` (`clearTicks` 42), and emits `taco-order`. Serving
  all 3 orders (or timing out) enters `result`, awarding `coinsPerOrder` (5)
  coins per order (+5 spotless bonus for 3/3 with 0 mistakes -> up to 20 coins)
  and 1 snack for 2+ orders or 2 snacks for a spotless 3/3 shift (emitting
  `prize-won` on spotless shifts alongside standard `coin` / `item` cues), while
  the soundtrack plays `"taco"` ("Mateo's Fiesta Truck", unducked over
  `"town-breeze"` ambience, fresh-starting at bar 1).
- The Taco Truck close-up (`src/ui/taco.ts`, laid out by `layoutTaco` in
  `src/ui/taco-layout.ts`, styled in `src/ui/taco.css`, loaded on demand in
  `hills` via `ensureTacoOverlay` in `src/shell/assets.ts`) renders the painted
  serving counter (`public/assets/arcade/taco-truck.{webp,json}`, parsed by
  `parseTacoCalibration`), the 6-item ingredient atlas
  (`public/assets/arcade/taco-ingredients.{webp,json}`: `shell`, `beans`,
  `cheese`, `salsa`, `avocado`, `lime`), the top-left hanging customer order
  ticket (enriched in `src/ui/taco-stage.ts` & `src/ui/taco.css` with zero-churn
  expression-reactive circular watercolor bust medallions via pure
  `tacoCustomerCastId` & `tacoCustomerExpression` for `Sue`, `Jordan`, `Buster`,
  `Ranger Fern`, `Dad`, `Rosie`, and `Chef Mateo` on `ready`/`result`, reacting
  live across `neutral`, `determined` on the final topping, `surprised` on an
  `oops`, `worried` when `Math.ceil(timeLeft / 60) <= 6` s, and beaming `happy`
  on both `.taco-ticket-avatar` and `.taco-banner-avatar` beside `ORDER UP! ★`,
  hiding cleanly for non-atlas customers and enforcing strict §1.2 Milo secrecy,
  Milestone 531), top-right shift timer/orders/score pill (plus touch-aware Leave pill
  during `ready`), center live layered taco assembly on the woven placemat with
  star-lime garnish and `ORDER UP! ★` ribbon on clear, four direct-click /
  direct-tap painted topping bowls (`onPickTopping` via
  `createTacoToppingHandler`; both `.taco-escape` and `.taco-bowl` `<button>`
  controls pair `pointerdown` with WCAG 2.1.1 VoiceOver / Switch Control
  `click` (`event.detail === 0`) and focused `Enter`/`Space` `keydown`
  activation matching `src/ui/fish.ts` with zero double-firing on mouse/touch,
  Milestone 361 / Track E19CI), and the bottom counter caption bar (formatting
  through `adaptHintForInputMode` on gamepad so `"Press Confirm"` becomes
  `"Press A"` and `"Up Beans · Right Cheese · Down Salsa · Left Avocado."`
  becomes `"D-Pad ↑ Beans · → Cheese · ↓ Salsa · ← Avocado."` live while leaving
  keyboard and touch copy untouched, Milestone 218 / Track E19K). Its gallery
  states (`src/dev/taco-gallery.ts`) are `arcade-taco-serving` and
  `arcade-taco-clear`; `renderInfo().arcade` reports `TacoInfo` (`game: "taco"`,
  `phase`, `stage`, `ticket`, `hud`, `shell`, `bowls`, `orderBanner`, `served`,
  `totalOrders`, `orderIndex`, `stepIndex`, `timeLeft`, `score`, `front`).
  Recorded run `new-game/taco.json` (`tools/sim/record-taco.ts`, chaining from
  `new-game/m81-festival.json`) plays a spotless 3/3 shift (`+20 coins`,
  `+2 snacks`) and is verified in `tests/unit/taco-replay.test.ts` and
  `tests/e2e/taco.spec.ts` (real keys + direct mouse bowl click `@smoke`).
- Complete 7-of-7 Minigame Steam Deck / Gamepad Adaptive Hint Parity
  (Milestone 222): all 7 minigame renderers (`claw.ts`, `skee.ts`, `mole.ts`,
  `comet.ts`, `cook.ts`, `fish.ts`, `taco.ts`) accept the uniform
  `render(view, record?, inputMode = "keyboard")` signature, and both
  `createArcade` (`src/ui/arcade.ts`) and `renderOverlays` (`src/shell/assets.ts`)
  forward live `inputMode` to all 7. `adaptHintForInputMode`
  (`src/ui/battle-checks-helpers.ts`) leaves keyboard copy 100% byte-identical
  while adapting gamepad copy across every minigame (`"Hold to ..."` ->
  `"Hold A to ..."`, `"Press to ..."` -> `"Press A to ..."`, `"Tap to ..."` ->
  `"Tap A to ..."`, `"Confirm"`/`"Space"`/`"Z"` -> `"A"`, `"Esc"` -> `"B"` for
  escape/leave pills such as `"B · Pack up"` / `"B · Leave"`, `"Left / Right"` /
  `"Arrows"` -> `"Stick / D-Pad"`, and Comet Cruise's playing hint -> `"Catch
  the stars with Stick / D-Pad and dodge space rocks!"`). `layoutComet`
  (`src/ui/comet-layout.ts`) also adapts its lane keycaps from `"←"` / `"→"` on
  keyboard to D-Pad `"◀"` / `"▶"` on gamepad (matching `layoutTaco`), while
  `layoutMole` keeps `"Z"` -> `"A"` on its center hole. Verified by
  `tests/unit/milestone-222.test.ts` and `tests/e2e/milestone-222.spec.ts`.
- Direct mouse & touch pointer play across all 6 minigames (Milestones 127 and
  128): `createClaw`, `createFish`, `createCook`, `createSkee`, `createComet`,
  `createArcade`, and `createShellAssets` accept an optional
  `onConfirmHold?: (held: boolean) => void` callback bound via the shared
  sticky-proof `bindPointerHold` helper (`src/ui/pointer-hold.ts`), releasing
  automatically when hidden (`view === null`), on pointer end / lost capture,
  or on window blur. `createComet`, `createArcade`, and `createShellAssets`
  also accept an optional `onLaneStep?: (delta: -1 | 1) => void` callback
  wired to `touch.tapArrow({ x: delta, y: 0 })`: during `playing`, clicking or
  tapping `.comet-key.is-left` / `.comet-key.is-right` or the three horizontal
  lanes of `.comet-field` (`resolveCometLaneStep`) steps the rocket one lane
  toward the target, while pressing `.comet-machine` in `ready` or `result`
  emits confirm through `bindPointerHold`. Only the visible close-up stage
  (`.arcade-machine`, `.comet-machine` + `.comet-key`, `.fish-stage`,
  `.cook-machine`, `.skee-frame`, alongside Boop-a-Mole's clickable holes)
  enables `pointer-events: auto; cursor: pointer; touch-action: none;` so
  `.touch-controls` buttons outside each close-up remain unobstructed and
  gallery baselines stay pixel-identical.
- Minigame & UI micro-animation polish (Milestone 73, extended with
  `:root[data-reduced-motion="on"]` in-game parity and Safari/iOS press-and-hold
  `user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;`
  hygiene in Milestone 140; all CSS transitions and keyframes guarded by both
  `@media (prefers-reduced-motion: reduce)` and `:root[data-reduced-motion="on"]`): Claw Machine
  tug wiggle and sliding/returning pendulum tilt; Skee-Ball contact shadow
  lifting while hopping and bouncy `.skee-pop` entrance; Boop-a-Mole boop squash
  (via CSS `scale` without clobbering `translateY`) and bouncy `.mole-pop`
  entrance; Comet Cruise scrolling starfield during live `playing` and bumped
  rocket glow/wobble (paused in `.gallery-body` so gallery measurements stay
  exact); Clubhouse Microwave deterministic turntable oval sway while cooking
  and celebratory pop on `ding`; smooth choice/command/title transitions,
  `.touch-button:active` tactile squash, and subtle inner-label float on
  `.sticker-prompt` keeping its arrow tip anchored. Universal desktop tactile
  hover feedback (`@media (hover: hover) and (pointer: fine)` so touch devices
  never stick) and WCAG 2.4.7 `:focus-visible` rings (`3px solid #6b9e56`) apply
  across Title (`src/ui/title.css`), Dialogue (`src/ui/sticker.css`), Battle
  (`src/ui/battle.css`), and Journal (`src/ui/journal.css`) with zero resting
  pixel changes and full `@media (prefers-reduced-motion: reduce)` +
  `:root[data-reduced-motion="on"]` hover-transform suppression parity
  (Milestone 169).
- Tactile Minigame Personal Bests & Die-Cut Arcade Score Popups (Milestone 112,
  extended to Clubhouse Microwave in Milestone 118, Claw Machine popups in
  Milestone 137, and Chef Mateo's Taco Truck Kitchen personal bests in
  Milestone 163):
  persistent local personal bests (`src/platform/minigame-records.ts`, stored
  outside the save slot via `@capacitor/preferences` under
  `"cloverhollow-records"` with keys `skee`, `mole`, `comet`, consecutive
  fishing catch streak `fish`, cumulative Golden Dishes cooked `cook`, and Taco
  Truck Kitchen high score `taco`, cleanly upgrading legacy 4-key and 5-key
  JSON with `cook: 0` / `taco: 0`; zero `src/core` changes and zero save-version
  bump) and live Paper-Mario die-cut arcade score popups (`src/ui/arcade-popups.ts`
  and `src/ui/arcade-popups.css`). Pure classifiers (`classifySkeePopup`,
  `classifyMolePopup`, `classifyCometPopup`, `classifyFishPopup`,
  `classifyCookPopup`, `classifyClawPopup`, `classifyTacoPopup`) stay silent on
  initial open, reset, or static `ui-gallery` renders, and spawn crisp
  `#47321f`-inked `.arcade-popup` pills (`+N`, `+50!`, `+100 ★!`, `BOOP! +2`,
  `★ +1`, `NICE CATCH!`, `★ RARE!`, `★ GOLDEN!`, `GOT IT! ★`, `TUG!`,
  `★ PRIZE!`, `ORDER UP! ★`, `★ SPOTLESS!`) in the upper-right margin inside
  `.arcade-popups` (`aria-live="polite"`, `aria-atomic="false"`, Milestone 138)
  on live gains or minigame clear/prize transitions.
  When a live round enters `phase === "result"`, the minigame renders a die-cut
  `.arcade-best-badge` pill (`★ NEW BEST! <best>` in gold when beating a
  non-zero record, or `Best: <best>` in warm cream otherwise) in the vacated
  HUD/escape slot (centered on the mint bezel above the glass in `src/ui/cook.ts`
  and centered on the striped awning header in `src/ui/taco.ts`);
  static gallery callers omit the optional second `record`
  argument so gallery baselines stay pixel-identical. In Milestone 456, all 6
  score-tracked Valley Games (`skee`, `mole`, `comet`, `cook`, `fish`, `taco`)
  also display a sleek die-cut top-center **Star-Trophy Result Ribbon**
  (`.arcade-trophy-pill`, `role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`, `pointer-events: none`, `src/ui/arcade-trophy.{ts,css}`
  routed into `ui-minigames` and wired into `src/ui/arcade.ts` &
  `src/shell/assets.ts`) powered by pure `evaluateMinigameTrophy`
  (`src/platform/minigame-ledger.ts`): it shows the Game Host's circular
  watercolor bust medallion (`Mr. Pip` `arcade-keeper`, `Fae` `fae`, `Ms. Coral`
  `lifeguard`, `Chef Mateo` `taco-chef`, expression-reactive via
  `gameHostExpression`), 3 star pips (`role="img"`, `aria-label="N of 3 stars"`),
  game title, and next-star goal pill (`Next ★: ...` or radiant butter-gold
  `.is-champion` `★ Champion!` at 3 stars), staying strictly hidden whenever
  `record === null` or outside `phase === "result"` so all 99/99 `ui-gallery`
  and legacy minigame baselines remain pixel-identical. In **Milestone 508**,
  `evaluateMinigameTrophy` widens cleanly to all 7-of-7 `ValleyGameId`s
  (adding `"claw"` with optional `prizesTotal`), `resolveArcadeOutcome`
  (`src/shell/feedback.ts`) emits `{ best: owned, isNewBest: owned > prevOwned }`
  when Claw Machine enters `phase === "result"` with `owned > 0` prizes, and
  `createArcadeTrophyPill` / `createArcade` / `renderOverlays` forward optional
  `prizesOwned` and `world.arcade.prizes.length` so Claw Machine completes
  7-of-7 Valley Games with Mr. Pip's circular watercolor medallion, golden star
  pips (`1..5 -> 1★ / Next ★: 6 prizes`, `6..12 -> 2★ / Next ★: 13 prizes`,
  `13+ -> 3★ / ★ Champion!`), and zero diff on unowned or static gallery views.
  In **Milestone 535**, active Arcade play across all 4 Cloverhollow Arcade
  cabinets (`skee`, `mole`, `comet`, `claw`) displays a compact upper-right
  **Live Arcade Challenger Pace Pill** (`.arcade-challenger-pill`,
  `role="status"`, `aria-live="polite"`, `aria-atomic="true"`,
  `pointer-events: none`, `src/ui/arcade-challenger.{ts,css}` routed cleanly
  into `ui-minigames` and wired into `src/ui/arcade.ts` and `src/shell/assets.ts`
  without touching `skee.ts`, `mole.ts`, `comet.ts`, or `claw.ts`), completing
  live expression-reactive watercolor medallion & W3C ARIA 1.2
  `role="progressbar"` craft across all 7-of-7 Valley Minigames: powered by pure
  `projectArcadeChallenger` reading canonical 3-Star thresholds via
  `evaluateMinigameTrophy`, it shows Fae's live expression-reactive circular
  watercolor medallion (`"neutral"` on `ready`, `"determined"` while actively
  playing/charging, `"worried"` on final ball/try/moles/stars before 1 Star,
  `"happy"` at 1–3 Star pace or Claw win anticipation), live star rank pips
  (`☆☆☆`..`★★★`), next star target (`Next ★:`..`Next ★★★:` or golden
  `★ 3-Star Pace!`), and an emerald-to-gold `role="progressbar"` pace meter
  filling smoothly from `0` to the 3-Star threshold (`aria-valuemin="0"`,
  `aria-valuemax`, `aria-valuenow`, `aria-valuetext`, `aria-label`, turning
  radiant gold `.is-champion` at 3-Star pace), hiding cleanly on
  `phase === "result"` when `.arcade-trophy-pill` takes over and strictly hidden
  on `fish`, `cook`, `taco`, overworld, battle, and Photo Mode.
  All popup, badge, challenger-pill, and trophy-ribbon animations respect both
  `@media (prefers-reduced-motion: reduce)` and
  `:root[data-reduced-motion="on"]`.
- Minigame `Cancel` (`X` / `Escape` / Gamepad `B`) exit ergonomics
  (`src/core/{claw,skee,mole,comet,cook,fish}.ts`, Milestone 141): across all
  six minigames, a fresh `cancel` edge press during `phase === "result"`
  matches `confirm` (finishing any still-typing reveal line first, then
  closing the minigame cleanly). In the free Clubhouse Microwave (`cook`), a
  fresh `cancel` edge press during `phase === "ready"` also closes the
  microwave cleanly without cooking (matching free Bubblegum Bay Fishing's
  `aim` / `waiting` cancel exit), while paid arcade machines (`claw`, `skee`,
  `mole`, `comet`) never exit on `ready` so players cannot accidentally forfeit
  spent coins.
- **Universal 7-of-7 Minigame WCAG 4.1.3 & iOS VoiceOver Accessibility Parity
  (`src/ui/{claw,skee,mole,comet,cook,fish,taco}.ts`, Milestone 225 / Track
  E19O):** Every minigame overlay (`claw`, `skee`, `mole`, `comet`, `cook`,
  `fish`, `taco`) declares `role="dialog"` and `aria-modal="true"` alongside
  its descriptive `aria-label`, and marks its live phase/hint caption node
  (`.arcade-plate`, `.skee-plate`, `.mole-plate`, `.comet-marquee`,
  `.cook-front-text`, `.fish-front-text`, `.taco-front-text`) with
  `aria-live="polite"` and `aria-atomic="true"` so phase transitions, fishing
  bites, taco orders, and microwave cues announce cleanly to desktop screen
  readers and iOS VoiceOver with zero CSS or layout changes.
- **Clubhouse Magical Garden & Fae's Inventor Workbench (Milestone 243, Track E8, Art Wave B4):**
  - Pure deterministic garden engine (`src/core/garden.ts`, pure zero-cycle
    `src/core/garden-catalog.ts` extracted in Milestone 326 / Track E19BO for
    declarative seed/bloom/snack/upgrade catalog types, constants, type guards,
    bed constructors, and read-only lookup helpers with identical `===`
    re-exports keeping `src/core/garden.ts` `< 460` lines,
    `src/core/garden-catalog.ts` `< 240` lines, and every non-`types.ts`
    `src/core/*.ts` module `<= 620` lines; `content/garden.json`,
    parsed strictly by `src/content/garden-parsers.ts`): 4 wooden planter beds
    along the Clubhouse's outer lower-left deck terrace (`CLUBHOUSE_GARDEN_BED_ANCHORS`
    at `(412, 650)`, `(456, 675)`, `(500, 700)`, `(544, 725)`, rendered live by
    `src/render/clubhouse-garden-render.ts` from
    `public/assets/props/clubhouse-garden/clubhouse-garden.{webp,json}`, recipe
    `art/recipes/clubhouse-garden.json`, builder `tools/art/build-clubhouse-garden.ts`).
    Supports 4 biome seeds bought at Grocer Pippin / Plaza Grocery (`garden_seed_stall`
    in `content/story/town/shops.ink` once `clubhouse_claimed`) or Fae's Clubhouse
    Seed Jar: `sunberry` (2 calms -> `sunberry` bloom + Golden Sunberry treat),
    `bubblegum-mint` (2 calms -> `mint-leaf` bloom + trail snack),
    `snowdrop-clover` (3 calms -> `frost-clover` bloom + Maple Pine Brittle), and
    `starlight-berry` (3 calms -> `starlight-petal` bloom + Golden Sunberry treat).
  - Stages progress strictly deterministically (`empty -> seedling -> sprout -> blooming`)
    with ZERO `Date` or wall-clock timers via `advanceGardenOnCalm` (every battle calm
    in `src/core/sim.ts`), `advanceGardenOnChapter` (story chapter milestones), and
    `waterBed` (one `+1` growth boost per calm/chapter cycle). Harvesting yields `+2`
    bloom ingredients into `state.garden.blooms` plus direct inventory treats/snacks.
  - Pure Inventor Workbench (`src/core/workbench.ts`, `src/ui/workbench.ts`,
    `src/ui/workbench-panels.ts`, `src/ui/workbench.css`, composed with Decor Picker
    via `mountClubhouseHub`): opened from `club-workbench` (`club_workbench`) or
    `club-magical-garden` (`club_magical_garden`) in `content/areas/clubhouse.json`
    via `# open-workbench[: garden|workbench]`, with Milestone 246 (Track E19Z)
    adding `stepWorkbenchTab` wrapping cleanly across `"garden"`, `"snacks"`, and
    `"upgrades"` via `[`/`]` or `PageUp`/`PageDown` on keyboard and `LB`/`RB` on
    Steam Deck / Gamepad (`ShortcutDecorControl.stepTab` in
    `src/shell/input-shortcuts.ts`, firing `"atlas-pin"` foley + light haptic and
    focusing `.workbench-tab[aria-selected="true"]`), Milestone 285 (Track E19AQ)
    extending `handleKeydown` in `src/ui/workbench.ts` with universal `KeyB`
    dismissal alongside `Escape` / `Backspace` / `KeyX` (matching Room Decor
    Picker and all 9 Journal modals), and Milestone 277 mounting
    a `38 px` (`30 px` on phone) circular smiling **Fae** watercolor portrait
    medallion (`createPortraitMedallion("fae", "happy", { size: 38, className:
    "workbench-header-medallion" })`, preloaded via `preloadPortraitMedallions()`
    on open) left of the header title, letting Fae combine harvested
    blooms, Fish & Star Scraps (`availableStarScraps`: calmed critters + caught fish
    + stickers minus spent), and coins into:
    - 4 Magical Crafted Snacks (`starberry-mac`, `fizzy-mint-cocoa`,
      `snowdrop-shortbread`, `golden-dino-nuggets`) stored in `state.treats`,
      surfaced in Journal & Battle Treat Tray, restoring full leaves (`energy: 99`)
      plus high Calm and `+1`/`+2` bonus battle Sparkle (`src/core/battle-assists.ts`).
    - Tier 2 & Tier 3 Tool Upgrades stored in optional `state.toolTiers` (exact
      baseline at Tier 1 for zero drift):
      - **Prism Lantern** (`lantern` T2: wider `700x610` golden-lavender beam `0xd9b8ff`,
        `+35%` reveal range, `+4 px` prism mirror/receiver hit forgiveness, `1.25x` beam
        width, and `236 px` overworld First-Strike range; T3: `860x740` shimmer pulse
        `0xf0ccff`, `+75%` reveal range, `+260` glow visibility, `+8 px` prism alignment
        forgiveness, `1.5x` beam width, and `306 px` overworld First-Strike range in
        `src/render/lantern-layer.ts`, `view-projections.ts`, `puzzles-render-fx.ts`,
        `puzzles-queries.ts`, and `encounter.ts`, Milestone 260 / Track E22).
      - **Star-Weave Lasso** (`lasso` T2: `+35%` overworld grapple/miss reach, faster
        snap recovery (`swingTicks 13`, `actionTicks`/`missTicks 9`), `257 px` overworld
        First-Strike range, and `+8` battle calm; T3: `+65%` grapple/miss reach,
        `swingTicks 11`, `actionTicks`/`missTicks 7`, `314 px` overworld First-Strike
        range, `+15` battle calm, `+1` battle Sparkle, and `+2` overworld snag coins in
        `puzzles.ts`, `encounter.ts`, and `battle-assists.ts`, Milestone 260 / Track E22).
      - **Harmony Flute** (`flute` T2: `+12` battle calm, `+1` leaf, `+1` Sparkle,
        `+35%` bell radius on both Flute key and Confirm prompt, `311 px` overworld
        First-Strike soothe range, faster `14`-tick Flute Wheel wrong recovery, `1`
        sliding-window grace note, and `+8%` battle `echo` timing forgiveness; T3: double
        flute-friend assist charm allowing 2 flute assists per battle via
        `battle.fluteUses`, `+20` calm, `+2` leaves, `+60%` bell radius on Flute key &
        Confirm prompt, `368 px` overworld First-Strike soothe range, `10`-tick wrong
        recovery, `2` grace notes, and `+15%` battle `echo` timing forgiveness in
        `battle-assists.ts`, `battle-view.ts`, `puzzles.ts`, `puzzles-queries.ts`, and
        `encounter.ts`, Milestone 260 / Track E22).
  - Save safety (`src/core/save.ts`): `garden?: GardenState`, `toolTiers?: ToolTiers`,
    and `seedPouch?: Record<string, number>` are optional on `State`, normalized to
    `undefined` when untouched, and strictly validated under current `SaveData.version = 11`
    (introduced without breaking legacy `v10` saves, which upgrade seamlessly to `v11`,
    keeping all 77 recorded sim scripts bit-identical).
  - Workbench craft polish, overlay hygiene & Sunshower Garden Dew synergy (Milestone 246):
    `src/ui/qa.css` hides `.qa-touch-trigger` under `:root[data-workbench="open"]`;
    `src/ui/ribbon-toast.css` hides `.ribbon-toast` under `:root[data-workbench="open"]`
    and `:root[data-defeat="open"]`; `src/ui/workbench.css` scopes button `:hover`
    states to `@media (hover: hover) and (pointer: fine)` while keeping `:focus-visible`
    and `-webkit-touch-callout: none` across interactive buttons/tabs; and inside the
    Magical Garden tab (`src/ui/workbench-panels.ts`), when live Whispering Woods weather
    (`weatherForArea("woods", state.tick, getCozyWeatherMode())`) grants
    `gardenDewBonus > 0` (`sunshower`), a pastel sky-blue die-cut `.workbench-dew-pill`
    (`data-weather="sunshower"`, zero `<text>` SVG droplet+sparkle) displays
    `"☀ Rainbow Sunshower · +1 Garden Dew"` (omitted cleanly when `gardenDewBonus === 0`).
  - One-tap Quick Garden Care bar & live Workbench tab readiness badges (Milestone 354):
    pure zero-cycle `src/ui/workbench-actions.ts` & `src/ui/workbench-actions.css`
    (routed into `ui-overlays`) export `waterAllBeds`, `harvestAllBeds`,
    `workbenchTabReadiness`, `workbenchTabBadgeSpec`, `buildGardenQuickBar`, and
    `applyWorkbenchTabBadge`. Inside `buildGardenPanel` (`src/ui/workbench-panels.ts`),
    whenever at least one planted bed is waterable or blooming, `.workbench-quickbar`
    (`role="group"`, `aria-label="Quick garden care"`) mounts between `.workbench-dew-pill`
    and `.workbench-bed-grid` with pastel one-tap `💧 Water All (N)`
    (`data-wb-quick="water-all"`, preserving Rainbow Sunshower `+1 Dew` per watered bed
    and firing `"garden-water"` foley) and `🌸 Harvest All (N)`
    (`data-wb-quick="harvest-all"`, granting full bloom yields + bonus treats and firing
    `"tool-sparkle"` foley), hiding cleanly when all beds are empty or cared for. Inside
    `src/ui/workbench.ts`, all 3 Workbench tabs (`Magical Garden`, `Craft Snacks`,
    `Tool Upgrades`) show live pastel `.workbench-tab-badge` pills (`N Ready` /
    `N Thirsty`, craftable snack count, `N Ready` tool upgrades) paired with non-redundant
    VoiceOver `aria-label` suffixes and `data-wb-quick` keyboard/gamepad focus restoration,
    with `>= 44 px` touch buttons under `:root[data-touch="on"]`, `@media (hover: hover)
    and (pointer: fine)` zero-sticky-hover, `#6b9e56` `:focus-visible`, dual Reduced Motion
    parity, and `-webkit-touch-callout: none`.
  - Inventor Workbench Tactical Crafting Guide — Spoiler-Safe `"♥ Loved By"` Snack Scout &
    Live Spatial-Puzzle Mastery Bars (Milestone 394): pure zero-cycle
    `src/ui/workbench-intel.ts` & `src/ui/workbench-intel.css` (routed cleanly into
    `ui-overlays`, wired into `src/ui/workbench-panels.ts` `< 250` lines with zero edits to
    `src/ui/workbench.ts` or `src/ui/workbench.css`) export `snackFavouriteScout`,
    `toolPuzzleMastery`, `buildSnackLoversStrip`, and `buildToolPuzzleBar`. Inside
    `buildSnacksPanel`, every crafted snack card mounts a blush-cream `.workbench-lovers-row`
    (`data-known-count`) below `.workbench-stat-row` revealing only calmed friends whose
    stickers Fae has earned (`Loved by <names>` or `Loved by <up to 3 names> + N more`, or
    `Loved by N critters · calm critters to reveal!` when none are calmed) while strictly
    counting `"hooded-kid"` toward `hiddenCount` whenever `milo_revealed !== true`
    (`spec.md` §1.2 secrecy). Inside `buildUpgradesPanel`, every tool upgrade card mounts a
    sage-to-gold `.workbench-tool-puzzles` (`role="progressbar"`, `aria-valuemin="0"`,
    `aria-valuemax`, `aria-valuenow`, `aria-label`, radiant gold `.is-complete` + `★ N/N`
    when all matching puzzles are solved) projecting live `evaluatePuzzleLedger` progress
    across all 37 authored spatial puzzles (`Lantern`: `Prism & UV Puzzles`, `16`; `Lasso`:
    `Lasso Puzzles`, `11`; `Flute`: `Harmony Flute Puzzles`, `12`) with compact
    `@media (max-height: 500px)` phone fit, `@media (hover: hover) and (pointer: fine)`
    zero-sticky-hover, `#6b9e56` `:focus-visible`, dual Reduced Motion parity, and
    `-webkit-touch-callout: none`.
  - Magical Garden one-tap `🌱 Plant All`, ARIA 1.2 planter growth progressbars, and
    Tool Upgrades `EXPLORER GEAR MASTERY` banner (Milestone 497): `src/ui/workbench-actions.ts`
    & `src/ui/workbench-actions.css` export pure `countPlantableBeds(world, state)` and
    round-robin `plantAllEmptyBeds(world, state)` (`plantSeed` in slot order across
    available pouch seeds), prepending an explicit `type="button"` sprout-mint
    `🌱 Plant All (N)` button (`.workbench-quick-btn.is-plant`, `data-wb-quick="plant-all"`,
    `>= 44 px` touch height under `:root[data-touch="on"]`) inside `.workbench-quickbar`
    whenever empty beds and owned seeds exist (hiding cleanly when none can be planted).
    `src/ui/workbench-garden.ts` gives every planted bed's `.workbench-pips` container
    W3C ARIA 1.2 `role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`,
    and `aria-label` semantics while marking decorative pip circles `aria-hidden="true"`.
    `src/ui/workbench-intel.ts` & `src/ui/workbench-intel.css` export `ExplorerGearMastery`,
    pure `evaluateExplorerGearMastery(world, state)` (`N/9` tiers across `TOOL_IDS` plus
    `evaluatePuzzleLedger` count `N/37`), and `buildExplorerGearBanner(world, state)`
    prepended above `.workbench-upgrade-grid` in `src/ui/workbench-panels.ts`: a warm
    butter-sage `.workbench-gear-banner` (shifting to radiant gold `.is-complete` at `9/9`)
    pairing Jordan's circular smiling painted watercolor medallion
    (`createPortraitMedallion("jordan", "happy", { size: 32, className: "workbench-gear-jordan" })`,
    `24 px` phone), `EXPLORER GEAR MASTERY` eyebrow, live `N/9 Tiers · P%` (or
    `★ 9/9 All Tier-3 Mastered!`) pill, live `🧩 N/37 Puzzles` chip, and sleek emerald-to-gold
    `role="progressbar"` meter (`.workbench-gear-meter`).
  - Craft Snacks `MAGICAL SNACK KITCHEN` banner completing 3-of-3 Clubhouse Workbench tab
    banners (Milestone 499): `src/ui/workbench-intel.ts` & `src/ui/workbench-intel.css` export
    `SnackKitchenSummary`, pure `evaluateSnackKitchen(world, state)` (`craftableCount/recipesTotal`,
    `carriedTotal`, `bloomKindsStocked/bloomKindsTotal`, `percent`, `allReady`), and
    `buildSnackKitchenBanner(world, state)` prepended above `.workbench-snack-grid` in
    `src/ui/workbench-panels.ts`: a warm blush-cream `.workbench-snack-banner` (shifting to
    radiant gold `.is-complete` when all recipes are craftable) pairing Sue's circular smiling
    painted watercolor medallion (`createPortraitMedallion("sue", "happy", { size: 32, className: "workbench-gear-jordan" })`,
    `24 px` phone), `MAGICAL SNACK KITCHEN` eyebrow, live `N/4 Ready to Craft` (or
    `★ All 4 Recipes Ready!`) pill, live `🍪 N in Pack` chip, and sleek rose-to-gold
    `role="progressbar"` Bloom Pantry Readiness meter (`.workbench-snack-meter`).

## 9. Journal and stickers
- Experience is saved as XP for Fae and each party member. A member's level is
  read from `content/levels.json` (cap 99), and the journal presents level, XP
 progress, Power, Magic, Life (5 at level 1, +1 every 3 levels), and Guard;
  friends show their Power and Magic command stats. Each `.journal-member` card
  also displays `.journal-member-skills` chips (`src/ui/journal.ts`,
  `src/ui/journal-skills.ts`, `src/ui/journal.css`, exposed as `role="list"`
  with `aria-label="Learned skills"` and `role="listitem"` chips, Milestone 291
  / Track E19AS) listing every learned Attack and Spell (`.journal-skill-chip`,
  tinted by `data-skill-kind` with `· N MP` on spells) plus a dashed
  `.journal-skill-next` teaser (`Next Lv N: <Skill>`, with `aria-label`
  `"Next <kind> unlocks at Level N: <Skill>"`) whenever a higher-level skill
  remains locked.
- The Milestone 66 balance route is deliberately careful rather than a grind:
  Fae calms each recurring critter that chases her once per visit on the story
  route. The headless balance check requires ordinary area critters to be within
  one level of Fae on arrival, and named encounters (mini-bosses and the hooded
  kid) to be no more than two levels ahead. There are no chapter-end exemptions.
- The journal is the pause menu: Notes (current goals, written from Ink), a
  Sticker album, and a painted MAP page. The map labels all seven lands, shows
  `???` only for lands with an unmet `revealVariable` (currently the Hills and
  sealed Enchanted Forest), puts a bobbing gold star over Fae's current land,
  and leads each
  stop's name with the bus line's sign (lands with `busStop`). It is
  presentation only, outside the core state and saves. The journal's view
  carries each land's display name (`mapLandName` in `src/core/journal.ts`,
  `???` while the forest is sealed), and the page shows it as given.
- Stickers are collectibles and rewards.
- Core: `journalOpen` in state. A menu press (J or the journal button) opens
  it when no dialogue, battle, or door transition is running; a menu or cancel
  press (or the book's close button, which sends cancel) closes it. While it's
  open Fae is frozen, doors, battles, and interactions don't fire, and the
  party keeps settling.
- Notes: the `journal` Ink knot lists every note that applies, newest first:
  on top, what's waiting at the clubhouse (cold strawberries in the fridge,
  then the ripe garden; Milestone 43); the playing field's footbridge laid
  down, the hooded kid's stash, the swing across the creek and the lever up
  on the post, the fizzy squirrel, and recess (Milestone 39); Ms. Willow's
  flute, the bluebird's note, the mallet given back, the bird with the
  mallet, how the class song starts, the scribbled song, and music next
  (Milestone 38); Coach Ash's lasso, once he has his things back; while Fae
  hunts for them, the stopwatch and the clipboard both found, the fizzy pup with his
  stopwatch, and where the clipboard is (somewhere up high, stuck on the hoop,
  then the lasso lent), and the kid knocking over his cart and running out
  the back door; time for PE; the locked gym doors, once Fae has tried them,
  until PE; the kid in the purple hood running off toward the gym; story
  time, until the glimpse; the way back to school for story time, until it
  starts; once Mr. Pip is calm, his fizzy soda from the kid in the purple hood and the
  scribbled-out Star Racer initials; before that, once the clubhouse is
  claimed, its note sending Fae to the arcade; the garden planted and the
  fridge fixed (Milestone 43), else the clubhouse claimed; the
  hooded kid's glowing trail toward the Whispering
  Woods; the grumpy gull; Jordan's lantern and the secret trail only it
  shows; Jordan on the team; the Cliffside Trail's bunnies and squirrels
  calmed (one of each); after the ride, Pinecone Pass's snow, lodge, cocoa,
  and the hooded kid somewhere up there; before the ride, once a bluebird is
  calm, the bus note; a calm bluebird's clue toward the mountains; Sue on the
  team; the purple hood's school name tag; while the club is open and Sue
  hasn't joined, the east road to Bubblegum Bay; the club password; the hall
  pass; a calm pup's purple thread toward the school; while only the
  fountain frog is calm, the purple fizz leading to the park; while Fae has
  coins, the bakery's snacks; the calm fountain frog; the kid in the purple
  hood from the notice board; then the morning plan. The troublemaker is
  always "a kid in a purple hood" (or "the hooded kid"), never named.
  `journalNotes(world, state)` runs it on a copy of the Ink state and keeps no
  result, so reading the journal never changes the story.
- Album: `content/stickers.json` (validated) holds the slot count and the
  catalogue (id, name, the critter whose atlas holds the art, and the frame):
  twenty-four stickers, one per species and one per mini-boss, in twenty-four
  slots, the town's four first.
  A sticker is owned when `state.stickers` has its id. The shell sets
  `data-journal="open"` while the book is open.

### 9.1 Journal layout
- The journal (`src/ui/journal.ts`, with right-page collection shelves — Stickers,
  Prizes, Arcade Bests, Fish Catch Book, and Keepsakes — modularized into
  `src/ui/journal-shelves.ts` in Milestone 237 / Track E19V, and the Field
  Treasures modal card modularized into `src/ui/journal-treasures-card.ts` and
  composed into `src/ui/journal-field-note.ts` in Milestone 238 / Track E19W so
  every `.ts` file in `src/ui/` stays strictly `< 600` lines) is a modal open
  book inside the safe area,
  above every other layer (`--z-journal`). The left page is NOTES: ruled notes
  in the order the game passes (newest first), an empty line ("Nothing yet.
  Look around!") when there are none, and scrolling only when they overflow.
  The right page is the STICKERS album: a 5-column grid (a phone's page
  shows two rows and scrolls to the rest, like the notes) where owned
  stickers
  show their atlas frame with a die-cut rim and their name, and unowned slots
  are dashed `?` outlines with no name.
- Fae's supplies sit at the right of the NOTES heading row: two small cream
  stickers with ink outlines, `Coins N` with a gold coin and `Snacks N` with
  a cookie (inline SVG, like the map's bus-stop sign). Once Fae has found at
  least one Star Gem (`starGemsFound(world, state).found > 0`), a pale lavender
  `Gems N/7` button pill (`button.journal-supply.journal-gems` with the faceted
  amethyst `gemIconSvg` from `src/ui/icons.ts`, pixel-identical at rest with
  `@media (hover: hover) and (pointer: fine)` lift and WCAG `:focus-visible`
  ring) appears beside Coins and Snacks on a dedicated second pill row under
  NOTES while the audio controls stay on the first row; when 0 gems are found,
  the pill is hidden and the original single-row heading layout is preserved.
  Clicking or activating `.journal-gems` (keyboard `Enter`/`Space`, gamepad `A`,
  mouse, or touch) opens the die-cut **Star Gem Field Ledger** modal
  (`src/ui/journal-gems-ledger.ts`, composed into `createJournalFieldOverlays`
  in `src/ui/journal-field-note.ts` and backed by pure `journalStarGems` /
  `StarGemId` / `StarGemEntry` in `src/core/journal.ts`, Milestone 171) listing
  all 7 valley Star Gems (`Amethyst`, `Aqua`, `Citrine`, `Frost`, `Prism`,
  `Amber`, `Clover`) in canonical `STAR_GEM_VARIABLES` order with faceted
  jewel-tinted SVG icons (zero `<text>` nodes), found locations/notes for
  collected gems, Grandpa Barnaby's gentle italic field hints for undiscovered
  gems, a `N/7` or golden `★ 7/7 COMPLETE!` header badge alongside a `36 px`
  (`28 px` phone) circular smiling **Grandpa Barnaby** watercolor bust curator
  medallion (`.journal-gems-curator`, `createPortraitMedallion("barnaby", "happy")`,
  shared responsive/reduced-motion/focus-visible `src/ui/journal-curator-medallions.css`,
  preloaded via `preloadPortraitMedallions()` on open, Milestone 322), polite atomic
  `aria-live="polite"` / `aria-atomic="true"` header count badge, a compact single-row
  `.journal-gems-toolbar` (`src/ui/journal-gems-filters.css`, zero edits to `journal.css`,
  Milestone 382) pairing `aria-pressed` filter pills (`All · 7`, `Found · N`, `Hidden · M`,
  pure `GEM_LEDGER_FILTERS`, `stepGemLedgerFilter`, `filterStarGems`, `emptyGemFilterMessage`,
  warm dashed `.journal-gems-empty` card when empty, `>= 44 px` touch height under
  `:root[data-touch="on"]`, unmodified `Digit1`–`3`, `[`/`]`, and `stepTab` Gamepad `LB`/`RB`
  cycling, resetting cleanly to `"all"` on `open()` & `clear()`) with a 7-pip **Rainbow Geode
  Charge Strip** (`.journal-gems-geode`, `role="progressbar"`, `aria-valuemin="0"`,
  `aria-valuemax="7"`, `aria-valuenow`, lighting each found gem pip in its exact jewel `color`
  and muting unfound pips in dashed cream), full keyboard 2D
  tile focus & scrolling parity (`role="list"` on `.journal-gems-grid`,
  `tabIndex = 0` + `role="listitem"` + descriptive `aria-label` + WCAG
  `:focus-visible` outline ring on every `.journal-gem-tile`, 2D
  `ArrowRight`/`ArrowLeft`/`ArrowDown`/`ArrowUp`/`Home`/`End` tile stepping
  with `scrollIntoView({ block: "nearest" })` and overflowing-card
  `applyModalScrollKey` parity, plus `PageDown`/`PageUp` scrolling and
  `Enter`/`Space` on the focused `×` close button, Milestones 204 & 235 / Track
  E19U), and clean dismiss on
  backdrop click, `×` close button (44×44 px), `Escape`, `X`, `B`, or Gamepad `B`
  restoring focus directly to `.journal-gems` and playing `card-open` /
  `card-close` UI foley via `onOverlayChange`.
- **Valley Merit Ribbons & Live Stitched Ribbon-Earned Toast** (Elevation Track
  E18B, Milestone 176, expanded to the **Grand 16-Ribbon Tapestry** in Milestone
  200 and **Full-World 20-Ribbon Tapestry** in Phase D, Owner-Unlocked §13):
  pure zero-DOM engine (`src/core/ribbons.ts` + extracted
  `src/core/ribbons-specs.ts`, both strictly `<= 520` lines) defining 20
  canonical full-journey achievements (`MERIT_RIBBON_IDS`: `first-friend`,
  `party-reunited`, `star-line-explorer`, `gem-scholar`, `master-angler`,
  `arcade-champion`, `taco-fiesta`, `sanctuary-guardian`, `neighborhood-hearts`,
  `alpine-stargazer`, `starlight-keeper`, `heart-collector`, `encore-star`,
  `cozy-decorator`, `puzzle-solver`, the 4 Act expansion mastery ribbons
  `mill-restorer`, `grotto-harmonist`, `cavern-trailblazer`,
  `canopy-dreamweaver`, and crowning 20th `valley-legend`) across
  categories `"story" | "explore" | "arcade" | "mastery"` with twin parity
  evaluators `evaluateMeritRibbons` (core world/state/records),
  `evaluateMeritRibbonsFromJournal` (rendered `JournalView` projection via
  `buildJournalView` in `src/shell/view-models.ts`, zero save-version or
  `sim.ts` changes), pure customization/trophy/puzzle counters
  (`countEncoreTrophies`, `countDecorCustomizations`, `countSolvedPuzzles`), and
  pure unlock diff helper `newlyEarnedRibbons(prev, next)`. Surfaced via a
  hand-stitched watercolor showcase modal (`src/ui/journal-ribbons.ts` +
  pure zero-cycle `src/ui/journal-ribbons-art.ts` + `src/ui/journal-ribbons.css`,
  composed into `createJournalFieldOverlays` in `src/ui/journal-field-note.ts`
  and mounted in `src/ui/journal.ts`) featuring hand-inked stitched rosette
  medallions (`createMeritRibbonEmblem` / `meritRibbonEmblemMarkup` /
  `createHeaderRibbonEmblem`, twin notched tails, dashed needlework ring,
  `heart`/`star`/`gem`/`wave`/`crown` motifs, zero `<text>` SVG nodes), an
  overlapping `30 px` (`24 px` phone) **Fae + Maddie** twin watercolor bust
  curator medallion stack (`.journal-ribbons-curators`,
  `createPortraitMedallionStack(["fae", "maddie"], "happy")` via
  `src/ui/journal-curator-medallions.css`, preloaded on open, Milestone 322), a
  balanced **5-column × 4-row Grand 20-Ribbon Tapestry**
  (`width: min(860px, calc(100% - 14px))`, fitting all 20 ribbons cleanly on
  `1280×720` desktop with zero vertical scroll and 5-column horizontal fit on
  `874×402` phone, wrapping to 2-column scrollable on narrow `<= 720 px`
  viewports via `ribbonGridColumnCount`, Milestone 360) with a single-row
  `.journal-ribbons-filters` pill bar (`role="group"`,
  `aria-label="Filter Valley Merit Ribbons"`, 3 `aria-pressed` pills
  `All · N`, `Earned · N`, `To Earn · N` backed by pure exported
  `RibbonTapestryFilter`, `RIBBON_TAPESTRY_FILTERS`, `stepRibbonTapestryFilter`,
  `filterMeritRibbons`, and `emptyRibbonFilterMessage`, resetting cleanly to
  `"all"` on `open()` & `clear()`, warm dashed `.journal-ribbons-empty` empty
  state, unmodified `Digit1`–`3` via `modalDigitIndex`, unmodified `[`/`]`
  cycling with `onStep`, `stepTab` Gamepad `LB`/`RB` parity, `>= 44 px`
  touch height under `:root[data-touch="on"]`, and a right-aligned shared
  emerald-to-gold W3C ARIA 1.2 `role="progressbar"` mastery meter from
  `src/ui/journal-meter-bar.{ts,css}` tracking `0..20` ribbons with radiant
  gold `★ 100%` sheen at completion, Milestone 512), progress pills on locked ribbons
  and golden `★ 20/20 VALLEY LEGEND!` celebration
  (`"★ All 20 Valley Merit Ribbons Stitched — True Cloverhollow Legend!"`) at
  `20/20` (`aria-live="polite"` + `aria-atomic="true"` on
  `.journal-ribbons-count`, Milestone 277 / Track E19AM), full keyboard 2D tile
  focus & scrolling parity (`role="list"` on `.journal-ribbons-grid`,
  `tabIndex = 0` + `role="listitem"` + descriptive `aria-label` + WCAG
  `:focus-visible` outline ring on every `.journal-ribbon-tile`, responsive
  5-col / 2-col 2D `ArrowRight`/`ArrowLeft`/`ArrowDown`/`ArrowUp`/`Home`/`End`
  tile stepping with `scrollIntoView({ block: "nearest" })` and overflowing-card
  `applyModalScrollKey` parity, plus `PageDown`/`PageUp` scrolling and
  `Enter`/`Space` on the focused `×` close button, Milestones 204, 235 & 360),
  full `Escape`/`X`/`B`/backdrop/`×` dismiss, 100% zero-sticky-hover, dual
  reduced-motion and iOS tap-selection hygiene, and two zero-baseline-diff entry
  points: `.journal-ribbons-btn` (`"★ Ribbons · N/20"`) in the `FIELD TREASURES`
  modal header and the hand-stitched `.journal-ribbons-banner`
  (`"★ Valley Merit Ribbons · N/20"`) below `keepsakesGrid` on `STICKERS`
  (hidden and detached whenever `view.keepsakes === undefined` or
  `stickersOwned === 0 && earned === 0`), restoring focus directly to the
  triggering button on dismiss. During live real-time gameplay (`!paused &&
  !harnessStepping && titleMode === null`), `createRibbonCelebrationSync`
  (`src/shell/feedback.ts`, wired in `src/main.ts` and reset on load/reset/new
  game/QA switch so paused harness steps and saves never emit false toasts)
  watches newly unlocked ribbons via `newlyEarnedRibbons`, enqueues a die-cut
  cream-and-gold **Merit Ribbon Earned Toast** (`src/ui/ribbon-toast.ts` +
  `src/ui/ribbon-toast.css` + `src/ui/ribbon-toast-polish.css`,
  `RIBBON_TOAST_DURATION_MS = 3200`, `role="status"`,
  `aria-live="polite"`, `data-ribbon-id`, colored stitched rosette SVG with zero
  `<text>` nodes, `"RIBBON EARNED"` eyebrow + live `.ribbon-toast-count`
  `N/20` progress pill turning golden `.is-complete` `★ 20/20!` when complete
  via optional `progress` on `enqueue` & `formatRibbonToastProgress`, plus
  instant `.is-interactive` tap/click-to-dismiss with `stopPropagation()` in
  Milestone 440 + `"<Title> ★"`, safe-area top-right
  on desktop / top-center on touch, hidden in photo/title/cutscene/credits as
  well as while Dream Memory Shrine `data-shrine="open"`, Room Decor Picker
  `data-decor="open"`, or Harmony Flute Wheel `data-flute-wheel="open"` is open
  in Milestone 204 / Track E19D), and
  plays the warm 5-note `"ribbon-earned"` chime (`C5 -> E5 -> G5 -> B5 -> C6`,
  `0.42 s`, gains `<= 0.08` in `src/platform/audio-effects.ts`) paired with a
  `"celebrate"` haptic and (when `state.battle === null`, Milestone 363) the
  party-wide `"ribbon-earned"` overworld watercolor celebration burst
  (`src/render/overworld-heal-vfx.ts`).
- **Keepsake Dream Blessing Awakened Toast & Overworld `"keepsake-found"` Burst
  VFX** (Milestone 466): pairs `createRibbonCelebrationSync`
  (`src/shell/overworld-feedback.ts`) with a zero-cycle radiant lavender-and-gold
  die-cut **Dream Blessing Awakened Toast** (`src/ui/blessing-toast.ts` +
  `src/ui/blessing-toast.css`, routed cleanly into `ui-overlays` with zero
  imports from `journal-*`, `BLESSING_TOAST_DURATION_MS = 3800`, `role="status"`,
  `aria-live="polite"`, `aria-atomic="true"`, `data-blessing-id`, self-contained
  zero-`<text>` hand-inked sparkle star SVG emblem tinted by `entry.accent`,
  `"DREAM BLESSING"` eyebrow + live `.blessing-toast-count` `N/13` pill turning
  golden `.is-complete` `★ 13/13!` via `formatBlessingToastProgress`, bold
  Blessing title, exact gameplay `effectNote` pill, instant `.is-interactive`
  tap/click-to-dismiss with `stopPropagation()`, automatic shift below
  `.ribbon-toast` via `:has(.ribbon-toast:not([hidden]))`, compact phone touch
  layout clearing `.touch-menu` and `.sticker-dialogue`, non-shrinking
  `translateY` + `opacity` `@keyframes`, `#6b9e56` `:focus-visible`, guarded
  `@media (hover: hover) and (pointer: fine)` hover, dual Reduced Motion, and
  defensive hiding under Photo Mode / Title / Defeat / Cutscene / Credits /
  Shrine / Decor / Workbench / Flute Wheel / Travel Vignette / Journal / Vista /
  Discovery). Pure `newlyAwakenedBlessings(previous, next)` returns `[]` on
  `previous === null` so loads/resets/QA warps never emit false toasts. Extends
  pure zero-Pixi `src/render/overworld-tool-vfx.ts` (`< 105` lines, leaving
  `src/render/overworld-heal-vfx.ts` untouched at `264 < 265` lines and reusing
  the pre-allocated 32-sprite `overworld:heal-burst` pool with zero extra Pixi
  containers or idle draw calls) with `"keepsake-found"`
  (`[0xffe478, 0xd4b6fa, 0xffa8c8, 0x9be8be, 0xfff5c4]`, `9` sprites: sunlit
  gold `softGlow`, dual concentric lavender & gold `energyRing`s, `5` perimeter
  starlight `sparkle`s, and `1` above-crown `heart` keeping Fae's face 100%
  unobstructed, with strict `rotation: 0` static-coordinate Reduced Motion
  parity), triggered via `hasNewlyFoundKeepsake` inside
  `overworldCelebrationBurstForTick` (`src/shell/tick-effects.ts`) whenever any
  of the 13 Keepsake Dream Blessings awakens OR any of the 3 Boss-Room Treasure
  Chests (`mill-loft`, `grotto-heart`, `cavern-heart`) opens.
- **Heart-to-Heart Memory Shared Celebration Toast & Overworld `"heart-shared"`
  Campfire Burst VFX** (Milestone 468): extends `createRibbonCelebrationSync`
  (`src/shell/overworld-feedback.ts`) with a zero-cycle warm blush-rose-and-gold
  die-cut **Heart-to-Heart Shared Toast** (`src/ui/heart-toast.ts` +
  `src/ui/heart-toast.css`, routed cleanly into `ui-overlays` with zero imports
  from `journal-*`, `HEART_TOAST_DURATION_MS = 3800`, `role="status"`,
  `aria-live="polite"`, `aria-atomic="true"`, `data-heart-id`, lazily preloaded
  overlapping smiling circular watercolor portrait medallions via
  `heartToastCastIds` & `createPortraitMedallionStack` strictly honoring §1.2
  Milo secrecy so `"milo"` is never surfaced, `"♥ HEART-TO-HEART"` eyebrow +
  live `.heart-toast-count` `N/6` pill turning golden `.is-complete` `★ 6/6!`
  via `formatHeartToastProgress`, bold memory title, keepsake pin badge from
  `heartToHeartMeta`, instant `.is-interactive` tap/click-to-dismiss with
  `stopPropagation()`, automatic shift below `.ribbon-toast` and/or
  `.blessing-toast` via `:has(...)`, cutscene deferral so Heart-to-Heart
  cutscenes never swallow the toast behind `data-cutscene="open"`, compact phone
  touch layout clearing `.touch-menu` and `.sticker-dialogue`, non-shrinking
  `translateY` + `opacity` `@keyframes`, `#6b9e56` `:focus-visible`, guarded
  `@media (hover: hover) and (pointer: fine)` hover, dual Reduced Motion, and
  defensive hiding across all full-screen overlays). Pure
  `newlyCompletedHearts(previous, next)` returns `[]` on `previous === null` so
  loads, resets, and QA warps never fire false toasts. Extends pure zero-Pixi
  `src/render/overworld-tool-vfx.ts` (`< 105` lines, leaving
  `src/render/overworld-heal-vfx.ts` untouched at `264 < 265` lines and reusing
  the pre-allocated 32-sprite `overworld:heal-burst` pool with zero extra Pixi
  containers or idle draw calls) with `"heart-shared"`
  (`[0xff9ec4, 0xffd084, 0xffb8cf, 0xffe97a, 0xffd8e8]`, `9` sprites: warm
  campfire apricot-gold `softGlow`, expanding blush-rose `energyRing`, `4`
  rising perimeter pastel `heart`s keeping Fae's face 100% unobstructed, and `3`
  golden `sparkle`s, with strict `rotation: 0` static-coordinate Reduced Motion
  parity), triggered via `hasNewlySharedHeart` inside
  `overworldCelebrationBurstForTick` (`src/shell/tick-effects.ts`, prioritized
  directly below `"keepsake-found"` and above `"puzzle-solve"`) whenever any of
  the 6 Party Heart-to-Hearts completes.
- **Rainbow Star Gem Found Celebration Toast** (Milestone 471): completes
  Cloverhollow's 4-Pillar Overworld Celebration Toast Suite (`Merit Ribbons N/20`,
  `Dream Blessings N/13`, `Heart-to-Hearts N/6`, `Star Gems N/7`) inside
  `createRibbonCelebrationSync` (`src/shell/overworld-feedback.ts`, `< 290 <= 390`
  lines) with a zero-cycle gem-tinted die-cut **Star Gem Found Toast**
  (`src/ui/gem-toast.ts` + `src/ui/gem-toast.css`, routed cleanly into
  `ui-overlays` with zero imports from `journal-*`, `GEM_TOAST_DURATION_MS = 3800`,
  `role="status"`, `aria-live="polite"`, `aria-atomic="true"`, `tabindex="0"`,
  `data-gem-id`, `--gem-accent`, hand-inked text-free `0 0 24 24` faceted crystal
  SVG via `gemToastCrystalMarkup(color)` tinted in each gem's exact color across all
  7 Star Gems, `"✦ STAR GEM FOUND"` eyebrow + live `.gem-toast-count` `N/7` pill
  turning radiant gold `.is-complete` `★ 7/7!` via `formatGemToastProgress(found,
  total)`, bold gem title, region chip `.gem-toast-area`, live `aria-hidden="true"`
  7-pip Rainbow Geode Diamond Strip `.gem-toast-pips` lighting each collected gem's
  real color and highlighting the newly found gem `.is-current`, instant
  `.is-interactive` click/tap-to-dismiss with `stopPropagation()`, WCAG 2.1.1
  OS-modifier & repeat-safe `Enter`/`Space`/`Escape` keyboard dismiss, automatic
  4-pillar vertical stacking below `.ribbon-toast`, `.blessing-toast`, and/or
  `.heart-toast` via `:has(...)`, cutscene deferral via `pendingGems` so cutscenes
  never swallow the toast behind `data-cutscene="open"`, compact phone touch layout
  clearing `.touch-menu` and `.sticker-dialogue`, non-shrinking `translateY` +
  `opacity` `@keyframes`, `#6b9e56` `:focus-visible`, guarded
  `@media (hover: hover) and (pointer: fine)` hover, dual Reduced Motion, and
  defensive hiding across all full-screen overlays). Pure
  `newlyFoundStarGems(previous, next)` returns `[]` on `previous === null` so loads,
  resets, and QA warps never fire false toasts.
- **Classic JRPG Party Member Joined Celebration Toast & Overworld `"party-join"`
  Welcome Watercolor Burst VFX** (Milestone 473): extends
  `createRibbonCelebrationSync` (`src/shell/overworld-feedback.ts`,
  `<= 325 <= 390` lines) with a zero-cycle companion-accented cream-and-gold
  die-cut **Friend Joined the Party!** celebration toast (`src/ui/party-toast.ts` +
  `src/ui/party-toast.css`, `< 145` lines TS, `< 125` lines CSS, routed cleanly into
  `ui-overlays` with zero imports from `journal-*`, `PARTY_TOAST_DURATION_MS = 4000`,
  `PartyToastMemberId = "maddie" | "sue" | "jordan"`, `PARTY_TOAST_SPECS`,
  `role="status"`, `aria-live="polite"`, `aria-atomic="true"`, `tabindex="0"`,
  `data-party-id`, `--party-accent`, lazily preloaded smiling `34 px` / `26 px`-phone
  circular watercolor bust medallion via `createPortraitMedallion(spec.id, "happy")`,
  `"★ FRIEND JOINED!"` eyebrow + live `.party-toast-count` `N/4 Party` pill turning
  radiant gold `.is-complete` `"★ FULL PARTY!"` via `formatPartyToastCount`, bold
  `<Name> Joined the Party!` headline, companion accent-tinted signature battle
  command & role chip `.party-toast-role`, instant `.is-interactive` click/tap
  dismiss with `stopPropagation()`, WCAG 2.1.1 OS-modifier & repeat-safe
  `Enter`/`Space`/`Escape` keyboard dismiss, automatic stacking below
  `.ribbon-toast` / `.blessing-toast` / `.heart-toast` / `.gem-toast` via
  `:has(...)`, cutscene deferral via `pendingParty` plus overlay-block dismiss
  guard while `data-discovery="open"` or `data-cutscene="open"` is active so
  cutscenes and Discovery Cards never swallow the recruitment celebration, compact
  phone touch layout clearing `.touch-menu` and `.sticker-dialogue`, non-shrinking
  `translateY`/`translate` + `opacity` `@keyframes`, `#6b9e56` `:focus-visible`,
  guarded `@media (hover: hover) and (pointer: fine)` hover, dual Reduced Motion,
  `-webkit-touch-callout: none`, and defensive hiding across all 13 full-screen
  overlays). Pure `newlyJoinedPartyMembers(previousIds, nextIds)` returns `[]` on
  `previousIds === null` so loads, resets, and QA warps never fire false toasts.
  Extends pure zero-Pixi `src/render/overworld-tool-vfx.ts` (`< 125 <= 390` lines,
  leaving `src/render/overworld-heal-vfx.ts` untouched at `264 < 265` lines and
  reusing the pre-allocated 32-sprite `overworld:heal-burst` pool with zero extra
  Pixi containers or idle draw calls) with `"party-join"`
  (`[0x9be8be, 0xffe478, 0xffa8c8, 0x8be2f7, 0xd4b6fa]`, `9` sprites: sunlit-gold
  `softGlow`, dual concentric emerald & gold `energyRing`s, `4` rising
  pastel-rainbow `sparkle`s, and `2` joyful above-crown `heart`s keeping Fae's face
  unobstructed, with strict `rotation: 0` static-coordinate Reduced Motion parity),
  triggered via `hasNewlyJoinedPartyMember` inside
  `overworldCelebrationBurstForTick` (`src/shell/tick-effects.ts`, `<= 218 <= 390`
  lines, prioritized directly below `"level-up"` and above `"gem-found"`) whenever
  Maddie, Sue, or Jordan joins on a live overworld tick.
- **New Party Skill Learned Celebration Toast** (Milestone 475): extends
  `createRibbonCelebrationSync` (`src/shell/overworld-feedback.ts`,
  `349 <= 365 <= 385` lines, widening `world` backwards-compatibly with
  `Partial<Pick<World, "skills" | "levels" | "party">>`) with a zero-cycle
  actor-accented die-cut **New Skill Learned** celebration toast
  (`src/ui/skill-toast.ts` + `src/ui/skill-toast.css`, `158 < 160` lines TS,
  `123 < 130` lines CSS, routed cleanly into `ui-overlays` with zero imports from
  `journal-*`, `SKILL_TOAST_DURATION_MS = 4200`, `SkillToastEntry`,
  `SkillToastProgress`, `formatSkillToastProgress` formatting `N/20` or golden
  `★ 20/20!`, `formatSkillToastScope` mapping `party` -> `Party`, `all` ->
  `All Foes`, `splash` -> `Splash`, `ricochet` -> `Ricochet`, `single` -> `1 Foe`,
  and pure `newlyLearnedSkillToasts(previous, next)` returning `[]` on `null`
  baseline so loads, resets, and QA warps never fire false toasts while flagging
  every fighter's 5th Lv 9–12 Tier-3 Signature Ultimate `isTier3: true` matching
  `isTier3SignatureSkill` 1-to-1 across `Prism Lullaby`, `Sunbeam Nap`,
  `Bubble Reef Chorus`, and `Trailblazer Campfire`). Renders `<div class="sticker-ui skill-toast is-interactive" role="status" aria-live="polite" aria-atomic="true" tabindex="0">`
  featuring the character's lazily preloaded `34 px` (`26 px` phone) circular
  watercolor medallion (`"determined"` for Tier-3 Ultimates, `"happy"` otherwise),
  `"✦ NEW SKILL LEARNED!"` (or butter-gold `.is-tier3` `"★ TIER-3 ULTIMATE!"`)
  eyebrow + live `.skill-toast-count` pill, bold skill title (`<Label> ★` on
  Tier-3) + `<Actor> · Lv <N>` pill, crisp `MP`/`Free` & `Scope` chips, and
  concise gameplay summary; deferred via `pendingSkills` during active battles
  (`inBattle`) & cutscenes so it fires right as Fae lands back in the free
  overworld, with overlay-block dismiss deferral while `data-discovery="open"`,
  `data-cutscene="open"`, or `data-battle="open"`, instant click/tap & WCAG 2.1.1
  OS-modifier/repeat-safe `Enter`/`Space`/`Escape` keyboard dismiss, automatic
  vertical stacking below `.ribbon-toast`/`.blessing-toast`/`.heart-toast`/
  `.gem-toast`/`.party-toast` via `:has(...)`, compact top-center `874×402` phone
  touch layout clearing `.touch-menu` and `.sticker-dialogue`, non-shrinking
  `translateY`/`translate` + `opacity` `@keyframes`, `#6b9e56` `:focus-visible`,
  guarded `@media (hover: hover) and (pointer: fine)` hover, dual Reduced Motion,
  `-webkit-touch-callout: none`, and defensive hiding across all 13 full-screen
  overlays plus `:root[data-battle="open"]`.
- **Valley Sky Almanac** (Elevation Track E17, Milestone 183, Owner-Unlocked
  §13; upgraded in Milestones 322, 326, 409 & 542): storybook weather picker modal
  (`src/ui/journal-weather.ts` + pure zero-cycle `src/ui/journal-weather-art.ts`
  + `src/ui/journal-weather.css`, routed cleanly into `ui-journal-modals` with
  reference-identical `===` re-exports, composed into `createJournalFieldOverlays`
  in `src/ui/journal-field-note.ts` with a compact `.journal-weather-btn`
  (`"☀ Sky Almanac"`) beside `.journal-ribbons-btn` in the `FIELD TREASURES`
  modal header, zero `ui-gallery` or Journal baseline diffs). Displays
  hand-inked `#47321f` inline SVG weather emblems (zero `<text>` nodes), a
  `34 px` (`26 px` phone) circular smiling **Ranger Fern** watercolor bust
  curator medallion (`.journal-weather-curator`,
  `createPortraitMedallion("fern", "happy")` via
  `src/ui/journal-curator-medallions.css`, preloaded on open, Milestone 322), a
  one-tap explicit `type="button"` sage-cream **`↺ Auto`** reset chip
  (`.journal-weather-reset`, `aria-label="Return to Auto Biome Cycle"`,
  `title="Return to Auto Biome Cycle (R)"`, `hidden` when already on `"auto"`,
  `>= 44 px` touch height under `:root[data-touch="on"]`, Milestone 542) beside
  `.journal-weather-pill`, 6 tactile `>= 44 px` mode selector buttons
  (`Clear Skies`, `Auto Cycle`, `Rainbow Sunshower`, `Blossom Breeze`,
  `Snow Flurry`, `Twilight Fireflies`) with subtle `aria-hidden="true"` desktop
  `1`–`6` keycaps (`.journal-weather-key`, hidden cleanly under
  `:root[data-touch="on"]`, Milestone 409), `aria-pressed`, and WCAG
  `:focus-visible` + `@media (forced-colors: active)`, a live
  `aria-live="polite"` `aria-atomic="true"` Sky Effects Card (5 rows: live
  **Fish Forecast** unified with Critterpedia & Bubblegum Bay Fishing via
  exported `weatherFishForecastNote(mode)` querying `fishWeatherBonus("bay", 0, mode)`
  for exact signature boosts `★ +50% Koi & Starfish`, `★ +55% Jelly & Starfish`,
  `★ +30% Koi & Shell`, and `★ +25% Shell & Jelly in Bubblegum Bay!` in
  Milestone 542, Garden Dew, Valley Mood, live Track E22 **Battle Calm** resonance
  forecast derived directly from `battleWeatherResonance` via exported
  `weatherBattleForecastNote(mode)` in Milestone 322, and live **Party Play**
  companion sky-play forecast via exported `weatherCompanionPlayNote(mode)` in
  Milestone 409 explaining Maddie, Sue & Jordan's outdoor reactions across all
  6 sky modes), full true 2D `3×2` desktop / `2×3` phone keyboard
  navigation across `.journal-weather-grid` while open via shared
  `stepGridCardIndex(idx, modeButtons.length, key, cols)` (`ArrowLeft`/`ArrowRight`
  by `±1`, `ArrowUp`/`ArrowDown` by `±cols`, `Home`/`End` first/last; Milestone 414 /
  Track E19DP, unifying 11-of-11 Journal 2D card-grid modals), instant sky-mode cycling &
  repeat-safe direct jumps via unmodified `[`/`]` (`BracketLeft`/`BracketRight`),
  `Digit1`–`6` via `modalDigitIndex`, and Steam Deck / Gamepad `LB`/`RB` via exported
  `stepTab(delta)` (focusing the newly active mode button and routing through
  `journal-field-note.ts` without flipping Journal pages; Milestone 326 / Track
  E19BO), tactile selection foley via `onWeatherSelect` (`"tool-sparkle"`
  when selecting cozy weather, `"toggle-off"` when returning to Clear skies,
  paired with `"light"` haptic, firing only on mode change; Milestone 190),
  reduced-motion and iOS tap-selection hygiene, and clean
  backdrop/`×`/`Escape`/`X`/`B` dismiss restoring Field Treasures and focus
  directly to `.journal-weather-btn`.
- **Party Heart-to-Heart Scrapbook Album** (Milestones 191, 206, 273, 277 & 370): hand-inked
  storybook scrapbook modal (`src/ui/journal-hearts.ts` +
  `src/ui/journal-hearts-art.ts` + `src/ui/journal-hearts.css`, composed into
  `createJournalFieldOverlays` in `src/ui/journal-field-note.ts`, backed by pure
  `heartToHeartSummary` and `heartToHeartMeta` in `src/core/heart-to-hearts.ts`
  projected via `buildJournalView` in `src/shell/view-models.ts`) launched from
  the compact warm-rose `.journal-hearts-btn` (`"♥ Hearts · N/6"`) beside
  `.journal-ribbons-btn` and `.journal-weather-btn` in the `FIELD TREASURES`
  modal header (hidden when `heartToHearts` is omitted so all `ui-gallery` and
  Journal baselines stay pixel-identical). Renders hand-inked `#47321f` inline
  SVG heart-ribbon and state medallions (zero `<text>` nodes) across a balanced
  2-column × 3-row grid at both `1280x720` and `874x402` (`is-done` warm
  rose-cream cards with colored accent stripes, location pills, memory notes,
  golden `✦` keepsake pins, and subtle `"Read ›"` affordance; `is-ready` sunny
  blush cards with `"Ready to Visit!"` and `"Visit: <location>"` badges;
  `is-locked` dashed parchment cards with spoiler-free hints, strictly masking
  `sanctuary-encore` as `"Secret Meadow Gathering"` / `"Whole Crew"` without
  naming Milo until unlocked or completed per §1.2), a golden
  `"♥ 6/6 ALL HEARTS SHARED!"` header & footer celebration at `6/6`
  (`aria-live="polite"` + `aria-atomic="true"` on `.journal-hearts-count` plus
  `role="list"` on `.journal-hearts-grid` and `role="listitem"` on
  `.journal-heart-tile`, Milestone 277 / Track E19AM), full 2D arrow/Home/End
  keyboard navigation with `scrollIntoView({ block: "nearest" })` plus
  `PageDown`/`PageUp` vertical scrolling via `applyModalScrollKey` (Milestone
  206 / Track E19E), M133 paper foley, Reduced Motion and iOS tap-selection
  parity, and backdrop/`×`/`Escape`/unmodified `X`/`B` dismiss restoring Field
  Treasures and focus directly to `.journal-hearts-btn`. **Watercolor Portrait
  Medallions (Milestone 273):** unlocked (`done` -> `happy`, `ready` ->
  `neutral`) cards pair the heart badge with overlapping `34 px` (`22 px` on
  compact phone) circular watercolor portrait stacks
  (`createPortraitMedallionStack` + `heartToHeartPortraitCast` in
  `src/ui/portrait-medallion.{ts,css}`), while locked cards keep only the muted
  dashed heart SVG (returning `[]` for locked `sanctuary-encore` with zero Milo
  portrait or text pre-reveal per §1.2). **Filter Pills, Keepsake Memory
  Spotlight Reader & Key Hygiene (Milestone 370):** pure zero-cycle
  `src/ui/journal-hearts-art.ts` (`< 215` lines, routed into
  `ui-journal-modals`, re-exported reference-identically from
  `src/ui/journal-hearts.ts` `< 272` lines) provides `HeartAlbumFilter`,
  `HEART_ALBUM_FILTERS`, `stepHeartAlbumFilter`, `filterHeartEntries`,
  `emptyHeartFilterMessage`, `heartMemoryKeepsake` (strict §1.2 secrecy with
  zero `/milo/i` when `revealed === false`), `buildHeartTile`, and
  `buildHeartSpotlight`. Mounts `.journal-hearts-filters` (`role="group"`,
  `aria-label="Filter Heart-to-Hearts"`, `aria-pressed` pills `All · 6`,
  `Shared · N`, `Ready · M`, `>= 44 px` touch height under
  `:root[data-touch="on"]`, paired with the right-aligned blush-rose-to-gold
  shared W3C ARIA 1.2 `role="progressbar"` mastery meter from
  `src/ui/journal-meter-bar.{ts,css}` tracking `0..6` shared memories and
  hiding cleanly with `filterBar` in Spotlight view, Milestone 512) supporting unmodified `Digit1`–`Digit3`, `[`/`]`,
  and `stepTab` Gamepad `LB`/`RB` cycling while ignoring modified shortcuts
  (`Ctrl`/`Meta`/`Alt`) and resetting to `"all"` on `open()` & `clear()`.
  Clicking or pressing `Enter`/`Space` on any shared (`.is-done`) tile opens
  `.journal-hearts-spotlight` (`role="region"`) displaying `← Back to Album`,
  `‹` / `N / M` / `›` pager (`>= 44 px` touch, `ArrowLeft`/`ArrowRight`/`[`/`]`
  and Gamepad `LB`/`RB` stepping), smiling `54 px` (`40 px` phone) watercolor
  portrait stack, golden `★ <pinLabel>` badge, location & participants pills,
  warm parchment keepsake blockquote, and memory note; `Escape` or unmodified
  `X`/`B`/`Backspace` closes only the Spotlight and restores focus cleanly to the
  originating `.journal-heart-tile`, while `@keyframes hearts-album-pop` uses a
  non-shrinking vertical-rise + fade entrance (`translateY(5px)` + `opacity: 0.01`
  -> `translateY(0)` + `opacity: 1`, zero `scale(...)`) so Apple HIG `>= 44 px`
  touch buttons measure `>= 44 px` from Frame 1 (Milestone 374 / Track E19CR).
- **Interactive 40-Track Soundtrack Album & Direct Music Box Player**
  (Milestones 213, 225, 228, 230, 242, 258, 293, 295, 330, 421 & 507 / Tracks E19R, E19FT & E25): hand-inked storybook Soundtrack Album modal
  (`src/ui/journal-jukebox.ts` + zero-cycle `src/ui/journal-jukebox-shell.ts` + `src/ui/journal-jukebox-card.ts` + `src/ui/journal-jukebox-visualizer.{ts,css}` + `src/ui/journal-jukebox-liner.css` + `src/ui/journal-jukebox-stingers.{ts,css}` + `src/ui/journal-jukebox.css`, composed into
  `createJournalFieldOverlays` in `src/ui/journal-field-note.ts` and wired to
  `onSelectJukeboxTrack` / `onResetJukebox` through `src/ui/journal-options.ts`,
  `src/ui/journal.ts`, and `src/shell/shell-bindings.ts`, backed by pure
  `JUKEBOX_ALBUM` & `trackAlbumEntry` in `src/core/music.ts`, real derived tempo & chamber voice
  liner notes (`ScoreLinerNote`, `scoreLinerNote`, `stepAlbumPlaylist`) in
  `src/platform/score-liner-notes.ts`, the resilient
  `localStorage` Favorites controller in `src/platform/jukebox-favorites.ts`
  under `cloverhollow-favorite-tracks`, and the §1.2 spoiler-free `STINGER_ALBUM`
  liner notes & live `registerStingerAudition` / `auditionStinger` Web Audio
  bridge in `src/platform/stingers.ts` + `src/platform/audio.ts`, routed to
  `audio-scores`) launched from the
  lilac-cream `.journal-album-btn` (`"♫ OST · 40"`) pill in the `FIELD TREASURES`
  modal header (leaving all 99 `ui-gallery` and 12 `soundtrack.spec` baselines
  pixel-identical). Renders smiling Fae's `32 px` (`24 px` compact phone)
  circular watercolor curator medallion (`.journal-jukebox-curator`,
  `createPortraitMedallion("fae", "happy")`, `preloadPortraitMedallions()` on
  open, Milestone 330) left of the hand-inked `#47321f` inline SVG music-box emblem
  (zero `<text>` nodes), `"SOUNDTRACK ALBUM"` heading, live `aria-live="polite"`
  `aria-atomic="true"` count/now-playing pill (`.journal-jukebox-count.journal-jukebox-now`: `"40 Themes"`
  / golden `"♪ Playing: <Title>"` paired with 3 warm-gold animated storybook
  equalizer bars `.journal-jukebox-eq` via `@keyframes jukebox-eq-bar`, collapsing
  cleanly to static staggered warm-gold bars under both
  `@media (prefers-reduced-motion: reduce)` and `:root[data-reduced-motion="on"]`),
  conditional `"Area Theme"` reset button (`.journal-album-reset`, shown while
  Jukebox override is active, triggered via unmodified non-repeating `KeyR`
  `Return to Area Theme (R)` matching Journal `OPTIONS` Music Box, Valley Sky
  Almanac, and Fullscreen Valley Map), circular 44×44 `×` close button (`Close Soundtrack Album (Esc)`), complete desktop hover shortcut tooltips (`title`) on every control (`Previous track (,)`, `Next track (.)`, `Toggle Favorite (F)`, `Shuffle track in category (S)`, `Pin or unpin Home Record (P)`, and `Filter <label> (1..8)`), a compact recessed
  Now-Playing studio bar (`.journal-jukebox-studio`, Milestone 421, `src/ui/journal-jukebox-visualizer.{ts,css}`
  routed into `ui-journal-modals`) pairing a **9-bar BPM-synced pastel gold-to-mint waveform visualizer**
  (`.journal-jukebox-viz`, `aria-hidden="true"`, `data-bpm`, `data-active`, 9 `.journal-jukebox-viz-bar`
  bars driven by pure `jukeboxBeatDurationMs` -> `--jukebox-beat-ms` and deterministic `jukeboxVizProfile`
  tempo/voice heights, settling cleanly to static sculpted heights under both
  `@media (prefers-reduced-motion: reduce)` and `:root[data-reduced-motion="on"]`), a live
  **BPM & meter/ensemble readout** (`.journal-jukebox-bpm` `<bpm> BPM` + `.journal-jukebox-meter`
  `<bars> Bars · <Voices>`), and a conditional **`♪ Room Record` quick-jump pill**
  (`.journal-jukebox-room-jump`, hidden when no Home Record is pinned, displaying `♪ Room: <Title>`
  with `aria-label="Play pinned room record: <Title> (R)"`, `.is-current` golden glow when active,
  `min-height: 44px` under `:root[data-touch="on"]`, and unmodified `R`/`KeyR` instant play + scroll
  ignoring `Ctrl+R`/`Cmd+R`/`repeat`), 8 category
  filter pills (`All · 40`, dynamic `♥ Favorites` / `♥ Favorites · N` showing a
  cozy dashed parchment empty-state card `.journal-jukebox-empty` when empty,
  `Town`, `Homes & Shops`, `Wilds`, `Festive`, `Story & Battle`, and
  `✦ Stingers · 5` with `aria-pressed`) paired with tactile `>= 44 px`-on-touch action controls —
  **`.journal-jukebox-transport`** (`‹` / `›`, `aria-label="Previous soundtrack track"` /
  `"Next soundtrack track"`, stepping cleanly via `stepAlbumPlaylist` through the
  visible OST category or `♥ Favorites` playlist by click, unmodified `,` / `.`, or
  hardware media keys `MediaTrackPrevious` / `MediaTrackNext` (Milestone 335 / Track E19BT),
  disabled when the visible OST pool is empty, Milestone 330),
  **`.journal-jukebox-fav-btn`** (`"♡ Favorite"` / rose-blush `aria-pressed="true"`
  `"♥ Favorited"`, toggling the active track in `cloverhollow-favorite-tracks`
  via click or unmodified `F` shortcut with cozy toggle foley and showing a warm-rose
  `♥` `.journal-jukebox-fav-tag` badge on favorited track cards, Milestone 293),
  **`.journal-album-shuffle`** (`"↻ Shuffle"`, deterministically
  picking a non-repeating surprise track from the player's Favorites playlist when
  viewing non-empty `♥ Favorites` or from the active category / full catalog
  otherwise via `pickShuffleTrack`), and **`.journal-album-home-btn`** (`"☆ Home Record"` /
  golden `aria-pressed="true"` `"★ Home Record"`, pinning/unpinning the active
  track as the Bedroom & Clubhouse Home Record in `"cloverhollow-home-record"`
  with cozy toggle foley and a warm-gold `.journal-album-home-tag` `"★ Home"`
  badge on the pinned track card, Milestone 227) — with `:root[data-touch="on"]`
  Apple HIG / WCAG 2.5.5 `min-height: 44px` touch parity across all 6 Field
  Treasures header launchers (`.journal-ribbons-btn`, `.journal-weather-btn`,
  `.journal-hearts-btn`, `.journal-encore-btn`, `.journal-album-btn`,
  `.journal-postcards-btn`) as well as `.journal-album-filter`,
  `.journal-jukebox-transport` (`min-width: 44px; min-height: 44px`),
  `.journal-jukebox-fav-btn`, and
  `.journal-album-reset` even in `@media (max-height: 500px)` phone landscape
  (`874×402`) while leaving non-touch desktop layouts unchanged (Milestones 241,
  293 & 330 / Track E19X), and a scrollable 2-column grid of
  `>= 44 px` die-cut track cards (`role="list"` on `.journal-album-grid` and
  `role="listitem"` on `.journal-album-track`) across both `1280x720` and `874x402` viewports
  showing track number `01`–`40`, colored accent border, bold title, region tag,
  1-line mood note, real derived chamber liner note (`.journal-album-track-liner`:
  `<bpm> BPM · <Voice> · ...` from `scoreLinerNote` matching the Stingers deck
  voice labels 1-to-1, Milestone 330), warm-rose `♥` badge on favorited tracks, and golden
  `"♪ Playing"` badge with live 3-bar equalizer `.journal-jukebox-eq` on the active
  track. Clicking any track plays it live unducked through the real Web Audio Music Box
  synthesizer with subtle toggle foley, switching category filters plays
  `"paper-flip"` + light haptic via `onFilterChange` / `onJukeboxFilter` (only
  when the selected filter changes), resetting back to the live Area Theme via
  `onResetJukebox` plays `"sticker-peel"` + light haptic, and opening the album
  auto-scrolls the active visible track button into view via
  `scrollIntoView({ block: "nearest" })` (Milestone 216 / Track E19J), alongside
  full 2D arrow/`PageUp`/`PageDown`/`Home`/`End`
  keyboard navigation with `scrollIntoView({ block: "nearest" })` (toolbar
  navigation filters strictly to enabled visible buttons so `ArrowRight` /
  `ArrowLeft` / `Home` / `End` never drop focus onto a disabled transport, `Favorite`, or
  `Home Record` button, pressing `,` / `.` steps Prev/Next through the active
  visible playlist, pressing `F` toggles Favorite on the active track, pressing
  unmodified `P` (`p`/`P`) pins or unpins the active track as Fae's Home Record
  (`homeRecordBtn.click()`, matching Postcard Album Lightbox's `P` "Pin to Room"
  shortcut, Milestone 360 / Track E19CH), and
  pressing `S` while the album is open triggers instant Favorite/category-aware
  `↻ Shuffle` live without closing the album or moving Fae, and unmodified
  `[`/`]` (`BracketLeft`/`BracketRight`) wraps through the 8 category filter
  pills with filter foley and focus sync, Milestones 230, 293, 296 & 330 /
  Tracks E19R & E19AV), Reduced Motion
  and Safari/iOS tap-selection parity, and backdrop/`×`/`Escape`/`X`/`B` dismiss
  restoring Field Treasures and focus directly to `.journal-album-btn`.
  Switching to the **`✦ Stingers · 5`** filter pill opens the **Dramatic
  Cutscene Stingers Audition Deck** (`grid.dataset.view = "stingers"`,
  `src/ui/journal-jukebox-stingers.{ts,css}`, Milestones 295 & 542), displaying all 5
  die-cut `>= 44 px` stinger cards (`Morning Bell Chime`, `Purple Shadow Sting`,
  `Friends Together!`, `Forest Seal Awakens`, and §1.2 spoiler-free `Behind the
  Hood` with zero `"Milo"` copy anywhere) with desktop hover tooltips
  (`Play stinger 01..05: <Title> (<duration>)`), sparkle badge `✦ 01`–`✦ 05`,
  scene pill, duration pill (`1.6s`–`2.7s`), italic mood note, chamber voice tag
  from `stingerInstrumentLabel`, polite `.journal-stinger-live` announcements,
  a pulsing golden `.is-auditioning` playback ring + `♪ Playing` equalizer
  chip, and a non-scaling `width: 0% -> 100%` bottom audition progress sweep bar
  (`.journal-stinger-progress` / `.journal-stinger-progress-fill`,
  `@keyframes journal-stinger-sweep` driven by `--stinger-duration` with dual
  Reduced Motion `animation: none; width: 100%;` and `@media (forced-colors: active)`
  parity, Milestone 542) across the stinger's exact duration while replaying live via
  `auditionStinger` (logged through `sound.log()` and keeping `↻ Shuffle`,
  `♡ Favorite`, and `☆ Home Record` seamlessly controlling the background OST).
- **Interactive Valley Chronicle (Town Quests, Purple-Hood Mystery Clues,
  Story Scenes, 4-Act Campaign Tracker & Spatial Puzzles Ledger)** (Milestones
  243, 301 / Track E19AY, 306, 337, 343 & Phase A Errands): pure zero-DOM/Pixi/I/O
  `evaluateStoryChronicle` (`src/core/story-chronicle.ts` +
  `src/core/story-chronicle-specs.ts`, both strictly `< 560` lines) evaluates all 8
  multi-step Town Quests (`star-chart` Grandpa Barnaby's Star Chart Expedition,
  `kite-chain` Rosie's Four-Tail Kite Chain, `lullaby` Toby's Three-Note Valley
  Lullaby, `valley-spice` Chef Bea's Valley Spice Trio, `brass-locket`
  Flora's Brass Seed Locket from PR `#51`—transitioning cleanly to `active`
  whether started via Flora's `playground_locket_quest` or by unearthing
  `playground_locket_found` in the Playground Sandbox first, and completing on
  `playground_locket_returned`—plus 3 repeatable town-life & harbor errand loops
  authored in `content/story/town/errands.ink`: `town-sprout` Flora's 5-stop
  Town Sprout Relay across `plaza` -> `market` -> `cafe` -> `park` ->
  `playground` -> `plaza`, `plaza-bulletin` Mailman Gus's Plaza Bulletin Errand
  to Grandma Hazel in `park`, and `catch-of-the-tide` Coral Pier Fish Orders via
  `coral-pier-board` in `bay.json` and `bay_souvenirs`, tracking optional
  repeat `completions` and live step checklists), all 5 Purple-Hood
  Mystery Clues (`school-sketch`, `plaza-note`, `bay-wrapper`, `pass-melody`,
  `loft-sketch`), all 26 Story Scenes (the 23 choreographed cutscenes in
  `STORY_SCENE_CUTSCENE_IDS`, the PR `#51` interactive playground story
  moment `playground-swing-memory` `"High on the Playground Swings"` tracked
  via `playground_swing_memory_seen`, and 2 spoiler-safe foreshadowing echoes
  `echo-sprout-song` and `echo-park-ribbon` unlocked via `plaza-errand-board`
  (`town_errand_board`) and `park-errand-post` (`park_errand_post`), strictly
  §1.2 Milo-nameless and verified by `miloSecrecyErrors` and
  `miloArcIntegrityErrors`, Milestones 265 / Track E20, 301 / Track E19AY &
  Phase A Errands), and Cloverhollow's woven 4-Act JRPG campaign via pure
  zero-DOM `evaluateCampaignActs` (`src/core/campaign-acts.ts`, attached
  automatically as optional `campaign?: CampaignActsSummary` on
  `StoryChronicleSummary`, 16 critical-path beats across Acts 1–4 covering all
  9 canonical bosses, Crystal Cavern, Starlight Island, Coastal Treasure Hunt,
  Clubhouse Fix-Up, Enchanted Forest Seal, Ancient Tree Finale, Sanctuary
  Jubilee & all 7 Star Gems, Milestone 337) with strict §1.2 pre-reveal secrecy
  (zero `"Milo"` strings anywhere in the serialized summary or DOM while
  `milo_revealed === false`, masking `milo-hood-drop` as `"finale-hood-drop"`,
  keeping `"High on the Playground Swings"` and both echoes spoiler-free,
  labeling the Act 4 Ancient Tree beat
  `"Reach the Ancient Tree & calm the Purple Hood"` pre-reveal and `"Reunite
  with Milo beneath the Ancient Tree"` only once `milo_revealed === true`, and
  masking the loft clue as `"Neighborhood Sketch Loft"` / `"A Rocket Sketch
  Margin"` until revealed), plus read-only optional `storyHint:
  resolveStoryHint(world, state)` (Milestone 306) and dynamic optional
  `puzzles: evaluatePuzzleLedger(world, state)` (`src/core/puzzle-ledger.ts`,
  re-exported via `src/core/index.ts`, Milestone 343: dynamically discovers every
  spatial puzzle goal across all playable areas in `world.areas` excluding
  `"harness"`—currently 37 puzzles across 26 areas including all 6 Phase A Bonus
  Biome Multi-Step Puzzles, the 4 Act 4 Root Labyrinth & Starlight Canopy
  puzzles, the 5 Act 1 School Basement / Old Greenhouse / Old Mill
  puzzles, the 4 Act 2 Kelp Cove & Sunken Sea-Glass Grotto puzzles, and the 5
  Act 3 Crystal Cavern / Hot Springs / Ancient Hollow puzzles—deriving
  human-readable titles with Title-Case
  fallback, real tool/co-op mechanic tags `Sunlight Prism` / `UV Prism` /
  `UV Lantern` / `Rainbow Lasso` / `Harmony Flute` / `Maddie Co-op` / `Sue Co-op`
  / `Jordan Co-op` / `Floor Plate` / `Pushables` / `Vine Bridge`, biome accents,
  and real Coins / Star Scraps / Snacks or `"Story Milestone"` rewards with zero
  `"Milo"` mentions) via `evaluateStoryChronicleWithHint`.
  Rendered by the hand-inked storybook **Valley Chronicle** modal
  (`src/ui/journal-chronicle.{ts,css}`, `src/ui/journal-chronicle-quests.ts`,
  `src/ui/journal-chronicle-story.ts`,
  `src/ui/journal-chronicle-acts.{ts,css}`, `src/ui/journal-chronicle-ribbon.{ts,css}`,
  `src/ui/journal-chronicle-puzzles.{ts,css}`,
  composed into `src/ui/journal-field-note.ts`
  and `src/shell/view-models.ts`), launched from `.journal-chronicle-btn`
  (`"📖 Quests"` / `"📖 Quests · N/8"`, `:root[data-touch="on"] min-height: 44px`)
  in the Field Treasures header, with a hand-inked `#47321f` quill-and-notebook
  SVG header emblem (zero `<text>` nodes), 5 `aria-pressed` category tabs
  (`Town Quests`, `Mystery Clues`, `Story Scenes`, `4-Act Story`, `Puzzles · N/37`,
  `>= 44 px` on touch, defaulting to `Town Quests`, `Digit1`–`Digit5`), a pinned
  **Current Chapter** guidance banner (Milestone 306) right above `.journal-chronicle-grid`,
  guidance mirroring PR `#57`'s Ask Maddie bubble 1-to-1 at `>= 7:1` ink contrast,
  interactive filter bars & shared W3C ARIA 1.2 `role="progressbar"` mastery meters across
  ALL 5-of-5 Valley Chronicle tabs (Milestone 526 adds zero-cycle
  `src/ui/journal-chronicle-quests.ts`, shrinking `src/ui/journal-chronicle.ts` to `<= 305` lines
  with zero new CSS files by reusing `.journal-puzzle-filters`, `.journal-puzzle-filter`,
  `.journal-puzzle-empty`, and `createJournalMeterBar`: **Town Quests `0..8`** Rose-Gold meter
  + `All`/`In Progress`/`Ready`/`Completed` pills, **Mystery Clues `0..5`** Lavender-Gold meter
  + `All`/`Undiscovered`/`Found` pills, and **Story Scenes `0..26`** Sky-Gold meter
  + `All`/`Undiscovered`/`Witnessed` pills — alongside Tab 4's Grand Campaign Progress Ribbon
  `0..16` and Tab 5's Emerald-Gold `0..37` Puzzles meter — mounting strictly one active filter
  bar at a time with full `F`/`Shift+F` cycling, `ArrowDown`/`ArrowUp` tab-to-filter flow,
  and OS-modifier-safe `ArrowLeft`/`ArrowRight`/`Home`/`End` roving, resetting cleanly on
  `open()`/`clear()`/tab switches, and preserving 100% §1.2 pre-reveal secrecy), 2-column
  Town Quest cards with live step checklist badges (paired with `34 px` /
  `28 px`-phone watercolor quest-giver medallions via
  `chronicleQuestPortraitCast` in `src/ui/portrait-medallion.{ts,css}`: Grandpa
  Barnaby on `star-chart` and Rosie on `kite-chain`, `happy` when completed and
  `neutral` otherwise, returning `null` cleanly for `lullaby`, `valley-spice`,
  `brass-locket`, and Phase A errand loops; Milestones 273 & 301), a detective corkboard for
  the 5 Mystery Clues (celebrating `"★ Mystery Solved: Milo!"` only once
  `milo_revealed === true`), a 3-column (2-column on phone) scrollable Story
  Scenes grid, a **2×2 Storybook 4-Act Story** grid (`role="list"`,
  `aria-label="Four-act story campaign"`, Milestone 337; Milestone 412 crowns
  the grid with a full-width `grid-column: 1 / -1` `.journal-acts-ribbon`
  **Grand Campaign Progress Ribbon** via `buildCampaignProgressRibbon` &
  `formatCampaignProgressLabel` in `src/ui/journal-chronicle-ribbon.{ts,css}`
  re-exported cleanly from `src/ui/journal-chronicle-acts.ts`, displaying
  `CAMPAIGN PROGRESS`, an `aria-live="polite"` `aria-atomic="true"` pill
  (`N/16 Beats · P%` or golden `★ ALL 4 ACTS COMPLETE!`), an emerald-to-gold
  `role="progressbar"` bar, and 4 compact Act 1–4 status pips `.is-done` /
  `.is-active` / `.is-upcoming` above the four `.journal-act-card`
  `role="listitem"` cards with `ACT 1..4` pills, region accent stripes, overlapping
  `22 px` / `18 px`-phone party watercolor medallion stacks via
  `createPortraitMedallionStack`, status pills `✓ Complete` / `In Progress` /
  `Upcoming`, `role="progressbar"` milestone bars, and live 4-beat `✓` / `○`
  checklists), a scrollable 2-column **Valley Spatial Puzzles** ledger grid
  (`role="list"`, `aria-label="Valley spatial puzzles"`, Milestone 343;
  Milestone 401 adds a wrapped 6-pill `.journal-puzzle-filters` status & tool
  filter bar (`role="group"`, `aria-label="Filter spatial puzzles"`,
  `aria-pressed` pills `All · 37`, `Unsolved · M`, `Solved · N`,
  `Prism / UV · 16`, `Lasso · 11`, `Flute · 12`, `>= 44 px` touch height under
  `:root[data-touch="on"]` declared after compact media queries, warm dashed
  `.journal-puzzle-empty` empty state, `ArrowLeft`/`ArrowRight`/`Home`/`End`
  focus stepping, and clean reset to `"all"` on open/clear/tab switch;
  Milestone 523 mounts the shared emerald-to-gold W3C ARIA 1.2 `role="progressbar"`
  mastery meter via `createJournalMeterBar(root, "emerald", "Cloverhollow spatial puzzles solved")`
  (`0..37`, live `aria-valuenow`/`aria-valuetext`, desktop & `874x402` touch fit)
  and `Filter <Label> spatial puzzles` hover tooltips on all 6 puzzle filter buttons):
  `.journal-puzzle-card.is-solved` warm cream-mint solid cards &
  `.journal-puzzle-card.is-unsolved` dashed parchment cards with biome left
  accent stripes, `✓ Solved` / `○ Unsolved` pills, area badges, derived tool &
  co-op mechanic chips, and `✦` reward previews, spanning the odd final card
  full-width), `role="list"` on `.journal-chronicle-grid` with `role="listitem"`
  on every quest, clue, scene, act, and puzzle card (Milestone 249 / Track E19AA), full
  keyboard/gamepad navigation (`[`/`]` and `LB`/`RB` quick tab flipping across
  `Town Quests` / `Mystery Clues` / `Story Scenes` / `4-Act Story` / `Puzzles`
  plus `Digit1`–`Digit5` direct jumps moving focus
  to the active `.journal-chronicle-tab`, plus `Arrow`/`Home`/`End`/`PageUp`/`PageDown`),
  M133 paper foley, Reduced Motion & Safari/iOS tap hygiene, and
  `Escape`/`X`/`B`/backdrop/`×` dismiss restoring Field Treasures and focus
  directly to `.journal-chronicle-btn`.
  - **Pinned "Current Chapter" Main Story Guidance Banner** (Milestone 306;
    updated Milestone 401):
    `evaluateStoryChronicleWithHint` (`src/core/story-chronicle.ts`, keeping
    `evaluateStoryChronicle` 100% backwards-compatible for minimal callers)
    attaches live structured `storyHint` (`resolveStoryHint` from
    `src/core/story-hint.ts`) inside `buildJournalView`
    (`src/shell/journal-view-model.ts`) whenever Fae's Journal is open.
    Rendered by `createChronicleStoryBanner` (`src/ui/journal-chronicle-story.ts`,
    mounted inside `src/ui/journal-chronicle.ts` between the modal header and
    the 5 category tabs as `<section class="journal-chronicle-story"
    aria-label="Current main story step">`, hidden cleanly when
    `summary.storyHint === undefined` and on compact `<= 500 px` phone Puzzles
    view): pairs a left-hand smiling **Maddie**
    circular watercolor bust medallion (`createPortraitMedallion("maddie",
    "happy", { size: 34, className: "journal-chronicle-maddie" })`, `26 px` on
    compact phone `<= 500 px` height, `aria-hidden="true"`, preloaded on modal
    open) beside `.journal-chronicle-story-body` containing the golden
    `.journal-chronicle-chapter` pill (`formatChronicleChapter`, e.g.,
    `Chapter 1 · Town Plaza Fountain` or golden `★ Cloverhollow Complete`),
    warm italic Maddie whisper (`.journal-chronicle-whisper`, hidden cleanly on
    `@media (max-height: 500px)` so quest cards stay spacious), and structured
    mint/sky `WHERE` (`.journal-chronicle-where`), sky-lavender multi-step
    `ROUTE` breadcrumb trail (`.journal-chronicle-route`, Milestone 401:
    pure `formatChronicleRouteBreadcrumbs(routeNames)` returning `[]` for `< 2`
    areas so same-area banners stay identical, full hops for `2..4` areas, and
    `[first, second, "…", last]` for `> 4` areas; `.journal-chronicle-trail`
    `role="list"` / `aria-label="Story route steps"` with `.journal-chronicle-hop`
    `role="listitem"` pills, golden `.is-dest` destination highlight, and
    `aria-hidden="true"` `→` arrows), and warm-amber `TRY`
    (`.journal-chronicle-try`) route and next-action rows with strict §1.2
    pre-reveal Milo secrecy, zero SVG `<text>` nodes, 100%
    `@media (hover: hover) and (pointer: fine)` zero-sticky-hover parity, and
    Reduced Motion parity.
- **Bonus Biome Multi-Step Puzzles & Extended Goal Rewards (Phase A)**:
  `PuzzleGoalDef` (`src/core/puzzles-prism.ts`, `src/content/puzzle-parsers.ts`,
  `src/content/puzzle-element-parsers.ts`, `src/core/puzzles-queries.ts`) supports optional
  `rewardSnacks` and
  `rewardScraps` (persisted via `GardenState.scrapsBonus` in `src/core/garden.ts`
  and folded into `availableStarScraps` in `src/core/garden-catalog.ts`) alongside
  `rewardCoins`. Six zero-art optional multi-step biome puzzles reuse
  `public/assets/puzzles/puzzles.webp` across existing areas without altering
  golden-path walkability: `cavern-geode-vault` (UV prism + 4-note shrine bell),
  `woods-sunbeam-cache` (dual companion-hold plates + Lasso lever),
  `bay-solar-cache` (sunlight prism + Sue plate), `pass-frost-prism-cache` (UV
  prism + alpine shrine bell), `hills-meadow-prism` (sunlight prism + Maddie
  plate), and `island-starlight-beacon` (sunlight prism + Sue plate + Lasso
  lever).
- **Interactive Party Skill Book Modal** (Milestone 289; updated Milestone 342
  for PR `#69`'s 20-skill Tier-3 Signature roster; updated Milestone 404 with
  Live Character Status Sheet & XP-to-Next-Level Progress Bar): pure
  zero-DOM/Pixi/I/O `xpProgressForXp(table, xp)` (`XpLevelProgress`,
  `src/core/levels.ts`, re-exported via `src/core/index.ts`) and
  `evaluatePartySkillBook(world, state)` (`src/core/skills.ts`) project all 20
  staggered learnable Attacks & Spells across the 4 canonical fighters (`fae`,
  `maddie`, `sue`, `jordan`, 5 skills each, levels 3–12 including Lv 9–12 Tier-3
  Signature moves `Prism Lullaby`, `Sunbeam Nap`, `Bubble Reef Chorus`, and
  `Trailblazer Campfire`; `SkillBookEntry`, `SkillBookActor`,
  `SkillBookActorStats`, `PartySkillBookSummary`), tracking `joined`, current
  `level`, optional joined-only `xpProgress` (`level`, `xp`, `currentFloor`,
  `nextThreshold`, `xpIntoLevel`, `xpSpan`, `xpToNext`, `percent`,
  `isMaxLevel`) and live RPG `stats` (`lifeMax`, `energyMax`, `magicMax` via
  `vitalCapsForMember`, plus `power`, `magic`, `guard` via `statsForCommand` on
  `soothe`/`play`/`cast`/`juggle`), `learnedCount`, `totalCount`, per-skill
  `learned` (`joined && level >= unlockLevel`), `mpCost`, `scope`, `checkKind`,
  and `summary`, wired lazily inside `buildJournalView`
  (`src/shell/journal-view-model.ts`) onto `JournalFieldNoteSource.skillBook`
  (`src/ui/journal-field-note-data.ts`). Rendered by the hand-inked storybook
  **Party Skill Book** modal (`src/ui/journal-skill-book.{ts,css}` + zero-cycle
  `src/ui/journal-skill-book-status.{ts,css}` routed into `ui-journal-modals`,
  composed into `src/ui/journal-field-note.ts`), launched from
  `.journal-skill-book-btn` (`"✨ Skills"` / `"✨ Skills · N/20"`,
  `:root[data-touch="on"] min-height: 44px`) in the Field Treasures Collections
  Hub Shelf; features a hand-inked `#47321f` star-spellbook SVG header emblem
  (zero `<text>` nodes), `N/20 Learned` / golden `★ 20/20 MASTERED!` count pill
  (`aria-live="polite"`, `aria-atomic="true"`) paired inline beside the compact
  emerald-to-gold shared W3C ARIA 1.2 `role="progressbar"` mastery meter
  (`.journal-meter-bar.is-emerald.is-inline` from
  `src/ui/journal-meter-bar.{ts,css}` tracking `0..20` learned party skills,
  Milestone 515), 4 character tabs with
  capitalized initial `aria-label`s (`Show Fae's skills`, `Show Maddie's skills`,
  `Show Sue's skills`, `Show Jordan's skills`, Milestone 295 / Track E19AU) and
  `26 px` (`22 px` phone) circular painted watercolor portrait medallions
  (`createPortraitMedallion`, `happy` when joined / `neutral` when unjoined,
  `Lv N · K/5` or `"Not joined"`, `aria-pressed`, `>= 44 px` touch parity), a
  compact live Character Status & XP strip (`<section class="journal-skill-status">`
  mounted between the actor tabs and skill grid: warm butter-sage gradient border
  shifting golden at max level or dashed parchment for unjoined companions, bold
  `Lv N` pill, emerald-to-gold `role="progressbar"` `.journal-skill-xp-track` +
  polite atomic `formatXpProgressReadout` `"xpIntoLevel/xpSpan XP · N to Lv M"` /
  `"★ MAX LEVEL"`, and 5 pastel `role="list"`/`role="listitem"` battle stat chips
  `♥ Life`, `⚡ En`, `✦ MP`, `★ Pwr`, `🛡 Grd`), a
  `2×2 + full-width ★ Tier-3 Signature` skill cards grid
  (`role="list"`/`role="listitem"`) separating learned moves (warm cream/sky felt
  with `#f2b35e` Attack / `#8cb8f5` Spell left stripe, `★`, `Lv N`,
  kind/MP/scope/check pills) from upcoming locks (dashed parchment with
  `Unlocks at Lv N` or `Join party to unlock`), where pure
  `isTier3SignatureSkill(index, total)` (`total >= 5 && index === total - 1`)
  promotes each fighter's 5th Tier-3 Signature skill to `.is-signature[data-tier="3"]`
  (`grid-column: 1 / -1` zero-orphan full-width bottom showcase card with warm-gold
  border/tint when learned, golden-dashed trim when locked, and a warm-gold
  `★ Tier-3` `.journal-skill-tier-pill` badge), polite atomic footer
  (`.journal-skill-book-footer`, dynamic `totalSkills`/`totalCount` copy,
  `aria-live="polite"`, `aria-atomic="true"`, Milestone 294), full keyboard/gamepad
  nav (`[`, `]`, `Arrow`, `Home`/`End`, `PageUp`/`PageDown`,
  `Escape`/`X`/`B`/backdrop/`×` restoring Field Treasures & focus directly to
  `.journal-skill-book-btn`), M133 paper foley, Reduced Motion & Safari/iOS
  `-webkit-touch-callout: none` parity.
- **Valley Games & High-Score Trophy Ledger Modal** (Milestone 303): pure zero-DOM/Pixi/I/O
  `evaluateMinigameLedger` & `gameHostExpression` (`src/platform/minigame-ledger.ts`, routed to
  the `audio-scores` Vite chunk) project persisted `MinigameRecords` (`cloverhollow-records`) and
  collected arcade `prizes` across all 7 playable Cloverhollow minigames (`Claw Machine` `[1, 6,
  13]` prizes, `Skee-Ball` `[50, 150, 250]` pts, `Boop-a-Mole` `[5, 12, 20]` boops, `Comet Cruise`
  `[5, 15, 25]` stars, `Clubhouse Microwave` `[1, 3, 5]` golden dishes, `Bubblegum Bay Fishing`
  `[1, 3, 5]` streak, `Chef Mateo's Taco Truck` `[100, 300, 500]` pts) into achievable 3-star
  Trophy Ranks (`0..21 ★`), personal best readouts, next-star goals (`Next ★: ...` / `★ Champion!`),
  and host expression states (`happy` at `>= 2 ★`, `neutral` at `1 ★`, `determined` at `0 ★`).
  Rendered by the hand-inked storybook **Valley Games** modal (`src/ui/journal-arcade.{ts,css}` +
  zero-cycle `src/ui/journal-arcade-helpers.ts`, routed to `ui-journal-modals`, composed into
  `src/ui/journal-field-note.ts` with `JournalFieldNoteSource.arcadeRecords` widened to
  `Partial<MinigameRecords>` in `src/ui/journal-field-note-data.ts`), launched from
  `.journal-arcade-btn` (`"🏆 Games"` / `"🏆 Games · N/21 ★"`, `:root[data-touch="on"] min-height:
  44px`) in the Field Treasures header; features a hand-inked `#47321f` golden arcade-trophy SVG
  header emblem (no SVG `<text>` nodes), polite atomic `N/21 ★` / golden `★ 21/21 CHAMPION!` count
  pill, a compact single-row `.journal-arcade-toolbar` (Milestone 382) pairing `aria-pressed`
  filter pills (`All · 7`, `Champion ★★★ · N`, `To Master · M`, pure `ARCADE_LEDGER_FILTERS`,
  `stepArcadeLedgerFilter`, `filterValleyGames`, `emptyArcadeFilterMessage`, warm dashed
  `.journal-arcade-empty` card when empty, `>= 44 px` touch height under `:root[data-touch="on"]`,
  unmodified `Digit1`–`3`, `[`/`]`, and `stepTab` Gamepad `LB`/`RB` cycling, resetting cleanly to
  `"all"` on `open()` & `clear()`) with a golden **21-Star Trophy Progress Bar**
  (`.journal-arcade-meter`, `role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax="21"`,
  `aria-valuenow`), compact 2-column grid with the 7th card centered cleanly below
  (`role="list"`/`role="listitem"`), expression-reactive painted watercolor host bust medallions
  (`38 px` desktop / `30 px` phone, golden corner star badge at `3 ★`), 3-star rank strips
  (`aria-label="${stars} of 3 stars"`), 2D keyboard/gamepad navigation
  (`Arrow`/`Home`/`End`/`PageUp`/`PageDown`, `Escape`/`Backspace`/`X`/`B`/backdrop/`×` restoring
  Field Treasures & focus directly to `.journal-arcade-btn`), M133 paper foley, 100%
  `@media (hover: hover) and (pointer: fine)` zero-sticky-hover CSS, Reduced Motion, and Safari/iOS
  `-webkit-touch-callout: none` parity.
- **Illustrated Cast Yearbook & 5-Expression Watercolor Portrait Viewer** (Milestone 314): pure
  zero-DOM/Pixi/I/O `evaluateCastDirectory` (`src/core/cast-directory.ts`, routed to
  `core-engine`) evaluates all 22 hand-painted Cloverhollow characters (`CAST_MEMBER_IDS`, 110
  watercolor bust expressions across `portraits.json` & `portraits-cast.json`) across 3 groups
  (`party` `Party & Family` 7, `town` `Town & Valley` 9, `leaders` `Valley Leaders` 6) from live
  state & Ink variables, enforcing strict section 1.2 secrecy prior to `milo_revealed` (masking
  `id` to `"mystery-friend"`, `portraitId: null`, `displayName: "???"`, `role: "Mystery Friend"`,
  `homeArea: "Somewhere in the Valley"`, and zero `/milo/i` strings across the serialized summary).
  Wired lazily inside `buildJournalView` (`src/shell/journal-view-model.ts`) onto
  `JournalFieldNoteSource.castDirectory` (`src/ui/journal-field-note-data.ts`) and rendered by
  the hand-inked storybook **Cast Yearbook** modal (`src/ui/journal-cast.{ts,css}`, routed to
  `ui-journal-modals`, composed into `src/ui/journal-field-note.ts` at `<= 442` lines), launched
  from `.journal-cast-btn` (`"☺ Cast"` / `"☺ Cast · N/22"`, golden `.is-complete` at `22/22`,
  `:root[data-touch="on"] min-height: 44px`) in the Field Treasures header; features a hand-inked
  `#47321f` portrait-frame-and-heart SVG header emblem (zero `<text>` nodes), polite atomic
  `N/22 Met` / golden `★ 22/22 ALL FRIENDS!` count pill, 4 `aria-pressed` filter pills
  (`All · 22`, `Party & Family`, `Town & Valley`, `Valley Leaders`, `[`/`]` cycling), two-pane
  storybook spread with scrollable `26 px` bust-medallion roster (`role="list"`/`role="listitem"`),
  `84 px` (`60 px` phone) circular painted watercolor hero portrait (`createPortraitMedallion`),
  interactive **5-Expression Switcher** (`role="radiogroup"`, `Neutral` | `Happy` | `Surprised` |
  `Determined` | `Worried`, click/tap or `1`–`5` shortcuts swapping the hero bust live, hidden on
  dashed unmet mystery silhouette cards), `←`/`→` cast stepping, `Escape`/`X`/`B`/backdrop/`×`
  dismiss restoring Field Treasures & focus directly to `.journal-cast-btn`, M133 paper foley,
  100% `@media (hover: hover) and (pointer: fine)` zero-sticky-hover CSS, `:focus-visible` &
  `aria-atomic="true"` parity, Reduced Motion, and Safari/iOS `-webkit-touch-callout: none` parity.
  Milestone 407 adds **Live Expression-Prosody Voice Audition & Musical Voice Timbre Profiles**:
  pure zero-cycle `src/platform/voice-audition.ts` (routed cleanly into `audio-scores` in
  `vite.config.ts`) exports `describeVoiceTimbre(speaker)` (acoustically deriving `waveLabel`,
  `registerLabel`, `medianHz`, and musical `badge` such as `"Bright Flute-Chime"`,
  `"Sweet Purr-Chime"`, `"Deep Warm Bassoon"`, `"Bright Alto Flute"`, `"Warm Clarinet"`, and
  `"Sparkly Piccolo"` from each character's `VoiceProfile` with zero hardcoded lookup map),
  `buildVoiceGreetingCadence(speaker, expression)` (4-syllable `"H"`, `"e"`, `"l"`, `"o"` greeting
  cadence via `blipFrequency` + `applyExpressionProsody` / `expressionVoiceModifier` with
  expression-scaled tempo & pitch), and `registerVoiceAudition` / `auditionCharacterVoice` wired
  into `createAudio` (`src/platform/audio.ts`, gated on `!muted && gainForAudioLevel(level) > 0`,
  unregistered on `dispose()`). Inside `src/ui/journal-cast-voice.{ts,css}` (routed into
  `ui-journal-modals`, zero edits to `journal-cast.css`, reference-identical `===` re-exports in
  `src/ui/journal-cast.ts`, which also mounts the right-aligned sky-to-gold
  shared W3C ARIA 1.2 `role="progressbar"` mastery meter from
  `src/ui/journal-meter-bar.{ts,css}` tracking `0..22` Cloverhollow neighbors
  met inside `.journal-cast-filters`, Milestone 515), met characters display a butter-cream `.journal-cast-voice-row`
  (`role="group"`) between `.journal-cast-expr-section` and `.journal-cast-bio-box` (compactly
  paired beside `.journal-cast-detail-head` in a 2-col grid on `@media (max-height: 500px)` phones
  so `.journal-cast-bio-box` remains unclipped) featuring `♪ <badge>` (`.journal-cast-timbre`,
  `data-cast-timbre`), polite atomic `.journal-cast-voice-status` (`role="status"`,
  `aria-live="polite"`, `aria-atomic="true"`, announcing `"♪ <Name> says hello! (<Mood>)"`), and a
  tactile `Say Hello!` button (`.journal-cast-voice-btn`, `data-cast-voice`, 3-bar golden
  `.journal-cast-wave` flattened under dual Reduced Motion, `>= 44 px` touch height under
  `:root[data-touch="on"]`, triggered by click or unmodified non-repeat `KeyV`, strictly hidden on
  unmet/pre-reveal mystery cards for section 1.2 secrecy).
- A chunky four-step sound volume slider sits beside the `♪ on/off` pill and
  fits the heading row at 874x402, including with `♪ off` and 999 coins. At
  narrow widths, the supplies wrap beneath NOTES so every control remains
  inside the page without overlapping its neighbors.
- Directly below `.journal-notes-head` sits the interactive Vitals & Camp bar
  (`.journal-camp`, hidden when `view.vitals` is absent): when more than one
  battle party member is present, a touch-safe target selector strip
  (`.journal-camp-targets`, `role="radiogroup"`, `data-camp-target="<id>"` per
  member plus `data-camp-target="all"`, `>= 44 px` height under `data-touch="on"`)
  lets the player inspect and target any individual ally or `All`, with each
  member pill mounting a health-reactive `18 px` (`16 px` on compact phone)
  painted watercolor bust medallion (`.journal-camp-target-portrait` via
  `campTargetPortraitExpression`: `"worried"` when `life < lifeMax`, `"happy"`
  at full health), a warm coral-rose `6 px` hurt pip (`.journal-camp-target-hurt`,
  `data-hurt="on"|"off"`) on hurt members and on `All` whenever any member is
  hurt, VoiceOver `aria-label` (`formatCampTargetLabel` / `"All party members"`),
  roving `ArrowLeft`/`ArrowRight`/`Home`/`End` radio-group focus & selection
  with `tabindex` management, desktop hover lift, `:focus-visible` ring, and
  Reduced Motion parity (`src/ui/journal-camp-polish.css`, Milestone 298);
  compact `Life X/Y`
  (`.journal-camp-life`, `data-life`, and `data-low-life="on"|"off"` via
  `isLowOverworldLife` for a static coral-rose `#b84a4a` border / `#fde6e2`
  tint caution cue, Milestone 259 / Track E19AF), `Energy A/B`
  (`.journal-camp-energy`, `data-energy`), and `Magic C/D` (`.journal-camp-magic`,
  `data-magic`) pills sit beside `Recover`/`Recover All` (`data-camp="recover"`,
  `castOverworldRecover`) and `Snack`/`Share Snack` (`data-camp="snack"`,
  `useOverworldSnack`) sticker buttons plus an inline `.journal-camp-status`
  live region (cleared on Journal close). Each carried specialty treat pill in
  `.journal-treats-strip` is also an interactive `<button class="journal-treat-pill">`
  (`useOverworldTreat`, disabled when the selected target has full Health,
  Energy, and Magic), with `:root[data-touch="on"]` enforcing
  `min-height: 44px; padding: 6px 12px` on `.journal-camp-target`,
  `.journal-camp-btn`, and `.journal-treat-pill` after `@media (max-height:
  500px)` for iOS touch parity while leaving desktop layouts unchanged
  (Milestone 251 / Track E19AC); visible enabled target/camp/treat buttons,
  inspectable sticker/prize/fish/keepsake slots, `button.journal-gems`,
  `button.journal-bestiary-banner`, `button.journal-ribbons-banner`, and
  `button.journal-pins-banner` share `JOURNAL_NOTES_HORIZONTAL_SELECTOR` for
  horizontal arrow-key (`ArrowLeft`/`ArrowRight`) and gamepad focus cycling on
  the Notes spread (`src/ui/journal-nav.ts`, `src/shell/input-shortcuts.ts`,
  Milestones 262–263 / Tracks E19AG–E19AH) without flipping to `MAP` or
  disturbing Notes vertical scrolling. In `.journal-members`, each battle party
  card shows its live `HP X/Y · EN A/B · MP C/D` line (`.journal-member-vitals`)
  alongside level, XP, Power/Magic stats, and learned skill chips.
- A cream JOURNAL label sits on the top edge and a close sticker (at least
  44 px) in the top-right corner; the close button is how touch players leave.
- Bookmark tabs (at least 44 px, stacked in a non-overlapping flex column clear
  of the close sticker) flip between NOTES, MAP, and OPTIONS. The journal opens
  on notes; ArrowLeft/ArrowRight and A/D step between pages without stealing
  arrow keys from any focused volume slider.
- The painted MAP page (extracted cleanly into `src/ui/journal-map.ts` via
  `createJournalMapPage`, `busRoutePath`, and `busStopIcon`, Milestone 123,
  with self-contained SVG icon, pin-badge tray, and Atlas filter helpers
  extracted into `src/ui/journal-map-helpers.ts` and re-exported identically
  through `src/ui/journal-map.ts`, Milestone 220 / Track E19L)
  overlays hand-drawn SVG bus routes (`mapBusRoutes` in
  `src/core/journal.ts`, dashed sky-blue with cream halo when open, subtle
  dashed ink when locked) connecting the three bus-stop lands, shows crisp `✓`
  completion badges beside revealed lands whose discoverable stickers are all
  owned (`landStickerProgress` in `src/core/journal.ts`), and sits above a
  compact footer strip displaying the active or clicked/hovered land's sticker
  progress alongside total Stickers, total Prizes, and the Bus legend (and when
  `valleyCompletion` in `src/core/journal.ts` reaches 100%, a gleaming golden
  `.journal-master-crest` pill `"★ 100% Valley Explorer!"` prepended to
  `.journal-map-summary` with `#ffe68a` fill, `#c98f22` inner accent, and
  `#47321f` ink, detached whenever below 100%, Milestone 120; under
  `.journal-map-footer.has-master-crest`, the footer wraps cleanly so
  `.journal-map-detail` never truncates beside the 7 completion pills,
  Milestone 121). Clicking
  or hovering any revealed land pin enriches the footer detail line with
  `landFieldGuide` (`src/core/journal.ts`, Milestone 110): sticker progress,
  Star Gem status (`★ Gem` / `◇ Gem` once any Star Gem is found or `gem_quest`
  is active), Star-Line bus stop status (`cloverhollow`, `bay`, `pass`), and
  iconic land highlights (with expansion highlights `Sanctuary & Taco Truck` for
  `hills` and `Lodge, Summit & Cavern` for `pass`, keeping `bay` as
  `Fishing, Boats & Cottage`, Milestone 165), while keeping the default
  un-selected `"Here: ..."` line unchanged. In Milestone 180 (Elevation Track
  E15), the MAP spread upgrades into the **Smart Interactive Valley Atlas**
  backed by pure read-only helpers in `src/core/journal.ts` (`storySoFar`,
  `landAtlasSummaries`, `matchesAtlasFilter`, zero `step()`/`State` edits):
  a top `"Story So Far"` parchment banner (`.journal-atlas-story`, cleared
  past `.journal-close`, strictly enforcing section 1.2 secrecy until reveal),
  a left Atlas rail (`.journal-atlas-rail`) pairing four `>= 44x44 CSS px`
  die-cut filter/legend buttons (`All`, `Gems`, `Boss`, `Bus`, dimming
  non-matching pins and non-matching badges and emphasizing bus routes on `Bus`)
  above a live Quick Pin Inspection Card (`.journal-atlas-inspector`) listing
  exact remaining land objectives (waiting Chaos Bosses respecting door and
  `visibleWhile` gates, hidden Star Gems, Star-Line Bus Stop unlocked vs
  on-foot status, Clubhouse garden progress, including live `state.garden`
  bloom detection (`AtlasPinSummary.gardenReady`, `"Garden ready · N bloom(s)!"`
  objective note, and green-backed blooming-flower `.journal-atlas-badge.is-garden`
  `[data-badge="garden"]` pin on `forest` via `atlasBadgeIcon("garden")` in
  `src/ui/journal-map-helpers.ts` / `src/ui/journal-map.ts`, Milestone 260 / Track
  E22, leaving non-blooming / untouched saves unchanged), and sticker/100% completion), and
  live die-cut zero-`<text>` SVG pin trays (`.journal-atlas-pin-tray`) directly
  below each revealed land inside a rounded ink-framed map canvas while keeping
  `.journal-map-land` exact label text intact (with an invisible `>= 44x44 CSS px`
  `::after` touch hit-pad on `.journal-map-land.is-revealed` and
  `.journal-treasures-btn`, Milestone 253 / Track E19) and zero truncation or
  overlap at `1280x720` and `874x402` (including iPhone safe-area insets). In
  Milestone 332, when Guiding Butterfly is enabled (`wayfinderEnabled !== false`)
  and `evaluateStoryChronicleWithHint` reports an unfinished Main Story hint
  pointing at a revealed Valley land, `buildJournalView` projects
  `storyObjective` (`MapStoryObjective`) onto `JournalMapView` (omitted/`null`
  when Guiding Butterfly is `Off`, story is complete, or the target land is
  still hidden under fog-of-war `"???"`, strictly preserving section 1.2 Milo
  secrecy): `src/ui/journal-map-objective.ts` / `src/ui/journal-map-objective.css`
  (re-exported cleanly through `src/ui/journal-map-helpers.ts`, routed into
  `ui-journal-modals`) mounts a hand-inked zero-`<text>` golden Guiding
  Butterfly Objective Beacon (`.journal-map-story-beacon`, `role="img"`,
  `data-story-land`, gentle Reduced-Motion-respecting float, offset up-right
  when sharing a land with `.journal-map-star` so the star and butterfly never
  collide) directly beside `.journal-map-star` without altering `.journal-map-land`
  text, and `resolveAtlasPins` prepends a warm-gold `★ Next Story: <whereNext>`
  callout (`.journal-atlas-objective.is-story-objective`) at the top of that
  land's Atlas Inspector objectives list. In Milestone 335 (Track E19BT), pressing
  unmodified `H` (`KeyH`) on the Journal MAP spread invokes
  `focusStoryObjectiveLand` (`src/ui/journal-map.ts`, wired through
  `src/ui/journal-nav.ts` and `src/ui/journal.ts`) to jump selection and keyboard
  focus straight to that revealed story objective land's pin with tactile
  `"atlas-pin"` foley and the golden `★ Next Story:` Atlas Inspector callout
  (quietly no-oping when Guiding Butterfly is off, the story is complete, or the
  target land is still unrevealed under fog-of-war). In Milestone 337 (Track E19BU),
  Steam Deck / Gamepad wayfinder input (`L3` button 10, `R3` button 11, or `LB+Y`
  chord via `consumeWayfinderEdge` in `src/platform/gamepad.ts` and
  `src/shell/input-shortcuts.ts`, calling `JournalControl.focusStoryObjectiveLand`
  in `src/ui/journal.ts` when `page === "map"` and no overlay is open) mirrors
  `KeyH` directly on the Journal MAP spread without interfering with overworld Ask Maddie.
  In Milestone 346 (Track E19BZ), pressing unmodified `Digit1`–`Digit4` (`1` All, `2` Star Gems,
  `3` Active Chaos Bosses, `4` Star-Line Bus Stops) directly on the Journal MAP spread when no
  overlay is open invokes `selectAtlasFilterByIndex` (`src/ui/journal-map.ts`, wired through
  `modalDigitIndex(event, 4)` in `src/ui/journal-nav.ts` and `src/ui/journal.ts`) to switch the
  active Valley Atlas filter immediately, sync pin highlights and inspector counts, focus the
  newly active `.journal-atlas-filter` pill without scroll jump, and play `"paper-flip"` foley
  via `onFilterChange` whenever the active filter changes. In Milestone 438 (Track E19EE),
  docked Journal `MAP` matches Fullscreen Valley Map's `C`/`H`/`F` muscle memory: pressing
  unmodified, non-repeating `C` (`KeyC`, rejecting `Ctrl`/`Meta`/`Alt`/`Shift`) invokes
  `focusCurrentLand` (`src/ui/journal-map.ts`, wired through `src/ui/journal-nav.ts` and
  `src/ui/journal.ts`) to select Fae's current land (`latestView?.currentLand`), sync
  `.journal-map-detail` and the Atlas Inspector, notify `onSelectLand`, and focus its revealed
  pin button (`{ preventScroll: true }`), while `KeyH` is likewise guarded with
  `!event.repeat && !event.shiftKey`. In Milestone 440 (Track E19EF), `src/ui/journal-nav.ts`
  and `src/ui/journal-nav-keys.ts` (`mapLandStepDelta(event)`) complete full keyboard parity with
  PR #81's Fullscreen Valley Map on docked Journal `MAP`: unmodified non-repeating `Home` focuses
  Fae's current land (`host.focusCurrentLand?.()`), unmodified non-repeating `End` jumps to Fae's
  active Story Goal Land (`host.focusStoryObjectiveLand?.()`), and non-repeating `N`/`Shift+N`
  plus unmodified `,`/`.` step across revealed land pins via `host.stepMapLandFocus(±1)` (while
  preserving pin-level and filter-pill-level `Home`/`End` handlers when focus sits directly on an
  individual land pin or filter pill).
- **Fullscreen Pannable & Zoomable Valley Map**: Clicking the `"⤢ Full Map"` button
  (`.journal-map-expand-btn`) on the docked Journal MAP canvas, double-clicking empty map space,
  or pressing `F` (`KeyF`) on the MAP tab opens a full-viewport modal dialog (`.map-fs-overlay`,
  `role="dialog"`, `aria-modal="true"`, syncing `data-map-fullscreen="open"` on
  `document.documentElement`; `src/ui/map-fullscreen.ts`, `src/ui/map-fullscreen-hud.ts`,
  `src/ui/map-fullscreen-input.ts`, `src/ui/map-fullscreen-layers.ts`, `src/ui/map-fullscreen.css`,
  and Milestone 417's `src/ui/map-fullscreen-polish.{ts,css}`).
  A pure viewport math engine (`src/core/map-viewport.ts`: `minMapZoom`, `clampMapViewport`,
  `fitMapViewport`, `panMapViewport`, `zoomMapViewportAt`, `centerMapViewportOn`,
  `pinchZoomFactor`) drives GPU-accelerated `translate3d(x, y, 0) scale(zoom)` transforms across
  the `2400×1610` watercolor map (`world-map.webp`) with no void off-screen scrolling, framed by a
  warm sepia cartographer's parchment vignette (`.map-fs-overlay::after`), while a pure
  landmarks catalog (`src/core/map-landmarks.ts`: `resolveMapLandmarks`, wired through
  `src/shell/journal-view-model.ts`) projects 25 curated towns, landmarks, shrines, and expansion
  dungeons with discovery gating, puzzle/boss/Star Gem live status, and strict section 1.2 Milo
  secrecy (never exposing `milo-house` or Milo before `milo_revealed`). Smiling painted watercolor
  medallions anchor the Story Objective pill (Maddie `26 px` / `22 px` phone `.map-fs-story-maddie`)
  and the `Me` recenter control (Fae `20 px` / `18 px` phone `.map-fs-me-fae`), a crisp vertical
  divider (`.map-fs-divider`) and revealed count badge (`.map-fs-landmarks-count`) separate
  `Landmarks N [L]` from the 4 mutually-exclusive filter tabs with beveled `.map-fs-kbd` keycaps
  (hidden on touch), a non-interactive butter-sage Explorer Stamp status pill
  (`.map-fs-explored-pill`, `role="status"`, `aria-live="polite"`, `aria-atomic="true"`, backed by
  pure `formatFullscreenExploredChip` in `src/ui/map-fullscreen-polish.ts` and `getVisitedAreas()`
  from `src/platform/visited-areas.ts`, rendering `Explored N/54` or radiant gold `.is-complete`
  `★ 54/54` cleanly beside `Landmarks N [L]` without colliding with `✕ Close` on `874×402` phone,
  unifying the 54-Area Explorer Stamp Book across all 3 world-navigation surfaces; Milestone 499),
  and an Inspector Landmark Tour Pager (`.map-fs-tour` `‹ N/M ›`, `>= 44×44 px`
  on touch, backed by pure `stepFullscreenLandmark` & `formatLandmarkPosition`) paired with live
  Inspector exploration feedback (`createInspectorExploreStatus` in `src/ui/map-fullscreen-polish.{ts,css}`,
  Milestone 503): in Land mode, a compact `.map-fs-land-progress` strip between summary and objectives
  shows per-Land revealed landmark progress (`evaluateLandExploration`: `Explored N/M Landmarks` or
  radiant gold `.is-complete` `★ M/M Landmarks Explored!`) with an emerald-to-gold W3C ARIA 1.2
  `role="progressbar"` track (`aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`, `aria-label`);
  in Landmark mode, `.map-fs-land-progress` hides and a compact header `.map-fs-visit-badge`
  (`resolveLandmarkVisitStatus`: gold `★ Here`, mint-sage `✓ Visited`, or cream `◇ Unvisited` with
  `data-visit="here|visited|unvisited"`) shows visit status while suppressing duplicate `"★ Here"`
  in `.map-fs-inspector-stat`. On the map canvas itself (`src/ui/map-fullscreen-layers.ts` &
  `src/ui/map-fullscreen-polish.css`, Milestone 506), every revealed landmark pin reads live
  `getVisitedAreas()` (`visited = lm.isCurrent || visitedSet.has(lm.areaId)`), sets `.is-visited`,
  `data-visited="true"|"false"`, and a descriptive VoiceOver `aria-label` via pure
  `formatLandmarkPinAriaLabel` (`"<Name> (Fae is here|Visited|Unvisited[, active boss][, hidden gem])"`),
  and renders a crisp mint-emerald `.map-fs-landmark-check` (`✓`, `aria-hidden="true"`) + subtle
  emerald border tint on visited non-current pins (with `@media (forced-colors: active)` and dual
  Reduced Motion parity). Stepping through landmarks lets players tour
  circularly through every revealed landmark while smoothly panning/zooming to `>= 1.5x` with a
  double golden-emerald selected-landmark halo (static under Reduced Motion). Players explore with
  pointer drag (6 px threshold + pointer capture), two-finger pinch-to-zoom and pan, wheel/trackpad
  pan + `Ctrl`/`Meta`-wheel focal zoom, empty-map double-click zoom, full keyboard controls
  (`Arrow`/`WASD` pan with repeat, `+`/`-`/`PageUp`/`PageDown`/`0` zoom/fit, `C`/`Home` center on
  Fae, `H`/`End` center on story objective, `N`/`.` and `Shift+N`/`,` revealed-land stepping
  updating `.map-fs-land.is-selected` and the live inspector card with `@media (forced-colors: active)`
  `Highlight` pin/focus contrast; Milestone 418 / Track E19DS, `1`–`4` or `[`/`]` Atlas filter
  cycling, `L` toggle landmarks auto-shown at `>= 1.15x`, `I` (`KeyI`) collapse/expand the live
  inspector drawer (`aria-expanded`; Milestone 419 / Track E19DT), `P`/`Shift+P` and Inspector `‹`/`›`
  revealed-landmark tour stepping via `stepFullscreenLandmark` alongside Maddie & Fae medallions,
  `Landmarks N [L]` badge, and warm sepia parchment vignette (Milestone 420), and `F`/`Esc`/`Backspace`/`X`/`B`
  to close fullscreen first while keeping the Journal open), and full Steam Deck / Gamepad parity
  (`D-Pad`/`Left-Stick` pan, `LB`/`RB` and `Right-Stick` zoom, `L3` center on story goal, `A`
  activate focused button, and `B` dismiss back to Journal MAP; Milestone 417 / Track E19DR).
- The OPTIONS spread (extracted into `src/ui/journal-options.ts` via
  `createJournalOptionsPage`, with `journalControlsLines`, `formatJukeboxLabel`,
  `JournalControlsTools`, `JournalControlsLines`, `JournalInputMode`, and
  `JukeboxMeta` re-exported from `src/ui/journal.ts`, Milestone 146) is a
  two-page open-book layout matching NOTES/STICKERS:
  the left page (`SOUND & MUSIC`) shows the interactive Music Box pill
  (`.journal-jukebox`: `role="group"`, 44 px `‹` `.journal-jukebox-prev` and `›`
  `.journal-jukebox-next` buttons flanking the interactive `>= 44 px` tall
  `.journal-now-playing` button, `♫ <title>`, cycling all 36 `jukeboxTracks`
  unducked while the journal
  is open; focusing `.journal-jukebox` or any button inside it scrubs tracks with
  `ArrowLeft` / `ArrowRight` without flipping journal pages, exposes the active
  track index in `aria-label` / `title` via `formatJukeboxLabel`, and clicking or
  pressing `Enter` / `Space` on `.journal-now-playing` while previewing resets
  smoothly to the live area theme via `onResetJukebox`, as does closing the
  journal) and touch-sized (>= 44 px)
  controls for Sound Effects (on/off + volume slider), Music (on/off + volume
  slider), and Ambience (on/off); the right page (`GAMEPLAY`) shows touch-sized
  controls for Gentle Timing (`"Luckier Great & dodge odds in battles"`,
  Milestone 320), Key Hints, Guiding Butterfly (`On` / `Off`,
  stored under `cloverhollow-wayfinder` via `src/platform/wayfinder-pref.ts`,
  default `"on"`, Milestone 278 / Track E28), Text Speed (`Cozy` / `Brisk` /
  `Instant`), and Reduced Motion (`Off` / `On`, stored under
  `cloverhollow-settings`, upgrading legacy preferences cleanly) above a compact
  adaptive Controls reference card (`journalControlsLines` in
  `src/ui/journal-options.ts`, re-exported from `src/ui/journal.ts`,
  Milestone 122 / Milestone 146 / Milestone 206): in default `"keyboard"` mode
  it displays
  `Move: Arrows / WASD · Talk: Z · Journal: J · Mute: M` plus
  unlocked tools (`Lantern: L`, `Flute: F`, `Lasso: R`); when a gamepad is
  active (`"gamepad"` mode) it switches cleanly to
  `Move: Stick / D-Pad · Talk: A · Back: B · Journal: Y` plus unlocked
  tools (`Lantern: X`, `Flute: RB`, `Lasso: LB`) and `Photo / Guide: View`. On
  touch devices (`:root[data-touch="on"]`) when `canPhotoFromJournal` is true
  (Milestone 154), `.journal-controls-card.has-photo` replaces the desktop
  keyboard-shortcut text lines with a 44 px tall warm-cream `#fbf6e8` die-cut
  `.journal-photo-btn` pill (`aria-label="Enter Photo Mode"`, shared
  `cameraIcon()` SVG + `"Photo Mode"`, dark-ink `#47321f` border/text, full
  `prefers-reduced-motion` + `:root[data-reduced-motion="on"]` guards and
  iOS/Safari tap-selection hygiene); on desktop and in `ui-gallery` it stays
  `display: none` and skipped by `isElementVisible` during keyboard/gamepad
  focus cycling. Both pages
  fit without scrolling or overlap at 667x375, 874x402, 1180x820, and 1280x720
  (arranging Gameplay into a 2-column grid with a full-width Guiding Butterfly
  row so every toggle remains `>= 44 px` tall with zero scroll across desktop
  and phone viewports, Milestone 278 / Track E28).
  While the Journal is open (outside Title / QA overlays), pressing `[` /
  `PageUp` or `]` / `PageDown`, or Gamepad `LB` (button 4) / `RB` (button 5),
  cycles tabs with wrap-around via `stepJournalPage` / `journal.stepPage`
  (`notes` -> `map` -> `options` -> `notes`), closes any open Field Note or
  Field Treasures card, and plays the in-key `choice-move` page-flip ping
  without intercepting `ArrowLeft` / `ArrowRight` slider navigation.
- **Full Keyboard & Gamepad Journal Navigation** (Milestone 124 / Milestone 148,
  `src/ui/journal-nav.ts`, `src/ui/journal.ts`, `src/ui/journal-map.ts`,
  `src/platform/gamepad.ts`, `src/main.ts`): while the Journal is open with no
  field modal overlay, `journal.scrollActivePage`, `journal.navigateFocus`, and
  `journal.activateFocused` provide mouse-free navigation across all three tabs
  using pure `cycleIndex`, `computeJournalScrollDelta`, `pickNotesScrollTarget`,
  `isElementVisible`, and modal scroll helpers `modalScrollDelta` /
  `applyModalScrollKey` (Milestone 204 / Track E19D, wiring `ArrowDown`/`ArrowUp`
  `±72 px`, `PageDown`/`PageUp` `±max(120, round(height * 0.75))`, and
  `Home`/`End` with event propagation stopped across the Grand 16-Ribbon Merit
  Tapestry, Star Gem Field Ledger, and Field Treasures Card):
  - `NOTES` / `STICKERS`: `.journal-notes-page` is keyboard focusable
    (`tabindex="0"`, `aria-label="Journal notes"`, crisp `:focus-visible`
    outline with zero resting pixel change). `ArrowDown` / `ArrowUp` (when no
    inspectable slot is focused) and Gamepad right stick Y route vertical
    scrolling through `pickNotesScrollTarget` (`scrollActivePage`), scrolling
    `.journal-stickers-page` first and seamlessly continuing into
    `.journal-notes-page` once `.journal-stickers-page` reaches its top/bottom
    limit (or immediately when `.journal-stickers-page` does not overflow), or
    preferring `.journal-notes-page` when focus is inside it. Pressing
    `Shift+ArrowDown` / `Shift+ArrowUp` anywhere on the `NOTES` spread, or
    plain `ArrowDown` / `ArrowUp` while `.journal-notes-page` has focus,
    scrolls `.journal-notes-page` directly by `±72 px` while keeping Fae
    frozen. Focusing any `.journal-slot.is-inspectable` (or pressing Gamepad
    D-Pad / Left Stick) cycles focus across visible Critter, Arcade Prize,
    Fish, and Keepsake slots (`Enter` / `Space` / `A` opens the Field Note
    card).
  - `MAP`: revealed land pins (`.journal-map-land.is-revealed`) are keyboard
    focusable (`tabindex="0"`, `role="button"`) with crisp `:focus-visible`
    outlines; `ArrowUp` / `ArrowDown` (and `ArrowLeft` / `ArrowRight` once a
    map pin or `.journal-treasures-btn` has focus, or Gamepad D-Pad / Left Stick
    in any direction) steps across revealed Land Guide pins and the visible
    Field Treasures button via `mapPage.stepLandFocus`, immediately updating
    `.journal-map-detail` and playing the wooden-marimba `"title-move"` pin-select
    foley + `"light"` haptic via `onSelectLand` / `journal.onMapSelect` (also
    fired when clicking a revealed land pin, Milestone 169), while `ArrowLeft` /
    `ArrowRight` with no map pin focused keeps tab-flipping compatibility. On
    the Atlas filter toolbar (`.journal-atlas-filters`), `ArrowLeft` /
    `ArrowRight` step focus across visible `.journal-atlas-filter` buttons with
    wrap and `Home` / `End` jump to the first / last filter button while
    stopping propagation so `input-shortcuts.ts` does not fight toolbar focus;
    on focused revealed land pins (`.journal-map-land.is-revealed`), `Home` /
    `End` jump focus cleanly to the first / last revealed land pin while
    updating selection, `.journal-map-detail`, and the Quick Pin Inspector
    seamlessly alongside existing `Enter` / `Space` toggle (Milestone 220 /
    Track E19L).
  - `OPTIONS`: `ArrowUp` / `ArrowDown` (skipping focused volume sliders so
    existing ARIA slider adjustment stays intact) and Gamepad D-Pad / Left Stick
    cycle visible option buttons (`scrollIntoView({ block: "nearest" })`);
    `ArrowLeft` / `ArrowRight` step focused sliders or scrub Music Box tracks
    (strictly `!event.repeat` on `.journal-jukebox` while absorbing held repeats
    via `preventDefault()` + `stopPropagation()`, Milestone 436 / Track E19ED);
    unmodified `,` / `.` (`Comma` / `Period`) and hardware `MediaTrackPrevious` /
    `MediaTrackNext` keys step the embedded Music Box track (`host.stepTrack(-1 | 1)`)
    regardless of which OPTIONS control is focused (matching Soundtrack Album &
    Room Decor Picker turntable transport 100%, Milestone 357 / Track E19CF);
    unmodified, non-repeating `R` (`KeyR`, rejecting `Ctrl`/`Meta`/`Alt`/`Shift`)
    instantly resets a browsed Music Box track back to Area Auto-Music via
    `optionsPage.resetJukeboxIfBrowsing()` (Milestone 436 / Track E19ED);
    `Enter` / `Space` / Gamepad `A` activates the focused control cleanly.
  - **Journal Modal Overlay Gamepad Navigation & Tab-Flip Isolation** (Milestone
    214 / Track E19I, `src/ui/journal-overlay-nav.ts`,
    `src/ui/journal-field-note.ts`, `src/ui/journal.ts`,
    `src/shell/input-shortcuts.ts`): while any of the 6 Journal modal overlays
    (Field Treasures, Valley Sky Almanac, Grand 16-Ribbon Merit Tapestry, Star
    Gem Field Ledger, Party Heart-to-Heart Scrapbook Album, Dream Encore Trophy
    Case) or a Field Note is open, `[` / `]` / `PageUp` / `PageDown` on keyboard
    and `LB` / `RB` on gamepad never flip the underlying Journal tab. Gamepad
    D-Pad / Left Stick drives `journal.navigateOverlay` (stepping Field Notes
    left/right, cycling visible overlay buttons with primary buttons ordered
    ahead of `×`, scrolling single-button modal cards by `±72 px`, or stepping
    focusable Heart/Encore tiles via `stepOverlayFocus`), Gamepad Right Stick
    drives `journal.scrollOverlay` (`scrollOverlayContainer`), and Gamepad `A`
    drives `journal.activateOverlay` (`activateOverlayButton`, clicking a
    focused button or focusing the first primary button without accidentally
    clicking `×`, while swallowing `confirm` and clearing gamepad taps).
    **Milestone 318 (Track E19BJ) — 100% Steam Deck / Gamepad `LB`/`RB` Bumper
    Parity Across All 8 Journal Overlays:** inside `if (overlayOpen)` in
    `src/shell/input-shortcuts.ts`, `LB`/`RB` (`bumperStep !== 0`) dispatches
    into `deps.journal.stepOverlay(bumperStep)` (clearing taps and invalidating
    when handled, never flipping the underlying Journal page). `stepOverlay`
    steps Strategy Bestiary entries (`bestiary.stepEntry`), steps Field Notes
    (`stepFieldNote`), and routes through `childModals[i].stepTab?.(delta)` in
    `src/ui/journal-field-note.ts` across all 6 tabbed/filtered modals with
    wrap-around and foley: **Cast Yearbook** (`src/ui/journal-cast.ts` filter
    pills), **Valley Chronicle** (`src/ui/journal-chronicle.ts` tabs), **Party
    Skill Book** (`src/ui/journal-skill-book.ts` actor tabs), **Backpack Charm
    Pins** (`src/ui/journal-badges.ts` filter pills), **Soundtrack Album**
    (`src/ui/journal-jukebox.ts` category filters), **Postcard Scrapbook**
    (`src/ui/journal-postcards.ts` stationery frames), and **Valley Sky Almanac**
    (`src/ui/journal-weather.ts` 6-mode sky cycler, plus `[`/`]` and `Digit1`–`6`
    direct selection, Milestone 326 / Track E19BO).
    **Milestone 341 (Track E19BW) — 100% Universal `Digit1`–`N` Instant Tab /
    Filter / Actor / Frame Jump Parity Across All 10 Multi-Tab Modals:** shared
    `modalDigitIndex` helper in `src/ui/journal-nav.ts` completes unmodified
    number-key jumping (ignoring `ctrlKey`/`metaKey`/`altKey`/`shiftKey`) across
    all 6 remaining tabbed/filtered modals alongside Cast Yearbook, Valley Sky
    Almanac, Save Bookmarks, and Discovery Card: **Valley Chronicle**
    (`Digit1`–`Digit5` -> `quests`, `clues`, `scenes`, `campaign`, `puzzles`
    from Milestone 343, resetting
    scroll, focusing active tab if changed, and firing `onTabChange`), **Party
    Skill Book** (`Digit1`–`Digit4` -> `latestSummary.actors[idx]`, ignoring
    out-of-range indices and firing `onStep`), **Backpack Charm Pins**
    (`Digit1`–`Digit3` -> `all`, `owned`, `shop`, firing `onFilterChange`),
    **Postcard Scrapbook** (`Digit1`–`Digit4` -> `POSTCARD_FRAME_IDS[idx]` via
    `setPostcardFrame`, firing `onAction` in both grid and lightbox modes),
    **Soundtrack Album** (`Digit1`–`Digit8` -> all 8 `FILTER_DEFS` pills from
    `All` through `✦ Stingers`, firing `onFilterChange`), **Clubhouse
    Workbench** (`Digit1`–`Digit3` -> `garden`, `snacks`, `upgrades`, updating
    focus and firing `onFeedback("tab")`), and **Strategy Bestiary**
    (`Digit1`–`Digit4` -> `all`, `calmed`, `uncalmed`, `bosses` via
    `modalDigitIndex` in `src/ui/journal-bestiary.ts`, focusing the selected
    filter pill and completing 100% filtered-modal `Digit1`–`N` parity across
    all 12 Journal modals, Milestone 355 / Track E19CE).
- **Interactive Field Treasures Card** (`treasuresSummary` in
  `src/core/treasures.ts`, `src/ui/journal-field-note.ts` mounted by
  `src/ui/journal.ts`): summarizes Fae's Star-Line
  Stamp Card (`buster_quest`, `stamp_bay`, `stamp_pass`, `buster_reward`),
  all thirteen Clubhouse Keepsakes (`star-crystal`, `star-pin`, `star-geode`,
  `moon-feather`, `taco-badge`, `clover-wreath`, `sea-compass`, `alpine-clover`,
  `star-whistle`, `loft-sketch`, `aurora-rubbing`, `shell-shard`,
  `festival-ribbon`), and all six Bubblegum Bay Catch
  Book species (`world.arcade.fish.catches` vs `state.caughtFish`). When
  `hasAny` is true, a golden clickable `Treasures · N/13` pill
  (`.journal-treasures-btn`) appears in the MAP page footer beside Stickers and
  Prizes (hidden when `hasAny` is false so early-game MAP baselines stay
  untouched). Clicking it opens the Field Treasures Card modal
  (`.journal-treasures-card`, `src/ui/journal-treasures-card.ts` &
  `src/ui/journal-treasures-shelf.css`) inside `.journal-book`. Its top header
  (`.journal-treasures-head`) stays uncluttered on a single row with `"FIELD
  TREASURES"`, a live `.journal-treasures-hub-count` pill (`"12 Albums & Guides"` /
  `"N Albums & Guides"`, hidden when 0), and the isolated 44×44 `×` close button on
  the right; directly between `.journal-treasures-head` and the Collections Hub
  Shelf sits Fae's live **Valley Completion Passport Mastery Bar**
  (`<section class="journal-treasures-mastery" aria-label="Valley Mastery progress">`,
  `evaluateTreasuresMastery` & `createTreasuresMasteryBar` in
  `src/ui/journal-treasures-mastery.{ts,css}`, Milestone 386, routed into
  `ui-journal-modals` with zero circular chunk warnings), featuring smiling Fae's
  `26 px` (`22 px` phone) circular watercolor medallion (`.journal-mastery-fae`,
  `portraits.webp`), bold uppercase `VALLEY MASTERY` label, emerald-to-gold
  `role="progressbar"` meter (`.journal-mastery-track` / `.journal-mastery-fill`),
  polite atomic percentage pill (`.journal-mastery-pct`, `${percent}%` shifting to
  warm-gold `★ 100% VALLEY LEGEND!` when every active pillar is complete), and a
  live `role="list"` breakdown row of `.journal-mastery-chip` (`role="listitem"`)
  chips across `Stickers`, `Star Gems`, `Ribbons`, `Skills`, `Puzzles`, and
  (post-finale when `encoreSummary.unlocked === true` only) `Encore`, followed by an
  informational butter-sage Exploration Stamp Book chip (`.journal-mastery-explored`,
  `data-pillar="explored"`, `data-explored`, `data-complete`, backed by pure
  `formatTreasuresExploredChip` & `getVisitedAreas()` rendering `Explored N/54` or
  radiant gold `.is-complete` `★ Explored 54/54` while keeping `evaluateTreasuresMastery`'s
  6 core pillars & percent formula 100% unchanged; Milestone 506) (cleanly hidden
  on empty minimal fixtures, 0-churn signature cached, with 100%
  `@media (hover: hover) and (pointer: fine)` zero-sticky-hover, `#6b9e56`
  `:focus-visible`, `@media (forced-colors: active)`, dual Reduced Motion, compact
  `@media (max-height: 500px)` phone fit, and `-webkit-touch-callout: none` parity); directly below sits a dedicated
  warm cream-dotted **Collections Hub
  Shelf** (`<nav class="journal-treasures-shelf" role="toolbar" aria-label="Valley
  collections and guides">`, Milestone 317; symmetrical `6 + 6` 12-album shelf
  in Milestone 391) grouping all 12 showcase album & guide launchers (`Quests`,
  `Skills`, `Cast`, `Hearts`, `Pins`, `Ribbons`, `Encore`, `Games`, `Atlas`,
  `OST`, `Photos`, `Sky Almanac`) in two balanced rows on desktop and
  touch-safe `>= 44 px` height under `:root[data-touch="on"]` with 100%
  `@media (hover: hover) and (pointer: fine)` zero-sticky-hover, `#6b9e56`
  `:focus-visible`, Reduced Motion, and `-webkit-touch-callout: none` parity.
  - **Fae & Jordan's 54-Area Illustrated World Explorer Atlas Modal**
    (Milestone 393): pure zero-DOM evaluator `evaluateWorldAtlas`
    (`src/core/world-atlas.ts`, routed into `core-engine` and re-exported via
    `src/core/index.ts`, backed by pure `restSpotsForArea` in `src/core/rest.ts`
    and `trackForArea` in `src/core/music.ts`) dynamically discovering all 54
    playable areas across all 7 Lands in canonical order with live `isCurrent`,
    `hasRestSpot`, `hasBusStop` (`plaza`/`bay`/`pass`), `puzzlesSolved`/`puzzlesTotal`,
    `biome`, and `trackTitle` metadata, fog-of-war masking on unrevealed lands
    (`"???"`), and strict §1.2 Milo secrecy prior to `milo_revealed` (`"quiet-house"`
    / `"Quiet House"`, zero `/milo/i` strings anywhere in serialized summary or
    DOM); wired lazily in `src/shell/journal-view-model.ts` &
    `src/ui/journal-field-note-data.ts` and rendered by
    `createJournalWorldAtlas` (`src/ui/journal-world-atlas.{ts,css}`, routed into
    `ui-journal-modals`, launched via `.journal-world-atlas-btn` `"🧭 Atlas · N/54"`
    between `Games` and `OST`) with smiling Jordan's `34 px` (`26 px` phone)
    watercolor curator medallion (`portraits.webp`), hand-inked zero-`<text>`
    compass-rose SVG emblem, polite atomic count pill, `All · 54` + 7 Land filter
    pills (`Digit1`–`Digit8`, `[`/`]`, unmodified `KeyH` jump-to-current-Land
    matching Journal MAP with `.is-current` `scrollIntoView` and `noMod` scroll-key
    safety in Milestone 396 / Track E19DE, Gamepad `LB`/`RB`), 2-column area cards
    with biome left-accent stripes, golden `★ Here` current-area highlight,
    `☕ Rest` / `🚌 Bus` / `🧩 N/M` / `♪ Track` chips, dashed fog-of-war cards,
    `Escape`/`Backspace`/`X`/`B`/backdrop/`×` focus restoration to
    `.journal-world-atlas-btn`, `>= 44 px` touch targets under `:root[data-touch="on"]`,
    100% WCAG 1.1.1 / ARIA 1.2 / zero-sticky-hover / `#6b9e56` `:focus-visible` /
    dual Reduced Motion / `-webkit-touch-callout: none` parity. **Milestone 399**
    upgrades World Explorer Atlas into an interactive storybook field atlas:
    `evaluateWorldAtlas` (`src/core/world-atlas.ts`, `< 215` lines) enriches every
    revealed `WorldAtlasEntry` with `trackId: JukeboxTrack | null`, area-scoped
    `puzzles: readonly WorldAtlasPuzzleRef[]` (from `evaluatePuzzleLedger`), and
    deduplicated spoiler-safe `critters: readonly WorldAtlasCritterRef[]` (calmed
    named via `state.stickers` & `world.stickers.catalogue` vs `name: "???"`,
    replacing `"hooded-kid"` with `"mystery-hood"` & `name: "???"` pre-reveal so
    zero `/milo/i` or `/hooded-kid/i` strings appear anywhere in serialized JSON);
    pure zero-cycle `src/ui/journal-world-atlas-detail.{ts,css}` (routed into
    `ui-journal-modals`) exports `biomeSkyLabel` and `buildAtlasAreaSpotlight` so
    clicking or pressing `Enter`/`Space` on any revealed area card opens its full
    `.journal-world-atlas-spotlight` (`role="region"`) displaying `← Back to Atlas`,
    `‹ N / M ›` revealed-area pager (`ArrowLeft`/`ArrowRight`/`[`/`]`/`Home`/`End`/
    `KeyH`/Gamepad `LB`/`RB`), biome left-accent hero banner (`★ Here`, Land pill,
    Biome Sky pill, `☕ Rest Spot`, `🚌 Star-Line Bus`), live soundtrack strip with
    `▶ Listen` / `♪ Playing!` button wired via `onSelectTrack` (`src/ui/journal-field-note.ts`)
    to play the area's real stereo OST track (also triggered via unmodified, non-repeating `KeyL`
    in Spotlight alongside `!event.repeat` `Enter`/`Space` button guard in Milestone 402 / Track
    E19DI; in Grid mode, unmodified `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`/`Home`/`End`
    step focus across revealed `.journal-world-atlas-item[data-revealed="true"][tabindex="0"]`
    cards in the 2-column grid via shared `stepGridCardIndex` (`src/ui/journal-nav.ts`) with clean
    scroll fallback on uncharted fog Land filters in Milestone 404 / Track E19DJ), and a 2-column `SPATIAL PUZZLES` &
    `WILD CRITTERS` field intel grid, with first `Escape`/dismiss closing only
    Spotlight and restoring focus cleanly to the originating `.journal-world-atlas-item`
    card and `>= 44 px` touch buttons under `:root[data-touch="on"]`. **Milestone 478**
    wires the persistent 54-Area Explorer Stamp Book (`src/platform/visited-areas.ts`,
    `getVisitedAreas` & `subscribeVisitedAreas`) directly into World Explorer Atlas
    (`src/ui/journal-world-atlas.{ts,css}`, `src/ui/journal-world-atlas-detail.ts`),
    mounting a polite atomic `.journal-world-atlas-explored` passport pill
    (`formatExploredAtlasCount`: `Explored · N/54`, turning radiant gold `.is-complete`
    `★ 54/54 Explored!` at 100%) beside the area count badge and stamping visited
    non-current revealed area cards with `.is-visited`, `data-visited="true"`, and
    a crisp mint-sage `.journal-world-atlas-visited` (`✓ Visited`) chip (preserving
    `★ Here` cleanly on the current card and fog-of-war secrecy on uncharted cards).
    **Milestone 508** adds a composable `Unvisited · N` toggle button
    (`.journal-world-atlas-unvisited-btn`, `type="button"`, `data-atlas-unvisited="true"`,
    `aria-pressed="true"|"false"`, turning mint-sage `.is-done` `✓ All Explored!` at `0`
    remaining and `min-height: 45px` under `:root[data-touch="on"]` in Milestone 518 to
    prevent WebKit fractional DPR subpixel rounding below `44 px`) toggled by click or
    unmodified, non-repeating `KeyV` (absorbing `event.repeat` and ignoring `Ctrl`/`Meta`/
    `Alt`/`Shift` combos), extending `filterWorldAtlasEntries` cleanly with optional
    `unvisitedOnly` and `visitedIds` parameters so it composes with any of the 8 Land
    filters and displays a golden `.journal-world-atlas-empty` status banner
    (`"★ Every revealed area in this region has been explored!"`) when zero unvisited
    revealed areas remain in that filter. **Milestone 518** completes 100% (10-of-10)
    Field Treasures completion-album mastery progressbar parity by mounting the shared
    sky-to-gold inline W3C ARIA 1.2 `role="progressbar"` meter
    (`.journal-meter-bar.is-sky.is-inline` from `src/ui/journal-meter-bar.{ts,css}`,
    tracking `0..54` explored valley areas inside `.journal-world-atlas-title-wrap` right
    after `.journal-world-atlas-explored` with tightened `@media (max-height: 500px)`
    header spacing so all header elements stay on one crisp line at `874×402`).
  `ArrowLeft`/`ArrowRight`/unmodified `[`/`]` (guarded with `!ctrlKey && !metaKey && !altKey` so
  OS/browser back/forward chords never hijack the shelf, Milestone 391 / Track E19DB)/`Home`/`End`
  and Steam Deck / Gamepad `LB`/`RB`
  (`treasures.stepShelf(delta)` routed through `stepFieldNote` in
  `src/ui/journal-field-note.ts`, Milestone 323 / Track E19BM) cycle focus across
  visible enabled shelf launchers with M133 paper foley (`Home` also resets
  `card.scrollTop = 0`), unmodified `Digit1`–`Digit9` (`modalDigitIndex(event, 9)`,
  Milestone 391 / Track E19DB) immediately launches the 1st–9th visible enabled shelf album,
  `Enter`/`Space` activates the focused button, `ArrowUp`/`ArrowDown`/`PageUp`/
  `PageDown` scroll the card cleanly, and clicking its 44 px `×` button, clicking
  the backdrop, pressing Escape or unmodified `X`/`B` (ignoring `Ctrl`/`Meta`/`Alt`
  shortcuts, stopping propagation so the Journal stays open), pressing `cancel`
  (`X`, gamepad `B`, or touch `×`, which dismisses the open overlay via
  `journal.dismissOverlay()`, swallows `cancel` for that tick, plays `choice-move`,
  and keeps the Journal open until the next `cancel` press, Milestone 117),
  switching tabs, or closing the Journal dismisses it.
- Optional desktop Key Hints ribbon (`src/ui/hud-hints.ts`): when Key Hints is
  enabled on non-touch desktop/gamepad setups, a cream die-cut ribbon anchored
  in the bottom-left safe area (`--z-hud`) shows keycap pills for Journal
  (`J` / `Y`), context-aware Confirm (`Z` / `A`, resolved via
  `buildHudHintsView` + `playgroundActivePrompt` + `resolveHudInteractHint`:
  active playground ride prompt (`Pump` on swing, `Hop Off` on seesaw, `Back`
  in vista binoculars), active interactable / spatial puzzle (`targetPuzzleAction`:
  `Rotate`, `Hold`, `Call Back`, `Play`) / playground prop (`targetPlaygroundProp`:
  `Swing`, `Slide`, `Seesaw`, `Dig`, `Peek`) prompt or `Talk` (Milestone 270 /
  Track E19AJ, matching `computePromptScreenView` 1-to-1), `Stand` while
  resting, `Pet` when actively facing a pettable companion with forward dot
  `>= 0.15`, `Rest` at a rest spot, `Skip` at a shoreline pebble-skipping spot,
  `Pet` beside a calm Sanctuary critter, or inactive `Talk`, Milestone 237 /
  Track E19V; `computePromptScreenView` in `src/render/view-projections.ts`
  likewise projects a crisp floating `SKIP` world prompt at `park-pond-skip`,
  `bay-surf-skip`, and `island-cove-skip` while yielding to real interactables,
  puzzles, pettable companions, and rest spots), Lantern (`L` / `X`,
  shown once unlocked, glowing lavender when lit, and syncing WCAG 4.1.2
  `aria-pressed`), Flute (`F` / `RB`, shown
  once unlocked), Rainbow Lasso (`R` / `LB`, `[data-hint="lasso"]`,
  `aria-label="Throw Rainbow Lasso"`, shown beside Flute once `has_lasso` is
  unlocked and clicking pulses the overworld lasso input, Milestone 202), Ask
  Maddie (`H` / `R3`, `[data-hint="ask-maddie"]`, with a hand-inked zero-`<text>`
  golden paw-compass SVG icon, shown when Guiding Butterfly is enabled,
  Milestone 278 / Track E28), Mute
  (`M`, syncing WCAG 4.1.2 `aria-pressed`), and Photo (`P` / `View`, `[data-hint="photo"]`,
  shown beside Mute whenever `canPhoto` is true in the free overworld outside
  Photo Mode). During battle `command` phase (outside the treat tray and touch
  mode) with Key Hints enabled, a single compact die-cut pill
  (`.hud-battle-hint`, `[data-hint="battle-guide"]`: `I` / `View` `Field
  Guide`, resolved via `resolveHudHintVisibility`) docks cleanly at bottom-right
  clear of commands, dialogue, portraits, and the Field Guide Peek card. Key
  badges (including `photo` and `guide`, Milestone 135) adapt automatically
  between `"keyboard"` and `"gamepad"` via
  `hudHintKeys(mode)` (defaulting to `"keyboard"`, switching to `"gamepad"` on
  standard-pad activity and back to `"keyboard"` on real keydowns, Milestone
  117). Every visible `.hud-hint` pill and `.hud-battle-hint` is directly
  clickable and keyboard-activatable (`HudHintAction`, `onAction`,
  `role="button"`, `tabindex="0"`, live dynamic `aria-label` on `interact`,
  live `aria-pressed` on `lantern` and `mute`, click + `Enter`/`Space`
  with propagation stopped so clicks never trigger canvas steering, Milestones
  130 & 236 / Track E19V), letting one-handed mouse/trackpad players open Journal, interact
  (`Talk`/`Pet`/`Rest`/`Stand`/`Skip`), toggle Lantern/Flute/Lasso/Mute, enter Photo
  Mode, and toggle the Battle Field Guide while keeping identical visual
  geometry.
  Both hide automatically when Key Hints is off or during touch mode,
  title, dialogue, arcade, journal, credits, or QA overlays.
- **"Ask Maddie" & Guiding Golden Butterfly Gentle Wayfinder** (`src/core/wayfinder.ts`,
  `src/core/wayfinder-graph.ts`, `src/core/story-hint.ts`,
  `src/render/guiding-butterfly.ts`, `src/platform/wayfinder-pref.ts`,
  `src/ui/maddie-hint.ts`, `src/ui/maddie-hint.css`, Milestone 278 / Track E28;
  pure zero-cycle `src/core/wayfinder-graph.ts` extracted in Milestone 325 / Track
  E19BN for area-graph types, `STAR_GEM_ANCHORS`, anchor lookups, `polygonCentroid`,
  `areaWayfinderEdges`, and `findAreaRoute`, re-exported identically from
  `src/core/wayfinder.ts` so `wayfinder.ts` stays `< 450` lines and
  `wayfinder-graph.ts` stays `< 275` lines):
  a pure, hash-safe, save-safe, toggleable wayfinder (default `"on"`, persisted
  in `cloverhollow-wayfinder`, synced to `data-wayfinder="on"|"off"`).
  - Pure Objective Resolver & BFS Pathfinder (`src/core/wayfinder.ts`):
    `resolveWayfinderObjective` maps live story progress across every main
    chapter (Morning Bedroom -> Kitchen -> Plaza -> School -> Hall Pass ->
    Meadow Park -> East Road -> Bubblegum Bay -> Pinecone Pass -> Whispering
    Woods -> Clubhouse -> Arcade -> Classroom -> Gym -> Music Room -> Playing
    Field -> Misty Path -> Enchanted Forest -> Sanctuary Jubilee -> remaining
    Star Gems -> Grandpa Barnaby -> 100% Complete, plus Morning Epilogue) with
    strict §1.2 pre-reveal Milo secrecy. `findAreaRoute` runs deterministic
    FIFO BFS across all 35 playable areas' unlocked door triggers (`polygonCentroid`)
    and unlocked transit links (Star-Line Bus, Ski Lift, Rowboat) while strictly
    respecting locked triggers and degrading gracefully when unreachable or 100%
    complete (`"Maddie purrs happily — we explored all of Cloverhollow together!"`).
  - Pure Main Story Hint Resolver (`src/core/story-hint.ts`):
    `resolveStoryHint(world, state)` returns a structured `StoryHint` combining
    the resolved chapter badge (`chapter`), objective title (`objective`),
    concise route directions (`whereNext`, formatted via `formatWhereNext` for
    `"here"`, `"door"`, `"transit"` Star-Line Bus / Ski Lift / Rowboat,
    `"unreachable"`, and `"complete"`, compacting routes longer than 4 hops with
    `…`), actionable next-step guidance (`whatToDo`) across all 22+ main story
    stages (including individual post-finale Star Gem field hints) with strict
    §1.2 pre-reveal Milo secrecy, Maddie's spoken line (`maddieLine`), area ID
    `route`, display `routeNames`, `targetArea`, `via`, `reachable`, and
    `complete`. Re-exported from `src/core/index.ts`.
  - Guiding Golden Butterfly (`src/render/guiding-butterfly.ts` `< 300` lines,
    with pure Pixi-free deterministic flight math & types extracted into
    zero-cycle `src/render/guiding-butterfly-math.ts` `< 250` lines and
    re-exported identically from `src/render/guiding-butterfly.ts`, Milestone
    360 / Track E19CH): pure
    presentation flight layer (`layer.visible = false` when inactive so existing
    overworld baselines stay pixel-identical). Launches from Maddie (or Fae) along
    a lifted quadratic Bézier arc toward the active exit centroid or landmark
    (clamped to `420` world units so long outdoor vectors remain in view),
    leaving a deterministic curved trail of golden star sparkles, pausing with a
    welcoming twinkle, and fading gently after `4000 ms`. Under Reduced Motion,
    renders a calm stationary golden sparkle beacon (`240` unit reach, zero
    flapping or rapid motion). Surfaced on `renderInfo().wayfinder`.
  - Triggers, Thought Bubble & Touch Pill: summoned in the free overworld via
    Keyboard `H`, Gamepad `R3` (button 11) or `LB+Y` chord (buttons 4+3 without
    opening Journal or throwing Lasso), clicking `[H] Ask Maddie` in `.hud-hints`,
    tapping the `46×46 CSS px` (`>= 44 px`) touch paw-compass pill
    (`.hud-wayfinder-touch`, `[data-hint="ask-maddie-touch"]`, visible on touch
    when Key Hints is on or while the butterfly is active, suppressed under
    `:root[data-touch="on"]` during `vista`, `discovery`, and `playground` in
    addition to modal/battle/dialogue/photo/travel states, Milestone 283 / Track
    E19AO). Petting Maddie with `Confirm` (`Z` / `Enter` / `Space`) stays a pure
    petting interaction (hearts/purr/animation) and does not summon the hint or
    wayfinder. Displays a
    non-blocking cream storybook bubble (`.maddie-hint`, `role="status"`,
    `aria-live="polite"`, auto-fading after `5500 ms`, suppressed across all
    modal/dialogue/battle/cutscene/photo/vista/discovery/playground/banner
    overlays, Milestone 283 / Track E19AO; logic-blocked in `canAskMaddie` /
    `summon()` / `sync()` and hidden from desktop/touch Key Hints via
    `buildHudHintsView` whenever `state.playground?.active !== undefined`,
    Milestone 284 / Track E19AP) structured as a cozy horizontal row
    pairing a left-hand circular expression-reactive **Maddie** painted watercolor portrait
    medallion inside a zero-churn `.maddie-hint-portrait-slot` (`.maddie-hint-portrait`,
    `38 px` desktop / `30 px` phone `<= 500 px` height, `createPortraitMedallion("maddie", expr)`
    switching via pure `maddieHintPortraitExpression(routeNames, complete)` between `"determined"`
    on multi-stop routes and `"happy"` when the goal is right here or complete, with
    `preloadPortraitMedallions()` on summon, Milestones 282 & 537) beside
    `.maddie-hint-body` (golden butterfly badge, `MADDIE` speaker label,
    warm gold `.maddie-hint-chapter` badge, crisp route distance badge `.maddie-hint-stops`
    powered by pure `formatMaddieRouteStopsBadge(routeNames, complete)` rendering pastel
    sage-gold `N Stop(s)` or warm-gold `.is-here` `★ Right Here` / `★ All Done!`,
    interactive circular `×` dismiss
    button `.maddie-hint-close` with `pointer-events: auto`, `24×24 px` desktop
    / `>= 44×44 px` touch hit-box under `:root[data-touch="on"]`, `aria-label="Dismiss Maddie hint"`,
    and unmodified `Escape`/`Backspace` instant dismissal via pure `isMaddieHintDismissKey`,
    Maddie's spoken `.maddie-hint-text`, structured `.maddie-hint-details` rows
    with a soft teal `WHERE` pill for route directions, a sky-lavender `ROUTE`
    multi-step breadcrumb row `.maddie-hint-route` powered by pure
    `formatMaddieRouteBreadcrumbs(storyHint.routeNames)` showing hop pills
    (`role="list"` / `role="listitem"`, final hop `.is-dest` in warm gold,
    `aria-hidden="true"` `→` arrows, hidden on `< 2` areas, condensed to
    `[first, second, "…", last]` on `> 4` areas), a warm amber `TRY` pill for
    what to do next, and a hairline `3 px` bottom golden auto-fade timer strip
    `.maddie-hint-timer` / `.maddie-hint-timer-fill` hidden under both
    `prefers-reduced-motion: reduce` and `:root[data-reduced-motion="on"]`,
    stacked at `z-index: calc(var(--z-prompt) + 1)` cleanly above floating world
    prompts, Milestone 396; WCAG 2.2.1 hover (`mouseenter`/`mouseleave`) and keyboard
    focus (`focusin`/`focusout`) auto-dismiss pause toggling `.is-paused` to suspend both
    the timeout and `.maddie-hint-timer-fill` via `animation-play-state: paused`, plus
    `@media (forced-colors: active)` parity, and an 8-sprite golden butterfly-dust
    `"wayfinder-ping"` pooled watercolor burst in `src/render/overworld-tool-vfx.ts`
    triggered around Maddie/Fae via `view.triggerHealBurst?.("wayfinder-ping", burstAnchor)`
    with zero extra Pixi containers or idle draw calls, Milestone 537), and
    plays cheerful `"pet-cat"` + `"tool-sparkle"` foley with `"light"` haptic.
- `data-journal="open"` hides all touch controls while the book is open.
- The touch menu button is the JOURNAL sticker from the concept sheet: an open
  book with a teal quill (inline SVG, aria-label "journal").
- Shared pieces (`src/ui/atlas.ts`, `.die-cut` in sticker.css): atlas frames
  resolve their image file from `meta.image` via `atlasImagePath` (falling back
  to `.png` when absent), are cropped with percentage backgrounds, exact at any
  box size, and the die-cut rim is stacked hard drop-shadows that follow the
  image's silhouette. The reward card uses both.
- Backpack Treats Strip: when Fae carries one or more specialty treats
  (`carriedTreats`), a dashed cream strip (`.journal-treats-strip`) renders
  below the `NOTES` heading row showing each carried treat pill (`<Name> ×N`).
  When Fae carries no specialty treats, the strip stays hidden.
- Interactive Journal Critter Compendium (`critterFieldNote` in
  `src/core/journal.ts`, modal DOM and `fieldNoteBlurb` in
  `src/ui/journal-field-note.ts`): every owned sticker slot in `.journal-stickers` is
  clickable and keyboard-focusable (`role="button"`, `tabindex="0"`, Enter/Space
  or click/tap). Selecting an owned sticker opens a die-cut Field Note Card
  (`.journal-field-note`) centered inside `.journal-book` (max 520 px wide,
  warm paper gradient, dotted divider, reduced-motion-guarded spring pop-in),
  showing its calm portrait grounded on a circular sage-cream watercolor
  specimen wash with dashed collector ring, name, `Lv N · <chaosName>`, a
  golden `★ Old Friend` ribbon when recurring and `calms >= 3`, revealed lands
  where it lives, calm count, inline SVG feeling pills, individual coral-cream
  heart pills for each favourite treat, and a short 1-line naturalist caption.
  Dismissing via its 44 px `×` button, clicking the backdrop, pressing Escape
  (which stops propagation so the journal stays open), switching tabs, or
  closing the journal closes the card.
- **Journal Tactical Strategy Bestiary** (Milestone 261 / Elevation Track E23,
  pure `src/core/bestiary.ts` re-exported from `src/core/index.ts`,
  `src/ui/journal-bestiary.ts`, `src/ui/journal-bestiary.css`, wired through
  `src/shell/journal-view-model.ts`, `src/ui/journal-shelves.ts`,
  `src/ui/journal.ts`, and `src/ui/journal-nav.ts`): upgrades the 24-entry
  Sticker Compendium into a full RPG field guide with zero visual drift on
  existing `journal-sound` and `ui-gallery` baselines.
  - **Uncalmed Mystery Silhouette Cards**: clicking/tapping or pressing
    Enter/Space on any uncalmed `?` sticker slot (`bestiaryClue: true`) opens
    `.journal-bestiary-overlay` directly to its spoiler-safe silhouette card
    (`displayName: "???"`, distinct hand-inked wild/boss silhouette SVG, and
    accurate `CRITTER_REGION_HINTS` `"WHERE TO LOOK"` clue with zero combat or
    Milo spoilers).
  - **Calmed Tactical Field Cards**: clicking the Stickers-page
    `.journal-bestiary-banner` (shown once `calmedCount > 0`) or stepping to any
    calmed entry displays its die-cut portrait, `Lv N · <chaosName> · Base Dodge N%`
    (Milestone 312: pure `baseCritterDodgePct(world, level)` in `src/core/bestiary.ts`
    attached as `BestiaryEntry.baseDodgePct`, `null` for uncalmed silhouettes,
    matching `burstDefenseOdds`'s level curve 1-to-1), calm count
    & revealed lands, primary **Feelings & Counters** pills (`Zoomy → Play`,
    `Hungry → Snack`, `Grumpy → Soothe`, `Curious → Cast`, `Bored → Juggle`),
    **Favorite Treats**, **Battle Check** style label & post-PR-#60 seeded-RNG
    tactical tip (`CHECK_STYLE_LABELS` across all 11 check kinds, Milestone 312),
    **Battle Tell** (wind-up bubble cadence & Rainbow Lasso tip or Old Friend habit),
    **Phase-2 Signature Tell** card for mini-bosses (`BOSS_PHASE2_TIPS`, updated
    for post-PR-#60 seeded-RNG tactics in Milestone 312), and wild **Formations**
    chips.
    **Boss Watercolor Portrait Medallions (Milestone 281 / Track E19AN):**
    opening the Bestiary calls `preloadPortraitMedallions()` and replaces the
    cropped walking sprite inside `.journal-bestiary-medallion.is-portrait` with
    a `60 px` (`44 px` compact) `"happy"` circular watercolor bust medallion
    (`.journal-bestiary-bust`, `role="img"`, `aria-label={entry.displayName}`)
    resolved via `encoreBossPortraitCast(entry.critterId, entry.calmed)` for
    calmed Wave-D mini-bosses and post-reveal `hooded-kid` -> `milo` (strict
    §1.2 Milo secrecy), while non-human critters keep their die-cut `entry.image`
    sprites.
    **Live Pin-Adjusted Matchup Odds & Dream Encore Trophy Mastery Badges
    (Milestone 373):** pure zero-cycle `src/ui/journal-bestiary-detail.ts` and
    `src/ui/journal-bestiary-odds.css` (routed cleanly into `ui-journal-modals`
    and wired through `src/ui/journal-bestiary.ts` & `src/shell/journal-view-model.ts`)
    mount a compact pastel mint-gold `.journal-bestiary-odds` pill row
    (`data-boosted="on"|"off"`, `role="group"`, `aria-label="Your matchup odds"`,
    `YOUR ODDS` + `previewBestiaryMatchupOdds(level, equippedBadgeIds, gentleTiming)`
    matching `attackGradeOdds` & `burstDefenseOdds` 1-to-1 across Levels `1..12`
    with subtle `Pin Boost` / `Gentle` chips) directly below the calmed header,
    and surface `formatBestiaryEncoreBadge` in `.journal-bestiary-title-row`
    (golden `.is-encore-won` `★ Encore · N/3 ★` when won, lavender-dashed
    `.is-encore-ready` `Encore Rematch Ready` once the Shrine is unlocked,
    omitted pre-finale and on non-Encore wild critters).
  - Supports 4 filter pills (`All`, `Calmed`, `Mystery`, `Mini-Bosses`, paired
    with the right-aligned emerald-to-gold shared W3C ARIA 1.2 `role="progressbar"`
    mastery meter from `src/ui/journal-meter-bar.{ts,css}` inside
    `.journal-bestiary-filters` in `src/ui/journal-bestiary-card.ts` &
    `src/ui/journal-bestiary.ts` tracking `0..36` Cloverhollow critters calmed,
    Milestone 518), full
    keyboard (`Escape`, unmodified `X`/`B`, `ArrowLeft`/`ArrowRight`, `[`/`]`,
    unmodified `Digit1`–`Digit4` instant filter switching via `modalDigitIndex`
    in Milestone 355 / Track E19CE, scroll keys, Milestone 267 / Track E19AH)
    and gamepad navigation,
    `aria-live="polite"` + `aria-atomic="true"` on `.journal-bestiary-counter`
    so entry stepping and filter switching announce live counts cleanly, focus
    restoration to the triggering sticker slot, reduced-motion parity,
    `-webkit-touch-callout: none`, and `>= 44 CSS px` touch targets under
    `:root[data-touch="on"]` (with keyboard legend hidden in touch mode).
- The STICKERS page continues below the album with a PRIZES shelf from
  `world.arcade.prizes`. Owned prizes use the prize atlas frame, die-cut rim,
  and name; unowned prizes are dashed `?` slots without names. The shelf is
  part of the page scroll on phones.
  The shelf has a slot a prize: the claw machine's nine plushes, then the
  ticket counter's four toys. The PRIZES heading carries Fae's tickets in a
  pill like the notes page's Coins and Snacks (an orange ticket and the
  count, Milestone 45).
- **Journal Arcade Records Strip** (Milestone 116, `formatArcadeRecordPills` in
  `src/platform/minigame-records.ts`): attached directly below `.journal-prizes`
  on the right page of `NOTES` (`role="region"`, `aria-label="Arcade and fishing
  records"`, `.journal-records-strip`) only when at least one local minigame
  personal best is `> 0` (omitted when all six are `0` so fresh Journal layouts
  stay unchanged). Displays a warm-gold `BESTS` label and rounded pastel pills
  in canonical order (`★ Skee-Ball · N`, `★ Boop-a-Mole · N boops`, `★ Comet
  Cruise · N stars`, `★ Fishing Streak · N`, `★ Golden Dishes · N`,
  `★ Taco Truck · N pts`) with
  `>= 8.5:1` `#47321f` ink
  contrast and zero horizontal overflow across desktop and phone viewports.
- Complete Journal Collection Showcase (Milestone 94; pure read-only collection,
  progress, completion, Star Gem, carried-treat, and credits-summary helpers
  `STAR_GEM_VARIABLES`, `starGemsFound`, `journalStarGems`, `carriedTreats`,
  `journalKeepsakes`, `journalFish`, `journalProgress`, `valleyCompletion`, and
  `creditsSummary` extracted cleanly into zero-cycle `src/core/journal-progress.ts`
  and re-exported identically through `src/core/journal.ts` in Milestone 251 /
  Track E19AC with zero save-format or replay-hash shifts):
  - **Fish Catch Book shelf**: attached below `PRIZES` only once Fae has caught
    at least one Bubblegum Bay species (`journalFish(world, state)`). Displays
    `.journal-fish-heading` (`FISH`, `N/6` count badge, and golden
    `★ Complete!` ribbon when all 6 are caught) above a 3-column `.journal-fish`
    grid showing lazily decoded catch frames from `assets/arcade/fish-catches.json`
    via `atlasImagePath` (zero boot decode when 0 fish are caught) or dashed `?`
    for uncaught species, with a warm gold highlight on caught rare catches
    (`Moonlight Jelly`, `Golden Starfish Crown`).
  - **13 Keepsakes Gallery shelf**: attached below `FISH` (or `PRIZES`) only once
    at least one keepsake is owned (`journalKeepsakes(world, state)`:
    `star-crystal`, `star-pin`, `star-geode`, `moon-feather`, `taco-badge`,
    `clover-wreath`, `sea-compass`, `alpine-clover`, `star-whistle`,
    `loft-sketch`, `aurora-rubbing`, `shell-shard`, `festival-ribbon`). Displays
    `.journal-keepsakes-heading` (`KEEPSAKES`, `N/13` count badge, and golden
    `★ Complete!` ribbon when all 13 are unlocked; `scroll-margin-top: 8px;
    padding-top: 8px` on `.journal-fish-heading` and `.journal-keepsakes-heading`
    so pill borders stay clear of the top scroll edge) above a 4-column
    `.journal-keepsakes` grid rendering hand-crafted inline SVG charms
    (`keepsakeIcon` in `src/ui/icons.ts`, zero `<text>` nodes) + names for owned
    keepsakes or dashed `?` for locked keepsakes.
  - **Interactive Collection Field Note Cards (all 4 shelves: Critters, Arcade
    Prizes, Fish, and Keepsakes)**: owned slots in `.journal-stickers`,
    `.journal-prizes`, `.journal-fish`, and `.journal-keepsakes` are clickable
    and keyboard-focusable (`role="button"`, `tabindex="0"`, Enter/Space or
    click/tap, subtle reduced-motion-guarded hover/focus lift) and reuse the
    die-cut `.journal-field-note` card centered inside `.journal-book`
    (`Escape`, `X`, Gamepad `B`, `×`, backdrop click, tab switch, or closing
    the journal dismisses only the card and fires `"card-open"` /
    `"card-close"` paper foley):
    - Owned Arcade Prizes (`kind: "prize"`, `prizeFieldNote` in
      `src/ui/journal-field-note.ts`, `data-prize`, `data-owned`,
      `aria-label="Inspect <Name> prize note"`, Milestone 143): displays the
      prize's zoomed `AtlasImage` via `applyAtlasCrop`, name,
      `"Arcade Prize"`, `Found: <origin>` (`"Claw Machine · Mr. Pip's Arcade"`
      for the 9 claw plushies, `"Ticket Counter · Mr. Pip's Arcade"` for the 4
      counter toys, with graceful fallback for unknown IDs),
      `Home: Clubhouse Shelf`, and a bespoke storybook `blurb`. Unowned prizes
      remain non-inspectable `?` slots, and losing ownership closes an active
      prize card cleanly.
    - Caught Fish (`kind: "fish"`): displays the fish's `AtlasImage` (with a
      golden specimen ring when `rare`), name, `"Bubblegum Bay · Rare Catch"`
      or `"Bubblegum Bay · Bay Catch"`, `Found in: Bubblegum Bay Dock`,
      `Reward: +<coins> coins` (with `, +<snacks> snack` when `snacks > 0`),
      and Fae's 1-line catch note (`JournalFish.blurb`).
    - Owned Keepsakes (`kind: "keepsake"`): displays a large inline SVG charm
      (`keepsakeIcon` in `.journal-field-charm`), name, `"Clubhouse Keepsake"`,
      `Found in: <source>`, `Displayed: <displaySpot>`, Fae's 1-line memory
      (`JournalKeepsake.memory`), and a warm cream-and-gold **Dream Blessing
      Plaque** (`.journal-blessing-plaque`, hidden for stickers/prizes/fish)
      from pure `src/core/blessings.ts` (`KEEPSAKE_BLESSINGS`,
      `keepsakeBlessingFor`, `dreamBlessingBonuses`,
      `evaluateKeepsakeBlessings`, `evaluateKeepsakeBlessingsFromIds`,
      Milestone 179 / Elevation Track E9A), showing the blessing's sparkle star
      emblem (zero `<text>` SVG nodes), `DREAM BLESSING · <CATEGORY>` eyebrow,
      accent border, title, effect pill (`effectNote`), and 1-line poetic
      `summary`. The `FIELD TREASURES` modal also displays a compact
      `.journal-treasures-blessings` strip (`"✦ Dream Blessings · N/13 Active"`
      or golden `"★ 13/13 All Dream Blessings Active!"` paired in Milestone 463
      with a live `0..13` `role="progressbar"` `.journal-blessings-meter`
      (`formatBlessingsProgressLabel(active, total)`), interactive `type="button"`
      `aria-pressed` `.journal-blessing-chip` toggles, and an inline polite
      `.journal-blessing-inspector` (`role="status"`, `aria-live="polite"`,
      `aria-atomic="true"`, initially `hidden`, auto-scrolled into view on open)
      displaying each tapped blessing's sparkle star icon, uppercase category pill,
      title, gameplay `effectNote` badge, and poetic `summary`, styled in
      `src/ui/journal-blessings.css` and built in `src/ui/journal-blessings.ts`
      with `@media (hover: hover) and (pointer: fine)` zero-sticky-hover,
      `#6b9e56` `:focus-visible`, non-shrinking `translateY` + `opacity` entrance,
      dual reduced-motion, and Safari/iOS tap-selection hygiene). **Active Keepsake Dream Blessing Effects
      (Milestone 195, Elevation Track E9B):** `activeBlessingEffects` /
      `blessingEffectsFromIds` (`src/core/blessings.ts`) wires real passive
      gameplay bonuses for all 13 keepsakes with zero effect when unowned (so
      all zero-keepsake early-game sims stay hash-identical): `star-crystal`
      (+4 demo / +24 input ticks on Echo checks), `star-pin` (+2 arcade tickets
      on Skee/Mole/Comet rounds), `star-geode` (+5% calm sparkle on landed
      battle commands & Together!), `moon-feather` (+15% Peekaboo grace),
      `taco-badge` (+1 coin per Taco Truck order), `clover-wreath` (+1 energy on
      snacks, treats & Recover), `sea-compass` (+15% fishing bite window +
      glow/glint boost), `alpine-clover` (+1 steer & spring on Lean checks),
      `star-whistle` (+8% overworld walk speed), `loft-sketch` (+15% reach &
      dry-time grace on Trace checks), `aurora-rubbing` (+25% glow/Star Gem
      visibility & +15% wild notice stealth grace), `shell-shard` (+4% Great/Dodge
      & +4 Flute Friends battle assist calm, `effectNote: "+4% Great/Dodge & +4
      Flute Calm"` alongside updated honest `moon-feather` & `loft-sketch` prose
      in Milestone 312),
      and `festival-ribbon` (+1 Clubhouse garden bloom step & +1 jubilee coin on
      battle calm rewards).
    - **Interactive Scrapbook Specimen Browser** (Milestone 146; pure DOM-free
      `FieldNoteData`, `stickerFieldNote`, `prizeFieldNote`, `prizeFieldNoteData`,
      `fishFieldNote`, `keepsakeFieldNote`, `resolveFieldNote`,
      `inspectableShelfIds`, `stepInspectedItem`, `focusRestoreSelector`, and
      `treasuresSignature` extracted into `src/ui/journal-field-note-data.ts`
      and re-exported identically from `src/ui/journal-field-note.ts`,
      Milestone 190; wired via `journal.stepOverlay` / `journal.onOverlayStep` and
      `src/shell/input-shortcuts.ts`): when at least 2 inspectable entries are
      owned on the open card's shelf (`sticker`, `prize`, `fish`, or
      `keepsake`), a compact storybook pager (`.journal-field-pager`: `‹`
      `.journal-field-prev`, `aria-live="polite"` `.journal-field-counter`
      showing `1 / N`, and `›` `.journal-field-next`, hidden whenever fewer than
      2 entries are owned) renders beneath the specimen portrait / `Old Friend`
      pill. Clicking `‹` / `›`, pressing `ArrowLeft` / `ArrowRight` or unmodified
      `[` / `]` (`BracketLeft` / `BracketRight`, Milestone 367 / Track E19CM), or flicking
      Gamepad D-Pad / Left Stick Left or Right flips directly across owned
      entries on that shelf with wrap-around, firing `"page-turn"` foley and a
      light haptic without leaving the card.
    - **WCAG 2.4.3 Modal Focus Management & Browse-Synced Restoration**
      (Milestone 155, pure `focusRestoreSelector` in
      `src/ui/journal-field-note.ts`, `data-sticker` on sticker slots in
      `src/ui/journal.ts`): `.journal-field-note` and `.journal-treasures-card`
      carry `tabindex="-1"` while preserving their 2 px storybook ink outline on
      focus (zero browser ring or pixel shift). User opening moves focus into
      the active dialog card (`preventScroll: true`), and user dismissal (`×`,
      backdrop click, `Escape`, unmodified `X` / `B` via `isTreasuresDismissKey`, or unmodified
      `Backspace` (Milestone 376 / Track E19CS)
      with `preventDefault()` + `stopPropagation()` in `src/ui/journal-field-note.ts`
      so the underlying Journal stays open, Milestone 367 / Track E19CM, Gamepad
      `B`, skipping programmatic clears
      on Journal close or tab switch) restores focus directly onto the
      currently inspected entry's visible slot via `focusRestoreSelector` (e.g.
      browsing `Frog Plush` -> `Pup Plush` with `ArrowRight` restores focus
      onto `[data-prize="pup-plush"]`), falling back to the saved trigger
      element if still connected and visible. `.journal-treasures-card`
      similarly saves and restores focus to its trigger button on dismissal.
    - **Critterpedia Field Note Enrichment Plaques** (Milestone 489, zero-cycle
      `src/ui/journal-field-note-extra.{ts,css}` routed into `ui-journal-modals`,
      wired into `src/ui/journal-field-note-dialog.ts`): brings storybook
      enrichment plaques (`.journal-field-extra-plaque`, signature-cached for
      live sync without DOM churn) matching `.journal-blessing-plaque` to the
      other three Field Note categories while strictly hiding on Keepsakes
      (`blessingId !== null`) so the Keepsake Dream Blessing Plaque remains
      100% untouched:
      - **Bubblegum Bay Fish** (`.is-fish`, aqua-gold, pure `fishWeatherFieldExtra`
        computing dynamically from `fishWeatherBonus("bay", 0, mode)` across
        `"sunshower"`, `"twilight-fireflies"`, `"breeze-petals"`, and
        `"snow-flurry"`): displays `SKY FORECAST · BUBBLEGUM BAY`, matched
        signature skies sorted by multiplier with exact `+N% Catch Boost` badge
        (`starfish` `Twilight Fireflies · Rainbow Sunshower` `+55%`, `koi`
        `Rainbow Sunshower · Blossom Breeze` `+50%`, `jelly`
        `Twilight Fireflies · Snow Flurry` `+55%`, `shell`
        `Blossom Breeze · Snow Flurry` `+30%`) or `All Bay Skies` /
        `+15% Active Sky Bite` for common catches (`minnow`, `perch`).
      - **Boss Critter Stickers** (`.is-encore`, lavender-gold, turning radiant
        gold `.is-complete` at `3/3 ★`, mapping `lookout-gull` -> `gull` and
        `starry-owl` -> `moon-owl` onto `view.encoreSummary?.entries`): displays
        `DREAM ENCORE · SHRINE BOSS`, live `Phase 2: <phaseTitle>` from
        `bossPhase2Profile` (strictly masked to `Dream Memory Rematch` on
        `hooded-kid` per §1.2 Milo secrecy), live star pips (`★★☆ · 2/3 ★`),
        and Shrine rematch/mastery status.
      - **Wild Critter Stickers** (Milestone 491, `.is-critter`, soft sage-meadow
        gradient `#f4fbf3 -> #dff2dd` turning radiant butter-gold `.is-complete`
        when `oldFriend === true`, completing 100% 73-of-73 Field Note Inspection
        Cards across 41 Critter Stickers + 6 Fish + 13 Arcade Prizes + 13 Keepsakes):
        resolves only when `sticker.owned === true` and `sticker.fieldNote !== null`
        (unowned/mystery stickers stay strictly spoiler-free and return `null`),
        displaying `FIELD SCOUT · CRITTER BOND`, bond milestone heading
        (`Old Friend Bond Reached!` / `Almost Old Friends!` / `Budding Valley Friendship`),
        live `★ Old Friend!` or `N Calm(s)` pill badge, and spoiler-safe region
        habitat hint via `bestiaryRegionHint(item.id)` (`accent: "#5c9e64"`), with
        compact sticker-card vertical spacing so both `1280×720` desktop and
        `874×402` phone touch fit with zero vertical overflow or clipping.
      - **Arcade Prizes** (`.is-prize`, blush rose-gold, turning radiant gold
        `.is-complete` at full set): displays `PLUSH COLLECTION · BEDROOM SHELF`,
        live `N/13 Plushes` or `★ 13/13 Complete!` badge, and Bedroom Shelf Room
        Decor display note.
  - **Backpack Charm Pins & Pin Point (PP) Budget** (`content/badges.json`,
    `src/core/badges.ts`, `src/content/badge-parsers.ts`,
    `src/ui/journal-badges.{ts,css}`, `src/ui/journal-badges-card.ts` (modular
    emblem/card/trigger DOM builders & types re-exported identically from
    `src/ui/journal-badges.ts`, Milestone 283 / Track E19AO),
    `src/ui/journal-badges-loadout.{ts,css}` (live Seeded-RNG Battle Odds
    preview, `Unpin All`, smart Charm Loadout presets, and Active Bonuses sync,
    Milestone 366),
    `public/assets/badges/badges.{webp,json}`,
    `art/recipes/charm-pins.json`, Milestone 247 / Elevation Track E6, Art Wave
    B2):
    - Fourteen unique hand-inked watercolor die-cut Charm Pins (`steady-star`,
      `lucky-clover`, `swift-sneakers`, `cozy-apron`, `bubble-charm`,
      `feelings-glasses`, `counter-bell`, `sparkle-magnet`, `buddy-beat`,
      `treat-saver`, `lasso-loop`, `lullaby-bell`, `encore-ribbon`,
      `friendship-ribbon`) packed into a `1024x1024` alpha-WebP atlas
      (`172.5 KB`, `q92`, PSNR `43.31 dB`).
    - Level-scaled **Pin Point (PP)** budget (`maxPinPoints(level)` = base `4`
      PP, `+1` PP every `2` levels, capped at `10` PP at Lv `13+`), enforced
      purely by `canEquipBadge` / `equipBadge` / `unequipBadge` / `toggleBadge`
      with `ownedBadgeIds` unifying explicit purchases/gifts (`state.badges`)
      and starter/mini-boss/tool/Clubhouse unlocks without mutating unequipped
      replays. `# buy-badge: <id> <price>` and `# gift: badge <id>` story tags
      are supported in `applyItemTags` and validated in `storyTagErrors`.
    - Surfaced in the Journal via a two-column **BACKPACK CHARM PINS** dialog
      (`src/ui/journal-badges.{ts,css}`, with a `34 px` / `26 px`-phone circular
      smiling **Fae** watercolor bust curator medallion `.journal-badges-curator`
      via `src/ui/journal-curator-medallions.css` completing 11-of-11 Journal
      showcase curator medallions in Milestone 322, opened from `.journal-pins-banner`
      below `PRIZES`/`KEEPSAKES` on `NOTES`, `.journal-pins-treasures-btn` in
      `FIELD TREASURES`, or unmodified non-repeat `KeyB` while the Journal is
      open with no other Journal overlay active — `handleKeydown` in
      `src/ui/journal-nav.ts` always runs `handleOverlayKeydown` before
      `KeyB -> togglePins` so pressing `B` while any modal is open dismisses or
      stays handled by that active modal instead of hijacking `B` to open Charm
      Pins, Milestone 262 / Track E19AG, keeping the 3
      right-edge bookmark tabs `NOTES`/`MAP`/`OPTIONS` and existing Journal
      baselines untouched) showing PP pips, equipped pin chips, active bonuses,
      `All`/`Owned`/`Shop` filters (emitting `"paper-flip"` foley + light haptic
      via `onFilterChange` / `onBadgesFilter` strictly when the active filter
      changes via click or `[`/`]`, Milestone 251 / Track E19AC), die-cut WebP
      icons, `Equip`/`Equipped ✓`
      toggles, and `Buy · Nc` shop purchases with full WCAG focus management,
      `aria-live="polite"` on `.journal-pins-pp` (`ppPill`) and
      `.journal-pins-count` (`countPill`, paired inline beside the compact
      rose-to-gold shared W3C ARIA 1.2 `role="progressbar"` mastery meter
      `.journal-meter-bar.is-rose.is-inline` from `src/ui/journal-meter-bar.{ts,css}`
      tracking `0..14` Backpack Charm Pins collected, Milestone 518), full keyboard parity (`Escape`/`X`/`B`
      dismissal without `Ctrl`/`Meta`/`Alt`, `[`/`]` filter cycling moving focus
      to the active filter button, `PageUp`/`PageDown` scrolling across
      `[albumList, equippedCol, card]`, and `Arrow`/`Home`/`End` focus stepping
      across visible overlay buttons via `focusableOverlayButtons`, Milestone
      250 / Track E19AB), `>= 44 px` touch targets, Reduced Motion parity, and
      Safari tap hygiene.
    - **Live Seeded-RNG Battle Odds Preview, `Unpin All` & Smart Charm Loadout
      Presets** (`src/ui/journal-badges-loadout.{ts,css}`, routed into
      `ui-journal-modals`, Milestone 366): completes Cloverhollow's Seeded-RNG
      transparency triad alongside Battle Field Guide Peek and Dream Memory
      Shrine. Mounted inside `.journal-pins-equipped-col` between
      `.journal-pins-equipped-list` / `.journal-pins-empty` and
      `.journal-pins-effects`, `.journal-pins-odds` (`role="status"`,
      `aria-live="polite"`, `aria-atomic="true"`, `data-boosted="on"|"off"`)
      evaluates `previewCharmLoadoutOdds(equippedIds, getGentleTiming())`
      matching `src/core/battle-rng.ts`'s exact Lv 2 Plaza critter attack and
      burst-defense odds (`Great N% · Miss N% · Dodge M%`, starting at
      `Great 20% · Miss 5% · Dodge 28%` with a subtle `Gentle` chip when Gentle
      Timing is active). Below it, `.journal-pins-tools` (`role="group"`,
      `aria-label="Charm Pin loadouts"`, hidden until Fae owns `>= 2` pins or
      has `>= 1` pin equipped) offers 3 PP-safe smart preset pills (`🍀 Luck`,
      `✨ Sparkle`, `🛡 Cozy` via `BADGE_PRESETS` & `planBadgePreset`, unpinning
      before pinning so freed Pin Points are immediately available, reflecting
      active matches via `aria-pressed="true"`, and disabling cleanly when no
      matching pins are owned) plus one-click **`Unpin All`**
      (`data-pins-clear="true"`, disabled at 0 equipped pins with automatic focus
      preservation, also triggered via unmodified keyboard `U` with `!event.repeat`
      guard beside 1-key `L` (`Luck`) / `S` (`Sparkle`) / `C` (`Cozy`) preset hotkeys inside
      `src/ui/journal-badges.ts`, Milestones 371 / Track E19CP & 414 / Track E19DP), all enforcing `>= 44 px` touch targets under
      `:root[data-touch="on"]`, `@media (hover: hover) and (pointer: fine)`
      zero-sticky-hover, `#6b9e56` `:focus-visible`, dual Reduced Motion parity,
      and `-webkit-touch-callout: none`.
    - Cross-system E6 × E7 × E18A combat wiring (Milestone 260 / Track E22):
      `BattleFoe.statuses` tracks critter-targeted Cozy Statuses (`sleepy`,
      `tangled`, `distracted`) per foe in multi-critter formations while party
      statuses (`bubbled`, `giddy`) stay shared on `battle.statuses` via
      `filterStatusesByTarget`, `mergeBattleStatuses`, `applyMultiFoeStatuses`,
      `syncBattleTarget`, `updateTargetFoe`, and `advanceMultiFoeTurn` (soothed
      foes drop critter statuses cleanly without leaking onto the next target,
      and `Buddy Beat` GREAT `Juggle` spreads `distracted` to every hit foe);
      `applyFormationStartBadges` applies `Bubble Charm` and `Feelings Glasses`
      across both `startFormationBattle` and `startBattle`; `startEncoreBattle`
      honors `Bubble Charm`, `Feelings Glasses`, and `Sparkle Magnet`; and
      `applyPlainSnack` / `stepTreatMenu` enforce `pure-heart` guards so
      `Cozy Apron` and `Treat Saver` never bypass the Pure Heart challenge.
  - **Completion Ribbons & MAP Footer Pills**: `STICKERS` and `PRIZES` headings
    also show the golden `★ Complete!` ribbon once every entry in their shelf is
    owned. The MAP footer dynamically attaches `Fish N/6` and `Keepsakes N/13`
    pills whenever their owned count is greater than 0 (detached at 0).

## 10. Save and load
- **3 Illustrated Storybook Save Bookmarks (`src/shell/save-slots.ts`,
  `src/shell/save-slots-summary.ts`, `src/shell/save-storage.ts`, Milestone 264 /
  Track E24; pure zero-I/O, zero-cycle `src/shell/save-slots-summary.ts` extracted
  in Milestone 325 / Track E19BN for slot keys, `SLOT_THEMES`, `landAccentColor`,
  `formatSavedTimestamp`, `partyIdsForSlot`, `summarizeSlot`, and `rawDigest`,
  re-exported identically from `src/shell/save-slots.ts` so `save-slots.ts` stays
  `< 430` lines and `save-slots-summary.ts` stays `< 290` lines):** Three isolated
  save slots (`SlotIndex = 1 | 2 | 3`, keys `cloverhollow-save-slot-1`,
  `cloverhollow-save-slot-2`, `cloverhollow-save-slot-3`) plus active bookmark
  pointer (`cloverhollow-active-slot`) and slot timestamp/mirror metadata
  (`cloverhollow-save-meta`), stored via `@capacitor/preferences`
  (`defaultSaveStorageAdapter`: UserDefaults on iOS and `localStorage` in the
  browser) behind a single self-recovering FIFO write queue
  (`createSaveSlotManager`).
  - **Automatic Legacy Migration & Compatibility:** On boot (outside `?qa=`
    URL packs and blocked QA boots), if Slot 1 is empty and legacy key
    `cloverhollow-save` contains a valid parseable save, `bootLoad()` migrates
    it automatically into `cloverhollow-save-slot-1` with zero data loss
    (leaving unparseable QA sentinels untouched). Writes and erasures on Slot 1
    mirror cleanly to `cloverhollow-save` so portable save backup export/import
    (`src/shell/save-backup.ts`) and legacy tooling stay compatible, while
    writes and erasures on Slots 2 and 3 remain strictly isolated and never
    touch Slot 1 or `cloverhollow-save`.
  - **Active-Slot Isolation & Operations:** `asSaveStore()` exposes a
    `SaveStore` dynamically bound to `activeSlot`, routing live autosaves,
    `pagehide` flushes, Battle Defeat resume, and backup imports strictly to
    the active bookmark slot. Supports pure `summarizeSlot` metadata projection
    (area/land accent, 4-Act campaign `actNumber`/`actLabel`/`actComplete` via
    `evaluateCampaignActs` in Milestone 339, optional occupied-only `partyLevel`
    & `masteryPercent` across the 6 Field Treasures Valley Mastery pillars via
    pure zero-cycle `evaluateSlotMastery` in `src/shell/save-slots-mastery.ts`
    with post-finale Encore secrecy in Milestone 388, party member IDs,
    sticker/gem/ribbon counts, Explorer/Legend crown, deterministic
    `formatSavedTimestamp`), safe `copySlot(from, to)`, and `eraseSlot(slot)`.
- Format: `{ version: 11, state }` (Milestone 247 / Track E6 Save v11 lock),
  the whole core state, including the serialized Ink state (story variables and
  choices), the party, stickers, the set pieces' moods, this visit's recurring
  critters, the calm counts, the lantern, coins and snacks, optional specialty
  `treats` (omitted when empty; validated when present as a record of valid
  treat ids with integer counts `1..99`), optional persistent `life`, `energy`,
  and `magic` on `State` plus per-member `life`, `energy`, and `magic` on
  `PartyMember` (omitted when at full level-scaled max so full-vital saves remain
  bit-identical; validated when present as integers `0..99`), optional `badges`
  and `equippedBadges` (omitted when empty so unequipped saves & replays stay
  bit-identical; validated as unique kebab-case IDs with `equippedBadges` a
  strict subset of `badges`), the PRNG, the tick, arcade state, prizes,
  XP and the party's XP are included. Version 1 (Maddie in `maddie` and
  `trail`), version 2 (no lantern), version 3 (no coins or snacks), and
  version 4 (one critter of each kind, no recurring critters) are refused and
  start a new game. Loading restores it exactly: the state hash matches, and
  `stableHash` skips undefined values (as JSON does) so a state and its saved
  copy hash the same.
- Older saves upgrade, gaining what later versions added as a new game
  starts it: version 5 `arcade: null`, `prizes: []`, `tickets: 0`, and
  `calms: {}`; version 6 `tickets: 0` and `calms: {}` (Milestone 45); version
  7 `calms: {}` (counted from then on); version 8 `finale: null` (Milestone
  56); version 9 upgrades calm counts to XP using the current critter table and
  starts friends at Fae's resulting level; version 10 upgrades seamlessly to
  version 11 (`upgrades[10] = {}`, preserving all optional fields including
  `treats`, `caughtFish`, `cutscenesSeen`, `puzzles`, `encore`, `decor`,
  `garden`, `toolTiers`, and `seedPouch` with optional `badges`/`equippedBadges`
  omitted). Before version 8 every recurring critter gains `notice: 0`
  (Milestone 51). Version 4 and older, a version from the future (`>= 12`), and
  any mid-game save are refused.
- `parseSave(json, template)` accepts only a state with the template's exact
  shape (a fresh game state: every key, the same primitive types, all the way
  down; null slots may hold null or an object; every element of an array
  matches the template array's first element, so each party member and trail
  point is checked; a new game has no recurring critters out, so `wild` is
  checked against a fixed shape). Any other version or shape starts a new
  game instead of crashing later. A change to the state's shape bumps the
  version. Content growing is not a shape change: a set piece added since the
  save was made starts in chaos when it loads (`parseSave` lays the saved
  critters over the template's). The battle slot is the one exception to
  bumping: a save is only written after a battle has ended, so `battle` is
  always null in a save, and `parseSave` refuses one where it isn't. The
  battle's own shape can change without a new version (Milestone 40 did).
  Nothing is saved in the morning or the credits either, so `parseSave`
  refuses a save whose `finale` isn't null (Milestone 56). Cutscenes follow the
  same transient contract (Milestone 186): optional `state.cutscene` is omitted
  outside active cutscenes and `parseSave` refuses any mid-cutscene save, while
  optional `state.cutscenesSeen` (kebab-case cutscene IDs, omitted when empty)
  round-trips cleanly in current `SaveData.version = 11` (and migrated `v10` saves).
  Optional `state.puzzles` (`Record<string, boolean>`, kebab-case puzzle IDs,
  omitted when empty) persists solved spatial puzzles cleanly in `SaveData.version = 11`
  (and migrated `v10` saves) while transient `state.puzzleArea` (live room crate/mirror/lasso/flute-wheel
  state) is omitted until interaction, cleared on area transitions, and
  stripped on serialize/parse (Milestone 193).
  Optional `state.encore` (`EncoreRecord`: `{ bosses, trophies }`, omitted when
  empty, validated by `validEncoreRecord` in `src/core/encore.ts` /
  `src/core/save.ts`, Milestone 191) and optional `state.decor` (`DecorState`:
  `{ swatch?, unlockedSwatches?, pedestals?, bedroomSlots?, visitorOffset?,
  fishTraded? }`, normalized and omitted when default, validated by `validDecor`
  in `src/core/save.ts`, Milestone 195) likewise round-trip in `SaveData.version = 11`
  (and migrated `v10` saves) while keeping existing saves and recorded sims bit-identical.
- Autosave (the shell, never blocking a frame) when Fae arrives in an area,
  a battle, arcade game, or cutscene ends, a dialogue closes, or the journal
  closes. The trigger is a pure function of the previous and next state
  (`autosaveNeeded`), and it is false while `finale` isn't null or `cutscene`
  is active: the dream's last save is the ending's snapshot (section 7.4). Fixture resets don't save.
  In live unpaused gameplay outside QA packs, title, and the harness room, a
  successful autosave displays a compact non-blocking die-cut quill pill
  (`createSaveToast` in `src/ui/save-toast.ts`, keeping `.save-toast-label` strictly `"Saved"`,
  paired in Milestone 444 with a ribbon-coded `.save-toast-slot` mini-pill via optional
  `show(slot?: SaveToastSlot)` & pure `formatSaveToastSlot(slot)` showing `"Slot 1"` sage
  `#e3f4db`/`#5c9148`, `"Slot 2"` blush-rose `#ffe6f0`/`#c96b8f`, or `"Slot 3"` sunlit-gold
  `#fff2c2`/`#c99626` from `slotManager.activeSlot()` in `src/main.ts`, bottom-right on
  desktop and bottom-center on touch devices under `data-touch="on"` so it
  never overlaps the bottom-right `✓`/`×` buttons, auto-hiding after 1800 ms,
  respecting reduced motion, and hidden during photo, battle, journal, title,
  and credits overlays).
- Resilient save storage queue (`createSaveStore` & `shouldShowSaveToast` in
  `src/shell/save-storage.ts`, Milestone 122): wraps Capacitor `Preferences`
  behind an injectable `SaveStorageAdapter` (`{ get, set, remove }`) and
  serializes concurrent `write()` and `clear()` operations on a strict FIFO
  queue that always recovers from errors. A rejected `set()` (e.g. Safari
  Private Mode or storage quota failure) resolves to `false`, leaves `last()`
  untouched, suppresses the `"Saved"` toast, and never poisons subsequent saves;
  a rejected `get()` returns `null` cleanly, and `clear()` resets `last()` even
  if `remove()` rejects.
- Shared resilient preference store (`createPreferenceStore` in
  `src/platform/preference-store.ts`, Milestone 125): wraps a single
  `@capacitor/preferences` key behind an injectable `PreferenceAdapter`
  (`{ get, set }`), serializes writes on a self-recovering FIFO queue (so a
  rejected `set()` returns `false` without poisoning future writes), and always
  marks `isLoaded() === true` even if `get()` rejects (delivering `null`
  cleanly). Used by `src/platform/audio.ts` (`cloverhollow-audio`),
  `src/platform/game-settings.ts` (`cloverhollow-settings`), and
  `src/platform/minigame-records.ts` (`cloverhollow-records`).
- Tab/iOS background lifecycle and `pagehide` flush (`src/shell/lifecycle.ts`,
  Milestone 119): `shouldFreezeLiveLoop` pauses live fixed-timestep ticking,
  drops elapsed accumulator time, and avoids background WebGL redraws while
  `document.hidden` during unpaused play (or while an area loads) without
  affecting paused harness stepping. On `visibilitychange` when hidden, the
  shell clears held keys (`Keyboard.clearAll()`), gamepad taps, and touch
  arrows, resets the accumulator, and (along with `pagehide`) flushes a quiet
  autosave without showing the save toast whenever `shouldFlushSaveOnHide`
  confirms eligible unsaved live overworld progress (never in QA mode, title,
  harness, finale/credits, or mid-battle/arcade). On returning visible, the
  ticker clock resets cleanly and queues a fresh draw.
- Boot: a valid save resumes the game; otherwise a new game starts.
- Portable save backup envelope (`src/shell/save-backup.ts`, Milestone 132):
  pure export/import helpers wrapping `serializeSave` without bumping the core
  save version (`SaveBackupEnvelope` with `app: "wilds-of-cloverhollow"`,
  `format: 1`, `exportedAt`, `area`, `areaName`, `stickers`, `save`),
  `saveBackupFilename(area, tick)` sanitizing area ids to lowercase
  `[a-z0-9-]`, `formatSaveBackup(state, world, exportedAtIso)` emitting
  pretty-printed JSON, and `parseSaveBackup(raw, fresh, speciesXp, thresholds)`
  strictly validating either a `SaveBackupEnvelope` or a raw `serializeSave`
  JSON string via `parseSave` and returning `null` (never throwing) on any
  malformed, unknown-app, unknown-format, or corrupted payload.
- QA mode never reads or writes `cloverhollow-save` and never autosaves. QA
  packs are separate files in the dev/harness-only save library; movement,
  doors, and ending events cannot change the player's slot. Opening the QA
  console during normal live gameplay leaves `cloverhollow-save` untouched;
  applying any state-mutating cheat outside an active pack activates a synthetic
  `Sandbox` pack (`QA · Sandbox`), immediately blocking autosave and writes to
  `cloverhollow-save`. Switching to a QA pack or saved QA slot from inside the
  console loads it cleanly in-place without touching the player's slot. The QA
  menu can be cancelled back to the prior title mode, and a harness fixture
  reset clears the active pack and badge. The console's `save` command (section
  11) keeps slots under `cloverhollow-qa-save:<name>`, indexed by
  `cloverhollow-qa-slots`, never inside the player's key.
- `tools/qa/build-saves.ts` is the only writer of the save library: it cuts
  story packs from the golden path's recorded runs (Milestone 68, one
  continuous story from a new game to the credits) and setup packs from a QA
  fixture's first tick. `just check` fails when a pack or
  `content/qa/saves.json` differs from what it writes, or when a pack file has
  no spec there.

## 11. Harness and agent control (locked)
- The dev hook `window.__cloverhollow` exists in dev builds and in harness
  builds (`vite build --mode harness`). Production builds must not contain it;
  `just build` checks this.
- Hook API v1:
  - `version` is the literal number `1`; `isPaused()` reports the real-time
    loop state. `step()` returns `{ tick, x, y, facing }`.
  - `pause()` and `resume()`: stop or start real-time ticking.
  - `step(ticks)` returns a Promise. It pauses real-time ticking if it is
    running, advances exactly N ticks with the currently held input (queued
    `input()` frames first, then live devices), loads the area it ends in,
    then renders once. It loads no area it only passes through (owner,
    2026-10-18), and warms none either (2026-11-23): the door fade's prefetch
    (section 4, transitions) belongs to the real-time loop, and a replay
    warming every room it crossed left each one's decoded art in the Assets
    cache with no swap to unload it, minutes of cost in CI's software-rendered
    WebKit. If the step left its first area at any tick, the last is loaded
    afresh, so the view and camera are what loading each area in turn would
    leave. Pausing, holding real keys, then stepping gives deterministic
    tests with real key presses.
  - `input(frame, ticks)`: hold an action frame for the next N ticks, paused or
    running.
  - `getState()`: the full JSON state.
    It includes the serialized `ink` state and nullable `dialogue` state.
  - `hash()`: the deterministic state hash.
  - `reset({ seed, fixture })`: restart from a named fixture in
    `content/fixtures/` (test-only starting setups such as `new-game`), leaving
    the game paused. Returns a Promise that resolves once the fixture's area
    has loaded. The default is `new-game`; unknown names throw an error listing
    known fixtures.
  - `boot.title()`: the title's mode (`fresh`, `continue`, `confirm`), or
    null once the game has started.
  - `qa.active()` reports whether a QA pack is loaded, and `qa.packs()` lists
    the dev/harness-only pack metadata.
  - `cutscene` (optional dev/harness control, Milestone 186): `play(id)` starts
    a validated cutscene from `world.cutscenes` cleanly in the current state,
    `active()` returns the running cutscene ID or `null`, and `list()` returns
    sorted cutscene IDs; `renderInfo().cutscene` reports live `letterboxPx`,
    `camera`, `tempActors`, `emotes`, `effects`, and `skipProgress` (or `null`
    when inactive).
  - `save`: `clear()` deletes the slot; `last()` is the tick and hash of the
    latest completed save write; `loaded()` is the tick and hash of the save
    restored at boot, or null for a new game; optional `exportBackup()` formats
    the active state as a `SaveBackupEnvelope` JSON string and optional
    `importBackup(raw)` validates, persists, and reloads a backup envelope or
    raw save string (returning `false` on invalid input or in QA mode).
  - `renderInfo()`: read-only render facts for tests: the loaded `area`, the
    fade alpha, `cachedAreaTextures` (area texture URLs still in Pixi's Assets
    cache), the depth layer's draw order (`{ label, zIndex }[]`, with `fae`,
    each party member's id such as `maddie`, and `prop:<id>`, one entry per
    strip), `props` (each prop's `{ id, state,
    strips }`, every strip's world `left`, `right`, and `zIndex`), Fae's
    current `animation` and `frame`, `party` (each member in party order as
    `{ id, hidden, animation, frame }`, `hidden` being its fraction behind its
    leader), plus prompt and dialogue summaries. `npcs` lists each person in
    the area as `{ id, frame, facing }`. `ambient` lists current flyers as
    `{ id, x, y, frame }` in world units, and is empty for an area without
    flyers. `battle.layout` includes `party`, the
    members' CSS-px points, and `battle.check` the check's geometry
    (section 8). For Trace it is `{ kind: "trace", rect: { x, y, width,
    height }, brush: { x, y }, points: [{ x, y }], checkpoint, hintAt }`, all
    coordinates in CSS px except the brush and points, which are in the
    authored 0..1000 square. For Echo it is `{ kind: "echo", side, x, y,
    hintAt }` in CSS px. `marks` lists the recurring critters' "?" and "!" as
    `{ key, mark, x, y }`, each at its sticker's bottom centre in CSS px
    (Milestone 51). `finale` is the core's `finale` (`null`, `morning`, or
    `credits`); `credits` is `{ entries }` while the credits show (each
    `{ section, name, image }`, from `creditEntries`, section 7.4), otherwise
    null (Milestone 56). `timeOfDay` reports the active `TimeOfDayPhase`, and
    `photoMode` reports whether Photo Mode is active (`settings.photoMode` /
    `settings.setPhotoMode` expose the same flag on the dev hook).
    `paperFlipScaleX` reports Fae's active Paper-Flip horizontal turn scale
    (`1` when idle, paused, in `harness`, or under Reduced Motion), `healBurst`
    reports `{ active, kind, particles }` for the pooled overworld rest-heal,
    camp healing, and celebration (`"ribbon-earned"`, `"puzzle-solve"`,
    `"gem-found"`) watercolor bursts (Milestones 334 & 363), and
    `battle.faePose` / `battle.partyPoses` report the active battle actor pose
    animation names; the dev/harness hook also exposes optional
    `previewDialogueTags(tags)` for testing `# pose:` tag rendering during an
    open dialogue without mutating core state.
- While dialogue is open, HTML carries `data-dialogue="open"`; movement, doors,
  cancel, and menu are ignored. Confirm reveals the current line, advances it,
  or selects the highlighted choice. Up/down edges wrap the selection.
- The QA console (Milestone 67, upgraded to a unified tabbed storybook GUI;
  QA packs, save slots, menu, badge, touch trigger, and error UI extracted into
  `src/dev/qa-packs.ts` `< 265` lines and re-exported identically from
  `src/dev/qa.ts` `< 640` lines in Milestone 303 / Track E19BA; further split in
  Milestone 330 / Track E19BQ by extracting zero-cycle `src/dev/qa-console-ui.ts`
  (`< 220` lines for `QaSettingToggleId`, `QA_SETTING_TOGGLES`,
  `qaSettingPressed`, `QaSettingsSnapshot`, `QaConsoleSnapshot`,
  `QaConsoleHandlers`, `buildSavesTab`, and `buildSettingsTab`, re-exported
  identically from `src/dev/qa.ts` `< 480` lines) to enforce a global `<= 600`-line
  ceiling across every non-`types.ts` / non-`main.ts` file in `src/`; further
  tightened in Milestone 307 / Track E19BC by extracting pure zero-cycle
  `src/core/puzzles-lasso.ts` (`< 310` lines, re-exporting `triggerLasso` &
  `stepLassoSwing` identically from `src/core/puzzles.ts` `< 560` lines) and
  modular `src/shell/audio-sync.ts` (`< 100` lines, slimming `src/main.ts`
  `< 775` lines), enforcing a global `<= 800`-line architecture ceiling across
  every non-`types.ts` module in `src/`),
  dev and harness builds only: built lazily on first open so its DOM never sits
  on the page while unused. Backquote (`` ` ``) toggles it during gameplay
  (normal or QA mode); holding `Q` (`KeyQ`) for `500 ms` opens it from anywhere
  (normal gameplay, QA gameplay, title, or `.qa-menu`, ignored in text inputs,
  while a quick tap of `Q` on the title still opens `.qa-menu`); tapping
  `.qa-badge` opens it in QA mode; and on touch (`data-touch="on"`), a compact
  dev/harness-only `.qa-touch-trigger` (`"QA"`) opens it during live gameplay
  when no QA pack is active (hidden on title, credits, photo mode, QA menu, and
  while open, and replaced by `.qa-badge` once a pack or `Sandbox` activates).
  Backquote, Escape, or `Close (Esc)` closes it. Opening via keyboard focuses
  `.qa-console-input`. While open the world is frozen (no core ticks run), and
  the root carries `data-qa-console="open"`. Its header shows `"QA console"`,
  the active mode badge (pack label or `"Live game (edits enter QA)"`), and
  three tabs (`Cheats`, `Saves`, `Settings`) above an always-visible bottom
  `.qa-console-log` and `.qa-console-form`:
  - `Cheats`: Supplies range sliders (`Coins` 0–999, `Snacks` 0–99, `Tickets`
    0–999), Party Level member selector + slider (1–99 with live `Lv N (XP)`),
    Tools toggles (`Lantern`, `Lasso`, `Flute`, `Map`), and Collections & Story
    controls (`Keepsakes`, `Star Gems`, `Fish` toggles; `All Stickers`, `All
    Prizes`, `+1 All Treats`, `Ripen Garden`). Every GUI state edit routes
    through `runConsoleCommand` and re-syncs from live `State`.
  - `Saves`: inline QA slot saver (`data-qa-slot-input` + `Save Slot`), `Export
    Save` (`[data-qa-export]` in the log), `New Game (Clean Reset)`
    (`[data-qa-reset]`), and a scrollable list of all QA packs
    and saved QA slots (`.qa-console-pack`, marking active with
    `aria-current="true"`), clicking any entry loads it immediately in-game,
    resets transient overlays, reloads the target area cleanly, and closes the
    console.
  - `Settings`: live toggles (`Gentle Timing`, `Key Hints`, `Reduced Motion`,
    `Mute Audio`, and `Photo Mode` when in the free overworld) plus `Text Speed`
    segmented buttons (`Cozy`, `Brisk`, `Instant`).
  - Its commands are pure functions (`runConsoleCommand` in the dev module) over
    the real state: `help`; `xp <fae|member> <n>` and `level <fae|member> <n>`
    (levels 1 to 99; a level moves XP to its threshold); `coins`, `snacks`, and
    `tickets` (capped at 999, 99, and 999, the layouts the journal and battle
    menu were tested at); `treats all|<id>` (adding +1 of every specialty treat
    or the named treat id, capped at 99); `stickers all|<id>` and `prizes
    all|<id>` (granting from the catalogues); `fish all|clear` (catching every
    Bubblegum Bay species or clearing `caughtFish`); `gems all|clear` (setting
    the closed seven `STAR_GEM_VARIABLES` `gem_park`, `gem_bay`, `gem_trail`,
    `gem_pass`, `gem_cavern`, `gem_woods`, `gem_hills` to true or false,
    Milestone 120); `lantern|lasso|flute|map on|off`, which set exactly the four
    tool story variables `has_lantern`, `has_lasso`, `has_flute`, and `has_map`;
    `keepsakes on|off`, which toggles the closed twelve quest-keepsake story
    variables (`cavern_chime_rung`, `spice_returned`, `gem_reward_all`,
    `sanctuary_reward_14`, `sue_compass`, `jordan_clover`, `buster_reward`,
    `milo_loft_visited`, `rosie_cottage_visited`, `summit_aurora_read`,
    `island_shells_solved`, `festival_toast_done`; an undeclared story variable
    is an error); `garden ripe` (ripening the clubhouse garden); and
    `weather [clear|auto|sunshower|breeze-petals|snow-flurry|twilight-fireflies]`
    (inspecting `getCozyWeatherMode()` when called with no argument or updating
    `setCozyWeatherMode` without altering the GUI QA console layout, Milestone
    220). `save
    <name>` keeps the state in a QA-only slot listed in the QA menu and `Saves`
    tab; `export` shows the state's save file for a bug report or the library;
    `reset` (and the `New Game (Clean Reset)` button in `Saves`) exits QA mode,
    clears stale transient runtime state, resets `cloverhollow-save`, reloads
    the fresh starting area, and closes the console. Nothing else the console
    does autosaves or touches the player's slot. On a physical iPhone or iPad,
    `just ios-device-dev` installs the harness with this console and the
    title long press (section 3.2.1).
- Deliberately absent: arbitrary flag setting, teleporting, and eval. Fixtures
  and QA save packs are the labeled test-only shortcuts; teleporting, eval, and
  arbitrary flag setting remain absent, and the console's settable story
  variables are its closed tool and keepsake sets.
- Screenshots come from the browser (Playwright or Chrome DevTools MCP), so
  they include the DOM UI.
- `renderInfo().arcade` is null outside an arcade game, otherwise the open
  game's close-up as drawn, in CSS px, read back from the DOM. The claw:
  `{ game: "claw", phase, machine, glass, plate, chute, claw: { x, y, open },
  plushes: [{ id, x, y, size, held }] }`, the claw's `y` its prong tips and
  each plush's `x, y` where it stands (its base point). Skee-ball: `{ game:
  "skee", phase, machine (the whole painting), frame (the part shown), board,
  plate, hud, arrow: { x, y, set } | null, ghost: { x, y, over } | null,
  ball: { x, y, radius } | null, lit: { points, side } | null, pop: { x, y,
  text } | null, score }`, the arrow's `x, y` its foot, and `lit.side` -1 or
  1 for a corner hole (0 for the rest). Boop-a-Mole: `{ game: "mole", phase,
  machine (the part shown), plate, hud | null, holes: [{ hole, x, y, mole: {
  face, drop } | null }], hammer: { x, y } | null, pop: { x, y, text } | null,
  score }`, each hole's `x, y` its centre and a mole's `drop` how far below
  its full rise it is. Comet Cruise: `{ game: "comet", phase, machine (the
  part shown), field, marquee, hud | null, rocket: { x, y, frame }, objects:
  [{ kind, x, y, frame, opacity }], keys (the caps shown), score }`, each
  `x, y` a centre. The microwave: `{ game: "cook", phase, machine,
  glass, food, display, front, frost, darkness, light, wisps, smoke }`,
  `front` the fridge's lettering ("" in the result) and `frost` its frost's
  opacity. Bubblegum Bay fishing: `{ game: "fish", phase, stage, water,
  bobber: { x, y, visible }, power, reelProgress, inZone, caught, catchCard,
  caughtSpecies, totalSpecies, front }`. Harness builds log
  `[cloverhollow] arcade { phase, message }` when either value changes.
- `sound.log()` returns recent read-only `{ tick, cue, played }` entries,
  `sound.effects()` returns the rolling list (up to 64 entries) of played
  non-core `CompanionAudioEffect` cues (cleared on harness resets),
  `sound.muted()` reports the separate audio preference, `sound.level()`
  reports the selected level (`0.25`, `0.5`, `0.75`, or `1`), `sound.state()`
  returns the AudioContext's state string (`running`, `suspended`,
  `interrupted`, `closed`, or `unavailable`), and `sound.music()` returns
  `{ track, ambience, weather, duck, title, playing, muted, level, ambienceMuted, adaptive }`.
  The sticker/UI gallery (`src/dev/ui-gallery.ts`) delegates its declarative
  fixture tables and view builders to `src/dev/ui-gallery-fixtures.ts`
  (Milestone 211 / Track E19G) with zero visual or state changes.
  Harness builds also log `[cloverhollow] audio {state}` on every state change,
  `[cloverhollow] music {track, ambience, duck, title}` on soundtrack changes,
  and `[cloverhollow] sound {tick, cue, played}` per cue, for native checks.
  These are harness only and are absent from production.
- `settings` exposes `gentleTiming()`, `setGentleTiming(on)`, `keyHints()`,
  `setKeyHints(on)`, `textSpeed()`, `setTextSpeed(speed)`, `reducedMotion()`,
  `setReducedMotion(on)`, `photoMode()`, `setPhotoMode(on)`,
  `snapPostcard(options?)`, and `minigameRecords()` for toggling and reading
  gameplay preferences, testing Photo Mode postcard captures, and verifying
  persisted local minigame Personal Bests in harness tests.
- The iOS shell's native evidence uses the untouched Capacitor SPM template
  for native code and AXe for simulator UI description and touch gestures.
  `just ios-smoke` is the automated native evidence step; it resolves an
  available simulator by name, uses a line-buffered `--console-pty` stream,
  and verifies a native conversation, a door, and a real rightward drag that
  changes x by at least 50 units.
- Evidence ladder: domain-organized core/content/platform unit tests
  (`tests/unit/<domain>/*.test.ts`, Vitest, no mocks), headless sim scripts
  (`tests/sim/scripts`, Bun), and critical-path domain Playwright e2e specs
  (`tests/e2e/*.spec.ts`) using real keyboard/touch/gamepad input and lean
  Chromium visual baselines. Tests live under functional domains (`world`,
  `story`, `battle`, `economy`, `persistence`, `platform`, `tooling`) rather
  than per-milestone or per-epic files.
- Playwright projects: Chromium runs every e2e spec and owns all visual
  baselines (drawn on macOS Metal). WebKit (the iOS engine) runs the layout,
  UI, and input-device domain specs (`onboarding-title`, `save-slots`,
  `harness-input`, `dialogue-cutscenes`, `battle-core`, `journal-map`,
  `accessibility-ui`, `audio-gamepad`, `qa-ending`) plus any `@smoke`-tagged
  journeys, with `ignoreSnapshots: true` so WebKit carries no OS-specific PNG
  baselines.
- Visual baselines live beside the e2e specs (Chromium-only, drawn on a Mac's
  GPU through Metal). Update them only after viewing the new image.
- Review screenshots (`CLOVERHOLLOW_REVIEW_SHOTS=1`, or a spec's own capture
  switch) are written to `captures/e2e-review/`, which the `captures/` rule in
  `.gitignore` covers; a run never writes into the curated, tracked
  `art/review/`. Copy a capture into `art/review/` only when it is kept as
  review evidence, after viewing it (section 12).
- Fixtures (`content/fixtures/<name>.json`) contain `area`, `spawn`, an
  optional `seed`, an optional `party` (member ids, overriding the
  roster's `start` members; test-only), and optional declared boolean
  `variables` for deterministic QA fixtures. Sim scripts live in
  `tests/sim/scripts/<fixture>/` and are arrays of
  `{ frame: ActionFrame, ticks: number }` segments; `bun run sim` starts each
  from its folder's fixture and checks collision for Fae and every party
  member every tick, then runs `tools/sim/party-chain.ts` (a two-member party
  through the harness: valid, never teleporting, Maddie unchanged).
- `new-game/chapter-one.json` plays the whole story so far from a new game
  (both battles won, every door, the conversations, the tree house); a unit
  test pins its ending and the browser and Bun must agree on its hash. It is
  recorded by `tools/sim/chapter-one.ts`, which plays through the core like a
  careful player; rerun it after a story or map change (it names the step
  that no longer fits). Newer recorders (`tools/sim/record-*.ts`) build on
  `tools/sim/recorder.ts` (navigate, talk, battle), which records only arrows
  and Z, so the e2e can play every run back with real keys.
- The Playwright suite serves the harness build from the `/cloverhollow/`
  sub-path, so any root-relative asset URL fails in tests as it would on iOS.
  Locally, Chromium draws on the Mac's GPU (`--use-angle=metal`; WebKit
  already does) and the suite runs on half the cores.
- CI (`.github/workflows/ci.yml`) skips pushes of only docs, art sources, and
  Markdown, and checks out only what runs. A newer push to the same branch
  cancels the run it overtakes (owner, 2026-10-18), and the newer run tests
  both. One Linux job runs `check` and `build`. Chromium runs across two macOS
  runners (Apple's paravirtual Metal GPU, matching the lean Chromium baselines)
  and installs only its headless shell. WebKit runs across two Linux runners
  with cached system libraries and `ignoreSnapshots: true`. Each shard runs one
  worker. `tools/ci/shard.ts` splits each project by the recorded seconds per
  test in `tests/e2e/timings.json`, keeping a file's tests together and in
  order (only a file longer than half a shard is cut); `just timings` refreshes
  the record from recent green runs on main.
- MCP (project `opencode.json`): Chrome DevTools MCP on an isolated Chrome at
  1280x720, MobileBuildMCP for the iOS Simulator, and Xcode MCP
  (`xcrun mcpbridge`) when Xcode has the iOS project open.

## 12. Art direction and pipeline
- Style source: `docs/art/concepts/`. Watercolor washes, thin warm-brown ink
  outlines, soft pastels, chibi proportions (head to body about 1:1.5 to 1:2),
  and a cozy sticker UI (cream paper, die-cut borders, dark-brown rounded
  lettering, soft drop shadows).
- Generation: Gemini image API (`gemini-3-pro-image` for finals), called from
  `tools/art/gemini-image.ts` with concept sheets as reference images. Each
  kept asset has a recipe in `art/recipes/` (model, prompt, reference images,
  date, post-processing steps). Selected raw outputs live in `art/source/`;
  scratch frames (`art/scratch/`) are regenerable and not committed. Review
  images (`art/review/`) are committed with the work they review, as JPEG
  of a few MB at most: many are one-off composites, and an uncommitted
  folder of them was lost once (2026-10-18). Only the kit tool's mask dumps
  (`art/review/kit/`) stay out. E2E review screenshots are generated into
  `captures/e2e-review/` (ignored), and a kept one is copied into
  `art/review/` and committed with its work; a test run never overwrites a
  tracked review image.
- Post-processing (ImageMagick): background key-out and despill, strip
  segmentation by connected components, trimming, one uniform scale per strip
  (never stretched), feet-baseline alignment, and atlas packing. Commands are
  in `docs/art/pipeline.md`; area rules are in `docs/art/areas.md`.
- Area kits (owner, 2026-10-08): an area is painted whole, approved, then
  split into a ground plate and props by `tools/art/kit.ts`
  (`docs/art/kit.md`). Every visible default prop pixel is the approved
  painting's; generated pixels only fill plate holes, finish a prop's parts
  hidden behind another prop, or become masks. The approved painting is kept
  in `art/source/areas/<area>/painting/`; the chosen Gemini samples in
  `art/source/areas/<area>/kit/`, so a rebuild makes no calls. Each
  subject's samples record the crop they came from (`crop.json`); a changed
  crop draws its subject again. `masks` reports a subject's errors (its seed
  or footprint outside its crop), which `pack` refuses, and warnings (its mask
  running into its crop's edge: the object cut off, or a neighbour leaked in).
- Toys (Milestone 41): the atlas a catch throws (`public/assets/battle/toys/`)
  is cut, pixel for pixel, from the approved critters' `chaos_burst_01`
  frames, which already draw them as separate islands: tennis balls, yarn,
  acorns, snowballs, bottle caps, tickets, and tokens; and the lifeguard's
  beach balls from the bay's painted ones (its `props-1` atlas, Milestone 64).
  No generation:
  `tools/art/build-toys.ts` rebuilds it from `art/recipes/toys.json`, and
  fails unless the atlas is RGBA and every toy equals its source pixels.
- Gate: the owner approves the style of the first character and the first area
  before bulk generation. Approved 2026-10-05: Fae v2 (larger chibi head, messy
  hair with bangs and a high bun, white sneakers with orange trim, journal in
  the backpack), the bedroom at 70% scale, the town plaza, Maddie, the chaos
  frog (chaos, burst, soothed, and calm frames plus the aura), the sticker UI
  with the owner's tweaks (cream speaker tags, stitched borders, bolder
  labels), the battle screen (the frog centred, Fae facing him from the left,
  the blurred plaza behind), and the journal (an open book with notes and a
  sticker album; the JOURNAL button with a teal quill).
- Approved 2026-10-06 ("for now", open to iteration): the title screen, the
  kitchen and living room, Mom, Oliver, Meadow Park, the Zoomie Pup, the
  school hallway (with its stray letter fragment), Ms. Maple and Nurse Holly,
  and the raccoon in the purple hood; and all the wording the agents chose
  for Milestones 9 to 15 (the frog's and pup's calm lines, the journal notes,
  Mom and Oliver, the hall-pass puzzle, the raccoon and the tree house).
  "Ms. Maple" stays as the teacher's name for now.
- Approved 2026-10-17: the thrown toys a catch throws (Milestone 41), cut
  from the critters' burst frames (`art/review/toys-sheet.jpg`).
- Approved 2026-10-18: the arcade's painting as Milestone 61 rearranged it
  (`art/review/m61-room.jpg`), with the neon words Milestone 58 painted into
  it ("ARCADE", "PLAY", "TICKETS", "CLAW").
- Approved 2026-10-18: Comet Cruise (Milestone 59) as built: its name,
  numbers, lines, the teal cabinet's close-up, and the rocket, star, and rock
  (`art/review/m59-comet-cabinet.jpg`, `m59-comet-sprites.jpg`).
- Waiting for the owner's review (Milestones 17 to 28, and art drawn ahead):
  Maddie at her true proportions, Sue's atlas and lines, the Bubblegum Bay
  painting, the bluebird and its lines, Jordan's atlas, the Pinecone Pass
  painting, the hamster hiker, the bus stop, the Cliffside Trail painting, the
  bunny and the squirrel, the blacklight lantern and its glows, the gull, the
  Whispering Woods and its owl, coins and shops, the recurring critters'
  cat and raccoon battle atlases and wording, and Mr. Pip
  (`docs/review-queue.md`). Also waiting: the school hallway
  repainted open (2026-10-16), its low front wall gone and its front doors
  on the back-left wall (`art/recipes/school.json`). The
  talking raccoon's atlas (approved 2026-10-06) left the game with the
  talking raccoon; its recipe and raw sources stay
  (`art/recipes/raccoon-npc.json`).
- Approved 2026-11-27 (Elevation Master Roadmap): owner authorized batched
  Gemini image generation Waves A (multi-expression dialogue portraits and
  expressive character pose strips), B (spatial puzzle prop kits, Clubhouse
  garden/workbench, Charm Pin icons, and battle check props/VFX), and C
  (watercolor chaos-to-paint area restoration layers and 5 scenic travel
  vignettes), plus story canon expansion (5 pre-finale Milo foreshadowing
  cutscenes while keeping his culprit identity strictly secret until the finale
  hood-drop, and 6 optional party Heart-to-Hearts). Every kept generated asset
  still records its recipe in `art/recipes/` and commits JPEG review sheets to
  `art/review/`.
- Art Wave B3 (Milestone 196, `art/recipes/battle-checks-v2.json`,
  `public/assets/battle/battle-checks-v2.{webp,json}`, `130 KB` 640x640 RGBA
  WebP, 16 frames at 160x160): 3 pastel watercolor shuffle cups (`cup-mint`,
  `cup-butter`, `cup-sky`), golden star charm (`cup-star`), arcade ticket slot
  and popping/hit tickets (`ticket-slot`, `ticket-pop`, `ticket-hit`), coiled
  rainbow lasso (`lasso-coil`), 4 die-cut intent emblems (`intent-puffing`,
  `intent-cheer`, `intent-scribbles`, `intent-fizz`), and 4 die-cut Dual Combo
  emblems (`combo-lullaby`, `combo-lasso`, `combo-juggle`, `combo-harmony`),
  keyed with `tools/art/key-alpha.ts --despill edge --holes` and verified via
  `vision` in `art/review/battle-checks-v2-sheet.jpg`.
- Approved 2026-11-28 (Wave 3 Grand Unification, Tracks E20 through E26): owner
  authorized Art Wave D (5-expression watercolor bust portraits for all 6
  mini-bosses and 6 key townsfolk, Milo's expressive pose sheet, and interactive
  Meadow Park playground / coastal stand props) plus upgrading single-slot save
  storage to 3 Illustrated Storybook Save Bookmarks with automatic legacy Slot 1
  migration.
- Art Wave D3 (Milestone 266, `art/recipes/playground-props.json`,
  `public/assets/props/playground/playground.{webp,json}`, `90 KB` / `91,694 B`
  768x768 RGBA WebP, q92, PSNR `43.73 dB`, 9 frames at 256x256):
  `swing-frame`, `swing-seat`, `park-slide`, `sandbox`, `seesaw-base`,
  `seesaw-plank`, `vista-binoculars`, `bay-pennant`, and `pass-signpost`, keyed
  with `tools/art/key-alpha.ts` + `despill-edge.ts` + `drop-islands.ts` (0
  border-alpha leaks across all 9 frames) and verified via `vision` in
  `art/review/e26-playground-props-{cream,dark}.jpg`.
- Art Wave D1 & D2 (Milestone 271 / Track E21):
  - Wave D1 (`art/recipes/portraits-wave-d.json`,
    `tools/art/build-portraits-wave-d.ts`,
    `public/assets/portraits/portraits-cast.{webp,json}`, `2000x1200`, `763 KB`
    alpha-WebP `q96 -alpha_q 100 -sharp_yuv`, PSNR `42.39 dB`, 60 frames = 12
    cast × 5 expressions, 19 Gemini calls): all 6 mini-bosses (`taco-chef`,
    `principal`, `arcade-keeper`, `lodge-keeper`, `lifeguard`, `art-teacher`)
    and 6 key townsfolk/friends (`coach`, `buster`, `fern`, `rosie`, `pippin`,
    `penny`), all 60 frames `vision`-verified in
    `art/review/e21-portraits-{bosses,townsfolk,medallions}.jpg`.
  - Wave D2 (`art/recipes/milo-poses.json`, `tools/art/build-poses.ts --only milo`,
    `public/assets/characters/milo/milo-poses.{webp,json}`, `1344x896`,
    `448x448` cells, baseline `439`, `245 KB` lossless alpha-WebP, 5 Gemini
    calls): 6 expressive Milo poses (`pose_sit`, `pose_cheer`, `pose_shock`,
    `pose_sketch`, `pose_shy_wave`, `pose_hood_down`), passing
    `tools/art/validate-sprite.ts` with zero errors and `vision`-verified in
    `art/review/e21-milo-poses-{cream,dark}.jpg`.
- Style bible: `docs/art/style-bible.md`.

## 13. Out of scope until the owner adds it
Multiplayer, merch, speedrun, New Game Plus, analytics, voice acting, bug
minigames, and non-English localization. Keep player-facing text in Ink or JSON
so it stays translatable.

Unlocked by owner (2026-11-27) for the Elevation Master Roadmap:
- Dynamic Cozy Weather (gentle biome weather cycles integrated with mood, fish,
  and garden growth).
- Cozy Replay Shrine / Boss Encore (optional post-finale replay of mini-bosses
  and the Ancient Tree finale with remixed Star Challenge rules).
- Valley Merit Ribbons (in-game hand-stitched Journal achievement ribbon page).
