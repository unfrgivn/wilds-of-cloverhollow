import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as BattleAura from "../../src/render/battle-aura";
import * as BattleView from "../../src/render/battle-view";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .map((name) => join(dir, name));
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe("Milestone 285: Decor Touch, Workbench KeyB, Focus Ring & <560 Gate (E19AQ)", () => {
  it("enforces >=44px touch targets in decor-picker.css AFTER @media (max-height: 500px)", () => {
    const css = readFileSync("src/ui/decor-picker.css", "utf8");
    const compactIdx = css.indexOf("@media (max-height: 500px)");
    expect(compactIdx).toBeGreaterThan(-1);

    const touchBlockRegex = new RegExp(
      ":root\\[data-touch=\"on\"\\]\\s+\\.decor-close-btn,\\s*" +
        ":root\\[data-touch=\"on\"\\]\\s+\\.decor-btn,\\s*" +
        ":root\\[data-touch=\"on\"\\]\\s+\\.decor-prize-pill\\s*\\{([^}]*)\\}",
    );
    const match = touchBlockRegex.exec(css);
    expect(match, "Missing :root[data-touch='on'] 44px rule").not.toBeNull();
    const matchIndex = match?.index ?? -1;
    expect(matchIndex).toBeGreaterThan(compactIdx);
    expect(match?.[1] ?? "").toMatch(/min-height:\s*44px\s*;/);
  });

  it("supports KeyB dismissal in workbench.ts & focus-visible ring on discovery step dots", () => {
    const workbenchSrc = readFileSync("src/ui/workbench.ts", "utf8");
    expect(workbenchSrc).toMatch(
      /code === "Escape" \|\| code === "Backspace" \|\| code === "KeyX" \|\| code === "KeyB"/,
    );

    const discoveryCss = readFileSync("src/ui/discovery-card.css", "utf8");
    const dotFocusMatch = /\.discovery-step-dot:focus-visible\s*\{([^}]*)\}/.exec(discoveryCss);
    expect(dotFocusMatch, "Missing .discovery-step-dot:focus-visible rule").not.toBeNull();
    expect(dotFocusMatch?.[1] ?? "").toContain("#6b9e56");
  });

  it("re-exports battle-aura identically from battle-view with zero cycles & pure helpers", () => {
    expect(BattleView.placeAura).toBe(BattleAura.placeAura);

    const battleAuraSrc = readFileSync("src/render/battle-aura.ts", "utf8");
    expect(battleAuraSrc).not.toMatch(/from\s+["']\.\/battle-view["']/);

    const viewDiagSrc = readFileSync("src/render/view-diagnostics.ts", "utf8");
    expect(viewDiagSrc).not.toMatch(/from\s+["']\.\/view["']/);

    expect(routeModule("/repo/src/render/battle-aura.ts")).toBe("render-engine");
    expect(routeModule("/repo/src/render/view-diagnostics.ts")).toBe("render-engine");

    const anchor = BattleAura.computeBattleFeelingAnchor({
      scale: 1,
      critter: { x: 800, baseline: 520, height: 180 },
      fae: { x: 300, baseline: 520, height: 156 },
      party: [],
    });
    expect(anchor.x).toBeCloseTo((300 + 0.45 * 156 + 800 - 0.62 * 180) / 2, 6);
    expect(anchor.y).toBeCloseTo(520 - 180 - 0.4 * 156, 6);
  });

  it("enforces Global <560-Line Gate across EVERY .ts file in src/ui/ & src/render/", () => {
    expect(lineCount("src/render/battle-view.ts")).toBeLessThan(470);
    expect(lineCount("src/render/battle-aura.ts")).toBeLessThan(160);
    expect(lineCount("src/render/view.ts")).toBeLessThan(510);
    expect(lineCount("src/render/view-diagnostics.ts")).toBeLessThan(120);
    expect(lineCount("src/render/title-life.ts")).toBeLessThan(535);

    const uiFiles = listTsFiles("src/ui");
    expect(uiFiles.length).toBeGreaterThan(35);
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }

    const renderFiles = listTsFiles("src/render");
    expect(renderFiles.length).toBeGreaterThan(25);
    for (const file of renderFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
