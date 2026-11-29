# Wilds of Cloverhollow: Multi-Hour Story & Dungeon Expansion Plan

Last updated: 2026-11-29 (ALL 4 Expansion Waves + Phase D Finale Cohesion COMPLETE: 54 Playable Areas, 41 Critters/Bosses, 36 Stickers, 16 Encore Bosses, 22 Sanctuary Species, 20 Merit Ribbons, 37 Spatial Puzzles)

This plan expands all four Acts of *Wilds of Cloverhollow* beyond the woven 37-area 4-Act campaign into an 8 to 12 hour cozy RPG with multi-room dungeons, deeper puzzle progression, new mini-bosses, and town-life loops. Every proposal is grounded in `NOTES.md`, `spec.md` (Sections 1, 2, 3, 6, 8, 12, and 13), `src/core/puzzles.ts`, `src/core/puzzles-queries.ts`, `src/core/puzzles-lasso.ts`, `src/core/boss-ai.ts`, `src/core/story-chronicle.ts`, and `docs/art/areas.md`.

## Non-Negotiable Canon & Technical Guardrails

1. **Cozy 8-12 Tone (`spec.md` §1.1, §1.3):** Nobody gets hurt. Every encounter is a turn-based calm-down battle (`energy: 0` rests and retries). Chaos appears as purple fizz, scribbles, and crumpled paper; calming restores watercolor paint.
2. **Strict Milo Secrecy (`spec.md` §1.2, `src/content/story-checks.ts`):** No line, choice, journal entry, clue, wayfinder hint, or mini-boss vignette may name Milo as the culprit or connect Milo to the purple hood/fizz/Mystic Pond before `calmed("hooded-kid")` and `milo_revealed` in `enchanted`. All new Ink knots must pass `miloSecrecyErrors` and `miloArcIntegrityErrors`.
3. **Architecture & Purity (`spec.md` §2, §3.1, `AGENTS.md`):**
   - `src/core/*` stays pure (no DOM, Pixi, timers, `Date`, `Math.random`, or I/O; arithmetic/sqrt only, zero trig).
   - Every non-`types.ts` / non-`main.ts` `.ts` file in `src/` must remain `<= 600` lines (Milestone 330 gate).
   - Non-vendor production JS chunks must remain `< 400 kB` (`index-*.js < 360 kB`), `public/assets/` `< 75 MB`, per-area own RGBA `< 100 MB`, peak resident RGBA `< 180 MB`, and spritesheet atlases `<= 2048x2048` (`tools/audit-elevation.ts`, `tools/check-dist.ts`).
   - All existing golden sim scripts (`tests/sim/scripts/new-game/*.json`) and 24 QA packs remain deterministic and regression-tested whenever main-story gates advance.
4. **Art Pipeline & Owner Gates (`spec.md` §12, `docs/art/areas.md`, `docs/art/style-bible.md`):**
   - New area paintings and new critter/boss spritesheets use Gemini 3 Pro Image (`tools/art/gemini-image.ts`) and require **explicit Owner Approval** before paid generation runs.
   - Area scale rule: doors ~200 logical units (400 source px), Fae 140 logical units (280 source px), cutaway rooms with back/side walls and no front wall, split into ground plate + props via `tools/art/kit.ts` with `art/recipes/*.json` and `art/review/*.jpg` verified via `vision`.

---

## 1. Target Playtime Budget per Act

### Current Woven Baseline (All 9 Canonical Bosses & Crystal Cavern Woven In)

Current playable world: 36 playable areas (`content/areas/*.json`, plus `harness`), 29 critters/bosses (`content/critters/*.json`, with all 9 canonical bosses now required on the main 4-Act spine), 25 biome formations, 5 Town Quests, 6 Heart-to-Hearts, and 7 Star Gems.
- **Act 1 (Cloverhollow, Fae + Maddie solo):** 4 bosses (Mr. Pip, Principal Mr. Bell, Ms. Rowan, Chef Mateo), 5+ puzzles, Rainbow Lasso + Harmony Flute. (~45-60 min human play)
- **Act 2 (East Road, Bubblegum Bay, Starlight Island & Cliffside Trail, Fae + Maddie + Sue):** 2 bosses (Ms. Coral, Lookout Gull), Bay Bluebird, Pirate Treasure Hunt, Starlight Island 4-Note Seashell Harmony. (~40-55 min human play)
- **Act 3 (Pinecone Pass, Lodge, Summit, Crystal Cavern & Whispering Woods, Full Party):** 2 bosses (Mrs. Flurry, Starey Owl), Hiker Hamster + Blacklight Lantern, Crystal Cavern prism dungeon, Whispering Owl, Clubhouse Fix-Up. (~45-60 min human play)
- **Act 4 (Misty Path, Enchanted Forest & Sanctuary Jubilee):** 3-Tool Seal Ritual, Fairies, Finale Boss (Hooded Kid / Milo), Morning Epilogue, Sanctuary Jubilee & 7 Star Gems. (~30-45 min human play)

### Target Expanded Playtime Budget (8.5 to 11.5 Hours Total)

| Chapter | Party & Tools | Current Woven Playtime | Target Expanded Playtime | Expansion Breakdown |
| :--- | :--- | :--- | :--- | :--- |
| **Act 1: Cloverhollow** | Fae + Maddie solo; gains Rainbow Lasso & Harmony Flute | 45 to 60 min | **2.25 to 3.0 hrs** | Main story + school/plaza/hills (60 min), Old Greenhouse + School Basement (35 min), 3-room Old Cloverhollow Mill dungeon + 2 mini-bosses (45 min), town-life errands, arcade, & playground (25 min) |
| **Act 2: Bubblegum Bay** | Fae + Maddie + Sue; Lasso, Flute, & Sunlight Prisms | 40 to 55 min | **2.25 to 3.0 hrs** | East Road wilds & Coral Pier Market (35 min), Whispering Kelp Cove + Harbor Master boss (35 min), 3-room Sunken Sea-Glass Grotto dungeon + Marina boss (55 min), fishing/cottage/treasure/Sue-synergy loops (25 min) |
| **Act 3: Pinecone Pass & Woods** | Full Party (Fae + Maddie + Sue + Jordan); adds Blacklight Lantern | 45 to 60 min | **2.5 to 3.25 hrs** | Pass, Lodge, Summit & Pine Hot Springs + Captain Holt boss (50 min), 4-room expanded Crystal Cavern 3-tool dungeon + Quartz Stag boss (65 min), Ancient Hollow + Clubhouse garden/workbench loops (40 min) |
| **Act 4: Enchanted Forest** | Full Party + all 3 tools (upgraded Tier 2/3 via Workbench) | 30 to 45 min | **1.5 to 2.25 hrs** | Misty Path seal + 3-room Root Labyrinth & Enchanted Canopy dungeon + Dreamweaver Stag boss (55 min), Ancient Tree Climax, Morning Epilogue & Sanctuary Jubilee + post-finale Encore/Ribbon wrap-up (40 min) |
| **Total Campaign** | **36 -> 52 Playable Areas** | **~2.5 to 3.5 hrs** | **8.5 to 11.5 hrs** | **+16 new rooms/areas (4 multi-room dungeons), +7 mini-bosses/guardians, +6 roaming species** |

### Level & Economy Pacing Across the Expanded Curve
- **Target Level Milestones:** Lv 1-4 (Act 1) -> Lv 5-7 (Act 2) -> Lv 8-11 (Act 3) -> Lv 12-14 (Act 4 Finale), utilizing existing thresholds in `content/levels.json` and auditing Lv 1-15 in `tools/sim/balance.ts`.
- **New Staggered Party Skills (`content/skills.json`):** Add Tier-3 skills at Lv 9-12 (one per party member: Fae *Prism Lullaby*, Maddie *Sunbeam Nap*, Sue *Bubble Reef Chorus*, Jordan *Trailblazer Campfire*) so leveling through Act 3 and Act 4 dungeons unlocks tangible tactical tools.

---

## 2. Act 1 Expansion: Cloverhollow (Fae + Maddie Solo)

### Narrative Arc & Pacing Goals
Strengthen the "balance school life with stopping chaos" premise from `NOTES.md`, introduce Maddie's `companionHold` plate mechanic early, give Fae real multi-room dungeon practice with the **Rainbow Lasso** (`has_lasso`) and **Harmony Flute** (`has_flute`) before leaving Cloverhollow, and weave subtle, spoiler-free classmate presence.

### New Areas & Starter Dungeon (5 New Playable Areas)

1. **`school-basement` ("School Craft & Supply Cellar", `1350x900`, `land: "cloverhollow"`)**
   - **Access:** Back stairwell door on `east-hall` (unlocks once `pe_time` is set or after `gym` clipboard quest; return spawn faces into `east-hall`).
   - **Theme & Props:** Cozy boiler pipes, art-supply crates, lost-and-found bins, painted floor mural, and a flickering purple-fizz puddle.
   - **Puzzles (Pre-Flute, Lasso + Pushables + Maddie Hold):**
     - Crate-and-Maddie co-op gate: Fae pushes two `crate` pushables onto north supply switches while commanding Maddie (`companionHold: true`, `preferredCompanion: "maddie"`) to hold the third brass floor switch to unlatch the storage cage.
     - Rainbow Lasso `lever` pull across a soapy floor spill (`blockers`) to shut off a fizzing supply valve.
   - **Mini-Boss 1: Caretaker Bramble (`custodian`, Lv 4, `calmMax: 150`, `whack` / `lean` Phase 2)**
     - *Empathetic Vignette (`vignette_custodian`):* Overworked preparing chairs and mop buckets for the Parent Art Show; a sip of mysterious purple soda sent his brooms spinning! (Strictly zero Milo mention.)
     - *Reward:* Unlocks the School Basement Lost-and-Found Key (opens Ms. Rowan's supply shortcut and awards the *Broom-Sweep Badge* `+1 PP`).

2. **`greenhouse` ("Cloverhollow Old Greenhouse", `1450x950`, `land: "cloverhollow"`)**
   - **Access:** Garden gate off `park`'s east flowerbed (near Rosie's Cottage path), open after `club_open`.
   - **Theme & Props:** Sunlit glasshouse with terracotta pots, watering trough, seed packets, sunlit fern benches, and Rosie's seed-drying rack.
   - **Puzzles (Flute + Pushables + Sunlight Prism Intro):**
     - Sunlight emitter (`PrismEmitterDef` with `requiresLantern: false`) casting a warm sunbeam through the glass roof; Fae rotates two brass garden mirrors (`ne`/`se`/`sw`/`nw`) and pulls a `crate` out of the beam path to bloom the Center Clover Terrarium (`greenhouse_sun_solved`).
     - Harmony Flute 3-note bell (`style: "bell"`) that wakes sleeping honeybees to pollinate the conservatory vine barrier (`VineBridgeDef`).
   - **Town-Life Loop Integration:** Unlocks a repeatable **Town Sprout Delivery** loop linking `greenhouse`, `market` (Grocer Pippin), `cafe` (Chef Bea), and `rosie-cottage` (selling/trading Cloverhollow Starter Seeds early before reaching `clubhouse`).

3. **Multi-Room Starter Dungeon: "Old Cloverhollow Mill" (3 Rooms, `land: "cloverhollow"`)**
   - **Access:** Creekside footpath branching northeast off `field` (unlocks once `art_open` and `calmed("taco-chef")` hold).
   - **Recommended Gate Shift:** Calming Ms. Rowan and Chef Mateo sets `mill_path_open = true`; restoring the Mill's waterwheel sets `bay_road_open = true`, giving Act 1 a true climax dungeon before heading down East Road.
   - **Room 1: `mill-yard` ("Old Mill Creek Yard", `1650x1050`)**
     - Outdoor waterwheel courtyard split by a rushing creek.
     - *Mechanics:* Rainbow Lasso `swing` across the broken millrace (`landA`/`landB`), `lassoable` timber crate pulled off a high dock onto a sunken pressure plate, and roaming `pup` / `squirrel` / `raccoon` dens.
   - **Room 2: `mill-gearhouse` ("Mill Gearhouse", `1450x950`)**
     - Cozy wooden interior with giant oak gears, grain chutes, and flour sacks.
     - *Mechanics:* Multi-step sequence puzzle combining a Harmony Flute chime (`mill-gear-bell`, 4-note sequence hinted on flour-dust wall markings), a Maddie `companionHold` plate holding a wooden brake pedal, and a Lasso `lever` releasing the upper loft ladder.
   - **Room 3: `mill-loft` ("Mill Bell Loft", `1250x850`)**
     - Sunlit upper bell tower overlooking Cloverhollow's rooftops.
     - **Mini-Boss 2: Millkeeper Bram (`mill-keeper`, Lv 5, `calmMax: 170`, `spin-snag` Phase 2: "Flour-Sack Lasso Whirl")**
       - *Empathetic Vignette (`vignette_mill_keeper`):* Bram stayed up all night grinding flour for Bon Appetit Cafe's festival loaves when a purple-fizz spill jammed the waterwheel gears and sent flour clouds flying!
       - *Post-Calm:* Drops the **Brass Mill Bell** keepsake (`club_chest`), restores the town waterwheel, and sets `bay_road_open = true` so Fae and Maddie depart down East Road as town heroes.

### Town-Life Loops Added in Act 1
- **Cloverhollow Bulletin Errands (`plaza` notice board / `cafe` / `market`):** Three rotating cozy errands (delivering Pippin's apple crates to `school`, returning a lost mitten from `playground` to `park`, fetching honey-flour from `mill-yard` to `cafe`) rewarding Coins, Starter Seeds, and Specialty Treats.
- **After-School Playground & Arcade Rivalry:** Friendly score targets on `skee-ball`, `boop-a-mole`, `claw-machine`, and `comet-cruise` tied to classmate chatter (strictly Milo-safe).

---

## 3. Act 2 Expansion: Bubblegum Bay (Fae + Maddie + Sue)

### Narrative Arc & Pacing Goals
Build out Bubblegum Bay as a full multi-hour coastal chapter where Sue's fishing/seafaring grit and 3-member party coordination (`Fae + Maddie + Sue`) shine before climbing Cliffside Trail to Pinecone Pass.

### New Areas & Coastal Dungeon (5 New Playable Areas)

1. **`tidal-market` ("Coral Pier Market", `1650x1050`, `land: "bay"`)**
   - **Access:** East boardwalk path off `boardwalk` or east pier extension from `bay` (open once `visited_bay` holds).
   - **Theme & Props:** Pastel canvas market awnings, shell-chime stalls, crab-pot piers, painted boatwright bench, and coastal breeze wind-vanes.
   - **Coastal Town-Life Loop:**
     - **Fish-Order Board:** Boatwright Sal & Bay Keeper post daily Catch-of-the-Tide requests (e.g., 2 Ribbon Koi or 1 Golden Starfish Crown from `src/core/fish.ts`), rewarding Coins, Sea-Salt Taffy, and *Bubblegum Mint* seeds.
     - **Sue's Bait & Bobber Upgrade:** Unlocks a new **Coastal Tackle Charm** (`+1` fishing grace band) via a short harbor delivery quest.

2. **`kelp-cove` ("Whispering Kelp Cove", `1650x1100`, `land: "bay"`)**
   - **Access:** South-east sandy arch off `bay` (unlocked once `sue_joined` is true, before `bay_trail_open`).
   - **Theme & Props:** Shallow turquoise tide pools, giant sea-kelp arches, sun-bleached driftwood bridges, and a stranded wooden tide-raft.
   - **Puzzles (Sunlight Prisms + Lasso + Coastal Roamers):**
     - **Solar Tide-Mirror Puzzle:** Sunlight `PrismEmitterDef` (`requiresLantern: false`) reflects across 3 rotatable coral mirrors (`ne`/`se`/`sw`/`nw`) to warm a tide-lock crystal and lower the sandbar crossing.
     - **New Roaming Critters:** **Bubble Otter (`otter`, Lv 6)** and **Tide Pelican (`pelican`, Lv 6)** alongside `crab` and `frog`, with a new `kelp-cove` pair/trio formation in `src/core/battle-formations-data.ts`.
   - **Mini-Boss 1: Harbor Master Captain Anchor (`harbor-master`, Lv 6, `calmMax: 185`, `catch` Phase 2: "Buoy Toss Volley")**
     - *Empathetic Vignette (`vignette_harbor_master`):* Panicked trying to tie down every pastel buoy before an afternoon squall after drinking a strange fizzy purple bottle left on the pier!
     - *Reward:* Hands over the **Tide-Pool Grotto Key** (opens the stairwell descent beneath Starlight Island's tide pool).

3. **Multi-Room Coastal Dungeon: "Sunken Sea-Glass Grotto" (3 Rooms, `land: "bay"`)**
   - **Access:** Spiraling sea-glass stairwell inside `island`'s NW tide pool once `calmed("harbor-master")` and `island_shells_solved` hold.
   - **Sue-Synergy Puzzle Mechanics:**
     - **3-Plate Tide Lock (`Fae + Maddie + Sue`):** Three simultaneous `companionHold: true` floor plates (introducing optional `requiredCompanion: "sue"` on a weighted harbor-winch plate so Sue specifically anchors heavy sea-gates while Maddie holds a light shell switch and Fae runs the final gate).
     - **Coral Anchor Snag:** Rainbow Lasso `pull` targets (`post`) that retract sea-glass floodgates, combined with `sue` dialogue/story triggers where Sue spots underwater currents and calls out safe prism angles.
   - **Room 1: `grotto-entry` ("Sea-Glass Descent", `1500x1000`)**
     - Luminous pastel sea-glass cavern lit by ocean-surface skylights (`requiresLantern: false` prism emitters).
     - *Puzzle:* 2-mirror sunlight prism beam + Lasso `swing` across a bioluminescent tide channel (`landA`/`landB`) + Maddie/Sue twin-plate gate.
   - **Room 2: `grotto-vault` ("Echo Tide Vault", `1500x1000`)**
     - Wet coral tile chamber with sliding pearl-shell boulders (`slides: true`) and dual seashell resonance bells (`style: "seashell"`).
     - *Puzzle:* Slide two `slides: true` giant pearl orbs onto sunken coral pressure plates (one blocked by a `lassoable` driftwood crate that must be yanked clear first), then play the 4-note Harmony Flute tidal chord (`grotto-chime-bell`) to drain the central whirlpool.
   - **Room 3: `grotto-heart` ("Pearl Chorus Sanctuary", `1300x900`)**
     - **Mini-Boss 2: Sea-Glass Sculptor Marina (`glass-sculptor`, Lv 7, `calmMax: 200`, `which-one` + `echo` Phase 2: "Shatter-Prism Shell Shuffle")**
       - *Empathetic Vignette (`vignette_glass_sculptor`):* An artisan who crafts Starlight Island's chimes; overwhelmed before the Summer Tide Showcase, a fizzing purple sip turned her delicate glass bells into a spinning hurricane of chimes!
       - *Post-Calm:* Grants the **Sea-Glass Chorus Pearl** keepsake, permanently calms the coastal squall, and sets `bay_trail_open = true` (requiring `sue_joined`, `calmed("bluebird")`, `calmed("lifeguard")`, `treasure_found`, `island_shells_solved`, and `calmed("glass-sculptor")`).

---

## 4. Act 3 Expansion: Pinecone Pass & Whispering Woods (Full Party)

### Narrative Arc & Pacing Goals
Act 3 unites the full 4-member party (`Fae + Maddie + Sue + Jordan`) and unlocks the **Blacklight Lantern** (`has_lantern`). Expanding Crystal Cavern into a true 4-room 3-tool dungeon plus adding two new mountain/woodland areas turns Act 3 into the game's strategic and puzzle centerpiece.

### Expanding Crystal Cavern into a 4-Room 3-Tool Dungeon (`land: "pass"`)

1. **Room 1 (Existing, Retrofitted): `cavern` ("Crystal Cavern Entrance", `1650x1100`)**
   - Preserves `cavern-mural`, `crystal-steps`, `cavern-emitter` -> `cavern-receiver`, `cavern-gem-glow`, and existing `cavern.json` fixture/sim compatibility.
   - Adds a north-east crystal archway (`deep-cavern` trigger) gated on `cavern_bridge_lit && cavern_chime_rung`.

2. **Room 2 (New): `cavern-mirrors` ("Hall of UV Prisms", `1650x1100`)**
   - **Mechanics (Lantern + Lasso + Pushables):**
     - Features 2 `requiresLantern: true` Blacklight Prism Emitters casting lavender beams across a fractured crystal chasm.
     - Fae uses the **Rainbow Lasso** from across the chasm to rotate `PrismMirrorDef` crystals remotely (`triggerLasso` already supports remote 90-degree mirror rotation up to `260u`) and yank `lassoable` crystal blocks out of the beam path.
     - Includes an invisible `SteppingStoneGroupDef` shortcut unlocked only while `state.lantern === true`.

3. **Room 3 (New): `cavern-resonance` ("Chime Waterfall Vault", `1550x1050`)**
   - **Mechanics (Jordan-Synergy Co-op + All 3 Tools + Sliding Snow/Quartz):**
     - **4-Party Simultaneous Lock:** Four `companionHold: true` crystal runes (`Fae + Maddie + Sue + Jordan`), including a heavy alpine boulder-switch marked `requiredCompanion: "jordan"` where Jordan plants his hiking staff to hold back a crystal sluice gate.
     - **3-Tool Sequence:** (1) Shine Lantern to reveal rune order on the wet slate wall; (2) Slide `slides: true` frost-quartz boulders onto inner flow-plates; (3) Play the 5-note Harmony Flute shrine chord (`style: "shrine"`) to part the waterfall `VineBridgeDef` (`style: "barrier"`).
     - **New Roaming Critters:** **Echo Fox (`echo-fox`, Lv 8)** and **Quartz Badger (`quartz-badger`, Lv 8)**.

4. **Room 4 (New): `cavern-heart` ("Geode Heart Chamber", `1400x950`)**
   - **Boss: Quartz Guardian Stag (`quartz-guardian`, Lv 9, `calmMax: 225`, `lean` + `trace` Phase 2: "Prismatic Antler Resonance")**
     - *Encounter:* A gentle crystal-antlered mountain stag startled into a dazzling light-storm by purple fizz dripping into the subterranean spring.
     - *Post-Calm:* Drops the **Prism Tuning Fork** keepsake (`club_chest`), lights a fast-return crystal warp back to `cavern` entrance, and sets `cavern_deep_cleared = true` (required alongside `found_old_trail` to enter `ancient-hollow`).

### New Mountain & Woodland Areas (2 New Areas)

1. **`hot-springs` ("Pinecone Hot Springs", `1650x1100`, `land: "pass"`)**
   - **Access:** East cedar boardwalk branching from `summit` or north-east trail off `pass` (unlocked after calming `lodge-keeper` Mrs. Flurry).
   - **Theme & Props:** Steaming mineral pools, bamboo water spouts, cedar soak decks, snow-dusted lanterns, and a cozy mountain rest bench.
   - **Puzzles (Jordan-Synergy + Sliding Snowballs):**
     - **Snowball Steam-Vent Puzzle:** Push/lasso `slides: true` snowballs across icy stone lanes into simmering vent plates to cool geyser jets blocking the east bridge (`springs_vents_cooled`).
     - **Jordan Trail-Blaze Lore:** Blacklight Lantern reveals old hiker notes about the valley's balance (strictly §1.2 Milo-nameless).
   - **Mini-Boss 2: Ski Patrol Captain Holt (`ski-captain`, Lv 9, `calmMax: 210`, `catch` Phase 2: "Avalanche Beacon Volley")**
     - *Empathetic Vignette (`vignette_ski_captain`):* Exhausted after clearing snowdrifts and searching for stray hikers all morning; one sip of purple fizz from a stray thermos made him cordon off the hot springs in overdrive!
     - *Reward:* Unlocks the **Thermal Cocoa Bath** Cozy Rest spot (full Party HP/MP restore + temporary `+1` Sparkle star at battle start when resting in `hot-springs`) and gifts *Snowdrop Clover* seeds.

2. **`ancient-hollow` ("The Ancient Hollow", `1650x1100`, `land: "forest"`)**
   - **Access:** Mossy western root-gate off `woods` (unlocked once `clubhouse_claimed` AND `cavern_deep_cleared` hold).
   - **Theme & Props:** Cathedral-like ring of mossy standing stones, giant hollow oak roots, glowing fairy mushrooms, and firefly trails.
   - **Puzzles & Story Beat:**
     - **Jordan + Flute + Lantern Integration:** Lantern illuminates a hidden spiral of `steppingStones` over the hollow mire; Jordan holds the central Stone Anchor while Sue and Maddie hold flank switches, letting Fae play the Harmony Flute at the Twin Hollow Bells (`hollow-bell-west`, `hollow-bell-east`) to awaken the **Heartwood Crest** needed by the Misty Path's 3-tool seal.
     - **Foreshadowing Beat 6 (Optional, §1.2 Safe):** A dropped purple-inked origami rocket caught on a fern root with a scribbled note wishing someone would invite "player two" to the clubhouse (zero Milo name, verified by `miloSecrecyErrors`).

### Expanded Act 3 Clubhouse & Town-Life Loops
- **Clubhouse Workbench & Garden Tier 2/3 Loop (`src/core/workbench.ts`, `src/core/garden.ts`):**
  - Calming the new Act 2/3 roaming critters and bosses supplies Star Scraps and biome blooms (`sunberry`, `mint-leaf`, `frost-clover`, `starlight-petal`) so players naturally upgrade **Rainbow Lasso**, **Harmony Flute**, and **Blacklight Lantern** to Tier 2 before the Act 3 boss and Tier 3 before the Act 4 Pre-Finale Dungeon.

---

## 5. Act 4 Expansion: Enchanted Forest Pre-Finale Dungeon

### Narrative Arc & Pacing Goals
Adding a 3-room **Root Labyrinth & Enchanted Canopy** dungeon between `mist`'s unsealed arch and `enchanted` transforms the finale into a true all-party, all-tool climax test before the emotional confrontation under the Ancient Tree.

### Pre-Finale Dungeon: "Root Labyrinth & Enchanted Canopy" (3 Rooms, `land: "enchanted"`)

- **Gate Wiring:** Completing `mist_seal` (`seal_open = true`) opens `mist.forest` into `root-entry.mist-gate` (instead of jumping straight into `enchanted`). Once `starlight_nexus_cleared = true` is set at the end of Room 3, Fae steps into `enchanted` and unlocks a one-way glowing fairy ring shortcut back to `mist` for stress-free backtracking.

1. **Room 1: `root-entry` ("Woven Root Labyrinth", `1650x1100`)**
   - **Theme:** Interlocking lavender-lit tree roots, floating fairy spores, glowing ink barriers, and deep misty chasms.
   - **3-Tool Trial:**
     - **Blacklight Lantern:** Must stay toggled ON to cross a multi-branching `SteppingStoneGroupDef` maze (`root-stones-a`, `root-stones-b`) while energizing dual `requiresLantern: true` Prism Emitters.
     - **Rainbow Lasso:** Pulls `lassoable` mossy boulders clear of a prism corridor and rotates two central root-mirrors (`PrismMirrorDef`) across a root gap.
     - **Harmony Flute:** Plays a 4-note resonance bell (`root-bell`) once both prism receivers energize, parting the thorny `VineBridgeDef` (`style: "barrier"`) into the Canopy climb.

2. **Room 2: `canopy-bridges` ("Starlight Canopy Walk", `1650x1100`)**
   - **Theme:** High pastel boughs woven with rope bridges, hanging lantern blossoms, and starlight dew drops.
   - **Full-Party (4-Actor) Trial:**
     - **Sequential Lasso Swings & Levers:** Chain two `swing` grapple posts (`landA`/`landB`) across canopy gaps, then yank a far `lever` to drop a rope bridge for Sue, Jordan, and Maddie to rejoin.
     - **Four-Seasons Companion Hold:** Four `companionHold` clover pedestals (Maddie on Sprout, Sue on Tide, Jordan on Pine, and Fae stepping onto the Center Starlight Plate) open the Heartwood Archway.
     - **New Roaming Critter:** **Starlight Moth (`star-moth`, Lv 10)** in an `enchanted-canopy` 3-foe formation.

3. **Room 3: `starlight-nexus` ("Heartwood Sanctuary Gate", `1500x1000`)**
   - **Theme:** Circular glade just beneath the Ancient Tree's lowest boughs, ringed by four glowing fairy totems (Lavender, Mint, Sky, Peach).
   - **Pre-Finale Boss: Dreamweaver Stag (`dream-stag`, Lv 10, `calmMax: 240`, `trace` + `echo` Phase 2: "Starlight Antler Symphony")**
     - *Story Beat:* The guardian spirit of the Enchanted Forest's outer boughs, wrapped in tangled purple dream-scribbles from the Mystic Pond's overflow.
     - *Post-Calm:* Clears the outer canopy scribbles, heals the party's Energy & MP to full via a fairy blessing, and parts the glowing bough archway into `enchanted` for the **Hooded Kid / Milo** climax (`hooded-kid` tuned to Lv 11, `calmMax: 250`, preserving the Trace + 3-stage Talk climax and `milo-hood-drop` cutscene).

### Morning Epilogue & Sanctuary Jubilee Enhancement
- Extend `sanctuary` post-finale dialogue and `club_chest` keepsakes to celebrate all 7 new mini-bosses/guardians, add their calmed sprites/NPCs to `sanctuary` (`visibleWhenCalmed` / `visibleAfterCalm`), and register the new bosses in `content/encore.json` (**Dream Memory Shrine**) and `src/core/ribbons.ts` (**Valley Merit Ribbons**).

---

## 6. Milestone Breakdown & Owner Approval Gates

Milestones continue cleanly from **Milestone 334** (ordered by highest gameplay-hours-per-milestone ROI: zero-art engine foundations and pure-content/puzzle extensions first, batched art-generation requests gated cleanly for Owner Approval before paid Gemini calls).

### Phase A: Zero-Art Core & Content Foundations (Highest Immediate ROI)

| Milestone | Scope & Deliverables | Hours Added | Owner Gate? |
| :--- | :--- | :--- | :--- |
| **Milestone 335: Puzzle Companion & Sunlight Prism Core Extensions** | Extend `src/core/puzzles-queries.ts` & `src/content/puzzle-parsers.ts` with optional `requiredCompanion` (strict companion lock vs. `preferredCompanion` soft preference), `minPartySize` on `PuzzleGoalDef`, and `PrismEmitterDef` solar-beam tinting when `requiresLantern: false`. Extend `tools/sim/balance.ts` audit to Levels 1-15 and add 4 Lv 9-12 party skills to `content/skills.json`. Pure unit tests + headless sim. | Foundation (+0.2h skill depth) | **No** (Zero-art, zero-paid-gen; spec update in same commit) |
| **Milestone 336: Town-Life Errand Loops & Act 1-3 Dialogue Depth** | Add repeatable Town Sprout / Plaza Errands (`cafe`, `market`, `park`, `plaza`) and Coral Pier Catch-of-the-Tide orders (`bay`, `sue-cottage`) in Ink + `src/core/story-chronicle.ts` without new area paintings. Add 2 new spoiler-safe foreshadowing echoes & 4 shop/NPC banter pairs. | **+1.0 to 1.5 hrs** | **No** (Ink + JSON + pure TS only) |
| **Milestone 337: Crystal Cavern Room 1 Deepening & Act 1-3 Puzzle Upgrades** | Expand existing `cavern`, `woods`, `bay`, `pass`, and `hills` layouts with additional multi-step puzzle chains using existing `public/assets/puzzles/puzzles.webp` kit and existing area paintings (extra mirror routing, dual-plate locks, and optional Starlight Island prism beacon). Keep all golden sims passing or cleanly re-anchored. | **+0.75 to 1.0 hr** | **No** (Reuses approved `puzzles.webp` kit; zero Gemini calls) |

### Phase B: Owner Art-Generation Gate 1 (Act 1 & Act 2 Area Paintings + Bosses)

> **OWNER APPROVAL GATE #1 (Paid Gemini 3 Pro Image Generation):**
> Before starting Milestones 338-341, request owner sign-off on **Art Wave E1**:
> - **10 New Area Paintings** (`school-basement`, `greenhouse`, `mill-yard`, `mill-gearhouse`, `mill-loft`, `tidal-market`, `kelp-cove`, `grotto-entry`, `grotto-vault`, `grotto-heart`) + `tools/art/kit.ts` splits.
> - **4 New Mini-Boss Sprite Atlases + 5-Expression Portraits** (`custodian` Caretaker Bramble, `mill-keeper` Millkeeper Bram, `harbor-master` Captain Anchor, `glass-sculptor` Marina) + **2 Coastal Roamer Atlases** (`otter`, `pelican`).
> - Estimated Gemini calls: ~28 to 36 calls (model sheets + directional strips + area paintings). All recipes logged in `art/recipes/`, review sheets in `art/review/` verified via `vision`.

| Milestone | Scope & Deliverables | Hours Added | Owner Gate? |
| :--- | :--- | :--- | :--- |
| **Milestone 338: Art Wave E1 Generation & Kit Pipeline** | Generate, key, despill, `kit.ts`-split, and `vision`-verify Act 1 & Act 2 area paintings, props, boss atlases, and roamer atlases (`art/recipes/wave-e1-*.json`, `art/review/e1-*.jpg`). Update `docs/review-queue.md`. | Art prerequisite | **YES (Owner Gate #1)** |
| **Milestone 339: Act 1 Campus & Greenhouse (`school-basement`, `greenhouse`, Caretaker Bramble)** | Wire `school-basement` and `greenhouse` areas, surfaces, props, Maddie-hold puzzles, sunlight mirror puzzle, `custodian` mini-boss + `vignette_custodian`, Chronicle entries, Wayfinder updates, and E2E + sim coverage. | **+1.0 to 1.25 hrs** | Post-Gate #1 |
| **Milestone 340: Act 1 Starter Dungeon (`mill-yard`, `mill-gearhouse`, `mill-loft`, Millkeeper Bram)** | Wire 3-room Old Cloverhollow Mill dungeon off `field`, shift `bay_road_open` gate to Mill completion, add `mill-keeper` Phase-2 `spin-snag` battle + `vignette_mill_keeper`, keepsake in `club_chest`, and updated Act 1 golden sim + Playwright E2E. | **+1.0 to 1.25 hrs** | Post-Gate #1 |
| **Milestone 341: Act 2 Coastal Wilds & Sunken Sea-Glass Grotto (`tidal-market`, `kelp-cove`, `grotto-*`)** | Wire `tidal-market`, `kelp-cove` (`harbor-master`), and 3-room Sunken Sea-Glass Grotto (`grotto-entry`, `grotto-vault`, `grotto-heart`) with `requiredCompanion: "sue"` plates, `otter`/`pelican` roamers, `glass-sculptor` boss, and updated `bay_trail_open` flow. | **+2.0 to 2.5 hrs** | Post-Gate #1 |

### Phase C: Owner Art-Generation Gate 2 (Act 3 & Act 4 Dungeons + Guardian Bosses)

> **OWNER APPROVAL GATE #2 (Paid Gemini 3 Pro Image Generation):**
> Before starting Milestones 342-345, request owner sign-off on **Art Wave E2**:
> - **8 New Area Paintings** (`cavern-mirrors`, `cavern-resonance`, `cavern-heart`, `hot-springs`, `ancient-hollow`, `root-entry`, `canopy-bridges`, `starlight-nexus`) + `tools/art/kit.ts` splits.
> - **3 New Boss/Guardian Atlases** (`quartz-guardian` Quartz Stag, `ski-captain` Captain Holt + portrait, `dream-stag` Dreamweaver Stag) + **3 Woodland/Cavern Roamer Atlases** (`echo-fox`, `quartz-badger`, `star-moth`).
> - Estimated Gemini calls: ~26 to 34 calls.

| Milestone | Scope & Deliverables | Hours Added | Owner Gate? |
| :--- | :--- | :--- | :--- |
| **Milestone 342: Art Wave E2 Generation & Kit Pipeline** | Generate, key, despill, `kit.ts`-split, and `vision`-verify Act 3 & Act 4 dungeon paintings, bosses, and roamers (`art/recipes/wave-e2-*.json`, `art/review/e2-*.jpg`). | Art prerequisite | **YES (Owner Gate #2)** |
| **Milestone 343: Act 3 Multi-Room Crystal Cavern (`cavern-mirrors`, `cavern-resonance`, `cavern-heart`)** | Connect `cavern` to 3 new deep cavern rooms testing Blacklight Prisms + remote Lasso mirror rotation + 4-party Jordan-synergy co-op plates + `quartz-guardian` boss, `echo-fox`/`quartz-badger` roamers, and unit/sim/E2E verification. | **+1.25 to 1.5 hrs** | Post-Gate #2 |
| **Milestone 344: Act 3 Hot Springs & Ancient Hollow (`hot-springs`, `ancient-hollow`, Captain Holt)** | Wire `hot-springs` (snowball steam-vents + `ski-captain` boss + Thermal Cocoa Rest Spot) and `ancient-hollow` (Heartwood Crest 3-tool/4-party trial + §1.2-safe origami rocket clue). | **+1.0 to 1.25 hrs** | Post-Gate #2 |
| **Milestone 345: Act 4 Root Labyrinth & Enchanted Canopy (`root-entry`, `canopy-bridges`, `starlight-nexus`)** | Route `mist.forest` through the 3-room Pre-Finale Dungeon into `enchanted`, wire `dream-stag` guardian boss, tune `hooded-kid` to Lv 11 (`calmMax: 250`), update `wayfinder.ts` / `story-hint.ts`, and verify full golden-ending sim + E2E. | **+1.0 to 1.5 hrs** | Post-Gate #2 |

### Phase D: Zero-Art Post-Expansion Cohesion & Balance Audit (COMPLETE)

| Milestone | Scope & Deliverables | Status | Owner Gate? |
| :--- | :--- | :--- | :--- |
| **Milestone 346: Encore Shrine, Sanctuary, Ribbons & Full-World Audit** | Registered all 7 expansion bosses in `content/encore.json` & `BOSS_SET_PIECES` (16 bosses / 48 stars), added all 5 calmed expansion roamers (`otter`, `pelican`, `echo-fox`, `quartz-badger`, `star-moth`) + post-finale celebration lines to Sanctuary (22 species), extended `club_chest` with all 5 expansion keepsakes, added 4 expansion mastery Merit Ribbons to `src/core/ribbons.ts` + `src/core/ribbons-specs.ts` (20 ribbons total), updated `campaign-acts.ts`, and verified the full 54-area / 41-critter / 16-boss / 37-puzzle contract via `tools/audit-elevation.ts` (`< 75 MB` assets, `< 100 MB` area RGBA, `< 180 MB` resident RGBA, `<= 2048px` atlases, `<= 520` line `src/`). | **COMPLETE (All Expansion Waves A–D Shipped)** | **No** (Zero-art integration & QA) |

---

## 7. Technical & Asset Budget Verification Checklist (Per Milestone)

1. **Chunk & Memory Discipline:** Register new areas lazily via dynamic or split asset loading so `index-*.js` stays `< 360 kB` and `area-content` / `world-content` stay `< 400 kB`; verify `public/assets/` total stays well below the `75 MB` ceiling (18 new WebP area ground + prop kits at ~450-650 KB each add ~9-11 MB total, leaving ample headroom).
2. **Navigation & Density Gates:** Every new area passes `areaConnectionErrors`, `navigationQualityErrors`, `propDrawingErrors`, `propBlockerErrors`, `hiddenPositions`, and `living-npcs.test.ts` spacing rules (`>= 190u` indoors, `>= 200u` outdoors).
3. **Secrecy & Determinism Gates:** `just check` (`typecheck`, `vitest`, Ink compile + `miloSecrecyErrors` + `miloArcIntegrityErrors`, headless sims across all chapters), `just e2e` (Chromium + WebKit with `vision`-inspected screenshots), and `just build` (`tools/check-dist.ts` + `tools/audit-elevation.ts`) must all pass before committing each milestone.
