import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Milestone 257: Phone 5-Button Dual-Combo Command Grid HUD Clearance", () => {
  it("scopes compact phone command-grid spacing strictly to Dual-Combo turns", () => {
    const css = readFileSync("src/ui/battle.css", "utf8");
    expect(css).toContain("@media (max-width: 999px) and (max-height: 500px)");
    expect(css).toContain(".battle-commands:has(.battle-command.is-combo)");
    expect(css).toContain("calc(112px + var(--safe-bottom))");
  });
});
