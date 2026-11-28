import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  auditionStinger,
  registerStingerAudition,
  STINGER_ALBUM,
  STINGER_IDS,
  stingerDuration,
  stingerInstrumentLabel,
  type StingerId,
} from "../../src/platform/stingers";
import { formatStingerDuration } from "../../src/ui/journal-jukebox-stingers";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe("Milestone 295: Soundtrack Album Dramatic Cutscene Stingers Audition Deck", () => {
  afterEach(() => {
    registerStingerAudition(null);
  });

  it("defines exhaustive, accurate, §1.2 spoiler-free STINGER_ALBUM liner notes", () => {
    expect(STINGER_ALBUM).toHaveLength(5);
    expect(STINGER_ALBUM.map((entry) => entry.id)).toEqual([...STINGER_IDS]);

    for (let index = 0; index < STINGER_ALBUM.length; index += 1) {
      const entry = STINGER_ALBUM[index];
      if (entry === undefined) throw new Error(`Missing STINGER_ALBUM entry at ${index}`);
      expect(entry.number).toBe(index + 1);
      expect(entry.title.trim().length).toBeGreaterThan(0);
      expect(entry.scene.trim().length).toBeGreaterThan(0);
      expect(entry.mood.trim().length).toBeGreaterThan(0);
      expect(entry.accent).toMatch(/^#[0-9a-f]{6}$/i);

      const expectedDuration = stingerDuration(entry.id);
      expect(entry.durationSec).toBe(expectedDuration);
      expect(formatStingerDuration(entry.durationSec)).toMatch(/^\d+\.\ds$/);

      const expectedInstruments = stingerInstrumentLabel(entry.id);
      expect(expectedInstruments.length).toBeGreaterThan(0);
      expect(entry.instruments).toBe(expectedInstruments);
    }

    expect(STINGER_ALBUM[0]?.title).toBe("Morning Bell Chime");
    expect(formatStingerDuration(STINGER_ALBUM[0]?.durationSec ?? 0)).toBe("1.9s");
    expect(STINGER_ALBUM[0]?.instruments).toBe("Harp · Celesta · Flute · Pad");
    expect(STINGER_ALBUM[4]?.title).toBe("Behind the Hood");
    expect(STINGER_ALBUM[4]?.scene).toBe("Story Finale");

    // Strict §1.2 secrecy: ZERO "Milo" mention anywhere in player-facing album liner notes.
    const spoilerSafeView = STINGER_ALBUM.map(({ id: _internalId, ...copy }) => copy);
    expect(JSON.stringify(spoilerSafeView)).not.toMatch(/milo/i);
  });

  it("bridges live stinger audition calls safely across register, invoke, and unregister", () => {
    registerStingerAudition(null);
    expect(auditionStinger("stinger-dawn")).toBe(false);

    const heard: StingerId[] = [];
    registerStingerAudition((id) => {
      heard.push(id);
      return id !== "stinger-hood";
    });
    expect(auditionStinger("stinger-dawn")).toBe(true);
    expect(auditionStinger("stinger-hood")).toBe(false);
    expect(auditionStinger("stinger-milo-reveal")).toBe(true);
    expect(heard).toEqual(["stinger-dawn", "stinger-hood", "stinger-milo-reveal"]);

    registerStingerAudition(null);
    expect(auditionStinger("stinger-seal-open")).toBe(false);
    expect(heard).toHaveLength(3);
  });

  it("routes stingers modules cleanly into audio-scores and ui-journal-modals", () => {
    expect(routeModule("/repo/src/platform/stingers.ts")).toBe("audio-scores");
    expect(routeModule("/repo/src/ui/journal-jukebox-stingers.ts")).toBe("ui-journal-modals");
    expect(routeModule("/repo/src/ui/journal-jukebox.ts")).toBe("ui-journal-modals");
  });

  it("enforces Reduced Motion, touch 44px, hover, zero-SVG, and strict line budgets", () => {
    const css = readFileSync("src/ui/journal-jukebox-stingers.css", "utf8");
    expect(css).toContain("@keyframes stinger-audition-ring");
    expect(css).toContain(".journal-stinger-card.is-auditioning");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("-webkit-touch-callout: none;");
    expect(css).toContain("@media (hover: hover) and (pointer: fine)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"]');

    const compactIdx = css.indexOf("@media (max-height: 500px)");
    expect(compactIdx).toBeGreaterThan(-1);
    const afterCompact = css.slice(compactIdx);
    expect(afterCompact).toMatch(
      /:root\[data-touch="on"\]\s+\.journal-stinger-card[^{]*\{[^}]*min-height:\s*44px;/,
    );

    const stingersUiSrc = readFileSync("src/ui/journal-jukebox-stingers.ts", "utf8");
    expect(stingersUiSrc).not.toMatch(/<svg\b/i);
    expect(stingersUiSrc).not.toMatch(/<text\b/i);
    expect(stingersUiSrc).not.toMatch(/milo/i);

    expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
    expect(lineCount("src/ui/journal-jukebox.css")).toBeLessThan(480);
    expect(lineCount("src/ui/journal-jukebox-stingers.ts")).toBeLessThan(160);
    expect(lineCount("src/ui/journal-jukebox-stingers.css")).toBeLessThan(220);
    expect(lineCount("src/platform/audio.ts")).toBeLessThan(440);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
