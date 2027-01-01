=== bus_stop ===
{not (visited_bay or sue_joined) and not (visited_pass or rode_bus):
    The Star-Line bus connects Cloverhollow to faraway towns, once I've walked the trail there and found their bus stop! # speaker: Fae
    {bay_road_open: Maybe I should head down the east road past the plaza to find Bubblegum Bay first. # speaker: Fae}
    -> DONE
}
The bus is here! Where to? # speaker: Fae
+ {visited_pass or rode_bus} [Pinecone Pass!]
    ~ rode_bus = true
    Up we go! # speaker: Fae # travel: pass.bus
    -> DONE
+ {visited_bay or sue_joined} [Bubblegum Bay!]
    To the beach! # speaker: Fae # travel: bay.bus-stop
    -> DONE
+ [Not yet.]
    Not yet. I'll stay in Cloverhollow a little longer. # speaker: Fae
-> DONE

=== bay_bus_stop ===
The bus stops here on its way between the towns. Where to? # speaker: Fae
+ [Cloverhollow!]
    Home to town! # speaker: Fae # travel: plaza.bus-stop
    -> DONE
+ {visited_pass or rode_bus} [Pinecone Pass!]
    ~ rode_bus = true
    Up we go! # speaker: Fae # travel: pass.bus
    -> DONE
+ [Not yet.]
    Not yet. I want to stay at the beach a little longer. # speaker: Fae
-> DONE

=== pass_bus_stop ===
The bus is ready to roll. Where to? # speaker: Fae
+ [Cloverhollow!]
    Back to town! # speaker: Fae # travel: plaza.bus-stop
    -> DONE
+ {visited_bay or sue_joined} [Bubblegum Bay!]
    Down to the beach! # speaker: Fae # travel: bay.bus-stop
    -> DONE
+ [Not yet.]
    Not yet. I want to look around a little more. # speaker: Fae
     -> DONE

=== arrive_hills ===
~ visited_hills = true
-> DONE

=== arrive_bay ===
~ visited_bay = true
-> DONE

=== arrive_pass ===
~ visited_pass = true
-> DONE

=== lane_signpost ===
SUNBERRY LANE. West: Cloverhollow Town Square. East: Willowbrook Crossing & Bubblegum Bay. # speaker: Sign
-> DONE

=== lane_bench ===
A sunny wooden bench right beside the clover meadow. Perfect for catching my breath and listening to the bees! # speaker: Fae
-> DONE

=== lane_berries ===
Wild sunberries! They're warm from the afternoon sun and smell a little bit like strawberry jam. # speaker: Fae
-> DONE

=== crossing_signpost ===
WILLOWBROOK CROSSING. West: Sunberry Lane. East: Salt-Marsh Boardwalk to Bubblegum Bay. # speaker: Sign
-> DONE

=== crossing_bench ===
From this bench under the weeping willows, I can watch sparkles race under the wooden bridge. # speaker: Fae
-> DONE

=== boardwalk_signpost ===
SALT-MARSH BOARDWALK. Watch your step over the tide pools, and smell the sea breeze! East: Bubblegum Bay. # speaker: Sign
-> DONE

=== boardwalk_bench ===
Ooh, I can smell salt air and bubblegum-pink waves from here! Bubblegum Bay must be right around the bend. # speaker: Fae
-> DONE

=== pass_sign ===
PINECONE PASS. Trails, sledding, and the best cocoa in the mountains! # speaker: Sign
-> DONE

=== bay_cliff_path ===
The Cliffside Trail gate is shut. It won't open until everything's calm down here on the beach. # speaker: Fae
{
- not sue_joined:
    Before climbing up there, I should meet Sue out on the fishing dock! # speaker: Fae # expr: determined
- not calmed("bluebird"):
    That fizzy bluebird is still kicking sand all over the beach! Let's calm it down first. # speaker: Fae # expr: determined
- not calmed("lifeguard"):
    We haven't checked on Ms. Coral by the beach picnic yet! Let's make sure the whole beach is calm first. # speaker: Fae # expr: determined
- not treasure_found:
    {has_map: X marks the spot between the two palm trees by the big driftwood log! Let's dig up that beach treasure before climbing the cliffs.|Something shiny is bobbing in a bottle past the end of Sue's dock! Let's lasso it with Coach Ash's lasso and hunt down that beach treasure first.} # speaker: Fae # expr: determined
- not calmed("harbor-master"):
    A frantic brass tide bell is still clanging over in Whispering Kelp Cove! Let's head into Kelp Cove and help Captain Anchor calm down before climbing the cliffs. # speaker: Fae # expr: determined
- not island_shells_solved:
    Sue says we can row out to Starlight Island from the south pier! Let's solve the giant seashell chime there before climbing the cliffs. # speaker: Fae # expr: determined
- not calmed("glass-sculptor"):
    Wild sea-glass chimes are echoing beneath Starlight Island's coral arch! Let's explore Sunken Sea-Glass Grotto and calm Sculptor Marina before climbing the cliffs. # speaker: Fae # expr: determined
- else:
    That's a long walk, and I want to make sure Bubblegum Bay is all calm before heading up! # speaker: Fae
}
-> DONE

=== trail_pass_blocked ===
A grumpy Lookout Gull is swooping right across the mountain ridge ahead, squawking at every hiker! # speaker: Fae # expr: surprised
We'd better head over to the lookout and calm Lookout Gull down before climbing into Pinecone Pass! # speaker: Fae # expr: determined
-> DONE

=== hills_woods_closed ===
Dense, shadowy pines crowd the trail north into the Whispering Woods. # speaker: Fae # expr: worried
Without a glowing trail marker to follow, it's way too easy to get turned around in there. Maybe there's another way in from the mountains! # speaker: Fae # expr: determined
-> DONE

=== trail_signpost ===
CLIFFSIDE TRAIL. Up: Pinecone Pass. Down: Bubblegum Bay. # speaker: Sign
Over the bridge: the lookout! # speaker: Sign
-> DONE

=== pass_trail_sign ===
CLIFFSIDE TRAIL. Down the mountain to Bubblegum Bay. # speaker: Sign
-> DONE

=== lookout_bench ===
What a view! The sea sparkles all the way to the sky. # speaker: Fae
I can see Sue's dock way down there. It looks tiny! # speaker: Fae
-> DONE
