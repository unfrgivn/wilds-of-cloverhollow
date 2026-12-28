// Gives recorded playthroughs the ticks a longer passage takes: recordings are inputs by
// tick, so when a ride or a hop comes to last longer, whatever follows needs to wait.
// `bun tools/sim/pad-rides.ts <ride ticks before> <hop ticks before>` rewrites the scripts.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { blankInput, createState, HOP_TICKS, RIDE_TICKS, step } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";

const [ride = RIDE_TICKS, hop = HOP_TICKS] = process.argv.slice(2).map(Number);
const root = "tests/sim/scripts"; const { world, fixtures } = loadContent();
for (const folder of readdirSync(root)) {
  const fixture = fixtures[folder];
  if (fixture === undefined) throw new Error(`${folder}: unknown fixture`);
  for (const file of readdirSync(join(root, folder)).filter((name) => name.endsWith(".json"))) {
    const path = join(root, folder, file); let state = createState(world, fixture);
    const padded: { frame: unknown; ticks: number }[] = []; let added = 0;
    for (const { frame, ticks } of parseScript(JSON.parse(readFileSync(path, "utf8")), path)) {
      let run = 0;
      for (let i = 0; i < ticks; i += 1) {
        state = step(world, state, frame).state; run += 1;
        const by = state.transition?.by;
        if (state.transition?.phase !== "out" || state.transition.elapsed !== 0) continue;
        const wait = by === "ride" ? RIDE_TICKS - ride : by === "hop" ? HOP_TICKS - hop : 0;
        if (wait <= 0) continue;
        padded.push({ frame, ticks: run }, { frame: blankInput(), ticks: wait });
        run = 0; added += wait;
        for (let k = 0; k < wait; k += 1) state = step(world, state, blankInput()).state;
      }
      if (run > 0) padded.push({ frame, ticks: run });
    }
    if (added === 0) continue;
    writeFileSync(path, `${JSON.stringify(padded, null, 2)}\n`);
    console.log(`${folder}/${file}: ${added} ticks`);
  }
}
