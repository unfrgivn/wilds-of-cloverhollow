import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { jukeboxTracks, trackTitles, type JukeboxTrack } from "../../src/core/music";
import { scoreLinerNote } from "../../src/platform/score-liner-notes";
import {
  CURATED_ROOM_RECORDS,
  decorAmbianceSignature,
  decorRecordPlaylist,
  stepPinnedPostcardId,
} from "../../src/ui/decor-picker-ambiance";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe("Milestone 352: Room Decor Picker Keepsakes & Ambiance Studio", () => {
  it("validates CURATED_ROOM_RECORDS against jukeboxTracks and real scoreLinerNote data", () => {
    const validTracks = new Set<JukeboxTrack>(jukeboxTracks);
    expect(CURATED_ROOM_RECORDS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(CURATED_ROOM_RECORDS).size).toBe(CURATED_ROOM_RECORDS.length);

    for (const track of CURATED_ROOM_RECORDS) {
      expect(validTracks.has(track), `${track} exists in jukeboxTracks`).toBe(true);
      expect(trackTitles[track].length).toBeGreaterThan(0);
      const liner = scoreLinerNote(track);
      expect(liner.bpm).toBeGreaterThan(40);
      expect(liner.voices.length).toBeGreaterThan(0);
      expect(liner.summary).toContain(`${liner.bpm} BPM`);
    }
  });

  it("prefers player Favorites over CURATED_ROOM_RECORDS in decorRecordPlaylist", () => {
    const favs: readonly JukeboxTrack[] = ["clubhouse", "festival"];
    expect(decorRecordPlaylist(favs)).toEqual({ tracks: favs, source: "favorites" });
    expect(decorRecordPlaylist([])).toEqual({
      tracks: CURATED_ROOM_RECORDS,
      source: "curated",
    });
  });

  it("steps pinned postcard IDs cleanly across empty, unpinned, unknown, and wrap cases", () => {
    expect(stepPinnedPostcardId([], null, 1)).toBeNull();
    expect(stepPinnedPostcardId([], null, -1)).toBeNull();
    expect(stepPinnedPostcardId([], "p1", 1)).toBeNull();

    const ids = ["bay-1", "pass-2", "plaza-3"];
    expect(stepPinnedPostcardId(ids, null, 1)).toBe("bay-1");
    expect(stepPinnedPostcardId(ids, null, -1)).toBe("plaza-3");
    expect(stepPinnedPostcardId(ids, "missing", 1)).toBe("bay-1");
    expect(stepPinnedPostcardId(ids, "missing", -1)).toBe("plaza-3");

    expect(stepPinnedPostcardId(ids, "bay-1", 1)).toBe("pass-2");
    expect(stepPinnedPostcardId(ids, "plaza-3", 1)).toBe("bay-1");
    expect(stepPinnedPostcardId(ids, "bay-1", -1)).toBe("plaza-3");
    expect(stepPinnedPostcardId(ids, "pass-2", -1)).toBe("bay-1");

    expect(stepPinnedPostcardId(["solo"], "solo", 1)).toBe("solo");
    expect(stepPinnedPostcardId(["solo"], "solo", -1)).toBe("solo");
  });

  it("computes decorAmbianceSignature safely and meets chunk, a11y & line budgets", () => {
    expect(typeof decorAmbianceSignature()).toBe("string");
    expect(routeModule("/repo/src/ui/decor-picker-ambiance.ts")).toBe("ui-overlays");

    const ambianceTs = readFileSync("src/ui/decor-picker-ambiance.ts", "utf8");
    const ambianceCss = readFileSync("src/ui/decor-picker-ambiance.css", "utf8");
    const pickerTs = readFileSync("src/ui/decor-picker.ts", "utf8");

    // Zero runtime cycle back into decor-picker.ts (type-only import only).
    expect(ambianceTs).toContain('import type { DecorPickerFeedback } from "./decor-picker";');
    expect(ambianceTs).not.toMatch(/import\s+\{[^}]*\}\s+from\s+["']\.\/decor-picker["']/);

    // Wiring in decor-picker.ts preserves keyboard focus identity & live signature.
    expect(pickerTs).toContain("decorAmbianceSignature()");
    expect(pickerTs).toContain("buildAmbianceSection(");
    expect(pickerTs).toContain('if (d.decorAmbiance !== undefined)');

    // WCAG 1.1.1, Reduced Motion, Touch >= 44px, and #6b9e56 focus ring checks.
    expect(ambianceTs).toContain('btn.type = "button"');
    expect(ambianceTs).toContain('thumb.alt = ""');
    expect(ambianceCss).toContain("outline: 3px solid #6b9e56;");
    expect(ambianceCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(ambianceCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(ambianceCss).toContain(':root[data-reduced-motion="on"]');
    expect(ambianceCss).toContain(':root[data-touch="on"] .decor-ambiance-btn');
    expect(ambianceCss).toContain("-webkit-touch-callout: none");

    // Strict line budgets.
    expect(lineCount("src/ui/decor-picker.ts")).toBeLessThan(380);
    expect(lineCount("src/ui/decor-picker-sections.ts")).toBeLessThan(370);
    expect(lineCount("src/ui/decor-picker-ambiance.ts")).toBeLessThan(210);
    expect(lineCount("src/ui/decor-picker-ambiance.css")).toBeLessThan(160);

    for (const file of listTsFiles("src")) {
      if (file === "src/core/types.ts") continue;
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 520 lines (got ${lines})`).toBeLessThanOrEqual(520);
    }
  });
});
