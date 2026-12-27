// Prints the save a recorded script leaves behind, and how many segments it took.
//   bun tools/sim/save-after.ts tests/sim/scripts/new-game/golden-kid.json
import { readFileSync } from "node:fs";
import { createState, serializeSave, step } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";

const path = process.argv[2];
const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (path === undefined || fixture === undefined) throw new Error("usage: save-after <script>");
const script = parseScript(JSON.parse(readFileSync(path, "utf8")), path);
let state = createState(world, fixture);
for (const { frame, ticks } of script)
  for (let count = 0; count < ticks; count += 1) state = step(world, state, frame).state;
console.log(JSON.stringify({ save: serializeSave(state), segments: script.length }));
