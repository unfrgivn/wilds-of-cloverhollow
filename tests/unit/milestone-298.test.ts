import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type UnguardedHover = {
  file: string;
  line: number;
  selector: string;
};

/** Splits a CSS selector list on top-level commas (outside quotes and parens). */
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
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === "(") {
      parenDepth += 1;
      current += ch;
    } else if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      current += ch;
    } else if (ch === "," && parenDepth === 0) {
      const trimmed = current.trim();
      if (trimmed.length > 0) parts.push(trimmed);
      current = "";
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail.length > 0) parts.push(tail);
  return parts;
}

/** Finds any :hover selector outside @media (hover: hover) or Reduced Motion overrides. */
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

    if (ch === "\n") {
      line += 1;
      if (!inComment) buf += ch;
      continue;
    }
    if (inComment) {
      if (ch === "*" && next === "/") {
        inComment = false;
        i += 1;
      }
      continue;
    }
    if (quote !== null) {
      buf += ch;
      if (ch === "\\" && next !== undefined) {
        buf += next;
        if (next === "\n") line += 1;
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === "/" && next === "*") {
      inComment = true;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      if (buf.trim().length === 0) bufStartLine = line;
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === "{") {
      const header = buf.trim();
      const isAtRule = header.startsWith("@");
      if (!isAtRule && header.includes(":hover")) {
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
            violations.push({
              file,
              line: bufStartLine,
              selector: selector.replace(/\s+/g, " "),
            });
          }
        }
      }
      blockStack.push(header);
      buf = "";
      bufStartLine = line;
    } else if (ch === "}") {
      blockStack.pop();
      buf = "";
      bufStartLine = line;
    } else if (ch === ";") {
      buf = "";
      bufStartLine = line;
    } else {
      if (buf.trim().length === 0 && !/\s/.test(ch)) {
        bufStartLine = line;
      }
      buf += ch;
    }
  }
  return violations;
}

describe("Milestone 298: 100% iOS Zero-Sticky-Hover CSS & Dream Memory Shrine Parity", () => {
  it("guards every :hover rule across all 46+ src/ui/*.css files", () => {
    const cssFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".css"))
      .sort();
    expect(cssFiles.length).toBeGreaterThanOrEqual(46);

    const violations: UnguardedHover[] = [];
    for (const file of cssFiles) {
      const css = readFileSync(join("src/ui", file), "utf8");
      violations.push(...findUnguardedHoverSelectors(file, css));
    }
    expect(violations).toEqual([]);

    // Confirm split-out :focus-visible rules stay intact for keyboard accessibility.
    const journalCss = readFileSync("src/ui/journal.css", "utf8");
    expect(journalCss).toContain(".journal-slot.is-inspectable:focus-visible");
    expect(journalCss).toContain(".journal-map-land.is-revealed:focus-visible");
    expect(journalCss).toContain(".journal-treasures-btn:focus-visible");
    expect(journalCss).toContain(".journal-now-playing:focus-visible");
    expect(journalCss).toContain(".journal-field-nav:focus-visible");

    const travelCss = readFileSync("src/ui/travel-overlay.css", "utf8");
    expect(travelCss).toContain(".travel-skip-btn:focus-visible");
  });

  it("wires aria-atomic, KeyB close, and [/] modifier cycling in Dream Memory Shrine", () => {
    const src = readFileSync("src/ui/encore-shrine.ts", "utf8");

    expect(src).toContain('rewardPreview.setAttribute("aria-live", "polite");');
    expect(src).toContain('rewardPreview.setAttribute("aria-atomic", "true");');
    expect(src).toContain('battleBanner.setAttribute("aria-live", "polite");');
    expect(src).toContain('battleBanner.setAttribute("aria-atomic", "true");');

    expect(src).toContain('if (code === "Escape" || code === "KeyX" || code === "KeyB")');
    expect(src).toContain('if (code === "BracketLeft" || code === "BracketRight")');
    expect(src).toContain('cycleModifier(code === "BracketLeft" ? -1 : 1);');

    const lines = src.trimEnd().split("\n").length;
    expect(lines).toBeLessThan(560);
  });
});
