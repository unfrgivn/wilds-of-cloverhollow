import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { jukeboxTracks, type JukeboxTrack } from "../../src/core/music";
import {
  createJukeboxFavoritesController,
  isTrackFavorited,
  JUKEBOX_FAVORITES_KEY,
  parseFavoriteTracks,
  toggleFavoriteTrackEntry,
  type JukeboxFavoritesStorage,
} from "../../src/platform/jukebox-favorites";
import {
  HEADER_MUSIC_BOX_MARKUP,
  MUSIC_NOTE_MARKUP,
} from "../../src/ui/journal-jukebox";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function makeMemoryStorage(initial: Record<string, string> = {}): {
  storage: JukeboxFavoritesStorage;
  data: Map<string, string>;
} {
  const data = new Map<string, string>(Object.entries(initial));
  const storage: JukeboxFavoritesStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
  return { storage, data };
}

describe("Milestone 293: Soundtrack Album Favorite Playlist & Live Equalizer Bars", () => {
  it("parses, validates, deduplicates, and toggles favorite tracks purely", () => {
    expect(JUKEBOX_FAVORITES_KEY).toBe("cloverhollow-favorite-tracks");
    expect(parseFavoriteTracks(null)).toEqual([]);
    expect(parseFavoriteTracks("")).toEqual([]);
    expect(parseFavoriteTracks("   ")).toEqual([]);
    expect(parseFavoriteTracks("{bad json")).toEqual([]);
    expect(parseFavoriteTracks('{"track":"clubhouse"}')).toEqual([]);
    expect(parseFavoriteTracks('"clubhouse"')).toEqual([]);
    expect(parseFavoriteTracks("123")).toEqual([]);

    expect(
      parseFavoriteTracks(
        JSON.stringify([
          "clubhouse",
          "silent",
          "mystery",
          "clubhouse",
          "not-a-track",
          42,
          null,
          {},
          "festival",
          "mystery",
        ]),
      ),
    ).toEqual(["clubhouse", "mystery", "festival"]);

    // Every official track is accepted.
    const allParsed = parseFavoriteTracks(JSON.stringify(jukeboxTracks));
    expect(allParsed).toEqual([...jukeboxTracks]);

    // Pure toggle preserves insertion order and never mutates the source array.
    const initial: readonly JukeboxTrack[] = ["clubhouse"];
    const added = toggleFavoriteTrackEntry(initial, "mystery");
    expect(added).toEqual(["clubhouse", "mystery"]);
    expect(initial).toEqual(["clubhouse"]);
    expect(isTrackFavorited(added, "mystery")).toBe(true);
    expect(isTrackFavorited(added, "festival")).toBe(false);
    expect(isTrackFavorited(added, null)).toBe(false);

    const removed = toggleFavoriteTrackEntry(added, "clubhouse");
    expect(removed).toEqual(["mystery"]);
    expect(isTrackFavorited(removed, "clubhouse")).toBe(false);
  });

  it("persists, reloads, notifies subscribers, clears, and survives storage errors", () => {
    const { storage, data } = makeMemoryStorage();
    const ctrl = createJukeboxFavoritesController(storage);
    expect(ctrl.list()).toEqual([]);
    expect(ctrl.has("clubhouse")).toBe(false);
    expect(ctrl.has(null)).toBe(false);

    const events: JukeboxTrack[][] = [];
    const unsubscribe = ctrl.subscribe((tracks) => {
      events.push(tracks);
    });

    expect(ctrl.toggle("clubhouse")).toBe(true);
    expect(ctrl.list()).toEqual(["clubhouse"]);
    expect(ctrl.has("clubhouse")).toBe(true);
    expect(data.get(JUKEBOX_FAVORITES_KEY)).toBe('["clubhouse"]');
    expect(events).toEqual([["clubhouse"]]);

    expect(ctrl.toggle("mystery")).toBe(true);
    expect(ctrl.list()).toEqual(["clubhouse", "mystery"]);
    expect(data.get(JUKEBOX_FAVORITES_KEY)).toBe('["clubhouse","mystery"]');

    // Fresh controller reloads persisted favorites cleanly.
    const reloaded = createJukeboxFavoritesController(storage);
    expect(reloaded.list()).toEqual(["clubhouse", "mystery"]);
    expect(reloaded.has("mystery")).toBe(true);

    // Removing a track updates storage and returns false.
    expect(ctrl.toggle("clubhouse")).toBe(false);
    expect(ctrl.list()).toEqual(["mystery"]);
    expect(data.get(JUKEBOX_FAVORITES_KEY)).toBe('["mystery"]');

    // Clear empties favorites, removes storage key, and notifies subscribers.
    ctrl.clear();
    expect(ctrl.list()).toEqual([]);
    expect(data.has(JUKEBOX_FAVORITES_KEY)).toBe(false);
    expect(events.at(-1)).toEqual([]);

    unsubscribe();
    ctrl.toggle("festival");
    expect(events).toHaveLength(4);

    // Throwing storage falls back cleanly to in-memory state without throwing.
    const failingStorage: JukeboxFavoritesStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };
    const resilient = createJukeboxFavoritesController(failingStorage);
    expect(resilient.list()).toEqual([]);
    expect(resilient.toggle("clubhouse")).toBe(true);
    expect(resilient.list()).toEqual(["clubhouse"]);
    resilient.clear();
    expect(resilient.list()).toEqual([]);
  });

  it("routes jukebox-favorites.ts to audio-scores and jukebox UI modules to ui-journal-modals",
    () => {
      expect(routeModule("/repo/src/platform/jukebox-favorites.ts")).toBe("audio-scores");
      expect(routeModule("/repo/src/ui/journal-jukebox.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/journal-jukebox-card.ts")).toBe("ui-journal-modals");
    });

  it("enforces equalizer animation, reduced-motion, touch 44px, hover, SVG & line budgets", () => {
    const css = readFileSync("src/ui/journal-jukebox.css", "utf8");
    expect(css).toContain(".journal-jukebox-eq");
    expect(css).toContain("@keyframes jukebox-eq-bar");
    expect(css).toContain("animation: jukebox-eq-bar");

    const prefersRmIdx = css.indexOf("@media (prefers-reduced-motion: reduce)");
    expect(prefersRmIdx).toBeGreaterThan(-1);
    const rootRmIdx = css.indexOf(':root[data-reduced-motion="on"]');
    expect(rootRmIdx).toBeGreaterThan(prefersRmIdx);
    const prefersRmBlock = css.slice(prefersRmIdx, rootRmIdx);
    expect(prefersRmBlock).toContain(".journal-jukebox-eq > span { animation: none; }");

    const compactIdx = css.indexOf("@media (max-height: 500px)");
    expect(compactIdx).toBeGreaterThan(rootRmIdx);
    const rootRmBlock = css.slice(rootRmIdx, compactIdx);
    expect(rootRmBlock).toContain(
      ':root[data-reduced-motion="on"] .journal-jukebox-eq > span { animation: none; }',
    );

    const afterCompact = css.slice(compactIdx);
    expect(afterCompact).toMatch(
      /:root\[data-touch="on"\]\s+\.journal-jukebox-fav-btn[^{]*\{[^}]*min-height:\s*44px;/,
    );
    expect(css).toContain("@media (hover: hover)");
    expect(css).toContain(".journal-jukebox-fav-btn:hover");

    expect(HEADER_MUSIC_BOX_MARKUP).not.toMatch(/<text\b/i);
    expect(MUSIC_NOTE_MARKUP).not.toMatch(/<text\b/i);
    const jukeboxSrc = readFileSync("src/ui/journal-jukebox.ts", "utf8");
    const cardSrc = readFileSync("src/ui/journal-jukebox-card.ts", "utf8");
    expect(jukeboxSrc).not.toMatch(/<text\b/i);
    expect(cardSrc).not.toMatch(/<text\b/i);

    expect(lineCount("src/platform/jukebox-favorites.ts")).toBeLessThan(130);
    expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(480);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
