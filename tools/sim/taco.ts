// Plays many seeded shifts at Chef Mateo's belt (bots in taco-bots.ts) and holds the difficulty:
// a perfect player always clears it; a kid serves most of it, loses the kitchen now and then and is
// almost never spotless; mashing or doing nothing gets next to nothing. The weak kid is only shown.
//   bun tools/sim/taco.ts [seeds]
import { loadContent } from "../../src/content/load";
import { playTaco, type TacoBot, type TacoShift } from "./taco-bots";

const { world } = loadContent();
const seeds = Number(process.argv[2] ?? 200);
const failed: string[] = [];

/** Inclusive ranges: orders served, and percentages of shifts. */
type Range = readonly [number, number];
type Bounds = { served?: Range; spotless?: Range; closed?: Range; first?: Range };
const nothing: Bounds = { served: [0, 0.49] };
const held: Record<"normal" | "gentle", Partial<Record<TacoBot, Bounds>>> = {
  normal: {
    perfect: { spotless: [100, 100] },
    kid: { served: [5, 6.5], spotless: [0, 5], closed: [10, 30], first: [95, 100] },
    masher: nothing, idle: nothing,
  },
  gentle: {
    perfect: { spotless: [100, 100] },
    kid: { served: [6.5, 7.6], spotless: [0, 20], closed: [0, 0], first: [95, 100] },
    masher: nothing, idle: nothing,
  },
};

for (const mode of ["normal", "gentle"] as const) {
  for (const bot of ["perfect", "kid", "weak", "masher", "idle"] as const) {
    const runs = Array.from({ length: seeds }, (_, seed) =>
      playTaco(world, bot, seed + 1, mode === "gentle"));
    const mean = (of: (run: TacoShift) => number): number =>
      runs.reduce((sum, run) => sum + of(run), 0) / runs.length;
    const share = (of: (run: TacoShift) => boolean): number => mean((run) => of(run) ? 100 : 0);
    const seconds = runs.map((run) => run.seconds);
    const got = {
      served: mean((r) => r.served), spotless: share((r) => r.spotless),
      closed: share((r) => r.closed), first: share((r) => r.first),
    };
    console.log(`${mode} ${bot.padEnd(7)} served ${got.served.toFixed(2)}/` +
      `${world.arcade.taco.orders.length}  spotless ${got.spotless.toFixed(1)}%  ` +
      `closed ${got.closed.toFixed(1)}%  first ${got.first.toFixed(1)}%  ` +
      `binned ${mean((r) => r.ruined).toFixed(2)}  coins ${mean((r) => r.coins).toFixed(1)}  ` +
      `score ${mean((r) => r.score).toFixed(0)}  seconds ${Math.min(...seconds).toFixed(0)}-` +
      `${mean((r) => r.seconds).toFixed(0)}-${Math.max(...seconds).toFixed(0)}`);
    for (const key of ["served", "spotless", "closed", "first"] as const) {
      const range = held[mode][bot]?.[key];
      if (range !== undefined && (got[key] < range[0] || got[key] > range[1]))
        failed.push(`${mode} ${bot}: ${key} ${got[key].toFixed(2)} outside ${range.join("..")}`);
    }
  }
}

if (failed.length > 0) throw new Error(`taco sim:\n${failed.join("\n")}`);
