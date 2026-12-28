// Act 1 Expansion: School Craft & Supply Cellar, Old Greenhouse, & Old Cloverhollow Mill.
// Strict spec §1.2: zero Milo name mentions and zero hood/fizz/pond spoilers.

// ============================================================
// Access Gate Locks
// ============================================================

=== basement_closed ===
The stairwell gate down to the School Craft & Supply Cellar is latched while class is in session. # speaker: Fae # expr: neutral
Maybe Caretaker Bramble unlocks it once PE time starts! # speaker: Fae # expr: happy
-> DONE

=== greenhouse_closed ===
The glasshouse garden latch is hooked shut for now. # speaker: Fae # expr: neutral
Let's go back to the tree house in Meadow Park first, then we can explore the old greenhouse! # speaker: Fae # expr: happy
-> DONE

=== mill_path_closed ===
Tall meadow brambles lean over the creekside footpath to Old Cloverhollow Mill. # speaker: Fae # expr: neutral
Let's help out at the school art room first, then follow the creek trail! # speaker: Fae # expr: determined
-> DONE

=== mill_loft_locked ===
The upper loft ladder is clamped tight by the oak brake gear! # speaker: Fae # expr: worried
If we ring the four-note gear bell, let Maddie hold the wooden brake plate, and pull the lasso lever, the ladder will unlatch! # speaker: Fae # expr: determined
-> DONE

=== mill_ladder_locked ===
-> mill_loft_locked

=== basement_supply_note ===
A clipboard hung by the supply crates lists Caretaker Bramble's Parent Art Show checklist! # speaker: Fae # expr: happy
"Two wooden crates on the brass plates, one nimble cat on the third plate, and a lasso tug on the boiler valve lever to stop the suds!" # speaker: Notice board # expr: determined
-> DONE

=== greenhouse_bee_hive ===
{greenhouse_honey:
    The bees hum a happy little hello, and the whole hive smells like honey! # speaker: Fae # expr: happy
    -> DONE
}
~ greenhouse_honey = true
The honeybees are wide awake, and they left a little jar by the hive with my name on it in pollen! # speaker: Fae # expr: surprised
Honey! And five shiny coins stuck to the bottom. Thank you, bees! # speaker: Fae # expr: happy # sound: chime-yellow # gift: snack 1 # gift: coins 5
-> DONE

=== mill_yard_sign ===
-> mill_dock_sign

=== gearhouse_flour_notes ===
Flour-dust notes are chalked cleanly across the oak beam beside the chutes! # speaker: Fae # expr: happy
"Four-note mill chime: Blue, Red, Yellow, Green (Left, Up, Right, Down)." # speaker: Notice board # expr: neutral
"Have Maddie hold the wooden brake plate, then tug the loft lever with your Rainbow Lasso to unlock the bell loft ladder!" # speaker: Notice board # expr: determined
-> DONE

=== gearhouse_gears ===
-> mill_oak_gears

// ============================================================
// School Craft & Supply Cellar (school-basement)
// ============================================================

=== basement_mural ===
A cheerful painted tree mural stretches right across the cellar floorboards! # speaker: Fae # expr: happy
Little trails of sparkly purple suds curve from the north supply crates toward the boiler pipes. # speaker: Fae # expr: surprised
Two heavy craft crates sit near a pair of brass switches, and a third little switch looks just Maddie's size! # speaker: Fae # expr: determined
-> DONE

=== basement_boiler ===
{basement_valve_closed:
    The brass boiler pipes hum softly with a steady, cozy warmth. Not a single fizzy bubble left! # speaker: Fae # expr: happy
    -> DONE
}
Warm copper pipes rattle along the cellar wall, puffing tiny purple soap bubbles from a loose valve! # speaker: Fae # expr: worried
The shutoff lever sits across the soapy spill. Coach Ash's Rainbow Lasso could loop it cleanly from here! # speaker: Fae # expr: determined
-> DONE

=== basement_lost_found ===
Neatly sorted lost-and-found bins hold spare chalk boxes, striped mittens, and ribbons for the Parent Art Show. # speaker: Fae # expr: happy
Someone tucked a tidy checklist on top: "Forty folding chairs, ten paint smocks, one shiny mop bucket." # speaker: Fae # expr: neutral
-> DONE

=== vignette_custodian ===
~ vignette_custodian_seen = true
A crumpled Parent Art Show schedule rests beside a tilted mop bucket, ringed with sticky purple fizz. # speaker: Fae # expr: worried
Poor Caretaker Bramble stayed down here all morning setting up chairs and paint tubs for the whole school. # speaker: Fae # expr: worried
One sip from a strange fizzy purple soda bottle left by the stairs sent his brooms spinning in circles! # speaker: Fae # expr: determined
Let's help him slow down and catch his breath, Maddie! # speaker: Fae # expr: happy
-> DONE

=== custodian_calm ===
~ vignette_custodian_seen = true
{custodian_calm > 1: -> again}
Whew! My stars, Fae, my brooms were dancing faster than my boots could keep up! # speaker: Caretaker Bramble # expr: surprised
I was hauling chairs and mop buckets for the Parent Art Show when I took a sip of a fizzy purple soda someone left by the cellar steps. # speaker: Caretaker Bramble # expr: worried
Next thing I knew, every sponge and bristle in the cellar was swirling in sparkly bubbles! # speaker: Caretaker Bramble # expr: neutral
Thank you both for helping me catch my breath, Fae and Maddie. Take these spare coins and a crisp snack for the road! # speaker: Caretaker Bramble # expr: happy # sound: chime-yellow # gift: coins 12 # gift: snack 1
{basement_valve_closed: And you even shut off the fizzing boiler valve! The whole cellar shines like new! # speaker: Caretaker Bramble # expr: happy}
{calmed("art-teacher") and calmed("taco-chef") and calmed("mill-keeper"):
    ~ bay_road_open = true
    With the school cellar, art room, old mill, and Clover Hills all calm again, the east road past the plaza toward Bubblegum Bay is wide open! # speaker: Caretaker Bramble # expr: happy
}
-> DONE

= again
{calmed("art-teacher") and calmed("taco-chef") and calmed("mill-keeper") and not bay_road_open:
    ~ bay_road_open = true
}
{basement_valve_closed:
    The cellar pipes are humming like a lullaby now! Come say hello anytime, Fae and Maddie! # speaker: Caretaker Bramble # expr: happy
- else:
    If that boiler valve over by the soapy spot keeps sputtering, a quick Rainbow Lasso tug on its lever will close it right up! # speaker: Caretaker Bramble # expr: happy
}
-> DONE

// ============================================================
// Cloverhollow Old Greenhouse (greenhouse)
// ============================================================

=== greenhouse_terrarium ===
{greenhouse_sun_solved: -> bloomed}
The flower bed is all shut buds, and the tiny clovers in the glass are curled up asleep. They need sun! # speaker: Fae # expr: neutral
A sunbeam comes in from the west side. If that crate moves out of the way, the two brass mirrors could carry it right here! # speaker: Fae # expr: determined
-> DONE

= bloomed
{greenhouse_terrarium.bloomed > 1:
    Red, then yellow, then green, all open in a row. The bed looks so happy! # speaker: Fae # expr: happy
    -> DONE
}
Red, then yellow, then green! And look, a whole ring of four-leaf clovers opened in the glass! # speaker: Fae # expr: happy # sound: chime-green
Tucked beneath the leaves are ten shiny coins and a fresh Sunberry Seed packet! # speaker: Fae # expr: happy # gift: coins 10 # gift: seed sunberry 1
-> DONE

=== greenhouse_sun_bloom ===
The flowers opened! Red, then yellow, then green... that's not just pretty, that's a song! # speaker: Fae # expr: surprised # sound: chime-green # look: 727, 665
-> DONE

=== greenhouse_bees_wake ===
Bzz! The bees are awake, and off they go to the flower bed! # speaker: Fae # expr: happy # sound: chime-yellow # look: 790, 640
The vines are letting go of the corner. Now I can get to their hive! # speaker: Fae # expr: determined # look: 930, 590
-> DONE

=== greenhouse_bell_fluteless ===
A little bee bell. It looks like it wants a tune, but I don't have anything to play yet. # speaker: Fae # expr: neutral
-> DONE

=== greenhouse_seed_rack ===
Rosie's cedar seed-drying rack smells like sweet clover, mint, and warm terracotta! # speaker: Fae # expr: happy
Little paper envelopes line the shelves: "Sunberry Starter", "Meadow Clover", and "Honeybee Bouquet". # speaker: Fae # expr: happy
+ [Read the honeybee card]
    "Sleepy honeybees wake to the colours of their flowers, in the order they bloom. No sun, no blooms!" # speaker: Notice board # expr: happy
    -> DONE
+ [Step back]
    The glasshouse feels cozy and bright as a sunny afternoon. # speaker: Fae # expr: happy
    -> DONE

=== greenhouse_trough ===
Clear rainwater fills the wooden watering trough, with three floating clover blossoms spinning gently on top. # speaker: Fae # expr: happy
Maddie peeks over the rim, blinks at her own reflection, and gives a dignified little purr. # speaker: Fae # expr: happy
-> DONE

// ============================================================
// Old Cloverhollow Mill (mill-yard, mill-gearhouse, mill-loft)
// ============================================================

=== mill_waterwheel ===
{mill_wheel_restored:
    The giant oak waterwheel turns in a smooth, splashing rhythm! Sparkling creek water glints off every timber paddle! # speaker: Fae # expr: happy
    -> DONE
}
The grand wooden waterwheel sits jammed under a crust of sparkly purple foam, creaking against the creek current. # speaker: Fae # expr: worried
Once we calm whatever's rattling upstairs in the mill tower, this wheel will spin smoothly again! # speaker: Fae # expr: determined
-> DONE

=== mill_dock_sign ===
A weathered timber board nailed beside the millrace dock reads in neat chalk letters: # speaker: Notice board # expr: neutral
"Bridge gate stuck? Tug the dock crate onto the sunken stone switch with a Rainbow Lasso, or swing straight across the creek beam!" # speaker: Notice board # expr: happy
-> DONE

=== mill_gear_markings ===
Flour-dust notes are chalked cleanly across the oak beam beside the chutes: # speaker: Fae # expr: happy
"Four-note mill chime: Red, Blue, Green, Yellow (Up, Left, Down, Right)." # speaker: Notice board # expr: neutral
"Step Maddie onto the wooden brake plate, then loop the loft lever with your Rainbow Lasso to unlatch the bell loft!" # speaker: Notice board # expr: determined
-> DONE

=== mill_oak_gears ===
{mill_gears_solved:
    The giant oak cogwheels click into alignment with a gentle wooden hum, freeing the ladder up to the Bell Loft! # speaker: Fae # expr: happy
    -> DONE
}
Huge carved oak gears sit locked behind grain chutes dusted in soft white flour. # speaker: Fae # expr: neutral
Tuning the gear bell, holding the wooden brake plate, and pulling the loft lever should get them turning again! # speaker: Fae # expr: determined
-> DONE

=== vignette_mill_keeper ===
~ vignette_mill_keeper_seen = true
A flour-dusted baker's ledger lies open by the loft rafters, dotted with bubbly purple spots. # speaker: Fae # expr: worried
Millkeeper Bram stayed up all night grinding golden grain for Bon Appetit Cafe's festival loaves! # speaker: Fae # expr: worried
When a purple-fizz spill jammed the waterwheel gears, the flour sacks started whirling and rattled his nerves completely! # speaker: Fae # expr: determined
Let's help Bram calm down and get the mill wheel turning gently again! # speaker: Fae # expr: happy
-> DONE

=== mill_keeper_calm ===
~ vignette_mill_keeper_seen = true
~ mill_wheel_restored = true
{mill_keeper_calm > 1: -> again}
Ooh... my spinning hat! Did the whole bell loft just stop wobbling? # speaker: Millkeeper Bram # expr: surprised
I stayed up past midnight milling flour for Chef Bea's festival loaves, and when a streak of purple fizz jammed the waterwheel, every sack up here took off spinning! # speaker: Millkeeper Bram # expr: worried
Listen to that steady splash outside, the old Cloverhollow waterwheel is turning smoothly again! # speaker: Millkeeper Bram # expr: happy # sound: chime-green
You and Maddie are true town heroes, Fae! Go ring the gleaming Brass Mill Bell in the center frame. I'd be proud for you to carry its chime as a keepsake! # speaker: Millkeeper Bram # expr: happy # gift: coins 18 # gift: treat maple-brittle 1
{calmed("art-teacher") and calmed("taco-chef") and calmed("custodian"):
    ~ bay_road_open = true
    With the old mill, school, and Clover Hills all humming again, the east road past the plaza toward Bubblegum Bay is wide open! # speaker: Millkeeper Bram # expr: happy
}
-> DONE

= again
{calmed("art-teacher") and calmed("taco-chef") and calmed("custodian") and not bay_road_open:
    ~ bay_road_open = true
}
{mill_bell_keepsake:
    The waterwheel hums like clockwork and the flour sacks are stacked neat as pancakes. Thank you again, Fae and Maddie! # speaker: Millkeeper Bram # expr: happy
- else:
    Step right up to the Brass Mill Bell by the center frame whenever you're ready to claim its keepsake chime! # speaker: Millkeeper Bram # expr: happy
}
-> DONE

=== mill_brass_bell ===
{mill_bell_keepsake:
    The polished Brass Mill Bell shines in the afternoon sunbeams, humming with a warm golden echo over Cloverhollow. # speaker: Fae # expr: happy
    -> DONE
}
{calmed("mill-keeper"):
    Fae gently taps the gleaming Brass Mill Bell. A clear, golden note rings out over the rooftops of Cloverhollow! # speaker: Fae # expr: happy # sound: chime-yellow # pose: cheer
    ~ mill_bell_keepsake = true
    Millkeeper Bram smiles and presses a miniature Brass Mill Bell keepsake charm into Fae's palm, along with fifteen coins and a cozy snack! # speaker: Fae # expr: happy # gift: coins 15 # gift: snack 1
    -> DONE
}
A grand brass bell hangs in its oak frame, dusted in sparkling flour. Better help Millkeeper Bram calm down before ringing it! # speaker: Fae # expr: determined
-> DONE

=== mill_loft_grab_keepsake ===
Wait a second! The golden treasure chest beside the center bell frame is glowing bright for us! # speaker: Fae # expr: surprised
Let's open it and claim the Brass Mill Bell keepsake before climbing back down the loft ladder! # speaker: Fae # expr: happy
-> DONE

=== mill_loft_window ===
Through the tall sunlit loft window, all of Cloverhollow stretches out like a watercolor postcard: red school roofs, Meadow Park's green treetops, and the sparkling mill creek below! # speaker: Fae # expr: happy
-> DONE
