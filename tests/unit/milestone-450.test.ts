import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  getPostcardStamp,
  POSTCARD_STAMP_IDS,
  POSTCARD_STAMP_META,
  setPostcardStamp,
  subscribePostcardStamp,
  type PostcardStampId,
} from "../../src/platform/postcard-stamps";
import { photoKeyAction } from "../../src/shell/input-shortcuts";
import {
  isModalActivateKey,
  isModalDismissKey,
  modalBracketDelta,
  modalDigitIndex,
  optionsTrackStep,
} from "../../src/ui/journal-nav";
import { stampChipLabel } from "../../src/ui/postcard-frame-bar";
import { stripComments } from "../../tools/purity";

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

function extractKeyframeBlock(css: string, name: string): string | null {
  const startRe = new RegExp(`@keyframes\\s+${name}\\s*\\{`);
  const match = startRe.exec(css);
  if (match === null) return null;
  let depth = 0;
  for (let i = match.index; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(match.index, i + 1);
    }
  }
  return null;
}

type UnguardedHover = { file: string; line: number; selector: string };

function splitSelectors(selectorList: string): string[] {
  const parts: string[] = [];
  let current = "";
  let parenDepth = 0;
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < selectorList.length; i += 1) {
    const ch = selectorList[i];
    if (ch === undefined) continue;
    if (quote !== null) {
      current += ch;
      if (ch === "\\" && i + 1 < selectorList.length) {
        i += 1;
        current += selectorList[i] ?? "";
      } else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; current += ch; }
    else if (ch === "(") { parenDepth += 1; current += ch; }
    else if (ch === ")") { parenDepth = Math.max(0, parenDepth - 1); current += ch; }
    else if (ch === "," && parenDepth === 0) {
      const trimmed = current.trim();
      if (trimmed.length > 0) parts.push(trimmed);
      current = "";
    } else current += ch;
  }
  const tail = current.trim();
  if (tail.length > 0) parts.push(tail);
  return parts;
}

function findUnguardedHoverSelectors(file: string, css: string): UnguardedHover[] {
  const violations: UnguardedHover[] = [];
  const blockStack: string[] = [];
  let inComment = false;
  let quote: '"' | "'" | null = null;
  let buf = "";
  let bufStartLine = 1;
  let line = 1;
  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    const next = css[i + 1];
    if (ch === undefined) continue;
    if (ch === "\n") { line += 1; if (!inComment) buf += ch; continue; }
    if (inComment) { if (ch === "*" && next === "/") { inComment = false; i += 1; } continue; }
    if (quote !== null) {
      buf += ch;
      if (ch === "\\" && next !== undefined) {
        buf += next; if (next === "\n") line += 1; i += 1;
      } else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "*") { inComment = true; i += 1; continue; }
    if (ch === '"' || ch === "'") {
      if (buf.trim().length === 0) bufStartLine = line;
      quote = ch; buf += ch; continue;
    }
    if (ch === "{") {
      const header = buf.trim();
      if (!header.startsWith("@") && header.includes(":hover")) {
        const inHoverMedia = blockStack.some(
          (entry) => entry.startsWith("@media") && entry.includes("hover: hover"),
        );
        const inReducedMedia = blockStack.some(
          (entry) => entry.startsWith("@media") && entry.includes("prefers-reduced-motion"),
        );
        for (const selector of splitSelectors(header)) {
          if (!selector.includes(":hover")) continue;
          const isReducedRoot = selector.includes('data-reduced-motion="on"');
          if (!inHoverMedia && !inReducedMedia && !isReducedRoot) {
            violations.push({ file, line: bufStartLine, selector: selector.replace(/\s+/g, " ") });
          }
        }
      }
      blockStack.push(header); buf = ""; bufStartLine = line;
    } else if (ch === "}") { blockStack.pop(); buf = ""; bufStartLine = line; }
    else if (ch === ";") { buf = ""; bufStartLine = line; }
    else { if (buf.trim().length === 0 && !/\s/.test(ch)) bufStartLine = line; buf += ch; }
  }
  return violations;
}

const ALL_26_NON_SHRINKING_ENTRANCE_KEYFRAMES: readonly (readonly [string, string])[] = [
  ["src/ui/journal-hearts.css", "hearts-album-pop"],
  ["src/ui/discovery-card.css", "discovery-card-pop"],
  ["src/ui/decor-picker.css", "decor-picker-pop"],
  ["src/ui/flute-wheel.css", "flute-wheel-in"],
  ["src/ui/journal-arcade.css", "arcade-ledger-pop"],
  ["src/ui/journal-badges.css", "pins-pop"],
  ["src/ui/journal-bestiary.css", "bestiary-pop"],
  ["src/ui/journal-cast.css", "cast-yearbook-pop"],
  ["src/ui/journal-chronicle.css", "chronicle-pop"],
  ["src/ui/journal-encore.css", "encore-case-pop"],
  ["src/ui/journal-jukebox.css", "jukebox-album-pop"],
  ["src/ui/journal-postcards.css", "postcards-album-pop"],
  ["src/ui/journal-ribbons.css", "ribbons-pop"],
  ["src/ui/journal-skill-book.css", "skill-book-pop"],
  ["src/ui/journal-weather.css", "weather-almanac-pop"],
  ["src/ui/journal-world-atlas.css", "world-atlas-pop"],
  ["src/ui/journal.css", "field-note-pop"],
  ["src/ui/maddie-hint.css", "maddie-hint-pop"],
  ["src/ui/save-bookmarks.css", "bookmarks-card-in"],
  ["src/ui/workbench.css", "workbench-pop"],
  ["src/ui/ribbon-toast.css", "ribbon-toast-in"],
  ["src/ui/ribbon-toast.css", "ribbon-toast-touch-in"],
  ["src/ui/battle-cutin-ribbon.css", "battle-cutin-in"],
  ["src/ui/battle.css", "battle-phase2-in"],
  ["src/ui/playground-plaque.css", "playground-plaque-in"],
  ["src/ui/rest-plaque.css", "rest-plaque-in"],
];

const TRIMMED_SIXTEEN = [
  "src/platform/scores-interiors.ts",
  "src/main.ts",
  "src/platform/music.ts",
  "src/ui/map-fullscreen.ts",
  "src/platform/scores-expansion.ts",
  "src/core/battle-formations-data.ts",
  "src/shell/journal-view-model.ts",
  "src/shell/discovery-catalog.ts",
  "src/render/ground-reactivity-math.ts",
  "src/render/clubhouse-display.ts",
  "src/platform/scores-wave3.ts",
  "src/platform/scores-village.ts",
  "src/platform/scores-town.ts",
  "src/ui/journal.ts",
  "src/platform/scores-sanctuary.ts",
  "src/platform/scores-rooms.ts",
] as const;

describe(
  "Landmark Milestone 450: Photo Mode Live Corner Stamp ARIA Parity, Full-Repo Ship " +
    "Certification & Historic 100% Global <= 410-Line src/ Gate (Track E19EL)",
  () => {
    it("updates Photo Mode .photo-stamp-chip aria-label live across all 5 corner stamps", () => {
      const barSrc = readFileSync("src/ui/postcard-frame-bar.ts", "utf8");
      const photoStart = barSrc.indexOf("export function createPhotoStationeryBar");
      expect(photoStart).toBeGreaterThan(-1);
      const photoSection = barSrc.slice(photoStart);

      // No stale static aria-label without the selected stamp name.
      expect(photoSection).not.toContain(
        'setAttribute(stampChip, "aria-label", "Cycle postcard stamp (T)");',
      );
      expect(photoSection).toContain(
        "`Cycle postcard stamp: ${POSTCARD_STAMP_META[stamp].label} (T)`",
      );
      expect(photoSection).toContain("subscribePostcardStamp((stamp) => syncStamp(stamp));");
      expect(photoSection).toContain("sync();");

      // Exercise the real postcard stamp store & live subscription across all 5 stamps.
      const prevStamp = getPostcardStamp();
      const observedLabels: string[] = [];
      const unsub = subscribePostcardStamp((stamp) => {
        observedLabels.push(`Cycle postcard stamp: ${POSTCARD_STAMP_META[stamp].label} (T)`);
      });
      try {
        const ordered: readonly PostcardStampId[] = ["clover", "paw", "star", "music", "none"];
        for (const stamp of ordered) {
          expect(setPostcardStamp(stamp)).toBe(stamp);
          expect(stampChipLabel(stamp).length).toBeGreaterThan(0);
        }
        expect(observedLabels).toEqual([
          "Cycle postcard stamp: Clover Seal (T)",
          "Cycle postcard stamp: Maddie Paw (T)",
          "Cycle postcard stamp: Star Gem (T)",
          "Cycle postcard stamp: Melody Note (T)",
          "Cycle postcard stamp: No Stamp (T)",
        ]);
        expect(POSTCARD_STAMP_IDS).toEqual(["none", "clover", "paw", "star", "music"]);
      } finally {
        unsub();
        setPostcardStamp(prevStamp);
      }
    });

    it("enforces historic 100% global <= 410-line src/ gate across all non-types.ts modules",
      () => {
      // 1. All 16 final trimmed modules sit cleanly <= 408 lines.
      expect(TRIMMED_SIXTEEN.length).toBe(16);
      for (const file of TRIMMED_SIXTEEN) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 408 lines (got ${lines})`).toBeLessThanOrEqual(408);
      }

      // 2. Historic 100% Global <= 410-Line src/ Gate (ALL non-types.ts modules, incl. main.ts!).
      const allSrcTs = listTsFiles("src");
      expect(allSrcTs.length).toBeGreaterThanOrEqual(544);
      const allNonTypes = allSrcTs.filter((file) => file !== "src/core/types.ts");
      expect(allNonTypes.length).toBeGreaterThanOrEqual(543);
      expect(allNonTypes).toContain("src/main.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 410 lines (got ${lines})`).toBeLessThanOrEqual(410);
      }
    });

    it("certifies 86/86 CSS a11y, 26/26 non-shrinking entrances, cancel/repeat parity & hygiene",
      () => {
        // 1. All 86/86 src/ui/*.css stylesheets: hover, focus-visible, touch-callout, dual RM.
        const cssFiles = readdirSync("src/ui").filter((name) => name.endsWith(".css")).sort();
        expect(cssFiles.length).toBeGreaterThanOrEqual(86);

        const companionFocusOwners: Readonly<Record<string, { owner: string; rule: string }>> = {
          "battle-skill-polish.css": {
            owner: "battle.css",
            rule: ".battle-skill-item:focus-visible",
          },
        };
        const bareHovers: UnguardedHover[] = [];
        const missingTouchCallout: string[] = [];
        const missingFocusVisible: string[] = [];
        const missingDualReducedMotion: string[] = [];

        for (const file of cssFiles) {
          const css = readFileSync(join("src/ui", file), "utf8");
          const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
          bareHovers.push(...findUnguardedHoverSelectors(file, css));
          if (!stripped.includes("-webkit-touch-callout: none")) missingTouchCallout.push(file);

          const isInteractive = new RegExp(
            '(?:cursor:\\s*pointer|:hover\\b|:active\\b|\\bbutton\\b|\\binput\\b|' +
              '\\btextarea\\b|\\[role="button"\\]|tabindex)',
          ).test(stripped);
          if (isInteractive) {
            const companion = companionFocusOwners[file];
            if (companion !== undefined) {
              const ownerCss = readFileSync(join("src/ui", companion.owner), "utf8");
              if (!ownerCss.includes(companion.rule)) missingFocusVisible.push(file);
            } else if (!stripped.includes(":focus-visible")) {
              missingFocusVisible.push(file);
            }
          }

          if (/@keyframes\b|\banimation\s*:|\btransition\s*:/.test(stripped)) {
            const hasDual = stripped.includes("data-reduced-motion") &&
              stripped.includes("prefers-reduced-motion");
            if (!hasDual) missingDualReducedMotion.push(file);
          }
        }
        expect(bareHovers).toEqual([]);
        expect(missingTouchCallout).toEqual([]);
        expect(missingFocusVisible).toEqual([]);
        expect(missingDualReducedMotion).toEqual([]);

        // 2. All 26/26 UI entrance @keyframes contain ZERO scale() and keep translate + opacity.
        expect(ALL_26_NON_SHRINKING_ENTRANCE_KEYFRAMES.length).toBe(26);
        for (const [file, keyframe] of ALL_26_NON_SHRINKING_ENTRANCE_KEYFRAMES) {
          const css = readFileSync(file, "utf8");
          const block = extractKeyframeBlock(css, keyframe);
          expect(block, `Missing @keyframes ${keyframe} in ${file}`).not.toBeNull();
          expect(block ?? "", `${file} @keyframes ${keyframe} must not scale()`).not.toMatch(
            /\bscale\s*\(/i,
          );
          expect(block ?? "", `${file} @keyframes ${keyframe} must keep translate`).toMatch(
            /\btranslate(?:Y|X|\()\s*/i,
          );
          expect(block ?? "", `${file} @keyframes ${keyframe} must keep opacity`).toMatch(
            /\bopacity\s*:/i,
          );
        }

        // 3. 100% universal Escape/Backspace/KeyB/KeyX cancel parity & repeat-safe nav helpers.
        for (const code of ["Escape", "Backspace", "KeyB", "KeyX"] as const) {
          expect(photoKeyAction(code)).toBe("exit");
          expect(isModalDismissKey({ code })).toBe(true);
        }
        expect(isModalDismissKey({ code: "KeyX", ctrlKey: true })).toBe(false);
        expect(isModalDismissKey({ code: "Backspace", metaKey: true })).toBe(false);

        expect(modalDigitIndex({ code: "Digit1", key: "1" }, 4)).toBe(0);
        expect(modalDigitIndex({ code: "Digit1", key: "1", repeat: true }, 4)).toBe(-1);
        expect(modalDigitIndex({ code: "Digit1", key: "1", shiftKey: true }, 4)).toBe(-1);
        expect(optionsTrackStep({ code: "Comma", key: "," })).toBe(-1);
        expect(optionsTrackStep({ code: "Period", key: "." })).toBe(1);
        expect(optionsTrackStep({ code: "Comma", key: ",", repeat: true })).toBe(0);
        expect(modalBracketDelta({ code: "BracketLeft", key: "[" })).toBe(-1);
        expect(modalBracketDelta({ code: "BracketRight", key: "]" })).toBe(1);
        expect(modalBracketDelta({ code: "BracketLeft", key: "[", repeat: true })).toBe(0);
        expect(isModalActivateKey({ code: "Enter", key: "Enter" })).toBe(true);
        expect(isModalActivateKey({ code: "Space", key: " " })).toBe(true);
        expect(isModalActivateKey({ code: "Enter", key: "Enter", repeat: true })).toBe(false);
        expect(isModalActivateKey({ code: "Space", key: " ", ctrlKey: true })).toBe(false);

        // 4. Zero any, zero non-const as casts, and <= 100 cols across all touched files.
        for (const file of ["src/ui/postcard-frame-bar.ts", ...TRIMMED_SIXTEEN]) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw)
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
            .replace(/\b(?:import|export)\b[^;]*/g, "");
          expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of raw.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
