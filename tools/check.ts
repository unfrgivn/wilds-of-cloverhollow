// Runs the steps of `just check` (or with `sim`, the simulations) all at once,
// and prints each one's output as it ends.
//   bun tools/check.ts [sim]
export {};

const SHARDS = 3; // The script replays are the slow part, so they're split.
const sim = (name: string, ...args: string[]): string[] => ["tools/sim/" + name + ".ts", ...args];
const sims: string[][] = [
  ...Array.from({ length: SHARDS }, (_, shard) => sim("run-all", `${shard + 1}/${SHARDS}`)),
  ...["party-chain", "sue-join", "roam", "sneak-ambush", "encore", "balance", "heart-to-hearts",
    "garden-workbench", "taco",
    "weather-synergy", "skills-progression", "greenhouse"].map((name) => sim(name)),
];
const scripts = ["ink:check", "typecheck", "unit", "qa:check", "purity", "lint"]
  .map((script) => ["run", script]);
const steps = process.argv[2] === "sim" ? sims : [...scripts, ...sims];

const failed: string[] = [];
await Promise.all(steps.map(async (args) => {
  const name = args.join(" ");
  const started = performance.now();
  const run = Bun.spawn(["bun", ...args], { stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all(
    [new Response(run.stdout).text(), new Response(run.stderr).text(), run.exited]);
  if (code !== 0) failed.push(name);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(`--- ${name}: ${code === 0 ? "passed" : "FAILED"} in ${seconds}s\n${out}${err}`);
}));
if (failed.length > 0) {
  console.error(`failed: ${failed.join(", ")}`);
  process.exit(1);
}
console.log("passed");
