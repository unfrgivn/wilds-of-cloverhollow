import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { battleDefeatCoachTip } from "../../src/shell/defeat-flow";
import { formatRibbonToastProgress } from "../../src/ui/ribbon-toast";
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
  "Milestone 440: Battle Recovery Maddie's Cozy Coach Tip & Ribbon Toast Progress Pill",
  () => {
    it("tailors battleDefeatCoachTip across real critters with strict §1.2 secrecy", () => {
      const { world } = loadContent();

      const frogTip = battleDefeatCoachTip(world, "frog");
      expect(frogTip).toBe(
        "Match Bored with Juggle to charge Sparkle, or try Bubble Charm & Steady Star pins!",
      );

      const pipTip = battleDefeatCoachTip(world, "arcade-keeper");
      expect(pipTip).toContain("Match Bored with Juggle");
      expect(pipTip).toContain("Bubble Charm & Steady Star");

      const coralTip = battleDefeatCoachTip(world, "lifeguard");
      expect(coralTip).toBe(
        "Match Grumpy with Soothe to charge Sparkle, or try Bubble Charm & Steady Star pins!",
      );

      // Strict spec §1.2 secrecy: hooded-kid NEVER names Milo or reveals hidden identity.
      const hoodedTip = battleDefeatCoachTip(world, "hooded-kid");
      expect(hoodedTip).toBe(
        "Peek feelings with F, match counters to charge Together!, " +
          "or pin Bubble Charm & Steady Star!",
      );
      expect(hoodedTip).not.toMatch(/milo|hood/i);

      // Null, unknown, or feeling-less critter falls back cleanly.
      expect(battleDefeatCoachTip(world, null)).toBe(hoodedTip);
      expect(battleDefeatCoachTip(world, "missing-critter")).toBe(hoodedTip);
      const emptyCritterWorld = {
        ...world,
        critters: {
          ...world.critters,
          frog: { ...world.critters.frog!, feelings: [] },
        },
      };
      expect(battleDefeatCoachTip(emptyCritterWorld, "frog")).toBe(hoodedTip);
    });

    it("formats Ribbon Toast progress pills cleanly and preserves 1-arg enqueue compatibility",
      () => {
        expect(formatRibbonToastProgress({ earned: 1, total: 20 })).toEqual({
          text: "1/20",
          complete: false,
        });
        expect(formatRibbonToastProgress({ earned: 5, total: 20 })).toEqual({
          text: "5/20",
          complete: false,
        });
        expect(formatRibbonToastProgress({ earned: 20, total: 20 })).toEqual({
          text: "★ 20/20!",
          complete: true,
        });
        expect(formatRibbonToastProgress({ earned: 0, total: 0 })).toEqual({
          text: "0/0",
          complete: false,
        });

        const toastSrc = readFileSync("src/ui/ribbon-toast.ts", "utf8");
        expect(toastSrc).toContain('import "./ribbon-toast-polish.css";');
        expect(toastSrc).toContain(
          "enqueue: (ribbons: readonly MeritRibbonEntry[], " +
            "progress?: RibbonToastProgress) => void;",
        );
        expect(toastSrc).toContain('toast.addEventListener("click"');
        expect(toastSrc).toContain("event.stopPropagation();");
        expect(toastSrc).toContain("showNext();");

        const feedbackSrc = readFileSync("src/shell/overworld-feedback.ts", "utf8");
        expect(feedbackSrc).toContain(
          "toast.enqueue(earned, { earned: nextSummary.earned, total: nextSummary.total });",
        );
      },
    );

    it("enforces zero cycles, ui-overlays routing, ARIA/CSS a11y, TS hygiene & line caps", () => {
      expect(routeModule("/repo/src/ui/battle-defeat-coach.ts")).toBe("ui-overlays");
      expect(routeModule("/repo/src/ui/battle-defeat.ts")).toBe("ui-overlays");
      expect(routeModule("/repo/src/ui/ribbon-toast.ts")).toBe("ui-overlays");

      const coachTs = readFileSync("src/ui/battle-defeat-coach.ts", "utf8");
      expect(coachTs).not.toMatch(/from\s+["']\.\/battle-defeat["']/);
      expect(coachTs).not.toMatch(/from\s+["']\.\.\/(shell|render)\//);
      expect(coachTs).toContain('createPortraitMedallion("maddie", "determined"');
      expect(coachTs).toContain('root.setAttribute("role", "note")');
      expect(coachTs).toContain('keycap.setAttribute("aria-hidden", "true")');

      const defeatTs = readFileSync("src/ui/battle-defeat.ts", "utf8");
      expect(defeatTs).toContain('from "./battle-defeat-coach"');
      expect(defeatTs).toContain("coach.sync(view.tip);");
      expect(defeatTs).toContain('attachDefeatKeycap(resume.button, "1");');
      expect(defeatTs).toContain('attachDefeatKeycap(title.button, "2");');

      const coachCss = readFileSync("src/ui/battle-defeat-coach.css", "utf8");
      const toastPolishCss = readFileSync("src/ui/ribbon-toast-polish.css", "utf8");
      for (const [label, css] of [
        ["battle-defeat-coach.css", coachCss],
        ["ribbon-toast-polish.css", toastPolishCss],
      ] as const) {
        expect(css, `${label} hover guard`).toContain("@media (hover: hover) and (pointer: fine)");
        expect(css, `${label} focus-visible`).toContain(":focus-visible");
        expect(css, `${label} focus ring color`).toContain("#6b9e56");
        expect(css, `${label} prefers-reduced-motion`).toContain(
          "@media (prefers-reduced-motion: reduce)",
        );
        expect(css, `${label} data-reduced-motion`).toContain(':root[data-reduced-motion="on"]');
        expect(css, `${label} touch callout`).toContain("-webkit-touch-callout: none;");
      }
      expect(coachCss).toContain(':root[data-touch="on"] .battle-defeat-key { display: none; }');
      expect(coachCss).toContain("@media (max-height: 500px)");

      expect(lineCount("src/ui/battle-defeat-coach.ts")).toBeLessThan(70);
      expect(lineCount("src/ui/battle-defeat-coach.css")).toBeLessThan(85);
      expect(lineCount("src/ui/battle-defeat.ts")).toBeLessThan(120);
      expect(lineCount("src/ui/ribbon-toast.ts")).toBeLessThan(140);
      expect(lineCount("src/ui/ribbon-toast.css")).toBeLessThan(120);
      expect(lineCount("src/ui/ribbon-toast-polish.css")).toBeLessThan(60);

      const touched = [
        "src/ui/battle-defeat-coach.ts",
        "src/ui/battle-defeat.ts",
        "src/shell/defeat-flow.ts",
        "src/ui/ribbon-toast.ts",
        "src/shell/overworld-feedback.ts",
      ];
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
