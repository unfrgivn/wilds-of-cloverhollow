# Townspeople, shops and errands

A • marks a line the owner has not reviewed. Made by `bun tools/wording/script.ts`; edit the game's files, not this one.

## Living npcs valley

### Npc flora (Town plaza)

- _If lanternOn:_
  - • **Flora:** Oh, my word! Shining that little lantern makes every petal in the plaza shimmer like starlight!
- _If hooded-kid is calm:_
  - • **Flora:** Look at these tulips now, Fae! Ever since you helped Milo feel right at home, every flowerbed in Cloverhollow is beaming!
- _If fountain-frog is calm and areaCalm:_
  - • **Flora:** Hello, dear! With the fountain sparkling clean again, the whole plaza smells like sweet clover and sunshine.
- _If not areaCalm:_
  - • **Flora:** Goodness me, Fae! A fizzy critter is bouncing right near my flower boxes! Mind your boots out there!
- _Otherwise:_
  - • **Flora:** Good morning, Fae! Pink bubbles from that fountain keep drifting straight into my marigolds.
- _If sue is along:_
  - • **Sue:** Your tulips always make the plaza feel brighter, Flora!
- _If jordan is along:_
  - • **Jordan:** Those marigolds look even healthier than the wildflowers up on Pinecone Pass.
- • **Choice:** Ask about her flowers
  - • **Flora:** I planted clover, daisies, and sweet marigolds along the plaza walk. Kind hearts make a town bloom faster than fertilizer!
  - _If stickers >= 5:_
    - • **Flora:** With <stickers> calm-down stickers in your book, you've been spreading kindness everywhere!
- • **Choice:** Ask if she saw anything unusual
  - _If hooded-kid is calm:_
    - • **Flora:** Just happy neighbors and calm critters now! Every trail feels peaceful again.
  - _Otherwise:_
    - • **Flora:** Early this morning, a kid in a purple hood zoomed past my planters carrying a fizzy soda bottle. Left a trail of pink bubbles!
- • **Choice:** Return her Brass Seed Locket _(if playground locket found and not playground locket returned)_
  - • **Flora:** Oh, my stars! My little Brass Seed Locket! Look, the tiny marigold engraving is still shining!
  - • **Flora:** I thought it was buried in the playground sand forever. You have the sharpest eyes and the kindest heart, Fae!
  - • **Flora:** Please take these shiny coins and a honey-clover biscuit from my garden apron, sweetheart! _(gift coins 12, gift snack 1)_
  - _If sue is along:_
    - • **Sue:** Now that's what I call buried treasure!
  - _If jordan is along:_
    - • **Jordan:** Nothing escapes Fae's trowel!
  - • **Fae:** I'm so glad it's safely back with you, Flora!
- • **Choice:** Ask about the playground behind our house _(if not playground locket found)_
  - • **Flora:** Oh, the Cloverhollow Playground behind your house! I was planting fresh marigolds beside the wooden sandbox earlier today...
  - • **Flora:** And wouldn't you know it, the clasp on my favorite Brass Seed Locket popped right open! It must have slipped straight into the warm sand.
  - • **Flora:** If you ever go digging in that sandbox, Fae, keep an eye out for a tiny brass locket with a marigold etched on the lid!
- _Garden gift:_
- _If ribbon-bunny is along:_
  - • **Flora:** Why, look at your darling Ribbon Bunny sniffing my garden basket! She has the softest nose!
- _Otherwise:_
  - • **Flora:** I heard your clubhouse strawberry patch ripened! Fellow gardeners always share the harvest!
- • **Flora:** Here, take two honey-clover garden snacks for your backpack, Fae! _(gift snack 2)_
- • **Fae:** Thank you so much, Flora!

### Npc sammy plaza (Town plaza)

- _If lanternOn:_
  - • **Sammy:** Whoa! Purple glow-light! That looks like a secret arcade power-up!
- _If not areaCalm:_
  - • **Sammy:** Whoa, Fae! There's a fizzy critter zooming around the plaza! Total boss battle energy!
- _If clubhouse claimed:_
  - • **Sammy:** Psst, Fae! The Cloverhollow Arcade lights just flickered back on! Someone inside sounded super fizzy though...
- _Otherwise:_
  - • **Sammy:** Heya, Fae! I've got a pocket full of shiny coins waiting for the arcade doors to open up!
- _If sue is along:_
  - • **Sue:** Save us a turn on Skee-Ball once Mr. Pip opens up, Sammy!
- • **Choice:** Ask about the arcade games
  - • **Sammy:** Boop-a-Mole, Skee-Ball, Comet Cruise, AND the claw machine! I'm totally winning a plushie today!
  - _If stickers >= 3:_
    - • **Sammy:** You've got <stickers> stickers already? You've got serious gamer reflexes, Fae!
- • **Choice:** Ask about the purple fizz
  - _If hooded-kid is calm:_
    - • **Sammy:** Wild that Milo could zip around so fast with that pond fizz! Glad he's hanging out with everyone again!
  - _Otherwise:_
    - • **Sammy:** I saw a kid in a purple hood peek right through the arcade window earlier, grinning like they had a cheat code!

### Npc sammy arcade (Cloverhollow Arcade)

- _If lanternOn:_
  - • **Sammy:** Whoa, purple lantern light in the arcade! This place looks twice as awesome!
- _If won("star-racer-keychain"):_
  - • **Sammy:** NO WAY! You snagged the Star Racer Keychain from the ticket counter?! Legend status, Fae!
- _If tickets >= 10:_
  - • **Sammy:** Whoa, you've already racked up <tickets> arcade tickets! Check out the counter before the good stuff goes!
- _Otherwise:_
  - • **Sammy:** YES! The arcade is back open, and Mr. Pip is totally chilled out again! Thanks a million, Fae!
- _If sue is along:_
  - • **Sue:** First one to hit the top corner ring on Skee-Ball buys the cinnamon buns!
- _If jordan is along:_
  - • **Jordan:** I'm aiming straight for Comet Cruise. Let's see how many stars we can catch!
- • **Choice:** Ask for a high-score tip
  - • **Sammy:** On Skee-Ball, watch the aim arrow bounce cleanly off the edges. And on Boop-a-Mole, each mole gets a little quicker!
- • **Choice:** Compare favorite machines
  - • **Sammy:** I love Comet Cruise, even when the rocks wobble past! [if level >= 4: At level <level>, your timing must be unstoppable! / otherwise: Keep practicing and you'll rule the scoreboard!]
- _Arcade coins:_
- • **Sammy:** Hey, you saved the whole arcade for all of us! Take ten arcade coins from my spare token pouch! _(gift coins 10)_
- • **Fae:** Awesome! Thanks, Sammy!

### Npc pippa (Meadow Park)

- _If lanternOn:_
  - • **Pippa:** Ooh! Your blacklight lantern makes the park clover twinkle like tiny fireflies!
- _If not areaCalm:_
  - • **Pippa:** Eep! Look out, Fae! The park critters got super bouncy from that purple fizz!
- _If club open:_
  - • **Pippa:** Whoa, you actually figured out the tree house password?! You're the coolest detective in Meadow Park!
- _Otherwise:_
  - • **Pippa:** Hi, Fae! Welcome to Meadow Park! I know every hiding spot, tree branch, and giggling critter in this meadow!
- _If pond-pup is along:_
  - • **Pippa:** AWW! Pond Pup is trotting right beside you! Look at that happy tail wag!
- _If maddie is along:_
  - • **Pippa:** Maddie looks extra fluffy in the park breeze today!
- _If treats > 0:_
  - • **Pippa:** Ooh, you're carrying specialty treats! Park critters go bananas for their favorite flavor!
- • **Choice:** Try Pippa's Park Critter Riddle
- • **Choice:** Ask what she spotted in the park
  - _If hooded-kid is calm:_
    - • **Pippa:** Everything in Meadow Park is calm and cozy now! Even the pond ripples sound like a lullaby.
  - _Otherwise:_
    - • **Pippa:** Earlier a kid in a purple hood scrambled right past the picnic blanket whispering some silly password to the tree house!
- _Riddle:_
- • **Pippa:** Okay, ready? Which Meadow Park critter loves splashing by the water and once chased a fuzzy tennis ball?
- • **Choice:** The Pond Pup!
  - • **Pippa:** DING DING DING! You nailed it, Fae! Pond Pup is the splashiest friend in the whole park!
  - • **Pippa:** You're a certified park critter pro!
- • **Choice:** A flying marshmallow?
  - • **Pippa:** Hee hee! If there's a flying marshmallow in Meadow Park, I want to meet it too! Try again anytime!
- _Riddle prize:_
- • **Pippa:** For acing my Meadow Park riddle, here's a crunchy park snack and five shiny coins! _(gift snack 1, gift coins 5)_
- • **Fae:** Yay, thanks Pippa!

### Npc leo hall (East Hall)

- _If lanternOn:_
  - • **Leo:** Whoa! An ultraviolet blacklight beam! You could spot invisible ink all down East Hall with that!
- _If art open:_
  - • **Leo:** Ms. Rowan's Art Room is back open! I logged every purple paint swirl in my notebook before it cleared.
- _If art teacher out:_
  - • **Leo:** Careful down the east end of the hall, Fae! Ms. Rowan got hit with purple fizz and is painting mid-air loops!
- _Otherwise:_
  - • **Leo:** Hey, Fae! I'm keeping a scientific log of every fizzy happening at Cloverhollow School!
- _If jordan is along:_
  - • **Jordan:** Smart thinking taking notes, Leo. Good field logs always solve a trail mystery!
- • **Choice:** Share your sticker count
  - • **Leo:** Let's see... <stickers> stickers recorded so far, and explorer level <level>!
  - • **Leo:** [if stickers < 6: Bring me at least six critter stickers and I'll award you a Junior Field-Research Grant! / otherwise: That's extraordinary field data, Fae!]
- • **Choice:** Ask about East Hall clues
  - _If hooded-kid is calm:_
    - • **Leo:** Now that Milo explained the Mystic Pond wish, every single fizz spike in my chart fits together!
  - _Otherwise:_
    - • **Leo:** Someone in a purple hood sprinted past these lockers way faster than normal jogging speed. Definitely fizz-powered!
- _Grant:_
- • **Leo:** Wait a second! You've already gathered <stickers> critter stickers?! That qualifies for my official Junior Field-Research Grant!
- • **Leo:** Here are fifteen shiny coins to fund your continuing valley fieldwork! _(gift coins 15)_
- • **Fae:** Whoa, thanks Professor Leo!

### Npc leo field (Playing Field)

- _If lanternOn:_
  - • **Leo:** Testing your blacklight out in the sunshine? Clever! Hidden markers still react under UV light!
- _If not areaCalm:_
  - • **Leo:** Heads up, Fae! That oak squirrel by the creek is tossing acorns at warp speed!
- _If stash found:_
  - • **Leo:** You found the hidden stash behind the stump?! Purple markers and a Star Racer token, huge breakthrough!
- _If bridge down:_
  - • **Leo:** Lowering the old footbridge with a lasso was pure engineering brilliance, Fae!
- _Otherwise:_
  - • **Leo:** Recess! Best time to map the playing field and check why the creek squirrel got so jumpy!
- _If acorn-squirrel is along:_
  - • **Leo:** An actual Acorn Squirrel on your team?! Hold on, let me sketch its climbing posture!
- • **Choice:** Ask about the playing field
  - • **Leo:** The old oak branch stretches right over the creek, and there's a wooden lever across on the far bank.
- • **Choice:** Check your explorer stats
  - • **Leo:** Explorer level <level>, <stickers> stickers logged, and <gem count> Star Gems charted! Top-notch work, Fae!
- _Grant:_
- • **Leo:** Hold everything! <stickers> critter stickers in your field album?! You earned my Junior Field-Research Grant!
- • **Leo:** Take fifteen shiny coins for your explorer supply kit! _(gift coins 15)_
- • **Fae:** Awesome, thanks Leo!

### Npc maya field (Playing Field)

- _If lanternOn:_
  - • **Maya:** Ooh! Your lantern casts the dreamiest lavender glow across the grass!
- _If not areaCalm:_
  - • **Maya:** Whoa, watch your sketchbook! That fizzy squirrel by the oak is flinging acorns everywhere!
- _If saw hood:_
  - • **Maya:** Did you see that kid in a purple hood bolt past hopscotch? They dropped purple chalk sparks all over my shoes!
- _Otherwise:_
  - • **Maya:** Hey, Fae! Since the Art Room door is locked right now, I'm sketching clouds out here during recess!
- _If ribbon-bunny is along:_
  - • **Maya:** Eek, a Ribbon Bunny! Her pink bow matches my watercolor palette!
- • **Choice:** Ask about the missing purple markers
  - • **Maya:** Every single purple marker in the Art Room vanished overnight! Somebody must be on the world's biggest doodle spree.
- • **Choice:** Ask what she's drawing
  - • **Maya:** A giant rainbow mural of Cloverhollow School, with extra sparkles around the oak tree!

### Npc maya art (Art Room)

- _If lanternOn:_
  - • **Maya:** Ooh, blacklight glow in the Art Room! All the neon paint tubes are lighting up like magic!
- _If hooded-kid is calm:_
  - • **Maya:** Milo told us he wants to help repaint the hallway banner together! Having all our classmates back feels wonderful!
- _Otherwise:_
  - • **Maya:** Hooray! Ms. Rowan is feeling calm again, and the Art Room is finally open! Thank you, Fae!
- _If sue is along:_
  - • **Sue:** Your ocean paintings on the wall look just like Bubblegum Bay at sunset, Maya!
- _If jordan is along:_
  - • **Jordan:** Next time you paint Pinecone Pass, add a couple of happy snow hamsters!
- _If npc wren.sketch complete:_
  - • **Maya:** Did you see Wren's finished Field Compendium?! That crystal rubbing and pressed clover inspired my whole new gallery series!
- • **Choice:** Look at her easel
  - • **Maya:** I'm painting all the calm critters you've helped! [if stickers >= 8: With <stickers> stickers in your album, I'm going to need a bigger canvas! / otherwise: Tell me every new critter you meet!]
- • **Choice:** Ask about Ms. Rowan's paints
  - • **Maya:** Ms. Rowan mixed a fresh batch of lavender paint: zero fizz, maximum sparkle!
- _Art snack:_
- • **Maya:** Before you head back out, take one of my lucky studio snacks! Artists and explorers both need fuel! _(gift snack 1)_
- • **Fae:** Thanks, Maya!

### Npc sal (Bubblegum Bay)

- _If lanternOn:_
  - • **Captain Sal:** Shiver me compass! That glowing purple lantern shines brighter than the harbor lighthouse!
- _If not areaCalm:_
  - • **Captain Sal:** Steady on deck, young skipper! There's a fizzy critter kicking up sand along the cove!
- _If lifeguard is calm:_
  - • **Captain Sal:** Ahoy, Fae! With Ms. Coral back in good spirits and the beach calm, Bubblegum Bay is pure smooth sailing!
- _Otherwise:_
  - • **Captain Sal:** Ahoy there, Fae! Welcome to Bubblegum Bay, where the sand stays warm and the tide brings shiny surprises!
- _If sue is along:_
  - • **Captain Sal:** Ahoy, Sue! Still the sharpest fisher on the pier, I see!
  - • **Sue:** You bet, Captain Sal! Saving the biggest waves for Fae's crew!
- _If pond-pup is along:_
  - • **Captain Sal:** Ha! A seafaring Pond Pup! Bet that little matey could fetch treasure right out of the tide pools!
- • **Choice:** Ask for a Bubblegum Bay sea tale
  - _If treasure found:_
    - • **Captain Sal:** Blimey, you actually dug up the old pirate treasure between the palms! That tale's true after all!
  - _Otherwise:_
    - • **Captain Sal:** Legend says an old sea captain corked a treasure map in a glass bottle and tossed it off the eastern dock!
- • **Choice:** Talk about Star Gems and tides
  - _If gem count > 0:_
    - • **Captain Sal:** You've already charted <gem count> Star Gems?! Even the deep tide pools glint with hidden gems if a good swimmer looks!
  - _Otherwise:_
    - • **Captain Sal:** Keep your eyes peeled along the rocky surf. Shimmering treasures love hiding where the sea foam sparkles!
- • **Choice:** Deliver Gus's Seashell Postcard! _(if npc gus.gave postcard and not gave mountain letter)_
- _Harbor snack:_
- • **Captain Sal:** Every brave harbor explorer deserves rations for the voyage! Take two salty-sweet sea-breeze snacks, Fae! _(gift snack 2)_
- • **Fae:** Aye-aye, Captain Sal! Thank you!
- _Gave mountain letter:_
- • **Captain Sal:** Well blow me down! Mailman Gus's Seashell Postcard sailed straight to the pier! Take eight shiny harbor coins for your swift feet, Fae! _(gift coins 8)_
- • **Captain Sal:** While you're charting the high roads, would you carry this Mountain Reply Letter up to Mina in Pinecone Pass?
- • **Fae:** You bet, Captain Sal! I'll deliver it straight to Mina!

### Npc nora (Bubblegum Bay)

- _If lanternOn:_
  - • **Nora:** Whoa! Your lantern makes all the wet seashells along the shore glow neon!
- _If not areaCalm:_
  - • **Nora:** Hey! Keep those fizzy critters away from my shell collection! They almost flattened my tower!
- _If crab is calm:_
  - • **Nora:** The little south-beach crabs stopped pinching and started tapping funny rhythms on the shells! So cute!
- _Otherwise:_
  - • **Nora:** Hi, Fae! I'm hunting for the rarest pink spiral shells in all of Bubblegum Bay!
- _If pond-pup is along:_
  - • **Nora:** Ooh, Pond Pup! Wanna help me sniff out shiny shells near the surf?
- _If sue is along:_
  - • **Sue:** Save me a lucky pink shell for my tackle box, Nora!
- • **Choice:** Ask about her shell collection
  - • **Nora:** I've got scalloped shells, star-striped shells, and a tiny pearl button! [if treasure found: Still nothing beats your real pirate treasure though! / otherwise: One day I'll find pirate treasure too!]
- • **Choice:** Ask if she saw the hooded kid
  - _If hooded-kid is calm:_
    - • **Nora:** Hard to believe Milo zoomed all the way from town to the beach and back! Glad everything's chill now!
  - _Otherwise:_
    - • **Nora:** Someone in a purple hood sprinted right past the palm trees leaving fizzy purple footprints that popped in the surf!

### Npc lark (Cliffside Trail)

- _If lanternOn:_
  - • **Hiker Lark:** Aha! Carrying a trusty lantern on the cliffside ridge! Textbook backcountry preparedness, Fae!
- _If not areaCalm:_
  - • **Hiker Lark:** Easy on the gravel, Fae! Fizzy critters have been hopping right across the Cliffside Trail!
- _If gull is calm:_
  - • **Hiker Lark:** Listen to that ridge breeze now! Ever since you calmed the lookout gull, the cliffside songbirds came right back!
- _Otherwise:_
  - • **Hiker Lark:** Well hello, fellow trailblazer! Nothing beats birdwatching along the ridge between Bubblegum Bay and Pinecone Pass!
- _If jordan is along:_
  - • **Hiker Lark:** Jordan! Still hiking these switchbacks faster than the mountain squirrels?
  - • **Jordan:** Only because I know where all the best lookout snacks are, Lark!
- _If ribbon-bunny is along:_
  - • **Hiker Lark:** Oh, a Ribbon Bunny! Look how nimbly she spots tiny clover burrows tucked beneath the cliff boulders!
- _If shared snack:_
  - • **Hiker Lark:** Still grateful for that trail snack you shared, Fae! Best hiking fuel on the ridge!
- • **Choice:** Ask about wildlife on the trail
  - • **Hiker Lark:** Bunnies and squirrels dart across the clover bends, and there's a grand ocean view out east by the lookout bench!
  - _If gem count > 0:_
    - • **Hiker Lark:** And with <gem count> Star Gems found already, you've got true naturalist eyes!
- • **Choice:** Ask where the trail leads
  - • **Hiker Lark:** South winds down to warm Bubblegum Bay, and northwest climbs straight into the snowy pines of Pinecone Pass!
- • **Choice:** Share a cozy snack! _(if snacks > 0 and not shared snack)_
- _Gull reward:_
- • **Hiker Lark:** You calmed the lookout gull and brought peace back to my favorite birdwatching bench!
- • **Hiker Lark:** Please take fifteen shiny coins from my trail-spotter pouch! You earned every single one, Fae! _(gift coins 15)_
- • **Fae:** Thanks so much, Hiker Lark!
- _Shared snack:_
- • **Fae:** Here, Hiker Lark! I brought a trail snack to share! _(feed snack 1)_
- • **Hiker Lark:** Well now, that's proper trail fellowship, Fae! Crispy, sweet, and just what a ridge walker needs!
- • **Hiker Lark:** Here are eight shiny trail coins from my field pouch to say thank you! _(gift coins 8)_

### Npc mina (Pinecone Pass)

- _If lanternOn:_
  - • **Mina:** Oh, how magical! Your blacklight beam turns the fresh snow on Pinecone Pass into sparkling stardust!
- _If not areaCalm:_
  - • **Mina:** Oh my mittens! A fizzy mountain critter is darting through the drifts nearby! Stay warm and careful, Fae!
- _If lodge open:_
  - • **Mina:** What a joy seeing smoke curl from Mrs. Flurry's chimney again! The whole snowy pass feels ten degrees warmer!
- _Otherwise:_
  - • **Mina:** Welcome up to Pinecone Pass, dear! Nothing wakes you up like crisp mountain pine air and sweet cocoa!
- _If jordan is along:_
  - • **Mina:** Jordan, sweetheart, don't forget to zip up your jacket on the high ridge!
  - • **Jordan:** Already zipped, Mina! And Fae's got snacks for the whole crew!
- • **Choice:** Ask about Pinecone Pass sights
  - _If scarf returned:_
    - • **Mina:** The cocoa stand's smiling ear to ear ever since you lassoed that red scarf right off the ski lift!
  - _Otherwise:_
    - • **Mina:** Between the cocoa stand, the ski lift, and the snowy northern archways, this mountain is full of cozy secrets!
  - _If penguin is calm:_
    - • **Mina:** Even the belly-sliding penguin on the north slope is waddling happily now!
- • **Choice:** Ask about the purple fizz up here
  - _If hooded-kid is calm:_
    - • **Mina:** I'm so glad Milo's wish turned out peacefully in the end. Everybody needs good friends to cheer them on!
  - _Otherwise:_
    - • **Mina:** A kid in a purple hood raced past the ski lift earlier, leaving glowing prints in the snow!
- • **Choice:** Deliver Captain Sal's Mountain Letter! _(if npc sal.gave mountain letter and not received letter)_
- _Received letter:_
- • **Mina:** Oh, goodness! A Mountain Reply Letter all the way from Captain Sal down at Bubblegum Bay!
- • **Mina:** Thank you from the bottom of my cocoa mug, Fae! Take twenty coins and two cozy mountain snacks for your pack! _(gift coins 20, gift snack 2)_
- • **Mina:** Do let Mailman Gus know his cross-valley letter arrived safe and sound!
- • **Fae:** I will, Mina! Thank you so much!

### Npc otis (Mountain Lodge)

- _If lanternOn:_
  - • **Otis:** Hoho! Bringing a glowing blacklight right beside the hearth? Makes the lodge beams look like a starry night!
- _If hooded-kid is calm:_
  - • **Otis:** The whole mountain feels restful tonight, Fae. Stories travel fast, and everyone thanks you for bringing peace back to Cloverhollow!
- _Otherwise:_
  - • **Otis:** Come on in from the snow, Fae! Pull up a chair by Mrs. Flurry's fireplace and thaw out your boots!
- _If maddie is along:_
  - • **Otis:** Look at Maddie eyeing the warm rug! Smart cat knows the coziest square foot in the lodge!
- _If jordan is along:_
  - • **Otis:** Still exploring every hidden trail past the lodge, Jordan?
  - • **Jordan:** Every single one, Otis, especially with Fae leading the way!
- _If shared snack:_
  - • **Otis:** That snack you shared tasted better than hearth-roasted marshmallows, Fae!
- • **Choice:** Ask for a fireside story
  - • **Otis:** Years ago, travelers up at Pinecone Pass heard chimes singing from the northern cliffs, right where Crystal Cavern hides!
  - _If bat is calm:_
    - • **Otis:** And I hear you already ventured inside and calmed the cavern critters! What a tale!
- • **Choice:** Warm up by the hearth
  - • **Otis:** Nothing beats crackling pine logs and floating marshmallows. At explorer level <level> with <stickers> stickers, you've earned a cozy pause!
- • **Choice:** Share a cozy snack! _(if snacks > 0 and not shared snack)_
- _Shared snack:_
- • **Fae:** Here you go, Otis! Have a cozy snack by the fire! _(feed snack 1)_
- • **Otis:** Hoho, well isn't that the warmest kindness in Pinecone Pass! Goes down mighty fine beside the hearth!
- • **Otis:** Take eight shiny lodge coins for your explorer pouch, Fae! _(gift coins 8)_

### Npc pebble (Crystal Cavern)

- _If lanternOn:_
  - • **Professor Pebble:** AHA! Magnificent! Your blacklight beam makes the cavern's quartz veins fluoresce in vivid violet!
- _If not areaCalm:_
  - • **Professor Pebble:** Careful with your footing, young explorer! Fizzy vibrations are making the cave critters bounce off the stalagmites!
- _If cavern bridge lit:_
  - • **Professor Pebble:** Extraordinary! Illuminating that ancient fairy mural raised crystal stepping stones right across the turquoise stream!
- _Otherwise:_
  - • **Professor Pebble:** Greetings, fellow scholar! Welcome to Crystal Cavern, Cloverhollow's most resonant subterranean marvel!
- _If pond-pup is along:_
  - • **Professor Pebble:** Wait, a swimming Pond Pup?! That turquoise spring across the stream might hide sunken treasures just for him!
- • **Choice:** Ask about the cavern's crystals
  - _If cavern chime rung:_
    - • **Professor Pebble:** When you lassoed that high golden star chime, every crystal pillar in the grotto sang in harmony!
  - _Otherwise:_
    - • **Professor Pebble:** Notice the golden star chime hanging high in the northeast arch, and those carved fairy swirls along the northern tablet!
- • **Choice:** Talk about Star Gems
  - _If gem count >= 5:_
    - • **Professor Pebble:** Astonishing! <gem count> Star Gems catalogued already! You rival the great mineralogists of Cloverhollow!
  - _Otherwise:_
    - • **Professor Pebble:** Legend tells of seven Star Gems scattered across the valley, and one sleeps in a prism pocket right inside this cavern!
- • **Choice:** Ask for a crystal rubbing for Wren _(if npc wren.started sketch and not gave rubbing)_
- _Bridge reward:_
- • **Professor Pebble:** Solving the glowing mural and lighting the crystal bridge is a landmark discovery!
- • **Professor Pebble:** Please accept this twenty-coin geology prize from my expedition satchel! _(gift coins 20)_
- • **Fae:** Whoa! Thank you, Professor Pebble!
- _Gave rubbing:_
- • **Professor Pebble:** Aha! For young Wren's Cloverhollow Field Compendium! I made a crisp violet charcoal rubbing of our finest singing quartz pillar!
- • **Professor Pebble:** Carry it safely back to Whispering Woods, Fae!
- • **Fae:** Got it, Professor Pebble! Wren is going to love this!

### Npc moss (The Whispering Woods)

- _If lanternOn:_
  - • **Ranger Moss:** Good eye, Fae. That blacklight lantern reveals woodland trails invisible to hurried feet!
- _If not areaCalm:_
  - • **Ranger Moss:** Tread lightly through the ferns, Fae. A fizzy woodland critter is stirring up the clearing!
- _If hooded-kid is calm:_
  - • **Ranger Moss:** The Whispering Woods are truly whispering again: gentle wind, soft owls, and not a speck of purple fizz left!
- _If moon-owl is calm:_
  - • **Ranger Moss:** I heard Starry Owl's peaceful hoot from the southeast clearing! You have the quietest footsteps in the whole forest, Fae.
- _If clubhouse claimed:_
  - • **Ranger Moss:** Your team fixed up that old treehouse clubhouse nicely! Every great forest needs caring stewards.
- _Otherwise:_
  - • **Ranger Moss:** Welcome beneath the pines, Fae. Walk softly in the Whispering Woods and the trees will show you their secrets.
- _If acorn-squirrel is along:_
  - • **Ranger Moss:** Ah, an Acorn Squirrel riding along! Nobody knows the high oak hollows better than that nimble climber.
- _If jordan is along:_
  - • **Ranger Moss:** Good to see you back under the big oaks, Jordan!
  - • **Jordan:** Wouldn't miss it, Ranger Moss! Fae spotted the secret trail herself!
- • **Choice:** Ask about the Whispering Woods
  - • **Ranger Moss:** The big west oak hides a rattling knothole high in its bark, and the southern path opens out onto sunny Clover Hills.
- • **Choice:** Ask about the woodland critters
  - _If owl is calm:_
    - • **Ranger Moss:** The sleepy owls are gliding quietly overhead again. Gentle songs always carry farthest under the canopy.
  - _Otherwise:_
    - • **Ranger Moss:** Owls and raccoons roam this clearing. Step kindly, watch their moods, and your song will settle them right down!

### Npc sunny (Clover Hills)

- _If lanternOn:_
  - • **Sunny:** Whoa! A glowing firefly lantern in the middle of Clover Hills! Even the clover leaves sparkle!
- _If not areaCalm:_
  - • **Sunny:** Whoa, watch out! Fluffy fizz-critters are bouncing like popcorn down the hillside!
- _If taco-chef is calm:_
  - • **Sunny:** Chef Mateo's salsa is back to normal, and the whole hillside smells like warm crispy tacos! Best day ever!
- _If lamb is calm:_
  - • **Sunny:** All the clover lambs are grazing happily again! Thank you for calming them down, Fae!
- _Otherwise:_
  - • **Sunny:** Hi, Fae! Welcome up to Clover Hills: best breeze, softest grass, and fluffiest sheep in the whole valley!
- _If ribbon-bunny is along:_
  - • **Sunny:** Aww, Ribbon Bunny! Look how excited she gets near the clover-fringed burrows by the meadow boulders!
- _If sue is along:_
  - • **Sue:** You can almost see Bubblegum Bay sparkling from up on this ridge, Sunny!
- _If treats > 0:_
  - • **Sunny:** Ooh, you brought specialty treats up the hills! The lambs and hedgehogs LOVE snack time!
- • **Choice:** Ask about Clover Hills trails
  - • **Sunny:** West drops right back into Meadow Park, and north winds up into the shady pines of Whispering Woods!
  - _If gem count > 0:_
    - • **Sunny:** With <gem count> Star Gems in your pocket, check every cozy burrow between the boulders!
- • **Choice:** Ask about the valley view
  - • **Sunny:** From up here you can watch the whole valley breathe. [if hooded-kid is calm: Even the Enchanted Forest glow looks extra warm today! / otherwise: Whenever things get fizzy, a sunny hillside breeze helps!]
- • **Choice:** Ask for a pressed clover for Wren _(if npc wren.started sketch and not gave clover)_
- _Gave clover:_
- • **Sunny:** Ooh, for Wren's nature sketchbook?! Here's my luckiest four-leaf clover, pressed crisp between two buttercup petals!
- • **Sunny:** Tell Wren the clover lambs say hi!
- • **Fae:** Will do, Sunny! Thanks a bunch!

### Barnaby star chart prompt

- • **Choice:** Ask about his old Star Chart _(if not star chart quest)_
- • **Choice:** Check Star Chart progress (<star chart count>/3) _(if star chart quest)_
- • **Choice:** Enjoy your chamomile tea!
  - • **Grandpa Barnaby:** Always a pleasure, young Fae. Keep your lantern bright!

### Barnaby star chart

- _Start:_
- • **Grandpa Barnaby:** Aha! Is that a genuine blacklight hiking lantern clipped to your pack, Fae?!
- • **Grandpa Barnaby:** Years ago, our Cloverhollow Stargazers painted three secret star-chart constellations in invisible glow-ink across the valley.
- • **Grandpa Barnaby:** One sleeps on Cloverhollow Plaza's southeast cobblestones, one hides by Bubblegum Bay's southern sand, and one shines on Pinecone Pass's northern snowy ridge!
- • **Grandpa Barnaby:** Switch on your blacklight lantern to trace all three markings, and we can restore my observatory map!
- • **Fae:** Count on me, Grandpa Barnaby! I'll light up every single constellation!
- _Progress:_
- • **Grandpa Barnaby:** Let's see how our observatory map is coming along: <star chart count> of 3 invisible star-chart markings copied so far!
- _If not star chart plaza:_
  - • **Grandpa Barnaby:** Shine your blacklight lantern over the southeast garden cobblestones in Cloverhollow Plaza for the Clover Dipper!
- _If not star chart bay:_
  - • **Grandpa Barnaby:** Check the southwest sandy shore of Bubblegum Bay under blacklight for the Starfish Compass constellation!
- _If not star chart pass:_
  - • **Grandpa Barnaby:** Look along the northern snowy ridge of Pinecone Pass near the cavern trail under blacklight for the Alpine Crown!
- • **Fae:** I'll keep my blacklight lantern ready, Grandpa Barnaby!
- _Complete:_
- • **Grandpa Barnaby:** Well bless my spectacles! All three lost star-chart constellations, copied straight into your watercolor journal!
- • **Grandpa Barnaby:** The Clover Dipper, the Starfish Compass, and the Alpine Crown! Look how they link the whole valley together!
- _If jordan is along:_
  - • **Jordan:** Whoa, those northern ridge stars line up right with the Alpine Summit trail!
- _If sue is along:_
  - • **Sue:** And the Starfish Compass points straight out toward Starlight Island!
- • **Grandpa Barnaby:** My observatory map is whole again, Fae! Please take twenty-five stargazer coins and two warm bakery snacks! _(gift coins 25, gift snack 2)_
- • **Fae:** Thank you so much, Grandpa Barnaby! Best treasure map in the sky!

### Star chart plaza glow (Town plaza)

- • **Fae:** Under Jordan's blacklight lantern, a delicate violet constellation blooms right across the plaza cobblestones!
- • **Glow Note:** "STAR CHART I: THE CLOVER DIPPER. Four bright stars pointing east from Cloverhollow Plaza toward the sea."
- • **Fae:** Fae carefully copies the Clover Dipper into her journal! (<star chart count> of 3 Star Chart markings found!)
- _If star chart count >= 3:_
  - • **Fae:** That's all three Star Chart constellations! Time to show Grandpa Barnaby at Bon Appetit Cafe!
- _Otherwise:_
  - _If not star chart quest:_
    - • **Fae:** Grandpa Barnaby at Bon Appetit Cafe would LOVE to see this old star-chart ink!
- _After:_
- • **Fae:** The violet Clover Dipper constellation shimmers softly on the plaza stones beneath the blacklight glow.

### Star chart bay glow (Bubblegum Bay)

- • **Fae:** A swirling violet star-map gleams across the smooth beach pebbles in the blacklight beam!
- • **Glow Note:** "STAR CHART II: THE STARFISH COMPASS. Five coastal stars guiding sailors over Bubblegum Bay's pink tide."
- • **Fae:** Fae traces the Starfish Compass neatly onto her map page! (<star chart count> of 3 Star Chart markings found!)
- _If star chart count >= 3:_
  - • **Fae:** That's all three Star Chart constellations! Let's bring them straight to Grandpa Barnaby at Bon Appetit Cafe!
- _Otherwise:_
  - _If not star chart quest:_
    - • **Fae:** Bet Grandpa Barnaby at Bon Appetit Cafe knows the story behind these hidden star charts!
- _After:_
- • **Fae:** The glowing Starfish Compass constellation sparkles gently along the sandy cove shore.

### Star chart pass glow (Pinecone Pass)

- • **Fae:** High on the snowy northern ridge, violet star-lines flare bright across a frosted boulder under Fae's lantern!
- • **Glow Note:** "STAR CHART III: THE ALPINE CROWN. Seven pine-peak stars crowning Pinecone Pass above the mountain clouds."
- • **Fae:** Fae sketches the Alpine Crown beside her trail notes! (<star chart count> of 3 Star Chart markings found!)
- _If star chart count >= 3:_
  - • **Fae:** All three Star Chart constellations copied! Grandpa Barnaby at Bon Appetit Cafe is going to be thrilled!
- _Otherwise:_
  - _If not star chart quest:_
    - • **Fae:** Grandpa Barnaby at Bon Appetit Cafe loves old valley sky maps, let's show him!
- _After:_
- • **Fae:** The violet Alpine Crown star-chart shimmers quietly across the northern snow ridge.

### Rosie kite chain prompt

- • **Choice:** Ask about her runaway kite ribbons _(if not kite chain quest)_
- • **Choice:** Check runaway kite ribbons (<kite tail count>/4) _(if kite chain quest)_
- • **Choice:** See you soon, Rosie!
  - • **Rosie:** Bye, Fae! Watch out for breezy gusts!

### Rosie kite chain

- _Start:_
- • **Rosie:** Oh, Fae! Wait, you've got Coach Ash's rainbow lasso!
- • **Rosie:** A giant playful breeze untied all four pastel ribbon tails from my favorite kite and sent them dancing east!
- • **Rosie:** One snagged high in Meadow Park, and the rest drifted right down East Road across Sunberry Lane, Willowbrook Crossing, and Salt-Marsh Boardwalk!
- • **Rosie:** Could you track the fluttering trail and lasso-snag all four ribbon tails back for me?
- • **Fae:** Leave it to my rainbow lasso, Rosie! I'll catch every single ribbon!
- _Progress:_
- • **Rosie:** Ooh, you've already lassoed <kite tail count> of 4 runaway kite ribbons!
- _If not kite tail park:_
  - • **Rosie:** The Rose Ribbon is still fluttering up in the eastern trees of Meadow Park!
- _If not kite tail lane:_
  - • **Rosie:** Look for the Lemon Ribbon looping above the meadow fence on Sunberry Lane!
- _If not kite tail crossing:_
  - • **Rosie:** The Mint Ribbon drifted into the willow branches at Willowbrook Crossing!
- _If not kite tail boardwalk:_
  - • **Rosie:** And the Sky-Blue Ribbon sailed all the way out to Salt-Marsh Boardwalk!
- • **Fae:** I'm right on their trail, Rosie!
- _Complete:_
- • **Rosie:** MY RIBBONS!! Rose, Lemon, Mint, and Sky-Blue, not a single bow frayed!
- • **Rosie:** You tracked that sneaky spring gust clear from Meadow Park to Salt-Marsh Boardwalk with Coach Ash's lasso!
- _If sue is along:_
  - • **Sue:** Wait till you see how high that kite flies in the Bubblegum Bay sea breeze, Rosie!
- • **Rosie:** Thank you a million times, Fae! Take twenty-five shiny coins, a Berry Swirl Cone treat, and a cottage snack! _(gift coins 25, gift treat berry-cone 1, gift snack 1)_
- • **Fae:** Yay! Can't wait to fly it together in Meadow Park!

### Kite ribbon park (Meadow Park)

- • **Fae:** A bright rose-pink kite ribbon flutters high in the eastern park breeze, trailing tiny paper stars eastward!
- _If not has lasso:_
  - • **Fae:** It's way too high up in the branches to reach by hand.
- • **Choice:** Lasso-snag the Rose Ribbon!
  - • **Fae:** Fae spins Coach Ash's rainbow lasso overhead and loops the fluttering rose bow cleanly!
  - • **Fae:** Got it! Rose Ribbon Tail recovered (<kite tail count>/4)! More pastel sparkles drift east toward Sunberry Lane!
- • **Choice:** Not now
- _After:_
- • **Fae:** The eastern meadow branches sway gently now that Rosie's rose kite ribbon is safe in Fae's pack.

### Kite ribbon lane (Sunberry Lane)

- • **Fae:** A sunny lemon-yellow kite ribbon whips playfully atop a tall meadow sapling beside Sunberry Lane!
- _If not has lasso:_
  - • **Fae:** It's caught way above my head. A lasso could flick it right down!
- • **Choice:** Lasso-snag the Lemon Ribbon!
  - • **Fae:** Whoosh! Fae flicks the rainbow lasso and snags the lemon ribbon right off the branch!
  - • **Fae:** Snagged! Lemon Ribbon Tail recovered (<kite tail count>/4)! The breeze points east toward Willowbrook Crossing!
- • **Choice:** Not now
- _After:_
- • **Fae:** Wildflowers bob peacefully along Sunberry Lane where Rosie's lemon ribbon was tangled.

### Kite ribbon crossing (Willowbrook Crossing)

- • **Fae:** A soft mint-green kite ribbon loops around a weeping willow bough dangling over Willowbrook Crossing!
- _If not has lasso:_
  - • **Fae:** Too high to grab without something long and loopy!
- • **Choice:** Lasso-snag the Mint Ribbon!
  - • **Fae:** Fae twirls the rainbow lasso with a crisp snap and reels the mint ribbon down into her hand!
  - • **Fae:** Nice catch! Mint Ribbon Tail recovered (<kite tail count>/4)! One more gust leads east to Salt-Marsh Boardwalk!
- • **Choice:** Not now
- _After:_
- • **Fae:** The weeping willow over Willowbrook Crossing sways softly in the creek breeze.

### Kite ribbon boardwalk (Salt-Marsh Boardwalk)

- • **Fae:** A fluttering sky-blue kite ribbon snaps in the salty breeze from a tall marsh post beside Salt-Marsh Boardwalk!
- _If not has lasso:_
  - • **Fae:** That piling is way out over the marsh reeds. I'd need a lasso to snag it!
- • **Choice:** Lasso-snag the Sky-Blue Ribbon!
  - • **Fae:** Fae aims across the marsh reeds, casts the rainbow lasso, and tugs the sky-blue ribbon free!
  - • **Fae:** Got the Sky-Blue Ribbon Tail (<kite tail count>/4)! [if kite tail count >= 4: That's all four ribbons! Let's take them back to Rosie at her flower cottage! / otherwise: Let's grab the rest along the trail!]
- • **Choice:** Not now
- _After:_
- • **Fae:** Sea-marsh reeds rustle gently by the boardwalk post where Rosie's sky-blue ribbon used to fly.

### Playground sandbox locket

- • **Fae:** Clink! Fae's trowel hits something gleaming in the warm playground sand: a tiny tarnished Brass Seed Locket engraved with a marigold and "F."!
- _If playground locket quest:_
  - • **Fae:** It's Flora's lost Brass Seed Locket! Good thing we dug here. Let's bring it right back to her by the plaza flowerbeds!
- _Otherwise:_
  - • **Fae:** A tiny marigold and "F." on the lid... I bet this belongs to Flora out by the Town Square flowerbeds!
- _If sue is along:_
  - • **Sue:** Ooh, neat catch, Fae! That little brass clasp sparkles just like sea glass!
- _If jordan is along:_
  - • **Jordan:** Flora's going to light right up when she sees you found her keepsake!

### Playground swing memory

- • **Fae:** High at the peak of the swing, the warm clover breeze brings back a golden sunset memory...
- • **Fae:** Fae remembers pushing off these wooden swings before dusk with a quiet classmate in a purple hoodie, racing to see whose sneakers could brush the maple leaves first and humming a soft four-note countdown before jumping into the grass.
- _If milo revealed:_
  - • **Fae:** That quiet swing-set partner humming the four-note countdown was Milo all along! Now that Cloverhollow is calm, I'm saving him a turn on the swings.
- _Otherwise:_
  - • **Fae:** Wait... that same gentle four-note hum is just like the kid in the purple hood! Maybe whoever's behind the fizz isn't so scary after all.
- _If sue is along:_
  - • **Sue:** Whoa, you soared clear up to the maple leaves, Fae!
- _If jordan is along:_
  - • **Jordan:** Nothing beats a golden breeze on the Cloverhollow swings!

## Sanctuary

### Ranger fern (Wildlife Sanctuary)

- _If not sanctuary visited:_
  - • **Ranger Fern:** Welcome to Cloverhollow's Wildlife Sanctuary, Fae! I'm Ranger Fern.
  - • **Ranger Fern:** Whenever a valley critter shakes off that purple fizz, it loves wandering up to this sunny meadow for fresh clover, pond naps, and gentle company.
- _If count >= 14 and not sanctuary reward 14:_
  - • **Ranger Fern:** Look around this meadow, Fae! <count> of 22 valley animals are relaxing right here in the sunshine!
  - • **Ranger Fern:** I wove this Sanctuary Clover Wreath for your clubhouse keepsake chest, plus forty coins and two picnic snacks from the ranger pantry! _(gift coins 40)_
  - • **Ranger Fern:** Every single creature in Cloverhollow knows you're a true friend! _(gift snack 2)_
  - • **Fae:** Whoa, it smells like alpine wildflowers! Thank you, Ranger Fern!
- _If count >= 8 and not sanctuary reward 8:_
  - • **Ranger Fern:** Oh, my heart! <count> of 22 valley animals are already visiting our sanctuary meadow!
  - • **Ranger Fern:** Take twenty-five coins and two trail snacks from the ranger pouch, Fae. You've brought so much peace back to these hills! _(gift coins 25)_
  - • **Ranger Fern:** Keep soothing shy critters across the valley, and I'll have a handmade keepsake ready when fourteen friends visit! _(gift snack 2)_
- _If count >= 3 and not sanctuary reward 3:_
  - • **Ranger Fern:** Look who's dropped by! <count> of 22 valley animals are already napping and playing in the meadow!
  - • **Ranger Fern:** Here's fifteen coins and a berry snack for being so kind to our furry and feathered neighbors! _(gift coins 15)_
  - • **Ranger Fern:** Come say hi again once eight valley friends have found their way here! _(gift snack 1)_
- _If count == 22:_
  - • **Ranger Fern:** All 22 of 22 valley animals are visiting the Wildlife Sanctuary together! Listen to them chirp, purr, and splash!
  - • **Ranger Fern:** Feel free to pet any of your friends or spread out on the checkered picnic blanket whenever you like, Fae!
- _If count == 0:_
  - • **Ranger Fern:** Right now 0 of 22 valley animals have wandered up here yet.
  - • **Ranger Fern:** Once you calm critters around Cloverhollow, Bubblegum Bay, Pinecone Pass, and the woods, they'll start visiting this meadow!
- _Otherwise:_
  - • **Ranger Fern:** Right now <count> of 22 valley animals are visiting the sanctuary meadow!
  - • **Ranger Fern:** Walk right up and pet anyone you've calmed, or check the wooden bulletin board to see which valley regions still have shy critters!
- _If sanctuary gift:_
  - • **Ranger Fern:** And thank you for checking our Pinecone Pass trail board! Hope the Ranger Basket came in handy!
- _If buster reward:_
  - • **Ranger Fern:** Look at you, an official Star-Line Explorer! Buster tells all the mountain hikers about you!
- _Festival menu:_
- • **Ranger Fern:** Sunny Cloverhollow is shining brighter than ever! Everyone gathered here to celebrate you, Fae!
- _If mill wheel restored or grotto cleared or cavern deep cleared or springs vents cooled or starlight nexus cleared:_
  - • **Ranger Fern:** From the restored Old Mill and Sunken Sea-Glass Grotto to the Deep Crystal Cavern, Pinecone Hot Springs, and Enchanted Canopy, every corner of the valley is singing again!
- • **Choice:** Raise a Sunny Cloverhollow Festival Toast! _(if not festival toast done)_
- • **Choice:** Replay the Sunny Cloverhollow Festival Toast! _(if festival toast done)_
- • **Choice:** Enjoy the sunny meadow
  - • **Ranger Fern:** Take your time exploring the meadow, Fae! Every critter and friend is glad you're here!
- _Festival toast:_
- • **Ranger Fern:** Gather 'round, everyone! Cups of clover lemonade up beneath the alpine sunshine!
- • **Milo:** To Fae—for listening when I was tangled in purple fizz, and showing me how fun sharing really is!
- • **Rosie:** To all our calm critters, blooming clover garlands, and brand-new sunny mornings in Cloverhollow!
- • **Dad:** To the bravest, kindest kid in the valley—your mom and I couldn't be prouder of you, kiddo!
- • **Chef Bea:** Cheers from Bon Appetit Cafe! Honey-clover tarts and fiesta tacos for every friend on the blanket!
- • **Sue:** To sea breezes, Starlight Island, and the best adventure crew on the whole map!
- • **Jordan:** To Alpine Summit auroras, glowing clues, and never running out of marshmallows!
- • **Maddie:** Mrrrow-purrrr! Maddie lifts one fluffy orange paw right into the middle of the cheers!
- • **Fae:** To Sunny Cloverhollow—and every single friend and critter who makes it home!
- • **Ranger Fern:** And for our guest of honor, here's a gleaming Festival Star Pouch with thirty shiny coins! _(gift coins 30)_
- • **Ranger Fern:** Plus two fresh meadow picnic snacks for wherever your next sunny trail leads! _(gift snack 2)_
- _Festival toast replay:_
- • **Ranger Fern:** Gather 'round again, everyone! Cups of clover lemonade up beneath the alpine sunshine!
- • **Milo:** To Fae—for listening when I was tangled in purple fizz, and showing me how fun sharing really is!
- • **Rosie:** To all our calm critters, blooming clover garlands, and brand-new sunny mornings in Cloverhollow!
- • **Dad:** To the bravest, kindest kid in the valley—your mom and I couldn't be prouder of you, kiddo!
- • **Chef Bea:** Cheers from Bon Appetit Cafe! Honey-clover tarts and fiesta tacos for every friend on the blanket!
- • **Sue:** To sea breezes, Starlight Island, and the best adventure crew on the whole map!
- • **Jordan:** To Alpine Summit auroras, glowing clues, and never running out of marshmallows!
- • **Maddie:** Mrrrow-purrrr! Maddie lifts one fluffy orange paw right into the middle of the cheers!
- • **Fae:** To Sunny Cloverhollow—and every single friend and critter who makes it home!

### Sanctuary board (Wildlife Sanctuary)

- • **Sanctuary Board:** "CLOVERHOLLOW WILDLIFE SANCTUARY — Today's Visitors: <count> of 22 valley animals!"
- _If count == 22:_
  - • **Fae:** Every single meadow, shoreline, cavern, woodland, and canopy friend has signed the visitor log with a muddy pawprint, wing, or feather!
- _If before (fountain-frog is calm or frog is calm) or not pup is calm or not cat is calm or not raccoon is calm:_
  - • **Sanctuary Board:** Cloverhollow Town & Meadow Park still have shy critters around the fountain, alleys, and pond.
- _If before bluebird is calm or not crab is calm or not gull is calm or not otter is calm or not pelican is calm:_
  - • **Sanctuary Board:** Bubblegum Bay, Whispering Kelp Cove & Cliffside Trail still have coastal birds, otters, and shoreline friends waiting for a calm hello.
- _If before hamster is calm or not penguin is calm or not bat is calm or not crystal-mole is calm or not echo-fox is calm or not quartz-badger is calm:_
  - • **Sanctuary Board:** Pinecone Pass & Deep Crystal Cavern still have mountain and crystal-cave neighbors tucked away in the snow and sparkle.
- _If before bunny is calm or not squirrel is calm or not owl is calm or not lamb is calm or not hedgehog is calm or not moon-owl is calm or not star-moth is calm:_
  - • **Sanctuary Board:** Whispering Woods, Clover Hills & the Enchanted Canopy still have woodland, hillside, and starlight critters fluttering among the pines and clover.

### Sanctuary picnic (Wildlife Sanctuary)

- • **Fae:** Fae and Maddie hop onto the red-and-cream checkered picnic blanket in the warm alpine sun!
- _If sue joined:_
  - • **Sue:** Sue stretches out her legs and leans back on her elbows. "Best picnic spot in the whole valley!"
- _If jordan joined:_
  - • **Jordan:** Jordan unpacks a thermos of apple cider and grins at the clover hills. "Nothing beats fresh mountain air."
- _If count >= 8:_
  - • **Fae:** All around the blanket, <count> peaceful valley critters blink sleepily in the breeze while butterflies drift overhead.
- _If count > 0:_
  - • **Fae:** Across the sunlit grass, <count> calm valley friends twitch their ears happily as the breeze carries clover blossoms past.
- _Otherwise:_
  - • **Fae:** The meadow is quiet and golden, ready for all the calm critters who'll come visiting soon.
- _If not sanctuary picnic basket:_
  - • **Fae:** There's a warm honey biscuit tucked inside Ranger Fern's wicker picnic basket with a note: "For kind explorers!" _(gift snack 1)_
- _If milo revealed:_
  - • **Milo:** Milo hops onto the checkered blanket with his sketchbook, drawing Maddie napping in the sun!
- _If milo revealed and (mill wheel restored or grotto cleared or cavern deep cleared or springs vents cooled or starlight nexus cleared):_
  - • **Fae:** Across the sunlit valley, the restored Old Mill wheel turns, Sea-Glass Grotto chimes hum, the Deep Crystal Cavern and Pinecone Hot Springs sparkle, and the Enchanted Canopy glows warm and calm.

### Sanctuary barn (Wildlife Sanctuary)

- • **Fae:** Sweet sun-dried hay and fresh clover fill the tidy timber barn. Little woven nests and cozy straw beds wait along the rafters for visiting critters!

### Pet frog (Wildlife Sanctuary)

- • **Fountain Frog:** Ribbit! Fountain Frog puffs its rosy cheeks and blows a tiny rainbow bubble that pops right on Fae's nose!

### Pet pup (Wildlife Sanctuary)

- • **Pond Pup:** Arf! Pond Pup flops onto its back in the wildflowers and wags its fluffy tail like a tiny windmill!

### Pet bluebird (Wildlife Sanctuary)

- • **Bay Bluebird:** Tweet-tweet! Bay Bluebird hops onto the stone birdbath rim and whistles a bright three-note thank-you!

### Pet gull (Wildlife Sanctuary)

- • **Lookout Gull:** Lookout Gull puffs out its snowy feathers proudly and lets Fae give one very dignified pat on the head!

### Pet penguin (Wildlife Sanctuary)

- • **Waddle Penguin:** Waddle Penguin flaps its flippers in a delighted little circle and slides an inch across the cool grass!

### Pet lamb (Wildlife Sanctuary)

- • **Clover Lamb:** Baa! Clover Lamb nudges Fae's hand with its velvety nose and munches a sprig of golden hay!

### Pet bunny (Wildlife Sanctuary)

- • **Ribbon Bunny:** Ribbon Bunny wiggles its twitchy pink nose and does a happy binky hop over the daisies!

### Pet cat (Wildlife Sanctuary)

- • **Cozy Cat:** Purrrr... Cozy Cat curls into a warm cinnamon loaf in the sunbeam and leans right into Fae's scritches!

### Pet hamster (Wildlife Sanctuary)

- • **Hiker Hamster:** Hiker Hamster puffs both cheeks with clover seeds and gives Fae a tiny cheerful salute!

### Pet hedgehog (Wildlife Sanctuary)

- • **Meadow Hedgehog:** Sniff-sniff! Meadow Hedgehog uncurls its soft tummy and blinks happily at Fae from the clover patch!

### Pet squirrel (Wildlife Sanctuary)

- • **Acorn Squirrel:** Chitter! Acorn Squirrel pats Fae's palm with tiny paws and proudly shows off its shiniest oak acorn!

### Pet raccoon (Wildlife Sanctuary)

- • **Ringtail Raccoon:** Ringtail Raccoon peeks out with polite curiosity, washes a dandelion puff in its paws, and offers it to Fae!

### Pet owl (Wildlife Sanctuary)

- • **Whispering Owl:** Hoo-hoo... Whispering Owl fluffs its soft feather tufts and blinks slowly with calm woodland wisdom!

### Pet moon owl (Wildlife Sanctuary)

- • **Starry Owl:** Hoo-hoo! Starry Owl blinks its golden crescent eyes fondly, letting a pinch of soft stardust drift onto Fae's sleeve!

### Pet bat (Wildlife Sanctuary)

- • **Cozy Bat:** Squeak! Cozy Bat snuggles happily into its yellow star bandana and flutters a warm hello beside the mossy stones!

### Pet mole (Wildlife Sanctuary)

- • **Gem Mole:** Gem Mole polishes a tiny sparkling meadow pebble with its paws and holds it up for Fae to admire!

### Pet crab (Wildlife Sanctuary)

- • **Sandy Crab:** Click-clack! Sandy Crab does a cheerful sideways shuffle along the warm sunlit footpath and waves both claws!

### Pet otter (Wildlife Sanctuary)

- • **Bubble Otter:** Splish-splash! Bubble Otter rolls onto its belly in the clover and juggles a shiny river pebble right into Fae's palm!

### Pet pelican (Wildlife Sanctuary)

- • **Tide Pelican:** Clack-whoosh! Tide Pelican fluffs its sea-breeze wings proudly and tilts its sunny bill for a gentle scratch!

### Pet echo fox (Wildlife Sanctuary)

- • **Echo Fox:** Yip-yip! Echo Fox twirls in a soft lavender shimmer and nudges Fae's boot with its fluffy tail!

### Pet quartz badger (Wildlife Sanctuary)

- • **Quartz Badger:** Snuffle-clink! Quartz Badger holds up a tiny sparkling meadow stone and blinks proudly at Fae!

### Pet star moth (Wildlife Sanctuary)

- • **Starlight Moth:** Flitter-shimmer! Starlight Moth circles Fae's sleeve in a warm golden glow and lands softly on her fingertips!

### Dream shrine (Wildlife Sanctuary)

- _If bosses == 0 and not milo revealed:_
  - • **Dream Memory Shrine:** A carved limestone lantern rests among the clover, glowing with warm starlight.
  - • **Dream Memory Shrine:** Once you calm one of Cloverhollow's fizzy troublemakers, their dream memory will shimmer here for a cozy rematch!
- _If milo revealed:_
  - • **Dream Memory Shrine:** The Dream Memory Shrine shimmers with golden starlight! Every valley calm-down memory is ready to replay.
- _Otherwise:_
  - • **Dream Memory Shrine:** The Dream Memory Shrine glows warmly among the clover! <bosses> of 16 calm-down memories are ready to replay.
- • **Choice:** Open Dream Memory Shrine
  - • **Dream Memory Shrine:** Pick a memory and optional Star Challenges for a cozy rematch!
- • **Choice:** Step back
  - • **Fae:** The lantern's gentle starlight waits in the meadow whenever you're ready.

## Errands

### Town errand board

- • **Notice board:** Town errands, pinned up fresh! Flora's sprout notes and Gus's yellow ribbons flutter in the breeze.
- • **Choice:** Help with the Town Sprout relay _(if not errand sprout active)_
- • **Choice:** Finish the Town Sprout relay _(if errand sprout active and errand sprout playground)_
- • **Choice:** Check Town Sprout relay stops _(if errand sprout active and not errand sprout playground)_
- • **Choice:** Take a Plaza Bulletin errand _(if not errand bulletin active)_
- • **Choice:** Return the Plaza Bulletin slip _(if errand bulletin active and errand bulletin park)_
- • **Choice:** Check Plaza Bulletin stop _(if errand bulletin active and not errand bulletin park)_
- • **Choice:** Listen for the four-note morning hum
- • **Choice:** Step back
  - • **Fae:** Plenty of sunny town errands pinned for later!

### Park errand post (Meadow Park)

- • **Notice board:** A cozy clover post by Meadow Park's walkway for town deliveries and picnic notes.
- • **Choice:** Share a Town Sprout at Meadow Park _(if errand sprout cafe and not errand sprout park)_
- • **Choice:** Deliver the Plaza Bulletin slip _(if errand bulletin active and not errand bulletin park)_
- • **Choice:** Inspect the sunny ribbon by the meadow
- • **Choice:** Step back
  - • **Fae:** The meadow clover smells extra sweet today!

### Town sprout

- _If not errand sprout active:_
  - • **Flora:** "Town Sprout Relay! Pick up Pippin's parcel at the market, share sprouts at the cafe, park, and playground, then return here!"
  - • **Choice:** Take the Town Sprout relay
    - • **Fae:** First stop: Grocer Pippin at Cloverhollow Market!
  - • **Choice:** Maybe later
    - • **Flora:** "No hurry, dear! The sprouts will stay cozy and fresh."
- _If errand sprout active and errand sprout playground:_
  - • **Flora:** Flora claps her gardening gloves together. "Every corner of Cloverhollow has a sunny sprout now! What a wonderful relay, Fae!"
  - • **Choice:** Finish Town Sprout relay
    - • **Flora:** "Here are twelve coins, a warm biscuit snack, and a Sunberry Seed packet for your own garden!" _(gift coins 12, gift snack 1, gift seed sunberry 1)_
    - _If errand sprout completions >= 2:_
      - • **Flora:** "And a bonus crisp Orchard Apple and six extra coins for Cloverhollow's star courier!" _(gift coins 6, gift treat orchard-apple 1)_
  - • **Choice:** Keep it for later
    - • **Flora:** "Whenever you're ready to wrap up the relay, dear!"
- _If errand sprout active and not errand sprout playground:_
  - _If not errand sprout market:_
    - • **Flora:** "First stop: Grocer Pippin at Cloverhollow Market has the sunny sprout parcel waiting!"
  - _If errand sprout market and not errand sprout cafe:_
    - • **Flora:** "Next stop: Chef Bea at Bon Appetit Cafe would love a fresh sprout for her sunny salad tray!"
  - _If errand sprout cafe and not errand sprout park:_
    - • **Flora:** "Next stop: share a sprout with Grandma Hazel over in Meadow Park!"
  - _Otherwise:_
    - • **Flora:** "Last stop: tuck the final sunny sprout beside the Cloverhollow Playground sandbox, then come right back!"

### Town sprout market

- _If errand sprout active and not errand sprout market:_
  - • **Grocer Pippin:** "A fresh Town Sprout parcel for Flora's relay? Right here in the front crate, wrapped in damp moss!"
  - • **Choice:** Pick up the sprout parcel
    - • **Fae:** Fae slips the sunny sprout parcel into her pouch. Onward to Chef Bea at Bon Appetit Cafe!
  - • **Choice:** Not yet
    - • **Grocer Pippin:** "I'll keep the sprouts cool and misted right here for you, Fae!"

### Town sprout cafe

- _If errand sprout market and not errand sprout cafe:_
  - • **Chef Bea:** "Ooh, a Town Sprout delivery straight from Pippin's crate? My sunny salad tray is going to sparkle!"
  - • **Choice:** Hand over a sprout
    - • **Chef Bea:** Chef Bea tucks the crisp sprout into a ribboned bowl. Next stop: Grandma Hazel in Meadow Park!
  - • **Choice:** Keep it safe
    - • **Chef Bea:** "No rush, sweetie! My kitchen door is always open."

### Town sprout park

- _If errand sprout cafe and not errand sprout park:_
  - • **Grandma Hazel:** Grandma Hazel smiles warmly. "Is that one of Flora's sunny Town Sprouts for the Meadow Park flower border?"
  - • **Choice:** Share the sprout with Grandma Hazel
    - • **Grandma Hazel:** "Oh, how lovely! Now tuck that last sprout by the Playground sandbox and hurry back to Flora!"
  - • **Choice:** Not now
    - • **Grandma Hazel:** "Whenever you have a spare moment, dearie."

### Town sprout playground (Cloverhollow Playground)

- _If errand sprout park and not errand sprout playground:_
  - • **Fae:** A sunny corner beside the Cloverhollow Playground sandbox is freshly pattered and ready for Flora's final relay sprout!
  - • **Choice:** Plant a sprout beside the sandbox
    - • **Fae:** Fae tucks the sunny sprout neatly by the pink sand. Time to head back to Flora in Town Plaza!
  - • **Choice:** Not now
    - • **Fae:** Fae keeps the little sprout safe in her pouch for now.
- • **Fae:** A tidy patch of warm pink sand beside the swings. Plenty of room for a sunny Town Sprout if Flora starts a relay!

### Plaza bulletin

- _If not errand bulletin active:_
  - • **Mailman Gus:** Mailman Gus taps a crisp yellow ribbon slip. "Say, Fae! Could you carry today's sunny Plaza Bulletin over to Grandma Hazel in Meadow Park and bring back her RSVP?"
  - • **Choice:** Take the Plaza Bulletin errand
    - • **Fae:** Fae clips the bulletin slip to her journal. Off to Grandma Hazel in Meadow Park!
  - • **Choice:** Maybe later
    - • **Mailman Gus:** "No trouble at all, junior carrier! My satchel stays right here."
- _If errand bulletin active and errand bulletin park:_
  - • **Mailman Gus:** "Grandma Hazel's cheerful RSVP slip, signed with a little clover doodle! Express delivery as always, Fae!"
  - • **Choice:** Return the bulletin slip
    - • **Mailman Gus:** "Take eight shiny coins, a mail-route snack, and a sweet Berry Swirl Cone for your speedy boots!" _(gift coins 8, gift snack 1, gift treat berry-cone 1)_
  - • **Choice:** Keep it for later
    - • **Mailman Gus:** "I'll be right here on the cobblestones when you're ready to log it!"
- _If errand bulletin active and not errand bulletin park:_
  - • **Mailman Gus:** "Carry that sunny Plaza Bulletin over to Grandma Hazel in Meadow Park, then bring her RSVP slip right back here!"

### Plaza bulletin park

- _If errand bulletin active and not errand bulletin park:_
  - • **Grandma Hazel:** "Why, is that Mailman Gus's sunny Plaza Bulletin for the neighborhood picnic? Let me jot a cheerful clover note right on the RSVP slip!"
  - • **Choice:** Collect Grandma Hazel's RSVP slip
    - • **Fae:** Grandma Hazel hands back the folded slip with a smile. Back to Mailman Gus in Town Plaza!
  - • **Choice:** Not now
    - • **Grandma Hazel:** "I'll keep my pencil handy on the bench, dearie."

### Catch of the tide (Coral Pier Market)

- _If not errand fish orders started:_
  - • **Bay keeper:** Coral Pier Board: "CATCH-OF-THE-TIDE ORDERS! Trade any fresh Bubblegum Bay catch for harbor coins and chewy Sea-Salt Taffy!"
- _If fishCount >= 1:_
  - • **Bay keeper:** "Fresh sea air and a sparkling catch in your bucket! Ready to fill today's Catch-of-the-Tide order, Fae?"
  - • **Choice:** Deliver a caught fish for the Catch-of-the-Tide order
    - • **Bay keeper:** "Ooh, what a gleaming bay catch! Ten harbor coins and a bag of chewy Sea-Salt Taffy, fresh off the pier!" _(trade -fish: coins 10, gift treat sea-salt-taffy 1)_
    - _If errand fish orders >= 3:_
      - • **Bay keeper:** "Three tide orders filled! The whole pier cheers for Cloverhollow's favorite angler! Here's a bonus snack and five extra coins!" _(gift snack 1, gift coins 5)_
  - • **Choice:** Not now
    - • **Bay keeper:** "Your catch stays safe in your bucket; the Coral Pier board is always open!"
- _Otherwise:_
  - • **Bay keeper:** "Cast a line off Bubblegum Bay's pier and catch a fish first, then bring it right back for a Catch-of-the-Tide order!"

### Echo sprout song

- • **Flora:** Flora lowers her watering can and smiles. "Earlier this morning, a quiet classmate lingered by my marigolds humming a gentle four-note countdown tune."
- • **Flora:** "They left a tiny crayon star beside the watering spout and whispered, 'Save a sunny sprout for the relay,' before hurrying off toward the market lane."
- • **Fae:** A soft four-note melody and a shy crayon star... whoever stopped by really loves Cloverhollow's little traditions!

### Echo park ribbon

- • **Grandma Hazel:** Grandma Hazel holds up a neat yellow ribbon looped around a jump rope. "A shy neighbor kid tied this sunny ribbon by the meadow border before breakfast."
- • **Grandma Hazel:** "Pinned inside was a tidy scrap of notebook paper saying, 'For tomorrow's playground relay, hope someone saves a turn for player two!'"
- • **Fae:** Fae tucks the warm thought into her journal. Next time everyone gathers by the swings, we'll make sure nobody gets left out!

## Living npcs wilds

### Npc gus (Town plaza)

- _If lanternOn:_
  - • **Mailman Gus:** Ho-ho! Shining that violet lantern right over my mail satchel? I could read tiny postcard stamps in the shade with that!
- _If hooded-kid is calm:_
  - • **Mailman Gus:** Letters are pouring in from every corner of Cloverhollow, Fae! Ever since you helped Milo feel welcome again, everyone's writing thank-you cards!
- _If not areaCalm:_
  - • **Mailman Gus:** Whoa there, Fae! Hold onto your hat, there's a fizzy critter zipping across my cobblestones!
- _If bossesCalmed >= 3:_
  - • **Mailman Gus:** Three-star special delivery news, Fae! Folks from the bay to the mountain pass are writing letters about your <bossesCalmed> big calm-downs!
- _If fountain-frog is calm:_
  - • **Mailman Gus:** Nothing beats a dry plaza walk for the mail route! Thank you for soothing that fizzy frog, Fae.
- _Otherwise:_
  - • **Mailman Gus:** Special delivery, Fae! Pink fountain bubbles nearly stamped my whole stack of Cloverhollow postcards!
- _If sue is along:_
  - • **Sue:** Did my new fishing tackle catalog arrive yet, Gus?
  - • **Mailman Gus:** Top of the satchel, Sue, dry as a whistle!
- _If jordan is along:_
  - • **Jordan:** Any trail maps from Pinecone Pass in today's pouch, Gus?
  - • **Mailman Gus:** Fresh bundle tied with blue twine, Jordan!
- _If treats > 0:_
  - • **Mailman Gus:** Smells like specialty critter treats in your backpack! Better aroma than parcel post!
- _If mail complete:_
  - • **Mailman Gus:** Good seeing my favorite Honorary Junior Mail Carrier out on the plaza, Fae!
- • **Choice:** Ask about Cloverhollow's mail route
  - • **Mailman Gus:** I walk from Bon Appetit Cafe past Flora's tulips, out to Bubblegum Bay, and clear up to Pinecone Lodge!
  - _If stickers >= 4:_
    - • **Mailman Gus:** With <stickers> stickers in your album, half the valley already knows your name!
- • **Choice:** Ask if any curious letters came in
  - _If hooded-kid is calm:_
    - • **Mailman Gus:** Mostly postcards inviting Milo and your friends to picnics! Best bundle I've carried all year!
  - _Otherwise:_
    - • **Mailman Gus:** One unaddressed envelope smelled strongly of purple fizz, and a kid in a purple hood dashed right past my mailbox!
- • **Choice:** Offer to help deliver mail to the bay _(if areaCalm and not gave postcard)_
- • **Choice:** Tell Gus the mountain mail arrived! _(if npc mina.received letter and not mail complete)_
- _Mail bonus:_
- • **Mailman Gus:** Hold everything, Fae! The Cloverhollow Neighbors Club pooled a thank-you parcel for calming <bossesCalmed> big valley troubles!
- • **Mailman Gus:** Ten crisp coins and a crunchy mail-route snack, signed and sealed just for you! _(gift coins 10, gift snack 1)_
- • **Fae:** Whoa, special delivery! Thank you, Mailman Gus!
- _Gave postcard:_
- • **Mailman Gus:** Why, bless your swift boots, Fae! Captain Sal down at Bubblegum Bay has been waiting on this Seashell Postcard all week!
- • **Mailman Gus:** Tuck it safe in your journal pocket and hand it right to him down by the pier!
- • **Fae:** Count on me, Mailman Gus!
- _Mail complete:_
- • **Mailman Gus:** Mina got Captain Sal's Mountain Reply Letter safe and sound?! Hold everything, that's cross-valley express service!
- • **Mailman Gus:** By the power of my brass mail whistle, I hereby name you Honorary Junior Mail Carrier of Cloverhollow! _(gift coins 15)_
- • **Fae:** Whoa, Honorary Junior Mail Carrier! Thanks, Mailman Gus!

### Npc hazel (Meadow Park)

- _If lanternOn:_
  - • **Grandma Hazel:** Oh, my stars! What a warm violet lantern glow, dear. It makes the meadow clover look dusted in fairy sugar!
- _If hooded-kid is calm:_
  - • **Grandma Hazel:** Look how peaceful Meadow Park feels now, sweet Fae. Hearing that Milo made such kind friends warms this old heart right through.
- _If not areaCalm:_
  - • **Grandma Hazel:** Oh dearie, step lightly! The meadow critters have caught a dreadful case of the purple zoomies!
- _If bossesCalmed >= 5:_
  - • **Grandma Hazel:** My goodness, <bossesCalmed> major calm-downs across the valley! Cloverhollow has never seen a kinder explorer, Fae.
- _If club open:_
  - • **Grandma Hazel:** You opened the old park tree house! Why, kids have been whispering silly passwords to those branches since I was your age!
- _Otherwise:_
  - • **Grandma Hazel:** Hello there, sweet Fae! Nothing lifts the spirits like watching the meadow clover sway from this park bench.
- _If maddie is along:_
  - • **Grandma Hazel:** Why, hello Maddie! Your orange fur looks softer than my best knitted blanket!
- _If sue is along:_
  - • **Sue:** Grandma Hazel always knows where the best picnic spots are, Fae!
- _If shared snack:_
  - • **Grandma Hazel:** Thank you again for sharing that sweet snack earlier, dearie! Made my whole park sit extra cozy!
- • **Choice:** Ask about Meadow Park's history
  - • **Grandma Hazel:** Long before the boardwalks were painted, neighbors planted these clover rings so anyone feeling lonely would find a friendly bench.
  - _If gem count > 0:_
    - • **Grandma Hazel:** And look at you, already finding <gem count> of the valley's hidden Star Gems!
- • **Choice:** Share a quiet park moment
  - _If has flute:_
    - • **Grandma Hazel:** If you ever play a gentle tune on that painted flute, the whole meadow seems to lean in and listen!
  - _Otherwise:_
    - • **Grandma Hazel:** A deep breath and a kind song can untangle almost any knot, Fae. Take good care of your friends!
- • **Choice:** Share a cozy snack! _(if snacks > 0 and not shared snack)_
- _Basket treat:_
- • **Grandma Hazel:** Wait a tick, dear! I baked extra honey-oat snacks for Pippa and any explorer passing through Meadow Park.
- • **Grandma Hazel:** Pop two right into your backpack before your next adventure! _(gift snack 2)_
- • **Fae:** Thank you so much, Grandma Hazel!
- _Shared snack:_
- • **Fae:** Here, Grandma Hazel! Let's share a cozy snack on the bench! _(feed snack 1)_
- • **Grandma Hazel:** Oh, bless your sweet heart, Fae! Nothing tastes finer than a snack shared with a kind neighbor!
- • **Grandma Hazel:** Take eight shiny coins from my knitting purse for your travels, sweetheart! _(gift coins 8)_

### Npc bram (Clover Hills)

- _If lanternOn:_
  - • **Bram:** Whoa! Stage-light violet right here on the hillside! Now that's the spotlight for a clover meadow encore!
- _If hooded-kid is calm:_
  - • **Bram:** I'm writing a brand-new ballad about how you helped Milo find his groove again, Fae! Every lamb up here hums the chorus!
- _If not areaCalm:_
  - • **Bram:** Easy on the strings! A fizzy critter is bouncing off-beat right through the clover!
- _If taco-chef is calm:_
  - • **Bram:** Chef Mateo's grill is sizzling calm again, and the whole ridge smells like crispy tacos and sweet acoustic chords!
- _If bossesCalmed >= 4:_
  - • **Bram:** Four verses and counting! With <bossesCalmed> big calm-downs under your belt, you're a valley folk hero, Fae!
- _Otherwise:_
  - • **Bram:** Hey there, Fae! Pull up a patch of clover and listen to the hills sing with my ukulele!
- _If sue is along:_
  - • **Sue:** Can we hear the Bubblegum Bay shanty next, Bram?
  - • **Bram:** Coming right up, Sue, with extra bounce!
- _If jordan is along:_
  - • **Jordan:** Those chords carry clear down toward the Whispering Woods trail, Bram!
- • **Choice:** Talk about music in the hills
  - _If has flute:_
    - • **Bram:** Play a note on your flute whenever you pass by! Ukulele and flute make the coziest meadow duet!
  - _Otherwise:_
    - • **Bram:** The lambs up on Clover Hills love echo melodies. Listen close to the notes and they'll bounce right along with you!
- • **Choice:** Ask about the ridge trails
  - • **Bram:** Sunny watches the eastern flock while I keep an eye on the clover meadows. [if treats > 0: And with <treats> specialty treats in your pack, every critter up here will be your biggest fan! / otherwise: Pack a snack or two if you head north into the woods!]
- _Melody coins:_
- • **Bram:** Hey, fellow musician! Anyone spreading calm tunes across Clover Hills deserves a busker's share from my hat!
- • **Bram:** Here's twelve shiny coins for your travels, Fae! Keep playing from the heart! _(gift coins 12)_
- • **Fae:** Awesome! Thanks, Bram!

### Npc wren (The Whispering Woods)

- _If lanternOn:_
  - • **Wren:** Ooh! Hold your lantern right there! Violet light makes the mossy bark patterns jump straight off the page!
- _If hooded-kid is calm:_
  - • **Wren:** I drew a whole double-page spread of the calm Enchanted Forest, Fae! Even Milo signed the corner of my sketchbook!
- _If not areaCalm:_
  - • **Wren:** Eep! Careful, Fae! Fizzy woodland critters keep jiggling the ferns while I try to ink my sketches!
- _If moon-owl is calm:_
  - • **Wren:** I finally sketched Starry Owl perching peacefully in the high pines! Best drawing in my whole notebook!
- _If clubhouse claimed:_
  - • **Wren:** Your woodland clubhouse looks like something straight out of a storybook! I drew the porch roof three times already!
- _Otherwise:_
  - • **Wren:** Hi, Fae! Shh, look closely at these spotted red-cap mushrooms. I'm sketching every woodland secret I can spot!
- _If jordan is along:_
  - • **Jordan:** Wren's sketches are almost as accurate as Ranger Moss's trail maps, Fae!
- _If acorn-squirrel is along:_
  - • **Wren:** NO WAY! Your Acorn Squirrel actually sat still long enough for a portrait!
- _If sketch complete:_
  - • **Wren:** My completed Cloverhollow Field Compendium is my prized possession, Fae! Thanks for helping finish every chapter!
- • **Choice:** Peek at Wren's woodland sketchbook
  - • **Wren:** Let's see... mossy roots, spotted mushrooms, Ranger Moss's hat, and a dotted trail pointing south to Clover Hills!
  - _If bossesCalmed >= 2:_
    - • **Wren:** Plus I added <bossesCalmed> gold stars for every big valley calm-down you've pulled off!
- • **Choice:** Ask about hidden things in the woods
  - _If hooded-kid is calm:_
    - • **Wren:** Just cozy owls, fluttering leaves, and friendly critters from oak to creek!
  - _Otherwise:_
    - • **Wren:** Earlier I saw a kid in a purple hood hurry past the mossy stones muttering about some glowing pond deeper in the forest!
- • **Choice:** Offer to help collect valley sketches _(if not started sketch)_
- • **Choice:** Share the crystal rubbing and clover! _(if npc pebble.gave rubbing and npc sunny.gave clover and not sketch complete)_
- _Sketch reward:_
- • **Wren:** Wait, Fae! With <stickers> critter stickers and <gem count> Star Gems, you're a real-life field naturalist!
- • **Wren:** Take eight coins and a trail snack from my sketching pack! _(gift coins 8, gift snack 1)_
- • **Fae:** Thanks, Wren! Your drawings are awesome!
- _Started sketch:_
- • **Wren:** Really?! You'd help me finish my Cloverhollow Field Compendium?
- • **Wren:** I still need a crystal rubbing from Professor Pebble in Crystal Cavern and a pressed clover from Sunny up on Clover Hills!
- • **Fae:** Leave it to me, Wren! I'll bring both right back!
- _Sketch complete:_
- • **Wren:** NO WAY! A sparkling quartz rubbing from Professor Pebble AND a four-leaf pressed clover from Sunny?!
- • **Wren:** My Cloverhollow Field Compendium is finally complete! Maya and Theo in the Art Room are going to flip when they hear!
- • **Wren:** Take eighteen coins and two sketchbook snacks as my co-author prize, Fae! _(gift coins 18, gift snack 2)_
- • **Fae:** We make a great team, Wren!

### Npc tuck (Pinecone Pass)

- _If lanternOn:_
  - • **Tuck:** WHOA! Your purple lantern makes my snowdrift glitter like a giant grape popsicle!
- _If hooded-kid is calm:_
  - • **Tuck:** The snow up here feels extra fluffy now that the purple fizz is gone! Wait till Milo sees our next snow fort!
- _If not areaCalm:_
  - • **Tuck:** Whoa, duck! Fizzy critters are bowling straight toward my giant snowman!
- _If lodge open:_
  - • **Tuck:** Mrs. Flurry opened Pinecone Lodge back up! Mina promised hot cocoa with extra marshmallows once my snowman's done!
- _Otherwise:_
  - • **Tuck:** Heya, Fae! Welcome to Pinecone Pass! I'm rolling the absolute biggest, roundest snowman in Cloverhollow history!
- _If jordan is along:_
  - • **Jordan:** That bottom snowball is already taller than your snowshoes, Tuck!
  - • **Tuck:** Just wait till I stack the scarf and pinecone buttons, Jordan!
- _If sue is along:_
  - • **Sue:** Bet a snowman out here could hold a fishing rod too!
- _If shared snack:_
  - • **Tuck:** That snack you shared gave me turbo snowman-rolling power, Fae!
- • **Choice:** Help inspect Tuck's giant snowman
  - • **Tuck:** Three stacked snowballs, two pine-twig arms, and a bright knit cap! [if treats > 0: And hey, carrying <treats> warm treats up the pass is super smart! / otherwise: Just don't tell the penguins, they try to slide off its nose!]
- • **Choice:** Ask what's up the mountain trail
  - • **Tuck:** North leads past the warm lodge toward the sparkling Crystal Cavern, and the Star Bus stops right down the bend!
  - _If stickers >= 4:_
    - • **Tuck:** With <stickers> stickers already, you're practically a mountain-pass legend, Fae!
- • **Choice:** Share a cozy snack! _(if snacks > 0 and not shared snack)_
- _Snow snack:_
- • **Tuck:** Hey, thanks for keeping Pinecone Pass safe for snowman-building, Fae!
- • **Tuck:** I dug up seven lucky coins from the snowbank plus a cozy lodge snack for you! _(gift coins 7, gift snack 1)_
- • **Fae:** Whoa, awesome! Thanks, Tuck!
- _Shared snack:_
- • **Fae:** Here, Tuck! Have a warm snack for your snowman-building break! _(feed snack 1)_
- • **Tuck:** WHOA, snacks in the snow?! You are officially the coolest mountain buddy ever, Fae!
- • **Tuck:** Take eight shiny snow-fort coins I found by the pine bench! _(gift coins 8)_

### Npc kai (Bubblegum Bay)

- _If lanternOn:_
  - • **Kai:** Whoa! A pocket lighthouse! You could signal every sailboat in Bubblegum Bay with that glow!
- _If hooded-kid is calm:_
  - • **Kai:** Even the harbor ripples look calm and shiny now! Captain Sal says we should invite Milo down to launch paper boats too!
- _If not areaCalm:_
  - • **Kai:** Watch your step on the sand, Fae! A fizzy critter is kicking up pink sea-foam near my paper boats!
- _If lifeguard is calm:_
  - • **Kai:** Ms. Coral is back on beach watch and the whole bay is cheering! Best harbor day ever!
- _If treasure found:_
  - • **Kai:** HOLD EVERYTHING! You actually found the sunken pirate treasure on Bubblegum Bay?! Tell me everything!
- _Otherwise:_
  - • **Kai:** Ahoy, Fae! Captain Sal taught me how to fold seaworthy paper sailboats for the harbor tide!
- _If sue is along:_
  - • **Kai:** Sue! Captain Sal said you hooked the biggest shiny fish off the pier!
  - • **Sue:** Anytime you want a casting lesson, Kai, grab a pole!
- _If pond-pup is along:_
  - • **Kai:** AWW! Pond Pup wants to chase my paper sailboat right along the shallows!
- • **Choice:** Ask about his paper sailboats
  - • **Kai:** Fold the prow sharp, tuck the sail high, and launch right where the gentle waves curl!
  - _If gem count > 0:_
    - • **Kai:** And with <gem count> Star Gems gleaming in your pack, you've got better treasure eyes than any pirate!
- • **Choice:** Ask about Bubblegum Bay
  - • **Kai:** Captain Sal watches the boats, Nora hunts pink spiral shells, and the Cliffside Trail climbs up east if you want an ocean view!
- _Harbor find:_
- • **Kai:** Ahoy, Fae! Thanks for making Bubblegum Bay smooth sailing for everyone!
- • **Kai:** I found nine shiny sand-dollars, I mean coins, tucked near the pier pilings, all yours! _(gift coins 9)_
- • **Fae:** Score! Thanks a bunch, Kai!

### Npc sage (Misty Path)

- _If lanternOn:_
  - • **Star-Watcher Sage:** Ah! Your violet lantern wakes every sleeping bluebell along the Misty Path! Even the ancient stones remember that glow.
- _If hooded-kid is calm:_
  - • **Star-Watcher Sage:** Look how clear the silver mist hangs now, Fae. Ever since you helped Milo feel heard, the Enchanted Forest hums like a harp.
- _If seal open:_
  - • **Star-Watcher Sage:** You played the melody that opened the ancient stone seal! Beyond that archway waits the heart of the Enchanted Forest.
- _If rope bridge:_
  - • **Star-Watcher Sage:** The old rope bridge holds firm across the gully, Fae. Only the singing stone seal stands ahead now!
- _If found mist way:_
  - • **Star-Watcher Sage:** You followed the lantern-lit bluebells right across the mist-band! Trusting your light always reveals the true path.
- _If not areaCalm:_
  - • **Star-Watcher Sage:** Tread gently through the silver haze, young traveler. Fizzy currents ripple nearby!
- _Otherwise:_
  - • **Star-Watcher Sage:** Welcome to the Misty Path, Fae. Listen closely, and the bluebells will whisper where safe footing hides.
- _If sue is along:_
  - • **Sue:** This mist reminds me of the sea fog rolling off Bubblegum Bay, Sage!
  - • **Star-Watcher Sage:** Both hide wonders for patient eyes, Sue.
- _If jordan is along:_
  - • **Jordan:** Good thing we brought our lantern, lasso, and flute for this trail!
  - • **Star-Watcher Sage:** Well prepared, Jordan. Every tool you earned along the way has a part to play here.
- • **Choice:** Ask how to cross the Misty Path
  - • **Star-Watcher Sage:** Three gentle trials guard the enchanted gate: shine a violet lantern to find the bluebell stones, lasso the gully posts to swing the bridge, and play the chime melody at the seal!
  - _If stickers >= 6:_
    - • **Star-Watcher Sage:** With <stickers> calm-down stickers in your journal, the forest already knows your kindness!
- • **Choice:** Ask about the Enchanted Forest ahead
  - _If hooded-kid is calm:_
    - • **Star-Watcher Sage:** The fairies dance under a peaceful canopy, and Milo's laughter drifts back along the breeze. Well done, Fae.
  - _Otherwise:_
    - • **Star-Watcher Sage:** A lonely wish stirred the Mystic Pond deeper inside, sending fizzy ripples across Cloverhollow. A steady heart will settle it.
- _Star gift:_
- • **Star-Watcher Sage:** For walking the valley with such patience and calming <bossesCalmed> major troubles, please accept this starlight token!
- • **Star-Watcher Sage:** Twelve shiny coins and a trail snack to keep your step light, Fae! _(gift coins 12, gift snack 1)_
- • **Fae:** Thank you so much, Star-Watcher Sage!

### Npc poppy (Cloverhollow Arcade)

- _If lanternOn:_
  - • **Poppy:** WHOA! Your purple lantern makes every arcade cabinet glow like a secret bonus stage!
- _If hooded-kid is calm:_
  - • **Poppy:** Sammy and I are saving a whole row of Skee-Ball lanes for you and Milo! Best hangout in Cloverhollow!
- _If not areaCalm:_
  - • **Poppy:** Whoa, watch the cabinets! Fizzy sparks are bouncing near the prize counter!
- _If won("star-racer-keychain"):_
  - • **Poppy:** HOLD ON! You actually won the Star Racer Keychain?! Let me see it shine under the arcade lights!
- _If bossesCalmed >= 3:_
  - • **Poppy:** Three-plus big calm-downs AND arcade champion?! You've got <bossesCalmed> hero stars already, Fae!
- _Otherwise:_
  - • **Poppy:** Heya, Fae! Thanks for calming Mr. Pip down so Sammy and I could get back to our favorite machines!
- _If sue is along:_
  - • **Sue:** Ready for a friendly Boop-a-Mole rematch, Poppy?
  - • **Poppy:** You're on, Sue! My mallet reflexes are warmed up!
- _If jordan is along:_
  - • **Jordan:** I'm still trying to figure out the claw machine physics, Poppy.
  - • **Poppy:** Pick plushes from the top of the heap first, Jordan!
- • **Choice:** Ask for her secret arcade trick
  - • **Poppy:** In the claw machine, grab the top plushies before digging for the bottom ones! And in Comet Cruise, nudge early around wobbling rocks!
  - _If stickers >= 5:_
    - • **Poppy:** With <stickers> critter stickers, your rhythm checks must be unstoppable!
- • **Choice:** Check her ticket tally
  - • **Poppy:** I'm only three tickets away from trading at Mr. Pip's counter! [if tickets > 0: Looks like you've got <tickets> tickets saved up too! / otherwise: Try a round of Skee-Ball and watch those tickets pour out!]
- _Token tip:_
- • **Poppy:** Hey, arcade pros always share spare coins! Take ten shiny tokens from my lucky coin cup, Fae! _(gift coins 10)_
- • **Fae:** Sweet! Thanks a million, Poppy!

### Npc clara (Mountain Lodge)

- _If lanternOn:_
  - • **Clara:** Oh, my! That soft violet lantern makes my knitted stripes shimmer like mountain auroras!
- _If hooded-kid is calm:_
  - • **Clara:** The whole lodge feels like a warm hug now that Milo and all the valley critters are resting easy, Fae!
- _If not areaCalm:_
  - • **Clara:** Oh dear, stay close to the hearth! Something fizzy is rustling outside the lodge porch!
- _If bossesCalmed >= 4:_
  - • **Clara:** Word travels fast up Pinecone Pass! With <bossesCalmed> major calm-downs behind you, everyone here raises a cocoa mug to you!
- _Otherwise:_
  - • **Clara:** Welcome inside Pinecone Lodge, dear! Pull up a stool near Otis and let the crackling fireplace warm your mittens!
- _If sue is along:_
  - • **Sue:** Your knitted scarves are way warmer than my harbor raincoat, Clara!
  - • **Clara:** I'll knit you a sea-blue striped one next, Sue!
- _If jordan is along:_
  - • **Jordan:** Clara makes the best pine-berry tea on the whole mountain, Fae!
  - • **Clara:** Always a hot kettle waiting whenever you drop by, Jordan!
- _If shared snack:_
  - • **Clara:** Thank you again for sharing that delicious snack by the fire, Fae! Best tea companion in the pass!
- • **Choice:** Ask about her knitting
  - • **Clara:** I'm knitting cozy striped scarves for Mrs. Flurry, Otis, and every snowy explorer who braves Pinecone Pass!
  - _If stickers >= 5:_
    - • **Clara:** And with <stickers> calm-down stickers in your book, you've brought warmth to half the valley!
- • **Choice:** Ask about Pinecone Lodge
  - • **Clara:** Otis tells fireside tales while Mrs. Flurry keeps the cocoa kettle singing. Even the little lodge hamster loves the cozy quiet!
- • **Choice:** Share a cozy snack! _(if snacks > 0 and not shared snack)_
- _Shared snack:_
- • **Fae:** Here, Clara! Would you like to share a cozy snack by the hearth? _(feed snack 1)_
- • **Clara:** Oh, how thoughtful, Fae! A crunchy snack pairs wonderfully with hot lodge tea!
- • **Clara:** Please tuck these eight shiny coins into your explorer pouch with my warmest thanks! _(gift coins 8)_

### Npc bramble (Cliffside Trail)

- _If lanternOn:_
  - • **Bramble:** Whoa, trail lantern! That violet glow picks out rare silver moss right along the cliff rocks!
- _If hooded-kid is calm:_
  - • **Bramble:** Every bend from Bubblegum Bay up to Pinecone Pass is humming peaceful again! Tell Milo he's welcome on our ridge hikes anytime!
- _If not areaCalm:_
  - • **Bramble:** Watch your boots on the gravel, Fae! A fizzy critter is zipping right around the cliff switchbacks!
- _If gull is calm:_
  - • **Bramble:** Hooray! With that lookout gull settled down, Hiker Lark and I can hear the canyon songbirds clear down to the surf!
- _Otherwise:_
  - • **Bramble:** Howdy, trailblazer! Welcome to Cliffside Trail! I keep the signposts tidy and pack extra trail maps for hikers!
- _If sue is along:_
  - • **Sue:** You can spot every fishing boat in Bubblegum Bay from up here, Bramble!
  - • **Bramble:** Sure can, Sue! Best coastal overlook in Cloverhollow!
- _If jordan is along:_
  - • **Jordan:** Bramble showed me the quickest clover shortcut up to Pinecone Pass!
  - • **Bramble:** And Jordan still beats my ridge time by two minutes flat!
- • **Choice:** Ask about the Cliffside Trail
  - • **Bramble:** Hiker Lark tracks the songbirds down near the signpost while I check the upper switchback toward Pinecone Pass.
  - _If stickers >= 4:_
    - • **Bramble:** With <stickers> critter stickers already, you're a natural trail ranger, Fae!
- • **Choice:** Ask if he spotted anything unusual
  - _If hooded-kid is calm:_
    - • **Bramble:** Just cheerful bunnies, calm squirrels, and neighbors waving across the ridge!
  - _Otherwise:_
    - • **Bramble:** Earlier a kid in a purple hood sprinted uphill faster than a startled jackrabbit, trailing fizzy purple sparkles!
- _Ridge gift:_
- • **Bramble:** Any explorer who helps keep the valley trails calm deserves a ridge-walker's bonus!
- • **Bramble:** Take ten shiny coins and a crunchy trail snack from my pack, Fae! _(gift coins 10, gift snack 1)_
- • **Fae:** Awesome, thanks Bramble!

### Npc gemma (Crystal Cavern)

- _If lanternOn:_
  - • **Gemma:** OH! Shine your lantern right over this wall! Every tiny quartz vein lights up like purple starlight!
- _If hooded-kid is calm:_
  - • **Gemma:** The cavern crystals chime so sweetly now! Professor Pebble says we should show Milo the glowing prism arch sometime!
- _If not areaCalm:_
  - • **Gemma:** Careful near the stream, Fae! Fizzy bats and crystal moles are echoing extra loud in here!
- _If cavern bridge lit:_
  - • **Gemma:** WHOA! You lit the fairy mural and raised the crystal stepping stones! Best geological miracle ever!
- _Otherwise:_
  - • **Gemma:** Hi, Fae! I'm helping Professor Pebble map every humming quartz cluster inside Crystal Cavern!
- _If sue is along:_
  - • **Sue:** That underground spring is almost as turquoise as Bubblegum Bay, Gemma!
  - • **Gemma:** And it sparkles twice as bright under Fae's lantern, Sue!
- _If jordan is along:_
  - • **Jordan:** Wait till you hear the golden star chime ring across the grotto, Gemma!
  - • **Gemma:** I've got my notebook open and ready to sketch the soundwaves, Jordan!
- • **Choice:** Ask about the cavern crystals
  - • **Gemma:** Purple quartz hums low, teal crystals ring bright, and golden clusters chime right along with a flute!
  - _If bossesCalmed >= 2:_
    - • **Gemma:** With <bossesCalmed> major calm-downs logged, even the crystal moles trust your footsteps!
- • **Choice:** Compare Star Gem notes
  - _If gem count > 0:_
    - • **Gemma:** You've already discovered <gem count> Star Gems?! Plus <stickers> critter stickers? You're a legend in Professor Pebble's logbook!
  - _Otherwise:_
    - • **Gemma:** Professor Pebble says seven Star Gems hide across Cloverhollow, and one glints right inside this cavern's far eastern pocket!
- _Crystal gift:_
- • **Gemma:** Whoa, you're a real-life cavern explorer! Here are twelve shiny coins from my geology jar! _(gift coins 12)_
- • **Fae:** Whoa, thanks Gemma!

### Npc bert (East Hall)

- _If lanternOn:_
  - • **Custodian Bert:** Well I'll be! That purple lantern spots stray glitter and invisible chalk marks faster than my best dustpan!
- _If hooded-kid is calm:_
  - • **Custodian Bert:** Not a single smudge of purple fizz left on the linoleum! And Milo even offered to help me stack chairs after school!
- _If not areaCalm:_
  - • **Custodian Bert:** Hold onto your backpack, Fae! Fizzy paint splashes are bouncing right down East Hall!
- _If art open:_
  - • **Custodian Bert:** Ms. Rowan's Art Room is spotless and back open! Maya and Theo already have the clay table humming!
- _If recess:_
  - • **Custodian Bert:** Nice and quiet in East Hall while Leo and the class run around outside for recess!
- _Otherwise:_
  - • **Custodian Bert:** Howdy, Fae! Custodian Bert here, keeping Cloverhollow School's hallways shiny enough to see your smile in!
- _If sue is along:_
  - • **Sue:** Your hallway floor shines brighter than a polished boat deck, Bert!
  - • **Custodian Bert:** Haha, high praise from a Bubblegum Bay sailor, Sue!
- _If jordan is along:_
  - • **Jordan:** Sorry if we tracked any pinecone dust in from the pass, Custodian Bert!
  - • **Custodian Bert:** No worries at all, Jordan! Adventures leave a few footprints, that's what brooms are for!
- • **Choice:** Ask about East Hall
  - • **Custodian Bert:** Gym doors on the west, Ms. Willow's Music Room in the middle, and Ms. Rowan's Art Room down east!
  - _If stickers >= 4:_
    - • **Custodian Bert:** With <stickers> critter stickers already, you've calmed more critters than I've swept chalk erasers!
- • **Choice:** Ask if he saw anyone rush past
  - _If hooded-kid is calm:_
    - • **Custodian Bert:** Just cheerful students heading to art and music! Best sound in the whole building!
  - _Otherwise:_
    - • **Custodian Bert:** Somebody in a purple hood zoomed past my broom cart leaving fizzy purple sneaker prints that popped like soda bubbles!
- _Hall gift:_
- • **Custodian Bert:** Thanks for helping keep our school calm and bright, Fae! Take nine shiny coins I found beneath the lost-and-found bench! _(gift coins 9)_
- • **Fae:** Aw, thank you, Custodian Bert!

### Npc theo (Art Room)

- _If lanternOn:_
  - • **Theo:** WHOA! Your purple lantern makes my ceramic glaze samples glow neon right on the work table!
- _If hooded-kid is calm:_
  - • **Theo:** Milo asked if I'd teach him how to sculpt a tiny clay frog next art class! Having everyone back together is the best!
- _If not areaCalm:_
  - • **Theo:** Eep! Hold the clay table steady! Fizzy shakes might topple my tiny turtle!
- _Otherwise:_
  - • **Theo:** Hi, Fae! Thanks for helping Ms. Rowan calm down so Maya and I could get back to our clay and easels!
- _If sue is along:_
  - • **Sue:** Could you sculpt a tiny clay bluebird or harbor crab next, Theo?
  - • **Theo:** Ooh, a clay harbor crab with tiny pinchers! Adding it to my list, Sue!
- _If jordan is along:_
  - • **Jordan:** Those miniature pine-tree stamps on your pottery look awesome, Theo!
  - • **Theo:** Thanks, Jordan! I pressed real Pinecone Pass needles into the soft clay!
- _If npc wren.sketch complete:_
  - • **Theo:** Maya told me you helped Wren finish the Field Compendium! I'm already sculpting a tiny crystal quartz and four-leaf clover bowl to celebrate!
- • **Choice:** Look at Theo's clay sculptures
  - • **Theo:** I'm making a miniature set of every calm critter in Cloverhollow! [if stickers >= 6: With <stickers> stickers in your album, you've given me a whole gallery to sculpt! / otherwise: Show me every new critter you befriend!]
- • **Choice:** Ask about working with Maya
  - • **Theo:** Maya paints the bright watercolor backdrops and I sculpt the tiny clay critters to stand in front! Teamwork makes the coolest art shows!
- _Studio gift:_
- • **Theo:** You inspired a whole shelf of calm-critter sculptures, Fae! Take ten shiny studio coins and a crunchy art-room snack! _(gift coins 10, gift snack 1)_
- • **Fae:** Whoa, thank you, Theo!

### Npc marigold (Cloverhollow Grocery Market)

- _If lanternOn:_
  - • **Mrs. Marigold:** Oh, my stars! That violet lantern makes Grocer Pippin's berry barrel shimmer like velvet jewels!
- _If hooded-kid is calm:_
  - • **Mrs. Marigold:** Oh, Fae, sweetheart! Ever since you helped Milo feel right at home with everyone, the whole plaza has been stopping by for celebratory berry pies and crisp orchard apples!
- _If market note read:_
  - • **Mrs. Marigold:** Grocer Pippin told me you spotted that secret lavender orchard tip near the jam shelves! What a sharp explorer's eye you have, Fae!
- _Otherwise:_
  - • **Mrs. Marigold:** Well hello there, Fae! Nothing beats wandering down these pine shelves while Grocer Pippin stacks fresh red apples and meadow berries!
- _If sue is along:_
  - • **Sue:** Mrs. Marigold! Think Grocer Pippin saved a jar of those crunchy Fish Crackers for my dock snacks?
  - • **Mrs. Marigold:** Front shelf, Sue dear, baked nice and crisp for you and your seaside friends!
- _If jordan is along:_
  - • **Jordan:** Those wild berries smell almost as sweet as the strawberries from our clubhouse deck, Mrs. Marigold!
  - • **Mrs. Marigold:** Why, thank you, Jordan! You and Fae have quite the green thumb up in Whispering Woods!
- _If treats > 0:_
  - • **Mrs. Marigold:** Ooh, I can smell lovely critter treats tucked in your backpack! You're ready to brighten any furry friend's mood!
- • **Choice:** Ask about Grocer Pippin's best produce
  - • **Mrs. Marigold:** Orchard Apples are a dream for sweet meadow, hill, and cavern critters, while Fish Crackers make every bay and pond friend wiggle with delight!
  - _If stickers >= 5:_
    - • **Mrs. Marigold:** With <stickers> calm friends in your sticker album, you probably know every critter's favorite snack by heart!
- • **Choice:** Ask what Mrs. Marigold is baking
  - _If hooded-kid is calm:_
    - • **Mrs. Marigold:** A giant four-berry celebration tart for you, Sue, Jordan, and Milo! Cloverhollow has so much to cheer about!
  - _Otherwise:_
    - • **Mrs. Marigold:** Wild meadow berry hand pies! The berries in Pippin's barrel are plump and sweet, just right for a cozy kitchen tray.
- • **Choice:** Help Mrs. Marigold pick a ripe orchard apple _(if not basket treat)_
- _Basket treat:_
- • **Mrs. Marigold:** Oh, bless your kind heart, Fae! You picked the glossiest red apple in the whole crate!
- • **Mrs. Marigold:** Please take this crisp Orchard Apple treat and six shiny market coins as my thank-you! _(gift treat orchard-apple 1, gift coins 6)_
- • **Fae:** Ooh, thank you so much, Mrs. Marigold!

### Npc danny (Sweet Scoop Ice Cream Parlor)

- _If lanternOn:_
  - • **Danny:** WHOA! Your purple blacklight makes the pastel gelato tubs glow like cosmic neon space scoops!
- _If hooded-kid is calm:_
  - • **Danny:** Fae! You're a total legend! Scooper Penny let Milo and me design a Victory Rainbow Dream Sundae to celebrate you calming the whole forest!
- _If parlor note read:_
  - • **Danny:** No way! You found the Secret Sundae Club glow doodle by the curved gelato case?! That officially makes you top-tier parlor royalty!
- _Otherwise:_
  - • **Danny:** Hey, Fae! Pull up a stool! Scooper Penny's crispy waffle cones smell SO amazing right now!
- _If sue is along:_
  - • **Sue:** Danny! Tell me Mint Cloud Chip didn't run out before I got here!
  - • **Danny:** Relax, Sue! Penny just wheeled out a giant fresh tub with extra cocoa sprinkles!
- _If jordan is along:_
  - • **Jordan:** Have you tried the Warm Honey Caramel Dream Sundae yet, Danny? Best mountain-explorer fuel around!
  - • **Danny:** Ooh, YES! Two scoops of caramel plus a crispy cone is unbeatable, Jordan!
- _If treats > 0:_
  - • **Danny:** Whoa, nice! You're already carrying critter treats! Every critter in Cloverhollow flips for Berry Swirl Cones!
- • **Choice:** Ask Danny's favorite Dream Sundae flavor
  - • **Danny:** Tough call between Strawberry Swirl and Cozy Cocoa Sundae with fluffy marshmallows! Penny says Berry Swirl Cones even cheer up the grumpiest shopkeepers!
  - _If bossesCalmed >= 2:_
    - • **Danny:** Heard you already calmed <bossesCalmed> big valley troubles, so you definitely deserve a triple scoop!
- • **Choice:** Ask about the Secret Sundae Club
  - _If hooded-kid is calm:_
    - • **Danny:** We just made you, Sue, Jordan, and Milo honorary VIPs of the Secret Sundae Club! Extra sprinkles forever!
  - _Otherwise:_
    - • **Danny:** Scooper Penny keeps a super-secret sundae doodle tucked near the gelato case, and rumor says only a purple glow reveals it!
- • **Choice:** Trade ice-cream flavor tips with Danny _(if not scoop bonus)_
- _Scoop bonus:_
- • **Danny:** Wait, strawberry swirl WITH crunchy honey drizzle?! That's genius, Fae! I'm telling Scooper Penny right away!
- • **Danny:** Here, take my spare Berry Swirl Cone treat and six lucky parlor coins for the pro scoop tip! _(gift treat berry-cone 1, gift coins 6)_
- • **Fae:** Awesome, thanks, Danny!

### Toby lullaby prompt

- • **Choice:** Ask about his sleepy town-square lullaby _(if not lullaby quest)_
- • **Choice:** Check Lullaby notes (<lullaby count>/3) _(if lullaby quest)_
- • **Choice:** Save me a cinnamon bun, Toby!
  - • **Toby:** You got it, Fae! Extra icing swirl!

### Toby lullaby

- _Start:_
- • **Toby:** WHOA, hold on, Fae! Is that Ms. Willow's Harmony Flute?!
- • **Toby:** I'm trying to write a super-cozy Sleepy Cloverhollow Lullaby for bedtime in the town square, so even the bounciest critters can nap peacefully!
- • **Toby:** I just need three real valley echoes: play your Harmony Flute by the Plaza Fountain garden, the Meadow Park Pond reeds, and the Whispering Woods Echo Stone!
- • **Toby:** Just press your flute near each spot (or check the singing stones), jot down the notes, and bring all three back to me!
- • **Fae:** Ooh, a town-square bedtime lullaby! I'll collect all three valley notes, Toby!
- _Progress:_
- • **Toby:** Awesome! You've already caught <lullaby count> of 3 Sleepy Lullaby echoes!
- _If not lullaby note plaza:_
  - • **Toby:** Play your Harmony Flute near the echoing garden stone southeast of Cloverhollow Plaza's fountain!
- _If not lullaby note park:_
  - • **Toby:** Try playing your Harmony Flute by the quiet reed bank beside Meadow Park's pond!
- _If not lullaby note woods:_
  - • **Toby:** And play a soft note by the mossy Echo Stone in Whispering Woods!
- • **Fae:** On it, Toby! Flute at the ready!
- _Complete:_
- • **Toby:** WAIT A SECOND! Water-chime blue, pond-reed green, AND pine-breeze gold?!
- • **Fae:** Toby hums the three notes together while Fae plays them softly on her Harmony Flute!
- • **Toby:** Doo-daa-diii... WHOA, even my eyelids got cozy! Maddie's already yawning!
- _If maddie is along:_
  - • **Maddie:** Mrrrow-yaaaawn... Maddie stretches both front paws and curls her tail happily!
- • **Toby:** That's officially the Cloverhollow Sleepy Lullaby! Take twenty-five coins, an Orchard Apple treat, and a cafe snack for co-writing it with me! _(gift coins 25, gift treat orchard-apple 1, gift snack 1)_
- • **Fae:** Best band in Cloverhollow, Toby!

### Lullaby plaza (Town plaza)

- • **Fae:** A smooth carved garden stone near the plaza fountain hums faintly with the sound of splashing water.
- _If not has flute:_
  - • **Fae:** If I had a musical instrument, I bet this stone would echo the prettiest melody!
- • **Choice:** Play the Harmony Flute here!
  - • **Fae:** Fae plays a gentle bluebell melody on her Harmony Flute beside the fountain garden!
  - • **Fae:** Ping-loo-laa! The water drops echo back a sleepy, sparkling lullaby chord! (<lullaby count>/3 notes captured!)
  - _If lullaby count >= 3:_
    - • **Fae:** That's all three valley lullaby notes! Let's bring the tune back to Toby in Meadow Park!
- • **Choice:** Listen quietly for now
- _After:_
- • **Fae:** The plaza fountain stone hums back the cozy blue water-chime note from Toby's Sleepy Lullaby.

### Lullaby park (Meadow Park)

- • **Fae:** Soft cattail reeds along the Meadow Park pond sway like tiny wind chimes in the afternoon breeze.
- _If not has flute:_
  - • **Fae:** They sound like they're waiting for a flute melody to answer them!
- • **Choice:** Play the Harmony Flute here!
  - • **Fae:** Fae plays a warm meadow note on her Harmony Flute by the quiet pond bank!
  - • **Fae:** Hummm-shhh-laa! The pond reeds whisper back a sleepy emerald harmony! (<lullaby count>/3 notes captured!)
  - _If lullaby count >= 3:_
    - • **Fae:** All three lullaby echoes captured! Time to share the finished song with Toby in Meadow Park!
- • **Choice:** Listen quietly for now
- _After:_
- • **Fae:** The Meadow Park pond reeds sway gently in rhythm with the sleepy emerald harmony.

### Lullaby woods (The Whispering Woods)

- • **Fae:** A mossy hollow Echo Stone sits beneath the tall pines of Whispering Woods, catching every hush of wind.
- _If not has flute:_
  - • **Fae:** The forest canopy sounds like a wooden music box waiting for a flute!
- • **Choice:** Play the Harmony Flute here!
  - • **Fae:** Fae plays a soft, dreamy lullaby note on her Harmony Flute under the whispering pines!
  - • **Fae:** Wooo-laaa-hmm! Golden pine needles shimmer as the woods echo a warm bedtime chord! (<lullaby count>/3 notes captured!)
  - _If lullaby count >= 3:_
    - • **Fae:** That's all three valley echoes! Let's take our Sleepy Lullaby straight back to Toby in Meadow Park!
- • **Choice:** Listen quietly for now
- _After:_
- • **Fae:** The mossy Echo Stone hums quietly beneath the pines, holding its warm bedtime harmony.

### Bea spice run

- • **Chef Bea:** Oh, sweetie, I've been dreaming up a brand-new Cloverhollow Festival pastry that celebrates every corner of our valley!
- • **Chef Bea:** To bake my Three-Biome Cloverhollow Tart, I need three fresh ingredients straight from the wilds:
- • **Chef Bea:** Pink Coastal Sea-Salt from Bubblegum Bay's southern shore, Alpine Pine-Sugar from Pinecone Pass's eastern snowbank, and Woodland Mint from Whispering Woods!
- • **Chef Bea:** If you gather all three on your travels, I'll bake the first golden batch just for your crew!
- • **Fae:** Ooh, a Three-Biome Festival Tart! I'll forage every single flavor, Chef Bea!
- _Progress:_
- • **Chef Bea:** Let's check your spice satchel: <valley spice count> of 3 regional festival ingredients gathered so far!
- _If not valley spice salt:_
  - • **Chef Bea:** Check the sunny tide stones on the south shore of Bubblegum Bay for sparkling Coastal Sea-Salt!
- _If not valley spice pine:_
  - • **Chef Bea:** Look along the frosted eastern pine bank at Pinecone Pass for sweet Alpine Pine-Sugar!
- _If not valley spice mint:_
  - • **Chef Bea:** And sniff near the mossy west clearing of Whispering Woods for fresh Woodland Mint!
- • **Fae:** I'll bring back the whole spice rainbow, Chef Bea!
- _Complete:_
- • **Chef Bea:** OH MY STARS! Sparkling sea-salt, frosted pine-sugar, AND crisp woodland mint, fresh as morning dew!
- • **Chef Bea:** Stand back, sweetie, the Bon Appetit oven is working pure Cloverhollow magic!
- • **Fae:** A golden, flaky Three-Biome Cloverhollow Tart slides out of the oven smelling like sea breeze, snowy cocoa, and sweet forest clover!
- _If sue is along:_
  - • **Sue:** Wait, salty-sweet crust AND fresh mint glaze?! Chef Bea, you're a culinary wizard!
- _If jordan is along:_
  - • **Jordan:** That pine-sugar crunch tastes just like sunrise on Pinecone Pass!
- • **Chef Bea:** Here is your chef's honor reward: thirty shiny coins, two warm festival tart snacks, and a jar of Sunberry Nectar! _(gift coins 30, gift snack 2, gift treat sunberry-nectar 1)_
- • **Fae:** Thank you, Chef Bea! Best pastry in the whole valley!

### Spice sea salt (Bubblegum Bay)

- • **Fae:** Glistening pink-and-white sea-salt crystals sparkle in a sun-baked hollow along Bubblegum Bay's shore!
- _If not (valley spice quest or spice returned):_
  - • **Fae:** They smell crisp like ocean spray! Bet Chef Bea at Bon Appetit Cafe could bake wonders with these once her kitchen is back on track.
- • **Fae:** Fae scoops a tidy paper packet of sparkling Coastal Sea-Salt for Chef Bea! (<valley spice count>/3 festival spices!)
- _If valley spice count >= 3:_
  - • **Fae:** That's all three regional spices! Back to Chef Bea at Bon Appetit Cafe for the Festival Tart!
- _After:_
- • **Fae:** Tiny pink sea-salt crystals continue drying in the warm Bubblegum Bay sun.

### Spice pine sugar (Pinecone Pass)

- • **Fae:** Sweet, frosted amber pine-sugar droplets glint like tiny icicles along an eastern pine bank in Pinecone Pass!
- _If not (valley spice quest or spice returned):_
  - • **Fae:** Smells like winter caramel and pine needles! Chef Bea at Bon Appetit Cafe would flip for this once she's baking again.
- • **Fae:** Fae wraps a cozy scoop of frosted Alpine Pine-Sugar in wax paper for Chef Bea! (<valley spice count>/3 festival spices!)
- _If valley spice count >= 3:_
  - • **Fae:** All three regional spices gathered! Time to head back to Chef Bea at Bon Appetit Cafe!
- _After:_
- • **Fae:** Snow-dusted pine boughs smell faintly of sweet mountain sugar.

### Spice woodland mint (The Whispering Woods)

- • **Fae:** Tufts of bright emerald Woodland Mint sprout beside a mossy stone in Whispering Woods, smelling cool and sweet!
- _If not (valley spice quest or spice returned):_
  - • **Fae:** Ooh, what a cozy peppermint scent! Chef Bea at Bon Appetit Cafe would love these leaves once her spice rack is ready.
- • **Fae:** Fae picks a fragrant bundle of fresh Woodland Mint leaves for Chef Bea! (<valley spice count>/3 festival spices!)
- _If valley spice count >= 3:_
  - • **Fae:** That's all three valley spices! Let's bring them to Chef Bea at Bon Appetit Cafe!
- _After:_
- • **Fae:** Fresh woodland mint leaves sway in the shady Whispering Woods breeze.

## Shops

### Bakery (Town plaza)

- • **Baker:** The bakery smells like warm cinnamon buns.
- _If coins < 5:_
  - • **Baker:** You need 5 coins for a snack. Keep exploring!
- • **Choice:** Buy a snack for 5 coins
  - • **Baker:** A fresh snack, wrapped up just for you! _(buy snack 5)_
- • **Choice:** Not now
  - • **Baker:** No rush! Come back when you're hungry.

### Grocery (Town plaza)

- • **Grocer:** Fresh orchard apples and crunchy fish crackers! Every critter has a favourite.
- _If coins < 8:_
  - • **Grocer:** Treats are 8 coins each. Come back after calming a few critters!
- • **Choice:** Orchard Apple (8 coins) _(if coins >= 8)_
  - • **Grocer:** Crisp orchard slices, packed in paper! Meadow and forest critters love these. _(buy -treat: orchard-apple 8)_
- • **Choice:** Fish Cracker (8 coins) _(if coins >= 8)_
  - • **Grocer:** Crunchy fish crackers, fresh from the jar! Pups, cats, and beach critters adore them. _(buy -treat: fish-cracker 8)_
- • **Choice:** Clover Wake-Up Tea (18 coins) _(if coins >= 18)_
  - • **Grocer:** Steaming clover-mint tea, sealed warm in a thermos! Revives any resting friend right back into the fight. _(buy -treat: wake-up-tea 18)_
- • **Choice:** Clubhouse Garden Seeds! _(if clubhouse claimed)_
- • **Choice:** Not now
  - • **Grocer:** Stop by whenever your backpack needs a treat!

### Ice cream (Town plaza)

- • **Scoops:** Welcome to Cloverhollow Scoops! Nothing calms a fizzy day like ice cream.
- _If coins < 10:_
  - • **Scoops:** A Berry Swirl Cone is 10 coins, and a Cozy Cocoa Sundae is 12. See you soon!
- • **Choice:** Berry Swirl Cone (10 coins) _(if coins >= 10)_
  - • **Scoops:** One double-scoop Berry Swirl Cone! Folks around town can't resist it. _(buy -treat: berry-cone 10)_
- • **Choice:** Cozy Cocoa Sundae (12 coins) _(if coins >= 12)_
  - • **Scoops:** A warm Cozy Cocoa Sundae with marshmallows! Winter friends go wild for this. _(buy -treat: cocoa-sundae 12)_
- • **Choice:** Not now
  - • **Scoops:** Keep cool out there, Fae!

### Dad (Bon Appetit Café)

- • **Dad:** Hey there, kiddo! Caught me sneaking a fresh cinnamon bun before work.
- • **Dad:** How are Mom and baby Oliver holding up this morning? Still trying to eat his own socks?
- • **Fae:** He almost got one in his mouth before breakfast!
- • **Dad:** Sounds like our little guy. Hey, I'm glad you've been carrying that notebook everywhere, Fae.
- • **Dad:** Your mom and I gave you that journal so you'd always have your own special adventures, even with baby Oliver keeping the house busy.
- • **Dad:** Here, take an extra cinnamon bun for your backpack. _(gift snack 1)_
- • **Dad:** And ten shiny coins in case you spot something fun in town! _(gift coins 10)_
- _Again:_
- _If milo revealed:_
  - • **Dad:** Mom told me you brought Milo right back to himself under the Ancient Tree.
  - • **Dad:** That's my Fae. Brave, kind, and never giving up on a friend!
- _If gem reward all:_
  - • **Dad:** Grandpa Barnaby told the whole cafe you found all seven Star Gems across the valley!
  - • **Dad:** Wait till Oliver's old enough to hear your treasure-hunting stories!
- _If sanctuary reward 14:_
  - • **Dad:** Whoa, Ranger Fern wove you a real Sanctuary Clover Wreath? It smells like sunshine!
  - • **Dad:** Every critter in Cloverhollow sure is lucky to have you, kiddo.
- _If buster reward:_
  - • **Dad:** Look at Cloverhollow's official Star-Line Explorer! Buster was beaming about your stamps!
  - • **Dad:** Save me a story from the coast and the mountains for dinner tonight, okay?
- _If sue compass and jordan clover:_
  - • **Dad:** You visited Sue's beach cottage and Jordan's mountain cabin? What a crew you've got!
  - • **Dad:** Sounds like your journal is bursting with memories already, kiddo!
- _If has lantern:_
  - • **Dad:** Whoa, is that Jordan's hiking lantern? Look at my brave explorer, lighting up the whole valley!
  - • **Dad:** Save me a story for dinner tonight, okay kiddo?
- _If clubhouse claimed:_
  - • **Dad:** Mom told me you and your friends fixed up a real woodland clubhouse!
  - • **Dad:** I'm so proud of you, kiddo. Don't forget to snack between adventures!
- _Otherwise:_
  - • **Dad:** Have a great day at school and around town, kiddo!
  - • **Dad:** If you ever need a break, Bon Appetit's cocoa is always warm.

### Chef bea (Bon Appetit Café)

- _If taco-chef is calm:_
  - • **Chef Bea:** Chef Mateo and I have been trading Star Cinnamon and taco spice notes all week!
  - • **Chef Bea:** Cloverhollow's kitchens have never smelled happier, all thanks to you!
- _If buster reward:_
  - • **Chef Bea:** I've been baking extra travel buns for Buster's Star-Line riders, Star-Line Explorer!
  - • **Chef Bea:** Nothing pairs better with a window seat than warm Star Cinnamon!
- _If bay boat charm:_
  - • **Chef Bea:** I heard you rowed a pastel boat out to Bubblegum Bay's sunny cove!
  - • **Chef Bea:** Sea air works up a big appetite, so my Star Cinnamon tray is fresh for you!
- _Otherwise:_
  - • **Chef Bea:** Welcome back, Fae! My Star Cinnamon buns are rising golden and tall thanks to you!
- _Ask spice:_
- • **Chef Bea:** Welcome to Bon Appetit Cafe, sweetie! Pull up a chair anytime.
- • **Chef Bea:** I was all set to bake a fresh tray of my famous Star Cinnamon buns, except a fizzy little raccoon zipped right past the pastry window this morning!
- • **Chef Bea:** It snatched my shiny Star Cinnamon tin and dropped it somewhere out in Meadow Park while tearing across the grass.
- • **Chef Bea:** If you spot a sparkly spice tin out by the picnic blanket in Meadow Park, would you bring it home to me?
- • **Fae:** You got it, Chef Bea!
- _Remind spice:_
- • **Chef Bea:** Any luck spotting my shiny Star Cinnamon tin out in Meadow Park, Fae?
- • **Chef Bea:** That fizzy raccoon zoomed right past the picnic blanket, so check the clover near it!
- _Return spice:_
- • **Chef Bea:** Oh my stars, you found my Star Cinnamon tin! Not even a single dent!
- • **Chef Bea:** You saved the whole morning bake, Fae! Here, take two fresh Star Cinnamon buns for the trail. _(gift snack 2)_
- • **Chef Bea:** And fifteen coins for being Cloverhollow's finest helper! _(gift coins 15)_
- • **Chef Bea:** Oh, and one more thing: my golden Bon Appetit Star Pin! Keep it safe with your favorite adventure treasures.
- • **Fae:** Whoa, it smells like warm cinnamon! I'll keep it in our clubhouse chest!
- _Cafe shop:_
- _If coins < 5:_
  - • **Chef Bea:** Fresh cinnamon buns are 5 coins apiece whenever your backpack needs a snack!
- • **Choice:** Buy a warm cinnamon bun (5 coins) _(if coins >= 5)_
  - • **Chef Bea:** One warm, swirly cinnamon bun, wrapped in wax paper just for you! _(buy snack 5)_
- • **Choice:** Ask about the Valley Spice Run _(if spice returned and (visited pass or jordan joined) and not valley spice done)_
- • **Choice:** Bon Appetit Trail Basket — 50 coins (2 Brittle, 2 Taffy, 3 Snacks) _(if spice returned and coins >= 50)_
  - • **Chef Bea:** A ribbon-tied Bon Appetit Trail Basket packed with brittle, taffy, and three warm trail snacks! _(buy -basket: cafe-basket 50)_
- • **Choice:** Golden Valley Feast Basket — 75 coins (Sunberry, 2 Cones, 2 Brittle, 2 Snacks) _(if spice returned and coins >= 75)_
  - • **Chef Bea:** My grand Golden Valley Feast Basket, tucked with a shimmering Sunberry, cones, brittle, and warm snacks! _(buy -basket: valley-feast 75)_
- • **Choice:** Just saying hi!
  - • **Chef Bea:** Always a treat to see your smiling face, Fae! Come back anytime.
- • **Choice:** Deliver Town Sprout to cafe _(if errand sprout market and not errand sprout cafe)_

### Park spice tin (Meadow Park)

- • **Fae:** A sparkly little tin tucked in the clover by the picnic blanket. It smells amazing, like warm cinnamon and vanilla!
- _Collect:_
- • **Fae:** A sparkly little tin tucked in the clover by the picnic blanket, stamped "Bon Appetit Star Cinnamon"!
- • **Fae:** That's Chef Bea's missing spice tin! I'd better bring it right back to Bon Appetit Cafe.
- _After:_
- • **Fae:** Just soft green clover by the picnic blanket, still smelling faintly of warm cinnamon.

### Barnaby (Bon Appetit Café)

- • **Grandpa Barnaby:** Ah, hello there, young Fae! Nothing beats a quiet cup of chamomile tea at Bon Appetit.
- • **Grandpa Barnaby:** When I was your age, folks around Cloverhollow whispered storybook legends about the Ancient Tree deep in the woods, and a glowing crystal cavern tucked high in the snowy pass.
- _If hooded-kid is calm:_
  - • **Grandpa Barnaby:** And look at you now, bringing peace all the way to the Ancient Tree itself! The whole valley is humming again.
- _If bat is calm:_
  - • **Grandpa Barnaby:** You even ventured into that glowing mountain cavern and calmed a bat! Those old legends really are alive!
- _If owl is calm:_
  - • **Grandpa Barnaby:** Word reached town that you calmed the sleepy owl in Whispering Woods. That takes a steady heart!
- _If hamster is calm:_
  - • **Grandpa Barnaby:** I heard you helped a snowy hamster up at Pinecone Pass! Nothing warms a mountain trail like kindness.
- _If bluebird is calm:_
  - • **Grandpa Barnaby:** The breeze from Bubblegum Bay feels lighter already since you calmed that little bluebird!
- _If fountain-frog is calm:_
  - • **Grandpa Barnaby:** Our town fountain sounds cheerful again since you sang to that grumpy frog!
- _Otherwise:_
  - • **Grandpa Barnaby:** If the town feels a little fizzy today, remember: a gentle song calms almost any ruffled feather.
- _If (bluebird is calm or hamster is calm or bat is calm or owl is calm) and not barnaby gift:_
  - • **Grandpa Barnaby:** Take these fifteen coins from an old storyteller, Fae. You've earned every single one keeping the valley peaceful! _(gift coins 15)_
- _If gem count >= 7 and not gem reward all:_
  - • **Grandpa Barnaby:** Well bless my teacup! You found ALL SEVEN Star Gems across Cloverhollow! Take these fifty coins for your grand treasure hunt! _(gift coins 50)_
  - • **Grandpa Barnaby:** And keep this Rainbow Star Geode for your clubhouse chest, along with a pair of warm snacks for the road! _(gift snack 2)_
- _If gem reward all and sanctuary reward 14:_
  - • **Grandpa Barnaby:** All seven Star Gems AND Ranger Fern's Sanctuary Clover Wreath! What a golden chapter!
- _If gem reward all and buster reward:_
  - • **Grandpa Barnaby:** A Rainbow Star Geode and Buster's Golden Star-Line Whistle? A true valley legend, Fae!
- _If gem reward all and sue compass and jordan clover:_
  - • **Grandpa Barnaby:** Sue's sea-glass compass, Jordan's pressed clover, and all seven Star Gems! Pure magic!
- _If gem count >= 3 and not gem reward 3:_
  - • **Grandpa Barnaby:** My word, you've already found <gem count> gleaming Star Gems! Here are fifteen coins to cheer you on! _(gift coins 15)_
  - • **Grandpa Barnaby:** Legend says seven Star Gems are tucked across Cloverhollow's lands, waiting for curious eyes and clever friends.
- _If gem count > 0:_
  - • **Grandpa Barnaby:** I hear you've gathered <gem count> of 7 Star Gems so far! Keep shining your lantern and bringing your animal friends along!
- _If star chart done:_
  - • **Grandpa Barnaby:** My restored Cloverhollow Star Chart hangs proud by my teacup thanks to your blacklight lantern, Fae!

### Bree (Sunberry Lane)

- • **Bree:** Heya, Fae! Catching a quick cocoa break between routes!
- • **Bree:** My Cloverhollow Star Bus loops right from the plaza's star sign out to Bubblegum Bay's sandy coast and all the way up to Pinecone Pass!
- _If has lantern or rode bus:_
  - • **Bree:** Psst, little mountain tip from your friendly bus driver: if you hike north past Pinecone Pass's cocoa stand, there's a snowy gap in the cliffs leading into Crystal Cavern!
  - • **Bree:** I've seen amethyst and gold lights glittering right through the archway. Bring a good lantern if you go peeking!
- _Otherwise:_
  - • **Bree:** Whenever you're ready to visit the beach or the snowy mountains, just head to the star sign in the plaza and hop aboard!
- _If milo revealed:_
  - • **Bree:** Word on my whole bus route is you helped Milo find his smile again! Best news all week!
- _If buster reward:_
  - • **Bree:** Buster showed off your full Star-Line Stamp Card in the break room! Welcome to the club!
- _If sanctuary visited:_
  - • **Bree:** Passengers keep raving about Ranger Fern's Wildlife Sanctuary meadow up above the hills!
- _If sue cottage visited and jordan cabin visited:_
  - • **Bree:** Cozy stops at Sue's beach cottage AND Jordan's mountain cabin? You're riding like a pro!
- _If sue cottage visited:_
  - • **Bree:** Sue's little beach cottage smells like sea salt and sunshine. Best stop near the coast!
- _If jordan cabin visited:_
  - • **Bree:** I always spot chimney smoke curling from Jordan's mountain cabin on my Pinecone Pass run!
- _If principal is calm:_
  - • **Bree:** Even Mr. Bell waved at my bus this morning without a megaphone! Town feels cozy again!

### Toby (Meadow Park)

- • **Toby:** Whoa, hey Fae! Just grabbed a cinnamon bun from the bakery, and the icing swirls are HUGE today!
- • **Toby:** I was just at the arcade trying to beat my record on Boop-a-Mole, Skee-Ball, and Comet Cruise!
- _If milo revealed:_
  - • **Toby:** Whoa, turns out those scribbled Star Racer initials belonged to Milo! Good thing you helped him out!
- _Otherwise:_
  - • **Toby:** Star Racer's top high score is still scribbled out in purple marker, which is super mysterious. Nobody knows whose initials were under there!
- • **Toby:** Oh, pro tip for calming fizzy critters: swing by the Grocery Market and Cloverhollow Scoops for Favourite Treats!
- • **Toby:** If you toss a critter its favorite treat in a calm-down, it calms down WAY faster than a regular snack!
- _If buster reward:_
  - • **Toby:** Whoa, you finished Buster's whole Star-Line Stamp Card?! That Golden Whistle is SO cool!
- _If sanctuary visited:_
  - • **Toby:** Wait, you found Ranger Fern's Wildlife Sanctuary?! I bet all those calm critters love pets!
- _If sue cottage visited and jordan cabin visited:_
  - • **Toby:** You got to hang out at Sue's beach cottage AND Jordan's cabin? Best hangout spots ever!
- _If sue cottage visited:_
  - • **Toby:** Sue invited you to her beach cottage? Her sea-glass lamp sounds like arcade neon, only cozier!
- _If jordan cabin visited:_
  - • **Toby:** Jordan's cabin up in Pinecone Pass sounds awesome! Bet the cocoa kettle never cools down!
- _If principal is calm:_
  - • **Toby:** Heard you calmed Mr. Bell down in the school hall! No more super-loud megaphone pop quizzes!
- _If lullaby done:_
  - • **Toby:** Half the plaza is humming our Sleepy Cloverhollow Lullaby already! Best flute duet partner ever, Fae!

### Cafe pastries (Bon Appetit Café)

- • **Fae:** Warm golden cinnamon rolls, flaky croissants, and berry tarts stacked under a gleaming glass dome!
- • **Fae:** Everything smells like butter, brown sugar, and a cozy Saturday morning.

### Cafe menu (Bon Appetit Café)

- • **Chalkboard:** TODAY'S SPECIALS: Star Cinnamon Buns, Honey Marshmallow Cocoa, Warm Apple Tarts, and Crispy Tacos on Tuesdays!
- • **Fae:** The little chalk drawings of steaming mugs are super cute.

### Cafe window (Bon Appetit Café)

- • **Fae:** Sunlight pours through the arched window, looking right out over Cloverhollow Plaza's fountain and flower boxes!
- • **Fae:** You can almost hear the water sparkling outside.

### Buster (Town plaza)

- • **Buster:** All aboard, kiddo! I'm Buster, driver of the Cloverhollow Star-Line!
- • **Buster:** My bus loops right from this star sign out to Bubblegum Bay's sandy beach and all the way up to Pinecone Pass's snowy pines.
- • **Buster:** Tell you what: take this Star-Line Stamp Card! Visit Bubblegum Bay's seaside stand for a wave stamp and Pinecone Pass's mountain stand for a pine stamp.
- • **Buster:** Bring me both stamps, and I've got my lucky Golden Star-Line Whistle plus a travel bonus waiting just for you!
- _If not club open:_
  - • **Buster:** We'll stay parked here until your clues point out of town, then just tap the star sign to hop aboard!
- • **Fae:** Deal! I'll fill the whole Star-Line Stamp Card!
- _If milo revealed:_
  - • **Buster:** Sunny Cloverhollow is sparkling from Alpine Summit to Starlight Island to the Wildlife Sanctuary!
- _Progress:_
- _If stamp bay:_
  - • **Buster:** Ooh, you've got the Bubblegum Bay wave stamp already! One more to go!
  - • **Buster:** Next stop is Pinecone Pass's mountain stand for the crisp pine stamp. Hop on at the star sign whenever the mountain route's open!
  - _If milo revealed:_
    - • **Buster:** Sunny Cloverhollow is sparkling from Alpine Summit to Starlight Island to the Wildlife Sanctuary!
- _If stamp pass:_
  - • **Buster:** Hey, look at that Pinecone Pass pine stamp! Only one stamp left!
  - • **Buster:** Swing by Bubblegum Bay's seaside stand for the wave stamp, then bring that full card right back to me!
  - _If milo revealed:_
    - • **Buster:** Sunny Cloverhollow is sparkling from Alpine Summit to Starlight Island to the Wildlife Sanctuary!
- • **Buster:** Still got two empty star squares on your Star-Line Stamp Card, kiddo!
- _If not club open:_
  - • **Buster:** Once your town clues open the road out to Bubblegum Bay, tap the star sign right here and we'll roll out to the coast and mountains!
- _Otherwise:_
  - • **Buster:** Visit Bubblegum Bay's seaside stand for a wave stamp and Pinecone Pass's mountain stand for a pine stamp, then come right back!
- _If milo revealed:_
  - • **Buster:** Sunny Cloverhollow is sparkling from Alpine Summit to Starlight Island to the Wildlife Sanctuary!
- _Complete:_
- • **Buster:** Whoa-ho! Let me take a peek at that Star-Line Stamp Card!
- • **Buster:** Both stamps, shiny as stars! You're an official Star-Line Explorer, Fae!
- • **Buster:** Here's twenty-five shiny coins for your travels... _(gift coins 25)_
- • **Buster:** ...two fresh road snacks for the backpack... _(gift snack 2)_
- • **Buster:** ...and my Golden Star-Line Whistle! Keep it safe in your clubhouse chest, kiddo!
- • **Fae:** Whoa, a real Golden Star-Line Whistle! Thanks, Buster!
- _After:_
- • **Buster:** All aboard anytime, Star-Line Explorer! Keep that Golden Star-Line Whistle shining bright!
- _If milo revealed:_
  - • **Buster:** Sunny Cloverhollow is sparkling from Alpine Summit to Starlight Island to the Wildlife Sanctuary!
- _If sanctuary visited:_
  - • **Buster:** Heard Ranger Fern's Sanctuary meadow is full of calm critters! Best detour in the valley!
- _If sue cottage visited and jordan cabin visited:_
  - • **Buster:** Stops at Sue's beach cottage AND Jordan's mountain cabin? You've mastered the whole Star-Line route!
- _If bay boat charm:_
  - • **Buster:** I spotted your pastel rowboat bobbing out in Bubblegum Bay from the coastal bus stop! Smooth sailing!
- _If clubhouse claimed:_
  - • **Buster:** Heard your crew fixed up a cozy woodland clubhouse too! Now that's first-class travel!
- _If has flute:_
  - • **Buster:** That wooden flute sounds sweeter than my morning bus horn, kiddo!
- _Otherwise:_
  - • **Buster:** Whenever you want sea air or mountain snow, just tap the star sign down by the southern bus bench!

### Grocer pippin (Cloverhollow Grocery Market)

- • **Grocer Pippin:** Well hello there, Fae! Welcome inside Cloverhollow Grocery Market!
- • **Grocer Pippin:** Every morning I pick crisp red apples out by the orchard fence and bake tiny crunchy fish crackers so every critter in the valley has a favourite snack.
- • **Grocer Pippin:** Here, take a complimentary Orchard Apple sample straight from the front crate! _(gift snack 1)_
- • **Fae:** Ooh, it smells so fresh and crunchy! Thank you, Grocer Pippin!
- • **Grocer Pippin:** Need any critter treats or trail snacks for your backpack today?
- _Again:_
- _If milo revealed:_
  - • **Grocer Pippin:** So happy Milo and the whole valley feel sunny and calm again, Fae! Fresh apples are waiting!
- _If sunberry harvests > 0:_
  - • **Grocer Pippin:** That glowing Golden Sunberry from your clubhouse garden is pure orchard magic, Fae! Welcome back!
- _If sanctuary reward 14:_
  - • **Grocer Pippin:** Word is Ranger Fern's meadow is brimming with calm critters! That makes an old grocer smile, Fae!
- _If buster reward:_
  - • **Grocer Pippin:** Well hello, official Star-Line Explorer! That Golden Whistle deserves our crispest orchard apples!
- _Otherwise:_
  - • **Grocer Pippin:** Welcome back to Cloverhollow Grocery Market, Fae! Fresh apples and crunchy crackers straight off the shelves!
- _Market shop:_
- _If coins < 5 and not (errand sprout active and not errand sprout market):_
  - • **Grocer Pippin:** Trail Snacks are 5 coins and critter treats are 8 coins apiece. Stop back in anytime your pockets jingle!
- • **Choice:** Orchard Apple — 8 coins (sweet critters love it!) _(if coins >= 8)_
  - • **Grocer Pippin:** Crisp orchard slices, wrapped in brown paper! Sweet critters in the meadows, hills, and caves adore these! _(buy -treat: orchard-apple 8)_
- • **Choice:** Fish Cracker — 8 coins (pond & bay friends love it!) _(if coins >= 8)_
  - • **Grocer Pippin:** Crunchy little fish crackers, warm from the jar! Pups, cats, and bay friends can't resist them! _(buy -treat: fish-cracker 8)_
- • **Choice:** Trail Snack — 5 coins _(if coins >= 5)_
  - • **Grocer Pippin:** One tidy trail snack wrapped up for the road! Happy exploring, Fae! _(buy snack 5)_
- • **Choice:** Cloverhollow Market Basket — 45 coins (2 Apples, 2 Crackers, 2 Snacks) _(if coins >= 45)_
  - • **Grocer Pippin:** One woven Cloverhollow Market Basket packed with crisp apples, crunchy crackers, and two trail snacks! _(buy -basket: market-basket 45)_
- • **Choice:** Clover Wake-Up Tea (18 coins) _(if coins >= 18)_
  - • **Grocer Pippin:** Steaming clover-mint tea from the apothecary shelf! Revives any resting friend right back into the fight. _(buy -treat: wake-up-tea 18)_
- • **Choice:** Clubhouse Garden Seeds! _(if clubhouse claimed)_
- • **Choice:** Just browsing!
  - • **Grocer Pippin:** Take your time! The jam shelves smell especially cozy today.
- • **Choice:** Pick up Town Sprout parcel _(if errand sprout active and not errand sprout market)_

### Garden seed stall

- • **Grocer Pippin:** Fresh biome seed packets for your Clubhouse planter beds! Every critter you calm helps them bloom.
- • **Choice:** Sunberry Seed — 6 coins (blooms in 2 calms) _(if coins >= 6)_
  - • **Grocer Pippin:** A sunny meadow Sunberry Seed packet! Plant it in your Clubhouse garden! _(buy -seed: sunberry 6)_
- • **Choice:** Bubblegum Mint Seed — 7 coins (blooms in 2 calms) _(if coins >= 7)_
  - • **Grocer Pippin:** Crisp Bubblegum Mint seeds straight from the bay breeze! _(buy -seed: bubblegum-mint 7)_
- • **Choice:** Snowdrop Clover Seed — 9 coins (blooms in 3 calms) _(if coins >= 9)_
  - • **Grocer Pippin:** Frost-kissed Snowdrop Clover seeds from Pinecone Pass! _(buy -seed: snowdrop-clover 9)_
- • **Choice:** Starlight Berry Seed — 10 coins (blooms in 3 calms) _(if coins >= 10)_
  - • **Grocer Pippin:** Rare shimmering Starlight Berry seeds from the Whispering Woods! _(buy -seed: starlight-berry 10)_
- • **Choice:** Maybe later
  - • **Grocer Pippin:** Happy gardening, Fae!

### Club workbench (Clubhouse)

- • **Fae:** Fae's cluttered Inventor Workbench! Blueprints, brass lenses, rainbow twine, and empty snack jars are ready for inventing.
- • **Choice:** Open Inventor Workbench
  - • **Fae:** Time to invent cozy magical snacks and tool upgrades!
- • **Choice:** Tend Magical Garden Beds
  - • **Fae:** Let's check on our four magical planter beds on the deck!
- • **Choice:** Step back
  - • **Fae:** My tools are all neatly lined up and waiting.

### Club magical garden (Clubhouse)

- • **Fae:** Four cozy wooden planter beds lined up along our Clubhouse deck terrace!
- • **Choice:** Tend the Magical Garden
  - • **Fae:** Let's plant seeds, water sprouts, and harvest glowing blooms!
- • **Choice:** Open Inventor Workbench
  - • **Fae:** Let's head to the workbench to craft snacks or upgrade tools!
- • **Choice:** Not now
  - • **Fae:** Every critter we calm helps the garden bloom a little more!

### Market produce (Cloverhollow Grocery Market)

- • **Fae:** Wooden produce bins brim with glossy red orchard apples, sunny oranges, and honey pears, all stacked into neat pyramids!

### Market shelves (Cloverhollow Grocery Market)

- • **Fae:** Tidy rows of homemade strawberry jam jars, crusty golden bread loaves, and brown paper grocery bags line the pine shelves!

### Market berries (Cloverhollow Grocery Market)

- • **Fae:** A stout timber barrel overflows with fresh wild berries picked along the meadow edges.
- _If has lantern:_
  - • **Fae:** Wait... Grocer Pippin mentioned someone tucked a glowing grocery list over by the jam shelves! Let's switch on Jordan's blacklight lantern and take a peek.
- _Otherwise:_
  - • A tiny chalk doodle on the barrel rim hints that someone tucked an invisible-ink grocery list over by the jam shelves!

### Market list glow (Cloverhollow Grocery Market)

- • **Fae:** Under Jordan's blacklight lantern, a hidden lavender-ink recipe note lights up on the floorboards near the jam shelves!
- • **Glow Note:** "SECRET ORCHARD TIP: Sweet critters in the meadows, hills, and caves go wild for Orchard Apples, while bay & pond friends can't resist Fish Crackers!"
- • **Fae:** Ooh, and ten lucky change coins are tucked neatly under the note! _(gift coins 10)_
- _Again:_
- • **Fae:** The glowing Cloverhollow Recipe Note shimmers softly: Orchard Apples for sweet meadow, hill, and cave critters, and Fish Crackers for bay and pond friends!

### Scooper penny (Sweet Scoop Ice Cream Parlor)

- • **Scooper Penny:** Yay, welcome inside Sweet Scoop Ice Cream Parlor, Fae! Pull up a stool!
- • **Scooper Penny:** Every first-time visitor gets a complimentary Cloverhollow Dream Sundae made to order! Which flavor should I scoop for your crew?
- • **Choice:** Strawberry Swirl!
  - • **Scooper Penny:** One towering Strawberry Swirl Dream Sundae, coming right up! _(gift snack 1)_
  - • **Fae:** Maddie's whiskers twitch as she happily licks a tiny pink ribbon of foam right off her nose!
  - _If sue joined:_
    - • **Sue:** Best strawberry swirl in town! Even sweeter than bay boardwalk taffy!
  - _If jordan joined:_
    - • **Jordan:** Whoa, it tastes like fresh clubhouse berries!
- • **Choice:** Mint Cloud Chip!
  - • **Scooper Penny:** One fluffy Mint Cloud Chip Dream Sundae with crispy cocoa sprinkles! _(gift snack 1)_
  - • **Fae:** Maddie gives one curious sniff, sneezes a tiny minty puff, and purrs like a motorboat!
  - _If sue joined:_
    - • **Sue:** Minty and cool like a sea breeze! Ten out of ten!
  - _If jordan joined:_
    - • **Jordan:** Reminds me of snowy Pinecone Pass air, only way tastier!
- • **Choice:** Warm Honey Caramel!
  - • **Scooper Penny:** One golden Warm Honey Caramel Dream Sundae, swirled nice and cozy! _(gift snack 1)_
  - • **Fae:** Maddie curls right around Fae's boots, eyes half-closed in pure caramel bliss!
  - _If sue joined:_
    - • **Sue:** Ooh, sticky-sweet perfection! Save me a spoonful!
  - _If jordan joined:_
    - • **Jordan:** Now THAT is prime mountain-explorer fuel!
- _Again:_
- _If milo revealed:_
  - • **Scooper Penny:** Peace is back in Cloverhollow, Fae! I saved extra rainbow victory sprinkles for you and Milo!
- _If sue compass and jordan clover:_
  - • **Scooper Penny:** You visited Sue's beach cottage AND Jordan's mountain cabin? You earned double scoops today, Fae!
- _If bay boat charm:_
  - • **Scooper Penny:** I heard you took a pastel rowboat out across Bubblegum Bay! Sunny harbor cruises deserve ice cream!
- _If buster reward:_
  - • **Scooper Penny:** Ooh, Buster's Golden Star-Line Whistle! Nothing pairs with explorer whistles like crisp waffle cones!
- _Otherwise:_
  - • **Scooper Penny:** Welcome back to Sweet Scoop Ice Cream Parlor, Fae! The waffle cones are extra crispy today!
- _Parlor shop:_
- _If coins < 10:_
  - • **Scooper Penny:** Berry Swirl Cones are 10 coins and Cozy Cocoa Sundaes are 12 coins. Come cool off anytime!
- • **Choice:** Berry Swirl Cone — 10 coins (sunny friends & shopkeepers love it!) _(if coins >= 10)_
  - • **Scooper Penny:** One double-scoop Berry Swirl Cone! Sunny critters and Cloverhollow shopkeepers adore this scoop! _(buy -treat: berry-cone 10)_
- • **Choice:** Cozy Cocoa Sundae — 12 coins (cozy winter & cave friends love it!) _(if coins >= 12)_
  - • **Scooper Penny:** One warm Cozy Cocoa Sundae with fluffy marshmallows! Winter and cave friends melt into smiles for this! _(buy -treat: cocoa-sundae 12)_
- • **Choice:** Sweet Scoop Party Basket — 55 coins (2 Berry Cones, 2 Sundaes, 2 Snacks) _(if coins >= 55)_
  - • **Scooper Penny:** One pastel Sweet Scoop Party Basket packed with Berry Swirl Cones, Cozy Cocoa Sundaes, and two sweet snacks! _(buy -basket: parlor-basket 55)_
- • **Choice:** Just admiring the flavors!
  - • **Scooper Penny:** Keep cool out there, Fae! Our pastel tubs are always ready for a scoop break!

### Parlor gelato (Sweet Scoop Ice Cream Parlor)

- • **Fae:** Seven pastel tubs of strawberry, mint, vanilla-bean, and hot-cocoa swirl ice cream gleam beneath the curved glass case beside tall stacks of crispy waffle cones!

### Parlor menu (Sweet Scoop Ice Cream Parlor)

- • **Fae:** Hand-lettered pastel chalk spells out today's parlor specials: Berry Swirl Cones, Cozy Cocoa Sundaes, and Double-Scoop Rainbow Bowls!

### Parlor window (Sweet Scoop Ice Cream Parlor)

- • **Fae:** Through the sunny blue-striped awning window, Cloverhollow Plaza's fountain sparkles beside the flower planters!
- _If has lantern:_
  - • **Fae:** A tiny pastel sticker on the sill winks about a "Secret Sundae Club" invisible-ink doodle over by the curved gelato case!
- _Otherwise:_
  - • **Fae:** A tiny pastel sticker on the sill winks about an invisible-ink "Secret Sundae Club" doodle hidden near the curved gelato case!

### Parlor secret glow (Sweet Scoop Ice Cream Parlor)

- • **Fae:** Under Jordan's blacklight lantern, a sparkling lavender "Secret Sundae Club" doodle glows right beside the curved gelato case!
- • **Glow Note:** "SCOOP MASTER SECRET: Try sharing a Berry Swirl Cone or Cozy Cocoa Sundae in battle—seeing their favourite treat melts chaos fizz right away!"
- • **Fae:** And ten shiny parlor coins gleam neatly beside the secret doodle! _(gift coins 10)_
- _Again:_
- • **Fae:** The sparkling "Secret Sundae Club" glow-ink doodle reminds Fae that sharing a critter's favourite Berry Swirl Cone or Cozy Cocoa Sundae melts chaos fizz right away!

### Taco flyer (Clover Hills)

- _If not taco chef out:_
  - • **Flyer:** A bright paper flyer fluttering in the Clover Hills grass: "CLOVERHOLLOW TACO TRUCK! Crispy Tacos, Lime Squeeze, & Warm Smiles!"
  - • **Fae:** Suddenly a swirling purple spice cloud puffs up beside the meadow path!
  - • **Fae:** WHOOSH! Chef Mateo marches into the clearing with swirly eyes, waving his wooden spoon!
- _If taco-chef is calm:_
  - • **Fae:** The colorful Cloverhollow Taco Truck flyer is pinned neatly to a clover post. It smells delicious out here!
- _Otherwise:_
  - • **Fae:** The bright Cloverhollow Taco Truck flyer flutters wildly in Chef Mateo's spicy breeze!

### Mateo talk 1

- • **Chef Mateo:** Nobody in Cloverhollow even CARES about crispy tacos anymore! My whole recipe feels fizzed up!
- • **Choice:** Bon Appetit's chalkboard has Tuesday tacos!
  - • **Chef Mateo:** Wait... Chef Bea wrote my crispy tacos right on the cafe chalkboard?! That warms my whole apron!
- • **Choice:** Folks in town love your warm kitchen smell!
  - • **Chef Mateo:** Hmph... well, my salsa DOES smell pretty amazing across the hills.
- • **Choice:** Maybe tacos are just too crunchy?
  - • **Chef Mateo:** TOO CRUNCHY?! Crunch is the soul of a taco, kiddo!

### Mateo talk 2

- • **Chef Mateo:** Even the kids at school probably forgot what taco day tastes like...
- • **Choice:** Principal Bell announced "Lunch is tacos!"
  - • **Chef Mateo:** He announced taco day on the school speaker?! HA! I knew folks were excited!
- • **Choice:** My whole class gets hungry before recess!
  - • **Chef Mateo:** That's true! Hungry explorers always need a good lunch!
- • **Choice:** Maybe everyone only wants cinnamon buns?
  - • **Chef Mateo:** Hey, cinnamon buns are great, but you can't beat a warm taco for lunch!

### Mateo talk 3

- • **Chef Mateo:** Why do you think folks keep coming back to my taco window anyway, Fae?
- • **Choice:** Sharing crunchy snacks makes friends smile!
  - • **Chef Mateo:** ...You're right, Fae. Cooking isn't about shouting louder, it's about sharing with friends!
- • **Choice:** Your wooden spoon looks super professional!
  - • **Chef Mateo:** Haha, well it IS my favorite stirring spoon, and it works best with a calm chef!
- • **Choice:** Spicy clouds clear out stuffed noses?
  - • **Chef Mateo:** Whoa, nobody wants a sneezy taco! Let me dial down the cayenne!

### Taco chef calm

- • **Chef Mateo:** Whew... my head feels clear again! Thank you for talking me down, Fae!
- • **Chef Mateo:** A kid in a purple hood zoomed past my truck and handed me a fizzy purple soda as a "new drink idea." One sip and I started tossing spice clouds everywhere!
- • **Chef Mateo:** Here, take two fresh crispy taco snacks on the house for you and your friends! _(gift snack 2)_
- • **Chef Mateo:** And keep my shiny Golden Taco Badge in your clubhouse chest! You're officially Cloverhollow's best taste-tester!
- • **Fae:** Awesome! Thanks, Chef Mateo!
- _If art-teacher is calm and custodian is calm and mill-keeper is calm:_
  - • **Chef Mateo:** Oh, and that hooded kid zoomed straight down the east road past the plaza toward Bubblegum Bay! The east road should be all clear for you now!
- _If before art-teacher is calm:_
  - • **Chef Mateo:** I heard purple paint was flying back at Cloverhollow School! Better check on Ms. Rowan in the East Hall before heading down the east road!
- _If before custodian is calm:_
  - • **Chef Mateo:** I heard soapy purple bubbles rattling the School Basement! Better help Caretaker Bramble down there before heading down the east road!
- _Otherwise:_
  - • **Chef Mateo:** I heard purple foam jammed the waterwheel over at Old Cloverhollow Mill past the playing field! Better help Millkeeper Bram before heading down the east road!
- _Again:_
- • **Chef Mateo:** Hola, Fae! The grill is warm, the limes are fresh, and there's zero purple fizz in the salsa!
- _Mateo shop:_
- _If coins < 4:_
  - • **Chef Mateo:** Crispy taco snacks are 4 coins apiece whenever you want a crunch!
- • **Choice:** Buy a crispy taco snack for 4 coins _(if coins >= 4)_
  - • **Chef Mateo:** One hot, crispy Cloverhollow taco, wrapped up tight for your backpack! _(buy snack 4)_
- • **Choice:** Help run the Taco Truck kitchen!
  - • **Chef Mateo:** Put on your lucky apron, Fae—let's build some crispy Cloverhollow tacos!
- • **Choice:** Just saying hi!
  - • **Chef Mateo:** Always happy to see my favorite taste-tester, Fae! Come back anytime.
