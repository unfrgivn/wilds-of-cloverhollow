import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Milestone 309: Touch Fishing >= 44px HIG Parity & gull-windup Replay Query", () => {
  it("enforces >= 44px Apple HIG touch target height on .fish-escape under data-touch=on", () => {
    const css = readFileSync("src/ui/fish.css", "utf8");
    expect(css).toMatch(/:root\[data-touch="on"\] \.fish-escape\s*\{[^}]*min-height:\s*44px;/);
  });

  it("exposes gull-windup query in tools/sim/find-tick.ts and tests/e2e/helpers.ts", () => {
    const findTickSrc = readFileSync("tools/sim/find-tick.ts", "utf8");
    const helpersSrc = readFileSync("tests/e2e/helpers.ts", "utf8");
    expect(findTickSrc).toContain('"gull-windup"');
    expect(helpersSrc).toContain('"gull-windup"');
  });
});
