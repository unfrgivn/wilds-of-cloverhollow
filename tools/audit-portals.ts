import { loadContent } from "../src/content/load";
import { portalGraphErrors, portalGraphSummary } from "../src/content/portal-checks";

const { world } = loadContent();
const errors = portalGraphErrors(world.areas, world.story);
const summary = portalGraphSummary(world.areas);

const kindCounts: Record<string, number> = {
  pathway: 0,
  arch: 0,
  door: 0,
  stairs: 0,
  "(default)": 0,
};
const oneWayLinks: string[] = [];

for (const area of Object.values(world.areas).sort((a, b) => a.id.localeCompare(b.id))) {
  for (const trigger of area.triggers) {
    const key = trigger.kind ?? "(default)";
    kindCounts[key] = (kindCounts[key] ?? 0) + 1;
    if (trigger.oneWay === true) {
      const labelSuffix = trigger.label === undefined ? "" : ` [${trigger.label}]`;
      oneWayLinks.push(
        `  ${area.id}.${trigger.id} -> ${trigger.target.area}.${trigger.target.spawn}` +
          labelSuffix,
      );
    }
  }
}

console.log("Wilds of Cloverhollow — World Portal Graph Audit");
console.log("================================================");
console.log(
  `Areas: ${summary.areaCount}  |  Triggers: ${summary.triggerCount}  |  ` +
    `Interactables: ${summary.interactableCount}`,
);
console.log(
  `Pathways: ${summary.pathwayCount}  |  Door cues: ${summary.doorCount}  |  ` +
    `One-way: ${summary.oneWayCount}  |  Arrival spawns: ` +
    `${Object.keys(summary.incomingBySpawn).length}`,
);

console.log("\nTrigger breakdown by kind:");
for (const [kind, count] of Object.entries(kindCounts)) {
  if (count === 0) continue;
  console.log(`  ${kind.padEnd(10)} ${count}`);
}

console.log(`\nOne-way links (${oneWayLinks.length}):`);
if (oneWayLinks.length === 0) {
  console.log("  none");
} else {
  for (const line of oneWayLinks) console.log(line);
}

console.log(`\nFacing advisories (${summary.facingWarnings.length}):`);
if (summary.facingWarnings.length === 0) {
  console.log("  none");
} else {
  for (const warning of summary.facingWarnings) console.log(`  ${warning}`);
}

console.log(`\nErrors (${errors.length}):`);
if (errors.length === 0) {
  console.log("  none — portal graph clean!");
} else {
  for (const error of errors) console.log(`  [ERROR] ${error}`);
  process.exit(1);
}
