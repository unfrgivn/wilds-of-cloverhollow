import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import { evaluateCastDirectory } from "../../src/core/cast-directory";
import {
  auditionCharacterVoice,
  buildVoiceGreetingCadence,
  describeVoiceTimbre,
  registerVoiceAudition,
} from "../../src/platform/voice-audition";
import type { VoiceExpression } from "../../src/platform/voices";
import * as JournalCast from "../../src/ui/journal-cast";
import * as JournalCastVoice from "../../src/ui/journal-cast-voice";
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

describe("Milestone 407: Cast Yearbook Live Expression-Prosody Voice Audition", () => {
  it("derives truthful, distinct musical voice timbre badges across Cloverhollow cast", () => {
    const fae = describeVoiceTimbre("Fae");
    const maddie = describeVoiceTimbre("Maddie");
    const barnaby = describeVoiceTimbre("Grandpa Barnaby");
    const sue = describeVoiceTimbre("Sue");
    const jordan = describeVoiceTimbre("Jordan");
    const oliver = describeVoiceTimbre("Oliver");

    expect(fae.badge).toBe("Bright Flute-Chime");
    expect(maddie.badge).toBe("Sweet Purr-Chime");
    expect(barnaby.badge).toBe("Deep Warm Bassoon");
    expect(sue.badge).toBe("Bright Alto Flute");
    expect(jordan.badge).toBe("Warm Clarinet");
    expect(oliver.badge).toBe("Sparkly Piccolo");

    const distinctBadges = new Set([
      fae.badge,
      maddie.badge,
      barnaby.badge,
      sue.badge,
      jordan.badge,
      oliver.badge,
    ]);
    expect(distinctBadges.size).toBe(6);

    for (const info of [fae, maddie, barnaby, sue, jordan, oliver]) {
      expect(info.waveLabel.length).toBeGreaterThan(0);
      expect(info.registerLabel.length).toBeGreaterThan(0);
      expect(info.medianHz).toBeGreaterThan(100);
      expect(info.badge).not.toMatch(/Warm\s+Warm/i);
    }

    // All 22 Cast Yearbook characters produce valid, non-empty timbre badges.
    const { world, fixtures } = loadContent();
    const fresh = createState(world, fixtures["new-game"] ?? Object.values(fixtures)[0]!);
    const fullWorld = {
      storyVariable: (_ink: string, name: string) =>
        name === "milo_revealed" || name === "sue_joined" || name === "jordan_joined" ? true : true,
    };
    const fullDir = evaluateCastDirectory(fullWorld, fresh);
    for (const entry of fullDir.entries) {
      const info = describeVoiceTimbre(entry.displayName);
      expect(info.badge.length, `${entry.displayName} badge`).toBeGreaterThan(3);
      expect(Number.isFinite(info.medianHz)).toBe(true);
    }
  });

  it("builds 4-syllable expression-shaped greeting cadences with distinct pitch & tempo", () => {
    const expressions: readonly VoiceExpression[] = [
      "neutral",
      "happy",
      "surprised",
      "determined",
      "worried",
    ];
    for (const speaker of ["Fae", "Maddie", "Grandpa Barnaby", "Sue"]) {
      const avgPitch: Partial<Record<VoiceExpression, number>> = {};
      const endOffset: Partial<Record<VoiceExpression, number>> = {};
      for (const expr of expressions) {
        const steps = buildVoiceGreetingCadence(speaker, expr);
        expect(steps).toHaveLength(4);
        expect(steps[0]?.offsetSec).toBe(0);
        for (let i = 0; i < steps.length; i += 1) {
          const step = steps[i]!;
          expect(step.blip.frequency).toBeGreaterThan(80);
          expect(step.blip.duration).toBeGreaterThan(0);
          expect(step.blip.gain).toBeGreaterThan(0);
          if (i > 0) expect(step.offsetSec).toBeGreaterThan(steps[i - 1]!.offsetSec);
        }
        const sumHz = steps.reduce((acc, s) => acc + s.blip.frequency, 0);
        avgPitch[expr] = sumHz / steps.length;
        endOffset[expr] = steps[steps.length - 1]!.offsetSec;
      }
      expect(avgPitch.happy!).toBeGreaterThan(avgPitch.neutral!);
      expect(avgPitch.surprised!).toBeGreaterThan(avgPitch.neutral!);
      expect(avgPitch.neutral!).toBeGreaterThan(avgPitch.worried!);
      expect(endOffset.happy!).toBeLessThan(endOffset.worried!);
      expect(endOffset.surprised!).toBeLessThan(endOffset.worried!);
    }
  });

  it("registers, invokes, and unregisters live voice audition handler cleanly", () => {
    const calls: Array<{ speaker: string; expression: VoiceExpression }> = [];
    registerVoiceAudition(null);
    try {
      expect(auditionCharacterVoice("Fae", "neutral")).toBe(false);
      registerVoiceAudition((speaker, expression) => {
        calls.push({ speaker, expression });
        return true;
      });
      expect(auditionCharacterVoice("Fae", "happy")).toBe(true);
      expect(auditionCharacterVoice("Maddie", "surprised")).toBe(true);
      expect(calls).toEqual([
        { speaker: "Fae", expression: "happy" },
        { speaker: "Maddie", expression: "surprised" },
      ]);
      registerVoiceAudition(null);
      expect(auditionCharacterVoice("Fae", "worried")).toBe(false);
    } finally {
      registerVoiceAudition(null);
    }
  });

  it("enforces === re-exports, zero cycles, chunk routing, a11y, lint & line gates", () => {
    expect(JournalCast.HEADER_CAST_MARKUP).toBe(JournalCastVoice.HEADER_CAST_MARKUP);
    expect(JournalCast.CAST_EXPRESSION_ORDER).toBe(JournalCastVoice.CAST_EXPRESSION_ORDER);
    expect(typeof JournalCast.filterCast).toBe("function");

    expect(JournalCastVoice.HEADER_CAST_MARKUP).not.toMatch(/<text\b/i);
    expect(JournalCastVoice.formatVoiceAuditionStatus("Fae", "happy")).toBe(
      "♪ Fae says hello! (Happy)",
    );

    expect(routeModule("/repo/src/platform/voice-audition.ts")).toBe("audio-scores");
    expect(routeModule("/repo/src/ui/journal-cast-voice.ts")).toBe("ui-journal-modals");
    expect(routeModule("/repo/src/ui/journal-cast.ts")).toBe("ui-journal-modals");

    const voiceAuditionSrc = readFileSync("src/platform/voice-audition.ts", "utf8");
    expect(voiceAuditionSrc).not.toMatch(/from\s+["']\.\/audio["']/);
    const castVoiceSrc = readFileSync("src/ui/journal-cast-voice.ts", "utf8");
    expect(castVoiceSrc).not.toMatch(/from\s+["']\.\/journal-cast["']/);
    const castVoiceNoComments = castVoiceSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(castVoiceNoComments).not.toMatch(/<text\b/i);
    expect(castVoiceSrc).toContain('role: "group"');
    expect(castVoiceSrc).toContain('role: "status"');
    expect(castVoiceSrc).toContain('"aria-live": "polite"');
    expect(castVoiceSrc).toContain('"aria-atomic": "true"');

    const castVoiceCss = readFileSync("src/ui/journal-cast-voice.css", "utf8");
    expect(castVoiceCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(castVoiceCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(castVoiceCss).toContain(':root[data-reduced-motion="on"]');
    expect(castVoiceCss).toContain(':root[data-touch="on"] .journal-cast-voice-btn');
    expect(castVoiceCss).toContain("-webkit-touch-callout: none");
    expect(castVoiceCss).toContain("#6b9e56");

    expect(lineCount("src/platform/voice-audition.ts")).toBeLessThan(130);
    expect(lineCount("src/platform/audio.ts")).toBeLessThan(440);
    expect(lineCount("src/ui/journal-cast-voice.ts")).toBeLessThan(190);
    expect(lineCount("src/ui/journal-cast-voice.css")).toBeLessThan(110);
    expect(lineCount("src/ui/journal-cast.ts")).toBeLessThan(360);

    for (const file of listTsFiles("src/ui")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
    }
    for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 455 lines (got ${lines})`).toBeLessThanOrEqual(455);
    }

    for (const file of [
      "src/platform/voice-audition.ts",
      "src/platform/audio.ts",
      "src/ui/journal-cast-voice.ts",
      "src/ui/journal-cast.ts",
    ]) {
      const src = readFileSync(file, "utf8");
      const codeOnly = src
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
      expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
        /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
      );
      for (const [idx, line] of src.split("\n").entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }
  });
});
