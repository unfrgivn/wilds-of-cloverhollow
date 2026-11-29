import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scores } from "../../src/platform/scores";
import {
  interiorScores,
  roomScores as reexportedRooms,
} from "../../src/platform/scores-interiors";
import { roomScores } from "../../src/platform/scores-rooms";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe("Milestone 304: Battle Defeat Portrait, Credits Frames & scores-rooms Split", () => {
  it("mounts worried Fae portrait medallion & VoiceOver aria-labels on Battle Defeat", () => {
    const defeatTs = readFileSync("src/ui/battle-defeat.ts", "utf8");
    const defeatCss = readFileSync("src/ui/battle-defeat.css", "utf8");

    expect(defeatTs).toContain(
      'import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";',
    );
    expect(defeatTs).toContain('element("div", "battle-defeat-header")');
    expect(defeatTs).toContain('createPortraitMedallion("fae", "worried", {');
    expect(defeatTs).toContain("size: 42,");
    expect(defeatTs).toContain('className: "battle-defeat-portrait",');
    expect(defeatTs).toContain("void preloadPortraitMedallions();");
    expect(defeatTs).toContain("`Resume from last save: ${view.resumeDetail}`");
    expect(defeatTs).toContain('"Main menu: Return to title screen"');
    expect(lineCount("src/ui/battle-defeat.ts")).toBeLessThan(120);

    expect(defeatCss).toContain(".battle-defeat-header");
    expect(defeatCss).toContain(".battle-defeat-portrait");
    expect(defeatCss).toContain("box-shadow: 0 3px 12px #05040a99;");
    expect(defeatCss).toContain("@media (max-height: 500px)");
    expect(defeatCss).toContain("width: 34px;");
    expect(defeatCss).toContain("height: 34px;");
  });

  it("wires F/[/] frame cycling, B/X dismissal, & non-classic accents in Credits", () => {
    const creditsTs = readFileSync("src/ui/credits.ts", "utf8");
    const creditsCss = readFileSync("src/ui/credits.css", "utf8");

    expect(creditsTs).toContain("getPostcardFrame");
    expect(creditsTs).toContain("postcardFrameSpec");
    expect(creditsTs).toContain("stepPostcardFrame");
    expect(creditsTs).toContain("subscribePostcardFrame");
    expect(creditsTs).toContain("postcardFrame.dataset.frame = frame;");
    expect(creditsTs).toContain(
      "`Save commemorative ending postcard (${postcardFrameSpec(frame).label} frame)`",
    );
    expect(creditsTs).toContain('event.key === "f" || event.key === "F"');
    expect(creditsTs).toContain('event.key === "[" || event.code === "BracketLeft"');
    expect(creditsTs).toContain('event.key === "]" || event.code === "BracketRight"');
    expect(creditsTs).toContain("stepPostcardFrame(frameDelta);");
    expect(creditsTs).toContain('event.key === "b" || event.key === "B"');
    expect(creditsTs).toContain('event.key === "x" || event.key === "X"');
    expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);

    expect(creditsCss).toContain('.credits-postcard-frame[data-frame="meadow"]');
    expect(creditsCss).toContain('.credits-postcard-frame[data-frame="starlight"]');
    expect(creditsCss).toContain('.credits-postcard-frame[data-frame="seaside"]');
    expect(creditsCss).not.toContain('[data-frame="classic"]');
  });

  it("re-exports scores-rooms identically, routes audio-scores, & meets line budgets", () => {
    expect(reexportedRooms).toBe(roomScores);
    expect(interiorScores.cabin).toBe(roomScores.cabin);
    expect(interiorScores.hearts).toBe(roomScores.hearts);
    expect(interiorScores.encore).toBe(roomScores.encore);
    expect(scores.cabin).toBe(roomScores.cabin);
    expect(scores.hearts).toBe(roomScores.hearts);
    expect(scores.encore).toBe(roomScores.encore);
    expect(Object.keys(interiorScores)).toHaveLength(6);
    expect(Object.keys(roomScores)).toEqual(["cabin", "hearts", "encore"]);

    const roomsSrc = readFileSync("src/platform/scores-rooms.ts", "utf8");
    expect(roomsSrc).not.toMatch(/from\s+["']\.\/scores-interiors["']/);
    expect(routeModule("/repo/src/platform/scores-rooms.ts")).toBe("audio-scores");
    expect(routeModule("/repo/src/platform/scores-interiors.ts")).toBe("audio-scores");

    expect(lineCount("src/platform/scores-interiors.ts")).toBeLessThan(440);
    expect(lineCount("src/platform/scores-rooms.ts")).toBeLessThan(430);
  });
});
