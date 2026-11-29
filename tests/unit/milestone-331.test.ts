import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { JUKEBOX_ALBUM, jukeboxTracks, type JukeboxTrack } from "../../src/core/music";
import { scoreLinerNote, stepAlbumPlaylist } from "../../src/platform/score-liner-notes";
import { scores } from "../../src/platform/scores";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (entry.name.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe("Milestone 330: 40-Track OST Liner Notes, Prev/Next Transport & Curator Medallion", () => {
  it("derives real BPM, bars, chamber voices & cached summaries for all 40 OST tracks", () => {
    expect(jukeboxTracks).toHaveLength(40);
    for (const track of jukeboxTracks) {
      const note = scoreLinerNote(track);
      const score = scores[track];
      expect(note.track).toBe(track);
      expect(note.bpm).toBe(score.bpm);
      expect(note.bpm).toBeGreaterThanOrEqual(50);
      expect(note.bpm).toBeLessThanOrEqual(220);
      expect(note.bars).toBe(score.bars);
      expect(note.bars).toBeGreaterThan(0);
      expect(note.voices.length, `${track} voices`).toBeGreaterThanOrEqual(2);
      expect(new Set(note.voices).size).toBe(note.voices.length);
      for (const voice of note.voices) {
        expect(voice).toMatch(/^[A-Z][a-z]+$/);
      }
      expect(note.summary).toBe(`${note.bpm} BPM · ${note.voices.join(" · ")}`);
      expect(scoreLinerNote(track)).toBe(note);
    }
  });

  it("steps forward and backward cleanly across full, filtered, favorite & empty pools", () => {
    // Full 40-track catalog wrap-around.
    const first = jukeboxTracks[0];
    const second = jukeboxTracks[1];
    const last = jukeboxTracks[jukeboxTracks.length - 1];
    if (first === undefined || second === undefined || last === undefined) {
      throw new Error("Expected non-empty jukeboxTracks");
    }
    expect(stepAlbumPlaylist(jukeboxTracks, first, 1)).toBe(second);
    expect(stepAlbumPlaylist(jukeboxTracks, first, -1)).toBe(last);
    expect(stepAlbumPlaylist(jukeboxTracks, last, 1)).toBe(first);

    // Null or out-of-pool current jumps to first (+1) or last (-1).
    expect(stepAlbumPlaylist(jukeboxTracks, null, 1)).toBe(first);
    expect(stepAlbumPlaylist(jukeboxTracks, null, -1)).toBe(last);

    // Filtered category pool (Story & Battle).
    const storyPool = JUKEBOX_ALBUM.filter((m) => m.category === "story").map((m) => m.track);
    expect(storyPool.length).toBeGreaterThan(2);
    expect(stepAlbumPlaylist(storyPool, "title", 1)).toBe(storyPool[0]);
    expect(stepAlbumPlaylist(storyPool, "title", -1)).toBe(storyPool[storyPool.length - 1]);
    expect(stepAlbumPlaylist(storyPool, storyPool[0] ?? null, 1)).toBe(storyPool[1]);
    expect(stepAlbumPlaylist(storyPool, storyPool[0] ?? null, -1)).toBe(
      storyPool[storyPool.length - 1],
    );

    // Favorites playlist & single-track wrap.
    const favorites: readonly JukeboxTrack[] = ["clubhouse", "festival", "encore"];
    expect(stepAlbumPlaylist(favorites, "clubhouse", 1)).toBe("festival");
    expect(stepAlbumPlaylist(favorites, "festival", 1)).toBe("encore");
    expect(stepAlbumPlaylist(favorites, "encore", 1)).toBe("clubhouse");
    expect(stepAlbumPlaylist(favorites, "clubhouse", -1)).toBe("encore");
    expect(stepAlbumPlaylist(["clubhouse"], "clubhouse", 1)).toBe("clubhouse");
    expect(stepAlbumPlaylist(["clubhouse"], "clubhouse", -1)).toBe("clubhouse");

    // Empty pool returns null.
    expect(stepAlbumPlaylist([], null, 1)).toBeNull();
    expect(stepAlbumPlaylist([], "clubhouse", -1)).toBeNull();
  });

  it("routes score-liner-notes.ts to audio-scores and enforces all line & style gates", () => {
    expect(routeModule("/repo/src/platform/score-liner-notes.ts")).toBe("audio-scores");
    expect(routeModule("/repo/src/ui/journal-jukebox-card.ts")).toBe("ui-journal-modals");
    expect(routeModule("/repo/src/ui/journal-jukebox.ts")).toBe("ui-journal-modals");

    const linerCss = readFileSync("src/ui/journal-jukebox-liner.css", "utf8");
    expect(linerCss).toContain(".journal-album-track-liner");
    expect(linerCss).toContain(".journal-jukebox-curator");
    expect(linerCss).toContain(".journal-jukebox-transport:focus-visible");
    expect(linerCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(linerCss).toContain("-webkit-touch-callout: none;");
    const compactIdx = linerCss.indexOf("@media (max-height: 500px)");
    const touchIdx = linerCss.indexOf(':root[data-touch="on"] .journal-jukebox-transport');
    expect(compactIdx).toBeGreaterThan(-1);
    expect(touchIdx).toBeGreaterThan(compactIdx);

    expect(lineCount("src/platform/score-liner-notes.ts")).toBeLessThan(90);
    expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
    expect(lineCount("src/ui/journal-jukebox-card.ts")).toBeLessThan(200);
    expect(lineCount("src/ui/journal-jukebox.css")).toBeLessThan(480);
    expect(lineCount("src/ui/journal-jukebox-liner.css")).toBeLessThan(120);

    for (const file of walkTsFiles("src/ui")) {
      const lines = lineCount(file);
      expect(lines, `${file} (${lines}) must stay < 560`).toBeLessThan(560);
    }
    for (const file of walkTsFiles("src").filter((f) => !f.endsWith("types.ts"))) {
      const lines = lineCount(file);
      expect(lines, `${file} (${lines}) must stay <= 700`).toBeLessThanOrEqual(700);
    }
  });
});
