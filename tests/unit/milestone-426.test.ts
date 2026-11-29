import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isModalDismissKey } from "../../src/ui/journal-nav";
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

const TRIMMED_FILES: readonly string[] = [
  "src/ui/journal.ts",
  "src/platform/scores-village.ts",
  "src/platform/scores-expansion.ts",
  "src/ui/journal-field-note.ts",
  "src/platform/music.ts",
  "src/core/sim.ts",
  "src/render/npc-life.ts",
  "src/platform/scores-town.ts",
  "src/main.ts",
];

const ANTI_DOUBLE_DISMISS_FILES: readonly string[] = [
  "src/ui/journal-nav.ts",
  "src/ui/save-bookmarks.ts",
  "src/ui/workbench.ts",
  "src/ui/encore-shrine.ts",
];

describe(
  "Milestone 426: Anti-Double-Dismiss Repeat Absorption & Historic 100% <= 435-Line src/ Gate",
  () => {
    it("absorbs repeating modal dismiss keys across journal-nav, save-bookmarks, workbench, shrine",
      () => {
        // Pure helper sanity: isModalDismissKey matches Escape and unmodified Backspace/X/B.
        expect(isModalDismissKey({ code: "Escape", key: "Escape", repeat: true })).toBe(true);
        expect(isModalDismissKey({ code: "Backspace", key: "Backspace", repeat: true })).toBe(true);
        expect(isModalDismissKey({ code: "KeyX", key: "x", repeat: true })).toBe(true);
        expect(isModalDismissKey({ code: "KeyB", key: "b", repeat: true })).toBe(true);
        expect(
          isModalDismissKey({ code: "Backspace", key: "Backspace", ctrlKey: true, repeat: true }),
        ).toBe(false);
        expect(isModalDismissKey({ code: "ArrowLeft", key: "ArrowLeft", repeat: true })).toBe(
          false,
        );

        // 1. journal-nav.ts absorbs event.repeat && isModalDismissKey(event) BEFORE overlays.
        const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
        const repeatGuardIdx = navSrc.indexOf("if (event.repeat && isModalDismissKey(event))");
        const overlayDispatchIdx = navSrc.indexOf("if (host.handleOverlayKeydown(event)) return;");
        expect(repeatGuardIdx).toBeGreaterThan(-1);
        expect(overlayDispatchIdx).toBeGreaterThan(repeatGuardIdx);
        expect(navSrc.slice(repeatGuardIdx, overlayDispatchIdx)).toContain(
          "event.preventDefault(); event.stopPropagation(); return;",
        );

        // 2. save-bookmarks.ts absorbs repeating Escape / Backspace / KeyX / KeyB BEFORE nav.
        const bookmarksSrc = readFileSync("src/ui/save-bookmarks.ts", "utf8");
        const bmRepeatIdx = bookmarksSrc.indexOf(
          'if (event.repeat && ["Escape", "Backspace", "KeyX", "KeyB"].includes(event.code))',
        );
        const bmNavIdx = bookmarksSrc.indexOf("performNav(nav)");
        expect(bmRepeatIdx).toBeGreaterThan(-1);
        expect(bmNavIdx).toBeGreaterThan(bmRepeatIdx);
        expect(bookmarksSrc.slice(bmRepeatIdx, bmNavIdx)).toContain("return stop();");

        // 3. workbench.ts absorbs repeating dismiss keys without calling close(false).
        const wbSrc = readFileSync("src/ui/workbench.ts", "utf8");
        const wbDismissIdx = wbSrc.indexOf(
          'if (code === "Escape" || code === "Backspace" || code === "KeyX" || code === "KeyB")',
        );
        expect(wbDismissIdx).toBeGreaterThan(-1);
        const wbBlock = wbSrc.slice(wbDismissIdx, wbDismissIdx + 170);
        expect(wbBlock).toContain("if (event.repeat !== true) close(false);");
        expect(wbBlock).toContain("return stop();");

        // 4. encore-shrine.ts absorbs repeating dismiss keys cleanly BEFORE close() calls.
        const shrineSrc = readFileSync("src/ui/encore-shrine.ts", "utf8");
        const shrineRepeatIdx = shrineSrc.indexOf(
          'if (event.repeat && ["Escape", "Backspace", "KeyX", "KeyB"].includes(code))',
        );
        const shrineCloseIdx = shrineSrc.indexOf(
          'if (code === "Escape" || code === "KeyX" || code === "KeyB") ' +
            "return consume(event, close);",
        );
        const shrineBackspaceIdx = shrineSrc.indexOf(
          'if (code === "Backspace") return consume(event, close);',
        );
        expect(shrineRepeatIdx).toBeGreaterThan(-1);
        expect(shrineCloseIdx).toBeGreaterThan(shrineRepeatIdx);
        expect(shrineBackspaceIdx).toBeGreaterThan(shrineCloseIdx);
        expect(shrineSrc.slice(shrineRepeatIdx, shrineCloseIdx)).toContain(
          "return consume(event, () => {});",
        );
      },
    );

    it("enforces historic 100% global <= 435-line src/ gate across all 511 non-types.ts modules",
      () => {
        for (const file of TRIMMED_FILES) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 433 lines (got ${lines})`).toBeLessThanOrEqual(433);
        }

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(511);
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 435 lines (got ${lines})`).toBeLessThanOrEqual(435);
        }

        // Strict zero-any, zero-non-const-as, <= 100-col lint on every modified file.
        for (const file of [...ANTI_DOUBLE_DISMISS_FILES, ...TRIMMED_FILES]) {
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
      },
    );
  },
);
