// Act 4 Expansion: Root Labyrinth & Enchanted Canopy Pre-Finale Dungeon.
// Strict §1.2 Milo secrecy: zero mention of Milo anywhere in this chapter.

=== root_arch_sealed ===
Glowing mossy roots twist shut over the southern archway. # speaker: Fae # expr: worried
The bell-flower shrine across the Misty Path has to sing before these deeper roots will open. # speaker: Fae # expr: determined
-> DONE

=== mist_forest_canopy_gate ===
{not seal_open: -> mist_seal}
Woven starlight roots curl tightly across the direct path into the Enchanted Forest! # speaker: Fae # expr: worried
The bell-flower seal opened the Root Labyrinth archway just to the southeast — we must take the Enchanted Canopy path and calm the Dreamweaver Stag at the Heartwood Sanctuary Gate first! # speaker: Fae # expr: determined
-> DONE

=== root_entry_lore ===
{root_labyrinth_solved:
    Both lavender prisms sing across the roots, and the thorny barrier up the terraced steps has parted wide! # speaker: Fae # expr: happy
    -> DONE
}
Carved fairy runes gleam softly along the hollow root archway: # speaker: Fae # expr: surprised
"Hold the lantern bright to walk the hidden stones and wake both twin violet prisms." # speaker: Fae # expr: determined
"Lasso the mossy boulder clear, turn each crystal mirror, and play Red, Yellow, Green, Blue at the heart-bell." # speaker: Fae # expr: happy
-> DONE

=== root_entry_prisms ===
{root_labyrinth_solved:
    Both twin violet beams meet cleanly across the Woven Root Labyrinth! # speaker: Fae # expr: happy
    -> DONE
}
A twin prism altar hums softly whenever my blacklight lantern shines nearby! # speaker: Fae # expr: surprised
{has_lasso: That mossy boulder is blocking the north beam! My rainbow lasso can yank it right out of the way and spin the far mirrors! # speaker: Fae # expr: determined}
-> DONE

=== canopy_four_seasons_plaque ===
{canopy_lock_solved:
    All four seasonal clover pedestals glow gold, and the Heartwood archway up the northern stairs stands wide open! # speaker: Fae # expr: happy
    -> DONE
}
A hand-carved bough plaque gleams above four clover pedestals: # speaker: Fae # expr: surprised
"Swing the canopy ropes, drop the far bridge lever, and stand together as four friends." # speaker: Fae # expr: determined
"Sprout for the nimble cat, Tide for the harbor sailor, Pine for the trail guide, and Starlight at the center!" # speaker: Fae # expr: happy
{sue_joined: That's Maddie, me, Jordan, and you on the center star, Fae! Teamwork time! # speaker: Sue # expr: happy # pose: sue cheer}
{jordan_joined: Station each of us on our seasonal pedestal, then step onto the center Starlight plate! # speaker: Jordan # expr: determined # pose: jordan talk}
-> DONE

=== star_moth_calm ===
{star_moth_calm > 1: -> again}
The Starlight Moth perches lightly on a glowing blossom lantern, dusting the bough in soft gold sparkles! # speaker: Fae # expr: happy
Its fluffy lavender wings chime like tiny glass bells whenever a gentle breeze drifts across the canopy. # speaker: Fae # expr: happy
-> DONE
= again
The calm Starlight Moth flutters in cozy loops beside the hanging flower lanterns. # speaker: Fae # expr: happy
-> DONE

=== starlight_totem_lavender ===
The Lavender Fairy Totem hums with gentle twilight mist, guarding the western rim of the glade. # speaker: Fae # expr: happy
{starlight_nexus_cleared: Its lavender crystal glows warm and steady now that the outer canopy is calm again! # speaker: Fae # expr: happy}
-> DONE

=== starlight_totem_mint ===
The Mint Fairy Totem shimmers like morning dew on fresh clover leaves along the northern roots. # speaker: Fae # expr: happy
{starlight_nexus_cleared: Tiny mint sparkles drift toward the glowing bough archway ahead! # speaker: Fae # expr: happy}
-> DONE

=== starlight_totem_sky ===
The Sky Fairy Totem sings a soft flute chord across the southern edge of the sanctuary clearing. # speaker: Fae # expr: happy
{starlight_nexus_cleared: Its starry ripples point calmly toward the Ancient Tree's inner glade! # speaker: Fae # expr: happy}
-> DONE

=== starlight_totem_peach ===
The Peach Fairy Totem radiates cozy lantern warmth beside the eastern fern border. # speaker: Fae # expr: happy
{starlight_nexus_cleared: A soft peach glow ripples down toward the fairy ring in the southeast corner! # speaker: Fae # expr: happy}
-> DONE

=== starlight_blessing_well ===
{not (starlight_nexus_cleared or dream_stag_blessing or calmed("dream-stag")):
    A quiet ring of starlit dew shimmers beneath the four fairy totems, waiting for the glade's guardian to calm. # speaker: Fae # expr: worried
    -> DONE
}
Warm lavender and golden fairy light swirls gently above the sanctuary spring! # speaker: Fae # expr: happy # sound: chime-green # heal: full
The fairies' blessing restores the whole party's Life, Energy, and MP to full! # speaker: Fae # expr: happy # pose: party cheer
-> DONE

=== dream_stag_calm ===
~ starlight_nexus_cleared = true
{dream_stag_blessing: -> again}
~ dream_stag_blessing = true
The Dreamweaver Stag lowers its luminous antlers in a graceful bow as the last purple dream-scribbles fade into gold! # speaker: Fae # expr: happy # sound: chime-yellow # pose: party cheer
"Thank you, gentle travelers. Overflowing fizz from the Mystic Pond tangled the outer boughs in restless scribbles." # speaker: Dreamweaver Stag # expr: happy
"With the four fairy totems singing clear again, please receive the Sanctuary's blessing before you step beneath the Ancient Tree." # speaker: Dreamweaver Stag # expr: happy # sound: chime-green # heal: full
Warm starlight washes over Fae, Maddie, Sue, and Jordan, restoring everyone's Life, Energy, and MP to full! # speaker: Fae # expr: happy # pose: fae cheer
{sue_joined: Whoa, I feel completely refreshed! Look, the glowing bough archway to the northeast just opened wide! # speaker: Sue # expr: surprised # pose: sue cheer}
{jordan_joined: And the fairy ring in the southeast corner woke up too, so we can hop straight back to the Misty Path anytime! # speaker: Jordan # expr: happy # pose: jordan cheer}
"Whoever sits beneath the Ancient Tree needs a patient, listening heart. Go softly, friends." # speaker: Dreamweaver Stag # expr: happy
-> DONE
= again
The Dreamweaver Stag gazes serenely across the calm glade and touches Fae's lantern with a gentle spark of starlight. # speaker: Fae # expr: happy # sound: chime-green # heal: full
"May the Sanctuary's blessing keep your whole party rested and bright." # speaker: Dreamweaver Stag # expr: happy
-> DONE

=== starlight_arch_locked ===
Tangled purple dream-scribbles shimmer across the glowing northeast bough archway. # speaker: Fae # expr: worried
The guardian stag in the center of the glade needs our help calming down before this arch will part! # speaker: Fae # expr: determined
-> DONE

=== starlight_fairy_ring ===
{not starlight_nexus_cleared:
    A ring of pale starry clover sleeps quietly in the southeast corner. Once the Sanctuary Gate is calm, it will link straight back to the Misty Path! # speaker: Fae # expr: surprised
    -> DONE
}
The southeast fairy ring glows with a warm shortcut breeze straight back to the Misty Path! # speaker: Fae # expr: happy
+ [Step into the fairy ring to Misty Path]
    Whoosh! Pastel fireflies swirl gently around the party, carrying everyone right back to the Misty Path! # speaker: Fae # expr: happy # sound: chime-blue # travel: mist.root-return
    -> DONE
+ [Stay at Heartwood Sanctuary Gate]
    Let's stay right here a little longer. # speaker: Fae # expr: happy
    -> DONE
