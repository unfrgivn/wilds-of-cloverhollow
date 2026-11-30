// Act 2 Expansion: Coral Pier Market, Whispering Kelp Cove, & 3-Room Sunken Sea-Glass Grotto.
// Strict §1.2 secrecy: zero premature spoiler references anywhere in this chapter.

// ============================================================
// Coral Pier Market (tidal-market)
// ============================================================

=== tackle_charm_stand ===
A sunlit wooden stall draped with woven nets, painted wooden bobbers, and pastel sea-glass charms! # speaker: Bay keeper # expr: happy
{tackle_charm_earned: -> browse}
"Welcome to Coral Pier Market, young explorer! Every traveler heading down the coast deserves a lucky Tackle Charm!" # speaker: Bay keeper # expr: happy
+ [Accept the Lucky Tackle Charm]
    ~ tackle_charm_earned = true
    "Clip this pearlescent cork charm right to your pack! Here are ten market coins and a bag of chewy Sea-Salt Taffy for the road!" # speaker: Bay keeper # expr: happy # gift: coins 10 # gift: treat sea-salt-taffy 1 # sound: chime-blue
    {sue_joined: "Whoa, real sea-glass tackle work! That charm is gonna bring us shiny tides all day, Fae!" # speaker: Sue # expr: happy # pose: sue cheer}
    -> DONE
+ [Browse the stall a moment]
    "Take your time! The lucky Tackle Charm stays right on the front hook whenever you want it." # speaker: Bay keeper # expr: happy
    -> DONE

= browse
"Look at that Lucky Tackle Charm catching the harbor sunlight! Need fresh Sea-Salt Taffy or Fish Crackers before exploring the cove?" # speaker: Bay keeper # expr: happy
+ {coins() >= 9} [Buy Sea-Salt Taffy (9 coins)]
    "One bright bag of pastel Sea-Salt Taffy, spun right on the pier!" # speaker: Bay keeper # expr: happy # buy-treat: sea-salt-taffy 9 # sound: chime-blue
    -> DONE
+ {coins() >= 8} [Buy Fish Cracker (8 coins)]
    "Crunchy harbor Fish Crackers! Otters, pelicans, and crabs go wild for these!" # speaker: Bay keeper # expr: happy # buy-treat: fish-cracker 8 # sound: chime-yellow
    -> DONE
+ [Just admiring the charms]
    "Fair winds and bright boards, Fae! Come back anytime!" # speaker: Bay keeper # expr: happy
    -> DONE

=== tidal_market_bench ===
A wide cedar boatwright bench smoothed by years of salt breeze, stacked with coiled ropes, brass cleats, and a carved compass rose. # speaker: Fae # expr: happy
{sue_joined: "I used to sit right here watching the harbor keepers paint fresh stripes on the rowboats!" # speaker: Sue # expr: happy}
{kelp_tide_solved: A chalked harbor note pinned to the armrest reads: "Whispering Kelp Cove tide-lock sunlight prism is shining bright again!" # speaker: Fae # expr: happy|A chalked harbor note pinned to the armrest says: "South cove mirrors catch raw coastal sunlight, no lantern needed!"} # speaker: Fae # expr: neutral
-> DONE

=== tidal_market_chimes ===
Strings of frosted sea-glass and scalloped pastel shells sway above the east promenade, ringing a breezy four-note coastal chord! # speaker: Fae # expr: happy # sound: chime-blue
Maddie tilts her ears toward the tinkling chimes and bats playfully at a dancing sunbeam on the planks. # speaker: Maddie # expr: happy
{grotto_cleared: "Listen! The pier chimes match the Pearl Chorus Sanctuary song note for note!" # speaker: Fae # expr: happy # sound: chime-green}
-> DONE

// ============================================================
// Whispering Kelp Cove (kelp-cove)
// ============================================================

=== kelp_cove_locked ===
Tall amber kelp ribbons sway across the sandy cove inlet where lively splashes echo from the tide pools! # speaker: Fae # expr: surprised
Wait... those cove critters sound extra bouncy today. Let's team up with Sue down by Bubblegum Bay's pier before wading in! # speaker: Fae # expr: determined
-> DONE

=== kelp_cove_sign ===
WHISPERING KELP COVE. Mind the tide-lock sunlight mirrors, watch for playful otters and pelicans, and salute Captain Anchor by the old hull! # speaker: Sign # expr: neutral
{kelp_tide_solved: The tide-lock beam hums warmly across the sand, keeping the cove water clear and calm! # speaker: Fae # expr: happy}
-> DONE

=== kelp_cove_wreck ===
Half-buried in warm golden sand rests the painted cedar hull of an old harbor tender, its prow still decorated with pastel bunting flags. # speaker: Fae # expr: happy
{calmed("harbor-master"): Captain Anchor already patched two loose planks and hung a tidy brass lantern from the bowsprit! # speaker: Fae # expr: happy|Inside the shaded hull, tidy stacks of tide charts rattle whenever Captain Anchor rings his brass bell nearby. # speaker: Fae # expr: worried}
-> DONE

=== harbor_master_vignette ===
~ vignette_harbor_master_seen = true
A salt-stained harbor logbook lies open beside the driftwood stern, its margins crowded with frantic penciled tide tables. # speaker: Fae # expr: worried
"High tide at nine! Supply skiff at nine-oh-two! Three otters borrowed my spare buoys and a pelican swallowed my lunch whistle!" # speaker: Captain Anchor # expr: worried
"Then a kid in a purple hood handed me a sparkly grape tonic to 'keep up the pace'... and now I can't stop ringing this bell!" # speaker: Captain Anchor # expr: surprised # sound: chime-red
Aw, Captain Anchor was just trying to keep every single boat on time by himself! Let's help him catch his breath! # speaker: Fae # expr: determined
{sue_joined: "Hang tight, Captain! We'll round up those runaway buoys and calm the cove down!" # speaker: Sue # expr: determined}
-> DONE

=== harbor_master_calm ===
{harbor_master_calm > 1: -> again}
Whew! Captain Anchor wipes his brow and rests his brass tide bell neatly against his knee. # speaker: Captain Anchor # expr: happy
"I got so wound up trying to run every tide chart alone that one sip of that kid's fizzy purple soda sent my bell clanging nonstop!" # speaker: Captain Anchor # expr: worried
"Thank you kindly, Fae and crew! Take these harbor snacks and coins for bringing calm tides back to Whispering Kelp Cove!" # speaker: Captain Anchor # expr: happy # gift: coins 20 # gift: snack 2 # sound: chime-yellow
{sue_joined and calmed("bluebird") and calmed("lifeguard") and treasure_found and island_shells_solved and calmed("glass-sculptor"):
    ~ bay_trail_open = true
    "Bubblegum Bay, Kelp Cove, and the Sunken Grotto are all calm as glass! The Cliffside Trail south to the mountains is clear whenever you're ready!" # speaker: Captain Anchor # expr: happy
}
-> DONE

= again
{sue_joined and calmed("bluebird") and calmed("lifeguard") and treasure_found and island_shells_solved and calmed("glass-sculptor") and not bay_trail_open:
    ~ bay_trail_open = true
}
"Smooth sand, steady breeze, and not a single runaway buoy in sight! The otters even lined up my floats by color!" # speaker: Captain Anchor # expr: happy
{kelp_tide_solved: "And you tuned the sunlight tide-lock mirrors too! First-class seamanship, Fae!" # speaker: Captain Anchor # expr: happy}
-> DONE

=== otter_calm ===
{otter_calm > 1: -> again}
Squeak-chirp! The Bubble Otter rolls happily onto its back and balances a smooth pink pebble on its nose! # speaker: Bubble Otter # expr: happy
"That kid in a purple hood dropped a fizzy soda bottle in the kelp, and suddenly every wave turned into bubble bath chaos!" # speaker: Bubble Otter # expr: surprised
-> DONE

= again
Chirp! The Bubble Otter floats contentedly in the shallows, blowing neat tiny rings of sea foam. # speaker: Bubble Otter # expr: happy
-> DONE

=== pelican_calm ===
{pelican_calm > 1: -> again}
Clack-clack! The Tide Pelican folds its broad wings neatly and coughs up three polite, uncracked seashells. # speaker: Tide Pelican # expr: happy
"One splash of purple fizz from that speedy hooded kid, and my pouch started flapping like a mainsail in a gale!" # speaker: Tide Pelican # expr: worried
-> DONE

= again
The Tide Pelican gazes peacefully out across Whispering Kelp Cove, keeping watch over the tide flats. # speaker: Tide Pelican # expr: happy
-> DONE

// ============================================================
// 3-Room Sunken Sea-Glass Grotto (grotto-entry, grotto-vault, grotto-heart)
// ============================================================

=== grotto_entry_locked ===
A recessed stone archway draped in shimmering coral moss overlooks a staircase down into a glowing sea-glass grotto! # speaker: Fae # expr: surprised
A smooth shell seal holds the arch shut for now. Maybe playing Starlight Island's giant seashell chorus will wake the tide lock! # speaker: Fae # expr: determined
-> DONE

=== grotto_entry_tablet ===
Carved in pearlescent stone beside the north arch: "SEA-GLASS DESCENT. Guide raw daylight across two mirrors to the basin crystal, and let Sue and Maddie hold the twin companion stones." # speaker: Sign # expr: neutral
{grotto_entry_solved: Both tide seals glow bright turquoise! The north passage to Echo Tide Vault stands wide open! # speaker: Fae # expr: happy|Notice the shimmering grapple ring hovering right over the tide pool for Fae's Rainbow Lasso! # speaker: Fae # expr: determined}
-> DONE

=== grotto_entry_gate_locked ===
A lattice of luminous sea-glass bars still guards the north archway into Echo Tide Vault! # speaker: Fae # expr: worried
To open the grotto gate, angle the two sunlight mirrors into the east receiver and have Sue and Maddie stand on their matching companion plates! # speaker: Fae # expr: determined
-> DONE

=== grotto_vault_mural ===
Painted across the terracotta arch is a swirling sea-glass spiral: two gliding pearl orbs resting on recessed tide plates, crowned by a four-wind seashell bell. # speaker: Sign # expr: neutral
"Clear the drifted crate with a rope tug, glide both pearl shells home, and answer the seashell bell: North, East, South, West." # speaker: Sign # expr: happy
{grotto_vault_solved: The terracotta vault chimes softly! The north shell arch into Pearl Chorus Sanctuary is open! # speaker: Fae # expr: happy}
-> DONE

=== grotto_vault_locked ===
The pearlescent shell doors to Pearl Chorus Sanctuary remain sealed tight! # speaker: Fae # expr: worried
Slide both pearl shells onto the vault's two pressure plates and play North, East, South, West on the seashell bell to open the way! # speaker: Fae # expr: determined
-> DONE

=== glass_sculptor_vignette ===
~ vignette_glass_sculptor_seen = true
Beside the central pearl pedestal sits a velvet tool roll filled with tiny wooden mallets, pastel sea-glass sketches, and an empty purple bottle. # speaker: Fae # expr: worried
"The harbor festival lantern show is coming up, and every single sea-glass chime had to be flawless! Three sleepless nights polishing prisms..." # speaker: Sculptor Marina # expr: worried
"Then a kid in a purple hood offered me a sparkling berry refresher, and suddenly my hands started spinning every prism at once!" # speaker: Sculptor Marina # expr: surprised # sound: chime-blue
No wonder the grotto echoes were ringing so wildly! Sculptor Marina poured her whole heart into her artwork. Let's help her slow down! # speaker: Fae # expr: determined
-> DONE

=== glass_sculptor_calm ===
{glass_sculptor_calm > 1: -> again}
Sculptor Marina exhales a long, relieved breath as the purple shimmer fades from her turquoise goggles. # speaker: Sculptor Marina # expr: happy
"Oh, thank goodness! After that hooded kid's fizzy drink, I tried to tune a hundred sea-glass chimes in one breath and nearly rattled the sanctuary roof!" # speaker: Sculptor Marina # expr: worried
"Your harmony steadied every single prism, Fae. Please check the Chorus Pearl on the central pedestal whenever you're ready, and take these sanctuary gifts!" # speaker: Sculptor Marina # expr: happy # gift: coins 25 # gift: snack 2 # sound: chime-green
{sue_joined and calmed("bluebird") and calmed("lifeguard") and treasure_found and calmed("harbor-master") and island_shells_solved:
    ~ bay_trail_open = true
    "With the whole coast, Kelp Cove, and the Sea-Glass Grotto in harmony, the Cliffside Trail south toward the mountains is clear for your crew!" # speaker: Sculptor Marina # expr: happy
}
-> DONE

= again
{sue_joined and calmed("bluebird") and calmed("lifeguard") and treasure_found and calmed("harbor-master") and island_shells_solved and not bay_trail_open:
    ~ bay_trail_open = true
}
"Listen to the grotto now, Fae. Soft waves, clear sea-glass notes, and zero hurried chiseling! Best studio on Bubblegum Bay!" # speaker: Sculptor Marina # expr: happy
{sea_glass_pearl: "The Sea-Glass Chorus Pearl shines brightest in a kind traveler's hands!" # speaker: Sculptor Marina # expr: happy}
-> DONE

=== grotto_heart_grab_keepsake ===
Wait! Don't leave the sanctuary yet — the glowing treasure chest by the central pedestal is shining for us! # speaker: Fae # expr: surprised
Let's open it and take the Sea-Glass Chorus Pearl keepsake before heading back out! # speaker: Fae # expr: happy
-> DONE

=== sea_glass_chorus_pearl ===
{sea_glass_pearl: -> admired}
{not calmed("glass-sculptor"):
    A luminous opalescent pearl rests inside a sea-glass cradle atop the central pedestal, humming nervously as fizzy echoes bounce around the chamber. # speaker: Fae # expr: worried
    Let's calm Sculptor Marina first so the sanctuary's sea-glass song can settle! # speaker: Fae # expr: determined
    -> DONE
}
~ sea_glass_pearl = true
~ grotto_cleared = true
Now that the grotto is peaceful, the Sea-Glass Chorus Pearl opens in a warm wave of pastel turquoise and rose light! # speaker: Fae # expr: happy # sound: chime-blue # pose: party cheer
Fae cradles the singing keepsake as soft four-note chimes drift all the way back up to Starlight Island and Coral Pier Market! # speaker: Fae # expr: happy # gift: coins 30 # gift: snack 2 # sound: chime-yellow
{sue_joined: "Whoa, we cleared the whole Sunken Sea-Glass Grotto! Wait till Bubblegum Bay hears this pearl sing!" # speaker: Sue # expr: happy # pose: sue cheer}
-> DONE

= admired
The Sea-Glass Chorus Pearl glows softly in Fae's keepsake pouch, answering the sanctuary waves with a gentle coastal hum. # speaker: Fae # expr: happy # sound: chime-green
-> DONE
