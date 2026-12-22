The lost lullaby: give Fae and Maddie a short, continuous trip from Fountain
Plaza through the river crossing to Meadow Park. Keep exploration relaxed.
Learn the order from Frog, find each bell, then help the raccoon settle down.
A wrong note restarts only the song. Battle in real time: hold
the primary, bank charge for repeated specials, and jump over pulses.
Return for a reward and keep exploring. R resets position, not progression.
Isolated desktop test, not a port of the campaign. Check movement, both views,
the full route, mistakes, and completion using keyboard input.

## Action slice (2026-12-22)

Physics and the live encounter are implemented. `?battle` opens the raccoon
fight directly. The route, primary-only win, pulse avoidance and jump are
verified in Chromium: full route passed on the final tree; primary-only won
with 0 specials. Visual checks cover the warning ring and combat HUD at
1280×720, 1100×680, 874×402 and 390×844.

## Real campaign slice (2026-12-22)

`/story.html` now boots the real new game in Fae's bedroom and drives the
shipped core through window dialogue, the hall door, kitchen breakfast with
Mom, the plaza front door and the real Fountain Frog encounter. Bedroom, kitchen
and plaza are 3D; `?checkpoint=fountain-frog` retains the post-battle plaza
checkpoint. Campaign battle bridge and school scene are next.
