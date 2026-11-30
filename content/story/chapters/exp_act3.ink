// Act 3 Expansion: 4-Room Crystal Cavern Deep Dungeon, Pinecone Hot Springs,
// and The Ancient Hollow. Strictly §1.2 Milo-nameless across every branch.

=== cavern_deep_locked ===
A lavender crystal archway shimmers in the eastern grotto wall, sealed behind a cool hum. # speaker: Fae # expr: surprised
Let's light the crystal stepping stones across the cavern stream first so the deep hall wakes up! # speaker: Fae # expr: determined
-> DONE

=== cavern_mirrors_gate ===
Twin amethyst seals sparkle across the northeast vault archway. # speaker: Fae # expr: surprised
Both ultraviolet prism receivers in the Hall of UV Prisms need to glow before the vault opens! # speaker: Fae # expr: determined
-> DONE

=== cavern_mirrors_tablet ===
{cavern_mirrors_solved: -> solved}
An engraved quartz tablet gleams between the crystal archways: "Twin violet beams sleep until the Blacklight Lantern wakes them." # speaker: Fae # expr: neutral
"Clear stray crystal blocks with a Rainbow Lasso tug, turn the crystal mirrors, and light both prism receivers together." # speaker: Fae # expr: determined
{jordan_joined: My blacklight lantern wakes both emitters from right between them, and your lasso can spin those crystal mirrors from clear across the hall! # speaker: Jordan # expr: happy # pose: jordan talk}
-> DONE
= solved
The engraved quartz tablet hums warmly while both ultraviolet prisms beam straight into the vault seals! # speaker: Fae # expr: happy
-> DONE

=== cavern_mirrors_glow ===
Under the blacklight lantern, silver arrows shimmer on the floor: yank both crystal blocks clear, then turn the mirrors so both beams strike the twin receivers! # speaker: Glow Note # sound: chime-blue
Hidden ultraviolet stepping stones also shimmer along the northern crystal nook whenever the lantern stays lit. # speaker: Fae # expr: happy
-> DONE

=== echo_fox_calm ===
{echo_fox_calm > 1: -> again}
Yip-yip! Whew, my own echoes stopped bouncing off every prism in triplicate! Thank you, Fae! # speaker: Echo Fox # expr: happy
A kid in a purple hood dashed past the mirrors, and their fizz made every crystal hum out of tune! # speaker: Echo Fox # expr: worried
Now the cavern rings soft and clear again. Watch out for the Quartz Guardian deeper in the vault! # speaker: Echo Fox # expr: happy
-> DONE
= again
Yip! The Hall of UV Prisms has the coziest warm sand for curling up beneath a violet beam. # speaker: Echo Fox # expr: happy
-> DONE

=== quartz_badger_calm ===
{quartz_badger_calm > 1: -> again}
Snuffle-huff! Oh, thank goodness. My rose-quartz tufts stopped crackling like fizzy pop rocks! # speaker: Quartz Badger # expr: happy
A splash of purple fizz rolled down from the upper grotto and rattled my whole pebble collection! # speaker: Quartz Badger # expr: worried
If you head into the Chime Waterfall Vault, bring your whole crew, because those four crystal runes need all four friends together! # speaker: Quartz Badger # expr: determined
-> DONE
= again
Snuffle! Nothing beats polishing pink quartz pebbles to the rhythm of the cavern waterfall. # speaker: Quartz Badger # expr: happy
-> DONE

=== cavern_resonance_gate ===
A curtain of shimmering waterfall mist seals the southeast passage into the Geode Heart Chamber. # speaker: Fae # expr: surprised
Hold all four party runes together, slide both frost-quartz boulders onto the flow plates, and play the five-note shrine chord! # speaker: Fae # expr: determined
-> DONE

=== cavern_resonance_runes ===
{cavern_resonance_solved: -> solved}
Under the blacklight lantern, glowing alpine runes ripple across the wet slate wall beside the waterfall! # speaker: Fae # expr: surprised # sound: chime-blue
"Anchor Jordan, Sue, Maddie, and Fae on the four crystal plates, slide the twin frost-quartz boulders onto the flow runes, then play the five-note shrine chord: Red, Yellow, Green, Blue, Red!" # speaker: Glow Note
{jordan_joined: That heavy boulder-rune is built for my hiking staff! Bring our whole four-friend team and we will unlock this vault together. # speaker: Jordan # expr: determined # pose: jordan talk}
-> DONE
= solved
The wet slate runes shimmer softly above the calm waterfall vault. The southeast way into the Geode Heart Chamber stands wide open! # speaker: Fae # expr: happy
-> DONE

=== quartz_guardian_calm ===
{quartz_guardian_calm > 1: -> again}
A gentle chime rings through the Geode Heart Chamber as the Quartz Guardian Stag bows its sparkling crystal crown. # speaker: Fae # expr: happy # pose: party cheer # sound: chime-blue
Warm lavender light washes every trace of purple fizz from the underground spring. # speaker: Fae # expr: happy
~ cavern_deep_cleared = true
The stag points its glowing antlers toward the northern crystal plinth, where a Prism Tuning Fork rings with clear mountain light! # speaker: Fae # expr: surprised # gift: coins 25 # gift: snack 2 # sound: chime-yellow
And the northeast stone archway just lit up with a crystal warp shortcut straight back to the cavern entrance! # speaker: Jordan # expr: happy # pose: jordan cheer
-> DONE
= again
The Quartz Guardian Stag nods serenely beneath the glowing geode dome, antlers chiming like wind bells. # speaker: Fae # expr: happy
-> DONE

=== cavern_warp_locked ===
{cavern_deep_cleared:
    Wait! Don't head through the crystal warp without opening the glowing treasure chest on the northern pedestal! # speaker: Fae # expr: surprised
    The Prism Tuning Fork is waiting right inside for us! # speaker: Fae # expr: happy
    -> DONE
}
A tall stone archway rises in the northeast wall, its crystal glyphs sleeping while purple fizz swirls through the chamber. # speaker: Fae # expr: worried
Let's help the Quartz Guardian Stag calm down first so the crystal warp wakes up! # speaker: Fae # expr: determined
-> DONE

=== cavern_heart_grab_keepsake ===
Hold on! Look at the glowing treasure chest sparkling on the northern quartz pedestal! # speaker: Fae # expr: surprised
Let's open it and grab the Prism Tuning Fork keepsake before we leave the Geode Heart Chamber! # speaker: Fae # expr: happy
-> DONE

=== cavern_tuning_fork ===
{prism_tuning_fork: -> again}
{not cavern_deep_cleared: -> locked}
Resting atop a sunlit quartz pedestal is a delicate crystal keepsake humming in perfect pitch: the Prism Tuning Fork! # speaker: Fae # expr: surprised # sound: chime-yellow
~ prism_tuning_fork = true
Whoa, every cavern note rings crystal-clear around it! I'll keep this safe in our clubhouse treasure chest! # speaker: Fae # expr: happy # pose: cheer
-> DONE
= locked
A sparkling crystal tuning fork sleeps inside a lavender shell on the northern pedestal, guarded by fizzy echoes. # speaker: Fae # expr: neutral
Once the Quartz Guardian Stag is calm, its resonance should open the crystal shell cleanly. # speaker: Fae # expr: determined
-> DONE
= again
The northern quartz pedestal still hums gently in answer to the Prism Tuning Fork tucked in Fae's pack! # speaker: Fae # expr: happy
-> DONE

=== cavern_heart_lore ===
{cavern_deep_cleared: -> after}
Rainbow light refracts off a giant rose-and-lavender geode alcove, humming whenever a gentle breeze crosses the chamber. # speaker: Fae # expr: happy
An old mountain carving reads: "Deep beneath Pinecone Pass beats a crystal heart that remembers every kind song." # speaker: Fae # expr: neutral
-> DONE
= after
The geode alcove glows in warm pastel harmony, echoing the peaceful song of the calmed Quartz Guardian Stag! # speaker: Fae # expr: happy
-> DONE

=== hot_springs_locked ===
Warm cedar steam drifts from a snowy trail to the southeast, but frosty drifts and Mrs. Flurry's storm warning block the boardwalk. # speaker: Fae # expr: worried
Let's help Mrs. Flurry open Pinecone Lodge first before hiking out to Pinecone Hot Springs! # speaker: Fae # expr: determined
-> DONE

=== ski_captain_calm ===
{ski_captain_calm > 1: -> again}
~ vignette_ski_captain_seen = true
Phew... ha! Look at me, blowing my safety whistle at four kids and a cozy cat! # speaker: Captain Holt # expr: happy
I was clearing snowdrifts since dawn and grabbed a stray purple thermos someone in a purple hood dropped on the trail. One sip and I turned into a one-man blizzard! # speaker: Captain Holt # expr: worried
Thank you kindly, Fae! Please enjoy our Thermal Cocoa Bath anytime you need a full warm-up, and take these alpine Snowdrop Clover seeds for your garden! # speaker: Captain Holt # expr: happy # gift: seed snowdrop-clover 1 # gift: coins 20 # sound: chime-green
{sue_joined: A warm mountain soak after all that snow? Count me in! # speaker: Sue # expr: happy # pose: sue cheer}
{jordan_joined: Best recovery spot on the whole ridge, Captain! # speaker: Jordan # expr: happy # pose: jordan cheer}
-> DONE
= again
Captain Holt sips a steaming mug beside the cedar lanterns. "Hop into the Thermal Cocoa Bath anytime, crew, you earned it!" # speaker: Captain Holt # expr: happy
-> DONE

=== hot_springs_bath ===
{not calmed("ski-captain"): -> locked}
Steaming mineral water swirls beside cedar lanterns, smelling faintly of cinnamon cocoa and pine needles! # speaker: Fae # expr: happy
+ [Soak in the Thermal Cocoa Bath (Full Party Rest)]
    Ahhhh! Warm mineral steam wraps around Fae, Maddie, Sue, and Jordan until every chilly toe feels brand new! # speaker: Fae # expr: happy # heal: full # sound: chime-green # pose: party cheer
    {springs_vents_cooled: With both steam vents cooled by snowballs, the temperature is pure mountain perfection! # speaker: Jordan # expr: happy}
    -> DONE
+ [Not right now]
    Maybe after a few more snowy steps! # speaker: Fae # expr: happy
    -> DONE
= locked
Warm steam curls from the cedar soaking pool, but Captain Holt's safety cones are still lined up around the rim. # speaker: Fae # expr: worried
Let's cool the sizzling vents with snowballs and help Captain Holt calm down first so everyone can enjoy the Thermal Cocoa Bath! # speaker: Fae # expr: determined
-> DONE

=== hot_springs_notes ===
Under Jordan's blacklight lantern, neat alpine trail notes glow across a weathered cedar post! # speaker: Fae # expr: surprised # sound: chime-blue
"Hiker's Almanac: Slide twin snowballs onto the sizzling vents to hush the geyser steam. When mountain springs, crystal caverns, and woodland hollows sing in balance, even the loneliest heart finds warmth." # speaker: Glow Note
{jordan_joined: My grandpa used to mark trail posts with that exact compass star! Cool to see it still glowing up here. # speaker: Jordan # expr: happy}
-> DONE

=== ancient_hollow_locked ===
Tangled mossy roots curl across the quiet northwest opening of Whispering Woods. # speaker: Fae # expr: worried
Let's claim our Whispering Woods clubhouse together first before exploring deeper into the Ancient Hollow! # speaker: Fae # expr: determined
-> DONE

=== hollow_heartwood_arch ===
{hollow_crest_awakened: -> awakened}
An ancient mossy root arch rises at the north rim of the clearing, ringed with faint silver clover glyphs. # speaker: Fae # expr: neutral
"Shine violet light over the hollow mire spiral, anchor Jordan, Sue, and Maddie on the three woodland stones, and play the Twin Hollow Bells in harmony." # speaker: Fae # expr: determined
-> DONE
= awakened
The Heartwood Crest glows warm emerald and gold atop the ancient root arch, answering the twin chime echoes across the clearing! # speaker: Fae # expr: happy # sound: chime-yellow
-> DONE

// §1.2-Safe Foreshadowing Clue: ZERO culprit name! Strictly mentions only a
// lonely classmate wishing for a player two.
=== hollow_origami_rocket ===
{origami_rocket_seen: -> again}
~ origami_rocket_seen = true
Tucked beneath a damp fern root lies a carefully folded purple-inked origami rocket, speckled with tiny doodle stars. # speaker: Fae # expr: surprised # pose: shock
Inside the paper wing, neat pencil handwriting reads: "Wish somebody would ask me to be player two in the clubhouse... I even brought extra snacks." # speaker: Fae # expr: worried
{sue_joined: Whoa... whoever dropped this wasn't trying to be mean at all. They just wanted to be invited! # speaker: Sue # expr: worried}
{jordan_joined: We're definitely saving a seat for a lonely classmate once we sort out this purple fizz. # speaker: Jordan # expr: determined}
Mrrrow... Maddie taps the paper rocket gently with one soft paw. # speaker: Maddie # expr: worried
-> DONE
= again
The purple-inked origami rocket rests dry beneath the fern, its tiny pencil wish still folded inside: wishing for a player two to share the clubhouse. # speaker: Fae # expr: worried
-> DONE
