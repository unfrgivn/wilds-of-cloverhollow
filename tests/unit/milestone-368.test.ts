import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Milestone 368: 36-Sticker Full-Catalogue 6x6 Ending Credits Layout (E19CN)", () => {
  it("tags data-cast-density=expanded strictly when metCount > 24 in src/ui/credits.ts", () => {
    const src = readFileSync("src/ui/credits.ts", "utf8");
    expect(src).toContain(
      'const metCount = view.entries.filter((entry) => entry.section === "met").length;',
    );
    expect(src).toContain(
      'screen.dataset.castDensity = metCount > 24 ? "expanded" : "standard";',
    );
  });

  it("styles the 6x6 zero-orphan 126px card grid with >= 18px labels in credits.css", () => {
    const css = readFileSync("src/ui/credits.css", "utf8");
    expect(css).toContain('.credits-screen[data-cast-density="expanded"]');
    expect(css).toMatch(
      /\[data-cast-density="expanded"\] \.credits-list\s*\{[^}]*max-width:\s*796px;/,
    );
    expect(css).toMatch(
      /\[data-cast-density="expanded"\] \.credits-entry\s*\{[^}]*width:\s*126px;/,
    );
    expect(css).toMatch(
      /\[data-cast-density="expanded"\] \.credits-entry-name\s*\{[^}]*font-size:\s*18px;/,
    );
  });
});
