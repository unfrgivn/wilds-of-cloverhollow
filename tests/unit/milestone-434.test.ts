import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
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

const TRIMMED_ELEVEN = [
  "src/render/view.ts",
  "src/platform/scores-town.ts",
  "src/platform/scores-expansion.ts",
  "src/main.ts",
  "src/ui/journal.ts",
  "src/ui/journal-field-note.ts",
  "src/platform/scores-wave3.ts",
  "src/platform/scores-village.ts",
  "src/core/sim.ts",
  "src/platform/scores-sanctuary.ts",
  "src/platform/audio.ts",
] as const;

describe(
  "Milestone 434: Save Bookmarks Anti-Double-Confirm Hold-Repeat Absorption & Shift Guard, " +
    "Unified 79-CSS Full Accessibility Gate & Historic 100% <= 425-Line src/ Gate (E19EC)",
  () => {
    it("absorbs repeating discrete keys & enforces !event.shiftKey in save-bookmarks.ts", () => {
      const src = readFileSync("src/ui/save-bookmarks.ts", "utf8");
      expect(lineCount("src/ui/save-bookmarks.ts")).toBeLessThan(400);

      // Keep milestone-323 & milestone-426 verbatim invariants intact.
      expect(src).toContain('BracketLeft: "up"');
      expect(src).toContain(
        'if (event.repeat && ["Escape", "Backspace", "KeyX", "KeyB"].includes(event.code))',
      );

      // Discrete confirm / jump / copy keys must be absorbed BEFORE performNav(nav).
      const handleIdx = src.indexOf("handleKeydown: (event) =>");
      const navIdx = src.indexOf("performNav(nav)", handleIdx);
      expect(handleIdx).toBeGreaterThan(-1);
      expect(navIdx).toBeGreaterThan(handleIdx);
      const repeatSection = src.slice(handleIdx, navIdx);

      const absorbedKeys = [
        "Escape", "Backspace", "KeyX", "KeyB",
        "Enter", "Space", "KeyZ", "BracketLeft", "BracketRight",
        "Digit1", "Digit2", "Digit3", "Home", "End", "KeyC",
      ] as const;
      for (const code of absorbedKeys) {
        expect(repeatSection, `missing repeat guard for ${code}`).toContain(`"${code}"`);
      }
      expect(repeatSection).toContain("return stop();");

      // Smooth arrow-key holding must stay enabled (not blocked by repeat guard).
      for (const arrow of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] as const) {
        expect(repeatSection, `${arrow} must remain hold-repeatable`).not.toContain(`"${arrow}"`);
      }

      // Digit1-Digit3 & KeyC must reject Shift-modified chords.
      expect(src).toContain(
        "const nextSlot = prompt === null && !event.shiftKey ? slotMap[event.code] : undefined;",
      );
      expect(src).toContain('if (prompt === null && !event.shiftKey && event.code === "KeyC")');
    });

    it("certifies ALL 79 src/ui/*.css files on hover, focus-visible, touch-callout & dual RM",
      () => {
        const cssFiles = readdirSync("src/ui")
          .filter((name) => name.endsWith(".css"))
          .sort();
        expect(cssFiles.length).toBeGreaterThanOrEqual(79);

        // Companion polish sheets whose interactive selectors' :focus-visible lives in base CSS.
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
        let interactiveCount = 0;
        let focusVisibleCount = 0;
        let animatedCount = 0;

        for (const file of cssFiles) {
          const css = readFileSync(join("src/ui", file), "utf8");
          const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");

          // 1. 100% zero bare :hover outside @media (hover: hover) / Reduced Motion overrides.
          bareHovers.push(...findUnguardedHoverSelectors(file, css));

          // 2. 100% -webkit-touch-callout: none on every UI stylesheet (all 79/79!).
          if (!stripped.includes("-webkit-touch-callout: none")) {
            missingTouchCallout.push(file);
          }

          if (stripped.includes(":focus-visible")) focusVisibleCount += 1;

          // 3. 100% :focus-visible on every interactive stylesheet.
          const isInteractive = new RegExp(
            '(?:cursor:\\s*pointer|:hover\\b|:active\\b|\\bbutton\\b|\\binput\\b|' +
              '\\btextarea\\b|\\[role="button"\\]|tabindex)',
          ).test(stripped);
          if (isInteractive) {
            interactiveCount += 1;
            const companion = companionFocusOwners[file];
            if (companion !== undefined) {
              const ownerCss = readFileSync(join("src/ui", companion.owner), "utf8");
              if (!ownerCss.includes(companion.rule)) missingFocusVisible.push(file);
            } else if (!stripped.includes(":focus-visible")) {
              missingFocusVisible.push(file);
            }
          }

          // 4. 100% dual Reduced Motion (data-reduced-motion + prefers-reduced-motion)
          //    on every animated stylesheet.
          const isAnimated = /@keyframes\b|\banimation\s*:|\btransition\s*:/.test(stripped);
          if (isAnimated) {
            animatedCount += 1;
            const hasDataRm = stripped.includes("data-reduced-motion");
            const hasPrefersRm = stripped.includes("prefers-reduced-motion");
            if (!hasDataRm || !hasPrefersRm) {
              missingDualReducedMotion.push(file);
            }
          }
        }

        expect(bareHovers, "zero bare :hover rules allowed across src/ui/*.css").toEqual([]);
        expect(missingTouchCallout, "every src/ui/*.css needs -webkit-touch-callout: none").toEqual(
          [],
        );
        expect(interactiveCount).toBeGreaterThanOrEqual(63);
        expect(focusVisibleCount).toBeGreaterThanOrEqual(69);
        expect(
          missingFocusVisible,
          "every interactive src/ui/*.css needs :focus-visible",
        ).toEqual([]);
        expect(animatedCount).toBeGreaterThanOrEqual(76);
        expect(
          missingDualReducedMotion,
          "every animated src/ui/*.css needs dual data-reduced-motion + prefers-reduced-motion",
        ).toEqual([]);
      },
    );

    it("enforces historic 100% global <= 425-line src/ gate across all 522 non-types.ts modules",
      () => {
        // 1. All 11 final trimmed modules stay comfortably <= 423 lines.
        for (const file of TRIMMED_ELEVEN) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 423 lines (got ${lines})`).toBeLessThanOrEqual(423);
        }

        // 2. Historic 100% Global <= 425-Line src/ Architecture Gate (INCLUDING src/main.ts!).
        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(522);
        expect(allNonTypes).toContain("src/main.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 425 lines (got ${lines})`).toBeLessThanOrEqual(425);
        }

        // 3. Zero any, zero non-const as casts, and <= 100 cols across all touched files.
        for (const file of ["src/ui/save-bookmarks.ts", ...TRIMMED_ELEVEN]) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw).replace(
            /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            '""',
          );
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
