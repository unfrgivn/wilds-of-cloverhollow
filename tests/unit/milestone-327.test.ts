import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatTravelPartyLabel,
  isTravelSkipKey,
  travelPartyCastIds,
} from "../../src/ui/travel-overlay";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listAllTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listAllTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

describe(
  "Milestone 325: Travelling Party Watercolor Portrait Parade, KeyB Skip & Route ARIA",
  () => {
    it("projects live party IDs into canonical portrait cast order & ignores pets", () => {
      expect(travelPartyCastIds(undefined)).toEqual(["fae"]);
      expect(travelPartyCastIds([])).toEqual(["fae"]);
      expect(travelPartyCastIds(["maddie"])).toEqual(["fae", "maddie"]);
      expect(travelPartyCastIds(["sue", "maddie"])).toEqual(["fae", "maddie", "sue"]);
      expect(
        travelPartyCastIds([
          "jordan", "maddie", "sue", "fae", "maddie", "pup", "bunny", "squirrel",
        ]),
      ).toEqual(["fae", "maddie", "sue", "jordan"]);
      expect(travelPartyCastIds(["pup", "bunny", "squirrel", "pond-pup"])).toEqual(["fae"]);
    });

    it("formats accessible Travelling Party labels across 1, 2, 3, and 4 travellers", () => {
      expect(formatTravelPartyLabel([])).toBe("Travelling with Fae");
      expect(formatTravelPartyLabel(["fae"])).toBe("Travelling with Fae");
      expect(formatTravelPartyLabel(["fae", "maddie"])).toBe("Travelling with Fae & Maddie");
      expect(formatTravelPartyLabel(["fae", "maddie", "sue"])).toBe(
        "Travelling with Fae, Maddie & Sue",
      );
      expect(formatTravelPartyLabel(["fae", "maddie", "sue", "jordan"])).toBe(
        "Travelling with Fae, Maddie, Sue & Jordan",
      );
    });

    it("accepts universal KeyB skip parity alongside Z, Space, Enter, X, and Escape", () => {
      for (const code of ["KeyZ", "Space", "Enter", "KeyX", "KeyB", "Escape"]) {
        expect(isTravelSkipKey(code), `${code} skips travel vignette`).toBe(true);
      }
      for (const code of ["ArrowUp", "ArrowDown", "KeyW", "KeyA", "KeyS", "KeyD", "KeyJ", "KeyP"]) {
        expect(isTravelSkipKey(code), `${code} does not skip travel vignette`).toBe(false);
      }
    });

    it("wires portrait medallions, ARIA announcements, touch hygiene & line caps", () => {
      const overlaySrc = readFileSync("src/ui/travel-overlay.ts", "utf8");
      expect(overlaySrc).toContain("createPortraitMedallionStack");
      expect(overlaySrc).toContain("preloadPortraitMedallions");
      expect(overlaySrc).toContain('partyStrip.setAttribute("role", "img");');
      expect(overlaySrc).toContain('caption.setAttribute("aria-live", "polite");');
      expect(overlaySrc).toContain('caption.setAttribute("aria-atomic", "true");');

      const overlayCss = readFileSync("src/ui/travel-overlay.css", "utf8");
      expect(overlayCss).toContain(".travel-party-strip");
      expect(overlayCss).toContain(".travel-party-stack");
      expect(overlayCss).toContain("@media (max-height: 500px)");
      expect(overlayCss).toContain("-webkit-touch-callout: none");

      const mainSrc = readFileSync("src/main.ts", "utf8");
      expect(mainSrc).toContain("partyIds: state.party.map((m) => m.id)");

      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(700);
      expect(lineCount("src/ui/travel-overlay.ts")).toBeLessThan(350);

      for (const file of listAllTsFiles("src/ui")) {
        expect(lineCount(file), `${file} < 560 lines`).toBeLessThan(560);
      }
      for (const file of listAllTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        expect(lineCount(file), `${file} <= 700 lines`).toBeLessThanOrEqual(700);
      }
    });
  },
);
