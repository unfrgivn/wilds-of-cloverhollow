import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  areaWithoutOverriddenCrossings,
  createState,
  distanceToPolygon,
  pointInPolygon,
  sceneryArea,
  step,
} from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";

// Scripts live in tests/sim/scripts/<fixture>/<name>.json; the folder names the
// fixture each script starts from.
const root = "tests/sim/scripts";
const content = loadContent();
const radius = content.world.tunables.playerRadius;
const epsilon = 0.01;
// `run-all.ts 2/3` replays every third script, starting with the second.
const [part = 1, parts = 1] = (process.argv[2] ?? "1/1").split("/").map(Number);
let index = 0;

for (const folder of readdirSync(root, { withFileTypes: true })) {
  if (!folder.isDirectory()) throw new Error(`${root}/${folder.name}: expected a fixture folder`);
  const fixture = content.fixtures[folder.name];
  if (fixture === undefined) throw new Error(`${root}/${folder.name}: unknown fixture`);
  const scripts = readdirSync(join(root, folder.name)).filter((file) => file.endsWith(".json"));
  for (const file of scripts) {
    if (index++ % parts !== part - 1) continue;
    const name = `${folder.name}/${file}`;
    const script = parseScript(JSON.parse(readFileSync(join(root, name), "utf8")), name);
    let state = createState(content.world, fixture);
    let checked = "";
    for (const segment of script) {
      for (let index = 0; index < segment.ticks; index += 1) {
        state = step(content.world, state, segment.frame).state;
        const room = content.world.areas[state.area];
        if (room === undefined) throw new Error(`${name}: unknown area ${state.area}`);
        const crossed = areaWithoutOverriddenCrossings(content.world, state, room);
        // Most ticks move nobody; the same feet on the same floor need no second look.
        const stance = JSON.stringify([state.area, state.ink, crossed.crossings,
          state.player, state.party.map(({ x, y }) => [x, y])]);
        if (stance === checked) continue;
        checked = stance;
        // Props' current footprints are solid like blockers (spec 6.2).
        const area = sceneryArea(
          content.world,
          state.ink,
          crossed,
        );
        if (
          !pointInPolygon(state.player, area.walkable) ||
          distanceToPolygon(state.player, area.walkable) < radius - epsilon
        )
          throw new Error(`${name}: left the walkable floor at tick ${state.tick}`);
        for (const blocker of area.blockers)
          if (
            pointInPolygon(state.player, blocker) ||
            distanceToPolygon(state.player, blocker) < radius - epsilon
          )
            throw new Error(`${name}: entered a blocker at tick ${state.tick}`);
        for (const member of state.party) {
          if (
            !pointInPolygon(member, area.walkable) ||
            distanceToPolygon(member, area.walkable) <
              content.world.tunables.follow.radius - epsilon
          )
            throw new Error(`${name}: ${member.id} left the walkable floor at tick ${state.tick}`);
          for (const blocker of area.blockers)
            if (
              pointInPolygon(member, blocker) ||
              distanceToPolygon(member, blocker) <
                content.world.tunables.follow.radius - epsilon
            )
              throw new Error(`${name}: ${member.id} entered a blocker at tick ${state.tick}`);
        }
      }
    }
    console.log(`${name}: tick ${state.tick} ok`);
  }
}
