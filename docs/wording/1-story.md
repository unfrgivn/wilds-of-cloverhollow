# The story, in order

A • marks a line the owner has not reviewed. Made by `bun tools/wording/script.ts`; edit the game's files, not this one.

## Act 1: the morning

### Window (Fae's bedroom)

- **Fae:** Morning sun... and something sparkly over the plaza.
- **Fae:** The fountain is fizzing pink bubbles. That's not normal.
- **Choice:** Go see right now!
  - **Fae:** Adventure first. School can wait five minutes!
- **Choice:** School first, then investigate.
  - **Fae:** Backpack, socks, teeth. Then I'll investigate.
- _Again:_
- **Fae:** The fountain is still fizzing. [if plan == "now": I'm going to go look! / otherwise: I'll check it after school.]

### Pillow journal (Fae's bedroom)

- **Fae:** My journal, right under my pillow where it belongs.
- _If plan == "now":_
  - • **Fae:** Note to self: fizzing fountain. Go look NOW before the bubbles claim the plaza!
- _If plan == "later":_
  - **Fae:** Note to self: fizzing fountain. Check after school.
- _Otherwise:_
  - • **Fae:** Mom and Dad gave it to me when baby Oliver was born, so my own adventures would always have a front-row seat.

### Desk (Fae's bedroom)

- • **Fae:** [My sketchbook! I drew Maddie as a dragon yesterday, complete with a very dignified nap hoard of shiny bottle caps. / next time: Watercolor tins, stubby pencils, and one eraser Maddie definitely insists she never chewed.]

### Cat bed (Fae's bedroom)

- • **Fae:** Maddie's bed. Still toast-warm, full of orange fur, and shaped like a dramatic cinnamon roll.
- • **Fae:** Go on, Maddie. Curl up for a bit!

### Bedroom shelf (Fae's bedroom)

- • **Fae:** My bookshelf! There's a cozy wooden deck right on top for displaying my favorite arcade plushes and prizes.
- • **Choice:** Decorate Bedroom Shelf
  - • **Fae:** Let's pick which cozy plushes perch on the top shelf!
- • **Choice:** Step back
  - • **Fae:** My favorite sunny corner of the room.

### Notice board (Town plaza)

- **Notice board:** CLOVERHOLLOW NEWS: The fountain is fizzing!
- • **Notice board:** Has anyone seen a kid in a purple hood? They ran off from the fountain, giggling.
- _If plan == "now":_
  - • **Fae:** A kid in a purple hood? I bet that's who did it.
- _Otherwise:_
  - • **Fae:** A kid in a purple hood, fizzing up the fountain? Weird.

### Fountain (Town plaza)

- _If fountain-frog is calm:_
  - **Fae:** The bubbles are gone. The fountain sparkles like new!
- _Otherwise:_
  - • **Fae:** Pink bubbles... and it smells like bubblegum? Maddie sneezes once and gives the stone rim a deeply offended glare.

### Frog calm

- • **Fountain Frog:** Ribbit! Thank you for the gentle rhythm, Fae. My brain finally stopped doing backflips!
- • **Fountain Frog:** Something fizzy and purple splashed into my fountain last night. Tasted like trouble, smelled like grape thunder!
- _Again:_
- • **Fountain Frog:** Ribbit! The fountain is humming in tune again, and not a single bubble smells like candy.

### Breakfast (Kitchen)

- • **Fae:** Three plates, three cups, and one tiny spoon for Oliver. Maddie is supervising from floor level with maximal pancake hope.

### Fridge (Kitchen)

- _If has nuggets or has mac:_
  - • **Fae:** I've already got a box for the clubhouse microwave.
- **Fae:** The fridge is covered in drawings, shopping lists, and one very proud glittery family photo.
- _Freezer:_
- • **Fae:** The freezer's full of dino nuggets and mac n cheese!
- • **Choice:** Take the dino nuggets
  - • **Fae:** A box of dino nuggets. Off to the clubhouse microwave!
- • **Choice:** Take the mac n cheese
  - • **Fae:** A box of mac n cheese. Off to the clubhouse microwave!
- • **Choice:** Leave them

### Island (Kitchen)

- • **Fae:** A giant mixing bowl of pancake batter and a precarious mountain of blueberries. Maddie's tail twitches like a tiny orange metronome.

### Oliver (Kitchen)

- _If milo revealed:_
  - • **Oliver:** Oliver claps both chubby hands at Maddie and beams up at Fae. "Ba! Yay!"
  - • **Mom:** Mom laughs warmly from the kitchen. "Even Oliver can tell the valley is calm again!"
- _If buster reward:_
  - • **Oliver:** Oliver spots Fae's shiny Golden Whistle and giggles. "Ba! Star!"
  - • **Mom:** Mom laughs from the kitchen, flipping a golden pancake mid-air.
- _Otherwise:_
  - **Oliver:** Oliver shakes his rattle. "Ba!"
  - • **Mom:** Mom laughs from the kitchen. "Careful, Maddie, he's eyeing your tail again!"

### Mom (Fae's bedroom)

- **Mom:** Morning, sleepyhead! Blueberry pancakes are almost ready.
- _If plan == "now":_
  - **Mom:** Going to look at the fountain? Breakfast first, my little adventurer.
- _If plan == "later":_
  - **Mom:** School first, then the fountain? Very sensible.
- **Choice:** Eat a pancake
  - **Fae:** Mmm. Perfect. Thanks, Mom!
- **Choice:** Give Mom a hug
  - **Mom:** Aww. Now eat up, sweetie.
- _Again:_
- _If milo revealed:_
  - • **Mom:** I'm so proud of you, sweetie! Helping Milo feel seen brought calm right back to the valley.
  - • **Mom:** Sunny Cloverhollow looks so bright! Dad and Ranger Fern saved you a spot at the Sanctuary Festival!
- _If sanctuary reward 14:_
  - • **Mom:** Ranger Fern wove you a Sanctuary Clover Wreath? I'm so proud of my little critter friend!
- _If gem reward all:_
  - • **Mom:** All seven Star Gems and Grandpa Barnaby's Rainbow Geode? That calls for celebration pancakes!
- _If buster reward:_
  - • **Mom:** What a shiny Golden Star-Line Whistle! You really explored every corner of the valley, sweetie.
- _If sunberry harvests > 0:_
  - • **Mom:** A glowing Golden Sunberry from your garden? Let's top tomorrow's blueberry pancakes with one!
- _Otherwise:_
  - **Mom:** Have a good day, sweetie. Stay curious!
- _Kitchen:_
- • **Mom:** Fae! A little bird told me you and your friends have a clubhouse now.
- • **Mom:** Every clubhouse needs a kitchen. Take my old microwave!
- • **Mom:** And the old toy chest from the hall, for your treasures.
- • **Fae:** Thanks, Mom! Jordan and Sue can help me carry them up the ladder.
- • **Mom:** There are dino nuggets and mac n cheese in the freezer. Take a box whenever you like!

### Morning start


### Front door morning (Kitchen)


### Front door morning notice (Kitchen)


### Tree ending


### Tree house (Meadow Park)

- **Fae:** A tree house with a round door and a little sign: CLUB MEMBERS ONLY.
- **Fae:** I wonder what the password is.
- _Password:_
- **Fae:** Fae knocks on the round door and whispers, "Fizzlesticks!"
- **Fae:** The round door creaks open!
- **Fae:** Inside: comics, a beanbag, a jar of fizzy purple soda... and a purple hood on a hook.
- **Fae:** There's a name tag sewn inside the hood. It's from Cloverhollow School!
- • **Fae:** And tucked inside the hood's pocket is a scribbled note: "NEXT STOP: THE ARCADE. FIZZ THE HIGH SCORES!"
- • **Fae:** The arcade right back in Cloverhollow Plaza? Come on, Maddie, we'd better hurry!
- _Again:_
- • **Fae:** The club is empty. That purple hood belongs to someone at my school, and their note pointed straight to Cloverhollow Arcade!

### Picnic (Meadow Park)

- • **Fae:** A checkered picnic spread: triangle sandwiches, chilled lemonade, and an empty berry basket.
- • **Fae:** Somebody inhaled every single berry and left a trail of tiny purple paw prints! Maddie sniffs one and sneezes dramatically.

### Bay road closed (Town plaza)

- • **Fae:** The east road goes to Bubblegum Bay!
- _If (art open or art-teacher is calm) and not custodian is calm:_
  - • **Fae:** Soapy purple bubbles are still fizzing down in the School Basement off the east hall! Let's help Caretaker Bramble before heading down the east road.
- _If (art open or art-teacher is calm) and not mill-keeper is calm:_
  - • **Fae:** Purple foam is still jamming the waterwheel at Old Cloverhollow Mill past the school playing field! Let's calm Millkeeper Bram before heading down the east road.
- _If (art open or art-teacher is calm) and not taco-chef is calm:_
  - • **Fae:** Purple spice fizz is still drifting over Clover Hills past Meadow Park! Let's check on Chef Mateo in Clover Hills before heading down the east road.
- _If stash found and not art-teacher is calm:_
  - • **Fae:** Before heading out of town, I should check that locked art room down the school's east hall and help Ms. Rowan!
- _If recess:_
  - • **Fae:** Before leaving Cloverhollow, I still need to follow the hooded kid's trail onto the school playing field!
- _If story time:_
  - • **Fae:** School's still full of purple clues — gym, music, and recess come first before a beach trip!
- _If arcade-keeper is calm:_
  - • **Fae:** I still have unfinished business back at Cloverhollow School before heading down the east road!
- _If club open:_
  - • **Fae:** That note from the tree house pointed straight to Cloverhollow Arcade! Let's check the arcade before heading east.
- _Otherwise:_
  - • **Fae:** First let's untangle the hooded kid's trail right here in town — the school, the park tree house, and the plaza! Maddie agrees, mostly because there might be snacks!

### Park sign (Meadow Park)

- • **Sign:** MEADOW PARK. Please keep your pets on the path! (Cats who pretend they cannot read still count.)
- • **Sign:** West gate: Milo's Sketch Loft. North meadow: Rosie's Flower Cottage. Northeast trail: Clover Hills.
- _If before pup is calm:_
  - • **Fae:** Somebody's very enthusiastic pet is barking up a storm by the pond!

### Pond (Meadow Park)

- • **Fae:** The pond is cool and clear. Something glints at the bottom, out past the middle rock.
- _If not pup with me:_
  - • **Fae:** It's too far to reach, and too cold to wade in.
- • **Choice:** Fetch, boy!
  - • **Fae:** Splash! The Pond Pup paddles out past the rock and dives.
  - • **Fae:** He swims back with an old tin in his mouth. Inside: twelve shiny coins, and a note that says "For whoever finds this!" _(gift coins 12)_
  - • **Fae:** Good boy! Pond Pups really can swim.
- • **Choice:** Not now
- _After:_
- • **Fae:** The pond is cool and clear. Nothing glints at the bottom now.

### Milo foreshadow plaza

- • **Fae:** By the grocery crates, a jumpy stray raccoon backs into an apple basket while noisy shoppers wave their arms!
- • **Milo:** Hey! Back off a second! It's not trying to steal anything, it's just terrified of all the yelling!
- • **Fae:** Milo kneels slowly and rolls a crisp red apple slice under the wooden crate.
- • **Milo:** I get it, little guy. Everything in town gets way too loud when nobody stops to listen...
- • **Maddie:** Mrrrow-purrrr! Maddie trots up and gives Milo's sneaker a tiny, solemn head-bump of approval.
- • **Milo:** Whoa, Fae! Hey! I didn't see you there. The little guy just looked cornered, you know?
- • **Choice:** That was really kind of you, Milo.
  - • **Milo:** Heh... thanks. Critters just want a quiet corner without everybody staring. Catch you at school, Fae!
- • **Choice:** Town HAS been super noisy today.
  - • **Milo:** Right? Sometimes I wish there were a giant volume knob for the whole plaza. See you later, Fae!
- • **Fae:** The raccoon peeks out nibbling its apple slice as Milo gives one quick wave and hurries down the cobblestones.

### Milo foreshadow loft

- • **Fae:** Sliding a comic back into the wooden crate, Fae spots a creased, torn sketchbook corner tucked under Issue
- • **Fae:** Fae unfolds it gently. Drawn in soft pencil and lilac ink is a tiny comic hero in a swirling purple cape, standing alone on a hill.
- • **Fae:** Down in the valley below, classmates laugh around a sunny treehouse. The caped hero's speech bubble is rubbed fuzzy by an eraser.
- • **Maddie:** Mrrrow... Maddie rests one warm orange paw on the curled paper edge, eyes soft and round.
- • **Fae:** Whoever sketched this didn't want to ruin anyone's day. They just wanted a seat at the table.
- • **Fae:** Fae folds the torn corner carefully and tucks it right back beneath the stack of rocket comics.

### Vignette mr pip

- • **Mr. Pip:** Token jam on Skee-Ball lane two! Claw tangled around that smug raccoon plush AGAIN!
- • **Mr. Pip:** And I spent all morning polishing every joystick, only for somebody to shatter my Star Racer record and dash without even leaving initials!
- • **Mr. Pip:** BEEP-BOOP-FIZZ! Wait... why are my sneakers vibrating?! NOBODY leaves an arcade mess on MY watch!
- • **Maddie:** Mrrrow! Maddie flattens her ears at the whirring cabinets while Fae winces sympathetically.
- • **Fae:** Poor Mr. Pip... he's been juggling ten broken machines all by himself, and that purple soda pushed him straight into overdrive!
- _If sue joined:_
  - • **Sue:** Don't sweat it, Mr. Pip! Let's calm this high-score storm down and give you a real breather!
- _If not sue joined:_
  - • **Fae:** Hang tight, Mr. Pip! We're going to help you catch your breath!

### Vignette chef mateo

- • **Chef Mateo:** Twenty minutes chopping fresh cilantro, hand-painting forty sunny flyers, and one gust of hillside wind eats the whole stack!
- • **Chef Mateo:** My grandma's crispy taco shells are a work of art! Does ANYBODY in Cloverhollow care about a proper crunch anymore?!
- • **Chef Mateo:** Wait... that purple soda smelled like habanero thunder! MORE SPICE! EXTRA CRUNCH! EVERYBODY TASTE-TESTS RIGHT NOW!
- • **Fae:** Maddie hides behind Fae's sneakers, squinting suspiciously at a drifting cloud of paprika sparkles.
- • **Fae:** Aw... he just worked his heart out on those flyers and got worried nobody would show up!
- _If jordan joined:_
  - • **Jordan:** Let's talk tacos with him and remind him the whole valley loves his kitchen!
- _If not jordan joined:_
  - • **Fae:** Let's remind him how much Cloverhollow loves his cooking, one calm word at a time!

## Act 1: school

### Teacher (School hallway)

- **Ms. Maple:** Good morning, Fae! Class starts when the bell rings.
- **Choice:** Can I go outside for a bit?
  - **Ms. Maple:** Not without a hall pass, I'm afraid.
  - **Ms. Maple:** Nurse Holly sometimes needs a helper...
- **Choice:** Good morning, Ms. Maple!
  - **Ms. Maple:** Such lovely manners!
- _Pass:_
- **Ms. Maple:** A hall pass? All right. Be back in time for story time!
- _Megaphone first:_
- • **Ms. Maple:** Oh, Fae, you're back from the arcade! I'd love to start story time, only Principal Mr. Bell's megaphone is fizzing purple bubbles over by the lockers!
- • **Ms. Maple:** Could you please check on Principal Mr. Bell and help him calm down first? Then we'll gather right on the rug!
- _Story:_
- • **Ms. Maple:** There you are, Fae! Story time is about to start.
- • **Ms. Maple:** Hang your backpack in your cubby and find a spot on the rug.
- • **Fae:** Story time! Maybe someone in my class saw the kid in the purple hood.

### Classroom closed (School hallway)

- • **Fae:** The classroom door is shut. Story time hasn't started yet.

### Classroom teacher (Ms. Maple's Classroom)

- • **Ms. Maple:** Today's story is about a dragon who sneezes bubbles instead of fire!
- • **Fae:** Bubbles... like the fountain this morning.
- • **Ms. Maple:** Everyone in the village got very sticky. Settle in, everyone!
- _Again:_
- _If milo revealed:_
  - • **Ms. Maple:** I'm so proud of you, Fae! Helping Milo open up brought calm right back to Cloverhollow.
- _If sanctuary reward 14:_
  - • **Ms. Maple:** Oh, what a lovely woven Sanctuary Clover Wreath! Ranger Fern must be so proud of you, Fae!
- _If gem reward all:_
  - • **Ms. Maple:** All seven valley Star Gems? You have the brightest explorer's eye in Cloverhollow, Fae!
- _If hood waiting:_
  - • **Ms. Maple:** Somebody's out in the hall? Go and look, Fae. We'll save your spot on the rug!
- _If not saw hood:_
  - • **Ms. Maple:** Rosie has been waving at you from over by the door, Fae. Go and see what's up!
- _Otherwise:_
  - • **Ms. Maple:** Remember, Fae: a kind word can calm almost anything.
- _Pe:_
- • **Ms. Maple:** That's the end of our story! Time for PE, everyone.
- • **Ms. Maple:** Coach Ash is waiting for you in the gym, down the east hall.
- • **Fae:** The gym! That's where the kid in the purple hood was headed.

### Milo (Ms. Maple's Classroom)

- • **Milo:** Fae! Did you hear? Somebody beat the Star Racer high score at the arcade!
- • **Milo:** I've been trying all year. And they scribbled out their initials, so nobody knows who!
- • **Milo:** Whoever it was must be really, REALLY good at Star Racer.
- _Again:_
- • **Milo:** Milo folds a paper airplane. "This one's a Star Racer!"
- _Epilogue:_
- • **Milo:** Hey Fae! No more purple fizz! Want to race paper airplanes at recess? For real this time!
- _If sanctuary reward 14:_
  - • **Milo:** Whoa, Ranger Fern wove you a Sanctuary Clover Wreath?! You're the real valley legend, Fae!
- _If buster reward:_
  - • **Milo:** Whoa, a Golden Star-Line Whistle from Buster?! Show me how to blow it after school, okay?

### Rosie (Ms. Maple's Classroom)

- • **Rosie:** Psst, Fae! Somebody in a purple hood just peeked in the door!
- • **Rosie:** Then they ran off down the hall.
- • **Fae:** A purple hood? Here, at school? I have to see!
- _Again:_
- _If milo revealed:_
  - • **Rosie:** Wait, the purple hood was Milo all along?! I'm glad the mystery's solved and the halls are calm!
- _If kite returned and buster reward:_
  - • **Rosie:** Whoa, Buster gave you a Golden Star-Line Whistle?! Even cooler than flying my kite at the park!
- _If sue compass and jordan clover:_
  - • **Rosie:** You visited Sue's cottage AND Jordan's cabin? Our class is going to want a whole story time on that!
- _If saw hood:_
  - • **Rosie:** Did you catch them? They're SO fast.
- _Otherwise:_
  - • **Rosie:** Hurry, Fae! They went down the hall!
- _Kite:_
- • **Rosie:** My kite! The wind snatched it right out of my hands at the park.
- • **Rosie:** You're the best, Fae! Here, take my arcade coins. All six of them! _(gift coins 6)_

### Hood glimpse (School hallway)

- • **Fae:** Hey! You in the purple hood! Wait!
- • **Fae:** The kid zips around the corner, toward the gym. So fast!
- • **Fae:** They dropped something... a purple marker.
- _If arcade-keeper is calm:_
  - • **Fae:** The same purple as the scribbled-out Star Racer initials!

### Art wall (Ms. Maple's Classroom)

- • **Fae:** The class art wall: rainbows, rockets, and a very wobbly cat.
- • **Fae:** And a drawing of a masked face, a swirl, and a star.
- _If has lantern:_
  - • **Fae:** Just like the glowing doodle on the ski lift!
- • **Fae:** There's no name on it.

### Cubbies (Ms. Maple's Classroom)

- • **Fae:** Everyone's cubby has a coat hook, a crooked paper name tag, and at least one runaway crayon.
- • **Fae:** Mine holds spare striped socks, my dragon-Maddie drawing, and a tiny folded paper star someone left along the rail.

### Reading corner (Ms. Maple's Classroom)

- • **Fae:** A cozy reading rug piled with squishy beanbags and well-loved picture books. Maddie immediately eyes the sunniest cushion like a tiny orange monarch.

### Gym hall (East Hall)

- • **Fae:** The hall to the gym. The doors are locked during story time.
- _If saw hood:_
  - • **Fae:** Tiny purple footprints lead right up to them...

### Coach (School Gym)

- • **Coach Ash:** TWEET! Oh, hi, Fae! Whew, what a morning.
- • **Coach Ash:** A kid in a purple hood dashed through here and knocked over my equipment cart!
- • **Coach Ash:** Then they ran straight out the back door, to the playing field. Fast kid!
- • **Coach Ash:** My clipboard went flying, and a fizzy pup ran off with my stopwatch!
- • **Choice:** I'll get them back!
  - • **Coach Ash:** That's the spirit!
- • **Choice:** Did you see who it was?
  - • **Coach Ash:** Nope. Just a purple hood and a cloud of dust! Can you help me find my things?
- • ~ gym_quest = true
- _Watch back:_
- • **Coach Ash:** Hey, you've got my stopwatch! The pup had it? Thanks, Fae!
- • **Coach Ash:** Now if only I could find my clipboard. It went flying!
- _Quest:_
- • **Coach Ash:** How's the hunt going?
- _If before gym-pup is calm:_
  - • **Coach Ash:** That fizzy pup still has my stopwatch! Calm it down, and maybe it'll drop it.
- _If not saw clipboard:_
  - • **Coach Ash:** My clipboard went flying. I heard it clatter somewhere up high.
- _If has lasso and not found clipboard:_
  - • **Coach Ash:** Give that lasso a twirl at the hoop!
- _Lend:_
- • **Coach Ash:** Up on the hoop? I can't reach that either.
- • **Coach Ash:** Here, take my lasso! I used to rope cones with it at summer camp.
- • **Fae:** Coach Ash hands Fae a lasso of twisted rainbow rope, with a wooden star on its handle.
- _Thanks:_
- • **Coach Ash:** My stopwatch AND my clipboard! You're a star, Fae!
- • **Coach Ash:** Keep the lasso. It can pull down things that are up high, and swing you across gaps, too!
- • **Coach Ash:** Oh, and music's next! Ms. Willow's room is down the east hall.
- _Again:_
- _If milo revealed:_
  - • **Coach Ash:** Ha! Looks like Milo's hall-sprint record finally met its match in your calm-down team, Fae!
- _If cavern chime rung:_
  - • **Coach Ash:** You twirled my Rainbow Lasso to ring Crystal Cavern's star chime? Now THAT'S gold-medal form!
- _If buster reward:_
  - • **Coach Ash:** TWEET! A grand salute to Cloverhollow's official Star-Line Explorer! Keep stretching those legs!
- _Otherwise:_
  - _If not music quest:_
    - • **Coach Ash:** Music is next, Fae! Ms. Willow's room is down the east hall.
  - _If recess:_
    - • **Coach Ash:** Recess! I've propped the back door open. Out you go!
  - • **Coach Ash:** Keep that lasso handy, Fae! And watch out for that purple hood.

### Hoop (School Gym)

- _If found clipboard:_
  - • **Fae:** The basketball hoop. Nothing stuck up there now!
- _If has lasso:_
  - • **Fae:** Fae twirls the lasso once, twice... and loops it right over the clipboard!
  - • **Fae:** Got it! Coach Ash's clipboard.
- _Otherwise:_
  - • **Fae:** [if gym quest: There's Coach Ash's clipboard, hooked on the rim! / otherwise: There's a clipboard hooked on the rim!] It's way too high to reach.

### Ball bin (School Gym)

- • **Fae:** A giant rolling bin of gym balls: shiny red ones, bouncy blue ones, and one dramatically pancake-flat ball that refuses to retire.

### Climbing rope (School Gym)

- • **Fae:** A thick braided climbing rope stretching all the way to the rafters, with a shiny brass bell at the top! One day I'm ringing that bell on the first try.

### Back door (School Gym)

- • **Fae:** The back door to the playing field. It clicked shut behind the kid in the purple hood.
- • **Fae:** It only opens from outside. Purple footprints lead right up to it...

### Gym pup calm

- • **Gym Pup:** Woof! The pup flops down and wags its whole body.
- • **Fae:** [if gym quest: I've got Coach Ash's stopwatch back. Good pup! / otherwise: It dropped a shiny stopwatch. Whose could it be?]
- _Again:_
- • **Gym Pup:** The pup sniffs a bouncy ball, very seriously.

### Nurse (School hallway)

- **Nurse Holly:** Hi Fae! Is everything all right?
- **Choice:** My tummy hurts...
  - **Nurse Holly:** Hmm. Your tummy sounds happy to me. Fibbing isn't very kind, Fae.
- **Choice:** I'm fine! Can I help with anything?
  - **Nurse Holly:** Oh, you're a star! Could you take this note to the front office?
  - **Nurse Holly:** Here's a hall pass, so nobody stops you on the way.
- _Thanks:_
- _If milo revealed or hooded-kid is calm:_
  - • **Nurse Holly:** You helped Milo find his calm again, Fae! I'm so proud of how kind and steady you were.
- _If principal is calm:_
  - • **Nurse Holly:** Haha, thank goodness you calmed Mr. Bell down, Fae! His voice finally got a rest from that megaphone.
- _If art open or art-teacher is calm or has flute:_
  - • **Nurse Holly:** What a busy day across the school halls, Fae! Remember to take a breather whenever you need one.
- _Otherwise:_
  - • **Nurse Holly:** Thanks again for delivering that note, Fae! My clinic door is always open if you need a breather.
- _If snacks >= 2:_
  - • **Nurse Holly:** Your backpack's already stocked with snacks! Come see me anytime you run low, Fae.
- • **Nurse Holly:** Looks like your backpack is running low on snacks, kiddo! Want a quick clinic refill?
- • **Choice:** Take a cozy apple juice & cracker pack (free)
  - • **Nurse Holly:** Here you go, sweetie, two crisp apple-juice snacks and a star-shaped band-aid just in case! _(gift snack 2)_
- • **Choice:** I'm feeling great, thanks!
  - • **Nurse Holly:** That's the spirit! Drink plenty of water out there, Fae!

### School doors (School hallway)

- **Fae:** The front doors stay shut during class.
- **Fae:** I need a hall pass to go outside.

### School board (School hallway)

- • **Fae:** The hall bulletin board: Friday's spelling bee, a bake sale poster with twelve exclamation points, and one lonely striped mitten pinned under "IS THIS YOURS?!"

### Trophies (School hallway)

- • **Fae:** Gleaming trophies for spelling, junior soccer, and Cloverhollow's fiercely contested Giant Pumpkin Championship. Maddie checks her reflection in the pumpkin cup.

### School raccoon

- • **Ringtail Raccoon:** Chitter-chitter! Thanks, Fae. My head feels all clear now.
- • **Ringtail Raccoon:** A kid in a purple hood gave me a fizzy cracker. Then I couldn't stop chattering!
- • **Ringtail Raccoon:** I heard that kid whisper a secret word at the tree house in the park: "Fizzlesticks!"
- • **Fae:** A secret password for a tree house club? I have to see this!
- • **Fae:** The raccoon waves its striped tail and settles down in the plaza.

### Music closed (East Hall)

- • **Fae:** The music room is locked. Music class is after PE.

### Art room (East Hall)

- • **Fae:** A paint palette on the door. The art room, maybe? It's locked.
- _Paint:_
- • **Fae:** Purple paint seeps under the door. A paintbrush clatters, and a teacher steps into the hall!
- _Out:_
- • **Fae:** The door's still locked, and Ms. Rowan is swishing purple paint all over the hall!
- _Open:_
- • **Fae:** The art room door stands open. It smells like paint and glue sticks!

### Megaphone (School hallway)

- • **Fae:** A silver megaphone leans against the lockers, fizzing tiny purple bubbles.
- • **Fae:** Somebody shouts "GOOD MORNING, CLOVERHOLLOW!" and the principal marches out!
- _Out:_
- • **Fae:** Mr. Bell is stomping up and down the hall, announcing EVERYTHING at once!
- _Calm:_
- • **Fae:** The megaphone is quiet now. It smells like cocoa and chalk dust.

### Principal

- • **Mr. Bell:** Oh my stars. My head is clear, and my voice is my own again!
- • **Mr. Bell:** A kid in a purple hood borrowed my megaphone for "special announcements"!
- • **Mr. Bell:** They left a fizzy purple soda on my desk, and one sip... whoosh!
- • **Mr. Bell:** All I remember is announcing EVERYTHING at once. Sorry about the noise!
- _Again:_
- • **Mr. Bell:** Lunch today is tacos. That is all.
- _If buster reward:_
  - • **Mr. Bell:** Oh, and one quiet announcement: Cloverhollow School is mighty proud of its Star-Line Explorer!
- _If art-teacher is calm and has flute and has lasso:_
  - • **Mr. Bell:** Art, music, and gym are all humming happily again. Gold star for hallway teamwork, Fae!

### Art teacher

- • **Ms. Rowan:** Thank goodness! My head feels clear, and my paintbrush feels like mine again.
- • **Ms. Rowan:** The kid in the purple hood left me one sip of fizzy purple soda. It made me fizzy too!
- • **Ms. Rowan:** And they borrowed every purple marker in my box. I hope they bring them back.
- • **Ms. Rowan:** Come in, Fae. The art room is open!
- _If taco-chef is calm and custodian is calm and mill-keeper is calm:_
  - • **Ms. Rowan:** Oh, and right before the paint started flying, I saw that kid in the purple hood zip right down the east road past the plaza toward Bubblegum Bay!
  - • **Fae:** Bubblegum Bay? Come on, Maddie — down the east road!
- _If before custodian is calm:_
  - • **Ms. Rowan:** Oh, and right before the paint started flying, soapy purple bubbles spilled down the School Basement stairs off the east hall!
  - • **Fae:** Caretaker Bramble in the School Basement? Let's help him calm down before heading down the east road, Maddie!
- _If before mill-keeper is calm:_
  - • **Ms. Rowan:** Oh, and right before the paint started flying, purple foam drifted up from Old Cloverhollow Mill past the school playing field!
  - • **Fae:** Old Cloverhollow Mill past the playing field? Let's check on Millkeeper Bram before heading down the east road, Maddie!
- _Otherwise:_
  - • **Ms. Rowan:** Oh, and right before the paint started flying, I saw purple spice fizz drifting over Clover Hills past Meadow Park, right before that kid in the purple hood zipped east toward Bubblegum Bay!
  - • **Fae:** Purple spice fizz in Clover Hills? Let's check on Chef Mateo over there before heading down the east road, Maddie!
- _Again:_
- _If milo revealed:_
  - • **Ms. Rowan:** Milo brought back every purple marker and painted a whole galaxy of stars with me today, Fae!
- _If sanctuary reward 14:_
  - • **Ms. Rowan:** I packed my sketchbook for Ranger Fern's meadow! All those calm critters deserve watercolor portraits!
- _If sunberry harvests > 0:_
  - • **Ms. Rowan:** Ooh, those glowing Golden Sunberry hues! I've been mixing honey-gold paint to match them all week!
- _Otherwise:_
  - • **Ms. Rowan:** Welcome back, Fae! The easels are ready for you.

### Art easels (Art Room)

- • **Fae:** Three wooden easels, three crisp blank canvases, and enough pastel paint jars to redecorate the entire county.

### Art paintings (Art Room)

- • **Fae:** The art wall bursts with bright student watercolors: swirling galaxies, lopsided cats, and a drying rack wobbling heroically under twelve soggy rainbows.

### Art sink (Art Room)

- • **Fae:** A deep porcelain sink swirling with turquoise-and-gold rinse water. Ms. Rowan says tired brushes deserve a gentle bath right away!

### Art markers (Art Room)

- • **Fae:** A wooden marker caddy where red, gold, and teal sit neatly in rows... and the entire purple slot is wiped clean. Every last one gone.

### Music teacher (Music Room)

- • **Ms. Willow:** Oh! Fae, come in, come in! Welcome to music class!
- • **Ms. Willow:** I'm afraid it's been a terribly dramatic morning.
- • **Ms. Willow:** Someone in a purple hood climbed in through my window and scribbled all over our class song!
- • **Ms. Willow:** And then a bluebird flew in after them and snatched my chime mallet!
- • **Choice:** I'll get it back!
  - • **Ms. Willow:** Oh, would you? You're a dear. Gently, mind. It's only frightened.
- • **Choice:** Did you see who it was?
  - • **Ms. Willow:** Only a purple hood, scrambling back out the window. Not so much as a hello!
- _Mallet back:_
- • **Ms. Willow:** And you've found my chime mallet! The bluebird had it? Oh, thank you, Fae!
- _Song:_
- • **Ms. Willow:** Our class song goes red, yellow, blue...
- • **Ms. Willow:** ...and then I simply can't remember! The last note is under all those purple squiggles.
- _Quest:_
- _If before music-bird is calm:_
  - • **Ms. Willow:** That bluebird still has my mallet. A kind word might calm it down.
- _If music-bird is calm:_
  - • **Ms. Willow:** You've got my mallet! Red, yellow, blue... and then?
- _If music-bird is calm and not heard bird:_
  - • **Ms. Willow:** That bluebird keeps singing one bright note. Have a listen!
- _If heard bird:_
  - • **Ms. Willow:** Try it on the xylophone!
- _Again:_
- _If milo revealed:_
  - • **Ms. Willow:** Oh, what sweet harmony! Helping Milo find his calm again is the finest song in Cloverhollow, Fae.
- _If sanctuary reward 14:_
  - • **Ms. Willow:** Your flute and kindness filled Ranger Fern's meadow with calm friends! Pure woodland music, dear!
- _If gem reward all:_
  - • **Ms. Willow:** All seven Star Gems, and Ribbon Bunny hops along to your flute now? Simply enchanting, Fae!
- _Otherwise:_
  - • **Ms. Willow:** Play that flute whenever you need a friend, Fae!
  - _If recess:_
    - • **Ms. Willow:** Now, off to recess! The playing field is out the gym's back door.

### Music bird calm

- • **Music Bird:** Tweet! The bluebird puffs out its chest, very pleased with itself.
- • **Music Bird:** It sings one bright, clear note.
- • **Fae:** That note sounds just like the red bar on the xylophone!
- • **Fae:** [if music quest: I've got Ms. Willow's chime mallet back! / otherwise: A little wooden mallet. Whose could it be?]
- _Again:_
- • **Music Bird:** The bluebird hums along to nothing in particular, very softly.

### Xylophone (Music Room)

- _If before music-bird is calm:_
  - • **Fae:** The rainbow xylophone! But there's no mallet to play it with.
- • **Fae:** [if has flute: A little tune of my own! / otherwise: Which bar first?]
- _Bar:_
- • **Choice:** Red
- • **Choice:** Yellow
- • **Choice:** Green
- **Choice:** Blue
- • **Choice:** Stop
- _Red:_
- • **Fae:** <xylophone tune>[if has flute or xylophone notes == 4: ! / otherwise: ...]
- _Yellow:_
- • **Fae:** <xylophone tune>[if has flute or xylophone notes == 4: ! / otherwise: ...]
- _Green:_
- • **Fae:** <xylophone tune>[if has flute or xylophone notes == 4: ! / otherwise: ...]
- _Blue:_
- • **Fae:** <xylophone tune>[if has flute or xylophone notes == 4: ! / otherwise: ...]
- _Next:_
- • **Fae:** Hmm. That doesn't sound like the class song.
- _If not song start:_
  - • **Fae:** Maybe Ms. Willow knows how it goes.
- _If song start and not heard bird:_
  - • **Fae:** Maybe that bluebird knows the last note.
- _Song:_
- • **Ms. Willow:** That's it! That's our class song! Bravo, Fae!
- • **Ms. Willow:** You found the note the scribbles hid. Now come here, I have something for you.
- • **Ms. Willow:** This was my very first flute, when I was just about your age.
- • **Fae:** Ms. Willow gives Fae a little wooden flute, painted with flowers and pastel bands.
- • **Ms. Willow:** Play it, and animal friends will come running to listen.
- • **Fae:** Fae plays a soft little tune.
- • **Ms. Willow:** Oh! There's the bell. Recess!
- • **Ms. Willow:** Out to the playing field with you. Coach Ash props the gym's back door open at recess.

### Piano (Music Room)

- • **Fae:** An upright piano, polished till it shines. Ms. Willow plays the class song on it.

### Song poster (Music Room)

- • **Fae:** Our class song, in big coloured dots... scribbled all over with purple marker!
- • **Fae:** The same purple as the Star Racer scribbles.
- _If not has flute:_
  - • **Fae:** The last note is completely hidden.

### Music window (Music Room)

- • **Fae:** The window's wide open. That's how the kid in the purple hood got in, and out again.
- • **Fae:** A few purple fuzzies are caught on the latch.

### Instrument shelf (Music Room)

- • **Fae:** Tambourines, maracas, a drum, and a triangle. Everything a band needs!

### Oak squirrel calm

- • **Oak Squirrel:** Phew! Sorry about all the acorns.
- • **Oak Squirrel:** That big branch is my favourite spot. This morning a kid in a purple hood swung on it, right across the creek!
- • **Oak Squirrel:** They whooped all the way over. Then, fizz! I had to throw something at everybody.
- • **Fae:** Swing across the creek on that branch... with Coach Ash's lasso!
- _Again:_
- • **Oak Squirrel:** The squirrel hugs an acorn and keeps very, very still.

### Oak branch (Playing Field)

- _If before oak-squirrel is calm:_
  - • **Fae:** A fizzy squirrel is pelting acorns from the big branch! Nobody's getting near it like that.
- _If not has lasso:_
  - • **Fae:** The old oak's branch reaches right across the creek. If only I had a rope...
- • **Fae:** The old oak's branch reaches right across the creek.
- • **Fae:** Fae twirls Coach Ash's lasso, loops it over the branch, and gives it a good tug.
- • **Fae:** Hold on tight... WHEEEE!
- _Again:_
- • **Fae:** Wheee! Fae swings across the creek again.

### Hood stash (Playing Field)

- • **Fae:** A purple backpack, tucked behind the old stump!
- • **Fae:** Purple markers... a bottle of fizzy purple soda... and a Star Racer token.
- • **Fae:** It's the hooded kid's stash! So this is where they ran at PE.
- • **Fae:** Was that a purple hood, way down the path? ...Gone again.
- _Again:_
- • **Fae:** The hooded kid's purple backpack. They haven't come back for it... yet.

### Bridge lever (Playing Field)

- _If bridge down:_
  - • **Fae:** The lever's down, and the old footbridge is across the creek.
- • **Fae:** A lever, way up on the old footbridge's post.
- _If not has lasso:_
  - • **Fae:** It's much too high to reach!
- • **Fae:** Too high to reach... but not for a lasso!
- • **Fae:** Fae loops the lasso over the lever's handle and pulls with all her might.
- • **Fae:** CLUNK! Creeeak... The old footbridge swings down across the creek!
- • **Fae:** Now there's a way back across. Thanks, Coach Ash!

### Hopscotch (Playing Field)

- • **Fae:** Fae hops the whole chalk hopscotch grid on one sneaker, all the way to 7 and back! Maddie awards a stern ten out of ten tail-flicks.

### Tetherball (Playing Field)

- • **Fae:** WHACK! Fae sends the tetherball orbiting the pole while Maddie tracks every loop like a miniature orange satellite!

### Milo foreshadow school

- • **Fae:** Tucked in the quiet corner beside the art wall, Milo hunches over a worn notebook, humming a soft four-note tune: "da-da-da-DUM..."
- • **Maddie:** Mrrrow? Maddie pads straight over and nudges the margin of his page, showing a tiny crayon rocket blasting into huge blank sky.
- • **Milo:** Whoa! Hey, Maddie! Milo snaps the sketchbook shut in a hurry and rubs the back of his neck with a wobbly grin.
- • **Fae:** Hey, Milo! Are you okay? Your rocket page looked awesome!
- • **Milo:** Oh, totally fine, Fae! Just... practicing between bells. Everybody in class already has their big thing, you know? Rosie's kites, your adventures...
- • **Choice:** Want to sketch together after school?
  - • **Milo:** Wait, for real?! Maybe once I finish one really cool page first. So it's actually worth showing.
- • **Choice:** That little hummed tune sounded great!
  - • **Milo:** Heh, thanks... I hum it when the room gets too loud. Makes my brain feel like a rocket countdown: da-da-da-DUM...
- • **Fae:** Milo tucks his pencil behind his ear and gives Fae a shy thumbs-up before turning back to the corner desk.

### Vignette ms rowan

- • **Ms. Rowan:** Parent Art Show is TOMORROW! Twenty-eight skies dried upside-down, glitter landed in my tea, and...
- • **Ms. Rowan:** I had THIRTY-TWO purple markers at eight o'clock sharp! How is an art teacher supposed to paint a twilight sunset without purple?!
- • **Ms. Rowan:** One quick sip of bubbly grape soda to calm my nerves, and WHOOSH! NOW THE HALLWAY IS MY CANVAS!
- • **Maddie:** Mrrrow! Maddie hops neatly onto Fae's boot to keep her orange paws safe from flying lilac droplets.
- • **Fae:** Aw, Ms. Rowan isn't mean at all! She's just stretched way too thin before the Art Show, and that fizzy drink turned stress into a paint tornado!
- _If sue joined:_
  - • **Sue:** Let's brush this whirlwind back into something pretty so she can actually finish her tea!
- _If not sue joined:_
  - • **Fae:** Hold steady, Ms. Rowan! We'll help clear the swirls right back into calm color!

### Vignette mr bell

- • **Mr. Bell:** The hall intercom is stuck, three kids lost left mittens, and somebody typed "TACONADO TUESDAY" on lunch!
- • **Mr. Bell:** I still have two hundred and fourteen students' names to greet before the bell, and my spare clipboard vanished into thin air!
- • **Mr. Bell:** AHEM! TESTING, ONE, TWO, SEVENTEEN! Why is my voice echoing like a foghorn?! ATTENTION, EVERYBODY, ATTENTION!
- • **Fae:** Maddie presses both paws flat over her ears and gives Fae an unmistakable "please turn the principal down" look.
- • **Fae:** Poor Mr. Bell... he cares so much about keeping the whole school running on time that one fizzy sip made every announcement burst out at once!
- _If jordan joined:_
  - • **Jordan:** Let's give him a calm breather before he accidentally announces next month's fire drill too!
- _If not jordan joined:_
  - • **Fae:** Take a deep breath, Mr. Bell! We've got your back!

## Act 1: side trips

### Basement closed (East Hall)

- • **Fae:** The stairwell gate down to the School Craft & Supply Cellar is latched while class is in session.
- • **Fae:** Maybe Caretaker Bramble unlocks it once PE time starts!

### Greenhouse closed (Clover Hills)

- • **Fae:** The glasshouse garden latch is hooked shut for now.
- • **Fae:** Let's go back to the tree house in Meadow Park first, then we can explore the old greenhouse!

### Mill path closed (Playing Field)

- • **Fae:** Tall meadow brambles lean over the creekside footpath to Old Cloverhollow Mill.
- • **Fae:** Let's help out at the school art room first, then follow the creek trail!

### Mill loft locked

- • **Fae:** The upper loft ladder is clamped tight by the oak brake gear!
- • **Fae:** If we ring the four-note gear bell, let Maddie hold the wooden brake plate, and pull the lasso lever, the ladder will unlatch!

### Mill ladder locked (Mill Gearhouse)


### Basement supply note (School Craft & Supply Cellar)

- • **Fae:** A clipboard hung by the supply crates lists Caretaker Bramble's Parent Art Show checklist!
- • **Notice board:** "Two wooden crates on the brass plates, one nimble cat on the third plate, and a lasso tug on the boiler valve lever to stop the suds!"

### Greenhouse bee hive (Cloverhollow Old Greenhouse)

- _If greenhouse honey:_
  - • **Fae:** The bees hum a happy little hello, and the whole hive smells like honey!
- • **Fae:** The honeybees are wide awake, and they left a little jar by the hive with my name on it in pollen!
- • **Fae:** Honey! And five shiny coins stuck to the bottom. Thank you, bees! _(gift snack 1, gift coins 5)_

### Mill yard sign (Old Mill Creek Yard)


### Gearhouse flour notes (Mill Gearhouse)

- • **Fae:** Flour-dust notes are chalked cleanly across the oak beam beside the chutes!
- • **Notice board:** "Four-note mill chime: Blue, Red, Yellow, Green (Left, Up, Right, Down)."
- • **Notice board:** "Have Maddie hold the wooden brake plate, then tug the loft lever with your Rainbow Lasso to unlock the bell loft ladder!"

### Gearhouse gears (Mill Gearhouse)


### Basement mural (School Craft & Supply Cellar)

- • **Fae:** A cheerful painted tree mural stretches right across the cellar floorboards!
- • **Fae:** Little trails of sparkly purple suds curve from the north supply crates toward the boiler pipes.
- • **Fae:** Two heavy craft crates sit near a pair of brass switches, and a third little switch looks just Maddie's size!

### Basement boiler

- _If basement valve closed:_
  - • **Fae:** The brass boiler pipes hum softly with a steady, cozy warmth. Not a single fizzy bubble left!
- • **Fae:** Warm copper pipes rattle along the cellar wall, puffing tiny purple soap bubbles from a loose valve!
- • **Fae:** The shutoff lever sits across the soapy spill. Coach Ash's Rainbow Lasso could loop it cleanly from here!

### Basement lost found

- • **Fae:** Neatly sorted lost-and-found bins hold spare chalk boxes, striped mittens, and ribbons for the Parent Art Show.
- • **Fae:** Someone tucked a tidy checklist on top: "Forty folding chairs, ten paint smocks, one shiny mop bucket."

### Vignette custodian (School Craft & Supply Cellar)

- • **Fae:** A crumpled Parent Art Show schedule rests beside a tilted mop bucket, ringed with sticky purple fizz.
- • **Fae:** Poor Caretaker Bramble stayed down here all morning setting up chairs and paint tubs for the whole school.
- • **Fae:** One sip from a strange fizzy purple soda bottle left by the stairs sent his brooms spinning in circles!
- • **Fae:** Let's help him slow down and catch his breath, Maddie!

### Custodian calm

- • **Caretaker Bramble:** Whew! My stars, Fae, my brooms were dancing faster than my boots could keep up!
- • **Caretaker Bramble:** I was hauling chairs and mop buckets for the Parent Art Show when I took a sip of a fizzy purple soda someone left by the cellar steps.
- • **Caretaker Bramble:** Next thing I knew, every sponge and bristle in the cellar was swirling in sparkly bubbles!
- • **Caretaker Bramble:** Thank you both for helping me catch my breath, Fae and Maddie. Take these spare coins and a crisp snack for the road! _(gift coins 12, gift snack 1)_
- _If basement valve closed:_
  - • **Caretaker Bramble:** And you even shut off the fizzing boiler valve! The whole cellar shines like new!
- _If art-teacher is calm and taco-chef is calm and mill-keeper is calm:_
  - • **Caretaker Bramble:** With the school cellar, art room, old mill, and Clover Hills all calm again, the east road past the plaza toward Bubblegum Bay is wide open!
- _Again:_
- _If basement valve closed:_
  - • **Caretaker Bramble:** The cellar pipes are humming like a lullaby now! Come say hello anytime, Fae and Maddie!
- _Otherwise:_
  - • **Caretaker Bramble:** If that boiler valve over by the soapy spot keeps sputtering, a quick Rainbow Lasso tug on its lever will close it right up!

### Greenhouse terrarium (Cloverhollow Old Greenhouse)

- • **Fae:** The flower bed is all shut buds, and the tiny clovers in the glass are curled up asleep. They need sun!
- • **Fae:** A sunbeam comes in from the west side. If that crate moves out of the way, the two brass mirrors could carry it right here!
- _Bloomed:_
- _If greenhouse terrarium.bloomed > 1:_
  - • **Fae:** Red, then yellow, then green, all open in a row. The bed looks so happy!
- • **Fae:** Red, then yellow, then green! And look, a whole ring of four-leaf clovers opened in the glass!
- • **Fae:** Tucked beneath the leaves are ten shiny coins and a fresh Sunberry Seed packet! _(gift coins 10, gift seed sunberry 1)_

### Greenhouse sun bloom (Cloverhollow Old Greenhouse)

- • **Fae:** The flowers opened! Red, then yellow, then green... that's not just pretty, that's a song!

### Greenhouse bees wake (Cloverhollow Old Greenhouse)

- • **Fae:** Bzz! The bees are awake, and off they go to the flower bed!
- • **Fae:** The vines are letting go of the corner. Now I can get to their hive!

### Greenhouse bell fluteless

- • **Fae:** A little bee bell. It looks like it wants a tune, but I don't have anything to play yet.

### Greenhouse seed rack (Cloverhollow Old Greenhouse)

- • **Fae:** Rosie's cedar seed-drying rack smells like sweet clover, mint, and warm terracotta!
- • **Fae:** Little paper envelopes line the shelves: "Sunberry Starter", "Meadow Clover", and "Honeybee Bouquet".
- • **Choice:** Read the honeybee card
  - • **Notice board:** "Sleepy honeybees wake to the colours of their flowers, in the order they bloom. No sun, no blooms!"
- • **Choice:** Step back
  - • **Fae:** The glasshouse feels cozy and bright as a sunny afternoon.

### Greenhouse trough

- • **Fae:** Clear rainwater fills the wooden watering trough, with three floating clover blossoms spinning gently on top.
- • **Fae:** Maddie peeks over the rim, blinks at her own reflection, and gives a dignified little purr.

### Mill waterwheel (Old Mill Creek Yard)

- _If mill wheel restored:_
  - • **Fae:** The giant oak waterwheel turns in a smooth, splashing rhythm! Sparkling creek water glints off every timber paddle!
- • **Fae:** The grand wooden waterwheel sits jammed under a crust of sparkly purple foam, creaking against the creek current.
- • **Fae:** Once we calm whatever's rattling upstairs in the mill tower, this wheel will spin smoothly again!

### Mill dock sign

- • **Notice board:** A weathered timber board nailed beside the millrace dock reads in neat chalk letters:
- • **Notice board:** "Bridge gate stuck? Tug the dock crate onto the sunken stone switch with a Rainbow Lasso, or swing straight across the creek beam!"

### Mill gear markings

- • **Fae:** Flour-dust notes are chalked cleanly across the oak beam beside the chutes:
- • **Notice board:** "Four-note mill chime: Red, Blue, Green, Yellow (Up, Left, Down, Right)."
- • **Notice board:** "Step Maddie onto the wooden brake plate, then loop the loft lever with your Rainbow Lasso to unlatch the bell loft!"

### Mill oak gears

- _If mill gears solved:_
  - • **Fae:** The giant oak cogwheels click into alignment with a gentle wooden hum, freeing the ladder up to the Bell Loft!
- • **Fae:** Huge carved oak gears sit locked behind grain chutes dusted in soft white flour.
- • **Fae:** Tuning the gear bell, holding the wooden brake plate, and pulling the loft lever should get them turning again!

### Vignette mill keeper (Mill Bell Loft)

- • **Fae:** A flour-dusted baker's ledger lies open by the loft rafters, dotted with bubbly purple spots.
- • **Fae:** Millkeeper Bram stayed up all night grinding golden grain for Bon Appetit Cafe's festival loaves!
- • **Fae:** When a purple-fizz spill jammed the waterwheel gears, the flour sacks started whirling and rattled his nerves completely!
- • **Fae:** Let's help Bram calm down and get the mill wheel turning gently again!

### Mill keeper calm

- • **Millkeeper Bram:** Ooh... my spinning hat! Did the whole bell loft just stop wobbling?
- • **Millkeeper Bram:** I stayed up past midnight milling flour for Chef Bea's festival loaves, and when a streak of purple fizz jammed the waterwheel, every sack up here took off spinning!
- • **Millkeeper Bram:** Listen to that steady splash outside, the old Cloverhollow waterwheel is turning smoothly again!
- • **Millkeeper Bram:** You and Maddie are true town heroes, Fae! Go ring the gleaming Brass Mill Bell in the center frame. I'd be proud for you to carry its chime as a keepsake! _(gift coins 18, gift treat maple-brittle 1)_
- _If art-teacher is calm and taco-chef is calm and custodian is calm:_
  - • **Millkeeper Bram:** With the old mill, school, and Clover Hills all humming again, the east road past the plaza toward Bubblegum Bay is wide open!
- _Again:_
- _If mill bell keepsake:_
  - • **Millkeeper Bram:** The waterwheel hums like clockwork and the flour sacks are stacked neat as pancakes. Thank you again, Fae and Maddie!
- _Otherwise:_
  - • **Millkeeper Bram:** Step right up to the Brass Mill Bell by the center frame whenever you're ready to claim its keepsake chime!

### Mill brass bell (Mill Bell Loft)

- _If mill bell keepsake:_
  - • **Fae:** The polished Brass Mill Bell shines in the afternoon sunbeams, humming with a warm golden echo over Cloverhollow.
- _If mill-keeper is calm:_
  - • **Fae:** Fae gently taps the gleaming Brass Mill Bell. A clear, golden note rings out over the rooftops of Cloverhollow!
  - • **Fae:** Millkeeper Bram smiles and presses a miniature Brass Mill Bell keepsake charm into Fae's palm, along with fifteen coins and a cozy snack! _(gift coins 15, gift snack 1)_
- • **Fae:** A grand brass bell hangs in its oak frame, dusted in sparkling flour. Better help Millkeeper Bram calm down before ringing it!

### Mill loft grab keepsake (Mill Bell Loft)

- • **Fae:** Wait a second! The golden treasure chest beside the center bell frame is glowing bright for us!
- • **Fae:** Let's open it and claim the Brass Mill Bell keepsake before climbing back down the loft ladder!

### Mill loft window

- • **Fae:** Through the tall sunlit loft window, all of Cloverhollow stretches out like a watercolor postcard: red school roofs, Meadow Park's green treetops, and the sparkling mill creek below!

## Act 2: Bubblegum Bay

### Sue (Bubblegum Bay)

- • **Sue:** Whoa, hi! Careful, these planks are a little wobbly.
- • **Sue:** I'm Sue! I fish this dock rain or shine, only today the bay fish are doing fizzy backflips!
- • **Sue:** And that dramatic bluebird keeps kick-flipping sand straight into my favorite bait bucket.
- • **Sue:** Hold on... purple fizz? Did a kid in a purple hood tear through here too?!
- • **Choice:** Yes! I'm following their trail.
  - • **Sue:** Hah, I KNEW it! Grab your gear, captain, count me and my lucky rod in!
- • **Choice:** I think so. Want to help me find out?
  - • **Sue:** Are you kidding? Of course! Let me grab my rod.
- • ~ sue_joined = true

### Bluebird calm

- • **Bay Bluebird:** Chirp! Thank you, Fae. My feathers finally stopped buzzing like a seaside kazoo!
- • **Bay Bluebird:** That kid in the purple hood zipped right up the trail toward the snowy mountains!
- _Again:_
- • **Bay Bluebird:** Chirp-chirp! Smooth tides, zero sand in Sue's bait bucket. The bay feels sunny again!

### Gull calm

- • **Lookout Gull:** Squawk! Listen, I am deeply embarrassed about the great sandwich heist. I couldn't stop myself!
- • **Lookout Gull:** A kid in a purple hood tossed me a fizzy cracker, and suddenly my brain yelled "ACQUIRE ALL SNACKS!"
- • **Fae:** A fizzy cracker? Everywhere that hooded kid sprints, the whole valley gets turned up to eleven.
- _Again:_
- • **Lookout Gull:** Strict lookout duty from now on. Zero unauthorized picnic raids, scout's honor!

### Crab calm

- • **Sandy Crab:** Click-click! Thank you, small friend. My claws feel calm as the tide.
- • **Sandy Crab:** A kid in a purple hood rolled me a fizzy bottle, and naturally I snip-snipped the cap clean off!
- • **Sandy Crab:** Next thing I knew, bubbles went straight to my shell and I was challenging driftwoods to a snip-off!
- _Again:_
- • **Sandy Crab:** The south tide pools have the finest afternoon foam. Polite snips only! Click!

### Beach frog calm

- • **Beach Frog:** Ribbit! Cool sand between my toes and zero soda bubbles in my tide pool. Five stars, Fae!
- _Again:_
- • **Beach Frog:** Ribbit! The frog lounges in a shallow tide pool like a tiny green tourist on vacation.

### Bay sign (Bubblegum Bay)

- • **Sign:** BUBBLEGUM BAY. Fishing, splashing, and ambitious sandcastles welcome! (Seagull snack treaties remain strictly unenforced.)

### Bay picnic (Bubblegum Bay)

- • **Fae:** A beach picnic: watermelon slices, a sun hat, and a sandy towel.
- _If before bluebird is calm:_
  - • **Fae:** Everything's covered in sand. That bluebird again!
- _Back:_
- • **Fae:** A sharp whistle cuts across the bay. "TWEEEET!"
- • **Lifeguard:** "NOBODY splashes on MY beach!"
- • **Fae:** It's the lifeguard, and she's all fizzy!
- _Fizzy:_
- • **Fae:** The lifeguard is out by the dock, blowing her whistle at everyone!
- _Shared:_
- • **Fae:** The picnic is peaceful now. Ms. Coral shared her watermelon with everyone!

### Shells (Bubblegum Bay)

- • **Fae:** Pastel pink and cream shells! When Fae holds one to Maddie's ear, Maddie blinks solemnly at the tiny ocean roar inside.

### Lifeguard

- • **Ms. Coral:** WHOA, kiddos! My head was all fizzy, like a shaken-up soda!
- • **Ms. Coral:** One sip of a fizzy purple soda from a kid in a purple hood, and I blew my whistle at everybody on my beach.
- • **Ms. Coral:** Sorry about the whistle blast, kiddos!
- • **Ms. Coral:** Here, share my watermelon. _(gift snack 3)_
- _Again:_
- • **Ms. Coral:** Ms. Coral smiles and checks the beach. "All clear, kiddos!"
- • **Ms. Coral:** "Oh, and mind the south rocks! Little crabs have been skittering there all morning, clicky-clacky!"
- _If bay boat charm:_
  - • **Ms. Coral:** "I waved from the lifeguard chair when I saw your pastel rowboat gliding across the sunny cove!"
- _If sue cottage visited:_
  - • **Ms. Coral:** "Sue's beach cottage looks extra bright today! Nothing beats friends hanging out by the tide!"

### Bay souvenirs (Bubblegum Bay)

- _If buster reward and bay boat charm:_
  - • **Bay keeper:** Spotted your pastel rowboat and lucky sea-glass clover out on the bay, Fae! Ready for fresh taffy?
- _If buster reward:_
  - • **Bay keeper:** Hey, Buster's Golden Star-Line Whistle! Welcome back to the seaside stand, Star-Line Explorer!
- _Otherwise:_
  - • **Bay keeper:** Welcome to the Bubblegum Bay seaside stand! Fresh pastel Sea-Salt Taffy and sunny bay keepsakes!
- _If buster quest and not stamp bay:_
  - • **Bay keeper:** A Star-Line Stamp Card from Buster? Stamp! One shiny Bubblegum Bay wave stamp, all yours!
- _If coins < 9 and ready fish == 0:_
  - • **Bay keeper:** Sea-Salt Taffy is 9 coins a bag. Come back whenever your pockets jingle!
- • **Choice:** Buy Sea-Salt Taffy (9 coins) _(if coins >= 9)_
  - • **Bay keeper:** One pastel bag of chewy Sea-Salt Taffy! Beach and cavern critters adore it! _(buy -treat: sea-salt-taffy 9)_
- • **Choice:** Trade a bay catch for 12 Arcade Tickets (<ready fish> ready) _(if ready fish > 0)_
  - • **Bay keeper:** Ooh, what a shiny Bubblegum Bay catch! Here are twelve crisp arcade tickets for your trip back to town! _(trade -fish: tickets 12)_
- • **Choice:** Trade a bay catch for 14 Coins (<ready fish> ready) _(if ready fish > 0)_
  - • **Bay keeper:** A fresh bay treasure! Here are fourteen shiny coins for your purse! _(trade -fish: coins 14)_
- • **Choice:** Not now
  - • **Bay keeper:** Enjoy the ocean breeze, Fae! Stop by anytime!
- • **Choice:** Coral Pier Catch-of-the-Tide orders _(if ready fish > 0)_

### Bay boats (Bubblegum Bay)

- • **Fae:** Pastel wooden rowboats bob gently beside the south pier, ready for a sunny harbor ride!
- • **Fae:** A painted harbor tag says: "Free community boats - just bring the oars back tidy!"
- • **Choice:** Take a row out to the sunny cove
- • **Choice:** Row out to Starlight Island! _(if sue joined)_
  - • **Fae:** All aboard! Fae and the crew dip the oars and glide across Bubblegum Bay toward Starlight Island!
- • **Choice:** Stay by the pier
  - • **Fae:** Maybe after a little more exploring!
- _Cruise:_
- • **Fae:** Splash, splash! The pastel rowboat glides out across Bubblegum Bay's sparkling water.
- _If sue joined:_
  - • **Sue:** Sue dips her fingers into the warm waves and grins. "Best cove on the whole coast, Fae!"
- _If jordan joined:_
  - • **Jordan:** Jordan squints out past the sunlit ripples. "Whoa, you can see the pebbles down there!"
- _If pup with me:_
  - • **Fae:** The Pond Pup leans over the bow with flapping ears, barking at every glittery splash!
- _Otherwise:_
  - • **Fae:** Maddie curls up on the dry bow bench, blinking lazily in the warm sea breeze.
- _If not bay boat charm:_
  - • **Fae:** Ooh! Something shimmers on a smooth pebble bar... a Sea-Glass Clover and ten shiny coins! _(gift coins 10)_
  - • **Fae:** What a lucky harbor treasure! I'll write this sunny cove row in my journal.
- _Otherwise:_
  - • **Fae:** Golden ripples dance below the oars while tiny silver minnows dart under the boat!
- • **Fae:** Time to turn around and row back to the pier!

### Island boat (Starlight Island)

- • **Fae:** Our pastel wooden rowboat bobs gently beside Starlight Island's sunny landing pier, oars tucked neatly inside.
- • **Choice:** Row back to Bubblegum Bay
  - • **Fae:** Oars in! Fae and the crew glide across the sparkling waves back to Bubblegum Bay!
- • **Choice:** Stay on Starlight Island
  - • **Fae:** Let's enjoy the island breeze a little longer!

### Island shells (Starlight Island)

- • **Fae:** Four giant pastel seashells curve around the sparkling tide pool, humming softly in the sea breeze from left to right: Coral-Red, Butter-Yellow, Mint-Green, and Sky-Blue!
- _Puzzle menu:_
- • **Choice:** Tap the shells from left to right: Red, Yellow, Green, Blue!
  - • **Fae:** Ding! The Coral-Red shell rings out with a warm, rosy chime!
  - • **Fae:** Ting! The Butter-Yellow shell answers with a bright, sunny note!
  - • **Fae:** Ring! The Mint-Green shell joins in like sparkling sea foam!
  - • **Fae:** Bong! The Sky-Blue shell crowns the melody in shimmering ocean harmony!
  - _If has flute:_
    - • **Fae:** Fae lifts her silver flute and weaves a shimmering fifth harmony note right over the four shells, making the whole tide pool sparkle!
  - _If sue joined:_
    - • **Sue:** Whoa, listen to that tide-pool chorus! Every shell on the bay is humming along!
  - • **Fae:** Bubbles dance up from the clear water... revealing a sparkling Tide-Pool Pearl Cache tucked with twenty shiny coins! _(gift coins 20)_
- • **Choice:** Tap a playful random chord
  - • **Fae:** Boing-plink-bonk! The giant shells giggle back with a silly jazzy wobble!
  - _If jordan joined:_
    - • **Jordan:** Haha, free-form seashell jazz! Try tapping them straight from left to right, Fae!
  - _Otherwise:_
    - • **Fae:** Haha, silly seashell jazz! Let's try tapping them from left to right!
- • **Choice:** Just listen to the waves
  - • **Fae:** The tide pool laps gently against the four pastel shells.
- _Replay menu:_
- • **Choice:** Play the four-note seashell harmony again
  - • **Fae:** Ding! Coral-Red rings warm and bright!
  - • **Fae:** Ting! Butter-Yellow sparkles across the water!
  - • **Fae:** Ring! Mint-Green hums with the ocean breeze!
  - • **Fae:** Bong! Sky-Blue finishes the soothing tide-pool chord!
  - _If has flute:_
    - • **Fae:** Fae's flute floats a gentle silver harmony above the waves.
- • **Choice:** Just listen to the waves
  - • **Fae:** The four pastel shells hum peacefully beside the sparkling tide pool.

### Island lighthouse (Starlight Island)

- • **Fae:** A warm brass plaque gleams beside the arched wooden door of the coral-striped Tide-Pool Lighthouse: "Guiding Bubblegum Bay's boats safely home since the first sunny tide."
- _If not island lighthouse checked:_
  - • **Fae:** Look, tucked right on the sunlit threshold is a ribbon-tied Lighthouse Sea-Breeze Snack Tin from the harbor keeper! _(gift snack 2)_
  - _If sue joined:_
    - • **Sue:** Sweet! Two fresh sea-breeze snacks for the crew—this lighthouse keeper thinks of everything!
- _If has lantern:_
  - • **Fae:** A tiny sea-star etched at the bottom of the brass plaque hints that sea-fairy starlight runes shimmer along the clover meadow rise under a violet lantern!
- _Otherwise:_
  - • **Fae:** The brass lantern high overhead glows warmly across the turquoise waves of Bubblegum Bay.

### Island bottle (Starlight Island)

- • **Fae:** Resting in the warm sand beside the driftwood log is a corked sea-glass bottle with a rolled cream letter inside!
- • **Fae:** Fae pops the cork and unrolls the sunlit harbor note: "Fair winds and bright skies to whoever discovers Starlight Island! — An old Bubblegum Bay explorer."
- • **Fae:** Clink! Fifteen shiny bay coins slide right out from the folded parchment! _(gift coins 15)_
- _If jordan joined:_
  - • **Jordan:** A real message in a bottle! Now this officially counts as a legendary island expedition!
- _Again:_
- • **Fae:** Fae tucked the old Bubblegum Bay explorer's sunlit note safely back inside the sea-glass bottle beside the driftwood log.

### Island beacon glow (Starlight Island)

- • **Fae:** Under Jordan's blacklight lantern, bioluminescent sea-fairy starlight runes blossom across the clover meadow rise!
- • **Glow Note:** "STARLIGHT BEACON VERSE: As long as the coral tower shines above the tide pool, every friend on Bubblegum Bay finds a warm harbor!"
- • **Fae:** Ooh! Ten moonlit coins shimmer right beside the glowing bluebell runes! _(gift coins 10)_
- _Again:_
- • **Fae:** The bioluminescent Starlight Beacon Verse shimmers softly across the meadow: "As long as the coral tower shines above the tide pool, every friend on Bubblegum Bay finds a warm harbor!"

### Milo foreshadow bay

- • **Fae:** Half-buried beside the pastel tide shells glints a bent purple-fizz bottlecap tucked inside a crumpled wrapper.
- • **Fae:** Fae smooths the damp paper open carefully. There's something faint sketched along the inside fold!
- • **Fae:** [if has lantern: Under the blacklight lantern's soft violet glow, a tiny hand-drawn rocket and three crooked stars shimmer to life beside a scratched-out word! / otherwise: Catching the bright coastal sunlight, faint lilac ink reveals a tiny hand-drawn rocket and three stars beside a scratched-out word!]
- _If sue joined:_
  - • **Sue:** Whoa, let me see! A rocket doodle? Whoever dropped this doesn't draw like a villain, they draw like a kid from school!
- • **Maddie:** Mrrrow? Maddie pats the shiny bottlecap gently with one velvet paw and tilts her ears.
- • **Fae:** Why would somebody scribble out their own little rocket like that... I'm saving this clue in my journal.

### Vignette ms coral

- • **Ms. Coral:** Three runaway beach balls! A flock of gulls staging an organized watermelon heist! And sunscreen straight in my left eyebrow!
- • **Ms. Coral:** Nineteen kiddos cannonballing at the same second, and I haven't had one quiet breath since sunrise!
- • **Ms. Coral:** TWEEEEET! Wait, why does that purple soda make my whistle feel ten times louder?! NOBODY EVEN LOOKS AT THE TIDE!
- • **Maddie:** Maddie puffs her orange tail to twice its normal width at the shrill whistle blast.
- • **Fae:** Aw, Ms. Coral works nonstop keeping the whole beach safe! That fizzy drink just cranked her lifeguard worries up to tidal-wave volume!
- _If sue joined:_
  - • **Sue:** Hang in there, Ms. Coral! We'll catch every runaway beach ball until the bay feels sunny again!
- _If not sue joined:_
  - • **Fae:** Don't worry, Ms. Coral! We'll help you catch your breath and save the picnic!

## Act 2: side trips

### Tackle charm stand (Coral Pier Market)

- • **Bay keeper:** A sunlit wooden stall draped with woven nets, painted wooden bobbers, and pastel sea-glass charms!
- • **Bay keeper:** "Welcome to Coral Pier Market, young explorer! Every traveler heading down the coast deserves a lucky Tackle Charm!"
- • **Choice:** Accept the Lucky Tackle Charm
  - • **Bay keeper:** "Clip this pearlescent cork charm right to your pack! Here are ten market coins and a bag of chewy Sea-Salt Taffy for the road!" _(gift coins 10, gift treat sea-salt-taffy 1)_
  - _If sue joined:_
    - • **Sue:** "Whoa, real sea-glass tackle work! That charm is gonna bring us shiny tides all day, Fae!"
- • **Choice:** Browse the stall a moment
  - • **Bay keeper:** "Take your time! The lucky Tackle Charm stays right on the front hook whenever you want it."
- _Browse:_
- • **Bay keeper:** "Look at that Lucky Tackle Charm catching the harbor sunlight! Need fresh Sea-Salt Taffy or Fish Crackers before exploring the cove?"
- • **Choice:** Buy Sea-Salt Taffy (9 coins) _(if coins >= 9)_
  - • **Bay keeper:** "One bright bag of pastel Sea-Salt Taffy, spun right on the pier!" _(buy -treat: sea-salt-taffy 9)_
- • **Choice:** Buy Fish Cracker (8 coins) _(if coins >= 8)_
  - • **Bay keeper:** "Crunchy harbor Fish Crackers! Otters, pelicans, and crabs go wild for these!" _(buy -treat: fish-cracker 8)_
- • **Choice:** Just admiring the charms
  - • **Bay keeper:** "Fair winds and bright boards, Fae! Come back anytime!"

### Tidal market bench (Coral Pier Market)

- • **Fae:** A wide cedar boatwright bench smoothed by years of salt breeze, stacked with coiled ropes, brass cleats, and a carved compass rose.
- _If sue joined:_
  - • **Sue:** "I used to sit right here watching the harbor keepers paint fresh stripes on the rowboats!"
- _If harbor-master is calm:_
  - • **Fae:** A chalked harbor note pinned to the armrest reads: "Whispering Kelp Cove tides are calm and Captain Anchor's buoys are all lined up!"
- _Otherwise:_
  - • **Fae:** A chalked harbor note pinned to the armrest says: "Watch for playful otters down in Whispering Kelp Cove — they love borrowing spare buoys!"

### Tidal market chimes (Coral Pier Market)

- • **Fae:** Strings of frosted sea-glass and scalloped pastel shells sway above the east promenade, ringing a breezy four-note coastal chord!
- • **Maddie:** Maddie tilts her ears toward the tinkling chimes and bats playfully at a dancing sunbeam on the planks.
- _If grotto cleared:_
  - • **Fae:** "Listen! The pier chimes match the Pearl Chorus Sanctuary song note for note!"

### Kelp cove locked (Bubblegum Bay)

- • **Fae:** Tall amber kelp ribbons sway across the sandy cove inlet where lively splashes echo from the tide pools!
- • **Fae:** Wait... those cove critters sound extra bouncy today. Let's team up with Sue down by Bubblegum Bay's pier before wading in!

### Kelp cove sign (Whispering Kelp Cove)

- • **Sign:** WHISPERING KELP COVE. Mind the tide pools, watch for playful otters and pelicans, and salute Captain Anchor by the old hull!
- _If harbor-master is calm:_
  - • **Fae:** Gentle turquoise ripples lap across the sand now that the cove is peaceful again!

### Kelp cove wreck (Whispering Kelp Cove)

- • **Fae:** Half-buried in warm golden sand rests the painted cedar hull of an old harbor tender, its prow still decorated with pastel bunting flags.
- _If harbor-master is calm:_
  - • **Fae:** Captain Anchor already patched two loose planks and hung a tidy brass lantern from the bowsprit!
- _Otherwise:_
  - • **Fae:** Inside the shaded hull, tidy stacks of tide charts rattle whenever Captain Anchor rings his brass bell nearby.

### Harbor master vignette (Whispering Kelp Cove)

- • **Fae:** A salt-stained harbor logbook lies open beside the driftwood stern, its margins crowded with frantic penciled tide tables.
- • **Captain Anchor:** "High tide at nine! Supply skiff at nine-oh-two! Three otters borrowed my spare buoys and a pelican swallowed my lunch whistle!"
- • **Captain Anchor:** "Then a kid in a purple hood handed me a sparkly grape tonic to 'keep up the pace'... and now I can't stop ringing this bell!"
- • **Fae:** Aw, Captain Anchor was just trying to keep every single boat on time by himself! Let's help him catch his breath!
- _If sue joined:_
  - • **Sue:** "Hang tight, Captain! We'll round up those runaway buoys and calm the cove down!"

### Harbor master calm

- • **Captain Anchor:** Whew! Captain Anchor wipes his brow and rests his brass tide bell neatly against his knee.
- • **Captain Anchor:** "I got so wound up trying to run every tide chart alone that one sip of that kid's fizzy purple soda sent my bell clanging nonstop!"
- • **Captain Anchor:** "Thank you kindly, Fae and crew! Take these harbor snacks and coins for bringing calm tides back to Whispering Kelp Cove!" _(gift coins 20, gift snack 2)_
- _If sue joined and bluebird is calm and lifeguard is calm and treasure found and island shells solved and glass-sculptor is calm:_
  - • **Captain Anchor:** "Bubblegum Bay, Kelp Cove, and the Sunken Grotto are all calm as glass! The Cliffside Trail south to the mountains is clear whenever you're ready!"
- _Again:_
- • **Captain Anchor:** "Smooth sand, steady breeze, and not a single runaway buoy in sight! The otters even lined up my floats by color!"

### Otter calm

- • **Bubble Otter:** Squeak-chirp! The Bubble Otter rolls happily onto its back and balances a smooth pink pebble on its nose!
- • **Bubble Otter:** "That kid in a purple hood dropped a fizzy soda bottle in the kelp, and suddenly every wave turned into bubble bath chaos!"
- _Again:_
- • **Bubble Otter:** Chirp! The Bubble Otter floats contentedly in the shallows, blowing neat tiny rings of sea foam.

### Pelican calm

- • **Tide Pelican:** Clack-clack! The Tide Pelican folds its broad wings neatly and coughs up three polite, uncracked seashells.
- • **Tide Pelican:** "One splash of purple fizz from that speedy hooded kid, and my pouch started flapping like a mainsail in a gale!"
- _Again:_
- • **Tide Pelican:** The Tide Pelican gazes peacefully out across Whispering Kelp Cove, keeping watch over the tide flats.

### Grotto entry locked (Starlight Island)

- • **Fae:** A recessed stone archway draped in shimmering coral moss overlooks a staircase down into a glowing sea-glass grotto!
- • **Fae:** A smooth shell seal holds the arch shut for now. Maybe playing Starlight Island's giant seashell chorus will wake the tide lock!

### Grotto entry tablet (Sea-Glass Descent)

- • **Sign:** Carved in pearlescent stone beside the north arch: "SEA-GLASS DESCENT. Guide raw daylight across two mirrors to the basin crystal, and let Sue and Maddie hold the twin companion stones."
- _If grotto entry solved:_
  - • **Fae:** Both tide seals glow bright turquoise! The north passage to Echo Tide Vault stands wide open!
- _Otherwise:_
  - • **Fae:** Notice the shimmering grapple ring hovering right over the tide pool for Fae's Rainbow Lasso!

### Grotto entry gate locked (Sea-Glass Descent)

- • **Fae:** A lattice of luminous sea-glass bars still guards the north archway into Echo Tide Vault!
- • **Fae:** To open the grotto gate, angle the two sunlight mirrors into the east receiver and have Sue and Maddie stand on their matching companion plates!

### Grotto vault mural (Echo Tide Vault)

- • **Sign:** Painted across the terracotta arch is a swirling sea-glass spiral: two gliding pearl orbs resting on recessed tide plates, crowned by a four-wind seashell bell.
- • **Sign:** "Clear the drifted crate with a rope tug, glide both pearl shells home, and answer the seashell bell: North, East, South, West."
- _If grotto vault solved:_
  - • **Fae:** The terracotta vault chimes softly! The north shell arch into Pearl Chorus Sanctuary is open!

### Grotto vault locked (Echo Tide Vault)

- • **Fae:** The pearlescent shell doors to Pearl Chorus Sanctuary remain sealed tight!
- • **Fae:** Slide both pearl shells onto the vault's two pressure plates and play North, East, South, West on the seashell bell to open the way!

### Glass sculptor vignette (Pearl Chorus Sanctuary)

- • **Fae:** Beside the central pearl pedestal sits a velvet tool roll filled with tiny wooden mallets, pastel sea-glass sketches, and an empty purple bottle.
- • **Sculptor Marina:** "The harbor festival lantern show is coming up, and every single sea-glass chime had to be flawless! Three sleepless nights polishing prisms..."
- • **Sculptor Marina:** "Then a kid in a purple hood offered me a sparkling berry refresher, and suddenly my hands started spinning every prism at once!"
- • **Fae:** No wonder the grotto echoes were ringing so wildly! Sculptor Marina poured her whole heart into her artwork. Let's help her slow down!

### Glass sculptor calm

- • **Sculptor Marina:** Sculptor Marina exhales a long, relieved breath as the purple shimmer fades from her turquoise goggles.
- • **Sculptor Marina:** "Oh, thank goodness! After that hooded kid's fizzy drink, I tried to tune a hundred sea-glass chimes in one breath and nearly rattled the sanctuary roof!"
- • **Sculptor Marina:** "Your harmony steadied every single prism, Fae. Please check the Chorus Pearl on the central pedestal whenever you're ready, and take these sanctuary gifts!" _(gift coins 25, gift snack 2)_
- _If sue joined and bluebird is calm and lifeguard is calm and treasure found and harbor-master is calm and island shells solved:_
  - • **Sculptor Marina:** "With the whole coast, Kelp Cove, and the Sea-Glass Grotto in harmony, the Cliffside Trail south toward the mountains is clear for your crew!"
- _Again:_
- • **Sculptor Marina:** "Listen to the grotto now, Fae. Soft waves, clear sea-glass notes, and zero hurried chiseling! Best studio on Bubblegum Bay!"
- _If sea glass pearl:_
  - • **Sculptor Marina:** "The Sea-Glass Chorus Pearl shines brightest in a kind traveler's hands!"

### Grotto heart grab keepsake (Pearl Chorus Sanctuary)

- • **Fae:** Wait! Don't leave the sanctuary yet — the glowing treasure chest by the central pedestal is shining for us!
- • **Fae:** Let's open it and take the Sea-Glass Chorus Pearl keepsake before heading back out!

### Sea glass chorus pearl (Pearl Chorus Sanctuary)

- _If before glass-sculptor is calm:_
  - • **Fae:** A luminous opalescent pearl rests inside a sea-glass cradle atop the central pedestal, humming nervously as fizzy echoes bounce around the chamber.
  - • **Fae:** Let's calm Sculptor Marina first so the sanctuary's sea-glass song can settle!
- • **Fae:** Now that the grotto is peaceful, the Sea-Glass Chorus Pearl opens in a warm wave of pastel turquoise and rose light!
- • **Fae:** Fae cradles the singing keepsake as soft four-note chimes drift all the way back up to Starlight Island and Coral Pier Market! _(gift coins 30, gift snack 2)_
- _If sue joined:_
  - • **Sue:** "Whoa, we cleared the whole Sunken Sea-Glass Grotto! Wait till Bubblegum Bay hears this pearl sing!"
- _Admired:_
- • **Fae:** The Sea-Glass Chorus Pearl glows softly in Fae's keepsake pouch, answering the sanctuary waves with a gentle coastal hum.

## Act 3: Pinecone Pass

### Jordan (Pinecone Pass)

- • **Jordan:** Whoa, watch out! That hamster's gone totally fizzy!
- • **Jordan:** It keeps pelting snowballs at hikers, mailboxes, and even our innocent, very polite snowman!
- • **Jordan:** I'm Jordan, by the way. I know every switchback, shortcut, and pine tree on this mountain!
- • **Choice:** Let's calm it down together!
  - • **Jordan:** Now you're talking! Stick with me, I'll juggle pinecones to keep its eyes busy!
- • **Choice:** Did a kid in a purple hood come by?
  - • **Jordan:** Someone in a purple hood tore right past on a sled, laughing into the wind! Let's track 'em down together!
- • ~ jordan_joined = true

### Hamster calm

- • **Hiker Hamster:** Squeak! Oh, thank goodness. My scarf feels warm and my paws finally stopped vibrating!
- • **Hiker Hamster:** That kid in the purple hood? They darted down a hidden mountain trail you can only spot after dark...
- • **Fae:** A hidden mountain trail that only shows up at night?
- • **Jordan:** Trail blazes glow under ultraviolet light! Here, Fae, take my blacklight lantern!
- • **Fae:** Jordan hands Fae his blacklight lantern: a big round purple lens on a rainbow handle.
- • **Jordan:** Flick it on and sweep the snowdrifts. Any fizzy trail marks will light right up!
- _Again:_
- • **Hiker Hamster:** Squeak! Keep your scarf tucked and watch out for friendly snowballs. Hee hee!

### Lamb calm

- • **Clover Lamb:** Baa! Whew, my wool finally stopped fizzing like static electricity! Thank you, Fae!
- • **Clover Lamb:** A kid in a purple hood bounded past like a spring-loaded rocket, and suddenly the whole hill started buzzing!
- • **Fae:** That hooded kid is racing straight ahead of us...
- _Again:_
- • **Clover Lamb:** The mountain clover up here tastes extra crispy and sweet. Share a bite anytime!

### Hedgehog calm

- • **Meadow Hedgehog:** Oh, thank you kindly. My quills are finally back to polite, cozy posture!
- • **Meadow Hedgehog:** A kid in a purple hood dropped one sparkly crumb by the path, and I spun like a pinecone top!
- • **Fae:** Another fizzy crumb... everywhere they go, chaos spills out behind them.
- _Again:_
- • **Meadow Hedgehog:** My little yellow daisy stayed tucked safely inside my hat the whole time!

### Penguin calm

- • **Waddle Penguin:** Awrk! My flippers feel warm and cozy again.
- • **Waddle Penguin:** A kid in a purple hood splashed fizzy purple soda across my favorite ice chute, and whoa, instant turbo-belly!
- • **Waddle Penguin:** Awrk-awrk! I zoomed all the way down Pinecone Pass at Mach nine without steering even once!
- _Again:_
- • **Waddle Penguin:** Prime sledding slope is right behind Mrs. Flurry's lodge. Belly down, flippers proud!

### Lift note (Pinecone Pass)

- • **Fae:** Glowing doodles on the lift tower! A masked face, a swirl, and a star.
- • **Fae:** The squiggles look like secret writing. Was the hooded kid leaving a message for someone?

### Old trail marker (Pinecone Pass)

- • **Fae:** A glowing arrow, painted on a tree! It points west, deep into the pines.
- _If jordan joined:_
  - • **Jordan:** That's the old pine trail! It goes all the way down to the Whispering Woods.
- • **Fae:** An old trail, hidden in the snow. You can only see it with the lantern!
- _Not ready:_
- • **Fae:** A faint glowing arrow flickers on the pine trunk, half-buried in frosty purple static!
- _If before lodge-keeper is calm:_
  - • **Fae:** Snowy purple fizz is still swirling down from Mrs. Flurry's Mountain Lodge! Let's check the lodge door and help Mrs. Flurry calm down first.
- _If not cavern bridge lit:_
  - • **Fae:** The pine rune echoes from the snowy cliff gap to the north — Crystal Cavern's glowing stream! Let's light the crystal stepping stones inside Crystal Cavern first.
- _If before quartz-guardian is calm:_
  - • **Fae:** Deep crystal tremors are still echoing past Crystal Cavern's lit stream! Let's venture deeper into Crystal Cavern and calm the Quartz Guardian Stag first.
- _Again:_
- • **Fae:** The glowing arrow still points west, toward the Whispering Woods.

### Snowman (Pinecone Pass)

- • **Fae:** A dignified snowman sporting a crisp carrot nose and a profoundly serious pebble grin. Maddie inspects the carrot suspiciously, then decides snow is beneath her paws.

### Cocoa stand (Pinecone Pass)

- • **Cocoa seller:** The cocoa stand steams beside the snowy trail.
- _If has lasso and not scarf down:_
  - • **Cocoa seller:** The wind blew my favourite scarf right onto the ski lift! Brrr.
- _If coins < 5:_
  - • **Cocoa seller:** A mug of cocoa costs 5 coins. Maybe calm a critter first?
- • **Choice:** Buy a mug of cocoa for 5 coins
  - • **Cocoa seller:** Here you go, a warm mug of cocoa! _(buy snack 5)_
- • **Choice:** Not now
  - • **Cocoa seller:** All right! Stay cozy out there.
- _Scarf:_
- • **Cocoa seller:** My scarf! You got it down from the ski lift?
- • **Cocoa seller:** Thank you, Fae! A mug of cocoa, on the house. _(gift snack 1)_

### Lodge door (Pinecone Pass)

- • **Fae:** The lodge is locked. A note says: "Back soon, gone looking for a runaway hamster."
- _Back:_
- • **Fae:** The lodge is locked. A note says: "Back soon, gone looking for a runaway hamster."
- • **Fae:** A runaway hamster? We calmed a hamster up here!
- • **Fae:** WHOOSH! A snowball whizzes right past Fae's ear.
- • **Lodge keeper:** Hee hee hee! NOBODY gets in MY lodge!
- • **Fae:** It's the lodge keeper, and she's all fizzy!
- _Fizzy:_
- • **Fae:** The lodge is locked tight. The lodge keeper is out on her porch, flinging snowballs!
- _Open:_
- • **Fae:** The lodge door is open. Warm air and the smell of cocoa drift out.

### Lodge keeper

- • **Mrs. Flurry:** Oh my stars... what happened? My head was all fizzy, like a shaken-up soda!
- • **Mrs. Flurry:** My hamster Biscuit ran off this morning. While I was out looking for him, a kid in a purple hood gave me a fizzy purple soda.
- • **Mrs. Flurry:** One sip, and I didn't want ANYONE in my lodge. I'm so sorry about the snowballs, dears!
- • **Mrs. Flurry:** Biscuit came home all by himself, calm as can be. Somebody must have been kind to him.
- • **Fae:** That was us!
- • **Mrs. Flurry:** Then come in, come in, all of you! Warm up by the fire.
- _Again:_
- • **Mrs. Flurry:** Mrs. Flurry sweeps the snow off her porch. "The fire's lit, dears. Come in and warm up!"
- • **Mrs. Flurry:** A dizzy penguin keeps belly-sliding loops out on Cliffside Trail, just past the pass. Mind your toes out there!
- _If sanctuary gift:_
  - • **Mrs. Flurry:** Ranger Fern dropped by with warm alpine trail news! She said you earned a Sanctuary Ranger Basket!
- _If jordan cabin visited:_
  - • **Mrs. Flurry:** Saw smoke curling from Jordan's mountain cabin earlier. Glad you stopped by to warm up there too!

### Lodge fire (Mountain Lodge)

- • **Fae:** The fire crackles and pops. Fae holds her hands out to it. Toasty!
- • **Jordan:** Now THIS is peak mountain-trail hospitality. Even Maddie's whiskers are defrosting!

### Lodge cocoa (Mountain Lodge)

- • **Fae:** A big copper pot of cocoa, with little marshmallows bobbing on top.
- • **Fae:** A note on the lid says: "Help yourselves, dears! Mrs. F."
- • **Fae:** Fae pours a mug of cocoa to take along. _(gift snack 1)_
- _Again:_
- • **Fae:** The cocoa pot is still warm. Mmm, marshmallows.

### Lodge guestbook (Mountain Lodge)

- • **Fae:** The lodge's guestbook, full of happy skiers' names.
- • **Fae:** On today's page, somebody signed in purple marker, then scribbled their name out.
- • **Fae:** There's a little paper plane doodled in the corner.
- _If saw hood:_
  - • **Fae:** The same purple as the marker the hooded kid dropped at school...

### Lodge hamster (Mountain Lodge)

- • **Fae:** A tiny cedar house tucked right beside the hearth, stuffed with fleece scraps and warm pine shavings.
- • **Fae:** That must be Biscuit! He's snoring tiny squeaks.

### Pass souvenirs (Pinecone Pass)

- _If buster reward and sanctuary gift:_
  - • **Pass keeper:** Heard you earned the Wildlife Sanctuary ranger basket up on the ridge, Fae! Warm brittle waiting!
- _If buster reward:_
  - • **Pass keeper:** Welcome back, Star-Line Explorer! Buster's Golden Whistle shines bright against the alpine snow!
- _Otherwise:_
  - • **Pass keeper:** Welcome to the Pinecone Pass mountain stand! Warm Maple Pine Brittle and snowy keepsakes!
- _If buster quest and not stamp pass:_
  - • **Pass keeper:** Buster's Star-Line Stamp Card! Stamp! One crisp Pinecone Pass pine stamp, ready to roll!
- _If coins < 11:_
  - • **Pass keeper:** Maple Pine Brittle is 11 coins a pack. Come warm up again anytime!
- • **Choice:** Buy Maple Pine Brittle (11 coins) _(if coins >= 11)_
  - • **Pass keeper:** Fresh golden Maple Pine Brittle! Mountain and forest critters go cozy-wild for it! _(buy -treat: maple-brittle 11)_
- • **Choice:** Not now
  - • **Pass keeper:** Stay warm out on the snow trails, Fae!

### Pass sanctuary (Pinecone Pass)

- • **Fae:** A carved pine trail board stands along the snowy ridge: "PINECONE PASS WILDLIFE SANCTUARY!"
- • **Fae:** Logged mountain & woodland friends in the snow tracks: <friends> of 8!
- _If friends >= 3 and not sanctuary gift:_
  - • **Fae:** Tucked under the trail board is a ribbon-tied Sanctuary Ranger Basket with a cozy thank-you note!
  - • **Fae:** Inside are twelve shiny coins and two warm trail snacks! _(gift coins 12, gift snack 2)_
  - _If friends == 8:_
    - • **Fae:** All eight mountain and woodland species left cozy pawprints around the board! What a peaceful valley!
- _If sanctuary gift:_
  - • **Fae:** The Sanctuary Ranger Basket sits empty save for fresh snowy pawprints crisscrossing the snow.
  - _If friends == 8:_
    - • **Fae:** All eight mountain and woodland friends visited the sanctuary! What a cozy valley!
- • **Fae:** Calm 3 mountain or woodland critters and check back for a Sanctuary Ranger thank-you basket!

### Summit lift (Alpine Summit Overlook)

- • **Fae:** The sunny red ski-lift chair sways gently beside the snowy unloading deck, ready for the glide back down to Pinecone Pass.
- • **Choice:** Ride the ski lift back down to Pinecone Pass
  - • **Fae:** Down we glide over the snowy pines!
- • **Choice:** Stay up at the summit
  - • **Fae:** Let's take in the mountaintop air a little longer!

### Summit telescope (Alpine Summit Overlook)

- _If not summit telescope used:_
  - • **Fae:** Fae wipes a dusting of snow off the gleaming brass panoramic telescope! Ten lucky lookout coins glint right in the coin tray! _(gift coins 10)_
  - _If jordan joined:_
    - • **Jordan:** On a clear day like this, you can see the whole Cloverhollow valley from up here!
- _Otherwise:_
  - • **Fae:** The gleaming brass panoramic telescope swivels smoothly along the north railing.
- _Lookout:_
- • **Choice:** Look south toward Cloverhollow
  - • **Fae:** Way down in the sunny valley, Cloverhollow Plaza's fountain sparkles between the red roofs of Bon Appetit Cafe, the Grocery Market, and our own house!
- • **Choice:** Look east toward Bubblegum Bay
  - _If sue joined:_
    - • **Sue:** Hey, swing it east! I can spot my wooden fishing dock and the turquoise waves of Bubblegum Bay sparkling from way up here!
  - _Otherwise:_
    - • **Fae:** Far to the east, Bubblegum Bay's wooden fishing dock stretches out into sparkling turquoise waves!
- • **Choice:** Look west toward Whispering Woods & the Ancient Tree
  - _If hooded-kid is calm:_
    - • **Fae:** West past Whispering Woods, the Ancient Tree shines with warm golden light now that Milo and the whole valley are calm again!
  - _Otherwise:_
    - _If forest fizzy:_
      - • **Fae:** West beyond the pine canopy of Whispering Woods, a faint swirling violet shimmer rises above the Ancient Tree.
    - _Otherwise:_
      - • **Fae:** West past Whispering Woods, the Ancient Tree glows peacefully above a calm sunlit canopy!
- • **Choice:** Step back from the telescope
  - • **Fae:** What a view!

### Summit thermos (Alpine Summit Overlook)

- • **Fae:** A cheerful red-and-silver thermos rests on the sunny wooden bench with a note from Mrs. Flurry: "Warming-Hut Cocoa for summit hikers!"
- • **Fae:** Fae pours steaming mugs of marshmallow cocoa for the whole crew—and packs two cozy summit snacks for the trail! _(gift snack 2)_
- _If sue joined:_
  - • **Sue:** Whoa, hot cocoa above the clouds! Best pit stop ever!
- _If jordan joined:_
  - • **Jordan:** Mrs. Flurry's cinnamon marshmallow blend never misses!
- _Again:_
- • **Fae:** Mrs. Flurry's red-and-silver warming-hut thermos sits cozily on the wooden bench, still radiating a faint hint of cinnamon cocoa.

### Summit cabin (Alpine Summit Overlook)

- • **Fae:** Warm golden light glows through the frosted panes of the ski-patrol warming hut, smelling of cedar smoke and cinnamon.
- _If has lantern:_
  - • **Fae:** A weathered brass plaque beside the door notes that mountain hikers sometimes leave hidden trail runes over by the west stone cairn—only visible under a special violet light!
- _Otherwise:_
  - • **Fae:** A weathered brass plaque beside the door welcomes hikers to rest by the thermos bench and admire the ancient west stone cairn.

### Summit cairn glow (Alpine Summit Overlook)

- • **Fae:** Under Jordan's blacklight lantern, shimmering lavender-and-gold runes wake across the ancient stacked summit stones!
- • **Glow Note:** "ALPINE AURORA LEGEND: When the valley below is calm and kind, the mountaintop snow dances with lavender and gold light!"
- • **Fae:** Whoa... and fifteen gleaming mountaintop coins sparkle inside a tiny hollow beneath the cairn! _(gift coins 15)_
- _Again:_
- • **Fae:** The glowing Alpine Aurora Legend shimmers softly across the stone cairn: "When the valley below is calm and kind, the mountaintop snow dances with lavender and gold light!"

### Cavern dark (Pinecone Pass)

- • **Fae:** A snow-dusted archway opens into the northern cliffs, sparkling faintly inside.
- • **Fae:** It's way too dark to step inside without a lantern!

### Cavern tablet (Crystal Cavern)

- • **Fae:** Faint carved swirls cover the stone tablet, too dim to read.
- • **Fae:** Maybe the blacklight lantern would make them glow!
- _After:_
- • **Fae:** The carved fairy swirls still shimmer softly across the stone tablet.

### Cavern mural (Crystal Cavern)

- • **Fae:** Whoa! In the blacklight glow, old fairy swirls light up across the stone tablet!
- • **Fae:** "Where crystal water meets the mountain stone, step in light toward the song of the Mystic Pond."
- • **Fae:** Three crystal stepping stones rise with a bright hum right across the turquoise stream!
- • **Fae:** Now we can cross to the far side of the cavern!
- _After:_
- • **Fae:** The glowing fairy swirls hum softly along the mural, keeping the crystal stepping stones bright.

### Cavern lantern look (Crystal Cavern)

- • **Fae:** A mossy stone lantern tucked against the cavern wall, glowing soft and warm.
- • **Fae:** Every tiny echo in here sounds like a gentle lullaby.

### Cavern stream (Crystal Cavern)

- • **Fae:** A bright turquoise stream rushes down from the waterfall. Way too deep to wade across!
- • **Fae:** Three flat stones glint under the water, carved with the same swirls as the stone tablet on the north wall.
- _After:_
- • **Fae:** Three glowing crystal stepping stones bridge the turquoise stream. Safe to walk right across!

### Cavern chime (Crystal Cavern)

- • **Fae:** A sparkling golden star chime hangs high up in the crystal arch!
- _If not has lasso:_
  - • **Fae:** It's way too high to reach without a rope.
- • **Choice:** Loop the lasso around the chime
  - • **Fae:** Fae twirls Coach Ash's lasso and loops it neatly around the star chime!
  - • **Fae:** One gentle tug sends a clear, shimmering chime echoing all around the cavern!
  - • **Fae:** A shimmering star crystal and a shower of sparkling coins tumble gently onto the sand! _(gift coins 15)_
  - • **Fae:** I'll keep this star crystal safe in our clubhouse chest!
- • **Choice:** Leave it
- _After:_
- • **Fae:** The golden star chime sways gently in the arch, still humming a quiet tune.

### Cavern spring (Crystal Cavern)

- • **Fae:** The crystal spring glows bright turquoise! Something glints way down at the bottom.
- _If not pup with me:_
  - • **Fae:** It's too deep to reach, and way too chilly to wade in.
- _If not pup with me and pup friend:_
  - • **Fae:** Bet the Pond Pup would love a splash in here!
- • **Choice:** Splash in, boy!
  - • **Fae:** Splash! The Pond Pup leaps into the sparkling turquoise spring and dives right down!
  - • **Fae:** He paddles back grinning with a tucked-away crystal pouch packed with sweet berry snacks! _(gift snack 2)_
  - • **Fae:** And ten shiny coins clinking inside too! Good boy! _(gift coins 10)_
- • **Choice:** Not now
- _After:_
- • **Fae:** The crystal spring shimmers calm and clear. Nothing else glints on the sandy bottom.

### Bat calm

- • **Cozy Bat:** Squeak-squeak! My sonar was bouncing off every stalactite in surround sound from that purple fizz!
- • **Cozy Bat:** Now I can hear the crystal chimes humming in tune again. You're a true friend, Fae!
- _Again:_
- • **Cozy Bat:** Squeak! Best upside-down nap acoustics on the entire mountain. Ten out of ten!

### Crystal mole calm

- • **Gem Mole:** Sniffle-squeak! Bless you for clearing that purple sparkle-dust off my digging goggles!
- • **Gem Mole:** I was tunneling for pink quartz and nose-dived straight into a fizzy puddle. Thank you kindly!
- _Again:_
- • **Gem Mole:** Sniffle! Every crystal cluster in this grotto is twinkling like lantern light today.

### Milo foreshadow pass

- • **Fae:** The snowy ridge falls quiet for three soft heartbeats. From behind the frosted pines drifts a shy, familiar melody...
- • **Fae:** A soft, shy hum drifts right through the frosted pine needles: "Da-da-da-DUM... da-da-da-DUM..."
- • **Fae:** Wait... freeze! That soft four-note hum! I've heard somebody hum that exact rocket-countdown tune back at school!
- _If jordan joined:_
  - • **Jordan:** Look right there by the pine trunks! Small sneaker tracks paused beside the lodge window, like they wanted to warm up, then bolted!
- • **Maddie:** Mrrrow...? Maddie's ears droop sympathetically as a pine bough shakes loose a curtain of fresh powder.
- • **Fae:** By the time Fae steps around the drift, the snow has folded softly over the trail and the footprints have vanished without a sound.
- • **Fae:** Whoever's out here in the cold... they didn't sound like a troublemaker at all. They sounded lonely.

### Vignette mrs flurry

- • **Mrs. Flurry:** Biscuit slipped out before dawn, forty-seven damp mittens are dripping, and three kettles are whistling at once!
- • **Mrs. Flurry:** And I STILL cannot find the mate to this tiny woolen sock! If ONE MORE snowy boot tracks slush across my freshly mopped porch...
- • **Mrs. Flurry:** Oh dear, one sip of that purple soda and my mittens feel like snowball cannons! NOBODY STEPS ON MY PORCH!
- • **Maddie:** Maddie ducks bravely behind Fae's ankles as a rogue snowflake lands right on her nose.
- • **Fae:** Aw, Mrs. Flurry was out searching the freezing woods for her little hamster and juggling the whole lodge alone!
- _If jordan joined:_
  - • **Jordan:** We already calmed Biscuit, Mrs. Flurry! Let's catch these snowballs and get you back inside by the warm fire!
- _If not jordan joined:_
  - • **Fae:** Hang in there, Mrs. Flurry! Biscuit's safe, and we're going to help you thaw out!

## Act 3: side trips

### Cavern deep locked (Crystal Cavern)

- • **Fae:** A lavender crystal archway shimmers in the eastern grotto wall, sealed behind a cool hum.
- • **Fae:** Let's light the crystal stepping stones across the cavern stream first so the deep hall wakes up!

### Cavern mirrors gate (Hall of UV Prisms)

- • **Fae:** Twin amethyst seals sparkle across the northeast vault archway.
- • **Fae:** Both ultraviolet prism receivers in the Hall of UV Prisms need to glow before the vault opens!

### Cavern mirrors tablet (Hall of UV Prisms)

- • **Fae:** An engraved quartz tablet gleams between the crystal archways: "Twin violet beams sleep until the Blacklight Lantern wakes them."
- • **Fae:** "Clear stray crystal blocks with a Rainbow Lasso tug, turn the crystal mirrors, and light both prism receivers together."
- _If jordan joined:_
  - • **Jordan:** My blacklight lantern wakes both emitters from right between them, and your lasso can spin those crystal mirrors from clear across the hall!
- _Solved:_
- • **Fae:** The engraved quartz tablet hums warmly while both ultraviolet prisms beam straight into the vault seals!

### Cavern mirrors glow (Hall of UV Prisms)

- • **Glow Note:** Under the blacklight lantern, silver arrows shimmer on the floor: yank both crystal blocks clear, then turn the mirrors so both beams strike the twin receivers!
- • **Fae:** Hidden ultraviolet stepping stones also shimmer along the northern crystal nook whenever the lantern stays lit.

### Echo fox calm

- • **Echo Fox:** Yip-yip! Whew, my own echoes stopped bouncing off every prism in triplicate! Thank you, Fae!
- • **Echo Fox:** A kid in a purple hood dashed past the mirrors, and their fizz made every crystal hum out of tune!
- • **Echo Fox:** Now the cavern rings soft and clear again. Watch out for the Quartz Guardian deeper in the vault!
- _Again:_
- • **Echo Fox:** Yip! The Hall of UV Prisms has the coziest warm sand for curling up beneath a violet beam.

### Quartz badger calm

- • **Quartz Badger:** Snuffle-huff! Oh, thank goodness. My rose-quartz tufts stopped crackling like fizzy pop rocks!
- • **Quartz Badger:** A splash of purple fizz rolled down from the upper grotto and rattled my whole pebble collection!
- • **Quartz Badger:** If you head into the Chime Waterfall Vault, bring your whole crew, because those four crystal runes need all four friends together!
- _Again:_
- • **Quartz Badger:** Snuffle! Nothing beats polishing pink quartz pebbles to the rhythm of the cavern waterfall.

### Cavern resonance gate (Chime Waterfall Vault)

- • **Fae:** A curtain of shimmering waterfall mist seals the southeast passage into the Geode Heart Chamber.
- • **Fae:** Hold all four party runes together, slide both frost-quartz boulders onto the flow plates, and play the five-note shrine chord!

### Cavern resonance runes (Chime Waterfall Vault)

- • **Fae:** Under the blacklight lantern, glowing alpine runes ripple across the wet slate wall beside the waterfall!
- • **Glow Note:** "Anchor Jordan, Sue, Maddie, and Fae on the four crystal plates, slide the twin frost-quartz boulders onto the flow runes, then play the five-note shrine chord: Red, Yellow, Green, Blue, Red!"
- _If jordan joined:_
  - • **Jordan:** That heavy boulder-rune is built for my hiking staff! Bring our whole four-friend team and we will unlock this vault together.
- _Solved:_
- • **Fae:** The wet slate runes shimmer softly above the calm waterfall vault. The southeast way into the Geode Heart Chamber stands wide open!

### Quartz guardian calm

- • **Fae:** A gentle chime rings through the Geode Heart Chamber as the Quartz Guardian Stag bows its sparkling crystal crown.
- • **Fae:** Warm lavender light washes every trace of purple fizz from the underground spring.
- • **Fae:** The stag points its glowing antlers toward the northern crystal plinth, where a Prism Tuning Fork rings with clear mountain light! _(gift coins 25, gift snack 2)_
- • **Jordan:** And the northeast stone archway just lit up with a crystal warp shortcut straight back to the cavern entrance!
- _Again:_
- • **Fae:** The Quartz Guardian Stag nods serenely beneath the glowing geode dome, antlers chiming like wind bells.

### Cavern warp locked (Geode Heart Chamber)

- _If cavern deep cleared:_
  - • **Fae:** Wait! Don't head through the crystal warp without opening the glowing treasure chest on the northern pedestal!
  - • **Fae:** The Prism Tuning Fork is waiting right inside for us!
- • **Fae:** A tall stone archway rises in the northeast wall, its crystal glyphs sleeping while purple fizz swirls through the chamber.
- • **Fae:** Let's help the Quartz Guardian Stag calm down first so the crystal warp wakes up!

### Cavern heart grab keepsake (Geode Heart Chamber)

- • **Fae:** Hold on! Look at the glowing treasure chest sparkling on the northern quartz pedestal!
- • **Fae:** Let's open it and grab the Prism Tuning Fork keepsake before we leave the Geode Heart Chamber!

### Cavern tuning fork (Geode Heart Chamber)

- • **Fae:** Resting atop a sunlit quartz pedestal is a delicate crystal keepsake humming in perfect pitch: the Prism Tuning Fork!
- • **Fae:** Whoa, every cavern note rings crystal-clear around it! I'll keep this safe in our clubhouse treasure chest!
- _Locked:_
- • **Fae:** A sparkling crystal tuning fork sleeps inside a lavender shell on the northern pedestal, guarded by fizzy echoes.
- • **Fae:** Once the Quartz Guardian Stag is calm, its resonance should open the crystal shell cleanly.
- _Again:_
- • **Fae:** The northern quartz pedestal still hums gently in answer to the Prism Tuning Fork tucked in Fae's pack!

### Cavern heart lore (Geode Heart Chamber)

- • **Fae:** Rainbow light refracts off a giant rose-and-lavender geode alcove, humming whenever a gentle breeze crosses the chamber.
- • **Fae:** An old mountain carving reads: "Deep beneath Pinecone Pass beats a crystal heart that remembers every kind song."
- _After:_
- • **Fae:** The geode alcove glows in warm pastel harmony, echoing the peaceful song of the calmed Quartz Guardian Stag!

### Hot springs locked (Pinecone Pass)

- • **Fae:** Warm cedar steam drifts from a snowy trail to the southeast, but frosty drifts and Mrs. Flurry's storm warning block the boardwalk.
- • **Fae:** Let's help Mrs. Flurry open Pinecone Lodge first before hiking out to Pinecone Hot Springs!

### Ski captain calm

- • **Captain Holt:** Phew... ha! Look at me, blowing my safety whistle at four kids and a cozy cat!
- • **Captain Holt:** I was clearing snowdrifts since dawn and grabbed a stray purple thermos someone in a purple hood dropped on the trail. One sip and I turned into a one-man blizzard!
- • **Captain Holt:** Thank you kindly, Fae! Please enjoy our Thermal Cocoa Bath anytime you need a full warm-up, and take these alpine Snowdrop Clover seeds for your garden! _(gift seed snowdrop-clover 1, gift coins 20)_
- _If sue joined:_
  - • **Sue:** A warm mountain soak after all that snow? Count me in!
- _If jordan joined:_
  - • **Jordan:** Best recovery spot on the whole ridge, Captain!
- _Again:_
- • **Captain Holt:** Captain Holt sips a steaming mug beside the cedar lanterns. "Hop into the Thermal Cocoa Bath anytime, crew, you earned it!"

### Hot springs bath (Pinecone Hot Springs)

- • **Fae:** Steaming mineral water swirls beside cedar lanterns, smelling faintly of cinnamon cocoa and pine needles!
- • **Choice:** Soak in the Thermal Cocoa Bath (Full Party Rest)
  - • **Fae:** Ahhhh! Warm mineral steam wraps around Fae, Maddie, Sue, and Jordan until every chilly toe feels brand new! _(heal full)_
  - _If springs vents cooled:_
    - • **Jordan:** With both steam vents cooled by snowballs, the temperature is pure mountain perfection!
- • **Choice:** Not right now
  - • **Fae:** Maybe after a few more snowy steps!
- _Locked:_
- • **Fae:** Warm steam curls from the cedar soaking pool, but Captain Holt's safety cones are still lined up around the rim.
- • **Fae:** Let's cool the sizzling vents with snowballs and help Captain Holt calm down first so everyone can enjoy the Thermal Cocoa Bath!

### Hot springs notes (Pinecone Hot Springs)

- • **Fae:** Under Jordan's blacklight lantern, neat alpine trail notes glow across a weathered cedar post!
- • **Glow Note:** "Hiker's Almanac: Slide twin snowballs onto the sizzling vents to hush the geyser steam. When mountain springs, crystal caverns, and woodland hollows sing in balance, even the loneliest heart finds warmth."
- _If jordan joined:_
  - • **Jordan:** My grandpa used to mark trail posts with that exact compass star! Cool to see it still glowing up here.

### Ancient hollow locked (The Whispering Woods)

- • **Fae:** Tangled mossy roots curl across the quiet northwest opening of Whispering Woods.
- • **Fae:** Let's claim our Whispering Woods clubhouse together first before exploring deeper into the Ancient Hollow!

### Hollow heartwood arch (The Ancient Hollow)

- • **Fae:** An ancient mossy root arch rises at the north rim of the clearing, ringed with faint silver clover glyphs.
- • **Fae:** "Shine violet light over the hollow mire spiral, anchor Jordan, Sue, and Maddie on the three woodland stones, and play the Twin Hollow Bells in harmony."
- _Awakened:_
- • **Fae:** The Heartwood Crest glows warm emerald and gold atop the ancient root arch, answering the twin chime echoes across the clearing!

### Hollow origami rocket (The Ancient Hollow)

- • **Fae:** Tucked beneath a damp fern root lies a carefully folded purple-inked origami rocket, speckled with tiny doodle stars.
- • **Fae:** Inside the paper wing, neat pencil handwriting reads: "Wish somebody would ask me to be player two in the clubhouse... I even brought extra snacks."
- _If sue joined:_
  - • **Sue:** Whoa... whoever dropped this wasn't trying to be mean at all. They just wanted to be invited!
- _If jordan joined:_
  - • **Jordan:** We're definitely saving a seat for a lonely classmate once we sort out this purple fizz.
- • **Maddie:** Mrrrow... Maddie taps the paper rocket gently with one soft paw.
- _Again:_
- • **Fae:** The purple-inked origami rocket rests dry beneath the fern, its tiny pencil wish still folded inside: wishing for a player two to share the clubhouse.

## Act 4: the Enchanted Forest

### Old trail closed (The Whispering Woods)

- • **Fae:** The pines are quiet and snowy. The old trail only appears under the lantern's glow.

### Clubhouse (The Whispering Woods)

- • **Fae:** Somebody's secret clubhouse! It smells like purple fizzy soda.
- • **Fae:** Comic books are scattered beside a half-eaten fizzy cracker.
- • **Fae:** With the lantern on, invisible ink glows across the wall: "Meet the boss at the Ancient Tree in the Enchanted Forest."
- • **Fae:** The Enchanted Forest is sealed. Whoever the boss is, the note does not say.
- _If owl is calm:_
  - • **Sue:** Sue will fix up a fridge for the clubhouse.
  - • **Jordan:** Jordan will start a little garden outside.
  - • **Fae:** This is our club now!
  - • **Jordan:** Wait — we've got my blacklight lantern, Coach Ash's rainbow lasso, AND Ms. Willow's flute all together now!
  - • **Fae:** That means we can finally cross the Misty Path behind the school playing field and reach the Enchanted Forest!
- _Clubhouse again:_
- _If not (fridge fixed and garden planted):_
  - • **Fae:** The clubhouse is ours now. Sue is planning a fridge, and Jordan is planning a garden. Up the ladder!
- _If fridge fixed and garden planted:_
  - • **Fae:** Our clubhouse! The fridge hums, and strawberries grow on the deck.

### Owl calm

- • **Whispering Owl:** The owl whispers, "The trees remember every secret."
- • **Whispering Owl:** A kid in a purple hood left purple fizz, comic books, and a cracker in the clubhouse.
- • **Whispering Owl:** The owl hoots wisely. "The boss waits by the Ancient Tree in the sealed forest."
- _Again:_
- • **Whispering Owl:** The wise owl whispers through the leaves.

### Oak knothole (The Whispering Woods)

- • **Fae:** High up the big oak, there's a dark knothole. Something rattles inside it when the wind blows.
- _If not squirrel with me:_
  - • **Fae:** It's much too high to climb, and too small for my hand.
- _If not squirrel with me and has lasso:_
  - • **Fae:** My lasso can't get inside a hole, either.
- • **Choice:** Up you go!
  - • **Fae:** Chitter! The Acorn Squirrel zips up the trunk and pops into the knothole.
  - • **Fae:** He scampers back down with a golden acorn, and a whole pile of hazelnuts! _(gift snack 3)_
  - • **Fae:** A golden acorn! It shines like a little sun.
- • **Choice:** Not now
- _After:_
- • **Fae:** The knothole high up the big oak is empty now.

### Club fridge (Clubhouse)

- • (club_door)
- _If has microwave and not (has nuggets or has mac) and meals cooked == 0:_
  - • **Fae:** Mom's microwave is up on top. With a box from her freezer, I can cook!
- • **Fae:** An old fridge with its door hanging open. Inside, it's as warm as toast.
- • **Sue:** Leave it to me! I keep the cooler on my dad's boat running.
- • **Fae:** Sue wiggles the plug, gives the door a bump with her hip, and...
- • **Fae:** Hummmm! The door clicks shut, the old fridge shivers, and a cool glow comes on.
- • **Sue:** Ta-da! Cold and humming. Now the club needs something to keep in it.
- _If not garden planted:_
  - • **Sue:** Jordan, didn't you bring seeds?
- _Stocked:_
- _If fridge baskets == 0 and not garden planted:_
  - • **Fae:** The fridge hums away, nice and cold. It's empty.
- _If fridge baskets == 0 and garden planted:_
  - • **Fae:** The fridge hums away, nice and cold. Strawberries from the deck will keep in here.
- • **Fae:** The fridge is full of cold strawberries from the deck!
- • **Choice:** Take them
- • **Choice:** Leave them
  - • **Fae:** They'll keep.
- _Cook:_
- • **Fae:** Mom's microwave is up on top of the fridge, ready to go!
- • **Choice:** Cook the dino nuggets _(if has nuggets)_
  - • **Fae:** In go the dino nuggets!
- • **Choice:** Cook the mac n cheese _(if has mac)_
  - • **Fae:** In goes the mac n cheese!
- • **Choice:** Open the fridge
- _Take:_
- • **Fae:** Fae packs three strawberry snacks into her backpack. _(gift snack 3)_
- • **Jordan:** Snacks for the road! Critters love strawberries.

### Club ladder (The Whispering Woods)

- • **Fae:** A ladder up to somebody's secret clubhouse. It smells like purple fizzy soda up there.
- • **Fae:** It isn't ours to climb into... yet.

### Club comics (Clubhouse)

- • **Fae:** A stack of comics about a superhero cat. Somebody read them over and over: the corners are all soft.

### Club bottles (Clubhouse)

- • **Fae:** Empty bottles of fizzy purple soda, left behind by the kid in the purple hood.
- _If not (fridge fixed and garden planted):_
  - • **Sue:** Let's keep our clubhouse soda-free!

### Club garden (Clubhouse)

- • **Fae:** Long wooden planter boxes, full of soil, with nothing growing.
- • **Jordan:** Perfect! I saved strawberry seeds all the way from the pass.
- • **Fae:** Jordan pokes the seeds into the soil, one by one, and marks each row with a stick.
- • **Jordan:** My grandma says a garden grows best when everything around it is calm.
- • **Fae:** Then let's calm some critters! Every one we calm, the garden will grow a little.
- _Planted:_
- • **Jordan:** The seeds are tucked in. Calm a critter, and they'll sprout!
- _Growing:_
- • **Fae:** Little green leaves, and tiny white flowers!
- _If garden calms <= 1:_
  - • **Jordan:** Two more calm critters, and there'll be strawberries.
- _If garden calms == 2:_
  - • **Jordan:** One more calm critter, and there'll be strawberries!
- _Ripe:_
- • **Fae:** Ripe strawberries, red and juicy!
- _If not fridge fixed:_
  - • **Jordan:** The fridge isn't working yet. Let's ask Sue to fix it, so they stay fresh!
- • **Fae:** Fae and Jordan fill a whole basket, and tuck it into the fridge.
- • **Jordan:** The plants are still growing. Two more calm critters, and there'll be more!
- _Sunberry choice:_
- • **Jordan:** Wait, look! A glowing Golden Sunberry bloomed right beside the strawberries!
- • **Choice:** Pick a strawberry basket
  - • **Fae:** Fae and Jordan fill a whole basket, and tuck it into the fridge.
  - • **Jordan:** The plants are still growing. Two more calm critters, and there'll be more!
- • **Choice:** Pluck a magical Golden Sunberry
  - • **Fae:** Fae gently plucks the glowing Golden Sunberry! Warm meadow sparkles tickle her palm! _(gift treat sunberry-nectar 1)_
  - • **Jordan:** Whoa, my grandma wasn't kidding! That Golden Sunberry is packed with cozy energy for battles!

### Club chest (Clubhouse)

- • **Fae:** Fae lifts the lid of the old toy chest. Everything she's found on her adventures is in here!
- _If pup calm:_
  - • **Fae:** The purple thread from the Pond Pup's tennis ball. It came from a purple hood!
- • **Fae:** The note from the tree house hood's pocket: "NEXT STOP: THE ARCADE. FIZZ THE HIGH SCORES!"
- _If saw hood:_
  - • **Fae:** The purple marker the hooded kid dropped at school.
- _If stash found:_
  - • **Fae:** The Star Racer token from the hooded kid's stash. I'll give it back when I find them!
- _If pond tin:_
  - • **Fae:** The old tin the Pond Pup fetched out of the park pond.
- _If has map:_
  - • **Fae:** The treasure map from the bottle by Sue's dock. X marked the spot!
- _If kite returned:_
  - • **Fae:** A bow from the tail of Rosie's kite. She gave it to me for getting it down!
- _If acorn found:_
  - • **Fae:** The golden acorn from the knothole in the big oak. The Acorn Squirrel found it!
- _If cavern chime rung:_
  - • **Fae:** The shimmering star crystal from Crystal Cavern. It still hums when I hold it!
- _If mill bell keepsake:_
  - • **Fae:** Millkeeper Bram's Brass Mill Bell from the Old Cloverhollow Mill! One gentle tap rings out like rushing creek water.
- _If sea glass pearl:_
  - • **Fae:** Sculptor Marina's Sea-Glass Chorus Pearl from the Sunken Sea-Glass Grotto! It shimmers with coastal tide-pool light.
- _If prism tuning fork:_
  - • **Fae:** The Quartz Guardian Stag's Prism Tuning Fork from the Geode Heart Chamber! Every note shines in lavender light.
- _If hollow crest awakened:_
  - • **Fae:** The Ancient Hollow's Heartwood Crest rubbing! Twin woodland bell chimes echo whenever I trace its mossy rings.
- _If dream stag blessing:_
  - • **Fae:** The Dreamweaver Stag's Starlight Antler Blessing from the Heartwood Sanctuary Gate! Soft lavender stardust sparkles along its ribbon.
- _If spice returned:_
  - • **Fae:** Chef Bea's golden Bon Appetit Star Pin! It still smells faintly like warm cinnamon.
- _If gem reward all:_
  - • **Fae:** Grandpa Barnaby's Rainbow Star Geode! All seven Star Gems sparkle inside like a tiny galaxy.
- _If moon-owl is calm:_
  - • **Fae:** Starry Owl's iridescent Moon Feather! It shimmers softly even with the lid half closed.
- _If taco-chef is calm:_
  - • **Fae:** Chef Mateo's shiny Golden Taco Badge! Best taste-tester in Cloverhollow Hills.
- _If sanctuary reward 14:_
  - • **Fae:** Ranger Fern's woven Sanctuary Clover Wreath! Dried wildflower petals still smell like alpine sunshine.
- _If sue compass:_
  - • **Fae:** Sue's Sea-Glass Compass from her beach cottage. Its needle always points toward the bay!
- _If jordan clover:_
  - • **Fae:** Jordan's Pressed Alpine Clover from his grandma's botany book.
- _If buster reward:_
  - • **Fae:** Buster's Golden Star-Line Whistle! It shines like a tiny bus-stop star.
- _If milo loft visited and rosie cottage visited:_
  - • **Fae:** A rocket doodle from Milo's Sketch Loft and a pressed clover from Rosie's Flower Cottage!
- _If summit aurora read:_
  - • **Fae:** My sketchbook rubbings of the lavender-and-gold Alpine Summit Overlook aurora legend!
- _If island shells solved:_
  - • **Fae:** A shimmering pastel shell shard from Starlight Island's four-note Seashell Chime!
- _If festival toast done:_
  - • **Fae:** A sunny golden keepsake ribbon from our Cloverhollow Wildlife Sanctuary Celebration Festival!
- • **Fae:** Fae closes the lid gently.
- _Drawings:_
- • **Fae:** Drawings pinned to the wall: a kid with a big smile, and hearts and flowers.

### Club decor (Clubhouse)

- • **Fae:** Our clubhouse decorating sketchbook and paint-swatch board! We can pick rugs, pennants, warm lights, and cozy bedroom shelf pedestals right here.
- • **Choice:** Open Clubhouse Decor Picker
  - • **Fae:** Ooh, let's check our clubhouse swatches and cozy upgrades!
- • **Choice:** Not now
  - • **Fae:** The clubhouse already feels super cozy!

### Moon perch (The Whispering Woods)

- _If not clubhouse claimed:_
  - • **Fae:** A smooth crescent of mossy bark tucked in the quiet southeast clearing. A few silver-blue owl feathers rest along the branch, waiting for a calmer evening.
- _If not moon owl out:_
  - • **Fae:** A crescent of mossy bark dusted with silver-blue feathers! A soft starry chime drifts down from the branches above...
  - • **Fae:** WHOO-WHOO! A huge owl with shimmering starry eyes glides down into the clearing and stares right over its shoulder!
- _If moon-owl is calm:_
  - • **Fae:** The mossy moon perch glows softly with fallen stardust. Starry Owl hoots a peaceful hello from nearby!
- _Otherwise:_
  - • **Fae:** Silver-blue feathers flutter around the mossy moon perch while Starey Owl watches the clearing.

### Moon owl calm

- • **Starry Owl:** Hoo-hoo... what a gentle tiptoe, little explorer.
- • **Starry Owl:** A wild purple breeze rattled my treetop nest after a kid in a purple hood raced through the pines, and everything turned blurry and bright.
- • **Starry Owl:** Standing still under the stars together calmed my ruffled feathers right down.
- • **Starry Owl:** Please take this shimmering Moon Feather for your woodland clubhouse chest!
- • **Fae:** Whoa, it sparkles like tiny constellations! Thank you, Starry Owl!
- • **Starry Owl:** If you listen closely at twilight, the breeze carries warm cinnamon and crispy taco spices drifting up from Clover Hills to the south!
- _Again:_
- • **Starry Owl:** Hoo-hoo! Walk softly under the pines, Fae. Your tiptoe steps are the quietest in all the woods!

### Mist closed (Playing Field)

- • **Fae:** A little dirt path winds off between the misty trees. Something purple is tucked beside the old stump.

### Mist flowers (Misty Path)

- • **Fae:** Under the lantern's violet beam, tiny silver runes wake up inside the bluebells!
- • **Fae:** They are showing hidden stepping stones right through the lavender mist!
- _If jordan joined:_
  - • **Jordan:** Jordan grins. "Grandma's lantern found the secret rune path! One stone at a time!"
- • **Maddie:** Mrrrow! Maddie's whiskers glow soft lavender as she hops onto the first stone.
- • **Fae:** Fae follows the glowing bluebell runes across the mist, stone by shimmering stone!
- _Not ready:_
- • **Fae:** Under the lantern's violet beam, the bluebell runes shimmer faintly, then fade back into the mist.
- _If not clubhouse claimed:_
  - • **Fae:** The mist won't part until our whole crew finds and claims the secret clubhouse deep in Whispering Woods!
- _If before moon-owl is calm:_
  - • **Fae:** A starry hoot echoes from the southeast clearing of Whispering Woods! Let's calm Starey Owl at its mossy perch before crossing the mist.
- _If not fridge fixed or not garden planted:_
  - • **Fae:** Our Whispering Woods clubhouse still needs Sue's fridge humming and Jordan's garden planted! Let's finish fixing up the clubhouse before crossing the mist.
- _If not hollow crest awakened:_
  - • **Fae:** Deep woodland chimes are still sleeping in The Ancient Hollow west of Whispering Woods! Let's awaken the Heartwood Crest there before crossing the mist.
- _Again:_
- • **Fae:** The bluebell runes still shimmer along the safe stepping stones through the mist.

### Mist band (Misty Path)

- • **Fae:** [if found mist way: The bluebell stepping stones are glowing through the mist. I can hop right across now! / otherwise: The lavender mist is too thick to see through. Maybe my blacklight lantern can show hidden runes.]

### Gully bridge (Misty Path)

- _If rope bridge:_
  - • **Fae:** The old rope bridge stretches safely across the misty gully now.
- • **Fae:** The gully is deep and misty, with two mossy posts on this side.
- _If not has lasso:_
  - • **Fae:** A thorny mist-veil coils round a rolled-up bridge on the far posts. If only I had a rope!
- • **Fae:** A thorny mist-veil coils around the far posts, holding the old rope bridge shut!
- _If sue joined:_
  - • **Sue:** Coach Ash's rainbow lasso can reach across! Give it a real smooth twirl, Fae!
- • **Fae:** Fae whips her rainbow lasso across the gully, hooks the far post, and pulls!
- • **Fae:** The thorny veil parts in pastel sparks as the old rope bridge rolls across with a creak!

### Mist seal (Misty Path)

- _If seal open:_
  - • **Fae:** The forest glows warmly beyond the bell-flower arch.
- _If not has flute:_
  - • **Fae:** Three bell flowers hum softly beside carved runes: red, yellow-green, and blue. What song are they waiting for?
- • **Fae:** The bell-flower shrine hums for the Harmony Flute, or a gentle tap on each glowing petal!
- _Mist bells:_
- • **Choice:** Red
- • **Choice:** Yellow
- • **Choice:** Green
- **Choice:** Blue
- • **Choice:** Stop
- _Mist red:_
- • **Fae:** A red bell flower rings[if mist notes == 4: ! / otherwise: ...]
- _Mist yellow:_
- • **Fae:** A yellow-green bell flower rings[if mist notes == 4: ! / otherwise: ...]
- _Mist green:_
- • **Fae:** Fae plays a green note. No bell answers.
- _Mist blue:_
- • **Fae:** A blue bell flower rings[if mist notes == 4: ! / otherwise: ...]
- _Mist next:_
- • **Fae:** That's it! Red, yellow, blue, red! All three bell flowers sing in harmony!
- • **Fae:** Lantern runes, rainbow lasso sparks, and flute music weave together in the air!
- • **Fae:** Glowing fairies swirl awake beyond the arch, lighting an ancient mossy path!
- • **Fae:** The mist wall parts, and a warm forest glow shines through the arch.
- _If sue joined:_
  - • **Sue:** Whoa... look at those glowing fairies! Ready whenever you are, Fae!
- _If jordan joined:_
  - • **Jordan:** We made it all the way to the Enchanted Forest. Together!
- • **Fae:** The bells give a gentle wobble. They only ring for a song I already know...

### Forest seal ritual beat

- • **Fae:** WHOOSH! Lantern runes, rainbow lasso sparks, and flute music weave into golden light!
- _If sue joined:_
  - • **Sue:** Three tools, one shimmering arch! Look at the fairies lighting the way ahead, Fae!
- _If jordan joined:_
  - • **Jordan:** Every clue from town, bay, and pass led us right here. Ready when you are!
- • **Lavender Fairy:** Welcome, gentle travelers! The Ancient Tree awaits your kind hearts inside the Enchanted Forest!

### Mystic pond (The Enchanted Forest)

- _If milo revealed:_
  - • **Fae:** The Mystic Pond shimmers clear and golden again, reflecting drifting fairy petals.
- • **Fae:** The Mystic Pond is fizzing bright purple, smelling just like the clubhouse soda.
- _If heard wish:_
  - • **Fae:** This is where wishes come true. The fairies said someone drank from it after making a wish.
- _If heard wish:_
  - • **Fae:** Deep beneath the fizz, golden ripples are still trying to shine through.

### Ancient tree (The Enchanted Forest)

- _If milo revealed:_
  - • **Fae:** Golden-pastel light pours softly through the Ancient Tree's leaves. The whole forest breathes easy.
- • **Fae:** Tangled purple scribbles twist all the way up the Ancient Tree's warm bark.
- • **Fae:** It looks tired, like a painting someone tried too hard to scribble over.
- _If heard wish:_
  - • **Fae:** If it's dreaming the whole land, it can't dream properly with all this fizz.

### Fairy lavender (The Enchanted Forest)

- _If milo revealed:_
  - • **Lavender Fairy:** The Ancient Tree is dreaming golden dreams again, Fae! Thank you for bringing back its peace.
  - _If sanctuary reward 14:_
    - • **Lavender Fairy:** Even your Sanctuary Clover Wreath shimmers like the meadow's gentlest fairy light!
  - _If sunberry harvests > 0:_
    - • **Lavender Fairy:** And Golden Sunberries from your garden? The forest remembers kindness grown with care!
- _Otherwise:_
  - • **Lavender Fairy:** This is the Enchanted Forest. The Ancient Tree dreams the whole land.
  - • **Lavender Fairy:** The Mystic Pond grants wishes. A kid in a purple hood made a wish and drank from it.
  - • **Lavender Fairy:** Then everything went fizzy and purple, with scribbles everywhere. The Ancient Tree can't dream properly with all that fizz!

### Fairy mint (The Enchanted Forest)

- _If milo revealed and sanctuary reward 14:_
  - • **Mint Fairy:** The butterflies loop softly again, and they adore your Sanctuary Clover Wreath! "Again!"
- _If milo revealed:_
  - • **Mint Fairy:** The butterflies are looping softly through the glade again! No more purple fizz! "Again!"
- _Otherwise:_
  - • **Mint Fairy:** The butterflies keep tickling my wings. I keep telling them, "Again!"

### Fairy sky (The Enchanted Forest)

- _If milo revealed and gem reward all:_
  - • **Sky Fairy:** Your calm kindness healed the Ancient Tree, and all seven Star Gems sing with its light!
- _If milo revealed:_
  - • **Sky Fairy:** Even the Ancient Tree remembers a kindness as calm and steady as yours, Fae.
- _Otherwise:_
  - • **Sky Fairy:** The Ancient Tree is older than every tree, even the trees that think they are very old.

### Fairy peach (The Enchanted Forest)

- _If milo revealed:_
  - • **Peach Fairy:** Hee hee! The pond bubbles are gentle stardust again instead of squeaky purple fizz!
- _Otherwise:_
  - • **Peach Fairy:** Hee hee! The pond bubbles made my shoes go squeak.

### Kid talk 1

- • **Hooded Kid:** You don't even know who I am! Just leave the BOSS alone!
- • **Choice:** You beat Star Racer, then scribbled your initials in purple marker!
  - • **Hooded Kid:** [if art-teacher is calm: ...You matched Ms. Rowan's missing purple markers to Star Racer?! / otherwise: [if saw hood: ...You matched the purple marker I dropped in the hall to Star Racer?! / otherwise: ...You figured THAT out?!]]
- • **Choice:** You left a Star Racer token and purple markers in your stump stash.
  - • **Hooded Kid:** Maybe. Lots of kids play Star Racer.
- • **Choice:** You're the boss of the whole Enchanted Forest!
  - • **Hooded Kid:** Ha! I WISH. ...Wait. That's kind of what I wished for.

### Kid talk 2

- • **Hooded Kid:** Nobody ever notices me anyway... not really.
- • **Choice:** I notice you! Your paper planes, rocket doodles, and star sketches!
  - • **Hooded Kid:** [if milo loft glow read: ...You even saw my rocket sketches? You didn't laugh at them? / otherwise: [if club open: ...You saw the school name tag and my star doodles, and still came to find me? / otherwise: ...You actually saw my paper planes and star doodles?]]
- • **Choice:** Everybody across Cloverhollow noticed all the purple scribbles.
  - • **Hooded Kid:** Making a mess isn't the same as somebody wanting to hang out...
- • **Choice:** Maybe nobody likes purple hoodies?
  - • **Hooded Kid:** Hey! Purple is the BEST color, okay?!

### Kid talk 3

- • **Hooded Kid:** If you really know me, Fae... then say it. Who am I?
- • **Choice:** Milo? You don't have to hide under that hood.
  - • **Hooded Kid:** ...Yeah. It's me, Fae.
- • **Choice:** My classmate from Ms. Maple's room, the Star Racer fan!
  - • **Hooded Kid:** Warmer... you're right there. Say my name.
- • **Choice:** Rosie?
  - • **Hooded Kid:** Nope! Rosie's way better at flying kites than me.

### Milo tree wakes

- • **Fae:** High above them, the Ancient Tree bursts into golden-pastel watercolor light!

### Milo tells


### Milo confesses

- • **Milo:** Milo slowly pulls back the purple hood and wipes his eyes on his sleeve.
- • **Milo:** Fae... it's me. I'm really sorry about all the scribbles and all the fizz.
- • **Milo:** My paper plane drifted into the mist, so I chased it here and found the Mystic Pond.
- • **Milo:** Everyone in class always seemed so good at something, and I felt like I was getting left behind.
- • **Milo:** So I wished to be the best at everything, even Star Racer, and drank from the pond.
- • **Milo:** Fizz-fast, I zipped from class to the hall and back before anyone blinked... but I just made everyone stressed.
- • **Milo:** I only wanted someone to notice me.
- • **Fae:** I always notice you, Milo. You're my friend, not because of high scores, just because you're you.
- _If milo loft glow read:_
  - • **Fae:** Your rocket sketches are amazing too. You never have to worry about being left behind.
- • **Maddie:** Mrrrow-purrrr! Maddie trots right over and rubs her soft cheek against Milo's sneaker!
- _If sue joined:_
  - • **Sue:** Sue smiles warmly and waves. "We noticed you too, Milo. Come fish at the bay with us sometime!"
- _If jordan joined:_
  - • **Jordan:** Jordan grins. "You don't have to be the best at everything. Our clubhouse always has room for one more."
- • **Milo:** Milo blinks through a wobbly smile. "Wait... really? Even after all the purple soda?"
- • **Fae:** Really. Look up!

### Milo calm

- _Again:_
- • **Fae:** The Ancient Tree is blooming in warm golden light. The whole forest feels like a gentle hug.
- • **Choice:** Watch the tree glow
  - • **Milo:** Milo looks up as petals drift like morning sunbeams. "Wait... do you hear that?"
- • **Choice:** Not yet
  - • **Fae:** Not yet. We can stay here a little longer.
- _Epilogue tree ending:_
- • **Fae:** The Ancient Tree glows brighter and warmer, bathing Cloverhollow in golden-pastel light.
- • **Fae:** Milo, Sue, Jordan, and Maddie smile through drifting clover petals...
- • **Mom:** ...Fae? Sweetie? Time to wake up...
- • **Fae:** The golden light wraps around everything, soft and bright as morning sunshine.
- _Morning mom:_
- • **Mom:** Fae! Wake up, sleepyhead! Sunlight's all over your quilt, and you'll be late for school!
- • **Fae:** ...Mom? Wait, the Ancient Tree, the lantern, and Milo... it was all a dream?
- • **Mom:** Must've been a big one! You were smiling in your sleep while Maddie purred beside you.
- • **Mom:** Blueberry pancakes are warm downstairs, and Oliver's already clapping at the kitchen drawings!
- • **Mom:** Oh, and your classmate Milo just stopped by! He's waiting downstairs by the front door!
- • **Mom:** Grab your backpack and come down whenever you're ready, sweetie. I'll be in the kitchen!
- • **Fae:** Pancakes! I'll be right down, Mom!
- _Morning mom again:_
- • **Mom:** Milo's waiting by the front door, sweetie. Have fun at school!
- _Morning desk:_
- • **Fae:** My sketchbook lies open on the desk, the watercolour paint still softly curled on the page!
- • **Fae:** There's a cozy frog by a fountain, a bay dock, snowy pines, and a glowing golden tree with fairies!
- _If sue joined or jordan joined:_
  - • **Fae:** Even Sue and Jordan are doodled in the margin, laughing right beside Maddie!
- • **Fae:** Maybe the best dreams come straight out of our own sketchbook.
- _Morning journal:_
- • **Fae:** My brown leather journal sits tucked under my pillow, warm from the morning sun.
- • **Fae:** Every page is full of clover doodles, star maps, and little notes about my friends.
- _Morning cat bed:_
- • **Fae:** Maddie's round bed is empty. She's already padding at my heels, purring loud enough to shake the floorboards!
- • **Maddie:** Mrrrow-purrrr! Maddie blinks slowly up at Fae with her tail curled like a happy question mark.
- _Morning breakfast:_
- • **Fae:** Warm blueberry pancakes, sunny maple syrup, and Oliver's tiny silver spoon. Morning smells wonderful!
- _Morning fridge:_
- • **Fae:** My watercolor paintings cover the fridge: a sparkling fountain, snowy pines, and a sunlit four-leaf clover!
- _Morning oliver:_
- • **Oliver:** Oliver giggles, waves his chubby hands at Maddie, and points right at the fridge drawings!
- • **Fae:** A glowing golden tree, tiny fairies, and one silly purple scribble... he remembers too!
- _Front door notice:_
- • **Fae:** Milo's right here by the front door in his purple hoodie. I should say hi first!
- _Epilogue front door:_
- • **Fae:** Milo stands in the sunny doorway in his real purple hoodie, hugging a rocket sketchbook to his chest.
- • **Milo:** Morning, Fae! Your mom let me in, and Maddie already gave my shoe a five-star headbutt!
- • **Milo:** Milo grins shyly and lifts his sketchbook. "Want to walk to school together? I had the WEIRDEST dream..."
- • **Fae:** Let me guess: a glowing forest, a rocket doodle, and a purple hood?
- • **Milo:** Wait, how did you know?! I literally just sketched that golden tree before breakfast!
- • **Maddie:** Mrrrow! Maddie trots toward the open front door, ready to lead the way down the clover lane!
- • **Fae:** Maybe some dreams are even brighter when you share them with friends. Let's go, Milo!

### Festival milo (Wildlife Sanctuary)

- • **Milo:** Hey Fae! Look—I brought my open watercolor sketchbook right up to the checkered picnic blanket!
- • **Milo:** I'm drawing Pond Pup, Ribbon Bunny, and your whole crew hanging out in the sunny clover!
- _If milo loft visited:_
  - • **Milo:** Thanks for dropping by my Sketch Loft too! Seeing my rocket comics on the corkboard felt awesome.
- _If sue joined or jordan joined:_
  - • **Milo:** Next time we play Star Racer at the arcade, I'm playing fair and square!
- _Again:_
- • **Milo:** My watercolors look way brighter in alpine sunshine than purple fizz ever did!
- _If milo loft visited:_
  - • **Milo:** Thanks for dropping by my Sketch Loft too! Any time you want to trade comics, come on over!
- _If sue joined or jordan joined:_
  - • **Milo:** Next time we play Star Racer at the arcade, I'm playing fair and square!

### Festival rosie (Wildlife Sanctuary)

- • **Rosie:** Hi Fae! I'm weaving sunlit pressed-clover festival garlands for every critter in the meadow!
- • **Rosie:** Here—take a cold glass of Clover Festival Lemonade I mixed with fresh meadow mint! _(gift snack 1)_
- _If rosie cottage visited:_
  - • **Rosie:** I brought extra pressed blooms from my Flower Cottage so every critter gets a sunny crown!
- _Again:_
- • **Rosie:** Look how happy all the critters look wearing tiny clover garlands in the sunshine!
- _If rosie cottage visited:_
  - • **Rosie:** Visiting my Flower Cottage gave me the idea for our festival ribbons—thank you, Fae!

### Festival dad (Wildlife Sanctuary)

- • **Dad:** Whoa, look at this sunlit valley view, kiddo! Your courage and kindness brought all of Cloverhollow together!
- _If count > 0:_
  - • **Dad:** Look at all <count> calm critters napping in the clover! Not a single fizzy bubble in sight!
- _Otherwise:_
  - • **Dad:** What a peaceful alpine meadow—not a single fizzy bubble anywhere in sight!
- • **Dad:** Chef Mateo even sent up a warm basket of Clover Hills fiesta tacos for the picnic!
- _If mill wheel restored:_
  - • **Dad:** Millkeeper Bram even ground fresh honey-wheat flour down at the restored Old Mill for the celebration loaves!
- _If grotto cleared:_
  - • **Dad:** Sue told me the Sunken Sea-Glass Grotto's chimes can be heard all the way from the pier now!
- _If cavern deep cleared or springs vents cooled:_
  - • **Dad:** And Jordan says the Deep Crystal Cavern and Pinecone Hot Springs are cozier than ever!
- _If starlight nexus cleared:_
  - • **Dad:** Even the Enchanted Canopy's starlight boughs are shining peacefully above the woods!

### Festival chef (Wildlife Sanctuary)

- • **Chef Bea:** Welcome to the picnic spread, Fae! I baked warm honey-clover tarts fresh beside the basket!
- • **Chef Bea:** You, Dad, Grandpa Barnaby, and Ranger Fern make the finest valley team I've ever seen!
- • **Choice:** Sample a warm honey-clover festival tart!
  - • **Fae:** Ooh, crisp golden pastry and wildflower honey! Best festival treat in Cloverhollow!
  - • **Maddie:** Mrrrow-purrrr! Maddie nibbles a tiny golden crust crumb and bumps Fae's knee happily!
  - • **Chef Bea:** Haha, a five-star purr from Maddie! Help yourself to another whenever you like!
- • **Choice:** Chat about the festival
  - • **Chef Bea:** Every table at Bon Appetit Cafe is buzzing with stories of your Sunny Cloverhollow adventure!
  - • **Chef Bea:** Go raise a toast with Ranger Fern whenever you're ready, star explorer!

### Club visit sue

- • **Sue:** Hey Fae! I climbed up the ladder with a thermos of cold bay lemonade and my favorite tide-pool stories!
- _If sue compass:_
  - • **Sue:** Seeing my Sea-Glass Compass gleaming up here makes the whole clubhouse feel breezy like Bubblegum Bay!
- _If bay boat charm:_
  - • **Sue:** Next sunny afternoon, let's row our pastel boat back out to Starlight Island for a picnic!
- _If milo revealed:_
  - • **Sue:** Having the whole valley calm again means we finally have time to just hang out and read comics!
- _Otherwise:_
  - • **Sue:** This clubhouse is already the coolest secret headquarters in Whispering Woods!

### Club visit jordan

- • **Jordan:** Hey Fae! I popped up to check on our deck planter boxes and sketch the clouds through the treehouse railing.
- _If garden ripe:_
  - • **Jordan:** Whoa, the strawberries on the deck are bright red and ready to pick!
- _Otherwise:_
  - _If garden planted:_
    - • **Jordan:** Our strawberry sprouts are soaking up all this calm woodland sunshine!
- _If jordan clover:_
  - • **Jordan:** Seeing my grandma's Pressed Alpine Clover hanging on our clubhouse wall makes me grin every time!
- _If milo revealed:_
  - • **Jordan:** Now that Milo's part of our crew too, we're going to need an even bigger comic stack!
- _Otherwise:_
  - • **Jordan:** Nothing beats a treehouse breeze after hiking down from Pinecone Pass!

### Club visit milo

- • **Milo:** Hey Fae! Thanks for letting me hang out in the clubhouse again... it feels way cozier without any purple fizz!
- • **Milo:** I brought my fresh watercolor sketchbook and a stack of superhero cat comics for the crate.
- _If milo loft visited:_
  - • **Milo:** Thanks for checking out my Sketch Loft back in town, too—we should trade comic ideas right here on the beanbag!
- _If festival toast done:_
  - • **Milo:** That Sanctuary Celebration Festival was the best day I've ever had in Cloverhollow. You're the best friend ever, Fae!
- _Otherwise:_
  - • **Milo:** Next time you decorate the clubhouse walls, save a tiny corner for a starry rocket doodle, okay?

### Club visit rosie

- • **Rosie:** Hi Fae! I climbed up with a basket of pressed meadow clover for our clubhouse scrapbook!
- _If kite returned:_
  - • **Rosie:** My kite's ribbon bow looks SO cute tucked inside your treasure chest—thank you again for lassoing it down!
- _If rosie cottage visited:_
  - • **Rosie:** Visiting my Flower Cottage gave me tons of cozy decorating ideas for your treehouse walls!
- _If garden planted:_
  - • **Rosie:** Your strawberry planters out on the deck smell just like summer sunshine!
- _If milo revealed:_
  - • **Rosie:** Everyone in Cloverhollow feels lighter and happier now. I'm so glad we're clubhouse neighbors!
- _Otherwise:_
  - • **Rosie:** Can I come help water the deck flowers whenever you're out exploring?

### Club visit barnaby

- • **Grandpa Barnaby:** Ah, hello there, young Fae! These old knees still manage a clubhouse ladder just fine when there's chamomile tea waiting!
- • **Grandpa Barnaby:** What a splendid little sanctuary you and your friends have built among the Whispering Woods pines.
- _If gem reward all:_
  - • **Grandpa Barnaby:** My word, seeing that Rainbow Star Geode sparkling with all seven Star Gems warms an old storyteller's heart!
- _Otherwise:_
  - _If gem count > 0:_
    - • **Grandpa Barnaby:** Keep shining that lantern across the valley, Fae—every Star Gem carries a piece of Cloverhollow's magic!
- _If milo revealed:_
  - • **Grandpa Barnaby:** You brought peace all the way to the Ancient Tree itself. Future explorers will tell stories about your kindness!
- _Otherwise:_
  - • **Grandpa Barnaby:** Mind you keep plenty of cozy treats stocked for the road, my young adventurer!

### Club visit fern

- • **Ranger Fern:** Howdy, Fae! I swung over from the Wildlife Sanctuary to trade critter field notes in your treehouse!
- _If sanctuary reward 14:_
  - • **Ranger Fern:** That woven Sanctuary Clover Wreath looks right at home on your clubhouse wall—the whole room smells like alpine meadows!
- _If stickers >= 10:_
  - • **Ranger Fern:** Flipping through your sticker journal is like reading a love letter to every critter in Cloverhollow!
- _If festival toast done:_
  - • **Ranger Fern:** Our Sunny Cloverhollow Jubilee was one for the record books—every critter in the meadow is still snoozing happily!
- _Otherwise:_
  - • **Ranger Fern:** Drop by the Wildlife Sanctuary anytime your friends want to visit calm critters in the clover!

## Act 4: side trips

### Root arch sealed (Misty Path)

- • **Fae:** Glowing mossy roots twist shut over the southern archway.
- • **Fae:** The bell-flower shrine across the Misty Path has to sing before these deeper roots will open.

### Mist forest canopy gate (Misty Path)

- • **Fae:** Woven starlight roots curl tightly across the direct path into the Enchanted Forest!
- • **Fae:** The bell-flower seal opened the Root Labyrinth archway just to the southeast — we must take the Enchanted Canopy path and calm the Dreamweaver Stag at the Heartwood Sanctuary Gate first!

### Root entry lore (Woven Root Labyrinth)

- _If root labyrinth solved:_
  - • **Fae:** Both lavender prisms sing across the roots, and the thorny barrier up the terraced steps has parted wide!
- • **Fae:** Carved fairy runes gleam softly along the hollow root archway:
- • **Fae:** "Hold the lantern bright to walk the hidden stones and wake both twin violet prisms."
- • **Fae:** "Lasso the mossy boulder clear, turn each crystal mirror, and play Red, Yellow, Green, Blue at the heart-bell."

### Root entry prisms (Woven Root Labyrinth)

- _If root labyrinth solved:_
  - • **Fae:** Both twin violet beams meet cleanly across the Woven Root Labyrinth!
- • **Fae:** A twin prism altar hums softly whenever my blacklight lantern shines nearby!
- _If has lasso:_
  - • **Fae:** That mossy boulder is blocking the north beam! My rainbow lasso can yank it right out of the way and spin the far mirrors!

### Canopy four seasons plaque (Starlight Canopy Walk)

- _If canopy lock solved:_
  - • **Fae:** All four seasonal clover pedestals glow gold, and the Heartwood archway up the northern stairs stands wide open!
- • **Fae:** A hand-carved bough plaque gleams above four clover pedestals:
- • **Fae:** "Swing the canopy ropes, drop the far bridge lever, and stand together as four friends."
- • **Fae:** "Sprout for the nimble cat, Tide for the harbor sailor, Pine for the trail guide, and Starlight at the center!"
- _If sue joined:_
  - • **Sue:** That's Maddie, me, Jordan, and you on the center star, Fae! Teamwork time!
- _If jordan joined:_
  - • **Jordan:** Station each of us on our seasonal pedestal, then step onto the center Starlight plate!

### Star moth calm

- • **Fae:** The Starlight Moth perches lightly on a glowing blossom lantern, dusting the bough in soft gold sparkles!
- • **Fae:** Its fluffy lavender wings chime like tiny glass bells whenever a gentle breeze drifts across the canopy.
- _Again:_
- • **Fae:** The calm Starlight Moth flutters in cozy loops beside the hanging flower lanterns.

### Starlight totem lavender (Heartwood Sanctuary Gate)

- • **Fae:** The Lavender Fairy Totem hums with gentle twilight mist, guarding the western rim of the glade.
- _If starlight nexus cleared:_
  - • **Fae:** Its lavender crystal glows warm and steady now that the outer canopy is calm again!

### Starlight totem mint (Heartwood Sanctuary Gate)

- • **Fae:** The Mint Fairy Totem shimmers like morning dew on fresh clover leaves along the northern roots.
- _If starlight nexus cleared:_
  - • **Fae:** Tiny mint sparkles drift toward the glowing bough archway ahead!

### Starlight totem sky (Heartwood Sanctuary Gate)

- • **Fae:** The Sky Fairy Totem sings a soft flute chord across the southern edge of the sanctuary clearing.
- _If starlight nexus cleared:_
  - • **Fae:** Its starry ripples point calmly toward the Ancient Tree's inner glade!

### Starlight totem peach (Heartwood Sanctuary Gate)

- • **Fae:** The Peach Fairy Totem radiates cozy lantern warmth beside the eastern fern border.
- _If starlight nexus cleared:_
  - • **Fae:** A soft peach glow ripples down toward the fairy ring in the southeast corner!

### Starlight blessing well (Heartwood Sanctuary Gate)

- _If not (starlight nexus cleared or dream stag blessing or dream-stag is calm):_
  - • **Fae:** A quiet ring of starlit dew shimmers beneath the four fairy totems, waiting for the glade's guardian to calm.
- • **Fae:** Warm lavender and golden fairy light swirls gently above the sanctuary spring! _(heal full)_
- • **Fae:** The fairies' blessing restores the whole party's Life, Energy, and MP to full!

### Dream stag calm

- • **Fae:** The Dreamweaver Stag lowers its luminous antlers in a graceful bow as the last purple dream-scribbles fade into gold!
- • **Dreamweaver Stag:** "Thank you, gentle travelers. Overflowing fizz from the Mystic Pond tangled the outer boughs in restless scribbles."
- • **Dreamweaver Stag:** "With the four fairy totems singing clear again, please receive the Sanctuary's blessing before you step beneath the Ancient Tree." _(heal full)_
- • **Fae:** Warm starlight washes over Fae, Maddie, Sue, and Jordan, restoring everyone's Life, Energy, and MP to full!
- _If sue joined:_
  - • **Sue:** Whoa, I feel completely refreshed! Look, the glowing bough archway to the northeast just opened wide!
- _If jordan joined:_
  - • **Jordan:** And the fairy ring in the southeast corner woke up too, so we can hop straight back to the Misty Path anytime!
- • **Dreamweaver Stag:** "Whoever sits beneath the Ancient Tree needs a patient, listening heart. Go softly, friends."
- _Again:_
- • **Fae:** The Dreamweaver Stag gazes serenely across the calm glade and touches Fae's lantern with a gentle spark of starlight. _(heal full)_
- • **Dreamweaver Stag:** "May the Sanctuary's blessing keep your whole party rested and bright."

### Starlight arch locked (Heartwood Sanctuary Gate)

- • **Fae:** Tangled purple dream-scribbles shimmer across the glowing northeast bough archway.
- • **Fae:** The guardian stag in the center of the glade needs our help calming down before this arch will part!

### Starlight fairy ring (Heartwood Sanctuary Gate)

- _If not starlight nexus cleared:_
  - • **Fae:** A ring of pale starry clover sleeps quietly in the southeast corner. Once the Sanctuary Gate is calm, it will link straight back to the Misty Path!
- • **Fae:** The southeast fairy ring glows with a warm shortcut breeze straight back to the Misty Path!
- • **Choice:** Step into the fairy ring to Misty Path
  - • **Fae:** Whoosh! Pastel fireflies swirl gently around the party, carrying everyone right back to the Misty Path!
- • **Choice:** Stay at Heartwood Sanctuary Gate
  - • **Fae:** Let's stay right here a little longer.
