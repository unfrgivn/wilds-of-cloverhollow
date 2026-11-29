import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  npcChatterExpression,
  npcChatterPortraitCast,
} from "../../src/ui/npc-chatter-portrait";
import { EXPRESSION_CAST_IDS, type ExpressionCastId } from "../../src/ui/portraits-data";
import { stripComments } from "../../tools/purity";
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
  "Milestone 442: Living-World Ambient NPC Chatter Tone-Reactive Watercolor Medallions",
  () => {
    it("maps all 6 NpcChatterTones to reactive watercolor bust expressions", () => {
      expect(npcChatterExpression("worry")).toBe("worried");
      expect(npcChatterExpression("lantern")).toBe("surprised");
      expect(npcChatterExpression("warm")).toBe("happy");
      expect(npcChatterExpression("music")).toBe("happy");
      expect(npcChatterExpression("banter")).toBe("happy");
      expect(npcChatterExpression("normal")).toBe("neutral");
    });

    it("resolves all 22 ExpressionCastIds, hides non-portrait townsfolk & protects §1.2 Milo",
      () => {
        const expectedBySpeaker: Readonly<Record<ExpressionCastId, readonly [string, string]>> = {
          fae: ["fae", "Fae"],
          maddie: ["maddie", "Maddie"],
          sue: ["sue", "Sue"],
          jordan: ["jordan", "Jordan"],
          milo: ["milo", "Milo"],
          mom: ["mom", "Mom"],
          dad: ["dad", "Dad"],
          barnaby: ["barnaby", "Grandpa Barnaby"],
          teacher: ["teacher", "Ms. Maple"],
          nurse: ["nurse", "Nurse Clover"],
          "taco-chef": ["taco-chef", "Chef Mateo"],
          principal: ["principal", "Principal Mr. Bell"],
          "arcade-keeper": ["arcade-keeper", "Mr. Pip"],
          "lodge-keeper": ["lodge-keeper", "Mrs. Flurry"],
          lifeguard: ["lifeguard", "Ms. Coral"],
          "art-teacher": ["art-teacher", "Ms. Rowan"],
          coach: ["coach", "Coach Ash"],
          buster: ["buster", "Buster"],
          fern: ["fern", "Ranger Fern"],
          rosie: ["rosie", "Rosie"],
          pippin: ["pippin", "Grocer Pippin"],
          penny: ["penny", "Scooper Penny"],
        };

        expect(EXPRESSION_CAST_IDS).toHaveLength(22);
        for (const castId of EXPRESSION_CAST_IDS) {
          const [npcId, speakerName] = expectedBySpeaker[castId];
          expect(npcChatterPortraitCast(npcId, ""), `by id ${npcId}`).toBe(castId);
          expect(npcChatterPortraitCast("unknown-id", speakerName), `by name ${speakerName}`)
            .toBe(castId);
          expect(npcChatterPortraitCast(npcId, speakerName), `by pair ${npcId}/${speakerName}`)
            .toBe(castId);
        }

        // Canonical NPC & speaker aliases.
        expect(npcChatterPortraitCast("maple", "")).toBe("teacher");
        expect(npcChatterPortraitCast("holly", "")).toBe("nurse");
        expect(npcChatterPortraitCast("mateo", "")).toBe("taco-chef");
        expect(npcChatterPortraitCast("bell", "")).toBe("principal");
        expect(npcChatterPortraitCast("pip", "")).toBe("arcade-keeper");
        expect(npcChatterPortraitCast("flurry", "")).toBe("lodge-keeper");
        expect(npcChatterPortraitCast("coral", "")).toBe("lifeguard");
        expect(npcChatterPortraitCast("rowan", "")).toBe("art-teacher");
        expect(npcChatterPortraitCast("ash", "")).toBe("coach");
        expect(npcChatterPortraitCast("milo-hoodie", "Milo")).toBe("milo");
        expect(npcChatterPortraitCast("classmate", "  Milo  ")).toBe("milo");

        // Non-portrait townsfolk return null so their bubbles remain 100% unchanged.
        const nonPortrait: readonly (readonly [string, string])[] = [
          ["gus", "Mailman Gus"],
          ["flora", "Flora"],
          ["sammy", "Sammy"],
          ["pippa", "Pippa"],
          ["chef", "Chef Bea"],
          ["oliver", "Oliver"],
          ["marigold", "Mrs. Marigold"],
          ["danny", "Danny"],
          ["sage", "Star-Watcher Sage"],
          ["otis", "Otis"],
          ["clara", "Clara"],
          ["pebble", "Professor Pebble"],
          ["gemma", "Gemma"],
        ];
        for (const [npcId, speakerName] of nonPortrait) {
          expect(npcChatterPortraitCast(npcId, speakerName), `non-portrait ${npcId}`).toBeNull();
        }

        // Strict spec.md §1.2 Milo secrecy: masked identities NEVER map to "milo".
        const masked: readonly (readonly [string, string])[] = [
          ["hooded-kid", "???"],
          ["hooded-kid", "Hooded Kid"],
          ["hooded-kid", "Milo"],
          ["stranger", "Stranger"],
          ["purple-hood", "Purple Hood"],
          ["mystery-hood", "???"],
          ["milo", "???"],
          ["milo", "Stranger"],
          ["", "???"],
          ["", "Mysterious Voice"],
        ];
        for (const [npcId, speakerName] of masked) {
          expect(npcChatterPortraitCast(npcId, speakerName), `masked ${npcId}/${speakerName}`)
            .toBeNull();
        }
      },
    );

    it("enforces zero cycles, ui-overlays routing, ARIA/CSS a11y, TS hygiene & line caps", () => {
      expect(routeModule("/repo/src/ui/npc-chatter-portrait.ts")).toBe("ui-overlays");
      expect(routeModule("/repo/src/ui/npc-chatter.ts")).toBe("ui-overlays");

      const portraitTs = readFileSync("src/ui/npc-chatter-portrait.ts", "utf8");
      expect(portraitTs).not.toMatch(/from\s+["']\.\/npc-chatter["']/);
      expect(portraitTs).not.toMatch(/from\s+["']\.\.\/(shell|render)\//);
      expect(portraitTs).toContain('root.setAttribute("aria-hidden", "true")');
      expect(portraitTs).toContain("void preloadPortraitMedallions()");
      expect(portraitTs).toContain('className: "npc-chatter-medallion"');

      const chatterTs = readFileSync("src/ui/npc-chatter.ts", "utf8");
      expect(chatterTs).toContain('from "./npc-chatter-portrait"');
      expect(chatterTs).toContain("header.append(portraitSlot.root, icon.svg, speaker);");
      const syncIdx = chatterTs.indexOf('bubble.classList.toggle("has-portrait", hasPortrait)');
      const measureIdx = chatterTs.indexOf("bubble.offsetWidth");
      expect(syncIdx).toBeGreaterThan(-1);
      expect(measureIdx).toBeGreaterThan(syncIdx);

      const css = readFileSync("src/ui/npc-chatter-portrait.css", "utf8");
      expect(css).toContain(".npc-chatter-portrait[hidden] { display: none; }");
      expect(css).toContain("width: 22px;");
      expect(css).toContain("width: 18px;");
      expect(css).toContain("@media (max-height: 500px)");
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain(":focus-visible");
      expect(css).toContain("#6b9e56");
      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
      expect(css).toContain(':root[data-reduced-motion="on"]');
      expect(css).toContain("-webkit-touch-callout: none;");
      // Zero bare :hover outside @media (hover: hover) and (pointer: fine).
      const outsideHoverMedia = css.replace(
        /@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)\s*\{[\s\S]*?\n\}/g,
        "",
      );
      expect(outsideHoverMedia).not.toContain(":hover");

      expect(lineCount("src/ui/npc-chatter-portrait.ts")).toBeLessThan(105);
      expect(lineCount("src/ui/npc-chatter-portrait.css")).toBeLessThan(55);
      expect(lineCount("src/ui/npc-chatter.ts")).toBeLessThanOrEqual(315);

      const touched = ["src/ui/npc-chatter-portrait.ts", "src/ui/npc-chatter.ts"];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = stripComments(raw).replace(
          /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
          '""',
        );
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
        expect(lines, `${file} must stay <= 420 lines (got ${lines})`).toBeLessThanOrEqual(420);
      }
    });
  },
);
