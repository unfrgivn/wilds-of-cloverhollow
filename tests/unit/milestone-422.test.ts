import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { jukeboxTracks } from "../../src/core/music";
import { scoreLinerNote } from "../../src/platform/score-liner-notes";
import {
  JUKEBOX_VIZ_BAR_COUNT,
  jukeboxBeatDurationMs,
  jukeboxVizProfile,
} from "../../src/ui/journal-jukebox-visualizer";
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

describe(
  "Milestone 421: Soundtrack BPM-Synced 9-Bar Waveform Visualizer & Quick Room Record Jump (R)",
  () => {
    it("computes clamped beat durations across standard, extreme, and non-finite BPMs", () => {
      expect(jukeboxBeatDurationMs(60)).toBe(1000);
      expect(jukeboxBeatDurationMs(96)).toBe(625);
      expect(jukeboxBeatDurationMs(120)).toBe(500);
      expect(jukeboxBeatDurationMs(150)).toBe(400);

      // Extreme low/high values clamp safely into [48, 220] BPM.
      expect(jukeboxBeatDurationMs(10)).toBe(Math.round(60_000 / 48));
      expect(jukeboxBeatDurationMs(0)).toBe(Math.round(60_000 / 48));
      expect(jukeboxBeatDurationMs(999)).toBe(Math.round(60_000 / 220));
      expect(jukeboxBeatDurationMs(Number.NaN)).toBe(625);
    });

    it("produces deterministic 9-bar BPM profiles for all 40 OST tracks & null fallback", () => {
      expect(JUKEBOX_VIZ_BAR_COUNT).toBe(9);

      const resting = jukeboxVizProfile(null);
      expect(resting).toEqual({
        active: false,
        bpm: 0,
        beatMs: 0,
        heights: [24, 34, 48, 62, 74, 60, 46, 34, 24],
      });

      expect(jukeboxTracks).toHaveLength(40);
      for (const track of jukeboxTracks) {
        const note = scoreLinerNote(track);
        const profile = jukeboxVizProfile(track);
        expect(profile.active).toBe(true);
        expect(profile.bpm).toBe(note.bpm);
        expect(profile.beatMs).toBe(jukeboxBeatDurationMs(note.bpm));
        expect(profile.heights).toHaveLength(JUKEBOX_VIZ_BAR_COUNT);
        for (const h of profile.heights) {
          expect(Number.isInteger(h)).toBe(true);
          expect(h, `${track} bar height ${h}`).toBeGreaterThanOrEqual(20);
          expect(h, `${track} bar height ${h}`).toBeLessThanOrEqual(100);
        }
        // Pure deterministic output on repeat calls.
        expect(jukeboxVizProfile(track)).toEqual(profile);
      }

      // Energetic high-BPM battle/festival themes shape taller average bars than calm lullabies.
      const mean = (vals: readonly number[]): number =>
        vals.reduce((sum, n) => sum + n, 0) / vals.length;
      expect(mean(jukeboxVizProfile("boss").heights)).toBeGreaterThan(
        mean(jukeboxVizProfile("morning").heights),
      );
    });

    it("enforces zero cycles, routing, ARIA/CSS hygiene, KeyR guard & <=445 global gate", () => {
      const vizSrc = readFileSync("src/ui/journal-jukebox-visualizer.ts", "utf8");
      expect(vizSrc).not.toMatch(/from\s+["']\.\/journal-jukebox["']/);
      expect(vizSrc).not.toMatch(/<svg\b|<text\b/i);
      expect(vizSrc).toContain('import "./journal-jukebox-visualizer.css";');
      expect(vizSrc).toContain('setAttribute(viz, "aria-hidden", "true")');
      expect(vizSrc).toContain("Play pinned room record:");

      const jukeboxSrc = readFileSync("src/ui/journal-jukebox.ts", "utf8");
      expect(jukeboxSrc).toContain('from "./journal-jukebox-visualizer"');
      expect(jukeboxSrc).toContain("nowEnhancer.sync(activeTrack, homeTrack);");
      expect(jukeboxSrc).toContain('event.code === "KeyR"');
      expect(jukeboxSrc).toContain("noMod && !event.repeat");
      expect(jukeboxSrc).toContain("nowEnhancer.jumpBtn.click()");

      const css = readFileSync("src/ui/journal-jukebox-visualizer.css", "utf8");
      expect(css).toContain(".journal-jukebox-viz");
      expect(css).toContain("@keyframes jukebox-viz-pulse");
      expect(css).toContain("var(--jukebox-beat-ms");
      expect(css).toContain(".journal-jukebox-room-jump");
      expect(css).toContain(".journal-jukebox-room-jump:focus-visible");
      expect(css).toContain("outline: 3px solid #6b9e56;");
      expect(css).toContain("outline-offset: 2px;");
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
      expect(css).toContain(':root[data-reduced-motion="on"]');
      expect(css).toContain("-webkit-touch-callout: none;");
      const compactIdx = css.indexOf("@media (max-height: 500px)");
      const touchIdx = css.indexOf(':root[data-touch="on"] .journal-jukebox-room-jump');
      expect(compactIdx).toBeGreaterThan(-1);
      expect(touchIdx).toBeGreaterThan(compactIdx);
      expect(css.slice(compactIdx)).toMatch(
        /:root\[data-touch="on"\]\s+\.journal-jukebox-room-jump[^{]*\{[^}]*min-height:\s*44px;/,
      );

      expect(routeModule("/repo/src/ui/journal-jukebox-visualizer.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/journal-jukebox.ts")).toBe("ui-journal-modals");

      expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
      expect(lineCount("src/ui/journal-jukebox-visualizer.ts")).toBeLessThan(125);
      expect(lineCount("src/ui/journal-jukebox-visualizer.css")).toBeLessThan(110);

      for (const file of ["src/ui/journal-jukebox.ts", "src/ui/journal-jukebox-visualizer.ts"]) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 445 lines (got ${lines})`).toBeLessThanOrEqual(445);
      }
    });
  },
);
