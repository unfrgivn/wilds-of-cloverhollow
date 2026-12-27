// Town-life errand loops (zero-art; repeatable cozy multi-step quests).
// Strict spec §1.2: no Milo name, no hood/fizz/pond links before milo_revealed.
// Every knot is spoiler-safe pre-reveal; rewards use existing gift/trade-fish tags.

// ============================================================
// Plaza notice board (after its news) & Meadow Park Errand Post entry hubs
// ============================================================

=== town_errand_board ===
Town errands, pinned up fresh! Flora's sprout notes and Gus's yellow ribbons flutter in the breeze. # speaker: Notice board
+ {not errand_sprout_active} [Help with the Town Sprout relay]
    -> town_sprout
+ {errand_sprout_active and errand_sprout_playground} [Finish the Town Sprout relay]
    -> town_sprout
+ {errand_sprout_active and not errand_sprout_playground} [Check Town Sprout relay stops]
    -> town_sprout
+ {not errand_bulletin_active} [Take a Plaza Bulletin errand]
    -> plaza_bulletin
+ {errand_bulletin_active and errand_bulletin_park} [Return the Plaza Bulletin slip]
    -> plaza_bulletin
+ {errand_bulletin_active and not errand_bulletin_park} [Check Plaza Bulletin stop]
    -> plaza_bulletin
+ [Listen for the four-note morning hum]
    -> echo_sprout_song
+ [Step back]
    Plenty of sunny town errands pinned for later! # speaker: Fae # expr: happy
    -> DONE

=== park_errand_post ===
A cozy clover post by Meadow Park's walkway for town deliveries and picnic notes. # speaker: Notice board
+ {errand_sprout_cafe and not errand_sprout_park} [Share a Town Sprout at Meadow Park]
    -> town_sprout_park
+ {errand_bulletin_active and not errand_bulletin_park} [Deliver the Plaza Bulletin slip]
    -> plaza_bulletin_park
+ [Inspect the sunny ribbon by the meadow]
    -> echo_park_ribbon
+ [Step back]
    The meadow clover smells extra sweet today! # speaker: Fae # expr: happy
    -> DONE

// ============================================================
// Town Sprout Relay: repeatable 5-step loop across
// plaza (Flora) -> market (Pippin) -> cafe (Bea) -> park (Hazel)
// -> playground (sandbox) -> back to plaza (Flora).
// Rewards Coins, a Snack, and a Sunberry Seed (+ bonus treat on repeats).
// ============================================================

=== town_sprout ===
{not errand_sprout_active:
    "Town Sprout Relay! Pick up Pippin's parcel at the market, share sprouts at the cafe, park, and playground, then return here!" # speaker: Flora # expr: happy
    + [Take the Town Sprout relay]
        ~ errand_sprout_active = true
        First stop: Grocer Pippin at Cloverhollow Market! # speaker: Fae # expr: happy # sound: chime-green
        -> DONE
    + [Maybe later]
        "No hurry, dear! The sprouts will stay cozy and fresh." # speaker: Flora # expr: happy
        -> DONE
}

{errand_sprout_active and errand_sprout_playground:
    Flora claps her gardening gloves together. "Every corner of Cloverhollow has a sunny sprout now! What a wonderful relay, Fae!" # speaker: Flora # expr: happy
    + [Finish Town Sprout relay]
        "Here are twelve coins, a warm biscuit snack, and a Sunberry Seed packet for your own garden!" # speaker: Flora # expr: happy # gift: coins 12 # gift: snack 1 # gift: seed sunberry 1 # sound: chime-yellow
        ~ errand_sprout_active = false
        ~ errand_sprout_market = false
        ~ errand_sprout_cafe = false
        ~ errand_sprout_park = false
        ~ errand_sprout_playground = false
        ~ errand_sprout_completions = errand_sprout_completions + 1
        ~ errand_sprout_done_once = true
        {errand_sprout_completions >= 2:
            "And a bonus crisp Orchard Apple and six extra coins for Cloverhollow's star courier!" # speaker: Flora # expr: happy # gift: coins 6 # gift: treat orchard-apple 1
        }
        -> DONE
    + [Keep it for later]
        "Whenever you're ready to wrap up the relay, dear!" # speaker: Flora # expr: happy
        -> DONE
}

{errand_sprout_active and not errand_sprout_playground:
    {
    - not errand_sprout_market:
        "First stop: Grocer Pippin at Cloverhollow Market has the sunny sprout parcel waiting!" # speaker: Flora # expr: happy
    - errand_sprout_market and not errand_sprout_cafe:
        "Next stop: Chef Bea at Bon Appetit Cafe would love a fresh sprout for her sunny salad tray!" # speaker: Flora # expr: happy
    - errand_sprout_cafe and not errand_sprout_park:
        "Next stop: share a sprout with Grandma Hazel over in Meadow Park!" # speaker: Flora # expr: happy
    - else:
        "Last stop: tuck the final sunny sprout beside the Cloverhollow Playground sandbox, then come right back!" # speaker: Flora # expr: happy
    }
    -> DONE
}
-> DONE

=== town_sprout_market ===
{errand_sprout_active and not errand_sprout_market:
    "A fresh Town Sprout parcel for Flora's relay? Right here in the front crate, wrapped in damp moss!" # speaker: Grocer Pippin # expr: happy
    + [Pick up the sprout parcel]
        ~ errand_sprout_market = true
        Fae slips the sunny sprout parcel into her pouch. Onward to Chef Bea at Bon Appetit Cafe! # speaker: Fae # expr: happy # sound: chime-green
        -> DONE
    + [Not yet]
        "I'll keep the sprouts cool and misted right here for you, Fae!" # speaker: Grocer Pippin # expr: happy
        -> DONE
}
-> DONE

=== town_sprout_cafe ===
{errand_sprout_market and not errand_sprout_cafe:
    "Ooh, a Town Sprout delivery straight from Pippin's crate? My sunny salad tray is going to sparkle!" # speaker: Chef Bea # expr: happy
    + [Hand over a sprout]
        ~ errand_sprout_cafe = true
        Chef Bea tucks the crisp sprout into a ribboned bowl. Next stop: Grandma Hazel in Meadow Park! # speaker: Chef Bea # expr: happy # sound: chime-green
        -> DONE
    + [Keep it safe]
        "No rush, sweetie! My kitchen door is always open." # speaker: Chef Bea # expr: happy
        -> DONE
}
-> DONE

=== town_sprout_park ===
{errand_sprout_cafe and not errand_sprout_park:
    Grandma Hazel smiles warmly. "Is that one of Flora's sunny Town Sprouts for the Meadow Park flower border?" # speaker: Grandma Hazel # expr: happy
    + [Share the sprout with Grandma Hazel]
        ~ errand_sprout_park = true
        "Oh, how lovely! Now tuck that last sprout by the Playground sandbox and hurry back to Flora!" # speaker: Grandma Hazel # expr: happy # sound: chime-green
        -> DONE
    + [Not now]
        "Whenever you have a spare moment, dearie." # speaker: Grandma Hazel # expr: happy
        -> DONE
}
-> DONE

=== town_sprout_playground ===
{errand_sprout_park and not errand_sprout_playground:
    A sunny corner beside the Cloverhollow Playground sandbox is freshly pattered and ready for Flora's final relay sprout! # speaker: Fae # expr: happy
    + [Plant a sprout beside the sandbox]
        ~ errand_sprout_playground = true
        Fae tucks the sunny sprout neatly by the pink sand. Time to head back to Flora in Town Plaza! # speaker: Fae # expr: happy # sound: chime-green
        -> DONE
    + [Not now]
        Fae keeps the little sprout safe in her pouch for now. # speaker: Fae # expr: neutral
        -> DONE
}
A tidy patch of warm pink sand beside the swings. Plenty of room for a sunny Town Sprout if Flora starts a relay! # speaker: Fae # expr: happy
-> DONE

// ============================================================
// Plaza Bulletin Errand: repeatable short mail loop from Mailman Gus
// in Town Plaza -> Grandma Hazel in Meadow Park -> back to Gus.
// Rewards Coins, a Snack, and a Berry Swirl Cone.
// ============================================================

=== plaza_bulletin ===
{not errand_bulletin_active:
    Mailman Gus taps a crisp yellow ribbon slip. "Say, Fae! Could you carry today's sunny Plaza Bulletin over to Grandma Hazel in Meadow Park and bring back her RSVP?" # speaker: Mailman Gus # expr: happy
    + [Take the Plaza Bulletin errand]
        ~ errand_bulletin_active = true
        Fae clips the bulletin slip to her journal. Off to Grandma Hazel in Meadow Park! # speaker: Fae # expr: happy # sound: chime-green
        -> DONE
    + [Maybe later]
        "No trouble at all, junior carrier! My satchel stays right here." # speaker: Mailman Gus # expr: happy
        -> DONE
}

{errand_bulletin_active and errand_bulletin_park:
    "Grandma Hazel's cheerful RSVP slip, signed with a little clover doodle! Express delivery as always, Fae!" # speaker: Mailman Gus # expr: happy
    + [Return the bulletin slip]
        "Take eight shiny coins, a mail-route snack, and a sweet Berry Swirl Cone for your speedy boots!" # speaker: Mailman Gus # expr: happy # gift: coins 8 # gift: snack 1 # gift: treat berry-cone 1 # sound: chime-yellow
        ~ errand_bulletin_active = false
        ~ errand_bulletin_park = false
        ~ errand_bulletin_completions = errand_bulletin_completions + 1
        ~ errand_bulletin_done_once = true
        -> DONE
    + [Keep it for later]
        "I'll be right here on the cobblestones when you're ready to log it!" # speaker: Mailman Gus # expr: happy
        -> DONE
}

{errand_bulletin_active and not errand_bulletin_park:
    "Carry that sunny Plaza Bulletin over to Grandma Hazel in Meadow Park, then bring her RSVP slip right back here!" # speaker: Mailman Gus # expr: happy
    -> DONE
}
-> DONE

=== plaza_bulletin_park ===
{errand_bulletin_active and not errand_bulletin_park:
    "Why, is that Mailman Gus's sunny Plaza Bulletin for the neighborhood picnic? Let me jot a cheerful clover note right on the RSVP slip!" # speaker: Grandma Hazel # expr: happy
    + [Collect Grandma Hazel's RSVP slip]
        ~ errand_bulletin_park = true
        Grandma Hazel hands back the folded slip with a smile. Back to Mailman Gus in Town Plaza! # speaker: Fae # expr: happy # sound: chime-green
        -> DONE
    + [Not now]
        "I'll keep my pencil handy on the bench, dearie." # speaker: Grandma Hazel # expr: happy
        -> DONE
}
-> DONE

// ============================================================
// Coral Pier Catch-of-the-Tide: repeatable harbor fish orders.
// Trade caught Bubblegum Bay fish for bonus coins, Sea-Salt Taffy,
// and celebratory pier lines (plus a milestone bonus at 3+ orders).
// ============================================================

=== catch_of_the_tide ===
{not errand_fish_orders_started:
    ~ errand_fish_orders_started = true
    Coral Pier Board: "CATCH-OF-THE-TIDE ORDERS! Trade any fresh Bubblegum Bay catch for harbor coins and chewy Sea-Salt Taffy!" # speaker: Bay keeper # expr: happy # sound: chime-blue
}
{fishCount() >= 1:
    "Fresh sea air and a sparkling catch in your bucket! Ready to fill today's Catch-of-the-Tide order, Fae?" # speaker: Bay keeper # expr: happy
    + [Deliver a caught fish for the Catch-of-the-Tide order]
        "Ooh, what a gleaming bay catch! Ten harbor coins and a bag of chewy Sea-Salt Taffy, fresh off the pier!" # speaker: Bay keeper # expr: happy # trade-fish: coins 10 # gift: treat sea-salt-taffy 1 # sound: chime-yellow
        ~ errand_fish_orders = errand_fish_orders + 1
        ~ errand_fish_done_once = true
        {errand_fish_orders >= 3:
            "Three tide orders filled! The whole pier cheers for Cloverhollow's favorite angler! Here's a bonus snack and five extra coins!" # speaker: Bay keeper # expr: happy # gift: snack 1 # gift: coins 5
        }
        -> DONE
    + [Not now]
        "Your catch stays safe in your bucket; the Coral Pier board is always open!" # speaker: Bay keeper # expr: happy
        -> DONE
- else:
    "Cast a line off Bubblegum Bay's pier and catch a fish first, then bring it right back for a Catch-of-the-Tide order!" # speaker: Bay keeper # expr: happy
    -> DONE
}

// ============================================================
// Two new spoiler-safe foreshadowing echoes (§1.2 Milo-safe).
// Strictly zero Milo name, zero hood/fizz/pond link before milo_revealed.
// ============================================================

=== echo_sprout_song ===
~ echo_sprout_song_seen = true
Flora lowers her watering can and smiles. "Earlier this morning, a quiet classmate lingered by my marigolds humming a gentle four-note countdown tune." # speaker: Flora # expr: happy
"They left a tiny crayon star beside the watering spout and whispered, 'Save a sunny sprout for the relay,' before hurrying off toward the market lane." # speaker: Flora # expr: happy
A soft four-note melody and a shy crayon star... whoever stopped by really loves Cloverhollow's little traditions! # speaker: Fae # expr: surprised
-> DONE

=== echo_park_ribbon ===
~ echo_park_ribbon_seen = true
Grandma Hazel holds up a neat yellow ribbon looped around a jump rope. "A shy neighbor kid tied this sunny ribbon by the meadow border before breakfast." # speaker: Grandma Hazel # expr: happy
"Pinned inside was a tidy scrap of notebook paper saying, 'For tomorrow's playground relay, hope someone saves a turn for player two!'" # speaker: Grandma Hazel # expr: happy
Fae tucks the warm thought into her journal. Next time everyone gathers by the swings, we'll make sure nobody gets left out! # speaker: Fae # expr: happy
-> DONE
