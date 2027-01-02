# Owner review queue

What still needs the owner's eye, ear or decision. Decided items are recorded in `spec.md`
(art and wording in section 12, signing in 3.2.1) and in `docs/plan.md`. Review images are in
`art/review/`, committed with the work they review.

On 2027-01-01 about 300 rows for the 2D game were retired: their paintings, sprites and
screenshots are no longer drawn. Nobody decided them, and retiring them is not approval. They
are in git at `3c18ab86:docs/review-queue.md`, and the art they describe is at the tag
`archive/pixi-2d-final`.

## On a real phone

| Item | What to check |
| --- | --- |
| Sound after the background (`5a0bd73c`) | Lock the phone or switch apps for a minute, then come back. Music and effects should return by the next touch. The simulator doesn't show the bug. |
| Heat and smoothness (Milestones 687 and 691) | Play for 15 minutes, then run `just ios-flight`. Holding three fingers on the screen for a second shows frames a second. |
| First fight in an area (Milestone 704) | The fight should start without a freeze. Doors into areas with critters take a little longer instead. |
| New moments (Milestones 692 to 701) | The greenhouse tune, the taco belt, rides, friends fetching, the lodge and art room doors, the beach, the finale and the morning after. |

## To look at

| Item | Images |
| --- | --- |
| Wool app icon, launch, loader, travel cards, ending postcard and paper doors (Milestone 670) | `art/review/wool-app-icon.jpg`, `wool-travel-cards.jpg`, `wool-brand-before-after.jpg`, `wool-door-paper.jpg` |
| Hand-knit hallway, park, arcade and classroom (Milestone 706) | `art/review/knit-before-<room>-closeups.jpg` beside `knit-after-<room>-closeups.jpg`, for `school`, `park`, `arcade` and `classroom` |
| Swinging doors, waterfall, greenhouse and the finale's balloon (Milestone 705) | `art/review/leftovers-*.jpg` |
| Sewn signs and special objects (Milestone 708): approved from pictures on 2027-01-02, still to be seen in play | `art/review/signs-*.jpg` |
| Felt floors and everyday things (Milestone 707) | `art/review/soft-plain-floors.jpg` and `soft-*.jpg` |
| Plainer wool far away, desktop only (Milestone 718) | `art/review/far-fibres.jpg` |

## To listen to

| Item | Notes |
| --- | --- |
| The plaza fountain (Milestone 682) | Chosen by measurement, not by ear. |
| Footsteps (Milestone 716) | `art/review/footsteps-before-after.mp3`: for grass, sand, wood, snow, stone, tile and carpet in turn, the old walk and then the new one. Chosen and levelled by measurement, not by ear. |

## To decide

| Question | Why it's waiting |
| --- | --- |
| Are these names final? | Agents chose them as placeholders: Milo, Rosie, Coach Ash, Ms. Willow, Ms. Rowan, Ms. Coral, Mrs. Flurry and her hamster Biscuit. |
| Is the wording from Milestone 18 on all right? | [`docs/wording/`](wording/README.md) has it to read through, with a • on each line the owner has not seen. |
| Should critters speak in fights again? | Their introductions and reactions are written but nothing has shown them since fights moved to the arena (Milestone 719). |
| Should the painted faces stay? | The journal, credits and the friends' badges in fights still show painted portraits and critter stickers. The owner kept cartoon faces for the journal on 2026-12-27. |
